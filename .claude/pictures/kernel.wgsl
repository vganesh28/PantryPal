// A small path tracer. Units are inches. Three light groups are kept apart so the status light can change color afterwards.
struct Uni { pos: vec4f, right: vec4f, up: vec4f, fwd: vec4f, lens: vec4f, size: vec4u, tile: vec4u, envTop: vec4f, envLow: vec4f, count: vec4u, opt: vec4f };
@group(0) @binding(0) var<uniform> U: Uni;
@group(0) @binding(1) var<storage, read> nodes: array<vec4f>;
@group(0) @binding(2) var<storage, read> tris: array<vec4f>;
@group(0) @binding(3) var<storage, read> attrs: array<vec4u>;
@group(0) @binding(4) var<storage, read> insts: array<vec4f>;
@group(0) @binding(5) var<storage, read> mats: array<vec4f>;
@group(0) @binding(6) var<storage, read> lights: array<vec4f>;
@group(0) @binding(7) var<storage, read_write> film: array<vec4f>;
@group(0) @binding(8) var tex: texture_2d_array<f32>;
@group(0) @binding(9) var smp: sampler;

const PI = 3.14159265; const NONE = 0xffffffffu; const SENT = 0x7fffffff;
const LAYERS = 8u; // per pixel: 3 groups x 2 halves, albedo+depth, normal+count
const SMOOTH = 0.22;

/* ---------- random numbers: scrambled Sobol for the early bounces, a plain hash later */
var<private> seed: u32; var<private> smpl: u32; var<private> dim: u32; var<private> rng: u32;
fn hash(a: u32) -> u32 { var x = a; x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u; return x; }
fn hash2(a: u32, b: u32) -> u32 { return hash(a ^ (hash(b) + 0x9e3779b9u + (a << 6u) + (a >> 2u))); }
fn lk(a: u32, s: u32) -> u32 { var x = a + s; x ^= x * 0x6c50b47cu; x ^= x * 0xb82f1e52u; x ^= x * 0xc7afe638u; x ^= x * 0x8d22f6e6u; return x; }
fn owen(a: u32, s: u32) -> u32 { return reverseBits(lk(reverseBits(a), s)); }
fn sobY(i0: u32) -> u32 { var v = 0x80000000u; var r = 0u; var i = i0; loop { if (i == 0u) { break; } if ((i & 1u) != 0u) { r ^= v; } v ^= v >> 1u; i >>= 1u; } return r; }
fn rnd() -> f32 { rng = rng * 747796405u + 2891336453u; let w = ((rng >> ((rng >> 28u) + 4u)) ^ rng) * 277803737u; return f32((w >> 22u) ^ w) * 2.3283064e-10; }
fn rnd2() -> vec2f {
  dim += 1u;
  if (dim > 22u) { return vec2f(rnd(), rnd()); }
  let s = hash2(seed, dim); let i = owen(smpl, s);
  return min(vec2f(f32(lk2(reverseBits(i), hash2(s, 1u))), f32(lk2(sobY(i), hash2(s, 2u)))) * 2.3283064e-10, vec2f(0.9999999));
}
fn lk2(x: u32, s: u32) -> u32 { return owen(x, s); }

/* ---------- noise */
fn h3(p: vec3i) -> f32 { return f32(hash((u32(p.x) * 73856093u) ^ (u32(p.y) * 19349663u) ^ (u32(p.z) * 83492791u))) * 2.3283064e-10; }
fn noise(p: vec3f) -> f32 {
  let i = vec3i(floor(p)); let f = fract(p); let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(mix(h3(i), h3(i + vec3i(1,0,0)), u.x), mix(h3(i + vec3i(0,1,0)), h3(i + vec3i(1,1,0)), u.x), u.y),
             mix(mix(h3(i + vec3i(0,0,1)), h3(i + vec3i(1,0,1)), u.x), mix(h3(i + vec3i(0,1,1)), h3(i + vec3i(1,1,1)), u.x), u.y), u.z);
}
fn fbm(p0: vec3f, n: i32) -> f32 { var p = p0; var a = 0.5; var s = 0.0; for (var i = 0; i < n; i++) { s += a * noise(p); p = p * 2.03 + vec3f(17.3, 9.1, 4.7); a *= 0.5; } return s; }

/* ---------- rays against boxes and triangles */
struct Hit { t: f32, u: f32, v: f32, tri: u32, inst: u32 };
fn inv(d: vec3f) -> vec3f { return 1.0 / select(d, vec3f(1e-12), abs(d) < vec3f(1e-12)); }
fn toLocal(i: u32, p: vec3f, w: f32) -> vec3f { let k = i * 8u; let q = vec4f(p, w); return vec3f(dot(insts[k], q), dot(insts[k + 1u], q), dot(insts[k + 2u], q)); }

fn closest(o0: vec3f, d0: vec3f, far: f32) -> Hit {
  var h = Hit(far, 0.0, 0.0, NONE, NONE);
  var stack: array<i32, 44>; var sp = 0;
  var o = o0; var d = d0; var id = inv(d0); var node = i32(U.count.y); var ins = NONE;
  loop {
    if (node >= 0 && node != SENT) {
      let k = u32(node) * 4u; let a = nodes[k]; let b = nodes[k + 1u]; let c = nodes[k + 2u]; let r = bitcast<vec2i>(nodes[k + 3u].xy);
      let lx = (a.xy - o.x) * id.x; let ly = (a.zw - o.y) * id.y; let lz = (c.xy - o.z) * id.z;
      let rx = (b.xy - o.x) * id.x; let ry = (b.zw - o.y) * id.y; let rz = (c.zw - o.z) * id.z;
      let l0 = max(max(min(lx.x, lx.y), min(ly.x, ly.y)), max(min(lz.x, lz.y), 0.0)); let l1 = min(min(max(lx.x, lx.y), max(ly.x, ly.y)), min(max(lz.x, lz.y), h.t));
      let r0 = max(max(min(rx.x, rx.y), min(ry.x, ry.y)), max(min(rz.x, rz.y), 0.0)); let r1 = min(min(max(rx.x, rx.y), max(ry.x, ry.y)), min(max(rz.x, rz.y), h.t));
      let hl = l0 <= l1; let hr = r0 <= r1;
      if (hl && hr) { if (l0 <= r0) { stack[sp] = r.y; node = r.x; } else { stack[sp] = r.x; node = r.y; } sp++; continue; }
      if (hl) { node = r.x; continue; } if (hr) { node = r.y; continue; }
    } else if (node == SENT) { o = o0; d = d0; id = inv(d0); ins = NONE; }
    else {
      let L = u32(~node);
      if (ins == NONE) { ins = L; o = toLocal(L, o0, 1.0); d = toLocal(L, d0, 0.0); id = inv(d); stack[sp] = SENT; sp++; node = bitcast<i32>(insts[L * 8u + 6u].x); continue; }
      let first = L >> 4u; let n = L & 15u;
      for (var i = first; i < first + n; i++) {
        let v0 = tris[i * 3u].xyz; let e1 = tris[i * 3u + 1u].xyz; let e2 = tris[i * 3u + 2u].xyz;
        let p = cross(d, e2); let det = dot(e1, p); let q0 = o - v0; let f = 1.0 / det; let u = f * dot(q0, p); let q = cross(q0, e1); let v = f * dot(d, q); let t = f * dot(e2, q);
        if (abs(det) > 1e-14 && u >= 0.0 && v >= 0.0 && u + v <= 1.0 && t > 1e-5 && t < h.t) { h = Hit(t, u, v, i, ins); }
      }
    }
    if (sp == 0) { break; } sp--; node = stack[sp];
  }
  return h;
}

/* How much light gets through: glass lets most of it pass, everything else blocks it */
fn passes(o0: vec3f, d0: vec3f, far: f32) -> vec3f {
  var stack: array<i32, 44>; var sp = 0; var T = vec3f(1.0);
  var o = o0; var d = d0; var id = inv(d0); var node = i32(U.count.y); var ins = NONE;
  loop {
    if (node >= 0 && node != SENT) {
      let k = u32(node) * 4u; let a = nodes[k]; let b = nodes[k + 1u]; let c = nodes[k + 2u]; let r = bitcast<vec2i>(nodes[k + 3u].xy);
      let lx = (a.xy - o.x) * id.x; let ly = (a.zw - o.y) * id.y; let lz = (c.xy - o.z) * id.z;
      let rx = (b.xy - o.x) * id.x; let ry = (b.zw - o.y) * id.y; let rz = (c.zw - o.z) * id.z;
      let hl = max(max(min(lx.x, lx.y), min(ly.x, ly.y)), max(min(lz.x, lz.y), 0.0)) <= min(min(max(lx.x, lx.y), max(ly.x, ly.y)), min(max(lz.x, lz.y), far));
      let hr = max(max(min(rx.x, rx.y), min(ry.x, ry.y)), max(min(rz.x, rz.y), 0.0)) <= min(min(max(rx.x, rx.y), max(ry.x, ry.y)), min(max(rz.x, rz.y), far));
      if (hl && hr) { stack[sp] = r.y; sp++; node = r.x; continue; } if (hl) { node = r.x; continue; } if (hr) { node = r.y; continue; }
    } else if (node == SENT) { o = o0; d = d0; id = inv(d0); ins = NONE; }
    else {
      let L = u32(~node);
      if (ins == NONE) { ins = L; o = toLocal(L, o0, 1.0); d = toLocal(L, d0, 0.0); id = inv(d); stack[sp] = SENT; sp++; node = bitcast<i32>(insts[L * 8u + 6u].x); continue; }
      let first = L >> 4u; let n = L & 15u;
      for (var i = first; i < first + n; i++) {
        let a = tris[i * 3u]; let e1 = tris[i * 3u + 1u].xyz; let e2 = tris[i * 3u + 2u].xyz;
        let p = cross(d, e2); let det = dot(e1, p); let q0 = o - a.xyz; let f = 1.0 / det; let u = f * dot(q0, p); let q = cross(q0, e1); let v = f * dot(d, q); let t = f * dot(e2, q);
        if (abs(det) > 1e-14 && u >= 0.0 && v >= 0.0 && u + v <= 1.0 && t > 1e-4 && t < far) {
          let m = matOf(ins, a.w); let kind = mats[m * 5u + 1u].z;
          if (kind != 1.0) { return vec3f(0.0); }
          T *= mats[m * 5u].rgb * 0.965; if (T.g < 0.02) { return vec3f(0.0); }
        }
      }
    }
    if (sp == 0) { break; } sp--; node = stack[sp];
  }
  return T;
}
fn matOf(ins: u32, w: f32) -> u32 { let swap = bitcast<u32>(insts[ins * 8u + 6u].y); let m = bitcast<u32>(w); return select(m, swap, swap != NONE && m == bitcast<u32>(insts[ins * 8u + 6u].z)); }

/* ---------- surfaces */
fn oct(e: u32) -> vec3f { let f = unpack2x16snorm(e); var n = vec3f(f.xy, 1.0 - abs(f.x) - abs(f.y)); let t = max(-n.z, 0.0); n.x += select(t, -t, n.x >= 0.0); n.y += select(t, -t, n.y >= 0.0); return normalize(n); }
fn basis(n: vec3f) -> mat3x3f { let s = select(-1.0, 1.0, n.z >= 0.0); let a = -1.0 / (s + n.z); let b = n.x * n.y * a; return mat3x3f(vec3f(1.0 + s * n.x * n.x * a, s * b, -s * n.x), vec3f(b, s + n.y * n.y * a, -n.y), n); }
fn lum(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }
fn p5(x: f32) -> f32 { let y = clamp(1.0 - x, 0.0, 1.0); let z = y * y; return z * z * y; }

struct Surf { p: vec3f, ng: vec3f, n: vec3f, base: vec3f, rough: f32, metal: f32, f0: f32 };

/* Oak: rings from a log, long fibers and short dark pores. The grain runs along x. */
struct Wood { c: vec3f, h: f32, r: f32 };
fn oak(p0: vec3f, id: f32, light: vec3f, dark: vec3f) -> Wood {
  let s = vec3f(id * 13.7, id * 7.3, id * 3.1); let p = p0 + s * vec3f(3.0, 0.0, 0.0);
  let wob = (fbm(vec3f(p.x * 0.045, p.y * 0.35, p.z * 0.35) + s, 3) - 0.45) * 2.6 + (noise(vec3f(p.x * 0.18, p.y * 1.3, p.z * 1.3) + s) - 0.5) * 0.34;
  let cy = -5.5 - 4.0 * fract(id * 0.618); let cz = 7.0 * (fract(id * 0.371) - 0.5);
  let rad = length(vec2f(p.y - cy, (p.z - cz) * 0.8)) + wob;
  let ring = rad * (3.1 + 1.3 * noise(vec3f(rad * 0.4, id, 2.0))); let f = fract(ring); let late = smoothstep(0.25, 0.9, f) * (1.0 - smoothstep(0.94, 1.0, f));
  let fib = fbm(vec3f(p.x * 0.55, p.y * 17.0, p.z * 17.0) + s, 3); let fine = noise(vec3f(p.x * 2.0, p.y * 60.0, p.z * 60.0));
  let pore = smoothstep(0.71, 0.8, noise(vec3f(p.x * 1.7, p.y * 42.0, p.z * 42.0) + s)) * (0.35 + 0.65 * (1.0 - late));
  let blotch = fbm(vec3f(p.x * 0.09, p.y * 0.5, p.z * 0.5) + s, 2);
  var c = mix(light, dark, clamp(late * 0.52 + (fib - 0.44) * 1.15 + (fine - 0.5) * 0.12 + (blotch - 0.37) * 0.7, 0.0, 1.0));
  c *= 1.0 - pore * 0.42;
  return Wood(c, (fib - 0.5) * 0.0030 - pore * 0.0050 - late * 0.0012, 0.46 + pore * 0.2 - late * 0.05);
}
fn bumpH(kind: u32, p: vec3f, k: f32) -> f32 {
  if (kind == 2u) { return (fbm(p * 7.0, 4) * 0.010 + fbm(p * vec3f(24.0, 2.0, 24.0), 2) * 0.0035) * k; }   // painted boards and plaster: roller texture and faint brush marks
  if (kind == 3u) { return noise(p * 95.0) * 0.0012 * k; }                                                      // fine molded plastic
  if (kind == 4u) { return fbm(p * vec3f(30.0, 30.0, 30.0), 3) * 0.004 * k; }                                    // paper and card
  if (kind == 6u) { return (fbm(p * 2.1, 3) * 0.05 + noise(p * 40.0) * 0.0015) * k; }                            // hand-thrown glaze
  if (kind == 7u) { return fbm(p * 11.0, 4) * 0.045 * k; }                                                       // produce, dough, flour
  return 0.0;
}

fn surface(h: Hit, ro: vec3f, rd: vec3f, m: u32) -> Surf {
  var s: Surf; let k = h.inst * 8u; let a = attrs[h.tri * 2u]; let b = attrs[h.tri * 2u + 1u]; let w = 1.0 - h.u - h.v;
  let nl = oct(a.x) * w + oct(a.y) * h.u + oct(a.z) * h.v; let gl = cross(tris[h.tri * 3u + 1u].xyz, tris[h.tri * 3u + 2u].xyz);
  let r0 = insts[k].xyz; let r1 = insts[k + 1u].xyz; let r2 = insts[k + 2u].xyz;
  s.p = ro + rd * h.t; s.n = normalize(r0 * nl.x + r1 * nl.y + r2 * nl.z); s.ng = normalize(r0 * gl.x + r1 * gl.y + r2 * gl.z);
  if (dot(s.ng, s.n) < 0.0) { s.ng = -s.ng; }
  let m0 = mats[m * 5u]; let m1 = mats[m * 5u + 1u]; let m3 = mats[m * 5u + 3u]; let m4 = mats[m * 5u + 4u];
  s.base = m0.rgb * unpack4x8unorm(b.z).rgb * insts[k + 7u].rgb; s.rough = m0.a; s.metal = m1.x; s.f0 = m1.y;
  let proc = u32(m1.w); let lp = toLocal(h.inst, s.p, 1.0); let id = insts[k + 7u].w;
  if (m3.x >= 0.0) {
    let uv = unpack2x16float(a.w) * w + unpack2x16float(b.x) * h.u + unpack2x16float(b.y) * h.v;
    let c = textureSampleLevel(tex, smp, uv, i32(m3.x), 0.0); s.base *= c.rgb; s.rough = mix(s.rough, m3.z, (1.0 - c.a) * m3.y);
  }
  if (proc == 1u) {
    let g = oak(lp, id, m0.rgb, m4.rgb); s.base = g.c * insts[k + 7u].rgb; s.rough = clamp(g.r + m0.a - 0.46, 0.1, 1.0);
    let e = 0.012; let gx = vec3f(oak(lp + vec3f(e, 0, 0), id, m0.rgb, m4.rgb).h, oak(lp + vec3f(0, e, 0), id, m0.rgb, m4.rgb).h, oak(lp + vec3f(0, 0, e), id, m0.rgb, m4.rgb).h) - g.h;
    let gw = (r0 * gx.x + r1 * gx.y + r2 * gx.z) / e * m3.w; s.n = normalize(s.n - (gw - s.n * dot(gw, s.n)));
  } else if (proc == 5u) { // thick sauce: soft lumps, seeds and a few herbs
    let q = lp * vec3f(1.0, 1.0, 1.0) + id; let lump = fbm(q * 3.4, 4); let fine = fbm(q * 11.0, 2); let herb = smoothstep(0.735, 0.77, noise(q * 6.5 + 40.0)); let seed = smoothstep(0.78, 0.8, noise(q * 9.0 + 11.0));
    s.base = mix(s.base, m4.rgb, smoothstep(0.34, 0.72, lump) * 0.75 + (fine - 0.5) * 0.35); s.base = mix(s.base, vec3f(0.055, 0.085, 0.022), herb * 0.55); s.base = mix(s.base, vec3f(0.62, 0.34, 0.1), seed * 0.3);
  } else if (proc == 8u) { // food with sauce on it: wet and dark where the sauce lies, the food showing through elsewhere
    let q = lp + id; let lump = fbm(q * 4.6, 3); let on = smoothstep(0.36, 0.6, fbm(q * vec3f(0.95, 1.5, 0.95), 3) + (noise(q * 5.0) - 0.5) * 0.12 + (m3.w - 0.5));
    let wet = m4.rgb * (0.72 + 0.75 * lump); s.base = mix(s.base, wet, on * 0.94); s.base = mix(s.base, vec3f(0.05, 0.08, 0.02), smoothstep(0.76, 0.79, noise(q * 7.5 + 40.0)) * on * 0.6); s.rough = mix(s.rough, m3.z, on);
    let e = 0.02; let b0 = fbm(q * 5.0, 3); let gx = vec3f(fbm((q + vec3f(e, 0, 0)) * 5.0, 3), fbm((q + vec3f(0, e, 0)) * 5.0, 3), fbm((q + vec3f(0, 0, e)) * 5.0, 3)) - b0; let gw = (r0 * gx.x + r1 * gx.y + r2 * gx.z) / e * 0.05 * on; s.n = normalize(s.n - (gw - s.n * dot(gw, s.n)));
  } else if (proc > 1u) {
    let e = select(0.02, 0.006, proc == 3u); let h0 = bumpH(proc, lp + id, m3.w);
    let gx = vec3f(bumpH(proc, lp + id + vec3f(e, 0, 0), m3.w), bumpH(proc, lp + id + vec3f(0, e, 0), m3.w), bumpH(proc, lp + id + vec3f(0, 0, e), m3.w)) - h0;
    let gw = (r0 * gx.x + r1 * gx.y + r2 * gx.z) / e; s.n = normalize(s.n - (gw - s.n * dot(gw, s.n)));
    if (proc == 7u) { s.base = mix(s.base, s.base * m4.rgb, smoothstep(0.35, 0.65, fbm(lp * 3.0 + id, 3))); }
  }
  s.rough = clamp(s.rough, 0.02, 1.0);
  return s;
}

/* GGX */
fn D(a2: f32, nh: f32) -> f32 { let d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (PI * d * d); }
fn V2(a2: f32, nl: f32, nv: f32) -> f32 { return 0.5 / max(nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2), 1e-6); }
fn vndf(v: vec3f, a: f32, r: vec2f) -> vec3f {
  let vh = normalize(vec3f(a * v.x, a * v.y, v.z)); let phi = 2.0 * PI * r.x; let z = (1.0 - r.y) * (1.0 + vh.z) - vh.z; let sn = sqrt(clamp(1.0 - z * z, 0.0, 1.0));
  let c = vec3f(sn * cos(phi), sn * sin(phi), z) + vh; return normalize(vec3f(a * c.x, a * c.y, max(c.z, 1e-6)));
}

fn env(d: vec3f) -> vec3f { return mix(U.envLow.rgb, U.envTop.rgb, smoothstep(-0.35, 0.75, d.y)); }

/* Direct light: look at a few lights, keep the one that matters most here, then check it isn't blocked */
struct Lit { c: vec3f, g: u32 };
fn direct(s: Surf, v: vec3f, spec: bool) -> Lit {
  let n = U.count.x; var out = Lit(vec3f(0.0), 0u); if (n == 0u) { return out; }
  let a = s.rough * s.rough; let a2 = a * a; let nv = max(dot(s.n, v), 1e-3); let F0 = mix(vec3f(s.f0), s.base, s.metal);
  var sum = 0.0; var bestC = vec3f(0.0); var bestP = 0.0; var bestD = vec3f(0.0); var bestT = 0.0; var bestG = 0u; let M = 8; let r0 = rnd2();
  for (var i = 0; i < M; i++) {
    let x = fract(r0.x + f32(i) / f32(M)); var lo = 0u; var hi = n - 1u;
    loop { if (lo >= hi) { break; } let mid = (lo + hi) / 2u; if (lights[mid * 4u].w <= x) { lo = mid + 1u; } else { hi = mid; } }
    let l0 = lights[lo * 4u]; let l1 = lights[lo * 4u + 1u]; let l2 = lights[lo * 4u + 2u]; let l3 = lights[lo * 4u + 3u];
    var r = rnd2(); if (r.x + r.y > 1.0) { r = 1.0 - r; }
    let q = l0.xyz + l1.xyz * r.x + l2.xyz * r.y - s.p; let d2 = dot(q, q); let dist = sqrt(d2); let l = q / dist;
    let nl = dot(s.n, l); let cr = cross(l1.xyz, l2.xyz); let ln = -dot(normalize(cr), l);
    if (nl <= 0.0 || ln <= 0.0 || dot(s.ng, l) <= 0.0) { continue; }
    let hv = normalize(l + v); let nh = max(dot(s.n, hv), 0.0); let F = F0 + (1.0 - F0) * p5(dot(hv, v));
    var f = s.base * (1.0 - s.metal) * (1.0 - F) / PI; if (spec) { f += F * D(a2, nh) * V2(a2, nl, nv); }
    let c = l3.rgb * f * nl * ln / d2; let ph = lum(c); let wgt = ph / l2.w; // l2.w: chance of picking this spot, per square inch
    sum += wgt; if (wgt > 0.0 && rnd() * sum < wgt) { bestC = c; bestP = ph; bestD = l; bestT = dist; bestG = bitcast<u32>(l3.w); }
  }
  if (bestP <= 0.0) { return out; }
  out.c = bestC * (sum / (f32(M) * bestP)) * passes(s.p + s.ng * 4e-4, bestD, bestT - 2e-3); out.g = bestG; return out;
}

fn fres(c0: f32, eta: f32) -> f32 { let c = abs(c0); let g2 = 1.0 / (eta * eta) - 1.0 + c * c; if (g2 < 0.0) { return 1.0; } let g = sqrt(g2); let a = (g - c) / (g + c); let b = (c * (g + c) - 1.0) / (c * (g - c) + 1.0); return 0.5 * a * a * (1.0 + b * b); }

@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) gid: vec3u) {
  let px = gid.xy + U.tile.xy; if (any(gid.xy >= U.tile.zw) || any(px >= U.size.xy)) { return; }
  let pix = px.y * U.size.x + px.x; seed = hash2(px.x + 7919u, px.y + 104729u); rng = hash2(seed, U.size.z + 77u);
  var L: array<vec3f, 6>; var fa = vec4f(0.0); var fn_ = vec4f(0.0);
  var s = 0u; var alive = false; var o = vec3f(0.0); var d = vec3f(0.0); var T = vec3f(1.0); var C: array<vec3f, 3>;
  var mode = 0u; var deep = 0u; var seg = 0u; var first = true; var inside = NONE; var dist = 0.0;
  loop {
    if (!alive) {
      if (s >= U.size.w) { break; }
      smpl = U.size.z + s; dim = 0u; let j = rnd2(); let q = rnd2();
      let r = vec2f(j.x + 0.0, j.y); // a box as wide as the pixel, softened by a tent
      let tent = select(1.0 - sqrt(2.0 - 2.0 * r), sqrt(2.0 * r) - 1.0, r < vec2f(0.5)) * 0.72;
      let sc = (vec2f(px) + 0.5 + tent) / vec2f(U.size.xy) * 2.0 - 1.0;
      let dir = U.fwd.xyz + U.right.xyz * (sc.x + U.lens.z) + U.up.xyz * (-sc.y + U.lens.w); // not normalized: lands on the plane one unit ahead
      let ang = 2.0 * PI * q.x; let rad = sqrt(q.y) * U.lens.x; let off = normalize(U.right.xyz) * cos(ang) * rad + normalize(U.up.xyz) * sin(ang) * rad;
      let focus = U.pos.xyz + dir * U.lens.y; o = U.pos.xyz + off; d = normalize(focus - o);
      T = vec3f(1.0); C = array<vec3f, 3>(); mode = 0u; deep = 0u; seg = 0u; first = true; inside = NONE; dist = 0.0; alive = true;
    }
    var end = false;
    let h = closest(o, d, 1e6); seg++;
    if (h.tri == NONE) {
      C[0] += min(T * env(d), vec3f(U.opt.x)); if (first) { fa += vec4f(1.0, 1.0, 1.0, 400.0); first = false; } end = true;
    } else {
      dist += h.t; let m = matOf(h.inst, tris[h.tri * 3u].w); let m1 = mats[m * 5u + 1u];
      if (inside != NONE) { T *= exp(-mats[inside * 5u + 4u].rgb * h.t); }
      if (m1.z == 2.0) {
        let gn = cross(tris[h.tri * 3u + 1u].xyz, tris[h.tri * 3u + 2u].xyz); let k = h.inst * 8u; let nw = insts[k].xyz * gn.x + insts[k + 1u].xyz * gn.y + insts[k + 2u].xyz * gn.z;
        let e = mats[m * 5u + 2u]; let g = u32(e.w);
        if (dot(nw, d) < 0.0 && mode != 1u) { var c = T * e.rgb; if (mode == 2u) { c = min(c, vec3f(U.opt.y)); } C[g] += c; }
        if (first) { fa += vec4f(1.0, 1.0, 1.0, dist); fn_ += vec4f(-d, 0.0); first = false; } end = true;
      } else if (m1.z == 1.0) {
        let sf = surface(h, o, d, m); let front = dot(d, sf.ng) < 0.0; let n = select(-sf.n, sf.n, front); let gn = select(-sf.ng, sf.ng, front);
        let eta = select(mats[m * 5u + 4u].w, 1.0 / mats[m * 5u + 4u].w, front); let c = min(-dot(d, n), 1.0); let F = fres(c, eta); let r = rnd2();
        if (r.x < F || c <= 0.0) { d = reflect(d, n); if (dot(d, gn) < 0.0) { d = reflect(d, gn); } o = sf.p + gn * 2e-4; if (mode == 1u) { mode = 2u; } }
        else { let k2 = 1.0 - eta * eta * (1.0 - c * c); d = normalize(eta * d + (eta * c - sqrt(max(k2, 0.0))) * n); o = sf.p - gn * 2e-4; inside = select(NONE, m, front); if (front) { T *= mats[m * 5u].rgb; } }
      } else {
        var sf = surface(h, o, d, m); let v = -d; if (dot(sf.ng, v) < 0.0) { sf.ng = -sf.ng; sf.n = -sf.n; }
        if (dot(sf.n, v) < 0.02) { sf.n = normalize(sf.n + v * (0.02 - dot(sf.n, v)) * 1.05); }
        if (first) { fa += vec4f(mix(sf.base, vec3f(1.0), sf.metal * 0.3), dist); fn_ += vec4f(sf.n, 0.0); first = false; }
        let a = sf.rough * sf.rough; let nv = max(dot(sf.n, v), 1e-3); let F0 = mix(vec3f(sf.f0), sf.base, sf.metal); let Fv = F0 + (max(vec3f(1.0 - sf.rough), F0) - F0) * p5(nv);
        let dif = sf.base * (1.0 - sf.metal); let ls = lum(Fv); let ld = lum(dif * (1.0 - Fv)); let ps = select(clamp(ls / (ls + ld + 1e-6), 0.12, 0.9), 1.0, ld < 1e-4);
        let wide = sf.rough >= SMOOTH; let li = direct(sf, v, wide); var c = T * li.c; if (deep > 0u) { c = min(c, vec3f(U.opt.x)); } C[li.g] += c;
        let r = rnd2(); let q = rnd2(); let B = basis(sf.n);
        if (r.x < ps) {
          let vl = vec3f(dot(v, B[0]), dot(v, B[1]), dot(v, B[2])); let hl = vndf(vl, a, q); let ll = reflect(-vl, hl);
          if (ll.z <= 0.0) { end = true; } else {
            let F = F0 + (1.0 - F0) * p5(max(dot(ll, hl), 0.0)); let a2 = a * a; let g1 = 2.0 * vl.z / (vl.z + sqrt(a2 + (1.0 - a2) * vl.z * vl.z)); let g2 = 4.0 * ll.z * vl.z * V2(a2, ll.z, vl.z);
            T *= F * (g2 / max(g1, 1e-6)) / ps; d = B * ll; mode = select(select(2u, 0u, mode == 0u), 1u, wide); }
        } else {
          let ph = 2.0 * PI * q.x; let rr = sqrt(q.y); d = normalize(B * vec3f(rr * cos(ph), rr * sin(ph), sqrt(max(1.0 - q.y, 0.0)))); T *= dif * (1.0 - Fv) / (1.0 - ps); mode = 1u;
        }
        if (dot(d, sf.ng) <= 0.0) { end = true; }
        o = sf.p + sf.ng * 3e-4; deep++;
        if (deep > U.count.z) { end = true; } else if (deep > 2u) { let keep = clamp(max(T.x, max(T.y, T.z)), 0.05, 0.95); if (rnd() > keep) { end = true; } T /= keep; }
      }
    }
    if (seg > 40u) { end = true; }
    if (end) { let hf = (smpl & 1u) * 3u; for (var g = 0u; g < 3u; g++) { let c = C[g]; if (all(c >= vec3f(0.0)) && all(c < vec3f(1e5))) { L[g + hf] += c; } } s++; alive = false; }
  }
  let b = pix * LAYERS; for (var i = 0u; i < 6u; i++) { film[b + i] += vec4f(L[i], 0.0); }
  film[b + 6u] += fa; film[b + 7u] += vec4f(fn_.xyz, f32(U.size.w));
}
