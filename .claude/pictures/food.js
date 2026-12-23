// Shapes of the food itself, about 1:1 in inches, and how each kind fills a jar
import { T, Mesh } from './pt.js'; import { settle, KINDS, rng } from './pack.mjs';
const at = (p, s = 1) => new T.Matrix4().compose(new T.Vector3(p[0], p[1], p[2]), new T.Quaternion(p[3], p[4], p[5], p[6]), new T.Vector3(s, s, s));
/* Push a ball's points around to make a natural shape */
function shape(w, h, f) { const g = new T.SphereGeometry(1, w, h), p = g.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return seam(g, w, h); }
/* Average the normals where the two edges of the ball meet */
function seam(g, w, h) { const n = g.attributes.normal; for (let y = 0; y <= h; y++) { const a = y * (w + 1), b = a + w, x = n.getX(a) + n.getX(b), yy = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, yy, z) || 1; n.setXYZ(a, x / l, yy / l, z / l); n.setXYZ(b, x / l, yy / l, z / l); } return g; }

function penne(L = 1.5, R = 0.195, wall = 0.05, around = 40) { // ridged tube with slanted ends, along x
  const pos = [], idx = [], rings = [], ring = (r, side, rib) => { const s = pos.length / 3; for (let i = 0; i <= around; i++) { const a = (i / around) * 6.28318, rr = r + (rib ? Math.max(0, Math.cos(a * 13)) * (around > 30 ? 0.011 : 0) : 0), y = Math.cos(a) * rr, z = Math.sin(a) * rr; pos.push(side * (L / 2 - 0.02) + y * 0.85, y, z); } rings.push(s); return s; };
  const o0 = ring(R, -1, 1), o1 = ring(R, 1, 1), i0 = ring(R - wall, -1), i1 = ring(R - wall, 1), o2 = ring(R, -1, 1), o3 = ring(R, 1, 1), i2 = ring(R - wall, -1), i3 = ring(R - wall, 1), quad = (a, b) => { for (let i = 0; i < around; i++) idx.push(a + i, a + i + 1, b + i, b + i, a + i + 1, b + i + 1); };
  quad(o1, o0); quad(i0, i1); quad(o2, i2); quad(i3, o3); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }

export const FOOD = {
  penne: { tint: ['#e0ac57', '#e8b965', '#d9a24c'], rough: 0.5, geo: (low) => penne(1.38, 0.195, 0.05, low ? 26 : 40) },
  beans: { tint: ['#241d1f', '#2c2224', '#1e191b', '#33262a'], rough: 0.3, geo: (low) => shape(...(low ? [12, 8] : [18, 12]), (v) => { const x = v.x; v.set(x * 0.205, v.y * 0.112 - (x * x) * 0.02, v.z * 0.13); if (v.y > 0.07 && Math.abs(x) < 0.4) v.y -= 0.02; }) },
  chickpeas: { tint: ['#d7ac74', '#dcb680', '#cfa068', '#e0be8c'], rough: 0.55, geo: (low) => shape(...(low ? [14, 10] : [22, 16]), (v) => { const k = 1 - 0.13 * Math.exp(-((v.z * 5) ** 2)) * Math.max(0, v.x + 0.2) + 0.25 * Math.max(0, v.x - 0.86) + 0.05 * Math.sin(v.y * 7 + v.x * 5) * 0.6; v.multiplyScalar(0.18 * k); v.y *= 0.95; }) },
  lentils: { tint: ['#cf5f2a', '#d86c33', '#c65322', '#df7c40'], rough: 0.55, geo: (low) => shape(...(low ? [9, 6] : [12, 8]), (v) => v.set(v.x * 0.105, v.y * 0.043, v.z * 0.105)) },
  rice: { tint: ['#efe9d9', '#f3eee1', '#e9e1cd', '#f6f2e8'], rough: 0.45, geo: (low) => shape(...(low ? [7, 5] : [9, 7]), (v) => v.set(v.x * 0.142, v.y * 0.042, v.z * 0.042)) },
  oats: { tint: ['#dcc49a', '#e5d2ae', '#d2b688', '#ecdcbd', '#c9aa7a'], rough: 0.75, geo: (low) => shape(...(low ? [11, 5] : [16, 8]), (v) => { const a = Math.atan2(v.z, v.x), e = 1 + 0.1 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7), x = v.x * 0.185 * e, z = v.z * 0.15 * e; v.set(x, v.y * 0.026 + Math.sin(x * 14) * 0.012 + z * z * 0.5, z); }) },
  coffee: { tint: ['#3a2013', '#452718', '#311a0f', '#4d2e1c'], rough: 0.32, geo: (low) => shape(...(low ? [16, 10] : [26, 16]), (v) => { const x = v.x, z = v.z; let y = v.y; if (y < 0) y *= 0.42; v.set(x * 0.21, y * 0.125, z * 0.142); if (y < 0) v.y += 0.045 * Math.exp(-((z - 0.12 * Math.sin(x * 3)) ** 2) * 60) * (1 - x * x); }) },
  almonds: { tint: ['#9a5a2c', '#a5642f', '#8c4e24', '#b0713c'], rough: 0.6, geo: (low) => shape(...(low ? [14, 9] : [24, 16]), (v) => { const x = v.x, w = 1 - 0.36 * Math.max(0, x) - 0.05 * x; v.set(x * 0.43, v.y * 0.135 * w * (1 + 0.04 * Math.sin(v.z * 24)), v.z * 0.235 * w); }) }
};
const shapes = {};
/* How a jarful lies: from cache/ when settle.mjs has worked it out, otherwise worked out here */
export async function lie(name, R, H, seed = 1) { const file = `${name}-${R.toFixed(2)}-${H.toFixed(2)}-${seed}.json`, r = await fetch('/cache/' + file); if (r.ok) return r.json(); const k = KINDS[name], t = performance.now(), o = settle({ ...k, R, H, core: k.core ? (k.core * R) / 1.81 : 0, seed }); console.log('settled here:', file, Math.round(performance.now() - t), 'ms'); await fetch('/cache?name=' + file, { method: 'POST', body: JSON.stringify(o.list) }); return o.list; }
const shade = (f, r) => { const c = new T.Color(f.tint[(r() * f.tint.length) | 0]), v = 0.88 + r() * 0.2, b = (x) => Math.max(0, Math.min(255, Math.round(x * v * 255))); return [b(c.r), b(c.g), b(c.b)]; };
export const piece = (name, low = false) => (shapes[name + low] ||= FOOD[name].geo(low));
/* A jarful as one solid mesh. R is the inside of the glass, H how high it's filled. Pieces nobody can see are left out. */
export async function jarful(name, R, H, mat, coreMat, seed = 1, { low = false, back = -9 } = {}) {
  const f = FOOD[name], k = KINDS[name], p = await lie(name, R, H, seed), ys = p.map((q) => q[1]).sort((a, b) => a - b), r = rng(seed + 99), m = new Mesh(); H = ys[Math.floor(ys.length * 0.96)] + k.kind.r; const g = piece(name, low), rad = k.kind.r, deep = rad * 4.6 + 0.12, core = k.core ? (k.core * R) / 1.81 : R - deep; let hidden = 0;
  for (const q of p) { const c = shade(f, r), s = 0.95 + r() * 0.1; if (!k.core && Math.hypot(q[0], q[2]) < core - 0.1 && q[1] < H - deep - 0.4) { hidden++; continue; } if (q[2] < back && q[1] < H - 0.7) continue; m.add(g, mat, at(q, s), (c[0] | (c[1] << 8) | (c[2] << 16) | 0xff000000) >>> 0); }
  const tall = k.core ? H - k.cover + rad * 0.4 : hidden ? H - deep - 0.55 : 0; if (tall > 0.08) m.add(new T.CylinderGeometry(core - (k.core ? -rad * 0.4 : 0.3), core - (k.core ? -rad * 0.4 : 0.3), tall, 40), coreMat, new T.Matrix4().makeTranslation(0, tall / 2 + 0.02, 0)); return m;
}
/* The same jarful piece by piece, lowest first, so it can be used up on camera */
export async function pieces(name, R, H, mat, seed = 1, low = false) { const f = FOOD[name], p = await lie(name, R, H, seed), r = rng(seed + 99), one = new Mesh().add(piece(name, low), mat); return p.map((q) => ({ mesh: one, m: at(q, 0.95 + r() * 0.1), y: q[1], tint: shade(f, r).map((v) => v / 255) })).sort((a, b) => a.y - b.y); }
/* Dry spaghetti standing in a tall jar */
export function spaghetti(R, L, mat, many = 330, seed = 5) { const r = rng(seed), P = [], m = new Mesh(), rad = 0.037; for (let i = 0; i < many; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * (R - 0.05); P.push([Math.cos(a) * d, Math.sin(a) * d]); }
  for (let s = 0; s < 90; s++) for (let i = 0; i < many; i++) { for (let j = i + 1; j < many; j++) { const x = P[i][0] - P[j][0], y = P[i][1] - P[j][1], d = Math.hypot(x, y); if (d < rad * 2.35 && d > 1e-6) { const k = (rad * 2.35 - d) / d / 2; P[i][0] += x * k; P[i][1] += y * k; P[j][0] -= x * k; P[j][1] -= y * k; } } const d = Math.hypot(...P[i]); if (d > R - rad) { P[i][0] *= (R - rad) / d; P[i][1] *= (R - rad) / d; } }
  const up = new T.Vector3(0, 1, 0); P.forEach(([x, z], i) => { const tw = 0.16 + r() * 0.05, l = L * (0.985 + r() * 0.02), a = new T.Vector3(x, 0.02, z), b = new T.Vector3(x * Math.cos(tw) - z * Math.sin(tw), l, x * Math.sin(tw) + z * Math.cos(tw)), d = b.clone().sub(a), g = new T.CylinderGeometry(rad, rad, d.length(), 8, 1), q = new T.Quaternion().setFromUnitVectors(up, d.clone().normalize()), c = new T.Color('#e2b25f'), v = 0.86 + r() * 0.22, k = (u) => Math.min(255, Math.round(u * v * 255)); m.add(g, mat, new T.Matrix4().compose(a.add(b).multiplyScalar(0.5), q, new T.Vector3(1, 1, 1)), (k(c.r) | (k(c.g) << 8) | (k(c.b) << 16) | 0xff000000) >>> 0); }); return m; }
