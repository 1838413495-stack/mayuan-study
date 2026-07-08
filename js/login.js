// 登录/注册/找回密码页面逻辑
// 使用 auth.js 的 Auth 模块进行身份验证

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
    // 已登录则直接跳转主页
    if (Auth.isLoggedIn()) {
        window.location.href = '../pages/index.html';
        return;
    }

    initTabs();
    initForms();
});

// 初始化标签切换
function initTabs() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    const forms = {
        login: document.getElementById('loginForm'),
        register: document.getElementById('registerForm'),
        forgot: document.getElementById('forgotForm')
    };

    tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;

            // 更新按钮状态
            tabButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            // 切换表单
            Object.values(forms).forEach(f => f.classList.remove('active'));
            forms[tab].classList.add('active');
        });
    });
}

// 初始化表单提交
function initForms() {
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    document.getElementById('registerForm').addEventListener('submit', handleRegister);
    document.getElementById('forgotForm').addEventListener('submit', handleForgotPassword);
}

// 处理登录
async function handleLogin(e) {
    e.preventDefault();

    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
    const rememberMe = document.getElementById('rememberMe').checked;

    if (!username || !password) {
        showMessage('请输入用户名和密码', 'error');
        return;
    }

    const submitBtn = e.target.querySelector('.submit-btn');
    submitBtn.disabled = true;
    submitBtn.textContent = '登录中...';

    try {
        await Auth.login(username, password, rememberMe);
        showMessage('登录成功！正在跳转...', 'success');
        setTimeout(() => Auth.redirectAfterLogin(), 800);
    } catch (error) {
        showMessage(error.message || '登录失败，请检查用户名和密码', 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = '登录';
    }
}

// 处理注册
async function handleRegister(e) {
    e.preventDefault();

    const username = document.getElementById('regUsername').value.trim();
    const email = document.getElementById('regEmail').value.trim();
    const password = document.getElementById('regPassword').value;
    const confirmPassword = document.getElementById('regConfirmPassword').value;

    if (password !== confirmPassword) {
        showMessage('两次输入的密码不一致', 'error');
        return;
    }

    const submitBtn = e.target.querySelector('.submit-btn');
    submitBtn.disabled = true;
    submitBtn.textContent = '注册中...';

    try {
        await Auth.register(username, email, password);
        showMessage('注册成功！请登录', 'success');

        // 切换到登录表单并填充用户名
        setTimeout(() => {
            document.querySelector('.tab-btn[data-tab="login"]').click();
            document.getElementById('loginUsername').value = username;
            document.getElementById('loginPassword').value = '';
            submitBtn.disabled = false;
            submitBtn.textContent = '注册';
        }, 1200);
    } catch (error) {
        showMessage(error.message || '注册失败', 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = '注册';
    }
}

// 处理找回密码
async function handleForgotPassword(e) {
    e.preventDefault();

    const email = document.getElementById('forgotEmail').value.trim();
    const newPassword = document.getElementById('forgotPassword').value;
    const confirmPassword = document.getElementById('forgotConfirmPassword').value;

    if (!Auth.emailExists(email)) {
        showMessage('该邮箱未注册', 'error');
        return;
    }

    if (newPassword !== confirmPassword) {
        showMessage('两次输入的密码不一致', 'error');
        return;
    }

    const submitBtn = e.target.querySelector('.submit-btn');
    submitBtn.disabled = true;
    submitBtn.textContent = '重置中...';

    try {
        await Auth.resetPassword(email, newPassword);
        showMessage('密码重置成功！请使用新密码登录', 'success');

        // 切换到登录表单
        setTimeout(() => {
            document.querySelector('.tab-btn[data-tab="login"]').click();
            document.getElementById('loginUsername').value = '';
            document.getElementById('loginPassword').value = '';
            submitBtn.disabled = false;
            submitBtn.textContent = '重置密码';
        }, 1200);
    } catch (error) {
        showMessage(error.message || '密码重置失败', 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = '重置密码';
    }
}

// 显示消息提示
function showMessage(text, type = 'info') {
    const toast = document.getElementById('messageToast');
    toast.textContent = text;
    toast.className = 'message-toast show ' + type;

    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}
