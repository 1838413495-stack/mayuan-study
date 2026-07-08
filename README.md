# 马克思主义原理学习助手

面向高校《马克思主义基本原理》课程的交互式学习辅助工具，提供结构化思维导图、分章节原文精读、重点速记、题库练习与智能错题分析等功能。

## 功能

- **交互式思维导图** — 全章节知识结构可视化，支持节点展开/折叠、缩放平移、分区域切换浏览
- **原文精读** — 分章节原文阅读，支持暗色/浅色/护眼三种主题模式
- **重点速记** — 每章核心考点提炼，随时查阅背诵
- **简答题练习** — 按章节或随机抽取，支持提交批改与自动评分
- **选择题练习** — 分章节筛选、随机乱序、收藏夹与错题集
- **错题分析** — 错题自动收录、掌握度统计、错误类型分析图表
- **用户系统** — 访客模式与邮箱注册/登录，个人数据隔离

## 技术栈

纯前端单页应用 (SPA)，无框架依赖：

- **HTML / CSS / 原生 JavaScript** — 路由、组件、状态管理均为手动实现
- **SVG** — 思维导图渲染
- **CSS 自定义属性** — 统一设计系统，支持深色主题
- **LocalStorage** — 客户端数据持久化

## 快速开始

```bash
# 克隆仓库
git clone https://github.com/your-username/mayuan.git
cd mayuan

# 启动本地开发服务器
python3 -m http.server 8080
# 或
npx serve .
```

在浏览器中打开 `http://localhost:8080` 即可使用。

## 项目结构

```
mayuan/
├── pages/
│   ├── index.html              # 主页面（SPA 入口）
│   ├── login.html              # 登录/注册页
│   ├── analysis.html           # 学习分析页
│   ├── question-detail.html    # 题目详情页
│   └── wrong-questions.html    # 错题集独立页
├── css/
│   ├── style.css               # 全局样式 + 设计系统变量
│   ├── components.css          # 思维导图 / 阅读器 / 工具栏组件样式
│   ├── quiz-styles.css         # 选择题模块样式
│   ├── app-pages.css           # 首页 / 简答题 / 重点速记 样式
│   ├── login.css               # 登录页样式
│   ├── analysis.css            # 分析页样式
│   └── question-detail.css     # 题目详情页样式
├── js/
│   ├── app.js                  # 主应用逻辑 + 路由 + 首页
│   ├── app-nav.js              # 页面导航与认证控制
│   ├── auth.js                 # 用户注册/登录/认证
│   ├── mindmap.js              # 思维导图渲染引擎
│   ├── data.js                 # 题库数据
│   ├── questions.json          # 简答题数据
│   ├── error-analyzer.js       # 错题智能分析
│   ├── wrong-question-store.js # 错题存储与检索
│   ├── analysis.js             # 学习分析页逻辑
│   ├── question-detail.js      # 题目详情逻辑
│   ├── wrong-questions.js      # 错题集独立页逻辑
│   └── login.js                # 登录页逻辑
├── content/
│   ├── chapters/               # 第2-7章原文
│   └── data/                   # 复习重点 / 简答题 / 思维导图数据
├── .github/                    # GitHub Issue 模板
├── README.md
└── LICENSE
```

## 浏览器兼容性

支持所有现代浏览器（Chrome 90+、Firefox 90+、Safari 15+、Edge 90+）。需要启用 JavaScript 和 LocalStorage。

## 开源许可

本项目基于 [MIT License](LICENSE) 开源。
