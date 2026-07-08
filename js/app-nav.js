// 共享导航栏组件
// 在所有认证页面中渲染顶部导航和用户菜单

function renderAppNav(activePage = '') {
    const user = Auth.getCurrentUser();
    if (!user) return '';

    const initial = user.username.charAt(0).toUpperCase();

    return `
    <nav class="app-nav">
        <a href="../pages/index.html" class="app-nav-brand">马原</a>
        <div class="app-nav-links">
            <a href="../pages/index.html" class="app-nav-link ${activePage === 'home' ? 'active' : ''}">首页</a>
            <a href="../pages/wrong-questions.html" class="app-nav-link ${activePage === 'wrong' ? 'active' : ''}">错题本</a>
            <a href="../pages/analysis.html" class="app-nav-link ${activePage === 'analysis' ? 'active' : ''}">学习分析</a>
        </div>
        <div class="user-menu">
            <span class="user-name">${user.username}</span>
            <div class="user-avatar" title="${user.username}">${initial}</div>
            <button class="logout-btn" onclick="handleLogout()">退出</button>
        </div>
    </nav>`;
}

function handleLogout() {
    if (confirm('确定要退出登录吗？')) {
        Auth.logout();
        window.location.href = '../pages/login.html';
    }
}

function showToast(text, type = 'info') {
    // 移除已有的 toast
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'toast ' + type;
    toast.textContent = text;
    document.body.appendChild(toast);

    // 触发显示动画
    requestAnimationFrame(() => toast.classList.add('show'));

    // 3 秒后移除
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}
