import * as Phaser from 'phaser';
import { t } from './language';
import * as smooth from './race/ui';
import type { Score } from './scores';

/** Zwykły napis w małych grach, z miękkim cieniem, żeby był czytelny na obrazku. */
export function addCaption(scene: Phaser.Scene, x: number, y: number, words: string, size: number, color = smooth.TEXT_COLORS.plain): Phaser.GameObjects.Text {
  return smooth.addLabel(scene, x, y, words, size, color).setShadow(0, 3, '#05040f', 6, false, true);
}

/** Podpis, a pod nim liczba: punkty, rekord albo poziom. Zwraca liczbę, żeby dało się ją zmieniać. */
export function addCounter(scene: Phaser.Scene, x: number, y: number, label: string, value: number, color = smooth.TEXT_COLORS.plain): Phaser.GameObjects.Text {
  addCaption(scene, x, y, label, 50, color);
  return addCaption(scene, x, y + 58, `${value}`, 60, color).setFontFamily(smooth.TITLE_FONT);
}

/** Wygrane, remisy i porażki z komputerem, każde w kolorze swojej strony. */
export function addLevelScore(scene: Phaser.Scene, y: number, { wins, draws, losses }: Score): void {
  addCounter(scene, scene.scale.width / 2 - 320, y, t({ en: 'You', pl: 'Ty' }), wins, '#ff7a5c');
  addCounter(scene, scene.scale.width / 2, y, t({ en: 'Draws', pl: 'Remisy' }), draws);
  addCounter(scene, scene.scale.width / 2 + 320, y, t({ en: 'Computer', pl: 'Komputer' }), losses, smooth.TEXT_COLORS.accent);
}

/** Po obróceniu telefonu lub zmianie rozmiaru okna układa ekran od nowa. */
export function onResize(scene: Phaser.Scene, relayout: () => void): void {
  scene.scale.on(Phaser.Scale.Events.RESIZE, relayout);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, relayout));
}
