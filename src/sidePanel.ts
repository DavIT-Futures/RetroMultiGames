import type * as Phaser from 'phaser';
import { fitScreen } from './screen';

/** Poziomy układ małych gier: plansza na prawie całą wysokość okna, a z prawej napisy i przyciski. */
export interface SidePanel {
  /** Lewy górny róg planszy. */
  left: number;
  top: number;
  /** Środek panelu z napisami i przyciskami. */
  x: number;
  y: number;
}

const PANEL_WIDTH = 680;
const GAP = 60;
/** Tyle miejsca w pionie potrzebują napisy i przyciski. */
const PANEL_HEIGHT = 1080;

/** Wysokości części panelu, liczone od jego środka. */
export const PANEL = { title: -410, level: -310, counters: -215, status: -80, speech: 95, buttons: 290, lowerButton: 435 };

/**
 * Dopasowuje logiczny rozmiar ekranu do okna i mówi, gdzie w poziomie leży plansza i panel.
 * W pionie zwraca null: ekran ma wtedy co najmniej 1080 na 1920 i scena układa się po staremu.
 */
export function besideBoard(scene: Phaser.Scene, board: { width: number; height: number; above?: number }): SidePanel | null {
  const above = board.above ?? GAP;
  const width = board.width + PANEL_WIDTH + 3 * GAP;
  const height = Math.max(PANEL_HEIGHT, board.height + above + GAP);
  if (!fitScreen(scene, true, { width, height })) return null;
  const { scale } = scene;
  const left = Math.round((scale.width - width) / 2 + GAP);
  const top = Math.round(above + (scale.height - board.height - above - GAP) / 2);
  return { left, top, x: left + board.width + GAP + PANEL_WIDTH / 2, y: scale.height / 2 };
}
