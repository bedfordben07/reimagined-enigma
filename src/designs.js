// Who everyone is. Each design is a set of proportions, a sculpt (masses and armour over the shared anatomy) and
// the finishes it is made in. robot.js puts a design on the animated skeleton.
//   heroes:   SENTINEL SPECTRE REND TITAN REGENT ZENITH MAGNITUDE CLAUDE
//   villains: COLOSSUS WARLORD BEHEMOTH PRIME SOVEREIGN VANTA SNIPER STALKER SHADE, and the REVENANT (dummy.js)
import * as THREE from 'three';
import { Part, sheet, blade, front, back, side, wrap, band, cap, less } from './sculpt.js?v=1798107675';
import { anatomy, suit, metal, enamel, visor, light } from './body.js?v=1798107675';

const SIDES = [-1, 1], eyes = (x, y, z) => SIDES.map((s) => [x * s, y, z]);

const pair = (f) => SIDES.flatMap(f);

// ---------------------------------------------------------------- shared pieces
// A helmeted head: a skull that narrows to the chin. w, h, d scale it; jaw makes it heavier.
function helm(K, { base = 'plate', w = 1, h = 1, d = 1, jaw = 1, chin = 0, cell = 0.0055 } = {}) {
  const H = new Part({ cell, base, blur: 0.02 }), b = K.head;
  H.ball(b, [0, 0.125 * h, -0.012], [0.084 * w, 0.104 * h, 0.106 * d]).ball(b, [0, 0.07, 0.022], [0.07 * w, 0.085, 0.078 * d], { k: 0.04 });
  H.limb(b, [0, 0.03, 0.03], [0, -0.016 - chin, 0.052 * d], 0.053 * w * jaw, 0.026 * jaw, { k: 0.05, wide: 1.1 });
  for (const s of SIDES) H.limb(b, [0.058 * s * w, 0.06, -0.012], [0.03 * s * w * jaw, -0.008 - chin * 0.6, 0.045], 0.026 * jaw, 0.018 * jaw, { k: 0.03 });
  return H;
}
// Shoulder guards: a swept cap that rides with the arm, with a second plate tucked under it.
//   size, long (front to back), high (stands up off the shoulder), out (how far it reaches sideways), tip (a point at the lower end)
function pauldron(K, { mats = ['plate', 'trim'], size = 1, long = 1, high = 0, out = 0, tip = 0.03, line = null, cell = 0.0095, sides = SIDES } = {}) {
  const P = new Part({ cell, base: null, blur: 0.03 }), k = size, a = K.D.arm / 1.14;
  for (const s of sides) {
    const { sh } = K.arms[s], q = 0.068 * k;
    P.limb(sh, [-0.012 * s * k, 0.028 * k + high, 0], [(0.016 * a + out) * s, -0.1 * k, 0], q, q * 0.86, { deep: 1.16 * long, front: [0, 0, 1], k: 0.03 });
    const w = 0.084 * k * long, top = cap(sh, s, -0.03 * k, -0.05 * k, tip * k, w);
    if (mats[1]) P.panel(mats[1], cap(sh, s, 0.004, -0.095 * k, tip * k, w * 0.9), { t: 0.004, edge: 0.01, sink: 0.014 });
    if (line) { const l = side(sh, s, [[-0.01, 0.03], [0.01, 0.03], [0.007, -0.04 * k], [-0.007, -0.04 * k]], { round: 0.004, from: 0.03 }); P.panel(mats[0], less(top, l), { t: 0.013, edge: 0.012, sink: 0.014 }).panel(line, l, { t: 0.007, edge: 0.004 }); }
    else P.panel(mats[0], top, { t: 0.013, edge: 0.012, sink: 0.014 });
  }
  return P;
}
// Limb armour in the usual places. Each entry can be a material or null.
function limbs(K, { P, F }, { upper = 'plate', fore = 'plate', thigh = 'plate', knee = 'trim', shin = 'plate', calf = 'plate', sole = 'suit', line = null, t = 0.009 } = {}) {
  const o = { t };
  for (const s of SIDES) {
    const { sh, el } = K.arms[s], { hip, kn, an } = K.legs[s], a = 0.045 * K.D.arm, f = 0.044 * K.D.fore, h = 0.075 * K.D.thigh, c = 0.048 * K.D.calf;
    if (upper) P.panel(upper, wrap(sh, s, [[-0.75, -0.125], [2.3, -0.1], [2.1, -0.25], [0.3, -0.275], [-0.6, -0.235]], { r: a }), o);
    if (fore) {
      const g = wrap(el, s, [[-1.3, -0.075], [0.5, -0.035], [2.9, -0.05], [2.6, -0.262], [-1.2, -0.262]], { r: f }), l = wrap(el, s, [[0.95, -0.075], [1.2, -0.075], [1.14, -0.225], [1.0, -0.225]], { r: f, round: 0.006 });
      P.panel(fore, line ? less(g, l) : g, o); if (line) P.panel(line, l, { t: 0.004, edge: 0.003 });
    }
    if (thigh) {
      const g = wrap(hip, s, [[-0.75, -0.13], [0.6, -0.055], [2.4, -0.09], [2.0, -0.33], [0.7, -0.425], [-0.55, -0.4]], { r: h, round: 0.03 }), l = wrap(hip, s, [[1.28, -0.12], [1.42, -0.12], [1.2, -0.36], [1.1, -0.36]], { r: h, round: 0.006 });
      P.panel(thigh, line ? less(g, l) : g, o); if (line) P.panel(line, l, { t: 0.004, edge: 0.003 });
    }
    if (knee) P.panel(knee, front(kn, [[0, 0.075], [0.03, 0.06], [0.042, 0], [0.024, -0.06], [0, -0.07]], { from: 0.005 }), { t: t * 1.5, edge: 0.012 });
    if (shin) P.panel(shin, wrap(kn, s, [[-1.1, -0.075], [0, -0.09], [1.15, -0.075], [0.95, -0.34], [-0.95, -0.34]], { r: c }), { t: t * 1.15 });
    if (calf) P.panel(calf, wrap(kn, s, [[1.75, -0.06], [4.5, -0.06], [4.4, -0.26], [3.14, -0.33], [1.9, -0.26]], { r: c }), o);
    if (sole) F.panel(sole, band(an, -0.13, -0.094), { t: 0.003, edge: 0.003 });
  }
}
const add = (P, list, o) => { for (const [mat, region, more] of list) P.panel(mat, region, { ...o, ...more }); };

const disc = (x, y, r, n = 14) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.2832) * r, y + Math.sin(i / n * 6.2832) * r]);
// A standing collar, open at the throat
function collar(K, { mat = 'trim', r = 0.088, h = 0.085, lean = 0.02, open = 0.07, thick = 0.013, low = -0.045 } = {}) {
  const P = new Part({ cell: 0.0072, base: mat, blur: 0.03 }), c = K.chest, y = 0.315 + low, z = -0.02 + K.D.stoop * 0.6;
  P.limb(c, [0, y, z], [0, y + h, z - lean], r, r + lean, { wide: 1.12, k: 0.001 });
  P.limb(c, [0, y - 0.05, z], [0, y + h + 0.05, z - lean * 1.4], r - thick, r + lean * 1.4 - thick, { wide: 1.12, cut: true, k: 0.006 });
  P.slab(c, [0, y + h + 0.1, z], [0.4, 0.1, 0.4], 0.004, { cut: true, k: 0.008, rot: [0.3, 0, 0] }).slab(c, [0, y - 0.1, z], [0.4, 0.1, 0.4], 0.004, { cut: true, k: 0.008 });
  if (open) P.limb(c, [0, y + h * 0.1, z + 0.02], [0, y + h * 1.6, z + 0.2], open * 0.55, open * 1.5, { cut: true, k: 0.012 });
  return P;
}
// A cloak hung from the shoulders on its own chain of hinges, folds deepening towards the hem
function cloak(K, { mat = 'cloth', top = 0.225, hem = 0.44, long = 1.36, wrapZ = 0.05, ragged = 0 } = {}) {
  const n = K.cape.length, y0 = 1.43 + 0.3;
  return sheet(mat, 30, 56, (u, v) => {
    const a = u * 1.45, w = top + (hem - top) * Math.pow(v, 0.7), f = Math.sin(u * 13 + Math.sin(u * 5) * 1.2), k = Math.min(1, v * 2.2);
    const x = Math.sin(a) * w, back = -0.16 * K.D.deep - 0.02 * v + f * 0.024 * k, z = back + (1 - Math.cos(a)) * (0.16 * K.D.deep + wrapZ) * (1 - v * 0.45), tear = ragged ? Math.pow(v, 6) * ragged * (0.5 + 0.5 * Math.sin(u * 31) * Math.sin(u * 17 + 1)) : 0;
    return [x, y0 - Math.abs(u) ** 3 * 0.05 * (1 - v) - v * long + tear + Math.cos(u * 26) * 0.006 * v, z, 0.7 + 0.3 * (0.5 - f * 0.5 * k)];
  }, (u, v) => { const q = v * n * (long / 1.36), i = Math.min(n - 1, Math.floor(q)), f = Math.min(1, q - i), lock = Math.max(0, 1 - v * 9); return [[K.chest, lock * 3], [K.cape[i], 1 - f], [K.cape[Math.min(n - 1, i + 1)], f]]; });
}
// A long cloth panel from the belt, in front (s = 1) or behind (s = -1), carried half by the hips and half by the thighs
function tabard(K, s, { mat = 'cloth', w = 0.085, long = 0.62, flare = 0.03, off = 0.108 } = {}) {
  return sheet(mat, 16, 14, (u, v) => { const f = Math.sin(u * 7 + 1) * 0.008 * v, x = u * (w + flare * v) * s; return [x, 1.19 - v * long + u * u * 0.03 * v, s * (off + 0.012 * v + Math.min(1, v * 8) * 0.012 - u * u * 0.03) + f, 0.85 + 0.15 * Math.sin(u * 7 + 1)]; },
    (u, v) => [[K.body, 1.15 - v * 0.75], [K.legs[-1].hip, v * (0.5 - u * s * 0.35)], [K.legs[1].hip, v * (0.5 + u * s * 0.35)]]);
}
// Plates on the backs of the hands
const gloves = (K, H, mat, t = 0.0045) => { for (const s of SIDES) H.panel(mat, back(K.arms[s].hand, [[0, 0], [0.036, -0.006], [0.037, -0.07], [0, -0.082]].map(([x, y]) => [x * K.D.hand / 1.14, y * K.D.hand / 1.14]), { round: 0.01 }), { t, edge: 0.0055 }); };
// Heavy body armour: a slab of a breastplate over stacked belly bands, with a big belt
function bulwark(K, P, { plate = 'plate', trim = 'trim', glow = 'glow', t = 0.016, vents = 3, core = null } = {}) {
  const { chest: c, spine: v, body: b, D } = K, w = D.chest / 1.1, q = D.waist / 1.08, h = D.hips, slots = [];
  for (let i = 0; i < vents; i++) slots.push([[0, 0.2 - i * 0.034], [(0.062 - i * 0.012) * w, 0.212 - i * 0.034], [(0.058 - i * 0.012) * w, 0.197 - i * 0.034], [0, 0.185 - i * 0.034]]);
  let breast = front(c, [[0, 0.262], [0.09 * w, 0.3], [0.185 * w, 0.28], [0.215 * w, 0.18], [0.175 * w, 0.075], [0.07 * w, 0.045], [0, 0.06]], { round: 0.03 }); const o = { t, edge: 0.013, fine: 0 };
  if (core) { breast = less(breast, front(c, disc(0, core[0], core[1] * 1.12), { both: false, round: 0 }), 0.002); P.panel(glow, front(c, disc(0, core[0], core[1]), { both: false, round: 0 }), { t: 0.004, edge: 0.006 }); }
  for (const s of slots) { const g = front(c, s, { round: 0.005 }); breast = less(breast, g); P.panel(glow, g, { t: 0.002, edge: 0.004 }); }
  P.panel(plate, breast, { ...o, fine: slots.length || core ? 1 : 0 });
  P.panel(trim, side(c, 0, [[-0.06, 0.17], [0.06, 0.05], [0.07, -0.05], [0, -0.1], [-0.08, -0.03]], { from: 0.09 * w }), o);
  P.panel(plate, back(c, [[0, 0.31], [0.12 * w, 0.31], [0.21 * w, 0.24], [0.18 * w, 0.08], [0.06 * w, 0.0], [0, 0.0]], { round: 0.03 }), o);
  for (let i = 0; i < 3; i++) { const y = 0.17 - i * 0.062, x = (0.09 - i * 0.004) * q; P.panel(i % 2 ? trim : plate, front(v, [[0, y + 0.018], [x, y + 0.032], [x * 1.02, y - 0.014], [0, y - 0.034]], { round: 0.012 }), { t: t * 0.75, edge: 0.01 }); }
  P.panel(trim, back(v, [[0, 0.16], [0.06 * q, 0.17], [0.07 * q, 0], [0, -0.01]]), { t: t * 0.6 });
  P.panel(trim, band(b, 0.03, 0.082, 0, 0.3), { t: t * 0.9, edge: 0.012 }).panel(plate, front(b, [[0, 0.018], [0.06 * h, 0.02], [0.055 * h, -0.05], [0, -0.12]], { round: 0.02 }), o);
  P.panel(plate, side(b, 0, [[-0.07, 0.02], [0.07, 0.02], [0.055, -0.07], [0, -0.1], [-0.055, -0.07]], { from: 0.09 * h }), o);
}
// Light body armour: one swept shape from the shoulders to a point at the waist
function sweep(K, P, { plate = 'plate', trim = 'trim', glow = 'glow', t = 0.008, lineBack = true } = {}) {
  const { chest: c, spine: v, body: b } = K, w = K.D.chest / 1.1;
  const V = front(c, [[0, 0.075], [0.075 * w, 0.158], [0.165 * w, 0.215], [0.17 * w, 0.2], [0.082 * w, 0.138], [0, 0.048]], { round: 0.006 });
  add(P, [
    [plate, less(front(c, [[0, 0.262], [0.075 * w, 0.302], [0.17 * w, 0.283], [0.2 * w, 0.21], [0.16 * w, 0.1], [0.07 * w, -0.03], [0, -0.09]], { round: 0.02 }), V)], [glow, V, { t: 0.003, edge: 0.004 }],
    [trim, side(c, 0, [[-0.06, 0.15], [0.04, 0.05], [0.03, -0.09], [-0.03, -0.12], [-0.07, -0.02]], { from: 0.088 * w })],
    [plate, back(c, [[0.008, 0.305], [0.11 * w, 0.3], [0.185 * w, 0.24], [0.13 * w, 0.08], [0.008, -0.07]])], [trim, front(v, [[0, 0.062], [0.055, 0.1], [0.082, 0.07], [0.06, 0.0], [0, -0.03]], { round: 0.012 }), { t: t * 0.6 }],
    [plate, front(b, [[0, 0.03], [0.07, 0.062], [0.14, 0.09], [0.142, 0.05], [0.06, -0.03], [0, -0.115]])], [plate, back(b, [[0, 0.05], [0.13, 0.085], [0.13, 0.04], [0, -0.02]])],
  ], { t });
  if (lineBack) P.panel(glow, back(c, [[0, 0.29], [0.004, 0.29], [0.004, -0.05], [0, -0.05]], { round: 0 }), { t: 0.003, edge: 0.003 });
}

// ---------------------------------------------------------------- the heroes
// Sentinel: the flagship. Pearl-white and gunmetal, a swept helmet with a black glass face and slanted amber eyes.
export const SENTINEL = {
  id: 'sentinel', dims: {}, eyes: eyes(0.034, 0.092, 0.1),
  mats: () => ({ plate: Object.assign(enamel(0xb4bbc4, 0.42, 0.35), { clearcoat: 0.45, clearcoatRoughness: 0.28, envMapIntensity: 0.8 }), trim: metal(0x5b636d, 0.32), suit: suit(0x15181c), glass: visor(), glow: light(0xff5a18, 2.6), eye: light(0xff5a18, 5) }),
  sculpt(K) {
    const A = anatomy(K, { feet: 'plate', hands: 'suit' }), { P, H } = A, { chest: c, spine: v, body: b, head: h } = K;
    const core = front(c, [[0, 0.158], [0.022, 0.176], [0.017, 0.133], [0, 0.112]], { round: 0.004, from: 0.03 });
    add(P, [
      ['plate', less(front(c, [[0.005, 0.255], [0.075, 0.305], [0.17, 0.285], [0.205, 0.2], [0.17, 0.115], [0.085, 0.07], [0.005, 0.098]], { from: 0 }), core)], ['glow', core, { t: 0.004, edge: 0.004 }],
      ['trim', front(c, [[0.006, 0.076], [0.08, 0.046], [0.095, -0.02], [0.05, -0.075], [0.006, -0.065]], { from: 0.02 })],
      ['plate', side(c, 0, [[-0.05, 0.16], [0.06, 0.055], [0.055, -0.05], [0.0, -0.11], [-0.06, -0.03]], { from: 0.085 })],
      ['plate', back(c, [[0.012, 0.3], [0.11, 0.3], [0.19, 0.24], [0.16, 0.09], [0.05, 0.0], [0.012, 0.03]])], ['trim', back(c, [[0.012, 0.012], [0.05, -0.02], [0.11, 0.03], [0.09, -0.1], [0.012, -0.12]])],
      ['glow', back(c, [[0, 0.3], [0.0045, 0.3], [0.0045, 0.03], [0, 0.03]], { round: 0 }), { t: 0.003, edge: 0.002 }],
      ['trim', front(v, [[0, 0.092], [0.058, 0.1], [0.074, 0.058], [0, 0.048]], { round: 0.01 }), { t: 0.006 }], ['trim', front(v, [[0, 0.036], [0.074, 0.046], [0.07, 0.004], [0, -0.008]], { round: 0.01 }), { t: 0.006 }],
      ['plate', front(b, [[0, 0.052], [0.055, 0.06], [0.135, 0.085], [0.142, 0.03], [0.07, -0.035], [0.03, -0.105], [0, -0.115]], { round: 0.02 })], ['plate', back(b, [[0, 0.06], [0.13, 0.08], [0.13, 0.02], [0.04, -0.045], [0, -0.05]])],
    ], { t: 0.01 });
    limbs(K, A, { line: 'glow' });
    P.panel('trim', band(K.neck, 0.012, 0.05, -0.25, 0.12), { t: 0.007 });
    for (const s of SIDES) H.panel('plate', back(K.arms[s].hand, [[0, 0], [0.036, -0.006], [0.037, -0.07], [0, -0.082]], { round: 0.01 }), { t: 0.0045, edge: 0.004 });
    const N = helm(K, {}), eye = front(h, [[0.012, 0.079], [0.05, 0.094], [0.06, 0.112], [0.02, 0.095]], { round: 0.003, from: 0.02 }), face = front(h, [[0, 0.128], [0.03, 0.123], [0.068, 0.135], [0.074, 0.085], [0.048, 0.03], [0.026, 0.008], [0, 0.004]], { round: 0.012, from: 0.012 });
    for (const s of SIDES) N.limb(h, [0.074 * s, 0.085, 0.01], [0.078 * s, 0.1, -0.045], 0.02, 0.016, { wide: 0.7, k: 0.014 });
    N.limb(h, [0, 0.215, 0.05], [0, 0.2, -0.12], 0.014, 0.01, { k: 0.03, wide: 0.6 });
    N.panel('glass', less(face, eye, 0.001), { t: -0.004, edge: 0.004 }).panel('eye', eye, { t: 0.002, edge: 0.002 });
    N.panel('trim', front(h, [[0, -0.002], [0.024, 0.003], [0.034, -0.012], [0.018, -0.05], [0, -0.05]], { round: 0.006, from: 0.02 }), { t: 0.005, edge: 0.004 });
    return [P, A.F, H, N, pauldron(K, {}), ...pair((s) => blade('plate', h, [[0.082 * s, 0.07, 0.0], [0.09 * s, 0.13, -0.08], [0.088 * s, 0.21, -0.17]], [0.022, 0.02, 0.002], 0.006, [0, 1, 0.5]))];
  },
};

// Spectre V-01: a violet war machine in uniform. High collar, one crimson eye behind a black band, gold fittings,
// trousers bloused into heavy boots, and a rotary cannon on the right forearm.
export const SPECTRE = {
  id: 'spectre', dims: { tone: 0.6, shoulder: 0.226, chest: 1.12, waist: 1.02, fore: 1.3, calf: 1.18, foot: 1.12 }, eyes: [[0, 0.1, 0.108]],
  mats: () => ({ plate: enamel(0x6d4aa6, 0.34, 0.45), trim: metal(0xd9a441, 0.28), gun: metal(0x3a4048, 0.36), cloth: suit(0xa2937a, 0.9), suit: suit(0x15151a), glass: visor(), glow: light(0xff2a18, 2.6), eye: light(0xff1a10, 6) }),
  sculpt(K) {
    const A = anatomy(K, { feet: 'gun' }), { P, F, H } = A, { chest: c, spine: v, body: b, head: h } = K;
    for (const s of SIDES) P.ball(K.legs[s].hip, [0.02 * s, -0.24, 0.0], [0.088, 0.17, 0.088], { k: 0.04 }).ball(K.legs[s].kn, [0, -0.2, -0.012], [0.068, 0.1, 0.07], { k: 0.04 });
    P.panel('cloth', (x, y, z) => Math.max(y - 1.19, 0.3 - y, Math.abs(x) - 0.262), { t: 0.004, edge: 0.006 });
    add(P, [
      ['plate', front(c, [[0.028, 0.262], [0.085, 0.304], [0.172, 0.285], [0.205, 0.2], [0.17, 0.1], [0.06, 0.06], [0.028, 0.09]])], ['gun', front(c, [[0, 0.24], [0.02, 0.255], [0.02, 0.08], [0, 0.06]], { round: 0.006 }), { t: 0.006 }],
      ['plate', side(c, 0, [[-0.05, 0.15], [0.07, 0.04], [0.055, -0.06], [0, -0.1], [-0.065, -0.03]], { from: 0.085 })], ['plate', back(c, [[0, 0.3], [0.11, 0.3], [0.19, 0.24], [0.15, 0.06], [0, 0.0]])],
      ['gun', front(v, [[0, 0.125], [0.05, 0.13], [0.07, 0.03], [0, 0.015]]), { t: 0.006 }], ['suit', band(b, 0.045, 0.092, 0, 0.3), { t: 0.012 }], ['trim', front(b, [[0, 0.092], [0.034, 0.092], [0.034, 0.045], [0, 0.045]], { round: 0.008 }), { t: 0.019 }],
    ], { t: 0.011 });
    for (const s of SIDES) {
      P.panel('gun', wrap(K.legs[s].hip, s, [[1.15, -0.2], [2.05, -0.2], [2.0, -0.32], [1.2, -0.32]], { r: 0.088 }), { t: 0.016 });
    }
    limbs(K, A, { thigh: null, shin: null, calf: null, knee: 'gun', fore: 'plate' });
    for (const s of SIDES) P.panel('trim', band(K.arms[s].el, -0.262, -0.235), { t: 0.014 });
    const N = helm(K, { w: 1.02, h: 1.02, jaw: 1.05 }), lens = front(h, disc(0, 0.1, 0.021), { both: false, round: 0 }), face = front(h, [[0, 0.135], [0.09, 0.128], [0.12, 0.1], [0.09, 0.066], [0, 0.062]], { from: -0.03 });
    for (const s of SIDES) N.limb(h, [0.062 * s, 0.085, -0.012], [0.096 * s, 0.085, -0.012], 0.034, 0.03, { k: 0.004 });
    N.limb(h, [0, 0.2, 0.07], [0, 0.225, -0.1], 0.017, 0.012, { k: 0.02, wide: 0.7 }).panel('glass', less(face, lens, 0.007), { t: -0.003, edge: 0.004 }).panel('eye', lens, { t: 0.006, edge: 0.01, fine: 1 });
    N.panel('trim', side(h, 0, disc(-0.012, 0.085, 0.022), { from: 0.085, round: 0 }), { t: 0.004, edge: 0.004 });
    for (let i = 0; i < 3; i++) N.panel('gun', front(h, [[0, 0.034 - i * 0.016], [0.026 - i * 0.004, 0.036 - i * 0.016], [0.024 - i * 0.004, 0.028 - i * 0.016], [0, 0.026 - i * 0.016]], { round: 0.002 }), { t: -0.004, edge: 0.003 });
    const G = new Part({ cell: 0.0068, base: 'gun', blur: 0.01 }), e = K.arms[1].el;
    for (let i = 0; i < 6; i++) { const a = i * 1.0472; G.limb(e, [0.088 + Math.cos(a) * 0.021, -0.09, Math.sin(a) * 0.021], [0.088 + Math.cos(a) * 0.021, -0.335, Math.sin(a) * 0.021], 0.0092, 0.0092, { k: 0.002 }); }
    G.limb(e, [0.084, -0.06, 0], [0.086, -0.16, 0], 0.036, 0.034, { k: 0.01 }).limb(e, [0.088, -0.285, 0], [0.088, -0.3, 0], 0.031, 0.031, { k: 0.004 }).panel('trim', band(e, -0.17, -0.15), { t: 0.004, edge: 0.004 });
    return [P, F, H, N, G, pauldron(K, { mats: ['plate', 'gun'], size: 1.12, long: 1.05 }), collar(K, { mat: 'plate', r: 0.094, h: 0.12, lean: 0.03, open: 0.085, thick: 0.016 }), ...pair((s) => blade('plate', h, [[0.058 * s, 0.17, -0.03], [0.078 * s, 0.26, -0.055], [0.084 * s, 0.34, -0.1]], [0.03, 0.02, 0.002], 0.007, [0, 0, 1]))];
  },
};

// Rend: a scrapper. Short, wide and heavy in the arms, in a scuffed leather harness over a midnight suit. One ruby slit
// of a visor in a steel band, steel ridges swept back over the skull, and gauntlets that house three claws a hand (heroes.js adds those).
export const REND = {
  id: 'rend', scale: 0.95, dims: { shoulder: 0.244, chest: 1.24, deep: 1.16, waist: 1.08, hips: 1.02, arm: 1.34, fore: 1.44, thigh: 1.2, calf: 1.24, neck: 1.5, hand: 1.28, foot: 1.08, headY: 0.075, stoop: 0.025 }, eyes: [[0, 0.094, 0.112]],
  mats: () => ({ plate: suit(0x4d2f19, 0.62), trim: metal(0x7b838c, 0.36), suit: suit(0x1c2a44, 0.62), dark: suit(0x101318, 0.7), glow: light(0xff2418, 2.6), eye: light(0xff1c14, 8) }),
  sculpt(K) {
    const A = anatomy(K, { feet: 'dark', hands: 'dark' }), { P, F, H } = A, { chest: c, spine: v, body: b, head: h } = K, W = K.D.chest / 1.1;
    const seam = front(c, [[0, 0.3], [0.007, 0.3], [0.007, -0.1], [0, -0.1]], { round: 0 });
    add(P, [
      ['plate', less(front(c, [[0, 0.215], [0.07 * W, 0.285], [0.17 * W, 0.285], [0.2 * W, 0.2], [0.17 * W, 0.105], [0.08 * W, 0.062], [0, 0.085]], { round: 0.02 }), seam)],
      ['dark', side(c, 0, [[-0.09, 0.15], [0.04, 0.09], [0.075, -0.02], [0.05, -0.2], [-0.05, -0.24], [-0.09, -0.08]], { from: 0.085 }), { t: 0.004, edge: 0.004 }],
      ['plate', back(c, [[0.008, 0.31], [0.12 * W, 0.31], [0.2 * W, 0.24], [0.15 * W, 0.08], [0.05, 0.0], [0.008, 0.03]])],
      ['trim', back(c, [[0, 0.02], [0.03, 0.0], [0.024, -0.14], [0, -0.16]]), { t: 0.007 }],
      ['dark', front(v, [[0, 0.14], [0.05, 0.135], [0.06, 0.0], [0, -0.02]], { round: 0.012 }), { t: 0.004, edge: 0.004 }],
      ['dark', band(b, 0.032, 0.088, 0, 0.3), { t: 0.012 }], ['trim', front(b, [[0, 0.098], [0.04, 0.09], [0.046, 0.06], [0.03, 0.026], [0, 0.018]], { round: 0.006 }), { t: 0.02 }],
      ['plate', side(b, 0, [[-0.06, 0.02], [0.06, 0.02], [0.045, -0.075], [-0.045, -0.075]], { from: 0.09 }), { t: 0.012 }],
    ], { t: 0.009 });
    limbs(K, A, { upper: null, fore: null, thigh: null, knee: 'trim', shin: 'plate', calf: 'dark', sole: 'trim' });
    for (const s of SIDES) {
      const { sh, el, hand } = K.arms[s], { hip } = K.legs[s], u = K.D.hand;
      P.panel('dark', wrap(hip, s, [[-1.9, -0.08], [-0.7, -0.14], [-0.55, -0.42], [-1.6, -0.45]], { r: 0.085 }), { t: 0.003, edge: 0.004 });
      P.panel('dark', band(sh, -0.215, -0.185), { t: 0.006, edge: 0.005 });
      // the gauntlet: leather to the elbow, two steel straps, and three steel tubes that run out over the knuckles
      P.panel('plate', band(el, -0.268, -0.075), { t: 0.011, edge: 0.01 }).panel('trim', band(el, -0.125, -0.105), { t: 0.016, edge: 0.005 }).panel('trim', band(el, -0.25, -0.225), { t: 0.017, edge: 0.005 });
      for (const i of [-1, 0, 1]) H.limb(hand, [i * 0.0205 * u, 0.012 * u, -0.019 * u], [i * 0.0205 * u, -0.078 * u, -0.021 * u], 0.0068 * u, 0.0078 * u, { k: 0.003 });
      H.panel('trim', (x, y, z) => { const m = hand.matrixWorld.elements, d = (x - m[12]) * m[8] + (y - m[13]) * m[9] + (z - m[14]) * m[10], l = (x - m[12]) * m[4] + (y - m[13]) * m[5] + (z - m[14]) * m[6]; return Math.max(d + 0.0145 * u, -0.088 * u - l, l - 0.02); }, { t: 0.002, edge: 0.003 });
    }
    const N = helm(K, { base: 'suit', w: 1.03, h: 0.98, d: 1.02, jaw: 1.3 });
    const slit = front(h, [[0, 0.103], [0.05, 0.106], [0.115, 0.117], [0.115, 0.1], [0.05, 0.084], [0, 0.08]], { round: 0.003, from: -0.005 }), brow = front(h, [[0, 0.124], [0.05, 0.13], [0.13, 0.14], [0.13, 0.078], [0.06, 0.062], [0, 0.054]], { round: 0.008, from: -0.035 });
    N.limb(h, [-0.05, 0.094, 0.07], [0.05, 0.094, 0.07], 0.03, 0.03, { k: 0.03 });
    N.panel('trim', less(brow, slit, 0.001), { t: 0.007, edge: 0.006 }).panel('eye', slit, { t: 0.003, edge: 0.003 });
    N.panel('dark', front(h, [[0, 0.03], [0.034, 0.036], [0.056, 0.012], [0.04, -0.045], [0, -0.05]], { round: 0.01, from: 0.0 }), { t: 0.005, edge: 0.005 });
    for (const s of SIDES) for (let i = 0; i < 2; i++) N.panel('trim', front(h, [[s * (0.009 + i * 0.015), 0.022], [s * (0.015 + i * 0.015), 0.022], [s * (0.013 + i * 0.014), -0.022], [s * (0.008 + i * 0.014), -0.022]], { both: false, round: 0.002 }), { t: 0.009, edge: 0.003 });
    const M = new Part({ cell: 0.0062, base: 'trim', blur: 0.012 }); // swept steel ridges, front to back, tips clear of the skull
    for (const s of SIDES) for (let i = 0; i < 3; i++) {
      const a = 0.2 + i * 0.5, q = (r, y, z) => [Math.sin(a) * r * s, y + Math.cos(a) * r, z], o = { k: 0.006, wide: 0.62 };
      M.limb(h, q(0.07, 0.127, 0.062 - i * 0.012), q(0.096, 0.127, -0.03), 0.009, 0.017, o).limb(h, q(0.096, 0.127, -0.03), q(0.104, 0.112, -0.11), 0.017, 0.014, o).limb(h, q(0.104, 0.112, -0.11), q(0.112, 0.1, -0.178 + i * 0.012), 0.014, 0.003, o);
    }
    return [P, F, H, N, M, pauldron(K, { mats: ['plate', 'trim'], size: 1.24, long: 1.0, tip: 0.02 }), collar(K, { mat: 'dark', r: 0.104, h: 0.05, lean: 0.012, open: 0.1, thick: 0.015 })];
  },
};

// Titan: a walking excavator. Shoulders like doors, forearms like pile drivers, a small head sunk behind the collar
// and two exhaust stacks on the back.
export const TITAN = {
  id: 'titan', scale: 1.32, dims: { shoulder: 0.292, chest: 1.45, deep: 1.42, waist: 1.42, hips: 1.18, arm: 1.62, fore: 2.05, thigh: 1.42, calf: 1.62, neck: 1.7, hand: 1.6, foot: 1.5, tone: 0.7, headY: 0.045, reach: 1.06, stoop: 0.045 }, eyes: eyes(0.036, 0.078, 0.088),
  mats: () => ({ plate: enamel(0xc9571b, 0.42, 0.2), trim: metal(0x8d8576, 0.42, 1.1), suit: suit(0x211f1c), gun: metal(0x3a3834, 0.45), glow: light(0x4cff3a, 2.6), eye: light(0x7dff5a, 6) }),
  sculpt(K) {
    const A = anatomy(K, { cell: 0.0145, feet: 'trim', hands: 'gun' }), { P, F, H } = A, { chest: c, head: h } = K;
    bulwark(K, P, { t: 0.02, vents: 3 }); limbs(K, A, { t: 0.018, upper: 'trim', knee: 'trim', calf: 'trim' }); gloves(K, H, 'trim', 0.008);
    for (const s of SIDES) { const { el } = K.arms[s]; P.panel('gun', band(el, -0.275, -0.245), { t: 0.03, edge: 0.01, fine: 1 }).panel('trim', band(el, -0.075, -0.045), { t: 0.026, edge: 0.01, fine: 1 }); }
    const N = helm(K, { base: 'trim', w: 0.96, h: 0.86, d: 0.95, jaw: 1.35 }), slit = front(h, [[0.01, 0.068], [0.055, 0.076], [0.06, 0.09], [0.012, 0.082]], { round: 0.003, from: 0.01 });
    N.ball(h, [0, 0.112, 0.055], [0.072, 0.018, 0.045], { k: 0.015 }).panel('gun', less(front(h, [[0, 0.095], [0.075, 0.1], [0.078, 0.06], [0.04, 0.05], [0, 0.055]], { from: 0 }), slit, 0.001), { t: -0.003, edge: 0.004 }).panel('eye', slit, { t: 0.002, edge: 0.003 });
    for (let i = -1; i <= 1; i++) N.panel('gun', front(h, [[i * 0.018 - 0.005, 0.035], [i * 0.018 + 0.005, 0.035], [i * 0.018 + 0.005, 0.0], [i * 0.018 - 0.005, 0.0]], { both: false, round: 0.003 }), { t: -0.004, edge: 0.003 });
    N.panel('plate', front(h, [[0, 0.25], [0.02, 0.24], [0.02, 0.115], [0, 0.11]], { from: -0.05, round: 0.004 }), { t: 0.004, edge: 0.004 });
    const X = new Part({ cell: 0.0095, base: 'gun', blur: 0.03 });
    X.slab(c, [0, 0.17, -0.165], [0.13, 0.13, 0.055], 0.025, { taper: 0.15 });
    for (const s of SIDES) X.limb(c, [0.075 * s, 0.15, -0.2], [0.115 * s, 0.44, -0.235], 0.036, 0.034, { k: 0.015 }).limb(c, [0.108 * s, 0.4, -0.23], [0.125 * s, 0.52, -0.245], 0.025, 0.025, { cut: true, k: 0.004 }).panel('trim', (x, y, z) => Math.max(Math.abs(y - 1.76) - 0.012, 0.05 - x * s), { t: 0.007, edge: 0.005 });
    X.panel('glow', back(c, [[0.012, 0.22], [0.05, 0.22], [0.05, 0.205], [0.012, 0.205]], { round: 0.004 }), { t: 0.002, edge: 0.004 }).panel('glow', back(c, [[0.012, 0.18], [0.05, 0.18], [0.05, 0.165], [0.012, 0.165]], { round: 0.004 }), { t: 0.002, edge: 0.004 });
    return [P, F, H, N, X, pauldron(K, { mats: ['plate', 'trim'], size: 1.72, long: 1.0, high: 0.012, out: 0.02, tip: 0.02, cell: 0.0125 })];
  },
};

// Regent: a sorcerer-king. An iron mask deep inside a hood, plate under a green mantle, a tabard, and a cloak to the heels.
export const REGENT = {
  id: 'regent', dims: { tone: 0.7, shoulder: 0.23, chest: 1.12, deep: 1.1, waist: 1.08, fore: 1.28, calf: 1.16, cape: 5 }, eyes: eyes(0.032, 0.083, 0.1),
  mats: () => ({ plate: metal(0xaab1b8, 0.33), trim: metal(0xb98f45, 0.34, 1.2), suit: suit(0x1a1f1c), cloth: Object.assign(suit(0x0d4a26, 0.88), { side: THREE.DoubleSide }), glow: light(0x3dff7a, 2.6), eye: light(0x8dffa8, 8) }),
  sculpt(K) {
    const A = anatomy(K, { feet: 'plate', hands: 'plate' }), { P, F, H } = A, { chest: c, spine: v, body: b, head: h } = K;
    const gem = front(c, disc(0, 0.225, 0.02), { both: false, round: 0 });
    add(P, [
      ['trim', less(front(c, disc(0, 0.225, 0.034), { both: false, round: 0 }), gem, 0.002), { t: 0.017, edge: 0.005 }], ['glow', gem, { t: 0.02, edge: 0.014, fine: 1 }],
      ['plate', front(c, [[0, 0.2], [0.05, 0.255], [0.18, 0.27], [0.205, 0.19], [0.165, 0.09], [0.06, 0.045], [0, 0.035]])], ['plate', back(c, [[0, 0.3], [0.19, 0.27], [0.15, 0.05], [0, 0.0]])],
      ['plate', front(c, [[0, 0.018], [0.06, 0.01], [0.13, 0.045], [0.11, -0.05], [0, -0.075]]), { t: 0.007 }], ['plate', front(v, [[0, 0.09], [0.08, 0.11], [0.082, 0.06], [0, 0.04]]), { t: 0.007 }],
      ['trim', band(b, 0.04, 0.085, 0, 0.3), { t: 0.013 }], ['glow', front(b, disc(0, 0.062, 0.014), { both: false, round: 0 }), { t: 0.019, edge: 0.01, fine: 1 }],
    ], { t: 0.011 });
    limbs(K, A, { knee: 'trim' });
    const N = helm(K, { base: 'suit', jaw: 1.05 });
    const slit = front(h, [[0.012, 0.078], [0.052, 0.086], [0.053, 0.093], [0.014, 0.087]], { round: 0.002, from: 0.02 }); let mask = less(front(h, [[0, 0.175], [0.05, 0.165], [0.074, 0.12], [0.07, 0.05], [0.045, 0.0], [0.022, -0.035], [0, -0.042]], { from: 0.0 }), slit, 0.003);
    N.limb(h, [0, 0.1, 0.1], [0, 0.045, 0.112], 0.008, 0.012, { k: 0.02 }).ball(h, [0, 0.112, 0.062], [0.066, 0.014, 0.05], { k: 0.012 });
    for (let i = 0; i < 3; i++) { const g = front(h, [[i * 0.013 - 0.003, 0.022 - i * 0.002], [i * 0.013 + 0.003, 0.022 - i * 0.002], [i * 0.013 + 0.002, -0.01 + i * 0.003], [i * 0.013 - 0.002, -0.01 + i * 0.003]], { round: 0.002 }); mask = less(mask, g, 0.001); }
    N.panel('plate', mask, { t: 0.008, edge: 0.004, fine: 2 }).panel('eye', slit, { t: 0.003, edge: 0.002 });
    const O = new Part({ cell: 0.0082, base: 'cloth', blur: 0.04 });
    O.ball(h, [0, 0.112, -0.03], [0.118, 0.142, 0.135]).limb(h, [0, 0.19, -0.06], [0, 0.17, -0.16], 0.07, 0.03, { k: 0.06 }).limb(h, [0, 0.02, -0.04], [0, -0.1, -0.05], 0.105, 0.135, { k: 0.06, wide: 1.15 }).limb(c, [-0.1, 0.27, -0.02], [0.1, 0.27, -0.02], 0.085, 0.085, { k: 0.06, front: [0, 0, 1], deep: 1.1 });
    O.ball(h, [0, 0.105, -0.012], [0.099, 0.122, 0.12], { cut: true, k: 0.006 }).limb(h, [0, 0.085, 0.05], [0, 0.08, 0.2], 0.09, 0.115, { cut: true, k: 0.012, deep: 1.15, front: [0, 1, 0] }).limb(h, [0, 0.0, 0.0], [0, -0.14, 0.13], 0.068, 0.06, { cut: true, k: 0.02 });
    return [P, F, H, N, O, pauldron(K, { size: 1.18, tip: 0.035 }), cloak(K, {}), tabard(K, 1, {}), tabard(K, -1, { w: 0.1 })];
  },
};

// Zenith: a figure poured from liquid chrome. No armour at all, only the body, a crest, and stars that shine through.
export const ZENITH = {
  id: 'zenith', dims: { shoulder: 0.214, chest: 1.05, deep: 1.02, waist: 0.98, arm: 1.08, fore: 1.1, thigh: 1.04, calf: 1.1, neck: 1.1, hand: 1.1 }, eyes: eyes(0.034, 0.09, 0.098),
  mats: () => { const c = (hex, r) => new THREE.MeshPhysicalMaterial({ color: hex, metalness: 1, roughness: r, envMapIntensity: 1.05, clearcoat: 0.25, clearcoatRoughness: 0.3 }); return { plate: c(0x9aa1b2, 0.24), trim: c(0x8e95a8, 0.26), glow: light(0xa678ff, 2.6), eye: light(0xf0e6ff, 9) }; },
  sculpt(K) {
    const A = anatomy(K, { cell: 0.0125, base: 'plate', feet: 'plate', hands: 'plate' }), { P, F, H } = A, { chest: c, spine: v, body: b, head: h } = K;
    const star = [[0, 0.262], [0.009, 0.196], [0.07, 0.186], [0.009, 0.176], [0, 0.085]];
    P.panel('glow', front(c, star, { round: 0.002 }), { t: 0.0025, edge: 0.003, fine: 2 });
    for (const s of SIDES) {
      const { sh } = K.arms[s], { hip } = K.legs[s];
      for (const [, q] of [[sh, front(sh, disc(0.02 * s, -0.045, 0.007, 8), { both: false, round: 0 })], [hip, front(hip, disc(0.03 * s, -0.16, 0.0075, 8), { both: false, round: 0 })], [hip, front(hip, disc(0.0, -0.27, 0.006, 8), { both: false, round: 0 })]]) P.panel('glow', q, { t: 0.002, edge: 0.004, fine: 2 });
    }
    for (const [x, y, r] of [[0.105, 0.225, 0.007], [-0.075, 0.13, 0.006], [0.06, -0.02, 0.0055], [-0.05, -0.08, 0.007], [-0.125, 0.235, 0.0055]]) P.panel('glow', front(c, disc(x, y, r, 8), { both: false, round: 0 }), { t: 0.002, edge: 0.004, fine: 2 });
    const N = helm(K, { w: 0.95, h: 1.02, jaw: 0.98 }), eye = front(h, [[0.012, 0.077], [0.045, 0.087], [0.06, 0.106], [0.024, 0.094]], { round: 0.004, from: 0.02 });
    N.ball(h, [0, 0.115, 0.07], [0.058, 0.02, 0.03], { k: 0.03 }).limb(h, [0, 0.085, 0.092], [0, 0.05, 0.102], 0.007, 0.011, { k: 0.022 }).limb(h, [0, 0.19, 0.055], [0, 0.265, -0.16], 0.022, 0.004, { wide: 0.42, k: 0.03 });
    for (const s of SIDES) N.ball(h, [0.034 * s, 0.088, 0.103], [0.026, 0.015, 0.014], { cut: true, k: 0.014 });
    N.panel('eye', eye, { t: 0.001, edge: 0.003 });
    return [P, F, H, N];
  },
};

// Magnitude: rounded white ceramic over teal, like a deep-sea explorer, with amber rings that flare as the size changes.
export const MAGNITUDE = {
  id: 'magnitude', dims: { tone: 0.3, shoulder: 0.218, chest: 1.08, waist: 1.02, fore: 1.2, calf: 1.2, foot: 1.1 }, eyes: eyes(0.036, 0.092, 0.11),
  mats: () => ({ plate: Object.assign(enamel(0xc9cdd0, 0.42, 0.05), { clearcoat: 0.45, clearcoatRoughness: 0.28, envMapIntensity: 0.85 }), trim: metal(0x1b7f86, 0.34), suit: suit(0x123f45, 0.55), glass: new THREE.MeshPhysicalMaterial({ color: 0x3a1c04, metalness: 0.85, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.5 }), ring: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.6, 0.35), toneMapped: false }), glow: light(0xffa030, 2.6), eye: light(0xffd890, 7) }),
  sculpt(K) {
    const A = anatomy(K, { feet: 'plate', hands: 'trim' }), { P, F, H } = A, { chest: c, spine: v, body: b, head: h } = K, R = { t: 0.006, edge: 0.005 };
    const ring = less(front(c, disc(0, 0.17, 0.046, 24), { both: false, round: 0 }), front(c, disc(0, 0.17, 0.034, 24), { both: false, round: 0 }), 0);
    add(P, [
      ['ring', ring, { t: 0.012, edge: 0.004 }], ['trim', front(c, disc(0, 0.17, 0.031, 18), { both: false, round: 0 }), { t: 0.008 }],
      ['plate', less(front(c, [[0, 0.262], [0.07, 0.3], [0.17, 0.283], [0.2, 0.2], [0.17, 0.1], [0.08, 0.04], [0, 0.03]], { round: 0.04 }), front(c, disc(0, 0.17, 0.05, 24), { both: false, round: 0 }), 0.002)],
      ['plate', back(c, [[0, 0.3], [0.18, 0.28], [0.17, 0.09], [0, 0.0]], { round: 0.05 })], ['trim', side(c, 0, [[-0.055, 0.13], [0.05, 0.03], [0.045, -0.08], [-0.05, -0.08]], { from: 0.085, round: 0.03 })],
      ['plate', front(v, [[0, 0.13], [0.06, 0.13], [0.07, 0.03], [0, 0.02]], { round: 0.03 })], ['ring', band(b, 0.066, 0.08, 0, 0.3), R], ['plate', front(b, [[0, 0.05], [0.13, 0.055], [0.12, 0.0], [0.05, -0.06], [0, -0.11]], { round: 0.03 })], ['plate', back(b, [[0, 0.05], [0.13, 0.055], [0.1, -0.03], [0, -0.05]], { round: 0.03 })],
    ], { t: 0.012, edge: 0.012 });
    for (const s of SIDES) {
      const { sh, el } = K.arms[s], { hip, kn } = K.legs[s], o = { t: 0.012, edge: 0.012 };
      P.panel('plate', band(sh, -0.265, -0.13), o).panel('plate', band(el, -0.155, -0.06), o).panel('plate', band(el, -0.262, -0.18), o).panel('ring', band(el, -0.1735, -0.1615), R);
      P.panel('plate', band(hip, -0.225, -0.14, 0.2), o).panel('ring', band(hip, -0.247, -0.235, 0.2), R).panel('plate', band(hip, -0.4, -0.257), o).panel('trim', front(kn, disc(0, 0.0, 0.04), { from: 0.005, both: false, round: 0 }), { t: 0.014, edge: 0.012 });
      P.panel('plate', band(kn, -0.33, -0.075), o); F.panel('suit', band(K.legs[s].an, -0.13, -0.094), { t: 0.003, edge: 0.003 }).panel('trim', band(K.legs[s].an, 0.05, 0.085), { t: 0.006 });
    }
    const N = helm(K, { w: 1.1, h: 1.04, d: 1.05, jaw: 1.12 }), eye = front(h, [[0.014, 0.084], [0.05, 0.09], [0.052, 0.1], [0.016, 0.096]], { round: 0.004, from: 0.02 }), face = front(h, [[0, 0.158], [0.06, 0.15], [0.09, 0.105], [0.075, 0.05], [0.035, 0.022], [0, 0.018]], { round: 0.03, from: 0 });
    N.ball(h, [0, 0.092, 0.05], [0.085, 0.074, 0.072], { k: 0.02 });
    for (const s of SIDES) N.limb(h, [0.075 * s, 0.09, -0.01], [0.105 * s, 0.09, -0.01], 0.034, 0.028, { k: 0.008 });
    N.panel('glass', less(face, eye, 0.001), { t: -0.003, edge: 0.005 }).panel('eye', eye, { t: 0.002, edge: 0.003 }).panel('trim', side(h, 0, disc(-0.01, 0.09, 0.019), { from: 0.09, round: 0 }), { t: 0.004, edge: 0.004 });
    return [P, F, H, N, pauldron(K, { mats: ['plate', 'trim'], size: 1.06, tip: 0.012 })];
  },
};

// Claude: the body Claude designed to play in. Slender, matte fired clay over dark joints, a calm dark face with two
// upright lights, a twelve-pointed star let into the chest and a pale sash. The twelve floating rays are in claude.js.
export const CLAUDE = {
  id: 'claude', scale: 1.02, dims: { tone: 0.45, shoulder: 0.212, chest: 1.0, deep: 0.98, waist: 0.9, hips: 0.95, arm: 1.0, fore: 1.08, thigh: 0.98, calf: 1.04, neck: 1.0, hand: 1.08, foot: 0.98, headY: 0.1 }, eyes: eyes(0.031, 0.09, 0.104),
  mats: () => ({
    plate: Object.assign(enamel(0x8c4530, 0.72, 0.02), { clearcoat: 0.12, clearcoatRoughness: 0.6, envMapIntensity: 0.6 }), trim: Object.assign(enamel(0xb3a68e, 0.5, 0.05), { clearcoat: 0.25, clearcoatRoughness: 0.45, envMapIntensity: 0.7 }),
    suit: suit(0x1d1a1c, 0.7), cloth: Object.assign(suit(0xa89c86, 0.9), { side: THREE.DoubleSide }), glass: Object.assign(visor(0x050404), { envMapIntensity: 0.3, roughness: 0.25, clearcoatRoughness: 0.2 }), glow: light(0xff9a55, 2.6), eye: light(0xffc48c, 5),
  }),
  sculpt(K) {
    const A = anatomy(K, { feet: 'plate', hands: 'suit' }), { P, F, H } = A, { chest: c, spine: v, body: b, head: h } = K;
    const at = [0, 0.168], core = front(c, disc(at[0], at[1], 0.0135, 16), { both: false, round: 0 }), bed = front(c, disc(at[0], at[1], 0.074, 28), { both: false, round: 0 });
    const star = less(front(c, Array.from({ length: 24 }, (_, i) => { const a = i / 24 * 6.28319, r = i % 2 ? 0.027 : i % 4 ? 0.052 : 0.067; return [at[0] + Math.sin(a) * r, at[1] + Math.cos(a) * r]; }), { both: false, round: 0 }), core, 0.003);
    add(P, [
      ['plate', less(front(c, [[0, 0.268], [0.07, 0.304], [0.165, 0.284], [0.196, 0.205], [0.158, 0.1], [0.075, 0.03], [0, -0.012]], { round: 0.03 }), bed, 0.002)],
      ['trim', star, { t: 0.007, edge: 0.004 }], ['glow', core, { t: 0.01, edge: 0.007, fine: 2 }],
      ['trim', side(c, 0, [[-0.055, 0.14], [0.045, 0.045], [0.04, -0.075], [-0.02, -0.115], [-0.065, -0.03]], { from: 0.082 }), { t: 0.006 }],
      ['plate', back(c, [[0.007, 0.305], [0.11, 0.3], [0.182, 0.24], [0.13, 0.07], [0.007, -0.05]])], ['glow', back(c, [[0, 0.29], [0.0035, 0.29], [0.0035, -0.03], [0, -0.03]], { round: 0 }), { t: 0.002, edge: 0.003 }],
      ['trim', front(v, [[0, 0.086], [0.05, 0.11], [0.072, 0.075], [0.05, 0.03], [0, 0.0]], { round: 0.014 }), { t: 0.006 }],
      ['trim', band(b, 0.044, 0.088, 0, 0.3), { t: 0.012, edge: 0.01 }], ['plate', side(b, 0, [[-0.055, 0.03], [0.055, 0.03], [0.04, -0.075], [0, -0.1], [-0.04, -0.075]], { from: 0.088 })],
    ], { t: 0.0095, edge: 0.011 });
    limbs(K, A, { knee: 'trim', calf: 'suit', upper: 'plate', t: 0.0085 }); gloves(K, H, 'plate');
    for (const s of SIDES) P.panel('trim', band(K.arms[s].el, -0.266, -0.247), { t: 0.013, edge: 0.006 });
    P.panel('trim', band(K.neck, 0.0, 0.03, -0.25, 0.12), { t: 0.006 });
    const N = helm(K, { w: 0.97, h: 1.03, jaw: 0.92 }), pill = (s) => front(h, [[s * 0.0245, 0.108], [s * 0.0375, 0.108], [s * 0.0375, 0.072], [s * 0.0245, 0.072]], { both: false, round: 0.0062, from: 0.02 });
    const face = front(h, [[0, 0.15], [0.04, 0.147], [0.07, 0.125], [0.073, 0.075], [0.05, 0.026], [0.024, 0.004], [0, 0.0]], { round: 0.02, from: 0.012 });
    N.limb(h, [0, 0.215, 0.045], [0, 0.205, -0.115], 0.011, 0.008, { k: 0.035, wide: 0.6 });
    N.panel('glass', less(less(face, pill(1), 0.001), pill(-1), 0.001), { t: -0.003, edge: 0.005 }); for (const s of SIDES) N.panel('eye', pill(s), { t: 0.002, edge: 0.003, fine: 2 });
    N.panel('trim', side(h, 0, disc(-0.016, 0.088, 0.021), { from: 0.07, round: 0 }), { t: 0.006, edge: 0.006 });
    return [P, F, H, N, pauldron(K, { mats: ['plate', 'trim'], size: 0.98, tip: 0.045 }), collar(K, { mat: 'trim', r: 0.08, h: 0.06, lean: 0.016, open: 0.075, thick: 0.011 }), tabard(K, 1, { w: 0.062, long: 0.56, flare: 0.012, off: 0.102 }), tabard(K, -1, { w: 0.085, long: 0.7, flare: 0.03, off: 0.102 })];
  },
};

// ---------------------------------------------------------------- the villains
// Colossus: a siege engine in the shape of a man. Black plate over crimson, a furnace in the chest, one burning slit for a face.
export const COLOSSUS = {
  id: 'colossus', dims: { shoulder: 0.268, chest: 1.34, deep: 1.28, waist: 1.28, hips: 1.1, arm: 1.46, fore: 1.7, thigh: 1.32, calf: 1.45, neck: 1.5, hand: 1.4, foot: 1.35, tone: 0.6, headY: 0.06, stoop: 0.03 }, eyes: eyes(0.03, 0.083, 0.1),
  mats: () => ({ plate: enamel(0x24272d, 0.34, 0.6), trim: enamel(0x8e1414, 0.34, 0.45), suit: suit(0x101114), glow: light(0xff2010, 2.6), eye: light(0xff3010, 12) }),
  sculpt(K) {
    const A = anatomy(K, { cell: 0.0145, feet: 'plate', hands: 'suit' }), { P, F, H } = A, h = K.head;
    bulwark(K, P, { t: 0.018, vents: 0, core: [0.165, 0.044] }); limbs(K, A, { t: 0.016, line: 'glow', upper: 'trim', knee: 'trim', calf: 'trim' }); gloves(K, H, 'plate', 0.007);
    const N = helm(K, { w: 1.02, h: 0.96, jaw: 1.25 }), slit = front(h, [[0, 0.076], [0.06, 0.084], [0.074, 0.1], [0, 0.092]], { round: 0.004, from: 0 });
    N.ball(h, [0, 0.125, 0.05], [0.08, 0.024, 0.058], { k: 0.012 }).panel('eye', slit, { t: -0.004, edge: 0.003 });
    for (const s of SIDES) N.limb(h, [0.066 * s, 0.13, 0.02], [0.098 * s, 0.27, -0.035], 0.026, 0.005, { k: 0.014 }).panel('trim', front(h, [[0.012 * s, 0.062], [0.05 * s, 0.066], [0.05 * s, 0.01], [0.02 * s, -0.02]], { both: false, from: 0, round: 0.008 }), { t: 0.007, edge: 0.005 });
    const vanes = pair((s) => [0, 1, 2].map((i) => blade('plate', K.chest, [[(0.05 + i * 0.05) * s, 0.06 + i * 0.02, -0.13], [(0.07 + i * 0.075) * s, 0.24, -0.2], [(0.085 + i * 0.1) * s, 0.45 - i * 0.055, -0.27]], [0.05, 0.055, 0.004], 0.012, [0, 0.3, -1])));
    return [P, F, H, N, ...vanes, pauldron(K, { size: 1.6, high: 0.012, out: 0.018, tip: 0.035, line: 'glow', cell: 0.0125 })];
  },
};

// Warlord: a tyrant. Violet-black and gold, great swept horns, a cloak, and a gauntlet as big as his head on the right hand.
export const WARLORD = {
  id: 'warlord', dims: { shoulder: 0.272, chest: 1.36, deep: 1.28, waist: 1.24, hips: 1.1, arm: 1.5, fore: 1.62, thigh: 1.34, calf: 1.42, neck: 1.6, hand: 1.36, foot: 1.35, tone: 0.8, headY: 0.06, stoop: 0.03, cape: 5 }, eyes: eyes(0.032, 0.083, 0.092),
  mats: () => ({ plate: enamel(0x3f2a63, 0.32, 0.6), trim: metal(0xd2a83c, 0.28), suit: suit(0x141019), cloth: Object.assign(suit(0x3a0d1c, 0.9), { side: THREE.DoubleSide }), glow: light(0xb040ff, 2.6), eye: light(0xd070ff, 10) }),
  sculpt(K) {
    const A = anatomy(K, { cell: 0.0145, feet: 'plate', hands: 'suit' }), { P, F, H } = A, h = K.head, { hand: g, el } = K.arms[1];
    bulwark(K, P, { t: 0.018, vents: 0, core: [0.18, 0.03] }); limbs(K, A, { t: 0.016, knee: 'trim' });
    for (const s of SIDES) P.panel('trim', band(K.arms[s].el, -0.272, -0.24), { t: 0.024, edge: 0.01, fine: 1 }).panel('trim', band(K.legs[s].kn, -0.12, -0.085), { t: 0.022, edge: 0.01, fine: 1 });
    const N = helm(K, { base: 'plate', w: 1, h: 0.96, jaw: 1.28, chin: 0.008 }), eye = front(h, [[0.012, 0.072], [0.05, 0.086], [0.058, 0.099], [0.016, 0.086]], { round: 0.003, from: 0.01 });
    N.ball(h, [0, 0.112, 0.06], [0.074, 0.02, 0.046], { k: 0.012 }).panel('suit', less(front(h, [[0, 0.1], [0.068, 0.106], [0.062, 0.03], [0.03, 0.0], [0, 0.0]], { from: 0 }), eye, 0.001), { t: -0.003, edge: 0.004 }).panel('eye', eye, { t: 0.003, edge: 0.003 });
    N.panel('trim', front(h, [[0, 0.23], [0.016, 0.225], [0.02, 0.12], [0, 0.105]], { from: -0.02, round: 0.004 }), { t: 0.006, edge: 0.004 });
    const O = new Part({ cell: 0.0085, base: 'trim', blur: 0.02 });
    for (const s of SIDES) O.limb(h, [0.066 * s, 0.135, 0.0], [0.15 * s, 0.17, -0.02], 0.028, 0.024, { k: 0.03 }).limb(h, [0.15 * s, 0.17, -0.02], [0.2 * s, 0.28, -0.05], 0.024, 0.017, { k: 0.03 }).limb(h, [0.2 * s, 0.28, -0.05], [0.17 * s, 0.4, -0.05], 0.017, 0.004, { k: 0.02 });
    O.ball(g, [0, -0.05, 0], [0.1, 0.12, 0.085], { k: 0.02 }).ball(g, [0, -0.145, 0.012], [0.095, 0.05, 0.075], { k: 0.012 }).limb(el, [0, -0.27, 0], [0, -0.14, 0], 0.075, 0.095, { k: 0.02 });
    O.panel('glow', back(g, disc(0, -0.05, 0.03), { both: false, round: 0 }), { t: 0.006, edge: 0.012, fine: 1 }).panel('plate', band(el, -0.24, -0.16, 0, 0.16), { t: 0.008 });
    return [P, F, H, N, O, pauldron(K, { size: 1.66, high: 0.02, out: 0.024, tip: 0.05, cell: 0.0125 }), collar(K, { mat: 'trim', r: 0.13, h: 0.1, lean: 0.04, open: 0.13, thick: 0.022 }), cloak(K, { top: 0.27, hem: 0.5, ragged: 0.18 })];
  },
};

// Behemoth: a walking mountain. Slabs of old bone-coloured armour over black machinery, a skull of a head slung low.
export const BEHEMOTH = {
  id: 'behemoth', dims: { shoulder: 0.3, chest: 1.5, deep: 1.5, waist: 1.35, hips: 1.2, arm: 1.6, fore: 2.0, thigh: 1.5, calf: 1.75, neck: 1.8, hand: 1.6, foot: 1.6, tone: 0.5, headY: 0.02, reach: 1.12, stoop: 0.075 }, eyes: eyes(0.036, 0.075, 0.095),
  mats: () => ({ plate: enamel(0x8f8468, 0.62, 0.05), trim: metal(0x4b423b, 0.5, 1), suit: suit(0x141210), glow: light(0xff6a14, 2.6), eye: light(0xff8a20, 16) }),
  sculpt(K) {
    const A = anatomy(K, { cell: 0.0145, feet: 'plate', hands: 'trim' }), { P, F, H } = A, h = K.head, c = K.chest;
    bulwark(K, P, { t: 0.022, vents: 0, core: [0.15, 0.05] }); limbs(K, A, { t: 0.02, knee: null, upper: 'trim', calf: 'trim' }); gloves(K, H, 'plate', 0.01);
    const N = helm(K, { w: 1.05, h: 0.9, jaw: 1.3 });
    for (const s of SIDES) N.ball(h, [0.034 * s, 0.075, 0.1], [0.027, 0.022, 0.035], { cut: true, k: 0.012 }).limb(h, [0.075 * s, 0.05, 0.0], [0.105 * s, -0.03, 0.1], 0.022, 0.006, { k: 0.02 }).panel('eye', front(h, disc(0.034 * s, 0.075, 0.014), { both: false, round: 0 }), { t: 0.004, edge: 0.008, fine: 1 });
    for (let i = 0; i < 4; i++) N.panel('suit', front(h, [[0.004 + i * 0.012, 0.024], [0.011 + i * 0.012, 0.024], [0.01 + i * 0.012, -0.014 + i * 0.003], [0.005 + i * 0.012, -0.014 + i * 0.003]], { round: 0.002, from: 0.03 }), { t: -0.004, edge: 0.003 });
    const ridge = [0, 1, 2, 3, 4].map((i) => blade('plate', c, [[0, 0.3 - i * 0.1, -0.13], [0, 0.36 - i * 0.105, -0.23], [0, 0.44 - i * 0.11, -0.31 + i * 0.025]], [0.06, 0.04, 0.003], 0.03, [0, 1, 0]));
    const spikes = pair((s) => blade('plate', c, [[0.13 * s, 0.28, -0.13], [0.18 * s, 0.42, -0.2], [0.2 * s, 0.56, -0.31]], [0.05, 0.035, 0.003], 0.03, [0, 0.4, -1]));
    return [P, F, H, N, ...ridge, ...spikes, pauldron(K, { size: 1.8, high: 0.01, out: 0.025, tip: 0.02, cell: 0.013 })];
  },
};

// Axiom Prime: the hive mind's chosen body. Tall, narrow-waisted black chrome with red light in the seams and no face at all.
export const PRIME = {
  id: 'prime', dims: { shoulder: 0.244, chest: 1.16, deep: 1.05, waist: 0.92, hips: 0.98, arm: 1.14, fore: 1.36, thigh: 1.08, calf: 1.24, neck: 1.05, hand: 1.26, headY: 0.115 }, eyes: eyes(0.012, 0.1, 0.108),
  mats: () => ({ plate: new THREE.MeshPhysicalMaterial({ color: 0x1b1c21, metalness: 1, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.9 }), trim: metal(0x641010, 0.25), suit: suit(0x0a0a0c, 0.4), glow: light(0xff1a0a, 2.6), eye: light(0xff2010, 14) }),
  sculpt(K) {
    const A = anatomy(K, { feet: 'plate', hands: 'plate' }), { P, F, H } = A, h = K.head, c = K.chest;
    sweep(K, P, { t: 0.01 }); limbs(K, A, { line: 'glow', upper: 'trim', knee: 'plate' });
    for (const s of SIDES) for (let i = 0; i < 3; i++) P.panel('glow', side(c, s, [[0.03, 0.1 - i * 0.05], [0.075, 0.085 - i * 0.05], [0.075, 0.077 - i * 0.05], [0.03, 0.092 - i * 0.05]], { round: 0.002, from: 0.05 }), { t: 0.012, edge: 0.004 });
    const N = helm(K, { w: 0.9, h: 1.16, d: 0.98, jaw: 0.92, chin: 0.014 }), slit = front(h, [[0, 0.185], [0.0045, 0.17], [0.011, 0.105], [0.0045, 0.02], [0, 0.0]], { round: 0.003, from: 0 });
    N.panel('eye', slit, { t: 0.002, edge: 0.003 }).panel('trim', front(h, [[0.03, 0.15], [0.05, 0.13], [0.056, 0.07], [0.036, 0.02], [0.044, 0.075]], { round: 0.003, from: 0.0 }), { t: 0.004, edge: 0.003 });
    const crown = pair((s) => [[0.05, 0.17, 0.09, 0.42], [0.066, 0.12, 0.125, 0.31], [0.07, 0.07, 0.14, 0.2]].map(([x, y, X, Y]) => blade('plate', h, [[x * s, y, -0.02], [(x + X) / 2 * s, (y + Y) / 2 - 0.02, -0.09], [X * s, Y, -0.17]], [0.028, 0.024, 0.002], 0.008, [0, 0.5, -1])));
    const spines = pair((s) => [[0.0, 0.05, 0.1, 0.33], [0.045, 0.02, 0.19, 0.2], [0.06, -0.03, 0.2, 0.06]].map(([x, y, X, Y]) => blade('plate', K.arms[s].sh, [[x * s, y, -0.02], [(x + X) / 2 * s, (y + Y) / 2, -0.04], [X * s, Y, -0.1]], [0.036, 0.03, 0.002], 0.011, [0, 0.3, -1])));
    return [P, F, H, N, ...crown, ...spines, pauldron(K, { mats: ['plate', 'trim'], size: 1.2, tip: 0.055, line: 'glow' })];
  },
};

// The Sovereign: ruler of the Reach. Void-dark and slender, split by violet light; the crystals grow on it later (reach.js).
export const SOVEREIGN = {
  id: 'sovereign', dims: { shoulder: 0.238, chest: 1.14, waist: 0.94, arm: 1.12, fore: 1.36, thigh: 1.1, calf: 1.22, neck: 1.1, hand: 1.3, headY: 0.105, reach: 1.08, cape: 5 }, eyes: eyes(0.032, 0.09, 0.1),
  mats: () => ({ plate: new THREE.MeshPhysicalMaterial({ color: 0x241a38, metalness: 0.9, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.25, envMapIntensity: 0.9 }), trim: metal(0x4a2690, 0.35, 1), suit: suit(0x0b0910, 0.45), cloth: Object.assign(suit(0x12091f, 0.85), { side: THREE.DoubleSide }), glow: light(0xa050ff, 2.6), eye: light(0xe0b0ff, 10) }),
  sculpt(K) {
    const A = anatomy(K, { feet: 'plate', hands: 'plate' }), { P, F, H } = A, h = K.head;
    sweep(K, P, { t: 0.009 }); limbs(K, A, { line: 'glow', knee: 'trim' });
    const N = helm(K, { w: 0.94, h: 1.08, jaw: 0.95, chin: 0.016 }), eye = front(h, [[0.01, 0.07], [0.046, 0.094], [0.062, 0.122], [0.02, 0.092]], { round: 0.003, from: 0.01 });
    N.panel('suit', less(front(h, [[0, 0.135], [0.04, 0.15], [0.072, 0.14], [0.07, 0.07], [0.03, -0.01], [0, -0.03]], { from: 0, round: 0.012 }), eye, 0.001), { t: -0.004, edge: 0.004 }).panel('eye', eye, { t: 0.003, edge: 0.003 });
    return [P, F, H, N, pauldron(K, { size: 1.2, tip: 0.055 }), collar(K, { mat: 'trim', r: 0.1, h: 0.14, lean: 0.045, open: 0.1, thick: 0.02 }), cloak(K, { top: 0.235, hem: 0.46, ragged: 0.3 })];
  },
};

// Vanta: the rival. Black and crimson, built like a jet: a pointed cowl, wing blades on the back, everything raked.
export const VANTA = {
  id: 'vanta', dims: { shoulder: 0.216, chest: 1.06, waist: 1.02, arm: 1.06, fore: 1.16, thigh: 1.02, calf: 1.12, neck: 1.08 }, eyes: eyes(0.036, 0.09, 0.096),
  mats: () => ({ plate: enamel(0x15161a, 0.26, 0.6), trim: enamel(0xa80f24, 0.28, 0.5), suit: suit(0x0a0a0d, 0.45), glow: light(0xd01030, 2.6), eye: light(0xff2010, 7) }),
  sculpt(K) {
    const A = anatomy(K, { feet: 'trim', hands: 'trim' }), { P, F, H } = A, h = K.head, c = K.chest;
    sweep(K, P, { plate: 'plate', trim: 'trim' }); limbs(K, A, { line: 'glow', upper: 'trim', knee: 'trim', calf: null });
    const N = helm(K, { base: 'plate', w: 0.95, d: 1.04, jaw: 0.94, chin: 0.006 }), eye = front(h, [[0.008, 0.07], [0.05, 0.09], [0.066, 0.115], [0.018, 0.088]], { round: 0.003, from: 0.01 });
    N.limb(h, [0, 0.15, 0.09], [0, 0.24, -0.16], 0.02, 0.004, { wide: 0.5, k: 0.03 }).panel('eye', eye, { t: 0.003, edge: 0.003 }).panel('trim', less(front(h, [[0, 0.06], [0.03, 0.062], [0.075, 0.09], [0.06, 0.03], [0.03, -0.03], [0, -0.04]], { from: 0, round: 0.008 }), eye, 0.003), { t: 0.004, edge: 0.004 });
    const wings = pair((s) => [blade('plate', c, [[0.04 * s, 0.16, -0.1], [0.2 * s, 0.26, -0.2], [0.4 * s, 0.44, -0.36]], [0.075, 0.07, 0.003], 0.012, [0, 1, 0.4]), blade('trim', c, [[0.04 * s, 0.05, -0.1], [0.17 * s, 0.03, -0.2], [0.31 * s, 0.02, -0.38]], [0.055, 0.055, 0.003], 0.01, [0, 1, 0.4]),
      blade('trim', h, [[0.074 * s, 0.09, 0.01], [0.09 * s, 0.15, -0.07], [0.1 * s, 0.27, -0.17]], [0.024, 0.024, 0.002], 0.007, [0, 1, 0.5]), blade('trim', K.arms[s].el, [[0.034 * s, -0.24, -0.01], [0.06 * s, -0.12, -0.05], [0.085 * s, 0.04, -0.12]], [0.026, 0.03, 0.002], 0.007, [0.5 * s, 0, -1])]);
    return [P, F, H, N, ...wings, pauldron(K, { mats: ['trim', null], size: 1.0, tip: 0.05 })];
  },
};

// Sniper: long and spare in matt grey-green, one big lens where a face should be, a rangefinder on the temple.
export const SNIPER = {
  id: 'sniper', dims: { shoulder: 0.206, chest: 1.0, deep: 0.98, waist: 0.94, arm: 0.98, fore: 1.1, thigh: 0.98, calf: 1.05, neck: 1, reach: 1.06, headY: 0.1 }, eyes: eyes(0.004, 0.092, 0.13),
  mats: () => ({ plate: enamel(0x39423b, 0.55, 0.2), trim: metal(0x23282a, 0.42, 1), suit: suit(0x101312), cloth: Object.assign(suit(0x222b24, 0.95), { side: THREE.DoubleSide }), glow: light(0x30ff60, 2.6), eye: light(0x30ff60, 6) }),
  sculpt(K) {
    const A = anatomy(K, { feet: 'trim', hands: 'suit' }), { P, F, H } = A, h = K.head, c = K.chest;
    sweep(K, P, { lineBack: false, glow: 'trim' }); limbs(K, A, { upper: null, calf: null, knee: 'trim' });
    const N = helm(K, { base: 'trim', w: 0.94, jaw: 0.95 });
    N.limb(h, [0, 0.092, 0.05], [0, 0.092, 0.118], 0.042, 0.037, { k: 0.01 }).limb(h, [0, 0.092, 0.11], [0, 0.092, 0.2], 0.028, 0.028, { cut: true, k: 0.004 }).ball(h, [0, 0.092, 0.095], [0.029, 0.029, 0.018], { k: 0.001 }).limb(h, [0.075, 0.13, -0.05], [0.075, 0.13, 0.07], 0.015, 0.013, { k: 0.006 }).limb(h, [0.075, 0.13, -0.06], [0.082, 0.3, -0.1], 0.006, 0.0045, { k: 0.004 });
    N.panel('eye', front(h, disc(0, 0.092, 0.024), { both: false, round: 0, from: 0.08 }), { t: 0.002, edge: 0.004 });
    const O = new Part({ cell: 0.0082, base: 'cloth', blur: 0.04 }); // hood and shawl
    O.ball(h, [0, 0.11, -0.03], [0.11, 0.135, 0.128]).limb(h, [0, 0.03, -0.04], [0, -0.1, -0.05], 0.1, 0.13, { k: 0.06, wide: 1.15 }).limb(c, [-0.12, 0.25, -0.02], [0.12, 0.25, -0.02], 0.095, 0.095, { k: 0.06, front: [0, 0, 1], deep: 1.05 });
    O.ball(h, [0, 0.1, -0.012], [0.092, 0.118, 0.112], { cut: true, k: 0.006 }).limb(h, [0, 0.085, 0.045], [0, 0.08, 0.2], 0.082, 0.11, { cut: true, k: 0.012, deep: 1.2, front: [0, 1, 0] });
    // the rifle lies along the right hand, so a straight arm aims it
    const G = new Part({ cell: 0.0075, base: 'trim', blur: 0.01 }), g = K.arms[1].hand;
    G.limb(g, [-0.0, -0.02, 0.045], [0, -1.05, 0.045], 0.0135, 0.0115, { k: 0.004 }).limb(g, [0, -0.96, 0.045], [0, -1.07, 0.045], 0.021, 0.021, { k: 0.004 }).slab(g, [0, -0.13, 0.05], [0.018, 0.24, 0.032], 0.012, { k: 0.01 }).slab(g, [0, 0.2, 0.03], [0.015, 0.14, 0.036], 0.012, { k: 0.02 });
    G.limb(g, [-0.045, -0.02, 0.055], [-0.045, -0.27, 0.055], 0.019, 0.023, { k: 0.004 }).slab(g, [-0.026, -0.14, 0.052], [0.02, 0.025, 0.008], 0.005, { k: 0.004 }).slab(g, [0.03, -0.18, 0.05], [0.035, 0.035, 0.012], 0.006, { k: 0.006 });
    G.panel('glow', (x, y, z) => { const p = new THREE.Vector3(x, y, z).applyMatrix4(G.into ||= g.matrixWorld.clone().invert()); return Math.max(Math.abs(p.y + 0.42) - 0.05, Math.abs(p.x) - 0.02 , Math.abs(p.z - 0.045) - 0.03); }, { t: 0.003, edge: 0.004 });
    return [P, F, H, N, O, G];
  },
};

// Stalker: hungry and thin, with long arms ending in blades and four small eyes. Made to be glimpsed.
export const STALKER = {
  id: 'stalker', dims: { shoulder: 0.21, chest: 0.98, deep: 1.0, waist: 0.8, hips: 0.92, arm: 0.9, fore: 1.05, thigh: 0.92, calf: 0.98, neck: 0.95, hand: 1.3, reach: 1.16, headY: 0.075, stoop: 0.045 }, eyes: eyes(0.03, 0.08, 0.11),
  mats: () => ({ plate: metal(0x2c2a3c, 0.28), trim: metal(0x6e6a86, 0.26), suit: suit(0x0c0b12, 0.5), glow: light(0x8a40ff, 2.6), eye: light(0x9a50ff, 6) }),
  sculpt(K) {
    const A = anatomy(K, { feet: 'suit', hands: 'trim' }), { P, F, H } = A, h = K.head, c = K.chest;
    sweep(K, P, { t: 0.007 }); limbs(K, A, { t: 0.007, upper: null, knee: 'trim', calf: null });
    for (let i = 0; i < 6; i++) P.limb(c, [0, 0.27 - i * 0.085, -0.085 + (i > 3 ? 0.02 : 0)], [0, 0.3 - i * 0.09, -0.16 + i * 0.006], 0.022, 0.004, { wide: 0.6, k: 0.02 });
    const N = helm(K, { w: 0.86, h: 0.94, d: 1.12, jaw: 0.85, chin: 0.02 });
    for (const s of SIDES) N.panel('eye', front(h, [[0.012 * s, 0.074], [0.046 * s, 0.092], [0.05 * s, 0.1], [0.016 * s, 0.086]], { both: false, round: 0.002, from: 0.01 }), { t: 0.003, edge: 0.003 }).panel('eye', front(h, [[0.026 * s, 0.112], [0.05 * s, 0.122], [0.052 * s, 0.128], [0.028 * s, 0.12]], { both: false, round: 0.002, from: 0.0 }), { t: 0.003, edge: 0.003 });
    N.limb(h, [0, 0.19, 0.02], [0, 0.17, -0.24], 0.03, 0.005, { k: 0.04 });
    const blades = pair((s) => blade('trim', K.arms[s].el, [[0.044 * s, 0.04, -0.03], [0.055 * s, -0.3, -0.03], [0.05 * s, -0.74, 0.05]], [0.012, 0.03, 0.026, 0.001], 0.007, [0, 0.1, 1]));
    return [P, F, H, N, ...blades, pauldron(K, { mats: ['plate', null], size: 0.86, tip: 0.05 })];
  },
};

// Shade: the outline of a warrior with the light gone out of it, except for the eyes and a crack down the chest.
export const SHADE = {
  id: 'shade', dims: { shoulder: 0.222, chest: 1.04, waist: 0.86, arm: 1.0, fore: 1.2, thigh: 0.98, calf: 1.08, neck: 1, hand: 1.36, reach: 1.1, cape: 5 }, eyes: eyes(0.034, 0.088, 0.1),
  mats: () => { const dark = (hex, r) => new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: 0.6, emissive: 0x12052a, emissiveIntensity: 1 }); return { plate: dark(0x120d1e, 0.3), suit: dark(0x07050c, 0.5), cloth: Object.assign(dark(0x0a0712, 0.9), { side: THREE.DoubleSide, metalness: 0 }), glow: light(0xb050ff, 2.6), eye: light(0xb050ff, 7) }; },
  sculpt(K) {
    const A = anatomy(K, { cell: 0.018, feet: 'plate', hands: 'suit' }), { P, F, H } = A, h = K.head, c = K.chest;
    H.cell = 0.0075; F.cell = 0.0125; limbs(K, A, { knee: null, calf: null, upper: null });
    const crack = front(c, [[0.0, 0.27], [0.012, 0.19], [0.05, 0.13], [0.01, 0.12], [-0.012, 0.02], [0.03, -0.05], [-0.012, 0.0], [-0.022, 0.125], [-0.004, 0.18]], { both: false, round: 0.001 });
    P.panel('plate', less(front(c, [[0, 0.262], [0.17, 0.283], [0.195, 0.2], [0.12, 0.03], [0, -0.09]]), crack, 0.003), { t: 0.009 }).panel('glow', crack, { t: 0.003, edge: 0.003 }).panel('plate', back(c, [[0, 0.3], [0.17, 0.28], [0.1, 0.02], [0, -0.05]]), { t: 0.009 });
    const N = helm(K, { base: 'plate', cell: 0.0075, w: 0.95, h: 1.05, jaw: 0.9, chin: 0.02 }), eye = front(h, [[0.01, 0.07], [0.052, 0.095], [0.06, 0.112], [0.018, 0.09]], { round: 0.002, from: 0.01 });
    N.panel('suit', less(front(h, [[0, 0.13], [0.07, 0.135], [0.06, 0.04], [0, -0.02]], { from: 0 }), eye, 0.001), { t: -0.004, edge: 0.004 }).panel('eye', eye, { t: 0.003, edge: 0.003 });
    for (const s of SIDES) N.limb(h, [0.055 * s, 0.16, 0], [0.11 * s, 0.33, -0.03], 0.022, 0.003, { k: 0.02 });
    return [P, F, H, N, pauldron(K, { mats: ['plate', null], size: 1.1, tip: 0.06, cell: 0.012 }), cloak(K, { top: 0.215, hem: 0.36, long: 1.2, ragged: 0.45 })];
  },
};

// The Revenant: the hunter that will not stay down. Lean gunmetal armour over black sinew, a blade of a helm. It is a
// ragdoll, so dummy.js moves the bones itself. shed0 to shed7 are pieces that can be knocked off.
export const REVENANT = {
  id: 'revenant', dims: { shoulder: 0.252, chest: 1.2, deep: 1.08, waist: 0.96, hips: 1, arm: 1.12, fore: 1.2, thigh: 1.04, calf: 1.14, neck: 1.02, hand: 1.24, headY: 0.125 },
  mats() {
    const armor = metal(0xa7afba, 0.3, 1.6), plate = metal(0x5a626d, 0.34, 1.3), edge = metal(0xc3cad4, 0.24, 1.4), M = { armor, plate, edge, suit: suit(0x131519, 0.5), face: visor(0x050608), glow: light(0xff2214, 3.2) };
    for (let i = 0; i < 8; i++) M['shed' + i] = i < 2 ? armor : i < 4 ? edge : i < 6 ? armor : edge;
    return M;
  },
  sculpt(K) {
    const A = anatomy(K, { feet: 'plate', hands: 'suit' }), { P, F, H } = A, h = K.head, c = K.chest;
    sweep(K, P, { plate: 'armor', trim: 'plate', t: 0.011 }); limbs(K, A, { upper: 'plate', fore: 'plate', thigh: 'armor', knee: null, shin: 'armor', calf: 'plate' });
    for (let i = 0; i < 5; i++) P.limb(c, [0, 0.25 - i * 0.08, -0.08 + (i > 3 ? 0.02 : 0)], [0, 0.29 - i * 0.085, -0.15 + i * 0.006], 0.02, 0.005, { wide: 0.6, k: 0.02 });
    const N = helm(K, { base: 'armor', w: 0.92, h: 1.03, d: 1.06, jaw: 0.92, chin: 0.014 });
    N.panel('face', front(h, [[0, 0.112], [0.045, 0.128], [0.08, 0.135], [0.078, 0.07], [0.05, 0.05], [0.03, -0.012], [0, -0.024]], { from: -0.01, round: 0.008 }), { t: -0.005, edge: 0.004 });
    const claws = pair((s) => [0, 1, 2, 3].map((i) => blade('edge', K.arms[s].f3, [[(0.0365 - i * 0.026) * s, -0.02, 0.002], [(0.0365 - i * 0.026) * s, -0.06, -0.006]], [0.008, 0.001], 0.006, [1, 0, 0])));
    const off = pair((s) => { const i = s < 0 ? 0 : 1, { el } = K.arms[s], { kn } = K.legs[s]; return [pauldron(K, { mats: ['shed' + i, null], size: 1.12, tip: 0.055, sides: [s] }),
      blade('shed' + (2 + i), el, [[0.04 * s, -0.25, -0.01], [0.075 * s, -0.12, -0.04], [0.1 * s, 0.07, -0.1]], [0.028, 0.034, 0.002], 0.008, [0.5 * s, 0, -1]),
      blade('shed' + (4 + i), kn, [[0, -0.13, 0.05], [0, 0.0, 0.09], [0, 0.13, 0.1]], [0.03, 0.04, 0.002], 0.016, [1, 0, 0]),
      blade('shed' + (6 + i), h, [[0.07 * s, 0.09, 0.03], [0.084 * s, 0.14, -0.07], [0.078 * s, 0.22, -0.2]], [0.022, 0.03, 0.002], 0.008, [0, 1, 0.5])]; });
    const crest = blade('edge', h, [[0, 0.17, 0.085], [0, 0.246, 0.0], [0, 0.25, -0.2]], [0.012, 0.034, 0.03, 0.002], 0.007, [0, 1, 0.3]);
    return [P, F, H, N, claws, off, crest];
  },
};
