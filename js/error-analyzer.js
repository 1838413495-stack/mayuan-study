// ============================================
// 错误分析模块（基于规则的 AI 模拟）
// 识别错误类型 → 解释错误原理 → 提供思路引导 → 生成学习建议
// ============================================

const ErrorAnalyzer = (function () {

    // 错误类型定义
    const ERROR_TYPES = {
        conceptError: {
            name: '概念理解错误',
            icon: '🔍',
            color: '#c8102e',
            description: '对核心概念的理解存在偏差，将错误的概念当作正确的来使用。'
        },
        confusionError: {
            name: '易混淆知识点',
            icon: '⚠️',
            color: '#e67e22',
            description: '混淆了相近但不同的概念，未能准确区分它们的本质差异。'
        },
        readingError: {
            name: '审题不仔细',
            icon: '👁️',
            color: '#9b59b6',
            description: '未能准确把握题干要求，遗漏关键词或误解题意。'
        },
        knowledgeGap: {
            name: '知识盲区',
            icon: '📭',
            color: '#3498db',
            description: '该知识点尚未掌握或记忆不牢固，需要系统学习。'
        },
        carelessError: {
            name: '粗心疏忽',
            icon: '✏️',
            color: '#c9a96e',
            description: '掌握了知识点但选择时不够仔细，多选漏选或误选。'
        }
    };

    // 马原常见易混淆概念对照
    const CONFUSION_PAIRS = [
        { correct: '物质', confused: '意识', chapter: '哲学' },
        { correct: '主观能动性', confused: '客观规律', chapter: '哲学' },
        { correct: '辩证法', confused: '形而上学', chapter: '哲学' },
        { correct: '量变', confused: '质变', chapter: '哲学' },
        { correct: '矛盾普遍性', confused: '矛盾特殊性', chapter: '哲学' },
        { correct: '感性认识', confused: '理性认识', chapter: '哲学' },
        { correct: '真理', confused: '谬误', chapter: '哲学' },
        { correct: '生产力', confused: '生产关系', chapter: '哲学' },
        { correct: '经济基础', confused: '上层建筑', chapter: '哲学' },
        { correct: '剩余价值', confused: '利润', chapter: '政治经济学' },
        { correct: '绝对剩余价值', confused: '相对剩余价值', chapter: '政治经济学' },
        { correct: '不变资本', confused: '可变资本', chapter: '政治经济学' },
        { correct: '固定资本', confused: '流动资本', chapter: '政治经济学' },
        { correct: '使用价值', confused: '价值', chapter: '政治经济学' },
        { correct: '具体劳动', confused: '抽象劳动', chapter: '政治经济学' },
        { correct: '社会主义', confused: '共产主义', chapter: '科学社会主义' },
        { correct: '空想社会主义', confused: '科学社会主义', chapter: '科学社会主义' }
    ];

    // 题干关键词模式
    const QUESTION_PATTERNS = {
        negation: ['不属于', '不是', '没有', '错误的是', '不正确', '除外', '除了', '而非'],
        affirmative: ['属于', '是', '正确的是', '包括', '表现为', '体现在'],
        multiSelect: ['下列哪些', '包括哪些', '有哪些', '多项'],
        analysis: '表明|说明|体现|反映|启示|蕴含',
        definition: '是指|被称为|称为|定义'
    };

    // ---------- 规则引擎 ----------

    // 规则1：审题错误检测（否定题选了肯定项）
    function detectReadingError(question, userAnswer, correctAnswer, options) {
        const qText = question.question || '';
        const hasNegation = QUESTION_PATTERNS.negation.some(kw => qText.includes(kw));

        if (hasNegation && question.type === 'single') {
            // 如果用户选的是"看起来正确"的选项，但题目问的是"不属于"
            const userOpt = options.find(o => o.label === userAnswer);
            const correctOpt = options.find(o => o.label === correctAnswer);

            // 检查用户选项是否含有"属于/是/包括"等肯定词
            if (userOpt && correctOpt) {
                const userIsAffirmative = QUESTION_PATTERNS.affirmative.some(kw =>
                    userOpt.text.includes(kw) || qText.includes(kw.replace('的是', ''))
                );
                if (userIsAffirmative) {
                    return {
                        detected: true,
                        confidence: 0.7,
                        evidence: `题干含否定词（如"不属于/不是"），您选择的选项"${userAnswer}"可能是符合常识的正确表述，但不符合题目要求。`
                    };
                }
            }
        }
        return { detected: false };
    }

    // 规则2：概念混淆错误检测
    function detectConfusionError(question, userAnswer, correctAnswer, options) {
        const userOpt = options.find(o => o.label === userAnswer);
        const correctOpt = options.find(o => o.label === correctAnswer);

        if (!userOpt || !correctOpt) return { detected: false };

        // 检查选项文本中是否包含易混淆概念对
        for (const pair of CONFUSION_PAIRS) {
            const userHasCorrect = userOpt.text.includes(pair.correct) || userOpt.text.includes(pair.confused);
            const correctHasPair = correctOpt.text.includes(pair.correct) || correctOpt.text.includes(pair.confused);

            if (userHasCorrect && correctHasPair) {
                // 用户选项含正确概念，但选错了
                const userText = userOpt.text;
                if (userText.includes(pair.confused) && !userText.includes(pair.correct)) {
                    return {
                        detected: true,
                        confidence: 0.8,
                        pair,
                        evidence: `您选择的选项包含"${pair.confused}"，而正确选项涉及"${pair.correct}"，两者是易混淆概念。`
                    };
                }
                if (userText.includes(pair.correct) && correctOpt.text.includes(pair.confused)) {
                    return {
                        detected: true,
                        confidence: 0.7,
                        pair,
                        evidence: `"${pair.correct}"与"${pair.confused}"常被混淆，需要仔细区分。`
                    };
                }
            }
        }
        return { detected: false };
    }

    // 规则3：多选题粗心错误检测（部分正确）
    function detectCarelessError(question, userAnswer, correctAnswer) {
        if (question.type !== 'multiple') return { detected: false };

        const userSet = new Set(userAnswer.split(''));
        const correctSet = new Set(correctAnswer.split(''));

        // 计算交集
        let intersection = 0;
        userSet.forEach(a => { if (correctSet.has(a)) intersection++; });

        const correctCount = correctSet.size;
        const userCorrectCount = intersection;
        const userWrongCount = userSet.size - intersection;
        const missedCount = correctSet.size - intersection;

        // 部分正确：有对有错
        if (userCorrectCount > 0 && (userWrongCount > 0 || missedCount > 0)) {
            let evidence = `多选题您选对 ${userCorrectCount} 个`;
            if (userWrongCount > 0) evidence += `，多选 ${userWrongCount} 个`;
            if (missedCount > 0) evidence += `，漏选 ${missedCount} 个`;
            evidence += '。多选题需要全部选对才得分。';

            return {
                detected: true,
                confidence: 0.75,
                evidence,
                detail: { userCorrectCount, userWrongCount, missedCount }
            };
        }
        return { detected: false };
    }

    // 规则4：知识盲区检测（完全答错）
    function detectKnowledgeGap(question, userAnswer, correctAnswer) {
        if (question.type === 'multiple') {
            const userSet = new Set(userAnswer.split(''));
            const correctSet = new Set(correctAnswer.split(''));
            let intersection = 0;
            userSet.forEach(a => { if (correctSet.has(a)) intersection++; });

            // 完全没有选对
            if (intersection === 0) {
                return {
                    detected: true,
                    confidence: 0.6,
                    evidence: '多选题中没有任何选项与正确答案重合，说明该知识点尚未掌握。'
                };
            }
        } else {
            // 单选题完全答错
            return {
                detected: true,
                confidence: 0.5,
                evidence: '该题答错，说明对应知识点需要加强学习。'
            };
        }
        return { detected: false };
    }

    // 规则5：概念理解错误（综合判断）
    function detectConceptError(question, userAnswer, correctAnswer, options) {
        const userOpt = options.find(o => o.label === userAnswer);
        const correctOpt = options.find(o => o.label === correctAnswer);

        if (!userOpt || !correctOpt) return { detected: false };

        // 如果不是审题错误和混淆错误，且选项内容与正确答案有实质性差异
        // 则归为概念理解错误
        const qText = question.question || '';
        const hasNegation = QUESTION_PATTERNS.negation.some(kw => qText.includes(kw));

        if (!hasNegation) {
            // 检查是否涉及定义类题目
            const isDefinition = QUESTION_PATTERNS.definition.split('|').some(kw => qText.includes(kw));
            if (isDefinition) {
                return {
                    detected: true,
                    confidence: 0.7,
                    evidence: `这是概念定义类题目，正确选项应为"${correctOpt.text.substring(0, 30)}..."，您对概念的理解有偏差。`
                };
            }
        }
        return { detected: false };
    }

    // ---------- 生成原理说明 ----------

    function generatePrinciple(question, errorType, correctAnswer, options) {
        const correctOpt = options.find(o => o.label === correctAnswer);
        const correctText = correctOpt ? correctOpt.text : '';

        const principles = {
            conceptError: `本题考查${question.chapter || '马原'}相关概念。正确答案为"${correctAnswer}"，即"${correctText}"。` +
                `此概念是马克思主义理论体系中的核心要点，需要准确把握其内涵与外延，理解其在整个理论框架中的地位和作用。`,

            confusionError: `本题的关键在于区分容易混淆的概念。正确答案"${correctAnswer}"对应的表述与错误选项存在细微但本质的差别。` +
                `马克思主义理论中有许多成对的概念，它们既有联系又有区别，必须从定义、特征、作用等多维度进行辨析，` +
                `不能仅凭直觉或表面相似性来判断。`,

            readingError: `本题的陷阱在于题干的否定式表述。题目要求选出"不属于/不正确"的选项，` +
                `正确答案"${correctAnswer}"恰恰是不符合题目所问内容的选项。` +
                `审题时必须特别关注否定关键词，明确题目究竟问的是什么，避免因审题不仔细而误选。`,

            knowledgeGap: `本题考查${question.chapter || '马原'}的知识点，正确答案为"${correctAnswer}"。` +
                `该知识点在教材中有明确论述，建议回顾相关章节内容，` +
                `理解其理论背景和现实意义，建立完整的知识体系。`,

            carelessError: `本题正确答案为"${correctAnswer}"。您已掌握部分知识点，但未能全部选对。` +
                `多选题要求对所有选项进行逐一判断，既不能遗漏正确选项，也不能误选错误选项。` +
                `答题时需要逐项分析，确认每个选项的对错后再做最终选择。`
        };

        return principles[errorType] || principles.conceptError;
    }

    // ---------- 生成思路引导 ----------

    function generateGuidance(question, errorType, correctAnswer, userAnswer, options) {
        const correctOpt = options.find(o => o.label === correctAnswer);
        const userOpt = options.find(o => o.label === userAnswer);

        const guidance = {
            conceptError: `【正确思路】\n` +
                `1. 首先明确题目考查的知识点范围（${question.chapter || '马原'}）\n` +
                `2. 回顾相关概念的定义和核心特征\n` +
                `3. 正确答案"${correctAnswer}"：${correctOpt ? correctOpt.text : ''}\n` +
                `4. 分析该选项为何正确，其他选项为何错误\n` +
                `5. 将此知识点与已掌握的知识建立联系，加深理解`,

            confusionError: `【辨析思路】\n` +
                `1. 识别题目中的核心概念\n` +
                `2. 列出易混淆概念的对比维度（定义、特征、适用范围）\n` +
                `3. 正确答案"${correctAnswer}"对应的表述才是题目所问\n` +
                `4. 您的选择"${userAnswer}"涉及的概念与正确概念存在本质差异\n` +
                `5. 建议制作对比表格，系统梳理易混淆概念对`,

            readingError: `【审题技巧】\n` +
                `1. 划出题干中的关键词，特别是否定词（不、非、除、错误等）\n` +
                `2. 明确题目要求：选"正确的"还是"不正确的"\n` +
                `3. 本题正确答案"${correctAnswer}"是不符合题干所述内容的选项\n` +
                `4. 逐项验证：将每个选项与题干要求对照\n` +
                `5. 养成审题标记习惯，避免因粗心误读`,

            knowledgeGap: `【学习路径】\n` +
                `1. 本题正确答案为"${correctAnswer}"：${correctOpt ? correctOpt.text : ''}\n` +
                `2. 查阅教材对应章节，系统学习该知识点\n` +
                `3. 理解知识点的理论背景和逻辑推导过程\n` +
                `4. 尝试用自己的话复述该知识点\n` +
                `5. 寻找相关例题巩固理解`,

            carelessError: `【答题策略】\n` +
                `1. 正确答案包含：${correctAnswer.split('').join('、')}\n` +
                `2. 逐项判断每个选项的对错，标注依据\n` +
                `3. 注意多选题"宁缺毋滥"原则，不确定的选项不要选\n` +
                `4. 检查是否有遗漏的正确选项\n` +
                `5. 完成后复查一遍，确保没有误选`
        };

        return guidance[errorType] || guidance.conceptError;
    }

    // ---------- 生成学习建议 ----------

    function generateSuggestions(question, errorType, chapter) {
        const suggestions = {
            conceptError: [
                `复习${chapter || '相关'}章节的核心概念，重点理解概念的定义和本质特征。`,
                `尝试绘制概念图，将相关概念按层级和关系组织起来。`,
                `针对易错概念，整理一份"概念辨析卡"随身复习。`,
                `找 3-5 道同类概念题进行专项练习，巩固理解。`
            ],
            confusionError: [
                `制作易混淆概念对比表，从定义、特征、作用、举例等维度横向比较。`,
                `记忆口诀或关键词，帮助快速区分易混淆概念。`,
                `针对"${chapter || '相关'}"章节的成对概念进行集中复习。`,
                `每周回顾一次易混淆概念对，防止再次混淆。`
            ],
            readingError: [
                `做题时养成标记题干关键词的习惯，特别是否定词和限定词。`,
                `审题时默读两遍题干，确保理解题意后再看选项。`,
                `答题前先在心中明确"选正确的还是选错误的"。`,
                `完成答题后，回看题干确认选择方向无误。`
            ],
            knowledgeGap: [
                `系统学习${chapter || '相关'}章节内容，不要跳过基础知识点。`,
                `阅读教材原文，理解知识点的推导过程和理论依据。`,
                `观看相关教学视频或请教老师同学，弥补知识盲区。`,
                `学完后立即做题检验，确保真正掌握。`
            ],
            carelessError: [
                `多选题采用"逐项判断法"，每个选项独立分析对错。`,
                `不确定的选项先标记，最后统一决策。`,
                `养成检查习惯，答完题后复查选中的选项是否有误。`,
                `保持答题专注度，避免因疲劳导致粗心。`
            ]
        };

        return suggestions[errorType] || suggestions.conceptError;
    }

    // ---------- 主分析函数 ----------

    function analyze(question, userAnswer, correctAnswer) {
        const options = question.options || [];
        const chapter = question.chapter || '';
        const qType = question.type || 'single';

        // 按优先级依次检测各类错误
        let detectedType = null;
        let evidence = '';
        let detail = null;

        // 1. 先检测审题错误（否定题选了肯定项）
        let result = detectReadingError(question, userAnswer, correctAnswer, options);
        if (result.detected) {
            detectedType = 'readingError';
            evidence = result.evidence;
        }

        // 2. 检测多选题粗心错误
        if (!detectedType) {
            result = detectCarelessError(question, userAnswer, correctAnswer);
            if (result.detected) {
                detectedType = 'carelessError';
                evidence = result.evidence;
                detail = result.detail;
            }
        }

        // 3. 检测概念混淆
        if (!detectedType) {
            result = detectConfusionError(question, userAnswer, correctAnswer, options);
            if (result.detected) {
                detectedType = 'confusionError';
                evidence = result.evidence;
            }
        }

        // 4. 检测概念理解错误
        if (!detectedType) {
            result = detectConceptError(question, userAnswer, correctAnswer, options);
            if (result.detected) {
                detectedType = 'conceptError';
                evidence = result.evidence;
            }
        }

        // 5. 默认归为知识盲区
        if (!detectedType) {
            result = detectKnowledgeGap(question, userAnswer, correctAnswer);
            detectedType = 'knowledgeGap';
            evidence = result.evidence;
        }

        const errorTypeInfo = ERROR_TYPES[detectedType];

        return {
            errorType: detectedType,
            errorTypeName: errorTypeInfo.name,
            errorTypeIcon: errorTypeInfo.icon,
            confidence: result.confidence || 0.5,
            evidence,
            principle: generatePrinciple(question, detectedType, correctAnswer, options),
            guidance: generateGuidance(question, detectedType, correctAnswer, userAnswer, options),
            suggestions: generateSuggestions(question, detectedType, chapter),
            analyzedAt: new Date().toISOString()
        };
    }

    return {
        analyze,
        ERROR_TYPES
    };
})();
