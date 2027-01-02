import * as Phaser from 'phaser';
import { t } from '../language';
import { paintPortrait, portraitImage } from '../race/carArt';
import {
  chosenCar, cupFor, currentChampionship, DRIVERS, isOver, loadSeason, METAL_NAMES, METALS, newSeason, nextChampionship, openChampionship, placeOf, POINTS, raceTrack, rivalsFor, standings, startSeason, type Season,
} from '../race/championship';
import { CLASSES } from '../race/classes';
import { addConditions, carAdvice } from '../race/conditions';
import { addPanel, cardImage, cupImage } from '../race/hud';
import { AI_LEVELS, DIFFICULTIES } from '../race/options';
import { startGround } from '../race/studio';
import { addButton, addLabel, addPlate, addTitle, fitText, TEXT_COLORS } from '../race/ui';
import { fitScreen } from '../screen';
import { onResize } from '../ui';

const ROW = { width: 900, height: 146, gap: 12 };
const CARD = { width: 900, height: 296 };

/** Tabela otwartych mistrzostw i następny wyścig, a po ostatnim puchar. */
export class ChampionshipScene extends Phaser.Scene {
  constructor() {
    super('raceCup');
  }

  create(): void {
    const isWide = fitScreen(this, true);
    const { width, height } = this.scale;
    const season = loadSeason();
    const championship = currentChampionship();
    const races = championship.tracks.length;
    const over = isOver(season);
    const top = isWide ? 30 : 50 + (height - 1920) * 0.2;
    // Na poziomym ekranie tabela jest z lewej, a następny wyścig z prawej.
    const [tableX, nextX] = isWide ? [width / 2 - ROW.width / 2 - 20, width / 2 + ROW.width / 2 + 20] : [width / 2, width / 2];
    addPanel(this);
    fitText(addTitle(this, width / 2, top + 50, t(championship.name), 104), width - 230);
    const level = t(CLASSES[championship.level].name);
    const difficulty = season.round ? `, AI: ${t(AI_LEVELS[season.difficulty].name).toLowerCase()}` : '';
    const race = t({
      en: `Race ${season.round + 1} of ${races}. ${level} class${difficulty}`,
      pl: `Wyścig ${season.round + 1} z ${races}. Klasa ${level}${difficulty}`,
    });
    addLabel(this, width / 2, top + 136, over ? t({ en: 'Final standings', pl: 'Koniec mistrzostw' }) : race, 50, TEXT_COLORS.accent);

    const from = top + 180;
    this.addTable(season, tableX, from);
    const below = isWide ? from : from + 4 * (ROW.height + ROW.gap);
    const middle = (below + height - 180) / 2;
    if (over) this.addVerdict(season, nextX, middle);
    else {
      this.addNextTrack(season, nextX, middle);
      startGround(this, raceTrack(season));
    }

    // Po pucharze gracz idzie dalej, a bez niego próbuje jeszcze raz.
    const next = cupFor(championship) && placeOf(season) <= METALS.length ? nextChampionship() : undefined;
    const y = height - 100;
    addButton(this, { x: nextX - 265, y, width: 370, label: t({ en: 'Back', pl: 'Wróć' }), onPress: () => this.scene.start('raceCups') });
    addButton(this, {
      x: nextX + 195,
      y,
      width: 510,
      label: over ? (next ? t({ en: 'Next championship', pl: 'Następne mistrzostwa' }) : t({ en: 'Race again', pl: 'Jeszcze raz' })) : t({ en: 'Choose a car', pl: 'Wybierz auto' }),
      highlighted: true,
      onPress: () => {
        if (!over) {
          this.scene.start('raceGarage', { trackId: raceTrack(season).id, mode: 'cup' });
          return;
        }
        // Skończone mistrzostwa czekają już gotowe na następne podejście.
        startSeason(newSeason());
        if (next) openChampionship(next);
        this.scene.restart();
      },
    });
    onResize(this, () => this.scene.restart());
  }

  private addTable(season: Season, x: number, from: number): void {
    const player = chosenCar('cup');
    const models = [player, ...rivalsFor(raceTrack(season), player, 'cup').models];
    standings(season).forEach((car, place) => {
      const y = from + place * (ROW.height + ROW.gap) + ROW.height / 2;
      const left = x - ROW.width / 2;
      const isPlayer = car === 0;
      const tone = isPlayer ? 'teal' : 'silver';
      addPlate(this, x, y, ROW.width, ROW.height, isPlayer ? 'chosen' : 'quiet');
      const model = models[car]!;
      paintPortrait(this, model);
      addTitle(this, left + 70, y, `${place + 1}`, 76, tone);
      this.add.image(left + 225, y - 4, portraitImage(model));
      const name = isPlayer ? t({ en: 'You', pl: 'Ty' }) : DRIVERS[car - 1]!;
      addLabel(this, left + 360, y, name, 66, isPlayer ? TEXT_COLORS.accent : TEXT_COLORS.plain).setOrigin(0, 0.5);
      const gained = season.gained[car];
      if (gained) addLabel(this, left + 640, y, `+${gained}`, 58, TEXT_COLORS.accent);
      addTitle(this, left + ROW.width - 40, y, `${season.points[car]}`, 76, tone).setOrigin(1, 0.5);
    });
  }

  /** Następna trasa: mapa, nawierzchnia, pogoda i rada, jakie auto wybrać. */
  private addNextTrack(season: Season, x: number, middle: number): void {
    const track = raceTrack(season);
    // Przed pierwszym wyścigiem pod trasą jest jeszcze wybór trudności.
    const top = middle - (season.round ? 280 : 336);
    const card = top + CARD.height / 2;
    this.add.image(x, card, cardImage(this, track, CARD.width, CARD.height));
    const left = x - CARD.width / 2;
    addLabel(this, left + 24, card + CARD.height / 2 - 38, t(track.name), 56).setOrigin(0, 0.5);
    addLabel(this, left + CARD.width - 24, card + CARD.height / 2 - 38, t({ en: 'Next track', pl: 'Następna trasa' }), 42, TEXT_COLORS.accent).setOrigin(1, 0.5);
    addConditions(this, x, top + CARD.height + 76, CARD.width, track);
    fitText(addLabel(this, x, top + CARD.height + 172, carAdvice(track), 48, TEXT_COLORS.accent), CARD.width);
    // Przed pierwszym wyścigiem w miejscu punktacji wybiera się poziom rywali.
    if (!season.round) this.addDifficulty(season, x, top + CARD.height + 324);
    else fitText(addLabel(this, x, top + CARD.height + 232, t({ en: `Points: ${POINTS.join(', ')}. Cups for the top three`, pl: `Punkty: ${POINTS.join(', ')}. Puchary za trzy pierwsze miejsca` }), 44, TEXT_COLORS.soft), CARD.width);
  }

  private addDifficulty(season: Season, center: number, y: number): void {
    const width = (CARD.width + ROW.gap) / DIFFICULTIES.length;
    addLabel(this, center, y - 88, t({ en: 'AI level', pl: 'Poziom AI' }), 42, TEXT_COLORS.soft);
    DIFFICULTIES.forEach((difficulty, i) =>
      addButton(this, {
        x: center + (i - (DIFFICULTIES.length - 1) / 2) * width,
        y,
        width: width - ROW.gap,
        height: 96,
        fontSize: 44,
        label: t(AI_LEVELS[difficulty].name),
        highlighted: difficulty === season.difficulty,
        onPress: () => {
          startSeason({ ...season, difficulty });
          this.scene.restart();
        },
      }),
    );
  }

  private addVerdict(season: Season, x: number, y: number): void {
    const place = placeOf(season);
    const metal = METALS[place - 1];
    if (!metal) {
      addTitle(this, x, y - 30, t({ en: `Place ${place}`, pl: `${place}. miejsce` }), 120);
      addLabel(this, x, y + 80, t({ en: 'Almost a cup. Try again!', pl: 'Do pucharu niewiele brakło. Spróbuj jeszcze raz!' }), 50);
      return;
    }
    const cup = this.add.image(x, y - 110, cupImage(this, metal)).setScale(0.4);
    this.tweens.add({ targets: cup, scale: 1.8, duration: 700, ease: 'Back.easeOut' });
    fitText(addTitle(this, x, y + 138, `${t(METAL_NAMES[metal])}!`, 104, metal === 'gold' ? 'teal' : 'silver'), CARD.width);
    const next = nextChampionship();
    const words = next ? t({ en: `Now open: ${next.name.en}`, pl: `Otwarte: ${next.name.pl}` }) : t({ en: 'You finished every championship', pl: 'To były ostatnie mistrzostwa' });
    fitText(addLabel(this, x, y + 226, words, 52, TEXT_COLORS.accent), CARD.width);
  }
}
