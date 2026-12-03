/* Песочница: кабинет бизнеса – карточка, акции, заявки, приглашения, аккаунт. */
"use strict";
const COLORS = ["#0F6E64", "#2563EB", "#7C3AED", "#DB2777", "#C2462B", "#D97706", "#15803D", "#334155"];
const BK_STATUS = [["new", "Новая"], ["confirmed", "Подтверждена"], ["done", "Выполнена"], ["declined", "Отклонена"]];

/* #/manage/ID[/вкладка] – суперадмин заполняет кабинет за бизнес (заголовок X-As-Business, см. api()) */
ROUTES.manage = async (view, [id, tab]) => {
  if (!S.meta.me || S.meta.me.role !== "owner") return go("#/admin", true);
  return ROUTES.cabinet(view, [tab], id);
};

ROUTES.cabinet = async (view, [tab], asId) => {
  const me = S.meta.me;
  if (!me) { try { sessionStorage.setItem("sb_after", location.hash); } catch { /* не страшно */ } return go("#/login", true); }  // ссылка из письма: после входа – туда же
  if (me.role === "owner" && !asId) return go("#/admin", true);
  const d = await api("/api/cabinet"), b = d.business;
  const base = asId ? `manage/${asId}` : "cabinet";
  tab = tab || (b.landing_url ? "site" : "card");
  if (b.suspended && !asId) tab = "billing";  // приостановлен: доступна только оплата (и поддержка в шапке)
  const fresh = d.bookings.filter(x => x.status === "new").length;
  const due = b.pay_due ? fmtDay(new Date(b.pay_due * 1000).toISOString().slice(0, 10)) : "";
  const status = b.suspended ? `<p class="note bad">${esc(T(asId ? "Кабинет приостановлен: тариф не оплачен к сроку ({d}). Бизнеса нет в каталоге и акциях; владельцу доступна только «Оплата»." : "Кабинет приостановлен: тариф не оплачен к сроку ({d}). Карточка и акции скрыты из каталога. Оплатите тариф – всё вернётся сразу. Вопросы – в «Поддержку».", {d: due}))}</p>`
    : b.status === "pending" ? `<p class="note">${esc(T("Карточка на проверке у команды Песочницы. Пока заполните её – после одобрения она появится в каталоге."))}</p>`
    : b.status === "blocked" ? `<p class="note bad">${esc(T("Карточка заблокирована. Напишите в поддержку, чтобы разобраться."))}</p>`
    : b.paused ? `<p class="note">${esc(T("Карточка на паузе и скрыта из каталога. Включить её можно во вкладке «Карточка»."))}</p>`
    : !b.short ? `<p class="note">${esc(T("Добро пожаловать! Заполните карточку – она появится в каталоге, как только вы напишете «Коротко – чем вы полезны». Потом добавьте акции во вкладке «Акции»."))}</p>` : "";
  const plan = S.meta.plans.find(p => p.key === b.plan);
  // меню кабинета: главное – сайт, заявки, акции, статистика, отзывы; ниже – настройки, команда, тариф
  const I = {site: "M3 5h18v12H3zM8 21h8M12 17v4", bookings: "M4 4h16v16H4zM4 9h16M9 4v5", offers: "M3 12l9-9h9v9l-9 9zM16 8h.01", stats: "M4 20V10M10 20V4M16 20v-7M22 20H2",
    reviews: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z", card: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 14H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 3.1V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 10h.1a2 2 0 1 1 0 4H21a1.7 1.7 0 0 0-1.6 1z",
    team: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8", billing: "M2 6h20v12H2zM2 10h20",
    invite: "M4 12v8h16v-8M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7z", account: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"};
  const items = b.suspended && !asId ? [["billing", "Тариф и оплата"]]
    : [["site", "Мой сайт"], ["bookings", "Заявки", fresh], ["offers", "Акции и скидки"], ["stats", "Статистика"], ["reviews", "Отзывы"], "-",
       ["card", b.landing_url ? "Контакты и карточка" : "Карточка"], ["team", "Команда"], ["billing", "Тариф и оплата"], ["invite", "Приглашения", 0, !b.ref_link], ...(asId ? [] : [["account", "Аккаунт"]])];
  const nav = items.map(it => it === "-" ? `<span class="cn-sep"></span>` : `<a href="#/${base}/${it[0]}" class="${it[0] === tab ? "on" : ""}${it[3] ? " locked" : ""}"${it[3] ? ` title="${esc(T("Появятся после публикации сайта"))}"` : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[it[0]]}"/></svg><span>${esc(T(it[1]))}</span>${it[3] ? `<i class="lock" aria-hidden="true">🔒</i>` : ""}${it[2] ? `<i class="n">${it[2]}</i>` : ""}</a>`).join("");
  const site = b.landing_url ? b.landing_url.replace("https://", "") : "";
  view.innerHTML = `${backBar(asId ? "#/admin/businesses" : "#/")}${asId ? `<p class="note manage-note">${esc(T("Вы в кабинете «{b}» как команда Песочницы. Все изменения запишутся в его историю от вашего имени.", {b: b.name}))}
      <a href="#/admin/businesses">${esc(T("← В Админку"))}</a></p>` : ""}
    <div class="cab"><header class="cab-top">${logoHtml(b, "cab-logo")}<div class="cab-id"><b>${esc(b.name)}</b>
        <span class="muted small">${site ? esc(site) : esc(T("Кабинет бизнеса"))}${plan ? ` · ${esc(T("Тариф «{p}»", {p: T(plan.name)}))}` : ""}</span></div>
        ${b.landing_url ? `<span class="pill ${b.landing_draft ? "warn" : "ok"} cab-st">${esc(T(b.landing_draft ? "Есть неопубликованные правки" : "Сайт опубликован"))}</span>`
          : b.site_state === "review" ? `<span class="pill warn">${esc(T("Сайт на проверке"))}</span>` : b.site_state === "rejected" ? `<span class="pill bad">${esc(T("Сайт нужно поправить"))}</span>`
          : b.site_state === "generating" ? `<span class="pill">${esc(T("Сайт создаётся"))}</span>` : ""}
        <span class="cab-sp"></span>
        ${b.landing_url ? `<a class="btn sm" href="${esc(b.landing_url)}" target="_blank" rel="noopener">${esc(T("Открыть мой сайт"))} ↗</a>
          <button type="button" class="btn ghost sm" id="cabshare">${esc(T("Поделиться"))}</button>` : `<a class="btn ghost sm" href="#/b/${encodeURIComponent(b.slug)}">${esc(T("Моя страница"))}</a>`}</header>
      ${status ? `<div class="cab-note">${status}</div>` : ""}
      <div class="cab-body"><nav class="cab-nav">${nav}</nav><div id="tab" class="cab-main"></div></div></div>`;
  if ($("#cabshare")) $("#cabshare").onclick = async () => {
    try { if (navigator.share) { await navigator.share({title: b.name, url: b.landing_url}); return; } } catch { return; }
    copy(b.landing_url); toast(T("Ссылка на сайт скопирована"));
  };
  const fn = {site: cabSite, card: cabCard, offers: cabOffers, bookings: cabBookings, reviews: cabReviews, stats: cabStats, team: cabTeam, billing: cabBilling, invite: cabInvite, account: cabAccount}[tab] || cabCard;
  fn($("#tab"), d);
};

function cabCard(el, d) {
  const b = d.business;
  let color = b.color;
  el.innerHTML = `<form class="panel form" id="cf">
    <div><h2>${esc(T("Как вас видят в каталоге"))}</h2><p class="lead small">${esc(T("Заполните главное: название, категорию, город и пару строк о себе. Остальное – по желанию."))}</p></div>
    <div class="logo-edit"><span id="lg">${logoHtml(b, "lg")}</span>
      <div class="row"><label class="btn ghost sm">${esc(T("Загрузить логотип"))}<input type="file" id="lf" accept="image/png,image/jpeg,image/webp" hidden></label>
        ${b.logo ? `<button type="button" class="btn ghost sm" id="ldel">${esc(T("Убрать"))}</button>` : ""}<small class="muted">${esc(T("PNG, JPG или WebP до 2 МБ, лучше квадрат"))}</small></div></div>
    <div class="field"><span>${esc(T("Обложка"))} <small>${esc(T("(необязательно)"))}</small></span>
      <div class="row img-pick"><span class="img-thumb">${b.cover ? `<img src="${esc(fileUrl(b.cover))}" alt="">` : ""}</span>
        <label class="btn ghost sm">${esc(T(b.cover ? "Заменить обложку" : "Загрузить обложку"))}<input type="file" id="cvf" accept="image/png,image/jpeg" hidden></label>
        ${b.cover ? `<button type="button" class="btn ghost sm" id="cvdel">${esc(T("Убрать"))}</button>` : ""}</div>
      <small>${esc(T("Фото вашего места или продукта: JPG или PNG, ровно 1280 × 720 пикселей, до 2 МБ. Видна на карточке в каталоге и сверху вашей страницы."))}</small></div>
    <div class="grid2">
      <label class="field"><span>${esc(T("Название"))}</span><input class="inp" name="name" value="${esc(b.name)}" maxlength="60" required></label>
      <label class="field"><span>${esc(T("Категория"))}</span><select class="sel" name="category">${d.categories.map(c => `<option value="${esc(c)}" ${c === b.category ? "selected" : ""}>${esc(catName(c))}</option>`).join("")}</select></label>
      <label class="field"><span>${esc(T("Телефон для звонков"))}</span><input class="inp" name="phone" type="tel" value="${esc(b.phone)}" maxlength="30"><small>${esc(T("На телефоне клиента будет кнопка «Позвонить»"))}</small></label>
      <label class="field"><span>${esc(T("Сайт"))}</span><input class="inp" name="website" type="url" value="${esc(b.website)}" placeholder="https://"><small>${esc(T("Кнопка «Сайт» на вашей странице"))}</small></label>
      <label class="field"><span>${esc(T("Почта для клиентов"))}</span><input class="inp" name="email" type="email" value="${esc(b.email)}"><small>${esc(T("Видна в «Контактах» на вашей странице"))}</small></label>
    </div>
    <div class="field"><span>${esc(T("Где вы работаете"))}</span>
      <div class="locs" id="locs"></div>
      <div class="row"><button type="button" class="btn ghost sm" id="addloc">+ ${esc(T("Добавить адрес"))}</button>
        <span class="muted small">${esc(d.places_limit ? T("По тарифу: до {n}", {n: d.places_limit}) : T("По тарифу: без ограничений"))}</span></div>
      <label class="ck"><input type="checkbox" name="online" ${b.online ? "checked" : ""}> <span><b>${esc(T("Работаем онлайн"))}</b><br><span class="muted small">${esc(T("Клиенты из любой страны: онлайн-занятия, консультации, приложение."))}</span></span></label>
    </div>
    <label class="field"><span>${esc(T("Коротко – чем вы полезны"))}</span><input class="inp" name="short" value="${esc(b.short)}" maxlength="140" placeholder="${esc(T("Одна фраза для карточки в каталоге"))}"></label>
    <label class="field"><span>${esc(T("Подробно о вас"))}</span><textarea class="ta" name="about" maxlength="3000">${esc(b.about)}</textarea></label>
    <p class="muted small" style="margin:-6px 0 0">${esc(T("Тексты карточки и акций показываются так, как вы их написали, – на любом языке сайта."))}</p>
    <h3>${esc(T("Приложения и оплата"))}</h3>
    <div class="grid2">
      <label class="field"><span>${esc(T("Приложение в App Store"))}</span><input class="inp" name="ios_url" value="${esc(b.ios_url)}" placeholder="https://apps.apple.com/…"></label>
      <label class="field"><span>${esc(T("Приложение в Google Play"))}</span><input class="inp" name="android_url" value="${esc(b.android_url)}" placeholder="https://play.google.com/…"></label>
    </div>
    <label class="field"><span>${esc(T("Ссылка на оплату"))}</span><input class="inp" name="pay_url" value="${esc(b.pay_url)}" placeholder="https://"><small>${esc(T("Если принимаете оплату онлайн (например, Stripe или PayPal), вставьте ссылку – на вашей странице появится кнопка «Оплатить». Деньги идут вам напрямую."))}</small></label>
    <div class="field"><span>${esc(T("Цвет страницы"))}</span><div class="colors" id="cl">${COLORS.map(c => `<button type="button" data-c="${c}" class="${c.toLowerCase() === color.toLowerCase() ? "on" : ""}" style="background:${c}" aria-label="${esc(T("Цвет {c}", {c}))}"></button>`).join("")}</div></div>
    <label class="ck"><input type="checkbox" name="booking_on" ${b.booking_on ? "checked" : ""}> <span><b>${esc(T("Принимать заявки на запись"))}</b><br><span class="muted small">${esc(T("Клиенты оставят имя и телефон, заявки появятся во вкладке «Заявки»."))}</span></span></label>
    <label class="ck"><input type="checkbox" name="paused" ${b.paused ? "checked" : ""}> <span><b>${esc(T("Поставить карточку на паузу"))}</b><br><span class="muted small">${esc(T("Скроем её из каталога, пока не снимете отметку."))}</span></span></label>
    <p class="msg" id="cm"></p>
    <div class="row" id="csrow" hidden><button class="btn" id="csave">${esc(T("Сохранить"))}</button><span class="muted small">${esc(T("Есть несохранённые изменения"))}</span></div>
  </form>`;
  // адреса: страна (список ISO, названия от браузера) + город + адрес; «×» убирает строку
  const ccOpts = cc => `<option value="">${esc(T("Страна"))}</option>` + countriesSorted(S.meta.countries).map(c => `<option value="${c}" ${c === cc ? "selected" : ""}>${flag(c)} ${esc(countryName(c))}</option>`).join("");
  const locRow = (p = {}) => `<div class="loc"><select class="sel" data-k="country" aria-label="${esc(T("Страна"))}">${ccOpts(p.country)}</select>
    <input class="inp" data-k="city" value="${esc(p.city)}" maxlength="60" placeholder="${esc(T("Город"))}" aria-label="${esc(T("Город"))}">
    <input class="inp" data-k="address" value="${esc(p.address)}" maxlength="160" placeholder="${esc(T("Адрес (необязательно)"))}" aria-label="${esc(T("Адрес"))}">
    <input class="inp" data-k="map_url" type="url" value="${esc(p.map_url)}" placeholder="${esc(T("Ссылка на Google Maps (необязательно)"))}" aria-label="${esc(T("Ссылка на Google Maps"))}">
    <button type="button" class="x-del" aria-label="${esc(T("Убрать адрес"))}" title="${esc(T("Убрать адрес"))}"><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button></div>`;
  $("#locs").innerHTML = (b.locations.length ? b.locations : [{}]).map(locRow).join("");
  $("#addloc").onclick = () => {
    const last = $$("#locs .loc").pop();
    $("#locs").insertAdjacentHTML("beforeend", locRow({country: last ? $("[data-k=country]", last).value : ""}));
    $("#locs .loc:last-child [data-k=city]").focus();
  };
  $("#locs").onclick = e => { const x = e.target.closest(".x-del"); if (x) x.closest(".loc").remove(); };
  $$("#cl button").forEach(x => x.onclick = () => { color = x.dataset.c; $$("#cl button").forEach(y => y.classList.toggle("on", y === x)); });
  $("#lf").onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 2 * 1024 * 1024) return say($("#cm"), T("Картинка больше 2 МБ – уменьшите её"));
    try { await api("/api/cabinet/logo", f); toast(T("Логотип загружен")); render(); } catch (x) { say($("#cm"), x.message); }
  };
  if ($("#ldel")) $("#ldel").onclick = async () => { await del("/api/cabinet/logo"); render(); };
  if ($("#cvdel")) $("#cvdel").onclick = async () => { await del("/api/cabinet/cover"); render(); };
  $("#cvf").onchange = e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    if (!/^image\/(png|jpeg)$/.test(f.type)) return say($("#cm"), T("Обложка: только JPG или PNG"));
    if (f.size > 2 * 1024 * 1024) return say($("#cm"), T("Картинка больше 2 МБ – уменьшите её"));
    const url = URL.createObjectURL(f), im = new Image();
    im.onload = async () => {
      URL.revokeObjectURL(url);
      if (im.naturalWidth !== 1280 || im.naturalHeight !== 720) return say($("#cm"), T("Нужен размер ровно 1280 × 720 пикселей, а у этой картинки {w} × {h}", {w: im.naturalWidth, h: im.naturalHeight}));
      try { await api("/api/cabinet/cover", f); toast(T("Обложка загружена")); render(); } catch (x) { say($("#cm"), x.message); }
    };
    im.src = url;
  };
  const collect = () => {
    const f = new FormData($("#cf")), body = Object.fromEntries(f);
    body.booking_on = f.has("booking_on"); body.paused = f.has("paused"); body.online = f.has("online"); body.color = color;
    body.locations = $$("#locs .loc").map(r => Object.fromEntries($$("[data-k]", r).map(i => [i.dataset.k, i.value.trim()])));
    return body;
  };
  // «Сохранить» – только когда что-то изменили (сравниваем с тем, что сохранено)
  let saved = JSON.stringify(collect());
  const dirty = () => { $("#csrow").hidden = JSON.stringify(collect()) === saved; };
  $("#cf").addEventListener("input", dirty); $("#cf").addEventListener("change", dirty); $("#cf").addEventListener("click", () => setTimeout(dirty));
  $("#cf").onsubmit = async e => {
    e.preventDefault();
    const body = collect();
    await busy($("#csave"), async () => {
      try { await put("/api/cabinet/card", body); saved = JSON.stringify(body); dirty(); say($("#cm"), T("Сохранено"), true); toast(T("Карточка сохранена")); }
      catch (x) { say($("#cm"), x.message); }
    });
  };
}

function offerForm(o = {}) {
  // под каждым полем – где и как оно видно на карточке акции (см. предпросмотр справа)
  const hint = t => `<small>${esc(T(t))}</small>`;
  return `<form class="form panel" data-id="${o.id || ""}"><button type="button" class="x-close" data-cancel aria-label="${esc(T("Закрыть"))}" title="${esc(T("Закрыть"))}"><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>
    <h3>${esc(T(o.id ? "Изменить акцию" : "Новая акция"))}</h3>
    <div class="field"><span>${esc(T("Готовая картинка"))} <small>${esc(T("(необязательно)"))}</small></span>
      <div class="row img-pick"><span class="img-thumb" id="ofimg">${o.image ? `<img src="${esc(fileUrl(o.image))}" alt="">` : ""}</span>
        <label class="btn ghost sm">${esc(T(o.image ? "Заменить картинку" : "Загрузить картинку"))}<input type="file" id="ofile" accept="image/png,image/jpeg" hidden></label>
        <button type="button" class="btn ghost sm" id="ofimg-del" ${o.image ? "" : "hidden"}>${esc(T("Убрать"))}</button></div>
      <input type="hidden" name="image" value="${esc(o.image ? o.image.split("/").pop() : "")}">
      ${hint("JPG или PNG, ровно 1280 × 720 пикселей (16:9), до 2 МБ. Показывается целиком вверху карточки. Если на картинке уже есть вся информация об акции – заголовок можно не заполнять.")}</div>
    <div class="grid2"><label class="field"><span>${esc(T("Заголовок"))}</span><input class="inp" name="title" value="${esc(o.title)}" maxlength="80" ${o.image ? "" : "required"} placeholder="${esc(T("Например: Первое занятие бесплатно"))}">
        ${hint("Первая строка карточки, крупно и жирным. Что получает клиент – без цифр скидки, они в соседнем поле.")}</label>
      <label class="field"><span>${esc(T("Цена или скидка"))}</span><input class="inp" name="price" value="${esc(o.price)}" maxlength="40" placeholder="${esc(T("−20%, 15 €, 2 по цене 1"))}">
        ${hint("Яркая плашка справа от заголовка. Коротко, в 1–3 слова: −20%, 15 €, 1+1.")}</label></div>
    <label class="field"><span>${esc(T("Условия"))}</span><textarea class="ta" name="text" maxlength="600" style="min-height:70px" placeholder="${esc(T("Для кого, когда и как получить"))}">${esc(o.text)}</textarea>
      ${hint("Обычный текст под заголовком: для кого акция, когда действует, как получить. Можно оставить пустым.")}</label>
    <div class="grid2"><label class="field"><span>${esc(T("Действует до"))} <small>${esc(T("(необязательно)"))}</small></span><input class="inp" name="until" type="date" value="${esc(o.until)}">
        ${hint("Строка «До …» внизу карточки. После этой даты акция скроется сама.")}</label>
      <label class="ck" style="align-self:start;margin-top:26px"><input type="checkbox" name="active" ${o.active === false ? "" : "checked"}> <span>${esc(T("Показывать в каталоге"))}<br><span class="muted small">${esc(T("Снимите, чтобы временно скрыть акцию, не удаляя её."))}</span></span></label></div>
    <p class="msg"></p><div class="row"><button class="btn">${esc(T(o.id ? "Сохранить" : "Добавить"))}</button><button type="button" class="btn ghost" data-cancel>${esc(T("Отмена"))}</button></div></form>`;
}

function cabOffers(el, d) {
  // статус словами + переключатель «Показывать»: одно нажатие, без формы
  const state = o => o.hidden ? `<span class="pill bad">${esc(T("Скрыта командой"))}</span>` : o.expired ? `<span class="pill">${esc(T("Закончилась – продлите дату"))}</span>`
    : o.active ? `<span class="pill ok">${esc(T("Видна в каталоге"))}</span>` : `<span class="pill">${esc(T("Выключена"))}</span>`;
  const rowHtml = o => `<div class="item offer-row${o.active && !o.hidden && !o.expired ? "" : " off"}" data-id="${o.id}">
      <label class="switch" title="${esc(T(o.active ? "Выключить акцию" : "Включить акцию"))}"><input type="checkbox" role="switch" data-act ${o.active ? "checked" : ""} ${o.hidden ? "disabled" : ""}
        aria-label="${esc(T("Показывать акцию"))}"><span class="track"><span class="knob"></span></span><span class="sw-l">${esc(T(o.active ? "Вкл." : "Выкл."))}</span></label>
      ${o.image ? `<img class="row-thumb" src="${esc(fileUrl(o.image))}" alt="">` : ""}<div><b>${esc(o.title || T("Акция-картинка"))}</b> ${o.price ? `<span class="pill warn">${esc(o.price)}</span>` : ""} ${state(o)}
        ${o.text ? `<p>${esc(o.text)}</p>` : ""}${o.until ? `<p class="muted small">${esc(T("До {d}", {d: fmtDay(o.until)}))}</p>` : ""}</div>
      <div class="row"><button class="btn ghost sm" data-edit>${esc(T("Изменить"))}</button><button class="btn danger sm" data-del>${esc(T("Удалить"))}</button></div></div>`;
  el.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:12px"><p class="muted" style="margin:0">${esc(T("Акции видны на вашей странице и в общей ленте «Акции». Переключатель слева включает и выключает акцию."))}
        <br><span class="pill acc">${esc(T("Видно сейчас: {n} из {m} по тарифу", {n: d.offers.filter(x => x.active && !x.hidden && !x.expired).length, m: d.offer_limit}))}</span></p>
      <button class="btn" id="add">+ ${esc(T("Добавить акцию"))}</button></div><div id="of"></div>
    <div class="list">${d.offers.map(rowHtml).join("")
      || `<div class="empty"><h3>${esc(T("Акций пока нет"))}</h3><p>${esc(T("Добавьте первое предложение – оно появится на вашей странице и в ленте."))}</p></div>`}</div>`;
  const open = o => {
    $("#of").innerHTML = `<div class="of-wrap">${offerForm(o)}<aside class="of-prev">
      <div class="seg" id="pv">${[["feed", "Лента «Акции»"], ["catalog", "Каталог"], ["page", "Ваша страница"]].map(([k, n], i) => `<button type="button" data-v="${k}" class="${i ? "" : "on"}">${esc(T(n))}</button>`).join("")}</div>
      <p class="muted small" id="pvh"></p><div id="ofp"></div></aside></div>`;
    const f = $("#of form");
    // живой предпросмотр теми же функциями, что рисуют страницы для покупателей: лента акций, карточка в каталоге, ваша страница
    const b = d.business; let pv = "feed";
    const others = d.offers.filter(x => (!o || x.id !== o.id) && x.active && !x.hidden && !x.expired).length;
    const prev = () => {
      const fd = new FormData(f), on = fd.has("active"), expired = fd.get("until") && fd.get("until") < new Date().toISOString().slice(0, 10);
      const img = fd.get("image");
      const offer = {title: fd.get("title") || (img ? "" : T("Заголовок акции")), price: fd.get("price"), text: fd.get("text"), until: fd.get("until"),
        image: img ? (o && o.image && o.image.endsWith(img) ? o.image : "/files/" + img) : "",
        slug: b.slug, logo: b.logo, color: b.color, biz: b.name, city: b.city, places: b.places, online: b.online};
      const hint = {feed: "Так акция выглядит в ленте «Акции» – там все акции всех бизнесов.", catalog: "В каталоге – карточка вашего бизнеса; акции видны как счётчик, сами – по нажатию.",
        page: "Так акция выглядит в блоке «Акции» на вашей странице."}[pv];
      $("#pvh").textContent = T(hint);
      $("#ofp").innerHTML = (pv === "catalog" ? `<div class="cards one">${bizCard({...b, offers: others + (on && !expired ? 1 : 0), rating: {avg: d.rating.avg, count: d.rating.count}})}</div>`
        : pv === "page" ? `<div class="offers one">${offerCard(offer, false)}</div>` : `<div class="offers one">${offerCard(offer)}</div>`)
        + (on ? expired ? `<p class="muted small" style="margin:8px 0 0">${esc(T("Срок закончился – покупатели её не увидят"))}</p>` : "" : `<p class="muted small" style="margin:8px 0 0">${esc(T("Выключена – покупатели её не увидят"))}</p>`);
      $$("#ofp a").forEach(x => x.onclick = e => e.preventDefault());
    };
    // картинка акции: проверка формата и размера ещё до отправки (сервер проверит повторно)
    $("#ofile").onchange = async e => {
      const file = e.target.files[0]; e.target.value = ""; if (!file) return;
      const msg = $(".msg", f);
      if (!/^image\/(png|jpeg)$/.test(file.type)) return say(msg, T("Картинка акции: только JPG или PNG"));
      if (file.size > 2 * 1024 * 1024) return say(msg, T("Картинка больше 2 МБ – уменьшите её"));
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = async () => {
        if (im.naturalWidth !== 1280 || im.naturalHeight !== 720) { URL.revokeObjectURL(url); return say(msg, T("Нужен размер ровно 1280 × 720 пикселей, а у этой картинки {w} × {h}", {w: im.naturalWidth, h: im.naturalHeight})); }
        try {
          const r = await api("/api/cabinet/offer-image", file);
          f.image.value = r.name; f.title.required = false; say(msg, "");
          $("#ofimg").innerHTML = `<img src="${esc(url)}" alt="">`; $("#ofimg-del").hidden = false; prev();
        } catch (x) { say(msg, x.message); }
      };
      im.onerror = () => say(msg, T("Не получилось открыть картинку"));
      im.src = url;
    };
    $("#ofimg-del").onclick = () => { f.image.value = ""; f.title.required = true; $("#ofimg").innerHTML = ""; $("#ofimg-del").hidden = true; prev(); };
    $$("#pv button").forEach(x => x.onclick = () => { pv = x.dataset.v; $$("#pv button").forEach(y => y.classList.toggle("on", y === x)); prev(); });
    f.addEventListener("input", prev); f.addEventListener("change", prev); prev();
    f.scrollIntoView({behavior: "smooth", block: "center"}); f.title.focus({preventScroll: true});
    $$("[data-cancel]", f).forEach(x => x.onclick = () => { $("#of").innerHTML = ""; });
    f.onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(f), body = {title: fd.get("title"), price: fd.get("price"), text: fd.get("text"), until: fd.get("until"), active: fd.has("active"), image: fd.get("image")};
      try { o && o.id ? await put(`/api/cabinet/offers/${o.id}`, body) : await api("/api/cabinet/offers", body); toast(T("Сохранено")); render(); }
      catch (x) { say($(".msg", f), x.message); }
    };
  };
  const wire = row => {
    const o = d.offers.find(x => x.id === +row.dataset.id);
    $("[data-edit]", row).onclick = () => open(o);
    $("[data-del]", row).onclick = async () => { if (confirm(T("Удалить акцию «{t}»?", {t: o.title}))) { await del(`/api/cabinet/offers/${o.id}`); render(); } };
    $("[data-act]", row).onchange = async e => {
      const on = e.target.checked;
      try {
        await put(`/api/cabinet/offers/${o.id}/active`, {active: on}); o.active = on;
        toast(T(on ? (o.expired ? "Включена, но срок закончился – измените дату" : "Акция включена") : "Акция выключена"));
        const was = !!$(".bsel input", row)?.checked;
        row.outerHTML = rowHtml(o); const nr = $(`.item[data-id="${o.id}"]`, el); wire(nr);  // перерисовать только эту строку
        nr.insertAdjacentHTML("afterbegin", `<label class="bsel"><input type="checkbox" aria-label="${esc(T("Выбрать"))}" ${was ? "checked" : ""}></label>`);
      } catch (x) { e.target.checked = !on; toast(x.message); }
    };
  };
  $("#add").onclick = () => open();
  $$(".item[data-id]", el).forEach(wire);
  bulk($(".list", el), [{label: T("Включить"), run: id => put(`/api/cabinet/offers/${id}/active`, {active: true})}, {label: T("Выключить"), run: id => put(`/api/cabinet/offers/${id}/active`, {active: false})},
    {label: T("Удалить"), danger: true, confirm: n => T("Удалить выбранные акции ({n})? Это нельзя отменить.", {n}), run: id => del(`/api/cabinet/offers/${id}`)}]);
}

function cabBookings(el, d) {
  if (!d.business.booking_on) el.innerHTML = `<p class="note" style="margin-bottom:12px">${esc(T("Запись выключена – включите её во вкладке «Карточка», чтобы клиенты могли оставлять заявки."))}</p>`;
  el.insertAdjacentHTML("beforeend", `<div class="list">${d.bookings.map(k => `<div class="item" data-id="${k.id}">
      <div><b>${esc(k.name)}</b> · <a class="tel" href="${esc(telHref(k.phone))}">${esc(k.phone)}</a>
        <p class="muted small">${esc(fmtDate(k.created))}${k.offer ? " · " + esc(T("по акции «{t}»", {t: k.offer})) : ""}</p>
        ${k.wish ? `<p><b>${esc(T("Когда удобно:"))}</b> ${esc(k.wish)}</p>` : ""}${k.comment ? `<p>${esc(k.comment)}</p>` : ""}</div>
      <div class="seg">${BK_STATUS.map(([s, n]) => `<button data-s="${s}" class="${k.status === s ? "on" : ""}">${esc(T(n))}</button>`).join("")}</div></div>`).join("")
    || `<div class="empty"><h3>${esc(T("Заявок пока нет"))}</h3><p>${esc(T("Когда клиент запишется через вашу страницу, заявка появится здесь."))}</p></div>`}</div>`);
  $$(".item[data-id]", el).forEach(row => $$("[data-s]", row).forEach(btn => btn.onclick = async () => {
    try { await put(`/api/cabinet/bookings/${row.dataset.id}`, {status: btn.dataset.s}); $$("[data-s]", row).forEach(x => x.classList.toggle("on", x === btn)); }
    catch (x) { toast(x.message); }
  }));
  bulk($(".list", el), BK_STATUS.filter(([s]) => s !== "new").map(([s, n]) => ({label: T(n), run: id => put(`/api/cabinet/bookings/${id}`, {status: s})})));
}

function cabReviews(el, d) {
  const r = d.rating;
  el.innerHTML = `<section class="panel"><h2>${esc(T("Ваш рейтинг"))}</h2>
      ${r.count ? `<p class="rate" style="margin-top:8px">${stars(r.avg, "lg")} <b style="font-size:1.3rem">${fmtAvg(r.avg)}</b> <span class="muted">· ${r.count} ${esc(reviewsWord(r.count))}</span></p>`
        : `<p class="muted">${esc(T("Пока нет отзывов. Попросите довольных клиентов оценить вас на вашей странице."))}</p>`}
      <p class="muted small" style="margin:8px 0 0">${esc(T("Отзывы оставляют покупатели, удалить их нельзя. Если отзыв нарушает правила – напишите в поддержку."))}</p></section>
    <div class="list" style="margin-top:16px">${d.reviews.map(v => `<div class="item"><div><b>${esc(v.name)}</b> ${stars(v.stars, "sm")} ${v.hidden ? `<span class="pill bad">${esc(T("скрыт командой"))}</span>` : ""}
      ${v.text ? `<p>${esc(v.text)}</p>` : ""}<p class="muted small">${esc(fmtDate(v.updated))}</p></div></div>`).join("")}</div>`;
}

function cabInvite(el, d) {
  const b = d.business, st = {pending: ["warn", "на проверке"], active: ["ok", "в каталоге"], blocked: ["bad", "заблокирован"]};
  el.innerHTML = `<section class="panel"><h2>${esc(T("Пригласите другие бизнесы"))}</h2><p class="lead">${esc(LANG !== "ru" && d.ref_text_en ? d.ref_text_en : d.ref_text)}</p>
      ${b.ref_link ? `<div class="copy" style="margin-top:14px"><input class="inp" id="rl" value="${esc(b.ref_link)}" readonly aria-label="${esc(T("Ваша ссылка"))}"><button class="btn" id="rc">${esc(T("Скопировать"))}</button></div>
      <p class="muted small" style="margin:8px 0 0">${esc(T("По ссылке откроется ваш сайт – живой пример – и предложение оставить заявку на такой же. Заявка приходит нам с пометкой, что её привели вы."))}</p>`
      : `<p class="muted" style="margin:14px 0 8px">${esc(T("Приглашения откроются, когда ваш сайт будет опубликован: ссылка ведёт на него как на живой пример."))}</p>
        <a class="btn sm" href="#/cabinet/site">${esc(T("Создать сайт"))} →</a>`}
      <p class="muted small" style="margin:8px 0 0">${esc(T("Ваш код:"))} <b>${esc(b.ref_code)}</b></p></section>
    <section class="panel"><h2>${esc(T("Присоединились по вашей ссылке: {n}", {n: d.invited.length}))}</h2>
      <div class="list" style="margin-top:12px">${d.invited.map(x => `<div class="item"><div><b>${esc(x.name)}</b><p class="muted small">${esc(fmtDate(x.created))}</p></div>
        <span class="pill ${st[x.status][0]}">${esc(T(st[x.status][1]))}</span></div>`).join("") || `<p class="muted" style="margin:0">${esc(T("Пока никого – отправьте ссылку знакомым владельцам бизнесов."))}</p>`}</div></section>`;
  if ($("#rc")) $("#rc").onclick = () => copy(b.ref_link, $("#rl"));
}

function cabAccount(el) {
  el.innerHTML = `<form class="panel form" id="pf" style="max-width:480px"><h2>${esc(T("Сменить пароль"))}</h2>
      <input type="email" autocomplete="username" value="${esc(S.meta.me.email)}" hidden>
      <label class="field"><span>${esc(T("Текущий пароль"))}</span><input class="inp" name="old" type="password" autocomplete="current-password" required></label>
      <label class="field"><span>${esc(T("Новый пароль"))}</span><input class="inp" name="new" type="password" autocomplete="new-password" minlength="8" required></label>
      <p class="msg" id="pm"></p><div class="row"><button class="btn">${esc(T("Сохранить"))}</button></div></form>
    <section class="panel" style="max-width:480px"><h2>${esc(T("Выход"))}</h2><p class="lead small">${esc(T("Выйти из кабинета на этом устройстве."))}</p><button class="btn ghost" id="out" style="margin-top:12px">${esc(T("Выйти"))}</button></section>`;
  $("#pf").onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    try { await api("/api/auth/password", {old: f.get("old"), new: f.get("new")}); e.target.reset(); say($("#pm"), T("Пароль изменён"), true); }
    catch (x) { say($("#pm"), x.message); }
  };
  $("#out").onclick = async () => { await api("/api/auth/logout", {}); go("#/"); };
}

/* Оплата тарифа: подписка Stripe. Статус приходит от Stripe на сервер (не со слов браузера), поэтому после оплаты ждём подтверждения */
const PAY_ST = {active: ["ok", "Оплачено"], trialing: ["ok", "Оплачено"], past_due: ["warn", "Списание не прошло"], canceled: ["", "Подписка завершена"],
  unpaid: ["bad", "Не оплачено"], incomplete: ["warn", "Оплата не завершена"], incomplete_expired: ["", "Оплата не завершена"]};
async function cabBilling(el, d, tries = 0) {
  const s = await api("/api/cabinet/billing");
  const back = location.hash.replace(/\/paid$/, ""), justPaid = /\/paid$/.test(location.hash);
  const live = ["active", "trialing", "past_due"].includes(s.status);
  const st = PAY_ST[s.status] || ["", "Не оплачено"];
  const asTeam = location.hash.match(/^#\/manage\/(\d+)/)?.[1];
  const iso = ts => { const x = new Date(ts * 1000); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
  const dueVal = s.pay_due ? iso(s.pay_due) : iso(Date.now() / 1000 + 7 * 86400);  // суперадмин в кабинете бизнеса – может сменить тариф здесь же
  const money = n => T("{n} €/мес", {n: n.toLocaleString(LANG)});
  el.innerHTML = `<section class="panel" style="max-width:760px"><h2>${esc(T("Оплата тарифа"))}</h2>
    ${s.enabled && s.test ? `<p class="note warn-note small"><b>${esc(T("Тестовый режим – деньги не списываются."))}</b> ${esc(T("Для проверки используйте карту 4242 4242 4242 4242, любой будущий срок и любой CVC."))}</p>` : ""}
    <div class="item" style="margin-top:12px"><div><b>${esc(T("Тариф «{p}»", {p: T(s.plan_name)}))}</b> <span class="muted">· ${esc(s.price ? money(s.price) : T("без оплаты"))}</span>
      ${s.price ? `<p class="small" style="margin:6px 0 0"><span class="pill ${st[0]}">${esc(T(st[1]))}</span>
        ${!live && s.pay_due ? ` <span class="${s.suspended ? "bad-text" : "muted"}">${esc(T(s.suspended ? "Срок оплаты прошёл {d}" : "Оплатить до {d}", {d: fmtDay(new Date(s.pay_due * 1000).toISOString().slice(0, 10))}))}</span>` : ""}
        ${live && s.paid_until ? ` <span class="muted">${esc(T(s.status === "past_due" ? "Stripe повторит списание; обновите карту в «Управлять оплатой»" : "Следующее списание {d} – автоматически", {d: fmtDay(new Date(s.paid_until * 1000).toISOString().slice(0, 10))}))}</span>` : ""}</p>` : ""}</div></div>
    ${asTeam ? `<form class="row team-plan" id="tplan" style="margin-top:12px"><label class="plan-sel">${esc(T("Тариф (меняет команда)"))}
        <select class="sel sm" name="plan">${S.meta.plans.map(p => `<option value="${esc(p.key)}" ${p.key === s.plan ? "selected" : ""}>${esc(T(p.name))} – ${esc(p.price ? money(p.price) : T("без оплаты"))}</option>`).join("")}</select></label>
        <span class="due-box" id="duebox"><label class="plan-sel">${esc(T("Оплатить до"))} <input class="inp sm" type="date" name="pay_due" value="${esc(s.pay_due ? iso(s.pay_due) : "")}"></label>
          <label class="ck inline"><input type="checkbox" name="nodue" ${s.price > 0 && !s.pay_due ? "checked" : ""}> <span>${esc(T("Бессрочно"))}</span></label></span>
        <button class="btn ghost sm">${esc(T("Сохранить"))}</button></form>
        <p class="muted small" style="margin:4px 0 0">${esc(T("Срок нужен для платного тарифа: не оплатят к концу этого дня – кабинет приостановится, бизнес пропадёт из каталога и акций. «Бессрочно» – без срока, кабинет не приостанавливается. Владельцу уходит письмо."))}</p>` : ""}
    ${live && s.paid_plan && s.paid_plan !== s.plan ? `<p class="note small" style="margin-top:10px">${esc(T("Команда назначила другой тариф, а подписка оформлена на прежний. Напишите нам – поможем перейти без двойной оплаты."))}</p>` : ""}
    ${justPaid && !live ? `<p class="note small" style="margin-top:10px" id="bwait">${esc(T(tries < 10 ? "Оплата прошла – ждём подтверждение от Stripe, обычно несколько секунд…" : "Подтверждение от Stripe ещё не пришло. Обновите страницу через минуту; если статус не сменится – напишите в поддержку."))}</p>` : ""}
    ${!s.enabled ? `<p class="muted small" style="margin-top:10px">${esc(T("Оплата картой скоро появится. Пока тариф подключает команда Песочницы."))}</p>` : `
    <div class="row" style="margin-top:14px">
      ${s.price && !live ? `<button class="btn" id="bpay">${esc(T("Оплатить – {m}", {m: money(s.price)}))}</button>` : ""}
      ${s.has_customer ? `<button class="btn ghost" id="bportal">${esc(T("Управлять оплатой"))}</button>` : ""}</div>
    <p class="muted small" style="margin:10px 0 0">${esc(T(asTeam ? "Оплата и данные карты – на защищённой странице Stripe; мы карту не видим. В «Управлять оплатой» – смена карты, счета и отмена подписки (действует до конца оплаченного месяца). При смене тарифа владельцу уходит письмо." : "Оплата и данные карты – на защищённой странице Stripe; мы карту не видим. В «Управлять оплатой» – смена карты, счета и отмена подписки (действует до конца оплаченного месяца). Сменить тариф – напишите команде."))}</p>`}
    <p class="msg" id="bm"></p></section>`;
  const go2 = (path, btn) => busy(btn, async () => {
    try { location.href = (await api(path, {back})).url; } catch (x) { say($("#bm"), x.message); }
  });
  // срок оплаты: «Бессрочно» выключает дату; без галочки дата обязательна. Для бесплатного тарифа и уже оплаченной подписки срок не нужен
  const tf = $("#tplan");
  const dueSync = () => {
    if (!tf) return;
    const paid = S.meta.plans.find(p => p.key === tf.plan.value)?.price > 0;
    $("#duebox").hidden = !paid || live;
    tf.pay_due.disabled = tf.nodue.checked;
    if (tf.nodue.checked) tf.pay_due.classList.remove("bad");
  };
  if (tf) {
    tf.plan.onchange = () => { if (!s.pay_due && !tf.pay_due.value && !tf.nodue.checked) tf.pay_due.value = dueVal; dueSync(); };
    tf.nodue.onchange = () => { if (!tf.nodue.checked && !tf.pay_due.value) tf.pay_due.value = dueVal; dueSync(); };
    tf.pay_due.oninput = () => tf.pay_due.classList.remove("bad");
    dueSync();
  }
  if (tf) tf.onsubmit = e => {
    e.preventDefault();
    const plan = tf.plan.value, paid = S.meta.plans.find(p => p.key === plan)?.price > 0;
    if (paid && !live && !tf.nodue.checked && !tf.pay_due.value) {
      tf.pay_due.classList.add("bad"); tf.pay_due.focus();
      return say($("#bm"), T("Укажите срок оплаты или отметьте «Бессрочно»"));
    }
    const due = tf.nodue.checked ? null : tf.pay_due.value;
    const body = paid && !live ? {plan, pay_due: due} : {plan};
    if (plan === s.plan && paid && !live && (due ? s.pay_due && due === iso(s.pay_due) : !s.pay_due)) return say($("#bm"), T("Ничего не изменилось"));
    if (plan === s.plan && !(paid && !live)) return;
    busy($("#tplan button"), async () => {
      try { await put(`/api/admin/businesses/${asTeam}`, body); toast(T("Сохранено – владельцу отправлено письмо")); render(); }
      catch (x) { say($("#bm"), x.message); }
    });
  };
  if ($("#bpay")) $("#bpay").onclick = e => go2("/api/cabinet/billing/checkout", e.target);
  if ($("#bportal")) $("#bportal").onclick = e => go2("/api/cabinet/billing/portal", e.target);
  if (justPaid && !live && tries < 10) setTimeout(() => { if (document.body.contains(el) && location.hash.endsWith("/paid")) cabBilling(el, d, tries + 1); }, 2000);
}

/* аналитика бизнеса: период, строка цифр, график просмотров по дням, нажатия по видам */
const STAT_KINDS = [["call", "Позвонить"], ["site", "Сайт"], ["pay", "Оплатить"], ["ios", "App Store"], ["android", "Google Play"], ["map", "Открыть на карте"], ["email", "Почта"]];
/* Статистика бизнеса: что дал сайт – просмотры и действия с прошлым периодом, воронка, ценность заявок, откуда пришли,
   кто и когда смотрит, приложение на экране, сравнение с похожими. Только счётчики, без данных людей */
const SRC_NAMES = {instagram: "Instagram", facebook: "Facebook", telegram: "Telegram", whatsapp: "WhatsApp", tiktok: "TikTok", google: "Google",
  search: "Другие поисковики", qr: "QR-код", share: "Поделились клиенты", sandbox: "Каталог Sandbox", direct: "Напрямую (ссылка, закладка)", other: "Другие сайты"};
const LANG_NAMES = {en: "Английский", el: "Греческий", ru: "Русский", other: "Другие языки"};
function delta(cur, prev) {  // стрелка к прошлому периоду: ↑ 40% / ↓ 10% / новое
  if (!prev && !cur) return "";
  if (!prev) return `<span class="dl up">${esc(T("новое"))}</span>`;
  const p = Math.round((cur - prev) / prev * 100);
  return p ? `<span class="dl ${p > 0 ? "up" : "down"}">${p > 0 ? "↑" : "↓"} ${Math.abs(p)}%</span>` : `<span class="dl">=</span>`;
}
function bars(obj, names, total) {  // горизонтальные полосы: подпись · полоса · число и доля
  const rows = Object.entries(obj).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
  if (!rows.length) return `<p class="muted small">${esc(T("Пока нет данных – появятся с новыми просмотрами."))}</p>`;
  const max = rows[0][1];
  return `<div class="hbars geo">${rows.map(([k, n]) => `<div class="hb"><span>${esc(T(names[k] || k))}</span><span class="bar-wrap"><i style="width:${Math.round(n / max * 100)}%"></i></span><b>${n} <small class="muted">${Math.round(n / total * 100)}%</small></b></div>`).join("")}</div>`;
}
async function cabStats(el, d, p = PERIOD) {
  el.innerHTML = `<div class="loading">${esc(T("Загружаем…"))}</div>`;
  const st = await api(`/api/cabinet/stats?${periodQ(p)}`), t = st.totals, pv = st.prev, dm = st.dims;
  const clicks = STAT_KINDS.reduce((n, [k]) => n + t[k], 0), pclicks = STAT_KINDS.reduce((n, [k]) => n + (pv[k] || 0), 0);
  const actions = clicks + t.booking;
  const k = (n, label, dl, hint) => `<div class="kpi" title="${esc(hint ? T(hint) : "")}"><b>${n}</b>${dl || ""}<small>${esc(T(label))}</small></div>`;
  const val = st.value, money = n => `€${n.toLocaleString(LOCALE())}`;
  const dimTotal = Object.values(dm.src).reduce((a, b) => a + b, 0);
  const pct = (a, b) => b ? Math.round(a / b * 100) + "%" : "–";
  const days = Array.from({length: 7}, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(LOCALE(), {weekday: "short"}));  // 1 января 2024 – понедельник
  const maxH = Math.max(1, ...dm.hour), maxD = Math.max(1, ...dm.dow);
  const funnel = [["Просмотры", t.view], ["Нажали на контакты и ссылки", clicks], ["Оставили заявку", t.booking]];
  el.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:12px">
      <p class="muted" style="margin:0">${esc(T("Что дал вам сайт за период. Стрелки – сравнение с таким же периодом до этого. Свои просмотры и роботы не считаются."))}</p>
      ${periodBar(p, st)}</div>
    <div class="kpis stats-kpis">${k(t.view, "Просмотров", delta(t.view, pv.view), "Один человек считается один раз за визит")}${k(st.uniq, "Разных людей", "", "По обезличенному отпечатку на сутки")}
      ${k(clicks, "Нажатий: звонок, маршрут, сайт…", delta(clicks, pclicks))}${k(t.booking, "Заявок с сайта", delta(t.booking, pv.booking))}
      ${k(val.sum ? "≈ " + money(val.sum) : "–", "Ценность заявок", "", "Оценка по ценам с вашего сайта: позиция × гостей, если цена за человека. Это не оплата, а примерная сумма заявок")}
      ${k(t.install || 0, "Поставили приложение", delta(t.install || 0, pv.install || 0), "Добавили ваш сайт на экран телефона")}</div>
    <section class="panel"><h3>${esc(T("Просмотры по дням"))}</h3>
      ${t.view ? lineChart(st.days.map(x => ({day: x.day, n: x.view})), viewWord)
        : `<p class="muted" style="margin:8px 0 0">${esc(T("Пока просмотров нет. Поделитесь ссылкой на свою страницу – данные появятся здесь."))}</p>`}</section>
    <div class="st-grid">
      <section class="panel"><h3>${esc(T("Путь клиента"))}</h3><div class="funnel">${funnel.map(([n, v], i) => `<div class="fn"><span>${esc(T(n))}</span>
          <span class="bar-wrap"><i style="width:${t.view ? Math.max(v ? 3 : 0, Math.round(v / t.view * 100)) : 0}%"></i></span><b>${v}${i ? ` <small class="muted">${pct(v, funnel[i - 1][1])}</small>` : ""}</b></div>`).join("")}</div>
        <p class="muted small" style="margin:8px 0 0">${esc(T("Проценты – сколько дошло до следующего шага."))}</p></section>
      <section class="panel"><h3>${esc(T("Ценность заявок"))}</h3>
        ${val.valued || val.unvalued ? `<p class="big-num">${val.sum ? "≈ " + money(val.sum) : "–"}</p>
          <p class="muted small" style="margin:0">${esc(T("Оценено заявок: {a} из {b}. Считаем по ценам с вашего сайта: позиция × число гостей, если цена за человека. Это примерная сумма, а не оплата.", {a: val.valued, b: val.valued + val.unvalued}))}</p>`
          : `<p class="muted small">${esc(T("Пока заявок нет. Когда клиенты запишутся через сайт, здесь будет примерная сумма их заказов."))}</p>`}</section>
    </div>
    ${partnersPanel(st.partners)}
    <section class="panel" style="margin-top:12px"><h3>${esc(T("Откуда пришли"))}</h3>${bars(dm.src, SRC_NAMES, dimTotal)}
      ${b_links(d)}</section>
    ${geoBlock(st.geo)}
    <div class="st-grid">
      <section class="panel"><h3>${esc(T("Язык телефона"))}</h3>${bars(dm.lang, LANG_NAMES, dimTotal)}</section>
      <section class="panel"><h3>${esc(T("Новые и вернувшиеся"))}</h3>${bars(dm.visitor, {new: "Пришли впервые", returning: "Вернулись снова"}, dimTotal)}
        ${bars(dm.device, {mobile: "С телефона", desktop: "С компьютера", other: "Другое"}, dimTotal).replace('class="hbars geo"', 'class="hbars geo" style="margin-top:10px"')}</section>
    </div>
    <section class="panel" style="margin-top:12px"><h3>${esc(T("Когда смотрят"))} <small class="muted">${esc(T("по времени Кипра"))}</small></h3>
      ${dimTotal ? `<div class="when"><div><p class="muted small">${esc(T("По дням недели"))}</p><div class="cols7">${dm.dow.map((n, i) => `<div title="${n}"><i style="height:${Math.round(n / maxD * 100)}%"></i><span>${esc(days[i])}</span></div>`).join("")}</div></div>
        <div><p class="muted small">${esc(T("По часам"))}</p><div class="cols24">${dm.hour.map((n, i) => `<div title="${i}:00 – ${n}"><i style="height:${Math.round(n / maxH * 100)}%"></i>${i % 6 === 0 ? `<span>${i}</span>` : ""}</div>`).join("")}</div></div></div>
        <p class="muted small" style="margin:8px 0 0">${esc(T("Подсказка: выкладывайте акции и посты чуть раньше часов, когда вас смотрят чаще всего."))}</p>`
        : `<p class="muted small">${esc(T("Пока нет данных – появятся с новыми просмотрами."))}</p>`}</section>
    <section class="panel" style="margin-top:12px"><h3>${esc(T("Приложение на экране телефона"))}</h3>
      <div class="kpis mini">${k(t.install_shown || 0, "Показали предложение установить")}${k(t.install || 0, "Установили")}${k(t.app_open || 0, "Открыли как приложение", "", "Это ваши постоянные клиенты: открывают вас с экрана телефона")}</div></section>
    ${st.bench ? `<section class="panel" style="margin-top:12px"><h3>${esc(T("Сравнение с похожими"))}</h3><p style="margin:0">${st.bench.views_better == null ? esc(T("Похожих бизнесов с просмотрами: {n}. Сравнение появится, когда у вас будут просмотры.", {n: st.bench.peers}))
        : esc(T("Среди {n} похожих бизнесов вас смотрят больше, чем {v}% из них; действий после просмотра – больше, чем у {c}%.", {n: st.bench.peers, v: st.bench.views_better, c: st.bench.conv_better}))}</p>
      <p class="muted small" style="margin:6px 0 0">${esc(T("Обезличенно: сравниваем только с бизнесами той же категории."))}</p></section>` : ""}
    <section class="panel" style="margin-top:12px"><h3>${esc(T("Что нажимали"))}</h3>
      <div class="hbars">${STAT_KINDS.map(([key, label]) => `<div class="hb"><span>${esc(T(label))}</span><span class="bar-wrap"><i style="width:${clicks ? Math.round(t[key] / Math.max(...STAT_KINDS.map(([x]) => t[x])) * 100) : 0}%"></i></span><b>${t[key]}</b></div>`).join("")}</div></section>`;
  periodWire(el, p, np => cabStats(el, d, np));
  $$(".src-copy", el).forEach(x => x.onclick = () => copy(x.dataset.u));
}
// партнёрская сеть (03.12): куда ушли с вашего сайта и что сделали у партнёров; кто пришёл к вам с чьих сайтов и что сделал
// «Заявки: 1» – без склонений, верно при любом числе
const P_ACTS = [["offer", "Открыли акцию"], ["booking", "Заявки"], ["call", "Звонки"], ["map", "Маршрут"], ["app", "Скачали приложение"], ["other", "Другое"]];
const pActs = a => P_ACTS.filter(([g]) => a[g]).map(([g, n]) => `${esc(T(n))}: ${a[g] === "<3" ? esc(T("меньше 3")) : a[g]}`).join(" · ");
function partnersPanel(pr) {
  if (!pr) return "";
  const o = pr.out, i = pr.in, k = (n, label) => `<div class="kpi"><b>${n === "<3" ? esc(T("меньше 3")) : n}</b><small>${esc(T(label))}</small></div>`;
  const rows = (list, num, numLabel) => list.length ? `<div class="list p-rows">${list.map(x => `<div class="item"><div><b>${esc(x.name)}</b>
      <p class="muted small" style="margin:2px 0 0">${pActs(x.acts) || esc(T("пока без действий"))}</p></div><span class="p-num"><small class="muted">${esc(T(numLabel))}:</small> <b>${x[num]}</b></span></div>`).join("")}</div>` : "";
  return `<section class="panel" style="margin-top:12px"><h3>${esc(T("Партнёры"))}</h3>
    <p class="muted small" style="margin:0 0 10px">${esc(T("Акции партнёров на вашем сайте и ваши акции на их сайтах: сколько людей перешли и что сделали."))}</p>
    <div class="st-grid">
      <div><h4>${esc(T("С вашего сайта – к партнёрам"))}</h4>
        <div class="kpis mini p-kpis">${k(o.shown, "показов акций партнёров")}${k(o.click, "переходов к партнёрам")}${k(o.acts.booking || 0, "заявок у партнёров")}</div>
        ${rows(o.rows, "click", "Переходы") || `<p class="muted small">${esc(T("Пока никто не переходил. Акции партнёров появятся на вашем сайте автоматически."))}</p>`}</div>
      <div><h4>${esc(T("К вам – от партнёров"))}</h4>
        <div class="kpis mini p-kpis">${k(i.view, "пришли с сайтов партнёров")}${k(i.acts.booking || 0, "заявок от них")}${k(i.acts.call || 0, "звонков от них")}</div>
        ${rows(i.rows, "view", "Пришли") || `<p class="muted small">${esc(T("Пока никто не пришёл. Ваши акции показываются на сайтах партнёров – добавьте акцию, если её нет."))}</p>`}</div>
    </div>
    <p class="muted small" style="margin:10px 0 0">${esc(T("Действия у партнёров меньше трёх показываем как «меньше 3» – чтобы нельзя было узнать конкретного человека."))}</p></section>`;
}
// ссылки с меткой: чтобы в «Откуда пришли» было видно Instagram, QR-код и т.п. даже там, где браузер не сообщает, откуда переход
function b_links(d) {
  const u = d.business.landing_url; if (!u) return "";
  const L = [["Для Instagram (шапка профиля, сторис)", "ig"], ["Для QR-кода на столе, витрине, флаере", "qr"], ["Для Facebook", "fb"], ["Для Telegram и WhatsApp-рассылки", "tg"]];
  return `<details class="src-links"><summary>${esc(T("Ссылки с меткой – чтобы точно видеть, откуда пришли"))}</summary><div class="list">${L.map(([n, s]) => `<div class="item"><div><b>${esc(T(n))}</b>
    <p class="muted small" style="margin:2px 0 0">${esc(u)}/?s=${s}</p></div><button type="button" class="btn ghost sm src-copy" data-u="${esc(u)}/?s=${s}">${esc(T("Скопировать"))}</button></div>`).join("")}</div></details>`;
}

/* Команда: партнёры по бизнесу со своим входом. Управляют кабинетом наравне; добавляет и удаляет только основной владелец.
   Все их действия – в истории бизнеса с их именем */
async function cabTeam(el) {
  const t = await api("/api/cabinet/team");
  el.innerHTML = `<section class="panel" style="max-width:760px"><h2>${esc(T("Команда кабинета"))}</h2>
      <p class="lead small">${esc(T("Добавьте партнёров по бизнесу – у каждого свой вход (почта, пароль и код из письма). Они ведут карточку, акции и заявки; добавлять и удалять людей может только основной владелец."))}</p>
      <p><span class="pill acc">${esc(T("Аккаунтов: {n} из {m} по тарифу", {n: t.items.length, m: t.limit}))}</span></p>
      <div class="list" style="margin-top:10px">${t.items.map(m => `<div class="item" data-id="${m.id}"><div><b>${esc(m.name)}</b> ${m.main ? `<span class="pill">${esc(T("основной"))}</span>` : `<span class="pill">${esc(T("партнёр"))}</span>`}
          <p class="muted small">${esc(m.email)} · ${esc(m.last_login ? T("вход {d}", {d: fmtDate(m.last_login)}) : m.has_pw ? T("ещё не входил(а)") : T("ждём, когда задаст пароль"))}</p></div>
          ${t.can_edit && !m.main ? `<button class="btn danger sm" data-rm>${esc(T("Удалить"))}</button>` : ""}</div>`).join("")}</div>
      ${t.can_edit ? (t.items.length < t.limit ? `<form class="form" id="tf" style="margin-top:14px"><h3>${esc(T("Добавить партнёра"))}</h3>
          <div class="grid2"><label class="field"><span>${esc(T("Имя"))}</span><input class="inp" name="name" required maxlength="60"></label>
            <label class="field"><span>${esc(T("Почта"))}</span><input class="inp" name="email" type="email" required><small>${esc(T("Придёт письмо со ссылкой – партнёр сам задаст пароль"))}</small></label></div>
          <p class="msg" id="tm"></p><div class="row"><button class="btn">${esc(T("Добавить и отправить письмо"))}</button></div></form>`
        : `<p class="note small" style="margin-top:12px">${esc(T("По тарифу больше аккаунтов добавить нельзя. Удалите кого-то или обсудите тариф с командой Песочницы."))}</p>`) : ""}
      <div id="tres"></div></section>`;
  if ($("#tf")) $("#tf").onsubmit = async e => {
    e.preventDefault();
    await busy($("#tf button"), async () => {
      try {
        const r = await api("/api/cabinet/team", Object.fromEntries(new FormData(e.target)));
        toast(T("Партнёр добавлен, письмо отправлено")); await cabTeam(el);
        $("#tres").innerHTML = `<div class="ok-note"><p class="small" style="margin:0 0 6px">${esc(T("Если письмо не дойдёт – перешлите ссылку сами (действует 7 дней):"))}</p><div class="copy"><input class="inp" value="${esc(r.link)}" readonly><button type="button" class="btn sm">${esc(T("Скопировать"))}</button></div></div>`;
        $("#tres .copy button").onclick = () => copy(r.link, $("#tres .copy input"));
      } catch (x) { say($("#tm"), x.message); }
    });
  };
  $$("[data-rm]", el).forEach(x => x.onclick = async () => {
    const m = t.items.find(i => i.id === +x.closest(".item").dataset.id);
    if (!confirm(T("Удалить {n} из команды? Вход в кабинет для него закроется; его действия останутся в истории.", {n: m.name}))) return;
    try { await del(`/api/cabinet/team/${m.id}`); toast(T("Удалено")); cabTeam(el); } catch (e) { toast(e.message); }
  });
}
