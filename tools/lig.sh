#!/bin/sh
# Lig sürelerini yeniden ölçer: YAZ=1 sh tools/lig.sh (YAZ olmadan yalnız testler koşar).
cd "$(dirname "$0")/.." && NODE_OPTIONS='--import ./tools/poly.mjs' npx vitest run tests/lig.test.ts
