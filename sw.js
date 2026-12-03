/* Песочница: работа как приложение на телефоне. Сначала сеть (чтобы сразу видеть обновления), без сети – сохранённая копия. Данные API не кэшируем. */
const CACHE = "sandbox-v65";
const SHELL = ["./", "index.html", "css/app.css?v=58", "js/icons.js?v=1", "js/en.js?v=58", "js/el.js?v=58", "js/core.js?v=58", "js/pages.js?v=58", "js/cabinet.js?v=58", "js/site.js?v=58", "js/admin.js?v=58", "icons/favicon.svg", "icons/icon-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.searchParams.has("check")) return;  // проверка версии – мимо кэша
  // саму страницу всегда сверяем с сервером (GitHub Pages разрешает кэш на 10 минут) – обновления видны сразу
  const req = e.request.mode === "navigate" ? fetch(e.request.url, {cache: "no-cache", credentials: "same-origin"}) : fetch(e.request);
  e.respondWith(req.then(r => { const copy = r.clone(); if (r.ok) caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match("index.html"))));
});
