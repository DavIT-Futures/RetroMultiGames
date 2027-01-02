import * as Phaser from 'phaser';
import { addPlate, pressable, TEXT_COLORS } from './race/ui';

/** Ekran, który czasem ma w prawym górnym rogu coś swojego, na przykład pauzę. */
interface Screen extends Phaser.Scene {
  readonly isCornerTaken?: boolean;
}

const SIZE = 84;
/** Odstęp środka przycisku od brzegów ekranu. */
const INSET = 56;
/** Pole dotyku sięga aż do rogu ekranu. */
const TOUCH = 2 * INSET;
/** Tyle trwa blokada po zmianie ekranu, żeby drugie szybkie dotknięcie nie zamknęło gry. */
const GUARD = 400;

/** Na każdym ekranie poza startowym daje w rogu krzyżyk, który od razu wraca do wyboru gier. */
export function addExits(game: Phaser.Game): void {
  for (const scene of game.scene.scenes as Screen[]) {
    if (scene.sys.settings.key === 'title') continue;
    scene.sys.events.on(Phaser.Scenes.Events.CREATE, () => {
      if (!scene.isCornerTaken) addExit(scene);
    });
  }
}

function addExit(scene: Phaser.Scene): void {
  const since = performance.now();
  const arm = 17;
  const cross = scene.add
    .graphics()
    .lineStyle(10, Phaser.Display.Color.HexStringToColor(TEXT_COLORS.plain).color)
    .lineBetween(-arm, -arm, arm, arm)
    .lineBetween(-arm, arm, arm, -arm);
  const button = scene.add
    .container(scene.scale.width - INSET, INSET, [addPlate(scene, 0, 0, SIZE, SIZE, 'plain'), cross])
    .setSize(TOUCH, TOUCH)
    .setDepth(100);
  pressable(button, () => {
    // Liczy się chwila dotknięcia, a nie jego obsłużenia, bo na wolnym telefonie mogą być daleko od siebie.
    if (scene.input.activePointer.downTime - since > GUARD) scene.scene.start('title');
  });
  // Przewijane listy mają własne kamery, a krzyżyk ma być widoczny tylko raz.
  for (const camera of scene.cameras.cameras) if (camera !== scene.cameras.main) camera.ignore(button);
}
