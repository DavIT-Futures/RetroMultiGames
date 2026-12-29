import * as Phaser from 'phaser';
import { version } from '../../package.json';
import { addJoystick } from '../joystick';
import { COMMON, GAME_NAMES, language, setLanguage, t, type Words } from '../language';
import { LEVELS } from '../levels';
import { PROJECT_URL, PUBLISHER_URL } from '../links';
import { clamp, PIXEL, ramp } from '../pixels';
import { loadResult } from '../race/results';
import { TRACKS } from '../race/tracks';
import { loadRecord } from '../records';
import { loadScore, type LevelGame } from '../scores';
import { fitScreen } from '../screen';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { PlaneHunt } from '../title/planes';
import { paintPoster, POSTER_WIDTH, type PosterName } from '../title/posters';
import { addButton, onResize } from '../ui';
import { confirmStarted, type Update } from '../updates';

const record = (score: number) => (score ? `${t(COMMON.record)} ${score}` : '');
const wins = (game: LevelGame) => {
  const all = LEVELS.reduce((sum, { id }) => sum + loadScore(game, id).wins, 0);
  return all ? t({ en: `Wins ${all}`, pl: `Wygrane ${all}` }) : '';
};
const wonTracks = () => {
  const won = TRACKS.filter(({ id }) => loadResult(id).wins > 0).length;
  return won ? t({ en: `Tracks won ${won} of ${TRACKS.length}`, pl: `Wygrane trasy ${won} z ${TRACKS.length}` }) : '';
};

interface GameEntry {
  poster: PosterName;
  scene: string;
  hint: Words;
  result: () => string;
  /** Barwa ramki i kropki. */
  color: number;
}

const GAMES: GameEntry[] = [
  { poster: 'race', scene: 'raceMode', hint: { en: 'Race sideways through the bends', pl: 'Wyścigi bokiem przez zakręty' }, result: wonTracks, color: 0x5ca4f8 },
  { poster: 'snake', scene: 'snake', hint: { en: 'Eat apples, not your own tail', pl: 'Jedz jabłka i nie ugryź ogona' }, result: () => record(loadRecord('snake')), color: 0x9cd848 },
  { poster: 'mole', scene: 'mole', hint: { en: 'Collect seeds, dodge the weasels', pl: 'Zbieraj ziarna, uciekaj łasicom' }, result: () => record(loadRecord('mole')), color: 0xf09cb0 },
  { poster: 'gomoku', scene: 'gomokuLevel', hint: { en: 'Get five in a row', pl: 'Ułóż pięć w rzędzie' }, result: () => wins('gomoku'), color: 0x74ccec },
  { poster: 'blocks', scene: 'blocks', hint: { en: 'Fill whole rows', pl: 'Układaj pełne rzędy' }, result: () => record(loadRecord('blocks')), color: 0x3fd6b8 },
  { poster: 'ticTacToe', scene: 'ticTacToeLevel', hint: { en: 'Three in a row wins', pl: 'Trzy w rzędzie wygrywają' }, result: () => wins('ticTacToe'), color: 0x9c8cf4 },
];

const CARD_WIDTH = POSTER_WIDTH * PIXEL;
/** Tyle miejsca na szerokość ma nazwa gry na plakacie. */
const NAME_WIDTH = 784;
/** Odstęp między środkami plakatów. Jest mniejszy od ekranu, więc zawsze widać brzeg sąsiedniej gry. */
const STEP = CARD_WIDTH + 28;
const CARD_TOP = 262;
const BELOW_CARD = 336;
/** Tyle musi przesunąć się palec, żeby to było przewijanie, a nie dotknięcie. */
const DRAG = 18;
/** Prędkość machnięcia w pikselach na milisekundę, która zmienia ekran. */
const FLICK = 0.45;
/** Tyle czasu w jednej klatce zajmuje malowanie plakatów. */
const WORK_TIME = 13;
/** Na plakat, na który ktoś właśnie patrzy, idzie więcej czasu. */
const URGENT_WORK_TIME = 40;
const MAX_TILT = 24;
/** Obrót kółka lub gest na touchpadzie: tyle pikseli na pierwszą zmianę gry i tyle na każdą kolejną. */
const WHEEL_FIRST = 30;
const WHEEL_NEXT = 280;
/** Po takiej przerwie w milisekundach zaczyna się nowy gest. */
const WHEEL_PAUSE = 180;
const PAGE_KEY = 'retromultigames.lastGame';
const SWIPED_KEY = 'retromultigames.swiped';

interface Card {
  container: Phaser.GameObjects.Container;
  shade: Phaser.GameObjects.Rectangle;
  button: Phaser.GameObjects.Container;
}

interface Drag {
  /** Miejsce palca i przewinięcie na początku ruchu. */
  x: number;
  at: number;
  moved: boolean;
  /** Ostatni ruch i jego prędkość w pikselach na milisekundę. */
  lastX: number;
  lastTime: number;
  speed: number;
}

/** Ekran tytułowy: każda gra ma własny plakat, a plakaty przewija się palcem w bok. */
export class TitleScene extends Phaser.Scene {
  private cards: Card[] = [];
  private dots: Phaser.GameObjects.Rectangle[] = [];
  private work: { page: number; steps: Generator<void> }[] = [];
  private stick!: Phaser.GameObjects.Image;
  /**
   * Miejsce przewinięcia: 0 to pierwsza gra, 1 to druga. Gry tworzą koło, więc za ostatnią znowu jest pierwsza,
   * a liczba może rosnąć bez końca. Numer gry daje indexOf.
   */
  private readonly scroll = { at: 0 };
  private page = 0;
  private readonly wheel = { time: 0, sum: 0, steps: 0 };
  private planes!: PlaneHunt;
  private drag: Drag | null = null;

  constructor() {
    super('title');
  }

  create(): void {
    fitScreen(this, false);
    this.cards = [];
    this.dots = [];
    this.drag = null;
    this.page = clamp(GAMES.findIndex(({ poster }) => poster === load(PAGE_KEY)), 0, GAMES.length - 1);
    this.scroll.at = this.page;

    this.addBackground();
    this.addHeader();
    this.addLanguageSwitch();
    this.addCards();
    this.addPager();
    this.addFooter();
    this.planes = new PlaneHunt(this, { bottom: CARD_TOP - 14, ground: this.scale.height });
    this.listen();
    this.place();
    if (!load(SWIPED_KEY)) this.showHint();

    const relayout = () => this.scene.restart();
    onResize(this, relayout);
    this.registry.events.on('setdata', relayout);
    this.registry.events.on('changedata-update', relayout);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.registry.events.off('setdata', relayout);
      this.registry.events.off('changedata-update', relayout);
      this.tweens.killTweensOf(this.scroll);
    });

    confirmStarted();
  }

  override update(_time: number, delta: number): void {
    this.paintPosters();
    this.planes.update(Math.min(delta, 50) / 1000);
  }

  /** Maluje plakaty, zaczynając od najbliższego. W czasie przewijania czeka, żeby ruch był płynny. */
  private paintPosters(): void {
    if (!this.work.length || this.drag?.moved || !Number.isInteger(this.scroll.at)) return;
    this.work.sort((a, b) => Math.abs(distance(a.page, this.page)) - Math.abs(distance(b.page, this.page)));
    const { page, steps } = this.work[0]!;
    const end = performance.now() + (page === indexOf(this.page) ? URGENT_WORK_TIME : WORK_TIME);
    while (performance.now() < end) {
      if (steps.next().done) {
        this.work.shift();
        return;
      }
    }
  }

  private addBackground(): void {
    const { width, height } = this.scale;
    const graphics = this.add.graphics();
    graphics.fillGradientStyle(0x2a2466, 0x2a2466, COLORS.floor, COLORS.floor).fillRect(0, 0, width, height);
  }

  /** Joystick i nazwa, a po bokach pasy biegnące do brzegów ekranu. */
  private addHeader(): void {
    const { width } = this.scale;
    const left = width / 2 - 490;
    const size = 72;
    const textLeft = left + 188;
    const stripes = this.add.graphics();
    COLORS.stripes.forEach((color, i) => {
      stripes.fillStyle(color).fillRect(textLeft + 5 * size + 28, 146 + i * 14, width, 14);
      stripes.fillRect(0, 146 + i * 14, left - 28, 14);
    });
    ['RETRO MULTI', 'GAMES'].forEach((line, i) => {
      this.add
        .text(textLeft, 54 + i * 92, line, { fontFamily: TITLE_FONT, fontSize: size, color: COLORS.title })
        .setShadow(6, 6, COLORS.titleShadow, 0);
    });

    // Rysunek ma 60 rzędów: od 42. zaczyna się podstawa, a gałka obraca się wokół 44.
    const [x, top] = [left + 80, 40];
    const base = addJoystick(this, x, top, 160).setOrigin(0.5, 0);
    const { width: w, height: h } = base.frame;
    const cut = Math.round((h * 42) / 60);
    base.setCrop(0, cut, w, h - cut);
    const pivot = (h * 44) / 60;
    this.stick = addJoystick(this, x, top + pivot * PIXEL, 160)
      .setOrigin(0.5, pivot / h)
      .setCrop(0, 0, w, cut);
  }

  /** Przełącznik EN/PL na pasach obok nazwy. Dotknięcie w dowolnym miejscu zmienia język na drugi. */
  private addLanguageSwitch(): void {
    const [half, height, border] = [104, 84, 8];
    const graphics = this.add
      .graphics()
      .fillStyle(COLORS.buttonBorder)
      .fillRect(-half + border, -height / 2, 2 * (half - border), height)
      .fillRect(-half, -height / 2 + border, 2 * half, height - 2 * border);
    const isEnglish = language() === 'en';
    // Wybrany język ma jasne tło, a drugi ciemne, jak zwykły przycisk.
    graphics.fillStyle(COLORS.button).fillRect(isEnglish ? 0 : -half + border, -height / 2 + border, half - border, height - 2 * border);
    const labels = ['EN', 'PL'].map((label, i) =>
      this.add
        .text((i ? 1 : -1) * (half - border / 2) * 0.5, 0, label, {
          fontFamily: TEXT_FONT,
          fontSize: 64,
          color: isEnglish === (i === 0) ? COLORS.textOnAccent : COLORS.text,
        })
        .setOrigin(0.5),
    );
    // Pole dotyku jest większe od rysunku, żeby łatwo było trafić palcem.
    this.add
      .container(this.scale.width / 2 + 386, 181, [graphics, ...labels])
      .setSize(2 * half + 60, height + 60)
      .setInteractive()
      .on('pointerup', () => {
        if (!this.isTap()) return;
        setLanguage(isEnglish ? 'pl' : 'en');
        this.scene.restart();
      });
  }

  private addCards(): void {
    const height = PIXEL * Math.floor((this.scale.height - CARD_TOP - BELOW_CARD) / PIXEL);
    this.work = [];
    // Po zmianie rozmiaru okna stare plakaty tylko zajmowałyby pamięć.
    for (const key of this.textures.getTextureKeys()) {
      if (key.startsWith('poster-') && !key.endsWith(`-${height}`)) this.textures.remove(key);
    }

    GAMES.forEach((game, i) => {
      const { poster, hint, result, color } = game;
      const container = this.add.container(0, CARD_TOP + height / 2);
      const back = this.add.rectangle(0, 0, CARD_WIDTH - 20, height - 20, COLORS.button).setStrokeStyle(8, color);
      container.add(back);
      const texture = `poster-${poster}-${height}`;
      const show = () => {
        back.destroy();
        container.addAt(this.add.image(0, 0, texture).setScale(PIXEL), 0);
      };
      if (this.textures.exists(texture)) show();
      else {
        const frame = ramp(shadeOf(color, 0.3), shadeOf(color, 0.65), color, 0xffffff);
        const steps = paintPoster(poster, height / PIXEL, frame, (picture) => {
          picture.addTo(this, texture);
          show();
        });
        this.work.push({ page: i, steps });
      }

      const name = t(GAME_NAMES[poster]).split('\n');
      const longest = Math.max(...name.map((line) => line.length));
      const fontSize = Math.min(name.length === 1 ? 168 : 80, Math.floor(NAME_WIDTH / longest / 8) * 8);
      const lineHeight = fontSize + 24;
      const nameTop = -height / 2 + 56 + (name.length === 1 ? (184 - fontSize) / 2 : 0);
      name.forEach((line, l) => {
        const text = this.add
          .text(0, nameTop + l * lineHeight, line, { fontFamily: TITLE_FONT, fontSize, color: '#ffffff' })
          .setOrigin(0.5, 0)
          .setStroke('#0b0814', 14)
          .setShadow(8, 10, '#0b0814', 0, true, true);
        const gradient = text.context.createLinearGradient(0, 0, 0, text.height);
        const css = Phaser.Display.Color.IntegerToColor(color).rgba;
        // Litery jak z chromu: jasna góra, linia horyzontu i barwny dół.
        gradient.addColorStop(0.1, '#ffffff');
        gradient.addColorStop(0.5, '#fff4dc');
        gradient.addColorStop(0.52, css);
        gradient.addColorStop(0.95, '#ffffff');
        container.add(text.setFill(gradient));
      });

      const bottom = height / 2;
      const done = result();
      const small = (y: number, label: string, css: string) =>
        container.add(
          this.add
            .text(0, y, label, { fontFamily: TEXT_FONT, fontSize: 60, color: css })
            .setOrigin(0.5)
            .setShadow(3, 4, '#0b0814', 0),
        );
      small(bottom - (done ? 300 : 262), t(hint), COLORS.text);
      if (done) small(bottom - 236, done, COLORS.accent);
      const button = addButton(this, {
        x: 0,
        y: bottom - 118,
        width: 560,
        height: 144,
        label: t({ en: 'Play', pl: 'Graj' }),
        highlighted: true,
        fontSize: 96,
        onPress: () => this.play(i),
      });
      // Sąsiednie plakaty są przygaszone, więc widać, który jest wybrany.
      const shade = this.add.rectangle(0, 0, CARD_WIDTH - 12, height - 12, COLORS.floor);
      container.add([button, shade]);
      this.cards.push({ container, shade, button });
    });
  }

  /** Kropki i strzałki pod plakatem. */
  private addPager(): void {
    const { width, height } = this.scale;
    const y = height - BELOW_CARD + 62;
    GAMES.forEach((_, i) => {
      const x = width / 2 + (i - (GAMES.length - 1) / 2) * 84;
      this.dots.push(this.add.rectangle(x, y, 24, 24, COLORS.boardLine));
      this.add
        .zone(x, y, 84, 110)
        .setInteractive()
        .on('pointerup', () => this.isTap() && this.goTo(this.page + distance(i, this.page)));
    });
    for (const side of [-1, 1]) {
      const graphics = this.add.graphics().fillStyle(COLORS.buttonBorder);
      // Schodkowa strzałka z kwadratów.
      for (let i = 0; i < 5; i++) graphics.fillRect(side > 0 ? -20 + i * 8 : 12 - i * 8, -40 + i * 8, 8, 80 - i * 16);
      const arrow = this.add.container(width / 2 + side * 380, y, [graphics]).setSize(170, 120).setInteractive();
      arrow.on('pointerup', () => this.isTap() && this.goTo(this.page + side));
      this.tweens.add({ targets: graphics, x: side * 12, duration: 520, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [3] });
    }
  }

  private addFooter(): void {
    const { width, height } = this.scale;
    const y = height - 142;
    const update = this.registry.get('update') as Update | undefined;
    if (update) {
      addButton(this, { x: width / 2, y, width: 950, label: t({ en: 'New version! Tap to update', pl: 'Jest nowa wersja! Dotknij' }), highlighted: true, onPress: update.apply });
    } else {
      const open = (url: string) => () => window.open(url, '_blank', 'noopener');
      addButton(this, { x: width / 2 - 245, y, width: 460, height: 108, label: t({ en: 'Project page', pl: 'Strona projektu' }), onPress: open(PROJECT_URL) });
      addButton(this, { x: width / 2 + 245, y, width: 460, height: 108, label: 'DavIT Futures', onPress: open(PUBLISHER_URL) });
    }
    this.add
      .text(width / 2 - 296, height - 42, `${t({ en: 'Version', pl: 'Wersja' })} ${version}`, { fontFamily: TEXT_FONT, fontSize: 48, color: COLORS.text })
      .setOrigin(0.5);
  }

  private listen(): void {
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer, touched: Phaser.GameObjects.GameObject[]) => {
      this.tweens.killTweensOf(this.scroll);
      this.planes.tap(pointer.worldX, pointer.worldY, touched.length > 0);
      this.drag = { x: pointer.worldX, at: this.scroll.at, moved: false, lastX: pointer.worldX, lastTime: pointer.downTime, speed: 0 };
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      const { drag } = this;
      if (!pointer.isDown || !drag) {
        this.showCursor(pointer.worldX, pointer.worldY);
        return;
      }
      const now = pointer.moveTime;
      drag.speed = drag.speed * 0.4 + ((pointer.worldX - drag.lastX) / Math.max(1, now - drag.lastTime)) * 0.6;
      drag.lastX = pointer.worldX;
      drag.lastTime = now;
      const shift = pointer.worldX - drag.x;
      if (!drag.moved && Math.abs(shift) < DRAG) return;
      if (!drag.moved) {
        drag.moved = true;
        for (const { button } of this.cards) button.setScale(1);
      }
      // Bez skoku o próg na początku ruchu.
      this.scroll.at = drag.at - (shift - Math.sign(shift) * DRAG) / STEP;
      this.place();
    });
    const release = (pointer: Phaser.Input.Pointer, touched: Phaser.GameObjects.GameObject[] = []) => {
      const { drag } = this;
      this.drag = null;
      if (!drag) return;
      if (!drag.moved) {
        if (touched.length) {
          if (!this.tweens.isTweening(this.scroll)) this.goTo(this.page);
        } else this.tapAt(pointer.worldX, pointer.worldY);
        return;
      }
      // Zatrzymany palec nie jest już machnięciem.
      const speed = pointer.upTime - drag.lastTime < 80 ? drag.speed : 0;
      const start = Math.round(drag.at);
      const moved = this.scroll.at - start;
      // Szybkie machnięcie zmienia grę, nawet gdy palec przeszedł mały kawałek.
      const isFlick = Math.abs(speed) > FLICK && speed * moved < 0;
      const pages = isFlick || Math.abs(moved) > 0.2 ? Math.max(1, Math.round(Math.abs(moved))) : 0;
      this.goTo(start + Math.sign(moved) * pages);
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') this.goTo(this.page - 1);
      else if (event.key === 'ArrowRight') this.goTo(this.page + 1);
      else if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) this.play(indexOf(this.page));
    });
    this.input.on('wheel', (pointer: Phaser.Input.Pointer, _over: unknown, deltaX: number, deltaY: number) => this.turnWheel(pointer.event as Event, deltaX, deltaY));
  }

  /** Jeden ząbek kółka albo jeden gest na touchpadzie to jedna gra. Dopiero długie kręcenie przewija dalej. */
  private turnWheel(event: Event, deltaX: number, deltaY: number): void {
    const { wheel } = this;
    // Czas zdarzenia, a nie jego obsługi, bo przy wolnym rysowaniu zdarzenia czekają w kolejce.
    const now = event.timeStamp;
    // Firefox liczy kółko w wierszach, a nie w pikselach.
    const unit = 'deltaMode' in event && event.deltaMode ? 33 : 1;
    const delta = (Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY) * unit;
    if (now - wheel.time > WHEEL_PAUSE || delta * wheel.sum < 0) Object.assign(wheel, { sum: 0, steps: 0 });
    wheel.time = now;
    wheel.sum += delta;
    const size = Math.abs(wheel.sum);
    const steps = size < WHEEL_FIRST ? 0 : 1 + Math.floor((size - WHEEL_FIRST) / WHEEL_NEXT);
    if (steps <= wheel.steps) return;
    this.goTo(this.page + Math.sign(wheel.sum));
    wheel.steps = steps;
  }

  /** Myszą: celownik na niebie, a na plakatach łapka. */
  private showCursor(x: number, y: number): void {
    const isOnCard = this.cardAt(x, y) !== null;
    this.input.manager.canvas.style.cursor = y < CARD_TOP ? 'crosshair' : isOnCard ? 'pointer' : 'default';
  }

  /** Miejsce plakatu pod palcem na przewijanej taśmie albo null. */
  private cardAt(x: number, y: number): number | null {
    if (y < CARD_TOP || y > this.scale.height - BELOW_CARD) return null;
    const at = this.scroll.at + (x - this.scale.width / 2) / STEP;
    const page = Math.round(at);
    return Math.abs(at - page) * STEP < CARD_WIDTH / 2 ? page : null;
  }

  /** Dotknięcie wybranego plakatu włącza grę, a sąsiedniego przewija do niego. */
  private tapAt(x: number, y: number): void {
    const page = this.cardAt(x, y);
    if (page !== null && page === this.page && Math.abs(this.scroll.at - page) < 0.05) this.play(indexOf(page));
    else this.goTo(page ?? this.page);
  }

  private isTap(): boolean {
    return !!this.drag && !this.drag.moved;
  }

  private goTo(page: number): void {
    if (page !== this.page) save(SWIPED_KEY, '1');
    this.page = page;
    save(PAGE_KEY, GAMES[indexOf(page)]!.poster);
    this.tweens.killTweensOf(this.scroll);
    const duration = 260 + Math.min(3, Math.abs(this.scroll.at - this.page)) * 110;
    this.tweens.add({ targets: this.scroll, at: this.page, duration, ease: 'Cubic.easeOut', onUpdate: () => this.place() });
  }

  /** Włącza grę o podanym numerze, a jeśli jest obok, najpierw do niej przewija. */
  private play(index: number): void {
    const away = distance(index, this.page);
    if (away) {
      this.goTo(this.page + away);
      return;
    }
    save(PAGE_KEY, GAMES[index]!.poster);
    this.input.manager.canvas.style.cursor = 'default';
    // Puste dane są potrzebne, bo bez nich Phaser oddaje ekranowi gry dane z poprzedniej partii.
    this.scene.start(GAMES[index]!.scene, {});
  }

  /** Ustawia plakaty, kropki i joystick do miejsca przewinięcia. */
  private place(): void {
    const { width } = this.scale;
    const { at } = this.scroll;
    this.cards.forEach(({ container, shade }, i) => {
      const away = distance(i, at);
      container.x = Math.round(width / 2 + away * STEP);
      container.setVisible(Math.abs(away) * STEP < width / 2 + CARD_WIDTH / 2);
      shade.setAlpha(clamp(Math.abs(away)) * 0.4);
    });
    this.dots.forEach((dot, i) => {
      const near = clamp(1 - Math.abs(distance(i, at)));
      dot.setSize(24 + near * 32, 24).setOrigin(0.5);
      dot.setFillStyle(near > 0.5 ? GAMES[i]!.color : COLORS.boardLine);
    });
    // Gałka joysticka wychyla się w stronę, w którą jedzie ekran.
    this.stick.setAngle(clamp((at - Math.round(at)) * 2, -1, 1) * MAX_TILT);
  }

  /** Przy pierwszych uruchomieniach plakat sam lekko się przesuwa i pokazuje, że obok jest następna gra. */
  private showHint(): void {
    this.tweens.add({
      targets: this.scroll,
      at: this.page + 0.16,
      delay: 1400,
      duration: 380,
      yoyo: true,
      repeat: 1,
      repeatDelay: 2600,
      ease: 'Sine.easeInOut',
      onUpdate: () => this.place(),
    });
  }
}

/** Numer gry w danym miejscu przewinięcia. */
const indexOf = (page: number): number => ((page % GAMES.length) + GAMES.length) % GAMES.length;

/** O ile miejsc od danego przewinięcia leży gra, najkrótszą drogą po kole. */
function distance(index: number, at: number): number {
  const away = index - at;
  return away - Math.round(away / GAMES.length) * GAMES.length;
}

function shadeOf(color: number, part: number): number {
  const channel = (shift: number) => Math.round(((color >> shift) & 255) * part) << shift;
  return channel(16) | channel(8) | channel(0);
}

function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function save(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    // Przeglądarka może blokować zapis. Ekran działa wtedy dalej, tylko nie pamięta ostatniej gry.
    console.warn('Nie udało się zapisać ostatniej gry', error);
  }
}
