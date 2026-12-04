/* Песочница: админка владельцев – обзор, бизнесы, акции, заявки, приглашения, обращения, настройки. */
"use strict";
const BIZ_ST = {pending: ["warn", "На проверке"], active: ["ok", "В каталоге"], blocked: ["bad", "Заблокирован"]};
const bizPill = s => `<span class="pill ${BIZ_ST[s][0]}">${esc(T(BIZ_ST[s][1]))}</span>`;

ROUTES.admin = async (view, [tab, sub, sub2]) => {
  const me = S.meta.me;
  if (!me) return go("#/login", true);
  if (me.role !== "owner") return go("#/cabinet", true);
  tab = tab || "businesses";  // 04.12, Николай: Админка открывается на «Бизнесах», вкладка – крайняя слева
  if (tab === "applications" && sub) return admFounder(view, sub);
  if (tab === "businesses" && sub && sub2 === "history") return admHistory(view, sub);  // архив событий бизнеса – отдельной страницей  // карточка заявки / новый фаундер – отдельной страницей
  const ov = await api("/api/admin/overview");
  view.innerHTML = `${backBar()}<section class="hero"><div><h1>${esc(T("Админка Песочницы"))}</h1><p class="lead">${esc(T("Все участники, акции и обращения"))} · ${esc(me.email)}</p></div>
      <button class="btn ghost sm" id="out">${esc(T("Выйти"))}</button></section>
    ${tabs("admin", [["businesses", T("Бизнесы"), ov.businesses.pending, ov.counts.businesses], ["overview", T("Обзор")], ["applications", T("Запросы"), ov.applications_new, ov.counts.applications], ["sites", T("Сайты"), ov.sites_review, ov.counts.sites],
      ["offers", T("Акции"), 0, ov.counts.offers], ["bookings", T("Записи"), 0, ov.counts.bookings], ["reviews", T("Отзывы"), 0, ov.counts.reviews],
      ["referrals", T("Приглашения"), 0, ov.counts.referrals], ["support", T("Обращения"), ov.support_open, ov.counts.support], ["plans", T("Тарифы"), 0, S.meta.plans.length], ["stats", T("Аналитика")], ["settings", T("Настройки")]], tab)}
    <div id="tab"><div class="loading">${esc(T("Загружаем…"))}</div></div>`;
  $("#out").onclick = async () => { await api("/api/auth/logout", {}); go("#/"); };
  const fn = {overview: admOverview, applications: admApplications, businesses: admBusinesses, offers: admOffers, bookings: admBookings, reviews: admReviews, referrals: admReferrals,
    support: admSupport, plans: admPlans, stats: admStats, settings: admSettings, sites: admSites}[tab] || admOverview;
  await fn($("#tab"), ov);
};

/* событие журнала: {"k": русский шаблон, "v": значения}; старые записи – просто текст */
function logText(a) {
  try { const e = JSON.parse(a); if (e && e.k) return T(e.k, e.v); } catch { /* старый формат */ }
  return a;
}

function admOverview(el, ov) {
  // плотная строка цифр: число + подпись, нажатие ведёт в раздел; нули приглушены, новые запросы подсвечены
  const k = (n, label, tab, hot) => `<a class="kpi${n ? "" : " zero"}${hot && n ? " hot" : ""}" href="#/admin/${tab}"><b>${n}</b><small>${esc(T(label))}</small></a>`;
  el.innerHTML = `<div class="kpis">${k(ov.applications_new, "Новых запросов на размещение", "applications", true)}${k(ov.businesses.active, "Бизнесов в каталоге", "businesses")}${k(ov.new_week, "Новых за 7 дней", "businesses")}
      ${k(ov.offers_live, "Активных акций", "offers")}${k(ov.bookings_week, "Заявок за 7 дней", "bookings")}${k(ov.reviews_week, "Отзывов за 7 дней", "reviews")}${k(ov.customers, "Покупателей с профилем", "reviews")}
      ${k(ov.invited, "Пришли по приглашению", "referrals")}${k(ov.support_open, "Открытых обращений", "support", true)}</div>
    <section class="panel"><h2>${esc(T("Последние события"))}</h2>
      <ul class="log" style="margin-top:8px">${ov.log.map(l => `<li><time>${esc(fmtDate(l.at))}</time><span>${esc(logText(l.action))}${l.name ? ` <span class="muted">· ${esc(l.name)}</span>` : ""}</span></li>`).join("")
        || `<li class="muted">${esc(T("Пока событий нет"))}</li>`}</ul></section>`;
}

/* Бизнесы: поиск, фильтры (статус, тариф, оплата, категория, место, ★) и сортировка. Счётчик у каждого варианта – сколько будет,
   если выбрать его при остальных фильтрах. Выбор фильтров переживает перерисовку и смену языка */
const BIZ_STATE = {live: ["ok", "В каталоге"], draft: ["warn", "Черновик: нет описания"], paused: ["", "На паузе"], suspended: ["bad", "Приостановлен: не оплачен"],
  pending: ["warn", "На проверке"], blocked: ["bad", "Заблокирован"]};
const BIZ_PAY = {paid: ["ok", "Оплачено"], failed: ["warn", "Списание не прошло"], overdue: ["bad", "Просрочено"], due: ["warn", "Ждёт оплаты"], unpaid: ["", "Не оплачен, без срока"], free: ["", "Без оплаты"]};
const statePill = b => `<span class="pill ${BIZ_STATE[b.state][0]}">${esc(T(BIZ_STATE[b.state][1]))}</span>`;
const payPill = b => b.pay === "free" || b.pay === "overdue" ? "" : ` <span class="pill ${BIZ_PAY[b.pay][0]}">${esc(b.pay === "due" && b.pay_due
  ? T("Оплатить до {d}", {d: fmtDay(new Date(b.pay_due * 1000).toISOString().slice(0, 10))}) : T(BIZ_PAY[b.pay][1]))}</span>`;
const BF0 = {q: "", state: "all", plan: "all", pay: "all", cat: "", place: "", star: false, sort: "new"};
let BF = {...BF0};
const BIZ_SORT = [["new", "Сначала новые"], ["old", "Сначала старые"], ["name", "По названию"], ["login", "По последнему входу"], ["offers", "По числу акций"], ["bookings", "По числу заявок"], ["due", "По сроку оплаты"]];
async function admBusinesses(el) {
  const d = await api("/api/admin/businesses");
  const places = b => [...b.locations.map(l => l.country), ...(b.online ? ["online"] : [])];
  const text = b => [b.name, b.person, b.login, b.short, catName(b.category), ...b.locations.map(l => l.city)].join(" ").toLowerCase();
  const pass = (b, skip) => (skip === "state" || BF.state === "all" || b.state === BF.state) && (skip === "plan" || BF.plan === "all" || b.plan === BF.plan)
    && (skip === "pay" || BF.pay === "all" || b.pay === BF.pay) && (skip === "cat" || !BF.cat || b.category === BF.cat)
    && (skip === "place" || !BF.place || places(b).includes(BF.place)) && (skip === "star" || !BF.star || b.featured)
    && (!BF.q || text(b).includes(BF.q.toLowerCase()));
  const cnt = (key, v) => d.items.filter(b => pass(b, key) && (v === "all" || v === "" || (key === "state" ? b.state : key === "plan" ? b.plan : b.pay) === v)).length;
  const seg = (key, opts) => opts.map(([v, n]) => `<button data-k="${key}" data-v="${esc(v)}" class="${BF[key] === v ? "on" : ""}">${esc(n)} <span class="cnt">${cnt(key, v)}</span></button>`).join("");
  const sorters = {new: (a, b) => b.created - a.created, old: (a, b) => a.created - b.created, name: (a, b) => a.name.localeCompare(b.name),
    login: (a, b) => (b.last_login || 0) - (a.last_login || 0), offers: (a, b) => b.offers - a.offers, bookings: (a, b) => b.bookings - a.bookings,
    due: (a, b) => (a.pay_due || 9e12) - (b.pay_due || 9e12)};
  const opt = (v, l, on) => `<option value="${esc(v)}" ${on ? "selected" : ""}>${esc(l)}</option>`;
  const draw = () => {
    const items = d.items.filter(b => pass(b)).sort(sorters[BF.sort]);
    $("#bf-state").innerHTML = seg("state", [["all", T("Все")], ...Object.entries(BIZ_STATE).map(([k, v]) => [k, T(v[1].split(":")[0])])]);
    $("#bf-plan").innerHTML = seg("plan", [["all", T("Все")], ...S.meta.plans.map(p => [p.key, T(p.name)])]);
    $("#bf-pay").innerHTML = seg("pay", [["all", T("Все")], ...Object.entries(BIZ_PAY).map(([k, v]) => [k, T(v[1])])]);
    $("#bf-cat").innerHTML = opt("", T("Все категории")) + S.meta.categories.filter(c => d.items.some(b => b.category === c))
      .map(c => opt(c, `${catName(c)} (${d.items.filter(b => pass(b, "cat") && b.category === c).length})`, c === BF.cat)).join("");
    const pl = [...new Set(d.items.flatMap(places))];
    $("#bf-place").innerHTML = opt("", T("Все страны")) + pl.map(c => opt(c, `${c === "online" ? "🌐 " + T("Онлайн") : flag(c) + " " + countryName(c)} (${d.items.filter(b => pass(b, "place") && places(b).includes(c)).length})`, c === BF.place)).join("");
    $("#bf-star").classList.toggle("on", BF.star); $("#bf-star .cnt").textContent = d.items.filter(b => pass(b, "star") && b.featured).length;
    $("#bf-shown").textContent = T("Показано {n} из {m}", {n: items.length, m: d.items.length});
    $("#bf-reset").hidden = JSON.stringify(BF) === JSON.stringify({...BF0, sort: BF.sort});
    $$("#bfil [data-k]").forEach(x => x.onclick = () => { BF[x.dataset.k] = x.dataset.v; draw(); });
    $("#bl").innerHTML = items.map(b => `<div class="item stack" data-id="${b.id}">
      <div><div class="bhead">${logoHtml(b)}<div class="adm-biz">
        <div><b>${esc(b.name)}</b> ${statePill(b)}${payPill(b)}${b.featured ? ` <span class="pill warn">★</span>` : ""}
          <span class="muted small">· ${esc(catName(b.category))}${placeLabel(b) ? " · " + esc(placeLabel(b)) : ""}</span></div>
        <div class="muted small">${esc(b.person)} · ${esc(b.login)} · ${esc(T("с {d}", {d: fmtDate(b.created)}))}${b.last_login ? " · " + esc(T("вход {d}", {d: fmtDate(b.last_login)})) : ""}</div>
        <div class="small"><label class="plan-sel">${esc(T("Тариф"))} <select class="sel sm" data-plan>${S.meta.plans.map(p => `<option value="${p.key}" ${p.key === b.plan ? "selected" : ""}>${esc(planLabel(p))}</option>`).join("")}</select></label>
          · ${esc(T("Акций: {o} · заявок: {b} · пригласил: {i}", {o: b.offers, b: b.bookings, i: b.invited}))}${b.ref_name ? " · " + esc(T("пришёл от «{n}»", {n: b.ref_name})) : ""}</div>
      </div></div></div>
      <div class="row">
        <a class="btn ghost sm" href="#/b/${encodeURIComponent(b.slug)}">${esc(T("Страница"))}</a>
        ${b.status !== "active" ? `<button class="btn sm" data-st="active">${esc(T(b.status === "pending" ? "Одобрить" : "Разблокировать"))}</button>` : ""}
        ${b.status !== "blocked" ? `<button class="btn danger sm" data-st="blocked">${esc(T("Заблокировать"))}</button>` : ""}
        <button class="btn ghost sm" data-feat>${esc(T(b.featured ? "Убрать ★" : "★ Рекомендовать"))}</button>
        <button class="btn ghost sm" data-reset>${esc(T("Ссылка на пароль"))}</button>
        <a class="btn ghost sm" href="#/admin/businesses/${b.id}/history">${esc(T("История"))}</a>
        <a class="btn ghost sm" href="#/manage/${b.id}">${esc(T("Управлять"))}</a>
      </div></div>`).join("") || (d.items.length ? `<div class="empty"><h3>${esc(T("Ничего не нашли"))}</h3><p>${esc(T("Измените фильтры или нажмите «Сбросить»."))}</p></div>`
      : `<div class="empty"><h3>${esc(T("Здесь пока никого"))}</h3><p>${esc(T("Кабинеты фаундеров создаются во вкладке «Запросы»."))}</p></div>`);
    $$("#bl .item[data-id]").forEach(row => {
      const b = d.items.find(x => x.id === +row.dataset.id);
      $$("[data-st]", row).forEach(btn => btn.onclick = async () => {
        if (btn.dataset.st === "blocked" && !confirm(T("Заблокировать «{n}»? Карточка исчезнет из каталога, вход в кабинет закроется.", {n: b.name}))) return;
        await put(`/api/admin/businesses/${b.id}`, {status: btn.dataset.st}); render();
      });
      $("[data-plan]", row).onchange = async e => { await put(`/api/admin/businesses/${b.id}`, {plan: e.target.value}); toast(T("Тариф изменён – владельцу отправлено письмо")); };
      $("[data-feat]", row).onclick = async () => { await put(`/api/admin/businesses/${b.id}`, {featured: !b.featured}); render(); };
      $("[data-reset]", row).onclick = async () => {
        const r = await api(`/api/admin/businesses/${b.id}/reset`, {});
        row.insertAdjacentHTML("beforeend", `<div class="copy" style="width:100%"><input class="inp" value="${esc(r.link)}" readonly><button class="btn sm">${esc(T("Скопировать"))}</button></div>
          <p class="muted small" style="margin:0">${esc(T("Письмо со ссылкой отправлено на {e}. Ссылка разовая, на 3 дня; если письмо не дошло – перешлите её сами.", {e: r.email}))}</p>`);
        const box = [...row.querySelectorAll(".copy")].pop(); $("button", box).onclick = () => copy(r.link, $("input", box));
      };
    });
    bulk($("#bl"), [{label: T("★ Рекомендовать"), run: id => put(`/api/admin/businesses/${id}`, {featured: true})}, {label: T("Убрать ★"), run: id => put(`/api/admin/businesses/${id}`, {featured: false})},
      {label: T("Разблокировать"), run: id => put(`/api/admin/businesses/${id}`, {status: "active"})},
      {label: T("Заблокировать"), danger: true, confirm: n => T("Заблокировать выбранные бизнесы ({n})? Карточки исчезнут из каталога, вход в кабинеты закроется.", {n}), run: id => put(`/api/admin/businesses/${id}`, {status: "blocked"})}]);
  };
  el.innerHTML = `<div class="bfil" id="bfil">
      <div class="row"><input class="inp" id="bf-q" type="search" placeholder="${esc(T("Поиск: название, имя, почта, город"))}" value="${esc(BF.q)}" aria-label="${esc(T("Поиск"))}">
        <select class="sel sm" id="bf-cat" aria-label="${esc(T("Категория"))}"></select><select class="sel sm" id="bf-place" aria-label="${esc(T("Страна"))}"></select>
        <button class="btn ghost sm" id="bf-star">★ ${esc(T("Рекомендованные"))} <span class="cnt"></span></button>
        <select class="sel sm" id="bf-sort" aria-label="${esc(T("Сортировка"))}">${BIZ_SORT.map(([k, n]) => opt(k, T(n), k === BF.sort)).join("")}</select></div>
      <div class="row"><span class="flab">${esc(T("Статус"))}</span><div class="seg multi" id="bf-state"></div></div>
      <div class="row"><span class="flab">${esc(T("Тариф"))}</span><div class="seg multi" id="bf-plan"></div></div>
      <div class="row"><span class="flab">${esc(T("Оплата"))}</span><div class="seg multi" id="bf-pay"></div></div>
      <div class="row"><span class="muted small" id="bf-shown"></span><button class="btn ghost sm" id="bf-reset" hidden>${esc(T("Сбросить фильтры"))}</button></div>
    </div><div class="list" id="bl"></div>`;
  let timer;
  $("#bf-q").oninput = e => { BF.q = e.target.value.trim(); clearTimeout(timer); timer = setTimeout(draw, 150); };
  $("#bf-cat").onchange = e => { BF.cat = e.target.value; draw(); };
  $("#bf-place").onchange = e => { BF.place = e.target.value; draw(); };
  $("#bf-sort").onchange = e => { BF.sort = e.target.value; draw(); };
  $("#bf-star").onclick = () => { BF.star = !BF.star; draw(); };
  $("#bf-reset").onclick = () => { BF = {...BF0, sort: BF.sort}; $("#bf-q").value = ""; draw(); };
  draw();
}

async function admOffers(el) {
  const d = await api("/api/admin/offers");
  const st = o => o.hidden ? `<span class="pill bad">${esc(T("скрыта"))}</span>` : o.expired ? `<span class="pill">${esc(T("закончилась"))}</span>`
    : o.active ? `<span class="pill ok">${esc(T("видна"))}</span>` : `<span class="pill">${esc(T("выключена"))}</span>`;
  el.innerHTML = `<p class="muted" style="margin:0 0 12px">${esc(T("Все акции участников. Неподходящую можно скрыть – бизнес увидит пометку «Скрыта командой»."))}</p>
    <div class="list">${d.items.map(o => `<div class="item" data-id="${o.id}">${o.image ? `<img class="row-thumb" src="${esc(fileUrl(o.image))}" alt="">` : ""}<div><b>${esc(o.title || T("Акция-картинка"))}</b> ${o.price ? `<span class="pill warn">${esc(o.price)}</span>` : ""} ${st(o)}
      <p class="small"><a href="#/b/${encodeURIComponent(o.slug)}">${esc(o.biz)}</a>${o.until ? " · " + esc(T("до {d}", {d: fmtDay(o.until)})) : ""}</p>${o.text ? `<p>${esc(o.text)}</p>` : ""}</div>
      <button class="btn ${o.hidden ? "ghost" : "danger"} sm" data-h="${o.hidden ? 0 : 1}">${esc(T(o.hidden ? "Показать снова" : "Скрыть"))}</button></div>`).join("")
      || `<div class="empty"><h3>${esc(T("Акций пока нет"))}</h3></div>`}</div>`;
  $$(".item[data-id]", el).forEach(row => $("[data-h]", row).onclick = async e => { await put(`/api/admin/offers/${row.dataset.id}`, {hidden: e.target.dataset.h === "1"}); render(); });
  bulk($(".list", el), [{label: T("Скрыть"), danger: true, confirm: n => T("Скрыть выбранные акции ({n})? Бизнесы увидят пометку «Скрыта командой».", {n}), run: id => put(`/api/admin/offers/${id}`, {hidden: true})},
    {label: T("Показать снова"), run: id => put(`/api/admin/offers/${id}`, {hidden: false})}]);
}

async function admBookings(el) {
  const d = await api("/api/admin/bookings");
  const by = {};
  d.items.forEach(r => { (by[r.slug] = by[r.slug] || {biz: r.biz, slug: r.slug, last: 0, n: {}}); by[r.slug].n[r.status] = r.n; by[r.slug].last = Math.max(by[r.slug].last, r.last); });
  const rows = Object.values(by).sort((a, b) => b.last - a.last);
  el.innerHTML = `<p class="muted" style="margin:0 0 12px">${esc(T("Сколько заявок получили бизнесы. Имена и телефоны клиентов видит только сам бизнес."))}</p>
    <div class="list">${rows.map(r => `<div class="item"><div><a href="#/b/${encodeURIComponent(r.slug)}"><b>${esc(r.biz)}</b></a><p class="muted small">${esc(T("Последняя: {d}", {d: fmtDate(r.last)}))}</p></div>
      <div class="row">${BK_STATUS.map(([s, n]) => r.n[s] ? `<span class="pill ${s === "new" ? "warn" : s === "declined" ? "bad" : "ok"}">${esc(T(n))}: ${r.n[s]}</span>` : "").join("")}</div></div>`).join("")
      || `<div class="empty"><h3>${esc(T("Заявок пока нет"))}</h3></div>`}</div>`;
}

async function admReviews(el) {
  const d = await api("/api/admin/reviews");
  el.innerHTML = `<p class="muted" style="margin:0 0 12px">${esc(T("Все отзывы покупателей. Скрытый отзыв не виден на странице и не влияет на рейтинг."))}</p>
    <div class="list">${d.items.map(v => `<div class="item" data-id="${v.id}" style="${v.hidden ? "opacity:.6" : ""}"><div>
      <b>${esc(v.name)}</b> <span class="muted small">${esc(v.email)}</span> ${stars(v.stars, "sm")} ${v.hidden ? `<span class="pill bad">${esc(T("скрыт"))}</span>` : ""}
      <p class="small">${esc(T("о бизнесе"))} <a href="#/b/${encodeURIComponent(v.slug)}">${esc(v.biz)}</a> · ${esc(fmtDate(v.updated))}</p>${v.text ? `<p>${esc(v.text)}</p>` : ""}</div>
      <button class="btn ${v.hidden ? "ghost" : "danger"} sm" data-h="${v.hidden ? 0 : 1}">${esc(T(v.hidden ? "Показать снова" : "Скрыть"))}</button></div>`).join("")
      || `<div class="empty"><h3>${esc(T("Отзывов пока нет"))}</h3></div>`}</div>`;
  $$(".item[data-id]", el).forEach(row => $("[data-h]", row).onclick = async e => { await put(`/api/admin/reviews/${row.dataset.id}`, {hidden: e.target.dataset.h === "1"}); render(); });
  bulk($(".list", el), [{label: T("Скрыть"), danger: true, confirm: n => T("Скрыть выбранные отзывы ({n})? Они пропадут со страниц и из рейтинга.", {n}), run: id => put(`/api/admin/reviews/${id}`, {hidden: true})},
    {label: T("Показать снова"), run: id => put(`/api/admin/reviews/${id}`, {hidden: false})}]);
}

async function admReferrals(el) {
  const d = await api("/api/admin/businesses");
  const top = d.items.filter(b => b.invited).sort((a, b) => b.invited - a.invited);
  const came = d.items.filter(b => b.ref_name);
  el.innerHTML = `<div class="cols" style="margin-top:0"><section class="panel"><h2>${esc(T("Кто приглашает"))}</h2>
      <div class="list" style="margin-top:12px">${top.map(b => `<div class="item"><div><b>${esc(b.name)}</b><p class="muted small">${esc(T("код {c}", {c: b.ref_code}))}</p></div><span class="pill acc">${b.invited} ${esc(plural(b.invited, ["бизнес", "бизнеса", "бизнесов"], ["business", "businesses"], ["επιχείρηση", "επιχειρήσεις"]))}</span></div>`).join("")
        || `<p class="muted" style="margin:0">${esc(T("Пока никто не пригласил."))}</p>`}</div></section>
    <section class="panel"><h2>${esc(T("Пришли по приглашению: {n}", {n: came.length}))}</h2>
      <div class="list" style="margin-top:12px">${came.map(b => `<div class="item"><div><b>${esc(b.name)}</b><p class="muted small">${esc(T("от «{n}»", {n: b.ref_name}))} · ${esc(fmtDate(b.created))}</p></div>${bizPill(b.status)}</div>`).join("")
        || `<p class="muted" style="margin:0">${esc(T("Пока никого."))}</p>`}</div></section></div>
    <p class="muted small" style="margin-top:12px">${esc(T("Условия бонусов для участников – во вкладке «Настройки»."))}</p>`;
}

async function admSupport(el) {
  const d = await api("/api/admin/support");
  el.innerHTML = `<div class="list">${d.items.map(s => `<div class="item" data-id="${s.id}" style="${s.done ? "opacity:.6" : ""}"><div>
      <b>${esc(s.who || s.contact || T("Без контакта"))}</b>${s.who && s.contact ? ` <span class="muted">· ${esc(s.contact)}</span>` : ""}
      <p class="muted small">${esc(fmtDate(s.created))}${s.page ? " · " + esc(T("страница {p}", {p: s.page})) : ""}</p><p>${esc(s.text)}</p></div>
      <button class="btn ${s.done ? "ghost" : ""} sm" data-d="${s.done ? 0 : 1}">${esc(T(s.done ? "Вернуть в работу" : "Готово"))}</button></div>`).join("")
    || `<div class="empty"><h3>${esc(T("Обращений нет"))}</h3><p>${esc(T("Сообщения из кнопки «Поддержка» появятся здесь."))}</p></div>`}</div>`;
  $$(".item[data-id]", el).forEach(row => $("[data-d]", row).onclick = async e => { await put(`/api/admin/support/${row.dataset.id}`, {done: e.target.dataset.d === "1"}); render(); });
  bulk($(".list", el), [{label: T("Готово"), run: id => put(`/api/admin/support/${id}`, {done: true})}, {label: T("Вернуть в работу"), run: id => put(`/api/admin/support/${id}`, {done: false})}]);
}

async function admSettings(el) {
  const s = await api("/api/admin/settings");
  el.innerHTML = `<form class="panel form" id="sf" style="max-width:640px">
    <label class="field"><span>${esc(T("Почта для уведомлений о запросах"))}</span><input class="inp" name="notify_emails" value="${esc(s.notify_emails)}" placeholder="${esc(s.notify_default.join(", "))}">
      <small>${esc(T("Один или несколько адресов через запятую. Если пусто – письма уходят всем суперадминам: {list}.", {list: s.notify_default.join(", ")}))}</small></label>
    <label class="field"><span>${esc(T("Условия приглашений – по-русски"))}</span><textarea class="ta" name="ref_text" maxlength="1000">${esc(s.ref_text)}</textarea></label>
    <label class="field"><span>${esc(T("Условия приглашений – по-английски"))}</span><textarea class="ta" name="ref_text_en" maxlength="1000">${esc(s.ref_text_en)}</textarea>
      <small>${esc(T("Этот текст участники видят во вкладке «Приглашения» на своём языке. Пишите только то, что действительно выполните."))}</small></label>
    <div class="field"><span>${esc(T("Вход по коду из письма"))}</span><div class="row">
      <label class="ck"><input type="checkbox" name="login_code_business" ${s.login_code_business ? "checked" : ""}> <span>${esc(T("Для владельцев бизнесов"))}</span></label>
      <label class="ck"><input type="checkbox" name="login_code_owner" ${s.login_code_owner ? "checked" : ""}> <span>${esc(T("Для суперадминов"))}</span></label></div>
      <small>${esc(T("Включено – после пароля на почту приходит код. Выключено – вход только по почте и паролю: удобно, если даёте общий доступ, но защита слабее."))}</small></div>
    <p class="msg" id="sm"></p><div class="row"><button class="btn">${esc(T("Сохранить"))}</button></div></form>`;
  $("#sf").onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    try { await put("/api/admin/settings", {notify_emails: f.get("notify_emails"), ref_text: f.get("ref_text"), ref_text_en: f.get("ref_text_en"),
      login_code_business: f.get("login_code_business") === "on", login_code_owner: f.get("login_code_owner") === "on"}); say($("#sm"), T("Сохранено"), true); }
    catch (x) { say($("#sm"), x.message); }
  };
}

/* тарифы: «Партнёр – 0 €/мес» */
const planLabel = p => `${T(p.name)} – ${T("{n} €/мес", {n: p.price.toLocaleString(LANG)})}`;
const APP_ST = {new: ["warn", "Новый"], approved: ["ok", "Кабинет создан"], rejected: ["", "Отклонён"]};

async function admApplications(el, ov, st = "new") {
  // одобренный запрос уходит в «Бизнесы»; здесь – то, что ждёт решения, а обработанные – по фильтру
  const all = await api("/api/admin/applications"), cnt = k => all.items.filter(a => a.status === k).length;
  const d = {items: all.items.filter(a => a.status === st)};
  el.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:12px"><p class="muted" style="margin:0">${esc(T("Запросы с кнопки «Разместить бизнес». Откройте запрос, выберите тариф и создайте кабинет – фаундеру уйдёт письмо со ссылкой."))}</p>
      <a class="btn" href="#/admin/applications/new">+ ${esc(T("Фаундер с нуля"))}</a></div>
    <div class="seg" id="af" style="margin-bottom:10px">${[["new", "Новые"], ["rejected", "Отклонённые"], ["approved", "С кабинетом"]].map(([k, n]) => `<button data-s="${k}" class="${k === st ? "on" : ""}">${esc(T(n))} <span class="cnt">${cnt(k)}</span></button>`).join("")}</div>
    <div class="list">${d.items.map(a => `<div class="item" data-id="${a.id}" style="${a.status === "rejected" ? "opacity:.6" : ""}"><div>
        <b>${esc(a.business)}</b> <span class="pill ${APP_ST[a.status][0]}">${esc(T(APP_ST[a.status][1]))}</span>${(p => p ? ` <span class="pill acc">${esc(T("тариф «{p}»", {p: T(p.name)}))}</span>` : "")(S.meta.plans.find(p => p.key === a.plan))}
        <p class="muted small">${esc(a.name)} · ${esc(a.email)}${a.phone ? " · " + esc(a.phone) : ""} · ${esc(fmtDate(a.created))}</p>
        <p class="small">${[a.category && catName(a.category), a.city && `${flag(a.country)} ${a.city}`, a.ref_code && T("по приглашению")].filter(Boolean).map(esc).join(" · ")}</p>
        ${a.website ? `<p class="small"><a href="${esc(a.website)}" target="_blank" rel="noopener nofollow">${esc(a.website)} ↗</a></p>` : ""}${a.about ? `<p class="small">${esc(a.about)}</p>` : ""}</div>
      ${a.status === "approved" && a.slug ? `<a class="btn ghost sm" href="#/b/${encodeURIComponent(a.slug)}">${esc(T("Страница"))}</a>` : `<a class="btn sm" href="#/admin/applications/${a.id}">${esc(T("Открыть"))}</a>`}</div>`).join("")
      || `<div class="empty"><h3>${esc(T(st === "new" ? "Новых запросов нет" : "Здесь пусто"))}</h3><p>${esc(T(st === "new" ? "Когда кто-то нажмёт «Разместить бизнес» и отправит форму, запрос появится здесь, а вам придёт письмо. Одобренные уходят в «Бизнесы»." : "Обработанные запросы появятся здесь."))}</p></div>`}</div>`;
  $$("#af button", el).forEach(x => x.onclick = () => admApplications(el, ov, x.dataset.s));
  bulk($(".list", el), [{label: T("Отклонить"), danger: true, confirm: n => T("Отклонить выбранные запросы ({n})? Письма заявителям не отправляются. Запросы с созданным кабинетом не изменятся.", {n}),
    run: id => put(`/api/admin/applications/${id}`, {status: "rejected"})}, {label: T("Вернуть в новые"), run: id => put(`/api/admin/applications/${id}`, {status: "new"})}]);
}

/* запрос → кабинет фаундера: данные из запроса (можно поправить), тариф, язык писем. «new» – кабинет с нуля */
async function admFounder(view, id) {
  let a = {};
  if (id !== "new") {
    a = (await api("/api/admin/applications")).items.find(x => String(x.id) === id);
    if (!a) { view.innerHTML = `${backBar("#/admin/applications")}<div class="empty"><h3>${esc(T("Запрос не найден"))}</h3></div>`; return; }
  }
  const done = a.status === "approved";
  const reqPlan = S.meta.plans.find(p => p.key === a.plan);  // тариф, который бизнес выбрал в заявке
  const opt = (v, l, on) => `<option value="${esc(v)}" ${on ? "selected" : ""}>${esc(l)}</option>`;
  view.innerHTML = `${backBar("#/admin/applications")}<form class="panel form" id="ff" style="max-width:720px">${closeX("#/admin/applications")}
    <h1>${esc(T(id === "new" ? "Новый фаундер" : "Запрос на размещение"))}</h1>
    ${id !== "new" ? `<p class="muted small">${esc(T("Получен {d}", {d: fmtDate(a.created)}))}${a.ref_code ? " · " + esc(T("по приглашению")) : ""} · <span class="pill ${APP_ST[a.status][0]}">${esc(T(APP_ST[a.status][1]))}</span></p>
      ${a.about ? `<p class="note small">${esc(a.about)}</p>` : ""}` : `<p class="lead small">${esc(T("Для прямых договорённостей: заполните данные – фаундеру уйдёт письмо со ссылкой, где он сам задаст пароль."))}</p>`}
    <div class="grid2">
      <label class="field"><span>${esc(T("Название бизнеса"))}</span><input class="inp" name="business" value="${esc(a.business)}" maxlength="60" required></label>
      <label class="field"><span>${esc(T("Категория"))}</span><select class="sel" name="category">${S.meta.categories.map(c => opt(c, catName(c), c === (a.category || "Другое"))).join("")}</select></label>
      <label class="field"><span>${esc(T("Имя фаундера"))}</span><input class="inp" name="name" value="${esc(a.name)}" maxlength="60" required></label>
      <label class="field"><span>${esc(T("Почта – логин фаундера"))}</span><input class="inp" name="email" type="email" value="${esc(a.email)}" required></label>
      <label class="field"><span>${esc(T("Телефон"))}</span><input class="inp" name="phone" type="tel" value="${esc(a.phone)}" maxlength="30"></label>
      <label class="field"><span>${esc(T("Сайт"))}</span><input class="inp" name="website" type="url" value="${esc(a.website)}" placeholder="https://"></label>
      <label class="field"><span>${esc(T("Язык писем фаундеру"))}</span><select class="sel" name="lang">${opt("ru", "Русский", (a.lang || "ru") === "ru")}${opt("en", "English", a.lang === "en")}</select></label>
      <label class="field"><span>${esc(T("Страна"))}</span><select class="sel" name="country">${opt("", T("Страна"))}${countriesSorted(S.meta.countries).map(c => opt(c, `${flag(c)} ${countryName(c)}`, c === a.country)).join("")}</select></label>
      <label class="field"><span>${esc(T("Город"))}</span><input class="inp" name="city" value="${esc(a.city)}" maxlength="60"></label>
    </div>
    <div class="field"><span>${esc(T("Тариф"))}${reqPlan ? ` · <span class="pill acc">${esc(T("бизнес выбрал «{p}»", {p: T(reqPlan.name)}))}</span>` : ""}</span>
      <div class="plans">${S.meta.plans.map((p, i) => `<label class="plan"><input type="radio" name="plan" value="${p.key}" ${(reqPlan ? p.key === reqPlan.key : i === 0) ? "checked" : ""}>
      <b>${esc(T(p.name))}</b><span class="price">${esc(T("{n} €/мес", {n: p.price.toLocaleString(LANG)}))}</span>${planFacts(p)}</label>`).join("")}</div>
      ${reqPlan ? `<p class="small muted" id="pdiff" style="margin:4px 0 0"></p>` : ""}
      <small>${esc(T("Оплата пока не подключена: тариф фиксируется в кабинете. Первых партнёров размещаем на тарифе «Партнёр». Тариф ограничивает, сколько акций видно одновременно; выключенные не считаются."))}</small></div>
    <p class="msg" id="fm"></p>
    ${done ? `<div class="note ok-note"><b>${esc(T("Кабинет создан"))}</b><p class="small" style="margin:6px 0 0">${esc(T("{d}: письмо со ссылкой на пароль отправлено на {e}.", {d: fmtDate(a.decided), e: a.email}))}</p>
      <div class="row" style="margin-top:10px"><a class="btn sm" href="#/b/${encodeURIComponent(a.slug || "")}">${esc(T("Открыть страницу"))}</a><button type="button" class="btn ghost sm" id="fresend">${esc(T("Отправить ссылку ещё раз"))}</button><a class="btn ghost sm" href="#/admin/businesses">${esc(T("К списку бизнесов"))}</a></div><div id="fres2"></div></div>` : ""}
    <div class="row">${done ? ""
      : `<button class="btn" id="fsave">${esc(T("Создать кабинет и отправить письмо"))}</button>${id !== "new" && a.status === "new" ? `<button type="button" class="btn danger sm" id="frej">${esc(T("Отклонить"))}</button>` : ""}
         ${a.status === "rejected" ? `<button type="button" class="btn ghost sm" id="fback">${esc(T("Вернуть в новые"))}</button>` : ""}`}</div>
    <div id="fres"></div></form>`;
  if (done) $$("#ff input, #ff select").forEach(x => x.disabled = true);
  const diff = () => { const v = $("#ff").plan.value; if ($("#pdiff")) $("#pdiff").textContent = v !== reqPlan.key ? T("Другой тариф, чем в заявке, – в историю бизнеса запишется, что он назначен по договорённости.") : ""; };
  if (reqPlan && !done) { $$("#ff [name=plan]").forEach(x => x.onchange = diff); }
  if ($("#fresend")) $("#fresend").onclick = async e => {
    const r = await api(`/api/admin/businesses/${a.business_id}/reset`, {}); e.target.disabled = true;
    $("#fres2").innerHTML = `<p class="small" style="margin:8px 0 4px">${esc(T("Новое письмо отправлено на {e}. Ссылка на 3 дня; если письмо не дошло – перешлите её сами:", {e: r.email}))}</p>
      <div class="copy"><input class="inp" value="${esc(r.link)}" readonly><button type="button" class="btn sm">${esc(T("Скопировать"))}</button></div>`;
    $("#fres2 .copy button").onclick = () => copy(r.link, $("#fres2 .copy input"));
  };
  if ($("#frej")) $("#frej").onclick = async () => { if (!confirm(T("Отклонить запрос «{n}»? Письмо заявителю не отправляется.", {n: a.business}))) return; await put(`/api/admin/applications/${a.id}`, {status: "rejected"}); go("#/admin/applications", true); };
  if ($("#fback")) $("#fback").onclick = async () => { await put(`/api/admin/applications/${a.id}`, {status: "new"}); render(); };
  $("#ff").onsubmit = async e => {
    e.preventDefault();
    if (done) return;
    const body = Object.fromEntries(new FormData(e.target));
    if (id !== "new") body.application_id = a.id;
    await busy($("#fsave"), async () => {
      try {
        const r = await api("/api/admin/founders", body);
        if (id !== "new") { toast(T("Кабинет создан")); return render(); }
        $$("#ff input, #ff select, #ff .row button").forEach(x => x.disabled = true);
        $("#fres").innerHTML = `<div class="note ok-note"><b>${esc(T("Кабинет создан"))}</b><p class="small" style="margin:6px 0">${esc(T("Письмо со ссылкой на пароль отправлено на {e}. Ссылка действует 7 дней. Если письмо не дошло – перешлите её сами:", {e: body.email}))}</p>
          <div class="copy"><input class="inp" value="${esc(r.link)}" readonly><button type="button" class="btn sm">${esc(T("Скопировать"))}</button></div>
          <div class="row" style="margin-top:10px"><a class="btn ghost sm" href="#/admin/businesses">${esc(T("К списку бизнесов"))}</a><a class="btn ghost sm" href="#/admin/applications">${esc(T("К запросам"))}</a></div></div>`;
        $("#fres .copy button").onclick = () => copy(r.link, $("#fres .copy input"));
      } catch (x) { say($("#fm"), x.message); }
    });
  };
}


/* Тарифы: изменить, создать, убрать в архив. Ключ задаётся один раз; цена пока только для учёта (оплаты нет) */
async function admPlans(el) {
  const d = await api("/api/admin/plans");
  const form = (p = {}) => `<form class="form plan-form" data-key="${esc(p.key || "")}">
    <div class="grid3">
      ${p.key ? "" : `<label class="field"><span>${esc(T("Ключ"))}</span><input class="inp" name="key" required pattern="[a-z0-9][a-z0-9\\-]{1,19}" placeholder="gold"><small>${esc(T("латиница, один раз"))}</small></label>`}
      <label class="field"><span>${esc(T("Название"))}</span><input class="inp" name="name" value="${esc(p.name)}" required maxlength="30"></label>
      <label class="field"><span>${esc(T("Цена, €/мес"))}</span><input class="inp" name="price" type="number" min="0" max="100000" value="${p.price ?? 0}"></label>
      <label class="field"><span>${esc(T("Видимых акций"))}</span><input class="inp" name="offers" type="number" min="0" max="50" value="${p.offers ?? 1}"></label>
      <label class="field"><span>${esc(T("Адресов"))}</span><input class="inp" name="places" type="number" min="0" max="20" value="${p.places ?? 1}"><small>${esc(T("0 – без ограничений"))}</small></label>
      <label class="field"><span>${esc(T("Аккаунтов в кабинете"))}</span><input class="inp" name="accounts" type="number" min="1" max="50" value="${p.accounts ?? 1}"><small>${esc(T("вместе с основным"))}</small></label>
      <label class="field"><span>${esc(T("Генераций сайта в месяц"))}</span><input class="inp" name="sites" type="number" min="0" max="50" value="${p.sites ?? 2}"><small>${esc(T("создание и пересоздание в мастере «Мой сайт»"))}</small></label>
      <label class="field"><span>${esc(T("Место в каталоге"))}</span><input class="inp" name="rank" type="number" min="0" max="100" value="${p.rank ?? 0}"><small>${esc(T("больше – выше"))}</small></label>
      <label class="field"><span>${esc(T("Порядок в списке"))}</span><input class="inp" name="pos" type="number" min="0" max="1000" value="${p.pos ?? d.items.length}"></label>
    </div>
    <label class="field"><span>${esc(T("Описание – по строке на пункт"))}</span><textarea class="ta" name="features" maxlength="1500" style="min-height:70px">${esc((p.features || []).join("\n"))}</textarea>
      <small>${esc(T("Пишите только то, что уже работает; будущее – с пометкой «– скоро»."))}</small></label>
    <div class="row"><label class="ck"><input type="checkbox" name="star" ${p.star ? "checked" : ""}> <span>${esc(T("Закреплять сверху каталога с ★"))}</span></label>
      ${p.key ? `<label class="ck"><input type="checkbox" name="active" ${p.active ? "checked" : ""}> <span>${esc(T("Доступен для выбора"))}</span></label>` : ""}</div>
    <p class="msg"></p><div class="row"><button class="btn sm">${esc(T(p.key ? "Сохранить" : "Создать тариф"))}</button>${p.key ? "" : `<button type="button" class="btn ghost sm" data-cancel>${esc(T("Отмена"))}</button>`}</div></form>`;
  el.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:12px"><p class="muted" style="margin:0">${esc(T("Тарифы пробные – меняйте свободно. Тариф в архиве нельзя выбрать новым бизнесам; у кого он уже есть – остаётся."))}</p>
      <button class="btn sm" id="padd">+ ${esc(T("Новый тариф"))}</button></div><div id="pnew"></div>
    <div class="list">${d.items.map(p => `<details class="item plan-item${p.active ? "" : " off"}"><summary><b>${esc(T(p.name))}</b> <span class="muted small">${esc(T("{n} €/мес", {n: p.price.toLocaleString(LANG)}))}</span>
        ${p.star ? `<span class="pill warn">★</span>` : ""}${p.active ? "" : ` <span class="pill">${esc(T("в архиве"))}</span>`}
        <span class="muted small">· ${esc(T("бизнесов: {n}", {n: p.businesses}))}</span><span class="plan-facts">${planFacts(p)}</span></summary>${form(p)}</details>`).join("")}</div>`;
  const wire = f => f.onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(f), body = Object.fromEntries(fd);
    body.star = fd.has("star"); if (f.dataset.key) body.active = fd.has("active");
    try { f.dataset.key ? await put(`/api/admin/plans/${f.dataset.key}`, body) : await api("/api/admin/plans", body); toast(T("Сохранено")); S.meta = await api("/api/meta"); render(); }
    catch (x) { say($(".msg", f), x.message); }
  };
  $$(".plan-form", el).forEach(wire);
  $("#padd").onclick = () => { $("#pnew").innerHTML = `<div class="panel" style="margin-bottom:10px">${form()}</div>`; const f = $("#pnew form"); wire(f); $("[data-cancel]", f).onclick = () => { $("#pnew").innerHTML = ""; }; f.key.focus(); };
}

/* История бизнеса: все события (карточка, акции, заявки, отзывы, аккаунт, действия команды), фильтр по типу, порциями по 100 */
const HIST_KINDS = [["", "Все"], ["card", "Карточка"], ["offer", "Акции"], ["booking", "Заявки"], ["review", "Отзывы"], ["account", "Аккаунт"], ["team", "Команда"]];
const WHO_ROLE = {owner: "команда", business: "фаундер", partner: "партнёр бизнеса", customer: "покупатель"};
async function admHistory(view, bid, kind = "") {
  const d = await api(`/api/admin/businesses/${bid}/history?kind=${kind}`), b = d.business;
  const total = Object.values(d.counts).reduce((a, n) => a + n, 0);
  const row = l => `<li><time>${esc(fmtDate(l.at))}</time><span class="hk">${esc(T((HIST_KINDS.find(([k]) => k === l.kind) || ["", ""])[1]))}</span><span>${esc(logText(l.action))}
      <span class="muted"> · ${esc(l.name ? `${l.name} (${T(WHO_ROLE[l.role] || "")})` : T("клиент без входа"))}</span></span></li>`;
  view.innerHTML = `${backBar("#/admin/businesses")}<section class="hero"><div><h1>${esc(T("История: {n}", {n: b.name}))}</h1>
      <p class="lead">${esc(T("Все события бизнеса с {d}. В общий журнал на «Обзоре» попадают только действия команды.", {d: fmtDate(b.created)}))}</p></div>
      <a class="btn ghost sm" href="#/b/${encodeURIComponent(b.slug)}">${esc(T("Страница"))}</a></section>
    <div class="seg hist-f" id="hf">${HIST_KINDS.map(([k, n]) => `<button data-k="${k}" class="${k === kind ? "on" : ""}">${esc(T(n))} <span class="cnt">${k ? d.counts[k] || 0 : total}</span></button>`).join("")}</div>
    <section class="panel" style="margin-top:10px"><ul class="log hist" id="hl">${d.items.map(row).join("") || `<li class="muted">${esc(T("Событий пока нет"))}</li>`}</ul>
      ${d.more ? `<button class="btn ghost sm" id="hmore" style="margin-top:10px">${esc(T("Показать ещё"))}</button>` : ""}</section>`;
  $$("#hf button").forEach(x => x.onclick = () => admHistory(view, bid, x.dataset.k));
  let last = d.items.length ? d.items.at(-1).id : 0;
  const more = $("#hmore");
  if (more) more.onclick = async () => {
    const m = await api(`/api/admin/businesses/${bid}/history?kind=${kind}&before=${last}`);
    $("#hl").insertAdjacentHTML("beforeend", m.items.map(row).join("")); last = m.items.length ? m.items.at(-1).id : last;
    if (!m.more) more.remove();
  };
}

/* Сводная аналитика для команды: по бизнесам и акциям за период. Только счётчики; уникальные – по обезличенному суточному отпечатку */
const fmtSec = s => s == null ? "–" : s < 60 ? T("{n} с", {n: s}) : T("{m} мин {s} с", {m: Math.floor(s / 60), s: s % 60});
async function admStats(el, ov, p = PERIOD, sort = "views", osort = "impr") {
  el.innerHTML = `<div class="loading">${esc(T("Загружаем…"))}</div>`;
  const d = await api(`/api/admin/stats?${periodQ(p)}`), t = d.totals;
  const k = (n, label, hint) => `<div class="kpi" title="${esc(hint ? T(hint) : "")}"><b>${n}</b><small>${esc(T(label))}</small></div>`;
  const cols = [["name", "Бизнес"], ["views", "Просмотры"], ["uniq", "Уникальные"], ["avg_sec", "Ср. время"], ["clicks", "Нажатия"], ["bookings", "Записи"], ["conv", "Действия, %"]];
  const items = [...d.items].sort((a, b) => sort === "name" ? a.name.localeCompare(b.name) : (b[sort] ?? -1) - (a[sort] ?? -1));
  const ocols = [["title", "Акция"], ["biz", "Бизнес"], ["impr", "Показы в ленте"], ["opens", "Открытия"], ["ctr", "Открыли, %"]];
  const offers = [...d.offers].sort((a, b) => ["title", "biz"].includes(osort) ? String(a[osort]).localeCompare(String(b[osort])) : (b[osort] ?? -1) - (a[osort] ?? -1));
  el.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:10px">
      <p class="muted" style="margin:0">${esc(T("Только счётчики, без данных людей. Уникальные – по обезличенному отпечатку на сутки; адреса не хранятся. Просмотры команды и самих бизнесов не считаются."))}</p>
      ${periodBar(p, d)}</div>
    <div class="kpis">${k(t.views, "Просмотров страниц")}${k(t.uniq, "Уникальных за сутки", "Сумма уникальных по дням: один человек в разные дни считается заново")}${k(fmtSec(t.avg_sec), "Среднее время на странице")}${k(t.clicks, "Нажатий на контакты")}${k(t.bookings, "Записей")}</div>
    <section class="panel"><h2>${esc(T("Просмотры по дням – все бизнесы"))}</h2>
      ${t.views ? lineChart(d.days.map(x => ({day: x.day, n: x.views})), viewWord) : `<p class="muted">${esc(T("Пока просмотров нет."))}</p>`}</section>
    ${geoBlock(d.geo, "h2")}
    <section class="panel" style="margin-top:10px"><h2>${esc(T("Бизнесы"))}</h2><div class="tbl-wrap"><table class="tbl" id="bt"><thead><tr>${cols.map(([c, n]) => `<th data-c="${c}" class="${c === sort ? "on" : ""}">${esc(T(n))}</th>`).join("")}</tr></thead>
      <tbody>${items.map(x => `<tr><td><a href="#/admin/businesses/${x.id}/history">${esc(x.name)}</a>${x.draft ? ` <span class="pill">${esc(T("черновик"))}</span>` : ""}</td><td>${x.views}</td><td>${x.uniq}</td><td>${esc(fmtSec(x.avg_sec))}</td>
        <td title="${esc(STAT_KINDS_ADMIN.map(([kk, nn]) => `${T(nn)}: ${x.by_kind[kk]}`).join(" · "))}">${x.clicks}</td><td>${x.bookings}</td><td>${x.conv == null ? "–" : x.conv + "%"}</td></tr>`).join("")}</tbody></table></div></section>
    <section class="panel" style="margin-top:10px"><h2>${esc(T("Акции"))}</h2><div class="tbl-wrap"><table class="tbl" id="ot"><thead><tr>${ocols.map(([c, n]) => `<th data-c="${c}" class="${c === osort ? "on" : ""}">${esc(T(n))}</th>`).join("")}</tr></thead>
      <tbody>${offers.map(o => `<tr><td>${esc(o.title || T("Акция-картинка"))}</td><td><a href="#/b/${encodeURIComponent(o.slug)}">${esc(o.biz)}</a></td><td>${o.impr}</td><td>${o.opens}</td><td>${o.ctr == null ? "–" : o.ctr + "%"}</td></tr>`).join("")
        || `<tr><td colspan="5" class="muted">${esc(T("Акций пока нет"))}</td></tr>`}</tbody></table></div>
      <p class="muted small" style="margin:8px 0 0">${esc(T("Показы – сколько раз акция была в ленте «Акции» у покупателей и гостей; открытия – нажатия «О бизнесе» на карточке акции."))}</p></section>`;
  periodWire(el, p, np => admStats(el, ov, np, sort, osort));
  $$("#bt th", el).forEach(x => x.onclick = () => admStats(el, ov, p, x.dataset.c, osort));
  $$("#ot th", el).forEach(x => x.onclick = () => admStats(el, ov, p, sort, x.dataset.c));
}
const STAT_KINDS_ADMIN = [["call", "Позвонить"], ["site", "Сайт"], ["pay", "Оплатить"], ["ios", "App Store"], ["android", "Google Play"], ["map", "Открыть на карте"], ["email", "Почта"]];

/* сайты из мастера «Мой сайт»: проверка командой перед первой публикацией (бета) */
const SITE_ST = {review: ["warn", "На проверке"], generating: ["", "Создаётся"], rejected: ["bad", "Отклонён"], live: ["ok", "Опубликован"], "": ["", "Нет сайта"]};
async function admSites(el) {
  const [d, rl] = await Promise.all([api("/api/admin/sites"), api("/api/admin/site-rules")]);
  const rulesHtml = `<details class="panel site-rules" ${rl.items.length ? "" : "open"}><summary><b>${esc(T("Правила генератора"))}</b> <span class="muted small">· ${esc(T("включено: {n}", {n: rl.items.filter(r => r.active).length}))}</span></summary>
    <p class="muted small">${esc(T("Уроки из проверок: включённые правила получает каждая следующая генерация. Пишите коротко и конкретно, лучше по-английски."))}</p>
    <div class="list">${rl.items.map(r => `<label class="item rule-row"><input type="checkbox" data-rule="${r.id}" ${r.active ? "checked" : ""}><span><span${r.active ? "" : ' class="muted"'}>${esc(r.text)}</span>
      <span class="muted small">${esc(fmtDate(r.created))}${r.business ? " · " + esc(r.business) : ""}</span></span></label>`).join("")}</div>
    <form class="row" id="ruleadd" style="margin-top:8px"><input class="inp" name="text" maxlength="500" placeholder="${esc(T("Новое правило, например: Never use a store screenshot as the hero"))}" style="flex:1;min-width:0">
      <button class="btn sm">${esc(T("Добавить"))}</button></form></details>`;
  const src = s => [s.website && ["Сайт", s.website], s.ios && ["App Store", s.ios], s.android && ["Google Play", s.android], s.instagram && ["Instagram", s.instagram],
    s.facebook && ["Facebook", s.facebook], s.tiktok && ["TikTok", s.tiktok]].filter(Boolean);
  el.innerHTML = rulesHtml + (d.items.length ? `<div class="list">${d.items.map(x => `<div class="item site-rev" data-id="${x.id}"><div style="min-width:0">
      <b>${esc(x.name)}</b> <span class="pill ${SITE_ST[x.state][0]}">${esc(T(SITE_ST[x.state][1]))}</span>
      <p class="muted small">${x.subdomain ? esc(x.subdomain + ".selecta.my") : ""}${x.updated ? " · " + esc(fmtDate(x.updated)) : ""}${x.tokens ? " · " + esc(T("токенов: {n}", {n: x.tokens.toLocaleString(LANG)})) : ""}</p>
      ${src(x.src).length ? `<p class="small"><span class="muted">${esc(T("Откуда собран:"))}</span> ${src(x.src).map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join(" · ")}${x.src.files && x.src.files.length ? " · " + esc(T("файлов: {n}", {n: x.src.files.length})) : ""}</p>` : ""}
      ${x.src.about ? `<p class="small muted" style="white-space:pre-line">${esc(x.src.about.slice(0, 400))}</p>` : ""}
      ${x.check.length ? `<details class="small"><summary>${esc(T("Что проверить глазами"))} (${x.check.length})</summary><ul>${x.check.map(c => `<li>${esc(c)}</li>`).join("")}</ul></details>` : ""}
      ${x.state === "rejected" && x.note ? `<p class="small"><b>${esc(T("Причина:"))}</b> ${esc(x.note)}</p>` : ""}
      ${x.state === "review" ? `<div class="row" style="margin-top:8px">${x.preview ? `<a class="btn sand sm" href="${esc(x.preview)}" target="_blank" rel="noopener">${esc(T("Открыть черновик"))} ↗</a>` : ""}
        <button class="btn sm" data-ok>${esc(T("Одобрить и опубликовать"))}</button><button class="btn danger sm" data-no>${esc(T("Отклонить"))}</button></div>
        <form class="rej" hidden><textarea class="ta" name="note" maxlength="800" placeholder="${esc(T("Что поправить – это увидит владелец"))}"></textarea>
          <label class="ck small"><input type="checkbox" name="rule"> <span>${esc(T("Сделать правилом для всех следующих сайтов"))}</span></label>
          <div class="row"><button class="btn danger sm">${esc(T("Отклонить с этой причиной"))}</button></div></form>` : x.url ? `<a class="btn ghost sm" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(T("Открыть сайт"))} ↗</a>` : ""}
    </div></div>`).join("")}</div>` : `<div class="empty"><h3>${esc(T("Пока нет сайтов из мастера"))}</h3><p>${esc(T("Когда бизнес создаст сайт во вкладке «Мой сайт», он появится здесь на проверку."))}</p></div>`);
  el.onclick = async e => {
    const it = e.target.closest(".site-rev"); if (!it) return;
    if (e.target.closest("[data-ok]")) {
      if (!confirm(T("Опубликовать сайт? Он откроется для всех, владелец получит письмо."))) return;
      try { await api(`/api/admin/sites/${it.dataset.id}/approve`, {}); toast(T("Опубликовано")); admSites(el); } catch (x) { toast(T(x.message)); }
    }
    if (e.target.closest("[data-no]")) { const f = $(".rej", it); f.hidden = !f.hidden; if (!f.hidden) f.note.focus(); }
  };
  el.onsubmit = async e => {
    e.preventDefault();
    if (e.target.id === "ruleadd") {
      try { await api("/api/admin/site-rules", {text: e.target.text.value}); toast(T("Правило добавлено")); admSites(el); } catch (x) { toast(T(x.message)); }
      return;
    }
    const it = e.target.closest(".site-rev");
    try { await api(`/api/admin/sites/${it.dataset.id}/reject`, {note: e.target.note.value, rule: e.target.rule.checked}); toast(T("Отклонено – владелец получил письмо")); admSites(el); } catch (x) { toast(T(x.message)); }
  };
  el.onchange = async e => { const r = e.target.dataset.rule; if (!r) return; await put(`/api/admin/site-rules/${r}`, {active: e.target.checked}); admSites(el); };
}
