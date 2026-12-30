import type { Words } from '../language';
import catInSpace from './pictures/catInSpace.webp';
import cowBeam from './pictures/cowBeam.webp';
import dragonCastle from './pictures/dragonCastle.webp';
import dragonPicnic from './pictures/dragonPicnic.webp';
import neonCity from './pictures/neonCity.webp';
import pilot from './pictures/pilot.webp';
import sorceress from './pictures/sorceress.webp';
import warrior from './pictures/warrior.webp';

interface LevelPicture {
  url: string;
  name: Words;
}

/** Obrazki w kolejności poziomów. Mają 640 na 1280, czyli tyle, co plansza. Maluje je scripts/pictures. */
const PICTURES: LevelPicture[] = [
  { url: neonCity, name: { en: 'Neon Rain', pl: 'Neonowy deszcz' } },
  { url: cowBeam, name: { en: 'Milk Run', pl: 'Kurs po mleko' } },
  { url: warrior, name: { en: 'Before the Battle', pl: 'Przed bitwą' } },
  { url: catInSpace, name: { en: 'One Small Leap for a Cat', pl: 'Mały skok dla kota' } },
  { url: pilot, name: { en: 'Night Shift Pilot', pl: 'Pilotka nocnej zmiany' } },
  { url: dragonCastle, name: { en: 'Dragon Moon', pl: 'Smoczy księżyc' } },
  { url: dragonPicnic, name: { en: 'Truce with Sausages', pl: 'Rozejm przy kiełbaskach' } },
  { url: sorceress, name: { en: 'Forest Light', pl: 'Światło w lesie' } },
];

/** Po ostatnim obrazku kolejne poziomy zaczynają od pierwszego. */
export function pictureOf(level: number): LevelPicture & { key: string } {
  const index = (level - 1) % PICTURES.length;
  return { ...PICTURES[index]!, key: `blocks-picture-${index}` };
}
