// Service Worker — 웹앱으로 설치했을 때 오프라인에서도 열리게 한다 (HTTPS 또는 localhost에서만 동작, Artifact 게시본에는 없음).
// - 설치 시: index.html과 그 안의 <script src> 전부, manifest·아이콘을 미리 저장 (목록을 따로 관리하지 않도록 index.html에서 읽음)
// - 앱 코드·데이터(같은 출처): 네트워크 우선 → 실패하거나 오류 응답(404 등)이면 저장본. 온라인이면 항상 최신이 반영된다
// - 그림(장면 삽화·카드 뒷면·칸 표식·아이콘)과 글꼴: 저장본 우선, 없으면 받아서 저장 (본 카드의 그림부터 쌓임)
// - Range 요청(낭독 음성 조각)은 건드리지 않는다: 206 응답은 저장할 수 없고, 음성은 voice.js가 IndexedDB로 따로 관리
const VERSION = 'v1';
const SHELL = `eh-shell-${VERSION}`;
const ASSETS = `eh-assets-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    const res = await fetch('index.html', { cache: 'no-cache' });
    const html = await res.clone().text();
    const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
    await cache.put('index.html', res);
    await cache.addAll(['./', 'manifest.webmanifest', 'assets/icons/icon-192.png', 'assets/icons/icon.svg', ...scripts]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (![SHELL, ASSETS].includes(key)) await caches.delete(key);
    await self.clients.claim();
  })());
});

const isAsset = (url) =>
  url.origin === self.location.origin ? /\/assets\/(encounter-art|card-backs|space-icons|icons)\//.test(url.pathname)
    : /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (isAsset(url)) event.respondWith(cacheFirst(req));
  else if (url.origin === self.location.origin && !url.pathname.includes('/assets/voice/')) event.respondWith(networkFirst(req));
});

async function cacheFirst(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') (await caches.open(ASSETS)).put(req, res.clone());
  return res;
}

// 네트워크가 끊겼을 때뿐 아니라 오류 응답(404 등 — 예: 사이트가 내려감)일 때도 저장본이 있으면 저장본을 쓴다
async function networkFirst(req) {
  const cached = async () => await caches.match(req, { ignoreSearch: true }) ?? (req.mode === 'navigate' ? await caches.match('index.html') : null);
  try {
    const res = await fetch(req);
    if (res.ok) { (await caches.open(SHELL)).put(req, res.clone()); return res; }
    return (await cached()) ?? res;
  } catch (err) {
    const hit = await cached();
    if (hit) return hit;
    throw err;
  }
}
