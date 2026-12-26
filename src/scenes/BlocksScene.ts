import * as Phaser from 'phaser';
import {
  addBackdrop,
  blockFrame,
  BLOCKS_IMAGE,
  drawBlocks,
  outlineFrame,
  VANISH_FRAMES,
  vanishFrame,
} from '../blocks/art';
import {
  cellsOf,
  clearRows,
  COLUMNS,
  drop,
  fallTime,
  isResting,
  landing,
  levelOf,
  lower,
  newGame,
  rotate,
  ROWS,
  settle,
  shapeOf,
  shift,
  type Game,
} from '../blocks/rules';
import { addJoystick } from '../joystick';
import { COMMON, GAME_NAMES, t } from '../language';
import { PIXEL } from '../pixels';
import { loadRecord, saveRecord } from '../records';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { addButton, onResize } from '../ui';

/** Bok pola planszy. */
const CELL = 64;
const FRAME = 12;
/** Tyle klocek leży, zanim zostanie na miejscu. Ruch zaczyna to odliczanie od nowa. */
const REST_TIME = 500;
/** Po tylu ruchach leżący klocek nie zyskuje już czasu, więc nie da się nim kręcić bez końca. */
const MAX_DELAYS = 15;
const CLEAR_TIME = 420;
/** Okienka obok planszy: górna krawędź i wysokość. */
const PANEL_WIDTH = 280;
const WINDOWS = {
  next: { y: 0, height: 250 },
  score: { y: 286, height: 150 },
  record: { y: 472, height: 150 },
  level: { y: 658, height: 150 },
};
/** Dotknięcie krótsze i spokojniejsze od tych wartości to obrót. */
const TAP_TIME = 300;
const TAP_MOVE = 30;
/** Szybkie machnięcie w dół zrzuca klocek. */
const FLICK_TIME = 260;
const FLICK_MOVE = 130;

type Phase = 'ready' | 'playing' | 'paused' | 'over';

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

/** Spadające klocki: pełne rzędy znikają, a gra przyspiesza co dziesięć rzędów. */
export class BlocksScene extends Phaser.Scene {
  private round!: Round;
  private sinceFall = 0;
  private restingFor = 0;
  private delays = 0;
  private clearingFor = 0;
  private gesture: Gesture | null = null;
  private blocks!: Phaser.GameObjects.Blitter;
  private nextBlock!: Phaser.GameObjects.Blitter;
  private scoreText!: Phaser.GameObjects.Text;
  private recordText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;

  constructor() {
    super('blocks');
  }

  /** Bez danych zaczyna nową grę, a z nimi rysuje od nowa tę, która trwa. */
  init(data: Partial<Round>): void {
    this.round = data.game ? (data as Round) : newRound();
    this.gesture = null;
    this.clearingFor = 0;
    this.resetFall();
  }

  create(): void {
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
    const time = fallTime(levelOf(game));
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
    this.scoreText.setText(`${game.score}`);
    this.recordText.setText(`${this.round.record}`);
    this.levelText.setText(`${levelOf(game)}`);
    this.drawGame();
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
      if (key === ' ' && !repeat) this.pressMainButton();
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
    if (phase === 'over') this.scene.restart(newRound());
    else this.show(phase === 'playing' ? 'paused' : 'playing');
  }

  /** Dodatkowe miejsce na ekranach wyższych niż 1920. */
  private spare(): number {
    return this.scale.height - 1920;
  }

  private boardPlace(): { left: number; top: number } {
    // Parzyste liczby, żeby plansza trafiała w piksele tła.
    const even = (value: number) => Math.round(value / PIXEL) * PIXEL;
    return { left: even(this.scale.width / 2 - 490), top: even(212 + this.spare() * 0.45) };
  }

  private addTitle(): void {
    this.add
      .text(this.scale.width / 2, 75 + this.spare() * 0.25, t(GAME_NAMES.blocks), {
        fontFamily: TITLE_FONT,
        fontSize: 80,
        color: COLORS.title,
      })
      .setOrigin(0.5, 0)
      .setShadow(5, 5, COLORS.titleShadow, 0);
  }

  private addBoard(): void {
    const { left, top } = this.boardPlace();
    const x = this.panelX() - PANEL_WIDTH / 2;
    const windows = Object.values(WINDOWS).map(({ y, height }) => ({ x, y: top + y, width: PANEL_WIDTH, height }));
    addBackdrop(this, { x: left, y: top, width: COLUMNS * CELL, height: ROWS * CELL }, windows);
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
    const addLabel = (y: number, label: string, color: string) =>
      this.add.text(x, top + y + 6, label, { fontFamily: TEXT_FONT, fontSize: 56, color }).setOrigin(0.5, 0);
    const addNumber = ({ y }: { y: number }, label: string, value: number, color: string) => {
      addLabel(y, label, color);
      return this.add
        .text(x, top + y + 76, `${value}`, { fontFamily: TITLE_FONT, fontSize: 48, color })
        .setOrigin(0.5, 0);
    };

    addLabel(WINDOWS.next.y, t({ en: 'Next', pl: 'Następny' }), COLORS.text);
    this.nextBlock = this.add.blitter(x, top + 154, BLOCKS_IMAGE);
    this.scoreText = addNumber(WINDOWS.score, t(COMMON.score), game.score, COLORS.text);
    this.recordText = addNumber(WINDOWS.record, t(COMMON.record), record, COLORS.accent);
    this.levelText = addNumber(WINDOWS.level, t(COMMON.level), levelOf(game), COLORS.text);
    addJoystick(this, x, top + ROWS * CELL + FRAME, 256).setOrigin(0.5, 1);
  }

  private drawGame(): void {
    const { game } = this.round;
    this.blocks.clear();
    const addBlock = (layer: Phaser.GameObjects.Blitter, x: number, y: number, frame: number) =>
      layer.create(x * CELL, y * CELL, frame);
    game.board.forEach((row, y) =>
      row.forEach((kind, x) => {
        if (!kind) return;
        if (!game.fullRows.includes(y)) {
          addBlock(this.blocks, x, y, blockFrame(kind));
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

    this.nextBlock.clear();
    const shape = shapeOf(game.next);
    const middle = (values: number[]) => (Math.min(...values) + Math.max(...values) + 1) / 2;
    const middleX = middle(shape.map(({ x }) => x));
    const middleY = middle(shape.map(({ y }) => y));
    for (const { x, y } of shape) addBlock(this.nextBlock, x - middleX, y - middleY, blockFrame(game.next));
  }

  /** Joystick podpowiada i komentuje. */
  private addSpeech(): void {
    const { top } = this.boardPlace();
    this.add
      .text(this.scale.width / 2, (top + ROWS * CELL + FRAME + this.footerY() - 62) / 2, this.speech(), {
        fontFamily: TEXT_FONT,
        fontSize: 60,
        color: this.round.phase === 'over' ? COLORS.accent : COLORS.text,
        align: 'center',
      })
      .setOrigin(0.5)
      .setShadow(4, 4, '#000000', 0);
  }

  private speech(): string {
    switch (this.round.phase) {
      case 'ready':
        return t({ en: 'Fill whole rows to clear them.\nTap the board to start', pl: 'Ułóż pełne rzędy, a znikną.\nDotknij planszy, żeby zacząć' });
      case 'playing':
        return t({ en: 'Tap: rotate. Drag: move.\nFlick down: drop', pl: 'Dotknij: obrót. Przesuń: ruch.\nMachnij w dół: zrzut' });
      case 'paused':
        return t({ en: 'Paused.\nTap the board to keep playing', pl: 'Pauza.\nDotknij planszy, by grać dalej' });
      case 'over':
        return t(this.round.newRecord ? COMMON.gameOverRecord : COMMON.gameOver).replace('\n', ' ');
    }
  }

  private footerY(): number {
    return this.scale.height - 110 - this.spare() * 0.1;
  }

  private addFooter(): void {
    const { width } = this.scale;
    const { phase } = this.round;
    const y = this.footerY();
    const menu = { y, label: t(COMMON.menu), onPress: () => this.scene.start('title') };
    if (phase === 'ready') {
      addButton(this, { ...menu, x: width / 2, width: 460 });
      return;
    }
    addButton(this, { ...menu, x: width / 2 - 290, width: 370 });
    addButton(this, {
      x: width / 2 + 195,
      y,
      width: 560,
      label: t({ playing: COMMON.pause, paused: COMMON.resume, over: COMMON.playAgain }[phase]),
      highlighted: phase !== 'playing',
      onPress: () => this.pressMainButton(),
    });
  }
}

function newRound(): Round {
  return { game: newGame(), phase: 'ready', record: loadRecord('blocks'), newRecord: false };
}
