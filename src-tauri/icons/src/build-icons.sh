#!/bin/sh
# Rebuilds the app icons from the SVG sources. Needs rsvg-convert (brew install librsvg) and iconutil (Xcode CLT).
set -e
cd "$(dirname "$0")"
out=..; tmp=$(mktemp -d); set=$tmp/icon.iconset; mkdir "$set"
png() { rsvg-convert -w "$2" -h "$2" "$1" -o "$3"; }
for s in 16 32; do png icon-pautado-small.svg $s "$set/icon_${s}x${s}.png"; done
png icon-pautado-small.svg 32 "$set/icon_16x16@2x.png"
png icon-pautado.svg 64 "$set/icon_32x32@2x.png"
for s in 128 256 512; do png icon-pautado.svg $s "$set/icon_${s}x${s}.png"; png icon-pautado.svg $((s*2)) "$set/icon_${s}x${s}@2x.png"; done
iconutil -c icns "$set" -o "$out/icon.icns"
png icon-pautado.svg 512 "$out/icon.png"
# Alternate Dock icons (Settings → Aparência → Ícone do app) and their thumbnails for the settings screen.
mkdir -p "$out/alt" ../../../web/src/ui/settings/app-icons
for n in caderno grafite nota traco-claro traco-escuro; do png icon-$n.svg 1024 "$out/alt/$n.png"; done
for n in pautado caderno grafite nota traco-claro traco-escuro; do png icon-$n.svg 128 ../../../web/src/ui/settings/app-icons/$n.png; done
# Original orange notebook icon (bitmap only; kept from the first release).
cp icon-original.png "$out/alt/original.png"
sips -z 128 128 icon-original.png --out ../../../web/src/ui/settings/app-icons/original.png >/dev/null
rm -rf "$tmp"
