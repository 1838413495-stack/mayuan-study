// ============================================
// 错题记录与管理模块
// 功能：错题收集、分类存储、标签管理、艾宾浩斯复习提醒、错题重做
// ============================================

const WrongQuestionStore = (function () {
    const STORAGE_KEY = 'mayuan_wrong_questions';
    const REVIEW_LOG_KEY = 'mayuan_review_logs';

    // 艾宾浩斯遗忘曲线复习间隔（天）
    const REVIEW_INTERVALS = [1, 2, 4, 7, 15, 30];

    // ---------- 存储操作 ----------

    function getAll() {
        const user = Auth.getCurrentUser();
        if (!user) return [];
        const raw = localStorage.getItem(STORAGE_KEY);
        const allData = raw ? JSON.parse(raw) : {};
        return allData[user.id] || [];
    }

    function saveAll(wrongQuestions) {
        const user = Auth.getCurrentUser();
        if (!user) return;
        const raw = localStorage.getItem(STORAGE_KEY);
        const allData = raw ? JSON.parse(raw) : {};
        allData[user.id] = wrongQuestions;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(allData));
    }

    function getReviewLogs() {
        const user = Auth.getCurrentUser();
        if (!user) return [];
        const raw = localStorage.getItem(REVIEW_LOG_KEY);
        const allData = raw ? JSON.parse(raw) : {};
        return allData[user.id] || [];
    }

    function saveReviewLogs(logs) {
        const user = Auth.getCurrentUser();
        if (!user) return;
        const raw = localStorage.getItem(REVIEW_LOG_KEY);
        const allData = raw ? JSON.parse(raw) : {};
        allData[user.id] = logs;
        localStorage.setItem(REVIEW_LOG_KEY, JSON.stringify(allData));
    }

    function generateId() {
        return 'wq_' + Date.now().toString(36) + Math.random().toString(36).substr(2, 6);
    }

    // ---------- 核心方法 ----------

    // 添加错题（去重：同一题目答错多次只记录一次，但更新错误次数）
    function add(question, userAnswer, errorAnalysis) {
        const wrongQuestions = getAll();
        const existingIndex = wrongQuestions.findIndex(
            wq => wq.questionId === question.id
        );

        if (existingIndex !== -1) {
            // 已存在，更新错误信息
            const existing = wrongQuestions[existingIndex];
            existing.wrongCount += 1;
            existing.lastWrongAt = new Date().toISOString();
            existing.lastUserAnswer = userAnswer;
            existing.errorAnalysis = errorAnalysis;
            // 重新加入复习队列
            existing.status = 'pending';
            existing.reviewCount = 0;
            existing.nextReviewAt = new Date(Date.now() + REVIEW_INTERVALS[0] * 24 * 60 * 60 * 1000).toISOString();
            saveAll(wrongQuestions);
            return existing;
        }

        // 新错题
        const wrongQuestion = {
            id: generateId(),
            questionId: question.id,
            chapter: question.chapter,
            type: question.type,
            question: question.question,
            options: question.options,
            correctAnswer: question.answer,
            explanation: question.explanation,
            userAnswer: userAnswer,
            errorAnalysis: errorAnalysis,
            tags: [],
            wrongCount: 1,
            reviewCount: 0,
            status: 'pending', // pending | reviewing | mastered
            createdAt: new Date().toISOString(),
            lastWrongAt: new Date().toISOString(),
            lastReviewAt: null,
            nextReviewAt: new Date(Date.now() + REVIEW_INTERVALS[0] * 24 * 60 * 60 * 1000).toISOString()
        };

        wrongQuestions.push(wrongQuestion);
        saveAll(wrongQuestions);
        return wrongQuestion;
    }

    // 获取所有错题（按创建时间倒序）
    function list(filter = {}) {
        let wrongQuestions = getAll();

        // 按章节筛选
        if (filter.chapter && filter.chapter !== 'all') {
            wrongQuestions = wrongQuestions.filter(wq => wq.chapter === filter.chapter);
        }

        // 按标签筛选
        if (filter.tag && filter.tag !== 'all') {
            wrongQuestions = wrongQuestions.filter(wq => wq.tags && wq.tags.includes(filter.tag));
        }

        // 按状态筛选
        if (filter.status && filter.status !== 'all') {
            wrongQuestions = wrongQuestions.filter(wq => wq.status === filter.status);
        }

        // 按错误类型筛选
        if (filter.errorType && filter.errorType !== 'all') {
            wrongQuestions = wrongQuestions.filter(
                wq => wq.errorAnalysis && wq.errorAnalysis.errorType === filter.errorType
            );
        }

        // 按需复习筛选
        if (filter.needReview) {
            const now = new Date();
            wrongQuestions = wrongQuestions.filter(wq => {
                if (wq.status === 'mastered') return false;
                if (!wq.nextReviewAt) return false;
                return new Date(wq.nextReviewAt) <= now;
            });
        }

        // 排序：待复习优先，然后按创建时间倒序
        wrongQuestions.sort((a, b) => {
            const aNeedReview = a.status !== 'mastered' && new Date(a.nextReviewAt) <= new Date();
            const bNeedReview = b.status !== 'mastered' && new Date(b.nextReviewAt) <= new Date();
            if (aNeedReview && !bNeedReview) return -1;
            if (!aNeedReview && bNeedReview) return 1;
            return new Date(b.createdAt) - new Date(a.createdAt);
        });

        return wrongQuestions;
    }

    // 获取单个错题
    function getById(id) {
        return getAll().find(wq => wq.id === id);
    }

    // 根据题目ID获取错题
    function getByQuestionId(questionId) {
        return getAll().find(wq => wq.questionId === questionId);
    }

    // 更新错题
    function update(id, updates) {
        const wrongQuestions = getAll();
        const index = wrongQuestions.findIndex(wq => wq.id === id);
        if (index === -1) return null;

        wrongQuestions[index] = { ...wrongQuestions[index], ...updates };
        saveAll(wrongQuestions);
        return wrongQuestions[index];
    }

    // 删除错题
    function remove(id) {
        const wrongQuestions = getAll();
        const filtered = wrongQuestions.filter(wq => wq.id !== id);
        saveAll(filtered);
        return filtered.length !== wrongQuestions.length;
    }

    // 添加标签
    function addTag(id, tag) {
        const wq = getById(id);
        if (!wq) return null;
        if (!wq.tags) wq.tags = [];
        if (!wq.tags.includes(tag)) {
            wq.tags.push(tag);
        }
        return update(id, { tags: wq.tags });
    }

    // 移除标签
    function removeTag(id, tag) {
        const wq = getById(id);
        if (!wq || !wq.tags) return null;
        wq.tags = wq.tags.filter(t => t !== tag);
        return update(id, { tags: wq.tags });
    }

    // 获取所有标签
    function getAllTags() {
        const wrongQuestions = getAll();
        const tagSet = new Set();
        wrongQuestions.forEach(wq => {
            if (wq.tags) wq.tags.forEach(t => tagSet.add(t));
        });
        return Array.from(tagSet);
    }

    // ---------- 艾宾浩斯复习系统 ----------

    // 记录复习结果
    function recordReview(id, isCorrect) {
        const wq = getById(id);
        if (!wq) return null;

        const logs = getReviewLogs();
        logs.push({
            id: 'rev_' + Date.now().toString(36),
            wrongQuestionId: id,
            reviewedAt: new Date().toISOString(),
            isCorrect,
            reviewRound: wq.reviewCount
        });
        saveReviewLogs(logs);

        wq.reviewCount += 1;
        wq.lastReviewAt = new Date().toISOString();

        if (isCorrect) {
            // 答对：进入下一个复习阶段
            const stage = Math.min(wq.reviewCount, REVIEW_INTERVALS.length - 1);
            const interval = REVIEW_INTERVALS[stage];
            wq.nextReviewAt = new Date(Date.now() + interval * 24 * 60 * 60 * 1000).toISOString();

            // 完成所有复习阶段则标记为已掌握
            if (wq.reviewCount >= REVIEW_INTERVALS.length) {
                wq.status = 'mastered';
            }
        } else {
            // 答错：重置复习阶段
            wq.reviewCount = 0;
            wq.nextReviewAt = new Date(Date.now() + REVIEW_INTERVALS[0] * 24 * 60 * 60 * 1000).toISOString();
            wq.status = 'pending';
        }

        return update(id, wq);
    }

    // 获取今日需复习的错题
    function getTodayReview() {
        const now = new Date();
        return getAll().filter(wq => {
            if (wq.status === 'mastered') return false;
            return new Date(wq.nextReviewAt) <= now;
        });
    }

    // 获取复习统计
    function getReviewStats() {
        const wrongQuestions = getAll();
        const logs = getReviewLogs();

        const total = wrongQuestions.length;
        const pending = wrongQuestions.filter(wq => wq.status === 'pending').length;
        const reviewing = wrongQuestions.filter(wq => wq.status === 'reviewing').length;
        const mastered = wrongQuestions.filter(wq => wq.status === 'mastered').length;
        const needReviewToday = getTodayReview().length;
        const totalReviews = logs.length;
        const correctReviews = logs.filter(l => l.isCorrect).length;
        const reviewAccuracy = totalReviews > 0 ? (correctReviews / totalReviews * 100).toFixed(1) : 0;

        // 按章节统计
        const byChapter = {};
        wrongQuestions.forEach(wq => {
            if (!byChapter[wq.chapter]) {
                byChapter[wq.chapter] = { total: 0, mastered: 0 };
            }
            byChapter[wq.chapter].total += 1;
            if (wq.status === 'mastered') byChapter[wq.chapter].mastered += 1;
        });

        // 按错误类型统计
        const byErrorType = {};
        wrongQuestions.forEach(wq => {
            if (wq.errorAnalysis) {
                const type = wq.errorAnalysis.errorType;
                if (!byErrorType[type]) byErrorType[type] = 0;
                byErrorType[type] += 1;
            }
        });

        return {
            total,
            pending,
            reviewing,
            mastered,
            needReviewToday,
            totalReviews,
            correctReviews,
            reviewAccuracy,
            byChapter,
            byErrorType
        };
    }

    // 清空所有错题
    function clearAll() {
        saveAll([]);
        saveReviewLogs([]);
    }

    // 检查题目是否已是错题
    function isWrongQuestion(questionId) {
        return getByQuestionId(questionId) !== undefined;
    }

    return {
        add,
        list,
        getById,
        getByQuestionId,
        update,
        remove,
        addTag,
        removeTag,
        getAllTags,
        recordReview,
        getTodayReview,
        getReviewStats,
        clearAll,
        isWrongQuestion,
        REVIEW_INTERVALS
    };
})();
