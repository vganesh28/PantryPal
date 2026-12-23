/* The groceries
   Every can, jar, box and bag is built here, from code. There are no model files to download:
   shapes are turned like pottery, labels are painted onto one shared picture, and what's inside
   the jars is a real pile of little pasta tubes, beans and oats, photographed once at the start. */

(function () {
  "use strict";

  const Pantry = window.Pantry;
  const T = window.THREE;
  if (!Pantry || !Pantry.Stage) return;

  const TAU = Math.PI * 2;
  const INK = "#23272c";
  const GREEN = "#37ca90";
  const PINE = "#0f4a37";
  const MINT = "#aae2c7";
  const CREAM = "#fbf3e2";
  const WHITE = "#ffffff";
  const AMBER = "#f49e0b";
  const ORANGE = "#e1662b";
  const BRICK = "#a8401c";

  function random(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------------------------------------------------------------------- */
  /* Label paint box                                                        */

  const dot = (g, x, y, r, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  };
  const oval = (g, x, y, rx, ry, turn, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, rx, ry, turn, 0, TAU);
    g.fill();
  };
  const fill = (g, w, h, color, y = 0, tall = h) => {
    g.fillStyle = color;
    g.fillRect(0, y, w, tall);
  };

  /* The PantryPal logo, as lines and shapes */
  Pantry.logo = {
    mark: ["M390 27H381C343 27 319 57 319 95V413C336 398 356 390 390 390Z", "M1010 27H1019C1057 27 1081 57 1081 95V413C1064 398 1044 390 1010 390Z", "M319 474C319 436 345 413 383 413H1017C1055 413 1081 436 1081 474V514A14 14 0 0 1 1067 528H333A14 14 0 0 1 319 514Z", "M449 126H588A15 15 0 0 1 588 166H449A15 15 0 0 1 449 126Z", "M428 211A26 26 0 0 1 454 185H582A26 26 0 0 1 608 211V384A6 6 0 0 1 602 390H434A6 6 0 0 1 428 384Z", "M645 234A9 9 0 0 1 654 225H790A9 9 0 0 1 799 234V390H645Z", "M876 67H932A10 10 0 0 1 942 77V94C942 101 936 100 936 106L938 158C942 172 973 186 973 224V390H835V224C835 186 866 172 870 158L872 106C872 100 866 101 866 94V77A10 10 0 0 1 876 67Z"],
    word: "M47.5 822.5V645.5A18 18 0 0 1 65.5 627.5H123.5A60 60 0 0 1 123.5 747.5H47.5 M361 758A63.5 63.5 0 1 0 297.5 822.5C330 822.5 361 798 361 758V822.5 M426 822.5V693.5M426 752A56.5 58.5 0 0 1 539 752V822.5 M604 649.5V768C604 803 617 822.5 648 822.5M604 692H646 M710 822.5V693.5M710 752C710 716 736 693.5 768 693.5 M824 693.5L881 833M937 693.5L872 853C861 880 850 895 826 895 M996.5 822.5V645.5A18 18 0 0 1 1014.5 627.5H1064.5A60 60 0 0 1 1064.5 747.5H996.5 M1299 758A63.5 63.5 0 1 0 1235.5 822.5C1268 822.5 1299 798 1299 758V822.5 M1361 620.5V822.5",
    strokes: [1, 1, 2, 2, 2, 2, 1, 1, 1] // how many lines make each letter: P a n t r y P a l
  };

  /* Big, tight Poppins that always fits */
  function word(g, text, x, y, room, size, color, weight = 700) {
    const lines = text.split("\n");
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = color;
    g.font = `${weight} ${size}px Poppins, sans-serif`;
    g.letterSpacing = -size * 0.035 + "px";
    const wide = Math.max(...lines.map((t) => g.measureText(t).width));
    const s = Math.min(size, (size * room) / wide);
    g.font = `${weight} ${s}px Poppins, sans-serif`;
    g.letterSpacing = -s * 0.035 + "px";
    lines.forEach((t, i) => g.fillText(t, x, y + (i - (lines.length - 1) / 2) * s * 0.98));
    g.letterSpacing = "0px";
    return s;
  }

  const jarLabel = (text, bg = CREAM, fg = INK) => ({
    w: 384, h: 192,
    paint(g, w, h) {
      fill(g, w, h, bg);
      word(g, text, w / 2, h * 0.53, w * 0.72, h * (text.includes("\n") ? 0.36 : 0.46), fg);
    }
  });
  const spice = (text, bg) => ({
    w: 256, h: 256,
    paint(g, w, h) {
      fill(g, w, h, bg);
      fill(g, w, h, CREAM, h * 0.26, h * 0.48);
      word(g, text, w / 2, h * 0.51, w * 0.66, h * 0.26, INK);
    }
  });

  const LABELS = {
    chickpeas: { w: 512, h: 384, paint(g, w, h) {
      fill(g, w, h, AMBER);
      const r = w * 0.052;
      for (let row = 0; row < 4; row++) for (let i = -1; i < 11; i++) dot(g, (i + (row % 2) / 2) * r * 2.15, h * 0.56 + row * r * 1.9, r, CREAM);
      word(g, "Chickpeas", w / 2, h * 0.27, w * 0.66, h * 0.27, INK);
    } },
    tomatoes: { w: 512, h: 384, paint(g, w, h) {
      fill(g, w, h, ORANGE);
      dot(g, w / 2, h * 1.02, h * 0.56, CREAM);
      dot(g, w / 2, h * 1.05, h * 0.42, BRICK);
      oval(g, w / 2 - h * 0.1, h * 0.66, h * 0.12, h * 0.035, 0.5, PINE);
      oval(g, w / 2 + h * 0.1, h * 0.66, h * 0.12, h * 0.035, -0.5, PINE);
      word(g, "Tomatoes", w / 2, h * 0.24, w * 0.66, h * 0.26, CREAM);
    } },
    corn: { w: 512, h: 384, paint(g, w, h) {
      fill(g, w, h, GREEN);
      const s = w / 13;
      for (let y = 0; y < 5; y++) for (let x = 0; x < 13; x++) { g.fillStyle = (x + y) % 4 ? AMBER : "#ffc247"; g.beginPath(); g.roundRect(x * s + 2, h * 0.5 + y * s, s - 4, s - 4, s * 0.34); g.fill(); }
      word(g, "Corn", w / 2, h * 0.25, w * 0.56, h * 0.34, INK);
    } },
    beans: { w: 512, h: 384, paint(g, w, h) {
      fill(g, w, h, INK);
      const r = random(4);
      for (let i = 0; i < 40; i++) oval(g, r() * w, h * (0.54 + r() * 0.46), w * 0.05, w * 0.03, r() * 3, i % 3 ? CREAM : MINT);
      word(g, "Beans", w / 2, h * 0.26, w * 0.6, h * 0.33, CREAM);
    } },
    soup: { w: 512, h: 384, paint(g, w, h) {
      fill(g, w, h, CREAM);
      fill(g, w, h, PINE, 0, h * 0.52);
      dot(g, w / 2, h * 0.76, h * 0.17, AMBER);
      word(g, "Soup", w / 2, h * 0.27, w * 0.56, h * 0.36, CREAM);
    } },
    tuna: { w: 512, h: 160, paint(g, w, h) {
      fill(g, w, h, MINT);
      word(g, "Tuna", w * 0.38, h * 0.54, w * 0.5, h * 0.62, INK);
      oval(g, w * 0.74, h * 0.52, w * 0.095, h * 0.21, 0, INK);
      g.beginPath(); g.moveTo(w * 0.81, h * 0.52); g.lineTo(w * 0.885, h * 0.3); g.lineTo(w * 0.885, h * 0.74); g.fill();
      dot(g, w * 0.69, h * 0.47, h * 0.035, MINT);
    } },
    loops: { w: 512, h: 768, paint(g, w, h) {
      fill(g, w, h, GREEN);
      const r = random(12);
      const spots = [[.2, .47], [.52, .42], [.82, .5], [.34, .62], [.67, .63], [.16, .77], [.5, .8], [.84, .78], [.3, .93], [.68, .95], [.04, .6], [.98, .64]];
      spots.forEach(([x, y], i) => { g.lineWidth = w * 0.062; g.strokeStyle = [CREAM, AMBER, ORANGE][i % 3]; g.beginPath(); g.ellipse(x * w, y * h, w * 0.095, w * (0.07 + r() * 0.025), r() * 3, 0, TAU); g.stroke(); });
      word(g, "Loops", w / 2, h * 0.19, w * 0.86, h * 0.21, INK, 800);
    } },
    pancake: { w: 448, h: 640, paint(g, w, h) {
      fill(g, w, h, AMBER);
      for (let i = 0; i < 6; i++) { oval(g, w / 2, h * (0.93 - i * 0.068), w * 0.39, h * 0.066, 0, BRICK); oval(g, w / 2, h * (0.915 - i * 0.068), w * 0.39, h * 0.06, 0, i === 5 ? "#ffd98a" : CREAM); }
      g.fillStyle = CREAM; g.beginPath(); g.roundRect(w * 0.43, h * 0.545, w * 0.14, h * 0.04, 6); g.fill();
      word(g, "Pancake\nmix", w / 2, h * 0.22, w * 0.86, h * 0.17, INK, 800);
    } },
    crackers: { w: 384, h: 704, paint(g, w, h) {
      fill(g, w, h, INK);
      const s = w / 3;
      for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
        g.fillStyle = (x + y) % 2 ? ORANGE : AMBER;
        g.beginPath(); g.roundRect(x * s + 6, h * 0.42 + y * s, s - 12, s - 12, 14); g.fill();
        for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) dot(g, x * s + s * (0.25 + a * 0.25), h * 0.42 + y * s + s * (0.22 + b * 0.25), s * 0.032, INK);
      }
      word(g, "Crackers", w / 2, h * 0.22, w * 0.86, h * 0.2, CREAM);
    } },
    spaghetti: { w: 256, h: 768, paint(g, w, h) {
      fill(g, w, h, PINE);
      g.save(); g.beginPath(); g.roundRect(w * 0.18, h * 0.4, w * 0.64, h * 0.54, w * 0.32); g.clip();
      for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? AMBER : "#ffd071"; g.fillRect(w * 0.18 + (i * w * 0.64) / 24, h * 0.4, w * 0.03, h * 0.54); }
      g.restore();
      word(g, "Spaghetti", w / 2, h * 0.2, w * 0.88, h * 0.2, CREAM);
    } },
    tea: { w: 512, h: 320, paint(g, w, h) {
      fill(g, w, h, MINT);
      oval(g, w * 0.76, h * 0.5, w * 0.17, h * 0.2, -0.7, PINE);
      g.strokeStyle = MINT; g.lineWidth = 7; g.beginPath(); g.moveTo(w * 0.64, h * 0.74); g.lineTo(w * 0.87, h * 0.27); g.stroke();
      word(g, "Tea", w * 0.32, h * 0.54, w * 0.46, h * 0.56, INK);
    } },
    flour: { w: 512, h: 704, paint(g, w, h) {
      fill(g, w, h, CREAM);
      fill(g, w, h, GREEN, h * 0.3, h * 0.34);
      for (let i = -3; i <= 3; i++) oval(g, w / 2 + i * 26, h * 0.8 + Math.abs(i) * 9, 12, 34, i * 0.22, AMBER);
      word(g, "Flour", w / 2, h * 0.475, w * 0.84, h * 0.24, INK, 800);
    } },
    sugar: { w: 448, h: 576, paint(g, w, h) {
      fill(g, w, h, WHITE);
      dot(g, w / 2, h * 0.86, w * 0.36, ORANGE);
      word(g, "Sugar", w / 2, h * 0.36, w * 0.84, h * 0.24, ORANGE, 800);
    } },
    coffee: { w: 448, h: 704, paint(g, w, h) {
      fill(g, w, h, INK);
      dot(g, w / 2, h * 0.68, w * 0.3, ORANGE);
      oval(g, w / 2, h * 0.68, w * 0.13, w * 0.19, 0.5, INK);
      g.strokeStyle = ORANGE; g.lineWidth = 9; g.beginPath(); g.moveTo(w * 0.585, h * 0.585); g.quadraticCurveTo(w * 0.44, h * 0.68, w * 0.42, h * 0.775); g.stroke();
      word(g, "Coffee", w / 2, h * 0.31, w * 0.82, h * 0.2, CREAM);
    } },
    rice: { w: 512, h: 640, paint(g, w, h) {
      fill(g, w, h, WHITE);
      const r = random(8);
      for (let i = 0; i < 70; i++) oval(g, r() * w, h * (0.6 + r() * 0.42), 15, 5.5, r() * 3.1, i % 4 ? "#e9dcc0" : GREEN);
      fill(g, w, h, INK, h * 0.18, h * 0.34);
      word(g, "Rice", w / 2, h * 0.36, w * 0.84, h * 0.31, WHITE, 800);
    } },
    chips: { w: 512, h: 640, paint(g, w, h) {
      fill(g, w, h, ORANGE);
      g.fillStyle = AMBER;
      for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(i * w / 7 - w / 14, h); g.lineTo(i * w / 7, h * 0.62); g.lineTo(i * w / 7 + w / 14, h); g.fill(); }
      word(g, "Chips", w / 2, h * 0.4, w * 0.76, h * 0.24, CREAM, 800);
    } },
    cookies: { w: 768, h: 192, paint(g, w, h) {
      fill(g, w, h, INK);
      for (let i = 0; i < 16; i++) { dot(g, (i + 0.5) * w / 16, h * 0.16, h * 0.07, AMBER); dot(g, (i + 0.5) * w / 16, h * 0.86, h * 0.07, AMBER); }
      word(g, "Butter cookies", w / 2, h * 0.52, w * 0.62, h * 0.38, CREAM);
    } },
    fruitcake: { w: 640, h: 256, paint(g, w, h) {
      fill(g, w, h, BRICK);
      const r = random(3);
      for (let i = 0; i < 40; i++) dot(g, r() * w, h * (0.76 + r() * 0.24), h * 0.045, [AMBER, GREEN, CREAM][i % 3]);
      word(g, "Fruitcake", w / 2, h * 0.4, w * 0.72, h * 0.42, CREAM);
    } },
    syrup: { w: 320, h: 320, paint(g, w, h) { fill(g, w, h, AMBER); dot(g, w / 2, h * 1.02, h * 0.4, BRICK); word(g, "Syrup", w / 2, h * 0.36, w * 0.68, h * 0.34, INK); } },
    oil: { w: 320, h: 352, paint(g, w, h) { fill(g, w, h, CREAM); oval(g, w * 0.5, h * 0.75, w * 0.13, h * 0.09, 0.5, "#6d8a3a"); word(g, "Olive\noil", w / 2, h * 0.34, w * 0.66, h * 0.26, INK); } },
    soy: { w: 256, h: 256, paint(g, w, h) { fill(g, w, h, ORANGE); word(g, "Soy", w / 2, h * 0.53, w * 0.66, h * 0.42, CREAM); } },
    hot: { w: 256, h: 256, paint(g, w, h) { fill(g, w, h, CREAM); g.fillStyle = ORANGE; g.beginPath(); g.moveTo(w * 0.5, h * 0.5); g.quadraticCurveTo(w * 0.72, h * 0.78, w * 0.5, h * 0.94); g.quadraticCurveTo(w * 0.28, h * 0.78, w * 0.5, h * 0.5); g.fill(); word(g, "Hot!", w / 2, h * 0.28, w * 0.68, h * 0.34, INK); } },
    cinnamon: spice("Cinnamon", BRICK), paprika: spice("Paprika", ORANGE), cumin: spice("Cumin", AMBER), thyme: spice("Thyme", GREEN),
    jarPasta: jarLabel("Pasta"), jarOats: jarLabel("Oats"), jarBeans: jarLabel("Beans"), jarRice: jarLabel("Rice"), jarPeas: jarLabel("Peas"),
    jarLentils: jarLabel("Lentils"), jarTomato: jarLabel("Tomato"), jarHoney: jarLabel("Honey"), jarPeanut: jarLabel("Peanut\nbutter", GREEN),
    jarJam: jarLabel("Jam"), jarPickles: jarLabel("Pickles"),
    sauce: { w: 512, h: 256, paint(g, w, h) {
      fill(g, w, h, "#a92a0e");
      const r = random(77);
      for (let i = 0; i < 500; i++) { const d = r(); const s = 4 + r() * 18; const k = d < 0.93 ? 1 : 0.24; oval(g, r() * w, r() * h, s * k, s * (0.4 + r() * 0.5) * k, r() * 3, d < 0.5 ? `rgba(118,18,6,${0.1 + r() * 0.18})` : d < 0.93 ? `rgba(214,72,26,${0.08 + r() * 0.16})` : `rgba(58,92,34,${0.35 + r() * 0.4})`); }
    } },
    /* The front of the PantryPal box */
    pack: { w: 720, h: 480, paint(g, w, h) {
      g.scale(w / 960, h / 640);
      w = 960;
      h = 640;
      fill(g, w, h, INK);
      g.fillStyle = GREEN;
      [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]].forEach(([x, y, a, b]) => {
        [[0, 44], [78, 126]].forEach(([p, q]) => { g.beginPath(); g.moveTo(x + a * p, y); g.lineTo(x + a * q, y); g.lineTo(x, y + b * q); g.lineTo(x, y + b * p); g.fill(); });
      });
      g.save(); g.translate(w / 2 - 98, 20); g.scale(0.28, 0.28); g.translate(-350, -20); g.fillStyle = WHITE;
      Pantry.logo.mark.forEach((d) => g.fill(new Path2D(d)));
      g.restore();
      g.save(); g.translate(w / 2, 214); g.scale(0.265, 0.265); g.translate(-704, -740); g.strokeStyle = WHITE; g.lineWidth = 47; g.lineCap = g.lineJoin = "round"; g.stroke(new Path2D(Pantry.logo.word)); g.restore();
      g.fillStyle = "#0f1215"; g.beginPath(); g.roundRect(120, 284, w - 240, 296, 8); g.fill();
      g.fillStyle = "#f6f3ec"; g.fillRect(136, 300, w - 272, 264);
      const jars = [[ORANGE, 40, 46], [GREEN, 40, 60], ["#eee5cf", 62, 76, GREEN], [ORANGE, 56, 88], [AMBER, 52, 60, INK], [GREEN, 62, 82, INK], ["#eee5cf", 50, 64], [ORANGE, 62, 48]];
      [[422, 0], [552, 1]].forEach(([y, flip]) => {
        g.fillStyle = GREEN; g.fillRect(136, y, w - 272, 11);
        let x = 168;
        (flip ? [...jars].reverse() : jars).forEach(([color, jw, jh, lid]) => { g.fillStyle = color; g.beginPath(); g.roundRect(x, y - jh, jw, jh, 7); g.fill(); if (lid) { g.fillStyle = lid; g.beginPath(); g.roundRect(x + 5, y - jh - 9, jw - 10, 7, 3); g.fill(); } x += jw + 25; });
      });
      word(g, 'Smart liner for the shelf you have, 24" by 14"', w / 2, h - 32, w * 0.6, 25, WHITE, 700);
    } },
    blank: { w: 48, h: 48, paint(g, w, h) { fill(g, w, h, CREAM); } }, // for labels with real text on top
    battery: { w: 384, h: 128, paint(g, w, h) { fill(g, w, h, GREEN); word(g, "Battery", w / 2, h * 0.54, w * 0.8, h * 0.6, INK); } },
    wood: { w: 1024, h: 256, paint(g, w, h) {
      fill(g, w, h, "#cfa878");
      const r = random(3);
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "160,112,64" : "236,206,164"},${0.05 + r() * 0.12})`; g.fillRect(0, r() * h, w, 4 + r() * 22); }
      for (let i = 0; i < 130; i++) {
        const y0 = r() * h, amp = 1 + r() * 4, f = 1 + Math.floor(r() * 3), ph = r() * TAU;
        g.strokeStyle = r() < 0.75 ? `rgba(120,78,38,${0.05 + r() * 0.14})` : `rgba(255,232,196,${0.05 + r() * 0.12})`;
        g.lineWidth = 0.6 + r() * 1.5; g.beginPath();
        for (let x = 0; x <= w; x += 16) g.lineTo(x, y0 + Math.sin((x / w) * TAU * f + ph) * amp);
        g.stroke();
      }
    } }
  };

  for (let n = 1; n <= 8; n++) LABELS["door" + n] = { w: 200, h: 250, paint(g, w, h) { fill(g, w, h, GREEN); word(g, String(n), w / 2, h * 0.54, w * 0.9, h * 0.86, PINE, 800); } };

  /* ---------------------------------------------------------------------- */
  /* The label sheet: one picture that every label shares, so drawing the   */
  /* whole pantry takes very few steps                                       */

  const SHEET_W = 2560;
  const SHEET_H = 3584;
  const spots = {};
  let sheet, sheetTexture, sheetMaterial, fillTexture, fillMaterial;

  async function paintSheet(scale) {
    const canvas = document.createElement("canvas");
    canvas.width = SHEET_W * scale;
    canvas.height = SHEET_H * scale;
    const g = canvas.getContext("2d");
    g.scale(scale, scale);
    g.fillStyle = "#fff";
    g.fillRect(0, 0, 32, 32); // plain parts take their color from here
    spots.plain = { x: 12, y: 12, w: 8, h: 8 };
    const pad = 8;
    let x = 40, y = 0, row = 0;
    const names = Object.keys(LABELS).sort((a, b) => LABELS[b].h - LABELS[a].h);
    for (const name of names) {
      const L = LABELS[name];
      if (x + L.w + pad * 2 > SHEET_W) { x = 0; y += row; row = 0; }
      g.save();
      g.beginPath();
      g.rect(x, y, L.w + pad * 2, L.h + pad * 2);
      g.clip();
      g.translate(x + pad, y + pad);
      /* Bleed the edges outward so nothing white shows at a distance */
      g.save(); g.translate(-pad, -pad); g.scale((L.w + pad * 2) / L.w, (L.h + pad * 2) / L.h); L.paint(g, L.w, L.h); g.restore();
      g.beginPath(); g.rect(0, 0, L.w, L.h); g.clip();
      L.paint(g, L.w, L.h);
      g.restore();
      spots[name] = { x: x + pad, y: y + pad, w: L.w, h: L.h };
      x += L.w + pad * 2;
      row = Math.max(row, L.h + pad * 2);
      await Pantry.pause();
    }
    if (y + row > SHEET_H) console.warn("The label sheet is full", y + row);
    Pantry.sheetScale = scale;
    sheet = canvas;
    sheetTexture = new T.CanvasTexture(canvas);
    sheetTexture.colorSpace = T.SRGBColorSpace;
    sheetTexture.anisotropy = 8;
    sheetTexture.generateMipmaps = true;
    sheetTexture.minFilter = T.LinearMipmapLinearFilter;
  }

  const spotUV = (spot, u, v) => [(spot.x + u * spot.w) / SHEET_W, 1 - (spot.y + (1 - v) * spot.h) / SHEET_H];

  /* ---------------------------------------------------------------------- */
  /* Building with parts: many shapes and colors, joined into one object     */

  class Parts {
    constructor() { this.list = []; }
    add(geometry, look = {}, move) {
      this.list.push({ geometry, look, move });
      return this;
    }
    build() {
      let points = 0, corners = 0;
      for (const { geometry: g } of this.list) {
        points += g.attributes.position.count;
        corners += g.index ? g.index.count : g.attributes.position.count;
      }
      const position = new Float32Array(points * 3), normal = new Float32Array(points * 3), color = new Float32Array(points * 3), uv = new Float32Array(points * 2), feel = new Float32Array(points * 3);
      const index = points > 65535 ? new Uint32Array(corners) : new Uint16Array(corners);
      const c = new T.Color(), turn = new T.Matrix3();
      let at = 0, ix = 0;
      for (const { geometry, look, move } of this.list) {
        const P = geometry.attributes.position.array, N = geometry.attributes.normal.array, U = geometry.attributes.uv && geometry.attributes.uv.array;
        const count = geometry.attributes.position.count, m = move && move.elements, k = move && turn.getNormalMatrix(move).elements;
        const spot = spots[look.label] || spots.plain, [u0, v0] = spotUV(spot, 0, 0), [u1, v1] = spotUV(spot, 1, 1);
        const rough = look.rough == null ? 0.6 : look.rough, metal = look.metal || 0, glow = look.glow || 0;
        c.set(look.color == null ? 0xffffff : look.color);
        for (let i = 0; i < count; i++) {
          const a = i * 3, b = (at + i) * 3, d = (at + i) * 2;
          const x = P[a], y = P[a + 1], z = P[a + 2], nx = N[a], ny = N[a + 1], nz = N[a + 2];
          if (m) {
            position[b] = m[0] * x + m[4] * y + m[8] * z + m[12];
            position[b + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
            position[b + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
            const X = k[0] * nx + k[3] * ny + k[6] * nz, Y = k[1] * nx + k[4] * ny + k[7] * nz, Z = k[2] * nx + k[5] * ny + k[8] * nz, long = Math.sqrt(X * X + Y * Y + Z * Z) || 1;
            normal[b] = X / long;
            normal[b + 1] = Y / long;
            normal[b + 2] = Z / long;
          } else {
            position[b] = x;
            position[b + 1] = y;
            position[b + 2] = z;
            normal[b] = nx;
            normal[b + 1] = ny;
            normal[b + 2] = nz;
          }
          color[b] = c.r;
          color[b + 1] = c.g;
          color[b + 2] = c.b;
          const s = look.label ? U[i * 2] : 0.5, t = look.label ? U[i * 2 + 1] : 0.5;
          uv[d] = u0 + (u1 - u0) * s;
          uv[d + 1] = v0 + (v1 - v0) * t;
          feel[b] = rough;
          feel[b + 1] = metal;
          feel[b + 2] = glow;
        }
        const I = geometry.index && geometry.index.array, n = I ? I.length : count;
        for (let i = 0; i < n; i++) index[ix++] = at + (I ? I[i] : i);
        at += count;
        geometry.dispose();
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(position, 3));
      g.setAttribute("normal", new T.BufferAttribute(normal, 3));
      g.setAttribute("color", new T.BufferAttribute(color, 3));
      g.setAttribute("uv", new T.BufferAttribute(uv, 2));
      g.setAttribute("feel", new T.BufferAttribute(feel, 3));
      g.setIndex(new T.BufferAttribute(index, 1));
      g.computeBoundingSphere();
      g.computeBoundingBox();
      return g;
    }
  }

  const move = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) =>
    new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(s, s, s));
  const lathe = (points, around = 40) => new T.LatheGeometry(points.map((p) => new T.Vector2(p[0], p[1])), around);
  const wrap = (r, h, angle, around = 28) => new T.CylinderGeometry(r, r, h, around, 1, true, -angle / 2, angle);

  /* Joined parts share this one material: color, shine and metal come with each part */
  function makeSheetMaterial() {
    const m = new T.MeshStandardMaterial({ map: sheetTexture, vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 0.62 });
    return Pantry.skin(m, {
      key: "sheet",
      vertexHead: "attribute vec3 feel; varying vec3 vFeel;",
      vertex: "vFeel = feel;",
      head: "varying vec3 vFeel;",
      rough: "roughnessFactor = vFeel.x;",
      metal: "metalnessFactor = vFeel.y;",
      light: "totalEmissiveRadiance += diffuseColor.rgb * vFeel.z;"
    });
  }

  /* Clear glass: a faint body, a darker rim and real reflections, drawn back side first */
  function makeGlass(side, tint, strength) {
    const m = new T.MeshStandardMaterial({ color: 0x000000, roughness: 0.05, metalness: 0, transparent: true, depthWrite: false, side, envMapIntensity: 1.15 });
    m.blending = T.CustomBlending;
    m.blendEquation = T.AddEquation;
    m.blendSrc = T.OneFactor;
    m.blendDst = T.OneMinusSrcAlphaFactor;
    return Pantry.skin(m, {
      key: "glass" + side,
      finish: `
        float facing = saturate(abs(dot(normal, normalize(vViewPosition))));
        float rim = pow(1.0 - facing, 2.6);
        float edge = smoothstep(0.7, 0.98, 1.0 - facing);
        float light = clamp(dot(reflectedLight.indirectDiffuse + reflectedLight.directDiffuse, vec3(12.0)) + uGlassLight, 0.0, 1.0);
        vec3 tone = mix(vec3(${tint}) * 0.72, vec3(0.2, 0.31, 0.28), edge) * light;
        float cover = clamp(mix(0.04, 0.4, rim) * ${strength} + edge * 0.24, 0.0, 1.0);
        gl_FragColor = vec4(reflectedLight.indirectSpecular + reflectedLight.directSpecular * 0.7 + tone * cover, cover);`,
      head: "uniform float uGlassLight;",
      uniforms: { uGlassLight: Pantry.glassLight }
    });
  }
  Pantry.glassLight = { value: 1 };

  /* ---------------------------------------------------------------------- */
  /* What's inside the jars                                                  */

  const FILLS = {
    penne: { color: 0xeea12a, vary: 0.1, size: 0.5, many: 1.5, inset: 0.92, lie: "rod", shape() {
      const s = new T.Shape(); s.absarc(0, 0, 0.23, 0, TAU);
      const hole = new T.Path(); hole.absarc(0, 0, 0.15, 0, TAU, true); s.holes.push(hole);
      const g = new T.ExtrudeGeometry(s, { depth: 1.25, bevelEnabled: false, curveSegments: 7 }); g.translate(0, 0, -0.62); return g; } },
    oats: { color: 0xe9d3a4, vary: 0.13, size: 0.33, many: 3.4, inset: 0.78, lie: "flake", shape() { const g = new T.SphereGeometry(0.2, 9, 6); g.scale(1, 0.72, 0.2); return g; } },
    rice: { color: 0xf7efdd, vary: 0.06, size: 0.17, many: 2.3, inset: 0.74, lie: "rod", shape() { const g = new T.SphereGeometry(0.055, 6, 5); g.scale(1, 1, 2.5); return g; } },
    beans: { color: 0x34313a, vary: 0.25, size: 0.36, many: 2, inset: 0.78, lie: "rod", shape() { const g = new T.SphereGeometry(0.17, 12, 8); g.scale(1, 0.86, 1.5); return g; } },
    peas: { color: 0x52b36b, vary: 0.13, size: 0.28, many: 2, inset: 0.62, lie: "any", shape: () => new T.SphereGeometry(0.15, 12, 8) },
    lentils: { color: 0xe2692f, vary: 0.12, size: 0.23, many: 2.3, inset: 0.62, lie: "flake", shape() { const g = new T.SphereGeometry(0.13, 10, 6); g.scale(1, 1, 0.5); return g; } }
  };
  const FILL_SPOTS = {};
  const AROUND = 12, UP = 6; // each fill picture covers 12 by 6 inches of jar

  /* Pile the pieces against the inside of a jar and photograph them, unrolled, once */
  async function photographFills(renderer, scale) {
    const size = 2048 * scale;
    const target = new T.WebGLRenderTarget(size, size, { colorSpace: T.SRGBColorSpace, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, anisotropy: 8 });
    const scene = new T.Scene();
    const camera = new T.OrthographicCamera();
    const material = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { uTurn: { value: 0 }, uRadius: { value: AROUND / TAU } },
      vertexShader: `
        uniform float uTurn, uRadius; varying vec3 vN; varying vec3 vC; varying float vDeep;
        void main() {
          vec4 p = instanceMatrix * vec4(position, 1.0);
          vec3 n = normalize(mat3(instanceMatrix) * normal);
          float mid = atan(instanceMatrix[3].x, instanceMatrix[3].z);
          float a = mid + mod(atan(p.x, p.z) - mid + ${Math.PI}, ${TAU}) - ${Math.PI};
          float r = length(p.xz);
          vec3 out3 = vec3(sin(a), 0.0, cos(a)), side = vec3(cos(a), 0.0, -sin(a));
          vN = vec3(dot(n, side), n.y, dot(n, out3)); vC = instanceColor; vDeep = uRadius - r;
          gl_Position = vec4(a / ${Math.PI} + uTurn, p.y / ${UP}.0 * 2.0 - 1.0, clamp(vDeep / 2.4, 0.0, 1.0) * 1.8 - 0.9, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vN; varying vec3 vC; varying float vDeep;
        void main() {
          vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
          float light = 0.5 + 0.5 * dot(n, normalize(vec3(-0.35, 0.72, 0.75)));
          float shine = pow(max(dot(n, normalize(vec3(-0.2, 0.45, 1.0))), 0.0), 24.0) * 0.16;
          gl_FragColor = vec4(vC * mix(0.42, 1.12, light) * mix(1.0, 0.4, smoothstep(0.12, 1.3, vDeep)) + shine, 1.0);
          #include <colorspace_fragment>
        }`
    });
    const auto = renderer.autoClear, tone = renderer.toneMapping;
    const aim = (on) => {
      renderer.setRenderTarget(on ? target : null);
      renderer.autoClear = on ? false : auto;
      renderer.toneMapping = on ? T.NoToneMapping : tone;
    };
    const piles = [];
    let built;
    for (const [k, name] of Object.keys(FILLS).entries()) {
      const f = FILLS[name], r = random(k * 17 + 5), R = AROUND / TAU, H = UP + 0.6;
      const count = Math.round(((AROUND * H) / (f.size * f.size)) * f.many);
      const pile = new T.InstancedMesh(f.shape(), material, count);
      const base = new T.Color(f.color), hsl = {}, tint = new T.Color(), q = new T.Quaternion(), m = new T.Matrix4(), one = new T.Vector3(1, 1, 1), Z = new T.Vector3(0, 0, 1), up = new T.Vector3(0, 1, 0);
      base.getHSL(hsl);
      for (let i = 0; i < count; i++) {
        const a = r() * TAU, y = r() * H - 0.3, away = R - f.size * (f.inset + r() * 0.8), u = r(), v = r(), w = r();
        const out = new T.Vector3(Math.sin(a), 0, Math.cos(a)), side = new T.Vector3(out.z, 0, -out.x);
        if (f.lie === "rod") {
          const t = (u - 0.5) * Math.PI;
          q.setFromUnitVectors(Z, side.clone().multiplyScalar(Math.cos(t)).addScaledVector(up, Math.sin(t)).addScaledVector(out, (v - 0.5) * 0.25).normalize());
        } else if (f.lie === "flake") q.setFromUnitVectors(Z, out.clone().multiplyScalar(1.1).add(new T.Vector3(u - 0.5, v - 0.5, w - 0.5).multiplyScalar(1.3)).normalize());
        else q.setFromEuler(new T.Euler(u * TAU, v * TAU, 0));
        m.compose(out.multiplyScalar(away).setY(y), q, one);
        pile.setMatrixAt(i, m);
        const d = (r() - 0.5) * 2 * f.vary;
        pile.setColorAt(i, tint.setHSL(hsl.h + (w - 0.5) * 0.02, hsl.s, T.MathUtils.clamp(hsl.l * (1 + d), 0, 1)));
      }
      pile.frustumCulled = false;
      piles.push({ pile, base });
      FILL_SPOTS[name] = { u: (k % 2) / 2, v: Math.floor(k / 2) / 4, w: 0.5, h: 0.25 };
      if (!built) { // the shader gets built in the background, meanwhile the other jars are filled
        aim(true);
        built = renderer.compileAsync(pile, camera);
        aim(false);
      }
      await Pantry.pause();
    }
    await built;

    aim(true);
    target.scissorTest = true;
    piles.forEach(({ pile, base }, k) => {
      const w = size / 2, h = size / 4, x = (k % 2) * w, y = Math.floor(k / 2) * h;
      target.viewport.set(x, y, w, h);
      target.scissor.set(x, y, w, h);
      renderer.setRenderTarget(target);
      renderer.setClearColor(base.clone().multiplyScalar(0.3), 1);
      scene.add(pile);
      renderer.clear();
      [0, 2, -2].forEach((turn) => { material.uniforms.uTurn.value = turn; renderer.render(scene, camera); });
      scene.remove(pile);
      pile.geometry.dispose();
      pile.dispose();
    });
    aim(false);
    renderer.setClearColor(0x000000, 0);
    material.dispose();
    fillTexture = target.texture;
  }

  /* The visible contents: a cylinder with a slightly heaped top. level runs from 0 to 1. */
  function fillShape(name, radius, height, level = 1, around = 40) {
    const top = Math.max(0.12, height * level);
    const ring = [[radius - 0.06, 0], [radius, 0.08], [radius, top - 0.06], [radius - 0.08, top], [radius * 0.5, top + 0.08], [0.001, top + 0.12]];
    const g = lathe(ring, around);
    const spot = FILL_SPOTS[name], P = g.attributes.position, U = g.attributes.uv;
    const rows = ring.length;
    for (let i = 0; i < P.count; i++) {
      const row = i % rows;
      let u, v;
      if (row < 4) { u = Math.floor(i / rows) / around; v = P.getY(i) / Math.max(UP, height); }
      else { u = 0.5 + P.getX(i) / AROUND; v = 0.5 + P.getZ(i) / UP; }
      U.setXY(i, spot.u + (0.004 + u * 0.992) * spot.w, spot.v + (0.01 + Math.min(1, v) * 0.98) * spot.h);
    }
    return g;
  }

  /* ---------------------------------------------------------------------- */
  /* Shapes                                                                  */

  function jarSide(R, H, style) {
    const p = [[0.001, 0]];
    const arc = (cx, cy, r, from, to, n) => { for (let i = 0; i <= n; i++) { const a = from + ((to - from) * i) / n; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
    arc(R - 0.3, 0.3, 0.3, -Math.PI / 2, 0, 5);
    if (style === "straight") p.push([R, H]);
    else { const s = Math.min(0.85, R * 0.36); arc(R - s, H - s - 0.35, s, 0, Math.PI / 2.15, 7); p.push([R - s * 0.92, H]); }
    return p;
  }

  function lidShape(r, h, around) {
    return lathe([[0.001, 0], [r - 0.05, 0], [r, 0.05], [r, h - 0.12], [r - 0.04, h - 0.04], [r - 0.12, h], [0.001, h]], around);
  }

  /* One jar. The fill stays its own piece so it can go down as you use it.
     loose: true also keeps the lid apart, so the jar can be opened. */
  function jar(o) {
    const R = o.R, H = o.H, around = o.around || 40, style = o.style || "mason";
    const side = jarSide(R, H, style), neck = side[side.length - 1][0];
    const shoulder = style === "mason" ? Math.min(0.85, R * 0.36) : 0;
    const group = new T.Group();
    const lidR = style === "mason" ? neck + 0.14 : R + 0.05, lidH = o.lidH || 0.72;
    const parts = new Parts();
    const cap = new Parts().add(lidShape(lidR, lidH, around), { color: o.lid || INK, rough: 0.42 }, move(0, H - 0.22, 0));
    if (o.loose) {
      group.lid = new T.Mesh(cap.build(), sheetMaterial);
      group.lid.castShadow = true;
      group.add(group.lid);
    } else parts.list.push(...cap.list);
    if (o.label) parts.add(wrap(R + 0.02, o.labelH || H * 0.32, o.labelTurn || 1.9), { label: o.label, rough: 0.72 }, move(0, H * (o.labelY || 0.42), 0));
    const sauce = (level) => {
      const top = Math.max(0.36, (H - shoulder - 0.38) * level);
      return new Parts().add(lathe(jarSide(R - 0.1, H, style).filter((p) => p[1] < top - 0.02).concat([[R - 0.12, top], [0.001, top + 0.02]]), around), { color: o.solid, rough: 0.35, label: o.solidLabel });
    };
    if (o.solid && o.loose) {
      const heap = new T.Mesh(sauce(1).build(), sheetMaterial);
      heap.receiveShadow = true;
      group.add(heap);
      group.setLevel = (level) => {
        heap.visible = level > 0.01;
        heap.geometry.dispose();
        heap.geometry = sauce(level).build();
      };
    } else if (o.solid) parts.list.push(...sauce(1).list);
    const body = new T.Mesh(parts.build(), sheetMaterial);
    body.castShadow = body.receiveShadow = true;
    group.add(body);
    if (o.fill) {
      const room = H - shoulder - 0.4;
      const heap = new T.Mesh(fillShape(o.fill, R - 0.1, room, o.level == null ? 0.94 : o.level, around), fillMaterial);
      heap.position.y = 0.07;
      heap.castShadow = heap.receiveShadow = true;
      group.add(heap);
      group.setLevel = (level) => {
        heap.visible = level > 0.01;
        heap.geometry.dispose();
        heap.geometry = fillShape(o.fill, R - 0.1, room, Math.max(0.02, level) * 0.94, around);
      };
    }
    const glass = lathe(side, around);
    const back = new T.Mesh(glass, Pantry.glassBack), front = new T.Mesh(glass, Pantry.glassFront);
    back.renderOrder = 1;
    front.renderOrder = 3;
    group.add(back, front);
    return size(group, R * 2, H - 0.22 + lidH, R * 2, true);
  }

  function solid(parts, w, h, d, round) {
    const mesh = new T.Mesh(parts.build(), sheetMaterial);
    mesh.castShadow = mesh.receiveShadow = true;
    const group = new T.Group();
    group.add(mesh);
    return size(group, w, h, d, round);
  }
  function size(group, w, h, d, round = false) {
    group.userData.size = { w, h, d, round };
    return group;
  }

  function can(o) {
    const R = o.R || 1.36, H = o.H || 3.62, p = new Parts();
    const rib = (y) => [[R - 0.02, y - 0.09], [R + 0.03, y], [R - 0.02, y + 0.09]];
    const tin = [[0.001, 0.05], [R - 0.12, 0.05], [R - 0.1, 0], [R + 0.05, 0.02], [R + 0.05, 0.1], [R - 0.02, 0.16], ...(o.bare ? [0.28, 0.42, 0.56, 0.7].flatMap((k) => rib(H * k)) : []), [R - 0.02, H - 0.16], [R + 0.05, H - 0.1], [R + 0.05, H - 0.02], [R - 0.1, H], [R - 0.13, H - 0.12], [0.001, H - 0.12]];
    p.add(lathe(tin, 36), { color: 0xd4d8da, rough: 0.28, metal: 1 });
    if (!o.bare) {
      const h = H - 0.42, turn = o.turn || 2.5;
      p.add(new T.CylinderGeometry(R + 0.005, R + 0.005, h, 36, 1, true, turn / 2 - 0.02, TAU - turn + 0.04), { color: o.color, rough: 0.5 }, move(0, H / 2, 0));
      p.add(wrap(R + 0.006, h, turn), { label: o.label, rough: 0.5 }, move(0, H / 2, 0));
    } else p.add(wrap(R + 0.035, H * 0.3, 0.7), { color: CREAM, rough: 0.9 }, move(0, H * 0.56, 0, 0, 0.9, 0.12));
    return solid(p, R * 2, H, R * 2, true);
  }

  function box(o) {
    const p = new Parts();
    p.add(new T.RoundedBoxGeometry(o.W, o.H, o.D, 2, 0.07), { color: o.color, rough: 0.62 }, move(0, o.H / 2, 0));
    p.add(new T.PlaneGeometry(o.W - 0.08, o.H - 0.08), { label: o.label, rough: 0.56 }, move(0, o.H / 2, o.D / 2 + 0.006));
    p.add(new T.PlaneGeometry(o.D * 0.86, 0.5), { color: o.trim || CREAM, rough: 0.6 }, move(o.W / 2 + 0.006, o.H * 0.82, 0, 0, Math.PI / 2));
    p.add(new T.PlaneGeometry(o.D * 0.86, 0.5), { color: o.trim || CREAM, rough: 0.6 }, move(-o.W / 2 - 0.006, o.H * 0.82, 0, 0, -Math.PI / 2));
    return solid(p, o.W, o.H, o.D);
  }

  /* A soft bag: boxy at the bottom, pinched flat at the top (and the bottom too, for chips) */
  function bag(o) {
    const { W, H, D } = o, r = random(o.seed || 1), across = 26, up = 18;
    const waves = Array.from({ length: 5 }, () => [r() * 6, r() * 6, 1 + r() * 3, 1 + r() * 3]);
    const surface = (front) => {
      const pos = [], uv = [], idx = [];
      for (let j = 0; j <= up; j++) {
        const v = j / up;
        const pinch = o.pillow ? Math.pow(Math.sin(Math.PI * T.MathUtils.clamp(v, 0.012, 0.988)), 0.5) : v > 0.7 ? Math.pow(Math.cos(((v - 0.7) / 0.3) * Math.PI * 0.49), 0.8) : 0.94 + 0.1 * Math.sin(v * 4.2);
        const n = o.pillow ? 2.2 : T.MathUtils.lerp(5, 2.4, v);
        for (let i = 0; i <= across; i++) {
          const a = Math.PI * (1 - i / across), cos = Math.cos(a), sin = Math.sin(a);
          const x = Math.sign(cos) * Math.pow(Math.abs(cos), 2 / n) * (W / 2) * (o.pillow ? 1 - 0.05 * pinch : 1);
          let z = Math.pow(Math.abs(sin), 2 / n) * (D / 2) * pinch + 0.03;
          let dent = 0;
          waves.forEach(([px, py, fx, fy]) => { dent += Math.sin(x * fx + px) * Math.sin(v * H * fy * 0.8 + py); });
          z += dent * 0.035 * Math.abs(sin) * (o.crumple || 1);
          pos.push(front ? x : -x, v * H, front ? z : -z);
          uv.push(T.MathUtils.clamp(x / W + 0.5, 0, 1), v);
        }
      }
      for (let j = 0; j < up; j++) for (let i = 0; i < across; i++) { const k = j * (across + 1) + i; idx.push(k, k + 1, k + across + 1, k + 1, k + across + 2, k + across + 1); }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };
    const p = new Parts();
    p.add(surface(true), { label: o.label, rough: o.shiny ? 0.3 : 0.74 });
    p.add(surface(false), { color: o.color, rough: o.shiny ? 0.3 : 0.74 });
    if (o.clip) p.add(new T.RoundedBoxGeometry(W * 0.5, 0.42, 0.5, 2, 0.14), { color: o.clip, rough: 0.4 }, move(W * 0.08, H - 0.25, 0.02, 0, 0, 0.03));
    return solid(p, W, H, D);
  }

  function bottle(o) {
    const { R, H } = o, neck = R * (o.neck || 0.36), turn = H * (o.shoulder || 0.6), pts = [[0.001, 0], [R - 0.2, 0], [R - 0.05, 0.06], [R, 0.22], [R, turn]];
    for (let i = 1; i <= 10; i++) { const t = i / 10, e = t * t * (3 - 2 * t); pts.push([R + (neck - R) * e, turn + (H * 0.8 - turn) * t]); }
    pts.push([neck, H * 0.9]);
    const p = new Parts();
    p.add(lathe(pts, 36), { color: o.color, rough: 0.1 });
    p.add(new T.CylinderGeometry(neck + 0.1, neck + 0.1, H * 0.12, 28), { color: o.cap || INK, rough: 0.45 }, move(0, H * 0.94, 0));
    p.add(wrap(R + 0.02, H * 0.3, 2), { label: o.label, rough: 0.66 }, move(0, H * 0.3, 0));
    return solid(p, R * 2, H, R * 2, true);
  }

  function shaker(o) {
    const R = 0.86, H = 3.1, p = new Parts();
    p.add(lathe([[0.001, 0], [R - 0.08, 0], [R, 0.08], [R, H - 0.95], [R - 0.1, H - 0.85]], 28), { color: o.color, rough: 0.2 });
    p.add(lidShape(R + 0.02, 0.86, 28), { color: INK, rough: 0.4 }, move(0, H - 0.86, 0));
    p.add(wrap(R + 0.02, H * 0.52, 2.2), { label: o.label, rough: 0.7 }, move(0, H * 0.36, 0));
    return solid(p, R * 2, H, R * 2, true);
  }

  function tin(o) {
    const p = new Parts();
    p.add(new T.CylinderGeometry(o.R, o.R, o.H, 48), { color: o.color, rough: 0.35 }, move(0, o.H / 2, 0));
    p.add(wrap(o.R + 0.02, o.H * 0.72, o.turn || 1.9), { label: o.label, rough: 0.45 }, move(0, o.H * 0.4, 0));
    p.add(lidShape(o.R + 0.06, o.H * 0.26, 48), { color: o.lid || o.color, rough: 0.3 }, move(0, o.H * 0.78, 0));
    return solid(p, o.R * 2, o.H * 1.04, o.R * 2, true);
  }

  /* Potatoes really do have eyes */
  function potato() {
    const g = new T.SphereGeometry(1, 48, 32), P = g.attributes.position, v = new T.Vector3();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i);
      const lump = 1 + 0.07 * Math.sin(v.x * 3.1 + 1) + 0.06 * Math.sin(v.y * 4.3 + v.z * 2) + 0.018 * Math.sin(v.z * 9 + v.x * 7);
      P.setXYZ(i, v.x * 1.75 * lump, (v.y * 1.22 * lump) + 1.2, v.z * 1.25 * lump);
    }
    g.computeVertexNormals();
    const body = solid(new Parts().add(g, { color: 0xb98a55, rough: 0.85 }), 3.6, 2.5, 2.6);
    const eyes = new T.Group();
    const white = new T.MeshBasicMaterial({ color: 0xf4f1e6 }), black = new T.MeshBasicMaterial({ color: 0x101214 });
    [-0.42, 0.42].forEach((x) => {
      const ball = new T.Mesh(new T.SphereGeometry(0.3, 20, 14), white), pupil = new T.Mesh(new T.SphereGeometry(0.15, 16, 12), black);
      ball.position.set(x, 1.62, 1.12);
      pupil.position.set(x, 1.62, 1.33);
      eyes.add(ball, pupil);
    });
    body.add(eyes);
    body.userData.eyes = eyes;
    return body;
  }

  function onion() {
    const p = new Parts();
    p.add(lathe([[0.001, 0.04], [0.5, 0.02], [1.15, 0.35], [1.5, 1.05], [1.42, 1.75], [0.95, 2.3], [0.42, 2.6], [0.2, 2.95], [0.12, 3.3], [0.001, 3.32]], 30), { color: 0xb5622c, rough: 0.42 });
    return solid(p, 3, 3.3, 3);
  }

  /* ---------------------------------------------------------------------- */
  /* The shopping list                                                       */

  const ITEMS = {
    chickpeas: () => can({ label: "chickpeas", color: AMBER }),
    tomatoes: () => can({ label: "tomatoes", color: ORANGE }),
    corn: () => can({ label: "corn", color: GREEN }),
    beans: () => can({ label: "beans", color: INK }),
    soup: () => can({ label: "soup", color: PINE }),
    tuna: () => can({ label: "tuna", color: MINT, R: 1.5, H: 1.6 }),
    mystery: () => can({ bare: true }),
    loops: () => box({ label: "loops", color: GREEN, W: 5, H: 7.5, D: 1.9 }),
    pancake: () => box({ label: "pancake", color: AMBER, W: 4.3, H: 6.2, D: 1.8 }),
    crackers: () => box({ label: "crackers", color: INK, W: 3.3, H: 6.1, D: 2.1, trim: AMBER }),
    spaghetti: () => box({ label: "spaghetti", color: PINE, W: 2.4, H: 7.2, D: 1.3 }),
    tea: () => box({ label: "tea", color: MINT, W: 4.4, H: 2.75, D: 2.8, trim: PINE }),
    flour: () => bag({ label: "flour", color: CREAM, W: 4.4, H: 6, D: 3, seed: 3 }),
    sugar: () => bag({ label: "sugar", color: WHITE, W: 3.9, H: 5, D: 2.8, seed: 5 }),
    coffee: () => bag({ label: "coffee", color: INK, W: 3.7, H: 5.8, D: 2.3, seed: 7, shiny: true }),
    rice: () => bag({ label: "rice", color: WHITE, W: 3.9, H: 4.9, D: 2, seed: 9, clip: GREEN }),
    chips: () => bag({ label: "chips", color: ORANGE, W: 5, H: 6.3, D: 2.4, seed: 11, pillow: true, shiny: true, crumple: 1.8 }),
    cookies: () => tin({ label: "cookies", color: INK, lid: AMBER, R: 3, H: 2.3, turn: 1.95 }),
    fruitcake: () => tin({ label: "fruitcake", color: BRICK, lid: CREAM, R: 2.5, H: 2.8, turn: 1.9 }),
    syrup: () => bottle({ label: "syrup", color: 0x5a2408, cap: CREAM, R: 1.35, H: 6.7, neck: 0.3, shoulder: 0.5 }),
    oil: () => bottle({ label: "oil", color: 0x24432f, cap: INK, R: 1.15, H: 7.6 }),
    soy: () => bottle({ label: "soy", color: 0x1a0d08, cap: GREEN, R: 0.95, H: 5.9, neck: 0.42 }),
    hot: () => bottle({ label: "hot", color: 0xc8330f, cap: GREEN, R: 0.78, H: 5.2, neck: 0.4 }),
    cinnamon: () => shaker({ label: "cinnamon", color: 0x7a3b16 }),
    paprika: () => shaker({ label: "paprika", color: 0xb5330d }),
    cumin: () => shaker({ label: "cumin", color: 0xa9772c }),
    thyme: () => shaker({ label: "thyme", color: 0x55683a }),
    potato, onion,
    jarPasta: (o) => jar({ R: 1.85, H: 6.7, fill: "penne", label: "jarPasta", style: "straight", labelH: 1.7, ...o }),
    jarOats: (o) => jar({ R: 2.05, H: 5.8, fill: "oats", label: "jarOats", labelH: 1.7, ...o }),
    jarBeans: (o) => jar({ R: 1.7, H: 4.5, fill: "beans", label: "jarBeans", lid: ORANGE, labelH: 1.5, ...o }),
    jarRice: (o) => jar({ R: 1.85, H: 5.5, fill: "rice", label: "jarRice", lid: GREEN, labelH: 1.65, ...o }),
    jarPeas: (o) => jar({ R: 1.65, H: 4.7, fill: "peas", label: "jarPeas", lid: AMBER, labelH: 1.5, ...o }),
    jarLentils: (o) => jar({ R: 1.65, H: 4.5, fill: "lentils", label: "jarLentils", labelH: 1.5, ...o }),
    jarTomato: (o) => jar({ R: 1.7, H: 5.1, solid: 0xffffff, solidLabel: "sauce", label: "jarTomato", labelH: 1.6, ...o }),
    jarHoney: (o) => jar({ R: 1.45, H: 4.1, solid: 0xe08a0a, label: "jarHoney", lid: CREAM, labelH: 1.35, ...o }),
    jarPeanut: (o) => jar({ R: 1.6, H: 4.4, solid: 0xb9763a, label: "jarPeanut", lid: ORANGE, labelH: 1.7, style: "straight", ...o }),
    jarJam: (o) => jar({ R: 1.45, H: 3.7, solid: 0x7c1226, label: "jarJam", lid: ORANGE, labelH: 1.3, ...o })
  };

  const pattern = {}; // same item, same shape: build each one once
  function make(name, options) {
    const key = options ? null : name;
    if (key && pattern[key]) {
      const copy = pattern[key].clone();
      copy.userData = { ...pattern[key].userData };
      if (name === "potato") copy.userData.eyes = copy.children[1];
      copy.name = name;
      return copy;
    }
    const item = ITEMS[name](options);
    item.name = name;
    if (key) {
      item.traverse((o) => o.geometry && (o.geometry.userData.shared = true));
      pattern[key] = item;
      return make(name);
    }
    return item;
  }

  /* ---------------------------------------------------------------------- */
  /* The liner: white top, charcoal nose, camera eye and light strip         */

  function linerShape(width, depth = 13, camera = true) {
    const H = 0.9, p = new Parts(), z = -depth / 2;
    p.add(new T.RoundedBoxGeometry(width, 0.22, depth, 2, 0.09), { color: 0xf6f6f2, rough: 0.4 }, move(0, H - 0.11, z));
    p.add(new T.BoxGeometry(width - 0.1, H - 0.2, depth - 1.6), { color: 0xe9e9e4, rough: 0.5 }, move(0, (H - 0.2) / 2, z - 0.7));
    p.add(new T.RoundedBoxGeometry(width, H - 0.16, 1.7, 3, 0.12), { color: 0x1b1e22, rough: 0.34 }, move(0, (H - 0.16) / 2, -0.86));
    if (camera) [[0.27, 0x8d959b, 0.25, 1, 0], [0.22, 0x07090d, 0.06, 0, 0.012], [0.1, 0x1b3f7a, 0.1, 0, 0.022]].forEach(([r, color, rough, metal, out]) =>
      p.add(new T.CylinderGeometry(r, r, 0.04, 28), { color, rough, metal }, move(0, 0.47, out, Math.PI / 2)));
    return p.build();
  }

  /* A light strip that can be swept on from one end, and that lights everything near it */
  class Strip {
    constructor(width) {
      this.width = width;
      this.color = new T.Color();
      this.power = 0;
      this.sweep = 1;
      this.reach = 9; // inches
      this.at = new T.Vector3();
      this.group = new T.Group();
      this.core = new T.Mesh(new T.BoxGeometry(1, 0.1, 0.06), new T.MeshBasicMaterial({ color: 0x000000, toneMapped: false }));
      this.halo = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        uniforms: { uColor: { value: new T.Color() }, uSize: { value: new T.Vector2(1, 1) } },
        vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: `uniform vec3 uColor; uniform vec2 uSize; varying vec2 vUv;
          void main() {
            vec2 p = (vUv - 0.5) * uSize; float half_ = uSize.x * 0.5 - uSize.y * 0.5;
            float d = length(vec2(max(abs(p.x) - half_, 0.0), p.y)) / (uSize.y * 0.5);
            float glow = pow(max(1.0 - d, 0.0), 2.6);
            gl_FragColor = vec4(uColor * glow, glow);
          }`
      }));
      this.halo.renderOrder = 5;
      this.group.add(this.core, this.halo);
      this.set("green");
    }
    set(name) {
      this.name = name;
      this.color.setRGB(...(name === "amber" ? [1, 0.46, 0.03] : [0.12, 1, 0.5]));
      this.update();
    }
    update() {
      const w = Math.max(0.01, (this.width - 1.4) * this.sweep), x = -(this.width - 1.4) / 2 + w / 2, k = this.power, c = this.color, u = this.halo.material.uniforms;
      this.core.scale.x = w;
      this.core.position.set(x, 0.12, 0.01);
      this.core.material.color.setRGB(Math.min(1, c.r * 1.1 + 0.42) * k, Math.min(1, c.g * 1.1 + 0.42) * k, Math.min(1, c.b * 1.1 + 0.42) * k);
      this.halo.position.set(x, 0.12, 0.08);
      this.halo.scale.set(w + 3.4, 3.4, 1);
      u.uSize.value.set(w + 3.4, 3.4);
      u.uColor.value.copy(c).multiplyScalar(0.5 * k);
      this.group.visible = k > 0.004;
      this.x = x;
      this.w = w;
    }
    /* Where it is on the page, for the shared lighting */
    write(at, glow) {
      this.group.updateWorldMatrix(true, false);
      const m = this.group.matrixWorld.elements, s = Math.hypot(m[0], m[1], m[2]);
      const x = m[12] + this.x * s;
      at.set(x - (this.w * s) / 2, x + (this.w * s) / 2, m[13] + 0.3 * s, m[14] + 1.6 * s);
      glow.set(this.color.r * this.power * 1.5, this.color.g * this.power * 1.5, this.color.b * this.power * 1.5, this.reach * s);
    }
  }

  const linerShapes = {}; // liners of the same size share one shape
  function liner(width, depth, camera) {
    const group = new T.Group(), key = [width.toFixed(2), depth, camera].join();
    const shape = linerShapes[key] || (linerShapes[key] = linerShape(width, depth, camera));
    shape.userData.shared = true;
    const body = new T.Mesh(shape, sheetMaterial);
    body.castShadow = body.receiveShadow = true;
    const strip = new Strip(width);
    group.add(body, strip.group);
    group.strip = strip;
    group.userData.size = { w: width, h: 0.9, d: depth || 13 };
    return group;
  }

  /* ---------------------------------------------------------------------- */

  async function stock(renderer, small) {
    await Promise.all(["700 40px Poppins", "800 40px Poppins"].map((f) => document.fonts.load(f).catch(() => {})));
    const scale = small ? 0.5 : 1;
    await paintSheet(scale);
    sheetMaterial = makeSheetMaterial();
    Pantry.glassBack = makeGlass(T.BackSide, "0.72, 0.84, 0.81", "0.7");
    Pantry.glassFront = makeGlass(T.FrontSide, "0.8, 0.9, 0.88", "1.0");
    await photographFills(renderer, scale);
    await Pantry.pause();
    fillMaterial = Pantry.skin(new T.MeshStandardMaterial({ map: fillTexture, color: 0xd2cec8, roughness: 0.75, metalness: 0, envMapIntensity: 0.25 }), { key: "fill" });
    Object.assign(Pantry, { sheetMaterial, fillMaterial, sheetTexture });
  }

  Object.assign(Pantry, { stock, make, jar, liner, Strip, Parts, move, lathe, random, spots, colors: { INK, GREEN, PINE, MINT, CREAM, WHITE, AMBER, ORANGE, BRICK } });
})();
