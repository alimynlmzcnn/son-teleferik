#!/bin/sh
# Madalya eşikleri: bot koşularını ölçer, YAZ=1 ise src/oyun/madalya-tablo.json yazar.
# Kullanım: YAZ=1 sh tools/madalya.sh   (CPU işi: bash tools/suru/sira.sh cpu sh tools/madalya.sh)
export NODE_OPTIONS='--import ./tools/poly.mjs'
mkdir -p goruntu
for m in zirve orman koy sehir tam; do MOD=$m npx vitest run --config tools/denge.config.ts madalya.bench > goruntu/madalya-$m.log 2>&1 & done; wait
node tools/madalya.hesapla.mjs
exit $?
