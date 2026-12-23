// Scene, ray index, GPU plumbing, noise cleanup and development for kernel.wgsl
import * as T from 'three';

/* ------------------------------------------------------------------ meshes */
const half = (() => { const f = new Float32Array(1), u = new Uint32Array(f.buffer); return (v) => { f[0] = v; const x = u[0], s = (x >>> 16) & 0x8000, e = ((x >>> 23) & 255) - 112, m = (x >>> 13) & 0x3ff; return e <= 0 ? s : e >= 31 ? s | 0x7bff : s | (e << 10) | m; }; })();
const uv16 = (a, b) => (half(a) | (half(b) << 16)) >>> 0;
const octa = (x, y, z) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let a = x / s, b = y / s; if (z < 0) { const c = (1 - Math.abs(b)) * (a >= 0 ? 1 : -1), d = (1 - Math.abs(a)) * (b >= 0 ? 1 : -1); a = c; b = d; } const q = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767) & 0xffff; return (q(a) | (q(b) << 16)) >>> 0; };

/* A mesh is a list of triangles, each with its own material */
export class Mesh {
  constructor() { this.parts = []; this.count = 0; }
  add(g, mat, m, tint = 0xffffffff) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv ? g.attributes.uv.array : null, I = g.index ? g.index.array : null, n = (I ? I.length : P.length / 3) / 3;
    this.parts.push({ P, N, U, I, n, mat, m: m ? m.elements : null, k: m ? new T.Matrix3().getNormalMatrix(m).elements : null, tint }); this.count += n; return this;
  }
  bake() {
    if (this.data) return this.data; const n = this.count, tri = new Float32Array(n * 12), attr = new Uint32Array(n * 8), mats = new Uint32Array(tri.buffer), bb = new Float32Array(n * 6), v = new Float32Array(9), w = new Float32Array(9); let t = 0;
    for (const { P, N, U, I, n: c, mat, m, k, tint } of this.parts) for (let i = 0; i < c; i++, t++) {
      const uv = [0, 0, 0];
      for (let j = 0; j < 3; j++) { const q = I ? I[i * 3 + j] : i * 3 + j, x = P[q * 3], y = P[q * 3 + 1], z = P[q * 3 + 2], a = N[q * 3], b = N[q * 3 + 1], e = N[q * 3 + 2];
        if (m) { v[j * 3] = m[0] * x + m[4] * y + m[8] * z + m[12]; v[j * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; v[j * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; w[j * 3] = k[0] * a + k[3] * b + k[6] * e; w[j * 3 + 1] = k[1] * a + k[4] * b + k[7] * e; w[j * 3 + 2] = k[2] * a + k[5] * b + k[8] * e; }
        else { v[j * 3] = x; v[j * 3 + 1] = y; v[j * 3 + 2] = z; w[j * 3] = a; w[j * 3 + 1] = b; w[j * 3 + 2] = e; }
        if (U) uv[j] = uv16(U[q * 2], U[q * 2 + 1]); }
      const o = t * 12, b = t * 6, at = t * 8;
      tri[o] = v[0]; tri[o + 1] = v[1]; tri[o + 2] = v[2]; mats[o + 3] = mat; for (let j = 0; j < 3; j++) { tri[o + 4 + j] = v[3 + j] - v[j]; tri[o + 8 + j] = v[6 + j] - v[j]; bb[b + j] = Math.min(v[j], v[3 + j], v[6 + j]); bb[b + 3 + j] = Math.max(v[j], v[3 + j], v[6 + j]); }
      attr[at] = octa(w[0], w[1], w[2]); attr[at + 1] = octa(w[3], w[4], w[5]); attr[at + 2] = octa(w[6], w[7], w[8]); attr[at + 3] = uv[0]; attr[at + 4] = uv[1]; attr[at + 5] = uv[2]; attr[at + 6] = tint;
    }
    const { nodes, order, count, box } = tree(bb, n, 4), tr = new Float32Array(n * 12), ta = new Uint32Array(n * 8), tm = new Uint32Array(tr.buffer), sm = mats;
    for (let i = 0; i < n; i++) { const q = order[i]; for (let j = 0; j < 12; j++) tm[i * 12 + j] = sm[q * 12 + j]; for (let j = 0; j < 8; j++) ta[i * 8 + j] = attr[q * 8 + j]; }
    this.parts = null; return (this.data = { tri: tr, attr: ta, nodes: nodes.slice(0, count * 16), nodeCount: count, n, box });
  }
}

/* Surface-area tree. Each node keeps the boxes of its two children. */
function tree(bb, n, leaf) {
  const F = new Float32Array(Math.max(2, n) * 16), I = new Int32Array(F.buffer), order = new Uint32Array(n), C = new Float32Array(n * 3); let count = 0; const BINS = 14;
  for (let i = 0; i < n; i++) { order[i] = i; for (let j = 0; j < 3; j++) C[i * 3 + j] = (bb[i * 6 + j] + bb[i * 6 + 3 + j]) / 2; }
  const area = (a, b, c, d, e, f) => { const x = d - a, y = e - b, z = f - c; return x < 0 ? 0 : x * y + y * z + z * x; };
  const bn = new Int32Array(BINS), bx = new Float32Array(BINS * 6), ra = new Float32Array(BINS), rn = new Int32Array(BINS);
  function make(s, e, out) {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity; const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = s; i < e; i++) { const q = order[i], b = q * 6, c = q * 3; if (bb[b] < x0) x0 = bb[b]; if (bb[b + 1] < y0) y0 = bb[b + 1]; if (bb[b + 2] < z0) z0 = bb[b + 2]; if (bb[b + 3] > x1) x1 = bb[b + 3]; if (bb[b + 4] > y1) y1 = bb[b + 4]; if (bb[b + 5] > z1) z1 = bb[b + 5]; for (let j = 0; j < 3; j++) { const v = C[c + j]; if (v < lo[j]) lo[j] = v; if (v > hi[j]) hi[j] = v; } }
    out[0] = x0; out[1] = y0; out[2] = z0; out[3] = x1; out[4] = y1; out[5] = z1; const m = e - s;
    if (m <= leaf && m <= 2) return ~((s << 4) | m);
    let best = Infinity, ax = -1, at = 0; const span = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], big = span.indexOf(Math.max(...span));
    for (let j = 0; j < 3; j++) { if (span[j] < 1e-9 || (m > 6000 && j !== big)) continue; const k = BINS / span[j] * 0.99999;
      for (let i = 0; i < BINS; i++) { bn[i] = 0; const b = i * 6; bx[b] = bx[b + 1] = bx[b + 2] = Infinity; bx[b + 3] = bx[b + 4] = bx[b + 5] = -Infinity; }
      for (let i = s; i < e; i++) { const q = order[i], w = ((C[q * 3 + j] - lo[j]) * k) | 0, b = w * 6, p = q * 6; bn[w]++; for (let h = 0; h < 3; h++) { if (bb[p + h] < bx[b + h]) bx[b + h] = bb[p + h]; if (bb[p + 3 + h] > bx[b + 3 + h]) bx[b + 3 + h] = bb[p + 3 + h]; } }
      let a = Infinity, b = Infinity, c = Infinity, d = -Infinity, f = -Infinity, g = -Infinity, nn = 0;
      for (let i = BINS - 1; i > 0; i--) { const q = i * 6; a = Math.min(a, bx[q]); b = Math.min(b, bx[q + 1]); c = Math.min(c, bx[q + 2]); d = Math.max(d, bx[q + 3]); f = Math.max(f, bx[q + 4]); g = Math.max(g, bx[q + 5]); nn += bn[i]; ra[i] = area(a, b, c, d, f, g); rn[i] = nn; }
      a = b = c = Infinity; d = f = g = -Infinity; nn = 0;
      for (let i = 0; i < BINS - 1; i++) { const q = i * 6; a = Math.min(a, bx[q]); b = Math.min(b, bx[q + 1]); c = Math.min(c, bx[q + 2]); d = Math.max(d, bx[q + 3]); f = Math.max(f, bx[q + 4]); g = Math.max(g, bx[q + 5]); nn += bn[i]; if (!nn || !rn[i + 1]) continue; const cost = area(a, b, c, d, f, g) * nn + ra[i + 1] * rn[i + 1]; if (cost < best) { best = cost; ax = j; at = i; } } }
    let mid; const flat = area(x0, y0, z0, x1, y1, z1) * m;
    if (ax < 0) { if (m <= 15) return ~((s << 4) | m); mid = (s + e) >> 1; }
    else { if (m <= leaf && best + area(x0, y0, z0, x1, y1, z1) * 1.2 >= flat) return ~((s << 4) | m); const k = BINS / span[ax] * 0.99999; let i = s, j = e - 1; while (i <= j) { if ((((C[order[i] * 3 + ax] - lo[ax]) * k) | 0) <= at) i++; else { const q = order[i]; order[i] = order[j]; order[j] = q; j--; } } mid = i; if (mid === s || mid === e) mid = (s + e) >> 1; }
    const me = count++, L = [0, 0, 0, 0, 0, 0], R = [0, 0, 0, 0, 0, 0], l = make(s, mid, L), r = make(mid, e, R), o = me * 16;
    F[o] = L[0]; F[o + 1] = L[3]; F[o + 2] = L[1]; F[o + 3] = L[4]; F[o + 4] = R[0]; F[o + 5] = R[3]; F[o + 6] = R[1]; F[o + 7] = R[4]; F[o + 8] = L[2]; F[o + 9] = L[5]; F[o + 10] = R[2]; F[o + 11] = R[5]; I[o + 12] = l; I[o + 13] = r; return me;
  }
  const box = [0, 0, 0, 0, 0, 0], root = make(0, n, box);
  if (root < 0) { const o = count++ * 16; F[o] = box[0]; F[o + 1] = box[3]; F[o + 2] = box[1]; F[o + 3] = box[4]; F[o + 8] = box[2]; F[o + 9] = box[5]; F[o + 4] = F[o + 6] = F[o + 10] = 1e30; F[o + 5] = F[o + 7] = F[o + 11] = -1e30; I[o + 12] = root; I[o + 13] = root; }
  return { nodes: F, order, count, box };
}

/* ------------------------------------------------------------------ scene */
const lin = (c) => { const v = new T.Color(c); return [v.r, v.g, v.b]; }; // three.js colors are linear inside
export class Scene {
  constructor() { this.mats = []; this.meshes = []; this.items = []; this.layers = []; this.names = new Map(); }
  mat(o) {
    if (o.name && this.names.has(o.name)) return this.names.get(o.name);
    const rgb = (c) => (Array.isArray(c) ? c : lin(c)), kind = { glass: 1, light: 2 }[o.kind] || 0, proc = { wood: 1, paint: 2, plastic: 3, paper: 4, sauce: 5, glaze: 6, rough: 7, coat: 8 }[o.proc] || 0, id = this.mats.length;
    this.mats.push({ row: [...rgb(o.color ?? 0xffffff), o.rough ?? 0.5, o.metal ?? 0, o.f0 ?? 0.04, kind, proc, ...rgb(o.emit ?? [0, 0, 0]).map((v) => v * (o.power ?? 1)), o.group ?? 0, o.tex ?? -1, o.texRough ?? 0, o.rough2 ?? 0.5, o.bump ?? 1, ...rgb(o.color2 ?? o.absorb ?? [0, 0, 0]), o.ior ?? 1.5], light: kind === 2, group: o.group ?? 0 });
    if (o.name) this.names.set(o.name, id); return id;
  }
  /* A picture that surfaces can wear. The alpha channel says where the shinier ink is. */
  layer(canvas) { this.layers.push(canvas); return this.layers.length - 1; }
  add(mesh, m = new T.Matrix4(), o = {}) { const it = { mesh, m: m.clone(), id: o.id ?? this.items.length + 1, tint: o.tint ? (Array.isArray(o.tint) ? o.tint : lin(o.tint)) : [1, 1, 1], swap: o.swap || null, hide: false }; this.items.push(it); return it; }
}

/* ------------------------------------------------------------------ GPU */
export class Tracer {
  static async make(log = () => {}) {
    const a = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }), L = a.limits;
    const d = await a.requestDevice({ requiredLimits: { maxStorageBufferBindingSize: L.maxStorageBufferBindingSize, maxBufferSize: L.maxBufferSize, maxStorageBuffersPerShaderStage: 10 } }), t = new Tracer(); t.d = d; t.log = log;
    d.lost.then((i) => log('GPU LOST ' + i.message)); d.addEventListener('uncapturederror', (e) => log('GPU ERROR ' + e.error.message.slice(0, 900)));
    for (const [k, f] of [['trace', 'kernel.wgsl'], ['clean', 'clean.wgsl']]) { const m = d.createShaderModule({ code: await (await fetch(f)).text() }); const info = await m.getCompilationInfo(); info.messages.forEach((q) => log(`${f}:${q.lineNum}:${q.linePos} ${q.type} ${q.message}`)); t[k] = await d.createComputePipelineAsync({ layout: 'auto', compute: { module: m, entryPoint: 'main' } }); }
    t.uni = d.createBuffer({ size: 256, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }); t.uni2 = d.createBuffer({ size: 64, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }); return t;
  }
  buf(name, data, room = 0) { const size = Math.max(64, data.byteLength + room), old = this[name]; if (!old || old.size < size) { old && old.destroy(); this[name] = this.d.createBuffer({ size: (size + 255) & ~255, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC }); this.group = null; } for (let o = 0; o < data.byteLength; o += 1 << 26) this.d.queue.writeBuffer(this[name], o, data.buffer, data.byteOffset + o, Math.min(1 << 26, data.byteLength - o)); }

  load(S) {
    this.S = S; const TOP = 4096, uniq = [...new Set(S.items.map((i) => i.mesh))]; let nt = 0, nn = TOP;
    uniq.forEach((m) => { const b = m.bake(); m.t0 = nt; m.n0 = nn; nt += b.n; nn += b.nodeCount; });
    const tri = new Float32Array(nt * 12), attr = new Uint32Array(nt * 8), nodes = new Float32Array(nn * 16), ni = new Int32Array(nodes.buffer);
    uniq.forEach((m) => { const b = m.data; tri.set(b.tri, m.t0 * 12); attr.set(b.attr, m.t0 * 8); nodes.set(b.nodes, m.n0 * 16); for (let i = 0; i < b.nodeCount; i++) for (const k of [12, 13]) { const o = (m.n0 + i) * 16 + k, r = ni[o]; ni[o] = r >= 0 ? r + m.n0 : ~((~r) + (m.t0 << 4)); } });
    this.nt = nt; this.buf('bTris', tri); this.buf('bAttr', attr); this.buf('bNodes', nodes);
    this.buf('bMats', new Float32Array(S.mats.flatMap((m) => m.row)));
    const n = Math.max(1, S.layers.length), size = 2048; this.tex && this.tex.destroy(); this.tex = this.d.createTexture({ size: [size, size, n], format: 'rgba8unorm-srgb', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
    S.layers.forEach((c, i) => this.d.queue.copyExternalImageToTexture({ source: c }, { texture: this.tex, origin: [0, 0, i], premultipliedAlpha: false }, [size, size]));
    this.smp = this.d.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat' }); this.group = null; this.pose();
  }

  /* Where everything stands right now, and which triangles give off light */
  pose() {
    const items = this.S.items.filter((i) => !i.hide), n = items.length, I = new Float32Array(n * 32), Iu = new Uint32Array(I.buffer), Ii = new Int32Array(I.buffer), bb = new Float32Array(n * 6), v = new T.Vector3(), lights = [];
    items.forEach((it, i) => {
      const o = i * 32, w = it.m.elements, k = it.m.clone().invert().elements;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { I[o + r * 4 + c] = k[c * 4 + r]; I[o + 12 + r * 4 + c] = w[c * 4 + r]; }
      Ii[o + 24] = it.mesh.n0; Iu[o + 25] = it.swap ? it.swap[1] : 0xffffffff; Iu[o + 26] = it.swap ? it.swap[0] : 0; I.set(it.tint, o + 28); I[o + 31] = (it.id * 0.7548776662) % 97;
      const b = it.mesh.data.box, q = i * 6; bb.fill(Infinity, q, q + 3); bb.fill(-Infinity, q + 3, q + 6);
      for (let c = 0; c < 8; c++) { v.set(b[c & 1 ? 3 : 0], b[c & 2 ? 4 : 1], b[c & 4 ? 5 : 2]).applyMatrix4(it.m); bb[q] = Math.min(bb[q], v.x); bb[q + 1] = Math.min(bb[q + 1], v.y); bb[q + 2] = Math.min(bb[q + 2], v.z); bb[q + 3] = Math.max(bb[q + 3], v.x); bb[q + 4] = Math.max(bb[q + 4], v.y); bb[q + 5] = Math.max(bb[q + 5], v.z); }
      const d = it.mesh.data; if (!it.mesh.glow) { it.mesh.glow = []; const mu = new Uint32Array(d.tri.buffer); for (let t = 0; t < d.n; t++) if (this.S.mats[mu[t * 12 + 3]].light) it.mesh.glow.push(t); }
      const mu = new Uint32Array(d.tri.buffer); for (const t of it.mesh.glow) { const m = mu[t * 12 + 3], M = this.S.mats[it.swap && it.swap[0] === m ? it.swap[1] : m].row, a = d.tri, p = t * 12; const p0 = new T.Vector3(a[p], a[p + 1], a[p + 2]).applyMatrix4(it.m), e1 = new T.Vector3(a[p + 4], a[p + 5], a[p + 6]).transformDirectionScaled(it.m), e2 = new T.Vector3(a[p + 8], a[p + 9], a[p + 10]).transformDirectionScaled(it.m); const area = new T.Vector3().crossVectors(e1, e2).length() / 2, pow = area * (0.2126 * M[8] + 0.7152 * M[9] + 0.0722 * M[10]); if (pow > 1e-9) lights.push({ p0, e1, e2, area, pow: Math.pow(pow, 0.75), c: [M[8], M[9], M[10]], g: M[11] }); }
    });
    const top = tree(bb, n, 1), nodes = top.nodes, ni = new Int32Array(nodes.buffer); for (let i = 0; i < top.count; i++) for (const k of [12, 13]) { const r = ni[i * 16 + k]; if (r < 0) ni[i * 16 + k] = ~top.order[(~r) >> 4]; }
    if (top.count > 4096) throw new Error('too many objects'); this.d.queue.writeBuffer(this.bNodes, 0, nodes.buffer, 0, top.count * 64); this.buf('bInst', I);
    const sum = lights.reduce((a, l) => a + l.pow, 0) || 1, LF = new Float32Array(Math.max(1, lights.length) * 16), LU = new Uint32Array(LF.buffer); let cum = 0;
    lights.forEach((l, i) => { cum += l.pow / sum; LF.set([l.p0.x, l.p0.y, l.p0.z, i === lights.length - 1 ? 1.1 : cum, l.e1.x, l.e1.y, l.e1.z, 0, l.e2.x, l.e2.y, l.e2.z, l.pow / sum / l.area, ...l.c, 0], i * 16); LU[i * 16 + 15] = l.g; }); this.buf('bLights', LF); this.nl = lights.length;
  }

  /* cam: from, to, fov (up and down, degrees), lens (opening in inches), focus (inches), shift */
  async render({ w, h, cam, spp = 32, start = 0, deep = 5, env = [[0.05, 0.05, 0.05], [0.02, 0.02, 0.02]], clamp = [6, 2.5], budget = 90, crop }) {
    const { d } = this, px = w * h, LAY = 8, need = px * LAY * 16; if (!this.film || this.film.size !== need) { this.film && this.film.destroy(); this.film = d.createBuffer({ size: need, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST }); this.group = null; }
    if (!start) { const e = d.createCommandEncoder(); e.clearBuffer(this.film); d.queue.submit([e.finish()]); }
    const f = new T.Vector3().subVectors(cam.to, cam.from).normalize(), r = new T.Vector3().crossVectors(f, new T.Vector3(0, 1, 0)).normalize(), u = new T.Vector3().crossVectors(r, f), k = Math.tan(cam.fov * Math.PI / 360);
    const U = new ArrayBuffer(256), F = new Float32Array(U), N = new Uint32Array(U); F.set([cam.from.x, cam.from.y, cam.from.z], 0); F.set([r.x * k * w / h, r.y * k * w / h, r.z * k * w / h], 4); F.set([u.x * k, u.y * k, u.z * k], 8); F.set([f.x, f.y, f.z], 12); F.set([cam.lens || 0, cam.focus || 40, ...(cam.shift || [0, 0])], 16); F.set([...env[0], 0], 28); F.set([...env[1], 0], 32); N.set([this.nl, 0, deep, 0], 36); F.set([clamp[0], clamp[1], 0, 0], 40);
    if (!this.group) this.group = d.createBindGroup({ layout: this.trace.getBindGroupLayout(0), entries: [this.uni, this.bNodes, this.bTris, this.bAttr, this.bInst, this.bMats, this.bLights, this.film].map((b, i) => ({ binding: i, resource: { buffer: b } })).concat([{ binding: 8, resource: this.tex.createView({ dimension: '2d-array' }) }, { binding: 9, resource: this.smp }]) });
    const box = crop || [0, 0, w, h]; let rows = this.rows || 32, per = 4, t0 = performance.now();
    for (let s = start; s < start + spp; s += per) for (let y = box[1]; y < box[1] + box[3];) {
      const hh = Math.min(rows, box[1] + box[3] - y); N.set([w, h, s, Math.min(per, start + spp - s)], 20); N.set([box[0], y, box[2], hh], 24); d.queue.writeBuffer(this.uni, 0, U);
      const e = d.createCommandEncoder(), p = e.beginComputePass(); p.setPipeline(this.trace); p.setBindGroup(0, this.group); p.dispatchWorkgroups(Math.ceil(box[2] / 8), Math.ceil(hh / 8)); p.end(); const t = performance.now(); d.queue.submit([e.finish()]); await d.queue.onSubmittedWorkDone(); const ms = performance.now() - t;
      y += hh; if (hh === rows) rows = Math.max(8, Math.min(1024, Math.round(rows * Math.max(0.5, Math.min(1.6, budget / ms)) / 8) * 8)); }
    this.rows = rows; this.w = w; this.h = h; this.spp = start + spp; return performance.now() - t0;
  }

  /* Take the grain out, using what each pixel shows as a guide. Returns linear light per group plus color and depth of the surface. */
  async develop({ strength = 1, radius = 6 } = {}) {
    const { d, w, h } = this, size = w * h * 16 * 4; { const e = d.createCommandEncoder(); if (this.out && this.out.size === size) { e.clearBuffer(this.out); d.queue.submit([e.finish()]); } } if (!this.out || this.out.size !== size) { this.out && this.out.destroy(); this.out = d.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST }); this.back && this.back.destroy(); this.back = d.createBuffer({ size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }); }
    const g = d.createBindGroup({ layout: this.clean.getBindGroupLayout(0), entries: [this.uni2, this.film, this.out].map((b, i) => ({ binding: i, resource: { buffer: b } })) });
    const used = [0, 1, 2].filter((k) => !k || this.S.mats.some((m) => m.light && m.group === k)); for (const gr of used) for (let y = 0; y < h; y += 64) { const U = new ArrayBuffer(64), N = new Uint32Array(U), F = new Float32Array(U); N.set([w, h, gr, y, gr ? Math.min(radius, 4) : radius, Math.min(64, h - y)]); F[6] = strength; F[7] = this.spp; d.queue.writeBuffer(this.uni2, 0, U); const e = d.createCommandEncoder(), p = e.beginComputePass(); p.setPipeline(this.clean); p.setBindGroup(0, g); p.dispatchWorkgroups(Math.ceil(w / 8), 8); p.end(); d.queue.submit([e.finish()]); await d.queue.onSubmittedWorkDone(); }
    const e = d.createCommandEncoder(); e.copyBufferToBuffer(this.out, 0, this.back, 0, size); d.queue.submit([e.finish()]); await this.back.mapAsync(GPUMapMode.READ); const all = new Float32Array(this.back.getMappedRange()).slice(); this.back.unmap(); return all;
  }
}
T.Vector3.prototype.transformDirectionScaled = function (m) { const { x, y, z } = this, e = m.elements; this.x = e[0] * x + e[4] * y + e[8] * z; this.y = e[1] * x + e[5] * y + e[9] * z; this.z = e[2] * x + e[6] * y + e[10] * z; return this; };

/* ------------------------------------------------------------------ printing the picture */
const AX = { i: [0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.088, 0.0433, 0.0113, 0.8956], a: [0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903, 0.0482516061458583, 0.101439036467562, 0.811302368396859], z: [1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405], o: [1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187] };
const mul = (A, B) => { const o = new Array(9); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = A[r] * B[c * 3] + A[3 + r] * B[c * 3 + 1] + A[6 + r] * B[c * 3 + 2]; return o; };
const IN = mul(AX.a, AX.i);
const curve = (x) => { const a = x * x, b = a * a; return 15.5 * b * a - 40.14 * b * x + 31.96 * b - 6.868 * a * x + 0.4298 * a + 0.1191 * x - 0.00232; };
const CURVE = new Float32Array(4097); for (let i = 0; i <= 4096; i++) CURVE[i] = Math.max(0, curve(i / 4096));
const SRGB = new Float32Array(4097); for (let i = 0; i <= 4096; i++) { const v = i / 4096; SRGB[i] = 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055); }

/* Mix the light groups, add the glow a lens gives bright things, and print it like film */
export function print(all, w, h, { gain = [1, 1, 1], tone = [[1, 1, 1], [1, 1, 1], [1, 1, 1]], exposure = 1, contrast = 1.18, sat = 1.12, lift = 0, glow = 0.05, white = [1, 1, 1], vignette = 0, grain = 0, cap = 1.5, halo = 5, pure = false } = {}) {
  const n = w * h, C = new Float32Array(n * 3), G = gain.map((g, i) => tone[i].map((c, j) => c * g * exposure * white[j]));
  for (let i = 0; i < n; i++) { const o = i * 16; for (let c = 0; c < 3; c++) C[i * 3 + c] = all[o + c] * G[0][c] + all[o + 4 + c] * G[1][c] + all[o + 8 + c] * G[2][c]; }
  const hot = cap > 0 ? (o) => { const l = Math.max(all[o + 4], all[o + 5], all[o + 6]) * gain[1] * exposure; return l > cap ? cap / l : 1; } : () => 1;
  const full = pure ? C.slice() : C; // pure: very bright light keeps its hue, and is brought down before the glow is added
  if (pure) for (let i = 0; i < n; i++) { const k = hot(i * 16); if (k < 1) for (let c = 0; c < 3; c++) C[i * 3 + c] -= all[i * 16 + 4 + c] * G[1][c] * (1 - k); }
  if (glow > 0) { // two sizes of glow, from a small copy
    const s = Math.max(2, Math.round(w / 480)), W = Math.ceil(w / s), H = Math.ceil(h / s); let a = new Float32Array(W * H * 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 3, q = (((y / s) | 0) * W + ((x / s) | 0)) * 3, o = (y * w + x) * 16 + 4; if (pure) { const v = [0, 1, 2].map((c) => full[i + c] + halo * all[o + c] * G[1][c]), m = Math.max(...v), f = (m > 40 ? 40 / m : 1) / (s * s); for (let c = 0; c < 3; c++) a[q + c] += v[c] * f; } else for (let c = 0; c < 3; c++) a[q + c] += Math.min(C[i + c] + halo * all[o + c] * G[1][c], 40) / (s * s); }
    const soft = (src, r) => { const k = []; let t = 0; for (let i = -r * 2; i <= r * 2; i++) { const v = Math.exp(-i * i / (r * r)); k.push(v); t += v; } const pass = (S, dx, dy) => { const D = new Float32Array(S.length); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let p = 0, q = 0, z = 0; for (let i = 0; i < k.length; i++) { const u = Math.min(W - 1, Math.max(0, x + (i - r * 2) * dx)), v = Math.min(H - 1, Math.max(0, y + (i - r * 2) * dy)), j = (v * W + u) * 3; p += S[j] * k[i]; q += S[j + 1] * k[i]; z += S[j + 2] * k[i]; } const j = (y * W + x) * 3; D[j] = p / t; D[j + 1] = q / t; D[j + 2] = z / t; } return D; }; return pass(pass(src, 1, 0), 0, 1); };
    const A = soft(a, 4), B = soft(a, 14); for (let i = 0; i < a.length; i++) a[i] = A[i] * 0.55 + B[i] * 0.45;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = Math.min(W - 1.001, Math.max(0, (x + 0.5) / s - 0.5)), v = Math.min(H - 1.001, Math.max(0, (y + 0.5) / s - 0.5)), X = u | 0, Y = v | 0, fx = u - X, fy = v - Y, i = (y * w + x) * 3, X1 = Math.min(W - 1, X + 1), Y1 = Math.min(H - 1, Y + 1); for (let c = 0; c < 3; c++) { const g = (a[(Y * W + X) * 3 + c] * (1 - fx) + a[(Y * W + X1) * 3 + c] * fx) * (1 - fy) + (a[(Y1 * W + X) * 3 + c] * (1 - fx) + a[(Y1 * W + X1) * 3 + c] * fx) * fy; C[i + c] += (g - C[i + c] * 0.6) * glow; } } }
  if (cap > 0 && !pure) for (let i = 0; i < n; i++) { const k = hot(i * 16); if (k < 1) for (let c = 0; c < 3; c++) C[i * 3 + c] -= all[i * 16 + 4 + c] * G[1][c] * (1 - k); }
  const out = new Uint8ClampedArray(n * 4), Z = AX.z, O = AX.o; let sd = 1234567;
  for (let i = 0; i < n; i++) {
    let r = C[i * 3], g = C[i * 3 + 1], b = C[i * 3 + 2]; if (vignette) { const x = (i % w) / w - 0.5, y = ((i / w) | 0) / h - 0.5, v = 1 - vignette * (x * x + y * y) * 2; r *= v; g *= v; b *= v; }
    let x = IN[0] * r + IN[3] * g + IN[6] * b, y = IN[1] * r + IN[4] * g + IN[7] * b, z = IN[2] * r + IN[5] * g + IN[8] * b; const f = (v) => { const e = (Math.log2(Math.max(v, 1e-10)) + 12.47393) / 16.5, q = e <= 0 ? 0 : e >= 1 ? 4096 : e * 4096, k = q | 0; return k >= 4096 ? CURVE[4096] : CURVE[k] + (CURVE[k + 1] - CURVE[k]) * (q - k); }; x = f(x); y = f(y); z = f(z);
    x = Math.pow(x + lift, contrast); y = Math.pow(y + lift, contrast); z = Math.pow(z + lift, contrast); const l = 0.2126 * x + 0.7152 * y + 0.0722 * z; x = Math.max(0, l + (x - l) * sat); y = Math.max(0, l + (y - l) * sat); z = Math.max(0, l + (z - l) * sat);
    r = Math.pow(Math.max(0, Z[0] * x + Z[3] * y + Z[6] * z), 2.2); g = Math.pow(Math.max(0, Z[1] * x + Z[4] * y + Z[7] * z), 2.2); b = Math.pow(Math.max(0, Z[2] * x + Z[5] * y + Z[8] * z), 2.2);
    x = O[0] * r + O[3] * g + O[6] * b; y = O[1] * r + O[4] * g + O[7] * b; z = O[2] * r + O[5] * g + O[8] * b; sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; const dn = (sd / 0x7fffffff - 0.5) * (1 + grain * 255);
    const s = (v) => { const q = Math.min(1, Math.max(0, v)) * 4096, k = q | 0; return (k >= 4096 ? 255 : SRGB[k] + (SRGB[k + 1] - SRGB[k]) * (q - k)) + dn; }; out[i * 4] = s(x); out[i * 4 + 1] = s(y); out[i * 4 + 2] = s(z); out[i * 4 + 3] = 255; }
  return new ImageData(out, w, h);
}
export async function save(name, img, type = 'image/png', q = 0.92) { const c = new OffscreenCanvas(img.width, img.height); c.getContext('2d').putImageData(img, 0, 0); const b = await c.convertToBlob({ type, quality: q }); await fetch('/save?name=' + encodeURIComponent(name), { method: 'POST', body: b }); }
export { T, lin };
