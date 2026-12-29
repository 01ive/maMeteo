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
        '<span>📡 Hors-ligne — données en cache</span>'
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
        '<button type="button" class="pwa-banner__close" id="pwa-update-close" aria-label="Fermer">✕</button>'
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
