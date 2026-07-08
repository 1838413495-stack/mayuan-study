// 学习分析页面逻辑

document.addEventListener('DOMContentLoaded', () => {
    if (!Auth.requireAuth()) return;

    document.getElementById('navContainer').innerHTML = renderAppNav('analysis');

    renderAnalysis();
});

function renderAnalysis() {
    const stats = WrongQuestionStore.getReviewStats();
    const container = document.getElementById('analysisContent');

    // 空状态
    if (stats.total === 0) {
        container.innerHTML = `
            <div class="analysis-empty">
                <div class="analysis-empty-icon">📊</div>
                <div class="analysis-empty-text">暂无学习数据</div>
                <div class="analysis-empty-hint">去答题积累错题后，这里会显示详细的学习分析</div>
                <a href="../pages/index.html#quiz" class="btn btn-primary" style="margin-top:24px">去答题</a>
            </div>
        `;
        return;
    }

    // 统计概览
    const overviewHtml = `
        <div class="stats-grid">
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
                <div class="stat-label">掌握率</div>
                <div class="stat-value gold">${stats.total > 0 ? Math.round(stats.mastered / stats.total * 100) : 0}<span class="stat-unit">%</span></div>
            </div>
            <div class="stat-card">
                <div class="stat-label">累计复习</div>
                <div class="stat-value">${stats.totalReviews}<span class="stat-unit">次</span></div>
            </div>
            <div class="stat-card">
                <div class="stat-label">复习正确率</div>
                <div class="stat-value gold">${stats.reviewAccuracy}<span class="stat-unit">%</span></div>
            </div>
        </div>
    `;

    // 错误类型分布
    const errorTypeHtml = renderErrorTypeDistribution(stats);

    // 章节掌握度
    const chapterHtml = renderChapterMastery(stats);

    // 复习进度环形图
    const reviewProgressHtml = renderReviewProgress(stats);

    // AI 学习建议
    const recommendationsHtml = renderRecommendations(stats);

    container.innerHTML = overviewHtml + errorTypeHtml + chapterHtml + reviewProgressHtml + recommendationsHtml;

    // 启动滚动渐入动画
    initCardReveal();

    // 启动条形图入场动画（先设宽度为 0，再恢复）
    animateBarFills(container);

    // 启动环形图入场动画
    animateRingFills(container);
}

// 滚动渐入：IntersectionObserver 为每个 chart-card 依次添加 .revealed
function initCardReveal() {
    const cards = document.querySelectorAll('.chart-card:not(.revealed)');
    if (cards.length === 0) return;

    let delay = 0;
    const DELAY_STEP = 120; // 每张卡片递增 120ms

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const card = entry.target;
                const cardDelay = parseInt(card.dataset.revealDelay || '0', 10);
                setTimeout(() => {
                    card.classList.add('revealed');
                }, cardDelay);
                observer.unobserve(card);
            }
        });
    }, {
        threshold: 0.15,
        rootMargin: '0px 0px -40px 0px'
    });

    cards.forEach((card, index) => {
        card.dataset.revealDelay = String(index * DELAY_STEP);
        observer.observe(card);
    });
}

// 条形图入场：先把宽度设为 0，等卡片 reveal 后再恢复
function animateBarFills(container) {
    const fills = container.querySelectorAll('.bar-fill');
    if (fills.length === 0) return;

    // 保存目标宽度，设为 0
    fills.forEach(fill => {
        fill.dataset.targetWidth = fill.style.width;
        fill.style.width = '0%';
    });

    // 等卡片 reveal 后恢复（给一点额外延迟让卡片动画先启动）
    setTimeout(() => {
        fills.forEach((fill, i) => {
            setTimeout(() => {
                fill.style.width = fill.dataset.targetWidth;
            }, i * 80);
        });
    }, 400);
}

// 环形图入场：先把 dashoffset 设为满圆，再恢复
function animateRingFills(container) {
    const circles = container.querySelectorAll('.ring-chart-fill');
    if (circles.length === 0) return;

    circles.forEach(circle => {
        const dasharray = circle.getAttribute('stroke-dasharray');
        if (!dasharray) return;

        const targetOffset = circle.getAttribute('stroke-dashoffset');
        // 满圆 = 不可见
        circle.setAttribute('stroke-dashoffset', dasharray);

        setTimeout(() => {
            circle.setAttribute('stroke-dashoffset', targetOffset);
        }, 600);
    });
}

// 错误类型分布
function renderErrorTypeDistribution(stats) {
    const total = stats.total;
    const types = ErrorAnalyzer.ERROR_TYPES;
    const byType = stats.byErrorType;

    let cardsHtml = '';
    let barHtml = '';

    Object.keys(types).forEach(key => {
        const typeInfo = types[key];
        const count = byType[key] || 0;
        const percent = total > 0 ? Math.round(count / total * 100) : 0;

        cardsHtml += `
            <div class="error-type-card" tabindex="0">
                <div class="error-type-icon" style="background:${typeInfo.color}22">${typeInfo.icon}</div>
                <div class="error-type-info">
                    <div class="error-type-name">${typeInfo.name}</div>
                    <div class="error-type-count">${count} 题 · ${percent}%</div>
                </div>
                <div class="error-type-percent" style="color:${typeInfo.color}">${percent}%</div>
            </div>
        `;

        barHtml += `
            <div class="bar-item">
                <div class="bar-label">${typeInfo.icon} ${typeInfo.name}</div>
                <div class="bar-track">
                    <div class="bar-fill" style="width:${percent}%;background:linear-gradient(90deg,${typeInfo.color},${typeInfo.color}cc)">${count}</div>
                </div>
                <div class="bar-value">${percent}%</div>
            </div>
        `;
    });

    return `
        <div class="chart-card">
            <div class="chart-title">错误类型分布</div>
            <div class="chart-subtitle">了解你的主要错误模式，针对性改进</div>
            <div class="error-type-grid" style="margin-bottom:28px">${cardsHtml}</div>
            <div class="bar-chart">${barHtml}</div>
        </div>
    `;
}

// 章节掌握度
function renderChapterMastery(stats) {
    const byChapter = stats.byChapter;
    const chapters = Object.keys(byChapter);

    if (chapters.length === 0) {
        return '';
    }

    let itemsHtml = '';
    chapters.forEach(chapter => {
        const data = byChapter[chapter];
        const masteryRate = data.total > 0 ? Math.round(data.mastered / data.total * 100) : 0;
        const color = masteryRate >= 70 ? '#4caf7d' : masteryRate >= 40 ? '#c9a96e' : '#c8102e';

        itemsHtml += `
            <div class="chapter-mastery-item">
                <div class="chapter-mastery-header">
                    <span class="chapter-mastery-name">${chapter}</span>
                    <span class="chapter-mastery-stats">${data.mastered} / ${data.total} 已掌握 · ${masteryRate}%</span>
                </div>
                <div class="chapter-mastery-bar">
                    <div class="chapter-mastery-fill" style="width:${masteryRate}%;background:${color}"></div>
                </div>
            </div>
        `;
    });

    return `
        <div class="chart-card">
            <div class="chart-title">章节掌握度</div>
            <div class="chart-subtitle">各章节错题掌握情况一览</div>
            <div class="chapter-mastery">${itemsHtml}</div>
        </div>
    `;
}

// 复习进度环形图
function renderReviewProgress(stats) {
    const total = stats.total;
    const mastered = stats.mastered;
    const pending = stats.pending;
    const needReview = stats.needReviewToday;

    const masteryRate = total > 0 ? Math.round(mastered / total * 100) : 0;
    const pendingRate = total > 0 ? Math.round(pending / total * 100) : 0;
    const reviewRate = total > 0 ? Math.round(needReview / total * 100) : 0;

    function createRing(percent, color, label) {
        const circumference = 2 * Math.PI * 52;
        const offset = circumference * (1 - percent / 100);
        return `
            <div class="ring-chart-item">
                <div class="ring-chart">
                    <svg width="120" height="120">
                        <circle class="ring-chart-bg" cx="60" cy="60" r="52"></circle>
                        <circle class="ring-chart-fill" cx="60" cy="60" r="52"
                                stroke="${color}"
                                stroke-dasharray="${circumference}"
                                stroke-dashoffset="${offset}"></circle>
                    </svg>
                    <div class="ring-chart-text">
                        <div class="ring-chart-percent" style="color:${color}">${percent}%</div>
                    </div>
                </div>
                <div class="ring-chart-name">${label}</div>
            </div>
        `;
    }

    return `
        <div class="chart-card">
            <div class="chart-title">复习进度概览</div>
            <div class="chart-subtitle">掌握情况、待复习比例、今日复习任务</div>
            <div class="ring-chart-container">
                ${createRing(masteryRate, '#4caf7d', '已掌握')}
                ${createRing(pendingRate, '#c8102e', '待复习')}
                ${createRing(reviewRate, '#c9a96e', '今日待复习')}
            </div>
        </div>
    `;
}

// AI 学习建议
function renderRecommendations(stats) {
    const recommendations = generateRecommendations(stats);

    if (recommendations.length === 0) {
        return '';
    }

    return `
        <div class="recommendation-card">
            <div class="recommendation-header">
                <span class="recommendation-icon">🤖</span>
                <span class="recommendation-title">AI 学习建议</span>
            </div>
            <ul class="recommendation-list">
                ${recommendations.map(r => `<li>${r}</li>`).join('')}
            </ul>
        </div>
    `;
}

// 根据统计数据生成个性化建议
function generateRecommendations(stats) {
    const recs = [];
    const byType = stats.byErrorType;
    const byChapter = stats.byChapter;
    const total = stats.total;

    // 1. 针对最高错误类型的建议
    const sortedTypes = Object.entries(byType).sort((a, b) => b[1] - a[1]);
    if (sortedTypes.length > 0) {
        const [topType, count] = sortedTypes[0];
        const typeInfo = ErrorAnalyzer.ERROR_TYPES[topType];
        const percent = Math.round(count / total * 100);

        if (topType === 'readingError') {
            recs.push(`你的审题错误占比 ${percent}%，建议做题时刻意关注题干中的否定词（如"不属于""不正确"），养成标记关键词的习惯。`);
        } else if (topType === 'conceptError') {
            recs.push(`概念理解错误占比 ${percent}%，说明基础概念还需夯实。建议重温教材核心定义，并制作概念卡片反复记忆。`);
        } else if (topType === 'confusionError') {
            recs.push(`易混淆概念错误占比 ${percent}%，建议整理"易混淆概念对照表"，从定义、特征、适用范围三个维度区分。`);
        } else if (topType === 'knowledgeGap') {
            recs.push(`知识盲区占比 ${percent}%，说明部分知识点尚未掌握。建议系统学习对应章节内容，不要跳过基础。`);
        } else if (topType === 'carelessError') {
            recs.push(`粗心错误占比 ${percent}%，多选题需采用"逐项判断法"。答题后务必复查，避免漏选或多选。`);
        }
    }

    // 2. 针对薄弱章节的建议
    const chapterEntries = Object.entries(byChapter);
    let weakestChapter = null;
    let weakestRate = 100;

    chapterEntries.forEach(([chapter, data]) => {
        const rate = data.total > 0 ? data.mastered / data.total * 100 : 0;
        if (rate < weakestRate && data.total >= 2) {
            weakestRate = rate;
            weakestChapter = chapter;
        }
    });

    if (weakestChapter && weakestRate < 50) {
        recs.push(`「${weakestChapter}」章节掌握率仅 ${Math.round(weakestRate)}%，是当前最薄弱的环节。建议集中精力复习该章节的错题，并补充相关知识点学习。`);
    }

    // 3. 复习提醒
    if (stats.needReviewToday > 0) {
        recs.push(`今日有 ${stats.needReviewToday} 道错题需要复习，请及时前往错题本完成复习，避免遗忘。`);
    } else if (stats.pending > 0) {
        recs.push(`目前没有逾期未复习的错题，继续保持！复习正确率 ${stats.reviewAccuracy}%，表现${parseFloat(stats.reviewAccuracy) >= 70 ? '优秀' : '还有提升空间'}。`);
    }

    // 4. 整体掌握情况
    if (stats.mastered > 0 && total > 0) {
        const masteryRate = Math.round(stats.mastered / total * 100);
        if (masteryRate >= 70) {
            recs.push(`整体掌握率 ${masteryRate}%，表现出色！继续保持复习节奏，巩固已掌握的知识。`);
        } else if (masteryRate >= 40) {
            recs.push(`整体掌握率 ${masteryRate}%，进步中。建议增加复习频率，争取将掌握率提升到 70% 以上。`);
        } else {
            recs.push(`整体掌握率 ${masteryRate}%，还需努力。建议优先复习高频错题，逐个击破薄弱知识点。`);
        }
    }

    // 5. 复习正确率建议
    if (stats.totalReviews >= 5) {
        const accuracy = parseFloat(stats.reviewAccuracy);
        if (accuracy < 50) {
            recs.push(`复习正确率 ${accuracy}% 偏低，说明很多错题尚未真正掌握。建议在复习前先回顾错误分析，理解错误原因后再作答。`);
        } else if (accuracy >= 80) {
            recs.push(`复习正确率 ${accuracy}%，说明错题复习效果很好！可以适当增加新题练习，拓展知识面。`);
        }
    }

    return recs;
}
