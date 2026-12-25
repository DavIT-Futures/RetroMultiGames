import * as Phaser from 'phaser';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { chooseMove, LEVELS, type Level } from '../ticTacToe/computer';
import { addResult, loadScore } from '../ticTacToe/records';
import { emptyBoard, freeCells, opponentOf, placeMark, winningCells, type Board, type Mark } from '../ticTacToe/rules';
import { addButton, addScanlines, onResize } from '../ui';

const PLAYER: Mark = 'X';
const COMPUTER: Mark = 'O';
const CELL = 300;
const LINE = 16;
const THINKING_MS = 600;

const MARK_PIXEL = 22;
const MARKS: Record<Mark, { color: number; rows: string[] }> = {
  X: {
    color: COLORS.playerMark,
    rows: [
      '##.....##',
      '###...###',
      '.###.###.',
      '..#####..',
      '...###...',
      '..#####..',
      '.###.###.',
      '###...###',
      '##.....##',
    ],
  },
  O: {
    color: COLORS.computerMark,
    rows: [
      '..#####..',
      '.#######.',
      '###...###',
      '##.....##',
      '##.....##',
      '##.....##',
      '###...###',
      '.#######.',
      '..#####..',
    ],
  },
};

interface Round {
  level: Level;
  starter: Mark;
  turn: Mark;
  board: Board;
}

/** Partia kółka i krzyżyka. Gracz stawia krzyżyki, a joystick z ekranu tytułowego kółka. */
export class TicTacToeScene extends Phaser.Scene {
  private round!: Round;
  private marks: Phaser.GameObjects.Graphics[] = [];

  constructor() {
    super('ticTacToe');
  }

  /** Sam poziom zaczyna nową grę, a cała partia pozwala ją dokończyć po zmianie rozmiaru ekranu. */
  init(data: { level: Level } | Round): void {
    this.round = 'board' in data ? data : newRound(data.level, PLAYER);
    this.marks = [];
  }

  preload(): void {
    if (!this.textures.exists('mascot')) this.load.svg('mascot', 'mascot.svg');
  }

  create(): void {
    this.addHeader();
    this.addScore();
    this.addBoard();
    this.addSpeech();
    this.addFooter();
    addScanlines(this);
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
      addResult(level, winner === PLAYER ? 'wins' : winner === COMPUTER ? 'losses' : 'draws');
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
    this.add
      .text(x, y, 'Kółko i krzyżyk', { fontFamily: TITLE_FONT, fontSize: 64, color: COLORS.title })
      .setOrigin(0.5, 0)
      .setShadow(4, 4, COLORS.titleShadow, 0);
    const { name } = LEVELS.find(({ id }) => id === this.round.level)!;
    this.add
      .text(x, y + 90, `Poziom: ${name}`, { fontFamily: TEXT_FONT, fontSize: 64, color: COLORS.accent })
      .setOrigin(0.5, 0);
  }

  private addScore(): void {
    const { wins, draws, losses } = loadScore(this.round.level);
    const y = 305 + this.spare() * 0.25;
    const columns: [string, number, number][] = [
      ['Ty', wins, COLORS.playerMark],
      ['Remisy', draws, COLORS.stripes[4]!],
      ['Komputer', losses, COLORS.computerMark],
    ];
    columns.forEach(([label, value, color], i) => {
      const x = this.scale.width / 2 + (i - 1) * 320;
      const css = Phaser.Display.Color.IntegerToColor(color).rgba;
      this.add.text(x, y, label, { fontFamily: TEXT_FONT, fontSize: 56, color: css }).setOrigin(0.5, 0);
      this.add.text(x, y + 62, `${value}`, { fontFamily: TITLE_FONT, fontSize: 56, color: css }).setOrigin(0.5, 0);
    });
  }

  private addBoard(): void {
    const left = this.scale.width / 2 - 1.5 * CELL;
    const top = 480 + this.spare() * 0.4;
    const grid = this.add.graphics().fillStyle(COLORS.boardLine);
    for (const i of [1, 2]) {
      grid.fillRect(left + i * CELL - LINE / 2, top, LINE, 3 * CELL);
      grid.fillRect(left, top + i * CELL - LINE / 2, 3 * CELL, LINE);
    }

    const { board, turn } = this.round;
    const playable = turn === PLAYER && !this.isOver();
    board.forEach((mark, cell) => {
      const x = left + ((cell % 3) + 0.5) * CELL;
      const y = top + (Math.floor(cell / 3) + 0.5) * CELL;
      if (mark) {
        this.marks[cell] = this.addMark(x, y, mark);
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

  private addMark(x: number, y: number, mark: Mark): Phaser.GameObjects.Graphics {
    const { color, rows } = MARKS[mark];
    const graphics = this.add.graphics({ x, y }).fillStyle(color);
    const offset = (-rows.length * MARK_PIXEL) / 2;
    rows.forEach((row, r) =>
      [...row].forEach((pixel, c) => {
        if (pixel === '#') {
          graphics.fillRect(offset + c * MARK_PIXEL, offset + r * MARK_PIXEL, MARK_PIXEL, MARK_PIXEL);
        }
      }),
    );
    return graphics;
  }

  /** Joystick komentuje partię. */
  private addSpeech(): void {
    const x = this.scale.width / 2;
    const y = 1540 + this.spare() * 0.6;
    this.add.image(x - 330, y, 'mascot').setDisplaySize(192, 240);
    this.add
      .text(x - 190, y, this.speech(), {
        fontFamily: TEXT_FONT,
        fontSize: 92,
        color: this.isOver() ? COLORS.accent : COLORS.text,
      })
      .setOrigin(0, 0.5);
  }

  private speech(): string {
    if (this.isOver()) {
      const winner = this.winner();
      if (winner === PLAYER) return 'Wygrywasz!';
      return winner === COMPUTER ? 'Tym razem ja!' : 'Remis!';
    }
    return this.round.turn === PLAYER ? 'Twój ruch' : 'Myślę...';
  }

  private addFooter(): void {
    const { width, height } = this.scale;
    const y = height - 150;
    const levels = { y, label: 'Poziomy', onPress: () => this.scene.start('ticTacToeLevel') };
    if (!this.isOver()) {
      addButton(this, { ...levels, x: width / 2, width: 460 });
      return;
    }
    addButton(this, { ...levels, x: width / 2 - 290, width: 370 });
    addButton(this, {
      x: width / 2 + 195,
      y,
      width: 560,
      label: 'Jeszcze raz',
      highlighted: true,
      // Zaczynają na zmianę.
      onPress: () => this.scene.restart(newRound(this.round.level, opponentOf(this.round.starter))),
    });
  }
}

function newRound(level: Level, starter: Mark): Round {
  return { level, starter, turn: starter, board: emptyBoard() };
}
