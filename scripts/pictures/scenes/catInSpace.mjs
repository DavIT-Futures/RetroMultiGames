import { box, circle, down, ellipse, fade, fill, finish, form, glow, HEIGHT, linear, mist, radial, soft, softLine, stars, stroke, using, wave, WIDTH } from '../brush.mjs';

/** Kot kosmonauta prawie dosięga ryby. */
export function paint(ctx) {
  fill(ctx, box(0, 0, WIDTH, HEIGHT), down(ctx, 0, HEIGHT, '#05061c', '#120c3c', '#2c1460', '#4c1c6c', '#1c1040'));
  mist(ctx, 5, { y: 330, height: 420, color: '#3c50d8', count: 40, size: 100, alpha: 0.15 });
  mist(ctx, 6, { y: 560, height: 420, color: '#d040a8', count: 44, size: 90, alpha: 0.13 });
  mist(ctx, 8, { y: 760, height: 260, color: '#ff9a60', count: 22, size: 70, alpha: 0.08 });
  stars(ctx, 17, 520, 1900);
  planet(ctx);
  moon(ctx);
  rocket(ctx);
  cat(ctx);
  fish(ctx, 505, 372, 1.15, -0.35);
  yarn(ctx);
  finish(ctx, 32, 0.5);
}

function planet(ctx) {
  glow(ctx, 130, 1230, 560, '#ff8a50', 0.5);
  const ring = (from, to) => {
    for (const [r, color, w] of [[400, '#ffd8a0', 14], [428, '#e09070', 20], [456, '#8a5c9c', 12], [478, '#ffe8c0', 5]]) {
      const arc = new Path2D();
      arc.ellipse(150, 1210, r, r * 0.2, -0.26, from, to);
      stroke(ctx, arc, fade(color, 0.75), w);
    }
  };
  ring(Math.PI, Math.PI * 2);
  form(ctx, circle(150, 1210, 290), linear(ctx, 40, 930, 300, 1480, '#ffe0a0', '#f09058', '#b04870', '#4c1c5c'), () => {
    const line = wave(44);
    for (let i = 0; i < 15; i++) {
      let path = `M-200 ${940 + i * 34}`;
      for (let x = -200; x < 480; x += 12) path += `L${x} ${940 + i * 34 - x * 0.26 + line(x / 90 + i * 9) * 14}`;
      softLine(ctx, path, ['#fff0c0', '#c85c58', '#ffb878', '#8a3868'][i % 4], 7 + (i % 3) * 7, 5, 0.45);
    }
    soft(ctx, 'M-140 1300C100 1400 380 1300 470 1040V1500H-140Z', '#14062c', 40, 0.75);
  });
  ring(0, Math.PI);
}

function moon(ctx) {
  glow(ctx, 540, 130, 150, '#b0c8ff', 0.5);
  form(ctx, circle(540, 130, 58), radial(ctx, 520, 108, 90, '#ffffff', '#c0c8f0', '#5c60a8'), () => {
    for (const [x, y, r] of [[520, 110, 12], [556, 134, 17], [528, 154, 9], [568, 100, 8]]) {
      fill(ctx, circle(x, y, r), 'rgba(90,96,170,.45)');
      stroke(ctx, circle(x + 1, y + 1.5, r), 'rgba(255,255,255,.5)', 1.5);
    }
  });
}

/** Rakieta zbudowana z puszki po karmie. */
function rocket(ctx) {
  using(ctx, {}, () => {
    ctx.translate(134, 236);
    ctx.rotate(-0.5);
    glow(ctx, 0, 120, 110, '#ff8a30');
    soft(ctx, 'M-24 84C-40 130 -10 150 0 196C10 150 40 130 24 84Z', '#ff7020', 5);
    soft(ctx, 'M-14 84C-20 116 -4 130 0 160C4 130 20 116 14 84Z', '#fff0a0', 3);
    form(ctx, 'M-46 30L-78 92L-40 78ZM46 30L78 92L40 78Z', '#d83850');
    form(ctx, 'M-46 -50V78H46V-50Z', linear(ctx, -46, 0, 46, 0, '#7078b0', '#f0f4ff', '#a0a8d8', '#4a4c88'), () => {
      fill(ctx, box(-50, -20, 100, 62), linear(ctx, -46, 0, 46, 0, '#1c6878', '#40d0c8', '#1c7888'));
      for (const y of [-40, -32, 54, 62]) stroke(ctx, `M-50 ${y}H50`, 'rgba(40,40,100,.4)', 2.5);
    });
    form(ctx, 'M-50 -50C-44 -100 -20 -120 0 -130C20 -120 44 -100 50 -50Z', linear(ctx, -50, 0, 50, 0, '#8a1c40', '#ff6070', '#b02c50'));
    // Etykieta z rybą.
    fill(ctx, 'M-26 11C-14 -4 10 -4 20 11C10 26 -14 26 -26 11ZM16 11L32 0V22Z', '#ffe8a0');
    fill(ctx, circle(-14, 8, 2.6), '#1c4050');
  });
}

function cat(ctx) {
  // Lina do rakiety.
  stroke(ctx, 'M164 330C90 470 240 520 190 610C170 660 200 690 240 700', '#8088b8', 7);
  stroke(ctx, 'M164 330C90 470 240 520 190 610C170 660 200 690 240 700', '#e8ecff', 3);
  using(ctx, {}, () => {
    ctx.translate(320, 690);
    ctx.rotate(0.16);
    const suit = (x0, x1) => linear(ctx, x0, 0, x1, 0, '#8a90c4', '#ffffff', '#d0d4f4', '#6c6cac');
    const sleeve = (path, width) => {
      stroke(ctx, path, '#4c4c8c', width + 5);
      stroke(ctx, path, '#dcdff8', width);
      softLine(ctx, path, '#ffffff', width * 0.35, 4, 0.8);
    };
    // Ogon w osobnym rękawie.
    sleeve('M-70 130C-150 150 -190 90 -170 30C-160 0 -190 -20 -206 -10', 26);
    fill(ctx, circle(-206, -10, 17), '#f09040');
    // Plecak.
    form(ctx, box(-112, -40, 224, 170, 34), linear(ctx, -112, 0, 112, 0, '#3c4080', '#7c80bc', '#2c2c60'));
    // Nogi.
    sleeve('M-44 150C-70 190 -100 200 -96 236', 54);
    sleeve('M44 150C60 200 100 196 124 220', 54);
    for (const [x, y, turn] of [[-98, 252, 0.2], [142, 226, -0.7]]) {
      using(ctx, {}, () => {
        ctx.translate(x, y);
        ctx.rotate(turn);
        form(ctx, box(-36, -20, 72, 42, 18), linear(ctx, 0, -20, 0, 22, '#ff8a5c', '#c83c48'));
        stroke(ctx, 'M-12 20V6M12 20V6', '#7a1c34', 4);
      });
    }
    // Tułów z pulpitem.
    form(ctx, 'M-92 -20C-100 60 -96 140 -70 170C-30 190 30 190 70 170C96 140 100 60 92 -20Z', suit(-96, 96), () => {
      soft(ctx, 'M-110 130C-40 190 60 180 110 110V200H-110Z', '#5c5ca4', 12, 0.6);
      stroke(ctx, 'M-100 148Q0 184 100 148', '#ff7a50', 8);
    });
    form(ctx, box(-48, 46, 96, 62, 10), linear(ctx, 0, 46, 0, 108, '#50548c', '#24244c'));
    fill(ctx, box(-40, 54, 46, 28, 4), '#102c30');
    stroke(ctx, 'M-38 70H-26L-20 58L-12 78L-6 68H4', '#60ffa0', 2.6);
    ['#ff5060', '#ffd040', '#50e0ff'].forEach((color, i) => {
      fill(ctx, circle(18 + i * 12, 64, 4.4), color);
      glow(ctx, 18 + i * 12, 64, 14, color, 0.8);
    });
    // Naszywka z łapką.
    fill(ctx, circle(26, 92, 11), '#ff8a5c');
    fill(ctx, ellipse(26, 95, 4.6, 3.6), '#fff');
    for (const [x, y] of [[20, 90], [24, 86.5], [28.5, 86.5], [32, 90]]) fill(ctx, circle(x, y, 1.9), '#fff');
    // Ręce: jedna sięga po rybę, druga macha.
    sleeve('M-84 10C-130 20 -150 60 -176 48', 46);
    form(ctx, circle(-184, 44, 28), radial(ctx, -192, 34, 40, '#ffb080', '#e05c48', '#a03044'));
    sleeve('M82 6C130 -20 130 -90 150 -142', 46);
    form(ctx, ellipse(154, -164, 27, 30), radial(ctx, 146, -174, 42, '#ffb080', '#e05c48', '#a03044'));
    for (const [x, y] of [[136, -186], [152, -194], [170, -186]]) form(ctx, circle(x, y, 10), '#f07c58');
    head(ctx);
  });
}

function head(ctx) {
  ctx.translate(0, -138);
  const fur = '#f49a44';
  // Pierścień hełmu i szkło.
  form(ctx, ellipse(0, 122, 92, 24), linear(ctx, -92, 0, 92, 0, '#50548c', '#f0f2ff', '#8a8cc4', '#40407c'));
  fill(ctx, circle(0, 0, 140), radial(ctx, -30, -40, 200, 'rgba(120,180,255,.18)', 'rgba(60,70,180,.4)', 'rgba(140,120,255,.55)'));
  for (const side of [-1, 1]) {
    form(ctx, `M${side * 92} -20C${side * 100} -70 ${side * 92} -100 ${side * 82} -108C${side * 60} -100 ${side * 36} -82 ${side * 22} -66Z`, side < 0 ? '#ffb060' : '#d87830');
    fill(ctx, `M${side * 82} -46C${side * 86} -70 ${side * 82} -84 ${side * 77} -90C${side * 64} -84 ${side * 50} -74 ${side * 42} -64Z`, '#ff9aa8');
  }
  form(ctx, 'M0 -78C64 -78 102 -40 102 10C102 66 60 98 0 98C-60 98 -102 66 -102 10C-102 -40 -64 -78 0 -78Z', radial(ctx, -30, -30, 170, '#ffc070', fur, '#c85c28'), () => {
    stroke(ctx, 'M0 -80V-44M-24 -80L-18 -50M24 -80L18 -50M-108 14L-74 12M-106 34L-74 28M108 14L74 12M106 34L74 28', '#b04c20', 9);
    fill(ctx, 'M0 26C-22 20 -62 34 -58 66C-52 96 -20 104 0 104C20 104 52 96 58 66C62 34 22 20 0 26Z', '#fff2e0');
  });
  // Zachwycone oczy z odbiciem ryby.
  for (const x of [-40, 40]) {
    form(ctx, circle(x, 0, 30), '#ffffff', () => {
      fill(ctx, circle(x + 5, -5, 25), radial(ctx, x + 5, -2, 26, '#d0ff80', '#58c850', '#1c6840'));
      fill(ctx, circle(x + 7, -7, 17), '#08081c');
      fill(ctx, `M${x} -9C${x + 5} -15 ${x + 13} -15 ${x + 17} -9C${x + 13} -3 ${x + 5} -3 ${x} -9ZM${x + 1} -9L${x - 5} -14V-4Z`, '#70d8ff');
    });
    stroke(ctx, circle(x, 0, 30), '#8a3c18', 3);
    fill(ctx, circle(x - 9, 10, 4), '#fff');
  }
  fill(ctx, 'M-10 32H10C10 40 4 44 0 45C-4 44 -10 40 -10 32Z', '#ff7088');
  form(ctx, 'M-26 52C-14 60 -4 56 0 50C4 56 14 60 26 52C24 80 10 88 0 88C-10 88 -24 80 -26 52Z', '#8a1c3c', () => fill(ctx, ellipse(0, 84, 16, 12), '#ff7a90'));
  fill(ctx, 'M-15 56L-11 66L-7 57ZM15 56L11 66L7 57Z', '#fff');
  stroke(ctx, 'M10 84C12 98 10 108 6 114', '#a0e8ff', 4);
  stroke(ctx, 'M-54 48L-96 40M-54 56L-98 58M54 48L96 40M54 56L98 58', 'rgba(255,255,255,.9)', 2.4);
  // Odblaski na szkle.
  stroke(ctx, circle(0, 0, 140), 'rgba(210,225,255,.9)', 5);
  soft(ctx, 'M-118 -34C-106 -86 -66 -118 -20 -124C-58 -100 -90 -66 -100 -26Z', '#ffffff', 3, 0.75);
  softLine(ctx, 'M124 40C112 82 84 110 50 126', '#ff9ad8', 7, 3, 0.8);
  softLine(ctx, 'M88 -96C104 -80 116 -60 122 -40', '#ffffff', 5, 2, 0.6);
}

function fish(ctx, x, y, size, turn) {
  glow(ctx, x, y, 130, '#60d0ff', 0.55);
  using(ctx, {}, () => {
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.scale(size, size);
    form(ctx, 'M-60 0C-40 -36 20 -40 48 -8L82 -34C78 -10 78 10 84 34L48 10C20 40 -40 36 -60 0Z', linear(ctx, 0, -36, 0, 36, '#3c90d8', '#80e0ff', '#f0fcff', '#a0c0f0'), () => {
      for (let sx = -14; sx < 50; sx += 13) for (let sy = -26; sy < 30; sy += 12) stroke(ctx, `M${sx + ((sy / 12) % 2) * 6} ${sy}q7 6 0 12`, 'rgba(20,80,160,.4)', 1.8);
      stroke(ctx, 'M-26 -30Q-14 0 -26 30', 'rgba(20,80,160,.7)', 3);
    });
    fill(ctx, 'M-8 -30C4 -50 22 -46 30 -26Z', '#3c80d0');
    fill(ctx, circle(-40, -7, 7.5), '#fff');
    fill(ctx, circle(-41, -7, 4), '#081030');
    stroke(ctx, 'M-56 8Q-48 8 -44 12', '#1c5090', 2.6);
    stroke(ctx, 'M-48 -19L-34 -15', '#1c5090', 3);
  });
}

function yarn(ctx) {
  stroke(ctx, 'M470 960C540 900 600 960 566 1010C530 1060 600 1100 660 1060', '#ff6a9a', 5);
  form(ctx, circle(450, 978, 40), radial(ctx, 436, 962, 60, '#ffb0c8', '#f04c88', '#8a1c60'), () => {
    for (let i = -3; i < 5; i++) stroke(ctx, `M${400 + i * 14} 1010Q${440 + i * 12} ${950 + i * 5} ${500 + i * 8} 950`, i % 2 ? 'rgba(120,10,70,.5)' : 'rgba(255,220,235,.5)', 3);
    for (let i = 0; i < 4; i++) stroke(ctx, `M${416 + i * 12} 940Q${470 + i * 8} 970 ${450 + i * 14} 1024`, 'rgba(120,10,70,.45)', 3);
  });
}
