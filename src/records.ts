/** Rekordy gier na punkty, każda gra pod własnym kluczem. `blocksLevel`, `bricksLevel` i `hornetLevel` to najwyższe poziomy, do których gracz doszedł w Picsblox, Ballblox i Nova Hornet. */
type ScoredGame = 'snake' | 'mole' | 'blocks' | 'blocksLevel' | 'bricks' | 'bricksLevel' | 'hornet' | 'hornetLevel' | 'planes';

const key = (game: ScoredGame) => `retromultigames.${game}`;

export function loadRecord(game: ScoredGame): number {
  try {
    return Number(localStorage.getItem(key(game))) || 0;
  } catch {
    return 0;
  }
}

export function saveRecord(game: ScoredGame, score: number): void {
  try {
    localStorage.setItem(key(game), `${score}`);
  } catch (error) {
    // Przeglądarka może blokować zapis. Gra ma wtedy działać dalej, tylko bez pamiętania rekordu.
    console.warn('Nie udało się zapisać rekordu', error);
  }
}
