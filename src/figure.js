// The shape of a person: a rounded, jointed body for the townspeople (crowd.js) and soldiers (army.js).
// Everything a person might wear is built once into one shared mesh; each person shows only the pieces they own
// (see FEATURE) and is stretched to their own build in the shader. The figure stands with its arms at its sides,
// facing +z, 1.75 m tall. Every vertex follows one or two bones, so elbows, knees, waists and skirts bend smoothly.
// Two versions are built: a detailed one for people near the camera, and a light one for everyone else.
import * as THREE from 'three';

export const BONE = { pelvis: 0, chest: 1, head: 2, armL: 3, foreL: 4, handL: 5, armR: 6, foreR: 7, handR: 8, thighL: 9, shinL: 10, footL: 11, thighR: 12, shinR: 13, footR: 14, prop: 15 };
export const BONES = 16;
// where each bone turns, in the standing figure
export const JOINT = [
  [0, 0.96, 0], [0, 1.08, 0], [0, 1.475, -0.008],
  [-0.188, 1.405, 0], [-0.188, 1.135, 0], [-0.188, 0.895, 0], [0.188, 1.405, 0], [0.188, 1.135, 0], [0.188, 0.895, 0],
  [-0.088, 0.9, 0], [-0.088, 0.49, 0], [-0.088, 0.085, 0], [0.088, 0.9, 0], [0.088, 0.49, 0], [0.088, 0.085, 0], [0, 0, 0],
];
export const PART = { top: 0, hips: 1, leg: 2, shoe: 3, arm: 4, hand: 5, head: 6, hair: 7, jacket: 8, skirt: 9, hood: 10, hat: 11, bag: 12, glasses: 13, beard: 14, helmet: 20, vest: 21, pouch: 22, pad: 23, rifle: 24 };
export const FEATURE = { crop: 1, quiff: 2, bob: 3, long: 4, bun: 5, curls: 6, tail: 7, cap: 8, beanie: 9, beard: 10, glasses: 11, jacket: 12, hood: 13, collar: 14, skirt: 15, backpack: 16, sling: 17 };

const TAU = Math.PI * 2, HEAD_Y = 1.622;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const bell = (x, w) => Math.exp(-(x * x) / (w * w));
const pw = (x, k) => Math.sign(x) * Math.pow(Math.abs(x), k);

// Collects pieces into one geometry.
class Builder {
  constructor() { this.pos = []; this.nor = []; this.obj = []; this.tag = []; this.part = []; this.idx = []; }
  // A sheet of rows x cols points, f(row, col) -> [x, y, z]. wrap joins the last column to the first.
  // o: { part, feat, at: the point that the part's own coordinates start from, bone(p) -> [a, b, share of b], flip }
  sheet(rows, cols, f, o) {
    const base = this.pos.length / 3, P = [], nc = o.wrap === false ? cols : cols + 1;
    for (let i = 0; i < rows; i++) for (let j = 0; j < nc; j++) P.push(f(i, o.wrap === false ? j : j % cols));
    // smooth normals, shared by points that sit in the same place (seams and closed ends)
    const key = P.map((p) => p.map((v) => Math.round(v * 2e4)).join()), sum = new Map(), tri = [];
    const add = (a, b, c) => {
      if (o.flip) [b, c] = [c, b];
      const A = P[a], B = P[b], C = P[c], ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      if (Math.hypot(...n) < 1e-10) return;
      tri.push(a, b, c);
      for (const k of [a, b, c]) { const s = sum.get(key[k]) || [0, 0, 0]; s[0] += n[0]; s[1] += n[1]; s[2] += n[2]; sum.set(key[k], s); }
    };
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < nc - 1; j++) { const a = i * nc + j, b = a + 1, c = a + nc, d = c + 1; add(a, c, b); add(b, c, d); }
    const at = o.at || [0, 0, 0];
    P.forEach((p, i) => {
      const n = sum.get(key[i]) || [0, 1, 0], l = Math.hypot(...n) || 1, b = typeof o.bone === 'function' ? o.bone(p) : [o.bone, 0, 0];
      this.pos.push(...p); this.nor.push(n[0] / l, n[1] / l, n[2] / l);
      this.obj.push(p[0] - at[0], p[1] - at[1], p[2] - at[2]); this.tag.push(b[0], b[1], b[2], o.feat || 0); this.part.push(o.part);
    });
    for (const t of tri) this.idx.push(base + t);
  }
  // Rings stacked from top to bottom: [y, half width, half depth, x, z, squareness]. gap leaves the front open.
  loft(rings, cols, o) {
    const open = !!o.gap;
    this.sheet(rings.length, cols, (i, j) => {
      const [y, rx, rz, cx = 0, cz = 0, n = 2] = rings[i], g = open ? o.gap(y) : 0;
      const a = open ? g + (TAU - 2 * g) * j / (cols - 1) : TAU * j / cols, e = 2 / n;
      const p = [cx + rx * pw(Math.sin(a), e), y, cz + rz * pw(Math.cos(a), e)];
      return o.shape ? o.shape(p, a, i) : p;
    }, { ...o, wrap: !open });
  }
  // A tube along points, with a half width and a half thickness at each: [x, y, z, w, t]. out(p) is the thin way.
  tube(pts, cols, o) {
    const n = pts.length, up = o.out || (() => [0, 0, 1]);
    const ring = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], t = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      const v = new THREE.Vector3(...up(p)); v.addScaledVector(t, -v.dot(t)).normalize();
      return { p, v, u: new THREE.Vector3().crossVectors(t, v) };
    });
    // closed ends
    const rows = n + 2;
    this.sheet(rows, cols, (i, j) => {
      const R = ring[clamp(i - 1, 0, n - 1)], a = TAU * j / cols, end = i === 0 || i === rows - 1 ? 0 : 1, e = 2 / (o.square || 2);
      const x = pw(Math.cos(a), e) * R.p[3] * end, y = pw(Math.sin(a), e) * (R.p[4] ?? R.p[3]) * end;
      return [R.p[0] + R.u.x * x + R.v.x * y, R.p[1] + R.u.y * x + R.v.y * y, R.p[2] + R.u.z * x + R.v.z * y];
    }, { ...o, flip: !o.flip });
  }
  // An egg, or with a higher n a box with rounded edges.
  blob(c, r, rows, cols, o) {
    const e = 2 / (o.square || 2);
    this.sheet(rows, cols, (i, j) => {
      const th = Math.PI * i / (rows - 1), a = TAU * (j + (o.square ? 0.5 : 0)) / cols, s = pw(Math.sin(th), e);
      const p = [r[0] * s * pw(Math.sin(a), e), r[1] * pw(Math.cos(th), e), r[2] * s * pw(Math.cos(a), e)];
      if (o.tilt) { const cs = Math.cos(o.tilt), sn = Math.sin(o.tilt), y = p[1]; p[1] = y * cs - p[2] * sn; p[2] = y * sn + p[2] * cs; }
      return [c[0] + p[0], c[1] + p[1], c[2] + p[2]];
    }, o);
  }
  geometry() {
    const g = new THREE.InstancedBufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', f(this.pos, 3)); g.setAttribute('normal', f(this.nor, 3)); g.setAttribute('aObj', f(this.obj, 3));
    g.setAttribute('aTag', f(this.tag, 4)); g.setAttribute('aPart', f(this.part, 1)); g.setIndex(this.idx);
    return g;
  }
}

// ---------------------------------------------------------------- head
// The bare skull at polar angle th (0 = crown) and heading a (0 = face), pushed out by t metres.
function skull(th, a, t = 0) {
  const s = Math.sin(th), c = Math.cos(th), x = s * Math.sin(a), z = s * Math.cos(a);
  const back = z < 0 ? 0.118 : 0.108;
  return [x * (0.093 + t), c * (0.128 + t), z * (back + t) - 0.004 * (z < 0 ? 1 : 0)];
}
function face(th, a, fine) {
  const p = skull(th, a); let [x, y, z] = p; const front = ss(-0.02, 0.06, z), ax = Math.abs(x);
  const low = ss(0.0, -0.115, y);
  x *= 1 - 0.32 * low * (0.45 + 0.55 * front); z -= 0.012 * low * (1 - front); // cheeks narrow to the jaw
  z += front * 0.014 * bell(y + 0.095, 0.035) * bell(ax, 0.045);                // chin
  y += 0.012 * ss(-0.09, -0.128, y) * (1 - front);                             // jawline rises to the ears
  if (fine) {
    z += front * (0.005 * bell(y - 0.036, 0.014) * bell(ax - 0.03, 0.035)      // brow
      - 0.0095 * bell(y - 0.012, 0.018) * bell(ax - 0.038, 0.021)              // eye sockets
      + 0.004 * bell(y + 0.024, 0.02) * bell(ax - 0.053, 0.022)                // cheekbones
      + 0.0055 * bell(y + 0.054, 0.013) * bell(ax, 0.026));                    // lips
    const down = clamp((0.03 - y) / 0.052);                                    // the nose grows out toward its tip
    if (y < 0.034 && y > -0.045) z += front * (0.006 + 0.019 * down) * bell(ax, 0.0085 + 0.0065 * down) * ss(-0.042, -0.024, y) * ss(0.036, 0.02, y);
  }
  return [x, y, z];
}
// Hair and hats: a shell that starts at the crown and hangs to end(a), following the skull and then falling straight.
function drape(B, rows, cols, end, thick, o) {
  const lift = o.lift || (() => 0);
  B.sheet(rows + 1, cols, (i, j) => {
    const a = TAU * j / cols, tuck = i === rows, s = Math.min(1, i / (rows - 1)), e = end(a), t = tuck ? -0.012 : thick(a, s);
    const arc = e >= 0 ? Math.acos(clamp(e / 0.128)) : Math.PI / 2, len = arc * 0.115, total = len + Math.max(0, -e), d = s * total;
    let p;
    if (d <= len) p = skull(d / 0.115, a, t); else { p = skull(Math.PI / 2, a, t); p[1] = -(d - len); const k = o.pull ? o.pull(a, (d - len)) : 1; p[0] *= k; p[2] *= k; }
    const l = tuck ? 0 : lift(a, s);
    return [p[0], p[1] + l + HEAD_Y, p[2] + (o.dz || 0)];
  }, { at: [0, HEAD_Y, 0], bone: BONE.head, ...o });
}

function head(B, hi) {
  const at = [0, HEAD_Y, 0], rows = hi ? 27 : 9, cols = hi ? 34 : 10, bone = BONE.head;
  const seen = (u) => TAU * u - (hi ? 0.58 : 0.2) * Math.sin(TAU * u); // more points across the face than the back
  B.sheet(rows, cols, (i, j) => { const u = i / (rows - 1), p = face(Math.PI * u, seen(j / cols), hi); p[1] += HEAD_Y; return p; }, { part: PART.head, at, bone });
  B.loft([[1.565, 0.045, 0.047, 0, -0.012], [1.53, 0.046, 0.049, 0, -0.012], [1.49, 0.048, 0.052, 0, -0.01], [1.455, 0.056, 0.058, 0, -0.006], [1.43, 0.066, 0.062]], hi ? 14 : 6,
    { part: PART.head, at, bone: (p) => [BONE.chest, BONE.head, ss(1.45, 1.55, p[1])] });
  if (hi) for (const s of [-1, 1]) { // ears: a rim round a hollow
    B.sheet(5, 12, (i, j) => {
      const a = TAU * j / 12, r = [1, 1.08, 0.78, 0.5, 0][i], out = [0, 0.012, 0.015, 0.006, 0.004][i], lobe = Math.sin(a) < 0 ? 0.8 : 1;
      return [s * (0.0895 + out + 0.004 * Math.cos(a) * -1), HEAD_Y - 0.004 + Math.sin(a) * 0.029 * r, -0.004 + Math.cos(a) * 0.0175 * r * lobe - 0.005 * Math.sin(a) * -1];
    }, { part: PART.head, at, bone, flip: s > 0 });
  }
}

function hair(B, hi, army) {
  const r = hi ? 9 : 4, c = hi ? 26 : 10, F = FEATURE, part = PART.hair, front = (a) => Math.cos(a), side = (a) => Math.abs(Math.sin(a));
  const lump = (a, s, k) => (hi ? k * (Math.sin(a * 5 + s * 7) + 0.6 * Math.sin(a * 11 - s * 9 + 1)) : 0);
  if (army) return;
  // the hairline: high on the forehead, dropping past the temples to the ears and the nape
  const line = (f, m, n) => (a) => { const z = front(a); return z > 0.55 ? f - 0.012 * side(a) : z > -0.1 ? m + (f - 0.012 - m) * ss(-0.1, 0.55, z) : m + (n - m) * ss(-0.1, -0.7, z); };
  drape(B, r, c, line(0.074, 0.012, -0.05), (a, s) => 0.019 - 0.012 * s * s + lump(a, s, 0.0012), { part, feat: F.crop });
  drape(B, r, c, line(0.08, 0.012, -0.05), (a, s) => 0.017 - 0.009 * s * s + 0.028 * ss(0.1, 0.9, front(a)) * ss(0.1, 0.75, s) * (1 - 0.55 * s) + lump(a, s, 0.002) * (1 - s * 0.4), { part, feat: F.quiff, lift: (a, s) => 0.014 * ss(0.2, 1, front(a)) * ss(0.2, 0.9, s) });
  const parted = (a, s) => -0.007 * bell(Math.atan2(Math.sin(a - 0.4), Math.cos(a - 0.4)), 0.22) * (1 - s);
  drape(B, r + 1, c, line(0.062, -0.105, -0.11), (a, s) => 0.017 + 0.012 * s + parted(a, s) + lump(a, s, 0.0016), { part, feat: F.bob, pull: (a, d) => 1 + 0.06 * Math.sin(d * 22) });
  drape(B, r + 3, c, line(0.064, -0.17, -0.25), (a, s) => 0.018 + 0.008 * s + parted(a, s) + lump(a, s, 0.0022), { part, feat: F.long, pull: (a, d) => 1 - 0.1 * ss(0.02, 0.1, d) + 0.22 * ss(0.1, 0.22, d) });
  for (const f of [F.bun, F.tail]) drape(B, r, c, line(0.076, -0.004, -0.055), (a, s) => 0.011 - 0.005 * s * s + lump(a, s * 0.3, 0.0009), { part, feat: f });
  B.blob([0, HEAD_Y + 0.095, -0.108], [0.042, 0.04, 0.038], hi ? 8 : 4, hi ? 12 : 6, { part, feat: F.bun, at: [0, HEAD_Y, 0], bone: BONE.head });
  B.tube([[0, 1.69, -0.108, 0.016], [0, 1.7, -0.142, 0.022], [0, 1.665, -0.172, 0.03], [0, 1.6, -0.178, 0.032], [0, 1.53, -0.166, 0.026], [0, 1.475, -0.158, 0.008]], hi ? 10 : 5, { part, feat: F.tail, at: [0, HEAD_Y, 0], bone: BONE.head, out: () => [1, 0, 0] });
  drape(B, r + 1, c, line(0.075, -0.01, -0.06), (a, s) => 0.05 - 0.018 * s * s + (hi ? 0.006 * Math.sin(a * 8 + s * 3) * Math.sin(s * 19 + a) : 0), { part, feat: F.curls });
  // hats
  const hat = PART.hat, at = [0, HEAD_Y, 0], bone = BONE.head;
  drape(B, hi ? 7 : 4, c, line(0.052, 0.036, 0.02), (a, s) => 0.018 - 0.003 * s, { part: hat, feat: F.cap });
  B.sheet(hi ? 4 : 2, hi ? 13 : 6, (i, j) => { const n = hi ? 12 : 5, m = hi ? 3 : 1, a = (j / n - 0.5) * 1.9, d = i / m, w = 0.075 * d * Math.cos(a * 0.8); return [Math.sin(a) * (0.108 - 0.01 * d), HEAD_Y + 0.054 - 0.016 * d - 0.012 * (1 - Math.cos(a)), Math.cos(a) * 0.121 + w]; }, { part: hat, feat: F.cap, at, bone, wrap: false });
  B.sheet(hi ? 4 : 2, hi ? 13 : 6, (i, j) => { const n = hi ? 12 : 5, m = hi ? 3 : 1, a = (j / n - 0.5) * 1.9, d = i / m, w = 0.075 * d * Math.cos(a * 0.8); return [Math.sin(a) * (0.108 - 0.01 * d), HEAD_Y + 0.049 - 0.0135 * d - 0.012 * (1 - Math.cos(a)), Math.cos(a) * 0.121 + w]; }, { part: hat, feat: F.cap, at, bone, wrap: false, flip: true });
  drape(B, hi ? 10 : 5, c, line(0.05, 0.0, -0.035), (a, s) => (s > 0.72 ? 0.024 : 0.017) + (hi ? 0.0011 * Math.cos(a * 24) : 0), { part: hat, feat: F.beanie, lift: (a, s) => 0.022 * (1 - s) * (1 - s) });
  if (!hi) return;
  // a full beard: a shell over the jaw
  B.sheet(8, 17, (i, j) => {
    const a = (j / 16 - 0.5) * 3.0, v = i / 7, edge = i === 0 || i === 7 || j === 0 || j === 16, th = 1.86 + 0.86 * v - 0.1 * bell(a, 0.32) * (1 - v) * -1 + 0.2 * (1 - v) * -Math.abs(a) * 0.4;
    const p = face(th, a, true), t = edge ? -0.004 : 0.011 + 0.006 * v, l = Math.hypot(...p);
    return [p[0] * (1 + t / l), p[1] * (1 + t / l) + HEAD_Y, p[2] * (1 + t / l)];
  }, { part: PART.beard, feat: F.beard, at, bone, wrap: false });
  for (const s of [-1, 1]) {
    B.sheet(17, 5, (i, j) => { const a = TAU * i / 16, b = TAU * j / 5, R = 0.0205 + 0.0022 * Math.cos(b); return [s * 0.036 + Math.cos(a) * R * 1.1, HEAD_Y + 0.011 + Math.sin(a) * R * 0.9, 0.1135 + 0.0022 * Math.sin(b) - Math.abs(s * 0.036 + Math.cos(a) * R) * 0.12]; }, { part: PART.glasses, feat: F.glasses, at, bone });
    B.tube([[s * 0.057, HEAD_Y + 0.016, 0.106, 0.0022], [s * 0.095, HEAD_Y + 0.016, 0.06, 0.0022], [s * 0.099, HEAD_Y + 0.012, -0.005, 0.0022]], 4, { part: PART.glasses, feat: F.glasses, at, bone, out: () => [0, 1, 0] });
  }
  B.tube([[-0.015, HEAD_Y + 0.014, 0.1125, 0.002], [0, HEAD_Y + 0.017, 0.1165, 0.002], [0.015, HEAD_Y + 0.014, 0.1125, 0.002]], 4, { part: PART.glasses, feat: F.glasses, at, bone, out: () => [0, 1, 0] });
}

// ---------------------------------------------------------------- body
const TORSO = [ // [y, half width, half depth, z]
  [1.477, 0.057, 0.058, -0.006], [1.466, 0.073, 0.066, -0.007], [1.448, 0.108, 0.075, -0.007], [1.424, 0.155, 0.088, -0.005], [1.39, 0.189, 0.103, -0.003], [1.33, 0.188, 0.117, 0.002], [1.26, 0.182, 0.121, 0.004],
  [1.18, 0.168, 0.115, 0.004], [1.1, 0.159, 0.11, 0.003], [1.03, 0.163, 0.113, 0.001], [0.97, 0.173, 0.12, -0.002], [0.925, 0.177, 0.124, -0.004],
];
const torsoAt = (y) => { let i = 0; while (i < TORSO.length - 2 && TORSO[i + 1][0] > y) i++; const a = TORSO[i], b = TORSO[i + 1], k = clamp((a[0] - y) / (a[0] - b[0])); return a.map((v, n) => v + (b[n] - v) * k); };
const spine = (p) => [BONE.pelvis, BONE.chest, ss(0.98, 1.2, p[1])];
const T_AT = [0, 1.12, 0];

function clothes(B, hi, army) {
  const c = hi ? 22 : 10, F = FEATURE, thin = (R) => (hi ? R : R.filter((_, i) => i % 2 === 0 || i === R.length - 1));
  const ring = (t) => ([y, x, z, cz]) => [y, x + t, z + t, 0, cz, 2.35];
  B.loft([[1.468, 0.05, 0.05, 0, -0.006], ...thin(TORSO).map(ring(0)), [0.93, 0.15, 0.1]], c, { part: PART.top, at: T_AT, bone: spine });
  B.loft([[1.03, 0.148, 0.102, 0, 0, 2.3], [0.96, 0.162, 0.113, 0, -0.002, 2.3], [0.9, 0.169, 0.121, 0, -0.005, 2.3], [0.85, 0.164, 0.119, 0, -0.005, 2.3], [0.815, 0.135, 0.098, 0, -0.003], [0.795, 0.075, 0.06], [0.79, 0, 0]], c, { part: PART.hips, at: T_AT, bone: BONE.pelvis });

  // a collar or a hood, wrapped round the back of the neck
  const wrap = (y0, dy, R, w, t, o) => { const n = hi ? 13 : 6, pts = []; for (let i = 0; i < n; i++) { const u = i / (n - 1), a = (u - 0.5) * TAU * o.round, b = Math.cos(a) * 0.5 + 0.5; pts.push([Math.sin(a) * R, y0 + dy(b), -Math.cos(a) * R * 1.02 - 0.006 - (o.back || 0) * b, w(b), t(b)]); } B.tube(pts, hi ? 8 : 5, { at: T_AT, bone: BONE.chest, ...o }); };
  if (!army) {
    wrap(1.442, (b) => 0.02 * b, 0.07, (b) => 0.017 + 0.007 * b, () => 0.006, { part: PART.top, feat: F.collar, round: 0.9, out: (p) => [p[0], 0.045, p[2]] });
    wrap(1.418, (b) => 0.03 * ss(0, 0.5, b) - 0.012 * b * b, 0.086, (b) => 0.02 + 0.04 * b * b, (b) => 0.014 + 0.024 * b, { part: PART.hood, feat: F.hood, round: 0.9, back: 0.03, out: (p) => [p[0], 0.03, p[2]] });

    // an open jacket: a shell just outside the shirt, folded over at its edges
    const J = thin(TORSO.slice(1)).concat([[0.87, 0.183, 0.131, -0.006]]), out = J.map(ring(0.013)), inn = J.map(ring(0.002)).reverse();
    const gap = (y) => 0.2 + 0.32 * ss(1.0, 1.42, y) - 0.05 * ss(1.0, 0.86, y);
    const rows = [...out, ...inn], nc = hi ? 24 : 12;
    B.loft(rows, nc, { part: PART.jacket, feat: F.jacket, at: T_AT, bone: spine, gap, shape: (p, a, i) => { const k = Math.min(a - gap(p[1]), TAU - gap(p[1]) - a); if (k < 0.02) { const m = i < out.length ? -0.005 : 0.006; p[2] += m; } return p; } });
    wrap(1.44, (b) => 0.026 * b, 0.08, (b) => 0.021 + 0.007 * b, () => 0.007, { part: PART.jacket, feat: F.jacket, round: 0.86, out: (p) => [p[0], 0.05, p[2]] });

    // a skirt that follows the thighs
    const S = [[1.0, 0.15, 0.106], [0.945, 0.163, 0.114], [0.915, 0.174, 0.126], [0.87, 0.186, 0.139], [0.79, 0.197, 0.155], [0.69, 0.209, 0.172], [0.6, 0.219, 0.186], [0.545, 0.225, 0.194], [0.55, 0.21, 0.18]].map((r) => [...r, 0, -0.004, 2.1]);
    B.loft(S, hi ? 32 : 12, { part: PART.skirt, feat: F.skirt, at: T_AT, shape: (p, a) => { const k = 1 + (hi ? 0.045 * Math.sin(a * 8) * ss(0.95, 0.56, p[1]) : 0); return [p[0] * k, p[1], p[2] * k]; },
      bone: (p) => [BONE.pelvis, p[0] < 0 ? BONE.thighL : BONE.thighR, 0.9 * ss(0.96, 0.66, p[1]) * ss(0.0, 0.07, Math.abs(p[0]))] });
  }
  // over the shoulder, front to back, a hand's width from the neck
  const strap = (x, y0, y1, w, t, o) => { const pts = [], n = hi ? 9 : 5; for (let i = 0; i < n; i++) { const u = i / (n - 1), a = Math.PI * u; const y = u < 0.3 ? y0 + (1.4 - y0) * u / 0.3 : u > 0.7 ? 1.4 + (y1 - 1.4) * (u - 0.7) / 0.3 : 1.4 + 0.052 * Math.sin((u - 0.3) / 0.4 * Math.PI); const d = torsoAt(Math.min(y, 1.4))[2] * Math.sqrt(Math.max(0.1, 1 - Math.pow(Math.abs(x) / 0.19, 2.3))) + t + 0.008; pts.push([x, y, u < 0.3 ? d : u > 0.7 ? -d : d * Math.cos((u - 0.3) / 0.4 * Math.PI), w, t]); } B.tube(pts, hi ? 6 : 4, { at: T_AT, bone: spine, out: (p) => [0, p[1] - 1.3, p[2] * 2.5], ...o }); };
  if (!army) {
    const bag = PART.bag, f = F.backpack;
    B.blob([0, 1.21, -0.19], [0.135, 0.185, 0.072], hi ? 9 : 5, hi ? 16 : 8, { part: bag, feat: f, at: T_AT, bone: BONE.chest, square: 3.4 });
    B.blob([0, 1.13, -0.262], [0.095, 0.075, 0.025], hi ? 6 : 4, hi ? 12 : 6, { part: bag, feat: f, at: T_AT, bone: BONE.chest, square: 3.6 });
    for (const s of [-1, 1]) strap(s * 0.105, 1.1, 1.16, 0.021, 0.011, { part: bag, feat: f });
    // a small bag on the hip, its strap across the chest
    B.blob([0.205, 0.93, -0.03], [0.04, 0.085, 0.11], hi ? 8 : 4, hi ? 14 : 6, { part: bag, feat: F.sling, at: T_AT, bone: BONE.pelvis, square: 3.4 });
    const pts = [], n = hi ? 22 : 9; for (let i = 0; i <= n; i++) { const a = TAU * i / n, h = Math.cos(a) * 0.5 + 0.5, y = 0.975 + 0.462 * (1 - h), R = torsoAt(Math.min(y, 1.4)), k = y > 1.4 ? 0.98 : 1.09; pts.push([R[1] * k * Math.cos(a) * (1 - 0.45 * (1 - h) * (1 - h)), y, R[2] * 1.2 * Math.sin(a) + R[3], 0.014, 0.005]); }
    B.tube(pts, 5, { part: bag, feat: F.sling, at: T_AT, bone: spine, out: (p) => [p[0], (p[1] > 1.4 ? 0.2 : 0), p[2]] });
  } else {
    const V = (y) => torsoAt(y), kit = { at: T_AT, bone: spine };
    B.loft([[1.36, 0.15, 0.09, 0, 0, 2.5], [1.355, V(1.355)[1] - 0.012, V(1.355)[2] + 0.024, 0, 0.002, 2.7], [1.28, V(1.28)[1] + 0.014, V(1.28)[2] + 0.03, 0, 0.003, 2.9], [1.18, V(1.18)[1] + 0.02, V(1.18)[2] + 0.031, 0, 0.003, 2.9], [1.08, V(1.08)[1] + 0.021, V(1.08)[2] + 0.029, 0, 0.002, 2.9], [1.02, V(1.02)[1] + 0.018, V(1.02)[2] + 0.025, 0, 0.001, 2.8], [1.015, 0.15, 0.1]], hi ? 24 : 10, { part: PART.vest, ...kit });
    for (const s of [-1, 1]) strap(s * 0.1, 1.27, 1.27, 0.03, 0.013, { part: PART.vest });
    B.loft([[0.985, 0.16, 0.11, 0, 0, 2.4], [0.982, 0.184, 0.131, 0, -0.002, 2.4], [0.945, 0.186, 0.133, 0, -0.003, 2.4], [0.942, 0.16, 0.11, 0, 0, 2.4]], hi ? 20 : 8, { part: PART.pad, at: T_AT, bone: BONE.pelvis });
    const box = (x, y, z, w, h, d) => B.blob([x, y, z], [w, h, d], hi ? 6 : 4, hi ? 12 : 4, { part: PART.pouch, at: [x, y, z], bone: y < 1 ? BONE.pelvis : spine, square: hi ? 4.5 : 3 });
    for (const x of hi ? [-0.1, -0.034, 0.034, 0.1] : [-0.07, 0.07]) box(x, 1.09, 0.155 - Math.abs(x) * 0.13, hi ? 0.029 : 0.06, 0.052, 0.022);
    box(-0.075, 1.245, 0.155, 0.045, 0.034, 0.014); box(0.188, 0.955, 0.02, 0.022, 0.055, 0.045); box(-0.19, 0.955, -0.03, 0.022, 0.05, 0.05); box(0.0, 1.21, -0.185, 0.115, 0.15, 0.055);
    if (hi) B.tube([[0.09, 1.3, -0.17, 0.006], [0.1, 1.42, -0.165, 0.004], [0.105, 1.62, -0.17, 0.002]], 5, { part: PART.pad, at: T_AT, bone: BONE.chest });
    // helmet: a domed shell with a lip over the brow and cups over the ears
    const line = (a) => { const z = Math.cos(a), s = Math.abs(Math.sin(a)); return z > 0 ? 0.052 - 0.07 * ss(0.55, 0.95, s) : -0.018 - 0.028 * -z; };
    drape(B, hi ? 10 : 5, hi ? 26 : 10, line, (a, s) => 0.03 + (s > 0.93 ? 0.006 : 0), { part: PART.helmet });
    if (hi) { B.blob([0, HEAD_Y + 0.088, 0.121], [0.017, 0.017, 0.012], 5, 8, { part: PART.pad, at: [0, HEAD_Y, 0], bone: BONE.head, square: 4 });
      for (const s of [-1, 1]) B.tube([[s * 0.097, HEAD_Y - 0.01, 0.02, 0.006, 0.0025], [s * 0.083, HEAD_Y - 0.07, 0.045, 0.006, 0.0025], [s * 0.045, HEAD_Y - 0.118, 0.07, 0.006, 0.0025], [0, HEAD_Y - 0.128, 0.083, 0.007, 0.003]], 5, { part: PART.pad, at: [0, HEAD_Y, 0], bone: BONE.head, out: (p) => [p[0], -0.02, 0.02] }); }
  }
}

function limbs(B, hi, army) {
  const thin = (R) => (hi ? R : R.filter((r) => !r[5]));
  for (const s of [-1, 1]) {
    const L = s < 0, sh = JOINT[L ? 3 : 6], hp = JOINT[L ? 9 : 12], up = L ? BONE.armL : BONE.armR, low = L ? BONE.foreL : BONE.foreR, th = L ? BONE.thighL : BONE.thighR, sn = L ? BONE.shinL : BONE.shinR;
    // [distance down the arm, half width, half depth, x (toward the body), z, detail only]
    const A = [[-0.02, 0, 0, 0.055, -0.002], [-0.016, 0.03, 0.036, 0.047, -0.002, 1], [0.0, 0.049, 0.053, 0.029, -0.001], [0.028, 0.055, 0.061, 0.012, 0], [0.07, 0.052, 0.06, 0.003, 0], [0.12, 0.049, 0.056, 0, 0.001, 1], [0.163, 0.049, 0.055, 0, 0.001], [0.172, 0.046, 0.051, 0, 0.001, 1], [0.225, 0.044, 0.048, 0, 0, 1], [0.255, 0.043, 0.047, 0, -0.001, 1],
      [0.28, 0.043, 0.047, 0, -0.001], [0.31, 0.044, 0.048, 0, 0.001, 1], [0.35, 0.043, 0.047, 0, 0.002], [0.42, 0.038, 0.041, 0, 0.002, 1], [0.474, 0.036, 0.038, 0, 0.001], [0.483, 0.033, 0.035, 0, 0.001, 1], [0.505, 0.026, 0.03, 0, 0]];
    B.loft(thin(A).map(([d, x, z, cx, cz]) => [sh[1] - d, x * 0.93, z * 0.93, sh[0] - s * cx, cz]), hi ? 14 : 6, { part: PART.arm, at: sh, bone: (p) => [up, low, ss(0.225, 0.315, sh[1] - p[1])] });
    // hand, palm to the thigh
    const wr = JOINT[L ? 5 : 8], hb = L ? BONE.handL : BONE.handR, ho = { part: PART.hand, at: wr, bone: hb }, X = (x) => wr[0] - s * x, k = 1.12;
    const palm = hi ? [[-0.025, 0.018, 0.024], [0, 0.019, 0.025], [0.025, 0.0185, 0.034], [0.055, 0.0175, 0.04], [0.08, 0.015, 0.0395], [0.096, 0.009, 0.034], [0.1, 0, 0]] : [[-0.02, 0.018, 0.024], [0.05, 0.019, 0.04], [0.12, 0.016, 0.034], [0.155, 0.012, 0.024], [0.165, 0, 0]];
    B.loft(palm.map(([d, x, z]) => [wr[1] - d * k, x * k, z * k, X(0.002 + d * 0.06), 0.002, 2.5]), hi ? 12 : 5, ho);
    if (hi) {
      const curl = army ? 1.25 : 0.42;
      const finger = (z, y, len, r, a0, bend, fwd = 0) => { const pts = []; let a = a0, px = 0.004, py = y, pz = z; for (let i = 0; i < 5; i++) { const taper = [1, 1.02, 0.96, 0.88, 0.62][i]; pts.push([X(px * k), wr[1] - py * k, pz * k, r * taper * k]); const st = len / 4; px += Math.sin(a) * st; py += Math.cos(a) * st; pz += fwd * st; a += bend; } B.tube(pts, 7, { ...ho, out: () => [0, 0, 1] }); };
      [[0.03, 0.083, 0.07, 0.0092], [0.0105, 0.088, 0.079, 0.0097], [-0.0095, 0.087, 0.074, 0.0094], [-0.028, 0.08, 0.058, 0.0083]].forEach(([z, y, l, r], i) => finger(z, y, l, r, 0.1 + 0.05 * i, curl * (0.8 + i * 0.12)));
      finger(0.03, 0.018, 0.074, 0.0112, 0.25, 0.12 + curl * 0.2, 0.55);
    } else B.tube([[X(0.004), wr[1] - 0.03, 0.03, 0.013], [X(0.012), wr[1] - 0.09, 0.058, 0.01]], 4, { ...ho, out: () => [0, 0, 1] });

    const G = [[-0.055, 0, 0, 0, 0], [-0.045, 0.045, 0.055, 0, -0.002, 1], [-0.02, 0.071, 0.083, 0, -0.004], [0.03, 0.083, 0.097, 0, -0.005], [0.1, 0.084, 0.095, 0, -0.003, 1], [0.19, 0.078, 0.086, 0, 0], [0.27, 0.071, 0.077, 0, 0.002, 1], [0.333, 0.067, 0.071, 0, 0.003], [0.343, 0.064, 0.068, 0, 0.003, 1], [0.385, 0.061, 0.066, 0, 0.004, 1],
      [0.415, 0.06, 0.066, 0, 0.004], [0.45, 0.059, 0.064, 0, 0, 1], [0.52, 0.059, 0.067, 0, -0.006], [0.6, 0.056, 0.064, 0, -0.006, 1], [0.69, 0.054, 0.061, 0, -0.003], [0.752, 0.055, 0.064, 0, 0, 1], [0.783, 0.056, 0.067, 0, 0.002], [0.785, 0.042, 0.046, 0, -0.012], [0.85, 0.036, 0.044, 0, -0.018]];
    B.loft(thin(G).map(([d, x, z, cx, cz]) => [hp[1] - d, x, z, hp[0], cz, 2.1]), hi ? 16 : 7, { part: PART.leg, at: hp, bone: (p) => (hp[1] - p[1] > 0.8 ? [sn, L ? BONE.footL : BONE.footR, 0.8] : [th, sn, ss(0.355, 0.465, hp[1] - p[1])]) });
    // shoe: [z, half width, height], a flat sole and a rounded toe
    const an = JOINT[L ? 11 : 14], Z = hi ? [[-0.094, 0, 0.05], [-0.094, 0.01, 0.05], [-0.088, 0.026, 0.074], [-0.066, 0.037, 0.098], [-0.03, 0.041, 0.112], [0.012, 0.042, 0.108], [0.05, 0.0445, 0.086], [0.09, 0.0485, 0.066], [0.128, 0.0485, 0.056], [0.158, 0.041, 0.049], [0.178, 0.026, 0.041], [0.186, 0.012, 0.032], [0.186, 0, 0.032]] : [[-0.088, 0, 0.06], [-0.086, 0.024, 0.07], [-0.04, 0.041, 0.11], [0.02, 0.043, 0.106], [0.1, 0.049, 0.062], [0.165, 0.035, 0.046], [0.18, 0, 0.03]];
    const nc = hi ? 16 : 6;
    B.sheet(Z.length, nc, (i, j) => { const [z, w, h] = Z[i], a = TAU * (j + 0.5) / nc, x = pw(Math.sin(a), 0.72), y = pw(Math.cos(a), 0.72), sole = y < -0.35 ? 1.09 : 1; return [hp[0] + s * 0.004 * (z > 0 ? 1 : 0) + x * w * sole, h / 2 + y * h / 2, z]; }, { part: PART.shoe, at: an, bone: L ? BONE.footL : BONE.footR });
    if (army && hi) B.blob([hp[0], 0.492, 0.066], [0.05, 0.068, 0.026], 7, 12, { part: PART.pad, at: hp, bone: (p) => [th, sn, 0.5], square: 3 });
  }
}

// The rifle: muzzle along +z, held by the grip at the origin.
function rifle(B, hi) {
  const o = { part: PART.rifle, at: [0, 0, 0], bone: BONE.prop }, box = (y, z, w, h, d, tilt = 0) => B.blob([0, y, z], [w, h, d], hi ? 6 : 4, hi ? 8 : 4, { ...o, square: hi ? 5.5 : 3, tilt });
  const pipe = (y, z0, z1, r) => B.tube([[0, y, z0, r], [0, y, z1, r]], hi ? 9 : 4, { ...o, out: () => [0, 1, 0] });
  box(0.05, 0.05, 0.02, 0.036, 0.13); box(0.05, 0.27, 0.021, 0.026, 0.12); pipe(0.052, 0.36, 0.56, 0.0085); pipe(0.052, 0.55, 0.61, 0.0125);
  box(0.032, -0.18, 0.017, 0.042, 0.085, 0.0); pipe(0.052, -0.14, -0.05, 0.013); box(-0.055, 0.105, 0.0125, 0.075, 0.027, 0.22);
  if (!hi) return;
  box(-0.02, -0.005, 0.014, 0.045, 0.02, -0.3); box(0.087, 0.06, 0.009, 0.007, 0.13); box(0.112, 0.06, 0.015, 0.02, 0.034); box(0.102, 0.36, 0.004, 0.02, 0.007); box(-0.002, 0.26, 0.011, 0.034, 0.013);
}

// hi: the near version. army: soldiers' kit instead of the townspeople's wardrobe.
export function figure(hi, army = false) {
  const B = new Builder();
  head(B, hi); hair(B, hi, army); clothes(B, hi, army); limbs(B, hi, army); if (army) rifle(B, hi);
  return B.geometry();
}
