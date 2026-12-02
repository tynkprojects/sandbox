/* Конфиденциальность: язык как на сайте (localStorage sb_lang), переключение ссылкой. */
"use strict";
(() => {
  try { const t = localStorage.getItem("sb_theme"), p = localStorage.getItem("sb_palette"); if (t === "light" || t === "dark") document.documentElement.dataset.theme = t; if (p && p !== "dusk") document.documentElement.dataset.palette = p; } catch { /* как в системе */ }
  let l = "ru";
  try { l = localStorage.getItem("sb_lang") || (/^(ru|uk|be|kk)/i.test(navigator.language || "") ? "ru" : "en"); } catch { /* по умолчанию */ }
  if (location.hash === "#en" || location.hash === "#ru") l = location.hash.slice(1);
  const show = y => { const x = y === "ru" ? "ru" : "en"; /* греческой версии политики пока нет – английская */ document.getElementById("ru").hidden = x !== "ru"; document.getElementById("en").hidden = x !== "en"; document.documentElement.lang = x; document.title = x === "en" ? "Privacy – Sandbox" : "Конфиденциальность – Песочница"; };
  show(l);
  document.querySelectorAll("[data-l]").forEach(a => a.onclick = e => { e.preventDefault(); try { localStorage.setItem("sb_lang", a.dataset.l); } catch { /* не страшно */ } show(a.dataset.l); });
})();
