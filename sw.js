/* Dört Kese: beklemeden ve bağlantısız açılış. Uygulama telefonda saklanan dosyalardan açılır, ağı beklemez.
   Yeni sürüm arkada bütünüyle iner; tek dosyası bile gelmezse eskisi olduğu gibi kalır, iki sürümün dosyaları karışmaz.
   Herhangi bir dosya değişince CACHE'teki sayı ve app.js'teki kit.version birlikte artırılır. Harcama kayıtları burada tutulmaz. */
const CACHE = 'dort-kese-7';
const FILES = ['./', 'styles.css', 'theme.js', 'cats.js', 'logos.js', 'core.js', 'store.js', 'carry.js', 'art.js', 'charts.js', 'ui.js', 'money.js', 'plan.js', 'insight.js',
  'goals.js', 'flow.js', 'setup.js', 'aims.js', 'sheets.js', 'home.js', 'app.js', 'manifest.webmanifest', 'fonts/onest-latin.woff2', 'fonts/onest-latin-ext.woff2',
  'icons/logolar.webp', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];

/* Adresteki sürüm eki, yoldaki sunucuların elinde kalmış eski kopyayı değil yenisini getirir.
   Saklanan kopya "no-cache" taşır: yoksa tarayıcı, yeni sürüm inmişken bile belleğindeki eski dosyayı kullanabilir. */
async function bring(file) {
  const res = await fetch(`${file}?${CACHE}`, { cache: 'reload' });
  if (!res.ok) throw new Error(`${file} gelmedi (${res.status})`);
  return new Response(await res.blob(), { headers: { 'content-type': res.headers.get('content-type') || '', 'cache-control': 'no-cache' } });
}
self.addEventListener('install', (ev) => {
  ev.waitUntil(Promise.all(FILES.map(bring)).then(async (all) => {
    const c = await caches.open(CACHE);
    await Promise.all(FILES.map((f, i) => c.put(f, all[i])));
    await self.skipWaiting();
  }));
});
self.addEventListener('activate', (ev) => {
  ev.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('dort-kese-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (ev) => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  const key = ev.request.mode === 'navigate' ? './' : ev.request;
  ev.respondWith(caches.open(CACHE).then((c) => c.match(key, { ignoreSearch: true })).then((hit) => hit || fetch(ev.request)));
});
