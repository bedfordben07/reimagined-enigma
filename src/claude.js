// Claude — the body Claude designed for itself. Its idea is attention: twelve clay rays float in a sunburst behind the
// shoulders, and each can be given a different job at the same moment.
//   1  RAYS     every free ray picks a target: just enough for each small enemy, the rest into the strongest one. They
//               steer round buildings and do them no harm.
//   2  CORONA   six rays circle into a shield that soaks up hits and turns bullets and rockets round. The other six stay free.
//   3  RESTORE  the free rays put a damaged building nearby back together, block by block.
//   +  FORESIGHT  every few seconds, the next real blow is seen coming and stepped round.
import * as THREE from 'three';
import { Robot } from './robot.js?v=1798107675';
import { CLAUDE } from './designs.js?v=1798107675';
import { clamp, mix, sstep, ease } from './motion.js?v=1798107675';

const N = 12, TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _d = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3();
const _r = new THREE.Vector3(), _u = new THREE.Vector3(), _b = new THREE.Vector3();
const EMBER = new THREE.Color(5, 2.1, 0.8), PALE = new THREE.Color(4, 3, 1.8);
const rnd = (k) => (Math.random() - 0.5) * k;

// one ray: a slim petal of clay, base at the origin and point along +Y, with a line of light down the middle
let petal = null, vein = null;
function rayGeometry() {
  if (petal) return;
  const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.034, 0.1, 0.027, 0.2); s.quadraticCurveTo(0.018, 0.38, 0, 0.54); s.quadraticCurveTo(-0.018, 0.38, -0.027, 0.2); s.quadraticCurveTo(-0.034, 0.1, 0, 0);
  petal = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.007, bevelSegments: 2, curveSegments: 8 }); petal.translate(0, 0, -0.002);
  vein = new THREE.CylinderGeometry(0.0015, 0.0085, 0.4, 6); vein.scale(1, 1, 1.9); vein.translate(0, 0.27, 0);
}

export class Claude extends Robot {
  constructor() {
    super(CLAUDE, { name: 'Claude', eyeIntensity: 2.4, eyeColor: new THREE.Color(0xffc48c), laserCore: new THREE.Color(11, 6.5, 3), laserGlow: new THREE.Color(3.6, 1.2, 0.35) });
    this.blurb = 'twelve floating rays · each can fight, shield or rebuild';
    this.kit = {
      id: 'claude', canFly: true, fly: 32, boost: 160, mach: 4, walk: 8.5, sprint: 19, jump: 14, punch: 1.05, charge: 1.1, armor: 0.8,
      allowed: new Set(['KeyX', 'KeyN', 'KeyB']),
      hud: [['1', 'RAYS'], ['2', 'CORONA'], ['3', 'RESTORE'], ['+', 'FORESIGHT'], ['N', 'CLAP'], ['B', 'LIFT'], ['X', 'STOP TIME']],
      ai: { ranged: 'Digit1', shield: 'Digit2', repair: 'Digit3', keep: 22 }, // for the autopilot: what each power is for, and the distance to fight from
    };
    this.castK = 0; this.haloK = 0; this.mendK = 0; this.flare = 0;
    this._corona();
  }
  _corona() {
    rayGeometry();
    // the rays live in world space so they can leave: this group ignores where the body is
    const G = this.rayG = new THREE.Group(); G.matrixAutoUpdate = false; G.matrixWorldAutoUpdate = false; this.root.add(G);
    this.rayMat = Object.assign(this.mats.trim.clone(), { vertexColors: false }); this.veinMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.35, 0.55), toneMapped: false });
    this.rayMesh = new THREE.InstancedMesh(petal, this.rayMat, N); this.veinMesh = new THREE.InstancedMesh(vein, this.veinMat, N);
    this.rayMesh.castShadow = true;
    for (const m of [this.rayMesh, this.veinMesh]) { m.frustumCulled = false; m.userData.noOutline = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); G.add(m); }
    // job: home | shield | back, handled here; lance | mend, flown by ClaudeArts
    this.rays = Array.from({ length: N }, (_, i) => ({ i, job: 'home', p: new THREE.Vector3(), q: new THREE.Quaternion(), v: new THREE.Vector3(), t: 0, len: i % 2 ? 0.7 : 1, stretch: 1, fresh: true }));
    this.lastRoot = new THREE.Vector3(1e9, 0, 0); this.spinA = 0;
  }
  recall() { for (const R of this.rays) { R.job = 'home'; R.fresh = true; R.T = null; } }

  posePatch(P, s, t) {
    const lie = this.att.p.x, blend = (A, B, k) => { for (const q of ['sx', 'sy', 'sz', 'el', 'curl']) A[q] = mix(A[q], B[q], k); };
    const busy = s.charge > 0 || s.punchT > 0 || s.holding || s.throwWind > 0 || s.throwT > 0 || s.tk || s.clapT > 0;
    let quick = null;
    // fast flight: no fist out in front. Arms back along the sides, the rays folded behind
    if (s.flying && this.m.boost > 0.01 && !busy) { blend(P.R, { sx: 0.2, sy: 0.15, sz: 0.2, el: -0.12, curl: 0.2 }, this.m.boost); blend(P.L, { sx: 0.2, sy: -0.15, sz: -0.2, el: -0.12, curl: 0.2 }, this.m.boost); }
    if (busy) return null;
    if (this.mendK > 0.01) { // hands moving as if over a keyboard in the air
      const k = this.mendK, w = Math.sin(t * 5.1) * 0.16, w2 = Math.sin(t * 4.3 + 1.7) * 0.16;
      blend(P.L, { sx: -1.25 + w - lie, sy: 0.15, sz: -0.3, el: -0.85 + w2, curl: 0.12 }, k); blend(P.R, { sx: -1.25 + w2 - lie, sy: -0.15, sz: 0.3, el: -0.85 - w, curl: 0.12 }, k); P.headX = mix(P.headX, -0.12 - lie * 0.8, k);
    }
    if (this.haloK > 0.01) { // both palms held low and open
      const k = this.haloK * (1 - this.mendK); blend(P.L, { sx: -0.5, sy: -0.35, sz: -0.75, el: -0.5, curl: 0 }, k); blend(P.R, { sx: -0.5, sy: 0.35, sz: 0.75, el: -0.5, curl: 0 }, k); P.chestX -= 0.08 * k;
    }
    if (this.castK > 0.01) { // an open hand toward the target, the other drawn back
      const k = sstep(this.castK * 2); blend(P.R, { sx: -1.5 - (s.aimPitch || 0) - lie, sy: 0, sz: 0.12, el: -0.08, curl: 0 }, k); blend(P.L, { sx: 0.35, sy: -0.2, sz: -0.5, el: -0.7, curl: 0.2 }, k);
      P.chestY += -0.32 * k; P.headX = mix(P.headX, clamp(-(s.aimPitch || 0) - P.bodyX - lie, -1.2, 0.9), k); quick = 1.5;
      if (s.grounded && !s.flying) { P.bodyY -= 0.06 * k; P.fl = [mix(P.fl[0], -0.18, k), mix(P.fl[1], 0.26, k), 0]; P.fr = [mix(P.fr[0], 0.2, k), mix(P.fr[1], -0.28, k), 0]; }
    }
    return quick ? [quick] : null;
  }

  animate(s) {
    super.animate(s);
    const dt = s.dt || 0.016, spare = this.rays.length;
    this.castK = Math.max(0, this.castK - dt * 1.7); this.flare = Math.max(0, this.flare - dt * 2);
    this.haloK = mix(this.haloK, this.halo ? 1 : 0, ease(8, dt)); this.mendK = mix(this.mendK, this.mending ? 1 : 0, ease(6, dt));
    if (!spare) return;
    this.body.updateWorldMatrix(true, true);
    const e = this.chest.matrixWorld.elements, S = this.root.scale.x, v = Math.hypot(s.fwdSpeed || 0, s.sideSpeed || 0, s.vSpeed || 0);
    _r.set(e[0], e[1], e[2]).normalize(); _u.set(e[4], e[5], e[6]).normalize(); _b.set(-e[8], -e[9], -e[10]).normalize();
    const C = _c.set(0, 0.3, 0).applyMatrix4(this.chest.matrixWorld);
    // carried along with the body, then eased into place, so high speed never leaves them behind
    const moved = _d.copy(this.root.position).sub(this.lastRoot), jump = moved.length() > 80; this.lastRoot.copy(this.root.position); if (jump) moved.set(0, 0, 0);
    const mx = moved.x, my = moved.y, mz = moved.z;
    const fold = this.fold = mix(this.fold || 0, s.flying ? sstep((v - 12) / 34) : sstep((v - 9) / 14) * 0.45, ease(5, dt));
    this.spinA += dt * (0.1 + this.flare * 2.5 + this.haloK * 0.4);
    const t = this.t;
    let nShield = 0; for (const R of this.rays) if (R.job === 'shield') nShield++;
    let k = 0;
    for (const R of this.rays) {
      R.t += dt;
      if (R.job === 'home' || R.job === 'back') {
        const a = R.i / N * TAU + this.spinA * (1 - fold), sn = Math.sin(a), cs = Math.cos(a), breath = Math.sin(t * 1.3 + R.i * 1.7) * 0.012 + this.flare * 0.14;
        // open: a sunburst behind the head. folded: laid back along the body, like closed wings
        const open = _a.copy(C).addScaledVector(_b, 0.25 * S).addScaledVector(_u, cs * (0.27 + breath) * S).addScaledVector(_r, sn * (0.27 + breath) * S);
        const shut = _v.copy(C).addScaledVector(_b, (0.24 + 0.05 * Math.abs(cs)) * S).addScaledVector(_u, (-0.06 - 0.09 * (R.i % 3)) * S).addScaledVector(_r, sn * 0.3 * S);
        open.lerp(shut, fold);
        const dir = _d.copy(_u).multiplyScalar(cs).addScaledVector(_r, sn).addScaledVector(_b, 0.16);
        dir.lerp(_s.copy(_u).multiplyScalar(-1).addScaledVector(_r, sn * 0.42).addScaledVector(_b, 0.2), fold).normalize();
        // the flat of the petal faces along the back
        _s.copy(_b).addScaledVector(dir, -_b.dot(dir)).normalize(); _v.crossVectors(dir, _s); _q.setFromRotationMatrix(_m.makeBasis(_v, dir, _s));
        if (R.fresh || jump && R.job === 'home') { R.p.copy(open); R.q.copy(_q); R.fresh = false; }
        else if (R.job === 'home') { R.p.x += mx; R.p.y += my; R.p.z += mz; R.p.lerp(open, ease(16, dt)); R.q.slerp(_q, ease(14, dt)); }
        else { // flying back: point first, then swing round into its place
          R.p.x += mx; R.p.y += my; R.p.z += mz; const far = _s.copy(open).sub(R.p), d = far.length(), step = Math.min(d, (18 + 70 * Math.min(1, R.t * 2)) * dt); if (d > 1e-3) R.p.addScaledVector(far, step / d);
          if (d > 1.6) _q.setFromUnitVectors(UP, far.divideScalar(d)); R.q.slerp(_q, ease(12, dt)); if (d < 0.08) R.job = 'home';
        }
        R.stretch = mix(R.stretch, 1, ease(8, dt));
      } else if (R.job === 'shield') {
        const a = k++ / Math.max(1, nShield) * TAU + t * 2.6, rad = 1.25 * S, tilt = Math.sin(a * 2 + t) * 0.25;
        _a.copy(this.root.position); _a.y += 1.05 * S; _a.x += Math.cos(a) * rad; _a.z += Math.sin(a) * rad; _a.y += tilt - 0.4;
        _q.setFromUnitVectors(UP, _d.set(-Math.sin(a) * 0.35, 1, Math.cos(a) * 0.35).normalize()); _q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, -a + Math.PI / 2));
        R.p.x += mx; R.p.y += my; R.p.z += mz; R.p.lerp(_a, ease(13, dt)); R.q.slerp(_q, ease(13, dt)); R.stretch = mix(R.stretch, 1.7, ease(8, dt));
      }
      _m.compose(R.p, R.q, _s.set(S, S * R.len * R.stretch, S)); this.rayMesh.setMatrixAt(R.i, _m); this.veinMesh.setMatrixAt(R.i, _m);
    }
    this.rayMesh.instanceMatrix.needsUpdate = this.veinMesh.instanceMatrix.needsUpdate = true;
    const g = 1 + this.flare * 1.6 + this.haloK * 0.5 + Math.sin(t * 1.3) * 0.1; this.veinMat.color.setRGB(3 * g, 1.35 * g, 0.55 * g);
  }
}

const RAY_DMG = 32;
// The powers. g: { scene, fx, sfx, vox, player, game, chest(), aim(), robot(), foes(), rayHit(T, p, dir, dmg), rebuild(), debris,
// banner, shake(k), slow(t), wardPush(c, r) }
export class ClaudeArts {
  constructor(g) {
    this.g = g; this.rayCool = 0; this.haloT = 0; this.haloCool = 0; this.mend = null; this.mendCool = 0; this.foreCool = 0; this.evadeT = 0; this.hitK = 0;
    this.shell = new THREE.Mesh(new THREE.SphereGeometry(1.75, 40, 24), new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uK: { value: 0 }, uHit: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vP = position; vec4 w = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }',
      fragmentShader: `uniform float uT, uK, uHit; varying vec3 vN, vV, vP;
        void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0), a = atan(vP.x, vP.z);
          float rays = pow(0.5 + 0.5 * cos(a * 12.0 + uT * 1.5), 12.0) * (0.35 + 0.65 * f);
          gl_FragColor = vec4(vec3(1.0, 0.5, 0.2) * (f * 0.75 + rays * 0.1 + uHit * (0.12 + f)) * uK, 1.0); }`,
    }));
    this.shell.userData.noOutline = true; this.shell.visible = false; g.scene.add(this.shell);
  }
  get on() { return this.g.robot().kit?.id === 'claude'; }
  get haloOn() { return this.haloT > 0; }
  get out() { return this.on ? this.g.robot().rays.filter((R) => R.job === 'lance').length : 0; }
  _free() { return this.g.robot().rays.filter((R) => R.job === 'home' || R.job === 'back'); }

  // ---------------------------------------------------------------- 1: rays
  rays() {
    const g = this.g, B = g.robot(), free = this._free();
    if (this.rayCool > 0 || !free.length) { g.banner('RAYS', this.rayCool > 0 ? `returning · ${Math.ceil(this.rayCool)}s` : 'all busy', 0.7); return; }
    const plan = this.share(free.length), at = g.aim().clone(), c = g.chest();
    this.rayCool = 2.6; B.castK = 1; B.flare = 1;
    free.forEach((R, i) => {
      R.job = 'lance'; R.t = -i * 0.03; R.T = plan[i] || null; R.at = at; R.near = 1e9;
      // they open outward first, then turn in together
      R.v.copy(R.p).sub(c).normalize().multiplyScalar(17).addScaledVector(UP, 4);
    });
    g.sfx.whoosh(); g.sfx.zap(0.9); g.shake(0.06);
  }
  // Who gets how many: enough rays to finish each enemy, nearest first, and whatever is left into the strongest
  share(n) {
    const c = this.g.chest(), all = this.g.foes().map((T) => ({ T, p: T.pos(new THREE.Vector3()) })).filter((e) => e.p && e.p.distanceTo(c) < 130);
    let L = all.filter((e) => !e.T.minor); if (!L.length) L = all; // robots before police and soldiers
    if (!L.length) return [];
    L.sort((a, b) => a.p.distanceTo(c) - b.p.distanceTo(c));
    const out = [], need = L.map((e) => clamp(Math.ceil((e.T.ref.hp ?? 30) / (e.T.kind === 'dummy' ? 15 : RAY_DMG)), 1, N)), got = L.map(() => 0); L.forEach((e, i) => { if (e.T.ref.v?.invulnerable && L.length > 1) need[i] = 1; }); // no use cutting at what can't fall
    for (let round = 0; out.length < n && round < N; round++) for (let i = 0; i < L.length && out.length < n; i++) if (got[i] < need[i]) { got[i]++; out.push(L[i].T); }
    const worth = (e) => (e.T.ref.v?.invulnerable ? 0 : e.T.ref.hp ?? 0), big = L.reduce((a, b) => (worth(b) > worth(a) ? b : a)).T; while (out.length < n) out.push(big);
    return out;
  }
  _lance(R, dt) {
    const g = this.g; if (R.t < 0) return; // waiting its turn in the fan
    let to = R.T ? R.T.pos(_a) : R.at;
    if (R.T && !to) { R.T = this.share(1)[0] || null; to = R.T?.pos(_a); if (!to) return this._home(R); } // its target fell: help with another
    const d = R.p.distanceTo(to), want = _d.copy(to).sub(R.p).divideScalar(d || 1), sp = 30 + Math.min(1, R.t * 1.8) * 75;
    // look ahead, and climb over whatever is in the way
    if (d > 3) { const look = Math.min(d - 1.5, 9), hit = g.vox.raycast(R.p, want, look); if (hit) want.addScaledVector(UP, 1.9).normalize(); }
    R.v.lerp(want.multiplyScalar(sp), ease(R.t < 0.16 ? 2 : 6 + R.t * 9, dt));
    const step = R.v.length() * dt, dir = _v.copy(R.v).normalize();
    if (d <= (R.T ? 0.7 + Math.min(1.5, (R.T.r || 0) * 0.5) : 0.6) + step) {
      const p = to.clone(), n = dir.clone(); if (R.T) g.rayHit(R.T, p, n, RAY_DMG);
      for (let i = 0; i < 7; i++) g.fx.sparks.emit(p, _s.copy(n).multiplyScalar(-6).add(_a.set(rnd(12), rnd(12), rnd(12))), EMBER, 0.2 + Math.random() * 0.2, 0.7, 0.025);
      if (R.T) { g.fx.wave(p, 1.3, 0.2, new THREE.Color(2.4, 1, 0.4)); g.sfx.punch(0.35); }
      return this._home(R);
    }
    const next = _s.copy(R.p).addScaledVector(R.v, dt);
    if (next.y < 0.3 && to.y > 0.3) { next.y = 0.3; R.v.y = Math.abs(R.v.y) * 0.3; }
    if (g.vox.solidAt(next.x, next.y, next.z)) { R.v.y = Math.max(R.v.y, 0) + 26; next.copy(R.p); next.y += 26 * dt; } // slides up the wall, never through it
    R.p.copy(next); R.q.slerp(_q.setFromUnitVectors(UP, dir), ease(20, dt)); R.stretch = mix(R.stretch, 1.9, ease(10, dt));
    if (Math.random() < 0.8) g.fx.sparks.emit(R.p, _a.copy(R.v).multiplyScalar(0.12), EMBER, 0.22, 0, 0.03);
    if (R.t > 4.5) this._home(R);
  }
  _home(R) { R.job = 'back'; R.t = 0; R.T = null; }

  // ---------------------------------------------------------------- 2: corona
  corona() {
    const g = this.g, B = g.robot();
    if (this.haloT > 0) { this.haloT = 0; return; }
    if (this.haloCool > 0) { g.banner('CORONA', `recharging · ${Math.ceil(this.haloCool)}s`, 0.8); return; }
    this.haloT = 6; this.haloCool = 15; B.flare = 0.6;
    // six rays, called in from whatever they were doing if need be
    [...B.rays].sort((a, b) => (a.job === 'home' ? 0 : a.job === 'back' ? 1 : 2) - (b.job === 'home' ? 0 : b.job === 'back' ? 1 : 2)).slice(0, 6).forEach((R) => { R.job = 'shield'; R.t = 0; R.T = null; });
    g.sfx.clang(); g.fx.wave(g.chest(), 3.6, 0.3, new THREE.Color(2.4, 1.1, 0.4)); g.shake(0.08);
  }
  soak(d) { this.haloT = Math.max(0, this.haloT - d * 0.015); this.hitK = 1; for (let i = 0; i < 4; i++) this.g.fx.sparks.emit(_v.copy(this.g.chest()).add(_a.set(rnd(2.4), rnd(2.4), rnd(2.4))), _s.set(rnd(8), rnd(8), rnd(8)), EMBER, 0.3, 0.4, 0.03); }

  // ---------------------------------------------------------------- 3: restore
  restore() {
    const g = this.g, free = this._free();
    if (this.mend) { this._stopMend(); return; }
    if (this.mendCool > 0) { g.banner('RESTORE', `recharging · ${Math.ceil(this.mendCool)}s`, 0.8); return; }
    const J = g.rebuild().claim(g.player.pos, 110);
    if (!J) { g.banner('RESTORE', 'nothing broken nearby', 1); return; }
    if (!free.length) { g.rebuild().giveBack(J); g.banner('RESTORE', 'all rays busy', 0.8); return; }
    for (const R of free) { R.job = 'mend'; R.t = 0; R.goal = null; }
    this.mend = Object.assign(J, { k: 0, t: 0, acc: 0, n0: J.list.length, wait: 0 }); this.mendCool = 6;
    g.robot().flare = 0.8; g.sfx.whoosh(); g.banner('RESTORE', `${J.list.length.toLocaleString()} blocks to put back`, 1.2);
  }
  _stopMend() { const M = this.mend; if (!M) return; this.mend = null; const left = M.list.slice(M.k); if (left.length) this.g.rebuild().giveBack({ b: M.b, list: left }); if (this.on) for (const R of this.g.robot().rays) if (R.job === 'mend') this._home(R); }
  _updateMend(dt) {
    const g = this.g, M = this.mend; if (!M) return;
    const RB = g.rebuild(), rays = g.robot().rays.filter((R) => R.job === 'mend'), vox = g.vox, pl = g.player.pos;
    M.t += dt;
    // stop if every ray was called away, or you have left it behind
    if (!rays.length || M.t > 9 || Math.hypot(pl.x - M.at.x, pl.z - M.at.z) > 170) { this._stopMend(); return; }
    const there = rays.filter((R) => R.goal && R.p.distanceTo(R.goal) < 4).length;
    M.acc += dt * there * 62; let n = Math.floor(M.acc); M.acc -= n;
    while (n-- > 0 && M.k < M.list.length) {
      const e = M.list[M.k]; const [x, y, z] = vox.decode(e.i); vox.center(x, y, z, _v);
      if (Math.abs(_v.x - pl.x) < 0.9 && Math.abs(_v.z - pl.z) < 0.9 && _v.y > pl.y - 0.4 && _v.y < pl.y + 2.4) { // never wall yourself in: leave these for later
        if (++M.wait > 400) { this._stopMend(); return; } M.list.push(...M.list.splice(M.k, 1)); continue;
      }
      M.k++; RB.put(M.b, e);
      if (Math.random() < 0.1) g.fx.sparks.emit(_v, _s.set(rnd(3), 1 + Math.random() * 2, rnd(3)), PALE, 0.45, 0.6, 0.02);
    }
    rays.forEach((R, i) => { // each ray hangs just outside the blocks it is placing, point toward them
      const e = M.list[Math.min(M.list.length - 1, M.k + i * 6)]; if (!e) return;
      const [x, y, z] = vox.decode(e.i); vox.center(x, y, z, _v); _d.copy(_v).sub(M.at).setY(0); if (_d.lengthSq() < 0.01) _d.set(1, 0, 0); _d.normalize();
      const a = i / rays.length * TAU + M.t; R.goal = (R.goal || new THREE.Vector3()).copy(_v).addScaledVector(_d, 1.5).add(_a.set(Math.cos(a) * 0.6, 0.8 + Math.sin(a) * 0.5, Math.sin(a) * 0.6));
      const far = _a.copy(R.goal).sub(R.p), dd = far.length(); R.p.addScaledVector(far, Math.min(1, Math.min(dd * 9, 85) * dt / (dd || 1)));
      _q.setFromUnitVectors(UP, dd > 4 ? far.divideScalar(dd) : _s.copy(_v).sub(R.p).normalize()); R.q.slerp(_q, ease(12, dt)); R.stretch = mix(R.stretch, 1.3, ease(6, dt));
      if (dd < 4 && Math.random() < 0.25) g.fx.sparks.emit(R.p, _s.copy(_v).sub(R.p).multiplyScalar(5), EMBER, 0.18, 0, 0.03);
    });
    if (M.k >= M.list.length) {
      const at = M.at.clone(); RB.clearRubble(M);
      const next = M.t < 5 ? RB.claim(pl, 110) : null; // time left: on to the next one
      if (next) { this.mend = Object.assign(next, { k: 0, t: M.t, acc: 0, n0: next.list.length, wait: 0, done: (M.done || 0) + M.n0 }); g.fx.wave(at.setY(2), 6, 0.5, new THREE.Color(1.6, 0.8, 0.35)); return; }
      this.mend = null; for (const R of rays) this._home(R); g.fx.wave(at.setY(2), 9, 0.6, new THREE.Color(1.6, 0.8, 0.35)); g.sfx.clang(); g.banner('RESTORED', `${((M.done || 0) + M.n0).toLocaleString()} blocks back in place`, 1.4);
    }
  }

  // ---------------------------------------------------------------- foresight
  // A blow is about to land. True when it has been stepped round (or the last one still is).
  foresee(strength, dir = null) {
    if (!this.on) return false;
    if (this.evadeT > 0) return true;
    if (this.foreCool > 0 || strength < 5 || this.g.game().invuln > 0) return false;
    const g = this.g, p = g.player, B = g.robot(), c = g.chest();
    this.foreCool = 5; this.evadeT = 0.55; B.flare = 1;
    // to whichever side is open, square to the blow
    const f = dir && Math.hypot(dir.x, dir.z) > 0.01 ? _d.set(dir.x, 0, dir.z).normalize() : _d.set(Math.sin(p.camYaw), 0, Math.cos(p.camYaw)), side = new THREE.Vector3(f.z, 0, -f.x); if (Math.random() < 0.5) side.negate();
    if (g.vox.raycast(c, side, 6)) side.negate();
    p.vel.x = side.x * 15; p.vel.z = side.z * 15; p.stun = 0; if (!p.flying && p.grounded) { p.vel.y = 3.5; p.grounded = false; }
    const lr = side.x * Math.cos(p.yaw) - side.z * Math.sin(p.yaw) > 0 ? -1 : 1;
    if (p.flying) { B.att.roll = 0; B.att.rollV = -lr * TAU; } else B.spin = { axis: 'y', ang: lr * TAU, twist: 0, t: 0, dur: 0.5, style: 'turn' };
    for (let i = 0; i < 26; i++) g.fx.sparks.emit(_v.copy(c).add(_a.set(rnd(0.7), rnd(1.9) - 0.4, rnd(0.7))), _s.copy(side).multiplyScalar(-2).add(_a.set(rnd(1), rnd(1), rnd(1))), EMBER, 0.45, 0, 0.03); // where it was a moment ago
    g.slow(0.3); g.sfx.whoosh();
    return true;
  }

  update(dt, frozen) {
    const g = this.g, on = this.on;
    for (const k of ['rayCool', 'haloCool', 'mendCool', 'foreCool', 'evadeT']) this[k] = Math.max(0, this[k] - dt);
    this.hitK = Math.max(0, this.hitK - dt * 4);
    if (!on) { if (this.mend || this.haloT > 0) this.clear(); this.shell.visible = false; return; }
    const B = g.robot(); this.haloT = Math.max(0, this.haloT - dt);
    B.halo = this.haloT > 0; B.mending = !!this.mend;
    if (!B.halo) for (const R of B.rays) if (R.job === 'shield') this._home(R);
    const U = this.shell.material.uniforms; U.uK.value = B.haloK; U.uT.value += dt; U.uHit.value = this.hitK; this.shell.visible = B.haloK > 0.02;
    if (this.shell.visible) { this.shell.position.copy(g.player.pos); this.shell.position.y += 1.05; this.shell.scale.setScalar(0.8 + 0.2 * B.haloK); if (B.halo) g.wardPush(g.chest(), 2.4); }
    if (frozen) return;
    for (const R of B.rays) if (R.job === 'lance') this._lance(R, dt);
    this._updateMend(dt);
  }
  clear() { this._stopMend(); this.haloT = 0; this.evadeT = 0; const B = this.g.robot(); if (B.rays) { B.halo = B.mending = false; B.recall(); } this.shell.visible = false; }
}
