/* Песочница: кабинет бизнеса — карточка, акции, заявки, приглашения, аккаунт. */
"use strict";
const COLORS = ["#0F6E64", "#2563EB", "#7C3AED", "#DB2777", "#C2462B", "#D97706", "#15803D", "#334155"];
const BK_STATUS = [["new", "Новая"], ["confirmed", "Подтверждена"], ["done", "Выполнена"], ["declined", "Отклонена"]];

ROUTES.cabinet = async (view, [tab]) => {
  const me = S.meta.me;
  if (!me) return go("#/login");
  if (me.role === "owner") return go("#/admin");
  const d = await api("/api/cabinet"), b = d.business;
  tab = tab || "card";
  const fresh = d.bookings.filter(x => x.status === "new").length;
  const status = b.status === "pending" ? `<p class="note">Карточка на проверке у команды Песочницы. Пока заполните её — после одобрения она появится в каталоге.</p>`
    : b.status === "blocked" ? `<p class="note bad">Карточка заблокирована. Напишите в поддержку, чтобы разобраться.</p>`
    : b.paused ? `<p class="note">Карточка на паузе и скрыта из каталога. Включить её можно во вкладке «Карточка».</p>` : "";
  view.innerHTML = `<section class="hero"><div><h1>${esc(b.name)}</h1><p class="lead">Кабинет бизнеса · ${esc(me.email)}</p></div>
      <a class="btn ghost" href="#/b/${encodeURIComponent(b.slug)}">Моя страница</a></section>
    ${status ? `<div style="margin-bottom:16px">${status}</div>` : ""}
    ${tabs("cabinet", [["card", "Карточка"], ["offers", "Акции"], ["bookings", "Заявки", fresh], ["invite", "Приглашения"], ["account", "Аккаунт"]], tab)}
    <div id="tab"></div>`;
  const T = {card: cabCard, offers: cabOffers, bookings: cabBookings, invite: cabInvite, account: cabAccount}[tab] || cabCard;
  T($("#tab"), d);
};

function cabCard(el, d) {
  const b = d.business;
  let color = b.color;
  el.innerHTML = `<form class="panel form" id="cf">
    <div><h2>Как вас видят в каталоге</h2><p class="lead small">Заполните главное: название, категорию, город и пару строк о себе. Остальное — по желанию.</p></div>
    <div class="logo-edit"><span id="lg">${logoHtml(b, "lg")}</span>
      <div class="row"><label class="btn ghost sm">Загрузить логотип<input type="file" id="lf" accept="image/png,image/jpeg,image/webp" hidden></label>
        ${b.logo ? `<button type="button" class="btn ghost sm" id="ldel">Убрать</button>` : ""}<small class="muted">PNG, JPG или WebP до 2 МБ, лучше квадрат</small></div></div>
    <div class="grid2">
      <label class="field"><span>Название</span><input class="inp" name="name" value="${esc(b.name)}" maxlength="60" required></label>
      <label class="field"><span>Категория</span><select class="sel" name="category">${d.categories.map(c => `<option ${c === b.category ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
      <label class="field"><span>Город</span><input class="inp" name="city" value="${esc(b.city)}" maxlength="60" placeholder="Например: Лиссабон или «Онлайн»"></label>
      <label class="field"><span>Телефон для звонков</span><input class="inp" name="phone" type="tel" value="${esc(b.phone)}" maxlength="30"><small>На телефоне клиента будет кнопка «Позвонить»</small></label>
    </div>
    <label class="field"><span>Коротко — чем вы полезны</span><input class="inp" name="short" value="${esc(b.short)}" maxlength="140" placeholder="Одна фраза для карточки в каталоге"></label>
    <label class="field"><span>Подробно о вас</span><textarea class="ta" name="about" maxlength="3000">${esc(b.about)}</textarea></label>
    <h3>Ссылки</h3>
    <div class="grid2">
      <label class="field"><span>Сайт</span><input class="inp" name="website" value="${esc(b.website)}" placeholder="https://"></label>
      <label class="field"><span>Почта для клиентов</span><input class="inp" name="email" type="email" value="${esc(b.email)}"></label>
      <label class="field"><span>Приложение в App Store</span><input class="inp" name="ios_url" value="${esc(b.ios_url)}" placeholder="https://apps.apple.com/…"></label>
      <label class="field"><span>Приложение в Google Play</span><input class="inp" name="android_url" value="${esc(b.android_url)}" placeholder="https://play.google.com/…"></label>
    </div>
    <label class="field"><span>Ссылка на оплату</span><input class="inp" name="pay_url" value="${esc(b.pay_url)}" placeholder="https://"><small>Если принимаете оплату онлайн (например, Stripe или PayPal), вставьте ссылку — на вашей странице появится кнопка «Оплатить». Деньги идут вам напрямую.</small></label>
    <div class="field"><span>Цвет страницы</span><div class="colors" id="cl">${COLORS.map(c => `<button type="button" data-c="${c}" class="${c.toLowerCase() === color.toLowerCase() ? "on" : ""}" style="background:${c}" aria-label="Цвет ${c}"></button>`).join("")}</div></div>
    <label class="ck"><input type="checkbox" name="booking_on" ${b.booking_on ? "checked" : ""}> <span><b>Принимать заявки на запись</b><br><span class="muted small">Клиенты оставят имя и телефон, заявки появятся во вкладке «Заявки».</span></span></label>
    <label class="ck"><input type="checkbox" name="paused" ${b.paused ? "checked" : ""}> <span><b>Поставить карточку на паузу</b><br><span class="muted small">Скроем её из каталога, пока не снимете отметку.</span></span></label>
    <p class="msg" id="cm"></p>
    <div class="row"><button class="btn">Сохранить</button></div>
  </form>`;
  $$("#cl button").forEach(x => x.onclick = () => { color = x.dataset.c; $$("#cl button").forEach(y => y.classList.toggle("on", y === x)); });
  $("#lf").onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 2 * 1024 * 1024) return say($("#cm"), "Картинка больше 2 МБ — уменьшите её");
    try { await api("/api/cabinet/logo", f); toast("Логотип загружен"); render(); } catch (x) { say($("#cm"), x.message); }
  };
  if ($("#ldel")) $("#ldel").onclick = async () => { await del("/api/cabinet/logo"); render(); };
  $("#cf").onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target), body = Object.fromEntries(f);
    body.booking_on = f.has("booking_on"); body.paused = f.has("paused"); body.color = color;
    await busy($("#cf button.btn:last-child"), async () => {
      try { await put("/api/cabinet/card", body); say($("#cm"), "Сохранено", true); toast("Карточка сохранена"); }
      catch (x) { say($("#cm"), x.message); }
    });
  };
}

function offerForm(o = {}) {
  return `<form class="form panel" data-id="${o.id || ""}">
    <h3>${o.id ? "Изменить акцию" : "Новая акция"}</h3>
    <div class="grid2"><label class="field"><span>Заголовок</span><input class="inp" name="title" value="${esc(o.title)}" maxlength="80" required placeholder="Например: Первое занятие бесплатно"></label>
      <label class="field"><span>Цена или скидка</span><input class="inp" name="price" value="${esc(o.price)}" maxlength="40" placeholder="−20%, 15 €, 2 по цене 1"></label></div>
    <label class="field"><span>Условия</span><textarea class="ta" name="text" maxlength="600" style="min-height:70px">${esc(o.text)}</textarea></label>
    <div class="grid2"><label class="field"><span>Действует до <small>(необязательно)</small></span><input class="inp" name="until" type="date" value="${esc(o.until)}"></label>
      <label class="ck" style="align-self:end"><input type="checkbox" name="active" ${o.active === false ? "" : "checked"}> <span>Показывать в каталоге</span></label></div>
    <p class="msg"></p><div class="row"><button class="btn">${o.id ? "Сохранить" : "Добавить"}</button><button type="button" class="btn ghost" data-cancel>Отмена</button></div></form>`;
}

function cabOffers(el, d) {
  const state = o => o.hidden ? `<span class="pill bad">Скрыта командой</span>` : o.expired ? `<span class="pill">Закончилась</span>`
    : o.active ? `<span class="pill ok">Видна</span>` : `<span class="pill">Выключена</span>`;
  el.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:12px"><p class="muted" style="margin:0">Акции видны на вашей странице и в общей ленте «Акции».</p>
      <button class="btn" id="add">+ Добавить акцию</button></div><div id="of"></div>
    <div class="list">${d.offers.map(o => `<div class="item" data-id="${o.id}"><div><b>${esc(o.title)}</b> ${o.price ? `<span class="pill warn">${esc(o.price)}</span>` : ""} ${state(o)}
        ${o.text ? `<p>${esc(o.text)}</p>` : ""}${o.until ? `<p class="muted small">До ${esc(fmtDay(o.until))}</p>` : ""}</div>
        <div class="row"><button class="btn ghost sm" data-edit>Изменить</button><button class="btn danger sm" data-del>Удалить</button></div></div>`).join("")
      || `<div class="empty"><h3>Акций пока нет</h3><p>Добавьте первое предложение — оно появится на вашей странице и в ленте.</p></div>`}</div>`;
  const open = o => {
    $("#of").innerHTML = offerForm(o);
    const f = $("#of form");
    f.scrollIntoView({behavior: "smooth", block: "center"}); f.title.focus({preventScroll: true});
    $("[data-cancel]", f).onclick = () => { $("#of").innerHTML = ""; };
    f.onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(f), body = {title: fd.get("title"), price: fd.get("price"), text: fd.get("text"), until: fd.get("until"), active: fd.has("active")};
      try { o && o.id ? await put(`/api/cabinet/offers/${o.id}`, body) : await api("/api/cabinet/offers", body); toast("Сохранено"); render(); }
      catch (x) { say($(".msg", f), x.message); }
    };
  };
  $("#add").onclick = () => open();
  $$(".item[data-id]", el).forEach(row => {
    const o = d.offers.find(x => x.id === +row.dataset.id);
    $("[data-edit]", row).onclick = () => open(o);
    $("[data-del]", row).onclick = async () => { if (confirm(`Удалить акцию «${o.title}»?`)) { await del(`/api/cabinet/offers/${o.id}`); render(); } };
  });
}

function cabBookings(el, d) {
  if (!d.business.booking_on) el.innerHTML = `<p class="note" style="margin-bottom:12px">Запись выключена — включите её во вкладке «Карточка», чтобы клиенты могли оставлять заявки.</p>`;
  el.insertAdjacentHTML("beforeend", `<div class="list">${d.bookings.map(k => `<div class="item" data-id="${k.id}">
      <div><b>${esc(k.name)}</b> · <a class="tel" href="${esc(telHref(k.phone))}">${esc(k.phone)}</a>
        <p class="muted small">${esc(fmtDate(k.created))}${k.offer ? " · по акции «" + esc(k.offer) + "»" : ""}</p>
        ${k.wish ? `<p><b>Когда удобно:</b> ${esc(k.wish)}</p>` : ""}${k.comment ? `<p>${esc(k.comment)}</p>` : ""}</div>
      <div class="seg">${BK_STATUS.map(([s, n]) => `<button data-s="${s}" class="${k.status === s ? "on" : ""}">${n}</button>`).join("")}</div></div>`).join("")
    || `<div class="empty"><h3>Заявок пока нет</h3><p>Когда клиент запишется через вашу страницу, заявка появится здесь.</p></div>`}</div>`);
  $$(".item[data-id]", el).forEach(row => $$("[data-s]", row).forEach(btn => btn.onclick = async () => {
    try { await put(`/api/cabinet/bookings/${row.dataset.id}`, {status: btn.dataset.s}); $$("[data-s]", row).forEach(x => x.classList.toggle("on", x === btn)); }
    catch (x) { toast(x.message); }
  }));
}

function cabInvite(el, d) {
  const b = d.business, st = {pending: ["warn", "на проверке"], active: ["ok", "в каталоге"], blocked: ["bad", "заблокирован"]};
  el.innerHTML = `<section class="panel"><h2>Пригласите другие бизнесы</h2><p class="lead">${esc(d.ref_text)}</p>
      <div class="copy" style="margin-top:14px"><input class="inp" id="rl" value="${esc(b.ref_link)}" readonly aria-label="Ваша ссылка"><button class="btn" id="rc">Скопировать</button></div>
      <p class="muted small" style="margin:8px 0 0">Ваш код: <b>${esc(b.ref_code)}</b></p></section>
    <section class="panel"><h2>Присоединились по вашей ссылке: ${d.invited.length}</h2>
      <div class="list" style="margin-top:12px">${d.invited.map(x => `<div class="item"><div><b>${esc(x.name)}</b><p class="muted small">${esc(fmtDate(x.created))}</p></div>
        <span class="pill ${st[x.status][0]}">${st[x.status][1]}</span></div>`).join("") || `<p class="muted" style="margin:0">Пока никого — отправьте ссылку знакомым владельцам приложений.</p>`}</div></section>`;
  $("#rc").onclick = () => copy(b.ref_link, $("#rl"));
}

function cabAccount(el) {
  el.innerHTML = `<form class="panel form" id="pf" style="max-width:480px"><h2>Сменить пароль</h2>
      <input type="email" autocomplete="username" value="${esc(S.meta.me.email)}" hidden>
      <label class="field"><span>Текущий пароль</span><input class="inp" name="old" type="password" autocomplete="current-password" required></label>
      <label class="field"><span>Новый пароль</span><input class="inp" name="new" type="password" autocomplete="new-password" minlength="8" required></label>
      <p class="msg" id="pm"></p><div class="row"><button class="btn">Сохранить</button></div></form>
    <section class="panel" style="max-width:480px"><h2>Выход</h2><p class="lead small">Выйти из кабинета на этом устройстве.</p><button class="btn ghost" id="out" style="margin-top:12px">Выйти</button></section>`;
  $("#pf").onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    try { await api("/api/auth/password", {old: f.get("old"), new: f.get("new")}); e.target.reset(); say($("#pm"), "Пароль изменён", true); }
    catch (x) { say($("#pm"), x.message); }
  };
  $("#out").onclick = async () => { await api("/api/auth/logout", {}); go("#/"); };
}
