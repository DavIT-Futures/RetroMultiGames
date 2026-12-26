/** Rzut trasy na ekran, wspólny dla rysowania terenu i aut. */

/** Widok pod kątem 45 stopni: odległości w głąb ekranu i wysokości są tak samo skrócone. */
export const VIEW = 0.7;
/** Tyle pikseli rysunku przypada na jednostkę trasy. */
export const DETAIL = 2.5;
/** Miejsce nad trasą na garby i korony drzew, w jednostkach trasy. */
const TOP = 60;

/** Rząd obrazu trasy, w którym widać dany punkt, w jednostkach trasy. */
export const screenY = (y: number, z: number): number => (y - z) * VIEW + TOP;

/** Odwrotność screenY dla płaskiego terenu. */
export const flatY = (row: number): number => (row - TOP) / VIEW;

/** Wysokość obrazu trasy w jednostkach trasy. */
export const viewHeight = (height: number): number => 2 * Math.ceil((height * VIEW + TOP) / 2);

/** Bok obrazu trasy w pikselach rysunku, zawsze parzysty. */
export const imageSize = (size: number): number => 2 * Math.ceil((size * DETAIL) / 2);
