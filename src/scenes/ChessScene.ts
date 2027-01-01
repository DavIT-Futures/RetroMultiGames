import * as Phaser from 'phaser';
import { addBoard, addNightSky } from '../boards';
import { pieceTexture } from '../chess/art';
import { isTicking, loadTempo, newClock, showTime, tempoName, timeOf, withTime, type Clock } from '../chess/clock';
import { MAX_TIME_MS } from '../chess/computer';
import { BISHOP, canMate, endingOf, fromOf, KING, KNIGHT, newGame, PAWN, plannedTargets, play, promotionOf, QUEEN, replay, ROOK, rookMove, SIZE, toOf, type Ending, type Game, type Move, type Position, type Side } from '../chess/rules';
import { loadGame, saveGame } from '../chess/saved';
import { stopThinking, think } from '../chess/thinker';
import { COMMON, GAME_NAMES, t } from '../language';
import { levelName, type Level } from '../levels';
import { addLabel, addPlate, addTitle, TEXT_COLORS, TITLE_FONT } from '../race/ui';
import { addResult, loadScore } from '../scores';
import { besideBoard, PANEL, type SidePanel } from '../sidePanel';
import { addCaption, addFooter, addLevelScore, addSpeech, onResize } from '../ui';

const CELL = 130;
const BOARD = SIZE * CELL;
const PIECE = 128;
/** Komputer odpowiada najwcześniej po takiej chwili, żeby było widać, co zagrał gracz. */
const THINKING_MS = 450;
/** Czas przesunięcia o jedno pole. */
const STEP_MS = 90;
/** Figury do wyboru po dojściu pionkiem do końca planszy. */
const PROMOTIONS = [QUEEN, ROOK, BISHOP, KNIGHT];
const CHOICE = 190;

const TRACE = 0xffe02c;
const CHECK = 0xe8203c;
const MARK = 0x10241a;
/** Pola ruchów zaplanowanych z góry. */
const PLAN = 0xe0442c;
/** Poniżej tylu milisekund zegar robi się czerwony. */
const HURRY_MS = 20_000;
/** Dłuższa przerwa między klatkami znaczy, że gra była w tle, więc nie liczy się do czasu. */
const LONGEST_FRAME_MS = 300;
/** Tyle czasu kosztuje ruch zaplanowany z góry. */
const PLANNED_MS = 100;

interface Round {
  level: Level;
  player: Side;
  game: Game;
  /** Null w grze bez zegara. */
  clock: Clock | null;
  /** Ruchy zaplanowane, zanim komputer zagrał. Wykonują się po kolei, każdy od razu po jego ruchu. */
  plans?: readonly Plan[];
  /** Wybrana bierka i to, czy idzie za palcem, żeby ruch komputera nie przerywał graczowi. */
  chosen?: number | null;
  isDragged?: boolean;
  /** Komu skończył się czas. */
  late?: Side;
  /** Gracz się poddał. */
  isGivenUp?: boolean;
  /** Gracz dotknął poddania i gra pyta, czy na pewno. */
  isAsking?: boolean;
}

interface Plan {
  from: number;
  to: number;
}

/** Szachy przeciwko joystickowi. Gracz ma swoje bierki zawsze na dole, a kolor zmienia się co partię. */
export class ChessScene extends Phaser.Scene {
  private round!: Round;
  private position!: Position;
  private ending: Ending | null = null;
  /** Panel obok planszy w poziomym oknie. W pionie null. */
  private side: SidePanel | null = null;
  private pieces = new Map<number, Phaser.GameObjects.Image>();
  /** Które pole planszy ma bierka widoczna na danym polu. Różnią się tylko po zaplanowanych ruchach. */
  private seats = new Map<number, number>();
  private clockTexts: { side: Side; text: Phaser.GameObjects.Text }[] = [];
  private lastTick = 0;
  private marks!: Phaser.GameObjects.Graphics;
  /** Dozwolone ruchy gracza. Puste, gdy rusza się komputer albo partia się skończyła. */
  private moves: Move[] = [];
  private chosen: number | null = null;
  /** Bierka idzie za palcem. */
  private isDragged = false;
  private isBusy = false;
  /** Ruchy pionka różniące się tylko figurą, gdy gracz ją wybiera. */
  private promoting: Move[] | null = null;

  constructor() {
    super('chess');
  }

  /** Sam poziom wraca do przerwanej partii albo zaczyna nową, a cała partia pozwala ją dokończyć po zmianie rozmiaru ekranu. */
  init(data: { level: Level } | Round): void {
    this.round = 'game' in data ? data : startRound(data.level);
    this.pieces = new Map();
    this.seats = new Map();
    this.clockTexts = [];
    this.chosen = this.round.chosen ?? null;
    this.isDragged = this.round.isDragged ?? false;
    this.isBusy = false;
    this.promoting = null;
  }

  create(): void {
    this.side = besideBoard(this, { width: BOARD, height: BOARD });
    const { game, level, player, clock } = this.round;
    this.position = replay(game).position;
    this.ending = endingOf(game);
    if (this.isOver()) this.round = { ...this.round, plans: [], chosen: null };
    const isPlayerTurn = this.position.turn === player;
    if (isPlayerTurn && !this.isOver() && this.playPlan()) return;
    this.moves = this.isOver() || !isPlayerTurn ? [] : this.position.legalMoves();
    addNightSky(this);
    this.addHeader();
    if (clock) this.addClocks(clock);
    else addLevelScore(this, this.side, 304 + this.spare() * 0.25, loadScore('chess', level));
    this.addBoard();
    const tall = { x: -330, textX: -190, y: 1583 + this.spare() * 0.65, width: 160, size: 72 };
    addSpeech(this, this.side, tall, this.speech(), this.isOver());
    this.addFooter();
    onResize(this, () => this.redraw());
    const keep = () => this.isOver() || saveGame(level, this.round, false);
    this.game.events.on(Phaser.Core.Events.HIDDEN, keep);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stopThinking();
      this.game.events.off(Phaser.Core.Events.HIDDEN, keep);
      // Zegar poszedł dalej od ostatniego ruchu, więc przy wyjściu trzeba go zapisać.
      if (this.round.clock) keep();
    });

    this.lastTick = performance.now();
    if (this.isOver()) return;
    this.restoreChoice();
    this.addControls();
    if (!isPlayerTurn) this.letComputerPlay();
  }

  override update(): void {
    const now = performance.now();
    const passed = Math.min(now - this.lastTick, LONGEST_FRAME_MS);
    this.lastTick = now;
    const { clock, game } = this.round;
    if (!clock || this.isOver() || this.isBusy || !isTicking(game.moves.length)) return;
    const { turn } = this.position;
    const left = timeOf(clock, turn) - passed;
    this.round = { ...this.round, clock: withTime(clock, turn, left) };
    if (left <= 0) this.runOutOfTime(turn);
    else this.showClocks();
  }

  private runOutOfTime(late: Side): void {
    const { level, player, game, clock } = this.round;
    const winner = late === 1 ? -1 : 1;
    addResult('chess', level, !canMate(this.position, winner) ? 'draws' : winner === player ? 'wins' : 'losses');
    this.round = { level, player, game, clock, late };
    saveGame(level, this.round, true);
    this.scene.restart(this.round);
  }

  /** Rysuje ekran od nowa, a wybrana bierka zostaje pod palcem. */
  private redraw(): void {
    this.scene.restart({ ...this.round, chosen: this.chosen, isDragged: this.isDragged } satisfies Round);
  }

  /** Przywraca bierkę wybraną przed ruchem komputera, o ile jej nie zbił. */
  private restoreChoice(): void {
    const { chosen } = this;
    const pointer = this.input.activePointer;
    if (chosen === null || !this.isOwn(chosen)) this.chosen = null;
    this.isDragged &&= this.chosen !== null && pointer.isDown;
    if (this.isDragged) this.imageAt(this.chosen!).setPosition(pointer.worldX, pointer.worldY).setDepth(1);
    this.drawMarks();
  }

  /** Wykonuje pierwszy zaplanowany ruch. Gdy jest już niedozwolony, przepadają wszystkie. */
  private playPlan(): boolean {
    const { plans = [], clock, game, player } = this.round;
    const [plan, ...rest] = plans;
    if (!plan) return false;
    // Pionek dochodzi do końca jako hetman, który jest pierwszy na liście promocji.
    const move = this.position.legalMoves().find((one) => fromOf(one) === plan.from && toOf(one) === plan.to);
    this.round = { ...this.round, plans: move === undefined ? [] : rest };
    if (move === undefined) return false;
    this.isBusy = true;
    if (clock && isTicking(game.moves.length)) this.round.clock = withTime(clock, player, Math.max(1, timeOf(clock, player) - PLANNED_MS));
    this.save(move);
    this.redraw();
    return true;
  }

  private letComputerPlay(): void {
    const since = this.time.now;
    const { clock, game, level } = this.round;
    let [limit, wait] = [MAX_TIME_MS, THINKING_MS];
    if (clock) {
      // Na zegarze komputer zastanawia się jak człowiek, raz krócej, raz dłużej, a gdy ma mało czasu, gra szybko.
      const share = timeOf(clock, this.position.turn) / 30 + clock.tempo.increment * 500;
      limit = Math.min(limit, share);
      wait = Math.min(Phaser.Math.Between(500, 1700), share);
    }
    think(game, level, limit, (move) => {
      this.time.delayedCall(Math.max(0, wait - (this.time.now - since)), () => this.finish(move));
    });
  }

  private isOver(): boolean {
    return this.ending !== null || !!this.round.isGivenUp || !!this.round.late;
  }

  /** Dodatkowe miejsce na ekranach wyższych niż 1920. */
  private spare(): number {
    return this.scale.height - 1920;
  }

  private addHeader(): void {
    const { side } = this;
    const { clock } = this.round;
    const x = side?.x ?? this.scale.width / 2;
    const y = 90 + this.spare() * 0.2;
    addTitle(this, x, side ? side.y + PANEL.title : y + 40, t(GAME_NAMES.chess), 116);
    addCaption(this, x, side ? side.y + PANEL.level : y + 136, `${t(COMMON.level)}: ${levelName(this.round.level)}${clock ? `, ${tempoName(clock.tempo)}` : ''}`, 56, TEXT_COLORS.accent);
  }

  /** Zegary gracza i komputera. Jaśniejszy jest ten, który teraz odlicza. */
  private addClocks(clock: Clock): void {
    const { side } = this;
    const { player } = this.round;
    const [x, y, step, width] = side ? [side.x, side.y + PANEL.counters + 30, 165, 316] : [this.scale.width / 2, 340 + this.spare() * 0.27, 266, 508];
    for (const owner of [player, player === 1 ? -1 : 1] as Side[]) {
      const at = x + (owner === player ? -step : step);
      const isRunning = !this.isOver() && this.position.turn === owner;
      const color = isRunning ? TEXT_COLORS.dark : TEXT_COLORS.plain;
      addPlate(this, at, y, width, 112, isRunning ? 'bright' : 'plain');
      const name = owner === player ? t({ en: 'You', pl: 'Ty' }) : t(side ? { en: 'CPU', pl: 'Komp.' } : { en: 'Computer', pl: 'Komputer' });
      addLabel(this, at - width / 2 + 24, y, name, side ? 42 : 48, color).setOrigin(0, 0.5);
      const text = addLabel(this, at + width / 2 - 24, y, showTime(timeOf(clock, owner)), side ? 54 : 70, color).setOrigin(1, 0.5).setFontFamily(TITLE_FONT);
      this.clockTexts.push({ side: owner, text });
    }
    this.showClocks();
  }

  private showClocks(): void {
    const { clock } = this.round;
    if (!clock) return;
    for (const { side, text } of this.clockTexts) {
      const time = timeOf(clock, side);
      text.setText(showTime(time));
      if (time < HURRY_MS) text.setColor(this.position.turn === side && !this.isOver() ? '#b00c20' : '#ff7a5c');
    }
  }

  private corner(): { left: number; top: number } {
    if (this.side) return this.side;
    return { left: Math.round((this.scale.width - BOARD) / 2), top: Math.round(425 + this.spare() * 0.45) };
  }

  private addBoard(): void {
    const { left: x, top: y } = this.corner();
    const { position, round } = this;
    addBoard(this, { x, y, width: BOARD, height: BOARD, columns: SIZE, rows: SIZE, lines: 0.02, checks: -0.62, light: 0.94, fade: 0.04, look: 'chess' });
    const traces = this.add.graphics({ x, y });
    const last = round.game.moves[round.game.moves.length - 1];
    if (last !== undefined) {
      traces.fillStyle(TRACE, 0.42);
      for (const cell of [fromOf(last), toOf(last)]) traces.fillRect(...this.cornerOf(cell), CELL, CELL);
    }
    if (position.isInCheck()) traces.fillStyle(CHECK, 0.62).fillRect(...this.cornerOf(position.kingOf(position.turn)), CELL, CELL);
    this.addCoordinates();
    this.marks = this.add.graphics({ x, y });
    position.cells.forEach((piece, cell) => {
      if (piece) this.pieces.set(cell, this.add.image(...this.middleOf(cell), pieceTexture(this, piece, PIECE)));
    });
    this.placePieces();
  }

  /** Ustawia bierki tak, jakby zaplanowane ruchy były już zrobione. */
  private placePieces(): void {
    this.seats = new Map([...this.pieces.keys()].map((cell) => [cell, cell]));
    const move = (from: number, to: number) => {
      const seat = this.seats.get(from);
      if (seat === undefined) return;
      this.seats.delete(from);
      this.seats.set(to, seat);
    };
    for (const { from, to } of this.round.plans ?? []) {
      const isCastling = this.kindAt(from) === KING && Math.abs(to - from) === 2;
      move(from, to);
      if (isCastling) move(...rookMove(to));
    }
    for (const image of this.pieces.values()) image.setVisible(false);
    for (const [cell, seat] of this.seats) this.pieces.get(seat)!.setVisible(true).setPosition(...this.middleOf(cell)).setDepth(0);
  }

  private imageAt(cell: number): Phaser.GameObjects.Image {
    return this.pieces.get(this.seats.get(cell)!)!;
  }

  /** Rodzaj własnej bierki widocznej na polu, a dla cudzej liczba ujemna. */
  private kindAt(cell: number): number {
    const seat = this.seats.get(cell);
    if (seat === undefined) return 0;
    const kind = this.position.cells[seat]! * this.round.player;
    const isLast = cell >> 3 === (this.round.player === 1 ? 0 : 7);
    return kind === PAWN && isLast ? QUEEN : kind;
  }

  private isOwn(cell: number): boolean {
    return this.kindAt(cell) > 0;
  }

  /** Teraz rusza się komputer, a gracz może zaplanować następne ruchy. */
  private isPlanning(): boolean {
    return this.position.turn !== this.round.player;
  }

  /** Pola, na które może iść wybrana bierka. */
  private targets(): number[] {
    const { chosen } = this;
    if (chosen === null) return [];
    if (this.isPlanning()) return plannedTargets(this.kindAt(chosen), chosen, this.round.player);
    return this.moves.filter((move) => fromOf(move) === chosen).map(toOf);
  }

  /** Litery kolumn i numery rzędów w rogach skrajnych pól. */
  private addCoordinates(): void {
    const { left, top } = this.corner();
    for (let i = 0; i < SIZE; i++) {
      const line = this.round.player === 1 ? i : SIZE - 1 - i;
      const color = (isLight: boolean) => (isLight ? '#4c7a4c' : '#f3efd9');
      addLabel(this, left + i * CELL + CELL - 7, top + BOARD - 3, 'abcdefgh'[line]!, 28, color(i % 2 === 1)).setOrigin(1, 1);
      addLabel(this, left + 8, top + i * CELL + 2, `${SIZE - line}`, 28, color(i % 2 === 0)).setOrigin(0, 0);
    }
  }

  /** Grając czarnymi, widzi się planszę z drugiej strony. */
  private turned(cell: number): number {
    return this.round.player === 1 ? cell : SIZE * SIZE - 1 - cell;
  }

  /** Lewy górny róg pola na planszy. */
  private cornerOf(cell: number): [x: number, y: number] {
    const place = this.turned(cell);
    return [(place % SIZE) * CELL, Math.floor(place / SIZE) * CELL];
  }

  /** Środek pola na ekranie. */
  private middleOf(cell: number): [x: number, y: number] {
    const { left, top } = this.corner();
    const [x, y] = this.cornerOf(cell);
    return [left + x + CELL / 2, top + y + CELL / 2];
  }

  private cellAt(x: number, y: number): number | null {
    const { left, top } = this.corner();
    const column = Math.floor((x - left) / CELL);
    const row = Math.floor((y - top) / CELL);
    return column < 0 || column >= SIZE || row < 0 || row >= SIZE ? null : this.turned(row * SIZE + column);
  }

  /** Pokazuje wybraną bierkę, kropki na polach, na które może stanąć, i obwódki wokół bierek do zbicia. */
  private drawMarks(): void {
    const { marks, chosen } = this;
    marks.clear();
    for (const { from, to } of this.round.plans ?? []) {
      for (const cell of [from, to]) marks.fillStyle(PLAN, 0.55).fillRect(...this.cornerOf(cell), CELL, CELL);
    }
    if (chosen === null) return;
    const [left, top] = this.cornerOf(chosen);
    marks.fillStyle(TRACE, 0.6).fillRect(left, top, CELL, CELL);
    for (const cell of new Set(this.targets())) {
      const [x, y] = this.cornerOf(cell).map((corner) => corner + CELL / 2) as [number, number];
      if (this.seats.has(cell)) marks.lineStyle(10, MARK, 0.42).strokeCircle(x, y, CELL / 2 - 7);
      else marks.fillStyle(MARK, 0.42).fillCircle(x, y, 21);
    }
  }

  /** Bierkę można przeciągnąć palcem albo dotknąć, a potem dotknąć pola. Działa to także w czasie ruchu komputera. */
  private addControls(): void {
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.isBusy && !this.isPlanning()) return;
      if (this.promoting) return this.pickPromotion(pointer.worldX, pointer.worldY);
      const cell = this.cellAt(pointer.worldX, pointer.worldY);
      if (cell === null) return;
      // Plan może kończyć się na własnej bierce, ale dotknięcie jej zwykle znaczy wybór, więc wtedy trzeba przeciągnąć.
      if (this.canGo(cell) && !this.isOwn(cell)) return this.go(cell, false);
      this.chosen = this.isOwn(cell) ? cell : null;
      if (this.chosen === null) this.forgetPlans();
      this.isDragged = this.chosen !== null;
      this.drawMarks();
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.isDragged || !pointer.isDown || pointer.getDistance() < CELL / 5) return;
      this.imageAt(this.chosen!).setPosition(pointer.worldX, pointer.worldY).setDepth(1);
    });
    const drop = (pointer: Phaser.Input.Pointer) => {
      if (!this.isDragged) return;
      this.isDragged = false;
      const cell = this.cellAt(pointer.worldX, pointer.worldY);
      if (cell !== null && this.canGo(cell)) return this.go(cell, true);
      this.imageAt(this.chosen!).setPosition(...this.middleOf(this.chosen!)).setDepth(0);
    };
    this.input.on('pointerup', drop);
    this.input.on('pointerupoutside', drop);
  }

  private forgetPlans(): void {
    if (!this.round.plans?.length) return;
    this.round = { ...this.round, plans: [] };
    this.placePieces();
  }

  private movesTo(cell: number): Move[] {
    return this.moves.filter((move) => fromOf(move) === this.chosen && toOf(move) === cell);
  }

  private canGo(cell: number): boolean {
    return this.targets().includes(cell);
  }

  private go(cell: number, isDropped: boolean): void {
    if (this.isPlanning()) {
      this.round = { ...this.round, plans: [...(this.round.plans ?? []), { from: this.chosen!, to: cell }] };
      this.chosen = null;
      this.placePieces();
      this.drawMarks();
      return;
    }
    const moves = this.movesTo(cell);
    if (moves.length === 1) return this.finish(moves[0]!, isDropped);
    this.promoting = moves;
    this.marks.clear();
    this.pieces.get(this.chosen!)!.setPosition(...this.middleOf(cell));
    this.pieces.get(cell)?.setVisible(false);
    const { left, top } = this.corner();
    const [x, y] = [left + BOARD / 2, top + BOARD / 2];
    this.add.rectangle(x, y, BOARD, BOARD, 0x080618, 0.55).setDepth(2);
    addPlate(this, x, y, PROMOTIONS.length * CHOICE + 50, 330, 'plain').setDepth(2);
    addCaption(this, x, y - 105, t({ en: 'Choose a piece', pl: 'Wybierz figurę' }), 60).setDepth(3);
    PROMOTIONS.forEach((kind, i) => {
      const at = x + (i - (PROMOTIONS.length - 1) / 2) * CHOICE;
      addPlate(this, at, y + 45, CHOICE - 16, CHOICE - 10, 'bright').setDepth(3);
      this.add.image(at, y + 45, pieceTexture(this, kind * this.round.player, 168)).setDepth(4);
    });
  }

  /** Dotknięcie obok okienka cofa ruch pionkiem. */
  private pickPromotion(x: number, y: number): void {
    const { left, top } = this.corner();
    const i = Math.floor((x - left - BOARD / 2) / CHOICE + PROMOTIONS.length / 2);
    const isInside = Math.abs(y - top - BOARD / 2) < 165 && i >= 0 && i < PROMOTIONS.length;
    const move = isInside ? this.promoting!.find((one) => promotionOf(one) === PROMOTIONS[i]) : undefined;
    this.chosen = null;
    if (move !== undefined) this.save(move);
    this.redraw();
  }

  /** Zapisuje ruch, a po ostatnim także wynik. */
  private save(move: Move): void {
    const { level, player, plans } = this.round;
    let { clock } = this.round;
    const { turn } = this.position;
    if (clock && isTicking(this.round.game.moves.length)) clock = withTime(clock, turn, timeOf(clock, turn) + clock.tempo.increment * 1000);
    const game = play(this.round.game, move);
    this.round = { level, player, game, clock, plans };
    const ending = endingOf(game);
    this.ending = ending;
    saveGame(level, this.round, ending !== null);
    if (ending) addResult('chess', level, ending !== 'mate' ? 'draws' : this.position.turn === player ? 'wins' : 'losses');
  }

  /** Kończy ruch: zapisuje go od razu, a ekran z nowym stanem partii rysuje, gdy bierka dojdzie na miejsce. */
  private finish(move: Move, isDropped = false): void {
    this.isBusy = true;
    if (!this.isPlanning()) {
      this.marks.clear();
      this.chosen = null;
    }
    const [from, to] = [fromOf(move), toOf(move)];
    const { cells, passing, turn } = this.position;
    const kind = cells[from]! * turn;
    this.save(move);

    const victim = this.pieces.get(kind === PAWN && to === passing ? to + turn * SIZE : to);
    const piece = this.pieces.get(from)!.setDepth(1);
    const [x, y] = this.middleOf(to);
    const fields = Math.max(Math.abs(piece.x - x), Math.abs(piece.y - y)) / CELL;
    const duration = isDropped ? 60 : STEP_MS * Phaser.Math.Clamp(fields, 2, 4.5);
    if (victim) this.tweens.add({ targets: victim, alpha: 0, delay: duration * 0.6, duration: duration * 0.4 });
    if (kind === KING && Math.abs(to - from) === 2) {
      const [rookFrom, rookTo] = rookMove(to);
      const [rookX] = this.middleOf(rookTo);
      this.tweens.add({ targets: this.pieces.get(rookFrom)!, x: rookX, duration: STEP_MS * 2, ease: 'Sine.easeInOut' });
      this.time.delayedCall(STEP_MS * 2, () => this.redraw());
      this.tweens.add({ targets: piece, x, y, duration: Math.min(duration, STEP_MS * 2), ease: 'Sine.easeInOut' });
      return;
    }
    this.tweens.add({ targets: piece, x, y, duration, ease: 'Sine.easeInOut', onComplete: () => this.redraw() });
  }

  /** Joystick komentuje partię. */
  private speech(): string {
    const { ending, position } = this;
    const { game, player, late, isGivenUp, isAsking } = this.round;
    if (late) {
      const isDraw = !canMate(position, late === 1 ? -1 : 1);
      const result = isDraw ? COMMON.draw : late === player ? COMMON.computerWins : COMMON.youWin;
      return `${t({ en: "Time's up!", pl: 'Koniec czasu!' })}\n${t(result)}`;
    }
    if (isGivenUp) return t(COMMON.computerWins);
    if (ending === 'mate') return `${t({ en: 'Checkmate!', pl: 'Szach-mat!' })}\n${t(position.turn === player ? COMMON.computerWins : COMMON.youWin)}`;
    if (ending === 'stalemate') return t({ en: "Stalemate.\nIt's a draw!", pl: 'Pat, czyli\nremis!' });
    if (ending === 'repeated') return t({ en: 'Draw: same position\nthree times', pl: 'Remis: trzy razy\nta sama pozycja' });
    if (ending === 'quiet') return t({ en: 'Draw: 50 moves\nwithout a capture', pl: 'Remis: 50 ruchów\nbez bicia' });
    if (ending === 'dead') return t({ en: 'Draw: nobody\ncan win now', pl: 'Remis: nikt już\nnie da mata' });
    if (position.turn !== player) return t(COMMON.thinking);
    if (isAsking) return t({ en: 'Do you really\nwant to resign?', pl: 'Na pewno chcesz\nsię poddać?' });
    if (position.isInCheck()) return t({ en: 'Check!\nSave your king', pl: 'Szach!\nRatuj króla' });
    if (game.moves.length < 2) return player === 1 ? t({ en: 'You start.\nYou play white', pl: 'Zaczynasz.\nGrasz białymi' }) : t({ en: 'Your turn.\nYou play black', pl: 'Twój ruch.\nGrasz czarnymi' });
    return t(COMMON.yourTurn);
  }

  private addFooter(): void {
    const { level, player, clock, isAsking } = this.round;
    const levels = { label: t(COMMON.levels), onPress: () => this.scene.start('chessLevel') };
    // Białymi grają na zmianę.
    const again = { label: t(COMMON.playAgain), highlighted: true, onPress: () => this.scene.restart({ level, player: player === 1 ? -1 : 1, game: newGame(), clock: clock && newClock(clock.tempo) } satisfies Round) };
    const giveUp = {
      label: isAsking ? t({ en: 'Yes, resign', pl: 'Tak, poddaję się' }) : t({ en: 'Resign', pl: 'Poddaj się' }),
      onPress: () => this.giveUp(),
    };
    addFooter(this, this.side, this.scale.height - 130, levels, this.isOver() ? again : giveUp);
  }

  /** Pierwsze dotknięcie tylko pyta, a drugie kończy partię. Następny ruch odwołuje pytanie. */
  private giveUp(): void {
    if (this.isBusy || this.promoting || !this.moves.length) return;
    const { level, player, game, clock, isAsking } = this.round;
    if (isAsking) {
      addResult('chess', level, 'losses');
      saveGame(level, this.round, true);
    }
    this.round = { level, player, game, clock, ...(isAsking ? { isGivenUp: true } : { isAsking: true }) };
    this.scene.restart(this.round);
  }
}

/** Przerwana partia na tym poziomie i z tym zegarem albo nowa. */
function startRound(level: Level): Round {
  const tempo = loadTempo();
  return { level, player: 1, game: newGame(), clock: tempo && newClock(tempo), ...loadGame(level, tempo) };
}
