// 错题本页面逻辑

document.addEventListener('DOMContentLoaded', () => {
    // 路由守卫：未登录跳转
    if (!Auth.requireAuth()) return;

    // 渲染导航栏
    document.getElementById('navContainer').innerHTML = renderAppNav('wrong');

    // 初始化
    renderStats();
    renderWrongQuestions();
    initFilters();
    initActions();
});

// 当前筛选状态
let currentFilter = {
    chapter: 'all',
    errorType: 'all',
    status: 'all',
    needReview: false
};

// 渲染统计卡片
function renderStats() {
    const stats = WrongQuestionStore.getReviewStats();
    const grid = document.getElementById('statsGrid');

    grid.innerHTML = `
        <div class="stat-card">
            <div class="stat-label">错题总数</div>
            <div class="stat-value">${stats.total}<span class="stat-unit">题</span></div>
        </div>
        <div class="stat-card highlight">
            <div class="stat-label">今日待复习</div>
            <div class="stat-value red">${stats.needReviewToday}<span class="stat-unit">题</span></div>
        </div>
        <div class="stat-card">
            <div class="stat-label">已掌握</div>
            <div class="stat-value green">${stats.mastered}<span class="stat-unit">题</span></div>
        </div>
        <div class="stat-card">
            <div class="stat-label">复习正确率</div>
            <div class="stat-value gold">${stats.reviewAccuracy}<span class="stat-unit">%</span></div>
        </div>
    `;
}

// 渲染错题列表
function renderWrongQuestions() {
    const list = WrongQuestionStore.list(currentFilter);
    const container = document.getElementById('wqList');

    if (list.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📝</div>
                <div class="empty-state-text">暂无错题记录</div>
                <div class="empty-state-hint">去选择题模块答题，答错的题目会自动加入错题本</div>
            </div>
        `;
        return;
    }

    const now = new Date();
    container.innerHTML = list.map(wq => {
        const needReview = wq.status !== 'mastered' && new Date(wq.nextReviewAt) <= now;
        const errorType = wq.errorAnalysis || {};
        const errorTypeInfo = ErrorAnalyzer.ERROR_TYPES[errorType.errorType] || {};

        let reviewInfo = '';
        if (wq.status === 'mastered') {
            reviewInfo = '<span>✓ 已掌握</span>';
        } else if (needReview) {
            reviewInfo = '<span class="wq-review-due">● 需复习</span>';
        } else {
            const days = Math.ceil((new Date(wq.nextReviewAt) - now) / (24 * 60 * 60 * 1000));
            reviewInfo = `<span>${days} 天后复习</span>`;
        }

        return `
            <div class="wq-card ${needReview ? 'need-review' : ''} ${wq.status === 'mastered' ? 'mastered' : ''}"
                 onclick="location.href='../pages/question-detail.html?id=${wq.id}'">
                <div class="wq-card-header">
                    <div class="wq-card-meta">
                        <span class="wq-badge wq-badge-chapter">${wq.chapter}</span>
                        <span class="wq-badge wq-badge-type">${wq.type === 'single' ? '单选' : '多选'}</span>
                        ${errorType.errorType ? `<span class="wq-badge wq-badge-error-type" style="background:${errorTypeInfo.color}22;color:${errorTypeInfo.color}">${errorTypeInfo.icon || ''} ${errorType.errorTypeName}</span>` : ''}
                        ${wq.status === 'mastered' ? '<span class="wq-badge wq-badge-status-mastered">已掌握</span>' : '<span class="wq-badge wq-badge-status-pending">待复习</span>'}
                    </div>
                </div>
                <div class="wq-card-question">${escapeHtml(wq.question)}</div>
                <div class="wq-card-footer">
                    <div class="wq-card-tags">
                        ${(wq.tags || []).map(t => `<span class="wq-tag">${escapeHtml(t)}</span>`).join('')}
                        <span>错误 ${wq.wrongCount} 次</span>
                    </div>
                    <div class="wq-card-review-info">
                        ${reviewInfo}
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// 初始化筛选器
function initFilters() {
    document.getElementById('filterChapter').addEventListener('change', e => {
        currentFilter.chapter = e.target.value;
        renderWrongQuestions();
    });

    document.getElementById('filterErrorType').addEventListener('change', e => {
        currentFilter.errorType = e.target.value;
        renderWrongQuestions();
    });

    document.getElementById('filterStatus').addEventListener('change', e => {
        currentFilter.status = e.target.value;
        renderWrongQuestions();
    });
}

// 初始化操作按钮
function initActions() {
    // 仅看今日待复习
    document.getElementById('btnNeedReview').addEventListener('click', e => {
        currentFilter.needReview = !currentFilter.needReview;
        e.target.classList.toggle('btn-gold', currentFilter.needReview);
        e.target.textContent = currentFilter.needReview ? '查看全部' : '仅看今日待复习';
        renderWrongQuestions();
    });

    // 开始复习
    document.getElementById('btnStartReview').addEventListener('click', () => {
        const reviewList = WrongQuestionStore.getTodayReview();
        if (reviewList.length === 0) {
            showToast('今日没有需要复习的错题', 'info');
            return;
        }
        // 跳转到第一道待复习错题的详情页
        location.href = `../pages/question-detail.html?id=${reviewList[0].id}&mode=review`;
    });
}

// HTML 转义
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text || '';
    return div.innerHTML;
}
