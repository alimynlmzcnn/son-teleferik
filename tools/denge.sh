#!/bin/sh
# Bütün bölümleri koşut koşturur. YAZ=1 ise kabin tablosunu günceller.
export NODE_OPTIONS='--import ./tools/poly.mjs'
for m in zirve orman koy sehir tam; do MOD=$m npx vitest run --config tools/denge.config.ts denge.bench > goruntu/denge-$m.log 2>&1 & done; wait
cat goruntu/denge-*.txt
[ -n "$YAZ" ] && node -e "const f=require('fs'),T={};for(const m of ['zirve','orman','koy','sehir','tam'])T[m]=JSON.parse(f.readFileSync('goruntu/tablo-'+m+'.json'));T.koy0=T.tam[210];f.writeFileSync('src/sim/kabin-tablo.json',JSON.stringify(T))"
exit 0
