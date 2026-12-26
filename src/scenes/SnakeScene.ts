import * as Phaser from 'phaser';
import { SwipeControls } from '../controls';
import { STEPS, type Direction } from '../grid';
import { COMMON, GAME_NAMES, t } from '../language';
import { loadRecord, saveRecord } from '../records';
import {
  COLUMNS,
  isOver,
  newGame,
  ROWS,
  startTowards,
  step,
  stepTime,
  turn,
  type Game,
} from '../snake/rules';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { addButton, addScanlines, onResize } from '../ui';

const PIXEL = 8;
/** Pole planszy ma 7 na 7 dużych pikseli. */
const CELL = 7 * PIXEL;
const FRAME = 12;

const APPLE: { color: number; rows: string[] }[] = [
  { color: COLORS.playerMark, rows: ['.......', '.......', '.##.##.', '#######', '#######', '.#####.', '..#.#..'] },
  { color: COLORS.snake, rows: ['...##..', '...#...'] },
  { color: COLORS.stripes[4]!, rows: ['.......', '.......', '.......', '.#.....'] },
];

type Phase = 'ready' | 'playing' | 'paused' | 'over';

interface Round {
  game: Game;
  phase: Phase;
  record: number;
  newRecord: boolean;
}

/** Klasyczny wąż: je jabłka, rośnie i przyspiesza, a kończy na ścianie albo na własnym ogonie. */
export class SnakeScene extends Phaser.Scene {
  private round!: Round;
  private sinceStep = 0;
  private readonly controls = new SwipeControls();
  private snake!: Phaser.GameObjects.Graphics;
  private food!: Phaser.GameObjects.Graphics;
  private scoreText!: Phaser.GameObjects.Text;
  private recordText!: Phaser.GameObjects.Text;

  constructor() {
    super('snake');
  }

  /** Bez danych zaczyna nową grę, a z nimi rysuje od nowa tę, która trwa. */
  init(data: Partial<Round>): void {
    this.round = data.game ? (data as Round) : newRound();
    this.sinceStep = 0;
  }

  preload(): void {
    if (!this.textures.exists('mascot')) this.load.svg('mascot', 'mascot.svg');
  }

  create(): void {
    this.addHeader();
    this.addBoard();
    this.addSpeech();
    this.addFooter();
    addScanlines(this);
    this.drawGame();
    this.controls.listen(this, {
      steer: (direction) => this.steer(direction),
      mainButton: () => this.pressMainButton(),
    });

    onResize(this, () => this.pauseOrRedraw());
    const pause = () => this.pauseOrRedraw();
    this.game.events.on(Phaser.Core.Events.HIDDEN, pause);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(Phaser.Core.Events.HIDDEN, pause));

    if (this.round.game.crashed) {
      // Wąż miga skokowo, jak na automacie.
      this.time.addEvent({ delay: 350, loop: true, callback: () => this.snake.setVisible(!this.snake.visible) });
    }
  }

  override update(_time: number, delta: number): void {
    if (this.round.phase !== 'playing') return;
    this.sinceStep += delta;
    const time = stepTime(this.round.game.score);
    if (this.sinceStep < time) return;
    this.sinceStep = Math.min(this.sinceStep - time, time);
    this.move();
  }

  private move(): void {
    const { score } = this.round.game;
    const game = step(this.round.game);
    this.round.game = game;
    if (game.score > score && game.score > this.round.record) {
      this.round.record = game.score;
      this.round.newRecord = true;
      // Od razu, żeby rekord nie przepadł po zamknięciu aplikacji w trakcie gry.
      saveRecord('snake', game.score);
    }
    if (isOver(game)) {
      this.show('over');
      return;
    }
    this.scoreText.setText(`${game.score}`);
    this.recordText.setText(`${this.round.record}`);
    this.drawGame();
  }

  /** Zmienia etap gry i rysuje ekran od nowa. */
  private show(phase: Phase): void {
    this.round.phase = phase;
    this.scene.restart(this.round);
  }

  private pauseOrRedraw(): void {
    this.show(this.round.phase === 'playing' ? 'paused' : this.round.phase);
  }

  private steer(direction: Direction): void {
    const { game, phase } = this.round;
    if (phase === 'over') return;
    this.round.game = phase === 'ready' ? startTowards(game, direction) : turn(game, direction);
    if (phase !== 'playing') this.show('playing');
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

  private addHeader(): void {
    const x = this.scale.width / 2;
    const y = 100 + this.spare() * 0.25;
    this.add
      .text(x, y + 20, t(GAME_NAMES.snake), { fontFamily: TITLE_FONT, fontSize: 80, color: COLORS.title })
      .setOrigin(0.5, 0)
      .setShadow(5, 5, COLORS.titleShadow, 0);

    const addNumber = (offset: number, label: string, value: number, color: string) => {
      this.add.text(x + offset, y, label, { fontFamily: TEXT_FONT, fontSize: 56, color }).setOrigin(0.5, 0);
      return this.add
        .text(x + offset, y + 62, `${value}`, { fontFamily: TITLE_FONT, fontSize: 56, color })
        .setOrigin(0.5, 0);
    };
    this.scoreText = addNumber(-370, t(COMMON.score), this.round.game.score, COLORS.text);
    this.recordText = addNumber(370, t(COMMON.record), this.round.record, COLORS.accent);
  }

  private addBoard(): void {
    const width = COLUMNS * CELL;
    const height = ROWS * CELL;
    const left = (this.scale.width - width) / 2;
    const top = 290 + this.spare() * 0.45;
    this.add
      .graphics({ x: left, y: top })
      .fillStyle(COLORS.boardLine)
      .fillRect(-FRAME, -FRAME, width + 2 * FRAME, height + 2 * FRAME)
      .fillStyle(COLORS.floor)
      .fillRect(0, 0, width, height);
    this.food = this.add.graphics({ x: left, y: top });
    this.snake = this.add.graphics({ x: left, y: top });
  }

  private drawGame(): void {
    const { snake, food, direction } = this.round.game;
    this.food.clear();
    if (food) {
      for (const { color, rows } of APPLE) {
        this.food.fillStyle(color);
        rows.forEach((row, r) =>
          [...row].forEach((pixel, c) => {
            if (pixel === '#') this.food.fillRect(food.x * CELL + c * PIXEL, food.y * CELL + r * PIXEL, PIXEL, PIXEL);
          }),
        );
      }
    }

    // Wąż ma 5 pikseli grubości, więc widać przerwę, gdy leży obok siebie. Kolejne pola łączy prostokąt.
    this.snake.clear().fillStyle(COLORS.snake);
    snake.forEach((cell, i) => {
      const next = snake[i + 1] ?? cell;
      this.snake.fillRect(
        Math.min(cell.x, next.x) * CELL + PIXEL,
        Math.min(cell.y, next.y) * CELL + PIXEL,
        Math.abs(cell.x - next.x) * CELL + 5 * PIXEL,
        Math.abs(cell.y - next.y) * CELL + 5 * PIXEL,
      );
    });
    // Ciemniejsza łatka na co drugim polu.
    this.snake.fillStyle(COLORS.snakePattern);
    snake.forEach(({ x, y }, i) => {
      if (i % 2) this.snake.fillRect(x * CELL + 2 * PIXEL, y * CELL + 2 * PIXEL, 3 * PIXEL, 3 * PIXEL);
    });
    // Oczy z przodu głowy, po obu stronach.
    const [head] = snake;
    const ahead = STEPS[direction];
    this.snake.fillStyle(COLORS.floor);
    for (const side of [-1, 1]) {
      this.snake.fillRect(
        head!.x * CELL + (3 + ahead.x + side * ahead.y) * PIXEL,
        head!.y * CELL + (3 + ahead.y + side * ahead.x) * PIXEL,
        PIXEL,
        PIXEL,
      );
    }
  }

  /** Joystick podpowiada i komentuje. */
  private addSpeech(): void {
    const x = this.scale.width / 2;
    const y = 1565 + this.spare() * 0.65;
    this.add.image(x - 370, y, 'mascot').setDisplaySize(192, 240);
    this.add
      .text(x - 230, y, this.speech(), {
        fontFamily: TEXT_FONT,
        fontSize: 80,
        color: this.round.phase === 'over' ? COLORS.accent : COLORS.text,
      })
      .setOrigin(0, 0.5);
  }

  private speech(): string {
    const { game, phase, newRecord } = this.round;
    switch (phase) {
      case 'ready':
        return t({ en: 'Swipe to start\nmoving', pl: 'Przesuń palcem,\nżeby ruszyć' });
      case 'playing':
        return t({ en: 'Avoid the walls\nand your own tail', pl: 'Omijaj ściany\ni swój ogon' });
      case 'paused':
        return t({ en: 'Paused. Swipe\nto keep playing', pl: 'Pauza. Przesuń\npalcem, by grać' });
      case 'over':
        if (!game.crashed) return t({ en: 'The whole board!\nMasterful!', pl: 'Cała plansza!\nMistrzostwo!' });
        return t(newRecord ? COMMON.gameOverRecord : COMMON.gameOver);
    }
  }

  private addFooter(): void {
    const { width, height } = this.scale;
    const { phase } = this.round;
    const y = height - 150;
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
  return { game: newGame(), phase: 'ready', record: loadRecord('snake'), newRecord: false };
}
