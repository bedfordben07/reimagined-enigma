// The machines that don't walk like people: the hounds, the swarm bots and the builder drone. Sculpted like the
// characters (see sculpt.js), each on a small rig of its own.
import * as THREE from 'three';
import { Part, bake, blade, front, back, side, wrap, band } from './sculpt.js?v=1798107675';
import { rig, suit, metal, enamel, light } from './body.js?v=1798107675';

const SIDES = [-1, 1];
// Bones for a machine: call the returned function to add one at a point in its parent's space.
function bones() {
  const list = [], bone = (parent, x, y, z) => { const b = new THREE.Bone(); b.position.set(x, y, z); b.userData.i = list.length; list.push(b); parent?.add(b); return b; };
  return { list, bone };
}

// Hound: a greyhound built by an arms company. Deep chest, tucked waist, hocks like springs, a wedge of a head with
// one red slit and a steel jaw.
export const HOUND = {
  id: 'hound',
  rig() {
    const { list, bone } = bones(), body = bone(null, 0, 0.85, 0), neck = bone(body, 0, 0.12, 0.44), head = bone(neck, 0, 0.2, 0.2), tail = bone(body, 0, 0.07, -0.55), legs = [];
    tail.rotation.x = -1.9;
    for (const [x, z] of [[-0.13, 0.38], [0.13, 0.38], [-0.13, -0.42], [0.13, -0.42]]) { const hip = bone(body, x, -0.1, z), knee = bone(hip, 0, -0.4, z > 0 ? 0 : -0.07); legs.push({ hip, knee, front: z > 0 }); }
    body.updateMatrixWorld(true);
    return { list, body, neck, head, tail, legs };
  },
  mats: () => ({ plate: enamel(0x2a2d34, 0.3, 0.6), trim: metal(0x8d949e, 0.3), suit: suit(0x0f1013, 0.55), glow: light(0xff2a12, 5) }),
  sculpt(K) {
    const { body: b, neck, head: h, tail, legs } = K, P = new Part({ cell: 0.0175, base: 'suit', blur: 0.03 });
    P.ball(b, [0, -0.02, 0.27], [0.15, 0.2, 0.28]).ball(b, [0, 0.03, -0.06], [0.105, 0.115, 0.3], { k: 0.08 }).ball(b, [0, 0.02, -0.4], [0.13, 0.14, 0.2], { k: 0.07 });
    P.limb(neck, [0, -0.08, -0.08], [0, 0.17, 0.15], 0.1, 0.065, { k: 0.08, deep: 1.15 });
    for (const { hip, knee, front: f } of legs) {
      const s = Math.sign(hip.position.x);
      if (f) P.ball(hip, [-0.01 * s, 0.03, 0], [0.065, 0.15, 0.1], { k: 0.05 }).limb(hip, [0, 0, 0], [0, -0.2, -0.04], 0.062, 0.045, { k: 0.04 }).limb(hip, [0, -0.2, -0.04], [0, -0.4, 0], 0.044, 0.028, { k: 0.03 }).limb(knee, [0, 0, 0], [0, -0.28, 0.015], 0.028, 0.022, { k: 0.02 });
      else P.ball(hip, [0, -0.04, 0.0], [0.072, 0.17, 0.13], { k: 0.05 }).limb(hip, [0, -0.04, 0.02], [0, -0.23, 0.07], 0.075, 0.046, { k: 0.04 }).limb(hip, [0, -0.23, 0.07], [0, -0.4, -0.07], 0.044, 0.026, { k: 0.03 }).limb(knee, [0, 0, 0], [0, -0.28, 0.05], 0.027, 0.022, { k: 0.02 });
      const z = f ? 0.05 : 0.085; P.ball(knee, [0, -0.3, z], [0.042, 0.03, 0.068], { k: 0.025 }).ball(knee, [0.02, -0.312, z + 0.045], [0.02, 0.02, 0.032], { k: 0.01 }).ball(knee, [-0.02, -0.312, z + 0.045], [0.02, 0.02, 0.032], { k: 0.01 });
      const o = { t: 0.01, edge: 0.01 }; P.panel('plate', side(hip, s, f ? [[-0.09, 0.12], [0.07, 0.12], [0.055, -0.14], [-0.02, -0.21], [-0.075, -0.1]] : [[-0.12, 0.1], [0.1, 0.08], [0.12, -0.18], [0.05, -0.26], [-0.06, -0.12]], { from: 0.015, round: 0.03 }), { t: 0.014, edge: 0.012 });
      P.panel('trim', wrap(knee, s, [[-1.2, -0.05], [1.2, -0.05], [1, -0.24], [-1, -0.24]], { r: 0.028, round: 0.012 }), { t: 0.008, edge: 0.007 });
    }
    const keel = side(b, 0, [[0.5, -0.12], [0.1, -0.15], [0.14, -0.3], [0.44, -0.3]], { round: 0.03 });
    // ribs of armour over the back, a keel under the chest, red light between them
    const saddle = side(b, 0, [[0.5, 0.05], [0.42, -0.1], [0.12, -0.12], [0.04, 0.02], [0.06, 0.3], [0.5, 0.3]], { round: 0.04 }), loin = side(b, 0, [[0.0, 0.02], [-0.26, 0.0], [-0.24, 0.3], [0.02, 0.3]], { round: 0.03 }), rump = side(b, 0, [[-0.3, 0.02], [-0.6, 0.02], [-0.6, 0.3], [-0.28, 0.3]], { round: 0.03 });
    P.panel('plate', saddle, { t: 0.016, edge: 0.014 }).panel('plate', loin, { t: 0.012, edge: 0.012 }).panel('plate', rump, { t: 0.014, edge: 0.012 }).panel('trim', (x, y, z) => Math.max(keel(x, y, z), Math.abs(x) - 0.075), { t: 0.01, edge: 0.01 });
    P.panel('glow', side(b, 0, [[0.38, -0.118], [0.16, -0.135], [0.17, -0.147], [0.37, -0.132]], { round: 0.003, from: 0.05 }), { t: 0.003, edge: 0.004 });
    const N = new Part({ cell: 0.0095, base: 'plate', blur: 0.02 }); // the head: cranium, muzzle, and a jaw that hangs slightly open
    N.ball(h, [0, 0.02, 0.02], [0.088, 0.085, 0.12]).limb(h, [0, 0.0, 0.08], [0, -0.03, 0.3], 0.07, 0.036, { k: 0.05, wide: 0.95 }).slab(h, [0, -0.075, 0.24], [0.1, 0.012, 0.16], 0.004, { cut: true, k: 0.008, rot: [0.1, 0, 0] });
    for (const s of SIDES) N.ball(h, [0.055 * s, 0.05, 0.1], [0.02, 0.016, 0.075], { k: 0.012, rot: [0.18, -0.2 * s, 0] });
    N.panel('glow', side(h, 0, [[0.2, 0.012], [0.05, 0.034], [0.05, 0.02], [0.2, -0.002]], { round: 0.003, from: 0.02 }), { t: 0.002, edge: 0.004 });
    const J = new Part({ cell: 0.0075, base: 'trim', blur: 0.02 }); J.limb(h, [0, -0.075, 0.03], [0, -0.115, 0.24], 0.04, 0.02, { wide: 1.25, deep: 0.7 });
    const teeth = SIDES.flatMap((s) => [0, 1, 2, 3].map((i) => blade('trim', h, [[(0.034 - i * 0.004) * s, -0.045 - i * 0.004, 0.14 + i * 0.04], [(0.033 - i * 0.004) * s, -0.085 - i * 0.004, 0.147 + i * 0.04]], [0.009, 0.001], 0.005, [0, 0, 1])));
    const ears = SIDES.map((s) => blade('plate', h, [[0.055 * s, 0.07, -0.01], [0.075 * s, 0.14, -0.07], [0.08 * s, 0.2, -0.17]], [0.032, 0.026, 0.002], 0.01, [0, 0.6, 1]));
    const spine = [0, 1, 2, 3, 4].map((i) => blade('trim', b, [[0, 0.13 - Math.abs(i - 1) * 0.008, 0.32 - i * 0.17], [0, 0.23 - i * 0.008, 0.24 - i * 0.17]], [0.045, 0.002], 0.012, [0, 0, 1]));
    const T = [0, 1, 2, 3].map((i) => blade('trim', tail, [[0, i * 0.13 - 0.02, 0], [0, i * 0.13 + 0.15, 0]], [0.026 - i * 0.004, 0.014 - i * 0.003], 0.014, [0, 0, 1]));
    return [P, N, J, teeth, ears, spine, T];
  },
};

// Swarm bot: a knee-high scavenger. A hunched egg of a body, a lens for a head, hooked arms for climbing walls.
export const SWARMBOT = {
  id: 'swarmbot',
  rig() { const { list, bone } = bones(), body = bone(null, 0, 0, 0); body.updateMatrixWorld(true); return { list, body }; },
  tones: { plate: 0x4b5058, trim: 0xa65a1c, suit: 0x17181b },
  sculpt({ body: b }) {
    const P = new Part({ cell: 0.03, base: 'suit', blur: 0.01 });
    P.ball(b, [0, 0.62, -0.03], [0.2, 0.22, 0.19]).ball(b, [0, 0.93, 0.02], [0.15, 0.13, 0.14], { k: 0.06 }).limb(b, [0, 0.98, 0.08], [0, 0.99, 0.15], 0.085, 0.08, { k: 0.02 });
    for (const s of SIDES) {
      P.ball(b, [0.21 * s, 0.74, 0], 0.085, { k: 0.03 }).limb(b, [0.22 * s, 0.74, 0], [0.33 * s, 0.52, 0.0], 0.05, 0.042, { k: 0.03 }).limb(b, [0.33 * s, 0.52, 0.0], [0.27 * s, 0.36, 0.17], 0.058, 0.05, { k: 0.02 });
      P.limb(b, [0.11 * s, 0.46, 0], [0.17 * s, 0.26, 0.09], 0.075, 0.052, { k: 0.04 }).limb(b, [0.17 * s, 0.26, 0.09], [0.15 * s, 0.07, -0.03], 0.055, 0.045, { k: 0.02 }).ball(b, [0.155 * s, 0.045, 0.03], [0.065, 0.045, 0.12], { k: 0.03 });
    }
    P.panel('plate', front(b, [[0, 0.8], [0.17, 0.76], [0.15, 0.55], [0, 0.45]], { round: 0.04 }), { t: 0.018, edge: 0.02 }).panel('plate', back(b, [[0, 0.82], [0.2, 0.78], [0.17, 0.52], [0, 0.44]], { round: 0.04 }), { t: 0.025, edge: 0.022 }).panel('trim', band(b, 0.93, 1.3, 0.35, 0.3), { t: 0.016, edge: 0.018 });
    const claws = SIDES.flatMap((s) => [-1, 0, 1].map((i) => blade('plate', b, [[(0.27 + i * 0.03) * s, 0.37, 0.16], [(0.265 + i * 0.045) * s, 0.31, 0.25], [(0.255 + i * 0.03) * s, 0.23, 0.24]], [0.018, 0.016, 0.002], 0.012, [1, 0, 0])));
    return [P, claws];
  },
};

// Builder: a drone like a flying tool-chest. A ring of armour round a green lens, four folded arms with cutters.
export const BUILDER = {
  id: 'builder',
  rig: SWARMBOT.rig,
  mats: () => ({ plate: enamel(0xd8a11e, 0.4, 0.2), trim: metal(0x5b626b, 0.35), suit: suit(0x17191c, 0.5), glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 6, 1.4) }) }),
  sculpt({ body: b }) {
    const P = new Part({ cell: 0.02, base: 'suit', blur: 0.01 });
    P.ball(b, [0, 0, 0], [0.34, 0.24, 0.36]).limb(b, [0, 0, 0.26], [0, -0.01, 0.4], 0.17, 0.155, { k: 0.04 }).ball(b, [0, -0.01, 0.42], [0.125, 0.125, 0.05], { cut: true, k: 0.01 }).ball(b, [0, -0.01, 0.37], [0.1, 0.1, 0.06], { k: 0.002 });
    P.panel('glow', front(b, Array.from({ length: 16 }, (_, i) => [Math.cos(i * 0.3927) * 0.075, Math.sin(i * 0.3927) * 0.075 - 0.01]), { both: false, round: 0, from: 0.3 }), { t: 0.004, edge: 0.008 });
    const top = band(b, 0.05, 0.4, 0, 0.6), low = band(b, -0.4, -0.08, 0, 0.6); P.panel('plate', top, { t: 0.025, edge: 0.02 }).panel('plate', low, { t: 0.02, edge: 0.02 }).panel('trim', side(b, 0, [[0.12, 0.02], [-0.16, 0.02], [-0.16, -0.05], [0.12, -0.05]], { from: 0.2, round: 0.02 }), { t: 0.02, edge: 0.012 });
    const A = new Part({ cell: 0.0155, base: 'trim', blur: 0.01 }), tips = [];
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2, x = Math.sin(a), z = Math.cos(a), at = (r, y) => [x * r, y, z * r];
      A.limb(b, at(0.24, 0.05), at(0.52, 0.17), 0.05, 0.04, { k: 0.01 }).limb(b, at(0.52, 0.17), at(0.66, -0.12), 0.048, 0.034, { k: 0.015 }).ball(b, at(0.52, 0.17), 0.062, { k: 0.02 });
      for (const s of SIDES) tips.push(blade('trim', b, [[x * 0.66 + z * 0.02 * s, -0.12, z * 0.66 - x * 0.02 * s], [x * 0.7 + z * 0.06 * s, -0.22, z * 0.7 - x * 0.06 * s], [x * 0.66 + z * 0.012 * s, -0.33, z * 0.66 - x * 0.012 * s]], [0.024, 0.022, 0.002], 0.012, [x, 0, z]));
    }
    const fins = SIDES.map((s) => blade('plate', b, [[0.13 * s, 0.17, -0.12], [0.17 * s, 0.32, -0.26], [0.18 * s, 0.4, -0.42]], [0.08, 0.06, 0.004], 0.018, [0, 0.4, 1]));
    return [P, A, tips, fins];
  },
};

// A machine with no moving parts, as one geometry with its colours painted on.
export function solid(design) {
  const parts = Object.entries(bake(design.sculpt(rig(design)))), out = new THREE.BufferGeometry(), A = { position: [], normal: [], color: [] }, idx = []; let base = 0;
  for (const [mat, g] of parts) {
    const c = new THREE.Color(design.tones[mat]), col = g.attributes.color.array;
    for (const v of g.attributes.position.array) A.position.push(v); for (const v of g.attributes.normal.array) A.normal.push(v);
    for (let i = 0; i < col.length; i += 3) A.color.push(c.r * col[i] / 255, c.g * col[i] / 255, c.b * col[i] / 255);
    for (const v of g.index.array) idx.push(v + base); base += col.length / 3;
  }
  for (const k in A) out.setAttribute(k, new THREE.Float32BufferAttribute(A[k], 3));
  return out.setIndex(idx);
}
