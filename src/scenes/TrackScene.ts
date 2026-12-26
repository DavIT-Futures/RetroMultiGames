import * as Phaser from 'phaser';
import { formatTime, loadResult } from '../race/results';
import { TRACKS } from '../race/tracks';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { addButton, addScanlines, onResize } from '../ui';

/** Wybór trasy wyścigu, razem z rekordami. */
export class TrackScene extends Phaser.Scene {
  constructor() {
    super('raceTracks');
  }

  create(): void {
    const { width, height } = this.scale;
    const top = height * 0.07;
    this.add
      .text(width / 2, top, 'Poślizg', { fontFamily: TITLE_FONT, fontSize: 96, color: COLORS.title })
      .setOrigin(0.5, 0)
      .setShadow(6, 6, COLORS.titleShadow, 0);
    this.add
      .text(width / 2, top + 150, 'Wyścigi małych samochodzików', {
        fontFamily: TEXT_FONT,
        fontSize: 64,
        color: COLORS.text,
      })
      .setOrigin(0.5, 0);
    this.add
      .text(width / 2, top + 290, 'Wybierz trasę', { fontFamily: TEXT_FONT, fontSize: 80, color: COLORS.accent })
      .setOrigin(0.5, 0);

    // Przyciski na środku miejsca między nagłówkiem a powrotem do menu.
    const middle = (top + 400 + height - 230) / 2;
    TRACKS.forEach(({ id, name }, i) => {
      const { wins, best } = loadResult(id);
      addButton(this, {
        x: width / 2,
        y: middle + (i - (TRACKS.length - 1) / 2) * 270,
        width: 900,
        height: 220,
        label: name,
        details: best === null ? 'Jeszcze bez rekordu' : `Rekord ${formatTime(best)}  Wygrane ${wins}`,
        onPress: () => this.scene.start('race', { trackId: id }),
      });
    });

    addButton(this, {
      x: width / 2,
      y: height - 150,
      width: 460,
      label: 'Menu',
      onPress: () => this.scene.start('title'),
    });
    addScanlines(this);
    onResize(this, () => this.scene.restart());
  }
}
