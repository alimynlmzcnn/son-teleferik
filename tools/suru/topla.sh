#!/bin/bash
# Biten ama henüz alınmamış bütün ajan dallarını main'e alır; ana klasöre yazan hafif ajanların dosyalarını işler.
ana="$(cd "$(git rev-parse --git-common-dir)/.." && pwd)"; cd "$ana" || exit 1; touch .video/birlesen
git add -A docs/suru/rapor docs/suru/soz tests 2>/dev/null; git diff --cached --quiet || git commit -qm "Hafif ajanlarin raporlari ve testleri"
[ -z "$(git status --porcelain -uno)" ] || { echo "izlenen dosyada değişiklik var:"; git status --short -uno; exit 1; }
for f in .video/bitis/*; do n=$(basename "$f"); d=$(cut -d' ' -f1 "$f"); grep -qx "$n $(git rev-parse --short "$d" 2>/dev/null)" .video/birlesen && continue
  if [ "$d" = main ]; then echo "$n $(git rev-parse --short main)" >> .video/birlesen; echo "hafif $n"; continue; fi
  if [ "$(git rev-list --count "main..$d")" = 0 ] || git merge -q --no-ff -m "Birlestir: $n" "$d" > /dev/null 2>&1; then echo "$n $(git rev-parse --short "$d")" >> .video/birlesen; echo "alındı $n"
  else echo "ÇAKIŞMA $n: $(git diff --name-only --diff-filter=U | tr '\n' ' ')"; git merge --abort; fi
done
