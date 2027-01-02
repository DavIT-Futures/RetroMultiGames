export type Language = 'en' | 'pl';

/** Ten sam tekst w obu językach. */
export type Words = Record<Language, string>;

const KEY = 'retromultigames.language';

let current: Language = load();

export const language = (): Language => current;

/** Tekst w wybranym języku. Wołaj przy rysowaniu, a nie w stałych, bo język może się zmienić w trakcie działania. */
export const t = (words: Words): string => words[current];

export function setLanguage(next: Language): void {
  current = next;
  markPage();
  try {
    localStorage.setItem(KEY, next);
  } catch (error) {
    // Przeglądarka może blokować zapis. Język zmienia się wtedy tylko do zamknięcia gry.
    console.warn('Nie udało się zapisać języka', error);
  }
}

/** Mówi przeglądarce, w jakim języku jest strona, żeby nie proponowała tłumaczenia. */
export function markPage(): void {
  document.documentElement.lang = current;
}

function load(): Language {
  try {
    return localStorage.getItem(KEY) === 'pl' ? 'pl' : 'en';
  } catch {
    return 'en';
  }
}

/** Napisy, które powtarzają się w kilku grach. */
export const COMMON = {
  otherGames: { en: 'Other games', pl: 'Inne gry' },
  levels: { en: 'Levels', pl: 'Poziomy' },
  tracks: { en: 'Tracks', pl: 'Trasy' },
  pause: { en: 'Pause', pl: 'Pauza' },
  resume: { en: 'Resume', pl: 'Graj dalej' },
  playAgain: { en: 'Play again', pl: 'Jeszcze raz' },
  score: { en: 'Score', pl: 'Punkty' },
  record: { en: 'Best', pl: 'Rekord' },
  level: { en: 'Level', pl: 'Poziom' },
  gameOver: { en: 'Game over!', pl: 'Koniec gry!' },
  gameOverRecord: { en: 'Game over.\nNew record!', pl: 'Koniec gry.\nNowy rekord!' },
  yourTurn: { en: 'Your turn', pl: 'Twój ruch' },
  thinking: { en: 'Thinking...', pl: 'Myślę...' },
  youWin: { en: 'You win!', pl: 'Wygrywasz!' },
  computerWins: { en: 'I win this time!', pl: 'Tym razem ja!' },
  draw: { en: "It's a draw!", pl: 'Remis!' },
} satisfies Record<string, Words>;

/** Nazwy gier. Tam, gdzie jest na to miejsce, znak nowego wiersza dzieli długą nazwę na dwa. */
export const GAME_NAMES = {
  race: { en: 'Skid\nKings', pl: 'Skid\nKings' },
  snake: { en: 'Snake', pl: 'Snake' },
  mole: { en: 'Mole', pl: 'Kret' },
  gomoku: { en: 'Gomoku', pl: 'Gomoku' },
  checkers: { en: 'Checkers', pl: 'Warcaby' },
  chess: { en: 'Chess', pl: 'Szachy' },
  blocks: { en: 'Picsblox', pl: 'Picsblox' },
  hornet: { en: 'Nova\nHornet', pl: 'Nova\nHornet' },
  bricks: { en: 'Ballblox', pl: 'Ballblox' },
  ticTacToe: { en: 'Tic Tac\nToe', pl: 'Kółko\ni krzyżyk' },
} satisfies Record<string, Words>;
