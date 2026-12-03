/* Песочница: публичные страницы – каталог, акции, страница бизнеса, вход, регистрация, новый пароль. */
"use strict";
const CAT = {q: "", cat: "", country: "", city: ""};

function bizCard(b) {
  const tags = [b.featured || b.pinned ? `<span class="pill warn">★ ${esc(T("Рекомендуем"))}</span>` : "",
    b.offers ? `<span class="pill acc">${b.offers} ${esc(plural(b.offers, ["акция", "акции", "акций"], ["offer", "offers"], ["προσφορά", "προσφορές"]))}</span>` : "",
    b.booking_on ? `<span class="pill">${esc(T("Запись онлайн"))}</span>` : ""].join("");
  // у бизнеса есть свой лендинг (НАЗВАНИЕ.selecta.my) – карточка ведёт туда, в новой вкладке
  const href = /^https:\/\//.test(b.landing_url || "") ? b.landing_url : `#/b/${encodeURIComponent(b.slug)}`;
  return `<a class="bcard${b.cover ? " has-cover" : ""}" href="${esc(href)}"${b.landing_url ? ' target="_blank" rel="noopener"' : ""}>${b.cover ? `<img class="bcover" src="${esc(fileUrl(b.cover))}" alt="" loading="lazy" width="1280" height="720">` : ""}
    <div class="bhead">${logoHtml(b)}<div><b>${esc(b.name)}</b><span class="muted small">${esc(catName(b.category))}${placeLabel(b) ? " · " + esc(placeLabel(b)) : ""}</span></div></div>
    ${b.rating && b.rating.count ? `<span class="rate">${stars(b.rating.avg)} <b>${fmtAvg(b.rating.avg)}</b> <span class="muted">(${b.rating.count})</span></span>` : ""}
    ${b.short ? `<p>${esc(b.short)}</p>` : ""}<div class="bfoot">${tags}</div></a>`;
}

function offerCard(o, withBiz = true) {
  // готовая картинка (1280×720) – целиком сверху; текст под ней, если заполнен
  const src = o.imageSrc || fileUrl(o.image);
  return `<article class="offer${src ? " has-img" : ""}"${o.color ? ` style="--c:${esc(o.color)}"` : ""}>
    ${src ? `<img class="offer-img" src="${esc(src)}" alt="${esc(o.title || T("Акция {b}", {b: o.biz || ""}))}" loading="lazy" width="1280" height="720">` : ""}
    ${o.title || o.price ? `<h3><span>${esc(o.title)}</span>${o.price ? `<span class="price">${esc(o.price)}</span>` : ""}</h3>` : ""}
    ${o.text ? `<p>${esc(o.text)}</p>` : ""}
    ${o.until ? `<span class="muted small">${esc(T("До {d}", {d: fmtDay(o.until)}))}</span>` : ""}
    ${withBiz ? `<a class="by" href="#/b/${encodeURIComponent(o.slug)}" data-offer="${o.id || ""}" data-slug="${esc(o.slug)}">${logoHtml({logo: o.logo, color: o.color, name: o.biz})}<span><b>${esc(o.biz)}</b>${placeLabel(o) ? " · " + esc(placeLabel(o)) : ""}</span><span class="more">${esc(T("О бизнесе"))} →</span></a>` : ""}
  </article>`;
}

const catChips = () => `<div class="chips" id="cats">${["", ...S.meta.categories].map(c => `<button class="chip ${CAT.cat === c ? "on" : ""}" data-c="${esc(c)}">${esc(c ? catName(c) : T("Все"))}</button>`).join("")}</div>`;

ROUTES.catalog = async view => {
  view.innerHTML = `<section class="hero"><div><h1>${esc(T("Предложения от владельцев приложений"))}</h1>
      <p class="lead">${esc(T("Бизнесы сообщества Tynk: акции, запись онлайн и связь напрямую – без посредников."))}</p></div>
      ${S.meta.me && S.meta.me.role === "owner" ? `<a class="btn sand" href="#/admin/businesses">${esc(T("Управление бизнесами"))}</a>` : `<a class="btn sand" href="#/join">${esc(T("Разместить свой бизнес"))}</a>`}</section>
    <div class="filters"><input class="inp" id="q" type="search" placeholder="${esc(T("Поиск: название, услуга, город"))}" value="${esc(CAT.q)}" aria-label="${esc(T("Поиск"))}">
      <select class="sel" id="country" aria-label="${esc(T("Страна"))}"></select>
      <select class="sel" id="city" aria-label="${esc(T("Город"))}" hidden></select></div>
    ${catChips()}
    <div id="list"><div class="loading">${esc(T("Загружаем…"))}</div></div>`;
  let timer;
  const load = async () => {
    const d = await api("/api/catalog?" + new URLSearchParams({q: CAT.q, cat: CAT.cat, country: CAT.country, city: CAT.city}));
    if (!$("#country")) return;
    // страна → города этой страны; «Онлайн» – отдельный пункт в списке стран
    const opt = (v, l, on) => `<option value="${esc(v)}" ${on ? "selected" : ""}>${esc(l)}</option>`;
    $("#country").innerHTML = opt("", T("Все страны")) + countriesSorted(d.countries).map(cc => opt(cc, `${flag(cc)} ${countryName(cc)}`, cc === CAT.country)).join("")
      + (d.online ? opt("online", "🌐 " + T("Онлайн"), CAT.country === "online") : "");
    const cities = d.cities.filter(c => c.country === CAT.country);
    $("#city").hidden = !cities.length;
    $("#city").innerHTML = opt("", T("Все города")) + cities.map(c => opt(c.value, c.label, c.value === CAT.city)).join("");
    const filtered = CAT.q || CAT.cat || CAT.country;
    $("#list").innerHTML = d.items.length ? `<div class="cards">${d.items.map(bizCard).join("")}</div>`
      : filtered ? `<div class="empty"><h3>${esc(T("Ничего не нашли"))}</h3><p>${esc(T("Попробуйте другой запрос или категорию."))}</p></div>`
      : `<div class="empty"><h3>${esc(T("Здесь пока пусто"))}</h3><p>${esc(T("Каталог только открылся. Разместите свой бизнес первым – это займёт пару минут."))}</p><a class="btn" href="#/join">${esc(T("Разместить бизнес"))}</a></div>`;
  };
  $("#q").oninput = e => { CAT.q = e.target.value.trim(); clearTimeout(timer); timer = setTimeout(load, 250); };
  $("#country").onchange = e => { CAT.country = e.target.value; CAT.city = ""; load(); };
  $("#city").onchange = e => { CAT.city = e.target.value; load(); };
  $$("#cats .chip").forEach(b => b.onclick = () => { CAT.cat = b.dataset.c; $$("#cats .chip").forEach(x => x.classList.toggle("on", x === b)); load(); });
  await load();
};

ROUTES.offers = async view => {
  view.onclick = e => { const a = e.target.closest(".by[data-offer]"); if (a && a.dataset.offer) track(a.dataset.slug, "offer_open", {offer: +a.dataset.offer}); };
  view.innerHTML = `<section class="hero"><div><h1>${esc(T("Акции и предложения"))}</h1><p class="lead">${esc(T("Свежие скидки и спецпредложения бизнесов сообщества. Условия – у самого бизнеса."))}</p></div></section>
    <div class="filters"><input class="inp" id="oq" type="search" placeholder="${esc(T("Поиск: акция, бизнес"))}" value="${esc(CAT.oq || "")}" aria-label="${esc(T("Поиск"))}"></div>
    ${catChips()}<div id="list"><div class="loading">${esc(T("Загружаем…"))}</div></div>`;
  let timer;
  const load = async () => {
    const d = await api("/api/offers?" + new URLSearchParams({cat: CAT.cat, q: CAT.oq || ""}));
    if (!$("#list")) return;
    $("#list").innerHTML = d.items.length ? `<div class="offers">${d.items.map(o => offerCard(o)).join("")}</div>`
      : CAT.oq || CAT.cat ? `<div class="empty"><h3>${esc(T("Ничего не нашли"))}</h3><p>${esc(T("Попробуйте другой запрос или категорию."))}</p></div>`
      : `<div class="empty"><h3>${esc(T("Пока нет активных акций"))}</h3><p>${esc(T("Загляните позже – бизнесы добавляют предложения в своих кабинетах."))}</p></div>`;
  };
  $("#oq").oninput = e => { CAT.oq = e.target.value.trim(); clearTimeout(timer); timer = setTimeout(load, 250); };
  $$("#cats .chip").forEach(b => b.onclick = () => { CAT.cat = b.dataset.c; $$("#cats .chip").forEach(x => x.classList.toggle("on", x === b)); load(); });
  await load();
};

/* «Где нас найти»: все адреса с флагом страны и ссылкой на карту + отметка «онлайн» */
function placesBlock(b) {
  if (!b.locations.length && !b.online) return "";
  // точная ссылка от бизнеса; если её нет – поиск по адресу
  const map = p => p.map_url || "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent([p.address, p.city, p.country && countryName(p.country)].filter(Boolean).join(", "));
  return `<section class="panel"><h2>${esc(T("Где нас найти"))}</h2><ul class="places">
    ${b.locations.map(p => `<li><span class="fl">${flag(p.country) || "📍"}</span><div><b>${esc(p.city)}</b>${p.country ? `<span class="muted">, ${esc(countryName(p.country))}</span>` : ""}
      ${p.address ? `<br><span class="muted small">${esc(p.address)}</span>` : ""}
      <br><a class="small" href="${esc(map(p))}" target="_blank" rel="noopener nofollow">${esc(T("Открыть на карте"))} ↗</a></div></li>`).join("")}
    ${b.online ? `<li><span class="fl">🌐</span><div><b>${esc(T("Работаем онлайн"))}</b><br><span class="muted small">${esc(T("Можно пользоваться из любой страны"))}</span></div></li>` : ""}
  </ul></section>`;
}

ROUTES.b = async (view, [slug]) => {
  const b = await api(`/api/b/${encodeURIComponent(slug || "")}`);
  document.title = `${b.name} – ${T("Песочница")}`;
  const ext = (url, label) => url ? `<a class="btn ghost sm" href="${esc(url)}" target="_blank" rel="noopener nofollow">${esc(label)} ↗</a>` : "";
  const site = b.landing_url || b.website;  // наш лендинг важнее собственного сайта бизнеса
  const links = ext(site, T("Сайт")) + ext(b.ios_url, "App Store") + ext(b.android_url, "Google Play");
  const contacts = [
    b.phone && `<div class="field"><span>${esc(T("Телефон"))}</span><span class="tel">${esc(b.phone)}</span></div>`,
    b.email && `<div class="field"><span>${esc(T("Почта"))}</span><a class="tel" href="mailto:${esc(b.email)}">${esc(b.email)}</a></div>`,
    site && `<div class="field"><span>${esc(T("Сайт"))}</span><a class="tel" href="${esc(site)}" target="_blank" rel="noopener${b.landing_url ? "" : " nofollow"}">${esc(site.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))} ↗</a></div>`].filter(Boolean).join("");
  const preview = {empty: "Карточка появится в каталоге, когда вы заполните «Коротко – чем вы полезны» в кабинете. Сейчас её видите только вы", pending: "Карточка на проверке – её видите только вы", blocked: "Карточка заблокирована – её видите только вы", paused: "Карточка на паузе – её видите только вы", suspended: "Кабинет приостановлен: тариф не оплачен. Карточку сейчас видите только вы"}[b.preview];
  view.innerHTML = `${backBar()}${preview ? `<p class="note preview">${esc(T(preview))}</p>` : ""}
    <article class="bpage" style="--c:${esc(b.color)}"><div class="cover${b.cover ? " has-img" : ""}">${b.cover ? `<img src="${esc(fileUrl(b.cover))}" alt="" width="1280" height="720">` : ""}</div><div class="inner">
      ${logoHtml(b, "lg")}
      <h1>${esc(b.name)}</h1>
      <p class="muted" style="margin:4px 0 0">${esc(catName(b.category))}${placeLabel(b) ? " · " + esc(placeLabel(b)) : ""}</p>
      <a class="rate" href="#reviews" id="to-rev">${b.rating.count ? `${stars(b.rating.avg)} <b>${fmtAvg(b.rating.avg)}</b> <span class="muted">· ${b.rating.count} ${esc(reviewsWord(b.rating.count))}</span>` : `<span class="muted">${esc(T("Пока нет отзывов – будьте первым"))}</span>`}</a>
      ${b.short ? `<p class="lead" style="color:var(--ink)">${esc(b.short)}</p>` : ""}
      <div class="acts">
        ${b.phone ? `<a class="btn" href="${esc(telHref(b.phone))}">${esc(T("Позвонить"))}</a>` : ""}
        ${b.booking_on ? `<a class="btn ${b.phone ? "ghost" : ""}" href="#book" id="to-book">${esc(T("Записаться"))}</a>` : ""}
        ${b.pay_url ? `<a class="btn sand" href="${esc(b.pay_url)}" target="_blank" rel="noopener nofollow">${esc(T("Оплатить"))} ↗</a>` : ""}
        ${links}
      </div>
      ${b.pay_url ? `<p class="muted small" style="margin:8px 0 0">${esc(T("Оплата проходит на странице самого бизнеса."))}</p>` : ""}
    </div></article>
    <div class="cols">
      <div>
        ${b.offers.length ? `<section class="panel"><h2>${esc(T("Акции"))}</h2><div class="offers" style="margin-top:12px">${b.offers.map(o => offerCard(o, false)).join("")}</div></section>` : ""}
        ${b.about ? `<section class="panel"><h2>${esc(T("О нас"))}</h2><p class="about">${esc(b.about)}</p></section>` : ""}
        ${!b.offers.length && !b.about ? `<section class="panel"><p class="muted" style="margin:0">${esc(T("Бизнес ещё не рассказал о себе подробнее."))}</p></section>` : ""}
        ${reviewsBlock(b)}
      </div>
      <div>
        ${placesBlock(b)}
        ${contacts ? `<section class="panel"><h2>${esc(T("Контакты"))}</h2><div class="form" style="margin-top:10px">${contacts}</div></section>` : ""}
        ${b.booking_on ? `<section class="panel" id="book"><h2>${esc(T("Запись"))}</h2><p class="lead small">${esc(T("Оставьте телефон – {name} свяжется с вами и подтвердит время.", {name: b.name}))}</p>
          <form class="form" id="bk" style="margin-top:12px">
            <label class="field"><span>${esc(T("Ваше имя"))}</span><input class="inp" name="name" autocomplete="name" required maxlength="60"></label>
            <label class="field"><span>${esc(T("Телефон"))}</span><input class="inp" name="phone" type="tel" autocomplete="tel" required maxlength="30"></label>
            <label class="field"><span>${esc(T("Когда удобно"))}</span><input class="inp" name="wish" maxlength="80" placeholder="${esc(T("Например: пятница после 18:00"))}"></label>
            ${b.offers.length ? `<label class="field"><span>${esc(T("По акции"))}</span><select class="sel" name="offer"><option value="">${esc(T("Без акции"))}</option>${b.offers.map(o => `<option value="${o.id}">${esc(o.title)}</option>`).join("")}</select></label>` : ""}
            <label class="field"><span>${esc(T("Комментарий"))} <small>${esc(T("(необязательно)"))}</small></span><textarea class="ta" name="comment" maxlength="500" style="min-height:70px"></textarea></label>
            <label class="ck"><input type="checkbox" required> <span>${esc(T("Согласен(на) передать имя и телефон этому бизнесу для связи."))} <a href="privacy.html" target="_blank">${esc(T("Подробнее"))}</a></span></label>
            <p class="msg" id="bk-m"></p>
            <button class="btn">${esc(T("Отправить заявку"))}</button>
          </form></section>` : ""}
      </div>
    </div>`;
  $("#to-rev").onclick = e => { e.preventDefault(); $("#reviews").scrollIntoView({behavior: "smooth"}); };
  wireReviews(b, slug);
  // аналитика: просмотр – раз в день на человека; нажатия на контакты и ссылки – по типу ссылки
  const vk = `sb_v_${slug}_${new Date().toISOString().slice(0, 10)}`;
  let seen = false; try { seen = !!localStorage.getItem(vk); localStorage.setItem(vk, "1"); } catch { /* считаем без памяти */ }
  if (!seen && !b.preview) track(slug, "view");
  // время на странице: отправляем один раз – при уходе со страницы (другой маршрут, закрытие вкладки, сворачивание)
  if (!b.preview) {
    const t0 = Date.now(); let sent = false;
    const leave = () => { if (sent) return; sent = true; const sec = Math.round((Date.now() - t0) / 1000); if (sec >= 1) track(slug, "time", {sec: Math.min(sec, 1800)});
      window.removeEventListener("hashchange", leave); window.removeEventListener("pagehide", leave); document.removeEventListener("visibilitychange", hid); };
    const hid = () => { if (document.visibilityState === "hidden") leave(); };
    window.addEventListener("hashchange", leave); window.addEventListener("pagehide", leave); document.addEventListener("visibilitychange", hid);
  }
  view.onclick = e => {
    const a = e.target.closest("a[href]"); if (!a || b.preview) return;
    const h = a.getAttribute("href");
    const kind = h.startsWith("tel:") ? "call" : h.startsWith("mailto:") ? "email" : /google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps/.test(h) ? "map"
      : h === b.pay_url ? "pay" : h === b.ios_url ? "ios" : h === b.android_url ? "android" : h === site ? "site" : "";
    if (kind) track(slug, kind);
  };
  if ($("#to-book")) $("#to-book").onclick = e => { e.preventDefault(); $("#book").scrollIntoView({behavior: "smooth"}); $("#bk [name=name]").focus({preventScroll: true}); };
  if ($("#bk")) $("#bk").onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target), btn = $("#bk button");
    await busy(btn, async () => {
      try {
        await api(`/api/b/${encodeURIComponent(slug)}/booking`, {name: f.get("name"), phone: f.get("phone"), wish: f.get("wish"), comment: f.get("comment"), offer: f.get("offer") || null});
        $("#book").innerHTML = `<h2>${esc(T("Заявка отправлена"))}</h2><p class="lead">${esc(T("{name} получил(а) вашу заявку и свяжется с вами по телефону.", {name: b.name}))}</p>`;
      } catch (x) { say($("#bk-m"), x.message); }
    });
  };
};

ROUTES.login = async view => {
  if (S.meta.me) return go(homeFor(S.meta.me.role), true);
  view.innerHTML = `${backBar()}<section class="panel auth">${closeX()}<h1>${esc(T("Вход в кабинет"))}</h1><p class="lead small">${esc(T(S.meta.closed ? "Песочница в закрытом тестировании – вход по приглашению." : "Для бизнесов сообщества и команды Песочницы."))}</p>
    <form class="form" id="lf" style="margin-top:16px">
      <label class="field"><span>${esc(T("Почта"))}</span><input class="inp" name="email" type="email" autocomplete="username" required></label>
      <label class="field"><span>${esc(T("Пароль"))}</span><input class="inp" name="password" type="password" autocomplete="current-password" required></label>
      <p class="msg" id="lm"></p><button class="btn">${esc(T("Войти"))}</button>
      ${S.meta.closed ? "" : `<p class="small muted" style="margin:0">${esc(T("Хотите оставить отзыв?"))} <a href="#/signup">${esc(T("Создать профиль покупателя"))}</a></p>`}
      <p class="small muted" style="margin:0">${S.meta.closed ? "" : `${esc(T("Нет кабинета?"))} <a href="#/join">${esc(T("Оставить заявку"))}</a>. `}${esc(T("Забыли пароль?"))} <a href="#" id="forgot">${esc(T("Напишите в поддержку"))}</a> – ${esc(T("пришлём ссылку для нового."))}</p>
    </form></section>`;
  $("#forgot").onclick = e => { e.preventDefault(); supportModal(T("Забыл(а) пароль от кабинета. Моя почта: ")); };
  $("#lf").onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    await busy($("#lf button"), async () => {
      try {
        const r = await api("/api/auth/login", {email: f.get("email"), password: f.get("password")});
        if (r.code) codeStep(r); else afterAuth(r.role);
      } catch (x) { say($("#lm"), x.message); }
    });
  };
};

/* «Разместить бизнес»: заявка без пароля и без аккаунта; кабинет фаундеру заводит команда Песочницы */
/* второй шаг входа (фаундеры и команда): 6 цифр из письма */
function codeStep(r) {
  const box = $("#lf").closest(".panel");
  box.innerHTML = `${closeX()}<h1>${esc(T("Код из письма"))}</h1><p class="lead small">${esc(T("Мы отправили 6 цифр на {e}. Код действует 10 минут.", {e: r.email}))}</p>
    <form class="form" id="cf2" style="margin-top:16px">
      <label class="field"><span>${esc(T("Код"))}</span><input class="inp code-inp" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" maxlength="7" required></label>
      <p class="msg" id="cm2"></p><button class="btn">${esc(T("Войти"))}</button>
      <p class="small muted" style="margin:0">${esc(T("Письма нет? Проверьте «Спам» или"))} <a href="#" id="again">${esc(T("войдите заново"))}</a> – ${esc(T("придёт новый код."))}</p>
    </form>`;
  $("#cf2 input").focus();
  $("#again").onclick = e => { e.preventDefault(); render(); };
  $("#cf2").onsubmit = async e => {
    e.preventDefault();
    await busy($("#cf2 button"), async () => {
      try { const x = await api("/api/auth/code", {ticket: r.ticket, code: new FormData(e.target).get("code")}); afterAuth(x.role); }
      catch (x) { say($("#cm2"), x.message); }
    });
  };
}

ROUTES.join = async (view, [code]) => {
  if (S.meta.me && S.meta.me.role !== "customer") return go(homeFor(S.meta.me.role), true);
  const opt = (v, l) => `<option value="${esc(v)}">${esc(l)}</option>`;
  view.innerHTML = `${backBar()}<section class="panel auth">${closeX()}<h1>${esc(T("Разместить бизнес"))}</h1>
    <p class="lead small">${esc(T("Оставьте заявку – команда Песочницы свяжется с вами, заведёт кабинет и пришлёт на почту ссылку для входа."))}</p>
    ${code ? `<p class="note small" style="margin-top:12px">${esc(T("Вы пришли по приглашению участника."))}</p>` : ""}
    <form class="form" id="jf" style="margin-top:16px">
      <label class="field"><span>${esc(T("Название бизнеса или приложения"))}</span><input class="inp" name="business" required maxlength="60"></label>
      <label class="field"><span>${esc(T("Категория"))}</span><select class="sel" name="category">${opt("", T("Выберите"))}${S.meta.categories.map(c => opt(c, catName(c))).join("")}</select></label>
      <div class="grid2">
        <label class="field"><span>${esc(T("Страна"))}</span><select class="sel" name="country">${opt("", T("Страна"))}${countriesSorted(S.meta.countries).map(c => opt(c, `${flag(c)} ${countryName(c)}`)).join("")}</select></label>
        <label class="field"><span>${esc(T("Город"))}</span><input class="inp" name="city" maxlength="60" placeholder="${esc(T("Или «онлайн»"))}"></label>
      </div>
      <label class="field"><span>${esc(T("Ваше имя"))}</span><input class="inp" name="name" autocomplete="name" required maxlength="60"></label>
      <div class="grid2">
        <label class="field"><span>${esc(T("Почта"))}</span><input class="inp" name="email" type="email" autocomplete="email" required></label>
        <label class="field"><span>${esc(T("Телефон"))} <small>${esc(T("(необязательно)"))}</small></span><input class="inp" name="phone" type="tel" autocomplete="tel" maxlength="30"></label>
      </div>
      <label class="field"><span>${esc(T("Сайт"))} <small>${esc(T("(необязательно)"))}</small></span><input class="inp" name="website" type="url" placeholder="https://" autocomplete="url"></label>
      <label class="field"><span>${esc(T("Пара слов о бизнесе"))} <small>${esc(T("(необязательно)"))}</small></span><textarea class="ta" name="about" maxlength="1000" style="min-height:80px" placeholder="${esc(T("Чем занимаетесь, какие акции хотите разместить"))}"></textarea></label>
      <div class="field" id="jplan"><span>${esc(T("Желаемый тариф"))}</span>
        <div class="plans">${S.meta.plans.map((p, i) => `<label class="plan"><input type="radio" name="plan" value="${esc(p.key)}">
          <b>${p.star ? "★ " : ""}${esc(T(p.name))}</b><span class="price">${esc(T("{n} €/мес", {n: p.price.toLocaleString(LANG)}))}</span>${planFacts(p)}</label>`).join("")}</div>
        <small>${esc(T("Платить сейчас не нужно: команда Песочницы свяжется с вами, ответит на вопросы и подтвердит тариф."))}</small></div>
      <label class="ck"><input type="checkbox" required> <span>${esc(T("Принимаю"))} <a href="privacy.html" target="_blank">${esc(T("условия обработки данных"))}</a></span></label>
      <p class="msg" id="jm"></p><button class="btn">${esc(T("Отправить заявку"))}</button>
      <p class="small muted" style="margin:0">${esc(T("Уже есть кабинет?"))} <a href="#/login">${esc(T("Войти"))}</a></p>
    </form></section>`;
  $$("#jf [name=plan]").forEach(x => x.onchange = () => { $("#jplan").classList.remove("bad"); say($("#jm"), ""); });
  $("#jf").onsubmit = async e => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    if (!body.plan) {  // карточки тарифов – свои, без всплывающей подсказки браузера: показываем и прокручиваем сами
      $("#jplan").classList.add("bad"); $("#jplan").scrollIntoView({block: "center", behavior: "smooth"});
      return say($("#jm"), T("Выберите тариф – его можно будет поменять, когда команда свяжется с вами"));
    }
    body.ref = code || "";
    if (/^(онлайн|online)$/i.test(body.city.trim())) { body.city = ""; body.about = `[${T("Онлайн")}] ${body.about}`.trim(); }
    await busy($("#jf button"), async () => {
      try {
        await api("/api/apply", body);
        $("#jf").closest(".panel").innerHTML = `${closeX()}<h1>${esc(T("Заявка отправлена"))}</h1>
          <p class="lead">${esc(T("Спасибо! Мы получили заявку «{b}» и написали вам на {e}. Команда Песочницы свяжется с вами, заведёт кабинет и пришлёт ссылку для входа.", {b: body.business, e: body.email}))}</p>
          <div class="row" style="margin-top:14px"><a class="btn" href="#/">${esc(T("В каталог"))}</a></div>`;
      } catch (x) { say($("#jm"), x.message); }
    });
  };
};

ROUTES.reset = async (view, [token]) => {
  let info;
  try { info = await api(`/api/auth/reset/${encodeURIComponent(token || "")}`); }
  catch (x) { view.innerHTML = `<div class="empty"><h3>${esc(T("Ссылка не работает"))}</h3><p>${esc(x.message)}</p><a class="btn ghost" href="#/login">${esc(T("Ко входу"))}</a></div>`; return; }
  view.innerHTML = `${backBar()}<section class="panel auth">${closeX()}<h1>${esc(T("Пароль для входа"))}</h1><p class="lead small">${esc(T("{name}, задайте пароль для входа с почтой {email}.", {name: info.name, email: info.email}))}</p>
    <form class="form" id="rf" style="margin-top:16px">
      <input type="email" autocomplete="username" value="${esc(info.email)}" hidden>
      <label class="field"><span>${esc(T("Пароль"))}</span><input class="inp" name="password" type="password" autocomplete="new-password" minlength="8" required><small>${esc(T("Не короче 8 символов"))}</small></label>
      <p class="msg" id="rm"></p><button class="btn">${esc(T("Сохранить и войти"))}</button></form></section>`;
  $("#rf").onsubmit = async e => {
    e.preventDefault();
    await busy($("#rf button"), async () => {
      try { const r = await api("/api/auth/reset", {token, password: new FormData(e.target).get("password")}); toast(T("Пароль сохранён")); go(homeFor(r.role), true); }
      catch (x) { say($("#rm"), x.message); }
    });
  };
};

/* отзывы на странице бизнеса: сводка как на Amazon (средняя, полоски 5→1), форма своего отзыва, список */
function reviewsBlock(b) {
  const r = b.rating, total = r.count;
  const bars = r.dist.map((n, i) => {
    const pct = total ? Math.round(n / total * 100) : 0;
    return `<div class="dist"><span>${5 - i} ★</span><span class="bar"><i style="width:${pct}%"></i></span><span class="muted">${pct}%</span></div>`;
  }).join("");
  const mine = b.my_review;
  const form = b.can_review ? `<form class="form rv-form" id="rv-f">
      <div class="field"><span>${esc(T(mine ? "Ваш отзыв" : "Ваша оценка"))}</span>${starInput(mine ? mine.stars : 0)}</div>
      <label class="field"><span>${esc(T("Что понравилось или нет"))} <small>${esc(T("(необязательно)"))}</small></span><textarea class="ta" name="text" maxlength="1000" style="min-height:80px">${esc(mine ? mine.text : "")}</textarea></label>
      ${mine && mine.hidden ? `<p class="note small">${esc(T("Команда Песочницы скрыла этот отзыв. Измените его или напишите в поддержку."))}</p>` : ""}
      <p class="msg" id="rv-m"></p>
      <div class="row"><button class="btn">${esc(T(mine ? "Сохранить отзыв" : "Опубликовать отзыв"))}</button>${mine ? `<button type="button" class="btn danger sm" id="rv-del">${esc(T("Удалить отзыв"))}</button>` : ""}</div>
    </form>`
    : S.meta.me ? `<p class="muted small">${esc(T("Отзывы оставляют покупатели. Войдите с профилем покупателя, чтобы оценить бизнес."))}</p>`
    : `<div class="row"><button class="btn" id="rv-login">${esc(T("Оставить отзыв"))}</button><span class="muted small">${esc(T("Нужен профиль покупателя – это 30 секунд"))}</span></div>`;
  const list = b.reviews.map(v => `<article class="review"><div class="row"><b>${esc(v.name)}</b>${stars(v.stars, "sm")}<span class="muted small">${esc(fmtDate(v.updated))}</span></div>${v.text ? `<p>${esc(v.text)}</p>` : ""}</article>`).join("");
  return `<section class="panel" id="reviews"><h2>${esc(T("Отзывы"))}</h2>
    ${total ? `<div class="rv-sum"><div class="rv-big"><b>${fmtAvg(r.avg)}</b>${stars(r.avg, "lg")}<span class="muted small">${total} ${esc(reviewsWord(total))}</span></div><div class="rv-bars">${bars}</div></div>`
      : `<p class="muted" style="margin:6px 0 0">${esc(T("Пока нет отзывов – будьте первым"))}</p>`}
    <div style="margin-top:16px">${form}</div>
    ${list ? `<div class="reviews">${list}</div>` : ""}</section>`;
}

function starInput(val) {
  return `<div class="star-in" role="radiogroup" aria-label="${esc(T("Оценка"))}">${[1, 2, 3, 4, 5].map(n => `<button type="button" role="radio" aria-checked="${n === val}" data-v="${n}" class="${n <= val ? "on" : ""}" aria-label="${esc(T("{n} из 5", {n}))}">★</button>`).join("")}<input type="hidden" name="stars" value="${val || ""}"></div>`;
}

function wireReviews(b, slug) {
  if ($("#rv-login")) $("#rv-login").onclick = () => { rememberReturn(); go("#/signup"); };
  const f = $("#rv-f"); if (!f) return;
  const box = $(".star-in", f), inp = $("input[name=stars]", f);
  const paint = v => $$("button", box).forEach(x => x.classList.toggle("on", +x.dataset.v <= v));
  $$("button", box).forEach(x => {
    x.onclick = () => { inp.value = x.dataset.v; paint(+x.dataset.v); $$("button", box).forEach(y => y.setAttribute("aria-checked", y === x)); };
    x.onmouseenter = () => paint(+x.dataset.v);
  });
  box.onmouseleave = () => paint(+inp.value || 0);
  f.onsubmit = async e => {
    e.preventDefault();
    if (!inp.value) return say($("#rv-m"), T("Поставьте оценку от 1 до 5 звёзд"));
    await busy($("button.btn", f), async () => {
      try { await put(`/api/b/${encodeURIComponent(slug)}/review`, {stars: +inp.value, text: new FormData(f).get("text")}); toast(T("Спасибо за отзыв!")); render(); }
      catch (x) { say($("#rv-m"), x.message); }
    });
  };
  if ($("#rv-del")) $("#rv-del").onclick = async () => { if (confirm(T("Удалить ваш отзыв?"))) { await del(`/api/b/${encodeURIComponent(slug)}/review`); render(); } };
}

ROUTES.signup = async view => {
  if (S.meta.me) return go(homeFor(S.meta.me.role), true);
  view.innerHTML = `${backBar()}<section class="panel auth">${closeX()}<h1>${esc(T("Профиль покупателя"))}</h1>
    <p class="lead small">${esc(T("Чтобы оставлять отзывы и ставить оценки бизнесам. Мы покажем только ваше имя."))}</p>
    <form class="form" id="sf" style="margin-top:16px">
      <label class="field"><span>${esc(T("Имя для отзывов"))}</span><input class="inp" name="name" autocomplete="given-name" required maxlength="40"></label>
      <label class="field"><span>${esc(T("Почта"))}</span><input class="inp" name="email" type="email" autocomplete="email" required><small>${esc(T("Это логин для входа"))}</small></label>
      <label class="field"><span>${esc(T("Пароль"))}</span><input class="inp" name="password" type="password" autocomplete="new-password" minlength="8" required><small>${esc(T("Не короче 8 символов"))}</small></label>
      <label class="ck"><input type="checkbox" required> <span>${esc(T("Принимаю"))} <a href="privacy.html" target="_blank">${esc(T("условия обработки данных"))}</a></span></label>
      <p class="msg" id="sm"></p><button class="btn">${esc(T("Создать профиль"))}</button>
      <p class="small muted" style="margin:0">${esc(T("Уже есть профиль?"))} <a href="#/login">${esc(T("Войти"))}</a> · ${esc(T("Вы бизнес?"))} <a href="#/join">${esc(T("Разместить бизнес"))}</a></p>
    </form></section>`;
  $("#sf").onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    await busy($("#sf button"), async () => {
      try { await api("/api/auth/signup", {name: f.get("name"), email: f.get("email"), password: f.get("password")}); afterAuth("customer"); }
      catch (x) { say($("#sm"), x.message); }
    });
  };
};

/* профиль покупателя: мои отзывы и аккаунт */
ROUTES.me = async view => {
  const me = S.meta.me;
  if (!me) return go("#/login", true);
  if (me.role !== "customer") return go(homeFor(me.role), true);
  const d = await api("/api/me/reviews");
  view.innerHTML = `${backBar()}<section class="hero"><div><h1>${esc(me.name)}</h1><p class="lead">${esc(T("Профиль покупателя"))} · ${esc(me.email)}</p></div></section>
    <section class="panel"><h2>${esc(T("Мои отзывы"))}</h2>
      <div class="list" style="margin-top:12px">${d.items.map(v => `<div class="item"><div><a href="#/b/${encodeURIComponent(v.slug)}"><b>${esc(v.biz)}</b></a> ${stars(v.stars, "sm")}
        ${v.hidden ? `<span class="pill bad">${esc(T("скрыт"))}</span>` : ""}${v.text ? `<p>${esc(v.text)}</p>` : ""}<p class="muted small">${esc(fmtDate(v.updated))}</p></div></div>`).join("")
        || `<p class="muted" style="margin:0">${esc(T("Вы ещё не оставили отзывов. Найдите бизнес в каталоге и поставьте оценку."))}</p>`}</div></section>
    <div id="acc" style="margin-top:16px"></div>`;
  cabAccount($("#acc"));
};

/* выбор палитры: применяется ко всему сайту сразу и запоминается в этом браузере */
const PALETTES = [
  ["", "Сумерки (основная)", "Мягкий индиго и небесно-голубой", ["#F5F6FB", "#4B4FC9", "#86BBEA", "#1C1E33"]],
  ["sand", "Песочная (прежняя)", "Тёплый песок и зелёный", ["#F6F1E7", "#0F6E64", "#E2A93B", "#211C15"]],
  ["ocean", "Океан", "Глубокий синий и бирюза", ["#F3F7FA", "#1F6FB2", "#7CCFD3", "#14222E"]],
  ["amethyst", "Аметист", "Тёмно-фиолетовый и лавандово-голубой", ["#F6F4FA", "#5E3FA6", "#A7BEF2", "#221B33"]],
];
ROUTES.themes = async view => {
  const cur = document.documentElement.dataset.palette || "";
  view.innerHTML = `${backBar()}<section class="hero"><div><h1>${esc(T("Цвета сайта"))}</h1>
      <p class="lead">${esc(T("Нажмите на вариант – он сразу применится ко всему сайту. Пройдитесь по каталогу и карточкам, потом вернитесь сюда и сравните. Тёмная тема телефона тоже подхватывается."))}</p></div></section>
    <div class="themes">${PALETTES.map(([k, n, d, sw]) => `<button type="button" class="theme ${k === cur ? "on" : ""}" data-p="${k}">
      <span class="sw">${sw.map(c => `<i style="background:${c}"></i>`).join("")}</span><b>${esc(T(n))}</b><small>${esc(T(d))}</small></button>`).join("")}</div>
    <div class="row" style="margin-top:18px"><a class="btn" href="#/">${esc(T("Посмотреть каталог"))}</a><a class="btn sand" href="#/b/studiya-yogi-prana">${esc(T("Посмотреть карточку"))}</a></div>`;
  $$(".theme").forEach(b => b.onclick = () => {
    const k = b.dataset.p;
    if (k) document.documentElement.dataset.palette = k; else delete document.documentElement.dataset.palette;
    try { k ? localStorage.setItem("sb_palette", k) : localStorage.removeItem("sb_palette"); } catch { /* только на эту загрузку */ }
    $$(".theme").forEach(x => x.classList.toggle("on", x === b));
  });
};
