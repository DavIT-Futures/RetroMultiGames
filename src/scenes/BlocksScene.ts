import * as Phaser from 'phaser';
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
  type Kind,
} from '../blocks/rules';
import { loadRecord, saveRecord } from '../records';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { addButton, addScanlines, onResize } from '../ui';

const PIXEL = 8;
/** Pole planszy ma 8 na 8 dużych pikseli. */
const CELL = 8 * PIXEL;
const FRAME = 12;
/** Tyle klocek leży, zanim zostanie na miejscu. Ruch zaczyna to odliczanie od nowa. */
const REST_TIME = 500;
/** Po tylu ruchach leżący klocek nie zyskuje już czasu, więc nie da się nim kręcić bez końca. */
const MAX_DELAYS = 15;
const CLEAR_TIME = 320;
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
  private blocks!: Phaser.GameObjects.Graphics;
  private nextBlock!: Phaser.GameObjects.Graphics;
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

  preload(): void {
    if (!this.textures.exists('mascot')) this.load.svg('mascot', 'mascot.svg');
  }

  create(): void {
    this.addTitle();
    this.addBoard();
    this.addPanel();
    this.addSpeech();
    this.addFooter();
    addScanlines(this);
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
    return { left: this.scale.width / 2 - 490, top: 212 + this.spare() * 0.45 };
  }

  private addTitle(): void {
    this.add
      .text(this.scale.width / 2, 75 + this.spare() * 0.25, 'Klocki', {
        fontFamily: TITLE_FONT,
        fontSize: 80,
        color: COLORS.title,
      })
      .setOrigin(0.5, 0)
      .setShadow(5, 5, COLORS.titleShadow, 0);
  }

  private addBoard(): void {
    const { left, top } = this.boardPlace();
    const width = COLUMNS * CELL;
    const height = ROWS * CELL;
    const board = this.add
      .graphics({ x: left, y: top })
      .fillStyle(COLORS.boardLine)
      .fillRect(-FRAME, -FRAME, width + 2 * FRAME, height + 2 * FRAME)
      .fillStyle(COLORS.floor)
      .fillRect(0, 0, width, height)
      .fillStyle(COLORS.button);
    // Kropki na rogach pól pomagają ocenić, gdzie spadnie klocek.
    for (let y = 1; y < ROWS; y++) {
      for (let x = 1; x < COLUMNS; x++) board.fillRect(x * CELL - 4, y * CELL - 4, PIXEL, PIXEL);
    }
    this.blocks = this.add.graphics({ x: left, y: top });
  }

  /** Obok planszy: następny klocek, wyniki i joystick. */
  private addPanel(): void {
    const { left, top } = this.boardPlace();
    const x = left + COLUMNS * CELL + 180;
    const { game, record } = this.round;
    const addLabel = (y: number, label: string, color: string) =>
      this.add.text(x, top + y, label, { fontFamily: TEXT_FONT, fontSize: 56, color }).setOrigin(0.5, 0);
    const addNumber = (y: number, label: string, value: number, color: string) => {
      addLabel(y, label, color);
      return this.add
        .text(x, top + y + 62, `${value}`, { fontFamily: TITLE_FONT, fontSize: 48, color })
        .setOrigin(0.5, 0);
    };

    addLabel(-14, 'Następny', COLORS.text);
    this.nextBlock = this.add.graphics({ x, y: top + 140 });
    this.scoreText = addNumber(290, 'Punkty', game.score, COLORS.text);
    this.recordText = addNumber(470, 'Rekord', record, COLORS.accent);
    this.levelText = addNumber(650, 'Poziom', levelOf(game), COLORS.text);
    this.add
      .image(x, top + ROWS * CELL + FRAME, 'mascot')
      .setDisplaySize(256, 320)
      .setOrigin(0.5, 1);
  }

  private drawGame(): void {
    const { game } = this.round;
    this.blocks.clear();
    // Pełne rzędy znikają pole po polu, od środka do brzegów.
    const cleared = game.fullRows.length ? Math.ceil((this.clearingFor / CLEAR_TIME) * (COLUMNS / 2)) : 0;
    game.board.forEach((row, y) =>
      row.forEach((kind, x) => {
        const fromMiddle = x < COLUMNS / 2 ? COLUMNS / 2 - 1 - x : x - COLUMNS / 2;
        if (kind && !(game.fullRows.includes(y) && fromMiddle < cleared)) drawBlock(this.blocks, x, y, kind);
      }),
    );

    if (game.piece) {
      const { kind } = game.piece;
      // Obrys w miejscu, w które klocek spadnie.
      this.blocks.fillStyle(COLORS.blocks[kind], 0.5);
      for (const { x, y } of cellsOf(landing(game).piece!)) if (y >= 0) drawOutline(this.blocks, x * CELL, y * CELL);
      for (const { x, y } of cellsOf(game.piece)) if (y >= 0) drawBlock(this.blocks, x, y, kind);
    }

    this.nextBlock.clear();
    const shape = shapeOf(game.next);
    const middle = (values: number[]) => (Math.min(...values) + Math.max(...values) + 1) / 2;
    const middleX = middle(shape.map(({ x }) => x));
    const middleY = middle(shape.map(({ y }) => y));
    for (const { x, y } of shape) drawBlock(this.nextBlock, x - middleX, y - middleY, game.next);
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
      .setOrigin(0.5);
  }

  private speech(): string {
    switch (this.round.phase) {
      case 'ready':
        return 'Ułóż pełne rzędy, a znikną.\nDotknij planszy, żeby zacząć';
      case 'playing':
        return 'Dotknij: obrót. Przesuń: ruch.\nMachnij w dół: zrzut';
      case 'paused':
        return 'Pauza.\nDotknij planszy, by grać dalej';
      case 'over':
        return this.round.newRecord ? 'Koniec gry. Nowy rekord!' : 'Koniec gry!';
    }
  }

  private footerY(): number {
    return this.scale.height - 110 - this.spare() * 0.1;
  }

  private addFooter(): void {
    const { width } = this.scale;
    const { phase } = this.round;
    const y = this.footerY();
    const menu = { y, label: 'Menu', onPress: () => this.scene.start('title') };
    if (phase === 'ready') {
      addButton(this, { ...menu, x: width / 2, width: 460 });
      return;
    }
    addButton(this, { ...menu, x: width / 2 - 290, width: 370 });
    addButton(this, {
      x: width / 2 + 195,
      y,
      width: 560,
      label: { playing: 'Pauza', paused: 'Graj dalej', over: 'Jeszcze raz' }[phase],
      highlighted: phase !== 'playing',
      onPress: () => this.pressMainButton(),
    });
  }
}

/** Klocek jak przycisk starego magnetofonu: ciemniejszy brzeg na dole i błysk w rogu. */
function drawBlock(graphics: Phaser.GameObjects.Graphics, column: number, row: number, kind: Kind): void {
  const x = column * CELL;
  const y = row * CELL;
  graphics
    .fillStyle(COLORS.blocks[kind])
    .fillRect(x + 2, y + 2, CELL - 4, CELL - 4)
    .fillStyle(0x000000, 0.35)
    .fillRect(x + 2, y + CELL - 2 - PIXEL, CELL - 4, PIXEL)
    .fillRect(x + CELL - 2 - PIXEL, y + 2, PIXEL, CELL - 4 - PIXEL)
    .fillStyle(0xffffff, 0.55)
    .fillRect(x + 2 + PIXEL, y + 2 + PIXEL, 2 * PIXEL, PIXEL)
    .fillRect(x + 2 + PIXEL, y + 2 + 2 * PIXEL, PIXEL, PIXEL);
}

function drawOutline(graphics: Phaser.GameObjects.Graphics, x: number, y: number): void {
  const side = CELL - 8;
  graphics
    .fillRect(x + 4, y + 4, side, 4)
    .fillRect(x + 4, y + CELL - 8, side, 4)
    .fillRect(x + 4, y + 8, 4, side - 8)
    .fillRect(x + CELL - 8, y + 8, 4, side - 8);
}

function newRound(): Round {
  return { game: newGame(), phase: 'ready', record: loadRecord('blocks'), newRecord: false };
}
