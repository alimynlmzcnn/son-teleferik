#!/bin/zsh
# Oyunu ilk kez açan birinin süresini ölçer: tools/ilk-acilis.sh <adres> [kaç kez]
# Kimliği yeni bir tarayıcı kopyası kullanır; ekran kartı önbelleği boş başlar. İkinci satır, önbellek dolunca geçen süredir. Yalnız macOS.
set -e
cd "${0:A:h}/.."; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; A=$(ls -d ~/Library/Caches/ms-playwright/chromium-[0-9]*/*/*.app | tail -1)
for n in $(seq ${2:-1}); do
  K="soguk$(date +%s)$RANDOM"; cp -Rc "$A" "$T/$K.app"
  find "$T/$K.app" -name Info.plist -path '*.app/Contents/Info.plist' | while read -r f; do i=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$f"); /usr/libexec/PlistBuddy -c "Set CFBundleIdentifier org.$K.${i##*testing}" "$f"; done
  codesign --force --deep --sign - "$T/$K.app" 2>/dev/null
  TARAYICI="$T/$K.app/Contents/MacOS/$(ls "$T/$K.app/Contents/MacOS" | head -1)" node tools/ilk-acilis.mjs "$1"
done
