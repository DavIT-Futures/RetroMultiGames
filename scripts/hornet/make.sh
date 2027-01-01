#!/bin/sh
# Odświeża grafikę Nova Hornet w src/hornet/art. Potrzebuje ImageMagick, a całość trwa około dwóch minut.
# Po zmianie jednego rysunku wystarczy podać folder z poprzednimi klatkami i nazwy: make.sh /tmp/hornet ship scout
set -e
cd "$(dirname "$0")/../.."
work=${1:-$(mktemp -d)}
[ $# -gt 0 ] && shift
art=src/hornet/art
mkdir -p $art
node --experimental-strip-types --no-warnings scripts/hornet/render.ts "$work" "$@"
node --experimental-strip-types --no-warnings scripts/hornet/pack.ts "$work" $art
for sheet in small crab wyrm gate beast eye; do convert "$work/sheet-$sheet.pam" -quality 90 -define webp:alpha-quality=95 $art/$sheet.webp & done
for file in "$work"/far*-0.pam "$work"/near*-0.pam "$work"/floor*-0.pam "$work"/ceiling*-0.pam; do
  name=$(basename "$file" -0.pam)
  convert "$file" -quality 84 -define webp:alpha-quality=90 $art/$name.webp &
done
wait
