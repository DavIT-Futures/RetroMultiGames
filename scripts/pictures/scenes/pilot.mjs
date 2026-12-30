import { box, circle, dice, down, ellipse, fade, fill, finish, flip, form, glow, HEIGHT, linear, mist, neon, radial, shape, soft, softLine, stars, stroke, using, WIDTH } from '../brush.mjs';

const CYAN = '#3ce8ff';
const PINK = '#ff4aa8';
const AXIS = 320;
/** Lewa strona i jej odbicie. */
const SIDES = [shape, (path) => flip(path, AXIS)];

/** Pilotka ścigacza w kokpicie nad neonowym miastem. */
export function paint(ctx) {
  fill(ctx, box(0, 0, WIDTH, HEIGHT), down(ctx, 0, 1000, '#060824', '#16145a', '#4a1f8a', '#c03a98', '#ff8a7a'));
  stars(ctx, 31, 200, 500);
  glow(ctx, 320, 760, 480, '#ff5aa8', 0.7);
  city(ctx);
  canopy(ctx);
  body(ctx);
  hair(ctx);
  face(ctx);
  helmet(ctx);
  hologram(ctx);
  finish(ctx, 21, 0.5);
}

function city(ctx) {
  const random = dice(14);
  for (const [top, color, chance] of [[560, '#5c2a90', 0.3], [680, '#2c1660', 0.45]]) {
    for (let x = -10; x < WIDTH; ) {
      const w = random.from(28, 64);
      const y = top + random.from(-90, 90) + Math.abs(x - 320) * -0.35;
      form(ctx, box(x, y, w, 900), down(ctx, y, 1100, color, '#8a2c88'), () => {
        for (let wy = y + 8; wy < 1100; wy += 9) for (let wx = x + 5; wx < x + w - 5; wx += 7) if (random() < chance) fill(ctx, box(wx, wy, 3.6, 4.4), fade(random.pick([CYAN, '#ffd090', PINK, '#d0a0ff']), random.from(0.3, 0.9)));
      });
      if (random() < 0.4) glow(ctx, x + w / 2, y, 26, '#ff4060');
      x += w + random() * 10;
    }
    mist(ctx, top, { y: top + 160, height: 160, color: '#e050a8', count: 30, alpha: 0.12 });
  }
  // Ruch na niebie.
  for (let i = 0; i < 26; i++) {
    const [x, y] = [random() * WIDTH, 430 + random.from(-16, 16) + (i % 3) * 66];
    softLine(ctx, `M${x} ${y}h${random.from(16, 44)}`, i % 2 ? '#ffe0a0' : '#ff5070', 2.6, 1, 0.9, 'lighter');
  }
}

function canopy(ctx) {
  // Szyba kokpitu z refleksami i ramą.
  using(ctx, { globalCompositeOperation: 'lighter' }, () => {
    fill(ctx, 'M60 0L190 0L20 560L-20 560V240Z', 'rgba(140,200,255,.08)');
    fill(ctx, 'M230 0H262L60 700H36Z', 'rgba(140,200,255,.07)');
    fill(ctx, 'M560 0H640V300L520 700H480Z', 'rgba(255,150,220,.06)');
  });
  for (const side of SIDES) {
    form(ctx, side('M-20 -10H64C46 260 30 560 44 1290H-20Z'), linear(ctx, 0, 0, 640, 0, '#0c0e2c', '#2c2c68', '#0c0e2c'));
    stroke(ctx, side('M64 -10C46 260 30 560 44 1290'), '#5c60b0', 4);
    softLine(ctx, side('M58 -10C40 260 24 560 38 1290'), CYAN, 3, 2, 0.7, 'lighter');
  }
  form(ctx, 'M-10 -10H650V46C480 84 160 84 -10 46Z', down(ctx, 0, 80, '#0c0e2c', '#2c2c68'));
  softLine(ctx, 'M-10 46C160 84 480 84 650 46', CYAN, 3, 2, 0.7, 'lighter');
  // Fotel.
  form(ctx, 'M150 1280C120 1000 130 700 190 560C240 500 400 500 450 560C510 700 520 1000 490 1280Z', linear(ctx, 130, 0, 510, 0, '#1c1a44', '#0c0c28', '#0c0c28', '#3c1c4c'));
}

function body(ctx) {
  // Szyja i kombinezon z podświetlanymi szwami.
  form(ctx, 'M272 650C274 720 270 760 240 786H400C370 760 366 720 368 650Z', linear(ctx, 270, 0, 370, 0, '#c87a78', '#f0b098', '#a85470'), () => soft(ctx, 'M262 640H378V712C350 750 290 750 262 712Z', '#5c1c48', 9, 0.65));
  const suit = 'M320 776C280 776 250 764 236 748C222 776 150 796 96 830C40 866 14 960 0 1100V1290H640V1100C626 960 600 866 544 830C490 796 418 776 404 748C390 764 360 776 320 776Z';
  form(ctx, suit, linear(ctx, 0, 0, 640, 0, '#1c6a90', '#1c2658', '#20205a', '#30205c', '#a03078'), () => {
    soft(ctx, 'M60 1280C90 1120 120 1000 190 900L120 1280Z', '#070820', 18, 0.6);
    soft(ctx, 'M580 1280C550 1120 520 1000 450 900L520 1280Z', '#070820', 18, 0.6);
    soft(ctx, 'M230 960C270 940 370 940 410 960L380 1280H260Z', '#4a4c9c', 30, 0.45);
    for (const side of SIDES) {
      // Płyty na barkach i piersi.
      form(ctx, side('M96 830C130 806 190 792 220 780C216 830 190 880 150 906C100 912 60 900 36 916C48 880 66 850 96 830Z'), linear(ctx, 40, 780, 600, 920, '#6ad0f0', '#3a4488', '#2a2458', '#e060a8'), () => {
        softLine(ctx, side('M44 902C70 880 110 872 146 876C180 850 200 820 208 790'), '#ffffff', 5, 4, 0.45);
      });
      stroke(ctx, side('M96 830C130 806 190 792 220 780C216 830 190 880 150 906C100 912 60 900 36 916'), '#0a0a24', 3);
      form(ctx, side('M232 800C262 830 296 838 312 838V1010C270 1012 214 990 178 940C210 900 226 850 232 800Z'), linear(ctx, 170, 0, 470, 0, '#2c4a88', '#232660', '#2c2460', '#6c2c78'));
      stroke(ctx, side('M232 800C262 830 296 838 312 838V1010C270 1012 214 990 178 940C210 900 226 850 232 800Z'), '#0a0a24', 3);
      neon(ctx, side('M240 832C262 852 288 858 300 860'), CYAN, 2.4);
      stroke(ctx, side('M178 960C196 1040 200 1140 190 1280M250 1030C262 1100 264 1190 258 1280'), 'rgba(6,6,28,.7)', 4);
      stroke(ctx, side('M150 906C120 1000 104 1120 108 1280'), 'rgba(6,6,28,.8)', 6);
    }
    fill(ctx, box(311, 780, 18, 510), '#0a0a26');
    neon(ctx, 'M320 846V1280', PINK, 2.6);
  });
  // Pasy z klamrą.
  for (const side of SIDES) {
    stroke(ctx, side('M206 800C224 920 268 1010 308 1070'), '#0a0a1e', 32);
    stroke(ctx, side('M206 800C224 920 268 1010 308 1070'), '#3c3c66', 26);
    stroke(ctx, side('M206 800C224 920 268 1010 308 1070'), '#e8a83c', 3);
  }
  form(ctx, circle(320, 1080, 36), radial(ctx, 308, 1066, 52, '#f0f0ff', '#8a88b8', '#2c2a58'));
  form(ctx, circle(320, 1080, 20), radial(ctx, 320, 1080, 22, '#ffd0e8', PINK, '#7a1c5c'));
  glow(ctx, 320, 1080, 70, PINK, 0.7);
  // Kołnierz.
  form(ctx, 'M226 742C250 790 390 790 414 742C424 760 424 790 412 806C370 836 270 836 228 806C216 790 216 760 226 742Z', linear(ctx, 220, 0, 420, 0, '#70c8e8', '#34386c', '#241c48', '#e068a8'));
  softLine(ctx, 'M224 776C260 812 380 812 416 776', '#ffffff', 3, 2, 0.6);
}

function hair(ctx) {
  // Krótkie włosy wystające spod hełmu.
  for (const [side, dark, light] of [[(p) => new Path2D(p), '#0c6a90', '#5cf0ff'], [(p) => flip(p, AXIS), '#8a1c70', '#ff8ad0']]) {
    form(ctx, side('M226 470C196 540 192 640 214 726C222 716 226 708 230 698C234 716 244 728 254 734C250 690 246 640 254 560Z'), linear(ctx, 192, 0, 448, 0, '#5cf0ff', '#1c5c98', '#7a2c88', '#ff8ad0'), () => {
      for (let i = 0; i < 9; i++) stroke(ctx, side(`M${222 + i * 5} 480C${198 + i * 6} 560 ${200 + i * 5} 650 ${212 + i * 5} 730`), i % 2 ? fade(dark, 0.7) : fade(light, 0.7), 2.4);
    });
  }
}

function face(ctx) {
  form(ctx, 'M228 520C222 580 234 640 262 676C284 704 304 718 320 718C336 718 356 704 378 676C406 640 418 580 412 520C408 460 232 460 228 520Z', linear(ctx, 226, 0, 414, 0, '#d08c98', '#f8c4a8', '#ffd4b4', '#f4b0a0', '#d07090'), () => {
    // Cień hełmu, boki twarzy i kolorowe światło miasta.
    soft(ctx, 'M210 440H430V520C390 500 250 500 210 520Z', '#7a3058', 11, 0.65);
    soft(ctx, 'M214 520C220 620 250 690 320 730H200Z', '#8a3c78', 14, 0.5);
    soft(ctx, 'M426 520C420 620 390 690 320 730H440Z', '#a83068', 14, 0.5);
    soft(ctx, ellipse(262, 622, 24, 15, -0.3), '#ff7a80', 9, 0.4);
    soft(ctx, ellipse(378, 622, 24, 15, 0.3), '#ff6a8a', 9, 0.4);
    softLine(ctx, 'M229 540C230 600 242 644 266 676', CYAN, 7, 4, 0.75);
    softLine(ctx, 'M411 540C410 600 398 644 374 676', PINK, 7, 4, 0.75);
    // Nos.
    soft(ctx, 'M306 600C300 626 300 640 308 646H320V590Z', '#c06870', 5, 0.35);
    soft(ctx, ellipse(321, 612, 5, 26), '#fff0dc', 4, 0.7);
    soft(ctx, ellipse(321, 637, 7, 5), '#ffffff', 3, 0.7);
    stroke(ctx, 'M307 645C311 650 315 646 320 649C325 646 329 650 333 645', 'rgba(150,60,80,.75)', 2.2);
    // Usta.
    soft(ctx, ellipse(320, 690, 17, 4), '#a84c68', 4, 0.5);
    fill(ctx, 'M291 669C302 663 312 659 320 663C328 659 338 663 350 668C338 671 304 672 291 669Z', '#b82c58');
    fill(ctx, 'M291 669C306 672 336 672 350 668C342 682 332 686 320 686C308 686 298 681 291 669Z', '#e0486c');
    stroke(ctx, 'M290 668C306 673 336 673 352 666', '#701838', 2);
    soft(ctx, ellipse(318, 678, 11, 2.6), '#ffd0d8', 1.6, 0.8);
  });
  for (const side of SIDES) {
    // Oko patrzy lekko w bok, na hologram.
    const eye = side('M244 578C254 560 282 556 300 582C286 594 258 594 244 578Z');
    soft(ctx, side('M238 572C250 546 288 544 304 576C288 560 256 560 238 572Z'), '#8a2c78', 4, 0.75);
    form(ctx, eye, '#fdf6ff', () => {
      for (const at of [276, 372]) {
        fill(ctx, circle(at, 576, 13.5), radial(ctx, at, 580, 14, '#a0fff0', '#2cb8d0', '#0c3c78'));
        fill(ctx, circle(at, 576, 5.8), '#050820');
        fill(ctx, circle(at + 4.5, 570, 3.6), '#ffffff');
        fill(ctx, circle(at - 5, 582, 1.8), 'rgba(255,255,255,.8)');
      }
      soft(ctx, side('M240 552H306V568C284 556 260 556 240 572Z'), '#3a1c58', 3, 0.7);
    });
    stroke(ctx, side('M242 579C253 559 282 555 301 583'), '#1c0c30', 4.6);
    stroke(ctx, side('M247 571L236 565M253 564L244 555M261 559L255 550'), '#1c0c30', 2.6);
    stroke(ctx, side('M250 588C262 595 284 595 296 586'), 'rgba(120,50,90,.7)', 1.6);
    // Brew.
    fill(ctx, side('M236 546C250 530 278 528 304 542C280 536 256 538 236 546Z'), '#4a2454');
  }
  neon(ctx, 'M392 612L402 640M384 622L390 646', PINK, 1.8);
}

function helmet(ctx) {
  const shell = 'M194 566C172 410 226 326 320 326C414 326 468 410 446 566L412 566C416 520 408 494 380 486C346 478 294 478 260 486C232 494 224 520 228 566Z';
  form(ctx, shell, linear(ctx, 196, 0, 444, 0, '#58d8f8', '#e8ecff', '#b8b8e4', '#6860a8', '#f070b8'), () => {
    soft(ctx, 'M190 560C200 480 230 440 320 440C410 440 440 480 450 560V620H190Z', '#2c1c5c', 14, 0.55);
    fill(ctx, 'M298 310H342L334 490H306Z', '#ff5a3c');
    fill(ctx, 'M287 310H293L300 490H295ZM347 310H353L345 490H340Z', '#1c1a48');
    soft(ctx, ellipse(268, 356, 20, 34, 0.5), '#ffffff', 8, 0.9);
  });
  stroke(ctx, 'M228 566C224 520 232 494 260 486C294 478 346 478 380 486C408 494 416 520 412 566', '#181640', 7);
  // Podniesiony wizjer.
  form(ctx, 'M218 446C222 390 262 372 320 372C378 372 418 390 422 446C400 428 366 420 320 420C274 420 240 428 218 446Z', linear(ctx, 218, 380, 422, 440, '#2cf0ff', '#2c4cc8', '#8a2cc0', '#ff5ab0', '#ffc070'), () => {
    fill(ctx, 'M250 370H284L262 450H226Z', 'rgba(255,255,255,.55)');
    fill(ctx, 'M294 370H304L286 450H274Z', 'rgba(255,255,255,.4)');
    softLine(ctx, 'M224 440C250 424 390 424 416 440', '#ffffff', 2, 1.5, 0.7);
  });
  stroke(ctx, 'M218 446C222 390 262 372 320 372C378 372 418 390 422 446C400 428 366 420 320 420C274 420 240 428 218 446Z', '#14123a', 4);
  // Słuchawki z mikrofonem.
  for (const [x, color] of [[200, CYAN], [440, PINK]]) {
    form(ctx, ellipse(x, 574, 25, 42), linear(ctx, x - 25, 540, x + 25, 610, '#d8dcff', '#6864a4', '#241c50'));
    form(ctx, ellipse(x, 574, 14, 27), '#14123a');
    neon(ctx, ellipse(x, 574, 14, 27), color, 2.8);
  }
  stroke(ctx, 'M212 612C222 670 250 696 282 700', '#14123a', 6);
  stroke(ctx, 'M212 612C222 670 250 696 282 700', '#8a88c0', 2.4);
  form(ctx, ellipse(286, 701, 11, 6, 0.1), '#1c1a44');
}

function hologram(ctx) {
  // Świecący pulpit na dole kadru.
  form(ctx, 'M-10 1180C140 1130 500 1130 650 1180V1290H-10Z', down(ctx, 1140, 1280, '#2c2c68', '#0a0a24'));
  softLine(ctx, 'M-10 1180C140 1130 500 1130 650 1180', CYAN, 3, 2, 0.9, 'lighter');
  using(ctx, { globalCompositeOperation: 'lighter' }, () => {
    fill(ctx, 'M470 1160L430 980H610L560 1160Z', down(ctx, 980, 1160, 'rgba(60,230,255,.05)', 'rgba(60,230,255,.25)'));
    fill(ctx, 'M90 1160L40 1010H200L170 1160Z', down(ctx, 1010, 1160, 'rgba(255,80,170,.05)', 'rgba(255,80,170,.25)'));
  });
  neon(ctx, ellipse(520, 1020, 76, 24), CYAN, 1.8);
  neon(ctx, ellipse(520, 1020, 48, 15), CYAN, 1.4);
  neon(ctx, 'M520 1020L584 1008M492 1012l8 -8l8 8l-8 8Z', '#a0fff0', 1.8);
  neon(ctx, 'M52 1064L76 1040L96 1056L120 1024L144 1046L186 1018', PINK, 2.2);
  neon(ctx, 'M56 1086H180M56 1100H140', PINK, 1.4);
  const random = dice(5);
  for (let i = 0; i < 40; i++) {
    const x = 60 + (i % 20) * 27;
    const y = 1204 + Math.floor(i / 20) * 34 - Math.sin(((x - 60) / 520) * Math.PI) * 24;
    const color = random.pick([CYAN, PINK, '#ffc050', '#80ffa0', '#6a68b0']);
    fill(ctx, box(x, y, 17, 13, 3), color);
    glow(ctx, x + 8, y + 6, 20, color, 0.5);
  }
}
