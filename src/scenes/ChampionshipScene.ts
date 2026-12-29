import * as Phaser from 'phaser';
import { t } from '../language';
import { PIXEL } from '../pixels';
import { paintPortrait, portraitImage } from '../race/carArt';
import { chosenCar, CUP_TRACKS, DRIVERS, isOver, loadSeason, newGifts, newSeason, POINTS, rivalsFor, seasonLevel, standings, startSeason, type Season } from '../race/championship';
import { CLASSES } from '../race/classes';
import { addPanel, cardImage, cupImage } from '../race/hud';
import { AI_LEVELS, DIFFICULTIES } from '../race/options';
import { fitScreen } from '../screen';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { addButton, onResize } from '../ui';

const ROW = { width: 900, height: 170, gap: 14 };
const CARD = { width: 900, height: 360 };

/** Tabela mistrzostw i następny wyścig, a po ostatnim wynik całego sezonu. */
export class ChampionshipScene extends Phaser.Scene {
  constructor() {
    super('raceCup');
  }

  create(): void {
    const isWide = fitScreen(this, true);
    const { width, height } = this.scale;
    const season = loadSeason();
    const over = isOver(season);
    const top = isWide ? 40 : 60 + (height - 1920) * 0.2;
    // Na poziomym ekranie tabela jest z lewej, a następny wyścig z prawej.
    const [tableX, nextX] = isWide ? [width / 2 - ROW.width / 2 - 20, width / 2 + ROW.width / 2 + 20] : [width / 2, width / 2];
    addPanel(this);
    this.add
      .text(width / 2, top, 'Championship', { fontFamily: TITLE_FONT, fontSize: 72, color: COLORS.title })
      .setOrigin(0.5, 0)
      .setShadow(5, 5, COLORS.titleShadow, 0);
    const level = t(CLASSES[seasonLevel(season)].name);
    const difficulty = season.round ? `, AI: ${t(AI_LEVELS[season.difficulty].name).toLowerCase()}` : '';
    const race = t({
      en: `Race ${season.round + 1} of ${CUP_TRACKS.length}. ${level} class${difficulty}`,
      pl: `Wyścig ${season.round + 1} z ${CUP_TRACKS.length}. Klasa ${level}${difficulty}`,
    });
    this.add
      .text(width / 2, top + 100, over ? t({ en: 'Final standings', pl: 'Koniec sezonu' }) : race, { fontFamily: TEXT_FONT, fontSize: 56, color: COLORS.accent })
      .setOrigin(0.5, 0);

    const from = top + 200;
    this.addTable(season, tableX, from);
    const below = isWide ? from - 20 : from + 4 * (ROW.height + ROW.gap);
    const middle = (below + height - 210) / 2;
    if (over) this.addVerdict(season, nextX, middle);
    else this.addNextTrack(season, nextX, middle);

    const y = height - 110;
    addButton(this, { x: nextX - 265, y, width: 370, label: t({ en: 'Back', pl: 'Wróć' }), onPress: () => this.scene.start('raceMode') });
    addButton(this, {
      x: nextX + 195,
      y,
      width: 510,
      label: over ? t({ en: 'New season', pl: 'Nowy sezon' }) : t({ en: 'Next race', pl: 'Następny wyścig' }),
      highlighted: true,
      onPress: () => {
        if (over) {
          startSeason(newSeason());
          this.scene.restart();
          return;
        }
        if (!season.round) startSeason(season);
        this.scene.start('raceGarage', { trackId: CUP_TRACKS[season.round]!.id, isCup: true });
      },
    });
    onResize(this, () => this.scene.restart());
  }

  private addTable(season: Season, x: number, from: number): void {
    const player = chosenCar(true);
    const track = CUP_TRACKS[Math.min(season.round, CUP_TRACKS.length - 1)]!;
    const models = [player, ...rivalsFor(track, player, true).models];
    standings(season).forEach((car, place) => {
      const y = from + place * (ROW.height + ROW.gap) + ROW.height / 2;
      const left = x - ROW.width / 2;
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
      if (gained) this.add.text(left + 640, y, `+${gained}`, { fontFamily: TEXT_FONT, fontSize: 68, color: COLORS.accent }).setOrigin(0.5);
      this.add.text(left + ROW.width - 40, y, `${season.points[car]}`, { fontFamily: TITLE_FONT, fontSize: 56, color }).setOrigin(1, 0.5);
    });
  }

  private addNextTrack(season: Season, x: number, middle: number): void {
    const track = CUP_TRACKS[season.round]!;
    // Przed pierwszym wyścigiem pod trasą jest jeszcze wybór trudności.
    const y = season.round ? middle : middle - 70;
    this.add.image(x, y - 30, cardImage(this, track, CARD.width, CARD.height)).setScale(PIXEL);
    this.add
      .text(x - CARD.width / 2 + 24, y - 30 + CARD.height / 2 - 38, t(track.name), { fontFamily: TEXT_FONT, fontSize: 64, color: COLORS.title })
      .setOrigin(0, 0.5);
    this.add
      .text(x, y + CARD.height / 2 + 24, this.news(season), {
        fontFamily: TEXT_FONT,
        fontSize: 56,
        color: newGifts(season).length ? COLORS.accent : COLORS.text,
      })
      .setOrigin(0.5);
    if (!season.round) this.addDifficulty(season, x, y + CARD.height / 2 + 140);
  }

  /** Nowe auta na początku klasy, a w pozostałych wyścigach przypomnienie punktów. */
  private news(season: Season): string {
    const gifts = newGifts(season);
    if (gifts.length) return t({ en: `New cars: ${gifts.map(({ name }) => name.en).join(' and ')}!`, pl: `Nowe auta: ${gifts.map(({ name }) => name.pl).join(' i ')}!` });
    return t({ en: `Points: ${POINTS.join(', ')}`, pl: `Punkty: ${POINTS.join(', ')}` });
  }

  private addDifficulty(season: Season, center: number, y: number): void {
    DIFFICULTIES.forEach((difficulty, i) =>
      addButton(this, {
        x: center + (i - 1) * 305,
        y,
        width: 290,
        height: 116,
        fontSize: 54,
        label: `AI: ${t(AI_LEVELS[difficulty].name)}`,
        highlighted: difficulty === season.difficulty,
        onPress: () => {
          startSeason({ ...season, difficulty });
          this.scene.restart();
        },
      }),
    );
  }

  private addVerdict(season: Season, x: number, y: number): void {
    const place = standings(season).indexOf(0) + 1;
    const won = place === 1;
    if (won) this.add.image(x, y - 110, cupImage(this)).setScale(PIXEL * 5);
    this.add
      .text(x, y + (won ? 140 : -30), won ? t({ en: 'Champion!', pl: 'Mistrz!' }) : t({ en: `Place ${place}`, pl: `${place}. miejsce` }), {
        fontFamily: TITLE_FONT,
        fontSize: 88,
        color: won ? COLORS.accent : COLORS.title,
      })
      .setOrigin(0.5)
      .setShadow(6, 6, COLORS.titleShadow, 0);
    if (!won) {
      this.add
        .text(x, y + 80, t({ en: 'Next season is yours', pl: 'Następny sezon będzie twój' }), { fontFamily: TEXT_FONT, fontSize: 64, color: COLORS.text })
        .setOrigin(0.5);
    }
  }
}
