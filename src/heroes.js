// Extra playable heroes. Each shares the rig (springs, poses, hand jets) and wears its own design from designs.js,
// plus its own kit: movement stats and a set of powers.
//   Rend  — a stocky brawler (an original design) with a ruby visor and three claws in each gauntlet. Cannot fly:
//           flips, wall runs, rolls and dashes instead (acro.js). Punches
//           are slashes, a healing factor closes wounds even in a fight, and the visor lets go one wide beam.
//   Titan — a huge bruiser that cannot fly: enormous jumps and punches, takes less damage, tears up
//           boulders to throw, ground-pounds from the sky and goes into a rage.
//   Regent — an armoured sorcerer-monarch (an original design): riveted iron mask, hooded green cloak,
//           heavy armour. Hex bolts that seek out enemies, a mystic ward that throws bullets back, and
//           Dominion: a pulse that seizes every machine nearby (tanks and gunships fight for you).
//   Zenith — a mirror-chrome star-rider (an original design) who flies standing on a crescent hover
//           skiff in a surfer's stance. Cosmic blast (a channelled beam from both hands), comet run (a
//           surge on the board that ploughs through anything) and cosmic wave (a curling wall of energy
//           that rolls down the street).
//   Magnitude — a size-shifter: grows into a giant or shrinks to the size of a mouse (see size.js).
//   Claude — twelve floating rays that fight, shield and rebuild (see claude.js).
// Sentinel (all the original powers) and Spectre are unchanged.
import * as THREE from 'three';
import { Robot } from './robot.js?v=1798107675';
import { springTo } from './motion.js?v=1798107675';
import { REND, TITAN, REGENT, ZENITH, MAGNITUDE } from './designs.js?v=1798107675';

const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();

const col = (r, g, b) => new THREE.Color(r, g, b);
export const SENTINEL_KIT = {
  id: 'sentinel', canFly: true, fly: 26, boost: 125, mach: 4, walk: 8, sprint: 17, jump: 13, punch: 1, charge: 1, armor: 1, allowed: null,
  hud: [['Z', 'HOLE'], ['N', 'CLAP'], ['B', 'LIFT'], ['M', 'METEOR'], ['P', 'GRAVITY'], ['U', 'DECOY'], ['1', 'MISSILES'], ['2', 'QUAKE']],
};

// The claws: long, thin sabres that slide out of the backs of the hands. One geometry, cut to a point.
let clawGeo = null;
function claw() {
  if (clawGeo) return clawGeo;
  const L = 0.45, o = new THREE.Shape(); // x runs from the back edge to the cutting edge, y along the blade
  o.moveTo(-0.009, 0.03); o.lineTo(-0.0105, -L * 0.4); o.quadraticCurveTo(-0.008, -L * 0.8, 0.012, -L); o.quadraticCurveTo(0.011, -L * 0.6, 0.0095, -L * 0.3); o.lineTo(0.009, 0.03); o.closePath();
  clawGeo = new THREE.ExtrudeGeometry(o, { depth: 0.0016, bevelEnabled: true, bevelThickness: 0.0022, bevelSize: 0.0035, bevelSegments: 1, curveSegments: 8 });
  clawGeo.translate(0, 0, -0.0008); clawGeo.rotateY(-Math.PI / 2); return clawGeo;
}

export class Rend extends Robot {
  constructor() {
    super(REND, { name: 'Rend', eyeIntensity: 4.2, eyeColor: new THREE.Color(0xff1c14), laserCore: col(12, 3, 2.2), laserGlow: col(5, 0.3, 0.15) });
    this.blurb = 'acrobat brawler · no flight · claws, wall runs, visor blast, healing factor';
    this.beamWide = 2.6; // one broad beam from the visor instead of two thin ones
    this.clawMat = new THREE.MeshPhysicalMaterial({ color: 0xb4bcc6, metalness: 1, roughness: 0.24, envMapIntensity: 1.1 });
    this.claws = []; this.clawK = 0; this.clawT = 0; this.beamK = 0; this.cutT = 9; this.cutSide = -1; this.lastPunch = 0;
    const u = this.K.D.hand;
    for (const side of [-1, 1]) for (const i of [-1, 0, 1]) {
      const m = new THREE.Mesh(claw(), this.clawMat); m.position.set(i * 0.0205 * u, -0.08 * u, -0.021 * u); m.rotation.z = i * 0.05; m.castShadow = true; m.visible = false;
      this.arms[side].hand.add(m); this.claws.push(m);
    }
    this.kit = {
      id: 'rend', canFly: false, acro: true, fly: 0, boost: 0, walk: 9.5, sprint: 24, jump: 17, punch: 1.15, charge: 1.6, armor: 0.75, regen: 9,
      allowed: new Set(['KeyX', 'KeyN', 'KeyB']),
      hud: [['1', 'VISOR BLAST'], ['2', 'FRENZY'], ['3', 'HEAL SURGE'], ['Space', 'FLIP'], ['C', 'DODGE'], ['+', 'REGENERATION'], ['N', 'CLAP'], ['B', 'LIFT'], ['X', 'STOP TIME']],
    };
  }
  // claws out, low and wide when there's a fight on; punches are slashes from alternate hands; a hand goes to
  // the visor to steady the beam
  posePatch(P, s, t) {
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), step = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
    const dt = s.dt || 0.016, blend = (A, B, k) => { for (const q of ['sx', 'sy', 'sz', 'el', 'curl']) A[q] = mix(A[q], B[q], k); };
    if (s.punchT > this.lastPunch + 0.05) {
      this.cutSide = -this.cutSide; this.cutT = 0; this.cuts = (this.cuts || 0) + 1;
      if (!this.spin && !this.wall && !s.flying && (!s.grounded || this.cuts % 3 === 0)) this.spin = { axis: 'y', ang: -this.cutSide * Math.PI * 2, twist: 0, t: 0, dur: 0.36, style: 'slash' }; // in the air, and on every third cut: a spinning slash
    }
    this.lastPunch = s.punchT; this.cutT += dt;
    const beam = s.laser || this.beamK > 0.05, fight = s.punchT > 0 || s.charge > 0 || this.frenzied;
    this.clawT = fight || this.wall ? 2.6 : Math.max(0, this.clawT - dt);
    this.guard = mix(this.guard || 0, this.clawT > 0 ? 1 : 0, 1 - Math.exp(-9 * dt));
    const still = s.grounded && !s.flying ? 1 - clamp((s.hSpeed || 0) / 5, 0, 1) : 0, g = this.guard * still;
    let quick = null;
    P.spineX += 0.05; P.headX -= 0.04;
    if (!fight && !s.holding && !(s.throwWind > 0) && !(s.throwT > 0) && !s.tk && !(s.clapT > 0)) {
      const br = Math.sin(t * 2.1) * 0.03;
      if (g > 0.01) {
        blend(P.L, { sx: -0.55 + br, sy: -0.35, sz: -0.62, el: -0.95, curl: 1 }, g); blend(P.R, { sx: -0.35 - br, sy: 0.35, sz: 0.66, el: -1.05, curl: 1 }, g);
        P.bodyY -= 0.13 * g; P.spineX += 0.24 * g; P.headX -= 0.24 * g; P.bodyYaw += 0.22 * g; P.fl = [mix(P.fl[0], -0.27, g), mix(P.fl[1], 0.26, g), 0]; P.fr = [mix(P.fr[0], 0.27, g), mix(P.fr[1], -0.24, g), 0];
      }
      if (this.clawT > 0) P.L.curl = P.R.curl = 1;
    }
    // the slash: up and out, then down across the body with the shoulder, hip and back foot behind it
    if (s.punchT > 0 && this.cutT < 0.5) {
      const S = this.cutSide, u = this.cutT / 0.3, q = step(u / 0.55), out = 1 - step((u - 0.75) / 0.6), mid = -Math.PI / 2 - s.aimPitch - P.bodyX - this.att.p.x;
      const A = S > 0 ? P.R : P.L, B = S > 0 ? P.L : P.R;
      if (S < 0) { // the stance in robot.js leads with the right: mirror it
        const m = (f) => [-f[0], f[1], f[2] || 0]; [P.fl, P.fr] = [m(P.fr), m(P.fl)]; [P.lHip, P.rHip, P.lKn, P.rKn] = [P.rHip, P.lHip, P.rKn, P.lKn]; P.bodyYaw = -P.bodyYaw;
      }
      Object.assign(A, { sx: mix(-0.3, mid - 0.75 + 1.25 * q, out), sy: S * mix(0.1, 0.95 - 1.55 * q, out), sz: S * mix(0.4, 0.3 - 0.2 * q, out), el: mix(-0.9, -0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, q)), out), curl: 1 });
      Object.assign(B, { sx: mix(-0.4, 0.55, out), sy: 0, sz: -S * 0.5, el: -1.3, curl: 1 });
      P.chestY = S * mix(0, 0.5 - 1.15 * q, out); P.spineZ = S * -0.12 * out; P.spineX += 0.12 * q * out;
      quick = 1.7;
    }
    if (beam && !(s.punchT > 0)) {
      const k = Math.max(this.beamK, s.laser ? 1 : 0);
      blend(P.R, { sx: -1.95 - this.att.p.x * 0.4, sy: -0.5, sz: 0.62, el: -2.25, curl: 0.35 }, k); blend(P.L, { sx: 0.45, sy: 0, sz: -0.45, el: -0.75, curl: 1 }, k);
      P.headX = mix(P.headX, clamp(-(s.aimPitch || 0) - P.bodyX - this.att.p.x, -1.2, 0.9), k); P.chestY = mix(P.chestY, 0.12, k);
      if (still) { P.bodyY -= 0.07 * this.beamK; P.spineX += 0.1 * this.beamK; P.fl = [-0.22, mix(P.fl[1], 0.3, this.beamK), 0]; P.fr = [0.23, mix(P.fr[1], -0.32, this.beamK), 0]; }
    }
    return this._acroPose(P, s, clamp, mix, blend) || (quick ? [quick] : null);
  }
  // how the body holds itself on a wall and in a flip
  _acroPose(P, s, clamp, mix, blend) {
    const W = this.wall, F = this.spin, busy = s.punchT > 0;
    if (W && !s.flying) {
      const c = Math.cos(W.ph * Math.PI * 2), n = Math.sin(W.ph * Math.PI * 2);
      if (W.kind === 'run') { // feet on the wall, body out from it, the near hand dragging its claws
        const near = W.side > 0 ? P.R : P.L, far = W.side > 0 ? P.L : P.R;
        P.lHip = 0.25 + 0.95 * c; P.rHip = 0.25 - 0.95 * c; P.lKn = 0.75 - 0.65 * n; P.rKn = 0.75 + 0.65 * n; P.lAn = P.rAn = 0.2;
        P.spineX = 0.22; P.chestY = 0.2 * c; P.headX = -0.2; P.headZ = -W.side * 0.3; P.bodyY = 1.08;
        if (!busy) { Object.assign(near, { sx: 0.35, sy: 0, sz: W.side * 1.15, el: -0.35, curl: 1 }); Object.assign(far, { sx: -0.35 + 0.7 * c * W.side, sy: 0, sz: -W.side * 0.55, el: -1.3, curl: 1 }); }
      } else { // climbing: hand over hand, knees out to the sides
        const k = W.kind === 'up' ? 1 : 0, a = k ? c : 0.55;
        P.lHip = 0.75 - 0.6 * a; P.rHip = 0.75 + 0.6 * a; P.lKn = 1.25 - 0.6 * a; P.rKn = 1.25 + 0.6 * a; P.lHipZ = 0.4; P.rHipZ = -0.4; P.lAn = P.rAn = 0.35;
        P.spineX = 0.02; P.chestX = -0.12; P.chestY = 0.22 * a; P.spineZ = 0.1 * a; P.headX = -0.4; P.bodyY = 1.1;
        if (!busy) { Object.assign(P.L, { sx: -2.25 - 0.5 * a, sy: 0, sz: -0.28, el: -0.75 + 0.5 * a, curl: 1 }); Object.assign(P.R, { sx: -2.25 + 0.5 * a, sy: 0, sz: 0.28, el: -0.75 - 0.5 * a, curl: 1 }); }
      }
      return [1.6];
    }
    if (!F || F.style === 'slash') return null;
    const e = Math.pow(Math.sin(Math.PI * clamp(F.t, 0.001, 0.999)), 0.6), set = (o) => { for (const k in o) P[k] = mix(P[k], o[k], e); };
    const arms = (l, r) => { if (!busy) { blend(P.L, l, e); blend(P.R, r, e); } };
    if (F.style === 'tuck' || F.style === 'roll') {
      set({ lHip: 2.0, rHip: 1.85, lKn: 2.25, rKn: 2.1, lAn: 0.5, rAn: 0.5, spineX: 0.55, chestX: 0.35, headX: 0.5, bodyX: 0 });
      arms({ sx: -1.0, sy: 0, sz: -0.2, el: -1.5, curl: 0.9 }, { sx: -1.0, sy: 0, sz: 0.2, el: -1.5, curl: 0.9 });
      if (F.style === 'roll') { P.fk = 1; P.bodyY = mix(P.bodyY, 0.5, e); P.bodyX = 0; }
    } else if (F.style === 'layout') { // long and arched, arms in for the twist or overhead for the handspring
      const back = F.ang < 0;
      set({ lHip: -0.25, rHip: 0.2, lKn: 0.2, rKn: 0.35, lAn: 0.8, rAn: 0.8, spineX: -0.22, chestX: -0.2, headX: back ? -0.5 : 0.1 });
      if (back) arms({ sx: -3.0, sy: 0, sz: -0.2, el: -0.1, curl: 0.2 }, { sx: -3.0, sy: 0, sz: 0.2, el: -0.1, curl: 0.2 }); else arms({ sx: -0.7, sy: 0.5, sz: -0.15, el: -1.7, curl: 1 }, { sx: -0.7, sy: -0.5, sz: 0.15, el: -1.7, curl: 1 });
    } else if (F.style === 'cart') { // a cartwheel: legs wide, arms reaching past the head
      set({ lHip: 0.1, rHip: 0.1, lHipZ: 0.85, rHipZ: -0.85, lKn: 0.12, rKn: 0.12, lAn: 0.7, rAn: 0.7, spineX: 0, headX: -0.2 });
      arms({ sx: -0.15, sy: 0, sz: -2.7, el: -0.08, curl: 0.2 }, { sx: -0.15, sy: 0, sz: 2.7, el: -0.08, curl: 0.2 });
    } else { // the air dash: flat out, claws first
      set({ lHip: -0.2, rHip: -0.05, lKn: 0.25, rKn: 0.5, lAn: 0.8, rAn: 0.8, spineX: 0.1, headX: -0.9, bodyX: 1.15 });
      arms({ sx: -2.7, sy: 0, sz: -0.12, el: -0.1, curl: 1 }, { sx: -2.7, sy: 0, sz: 0.12, el: -0.1, curl: 1 });
    }
    return [1.9];
  }
  animate(s) {
    // on a wall the whole body tips: back a little to climb, or well out from it to run along
    const W = s.flying ? null : this.wall; this.lean = W ? (W.kind === 'run' ? [0.12, W.side * 0.62] : [-0.08, 0]) : null;
    super.animate(s);
    const dt = s.dt || 0.016, out = this.clawT > 0 ? 1 : 0;
    this.clawK += (out - this.clawK) * Math.min(1, dt * (out ? 26 : 9));
    const k = this.clawK;
    for (const m of this.claws) { m.visible = k > 0.03; m.scale.y = Math.max(0.03, k); }
  }
}

export class Titan extends Robot {
  constructor() {
    super(TITAN, { name: 'Titan', eyeIntensity: 6, eyeColor: new THREE.Color(0x7dff5a), laserCore: col(5, 12, 4), laserGlow: col(0.6, 4, 0.3) });
    this.blurb = 'bruiser · no flight · boulders, ground pound';
    this.kit = {
      id: 'titan', canFly: false, fly: 0, boost: 0, walk: 7, sprint: 16, jump: 24, punch: 1.7, charge: 0.8, armor: 0.5,
      allowed: new Set(['KeyX', 'KeyN', 'KeyM', 'KeyB', 'KeyP']),
      hud: [['1', 'BOULDER'], ['2', 'GROUND POUND'], ['3', 'RAGE'], ['N', 'CLAP'], ['M', 'METEOR'], ['B', 'LIFT'], ['P', 'GRAVITY'], ['X', 'STOP TIME']],
    };
  }
}

export class Regent extends Robot {
  constructor() {
    super(REGENT, { name: 'Regent', eyeIntensity: 8, eyeColor: new THREE.Color(0x8dffa8), laserCore: col(5, 12, 6), laserGlow: col(0.5, 4.5, 1.2) });
    this.blurb = 'sorcerer-monarch · hex bolts, ward, dominion';
    this.kit = {
      id: 'regent', canFly: true, fly: 24, boost: 115, mach: 3, walk: 7.5, sprint: 15, jump: 12, punch: 1.35, charge: 1, armor: 0.6,
      allowed: new Set(['KeyX', 'KeyN', 'KeyB', 'KeyM']),
      hud: [['1', 'HEX BOLTS'], ['2', 'WARD'], ['3', 'DOMINION'], ['L', 'PORTAL'], ['N', 'CLAP'], ['B', 'LIFT'], ['M', 'METEOR'], ['X', 'STOP TIME']],
    };
  }
}

export class Zenith extends Robot {
  constructor() {
    super(ZENITH, { name: 'Zenith', eyeIntensity: 9, eyeColor: new THREE.Color(0xf0e6ff), laserCore: col(9, 7, 14), laserGlow: col(2.2, 1, 6) });
    this.blurb = 'chrome star-rider · hover skiff, cosmic blast, comet run, cosmic wave';
    // ---- the skiff: a pearl crescent board with a violet energy rim, carried in a group under the feet that
    // banks into turns (the body rides on top of it)
    this.surfG = new THREE.Group();
    this.root.remove(this.tumbleG); this.surfG.add(this.tumbleG); this.root.add(this.surfG);
    const L = 1.3, W = 0.4, sh = new THREE.Shape();
    sh.moveTo(0, L); sh.bezierCurveTo(W * 0.8, L * 0.55, W, -L * 0.3, W * 0.6, -L * 0.85); sh.quadraticCurveTo(0, -L * 1.05, -W * 0.6, -L * 0.85); sh.bezierCurveTo(-W, -L * 0.3, -W * 0.8, L * 0.55, 0, L);
    const bgeo = new THREE.ExtrudeGeometry(sh, { depth: 0.045, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.018, bevelSegments: 3, curveSegments: 24 });
    bgeo.rotateX(Math.PI / 2);
    // a gentle rocker: nose and tail kick up
    { const p = bgeo.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setY(i, p.getY(i) + Math.pow(Math.max(0, z / L - 0.35), 2) * 0.5 + Math.pow(Math.max(0, -z / L - 0.55), 2) * 0.35); } bgeo.computeVertexNormals(); }
    this.boardMat = new THREE.MeshPhysicalMaterial({ color: 0xeef0ff, metalness: 0.8, roughness: 0.24, envMapIntensity: 1.3, clearcoat: 0.6, clearcoatRoughness: 0.2, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [180, 620] });
    this.rimMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.1, 6), toneMapped: false });
    const board = new THREE.Group(); board.position.y = 0.075;
    const deck = new THREE.Mesh(bgeo, this.boardMat); deck.castShadow = true; board.add(deck);
    const rim = new THREE.Mesh(bgeo, this.rimMat); rim.scale.set(1.06, 0.5, 1.035); rim.position.y = -0.03; rim.userData.noOutline = true; board.add(rim);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, L * 1.5), this.rimMat); stripe.position.set(0, 0.004, -0.05); stripe.userData.noOutline = true; board.add(stripe);
    this.underGlow = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.4, 2.4), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.underGlow.rotation.x = -Math.PI / 2; this.underGlow.scale.set(0.5, 1.35, 1); this.underGlow.position.y = -0.09; this.underGlow.userData.noOutline = true; board.add(this.underGlow);
    this.boardTail = new THREE.Object3D(); this.boardTail.position.set(0, 0, -L * 0.95); board.add(this.boardTail);
    this.board = board; this.surfG.add(board);
    board.visible = false; board.scale.setScalar(0.01);
    this.boardK = 0; this.beamK = 0; this.carve = 0; this.nose = 0; this.rider = true; // the board does the banking, not the body
    this.kit = {
      id: 'zenith', canFly: true, fly: 34, boost: 220, mach: 6, walk: 8, sprint: 18, jump: 14, punch: 1.1, charge: 1.2, armor: 0.8,
      allowed: new Set(['KeyX', 'KeyN', 'KeyB', 'KeyZ', 'KeyM', 'KeyU']),
      hud: [['1', 'COSMIC BLAST'], ['2', 'COMET RUN'], ['3', 'COSMIC WAVE'], ['L', 'RIFT'], ['Z', 'MEND'], ['M', 'SIGIL SHIELD'], ['U', 'BINDING'], ['+', 'HEALING'], ['N', 'CLAP'], ['B', 'LIFT'], ['X', 'STOP TIME']],
    };
  }
  // standing on the skiff: side-on, knees soft, arms out for balance; the cosmic blast squares up to fire
  posePatch(P, s, t) {
    const beam = this.beamK > 0.05;
    if (!s.flying && !beam) return null;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    if (s.flying) {
      const f = clamp((s.fwdSpeed || 0) / 120, 0, 1), dive = clamp(-(s.vSpeed || 0) / 50, 0, 1);
      const bob = Math.sin(t * 1.6) * 0.6 + Math.sin(t * 2.7 + 1) * 0.4;
      const crouch = clamp(0.25 + f * 0.45 + dive * 0.3 + Math.abs(this.carve) * 0.4 + bob * 0.04, 0, 1);
      P.bodyYaw = beam ? 0.35 : 1.25; P.bodyX = 0.04 + f * 0.06; P.bodyZ = clamp(-this.nose * 0.5, -0.3, 0.3);
      P.deck = 0.095 * this.boardK; P.fl = beam ? [-0.16, 0.2, 0] : [-0.02, 0.36, 0]; P.fr = beam ? [0.16, -0.16, 0] : [0.02, -0.36, 0]; // feet on the board, knees take up the ride
      P.spineX = 0.12 + crouch * 0.2 + this.carve * 0.35; P.spineY = 0; P.chestX = 0; P.chestY = beam ? -0.3 : -0.3 - f * 0.15;
      P.bodyY = 1.15 - crouch * 0.26;
      if (!(s.punchT > 0 || s.charge > 0)) {
        P.L = { sx: -0.45 - f * 0.4 + bob * 0.05, sy: -0.25, sz: -1.05 + f * 0.35 - Math.abs(this.carve) * 0.3, el: -0.35, curl: 0.1 };
        P.R = { sx: 0.35 + f * 0.35, sy: 0.25, sz: 0.95 - f * 0.25, el: -0.45, curl: 0.15 };
      }
      P.headY = beam ? 0 : clamp(0.25 + (s.aimYawRel || 0) * 0.5, -1.1, 1.1); P.headX = -0.05 - f * 0.12;
    }
    if (beam) {
      // both arms thrust forward along the aim, palms out
      const a = -1.5 - clamp(s.aimPitch || 0, -1.2, 1.2), k = this.beamK, mixA = (A, B) => { for (const key of ['sx', 'sy', 'sz', 'el', 'curl']) A[key] += (B[key] - A[key]) * k; };
      const tw = s.flying ? -0.35 : 0;
      mixA(P.L, { sx: a, sy: tw, sz: -0.05 + (s.flying ? 0.2 : 0), el: -0.05, curl: 0 });
      mixA(P.R, { sx: a, sy: tw, sz: 0.05 + (s.flying ? 0.35 : 0), el: -0.05, curl: 0 });
      P.headX = clamp(-(s.aimPitch || 0) - P.bodyX, -1.1, 0.9) * k + P.headX * (1 - k);
    }
    return s.flying ? [0.75, 0] : null;
  }
  animate(s) {
    super.animate(s);
    const dt = s.dt || 0.016, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    this.boardK += ((s.flying ? 1 : 0) - this.boardK) * Math.min(1, dt * 7);
    const k = this.boardK, B = this.board;
    B.visible = k > 0.02; B.scale.setScalar(Math.max(0.01, k));
    const t = this.t || 0;
    // carve: lean into turns; pitch the nose with climbs and dives
    const v = Math.hypot(s.fwdSpeed || 0, s.sideSpeed || 0, s.vSpeed || 0), sp = this.ride || (this.ride = { z: { x: 0, v: 0 }, x: { x: 0, v: 0 } });
    const want = s.flying ? clamp(-this.m.aS / 34 - (s.sideSpeed || 0) / 60, -0.95, 0.95) : 0;
    const pitch = s.flying ? -Math.asin(clamp((s.vSpeed || 0) / Math.max(1, v), -1, 1)) * 0.5 * clamp(v / 24, 0, 1) - clamp(this.m.aF / 110, -0.45, 0.3) : 0;
    this.carve = springTo(sp.z, want, 5.5, 0.75, dt); this.nose = springTo(sp.x, pitch, 5.5, 0.75, dt);
    const G = this.surfG.rotation; G.z = this.carve; G.x = this.nose;
    this.surfG.position.y = Math.sin(t * 1.6) * 0.06 * k;
    this.underGlow.material.opacity = (0.35 + Math.sin(t * 9) * 0.05 + clamp((s.fwdSpeed || 0) / 150, 0, 0.4)) * k;
    // no palm or foot thrusters: the skiff carries them
    if (s.flying) { this.jetMat.opacity = 0; if (this.handJets) for (const j of this.handJets) j.g.visible = false; }
  }
}

// Magnitude — a size-shifter (an original design): white ceramic armour with teal plates and glowing amber
// rings on the forearms and waist that flare when the size changes. Grows into a 17 m giant who wades through
// buildings and shakes the street with every step, or shrinks to the size of a mouse: almost impossible to
// hit, fast in the air, and still punching with full-size force.
export class Magnitude extends Robot {
  constructor() {
    super(MAGNITUDE, { name: 'Magnitude', eyeIntensity: 7, eyeColor: new THREE.Color(0xffd890), laserCore: col(9, 6, 2), laserGlow: col(3, 1.5, 0.2) });
    this.blurb = 'size-shifter · grows into a giant, shrinks to the size of a mouse';
    this.ringMat = this.mats.ring; this.ringK = 0;
    this.kit = {
      id: 'magnitude', canFly: true, fly: 28, boost: 140, mach: 4, walk: 8, sprint: 18, jump: 14, punch: 1.1, charge: 1, armor: 0.85,
      allowed: new Set(['KeyX', 'KeyN', 'KeyB']),
      hud: [['1', 'GIANT'], ['2', 'SHRINK'], ['3', 'SIZE SURGE'], ['N', 'CLAP'], ['B', 'LIFT'], ['X', 'STOP TIME']],
    };
    this.base = { ...this.kit };
  }
  animate(s) {
    super.animate(s);
    const dt = s.dt || 0.016; this.ringK = Math.max(0, this.ringK - dt * 1.5);
    const k = 1 + this.ringK * 2.5 + Math.sin((this.t || 0) * 3) * 0.15;
    this.ringMat.color.setRGB(3 * k, 1.6 * k, 0.35 * k);
  }
}

// Hero-specific powers. g: { scene, fx, sfx, vox, dummy, cars, props, birds, smash, blastAll, strike, quake,
// player, chest, aim(), aimDir(from), hand(side), shake, hitstop, fire }
export class HeroPowers {
  constructor(g) {
    this.g = g;
    this.frenzy = null; this.frenzyCool = 0; this.surge = 0; this.surgeCool = 0; this.lastPunch = 0; // Rend
    this.boulders = []; this.pound = null; this.rage = 0;
    // Regent
    this.hexes = []; this.ward = 0; this.wardCool = 0; this.domCool = 0; this.hexCool = 0; this.doms = [];
    this.hexGeo = new THREE.IcosahedronGeometry(0.32, 1);
    this.hexMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 6, 2) });
    this.wardMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 3), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 2.2, 0.8), transparent: true, opacity: 0, wireframe: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.wardMesh.visible = false; g.scene.add(this.wardMesh);
    this.wardShell = new THREE.Mesh(new THREE.SphereGeometry(2.55, 32, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.9, 0.3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.wardShell.visible = false; g.scene.add(this.wardShell);
    this.domMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 3, 1), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.rockGeo = new THREE.IcosahedronGeometry(1, 1);
    { const p = this.rockGeo.attributes.position; for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i); _v.multiplyScalar(0.8 + Math.abs(Math.sin(_v.x * 5.1 + _v.y * 3.7 + _v.z * 2.3)) * 0.35); p.setXYZ(i, _v.x, _v.y, _v.z); } this.rockGeo.computeVertexNormals(); }
    this.rockMat = new THREE.MeshStandardMaterial({ color: 0x77706a, roughness: 0.95, flatShading: true });
    // Zenith: the cosmic-blast beam (a hot core inside a soft sheath), comet runs and rolling waves
    const add = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true); cyl.translate(0, 0.5, 0);
    this.beamCore = new THREE.Mesh(cyl, add(new THREE.Color(6, 5, 9), 1)); this.beamSheath = new THREE.Mesh(cyl, add(new THREE.Color(1.8, 0.8, 4.5), 0.6));
    this.beamFlare = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), add(new THREE.Color(3, 2, 6), 0.8));
    this.beamHit = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), add(new THREE.Color(2.5, 1.4, 5), 0.45));
    for (const m of [this.beamCore, this.beamSheath, this.beamFlare, this.beamHit]) { m.visible = false; m.frustumCulled = false; g.scene.add(m); }
    this.zBeam = null; this.zBeamCool = 0; this.comet = null; this.cometCool = 0; this.waves = []; this.waveCool = 0;
  }

  // ---------------------------------------------------------------- Rend
  // 1: the visor opens all the way: a wide ruby beam that bores through whatever it is pointed at
  visorBlast() { this._fireBeam('VISOR BLAST', VISOR, 1.5, 4); }
  // 2: frenzy — a leap onto the nearest enemy near your aim, then seven slashes from both hands. With no enemy in
  // reach it carves straight ahead
  frenzyRush() {
    const g = this.g, p = g.player;
    if (this.frenzy) return;
    if (this.frenzyCool > 0) { g.banner?.('FRENZY', `recharging · ${Math.ceil(this.frenzyCool)}s`, 0.8); return; }
    const c = g.chest(), dir = g.aimDir(c);
    const tgt = g.targets().find((T) => { const q = T.pos(); return q && q.distanceTo(c) < 55 && (q.distanceTo(c) < 5 || q.clone().sub(c).normalize().dot(dir) > 0.45); }) || null;
    this.frenzy = { phase: 'leap', t: 0, n: 0, dir, tgt, reach: tgt ? 0.9 : 0.22 }; this.frenzyCool = 6;
    p.grounded = false; p.stun = 0; p.vel.y = Math.max(p.vel.y, 5);
    g.sfx.whoosh(); g.fx.ring(p.pos.clone(), 4); g.shake(0.15);
  }
  _updateFrenzy(dt, frozen, robot) {
    const g = this.g, F = this.frenzy;
    robot.frenzied = !!F;
    if (!F) return;
    const p = g.player, c = g.chest(), at = F.tgt?.pos();
    if (at) { const to = at.clone().sub(c), d = to.length(); if (d > 0.3) F.dir.copy(to.divideScalar(d)); F.gap = d; } else { F.gap = null; if (!F.tgt) F.dir.copy(g.aimDir(c)); }
    F.t += dt;
    if (F.phase === 'leap') {
      p.vel.copy(F.dir).multiplyScalar(F.gap != null ? Math.min(75, 20 + F.gap * 5) : 45);
      const q = _a.copy(c).addScaledVector(F.dir, 1.6);
      if (g.vox.solidAt(q.x, q.y, q.z) || g.vox.solidAt(q.x, q.y - 0.9, q.z)) g.smash(q.clone(), 1.7, { vel: F.dir.clone().multiplyScalar(24), inherit: 1, outward: 6, up: 2, max: 240 });
      if ((F.gap != null && F.gap < 2.8) || F.t > F.reach) { F.phase = 'cut'; F.t = 0; }
      return;
    }
    // stay on top of whatever is being cut
    p.vel.copy(F.dir).multiplyScalar(F.gap != null ? Math.max(-6, (F.gap - 1.7) * 9) : 9);
    if (F.t < F.n * 0.115) return;
    F.n++;
    const last = F.n >= 7, hit = c.clone().addScaledVector(F.dir, F.gap != null ? Math.min(2.6, F.gap) : 1.9);
    p.punchT = 0.4; p.punchHit = true; // drives the slash; the damage is done here
    if (!frozen) { g.cosmicHit(hit, F.dir.clone(), last ? 3 : 2, (last ? 110 : 38) * this.punchMul); g.fx.sparks.emit(hit, _v.copy(F.dir).multiplyScalar(-8), new THREE.Color(5, 3.6, 2), 0.3, 0.6, 0.03); }
    if (last) { g.fx.wave(hit, 6, 0.3); g.sfx.boom(1); g.shake(0.4); g.hitstop(0.08); p.vel.multiplyScalar(0.2); this.frenzy = null; }
    else { g.sfx.punch(0.5); g.shake(0.08); g.hitstop(0.02); }
  }
  // 3: heal surge — six seconds of wounds closing as fast as they open, and heavier blows
  healSurge() {
    const g = this.g;
    if (this.surge > 0) return;
    if (this.surgeCool > 0) { g.banner?.('HEAL SURGE', `recharging · ${Math.ceil(this.surgeCool)}s`, 0.8); return; }
    this.surge = 6; this.surgeCool = 20;
    g.fx.wave(g.chest(), 3.5, 0.35, new THREE.Color(4, 0.6, 0.4)); g.sfx.zap(0.8); g.shake(0.12);
    g.dummy.say(['Those cuts were DEEP. Where did they go?', 'Stay hurt!'], true);
  }
  _updateRend(dt, wdt, frozen, robot) {
    const g = this.g, on = robot.kit?.id === 'rend', p = g.player;
    this.frenzyCool = Math.max(0, this.frenzyCool - dt); this.surgeCool = Math.max(0, this.surgeCool - dt); this.surge = Math.max(0, this.surge - dt);
    if (!on) return;
    this._updateFrenzy(dt, frozen, robot);
    // the healing factor never stops, even in the middle of a fight, and the suit's scars go with the wounds
    g.heal((robot.kit.regen + (this.surge > 0 ? 38 : 0)) * dt);
    robot.wear.k = Math.max(0, robot.wear.k - dt * (this.surge > 0 ? 0.25 : 0.03));
    if (this.surge > 0 && Math.random() < dt * 40) g.fx.sparks.emit(g.chest().add(_v.set(Math.random() - 0.5, Math.random() * 1.6 - 1, Math.random() - 0.5)), _b.set(0, 2 + Math.random() * 2, 0), new THREE.Color(5, 0.8, 0.5), 0.5, 0, 0.03);
    // every punch leaves three cuts hanging in the air
    if (p.punchT > this.lastPunch + 0.05) { const c = g.chest(), dir = this.frenzy ? this.frenzy.dir : g.aimDir(c); this.cut = -(this.cut || 1); g.fx.slash(c.addScaledVector(dir, 0.35), dir, this.cut * (0.75 + Math.random() * 0.4), 1.75); }
    this.lastPunch = p.punchT;
  }

  // ---------------------------------------------------------------- Titan
  boulder() {
    const g = this.g;
    const hand = g.hand(-1).add(_v.set(0, 1.6, 0));
    const p = g.player.pos;
    // rip it out of the ground at your feet
    if (p.y < 0.5) { g.fx.ring(p.clone(), 4); g.blastAll(p.clone(), 5, 6, null, 1); }
    g.smash(p.clone().add(_v.set(0, 0.2, 0)), 1.2, { up: 6, outward: 2, noDust: false, max: 80 });
    const m = new THREE.Mesh(this.rockGeo, this.rockMat); m.castShadow = true; m.scale.setScalar(1.3);
    g.scene.add(m);
    const dir = g.aimDir(hand);
    this.boulders.push({ p: hand.clone(), v: dir.multiplyScalar(62).add(_v.set(0, 4, 0)), w: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6), m, life: 6, hold: 0.12 });
    g.sfx.crumble(80); g.sfx.whoosh(); g.shake(0.15);
  }
  _boulderHit(B) {
    const g = this.g, c = B.p.clone();
    g.smash(c, 3.2, { vel: B.v.clone().multiplyScalar(0.5), inherit: 0.8, outward: 12, up: 4, max: 1400 });
    g.blastAll(c, 12, 34, B.v.clone().normalize(), 0.6);
    const dc = g.dummy.chest(new THREE.Vector3()); const dd = dc.distanceTo(c);
    if (dd < 6) { g.dummy.hit(dc, 3, B.v.clone().multiplyScalar(0.9).add(_v.set(0, 10, 0)), 1); g.dummy.say(['A ROCK?! Really?!', 'Ow. Geology.'], true); }
    g.fx.wave(c, 6, 0.35); g.fx.ring(c, 8);
    for (let i = 0; i < 30; i++) g.fx.dust.emit(c, _v.set(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(14), new THREE.Color(0.55, 0.52, 0.48), 2 + Math.random() * 2, 1.5 + Math.random() * 2, 2.4, 0.5);
    g.sfx.boom(1.3); g.sfx.crumble(300); g.shake(0.45); g.hitstop(0.05);
    g.scene.remove(B.m);
  }
  groundPound() {
    const g = this.g, p = g.player;
    if (this.pound) return;
    this.pound = { phase: p.grounded ? 'rise' : 'dive', t: 0 };
    if (p.grounded) { p.vel.y = 34; p.grounded = false; g.sfx.whoosh(); g.fx.ring(p.pos.clone(), 5); }
  }
  _poundLand() {
    const g = this.g, p = g.player.pos.clone();
    g.smash(p.clone().add(_v.set(0, 0.3, 0)), 4.5, { vel: new THREE.Vector3(0, -10, 0), outward: 14, up: 8, max: 2500 });
    g.blastAll(p, 26, 40, null, 1.1);
    g.quake();
    const dc = g.dummy.chest(new THREE.Vector3()); const dd = dc.distanceTo(p);
    if (dd < 16) g.dummy.hit(dc, 3, _v.subVectors(dc, p).setY(0).normalize().multiplyScalar(30 * (1 - dd / 18)).add(_a.set(0, 26, 0)), 1);
    g.fx.wave(p.clone().add(_v.set(0, 0.5, 0)), 14, 0.5, new THREE.Color(1.5, 3.5, 1.2)); g.fx.ring(p, 22); g.fx.addScorch(p, 8);
    g.sfx.boom(2); g.shake(1); g.hitstop(0.12);
  }
  toggleRage() {
    const g = this.g;
    this.rage = this.rage > 0 ? 0 : 1e9;
    g.sfx.boom(0.8); g.shake(0.3);
    if (this.rage > 0) { g.fx.wave(g.chest(), 4, 0.35, new THREE.Color(1.5, 4, 1)); g.dummy.say(['Uh oh. He is ANGRY.', 'Why is he GLOWING?!'], true); }
  }
  // ---------------------------------------------------------------- Regent
  // 1: a volley of six green hex bolts that seek out the nearest enemies (or fly where you aim)
  hexBolts() {
    const g = this.g;
    if (this.hexCool > 0) return;
    this.hexCool = 1.4;
    const targets = g.targets().slice(0, 6), aimP = g.aim().clone();
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1, from = g.hand(side).add(_v.set(0, 0.2, 0));
      const dir = g.aimDir(from).add(_a.set((Math.random() - 0.5) * 0.9, 0.35 + Math.random() * 0.5, (Math.random() - 0.5) * 0.9)).normalize();
      const m = new THREE.Mesh(this.hexGeo, this.hexMat); m.position.copy(from); g.scene.add(m);
      const tgt = targets.length ? targets[i % targets.length] : { pos: () => aimP };
      this.hexes.push({ p: from.clone(), v: dir.multiplyScalar(26), m, tgt, life: 4, delay: i * 0.06 });
    }
    g.sfx.zap(1.2); g.sfx.whoosh(); g.shake(0.08);
  }
  _hexHit(H) {
    const g = this.g, c = H.p.clone();
    g.hexHit(c, H.v.clone().normalize());
    g.fx.wave(c, 4, 0.3, new THREE.Color(0.6, 4, 1.3));
    for (let i = 0; i < 18; i++) g.fx.sparks.emit(c, _v.set(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5).multiplyScalar(20), new THREE.Color(1, 5, 1.6), 0.3 + Math.random() * 0.3, 0.8, 0.03);
    g.sfx.boom(0.7); g.scene.remove(H.m);
  }
  // 2: a mystic ward: nothing gets through for 7 s, bullets and rockets bounce back at whoever fired them
  toggleWard() {
    const g = this.g;
    if (this.ward > 0) { this.ward = 0; return; }
    if (this.wardCool > 0) { g.banner?.('WARD', `recharging · ${Math.ceil(this.wardCool)}s`, 0.8); return; }
    this.ward = 7; this.wardCool = 14;
    g.sfx.freeze?.(true); setTimeout(() => g.sfx.freeze?.(false), 80); g.sfx.clang();
    g.fx.wave(g.chest(), 5, 0.3, new THREE.Color(0.5, 3.5, 1.2));
  }
  get wardOn() { return this.ward > 0 || !!this.claude?.haloOn; }
  // 3: Dominion: a pulse that seizes every machine within 55 m
  dominion() {
    const g = this.g;
    if (this.domCool > 0) { g.banner?.('DOMINION', `recharging · ${Math.ceil(this.domCool)}s`, 0.8); return; }
    this.domCool = 18;
    const c = g.chest();
    g.dominate(c, 55);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 8, 64), this.domMat.clone()); ring.rotation.x = Math.PI / 2; ring.position.copy(c); g.scene.add(ring);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), this.domMat.clone()); dome.material.opacity = 0.25; dome.position.copy(c); g.scene.add(dome);
    this.doms.push({ ring, dome, t: 0 });
    g.fx.wave(c, 20, 0.6, new THREE.Color(0.4, 3, 1)); g.sfx.boom(1); g.sfx.zap(2); g.shake(0.35); g.hitstop(0.06);
  }
  _updateRegent(dt, wdt, frozen) {
    const g = this.g;
    this.hexCool = Math.max(0, this.hexCool - dt); this.wardCool = Math.max(0, this.wardCool - dt); this.domCool = Math.max(0, this.domCool - dt);
    // hex bolts curve in toward their targets
    for (const H of this.hexes) {
      if (frozen) continue;
      H.life -= wdt; H.delay -= wdt;
      if (H.delay > 0) { H.p.copy(g.hand(H.v.x > 0 ? 1 : -1)); H.m.position.copy(H.p); continue; }
      const tp = H.tgt.pos ? H.tgt.pos() : null;
      H.age = (H.age || 0) + wdt;
      if (tp) { const want = _v.subVectors(tp, H.p).normalize().multiplyScalar(62 + H.age * 30); H.v.lerp(want, Math.min(1, wdt * (5 + H.age * 12))); }
      H.p.addScaledVector(H.v, wdt);
      H.m.position.copy(H.p); H.m.rotation.x += wdt * 9; H.m.rotation.y += wdt * 7;
      if (Math.random() < 0.9) g.fx.sparks.emit(H.p, _v.set(0, 0, 0), new THREE.Color(0.6, 4, 1.4), 0.25, 0, 0.06);
      const near = tp && (H.tgt.hit ? H.tgt.hit(H.p) : tp.distanceTo(H.p) < 1.4);
      if (near || H.p.y < 0.2 || g.vox.solidAt(H.p.x, H.p.y, H.p.z) || H.life <= 0) { this._hexHit(H); H.dead = true; }
    }
    this.hexes = this.hexes.filter((H) => !H.dead);
    // the ward follows you
    this.ward = Math.max(0, this.ward - dt);
    const wk = this.ward > 0 ? Math.min(1, this.ward * 2) : 0;
    this.wardMesh.visible = this.wardShell.visible = wk > 0;
    if (wk > 0) {
      const c = g.chest();
      this.wardMesh.position.copy(c); this.wardShell.position.copy(c);
      this.wardMesh.rotation.y += dt * 0.6; this.wardMesh.rotation.x += dt * 0.25;
      const pulse = 0.85 + Math.sin(performance.now() / 120) * 0.15;
      this.wardMesh.material.opacity = 0.55 * wk * pulse; this.wardShell.material.opacity = 0.09 * wk;
      this.wardMesh.scale.setScalar(1 + Math.sin(performance.now() / 300) * 0.03);
      g.wardPush?.(c, 2.8);
    }
    // dominion rings spread out and fade
    for (const D of this.doms) {
      D.t += dt; const r = 2 + D.t * 90;
      D.ring.scale.setScalar(r); D.dome.scale.setScalar(Math.min(55, r));
      D.ring.material.opacity = Math.max(0, 0.7 * (1 - D.t / 0.7)); D.dome.material.opacity = Math.max(0, 0.22 * (1 - D.t / 0.7));
      if (D.t > 0.7) { g.scene.remove(D.ring); g.scene.remove(D.dome); D.dead = true; }
    }
    this.doms = this.doms.filter((D) => !D.dead);
  }

  // ---------------------------------------------------------------- Zenith
  // 1: cosmic blast — a thick violet-white beam poured from both palms for 1.6 s, carving whatever it touches
  cosmicBlast() { this._fireBeam('COSMIC BLAST', COSMIC, 1.6, 3.5); }
  // a channelled beam in one of the styles below; press again to cut it short
  _fireBeam(name, look, time, cool) {
    const g = this.g;
    if (this.zBeam) { this.zBeam.t = Math.min(this.zBeam.t, 0.15); return; }
    if (this.zBeamCool > 0) { g.banner?.(name, `recharging · ${Math.ceil(this.zBeamCool)}s`, 0.8); return; }
    this.zBeam = { t: time, max: time, tick: 0, len: 0, look }; this.zBeamCool = cool;
    this.beamCore.material.color.copy(look.core); this.beamSheath.material.color.copy(look.sheath); this.beamFlare.material.color.copy(look.flare); this.beamHit.material.color.copy(look.hit);
    g.sfx.zap(2); g.sfx.whoosh(); g.shake(0.15);
  }
  get beamOn() { return !!this.zBeam; }
  _updateBeam(dt, wdt, frozen, robot) {
    const g = this.g, B = this.zBeam;
    robot.beamK = (robot.beamK || 0) + ((B ? 1 : 0) - (robot.beamK || 0)) * Math.min(1, dt * 12);
    const vis = !!B && robot.beamK > 0.5;
    for (const m of [this.beamCore, this.beamSheath, this.beamFlare, this.beamHit]) m.visible = vis;
    if (!B) return;
    B.t -= dt;
    if (B.t <= 0) { this.zBeam = null; return; }
    if (!vis) return;
    const K = B.look, from = K.eye ? robot.eyeWorld(0, new THREE.Vector3()) : g.hand(-1).add(g.hand(1)).multiplyScalar(0.5), dir = g.aimDir(from);
    from.addScaledVector(dir, K.eye ? 0.02 : 0.35);
    // march the beam out until it meets something solid (or 170 m)
    let len = 170;
    for (let d = 1; d < 170; d += 0.7) { const q = _a.copy(from).addScaledVector(dir, d); if (q.y < (g.floorAt ? g.floorAt(q.x, q.z) : 0) || g.vox.solidAt(q.x, q.y, q.z)) { len = d; break; } }
    const end = _b.copy(from).addScaledVector(dir, len);
    const q = new THREE.Quaternion().setFromUnitVectors(UPV, dir), fl = 0.85 + Math.random() * 0.3, w = Math.min(1, (B.max - B.t) * 6) * Math.min(1, B.t * 6);
    for (const [m, r] of [[this.beamCore, 0.2 * K.wide], [this.beamSheath, 0.65 * K.wide]]) { m.position.copy(from); m.quaternion.copy(q); m.scale.set(r * fl * w, len, r * fl * w); }
    this.beamFlare.position.copy(from); this.beamFlare.scale.setScalar(0.45 * K.wide * (K.eye ? 0.55 : 1) * fl * w);
    this.beamHit.position.copy(end); this.beamHit.scale.setScalar((0.6 + Math.random() * 0.35) * w * Math.min(1, len / 8));
    if (frozen) return;
    for (let i = 0; i < 4; i++) g.fx.sparks.emit(end, _v.set(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(22).addScaledVector(dir, -8), K.spark, 0.3 + Math.random() * 0.3, 0.9, 0.035);
    B.tick -= wdt;
    if (B.tick <= 0) {
      B.tick = 0.07;
      g.cosmicHit(end.clone(), dir.clone(), 2.1, 60, from.clone(), len);
      g.sfx.crumble?.(30);
    }
    g.shake(0.02);
  }
  // 2: comet run — the skiff surges along the aim at ~170 m/s for half a second, ploughing a tunnel
  // through anything in the way, and lands it with a shockwave
  cometRun() {
    const g = this.g, p = g.player;
    if (this.comet) return;
    if (this.cometCool > 0) { g.banner?.('COMET RUN', `recharging · ${Math.ceil(this.cometCool)}s`, 0.8); return; }
    const dir = g.aimDir(g.chest());
    this.comet = { t: 0.55, dir, start: g.chest() }; this.cometCool = 2.5;
    p.flying = true; p.grounded = false; p.stun = 0;
    g.fx.wave(g.chest(), 4, 0.3, new THREE.Color(1.6, 0.8, 4)); g.sfx.whoosh(); g.sfx.zap(1.4); g.shake(0.25);
  }
  _updateComet(dt, wdt, frozen) {
    const g = this.g, C = this.comet;
    if (!C) return;
    const p = g.player, c = g.chest();
    C.t -= dt;
    p.vel.copy(C.dir).multiplyScalar(170); p.flying = true;
    for (const d of [1.5, 4, 6.5]) { const q = _a.copy(c).addScaledVector(C.dir, d); if (g.vox.solidAt(q.x, q.y, q.z) || g.vox.solidAt(q.x, q.y - 1, q.z) || g.vox.solidAt(q.x, q.y + 1, q.z)) g.smash(q.clone(), 2.6, { vel: C.dir.clone().multiplyScalar(36), inherit: 1, outward: 8, up: 3, max: 260 }); }
    g.blastAll(c.clone(), 6, 22, C.dir, 0.5);
    g.cosmicHit(c.clone(), C.dir.clone(), 3, 40, null, 0, true);
    for (let i = 0; i < 6; i++) g.fx.sparks.emit(_a.copy(c).addScaledVector(C.dir, -Math.random() * 6).add(_v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(1.2)), _v.copy(C.dir).multiplyScalar(-20).add(_b.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(8)), new THREE.Color(2.2, 1.2, 6), 0.4 + Math.random() * 0.4, 0, 0.04);
    if (C.t <= 0) {
      this.comet = null; p.vel.copy(C.dir).multiplyScalar(30);
      g.smash(c.clone(), 3.4, { outward: 14, up: 5, max: 900 }); g.blastAll(c.clone(), 16, 36, C.dir, 0.8);
      g.cosmicHit(c.clone(), C.dir.clone(), 9, 90);
      g.fx.wave(c, 10, 0.45, new THREE.Color(1.8, 0.9, 4.5)); g.fx.ring(c, 12);
      g.sfx.boom(1.4); g.shake(0.6); g.hitstop(0.06); g.birds.scare(c, 80);
    }
  }
  // 3: cosmic wave — a 42 m wide curling wall of violet energy rolls forward along the ground for 80 m,
  // tearing out the lower floors and sweeping cars, people and enemies before it
  cosmicWave() {
    const g = this.g, p = g.player;
    if (this.waveCool > 0) { g.banner?.('COSMIC WAVE', `recharging · ${Math.ceil(this.waveCool)}s`, 0.8); return; }
    this.waveCool = 9;
    const dir = g.aimDir(g.chest()).setY(0); if (dir.lengthSq() < 1e-4) dir.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)); dir.normalize();
    const y0 = p.pos.y < 22 ? (g.floorAt ? Math.max(g.floorAt(p.pos.x, p.pos.z), -1) : 0) : p.pos.y - 3;
    const W = 42, R = 3.6, geo = new THREE.PlaneGeometry(1, 1, 28, 18), pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) + 0.5, w = pos.getY(i) + 0.5, a = w * Math.PI * 1.4;
      const stretch = a < Math.PI ? 1 + 1.4 * (1 - a / Math.PI) : 1;
      pos.setXYZ(i, (u - 0.5) * W, R - R * Math.cos(a), -R * Math.sin(a) * stretch);
      const edge = Math.sin(Math.PI * u), lip = Math.pow(w, 2.2), base = Math.min(1, w * 5) * edge;
      col[i * 3] = (0.35 + lip * 2.2) * base; col[i * 3 + 1] = (0.12 + lip * 1.8) * base; col[i * 3 + 2] = (1.2 + lip * 3) * base;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    m.frustumCulled = false;
    const o = new THREE.Vector3(p.pos.x, y0, p.pos.z).addScaledVector(dir, 2);
    m.position.copy(o); m.rotation.y = Math.atan2(dir.x, dir.z); m.scale.set(0.3, 0.3, 1); g.scene.add(m);
    this.waves.push({ m, o, dir, d: 2, t: 0, tick: 0, W, R, y0, hitBoss: new Set() });
    g.sfx.boom(1); g.sfx.whoosh(); g.sfx.water?.(1); g.shake(0.35);
    g.fx.wave(g.chest(), 2.5, 0.25, new THREE.Color(1.5, 0.7, 4));
  }
  _updateWaves(dt, wdt, frozen) {
    const g = this.g;
    for (const V of this.waves) {
      if (frozen) continue;
      V.t += wdt; V.d += wdt * 48;
      const grow = Math.min(1, V.t * 3), fade = V.t > 1.4 ? Math.max(0, 1 - (V.t - 1.4) / 0.35) : 1;
      V.m.position.copy(V.o).addScaledVector(V.dir, V.d - 2); V.m.scale.set(grow, grow * (0.8 + Math.sin(V.t * 9) * 0.05), grow);
      V.m.material.opacity = fade; V.m.material.color.setScalar(fade);
      const side = _a.set(V.dir.z, 0, -V.dir.x), front = _b.copy(V.o).addScaledVector(V.dir, V.d + V.R * 0.4);
      // the face of the wave tears out what it meets
      let budget = 10;
      for (let s = -V.W / 2 + 1.5; s <= V.W / 2 - 1.5 && budget > 0; s += 3) {
        for (const h of [0.8, 2.6, 4.4, 6.2]) {
          const q = _v.copy(front).addScaledVector(side, s); q.y = V.y0 + h * grow;
          if (g.vox.solidAt(q.x, q.y, q.z)) { g.smash(q.clone(), 2, { vel: V.dir.clone().multiplyScalar(26).setY(4), inherit: 1, outward: 5, up: 4, max: 140 }); if (--budget <= 0) break; }
        }
      }
      V.tick -= wdt;
      if (V.tick <= 0 && fade > 0.3) {
        V.tick = 0.12;
        for (let s = -V.W / 2 + 4; s <= V.W / 2 - 4; s += 8) {
          const q = front.clone().addScaledVector(side, s); q.y = V.y0 + 1.5;
          g.blastAll(q, 7, 20, V.dir.clone().setY(0.35).normalize(), 0.6);
          g.cosmicHit(q, V.dir.clone(), 6, 35, null, 0, true, V.hitBoss);
        }
      }
      if (Math.random() < 0.9) for (let i = 0; i < 5; i++) {
        const q = _v.copy(front).addScaledVector(side, (Math.random() - 0.5) * V.W * 0.95); q.y = V.y0 + V.R * (1.2 + Math.random() * 0.8) * grow;
        g.fx.sparks.emit(q, _a.copy(V.dir).multiplyScalar(48).add(_b.set(Math.random() - 0.5, Math.random(), Math.random() - 0.5).multiplyScalar(10)), new THREE.Color(2.4, 1.6, 6), 0.3 + Math.random() * 0.3, 1.2, 0.04);
      }
      if (fade <= 0) { g.scene.remove(V.m); V.m.geometry.dispose(); V.m.material.dispose(); V.dead = true; }
    }
    this.waves = this.waves.filter((V) => !V.dead);
  }
  _updateZenith(dt, wdt, frozen, robot) {
    const g = this.g;
    this.zBeamCool = Math.max(0, this.zBeamCool - dt); this.cometCool = Math.max(0, this.cometCool - dt); this.waveCool = Math.max(0, this.waveCool - dt);
    if (robot.beamK !== undefined) this._updateBeam(dt, wdt, frozen, robot);
    else if (this.zBeam) this.zBeam = null;
    if (robot.board) {
      // stardust streaming off the skiff's tail
      const sp = g.player.vel.length();
      if (robot.board.visible && robot.boardK > 0.5 && Math.random() < Math.min(1, 0.25 + sp / 40)) {
        const tp = robot.boardTail.getWorldPosition(_a);
        g.fx.sparks.emit(tp, _v.copy(g.player.vel).multiplyScalar(-0.15).add(_b.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(1.5)), new THREE.Color(1.8, 1, 5), 0.35 + Math.random() * 0.5, 0, 0.03 + Math.min(0.04, sp / 4000));
      }
    }
    this._updateComet(dt, wdt, frozen);
    this._updateWaves(dt, wdt, frozen);
  }

  get punchMul() { return this.rage > 0 ? 1.8 : this.surge > 0 ? 1.35 : 1; }
  get armorMul() { return this.rage > 0 ? 0.4 : 1; }

  update(dt, wdt, frozen, robot) {
    const g = this.g;
    this._updateRegent(dt, wdt, frozen);
    this._updateZenith(dt, wdt, frozen, robot);
    this._updateRend(dt, wdt, frozen, robot);
    if (robot.glowMat) robot.glowMat.emissiveIntensity = 2.6 * (this.rage > 0 ? 2.4 + Math.sin(performance.now() / 90) * 0.6 : 1) * (this.surge > 0 ? 1.8 : 1);
    // boulders
    for (const B of this.boulders) {
      if (frozen) { B.m.position.copy(B.p); continue; }
      B.life -= wdt;
      if (B.hold > 0) { B.hold -= wdt; B.p.copy(g.hand(-1)).add(_v.set(0, 1.6, 0)); }
      else {
        B.v.y -= 12 * wdt; B.p.addScaledVector(B.v, wdt);
        if (Math.random() < 0.4) g.fx.dust.emit(B.p, _v.set(0, 0.5, 0), new THREE.Color(0.5, 0.47, 0.43), 0.8, 0.8, 1.5, 0.3);
        const dc = g.dummy.chest(_b);
        if (B.p.y < 1 || g.vox.solidAt(B.p.x, B.p.y, B.p.z) || dc.distanceTo(B.p) < 2 || B.life <= 0 || g.cars.carAt(B.p, 1)) { this._boulderHit(B); B.dead = true; continue; }
      }
      B.m.position.copy(B.p); B.m.rotation.x += B.w.x * wdt; B.m.rotation.y += B.w.y * wdt;
    }
    this.boulders = this.boulders.filter((B) => !B.dead);
    // ground pound: rise, hang, then dive straight down
    if (this.pound && !frozen) {
      const P = this.pound, pl = g.player;
      P.t += dt;
      if (P.phase === 'rise' && (pl.vel.y < 4 || P.t > 1.2)) { P.phase = 'dive'; P.t = 0; }
      if (P.phase === 'dive') {
        pl.vel.set(pl.vel.x * 0.9, -85, pl.vel.z * 0.9);
        if (Math.random() < 0.8) g.fx.sparks.emit(g.chest(), _v.set(Math.random() - 0.5, 4, Math.random() - 0.5), new THREE.Color(1.5, 4, 1), 0.3, 0, 0.05);
        if (pl.grounded || P.t > 4) { this.pound = null; this._poundLand(); }
      }
    }
  }
  clear() { this.frenzy = null; this.surge = 0; this.rage = 0; this.pound = null; this.ward = 0; this.zBeam = null; this.comet = null; }
}

const UPV = new THREE.Vector3(0, 1, 0);
// the two channelled beams: Zenith's from both hands, Rend's from the visor
const COSMIC = { wide: 1, core: col(6, 5, 9), sheath: col(1.8, 0.8, 4.5), flare: col(3, 2, 6), hit: col(2.5, 1.4, 5), spark: col(2.5, 1.5, 6) };
const VISOR = { wide: 0.55, eye: true, core: col(4, 0.9, 0.6), sheath: col(1.7, 0.07, 0.04), flare: col(2, 0.2, 0.1), hit: col(2.2, 0.3, 0.15), spark: col(6, 1.4, 0.5) };
