import { blend, box, circle, dice, down, ellipse, fill, finish, form, glow, HEIGHT, linear, mist, radial, ridge, soft, softLine, stars, stroke, using, wave, WIDTH } from '../brush.mjs';

const MOON = [340, 300];

/** Zamek na skale, wielki księżyc i smok, który właśnie wraca do domu. */
export function paint(ctx) {
  fill(ctx, box(0, 0, WIDTH, HEIGHT), down(ctx, 0, 900, '#040a1c', '#0b2140', '#1c4a66', '#5a8c8c', '#c8b080'));
  stars(ctx, 21, 260, 640);
  moon(ctx);
  mist(ctx, 4, { y: 250, height: 260, color: '#0c1c38', count: 14, size: 70, alpha: 0.25 });
  mist(ctx, 14, { y: 420, height: 200, color: '#a8d0d0', count: 26, size: 70, alpha: 0.1 });
  mountains(ctx);
  castle(ctx);
  dragon(ctx);
  forest(ctx);
  rider(ctx);
  const random = dice(8);
  for (let i = 0; i < 60; i++) {
    const [x, y] = [random() * WIDTH, random.from(860, 1240)];
    glow(ctx, x, y, random.from(5, 13), '#ffd070', random.from(0.4, 1));
  }
  finish(ctx, 6, 0.5);
}

function moon(ctx) {
  const [x, y] = MOON;
  glow(ctx, x, y, 460, '#ffe8b0', 0.75);
  form(ctx, circle(x, y, 172), radial(ctx, x - 40, y - 50, 240, '#fffbe8', '#fbe6b0', '#d8a868', '#9a6a50'), () => {
    const random = dice(5);
    for (const [cx, cy, r] of [[290, 250, 46], [380, 220, 30], [400, 330, 52], [300, 370, 36], [240, 320, 22], [350, 290, 20], [430, 260, 18]]) {
      soft(ctx, ellipse(cx, cy, r, r * 0.85), '#b88858', 9, 0.5);
    }
    for (let i = 0; i < 46; i++) {
      const [cx, cy, r] = [x + random.from(-165, 165), y + random.from(-165, 165), random.from(2, 10)];
      fill(ctx, circle(cx, cy, r), 'rgba(150,100,70,.2)');
      stroke(ctx, circle(cx - 1, cy - 1, r), 'rgba(255,250,220,.25)', 1);
    }
  });
}

function mountains(ctx) {
  [
    [31, 620, 130, 90, '#4c8088', '#7aa49c'],
    [47, 730, 150, 70, '#2c5c6c', '#54868a'],
  ].forEach(([seed, base, tall, wide, dark, light]) => {
    const line = wave(seed);
    const height = (x) => base - line(x / wide, 5) * tall;
    form(ctx, ridge(height), down(ctx, base - tall, base + 200, dark, light), () => {
      // Śnieg i światło księżyca na stokach.
      for (let x = 0; x < WIDTH; x += 5) {
        const slope = height(x + 5) - height(x - 5);
        softLine(ctx, `M${x} ${height(x)}l${slope * 1.4} ${70 + slope * 3}`, slope < 0 ? '#0c2c40' : '#e8f4e8', 5, 2.5, slope < 0 ? 0.24 : 0.28);
      }
    });
    mist(ctx, seed, { y: base + 100, height: 90, color: '#b8d8c8', count: 26, alpha: 0.14 });
  });
}

function castle(ctx) {
  const rock = wave(61);
  // Skała.
  const cliff = (x) => {
    const middle = Math.abs(x - 235);
    return 742 + Math.max(0, middle - 150) ** 1.35 * 0.9 + rock(x / 26, 4) * 26 * Math.min(1, middle / 160);
  };
  form(ctx, ridge(cliff), down(ctx, 720, 1080, '#22384a', '#142636', '#081420'), () => {
    const random = dice(9);
    for (let i = 0; i < 190; i++) {
      const x = random.from(20, 520);
      const y = cliff(x) + random.from(0, 250);
      softLine(ctx, `M${x} ${y}l${random.from(-10, 14)} ${random.from(20, 80)}`, random.pick(['#4c7484', '#06101c', '#7a9c9c']), random.from(2, 6), 1.2, 0.35);
    }
  });
  const tower = (x, y, w, bottom, roof, tone = 0) => {
    const [dark, mid, light] = ['#101c30', '#2c4258', '#7c98a0'].map((color) => blend(color, '#4c7c88', tone));
    form(ctx, `M${x - w / 2} ${y}H${x + w / 2}V${bottom}H${x - w / 2}Z`, linear(ctx, x - w / 2, 0, x + w / 2, 0, dark, mid, [0.8, light], [1, '#d8d8b0']), () => {
      for (let row = y + 8; row < bottom; row += 9) {
        for (let bx = x - w / 2 + ((row / 9) % 2) * 5; bx < x + w / 2; bx += 11) fill(ctx, box(bx, row, 9, 7, 1), `rgba(0,8,20,${0.06 + ((bx * 7 + row * 3) % 5) * 0.03})`);
      }
    });
    // Ganek z blankami.
    const g = w / 2 + 6;
    form(ctx, `M${x - g} ${y - 14}H${x + g}V${y}L${x + w / 2} ${y + 14}H${x - w / 2}L${x - g} ${y}Z`, linear(ctx, x - g, 0, x + g, 0, dark, mid, light));
    for (let bx = x - g; bx < x + g - 3; bx += 10) fill(ctx, box(bx, y - 22, 6, 9), mid);
    if (!roof) return;
    form(ctx, `M${x - g + 3} ${y - 15}Q${x - w * 0.16} ${y - roof * 0.45} ${x} ${y - roof}Q${x + w * 0.16} ${y - roof * 0.45} ${x + g - 3} ${y - 15}Z`, linear(ctx, x - g, 0, x + g, 0, '#1a0c24', '#4a1c3c', '#a8485a'), () => {
      for (let row = y - 20; row > y - roof; row -= 8) stroke(ctx, `M${x - g} ${row}Q${x} ${row + 7} ${x + g} ${row}`, 'rgba(10,0,20,.4)', 1.4);
    });
    stroke(ctx, `M${x} ${y - roof}V${y - roof - 26}`, '#1a1428', 2);
    form(ctx, `M${x} ${y - roof - 26}q14 -8 28 2q-12 4 -28 12Z`, '#c83c4c');
  };
  tower(150, 590, 46, 800, 120, 0.3);
  tower(330, 560, 44, 800, 130, 0.3);
  tower(196, 500, 56, 800, 170, 0.12);
  tower(262, 420, 66, 800, 210, 0.1);
  tower(98, 660, 50, 800, 110);
  tower(384, 650, 54, 800, 120);
  // Mur z bramą.
  form(ctx, 'M112 690H372V800H112Z', linear(ctx, 112, 0, 372, 0, '#101c30', '#2c4258', '#688890'), () => {
    for (let row = 694; row < 800; row += 9) for (let bx = 112 + (row % 2) * 5; bx < 372; bx += 12) fill(ctx, box(bx, row, 10, 7, 1), `rgba(0,8,20,${0.06 + ((bx * 5 + row) % 5) * 0.03})`);
  });
  for (let bx = 112; bx < 370; bx += 14) fill(ctx, box(bx, 680, 9, 12), '#2c4258');
  form(ctx, 'M218 800V748A24 24 0 0 1 266 748V800Z', down(ctx, 724, 800, '#ff9a3c', '#ffd880'), () => stroke(ctx, 'M226 720V800M234 720V800M242 720V800M250 720V800M258 720V800M210 744H270M210 760H270M210 776H270', '#1a0c10', 2));
  glow(ctx, 242, 780, 90, '#ff9a40', 0.9);
  for (const [x, y] of [[196, 540], [196, 600], [262, 460], [262, 520], [262, 590], [252, 640], [150, 630], [330, 610], [98, 700], [384, 700], [150, 720], [330, 720], [274, 640]]) {
    fill(ctx, `M${x - 4} ${y + 14}V${y}A4 5 0 0 1 ${x + 4} ${y}V${y + 14}Z`, '#ffe090');
    glow(ctx, x, y + 6, 26, '#ffa040', 0.9);
  }
  // Droga do bramy i mgła u podnóża.
  stroke(ctx, 'M242 800C250 850 330 850 340 890C350 930 250 940 260 990C268 1030 360 1050 372 1100', '#6a7468', 13);
  softLine(ctx, 'M242 800C250 850 330 850 340 890C350 930 250 940 260 990C268 1030 360 1050 372 1100', '#e8d8a0', 5, 3, 0.5);
  mist(ctx, 88, { y: 960, height: 120, color: '#9ac0b8', count: 40, alpha: 0.13 });
}

function dragon(ctx) {
  using(ctx, {}, () => {
    ctx.translate(484, 300);
    ctx.scale(0.86, 0.86);
    const skin = linear(ctx, -150, -140, 160, 100, '#1c2c34', '#0c141e', '#04060c');
    const bones = (path) => stroke(ctx, path, 'rgba(210,140,90,.45)', 2);
    // Dalsze skrzydło.
    form(ctx, 'M-6 -6C-30 -70 -90 -128 -176 -138C-150 -112 -148 -90 -156 -62C-128 -70 -112 -56 -108 -30C-86 -42 -66 -30 -60 -4C-44 -16 -24 -10 -6 14Z', linear(ctx, -170, -130, 0, 10, '#5a2a30', '#241420', '#0a0a14'), () => bones('M-6 -6C-40 -70 -90 -110 -176 -138M-22 -30C-70 -70 -110 -80 -156 -62M-16 -18C-50 -40 -80 -46 -108 -30M-10 -6C-30 -18 -44 -16 -60 -4'));
    // Bliższe skrzydło.
    form(ctx, 'M14 -8C20 -90 60 -164 152 -196C140 -160 150 -138 172 -112C142 -112 128 -94 134 -64C108 -70 92 -52 92 -22C70 -34 48 -22 40 10Z', linear(ctx, 160, -190, 20, 10, '#7c3a34', '#341a24', '#0c0a14'), () => bones('M14 -8C40 -80 90 -150 152 -196M30 -40C70 -90 120 -110 172 -112M26 -26C60 -56 100 -70 134 -64M24 -14C46 -30 70 -34 92 -22'));
    // Tułów, szyja, głowa i ogon.
    fill(ctx, 'M-30 -22C-52 -34 -66 -26 -80 -4C-90 12 -104 14 -116 8L-138 14C-146 16 -148 22 -140 24L-116 26C-104 34 -88 30 -76 18C-66 8 -56 2 -44 10C-20 34 30 34 58 22C96 6 122 18 134 44C144 66 132 84 114 82C132 96 156 78 152 42C146 2 110 -18 66 -10C36 -4 4 -14 -30 -22Z', skin);
    fill(ctx, 'M-108 10L-92 -14L-100 8ZM-114 8L-106 -12L-106 10Z', '#0c141e');
    fill(ctx, 'M114 82L96 72L104 92L92 104L116 98Z', '#3a1c24');
    fill(ctx, 'M-6 20C-2 40 -14 48 -22 54L-10 54L-4 60L2 50C12 42 14 32 12 22ZM40 22C46 40 36 48 30 56L42 54L48 60L54 48C60 40 60 30 58 18Z', '#0a1018');
    stroke(ctx, 'M-76 -8C-60 -26 -48 -28 -30 -20C6 -12 36 -4 66 -10C104 -16 136 4 148 34', 'rgba(255,225,170,.75)', 2.2);
    fill(ctx, 'M-118 12L-108 12L-114 16Z', '#ffd040');
    glow(ctx, -113, 14, 14, '#ffb030');
    glow(ctx, -156, 24, 42, '#ff7020', 0.9);
    soft(ctx, 'M-142 18C-170 10 -200 26 -232 22C-206 34 -172 38 -142 24Z', '#ff8a30', 3, 0.95, 'lighter');
    soft(ctx, 'M-142 19C-164 16 -180 24 -200 24C-180 30 -160 30 -142 23Z', '#fff0a0', 2, 1, 'lighter');
  });
}

function forest(ctx) {
  const random = dice(33);
  const pine = (x, base, h, color, edge) => {
    fill(ctx, box(x - h * 0.02, base - h * 0.15, h * 0.04, h * 0.2), color);
    for (let i = 0; i < 9; i++) {
      const [y, w] = [base - h + (h * 0.9 * i) / 9, h * 0.035 + (h * 0.21 * i) / 9];
      const drop = h * 0.17;
      form(ctx, `M${x} ${y}Q${x + w * 0.35} ${y + drop * 0.7} ${x + w} ${y + drop}L${x + w * 0.5} ${y + drop * 0.86}L${x + w * 0.2} ${y + drop * 1.12}L${x - w * 0.25} ${y + drop * 0.9}L${x - w * 0.55} ${y + drop * 1.08}L${x - w} ${y + drop}Q${x - w * 0.35} ${y + drop * 0.7} ${x} ${y}Z`, linear(ctx, x - w, 0, x + w, 0, color, color, [1, edge]));
    }
  };
  for (const [base, h, color, edge, count] of [[1060, 130, '#1c4450', '#5c8c84', 34], [1130, 200, '#0f2c3a', '#3c6c6c', 22]]) {
    for (let i = 0; i < count; i++) {
      const x = (i / (count - 1)) * 700 - 30 + random.from(-14, 14);
      const open = Math.max(0, 1 - Math.abs(x - 370) / 110);
      pine(x, base + open * 50 + random.from(-10, 14), h * random.from(0.7, 1.15) * (1 - open * 0.5), color, edge);
    }
    mist(ctx, base, { y: base, height: 60, color: '#80b0a8', count: 26, alpha: 0.12, size: 70 });
  }
  const line = wave(71);
  form(ctx, ridge((x) => 1160 + line(x / 60) * 16 - Math.abs(x - 340) * 0.09), down(ctx, 1130, 1280, '#0c2028', '#03080e'));
  for (const [x, h] of [[-6, 420], [66, 300], [622, 460], [560, 300], [500, 200]]) pine(x, 1240, h, '#040c14', '#1c4048');
}

/** Podróżny na koniu patrzy na zamek. */
function rider(ctx) {
  glow(ctx, 352, 1110, 120, '#ffe0a0', 0.45);
  using(ctx, {}, () => {
    ctx.translate(340, 1158);
    ctx.scale(1.25, 1.25);
    const dark = '#04080e';
    fill(ctx, 'M-40 -44C-24 -52 14 -52 28 -46C40 -58 46 -76 52 -82L56 -90L60 -82C70 -76 78 -66 80 -60C78 -54 70 -54 64 -60C60 -48 50 -30 40 -26L38 -14L42 6H36L32 -14L26 -20C10 -16 -14 -16 -24 -20L-22 -8L-28 6H-34L-30 -8L-36 -22L-42 -6L-40 6H-46L-49 -8L-44 -28C-46 -34 -44 -40 -40 -44Z', dark);
    fill(ctx, 'M-42 -42C-60 -40 -60 -20 -56 -4C-52 -18 -50 -28 -40 -34Z', dark);
    form(ctx, 'M-6 -104C2 -112 14 -108 14 -98L12 -90C24 -80 22 -60 18 -46C22 -34 20 -28 16 -20H8L6 -40C-10 -34 -36 -26 -46 -20C-40 -44 -26 -80 -8 -90Z', linear(ctx, -40, 0, 24, 0, '#5a1828', '#2c0c1a', '#0c0810'));
    stroke(ctx, 'M12 -60L34 -140', '#0a0c12', 3);
    form(ctx, 'M33 -138C46 -146 58 -128 74 -136C70 -124 74 -116 68 -110C54 -106 42 -122 28 -116Z', '#a02c3c');
    softLine(ctx, 'M-6 -104C2 -112 14 -108 14 -98M52 -82C62 -76 72 -70 80 -60M-38 -46C-24 -52 -14 -50 -8 -48', '#ffe8b0', 1.6, 0.6, 0.8);
  });
}
