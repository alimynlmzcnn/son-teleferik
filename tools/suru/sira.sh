#!/bin/bash
# İş sırası: bash tools/suru/sira.sh gpu|olcum|cpu <komut...>
# gpu: makinede en çok 4 iş. olcum: dört yeri birden alır, kare süresi temiz ölçülür. Bir ağaçta aynı anda tek ekran işi çalışır.
# cpu: tür denetimi, test ve benzetim için en çok 6 iş; sunucu açmaz.
# Kilitler süreçle birlikte ölür; takılı kalan iş 4 dakikada kesilir.
tur=$1; shift
kok="$(cd "$(git rev-parse --git-common-dir)/.." && pwd)/.video/sira"; agac="$(git rev-parse --show-toplevel)"; mkdir -p "$kok" "$agac/goruntu"
case "$tur" in
  cpu) while :; do for i in 1 2 3 4 5 6; do lockf -k -s -t 0 "$kok/cpu-$i" bash "$0" _cpu "$@"; r=$?; [ $r -ne 75 ] && exit $r; done; sleep $((RANDOM % 2 + 1)); done;;
  _cpu) "$@"; r=$?; [ $r -eq 75 ] && r=1; exit $r;;
  gpu|olcum) exec lockf -k "$agac/goruntu/.agac-kilidi" bash "$0" "_$tur" "$@";;
  _olcum) # Bir dakikadan uzun bekleyen ekran işi varsa ölçüm yol verir (en çok 4 dk); yoksa art arda ölçümler onu aç bırakır
    for _ in $(seq 80); do eski=; for f in "$kok"/bekle-*; do [ -e "$f" ] || continue; kill -0 "${f##*-}" 2>/dev/null || { rm -f "$f"; continue; }; [ $(($(date +%s) - $(stat -f %m "$f"))) -gt 60 ] && eski=1; done; [ -z "$eski" ] && break; sleep 3; done
    exec lockf -k "$kok/yer-1" lockf -k "$kok/yer-2" lockf -k "$kok/yer-3" lockf -k "$kok/yer-4" bash "$0" _kos 5 "$@";;
  _gpu) export BEKLE="$kok/bekle-$$"; : > "$BEKLE"; trap 'rm -f "$kok/bekle-$$"' EXIT; while :; do for i in 1 2 3 4; do lockf -k -s -t 0 "$kok/yer-$i" bash "$0" _kos "$i" "$@"; r=$?; [ $r -ne 75 ] && exit $r; done; sleep $((RANDOM % 3 + 1)); done;;
  _kos) [ -z "$BEKLE" ] || rm -f "$BEKLE";; # sıra geldi, bilet düşer
  *) echo "tür: gpu | olcum | cpu"; exit 2;;
esac
i=$1; shift; export PORT=$((5210 + i)) KOS=1; cd "$agac"; gunluk="goruntu/.sunucu-$i.log"
npx vite --port $PORT --strictPort > "$gunluk" 2>&1 & sunucu=$!
for _ in $(seq 80); do
  curl -s -o /dev/null "http://localhost:$PORT/" && break
  # Bu ağaçta zaten açık bir sunucu varsa o kullanılır ve kapatılmaz
  acik=$(sed -n 's/.*already\{0,1\}.*//;s/.*Found another Vite dev process.*localhost:\([0-9]*\).*/\1/p' "$gunluk"); [ -n "$acik" ] && { PORT=$acik; break; }
  sleep 0.2
done
"$@" & is=$!
( sleep 240 & s=$!; trap 'kill $s 2>/dev/null; exit' TERM; wait $s; kill -TERM $is 2>/dev/null; sleep 8; kill -KILL $is 2>/dev/null ) & nobet=$!
disown $nobet; wait $is; r=$?
kill $nobet 2>/dev/null; pkill -P $sunucu 2>/dev/null; kill $sunucu 2>/dev/null; wait $sunucu 2>/dev/null
[ $r -ge 128 ] && echo "iş kesildi (240 sn sınırı ya da sinyal), kod $r"
[ $r -eq 75 ] && r=1
exit $r
