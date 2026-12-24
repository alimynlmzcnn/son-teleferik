#!/bin/bash
# Ajan dallarını main'e sırayla alır: bash tools/suru/birlestir.sh <dal>...
# Çakışan dal geri bırakılır ve adı yazılır; en sonda tür denetimi ve testler koşar.
cd "$(git rev-parse --show-toplevel)" || exit 1
[ -z "$(git status --porcelain -uno)" ] || { echo "çalışma ağacı temiz değil"; exit 1; }
for d in "$@"; do
  n=$(git rev-list --count "main..$d"); [ "$n" = 0 ] && { echo "BOŞ $d"; continue; }
  if git merge -q --no-ff -m "Birlestir: $(git log -1 --format=%s "$d")" "$d" > /dev/null 2>&1; then echo "alındı $d ($n işleme): $(git diff --stat HEAD~1 | tail -1)"
  else echo "ÇAKIŞMA $d: $(git diff --name-only --diff-filter=U | tr '\n' ' ')"; git merge --abort; fi
done
npx tsc --noEmit | head -20 & npm test 2>&1 | grep -E "Tests |FAIL|AssertionError|Error:" | head -20 & wait
