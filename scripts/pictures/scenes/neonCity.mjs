import { blend, box, circle, dice, down, ellipse, fade, fill, finish, form, glow, HEIGHT, linear, mist, neon, soft, softLine, stroke, using, WIDTH } from '../brush.mjs';

const PINK = '#ff3fa4';
const CYAN = '#38e8ff';
const AMBER = '#ffb347';
const VIOLET = '#9a5cff';
const HORIZON = 800;

/** Deszczowa ulica neonowego miasta, latające auta i przechodzień z parasolem. */
export function paint(ctx) {
  fill(ctx, box(0, 0, WIDTH, HEIGHT), down(ctx, 0, HORIZON, '#070a24', '#1a1450', '#5a1f78', '#d8447c', '#ff9a62'));
  glow(ctx, 320, HORIZON - 60, 420, '#ff8a5c', 0.8);
  // Trzy plany wieżowców: im dalej, tym jaśniejsze i bardziej zamglone.
  towers(ctx, 11, { from: 330, spread: 260, color: '#6a2f86', lights: 0.25, width: [34, 70], gap: 30 });
  mist(ctx, 3, { y: 700, height: 260, color: '#ff7a8a', alpha: 0.1 });
  towers(ctx, 27, { from: 200, spread: 300, color: '#35205f', lights: 0.4, width: [54, 96], gap: 95 });
  mist(ctx, 5, { y: 730, height: 220, color: '#c04a9a', alpha: 0.1 });
  spire(ctx);
  sideTower(ctx, 5, [[-10, 40], [168, 130], [196, HORIZON + 34], [-10, HORIZON + 170]], CYAN);
  sideTower(ctx, 8, [[650, -30], [470, 90], [448, HORIZON + 34], [650, HORIZON + 170]], PINK);
  signs(ctx);
  street(ctx);
  flyingCar(ctx, 408, 372, 1.05, CYAN, -0.08);
  flyingCar(ctx, 236, 520, 0.62, AMBER, 0.05);
  flyingCar(ctx, 372, 610, 0.36, PINK, -0.03);
  walker(ctx);
  rain(ctx);
  finish(ctx, 4);
}

function towers(ctx, seed, { from, spread, color, lights, width, gap }) {
  const random = dice(seed);
  for (let x = -20; x < WIDTH; ) {
    const w = random.from(...width);
    const middle = Math.abs(x + w / 2 - WIDTH / 2);
    const top = from + spread * (1 - middle / 340) * random.from(0.4, 1.1) + random.from(-60, 60);
    form(ctx, box(x, top, w, HORIZON - top + 60), down(ctx, top, HORIZON, color, blend(color, '#ff6a8a', 0.35)), () => {
      fill(ctx, box(x, top, w * 0.3, 900), 'rgba(255,190,220,.07)');
      for (let y = top + 10; y < HORIZON; y += 8) {
        for (let wx = x + 5; wx < x + w - 5; wx += 7) {
          if (random() < lights * 0.5) fill(ctx, box(wx, y, 3.6, 4), fade(random.pick([CYAN, AMBER, '#ffe6b8', PINK]), random.from(0.35, 0.95)));
        }
      }
    });
    stroke(ctx, `M${x + w / 2} ${top}V${top - random.from(12, 60)}`, color, 2);
    glow(ctx, x + w / 2, top - 30, 14, '#ff4040', 0.7);
    x += w + random() * gap;
  }
}

/** Najwyższa wieża na końcu ulicy, z holograficznym pierścieniem. */
function spire(ctx) {
  form(ctx, 'M286 800L296 330L308 250L318 110L324 110L334 250L346 330L358 800Z', linear(ctx, 286, 0, 358, 0, '#8a3f98', '#40205f', '#1c1238'), () => {
    for (let y = 270; y < 800; y += 9) fill(ctx, box(302, y, 34, 2.5), fade(y % 27 ? AMBER : CYAN, 0.75));
  });
  glow(ctx, 321, 110, 70, '#ff5a6a');
  neon(ctx, ellipse(321, 300, 72, 16), CYAN, 2.5);
  neon(ctx, ellipse(321, 330, 54, 11), VIOLET, 2);
}

/** Bliski wieżowiec w perspektywie, z rzędami okien biegnącymi do horyzontu. */
function sideTower(ctx, seed, corners, accent) {
  const random = dice(seed);
  const [a, b, c, d] = corners;
  const at = (u, v) => {
    const top = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    const bottom = [d[0] + (c[0] - d[0]) * u, d[1] + (c[1] - d[1]) * u];
    return [top[0] + (bottom[0] - top[0]) * v, top[1] + (bottom[1] - top[1]) * v];
  };
  const quad = (u0, v0, u1, v1) => `M${at(u0, v0)}L${at(u1, v0)}L${at(u1, v1)}L${at(u0, v1)}Z`;
  form(ctx, quad(0, 0, 1, 1), linear(ctx, a[0], 0, b[0], 0, '#0a0a24', '#1c1646', '#3a2468'), () => {
    const floors = 44;
    for (let f = 1; f < floors; f++) {
      const v = f / floors;
      if (f % 11 === 0) {
        fill(ctx, quad(0, v, 1, v + 0.016), '#05061a');
        softLine(ctx, `M${at(0, v)}L${at(1, v)}`, accent, 3, 2, 0.9, 'lighter');
        continue;
      }
      for (let w = 0; w < 9; w++) {
        const u = 0.04 + w * 0.107;
        const lit = random() < 0.42;
        const color = lit ? random.pick(['#ffd9a0', '#ffc070', '#ffe9c8', CYAN, '#c89aff']) : '#141238';
        fill(ctx, quad(u, v + 0.003, u + 0.075, v + 0.0165), fade(color, lit ? random.from(0.45, 0.95) : 0.8));
      }
    }
    // Pionowe żebra i odblask zachodu na krawędzi od strony ulicy.
    for (let w = 0; w < 10; w += 3) fill(ctx, quad(0.02 + w * 0.107, 0, 0.035 + w * 0.107, 1), 'rgba(8,8,30,.8)');
    fill(ctx, quad(0.965, 0, 1, 1), 'rgba(255,150,170,.55)');
    soft(ctx, quad(0.8, 0.5, 1.05, 1), '#ff6a9a', 14, 0.35, 'lighter');
  });
}

function signs(ctx) {
  // Pionowy szyld z wymyślonymi znakami.
  const glyphs = ['M4 6H36M20 6V40M6 24H34M8 40H32', 'M6 6V38H34M6 20H28M34 6V26', 'M20 4L6 22H34L20 40M20 22V40', 'M6 8H34V22H6V38H34M20 22V38'];
  form(ctx, box(172, 236, 62, 232, 8), down(ctx, 236, 468, '#1a0a34', '#2c0c40'));
  neon(ctx, box(172, 236, 62, 232, 8), PINK, 3);
  glyphs.forEach((glyph, i) =>
    using(ctx, {}, () => {
      ctx.translate(183, 247 + i * 54);
      neon(ctx, glyph, i % 2 ? CYAN : '#ff6fc0', 3.4);
    }),
  );
  // Ekran z rybą.
  form(ctx, 'M452 330L612 296V486L450 470Z', linear(ctx, 450, 300, 612, 480, '#0c3a6a', '#1a1260'), () => {
    for (let y = 290; y < 490; y += 5) fill(ctx, box(440, y, 190, 1.4), 'rgba(120,220,255,.14)');
  });
  neon(ctx, 'M452 330L612 296V486L450 470Z', CYAN, 2.6);
  neon(ctx, 'M476 392C500 356 548 352 576 388C548 428 500 428 476 392ZM476 392L458 372M476 392L458 414M554 382A3 3 0 1 0 555 382M520 368C528 384 528 400 520 412', AMBER, 3);
  // Szyldy nad sklepami.
  neon(ctx, 'M30 700L110 716V764L30 756ZM44 728L58 716V746M72 726H94M72 740H94', VIOLET, 3);
  neon(ctx, circle(560, 690, 34), PINK, 4);
  neon(ctx, 'M542 684H578L572 706H548ZM552 674V664M562 674V660M572 674V666', AMBER, 2.8);
}

function street(ctx) {
  fill(ctx, box(0, HORIZON, WIDTH, HEIGHT - HORIZON), down(ctx, HORIZON, HEIGHT, '#a8407a', '#3a1c5c', '#120c30', '#070618'));
  // Mokry asfalt odbija wszystko powyżej.
  using(ctx, { globalAlpha: 0.62, filter: 'blur(7px)' }, () => {
    ctx.translate(0, HORIZON * 2);
    ctx.scale(1, -1);
    ctx.drawImage(ctx.canvas, 0, (HORIZON - 480) * 2, WIDTH * 2, 960, 0, HORIZON - 480, WIDTH, 480);
  });
  fill(ctx, box(0, HORIZON, WIDTH, HEIGHT - HORIZON), down(ctx, HORIZON, HEIGHT, 'rgba(30,10,50,.1)', 'rgba(8,6,28,.5)', 'rgba(5,4,18,.86)'));
  // Chodniki i linie zbiegające się na horyzoncie.
  fill(ctx, `M0 ${HORIZON + 90}L250 ${HORIZON}L262 ${HORIZON}L-10 1210V${HORIZON + 90}Z`, 'rgba(16,10,44,.55)');
  fill(ctx, `M640 ${HORIZON + 90}L398 ${HORIZON}L386 ${HORIZON}L650 1210Z`, 'rgba(16,10,44,.55)');
  softLine(ctx, `M262 ${HORIZON}L-10 1210`, CYAN, 3, 1.5, 0.8, 'lighter');
  softLine(ctx, `M386 ${HORIZON}L650 1210`, PINK, 3, 1.5, 0.8, 'lighter');
  const random = dice(77);
  for (let i = 0; i < 260; i++) {
    const depth = random() ** 1.6;
    const y = HORIZON + 6 + depth * 474;
    const x = random() * WIDTH;
    const color = x < 210 ? random.pick([CYAN, VIOLET, PINK]) : x > 420 ? random.pick([PINK, AMBER]) : random.pick([AMBER, '#ff8a8a', '#ffd0a0']);
    fill(ctx, ellipse(x, y, random.from(8, 46) * (0.3 + depth), 0.8 + depth * 1.8), fade(color, random.from(0.06, 0.34)));
  }
  mist(ctx, 9, { y: HORIZON, height: 60, color: '#ffa0a0', count: 24, alpha: 0.13, size: 60 });
}

function flyingCar(ctx, x, y, size, color, turn) {
  using(ctx, {}, () => {
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.scale(size, size);
    softLine(ctx, 'M70 6H210', '#ff4a4a', 5, 4, 0.7, 'lighter');
    glow(ctx, 0, 24, 90, color, 0.6);
    form(ctx, 'M-78 8C-74 -8 -48 -12 -34 -14C-20 -32 26 -34 42 -14C62 -12 76 -6 78 8C76 20 -72 22 -78 8Z', down(ctx, -32, 20, '#7a86c8', '#2c2c62', '#0c0c26'), () => {
      fill(ctx, 'M-30 -13C-18 -29 22 -30 36 -13Z', linear(ctx, -30, -30, 36, -10, '#0a1230', '#6ae0ff', '#101838'));
      fill(ctx, 'M0 -30H5V-13H0Z', '#1a1c44');
      fill(ctx, 'M-80 5H80V8H-80Z', fade(color, 0.9));
    });
    glow(ctx, -76, 5, 46, '#fff2c8', 1);
    glow(ctx, 77, 4, 30, '#ff3a3a', 1);
    for (const at of [-42, 42]) {
      fill(ctx, ellipse(at, 18, 17, 4), '#e8fbff');
      glow(ctx, at, 20, 34, color, 1);
    }
  });
}

/** Postać w płaszczu, tyłem, na środku ulicy. */
function walker(ctx) {
  using(ctx, { globalAlpha: 0.55, filter: 'blur(5px)' }, () => fill(ctx, 'M286 1150L300 1250H350L362 1150ZM250 1210H392L320 1275Z', '#05040f'));
  fill(ctx, 'M300 1090L296 1146H316L320 1096L328 1146H348L344 1090Z', '#0a0818');
  form(ctx, 'M296 956C276 966 268 990 268 1024L262 1112C290 1124 352 1124 380 1112L372 1020C372 988 366 966 346 956Z', linear(ctx, 262, 0, 380, 0, '#164a70', '#141232', '#120e2a', '#7a2458'), () => {
    stroke(ctx, 'M321 990V1120M300 1000C296 1040 292 1080 288 1116M344 1000C348 1040 352 1080 356 1116', 'rgba(0,0,0,.45)', 2.5);
    softLine(ctx, 'M269 990L262 1112', CYAN, 4, 1.5, 0.9, 'lighter');
    softLine(ctx, 'M372 990L380 1112', PINK, 4, 1.5, 0.9, 'lighter');
  });
  form(ctx, 'M302 930C300 905 342 905 340 930V958H302Z', '#17122e', () => softLine(ctx, 'M302 910V958', CYAN, 3, 1.5, 0.7));
  stroke(ctx, 'M356 1000V838', '#b8b4d8', 3);
  stroke(ctx, 'M352 1000L366 990', '#17122e', 14);
  form(ctx, 'M214 918C222 838 292 806 354 806C416 806 486 838 498 918C482 904 464 904 450 918C434 902 408 902 392 918C376 902 336 902 320 918C304 902 278 902 262 918C248 904 230 904 214 918Z', down(ctx, 806, 920, '#ff5a9a', '#a01c60', '#3c0a34'), () => {
    stroke(ctx, 'M354 806C300 830 270 870 262 918M354 806C332 840 322 880 320 918M354 806C376 840 390 880 392 918M354 806C410 830 440 870 450 918', 'rgba(40,0,40,.5)', 2);
    softLine(ctx, 'M214 918C222 838 292 806 354 806', '#aef4ff', 6, 3, 0.9);
    softLine(ctx, 'M354 806C416 806 486 838 498 918', '#ffc0a0', 5, 3, 0.8);
  });
  for (let i = 0; i < 22; i++) glow(ctx, 218 + i * 13, 906 - Math.sin((i / 21) * Math.PI) * 98, 7, '#ffffff', 0.55);
}

function rain(ctx) {
  const random = dice(99);
  for (let i = 0; i < 620; i++) {
    const [x, y, l] = [random.from(-20, 660), random() * HEIGHT, random.from(12, 46)];
    stroke(ctx, `M${x} ${y}l${-l * 0.12} ${l}`, `rgba(190,220,255,${random.from(0.05, 0.3)})`, random.from(0.5, 1.4));
  }
  for (let i = 0; i < 90; i++) {
    const [x, y] = [random() * WIDTH, random.from(HORIZON + 60, HEIGHT)];
    const r = ((y - HORIZON) / 480) * 11;
    stroke(ctx, ellipse(x, y, r, r * 0.28), `rgba(200,220,255,${random.from(0.1, 0.4)})`, 0.9);
  }
}
