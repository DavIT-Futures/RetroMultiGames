import { Capacitor } from '@capacitor/core';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import type * as Phaser from 'phaser';

/** Ustawienie ekranu: za telefonem albo na stałe. */
export type ScreenMode = 'auto' | 'wide' | 'tall';

/** Przeglądarka sama obraca stronę i nie pozwala tego zablokować, więc wybór jest tylko w aplikacji. */
export const canLockScreen = (): boolean => Capacitor.isNativePlatform();

export function lockScreen(mode: ScreenMode): void {
  if (!canLockScreen()) return;
  const change = mode === 'auto' ? ScreenOrientation.unlock() : ScreenOrientation.lock({ orientation: mode === 'wide' ? 'landscape' : 'portrait' });
  change.catch((error: unknown) => console.warn('Nie udało się obrócić ekranu', error));
}

const [SHORT, LONG] = [1080, 1920];

/**
 * Ustala logiczny rozmiar ekranu i mówi, czy scena ma się ułożyć poziomo.
 * Każda scena musi to wywołać, bo poprzednia mogła zostawić inny rozmiar. `wide` to rozmiar poziomego układu.
 * Sceny, które nie mają poziomego układu, zawsze dostają co najmniej 1920 wysokości i mieszczą się w całości.
 */
export function fitScreen({ game, scale }: Phaser.Scene, hasWideLayout: boolean, wide = { width: LONG, height: SHORT }): boolean {
  const { width, height } = scale.parentSize;
  const isWide = hasWideLayout && width > height;
  // Tryb EXPAND czyta rozmiar wprost z ustawień gry.
  const config = game.config as { width: number | string; height: number | string };
  const wanted = isWide ? wide : { width: SHORT, height: LONG };
  if (config.width !== wanted.width || config.height !== wanted.height) {
    Object.assign(config, wanted);
    scale.refresh();
  }
  return isWide;
}
