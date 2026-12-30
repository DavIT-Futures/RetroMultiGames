import { box, circle, dice, down, ellipse, fill, finish, form, glow, HEIGHT, linear, mist, radial, ridge, soft, softLine, stars, stroke, using, wave, WIDTH } from '../brush.mjs';

/** Rycerz przyszedł walczyć, ale smok akurat piekł kiełbaski. */
export function paint(ctx) {
  fill(ctx, box(0, 0, WIDTH, HEIGHT), down(ctx, 0, 1000, '#0a1030', '#1c2a5c', '#3c4c88', '#a86a90', '#ffb080'));
  stars(ctx, 22, 280, 700);
  sky(ctx);
  hills(ctx);
  cave(ctx);
  dragon(ctx);
  knight(ctx);
  fire(ctx);
  props(ctx);
  finish(ctx, 27, 0.5);
}

/** Księżyc i gwiazdozbiór Wielkiej Kiełbasy na widelcu. */
function sky(ctx) {
  glow(ctx, 150, 190, 260, '#ffe0b0', 0.6);
  form(ctx, circle(150, 190, 84), radial(ctx, 126, 162, 130, '#fffdf0', '#ffe8b8', '#e0a880'), () => {
    for (const [x, y, r] of [[122, 170, 16], [176, 206, 22], [140, 230, 11], [186, 154, 12], [104, 212, 9]]) soft(ctx, circle(x, y, r), '#c89068', 3, 0.4);
  });
  mist(ctx, 26, { y: 270, height: 60, color: '#5868a8', count: 12, size: 60, alpha: 0.3 });
  const points = [[330, 170], [360, 132], [420, 122], [482, 110], [532, 118], [546, 152], [512, 184], [450, 194], [388, 204], [345, 202]];
  const fork = [[440, 196], [428, 262], [414, 336], [402, 410]];
  stroke(ctx, `M${points.join('L')}Z`, 'rgba(190,210,255,.5)', 1.6);
  stroke(ctx, `M${fork.join('L')}`, 'rgba(190,210,255,.5)', 1.6);
  stroke(ctx, 'M392 128L408 200M438 119L454 192M486 111L500 186', 'rgba(190,210,255,.28)', 1.4);
  for (const [x, y] of [...points, ...fork]) {
    fill(ctx, circle(x, y, 3), '#ffffff');
    glow(ctx, x, y, 24, '#c0d8ff', 0.9);
  }
  // Spadająca gwiazda i nietoperze przed jaskinią.
  softLine(ctx, 'M60 420L190 372', linear(ctx, 190, 372, 60, 420, 'rgba(255,255,255,0)', '#ffffff'), 3, 1);
  glow(ctx, 60, 420, 26, '#ffffff');
  for (const [x, y, s] of [[300, 470, 1], [240, 520, 0.7], [350, 540, 0.6]]) {
    using(ctx, {}, () => {
      ctx.translate(x, y);
      ctx.scale(s, s);
      fill(ctx, 'M0 4C-6 0 -10 2 -14 8C-18 0 -28 -2 -40 4C-32 -14 -18 -16 -7 -8L-5 -14L0 -9L5 -14L7 -8C18 -16 32 -14 40 4C28 -2 18 0 14 8C10 2 6 0 0 4Z', '#161a3c');
    });
  }
}

function hills(ctx) {
  const [far, near, ground] = [wave(4), wave(9), wave(16)];
  form(ctx, ridge((x) => 690 - far(x / 90, 4) * 90), down(ctx, 600, 900, '#4c5490', '#a87098'));
  mist(ctx, 4, { y: 800, height: 80, color: '#ffc0a0', count: 30, alpha: 0.14 });
  form(ctx, ridge((x) => 820 - near(x / 120) * 50), down(ctx, 780, 1000, '#3c5068', '#1c3448'));
  form(ctx, ridge((x) => 980 - ground(x / 160) * 20), down(ctx, 950, HEIGHT, '#4c6c40', '#243c2c', '#0c1a18'), () => {
    soft(ctx, ellipse(330, 1120, 290, 90), '#ffa050', 36, 0.75);
    soft(ctx, ellipse(330, 1130, 160, 48), '#ffe090', 22, 0.7);
  });
}

function cave(ctx) {
  const line = wave(34);
  let rock = 'M650 1010V250';
  for (let x = 640; x >= 330; x -= 8) rock += `L${x} ${270 + ((640 - x) / 310) ** 2.4 * 700 + line(x / 26, 4) * 34}`;
  form(ctx, `${rock}L320 1010Z`, linear(ctx, 330, 0, 640, 0, '#6c6488', '#34304c', '#1c1830'), () => {
    const random = dice(18);
    for (let i = 0; i < 150; i++) softLine(ctx, `M${random.from(330, 640)} ${random.from(260, 1000)}l${random.from(-24, 24)} ${random.from(10, 60)}`, random.pick(['#8c80a8', '#14101f', '#4c4468']), random.from(2, 6), 1.2, 0.5);
    fill(ctx, 'M440 1010C420 780 470 640 560 640C630 640 660 700 660 1010Z', '#0a0818');
    softLine(ctx, 'M440 1010C420 780 470 640 560 640C630 640 660 700 660 1010', '#a080a0', 8, 4, 0.5);
  });
}

const SCALE = ['#c8f080', '#58b858', '#1c7058', '#0c3c40'];

function dragon(ctx) {
  using(ctx, {}, () => {
    ctx.translate(440, 1060);
    // Ogon.
    form(ctx, 'M60 -40C150 -30 210 -60 190 -120C186 -132 176 -134 172 -126C176 -90 120 -80 60 -100Z', linear(ctx, 60, -110, 190, -40, ...SCALE.slice(1)));
    fill(ctx, 'M190 -118L206 -160L166 -140L150 -166L160 -122Z', '#e85c48');
    // Skrzydła.
    for (const side of [-1, 1]) {
      using(ctx, {}, () => {
        ctx.scale(side, 1);
        form(ctx, 'M50 -250C80 -330 130 -370 190 -380C176 -346 190 -320 204 -300C176 -304 164 -286 168 -262C146 -272 128 -262 126 -238C104 -248 80 -240 62 -210Z', linear(ctx, 60, -210, 190, -380, '#a83048', '#f07850', '#ffb070'), () => stroke(ctx, 'M50 -250C90 -320 140 -360 190 -380M70 -270C120 -300 160 -306 204 -300M72 -256C110 -270 140 -270 168 -262', 'rgba(110,16,50,.6)', 4));
      });
    }
    // Brzuch i nogi.
    form(ctx, 'M-96 -60C-104 -160 -76 -260 0 -270C76 -260 104 -160 96 -60C92 -10 50 6 0 6C-50 6 -92 -10 -96 -60Z', radial(ctx, -40, -160, 230, ...SCALE), () => {
      form(ctx, ellipse(-12, -90, 66, 104), down(ctx, -190, 10, '#fff4b0', '#f0c870', '#b87c48'), () => {
        for (let y = -180; y < 20; y += 22) stroke(ctx, `M-90 ${y}Q-12 ${y + 16} 66 ${y}`, 'rgba(150,90,40,.45)', 3.4);
      });
    });
    for (const x of [-78, 74]) {
      form(ctx, ellipse(x, -8, 44, 26), radial(ctx, x - 14, -20, 60, ...SCALE));
      for (const c of [-24, 0, 24]) fill(ctx, `M${x + c - 8} 8Q${x + c} -8 ${x + c + 8} 8L${x + c} 18Z`, '#fff4d8');
    }
    // Lewa łapa trzyma kij z kiełbaską nad ogniem.
    stroke(ctx, 'M-70 -140L-196 -52', '#3c2018', 9);
    stroke(ctx, 'M-70 -141L-196 -53', '#a87048', 4.5);
    sausage(ctx, -196, -52, 0.5);
    stroke(ctx, 'M-76 -200C-118 -190 -116 -150 -84 -138', '#1c7058', 34);
    stroke(ctx, 'M-76 -202C-116 -192 -114 -152 -84 -140', '#6cc860', 25);
    form(ctx, circle(-80, -138, 20), radial(ctx, -88, -146, 30, ...SCALE));
    stroke(ctx, 'M80 -200C126 -180 116 -130 78 -126', '#1c7058', 34);
    stroke(ctx, 'M79 -202C122 -182 114 -134 78 -128', '#48a858', 25);
    form(ctx, circle(70, -126, 20), radial(ctx, 62, -134, 30, ...SCALE));
    // Kubek w prawej łapie.
    form(ctx, box(36, -164, 40, 48, 5), linear(ctx, 36, 0, 76, 0, '#ffffff', '#c0c8f0', '#7078b0'));
    fill(ctx, 'M56 -132C44 -142 44 -154 52 -154C55 -154 56 -151 56 -149C56 -151 58 -154 61 -154C69 -154 68 -142 56 -132Z', '#f04860');
    for (const x of [48, 62]) softLine(ctx, `M${x} -172q-10 -14 0 -28q8 -12 0 -26`, '#ffffff', 4, 3, 0.6);
    dragonHead(ctx);
  });
}

function dragonHead(ctx) {
  using(ctx, {}, () => {
    ctx.translate(-14, -322);
    ctx.scale(1.12, 1.12);
    // Rogi, uszy i grzebień.
    for (const side of [-1, 1]) {
      form(ctx, `M${side * 34} -58C${side * 40} -100 ${side * 66} -118 ${side * 80} -116C${side * 72} -96 ${side * 70} -70 ${side * 58} -44Z`, linear(ctx, 0, -116, 0, -44, '#fff8d8', '#d0a060'));
      form(ctx, `M${side * 72} -20C${side * 106} -48 ${side * 122} -34 ${side * 126} -20C${side * 112} -4 ${side * 92} 6 ${side * 74} 4Z`, side < 0 ? '#6cc860' : '#2c8058');
    }
    for (const [x, h] of [[-14, 26], [0, 34], [14, 26]]) fill(ctx, `M${x - 9} -64L${x} ${-68 - h}L${x + 9} -64Z`, '#f07850');
    form(ctx, 'M0 -74C56 -74 86 -40 84 0C84 20 78 34 72 44C60 76 30 86 0 86C-30 86 -60 76 -72 44C-78 34 -84 20 -84 0C-86 -40 -56 -74 0 -74Z', radial(ctx, -30, -34, 160, ...SCALE), () => {
      form(ctx, ellipse(0, 50, 66, 42), radial(ctx, -20, 34, 90, '#e0f8a0', '#80c868', '#2c7c54'));
      soft(ctx, ellipse(-58, 26, 14, 10), '#ff8a70', 6, 0.7);
      soft(ctx, ellipse(58, 26, 14, 10), '#ff8a70', 6, 0.7);
    });
    fill(ctx, ellipse(-20, 32, 6, 8, 0.3), '#1c5c44');
    fill(ctx, ellipse(20, 32, 6, 8, -0.3), '#1c5c44');
    form(ctx, 'M-44 54C-20 66 20 66 44 54C38 80 18 84 0 84C-18 84 -38 80 -44 54Z', '#7a1c34', () => fill(ctx, ellipse(4, 82, 22, 11), '#ff7a80'));
    for (const x of [-34, 34]) fill(ctx, `M${x - 6} 57L${x} 72L${x + 6} 57Z`, '#fffbe8');
    for (const x of [-32, 32]) {
      form(ctx, ellipse(x, -16, 23, 26), '#ffffff');
      fill(ctx, ellipse(x - 6, -8, 13, 16), '#ffb030');
      fill(ctx, ellipse(x - 7, -7, 6, 13), '#1c0c18');
      fill(ctx, circle(x - 10, -14, 4), '#ffffff');
      stroke(ctx, ellipse(x, -16, 23, 26), '#1c6048', 3);
    }
    // Czapka kucharska.
    using(ctx, {}, () => {
      ctx.translate(2, -66);
      ctx.rotate(0.12);
      form(ctx, 'M-36 0V-30C-66 -36 -62 -76 -32 -72C-24 -98 26 -98 34 -72C64 -76 66 -36 38 -30V0C20 8 -18 8 -36 0Z', linear(ctx, -50, 0, 50, 0, '#ffe8d0', '#ffffff', '#b0b0dc'), () => stroke(ctx, 'M-36 -28Q0 -18 38 -28M-14 -34V-60M14 -34V-62', 'rgba(110,100,170,.4)', 3));
    });
  });
}

function sausage(ctx, x, y, turn) {
  using(ctx, {}, () => {
    ctx.translate(x, y);
    ctx.rotate(turn);
    form(ctx, 'M-46 -4C-46 -20 -20 -14 0 -14C20 -14 46 -20 46 -4C46 14 20 10 0 10C-20 10 -46 14 -46 -4Z', down(ctx, -16, 12, '#ff9a60', '#c84828', '#6c1c1c'));
    stroke(ctx, 'M-26 -10L-16 4M-6 -10L4 4M14 -10L24 4', '#5c1414', 3);
    softLine(ctx, 'M-34 -9C-10 -10 10 -10 34 -9', '#ffe0b0', 3, 1.5, 0.8);
  });
}

/** Rycerz na pieńku: miecz służy mu za rożen. */
function knight(ctx) {
  using(ctx, {}, () => {
    ctx.translate(132, 1090);
    form(ctx, 'M-66 -44H54L62 40H-72Z', linear(ctx, -70, 0, 60, 0, '#3c2420', '#8a5c40', '#d89058'), () => {
      for (let x = -60; x < 60; x += 15) stroke(ctx, `M${x} -40q4 40 -4 80`, 'rgba(30,10,10,.45)', 3);
    });
    form(ctx, ellipse(-6, -44, 61, 15), '#e0a870', () => {
      for (const r of [44, 28, 12]) stroke(ctx, ellipse(-6, -44, r, r * 0.25), '#9a6440', 2);
    });
    const steel = (x0, x1) => linear(ctx, x0, 0, x1, 0, '#404870', '#a8b0d0', '#f0f0ff', '#ffc890');
    const limb = (path, w) => {
      stroke(ctx, path, '#2c3054', w + 5);
      stroke(ctx, path, '#a4acd0', w);
      softLine(ctx, path, '#ffe8d0', w * 0.3, 3, 0.8);
    };
    // Nogi, tułów i naramienniki.
    limb('M4 -62C50 -70 72 -50 66 14', 30);
    limb('M-26 -60C22 -56 40 -40 34 26', 30);
    form(ctx, 'M22 18H50C66 24 72 34 72 42H18Z', steel(18, 72));
    form(ctx, 'M54 6H82C98 12 104 22 104 30H50Z', steel(50, 104));
    form(ctx, 'M-52 -172C-62 -130 -54 -80 -46 -54H28C38 -90 44 -130 32 -172C10 -186 -30 -186 -52 -172Z', steel(-58, 40), () => {
      fill(ctx, 'M-34 -180H16L10 -50H-28Z', '#c03048');
      fill(ctx, 'M-9 -146C-24 -158 -26 -136 -9 -120C8 -136 6 -158 -9 -146Z', '#ffd878');
      soft(ctx, 'M-60 -180H-34V-50H-60Z', '#20244c', 9, 0.5);
    });
    stroke(ctx, 'M-48 -66H30', '#5c3420', 9);
    // Miecz z kiełbaską.
    form(ctx, 'M62 -128L170 -134L186 -126L170 -119L62 -120Z', linear(ctx, 0, -134, 0, -118, '#ffffff', '#8890b8'));
    sausage(ctx, 156, -127, 0.1);
    stroke(ctx, 'M62 -142V-106', '#e0b050', 8);
    stroke(ctx, 'M36 -124H60', '#5c3420', 8);
    limb('M-40 -160C-50 -110 0 -112 40 -124', 26);
    form(ctx, circle(46, -124, 15), radial(ctx, 42, -130, 22, '#ffffff', '#a0a8d0', '#4c5480'));
    form(ctx, ellipse(-38, -164, 28, 22, -0.3), radial(ctx, -34, -174, 38, '#ffffff', '#a0a8d0', '#3c4470'));
    // Hełm z podniesioną przyłbicą i zdziwioną miną.
    form(ctx, 'M-12 -274C-60 -300 -80 -260 -104 -262C-90 -246 -96 -232 -112 -226C-84 -214 -60 -230 -46 -252C-30 -262 -20 -262 -8 -262Z', linear(ctx, -110, 0, 0, 0, '#a02040', '#ff7060'));
    form(ctx, 'M-54 -186C-60 -246 -40 -268 -8 -268C26 -268 44 -246 40 -186C20 -176 -34 -176 -54 -186Z', steel(-58, 42));
    form(ctx, 'M-22 -234C-10 -240 26 -240 36 -230C40 -210 38 -196 32 -188C14 -182 -8 -184 -18 -190C-24 -204 -26 -220 -22 -234Z', linear(ctx, -20, 0, 40, 0, '#d08870', '#ffd0a8'));
    for (const x of [0, 24]) {
      fill(ctx, ellipse(x, -216, 8, 9), '#fff');
      fill(ctx, circle(x + 3, -215, 4), '#1c1430');
    }
    stroke(ctx, 'M-9 -229L4 -232M18 -232L32 -229', '#7a3c1c', 4);
    fill(ctx, 'M0 -202C6 -208 10 -204 13 -204C16 -204 20 -208 27 -202C22 -194 5 -194 0 -202Z', '#a8582c');
    form(ctx, 'M-40 -246C-10 -282 36 -272 46 -240L36 -232C16 -242 -14 -242 -34 -232Z', steel(-40, 46), () => stroke(ctx, 'M-4 -262V-240M8 -264V-242M20 -262V-240', '#2c3054', 3.4));
    fill(ctx, circle(-32, -238, 5), '#e0b050');
  });
}

function fire(ctx) {
  using(ctx, {}, () => {
    ctx.translate(290, 1140);
    glow(ctx, 0, -40, 330, '#ff8a30', 0.75);
    for (const [path, dark, light] of [['M-74 10L56 -26', '#2c1410', '#a85c38'], ['M74 12L-56 -24', '#2c1410', '#c87040'], ['M-46 22L48 18', '#2c1410', '#8a4830']]) {
      stroke(ctx, path, dark, 24);
      stroke(ctx, path, light, 15);
    }
    const flame = 'M-50 4C-76 -44 -30 -60 -36 -110C-10 -96 -8 -76 -6 -62C6 -90 -4 -130 14 -156C22 -116 50 -100 40 -60C48 -66 52 -76 52 -84C72 -50 66 -14 46 6C20 20 -26 20 -50 4Z';
    soft(ctx, flame, '#ff5020', 6);
    form(ctx, flame, down(ctx, -150, 14, '#ff5a28', '#ff9a30', '#ffd850'));
    soft(ctx, 'M-28 4C-46 -30 -16 -44 -16 -76C2 -60 6 -44 10 -34C16 -52 16 -70 22 -84C40 -50 44 -14 28 6Z', '#ffe880', 3);
    soft(ctx, 'M-12 6C-20 -16 -2 -24 2 -44C14 -26 22 -10 14 6Z', '#ffffff', 3);
    const random = dice(12);
    for (let i = 0; i < 70; i++) glow(ctx, random.from(-110, 110), random.from(-560, -90), random.from(2, 9), random.pick(['#ffb040', '#ff7030']), random.from(0.3, 1));
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * Math.PI * 2;
      form(ctx, ellipse(Math.cos(a) * 92, 22 + Math.sin(a) * 26, 17, 12), radial(ctx, Math.cos(a) * 80, 10 + Math.sin(a) * 26, 26, '#d0a890', '#6c5868', '#2c2438'));
    }
  });
}

function props(ctx) {
  const random = dice(39);
  for (let i = 0; i < 460; i++) {
    const [x, y] = [random() * WIDTH, random.from(1180, 1290)];
    const lit = Math.hypot((x - 290) / 220, (y - 1160) / 90) < random.from(0.5, 1.2);
    stroke(ctx, `M${x} ${y}q${random.from(-5, 5)} -14 ${random.from(-12, 12)} ${random.from(-34, -16)}`, lit ? random.pick(['#c8a050', '#8c9048']) : random.pick(['#1c3c2c', '#2c5838', '#10281f']), 2.2);
  }
  // Musztarda i talerz.
  form(ctx, 'M418 1206C414 1180 420 1168 428 1164L434 1142L440 1164C450 1168 454 1180 450 1206Z', linear(ctx, 416, 0, 452, 0, '#fff0a0', '#ffc020', '#b87010'));
  fill(ctx, box(421, 1180, 27, 14, 2), '#c03030');
  form(ctx, ellipse(520, 1206, 62, 17), linear(ctx, 0, 1190, 0, 1222, '#ffffff', '#9098c8'));
  fill(ctx, ellipse(520, 1203, 46, 10), '#d8dcf4');
  sausage(ctx, 508, 1196, -0.1);
  sausage(ctx, 532, 1184, 0.08);
}
