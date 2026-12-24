// The body every hero and humanoid villain is sculpted on: a skeleton with human proportions (eight heads tall,
// legs just over half the height), and the muscle groups that lie over it. Designs change the numbers and add
// their own heads, armour and shapes (see designs.js).
import * as THREE from 'three';
import { Part, baking } from './sculpt.js?v=1798107675';

export const HIP_Y = 1.15; // the body's pivot when standing straight; the feet are 1.15 m below
const FULL = { shoulder: 0.222, chest: 1.1, deep: 1.08, waist: 1.08, hips: 1, arm: 1.14, fore: 1.18, thigh: 1.06, calf: 1.12, neck: 1.18, hand: 1.14, foot: 1, tone: 1, headY: 0.09, reach: 1, stoop: 0 };

// Bones standing in the rest pose, arms a little away from the sides. cape: how many hinges hang from the shoulders.
export function skeleton(dims = {}) {
  const D = { ...FULL, ...dims }, list = [], K = { D, list, arms: {}, legs: {}, cape: [] };
  const bone = (parent, x, y, z) => { const b = new THREE.Bone(); b.position.set(x, y, z); b.userData.i = list.length; list.push(b); parent?.add(b); return b; };
  K.body = bone(null, 0, HIP_Y, 0); K.spine = bone(K.body, 0, 0.1, 0); K.chest = bone(K.spine, 0, 0.18, 0);
  K.neck = bone(K.chest, 0, 0.315, -0.012 + D.stoop); K.head = bone(K.neck, 0, D.headY, 0.012);
  for (const b of [K.body, K.spine, K.chest]) b.userData.torso = true;
  for (const s of [-1, 1]) {
    const sh = bone(K.chest, D.shoulder * s, 0.265, -0.008), el = bone(sh, 0, -0.33 * D.reach, 0), hand = bone(el, 0, -0.285 * D.reach, 0);
    const f1 = bone(hand, 0, -0.088 * D.hand, 0), f2 = bone(f1, 0, -0.036 * D.hand, 0), f3 = bone(f2, 0, -0.026 * D.hand, 0);
    const t1 = bone(hand, 0.03 * s * D.hand, -0.03 * D.hand, 0.008 * D.hand), t2 = bone(t1, 0, -0.042 * D.hand, 0);
    sh.rotation.z = 0.32 * s; hand.rotation.y = -1.15 * s; t1.rotation.set(-0.35, 0, 0.75 * s);
    K.arms[s] = { sh, el, hand, fingers: f1, f2, f3, t1, t2 };
  }
  for (const s of [-1, 1]) {
    const hip = bone(K.body, 0.095 * s * D.hips, -0.07, 0), kn = bone(hip, 0, -0.5, 0), an = bone(kn, 0, -0.47, 0);
    hip.rotation.z = 0.08 * s; an.rotation.z = -0.08 * s; K.legs[s] = { hip, kn, an };
  }
  for (let i = 0; i < (D.cape || 0); i++) K.cape.push(bone(i ? K.cape[i - 1] : K.chest, 0, i ? -0.24 : 0.26, i ? 0 : -0.105 * D.deep));
  K.body.updateMatrixWorld(true);
  return K;
}

// The muscles. Returns the parts so a design can go on adding masses and panels to them.
export function anatomy(K, { cell = 0.0135, base = 'suit', feet = 'suit', hands = 'suit' } = {}) {
  const { D, body, spine, chest, neck } = K, t = D.tone, P = new Part({ cell, base, blur: 0.022 });
  P.ball(chest, [0, 0.1, -0.004], [0.142 * D.chest, 0.2, 0.104 * D.deep]).ball(chest, [0, 0.205, -0.01], [0.168 * D.chest, 0.1, 0.088 * D.deep], { k: 0.05 });
  P.ball(spine, [0, 0.055, 0], [0.108 * D.waist, 0.17, 0.082 * D.waist], { k: 0.05 }).ball(body, [0, -0.02, 0], [0.138 * D.hips, 0.1, 0.1], { k: 0.05 });
  P.limb(neck, [0, -0.05, -0.012 - D.stoop * 0.5], [0, 0.1, 0.004], 0.056 * D.neck, 0.05 * D.neck, { k: 0.04 });
  for (const s of [-1, 1]) {
    P.ball(chest, [0.078 * s * D.chest, 0.178, 0.046 * D.deep], [0.09 * D.chest, 0.066, 0.043 * D.deep * (0.3 + 0.5 * t)], { rot: [-0.12, 0.3 * s, 0.14 * s], k: 0.026 });
    P.ball(chest, [0.112 * s * D.chest, 0.07, -0.03 * D.deep], [0.05 * D.chest, 0.16, 0.07 * D.deep], { rot: [0, 0, -0.16 * s], k: 0.03 });
    P.ball(chest, [0.075 * s * D.chest, 0.2, -0.07 * D.deep], [0.075 * D.chest, 0.09, 0.04 * D.deep], { k: 0.025 });
    P.limb(chest, [0.012 * s, 0.34, -0.022 + D.stoop * 0.5], [D.shoulder * 0.82 * s, 0.285, -0.014], 0.044 * D.neck, 0.036 * D.arm, { k: 0.04 });
    for (let i = 0; i < 3; i++) P.ball(spine, [0.032 * s * D.waist, 0.17 - i * 0.062, 0.07 * D.waist - Math.abs(i - 1) * 0.002], [0.036 * D.waist, 0.033, 0.016 * t], { k: 0.016 });
    P.ball(spine, [0.085 * s * D.waist, 0.04, 0.012], [0.036 * D.waist, 0.11, 0.055], { k: 0.02 }).ball(body, [0.064 * s * D.hips, -0.075, -0.045], [0.074 * D.hips, 0.085, 0.068], { k: 0.025 });
    const { sh, el } = K.arms[s], { hip, kn } = K.legs[s], a = D.arm, f = D.fore, h = D.thigh, c = D.calf, L = D.reach;
    P.ball(sh, [0.006 * s, -0.036, 0], [0.058 * a, 0.1, 0.064 * a], { k: 0.045 }).limb(sh, [0, -0.02, 0], [0, -0.33 * L, 0], 0.048 * a, 0.037 * a, { k: 0.02 });
    P.ball(sh, [0, -0.17 * L, 0.017 * a], [0.038 * a, 0.1 * L, 0.035 * a], { k: 0.035 }).ball(sh, [0.008 * s, -0.16 * L, -0.02 * a], [0.04 * a, 0.12 * L, 0.035 * a], { k: 0.03 });
    P.limb(el, [0, 0, 0], [0, -0.285 * L, 0], 0.038 * f, 0.027 * f, { k: 0.02 }).ball(el, [0.009 * s, -0.08 * L, 0.006], [0.046 * f, 0.1 * L, 0.042 * f], { k: 0.02 });
    P.limb(hip, [0, 0, 0], [0, -0.5, 0], 0.078 * h, 0.05 * h, { k: 0.03 }).ball(hip, [0.012 * s, -0.19, 0.022], [0.07 * h, 0.2, 0.062 * h], { k: 0.03 }).ball(hip, [0, -0.2, -0.03], [0.058 * h, 0.18, 0.052 * h], { k: 0.025 });
    P.ball(hip, [-0.02 * s, -0.4, 0.028], [0.034 * h, 0.06, 0.032 * h], { k: 0.02 }).ball(kn, [0, 0.005, 0.02], [0.04 * h, 0.05, 0.036 * h], { k: 0.02 });
    P.limb(kn, [0, 0, 0], [0, -0.45, 0], 0.046 * c, 0.032 * c, { k: 0.02 }).ball(kn, [0.006 * s, -0.13, -0.026], [0.047 * c, 0.125, 0.046 * c], { k: 0.025 });
  }
  // torso armour stops short of the arms: outside a sleeve round each one, from the armpit down
  const S = [-1, 1].map((s) => { const { sh, hand } = K.arms[s], a = new THREE.Vector3(0, -0.1, 0).applyMatrix4(sh.matrixWorld), d = new THREE.Vector3().setFromMatrixPosition(hand.matrixWorld).sub(a); return [a, d, d.lengthSq()]; }), r = 0.062 * Math.max(D.arm, D.fore * 0.9);
  P.guard = (x, y, z) => { let g = -1; for (const [a, d, l] of S) { const X = x - a.x, Y = y - a.y, Z = z - a.z, t = Math.max(0, (X * d.x + Y * d.y + Z * d.z) / l); g = Math.max(g, r - Math.hypot(X - d.x * t, Y - d.y * t, Z - d.z * t)); } return g; };
  const F = new Part({ cell: 0.0085, base: feet, blur: 0.014 }), H = new Part({ cell: 0.0044, base: hands, blur: 0.004 });
  for (const s of [-1, 1]) { foot(F, K.legs[s], s, D.foot); hand(H, K.arms[s], s, D.hand); }
  return { P, F, H };
}
function foot(F, { an, kn }, s, k) {
  F.limb(kn, [0, -0.27, -0.006], [0, -0.47, 0], 0.056 * k, 0.042 * k, { k: 0.02 }).slab(kn, [0, -0.2, 0], [0.12, 0.125, 0.12], 0.004, { cut: true, k: 0.01 });
  F.limb(an, [0, -0.012, -0.012], [0, -0.068, -0.026], 0.041 * k, 0.041 * k, { k: 0.03 }).limb(an, [0, -0.02, 0.012], [0.004 * s, -0.082, 0.115], 0.041 * k, 0.034 * k, { k: 0.04 });
  F.ball(an, [0.004 * s, -0.092, 0.12], [0.046 * k, 0.034, 0.09], { k: 0.04 }).slab(an, [0, -0.095, 0.035], [0.038 * k, 0.014, 0.1], 0.012, { k: 0.03 }).slab(an, [0, -0.149, 0.05], [0.12, 0.04, 0.25], 0.002, { cut: true, k: 0.006 });
}
function hand(H, A, s, k) {
  const w = [0.032, 0.011, -0.01, -0.0305], len = [0.92, 1.04, 0.98, 0.8], O = { k: 0.004 }, u = k;
  H.limb(A.el, [0, -0.25, 0], [0, -0.285, 0], 0.026 * u, 0.024 * u, { k: 0.012 }).slab(A.hand, [0, -0.045 * u, 0], [0.041 * u, 0.047 * u, 0.0165 * u], 0.014 * u, { rot: [0, 0, 0], k: 0.02 }).ball(A.hand, [0.024 * s * u, -0.035 * u, 0.012 * u], [0.018 * u, 0.028 * u, 0.014 * u], { k: 0.012 });
  for (let i = 0; i < 4; i++) {
    const x = w[i] * s * u, l = len[i];
    H.ball(A.hand, [x, -0.084 * u, -0.004 * u], 0.0118 * u, { k: 0.008 });
    H.limb(A.fingers, [x, 0, 0], [x * 1.02, -0.034 * u, 0], 0.0098 * u, 0.0092 * u, O).limb(A.f2, [x * 1.02, 0, 0], [x * 1.02, -0.025 * u, 0], 0.0092 * u, 0.0085 * u, O).limb(A.f3, [x * 1.02, 0, 0], [x * 1.02, (-0.026 * l + 0.004) * u, 0.001 * u], 0.0085 * u, 0.007 * u, O);
  }
  H.limb(A.t1, [0, 0, 0], [0, -0.04 * u, 0], 0.0128 * u, 0.0108 * u, { k: 0.012 }).limb(A.t2, [0, 0, 0], [0, -0.027 * u, 0], 0.0106 * u, 0.0082 * u, O);
}

// Geometry is sculpted once for each design and shared by everyone who wears it.
const cast = new Map();
export const rig = (design) => (design.rig ? design.rig() : skeleton(design.dims));
export function figure(design) { while (!sculpting(design)); return cast.get(design.id); }
// Work on a design for up to ms milliseconds; true once it is finished. Lets the game sculpt villains between
// frames before they are needed.
const bench = new Map();
export function sculpting(design, ms = Infinity) {
  if (cast.has(design.id)) return true;
  const t = performance.now(); let g = bench.get(design.id), r;
  if (!g) bench.set(design.id, g = baking(design.sculpt(rig(design))));
  do r = g.next(); while (!r.done && performance.now() - t < ms);
  if (r.done) { cast.set(design.id, r.value); bench.delete(design.id); }
  return r.done;
}
export const castInfo = () => [...cast].map(([k, g]) => [k, Object.values(g).reduce((a, x) => a + x.index.count / 3, 0)]);

// Dress a skeleton: one skinned mesh for each material the design uses.
export function skinned(geos, mats, bones, root) {
  root.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bones), out = {};
  for (const [name, geo] of Object.entries(geos)) {
    const mat = mats[name]; if (!mat) throw new Error('no material called ' + name);
    const m = new THREE.SkinnedMesh(geo, mat), lit = mat.emissiveIntensity > 1 && mat.emissive?.getHex();
    if (!mat.isMeshBasicMaterial && !lit) mat.vertexColors = true;
    m.frustumCulled = false; m.castShadow = m.receiveShadow = !lit; if (lit) m.userData.noOutline = true;
    root.add(m); m.bind(skel, m.matrixWorld); out[name] = m;
  }
  return out;
}

// ---------------------------------------------------------------- finishes
export const suit = (hex, rough = 0.62) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.15 });
export const metal = (hex, rough = 0.3, env = 1.4) => new THREE.MeshPhysicalMaterial({ color: hex, metalness: 0.92, roughness: rough, envMapIntensity: env, clearcoat: 0.3, clearcoatRoughness: 0.3 });
export const enamel = (hex, rough = 0.36, metalness = 0.25) => new THREE.MeshPhysicalMaterial({ color: hex, metalness, roughness: rough, clearcoat: 0.8, clearcoatRoughness: 0.16, envMapIntensity: 1.1 });
export const visor = (hex = 0x060709) => new THREE.MeshPhysicalMaterial({ color: hex, metalness: 0.3, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.9 });
export const light = (hex, power) => new THREE.MeshStandardMaterial({ color: new THREE.Color(hex).multiplyScalar(0.12), emissive: hex, emissiveIntensity: power, roughness: 0.3 });
