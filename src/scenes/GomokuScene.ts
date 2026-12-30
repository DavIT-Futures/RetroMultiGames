import * as Phaser from 'phaser';
import { addBoard, addNightSky } from '../boards';
import { chooseMove } from '../gomoku/computer';
import { emptyBoard, SIZE, winningCells } from '../gomoku/rules';
import { addSmoothJoystick } from '../joystick';
import { COMMON, GAME_NAMES, t } from '../language';
import { levelName, type Level } from '../levels';
import { addMark } from '../marks';
import { addButton, addTitle, TEXT_COLORS } from '../race/ui';
import { addResult, loadScore } from '../scores';
import { COLORS } from '../theme';
import { freeCells, opponentOf, placeMark, type Board, type Mark } from '../ticTacToe/rules';
import { addCaption, addLevelScore, onResize } from '../ui';

const PLAYER: Mark = 'X';
const COMPUTER: Mark = 'O';
const CELL = 80;
const BOARD = SIZE * CELL;
const MARK_SIDE = 62;
/** Chwila na narysowanie znaku gracza, zanim komputer zacznie liczyć. */
const THINKING_MS = 350;

interface Round {
  level: Level;
  starter: Mark;
  turn: Mark;
  board: Board;
  /** Pole ostatniego ruchu, żeby na dużej planszy było widać, gdzie zagrał komputer. */
  last: number | null;
}

/** Gomoku, czyli kółko i krzyżyk do pięciu w rzędzie, przeciwko joystickowi. */
export class GomokuScene extends Phaser.Scene {
  private round!: Round;
  /** Pole pod palcem. Znak staje na nim dopiero po oderwaniu palca. */
  private aimed: number | null = null;
  private aim!: Phaser.GameObjects.Graphics;
  private aimMark!: Phaser.GameObjects.Image;

  constructor() {
    super('gomoku');
  }

  /** Sam poziom zaczyna nową grę, a cała partia pozwala ją dokończyć po zmianie rozmiaru ekranu. */
  init(data: { level: Level } | Round): void {
    this.round = 'board' in data ? data : newRound(data.level, PLAYER);
    this.aimed = null;
  }

  create(): void {
    addNightSky(this);
    this.addHeader();
    addLevelScore(this, 304 + this.spare() * 0.25, loadScore('gomoku', this.round.level));
    this.addBoard();
    this.addSpeech();
    this.addFooter();
    onResize(this, () => this.scene.restart(this.round));

    if (this.isOver()) return;
    if (this.round.turn === PLAYER) this.addControls();
    else this.time.delayedCall(THINKING_MS, () => this.play(chooseMove(this.round.board, COMPUTER, this.round.level)));
  }

  private isOver(): boolean {
    const { board } = this.round;
    return winningCells(board).length > 0 || freeCells(board).length === 0;
  }

  private winner(): Mark | null {
    const [cell] = winningCells(this.round.board);
    return cell === undefined ? null : this.round.board[cell]!;
  }

  /** Stawia znak i rysuje ekran od nowa z nowym stanem partii. */
  private play(cell: number): void {
    const { level, board, turn } = this.round;
    this.round = { ...this.round, board: placeMark(board, cell, turn), turn: opponentOf(turn), last: cell };
    if (this.isOver()) {
      const winner = this.winner();
      addResult('gomoku', level, winner === PLAYER ? 'wins' : winner === COMPUTER ? 'losses' : 'draws');
    }
    this.scene.restart(this.round);
  }

  /** Dodatkowe miejsce na ekranach wyższych niż 1920. */
  private spare(): number {
    return this.scale.height - 1920;
  }

  private addHeader(): void {
    const x = this.scale.width / 2;
    const y = 90 + this.spare() * 0.2;
    addTitle(this, x, y + 40, t(GAME_NAMES.gomoku), 116);
    addCaption(this, x, y + 136, `${t(COMMON.level)}: ${levelName(this.round.level)}`, 56, TEXT_COLORS.accent);
  }

  private boardCorner(): { left: number; top: number } {
    return { left: Math.round((this.scale.width - BOARD) / 2), top: Math.round(425 + this.spare() * 0.45) };
  }

  private addBoard(): void {
    const { left: x, top: y } = this.boardCorner();
    const { board, last } = this.round;
    addBoard(this, { x, y, width: BOARD, height: BOARD, columns: SIZE, rows: SIZE, lines: 0.45, checks: 0.04, light: 0.24 });
    if (last !== null) this.add.graphics({ x, y }).fillStyle(COLORS.computerMark, 0.34).fillRoundedRect(corner(last)[0] + 3, corner(last)[1] + 3, CELL - 6, CELL - 6, 12);
    this.aim = this.add.graphics({ x, y });
    this.aimMark = addMark(this, 0, 0, PLAYER, MARK_SIDE).setVisible(false);

    const winning = winningCells(board);
    const five: Phaser.GameObjects.Image[] = [];
    board.forEach((mark, cell) => {
      if (!mark) return;
      const image = addMark(this, ...this.middleOf(cell), mark, MARK_SIDE);
      if (winning.includes(cell)) five.push(image);
    });
    if (winning.length) {
      // Zwycięska piątka miga skokowo, jak na automacie.
      this.time.addEvent({ delay: 350, loop: true, callback: () => five.forEach((mark) => mark.setVisible(!mark.visible)) });
    }
  }

  /** Pola są małe, więc palec najpierw celuje: widać rząd, kolumnę i znak, a ruch zapada po oderwaniu palca. */
  private addControls(): void {
    const aim = (pointer: Phaser.Input.Pointer) => {
      if (pointer.isDown) this.aimAt(this.cellAt(pointer.worldX, pointer.worldY));
    };
    this.input.on('pointerdown', aim);
    this.input.on('pointermove', aim);
    this.input.on('pointerup', () => {
      if (this.aimed !== null) this.play(this.aimed);
    });
    this.input.on('pointerupoutside', () => this.aimAt(null));
  }

  /** Wolne pole w tym miejscu ekranu. */
  private cellAt(x: number, y: number): number | null {
    const { left, top } = this.boardCorner();
    const column = Math.floor((x - left) / CELL);
    const row = Math.floor((y - top) / CELL);
    if (column < 0 || column >= SIZE || row < 0 || row >= SIZE) return null;
    const cell = row * SIZE + column;
    return this.round.board[cell] ? null : cell;
  }

  /** Środek pola na ekranie. */
  private middleOf(cell: number): [x: number, y: number] {
    const { left, top } = this.boardCorner();
    const [x, y] = corner(cell);
    return [left + x + CELL / 2, top + y + CELL / 2];
  }

  private aimAt(cell: number | null): void {
    if (cell === this.aimed) return;
    this.aimed = cell;
    this.aim.clear();
    this.aimMark.setVisible(cell !== null);
    if (cell === null) return;
    const [x, y] = corner(cell);
    this.aim.fillStyle(COLORS.buttonBorder, 0.3).fillRect(x, 0, CELL, BOARD).fillRect(0, y, BOARD, CELL);
    this.aimMark.setPosition(...this.middleOf(cell));
  }

  /** Joystick komentuje partię. */
  private addSpeech(): void {
    const x = this.scale.width / 2;
    const y = 1583 + this.spare() * 0.65;
    addSmoothJoystick(this, x - 330, y, 160);
    addCaption(this, x - 190, y, this.speech(), 76, this.isOver() ? TEXT_COLORS.accent : TEXT_COLORS.plain).setOrigin(0, 0.5).setAlign('left');
  }

  private speech(): string {
    const { turn, last } = this.round;
    if (this.isOver()) {
      const winner = this.winner();
      if (winner === PLAYER) return t({ en: 'Five in a row!\nYou win!', pl: 'Piątka!\nWygrywasz!' });
      return winner === COMPUTER
        ? t({ en: 'I got five.\nI win this time!', pl: 'Mam piątkę.\nTym razem ja!' })
        : t({ en: 'The board is full.\nIt\'s a draw!', pl: 'Pełna plansza.\nRemis!' });
    }
    if (turn === COMPUTER) return t(COMMON.thinking);
    return last === null ? t({ en: 'You start.\nGet five in a row', pl: 'Zaczynasz.\nUłóż pięć w rzędzie' }) : t(COMMON.yourTurn);
  }

  private addFooter(): void {
    const { width, height } = this.scale;
    const y = height - 130;
    const levels = { y, label: t(COMMON.levels), onPress: () => this.scene.start('gomokuLevel') };
    if (!this.isOver()) {
      addButton(this, { ...levels, x: width / 2, width: 460 });
      return;
    }
    addButton(this, { ...levels, x: width / 2 - 290, width: 370 });
    addButton(this, {
      x: width / 2 + 195,
      y,
      width: 560,
      label: t(COMMON.playAgain),
      highlighted: true,
      // Zaczynają na zmianę.
      onPress: () => this.scene.restart(newRound(this.round.level, opponentOf(this.round.starter))),
    });
  }
}

/** Lewy górny róg pola na planszy. */
function corner(cell: number): [x: number, y: number] {
  return [(cell % SIZE) * CELL, Math.floor(cell / SIZE) * CELL];
}

function newRound(level: Level, starter: Mark): Round {
  return { level, starter, turn: starter, board: emptyBoard(), last: null };
}
