import '@fontsource/press-start-2p/400.css';
import '@fontsource/vt323/400.css';
import * as Phaser from 'phaser';
import { BlocksScene } from './scenes/BlocksScene';
import { GarageScene } from './scenes/GarageScene';
import { GomokuScene } from './scenes/GomokuScene';
import { LevelScene } from './scenes/LevelScene';
import { MoleScene } from './scenes/MoleScene';
import { RaceLoadingScene } from './scenes/RaceLoadingScene';
import { RaceScene } from './scenes/RaceScene';
import { SnakeScene } from './scenes/SnakeScene';
import { TicTacToeScene } from './scenes/TicTacToeScene';
import { TitleScene } from './scenes/TitleScene';
import { TrackScene } from './scenes/TrackScene';
import { TEXT_FONT, TITLE_FONT } from './theme';
import { watchForUpdates } from './updates';

function start(): void {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#17143a',
    // Logiczny rozmiar ekranu. EXPAND dodaje miejsce na wyższych i szerszych ekranach zamiast pasów po bokach.
    scale: { mode: Phaser.Scale.EXPAND, width: 1080, height: 1920 },
    scene: [
      TitleScene,
      new LevelScene('ticTacToe', ['Kółko', 'i krzyżyk']),
      TicTacToeScene,
      SnakeScene,
      MoleScene,
      new LevelScene('gomoku', ['Gomoku'], 'Ułóż pięć w rzędzie'),
      GomokuScene,
      BlocksScene,
      TrackScene,
      GarageScene,
      RaceLoadingScene,
      RaceScene,
    ],
  });
  watchForUpdates((update) => game.registry.set('update', update));
}

// Phaser rysuje napisy raz, więc czcionki (także polskie litery) muszą być gotowe wcześniej.
// Bez nich gra też ma się uruchomić, tylko ze zwykłą czcionką.
const letters = 'Retro ąćęłńóśźż';
Promise.all([TITLE_FONT, TEXT_FONT].map((font) => document.fonts.load(`100px ${font}`, letters))).then(start, start);
