import '@fontsource/russo-one/latin.css';
import '@fontsource/russo-one/latin-ext.css';
import '@fontsource/saira-condensed/latin-600.css';
import '@fontsource/saira-condensed/latin-ext-600.css';
import * as Phaser from 'phaser';
import { addExits } from './exit';
import { GAME_NAMES, markPage } from './language';
import { BlocksScene } from './scenes/BlocksScene';
import { BricksScene } from './scenes/BricksScene';
import { ChampionshipScene } from './scenes/ChampionshipScene';
import { CheckersScene } from './scenes/CheckersScene';
import { ChessScene } from './scenes/ChessScene';
import { ChessTimeScene } from './scenes/ChessTimeScene';
import { CupListScene } from './scenes/CupListScene';
import { GarageScene } from './scenes/GarageScene';
import { GomokuScene } from './scenes/GomokuScene';
import { HornetScene } from './scenes/HornetScene';
import { LevelScene } from './scenes/LevelScene';
import { MoleScene } from './scenes/MoleScene';
import { RaceLoadingScene } from './scenes/RaceLoadingScene';
import { RaceModeScene } from './scenes/RaceModeScene';
import { RaceOptionsScene } from './scenes/RaceOptionsScene';
import { RaceScene } from './scenes/RaceScene';
import { SnakeScene } from './scenes/SnakeScene';
import { TicTacToeScene } from './scenes/TicTacToeScene';
import { TitleScene } from './scenes/TitleScene';
import { TrackScene } from './scenes/TrackScene';
import { loadOptions } from './race/options';
import { lockScreen } from './screen';
import { TEXT_FONT, TITLE_FONT } from './race/ui';
import { followScenes } from './title/music';
import { watchForUpdates } from './updates';

function start(): void {
  markPage();
  lockScreen(loadOptions().screen);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#17143a',
    // Logiczny rozmiar ekranu. EXPAND dodaje miejsce na wyższych i szerszych ekranach zamiast pasów po bokach.
    scale: { mode: Phaser.Scale.EXPAND, width: 1080, height: 1920 },
    scene: [
      TitleScene,
      new LevelScene('ticTacToe', GAME_NAMES.ticTacToe),
      TicTacToeScene,
      SnakeScene,
      MoleScene,
      new LevelScene('gomoku', GAME_NAMES.gomoku, { en: 'Get five in a row', pl: 'Ułóż pięć w rzędzie' }),
      GomokuScene,
      new LevelScene('checkers', GAME_NAMES.checkers, { en: 'Take all the pieces', pl: 'Zbij wszystkie bierki' }),
      CheckersScene,
      new LevelScene('chess', GAME_NAMES.chess, { en: 'Checkmate the king', pl: 'Daj mata królowi' }, 'chessTime'),
      ChessTimeScene,
      ChessScene,
      BlocksScene,
      BricksScene,
      HornetScene,
      RaceModeScene,
      RaceOptionsScene,
      CupListScene,
      ChampionshipScene,
      TrackScene,
      GarageScene,
      RaceLoadingScene,
      RaceScene,
    ],
  });
  // Ekrany powstają dopiero, gdy gra jest gotowa.
  game.events.once(Phaser.Core.Events.READY, () => {
    followScenes(game);
    addExits(game);
  });
  watchForUpdates((update) => game.registry.set('update', update));
}

// Phaser rysuje napisy raz, więc czcionki (także polskie litery) muszą być gotowe wcześniej.
// Bez nich gra też ma się uruchomić, tylko ze zwykłą czcionką.
const letters = 'Retro ąćęłńóśźż';
Promise.all([TITLE_FONT, TEXT_FONT].map((font) => document.fonts.load(`100px ${font}`, letters))).then(start, start);
