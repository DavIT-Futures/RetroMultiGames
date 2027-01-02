import * as Phaser from 'phaser';
import { addBoard, addNightSky } from '../boards';
import {
  BRICK_COLORS,
  brickFrame,
  BRICKS_IMAGE,
  capsuleFrame,
  CAPSULES_IMAGE,
  drawBrickArt,
  GLOW_IMAGE,
  PADDLE_IMAGE,
  PADDLE_WIDE_IMAGE,
  SHARD_IMAGE,
} from '../bricks/art';
import { levelOf } from '../bricks/levels';
import {
  ballSpeed,
  BRICK,
  brickPlace,
  HEIGHT,
  isCleared,
  isOver,
  launch,
  movePaddle,
  newGame,
  PADDLE,
  RADIUS,
  tick,
  WIDTH,
  type Game,
  type GameEvent,
  type Power,
} from '../bricks/rules';
import { BrickSound } from '../bricks/sound';
import { COMMON, GAME_NAMES, t, type Words } from '../language';
import { addTitle, TEXT_COLORS } from '../race/ui';
import { loadRecord, saveRecord } from '../records';
import { besideBoard, PANEL, type SidePanel } from '../sidePanel';
import { BALL_FRAMES, paintBall } from '../title/ball';
import { addCaption, addCounter, addFooter, onResize } from '../ui';

const BALL_SIZE = 2 * RADIUS + 4;
/** Paletka rusza się trochę szybciej niż palec, więc nie trzeba sięgać do brzegów ekranu. */
const DRAG = 1.25;
/** Paletka na klawiszach, w jednostkach na sekundę. */
const KEY_SPEED = 1150;
/** Przesunięcie palca, od którego to już nie jest dotknięcie. */
const TAP_MOVE = 24;
/** Przez tyle od przejścia poziomu dotknięcia nic nie robią, żeby nikt nie pominął go przypadkiem. */
const CLEARED_TIME = 900;
const LEVEL_BONUS = 1000;
/** Cień leży daleko od kuli, jak w demie z dawnej Amigi. */
const SHADOW = { x: 20, y: 26 };

const POWER_NAMES: Record<Power, Words> = {
  wide: { en: 'Wide paddle!', pl: 'Szeroka paletka!' },
  balls: { en: 'Three balls!', pl: 'Trzy kule!' },
  slow: { en: 'Slow motion!', pl: 'Zwolnienie!' },
  fire: { en: 'Fireball!', pl: 'Ognista kula!' },
  life: { en: 'Extra ball!', pl: 'Dodatkowa kula!' },
};

type Phase = 'ready' | 'playing' | 'paused' | 'cleared' | 'over';

interface Round {
  game: Game;
  phase: Phase;
  record: number;
  newRecord: boolean;
}

/** Biało-czerwona kula z ekranu startowego rozbija cegły, a gracz odbija ją paletką. */
export class BricksScene extends Phaser.Scene {
  private round!: Round;
  /** Panel obok planszy w poziomym oknie. W pionie null. */
  private side: SidePanel | null = null;
  private place = { left: 0, top: 0 };
  private bricks: (Phaser.GameObjects.Image | null)[] = [];
  private balls: { image: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Ellipse; glow: Phaser.GameObjects.Image }[] = [];
  private capsules: Phaser.GameObjects.Image[] = [];
  private brickShadows!: Phaser.GameObjects.Graphics;
  private paddle!: Phaser.GameObjects.Image;
  private shards!: Phaser.GameObjects.Particles.ParticleEmitter;
  private layer!: Phaser.GameObjects.Container;
  private scoreText!: Phaser.GameObjects.Text;
  private recordText!: Phaser.GameObjects.Text;
  private speechText!: Phaser.GameObjects.Text;
  private lives: Phaser.GameObjects.Image[] = [];
  private effects: BrickSound | null = null;
  private spin = 0;
  private shownAt = 0;
  /** Dotknięcie planszy: skąd ruszył palec i czy kula już wtedy czekała na start. */
  private gesture: { x: number; y: number; lastX: number; moved: boolean; wasHeld: boolean } | null = null;
  private keys: Record<'left' | 'right', boolean> = { left: false, right: false };

  constructor() {
    super('bricks');
  }

  /** Bez danych zaczyna nową grę, a z nimi rysuje od nowa tę, która trwa. */
  init(data: Partial<Round>): void {
    this.round = data.game ? (data as Round) : newRound();
    this.gesture = null;
    this.keys = { left: false, right: false };
    this.balls = [];
    this.capsules = [];
  }

  create(): void {
    this.shownAt = this.time.now;
    this.side = besideBoard(this, { width: WIDTH, height: HEIGHT });
    const spare = this.scale.height - 1920;
    this.place = this.side ?? { left: Math.round((this.scale.width - WIDTH) / 2), top: Math.round(318 + spare * 0.4) };
    drawBrickArt(this);
    addNightSky(this);
    this.addHeader();
    this.addPlayfield();
    this.addSpeech();
    this.addFooter();
    this.effects = BrickSound.create(this);
    this.drawGame();
    this.addControls();

    onResize(this, () => this.pauseOrRedraw());
    const pause = () => this.pauseOrRedraw();
    this.game.events.on(Phaser.Core.Events.HIDDEN, pause);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(Phaser.Core.Events.HIDDEN, pause));
  }

  override update(_time: number, delta: number): void {
    const { game, phase } = this.round;
    if (phase !== 'playing') return;
    // Po przycięciu telefonu gra zwalnia, zamiast przeskakiwać.
    const seconds = Math.min(delta, 34) / 1000;
    const way = Number(this.keys.right) - Number(this.keys.left);
    if (way) movePaddle(game, game.paddle + way * KEY_SPEED * seconds);
    tick(game, seconds);
    this.spin = (this.spin + (game.held ? 0 : (ballSpeed(game) * seconds) / 420)) % 1;
    const events = game.events.splice(0);
    for (const event of events) this.react(event);
    if (events.some(({ type }) => type === 'broken')) this.drawBrickShadows();
    this.saveRecord();
    if (isCleared(game)) {
      game.score += LEVEL_BONUS * Math.min(3, Math.ceil(game.level / 4));
      this.saveRecord();
      saveRecord('bricksLevel', Math.max(loadRecord('bricksLevel'), game.level + 1));
      this.effects?.cleared();
      this.show('cleared');
    } else if (isOver(game)) this.show('over');
    else this.drawGame();
  }

  private saveRecord(): void {
    const { game, record } = this.round;
    if (game.score <= record) return;
    this.round.record = game.score;
    this.round.newRecord = true;
    // Od razu, żeby rekord nie przepadł po zamknięciu aplikacji w trakcie gry.
    saveRecord('bricks', game.score);
  }

  /** Dźwięk, odłamki i napisy do tego, co właśnie się stało. */
  private react(event: GameEvent): void {
    this.effects?.play(event);
    switch (event.type) {
      case 'broken': {
        const { x, y } = middleOf(event.index);
        this.bricks[event.index]?.destroy();
        this.bricks[event.index] = null;
        this.shards.setParticleTint(BRICK_COLORS[event.kind]);
        this.shards.emitParticleAt(x, y, 7);
        this.flash(x, y, BRICK_COLORS[event.kind], 1.3, 220);
        // Małe liczby przy każdej cegle zasłaniałyby planszę, więc widać tylko dłuższe serie.
        if (event.combo >= 5 && event.combo % 5 === 0) this.float(x, y, `x${event.combo}`, 64);
        break;
      }
      case 'hit': {
        const image = this.bricks[event.index];
        const brick = this.round.game.bricks[event.index];
        if (!image || !brick) break;
        const { x, y } = middleOf(event.index);
        image.setFrame(brickFrame(brick.kind, brick.hits)).setPosition(x, y);
        this.tweens.add({ targets: image, y: y - 5, duration: 50, yoyo: true });
        this.flash(x, y, 0xffffff, 1, 160);
        break;
      }
      case 'boom': {
        const { x, y } = middleOf(event.index);
        this.flash(x, y, 0xffd8a0, 4.6, 380);
        this.cameras.main.shake(180, 0.006);
        break;
      }
      case 'power':
        this.float(this.round.game.paddle, PADDLE.y - 90, t(POWER_NAMES[event.power]), 62);
        break;
      case 'lost':
        this.gesture = null;
        this.cameras.main.shake(220, 0.008);
        break;
    }
  }

  private flash(x: number, y: number, color: number, scale: number, duration: number): void {
    const glow = this.add.image(x, y, GLOW_IMAGE).setTint(color).setBlendMode(Phaser.BlendModes.ADD).setScale(scale).setAlpha(0.8);
    this.layer.add(glow);
    this.tweens.add({ targets: glow, alpha: 0, scale: scale * 1.3, duration, onComplete: () => glow.destroy() });
  }

  private float(x: number, y: number, words: string, size: number): void {
    const text = addCaption(this, 0, y, words, size, TEXT_COLORS.accent);
    text.setX(Phaser.Math.Clamp(x, text.width / 2 + 10, WIDTH - text.width / 2 - 10));
    this.layer.add(text);
    this.tweens.add({ targets: text, y: y - 90, alpha: 0, delay: 250, duration: 650, onComplete: () => text.destroy() });
  }

  /** Zmienia etap gry i rysuje ekran od nowa. */
  private show(phase: Phase): void {
    this.round.phase = phase;
    this.scene.restart(this.round);
  }

  private pauseOrRedraw(): void {
    this.show(this.round.phase === 'playing' ? 'paused' : this.round.phase);
  }

  private addControls(): void {
    this.input.on('pointerdown', ({ worldX, worldY }: Phaser.Input.Pointer, touched: Phaser.GameObjects.GameObject[]) => {
      this.gesture = touched.length ? null : { x: worldX, y: worldY, lastX: worldX, moved: false, wasHeld: this.round.game.held };
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => this.steer(pointer));
    const release = () => this.release();
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    const press = (isDown: boolean) => (event: KeyboardEvent) => this.pressKey(event, isDown);
    this.input.keyboard?.on('keydown', press(true));
    this.input.keyboard?.on('keyup', press(false));
  }

  /** Mysz prowadzi paletkę sama, bez klikania, a palec przesuwa ją o tyle, o ile się ruszy. */
  private steer({ worldX, worldY, wasTouch, isDown }: Phaser.Input.Pointer): void {
    const { gesture } = this;
    const { game, phase } = this.round;
    const canMove = phase === 'playing' || phase === 'ready';
    if (!wasTouch) {
      if (canMove) movePaddle(game, worldX - this.place.left);
    } else if (gesture && isDown) {
      if (Math.hypot(worldX - gesture.x, worldY - gesture.y) > TAP_MOVE) gesture.moved = true;
      if (canMove) movePaddle(game, game.paddle + (worldX - gesture.lastX) * DRAG);
      gesture.lastX = worldX;
    }
    if (phase === 'ready') this.drawGame();
  }

  /** Puszczenie palca wystrzeliwuje kulę, więc jednym ruchem można ustawić paletkę i zacząć. */
  private release(): void {
    const { gesture } = this;
    this.gesture = null;
    if (!gesture) return;
    const { phase } = this.round;
    if (phase === 'playing') {
      if (gesture.wasHeld) launch(this.round.game);
    } else if (phase === 'ready' || !gesture.moved) this.pressBoard();
  }

  private pressBoard(): void {
    const { phase, game } = this.round;
    if (phase === 'over') return;
    if (phase === 'cleared') {
      if (this.time.now - this.shownAt > CLEARED_TIME) this.pressMainButton();
      return;
    }
    if (phase === 'ready') launch(game);
    this.show('playing');
  }

  private pressKey({ key, repeat }: KeyboardEvent, isDown: boolean): void {
    if (key === 'ArrowLeft') this.keys.left = isDown;
    else if (key === 'ArrowRight') this.keys.right = isDown;
    else if (!isDown || repeat) return;
    else if (key === 'Escape') {
      if (this.round.phase === 'playing') this.show('paused');
    } else if (key === ' ' || key === 'Enter') {
      if (this.round.phase === 'playing') launch(this.round.game);
      else if (this.round.phase === 'over') this.pressMainButton();
      else this.pressBoard();
    }
  }

  private pressMainButton(): void {
    const { phase, game } = this.round;
    if (phase === 'over') this.scene.restart(newRound(game.level));
    else if (phase === 'cleared') this.scene.restart(newRound(game.level + 1, game.score, game.lives));
    else this.show(phase === 'playing' ? 'paused' : 'playing');
  }

  /** Nazwa gry, punkty, poziom i kule, które zostały. */
  private addHeader(): void {
    const { side } = this;
    const { game, record } = this.round;
    const x = side?.x ?? this.scale.width / 2;
    const spare = this.scale.height - 1920;
    const titleY = side ? side.y + PANEL.title - 30 : 84 + spare * 0.2;
    addTitle(this, x, titleY, t(GAME_NAMES.bricks), side ? 112 : 104);

    const places = side
      ? { score: [-170, -310], record: [170, -310], level: [-170, -150], lives: [170, -150] }
      : { score: [-390, 0], level: [-150, 0], lives: [115, 0], record: [390, 0] };
    const from = side ? side.y : 184 + spare * 0.32;
    const at = (name: keyof typeof places) => [x + places[name][0]!, from + places[name][1]!] as const;
    this.scoreText = addCounter(this, ...at('score'), t(COMMON.score), game.score);
    this.recordText = addCounter(this, ...at('record'), t(COMMON.record), record, TEXT_COLORS.accent);
    addCounter(this, ...at('level'), t(COMMON.level), game.level);
    const [livesX, livesY] = at('lives');
    addCaption(this, livesX, livesY, t({ en: 'Balls', pl: 'Kule' }), 50);
    this.lives = Array.from({ length: 5 }, (_, i) => this.add.image(livesX + (i - 2) * 46, livesY + 58, paintBall(this, BALL_SIZE), 4).setDisplaySize(44, 44));
  }

  private addPlayfield(): void {
    const { left, top } = this.place;
    addBoard(this, { x: left, y: top, width: WIDTH, height: HEIGHT, columns: 12, rows: 15, border: 12, light: 0.36, lines: 0.2, checks: 0.03 });
    const { bricks } = this.round.game;
    this.brickShadows = this.add.graphics();
    // Wszystko na planszy liczy się od jej lewego górnego rogu.
    this.layer = this.add.container(left, top);
    this.layer.add(this.brickShadows);
    this.drawBrickShadows();
    this.bricks = bricks.map((brick, index) => {
      if (!brick) return null;
      const { x, y } = middleOf(index);
      const image = this.add.image(x, y, BRICKS_IMAGE, brickFrame(brick.kind, brick.hits));
      this.layer.add(image);
      return image;
    });
    this.shards = this.add.particles(0, 0, SHARD_IMAGE, {
      emitting: false,
      lifespan: { min: 350, max: 750 },
      speed: { min: 80, max: 420 },
      gravityY: 1100,
      rotate: { start: 0, end: 540 },
      scale: { start: 1, end: 0.3 },
      alpha: { start: 1, end: 0 },
    });
    this.paddle = this.add.image(0, 0, PADDLE_IMAGE);
    this.layer.add([this.shards, this.paddle]);
  }

  /** Cegły też rzucają cień na ścianę za sobą. */
  private drawBrickShadows(): void {
    this.brickShadows.clear().fillStyle(0x03030c, 0.45);
    this.round.game.bricks.forEach((brick, index) => {
      if (!brick) return;
      const x = brickPlace(index).x + SHADOW.x;
      this.brickShadows.fillRect(x, brickPlace(index).y + SHADOW.y, Math.min(BRICK.width, WIDTH - x), BRICK.height);
    });
  }

  private drawGame(): void {
    const { game, phase, record } = this.round;
    setWords(this.scoreText, `${game.score}`);
    setWords(this.recordText, `${Math.max(record, game.score)}`);
    this.lives.forEach((image, i) => image.setAlpha(i < game.lives ? 1 : 0.16));
    this.speak();

    // Gdy szeroka paletka zaraz się skończy, miga.
    const isWide = game.wide > 0;
    this.paddle.setTexture(isWide ? PADDLE_WIDE_IMAGE : PADDLE_IMAGE).setPosition(game.paddle, PADDLE.y + PADDLE.height / 2);
    this.paddle.setAlpha(isWide && game.wide < 2.5 && game.wide % 0.4 < 0.2 ? 0.6 : 1);

    // Skończony poziom i koniec gry pokazują pustą planszę bez kul.
    const balls = phase === 'cleared' || phase === 'over' ? [] : game.balls;
    while (this.balls.length < balls.length) this.balls.push(this.addBall());
    this.balls.forEach(({ image, shadow, glow }, i) => {
      const ball = balls[i];
      for (const part of [image, shadow, glow]) part.setVisible(!!ball);
      if (!ball) return;
      const isOnFire = game.fire > 0 && (game.fire > 1.5 || game.fire % 0.3 < 0.18);
      image.setPosition(ball.x, ball.y).setFrame(Math.floor(((ball.dx < 0 ? 1 - this.spin : this.spin) % 1) * BALL_FRAMES) % BALL_FRAMES);
      // Przy ramie cień chowa się pod kulę, a spadająca kula znika, zanim zasłoni ramę.
      shadow.setPosition(Math.min(WIDTH - RADIUS, ball.x + SHADOW.x), Math.min(HEIGHT - RADIUS, ball.y + SHADOW.y));
      const alpha = fadeAt(ball.y);
      image.setAlpha(alpha);
      shadow.setAlpha(alpha);
      glow.setPosition(ball.x, ball.y).setVisible(isOnFire).setScale(1.25 + Math.sin(this.time.now / 45) * 0.12);
    });

    while (this.capsules.length < game.capsules.length) this.capsules.push(this.addCapsule());
    this.capsules.forEach((image, i) => {
      const capsule = game.capsules[i];
      image.setVisible(!!capsule);
      if (capsule) image.setAlpha(fadeAt(capsule.y)).setPosition(capsule.x, capsule.y).setFrame(capsuleFrame(capsule.power)).setAngle(Math.sin(this.time.now / 180) * 7);
    });
  }

  private addBall() {
    const shadow = this.add.ellipse(0, 0, BALL_SIZE - 4, BALL_SIZE - 4, 0x03030c, 0.5);
    const glow = this.add.image(0, 0, GLOW_IMAGE).setTint(0xff7a28).setBlendMode(Phaser.BlendModes.ADD);
    const image = this.add.image(0, 0, paintBall(this, BALL_SIZE));
    // Cień leży na ścianie za cegłami.
    this.layer.addAt(shadow, 0);
    this.layer.add([glow, image]);
    return { image, shadow, glow };
  }

  private addCapsule(): Phaser.GameObjects.Image {
    const image = this.add.image(0, 0, CAPSULES_IMAGE);
    this.layer.add(image);
    return image;
  }

  private footerY(): number {
    return this.scale.height - 100 - (this.scale.height - 1920) * 0.2;
  }

  private addSpeech(): void {
    const { side } = this;
    const y = side ? side.y + 85 : (this.place.top + HEIGHT + 12 + this.footerY() - 62) / 2;
    const { phase } = this.round;
    this.speechText = addCaption(this, side?.x ?? this.scale.width / 2, y, '', 56, phase === 'over' || phase === 'cleared' ? TEXT_COLORS.accent : TEXT_COLORS.plain);
  }

  private speak(): void {
    setWords(this.speechText, this.speech());
  }

  private speech(): string {
    const { phase, game, newRecord } = this.round;
    const isSide = !!this.side;
    const hasTouch = this.sys.game.device.input.touch;
    // W panelu obok planszy jest mniej miejsca w poziomie, ale więcej w pionie.
    const two = (first: string, second: string) => `${first}${isSide ? '\n' : ' '}${second}`;
    switch (phase) {
      case 'ready':
        return two(`${t(levelOf(game.level).name)}.`, hasTouch ? t({ en: 'Slide, then let go!', pl: 'Przesuń i puść!' }) : t({ en: 'Click to start!', pl: 'Kliknij, by zacząć!' }));
      case 'playing':
        if (game.held) return hasTouch ? two(t({ en: 'Aim the paddle', pl: 'Ustaw paletkę' }), t({ en: 'and let go', pl: 'i puść palec' })) : two(t({ en: 'Aim the paddle', pl: 'Ustaw paletkę' }), t({ en: 'and click', pl: 'i kliknij' }));
        return hasTouch ? two(t({ en: 'Slide your finger', pl: 'Przesuwaj palcem' }), t({ en: 'anywhere', pl: 'gdziekolwiek' })) : two(t({ en: 'The paddle follows', pl: 'Paletka jedzie' }), t({ en: 'your mouse', pl: 'za myszą' }));
      case 'paused':
        return two(t({ en: 'Paused.', pl: 'Pauza.' }), t({ en: 'Tap to keep playing', pl: 'Dotknij, by grać dalej' }));
      case 'cleared':
        return two(t({ en: 'Wall down!', pl: 'Mur rozbity!' }), t({ en: 'Bravo!', pl: 'Brawo!' }));
      case 'over':
        return t(newRecord ? COMMON.gameOverRecord : COMMON.gameOver).replace('\n', isSide ? '\n' : ' ');
    }
  }

  private addFooter(): void {
    const { phase, game } = this.round;
    const menu = { label: t(COMMON.otherGames), onPress: () => this.scene.start('title') };
    const labels = {
      ready: { en: 'From level 1', pl: 'Od poziomu 1' },
      playing: COMMON.pause,
      paused: COMMON.resume,
      cleared: { en: 'Next level', pl: 'Następny poziom' },
      over: COMMON.playAgain,
    };
    const main = {
      label: t(labels[phase]),
      highlighted: phase !== 'playing' && phase !== 'ready',
      onPress: () => (phase === 'ready' ? this.scene.restart(newRound(1)) : this.pressMainButton()),
    };
    // Kto przeszedł właśnie poziom, niesie ze sobą punkty, więc nie może ich stracić przypadkowym przyciskiem.
    const canRestart = game.level > 1 && !game.score;
    addFooter(this, this.side, this.footerY(), menu, phase === 'ready' && !canRestart ? undefined : main);
  }
}

/** Od 1 do 0, gdy kula albo premia wypada dołem planszy. */
const fadeAt = (y: number) => Phaser.Math.Clamp((HEIGHT - y) / RADIUS, 0, 1);

const middleOf = (index: number) => {
  const { x, y } = brickPlace(index);
  return { x: x + BRICK.width / 2, y: y + BRICK.height / 2 };
};

/** Zmiana napisu rysuje go od nowa, więc tylko wtedy, gdy naprawdę jest inny. */
function setWords(text: Phaser.GameObjects.Text, words: string): void {
  if (text.text !== words) text.setText(words);
}

/** Z menu gra zaczyna się od najwyższego poziomu, do którego gracz doszedł. */
function newRound(level = Math.max(1, loadRecord('bricksLevel')), score = 0, lives = 3): Round {
  return { game: newGame(level, score, lives), phase: 'ready', record: loadRecord('bricks'), newRecord: false };
}
