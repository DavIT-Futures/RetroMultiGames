import * as Phaser from 'phaser';
import { addJoystick } from './joystick';
import { t } from './language';
import * as smooth from './race/ui';
import type { Score } from './scores';
import { PANEL, type SidePanel } from './sidePanel';

/** Zwykły napis w małych grach, z miękkim cieniem, żeby był czytelny na obrazku. */
export function addCaption(scene: Phaser.Scene, x: number, y: number, words: string, size: number, color = smooth.TEXT_COLORS.plain): Phaser.GameObjects.Text {
  return smooth.addLabel(scene, x, y, words, size, color).setShadow(0, 3, '#05040f', 6, false, true);
}

/** Podpis, a pod nim liczba: punkty, rekord albo poziom. Zwraca liczbę, żeby dało się ją zmieniać. */
export function addCounter(scene: Phaser.Scene, x: number, y: number, label: string, value: number, color = smooth.TEXT_COLORS.plain): Phaser.GameObjects.Text {
  addCaption(scene, x, y, label, 50, color);
  return addCaption(scene, x, y + 58, `${value}`, 60, color).setFontFamily(smooth.TITLE_FONT);
}

/** Wygrane, remisy i porażki z komputerem, każde w kolorze swojej strony. W poziomie w panelu obok planszy. */
export function addLevelScore(scene: Phaser.Scene, side: SidePanel | null, tallY: number, { wins, draws, losses }: Score): void {
  const [x, y, step] = side ? [side.x, side.y + PANEL.counters, 230] : [scene.scale.width / 2, tallY, 320];
  addCounter(scene, x - step, y, t({ en: 'You', pl: 'Ty' }), wins, '#ff7a5c');
  addCounter(scene, x, y, t({ en: 'Draws', pl: 'Remisy' }), draws);
  addCounter(scene, x + step, y, t({ en: 'Computer', pl: 'Komputer' }), losses, smooth.TEXT_COLORS.accent);
}

/** Joystick i to, co mówi. Miejsce i rozmiary w `tall` dotyczą pionu, a w poziomie wszystko jest w panelu obok planszy. */
export function addSpeech(scene: Phaser.Scene, side: SidePanel | null, tall: { x: number; textX: number; y: number; width: number; size: number }, words: string, isOver: boolean): Phaser.GameObjects.Text {
  const middle = scene.scale.width / 2;
  const place = side ? { x: side.x - 225, textX: side.x - 120, y: side.y + PANEL.speech, width: 170, size: 56 } : { ...tall, x: middle + tall.x, textX: middle + tall.textX };
  addJoystick(scene, place.x, place.y, place.width);
  return addCaption(scene, place.textX, place.y, words, place.size, isOver ? smooth.TEXT_COLORS.accent : smooth.TEXT_COLORS.plain)
    .setOrigin(0, 0.5)
    .setAlign('left');
}

interface FooterButton {
  label: string;
  highlighted?: boolean;
  onPress: () => void;
}

/** Powrót i ewentualnie główny przycisk: w pionie obok siebie na dole, a w poziomie jeden pod drugim w panelu. */
export function addFooter(scene: Phaser.Scene, side: SidePanel | null, tallY: number, back: FooterButton, main?: FooterButton): void {
  if (side) {
    if (main) smooth.addButton(scene, { ...main, x: side.x, y: side.y + PANEL.buttons, width: 560 });
    smooth.addButton(scene, { ...back, x: side.x, y: side.y + PANEL.lowerButton, width: main ? 560 : 460 });
    return;
  }
  const x = scene.scale.width / 2;
  if (main) smooth.addButton(scene, { ...main, x: x + 195, y: tallY, width: 560 });
  smooth.addButton(scene, { ...back, x: main ? x - 290 : x, y: tallY, width: main ? 370 : 460 });
}

/** Po obróceniu telefonu lub zmianie rozmiaru okna układa ekran od nowa. */
export function onResize(scene: Phaser.Scene, relayout: () => void): void {
  scene.scale.on(Phaser.Scale.Events.RESIZE, relayout);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, relayout));
}
