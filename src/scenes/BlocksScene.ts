import * as Phaser from 'phaser';
import {
  blockFrame,
  BLOCKS_IMAGE,
  drawBlocks,
  outlineFrame,
  VANISH_FRAMES,
  vanishFrame,
  addWall,
} from '../blocks/art';
import {
  cellsOf,
  clearRows,
  COLUMNS,
  drop,
  fallTime,
  isPictureDone,
  isResting,
  landing,
  lower,
  newGame,
  rotate,
  ROWS,
  settle,
  shapeOf,
  shift,
  type Game,
} from '../blocks/rules';
import { pictureOf } from '../blocks/pictures';
import { addBoard } from '../boards';
import { addJoystick } from '../joystick';
import { COMMON, GAME_NAMES, t } from '../language';
import { addTitle, fitText, TEXT_COLORS } from '../race/ui';
import { loadRecord, saveRecord } from '../records';
import { besideBoard, PANEL, type SidePanel } from '../sidePanel';
import { addCaption, addCounter, addFooter, onResize } from '../ui';

/** Bok pola planszy. */
const CELL = 64;
const FRAME = 12;
/** Tyle klocek leży, zanim zostanie na miejscu. Ruch zaczyna to odliczanie od nowa. */
const REST_TIME = 500;
/** Po tylu ruchach leżący klocek nie zyskuje już czasu, więc nie da się nim kręcić bez końca. */
const MAX_DELAYS = 15;
const CLEAR_TIME = 420;
/** Tak długo spada kamień. */
const STONE_TIME = 260;
/** Przez tyle od odkrycia obrazka spacja nic nie robi, żeby seria zrzutów go nie pominęła. */
const PICTURE_TIME = 1000;
/** W trakcie gry obrazek jest przygaszony, żeby było dobrze widać klocki. */
const PICTURE_SHADE = 0.42;
/** Okienka obok planszy: górna krawędź i wysokość. */
const PANEL_WIDTH = 280;
const WINDOWS = {
  next: { y: 0, height: 250 },
  score: { y: 286, height: 150 },
  record: { y: 472, height: 150 },
  level: { y: 658, height: 150 },
  picture: { y: 844, height: 150 },
};
/** Dotknięcie krótsze i spokojniejsze od tych wartości to obrót. */
const TAP_TIME = 300;
const TAP_MOVE = 30;
/** Szybkie machnięcie w dół zrzuca klocek. */
const FLICK_TIME = 260;
const FLICK_MOVE = 130;

type Phase = 'ready' | 'playing' | 'paused' | 'picture' | 'over';

interface Round {
  game: Game;
  phase: Phase;
  record: number;
  newRecord: boolean;
}

interface Gesture {
  startX: number;
  startY: number;
  startTime: number;
  /** Punkt, od którego liczy się kolejne pole przesunięcia. */
  x: number;
  y: number;
  moved: boolean;
  /** Klocek, którego dotyczy gest. Ruch w dół nie przechodzi na następny. */
  pieceNumber: number;
}

/** Spadające klocki: każdy skasowany rząd odkrywa rząd obrazka, a cały obrazek kończy poziom. */
export class BlocksScene extends Phaser.Scene {
  private round!: Round;
  /** Panel obok planszy w poziomym oknie. W pionie null. */
  private side: SidePanel | null = null;
  private sinceFall = 0;
  private restingFor = 0;
  private delays = 0;
  private clearingFor = 0;
  /** Ile już spada kamień. Po STONE_TIME leży. */
  private stoneFor = STONE_TIME;
  private shownAt = 0;
  private gesture: Gesture | null = null;
  private blocks!: Phaser.GameObjects.Blitter;
  private nextBlock!: Phaser.GameObjects.Blitter;
  private scoreText!: Phaser.GameObjects.Text;
  private recordText!: Phaser.GameObjects.Text;
  private pictureText!: Phaser.GameObjects.Text;
  private picture!: Phaser.GameObjects.Image;
  private pictureShade!: Phaser.GameObjects.Rectangle;

  constructor() {
    super('blocks');
  }

  /** Bez danych zaczyna nową grę, a z nimi rysuje od nowa tę, która trwa. */
  init(data: Partial<Round>): void {
    this.round = data.game ? (data as Round) : newRound();
    this.gesture = null;
    this.clearingFor = 0;
    this.stoneFor = STONE_TIME;
    this.resetFall();
  }

  preload(): void {
    const { key, url } = pictureOf(this.round.game.level);
    if (this.textures.exists(key)) return;
    // Wystarczy jeden obrazek naraz, więc poprzedni nie zajmuje pamięci.
    for (const old of this.textures.getTextureKeys()) if (old.startsWith('blocks-picture-')) this.textures.remove(old);
    this.load.image(key, url);
  }

  create(): void {
    this.shownAt = this.time.now;
    // Okienka z następnym klockiem i wynikami są zawsze tuż przy planszy.
    this.side = besideBoard(this, { width: COLUMNS * CELL + 184 + PANEL_WIDTH / 2, height: ROWS * CELL });
    drawBlocks(this, CELL);
    this.addBoard();
    this.addTitle();
    this.addPanel();
    this.addSpeech();
    this.addFooter();
    this.drawGame();
    this.addControls();

    onResize(this, () => this.pauseOrRedraw());
    const pause = () => this.pauseOrRedraw();
    this.game.events.on(Phaser.Core.Events.HIDDEN, pause);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(Phaser.Core.Events.HIDDEN, pause));
  }

  override update(_time: number, delta: number): void {
    const { game, phase } = this.round;
    if (phase !== 'playing') return;

    if (this.stoneFor < STONE_TIME) {
      this.stoneFor += delta;
      this.drawGame();
    }
    if (game.fullRows.length) {
      this.clearingFor += delta;
      if (this.clearingFor < CLEAR_TIME) {
        this.drawGame();
        return;
      }
      this.clearingFor = 0;
      this.change(clearRows(game));
      return;
    }

    if (isResting(game)) {
      this.sinceFall = 0;
      this.restingFor += delta;
      if (this.restingFor >= REST_TIME) this.change(settle(game));
      return;
    }
    this.sinceFall += delta;
    const time = fallTime(game.level);
    if (this.sinceFall < time) return;
    this.sinceFall = Math.min(this.sinceFall - time, time);
    this.change(lower(game));
  }

  private resetFall(): void {
    this.sinceFall = 0;
    this.restingFor = 0;
    this.delays = 0;
  }

  /** Przyjmuje nowy stan gry, zapisuje rekord i odświeża ekran. */
  private change(game: Game): void {
    const previous = this.round.game;
    if (game === previous) return;
    this.round.game = game;
    if (game.pieceNumber !== previous.pieceNumber || !game.piece) this.resetFall();
    if (game.stone && game.stone !== previous.stone) this.stoneFor = 0;
    if (game.score > this.round.record) {
      this.round.record = game.score;
      this.round.newRecord = true;
      // Od razu, żeby rekord nie przepadł po zamknięciu aplikacji w trakcie gry.
      saveRecord('blocks', game.score);
    }
    if (game.over) {
      this.show('over');
      return;
    }
    if (isPictureDone(game)) {
      saveRecord('blocksLevel', Math.max(loadRecord('blocksLevel'), game.level + 1));
      this.show('picture');
      return;
    }
    fitWindow(this.scoreText.setText(`${game.score}`));
    fitWindow(this.recordText.setText(`${this.round.record}`));
    if (previous.fullRows.length && previous.fullRows !== game.fullRows) this.uncover(previous);
    this.drawGame();
  }

  /** Pokazuje nowe rzędy obrazka z błyskiem albo mówi, dlaczego żaden się nie pojawił. */
  private uncover(previous: Game): void {
    const { uncovered } = this.round.game;
    const { left, top } = this.boardPlace();
    const width = COLUMNS * CELL;
    const added = uncovered - previous.uncovered;
    this.showPicture();
    if (added) {
      const flash = this.add.rectangle(left, top + previous.uncovered * CELL, width, added * CELL, 0xffffff, 0.9).setOrigin(0);
      this.tweens.add({ targets: flash, alpha: 0, duration: 600, onComplete: () => flash.destroy() });
      return;
    }
    const words = t({ en: 'Clear two rows at once!', pl: 'Skasuj dwa rzędy naraz!' });
    const hint = addCaption(this, left + width / 2, top + 5 * CELL, words, 60, TEXT_COLORS.accent);
    this.tweens.add({ targets: hint, y: hint.y - CELL, alpha: 0, delay: 700, duration: 700, onComplete: () => hint.destroy() });
  }

  /** Odsłania tyle rzędów obrazka, ile gracz już zdobył. */
  private showPicture(): void {
    const { uncovered } = this.round.game;
    this.picture.setCrop(0, 0, COLUMNS * CELL, uncovered * CELL).setVisible(uncovered > 0);
    this.pictureShade.setSize(COLUMNS * CELL, uncovered * CELL).setVisible(uncovered > 0);
    this.pictureText.setText(`${uncovered}/${ROWS}`);
  }

  /** Ruch gracza: klocek, który już leży, dostaje jeszcze chwilę. */
  private steer(game: Game): void {
    if (game === this.round.game) return;
    if (this.restingFor > 0 && this.delays < MAX_DELAYS) {
      this.restingFor = 0;
      this.delays++;
    }
    this.change(game);
  }

  /** Opuszczanie palcem lub klawiszem: punkt za każde pole. */
  private pushDown(): void {
    const { game } = this.round;
    const lowered = lower(game);
    if (lowered === game) return;
    this.sinceFall = 0;
    this.change({ ...lowered, score: game.score + 1 });
  }

  /** Zmienia etap gry i rysuje ekran od nowa. */
  private show(phase: Phase): void {
    this.round.phase = phase;
    this.scene.restart(this.round);
  }

  private pauseOrRedraw(): void {
    this.show(this.round.phase === 'playing' ? 'paused' : this.round.phase);
  }

  private addControls(): void {
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer, touched: Phaser.GameObjects.GameObject[]) => {
      const { worldX: x, worldY: y } = pointer;
      this.gesture = touched.length
        ? null
        : {
            startX: x,
            startY: y,
            startTime: pointer.downTime,
            x,
            y,
            moved: false,
            pieceNumber: this.round.game.pieceNumber,
          };
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (pointer.isDown) this.drag(pointer.worldX, pointer.worldY, pointer.moveTime);
    });
    const release = (pointer: Phaser.Input.Pointer) => this.release(pointer);
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => this.pressKey(event));
  }

  /** Klocek idzie za palcem pole po polu. */
  private drag(x: number, y: number, time: number): void {
    const { gesture } = this;
    if (!gesture) return;
    if (Math.hypot(x - gesture.startX, y - gesture.startY) > TAP_MOVE) gesture.moved = true;
    if (this.round.phase !== 'playing') return;

    const across = x - gesture.x;
    const down = y - gesture.y;
    if (Math.abs(across) >= CELL && Math.abs(across) > Math.abs(down)) {
      const by = across > 0 ? 1 : -1;
      for (let i = Math.floor(Math.abs(across) / CELL); i > 0; i--) {
        this.steer(shift(this.round.game, by));
        gesture.x += by * CELL;
      }
      gesture.y = y;
      // Od razu po przesunięciu w bok można machnąć w dół bez odrywania palca.
      Object.assign(gesture, { startX: x, startY: y, startTime: time });
    } else if (down >= CELL) {
      for (let i = Math.floor(down / CELL); i > 0; i--) {
        if (this.round.game.pieceNumber === gesture.pieceNumber) this.pushDown();
        gesture.y += CELL;
      }
      gesture.x = x;
    } else if (down < 0) {
      // Po cofnięciu palca w górę kolejne opuszczanie liczy się od nowego miejsca.
      gesture.y = y;
    }
  }

  private release(pointer: Phaser.Input.Pointer): void {
    const { gesture } = this;
    this.gesture = null;
    if (!gesture) return;
    const { game, phase } = this.round;
    const time = pointer.upTime - gesture.startTime;
    const across = pointer.worldX - gesture.startX;
    const down = pointer.worldY - gesture.startY;
    const tapped = !gesture.moved && Math.hypot(across, down) <= TAP_MOVE;

    if (phase === 'ready' || phase === 'paused') {
      if (tapped) this.show('playing');
    } else if (phase === 'playing') {
      if (tapped) {
        if (time <= TAP_TIME) this.steer(rotate(game));
      } else if (
        time <= FLICK_TIME &&
        down >= FLICK_MOVE &&
        down > 2 * Math.abs(across) &&
        game.pieceNumber === gesture.pieceNumber
      ) {
        this.change(drop(game));
      }
    }
  }

  private pressKey({ key, repeat }: KeyboardEvent): void {
    const { game, phase } = this.round;
    if (phase !== 'playing') {
      const isTooSoon = phase === 'picture' && this.time.now - this.shownAt < PICTURE_TIME;
      if (key === ' ' && !repeat && !isTooSoon) this.pressMainButton();
      return;
    }
    if (key === 'ArrowLeft') this.steer(shift(game, -1));
    else if (key === 'ArrowRight') this.steer(shift(game, 1));
    else if (key === 'ArrowDown') this.pushDown();
    else if (key === 'ArrowUp' && !repeat) this.steer(rotate(game));
    else if (key === ' ' && !repeat) this.change(drop(game));
    else if (key === 'Escape') this.pressMainButton();
  }

  private pressMainButton(): void {
    const { phase } = this.round;
    const { level, score } = this.round.game;
    if (phase === 'over') this.scene.restart(newRound(level));
    else if (phase === 'picture') this.scene.restart(newRound(level + 1, score));
    else this.show(phase === 'playing' ? 'paused' : 'playing');
  }

  /** Dodatkowe miejsce na ekranach wyższych niż 1920. */
  private spare(): number {
    return this.scale.height - 1920;
  }

  private boardPlace(): { left: number; top: number } {
    if (this.side) return this.side;
    // Całe piksele, żeby klocki zostały ostre.
    return { left: Math.round(this.scale.width / 2 - 490), top: Math.round(212 + this.spare() * 0.45) };
  }

  private addTitle(): void {
    const { side } = this;
    addTitle(this, side?.x ?? this.scale.width / 2, side ? side.y + PANEL.title : 112 + this.spare() * 0.25, t(GAME_NAMES.blocks), 116);
  }

  private addBoard(): void {
    const { left, top } = this.boardPlace();
    const x = this.panelX() - PANEL_WIDTH / 2;
    const board = { x: left, y: top, width: COLUMNS * CELL, height: ROWS * CELL };
    addWall(this, board);
    addBoard(this, { ...board, columns: COLUMNS, rows: ROWS });
    for (const { y, height } of Object.values(WINDOWS)) addBoard(this, { x, y: top + y, width: PANEL_WIDTH, height, border: 7 });
    this.picture = this.add.image(left, top, pictureOf(this.round.game.level).key).setOrigin(0);
    this.pictureShade = this.add.rectangle(left, top, board.width, 1, 0x050414, PICTURE_SHADE).setOrigin(0);
    if (this.round.phase === 'picture') this.tweens.add({ targets: this.pictureShade, alpha: 0, duration: 900 });
    this.blocks = this.add.blitter(left, top, BLOCKS_IMAGE);
  }

  /** Środek okienek obok planszy. */
  private panelX(): number {
    return this.boardPlace().left + COLUMNS * CELL + 184;
  }

  /** Obok planszy: następny klocek, wyniki i joystick. */
  private addPanel(): void {
    const { top } = this.boardPlace();
    const x = this.panelX();
    const { game, record } = this.round;
    const addNumber = ({ y }: { y: number }, label: string, value: number, color?: string) => fitWindow(addCounter(this, x, top + y + 44, label, value, color));

    addCaption(this, x, top + WINDOWS.next.y + 44, t({ en: 'Next', pl: 'Następny' }), 50);
    this.nextBlock = this.add.blitter(x, top + 154, BLOCKS_IMAGE);
    this.scoreText = addNumber(WINDOWS.score, t(COMMON.score), game.score);
    this.recordText = addNumber(WINDOWS.record, t(COMMON.record), record, TEXT_COLORS.accent);
    addNumber(WINDOWS.level, t(COMMON.level), game.level);
    this.pictureText = addNumber(WINDOWS.picture, t({ en: 'Picture', pl: 'Obrazek' }), game.uncovered);
    this.showPicture();
    addJoystick(this, x, top + ROWS * CELL + FRAME, 218).setOrigin(0.5, 1);
  }

  private drawGame(): void {
    const { game, phase } = this.round;
    this.blocks.clear();
    this.nextBlock.clear();
    // Gotowego obrazka nic nie zasłania.
    if (phase === 'picture') return;
    const addBlock = (layer: Phaser.GameObjects.Blitter, x: number, y: number, frame: number) =>
      layer.create(x * CELL, y * CELL, frame);
    game.board.forEach((row, y) =>
      row.forEach((kind, x) => {
        if (!kind) return;
        if (!game.fullRows.includes(y)) {
          const isFalling = this.stoneFor < STONE_TIME && game.stone?.x === x && game.stone.y === y;
          addBlock(this.blocks, x, isFalling ? y * (this.stoneFor / STONE_TIME) ** 2 : y, blockFrame(kind));
          return;
        }
        // Pełne rzędy rozsypują się od środka do brzegów.
        const fromMiddle = x < COLUMNS / 2 ? COLUMNS / 2 - 1 - x : x - COLUMNS / 2;
        const step = Math.floor((this.clearingFor / CLEAR_TIME) * (VANISH_FRAMES + COLUMNS / 2) - fromMiddle);
        if (step < VANISH_FRAMES) addBlock(this.blocks, x, y, vanishFrame(kind, Math.max(0, step)));
      }),
    );

    if (game.piece) {
      const { kind } = game.piece;
      // Obrys w miejscu, w które klocek spadnie.
      for (const { x, y } of cellsOf(landing(game).piece!)) if (y >= 0) addBlock(this.blocks, x, y, outlineFrame(kind));
      for (const { x, y } of cellsOf(game.piece)) if (y >= 0) addBlock(this.blocks, x, y, blockFrame(kind));
    }

    const shape = shapeOf(game.next);
    const middle = (values: number[]) => (Math.min(...values) + Math.max(...values) + 1) / 2;
    const middleX = middle(shape.map(({ x }) => x));
    const middleY = middle(shape.map(({ y }) => y));
    for (const { x, y } of shape) addBlock(this.nextBlock, x - middleX, y - middleY, blockFrame(game.next));
  }

  /** Joystick podpowiada i komentuje. */
  private addSpeech(): void {
    const { side } = this;
    const y = side ? side.y : (this.boardPlace().top + ROWS * CELL + FRAME + this.footerY() - 62) / 2;
    addCaption(this, side?.x ?? this.scale.width / 2, y, this.speech(), 54, this.round.phase === 'over' || this.round.phase === 'picture' ? TEXT_COLORS.accent : TEXT_COLORS.plain);
  }

  private speech(): string {
    const { phase, game, newRecord } = this.round;
    switch (phase) {
      case 'ready':
        return `${levelRule(game.level)}\n${t({ en: 'Tap the board to start', pl: 'Dotknij planszy, żeby zacząć' })}`;
      case 'playing':
        return t({ en: 'Tap: rotate. Drag: move.\nFlick down: drop', pl: 'Dotknij: obrót. Przesuń: ruch.\nMachnij w dół: zrzut' });
      case 'paused':
        return t({ en: 'Paused.\nTap the board to keep playing', pl: 'Pauza.\nDotknij planszy, by grać dalej' });
      case 'picture':
        return `${t({ en: 'Picture complete!', pl: 'Cały obrazek odkryty!' })}\n${t(pictureOf(game.level).name)}`;
      case 'over':
        return t(newRecord ? COMMON.gameOverRecord : COMMON.gameOver).replace('\n', ' ');
    }
  }

  private footerY(): number {
    return this.scale.height - 110 - this.spare() * 0.1;
  }

  private addFooter(): void {
    const { phase } = this.round;
    const menu = { label: t(COMMON.otherGames), onPress: () => this.scene.start('title') };
    const labels = {
      ready: { en: 'From level 1', pl: 'Od poziomu 1' },
      playing: COMMON.pause,
      paused: COMMON.resume,
      picture: { en: 'Next level', pl: 'Następny poziom' },
      over: COMMON.playAgain,
    };
    const main = {
      label: t(labels[phase]),
      highlighted: phase !== 'playing' && phase !== 'ready',
      onPress: () => (phase === 'ready' ? this.scene.restart(newRound(1)) : this.pressMainButton()),
    };
    addFooter(this, this.side, this.footerY(), menu, phase === 'ready' && this.round.game.level === 1 ? undefined : main);
  }
}

/** Co jest nowego albo najważniejszego na tym poziomie. */
function levelRule(level: number): string {
  if (level === 1) return t({ en: 'Each full row uncovers the picture.', pl: 'Każdy pełny rząd odkrywa obrazek.' });
  if (level === 2) return t({ en: 'Watch out for falling stones!', pl: 'Uwaga, spadają kamienie!' });
  if (level === 3) return t({ en: 'Clear the rubble. Stones still fall!', pl: 'Gruz na dole i kamienie z góry!' });
  return t({ en: 'Only 2 rows at once count!', pl: 'Liczą się tylko dwa rzędy naraz!' });
}

/** Wielkie wyniki muszą zmieścić się w okienku. */
const fitWindow = (text: Phaser.GameObjects.Text) => fitText(text.setScale(1), PANEL_WIDTH - 24);

/** Z menu gra zaczyna się od najwyższego poziomu, do którego gracz doszedł. */
function newRound(level = Math.max(1, loadRecord('blocksLevel')), score = 0): Round {
  return { game: newGame(level, score), phase: 'ready', record: loadRecord('blocks'), newRecord: false };
}
