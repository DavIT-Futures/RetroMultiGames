import * as Phaser from 'phaser';
import { SwipeControls } from '../controls';
import type { Direction } from '../grid';
import { COMMON, GAME_NAMES, t } from '../language';
import {
  drawArt,
  MOLE_IMAGE,
  MOUND_IMAGE,
  MOUND_SIZE,
  ONION_IMAGE,
  SCARED_IMAGE,
  SEED_IMAGE,
  SEED_SIZE,
  walkFrame,
  weaselImage,
} from '../mole/art';
import { addGround } from '../mole/ground';
import { COLUMNS, ROWS } from '../mole/maze';
import { backToStart, newGame, nextLevel, pileMound, position, steer, tick, type Game } from '../mole/rules';
import { PIXEL } from '../pixels';
import { addPlate, addTitle, TEXT_COLORS } from '../race/ui';
import { loadRecord, saveRecord } from '../records';
import { besideBoard, PANEL, type SidePanel } from '../sidePanel';
import { addCaption, addCounter, addFooter, addSpeech, onResize } from '../ui';

const CELL = 56;
/** Dłuższa klatka, na przykład po przycięciu, nie może przerzucić postaci przez kilka pól. */
const MAX_FRAME = 50;
/** Czas jednej z ośmiu klatek chodu. */
const STEP_TIME = 45;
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
  /** Panel obok planszy w poziomym oknie. W pionie null. */
  private side: SidePanel | null = null;
  private readonly controls = new SwipeControls();
  private seeds!: Phaser.GameObjects.Blitter;
  private mounds!: Phaser.GameObjects.Blitter;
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

  create(): void {
    // Nad planszą musi zostać trochę nieba.
    this.side = besideBoard(this, { width: COLUMNS * CELL, height: ROWS * CELL, above: 150 });
    drawArt(this);
    this.addBoard();
    this.addHeader();
    this.addStatus();
    this.addSpeech();
    this.addFooter();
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
    const { side } = this;
    const x = this.side?.x ?? this.scale.width / 2;
    const y = 100 + this.spare() * 0.25;
    const [titleY, countersY, step] = side ? [side.y + PANEL.title, side.y + PANEL.counters, 170] : [y + 62, y + 28, 370];
    // Na ziemi pełnej kamieni napisy byłyby nieczytelne.
    if (side) addPlate(this, side.x, side.y, 680, 1040, 'quiet');
    addTitle(this, x, titleY, t(GAME_NAMES.mole), 116);

    this.scoreText = addCounter(this, x - step, countersY, t(COMMON.score), this.round.game.score);
    this.recordText = addCounter(this, x + step, countersY, t(COMMON.record), this.round.record, TEXT_COLORS.accent);
  }

  private boardTop(): number {
    // Parzysta liczba, żeby plansza trafiała w piksele tła.
    return Math.round((this.side?.top ?? 290 + this.spare() * 0.45) / PIXEL) * PIXEL;
  }

  private addBoard(): void {
    const { game } = this.round;
    const width = COLUMNS * CELL;
    const left = Math.round((this.side?.left ?? (this.scale.width - width) / 2) / PIXEL) * PIXEL;
    const top = this.boardTop();
    addGround(this, game.maze, { width: this.scale.width, height: this.scale.height, left, top, cell: CELL });

    const addSprite = (image: string) => this.add.image(0, 0, image);
    this.seeds = this.add.blitter(0, 0, SEED_IMAGE);
    this.mounds = this.add.blitter(0, 0, MOUND_IMAGE);
    this.onions = game.onions.map((cell) => addSprite(ONION_IMAGE).setPosition(center(cell.x), center(cell.y)));
    this.weasels = game.weasels.map((_, i) => addSprite(weaselImage(i)));
    this.mole = addSprite(MOLE_IMAGE);
    this.add.container(left, top, [this.seeds, this.mounds, ...this.onions, ...this.weasels, this.mole]);
  }

  private drawGame(): void {
    const { game, record } = this.round;
    this.scoreText.setText(`${game.score}`);
    this.recordText.setText(`${record}`);
    this.moundsText.setText(moundsLabel(game.moundsLeft));
    this.speechText.setText(this.speech());

    /** Lewy lub górny brzeg obrazka, który leży na środku pola. */
    const edge = (cell: number, size: number) => center(cell) - size / 2;
    this.seeds.clear();
    for (const cell of game.seeds) this.seeds.create(edge(cell.x, SEED_SIZE), edge(cell.y, SEED_SIZE));
    this.mounds.clear();
    // Kopiec osypuje się, więc widać, ile jeszcze postoi.
    for (const { cell, left } of game.mounds) {
      this.mounds.create(edge(cell.x, MOUND_SIZE), edge(cell.y, MOUND_SIZE), left > 2 ? 0 : 1);
    }
    this.onions = this.onions.filter((onion) => {
      const { x, y } = onion;
      if (game.onions.some((cell) => center(cell.x) === x && center(cell.y) === y)) return true;
      onion.destroy();
      return false;
    });

    const step = this.time.now / STEP_TIME;
    const mole = position(game.mole);
    this.mole
      .setPosition(center(mole.x), center(mole.y))
      .setFrame(walkFrame(game.mole.facing, game.mole.direction ? step : 0));
    game.weasels.forEach((weasel, i) => {
      const { x, y } = position(weasel);
      // Pod koniec działania cebuli łasice migają.
      const looksScared = weasel.scared && (game.onionLeft > 1.5 || game.onionLeft % 0.4 > 0.2);
      this.weasels[i]!.setPosition(center(x), center(y))
        .setTexture(
          looksScared ? SCARED_IMAGE : weaselImage(i),
          walkFrame(weasel.direction ?? 'down', weasel.wait > 0 ? 0 : step),
        )
        .setAlpha(weasel.wait > 0 ? 0.45 : 1);
    });
  }

  private addStatus(): void {
    const { level, lives, moundsLeft } = this.round.game;
    const { side } = this;
    const [x, y, step] = side ? [side.x, side.y + PANEL.status, 210] : [this.scale.width / 2, this.boardTop() + ROWS * CELL + 55, 350];
    const add = (offset: number, text: string) => addCaption(this, x + offset, y, text, 56, TEXT_COLORS.accent);
    add(-step, `${t(COMMON.level)} ${level}`);
    add(0, t({ en: `Lives ${lives}`, pl: `Życia ${lives}` }));
    this.moundsText = add(step, moundsLabel(moundsLeft));
  }

  /** Joystick podpowiada i komentuje. */
  private addSpeech(): void {
    const tall = { x: -370, textX: -230, y: 1590 + this.spare() * 0.65, width: 176, size: 70 };
    this.speechText = addSpeech(this, this.side, tall, this.speech(), this.round.phase === 'over');
  }

  private speech(): string {
    const { game, phase, newRecord } = this.round;
    switch (phase) {
      case 'ready':
        return t({ en: 'Collect the seeds.\nSwipe to move', pl: 'Zbierz ziarna.\nPrzesuń palcem' });
      case 'playing':
        if (game.onionLeft) return t({ en: 'Onion! Now you\nchase the weasels', pl: 'Cebula! Teraz\nty goń łasice' });
        return game.moundsLeft
          ? t({ en: 'Tap to block the\ntunnel with a mound', pl: 'Dotknij, a kopiec\nzasypie tunel' })
          : t({ en: 'Run away from\nthe weasels', pl: 'Uciekaj przed\nłasicami' });
      case 'paused':
        return t({ en: 'Paused. Swipe\nto keep playing', pl: 'Pauza. Przesuń\npalcem, by grać' });
      case 'caught':
        return t({ en: 'A weasel\ncaught you!', pl: 'Łasica cię\nzłapała!' });
      case 'cleared':
        return t({ en: 'All seeds\ncollected!', pl: 'Wszystko\nzebrane!' });
      case 'over':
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
    addFooter(this, this.side, this.scale.height - 150, menu, phase === 'playing' || phase === 'paused' || phase === 'over' ? main : undefined);
  }
}

function moundsLabel(left: number): string {
  return t({ en: `Mounds ${left}`, pl: `Kopce ${left}` });
}

/** Środek pola w pikselach planszy. */
function center(cell: number): number {
  return (cell + 0.5) * CELL;
}

function newRound(): Round {
  return { game: newGame(), phase: 'ready', record: loadRecord('mole'), newRecord: false };
}
