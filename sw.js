const CACHE_NAME = 'nomartemz-v2';
const urlsToCache = [
    '/',
    '/index.html',
    '/dashboard.html',
    '/login.html',
    '/CSS/dashboard.css',
    '/Assets/images/logo.png',
    '/Assets/images/Mozambique.png',
    '/Assets/images/icon-72x72.png',
    '/Assets/images/icon-192x192.png',
    '/Assets/images/icon-512x512.png'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(urlsToCache))
            .catch(err => console.error('Erro ao cachear:', err))
    );
    self.skipWaiting();
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cache => {
                    if (cache !== CACHE_NAME) {
                        return caches.delete(cache);
                    }
                })
            );
        }).then(() => self.clients.claim())
    );
});

// JS/HTML críticos: rede primeiro (evita main.js/firebase-config antigos)
self.addEventListener('fetch', event => {
    const url = event.request.url;
    const isCode = /\.(js|css)(\?|$)/i.test(url) || url.indexOf('/js/') !== -1;
    if (isCode || event.request.mode === 'navigate') {
        event.respondWith(
            fetch(event.request)
                .then(resp => {
                    return resp;
                })
                .catch(() => caches.match(event.request).then(r => r || new Response('Offline', { status: 503 })))
        );
        return;
    }
    event.respondWith(
        caches.match(event.request)
            .then(response => response || fetch(event.request))
            .catch(() => new Response('⚠️ Você está offline. Conecte-se para acessar o conteúdo.'))
    );
});
