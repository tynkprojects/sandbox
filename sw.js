/* Песочница: работа как приложение на телефоне. Сначала сеть (чтобы сразу видеть обновления), без сети — сохранённая копия. Данные API не кэшируем. */
const CACHE = "sandbox-v7";
const SHELL = ["./", "index.html", "css/app.css?v=7", "js/en.js?v=7", "js/core.js?v=7", "js/pages.js?v=7", "js/cabinet.js?v=7", "js/admin.js?v=7", "icons/favicon.svg", "icons/icon-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); if (r.ok) caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match("index.html"))));
});
