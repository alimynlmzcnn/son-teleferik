#!/bin/bash
# bash tools/suru/hazirla.sh <no>: ajanın çalışma ağacını hazırlar: son main, node_modules (APFS kopyası, yer tutmaz), kod grafiği.
set -e
cd "$(git rev-parse --show-toplevel)"
ana="$(cd "$(git rev-parse --git-common-dir)/.." && pwd)"
if [ "$ana" = "$PWD" ]; then echo "ana klasördesin; hazırlık gerekmez"; exit 0; fi
git merge -q --no-edit main
[ -d node_modules ] || cp -Rc "$ana/node_modules" node_modules
[ -d graphify-out ] || cp -Rc "$ana/graphify-out" graphify-out
mkdir -p goruntu docs/suru/rapor "$ana/.video/ajan"; [ -z "$1" ] || git branch --show-current > "$ana/.video/ajan/$1"
echo "hazır: $(git branch --show-current), $(git log --oneline -1)"
