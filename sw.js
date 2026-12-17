// Modo offline: tenta a rede primeiro (para nao servir versao velha) e cai no cache sem conexao.
const CACHE = 'minigames-v1';
const FILES = [
  './',
  'index.html',
  'manifest.json',
  'privacidade.html',
  'css/style.css',
  'js/app.js',
  'js/engine.js',
  'js/storage.js',
  'js/i18n.js',
  'js/sounds.js',
  'js/games/2048.js',
  'js/games/memory.js',
  'js/games/snake.js',
  'js/games/sudoku.js',
  'js/games/ttt.js',
  'locales/pt.json',
  'locales/en.json',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  // o dominio pode hospedar outros apps: so apaga caches antigos deste.
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('minigames-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res.ok) await cache.put(req, res.clone());
      return res;
    } catch (err) {
      // ignoreSearch cobre os "?v=N" usados para furar o cache do navegador.
      const hit = (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true }));
      if (hit) return hit;
      throw err;
    }
  })());
});
