// 買い物リストのオフライン対応
// つながるときは毎回最新を取りに行き、そのたびにiPhoneの中の控えを新しくする。
// 電波がない、または3秒待っても返事がないときだけ、控えのページを出す。
const CACHE = 'kaimono-v1';
const FILES = ['./', './index.html', './manifest.json', './apple-touch-icon.png', './icon-512.png'];
const WAIT_MS = 3000;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  // 最新を取りに行く（保存してある控えより新しい版がないか、毎回サーバーに確かめる）
  const net = fetch(req.url, { cache: 'no-cache' }).then(res => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
    }
    return res;
  });
  // 控えを出したあとも、取りに行った最新で控えを新しくしておく
  e.waitUntil(net.then(() => {}, () => {}));

  const fromCache = () =>
    caches.match(req, { ignoreSearch: true })
      .then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined));

  e.respondWith(new Promise(resolve => {
    let done = false;
    const finish = r => { if (!done && r) { done = true; clearTimeout(timer); resolve(r); } };
    // 3秒待っても返事がなければ控えを出す（控えがなければ、そのまま最新を待つ）
    const timer = setTimeout(() => { fromCache().then(finish); }, WAIT_MS);
    net.then(finish, () => fromCache().then(r => finish(r || Response.error())));
  }));
});
