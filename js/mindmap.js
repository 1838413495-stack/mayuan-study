// ============================================
// 可视化思维导图模块 - 三区域布局 + 按钮式区域切换
// 解析 Markdown -> 树结构 -> SVG 交互式渲染
// 布局: 左侧(1-3章) | 右侧(4-5章) | 底部(6-7章+复习建议)
//
// 核心设计：
// - viewBox 在初始化时固定为 SVG 元素的像素尺寸，之后永不改变
// - 所有缩放/平移完全由 transform（translate + scale）控制
// - 展开/折叠节点只改变节点坐标，不改变 viewBox
//   → 用户当前视图不会自动缩小，超出部分可拖拽查看
// ============================================
(function () {
    'use strict';

    const LEVEL_WIDTH = 260;
    const NODE_WIDTH = 210;
    const NODE_HEIGHT = 40;
    const NODE_GAP = 8;
    const REGION_GAP = 50;
    const FETCH_TIMEOUT_MS = 10000;

    // 章节主题色（索引 = 章号 - 1）
    const CHAPTER_COLORS = [
        '#e85d75', // 第1章
        '#f0a050', // 第2章
        '#c9a96e', // 第3章
        '#6cbf84', // 第4章
        '#5db4d4', // 第5章
        '#9b7ed8', // 第6、7章
    ];
    const ROOT_COLOR = '#ffffff';

    let treeData = null;
    let svg = null;
    let zoomGroup = null;
    let transform = { x: 0, y: 0, scale: 1 };
    let nodeMap = {};
    let renderTimer = null;
    let initialized = false;
    let activeAbortController = null;

    // 当前选中的区域
    let currentRegion = 'all';

    // viewBox 尺寸（像素），初始化后不再改变
    let vbWidth = 0;
    let vbHeight = 0;
    let viewBoxInitialized = false;

    // 标记是否需要居中适配（首次渲染 / 切换区域 / 重置时）
    let needsCentering = true;

    // 区域定义
    const REGIONS = {
        left:   { title: '哲学基础',              chapterRange: [0, 2], color: '#e85d75' },
        right:  { title: '政治经济学',            chapterRange: [3, 4], color: '#6cbf84' },
        bottom: { title: '科学社会主义 & 复习建议', chapterRange: [5, 9], color: '#ff7eb3' },
    };

    // ----------------------------------------
    // 工具函数
    // ----------------------------------------
    function cleanText(text) {
        return text
            .replace(/\*\*/g, '')
            .replace(/`/g, '')
            .replace(/^\d+\.\s*/, '')
            .trim();
    }

    function escapeHtml(s) {
        return String(s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function getChapterColor(node) {
        if (!node) return ROOT_COLOR;
        if (node.isRegionLabel) return node.regionColor || ROOT_COLOR;
        if (node.depth === 0) return ROOT_COLOR;
        if (node.chapter !== undefined) {
            const idx = node.chapter;
            if (idx >= 0 && idx < CHAPTER_COLORS.length) return CHAPTER_COLORS[idx];
        }
        if (node.parent && node.parent !== node) return getChapterColor(node.parent);
        return ROOT_COLOR;
    }

    function fetchWithTimeout(url, timeoutMs) {
        if (activeAbortController) activeAbortController.abort();
        activeAbortController = new AbortController();
        const signal = activeAbortController.signal;
        const timer = new Promise((_, reject) => {
            const id = setTimeout(() => { activeAbortController.abort(); reject(new Error('请求超时')); }, timeoutMs);
            signal.addEventListener('abort', () => clearTimeout(id), { once: true });
        });
        return Promise.race([fetch(url, { signal }), timer]);
    }

    // ----------------------------------------
    // Markdown 解析为树
    // ----------------------------------------
    function parseMarkdown(md) {
        const lines = md.split('\n');
        const root = {
            title: '马原期末复习思维导图',
            children: [],
            level: 0, depth: 0, expanded: true,
            id: 'n0',
        };
        const headingStack = [root];
        let listStack = [{ indent: -1, node: root }];
        let nodeIdCounter = 1;

        for (const line of lines) {
            if (!line.trim()) continue;
            const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
            const listMatch = line.match(/^(\s*)(?:[-*]|\d+\.)\s+(.+)$/);

            if (headingMatch) {
                const level = headingMatch[1].length;
                const title = cleanText(headingMatch[2]);
                if (headingStack.length === 1 && title === root.title) continue;

                while (headingStack.length > 1 &&
                       headingStack[headingStack.length - 1].level >= level) {
                    headingStack.pop();
                }
                const parent = headingStack[headingStack.length - 1];
                const node = {
                    title, children: [], level,
                    depth: parent.depth + 1,
                    expanded: parent.depth + 1 <= 1,
                    id: 'n' + (nodeIdCounter++),
                };
                parent.children.push(node);
                headingStack.push(node);
                listStack = [{ indent: -1, node }];
            } else if (listMatch) {
                const indent = listMatch[1].length;
                const title = cleanText(listMatch[2]);
                while (listStack.length > 1 &&
                       listStack[listStack.length - 1].indent >= indent) {
                    listStack.pop();
                }
                const parent = listStack[listStack.length - 1].node;
                const node = {
                    title, children: [], level: 0,
                    depth: parent.depth + 1,
                    expanded: false,
                    id: 'n' + (nodeIdCounter++),
                };
                parent.children.push(node);
                listStack.push({ indent, node });
            }
        }

        // 建立 parent 引用
        (function buildParentRefs(node, parent) {
            node.parent = parent;
            node.children.forEach(c => buildParentRefs(c, node));
        })(root, root);

        // 为 depth=1 的节点分配 chapter 索引（0-based）
        root.children.forEach(child => {
            const match = child.title.match(/第(\d+)(?:、(\d+))?章/);
            if (match) {
                const start = parseInt(match[1]) - 1;
                child.chapter = start;
                if (match[2]) child._endChapter = parseInt(match[2]) - 1;
            } else {
                child.chapter = undefined;
            }
            (function assignChap(n, ch) {
                if (n !== child && n.depth >= 1) n.chapter = ch;
                n.children.forEach(c => assignChap(c, ch));
            })(child, child.chapter);
        });

        return root;
    }

    function chapterInRegion(chapterIdx, regionKey) {
        if (chapterIdx === undefined) return false;
        const range = REGIONS[regionKey].chapterRange;
        return chapterIdx >= range[0] && chapterIdx <= range[1];
    }

    // ----------------------------------------
    // 树布局（水平 tidy tree）
    // ----------------------------------------
    let leafCounter = 0;

    function layout(node, depth, offsetX, offsetY) {
        node.x = offsetX + depth * LEVEL_WIDTH;
        const visible = node.expanded && node.children ? node.children : [];
        if (visible.length === 0) {
            node.y = offsetY + leafCounter * (NODE_HEIGHT + NODE_GAP);
            leafCounter++;
        } else {
            visible.forEach(c => layout(c, depth + 1, offsetX, offsetY));
            const first = visible[0];
            const last = visible[visible.length - 1];
            node.y = (first.y + last.y) / 2;
        }
    }

    function collect(node, nodes, edges) {
        nodes.push(node);
        nodeMap[node.id] = node;
        if (node.expanded && node.children) {
            node.children.forEach(child => {
                edges.push({ parent: node, child });
                collect(child, nodes, edges);
            });
        }
    }

    function scheduleRender() {
        if (renderTimer !== null) cancelAnimationFrame(renderTimer);
        renderTimer = requestAnimationFrame(() => { renderTimer = null; render(); });
    }

    // ----------------------------------------
    // 区域布局计算
    // ----------------------------------------
    function buildRegionLabel(regionKey) {
        const cfg = REGIONS[regionKey];
        const chapters = treeData.children.filter(c => chapterInRegion(c.chapter, regionKey));
        if (regionKey === 'bottom') {
            treeData.children.filter(c =>
                c.chapter === undefined && c.title.includes('复习')
            ).forEach(n => {
                if (!chapters.includes(n)) chapters.push(n);
            });
        }
        return {
            title: cfg.title,
            children: chapters,
            depth: 0,
            expanded: true,
            isRegionLabel: true,
            regionColor: cfg.color,
            id: 'region-' + regionKey,
        };
    }

    function layoutSingleRegion(regionKey) {
        const label = buildRegionLabel(regionKey);
        leafCounter = 0;
        layout(label, 0, 0, 0);
        const nodes = [], edges = [];
        collect(label, nodes, edges);

        let minY = Infinity, maxY = -Infinity, maxX = 0;
        nodes.forEach(n => {
            minY = Math.min(minY, n.y);
            maxY = Math.max(maxY, n.y + NODE_HEIGHT);
            maxX = Math.max(maxX, n.x + NODE_WIDTH);
        });

        return {
            nodes, edges,
            bounds: { minX: -40, minY: minY - 40, maxX: maxX + 40, maxY: maxY + 40 },
            regions: {
                [regionKey]: {
                    x: -40, y: minY - 40,
                    width: maxX + 80, height: maxY - minY + 80,
                    color: REGIONS[regionKey].color,
                }
            }
        };
    }

    function layoutAllRegions() {
        const allNodes = [], allEdges = [];

        const leftLabel   = buildRegionLabel('left');
        const rightLabel  = buildRegionLabel('right');
        const bottomLabel = buildRegionLabel('bottom');

        // 左侧区域
        leafCounter = 0;
        layout(leftLabel, 0, 0, 0);
        const leftNodes = [], leftEdges = [];
        collect(leftLabel, leftNodes, leftEdges);
        let leftMinY = Infinity, leftMaxY = -Infinity, leftMaxX = 0;
        leftNodes.forEach(n => {
            leftMinY = Math.min(leftMinY, n.y);
            leftMaxY = Math.max(leftMaxY, n.y + NODE_HEIGHT);
            leftMaxX = Math.max(leftMaxX, n.x + NODE_WIDTH);
        });

        // 右侧区域
        leafCounter = 0;
        const rightOffsetX = leftMaxX + REGION_GAP;
        layout(rightLabel, 0, rightOffsetX, 0);
        const rightNodes = [], rightEdges = [];
        collect(rightLabel, rightNodes, rightEdges);
        let rightMinY = Infinity, rightMaxY = -Infinity, rightMaxX = 0;
        rightNodes.forEach(n => {
            rightMinY = Math.min(rightMinY, n.y);
            rightMaxY = Math.max(rightMaxY, n.y + NODE_HEIGHT);
            rightMaxX = Math.max(rightMaxX, n.x + NODE_WIDTH);
        });

        // 底部区域
        leafCounter = 0;
        const bottomOffsetY = Math.max(leftMaxY, rightMaxY) + REGION_GAP;
        layout(bottomLabel, 0, 0, bottomOffsetY);
        const bottomNodes = [], bottomEdges = [];
        collect(bottomLabel, bottomNodes, bottomEdges);
        let bottomMinY = Infinity, bottomMaxY = -Infinity, bottomMaxX = 0;
        bottomNodes.forEach(n => {
            bottomMinY = Math.min(bottomMinY, n.y);
            bottomMaxY = Math.max(bottomMaxY, n.y + NODE_HEIGHT);
            bottomMaxX = Math.max(bottomMaxX, n.x + NODE_WIDTH);
        });

        allNodes.push(...leftNodes, ...rightNodes, ...bottomNodes);
        allEdges.push(...leftEdges, ...rightEdges, ...bottomEdges);

        const totalMaxX = Math.max(leftMaxX, rightMaxX, bottomMaxX);
        const bounds = {
            minX: -40,
            minY: Math.min(leftMinY, rightMinY) - 40,
            maxX: totalMaxX + 40,
            maxY: bottomMaxY + 40,
        };

        const regions = {
            left: {
                x: -40, y: leftMinY - 40,
                width: leftMaxX + 80, height: leftMaxY - leftMinY + 80,
                color: REGIONS.left.color,
            },
            right: {
                x: rightOffsetX - 40, y: rightMinY - 40,
                width: rightMaxX - rightOffsetX + 80, height: rightMaxY - rightMinY + 80,
                color: REGIONS.right.color,
            },
            bottom: {
                x: -40, y: bottomOffsetY - 40,
                width: bottomMaxX + 80, height: bottomMaxY - bottomOffsetY + 80,
                color: REGIONS.bottom.color,
            },
        };

        return { nodes: allNodes, edges: allEdges, bounds, regions };
    }

    function layoutRegions() {
        nodeMap = {};
        if (!treeData || !treeData.children || treeData.children.length === 0) {
            return { nodes: [], edges: [], bounds: { minX: 0, minY: 0, maxX: 400, maxY: 200 }, regions: {} };
        }
        if (currentRegion === 'all') return layoutAllRegions();
        return layoutSingleRegion(currentRegion);
    }

    // ----------------------------------------
    // viewBox 初始化（仅执行一次）
    // ----------------------------------------
    function initViewBox() {
        if (viewBoxInitialized || !svg) return;
        const rect = svg.getBoundingClientRect();
        vbWidth = rect.width || 900;
        vbHeight = rect.height || 600;
        svg.setAttribute('viewBox', `0 0 ${vbWidth} ${vbHeight}`);
        viewBoxInitialized = true;
    }

    // 计算使内容居中适配的 transform
    function centerContent(bounds) {
        if (!viewBoxInitialized) return;
        const contentW = bounds.maxX - bounds.minX;
        const contentH = bounds.maxY - bounds.minY;

        const padFactor = 0.9;
        const scaleX = (vbWidth * padFactor) / contentW;
        const scaleY = (vbHeight * padFactor) / contentH;
        const scale = Math.min(scaleX, scaleY, 1);

        const tx = (vbWidth - contentW * scale) / 2 - bounds.minX * scale;
        const ty = (vbHeight - contentH * scale) / 2 - bounds.minY * scale;

        transform = { x: tx, y: ty, scale };
    }

    // ----------------------------------------
    // 渲染
    // ----------------------------------------
    function render() {
        if (!treeData || !zoomGroup) return;

        if (!viewBoxInitialized) initViewBox();

        const layoutData = layoutRegions();
        const { nodes, edges, bounds, regions } = layoutData;

        if (nodes.length === 0) {
            zoomGroup.innerHTML = '';
            return;
        }

        // 仅在需要时居中适配（首次渲染 / 切换区域 / 重置）
        if (needsCentering) {
            centerContent(bounds);
            needsCentering = false;
        }

        // 区域背景
        const regionsHtml = Object.entries(regions).map(([key, r]) =>
            `<rect class="mm-region" x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}"
                   fill="rgba(255,255,255,0.02)" stroke="${r.color}"
                   stroke-width="2" stroke-dasharray="8,4" rx="12"/>`
        ).join('');

        // 连接线
        const edgesHtml = edges.map(edge => {
            const x1 = edge.parent.x + NODE_WIDTH;
            const y1 = edge.parent.y + NODE_HEIGHT / 2;
            const x2 = edge.child.x;
            const y2 = edge.child.y + NODE_HEIGHT / 2;
            const mx = (x1 + x2) / 2;
            const d = `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
            const color = getChapterColor(edge.child);
            return `<path class="mm-edge" d="${d}" style="stroke:${color}"/>`;
        }).join('');

        // 节点
        const nodesHtml = nodes.map(node => {
            const color = getChapterColor(node);
            const hasChildren = node.children && node.children.length > 0;
            const arrow = hasChildren
                ? `<span class="mm-arrow" style="color:${color}">${node.expanded ? '▼' : '▶'}</span>`
                : '';
            const depthClass = `mm-depth-${Math.min(node.depth, 4)}`;
            const labelClass = node.isRegionLabel ? ' mm-region-label' : '';
            return `
                <g class="mm-node ${depthClass}${labelClass}" transform="translate(${node.x},${node.y})" data-id="${node.id}">
                    <foreignObject width="${NODE_WIDTH}" height="${NODE_HEIGHT}">
                        <div xmlns="http://www.w3.org/1999/xhtml" class="mm-card" style="--node-color:${color}">
                            <div class="mm-title">${escapeHtml(node.title)}</div>
                            ${arrow}
                        </div>
                    </foreignObject>
                </g>`;
        }).join('');

        zoomGroup.innerHTML = regionsHtml + edgesHtml + nodesHtml;

        // 应用 transform
        applyTransform();

        // 节点点击展开/折叠
        zoomGroup.querySelectorAll('.mm-node').forEach(g => {
            g.addEventListener('click', e => {
                e.stopPropagation();
                const id = g.getAttribute('data-id');
                const node = nodeMap[id];
                if (node && node.children && node.children.length > 0) {
                    node.expanded = !node.expanded;
                    scheduleRender();
                }
            });
        });
    }

    // ----------------------------------------
    // 平移与缩放
    // viewBox 已固定，所有平移直接用像素差值
    // ----------------------------------------
    function applyTransform() {
        if (!zoomGroup) return;
        zoomGroup.setAttribute('transform',
            `translate(${transform.x},${transform.y}) scale(${transform.scale})`);
    }

    function initInteraction() {
        let isDragging = false;
        let startX = 0, startY = 0, startTx = 0, startTy = 0;

        svg.addEventListener('mousedown', e => {
            if (e.target.closest('.mm-node')) return;
            isDragging = true;
            startX = e.clientX; startY = e.clientY;
            startTx = transform.x; startTy = transform.y;
            svg.style.cursor = 'grabbing';
            e.preventDefault();
        });
        window.addEventListener('mousemove', e => {
            if (!isDragging) return;
            transform.x = startTx + (e.clientX - startX);
            transform.y = startTy + (e.clientY - startY);
            applyTransform();
        });
        window.addEventListener('mouseup', () => {
            if (isDragging) { isDragging = false; svg.style.cursor = 'grab'; }
        });

        // 滚轮交互：
        //   - Ctrl/Cmd + 滚轮 = 以鼠标位置为中心缩放
        //   - 普通滚轮 = 平移（垂直滚动上下移动，Shift+滚轮或横向滚轮左右移动）
        // 这样用户可以用滚轮直接滚动浏览超出视口的思维导图区域
        svg.addEventListener('wheel', e => {
            e.preventDefault();

            // 缩放模式：Ctrl/Cmd + 滚轮
            if (e.ctrlKey || e.metaKey) {
                const delta = e.deltaY > 0 ? 0.9 : 1.1;
                const newScale = Math.max(0.1, Math.min(5.0, transform.scale * delta));

                const rect = svg.getBoundingClientRect();
                const mx = e.clientX - rect.left;
                const my = e.clientY - rect.top;

                const svgX = (mx - transform.x) / transform.scale;
                const svgY = (my - transform.y) / transform.scale;

                transform.x = mx - svgX * newScale;
                transform.y = my - svgY * newScale;
                transform.scale = newScale;
            }
            // 平移模式：普通滚轮
            else {
                // deltaX 支持触控板水平滚动；Shift+垂直滚轮也转为水平滚动
                const dx = e.deltaX !== 0 ? e.deltaX : (e.shiftKey ? e.deltaY : 0);
                const dy = e.shiftKey ? 0 : e.deltaY;
                transform.x -= dx;
                transform.y -= dy;
            }

            applyTransform();
        }, { passive: false });

        // 键盘方向键平移（焦点在 SVG 上时生效）
        svg.setAttribute('tabindex', '0');
        svg.addEventListener('keydown', e => {
            const step = 40;
            let handled = true;
            switch (e.key) {
                case 'ArrowUp':    transform.y += step; break;
                case 'ArrowDown':  transform.y -= step; break;
                case 'ArrowLeft':  transform.x += step; break;
                case 'ArrowRight': transform.x -= step; break;
                case '+': case '=':
                    { const ns = Math.min(5.0, transform.scale * 1.15);
                      const cx = vbWidth / 2, cy = vbHeight / 2;
                      const sx = (cx - transform.x) / transform.scale;
                      const sy = (cy - transform.y) / transform.scale;
                      transform.x = cx - sx * ns; transform.y = cy - sy * ns;
                      transform.scale = ns; break; }
                case '-': case '_':
                    { const ns = Math.max(0.1, transform.scale * 0.87);
                      const cx = vbWidth / 2, cy = vbHeight / 2;
                      const sx = (cx - transform.x) / transform.scale;
                      const sy = (cy - transform.y) / transform.scale;
                      transform.x = cx - sx * ns; transform.y = cy - sy * ns;
                      transform.scale = ns; break; }
                default: handled = false;
            }
            if (handled) { e.preventDefault(); applyTransform(); }
        });

        // 触摸支持
        let touchStart = null, activeTouchId = null;
        svg.addEventListener('touchstart', e => {
            if (e.touches.length === 1) {
                const t = e.touches[0];
                activeTouchId = t.identifier;
                touchStart = { x: t.clientX, y: t.clientY, tx: transform.x, ty: transform.y };
            }
        }, { passive: true });
        svg.addEventListener('touchmove', e => {
            if (!touchStart || activeTouchId === null) return;
            let at = null;
            for (let i = 0; i < e.touches.length; i++) {
                if (e.touches[i].identifier === activeTouchId) { at = e.touches[i]; break; }
            }
            if (!at) return;
            e.preventDefault();
            transform.x = touchStart.tx + (at.clientX - touchStart.x);
            transform.y = touchStart.ty + (at.clientY - touchStart.y);
            applyTransform();
        }, { passive: false });
        svg.addEventListener('touchend', e => {
            let still = false;
            for (let i = 0; i < e.touches.length; i++) {
                if (e.touches[i].identifier === activeTouchId) { still = true; break; }
            }
            if (!still) { touchStart = null; activeTouchId = null; }
        }, { passive: true });
        svg.addEventListener('touchcancel', () => { touchStart = null; activeTouchId = null; }, { passive: true });
    }

    // ----------------------------------------
    // 工具栏
    // ----------------------------------------
    function setAllExpanded(node, expanded, keepDepth) {
        if (!node.isRegionLabel && node.depth > keepDepth) node.expanded = expanded;
        if (node.children) node.children.forEach(c => setAllExpanded(c, expanded, keepDepth));
    }

    function updateRegionBtnState() {
        document.querySelectorAll('#mm-region-btns .mm-region-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.region === currentRegion);
        });
    }

    function initToolbar() {
        const toolbar = document.getElementById('mindmap-toolbar');
        if (!toolbar) return;

        toolbar.addEventListener('click', e => {
            // 区域选择按钮
            const regionBtn = e.target.closest('.mm-region-btn');
            if (regionBtn) {
                const region = regionBtn.dataset.region;
                if (region && region !== currentRegion) {
                    currentRegion = region;
                    updateRegionBtnState();
                    needsCentering = true;
                    scheduleRender();
                }
                return;
            }

            // 操作按钮
            const btn = e.target.closest('.mm-btn');
            if (!btn) return;
            const action = btn.getAttribute('data-action');
            switch (action) {
                case 'expand-all':
                    if (!treeData) return;
                    setAllExpanded(treeData, true, 0);
                    scheduleRender();
                    break;
                case 'collapse-all':
                    if (!treeData) return;
                    setAllExpanded(treeData, false, 1);
                    treeData.expanded = true;
                    treeData.children.forEach(c => { c.expanded = true; });
                    scheduleRender();
                    break;
                case 'zoom-in': {
                    const cx = vbWidth / 2, cy = vbHeight / 2;
                    const ns = Math.min(5.0, transform.scale * 1.2);
                    const sx = (cx - transform.x) / transform.scale;
                    const sy = (cy - transform.y) / transform.scale;
                    transform.x = cx - sx * ns;
                    transform.y = cy - sy * ns;
                    transform.scale = ns;
                    applyTransform();
                    break;
                }
                case 'zoom-out': {
                    const cx = vbWidth / 2, cy = vbHeight / 2;
                    const ns = Math.max(0.1, transform.scale * 0.83);
                    const sx = (cx - transform.x) / transform.scale;
                    const sy = (cy - transform.y) / transform.scale;
                    transform.x = cx - sx * ns;
                    transform.y = cy - sy * ns;
                    transform.scale = ns;
                    applyTransform();
                    break;
                }
                case 'fit-content':
                    needsCentering = true;
                    scheduleRender();
                    break;
                case 'reset':
                    transform = { x: 0, y: 0, scale: 1 };
                    needsCentering = true;
                    scheduleRender();
                    break;
            }
        });
    }

    // ----------------------------------------
    // 初始化
    // ----------------------------------------
    function init() {
        if (initialized) return;
        initialized = true;

        svg = document.getElementById('mindmapSvg');
        if (!svg) { initialized = false; return; }
        svg.style.cursor = 'grab';

        if (!zoomGroup) {
            zoomGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            zoomGroup.setAttribute('id', 'mindmap-zoom-group');
            svg.appendChild(zoomGroup);
        }

        initToolbar();
        initInteraction();

        fetchWithTimeout('../content/data/马原期末复习思维导图.md', FETCH_TIMEOUT_MS)
            .then(r => { if (!r.ok) throw new Error('加载失败'); return r.text(); })
            .then(md => {
                treeData = parseMarkdown(md);
                if (!treeData) throw new Error('解析失败');
                needsCentering = true;
                render();
                activeAbortController = null;
            })
            .catch(err => {
                activeAbortController = null;
                if (err.name === 'AbortError') return;
                console.error('思维导图加载失败:', err);
                if (zoomGroup) {
                    zoomGroup.innerHTML = `
                        <foreignObject width="400" height="100" x="40" y="40">
                            <div xmlns="http://www.w3.org/1999/xhtml" style="color:#999;padding:20px;">
                                思维导图加载失败，请刷新页面重试
                            </div>
                        </foreignObject>`;
                }
            });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
