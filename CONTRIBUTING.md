# 贡献指南

感谢你对马克思主义原理学习助手项目的关注！

## 如何参与

### 报告 Bug

1. 使用 [Bug 报告模板](https://github.com/your-username/mayuan/issues/new?template=bug_report.md) 创建 Issue
2. 清楚描述复现步骤、预期行为和实际行为
3. 提供设备和浏览器信息

### 提出功能建议

1. 使用 [功能请求模板](https://github.com/your-username/mayuan/issues/new?template=feature_request.md) 创建 Issue
2. 描述你希望解决的问题和使用场景

### 反馈题目/内容错误

1. 使用 [纠错模板](https://github.com/your-username/mayuan/issues/new?template=content_fix.md) 创建 Issue
2. 注明具体章节、题目编号和错误类型

### 提交代码

1. Fork 本仓库
2. 创建特性分支 `git checkout -b feature/your-feature-name`
3. 提交你的更改 `git commit -m 'feat: add some feature'`
4. 推送到分支 `git push origin feature/your-feature-name`
5. 创建 Pull Request

## 开发规范

### 提交信息

请遵循 [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) 规范：

- `feat:` 新功能
- `fix:` Bug 修复
- `style:` 代码格式调整（不影响逻辑）
- `refactor:` 代码重构
- `docs:` 文档更新
- `chore:` 构建/工具链变更

### 代码风格

- **HTML**: 语义化标签，`aria-` 无障碍属性
- **CSS**: 优先使用设计系统变量（`var(--xxx)`），避免硬编码颜色/尺寸
- **JavaScript**: ES6+ 标准，驼峰命名，避免全局变量污染

### 设计系统

颜色和间距均通过 `style.css :root` 中的 CSS 自定义属性定义。修改样式时请优先使用这些变量：

```css
/* 按钮示例 */
.my-btn {
  background: var(--btn-bg);
  border: 1px solid var(--btn-border);
  color: var(--btn-text);
  border-radius: var(--btn-radius);
  transition: var(--btn-transition);
}
```

### 测试

项目当前为纯前端 SPA，测试方式：
1. 启动本地开发服务器
2. 在浏览器中手动验证各页面功能
3. 注意检查不同尺寸下的响应式表现（桌面 1280×800 / 平板 768px / 手机 480px）

## 目录约定

```
mayuan/
├── *.html          # 页面入口
├── *.css           # 样式文件（按模块划分）
├── *.js            # 逻辑脚本（按模块划分）
├── *.json          # 数据文件
└── .github/        # GitHub 配置
```

## 问题咨询

如有任何问题，请通过 GitHub Issues 提出。
