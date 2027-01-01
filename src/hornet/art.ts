import type * as Phaser from 'phaser';
import beastPlaces from './art/beast.json';
import beast from './art/beast.webp';
import ceiling3 from './art/ceiling3.webp';
import ceiling5 from './art/ceiling5.webp';
import crabPlaces from './art/crab.json';
import crab from './art/crab.webp';
import eyePlaces from './art/eye.json';
import eye from './art/eye.webp';
import far1 from './art/far1.webp';
import far2 from './art/far2.webp';
import far3 from './art/far3.webp';
import far4 from './art/far4.webp';
import far5 from './art/far5.webp';
import floor2 from './art/floor2.webp';
import floor3 from './art/floor3.webp';
import floor4 from './art/floor4.webp';
import floor5 from './art/floor5.webp';
import gatePlaces from './art/gate.json';
import gate from './art/gate.webp';
import near1 from './art/near1.webp';
import near2 from './art/near2.webp';
import near3 from './art/near3.webp';
import near4 from './art/near4.webp';
import near5 from './art/near5.webp';
import smallPlaces from './art/small.json';
import small from './art/small.webp';
import wyrmPlaces from './art/wyrm.json';
import wyrm from './art/wyrm.webp';
import { LEVELS, levelOf, type BossKind } from './levels';

/** Gotowe obrazki Nova Hornet. Maluje je scripts/hornet/make.sh. */

export const SMALL = 'hornet-small';
export const bossSheet = (boss: BossKind): string => `hornet-${boss}`;

const SCENERY: { far: string; near: string; floor?: string; ceiling?: string }[] = [
  { far: far1, near: near1 },
  { far: far2, near: near2, floor: floor2 },
  { far: far3, near: near3, floor: floor3, ceiling: ceiling3 },
  { far: far4, near: near4, floor: floor4 },
  { far: far5, near: near5, floor: floor5, ceiling: ceiling5 },
];
const BOSSES: Record<BossKind, { image: string; places: object }> = {
  crab: { image: crab, places: crabPlaces },
  wyrm: { image: wyrm, places: wyrmPlaces },
  gate: { image: gate, places: gatePlaces },
  beast: { image: beast, places: beastPlaces },
  eye: { image: eye, places: eyePlaces },
};

const PLANS = ['far', 'near', 'floor', 'ceiling'] as const;
export type Plan = (typeof PLANS)[number];
export const sceneryImage = (level: number, plan: Plan): string => `hornet-${plan}-${(level - 1) % LEVELS.length}`;

/** Wczytuje obrazki poziomu i zwalnia pamięć po innych poziomach, bo tła są duże. */
export function loadArt(scene: Phaser.Scene, level: number): void {
  const { load, textures } = scene;
  const needed = new Set([SMALL, bossSheet(levelOf(level).boss), ...PLANS.map((plan) => sceneryImage(level, plan))]);
  for (const key of textures.getTextureKeys()) if (key.startsWith('hornet-') && !needed.has(key)) textures.remove(key);
  const sheet = (key: string, image: string, places: object) => {
    if (!textures.exists(key)) load.atlas(key, image, places);
  };
  sheet(SMALL, small, smallPlaces);
  const { boss } = levelOf(level);
  sheet(bossSheet(boss), BOSSES[boss].image, BOSSES[boss].places);
  const scenery = SCENERY[(level - 1) % LEVELS.length]!;
  for (const plan of PLANS) {
    const [key, image] = [sceneryImage(level, plan), scenery[plan]];
    if (image && !textures.exists(key)) load.image(key, image);
  }
}
