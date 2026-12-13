/**
 * 네모 물류 서비스 워커
 * 앱 화면을 기기에 저장해 두어 전파가 약한 현장에서도 바로 열리게 한다.
 *  - 화면(index.html): 최신본 우선. 3초 안에 응답이 없거나 오프라인이면 저장본을 쓰고, 최신본은 받는 대로 저장
 *  - 아이콘·매니페스트: 저장본 우선
 *  - 다른 주소(지도·OCR 등)는 관여하지 않음
 * 거래처·주문 데이터는 여기서 다루지 않는다 (localStorage · IndexedDB).
 */
const CACHE = 'nemo-app-v1';
const SHELL = ['./', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];
const PAGE = './';

self.addEventListener('install', (ev) => {
  ev.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') ev.respondWith(page(req));
  else ev.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});

async function page(req) {
  const cache = await caches.open(CACHE);
  const net = fetch(req).then((res) => {
    if (res.ok) cache.put(PAGE, res.clone());
    return res;
  });
  const quick = await Promise.race([net.catch(() => null), new Promise((r) => setTimeout(r, 3000))]);
  if (quick) return quick;
  return (await cache.match(PAGE)) || net;
}
