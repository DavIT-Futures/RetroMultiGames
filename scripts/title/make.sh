#!/bin/sh
# Odświeża obrazy ekranu startowego w src/title. Potrzebuje ImageMagick, a całość trwa kilka minut.
# Nowa mała gra: rysunek w posters.ts, wycinek poniżej i wpis w GAMES w src/scenes/TitleScene.ts (w tej samej kolejności).
set -e
cd "$(dirname "$0")/../.."
work=$(mktemp -d)

if [ "$1" != kafelki ]; then
  for shot in pion poziom; do
    node scripts/title/render.mjs $shot "$work/$shot.ppm"
    convert "$work/$shot.ppm" -quality 88 src/title/$shot.webp
  done
fi

node scripts/title/tiles.mjs "$work"
tile() {
  convert "$work/$1.ppm" -crop "$2" +repage -resize 320x320 -alpha set \
    \( -size 320x320 xc:none -fill white -draw 'roundrectangle 0,0 319,319 44,44' \) -compose DstIn -composite "$work/$1.png"
}
tile snake 330x330+100+130
tile mole 370x370+35+205
tile gomoku 300x300+70+325
tile checkers 370x370+40+230
tile chess 370x370+40+225
tile blocks 380x380+30+235
tile bricks 400x400+20+222
tile ticTacToe 370x370+35+165
convert "$work/snake.png" "$work/mole.png" "$work/gomoku.png" "$work/checkers.png" "$work/chess.png" "$work/blocks.png" "$work/bricks.png" "$work/ticTacToe.png" +append -quality 88 src/title/kafelki.webp
