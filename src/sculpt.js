// Digital clay for the characters. A body is described as simple masses (balls, limbs, slabs) that melt into one
// another, and turned into one continuous skin that bends at the joints. Armour is cut out of that same skin: a
// panel is a region of the surface, raised with a crisp bevel, so every plate follows the body underneath it.
//   Part   - masses + panels. add masses with ball / limb / slab, armour with panel.
//   bake   - parts to one geometry per material, shared by every character with the same design.
// All masses and regions are given in the space of the bone they belong to, in metres.
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _x = new THREE.Vector3(), _z = new THREE.Vector3();
const BALL = 0, LIMB = 1, SLAB = 2;

export class Part {
  // cell: size of the detail it can hold. base: material of the bare skin. blur: how far a joint's bend spreads.
  constructor({ cell = 0.011, base = 'suit', blur = 0.02, ao = 1 } = {}) { this.cell = cell; this.base = base; this.blur = blur; this.ao = ao; this.masses = []; this.panels = []; this.guard = null; } // guard: keeps panels of the torso off the arms
  _add(bone, type, local, params, { k = 0.03, cut = false, weight = 1 } = {}) {
    const m = local.premultiply(bone.matrixWorld), inv = m.clone().invert().elements, c = new THREE.Vector3().setFromMatrixPosition(m);
    if (type === LIMB) c.addScaledVector(_a.setFromMatrixColumn(m, 1), params[0] / 2);
    const reach = type === BALL ? Math.max(...params) : type === LIMB ? params[0] / 2 + Math.max(params[1], params[2]) * Math.max(1, params[3], params[4]) : Math.hypot(params[0], params[1], params[2]) + params[3];
    this.masses.push({ type, bone: bone.userData.i, i: inv, p: params, k, cut, weight, c, reach });
    return this;
  }
  // an egg: centre, half sizes
  ball(bone, c, r, o = {}) { return this._add(bone, BALL, new THREE.Matrix4().compose(_a.fromArray(c), _q.setFromEuler(_e.fromArray([...(o.rot || [0, 0, 0]), 'XYZ'])), _s), typeof r === 'number' ? [r, r, r] : r, o); }
  // a tapered limb from a to b; wide and deep squash its cross-section (deep is towards the bone's +Z)
  limb(bone, a, b, ra, rb, o = {}) {
    _a.fromArray(a); _b.fromArray(b).sub(_a); const h = Math.max(1e-4, _b.length()); _b.divideScalar(h);
    _z.fromArray(o.front || (Math.abs(_b.z) > 0.9 ? [0, 1, 0] : [0, 0, 1])); _z.addScaledVector(_b, -_z.dot(_b)).normalize(); _x.crossVectors(_b, _z);
    return this._add(bone, LIMB, new THREE.Matrix4().makeBasis(_x, _b, _z).setPosition(_a), [h, ra, rb, o.wide || 1, o.deep || 1], o);
  }
  // a rounded slab: centre, half sizes, edge radius, and how much its top narrows (0 to 1)
  slab(bone, c, h, r, o = {}) { return this._add(bone, SLAB, new THREE.Matrix4().compose(_a.fromArray(c), _q.setFromEuler(_e.fromArray([...(o.rot || [0, 0, 0]), 'XYZ'])), _s), [h[0] - r, h[1] - r, h[2] - r, r, o.taper || 0, o.taperZ ?? o.taper ?? 0], o); }
  // armour: a region of the skin (see front, back, side, wrap) in its own material, t metres proud with a rounded edge
  panel(mat, region, { t = 0.009, edge = 0.008, sink = 0.004, fine = edge < 0.0055 ? 2 : region.fine ? 1 : 0 } = {}) { this.panels.push({ mat, region, t, edge, sink, fine }); return this; }
}

function massDist(m, x, y, z) {
  const i = m.i, p = m.p, X = i[0] * x + i[4] * y + i[8] * z + i[12], Y = i[1] * x + i[5] * y + i[9] * z + i[13], Z = i[2] * x + i[6] * y + i[10] * z + i[14];
  if (m.type === BALL) {
    const a = X / p[0], b = Y / p[1], c = Z / p[2], k0 = Math.sqrt(a * a + b * b + c * c);
    if (k0 < 1e-5) return -Math.min(p[0], p[1], p[2]);
    const d = a / p[0], e = b / p[1], f = c / p[2]; return k0 * (k0 - 1) / Math.sqrt(d * d + e * e + f * f);
  }
  if (m.type === LIMB) {
    const h = p[0], r1 = p[1], r2 = p[2], sx = p[3], sz = p[4], u = X / sx, w = Z / sz, q = Math.sqrt(u * u + w * w), b = (r1 - r2) / h, a = Math.sqrt(Math.max(0, 1 - b * b)), k = -b * q + a * Y;
    const d = k < 0 ? Math.sqrt(q * q + Y * Y) - r1 : k > a * h ? Math.sqrt(q * q + (Y - h) * (Y - h)) - r2 : a * q + b * Y - r1;
    return d * Math.min(1, sx, sz);
  }
  const v = Math.max(-1, Math.min(1, Y / (p[1] + p[3]))), tx = 1 - p[4] * (v + 1) / 2, tz = 1 - p[5] * (v + 1) / 2;
  const dx = Math.abs(X) - p[0] * tx, dy = Math.abs(Y) - p[1], dz = Math.abs(Z) - p[2] * tz, ax = Math.max(dx, 0), ay = Math.max(dy, 0), az = Math.max(dz, 0);
  return Math.sqrt(ax * ax + ay * ay + az * az) + Math.min(0, Math.max(dx, dy, dz)) - p[3];
}
function dist(L, x, y, z) {
  let d = 1e3;
  for (let n = 0; n < L.length; n++) {
    const m = L[n], k = m.k; let b = massDist(m, x, y, z);
    if (m.cut) { b = -b; const h = Math.max(k - Math.abs(d - b), 0) / k; d = Math.max(d, b) + h * h * k * 0.25; }
    else { const h = Math.max(k - Math.abs(d - b), 0) / k; d = Math.min(d, b) - h * h * k * 0.25; }
  }
  return d;
}

// The skin over a part's masses: { p, n, b, w, t, ao }
const B = 6;
function* skin(part) {
  const c = part.cell, M = part.masses, lo = [1e3, 1e3, 1e3], hi = [-1e3, -1e3, -1e3];
  for (const m of M) if (!m.cut) m.c.toArray().forEach((v, a) => { lo[a] = Math.min(lo[a], v - m.reach); hi[a] = Math.max(hi[a], v + m.reach); });
  const nb = lo.map((v, a) => Math.ceil((hi[a] - v + 4 * c) / (B * c))), o = lo.map((v) => v - 2 * c), NX = nb[0] * B + 1, NY = nb[1] * B + 1, NZ = nb[2] * B + 1;
  const F = new Float32Array(NX * NY * NZ).fill(9), V = new Int32Array(NX * NY * NZ).fill(-1), half = B * c / 2, R = half * 1.7321, live = [];
  for (let k = 0; k < nb[2]; k++, yield) for (let j = 0; j < nb[1]; j++) for (let i = 0; i < nb[0]; i++) {
    const x = o[0] + i * B * c + half, y = o[1] + j * B * c + half, z = o[2] + k * B * c + half, L = [], wide = []; // wide: masses close enough to shade this block
    let any = false;
    for (const m of M) { const ex = x - m.c.x, ey = y - m.c.y, ez = z - m.c.z; if (Math.sqrt(ex * ex + ey * ey + ez * ez) > m.reach + R + m.k + 0.07) continue; const d = massDist(m, x, y, z); if (d > (R + m.k + 0.06) * 1.7 + 0.02) continue; wide.push(m); if (d > (R + m.k) * 1.7 + 0.02) continue; L.push(m); any ||= !m.cut; }
    if (!any || Math.abs(dist(L, x, y, z)) > R * 1.5 + 0.01) continue;
    live.push([i, j, k, L, wide]);
    for (let r = 0; r <= B; r++) for (let q = 0; q <= B; q++) for (let p = 0; p <= B; p++) { const at = ((k * B + r) * NY + j * B + q) * NX + i * B + p; if (F[at] === 9) F[at] = dist(L, o[0] + (i * B + p) * c, o[1] + (j * B + q) * c, o[2] + (k * B + r) * c); }
  }
  const S = { p: [], n: [], b: [], w: [], t: [], ao: [] }, E = c * 0.35, sy = NX, sz = NX * NY;
  const corner = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1], edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], g = [0, 0, 0];
  const grad = (L, x, y, z) => { g[0] = dist(L, x + E, y, z) - dist(L, x - E, y, z); g[1] = dist(L, x, y + E, z) - dist(L, x, y - E, z); g[2] = dist(L, x, y, z + E) - dist(L, x, y, z - E); const l = Math.hypot(g[0], g[1], g[2]) || 1; g[0] /= l; g[1] /= l; g[2] /= l; return l / (2 * E); };
  let turn = 0;
  for (const [i, j, k, L, far] of live) for (let r = (++turn % 12 || (yield), 0); r < B; r++) for (let q = 0; q < B; q++) for (let p = 0; p < B; p++) {
    const I = i * B + p, J = j * B + q, K = k * B + r, at = (K * NY + J) * NX + I; let neg = 0;
    for (let e = 0; e < 8; e++) if (F[at + corner[e]] < 0) neg++;
    if (!neg || neg === 8) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [u, v] of edges) { const a = F[at + corner[u]], b = F[at + corner[v]]; if (a < 0 === b < 0) continue; const f = a / (a - b); x += (u & 1) + ((v & 1) - (u & 1)) * f; y += (u >> 1 & 1) + ((v >> 1 & 1) - (u >> 1 & 1)) * f; z += (u >> 2) + ((v >> 2) - (u >> 2)) * f; n++; }
    x = o[0] + (I + x / n) * c; y = o[1] + (J + y / n) * c; z = o[2] + (K + z / n) * c;
    for (let s = 0; s < 2; s++) { const sl = Math.max(0.5, grad(L, x, y, z)), d = Math.max(-c, Math.min(c, dist(L, x, y, z) / sl)); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; }
    grad(L, x, y, z);
    V[at] = S.p.length / 3; S.p.push(x, y, z); S.n.push(g[0], g[1], g[2]);
    // crevices sit in shade
    const near = dist(far, x + g[0] * 0.02, y + g[1] * 0.02, z + g[2] * 0.02) / 0.02, wide = dist(far, x + g[0] * 0.06, y + g[1] * 0.06, z + g[2] * 0.06) / 0.06;
    S.ao.push(1 - part.ao * (1 - Math.max(0.25, Math.min(1, 0.15 + 0.5 * Math.min(1, near) + 0.5 * Math.min(1, wide)))));
    // follow the bones whose masses are nearest
    const W = new Map(); for (const m of L) if (!m.cut && m.weight) W.set(m.bone, (W.get(m.bone) || 0) + m.weight * Math.exp(-Math.max(-0.03, massDist(m, x, y, z)) / part.blur));
    const top = [...W].sort((u, v) => v[1] - u[1]).slice(0, 4), sum = top.reduce((u, v) => u + v[1], 0) || 1;
    for (let e = 0; e < 4; e++) { S.b.push(top[e] ? top[e][0] : 0); S.w.push(top[e] ? top[e][1] / sum : e ? 0 : top.length ? 0 : 1); }
  }
  const quad = (a, b, d, e, flip) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; if (flip) S.t.push(a, d, b, a, e, d); else S.t.push(a, b, d, a, d, e); };
  for (const [i, j, k] of live) for (let r = 0; r < B; r++) for (let q = 0; q < B; q++) for (let p = 0; p < B; p++) {
    const I = i * B + p, J = j * B + q, K = k * B + r, at = (K * NY + J) * NX + I, f = F[at] < 0;
    if (J && K && F[at + 1] < 0 !== f) quad(V[at - sy - sz], V[at - sz], V[at], V[at - sy], !f);
    if (I && K && F[at + sy] < 0 !== f) quad(V[at - 1 - sz], V[at - 1], V[at], V[at - sz], !f);
    if (I && J && F[at + sz] < 0 !== f) quad(V[at - 1 - sy], V[at - sy], V[at], V[at - 1], !f);
  }
  return S;
}

// Cut the triangles of a skin along f = 0, so that no triangle crosses the line. f holds one value per vertex and grows with it.
function split(S, f, eps) {
  for (let i = 0; i < f.length; i++) if (Math.abs(f[i]) < eps) f[i] = 0;
  const made = new Map(), out = [], N = 1 << 21;
  const mid = (a, b) => {
    const key = a < b ? a * N + b : b * N + a; let v = made.get(key); if (v !== undefined) return v;
    const k = f[a] / (f[a] - f[b]), L = (A, n) => { for (let i = 0; i < n; i++) A.push(A[a * n + i] + (A[b * n + i] - A[a * n + i]) * k); };
    v = S.p.length / 3; L(S.p, 3); L(S.n, 3); L(S.ao, 1); const l = Math.hypot(S.n[v * 3], S.n[v * 3 + 1], S.n[v * 3 + 2]) || 1; for (let i = 0; i < 3; i++) S.n[v * 3 + i] /= l;
    const W = new Map(); for (const [u, q] of [[a, 1 - k], [b, k]]) for (let i = 0; i < 4; i++) { const w = S.w[u * 4 + i] * q; if (w) W.set(S.b[u * 4 + i], (W.get(S.b[u * 4 + i]) || 0) + w); }
    const top = [...W].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((x, y) => x + y[1], 0) || 1; for (let i = 0; i < 4; i++) { S.b.push(top[i] ? top[i][0] : 0); S.w.push(top[i] ? top[i][1] / sum : 0); }
    if (S.z) S.z.push(S.z[a] + (S.z[b] - S.z[a]) * k); if (S.z !== f) f.push(0); else f[v] = 0;
    made.set(key, v); return v;
  };
  for (let i = 0; i < S.t.length; i += 3) {
    const T = [S.t[i], S.t[i + 1], S.t[i + 2]], lo = Math.min(f[T[0]], f[T[1]], f[T[2]]), hi = Math.max(f[T[0]], f[T[1]], f[T[2]]);
    if (lo >= 0 || hi <= 0) { out.push(...T); continue; }
    const neg = [], pos = [];
    for (let e = 0; e < 3; e++) { const a = T[e], b = T[(e + 1) % 3]; if (f[a] <= 0) neg.push(a); if (f[a] >= 0) pos.push(a); if (f[a] * f[b] < 0) { const v = mid(a, b); neg.push(v); pos.push(v); } }
    for (const P of [neg, pos]) for (let e = 2; e < P.length; e++) out.push(P[0], P[e - 1], P[e]);
  }
  S.t = out;
}
// Halve the triangles that lie near the line, so narrow strips and tight corners stay clean.
function refine(S, z, near) {
  const made = new Map(), out = [], N = 1 << 21;
  const mid = (a, b) => {
    if (Math.min(Math.abs(z[a]), Math.abs(z[b])) > near && z[a] * z[b] > 0) return -1;
    const key = a < b ? a * N + b : b * N + a; let v = made.get(key); if (v !== undefined) return v;
    v = S.ao.length; for (let i = 0; i < 3; i++) S.p.push((S.p[a * 3 + i] + S.p[b * 3 + i]) / 2); let l = 0; for (let i = 0; i < 3; i++) { const q = S.n[a * 3 + i] + S.n[b * 3 + i]; S.n.push(q); l += q * q; } l = Math.sqrt(l) || 1; for (let i = 0; i < 3; i++) S.n[v * 3 + i] /= l;
    const u = S.w[a * 4] > S.w[b * 4] ? b : a; for (let i = 0; i < 4; i++) { S.b.push(S.b[u * 4 + i]); S.w.push(S.w[u * 4 + i]); } // the blend of the more mixed end
    S.ao.push((S.ao[a] + S.ao[b]) / 2); z.push((z[a] + z[b]) / 2); made.set(key, v); return v;
  };
  for (let i = 0; i < S.t.length; i += 3) {
    let T = [S.t[i], S.t[i + 1], S.t[i + 2]], m = [mid(T[0], T[1]), mid(T[1], T[2]), mid(T[2], T[0])]; const n = m.filter((v) => v >= 0).length;
    if (!n) { out.push(...T); continue; }
    if (n === 3) { out.push(T[0], m[0], m[2], m[0], T[1], m[1], m[2], m[1], T[2], m[0], m[1], m[2]); continue; }
    const P = []; for (let e = 0; e < 3; e++) { P.push(T[e]); if (m[e] >= 0) P.push(m[e]); }
    const s = P.findIndex((v) => m.includes(v)); for (let e = 2; e < P.length; e++) out.push(P[s], P[(s + e - 1) % P.length], P[(s + e) % P.length]);
  }
  S.t = out;
}
// Keep only the triangles for which keep(z of its three corners) holds, dropping unused vertices.
function extract(S, z, keep) {
  const map = new Int32Array(S.ao.length).fill(-1), O = { p: [], n: [], b: [], w: [], t: [], ao: [], z: [], back: [] };
  for (let i = 0; i < S.t.length; i += 3) {
    if (!keep(z[S.t[i]], z[S.t[i + 1]], z[S.t[i + 2]])) continue;
    for (let e = 0; e < 3; e++) {
      const v = S.t[i + e]; let u = map[v];
      if (u < 0) { u = map[v] = O.ao.length; O.back.push(v); for (let q = 0; q < 3; q++) { O.p.push(S.p[v * 3 + q]); O.n.push(S.n[v * 3 + q]); } for (let q = 0; q < 4; q++) { O.b.push(S.b[v * 4 + q]); O.w.push(S.w[v * 4 + q]); } O.ao.push(S.ao[v]); O.z.push(z[v]); }
      O.t.push(u);
    }
  }
  return O;
}
// The region's edge distance over the surface, in true metres near its line.
function measure(S, area, band, guard) {
  const region = guard && area.torso ? (x, y, z) => Math.max(area(x, y, z), guard(x, y, z)) : area;
  const n = S.ao.length, z = new Array(n), E = 0.003;
  S.g = new Array(n * 3).fill(0);
  for (let i = 0; i < n; i++) {
    const x = S.p[i * 3], y = S.p[i * 3 + 1], w = S.p[i * 3 + 2], d = region(x, y, w); z[i] = d;
    if (Math.abs(d) > band) continue;
    const a = S.n[i * 3], b = S.n[i * 3 + 1], c = S.n[i * 3 + 2]; let gx = (region(x + E, y, w) - d) / E, gy = (region(x, y + E, w) - d) / E, gz = (region(x, y, w + E) - d) / E;
    const s = gx * a + gy * b + gz * c; gx -= a * s; gy -= b * s; gz -= c * s; const l = Math.hypot(gx, gy, gz);
    if (l > 0.15) { z[i] = d / l; S.g[i * 3] = gx / l; S.g[i * 3 + 1] = gy / l; S.g[i * 3 + 2] = gz / l; }
  }
  return z;
}
function armour(S, P, cell, guard) {
  const z0 = measure(S, P.region, 0.05, guard), eps = cell * 0.06, b = P.edge, near = P.fine ? cell * 1.3 : 0;
  let O = extract(S, z0, (a, q, c) => a < near || q < near || c < near); if (!O.t.length) return [null, z0];
  for (let i = 0; i < P.fine; i++) { refine(O, O.z, near / (i + 1)); O.z = measure(O, P.region, 0.05, guard); }
  split(O, O.z, eps / (P.fine + 1)); O = extract(O, O.z, (a, q, c) => a <= 0 && q <= 0 && c <= 0 && a + q + c < 0); if (!O.t.length) return [null, z0];
  for (const at of [0.3 * b, b]) { const f = O.z.map((v) => v + at); split(O, f, eps * 0.5); }
  const keep = O.z; measure(O, P.region, 0.05, guard); O.z = keep;
  for (let i = 0; i < O.ao.length; i++) {
    const d = -O.z[i], k = d / b, h = d <= 1e-6 ? -P.sink : k <= 0.3 ? -P.sink + (P.t * 0.72 + P.sink) * k / 0.3 : k < 1 ? P.t * (0.72 + 0.28 * Math.sin((k - 0.3) / 0.7 * 1.5708)) : P.t;
    const lean = (d <= 1e-6 ? 1.25 : k <= 0.3 ? 1.25 - 0.45 * k / 0.3 : k < 1 ? 0.8 * (1 - (k - 0.3) / 0.7) : 0) * (P.t < 0 ? -1 : 1), cs = Math.cos(lean), sn = Math.sin(lean);
    for (let q = 0; q < 3; q++) { const nq = O.n[i * 3 + q]; O.p[i * 3 + q] += nq * h; O.n[i * 3 + q] = nq * cs + O.g[i * 3 + q] * sn; }
    const l = Math.hypot(O.n[i * 3], O.n[i * 3 + 1], O.n[i * 3 + 2]) || 1; for (let q = 0; q < 3; q++) O.n[i * 3 + q] /= l;
    O.ao[i] = Math.max(0.5, O.ao[i]) * (d <= 1e-6 ? 0.35 : 1);
  }
  return [O, z0];
}

// parts -> { material name: geometry }. Bones must be numbered (userData.i) and standing in their rest pose.
export function bake(parts) { const g = baking(parts); let r; do r = g.next(); while (!r.done); return r.value; }
// The same in small steps of a few milliseconds each, to spread over many frames.
export function* baking(parts) {
  const out = {};
  const put = (mat, S) => { const o = out[mat] ||= { p: [], n: [], b: [], w: [], t: [], ao: [] }, base = o.ao.length; for (const k of ['p', 'n', 'b', 'w', 'ao']) for (let i = 0; i < S[k].length; i++) o[k].push(S[k][i]); for (let i = 0; i < S.t.length; i++) o.t.push(S.t[i] + base); };
  for (const part of parts.flat(3)) {
    if (part.sheet) { put(part.sheet, part); continue; } // ready-made cloth
    let S = yield* skin(part), cover = new Array(S.ao.length).fill(1);
    for (const P of part.panels) {
      yield;
      const [O, z] = armour(S, P, part.cell, part.guard); if (!O) continue; put(P.mat, O);
      if (P.t < 0) { S.z = cover; split(S, z, part.cell * 0.06); const near = S.z.map((v, i) => Math.min(v, Math.abs(z[i]) + 0.006)); S.z = null; S = extract(S, z, (a, b, c) => a + b + c > 0); cover = S.back.map((i) => near[i]); continue; } // sunk panels need a hole to sit in
      for (let i = 0; i < cover.length; i++) cover[i] = Math.min(cover[i], z[i]);
    }
    if (!part.base) continue; // only the panels were wanted
    for (let i = 0; i < cover.length; i++) if (cover[i] < 0.02) S.ao[i] *= 0.35 + 0.65 * Math.max(0, cover[i] / 0.02); // panels shade the seams between them
    if (part.panels.length) { const hide = -Math.max(0.012, part.cell * 1.1); put(part.base, extract(S, cover, (a, b, c) => a > hide || b > hide || c > hide)); } else put(part.base, S);
  }
  for (const k in out) {
    yield;
    const o = out[k], g = new THREE.BufferGeometry(), col = new Uint8Array(o.ao.length * 3); o.ao.forEach((v, i) => col.fill(Math.round(Math.max(0, Math.min(1, v)) * 255), i * 3, i * 3 + 3));
    g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
    g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(o.b, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(Uint16Array.from(o.w, (v) => Math.round(v * 65535)), 4, true)); g.setIndex(o.t);
    g.setAttribute('aRest', g.attributes.position); // battle damage marks sit where the skin sat at rest
    out[k] = g;
  }
  return out;
}

// Cloth: a sheet of rows by cols points. at(u, v) gives its rest position (u -1 to 1 across, v 0 to 1 down) and
// weigh(u, v) the bones that carry it, as [bone, weight] pairs.
export function sheet(mat, rows, cols, at, weigh) {
  const S = { sheet: mat, p: [], n: [], b: [], w: [], t: [], ao: [] }, U = (j) => j / cols * 2 - 1, W = (i) => i / rows;
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const u = U(j), v = W(i), p = at(u, v), a = at(u + 0.01, v), b = at(u, v + 0.01), dx = [0, 1, 2].map((k) => a[k] - p[k]), dy = [0, 1, 2].map((k) => b[k] - p[k]), n = [dx[1] * dy[2] - dx[2] * dy[1], dx[2] * dy[0] - dx[0] * dy[2], dx[0] * dy[1] - dx[1] * dy[0]], l = Math.hypot(...n) || 1;
    S.p.push(...p.slice(0, 3)); S.n.push(-n[0] / l, -n[1] / l, -n[2] / l); S.ao.push(p[3] ?? 1);
    const g = weigh(u, v).filter((e) => e[1] > 0), sum = g.reduce((x, e) => x + e[1], 0); for (let k = 0; k < 4; k++) { S.b.push(g[k] ? g[k][0].userData.i : 0); S.w.push(g[k] ? g[k][1] / sum : 0); }
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, c = a + cols + 1; S.t.push(a, c, a + 1, a + 1, c, c + 1); }
  return S;
}

// A blade, fin or horn with a hard edge, too thin for clay: it runs along line (points in the bone's space), wide[i] to
// each side at its points along across, and thick through the middle.
export function blade(mat, bone, line, wide, thick, across) {
  const S = { sheet: mat, p: [], n: [], b: [], w: [], t: [], ao: [] }, C = new THREE.CatmullRomCurve3(line.map((p) => new THREE.Vector3(...p).applyMatrix4(bone.matrixWorld))), N = line.length > 2 ? 10 : 5, c = new THREE.Vector3(...across).transformDirection(bone.matrixWorld), R = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, q = t * (wide.length - 1), e = Math.min(wide.length - 2, Math.floor(q)), w = wide[e] + (wide[e + 1] - wide[e]) * (q - e), p = C.getPoint(t), T = C.getTangent(t), h = c.clone().addScaledVector(T, -T.dot(c)).normalize(), u = new THREE.Vector3().crossVectors(T, h), k = thick * (0.25 + 0.75 * w / Math.max(...wide));
    R.push([p.clone().addScaledVector(h, w), p.clone().addScaledVector(u, k), p.clone().addScaledVector(h, -w), p.clone().addScaledVector(u, -k)]);
  }
  const tri = (a, b, d) => { const n = b.clone().sub(a).cross(d.clone().sub(a)); if (n.lengthSq() < 1e-14) return; n.normalize(); for (const v of [a, b, d]) { S.t.push(S.ao.length); S.p.push(v.x, v.y, v.z); S.n.push(n.x, n.y, n.z); S.ao.push(1); S.b.push(bone.userData.i, 0, 0, 0); S.w.push(1, 0, 0, 0); } };
  for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const k = (j + 1) % 4, a = R[i][j], b = R[i][k], d = R[i + 1][j], e = R[i + 1][k]; tri(a, b, e); tri(a, e, d); }
  tri(R[N][0], R[N][1], R[N][2]); tri(R[N][0], R[N][2], R[N][3]);
  return S;
}

// ---------------------------------------------------------------- regions: distance to the edge, negative inside
function outline(pts, round) { // corners rounded off
  const n = pts.length, P = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(round, la * 0.45, lc * 0.45);
    if (r < 1e-4) { P.push(b); continue; }
    const s = [b[0] + (a[0] - b[0]) * r / la, b[1] + (a[1] - b[1]) * r / la], e = [b[0] + (c[0] - b[0]) * r / lc, b[1] + (c[1] - b[1]) * r / lc];
    for (let k = 0; k <= 3; k++) { const t = k / 3, u = 1 - t; P.push([u * u * s[0] + 2 * u * t * b[0] + t * t * e[0], u * u * s[1] + 2 * u * t * b[1] + t * t * e[1]]); }
  }
  return P;
}
function shape(pts, round) {
  const P = outline(pts, round), n = P.length; let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const [x, y] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return (x, y) => {
    const far = Math.max(x0 - x, x - x1, y0 - y, y - y1); if (far > 0.05) return far;
    let d = 1e9, s = 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = x - P[i][0], wy = y - P[i][1], t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1))), bx = wx - ex * t, by = wy - ey * t; d = Math.min(d, bx * bx + by * by);
      const c1 = y >= P[i][1], c2 = y < P[j][1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return s * Math.sqrt(d);
  };
}
const across = (pts) => pts.map(([x, y]) => [x === 0 ? -0.06 : x, y]); // a mirrored shape that touches the middle carries on across it
const mark = (bone, f) => { f.torso = bone.userData.torso; return f; };
const into = (bone) => new THREE.Matrix4().copy(bone.matrixWorld).invert().elements;
const X = (i, x, y, z) => i[0] * x + i[4] * y + i[8] * z + i[12], Y = (i, x, y, z) => i[1] * x + i[5] * y + i[9] * z + i[13], Z = (i, x, y, z) => i[2] * x + i[6] * y + i[10] * z + i[14];
// Drawn on the bone's front view as [x, y], on both sides at once unless both is false. from: how far forward it starts.
export function front(bone, pts, { round = 0.018, both = true, from = 0 } = {}) { const i = into(bone), f = shape(both ? across(pts) : pts, round); return mark(bone, (x, y, z) => { const u = X(i, x, y, z); return Math.max(f(both ? Math.abs(u) : u, Y(i, x, y, z)), from - Z(i, x, y, z)); }); }
export function back(bone, pts, { round = 0.018, both = true, from = 0 } = {}) { const i = into(bone), f = shape(both ? across(pts) : pts, round); return mark(bone, (x, y, z) => { const u = X(i, x, y, z); return Math.max(f(both ? Math.abs(u) : u, Y(i, x, y, z)), from + Z(i, x, y, z)); }); }
// Drawn on the side view as [z, y]. s: -1 or 1, or 0 for both sides.
export function side(bone, s, pts, { round = 0.018, from = 0 } = {}) { const i = into(bone), f = shape(pts, round); return mark(bone, (x, y, z) => { const u = X(i, x, y, z); return Math.max(f(Z(i, x, y, z), Y(i, x, y, z)), from - (s ? u * s : Math.abs(u))); }); }
// Wrapped round a limb as [heading, y]: heading 0 faces front, positive turns outwards (s is the side). r: the limb's radius there.
export function wrap(bone, s, pts, { round = 0.018, r = 0.06, z = 0, x: x0 = 0 } = {}) {
  const i = into(bone), c = pts.reduce((a, p) => a + p[0], 0) / pts.length, f = shape(pts.map((p) => [(p[0] - c) * r, p[1]]), round);
  return (x, y, w) => { const u = (X(i, x, y, w) - x0) * (s || 1), q = Z(i, x, y, w) - z; let a = Math.atan2(u, q) - c; a -= Math.round(a / 6.28319) * 6.28319; return Math.max(f(a * r, Y(i, x, y, w)), Math.sqrt(u * u + q * q) - r * 1.9); };
}
// A band round a bone between two heights, no further than reach from it
export function band(bone, y0, y1, slope = 0, reach = 0.13) { const i = into(bone), m = (y0 + y1) / 2, h = Math.abs(y1 - y0) / 2; return (x, y, z) => { const u = X(i, x, y, z), w = Z(i, x, y, z); return Math.max(Math.abs(Y(i, x, y, z) - m - slope * w) - h, Math.sqrt(u * u + w * w) - reach); }; }
// The outside of a shoulder: everything beyond x = from and above a lower edge that dips to a point in the middle
export function cap(bone, s, from, low, tip, w) { const i = into(bone), k = 0.03; return (x, y, z) => { const q = Math.min(1, Math.abs(Z(i, x, y, z)) / w), a = from - X(i, x, y, z) * s, b = low - tip * (1 - q * q) - Y(i, x, y, z), h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; }; }
const keep = (f, a, fine) => { f.torso = a.torso; if (fine) f.fine = fine; return f; };
export const less = (a, b, gap = 0.004) => keep((x, y, z) => Math.max(a(x, y, z), gap - b(x, y, z)), a, 1);
export const both = (a, b) => keep((x, y, z) => Math.max(a(x, y, z), b(x, y, z)), a, a.fine);
