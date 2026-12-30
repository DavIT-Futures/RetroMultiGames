import * as Phaser from 'phaser';
import { clamp, css } from './paint';

/** Napisy, przyciski i ramki Skid Kings: gładkie, z przejściami barw jak w wyścigach na Amigę 1200. */

export const TITLE_FONT = '"Russo One", sans-serif';
export const TEXT_FONT = '"Saira Condensed", sans-serif';

/** Barwy wielkich napisów od góry do dołu. W połowie jest ostra linia horyzontu, jak w chromie. */
const TONES = {
  silver: [0xffffff, 0xd8ecff, 0x9cc4f4, 0x5c78d8, 0xb8a8ff, 0xf4ecff],
  teal: [0xf4fffc, 0xa8fff0, 0x5ce8d0, 0x1c9cb0, 0x3fd6b8, 0xc8fff4],
};
export type Tone = keyof typeof TONES;
const STOPS = [0, 0.3, 0.52, 0.54, 0.78, 1];

/** Wielki napis z przejściem barw, ciemnym konturem i cieniem. */
export function addTitle(scene: Phaser.Scene, x: number, y: number, words: string, size: number, tone: Tone = 'silver'): Phaser.GameObjects.Text {
  const text = scene.add
    .text(x, y, words, { fontFamily: TITLE_FONT, fontSize: size, padding: { x: Math.ceil(size * 0.12), y: Math.ceil(size * 0.08) } })
    .setOrigin(0.5)
    .setStroke('#120c34', Math.max(4, size * 0.11))
    .setShadow(0, size * 0.06, '#0b0814', size * 0.08, true, false);
  return toneText(text, tone);
}

export function toneText(text: Phaser.GameObjects.Text, tone: Tone): Phaser.GameObjects.Text {
  const size = parseFloat(`${text.style.fontSize}`);
  // Litery zajmują środek wiersza, więc przejście barw też.
  const [top, bottom] = [text.height / 2 - size * 0.4, text.height / 2 + size * 0.36];
  const fill = text.context.createLinearGradient(0, top, 0, bottom);
  TONES[tone].forEach((color, i) => fill.addColorStop(STOPS[i]!, css(color)));
  return text.setFill(fill);
}

/** Tło przycisków i ramek: `plain` zwykłe, `bright` główny przycisk, `chosen` wybrane, `quiet` zablokowane albo tło tabeli. */
export type Plate = 'plain' | 'bright' | 'chosen' | 'quiet';

const PLATES: Record<Plate, { top: number; middle: number; bottom: number; edge: number; edgeLow: number; alpha: number }> = {
  plain: { top: 0x4a4496, middle: 0x2c2868, bottom: 0x1c1948, edge: 0xa8b4f0, edgeLow: 0x3c5cb0, alpha: 0.96 },
  bright: { top: 0xb0fff0, middle: 0x40d8bc, bottom: 0x14909c, edge: 0xf4fffc, edgeLow: 0x0c6474, alpha: 1 },
  chosen: { top: 0x6c64c8, middle: 0x4038a0, bottom: 0x2c2470, edge: 0xc8fff4, edgeLow: 0x3fd6b8, alpha: 1 },
  quiet: { top: 0x282454, middle: 0x1c193f, bottom: 0x141230, edge: 0x5c5890, edgeLow: 0x302c60, alpha: 0.92 },
};

/** Zaokrąglona płytka z połyskiem u góry i jasnym brzegiem. */
export function plateImage(scene: Phaser.Scene, width: number, height: number, plate: Plate): string {
  const [w, h] = [Math.round(width), Math.round(height)];
  const name = `race-plate-${plate}-${w}x${h}`;
  if (scene.textures.exists(name)) return name;
  const { top, middle, bottom, edge, edgeLow, alpha } = PLATES[plate];
  const canvas = scene.textures.createCanvas(name, w, h)!;
  const { context } = canvas;
  const line = clamp(Math.min(w, h) * 0.035, 3, 6);
  const radius = Math.min(26, h * 0.24);
  const gradient = (from: number, to: number, ...stops: [number, string][]) => {
    const fill = context.createLinearGradient(0, from, 0, to);
    for (const [at, color] of stops) fill.addColorStop(at, color);
    return fill;
  };
  const trace = (inset: number) => {
    context.beginPath();
    context.roundRect(inset, inset, w - 2 * inset, h - 2 * inset, Math.max(1, radius - inset));
  };
  trace(line / 2);
  context.fillStyle = gradient(0, h, [0, css(top, alpha)], [0.45, css(middle, alpha)], [1, css(bottom, alpha)]);
  context.fill();
  // Połysk na górnej części.
  const shine = Math.min(h * 0.44, 70);
  context.save();
  trace(line * 1.6);
  context.clip();
  context.fillStyle = gradient(0, shine, [0, 'rgba(255,255,255,0.26)'], [1, 'rgba(255,255,255,0.04)']);
  context.fillRect(0, 0, w, shine);
  context.restore();
  trace(line / 2);
  context.lineWidth = line;
  context.strokeStyle = gradient(0, h, [0, css(edge)], [1, css(edgeLow)]);
  context.stroke();
  canvas.refresh();
  return name;
}

export const addPlate = (scene: Phaser.Scene, x: number, y: number, width: number, height: number, plate: Plate): Phaser.GameObjects.Image => scene.add.image(x, y, plateImage(scene, width, height, plate));

export const TEXT_COLORS = { plain: '#f4f0ff', accent: '#5cf0d8', soft: '#b4b0e0', dark: '#0c2438' };

export function addLabel(scene: Phaser.Scene, x: number, y: number, words: string, size: number, color = TEXT_COLORS.plain): Phaser.GameObjects.Text {
  return scene.add.text(x, y, words, { fontFamily: TEXT_FONT, fontSize: size, color, align: 'center' }).setOrigin(0.5);
}

/** Zmniejsza napis, który nie mieści się w podanej szerokości. */
export function fitText<T extends Phaser.GameObjects.Text>(text: T, width: number): T {
  if (text.width > width) text.setScale(width / text.width);
  return text;
}

interface ButtonOptions {
  x: number;
  y: number;
  width: number;
  height?: number;
  label: string;
  highlighted?: boolean;
  /** Przycisk, który nic teraz nie robi. */
  disabled?: boolean;
  fontSize?: number;
  onPress: () => void;
}

export function addButton(scene: Phaser.Scene, { x, y, width, height = 124, label, highlighted = false, disabled = false, fontSize = 58, onPress }: ButtonOptions): Phaser.GameObjects.Container {
  const background = addPlate(scene, 0, 0, width, height, disabled ? 'quiet' : highlighted ? 'bright' : 'plain');
  const text = fitText(addLabel(scene, 0, 0, label, fontSize, disabled ? TEXT_COLORS.soft : highlighted ? TEXT_COLORS.dark : TEXT_COLORS.plain), width - 36);
  const button = scene.add.container(x, y, [background, text]).setSize(width, height);
  return pressable(button, onPress);
}

/** Dotknięcie zmniejsza element, a działa tylko wtedy, gdy zaczęło się i skończyło na nim. */
export function pressable(button: Phaser.GameObjects.Container, onPress: () => void): Phaser.GameObjects.Container {
  let isDown = false;
  const release = (scale: number) => {
    isDown = scale < 1;
    button.setScale(scale);
  };
  button.setInteractive();
  button.on('pointerdown', () => release(0.96));
  button.on('pointerout', () => release(1));
  button.on('pointerup', () => {
    if (!isDown) return;
    release(1);
    onPress();
  });
  return button;
}

/** Kłódka na zamkniętej trasie albo aucie. */
export function addLock(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Graphics {
  return scene.add
    .graphics({ x, y })
    .lineStyle(10, 0xc4c0ec)
    .beginPath()
    .arc(0, -10, 17, Math.PI, 0)
    .strokePath()
    .fillStyle(0xc4c0ec)
    .fillRoundedRect(-28, -10, 56, 44, 9)
    .fillStyle(0x141230)
    .fillCircle(0, 8, 6)
    .fillRect(-2.5, 8, 5, 15);
}
