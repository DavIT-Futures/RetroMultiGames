import * as Phaser from 'phaser';
import { version } from '../../package.json';
import { PROJECT_URL, PUBLISHER_URL } from '../links';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { addButton, addScanlines, onResize } from '../ui';
import { confirmStarted, type Update } from '../updates';

const FLOOR_HEIGHT = 430;
const STRIPE_HEIGHT = 44;
const MAX_TILT = 24;
const TITLE_TOP = 0.07;
const GAMES = [
  { name: 'Kółko i krzyżyk', scene: 'ticTacToeLevel' },
  { name: 'Snake', scene: 'snake' },
  { name: 'Kret', scene: 'mole' },
  { name: 'Gomoku', scene: 'gomokuLevel' },
  { name: 'Klocki', scene: 'blocks' },
  { name: 'Poślizg', scene: 'raceTracks' },
];
const GAMES_IN_ROW = 2;
const GAME_ROW_HEIGHT = 175;
/** Napis i przyciski wszystkich gier. */
const TITLE_HEIGHT = 605 + Math.ceil(GAMES.length / GAMES_IN_ROW) * GAME_ROW_HEIGHT;

/** Ekran tytułowy z wyborem gry. */
export class TitleScene extends Phaser.Scene {
  constructor() {
    super('title');
  }

  preload(): void {
    this.load.svg('mascot', 'mascot.svg');
  }

  create(): void {
    this.drawBackground();
    this.addTitle();
    this.addMascot();
    this.addFooter();
    addScanlines(this);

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

  /** Pasy jak na obudowach konsol z lat 70.: biegną z lewej, wspinają się za postacią i uciekają w prawo. */
  private drawBackground(): void {
    const { width, height } = this.scale;
    const graphics = this.add.graphics().fillStyle(COLORS.background).fillRect(0, 0, width, height);

    const { floor, scale } = this.mascotPlace();
    const bottom = floor - 460 * scale;
    const rise = 300 * scale;
    const left = width / 2 - rise / 2;
    // Przesunięcie załamań, dzięki któremu ukośny odcinek ma tę samą grubość co poziome.
    const bend = STRIPE_HEIGHT * Math.tan(Math.PI / 8);
    COLORS.stripes.forEach((color, i) => {
      const y = bottom + i * STRIPE_HEIGHT;
      const x = left + i * bend;
      graphics.fillStyle(color).fillPoints(
        [
          new Phaser.Math.Vector2(0, y),
          new Phaser.Math.Vector2(x, y),
          new Phaser.Math.Vector2(x + rise, y - rise),
          new Phaser.Math.Vector2(width, y - rise),
          new Phaser.Math.Vector2(width, y - rise + STRIPE_HEIGHT),
          new Phaser.Math.Vector2(x + bend + rise, y - rise + STRIPE_HEIGHT),
          new Phaser.Math.Vector2(x + bend, y + STRIPE_HEIGHT),
          new Phaser.Math.Vector2(0, y + STRIPE_HEIGHT),
        ],
        true,
      );
    });

    graphics.fillStyle(COLORS.floor).fillRect(0, height - FLOOR_HEIGHT, width, FLOOR_HEIGHT);
  }

  private addTitle(): void {
    const { width, height } = this.scale;
    const top = height * TITLE_TOP;
    ['RETRO', 'MULTI', 'GAMES'].forEach((word, i) => {
      this.add
        .text(width / 2, top + i * 200, word, { fontFamily: TITLE_FONT, fontSize: 176, color: COLORS.title })
        .setOrigin(0.5, 0)
        .setShadow(11, 11, COLORS.titleShadow, 0);
    });

    // Puste dane są potrzebne, bo bez nich Phaser oddaje ekranowi gry dane z poprzedniej partii.
    GAMES.forEach(({ name, scene }, i) => {
      const row = Math.floor(i / GAMES_IN_ROW);
      const inRow = Math.min(GAMES_IN_ROW, GAMES.length - row * GAMES_IN_ROW);
      addButton(this, {
        x: width / 2 + ((i % GAMES_IN_ROW) - (inRow - 1) / 2) * 500,
        y: top + 690 + row * GAME_ROW_HEIGHT,
        width: 475,
        height: 150,
        label: name,
        highlighted: true,
        fontSize: 68,
        onPress: () => this.scene.start(scene, {}),
      });
    });
  }

  /** Na niższych ekranach postać maleje, żeby nie zasłaniać tytułu. */
  private mascotPlace(): { floor: number; scale: number } {
    const { height } = this.scale;
    const floor = height - FLOOR_HEIGHT + 40;
    const room = floor - height * TITLE_TOP - TITLE_HEIGHT - 30;
    return { floor, scale: Math.min(1, room / this.textures.getFrame('mascot').height) };
  }

  /** Joystick w okularach. Przechyla się za palcem, a puszczony wraca na środek. */
  private addMascot(): void {
    const { width } = this.scale;
    const { floor, scale } = this.mascotPlace();
    const { width: w, height: h } = this.textures.getFrame('mascot');
    // Rysunek ma 60 rzędów pikseli: od 42. zaczyna się podstawa, a gałka obraca się wokół 44.
    const baseTop = (h * 42) / 60;
    const pivot = (h * 44) / 60;

    const stick = this.add
      .image(width / 2, floor - (h - pivot) * scale, 'mascot')
      .setScale(scale)
      .setOrigin(0.5, pivot / h)
      .setCrop(0, 0, w, baseTop);
    this.add
      .image(width / 2, floor, 'mascot')
      .setScale(scale)
      .setOrigin(0.5, 1)
      .setCrop(0, baseTop, w, h - baseTop);

    const lean = (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown) return;
      this.tweens.killTweensOf(stick);
      const tilt = Phaser.Math.Clamp((pointer.worldX - width / 2) / 350, -1, 1) * MAX_TILT;
      this.tweens.add({ targets: stick, angle: tilt, duration: 90 });
    };
    const release = () => {
      this.tweens.killTweensOf(stick);
      this.tweens.add({ targets: stick, angle: 0, duration: 900, ease: 'Elastic.easeOut' });
    };
    this.input.on('pointerdown', lean);
    this.input.on('pointermove', lean);
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
  }

  private addFooter(): void {
    const { width, height } = this.scale;
    const open = (url: string) => () => window.open(url, '_blank', 'noopener');
    const y = height - 270;
    addButton(this, { x: width / 2 - 245, y, width: 460, label: 'Strona projektu', onPress: open(PROJECT_URL) });
    addButton(this, { x: width / 2 + 245, y, width: 460, label: 'DavIT Futures', onPress: open(PUBLISHER_URL) });

    const update = this.registry.get('update') as Update | undefined;
    if (update) {
      addButton(this, {
        x: width / 2,
        y: height - 115,
        width: 950,
        label: 'Jest nowa wersja! Dotknij',
        highlighted: true,
        onPress: update.apply,
      });
      return;
    }
    this.add
      .text(width / 2, height - 115, `Wersja ${version}`, {
        fontFamily: TEXT_FONT,
        fontSize: 56,
        color: COLORS.text,
      })
      .setOrigin(0.5);
  }
}
