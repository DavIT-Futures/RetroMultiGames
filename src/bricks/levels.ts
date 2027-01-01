import type { Words } from '../language';

/**
 * Rysunki poziomów, po jednym znaku na cegłę. Małe litery to kolory, `.` to puste miejsce, `=` twarda cegła na dwa uderzenia,
 * `#` stal, której nie da się rozbić, a `*` bomba, która rozbija wszystko dookoła.
 */
interface BrickLevel {
  name: Words;
  rows: string[];
}

export const LEVELS: BrickLevel[] = [
  {
    name: { en: 'Warm-up', pl: 'Rozgrzewka' },
    rows: ['pppppppppp', 'bbbbbbbbbb', 'tttttttttt', 'gggg**gggg', 'cccccccccc', 'rrrrrrrrrr'],
  },
  {
    name: { en: 'Heart', pl: 'Serce' },
    rows: ['.rrr..rrr.', 'rccrrrrrrr', 'rcrrrrrrrr', 'rrrr**rrrr', 'rrrrrrrrrr', '.rrrrrrrr.', '..rrrrrr..', '...rrrr...', '....rr....'],
  },
  {
    name: { en: 'Chessboard', pl: 'Szachownica' },
    rows: ['p.p.p.p.p.', '.c.c.c.c.c', 'p.p.p.p.p.', '.c.*.c.*.c', 'b.b.b.b.b.', '.t.t.t.t.t', 'b.=.b.=.b.', '.t.t.t.t.t'],
  },
  {
    name: { en: 'Castle', pl: 'Zamek' },
    rows: ['=.=....=.=', '===....===', 'pppc..cppp', 'pbppppppbp', 'pbpp**ppbp', 'pppppppppp', 'pppp..pppp', '###p..p###'],
  },
  {
    name: { en: 'Little car', pl: 'Autko' },
    rows: ['...rrrr...', '..rttrtr..', '.rtttrttr.', 'rrrrrrrrrr', 'crrr*rrrrc', 'rrrrrrrrrr', '.==....==.', '.==....==.', '..........', '##..##..##'],
  },
  {
    name: { en: 'Fish', pl: 'Ryba' },
    rows: ['...oooo..o', '..oooooo.o', '.ocoooyooo', 'oooooyo*oo', '.oooooyooo', '..oooooo.o', '...oooo..o', '..........', 'b.b.bb.b.b', '=b=b==b=b='],
  },
  {
    name: { en: 'Two towers', pl: 'Dwie wieże' },
    rows: ['.b......b.', 'bbb....bbb', 'b*b.pp.b*b', 'bbb.pp.bbb', 'tbt.==.tbt', 'ttt.pp.ttt', 't*t.pp.t*t', 'ttt....ttt', '###....###'],
  },
  {
    name: { en: 'Cat', pl: 'Kot' },
    rows: ['o........o', 'oo......oo', 'opo....opo', 'oooooooooo', 'ogcoooogco', 'oggooooggo', 'oooorroooo', 'c=oo*=oo=c', '.occcccco.', '..oooooo..'],
  },
  {
    name: { en: 'Flower', pl: 'Kwiat' },
    rows: ['..pp..pp..', '.pppppppp.', '.ppp==ppp.', '..p=**=p..', '.ppp==ppp.', '.pppppppp.', '..pp..pp..', '....gg....', '.gg.gg.gg.', '..gggggg..', '#...gg...#'],
  },
  {
    name: { en: 'Vault', pl: 'Skarbiec' },
    rows: ['==========', '=tttttttt=', '=t######t=', '=t#y**y#t=', '=t#yyyy#t=', '=t#y..y#t=', '=tt....tt=', '=tttttttt='],
  },
  {
    name: { en: 'Robot', pl: 'Robot' },
    rows: ['....r.....', '....=.....', '.========.', '.=tt==tt=.', '.=t*==*t=.', '.========.', '.=rcrcrc=.', '.========.', '...bbbb...', '#bbb**bbb#', 'b.bbbbbb.b', 'b.bbbbbb.b'],
  },
  {
    name: { en: 'The great ball', pl: 'Wielka kula' },
    rows: ['...rrcc...', '.rrccrrcc.', '.rrccrrcc.', 'ccrr==ccrr', 'ccrr**ccrr', 'rrcc**rrcc', 'rrcc==rrcc', '.ccrrccrr.', '.ccrrccrr.', '...ccrr...', '..........', '#..#..#..#'],
  },
];

/** Po ostatnim rysunku kolejne poziomy zaczynają od pierwszego, tylko kula jest szybsza. */
export const levelOf = (level: number): BrickLevel => LEVELS[(level - 1) % LEVELS.length]!;
