import { box, circle, dice, down, ellipse, fade, fill, finish, form, glow, HEIGHT, linear, mist, radial, ridge, soft, softLine, stroke, using, wave, WIDTH } from '../brush.mjs';

const MAGIC = '#7affd8';

/** Czarodziejka z kosturem w zaczarowanym lesie. */
export function paint(ctx) {
  fill(ctx, box(0, 0, WIDTH, HEIGHT), down(ctx, 0, 1000, '#04141c', '#0a3038', '#1c6460', '#58a890', '#a8e0b8'));
  glow(ctx, 330, 560, 520, '#a0ffd0', 0.55);
  trees(ctx, 5, 9, '#3c8478', 26, 0.5);
  mist(ctx, 3, { y: 760, height: 300, color: '#a0f0d0', count: 40, alpha: 0.12 });
  shafts(ctx);
  trees(ctx, 9, 6, '#1c5054', 44, 0.8);
  mist(ctx, 13, { y: 900, height: 200, color: '#80d8c0', count: 36, alpha: 0.12 });
  ground(ctx);
  bigTree(ctx, 'left');
  bigTree(ctx, 'right');
  mushrooms(ctx);
  heroine(ctx);
  fox(ctx);
  const random = dice(71);
  for (let i = 0; i < 150; i++) {
    const [x, y] = [random() * WIDTH, random.from(200, 1230)];
    glow(ctx, x, y, random.from(3, 13), random.pick([MAGIC, '#e0ffb0', '#ffe890']), random.from(0.3, 1));
  }
  finish(ctx, 17, 0.6);
}

function shafts(ctx) {
  using(ctx, { globalCompositeOperation: 'lighter' }, () => {
    for (const [x, w, a] of [[120, 50, 0.2], [230, 90, 0.26], [380, 60, 0.2], [470, 110, 0.18]]) soft(ctx, `M${x} -20H${x + w}L${x + w * 2 - 190} 1100H${x - 240}Z`, down(ctx, 0, 1050, `rgba(210,255,210,${a})`, 'rgba(160,255,210,0)'), 12);
  });
}

function trees(ctx, seed, count, color, width, shadow) {
  const random = dice(seed);
  const line = wave(seed);
  for (let i = 0; i < count; i++) {
    const x = ((i + random.from(0.1, 0.9)) / count) * 700 - 30;
    const w = width * random.from(0.6, 1.3);
    let [left, right] = ['', ''];
    for (let y = -10; y <= 1000; y += 20) {
      const [bend, flare] = [line(y / 200 + i * 7) * 24, Math.max(0, y - 800) ** 1.4 * 0.05];
      left += `L${x + bend - w / 2 - flare} ${y}`;
      right = `L${x + bend + w / 2 + flare} ${y}${right}`;
    }
    form(ctx, `M${left.slice(1)}${right}Z`, linear(ctx, x - w, 0, x + w, 0, color, '#06202c'), () => fill(ctx, box(0, 0, WIDTH, HEIGHT), `rgba(4,20,30,${shadow * 0.3})`));
    for (let b = 0; b < 4; b++) {
      const [y, side] = [random.from(60, 460), random.pick([-1, 1])];
      stroke(ctx, `M${x} ${y}q${side * 40} -20 ${side * random.from(60, 130)} ${random.from(-90, -30)}`, color, w * 0.16);
    }
  }
  for (let i = 0; i < 90; i++) soft(ctx, ellipse(random() * WIDTH, random.from(-30, 170) * (0.6 + shadow), random.from(20, 60), random.from(10, 28)), color, 3, 0.5);
}

function ground(ctx) {
  const line = wave(23);
  form(ctx, ridge((x) => 985 - line(x / 90) * 24 + Math.abs(x - 330) * -0.1), down(ctx, 940, HEIGHT, '#2c6c58', '#103c38', '#041418'), () => {
    soft(ctx, 'M330 960C260 1000 420 1060 320 1130C260 1180 200 1230 180 1290H470C480 1220 500 1160 470 1110C430 1050 400 1000 380 960Z', '#a8d8a0', 14, 0.45);
  });
  const random = dice(29);
  for (let i = 0; i < 520; i++) {
    const [x, y] = [random() * WIDTH, random.from(990, 1290)];
    if (Math.abs(x - 330) < 90 && y < 1230) continue;
    const s = (y - 940) / 300;
    stroke(ctx, `M${x} ${y}q${random.from(-6, 6)} ${-14 * s} ${random.from(-16, 16)} ${-34 * s}`, random.pick(['#1c5c4c', '#0c3434', '#3c8c68', '#72c890']), 1.6);
  }
}

function bigTree(ctx, side) {
  using(ctx, {}, () => {
    if (side === 'right') {
      ctx.translate(WIDTH, 0);
      ctx.scale(-1, 1);
    }
    const tall = side === 'left' ? 0 : 30;
    form(ctx, `M-20 -20H${96 - tall}C70 200 74 420 ${104 - tall} 640C124 800 118 960 210 1120C160 1100 130 1100 110 1130C100 1180 60 1200 -20 1210Z`, linear(ctx, -20, 0, 160, 0, '#020c12', '#0a2428', '#1c4c48'), () => {
      const random = dice(side === 'left' ? 2 : 7);
      for (let i = 0; i < 36; i++) {
        const x = random.from(-20, 120);
        softLine(ctx, `M${x} ${random.from(-20, 600)}q${random.from(-20, 20)} 160 ${random.from(-10, 40)} ${random.from(240, 520)}`, random.pick(['#020a0e', '#2c6458', '#143c3c']), random.from(2, 7), 1.4, 0.6);
      }
      softLine(ctx, `M${94 - tall} -20C68 200 72 420 ${102 - tall} 640C122 800 116 960 206 1118`, '#90f0c0', 5, 3, 0.65);
      if (side === 'right') return;
      fill(ctx, 'M10 500C10 470 60 470 58 512C56 560 14 560 10 500Z', '#010608');
      for (const x of [26, 46]) {
        fill(ctx, ellipse(x, 512, 6, 7), '#ffe060');
        fill(ctx, ellipse(x, 512, 2, 5), '#1c1000');
        glow(ctx, x, 512, 18, '#ffc040', 0.6);
      }
    });
    stroke(ctx, `M70 300C160 260 200 190 290 180M150 255C180 270 200 266 226 250M200 214C210 180 220 160 250 140`, '#06181e', 13);
    const random = dice(side === 'left' ? 51 : 52);
    for (let i = 0; i < 150; i++) {
      const [x, y] = [random.from(-20, 300), random.from(-20, 150) + random() * 40];
      using(ctx, {}, () => {
        ctx.translate(x, y - x * 0.1);
        ctx.rotate(random.from(0, 6));
        fill(ctx, 'M0 -16C12 -8 12 8 0 18C-12 8 -12 -8 0 -16Z', random.pick(['#04161c', '#0a2c2c', '#144840', '#2c7860']));
      });
    }
    for (let i = 0; i < 12; i++) {
      const x = random.from(20, 280);
      stroke(ctx, `M${x} 120q6 ${random.from(40, 90)} 0 ${random.from(100, 220)}`, '#0c3432', 2.4);
    }
  });
}

function mushrooms(ctx) {
  const one = (x, y, s, color) => {
    using(ctx, {}, () => {
      ctx.translate(x, y);
      ctx.scale(s, s);
      form(ctx, 'M-9 0C-6 -20 -7 -40 -5 -52H7C6 -36 8 -20 12 0Z', linear(ctx, -9, 0, 12, 0, '#c0e8d8', '#4c8c88'));
      form(ctx, 'M-42 -46C-36 -84 36 -88 44 -46C26 -38 -24 -38 -42 -46Z', radial(ctx, -8, -66, 60, '#ffffff', color, '#1c3c6c'));
      fill(ctx, ellipse(1, -45, 40, 6), fade('#e0fff0', 0.7));
      for (const [dx, dy, r] of [[-18, -62, 5], [4, -72, 6], [22, -58, 4]]) fill(ctx, circle(dx, dy, r), 'rgba(255,255,255,.85)');
    });
    glow(ctx, x, y - 50 * s, 95 * s, color, 0.8);
  };
  one(150, 1140, 0.9, '#50e8ff');
  one(106, 1176, 1.35, '#40c8ff');
  one(182, 1180, 0.6, '#80f0ff');
  one(540, 1130, 1.1, '#c080ff');
  one(586, 1176, 1.5, '#a868ff');
  one(496, 1160, 0.65, '#e0a0ff');
  one(212, 1010, 0.4, '#50e8ff');
  one(452, 1006, 0.4, '#c080ff');
}

/** Długa suknia, płaszcz z kapturem i kryształ świecący na twarz. */
function heroine(ctx) {
  using(ctx, {}, () => {
    ctx.translate(326, 1130);
    ctx.scale(1.16, 1.16);
    soft(ctx, ellipse(0, 4, 120, 16), '#021012', 8, 0.7);
    // Płaszcz za plecami.
    form(ctx, 'M-34 -330C-70 -300 -84 -200 -112 -90C-124 -40 -140 -10 -160 8C-110 22 60 24 110 8C96 -30 86 -90 78 -150C70 -230 60 -300 34 -330Z', linear(ctx, -150, 0, 110, 0, '#0c1c3c', '#1c2c60', '#2c3c80', '#2c8c98'), () => {
      stroke(ctx, 'M-56 -270C-84 -160 -96 -60 -124 16M54 -270C66 -160 80 -60 92 16', 'rgba(4,8,30,.5)', 7);
      for (let i = 0; i < 26; i++) stroke(ctx, `M${-150 + i * 10.4} 4q5 -9 10 0`, '#e8c878', 2.2);
    });
    // Suknia.
    form(ctx, 'M-34 -290C-40 -250 -30 -224 -30 -206C-46 -130 -70 -50 -80 8C-40 20 40 20 78 6C64 -50 44 -130 30 -206C32 -224 40 -250 34 -290Z', linear(ctx, -80, 0, 80, 0, '#24104c', '#5c2c8c', '#8c50b8', '#80d0d0'), () => {
      stroke(ctx, 'M-16 -200C-26 -120 -40 -50 -44 14M2 -200C0 -120 -4 -50 -4 16M18 -200C28 -120 36 -50 42 14', 'rgba(24,4,60,.5)', 6);
      softLine(ctx, 'M10 -196C16 -120 18 -50 20 14M28 -200C42 -130 58 -60 68 6', '#d8b0ff', 5, 3, 0.5);
      for (let i = 0; i < 16; i++) {
        const x = -76 + i * 10.4;
        fill(ctx, `M${x} -6l5 -9l5 9l-5 9Z`, '#f0d080');
      }
    });
    form(ctx, 'M-31 -214H31L33 -198C14 -190 -14 -190 -33 -198Z', '#e8c060');
    fill(ctx, 'M-6 -196H8L14 -120L2 -108L-10 -120Z', '#e8c060');
    fill(ctx, 'M-2 -192H4L9 -124L2 -116L-5 -124Z', '#3c1c6c');
    // Lewy rękaw, opuszczony.
    form(ctx, 'M-36 -286C-62 -270 -70 -210 -76 -166C-80 -140 -88 -120 -86 -110L-50 -112C-46 -150 -34 -200 -28 -240Z', linear(ctx, -84, 0, -30, 0, '#1c0c40', '#5c2c8c', '#7c44a8'));
    form(ctx, 'M-74 -114C-80 -96 -76 -84 -68 -82C-60 -84 -58 -98 -60 -113Z', '#e0a890');
    stroke(ctx, 'M-86 -112L-50 -114', '#e8c060', 5);
    // Dekolt zasłania haftowany kołnierz.
    form(ctx, 'M-10 -322H12V-292H-10Z', '#c88c80');
    form(ctx, 'M-40 -292C-20 -308 -12 -304 0 -300C12 -304 22 -308 40 -292C30 -262 14 -254 0 -250C-14 -254 -30 -262 -40 -292Z', linear(ctx, -40, 0, 40, 0, '#142450', '#3c509c', '#60c8c8'));
    stroke(ctx, 'M-38 -288C-28 -262 -14 -256 0 -252C14 -256 28 -262 38 -288', '#e8c060', 3);
    fill(ctx, 'M0 -272L7 -262L0 -252L-7 -262Z', MAGIC);
    glow(ctx, 0, -262, 24, MAGIC);
    head(ctx);
    // Prawa ręka z kosturem.
    stroke(ctx, 'M92 10C86 -90 96 -190 90 -330', '#1c1014', 10);
    stroke(ctx, 'M93 10C87 -90 97 -190 91 -330', '#8a6444', 5.5);
    form(ctx, 'M34 -286C62 -276 74 -256 84 -236L100 -222L86 -200C62 -212 36 -230 28 -250Z', linear(ctx, 30, 0, 100, 0, '#5c2c8c', '#a868d0', '#a0f0e0'));
    stroke(ctx, 'M100 -224L86 -200', '#e8c060', 5);
    form(ctx, ellipse(93, -216, 10, 9), '#ffd0b0');
    stroke(ctx, 'M88 -212H100M88 -217H101', 'rgba(150,80,80,.6)', 1.3);
    stroke(ctx, 'M90 -326C60 -340 58 -384 80 -400M90 -326C122 -340 126 -384 104 -404M80 -400C74 -406 66 -402 68 -394M104 -404C112 -410 120 -404 116 -396', '#1c1014', 9);
    stroke(ctx, 'M90 -326C60 -340 58 -384 80 -400M90 -326C122 -340 126 -384 104 -404', '#a87c50', 4);
    glow(ctx, 92, -372, 230, MAGIC, 0.75);
    form(ctx, 'M92 -404L108 -374L92 -342L76 -374Z', linear(ctx, 76, -404, 108, -342, '#ffffff', '#90ffe0', '#20a0b0'), () => fill(ctx, 'M92 -404L98 -374L92 -342L76 -374Z', 'rgba(255,255,255,.45)'));
    glow(ctx, 92, -374, 66, '#ffffff', 0.9);
    for (const [rx, turn] of [[46, 0.4], [40, -0.5]]) softLine(ctx, ellipse(92, -374, rx, 13, turn), '#d0fff0', 2, 1, 0.8, 'lighter');
  });
}

/** Głowa w trzech czwartych, zwrócona ku światłu. */
function head(ctx) {
  ctx.save();
  ctx.translate(2, -346);
  // Wnętrze kaptura i ciemne włosy.
  form(ctx, 'M-46 34C-58 -10 -48 -62 4 -66C46 -64 56 -20 44 30C30 50 -26 54 -46 34Z', linear(ctx, -50, 0, 50, 0, '#0c1c3c', '#24387c', '#3c98a8'));
  fill(ctx, 'M-28 34C-42 -6 -30 -48 6 -50C38 -48 44 -10 36 30Z', '#080818');
  form(ctx, 'M-26 -8C-30 40 -40 60 -34 92C-26 98 -18 90 -16 78C-14 50 -16 30 -14 10ZM30 -10C36 20 42 40 36 74C30 82 24 76 24 66C26 40 26 20 24 8Z', linear(ctx, -36, 0, 40, 0, '#1c0c20', '#5c2c3c', '#a86048'));
  form(ctx, 'M-22 -14C-24 8 -18 24 -4 34C4 39 12 38 18 32C27 24 31 6 30 -12C28 -36 -20 -36 -22 -14Z', linear(ctx, -22, 0, 32, 0, '#a86878', '#f0b8a0', '#ffe4cc', '#d8fff0'), () => {
    soft(ctx, 'M-24 -20C-24 10 -16 28 0 38H-26Z', '#5c2c5c', 6, 0.5);
    soft(ctx, ellipse(-9, 13, 6, 4), '#ff8080', 3, 0.4);
    soft(ctx, ellipse(23, 12, 4, 4), '#ff8080', 3, 0.35);
  });
  // Oczy, brwi, nos i usta.
  for (const [x, w] of [[-5, 7], [18.5, 5.6]]) {
    form(ctx, `M${x - w} 0C${x - w * 0.5} -6 ${x + w * 0.6} -6 ${x + w} 0C${x + w * 0.5} 4 ${x - w * 0.5} 4 ${x - w} 0Z`, '#ffffff', () => {
      fill(ctx, circle(x + 1.6, -0.8, 3.7), '#1c9c80');
      fill(ctx, circle(x + 1.6, -0.8, 1.8), '#04141c');
      fill(ctx, circle(x + 2.8, -2.2, 1), '#ffffff');
    });
    stroke(ctx, `M${x - w - 1} 0.4C${x - w * 0.5} -6.4 ${x + w * 0.6} -6.4 ${x + w} -0.4`, '#28101c', 1.8);
    stroke(ctx, `M${x - w - 0.6} -8.6Q${x} -13 ${x + w} -9`, '#4c2430', 1.9);
  }
  stroke(ctx, 'M10 0C12 7 14 11 13 14C11 15.6 9 15.4 7.6 14.6', 'rgba(150,80,80,.75)', 1.4);
  fill(ctx, 'M1 22.4C5 20 8 20 10 21C12 20 15 20.4 18 22.2C14 27.6 6 28 1 22.4Z', '#c03c5c');
  stroke(ctx, 'M0.6 22.4C6 23.6 13 23.6 18.4 22', '#701c38', 1);
  // Grzywka i diadem.
  fill(ctx, 'M6 -34C-14 -34 -28 -20 -26 12C-20 2 -16 -12 6 -26C24 -14 28 0 32 10C36 -20 26 -34 6 -34Z', linear(ctx, -28, 0, 34, 0, '#1c0c20', '#6c3440', '#b87050'));
  stroke(ctx, 'M-21 -17C-6 -24 18 -25 31 -16', '#f0d080', 2.4);
  fill(ctx, 'M8 -28L12 -21L8 -13L4 -21Z', MAGIC);
  glow(ctx, 8, -21, 13, MAGIC);
  // Brzeg kaptura.
  stroke(ctx, 'M-34 40C-48 -4 -38 -54 6 -57C44 -55 50 -14 40 32', '#304890', 9);
  stroke(ctx, 'M-31 40C-44 -4 -34 -50 6 -53C40 -51 46 -14 37 32', '#e8c060', 2.4);
  softLine(ctx, 'M14 -62C48 -56 54 -16 44 30', '#a0fff0', 4, 2, 0.8);
  ctx.restore();
}

function fox(ctx) {
  using(ctx, {}, () => {
    ctx.translate(196, 1236);
    ctx.scale(1.1, 1.1);
    soft(ctx, ellipse(-4, 2, 60, 8), '#010a0c', 5, 0.7);
    form(ctx, 'M-22 0C-70 6 -86 -30 -62 -56C-58 -36 -46 -26 -20 -22Z', linear(ctx, -80, 0, -20, 0, '#c04c1c', '#ff9a48'), () => fill(ctx, 'M-90 -70H-50L-64 -30H-90Z', '#fff4e0'));
    form(ctx, 'M-26 2C-32 -34 -16 -60 8 -64C24 -56 28 -30 26 2Z', linear(ctx, -30, 0, 28, 0, '#a83c18', '#f08038', '#ffc070'), () => fill(ctx, 'M8 -52C20 -44 24 -20 18 6H4C6 -20 2 -40 8 -52Z', '#fff4e0'));
    form(ctx, 'M-14 -72L-16 -100L4 -86H16L32 -102L32 -74C36 -62 26 -52 12 -46C-2 -50 -16 -60 -14 -72Z', linear(ctx, -16, 0, 34, 0, '#d05c20', '#ff9c50', '#ffc880'), () => fill(ctx, 'M-20 -62C-4 -66 6 -58 12 -50C18 -58 28 -66 40 -64L20 -40H0Z', '#fff4e0'));
    fill(ctx, circle(12, -50, 3.4), '#1c0c10');
    fill(ctx, ellipse(2, -68, 2.6, 3.6), '#1c0c10');
    fill(ctx, ellipse(22, -68, 2.6, 3.6), '#1c0c10');
    fill(ctx, 'M-12 -76L-12 -92L-2 -84ZM28 -78L28 -93L18 -85Z', '#4c1c18');
  });
}
