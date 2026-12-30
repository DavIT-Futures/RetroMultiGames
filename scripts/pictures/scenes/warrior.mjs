import { box, circle, dice, down, ellipse, fill, finish, form, glow, HEIGHT, linear, mist, radial, ridge, soft, softLine, stroke, using, wave, WIDTH } from '../brush.mjs';

/** Wojowniczka w zbroi patrzy na ruiny, w których czeka olbrzym. */
export function paint(ctx) {
  fill(ctx, box(0, 0, WIDTH, HEIGHT), down(ctx, 0, 860, '#1c1430', '#4c1c3c', '#a83a34', '#f08038', '#ffd880'));
  glow(ctx, 360, 640, 460, '#ffd070', 0.9);
  fill(ctx, circle(360, 640, 78), '#fff6d0');
  mist(ctx, 2, { y: 180, height: 300, color: '#200c24', count: 40, size: 90, alpha: 0.32 });
  mist(ctx, 7, { y: 400, height: 240, color: '#ff9a50', count: 34, size: 80, alpha: 0.13 });
  crows(ctx);
  const far = wave(12);
  form(ctx, ridge((x) => 740 - far(x / 80, 4) * 60), down(ctx, 690, 900, '#b05040', '#e89050'));
  mist(ctx, 17, { y: 800, height: 80, color: '#ffc070', count: 34, alpha: 0.18 });
  giant(ctx);
  ruins(ctx);
  rock(ctx);
  heroine(ctx);
  const random = dice(41);
  for (let i = 0; i < 130; i++) glow(ctx, random() * WIDTH, random.from(360, 1270), random.from(2, 9), random.pick(['#ffb040', '#ff7030', '#ffe090']), random.from(0.3, 1));
  finish(ctx, 13, 0.5);
}

function crows(ctx) {
  const random = dice(6);
  for (let i = 0; i < 17; i++) {
    const [x, y, s] = [random.from(40, 600), random.from(230, 520), random.from(5, 15)];
    fill(ctx, `M${x - s} ${y - s * 0.4}Q${x - s * 0.4} ${y - s * 0.6} ${x} ${y}Q${x + s * 0.4} ${y - s * 0.7} ${x + s} ${y - s * 0.3}Q${x + s * 0.4} ${y - s * 0.2} ${x} ${y + s * 0.3}Q${x - s * 0.4} ${y - s * 0.1} ${x - s} ${y - s * 0.4}Z`, '#2c1020');
  }
}

/** Kamienny olbrzym wychodzi z mgły. */
function giant(ctx) {
  const body = 'M66 900C50 760 70 640 122 572C128 540 140 512 164 500C166 470 180 446 206 444C234 444 250 468 250 500C278 512 294 540 300 574C340 640 350 760 330 900Z';
  form(ctx, body, down(ctx, 440, 900, '#5c2430', '#8a3c38', '#d8804c'), () => {
    const random = dice(19);
    for (let i = 0; i < 80; i++) {
      const [x, y] = [random.from(60, 340), random.from(460, 900)];
      stroke(ctx, `M${x} ${y}l${random.from(-26, 26)} ${random.from(10, 34)}l${random.from(-20, 20)} ${random.from(8, 24)}`, 'rgba(50,10,30,.28)', random.from(1, 3));
    }
    softLine(ctx, 'M250 500C278 512 294 540 300 574C340 640 350 760 330 900', '#ffd890', 9, 4, 0.9);
    softLine(ctx, 'M206 444C234 444 250 468 250 500', '#ffd890', 6, 2.5, 0.9);
    soft(ctx, 'M130 600C170 640 240 640 290 600L270 760H140Z', '#4a1828', 16, 0.4);
  });
  // Rogi i płonące oczy.
  fill(ctx, 'M172 470C146 462 130 436 134 404C146 428 164 440 186 448ZM240 470C268 460 282 434 278 402C266 426 248 438 226 446Z', '#4a1a2a');
  for (const x of [194, 222]) {
    fill(ctx, `M${x - 8} 480L${x + 8} 484L${x} 490Z`, '#fff0a0');
    glow(ctx, x, 485, 34, '#ff7020');
  }
  // Topór na ramieniu.
  stroke(ctx, 'M84 900L46 560', '#4c1c28', 13);
  form(ctx, 'M52 640C10 640 -16 600 -14 552C10 574 30 574 40 560L60 566L74 634Z', linear(ctx, -14, 560, 74, 640, '#e8a070', '#7a3438', '#4a1c2a'));
  mist(ctx, 23, { y: 860, height: 110, color: '#ffb868', count: 40, alpha: 0.17 });
}

function ruins(ctx) {
  const stone = (x0, x1) => linear(ctx, x0, 0, x1, 0, '#e09050', '#6c2c34', '#32142a');
  form(ctx, 'M470 960V560L486 540L496 556L510 520L530 536V500H560L572 480L590 510H640V960Z', stone(470, 640), () => {
    for (let y = 500; y < 960; y += 22) for (let x = 460 + ((y / 22) % 2) * 16; x < 640; x += 34) stroke(ctx, box(x, y, 34, 22, 3), 'rgba(40,10,30,.4)', 1.8);
    fill(ctx, 'M536 820V690A30 40 0 0 1 596 690V820Z', '#ffb860');
    fill(ctx, 'M524 640V606A8 10 0 0 1 540 606V640ZM590 640V606A8 10 0 0 1 606 606V640Z', '#ffc878');
  });
  const near = wave(29);
  form(ctx, ridge((x) => 910 - near(x / 60, 4) * 30), down(ctx, 880, 1100, '#6c2c30', '#241022'));
  mist(ctx, 37, { y: 950, height: 70, color: '#ff9a58', count: 34, alpha: 0.13 });
}

function rock(ctx) {
  const line = wave(53);
  form(ctx, ridge((x) => 1150 - Math.max(0, 150 - Math.abs(x - 350)) * 0.28 - line(x / 34, 4) * 20 + Math.abs(x - 350) * 0.1), down(ctx, 1080, HEIGHT, '#4a2030', '#1c0c1c', '#08040c'), () => {
    const random = dice(3);
    for (let i = 0; i < 130; i++) {
      const [x, y] = [random() * WIDTH, random.from(1100, 1280)];
      softLine(ctx, `M${x} ${y}l${random.from(10, 50)} ${random.from(-8, 12)}`, random.pick(['#a04c3c', '#0a0410', '#6c2c34']), random.from(2, 6), 1.5, 0.5);
    }
  });
  const random = dice(83);
  for (let i = 0; i < 240; i++) {
    const x = random() * WIDTH;
    const y = random.from(1160, 1290);
    stroke(ctx, `M${x} ${y}q4 -20 ${random.from(4, 22)} ${random.from(-46, -22)}`, random.pick(['#1a0a18', '#3c1824', '#8c4030']), 1.8);
  }
}

/** Widok z tyłu, trzy czwarte: warkocz, płaszcz na wietrze, miecz i tarcza. */
function heroine(ctx) {
  using(ctx, {}, () => {
    ctx.translate(352, 1122);
    ctx.scale(1.22, 1.22);
    glow(ctx, 10, -190, 210, '#ffc060', 0.4);
    // Nogi w płytowych butach.
    form(ctx, 'M-34 -150C-40 -100 -38 -60 -40 -2L-46 10H-12L-12 0C-6 -50 -2 -100 -2 -150Z', linear(ctx, -44, 0, 0, 0, '#1c1424', '#5c4a5c', '#2a1c2c'), () => stroke(ctx, 'M-44 -70H0M-44 -58Q-20 -50 0 -58M-44 -20H-8', 'rgba(10,0,14,.6)', 2.4));
    form(ctx, 'M2 -150C6 -100 14 -60 18 -4L16 8H52L48 -4C46 -60 44 -100 38 -150Z', linear(ctx, 2, 0, 50, 0, '#2a1c2c', '#7a5c5c', '#ffc880'), () => stroke(ctx, 'M0 -70H50M4 -58Q26 -50 50 -58M12 -20H50', 'rgba(10,0,14,.6)', 2.4));
    // Kolczuga i skórzane pasy spódnicy.
    form(ctx, 'M-42 -190L-50 -120C-20 -108 24 -108 54 -120L44 -190Z', linear(ctx, -50, 0, 54, 0, '#1c0f18', '#4c2a28', '#c87c48'), () => {
      for (let x = -44; x < 54; x += 14) stroke(ctx, `M${x * 0.8} -194L${x} -106`, 'rgba(10,0,10,.55)', 3);
      for (let x = -38; x < 54; x += 14) fill(ctx, circle(x, -124, 2.2), '#ffd890');
    });
    // Tułów w zbroi.
    form(ctx, 'M-46 -286C-50 -250 -38 -214 -40 -186H42C42 -214 54 -250 50 -286C30 -300 -26 -300 -46 -286Z', linear(ctx, -50, 0, 54, 0, '#241a30', '#6a5a70', '#a08078', '#ffd8a0'), () => {
      stroke(ctx, 'M2 -300V-186M-46 -246Q2 -230 50 -246M-42 -216Q2 -204 46 -216', 'rgba(20,6,24,.55)', 2.4);
      softLine(ctx, 'M-20 -290C-26 -260 -20 -240 -22 -210', '#e8d0e0', 5, 3, 0.4);
    });
    form(ctx, box(-44, -196, 90, 13, 4), '#3c1c1c', () => softLine(ctx, 'M20 -196H50', '#ffc070', 14, 3, 0.7));
    fill(ctx, box(-8, -199, 20, 19, 4), '#d8a050');
    // Prawa ręka z mieczem opartym o skałę.
    form(ctx, 'M42 -278C62 -276 72 -252 74 -222C78 -196 86 -178 90 -162L74 -154C62 -176 50 -210 44 -240Z', linear(ctx, 42, 0, 90, 0, '#4c3440', '#a87868', '#ffd8a0'), () => stroke(ctx, 'M52 -216L80 -226M60 -190L86 -200', 'rgba(20,6,24,.6)', 2.4));
    form(ctx, 'M77 -146L89 -146L87 18L83 32L79 18Z', linear(ctx, 77, 0, 89, 0, '#8a7088', '#fff4d8', '#ffb868'));
    softLine(ctx, 'M88 -140V16', '#ffe8b0', 2, 1.5, 1, 'lighter');
    form(ctx, box(60, -152, 46, 8, 4), '#c08840');
    stroke(ctx, 'M83 -152V-178', '#4a2424', 8);
    fill(ctx, circle(83, -182, 7), '#e0a850');
    form(ctx, ellipse(82, -164, 11, 10), linear(ctx, 71, 0, 93, 0, '#4c3440', '#ffc890'));
    // Płaszcz szarpany wiatrem w lewo.
    form(ctx, 'M44 -292C30 -304 -28 -306 -44 -290C-70 -240 -104 -170 -172 -128C-150 -124 -140 -116 -146 -98C-166 -86 -186 -78 -206 -76C-180 -58 -150 -56 -128 -66C-118 -48 -124 -30 -140 -14C-96 -18 -62 -40 -40 -76C-10 -124 34 -200 44 -292Z', linear(ctx, -200, -80, 50, -260, '#5a0c1c', '#a81c28', '#e04030', '#ff9a50'), () => {
      stroke(ctx, 'M-30 -296C-44 -220 -90 -140 -146 -98M-6 -300C-20 -210 -70 -110 -128 -66M20 -298C6 -200 -40 -110 -90 -36', 'rgba(60,0,16,.45)', 7);
      softLine(ctx, 'M-18 -298C-32 -216 -80 -126 -136 -82M8 -299C-8 -204 -54 -110 -108 -50', '#ff9a68', 4, 2.5, 0.75);
      soft(ctx, 'M-50 -290C-80 -230 -110 -170 -180 -130L-210 -160L-60 -320Z', '#2c0414', 10, 0.5);
    });
    softLine(ctx, 'M44 -292C36 -206 -6 -128 -36 -80', '#ffe0a0', 4, 1.6, 0.9);
    // Naramienniki.
    for (const [x, side] of [[-46, -1], [50, 1]]) {
      form(ctx, ellipse(x, -280, 25, 19, side * 0.5), linear(ctx, x - 25, -296, x + 25, -262, side > 0 ? '#8a6c78' : '#4c3c54', side > 0 ? '#fff0c8' : '#a890a8', side > 0 ? '#e09050' : '#2c2034'), () => stroke(ctx, `M${x - 24} -276Q${x} -290 ${x + 24} -276M${x - 24} -268Q${x} -280 ${x + 24} -268`, 'rgba(20,6,24,.5)', 2));
      fill(ctx, circle(x, -290, 3), '#ffe0a0');
    }
    // Futrzany kołnierz.
    const random = dice(64);
    for (let i = 0; i < 230; i++) {
      const a = random() * Math.PI;
      const [x, y] = [2 + Math.cos(a) * random.from(20, 44), -298 + Math.sin(a) * random.from(2, 15)];
      stroke(ctx, `M${x} ${y}l${Math.cos(a) * 9 + random.from(-3, 3)} ${random.from(3, 12)}`, x > 18 ? random.pick(['#ffd098', '#c07a50', '#8a4c40']) : random.pick(['#5c3438', '#8a5450', '#3a1c28']), 2);
    }
    // Głowa: rude włosy zebrane w warkocz.
    form(ctx, 'M-10 -322H18V-294H-10Z', linear(ctx, -10, 0, 18, 0, '#7a4038', '#e8a070'));
    form(ctx, 'M-28 -352C-30 -386 -8 -400 8 -398C32 -396 42 -374 38 -350C38 -332 28 -314 10 -310C-12 -308 -26 -326 -28 -352Z', linear(ctx, -30, 0, 42, 0, '#4a1018', '#a8341c', '#f07828', '#ffd070'), () => {
      for (let i = 0; i < 15; i++) stroke(ctx, `M${-4 + i} -398C${-40 + i * 6} -380 ${-34 + i * 5} -340 ${-6 + i} -318`, i % 2 ? 'rgba(60,6,14,.4)' : 'rgba(255,190,90,.4)', 1.8);
    });
    // Profil zwrócony ku słońcu: policzek, nos i broda.
    form(ctx, 'M28 -372C36 -370 39 -362 40 -356L46 -346L41 -342L42 -334L36 -324C30 -318 22 -318 18 -322C22 -340 20 -360 28 -372Z', linear(ctx, 18, 0, 46, 0, '#b8684c', '#ffd0a0', '#fff0d0'));
    fill(ctx, 'M8 -390C24 -388 34 -380 36 -366C28 -374 24 -352 20 -338C16 -350 12 -370 8 -390Z', '#d8602c');
    form(ctx, ellipse(16, -346, 5, 8), '#e8a078');
    stroke(ctx, 'M-28 -356C-14 -372 24 -376 38 -364', '#e8b860', 4.5);
    for (let i = 0; i < 9; i++) {
      const y = -318 + i * 15;
      const x = -6 - i * 3.4 - Math.sin(i / 2) * 4;
      const w = 12 - i * 0.6;
      form(ctx, `M${x - w} ${y}C${x - w} ${y + 12} ${x} ${y + 18} ${x + 1} ${y + 18}C${x} ${y + 10} ${x + 2} ${y} ${x} ${y - 4}Z`, linear(ctx, x - w, 0, x, 0, '#5c1418', '#c84c20'));
      form(ctx, `M${x + w} ${y}C${x + w} ${y + 12} ${x} ${y + 18} ${x + 1} ${y + 18}C${x} ${y + 10} ${x - 2} ${y} ${x} ${y - 4}Z`, linear(ctx, x, 0, x + w, 0, '#a8381c', '#ffa040'));
    }
    fill(ctx, box(-41, -184, 13, 10, 4), '#e8b860');
    fill(ctx, 'M-40 -176C-50 -156 -44 -146 -40 -138C-32 -148 -26 -160 -30 -176Z', '#c84c20');
    // Tarcza na lewym ramieniu.
    form(ctx, circle(-66, -196, 44), radial(ctx, -56, -210, 60, '#8a4a3c', '#54222c', '#240c1c'), () => {
      stroke(ctx, 'M-66 -240L-74 -210L-58 -196L-74 -182L-66 -152', '#e0a050', 6);
      stroke(ctx, circle(-66, -196, 28), 'rgba(224,160,80,.6)', 2.4);
    });
    stroke(ctx, circle(-66, -196, 43), '#8a7484', 6);
    softLine(ctx, 'M-46 -234A43 43 0 0 1 -24 -190', '#ffe0a0', 4, 1.2, 0.95);
    form(ctx, circle(-66, -196, 11), radial(ctx, -62, -200, 14, '#fff0d0', '#a88070', '#4c3040'));
    for (let a = 0; a < 6.2; a += 0.785) fill(ctx, circle(-66 + Math.cos(a) * 43, -196 + Math.sin(a) * 43, 2.2), '#ffe8c0');
  });
}
