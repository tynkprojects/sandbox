#!/usr/bin/env bash
# Выкладка сайта Песочницы: проверка переводов и синтаксиса → коммит → push (GitHub Pages обновится за 1–2 минуты).
#   ./publish.sh "что изменилось"
set -euo pipefail
cd "$(dirname "$0")"
/usr/bin/python3 tools/i18n.py
for f in js/*.js; do node --check "$f"; done
echo "✓ переводы и синтаксис"
[ -z "${1:-}" ] && exit 0
git add -A && git commit -qm "$1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01DrLqdTueTxs8ZdnoLzvv7W" && git push -q && echo "✓ отправлено: $(git log -1 --format=%h)"
