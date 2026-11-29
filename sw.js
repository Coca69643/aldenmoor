// ============================================================
//  Aldenmoor: A Caçada — Service Worker (offline)
//  Pré-cacheia o app shell. O jogo é 100% local, sem dependências
//  de rede, então funciona totalmente offline após o primeiro carregamento.
// ============================================================
const CACHE_NAME = 'aldenmoor-caçada-v1';

const ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/css/style.css',
  '/js/core.js',
  '/js/sprites.js',
  '/js/audio.js',
  '/js/input.js',
  '/js/entities.js',
  '/js/systems.js',
  '/js/relics.js',
  '/js/screens.js',
  '/js/game.js',
  '/icons/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(ASSETS.map((url) => cache.add(url).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // só atende requisições mesma-origem do jogo
  if (url.origin !== self.location.origin) return;

  // documentos: rede primeiro (atualizações), com fallback offline
  if (event.request.destination === 'document') {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put('/index.html', clone));
          return res;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  // assets: cache primeiro, rede em background
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((res) => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
        }
        return res;
      }).catch(() => cached);
    })
  );
});
