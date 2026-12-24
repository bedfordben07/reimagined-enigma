// The animated figure behind every hero and humanoid villain: a design (designs.js) on a skeleton, brought to
// life by springs. Sentinel, the first hero, is the design it wears unless told otherwise.
import * as THREE from 'three';
import { skeleton, figure, skinned } from './body.js?v=1798107675';
import { SENTINEL } from './designs.js?v=1798107675';
import { clamp, mix, sstep, wrap, ease, drift, springTo, stride, footAt, reachLeg, ANKLE } from './motion.js?v=1798107675';

const lerpA = mix;
const _pivot = new THREE.Vector3(), _p2 = new THREE.Vector3(), _axis = new THREE.Vector3(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _foot = { z: 0, y: 0, pitch: 0 }, _leg = [0, 0, 0], X = new THREE.Vector3(1, 0, 0);

export class Robot {
  constructor(design = SENTINEL, look = {}) {
    this.name = 'Sentinel';
    this.eyeColor = new THREE.Color(1, 0.32, 0.08);
    this.eyeIntensity = 5;
    this.laserCore = new THREE.Color(12, 5, 2.2);
    this.laserGlow = new THREE.Color(4, 0.7, 0.1);
    Object.assign(this, look);
    this.design = design;
    this.build();
    this._addHandJets();
    // a pivot between the root and the body, so a heavy hit can send the whole figure tumbling
    this.tumbleG = new THREE.Group();
    this.root.remove(this.body); this.tumbleG.add(this.body); this.root.add(this.tumbleG);
    this.tumbleAxis = new THREE.Vector3(1, 0, 0); this.tumbleAng = 0; this.tumbleVel = 0; this.knock = null;
    this.phase = Math.random(); this.steps = 0; // where in the stride it is, and how many footfalls so far
    this.punchFist = 0;
    this.seed = Math.random() * 50;
    // what the body feels: velocity, acceleration and turning, worked out from how it is moved
    this.m = { yaw: null, vx: 0, vy: 0, vz: 0, aF: 0, aS: 0, aV: 0, turn: 0, boost: 0, brake: 0 };
    // which way it lies in the air (pitch from upright toward prone, bank into turns), and a slower copy the legs follow
    this.att = { p: { x: 0, v: 0 }, b: { x: 0, v: 0 }, lp: { x: 0, v: 0 }, lb: { x: 0, v: 0 }, roll: 0, rollV: 0 };
    this.stance = { [-1]: { x: { x: -0.17, v: 0 }, z: { x: 0.05, v: 0 }, ang: 0, step: 0 }, 1: { x: { x: 0.17, v: 0 }, z: { x: -0.05, v: 0 }, ang: 0, step: 0 } };
    this.plant = 1; this.armSwing = 0; this.gait = stride(0); this.air = 0; this.heroT = 0; this.kneel = 0;
  }

  // Thrusters in the palms: a bright core and a softer outer flame, scaled by thrust each frame.
  _addHandJets() {
    this.handJets = [];
    const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 4.5, 3), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const outerMat = new THREE.MeshBasicMaterial({ color: this.laserGlow.clone().multiplyScalar(0.9), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    // wide at the palm, tapering away along the hand's -Y
    const cg = new THREE.ConeGeometry(0.045, 0.45, 16, 1, true); cg.rotateX(Math.PI); cg.translate(0, -0.225, 0);
    const og = new THREE.ConeGeometry(0.085, 0.7, 16, 1, true); og.rotateX(Math.PI); og.translate(0, -0.35, 0);
    for (const side of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(0, -0.12, 0.0);
      const core = new THREE.Mesh(cg, coreMat), outer = new THREE.Mesh(og, outerMat);
      core.userData.noOutline = outer.userData.noOutline = true;
      g.add(core, outer);
      this.arms[side].hand.add(g);
      this.handJets.push({ g, core, outer, side });
    }
    this.handJetMats = [coreMat, outerMat];
    this.thrust = 0;
  }

  handJetWorld(i, out) { const j = this.handJets[i]; j.g.updateWorldMatrix(true, false); return out.setFromMatrixPosition(j.g.matrixWorld); }
  handJetDir(i, out) { const j = this.handJets[i]; j.g.updateWorldMatrix(true, false); return out.set(0, -1, 0).transformDirection(j.g.matrixWorld); }

  // Put the design on a skeleton of its own. The skin and armour are shared with everyone else in that design.
  build() {
    const G = this.design, K = skeleton(G.dims);
    this.K = K; this.root = new THREE.Group(); this.root.add(K.body);
    for (const k of ['body', 'spine', 'chest', 'neck', 'head', 'arms', 'legs', 'cape']) this[k] = K[k];
    this.mats = G.mats();
    this.eyeMat = this.mats.eye; this.glowMat = this.mats.glow;
    this.skins = skinned(figure(G), this.mats, K.list, this.root);
    this.eyes = G.eyes.map((p) => { const o = new THREE.Object3D(); o.position.fromArray(p); this.head.add(o); return o; });
    this.jetMat = new THREE.MeshBasicMaterial({ color: this.laserGlow, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const side of [-1, 1]) {
      const jet = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.45, 16, 1, true), this.jetMat);
      jet.rotation.x = Math.PI; jet.position.set(0, -0.33, 0.02); jet.userData.noOutline = true;
      this.legs[side].an.add(jet); this.legs[side].jet = jet;
    }
    if (G.scale) this.root.scale.setScalar(G.scale);
  }

  // Kick a joint's spring (e.g. absorb a landing): positive dy pushes the body down.
  // Recoil when the dummy lands a hit: the body snaps back and twists, the springs bring it round.
  // dir: the world direction the hit pushes you. Light hits make the body buckle away from the blow and
  // the limbs fling; heavy ones send the whole figure tumbling end over end until it rights itself.
  hitReact(power, dir = null) {
    const yaw = this.root.rotation.y;
    let nx = 0, nz = -1;
    if (dir) {
      const lx = dir.x * Math.cos(yaw) - dir.z * Math.sin(yaw), lz = dir.x * Math.sin(yaw) + dir.z * Math.cos(yaw), h = Math.hypot(lx, lz);
      if (h > 1e-3) { nx = lx / h; nz = lz / h; }
    }
    const k = Math.max(0.2, Math.min(2, power / 30));
    const heavy = power >= 18;
    this.knock = { t: 0, k, nx, nz, heavy, dur: heavy ? 0.9 + k * 0.35 : 0.4 + k * 0.35, seed: Math.random() * 10, phase: 'air', downT: 0, side: Math.random() < 0.5 ? -1 : 1 };
    if (heavy) {
      // spin about the axis across the push: the top goes the way you're shoved
      const ax = new THREE.Vector3(nz, 0, -nx);
      if (this.tumbleVel > 1 && ax.dot(this.tumbleAxis) < 0) this.tumbleVel *= 0.3;
      this.tumbleAxis.copy(ax);
      this.tumbleVel = Math.min(18, Math.max(this.tumbleVel, 0) + 4 + 6 * k);
    }
    if (!this.springs) return;
    const kick = (id, dv) => { const st = this.springs.get(id); if (st) st.v += dv; };
    const kk = Math.min(1.6, power / 15);
    kick(this.body.uuid + 'r' + 'x', 9 * kk * nz); kick(this.body.uuid + 'r' + 'z', -9 * kk * nx);
    kick(this.spine.uuid + 'x', 7 * kk * nz); kick(this.chest.uuid + 'y', (Math.random() - 0.5) * 16 * kk);
    kick(this.head.uuid + 'x', 14 * kk * nz - 4 * kk); kick(this.head.uuid + 'z', -10 * kk * nx);
    kick(this.body.uuid + 'p' + 'y', -2 * kk);
    for (const side of [-1, 1]) { kick(this.arms[side].sh.uuid + 'z', side * 14 * kk); kick(this.arms[side].sh.uuid + 'x', -10 * kk * (0.5 + Math.random())); kick(this.arms[side].el.uuid + 'x', -12 * kk * Math.random()); }
    for (const side of [-1, 1]) kick(this.legs[side].kn.uuid + 'x', 10 * kk * Math.random());
  }

  // Pose layer for being hit (called from animate before the springs run).
  _knockPose(P, s, dt, sstep) {
    const K = this.knock;
    if (K) {
      K.t += dt;
      if (K.heavy && K.phase === 'air' && s.grounded && K.t > 0.12) { K.phase = 'down'; K.downT = 0; this.tumbleVel *= 0.3; }
      if (K.phase === 'down') K.downT += dt;
      const end = K.phase === 'down' ? K.downT > 0.75 : K.t > K.dur && (!K.heavy || s.flying || K.t > K.dur + 1.5);
      if (end) this.knock = null;
    }
    if (this.knock) {
      const fade = K.phase === 'down' ? 1 - sstep((K.downT - 0.35) / 0.4) : 1 - sstep((K.t - K.dur * 0.55) / (K.dur * 0.45));
      const a = fade * Math.min(1.3, K.k + 0.3);
      const bF = K.nz, bS = K.nx;
      const fl = Math.sin(K.t * 13 + K.seed), fl2 = Math.sin(K.t * 10.3 + K.seed * 2), fl3 = Math.sin(K.t * 8.1 + K.seed * 3);
      const mixP = (A, B, w) => { for (const k of Object.keys(B)) A[k] = A[k] + (B[k] - A[k]) * w; };
      const w = Math.min(1, a);
      if (K.phase === 'down') {
        // skid to a stop on a knee and a hand, then push back up
        const u = K.downT;
        const kneel = { sx: -0.9, sy: 0, sz: -0.35, el: -0.3, curl: 0.2 };
        mixP(P.L, kneel, w); mixP(P.R, { sx: -0.2, sy: 0.2, sz: 0.6, el: -0.5, curl: 0.6 }, w);
        P.fk = 1; P.bodyY += (-0.55 * w); P.bodyX += 0.45 * w; P.spineX += 0.3 * w; P.headX -= 0.3 * w;
        P.lHip += 1.2 * w; P.lKn += 1.5 * w; P.rHip += 0.2 * w; P.rKn += 1.9 * w; P.lAn -= 0.3 * w; P.rAn += 0.4 * w;
        P.chestY += K.side * 0.25 * w * Math.max(0, 1 - u * 2);
      } else {
        // buckle away from the blow: hips lead, chest and head whip after, arms and legs fly loose
        P.bodyX += bF * 0.7 * a; P.bodyZ += -bS * 0.6 * a; P.spineX += bF * 0.45 * a; P.chestX += bF * 0.25 * a;
        P.chestY += (K.side * 0.6 + fl3 * 0.25) * a; P.bodyYaw += K.side * 0.3 * a;
        P.headX += bF * 0.7 * a + fl2 * 0.15 * a; P.headZ += -bS * 0.6 * a + fl * 0.12 * a;
        mixP(P.L, { sx: -0.5 + bF * 1.3 + fl * 0.55, sy: -0.4, sz: -1.35 - fl2 * 0.35, el: -0.5 + fl3 * 0.45, curl: 0.15 }, w);
        mixP(P.R, { sx: -0.5 + bF * 1.3 - fl2 * 0.55, sy: 0.4, sz: 1.35 + fl3 * 0.35, el: -0.6 - fl * 0.45, curl: 0.15 }, w);
        if (s.grounded && !s.flying) {
          // stagger: knees give, hips drop, a foot slides back
          P.bodyY -= 0.22 * a; P.lKn += 0.6 * a; P.rKn += 0.45 * a; P.lHip += (0.35 - bF * 0.4) * a; P.rHip += (-0.15 - bF * 0.3) * a;
        } else {
          P.lHip += (0.6 + fl * 0.5) * w; P.rHip += (0.15 - fl2 * 0.6) * w; P.lKn += (1.0 + fl3 * 0.4) * w; P.rKn += (0.55 + fl * 0.5) * w;
          P.lHipZ += 0.3 * w; P.rHipZ -= 0.3 * w; P.lAn += 0.4 * w; P.rAn += 0.3 * w;
        }
      }
    }
    // tumble: spin while airborne, then right yourself (a quick flip back upright with the thrusters,
    // or a hard stop on the ground)
    const K2 = this.knock;
    const spinning = K2 && K2.heavy && K2.phase === 'air' && K2.t < K2.dur * 0.7 && !s.grounded;
    if (spinning) { this.tumbleAng += this.tumbleVel * dt; this.tumbleVel *= Math.exp(-0.5 * dt); }
    else if (this.tumbleAng !== 0 || this.tumbleVel !== 0) {
      const target = Math.round(this.tumbleAng / (Math.PI * 2)) * Math.PI * 2;
      const wv = s.grounded ? 16 : 9, z = 0.7;
      const n = Math.max(1, Math.ceil(dt * wv / 0.25)), h = dt / n;
      for (let i = 0; i < n; i++) { this.tumbleVel += (wv * wv * (target - this.tumbleAng) - 2 * z * wv * this.tumbleVel) * h; this.tumbleAng += this.tumbleVel * h; }
      if (Math.abs(this.tumbleAng - target) < 1e-3 && Math.abs(this.tumbleVel) < 1e-2) { this.tumbleAng = 0; this.tumbleVel = 0; }
    }
    return !!this.knock;
  }

  land(speed) {
    if (!this.springs) return;
    const k = Math.min(1, speed / 30);
    if (speed > 22) this.heroT = 1; // down on one knee and a hand
    const by = this.springs.get(this.body.uuid + 'p' + 'y'); if (by) by.v -= 1.2 + 4.5 * k;
    for (const side of [-1, 1]) {
      const kn = this.springs.get(this.legs[side].kn.uuid + 'x'); if (kn) kn.v += 4 + 8 * k;
      const hp = this.springs.get(this.legs[side].hip.uuid + 'x'); if (hp) hp.v -= 2 + 5 * k;
    }
    const sx = this.springs.get(this.spine.uuid + 'x'); if (sx) sx.v += 1.5 + 4 * k;
  }

  handWorld(side, out) {
    const h = this.arms[side].hand;
    h.updateWorldMatrix(true, false);
    return out.set(0, -0.1, 0).applyMatrix4(h.matrixWorld);
  }

  eyeWorld(i, out) { i %= this.eyes.length; this.eyes[i].updateWorldMatrix(true, false); return out.setFromMatrixPosition(this.eyes[i].matrixWorld); }

  // A cloak hangs straight down however far the body tips, streams back with speed, lifts when falling and
  // swings wide in a turn. Each hinge follows the one above it a little later, so waves run down the cloth.
  _drape(s) {
    const S = this.root.scale.x, sp = Math.max(0, s.fwdSpeed || 0) / S, t = this.t / Math.sqrt(S), side = (s.sideSpeed || 0) / S;
    const want = Math.min(1.25, 0.06 + sp * (s.flying ? 0.045 : 0.03) + Math.max(0, -(s.vSpeed || 0) / S) * 0.03 + Math.abs(side) * 0.01);
    const k = this.cloakSwing = mix(this.cloakSwing || 0, want, ease(5, s.dt));
    const lean = this.att.p.x + this.body.rotation.x + this.spine.rotation.x + this.chest.rotation.x, st = this.clothS || (this.clothS = this.cape.map(() => ({ x: 0, y: 0 })));
    let ax = k * 0.9 - clamp(lean, -0.1, 1.2), az = clamp(-this.att.b.x * 0.45 - this.m.aS * 0.006 / S, -0.5, 0.5);
    this.cape.forEach((h, i) => {
      const c = st[i], r = ease(9 - i * 1.5, s.dt); c.x += (ax - c.x) * r; c.y += (az - c.y) * r;
      const amp = 0.04 + k * 0.08;
      h.rotation.x = c.x + Math.sin(t * (3 + Math.min(40, sp) * 0.15) - i * 0.9) * amp;
      h.rotation.z = c.y * (i ? 0.45 : 1) + Math.sin(t * 1.7 - i) * 0.015;
      ax = k * 0.2 + (ax - c.x) * 0.3; az = c.y;
    });
  }

  // Work out what the body feels from how it is being moved, so everyone leans, banks and brakes alike.
  _sense(s, dt) {
    const M = this.m, yaw = this.root.rotation.y, cy = Math.cos(yaw), sy = Math.sin(yaw), f = s.fwdSpeed || 0, d = s.sideSpeed || 0;
    const vx = f * sy + d * cy, vz = f * cy - d * sy, vy = s.vSpeed || 0;
    if (M.yaw === null) Object.assign(M, { yaw, vx, vy, vz });
    M.dyaw = wrap(yaw - M.yaw);
    if (dt > 0) {
      const cap = (x) => clamp(x / dt, -160, 160), ax = cap(vx - M.vx), az = cap(vz - M.vz), k = ease(9, dt);
      M.aF += (ax * sy + az * cy - M.aF) * k; M.aS += (ax * cy - az * sy - M.aS) * k; M.aV += (cap(vy - M.vy) - M.aV) * k;
      M.turn += (clamp(M.dyaw / dt, -9, 9) - M.turn) * k;
    }
    M.yaw = yaw; M.vx = vx; M.vy = vy; M.vz = vz;
    return M;
  }

  // How the whole figure lies in the air. It leads with the head: upright when hovering, tipping toward the
  // line of flight as speed builds, up on a climb, over on a dive, and rolling into turns.
  _attitude(s, dt, busy) {
    const M = this.m, A = this.att, f = s.fwdSpeed || 0, vy = s.vSpeed || 0, h = Math.hypot(f, s.sideSpeed || 0), v = Math.hypot(h, vy);
    let pitch = 0, bank = 0, w = 6;
    if (s.flying && !this.rider) {
      const tilt = sstep(v / 26) * (0.7 + 0.24 * sstep((v - 30) / 40)) * (1 - 0.6 * busy) * (1 - 0.75 * M.brake);
      let line = v > 0.1 ? Math.atan2(Math.max(0, f), vy) : 0; // the angle from straight up to the way it is going
      if (vy < 0) line = mix(0.12, line, Math.max(sstep(Math.max(0, f) / Math.max(1, -vy) * 1.4), sstep((v - 42) / 25))); // sinking slowly: feet first
      pitch = mix(tilt, sstep(v / 24) * 0.93 * (1 - 0.5 * busy), sstep((line - 1.7) / 0.8)) * line + clamp(M.aF / 45, -0.75, 0.32) * (1 - 0.5 * busy) + Math.min(0, f) * 0.012;
      bank = clamp(-M.aS / 30, -1.15, 1.15) * sstep(v / 9) * (1 - 0.5 * busy) - clamp((s.sideSpeed || 0) / 40, -0.35, 0.35);
      // flying on into a boost with a sidestep: one clean barrel roll
      if (s.boost && !this.wasBoost && Math.abs(s.strafe || 0) > 0.5 && v > 12) A.rollV = Math.sign(s.strafe) * Math.PI * 2;
    } else {
      w = s.grounded ? 13 : 8;
      if (this.lean) { w = 11; pitch = this.lean[0]; bank = this.lean[1]; } // on a wall
      else if (!s.grounded && !this.rider) { pitch = sstep(h / 34) * 0.4 + clamp(M.aF / 90, -0.2, 0.2); bank = clamp(-M.aS / 60, -0.3, 0.3); }
    }
    this.wasBoost = !!s.boost;
    springTo(A.p, pitch, w, 0.85, dt); springTo(A.b, bank, w * 1.05, 0.8, dt);
    springTo(A.lp, A.p.x, 5.5, 0.6, dt); springTo(A.lb, A.b.x, 5, 0.6, dt);
    if (A.rollV) { // runs 0 -> 1, eased at both ends
      A.roll += dt / 0.75; if (A.roll >= 1 || !s.flying) { A.roll = 0; A.rollV = 0; }
    }
    const t = this.t + this.seed;
    // rolls are about the line of flight; a hover drifts gently on the air
    _axis.set(0, Math.cos(A.p.x), Math.sin(A.p.x)).lerp(_p2.set(0, 0, 1), 1 - sstep(v / 26)).normalize();
    if (_axis.z < 0.2) _axis.z = 0.2; _axis.normalize();
    _qa.setFromAxisAngle(_axis, A.b.x + A.rollV * sstep(A.roll)).multiply(_qb.setFromAxisAngle(X, A.p.x));
    this.air = mix(this.air, s.flying && !this.rider ? 1 : 0, ease(4, dt));
    const calm = this.air * (1 - 0.75 * sstep(v / 20));
    const q = this.tumbleG.quaternion.setFromAxisAngle(this.tumbleAxis, this.tumbleAng), F = this.spin;
    let mid = 1.05;
    if (F) { // a flip, roll, cartwheel or twist: all the way round about the middle of the body, quickest at the top
      F.t += dt / F.dur;
      if (F.t >= 1) this.spin = null;
      else { const e = mix(F.t, sstep(F.t), 0.55); q.multiply(_qb.setFromAxisAngle(_axis.set(F.axis === 'x' ? 1 : 0, F.axis === 'y' ? 1 : 0, F.axis === 'z' ? 1 : 0), F.ang * e)); if (F.twist) q.multiply(_qb.setFromAxisAngle(_axis.set(0, 1, 0), F.twist * e)); if (F.style === 'roll') mid = 0.5; }
    }
    q.multiply(_qa); _pivot.set(0, mid, 0);
    this.tumbleG.position.copy(_pivot).sub(_p2.copy(_pivot).applyQuaternion(q));
    this.tumbleG.position.x += drift(t * 0.7, 1) * 0.09 * calm; this.tumbleG.position.y += drift(t * 1.25, 4) * 0.13 * calm; this.tumbleG.position.z += drift(t * 0.6, 8) * 0.07 * calm;
    return v;
  }

  // Plant the feet: strides that match the ground speed, weight on both feet when still, little steps to
  // follow a turn on the spot. The knees and ankles work themselves out from where the feet have to be.
  _plantFeet(P, s, dt, a) {
    const G = this.gait, M = this.m, S = this.root.scale.x, vN = Math.hypot(s.fwdSpeed || 0, s.sideSpeed || 0) / S;
    if (vN > 0.05) { const k = ease(12, dt); this.dirF = mix(this.dirF ?? 1, (s.fwdSpeed || 0) / S / vN, k); this.dirS = mix(this.dirS ?? 0, (s.sideSpeed || 0) / S / vN, k); }
    const F = this.dirF ?? 1, D = this.dirS ?? 0, body = this.body;
    const other = { [-1]: 1, 1: -1 }, base = P.deck || 0;
    for (const side of [-1, 1]) {
      const leg = this.legs[side], st = this.stance[side], at = side < 0 ? P.fl : P.fr;
      springTo(st.x, at[0], 15, 0.85, dt); springTo(st.z, at[1], 15, 0.85, dt);
      // turning on the spot: the foot stays where it is on the ground until it has to step round
      st.ang = P.deck ? 0 : clamp(st.ang - M.dyaw, -1.1, 1.1) * (1 - ease(8, dt) * a);
      if (st.step > 0) { st.step -= dt / 0.26; st.ang *= Math.exp(-12 * dt); }
      else if (Math.abs(st.ang) > 0.38 && this.stance[other[side]].step <= 0 && a < 0.4) st.step = 1;
      const c = Math.cos(st.ang), n = Math.sin(st.ang), sx = st.x.x * c + st.z.x * n, sz = st.z.x * c - st.x.x * n;
      const lift = Math.min(0.12, Math.hypot(st.x.v, st.z.v) * 0.04) + (st.step > 0 ? Math.sin(Math.PI * clamp(st.step, 0, 1)) * 0.09 : 0);
      const f = footAt(this.phase + (side < 0 ? 0 : 0.5), G, _foot);
      const pitch = mix(at[2] || 0, f.pitch * F, a), along = f.z * F - 0.05 * G.sprint, track = 0.095 * side * (1 - 0.35 * G.run);
      const x = mix(sx, track + f.z * D, a), z = mix(sz, along, a), y = mix(lift * (P.deck ? 0 : 1), f.y, a);
      // the ankle turns about the ball of the foot or the heel, whichever is down
      const pv = pitch > 0 ? 0.13 : -0.05, cp = Math.cos(pitch), sp = Math.sin(pitch);
      _p2.set(x, base + y + ANKLE * cp + pv * sp, z + pv - pv * cp + ANKLE * sp);
      reachLeg(body, leg.hip, _p2, _leg);
      const w = this.plant * (P.fk ? 0 : 1), hip = leg.hip.rotation, kn = leg.kn.rotation, an = leg.an.rotation;
      hip.x = mix(hip.x, _leg[0], w); hip.z = mix(hip.z, _leg[1], w); kn.x = mix(kn.x, _leg[2], w);
      an.x = mix(an.x, clamp(pitch - body.rotation.x - _leg[0] - _leg[2], -0.95, 1.1), w);
      an.z = mix(an.z, clamp(-_leg[1] - body.rotation.z, -0.4, 0.4), w);
      an.y = mix(0, P.deck ? 0 : clamp(st.ang + side * 0.16 * (1 - a) - body.rotation.y * (1 - a), -0.7, 0.7), w);
    }
  }

  // Procedural animation. s: {dt, flying, grounded, hSpeed, fwdSpeed, sideSpeed, vSpeed, boost, strafe, aimPitch,
  // aimYawRel, charge (0..1+), punchT (1 -> 0), holding, throwWind (0 -> 1), throwT (1 -> 0), laser}
  // Three layers: a pose for what the body is doing, springs that carry it there, and on top the rhythm of
  // the stride and the feet on the ground, which have to be exact.
  animate(s) {
    const dt = s.dt;
    this.t = (this.t || 0) + dt;
    const t = this.t, tn = t + this.seed;
    this.lookOff = 0;
    const M = this._sense(s, dt), S = this.root.scale.x, att = this.att;
    const attacking = s.charge > 0 || s.punchT > 0 || s.laser || s.tk || s.clapT > 0 || s.throwWind > 0;
    this.busy = mix(this.busy || 0, attacking ? 1 : 0, ease(8, dt));
    const v3 = this._attitude(s, dt, this.busy), lie = att.p.x;
    const dP = clamp(att.p.x - att.lp.x, -0.8, 0.8), dB = clamp(att.b.x - att.lb.x, -0.8, 0.8); // how far the legs are behind the body
    // pose targets
    const P = {
      bodyY: 1.15, bodyX: 0, bodyZ: 0, bodyYaw: 0, spineX: 0, spineY: 0, spineZ: 0, chestY: 0, chestX: 0, chestZ: 0, headX: 0, headY: 0, headZ: 0,
      L: { sx: 0.05, sy: 0, sz: -0.1, el: -0.15, curl: 0.25 }, R: { sx: 0.05, sy: 0, sz: 0.1, el: -0.15, curl: 0.25 },
      lHip: 0, rHip: 0, lHipZ: 0, rHipZ: 0, lKn: 0.05, rKn: 0.05, lAn: 0, rAn: 0, legZ: 0,
      fl: [-0.17, 0.05, 0], fr: [0.17, -0.05, 0], fk: 0, deck: 0, // where the feet stand: x, z, pitch
    };
    const blendArm = (A, B, k) => { for (const key of ['sx', 'sy', 'sz', 'el', 'curl']) A[key] = mix(A[key], B[key], k); };
    let quick = 1, jet = 0, stride01 = 0;

    if (s.flying) {
      const f = clamp((s.fwdSpeed || 0) / 90, 0, 1), up = v3 > 0.5 ? (s.vSpeed || 0) / v3 : 0;
      const cruise = sstep(v3 / 22), fast = sstep((v3 - 28) / 32);
      M.brake = mix(M.brake, clamp(-M.aF / 38 - 0.15, 0, 1), ease(7, dt));
      M.boost = mix(M.boost, s.boost ? sstep((v3 - 34) / 25) : 0, ease(5, dt));
      const climb = cruise * sstep(up), sink = sstep(-up * 1.5) * (1 - fast) * (1 - 0.6 * sstep((s.fwdSpeed || 0) / 14)), n1 = drift(tn * 0.9), n2 = drift(tn * 0.75, 5), n3 = drift(tn * 1.1, 9);
      // hovering: at ease on the air, one knee drawn up, arms floating out from the sides
      P.spineX = -0.04 + n1 * 0.03; P.chestX = -0.07 + n3 * 0.03; P.bodyZ = n2 * 0.04; P.spineZ = -n2 * 0.05; P.chestY = n1 * 0.05;
      P.L = { sx: -0.18 + n1 * 0.12, sy: -0.2, sz: -0.52 - n3 * 0.08, el: -0.5 + n2 * 0.1, curl: 0.12 }; P.R = { sx: -0.1 + n2 * 0.12, sy: 0.2, sz: 0.46 + n1 * 0.08, el: -0.58 + n3 * 0.1, curl: 0.16 };
      P.lHip = 0.06 + n2 * 0.06; P.rHip = 0.34 + n1 * 0.07; P.lKn = 0.24 + n3 * 0.08; P.rKn = 0.88 + n2 * 0.1; P.lAn = 0.5; P.rAn = 0.62; P.headX = -0.02;
      // travelling: a long line from the crown to the toes with a gentle arch in the back, arms trailing in the wind
      const flut = Math.sin(tn * (5 + fast * 4)) * 0.03 * fast, g = cruise * (0.05 + 0.03 * fast);
      blendArm(P.L, { sx: mix(0.42, 0.16, fast) + n1 * g, sy: -0.15, sz: mix(-0.42, -0.17, fast) - n3 * g, el: mix(-0.32, -0.14, fast) + n2 * g, curl: 0.3 }, cruise);
      blendArm(P.R, { sx: mix(0.34, 0.16, fast) + n2 * g, sy: 0.15, sz: mix(0.42, 0.17, fast) + n1 * g, el: mix(-0.38, -0.14, fast) + n3 * g, curl: 0.3 }, cruise);
      const leg = { lHip: -0.1 + flut, rHip: mix(0.12, -0.06, fast) - flut, lKn: mix(0.2, 0.1, fast) + flut, rKn: mix(0.6, 0.16, fast) - flut, lAn: 0.85, rAn: 0.85, spineX: -0.1 - 0.08 * fast, chestX: -0.12 - 0.08 * fast, lHipZ: mix(0.05, -0.02, fast), rHipZ: mix(-0.05, 0.02, fast) };
      for (const k in leg) P[k] = mix(P[k], leg[k], cruise);
      // climbing: stretched tall, one arm ahead of the other; sinking: legs hang and feel for the ground, arms out for balance
      if (climb > 0.01) { P.rKn = mix(P.rKn, 0.32, climb); P.rHip = mix(P.rHip, 0.16, climb); P.chestX -= 0.06 * climb; }
      if (sink > 0.01) { blendArm(P.L, { sx: -0.25, sy: -0.2, sz: -0.95 - n1 * 0.1, el: -0.4, curl: 0.05 }, sink * 0.8); blendArm(P.R, { sx: -0.15, sy: 0.2, sz: 0.9 + n2 * 0.1, el: -0.45, curl: 0.05 }, sink * 0.8); P.lHip = mix(P.lHip, 0.24, sink); P.rHip = mix(P.rHip, 0.5, sink); P.lKn = mix(P.lKn, 0.42, sink); P.rKn = mix(P.rKn, 0.85, sink); P.lAn = mix(P.lAn, 0.25, sink); P.rAn = mix(P.rAn, 0.4, sink); }
      // into a turn: the spine curves, the inside arm drops, the outside arm sweeps
      const bk = att.b.x; P.spineZ += bk * 0.14; P.chestZ += bk * 0.1; P.chestY += M.turn * 0.07; P.L.sz -= Math.max(0, -bk) * 0.22 * cruise; P.R.sz += Math.max(0, bk) * 0.22 * cruise;
      // supersonic: one fist ahead, the other at the hip
      if (M.boost > 0.01) {
        blendArm(P.R, { sx: -2.98 + n1 * 0.02, sy: 0, sz: 0.06, el: -0.06, curl: 1 }, M.boost); blendArm(P.L, { sx: 0.22, sy: 0, sz: -0.16, el: -0.5, curl: 0.9 }, M.boost);
        P.chestY += -0.16 * M.boost; P.rHip += 0.2 * M.boost; P.rKn += 0.42 * M.boost;
      }
      // pulling up: chest back, legs swung out in front, arms wide against the air
      const br = M.brake * (1 - 0.7 * this.busy);
      if (br > 0.01) {
        blendArm(P.L, { sx: -0.55, sy: -0.4, sz: -1.05, el: -0.45, curl: 0 }, br); blendArm(P.R, { sx: -0.45, sy: 0.4, sz: 1.05, el: -0.5, curl: 0 }, br);
        P.lHip += 0.85 * br; P.rHip += 0.6 * br; P.lKn += 0.35 * br; P.rKn += 0.6 * br; P.spineX += 0.2 * br; P.lAn *= 1 - 0.6 * br; P.rAn *= 1 - 0.6 * br;
      }
      // the legs trail a moment behind whatever the body does
      P.lHip += dP * 0.55; P.rHip += dP * 0.5; P.spineX += dP * 0.2; P.legZ = -dB * 0.55; P.spineZ += dB * 0.2;
      // the gaze stays on the way ahead however far the body tips
      const e = v3 > 4 ? Math.asin(clamp(up, -1, 1)) * cruise : 0;
      P.headX = clamp(-e * 0.45 - lie * 0.86 - P.spineX - P.chestX - 0.04, -1.3, 0.5); P.headZ = -bk * 0.3; P.headY = M.turn * 0.12;
      jet = 0.3 + f * 0.7;
      quick = 0.62;
    } else if (!s.grounded) {
      // a leap: legs drive down and trail, tuck at the top, then reach for the ground; arms swing up, then out
      const vy = (s.vSpeed || 0) / Math.sqrt(S), up = sstep(vy / 9), down = sstep(-vy / 14), top = 1 - Math.max(up, down), far = sstep((-vy - 22) / 20), n = tn * 5.5;
      const lead = this.lead ?? 1, fr = 0.15 * up + 0.85 * top + 0.5 * down, bk2 = -0.35 * up + 0.25 * top + 0.12 * down, frK = 0.3 * up + 1.35 * top + 0.42 * down, bkK = 0.35 * up + 1.1 * top + 0.3 * down;
      [P.lHip, P.rHip] = lead < 0 ? [fr, bk2] : [bk2, fr]; [P.lKn, P.rKn] = lead < 0 ? [frK, bkK] : [bkK, frK];
      P.lAn = P.rAn = 0.75 * up + 0.4 * top + 0.05 * down; P.lHipZ = 0.06 + 0.08 * down; P.rHipZ = -P.lHipZ;
      const reach = up * 1.3 + top * 0.75 + down * 0.5, wide = 0.35 + 0.35 * top + 0.75 * down;
      const la = lead < 0 ? 0.25 : 1, ra = lead < 0 ? 1 : 0.25; // the arm across from the leading knee goes up
      P.L = { sx: -reach * la + 0.45 * (1 - la) * up + Math.sin(n) * 0.3 * far, sy: -0.1, sz: -wide - Math.cos(n) * 0.25 * far, el: -0.75 + 0.25 * down, curl: 0.3 }; P.R = { sx: -reach * ra + 0.45 * (1 - ra) * up + Math.sin(n + 2.4) * 0.3 * far, sy: 0.1, sz: wide + Math.cos(n + 2.4) * 0.25 * far, el: -0.7 + 0.25 * down, curl: 0.3 };
      P.spineX = -0.1 * up + 0.24 * top + 0.1 * down; P.chestX = -0.08 * up + 0.08 * top; P.headX = -0.05 * up + 0.28 * down * (1 - lie) - lie * 0.8;
      quick = 1.25;
    } else {
      const v = (s.hSpeed || 0) / S, G = stride(v, this.gait); stride01 = G.on;
      if (dt > 0) { const p0 = this.phase; this.phase += dt * G.freq; if (G.on > 0.3 && Math.floor(p0 * 2) !== Math.floor(this.phase * 2)) this.steps++; this.lead = (this.phase % 1) < 0.5 ? -1 : 1; }
      // standing at ease: the weight drifts from leg to leg, the hips over the loaded foot and the shoulders
      // tipping the other way; the chest breathes; every few seconds a glance, a shoulder roll, a flexed fist
      const br = Math.sin(t * 1.5), shift = drift(tn * 0.42), sway = drift(tn * 0.9, 3), still = 1 - G.on;
      P.chestX = -0.05 + br * 0.025; P.spineX = 0.03 - br * 0.01; P.bodyY = 1.138 + br * 0.004 - Math.abs(shift) * 0.012;
      P.bodyZ = shift * 0.07; P.spineZ = -shift * 0.06; P.chestZ = -shift * 0.05; P.chestY = drift(tn * 0.31, 2) * 0.09; P.bodyYaw = drift(tn * 0.24, 6) * 0.07; P.sideX = -shift * 0.045;
      P.fl = [-0.2, 0.07, 0]; P.fr = [0.19, -0.06, 0];
      P.L = { sx: -0.06 + sway * 0.05, sy: 0.12, sz: -0.24 - br * 0.02 - shift * 0.05, el: -0.34 - br * 0.04, curl: 0.55 }; P.R = { sx: -0.02 - sway * 0.05, sy: -0.12, sz: 0.24 + br * 0.02 - shift * 0.05, el: -0.3 - br * 0.04, curl: 0.55 };
      P.headX = 0.04 + br * 0.012; P.headZ = -shift * 0.03;
      this.fidgetT = (this.fidgetT ?? 4) - dt * still;
      if (this.fidgetT <= 0) { this.fidget = ['look', 'roll', 'fist', 'neck', 'look'][Math.floor(Math.random() * 5)]; this.fidgetDur = 2; this.fidgetT = 4.5 + Math.random() * 5; this.fidgetDir = Math.random() < 0.5 ? -1 : 1; }
      if (this.fidget && this.fidgetDur > 0) {
        this.fidgetDur -= dt;
        const u = 1 - this.fidgetDur / 2, f = sstep(u / 0.3) * sstep((1 - u) / 0.35) * still;
        if (this.fidget === 'look') { this.lookOff = this.fidgetDir * 0.75 * f; P.chestY += this.fidgetDir * 0.14 * f; }
        if (this.fidget === 'roll') { P.chestX -= 0.1 * f; P.L.sx += 0.22 * f; P.R.sx += 0.22 * f; P.L.sz -= 0.1 * f; P.R.sz += 0.1 * f; }
        if (this.fidget === 'fist') { P.R.el -= 1.15 * f; P.R.sx -= 0.4 * f; P.R.curl = 0.55 + 0.45 * Math.sin(u * 12) * f; P.headX += 0.15 * f; this.lookOff = 0.35 * f; }
        if (this.fidget === 'neck') P.headZ += this.fidgetDir * 0.32 * f;
      }
      // running: lean with the speed, elbows bent, eyes up. The stride itself goes on after the springs.
      const a = G.on, run = G.run * a, sprint = G.sprint;
      P.bodyY = mix(P.bodyY, 1.142 - 0.055 * G.run - 0.03 * sprint, a);
      for (const k of ['bodyZ', 'spineZ', 'chestZ', 'chestY', 'bodyYaw', 'sideX']) P[k] *= 1 - a;
      const back = (this.dirF ?? 1) < 0 ? -0.4 : 1;
      P.bodyX = (0.02 * a + 0.1 * run + 0.17 * sprint * a) * back; P.spineX += (0.05 * run + 0.1 * sprint * a) * back; P.headX -= P.bodyX * 0.9 + 0.08 * sprint;
      const arm = { sx: 0.12, sy: 0.25, sz: -0.17, el: -0.32 - 1.15 * G.run - 0.1 * sprint, curl: 0.45 + 0.45 * G.run };
      blendArm(P.L, arm, a); blendArm(P.R, { ...arm, sy: -arm.sy, sz: -arm.sz }, a);
      // weight shifts with every change of pace and leans into every turn
      P.bodyX += clamp(M.aF / S / 45, -0.3, 0.22); P.bodyZ -= clamp(M.aS / S / 55, -0.32, 0.32); P.chestY += clamp(M.turn * 0.05, -0.25, 0.25);
      P.bodyY -= clamp(-M.aF / S / 50, 0, 1) * 0.1 + clamp(Math.abs(M.aS) / S / 60, 0, 1) * 0.05;
      quick = 1.05;
      // down on one knee: a hard landing (with a hand to the ground), or a giant brought low
      this.heroT = Math.max(0, this.heroT - dt / (v > 3 || attacking ? 0.25 : 0.95));
      const hero = sstep(this.heroT * 2.6) * (1 - a * 0.8), knee = Math.max(hero, this.kneel);
      if (knee > 0.01) {
        P.fl = [mix(P.fl[0], -0.2, knee), mix(P.fl[1], 0.33, knee), 0]; P.fr = [mix(P.fr[0], 0.17, knee), mix(P.fr[1], -0.36, knee), 1.0 * knee];
        P.bodyY = mix(P.bodyY, 0.66, knee); P.bodyX = mix(P.bodyX, 0.22, knee); P.spineX = mix(P.spineX, 0.34 - 0.15 * this.kneel, knee); P.chestX = mix(P.chestX, 0.2, hero); P.headX = mix(P.headX, -0.5, knee);
        if (hero > 0.01) { blendArm(P.R, { sx: -0.72, sy: 0, sz: 0.16, el: -0.12, curl: 0.5 }, hero); blendArm(P.L, { sx: 0.95, sy: -0.2, sz: -0.75, el: -0.3, curl: 0.1 }, hero); P.chestY = -0.35 * hero; }
      }
    }
    if (!s.grounded) this.heroT = 0;

    // head follows the aim when attacking
    const aim = s.aimPitch, plant = (l, r, k) => { P.fl = [mix(P.fl[0], l[0], k), mix(P.fl[1], l[1], k), l[2] || 0]; P.fr = [mix(P.fr[0], r[0], k), mix(P.fr[1], r[1], k), r[2] || 0]; };
    if (s.laser || s.charge > 0 || s.punchT > 0) P.headX = clamp(-aim - P.bodyX - lie, -1.2, 0.9);
    P.headY = clamp(P.headY + s.aimYawRel + (attacking ? 0 : this.lookOff), -1.1, 1.1);

    // charged punch: the whole body coils, trembling harder the longer it's held
    if (s.charge > 0) {
      const c = sstep(Math.min(1, s.charge) * 1.15), shake = Math.sin(t * 61) * 0.012 * c * c;
      P.spineX = 0.3 * c + shake; P.chestY = 0.62 * c + shake; P.chestX = 0.1 * c; P.bodyYaw = 0.28 * c;
      P.R = { sx: 0.85 + 0.45 * c, sy: 0.2, sz: 0.35, el: -2.3, curl: 1 };
      P.L = { sx: -1.05, sy: -0.2, sz: -0.25, el: -1.6, curl: 0.8 };
      if (s.flying) { P.lHip = 0.75 * c; P.rHip = 0.3 * c; P.lKn = 1.15 * c; P.rKn = 1.0 * c; }
      else { P.bodyY = 1.15 - 0.2 * c; P.bodyX = 0.12 * c; plant([-0.2, 0.34], [0.22, -0.34], c); }
      P.headX += 0.1 * c;
      quick = 0.95;
    }
    // release: snap open, drive the hip and shoulder through, lunge into the fist, then let it ebb
    let snap = false;
    if (s.punchT > 0) {
      const u = 1 - s.punchT;
      const ext = u < 0.12 ? sstep(u / 0.12) : 1;
      const rec = u > 0.6 ? sstep((u - 0.6) / 0.4) : 0;
      const k = ext * (1 - rec);
      P.R = { sx: mix(-0.5, -Math.PI / 2 - aim - P.bodyX - lie, 1 - rec), sy: 0, sz: 0.04 + 0.16 * rec, el: -0.8 * rec, curl: 1 };
      P.L = { sx: 0.75 * k, sy: 0, sz: -0.3, el: -1.5 * k - 0.4 * rec, curl: 0.9 };
      P.chestY = -0.6 * k; P.bodyYaw = -0.3 * k; P.spineX = 0.18 * k; P.chestX = 0.06 * k;
      P.bodyX += 0.16 * k;
      if (!s.flying && s.grounded) { P.bodyY = 1.13 - 0.15 * k; plant([-0.17, 0.5], [0.2, -0.46, 0.7 * k], k); }
      if (s.flying) { P.lHip = -0.12; P.rHip = -0.32 * k; P.lKn = 0.75 * k; P.rKn = 0.15; }
      snap = u < 0.2;
      if (u >= 0.6) quick = 0.8;
    }
    // telekinesis: both arms raised forward, fingers spread, a little tremble of effort
    if (s.tk) {
      const tr = Math.sin(t * 23) * 0.015;
      P.L = { sx: -1.75 + tr - lie, sy: -0.3, sz: -0.45, el: -0.35, curl: 0.05 }; P.R = { sx: -1.75 - tr - lie, sy: 0.3, sz: 0.45, el: -0.35, curl: 0.05 };
      P.chestX -= 0.08; P.headX -= 0.1; if (s.grounded) { P.bodyY -= 0.06; plant([-0.24, 0.16], [0.24, -0.2], 1); }
    }
    // thunderclap: arms swing wide, then slam together in front
    if (s.clapT > 0) {
      const u = 1 - s.clapT, open = u < 0.35 ? sstep(u / 0.3) : 0, shut = u >= 0.35 ? 1 : 0;
      P.L = { sx: -1.45, sy: -1.2 * open + 0.5 * shut, sz: -0.2, el: -0.1, curl: 0 }; P.R = { sx: -1.45, sy: 1.2 * open - 0.5 * shut, sz: 0.2, el: -0.1, curl: 0 };
      P.chestX = -0.15 * open + 0.1 * shut; P.spineX = 0.12 * shut;
      if (s.grounded) { P.bodyY -= 0.1; plant([-0.27, 0.1], [0.27, -0.12], 1); }
      snap = shut && u < 0.5;
    }
    if (s.holding && !(s.throwWind > 0)) { P.L = { sx: -2.7 - lie * 0.6 + Math.sin(t * 3) * 0.03, sy: 0, sz: -0.15, el: -0.25, curl: 1 }; P.spineX -= 0.05; }
    // throw wind-up: lean and twist back, cock the arm behind the head, counterbalance with the right arm
    if (s.throwWind > 0) {
      const w = sstep(s.throwWind);
      P.L = { sx: -2.7 - 0.85 * w, sy: 0.2 * w, sz: -0.25, el: -0.25 - 0.5 * w, curl: 1 };
      P.R = { sx: -1.1 * w, sy: 0, sz: 0.35, el: -0.4, curl: 0.4 };
      P.chestY = -0.75 * w; P.bodyYaw = -0.3 * w; P.spineX = -0.26 * w; P.bodyX += -0.12 * w;
      if (!s.flying && s.grounded) { P.bodyY = 1.13 - 0.12 * w; plant([-0.2, -0.32], [0.2, 0.34], w); }
      quick = 1.2;
    }
    // throw release: whip the arm through and fold forward over the front leg
    if (s.throwT > 0) {
      const u = 1 - s.throwT;
      const k = u < 0.55 ? 1 : 1 - sstep((u - 0.55) / 0.45);
      P.L = { sx: -0.25 * k + P.L.sx * (1 - k), sy: -0.3 * k, sz: -0.2, el: -0.05 + P.L.el * (1 - k), curl: 0.1 };
      P.R = { sx: 0.8 * k, sy: 0, sz: 0.3, el: -0.9 * k, curl: 0.5 };
      P.chestY = 0.7 * k; P.bodyYaw = 0.3 * k; P.spineX = 0.4 * k; P.bodyX += 0.22 * k;
      if (!s.flying && s.grounded) { P.bodyY = 1.13 - 0.16 * k; plant([-0.18, 0.5], [0.2, -0.42, 0.7 * k], k); }
      snap = u < 0.25;
    }

    // a subclass can reshape the pose here (e.g. a board-riding stance), before knockback and springs
    if (this.posePatch) { const r = this.posePatch(P, s, t); if (r) { quick = r[0]; jet = r[1] ?? jet; } }
    // being hit overrides the rest
    const knocked = this._knockPose(P, s, dt, sstep);
    if (knocked) quick = 1.2;

    // Springs drive every joint to its target. They get looser from the hips outward, so a movement starts in
    // the body and runs out through the shoulders, elbows and hands, and each part settles in its own time.
    const sp = this.springs || (this.springs = new Map());
    const spring = (obj, key, target, w, z = 0.75) => {
      const id = obj.uuid + key;
      let st = sp.get(id);
      if (!st) { st = { x: obj[key] ?? 0, v: 0 }; sp.set(id, st); }
      obj[key] = springTo(st, target, w, z, dt);
    };
    const act = snap ? 2.3 : 1, wB = 11 * quick * act, wA = 13 * quick * act, wL = 14 * quick, loose = knocked ? 0.75 : 1;
    const tag = (r, id) => { r.uuid = id; return r; };
    const pos = tag(this.body.position, this.body.uuid + 'p'), rot = tag(this.body.rotation, this.body.uuid + 'r');
    spring(pos, 'y', P.bodyY, wB * 1.25, 0.6 * loose); spring(pos, 'x', P.sideX || 0, 6, 0.9);
    spring(rot, 'x', P.bodyX, wB, 0.75 * loose); spring(rot, 'z', P.bodyZ, wB * 0.85, 0.7 * loose); spring(rot, 'y', P.bodyYaw, wB, 0.7);
    const spR = tag(this.spine.rotation, this.spine.uuid), chR = tag(this.chest.rotation, this.chest.uuid);
    spring(spR, 'x', P.spineX, wB, 0.68 * loose); spring(spR, 'y', P.spineY, wB, 0.65); spring(spR, 'z', P.spineZ, wB * 0.85, 0.65);
    spring(chR, 'y', P.chestY, wB, 0.6 * loose); spring(chR, 'x', P.chestX, wB * 0.95, 0.62); spring(chR, 'z', P.chestZ, wB * 0.8, 0.62);
    // the head keeps its own counsel: it settles on where it is looking while the body moves under it
    const hR = tag(this.head.rotation, this.head.uuid), nR = tag(this.neck.rotation, this.neck.uuid);
    spring(hR, 'x', P.headX * 0.56, 10, 0.75); spring(nR, 'x', P.headX * 0.44, 9, 0.75);
    spring(hR, 'z', P.headZ, 8, 0.7);
    spring(nR, 'y', P.headY - this.chest.rotation.y - this.body.rotation.y, 10, 0.8);
    for (const [side, A] of [[-1, P.L], [1, P.R]]) {
      const a = this.arms[side], r1 = tag(a.sh.rotation, a.sh.uuid), r2 = tag(a.el.rotation, a.el.uuid), r3 = tag(a.fingers.rotation, a.fingers.uuid);
      spring(r1, 'x', A.sx, wA, 0.62 * loose); spring(r1, 'y', A.sy, wA, 0.65); spring(r1, 'z', A.sz, wA * 0.9, 0.62 * loose);
      spring(r2, 'x', A.el, wA * 0.95, 0.56 * loose); // the forearm follows the upper arm through
      r2.x = Math.min(0.02, r2.x); // elbows only bend one way
      spring(r3, 'x', -0.12 - A.curl * 1.25, 18, 0.85);
      const c = Math.max(0, -r3.x) / 1.37; // the finger joints close after the knuckles, and the thumb folds over them
      a.f2.rotation.x = -0.1 - c * 1.6; a.f3.rotation.x = -0.08 - c * 1.1; a.t1.rotation.set(-0.35 - c * 0.35, -0.9 * c * side, (0.75 - 0.5 * c) * side); a.t2.rotation.x = -0.1; a.t2.rotation.z = -0.8 * c * side;
    }
    const lg = this.legs;
    for (const [side, hip, kn, an, hz] of [[-1, P.lHip, P.lKn, P.lAn, -P.lHipZ + P.legZ], [1, P.rHip, P.rKn, P.rAn, -P.rHipZ + P.legZ]]) {
      const l = lg[side], r1 = tag(l.hip.rotation, l.hip.uuid), r2 = tag(l.kn.rotation, l.kn.uuid), r3 = tag(l.an.rotation, l.an.uuid);
      spring(r1, 'x', -hip, wL, 0.7); spring(r2, 'x', kn, wL * 0.9, 0.65); spring(r3, 'x', an, wL * 0.8, 0.7);
      spring(r1, 'z', hz, wL * 0.75, 0.7); spring(r3, 'z', -hz, wL * 0.75, 0.8);
      if (r2.x < 0) r2.x = 0; // nor do knees bend backward
    }

    // the rhythm of the stride: hips swing with the leading leg, shoulders and arms the other way, and the body
    // sinks onto each foot and springs off it
    const free = attacking || s.holding || s.throwT > 0 || knocked || !s.grounded || s.flying ? 0 : 1;
    this.armSwing = mix(this.armSwing, free, ease(9, dt)); this.rhythm = mix(this.rhythm || 0, s.grounded && !s.flying ? stride01 : 0, ease(14, dt));
    const a = this.rhythm;
    if (a > 0.005) {
      const G = this.gait, ph = this.phase * Math.PI * 2, wide = ph + Math.PI * (0.5 - G.duty), c = Math.cos(wide), F = this.dirF ?? 1, late = Math.cos(wide - 0.25), step = Math.cos(2 * (ph - Math.PI * G.duty)), arms = a * this.armSwing;
      pos.y += a * (mix(0.016, -0.034 - 0.012 * G.sprint, G.run) * step);
      rot.y += a * F * c * mix(0.1, 0.17, G.run); rot.z -= a * 0.045 * Math.cos(ph - Math.PI * G.duty); spR.z += a * 0.04 * Math.cos(ph - Math.PI * G.duty);
      chR.y -= arms * F * late * mix(0.2, 0.42, G.run); nR.y += arms * F * late * mix(0.1, 0.25, G.run); hR.x += a * 0.02 * G.run * step;
      const amp = mix(0.38, 0.72, G.run) + 0.3 * G.sprint, bend = mix(0.12, 0.3, G.run);
      for (const side of [-1, 1]) { const w = -side * F * late, A = this.arms[side]; A.sh.rotation.x += arms * amp * w; A.el.rotation.x = Math.min(0, A.el.rotation.x + arms * bend * Math.cos(wide - 0.65) * -side * F); A.sh.rotation.y -= arms * side * 0.22 * G.run * Math.max(0, -w); }
    }
    const down = (s.grounded && !s.flying) || P.deck ? 1 : 0;
    this.plant = mix(this.plant, down, ease(down ? 26 : 11, dt));
    if (this.plant > 0.01) this._plantFeet(P, s, dt, a);
    else for (const side of [-1, 1]) { this.stance[side].ang = 0; lg[side].an.rotation.y *= Math.exp(-10 * dt); }
    this.punchFist = P.R.curl;

    this.jetMat.opacity = lerpA(this.jetMat.opacity, jet * (0.55 + Math.random() * 0.2), Math.min(1, dt * 12));
    // palm thrusters: drive flight, off for a clenched fist; flicker with a little noise
    const thrust = s.flying ? Math.min(1.3, 0.3 + clamp(s.fwdSpeed / 90, 0, 1) * 0.7 + (s.boost ? 0.3 : 0) + Math.max(0, s.vSpeed) / 40 + M.brake * 0.4) : 0;
    this.thrust = lerpA(this.thrust, thrust, Math.min(1, dt * 8));
    if (this.handJets) {
      for (const j of this.handJets) {
        const open = 1 - Math.min(1, (j.side === 1 ? P.R.curl : P.L.curl));
        const k = this.thrust * open, fl = 0.85 + Math.random() * 0.3;
        j.g.visible = k > 0.02;
        j.core.scale.set(0.8 + k * 0.4, (0.4 + k) * fl, 0.8 + k * 0.4);
        j.outer.scale.set(0.8 + k * 0.5, (0.35 + k * 1.2) * fl, 0.8 + k * 0.5);
        j.k = k;
      }
      this.handJetMats[0].opacity = Math.min(1, this.thrust * 1.2);
      this.handJetMats[1].opacity = Math.min(0.75, this.thrust * 0.8);
    }
    if (this.cape.length) this._drape(s);
    if (this.glowMat) this.glowMat.emissiveIntensity = 2.4 + Math.sin(t * 2.2) * 0.3 + (s.charge > 0 ? Math.min(1, s.charge) * 4 : 0) + (s.laser ? 1.5 : 0);
    for (const side of [-1, 1]) lg[side].jet.scale.set(1, 0.6 + jet * 1.4 + Math.random() * 0.2, 1);
    const eyeBoost = s.laser ? 2.2 : 1 + (s.charge > 0 ? Math.min(1, s.charge) * 0.6 : 0);
    this.eyeMat.emissive.copy(this.eyeColor).multiplyScalar(1 / Math.max(this.eyeColor.r, this.eyeColor.g, this.eyeColor.b));
    this.eyeMat.emissiveIntensity = this.eyeIntensity * eyeBoost;
  }
}
