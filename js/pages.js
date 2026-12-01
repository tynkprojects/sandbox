/* Песочница: публичные страницы — каталог, акции, страница бизнеса, вход, регистрация, новый пароль. */
"use strict";
const CAT = {q: "", cat: "", city: ""};

function bizCard(b) {
  const tags = [b.featured ? `<span class="pill warn">★ Рекомендуем</span>` : "",
    b.offers ? `<span class="pill acc">${b.offers} ${plural(b.offers, "акция", "акции", "акций")}</span>` : "",
    b.booking_on ? `<span class="pill">Запись онлайн</span>` : ""].join("");
  return `<a class="bcard" href="#/b/${encodeURIComponent(b.slug)}">
    <div class="bhead">${logoHtml(b)}<div><b>${esc(b.name)}</b><span class="muted small">${esc(b.category)}${b.city ? " · " + esc(b.city) : ""}</span></div></div>
    ${b.short ? `<p>${esc(b.short)}</p>` : ""}<div class="bfoot">${tags}</div></a>`;
}

function offerCard(o, withBiz = true) {
  return `<article class="offer"${o.color ? ` style="--c:${esc(o.color)}"` : ""}>
    <h3><span>${esc(o.title)}</span>${o.price ? `<span class="price">${esc(o.price)}</span>` : ""}</h3>
    ${o.text ? `<p>${esc(o.text)}</p>` : ""}
    ${o.until ? `<span class="muted small">До ${esc(fmtDay(o.until))}</span>` : ""}
    ${withBiz ? `<a class="by" href="#/b/${encodeURIComponent(o.slug)}">${logoHtml({logo: o.logo, color: o.color, name: o.biz})}<span><b>${esc(o.biz)}</b>${o.city ? " · " + esc(o.city) : ""}</span></a>` : ""}
  </article>`;
}

ROUTES.catalog = async view => {
  const cats = S.meta.categories;
  view.innerHTML = `<section class="hero"><div><h1>Предложения от владельцев приложений</h1>
      <p class="lead">Бизнесы сообщества Tynk: акции, запись онлайн и связь напрямую — без посредников.</p></div>
      <a class="btn sand" href="#/join">Разместить свой бизнес</a></section>
    <div class="filters"><input class="inp" id="q" type="search" placeholder="Поиск: название, услуга, город" value="${esc(CAT.q)}" aria-label="Поиск">
      <select class="sel" id="city" aria-label="Город"><option value="">Все города</option></select></div>
    <div class="chips" id="cats">${["", ...cats].map(c => `<button class="chip ${CAT.cat === c ? "on" : ""}" data-c="${esc(c)}">${esc(c || "Все")}</button>`).join("")}</div>
    <div id="list"><div class="loading">Загружаем…</div></div>`;
  let timer;
  const load = async () => {
    const qs = new URLSearchParams({q: CAT.q, cat: CAT.cat, city: CAT.city});
    const d = await api("/api/catalog?" + qs);
    const sel = $("#city");
    if (sel && sel.options.length === 1) d.cities.forEach(c => sel.add(new Option(c, c, false, c === CAT.city)));
    const filtered = CAT.q || CAT.cat || CAT.city;
    $("#list").innerHTML = d.items.length ? `<div class="cards">${d.items.map(bizCard).join("")}</div>`
      : filtered ? `<div class="empty"><h3>Ничего не нашли</h3><p>Попробуйте другой запрос или категорию.</p></div>`
      : `<div class="empty"><h3>Здесь пока пусто</h3><p>Каталог только открылся. Разместите свой бизнес первым — это займёт пару минут.</p><a class="btn" href="#/join">Разместить бизнес</a></div>`;
  };
  $("#q").oninput = e => { CAT.q = e.target.value.trim(); clearTimeout(timer); timer = setTimeout(load, 250); };
  $("#city").onchange = e => { CAT.city = e.target.value; load(); };
  $$("#cats .chip").forEach(b => b.onclick = () => { CAT.cat = b.dataset.c; $$("#cats .chip").forEach(x => x.classList.toggle("on", x === b)); load(); });
  await load();
};

ROUTES.offers = async view => {
  view.innerHTML = `<section class="hero"><div><h1>Акции и предложения</h1><p class="lead">Свежие скидки и спецпредложения бизнесов сообщества. Условия — у самого бизнеса.</p></div></section>
    <div class="chips" id="cats">${["", ...S.meta.categories].map(c => `<button class="chip ${CAT.cat === c ? "on" : ""}" data-c="${esc(c)}">${esc(c || "Все")}</button>`).join("")}</div>
    <div id="list"><div class="loading">Загружаем…</div></div>`;
  const load = async () => {
    const d = await api("/api/offers?" + new URLSearchParams({cat: CAT.cat}));
    $("#list").innerHTML = d.items.length ? `<div class="offers">${d.items.map(o => offerCard(o)).join("")}</div>`
      : `<div class="empty"><h3>Пока нет активных акций</h3><p>Загляните позже — бизнесы добавляют предложения в своих кабинетах.</p></div>`;
  };
  $$("#cats .chip").forEach(b => b.onclick = () => { CAT.cat = b.dataset.c; $$("#cats .chip").forEach(x => x.classList.toggle("on", x === b)); load(); });
  await load();
};

ROUTES.b = async (view, [slug]) => {
  const b = await api(`/api/b/${encodeURIComponent(slug || "")}`);
  document.title = `${b.name} — Песочница`;
  const links = [
    b.website && `<a class="btn ghost sm" href="${esc(b.website)}" target="_blank" rel="noopener nofollow">Сайт ↗</a>`,
    b.ios_url && `<a class="btn ghost sm" href="${esc(b.ios_url)}" target="_blank" rel="noopener nofollow">App Store ↗</a>`,
    b.android_url && `<a class="btn ghost sm" href="${esc(b.android_url)}" target="_blank" rel="noopener nofollow">Google Play ↗</a>`].filter(Boolean).join("");
  const contacts = [
    b.phone && `<div class="field"><span>Телефон</span><span class="tel">${esc(b.phone)}</span></div>`,
    b.email && `<div class="field"><span>Почта</span><span class="tel">${esc(b.email)}</span></div>`].filter(Boolean).join("");
  view.innerHTML = `${b.preview ? `<p class="note preview">${esc(b.preview)}</p>` : ""}
    <article class="bpage" style="--c:${esc(b.color)}"><div class="cover"></div><div class="inner">
      ${logoHtml(b, "lg")}
      <h1>${esc(b.name)}</h1>
      <p class="muted" style="margin:4px 0 0">${esc(b.category)}${b.city ? " · " + esc(b.city) : ""}</p>
      ${b.short ? `<p class="lead" style="color:var(--ink)">${esc(b.short)}</p>` : ""}
      <div class="acts">
        ${b.phone ? `<a class="btn" href="${esc(telHref(b.phone))}">Позвонить</a>` : ""}
        ${b.booking_on ? `<a class="btn ${b.phone ? "ghost" : ""}" href="#book" id="to-book">Записаться</a>` : ""}
        ${b.pay_url ? `<a class="btn sand" href="${esc(b.pay_url)}" target="_blank" rel="noopener nofollow">Оплатить ↗</a>` : ""}
        ${links}
      </div>
      ${b.pay_url ? `<p class="muted small" style="margin:8px 0 0">Оплата проходит на странице самого бизнеса.</p>` : ""}
    </div></article>
    <div class="cols">
      <div>
        ${b.offers.length ? `<section class="panel"><h2>Акции</h2><div class="offers" style="margin-top:12px">${b.offers.map(o => offerCard(o, false)).join("")}</div></section>` : ""}
        ${b.about ? `<section class="panel"><h2>О нас</h2><p class="about">${esc(b.about)}</p></section>` : ""}
        ${!b.offers.length && !b.about ? `<section class="panel"><p class="muted" style="margin:0">Бизнес ещё не рассказал о себе подробнее.</p></section>` : ""}
      </div>
      <div>
        ${contacts ? `<section class="panel"><h2>Контакты</h2><div class="form" style="margin-top:10px">${contacts}</div></section>` : ""}
        ${b.booking_on ? `<section class="panel" id="book"><h2>Запись</h2><p class="lead small">Оставьте телефон — ${esc(b.name)} свяжется с вами и подтвердит время.</p>
          <form class="form" id="bk" style="margin-top:12px">
            <label class="field"><span>Ваше имя</span><input class="inp" name="name" autocomplete="name" required maxlength="60"></label>
            <label class="field"><span>Телефон</span><input class="inp" name="phone" type="tel" autocomplete="tel" required maxlength="30"></label>
            <label class="field"><span>Когда удобно</span><input class="inp" name="wish" maxlength="80" placeholder="Например: пятница после 18:00"></label>
            ${b.offers.length ? `<label class="field"><span>По акции</span><select class="sel" name="offer"><option value="">Без акции</option>${b.offers.map(o => `<option value="${o.id}">${esc(o.title)}</option>`).join("")}</select></label>` : ""}
            <label class="field"><span>Комментарий <small>(необязательно)</small></span><textarea class="ta" name="comment" maxlength="500" style="min-height:70px"></textarea></label>
            <label class="ck"><input type="checkbox" required> <span>Согласен(на) передать имя и телефон этому бизнесу для связи. <a href="privacy.html" target="_blank">Подробнее</a></span></label>
            <p class="msg" id="bk-m"></p>
            <button class="btn">Отправить заявку</button>
          </form></section>` : ""}
      </div>
    </div>`;
  if ($("#to-book")) $("#to-book").onclick = e => { e.preventDefault(); $("#book").scrollIntoView({behavior: "smooth"}); $("#bk [name=name]").focus({preventScroll: true}); };
  if ($("#bk")) $("#bk").onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target), btn = $("#bk button");
    await busy(btn, async () => {
      try {
        await api(`/api/b/${encodeURIComponent(slug)}/booking`, {name: f.get("name"), phone: f.get("phone"), wish: f.get("wish"), comment: f.get("comment"), offer: f.get("offer") || null});
        $("#book").innerHTML = `<h2>Заявка отправлена</h2><p class="lead">${esc(b.name)} получил(а) вашу заявку и свяжется с вами по телефону.</p>`;
      } catch (x) { say($("#bk-m"), x.message); }
    });
  };
};

ROUTES.login = async view => {
  if (S.meta.me) return go(S.meta.me.role === "owner" ? "#/admin" : "#/cabinet");
  view.innerHTML = `<section class="panel auth"><h1>Вход в кабинет</h1><p class="lead small">Для бизнесов сообщества и команды Песочницы.</p>
    <form class="form" id="lf" style="margin-top:16px">
      <label class="field"><span>Почта</span><input class="inp" name="email" type="email" autocomplete="username" required></label>
      <label class="field"><span>Пароль</span><input class="inp" name="password" type="password" autocomplete="current-password" required></label>
      <p class="msg" id="lm"></p><button class="btn">Войти</button>
      <p class="small muted" style="margin:0">Нет кабинета? <a href="#/join">Разместить бизнес</a>. Забыли пароль? <a href="#" id="forgot">Напишите в поддержку</a> — пришлём ссылку для нового.</p>
    </form></section>`;
  $("#forgot").onclick = e => { e.preventDefault(); supportModal("Забыл(а) пароль от кабинета. Моя почта: "); };
  $("#lf").onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    await busy($("#lf button"), async () => {
      try { const r = await api("/api/auth/login", {email: f.get("email"), password: f.get("password")}); go(r.role === "owner" ? "#/admin" : "#/cabinet"); }
      catch (x) { say($("#lm"), x.message); }
    });
  };
};

ROUTES.join = async (view, [code]) => {
  if (S.meta.me) return go("#/cabinet");
  view.innerHTML = `<section class="panel auth"><h1>Разместить бизнес</h1>
    <p class="lead small">Заведите кабинет: оформите карточку, добавьте акции и принимайте заявки на запись.${S.meta.moderation ? " Карточка появится в каталоге после короткой проверки." : ""}</p>
    ${code ? `<p class="note small" style="margin-top:12px">Вы регистрируетесь по приглашению.</p>` : ""}
    <form class="form" id="jf" style="margin-top:16px">
      <label class="field"><span>Название бизнеса или приложения</span><input class="inp" name="business" required maxlength="60"></label>
      <label class="field"><span>Ваше имя</span><input class="inp" name="name" autocomplete="name" required maxlength="60"></label>
      <label class="field"><span>Почта</span><input class="inp" name="email" type="email" autocomplete="email" required><small>Это логин для входа</small></label>
      <label class="field"><span>Пароль</span><input class="inp" name="password" type="password" autocomplete="new-password" minlength="8" required><small>Не короче 8 символов</small></label>
      <label class="ck"><input type="checkbox" required> <span>Принимаю <a href="privacy.html" target="_blank">условия обработки данных</a></span></label>
      <p class="msg" id="jm"></p><button class="btn">Создать кабинет</button>
      <p class="small muted" style="margin:0">Уже есть кабинет? <a href="#/login">Войти</a></p>
    </form></section>`;
  $("#jf").onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    await busy($("#jf button"), async () => {
      try {
        await api("/api/auth/register", {business: f.get("business"), name: f.get("name"), email: f.get("email"), password: f.get("password"), ref: code || ""});
        go("#/cabinet/card");
      } catch (x) { say($("#jm"), x.message); }
    });
  };
};

ROUTES.reset = async (view, [token]) => {
  let info;
  try { info = await api(`/api/auth/reset/${encodeURIComponent(token || "")}`); }
  catch (x) { view.innerHTML = `<div class="empty"><h3>Ссылка не работает</h3><p>${esc(x.message)}</p><a class="btn ghost" href="#/login">Ко входу</a></div>`; return; }
  view.innerHTML = `<section class="panel auth"><h1>Новый пароль</h1><p class="lead small">${esc(info.name)}, задайте пароль для входа с почтой <b>${esc(info.email)}</b>.</p>
    <form class="form" id="rf" style="margin-top:16px">
      <input type="email" autocomplete="username" value="${esc(info.email)}" hidden>
      <label class="field"><span>Пароль</span><input class="inp" name="password" type="password" autocomplete="new-password" minlength="8" required><small>Не короче 8 символов</small></label>
      <p class="msg" id="rm"></p><button class="btn">Сохранить и войти</button></form></section>`;
  $("#rf").onsubmit = async e => {
    e.preventDefault();
    await busy($("#rf button"), async () => {
      try { await api("/api/auth/reset", {token, password: new FormData(e.target).get("password")}); go("#/login"); toast("Пароль сохранён"); }
      catch (x) { say($("#rm"), x.message); }
    });
  };
};
