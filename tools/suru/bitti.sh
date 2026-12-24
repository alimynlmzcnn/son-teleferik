#!/bin/bash
# Ajanın son komutu: bash tools/suru/bitti.sh <no>. Raporu denetler, bitişi yazar ve bir sonraki ortak teslim anını bekler (en çok 280 sn; Bash zaman aşımı 300000).
# Teslimler toplu gelince baş ajan her biri için ayrı ayrı uyanmaz.
no=$1; agac="$(git rev-parse --show-toplevel)"; ana="$(cd "$(git rev-parse --git-common-dir)/.." && pwd)"
[ -s "$agac/docs/suru/rapor/$no.md" ] || { echo "rapor yok: docs/suru/rapor/$no.md yazılmalı"; exit 1; }
mkdir -p "$ana/.video/bitis"; echo "$(git branch --show-current) $(git rev-parse --short HEAD) $(date +%H:%M:%S)" > "$ana/.video/bitis/$no"
sleep $((280 - $(date +%s) % 280)); echo "tamam, son mesajını yaz"
