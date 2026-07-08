// 错题详情页面逻辑

let currentWQ = null;
let reviewMode = false;
let reviewSelectedAnswer = '';

document.addEventListener('DOMContentLoaded', () => {
    if (!Auth.requireAuth()) return;

    document.getElementById('navContainer').innerHTML = renderAppNav('wrong');

    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    reviewMode = params.get('mode') === 'review';

    if (!id) {
        document.getElementById('detailContent').innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">❓</div>
                <div class="empty-state-text">未指定错题</div>
            </div>`;
        return;
    }

    loadWrongQuestion(id);
});

function loadWrongQuestion(id) {
    currentWQ = WrongQuestionStore.getById(id);

    if (!currentWQ) {
        document.getElementById('detailContent').innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">🔍</div>
                <div class="empty-state-text">错题不存在或已被删除</div>
                <a href="../pages/wrong-questions.html" class="btn">返回错题本</a>
            </div>`;
        return;
    }

    renderDetail();
}

function renderDetail() {
    const wq = currentWQ;
    const analysis = wq.errorAnalysis || {};
    const errorTypeInfo = ErrorAnalyzer.ERROR_TYPES[analysis.errorType] || {};
    const isReviewing = reviewMode && wq.status !== 'mastered';

    const container = document.getElementById('detailContent');

    let optionsHtml = '';
    wq.options.forEach(opt => {
        let cls = 'detail-option';
        let mark = '';

        if (isReviewing) {
            // 复习模式：选项可点击，不显示对错
            cls += ' selectable';
            if (reviewSelectedAnswer.includes(opt.label)) {
                cls += ' selected';
            }
        } else {
            // 查看模式：显示对错
            if (wq.correctAnswer.includes(opt.label)) {
                cls += ' correct';
                mark = '<span class="detail-option-mark">✓ 正确答案</span>';
            } else if (wq.userAnswer.includes(opt.label)) {
                cls += ' wrong';
                mark = '<span class="detail-option-mark">✗ 你的选择</span>';
            }
        }

        const onClick = isReviewing ? `onclick="selectReviewAnswer('${opt.label}')"` : '';
        optionsHtml += `
            <div class="${cls}" ${onClick}>
                <span class="detail-option-label">${opt.label}</span>
                <span class="detail-option-text">${escapeHtml(opt.text)}</span>
                ${mark}
            </div>
        `;
    });

    // 答案对比
    const answerComparisonHtml = isReviewing ? '' : `
        <div class="answer-comparison">
            <div class="answer-box wrong">
                <div class="answer-box-label">你的答案</div>
                <div class="answer-box-value">${wq.userAnswer}</div>
            </div>
            <div class="answer-box correct">
                <div class="answer-box-label">正确答案</div>
                <div class="answer-box-value">${wq.correctAnswer}</div>
            </div>
        </div>
    `;

    // 题目解析
    const explanationHtml = wq.explanation ? `
        <div class="explanation-box">
            <div class="explanation-title">📖 题目解析</div>
            <div class="explanation-text">${escapeHtml(wq.explanation)}</div>
        </div>
    ` : '';

    // AI 错误分析
    const analysisHtml = analysis.errorType ? `
        <div class="analysis-panel">
            <div class="analysis-header" style="border-left: 4px solid ${errorTypeInfo.color}">
                <span class="analysis-icon">${errorTypeInfo.icon || '🤖'}</span>
                <span class="analysis-title">AI 错误分析 · ${analysis.errorTypeName}</span>
                <span class="analysis-confidence">置信度 ${Math.round((analysis.confidence || 0.5) * 100)}%</span>
            </div>
            <div class="analysis-section">
                <div class="analysis-section-title">🔍 错误识别</div>
                <div class="analysis-section-content">${escapeHtml(analysis.evidence || '')}</div>
            </div>
            <div class="analysis-section">
                <div class="analysis-section-title">📚 错误原理</div>
                <div class="analysis-section-content">${escapeHtml(analysis.principle || '')}</div>
            </div>
            <div class="analysis-section">
                <div class="analysis-section-title">💡 思路引导</div>
                <div class="analysis-section-content">${escapeHtml(analysis.guidance || '')}</div>
            </div>
            <div class="analysis-section">
                <div class="analysis-section-title">🎯 学习建议</div>
                <ul class="analysis-suggestions">
                    ${(analysis.suggestions || []).map(s => `<li>${escapeHtml(s)}</li>`).join('')}
                </ul>
            </div>
        </div>
    ` : '';

    // 复习模式区域
    const reviewHtml = isReviewing ? `
        <div class="review-mode">
            <div class="review-mode-title">🔄 复习模式</div>
            <div class="review-mode-hint">请重新作答此题，答对将进入下一复习阶段，答错将重置复习周期</div>
            <div class="review-actions">
                <button class="btn btn-primary" onclick="submitReviewAnswer()">提交答案</button>
                <button class="btn" onclick="skipReview()">跳过</button>
            </div>
            <div class="review-result" id="reviewResult"></div>
        </div>
    ` : '';

    // 标签管理
    const tagsHtml = `
        <div class="tags-section">
            <div class="tags-section-title">🏷️ 标签管理</div>
            <div class="tags-list" id="tagsList">
                ${(wq.tags || []).map(t => `
                    <span class="tag-item">${escapeHtml(t)} <span class="tag-remove" onclick="removeTag('${escapeHtml(t)}')">×</span></span>
                `).join('') || '<span style="color:var(--text-tertiary);font-size:13px">暂无标签</span>'}
            </div>
            <div class="tag-add-form">
                <input type="text" id="tagInput" placeholder="添加标签..." maxlength="20">
                <button onclick="addTag()">添加</button>
            </div>
        </div>
    `;

    // 复习历史
    const reviewHistoryHtml = `
        <div class="review-history">
            <div class="review-history-title">📅 复习记录</div>
            <div class="review-history-list" id="reviewHistoryList"></div>
        </div>
    `;

    // 底部操作
    const actionsHtml = `
        <div class="detail-actions">
            <div class="detail-actions-left">
                <a href="../pages/wrong-questions.html" class="btn">← 返回列表</a>
                ${getPrevNextHtml()}
            </div>
            <div class="detail-actions-right">
                ${wq.status !== 'mastered' && !isReviewing ? '<button class="btn btn-gold" onclick="startReview()">重新作答</button>' : ''}
                <button class="btn" onclick="deleteWrongQuestion()" style="border-color:rgba(200,16,46,0.3);color:var(--accent-red)">删除</button>
            </div>
        </div>
    `;

    container.innerHTML = `
        <div class="detail-card">
            <div class="detail-card-header">
                <span class="wq-badge wq-badge-chapter">${wq.chapter}</span>
                <span class="wq-badge wq-badge-type">${wq.type === 'single' ? '单选题' : '多选题'}</span>
                ${analysis.errorType ? `<span class="wq-badge" style="background:${errorTypeInfo.color}22;color:${errorTypeInfo.color}">${errorTypeInfo.icon || ''} ${analysis.errorTypeName}</span>` : ''}
                ${wq.status === 'mastered' ? '<span class="wq-badge wq-badge-status-mastered">已掌握</span>' : '<span class="wq-badge wq-badge-status-pending">待复习</span>'}
                <span class="wq-badge wq-badge-type">错误 ${wq.wrongCount} 次</span>
            </div>
            <div class="detail-question-text">${escapeHtml(wq.question)}</div>
            <div class="detail-options">${optionsHtml}</div>
            ${answerComparisonHtml}
            ${explanationHtml}
        </div>
        ${reviewHtml}
        ${analysisHtml}
        ${tagsHtml}
        ${reviewHistoryHtml}
        ${actionsHtml}
    `;

    renderReviewHistory();
}

// 复习模式：选择答案
function selectReviewAnswer(label) {
    if (!currentWQ) return;

    if (currentWQ.type === 'single') {
        reviewSelectedAnswer = label;
    } else {
        // 多选题切换
        if (reviewSelectedAnswer.includes(label)) {
            reviewSelectedAnswer = reviewSelectedAnswer.replace(label, '');
        } else {
            reviewSelectedAnswer += label;
        }
    }

    // 更新选中状态
    document.querySelectorAll('.detail-option.selectable').forEach(opt => {
        const optLabel = opt.querySelector('.detail-option-label').textContent;
        opt.classList.toggle('selected', reviewSelectedAnswer.includes(optLabel));
    });
}

// 提交复习答案
function submitReviewAnswer() {
    if (!reviewSelectedAnswer) {
        showToast('请先选择答案', 'error');
        return;
    }

    const wq = currentWQ;
    const userAns = reviewSelectedAnswer.split('').sort().join('');
    const correctAns = wq.correctAnswer.split('').sort().join('');
    const isCorrect = userAns === correctAns;

    // 记录复习结果
    WrongQuestionStore.recordReview(wq.id, isCorrect);

    // 显示结果
    const resultDiv = document.getElementById('reviewResult');
    resultDiv.className = 'review-result show ' + (isCorrect ? 'correct' : 'wrong');
    if (isCorrect) {
        resultDiv.innerHTML = `✓ 回答正确！已进入下一复习阶段。`;
    } else {
        resultDiv.innerHTML = `✗ 回答错误。正确答案：${wq.correctAnswer}。复习周期已重置。`;
    }

    // 禁用选项点击
    document.querySelectorAll('.detail-option.selectable').forEach(opt => {
        opt.classList.remove('selectable');
        opt.onclick = null;
        const optLabel = opt.querySelector('.detail-option-label').textContent;
        if (wq.correctAnswer.includes(optLabel)) {
            opt.classList.add('correct');
        } else if (reviewSelectedAnswer.includes(optLabel)) {
            opt.classList.add('wrong');
        }
    });

    // 刷新数据
    currentWQ = WrongQuestionStore.getById(wq.id);
    reviewMode = false;

    setTimeout(() => {
        renderDetail();
        renderReviewHistory();
    }, 1500);
}

// 跳过复习
function skipReview() {
    reviewMode = false;
    renderDetail();
}

// 开始复习
function startReview() {
    reviewMode = true;
    reviewSelectedAnswer = '';
    renderDetail();
}

// 标签管理
function addTag() {
    const input = document.getElementById('tagInput');
    const tag = input.value.trim();
    if (!tag || !currentWQ) return;

    WrongQuestionStore.addTag(currentWQ.id, tag);
    currentWQ = WrongQuestionStore.getById(currentWQ.id);
    input.value = '';
    renderDetail();
    showToast('标签已添加', 'success');
}

function removeTag(tag) {
    if (!currentWQ) return;
    WrongQuestionStore.removeTag(currentWQ.id, tag);
    currentWQ = WrongQuestionStore.getById(currentWQ.id);
    renderDetail();
    showToast('标签已移除', 'info');
}

// 删除错题
function deleteWrongQuestion() {
    if (!currentWQ) return;
    if (!confirm('确定要删除这道错题吗？此操作不可撤销。')) return;

    WrongQuestionStore.remove(currentWQ.id);
    showToast('错题已删除', 'success');
    setTimeout(() => {
        window.location.href = '../pages/wrong-questions.html';
    }, 800);
}

// 渲染复习历史
function renderReviewHistory() {
    const container = document.getElementById('reviewHistoryList');
    if (!container || !currentWQ) return;

    // 从错题本身的复习进度信息渲染
    const wq = currentWQ;
    if (wq.reviewCount === 0 && !wq.lastReviewAt) {
        container.innerHTML = '<div class="review-history-empty">暂无复习记录</div>';
        return;
    }

    const items = [];
    items.push(`<div class="review-history-item">
        <span>添加时间</span>
        <span>${formatDate(wq.createdAt)}</span>
    </div>`);

    if (wq.lastReviewAt) {
        items.push(`<div class="review-history-item">
            <span>上次复习</span>
            <span>${formatDate(wq.lastReviewAt)}</span>
        </div>`);
    }

    items.push(`<div class="review-history-item">
        <span>复习进度</span>
        <span>${wq.reviewCount} / ${WrongQuestionStore.REVIEW_INTERVALS.length}</span>
    </div>`);

    if (wq.status === 'mastered') {
        items.push(`<div class="review-history-item">
            <span>状态</span>
            <span class="review-history-result correct">✓ 已掌握</span>
        </div>`);
    } else {
        items.push(`<div class="review-history-item">
            <span>下次复习</span>
            <span>${formatDate(wq.nextReviewAt)}</span>
        </div>`);
    }

    container.innerHTML = items.join('');
}

// 获取上一题/下一题链接
function getPrevNextHtml() {
    const allWQ = WrongQuestionStore.list();
    const currentIndex = allWQ.findIndex(wq => wq.id === currentWQ.id);
    if (currentIndex === -1) return '';

    let html = '';
    if (currentIndex > 0) {
        html += `<a href="../pages/question-detail.html?id=${allWQ[currentIndex - 1].id}" class="btn">上一题</a>`;
    }
    if (currentIndex < allWQ.length - 1) {
        html += `<a href="../pages/question-detail.html?id=${allWQ[currentIndex + 1].id}" class="btn">下一题</a>`;
    }
    return html;
}

// 工具函数
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text || '';
    return div.innerHTML;
}

function formatDate(isoString) {
    const d = new Date(isoString);
    const now = new Date();
    const diff = now - d;
    const days = Math.floor(diff / (24 * 60 * 60 * 1000));
    const hours = Math.floor(diff / (60 * 60 * 1000));

    if (days > 0) return `${days} 天前`;
    if (hours > 0) return `${hours} 小时前`;
    return '刚刚';
}
