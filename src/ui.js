// UI helpers: thème clair/sombre, notifications toast et icônes SVG

const THEME_STORAGE_KEY = 'mameteo-theme';

const ICONS = {
    sun: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`,
    moon: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`,
    info: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4m0-4h.01"/></svg>`,
    warning: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4m0 4h.01"/></svg>`,
    error: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6m0-6 6 6"/></svg>`,
    success: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>`,
    close: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>`
};

// --- Toast notifications ---
function getToastContainer() {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.setAttribute('aria-live', 'polite');
        container.setAttribute('aria-atomic', 'true');
        document.body.appendChild(container);
    }
    return container;
}

function showToast(message, type = 'info', duration = 3800) {
    const container = getToastContainer();
    const toast = document.createElement('div');
    toast.className = `app-toast app-toast--${type}`;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

    const iconHtml = ICONS[type] || ICONS.info;
    toast.innerHTML = `
        <span class="app-toast__icon">${iconHtml}</span>
        <span class="app-toast__message"></span>
        <button type="button" class="app-toast__close" aria-label="Fermer">${ICONS.close}</button>
    `;
    toast.querySelector('.app-toast__message').textContent = message;

    const dismiss = () => {
        if (toast.classList.contains('is-leaving')) return;
        toast.classList.add('is-leaving');
        setTimeout(() => toast.remove(), 220);
    };

    toast.querySelector('.app-toast__close').addEventListener('click', dismiss);
    container.appendChild(toast);

    // Trigger enter animation
    requestAnimationFrame(() => toast.classList.add('is-visible'));

    if (duration > 0) {
        setTimeout(dismiss, duration);
    }

    return dismiss;
}

// --- Dark / Light theme management ---
const themeListeners = new Set();

function getThemePreference() {
    try {
        const stored = localStorage.getItem(THEME_STORAGE_KEY);
        if (stored === 'light' || stored === 'dark') return stored;
    } catch (_) {
        // localStorage unavailable
    }
    return 'auto';
}

function getPreferredTheme() {
    const pref = getThemePreference();
    if (pref === 'light' || pref === 'dark') return pref;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function syncThemeControls() {
    const pref = getThemePreference();
    document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
        const isSelected = btn.dataset.themeChoice === pref;
        btn.classList.toggle('is-active', isSelected);
        btn.setAttribute('aria-pressed', String(isSelected));
    });
}

function applyTheme(theme) {
    const resolved = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', resolved);

    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
        themeColorMeta.setAttribute('content', resolved === 'dark' ? '#0f172a' : '#2563eb');
    }

    syncThemeControls();

    themeListeners.forEach((cb) => {
        try {
            cb(resolved);
        } catch (err) {
            console.error('Theme listener error:', err);
        }
    });
}

function setThemePreference(pref) {
    const valid = pref === 'light' || pref === 'dark' ? pref : 'auto';
    try {
        if (valid === 'auto') {
            localStorage.removeItem(THEME_STORAGE_KEY);
        } else {
            localStorage.setItem(THEME_STORAGE_KEY, valid);
        }
    } catch (_) {
        // ignore
    }
    applyTheme(getPreferredTheme());
}

function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || getPreferredTheme();
    setThemePreference(current === 'dark' ? 'light' : 'dark');
}

function onThemeChange(callback) {
    themeListeners.add(callback);
    return () => themeListeners.delete(callback);
}

function initTheme() {
    applyTheme(getPreferredTheme());

    document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
        btn.addEventListener('click', () => setThemePreference(btn.dataset.themeChoice));
    });

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener('change', (event) => {
        if (getThemePreference() === 'auto') {
            applyTheme(event.matches ? 'dark' : 'light');
        }
    });
}

export { showToast, initTheme, toggleTheme, onThemeChange, applyTheme, getThemePreference, setThemePreference, syncThemeControls };
