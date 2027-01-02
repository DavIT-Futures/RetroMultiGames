import assert from 'node:assert/strict';
import { test } from 'node:test';
import { edgeHeight, LEVELS, PERIOD } from '../src/hornet/levels.ts';
import { addFoe, BEAM, bossParts, buy, FOES, gapAt, HEIGHT, isCleared, isOver, moveTo, newGame, offered, stepsOf, tick, type Game } from '../src/hornet/rules.ts';
import { firepower, markOf, mostOf, slotsOf } from '../src/hornet/weapons.ts';

/** Zawsze te same „losowe” liczby. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}

/** Spokojne niebo: statek już leci i nic się nie zbliża. */
function calm(): Game {
  const game = newGame(1, 1200);
  game.wave = Infinity;
  game.ship = { ...game.ship, x: 200, y: 500, toX: 200, toY: 500, safe: 0 };
  return game;
}
const run = (game: Game, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) tick(game, 1 / 60, () => 0.5);
};
const types = (game: Game) => game.events.map(({ type }) => type);

test('kapsuły przesuwają podświetlenie, a kupno zużywa je i ulepsza statek', () => {
  const game = calm();
  for (let i = 0; i < 2; i++) {
    game.capsules.push({ x: 200, y: 500, age: 0 });
    tick(game, 1 / 60);
  }
  assert.equal(offered(game), 'guns');
  assert.ok(buy(game));
  assert.equal(game.powers.guns, 2);
  assert.equal(offered(game), null);
  assert.equal(buy(game), false);
});

/** Kupuje wszystko, co zostało w obecnej serii. */
function finishSeries(game: Game): void {
  const { series } = game;
  while (game.series === series) {
    game.cursor = slotsOf(series).findIndex((name) => name !== 'shield' && stepsOf(game, name) < mostOf(series, name));
    assert.ok(buy(game));
  }
}

test('komplet otwiera następną serię i tak bez końca', () => {
  const game = calm();
  let [power, seen] = [firepower(game.powers), new Set<string>()];
  for (let series = 1; series < 40; series++) {
    assert.equal(game.series, series);
    const names = slotsOf(series).map((name) => name + markOf(series, name));
    for (const [i, name] of names.entries()) if (slotsOf(series)[i] !== 'shield') assert.ok(!seen.has(name), `${name} drugi raz`);
    seen = new Set([...seen, ...names]);
    finishSeries(game);
    assert.ok(firepower(game.powers) > power);
    power = firepower(game.powers);
  }
  assert.equal(types(game).filter((type) => type === 'series').length, 39);
});

test('strata statku zabiera broń tylko z obecnej serii', () => {
  const game = calm();
  finishSeries(game);
  Object.assign(game.powers, { drones: 2, laser: 1, shield: 0 });
  game.bullets.push({ kind: 'orb', x: 200, y: 500, vx: 0, vy: 0 });
  tick(game, 1 / 60);
  assert.equal(game.lives, 2);
  assert.deepEqual([game.powers.guns, game.powers.plasma, game.powers.drones, game.powers.laser, game.series], [4, 3, 1, 0, 2]);
});

test('każda broń z osobna rani wroga', () => {
  for (const name of [1, 2, 3].flatMap(slotsOf).filter((name) => name !== 'speed' && name !== 'shield' && name !== 'side')) {
    const game = calm();
    game.powers.guns = 0;
    game.powers[name] = 2;
    const foe = addFoe(game, 'gunship', 520, 500, 0, () => 0.5);
    const { hp } = foe;
    // Bomby lecą na boki, a nie przed siebie.
    const near = name === 'bombs' ? 150 : 0;
    for (let i = 0; i < 60 * 9 && foe.hp === hp; i++) {
      Object.assign(foe, { x: 520, age: 1 });
      [game.ship.y, game.ship.toY] = [foe.y - near, foe.y - near];
      game.ship.safe = 1;
      tick(game, 1 / 60, () => 0.5);
    }
    assert.ok(foe.hp < hp, name);
  }
});

test('pocisk najpierw zużywa tarczę, a potem statek', () => {
  const game = calm();
  const shoot = () => game.bullets.push({ kind: 'orb', x: 200, y: 500, vx: 0, vy: 0 });
  shoot();
  tick(game, 1 / 60);
  assert.deepEqual([game.powers.shield, game.lives], [0, 3]);
  shoot();
  tick(game, 1 / 60);
  assert.equal(game.lives, 3, 'zaraz po trafieniu statek jest nietykalny');
  game.bullets = [];
  run(game, 1.5);
  Object.assign(game.powers, { guns: 3, plasma: 1 });
  shoot();
  tick(game, 1 / 60);
  assert.equal(game.lives, 2);
  assert.deepEqual([game.powers.guns, game.powers.plasma, game.powers.shield], [2, 0, 1]);
  run(game, 2);
  assert.equal(game.ship.gone, 0);
});

test('cała zestrzelona grupa zostawia kapsułę, a mała nie', () => {
  for (const [hasCapsule, count] of [[true, 1], [false, 0]] as const) {
    const game = calm();
    game.groups.set(7, { left: 2, hasCapsule });
    for (const x of [900, 1000]) addFoe(game, 'dart', x, 500, 7, () => 0.5);
    for (let i = 0; i < 90 && game.foes.length; i++) tick(game, 1 / 60);
    assert.equal(game.capsules.length, count);
  }
});

test('rozbita asteroida dzieli się na dwie mniejsze', () => {
  const game = calm();
  addFoe(game, 'rock', 500, 500, 0, () => 0.5).hp = 1;
  while (!types(game).includes('boom')) tick(game, 1 / 60);
  assert.equal(game.foes.filter(({ kind }) => kind === 'pebble').length, 2);
});

test('teren łączy się na szwie i zostawia miejsce na lot', () => {
  for (const level of LEVELS) {
    for (const [edge, isCeiling] of [[level.floor, false], [level.ceiling, true]] as const) {
      if (edge) assert.ok(Math.abs(edgeHeight(edge, 0, isCeiling) - edgeHeight(edge, PERIOD - 0.001, isCeiling)) < 1);
    }
  }
  const game = newGame(3, 1200);
  for (game.distance = 0; game.distance < PERIOD; game.distance += 20) {
    const { top, bottom } = gapAt(game, 0);
    assert.ok(bottom - top > 600);
  }
});

test('fale są po kolei i mieszczą się przed bossem', () => {
  for (const { waves, length, name } of LEVELS) waves.forEach(([at], i) => assert.ok(at < length && at >= (waves[i - 1]?.[0] ?? 0), `${name.en} ${at}`));
});

/** Gracz, który omija pociski, zbiera kapsuły i kupuje ulepszenia w rozsądnej kolejności. */
function pilot(game: Game): void {
  const { ship, boss } = game;
  const want = offered(game);
  if (want) {
    const { powers } = game;
    if (want !== 'shield' || powers.shield < 2) buy(game);
  }
  const parts = boss ? bossParts(game, boss) : [];
  const target = parts[0] ?? game.foes.filter(({ x }) => x > ship.x + 100 && x < game.width).sort((a, b) => a.x - b.x)[0];
  const capsule = game.capsules[0];
  let [best, least] = [{ x: ship.x, y: ship.y }, Infinity];
  for (let i = 0; i < 17; i++) {
    const angle = (i / 16) * 2 * Math.PI;
    const step = i === 16 ? 0 : 90;
    const x = Math.max(80, Math.min(game.width * 0.55, ship.x + Math.cos(angle) * step));
    const y = Math.max(50, Math.min(HEIGHT - 50, ship.y + Math.sin(angle) * step));
    let risk = Math.abs(x - 220) / 900;
    if (capsule) risk += Math.hypot(capsule.x - x, capsule.y - y) / 250;
    if (target) risk += Math.abs(target.y - y) / 420;
    for (const time of [0.05, 0.12, 0.25, 0.4]) {
      const part = Math.min(1, time / 0.13);
      const [sx, sy] = [ship.x + (x - ship.x) * part, ship.y + (y - ship.y) * part];
      const near = (px: number, py: number, reach: number) => {
        const away = Math.hypot(px - sx, py - sy) - reach;
        risk += away < 0 ? 30 : away < 45 ? 3 * (1 - away / 45) : 0;
      };
      for (const b of game.bullets) near(b.x + b.vx * time, b.y + b.vy * time, 32);
      for (const f of game.foes) near(f.x - 250 * time, f.y, 34 + FOES[f.kind].radius);
      for (const p of parts) near(p.x - 120 * time, p.y, 40 + p.r);
      if (boss?.beam && Math.abs(sy - boss.beam.y) < BEAM.half + 60) risk += 40;
    }
    if (risk < least) [best, least] = [{ x, y }, risk];
  }
  moveTo(game, best.x, best.y);
}

test('każdy poziom da się przejść, a świat zostaje w ryzach', () => {
  for (const width of [1120, 1920]) {
    let carried: Game | undefined;
    for (let level = 1; level <= LEVELS.length * 2; level++) {
      const random = seeded(level * 11 + width);
      const game: Game = newGame(level, width, carried && { score: carried.score, lives: 3, powers: carried.powers, series: carried.series, cursor: carried.cursor, nextLife: carried.nextLife });
      let [time, lost, shields, most, fight] = [0, 0, 0, 0, 0];
      while (!isCleared(game) && time < 400) {
        game.lives = 3;
        // Decyzja co trzecią klatkę wystarcza, a test trwa krócej.
        if (Math.round(time * 60) % 3 === 0) pilot(game);
        tick(game, 1 / 60, random);
        for (const { type } of game.events.splice(0)) {
          if (type === 'lost') lost++;
          if (type === 'shield') shields++;
        }
        time += 1 / 60;
        if (game.boss) fight += 1 / 60;
        most = Math.max(most, game.bullets.length + game.foes.length + game.shots.length);
        assert.ok(Number.isFinite(game.ship.x + game.ship.y + game.score));
      }
      assert.ok(isCleared(game), `poziom ${level} nieprzechodzony po ${Math.round(time)} s`);
      assert.ok(!isOver(game));
      console.log(`szerokość ${width}, poziom ${level}: ${Math.round(time)} s, boss ${Math.round(fight)} s, stracone statki ${lost}, tarcze ${shields}, punkty ${game.score}, najwięcej obiektów ${most}, seria ${game.series}, siła ${firepower(game.powers).toFixed(2)}`);
      carried = game;
    }
  }
});
