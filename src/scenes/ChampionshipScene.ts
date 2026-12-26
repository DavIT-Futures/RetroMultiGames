import * as Phaser from 'phaser';
import { t } from '../language';
import { PIXEL } from '../pixels';
import { paintPortrait, portraitImage } from '../race/carArt';
import { DRIVERS, isOver, loadSeason, newSeason, POINTS, seasonModels, standings, startSeason, type Season } from '../race/championship';
import { addPanel, cardImage, cupImage } from '../race/hud';
import { loadCar } from '../race/results';
import { TRACKS } from '../race/tracks';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { addButton, onResize } from '../ui';

const ROW = { width: 980, height: 170, gap: 14 };
const CARD = { width: 980, height: 360 };

/** Tabela mistrzostw i następny wyścig, a po ostatnim wynik całego sezonu. */
export class ChampionshipScene extends Phaser.Scene {
  constructor() {
    super('raceCup');
  }

  create(): void {
    const { width, height } = this.scale;
    const season = loadSeason();
    const over = isOver(season);
    const top = 60 + (height - 1920) * 0.2;
    addPanel(this);
    this.add
      .text(width / 2, top, 'Championship', { fontFamily: TITLE_FONT, fontSize: 72, color: COLORS.title })
      .setOrigin(0.5, 0)
      .setShadow(5, 5, COLORS.titleShadow, 0);
    const race = t({ en: `Race ${season.round + 1} of ${TRACKS.length}`, pl: `Wyścig ${season.round + 1} z ${TRACKS.length}` });
    this.add
      .text(width / 2, top + 100, over ? t({ en: 'Final standings', pl: 'Koniec sezonu' }) : race, { fontFamily: TEXT_FONT, fontSize: 64, color: COLORS.accent })
      .setOrigin(0.5, 0);

    const from = top + 200;
    this.addTable(season, from);
    const below = from + 4 * (ROW.height + ROW.gap);
    const middle = (below + height - 210) / 2;
    if (over) this.addVerdict(season, middle);
    else this.addNextTrack(season, middle);

    const y = height - 110;
    addButton(this, { x: width / 2 - 290, y, width: 370, label: t({ en: 'Back', pl: 'Wróć' }), onPress: () => this.scene.start('raceMode') });
    addButton(this, {
      x: width / 2 + 195,
      y,
      width: 560,
      label: over ? t({ en: 'New season', pl: 'Nowy sezon' }) : t({ en: 'Next race', pl: 'Następny wyścig' }),
      highlighted: true,
      onPress: () => {
        if (over) {
          startSeason(newSeason());
          this.scene.restart();
          return;
        }
        if (!season.round) startSeason(season);
        this.scene.start('raceGarage', { trackId: TRACKS[season.round]!.id, isCup: true });
      },
    });
    onResize(this, () => this.scene.restart());
  }

  private addTable(season: Season, from: number): void {
    const player = loadCar();
    const models = [player, ...seasonModels(season, player)];
    standings(season).forEach((car, place) => {
      const y = from + place * (ROW.height + ROW.gap) + ROW.height / 2;
      const left = (this.scale.width - ROW.width) / 2;
      const isPlayer = car === 0;
      const color = isPlayer ? COLORS.accent : COLORS.text;
      this.add
        .graphics()
        .fillStyle(isPlayer ? COLORS.buttonBorder : COLORS.boardLine, isPlayer ? 1 : 0.5)
        .fillRect(left, y - ROW.height / 2, ROW.width, ROW.height)
        .fillStyle(COLORS.button)
        .fillRect(left + 6, y - ROW.height / 2 + 6, ROW.width - 12, ROW.height - 12);
      const model = models[car]!;
      paintPortrait(this, model);
      this.add.text(left + 70, y, `${place + 1}`, { fontFamily: TITLE_FONT, fontSize: 56, color }).setOrigin(0.5);
      this.add.image(left + 235, y, portraitImage(model)).setScale(PIXEL);
      const name = isPlayer ? t({ en: 'You', pl: 'Ty' }) : DRIVERS[car - 1]!;
      this.add.text(left + 375, y, name, { fontFamily: TEXT_FONT, fontSize: 76, color }).setOrigin(0, 0.5);
      const gained = season.gained[car];
      if (gained) this.add.text(left + 690, y, `+${gained}`, { fontFamily: TEXT_FONT, fontSize: 68, color: COLORS.accent }).setOrigin(0.5);
      this.add.text(left + ROW.width - 40, y, `${season.points[car]}`, { fontFamily: TITLE_FONT, fontSize: 56, color }).setOrigin(1, 0.5);
    });
  }

  private addNextTrack({ round }: Season, y: number): void {
    const { width } = this.scale;
    const track = TRACKS[round]!;
    this.add.image(width / 2, y - 30, cardImage(this, track, CARD.width, CARD.height)).setScale(PIXEL);
    this.add
      .text(width / 2 - CARD.width / 2 + 24, y - 30 + CARD.height / 2 - 38, t(track.name), { fontFamily: TEXT_FONT, fontSize: 64, color: COLORS.title })
      .setOrigin(0, 0.5);
    this.add
      .text(width / 2, y + CARD.height / 2 + 24, t({ en: `Points: ${POINTS.join(', ')}`, pl: `Punkty: ${POINTS.join(', ')}` }), {
        fontFamily: TEXT_FONT,
        fontSize: 56,
        color: COLORS.text,
      })
      .setOrigin(0.5);
  }

  private addVerdict(season: Season, y: number): void {
    const { width } = this.scale;
    const place = standings(season).indexOf(0) + 1;
    const won = place === 1;
    if (won) this.add.image(width / 2, y - 110, cupImage(this)).setScale(PIXEL * 5);
    this.add
      .text(width / 2, y + (won ? 140 : -30), won ? t({ en: 'Champion!', pl: 'Mistrz!' }) : t({ en: `Place ${place}`, pl: `${place}. miejsce` }), {
        fontFamily: TITLE_FONT,
        fontSize: 88,
        color: won ? COLORS.accent : COLORS.title,
      })
      .setOrigin(0.5)
      .setShadow(6, 6, COLORS.titleShadow, 0);
    if (!won) {
      this.add
        .text(width / 2, y + 80, t({ en: 'Next season is yours', pl: 'Następny sezon będzie twój' }), { fontFamily: TEXT_FONT, fontSize: 64, color: COLORS.text })
        .setOrigin(0.5);
    }
  }
}
