import './style.css';

const API_BASE = 'http://localhost:3001/api';

interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  auth_date: number;
}

// Expose the Telegram callback globally
declare global {
  interface Window {
    onTelegramAuth: (user: TelegramUser) => void;
  }
}

// ── App State ──────────────────────────────────────────
let currentUser: TelegramUser | null = null;

// ── API Calls ──────────────────────────────────────────
async function authenticateWithTelegram(userData: TelegramUser): Promise<TelegramUser | null> {
  try {
    const res = await fetch(`${API_BASE}/auth/telegram`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(userData),
    });
    const data = await res.json();
    if (data.success) return data.user;
    console.error('Auth failed:', data.error);
    return null;
  } catch (err) {
    console.error('Auth request failed:', err);
    return null;
  }
}

async function fetchCurrentUser(): Promise<TelegramUser | null> {
  try {
    const res = await fetch(`${API_BASE}/auth/me`, { credentials: 'include' });
    if (!res.ok) return null;
    const data = await res.json();
    return data.user;
  } catch {
    return null;
  }
}

async function logout(): Promise<void> {
  await fetch(`${API_BASE}/auth/logout`, {
    method: 'POST',
    credentials: 'include',
  });
  currentUser = null;
  render();
}

// ── Rendering ──────────────────────────────────────────
function renderLogin(): string {
  return `
    <div class="container fade-in">
      <div class="card login-card">
        <div class="card-glow"></div>
        <div class="logo-section">
          <div class="telegram-icon">
            <svg viewBox="0 0 48 48" width="56" height="56">
              <defs>
                <linearGradient id="tg-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" style="stop-color:#2AABEE" />
                  <stop offset="100%" style="stop-color:#229ED9" />
                </linearGradient>
              </defs>
              <circle cx="24" cy="24" r="24" fill="url(#tg-gradient)" />
              <path d="M10.9 23.7c6.1-2.7 10.2-4.4 12.3-5.3 5.8-2.4 7.1-2.8 7.9-2.9.2 0 .5.1.7.2.2.2.2.4.2.6 0 .2 0 .5-.1 1.1-.5 5-2.4 17.1-3.4 22.7-.4 2.4-1.2 3.2-2 3.3-1.7.2-3-1.1-4.7-2.2-2.6-1.7-4-2.7-6.5-4.3-2.9-1.9-.9-2.9.7-4.6.4-.4 7.5-6.9 7.6-7.5 0-.1 0-.3-.1-.4-.1-.1-.3-.1-.5 0-.2.1-3.8 2.4-10.8 7.1-1 .7-2 1.1-2.8 1-.9 0-2.7-.5-4-1-1.6-.5-2.9-.8-2.8-1.7 0-.5.7-.9 2-1.4z" fill="white"/>
            </svg>
          </div>
          <h1 class="app-title">Telegram Login</h1>
          <p class="app-subtitle">Sign in with your Telegram account to continue</p>
        </div>
        <div class="divider">
          <span>authenticate</span>
        </div>
        <div id="telegram-widget-container" class="widget-container">
          <div class="widget-loading">
            <div class="spinner"></div>
            <span>Loading Telegram Widget...</span>
          </div>
        </div>
        <p class="security-note">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
          </svg>
          Secured with end-to-end verification
        </p>
      </div>
    </div>
  `;
}

function renderDashboard(user: TelegramUser): string {
  const displayName = user.username ? `@${user.username}` : user.first_name;
  const fullName = [user.first_name, user.last_name].filter(Boolean).join(' ');
  const avatarLetter = user.first_name.charAt(0).toUpperCase();

  return `
    <div class="container fade-in">
      <div class="card dashboard-card">
        <div class="card-glow"></div>
        <div class="success-badge">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
          Authenticated
        </div>
        <div class="profile-section">
          ${user.photo_url
      ? `<img src="${user.photo_url}" alt="${fullName}" class="avatar" />`
      : `<div class="avatar avatar-placeholder">${avatarLetter}</div>`
    }
          <h1 class="username">${displayName}</h1>
          <p class="full-name">${fullName}</p>
        </div>
        <div class="info-grid">
          <div class="info-item">
            <span class="info-label">User ID</span>
            <span class="info-value">${user.id}</span>
          </div>
          <div class="info-item">
            <span class="info-label">Username</span>
            <span class="info-value">${user.username || 'Not set'}</span>
          </div>
          <div class="info-item">
            <span class="info-label">Session</span>
            <span class="info-value session-active">
              <span class="pulse-dot"></span>
              Active
            </span>
          </div>
          <div class="info-item">
            <span class="info-label">Auth Date</span>
            <span class="info-value">${new Date(user.auth_date * 1000).toLocaleDateString()}</span>
          </div>
        </div>
        <button id="logout-btn" class="btn-logout">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
          </svg>
          Sign Out
        </button>
      </div>
    </div>
  `;
}

function loadTelegramWidget(): void {
  const container = document.getElementById('telegram-widget-container');
  if (!container) return;

  // Read bot username from the rendered page or use env
  const botUsername = (window as any).__TELEGRAM_BOT_USERNAME__ || 'tryoauthbot';

  const script = document.createElement('script');
  script.src = 'https://telegram.org/js/telegram-widget.js?22';
  script.setAttribute('data-telegram-login', botUsername);
  script.setAttribute('data-size', 'large');
  script.setAttribute('data-radius', '8');
  script.setAttribute('data-onauth', 'onTelegramAuth(user)');
  script.setAttribute('data-request-access', 'write');
  script.async = true;

  container.innerHTML = '';
  container.appendChild(script);
}

function render(): void {
  const app = document.querySelector<HTMLDivElement>('#app')!;

  if (currentUser) {
    app.innerHTML = renderDashboard(currentUser);
    document.getElementById('logout-btn')?.addEventListener('click', logout);
  } else {
    app.innerHTML = renderLogin();
    // Load the Telegram widget after DOM update
    requestAnimationFrame(() => loadTelegramWidget());
  }
}

// ── Telegram Auth Callback ─────────────────────────────
window.onTelegramAuth = async (user: TelegramUser) => {
  const widget = document.getElementById('telegram-widget-container');
  if (widget) {
    widget.innerHTML = `
      <div class="widget-loading">
        <div class="spinner"></div>
        <span>Authenticating...</span>
      </div>
    `;
  }

  const authedUser = await authenticateWithTelegram(user);
  if (authedUser) {
    currentUser = authedUser;
    render();
  } else {
    if (widget) {
      widget.innerHTML = `<p class="error-text">Authentication failed. Please try again.</p>`;
    }
    setTimeout(() => render(), 2000);
  }
};

// ── Init ───────────────────────────────────────────────
async function init(): Promise<void> {
  // Check for existing session
  currentUser = await fetchCurrentUser();
  render();
}

init();
