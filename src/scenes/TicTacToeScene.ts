import * as Phaser from 'phaser';
import { addNightSky } from '../boards';
import { COMMON, GAME_NAMES, t } from '../language';
import { levelName, type Level } from '../levels';
import { addMark, addBars } from '../marks';
import { addTitle, fitText, TEXT_COLORS } from '../race/ui';
import { addResult, loadScore } from '../scores';
import { chooseMove } from '../ticTacToe/computer';
import { emptyBoard, freeCells, opponentOf, placeMark, winningCells, type Board, type Mark } from '../ticTacToe/rules';
import { besideBoard, PANEL, type SidePanel } from '../sidePanel';
import { addCaption, addFooter, addLevelScore, addSpeech, onResize } from '../ui';

const PLAYER: Mark = 'X';
const COMPUTER: Mark = 'O';
const CELL = 300;
const LINE = 20;
const THINKING_MS = 600;

const MARK_SIDE = 204;

interface Round {
  level: Level;
  starter: Mark;
  turn: Mark;
  board: Board;
}

/** Partia kółka i krzyżyka. Gracz stawia krzyżyki, a joystick z ekranu tytułowego kółka. */
export class TicTacToeScene extends Phaser.Scene {
  private round!: Round;
  /** Panel obok planszy w poziomym oknie. W pionie null. */
  private side: SidePanel | null = null;
  private marks: Phaser.GameObjects.Image[] = [];

  constructor() {
    super('ticTacToe');
  }

  /** Sam poziom zaczyna nową grę, a cała partia pozwala ją dokończyć po zmianie rozmiaru ekranu. */
  init(data: { level: Level } | Round): void {
    this.round = 'board' in data ? data : newRound(data.level, PLAYER);
    this.marks = [];
  }

  create(): void {
    this.side = besideBoard(this, { width: 3 * CELL, height: 3 * CELL });
    addNightSky(this);
    this.addHeader();
    addLevelScore(this, this.side, 335 + this.spare() * 0.25, loadScore('ticTacToe', this.round.level));
    this.addBoard();
    this.addSpeech();
    this.addFooter();
    onResize(this, () => this.scene.restart(this.round));

    if (!this.isOver() && this.round.turn === COMPUTER) {
      this.time.delayedCall(THINKING_MS, () => this.play(chooseMove(this.round.board, COMPUTER, this.round.level)));
    }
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
    this.round = { ...this.round, board: placeMark(board, cell, turn), turn: opponentOf(turn) };
    if (this.isOver()) {
      const winner = this.winner();
      addResult('ticTacToe', level, winner === PLAYER ? 'wins' : winner === COMPUTER ? 'losses' : 'draws');
    }
    this.scene.restart(this.round);
  }

  /** Dodatkowe miejsce na ekranach wyższych niż 1920. */
  private spare(): number {
    return this.scale.height - 1920;
  }

  private addHeader(): void {
    const { side } = this;
    const x = this.side?.x ?? this.scale.width / 2;
    const y = 120 + this.spare() * 0.2;
    fitText(addTitle(this, x, side ? side.y + PANEL.title : y + 32, t(GAME_NAMES.ticTacToe).replace('\n', ' '), 108), side ? 680 : 1000);
    addCaption(this, x, side ? side.y + PANEL.level : y + 130, `${t(COMMON.level)}: ${levelName(this.round.level)}`, 56, TEXT_COLORS.accent);
  }

  private addBoard(): void {
    const left = this.side?.left ?? this.scale.width / 2 - 1.5 * CELL;
    const top = this.side?.top ?? 480 + this.spare() * 0.4;
    addBars(this, left + 1.5 * CELL, top + 1.5 * CELL, CELL, LINE);

    const { board, turn } = this.round;
    const playable = turn === PLAYER && !this.isOver();
    board.forEach((mark, cell) => {
      const x = left + ((cell % 3) + 0.5) * CELL;
      const y = top + (Math.floor(cell / 3) + 0.5) * CELL;
      if (mark) {
        this.marks[cell] = addMark(this, x, y, mark, MARK_SIDE);
      } else if (playable) {
        this.add
          .zone(x, y, CELL, CELL)
          .setInteractive()
          .once('pointerdown', () => this.play(cell));
      }
    });

    const winning = winningCells(board).map((cell) => this.marks[cell]!);
    if (winning.length) {
      // Zwycięska trójka miga skokowo, jak na automacie.
      this.time.addEvent({
        delay: 350,
        loop: true,
        callback: () => winning.forEach((mark) => mark.setVisible(!mark.visible)),
      });
    }
  }

  /** Joystick komentuje partię. */
  private addSpeech(): void {
    const tall = { x: -330, textX: -190, y: 1540 + this.spare() * 0.6, width: 192, size: 76 };
    addSpeech(this, this.side, tall, this.speech(), this.isOver());
  }

  private speech(): string {
    if (this.isOver()) {
      const winner = this.winner();
      if (winner === PLAYER) return t(COMMON.youWin);
      return t(winner === COMPUTER ? COMMON.computerWins : COMMON.draw);
    }
    return t(this.round.turn === PLAYER ? COMMON.yourTurn : COMMON.thinking);
  }

  private addFooter(): void {
    const levels = { label: t(COMMON.levels), onPress: () => this.scene.start('ticTacToeLevel') };
    // Zaczynają na zmianę.
    const again = { label: t(COMMON.playAgain), highlighted: true, onPress: () => this.scene.restart(newRound(this.round.level, opponentOf(this.round.starter))) };
    addFooter(this, this.side, this.scale.height - 150, levels, this.isOver() ? again : undefined);
  }
}

function newRound(level: Level, starter: Mark): Round {
  return { level, starter, turn: starter, board: emptyBoard() };
}
