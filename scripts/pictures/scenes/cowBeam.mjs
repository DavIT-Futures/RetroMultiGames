import { box, circle, dice, down, ellipse, fade, fill, finish, form, glow, HEIGHT, linear, mist, radial, ridge, soft, softLine, stars, stroke, using, wave, WIDTH } from '../brush.mjs';

/** Krowa porwana przez UFO. Pozostałe krowy nie są zachwycone, ona owszem. */
export function paint(ctx) {
  fill(ctx, box(0, 0, WIDTH, HEIGHT), down(ctx, 0, 960, '#0a0c34', '#1c1c64', '#3c3090', '#8a50a8', '#f09a8a'));
  stars(ctx, 12, 300, 800);
  fill(ctx, circle(92, 130, 34), '#fff2c8');
  fill(ctx, circle(108, 120, 30), '#0e1040');
  glow(ctx, 84, 136, 110, '#ffe8a0', 0.5);
  hills(ctx);
  farm(ctx);
  beam(ctx);
  saucer(ctx);
  cow(ctx, { x: 326, y: 640, size: 1.3, turn: -0.22, mood: 'happy' });
  floating(ctx);
  cow(ctx, { x: 120, y: 1100, size: 0.98, turn: 0, mood: 'shocked' });
  cow(ctx, { x: 520, y: 1128, size: 1.08, turn: 0, mood: 'shocked', mirrored: true });
  grass(ctx);
  finish(ctx, 9, 0.4);
}

function hills(ctx) {
  const [far, near] = [wave(3), wave(8)];
  form(ctx, ridge((x) => 880 - far(x / 130) * 60), down(ctx, 830, 1000, '#5c3c90', '#343070'));
  mist(ctx, 6, { y: 930, height: 60, color: '#f0a0b0', count: 30, alpha: 0.12 });
  form(ctx, ridge((x) => 975 - near(x / 170) * 40), down(ctx, 930, HEIGHT, '#2c7058', '#1c5040', '#0a2424'), () => {
    soft(ctx, ellipse(326, 1130, 260, 90), '#b8ff9a', 34, 0.75);
    soft(ctx, ellipse(326, 1130, 150, 46), '#f4ffc8', 18, 0.8);
  });
}

function farm(ctx) {
  using(ctx, {}, () => {
    ctx.translate(520, 960);
    form(ctx, 'M-60 0V-62L-32 -96H24L52 -62V0Z', linear(ctx, -60, 0, 52, 0, '#c84040', '#7a1c34', '#4a1030'), () => {
      for (let x = -56; x < 52; x += 9) stroke(ctx, `M${x} -100V0`, 'rgba(30,0,20,.35)', 1.5);
    });
    stroke(ctx, 'M-66 -58L-34 -98H26L58 -58', '#2a1434', 7);
    form(ctx, 'M-24 0V-40H16V0Z', '#3a0c24', () => stroke(ctx, 'M-24 0L16 -40M-24 -40L16 0M-24 -40H16V0H-24Z', '#f0d0c0', 3));
    fill(ctx, box(-12, -76, 16, 16, 2), '#ffe080');
    glow(ctx, -4, -68, 42, '#ffb840');
    form(ctx, 'M66 0V-110A16 18 0 0 1 98 -110V0Z', linear(ctx, 66, 0, 98, 0, '#a8a0d0', '#5c4c90', '#2c2458'));
  });
  for (let x = 6; x < 460; x += 44) {
    stroke(ctx, `M${x} ${1004 + Math.sin(x / 60) * 5}v-34`, '#7a5a78', 5);
  }
  stroke(ctx, 'M0 978C120 990 300 966 456 976M0 992C120 1004 300 980 456 990', '#7a5a78', 3.4);
}

function beam(ctx) {
  const cone = 'M262 332H390L510 1140C450 1176 200 1176 142 1140Z';
  using(ctx, { globalCompositeOperation: 'lighter' }, () => {
    soft(ctx, cone, down(ctx, 330, 1160, 'rgba(200,255,150,.75)', 'rgba(130,255,170,.36)', 'rgba(110,240,170,.18)'), 7);
    fill(ctx, 'M296 332H356L424 1150C380 1160 272 1160 228 1150Z', down(ctx, 330, 1160, 'rgba(240,255,190,.5)', 'rgba(190,255,190,.12)'));
  });
  for (let i = 0; i < 7; i++) {
    const y = 430 + i * 108;
    const r = 68 + (y - 332) * 0.146;
    softLine(ctx, ellipse(326, y, r, r * 0.16), '#e8ffb0', 3, 1.5, 0.4, 'lighter');
  }
  const random = dice(4);
  for (let i = 0; i < 90; i++) {
    const y = random.from(360, 1130);
    const r = 60 + (y - 332) * 0.14;
    glow(ctx, 326 + random.from(-r, r), y, random.from(3, 9), '#f0ffc0', 0.8);
  }
}

function saucer(ctx) {
  glow(ctx, 326, 300, 330, '#9affa0', 0.5);
  // Kopuła z pilotem.
  form(ctx, 'M226 222C226 112 426 112 426 222Z', down(ctx, 130, 230, '#4a90c0', '#8ae0d8', '#d0fff0'), () => {
    form(ctx, 'M286 232C282 190 296 164 326 164C356 164 370 190 366 232Z', linear(ctx, 284, 0, 368, 0, '#b8f070', '#5cb850', '#2c7048'));
    for (const x of [309, 343]) {
      fill(ctx, ellipse(x, 194, 12, 16, x < 326 ? -0.3 : 0.3), '#0c1028');
      fill(ctx, circle(x - 3, 188, 4), '#ffffff');
    }
    stroke(ctx, 'M314 216Q326 224 338 216', '#1c4830', 3);
    stroke(ctx, 'M312 168C310 156 308 150 304 146M340 168C342 156 344 150 348 146', '#7cd058', 4);
    fill(ctx, circle(303, 145, 6), '#ffe060');
    fill(ctx, circle(349, 145, 6), '#ffe060');
  });
  stroke(ctx, 'M226 222C226 112 426 112 426 222', 'rgba(230,255,255,.8)', 3);
  soft(ctx, 'M246 200C250 160 276 142 300 138C276 154 264 176 262 204Z', '#ffffff', 2, 0.85);
  // Kadłub.
  form(ctx, 'M88 262C120 226 210 212 326 212C442 212 532 226 564 262C532 306 442 336 326 336C210 336 120 306 88 262Z', down(ctx, 212, 336, '#f0f0ff', '#a0a0d8', '#54509c', '#241c54'), () => {
    soft(ctx, ellipse(240, 232, 110, 12), '#ffffff', 6, 0.9);
    soft(ctx, 'M88 270C200 306 450 306 564 270V340H88Z', '#140c3c', 8, 0.6);
    softLine(ctx, 'M110 288C200 330 450 330 542 288', '#a0ffb0', 5, 3, 0.8);
    for (let x = 150; x < 520; x += 44) stroke(ctx, `M326 200L${326 + (x - 326) * 1.4} 340`, 'rgba(40,30,90,.25)', 1.6);
  });
  form(ctx, ellipse(326, 322, 78, 17), radial(ctx, 326, 322, 78, '#ffffff', '#e8ffa0', '#7ae88a'));
  glow(ctx, 326, 326, 130, '#d0ff90');
  ['#ff5a7a', '#ffd040', '#5ae8ff', '#ff8af0', '#ffd040', '#5ae8ff', '#ff5a7a'].forEach((color, i) => {
    const x = 326 + (i - 3) * 66;
    const y = 272 - Math.abs(i - 3) ** 2 * 1.6;
    form(ctx, circle(x, y, 10), radial(ctx, x - 3, y - 4, 14, '#ffffff', color));
    glow(ctx, x, y, 36, color);
  });
}

function cow(ctx, { x, y, size, turn, mood, mirrored }) {
  using(ctx, {}, () => {
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.scale(mirrored ? -size : size, size);
    const happy = mood === 'happy';
    if (!happy) soft(ctx, ellipse(0, 72, 84, 12), '#04120c', 6, 0.6);
    const white = down(ctx, -50, 60, '#ffffff', '#f0e8f8', '#a8a0d0');
    const leg = (path) => {
      stroke(ctx, path, '#8a80b4', 19);
      stroke(ctx, path, '#e4dcf4', 15);
    };
    const hoof = (hx, hy, r) => fill(ctx, box(hx - 9, hy - 6, 18, 12, 4), r ?? '#3a2c44');
    if (happy) {
      leg('M-44 26L-72 62');
      leg('M34 30L52 66');
      hoof(-75, 66);
      hoof(54, 70);
    } else {
      leg('M-40 30V64');
      leg('M34 30V64');
      hoof(-40, 68);
      hoof(34, 68);
    }
    // Ogon.
    stroke(ctx, happy ? 'M-68 -18C-100 -30 -96 -64 -112 -74' : 'M-68 -18C-90 -8 -86 18 -92 34', '#d8d0ec', 6);
    fill(ctx, happy ? ellipse(-114, -78, 8, 13, -0.6) : ellipse(-93, 40, 8, 13, 0.2), '#3a2c44');
    form(ctx, 'M-72 -10C-74 -44 -40 -50 0 -48C44 -50 66 -34 64 0C64 34 40 46 0 46C-44 46 -70 32 -72 -10Z', white, () => {
      fill(ctx, 'M-50 -60C-20 -56 -14 -30 -30 -18C-46 -8 -66 -16 -70 -34ZM6 -4C20 -20 48 -14 46 8C44 26 18 30 8 20C0 12 0 4 6 -4ZM-46 18C-34 10 -18 18 -22 34C-28 50 -52 46 -54 34Z', '#2c2438');
      soft(ctx, 'M-80 30C-30 50 30 50 80 24V60H-80Z', '#6a60a8', 8, 0.6);
      if (happy) soft(ctx, 'M-70 -52H64V-38C20 -44 -30 -44 -70 -34Z', '#e8ffa0', 5, 0.8);
      else soft(ctx, 'M30 -50H70V40C50 20 44 -10 30 -50Z', '#c8ff9a', 9, 0.4);
    });
    form(ctx, ellipse(-22, 46, 18, 11), '#ffb0c0');
    fill(ctx, box(-31, 52, 5, 9, 2.5), '#f08aa4');
    fill(ctx, box(-18, 53, 5, 9, 2.5), '#f08aa4');
    if (happy) {
      leg('M-34 34L-52 76');
      leg('M48 26L82 48');
      hoof(-54, 80);
      hoof(88, 50);
    } else {
      leg('M-56 26V62');
      leg('M50 26V62');
      hoof(-56, 67);
      hoof(50, 67);
    }
    head(ctx, mood);
  });
}

function head(ctx, mood) {
  const happy = mood === 'happy';
  ctx.translate(76, -48);
  form(ctx, ellipse(-40, -12, 19, 10, 0.3), '#2c2438', () => fill(ctx, ellipse(-38, -10, 11, 5, 0.3), '#ffb0c0'));
  form(ctx, ellipse(40, -12, 19, 10, -0.3), '#e4dcf4', () => fill(ctx, ellipse(38, -10, 11, 5, -0.3), '#ffb0c0'));
  fill(ctx, 'M-20 -30C-30 -38 -32 -48 -28 -56C-20 -48 -12 -42 -8 -34ZM20 -30C30 -38 32 -48 28 -56C20 -48 12 -42 8 -34Z', '#f0e0b0');
  form(ctx, 'M-32 -12C-32 -44 32 -44 32 -12C32 6 28 20 26 30H-26C-28 20 -32 6 -32 -12Z', down(ctx, -40, 30, '#ffffff', '#d8d0ec'), () => fill(ctx, 'M-40 -44H-2C-2 -20 -8 8 -34 10Z', '#2c2438'));
  form(ctx, ellipse(0, 28, 34, 22), down(ctx, 8, 50, '#ffc8d4', '#f090a8'));
  fill(ctx, ellipse(-13, 20, 4, 5.5), '#a8486a');
  fill(ctx, ellipse(13, 20, 4, 5.5), '#a8486a');
  if (happy) {
    form(ctx, 'M-20 30C-10 48 12 48 20 30Z', '#7a1c3c', () => fill(ctx, ellipse(2, 46, 12, 8), '#ff6a8a'));
    // Okulary przeciwsłoneczne, bo tam jasno.
    form(ctx, 'M-34 -18H34L30 2C28 8 8 8 4 -4H-4C-8 8 -28 8 -30 2Z', '#0c0a1c', () => fill(ctx, 'M-26 -18H-16L-26 6H-34ZM12 -18H22L12 6H4Z', 'rgba(140,255,220,.7)'));
    stroke(ctx, 'M-34 -18H34', '#2c2444', 3);
  } else {
    fill(ctx, ellipse(0, 38, 9, 10), '#5c1430');
    for (const x of [-14, 14]) {
      form(ctx, circle(x, -10, 13), '#ffffff');
      stroke(ctx, circle(x, -10, 13), '#2c2438', 1.6);
      fill(ctx, circle(x + 1, -15, 4.6), '#14102c');
    }
    stroke(ctx, 'M-24 -30L-8 -34M8 -34L24 -30', '#6a5a78', 3.4);
  }
}

/** Rzeczy, które zabrały się przy okazji. */
function floating(ctx) {
  using(ctx, {}, () => {
    ctx.translate(250, 850);
    ctx.rotate(0.5);
    form(ctx, 'M-22 -20H22L18 26H-18Z', linear(ctx, -22, 0, 22, 0, '#ffffff', '#b0b8e0', '#6a70b0'));
    stroke(ctx, 'M-22 -20C-20 -50 20 -50 22 -20', '#c8d0f0', 3);
    fill(ctx, ellipse(0, -20, 22, 6), '#fdfaf0');
    glow(ctx, 0, 0, 50, '#d0ffb0', 0.35);
  });
  using(ctx, {}, () => {
    ctx.translate(402, 900);
    ctx.rotate(-0.4);
    form(ctx, ellipse(0, 0, 26, 21), '#ffffff');
    form(ctx, circle(24, -16, 13), '#ffffff');
    fill(ctx, 'M18 -28C18 -38 24 -36 25 -31C28 -38 34 -34 31 -27Z', '#f04050');
    fill(ctx, 'M36 -18L48 -13L36 -10Z', '#ffb030');
    fill(ctx, circle(27, -18, 2.6), '#14102c');
    fill(ctx, 'M-18 -8C-38 -26 -40 -10 -34 2ZM-4 -4C-22 -20 -18 8 0 10Z', '#dcd4ec');
    stroke(ctx, 'M-4 20V34M8 20V34M-10 36L-4 32L2 36M2 36L8 32L14 36', '#ffb030', 3);
  });
}

function grass(ctx) {
  const random = dice(15);
  for (let i = 0; i < 900; i++) {
    const y = random.from(1160, 1290);
    const x = random() * WIDTH;
    const near = (y - 1160) / 120;
    const lit = Math.max(0, 1 - Math.hypot((x - 326) / 260, (y - 1140) / 110));
    stroke(ctx, `M${x} ${y}q${random.from(-5, 5)} ${-10 - near * 14} ${random.from(-12, 12)} ${-18 - near * 26}`, lit > random() ? fade('#c8ff90', 0.75) : random.pick(['#1c5c44', '#123c34', '#2c7850']), 1.6 + near * 1.6);
  }
  for (let i = 0; i < 26; i++) {
    const [x, y] = [random() * WIDTH, random.from(1190, 1270)];
    for (let k = 0; k < 5; k++) fill(ctx, circle(x + Math.cos(k * 1.257) * 5, y + Math.sin(k * 1.257) * 5, 3.4), i % 3 ? '#fff4ff' : '#ff9ac8');
    fill(ctx, circle(x, y, 3), '#ffd040');
  }
}
