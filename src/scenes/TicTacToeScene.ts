import * as Phaser from 'phaser';
import { addNightSky } from '../boards';
import { addSmoothJoystick } from '../joystick';
import { COMMON, GAME_NAMES, t } from '../language';
import { levelName, type Level } from '../levels';
import { addMark, addBars } from '../marks';
import { addButton, addTitle, fitText, TEXT_COLORS } from '../race/ui';
import { addResult, loadScore } from '../scores';
import { chooseMove } from '../ticTacToe/computer';
import { emptyBoard, freeCells, opponentOf, placeMark, winningCells, type Board, type Mark } from '../ticTacToe/rules';
import { addCaption, addLevelScore, onResize } from '../ui';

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
    addNightSky(this);
    this.addHeader();
    addLevelScore(this, 335 + this.spare() * 0.25, loadScore('ticTacToe', this.round.level));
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
    const x = this.scale.width / 2;
    const y = 120 + this.spare() * 0.2;
    fitText(addTitle(this, x, y + 32, t(GAME_NAMES.ticTacToe).replace('\n', ' '), 108), 1000);
    addCaption(this, x, y + 130, `${t(COMMON.level)}: ${levelName(this.round.level)}`, 56, TEXT_COLORS.accent);
  }

  private addBoard(): void {
    const left = this.scale.width / 2 - 1.5 * CELL;
    const top = 480 + this.spare() * 0.4;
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
    const x = this.scale.width / 2;
    const y = 1540 + this.spare() * 0.6;
    addSmoothJoystick(this, x - 330, y, 192);
    addCaption(this, x - 190, y, this.speech(), 76, this.isOver() ? TEXT_COLORS.accent : TEXT_COLORS.plain).setOrigin(0, 0.5).setAlign('left');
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
    const { width, height } = this.scale;
    const y = height - 150;
    const levels = { y, label: t(COMMON.levels), onPress: () => this.scene.start('ticTacToeLevel') };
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

function newRound(level: Level, starter: Mark): Round {
  return { level, starter, turn: starter, board: emptyBoard() };
}
