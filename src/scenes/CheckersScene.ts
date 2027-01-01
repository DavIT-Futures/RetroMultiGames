import * as Phaser from 'phaser';
import { addBoard, addNightSky } from '../boards';
import { pieceTexture } from '../checkers/art';
import { chooseMove } from '../checkers/computer';
import { endOf, hasSameResult, legalMoves, newGame, opponentOf, play, resultOf, SIZE, type Game, type Move, type Side } from '../checkers/rules';
import { COMMON, GAME_NAMES, t } from '../language';
import { levelName, type Level } from '../levels';
import { addTitle, TEXT_COLORS } from '../race/ui';
import { addResult, loadScore } from '../scores';
import { besideBoard, PANEL, type SidePanel } from '../sidePanel';
import { COLORS } from '../theme';
import { addCaption, addFooter, addLevelScore, addSpeech, onResize } from '../ui';

const PLAYER: Side = 1;
const COMPUTER: Side = -1;
const CELL = 130;
const BOARD = SIZE * CELL;
const PIECE = 128;
/** Chwila na obejrzenie planszy, zanim komputer zacznie liczyć. */
const THINKING_MS = 300;
/** Czas przesunięcia o jedno pole po skosie. */
const STEP_MS = 120;

interface Round {
  level: Level;
  starter: Side;
  game: Game;
  /** Ostatni ruch, żeby było widać, skąd i dokąd zagrał komputer. */
  last: Move | null;
}

/** Warcaby klasyczne przeciwko joystickowi. */
export class CheckersScene extends Phaser.Scene {
  private round!: Round;
  /** Panel obok planszy w poziomym oknie. W pionie null. */
  private side: SidePanel | null = null;
  private pieces = new Map<number, Phaser.GameObjects.Image>();
  private marks!: Phaser.GameObjects.Graphics;
  /** Ruchy, które gracz może jeszcze wybrać. Po dotknięciu bierki zostają tylko jej ruchy. */
  private moves: Move[] = [];
  private chosen: number | null = null;
  /** Ile pól bicia gracz już wskazał, gdy bicie można poprowadzić na kilka sposobów. */
  private steps = 0;
  /** Bierka idzie za palcem. */
  private isDragged = false;
  private isBusy = false;

  constructor() {
    super('checkers');
  }

  /** Sam poziom zaczyna nową grę, a cała partia pozwala ją dokończyć po zmianie rozmiaru ekranu. */
  init(data: { level: Level } | Round): void {
    this.round = 'game' in data ? data : newRound(data.level, PLAYER);
    this.pieces = new Map();
    this.chosen = null;
    this.steps = 0;
    this.isDragged = false;
    this.isBusy = false;
  }

  create(): void {
    this.side = besideBoard(this, { width: BOARD, height: BOARD });
    const { game, level } = this.round;
    this.moves = resultOf(game) === null ? legalMoves(game.board, game.turn) : [];
    addNightSky(this);
    this.addHeader();
    addLevelScore(this, this.side, 304 + this.spare() * 0.25, loadScore('checkers', level));
    this.addBoard();
    this.addSpeech();
    this.addFooter();
    onResize(this, () => this.scene.restart(this.round));

    if (!this.moves.length) return;
    if (game.turn === PLAYER) this.addControls();
    else this.time.delayedCall(THINKING_MS, () => this.finish(chooseMove(game, level)));
  }

  /** Dodatkowe miejsce na ekranach wyższych niż 1920. */
  private spare(): number {
    return this.scale.height - 1920;
  }

  private addHeader(): void {
    const { side } = this;
    const x = side?.x ?? this.scale.width / 2;
    const y = 90 + this.spare() * 0.2;
    addTitle(this, x, side ? side.y + PANEL.title : y + 40, t(GAME_NAMES.checkers), 116);
    addCaption(this, x, side ? side.y + PANEL.level : y + 136, `${t(COMMON.level)}: ${levelName(this.round.level)}`, 56, TEXT_COLORS.accent);
  }

  private corner(): { left: number; top: number } {
    if (this.side) return this.side;
    return { left: Math.round((this.scale.width - BOARD) / 2), top: Math.round(425 + this.spare() * 0.45) };
  }

  private addBoard(): void {
    const { left: x, top: y } = this.corner();
    addBoard(this, { x, y, width: BOARD, height: BOARD, columns: SIZE, rows: SIZE, lines: 0.05, checks: -0.44, light: 0.68 });
    const { game, last } = this.round;
    if (last) {
      const trace = this.add.graphics({ x, y }).fillStyle(COLORS.computerMark, 0.32);
      for (const cell of [last.from, endOf(last)]) trace.fillRect(...cornerOf(cell), CELL, CELL);
    }
    this.marks = this.add.graphics({ x, y });
    game.board.forEach((piece, cell) => {
      if (piece) this.pieces.set(cell, this.add.image(...this.middleOf(cell), pieceTexture(this, piece, PIECE)));
    });
    this.drawMarks();
  }

  /** Środek pola na ekranie. */
  private middleOf(cell: number): [x: number, y: number] {
    const { left, top } = this.corner();
    const [x, y] = cornerOf(cell);
    return [left + x + CELL / 2, top + y + CELL / 2];
  }

  private cellAt(x: number, y: number): number | null {
    const { left, top } = this.corner();
    const column = Math.floor((x - left) / CELL);
    const row = Math.floor((y - top) / CELL);
    return column < 0 || column >= SIZE || row < 0 || row >= SIZE ? null : row * SIZE + column;
  }

  /** Pokazuje wybraną bierkę i pola, na które może stanąć. Gdy trzeba bić, zaznacza bierki, które mogą to zrobić. */
  private drawMarks(): void {
    const { marks, moves, chosen, steps } = this;
    marks.clear();
    if (this.round.game.turn !== PLAYER) return;
    if (chosen === null) {
      if (!moves[0]?.captured.length) return;
      for (const from of new Set(moves.map((move) => move.from))) this.frame(from);
      return;
    }
    this.frame(steps ? moves[0]!.path[steps - 1]! : chosen);
    const ends = new Set(moves.map(endOf));
    for (const cell of new Set(moves.flatMap(({ path }) => path.slice(steps)))) {
      if (!this.canGo(cell)) continue;
      const [x, y] = cornerOf(cell);
      // Koniec bicia jest większą kropką niż pola po drodze.
      marks.fillStyle(COLORS.buttonBorder, ends.has(cell) ? 0.95 : 0.6).fillCircle(x + CELL / 2, y + CELL / 2, ends.has(cell) ? 24 : 15);
    }
  }

  private frame(cell: number): void {
    const [x, y] = cornerOf(cell);
    this.marks.fillStyle(COLORS.buttonBorder, 0.3).fillRect(x, y, CELL, CELL).lineStyle(6, COLORS.buttonBorder).strokeRect(x + 3, y + 3, CELL - 6, CELL - 6);
  }

  /** Bierkę można przeciągnąć palcem albo dotknąć, a potem dotknąć pola. */
  private addControls(): void {
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      const cell = this.cellAt(pointer.worldX, pointer.worldY);
      if (this.isBusy || cell === null) return;
      if (this.chosen !== null && this.canGo(cell)) return this.go(cell, false);
      if (this.steps) {
        // Rozpoczęte bicie można ciągnąć dalej tą samą bierką.
        this.isDragged = cell === this.moves[0]!.path[this.steps - 1];
        return;
      }
      this.choose(cell);
      this.isDragged = this.chosen !== null;
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.isDragged || !pointer.isDown || pointer.getDistance() < CELL / 5) return;
      this.pieces.get(this.chosen!)!.setPosition(pointer.worldX, pointer.worldY).setDepth(1);
    });
    const drop = (pointer: Phaser.Input.Pointer) => {
      if (!this.isDragged) return;
      this.isDragged = false;
      const cell = this.cellAt(pointer.worldX, pointer.worldY);
      if (cell !== null && this.canGo(cell)) return this.go(cell, true);
      const home = this.steps ? this.moves[0]!.path[this.steps - 1]! : this.chosen!;
      this.pieces.get(this.chosen!)!.setPosition(...this.middleOf(home)).setDepth(0);
    };
    this.input.on('pointerup', drop);
    this.input.on('pointerupoutside', drop);
  }

  private choose(cell: number): void {
    const { board, turn } = this.round.game;
    const all = legalMoves(board, turn);
    const own = all.filter(({ from }) => from === cell);
    this.chosen = own.length ? cell : null;
    this.moves = own.length ? own : all;
    this.drawMarks();
  }

  private canGo(cell: number): boolean {
    return this.moves.some(({ path }) => path[this.steps] === cell) || this.endingAt(cell) !== null;
  }

  /** Ruch, który kończy się na tym polu, o ile wiadomo, które bierki wtedy znikną. */
  private endingAt(cell: number): Move | null {
    const moves = this.moves.filter((move) => endOf(move) === cell);
    return moves.length && moves.every((move) => hasSameResult(move, moves[0]!)) ? moves[0]! : null;
  }

  /**
   * Dotknięcie końca bicia wykonuje je od razu, o ile wiadomo, które bierki znikną.
   * W przeciwnym razie bierka idzie o jedno pole, aż zostanie jedna możliwość.
   */
  private go(cell: number, isDropped: boolean): void {
    const ending = this.endingAt(cell);
    if (ending) return this.finish(ending, isDropped);
    const going = this.moves.filter(({ path }) => path[this.steps] === cell);
    if (going.every((move) => hasSameResult(move, going[0]!))) return this.finish(going[0]!, isDropped);
    this.moves = going;
    this.isBusy = true;
    this.walk(going[0]!, this.steps, this.steps + 1, isDropped, () => {
      this.steps++;
      this.isBusy = false;
      this.drawMarks();
    });
  }

  /** Kończy ruch: zapisuje go od razu, a ekran z nowym stanem partii rysuje, gdy bierka dojdzie na miejsce. */
  private finish(move: Move, isDropped = false): void {
    const { game, level } = this.round;
    this.isBusy = true;
    this.chosen = move.from;
    this.marks.clear();
    this.round = { ...this.round, game: play(game, move), last: move };
    const result = resultOf(this.round.game);
    if (result !== null) addResult('checkers', level, result === 'draw' ? 'draws' : result === PLAYER ? 'wins' : 'losses');
    this.walk(move, this.steps, move.path.length, isDropped, () => this.scene.restart(this.round));
  }

  /** Przesuwa bierkę po kolejnych polach. Zbite bierki bledną, a znikają na końcu ruchu. */
  private walk(move: Move, from: number, to: number, isDropped: boolean, onEnd: () => void): void {
    const piece = this.pieces.get(move.from)!.setDepth(1);
    const next = (step: number): void => {
      if (step === to) return onEnd();
      const [x, y] = this.middleOf(move.path[step]!);
      const fields = Math.max(Math.abs(piece.x - x), Math.abs(piece.y - y)) / CELL;
      // Upuszczona bierka jest już na miejscu, chyba że przed nią jeszcze kawałek drogi.
      const duration = isDropped && fields < 0.8 ? 60 : STEP_MS * Math.max(1.4, Math.min(4, fields));
      this.tweens.add({
        targets: piece,
        x,
        y,
        duration,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          const victim = move.captured[step];
          if (victim !== undefined) this.tweens.add({ targets: this.pieces.get(victim)!, alpha: 0.25, scale: 0.8, duration: 90 });
          this.time.delayedCall(victim === undefined ? 0 : 110, () => next(step + 1));
        },
      });
    };
    next(from);
  }

  /** Joystick komentuje partię. */
  private addSpeech(): void {
    const tall = { x: -330, textX: -190, y: 1583 + this.spare() * 0.65, width: 160, size: 76 };
    addSpeech(this, this.side, tall, this.speech(), !this.moves.length);
  }

  private speech(): string {
    const { game, last } = this.round;
    const result = resultOf(game);
    if (result === 'draw') return t(COMMON.draw);
    if (result !== null) return t(result === PLAYER ? COMMON.youWin : COMMON.computerWins);
    if (game.turn === COMPUTER) return t(COMMON.thinking);
    const most = this.moves[0]!.captured.length;
    if (most > 1) return t({ en: `You must take\n${most} pieces!`, pl: `Musisz zbić\n${most} ${most < 5 ? 'bierki' : 'bierek'}!` });
    if (most) return t({ en: 'You must\ncapture!', pl: 'Musisz bić!' });
    return last ? t(COMMON.yourTurn) : t({ en: 'You start.\nMove a red piece', pl: 'Zaczynasz.\nRusz czerwonym' });
  }

  private addFooter(): void {
    const levels = { label: t(COMMON.levels), onPress: () => this.scene.start('checkersLevel') };
    // Zaczynają na zmianę.
    const again = { label: t(COMMON.playAgain), highlighted: true, onPress: () => this.scene.restart(newRound(this.round.level, opponentOf(this.round.starter))) };
    addFooter(this, this.side, this.scale.height - 130, levels, this.moves.length ? undefined : again);
  }
}

/** Lewy górny róg pola na planszy. */
function cornerOf(cell: number): [x: number, y: number] {
  return [(cell % SIZE) * CELL, Math.floor(cell / SIZE) * CELL];
}

function newRound(level: Level, starter: Side): Round {
  return { level, starter, game: newGame(starter), last: null };
}
