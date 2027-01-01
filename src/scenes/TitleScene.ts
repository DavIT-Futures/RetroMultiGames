import * as Phaser from 'phaser';
import { version } from '../../package.json';
import { addJoystick } from '../joystick';
import { COMMON, GAME_NAMES, language, setLanguage, t } from '../language';
import { LEVELS } from '../levels';
import { PROJECT_URL, PUBLISHER_URL } from '../links';
import { loadOptions, saveOptions } from '../race/options';
import { loadResult } from '../race/results';
import { TRACKS } from '../race/tracks';
import { addButton, addLabel, addPlate, addTitle, fitText, pressable, TEXT_COLORS } from '../race/ui';
import { loadRecord } from '../records';
import { loadScore, type LevelGame } from '../scores';
import { fitScreen } from '../screen';
import { Ball } from '../title/ball';
import { update as updateMusic } from '../title/music';
import tilesUrl from '../title/kafelki.webp';
import tallUrl from '../title/pion.webp';
import { PlaneHunt } from '../title/planes';
import wideUrl from '../title/poziom.webp';
import { onResize } from '../ui';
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

interface SmallGame {
  name: keyof typeof GAME_NAMES;
  scene: string;
  result: () => string;
  /** Barwa ramki. */
  color: number;
}

/** Małe gry obok wyścigów, w kolejności kafelków w kafelki.webp. */
const GAMES: SmallGame[] = [
  { name: 'hornet', scene: 'hornet', result: () => record(loadRecord('hornet')), color: 0x58c8ff },
  { name: 'snake', scene: 'snake', result: () => record(loadRecord('snake')), color: 0x9cd848 },
  { name: 'mole', scene: 'mole', result: () => record(loadRecord('mole')), color: 0xf09cb0 },
  { name: 'gomoku', scene: 'gomokuLevel', result: () => wins('gomoku'), color: 0x74ccec },
  { name: 'checkers', scene: 'checkersLevel', result: () => wins('checkers'), color: 0xff8a70 },
  { name: 'chess', scene: 'chessLevel', result: () => wins('chess'), color: 0xf4dcae },
  { name: 'blocks', scene: 'blocks', result: () => record(loadRecord('blocks')), color: 0x3fd6b8 },
  { name: 'bricks', scene: 'bricks', result: () => record(loadRecord('bricks')), color: 0xff8a7c },
  { name: 'ticTacToe', scene: 'ticTacToeLevel', result: () => wins('ticTacToe'), color: 0x9c8cf4 },
];
const TILE = 320;

/** Wysokość dolnego panelu z małymi grami. */
const PANEL = { tall: 560, wide: 268 };
/** W tej części wysokości obrazu kończą się koła auta. */
const CAR_BOTTOM = { tall: 0.695, wide: 0.735 };
const PANEL_COLOR = 0x14113a;

/** Ekran startowy: na całym ekranie wyścigi, czyli główna gra, a na dole małe kafelki z resztą gier. */
export class TitleScene extends Phaser.Scene {
  private planes!: PlaneHunt;
  private ball!: Ball;
  private isWide = false;

  constructor() {
    super('title');
  }

  preload(): void {
    // Obraz na drugie ułożenie ekranu wczytuje się dopiero po obróceniu.
    this.isWide = fitScreen(this, true);
    const image = this.isWide ? 'title-wide' : 'title-tall';
    if (!this.textures.exists(image)) this.load.image(image, this.isWide ? wideUrl : tallUrl);
    if (!this.textures.exists('title-tiles')) this.load.spritesheet('title-tiles', tilesUrl, { frameWidth: TILE, frameHeight: TILE });
  }

  create(): void {
    const { width, height } = this.scale;
    const panelTop = height - (this.isWide ? PANEL.wide : PANEL.tall);
    this.addPicture();
    this.planes = this.isWide
      ? new PlaneHunt(this, { top: 60, bottom: 330, launcher: { x: width - 110, y: panelTop + 4 } }, { x: 40, y: panelTop + 124, origin: 0 })
      : new PlaneHunt(this, { top: 190, bottom: Math.round(height * 0.29), launcher: { x: width - 100, y: panelTop + 4 } }, { x: width - 44, y: panelTop + 44, origin: 1 });
    this.addPanel(panelTop);
    this.planes.raiseLauncher();
    this.addHeader();
    const button = this.addRace(panelTop);
    this.ball = new Ball(this, { size: this.isWide ? 92 : 116, floor: panelTop + 4, step: { x: button.x, y: button.y - button.height / 2 + 4, width: button.width } });
    if (this.isWide) this.addWideGames(panelTop);
    else this.addTallGames(panelTop);
    this.listen();

    const relayout = () => this.scene.restart();
    onResize(this, relayout);
    this.registry.events.on('setdata', relayout);
    this.registry.events.on('changedata-update', relayout);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.registry.events.off('setdata', relayout);
      this.registry.events.off('changedata-update', relayout);
    });

    confirmStarted();
  }

  override update(_time: number, delta: number): void {
    const seconds = Math.min(delta, 50) / 1000;
    this.planes.update(seconds);
    this.ball.update(seconds);
  }

  /** Obraz wypełnia ekran od góry. Jego dół chowa się za panelem, a przy niskim ekranie znika kawałek nieba. */
  private addPicture(): void {
    const { width, height } = this.scale;
    // Tyle obrazu musi zakryć jego dół, a reszta jest już pod panelem.
    const covered = height - (this.isWide ? PANEL.wide - 60 : 130);
    const image = this.add.image(width / 2, 0, this.isWide ? 'title-wide' : 'title-tall').setOrigin(0.5, 0);
    image.setScale(Math.max(width / image.width, covered / image.height));
    // Auto stoi tuż nad panelem albo nad przyciskiem, który w pionie jest pod nim.
    const under = this.isWide ? height - PANEL.wide - 20 : height - PANEL.tall - 235;
    const lowest = Math.min(0, under - image.displayHeight * (this.isWide ? CAR_BOTTOM.wide : CAR_BOTTOM.tall));
    image.y = Math.max(covered - image.displayHeight, lowest);
    // Na wysokim telefonie szeroki obraz ma zapas po bokach, a auto stoi trochę z prawej.
    if (!this.isWide) image.x -= Math.min((image.displayWidth - width) / 2, image.displayWidth * 0.02);
  }

  private addPanel(top: number): void {
    const { width, height } = this.scale;
    this.add
      .graphics()
      .fillGradientStyle(0x080618, 0x080618, 0x080618, 0x080618, 0, 0, 0.5, 0.5)
      .fillRect(0, top - 90, width, 90)
      .fillGradientStyle(0x2c2868, 0x2c2868, PANEL_COLOR, PANEL_COLOR)
      .fillRect(0, top, width, height - top)
      .fillStyle(0xa8b4f0)
      .fillRect(0, top, width, 5);
  }

  /** U góry mała nazwa całego zbioru gier oraz przełączniki muzyki i języka. */
  private addHeader(): void {
    const { width } = this.scale;
    const y = 74;
    this.add
      .graphics()
      .fillGradientStyle(0x0c1c54, 0x0c1c54, 0x0c1c54, 0x0c1c54, 0.6, 0.6, 0, 0)
      .fillRect(0, 0, width, 190);
    const stick = addJoystick(this, 82, y, 160);
    stick.setScale(100 / stick.height);
    const title = addTitle(this, 134, y, 'RETRO MULTI GAMES', 54, 'teal');
    fitText(title.setOrigin(0, 0.5), 560);
    this.addMusicSwitch(width - 290, y);

    const isEnglish = language() === 'en';
    const plate = addPlate(this, 0, 0, 190, 84, 'plain');
    const chosen = addPlate(this, isEnglish ? -45 : 45, 0, 88, 70, 'bright');
    const labels = ['EN', 'PL'].map((label, i) => addLabel(this, i ? 45 : -45, 0, label, 46, isEnglish === (i === 0) ? TEXT_COLORS.dark : TEXT_COLORS.plain));
    // Pole dotyku jest większe od rysunku, żeby łatwo było trafić palcem.
    pressable(this.add.container(width - 128, y, [plate, chosen, ...labels]).setSize(230, 130), () => {
      setLanguage(isEnglish ? 'pl' : 'en');
      this.scene.restart();
    });
  }

  /** Przycisk z nutą. Przekreślona nuta znaczy, że muzyka jest wyłączona. */
  private addMusicSwitch(x: number, y: number): void {
    const note = this.add.graphics();
    const paint = () => {
      const isOn = loadOptions().music === 'on';
      const color = isOn ? 0x5cf0d8 : 0x8c88b8;
      note.clear().fillStyle(color).fillEllipse(-13, 17, 21, 16).fillEllipse(15, 11, 21, 16);
      note.fillRect(-7, -20, 5, 37).fillRect(21, -26, 5, 37).fillPoints([{ x: -7, y: -20 }, { x: 26, y: -27 }, { x: 26, y: -15 }, { x: -7, y: -8 }] as Phaser.Math.Vector2[], true);
      if (!isOn) note.lineStyle(7, 0xff7a5c).lineBetween(-27, 26, 27, -26);
    };
    paint();
    // Pole dotyku kończy się tam, gdzie zaczyna się przełącznik języka.
    pressable(this.add.container(x, y, [addPlate(this, 0, 0, 84, 84, 'plain'), note]).setSize(94, 130), () => {
      saveOptions({ music: loadOptions().music === 'on' ? 'off' : 'on' });
      paint();
      updateMusic(this.game);
    });
  }

  /** Wielka nazwa wyścigów i przycisk, który je włącza. */
  private addRace(panelTop: number): Phaser.GameObjects.Container {
    const { width, height } = this.scale;
    const isWide = this.isWide;
    const x = isWide ? Math.max(500, width * 0.25) : width / 2;
    const size = isWide ? 190 : width > 1200 ? 200 : 240;
    const top = isWide ? 235 : 290 + (height - 1920) * 0.1;
    // Słowa nazwy stoją jedno pod drugim, na przemian przesunięte w lewo i w prawo.
    const words = t(GAME_NAMES.race).split('\n');
    words.forEach((word, i) => {
      const shift = words.length > 1 ? (i - 0.5) * size * 0.5 : 0;
      fitText(addTitle(this, x + shift, top + i * size * 0.86, word, size), isWide ? 860 : width - 120).setAngle(-4);
    });
    const y = top + (words.length - 1) * size * 0.86;
    const shadowed = (dy: number, words: string, color?: string) =>
      this.add.existing(addLabel(this, x, y + dy, words, 58, color).setStroke('#120c34', 12).setShadow(0, 4, '#0b0814', 6, true, true));
    shadowed(size * 0.72, t({ en: 'Race sideways through the bends', pl: 'Wyścigi bokiem przez zakręty' }));
    const done = wonTracks();
    if (done) shadowed(size * 0.72 + 66, done, TEXT_COLORS.accent);

    const button = addButton(this, {
      x,
      y: isWide ? (y + size * 0.72 + 66 + panelTop) / 2 + 12 : panelTop - 140,
      width: isWide ? 560 : 700,
      height: isWide ? 150 : 180,
      label: t({ en: 'Race!', pl: 'Ścigaj się!' }),
      highlighted: true,
      fontSize: isWide ? 92 : 108,
      onPress: () => this.play('raceMode'),
    });
    // Przycisk lekko pulsuje, więc od razu widać, od czego zacząć.
    const glow = this.add.image(0, 0, (button.list[0] as Phaser.GameObjects.Image).texture.key).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    button.addAt(glow, 1);
    this.tweens.add({ targets: glow, alpha: 0.22, duration: 850, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return button;
  }

  private addTallGames(top: number): void {
    const { width, height } = this.scale;
    addLabel(this, 44, top + 44, t({ en: 'More retro games', pl: 'Inne gry retro' }), 44).setOrigin(0, 0.5);
    // Trzy rzędy, a w nich obrazki z napisami obok, bo wszystkie gry w jednym rzędzie byłyby za małe na palec.
    const columns = Math.ceil(GAMES.length / 3);
    const step = Math.min(400, (width - 36) / columns);
    GAMES.forEach((game, i) => this.addRowTile(game, i, width / 2 + ((i % columns) - (columns - 1) / 2) * step, top + 142 + Math.floor(i / columns) * 128, step));

    const y = height - 50;
    if (this.addUpdate(width / 2, y - 6, width - 88)) return;
    this.addLink(44, y, 0, t({ en: 'Project page', pl: 'Strona projektu' }), PROJECT_URL);
    this.addLink(width / 2, y, 0.5, 'DavIT Futures', PUBLISHER_URL);
    this.addVersion(width - 44, y);
  }

  private addWideGames(top: number): void {
    const { width, height } = this.scale;
    addLabel(this, 40, top + 66, t({ en: 'More retro games', pl: 'Inne gry retro' }), 48).setOrigin(0, 0.5);
    // Z lewej są napisy, a z prawej linki albo szerszy od nich przycisk aktualizacji.
    this.addTiles(345, width - (this.registry.get('update') ? 435 : 255), top + 98, 150);

    const x = width - 40;
    if (!this.addUpdate(width - 230, top + 100, 390)) {
      this.addLink(x, top + 66, 1, t({ en: 'Project page', pl: 'Strona projektu' }), PROJECT_URL);
      this.addLink(x, top + 124, 1, 'DavIT Futures', PUBLISHER_URL);
    }
    this.addVersion(x, height - 76);
  }

  /** Rząd kafelków między podanymi brzegami. Im więcej gier, tym są mniejsze. */
  private addTiles(left: number, right: number, y: number, largest: number): void {
    const step = Math.min(largest + 46, (right - left) / GAMES.length);
    const size = Math.min(largest, step - 16);
    const reach = ((GAMES.length - 1) / 2) * step;
    const half = reach + step / 2;
    // Na środku ekranu, a gdy się nie mieści, przesunięty do wolnego miejsca.
    const middle = Phaser.Math.Clamp(this.scale.width / 2, left + half, Math.max(left + half, right - half));
    GAMES.forEach((game, i) => this.addTile(game, i, middle - reach + i * step, y, size, step - 8));
  }

  /** Kafelek w pionie: obrazek w ramce, a z prawej nazwa i najlepszy wynik. */
  private addRowTile({ name, scene, result, color }: SmallGame, frame: number, x: number, y: number, width: number): void {
    const size = 110;
    const left = -width / 2 + 6;
    const image = this.add.image(left + size / 2, 0, 'title-tiles', frame).setDisplaySize(size, size);
    const border = this.add.graphics().lineStyle(5, color).strokeRoundedRect(left, -size / 2, size, size, size * 0.14);
    const room = width - size - 20;
    const words = t(GAME_NAMES[name]).replace('\n', ' ');
    const done = result();
    const label = addLabel(this, left + size + 10, done ? -18 : 0, words, 42).setOrigin(0, 0.5).setAlign('left');
    const parts: Phaser.GameObjects.GameObject[] = [image, border, fitText(label, room)];
    if (done) parts.push(fitText(addLabel(this, left + size + 10, 24, done, 34, TEXT_COLORS.accent).setOrigin(0, 0.5), room));
    pressable(this.add.container(x, y, parts).setSize(width - 6, 124), () => this.play(scene));
  }

  /** Kafelek w poziomie: obrazek w ramce, pod nim nazwa i najlepszy wynik. */
  private addTile({ name, scene, result, color }: SmallGame, frame: number, x: number, y: number, size: number, room: number): void {
    const image = this.add.image(0, 0, 'title-tiles', frame).setDisplaySize(size, size);
    const border = this.add.graphics().lineStyle(5, color).strokeRoundedRect(-size / 2, -size / 2, size, size, size * 0.14);
    const label = addLabel(this, 0, size / 2 + 8, t(GAME_NAMES[name]).replace('\n', ' '), 38).setOrigin(0.5, 0);
    const parts: Phaser.GameObjects.GameObject[] = [image, border, fitText(label, room)];
    const done = result();
    if (done) parts.push(fitText(addLabel(this, 0, size / 2 + 52, done, 32, TEXT_COLORS.accent).setOrigin(0.5, 0), room));
    const tile = this.add.container(x, y, parts).setSize(room, size + 16);
    pressable(tile, () => this.play(scene));
  }

  private addUpdate(x: number, y: number, width: number): boolean {
    const update = this.registry.get('update') as Update | undefined;
    if (!update) return false;
    addButton(this, { x, y, width, height: 84, label: t({ en: 'New version! Tap to update', pl: 'Jest nowa wersja! Dotknij' }), highlighted: true, fontSize: 46, onPress: update.apply });
    return true;
  }

  private addLink(x: number, y: number, origin: number, words: string, url: string): void {
    const label = addLabel(this, 0, 0, words, 40, TEXT_COLORS.soft);
    const link = this.add.container(x + label.width * (0.5 - origin), y, [label]).setSize(label.width + 30, 74);
    pressable(link, () => window.open(url, '_blank', 'noopener'));
  }

  private addVersion(x: number, y: number): void {
    addLabel(this, x, y, `${t({ en: 'Version', pl: 'Wersja' })} ${version}`, 40, TEXT_COLORS.soft).setOrigin(1, 0.5);
  }

  private listen(): void {
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer, touched: Phaser.GameObjects.GameObject[]) => this.planes.tap(pointer.worldX, pointer.worldY, touched.length > 0));
    // Myszą: celownik na niebie, a na przyciskach łapka.
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer, touched: Phaser.GameObjects.GameObject[]) => {
      this.input.manager.canvas.style.cursor = touched.length ? 'pointer' : this.planes.isSky(pointer.worldY) ? 'crosshair' : 'default';
    });
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) this.play('raceMode');
    });
  }

  private play(scene: string): void {
    this.input.manager.canvas.style.cursor = 'default';
    // Puste dane są potrzebne, bo bez nich Phaser oddaje ekranowi gry dane z poprzedniej partii.
    this.scene.start(scene, {});
  }
}
