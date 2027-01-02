import * as Phaser from 'phaser';
import { addBoard, addNightSky } from '../boards';
import { SwipeControls } from '../controls';
import type { Direction } from '../grid';
import { COMMON, GAME_NAMES, t } from '../language';
import { addTitle, TEXT_COLORS } from '../race/ui';
import { loadRecord, saveRecord } from '../records';
import { besideBoard, PANEL, type SidePanel } from '../sidePanel';
import { APPLE_IMAGE, BODY_IMAGE, bodyFrame, drawSnakeArt, HEAD_IMAGE, headFrame, Layer } from '../snake/art';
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
import { addCounter, addFooter, addSpeech, onResize } from '../ui';

const CELL = 56;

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
  /** Panel obok planszy w poziomym oknie. W pionie null. */
  private side: SidePanel | null = null;
  private sinceStep = 0;
  private readonly controls = new SwipeControls();
  private snake!: Phaser.GameObjects.Container;
  private shadows!: Phaser.GameObjects.Blitter;
  private body!: Phaser.GameObjects.Blitter;
  private head!: Phaser.GameObjects.Image;
  private food!: Phaser.GameObjects.Image;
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

  create(): void {
    this.side = besideBoard(this, { width: COLUMNS * CELL, height: ROWS * CELL });
    drawSnakeArt(this, CELL);
    addNightSky(this);
    this.addHeader();
    this.addBoard();
    this.addSpeech();
    this.addFooter();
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
    const { side } = this;
    const x = this.side?.x ?? this.scale.width / 2;
    const y = 100 + this.spare() * 0.25;
    const [titleY, countersY, step] = side ? [side.y + PANEL.title, side.y + PANEL.counters, 170] : [y + 62, y + 28, 370];
    addTitle(this, x, titleY, t(GAME_NAMES.snake), 116);

    this.scoreText = addCounter(this, x - step, countersY, t(COMMON.score), this.round.game.score);
    this.recordText = addCounter(this, x + step, countersY, t(COMMON.record), this.round.record, TEXT_COLORS.accent);
  }

  private addBoard(): void {
    const width = COLUMNS * CELL;
    const height = ROWS * CELL;
    const left = this.side?.left ?? Math.round((this.scale.width - width) / 2);
    const top = this.side?.top ?? Math.round(290 + this.spare() * 0.45);
    addBoard(this, { x: left, y: top, width, height, columns: COLUMNS, rows: ROWS, look: 'lawn', lines: 0.02, checks: 0.07 });
    this.food = this.add.image(0, 0, APPLE_IMAGE);
    this.shadows = this.add.blitter(5, 8, BODY_IMAGE);
    this.body = this.add.blitter(0, 0, BODY_IMAGE);
    this.head = this.add.image(0, 0, HEAD_IMAGE);
    this.snake = this.add.container(0, 0, [this.shadows, this.body, this.head]);
    this.add.container(left, top, [this.food, this.snake]);
  }

  private drawGame(): void {
    const { snake, food, direction } = this.round.game;
    this.food.setVisible(!!food);
    if (food) this.food.setPosition(center(food.x), center(food.y));

    this.shadows.clear();
    this.body.clear();
    snake.forEach((cell, i) => {
      const neighbors = [snake[i - 1], snake[i + 1]];
      const [x, y] = [cell.x * CELL, cell.y * CELL];
      this.shadows.create(x, y, bodyFrame(cell, neighbors, Layer.Shadow));
      // Ciemniejsza łatka na co drugim polu.
      this.body.create(x, y, bodyFrame(cell, neighbors, i % 2 ? Layer.Patterned : Layer.Plain));
    });
    const [head] = snake;
    this.head.setPosition(center(head!.x), center(head!.y)).setFrame(headFrame(direction));
  }

  /** Joystick podpowiada i komentuje. */
  private addSpeech(): void {
    const tall = { x: -370, textX: -230, y: 1565 + this.spare() * 0.65, width: 192, size: 70 };
    addSpeech(this, this.side, tall, this.speech(), this.round.phase === 'over');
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
    const { phase } = this.round;
    const menu = { label: t(COMMON.otherGames), onPress: () => this.scene.start('title') };
    const main = {
      label: t(phase === 'playing' ? COMMON.pause : phase === 'over' ? COMMON.playAgain : COMMON.resume),
      highlighted: phase !== 'playing',
      onPress: () => this.pressMainButton(),
    };
    addFooter(this, this.side, this.scale.height - 150, menu, phase !== 'ready' ? main : undefined);
  }
}

/** Środek pola w pikselach planszy. */
const center = (cell: number): number => (cell + 0.5) * CELL;

function newRound(): Round {
  return { game: newGame(), phase: 'ready', record: loadRecord('snake'), newRecord: false };
}
