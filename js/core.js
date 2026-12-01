/* Песочница: общие помощники — запросы к API, маршруты по #, шапка, окно поддержки. */
"use strict";
const API = location.hostname === "sandbox.tynkstudio.dev" ? "https://sandbox-api.tynkstudio.dev" : `http://127.0.0.1:8097`;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, ch => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[ch]));
const S = {meta: null};

async function api(path, body, method) {
  const opt = {method: method || (body === undefined ? "GET" : "POST"), credentials: "include", headers: {"X-Sandbox": "1"}};
  if (body instanceof Blob) { opt.body = body; opt.headers["Content-Type"] = body.type || "application/octet-stream"; }
  else if (body !== undefined) { opt.body = JSON.stringify(body); opt.headers["Content-Type"] = "application/json"; }
  let r;
  try { r = await fetch(API + path, opt); }
  catch { throw new Error("Нет связи с сервером. Проверьте интернет и попробуйте ещё раз"); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d.error || `Ошибка ${r.status}`); e.status = r.status; throw e; }
  return d;
}
const put = (p, b) => api(p, b, "PUT");
const del = p => api(p, undefined, "DELETE");

function toast(text) {
  const t = document.createElement("div"); t.className = "toast"; t.textContent = text; document.body.append(t);
  setTimeout(() => t.remove(), 2600);
}
function say(el, text, ok) { if (el) { el.textContent = text || ""; el.classList.toggle("ok", !!ok); } }
async function busy(btn, fn) { btn.disabled = true; try { return await fn(); } finally { btn.disabled = false; } }
async function copy(text, input) {
  try { await navigator.clipboard.writeText(text); toast("Скопировано"); }
  catch { if (input) { input.focus(); input.select(); } toast("Выделено — скопируйте сочетанием ⌘C / Ctrl+C"); }
}
const fileUrl = p => p ? API + p : "";
const initials = n => esc((String(n || "?").trim()[0] || "?").toUpperCase());
const logoHtml = (b, cls = "") => b.logo ? `<img class="logo ${cls}" src="${esc(fileUrl(b.logo))}" alt="">`
  : `<span class="logo ${cls}" style="background:${esc(b.color || "#0F6E64")}" aria-hidden="true">${initials(b.name || b.biz)}</span>`;
const fmtDate = ts => new Date(ts * 1000).toLocaleString("ru-RU", {day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"});
const fmtDay = iso => iso ? new Date(iso + "T12:00:00").toLocaleDateString("ru-RU", {day: "numeric", month: "long"}) : "";
const telHref = t => "tel:" + String(t).replace(/[^\d+]/g, "");
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };

/* маршруты: #/, #/offers, #/b/slug, #/login, #/join[/КОД], #/reset/ТОКЕН, #/cabinet[/вкладка], #/admin[/вкладка] */
const ROUTES = {};
async function render() {
  const parts = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  const name = parts[0] || "catalog";
  $$("#nav a").forEach(a => a.classList.toggle("on", a.dataset.r === name));
  const view = $("#view");
  try {
    S.meta = await api("/api/meta");
  } catch (e) {
    view.innerHTML = `<div class="empty"><h3>Сервер не отвечает</h3><p>${esc(e.message)}</p><button class="btn" id="retry">Попробовать снова</button></div>`;
    $("#retry").onclick = render;
    return;
  }
  drawMe();
  document.title = "Песочница — предложения владельцев приложений";
  const fn = ROUTES[name] || ROUTES.catalog;
  try { await fn(view, parts.slice(1)); }
  catch (e) {
    if (e.status === 401) { location.hash = "#/login"; return; }
    view.innerHTML = `<div class="empty"><h3>Не получилось открыть страницу</h3><p>${esc(e.message)}</p><a class="btn ghost" href="#/">В каталог</a></div>`;
  }
}
function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

function drawMe() {
  const me = S.meta.me, box = $("#me-box");
  if (!me) { box.innerHTML = `<a class="btn sm" href="#/login">Войти</a>`; return; }
  box.innerHTML = me.role === "owner" ? `<a class="btn sm" href="#/admin">Админка</a>` : `<a class="btn sm" href="#/cabinet">Мой кабинет</a>`;
}

function supportModal(prefill) {
  const me = S.meta && S.meta.me;
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<div class="panel" role="dialog" aria-modal="true" aria-labelledby="sp-h">
    <h2 id="sp-h">Поддержка</h2><p class="lead small">Напишите вопрос — сообщение придёт команде Песочницы, ответим ${me ? "на вашу почту" : "по контакту ниже"}.</p>
    <form class="form" id="sp-f" style="margin-top:14px">
      <label class="field"><span>Ваш вопрос</span><textarea class="ta" id="sp-t" required>${esc(prefill || "")}</textarea></label>
      ${me ? "" : `<label class="field"><span>Как с вами связаться</span><input class="inp" id="sp-c" placeholder="Почта или телефон" required></label>`}
      <p class="msg" id="sp-m"></p>
      <div class="row"><button class="btn">Отправить</button><button type="button" class="btn ghost" id="sp-x">Закрыть</button></div>
    </form></div>`;
  document.body.append(m);
  const close = () => m.remove();
  $("#sp-x", m).onclick = close;
  m.addEventListener("click", e => { if (e.target === m) close(); });
  document.addEventListener("keydown", function k(e) { if (e.key === "Escape") { close(); document.removeEventListener("keydown", k); } });
  $("#sp-t", m).focus();
  $("#sp-f", m).onsubmit = async e => {
    e.preventDefault();
    try {
      await api("/api/support", {text: $("#sp-t", m).value, contact: me ? "" : $("#sp-c", m).value, page: location.hash || "#/"});
      close(); toast("Отправлено — мы ответим");
    } catch (x) { say($("#sp-m", m), x.message); }
  };
}

function tabs(base, list, cur) {
  return `<nav class="tabs">${list.map(([k, n, badge]) => `<a href="#/${base}/${k}" class="${k === cur ? "on" : ""}">${esc(n)}${badge ? `<span class="n">${badge}</span>` : ""}</a>`).join("")}</nav>`;
}

window.addEventListener("hashchange", () => { render(); window.scrollTo(0, 0); });
document.addEventListener("DOMContentLoaded", () => {
  $("#support-btn").onclick = () => supportModal();
  render();
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
});
