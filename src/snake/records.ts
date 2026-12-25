const KEY = 'retromultigames.snake';

export function loadRecord(): number {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
}

export function saveRecord(score: number): void {
  try {
    localStorage.setItem(KEY, `${score}`);
  } catch (error) {
    // Przeglądarka może blokować zapis. Gra ma wtedy działać dalej, tylko bez pamiętania rekordu.
    console.warn('Nie udało się zapisać rekordu', error);
  }
}
