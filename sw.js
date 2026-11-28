// Service worker: cache-first con precache de todos los recursos del juego.
// Sube CACHE_VERSION cada vez que cambies archivos para que se actualice.
const CACHE_VERSION = 'v1';
const CACHE = 'solitario-' + CACHE_VERSION;
const PRECACHE = ['./',
  'assets/cards/card_back.png',
  'assets/cards/card_clubs_02.png',
  'assets/cards/card_clubs_03.png',
  'assets/cards/card_clubs_04.png',
  'assets/cards/card_clubs_05.png',
  'assets/cards/card_clubs_06.png',
  'assets/cards/card_clubs_07.png',
  'assets/cards/card_clubs_08.png',
  'assets/cards/card_clubs_09.png',
  'assets/cards/card_clubs_10.png',
  'assets/cards/card_clubs_A.png',
  'assets/cards/card_clubs_J.png',
  'assets/cards/card_clubs_K.png',
  'assets/cards/card_clubs_Q.png',
  'assets/cards/card_diamonds_02.png',
  'assets/cards/card_diamonds_03.png',
  'assets/cards/card_diamonds_04.png',
  'assets/cards/card_diamonds_05.png',
  'assets/cards/card_diamonds_06.png',
  'assets/cards/card_diamonds_07.png',
  'assets/cards/card_diamonds_08.png',
  'assets/cards/card_diamonds_09.png',
  'assets/cards/card_diamonds_10.png',
  'assets/cards/card_diamonds_A.png',
  'assets/cards/card_diamonds_J.png',
  'assets/cards/card_diamonds_K.png',
  'assets/cards/card_diamonds_Q.png',
  'assets/cards/card_empty.png',
  'assets/cards/card_hearts_02.png',
  'assets/cards/card_hearts_03.png',
  'assets/cards/card_hearts_04.png',
  'assets/cards/card_hearts_05.png',
  'assets/cards/card_hearts_06.png',
  'assets/cards/card_hearts_07.png',
  'assets/cards/card_hearts_08.png',
  'assets/cards/card_hearts_09.png',
  'assets/cards/card_hearts_10.png',
  'assets/cards/card_hearts_A.png',
  'assets/cards/card_hearts_J.png',
  'assets/cards/card_hearts_K.png',
  'assets/cards/card_hearts_Q.png',
  'assets/cards/card_joker_black.png',
  'assets/cards/card_joker_red.png',
  'assets/cards/card_spades_02.png',
  'assets/cards/card_spades_03.png',
  'assets/cards/card_spades_04.png',
  'assets/cards/card_spades_05.png',
  'assets/cards/card_spades_06.png',
  'assets/cards/card_spades_07.png',
  'assets/cards/card_spades_08.png',
  'assets/cards/card_spades_09.png',
  'assets/cards/card_spades_10.png',
  'assets/cards/card_spades_A.png',
  'assets/cards/card_spades_J.png',
  'assets/cards/card_spades_K.png',
  'assets/cards/card_spades_Q.png',
  'assets/favicon-32.png',
  'assets/favicon.png',
  'assets/fonts/PressStart2P.ttf',
  'assets/fonts/VT323.ttf',
  'assets/icons/apple-touch-icon.png',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/logo/24x.png',
  'assets/logo/32x.png',
  'assets/logo/64x.png',
  'assets/suits/card_clubs_suit.png',
  'assets/suits/card_diamonds_suit.png',
  'assets/suits/card_hearts_suit.png',
  'assets/suits/card_spades_suit.png',
  'css/style.css',
  'index.html',
  'js/app.js',
  'js/assets.js',
  'js/audio.js',
  'js/fx.js',
  'js/game.js',
  'js/ui.js',
  'manifest.webmanifest'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('solitario-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    })).catch(() => req.mode === 'navigate' ? caches.match('./index.html') : Response.error())
  );
});
