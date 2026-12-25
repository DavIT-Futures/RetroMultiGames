import * as Phaser from 'phaser';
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

export function addButton(scene: Phaser.Scene, options: ButtonOptions): void {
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
}

/** Delikatne poziome linie starego telewizora na całym ekranie. */
export function addScanlines(scene: Phaser.Scene): void {
  const { width, height } = scene.scale;
  const lines = scene.add.graphics().fillStyle(0x000000, 0.16);
  for (let y = 0; y < height; y += 12) lines.fillRect(0, y, width, 4);
}

/** Po obróceniu telefonu lub zmianie rozmiaru okna układa ekran od nowa. */
export function onResize(scene: Phaser.Scene, relayout: () => void): void {
  scene.scale.on(Phaser.Scale.Events.RESIZE, relayout);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, relayout));
}
