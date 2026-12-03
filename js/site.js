/* Песочница: «Мой сайт» – редактор лендинга бизнеса (НАЗВАНИЕ.selecta.my).
   Блоки идут в порядке сайта: перетаскивание/стрелки, включить/выключить, раскрыть и править (тексты EN/EL/RU, фото, цены).
   Каждая правка сохраняется в черновик через пару секунд; справа – живой телефон с черновиком; клиенты увидят после «Опубликовать». */
"use strict";
const ED_LANGS = [["en", "EN"], ["el", "EL"], ["ru", "RU"]];
const BLOCK_TYPES = {
  offers: ["Акции и скидки", "Берутся из раздела «Акции и скидки»"],
  experiences: ["Услуги и мастер-классы", "Позиции с фото, ценой и кнопкой «Записаться»"],
  products: ["Товары", "Позиции с фото и ценой, ссылка на магазин"],
  story: ["О нас", "Текст, фото и пункты"],
  gallery: ["Галерея", "Фото, листаются пальцем"],
  schedule: ["Программа", "Время и что происходит – для событий и расписаний"],
  tags: ["Метки", "Короткие названия плашками: партнёры, фонды, направления"],
  visit: ["Контакты и часы работы", "Адрес, карта, телефоны, расписание"],
};
const ED = {lang: "en", open: null, item: null, page: null, timer: 0, saving: false, dirty: false, hasDraft: false, frame: null, origin: "", url: ""};

const locVal = (v, lang = ED.lang) => v == null ? "" : typeof v === "string" ? (lang === "en" ? v : "") : v[lang] || "";
const locSet = (v, val, lang = ED.lang) => { const o = typeof v === "string" ? {en: v} : {...(v || {})}; if (val) o[lang] = val; else delete o[lang]; return o; };
const locAny = v => v == null ? "" : typeof v === "string" ? v : v[ED.lang] || v.en || Object.values(v)[0] || "";
function getPath(o, p) { return p.split(".").reduce((x, k) => x == null ? x : x[k], o); }
function setPath(o, p, v) { const ks = p.split("."); const last = ks.pop(); const t = ks.reduce((x, k) => x[k] ??= (/^\d+$/.test(k) ? [] : {}), o); t[last] = v; }
const uid = p => p + Math.random().toString(36).slice(2, 7);

// заготовки новых блоков
const NEW_BLOCK = {
  offers: () => ({type: "offers", id: "offers", title: {en: "Offers", el: "Προσφορές", ru: "Акции"}}),
  experiences: () => ({type: "experiences", id: uid("exp"), title: {en: "Services", el: "Υπηρεσίες", ru: "Услуги"}, items: []}),
  products: () => ({type: "products", id: uid("prod"), title: {en: "Products", el: "Προϊόντα", ru: "Товары"}, items: []}),
  story: () => ({type: "story", id: uid("story"), title: {en: "About us", el: "Σχετικά με εμάς", ru: "О нас"}, text: {}, images: [], bullets: []}),
  schedule: () => ({type: "schedule", id: uid("sched"), title: {en: "Programme", el: "Πρόγραμμα", ru: "Программа"}, items: []}),
  tags: () => ({type: "tags", id: uid("tags"), title: {en: "Partners", el: "Συνεργάτες", ru: "Партнёры"}, items: []}),
  gallery: () => ({type: "gallery", id: uid("gal"), title: {en: "Gallery", el: "Γκαλερί", ru: "Галерея"}, images: []}),
  visit: () => ({type: "visit", id: "visit", title: {en: "Visit us", el: "Επισκεφθείτε μας", ru: "Приезжайте к нам"}, address: "", map_url: "", phones: [], email: "", hours: [1, 2, 3, 4, 5, 6, 0].map(d => [d, "10:00", "19:00"])}),
};
function defaultPage(b) {
  return {theme: {bg: b.color || "#183125", surface: "#FAEFE1", accent: "#E8C9A0"}, hero: {image: b.cover || "", title: {en: b.name}, text: b.short ? {en: b.short} : {}},
    facts: [], blocks: [NEW_BLOCK.offers(), NEW_BLOCK.experiences(), NEW_BLOCK.visit()]};
}

/* ---------- поля: имя в data-p (путь в page), data-l – текст на выбранном языке ---------- */
const fText = (p, label, o = {}) => {
  const v = o.plain ? (getPath(ED.page, p) ?? "") : locVal(getPath(ED.page, p));
  const hint = !o.plain && ED.lang !== "en" && !v && locVal(getPath(ED.page, p), "en") ? `<small class="ed-en">EN: ${esc(locVal(getPath(ED.page, p), "en"))}</small>` : "";
  const tag = o.multi ? `<textarea class="ta" data-p="${p}" ${o.plain ? "" : "data-l"} maxlength="${o.max || 1500}" rows="${o.rows || 3}">${esc(v)}</textarea>`
    : `<input class="inp" data-p="${p}" ${o.plain ? "" : "data-l"} value="${esc(v)}" maxlength="${o.max || 160}" placeholder="${esc(o.ph || "")}">`;
  return `<label class="field ed-f"><span>${esc(T(label))}${o.plain ? "" : ` <em class="ed-lang">${ED.lang.toUpperCase()}</em>`}</span>${tag}${hint}</label>`;
};
const fImg = (p, label) => {
  const v = getPath(ED.page, p);
  return `<div class="field ed-f"><span>${esc(T(label))}</span><div class="ed-img">
    <span class="ed-thumb" ${v ? `style="background-image:url('${esc(fileUrl(v))}')"` : ""}>${v ? "" : "＋"}</span>
    <label class="btn ghost sm">${esc(T(v ? "Заменить фото" : "Загрузить фото"))}<input type="file" accept="image/jpeg,image/png" data-img="${p}" hidden></label>
    ${v ? `<button type="button" class="btn ghost sm" data-imgdel="${p}">${esc(T("Убрать"))}</button>` : ""}</div></div>`;
};
const rowBtns = (path, i, n) => `<span class="ed-mini"><button type="button" data-mv="${path}|${i}|-1" ${i ? "" : "disabled"} title="${esc(T("Выше"))}">↑</button><button type="button" data-mv="${path}|${i}|1" ${i < n - 1 ? "" : "disabled"} title="${esc(T("Ниже"))}">↓</button><button type="button" data-rm="${path}|${i}" title="${esc(T("Удалить"))}">×</button></span>`;

function listEditor(path, label, add) {  // список коротких текстов (пункты, факты)
  const arr = getPath(ED.page, path) || [];
  return `<div class="field ed-f"><span>${esc(T(label))} <em class="ed-lang">${ED.lang.toUpperCase()}</em></span><div class="ed-list">
    ${arr.map((x, i) => `<div class="ed-li"><input class="inp" data-p="${path}.${i}" data-l value="${esc(locVal(x))}" maxlength="120" placeholder="${esc(locVal(x, "en"))}">${rowBtns(path, i, arr.length)}</div>`).join("")}
    <button type="button" class="ed-add sm" data-addtxt="${path}">+ ${esc(T(add))}</button></div></div>`;
}
function itemsEditor(bi, withMeta) {
  const path = `blocks.${bi}.items`, arr = getPath(ED.page, path) || [];
  return `<div class="field ed-f"><span>${esc(T("Позиции"))}</span><div class="ed-items">${arr.map((x, i) => {
    const open = ED.item === `${bi}.${i}`;
    return `<div class="ed-it ${open ? "open" : ""}"><div class="ed-it-h" data-itm="${bi}.${i}"><span class="ed-thumb sm" ${x.image ? `style="background-image:url('${esc(fileUrl(x.image))}')"` : ""}></span>
      <b>${esc(locAny(x.name) || T("Новая позиция"))}</b><span class="muted small">${esc(locAny(x.meta))}</span><b class="ed-pr">${esc(locAny(x.price))}</b>${rowBtns(path, i, arr.length)}</div>
      ${open ? `<div class="ed-it-b">${fImg(`${path}.${i}.image`, "Фото")}<div class="grid2">${fText(`${path}.${i}.name`, "Название")}${fText(`${path}.${i}.price`, "Цена", {ph: "€35", plain: true})}</div>
        ${withMeta ? fText(`${path}.${i}.meta`, "Длительность и условия", {ph: "60 min · from 4 guests"}) : ""}${fText(`${path}.${i}.text`, "Описание", {multi: true, rows: 2, max: 400})}</div>` : ""}</div>`;
  }).join("")}<button type="button" class="ed-add" data-additem="${bi}">+ ${esc(T("Добавить позицию"))}</button></div></div>`;
}
function hoursEditor(bi) {
  const path = `blocks.${bi}.hours`, rows = getPath(ED.page, path) || [];
  const dn = d => new Date(2024, 0, 7 + d).toLocaleDateString(LOCALE(), {weekday: "short"});
  return `<div class="field ed-f"><span>${esc(T("Часы работы"))}</span><div class="ed-hours">${rows.map((h, i) => `<div class="ed-h"><b>${esc(dn(h[0]))}</b>
    <label class="ck inline"><input type="checkbox" data-closed="${path}.${i}" ${h[1] ? "" : "checked"}> <span>${esc(T("Выходной"))}</span></label>
    <input class="inp sm" type="time" data-p="${path}.${i}.1" value="${esc(h[1] || "")}" ${h[1] ? "" : "disabled"}><span>–</span><input class="inp sm" type="time" data-p="${path}.${i}.2" value="${esc(h[2] || "")}" ${h[1] ? "" : "disabled"}></div>`).join("")}</div></div>`;
}
function imagesEditor(path, label) {
  const arr = getPath(ED.page, path) || [];
  return `<div class="field ed-f"><span>${esc(T(label))}</span><div class="ed-gal">${arr.map((s, i) => `<span class="ed-thumb" style="background-image:url('${esc(fileUrl(s))}')"><button type="button" data-rm="${path}|${i}" title="${esc(T("Убрать"))}">×</button></span>`).join("")}
    <label class="ed-thumb add">＋<input type="file" accept="image/jpeg,image/png" multiple data-imgs="${path}" hidden></label></div></div>`;
}

function blockForm(b, i) {
  const p = `blocks.${i}`;
  if (b.type === "offers") return `${fText(`${p}.title`, "Заголовок блока")}<p class="note small">${esc(T("Сами акции заводятся в разделе «Акции и скидки» – здесь только место блока на сайте."))} <a href="${location.hash.replace(/\/[^/]*$/, "/offers")}">${esc(T("Открыть «Акции и скидки»"))} →</a></p>`;
  if (b.type === "experiences") return fText(`${p}.title`, "Заголовок блока") + fText(`${p}.text`, "Подзаголовок", {multi: true, rows: 2, max: 400})
    + fText(`${p}.cta`, "Текст кнопки у позиций (по умолчанию «Записаться»)", {ph: "Book", max: 30}) + itemsEditor(i, true);
  if (b.type === "products") return fText(`${p}.title`, "Заголовок блока") + fText(`${p}.promo`, "Плашка акции (необязательно)", {ph: "3+ bars – €8 each"}) + itemsEditor(i, false)
    + `<div class="grid2">${fText(`${p}.link.url`, "Ссылка на магазин", {plain: true, ph: "https://"})}${fText(`${p}.link.label`, "Текст кнопки", {ph: "Shop online"})}</div>`;
  if (b.type === "story") return fText(`${p}.title`, "Заголовок блока") + fText(`${p}.text`, "Текст", {multi: true, rows: 5, max: 2000}) + listEditor(`${p}.bullets`, "Пункты с галочками", "Добавить пункт") + imagesEditor(`${p}.images`, "Фото (первые два)");
  if (b.type === "gallery") return fText(`${p}.title`, "Заголовок блока") + imagesEditor(`${p}.images`, "Фото");
  if (b.type === "schedule") { const arr = b.items || [];
    return fText(`${p}.title`, "Заголовок блока") + `<div class="field ed-f"><span>${esc(T("Пункты программы"))} <em class="ed-lang">${ED.lang.toUpperCase()}</em></span><div class="ed-list">
      ${arr.map((x, j) => `<div class="ed-li"><input class="inp ed-time" data-p="${p}.items.${j}.time" data-l value="${esc(locVal(x.time))}" maxlength="30" placeholder="${esc(locVal(x.time, "en") || "17:00–18:00")}">
        <input class="inp" data-p="${p}.items.${j}.name" data-l value="${esc(locVal(x.name))}" maxlength="140" placeholder="${esc(locVal(x.name, "en"))}">${rowBtns(`${p}.items`, j, arr.length)}</div>`).join("")}
      <button type="button" class="ed-add sm" data-addsched="${i}">+ ${esc(T("Добавить пункт"))}</button></div></div>`; }
  if (b.type === "tags") return fText(`${p}.title`, "Заголовок блока") + listEditor(`${p}.items`, "Метки", "Добавить метку");
  if (b.type === "visit") return fText(`${p}.title`, "Заголовок блока") + fText(`${p}.text`, "Текст", {multi: true, rows: 2, max: 400}) + fImg(`${p}.image`, "Фото")
    + `<div class="grid2">${fText(`${p}.address`, "Адрес", {plain: true})}${fText(`${p}.map_url`, "Ссылка на Google Maps", {plain: true, ph: "https://maps.app.goo.gl/…"})}</div>
       <div class="grid2"><label class="field ed-f"><span>${esc(T("Телефоны через запятую"))}</span><input class="inp" data-phones="${p}.phones" value="${esc((b.phones || []).join(", "))}"></label>${fText(`${p}.email`, "Почта", {plain: true})}</div>` + hoursEditor(i);
  return "";
}
function heroForm() {
  return fImg("hero.image", "Фото первого экрана") + fText("hero.eyebrow", "Строка над заголовком", {ph: "Chocolate workshop · Pano Platres"}) + fText("hero.title", "Заголовок", {max: 120})
    + fText("hero.text", "Текст под заголовком", {multi: true, rows: 2, max: 300})
    + `<div class="grid2">${fText("hero.price.label", "Цена: подпись", {ph: "60 minutes · from 4 guests"})}${fText("hero.price.value", "Цена", {ph: "€35", plain: true})}</div>`
    + fText("hero.cta", "Текст главной кнопки (по умолчанию «Записаться»)", {ph: "Book now", max: 40})
    + `<div class="field ed-f"><span>${esc(T("Форма записи"))}</span><div class="row">
        <label class="ck inline"><input type="checkbox" data-bkf="date" ${(ED.page.booking || {}).date === false ? "" : "checked"}> <span>${esc(T("Спрашивать дату"))}</span></label>
        <label class="ck inline"><input type="checkbox" data-bkf="guests" ${(ED.page.booking || {}).guests === false ? "" : "checked"}> <span>${esc(T("Спрашивать число гостей"))}</span></label></div></div>`
    + fText("booking.title", "Заголовок формы (по умолчанию «Записаться или задать вопрос»)", {max: 80})
    + listEditor("facts", "Короткие факты под первым экраном", "Добавить факт");
}

function blockRow(b, i, n) {
  const [name, sub] = BLOCK_TYPES[b.type] || [b.type, ""];
  const open = ED.open === i;
  const thumb = b.image || (b.items && b.items[0] && b.items[0].image) || (b.images && b.images[0]) || "";
  const count = b.items ? T("позиций: {n}", {n: b.items.length}) : b.images ? T("фото: {n}", {n: b.images.length}) : "";
  return `<div class="ed-blk ${open ? "open" : ""} ${b.hidden ? "off" : ""}" draggable="${open ? "false" : "true"}" data-bi="${i}">
    <div class="ed-bh" data-open="${i}"><span class="ed-grip" title="${esc(T("Перетащите, чтобы поменять порядок"))}">⋮⋮</span>
      <span class="ed-thumb sm" ${thumb ? `style="background-image:url('${esc(fileUrl(thumb))}')"` : ""}></span>
      <div class="ed-bt"><b>${esc(locAny(b.title) || T(name))}</b><small>${esc(T(name))}${count ? " · " + esc(count) : ""}${b.hidden ? " · " + esc(T("скрыт")) : ""}</small></div>
      <span class="ed-mini">${rowBtns("blocks", i, n).replace(/^<span class="ed-mini">|<\/span>$/g, "")}</span>
      <label class="sw" title="${esc(T(b.hidden ? "Показать на сайте" : "Скрыть с сайта"))}"><input type="checkbox" data-vis="${i}" ${b.hidden ? "" : "checked"}><i></i></label></div>
    ${open ? `<div class="ed-bb">${blockForm(b, i)}</div>` : ""}</div>`;
}

function edList() {
  const bl = ED.page.blocks || [];
  const heroOpen = ED.open === "hero";
  const canAdd = Object.keys(BLOCK_TYPES).filter(t => !["offers", "visit"].includes(t) || !bl.some(b => b.type === t));
  $("#edlist").innerHTML = `<div class="ed-blk ${heroOpen ? "open" : ""}"><div class="ed-bh" data-open="hero"><span class="ed-grip fixed">★</span>
      <span class="ed-thumb sm" ${ED.page.hero && ED.page.hero.image ? `style="background-image:url('${esc(fileUrl(ED.page.hero.image))}')"` : ""}></span>
      <div class="ed-bt"><b>${esc(T("Первый экран"))}</b><small>${esc(T("Фото, заголовок, цена, кнопка «Записаться» – всегда сверху"))}</small></div></div>
      ${heroOpen ? `<div class="ed-bb">${heroForm()}</div>` : ""}</div>
    ${bl.map((b, i) => blockRow(b, i, bl.length)).join("")}
    <div class="ed-addblk"><span>${esc(T("Добавить блок"))}:</span>${canAdd.map(t => `<button type="button" class="chip" data-addblk="${t}">+ ${esc(T(BLOCK_TYPES[t][0]))}</button>`).join("")}</div>`;
}

function edStatus() {
  const s = $("#edst"); if (!s) return;
  s.className = "ed-st " + (ED.saving ? "" : ED.hasDraft ? "warn" : "ok");
  s.textContent = T(ED.saving || ED.dirty ? "Сохраняем черновик…" : ED.state && ED.state !== "live" ? "Черновик – откроется для всех после проверки командой"
    : ED.hasDraft ? "Есть неопубликованные изменения – клиенты их ещё не видят" : "Всё опубликовано");
  $("#edpub").disabled = !ED.hasDraft || ED.saving || ED.dirty; $("#eddis").disabled = !ED.hasDraft || ED.saving;
  const pill = $(".cab-st"); if (pill) { pill.className = `pill ${ED.hasDraft ? "warn" : "ok"} cab-st`; pill.textContent = T(ED.hasDraft ? "Есть неопубликованные правки" : "Сайт опубликован"); }
}
function edChanged(structural) {
  ED.dirty = true; edStatus();
  if (structural) edList();
  clearTimeout(ED.timer); ED.timer = setTimeout(edSave, structural ? 200 : 900);
}
async function edSave() {
  ED.saving = true; ED.dirty = false; edStatus();
  try { await put("/api/cabinet/landing", {page: ED.page}); ED.hasDraft = true; edReload(); }
  catch (x) { toast(x.message); ED.dirty = true; }
  ED.saving = false; edStatus();
}
// показать в предпросмотре то, что сейчас редактируют (блок или позицию)
function edFocus() {
  const blk = ED.open === "hero" ? "hero" : ED.open != null && ED.page.blocks[ED.open] ? ED.page.blocks[ED.open].id : null;
  if (!blk) return;
  const item = ED.item && ED.open !== "hero" && +ED.item.split(".")[0] === ED.open ? +ED.item.split(".")[1] : null;
  try { ED.frame.contentWindow.postMessage({type: "focus", block: blk, item}, ED.origin); } catch { /* предпросмотр ещё грузится */ }
}
function edReload() { try { ED.frame && ED.frame.contentWindow.postMessage({type: "reload"}, ED.origin); } catch { /* предпросмотр ещё грузится */ } }

// фото: уменьшаем на телефоне/компьютере до 1600 px по большей стороне (JPEG), затем загружаем
async function shrink(file, max = 1600) {
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    if (k === 1 && file.size < 900 * 1024) return file;
    const cv = document.createElement("canvas"); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
    cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
    return await new Promise(ok => cv.toBlob(ok, "image/jpeg", 0.85));
  } finally { URL.revokeObjectURL(url); }
}
async function upload(file) {
  if (!/^image\/(jpeg|png)$/.test(file.type)) { toast(T("Фото: только JPG или PNG")); return null; }
  try { return (await api("/api/cabinet/landing/image", await shrink(file))).url; } catch (x) { toast(x.message); return null; }
}

async function cabSite(el, d) {
  const b = d.business;
  const st = await api("/api/cabinet/site");
  if (st.state === "generating") return wzProgress(el, d);
  const r = await api("/api/cabinet/landing");
  if (WZ.force || (!st.state && !r.page)) { WZ.force = false; return cabWizard(el, d, st); }  // сайта ещё нет – мастер
  ED.page = r.page || defaultPage(b); ED.hasDraft = r.has_draft || !r.page; ED.state = st.state;
  (ED.page.blocks || []).forEach(x => { if (!x.id) x.id = uid(x.type); }); ED.open = null; ED.item = null; ED.dirty = false;
  const pv = await api("/api/cabinet/landing/preview");
  ED.url = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) ? `http://127.0.0.1:8099/?preview=${encodeURIComponent(pv.token)}` : pv.url;
  ED.origin = new URL(ED.url).origin;
  el.innerHTML = `<div class="ed">
    <div class="ed-left">${siteBanner(st)}<div class="ed-top"><div><h2>${esc(T("Мой сайт"))}</h2><p class="muted small">${esc(r.landing_url.replace("https://", ""))} · ${esc(T("блоки идут на сайте в этом порядке – перетаскивайте, включайте и выключайте"))}</p></div>
      <div class="ed-lp" title="${esc(T("Язык, на котором вы сейчас пишете тексты"))}"><span class="muted small">${esc(T("Тексты на языке"))}</span><div id="edlang"></div></div></div>
      <div id="edlist" class="ed-list-wrap"></div></div>
    <aside class="ed-right"><div class="ed-pubbar"><span class="ed-st" id="edst"></span>
        <div class="row"><button type="button" class="btn ghost sm" id="eddis">${esc(T("Отменить изменения"))}</button><button type="button" class="btn sm" id="edpub">${esc(T("Опубликовать"))}</button></div></div>
      <p class="muted small ed-cap">${esc(T("Так видят клиенты (черновик)"))}</p>
      <div class="ed-phone"><iframe id="edframe" src="${esc(ED.url)}" title="${esc(T("Предпросмотр сайта"))}" loading="lazy"></iframe></div>
      <a class="btn ghost sm ed-web" href="${esc(ED.url)}" target="_blank" rel="noopener">${esc(T("Открыть веб-версию"))} ↗</a></aside></div>`;
  ED.frame = $("#edframe");
  ED.frame.onload = () => { try { ED.frame.contentWindow.postMessage({type: "lang", lang: ED.lang}, ED.origin); } catch { /* */ } };
  edList(); edStatus();
  const L = $("#edlist");
  // ввод текста – без перерисовки (фокус не теряется)
  L.addEventListener("input", e => {
    const x = e.target, p = x.dataset.p;
    if (p) { setPath(ED.page, p, x.hasAttribute("data-l") ? locSet(getPath(ED.page, p), x.value) : x.value); return edChanged(false); }
    if (x.dataset.phones) { setPath(ED.page, x.dataset.phones, x.value.split(",").map(s => s.trim()).filter(Boolean)); edChanged(false); }
  });
  L.addEventListener("change", async e => {
    const x = e.target;
    if (x.dataset.vis != null) { ED.page.blocks[+x.dataset.vis].hidden = !x.checked; return edChanged(true); }
    if (x.dataset.bkf) { ED.page.booking = {...(ED.page.booking || {}), [x.dataset.bkf]: x.checked ? undefined : false}; return edChanged(false); }
    if (x.dataset.closed) { const h = getPath(ED.page, x.dataset.closed); if (x.checked) { h[1] = null; h[2] = null; } else { h[1] = "10:00"; h[2] = "19:00"; } return edChanged(true); }
    if (x.dataset.img && x.files[0]) { const u = await upload(x.files[0]); if (u) { setPath(ED.page, x.dataset.img, u); edChanged(true); } }
    if (x.dataset.imgs && x.files.length) { const arr = getPath(ED.page, x.dataset.imgs) || []; for (const f of x.files) { const u = await upload(f); if (u) arr.push(u); } setPath(ED.page, x.dataset.imgs, arr); edChanged(true); }
  });
  L.addEventListener("click", e => {
    const x = e.target.closest("button, [data-open], [data-itm]"); if (!x) return;
    if (x.dataset.mv) { const [p, i, dir] = x.dataset.mv.split("|"); const arr = getPath(ED.page, p), j = +i + +dir; [arr[+i], arr[j]] = [arr[j], arr[+i]];
      if (p === "blocks" && ED.open != null && ED.open !== "hero") ED.open = ED.open === +i ? j : ED.open === j ? +i : ED.open; ED.item = null; return edChanged(true); }
    if (x.dataset.rm) { const [p, i] = x.dataset.rm.split("|"); if (p === "blocks" && !confirm(T("Удалить блок с сайта? Его содержимое пропадёт."))) return;
      getPath(ED.page, p).splice(+i, 1); if (p === "blocks") ED.open = null; ED.item = null; return edChanged(true); }
    if (x.dataset.imgdel) { setPath(ED.page, x.dataset.imgdel, ""); return edChanged(true); }
    if (x.dataset.addtxt) { (getPath(ED.page, x.dataset.addtxt) || setPath(ED.page, x.dataset.addtxt, []) || getPath(ED.page, x.dataset.addtxt)).push({}); return edChanged(true); }
    if (x.dataset.addsched) { const bl = ED.page.blocks[+x.dataset.addsched]; (bl.items ||= []).push({time: {}, name: {}}); return edChanged(true); }
    if (x.dataset.additem) { const bi = +x.dataset.additem; ED.page.blocks[bi].items.push({name: {}, price: "", text: {}}); ED.item = `${bi}.${ED.page.blocks[bi].items.length - 1}`; return edChanged(true); }
    if (x.dataset.addblk) { ED.page.blocks.push(NEW_BLOCK[x.dataset.addblk]()); ED.open = ED.page.blocks.length - 1; ED.item = null; edChanged(true);
      return setTimeout(() => $$(".ed-blk.open")[0]?.scrollIntoView({behavior: "smooth", block: "center"}), 50); }
    if (x.dataset.itm && !e.target.closest(".ed-mini")) { ED.item = ED.item === x.dataset.itm ? null : x.dataset.itm; edList(); return edFocus(); }
    if (x.dataset.open != null && !e.target.closest(".ed-mini, .sw")) { const k = x.dataset.open === "hero" ? "hero" : +x.dataset.open; ED.open = ED.open === k ? null : k; ED.item = null; edList(); edFocus(); }
  });
  // перетаскивание блоков (компьютер); на телефоне – стрелки ↑↓
  let dragFrom = null;
  L.addEventListener("dragstart", e => { const r = e.target.closest(".ed-blk[data-bi]"); if (!r) return; dragFrom = +r.dataset.bi; r.classList.add("drag"); e.dataTransfer.effectAllowed = "move"; });
  L.addEventListener("dragover", e => { if (dragFrom == null) return; const r = e.target.closest(".ed-blk[data-bi]"); if (r) { e.preventDefault(); $$(".ed-blk.over", L).forEach(x => x.classList.remove("over")); r.classList.add("over"); } });
  L.addEventListener("dragend", () => { dragFrom = null; $$(".ed-blk.drag, .ed-blk.over", L).forEach(x => x.classList.remove("drag", "over")); });
  L.addEventListener("drop", e => { const r = e.target.closest(".ed-blk[data-bi]"); if (dragFrom == null || !r) return; e.preventDefault();
    const to = +r.dataset.bi, [m] = ED.page.blocks.splice(dragFrom, 1); ED.page.blocks.splice(to, 0, m); ED.open = null; dragFrom = null; edChanged(true); });
  const pickEdLang = l => { ED.lang = l; drawLangPick($("#edlang"), ED.lang, pickEdLang); edList();
    try { ED.frame.contentWindow.postMessage({type: "lang", lang: ED.lang}, ED.origin); } catch { /* */ } };
  drawLangPick($("#edlang"), ED.lang, pickEdLang);
  if (st.state !== "live") { $("#edpub").hidden = true; $("#eddis").hidden = true; }  // до одобрения публикует команда
  if ($("#wzregen")) $("#wzregen").onclick = () => { if (ED.dirty) edSave(); WZ.force = true; WZ.step = 1; cabSite(el, d); };
  if ($("#wzresub")) $("#wzresub").onclick = async e => { if (ED.dirty) await edSave();
    await busy(e.target, async () => { try { await api("/api/cabinet/site/resubmit", {}); toast(T("Отправили на проверку")); cabSite(el, d); } catch (x) { toast(T(x.message)); } }); };
  $("#edpub").onclick = async e => { if (ED.dirty) await edSave(); await busy(e.target, async () => { await api("/api/cabinet/landing/publish", {}); ED.hasDraft = false; edStatus(); toast(T("Опубликовано – клиенты видят новую версию")); }); };
  $("#eddis").onclick = async () => { if (!confirm(T("Отменить все неопубликованные изменения? Сайт останется как сейчас у клиентов."))) return;
    await api("/api/cabinet/landing/discard", {}); clearTimeout(ED.timer); const r2 = await api("/api/cabinet/landing"); ED.page = r2.page || defaultPage(b); ED.hasDraft = r2.has_draft; ED.dirty = false; edList(); edStatus(); edReload(); };
  // не потерять несохранённое при уходе со страницы
  addEventListener("beforeunload", e => { if (ED.dirty) { edSave(); e.preventDefault(); } }, {once: true});
}

/* ─── мастер «Мой сайт»: источники → настройки → создание (прогресс) ─── */
const WZ = {step: 1, s: null, form: {}, timer: 0};
const WZ_STAGES = {read: "Читаем сайт и страницы в сторах", photos: "Собираем фото и логотип", write: "Пишем тексты по вашим данным",
  translate: "Переводим на греческий и русский", check: "Проверяем: факты только из ваших источников, без шаблонных фраз", build: "Собираем страницу и окно «установить на телефон»"};
const WZ_ACTIONS = [["book", "Записаться"], ["call", "Позвонить"], ["route", "Маршрут"], ["app", "Скачать приложение"], ["buy", "Купить онлайн"]];
const WZ_STYLES = [["logo", "Как логотип", "linear-gradient(135deg,#86BBEA,#4B4FC9)"], ["dark", "Тёмный", "linear-gradient(135deg,#1c1c1e,#3a3a44)"], ["warm", "Тёплый", "linear-gradient(135deg,#5a3a22,#E9C79A)"]];

function wzSteps(n) {
  return `<div class="wz-steps">${["Источники", "Настройки", "Создание"].map((x, i) => `<b class="${i + 1 < n ? "done" : i + 1 === n ? "on" : ""}">${i + 1 < n ? "✓" : i + 1} ${esc(T(x))}</b>`).join("")}</div>`;
}
function wzLimit(s) {
  const left = s.limit.max - s.limit.used;
  return `<span class="muted small">${esc(T("Генераций в этом месяце: {u} из {m}", {u: left, m: s.limit.max}))}</span>`;
}

async function cabWizard(el, d, s) {
  const b = d.business, src = s.src || {}, st = src.settings || {};
  WZ.s = s;
  WZ.form = {website: src.website || s.card.website || "", ios: src.ios || s.card.ios || "", android: src.android || s.card.android || "",
    instagram: src.instagram || "", facebook: src.facebook || src.tiktok || "", about: src.about || "", files: src.files || [],
    action: st.action || (src.ios || s.card.ios || s.card.android ? "app" : "book"), style: st.style || "logo", subdomain: s.subdomain || s.suggest, buy_url: st.buy_url || "", ...WZ.keep};
  WZ.keep = null;
  if (s.limit.used >= s.limit.max) {
    el.innerHTML = `<section class="panel" style="max-width:720px"><h2>${esc(T("Генерации на этот месяц закончились"))}</h2>
      <p class="lead small">${esc(T("Сайт можно поправить в редакторе. Новые генерации появятся с 1-го числа – или перейдите на тариф выше во вкладке «Тариф и оплата»."))}</p></section>`;
    return;
  }
  (WZ.step === 2 ? wzStep2 : wzStep1)(el, d);
}

function wzStep1(el, d) {
  const f = WZ.form, s = WZ.s;
  const inp = (k, label, ph, ic, color) => `<label class="field"><span>${esc(T(label))}</span><div class="wz-inp"><span class="wz-ic" style="background:${color}">${ic}</span>
    <input class="inp" name="${k}" value="${esc(f[k])}" placeholder="${esc(ph)}" inputmode="url" autocomplete="off"></div></label>`;
  el.innerHTML = `<section class="panel wz">
    <div><h2>${esc(T("Создадим сайт-приложение для «{b}»", {b: d.business.name}))}</h2>
      <p class="lead small">${esc(T("Дайте ссылки, которые у вас уже есть, – соберём из них сайт на {d}. Чем больше источников, тем точнее результат.", {d: s.domain}))}</p></div>
    ${wzSteps(1)}
    <form id="wz1" class="form wz-form">
      ${inp("website", "Ваш сайт", "https://…", "🌐", "#60657F")}
      <div class="wz-two">${inp("ios", "App Store", "apps.apple.com/…", "", "#111")}${inp("android", "Google Play", "play.google.com/…", "▶", "#34A853")}</div>
      <div class="wz-two">${inp("instagram", "Instagram", "instagram.com/…", "◎", "#E1306C")}${inp("facebook", "Facebook или TikTok", T("необязательно"), "f", "#1877F2")}</div>
      <label class="field"><span>${esc(T("Пара слов о вас своими словами"))} <small class="muted">(${esc(T("необязательно"))})</small></span>
        <textarea class="ta" name="about" maxlength="3000" placeholder="${esc(T("Что вы делаете, для кого, чем отличаетесь, цены, часы работы…"))}">${esc(f.about)}</textarea></label>
      <div class="wz-drop" id="wzdrop"><p>${esc(T("Перетащите фото, меню или прайс (JPG, PNG, WebP, PDF) – или"))} <label class="wz-pick">${esc(T("выберите файлы"))}<input type="file" id="wzfile" multiple accept="image/jpeg,image/png,image/webp,application/pdf" hidden></label></p>
        <div class="wz-thumbs" id="wzthumbs"></div></div>
      <p class="note small">${esc(T("Instagram не даёт роботам читать профиль – если он важен, вставьте описание выше и загрузите 3–6 фото."))}</p>
      <p class="msg" id="wzm"></p>
      <div class="wz-bar">${wzLimit(s)}<button class="btn">${esc(T("Дальше"))} →</button></div></form></section>`;
  const thumbs = () => { $("#wzthumbs").innerHTML = f.files.map(n => `<span class="wz-th">${/\.pdf$/.test(n) ? `<i>PDF</i>` : `<img src="${esc(API + "/files/" + n)}" alt="">`}<button type="button" data-rm="${esc(n)}" aria-label="${esc(T("Убрать"))}">×</button></span>`).join(""); };
  thumbs();
  const sendFiles = async list => {
    for (const file of list) {
      try {
        const blob = /^image\/(jpeg|png|webp)$/.test(file.type) ? await shrink(file, 2000) : file;
        const j = await api("/api/cabinet/site/file", blob);
        f.files.push(j.name); thumbs();
      } catch (x) { $("#wzm").textContent = T(x.message); }
    }
  };
  $("#wzfile").onchange = e => sendFiles([...e.target.files]);
  const dz = $("#wzdrop");
  dz.ondragover = e => { e.preventDefault(); dz.classList.add("over"); };
  dz.ondragleave = () => dz.classList.remove("over");
  dz.ondrop = e => { e.preventDefault(); dz.classList.remove("over"); sendFiles([...e.dataTransfer.files]); };
  $("#wzthumbs").onclick = async e => { const x = e.target.closest("[data-rm]"); if (!x) return; const r = await api("/api/cabinet/site/file/remove", {name: x.dataset.rm}); f.files = r.files; thumbs(); };
  $("#wz1").onsubmit = e => {
    e.preventDefault();
    Object.assign(f, Object.fromEntries(new FormData(e.target)));
    if (!(f.website || f.ios || f.android || f.about.trim().length >= 60 || f.files.length)) { $("#wzm").textContent = T("Дайте хотя бы один источник: сайт, приложение в сторе, пару абзацев о себе или фото"); return; }
    if (f.ios || f.android) f.action = f.action === "book" && !WZ.s.src.settings ? "app" : f.action;
    const chk = {website: f.website, ios: f.ios, android: f.android, instagram: f.instagram};
    if (/tiktok\.com/i.test(f.facebook)) chk.tiktok = f.facebook; else chk.facebook = f.facebook;
    const btn = e.target.querySelector("button.btn");
    busy(btn, async () => {
      try { await api("/api/cabinet/site/check", chk); WZ.step = 2; wzStep2(el, d); }
      catch (x) { $("#wzm").textContent = T(x.message); }
    });
  };
}

function wzStep2(el, d) {
  const f = WZ.form, s = WZ.s, published = !!s.landing_url;
  el.innerHTML = `<section class="panel wz">
    <div><h2>${esc(T("Настройки сайта"))}</h2><p class="lead small">${esc(T("Всё можно поменять и после создания."))}</p></div>
    ${wzSteps(2)}
    <form id="wz2" class="form wz-form">
      <div class="field"><span>${esc(T("Главная кнопка на сайте"))}</span><div class="wz-seg" id="wzact">${WZ_ACTIONS.map(([k, n]) => `<button type="button" data-v="${k}" class="${f.action === k ? "on" : ""}">${esc(T(n))}</button>`).join("")}</div></div>
      <label class="field" id="wzbuy" ${f.action === "buy" ? "" : "hidden"}><span>${esc(T("Ссылка на ваш интернет-магазин"))}</span><input class="inp" name="buy_url" value="${esc(f.buy_url)}" placeholder="https://…"></label>
      <div class="field"><span>${esc(T("Языки"))}</span><div class="wz-seg"><b class="on">✓ English</b><b class="on">✓ Ελληνικά</b><b class="on">✓ Русский</b></div>
        <small>${esc(T("Английский – основной, переводы делаем сами, вы проверите в черновике."))}</small></div>
      <div class="field"><span>${esc(T("Стиль"))}</span><div class="wz-styles" id="wzsty">${WZ_STYLES.map(([k, n, bg]) => `<button type="button" data-v="${k}" class="${f.style === k ? "on" : ""}"><i style="background:${bg}"></i><span>${esc(T(n))}</span></button>`).join("")}</div>
        <small>${esc(T("«Как логотип» – цвета возьмём из вашего логотипа."))}</small></div>
      <label class="field"><span>${esc(T("Адрес сайта"))}</span><div class="wz-sub" id="wzsubbox"><input name="subdomain" id="wzsub" value="${esc(f.subdomain)}" autocomplete="off" autocapitalize="none" spellcheck="false" ${published ? "readonly" : ""}><span>.${esc(s.domain)}</span></div>
        <small id="wzsubm">${esc(T(published ? "Адрес опубликованного сайта меняет команда – напишите в поддержку." : "Латиница, цифры и дефис – предложили по названию, можно поменять."))}</small></label>
      <p class="msg" id="wzm"></p>
      <div class="wz-bar"><button type="button" class="btn ghost" id="wzback">← ${esc(T("Назад"))}</button><button class="btn" id="wzgo">✨ ${esc(T("Создать сайт"))}</button></div></form></section>`;
  $("#wzact").onclick = e => { const x = e.target.closest("[data-v]"); if (!x) return; f.action = x.dataset.v; $$("#wzact button").forEach(y => y.classList.toggle("on", y === x)); $("#wzbuy").hidden = f.action !== "buy"; };
  $("#wzsty").onclick = e => { const x = e.target.closest("[data-v]"); if (!x) return; f.style = x.dataset.v; $$("#wzsty button").forEach(y => y.classList.toggle("on", y === x)); };
  let tm = 0;
  const check = async () => {
    const v = $("#wzsub").value.trim().toLowerCase(); f.subdomain = v;
    const r = await api("/api/cabinet/site/subdomain?name=" + encodeURIComponent(v)).catch(() => ({ok: false}));
    $("#wzsubbox").className = "wz-sub " + (r.ok ? "ok" : "bad");
    $("#wzsubm").className = r.ok ? "ok-t" : "bad-t";
    $("#wzsubm").textContent = r.ok ? T("✓ Свободен") : T(r.error || "Проверьте адрес");
  };
  if (!published) { $("#wzsub").oninput = () => { clearTimeout(tm); tm = setTimeout(check, 350); }; check(); }
  $("#wzback").onclick = () => { f.buy_url = $("#wz2").buy_url.value; WZ.step = 1; wzStep1(el, d); };
  $("#wz2").onsubmit = async e => {
    e.preventDefault(); f.buy_url = e.target.buy_url.value;
    const body = {website: f.website, ios: f.ios, android: f.android, instagram: f.instagram, about: f.about, action: f.action, style: f.style, subdomain: f.subdomain, buy_url: f.buy_url};
    if (/tiktok\.com/i.test(f.facebook)) body.tiktok = f.facebook; else body.facebook = f.facebook;
    await busy($("#wzgo"), async () => {
      try { await api("/api/cabinet/site/generate", body); WZ.step = 1; wzProgress(el, d); }
      catch (x) { $("#wzm").textContent = T(x.message); }
    });
  };
}

async function wzProgress(el, d) {
  clearTimeout(WZ.timer);
  if (!el.isConnected) return;
  const s = await api("/api/cabinet/site").catch(() => null);
  if (!s || !el.isConnected) return;
  const j = s.job || {detail: {}}, det = j.detail || {}, stages = det.stages || Object.keys(WZ_STAGES).map(k => ({k, state: "wait", info: ""}));
  if (s.state !== "generating" && j.status === "done") { toast(T("Сайт создан – посмотрите черновик")); return cabSite(el, d); }
  const failed = j.status === "failed";
  el.innerHTML = `<section class="panel wz">
    <div><h2>${esc(T(failed ? "Не получилось создать сайт" : "Создаём ваш сайт…"))}</h2>
      <p class="lead small">${esc(T(failed ? j.error || "Попробуйте ещё раз" : "Обычно 1–3 минуты. Можно закрыть вкладку – пришлём письмо, когда будет готово."))}</p></div>
    ${wzSteps(3)}
    <div class="wz-prog"><div class="wz-bar-p"><i style="width:${det.percent || 2}%"></i></div><b>${det.percent || 0}%</b></div>
    <div class="wz-stages">${stages.map((x, i) => `<div class="wz-st ${x.state}"><span class="wz-dot">${x.state === "done" ? "✓" : x.state === "fail" ? "!" : x.state === "run" ? "" : i + 1}</span>
      <span>${esc(T(WZ_STAGES[x.k] || x.k))}</span>${x.info ? `<small>${esc(x.info)}</small>` : ""}</div>`).join("")}</div>
    ${failed ? `<div class="wz-bar"><span class="muted small">${esc(T("Эта попытка не списана из лимита."))}</span><button type="button" class="btn" id="wzagain">${esc(T("Попробовать ещё раз"))}</button></div>`
      : `<p class="note small">💡 ${esc(T("Пока ждёте: на сайте будут кнопки звонка, маршрута и записи, а клиенты смогут поставить его на экран телефона как приложение – без App Store."))}</p>`}</section>`;
  if (failed) { $("#wzagain").onclick = () => { WZ.step = 2; cabWizard(el, d, s); }; return; }
  WZ.timer = setTimeout(() => wzProgress(el, d), 2000);
}

// плашка над редактором: на проверке / нужно поправить / что проверить глазами; «Пересоздать»
function siteBanner(s) {
  const left = s.limit.max - s.limit.used;
  const chk = s.check && s.check.length ? `<details class="wz-check"${s.state === "review" ? " open" : ""}><summary>${esc(T("Что проверить глазами"))} (${s.check.length})</summary><ul>${s.check.map(x => `<li>${esc(x)}</li>`).join("")}</ul></details>` : "";
  const regen = `<button type="button" class="btn ghost sm" id="wzregen" ${left > 0 ? "" : "disabled"}>↻ ${esc(T("Пересоздать"))} <span class="muted">(${left} ${esc(T("из"))} ${s.limit.max})</span></button>`;
  if (s.state === "review") return `<div class="wz-ban warn"><div><b>${esc(T("На проверке у команды"))}</b><p>${esc(T("Посмотрите черновик и поправьте что нужно. Обычно проверяем за день – пришлём письмо, когда сайт откроется для всех."))}</p></div>${regen}</div>${chk}`;
  if (s.state === "rejected") return `<div class="wz-ban bad"><div><b>${esc(T("Команда просит поправить"))}</b><p>${esc(s.note)}</p></div><div class="row">${regen}<button type="button" class="btn sm" id="wzresub">${esc(T("Отправить на проверку"))}</button></div></div>${chk}`;
  return s.state === "live" ? `<div class="wz-ban"><div class="muted small">${esc(T("Хотите собрать сайт заново из источников?"))}</div>${regen}</div>` : "";
}
