import * as Phaser from 'phaser';
import { addNightSky } from '../boards';
import { bossSheet, loadArt, sceneryImage, SMALL } from '../hornet/art';
import { LEVELS, levelOf, type FoeKind } from '../hornet/levels';
import {
  BEAM,
  BOSS_FALL,
  bossParts,
  buy,
  HEIGHT,
  isBeamOn,
  isCleared,
  isGateOpen,
  isOver,
  MAX_LEVEL,
  moveTo,
  newGame,
  offered,
  tick,
  UPGRADES,
  type Boss,
  type Game,
  type GameEvent,
  type Upgrade,
} from '../hornet/rules';
import { HornetSound } from '../hornet/sound';
import { COMMON, GAME_NAMES, t, type Words } from '../language';
import { addButton, addLabel, addPlate, addTitle, fitText, pressable, TEXT_COLORS } from '../race/ui';
import { loadRecord, saveRecord } from '../records';
import { fitScreen } from '../screen';
import { addCaption, addCounter, addFooter, onResize } from '../ui';

/** Szerokość świata na pionowym ekranie. W poziomie zależy od proporcji ekranu. */
const TALL_WIDTH = 1120;
/** Statek rusza się trochę szybciej niż palec, więc nie trzeba sięgać do brzegów ekranu. */
const DRAG = 1.3;
const KEY_SPEED = 950;
/** Krótkie dotknięcie bez przesuwania kupuje ulepszenie. */
const TAP = { move: 22, time: 230 };
/** Przez tyle od pokazania okienka klawisze nic nie robią, żeby nikt nie pominął go przypadkiem. */
const BOX_DELAY = 700;

const UPGRADE_NAMES: Record<Upgrade, Words> = {
  speed: { en: 'Speed', pl: 'Silnik' },
  guns: { en: 'Guns', pl: 'Działa' },
  side: { en: 'Side', pl: 'Boki' },
  homing: { en: 'Missiles', pl: 'Rakiety' },
  plasma: { en: 'Plasma', pl: 'Plazma' },
  shield: { en: 'Shield', pl: 'Tarcza' },
};

/** Ile klatek ma animacja i ile ich leci w sekundzie. */
const FOE_FRAMES: Record<FoeKind, { image: string; frames: number; speed: number; scale?: number }> = {
  scout: { image: 'scout', frames: 8, speed: 11 },
  dart: { image: 'dart', frames: 6, speed: 9 },
  spinner: { image: 'spinner', frames: 6, speed: 16 },
  mine: { image: 'mine', frames: 6, speed: 6 },
  turret: { image: 'turret', frames: 1, speed: 0 },
  gunship: { image: 'gunship', frames: 2, speed: 9 },
  rock: { image: 'rock', frames: 12, speed: 7 },
  pebble: { image: 'rock', frames: 12, speed: 13, scale: 0.5 },
  seeker: { image: 'seeker', frames: 6, speed: 12 },
  pod: { image: 'pod', frames: 6, speed: 10 },
};
const BULLET_FRAMES = { orb: 2, bolt: 1, fire: 4 };

type Phase = 'ready' | 'playing' | 'paused' | 'cleared' | 'over';

interface Round {
  game: Game;
  phase: Phase;
  record: number;
  newRecord: boolean;
  /** Czy gracz kupił już coś w tej grze. Do tego czasu widać podpowiedź. */
  hasBought: boolean;
}

/** Kosmiczna strzelanka: statek leci w prawo, sam strzela, a gracz nim kieruje i kupuje ulepszenia za kapsuły. */
export class HornetScene extends Phaser.Scene {
  private round!: Round;
  private isWide = false;
  /** Gdzie na ekranie leży świat gry i ile pikseli ma jego jednostka. */
  private view = { top: 0, unit: 1 };
  private world!: Phaser.GameObjects.Container;
  private plans: { tile: Phaser.GameObjects.TileSprite; speed: number }[] = [];
  private specks: { image: Phaser.GameObjects.Image; speed: number }[] = [];
  private pools: Record<'foes' | 'barrels' | 'bullets' | 'shots' | 'capsules' | 'boss', Phaser.GameObjects.Image[]> = { foes: [], barrels: [], bullets: [], shots: [], capsules: [], boss: [] };
  private layers!: Record<'back' | 'foes' | 'shots' | 'ship' | 'bullets' | 'effects', Phaser.GameObjects.Container>;
  private ship!: Phaser.GameObjects.Image;
  private flame!: Phaser.GameObjects.Image;
  private shield!: Phaser.GameObjects.Image;
  private beam!: Phaser.GameObjects.Graphics;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private tilt = 2;
  private scoreText!: Phaser.GameObjects.Text;
  private recordText!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private lives: Phaser.GameObjects.Image[] = [];
  private bar!: Phaser.GameObjects.Container;
  private barState = '';
  private bossBar!: { all: Phaser.GameObjects.Container; fill: Phaser.GameObjects.Rectangle };
  private effects: HornetSound | null = null;
  private steering: { id: number; x: number; y: number; lastX: number; lastY: number; since: number; moved: boolean } | null = null;
  private keys = new Set<string>();
  private shownAt = 0;
  private nextBoom = 0;

  constructor() {
    super('hornet');
  }

  /** Bez danych zaczyna nową grę, a z nimi rysuje od nowa tę, która trwa. */
  init(data: Partial<Round>): void {
    this.round = data.game ? (data as Round) : newRound();
    this.steering = null;
    this.keys.clear();
    this.plans = [];
    this.specks = [];
    this.pools = { foes: [], barrels: [], bullets: [], shots: [], capsules: [], boss: [] };
    this.barState = '';
    this.nextBoom = 0;
  }

  preload(): void {
    this.isWide = fitScreen(this, true);
    addCaption(this, this.scale.width / 2, this.scale.height / 2, t({ en: 'Loading...', pl: 'Wczytuję...' }), 56);
    loadArt(this, this.round.game.level);
  }

  create(): void {
    this.children.removeAll(true);
    this.shownAt = this.time.now;
    const { width, height } = this.scale;
    const { game, phase } = this.round;
    const unit = this.isWide ? height / HEIGHT : width / TALL_WIDTH;
    this.view = { unit, top: this.isWide ? 0 : Math.round(262 + (height - 1920) * 0.3) };
    game.width = width / unit;
    moveTo(game, game.ship.toX, game.ship.toY);

    if (!this.isWide) addNightSky(this);
    this.addWorld();
    if (!this.isWide) this.coverOutside();
    this.addHud();
    this.effects = HornetSound.create(this);
    if (phase === 'playing') {
      if (!game.time) this.announce();
    } else this.addBox();
    this.drawGame(0);
    this.addControls();

    // Więcej palców naraz: jeden prowadzi, a drugi może kupować.
    if (this.input.manager.pointersTotal < 3) this.input.addPointer(3 - this.input.manager.pointersTotal);
    const pause = () => this.show(this.round.phase === 'playing' ? 'paused' : this.round.phase);
    onResize(this, pause);
    this.game.events.on(Phaser.Core.Events.HIDDEN, pause);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.HIDDEN, pause);
      this.input.manager.canvas.style.cursor = 'default';
    });
  }

  override update(_time: number, delta: number): void {
    const { game, phase } = this.round;
    if (phase !== 'playing') return;
    // Po przycięciu telefonu gra zwalnia, zamiast przeskakiwać.
    const seconds = Math.min(delta, 40) / 1000;
    this.steerByKeys(seconds);
    // Dwa krótsze kroki, żeby szybkie strzały nie przelatywały przez małych wrogów.
    for (let i = 0; i < 2; i++) tick(game, seconds / 2);
    for (const event of game.events.splice(0)) this.react(event);
    if (game.won !== null && game.boss) this.blowUp(game.boss, game.won);
    this.saveRecord();
    if (isCleared(game)) {
      saveRecord('hornetLevel', Math.max(loadRecord('hornetLevel'), game.level + 1));
      this.effects?.cleared();
      this.show('cleared');
    } else if (isOver(game)) this.show('over');
    else this.drawGame(seconds);
  }

  private saveRecord(): void {
    const { game, record } = this.round;
    if (game.score <= record) return;
    this.round.record = game.score;
    this.round.newRecord = true;
    // Od razu, żeby rekord nie przepadł po zamknięciu aplikacji w trakcie gry.
    saveRecord('hornet', game.score);
  }

  /** Zmienia etap gry i rysuje ekran od nowa. */
  private show(phase: Phase): void {
    this.round.phase = phase;
    this.scene.restart(this.round);
  }

  // Świat

  private addWorld(): void {
    const { game } = this.round;
    const { top, unit } = this.view;
    this.world = this.add.container(0, top).setScale(unit);
    const add = (plan: 'far' | 'near' | 'floor' | 'ceiling', speed: number) => {
      const key = sceneryImage(game.level, plan);
      if (!this.textures.exists(key)) return;
      const { height } = this.textures.get(key).getSourceImage();
      const tile = this.add.tileSprite(0, plan === 'floor' ? HEIGHT - height : 0, Math.ceil(game.width) + 2, height, key).setOrigin(0);
      // Na szerokim ekranie ta sama planeta nie może być widoczna dwa razy.
      if (plan === 'far') tile.setTileScale(Math.max(1, game.width / 1700));
      this.world.add(tile);
      this.plans.push({ tile, speed });
    };
    add('far', 0.08);
    add('near', 0.32);
    // Drobinki, które przelatują szybciej niż tło, dają wrażenie pędu.
    for (let i = 0; i < 26; i++) {
      const speed = 1.4 + Math.random() * 3;
      const image = this.add.image(Math.random() * game.width, Math.random() * HEIGHT, SMALL, 'spark-0').setScale(0.5 + speed * 0.55, 0.16).setAlpha(0.1 + speed * 0.06);
      this.world.add(image);
      this.specks.push({ image, speed });
    }
    const layer = () => {
      const container = this.add.container(0, 0);
      this.world.add(container);
      return container;
    };
    const back = layer();
    const foes = layer();
    add('floor', 1);
    add('ceiling', 1);
    this.layers = { back, foes, shots: layer(), ship: layer(), effects: layer(), bullets: layer() };

    this.flame = this.add.image(0, 0, SMALL, 'flame-0').setBlendMode(Phaser.BlendModes.ADD);
    this.ship = this.add.image(0, 0, SMALL, 'ship-2');
    this.shield = this.add.image(0, 0, SMALL, 'shield-0').setBlendMode(Phaser.BlendModes.ADD);
    this.layers.ship.add([this.flame, this.ship, this.shield]);
    this.beam = this.add.graphics();
    this.layers.back.add(this.beam);
    this.sparks = this.add.particles(0, 0, SMALL, {
      frame: 'spark-0',
      emitting: false,
      lifespan: { min: 250, max: 620 },
      speed: { min: 90, max: 560 },
      scale: { start: 0.75, end: 0 },
      blendMode: Phaser.BlendModes.ADD,
    });
    this.layers.effects.add(this.sparks);
    if (!this.anims.exists('hornet-boom')) {
      this.anims.create({ key: 'hornet-boom', frames: Array.from({ length: 14 }, (_, i) => ({ key: SMALL, frame: `boom-${i}` })), frameRate: 26 });
    }
  }

  /** W pionie świat zajmuje środek ekranu, więc to, co z niego wystaje, chowa się pod tłem. */
  private coverOutside(): void {
    const { width, height } = this.scale;
    const { top } = this.view;
    const bottom = top + HEIGHT * this.view.unit;
    const sky = `night-sky-${width}x${height}`;
    this.add.image(0, 0, sky).setOrigin(0).setCrop(0, 0, width, top);
    this.add.image(0, 0, sky).setOrigin(0).setCrop(0, bottom, width, height - bottom);
    this.add.graphics().fillStyle(0xa8b4f0).fillRect(0, top - 5, width, 5).fillStyle(0x3c5cb0).fillRect(0, bottom, width, 5);
  }

  private drawGame(seconds: number): void {
    const { game, record } = this.round;
    const { ship, powers, boss } = game;
    const now = this.time.now;
    for (const { tile, speed } of this.plans) tile.tilePositionX = game.distance * speed;
    for (const { image, speed } of this.specks) {
      image.x -= speed * 150 * seconds;
      if (image.x < -20) image.setPosition(game.width + 20, Math.random() * HEIGHT);
    }

    const frameOf = (name: string, frames: number, speed: number, time: number) => `${name}-${Math.floor(time * speed) % frames}`;
    this.fill('foes', game.foes, (image, foe) => {
      const { image: name, frames, speed, scale = 1 } = FOE_FRAMES[foe.kind];
      image.setFrame(frameOf(name, frames, speed, foe.age + foe.id)).setPosition(foe.x, foe.y).setScale(scale).setFlipY(foe.onCeiling);
      const way = Math.atan2(foe.vy, foe.vx);
      image.setRotation(foe.kind === 'seeker' ? way - Math.PI : 0);
      if (foe.kind === 'seeker' && Math.cos(way) > 0) image.setFlipY(true);
      flash(image, foe.hurt > 0, 0x646464);
    });
    this.fill('barrels', game.foes.filter(({ kind }) => kind === 'turret'), (image, { x, y, onCeiling }) => {
      const from = y + (onCeiling ? 14 : -14);
      image.setFrame('barrel-0').setPosition(x, from).setRotation(Math.atan2(ship.y - from, ship.x - x));
    });
    this.drawBoss(boss, now);
    this.fill('shots', game.shots, (image, shot) => {
      image.setFrame(shot.kind === 'plasma' ? frameOf('plasma', 4, 16, now / 1000) : `${shot.kind}-0`).setPosition(shot.x, shot.y).setRotation(Math.atan2(shot.vy, shot.vx));
    });
    this.fill('bullets', game.bullets, (image, { kind, x, y, vx, vy }) => {
      image.setFrame(frameOf(kind, BULLET_FRAMES[kind], 12, now / 1000)).setPosition(x, y).setRotation(kind === 'bolt' ? Math.atan2(vy, vx) : 0);
    });
    this.fill('capsules', game.capsules, (image, { x, y, age }) => {
      image.setFrame(frameOf('capsule', 6, 10, age)).setPosition(x, y + Math.sin(age * 4) * 5).setScale(1.1 + Math.sin(age * 7) * 0.06);
    });

    // Statek przechyla się, gdy leci w górę albo w dół.
    const isHere = ship.gone <= 0 && game.lives > 0;
    const lean = Phaser.Math.Clamp((ship.toY - ship.y) / 45, -2, 2);
    this.tilt += (2 - lean - this.tilt) * Math.min(1, seconds * 12);
    const isBlinking = ship.safe > 0 && game.won === null && now % 160 < 70;
    this.ship.setVisible(isHere).setPosition(ship.x, ship.y).setFrame(`ship-${Math.round(Phaser.Math.Clamp(this.tilt, 0, 4))}`).setAlpha(isBlinking ? 0.35 : 1);
    this.flame.setVisible(isHere).setFrame(frameOf('flame', 4, 20, now / 1000)).setPosition(ship.x - 96, ship.y + 2).setScale(0.95 + powers.speed * 0.12, 1.25);
    this.shield.setVisible(isHere && powers.shield > 0).setPosition(ship.x, ship.y).setAlpha(0.16 + powers.shield * 0.13 + Math.sin(now / 160) * 0.04).setScale(0.96);

    setWords(this.scoreText, `${game.score}`);
    setWords(this.recordText, `${Math.max(record, game.score)}`);
    this.lives.forEach((image, i) => image.setVisible(i < game.lives));
    this.drawBar();
    this.drawHint();
  }

  /** Ustawia obrazki według listy obiektów, a nadmiarowe chowa do następnego razu. */
  private fill<T>(name: keyof HornetScene['pools'], items: T[], draw: (image: Phaser.GameObjects.Image, item: T) => void): void {
    const pool = this.pools[name];
    const layer = name === 'barrels' ? this.layers.back : name === 'foes' || name === 'boss' ? this.layers.foes : name === 'bullets' ? this.layers.bullets : this.layers.shots;
    while (pool.length < items.length) {
      const image = this.add.image(0, 0, name === 'boss' ? bossSheet(levelOf(this.round.game.level).boss) : SMALL);
      layer.add(image);
      pool.push(image);
    }
    pool.forEach((image, i) => {
      image.setVisible(i < items.length);
      if (i < items.length) draw(image, items[i]!);
    });
  }

  private drawBoss(boss: Boss | null, now: number): void {
    const { game } = this.round;
    this.beam.clear();
    this.bossBar.all.setVisible(!!boss && boss.age > 2.5 && game.won === null);
    if (!boss) {
      this.fill('boss', [], () => {});
      return;
    }
    this.bossBar.fill.setScale(Math.max(0, boss.hp / boss.full), 1);
    const fade = game.won === null ? 1 : Phaser.Math.Clamp((BOSS_FALL - 0.6 - game.won) / 0.9, 0, 1);
    const shake = game.won === null ? 0 : Math.sin(now / 18) * 7;
    const isAngry = boss.hp < boss.full / 2;
    const parts: { frame: string; x: number; y: number; turn?: number; scale?: number; flip?: boolean }[] = [];
    const places = bossParts(game, boss);
    switch (boss.kind) {
      case 'crab':
        parts.push({ frame: `crab-${[0, 1, 2, 1][Math.floor(now / 170) % 4]}`, x: boss.x, y: boss.y });
        break;
      case 'wyrm':
        // Od ogona, bo głowa jest na wierzchu.
        for (let i = places.length - 1; i >= 0; i--) {
          const [part, other] = i ? [places[i - 1]!, places[i]!] : [places[0]!, places[1]!];
          const way = Math.atan2(part.y - other.y, part.x - other.x);
          parts.push({ frame: i ? 'segment-0' : 'wyrm-0', x: places[i]!.x, y: places[i]!.y, turn: way - Math.PI, scale: i ? places[i]!.r / 42 : 1, flip: Math.cos(way) > 0 });
        }
        break;
      case 'gate':
        parts.push({ frame: isGateOpen(boss) ? 'gate-1' : 'gate-0', x: boss.x, y: boss.y });
        break;
      case 'beast':
        parts.push({ frame: `beast-${boss.reload > 0.5 ? 0 : boss.volley % 34 < 4 ? 1 : 2}`, x: boss.x, y: boss.y });
        break;
      case 'eye':
        parts.push({ frame: isAngry ? 'eye-1' : 'eye-0', x: boss.x, y: boss.y });
        for (const { x, y } of places.slice(2)) parts.push({ frame: `guard-${Math.floor(now / 90) % 4}`, x, y });
        break;
    }
    this.fill('boss', parts, (image, { frame, x, y, turn = 0, scale = 1, flip = false }) => {
      image.setFrame(frame).setPosition(x + shake, y).setRotation(turn).setScale(scale).setFlipY(flip).setAlpha(fade);
      flash(image, boss.hurt > 0, 0x262626);
    });
    if (boss.beam) this.drawBeam(boss.x - 130, boss.beam.y, isBeamOn(boss), boss.beam.age);
  }

  private drawBeam(x: number, y: number, isOn: boolean, age: number): void {
    const { beam } = this;
    if (!isOn) {
      const part = age / BEAM.aim;
      beam.fillStyle(0xff4c6c, 0.25 + 0.5 * part * (Math.sin(age * 40) * 0.5 + 0.5)).fillRect(0, y - 2 - part * 3, x, 4 + part * 6);
      beam.fillStyle(0xffe0a0, 0.8).fillCircle(x, y, 8 + part * 30);
      return;
    }
    const wide = BEAM.half * Math.min(1, (age - BEAM.aim) * 12, (BEAM.aim + BEAM.fire - age) * 8) * (1 + Math.sin(age * 70) * 0.08);
    for (const [size, color, alpha] of [[1.5, 0xff2c6c, 0.3], [1, 0xff5c5c, 0.75], [0.7, 0xffc078, 0.9], [0.4, 0xffffff, 1]] as const) {
      beam.fillStyle(color, alpha).fillRect(0, y - wide * size, x, wide * size * 2).fillCircle(x, y, wide * size * 1.25);
    }
  }

  // Zdarzenia

  /** Dźwięk, wybuchy i napisy do tego, co właśnie się stało. */
  private react(event: GameEvent): void {
    const { game } = this.round;
    this.effects?.play(event);
    switch (event.type) {
      case 'boom':
        this.explode(event.x, event.y, event.size);
        if (event.size > 60) this.cameras.main.shake(160, 0.005);
        if (event.points >= 1000) this.float(event.x, event.y, `${event.points}`, 54);
        break;
      case 'hit':
        this.sparks.setParticleTint(0xffe8a0);
        this.sparks.emitParticleAt(event.x, event.y, 2);
        break;
      case 'clink':
        this.sparks.setParticleTint(0x9cd8ff);
        this.sparks.emitParticleAt(event.x, event.y, 2);
        break;
      case 'capsule':
        this.glow(event.x, event.y, 0x50ffd8, 1.1, 260);
        break;
      case 'bonus':
        this.float(event.x, event.y, `+${event.points}`, 54);
        break;
      case 'upgrade':
        this.float(game.ship.x, game.ship.y - 70, `${t(UPGRADE_NAMES[event.upgrade])}!`, 62);
        this.glow(game.ship.x, game.ship.y, 0x70e8ff, 2, 380);
        break;
      case 'shield':
        this.glow(event.x, event.y, 0x58d8ff, 2.6, 420);
        this.cameras.main.shake(150, 0.006);
        break;
      case 'lost':
        this.explode(event.x, event.y, 95);
        this.glow(event.x, event.y, 0xffe0b0, 5, 500);
        this.cameras.main.shake(380, 0.012);
        break;
      case 'life':
        this.float(game.ship.x, game.ship.y - 90, t({ en: 'Extra ship!', pl: 'Dodatkowy statek!' }), 62);
        break;
      case 'warning': {
        const { bossName } = levelOf(game.level);
        this.banner(t({ en: 'Warning!', pl: 'Uwaga!' }), t(bossName), 2600, true);
        break;
      }
      case 'bossDown':
        this.cameras.main.shake(900, 0.012);
        this.cameras.main.flash(260, 255, 255, 255);
        break;
    }
  }

  private explode(x: number, y: number, size: number): void {
    const fire = this.add.sprite(x, y, SMALL, 'boom-0').setScale(size / 52).setRotation(Math.random() * 6.3);
    this.layers.effects.add(fire);
    fire.play('hornet-boom').once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => fire.destroy());
    this.glow(x, y, 0xffa858, size / 30, 260);
    this.sparks.setParticleTint(0xffc060);
    this.sparks.emitParticleAt(x, y, Math.min(18, Math.round(size / 5)));
  }

  /** Pokonany boss wybucha po kawałku, a na koniec cały. */
  private blowUp(boss: Boss, time: number): void {
    if (time < this.nextBoom || time > BOSS_FALL - 0.5) return;
    this.nextBoom = time + 0.13;
    const isLast = time > BOSS_FALL - 1;
    const parts = bossParts(this.round.game, boss);
    const { x, y, r } = parts[Math.floor(Math.random() * parts.length)]!;
    const spot = () => (Math.random() - 0.5) * r * 1.7;
    this.explode(x + spot(), y + spot(), isLast ? 150 : 50 + Math.random() * 50);
    this.effects?.play({ type: 'boom', x, y, size: isLast ? 120 : 70, points: 0, kind: 'boss' });
  }

  private glow(x: number, y: number, color: number, scale: number, duration: number): void {
    const image = this.add.image(x, y, SMALL, 'glow-0').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setScale(scale).setAlpha(0.8);
    this.layers.effects.add(image);
    this.tweens.add({ targets: image, alpha: 0, scale: scale * 1.35, duration, onComplete: () => image.destroy() });
  }

  private float(x: number, y: number, words: string, size: number): void {
    const text = addCaption(this, 0, y, words, size, TEXT_COLORS.accent);
    text.setX(Phaser.Math.Clamp(x, text.width / 2 + 20, this.round.game.width - text.width / 2 - 20));
    this.layers.effects.add(text);
    this.tweens.add({ targets: text, y: y - 80, alpha: 0, delay: 350, duration: 600, onComplete: () => text.destroy() });
  }

  /** Wielki napis na środku, który sam znika. Ostrzeżenie miga. */
  private banner(title: string, words: string, duration: number, blinks = false): void {
    const { width } = this.round.game;
    const all = this.add.container(width / 2, HEIGHT * 0.4, [
      fitText(addTitle(this, 0, 0, title, 130, blinks ? 'silver' : 'teal'), width - 80),
      fitText(addCaption(this, 0, 112, words, 72, blinks ? '#ff9c8c' : TEXT_COLORS.plain), width - 80),
    ]);
    this.layers.effects.add(all);
    if (blinks) this.tweens.add({ targets: all, alpha: 0.25, duration: duration / 10, yoyo: true, repeat: 4 });
    this.tweens.add({ targets: all, alpha: 0, delay: duration, duration: 350, onComplete: () => all.destroy() });
  }

  private announce(): void {
    const { level } = this.round.game;
    this.banner(`${t(COMMON.level)} ${level}`, t(levelOf(level).name), 1700);
    this.effects?.ready();
  }

  // Napisy i przyciski

  private addHud(): void {
    const { width, height } = this.scale;
    const { game, record, phase } = this.round;
    const { top, unit } = this.view;
    const bottom = top + HEIGHT * unit;
    const livesAt = (x: number, y: number, size: number) => {
      this.lives = Array.from({ length: 6 }, (_, i) => this.add.image(x + i * size * 0.84, y, SMALL, 'ship-2').setScale(size / 176).setVisible(false));
    };
    if (this.isWide) {
      this.scoreText = addCounter(this, 130, 46, t(COMMON.score), game.score);
      this.recordText = addCounter(this, 350, 46, t(COMMON.record), record, TEXT_COLORS.accent);
      livesAt(510, 64, 92);
      if (phase === 'playing') addButton(this, { x: width - 140, y: 66, width: 220, height: 92, label: t(COMMON.pause), fontSize: 46, onPress: () => this.show('paused') });
      this.addBar(width / 2, height - 62, Math.min(1000, width - 120), 96);
      this.hint = addCaption(this, width / 2, height - 146, '', 46, TEXT_COLORS.accent);
    } else {
      const middle = width / 2;
      const spare = (top - 262) * 0.5;
      addTitle(this, middle, 70 + spare * 0.5, t(GAME_NAMES.hornet).replace('\n', ' '), 92);
      const y = 158 + spare;
      this.scoreText = addCounter(this, middle - 400, y, t(COMMON.score), game.score);
      addCounter(this, middle - 175, y, t(COMMON.level), game.level);
      addCaption(this, middle + 110, y, t({ en: 'Ships', pl: 'Statki' }), 50);
      livesAt(middle - 10, y + 60, 66);
      this.recordText = addCounter(this, middle + 400, y, t(COMMON.record), record, TEXT_COLORS.accent);
      this.addBar(middle, bottom + 96, width - 36, 150);
      const footerY = height - 90 - (height - 1920) * 0.2;
      this.hint = addCaption(this, middle, (bottom + 176 + footerY - 62) / 2, '', 52);
      const main = phase === 'playing' ? { label: t(COMMON.pause), onPress: () => this.show('paused') } : undefined;
      addFooter(this, null, footerY, { label: t(COMMON.otherGames), onPress: () => this.leave() }, main);
    }

    const length = Math.min(620, width * 0.5);
    const fill = this.add.rectangle(-length / 2, 0, length, 16, 0xff5c7c).setOrigin(0, 0.5);
    const name = addCaption(this, 0, 32, t(levelOf(game.level).bossName), 40);
    const frame = this.add.rectangle(0, 0, length + 10, 26, 0x0c0a24, 0.85).setStrokeStyle(3, 0xa8b4f0);
    this.bossBar = { all: this.add.container(this.isWide ? width / 2 + 120 : width / 2, top + 36, [frame, fill, name]).setVisible(false), fill };
  }

  /** Pasek ulepszeń. Cały jest przyciskiem, więc nie trzeba celować w pole. */
  private addBar(x: number, y: number, width: number, height: number): void {
    this.bar = this.add.container(x, y).setSize(width, height);
    pressable(this.bar, () => {
      if (this.round.phase === 'playing') this.purchase();
    });
  }

  /** Rysuje pasek od nowa tylko wtedy, gdy coś się na nim zmieniło. */
  private drawBar(): void {
    const { powers, cursor } = this.round.game;
    const state = `${cursor} ${UPGRADES.map((name) => powers[name]).join()}`;
    if (state === this.barState) return;
    this.barState = state;
    this.bar.removeAll(true);
    const { width, height } = this.bar;
    const step = width / UPGRADES.length;
    UPGRADES.forEach((name, i) => {
      const isChosen = i === cursor;
      const isFull = powers[name] >= MAX_LEVEL[name];
      const plate = addPlate(this, 0, 0, step - 8, height, isChosen ? 'bright' : isFull ? 'chosen' : 'quiet');
      const label = fitText(addLabel(this, 0, -height * 0.14, t(UPGRADE_NAMES[name]), height > 120 ? 46 : 42, isChosen ? TEXT_COLORS.dark : powers[name] ? TEXT_COLORS.plain : TEXT_COLORS.soft), step - 26);
      const pips = this.add.graphics();
      const most = MAX_LEVEL[name];
      for (let pip = 0; pip < most; pip++) {
        const isOn = pip < powers[name];
        pips.fillStyle(isOn ? (isChosen ? 0x0c5464 : 0x5cf0d8) : isChosen ? 0x3cb0a8 : 0x3c386c).fillRoundedRect((pip - most / 2) * 27 + 3, height * 0.17, 21, 13, 4);
      }
      const cell = this.add.container((i - (UPGRADES.length - 1) / 2) * step, 0, [plate, label, pips]);
      this.bar.add(cell);
      if (isChosen) {
        cell.setScale(1.14);
        this.tweens.add({ targets: cell, scale: 1, duration: 200, ease: 'Back.easeOut' });
        const glow = this.add.image(0, 0, plate.texture.key).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
        cell.addAt(glow, 1);
        this.tweens.add({ targets: glow, alpha: 0.4, duration: 360, yoyo: true, repeat: -1 });
      }
    });
  }

  private drawHint(): void {
    const { game, phase, hasBought } = this.round;
    const hasTouch = this.sys.game.device.input.touch;
    const upgrade = offered(game);
    let words = '';
    if (phase === 'playing') {
      const press = hasTouch ? t({ en: 'Tap to buy', pl: 'Dotknij, by kupić' }) : t({ en: 'Click to buy', pl: 'Kliknij, by kupić' });
      if (upgrade && (!hasBought || !this.isWide)) words = `${press}: ${t(UPGRADE_NAMES[upgrade])}`;
      else if (!upgrade && !this.isWide) words = hasTouch ? t({ en: 'Slide your finger anywhere', pl: 'Przesuwaj palcem gdziekolwiek' }) : t({ en: 'The ship follows your mouse', pl: 'Statek leci za myszą' });
    }
    setWords(this.hint, words);
  }

  /** Okienko przed grą, w przerwie i po niej. */
  private addBox(): void {
    const { phase, game, newRecord } = this.round;
    const { width } = this.scale;
    const { top, unit } = this.view;
    const x = width / 2;
    const y = top + HEIGHT * unit * 0.45;
    const size = { width: Math.min(1000, width - 60), height: phase === 'ready' ? 690 : 500 };
    this.add.rectangle(x, top + (HEIGHT * unit) / 2, width, HEIGHT * unit, 0x05040f, 0.45);
    addPlate(this, x, y, size.width, size.height, 'quiet');
    const up = y - size.height / 2;
    const level = levelOf(game.level);
    const titles: Record<Exclude<Phase, 'playing'>, string> = {
      ready: t(GAME_NAMES.hornet).replace('\n', ' '),
      paused: t(COMMON.pause),
      cleared: t({ en: 'Victory!', pl: 'Zwycięstwo!' }),
      over: t(newRecord ? { en: 'New record!', pl: 'Nowy rekord!' } : COMMON.gameOver),
    };
    const isLastLevel = game.level % LEVELS.length === 0;
    const words: Record<Exclude<Phase, 'playing'>, string> = {
      ready: `${t(COMMON.level)} ${game.level}: ${t(level.name)}`,
      paused: `${t(COMMON.level)} ${game.level}: ${t(level.name)}`,
      cleared: isLastLevel
        ? t({ en: 'The galaxy is safe! Another lap, only harder?', pl: 'Galaktyka ocalona! Jeszcze raz, ale trudniej?' })
        : `${t(level.bossName)} ${t({ en: 'is destroyed', pl: 'pokonany' })}. ${t({ en: 'Next', pl: 'Dalej' })}: ${t(levelOf(game.level + 1).name)}`,
      over: `${t(COMMON.score)}: ${game.score}`,
    };
    const shown = phase as Exclude<Phase, 'playing'>;
    fitText(addTitle(this, x, up + 105, titles[shown], 120, 'teal'), size.width - 80);
    fitText(addCaption(this, x, up + 220, words[shown], 58), size.width - 80);
    if (phase === 'ready') {
      const help = this.sys.game.device.input.touch
        ? t({ en: 'Slide your finger to fly. The ship fires by itself.\nCapsules move the light on the bar below.\nTap to buy the glowing upgrade.', pl: 'Przesuwaj palcem, a statek poleci i sam strzela.\nKapsuły przesuwają światło na pasku poniżej.\nDotknij, by kupić podświetlone ulepszenie.' })
        : t({ en: 'The ship follows your mouse and fires by itself.\nCapsules move the light on the bar below.\nClick to buy the glowing upgrade.', pl: 'Statek leci za myszą i sam strzela.\nKapsuły przesuwają światło na pasku poniżej.\nKliknij, by kupić podświetlone ulepszenie.' });
      fitText(addLabel(this, x, up + 375, help, 50, TEXT_COLORS.soft), size.width - 80);
    }
    const labels = { ready: { en: 'Start!', pl: 'Start!' }, paused: COMMON.resume, cleared: { en: 'Next level', pl: 'Następny poziom' }, over: COMMON.playAgain };
    const buttons = [{ label: t(labels[shown]), highlighted: true, onPress: () => this.pressMain() }];
    // Kto zaczyna od dalszego poziomu, może wrócić na początek.
    const canRestart = phase === 'over' || phase === 'ready';
    if (canRestart && game.level > 1) buttons.unshift({ label: t({ en: 'From level 1', pl: 'Od poziomu 1' }), highlighted: false, onPress: () => this.begin(newRound(1)) });
    // W pionie powrót do menu jest na dole ekranu.
    if (this.isWide) buttons.unshift({ label: t(COMMON.otherGames), highlighted: false, onPress: () => this.leave() });
    const step = Math.min(480, (size.width - 50) / buttons.length);
    buttons.forEach((button, i) => addButton(this, { ...button, x: x + (i - (buttons.length - 1) / 2) * step, y: y + size.height / 2 - 105, width: step - 24 }));
  }

  private pressMain(): void {
    const { phase, game } = this.round;
    if (phase === 'over') this.begin(newRound(game.level));
    else if (phase === 'cleared') this.begin(newRound(game.level + 1, game));
    else this.show('playing');
  }

  private begin(round: Round): void {
    this.scene.restart({ ...round, phase: 'playing' });
  }

  /** W poziomie w trakcie gry w rogu jest pauza. */
  get isCornerTaken(): boolean {
    return this.isWide && this.round.phase === 'playing';
  }

  private leave(): void {
    this.scene.start('title');
  }

  // Sterowanie

  private purchase(): void {
    if (!offered(this.round.game)) return;
    if (buy(this.round.game)) this.round.hasBought = true;
  }

  private addControls(): void {
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer, touched: Phaser.GameObjects.GameObject[]) => {
      if (touched.length || this.round.phase !== 'playing') return;
      // Kliknięcie myszą albo dotknięcie drugim palcem kupuje od razu.
      if (!pointer.wasTouch || this.steering) {
        this.purchase();
        return;
      }
      const { worldX: x, worldY: y } = pointer;
      this.steering = { id: pointer.id, x, y, lastX: x, lastY: y, since: this.time.now, moved: false };
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => this.steer(pointer));
    const release = (pointer: Phaser.Input.Pointer) => {
      const { steering } = this;
      if (steering?.id !== pointer.id) return;
      this.steering = null;
      if (!steering.moved && this.time.now - steering.since < TAP.time) this.purchase();
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => this.pressKey(event));
    this.input.keyboard?.on('keyup', ({ code }: KeyboardEvent) => this.keys.delete(code));
  }

  /** Mysz prowadzi statek sama, bez klikania, a palec przesuwa go o tyle, o ile się ruszy. */
  private steer({ id, worldX, worldY, wasTouch }: Phaser.Input.Pointer): void {
    const { game, phase } = this.round;
    if (phase !== 'playing') return;
    const { unit, top } = this.view;
    if (!wasTouch) {
      moveTo(game, worldX / unit, (worldY - top) / unit);
      return;
    }
    const { steering } = this;
    if (steering?.id !== id) return;
    if (Math.hypot(worldX - steering.x, worldY - steering.y) > TAP.move) steering.moved = true;
    moveTo(game, game.ship.toX + ((worldX - steering.lastX) / unit) * DRAG, game.ship.toY + ((worldY - steering.lastY) / unit) * DRAG);
    [steering.lastX, steering.lastY] = [worldX, worldY];
  }

  private steerByKeys(seconds: number): void {
    const has = (...codes: string[]) => Number(codes.some((code) => this.keys.has(code)));
    const [x, y] = [has('ArrowRight', 'KeyD') - has('ArrowLeft', 'KeyA'), has('ArrowDown', 'KeyS') - has('ArrowUp', 'KeyW')];
    if (!x && !y) return;
    const { game } = this.round;
    const way = (KEY_SPEED * seconds) / Math.hypot(x, y);
    moveTo(game, game.ship.toX + x * way, game.ship.toY + y * way);
  }

  private pressKey({ code, repeat }: KeyboardEvent): void {
    this.keys.add(code);
    if (repeat) return;
    const { phase } = this.round;
    if (code === 'Escape' || code === 'KeyP') {
      if (phase === 'playing') this.show('paused');
      else if (phase === 'paused') this.show('playing');
    } else if (code === 'Space' || code === 'Enter') {
      if (phase === 'playing') this.purchase();
      else if (this.time.now - this.shownAt > BOX_DELAY) this.pressMain();
    }
  }
}

/** Trafiony obiekt na chwilę jaśnieje. Boss tylko trochę, bo trafia się go bez przerwy. */
function flash(image: Phaser.GameObjects.Image, isHurt: boolean, light: number): void {
  if (isHurt) image.setTint(light).setTintMode(Phaser.TintModes.ADD);
  else if (image.isTinted) image.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
}

/** Zmiana napisu rysuje go od nowa, więc tylko wtedy, gdy naprawdę jest inny. */
function setWords(text: Phaser.GameObjects.Text, words: string): void {
  if (text.text !== words) text.setText(words);
}

/** Z menu gra zaczyna się od najwyższego poziomu, do którego gracz doszedł. Po przejściu poziomu zostają punkty, statki i broń. */
function newRound(level = Math.max(1, loadRecord('hornetLevel')), before?: Game): Round {
  const carried = before && { score: before.score, lives: before.lives, powers: before.powers, cursor: before.cursor, nextLife: before.nextLife };
  return { game: newGame(level, TALL_WIDTH, carried), phase: 'ready', record: loadRecord('hornet'), newRecord: false, hasBought: !!before };
}
