import type * as Phaser from 'phaser';
import type { Cell, Direction } from './grid';

/** Tyle musi przesunąć się palec, żeby zmienić kierunek. */
const SWIPE = 40;

const KEYS: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

interface Actions {
  steer: (direction: Direction) => void;
  /** Spacja. */
  mainButton: () => void;
  /** Dotknięcie bez przesunięcia albo Enter. */
  tap?: () => void;
}

/** Sterowanie przesunięciem palca i strzałkami. Obiekt żyje dłużej niż ekran, więc gest przetrwa jego zmianę. */
export class SwipeControls {
  /** Miejsce, od którego liczy się przesunięcie palca. */
  private from: Cell | null = null;
  private swiped = false;

  listen(scene: Phaser.Scene, { steer, mainButton, tap }: Actions): void {
    scene.input.on('pointerdown', (pointer: Phaser.Input.Pointer, touched: Phaser.GameObjects.GameObject[]) => {
      this.from = touched.length ? null : { x: pointer.worldX, y: pointer.worldY };
      this.swiped = false;
    });
    // Skręca już w trakcie ruchu, więc można kierować bez odrywania palca.
    scene.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown || !this.from) return;
      const x = pointer.worldX - this.from.x;
      const y = pointer.worldY - this.from.y;
      if (Math.max(Math.abs(x), Math.abs(y)) < SWIPE) return;
      this.from = { x: pointer.worldX, y: pointer.worldY };
      this.swiped = true;
      if (Math.abs(x) > Math.abs(y)) steer(x > 0 ? 'right' : 'left');
      else steer(y > 0 ? 'down' : 'up');
    });
    scene.input.on('pointerup', () => {
      if (this.from && !this.swiped) tap?.();
      this.from = null;
    });

    scene.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const direction = KEYS[event.key];
      if (direction) steer(direction);
      else if (event.repeat) return;
      else if (event.key === ' ') mainButton();
      else if (event.key === 'Enter') tap?.();
    });
  }

  /** Kończy trwający gest: kolejny ruch wymaga ponownego dotknięcia ekranu. */
  cancel(): void {
    this.from = null;
  }
}
