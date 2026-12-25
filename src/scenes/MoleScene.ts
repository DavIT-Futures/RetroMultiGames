import * as Phaser from 'phaser';
import { SwipeControls } from '../controls';
import type { Direction } from '../grid';
import { drawArt, MOLE_IMAGE, ONION_IMAGE, SCARED_IMAGE, weaselImage } from '../mole/art';
import { COLUMNS, openCells, ROWS } from '../mole/maze';
import { backToStart, newGame, nextLevel, pileMound, position, steer, tick, type Game } from '../mole/rules';
import { loadRecord, saveRecord } from '../records';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { addButton, addScanlines, onResize } from '../ui';

const CELL = 56;
const FRAME = 12;
const ANGLES: Record<Direction, number> = { up: 0, right: 90, down: 180, left: 270 };
/** Dłuższa klatka, na przykład po przycięciu, nie może przerzucić postaci przez kilka pól. */
const MAX_FRAME = 50;
const STEP_TIME = 130;
/** Tyle widać złapanego kreta albo puste tunele przed dalszą grą. */
const BREAK_TIME = 1300;

type Phase = 'ready' | 'playing' | 'paused' | 'caught' | 'cleared' | 'over';

interface Round {
  game: Game;
  phase: Phase;
  record: number;
  newRecord: boolean;
}

/** Kret zbiera ziarna w tunelach i ucieka przed łasicami. Cebula je przegania, a kopiec zasypuje im drogę. */
export class MoleScene extends Phaser.Scene {
  private round!: Round;
  private readonly controls = new SwipeControls();
  private seeds!: Phaser.GameObjects.Graphics;
  private mounds!: Phaser.GameObjects.Graphics;
  private onions: Phaser.GameObjects.Image[] = [];
  private mole!: Phaser.GameObjects.Image;
  private weasels: Phaser.GameObjects.Image[] = [];
  private scoreText!: Phaser.GameObjects.Text;
  private recordText!: Phaser.GameObjects.Text;
  private moundsText!: Phaser.GameObjects.Text;
  private speechText!: Phaser.GameObjects.Text;

  constructor() {
    super('mole');
  }

  /** Bez danych zaczyna nową grę, a z nimi rysuje od nowa tę, która trwa. */
  init(data: Partial<Round>): void {
    this.round = data.game ? (data as Round) : newRound();
  }

  preload(): void {
    if (!this.textures.exists('mascot')) this.load.svg('mascot', 'mascot.svg');
  }

  create(): void {
    drawArt(this);
    this.addHeader();
    this.addBoard();
    this.addStatus();
    this.addSpeech();
    this.addFooter();
    addScanlines(this);
    this.drawGame();
    this.controls.listen(this, {
      steer: (direction) => this.steer(direction),
      mainButton: () => this.pressMainButton(),
      tap: () => {
        if (this.round.phase === 'playing') pileMound(this.round.game);
      },
    });

    onResize(this, () => this.pauseOrRedraw());
    const pause = () => this.pauseOrRedraw();
    this.game.events.on(Phaser.Core.Events.HIDDEN, pause);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(Phaser.Core.Events.HIDDEN, pause));

    const { phase } = this.round;
    if (phase === 'caught' || phase === 'cleared') this.time.delayedCall(BREAK_TIME, () => this.goOn());
    if (phase === 'caught' || phase === 'over') {
      // Kret miga skokowo, jak na automacie.
      this.time.addEvent({ delay: 200, loop: true, callback: () => this.mole.setVisible(!this.mole.visible) });
    }
  }

  override update(_time: number, delta: number): void {
    if (this.round.phase !== 'playing') return;
    const { game } = this.round;
    const outcome = tick(game, Math.min(delta, MAX_FRAME) / 1000);
    if (game.score > this.round.record) {
      this.round.record = game.score;
      this.round.newRecord = true;
      // Od razu, żeby rekord nie przepadł po zamknięciu aplikacji w trakcie gry.
      saveRecord('mole', game.score);
    }
    if (outcome) {
      this.controls.cancel();
      this.show(game.lives ? outcome : 'over');
      return;
    }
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

  private goOn(): void {
    const { game, phase } = this.round;
    this.round.game = phase === 'cleared' ? nextLevel(game) : backToStart(game);
    this.show('ready');
  }

  private steer(direction: Direction): void {
    const { game, phase } = this.round;
    if (phase !== 'ready' && phase !== 'playing' && phase !== 'paused') return;
    steer(game, direction);
    if (phase !== 'playing') this.show('playing');
  }

  private pressMainButton(): void {
    const { phase } = this.round;
    if (phase === 'over') this.scene.restart(newRound());
    else if (phase === 'playing') this.show('paused');
    else if (phase === 'paused') this.show('playing');
  }

  /** Dodatkowe miejsce na ekranach wyższych niż 1920. */
  private spare(): number {
    return this.scale.height - 1920;
  }

  private addHeader(): void {
    const x = this.scale.width / 2;
    const y = 100 + this.spare() * 0.25;
    this.add
      .text(x, y + 20, 'Kret', { fontFamily: TITLE_FONT, fontSize: 80, color: COLORS.title })
      .setOrigin(0.5, 0)
      .setShadow(5, 5, COLORS.titleShadow, 0);

    const addNumber = (offset: number, label: string, value: number, color: string) => {
      this.add.text(x + offset, y, label, { fontFamily: TEXT_FONT, fontSize: 56, color }).setOrigin(0.5, 0);
      return this.add
        .text(x + offset, y + 62, `${value}`, { fontFamily: TITLE_FONT, fontSize: 56, color })
        .setOrigin(0.5, 0);
    };
    this.scoreText = addNumber(-370, 'Punkty', this.round.game.score, COLORS.text);
    this.recordText = addNumber(370, 'Rekord', this.round.record, COLORS.accent);
  }

  private boardTop(): number {
    return 290 + this.spare() * 0.45;
  }

  private addBoard(): void {
    const { game } = this.round;
    const width = COLUMNS * CELL;
    const height = ROWS * CELL;
    const ground = this.add
      .graphics()
      .fillStyle(COLORS.boardLine)
      .fillRect(-FRAME, 0, width + 2 * FRAME, height + FRAME)
      // Trawa nad tunelami.
      .fillStyle(COLORS.snake)
      .fillRect(-FRAME, -FRAME, width + 2 * FRAME, FRAME)
      .fillStyle(COLORS.soil)
      .fillRect(0, 0, width, height);
    // Kamyki i grudki rozrzucone tak samo przy każdym rysowaniu.
    for (let i = 0; i < 260; i++) {
      ground
        .fillStyle(i % 3 ? COLORS.soilDark : COLORS.soilLight)
        .fillRect(((i * 137) % (width / 8)) * 8, ((i * 59 + (i >> 3) * 7) % (height / 8)) * 8, i % 2 ? 16 : 8, 8);
    }
    ground.fillStyle(COLORS.tunnel);
    for (const { x, y } of openCells(game.maze)) ground.fillRect(x * CELL, y * CELL, CELL, CELL);

    this.seeds = this.add.graphics();
    this.mounds = this.add.graphics();
    this.onions = game.onions.map((cell) => this.add.image(center(cell.x), center(cell.y), `${ONION_IMAGE}0`));
    this.weasels = game.weasels.map((_, i) => this.add.image(0, 0, `${weaselImage(i)}0`));
    this.mole = this.add.image(0, 0, `${MOLE_IMAGE}0`);
    this.add.container((this.scale.width - width) / 2, this.boardTop(), [
      ground,
      this.seeds,
      this.mounds,
      ...this.onions,
      ...this.weasels,
      this.mole,
    ]);
  }

  private drawGame(): void {
    const { game, record } = this.round;
    this.scoreText.setText(`${game.score}`);
    this.recordText.setText(`${record}`);
    this.moundsText.setText(`Kopce ${game.moundsLeft}`);
    this.speechText.setText(this.speech());

    this.seeds.clear();
    for (const { x, y } of game.seeds) {
      // Skośne ziarno zboża z jaśniejszym brzegiem.
      this.seeds
        .fillStyle(COLORS.grain)
        .fillRect(center(x) - 8, center(y) - 4, 12, 12)
        .fillRect(center(x) - 4, center(y) - 8, 12, 12)
        .fillStyle(COLORS.stripes[4]!)
        .fillRect(center(x), center(y) - 8, 4, 8);
    }
    this.mounds.clear();
    for (const { cell, left } of game.mounds) {
      // Kopiec osypuje się, więc widać, ile jeszcze postoi.
      const height = left > 2 ? 40 : 20;
      const bottom = (cell.y + 1) * CELL - 4;
      this.mounds
        .fillStyle(COLORS.soilLight)
        .fillRect(cell.x * CELL, bottom - height / 2, CELL, height / 2)
        .fillRect(cell.x * CELL + 12, bottom - height, CELL - 24, height);
    }
    this.onions = this.onions.filter((onion) => {
      const { x, y } = onion;
      if (game.onions.some((cell) => center(cell.x) === x && center(cell.y) === y)) return true;
      onion.destroy();
      return false;
    });

    const frame = Math.floor(this.time.now / STEP_TIME) % 2;
    const mole = position(game.mole);
    this.mole
      .setPosition(center(mole.x), center(mole.y))
      .setAngle(ANGLES[game.mole.facing])
      .setTexture(`${MOLE_IMAGE}${game.mole.direction ? frame : 0}`);
    game.weasels.forEach((weasel, i) => {
      const { x, y } = position(weasel);
      // Pod koniec działania cebuli łasice migają.
      const looksScared = weasel.scared && (game.onionLeft > 1.5 || game.onionLeft % 0.4 > 0.2);
      this.weasels[i]!.setPosition(center(x), center(y))
        .setAngle(ANGLES[weasel.direction ?? 'down'])
        .setTexture(`${looksScared ? SCARED_IMAGE : weaselImage(i)}${weasel.wait > 0 ? 0 : frame}`)
        .setAlpha(weasel.wait > 0 ? 0.45 : 1);
    });
  }

  private addStatus(): void {
    const { level, lives, moundsLeft } = this.round.game;
    const y = this.boardTop() + ROWS * CELL + 55;
    const add = (offset: number, text: string) =>
      this.add
        .text(this.scale.width / 2 + offset, y, text, { fontFamily: TEXT_FONT, fontSize: 64, color: COLORS.accent })
        .setOrigin(0.5);
    add(-350, `Poziom ${level}`);
    add(0, `Życia ${lives}`);
    this.moundsText = add(350, `Kopce ${moundsLeft}`);
  }

  /** Joystick podpowiada i komentuje. */
  private addSpeech(): void {
    const x = this.scale.width / 2;
    const y = 1590 + this.spare() * 0.65;
    this.add.image(x - 370, y, 'mascot').setDisplaySize(176, 220);
    this.speechText = this.add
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
        return 'Zbierz ziarna.\nPrzesuń palcem';
      case 'playing':
        if (game.onionLeft) return 'Cebula! Teraz\nty goń łasice';
        return game.moundsLeft ? 'Dotknij, a kopiec\nzasypie tunel' : 'Uciekaj przed\nłasicami';
      case 'paused':
        return 'Pauza. Przesuń\npalcem, by grać';
      case 'caught':
        return 'Łasica cię\nzłapała!';
      case 'cleared':
        return 'Wszystko\nzebrane!';
      case 'over':
        return newRecord ? 'Koniec gry.\nNowy rekord!' : 'Koniec gry!';
    }
  }

  private addFooter(): void {
    const { width, height } = this.scale;
    const { phase } = this.round;
    const y = height - 150;
    const menu = { y, label: 'Menu', onPress: () => this.scene.start('title') };
    if (phase === 'ready' || phase === 'caught' || phase === 'cleared') {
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

/** Środek pola w pikselach planszy. */
function center(cell: number): number {
  return (cell + 0.5) * CELL;
}

function newRound(): Round {
  return { game: newGame(), phase: 'ready', record: loadRecord('mole'), newRecord: false };
}
