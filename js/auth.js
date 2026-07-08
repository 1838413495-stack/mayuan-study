// ============================================
// 用户认证与权限控制模块
// 基于 localStorage 的安全用户系统
// 密码使用 SHA-256 + 随机盐值哈希存储
// ============================================

const Auth = (function () {
    const USERS_KEY = 'mayuan_users';
    const SESSION_KEY = 'mayuan_session';
    const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000; // 7 天

    // ---------- 工具函数 ----------

    // 生成随机盐值
    function generateSalt() {
        const arr = new Uint8Array(16);
        crypto.getRandomValues(arr);
        return Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
    }

    // SHA-256 哈希
    async function hashPassword(password, salt) {
        const encoder = new TextEncoder();
        const data = encoder.encode(salt + password);
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        return Array.from(new Uint8Array(hashBuffer))
            .map(b => b.toString(16).padStart(2, '0'))
            .join('');
    }

    // 生成唯一 ID
    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
    }

    // 读取所有用户
    function getAllUsers() {
        const raw = localStorage.getItem(USERS_KEY);
        return raw ? JSON.parse(raw) : [];
    }

    // 保存所有用户
    function saveAllUsers(users) {
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
    }

    // 读取会话
    function getSession() {
        const raw = localStorage.getItem(SESSION_KEY);
        if (!raw) return null;
        const session = JSON.parse(raw);
        // 检查是否过期
        if (Date.now() > session.expiry) {
            localStorage.removeItem(SESSION_KEY);
            return null;
        }
        return session;
    }

    // ---------- 核心方法 ----------

    // 注册
    async function register(username, email, password) {
        // 验证用户名
        if (!username || username.length < 3 || username.length > 20) {
            throw new Error('用户名长度应为 3-20 个字符');
        }
        if (!/^[a-zA-Z0-9_\u4e00-\u9fa5]+$/.test(username)) {
            throw new Error('用户名只能包含中英文、数字和下划线');
        }

        // 验证邮箱
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            throw new Error('请输入有效的邮箱地址');
        }

        // 验证密码
        if (!password || password.length < 6) {
            throw new Error('密码长度至少 6 个字符');
        }

        const users = getAllUsers();

        // 检查用户名是否已存在
        if (users.some(u => u.username === username)) {
            throw new Error('该用户名已被注册');
        }

        // 检查邮箱是否已存在
        if (users.some(u => u.email === email)) {
            throw new Error('该邮箱已被注册');
        }

        // 创建用户
        const salt = generateSalt();
        const passwordHash = await hashPassword(password, salt);
        const user = {
            id: generateId(),
            username,
            email,
            passwordHash,
            salt,
            createdAt: new Date().toISOString()
        };

        users.push(user);
        saveAllUsers(users);

        return { id: user.id, username: user.username, email: user.email };
    }

    // 登录
    async function login(username, password, rememberMe = true) {
        const users = getAllUsers();
        const user = users.find(u => u.username === username);

        if (!user) {
            throw new Error('用户名或密码错误');
        }

        const passwordHash = await hashPassword(password, user.salt);
        if (passwordHash !== user.passwordHash) {
            throw new Error('用户名或密码错误');
        }

        // 创建会话
        const session = {
            userId: user.id,
            username: user.username,
            email: user.email,
            expiry: Date.now() + (rememberMe ? SESSION_DURATION : 24 * 60 * 60 * 1000),
            createdAt: Date.now()
        };
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));

        return { id: user.id, username: user.username, email: user.email };
    }

    // 登出
    function logout() {
        localStorage.removeItem(SESSION_KEY);
    }

    // 获取当前登录用户
    function getCurrentUser() {
        const session = getSession();
        if (!session) return null;
        return {
            id: session.userId,
            username: session.username,
            email: session.email
        };
    }

    // 检查是否已登录
    function isLoggedIn() {
        return getSession() !== null;
    }

    // 密码找回（通过邮箱验证）
    async function resetPassword(email, newPassword) {
        if (!newPassword || newPassword.length < 6) {
            throw new Error('密码长度至少 6 个字符');
        }

        const users = getAllUsers();
        const userIndex = users.findIndex(u => u.email === email);

        if (userIndex === -1) {
            throw new Error('该邮箱未注册');
        }

        // 重新生成盐值和哈希
        const salt = generateSalt();
        const passwordHash = await hashPassword(newPassword, salt);
        users[userIndex].salt = salt;
        users[userIndex].passwordHash = passwordHash;
        saveAllUsers(users);

        return true;
    }

    // 检查邮箱是否存在（用于密码找回）
    function emailExists(email) {
        return getAllUsers().some(u => u.email === email);
    }

    // ---------- 路由守卫 ----------

    // 页面访问控制：未登录则跳转登录页
    function requireAuth() {
        if (!isLoggedIn()) {
            const currentPath = window.location.pathname.split('/').pop() || 'index.html';
            sessionStorage.setItem('redirect_after_login', currentPath);
            window.location.href = '../pages/login.html';
            return false;
        }
        return true;
    }

    // 登录后跳转回原页面
    function redirectAfterLogin() {
        const redirect = sessionStorage.getItem('redirect_after_login');
        if (redirect) {
            sessionStorage.removeItem('redirect_after_login');
            window.location.href = redirect;
        } else {
            window.location.href = '../pages/index.html';
        }
    }

    return {
        register,
        login,
        logout,
        getCurrentUser,
        isLoggedIn,
        resetPassword,
        emailExists,
        requireAuth,
        redirectAfterLogin,
        hashPassword // 暴露用于密码找回验证
    };
})();
