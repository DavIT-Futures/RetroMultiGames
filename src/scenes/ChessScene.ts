import * as Phaser from 'phaser';
import { addBoard, addNightSky } from '../boards';
import { pieceTexture } from '../chess/art';
import { BISHOP, endingOf, fromOf, KING, KNIGHT, newGame, PAWN, play, promotionOf, QUEEN, replay, ROOK, rookMove, SIZE, toOf, type Ending, type Game, type Move, type Position, type Side } from '../chess/rules';
import { loadGame, saveGame } from '../chess/saved';
import { stopThinking, think } from '../chess/thinker';
import { COMMON, GAME_NAMES, t } from '../language';
import { levelName, type Level } from '../levels';
import { addLabel, addPlate, addTitle, TEXT_COLORS } from '../race/ui';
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

const TRACE = 0xffd84c;
const CHECK = 0xe8203c;
const MARK = 0x0a6c64;

interface Round {
  level: Level;
  player: Side;
  game: Game;
  /** Gracz się poddał. */
  isGivenUp?: boolean;
  /** Gracz dotknął poddania i gra pyta, czy na pewno. */
  isAsking?: boolean;
}

/** Szachy przeciwko joystickowi. Gracz ma swoje bierki zawsze na dole, a kolor zmienia się co partię. */
export class ChessScene extends Phaser.Scene {
  private round!: Round;
  private position!: Position;
  private ending: Ending | null = null;
  /** Panel obok planszy w poziomym oknie. W pionie null. */
  private side: SidePanel | null = null;
  private pieces = new Map<number, Phaser.GameObjects.Image>();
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
    this.round = 'game' in data ? data : { level: data.level, player: 1, game: newGame(), ...loadGame(data.level) };
    this.pieces = new Map();
    this.chosen = null;
    this.isDragged = false;
    this.isBusy = false;
    this.promoting = null;
  }

  create(): void {
    this.side = besideBoard(this, { width: BOARD, height: BOARD });
    const { game, level, player, isGivenUp } = this.round;
    this.position = replay(game).position;
    this.ending = endingOf(game);
    const isPlayerTurn = this.position.turn === player;
    this.moves = this.isOver() || !isPlayerTurn ? [] : this.position.legalMoves();
    addNightSky(this);
    this.addHeader();
    addLevelScore(this, this.side, 304 + this.spare() * 0.25, loadScore('chess', level));
    this.addBoard();
    const tall = { x: -330, textX: -190, y: 1583 + this.spare() * 0.65, width: 160, size: 72 };
    addSpeech(this, this.side, tall, this.speech(), this.isOver());
    this.addFooter();
    onResize(this, () => this.scene.restart(this.round));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, stopThinking);

    if (isGivenUp || this.ending) return;
    if (isPlayerTurn) this.addControls();
    else this.letComputerPlay();
  }

  private letComputerPlay(): void {
    const since = this.time.now;
    think(this.round.game, this.round.level, (move) => {
      this.time.delayedCall(Math.max(0, THINKING_MS - (this.time.now - since)), () => this.finish(move));
    });
  }

  private isOver(): boolean {
    return this.ending !== null || !!this.round.isGivenUp;
  }

  /** Dodatkowe miejsce na ekranach wyższych niż 1920. */
  private spare(): number {
    return this.scale.height - 1920;
  }

  private addHeader(): void {
    const { side } = this;
    const x = side?.x ?? this.scale.width / 2;
    const y = 90 + this.spare() * 0.2;
    addTitle(this, x, side ? side.y + PANEL.title : y + 40, t(GAME_NAMES.chess), 116);
    addCaption(this, x, side ? side.y + PANEL.level : y + 136, `${t(COMMON.level)}: ${levelName(this.round.level)}`, 56, TEXT_COLORS.accent);
  }

  private corner(): { left: number; top: number } {
    if (this.side) return this.side;
    return { left: Math.round((this.scale.width - BOARD) / 2), top: Math.round(425 + this.spare() * 0.45) };
  }

  private addBoard(): void {
    const { left: x, top: y } = this.corner();
    const { position, round } = this;
    addBoard(this, { x, y, width: BOARD, height: BOARD, columns: SIZE, rows: SIZE, lines: 0.03, checks: -0.45, light: 0.76, fade: 0.1, look: 'chess' });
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
  }

  /** Litery kolumn i numery rzędów w rogach skrajnych pól. */
  private addCoordinates(): void {
    const { left, top } = this.corner();
    for (let i = 0; i < SIZE; i++) {
      const line = this.round.player === 1 ? i : SIZE - 1 - i;
      const color = (isLight: boolean) => (isLight ? '#3c5490' : '#d4e0fa');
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
    if (chosen === null) return;
    const [left, top] = this.cornerOf(chosen);
    marks.fillStyle(MARK, 0.45).fillRect(left, top, CELL, CELL).lineStyle(6, MARK).strokeRect(left + 3, top + 3, CELL - 6, CELL - 6);
    for (const move of this.moves) {
      if (fromOf(move) !== chosen) continue;
      const [x, y] = this.cornerOf(toOf(move)).map((corner) => corner + CELL / 2) as [number, number];
      if (this.pieces.has(toOf(move))) marks.lineStyle(9, MARK, 0.9).strokeCircle(x, y, CELL / 2 - 7);
      else marks.fillStyle(MARK, 0.9).fillCircle(x, y, 20);
    }
  }

  /** Bierkę można przeciągnąć palcem albo dotknąć, a potem dotknąć pola. */
  private addControls(): void {
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.isBusy) return;
      if (this.promoting) return this.pickPromotion(pointer.worldX, pointer.worldY);
      const cell = this.cellAt(pointer.worldX, pointer.worldY);
      if (cell === null) return;
      if (this.canGo(cell)) return this.go(cell, false);
      this.chosen = this.position.cells[cell]! * this.round.player > 0 ? cell : null;
      this.isDragged = this.chosen !== null;
      this.drawMarks();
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
      this.pieces.get(this.chosen!)!.setPosition(...this.middleOf(this.chosen!)).setDepth(0);
    };
    this.input.on('pointerup', drop);
    this.input.on('pointerupoutside', drop);
  }

  private movesTo(cell: number): Move[] {
    return this.moves.filter((move) => fromOf(move) === this.chosen && toOf(move) === cell);
  }

  private canGo(cell: number): boolean {
    return this.movesTo(cell).length > 0;
  }

  private go(cell: number, isDropped: boolean): void {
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
    if (move !== undefined) this.save(move);
    this.scene.restart(this.round);
  }

  /** Zapisuje ruch, a po ostatnim także wynik. */
  private save(move: Move): void {
    const { level, player } = this.round;
    const game = play(this.round.game, move);
    this.round = { level, player, game };
    const ending = endingOf(game);
    saveGame(level, ending ? null : { player, moves: game.moves });
    if (ending) addResult('chess', level, ending !== 'mate' ? 'draws' : this.position.turn === player ? 'wins' : 'losses');
  }

  /** Kończy ruch: zapisuje go od razu, a ekran z nowym stanem partii rysuje, gdy bierka dojdzie na miejsce. */
  private finish(move: Move, isDropped = false): void {
    this.isBusy = true;
    this.marks.clear();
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
      this.time.delayedCall(STEP_MS * 2, () => this.scene.restart(this.round));
      this.tweens.add({ targets: piece, x, y, duration: Math.min(duration, STEP_MS * 2), ease: 'Sine.easeInOut' });
      return;
    }
    this.tweens.add({ targets: piece, x, y, duration, ease: 'Sine.easeInOut', onComplete: () => this.scene.restart(this.round) });
  }

  /** Joystick komentuje partię. */
  private speech(): string {
    const { ending, position } = this;
    const { game, player, isGivenUp, isAsking } = this.round;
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
    const { level, player, isAsking } = this.round;
    const levels = { label: t(COMMON.levels), onPress: () => this.scene.start('chessLevel') };
    // Białymi grają na zmianę.
    const again = { label: t(COMMON.playAgain), highlighted: true, onPress: () => this.scene.restart({ level, player: player === 1 ? -1 : 1, game: newGame() } satisfies Round) };
    const giveUp = {
      label: isAsking ? t({ en: 'Yes, resign', pl: 'Tak, poddaję się' }) : t({ en: 'Resign', pl: 'Poddaj się' }),
      onPress: () => this.giveUp(),
    };
    addFooter(this, this.side, this.scale.height - 130, levels, this.isOver() ? again : giveUp);
  }

  /** Pierwsze dotknięcie tylko pyta, a drugie kończy partię. Następny ruch odwołuje pytanie. */
  private giveUp(): void {
    if (this.isBusy || this.promoting || !this.moves.length) return;
    const { level, player, game, isAsking } = this.round;
    if (isAsking) {
      addResult('chess', level, 'losses');
      saveGame(level, null);
    }
    this.scene.restart({ level, player, game, ...(isAsking ? { isGivenUp: true } : { isAsking: true }) } satisfies Round);
  }
}
