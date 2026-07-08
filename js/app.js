// 页面加载完成后执行
document.addEventListener('DOMContentLoaded', () => {
    // 初始化粒子背景（首页）
    initParticleBackground();

    // 初始化 SPA 路由
    initRouter();

    // 加载 Markdown 内容
    loadMarkdownFiles();

    // 初始化选择题模块
    initQuiz();

    // 初始化原文精读模块
    initReadDeep();

    // 初始化收藏夹模块
    initFavorites();
});

// ============================================
// SPA 路由 —— 基于 hash 的页面切换（非滚动定位）
// 所有按钮触发的页面跳转均通过修改 location.hash 完成，
// 由 hashchange 事件统一处理视图替换。
// ============================================
const ROUTES = ['home', 'mindmap', 'read-deep', 'review', 'qa', 'quiz'];

function initRouter() {
    // 首次加载若无 hash，默认进入思维导图页面（跳过首页动画）
    if (!window.location.hash) {
        window.location.hash = '#/mindmap';
    }
    window.addEventListener('hashchange', handleRoute);
    handleRoute();
}

function handleRoute() {
    const raw = window.location.hash.replace(/^#\/?/, '');
    const route = ROUTES.includes(raw) ? raw : 'mindmap';

    // 若 hash 非法或为空，回退到思维导图页面（不经过首页）
    if (raw !== route) {
        window.location.hash = '#/mindmap';
        return;
    }

    // 切换页面视图：仅显示当前路由对应的 .page
    document.querySelectorAll('.page').forEach(page => {
        page.classList.toggle('active', page.dataset.route === route);
    });

    // 同步导航按钮高亮态
    document.querySelectorAll('.nav-btn, .home-button').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.route === route);
    });

    // 每次页面切换将内容滚动区重置回顶部
    const content = document.getElementById('appContent');
    if (content) content.scrollTop = 0;

    // 首页重新触发逐字标题动画
    if (route === 'home') {
        replayTitleAnimation();
    }

    // 进入原文精读页时，默认加载第一章
    if (route === 'read-deep' && typeof currentChapter !== 'undefined' && currentChapter === -1) {
        switchChapter(0);
    }
}

function replayTitleAnimation() {
    const chars = document.querySelectorAll('.main-title .char');
    chars.forEach(c => {
        c.style.animation = 'none';
        // 强制重排以重启动画
        void c.offsetWidth;
        c.style.animation = '';
    });
}

// ============================================
// 粒子背景动画 —— 画布尺寸基于固定框架内容区，与视口无关
// ============================================
function initParticleBackground() {
    const canvas = document.getElementById('particleCanvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const particles = [];
    const particleCount = 70;

    // 按内容区实际尺寸设置画布（固定布局下尺寸稳定）
    function resizeCanvas() {
        const parent = canvas.parentElement;
        if (!parent) return;
        canvas.width = parent.clientWidth;
        canvas.height = parent.clientHeight;
    }

    resizeCanvas();
    // 框架尺寸固定，仅在窗口缩放时同步一次（画布尺寸不变，但保持监听）
    window.addEventListener('resize', resizeCanvas);

    class Particle {
        constructor() {
            this.x = Math.random() * canvas.width;
            this.y = Math.random() * canvas.height;
            this.vx = (Math.random() - 0.5) * 0.3;
            this.vy = (Math.random() - 0.5) * 0.3;
            this.radius = Math.random() * 1.5 + 0.5;
            this.opacity = Math.random() * 0.5 + 0.2;
        }

        update() {
            this.x += this.vx;
            this.y += this.vy;

            if (this.x < 0 || this.x > canvas.width) this.vx *= -1;
            if (this.y < 0 || this.y > canvas.height) this.vy *= -1;

            this.x = Math.max(0, Math.min(canvas.width, this.x));
            this.y = Math.max(0, Math.min(canvas.height, this.y));
        }

        draw() {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 255, 255, ${this.opacity})`;
            ctx.fill();
        }
    }

    for (let i = 0; i < particleCount; i++) {
        particles.push(new Particle());
    }

    function drawConnections() {
        for (let i = 0; i < particles.length; i++) {
            for (let j = i + 1; j < particles.length; j++) {
                const dx = particles[i].x - particles[j].x;
                const dy = particles[i].y - particles[j].y;
                const distance = Math.sqrt(dx * dx + dy * dy);

                if (distance < 120) {
                    const opacity = (1 - distance / 120) * 0.15;
                    ctx.beginPath();
                    ctx.moveTo(particles[i].x, particles[i].y);
                    ctx.lineTo(particles[j].x, particles[j].y);
                    ctx.strokeStyle = `rgba(255, 255, 255, ${opacity})`;
                    ctx.lineWidth = 0.5;
                    ctx.stroke();
                }
            }
        }
    }

    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        particles.forEach(particle => {
            particle.update();
            particle.draw();
        });

        drawConnections();
        requestAnimationFrame(animate);
    }

    animate();
}

// ============================================
// 加载 Markdown 文件
// ============================================
function loadMarkdownFiles() {
    const files = [
        { file: '../content/data/马原期末重点（严格版）.md', target: 'knowledgeContent' },
        { file: '../content/data/马原期末重点梳理.md', target: 'reviewContent' },
        { file: '../content/data/马原简答题.md', target: 'qaContent' }
    ];

    files.forEach(({ file, target }) => {
        fetch(file)
            .then(response => {
                if (!response.ok) throw new Error(`Failed to load ${file}`);
                return response.text();
            })
            .then(markdown => {
                const html = marked.parse(markdown);
                const targetElement = document.getElementById(target);
                if (targetElement) {
                    targetElement.innerHTML = html;
                }
            })
            .catch(error => {
                console.error(`Error loading ${file}:`, error);
                const targetElement = document.getElementById(target);
                if (targetElement) {
                    targetElement.innerHTML = '<p style="color: #666; text-align: center; padding: 40px;">内容加载失败，请刷新页面重试</p>';
                }
            });
    });
}

// ============================================
// 选择题模块
// ============================================
let allQuestions = [];
let quizQuestions = [];          // 本次练习使用的题目（应用了题量/顺序后）
let currentQuestionIndex = 0;
let userAnswers = {};            // 已提交答案 { index: 'A' | 'ABC' }（锁定，用于判分）
let pendingChoices = {};         // 未提交的临时选择 { index: 'A' | 'ABC' }
let instantMode = true;          // 是否立即出答案

const DONE_KEY = 'mayuan_done_questions';

// —— 做过/未做过的题目记录（localStorage 持久化） ——
function getDoneIds() {
    try {
        const arr = JSON.parse(localStorage.getItem(DONE_KEY) || '[]');
        return new Set(arr);
    } catch (e) { return new Set(); }
}

function markQuestionDone(id) {
    const set = getDoneIds();
    if (!set.has(id)) {
        set.add(id);
        localStorage.setItem(DONE_KEY, JSON.stringify([...set]));
    }
}

function initQuiz() {
    const startBtn = document.getElementById('quiz-start');
    const resetBtn = document.getElementById('quiz-reset');
    const chapterFilter = document.getElementById('quiz-chapter');
    const typeFilter = document.getElementById('quiz-type');
    const scopeFilter = document.getElementById('quiz-scope');
    const instantToggle = document.getElementById('quiz-instant');

    if (!startBtn || !resetBtn) return;

    // 加载题库
    fetch('../js/questions.json')
        .then(response => response.json())
        .then(data => {
            allQuestions = data;
            updateQuizStats();
        })
        .catch(error => {
            console.error('加载题库失败:', error);
            document.getElementById('quiz-content').innerHTML =
                '<div class="quiz-empty">题库加载失败，请刷新页面重试</div>';
        });

    // 开始练习按钮：根据范围/抽题方式/题量构建本次练习
    startBtn.addEventListener('click', () => {
        startQuiz();
    });

    // 重新开始按钮：清空当前练习
    resetBtn.addEventListener('click', () => {
        quizQuestions = [];
        currentQuestionIndex = 0;
        userAnswers = {};
        pendingChoices = {};
        document.getElementById('quiz-content').innerHTML =
            '<div class="quiz-empty">选择章节、题型、题量与抽题方式后点击"开始练习"</div>';
        updateQuizStats();
    });

    // 筛选器变化：仅刷新可用题目统计，不打断当前练习
    chapterFilter.addEventListener('change', updateQuizStats);
    typeFilter.addEventListener('change', updateQuizStats);
    if (scopeFilter) scopeFilter.addEventListener('change', updateQuizStats);

    // 立即出答案开关
    if (instantToggle) {
        instantMode = instantToggle.checked;
        instantToggle.addEventListener('change', () => {
            instantMode = instantToggle.checked;
            // 切换时不影响已提交的题目，仅重新渲染以调整交互提示
            if (quizQuestions.length > 0) renderQuestion();
        });
    }
}

// 根据当前筛选条件构建题池（不含题量/顺序）
function buildPool() {
    const chapter = document.getElementById('quiz-chapter').value;
    const type = document.getElementById('quiz-type').value;
    const scope = document.getElementById('quiz-scope').value;
    const doneIds = getDoneIds();

    return allQuestions.filter(q => {
        const chapterMatch = chapter === 'all' || q.chapter === chapter;
        const typeMatch = type === 'all' || q.type === type;
        let scopeMatch = true;
        if (scope === 'done') scopeMatch = doneIds.has(q.id);
        else if (scope === 'undone') scopeMatch = !doneIds.has(q.id);
        return chapterMatch && typeMatch && scopeMatch;
    });
}

// 开始练习：应用范围筛选 + 抽题方式 + 题量限制
function startQuiz() {
    const pool = buildPool();
    const order = document.getElementById('quiz-order').value;
    const countVal = document.getElementById('quiz-count').value;

    if (pool.length === 0) {
        quizQuestions = [];
        currentQuestionIndex = 0;
        userAnswers = {};
        pendingChoices = {};
        document.getElementById('quiz-content').innerHTML =
            '<div class="quiz-empty">没有符合条件的题目，请调整筛选条件</div>';
        updateQuizStats();
        return;
    }

    let list = [...pool];
    // 随机抽题：Fisher-Yates 洗牌
    if (order === 'random') {
        for (let i = list.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [list[i], list[j]] = [list[j], list[i]];
        }
    }
    // 题量限制
    if (countVal !== 'all') {
        const n = parseInt(countVal, 10);
        if (!isNaN(n) && n > 0) list = list.slice(0, n);
    }

    quizQuestions = list;
    currentQuestionIndex = 0;
    userAnswers = {};
    pendingChoices = {};
    renderQuestion();
}

function renderQuestion() {
    if (quizQuestions.length === 0) {
        document.getElementById('quiz-content').innerHTML =
            '<div class="quiz-empty">暂无题目，请点击"开始练习"</div>';
        return;
    }

    const question = quizQuestions[currentQuestionIndex];
    const submitted = userAnswers[currentQuestionIndex] !== undefined;
    const pending = pendingChoices[currentQuestionIndex] || '';

    let html = `
        <div class="quiz-question" style="animation: fadeInUp 0.4s ease-out;">
            <div class="quiz-question-header">
                <span class="quiz-question-number">第 ${currentQuestionIndex + 1} / ${quizQuestions.length} 题</span>
                <div class="quiz-header-right">
                    <span class="quiz-question-type">${question.type === 'single' ? '单选' : '多选'}</span>
                    <button class="quiz-fav-star ${isFavorite(question.id) ? 'favorited' : ''}"
                            onclick="toggleFavoriteFromQuiz(${question.id})"
                            title="${isFavorite(question.id) ? '取消收藏' : '收藏此题'}">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="${isFavorite(question.id) ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                        </svg>
                    </button>
                </div>
            </div>
            <div class="quiz-question-text">${question.question}</div>
            <div class="quiz-options">
    `;

    question.options.forEach((opt, idx) => {
        let optionClass = 'quiz-option';
        let delay = 0.1 + idx * 0.05;

        if (submitted) {
            // 已提交：显示正确/错误标记
            const userAnswer = userAnswers[currentQuestionIndex];
            if (question.answer.includes(opt.label)) {
                optionClass += ' correct';
            } else if (userAnswer.includes(opt.label)) {
                optionClass += ' wrong';
            }
            if (userAnswer.includes(opt.label)) optionClass += ' selected';
        } else if (pending.includes(opt.label)) {
            // 未提交：仅高亮当前选择
            optionClass += ' selected';
        }

        const clickable = !submitted;
        html += `
            <div class="${optionClass}"
                 data-label="${opt.label}"
                 style="animation: slideInOption 0.3s ease-out ${delay}s both;"
                 ${clickable ? 'onclick="selectAnswer(\'' + opt.label + '\')"' : ''}>
                <span class="quiz-option-label">${opt.label}.</span>
                <span class="quiz-option-text">${opt.text}</span>
            </div>
        `;
    });

    html += `</div>`;

    if (submitted) {
        // 已提交：显示结果
        const userAnswer = userAnswers[currentQuestionIndex];
        const isCorrect = userAnswer === question.answer ||
                         (question.type === 'multiple' &&
                          userAnswer.split('').sort().join('') === question.answer.split('').sort().join(''));

        html += `
            <div class="quiz-result ${isCorrect ? 'correct' : 'wrong'}" style="animation: slideIn 0.4s ease-out 0.3s both;">
                ${isCorrect ? '✓ 回答正确' : '✗ 回答错误'}
                <div class="quiz-result-answer">正确答案：${question.answer}</div>
            </div>
        `;

        // 显示详细解析（仅当题目包含有效解析内容时）
        const explanation = question.explanation;
        const isTimestampArtifact = (s) => /^\s*\/\d+\s+\d+:\d+\s*$/.test(s);
        const hasExplanation = explanation && (
            (typeof explanation === 'string' && explanation.trim() !== '' && !isTimestampArtifact(explanation)) ||
            (typeof explanation === 'object' && (
                explanation.reasoning ||
                explanation.concepts ||
                explanation.misconceptions ||
                explanation.references
            ))
        );

        if (hasExplanation) {
            html += `<div class="quiz-explanation" style="animation: fadeInUp 0.4s ease-out 0.4s both;">`;
            html += `<div class="quiz-explanation-header"><span class="quiz-explanation-icon">📘</span><span class="quiz-explanation-title">题目解析</span></div>`;

            if (typeof explanation === 'object') {
                if (explanation.reasoning) {
                    html += `
                        <div class="quiz-explanation-section">
                            <div class="quiz-explanation-label"><span class="explanation-label-icon">✓</span> 正确答案与推理</div>
                            <div class="quiz-explanation-content">${explanation.reasoning}</div>
                        </div>
                    `;
                }
                if (explanation.concepts) {
                    html += `
                        <div class="quiz-explanation-section">
                            <div class="quiz-explanation-label"><span class="explanation-label-icon">🔑</span> 核心概念</div>
                            <div class="quiz-explanation-content">${explanation.concepts}</div>
                        </div>
                    `;
                }
                if (explanation.misconceptions) {
                    html += `
                        <div class="quiz-explanation-section">
                            <div class="quiz-explanation-label"><span class="explanation-label-icon">⚠️</span> 易错点提醒</div>
                            <div class="quiz-explanation-content">${explanation.misconceptions}</div>
                        </div>
                    `;
                }
                if (explanation.references) {
                    html += `
                        <div class="quiz-explanation-section">
                            <div class="quiz-explanation-label"><span class="explanation-label-icon">📚</span> 学习参考</div>
                            <div class="quiz-explanation-content">${explanation.references}</div>
                        </div>
                    `;
                }
            } else {
                html += `
                    <div class="quiz-explanation-section">
                        <div class="quiz-explanation-content">${explanation.replace(/\n/g, '<br>')}</div>
                    </div>
                `;
            }

            html += `</div>`;
        }
    } else {
        // 未提交：显示提交答案行
        const canSubmit = pending.length > 0;
        let hint;
        if (question.type === 'multiple') {
            hint = '勾选所有正确选项后点击"提交答案"';
        } else if (instantMode) {
            hint = '点击选项即提交';
        } else {
            hint = '选择一个选项后点击"提交答案"（可更改）';
        }
        html += `
            <div class="quiz-submit-row">
                <span class="quiz-submit-hint">${hint}</span>
                <button class="quiz-btn" onclick="submitAnswer()" ${canSubmit ? '' : 'disabled'}>提交答案</button>
            </div>
        `;
    }

    // 进度点
    html += `<div class="quiz-progress-dots" style="animation: fadeIn 0.4s ease-out 0.4s both;">`;
    for (let i = 0; i < quizQuestions.length; i++) {
        let dotClass = 'quiz-progress-dot';
        if (userAnswers[i] !== undefined) dotClass += ' answered';
        if (i === currentQuestionIndex) dotClass += ' current';
        html += `<div class="${dotClass}" onclick="jumpToQuestion(${i})"></div>`;
    }
    html += `</div>`;

    // 导航按钮
    html += `
        <div class="quiz-navigation" style="animation: fadeIn 0.4s ease-out 0.5s both;">
            <button class="quiz-nav-btn" onclick="prevQuestion()" ${currentQuestionIndex === 0 ? 'disabled' : ''}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 6px;">
                    <polyline points="15 18 9 12 15 6"></polyline>
                </svg>
                上一题
            </button>
            <button class="quiz-nav-btn" onclick="nextQuestion()" ${currentQuestionIndex === quizQuestions.length - 1 ? 'disabled' : ''}>
                下一题
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-left: 6px;">
                    <polyline points="9 18 15 12 9 6"></polyline>
                </svg>
            </button>
        </div>
    `;

    html += `</div>`;

    document.getElementById('quiz-content').innerHTML = html;
    updateQuizStats();
}

function selectAnswer(label) {
    if (quizQuestions.length === 0) return;
    // 已提交的题目不再响应点击
    if (userAnswers[currentQuestionIndex] !== undefined) return;

    const question = quizQuestions[currentQuestionIndex];

    // 立即模式 + 单选：点击即提交并出结果
    if (instantMode && question.type === 'single') {
        userAnswers[currentQuestionIndex] = label;
        markQuestionDone(question.id);
        // 自动记录错题
        if (label !== question.answer) {
            addWrongQuestion(question.id, label);
        }
        renderQuestion();
        return;
    }

    const current = pendingChoices[currentQuestionIndex] || '';
    if (question.type === 'single') {
        // 单选非立即模式：替换选择
        pendingChoices[currentQuestionIndex] = label;
    } else {
        // 多选：切换勾选
        if (current.includes(label)) {
            pendingChoices[currentQuestionIndex] = current.replace(label, '');
        } else {
            pendingChoices[currentQuestionIndex] = current + label;
        }
    }
    renderQuestion();
}

// 提交当前题目的临时选择，锁定答案并显示结果
function submitAnswer() {
    if (quizQuestions.length === 0) return;
    if (userAnswers[currentQuestionIndex] !== undefined) return;

    const pending = pendingChoices[currentQuestionIndex] || '';
    if (pending.length === 0) return;

    const question = quizQuestions[currentQuestionIndex];
    userAnswers[currentQuestionIndex] = pending;
    markQuestionDone(question.id);
    // 自动记录错题
    const isCorrect = pending === question.answer ||
                     (question.type === 'multiple' &&
                      pending.split('').sort().join('') === question.answer.split('').sort().join(''));
    if (!isCorrect) {
        addWrongQuestion(question.id, pending);
    }
    renderQuestion();
}

function prevQuestion() {
    if (currentQuestionIndex > 0) {
        currentQuestionIndex--;
        renderQuestion();
    }
}

function nextQuestion() {
    if (currentQuestionIndex < quizQuestions.length - 1) {
        currentQuestionIndex++;
        renderQuestion();
    }
}

function jumpToQuestion(index) {
    currentQuestionIndex = index;
    renderQuestion();
}

function updateQuizStats() {
    const statsEl = document.getElementById('quiz-stats');
    if (!statsEl) return;

    // 题池可用数（按当前筛选条件）
    const pool = allQuestions.length > 0 ? buildPool() : [];

    if (quizQuestions.length === 0) {
        statsEl.innerHTML = `
            <span class="quiz-stats-info">当前筛选可用 ${pool.length} 题 | 已做过 ${getDoneIds().size} 题</span>
            <span class="quiz-stats-progress">选择题库共 ${allQuestions.length} 题</span>
        `;
        return;
    }

    const total = quizQuestions.length;
    const answered = Object.keys(userAnswers).length;
    let correct = 0;

    for (let idx in userAnswers) {
        const question = quizQuestions[idx];
        const userAnswer = userAnswers[idx];

        if (userAnswer === question.answer ||
            (question.type === 'multiple' &&
             userAnswer.split('').sort().join('') === question.answer.split('').sort().join(''))) {
            correct++;
        }
    }

    const accuracy = answered > 0 ? ((correct / answered) * 100).toFixed(1) : 0;

    statsEl.innerHTML = `
        <span class="quiz-stats-info">共 ${total} 题 | 已答 ${answered} 题 | 正确 ${correct} 题</span>
        <span class="quiz-stats-progress">正确率：${accuracy}%</span>
    `;
}

// ============================================
// 原文精读模块 —— 基于文件夹 Markdown 文件的文本提取系统
// 直接从文档文件夹提取原文内容，支持章节导航与目录锚点跳转
// 知识点顺序严格保持原文档中的排列顺序
// ============================================
let currentChapter = -1;

const CHAPTERS = [
    {
        id: 1,
        title: '第一章 世界的物质性及发展规律',
        rawFile: '../content/data/ch1_keys.md',
        knowledgeFile: '../content/data/马原期末重点梳理.md',
        knowledgeSection: '第1章'
    },
    {
        id: 2,
        title: '第二章 实践与认识及其发展规律',
        rawFile: '../content/chapters/第二章_实践与认识及其发展规律.md',
        knowledgeFile: '../content/data/马原期末重点梳理.md',
        knowledgeSection: '第2章'
    },
    {
        id: 3,
        title: '第三章 人类社会及其发展规律',
        rawFile: '../content/chapters/第三章_人类社会及其发展规律.md',
        knowledgeFile: '../content/data/马原期末重点梳理.md',
        knowledgeSection: '第3章'
    },
    {
        id: 4,
        title: '第四章 资本主义的本质及规律',
        rawFile: '../content/chapters/第四章_资本主义的本质及规律.md',
        knowledgeFile: '../content/data/马原期末重点梳理.md',
        knowledgeSection: '第4章'
    },
    {
        id: 5,
        title: '第五章 资本主义的发展及其趋势',
        rawFile: '../content/chapters/第五章_资本主义的发展及其趋势.md',
        knowledgeFile: '../content/data/马原期末重点梳理.md',
        knowledgeSection: '第5章'
    },
    {
        id: 6,
        title: '第六章 社会主义的发展及其规律',
        rawFile: '../content/chapters/第六章_社会主义的发展及其规律.md',
        knowledgeFile: '../content/data/马原期末重点（严格版）.md',
        knowledgeSection: '第6章'
    },
    {
        id: 7,
        title: '第七章 共产主义崇高理想及其最终实现',
        rawFile: '../content/chapters/第七章_共产主义崇高理想及其最终实现.md',
        knowledgeFile: '../content/data/马原期末重点（严格版）.md',
        knowledgeSection: '第7章'
    }
];

function initReadDeep() {
    const chapterList = document.getElementById('chapterList');
    const prevBtn = document.getElementById('prevChapterBtn');
    const nextBtn = document.getElementById('nextChapterBtn');

    if (!chapterList) return;

    // 生成章节侧边栏
    chapterList.innerHTML = CHAPTERS.map((ch, idx) => `
        <div class="chapter-item${idx === 0 ? ' active' : ''}" data-index="${idx}">
            <span class="chapter-num">${ch.id}</span>
            <span class="chapter-name">${ch.title}</span>
        </div>
    `).join('');

    // 章节点击
    chapterList.addEventListener('click', (e) => {
        const item = e.target.closest('.chapter-item');
        if (item) {
            switchChapter(parseInt(item.dataset.index));
        }
    });

    // 上一章/下一章
    if (prevBtn) prevBtn.addEventListener('click', () => {
        if (currentChapter > 0) switchChapter(currentChapter - 1);
    });
    if (nextBtn) nextBtn.addEventListener('click', () => {
        if (currentChapter < CHAPTERS.length - 1) switchChapter(currentChapter + 1);
    });
}

function switchChapter(index) {
    if (index < 0 || index >= CHAPTERS.length) return;
    currentChapter = index;
    const chapter = CHAPTERS[index];

    // 更新侧边栏激活态
    document.querySelectorAll('.chapter-item').forEach((item, idx) => {
        item.classList.toggle('active', idx === index);
    });

    // 更新章节标题
    const title = document.getElementById('chapterTitle');
    if (title) title.textContent = chapter.title;

    // 更新前后按钮状态
    const prevBtn = document.getElementById('prevChapterBtn');
    const nextBtn = document.getElementById('nextChapterBtn');
    if (prevBtn) prevBtn.disabled = index === 0;
    if (nextBtn) nextBtn.disabled = index === CHAPTERS.length - 1;

    // 加载原文内容
    loadRawContent(chapter);

    // 加载知识点
    loadKnowledgeContent(chapter);
}

async function loadRawContent(chapter) {
    const container = document.getElementById('rawContent');
    if (!container) return;
    container.innerHTML = '<div class="raw-loading"><span>正在加载原文...</span></div>';

    try {
        const response = await fetch(chapter.rawFile);
        if (!response.ok) throw new Error('文件不存在');
        const markdown = await response.text();
        const html = renderMarkdownWithAnchors(markdown);
        container.innerHTML = html;
        // 更新目录锚点导航
        updateTOCNavigation(container);
    } catch (err) {
        container.innerHTML = '<div class="raw-loading"><span>原文加载失败，请确认文件存在后刷新页面</span></div>';
        console.error('加载原文失败:', err);
    }
}

async function loadKnowledgeContent(chapter) {
    const container = document.getElementById('knowledgeContent');
    if (!container) return;
    container.innerHTML = '<div class="raw-loading"><span>正在加载知识点...</span></div>';

    try {
        const response = await fetch(chapter.knowledgeFile);
        if (!response.ok) throw new Error('文件不存在');
        const markdown = await response.text();
        // 按章节提取知识点，严格保持原文档中的排列顺序
        const sectionMd = extractSectionByChapter(markdown, chapter.knowledgeSection);
        if (sectionMd) {
            const html = renderMarkdownWithAnchors(sectionMd);
            container.innerHTML = html;
        } else {
            container.innerHTML = '<div class="raw-loading"><span>本章暂无对应知识点汇总</span></div>';
        }
    } catch (err) {
        container.innerHTML = '<div class="raw-loading"><span>知识点加载失败</span></div>';
        console.error('加载知识点失败:', err);
    }
}

// 从 Markdown 中按章节号提取对应段落，严格保持原文档中的排列顺序
function extractSectionByChapter(markdown, chapterLabel) {
    const lines = markdown.split('\n');
    const startIdx = lines.findIndex(line => {
        // 匹配一级或二级标题中的章节标签
        const match = line.match(/^#{1,3}\s+.*?(第\d+章|第[一二三四五六七八九十]+章)/);
        if (match) {
            // 提取章节号
            const numMatch = match[1].match(/(\d+|[一二三四五六七八九十]+)/);
            if (numMatch) {
                const num = numMatch[1];
                const targetNum = chapterLabel.match(/(\d+)/)[1];
                // 数字或中文数字匹配
                const chineseNums = ['一','二','三','四','五','六','七','八','九','十'];
                if (num === targetNum || chineseNums.indexOf(num) === parseInt(targetNum) - 1) {
                    return true;
                }
            }
        }
        // 也匹配 "第X章" 格式
        return line.includes(chapterLabel);
    });

    if (startIdx === -1) return null;

    // 找到下一个同级或更高级标题作为截止点
    const startLevel = (lines[startIdx].match(/^(#{1,3})/) || ['',''])[1].length;
    let endIdx = lines.length;
    for (let i = startIdx + 1; i < lines.length; i++) {
        const levelMatch = lines[i].match(/^(#{1,3})\s/);
        if (levelMatch && levelMatch[1].length <= startLevel) {
            // 检查是否是另一个章节标题
            if (/第\d+章|第[一二三四五六七八九十]+章/.test(lines[i])) {
                endIdx = i;
                break;
            }
        }
    }

    return lines.slice(startIdx, endIdx).join('\n');
}

// 渲染 Markdown 为 HTML，为所有标题添加锚点 id
function renderMarkdownWithAnchors(markdown) {
    if (typeof marked !== 'undefined' && marked.parse) {
        const html = marked.parse(markdown);
        return addHeadingAnchors(html);
    }
    return '<p>' + markdown.replace(/\n/g, '<br>') + '</p>';
}

function addHeadingAnchors(html) {
    let counter = 0;
    return html.replace(/<(h[1-6])([^>]*)>(.*?)<\/\1>/gi, (match, tag, attrs, text) => {
        const id = 'section-' + (counter++);
        return `<${tag}${attrs} id="${id}">${text}</${tag}>`;
    });
}

// 更新目录锚点导航
function updateTOCNavigation(container) {
    const tocList = document.getElementById('tocList');
    if (!tocList) return;

    const headings = container.querySelectorAll('h1[id], h2[id], h3[id], h4[id]');
    if (headings.length === 0) {
        tocList.innerHTML = '<div class="toc-empty">暂无目录</div>';
        return;
    }

    tocList.innerHTML = Array.from(headings).map(h => {
        const level = parseInt(h.tagName[1]);
        const levelClass = 'toc-level-' + level;
        return `<div class="toc-item ${levelClass}" data-target="${h.id}">${h.textContent}</div>`;
    }).join('');

    // 绑定锚点点击跳转
    tocList.querySelectorAll('.toc-item').forEach(item => {
        item.addEventListener('click', () => {
            const targetId = item.dataset.target;
            const targetEl = document.getElementById(targetId);
            if (targetEl) {
                targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                // 高亮当前目录项
                tocList.querySelectorAll('.toc-item').forEach(i => i.classList.remove('toc-active'));
                item.classList.add('toc-active');
            }
        });
    });
}

// ============================================
// 工具函数
// ============================================
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ============================================
// 收藏夹模块
// ============================================
const FAVORITES_KEY = 'mayuan_favorites';

// 获取收藏列表
function getFavorites() {
    try {
        const data = JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]');
        return Array.isArray(data) ? data : [];
    } catch (e) {
        console.error('读取收藏数据失败:', e);
        return [];
    }
}

// 保存收藏列表
function saveFavorites(favorites) {
    try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch (e) {
        console.error('保存收藏数据失败:', e);
        showToast('保存失败，请检查浏览器设置', 'error');
    }
}

// 检查题目是否已收藏
function isFavorite(questionId) {
    const favorites = getFavorites();
    return favorites.some(f => f.questionId === questionId);
}

// 添加收藏（自动识别知识点）
function addFavorite(questionId) {
    const favorites = getFavorites();
    
    // 检查是否已存在
    if (favorites.some(f => f.questionId === questionId)) {
        return false;
    }
    
    // 从题目数据中获取知识点
    const question = allQuestions.find(q => q.id === questionId);
    if (!question) {
        console.error('题目不存在:', questionId);
        return false;
    }
    
    // 知识点 = 题目的 chapter 字段
    const knowledgePoint = question.chapter || '未分类';
    
    // 添加新收藏
    favorites.push({
        questionId: questionId,
        favoriteTime: new Date().toISOString(),
        knowledgePoint: knowledgePoint
    });
    
    saveFavorites(favorites);
    return true;
}

// 移除收藏
function removeFavorite(questionId) {
    let favorites = getFavorites();
    const originalLength = favorites.length;
    
    favorites = favorites.filter(f => f.questionId !== questionId);
    
    if (favorites.length < originalLength) {
        saveFavorites(favorites);
        return true;
    }
    return false;
}

// 从练习页面切换收藏状态
function toggleFavoriteFromQuiz(questionId) {
    const wasFavorite = isFavorite(questionId);
    
    if (wasFavorite) {
        removeFavorite(questionId);
        showToast('已取消收藏', 'success');
    } else {
        addFavorite(questionId);
        showToast('已添加到收藏夹', 'success');
    }
    
    // 重新渲染当前题目
    renderQuestion();
}

// 从收藏夹页面移除
function removeFromFavorites(questionId) {
    if (removeFavorite(questionId)) {
        showToast('已从收藏夹移除', 'success');
        renderFavoritesPage(); // 刷新收藏夹模态框
    }
}

// 显示 Toast 提示
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    
    container.appendChild(toast);
    
    // 触发动画
    setTimeout(() => toast.classList.add('show'), 10);
    
    // 3秒后移除
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// 渲染收藏夹页面（模态弹窗形式）
function renderFavoritesPage() {
    const modal = document.getElementById('favorites-modal');
    const modalBody = document.getElementById('favorites-modal-body');
    if (!modal || !modalBody) return;
    
    const favorites = getFavorites();
    
    // 向后兼容：为旧数据补充 knowledgePoint 字段
    const updatedFavorites = favorites.map(fav => {
        if (!fav.knowledgePoint) {
            const question = allQuestions.find(q => q.id === fav.questionId);
            fav.knowledgePoint = question ? (question.chapter || '未分类') : '未分类';
        }
        return fav;
    });
    
    if (updatedFavorites.length > 0) {
        saveFavorites(updatedFavorites);
    }
    
    if (updatedFavorites.length === 0) {
        modalBody.innerHTML = `
            <div class="favorites-empty">
                <div class="favorites-empty-icon">
                    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                    </svg>
                </div>
                <div class="favorites-empty-text">收藏夹为空</div>
                <div class="favorites-empty-hint">在练习时点击题目右上角的星星即可收藏</div>
            </div>
        `;
        modal.classList.add('show');
        return;
    }
    
    // 按知识点分组
    const grouped = {};
    updatedFavorites.forEach(fav => {
        if (!grouped[fav.knowledgePoint]) {
            grouped[fav.knowledgePoint] = [];
        }
        grouped[fav.knowledgePoint].push(fav);
    });
    
    // 按知识点名称排序
    const categories = Object.keys(grouped).sort();
    
    // 获取当前选中的分类（默认为"全部"）
    const currentCategory = modal.dataset.currentCategory || '全部';
    
    let html = `
        <div class="favorites-header">
            <div class="favorites-count">共 ${updatedFavorites.length} 道收藏题目</div>
        </div>
        <div class="favorites-tabs">
            <button class="favorites-tab ${currentCategory === '全部' ? 'active' : ''}" 
                    onclick="filterFavoritesByCategory('全部')">
                全部 (${updatedFavorites.length})
            </button>
    `;
    
    categories.forEach(cat => {
        html += `
            <button class="favorites-tab ${currentCategory === cat ? 'active' : ''}" 
                    onclick="filterFavoritesByCategory('${cat}')">
                ${cat} (${grouped[cat].length})
            </button>
        `;
    });
    
    html += `</div><div class="favorites-list">`;
    
    // 根据当前分类显示题目
    const displayFavorites = currentCategory === '全部' 
        ? updatedFavorites 
        : grouped[currentCategory] || [];
    
    // 按收藏时间倒序排列
    displayFavorites.sort((a, b) => new Date(b.favoriteTime) - new Date(a.favoriteTime));
    
    displayFavorites.forEach((fav, index) => {
        const question = allQuestions.find(q => q.id === fav.questionId);
        if (!question) return;
        
        const favoriteDate = new Date(fav.favoriteTime);
        const dateStr = favoriteDate.toLocaleDateString('zh-CN');
        const timeStr = favoriteDate.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
        
        // 解析答案内容
        const answerLabels = question.answer.split('');
        const answerTexts = answerLabels.map(label => {
            const option = question.options.find(opt => opt.label === label);
            return option ? option.text : '';
        }).filter(t => t);
        const answerDisplay = answerLabels.join('、') + '：' + answerTexts.join('；');
        
        // 解析内容准备
        const explanation = question.explanation;
        const isTimestampArtifact = (s) => /^\s*\/\d+\s+\d+:\d+\s*$/.test(s);
        const hasExplanation = explanation && (
            (typeof explanation === 'string' && explanation.trim() !== '' && !isTimestampArtifact(explanation)) ||
            (typeof explanation === 'object' && (
                explanation.reasoning ||
                explanation.concepts ||
                explanation.misconceptions ||
                explanation.references
            ))
        );
        
        html += `
            <div class="favorite-item" style="animation: fadeInUp 0.3s ease-out ${index * 0.05}s both;">
                <div class="favorite-item-clickable" onclick="toggleFavoriteDetail(${question.id})">
                    <div class="favorite-item-header">
                        <div class="favorite-item-meta">
                            <span class="favorite-item-chapter">${fav.knowledgePoint}</span>
                            <span class="favorite-item-type">${question.type === 'single' ? '单选' : '多选'}</span>
                            <svg class="favorite-expand-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="6 9 12 15 18 9"></polyline>
                            </svg>
                        </div>
                        <div class="favorite-item-time">
                            收藏于 ${dateStr} ${timeStr}
                        </div>
                    </div>
                    <div class="favorite-item-question">
                        ${escapeHtml(question.question)}
                    </div>
                    <div class="favorite-item-answer">
                        <span class="favorite-answer-label">正确答案：</span>
                        <span class="favorite-answer-content">${escapeHtml(answerDisplay)}</span>
                    </div>
                </div>
                
                <div class="favorite-item-detail" id="fav-detail-${question.id}">
                    <div class="favorite-detail-content">
                        <div class="favorite-detail-section">
                            <div class="favorite-detail-title">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <circle cx="12" cy="12" r="10"></circle>
                                    <path d="M12 6v6l4 2"></path>
                                </svg>
                                解题思路
                            </div>
                            <div class="favorite-detail-text">
                                ${hasExplanation ? (typeof explanation === 'object' ? (explanation.reasoning || '本题考查对核心概念的理解，需要准确把握相关原理的内涵与外延。') : '本题需要理解相关概念的定义，并结合基本原理进行分析。') : '本题解析内容暂时 unavailable，建议结合教材相关章节进行深入复习。'}
                            </div>
                        </div>
                        
                        <div class="favorite-detail-section">
                            <div class="favorite-detail-title">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"></path>
                                </svg>
                                关键要点
                            </div>
                            <div class="favorite-detail-text">
                                ${hasExplanation ? (typeof explanation === 'object' ? (explanation.concepts || '掌握本题涉及的核心概念及其相互关系，理解其在理论体系中的地位。') : escapeHtml(explanation.substring(0, 200)) + (explanation.length > 200 ? '...' : '')) : '建议重点复习相关章节，确保对基础概念的准确理解。'}
                            </div>
                        </div>
                        
                        ${hasExplanation && typeof explanation === 'object' && explanation.misconceptions ? `
                        <div class="favorite-detail-section">
                            <div class="favorite-detail-title">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                                    <line x1="12" y1="9" x2="12" y2="13"></line>
                                    <line x1="12" y1="17" x2="12.01" y2="17"></line>
                                </svg>
                                易错提醒
                            </div>
                            <div class="favorite-detail-text favorite-detail-warning">
                                ${escapeHtml(explanation.misconceptions)}
                            </div>
                        </div>
                        ` : ''}
                        
                        <div class="favorite-detail-actions">
                            <button class="favorite-action-btn" onclick="event.stopPropagation(); removeFromFavorites(${question.id})">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2">
                                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                                </svg>
                                取消收藏
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    });
    
    html += `</div>`;
    modalBody.innerHTML = html;
    modal.classList.add('show');
}

// 切换收藏题目的详情展开/折叠
function toggleFavoriteDetail(questionId) {
    const detail = document.getElementById(`fav-detail-${questionId}`);
    const item = detail?.parentElement;
    if (!detail || !item) return;
    
    const isExpanded = detail.classList.contains('expanded');
    
    if (isExpanded) {
        detail.classList.remove('expanded');
        item.classList.remove('expanded');
    } else {
        detail.classList.add('expanded');
        item.classList.add('expanded');
    }
}

// 按知识点分类筛选收藏
function filterFavoritesByCategory(category) {
    const modal = document.getElementById('favorites-modal');
    if (modal) {
        modal.dataset.currentCategory = category;
        renderFavoritesPage();
    }
}

// 关闭收藏夹模态框
function closeFavoritesModal() {
    const modal = document.getElementById('favorites-modal');
    if (modal) {
        modal.classList.remove('show');
    }
}

// 初始化收藏夹模块
function initFavorites() {
    // 绑定模态框关闭按钮
    const closeBtn = document.getElementById('favorites-modal-close');
    if (closeBtn) {
        closeBtn.addEventListener('click', closeFavoritesModal);
    }

    // 点击模态框背景关闭
    const modal = document.getElementById('favorites-modal');
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeFavoritesModal();
            }
        });
    }

    // 绑定收藏夹按钮
    const favBtn = document.getElementById('quiz-favorites');
    if (favBtn) {
        favBtn.addEventListener('click', () => {
            renderFavoritesPage();
        });
    }

    // 预加载题目数据（如果还未加载）
    if (allQuestions.length === 0) {
        fetch('../js/questions.json')
            .then(response => response.json())
            .then(data => {
                allQuestions = data;
            })
            .catch(error => {
                console.error('加载题库失败:', error);
            });
    }
}

// ============================================
// 错题集模块
// ============================================
const WRONG_KEY = 'mayuan_wrong_questions';

// 获取错题列表
function getWrongQuestions() {
    try {
        const data = JSON.parse(localStorage.getItem(WRONG_KEY) || '[]');
        return Array.isArray(data) ? data : [];
    } catch (e) {
        console.error('读取错题数据失败:', e);
        return [];
    }
}

// 保存错题列表
function saveWrongQuestions(wrongList) {
    try {
        localStorage.setItem(WRONG_KEY, JSON.stringify(wrongList));
    } catch (e) {
        console.error('保存错题数据失败:', e);
        showToast('保存失败，请检查浏览器设置', 'error');
    }
}

// 检查题目是否在错题集中
function isWrongQuestion(questionId) {
    return getWrongQuestions().some(w => w.questionId === questionId);
}

// 添加错题（自动去重，记录错误答案和次数）
function addWrongQuestion(questionId, userAnswer) {
    const wrongList = getWrongQuestions();
    const existing = wrongList.find(w => w.questionId === questionId);

    if (existing) {
        // 已存在：更新错误答案、增加次数、更新时间
        existing.wrongAnswer = userAnswer;
        existing.wrongCount = (existing.wrongCount || 1) + 1;
        existing.wrongTime = new Date().toISOString();
        saveWrongQuestions(wrongList);
        return;
    }

    const question = allQuestions.find(q => q.id === questionId);
    if (!question) {
        console.error('题目不存在:', questionId);
        return;
    }

    wrongList.push({
        questionId: questionId,
        chapter: question.chapter || '未分类',
        type: question.type,
        wrongAnswer: userAnswer,
        correctAnswer: question.answer,
        wrongCount: 1,
        wrongTime: new Date().toISOString(),
        mastered: false
    });

    saveWrongQuestions(wrongList);
}

// 从错题集中移除
function removeWrongQuestion(questionId) {
    let wrongList = getWrongQuestions();
    const originalLength = wrongList.length;
    wrongList = wrongList.filter(w => w.questionId !== questionId);
    if (wrongList.length < originalLength) {
        saveWrongQuestions(wrongList);
        return true;
    }
    return false;
}

// 标记为已掌握
function markMastered(questionId) {
    const wrongList = getWrongQuestions();
    const item = wrongList.find(w => w.questionId === questionId);
    if (item) {
        item.mastered = true;
        saveWrongQuestions(wrongList);
    }
}

// 取消掌握标记
function unmarkMastered(questionId) {
    const wrongList = getWrongQuestions();
    const item = wrongList.find(w => w.questionId === questionId);
    if (item) {
        item.mastered = false;
        saveWrongQuestions(wrongList);
    }
}

// 记录重做结果（正确则标记掌握，错误则更新）
function recordWrongReview(questionId, userAnswer, isCorrect) {
    const wrongList = getWrongQuestions();
    const item = wrongList.find(w => w.questionId === questionId);
    if (!item) return;

    if (isCorrect) {
        item.mastered = true;
        item.lastReviewTime = new Date().toISOString();
    } else {
        item.wrongAnswer = userAnswer;
        item.wrongCount = (item.wrongCount || 1) + 1;
        item.wrongTime = new Date().toISOString();
        item.mastered = false;
    }
    saveWrongQuestions(wrongList);
}

// 从错题集页面移除
function removeFromWrong(questionId) {
    if (removeWrongQuestion(questionId)) {
        showToast('已从错题集移除', 'success');
        renderWrongQuestionsPage();
    }
}

// 导出错题为 JSON 文件
function exportWrongQuestions() {
    const wrongList = getWrongQuestions();
    if (wrongList.length === 0) {
        showToast('错题集为空，无法导出', 'info');
        return;
    }

    const exportData = wrongList.map(w => {
        const question = allQuestions.find(q => q.id === w.questionId);
        if (!question) return null;
        return {
            题目ID: question.id,
            章节: w.chapter,
            题型: question.type === 'single' ? '单选' : '多选',
            题目内容: question.question,
            选项: question.options.map(o => o.label + '. ' + o.text).join('；'),
            我的答案: w.wrongAnswer,
            正确答案: w.correctAnswer,
            错误次数: w.wrongCount,
            是否已掌握: w.mastered ? '是' : '否',
            解析: typeof question.explanation === 'object'
                ? (question.explanation.reasoning || question.explanation.concepts || '')
                : (question.explanation || '')
        };
    }).filter(Boolean);

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `错题集_${new Date().toLocaleDateString('zh-CN').replace(/\//g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`已导出 ${exportData.length} 道错题`, 'success');
}

// 重做全部错题（用错题作为题库开始练习）
function redoAllWrong() {
    const wrongList = getWrongQuestions().filter(w => !w.mastered);
    if (wrongList.length === 0) {
        showToast('没有需要重做的错题', 'info');
        return;
    }

    // 关闭错题集模态框
    closeWrongModal();

    // 用错题构建练习列表
    const questions = wrongList.map(w => allQuestions.find(q => q.id === w.questionId)).filter(Boolean);
    if (questions.length === 0) {
        showToast('错题数据异常', 'error');
        return;
    }

    // Fisher-Yates 洗牌
    for (let i = questions.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [questions[i], questions[j]] = [questions[j], questions[i]];
    }

    quizQuestions = questions;
    currentQuestionIndex = 0;
    userAnswers = {};
    pendingChoices = {};
    renderQuestion();
    showToast(`开始重做 ${questions.length} 道错题`, 'success');
}

// 重做单道错题（在练习中打开）
function redoSingleWrong(questionId) {
    const question = allQuestions.find(q => q.id === questionId);
    if (!question) {
        showToast('题目不存在', 'error');
        return;
    }
    closeWrongModal();
    quizQuestions = [question];
    currentQuestionIndex = 0;
    userAnswers = {};
    pendingChoices = {};
    renderQuestion();
    showToast('开始重做这道错题', 'success');
}

// 渲染错题集页面
function renderWrongQuestionsPage() {
    const modal = document.getElementById('wrong-modal');
    const modalBody = document.getElementById('wrong-modal-body');
    if (!modal || !modalBody) return;

    const wrongList = getWrongQuestions();

    // 向后兼容：补充 chapter 字段
    const updatedList = wrongList.map(w => {
        if (!w.chapter) {
            const q = allQuestions.find(q => q.id === w.questionId);
            w.chapter = q ? (q.chapter || '未分类') : '未分类';
        }
        return w;
    });
    if (updatedList.length > 0) {
        saveWrongQuestions(updatedList);
    }

    if (updatedList.length === 0) {
        modalBody.innerHTML = `
            <div class="favorites-empty">
                <div class="favorites-empty-icon">
                    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="10"></circle>
                        <line x1="15" y1="9" x2="9" y2="15"></line>
                        <line x1="9" y1="9" x2="15" y2="15"></line>
                    </svg>
                </div>
                <div class="favorites-empty-text">错题集为空</div>
                <div class="favorites-empty-hint">答题错误时会自动加入错题集</div>
            </div>
        `;
        modal.classList.add('show');
        return;
    }

    // 按章节分组
    const grouped = {};
    updatedList.forEach(w => {
        if (!grouped[w.chapter]) grouped[w.chapter] = [];
        grouped[w.chapter].push(w);
    });
    const categories = Object.keys(grouped).sort();

    // 当前筛选
    const currentCategory = modal.dataset.currentCategory || '全部';
    const showMastered = modal.dataset.showMastered !== 'false';

    // 统计
    const totalWrong = updatedList.length;
    const masteredCount = updatedList.filter(w => w.mastered).length;
    const unmasteredCount = totalWrong - masteredCount;

    let html = `
        <div class="favorites-header">
            <div class="favorites-count">共 ${totalWrong} 道错题 | 未掌握 ${unmasteredCount} | 已掌握 ${masteredCount}</div>
        </div>
        <div class="wrong-filter-bar">
            <div class="wrong-mastered-toggle">
                <label class="quiz-toggle-label">
                    <input type="checkbox" ${showMastered ? 'checked' : ''} onchange="toggleWrongMastered(this.checked)">
                    <span>显示已掌握</span>
                </label>
            </div>
            <div class="favorites-tabs">
                <button class="favorites-tab ${currentCategory === '全部' ? 'active' : ''}"
                        onclick="filterWrongByCategory('全部')">
                    全部 (${totalWrong})
                </button>
    `;

    categories.forEach(cat => {
        html += `
            <button class="favorites-tab ${currentCategory === cat ? 'active' : ''}"
                    onclick="filterWrongByCategory('${cat}')">
                ${cat} (${grouped[cat].length})
            </button>
        `;
    });

    html += `</div></div><div class="favorites-list">`;

    // 按当前分类显示
    const displayList = currentCategory === '全部'
        ? updatedList
        : grouped[currentCategory] || [];

    // 过滤已掌握
    const filteredList = showMastered
        ? displayList
        : displayList.filter(w => !w.mastered);

    // 按错误时间倒序
    filteredList.sort((a, b) => new Date(b.wrongTime) - new Date(a.wrongTime));

    filteredList.forEach((w, index) => {
        const question = allQuestions.find(q => q.id === w.questionId);
        if (!question) return;

        const wrongDate = new Date(w.wrongTime);
        const dateStr = wrongDate.toLocaleDateString('zh-CN');
        const timeStr = wrongDate.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });

        // 构建答案展示
        const correctLabels = w.correctAnswer.split('');
        const wrongLabels = (w.wrongAnswer || '').split('').filter(Boolean);
        const correctTexts = correctLabels.map(l => {
            const opt = question.options.find(o => o.label === l);
            return opt ? opt.text : '';
        }).filter(Boolean);
        const wrongTexts = wrongLabels.map(l => {
            const opt = question.options.find(o => o.label === l);
            return opt ? opt.text : '';
        }).filter(Boolean);

        const correctDisplay = correctLabels.join('、') + '：' + correctTexts.join('；');
        const wrongDisplay = wrongLabels.join('、') + (wrongTexts.length ? '：' + wrongTexts.join('；') : '');

        // 解析内容
        const explanation = question.explanation;
        const isTimestampArtifact = (s) => /^\s*\/\d+\s+\d+:\d+\s*$/.test(s);
        const hasExplanation = explanation && (
            (typeof explanation === 'string' && explanation.trim() !== '' && !isTimestampArtifact(explanation)) ||
            (typeof explanation === 'object' && (
                explanation.reasoning || explanation.concepts ||
                explanation.misconceptions || explanation.references
            ))
        );

        html += `
            <div class="favorite-item wrong-item ${w.mastered ? 'mastered' : ''}" style="animation: fadeInUp 0.3s ease-out ${index * 0.05}s both;">
                <div class="favorite-item-clickable" onclick="toggleWrongDetail(${question.id})">
                    <div class="favorite-item-header">
                        <div class="favorite-item-meta">
                            <span class="favorite-item-chapter">${w.chapter}</span>
                            <span class="favorite-item-type">${question.type === 'single' ? '单选' : '多选'}</span>
                            <span class="wrong-count-badge">错 ${w.wrongCount} 次</span>
                            ${w.mastered ? '<span class="wrong-mastered-badge">已掌握</span>' : ''}
                            <svg class="favorite-expand-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="6 9 12 15 18 9"></polyline>
                            </svg>
                        </div>
                        <div class="favorite-item-time">
                            ${dateStr} ${timeStr}
                        </div>
                    </div>
                    <div class="favorite-item-question">
                        ${escapeHtml(question.question)}
                    </div>
                    <div class="wrong-answer-compare">
                        <div class="wrong-answer-row wrong-answer-user">
                            <span class="wrong-answer-label">我的答案：</span>
                            <span class="wrong-answer-value">${escapeHtml(wrongDisplay || '未作答')}</span>
                        </div>
                        <div class="wrong-answer-row wrong-answer-correct">
                            <span class="wrong-answer-label">正确答案：</span>
                            <span class="wrong-answer-value">${escapeHtml(correctDisplay)}</span>
                        </div>
                    </div>
                </div>

                <div class="favorite-item-detail" id="wrong-detail-${question.id}">
                    <div class="favorite-detail-content">
                        <div class="favorite-detail-section">
                            <div class="favorite-detail-title">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <circle cx="12" cy="12" r="10"></circle>
                                    <path d="M12 6v6l4 2"></path>
                                </svg>
                                解题思路
                            </div>
                            <div class="favorite-detail-text">
                                ${hasExplanation ? (typeof explanation === 'object' ? (explanation.reasoning || '本题考查对核心概念的理解，需要准确把握相关原理的内涵与外延。') : '本题需要理解相关概念的定义，并结合基本原理进行分析。') : '本题解析内容暂时 unavailable，建议结合教材相关章节进行深入复习。'}
                            </div>
                        </div>

                        <div class="favorite-detail-section">
                            <div class="favorite-detail-title">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"></path>
                                </svg>
                                关键要点
                            </div>
                            <div class="favorite-detail-text">
                                ${hasExplanation ? (typeof explanation === 'object' ? (explanation.concepts || '掌握本题涉及的核心概念及其相互关系，理解其在理论体系中的地位。') : escapeHtml(explanation.substring(0, 200)) + (explanation.length > 200 ? '...' : '')) : '建议重点复习相关章节，确保对基础概念的准确理解。'}
                            </div>
                        </div>

                        ${hasExplanation && typeof explanation === 'object' && explanation.misconceptions ? `
                        <div class="favorite-detail-section">
                            <div class="favorite-detail-title">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                                    <line x1="12" y1="9" x2="12" y2="13"></line>
                                    <line x1="12" y1="17" x2="12.01" y2="17"></line>
                                </svg>
                                易错提醒
                            </div>
                            <div class="favorite-detail-text favorite-detail-warning">
                                ${escapeHtml(explanation.misconceptions)}
                            </div>
                        </div>
                        ` : ''}

                        <div class="favorite-detail-actions wrong-detail-actions">
                            <button class="favorite-action-btn" onclick="event.stopPropagation(); removeFromWrong(${question.id})">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <polyline points="3 6 5 6 21 6"></polyline>
                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                </svg>
                                移除
                            </button>
                            ${w.mastered ? `
                            <button class="favorite-action-btn wrong-btn-mastered" onclick="event.stopPropagation(); toggleWrongMasteredState(${question.id}, false)">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <polyline points="1 4 1 10 7 10"></polyline>
                                    <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
                                </svg>
                                取消掌握
                            </button>
                            ` : `
                            <button class="favorite-action-btn wrong-btn-mastered" onclick="event.stopPropagation(); toggleWrongMasteredState(${question.id}, true)">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <polyline points="20 6 9 17 4 12"></polyline>
                                </svg>
                                标记掌握
                            </button>
                            `}
                            <button class="favorite-action-btn wrong-btn-redo" onclick="event.stopPropagation(); redoSingleWrong(${question.id})">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <polyline points="23 4 23 10 17 10"></polyline>
                                    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
                                </svg>
                                重做此题
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    });

    html += `</div>`;
    modalBody.innerHTML = html;
    modal.classList.add('show');
}

// 按章节筛选错题
function filterWrongByCategory(category) {
    const modal = document.getElementById('wrong-modal');
    if (modal) {
        modal.dataset.currentCategory = category;
        renderWrongQuestionsPage();
    }
}

// 切换是否显示已掌握
function toggleWrongMastered(show) {
    const modal = document.getElementById('wrong-modal');
    if (modal) {
        modal.dataset.showMastered = show ? 'true' : 'false';
        renderWrongQuestionsPage();
    }
}

// 切换错题详情展开/折叠
function toggleWrongDetail(questionId) {
    const detail = document.getElementById(`wrong-detail-${questionId}`);
    const item = detail?.parentElement;
    if (!detail || !item) return;
    item.classList.toggle('expanded');
}

// 切换单道题的掌握状态
function toggleWrongMasteredState(questionId, mastered) {
    if (mastered) {
        markMastered(questionId);
        showToast('已标记为掌握', 'success');
    } else {
        unmarkMastered(questionId);
        showToast('已取消掌握标记', 'info');
    }
    renderWrongQuestionsPage();
}

// 关闭错题集模态框
function closeWrongModal() {
    const modal = document.getElementById('wrong-modal');
    if (modal) {
        modal.classList.remove('show');
    }
}

// 初始化错题集模块
function initWrongQuestions() {
    const closeBtn = document.getElementById('wrong-modal-close');
    if (closeBtn) {
        closeBtn.addEventListener('click', closeWrongModal);
    }

    const modal = document.getElementById('wrong-modal');
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeWrongModal();
        });
    }

    const wrongBtn = document.getElementById('quiz-wrong');
    if (wrongBtn) {
        wrongBtn.addEventListener('click', () => {
            renderWrongQuestionsPage();
        });
    }

    const exportBtn = document.getElementById('wrong-export');
    if (exportBtn) {
        exportBtn.addEventListener('click', exportWrongQuestions);
    }

    const redoAllBtn = document.getElementById('wrong-redo-all');
    if (redoAllBtn) {
        redoAllBtn.addEventListener('click', redoAllWrong);
    }
}

// 初始化错题集模块（在 DOMContentLoaded 事件中调用）
document.addEventListener('DOMContentLoaded', initWrongQuestions);

