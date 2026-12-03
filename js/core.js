/* Песочница: общие помощники – язык, запросы к API, маршруты по #, шапка, окно поддержки. */
"use strict";
const API = location.hostname === "sandbox.tynkstudio.dev" ? "https://sandbox-api.tynkstudio.dev" : `http://127.0.0.1:8097`;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, ch => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[ch]));
const S = {meta: null};
/* палитра (выбор на #/themes): ставим до отрисовки, чтобы не мигало */
try { const p = localStorage.getItem("sb_palette"); if (p && p !== "dusk") document.documentElement.dataset.palette = p; } catch { /* по умолчанию – «Сумерки» */ }
/* светлая/тёмная тема: выбор человека (кнопка в шапке) → настройка системы */
const DARK_OS = matchMedia("(prefers-color-scheme: dark)");
const isDark = () => (document.documentElement.dataset.theme || (DARK_OS.matches ? "dark" : "light")) === "dark";
function setTheme(t) {
  if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.content = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim());
  document.querySelectorAll("#theme-seg button").forEach(b => { const on = (b.dataset.th === "dark") === isDark(); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
}
try { const t = localStorage.getItem("sb_theme"); if (t === "light" || t === "dark") document.documentElement.dataset.theme = t; } catch { /* как в системе */ }

/* язык: выбор человека (localStorage), иначе английский (решение 02.12: по умолчанию везде EN, затем EL и RU).
   Тексты – по-русски в коде; переводы – en.js и el.js (нет греческого – английский) */
const LANGS = [["en", "English"], ["el", "Ελληνικά"], ["ru", "Русский"]];
let LANG = (() => {
  try { const s = localStorage.getItem("sb_lang"); if (LANGS.some(([k]) => k === s)) return s; } catch { /* приватный режим */ }
  return "en";
})();
function T(s, v) {
  let t = LANG === "ru" ? s : LANG === "el" ? (window.EL && EL[s]) ?? EN[s] ?? s : EN[s] ?? s;
  if (v) t = t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");
  return t;
}
/* сообщения сервера: «Поле: текст» переводим по частям */
function TE(msg) {
  if (LANG === "ru" || EN[msg]) return T(msg);
  const i = msg.indexOf(": ");
  return i > 0 ? `${T(msg.slice(0, i))}: ${T(msg.slice(i + 2))}` : msg;
}
function setLang(l) {
  LANG = l;
  try { localStorage.setItem("sb_lang", l); } catch { /* не страшно */ }
  applyStatic();
  // без мигания: держим высоту страницы и место прокрутки, пока она пересобирается на новом языке
  const view = $("#view"), y = scrollY;
  view.style.minHeight = view.offsetHeight + "px";
  render().finally(() => { view.style.minHeight = ""; scrollTo(0, y); });
}
/* тексты в index.html: data-t – текст элемента, data-t-title – подсказка */
/* страны: название на языке страницы даёт браузер, флаг – из двух букв кода */
function countryName(cc) { try { return new Intl.DisplayNames([LANG], {type: "region"}).of(cc) || cc; } catch { return cc; } }
const flag = cc => /^[A-Z]{2}$/.test(cc || "") ? String.fromCodePoint(...[...cc].map(ch => 0x1F1A5 + ch.charCodeAt(0))) : "";
const countriesSorted = codes => [...codes].sort((a, b) => countryName(a).localeCompare(countryName(b), LANG));
/* подпись места на карточке: первый город (+ сколько ещё адресов) и «Онлайн» */
function placeLabel(b) {
  const p = [];
  if (b.city) p.push(b.places > 1 ? `${b.city} +${b.places - 1}` : b.city);
  if (b.online) p.push(T("Онлайн"));
  return p.join(" · ");
}
function applyStatic() {
  document.documentElement.lang = LANG;
  $$("[data-t]").forEach(el => { el.dataset.ru = el.dataset.ru || el.textContent; el.textContent = T(el.dataset.ru); });
  $$("[data-t-title]").forEach(el => { el.title = T(el.dataset.tTitle); el.setAttribute("aria-label", T(el.dataset.tTitle)); });
  drawLangPick($("#lang"), LANG, setLang);
}
const LOCALE = () => ({en: "en-GB", el: "el-GR", ru: "ru-RU"})[LANG];
/* формы слов: ru – [1, 2–4, 5+], en/el – [1, много] (el – третьим аргументом, иначе английские) */
function plural(n, ru, en, el) {
  if (LANG === "el" && el) return n === 1 ? el[0] : el[1];
  if (LANG !== "ru") return n === 1 ? en[0] : en[1];
  const m = n % 10, h = n % 100;
  return m === 1 && h !== 11 ? ru[0] : m >= 2 && m <= 4 && (h < 12 || h > 14) ? ru[1] : ru[2];
}

async function api(path, body, method) {
  const opt = {method: method || (body === undefined ? "GET" : "POST"), credentials: "include", headers: {"X-Sandbox": "1", "X-Lang": LANG}};
  const mg = location.hash.match(/^#\/manage\/(\d+)/); if (mg) opt.headers["X-As-Business"] = mg[1];  // команда в кабинете бизнеса  // X-Lang – сервер отдаёт тексты бизнеса на языке страницы, если есть перевод
  if (body instanceof Blob) { opt.body = body; opt.headers["Content-Type"] = body.type || "application/octet-stream"; }
  else if (body !== undefined) { opt.body = JSON.stringify(body); opt.headers["Content-Type"] = "application/json"; }
  let r;
  try { r = await fetch(API + path, opt); }
  catch { throw new Error(T("Нет связи с сервером. Проверьте интернет и попробуйте ещё раз")); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d.error ? TE(d.error) : T("Ошибка {n}", {n: r.status})); e.status = r.status; throw e; }
  return d;
}
/* мультивыбор в списках: галочка у каждой строки (.item[data-id]), «Выбрать все» и действия к выбранным.
   actions: [{label, danger, confirm: n => текст подтверждения, run: id => Promise}]. Строки ищутся при каждом действии – список можно перерисовывать */
function bulk(list, actions) {
  if (!list) return;
  const rows = () => $$(".item[data-id]", list);
  if (!rows().length) return;
  const prev = list.previousElementSibling; if (prev && prev.classList.contains("bulkbar")) prev.remove();
  const box = `<label class="bsel" title="${esc(T("Выбрать"))}"><input type="checkbox" aria-label="${esc(T("Выбрать"))}"></label>`;
  rows().forEach(r => { if (!$(".bsel", r)) r.insertAdjacentHTML("afterbegin", box); });
  const bar = document.createElement("div"); bar.className = "bulkbar";
  bar.innerHTML = `<label class="ck"><input type="checkbox" class="ball"> <span>${esc(T("Выбрать все"))}</span></label><span class="muted small bn"></span>
    <div class="row">${actions.map((a, i) => `<button type="button" class="btn ${a.danger ? "danger" : "ghost"} sm" data-i="${i}" disabled>${esc(a.label)}</button>`).join("")}</div>`;
  list.before(bar);
  const picked = () => rows().filter(r => { const c = $(".bsel input", r); return c && c.checked; });
  const upd = () => {
    const n = picked().length, all = rows().length;
    $(".bn", bar).textContent = n ? T("Выбрано: {n}", {n}) : "";
    $$("[data-i]", bar).forEach(b => b.disabled = !n);
    $(".ball", bar).checked = n > 0 && n === all; $(".ball", bar).indeterminate = n > 0 && n < all;
    rows().forEach(r => r.classList.toggle("picked", !!$(".bsel input", r)?.checked));
  };
  list.addEventListener("change", e => { if (e.target.closest(".bsel")) upd(); });
  $(".ball", bar).onchange = e => { rows().forEach(r => { const c = $(".bsel input", r); if (c) c.checked = e.target.checked; }); upd(); };
  $$("[data-i]", bar).forEach(b => b.onclick = async () => {
    const a = actions[+b.dataset.i], ids = picked().map(r => r.dataset.id);
    if (!ids.length || (a.confirm && !confirm(a.confirm(ids.length)))) return;
    await busy(b, async () => {
      let ok = 0, err = null;
      for (const id of ids) { try { await a.run(id); ok++; } catch (x) { err = err || x.message; } }  // по очереди: лимиты тарифа проверяются честно
      toast(err ? T("Готово: {ok} из {n}. Не получилось: {e}", {ok, n: ids.length, e: err}) : T("Готово: {n}", {n: ok}));
      render();
    });
  });
  upd();
}

/* аналитика: счётчик события на странице бизнеса (без личных данных); keepalive – успевает уйти при переходе по ссылке */
function track(slug, kind, extra = {}) {
  if (navigator.webdriver) return;  // браузер под управлением программы (роботы) – не считаем
  try { fetch(API + "/api/track", {method: "POST", credentials: "include", keepalive: true,
    headers: {"X-Sandbox": "1", "Content-Type": "application/json"}, body: JSON.stringify({slug, kind, ...extra})}).catch(() => {}); } catch { /* не мешаем странице */ }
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
  try { await navigator.clipboard.writeText(text); toast(T("Скопировано")); }
  catch { if (input) { input.focus(); input.select(); } toast(T("Выделено – скопируйте сочетанием ⌘C / Ctrl+C")); }
}
const fileUrl = p => p ? API + p : "";
const initials = n => esc((String(n || "?").trim()[0] || "?").toUpperCase());
const logoHtml = (b, cls = "") => b.logo ? `<img class="logo ${cls}" src="${esc(fileUrl(b.logo))}" alt="">`
  : `<span class="logo ${cls}" style="background:${esc(b.color || "#0F6E64")}" aria-hidden="true">${initials(b.name || b.biz)}</span>`;
const fmtDate = ts => new Date(ts * 1000).toLocaleString(LOCALE(), {day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"});
const fmtDay = iso => iso ? new Date(iso + "T12:00:00").toLocaleDateString(LOCALE(), {day: "numeric", month: "long"}) : "";
/* Период аналитики (общий для кабинета и Админки): 7/30/90 дней, «Всё время» (days=0) или свой диапазон дат.
   p = {days} или {from, to}; r – ответ сервера с фактическими from/to */
/* тариф: лимиты и описание строками (пометка «– скоро» – для того, чего ещё нет) */
function planFacts(p) {
  const lines = [T("До {n} {w} одновременно", {n: p.offers, w: plural(p.offers, ["акции", "акций", "акций"], ["offer", "offers"], ["προσφορά", "προσφορές"])}),
    p.places ? T("Адресов: до {n}", {n: p.places}) : T("Адресов: без ограничений"), T("Аккаунтов: до {n}", {n: p.accounts}), ...p.features.map(f => T(f))];
  return lines.map(x => `<span class="lim">${esc(x)}</span>`).join("");
}
/* Линейный график по дням: pts = [{day, n}], unit(n) – подпись к числу. Линия и заливка в SVG (тянется по ширине),
   подписи и подсказка – обычным HTML, чтобы текст не искажался. Наведение/касание – точка и «дата: число» */
const niceMax = v => { if (v <= 4) return Math.max(1, v); const p = 10 ** Math.floor(Math.log10(v)), m = v / p; return (m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; };
function lineChart(pts, unit) {
  const max = niceMax(Math.max(...pts.map(p => p.n))), n = pts.length;
  const x = i => n > 1 ? i / (n - 1) * 1000 : 500, y = v => 100 - v / max * 100;
  const line = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.n).toFixed(1)}`).join("");
  const area = `${line}L${x(n - 1)},100L${x(0)},100Z`;
  const ticks = [0, Math.floor((n - 1) / 2), n - 1].filter((v, i, a) => a.indexOf(v) === i);
  return `<div class="lchart" data-pts='${esc(JSON.stringify(pts.map(p => [p.day, p.n])))}' data-unit="${esc(unit(2))}|${esc(unit(5))}|${esc(unit(1))}">
    <div class="ly">${[max, max / 2, 0].map(v => `<span>${Number.isInteger(v) ? v : v.toFixed(1)}</span>`).join("")}</div>
    <div class="lplot"><div class="lgrid"><i></i><i></i><i></i></div>
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path class="la" d="${area}"/><path class="ll" d="${line}" vector-effect="non-scaling-stroke"/></svg>
      <b class="ldot" hidden></b><span class="ltip" hidden></span></div>
    <div class="lx">${ticks.map(i => `<span style="left:${n > 1 ? i / (n - 1) * 100 : 50}%">${esc(fmtDay(pts[i].day))}</span>`).join("")}</div></div>`;
}
// подсказка графика: одна на все графики, через делегирование
["mousemove", "touchstart", "touchmove"].forEach(ev => document.addEventListener(ev, e => {
  const plot = e.target.closest && e.target.closest(".lplot"); if (!plot) return;
  const ch = plot.closest(".lchart"), pts = JSON.parse(ch.dataset.pts), [u2, u5, u1] = ch.dataset.unit.split("|");
  const r = plot.getBoundingClientRect(), cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
  const i = Math.max(0, Math.min(pts.length - 1, Math.round(cx / r.width * (pts.length - 1)))), max = niceMax(Math.max(...pts.map(p => p[1])));
  const px = pts.length > 1 ? i / (pts.length - 1) * 100 : 50, py = 100 - pts[i][1] / max * 100, v = pts[i][1];
  const dot = $(".ldot", plot), tip = $(".ltip", plot);
  dot.hidden = tip.hidden = false; dot.style.left = px + "%"; dot.style.top = py + "%";
  tip.textContent = `${fmtDay(pts[i][0])}: ${v} ${LANG !== "ru" ? (v === 1 ? u1 : u2) : plural(v, [u1, u2, u5], [u1, u2])}`;
  tip.style.left = Math.min(Math.max(px, 12), 88) + "%";
}, {passive: true}));
document.addEventListener("mouseout", e => { const p = e.target.closest && e.target.closest(".lplot"); if (p && !p.contains(e.relatedTarget)) { $(".ldot", p).hidden = $(".ltip", p).hidden = true; } });
// «просмотр/просмотра/просмотров» для подсказки графика: unit(1), unit(2), unit(5)
const viewWord = n => LANG === "el" ? (n === 1 ? "προβολή" : "προβολές") : LANG === "en" ? (n === 1 ? "view" : "views") : n === 1 ? "просмотр" : n === 2 ? "просмотра" : "просмотров";
/* «Откуда смотрят»: страны по числу просмотров (по IP в момент просмотра, адреса не хранятся). Источник стран – DB-IP (CC BY 4.0) */
function geoBlock(geo, tag = "h3") {
  if (!geo || !geo.length) return `<section class="panel" style="margin-top:12px"><${tag}>${esc(T("Откуда смотрят"))}</${tag}>
    <p class="muted small" style="margin:6px 0 0">${esc(T("Пока нет данных: страны считаются с новых просмотров (география включена 2 декабря 2026). Сами адреса не хранятся."))}</p></section>`;
  const total = geo.reduce((s, g) => s + g.n, 0), top = geo.slice(0, 10);
  return `<section class="panel" style="margin-top:12px"><${tag}>${esc(T("Откуда смотрят"))}</${tag}><div class="hbars geo">${top.map(g => `<div class="hb">
      <span>${g.cc === "??" ? esc(T("Не определено")) : `${flag(g.cc)} ${esc(countryName(g.cc))}`}</span>
      <span class="bar-wrap"><i style="width:${Math.round(g.n / top[0].n * 100)}%"></i></span><b>${g.n} <small class="muted">${Math.round(g.n / total * 100)}%</small></b></div>`).join("")}</div>
    <p class="muted small" style="margin:8px 0 0">${esc(T("Страна – по адресу в момент просмотра, сами адреса не хранятся. Данные о странах:"))} <a href="https://db-ip.com" target="_blank" rel="noopener">DB-IP</a></p></section>`;
}
/* выбор языка: одна кнопка с флагом текущего языка, по нажатию – список (как на лендингах). onPick(lang) */
const LFLAG = {
  en: '<svg viewBox="0 0 60 30" aria-hidden="true"><clipPath id="lfu"><path d="M0 0v30h60V0z"/></clipPath><clipPath id="lfv"><path d="M30 15h30v15zv15H0zH0V0zV0h30z"/></clipPath><g clip-path="url(#lfu)"><path d="M0 0v30h60V0z" fill="#012169"/><path d="M0 0l60 30m0-30L0 30" stroke="#fff" stroke-width="6"/><path d="M0 0l60 30m0-30L0 30" clip-path="url(#lfv)" stroke="#C8102E" stroke-width="4"/><path d="M30 0v30M0 15h60" stroke="#fff" stroke-width="10"/><path d="M30 0v30M0 15h60" stroke="#C8102E" stroke-width="6"/></g></svg>',
  el: '<svg viewBox="0 0 27 18" aria-hidden="true"><path fill="#0D5EAF" d="M0 0h27v18H0z"/><path stroke="#fff" stroke-width="2" d="M5 4h22M5 8h22M0 12h27M0 16h27"/><path fill="#0D5EAF" d="M0 0h10v10H0z"/><path stroke="#fff" stroke-width="2" d="M5 0v10M0 5h10"/></svg>',
  ru: '<svg viewBox="0 0 9 6" aria-hidden="true"><path fill="#fff" d="M0 0h9v2H0z"/><path fill="#0039A6" d="M0 2h9v2H0z"/><path fill="#D52B1E" d="M0 4h9v2H0z"/></svg>',
};
function drawLangPick(box, cur, onPick) {
  if (!box) return;
  box.classList.add("lpick");
  box.innerHTML = `<button type="button" class="lpick-cur" aria-haspopup="listbox" aria-expanded="false" title="${esc(T("Язык"))}">${LFLAG[cur]}<span>${cur.toUpperCase()}</span><svg class="chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>
    <div class="lpick-menu" role="listbox" hidden>${LANGS.map(([k, n]) => `<button type="button" role="option" data-pick="${k}" aria-selected="${k === cur}" class="${k === cur ? "on" : ""}">${LFLAG[k]}<span>${n}</span></button>`).join("")}</div>`;
  const m = $(".lpick-menu", box);
  $(".lpick-cur", box).onclick = e => { e.stopPropagation(); const open = m.hidden; $$(".lpick-menu").forEach(x => { x.hidden = true; }); m.hidden = !open; };
  $$("[data-pick]", box).forEach(b => b.onclick = () => { m.hidden = true; onPick(b.dataset.pick); });
}
let PERIOD = {days: 30};  // последний выбранный период – переживает смену языка и перерисовку
const periodQ = p => p.from ? `from=${p.from}&to=${p.to}` : `days=${p.days}`;
const periodBar = (p, r) => {
  const opts = [...[7, 30, 90].map(n => [n, T("{n} дней", {n})]), [0, T("Всё время")]];
  return `<div class="period"><div class="seg">${opts.map(([n, l]) => `<button type="button" data-d="${n}" class="${!p.from && !p.own && p.days === n ? "on" : ""}">${esc(l)}</button>`).join("")}
      <button type="button" data-own class="${p.from || p.own ? "on" : ""}">${esc(T("Свой"))}</button></div>
    ${p.from || p.own ? `<form class="period-own"><input class="inp" type="date" name="from" value="${esc(r.from)}" max="${esc(r.to)}" required><span>–</span>
      <input class="inp" type="date" name="to" value="${esc(r.to)}" required><button class="btn sm">${esc(T("Показать"))}</button></form>`
      : `<small class="muted">${esc(fmtDay(r.from))} – ${esc(fmtDay(r.to))}</small>`}</div>`;
};
function periodWire(root, p, load) {
  PERIOD = p;
  $$(".period [data-d]", root).forEach(x => x.onclick = () => load({days: +x.dataset.d}));
  const own = $(".period [data-own]", root);
  if (own) own.onclick = () => { if (!p.from && !p.own) load({...p, own: true}); };
  const f = $(".period-own", root);
  if (f) f.onsubmit = e => { e.preventDefault(); const v = Object.fromEntries(new FormData(f)); if (v.from > v.to) [v.from, v.to] = [v.to, v.from]; load({from: v.from, to: v.to}); };
}
const telHref = t => "tel:" + String(t).replace(/[^\d+]/g, "");
const catName = c => T(c);
/* звёзды как на Amazon: серые ★★★★★, поверх – жёлтые по доле средней оценки */
const fmtAvg = a => a == null ? "" : Number(a).toLocaleString(LOCALE(), {minimumFractionDigits: 1, maximumFractionDigits: 1});
function stars(avg, cls = "") {
  const pct = Math.max(0, Math.min(100, (avg || 0) / 5 * 100));
  return `<span class="stars ${cls}" role="img" aria-label="${esc(T("{a} из 5", {a: fmtAvg(avg || 0)}))}"><span class="st-bg" aria-hidden="true">★★★★★</span><span class="st-fg" aria-hidden="true" style="width:${pct}%">★★★★★</span></span>`;
}
const reviewsWord = n => plural(n, ["отзыв", "отзыва", "отзывов"], ["review", "reviews"], ["κριτική", "κριτικές"]);
/* куда вернуться после входа (например, к отзыву на странице бизнеса) */
function rememberReturn() { NAV.ret = NAV.steps; try { sessionStorage.setItem("sb_after", location.hash); } catch { /* не страшно */ } }
/* после входа или регистрации: вернуться к странице, с которой ушли на вход, убрав из истории сами формы входа */
function afterAuth(role) {
  if (role === "customer" && NAV.ret != null && NAV.steps > NAV.ret) {
    const k = NAV.steps - NAV.ret;
    takeReturn(""); NAV.steps = NAV.ret - 1; NAV.ret = null;
    history.go(-k);
  } else go(homeFor(role), true);
}
function takeReturn(fallback) { let h = ""; try { h = sessionStorage.getItem("sb_after") || ""; sessionStorage.removeItem("sb_after"); } catch { /* нет */ } return h || fallback; }
const homeFor = role => role === "owner" ? "#/admin" : role === "business" ? (h => h.startsWith("#/cabinet") ? h : "#/cabinet")(takeReturn("")) : takeReturn("#/");  // бизнес из письма – сразу на нужную вкладку кабинета  // категории хранятся по-русски, показываем на языке страницы

/* маршруты: #/, #/offers, #/b/slug, #/login, #/join[/КОД], #/reset/ТОКЕН, #/cabinet[/вкладка], #/admin[/вкладка] */
const ROUTES = {};
async function render() {
  const parts = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  const name = parts[0] || "catalog";
  $$("#nav a").forEach(a => a.classList.toggle("on", a.dataset.r === name));
  const view = $("#view");
  view.dataset.area = name;  // для своих стилей раздела (Админка – компактная)
  try {
    S.meta = await api("/api/meta");
  } catch (e) {
    view.innerHTML = `<div class="empty"><h3>${esc(T("Сервер не отвечает"))}</h3><p>${esc(e.message)}</p><button class="btn" id="retry">${esc(T("Попробовать снова"))}</button></div>`;
    $("#retry").onclick = render;
    return;
  }
  drawMe();
  // закрытое тестирование: гостю – только вход и ссылки из писем (пароль); каталог и остальное – после входа
  const shut = S.meta.closed && !S.meta.me;
  document.body.classList.toggle("closed", shut);
  if (shut && !["login", "reset"].includes(name)) { try { sessionStorage.setItem("sb_after", location.hash); } catch { /* не страшно */ } return go("#/login", true); }
  document.title = T("Песочница – предложения владельцев приложений");
  const fn = ROUTES[name] || ROUTES.catalog;
  try { await fn(view, parts.slice(1)); }
  catch (e) {
    if (e.status === 401) { go("#/login", true); return; }
    view.innerHTML = `<div class="empty"><h3>${esc(T("Не получилось открыть страницу"))}</h3><p>${esc(e.message)}</p><a class="btn ghost" href="#/">${esc(T("В каталог"))}</a></div>`;
  }
}
/* replace – переход без записи в историю: после входа, регистрации и для перенаправлений, чтобы «Назад» не возвращал на форму */
function go(hash, replace) {
  if (location.hash === hash) return render();
  if (replace) { NAV.skip = true; location.replace(hash); } else location.hash = hash;
}

function drawMe() {
  const me = S.meta.me, box = $("#me-box");
  $("#logout-btn").hidden = !me;
  if (!me) { box.innerHTML = `<a class="btn sm" href="#/login">${esc(T("Войти"))}</a>`; return; }
  // на телефоне подпись прячется – остаётся квадратная иконка (шапка в одну строку)
  const [href, label] = me.role === "owner" ? ["#/admin", T("Админка")] : me.role === "customer" ? ["#/me", T("Мой профиль")] : ["#/cabinet", T("Мой кабинет")];
  box.innerHTML = `<a class="btn sm me-btn" href="${href}" title="${esc(label)}" aria-label="${esc(label)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg><span class="me-lbl">${esc(label)}</span></a>`;
  // под каким аккаунтом вы сейчас: буква и почта, по нажатию – меню (почта, роль, аккаунт, выйти)
  $("#logout-btn").hidden = true;
  const role = {owner: "Суперадмин", business: "Владелец бизнеса", customer: "Покупатель"}[me.role] || "";
  const acct = document.createElement("div"); acct.className = "acct";
  acct.innerHTML = `<button type="button" class="acct-btn" aria-haspopup="menu" aria-expanded="false" title="${esc(me.email)}"><span class="acct-av">${esc((me.name || me.email || "?").trim()[0].toUpperCase())}</span><span class="acct-mail">${esc(me.email)}</span></button>
    <div class="acct-menu" role="menu" hidden><div class="acct-who"><b>${esc(me.name || "")}</b><span>${esc(me.email)}</span>${role ? `<i>${esc(T(role))}${me.business ? " · " + esc(me.business.name) : ""}</i>` : ""}</div>
      ${me.role !== "owner" ? `<a role="menuitem" href="${me.role === "customer" ? "#/me" : "#/cabinet/account"}">${esc(T("Аккаунт"))}</a>` : ""}<button type="button" role="menuitem" class="acct-out">${esc(T("Выйти"))}</button></div>`;
  box.append(acct);
  const btn = $(".acct-btn", acct), menu = $(".acct-menu", acct);
  const close = () => { menu.hidden = true; btn.setAttribute("aria-expanded", "false"); };
  btn.onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; btn.setAttribute("aria-expanded", String(!menu.hidden)); };
  menu.onclick = e => { if (e.target.closest("a")) close(); };
  $(".acct-out", acct).onclick = async () => { close(); await api("/api/auth/logout", {}); toast(T("Вы вышли")); go("#/", true); };
  if (!drawMe.wired) { drawMe.wired = true; document.addEventListener("click", e => { const m = $(".acct-menu"); if (m && !m.hidden && !e.target.closest(".acct")) { m.hidden = true; $(".acct-btn").setAttribute("aria-expanded", "false"); } });
    document.addEventListener("keydown", e => { if (e.key === "Escape") { const m = $(".acct-menu"); if (m) m.hidden = true; } }); }
}

function supportModal(prefill) {
  const me = S.meta && S.meta.me;
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<div class="panel" role="dialog" aria-modal="true" aria-labelledby="sp-h">${closeX()}
    <h2 id="sp-h">${esc(T("Поддержка"))}</h2><p class="lead small">${esc(T(me ? "Напишите вопрос – сообщение придёт команде Песочницы, ответим на вашу почту." : "Напишите вопрос – сообщение придёт команде Песочницы, ответим по контакту ниже."))}</p>
    <form class="form" id="sp-f" style="margin-top:14px">
      <label class="field"><span>${esc(T("Ваш вопрос"))}</span><textarea class="ta" id="sp-t" required>${esc(prefill || "")}</textarea></label>
      ${me ? "" : `<label class="field"><span>${esc(T("Как с вами связаться"))}</span><input class="inp" id="sp-c" placeholder="${esc(T("Почта или телефон"))}" required></label>`}
      <p class="msg" id="sp-m"></p>
      <div class="row"><button class="btn">${esc(T("Отправить"))}</button><button type="button" class="btn ghost" id="sp-x">${esc(T("Закрыть"))}</button></div>
    </form></div>`;
  document.body.append(m);
  const close = () => m.remove();
  $("#sp-x", m).onclick = close;
  $(".x-close", m).onclick = close;
  m.addEventListener("click", e => { if (e.target === m) close(); });
  document.addEventListener("keydown", function k(e) { if (e.key === "Escape") { close(); document.removeEventListener("keydown", k); } });
  $("#sp-t", m).focus();
  $("#sp-f", m).onsubmit = async e => {
    e.preventDefault();
    try {
      await api("/api/support", {text: $("#sp-t", m).value, contact: me ? "" : $("#sp-c", m).value, page: location.hash || "#/"});
      close(); toast(T("Отправлено – мы ответим"));
    } catch (x) { say($("#sp-m", m), x.message); }
  };
}

/* навигация – одна на всю платформу: «← Назад» над страницей (на предыдущую страницу сайта, иначе – на fallback)
   и «×» в углу формы или окна (выйти из сценария на fallback, по умолчанию – в каталог) */
const backBar = (fallback = "#/") => `<div class="backbar"><button type="button" class="back" data-back="${esc(fallback)}"><span aria-hidden="true">←</span> ${esc(T("Назад"))}</button></div>`;
const closeX = (fallback = "#/") => `<button type="button" class="x-close" data-close="${esc(fallback)}" aria-label="${esc(T("Закрыть"))}" title="${esc(T("Закрыть"))}"><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>`;
const NAV = {steps: 0, skip: false};
function goBack(fallback) { if (NAV.steps > 0) { NAV.steps -= 2; history.back(); } else go(fallback || "#/"); }
document.addEventListener("click", e => {
  const b = e.target.closest("[data-back]"), x = e.target.closest("[data-close]");
  if (b) { e.preventDefault(); goBack(b.dataset.back); }
  else if (x && !x.closest(".modal")) { e.preventDefault(); go(x.dataset.close); }
});

function tabs(base, list, cur) {
  // badge – красный счётчик «ждут действия»; total – серый «всего в разделе» (если нечего делать)
  return `<nav class="tabs">${list.map(([k, n, badge, total]) => `<a href="#/${base}/${k}" class="${k === cur ? "on" : ""}">${esc(n)}${badge ? `<span class="n">${badge}</span>` : total != null ? `<span class="n total">${total}</span>` : ""}</a>`).join("")}</nav>`;
}

/* приложение на экране «Домой»: нет адресной строки – своя кнопка «Обновить» и проверка новой версии при возвращении */
const IS_APP = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const MY_VER = (document.querySelector('script[src*="core.js"]')?.src.match(/v=(\d+)/) || [])[1];
// сайты бизнесов (*.selecta.my) из приложения открываются в окне браузера внутри приложения – помечаем ?inapp=1,
// чтобы сайт предложил «Открыть в Safari/Chrome» или «Скопировать ссылку» (Николай, 03.12)
if (IS_APP) document.addEventListener("click", e => {
  const a = e.target.closest("a[href]"); if (!a) return;
  try { const u = new URL(a.href); if (/(^|\.)selecta\.my$/.test(u.hostname) && !u.searchParams.has("inapp")) { u.searchParams.set("inapp", "1"); a.href = u.toString(); } } catch { /* не адрес */ }
}, true);
async function hardReload() {
  try { const r = await navigator.serviceWorker?.getRegistration(); if (r) await r.update(); } catch { /* без сервис-воркера */ }
  location.reload();
}
async function checkUpdate() {
  try {
    const html = await (await fetch("./?check=" + Date.now(), {cache: "no-store"})).text();
    const v = (html.match(/core\.js\?v=(\d+)/) || [])[1];
    if (v && MY_VER && v !== MY_VER && !$("#upd")) {
      const bar = document.createElement("div"); bar.id = "upd"; bar.className = "toast upd";
      bar.innerHTML = `<span>${esc(T("Доступна новая версия"))}</span><button class="btn sm" type="button">${esc(T("Обновить"))}</button>`;
      $("button", bar).onclick = hardReload; document.body.append(bar);
    }
  } catch { /* нет сети – проверим в следующий раз */ }
}
// Числовые поля: колёсико и стрелки ↑/↓ не меняют число (случайно сдвигалась цена). Колёсико прокручивает страницу.
document.addEventListener("wheel", e => { const el = document.activeElement; if (el && el.type === "number" && e.target === el) el.blur(); }, { passive: true });
document.addEventListener("keydown", e => { if ((e.key === "ArrowUp" || e.key === "ArrowDown") && e.target.type === "number") e.preventDefault(); });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkUpdate(); });

window.addEventListener("hashchange", () => { if (NAV.skip) NAV.skip = false; else NAV.steps++; render(); window.scrollTo(0, 0); });
document.addEventListener("DOMContentLoaded", () => {
  $("#support-btn").onclick = () => supportModal();
  $("#foot-support").onclick = e => { e.preventDefault(); supportModal(); };
  $$("#theme-seg button").forEach(b => b.onclick = () => { try { localStorage.setItem("sb_theme", b.dataset.th); } catch { /* только на эту загрузку */ } setTheme(b.dataset.th); });
  $("#logout-btn").onclick = async () => { await api("/api/auth/logout", {}); toast(T("Вы вышли")); go("#/", true); };
  DARK_OS.addEventListener("change", () => setTheme(document.documentElement.dataset.theme));
  $("#reload-btn").hidden = false;  // «Обновить» – всегда в шапке (в приложении на экране «Домой» другой нет)
  $("#reload-btn").onclick = e => { e.currentTarget.classList.add("spin"); hardReload(); };
  checkUpdate();
  document.addEventListener("click", e => { if (!e.target.closest(".lpick")) $$(".lpick-menu").forEach(m => { m.hidden = true; }); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") $$(".lpick-menu").forEach(m => { m.hidden = true; }); });
  $("#yr").textContent = new Date().getFullYear();
  setTheme(document.documentElement.dataset.theme);
  applyStatic();
  render();
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
});
