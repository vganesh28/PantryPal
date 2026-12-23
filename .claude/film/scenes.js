/* The film: two sets (the whole pantry, and one shelf over a counter) and eight shots. One unit is one inch. */
(function () {
  "use strict";
  const T = THREE, P = Pantry, { clamp, mix } = P;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const seg = (t, a, b) => clamp((t - a) / (b - a)), ease = (t) => t * t * (3 - 2 * t), out = (t) => 1 - Math.pow(1 - t, 3), io = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const land = (t) => (t < 0.78 ? io(t / 0.78) : 1 - Math.sin(((t - 0.78) / 0.22) * Math.PI) * 0.012);
  const keys = (t, list) => { if (t <= list[0][0]) return list[0].slice(1); for (let i = 1; i < list.length; i++) if (t < list[i][0]) { const a = list[i - 1], b = list[i], k = ease((t - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, n) => mix(v, b[n + 1], k)); } return list[list.length - 1].slice(1); };
  const B = 0.625; // one beat, 96 to the minute
  const CUT = { dark: 0, on: 6.25, shelf: 8.75, scan: 11.25, cook: 15, days: 18.75, dinner: 22.5, sign: 25, off: 29.375, end: 31.25 };
  const events = []; const mark = (what, t, more) => events.push({ what, t: +t.toFixed(3), ...more });
  const INK = "#23272c";

  /* Words painted on a wall, one mesh per word */
  function words(text, size, x, y, z, color = INK, weight = 800) {
    const g = new T.Group(), k = 150, c0 = document.createElement("canvas").getContext("2d"), font = `${weight} ${k}px Poppins`; c0.font = font; if ("letterSpacing" in c0) c0.letterSpacing = -0.04 * k + "px";
    let at = 0; const space = k * 0.22;
    text.split(" ").forEach((w) => {
      const wide = c0.measureText(w).width, c = document.createElement("canvas"), pad = 24; c.width = Math.ceil(wide + pad * 2); c.height = Math.round(k * 1.6);
      const q = c.getContext("2d"); q.font = font; if ("letterSpacing" in q) q.letterSpacing = -0.04 * k + "px"; q.fillStyle = color; q.textBaseline = "alphabetic"; q.fillText(w, pad, k * 1.1);
      const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 16;
      const m = new T.Mesh(new T.PlaneGeometry((c.width / k) * size, (c.height / k) * size), new T.MeshStandardMaterial({ map, transparent: true, roughness: 0.9, envMapIntensity: 0.2, depthWrite: false }));
      m.position.set(((at - pad + c.width / 2) / k) * size, (1.1 - c.height / k / 2) * size, 0); m.receiveShadow = true; g.add(m); at += wide + space;
    });
    g.wide = ((at - space) / k) * size; g.position.set(x, y, z);
    g.show = (t, times, gone = 1e9) => g.children.forEach((m, i) => { const k = seg(t, times[i], times[i] + 0.14) * (1 - seg(t, gone, gone + 0.15)); m.material.opacity = k; m.visible = k > 0.002; });
    return g;
  }

  const tinted = (map) => { const c = document.createElement("canvas"); c.width = map.image.width; c.height = map.image.height; const q = c.getContext("2d"); q.drawImage(map.image, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = "#2fb27e"; q.fillRect(0, 0, c.width, c.height); const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; m.anisotropy = 16; return m; };
  /* Cut-out letters that stand up by themselves, a third of an inch thick */
  function standing(text, size) {
    const g = new T.Group(), one = words(text, size, 0, 0, 0), layers = 8, sides = new Map(), side = (m) => sides.get(m) || sides.set(m, Object.assign(m.material.clone(), { map: tinted(m.material.map) })).get(m); g.wide = one.wide; g.words = one.children.map(() => []);
    one.children.forEach((m, i) => { m.material.alphaTest = 0.5; m.material.transparent = false; m.material.depthWrite = true; m.material.roughness = 0.5; for (let k = 0; k < layers; k++) { const c = m.clone(); if (k) { c.material = side(m); } c.position.z = -k * 0.05; c.castShadow = c.receiveShadow = true; g.add(c); g.words[i].push([c, m.position.y]); } });
    g.show = (t, times) => g.words.forEach((list, i) => { const k = seg(t, times[i], times[i] + 0.3), s = k <= 0 ? 0.001 : 1 + Math.exp(-k * 5) * Math.cos(k * 9) * -1; list.forEach(([m, y]) => { m.visible = k > 0; m.scale.set(1, s, 1); m.position.y = y * s; }); });
    return g;
  }

  /* ---------------------------------------------------------------- the whole pantry */
  const W = 104, D = 14, FLOORS = [35.2, 23.8, 12.4, 1], TALL = [14.8, 10.5, 10.5, 10.5];
  function pantry(map) {
    const scene = new T.Scene(), s = { scene, strips: [], items: [] }; s.rig = FilmCamera.rig(scene, map);
    FLOORS.forEach((f, i) => { const r = P.room(W, TALL[i], D, P.PAINT.pine, { shade: false, board: 5.2 }); r.position.y = f; r.children[0].castShadow = true; const b = P.board(W, 0.9, D, 1, i); b.position.y += f; scene.add(r, b); });
    const face = (w, h, x, y, color) => { const m = new T.Mesh(new T.BoxGeometry(w, h, 1), P.skin(new T.MeshStandardMaterial({ color, roughness: 0.6, envMapIntensity: 0.5 }), { key: "paint" })); m.position.set(x, y, -0.35); m.receiveShadow = m.castShadow = true; scene.add(m); return m; };
    face(W + 80, 24, W / 2, -11.9, 0x37ca90); face(W + 80, 20, W / 2, 60, 0x23272c); face(40, 49.9, -20, 25.05, 0x23272c); face(40, 49.9, W + 20, 25.05, 0x23272c);
    const tag = (s.tag = words("Know what you have. Cook what you love!", 4.1, 0, -5.95, 0.2)); tag.position.x = (W - tag.wide) / 2; scene.add(tag);

    s.liners = FLOORS.slice(1).map((f, i) => { const l = P.liner(W - 1.4, 12.8); l.position.set(W / 2, f, 0.02); scene.add(l); s.strips.push(l.strip); l.strip.reach = 8; return l; });
    makeSign(s, 74, W / 2, FLOORS[0]);

    /* What goes where once it's tidy */
    const plan = [
      "oil syrup jarPasta jarOats jarPeas jarBeans jarPasta jarTomato jarLentils coffee rice rice rice coffee jarTomato jarOats jarHoney jarJam jarPeanut jarPasta jarPeas jarBeans oil soy",
      "loops pancake crackers flour cans cookies spaghetti tea potato fruitcake cans sugar crackers pancake loops chips",
      "cans flour tuna loops cans crackers coffee onion cans pancake sugar cans spaghetti cookies flour cans"
    ];
    const CANS = ["chickpeas", "tomatoes", "corn", "soup"], size = (n) => (n === "cans" ? { w: 8.5, h: 7.3 } : P.make(n).userData.size), list = []; let cc = 0;
    plan.forEach((row, r) => { let names = row.split(" "); const sum = () => names.reduce((n, k) => n + size(k).w, 0); while (sum() + names.length * 0.35 > W - 3) names.splice(names.length - 2, 1); const gap = (W - 3 - sum()) / names.length; let x = 1.5 + gap / 2;
      names.forEach((n) => { const w = size(n).w; if (n === "cans") { cc++; for (let l = 0; l < 2; l++) for (let i = 0; i < 3; i++) list.push({ name: CANS[(i + l + cc) % 4], row: r + 1, x: x + 1.42 + i * 2.82, y: l * 3.62 }); } else list.push({ name: n, row: r + 1, x: x + w / 2, y: 0 }); x += w + gap; }); });

    /* And before */
    const rnd = P.random(47), rice = list.filter((i) => i.name === "rice"), potato = list.find((i) => i.name === "potato"), rest = list.filter((i) => !rice.includes(i) && i !== potato);
    list.forEach((i) => (i.size = P.make(i.name).userData.size));
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const spread = (pool, back) => { for (let r = 1; r <= 3; r++) { const mine = pool.filter((_, i) => i % 3 === r - 1), slack = (W - 4 - mine.reduce((n, i) => n + i.size.w, 0)) / (mine.length + 1); let x = 2 + slack;
      mine.forEach((it) => { const round = it.size.round && it.size.h < 5.4 && !it.name.startsWith("jar"), lie = !back && round && rnd() < 0.42, lean = lie ? 0 : (rnd() - 0.5) * (back ? 0.3 : 0.12), turn = (rnd() - 0.5) * (back ? 0.9 : 1.4) + (lie ? rnd() * 2.6 - 1.3 : 0);
        it.from = { row: r, x: x + it.size.w / 2 + (rnd() - 0.5) * Math.max(0.3, Math.abs(slack)), y: lie ? it.size.w / 2 : Math.abs(Math.sin(lean)) * it.size.w * 0.5, z: (back ? -9.4 : -3.4) + (rnd() - 0.5) * 2, turn, lean: lie ? Math.PI / 2 : lean }; x += it.size.w + slack; }); } };
    spread(rest.filter((i) => i.size.h > 4.6), true); spread(rest.filter((i) => i.size.h <= 4.6), false);
    rice.forEach((it, i) => (it.from = { row: 2, x: [63.5, 68.6, 73.6][i], y: 0, z: [-7.4, -8.6, -7.8][i], turn: [0.14, -0.1, -0.2][i], lean: [0.03, -0.04, 0.05][i] }));
    potato.from = { row: 2, x: 40, y: 0, z: -3.2, turn: 0.1, lean: 0 };
    rest.forEach((it) => { const f = it.from; if (f.row !== 2) return; if (f.x > 58.5 && f.x < 79) { f.x = f.x < 69 ? 58.2 - (69 - f.x) * 0.25 : 79.6 + (f.x - 69) * 0.25; if (it.size.h > 4.6) f.z = -10.6; } });
    /* Nothing in front of the potato */
    const near = rest.filter((i) => i.from.row === 2 && i.size.h <= 4.6 && i.from.x < 58.5).sort((a, b) => a.from.x - b.from.x), left = (i) => (i.from.lean > 1 ? i.size.h : i.size.w / 2 + 0.2), right = (i) => (i.from.lean > 1 ? 0.5 : i.size.w / 2 + 0.2);
    let edge = 43.1; near.filter((i) => i.from.x >= 40).forEach((i) => { if (i.from.lean > 1) i.from.turn *= 0.3; i.from.x = Math.max(i.from.x, edge + left(i)); edge = i.from.x + right(i); if (edge > 60.2) { i.from.x = 94; i.from.z = -4; edge = 0; } });
    edge = 37; near.filter((i) => i.from.x < 40).reverse().forEach((i) => { if (i.from.lean > 1) i.from.turn *= 0.3; i.from.x = Math.min(i.from.x, edge - right(i)); edge = i.from.x - left(i); });
    list.forEach((it, i) => { it.object = P.make(it.name); if (it.name === "potato") { it.object.userData.eyes = it.object.children[1]; s.potato = it; } scene.add(it.object); const r = P.random(i * 13 + 5); it.delay = (Math.abs(it.x - 68) / 68) * 0.42 + r() * 0.24; it.spin = (r() - 0.5) * 2.2; it.out = 3 + r() * 7; });
    s.items = list; s.rice = rice;
    s.pose = (t) => list.forEach((it) => { // t: seconds since the lights came on
      const k = clamp((t - 0.16 - it.delay) / 1.32), a = it.from, e = land(k), sl = ease(k), up = Math.sin(Math.PI * k), y0 = FLOORS[a.row] + a.y, y1 = FLOORS[it.row] + it.y + 0.9;
      it.object.position.set(mix(a.x, it.x, sl), mix(y0, y1, e) + up * 0.9, mix(a.z, -5.4, sl) + up * (it.out + 7)); it.object.rotation.set(up * 0.25, mix(a.turn, 0, e) + up * it.spin, mix(a.lean, 0, e) + up * it.spin * 0.2); });
    return s;
  }

  function makeSign(s, wide, x, floor) {
    const { word, strokes: letters } = P.logo, strokes = word.split("M").filter((q) => q.trim()).map((q) => "M" + q), path = document.createElementNS("http://www.w3.org/2000/svg", "path"), sign = new T.Group(), R = 21; let k = 0;
    s.letters = letters.map((count) => { const parts = new P.Parts(); for (let i = 0; i < count; i++) { path.setAttribute("d", strokes[k++]); const long = path.getTotalLength(), steps = Math.max(8, Math.round(long / 9)), pts = []; for (let j = 0; j <= steps; j++) { const p = path.getPointAtLength((long * j) / steps); pts.push(V(p.x - 704, 822.5 - p.y, 0)); } parts.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, "catmullrom", 0.35), steps * 2, R, 22, false), {}); [pts[0], pts[pts.length - 1]].forEach((p) => parts.add(new T.SphereGeometry(R, 22, 16), {}, P.move(p.x, p.y, p.z))); }
      const on = { value: 0 }, mat = P.skin(new T.MeshStandardMaterial({ color: 0xe9efe9, roughness: 0.3, envMapIntensity: 0.6 }), { key: "tube", uniforms: { uOn: on }, head: "uniform float uOn;", light: `float core = pow(clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 1.6); totalEmissiveRadiance += mix(vec3(0.01, 0.5, 0.2), vec3(0.75, 1.7, 1.15), core) * uOn; reflectedLight.indirectDiffuse *= 1.0 - uOn * 0.8; reflectedLight.directDiffuse *= 1.0 - uOn * 0.8;` });
      const m = new T.Mesh(parts.build(), mat); m.castShadow = true; sign.add(m); return on; });
    const u = wide / 1361; sign.scale.setScalar(u); sign.position.set(x, floor + 20 * u, 1.2); s.scene.add(sign);
    const glow = (s.neon = { power: 0, write(at, g) { at.set(x - wide * 0.44, x + wide * 0.44, floor + 6, -2.5); g.set(0.12 * this.power, 1.05 * this.power, 0.48 * this.power, 11); } }); s.strips.push(glow);
  }

  /* ---------------------------------------------------------------- one shelf over a counter */
  const COUNTER = -9.4, WALL = -14;
  const JARS = [["pasta", "jarPasta"], ["oats", "jarOats"], ["beans", "jarBeans"], ["rice", "jarRice"], ["tomato", "jarTomato"]];
  const GRAIN = { beans: [0x34313a, 0.17, 1.5], rice: [0xf7efdd, 0.052, 3] };
  function shelf(map) {
    const scene = new T.Scene(), s = { scene, strips: [] }; s.rig = FilmCamera.rig(scene, map);
    const wall = new T.Mesh(new T.PlaneGeometry(200, 60).translate(100, 30, -D), P.wallMaterial(new T.Color(0x9fe0c0), new T.Vector3(200, 60, D), { board: 3.4 })); wall.position.set(-100, COUNTER, 0); wall.receiveShadow = wall.castShadow = true; scene.add(wall);
    const oak = P.board(200, 1.1, D + 0.9, 1, 2); oak.position.x = 0; oak.position.z = 0.9 - (D + 0.9) / 2; scene.add(oak);
    const top = new T.Mesh(new T.RoundedBoxGeometry(220, 1.4, 50, 3, 0.2), P.skin(new T.MeshStandardMaterial({ color: 0xe6e9e4, roughness: 0.32, envMapIntensity: 0.6 }), { key: "paint" })); top.position.set(0, COUNTER - 0.7, 11); top.receiveShadow = top.castShadow = true; scene.add(top);
    const front = P.drawers(200, 20, 1, 4, 1, 0x37ca90); front.position.set(-100, COUNTER - 21.4, 35); scene.add(front);

    const liner = (s.liner = P.liner(24, 13)); liner.position.set(0, 0, 0.6); scene.add(liner); s.strips.push(liner.strip);
    const write = liner.strip.write.bind(liner.strip); liner.strip.write = (at, glow) => { write(at, glow); glow.x *= 0.5; glow.y *= 0.5; glow.z *= 0.5; };
    const sizes = JARS.map(([, n]) => P.make(n).userData.size), gap = (24 - 1.9 - sizes.reduce((n, q) => n + q.w, 0)) / 4; let x = -11.05;
    s.jars = JARS.map(([id, n], i) => { const o = P.make(n, { loose: true, around: 96 }); scene.add(o); const home = V(x + sizes[i].w / 2, 0.9, -4.7); x += sizes[i].w + gap; o.setLevel && o.setLevel(START[id]); const j = { id, o, home, H: o.userData.size.h, w: sizes[i].w, level: START[id], face: -home.x * 0.012 };
      j.heap = o.children.find((c) => c !== o.lid && c.isMesh && (c.material === P.fillMaterial || (id === "tomato" && c !== o.children[0] && c.material === P.sheetMaterial)));
      if (GRAIN[id]) { const [color, r, long] = GRAIN[id], m = new T.InstancedMesh(new T.CapsuleGeometry(r, r * (long - 1) * 2 + 0.001, 6, 10), P.skin(new T.MeshStandardMaterial({ color, roughness: 0.5, envMapIntensity: 0.4 }), { key: "plain" }), id === "rice" ? 1300 : 190); m.frustumCulled = false; m.castShadow = true; m.visible = false; scene.add(m); j.stream = m; } return j; });

    /* The pot, the bowl and the watcher */
    const pot = new P.Parts(), R = 4.7, H = 4, prof = [[0.001, 0], [R - 0.9, 0], [R - 0.35, 0.2], [R, 0.9], [R + 0.06, H - 0.1], [R + 0.16, H], [R + 0.02, H + 0.08], [R - 0.22, H], [R - 0.26, 1], [R - 0.8, 0.4], [0.001, 0.4]];
    pot.add(P.lathe(prof, 110), { color: P.PAINT.orange, rough: 0.2 }); pot.add(new T.CylinderGeometry(R - 0.27, R - 0.27, 0.05, 80), { color: 0xb5b0a0, rough: 0.12 }, P.move(0, H - 1.2, 0));
    [-1, 1].forEach((k) => pot.add(new T.TorusGeometry(0.85, 0.22, 14, 32, Math.PI), { color: P.PAINT.orange, rough: 0.2 }, P.move(k * (R + 0.02), H - 1, 0, Math.PI / 2, 0, -k * Math.PI / 2)));
    s.pot = P.solid(pot, R * 2, H, R * 2); s.pot.position.set(0, COUNTER, 8.5); scene.add(s.pot);
    s.bowl = dinner(); s.bowl.position.set(0, COUNTER, 9); scene.add(s.bowl);
    s.potato = P.make("potato"); s.potato.userData.eyes = s.potato.children[1]; scene.add(s.potato);
    s.steam = steam(); s.steam.position.set(0, COUNTER, 9); scene.add(s.steam);

    s.phone = phone(); scene.add(s.phone); s.prop = P.make("soup"); scene.add(s.prop);
    s.standPhone = (x, y, z, ry, k = 1) => { s.phone.scale.setScalar(k); s.phone.position.set(x, y, z); s.phone.rotation.set(-0.2, ry, 0, "YXZ"); s.prop.position.set(x - Math.sin(ry) * 2.7 * k, y, z - Math.cos(ry) * 2.7 * k); };

    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(15), 3)); g.setAttribute("glow", new T.BufferAttribute(new Float32Array([1, 0.16, 0.16, 0.16, 0.16]), 1)); g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
    s.beam = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uPower: { value: 0 } }, vertexShader: "attribute float glow; varying float vGlow; void main() { vGlow = glow; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "uniform float uPower; varying float vGlow; void main() { gl_FragColor = vec4(vec3(0.03, 0.62, 0.24) * vGlow * vGlow * uPower, 1.0); }" })); s.beam.frustumCulled = false; s.beam.renderOrder = 6; scene.add(s.beam);

    /* A kitchen window, far off to the left. Only its light gets in. */
    const block = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); s.window = new T.Group();
    const bar = (w, h, x, y) => { const m = new T.Mesh(new T.BoxGeometry(w, h, 0.8), block); m.position.set(x, y, 0); m.castShadow = true; s.window.add(m); };
    const ww = 46, wh = 34; bar(300, 200, 0, wh / 2 + 100); bar(300, 200, 0, -wh / 2 - 100); bar(200, 300, -ww / 2 - 100, 0); bar(200, 300, ww / 2 + 100, 0); bar(1.3, wh, -ww / 6, 0); bar(1.3, wh, ww / 6, 0); bar(ww, 1.3, 0, 0); scene.add(s.window);
    s.sunAt = (from, x, y) => { const d = from.clone().normalize(); s.window.position.set(x, y, WALL).addScaledVector(d, 104); s.window.lookAt(x, y, WALL); };

    const wz = WALL + 0.06;
    s.say = { shelf: words("A smart liner for the shelves you already have.", 2.0, 0, 9.4, wz), scan: words("It reads what goes in.", 2.1, 0, 11.1, wz), cook: words("It weighs what comes out.", 2.35, 0, 9.7, wz), days: words("And it says what to use first.", 1.75, 0, 9.6, wz), dinner: standing("That's dinner.", 1.42) };
    Object.values(s.say).forEach((q) => scene.add(q));
    s.jarAt = (j, inn, pour) => jarAt(s, j, inn, pour); return s;
  }
  const START = { pasta: 0.86, oats: 0.72, beans: 0.86, rice: 0.52, tomato: 0.92 };

  function jarAt(s, j, inn, pour) {
    const { o, home, H } = j; o.visible = inn > 0; if (j.stream) j.stream.visible = false; if (!o.visible) return;
    const p = home.clone(); let tilt = 0, turn = j.face, pop = 0;
    if (inn < 1) { const a = out(seg(inn, 0, 0.42)), x = ease(seg(inn, 0.5, 0.84)), z = ease(seg(inn, 0.62, 0.96)), from = V(19, 6.5, 11), lens = V(2.4, 2.6, 5.6);
      p.set(mix(mix(from.x, lens.x, a), home.x, x), mix(mix(from.y, lens.y, a), home.y, ease(seg(inn, 0.8, 1))) + Math.sin(Math.PI * seg(inn, 0.5, 1)) * 0.9, mix(mix(from.z, lens.z, a), home.z, z)); tilt = -0.25 * (1 - a) + 0.12 * Math.sin(Math.PI * seg(inn, 0.42, 0.9)); turn = mix(1.2 * (1 - a), j.face, x); }
    if (pour > 0 && pour < 1) { const go = ease(seg(pour, 0, 0.32)) * (1 - ease(seg(pour, 0.74, 1))), tip = ease(seg(pour, 0.2, 0.42)) * (1 - ease(seg(pour, 0.68, 0.86))), way = j.id === "beans" ? -1 : 1; tilt = way * tip * 2.0;
      const mouth = V(way * 0.7, COUNTER + 7.6, 8.5), over = [mouth.x + Math.sin(tilt) * H, mouth.y - Math.cos(tilt) * H], high = [mouth.x + way * H * 0.6, mouth.y - 0.2];
      p.x = mix(home.x, mix(high[0], over[0], tip), go); p.y = mix(home.y, mix(high[1], over[1], tip), go) + Math.sin(Math.PI * seg(pour, 0, 0.3)) * 1.6 + Math.sin(Math.PI * seg(pour, 0.76, 1)) * 1.4; p.z = mix(home.z, mouth.z, go); turn = mix(j.face, 0, go); pop = ease(seg(pour, 0.04, 0.2)) * (1 - ease(seg(pour, 0.86, 0.98))); flow(j, seg(pour, 0.36, 0.76), mouth, way); }
    o.position.copy(p); o.rotation.set(0, turn, tilt); o.lid.visible = pop < 0.96; o.lid.position.y = pop * 2.4; o.lid.scale.setScalar(1 - pop * 0.5);
    if (j.heap) j.heap.position.y = 0.07 + Math.abs(Math.sin(tilt)) * Math.max(0, (H - 1.4) * (1 - j.level)) * 0.85;
  }
  function flow(j, t, mouth, way) {
    const m = j.stream; if (!m || t <= 0 || t >= 1) return; const n = m.count, at = new T.Object3D(), r = P.random(j.id.length * 7), thin = j.id === "rice" ? 0.62 : 0.95; m.visible = true;
    for (let k = 0; k < n; k++) { const aa = r() * 6.283, rr = Math.sqrt(r()) * 0.5, c = r(), start = ((k + c * 9) / (n + 9)) * 0.7, q = (t - start) / 0.3, a = 0.5 + Math.cos(aa) * rr, b = 0.5 + Math.sin(aa) * rr; if (q < 0 || q > 1) at.position.set(0, -999, 0); else at.position.set(mouth.x + (a - 0.5) * thin * (1 + q) - way * q * 0.8, mouth.y - q * q * 4.9 - q * 0.3 + (c - 0.5) * 0.5 + 0.2, mouth.z + (b - 0.5) * thin * (1 + q)); at.rotation.set(a * 6 + q * 5, b * 6, c * 6 + q * 4); at.updateMatrix(); m.setMatrixAt(k, at.matrix); }
    m.instanceMatrix.needsUpdate = true;
  }

  /* Penne in tomato sauce, in a white bowl */
  function dinner() {
    const g = new T.Group(), b = new P.Parts(), side = [[0.001, 0], [2.2, 0], [2.3, 0.12], [2.25, 0.35], [3.4, 0.95], [4.5, 2.1], [5.0, 3.0], [5.02, 3.1], [4.92, 3.14], [4.82, 3.02], [4.3, 2.2], [3.2, 1.2], [0.001, 0.8]];
    b.add(P.lathe(side, 120), { color: 0xf4f3ee, rough: 0.16 }); const bowl = P.solid(b, 10, 3.1, 10); g.add(bowl);
    const lump = (x, z) => { const r = Math.hypot(x, z) / 4.35; return 2.35 + 1.75 * Math.max(0, 1 - r * r) + 0.13 * Math.sin(x * 2.1 + 1) * Math.cos(z * 1.7); };
    const rings = new T.RingGeometry(0.01, 4.2, 90, 26); rings.rotateX(-Math.PI / 2); const Q = rings.attributes.position; for (let i = 0; i < Q.count; i++) Q.setY(i, Math.max(2.12, lump(Q.getX(i), Q.getZ(i)) - 0.3) + 0.1 * Math.sin(Q.getX(i) * 5) * Math.sin(Q.getZ(i) * 4.4)); rings.computeVertexNormals();
    const sauce = new T.Mesh(rings, P.skin(new T.MeshStandardMaterial({ color: 0xb0220a, roughness: 0.22, envMapIntensity: 0.8 }), { key: "plain" })); sauce.receiveShadow = true; g.add(sauce);
    /* one ridged tube, cut on the slant */
    const ro = 0.36, ri = 0.25, L2 = 0.98, tube = P.lathe([[ri, -L2], [ro - 0.02, -L2], [ro, -L2 + 0.02], [ro, -L2 + 0.02], [ro, L2 - 0.02], [ro, L2 - 0.02], [ro - 0.02, L2], [ri, L2], [ri, L2], [ri, -L2 + 0.001]], 80), TP = tube.attributes.position; for (let i = 0; i < TP.count; i++) { const x = TP.getX(i), z = TP.getZ(i), q = Math.hypot(x, z), k = q > ri + 0.05 ? 1 + 0.028 * Math.cos(Math.atan2(z, x) * 16) : 1; TP.setXYZ(i, x * k, TP.getY(i) + x * 0.95, z * k); } tube.computeVertexNormals(); tube.rotateX(Math.PI / 2);
    const n = 118, m = new T.InstancedMesh(tube, P.skin(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.27, envMapIntensity: 0.8 }), { key: "plain" }), n), r = P.random(21), at = new T.Object3D(), c = new T.Color();
    for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt((i + r()) / n) * 3.4, x = Math.cos(a) * d, z = Math.sin(a) * d; at.position.set(x, lump(x, z) - 0.1 + r() * 0.32, z); at.rotation.set((r() - 0.5) * 0.6, r() * 6.283, r() * 6); at.updateMatrix(); m.setMatrixAt(i, at.matrix); c.set(0xf0b04a).lerp(new T.Color(0xd2470f), 0.12 + r() * 0.55); m.setColorAt(i, c); }
    m.castShadow = m.receiveShadow = true; g.add(m);
    /* A basil sprig: leaves grow out from the middle, folded along the rib */
    const leaf = new T.PlaneGeometry(1, 1, 16, 26), L = leaf.attributes.position, tint = [], dark = new T.Color(0x1f7a22), pale = new T.Color(0x86c45a), q = new T.Color();
    for (let i = 0; i < L.count; i++) { const v = L.getY(i) + 0.5, side = L.getX(i) * 2, w = 0.62 * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.78)), 0.8) * (1 - 0.25 * v), vein = Math.abs(((v * 5 - Math.abs(side) * 0.9) % 1 + 1) % 1 - 0.5); L.setXYZ(i, side * w, 0.34 * Math.abs(side) * w + 0.34 * Math.sin(v * 2.3) - 0.28 * v * v * v + 0.018 * Math.sin(vein * 6.28) - 0.12 * Math.pow(Math.abs(side), 4) * w, -v * 1.75); q.copy(dark).lerp(pale, Math.max(1 - seg(Math.abs(side), 0.02, 0.12), 0.28 * (1 - seg(vein, 0, 0.12)))); tint.push(q.r, q.g, q.b); }
    leaf.setAttribute("color", new T.Float32BufferAttribute(tint, 3)); leaf.computeVertexNormals();
    const green = P.skin(new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.42, side: T.DoubleSide, envMapIntensity: 0.6 }), { key: "leaf" });
    [[2.05, 1.25, 0.05], [-1.0, 1.2, 0.12], [0.35, 1.0, 0.42], [-2.5, 0.8, 0.5]].forEach(([ry, k, up]) => { const f = new T.Mesh(leaf, green), arm = new T.Group(); arm.position.set(0.1, lump(0, 0) + 0.34, 0.35); arm.rotation.y = ry; f.rotation.x = up; f.scale.setScalar(k); f.castShadow = f.receiveShadow = true; arm.add(f); g.add(arm); });
    return g;
  }
  function steam() {
    const g = new T.Group(), mat = (seed) => new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, seed: { value: seed }, k: { value: 1 } }, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform float t, seed, k; varying vec2 vUv; float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1)) + seed) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() { vec2 p = vUv; p.x += (n(vec2(p.y * 2.2 - t * 0.5, seed)) - 0.5) * 0.34 * p.y; p.x += (n(vec2(p.y * 5.0 - t * 0.9, seed + 3.0)) - 0.5) * 0.16 * p.y; float v = n(vec2(p.x * 5.0, p.y * 3.4 - t * 0.75)) * 0.65 + n(vec2(p.x * 9.0 + 4.0, p.y * 6.5 - t * 1.2)) * 0.35; float a = smoothstep(0.42, 0.85, v) * smoothstep(0.0, 0.16, p.y) * pow(1.0 - p.y, 1.5) * smoothstep(0.5, 0.12, abs(p.x - 0.5)); gl_FragColor = vec4(vec3(1.0, 0.98, 0.94), a * 0.3 * k); }` });
    [[-1.2, 0.5, 1], [1.1, -0.5, 7], [0, -1.6, 13]].forEach(([x, z, q]) => { const m = new T.Mesh(new T.PlaneGeometry(6.5, 11), mat(q)); m.position.set(x, 8.8, z); m.renderOrder = 8; g.add(m); }); g.play = (t, k) => g.children.forEach((m) => { m.material.uniforms.t.value = t; m.material.uniforms.k.value = k; }); return g;
  }

  /* The phone, with the app drawn on it */
  function phone() {
    const g = new T.Group(), p = new P.Parts(), w = 4.3, h = 8.9; p.add(new T.RoundedBoxGeometry(w, h, 0.42, 6, 0.2), { color: 0x14171a, rough: 0.3 }, P.move(0, h / 2, 0)); g.add(P.solid(p, w, h, 0.42));
    const c = document.createElement("canvas"); c.width = 860; c.height = 1800; const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 16;
    const m = new T.Mesh(new T.PlaneGeometry(w - 0.26, h - 0.26), new T.MeshBasicMaterial({ map, transparent: true })); m.position.set(0, h / 2, 0.216); g.add(m); let was = ""; g.screen = m;
    g.app = (s) => { const key = JSON.stringify(s); if (key === was) return; was = key; const q = c.getContext("2d"), cw = c.width, ch = c.height; q.clearRect(0, 0, cw, ch); q.save(); q.beginPath(); q.roundRect(0, 0, cw, ch, 78); q.clip(); q.fillStyle = "#ffffff"; q.fillRect(0, 0, cw, ch); q.fillStyle = s.amber ? "#f49e0b" : "#37ca90"; q.fillRect(0, 0, cw, 640);
      const say = (t, x, y, f, col, right) => { q.font = f; q.fillStyle = col; q.textAlign = right ? "right" : "left"; q.letterSpacing = /Poppins/.test(f) ? "-2px" : "0px"; q.fillText(t, x, y); };
      say(s.title, 62, 172, "700 84px Poppins", INK); say("Day " + s.day, cw - 62, 166, "600 50px Poppins", INK, true); s.note.forEach((l, i) => say(l, 62, 330 + i * 122, "800 108px Poppins", INK));
      s.rows.forEach((r, i) => { const y = 760 + i * 206; if (y > ch) return; say(r.name, 62, y, "600 62px Poppins", INK); say(r.right, cw - 62, y, "600 54px Inter", r.soon ? "#8a5200" : "#5d666e", true); q.fillStyle = "#dde5e1"; q.beginPath(); q.roundRect(62, y + 40, cw - 124, 34, 9); q.fill(); if (r.left > 0) { q.fillStyle = r.soon || r.left < 0.25 ? "#f49e0b" : "#37ca90"; q.beginPath(); q.roundRect(62, y + 40, Math.max(18, (cw - 124) * r.left), 34, 9); q.fill(); } }); q.restore(); map.needsUpdate = true; };
    return g;
  }

  /* ---------------------------------------------------------------- the eight shots */
  const day = (k = 1, more = {}) => ({ sunFrom: V(-0.42, 0.72, 1.15), sunSize: 0.1, sunColor: new T.Color(1, 0.93, 0.82), sun: 2.5 * k, sky: mix(0.006, 1.9, k), skyColor: new T.Color(0.86, 0.95, 1), env: mix(0.012, 0.42, k), glass: Math.max(0.03, k), torch: 0, torchFrom: V(0, 0, 60), torchAt: V(0, 0, 0), torchWide: 0.1, ...more });
  const NAMES = { pasta: "Pasta", oats: "Oats", beans: "Black beans", rice: "Rice", tomato: "Tomato sauce" };

  /* When each jar lands, on the beat */
  const LAND = JARS.map((_, i) => CUT.scan + B * (i + 1.5)), LONG = 1.3;
  const POUR = { beans: [15.1, 16.95], rice: [16.35, 18.3] }, AMBER = CUT.days + B * 3, SIGN = CUT.sign + B * 3;

  function build(map) {
    const A = pantry(map), S = shelf(map), eyes = (o, x, y, shut = 1) => { const e = o.userData.eyes; e.children.forEach((c, i) => i % 2 && c.position.set((i === 1 ? -0.42 : 0.42) + x * 0.13, 1.62 + y * 0.12, 1.33)); e.scale.y = shut; e.position.y = (1 - shut) * 1.62; };
    const blink = (t, ...at) => at.reduce((k, b) => Math.min(k, 1 - 0.93 * Math.sin(Math.PI * seg(t, b, b + 0.16))), 1);
    [A, S].forEach((s) => { s.scene.environment = map.env; s.scene.background = new T.Color(0x000000); });

    const inPantry = (t) => {
      const on = t - CUT.on, end = t >= CUT.sign; const s = { ...A, box: { at: V(W / 2, 20, -4), r: 66 }, bloom: 0.09, expo: 1, fov: 33, lens: 0.3 };
      A.pose(end ? 99 : on); A.tag.visible = true; A.tag.children.forEach((m) => (m.material.opacity = 1));
      let lit = end ? 1 - seg(t, CUT.off, CUT.off + 0.07) : out(seg(on, 0, 0.32));
      A.liners.forEach((l, i) => { const k = end ? 1 : ease(seg(on, 0.3 + i * 0.12, 0.95 + i * 0.12)); l.visible = k > 0.001; l.position.x = mix(-W * 0.52, W / 2, k); l.strip.power = end ? 0.85 * lit : seg(on, 0.3 + i * 0.12, 0.42 + i * 0.12) * mix(1.3, 0.85, seg(on, 1, 2)); l.strip.sweep = 1; l.strip.update(); l.strip.halo.material.uniforms.uColor.value.multiplyScalar(0.3); });
      A.letters.forEach((l, i) => { const u = t - (SIGN + [0, 0.42, 0.18, 0.58, 0.3, 0.5, 0.08, 0.66, 0.36][i] * 0.55); l.value = u < 0 ? 0 : u > 0.3 ? 1 : Math.sin(u * 61) > 0.1 ? 0.85 : 0.12; }); A.neon.power = (A.letters.reduce((n, l) => n + l.value, 0) / 9) * mix(1.9, 0.55, lit);
      if (!end && on < 0) { // the flashlight
        const [bx, by, wide] = keys(t, [[0.5, 24, 28, 7.6], [1.35, 33, 27.5, 7.6], [2.15, 40.2, 14.4, 6.2], [2.95, 40.4, 14.5, 6.2], [3.55, 52, 26.5, 7.6], [4.25, 63.4, 14.9, 4.6], [4.72, 63.6, 14.9, 4.6], [4.98, 68.6, 14.9, 4.6], [5.34, 68.7, 14.9, 4.6], [5.58, 73.4, 14.9, 4.8], [5.86, 73.2, 14.9, 4.8], [6.12, 68.8, 15.2, 10.5]]);
        const [ex, ey, ez] = keys(t, [[0, 36, 20.5, 60], [2.2, 41, 18.5, 47], [3, 41.5, 18.5, 46], [4.3, 66, 16.2, 44], [6.25, 68.6, 15.6, 34]]), hum = Math.sin(t * 2.3) * 0.25;
        const power = t < 0.5 ? 0 : t < 0.62 ? (Math.sin(t * 160) > 0 ? 0.7 : 0.1) : 1;
        s.eye = V(ex, ey + 1.5, ez); s.at = V(ex + (bx - ex) * 0.1, ey - 0.6 + (by - ey) * 0.06, -6); s.focus = ez + 6; s.lens = 0.5;
        s.light = day(0, { torch: 13 * power, torchFrom: V(mix(ex, bx, 0.3) + 7, ey - 7, 42), torchAt: V(bx + Math.sin(t * 2.9) * 0.18, by + hum, -6), torchWide: Math.atan(wide / 50) }); s.bloom = 0.13;
        const dazzled = seg(t, 1.95, 2.2) * (1 - seg(t, 3.0, 3.25)); eyes(A.potato.object, mix(-0.9, 0, seg(t, 1.2, 2)) + seg(t, 3.05, 3.4) * 1, 0.15 + dazzled * 0.05, blink(t, 1.05, 2.3, 2.55, 3.9)); A.potato.object.userData.eyes.children.forEach((c, i) => c.material.color.setHex(i % 2 ? 0x101214 : 0xf4f1e6).multiplyScalar(i % 2 ? 1 : mix(0.42, 1.1, dazzled)));
        s.write = (g, w, h) => { const line = (text, times, gone) => { g.font = `800 ${h * 0.074}px Poppins`; g.letterSpacing = -h * 0.003 + "px"; g.textBaseline = "alphabetic"; g.fillStyle = "#ffffff"; let x = w * 0.052; text.split(" ").forEach((q, i) => { g.globalAlpha = seg(t, times[i], times[i] + 0.12) * (1 - seg(t, gone, gone + 0.14)); g.fillText(q, x, h * 0.915); x += g.measureText(q + " ").width + h * 0.006; }); g.globalAlpha = 1; };
          line("Somewhere in here, there's rice.", [0.95, 1.12, 1.29, 1.7, 1.87], 4.28); line("Three bags of it.", [4.62, 5.0, 5.55, 5.7], 9); };
        s.black = 1 - seg(t, 0, 0.35); return s;
      }
      A.potato.object.userData.eyes.children.forEach((c, i) => c.material.color.setHex(i % 2 ? 0x101214 : 0xf4f1e6).multiplyScalar(i % 2 || lit > 0.5 ? 1 : 0.5));
      if (!end) { const k = io(seg(on, -0.05, 2.35)); s.eye = V(mix(68.6, 52, k), mix(17.1, 19.5, k), mix(34, 71, k) + seg(on, 1.6, 2.5) * 1.2); s.at = V(mix(68.9, 52, k), mix(15, 17.2, k), -6); s.focus = s.eye.z + 5; s.lens = mix(0.5, 0.25, k); s.light = day(lit, { sun: 2.7 * lit }); eyes(A.potato.object, 0.4, 0.3, 1); return s; }
      const u = t - CUT.sign, k = io(seg(u, 0, 2.7)); s.eye = V(mix(47, 52, k), mix(13, 20.6, k), mix(52, 105.5, k) + u * 0.12); s.at = V(mix(50, 52, k), mix(16, 20.2, k), -5); s.focus = s.eye.z + 3; s.lens = 0.25;
      const dim = 1 - 0.28 * seg(t, SIGN, SIGN + 0.6); s.light = day(lit, { sun: 2.6 * lit * dim, sky: mix(0.004, 1.8 * dim, lit) }); s.bloom = 0.1; eyes(A.potato.object, 0, 0.3, blink(t, 27.6, CUT.off + 0.62, CUT.off + 0.95)); s.black = seg(t, CUT.end - 0.32, CUT.end - 0.02); return s;
    };

    const onShelf = (t, first) => {
      const s = { ...S, box: { at: V(0, -1, 0), r: 34 }, bloom: 0.08, expo: 1, fov: 32, lens: 0.28 }, shot = t < CUT.scan ? "shelf" : t < CUT.cook ? "scan" : t < CUT.days ? "cook" : t < CUT.dinner ? "days" : "dinner", u = t - CUT[shot];
      Object.entries(S.say).forEach(([k, w]) => (w.visible = k === shot)); S.pot.visible = shot === "cook"; S.bowl.visible = S.steam.visible = shot === "dinner"; S.potato.visible = shot === "cook" || shot === "dinner"; S.beam.visible = false; S.liner.position.x = 0; S.phone.visible = S.prop.visible = shot === "cook" || shot === "days";
      let from = V(-0.62, 0.5, 1), wx = 5, wy = 6, dark = 0, warm = 0; const strip = S.liner.strip; strip.set("green"); strip.sweep = 1; strip.power = 0.95;
      const left = { ...START }; if (t > CUT.cook) { Object.entries(POUR).forEach(([id, [a, b]]) => (left[id] = mix(START[id], id === "rice" ? 0.14 : 0.58, seg((t - a) / (b - a), 0.38, 0.74)))); }
      if (t >= CUT.dinner) { left.tomato = 0.2; left.pasta = 0.5; }
      if (first) S.jars.forEach((j) => { if (Math.abs(j.level - left[j.id]) > 0.001) { j.level = left[j.id]; j.o.setLevel(j.level); } });
      S.jars.forEach((j, i) => { const inn = shot === "shelf" ? 0 : shot === "scan" ? clamp((t - (LAND[i] - LONG)) / LONG) : 1, pr = shot === "cook" ? POUR[j.id] : null; jarAt(S, j, inn, pr ? seg(t, ...pr) : 0);
        if (shot === "scan" && inn > 0.3 && inn < 0.62) { const q = S.beam.geometry.attributes.position, o = j.o.position, r = j.w / 2; S.beam.visible = true; q.setXYZ(0, 0, 0.47, 0.7); [[-1, 0.7], [1, 0.7], [1, -0.7], [-1, -0.7]].forEach(([a, b], n) => q.setXYZ(n + 1, o.x + a * r * 0.8, o.y + j.H * 0.42 + b * 1.1, o.z - r * 0.4)); q.needsUpdate = true; S.beam.material.uniforms.uPower.value = Math.sin(Math.PI * seg(inn, 0.3, 0.62)); } });

      if (shot === "shelf") { const k = out(seg(u, 0.12, 1.02)); S.liner.position.x = mix(46, 0, k); const on = ease(seg(u, 1.05, 1.6)); strip.sweep = Math.max(0.02, on); strip.power = on > 0 ? 1.05 : 0; const c = seg(u, 0, 2.5); s.eye = V(mix(-15, -9, ease(c)), mix(6.2, 5.4, c), mix(42, 38, c)); s.at = V(mix(-1.5, 0, c), 3.6, -6); s.focus = 42; S.say.shelf.position.x = -S.say.shelf.wide / 2; S.say.shelf.scale.setScalar(1); S.say.shelf.show(u, [0.1, 0.25, 0.4, 1.0, 1.12, 1.24, 1.4, 1.52, 1.68]); s.fov = 36; }
      if (shot === "scan") { const c = seg(u, 0, 3.75); s.eye = V(mix(-12, 7, ease(c)), mix(3.4, 4.6, c), 27); s.at = V(mix(-0.6, 1.2, c), 4.6, -5); s.focus = mix(27, 31, seg(u, 0.5, 2)); s.lens = 0.34; s.fov = 34; S.say.scan.position.x = -S.say.scan.wide / 2; S.say.scan.show(u, [0.15, 0.4, 1.0, 1.25, 1.5]); }
      if (shot === "cook") { const c = seg(u, 0, 3.75); s.eye = V(mix(13, 6, ease(c)), mix(5.5, 7.5, c), 42); s.at = V(2.2, -0.2, 0); s.focus = 38; s.lens = 0.3; s.fov = 35; S.say.cook.position.x = -12.5; S.say.cook.show(u, [0.15, 0.4, 0.9, 1.15, 1.4]); S.standPhone(13.2, COUNTER, 12, -0.16);
        S.potato.position.set(-10.6, COUNTER, 9.5); S.potato.rotation.y = mix(0.55, 0.2, seg(u, 2.6, 2.9)); eyes(S.potato, mix(1, 0.4, seg(u, 2.6, 2.8)), mix(0.6, 0.2, seg(u, 2.6, 2.8)), Math.min(blink(u, 0.5, 2.6), 1));
        const low = t > POUR.rice[0] + (POUR.rice[1] - POUR.rice[0]) * 0.62; if (first) S.phone.app({ title: "Pantry", day: 1, note: low ? ["Rice is low.", "It's on the", "list."] : t > 16.2 ? ["Black beans,", Math.round(left.beans * 100) + "% left."] : ["You're good."], rows: ["rice", "beans", "tomato", "pasta", "oats"].map((id) => ({ name: NAMES[id], right: Math.round(left[id] * 100) + "%", left: left[id] })) }); }
      if (shot === "days") { const d = seg(u, 0.25, B * 3), turns = d * 2, pan = (turns % 1) * 2 - 1; dark = d > 0 && d < 1 ? Math.pow(Math.sin(turns * Math.PI + Math.PI), 2) : 0; dark = d > 0 && d < 1 ? 1 - Math.pow(Math.abs(Math.cos(turns * Math.PI)), 0.8) : 0; if (d > 0 && d < 1) { const m = ((turns + 0.5) % 1) * 2 - 1; wx = 5 + m * 34; from = V(-0.62 + m * -0.35, 0.5, 1); } warm = d > 0 && d < 1 ? dark * 0.6 : seg(u, 1.9, 2.6) * 0.35;
        const am = t >= AMBER; strip.set(am ? "amber" : "green"); strip.power = am ? 1.25 + 0.35 * Math.exp(-(t - AMBER) * 3) * Math.cos((t - AMBER) * 9) : 0.95; const c = io(seg(u, 1.3, 2.9)); s.eye = V(mix(-3, 9.5, c), mix(5.6, 5.2, c), mix(42, 31, c) - u * 0.25); s.at = V(mix(2, 10.2, c), mix(4.4, 4.9, c), -4); s.focus = mix(44, 35, c); s.fov = 33; s.lens = 0.3;
        S.say.days.position.x = -8.6; S.say.days.show(u, [1.9, 2.0, 2.12, 2.3, 2.42, 2.54, 2.66]); S.standPhone(16, 0, -3, -0.12, 0.9); const dn = d >= 1 ? 2 : Math.floor(turns + 0.5); if (first) S.phone.app({ title: "Pantry", day: 1 + dn, amber: am, note: am ? ["Use the", "tomato sauce", "by Friday."] : ["You're good."], rows: ["tomato", "pasta", "beans", "oats", "rice"].map((id) => ({ name: NAMES[id], right: id === "tomato" && am ? "3 days" : Math.round(left[id] * 100) + "%", left: left[id], soon: id === "tomato" && am })) }); }
      if (shot === "dinner") { const c = seg(u, 0, 2.5); warm = 1; wx = 9; wy = 0; from = V(-0.8, 0.42, 1); s.eye = V(mix(-5, -1.5, ease(c)), mix(4.4, 2.6, c), mix(35, 32, c)); s.at = V(3.1, mix(-6.2, -6.0, c), 5); s.focus = s.eye.distanceTo(V(0, COUNTER + 3, 11)); s.fov = 31; s.lens = 0.4; S.say.dinner.position.set(5.55, COUNTER, 10.5); S.say.dinner.show(u, [0.6, 0.9]); S.steam.play(t, 1); S.potato.position.set(-7.2, COUNTER, 6.4); S.potato.rotation.y = 0.3; const lk = seg(u, 1.25, 1.42); eyes(S.potato, mix(1, 0.05, lk), mix(-0.3, 0.3, lk), blink(u, 1.25, 1.95)); }
      const k = 1 - dark * 0.93; S.sunAt(from, wx, wy); s.light = day(k, { sunFrom: from, sunSize: 0.009, sun: 3.3 * k * (1 - warm * 0.1), sunColor: new T.Color(1, mix(0.93, 0.72, warm), mix(0.82, 0.45, warm)), sky: mix(0.05, mix(2.05, 1.35, warm), k), skyColor: new T.Color(mix(0.86, 1, warm), mix(0.95, 0.9, warm), mix(1, 0.84, warm)) }); return s;
    };

    /* What the soundtrack needs to know */
    mark("click", 0.5); mark("potato", 2.3); [4.3, 4.98, 5.58].forEach((t, i) => mark("bag", t, { i })); mark("lights", CUT.on); A.items.forEach((it) => mark("tidy", CUT.on + 0.16 + it.delay + 1.32 * 0.78, { x: it.x / W, row: it.row, w: it.size.w }));
    mark("slide", CUT.shelf + 0.12); mark("glow", CUT.shelf + 1.05); LAND.forEach((t, i) => { mark("scan", t - LONG * 0.56, { i }); mark("land", t, { i }); }); Object.entries(POUR).forEach(([id, [a, b]]) => { mark("pour", mix(a, b, 0.37), { id, d: (b - a) * 0.36 }); mark("back", b, { id }); }); mark("days", CUT.days + 0.25); mark("amber", AMBER); mark("dinner", CUT.dinner); mark("sign", SIGN); mark("off", CUT.off); mark("blink", CUT.off + 0.62); mark("blink", CUT.off + 0.95); mark("end", CUT.end);
    return (t, first) => (t < CUT.shelf || t >= CUT.sign ? inPantry(t) : onShelf(t, first));
  }
  window.Film = { build, events, CUT, B };
})();
