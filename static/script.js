// VARIÁVEIS DE SESSÃO (Memória RAM apenas)
let sessionToken = null;
let sessionUser = null;
const API_URL = "";

// --- CONTROLE DE AUTENTICAÇÃO ---

async function handleRegister(e) {
    e.preventDefault();
    const name = document.getElementById('reg-name').value;
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;

    const res = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password })
    });

    const data = await res.json();
    if(res.ok) {
        alert("Conta criada! Por favor faça login.");
        showLogin();
    } else {
        alert(data.msg);
    }
}

async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    try {
        const res = await fetch(`${API_URL}/auth/login`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const data = await res.json();

        if (res.ok) {
            // SUCESSO: Salva na variável global, NÃO no localStorage
            sessionToken = data.token;
            sessionUser = data.user;

            navigate('dashboard');
        } else {
            alert(data.msg);
        }
    } catch (err) { alert('Erro de conexão com o servidor.'); }
}

async function handleDeleteAccount() {
    if(!confirm('Tem certeza? Isso apagará todas as suas tarefas.')) return;

    await fetch(`${API_URL}/auth/delete_account`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${sessionToken}` }
    });
    alert('Conta excluída.');
    logout();
}

function logout() {
    // Limpa as variáveis da memória
    sessionToken = null;
    sessionUser = null;
    navigate('login');
}

// --- CRUD DE TAREFAS ---

async function fetchTasks() {
    if (!sessionToken) return;

    const res = await fetch(`${API_URL}/api/tasks`, {
        headers: { 'Authorization': `Bearer ${sessionToken}` }
    });

    if(res.status === 401) { logout(); return; } // Token inválido

    const tasks = await res.json();
    renderTasks(tasks);
}

async function addTask(e) {
    e.preventDefault();
    if(!sessionToken) return;

    const title = document.getElementById('task-title').value;
    const date = document.getElementById('task-date').value;

    const res = await fetch(`${API_URL}/api/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${sessionToken}` },
        body: JSON.stringify({ title, date })
    });

    if(res.ok) {
        document.getElementById('task-title').value = '';
        fetchTasks();
    }
}

async function deleteTask(id) {
    if(!sessionToken) return;
    await fetch(`${API_URL}/api/tasks/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${sessionToken}` }
    });
    fetchTasks();
}

// --- UI / RENDERIZAÇÃO ---

function renderTasks(tasks) {
    const list = document.getElementById('task-list');
    list.innerHTML = '';

    // Ordenar datas
    tasks.sort((a,b) => new Date(a.date) - new Date(b.date));

    if(tasks.length === 0) list.innerHTML = '<p class="text-center" style="color:#666">Nenhuma tarefa pendente.</p>';

    tasks.forEach(t => {
        const dateBR = t.date.split('-').reverse().join('/');
        const div = document.createElement('div');
        div.className = 'task-item';
        div.innerHTML = `
            <div>
                <strong>${t.title}</strong>
                <br><small style="color:#aaa">Entrega: ${dateBR}</small>
            </div>
            <button onclick="deleteTask(${t.id})" class="del-btn">✕</button>
        `;
        list.appendChild(div);
    });
}

function updateProfileUI() {
    if(sessionUser) {
        document.querySelector('.user-greeting').innerText = `Olá, ${sessionUser.name}`;
        document.getElementById('profile-name').innerText = sessionUser.name;
        document.getElementById('profile-email').innerText = sessionUser.email;
    }
}

// --- ROTEAMENTO SPA ---

function navigate(screenId) {
    // Segurança: Bloqueia acesso se não tiver token
    if (screenId !== 'login' && screenId !== 'register' && !sessionToken) {
        screenId = 'login';
    }

    // Esconder todas as telas
    const pages = ['login-page', 'register-page', 'dashboard-page', 'profile-page', 'settings-page'];
    pages.forEach(id => document.getElementById(id).classList.add('hidden'));

    // Navegação e Headers
    const navbar = document.getElementById('navbar');

    if(screenId === 'login' || screenId === 'register') {
        navbar.classList.add('hidden');
    } else {
        navbar.classList.remove('hidden');
        updateProfileUI(); // Atualiza dados visuais
        if(screenId === 'dashboard') fetchTasks(); // Carrega dados

        // Atualizar menu ativo
        document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
        const btnMap = {'dashboard':'btn-dash', 'profile':'btn-prof', 'settings':'btn-conf'};
        if(btnMap[screenId]) document.getElementById(btnMap[screenId]).classList.add('active');
    }

    // Mostrar tela alvo
    document.getElementById(screenId + '-page').classList.remove('hidden');
}

function showLogin() { navigate('login'); }
function showRegister() { navigate('register'); }

// Inicialização: Tenta navegar para Dashboard.
// Como sessionToken começa null, será redirecionado para Login automaticamente.
window.onload = function() {
    navigate('dashboard');
};