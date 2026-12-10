const VERSION = 'bk-php-v3';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest',
  'assets/css/base.css', 'assets/css/layout.css', 'assets/css/components.css', 'assets/css/pages.css', 'assets/css/responsive.css',
  'assets/js/theme-init.js', 'assets/js/main.js',
  'assets/js/core/api.js', 'assets/js/core/router.js', 'assets/js/core/theme.js', 'assets/js/core/pwa.js',
  'assets/js/lib/ui.js', 'assets/js/lib/icons.js',
  'assets/js/components/common.js', 'assets/js/components/shell.js', 'assets/js/components/post-card.js',
  'assets/js/components/user-row.js', 'assets/js/components/composer.js',
  'assets/js/views/auth.js', 'assets/js/views/home.js', 'assets/js/views/explore.js', 'assets/js/views/notifications.js',
  'assets/js/views/bookmarks.js', 'assets/js/views/profile.js', 'assets/js/views/post.js', 'assets/js/views/settings.js', 'assets/js/views/admin.js',
  'assets/js/actions/actions.js', 'assets/js/actions/events.js',
  'assets/images/logo.svg', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== VERSION + '-fonts').map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com') {
    e.respondWith(caches.open(VERSION + '-fonts').then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin !== location.origin || url.pathname.includes('/api/')) return;

  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone();
      caches.open(VERSION).then(c => c.put('index.html', copy));
      return res;
    }).catch(() => caches.match('index.html')));
    return;
  }

  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req)));
});
