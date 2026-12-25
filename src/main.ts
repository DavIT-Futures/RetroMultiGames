import '@fontsource/press-start-2p/400.css';
import '@fontsource/vt323/400.css';
import * as Phaser from 'phaser';
import { MoleScene } from './scenes/MoleScene';
import { SnakeScene } from './scenes/SnakeScene';
import { TicTacToeLevelScene } from './scenes/TicTacToeLevelScene';
import { TicTacToeScene } from './scenes/TicTacToeScene';
import { TitleScene } from './scenes/TitleScene';
import { TEXT_FONT, TITLE_FONT } from './theme';
import { watchForUpdates } from './updates';

function start(): void {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#16120f',
    // Logiczny rozmiar ekranu. EXPAND dodaje miejsce na wyższych i szerszych ekranach zamiast pasów po bokach.
    scale: { mode: Phaser.Scale.EXPAND, width: 1080, height: 1920 },
    scene: [TitleScene, TicTacToeLevelScene, TicTacToeScene, SnakeScene, MoleScene],
  });
  watchForUpdates((update) => game.registry.set('update', update));
}

// Phaser rysuje napisy raz, więc czcionki (także polskie litery) muszą być gotowe wcześniej.
// Bez nich gra też ma się uruchomić, tylko ze zwykłą czcionką.
const letters = 'Retro ąćęłńóśźż';
Promise.all([TITLE_FONT, TEXT_FONT].map((font) => document.fonts.load(`100px ${font}`, letters))).then(start, start);
