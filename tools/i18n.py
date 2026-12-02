"""Переводы Песочницы: собирает все русские тексты сайта и сервера и сверяет со словарём js/en.js.
  /usr/bin/python3 tools/i18n.py            – проверка (код 1, если чего-то не хватает)
  /usr/bin/python3 tools/i18n.py --missing  – список непереведённого (JSON) для дописывания в en.js
Источники: строки в кавычках с кириллицей в js/*.js, тексты с data-t в index.html, сообщения fail() и категории сервера."""
import json
import os
import re
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parent.parent
API = Path(os.environ.get("SB_API_DIR", WEB.parent / "sandbox-api"))
CYR = re.compile(r"[А-Яа-яЁё]")


def js_strings(src):
    """Все строки "…" с кириллицей. Кавычки в разметке шаблонов всегда парные (атрибуты), поэтому пары не сбиваются;
    в коде сайта тексты пишем только в двойных кавычках, комментарии пропускаем."""
    src = re.sub(r"/\*.*?\*/", "", src, flags=re.S)
    src = re.sub(r"(^|\s)//[^\n]*", r"\1", src)
    found = re.findall(r'"((?:[^"\\\n]|\\.)*)"', src)
    # вызовы T("…") ищем отдельно: внутри атрибутов разметки пары кавычек могут сбиться
    found += re.findall(r'\bT\(\s*"((?:[^"\\]|\\.)*)"', src)
    for x, y in re.findall(r'\bT\([^()"]*\?\s*"((?:[^"\\]|\\.)*)"\s*:\s*"((?:[^"\\]|\\.)*)"', src):
        found += [x, y]
    return [m for m in found if CYR.search(m)]


def collect():
    keys = []
    for f in sorted((WEB / "js").glob("*.js")):
        if f.name not in ("en.js", "el.js"):
            keys += js_strings(f.read_text())
    keys += [m.strip() for m in re.findall(r"data-t(?:-title)?(?:=\"([^\"]+)\")?", "")]
    html = (WEB / "index.html").read_text()
    keys += re.findall(r"<[^>]*\sdata-t>([^<]+)<", html) + re.findall(r'data-t-title="([^"]+)"', html)
    if (API / "app.py").exists():
        app = (API / "app.py").read_text()
        keys += re.findall(r'fail\(\d+, "([^"]+)"\)', app)
        keys += [f"{m}" for m in re.findall(r'fail\(\d+, f"\{field\}: ([^"]+)"\)', app)]
        keys += re.findall(r'url\(body\.get\("\w+"\), "([^"]+)"\)', app)
        keys += re.findall(r'JSONResponse\(\{"error": "([^"]+)"\}', app)
        keys += re.findall(r'db\.log\(c, [^,]+, "([^"]+)"', app + (API / "manage.py").read_text())
        keys += re.findall(r'"([^"]*\{b\}[^"]*|Акция «\{t\}»[^"]*)"', app)
        db = (API / "db.py").read_text()
        keys += json.loads("[" + re.search(r"CATEGORIES = \[(.*?)\]", db, re.S).group(1) + "]")
    seen, uniq = set(), []
    for k in keys:
        if k not in seen and CYR.search(k):
            seen.add(k); uniq.append(k)
    return uniq


def load_en():
    s = (WEB / "js" / "en.js").read_text()
    return json.loads(s[s.index("{"): s.rindex("}") + 1])


def load_el():
    s = (WEB / "js" / "el.js").read_text()
    return json.loads(s[s.index("{"): s.rindex("}") + 1])


def main():
    keys, en = collect(), load_en()
    el = load_el()
    el_missing = [k for k in keys if k not in el]  # греческий: каждая строка сайта должна быть переведена
    el_bad = [k for k in keys if k in el and set(re.findall(r"\{\w+\}", k)) != set(re.findall(r"\{\w+\}", el[k]))]
    missing = [k for k in keys if k not in en]
    bad = [k for k in keys if k in en and set(re.findall(r"\{\w+\}", k)) != set(re.findall(r"\{\w+\}", en[k]))]
    cyr = [k for k, v in en.items() if CYR.search(v)]
    # длинное тире «\u2014» не используем нигде (решение Николая 02.12) – только короткое «\u2013»
    dash = [str(f.relative_to(WEB)) for f in [*WEB.glob("js/*.js"), *WEB.glob("*.html"), *WEB.glob("css/*.css"), WEB / "manifest.webmanifest"]
            if "\u2014" in f.read_text(encoding="utf-8")]
    if "--missing" in sys.argv:
        print(json.dumps({k: "" for k in missing}, ensure_ascii=False, indent=1))
        return 0
    for title, lst in (("нет перевода", missing), ("не совпадают {…}", bad), ("кириллица в переводе", cyr), ("длинное тире", dash), ("нет греческого", el_missing), ("греческий: не совпадают {…}", el_bad)):
        if lst:
            print(f"{title}: {len(lst)}"); [print("  ", x) for x in lst[:20]]
    print(f"строк: {len(keys)}, в словаре: {len(en)}")
    return 1 if missing or bad or cyr or dash or el_missing or el_bad else 0


if __name__ == "__main__":
    sys.exit(main())
