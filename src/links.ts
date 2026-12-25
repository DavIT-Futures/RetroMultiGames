export const PROJECT_URL = 'https://rmg.davit.com.pl/';
export const PUBLISHER_URL = 'https://davit.com.pl';
export const APK_URL = 'https://github.com/DavIT-Futures/RetroMultiGames/releases/latest/download/RetroMultiGames.apk';
/**
 * Opis najnowszej wersji, tworzony przez scripts/build-site.mjs. Adres na GitHubie jest zapasowy,
 * gdy domena nie odpowiada. Zmienna służy tylko do testów.
 */
export const UPDATE_URLS: string[] = import.meta.env.VITE_UPDATE_URL
  ? [import.meta.env.VITE_UPDATE_URL]
  : [PROJECT_URL, 'https://davit-futures.github.io/RetroMultiGames/'].map((site) => `${site}aktualizacja/latest.json`);
