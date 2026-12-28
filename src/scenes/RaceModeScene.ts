import * as Phaser from 'phaser';
import { COMMON, GAME_NAMES, t } from '../language';
import { PIXEL } from '../pixels';
import { paintPortrait, portraitImage } from '../race/carArt';
import { chosenCar, CUP_TRACKS, isOver, loadSeason, loadTitles } from '../race/championship';
import { addPanel, cupImage } from '../race/hud';
import { fitScreen } from '../screen';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { addButton, onResize } from '../ui';

const CARD = { width: 900, height: 560 };

/** Wybór: jeden wyścig na dowolnej trasie albo mistrzostwa. */
export class RaceModeScene extends Phaser.Scene {
  constructor() {
    super('raceMode');
  }

  create(): void {
    const isWide = fitScreen(this, true);
    const { width, height } = this.scale;
    addPanel(this);
    this.add
      .text(width / 2, isWide ? 50 : 60 + (height - 1920) * 0.2, t(GAME_NAMES.race), { fontFamily: TITLE_FONT, fontSize: 96, color: COLORS.title })
      .setOrigin(0.5, 0)
      .setShadow(6, 6, COLORS.titleShadow, 0);

    const model = chosenCar(false);
    paintPortrait(this, model);
    const middle = height / 2 - 20;
    // W pionie kafelki stoją jeden pod drugim, a w poziomie obok siebie.
    const [stepX, stepY] = isWide ? [CARD.width / 2 + 20, 0] : [0, CARD.height / 2 + 20];
    this.addCard(width / 2 - stepX, middle - stepY, portraitImage(model), PIXEL * 2, 'Single Race', t({ en: 'One race on any track', pl: 'Jeden wyścig na dowolnej trasie' }), () =>
      this.scene.start('raceTracks'),
    );
    this.addCard(width / 2 + stepX, middle + stepY, cupImage(this), PIXEL * 4, 'Championship', this.seasonState(), () => this.scene.start('raceCup'));

    addButton(this, { x: width / 2 - 250, y: height - 110, width: 480, label: t(COMMON.menu), onPress: () => this.scene.start('title') });
    addButton(this, { x: width / 2 + 250, y: height - 110, width: 480, label: t({ en: 'Options', pl: 'Opcje' }), onPress: () => this.scene.start('raceOptions') });
    onResize(this, () => this.scene.restart());
  }

  private seasonState(): string {
    const season = loadSeason();
    if (season.round && !isOver(season)) {
      return t({ en: `Race ${season.round + 1} of ${CUP_TRACKS.length} is next`, pl: `Teraz wyścig ${season.round + 1} z ${CUP_TRACKS.length}` });
    }
    const titles = loadTitles();
    if (titles) return t({ en: `Titles won: ${titles}`, pl: `Zdobyte tytuły: ${titles}` });
    return t({ en: `${CUP_TRACKS.length} tracks, from easy to hard`, pl: `${CUP_TRACKS.length} tras, od łatwych do trudnych` });
  }

  private addCard(x: number, y: number, image: string, scale: number, title: string, details: string, onPress: () => void): void {
    const [w, h] = [CARD.width, CARD.height];
    const frame = this.add
      .graphics()
      .fillStyle(COLORS.buttonBorder)
      .fillRect(-w / 2 + 8, -h / 2, w - 16, h)
      .fillRect(-w / 2, -h / 2 + 8, w, h - 16)
      .fillStyle(COLORS.button)
      .fillRect(-w / 2 + 8, -h / 2 + 8, w - 16, h - 16);
    const card = this.add.container(x, y, [
      frame,
      this.add.image(0, -90, image).setScale(scale),
      this.add.text(0, 120, title, { fontFamily: TITLE_FONT, fontSize: 64, color: COLORS.title }).setOrigin(0.5).setShadow(5, 5, COLORS.titleShadow, 0),
      this.add.text(0, 210, details, { fontFamily: TEXT_FONT, fontSize: 60, color: COLORS.accent }).setOrigin(0.5),
    ]);
    card.setSize(w, h).setInteractive();
    card.on('pointerdown', () => card.setScale(0.97));
    card.on('pointerout', () => card.setScale(1));
    card.on('pointerup', () => {
      // Działa tylko wtedy, gdy dotknięcie zaczęło się na tym kafelku.
      if (card.scale !== 1) onPress();
    });
  }
}
