// Pictures for the app: each jar on its own at every level, and the meals
import { T, Mesh, at, box, turn, lamp } from './things.js'; import { piece, FOOD, jarful } from './food.js'; import { settle, KINDS, rng } from './pack.mjs'; import { start, load, shoot, studio, spot, STORY, GREEN, AMBER } from './jobs.js'; import { print, save } from './pt.js';
const V3 = (x, y, z) => new T.Vector3(x, y, z), arc = (x, y, r, a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + ((a1 - a0) * i) / n) * Math.PI / 180; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });

/* ---------------------------------------------------------------- things on a table */
/* A bowl from its inside radius, depth and rim. floor(d) is the height of its inside. */
export function bowl({ R = 3.4, deep = 1.7, base = 1.5, rim = 0.16, wall = 0.2, foot = 0.22, n = 160 } = {}) {
  const inside = (d) => { const u = Math.max(0, (d - base) / (R - base)); return foot + wall + deep * (u <= 0 ? 0 : 1 - Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(1, u), 2.2)))) * 0.999; };
  const inn = [], out = []; for (let i = 0; i <= 40; i++) { const u = i / 40, d = R * Math.pow(u, 0.72); inn.push([d, inside(d)]); }
  const top = inn[inn.length - 1][1]; for (let i = 0; i <= 26; i++) { const u = i / 26, d = base * 0.98 + (R + rim - base * 0.98) * u; out.push([d, foot + (top - foot) * (1 - Math.sqrt(Math.max(0, 1 - Math.pow(u, 2.2))))]); }
  const pts = [[0, 0.1], [base * 0.8, 0.1], [base * 0.84, 0], [base * 0.96, 0], [base * 0.98, foot * 0.8], ...out.slice(0, -1), ...arc(R + rim / 2, top, rim / 2, -10, 190, 10), ...inn.reverse().slice(1)];
  return { geo: turn(pts, n), floor: inside, top, R };
}
/* A leaf of basil: cupped, with a crease down the middle */
export function leaf(L = 1.3, W = 0.86, cup = 0.22, bend = 0.16, seed = 1) { const nu = 22, nv = 14, pos = [], idx = [], r = rng(seed), ph = r() * 6; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = (j / nv) * 2 - 1, w = (W / 2) * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.82)), 0.85) + 0.012, vein = 0.03 * Math.exp(-((v * 7) ** 2)) + 0.012 * Math.max(0, Math.sin((u * 7 - Math.abs(v) * 1.1) * 6.283)) * Math.min(1, Math.abs(v) * 2);
    pos.push(L * (u - 0.5), cup * v * v * w * 1.4 - bend * Math.pow(u * 2 - 0.9, 2) * L * 0.5 - vein + 0.05 * Math.sin(u * 9 + ph + v * 2) * Math.abs(v), v * w); if (i < nu && j < nv) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
/* A lump of something soft */
const lump = (r, seed, flat = 0.7) => { const g = new T.SphereGeometry(r, 26, 18), p = g.attributes.position, q = rng(seed), a = [q() * 6, q() * 6, q() * 6]; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * Math.sin((x / r) * 2.6 + a[0]) + 0.13 * Math.sin((z / r) * 3.1 + a[1]) + 0.1 * Math.sin((y / r) * 3.7 + a[2]); p.setXYZ(i, x * k, y * k * flat, z * k); } g.computeVertexNormals(); return g; };
const pack = (c, v = 1) => { const k = new T.Color(c), b = (x) => Math.max(0, Math.min(255, Math.round(x * v * 255))); return (b(k.r) | (b(k.g) << 8) | (b(k.b) << 16) | 0xff000000) >>> 0; };
const pose = (p, s = 1) => new T.Matrix4().compose(V3(p[0], p[1], p[2]), new T.Quaternion(p[3], p[4], p[5], p[6]), V3(s, s, s));
/* Drops many pieces of a food on a floor of any shape and gives back where they lie */
const heap = (name, o) => { const t = performance.now(), k = KINDS[name], a = settle({ kind: k.kind, flat: 0.5, steps: 240, ...o }); console.log('heap', name, a.n, 'top', a.high.toFixed(2), 'overlap', a.overlap.toFixed(3), Math.round(performance.now() - t) + ' ms'); return a.list; };
const lay = (m, name, list, mat, { tint, seed = 5, size = 1, low = false } = {}) => { const r = rng(seed), g = piece(name, low), T0 = tint || FOOD[name].tint; list.forEach((p) => m.add(g, mat, pose(p, size * (0.95 + r() * 0.1)), pack(T0[(r() * T0.length) | 0], 0.88 + r() * 0.2))); return m; };
/* The highest thing near a spot, so a leaf can lie on it */
const over = (lists, x, z, r = 0.55) => { let y = 0; lists.forEach(([l, up]) => l.forEach((p) => { if (Math.hypot(p[0] - x, p[2] - z) < r) y = Math.max(y, p[1] + up); })); return y; };

const leaves = (m, basil, lists, spots, up = 0.2) => { const r = rng(spots.length * 7); spots.forEach(([x, z, ry, s], i) => m.add(leaf(1.35, 0.9, 0.26, 0.2, i + 3), basil, at(x, over(lists, x, z, 0.45 * s + 0.1) + 0.1 + (i < 3 ? 0.05 * i : 0), z, (r() - 0.5) * 0.3, ry, (r() - 0.5) * 0.34, s))); };
const wares = (S) => ({ basil: S.mat({ name: 'basil', color: '#3b7a22', color2: '#b5cf95', rough: 0.4, proc: 'rough', bump: 0.12 }), cheese: S.mat({ name: 'cheese', color: '#f3e6bf', rough: 0.5, proc: 'rough', color2: '#f4ead0', bump: 0.3 }), dice: S.mat({ name: 'dice', color: '#b52a12', color2: '#ef8a63', rough: 0.2, f0: 0.045, proc: 'rough', bump: 0.22 }), grain: S.mat({ name: 'soft', color: '#ffffff', rough: 0.34, f0: 0.04 }) });
const sauced = (S, name, food, sauce, much, wet = 0.17) => S.mat({ name, color: food, color2: sauce, rough: 0.4, rough2: wet, proc: 'coat', bump: much });
const chop = (m, mat, lists, many, seed, R, ok = () => true) => { const r = rng(seed); for (let i = 0, k = 0; i < many && k < 900; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * R, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!ok(x, z)) continue; i++; const s = 0.12 + r() * 0.07, g = new T.BoxGeometry(2, 2, 2, 9, 9, 9), p = g.attributes.position, q = [r() * 6, r() * 6, r() * 6]; for (let n = 0; n < p.count; n++) { let a = p.getX(n), b = p.getY(n), c = p.getZ(n); const l = Math.pow(a ** 4 + b ** 4 + c ** 4, 0.25), k = (s / l) * (1 + 0.14 * Math.sin(a * 2.2 + q[0]) + 0.12 * Math.sin(b * 2.6 + q[1] + c)); p.setXYZ(n, a * k * 1.1, b * k * 0.72, c * k * (0.85 + 0.12 * Math.sin(q[2]))); } g.computeVertexNormals(); m.add(g, mat, at(x, over(lists, x, z, 0.24) + s * 0.5, z, (r() - 0.5) * 0.7, r() * 6, (r() - 0.5) * 0.7), pack(['#ffffff', '#ffe3d8', '#ffc9b8'][(r() * 3) | 0], 0.9 + r() * 0.1)); } };
/* A mound of small grains: a solid middle with a loose layer on top */
function mound(m, b, core, { up = 0.75, many = 3400, R = 0, seed = 3 } = {}) { const r0 = R || b.R - 0.1, dome = (d) => b.top - 0.62 + up * (1 - Math.pow(d / r0, 2.2)); const pts = []; for (let i = 0; i <= 24; i++) pts.push([(r0 * i) / 24, dome((r0 * i) / 24)]); m.add(turn(pts, 120), core); const list = heap('rice', { R: r0 + 0.05, H: b.top + up + 0.4, floor: (d) => dome(Math.min(d, r0)) - 0.02, many, seed, steps: 110, spot: (r) => { const a = r() * 6.283, d = Math.sqrt(r()) * (r0 - 0.06); return [Math.cos(a) * d, dome(d) + 0.05 + r() * 0.42, Math.sin(a) * d]; } }); return { list, dome }; }

const MEALS = {
  /* Penne in tomato sauce, with basil and shaved parmesan */
  pasta(S, P, W) {
    const b = bowl({ R: 3.7, deep: 1.45, base: 1.7 }), m = new Mesh().add(b.geo, P.stone), r = rng(12), coat = sauced(S, 'coat', '#e6a24e', '#b8330f', 0.6), all = sauced(S, 'sauce', '#a92a0c', '#b8330f', 1.4, 0.13);
    const list = heap('penne', { R: 3.66, H: 3, floor: b.floor, pull: 0.32, many: 188, seed: 7 }), L = [[list, 0.02]]; lay(m, 'penne', list, coat, { tint: ['#ffffff', '#f4ead9', '#ffe9cf'] }); m.add(turn([[0, 0.95], [2.4, 0.9], [2.9, 0.7]], 96), all);
    for (let i = 0; i < 74; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 3.2, x = Math.cos(a) * d, z = Math.sin(a) * d; m.add(lump(0.12 + r() * 0.2, i, 0.55), all, at(x, over(L, x, z, 0.45) - 0.12 - r() * 0.32, z, r() * 0.6, r() * 6, r() * 0.6)); }
    leaves(m, W.basil, [[list, 0.2]], [[-0.55, 0.2, 0.4, 1.05], [0.5, 0.12, 2.5, 1.15], [0.05, -0.7, 4.3, 0.95], [1.9, 1.5, 1.2, 0.66], [-2.1, 1.3, 5.5, 0.6]]);
    for (let i = 0; i < 34; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 2.7, x = Math.cos(a) * d, z = Math.sin(a) * d; m.add(box(0.16 + r() * 0.3, 0.02, 0.1 + r() * 0.14, 0.009, 1), W.cheese, at(x, over([[list, 0.2]], x, z, 0.26) + 0.02, z, (r() - 0.5) * 1, r() * 6, (r() - 0.5) * 1)); } return m; },
  /* White rice with a heap of black beans, tomato and herbs */
  bowls(S, P, W) {
    const b = bowl({ R: 3.3, deep: 2, base: 1.3 }), m = new Mesh().add(b.geo, P.stoneDark), core = S.mat({ name: 'riceCore', color: '#e4dcc8', rough: 0.6 }), { list, dome } = mound(m, b, core); lay(m, 'rice', list, W.grain, { low: true, tint: ['#f3e9d2', '#f6eedb', '#ece0c4', '#f8f2e4'] });
    const inside = (x, z) => x > 0.35 + 0.35 * Math.sin(z * 1.1) && Math.hypot(x, z) < 2.95, beans = heap('beans', { R: 3.1, H: 4, floor: (d) => dome(d) + 0.1, many: 250, seed: 4, steps: 130, spot: (r) => { for (;;) { const x = r() * 3, z = (r() * 2 - 1) * 3; if (inside(x, z)) return [x, dome(Math.hypot(x, z)) + 0.25 + r() * 0.7, z]; } } }); lay(m, 'beans', beans, P.shell);
    const L = [[list, 0.05], [beans, 0.12]]; chop(m, W.dice, L, 30, 8, 2.7, (x, z) => x < 0.5 && z > -0.4 && x > -1.9); leaves(m, W.basil, L, [[-0.7, -1.2, 0.8, 0.7], [-1.35, -0.75, 2.2, 0.62], [-0.35, -0.6, 3.9, 0.58]]); return m; },
  /* Soup with penne and beans just under the surface */
  soup(S, P, W) {
    const b = bowl({ R: 3.5, deep: 1.9, base: 1.4 }), m = new Mesh().add(b.geo, P.stone), top = b.top - 0.42, broth = S.mat({ name: 'broth', color: '#a83210', color2: '#d2703a', rough: 0.07, f0: 0.05, proc: 'rough', bump: 0.09 }), coat = sauced(S, 'dipped', '#e2a45a', '#b03c14', 0.5, 0.09), r = rng(4);
    let R = 3.2; while (b.floor(R) > top) R -= 0.02; m.add(turn([[0, top], [R - 0.12, top], [R - 0.03, top + 0.03], [R + 0.02, top + 0.08]], 140), broth);
    const bed = (d) => top - 0.36 + 0.12 * Math.sin(d * 2), pasta = heap('penne', { R: R - 0.05, H: 3, floor: bed, many: 54, seed: 3, spot: (q) => { const a = q() * 6.283, d = Math.sqrt(q()) * (R - 0.8); return [Math.cos(a) * d, top + q() * 0.9, Math.sin(a) * d]; } }), L = [[pasta, 0.02]]; lay(m, 'penne', pasta, coat);
    const beans = heap('beans', { R: R - 0.05, H: 3, floor: (d, x, z) => Math.max(top - 0.19, over([[pasta, 0.1]], x, z, 0.2) - 0.1), many: 84, seed: 9, steps: 90, spot: (q) => { const a = q() * 6.283, d = Math.sqrt(q()) * (R - 0.35); return [Math.cos(a) * d, top + 0.1 + q() * 0.5, Math.sin(a) * d]; } }); lay(m, 'beans', beans, P.shell);
    chop(m, W.dice, [[pasta, 0.05], [beans.concat([[0, top, 0]]), 0]], 16, 5, 2.6); leaves(m, W.basil, [...L.map(([l]) => [l, 0.2]), [beans, 0.12]], [[-0.3, 0.15, 0.5, 0.9], [0.55, -0.1, 2.6, 0.95], [0.05, -0.75, 4.2, 0.75]]); return m; },
  /* Rice cooked in tomato */
  rice(S, P, W) {
    const b = bowl({ R: 3.4, deep: 1.7, base: 1.5 }), m = new Mesh().add(b.geo, P.stoneDark), core = S.mat({ name: 'redCore', color: '#b8481d', rough: 0.5 }), { list } = mound(m, b, core, { up: 1, seed: 6 }); lay(m, 'rice', list, W.grain, { low: true, tint: ['#dd6a30', '#e47c40', '#cf5823', '#ea9155', '#d9622a'] });
    const L = [[list, 0.05]]; chop(m, W.dice, L, 24, 15, 2.8); leaves(m, W.basil, L, [[-0.45, 0.15, 0.4, 0.95], [0.5, 0.05, 2.5, 1], [0, -0.65, 4.3, 0.82], [1.7, 1.2, 1.1, 0.5]]); return m; },
  /* Oats soaked overnight, with blueberries and almonds */
  oats(S, P, W) {
    const b = bowl({ R: 3.3, deep: 1.7, base: 1.4 }), m = new Mesh().add(b.geo, P.stoneDark), top = b.top - 0.34, r = rng(6), soft = ['#efdfc0', '#e9d4ae', '#f3e7cf', '#e2c99d', '#edd9b6'];
    const cream = S.mat({ name: 'cream', color: '#ecdcbd', color2: '#f7efdd', rough: 0.24, proc: 'rough', bump: 0.22 }), wet = S.mat({ name: 'wet', color: '#ffffff', rough: 0.27, f0: 0.04 }), berry = S.mat({ name: 'berry', color: '#232a52', color2: '#7c88b4', rough: 0.42, f0: 0.04, proc: 'rough', bump: 0.3 });
    let R = 3.2; while (b.floor(R) > top) R -= 0.02; const swell = (d) => top + 0.2 * (1 - Math.pow(d / R, 2)), pts = []; for (let i = 0; i <= 30; i++) { const d = ((R + 0.02) * i) / 30; pts.push([d, swell(Math.min(d, R))]); } m.add(turn(pts, 144), cream);
    const list = heap('oats', { R: R - 0.04, H: 4, floor: (d) => swell(d) - 0.075, many: 560, seed: 5, steps: 110, spot: (q) => { const a = q() * 6.283, d = Math.sqrt(q()) * (R - 0.12); return [Math.cos(a) * d, swell(d) + 0.05 + q() * 0.4, Math.sin(a) * d]; } }); lay(m, 'oats', list, wet, { tint: soft });
    const L = [[list, 0.04]], ball = new T.SphereGeometry(0.34, 34, 24), p = ball.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = Math.hypot(x, z) / 0.34, a = Math.atan2(z, x), k = y > 0 ? Math.exp(-Math.pow((d - 0.1) / 0.24, 2)) * (0.12 + 0.03 * Math.cos(a * 5)) : 0; p.setXYZ(i, x * 1.06, y * 0.92 - k, z * 1.06); } ball.computeVertexNormals();
    const B = [[-0.95, 0.35], [-0.3, 0.6], [-0.55, -0.2], [0.18, 0.05], [-1.35, -0.35], [0.4, 0.75], [-0.15, -0.75], [-0.9, -0.95], [-0.5, 1.2], [1.95, -1.2]]; B.forEach(([x, z], i) => m.add(ball, berry, at(x, Math.max(over(L, x, z, 0.25), swell(Math.hypot(x, z))) + 0.24, z, (r() - 0.5) * 1.3, r() * 6, (r() - 0.5) * 1.3, 0.92 + r() * 0.2)));
    [[1.0, 0.25, 0.3], [1.45, 0.8, 1.7], [0.95, -0.55, 2.6], [1.75, 0.05, 4.1], [1.2, 1.35, 5.2], [0.62, -1.15, 3.3], [-1.7, 1.3, 0.8]].forEach(([x, z, ry]) => m.add(piece('almonds'), W.grain, at(x, over(L, x, z, 0.3) + 0.12, z, (r() - 0.5) * 0.4, ry, (r() - 0.5) * 0.3), pack(FOOD.almonds.tint[(r() * 4) | 0], 1.0))); return m; }
};
const VIEW = { oats: { from: [0, 22, 16], to: [0, 1.1, 0.2], fov: 17.4 }, bowls: { from: [0, 22, 16], to: [0, 1.2, 0.2], fov: 17.6 }, rice: { from: [0, 22, 16], to: [0, 1.1, 0.2], fov: 17.6 }, soup: { from: [0, 22, 16], to: [0, 1.1, 0.2], fov: 18 } };
export async function meals({ only = Object.keys(MEALS), w = 1200, h = 900, spp = 40, dir = 'app/', cam = {}, look = {}, tag = '' } = {}) {
  for (const id of only) { const c0 = performance.now(), { S, P, put } = await start({ low: false }), m = await MEALS[id](S, P, wares(S)); put(m, 0, 0, 0, 0.35);
    put(P.board(70, 1.4, 60), 0, -0.7, 0); P.paneling(120, 60, '#a7b7a2').forEach(([q, M]) => S.add(q, at(0, 20, -26).multiply(M)));
    lamp(S, [-19, 20, -17], [0, 0, 0], 17, 15, 26, [1, 0.965, 0.91]); lamp(S, [26, 24, 20], [0, 0, 0], 22, 22, 2.2, [0.95, 0.98, 1]);
    await load(S); const c = { from: [0, 21, 17], to: [0, 1.1, 0.3], fov: 18, lens: 0.42, ...VIEW[id], ...cam }, from = V3(...c.from), to = V3(...c.to);
    await shoot(dir + 'meal-' + id + tag + '.png', { w, h, spp, cam: { from, to, fov: c.fov, lens: c.lens, focus: from.distanceTo(to) - 1.1 }, env: [[0.24, 0.26, 0.29], [0.13, 0.12, 0.11]], look: { exposure: 1.42, contrast: 1.27, sat: 1.14, glow: 0.02, ...look } }); console.log(id, 'done', Math.round((performance.now() - c0) / 1000) + ' s'); } }

/* Things on their own in front of the painted wall, standing on the liner. The shelf's light isn't in the picture:
   the app draws that itself, so it can change color. */
const LOOK = { tone: [[1, 1, 1], [0, 0, 0], [1, 1, 1]], exposure: 2.3, contrast: 1.27, sat: 1.16, halo: 0, glow: 0.02 };
async function alone(file, put1, tall, { w, h, spp, look = {} }) {
  const fov = 13, see = (tall * 0.6 + 7.2 * 0.4 + 0.95) * 1.2, far = see / 2 / Math.tan((fov / 2) * Math.PI / 180), t = 0.13, mid = V3(0, 0.95 + see * 0.405, -4.6), cam = { from: V3(0, mid.y + Math.sin(t) * far, mid.z + Math.cos(t) * far), to: mid, fov, lens: 0.24, focus: far - 1.9 };
  const { S, P, put } = await start({ low: false, back: -0.6 }); studio(S, { color: '#a7b7a2', back: -40, front: 30, wide: 420 }); put(P.liner(), 0, 0, -0.35); put(await put1(P, S), 0, 0.95, -4.6, 0.03);
  lamp(S, [-60, 74, 48], [0, 5, -6], 40, 36, 19, [1, 0.972, 0.93]); lamp(S, [80, 46, 60], [0, 5, -6], 30, 50, 2.2, [0.92, 0.96, 1]); await load(S);
  await shoot(file, { w, h, spp, cam, env: [[0.4, 0.42, 0.45], [0.16, 0.16, 0.15]], look: { ...LOOK, ...look } }); }
/* Each jar at every fill level */
export async function portraits({ ids = Object.keys(STORY), only = [5, 4, 3, 2, 1, 0], w = 880, h = 720, spp = 40, dir = 'app/', tag = '' } = {}) {
  for (const id of ids) for (const L of only) { const [what, o] = STORY[id]; await alone(`${dir}jar-${id}-${L}${tag}.png`, (P) => P.jar(what, { ...o, level: (0.92 * L) / 5 }), o.H, { w, h, spp, look: id === 'beans' ? { exposure: 2.05, contrast: 1.4 } : {} }); } }
/* What's on the second shelf, and what goes in the fridge */
const EXTRA = {
  flour: [6.8, (P) => P.canister('Flour', { H: 6.8 })],
  sugar: [5.6, (P) => P.canister('Sugar', { H: 5.6, mat: 'stoneDark' })],
  granola: [9.4, (P) => P.carton('granola', 7, 9.4, 2.4)],
  eggs: [4.2, (P, S) => { const b = bowl({ R: 3.1, deep: 1.7, base: 1.5 }), m = new Mesh().add(b.geo, P.stoneDark), r = rng(5), pts = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI; pts.push([0.9 * Math.sin(a) * (1 + 0.13 * Math.cos(a)), -1.16 * Math.cos(a)]); } const g = turn(pts, 80), shell = S.mat({ name: 'egg', color: '#ffffff', rough: 0.46, f0: 0.035 }), tint = ['#d39a6c', '#e2b48a', '#c98a5b', '#ecd0b0', '#d8a678'];
    [[-1.15, 1.15, 0.75, 1.3, 0.5], [0.95, 1.1, 0.9, 1.35, 2.2], [0.1, 1.05, -0.95, 1.2, 3.9], [-1.6, 1.4, -0.8, 0.7, 5.2], [1.75, 1.45, -0.5, 0.8, 1.2], [-0.15, 2.25, 0.25, 1.1, 0.2], [1.0, 2.2, -0.45, 0.9, 4.4]].forEach(([x, y, z, tilt, turnY], i) => m.add(g, shell, at(x, y + 0.42, z, tilt, turnY, 0), pack(tint[i % 5], 1))); return m; }],
  spinach: [4.2, (P, S) => { const b = bowl({ R: 3.1, deep: 1.7, base: 1.5 }), m = new Mesh().add(b.geo, P.stone), r = rng(9), green = S.mat({ name: 'spinach', color: '#3f8230', color2: '#9cc27a', rough: 0.4, proc: 'rough', bump: 0.12 }); for (let i = 0; i < 46; i++) { const k = i / 46, a = i * 2.399, d = (1 - k * k) * 1.9 * Math.sqrt(r() * 0.5 + 0.5), y = Math.max(b.floor(Math.min(3.05, d + 0.95)) + 0.35, 1.4 + k * 1.55) + r() * 0.25; m.add(leaf(1.9 + r() * 0.6, 1.7 + r() * 0.4, 0.16 + r() * 0.12, 0.12 + r() * 0.12, i + 1), green, at(Math.cos(a) * d, y, Math.sin(a) * d, (r() - 0.5) * 0.7, -a + (r() - 0.5) * 1.2, 0.32 + (r() - 0.35) * 0.5), pack(['#ffffff', '#eef7df', '#d9ecc4'][i % 3], 0.9 + r() * 0.2)); } return m; }]
};
export async function extras({ only = Object.keys(EXTRA), w = 880, h = 720, spp = 40, dir = 'app/', tag = '' } = {}) { for (const id of only) await alone(`${dir}jar-${id}${tag}.png`, async (P, S) => EXTRA[id][1](P, S), EXTRA[id][0], { w, h, spp }); }
