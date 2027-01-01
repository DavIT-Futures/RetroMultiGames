// Rysuje statek i wrogów na kafelek ekranu startowego: node --experimental-strip-types scripts/hornet/tile.ts PLIK.pam
import { writeFileSync } from 'node:fs';
import { tileShip } from './sprites.ts';

const size = 400;
writeFileSync(process.argv[2]!, Buffer.concat([Buffer.from(`P7\nWIDTH ${size}\nHEIGHT ${size}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`), Buffer.from(tileShip(size))]));
