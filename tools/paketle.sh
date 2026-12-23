#!/bin/zsh
# Masaüstü uygulamalarını üretir: tools/paketle.sh  ->  teslim/Son-Teleferik-*.zip
# CIKTI=<klasör> verilirse derleme ve paketleme atlanır, yalnız imza ve zip yapılır.
set -e
cd "${0:A:h}/.."; K="$PWD"; SURUM=45.8.2
hepsi() { local h=0 p; for p in $@; do wait $p || h=1; done; return $h; }
if [ -z "$CIKTI" ]; then
  T=$(mktemp -d); CIKTI="$T/cikti"
  npm run build
  mkdir "$T/kaynak"; cp uygulama/ana.cjs uygulama/package.json "$T/kaynak/"; cp -R dist "$T/kaynak/dist"
  paket() { npx -y @electron/packager@18 "$T/kaynak" "Son Teleferik" --platform=$1 --arch=$2 --electron-version=$SURUM --out="$CIKTI" --icon="$K/uygulama/ikon" --app-bundle-id=com.sonteleferik.oyun --app-copyright="Son Teleferik" --no-prune --overwrite --tmpdir="$T/$1-$2"; }
  P=(); for h in "darwin arm64" "darwin x64" "win32 x64"; do paket ${=h} & P+=($!); done; hepsi $P
fi
mkdir -p teslim
mac() { local A="$CIKTI/Son Teleferik-darwin-$1/Son Teleferik.app"; codesign --force --deep --sign - "$A" && codesign --verify --deep --strict "$A" && rm -f "teslim/Son-Teleferik-$2.zip" && ditto -c -k --norsrc --keepParent "$A" "teslim/Son-Teleferik-$2.zip"; }
win() { local E="$CIKTI/Son Teleferik"; [ -d "$E" ] || mv "$CIKTI/Son Teleferik-win32-x64" "$E"; rm -f teslim/Son-Teleferik-Windows.zip; ditto -c -k --norsrc --keepParent "$E" teslim/Son-Teleferik-Windows.zip; }
P=(); mac arm64 Mac-Apple-M & P+=($!); mac x64 Mac-Intel & P+=($!); win & P+=($!); hepsi $P
echo "$CIKTI"; ls -la teslim
