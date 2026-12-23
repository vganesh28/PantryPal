// Non-local means. The picture was made twice (odd and even samples); each half decides how to clean the other, so grain can't vouch for itself.
struct Uni { w: u32, h: u32, g: u32, y0: u32, r: u32, rows: u32, k: f32, spp: f32 };
@group(0) @binding(0) var<uniform> U: Uni;
@group(0) @binding(1) var<storage, read> film: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> out: array<vec4f>;
fn at(p: vec2i) -> u32 { let q = clamp(p, vec2i(0), vec2i(i32(U.w) - 1, i32(U.h) - 1)); return (u32(q.y) * U.w + u32(q.x)) * 8u; }
fn alb(i: u32) -> vec4f { return film[i + 6u] / U.spp; }
fn squeeze(c: vec3f) -> vec3f { return c / (1.0 + max(c.x, max(c.y, c.z))); }
fn loosen(c: vec3f) -> vec3f { return c / max(1.0 - max(c.x, max(c.y, c.z)), 0.004); }
fn part(i: u32, hf: u32, a: vec3f) -> vec3f { return squeeze(film[i + U.g + hf * 3u].rgb * 2.0 / U.spp / a); }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy) + vec2i(0, i32(U.y0)); if (id.x >= U.w || id.y >= U.rows) { return; }
  let ip = at(p); let A = alb(ip); let ap = A.rgb + 0.06; let np = film[ip + 7u].xyz / U.spp; let R = i32(U.r); let o = (u32(p.y) * U.w + u32(p.x)) * 4u;
  if (U.g == 0u) { out[o + 3u] = A; }
  if (U.k <= 0.0) { out[o + U.g] = vec4f((film[ip + U.g].rgb + film[ip + U.g + 3u].rgb) / U.spp, 1.0); return; }
  // how grainy this spot is, from how much the halves disagree nearby
  var vr = 0.0; for (var y = -2; y <= 2; y++) { for (var x = -2; x <= 2; x++) { let i = at(p + vec2i(x, y)); let a = alb(i).rgb + 0.06; let e = part(i, 0u, a) - part(i, 1u, a); vr += dot(e, e) / 12.0; } } vr = vr / 25.0 + 1e-7;
  var s0 = vec3f(0.0); var s1 = vec3f(0.0); var w0 = 0.0; var w1 = 0.0;
  for (var y = -R; y <= R; y++) { for (var x = -R; x <= R; x++) {
    let q = p + vec2i(x, y); if (q.x < 0 || q.y < 0 || q.x >= i32(U.w) || q.y >= i32(U.h)) { continue; }
    let iq = at(q); let aq = alb(iq); let nq = film[iq + 7u].xyz / U.spp;
    let da = A.rgb - aq.rgb; let dn = np - nq; let dz = (A.a - aq.a) / (0.02 * A.a + 0.05);
    let ft = dot(da, da) / 0.0035 + dot(dn, dn) / 0.035 + dz * dz * 0.35; if (ft > 9.0) { continue; }
    var d0 = 0.0; var d1 = 0.0; for (var j = -1; j <= 1; j++) { for (var i = -1; i <= 1; i++) { let u = at(p + vec2i(i, j)); let v = at(q + vec2i(i, j)); let au = alb(u).rgb + 0.06; let av = alb(v).rgb + 0.06; let e0 = part(u, 0u, au) - part(v, 0u, av); let e1 = part(u, 1u, au) - part(v, 1u, av); d0 += dot(e0, e0); d1 += dot(e1, e1); } }
    let n0 = max(d0 / 27.0 - 2.0 * vr * 2.0, 0.0) / (vr * 2.0 * U.k * U.k * 0.35 + 1e-7); let n1 = max(d1 / 27.0 - 2.0 * vr * 2.0, 0.0) / (vr * 2.0 * U.k * U.k * 0.35 + 1e-7);
    let a = exp(-n0 - ft); let b = exp(-n1 - ft); let av = aq.rgb + 0.06; s1 += part(iq, 1u, av) * a; w0 += a; s0 += part(iq, 0u, av) * b; w1 += b;
  } }
  let c = (s1 / max(w0, 1e-6) + s0 / max(w1, 1e-6)) * 0.5; out[o + U.g] = vec4f(loosen(c) * ap, 1.0);
}
