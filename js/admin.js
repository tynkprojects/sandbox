/* Песочница: админка владельцев — обзор, бизнесы, акции, заявки, приглашения, обращения, настройки. */
"use strict";
const BIZ_ST = {pending: ["warn", "На проверке"], active: ["ok", "В каталоге"], blocked: ["bad", "Заблокирован"]};

ROUTES.admin = async (view, [tab]) => {
  const me = S.meta.me;
  if (!me) return go("#/login");
  if (me.role !== "owner") return go("#/cabinet");
  tab = tab || "overview";
  const ov = await api("/api/admin/overview");
  view.innerHTML = `<section class="hero"><div><h1>Админка Песочницы</h1><p class="lead">Все участники, акции и обращения · ${esc(me.email)}</p></div>
      <button class="btn ghost sm" id="out">Выйти</button></section>
    ${tabs("admin", [["overview", "Обзор"], ["businesses", "Бизнесы", ov.businesses.pending], ["offers", "Акции"], ["bookings", "Заявки"],
      ["referrals", "Приглашения"], ["support", "Обращения", ov.support_open], ["settings", "Настройки"]], tab)}
    <div id="tab"><div class="loading">Загружаем…</div></div>`;
  $("#out").onclick = async () => { await api("/api/auth/logout", {}); go("#/"); };
  const T = {overview: admOverview, businesses: admBusinesses, offers: admOffers, bookings: admBookings, referrals: admReferrals,
    support: admSupport, settings: admSettings}[tab] || admOverview;
  await T($("#tab"), ov);
};

function admOverview(el, ov) {
  const k = (n, label) => `<div class="kpi"><small>${esc(label)}</small><b>${n}</b></div>`;
  el.innerHTML = `<div class="kpis">${k(ov.businesses.active, "Бизнесов в каталоге")}${k(ov.businesses.pending, "Ждут проверки")}${k(ov.new_week, "Новых за 7 дней")}
      ${k(ov.offers_live, "Активных акций")}${k(ov.bookings_week, "Заявок за 7 дней")}${k(ov.invited, "Пришли по приглашению")}${k(ov.support_open, "Открытых обращений")}</div>
    ${ov.businesses.pending ? `<p class="note" style="margin-bottom:16px">${ov.businesses.pending} ${plural(ov.businesses.pending, "бизнес ждёт", "бизнеса ждут", "бизнесов ждут")} проверки — <a href="#/admin/businesses">открыть</a>.</p>` : ""}
    <section class="panel"><h2>Последние события</h2>
      <ul class="log" style="margin-top:8px">${ov.log.map(l => `<li><time>${esc(fmtDate(l.at))}</time><span>${esc(l.action)}${l.name ? ` <span class="muted">· ${esc(l.name)}</span>` : ""}</span></li>`).join("")
        || `<li class="muted">Пока событий нет</li>`}</ul></section>`;
}

async function admBusinesses(el) {
  const d = await api("/api/admin/businesses");
  let filter = "all";
  const draw = () => {
    const items = d.items.filter(b => filter === "all" || b.status === filter);
    $("#bl").innerHTML = items.map(b => `<div class="item stack" data-id="${b.id}">
      <div><div class="bhead">${logoHtml(b)}<div><b>${esc(b.name)}</b> <span class="pill ${BIZ_ST[b.status][0]}">${BIZ_ST[b.status][1]}</span>${b.paused ? ` <span class="pill">на паузе</span>` : ""}${b.featured ? ` <span class="pill warn">★</span>` : ""}
        <span class="muted small" style="display:block">${esc(b.category)}${b.city ? " · " + esc(b.city) : ""}</span></div></div>
        <p class="muted small">${esc(b.person)} · ${esc(b.login)} · с ${esc(fmtDate(b.created))}${b.last_login ? " · вход " + esc(fmtDate(b.last_login)) : ""}</p>
        <p class="small">Акций: ${b.offers} · заявок: ${b.bookings} · пригласил: ${b.invited}${b.ref_name ? ` · пришёл от «${esc(b.ref_name)}»` : ""}</p></div>
      <div class="row">
        <a class="btn ghost sm" href="#/b/${encodeURIComponent(b.slug)}">Страница</a>
        ${b.status !== "active" ? `<button class="btn sm" data-st="active">${b.status === "pending" ? "Одобрить" : "Разблокировать"}</button>` : ""}
        ${b.status !== "blocked" ? `<button class="btn danger sm" data-st="blocked">Заблокировать</button>` : ""}
        <button class="btn ghost sm" data-feat>${b.featured ? "Убрать ★" : "★ Рекомендовать"}</button>
        <button class="btn ghost sm" data-reset>Ссылка на пароль</button>
      </div></div>`).join("") || `<div class="empty"><h3>Здесь пока никого</h3><p>Когда бизнесы зарегистрируются, они появятся в этом списке.</p></div>`;
    $$("#bl .item[data-id]").forEach(row => {
      const b = d.items.find(x => x.id === +row.dataset.id);
      $$("[data-st]", row).forEach(btn => btn.onclick = async () => {
        if (btn.dataset.st === "blocked" && !confirm(`Заблокировать «${b.name}»? Карточка исчезнет из каталога, вход в кабинет закроется.`)) return;
        await put(`/api/admin/businesses/${b.id}`, {status: btn.dataset.st}); render();
      });
      $("[data-feat]", row).onclick = async () => { await put(`/api/admin/businesses/${b.id}`, {featured: !b.featured}); render(); };
      $("[data-reset]", row).onclick = async () => {
        const r = await api(`/api/admin/businesses/${b.id}/reset`, {});
        row.insertAdjacentHTML("beforeend", `<div class="copy" style="flex-basis:100%"><input class="inp" value="${esc(r.link)}" readonly><button class="btn sm">Скопировать</button></div>
          <p class="muted small" style="flex-basis:100%;margin:0">Разовая ссылка на 3 дня — отправьте её владельцу бизнеса. Старый пароль перестанет работать, когда он задаст новый.</p>`);
        const box = row.querySelector(".copy:last-of-type"); $("button", box).onclick = () => copy(r.link, $("input", box));
      };
    });
  };
  el.innerHTML = `<div class="row" style="margin-bottom:12px"><div class="seg" id="bf">${[["all", "Все"], ["pending", "На проверке"], ["active", "В каталоге"], ["blocked", "Заблокированы"]]
    .map(([k, n]) => `<button data-f="${k}" class="${k === filter ? "on" : ""}">${n}</button>`).join("")}</div></div><div class="list" id="bl"></div>`;
  $$("#bf button").forEach(b => b.onclick = () => { filter = b.dataset.f; $$("#bf button").forEach(x => x.classList.toggle("on", x === b)); draw(); });
  draw();
}

async function admOffers(el) {
  const d = await api("/api/admin/offers");
  el.innerHTML = `<p class="muted" style="margin:0 0 12px">Все акции участников. Неподходящую можно скрыть — бизнес увидит пометку «Скрыта командой».</p>
    <div class="list">${d.items.map(o => `<div class="item" data-id="${o.id}"><div><b>${esc(o.title)}</b> ${o.price ? `<span class="pill warn">${esc(o.price)}</span>` : ""}
      ${o.hidden ? `<span class="pill bad">скрыта</span>` : o.expired ? `<span class="pill">закончилась</span>` : o.active ? `<span class="pill ok">видна</span>` : `<span class="pill">выключена</span>`}
      <p class="small"><a href="#/b/${encodeURIComponent(o.slug)}">${esc(o.biz)}</a>${o.until ? " · до " + esc(fmtDay(o.until)) : ""}</p>${o.text ? `<p>${esc(o.text)}</p>` : ""}</div>
      <button class="btn ${o.hidden ? "ghost" : "danger"} sm" data-h="${o.hidden ? 0 : 1}">${o.hidden ? "Показать снова" : "Скрыть"}</button></div>`).join("")
      || `<div class="empty"><h3>Акций пока нет</h3></div>`}</div>`;
  $$(".item[data-id]", el).forEach(row => $("[data-h]", row).onclick = async e => { await put(`/api/admin/offers/${row.dataset.id}`, {hidden: e.target.dataset.h === "1"}); render(); });
}

async function admBookings(el) {
  const d = await api("/api/admin/bookings");
  const by = {};
  d.items.forEach(r => { (by[r.slug] = by[r.slug] || {biz: r.biz, slug: r.slug, last: 0, n: {}}); by[r.slug].n[r.status] = r.n; by[r.slug].last = Math.max(by[r.slug].last, r.last); });
  const rows = Object.values(by).sort((a, b) => b.last - a.last);
  el.innerHTML = `<p class="muted" style="margin:0 0 12px">Сколько заявок получили бизнесы. Имена и телефоны клиентов видит только сам бизнес.</p>
    <div class="list">${rows.map(r => `<div class="item"><div><a href="#/b/${encodeURIComponent(r.slug)}"><b>${esc(r.biz)}</b></a><p class="muted small">Последняя: ${esc(fmtDate(r.last))}</p></div>
      <div class="row">${BK_STATUS.map(([s, n]) => r.n[s] ? `<span class="pill ${s === "new" ? "warn" : s === "declined" ? "bad" : "ok"}">${n}: ${r.n[s]}</span>` : "").join("")}</div></div>`).join("")
      || `<div class="empty"><h3>Заявок пока нет</h3></div>`}</div>`;
}

async function admReferrals(el) {
  const d = await api("/api/admin/businesses");
  const top = d.items.filter(b => b.invited).sort((a, b) => b.invited - a.invited);
  const came = d.items.filter(b => b.ref_name);
  el.innerHTML = `<div class="cols" style="margin-top:0"><section class="panel"><h2>Кто приглашает</h2>
      <div class="list" style="margin-top:12px">${top.map(b => `<div class="item"><div><b>${esc(b.name)}</b><p class="muted small">код ${esc(b.ref_code)}</p></div><span class="pill acc">${b.invited} ${plural(b.invited, "бизнес", "бизнеса", "бизнесов")}</span></div>`).join("")
        || `<p class="muted" style="margin:0">Пока никто не пригласил.</p>`}</div></section>
    <section class="panel"><h2>Пришли по приглашению: ${came.length}</h2>
      <div class="list" style="margin-top:12px">${came.map(b => `<div class="item"><div><b>${esc(b.name)}</b><p class="muted small">от «${esc(b.ref_name)}» · ${esc(fmtDate(b.created))}</p></div><span class="pill ${BIZ_ST[b.status][0]}">${BIZ_ST[b.status][1]}</span></div>`).join("")
        || `<p class="muted" style="margin:0">Пока никого.</p>`}</div></section></div>
    <p class="muted small" style="margin-top:12px">Условия бонусов для участников — во вкладке «Настройки».</p>`;
}

async function admSupport(el) {
  const d = await api("/api/admin/support");
  el.innerHTML = `<div class="list">${d.items.map(s => `<div class="item" data-id="${s.id}" style="${s.done ? "opacity:.6" : ""}"><div>
      <b>${esc(s.who || s.contact || "Без контакта")}</b>${s.who && s.contact ? ` <span class="muted">· ${esc(s.contact)}</span>` : ""}
      <p class="muted small">${esc(fmtDate(s.created))}${s.page ? " · страница " + esc(s.page) : ""}</p><p>${esc(s.text)}</p></div>
      <button class="btn ${s.done ? "ghost" : ""} sm" data-d="${s.done ? 0 : 1}">${s.done ? "Вернуть в работу" : "Готово"}</button></div>`).join("")
    || `<div class="empty"><h3>Обращений нет</h3><p>Сообщения из кнопки «Поддержка» появятся здесь.</p></div>`}</div>`;
  $$(".item[data-id]", el).forEach(row => $("[data-d]", row).onclick = async e => { await put(`/api/admin/support/${row.dataset.id}`, {done: e.target.dataset.d === "1"}); render(); });
}

async function admSettings(el) {
  const s = await api("/api/admin/settings");
  el.innerHTML = `<form class="panel form" id="sf" style="max-width:640px">
    <label class="ck"><input type="checkbox" name="moderation" ${s.moderation ? "checked" : ""}> <span><b>Проверять новые бизнесы</b><br><span class="muted small">Новая карточка попадёт в каталог только после «Одобрить». Если выключить — сразу.</span></span></label>
    <label class="field"><span>Условия приглашений</span><textarea class="ta" name="ref_text" maxlength="1000">${esc(s.ref_text)}</textarea><small>Этот текст участники видят во вкладке «Приглашения». Пишите только то, что действительно выполните.</small></label>
    <p class="msg" id="sm"></p><div class="row"><button class="btn">Сохранить</button></div></form>`;
  $("#sf").onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    try { await put("/api/admin/settings", {moderation: f.has("moderation"), ref_text: f.get("ref_text")}); say($("#sm"), "Сохранено", true); }
    catch (x) { say($("#sm"), x.message); }
  };
}
