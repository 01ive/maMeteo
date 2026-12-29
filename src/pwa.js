// Gestion PWA : Service Worker, installation et statut hors-ligne

let deferredInstallPrompt = null;

function isStandaloneMode() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function createBanner(id, className, html) {
    let el = document.getElementById(id);
    if (!el) {
        el = document.createElement('div');
        el.id = id;
        el.className = `pwa-banner ${className}`;
        el.setAttribute('role', 'status');
        el.hidden = true;
        el.innerHTML = html;
        document.body.appendChild(el);
    }
    return el;
}

function setupOfflineIndicator() {
    const offlineBanner = createBanner(
        'pwa-offline-banner',
        'pwa-banner--offline',
        '<span class="pwa-banner__icon"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 2 22 22"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M2 8.82a15 15 0 0 1 4.17-2.65"/><path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76"/><path d="M16.85 11.25a10 10 0 0 1 2.22 1.68"/><path d="M5 13a10 10 0 0 1 5.24-2.76"/><line x1="12" x2="12.01" y1="20" y2="20"/></svg></span><span>Hors-ligne — données en cache</span>'
    );

    function syncOnlineState() {
        offlineBanner.hidden = navigator.onLine;
    }

    window.addEventListener('online', syncOnlineState);
    window.addEventListener('offline', syncOnlineState);
    syncOnlineState();
}

function setupInstallPrompt() {
    const installBtn = document.getElementById('install-pwa-btn');
    if (!installBtn || isStandaloneMode()) return;

    window.addEventListener('beforeinstallprompt', (event) => {
        event.preventDefault();
        deferredInstallPrompt = event;
        installBtn.hidden = false;
    });

    installBtn.addEventListener('click', async () => {
        if (!deferredInstallPrompt) return;
        installBtn.disabled = true;
        try {
            await deferredInstallPrompt.prompt();
            const choice = await deferredInstallPrompt.userChoice;
            if (choice.outcome === 'accepted') {
                installBtn.hidden = true;
            }
        } finally {
            deferredInstallPrompt = null;
            installBtn.disabled = false;
        }
    });

    window.addEventListener('appinstalled', () => {
        deferredInstallPrompt = null;
        installBtn.hidden = true;
    });
}

function showUpdateBanner(waitingWorker) {
    const updateBanner = createBanner(
        'pwa-update-banner',
        'pwa-banner--update',
        '<span>Nouvelle version disponible</span>' +
        '<button type="button" class="pwa-banner__action" id="pwa-update-btn">Actualiser</button>' +
        '<button type="button" class="pwa-banner__close" id="pwa-update-close" aria-label="Fermer"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>'
    );

    updateBanner.hidden = false;

    const refreshBtn = document.getElementById('pwa-update-btn');
    const closeBtn = document.getElementById('pwa-update-close');

    refreshBtn.onclick = () => {
        waitingWorker.postMessage({ type: 'SKIP_WAITING' });
        updateBanner.hidden = true;
    };

    closeBtn.onclick = () => {
        updateBanner.hidden = true;
    };
}

function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;

    const isSecureContext = window.isSecureContext || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!isSecureContext) return;

    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
    });

    window.addEventListener('load', async () => {
        try {
            const registration = await navigator.serviceWorker.register('./sw.js', { scope: './' });

            if (registration.waiting) {
                showUpdateBanner(registration.waiting);
            }

            registration.addEventListener('updatefound', () => {
                const installing = registration.installing;
                if (!installing) return;

                installing.addEventListener('statechange', () => {
                    if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                        showUpdateBanner(installing);
                    }
                });
            });
        } catch (error) {
            console.error("Erreur lors de l'enregistrement du Service Worker :", error);
        }
    });
}

setupOfflineIndicator();
setupInstallPrompt();
registerServiceWorker();
