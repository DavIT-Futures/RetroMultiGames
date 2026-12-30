import * as Phaser from 'phaser';
import { t } from './language';
import * as smooth from './race/ui';
import type { Score } from './scores';
import { COLORS, TEXT_FONT } from './theme';

interface ButtonOptions {
  x: number;
  y: number;
  width: number;
  height?: number;
  label: string;
  /** Mniejszy napis pod etykietą. */
  details?: string;
  highlighted?: boolean;
  fontSize?: number;
  onPress: () => void;
}

export function addButton(scene: Phaser.Scene, options: ButtonOptions): Phaser.GameObjects.Container {
  const { x, y, width, height = 124, label, details, highlighted = false, onPress } = options;
  const { fontSize = highlighted || details ? 76 : 64 } = options;
  const border = 8;
  const background = scene.add
    .graphics()
    .fillStyle(COLORS.buttonBorder)
    // Ścięte rogi, jak w ramkach ze starych gier.
    .fillRect(-width / 2 + border, -height / 2, width - 2 * border, height)
    .fillRect(-width / 2, -height / 2 + border, width, height - 2 * border);
  if (!highlighted) {
    background
      .fillStyle(COLORS.button)
      .fillRect(-width / 2 + border, -height / 2 + border, width - 2 * border, height - 2 * border);
  }
  const text = scene.add
    .text(0, details ? -34 : 0, label, {
      fontFamily: TEXT_FONT,
      fontSize,
      color: highlighted ? COLORS.textOnAccent : COLORS.text,
    })
    .setOrigin(0.5);

  const button = scene.add.container(x, y, [background, text]).setSize(width, height).setInteractive();
  if (details) {
    button.add(
      scene.add.text(0, 40, details, { fontFamily: TEXT_FONT, fontSize: 52, color: COLORS.accent }).setOrigin(0.5),
    );
  }
  button.on('pointerdown', () => button.setScale(0.95));
  button.on('pointerout', () => button.setScale(1));
  button.on('pointerup', () => {
    // Przycisk działa tylko wtedy, gdy dotknięcie zaczęło się na tym przycisku.
    if (button.scale === 1) return;
    button.setScale(1);
    onPress();
  });
  return button;
}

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
