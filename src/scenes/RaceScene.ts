import * as Phaser from 'phaser';
import { COMMON, t, type Words } from '../language';
import { PIXEL } from '../pixels';
import { CAR_DETAIL, carFrame, carImage, carPose, directionFrame, paintPortrait, portraitImage, SHADOW_IMAGE } from '../race/carArt';
import { chosenCar, finishRound, isAvailable, POINTS, rivalsFor } from '../race/championship';
import { MODELS, type CarModel } from '../race/garage';
import { GROUND_IMAGE, groundKey, heapSpots, isGroundReady, LAMP_REACH, lampSpots, paintGrowing } from '../race/ground';
import { ghostAt, ghostOf, GhostRecorder, saveGhost, type Ghost } from '../race/ghost';
import { BIG_FLAKE_IMAGE, HEAP_IMAGE, HEAPS, GLOW_IMAGE, paintGlow, paintSnow, SNOW_COVER, SNOW_IMAGE, BEAM_IMAGE, DROP_FRAMES, DROP_IMAGE, FILM_IMAGE, FLAME_FRAMES, FLAME_IMAGE, paintFilm, PUFF_FRAMES, PUFF_IMAGE, RAIN_IMAGE, roundButton } from '../race/hud';
import { loadOptions, VOLUMES, type RaceOptions } from '../race/options';
import { formatTime, loadResult, saveFinish } from '../race/results';
import {
  growthOf,
  drive,
  finishOrder,
  goesBackwards,
  newRace,
  playerLap,
  playerPosition,
  REAR_AXLE,
  REAR_WHEELS,
  type Car,
  type Controls,
  type Race,
  wheelSpot,
  LAPS,
} from '../race/rules';
import { RaceSound } from '../race/sound';
import { wearAt, wearKind } from '../race/wear';
import { bringsRain, bringsSnow, FENCE, heightAt, isOffRoad, isRaining, obstacleNames, rampAt, ROAD, sampleAt, type Obstacle, type Surface, type Track } from '../race/tracks';
import { DETAIL, imageSize, screenY, VIEW, viewHeight } from '../race/view';
import { randomFor } from '../race/relief';
import { findTrack, nextNewTrack, trackToRace, type Mode } from '../race/modes';
import { forecastText, surfaceName, weatherName } from '../race/conditions';
import { addButton, addLabel, addPlate, addTitle, fitText, TEXT_COLORS, TEXT_FONT, toneText, type Tone } from '../race/ui';
import { conditionsOf, isDark, lookOf, shadeTint, skyTint } from '../race/weather';
import { fitScreen } from '../screen';
import { COLORS } from '../theme';
import { onResize } from '../ui';

/** Jednostka trasy na ekranie. */
const UNIT = PIXEL * DETAIL;
/** Na poziomym ekranie w pionie mieści się mało drogi, więc kamera jest dalej. */
const WIDE_UNIT = UNIT * 0.8;
/** Najdalej tyle widać za brzegiem obrazka trasy. Leży tam jego lustrzane odbicie. */
const OUTSIDE = 60;
/** Okrągłe przyciski na trasie: strzałki, a nad nimi mniejsze do skrętu z dohamowaniem. */
const PADS: Record<RaceOptions['arrows'], { pad: number; tuck: number }> = {
  small: { pad: 196, tuck: 148 },
  medium: { pad: 236, tuck: 176 },
  large: { pad: 284, tuck: 212 },
};
const PAUSE = 128;
/** Ile kilometrów na godzinę pokazuje licznik na jednostkę prędkości i ile ma jego pasek. */
const KMH = 1.25;
const MILE = 1.609;
const FULL_SPEED = 260;
/** Odległość przycisków od brzegu ekranu. */
const EDGE = 36;
/** Okienko z wynikiem i przyciskami, gdy auta gracza nikt nie prowadzi. */
const BOX = { width: 1000, height: 420 };
/** Dłuższa klatka, na przykład po przycięciu, nie może przerzucić aut przez pół trasy. */
const MAX_FRAME = 50;
const COUNTDOWN = 3;
const SKIDS = 'race-skids';
const GROWING = 'race-growing-';
const growingName = (id: Track['id'], { kind, at, side }: Obstacle): string => `${GROWING}${id}-${kind}-${at.toFixed(4)}-${side}`;
/** Dno koleiny i wał obok niej w barwach nawierzchni. */
const RUTS: Partial<Record<Surface, { trench: number; rim: number }>> = {
  dirt: { trench: 0x342c26, rim: 0xf0e8dc },
  sand: { trench: 0x7c4414, rim: 0xffe8b8 },
  mud: { trench: 0x120a04, rim: 0x9c7c50 },
  snow: { trench: 0x5c78b0, rim: 0xffffff },
  dust: { trench: 0x1e1624, rim: 0xb0a0b0 },
  grass: { trench: 0x3c2814, rim: 0xa08858 },
};
/** Trasa, na której są teraz ślady opon. Zostają też na następne wyścigi na tej samej trasie. */
let skiddedTrack: string | null = null;

/** Kłęby dymu: ile naraz, jak długo żyją i co ile sekund wylatuje nowy. */
const PUFFS = 48;
const PUFF_LIFE = 0.7;
const PUFF_EVERY = 0.045;
/** Ghost: barwa, jak mocno go widać i jak blisko gracza zaczyna blednąć. */
const GHOST = { tint: 0x7cc4e8, alpha: 0.6, near: 26 };
/** Barwa smugi za autem z turbo. */
const BOOST_TINT = 0x5cf0f0;
/** Barwa wody pryskającej z kałuży. */
const SPLASH_TINT = 0x8cd8ff;
const SNOW_TINT = 0xf0f6ff;
/** Zaspa spychana przez pług: ile sekund zjeżdża, o ile dalej ląduje, jak daleko od brzegu drogi i jaka część z niej zostaje. */
const PUSH = { time: 0.6, ahead: 24, beside: 15, size: 0.8 };
/** Rozjeżdżanie plam: barwa smug, barwa kolein w samej plamie i jak daleko auto ciągnie smugi. */
const SMEARS = { oil: { color: 0x060508, rut: 0x4c4858, reach: 190 }, puddle: { color: 0x4aa8dc, rut: 0x174a78, reach: 130 } };
/** Smuga ma szerokość auta i składa się z wąskich pasów, z których każdy kończy się gdzie indziej. */
const STREAKS = 13;
/** Tyle milisekund musi się utrzymać nowa pozycja auta. */
const POSE_HOLD = 60;

/** Ile rozprysków kropli widać naraz i jak długo trwa jeden. */
const DROPS = 26;
const DROP_LIFE = 0.32;
/** Dwie warstwy deszczu: dalsza jest drobna i wolniejsza. Prędkość to piksele ekranu na sekundę. */
const RAIN = [
  { scale: 2, speed: 1500, alpha: 0.6 },
  { scale: 3.4, speed: 2500, alpha: 0.75 },
];
/** Tyle sekund widać wiadomość o zmianie pogody. */
const NEWS_TIME = 4;
const NEWS: Record<NonNullable<Race['news']>['kind'], Words> = {
  rain: { en: 'It starts to rain, watch the grip', pl: 'Zaczyna padać, robi się ślisko' },
  storm: { en: 'A storm! The road gets slippery', pl: 'Burza! Robi się ślisko' },
  snow: { en: 'It starts to snow, watch the drifts', pl: 'Zaczyna padać śnieg, uwaga na zaspy' },
  sleet: { en: 'Sleet! It is an ice rink', pl: 'Deszcz ze śniegiem! Straszna ślizgawica' },
  freeze: { en: 'Snow! The puddles are freezing', pl: 'Śnieg! Kałuże zamarzają' },
  dry: { en: 'The rain is over, the road is drying', pl: 'Przestaje padać, droga wysycha' },
  night: { en: 'Night falls, lights on', pl: 'Zapada noc, włączają się światła' },
};
/** Trzy warstwy drobnych płatków, od dalekiej do bliskiej. */
const SNOW = [
  { scale: 0.8, speed: 260, alpha: 0.75 },
  { scale: 1.2, speed: 430, alpha: 0.85 },
  { scale: 1.85, speed: 700, alpha: 0.75 },
];
/** Co ile sekund przelatuje jeden duży płatek tuż przed kamerą: najkrócej i ile jeszcze losowo. */
const BIG_FLAKE = { every: 4, more: 6, speed: 620, alpha: 0.8 };
/** Najwyżej tak jasny jest błysk, żeby nie raził w oczy. */
const FLASH = 0.3;

type Phase = 'ready' | 'countdown' | 'racing' | 'paused' | 'finished';

interface Round {
  race: Race;
  phase: Phase;
  /** Ile sekund zostało do startu. */
  countdown: number;
  position: number;
  newRecord: boolean;
  /** Auto wygrane w tym wyścigu. */
  prize: CarModel | null;
  mode: Mode;
  /** Nowa trasa, którą ta wygrana odkryła. */
  opened: Track | null;
  /** Czy melodia na mecie jeszcze nie zagrała. */
  isFanfareDue: boolean;
  /** Najlepszy dotąd przejazd i zapis tego, który trwa. */
  ghost: Ghost | null;
  recorder: GhostRecorder;
}

/** Olej albo woda, którą auto rozciąga za sobą. */
interface Smear {
  kind: keyof typeof SMEARS;
  /** Jaka droga dzieli auto od plamy. */
  distance: number;
  x: number;
  y: number;
  /** Jak daleko sięga każdy pas smugi, od 0 do 1. */
  streaks: number[];
}

interface Puff {
  image: Phaser.GameObjects.Image;
  /** Od 0 do 1, a od 1 kłębu nie widać. */
  age: number;
  driftX: number;
  driftY: number;
}

/** Nawierzchnia, pogoda, okrążenia i przeszkody trasy, a w mistrzostwach prognoza, na przykład „Asfalt, sucho, 3 okrążenia”. */
function describe({ course: { track } }: Race): string {
  const count = t({ en: `${LAPS} laps`, pl: `${LAPS} okrążenia` });
  const road = `${surfaceName(track)}, ${weatherName(track).toLowerCase()}, ${count}`;
  const obstacles = obstacleNames(track);
  if (track.forecast) return `${road}\n${forecastText(track.forecast)}`;
  return obstacles ? `${road}\n${t({ en: 'Watch out for', pl: 'Uwaga na' })}: ${obstacles}` : road;
}

function placeName(position: number): string {
  const ending = ['st', 'nd', 'rd'][position - 1] ?? 'th';
  return t({ en: `${position}${ending} place`, pl: `${position}. miejsce` });
}

/** Wyścig z trzema rywalami: gaz jest stały, gracz skręca, hamuje i jeździ bokiem. */
export class RaceScene extends Phaser.Scene {
  private round!: Round;
  private options!: RaceOptions;
  /** Gra tylko podczas jazdy i odliczania. */
  private sounds: RaceSound | null = null;
  /** Najlepszy przejazd gracza, który jedzie obok jako przezroczyste auto. */
  private ghostCar?: Phaser.GameObjects.Image;
  /** Trasa jeszcze się maluje na osobnym ekranie, więc tu nie ma czego rysować. */
  private isLoading = false;
  /** Nowy wyścig zaczyna się z nierozjechanymi plamami. */
  private isFresh = false;
  private world!: Phaser.GameObjects.Container;
  private skids!: Phaser.Textures.DynamicTexture;
  private cars: Phaser.GameObjects.Image[] = [];
  private shadows: Phaser.GameObjects.Image[] = [];
  /** Ostatnie ślady tylnych kół każdego auta albo null, gdy opony nie piszczą. */
  private lastSkids: ({ x: number; y: number }[] | null)[] = [];
  private smears: (Smear | null)[] = [];
  private beams: Phaser.GameObjects.Image[] = [];
  /** Po dwa płomienie nitro na auto. */
  private flames: Phaser.GameObjects.Image[] = [];
  private marker!: Phaser.GameObjects.Graphics;
  private puffs: Puff[] = [];
  /** Ile jednostek widać za brzegiem trasy na poziomym ekranie. */
  private outside = 0;
  private rain: Phaser.GameObjects.TileSprite[] = [];
  private drops: { image: Phaser.GameObjects.Image; age: number }[] = [];
  /** Obrazki, które zmieniają się, gdy w trakcie wyścigu przychodzi deszcz. */
  private grounds: Phaser.GameObjects.Image[] = [];
  private films: Phaser.GameObjects.Image[] = [];
  /** Kałuże i zaspy, które rosną. */
  private growing: { image: Phaser.GameObjects.Image; obstacle: Obstacle; isLate: boolean; pushed: number }[] = [];
  /** Śnieg, który przykrywa ziemię, i płatki przed kamerą. */
  private cover?: Phaser.GameObjects.TileSprite;
  private heaps: { image: Phaser.GameObjects.Image; size: number; from: number }[] = [];
  private flakes: Phaser.GameObjects.TileSprite[] = [];
  private bigFlake?: Phaser.GameObjects.Image;
  private untilBigFlake = 0;
  /** Światła latarni, które zapalają się, gdy zapada noc. */
  private glows: Phaser.GameObjects.Image[] = [];
  /** Pogoda, z jaką narysowany jest świat. */
  private shown = '';
  private flash?: Phaser.GameObjects.Rectangle;
  /** Ile sekund do następnej błyskawicy. */
  private sway = 0;
  private untilFlash = 0;
  private sincePuff: number[] = [];
  private wasFlying: boolean[] = [];
  private poses: { shown: number; wanted: number; since: number }[] = [];
  private pads: Phaser.GameObjects.Image[] = [];
  /** Które strzałki są narysowane jako wciśnięte. */
  private pressed: boolean[] = [];
  private dots?: Phaser.GameObjects.Graphics;
  private positionText!: Phaser.GameObjects.Text;
  private lapText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private bigText!: Phaser.GameObjects.Text;
  private speedText!: Phaser.GameObjects.Text;
  private speedBar!: Phaser.GameObjects.Graphics;
  private shownSpeed = -1;
  private speedSince = 0;
  private isBoostShown = false;
  private noticeText!: Phaser.GameObjects.Text;
  private keys?: Phaser.Types.Input.Keyboard.CursorKeys;

  constructor() {
    super('race');
  }

  /** Z nazwą trasy zaczyna nowy wyścig, a z resztą danych rysuje od nowa ten, który trwa. */
  init(data: Partial<Round> & { trackId?: Track['id']; mode?: Mode }): void {
    this.lastSkids = [];
    this.smears = [];
    this.sincePuff = [];
    this.wasFlying = [];
    this.poses = [];
    this.speedSince = 0;
    this.options = loadOptions();
    this.isLoading = false;
    if (data.race) {
      this.round = data as Round;
      return;
    }
    const mode = data.mode ?? 'single';
    const track = trackToRace(data.trackId, mode);
    const model = chosenCar(mode);
    this.round = {
      race: newRace(track, model, rivalsFor(track, model, mode)),
      phase: 'ready',
      countdown: COUNTDOWN,
      position: 0,
      newRecord: false,
      prize: null,
      mode,
      opened: null,
      isFanfareDue: false,
      ghost: ghostOf(track),
      recorder: new GhostRecorder(),
    };
    if (skiddedTrack !== groundKey(track) && this.textures.exists(SKIDS)) this.textures.remove(SKIDS);
    for (const key of this.textures.getTextureKeys()) {
      if (key.startsWith(GROWING) && !key.startsWith(`${GROWING}${track.id}-`)) this.textures.remove(key);
    }
    skiddedTrack = groundKey(track);
    this.isFresh = true;
  }

  create(): void {
    fitScreen(this, true);
    const { cars, course } = this.round.race;
    const models = [...cars.map(({ model }) => model), ...(this.round.ghost ? [this.round.ghost.model] : [])];
    if (!isGroundReady(this, course.track) || models.some((model) => !this.textures.exists(carImage(model)))) {
      this.isLoading = true;
      this.scene.start('raceLoading', { trackId: course.track.id, mode: this.round.mode });
      return;
    }
    // Skręcanie i hamowanie dwoma palcami naraz.
    if (this.input.manager.pointersTotal < 3) this.input.addPointer(3 - this.input.manager.pointersTotal);

    this.addWorld();
    this.addRain();
    this.addHeader();
    this.dots = undefined;
    this.addMap();
    this.addSpeech();
    this.pads = [];
    const { phase } = this.round;
    if (phase === 'countdown' || phase === 'racing') this.addPads();
    else this.addBox();
    this.drawGame();
    this.startSounds();

    this.input.on('pointerdown', (_pointer: Phaser.Input.Pointer, touched: Phaser.GameObjects.GameObject[]) => {
      if (!touched.length) this.startDriving();
    });
    this.keys = this.input.keyboard?.createCursorKeys();
    this.input.keyboard?.on('keydown', ({ key, repeat }: KeyboardEvent) => {
      if (!repeat && key === ' ') this.pressMainButton();
      else if (!repeat && key.startsWith('Arrow')) this.startDriving();
    });

    onResize(this, () => this.pauseOrRedraw());
    const pause = () => this.pauseOrRedraw();
    this.game.events.on(Phaser.Core.Events.HIDDEN, pause);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(Phaser.Core.Events.HIDDEN, pause));
  }

  override update(_time: number, delta: number): void {
    if (this.isLoading) return;
    const { round } = this;
    const { race } = round;
    const seconds = Math.min(delta, MAX_FRAME) / 1000;
    this.movePuffs(seconds);
    this.moveRain(seconds);
    if (round.phase === 'countdown') {
      round.countdown -= seconds;
      if (round.countdown <= 0) round.phase = 'racing';
    } else if (round.phase === 'racing') {
      drive(race, this.readControls(), seconds);
      round.recorder.add(race);
      if (race.finished) {
        round.position = playerPosition(race);
        const { id } = race.course.track;
        const won = round.position === 1;
        // Nagrodą jest auto, ale tylko za pierwszą wygraną na trasie.
        round.prize = (won && MODELS.find((model) => model.prize === id && !isAvailable(model, round.mode))) || null;
        const wasNew = nextNewTrack(race.course.track);
        round.newRecord = saveFinish(race.course.track, race.time, won);
        saveGhost(race.course.track, race.cars[0]!.model, race.time, round.recorder);
        const isNew = nextNewTrack(race.course.track);
        round.opened = round.mode === 'single' && isNew && isNew !== wasNew ? findTrack(isNew) : null;
        if (round.mode === 'cup') finishRound(finishOrder(race));
        round.isFanfareDue = true;
        this.show('finished');
        return;
      }
    } else if (round.phase === 'finished') {
      // Auta zwalniają za metą w tle wyników.
      drive(race, { steer: 0, brake: false }, seconds);
    } else {
      return;
    }
    this.drawGame();
    this.playSounds(seconds);
  }

  private startSounds(): void {
    const { race, phase, position, isFanfareDue } = this.round;
    this.sounds = null;
    const volume = VOLUMES[this.options.sound];
    if (!volume || phase === 'ready' || phase === 'paused') return;
    // Pod wynikami auta jadą dalej, ale ciszej.
    const sounds = RaceSound.create(this, race.cars, phase === 'finished' ? volume * 0.45 : volume, !!lookOf(race.course.track).rain || !!race.course.track.front);
    this.sounds = sounds;
    sounds?.setRain(this.rainVolume());
    if (phase === 'finished' && isFanfareDue) sounds?.finish(position === 1);
    this.round.isFanfareDue = false;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => sounds?.stop());
  }

  private playSounds(seconds: number): void {
    const { race, phase, countdown } = this.round;
    const { place } = race.cars[0]!;
    const { surface } = race.course.track;
    const isRough = isOffRoad(race.course, place) || (surface !== 'asphalt' && surface !== 'wet' && surface !== 'ice');
    this.sounds?.update(race.cars, playerLap(race), isRough, phase === 'countdown' ? Math.ceil(countdown) : 0, seconds);
  }

  /** Lewa i prawa połowa ekranu skręca, obie naraz hamują, a czerwone strzałki skręcają z dohamowaniem. */
  private readControls(): Controls {
    const { width, height } = this.scale;
    const isPause = (x: number, y: number) => x > width - PAUSE - 2 * EDGE && y < PAUSE + 2 * EDGE;
    const pressed = this.input.manager.pointers.filter(({ isDown, x, y }) => isDown && !isPause(x, y));
    const left = pressed.some(({ x }) => x < width / 2) || !!this.keys?.left.isDown;
    const right = pressed.some(({ x }) => x >= width / 2) || !!this.keys?.right.isDown;
    const down = !!this.keys?.down.isDown;
    // Czerwona strzałka działa też tuż obok, bo kciuk rzadko trafia w sam środek.
    const { pad, tuck: small } = PADS[this.options.arrows];
    const isTuck = (x: number, y: number) =>
      this.options.brakeArrows === 'on' && Math.min(x, width - x) < pad + 2 * EDGE && Math.abs(y - this.tuckY(height)) < small / 2 + 14;
    const tuck = left !== right && (down || pressed.some(({ x, y }) => isTuck(x, y)));
    this.drawPads(left && !tuck, right && !tuck, left && tuck, right && tuck);
    return { steer: Number(right) - Number(left), brake: (left && right) || (down && !tuck), tuck };
  }

  private tuckY(height: number): number {
    const { pad, tuck } = PADS[this.options.arrows];
    return height - EDGE - pad - 28 - tuck / 2;
  }

  /** Zmienia etap gry i rysuje ekran od nowa. */
  private show(phase: Phase): void {
    this.round.phase = phase;
    this.scene.restart(this.round);
  }

  private pauseOrRedraw(): void {
    const { phase } = this.round;
    this.show(phase === 'racing' || phase === 'countdown' ? 'paused' : phase);
  }

  private startDriving(): void {
    const { phase, countdown } = this.round;
    if (phase === 'ready' || phase === 'paused') this.show(countdown > 0 ? 'countdown' : 'racing');
  }

  private pressMainButton(): void {
    const { phase, race } = this.round;
    if (phase === 'finished' && this.round.mode === 'cup') this.scene.start('raceCup');
    else if (phase === 'finished' && this.round.opened) this.scene.start('raceGarage', { trackId: this.round.opened.id, mode: 'single' });
    else if (phase === 'finished') this.scene.restart({ trackId: race.course.track.id });
    else if (phase === 'racing' || phase === 'countdown') this.show('paused');
    else this.startDriving();
  }

  /** W trakcie jazdy w rogu jest pauza, a krzyżyk pojawia się dopiero po niej. */
  get isCornerTaken(): boolean {
    const { phase } = this.round;
    return this.isLoading || phase === 'countdown' || phase === 'racing';
  }

  private get isWide(): boolean {
    return this.scale.width > this.scale.height;
  }

  /** Piksele ekranu na jednostkę trasy. */
  private get unit(): number {
    return this.isWide ? WIDE_UNIT : UNIT;
  }

  private addWorld(): void {
    const { race } = this.round;
    const { track, samples } = race.course;
    // W odbiciu nie może być widać drugiego płotu.
    const edge = Math.min(...samples.map(({ x }) => Math.min(x, track.width - x)));
    this.outside = Phaser.Math.Clamp(edge - FENCE - (track.wider ?? 0) - 8, 0, OUTSIDE);
    const { night, rain } = lookOf(track);
    // Ślady opon są na osobnym obrazku, który przetrwa pauzę i obrót telefonu.
    this.skids = this.textures.exists(SKIDS)
      ? (this.textures.get(SKIDS) as Phaser.Textures.DynamicTexture)
      : this.textures.addDynamicTexture(SKIDS, imageSize(track.width), imageSize(viewHeight(track.height)))!;
    // Nowy wyścig zaczyna się na czystej drodze, bo koleiny i guma działają na auta.
    if (this.isFresh) this.skids.clear();
    this.isFresh = false;
    this.skids.setFilter(Phaser.Textures.FilterMode.LINEAR);

    const picture = (name: string) => this.add.image(0, 0, name, 0).setScale(1 / DETAIL);
    const { front } = track;
    this.beams = night || front?.kind === 'storm' || front?.nightAt !== undefined
      ? race.cars.map(() => picture(BEAM_IMAGE).setOrigin(0, 0.5).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.7))
      : [];
    this.shadows = race.cars.map(() => picture(SHADOW_IMAGE).setScale(1 / CAR_DETAIL));
    this.cars = race.cars.map(({ model }) => picture(carImage(model)).setScale(1 / CAR_DETAIL));
    const { ghost } = this.round;
    this.ghostCar = ghost ? picture(carImage(ghost.model)).setScale(1 / CAR_DETAIL).setTint(GHOST.tint).setTintMode(Phaser.TintModes.SCREEN).setVisible(false) : undefined;
    this.flames = race.cars.flatMap(() => [-3.2, 3.2].map(() => picture(FLAME_IMAGE).setOrigin(1, 0.5).setBlendMode(Phaser.BlendModes.ADD).setVisible(false)));
    this.puffs = Array.from({ length: PUFFS }, () => ({ image: picture(PUFF_IMAGE).setVisible(false), age: 1, driftX: 0, driftY: 0 }));
    this.drops = rain || bringsRain(front) ? Array.from({ length: DROPS }, (_, i) => ({ image: picture(DROP_IMAGE).setVisible(false), age: i / DROPS })) : [];
    // Strzałka nad autem gracza.
    this.marker = this.add
      .graphics()
      .fillStyle(COLORS.floor)
      .fillTriangle(-5.5, -5, 5.5, -5, 0, 2.5)
      .fillStyle(COLORS.stripes[4]!)
      .fillTriangle(-4, -4.2, 4, -4.2, 0, 1);
    const skids = picture(SKIDS).setOrigin(0).setAlpha(0.7);
    this.grounds = [picture(GROUND_IMAGE).setOrigin(0), ...(this.isWide ? [-track.width, track.width].map((x) => picture(GROUND_IMAGE).setOrigin(0).setFlipX(true).setX(x)) : []), skids];
    this.films = bringsRain(front) ? this.addFilms() : [];
    const late = race.course.lateObstacles;
    const wet = bringsRain(front) || isRaining(track) ? (track.obstacles ?? []).filter((obstacle) => obstacle.kind === 'puddle' && !late.includes(obstacle)) : [];
    // Kałuże w śniegu zamarzają: każda ma na wierzchu jeszcze taflę lodu.
    const pools = [...new Set([...(track.obstacles ?? []), ...late])].filter(({ kind }) => kind === 'puddle');
    const icy = bringsSnow(front) ? pools.map((puddle): Obstacle => ({ ...puddle, kind: 'ice' })) : [];
    this.growing = [...wet, ...late, ...icy].map((obstacle) => {
      const name = growingName(track.id, obstacle);
      const { x, y } = paintGrowing(this, race.course, obstacle, name);
      return { image: this.add.image(x, y, name).setScale(1 / DETAIL).setTint(shadeTint(track)).setAlpha(0), obstacle, isLate: late.includes(obstacle), pushed: race.pushed.includes(obstacle) ? 1 : 0 };
    });
    this.cover = undefined;
    if (bringsSnow(front)) {
      paintSnow(this);
      const [from, wide] = this.isWide ? [-track.width, 3 * track.width] : [0, track.width];
      this.cover = this.add.tileSprite(from, 0, wide * DETAIL, viewHeight(track.height) * DETAIL, SNOW_COVER).setOrigin(0).setScale(1 / DETAIL).setAlpha(0);
    }
    this.heaps = bringsSnow(front)
      ? heapSpots(race.course).map(({ x, y, roll, size, from }) => ({ image: this.add.image(x, y, HEAP_IMAGE, Math.floor(roll * HEAPS)).setVisible(false), size, from }))
      : [];
    this.shown = '';
    this.glows = [];
    if (front?.nightAt !== undefined) {
      paintGlow(this);
      this.glows = lampSpots(race.course).map(({ x, y }) => this.add.image(x, y, GLOW_IMAGE).setDisplaySize(2.4 * LAMP_REACH, 2.4 * LAMP_REACH * VIEW).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0));
    }
    this.world = this.add
      .container(0, 0, [
        ...this.grounds.slice(0, -1),
        ...this.films,
        ...(this.cover ? [this.cover] : []),
        ...this.growing.map(({ image }) => image),
        skids,
        ...this.glows,
        ...this.drops.map(({ image }) => image),
        ...this.beams,
        ...this.heaps.map(({ image }) => image),
        ...this.shadows,
        ...(this.ghostCar ? [this.ghostCar] : []),
        ...this.flames,
        ...this.cars,
        ...this.puffs.map(({ image }) => image),
        this.marker,
      ])
      .setScale(this.unit);
  }

  /** Cienka woda, która pokrywa drogę, gdy zacznie padać. Zawsze w tych samych miejscach trasy. */
  private addFilms(): Phaser.GameObjects.Image[] {
    const { course } = this.round.race;
    paintFilm(this);
    const random = randomFor(course.track.id, 97);
    const half = ROAD + (course.track.wider ?? 0) - 12;
    return Array.from({ length: Math.round(course.length / 34) }, () => {
      const along = random() * course.length;
      const side = (random() * 2 - 1) * half;
      const { x, y, dx, dy } = sampleAt(course, along);
      const scale = (0.7 + random() * 0.6) / DETAIL;
      return this.add
        .image(x - dy * side, screenY(y + dx * side, heightAt(course, { along, side })), FILM_IMAGE)
        .setScale(scale, scale * 0.8)
        .setRotation(Math.atan2(dy * VIEW, dx))
        .setAlpha(0);
    });
  }

  /** Ściemnia świat, zalewa albo zasypuje drogę i zapala światła, gdy pogoda i pora dnia zmieniają się w trakcie wyścigu. */
  private showSky(): void {
    const { race } = this.round;
    const { wetness, rain, snow, snowfall, dusk, frozen, course } = race;
    const { front } = course.track;
    const state = [wetness, rain, snow, snowfall, dusk, frozen].join();
    if (!front || state === this.shown) return;
    this.shown = state;
    const dark = isDark(course.track);
    const tint = skyTint(race);
    for (const ground of this.grounds) ground.setTint(tint);
    // Auta w ciemności widać lepiej niż drogę.
    for (const car of this.cars) car.setTint(skyTint(race, 0.6));
    for (const film of this.films) film.setAlpha(wetness * (dark ? 0.45 : 0.8) * (1 - 0.6 * dusk));
    this.cover?.setTint(shadeTint(course.track, tint)).setAlpha(snow * (dark ? 0.24 : 0.3));
    // Kopki na poboczu rosną po kolei, w miarę jak przybywa śniegu.
    for (const { image, size, from } of this.heaps) {
      const grown = Phaser.Math.Clamp((snow - from) / 0.4, 0, 1);
      image.setTint(shadeTint(course.track, tint)).setVisible(grown > 0).setAlpha(Math.min(1, grown * 3)).setScale((size * (0.4 + 0.6 * grown)) / DETAIL);
    }
    for (const { image, isLate, obstacle } of this.growing) {
      image.setTint(shadeTint(course.track, tint));
      const isOut = course.track.obstacles!.some(({ kind, at }) => at === obstacle.at && kind === 'puddle');
      if (obstacle.kind === 'drift') image.setAlpha(Math.min(1, snowfall * 6));
      else if (obstacle.kind === 'ice') image.setAlpha(isOut ? frozen : 0);
      else if (isLate) image.setAlpha(frozen && isOut ? 1 : Math.min(1, Math.max(0, wetness - 0.2) * 2));
    }
    for (const { image } of this.drops) image.setAlpha(rain);
    for (const glow of this.glows) glow.setAlpha(dusk * 0.8);
    if (!lookOf(course.track).night) for (const beam of this.beams) beam.setAlpha(Math.max(front.kind === 'storm' ? 0.6 * rain : 0, 0.7 * dusk));
    this.rain.forEach((layer, i) => layer.setAlpha(RAIN[i]!.alpha * rain).setVisible(rain > 0));
    this.flakes.forEach((layer, i) => layer.setAlpha(SNOW[i]!.alpha * snowfall).setVisible(snowfall > 0));
    this.sounds?.setRain(this.rainVolume());
  }

  /** Śnieg pada bez dźwięku, a deszcz ze śniegiem jest cichszy. */
  private rainVolume(): number {
    const { rain, snowfall } = this.round.race;
    return rain * (1 - 0.4 * snowfall);
  }

  /** Kałuże namalowane na trasie zakrywa ich własny obrazek, który może rosnąć. */
  private growObstacles(seconds: number): void {
    const { race } = this.round;
    for (const grown of this.growing) {
      const { image, isLate, obstacle } = grown;
      image.setScale(growthOf(race, obstacle.kind) / DETAIL);
      if (!isLate && obstacle.kind === 'puddle') image.setAlpha(Math.min(1, (race.swell - 1) * 25));
      if (race.pushed.includes(obstacle)) this.pushAside(grown, seconds);
    }
  }

  /** Zaspa zepchnięta przez pług zjeżdża z drogi w tumanie śniegu i zostaje na poboczu. */
  private pushAside(drift: RaceScene['growing'][number], seconds: number): void {
    const { cars, course } = this.round.race;
    const { image, obstacle } = drift;
    const plow = cars.find((car) => car.winter === 'plow');
    if (!drift.pushed && plow) for (let n = 0; n < 8; n++) this.addPuff(plow, SNOW_TINT);
    drift.pushed = Math.min(1, drift.pushed + seconds / PUSH.time);
    const along = (obstacle.at * course.length) % course.length;
    // Na zewnątrz zakrętu bywa pochyła ściana, po której też się jeździ, a wtedy zaspa zjeżdża do środka.
    const near = Math.sign(obstacle.side || 1);
    const out = rampAt(course, along) * near > 0.3 ? -near : near;
    const spotAt = (place: { along: number; side: number }) => {
      const { x, y, dx, dy } = sampleAt(course, place.along);
      return { x: x - dy * place.side, y: screenY(y + dx * place.side, heightAt(course, place)) };
    };
    const from = spotAt({ along, side: obstacle.side });
    const to = spotAt({ along: (along + PUSH.ahead) % course.length, side: out * (ROAD + (course.track.wider ?? 0) + PUSH.beside) });
    const part = 1 - (1 - drift.pushed) ** 2;
    image.setPosition(from.x + (to.x - from.x) * part, from.y + (to.y - from.y) * part);
    image.setScale(image.scale * (1 - (1 - PUSH.size) * part));
  }

  /** Deszcz pada nad całym ekranem, ale pod licznikami i przyciskami. */
  private addRain(): void {
    const { width, height } = this.scale;
    const { track } = this.round.race.course;
    const rain = lookOf(track).rain ?? (track.front?.kind === 'storm' ? 'storm' : bringsRain(track.front) ? 'shower' : undefined);
    this.flakes = bringsSnow(track.front) ? SNOW.map(({ scale, alpha }) => this.add.tileSprite(0, 0, width, height, SNOW_IMAGE).setOrigin(0).setTileScale(scale).setAlpha(alpha)) : [];
    this.bigFlake = this.flakes.length ? this.add.image(0, 0, BIG_FLAKE_IMAGE).setVisible(false) : undefined;
    this.untilBigFlake = BIG_FLAKE.every;
    this.rain = [];
    this.flash = undefined;
    if (!rain) return;
    this.rain = RAIN.map(({ scale, alpha }) => this.add.tileSprite(0, 0, width, height, RAIN_IMAGE).setOrigin(0).setTileScale(scale).setAlpha(alpha));
    if (rain !== 'storm') return;
    this.flash = this.add.rectangle(0, 0, width, height, 0xd8e8ff).setOrigin(0).setAlpha(0);
    this.untilFlash = 3 + Math.random() * 6;
  }

  /** Od czasu do czasu duży płatek przelatuje przez ekran i wolno się przy tym obraca. */
  private moveBigFlake(seconds: number): void {
    const flake = this.bigFlake;
    if (!flake || this.round.race.snowfall < 0.5) return;
    if (!flake.visible) {
      this.untilBigFlake -= seconds;
      if (this.untilBigFlake > 0) return;
      const { width } = this.scale;
      flake.setPosition(width * (0.2 + Math.random() * 0.9), -80).setScale(0.75 + Math.random() * 0.5).setAlpha(BIG_FLAKE.alpha).setVisible(true);
    }
    flake.y += BIG_FLAKE.speed * seconds;
    flake.x += (Math.cos(this.sway * 1.7) * 160 - 180) * seconds;
    flake.rotation += 0.9 * seconds;
    if (flake.y < this.scale.height + 80) return;
    flake.setVisible(false);
    this.untilBigFlake = BIG_FLAKE.every + Math.random() * BIG_FLAKE.more;
  }

  private moveRain(seconds: number): void {
    const { phase } = this.round;
    this.showSky();
    this.growObstacles(phase === 'paused' ? 0 : seconds);
    if (!(this.rain.length + this.flakes.length) || phase === 'paused') return;
    this.sway += seconds;
    this.flakes.forEach((layer, i) => {
      const { speed, scale } = SNOW[i]!;
      layer.tilePositionY -= (speed * seconds) / scale;
      layer.tilePositionX += ((speed * 0.35 + Math.cos(this.sway * 0.9 + i * 2) * 90) * seconds) / scale;
    });
    this.moveBigFlake(seconds);
    const { rain } = this.round.race;
    if (!rain) {
      this.flash?.setAlpha(0);
      return;
    }
    // Smugi lecą ukośnie w lewo, tak jak są namalowane.
    this.rain.forEach((layer, i) => {
      const { speed, scale } = RAIN[i]!;
      layer.tilePositionY -= (speed * seconds) / scale;
      layer.tilePositionX += (speed * seconds) / scale / 4;
    });
    const [left, top] = [-this.world.x / this.unit, -this.world.y / this.unit];
    for (const drop of this.drops) {
      drop.age += seconds / DROP_LIFE;
      if (drop.age >= 1) {
        drop.age %= 1;
        drop.image.setPosition(left + (Math.random() * this.scale.width) / this.unit, top + (Math.random() * this.scale.height) / this.unit).setVisible(true);
      }
      drop.image.setFrame(Math.floor(drop.age * DROP_FRAMES));
    }
    if (!this.flash) return;
    this.untilFlash -= seconds;
    this.flash.setAlpha(Math.max(0, this.flash.alpha - seconds * 0.7));
    // Gdy burza przechodzi, już nie błyska.
    if (this.untilFlash > 0 || rain < 0.5) return;
    this.untilFlash = 9 + Math.random() * 10;
    this.flash.setAlpha(FLASH);
    this.sounds?.thunder();
  }

  /** Miejsce, okrążenie i czas prosto na trasie, na przyciemnionym pasku u góry. */
  private addHeader(): void {
    const { width } = this.scale;
    const shade = this.add.graphics();
    shade.fillGradientStyle(COLORS.floor, COLORS.floor, COLORS.floor, COLORS.floor, 0.8, 0.8, 0, 0).fillRect(0, 0, width, 210);
    const addNumber = (x: number, label: string, tone: Tone) => {
      addLabel(this, x, 48, label, 42).setShadow(0, 3, '#0b0814', 4);
      return addTitle(this, x, 108, '', 66, tone);
    };
    this.positionText = addNumber(140, t({ en: 'Position', pl: 'Miejsce' }), 'teal');
    this.lapText = addNumber(400, t({ en: 'Lap', pl: 'Okrążenie' }), 'silver');
    this.timeText = addNumber(710, t({ en: 'Time', pl: 'Czas' }), 'silver');
  }

  /** Mała mapa w rogu, bo na ekranie mieści się tylko kawałek trasy. */
  private addMap(): void {
    if (this.options.map === 'off') return;
    const { track, samples } = this.round.race.course;
    const scale = this.mapScale();
    const width = track.width * scale;
    const x = this.scale.width - width - EDGE;
    const y = PAUSE + 2 * EDGE;
    this.add
      .graphics({ x, y })
      .fillStyle(COLORS.background, 0.55)
      .fillRect(0, 0, width, track.height * scale)
      .lineStyle(12, COLORS.stripes[4]!)
      .strokePoints(
        samples.map((sample) => new Phaser.Math.Vector2(sample.x * scale, sample.y * scale)),
        true,
      );
    this.dots = this.add.graphics({ x, y });
  }

  private mapScale(): number {
    const { width, height } = this.round.race.course.track;
    return 230 / Math.max(width, height);
  }

  /** Napisy u góry ekranu, poza drogą: podpowiedź albo wiadomość, a pod nią odliczanie. */
  private addSpeech(): void {
    const { width } = this.scale;
    // W pionie pod licznikami, obok mapy, a w poziomie na prawo od liczników.
    const [x, y] = this.isWide ? [Math.max(width / 2, 1250), 18] : [416, 166];
    this.bigText = addTitle(this, width / 2, y + (this.isWide ? 272 : 312), '', this.isWide ? 210 : 240);
    this.noticeText = this.add
      .text(x, y, '', { fontFamily: TEXT_FONT, fontSize: 56, color: TEXT_COLORS.plain, backgroundColor: '#17143acc', padding: { x: 28, y: 12 }, align: 'center', wordWrap: { width: 750 } })
      .setOrigin(0.5, 0);
  }

  private hint(): string {
    if (this.round.phase === 'countdown') {
      return this.options.brakeArrows === 'on'
        ? t({ en: 'Hold an arrow to steer.\nThe red one also brakes', pl: 'Trzymaj strzałkę, żeby skręcać.\nCzerwona przy tym hamuje' })
        : t({ en: 'Hold an arrow to steer.\nHold both to brake', pl: 'Trzymaj strzałkę, żeby skręcać.\nObie naraz to hamulec' });
    }
    return '';
  }

  /** Podpowiedź przed startem, a w wyścigu zły kierunek i przez chwilę każda zmiana pogody. */
  private notice(): string {
    const { phase, race } = this.round;
    if (phase !== 'racing') return this.hint();
    if (goesBackwards(race)) return t({ en: 'Wrong way! Turn around', pl: 'Zły kierunek! Zawróć' });
    return race.news && race.time - race.news.time < NEWS_TIME ? t(NEWS[race.news.kind]) : '';
  }

  private bigWord(): string {
    const { phase, countdown, race } = this.round;
    if (phase === 'countdown') return `${Math.ceil(countdown)}`;
    return phase === 'racing' && race.time < 0.8 ? t({ en: 'GO!', pl: 'START' }) : '';
  }

  private addPads(): void {
    const { width, height } = this.scale;
    const { pad } = PADS[this.options.arrows];
    const y = height - EDGE - pad / 2;
    const sides = [EDGE + pad / 2, width - EDGE - pad / 2];
    const rows = this.options.brakeArrows === 'on' ? [y, this.tuckY(height)] : [y];
    this.pads = rows.flatMap((row) => sides.map((x) => this.add.image(x, row, '')));
    this.pressed = [];
    this.drawPads(false, false, false, false);
    this.addSpeedometer(width / 2, height - EDGE);

    const place = [width - EDGE - PAUSE / 2, EDGE + PAUSE / 2] as const;
    const pause = this.add.image(...place, roundButton(this, 'pause', false, PAUSE)).setInteractive();
    pause.on('pointerup', () => this.pressMainButton());
  }

  private drawPads(...pressed: boolean[]): void {
    const { pad: size, tuck } = PADS[this.options.arrows];
    this.pads.forEach((pad, i) => {
      if (this.pressed[i] === pressed[i]) return;
      const isTuck = i > 1;
      pad.setTexture(roundButton(this, i % 2 ? 'right' : 'left', !!pressed[i], isTuck ? tuck : size, isTuck));
    });
    this.pressed = pressed;
  }

  /** Licznik między strzałkami: liczba, a pod nią pasek. */
  private addSpeedometer(x: number, bottom: number): void {
    this.speedText = addTitle(this, x, bottom - 122, '0', 100);
    addLabel(this, x, bottom - 54, this.options.units === 'mph' ? 'mph' : 'km/h', 42, TEXT_COLORS.accent).setShadow(0, 3, '#0b0814', 4);
    this.speedBar = this.add.graphics({ x: x - 180, y: bottom - 22 });
    this.shownSpeed = -1;
    this.isBoostShown = false;
  }

  /** Liczba zmienia się skokami co kilka klatek, bo inaczej nie da się jej przeczytać. */
  private drawSpeed({ vx, vy, boost }: Car): void {
    if (!this.pads.length || this.time.now - this.speedSince < 90) return;
    const kilometres = Math.hypot(vx, vy) * KMH;
    const speed = Math.round(this.options.units === 'mph' ? kilometres / MILE : kilometres);
    if (speed === this.shownSpeed) return;
    this.speedSince = this.time.now;
    this.shownSpeed = speed;
    this.speedText.setText(`${speed}`);
    if (boost > 0 !== this.isBoostShown) {
      this.isBoostShown = boost > 0;
      toneText(this.speedText, this.isBoostShown ? 'teal' : 'silver');
    }
    this.speedBar.clear();
    for (let i = 0; i < 18; i++) {
      const isLit = (i + 0.5) / 18 < kilometres / FULL_SPEED;
      this.speedBar.fillStyle(isLit ? COLORS.stripes[i < 6 ? 2 : i < 12 ? 3 : 4]! : COLORS.floor, isLit ? 1 : 0.6).fillRoundedRect(i * 20, 0, 15, 20, 5);
    }
  }

  /** Okienko na dole ekranu przed startem, w pauzie i po mecie. */
  private addBox(): void {
    const { race, phase } = this.round;
    const { width, height } = this.scale;
    const top = height - BOX.height - EDGE;
    addPlate(this, width / 2, top + BOX.height / 2, BOX.width, BOX.height, 'quiet');
    if (phase === 'finished') this.addResult(width / 2, top);
    else {
      const [title, details] =
        phase === 'ready'
          ? [t(race.course.track.name), describe(race)]
          : [t({ en: 'Paused', pl: 'Pauza' }), t({ en: 'Tap to keep racing', pl: 'Dotknij, żeby jechać dalej' })];
      addTitle(this, width / 2, top + 84, title!, 92);
      fitText(addLabel(this, width / 2, top + 196, details!, 52), BOX.width - 60);
    }

    const y = top + BOX.height - 96;
    const isCup = this.round.mode === 'cup';
    addButton(this, {
      x: width / 2 - 290,
      y,
      width: 370,
      label: isCup ? t({ en: 'Table', pl: 'Tabela' }) : t(COMMON.tracks),
      onPress: () => this.scene.start(isCup ? 'raceCup' : 'raceTracks'),
    });
    addButton(this, {
      x: width / 2 + 195,
      y,
      width: 560,
      label: phase === 'ready' ? 'Start' : phase === 'finished' ? (isCup ? t({ en: 'Next', pl: 'Dalej' }) : this.round.opened ? t({ en: 'New track', pl: 'Nowa trasa' }) : t(COMMON.playAgain)) : t({ en: 'Resume', pl: 'Jedź dalej' }),
      highlighted: true,
      onPress: () => this.pressMainButton(),
    });
  }

  private addResult(x: number, top: number): void {
    const { race, position, newRecord, prize, opened, mode } = this.round;
    const won = position === 1;
    const title = addTitle(this, x, top + 78, won ? t({ en: 'You win!', pl: 'Wygrana!' }) : placeName(position), 96, won ? 'teal' : 'silver');
    const time = `${t({ en: 'Time', pl: 'Czas' })} ${formatTime(race.time)}`;
    const news = opened && `${t({ en: 'New track', pl: 'Nowa trasa' })}: ${t(opened.name)}`;
    const addLines = (center: number, room: number, ...lines: (string | null)[]) =>
      lines.filter((line): line is string => !!line).forEach((line, i) => fitText(addLabel(this, center, top + 166 + i * 58, line, 52, i ? TEXT_COLORS.accent : TEXT_COLORS.plain), room));
    if (prize) {
      paintPortrait(this, prize);
      this.add.image(x - 340, top + 130, portraitImage(prize)).setScale(1.5);
      title.setX(x + 120);
      addLines(x + 120, 660, `${t({ en: 'New car', pl: 'Nowe auto' })}: ${t(prize.name)}!`, news ?? time);
      return;
    }
    if (mode === 'cup') {
      const points = POINTS[position - 1]!;
      addLines(x, BOX.width - 60, `${t({ en: `+${points} points`, pl: `+${points} pkt` })}, ${time.toLowerCase()}`);
      return;
    }
    const best = loadResult(race.course.track.id, conditionsOf(race.course.track)).best ?? race.time;
    addLines(x, BOX.width - 60, `${time}.  ${newRecord ? t({ en: 'New record!', pl: 'Nowy rekord!' }) : `${t(COMMON.record)} ${formatTime(best)}`}`, news);
  }

  private drawGame(): void {
    const { race, phase, position } = this.round;
    const { course, cars } = race;
    this.positionText.setText(`${phase === 'finished' ? position : playerPosition(race)}/${cars.length}`);
    this.lapText.setText(`${playerLap(race)}/${LAPS}`);
    this.timeText.setText(formatTime(race.time));
    this.bigText.setText(this.bigWord());
    this.drawSpeed(cars[0]!);
    const notice = this.notice();
    this.noticeText.setText(notice).setVisible(notice !== '');

    cars.forEach((car, i) => {
      const ground = heightAt(course, car.place);
      // Cień leży trochę w prawo i w dół, a pod lecącym autem odsuwa się i blednie.
      const lift = car.z - ground;
      this.shadows[i]!.setPosition(car.x + 1.5 + lift * 0.5, screenY(car.y, ground) + 1.2 + lift * 0.2)
        .setFrame(directionFrame(car.angle))
        .setAlpha(1 / (1 + lift * 0.06));
      this.cars[i]!.setPosition(car.x, screenY(car.y, car.z))
        .setFrame(carFrame(car.angle, this.steadyPose(car, i)))
        // Auto wysoko w powietrzu jest bliżej kamery.
        .setScale((1 + Math.min(0.35, lift * 0.009)) / CAR_DETAIL);
      this.beams[i]?.setPosition(car.x + Math.cos(car.angle) * 9, screenY(car.y + Math.sin(car.angle) * 9, ground));
      this.beams[i]?.setRotation(Math.atan2(Math.sin(car.angle) * VIEW, Math.cos(car.angle)));
      this.drawFlames(car, i);
      this.drawSmear(car, i, ground);
      this.drawSkids(car, i, ground);
    });
    this.skids.render();
    this.drawGhost();
    // Bliższe auta zasłaniają dalsze.
    cars
      .map((car, i) => ({ y: car.y, image: this.cars[i]! }))
      .sort((a, b) => a.y - b.y)
      .forEach(({ image }) => this.world.bringToTop(image));
    for (const { image, age } of this.puffs) if (age < 1) this.world.bringToTop(image);
    const [player] = cars;
    this.world.bringToTop(this.marker);
    this.marker.setPosition(player!.x, screenY(player!.y, player!.z) - 13 + Math.sin(this.time.now / 160)).setVisible(phase !== 'finished');

    this.moveView();
    if (!this.dots) return;
    this.dots.clear();
    const scale = this.mapScale();
    if (this.ghostCar?.visible) this.dots.fillStyle(GHOST.tint, 0.6).fillCircle(this.ghostCar.x * scale, ghostAt(this.round.ghost!, race.time)!.y * scale, 9);
    for (let i = cars.length - 1; i >= 0; i--) {
      const size = i ? 14 : 22;
      this.dots
        .fillStyle(i ? COLORS.floor : 0xffffff)
        .fillRect(cars[i]!.x * scale - size / 2 - 4, cars[i]!.y * scale - size / 2 - 4, size + 8, size + 8)
        .fillStyle(cars[i]!.model.color)
        .fillRect(cars[i]!.x * scale - size / 2, cars[i]!.y * scale - size / 2, size, size);
    }
  }

  /** Przezroczyste auto z najlepszego przejazdu. Tuż przy graczu blednie, żeby go nie zasłaniać. */
  private drawGhost(): void {
    const { race, phase, ghost } = this.round;
    if (!ghost || !this.ghostCar) return;
    const spot = phase === 'finished' || !race.time ? null : ghostAt(ghost, race.time);
    this.ghostCar.setVisible(!!spot);
    if (!spot) return;
    const player = race.cars[0]!;
    const away = Math.hypot(spot.x - player.x, spot.y - player.y);
    this.ghostCar
      .setPosition(spot.x, screenY(spot.y, spot.z))
      .setFrame(carFrame(spot.angle, carPose(0, 0)))
      .setAlpha(GHOST.alpha * Phaser.Math.Clamp(away / GHOST.near, 0.35, 1));
  }

  /** Podczas turbo z obu rur wydechowych strzelają płomienie, które migoczą i na koniec gasną. */
  private drawFlames(car: Car, index: number): void {
    const [cos, sin] = [Math.cos(car.angle), Math.sin(car.angle)];
    [-3.2, 3.2].forEach((side, i) => {
      const flame = this.flames[index * 2 + i]!.setVisible(car.boost > 0);
      if (!flame.visible) return;
      const size = Math.min(1.6, 0.5 + car.boost * 1.8) * (0.85 + Math.random() * 0.3);
      flame
        .setPosition(car.x - cos * 6 - sin * side, screenY(car.y - sin * 6 + cos * side, car.z))
        .setRotation(Math.atan2(sin * VIEW, cos))
        .setScale((size * Math.hypot(cos, sin * VIEW)) / DETAIL, 1 / DETAIL)
        .setFrame(Math.floor(this.time.now / 45 + i * 2 + index) % FLAME_FRAMES);
    });
  }

  /** Pozycja zmienia się dopiero, gdy nowa utrzyma się przez chwilę, bo inaczej auto by migało. */
  private steadyPose(car: Car, index: number): number {
    const wanted = carPose(car.pitchShown, car.rollShown);
    const now = this.time.now;
    const pose = (this.poses[index] ??= { shown: wanted, wanted, since: now });
    if (pose.wanted !== wanted) Object.assign(pose, { wanted, since: now });
    if (now - pose.since >= POSE_HOLD) pose.shown = wanted;
    return pose.shown;
  }

  /** Auto, które przejechało po plamie, rozciąga ją za sobą. Smuga blednie i rwie się na pasy. */
  private drawSmear(car: Car, index: number, ground: number): void {
    // Zaspa zostawia za autem tylko śnieżny pył.
    const stain = car.stain === 'drift' || car.stain === 'ice' ? null : car.stain;
    if (stain) this.smears[index] ??= { kind: stain, distance: 0, x: car.x, y: car.y, streaks: Array.from({ length: STREAKS }, () => 0.35 + Math.random() * 0.65) };
    const smear = this.smears[index];
    if (!smear) return;
    if (stain) Object.assign(smear, { kind: stain, distance: 0 });
    const [dx, dy] = [car.x - smear.x, car.y - smear.y];
    const moved = Math.hypot(dx, dy);
    if (moved < 0.7) return;
    const { color, rut, reach } = SMEARS[smear.kind];
    const steps = Math.ceil((moved * DETAIL) / 2);
    if (!car.flying) {
      // Smuga leży w poprzek ruchu auta, także gdy sunie ono bokiem.
      const [acrossX, acrossY] = [-dy / moved, dx / moved];
      smear.streaks.forEach((length, streak) => {
        const side = (streak - (STREAKS - 1) / 2) * 0.95;
        // Pod kołami zostaje więcej niż pod środkiem auta.
        const isWheel = Math.abs(side) > 2.8;
        // Plamę ciągną za sobą tylko te koła, które w nią wjechały.
        if (Math.abs(side) > 1 && !car.stained[side > 0 ? 1 : 0]) return;
        const left = 1 - smear.distance / (reach * length);
        if (left <= 0) return;
        for (let step = 0; step < steps; step++) {
          if (Math.random() > (stain ? 0.55 : 0.35 + left)) continue;
          const x = smear.x + (dx * step) / steps + acrossX * side;
          const y = smear.y + (dy * step) / steps + acrossY * side;
          const strength = stain ? 0.8 : (isWheel ? 0.9 : 0.6) * Math.min(1, left * 1.3);
          this.skids.fill(stain && isWheel ? rut : color, strength, Math.round(x * DETAIL) - 1, Math.round(screenY(y, ground) * DETAIL) - 1, 3, 2);
        }
      });
    }
    smear.distance += moved;
    [smear.x, smear.y] = [car.x, car.y];
    if (smear.distance > reach) this.smears[index] = null;
  }

  /** Pasy za tylnymi kołami, które zostają do końca wyścigu: na twardej drodze guma, a na miękkiej coraz głębsze i szersze koleiny. */
  private drawSkids(car: Car, index: number, ground: number): void {
    if (!car.skidding) {
      this.lastSkids[index] = null;
      return;
    }
    const { wear, course } = this.round.race;
    const { track } = course;
    const surface = isOffRoad(course, car.place) ? track.roadside : track.surface;
    const kind = wearKind(surface);
    const { trench, rim } = RUTS[surface] ?? RUTS.dirt!;
    // W pikselach obrazka ze śladami.
    const wheels = REAR_WHEELS.map((side) => {
      const [x, y] = wheelSpot(car, REAR_AXLE, side);
      return { x: x * DETAIL, y: screenY(y, ground) * DETAIL, worn: kind ? wearAt(wear, x, y) : 0 };
    });
    const last = this.lastSkids[index];
    wheels.forEach((wheel, i) => {
      const from = last?.[i] ?? wheel;
      const [dx, dy] = [wheel.x - from.x, wheel.y - from.y];
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 1.5));
      const width = 3 + Math.round(wheel.worn * (kind === 'rut' ? 6 : 3));
      const height = 2 + Math.round(wheel.worn * (kind === 'rut' ? 4 : 2));
      const stamp = (color: number, strength: number, first: number, grow: number) => {
        for (let step = first; step <= steps; step++) {
          const x = Math.round(from.x + (dx * step) / steps - width / 2);
          const y = Math.round(from.y + (dy * step) / steps - height / 2);
          this.skids.fill(color, strength, x - (grow ? 1 : 0), y, width + 2 * grow, height + 2 * grow);
        }
      };
      if (kind !== 'rut') return stamp(COLORS.floor, 1, 1, 0);
      // Najpierw jasny wał wypchnięty spod koła, a w nim ciemne dno. Dno zaczyna się wcześniej, żeby wał nie zasypał poprzedniego kawałka.
      stamp(rim, 0.55, 1, 1);
      stamp(trench, 0.9, last ? -5 : 1, 0);
    });
    this.lastSkids[index] = wheels;
  }

  /** Dym spod piszczących opon, kurz z pobocza i chmura przy lądowaniu. */
  private movePuffs(seconds: number): void {
    const { race, phase } = this.round;
    if (phase !== 'racing' && phase !== 'finished') return;
    const { dust } = lookOf(race.course.track);
    const isWet = race.rain > 0.5 || race.wetness > 0.35;
    race.cars.forEach((car, i) => {
      const isOff = isOffRoad(race.course, car.place);
      const speed = Math.hypot(car.vx, car.vy);
      const hasLanded = this.wasFlying[i] && !car.flying;
      this.wasFlying[i] = car.flying;
      this.sincePuff[i] = (this.sincePuff[i] ?? 0) + seconds;
      const tint = car.stain === 'drift' || (race.snow > 0.3 && car.boost <= 0 && car.stain !== 'puddle') ? SNOW_TINT : car.stain === 'puddle' ? SPLASH_TINT : car.boost > 0 ? BOOST_TINT : isOff ? dust : isWet ? SPLASH_TINT : 0xffffff;
      if (hasLanded && speed > 60) for (let n = 0; n < 4; n++) this.addPuff(car, tint);
      if (car.flying || this.sincePuff[i]! < PUFF_EVERY) return;
      if (car.skidding || car.boost > 0 || car.stain === 'puddle' || car.stain === 'drift' || (isOff && speed > 40)) {
        this.addPuff(car, tint);
        this.sincePuff[i] = 0;
      } else if ((isWet || race.snow > 0.3) && speed > 70 && this.sincePuff[i]! > 3 * PUFF_EVERY) {
        // Na mokrej drodze spod kół cały czas pryska woda.
        this.addPuff(car, tint);
        this.sincePuff[i] = 0;
      }
    });
    for (const puff of this.puffs) {
      if (puff.age >= 1) continue;
      puff.age += seconds / PUFF_LIFE;
      puff.image.x += puff.driftX * seconds;
      puff.image.y += (puff.driftY - 9) * seconds;
      puff.image.setVisible(puff.age < 1).setFrame(Math.min(PUFF_FRAMES - 1, Math.floor(puff.age * PUFF_FRAMES)));
    }
  }

  private addPuff(car: Car, tint: number): void {
    const puff = this.puffs.find(({ age }) => age >= 1);
    if (!puff) return;
    const side = Math.random() < 0.5 ? -4.6 : 4.6;
    const spread = () => (Math.random() - 0.5) * 5;
    puff.age = 0;
    puff.driftX = car.vx * 0.12 + spread() * 3;
    puff.driftY = car.vy * 0.12 * VIEW + spread() * 2;
    const x = car.x - Math.cos(car.angle) * 7 - Math.sin(car.angle) * side + spread();
    const y = car.y - Math.sin(car.angle) * 7 + Math.cos(car.angle) * side + spread();
    puff.image.setPosition(x, screenY(y, car.z)).setTint(tint).setFrame(0).setVisible(true);
  }

  /** Widok jedzie za graczem i pokazuje więcej drogi przed nim, ale nie wychodzi poza trasę. */
  private moveView(): void {
    const { cars, course } = this.round.race;
    const player = cars[0]!;
    const width = this.scale.width / this.unit;
    const height = this.scale.height / this.unit;
    const keepInside = (value: number, size: number, limit: number, outside = 0) =>
      size >= limit + 2 * outside ? (limit - size) / 2 : Phaser.Math.Clamp(value - size / 2, -outside, limit - size + outside);
    const { isWide } = this;
    // Poziomy ekran trzyma auto blisko środka. Pionowy jest wąski, za to wysoki, więc pokazuje więcej drogi przed autem.
    const [ahead, lead] = isWide ? [0.16, Phaser.Math.Clamp(player.vy * VIEW * 0.25, -height * 0.1, height * 0.1)] : [0.32, player.vy * VIEW * 0.5 + 12];
    const left = keepInside(player.x + player.vx * ahead, width, course.track.width, isWide ? this.outside : 0);
    const top = keepInside(screenY(player.y, 0) + lead, height, viewHeight(course.track.height));
    this.world.setPosition(-left * this.unit, -top * this.unit);
  }
}
