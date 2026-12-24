// The animated figure behind every hero and humanoid villain: a design (designs.js) on a skeleton, brought to
// life by springs. Sentinel, the first hero, is the design it wears unless told otherwise.
import * as THREE from 'three';
import { skeleton, figure, skinned } from './body.js?v=1798101375';
import { SENTINEL } from './designs.js?v=1798101375';

const lerpA = (a, b, k) => a + (b - a) * k;
const _pivot = new THREE.Vector3();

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
    this.phase = 0;
    this.punchFist = 0;
    this.hover = 0;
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
        P.bodyY += (-0.55 * w); P.bodyX += 0.45 * w; P.spineX += 0.3 * w; P.headX -= 0.3 * w;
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
    const q = this.tumbleG.quaternion.setFromAxisAngle(this.tumbleAxis, this.tumbleAng);
    const pivot = _pivot.set(0, 1.05, 0);
    this.tumbleG.position.copy(pivot).sub(pivot.clone().applyQuaternion(q));
    return !!this.knock;
  }

  land(speed) {
    if (!this.springs) return;
    const k = Math.min(1, speed / 30);
    const by = this.springs.get(this.body.uuid + 'p' + 'y'); if (by) by.v -= 1.5 + 5 * k;
    for (const side of [-1, 1]) {
      const kn = this.springs.get(this.legs[side].kn.uuid + 'x'); if (kn) kn.v += 8 + 22 * k;
      const hp = this.springs.get(this.legs[side].hip.uuid + 'x'); if (hp) hp.v -= 5 + 12 * k;
    }
    const sx = this.springs.get(this.spine.uuid + 'x'); if (sx) sx.v += 3 + 6 * k;
  }

  handWorld(side, out) {
    const h = this.arms[side].hand;
    h.updateWorldMatrix(true, false);
    return out.set(0, -0.1, 0).applyMatrix4(h.matrixWorld);
  }

  eyeWorld(i, out) { i %= this.eyes.length; this.eyes[i].updateWorldMatrix(true, false); return out.setFromMatrixPosition(this.eyes[i].matrixWorld); }

  // A cloak streams back with speed, lifts when falling and ripples as it goes.
  _drape(s) {
    const S = this.root.scale.x, sp = Math.max(0, s.fwdSpeed || 0) / S, t = this.t / Math.sqrt(S), side = (s.sideSpeed || 0) / S;
    const want = Math.min(1.25, 0.06 + sp * (s.flying ? 0.045 : 0.03) + Math.max(0, -(s.vSpeed || 0) / S) * 0.03 + Math.abs(side) * 0.01);
    const k = this.cloakSwing = lerpA(this.cloakSwing || 0, want, Math.min(1, s.dt * 5));
    const lean = this.body.rotation.x + this.spine.rotation.x + this.chest.rotation.x; // it hangs straight down however far the body tips
    this.cape.forEach((h, i) => {
      h.rotation.x = (i === 0 ? k * 0.9 - Math.min(1.2, Math.max(-0.1, lean)) : k * 0.2) + Math.sin(t * (3 + sp * 0.15) - i * 0.9) * (0.04 + k * 0.08);
      h.rotation.z = Math.sin(t * 1.7 - i) * 0.015 * (1 + side * 0.1);
    });
  }

  // Procedural animation. s: {dt, flying, grounded, hSpeed, fwdSpeed, sideSpeed, vSpeed, boost, aimPitch,
  // aimYawRel, turnRate, charge (0..1+), punchT (1 -> 0), holding, throwWind (0 -> 1), throwT (1 -> 0), laser}
  animate(s) {
    const dt = s.dt;
    this.t = (this.t || 0) + dt;
    const t = this.t;
    this.lookOff = 0;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const sstep = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
    // pose targets
    const P = {
      bodyY: 1.15, bodyX: 0, bodyZ: 0, bodyYaw: 0, spineX: 0, spineY: 0, chestY: 0, chestX: 0, headX: 0, headY: 0, headZ: 0,
      L: { sx: 0.05, sy: 0, sz: -0.1, el: -0.15, curl: 0.25 }, R: { sx: 0.05, sy: 0, sz: 0.1, el: -0.15, curl: 0.25 },
      lHip: 0, rHip: 0, lHipZ: 0, rHipZ: 0, lKn: 0.05, rKn: 0.05, lAn: 0, rAn: 0,
    };
    let rate = 10, armRate = 12, jet = 0;

    if (s.flying) {
      this.hover += dt;
      const f = clamp(s.fwdSpeed / 90, 0, 1);
      const cruise = sstep(f / 0.35);        // 0 = hovering, 1 = travelling
      const fast = sstep((f - 0.35) / 0.4);  // horizontal superhero flight
      const bank = clamp(-s.sideSpeed / 35 - s.turnRate * 0.35, -0.85, 0.85);
      // hovering idle: upright and slightly reclined, arms spread with open hands, one knee drawn up
      const bob = Math.sin(t * 1.7) * 0.75 + Math.sin(t * 2.9 + 1.1) * 0.25, sway = Math.sin(t * 0.83) * 0.7 + Math.sin(t * 1.37 + 2) * 0.3;
      const hover = {
        bodyX: -0.1 + bob * 0.02, bodyZ: sway * 0.05, bodyY: 1.15 + bob * 0.07,
        L: { sx: -0.35 + sway * 0.06, sy: -0.3, sz: -0.75 - bob * 0.05, el: -0.45, curl: 0.05 },
        R: { sx: -0.25 - sway * 0.06, sy: 0.3, sz: 0.65 + bob * 0.05, el: -0.55, curl: 0.05 },
        lHip: -0.08 + bob * 0.03, rHip: 0.2, lKn: 0.18, rKn: 0.75 + bob * 0.05, lAn: 0.45, rAn: 0.55, headX: -0.12,
      };
      // gliding: body tips into travel, arms trail back along the sides, legs together with pointed toes
      const glide = {
        bodyX: 0.25 + fast * 1.25, bodyZ: bank, bodyY: 1.15,
        L: { sx: 0.25 - fast * 0.1, sy: 0, sz: -0.22 - (1 - fast) * 0.2, el: -0.2, curl: 0.15 },
        R: { sx: 0.25 - fast * 0.1, sy: 0, sz: 0.22 + (1 - fast) * 0.2, el: -0.2, curl: 0.15 },
        lHip: -0.05 + Math.sin(t * 5) * 0.04 * fast, rHip: -0.05 - Math.sin(t * 5) * 0.04 * fast,
        lKn: 0.15 + (1 - fast) * 0.2, rKn: 0.3 + (1 - fast) * 0.25, lAn: 0.65, rAn: 0.65, headX: -0.25 - fast * 0.9,
      };
      const mix = (a, b) => a + (b - a) * cruise;
      P.bodyX = mix(hover.bodyX, glide.bodyX); P.bodyZ = mix(hover.bodyZ, glide.bodyZ); P.bodyY = mix(hover.bodyY, glide.bodyY);
      for (const k of ['sx', 'sy', 'sz', 'el', 'curl']) { P.L[k] = mix(hover.L[k], glide.L[k]); P.R[k] = mix(hover.R[k], glide.R[k]); }
      for (const k of ['lHip', 'rHip', 'lKn', 'rKn', 'lAn', 'rAn', 'headX']) P[k] = mix(hover[k], glide[k]);
      // climbing / diving while slow
      const vy = clamp(s.vSpeed / 25, -1, 1) * (1 - cruise);
      P.bodyX -= vy * 0.2; P.headX -= vy * 0.3;
      if (vy < 0) { P.lKn += -vy * 0.6; P.rKn += -vy * 0.4; P.lHip += -vy * 0.4; P.rHip += -vy * 0.3; }
      P.bodyX = Math.max(P.bodyX, -0.4) + (fast > 0 ? 0 : 0);
      if (s.boost && s.fwdSpeed > 40) { // flying-fist pose at super speed
        P.R = { sx: -Math.PI + 0.05, sy: 0, sz: 0.1, el: 0, curl: 1 };
        P.L = { sx: 0.12, sy: 0, sz: -0.14, el: -0.05, curl: 0.4 };
      }
      jet = 0.3 + f * 0.7;
      rate = 6; armRate = 7;
    } else if (!s.grounded) {
      // jumping / falling: knees tuck on the way up, legs reach for the ground coming down
      const up = clamp(s.vSpeed / 12, -1, 1);
      P.lHip = 0.5 * Math.max(0, up) + 0.15; P.rHip = 0.1; P.lKn = 0.9 * Math.max(0, up) + 0.25; P.rKn = 0.45;
      P.L.sx = -0.6 - up * 0.3; P.R.sx = -0.4 - up * 0.3; P.L.sz = -0.5; P.R.sz = 0.5; P.L.el = -0.6; P.R.el = -0.6;
      P.bodyX = 0.1 - up * 0.08; P.lAn = 0.3; P.rAn = 0.3;
    } else {
      const sp = s.hSpeed;
      const a = sstep(sp / 4), sprint = sstep((sp - 9) / 8);
      this.phase += dt * (2.2 + sp * 0.78);
      const ph = this.phase;
      if (a > 0.01) {
        // run cycle: long stride, high knee recovery, pumping arms, hips and shoulders counter-rotating
        const stride = 0.55 + 0.4 * sprint;
        const lS = Math.sin(ph), rS = Math.sin(ph + Math.PI);
        const lC = Math.cos(ph), rC = Math.cos(ph + Math.PI);
        P.lHip = lS * stride * a; P.rHip = rS * stride * a;
        P.lKn = a * (0.15 + (0.75 + 0.65 * sprint) * Math.max(0, lC)) + 0.05;
        P.rKn = a * (0.15 + (0.75 + 0.65 * sprint) * Math.max(0, rC)) + 0.05;
        P.lAn = a * (-0.25 * lS + 0.35 * Math.max(0, lC));
        P.rAn = a * (-0.25 * rS + 0.35 * Math.max(0, rC));
        P.L.sx = -rS * (0.75 + 0.35 * sprint) * a; P.R.sx = -lS * (0.75 + 0.35 * sprint) * a;
        P.L.el = -0.25 - a * (1.05 + 0.2 * sprint) + rS * 0.25 * a; P.R.el = -0.25 - a * (1.05 + 0.2 * sprint) + lS * 0.25 * a;
        P.L.sz = -0.2; P.R.sz = 0.2; P.L.curl = P.R.curl = 1;
        P.lHipZ = 0.05; P.rHipZ = -0.05;
        P.bodyX = a * (0.1 + 0.25 * sprint);
        P.bodyY = 1.15 - 0.05 * a + Math.abs(lC) * 0.07 * a;
        P.bodyYaw = -lS * 0.16 * a; P.chestY = lS * 0.3 * a; P.spineY = lS * 0.06 * a;
        P.bodyZ = clamp(-s.turnRate * 0.06, -0.15, 0.15) + lS * 0.05 * a; P.headZ = -lS * 0.04 * a;
        P.headX = -P.bodyX * 0.6;
        rate = 16; armRate = 16;
      } else {
        // standing: wide planted power stance, but alive. Weight drifts from leg to leg (hip drops on the
        // loaded side, other knee softens), the spine curves a little, arms hang and sway like pendulums,
        // and every few seconds there is a fidget: a look around, a shoulder roll, a fist flex or a neck crack.
        const br = Math.sin(t * 1.6), shift = Math.sin(t * 0.37) * 0.8 + Math.sin(t * 0.9) * 0.2, sway = Math.sin(t * 1.15);
        P.chestX = -0.07 + br * 0.03; P.spineX = 0.04 + br * 0.01; P.bodyY = 1.11 + br * 0.008 - Math.abs(shift) * 0.012;
        P.bodyZ = shift * 0.055; P.chestY = Math.sin(t * 0.27) * 0.06; P.bodyYaw = Math.sin(t * 0.21) * 0.05;
        P.lHipZ = 0.15 - shift * 0.05; P.rHipZ = -0.15 - shift * 0.05; P.lAn = 0; P.rAn = 0;
        P.lHip = 0.05; P.rHip = -0.04; P.lKn = 0.1 + Math.max(0, -shift) * 0.16; P.rKn = 0.1 + Math.max(0, shift) * 0.16;
        P.L = { sx: -0.1 + sway * 0.035, sy: 0.15, sz: -0.28 - br * 0.025 - shift * 0.03, el: -0.4 - br * 0.05, curl: 0.9 };
        P.R = { sx: -0.06 - sway * 0.035, sy: -0.15, sz: 0.28 + br * 0.025 - shift * 0.03, el: -0.36 - br * 0.05, curl: 0.9 };
        P.headX = 0.06 + br * 0.015; P.headZ = -shift * 0.04;
        // fidgets
        this.fidgetT = (this.fidgetT ?? 4) - dt;
        if (this.fidgetT <= 0) { this.fidget = ['look', 'roll', 'fist', 'neck', 'look'][Math.floor(Math.random() * 5)]; this.fidgetDur = 1.6; this.fidgetT = 4.5 + Math.random() * 5; this.fidgetDir = Math.random() < 0.5 ? -1 : 1; }
        if (this.fidget && this.fidgetDur > 0) {
          this.fidgetDur -= dt;
          const f = Math.sin(Math.min(1, 1 - this.fidgetDur / 1.6) * Math.PI); // 0 -> 1 -> 0
          if (this.fidget === 'look') { this.lookOff = this.fidgetDir * 0.75 * f; P.chestY += this.fidgetDir * 0.12 * f; }
          if (this.fidget === 'roll') { P.chestX -= 0.12 * f; P.L.sx += 0.25 * Math.sin(f * Math.PI); P.R.sx += 0.25 * Math.sin(f * Math.PI); P.L.sz -= 0.1 * f; P.R.sz += 0.1 * f; }
          if (this.fidget === 'fist') { P.R.el = -1.3 * f - 0.36; P.R.sx -= 0.5 * f; P.R.curl = 0.5 + Math.abs(Math.sin(f * 9)) * 0.5; P.headX += 0.15 * f; this.lookOff = 0.35 * f; }
          if (this.fidget === 'neck') { P.headZ += this.fidgetDir * 0.35 * f; }
        }      }
    }

    // head follows the aim when attacking
    const aim = s.aimPitch;
    if (s.laser || s.charge > 0 || s.punchT > 0) P.headX = clamp(-aim - P.bodyX, -1.1, 0.9);
    P.headY = clamp(s.aimYawRel + (s.charge > 0 || s.laser || s.punchT > 0 ? 0 : (this.lookOff || 0)), -1.1, 1.1);

    // charged punch: the whole body coils with tension, trembling harder the longer it's held
    if (s.charge > 0) {
      const c = Math.min(1, s.charge), shake = (Math.random() - 0.5) * 0.05 * c * c;
      P.spineX = 0.38 * c + shake; P.chestY = 0.6 * c + shake; P.chestX = 0.12 * c; P.bodyYaw = 0.25 * c;
      P.R = { sx: 0.85 + 0.45 * c, sy: 0.2, sz: 0.35, el: -2.35, curl: 1 };
      P.L = { sx: -1.05, sy: -0.2, sz: -0.25, el: -1.7, curl: 0.8 };
      if (s.flying) { P.lHip = 0.7 * c; P.rHip = 0.45 * c; P.lKn = 1.1 * c; P.rKn = 0.9 * c; P.bodyX = -0.15 * c; }
      else { P.bodyY = 1.15 - 0.2 * c; P.lHip = 0.55 * c; P.rHip = -0.1; P.lKn = 0.8 * c; P.rKn = 0.55 * c + 0.1; P.lAn = -0.25 * c; P.bodyX = 0.15 * c; }
      P.headX += 0.1 * c;
      rate = 9; armRate = 10;
    }
    // release: snap open, drive the hip and shoulder through, lunge into the fist
    let snap = false;
    if (s.punchT > 0) {
      const u = 1 - s.punchT;
      const ext = u < 0.12 ? sstep(u / 0.12) : 1;
      const rec = u > 0.65 ? sstep((u - 0.65) / 0.35) : 0;
      const k = ext * (1 - rec);
      P.R = { sx: -Math.PI / 2 - aim - P.bodyX, sy: 0, sz: 0.04, el: 0, curl: 1 };
      P.L = { sx: 0.75 * k, sy: 0, sz: -0.3, el: -1.5 * k, curl: 0.9 };
      P.chestY = -0.6 * k; P.bodyYaw = -0.25 * k; P.spineX = 0.18 * k; P.chestX = 0.06 * k;
      P.bodyX += 0.2 * k;
      if (!s.flying && s.grounded) { P.lHip = 0.55 * k; P.lKn = 0.45 * k; P.rHip = -0.5 * k; P.rKn = 0.12; P.bodyY = 1.15 - 0.12 * k; P.lAn = -0.2 * k; P.rAn = 0.35 * k; }
      if (s.flying) { P.lHip = -0.1; P.rHip = -0.3 * k; P.lKn = 0.2; P.rKn = 0.1; }
      snap = u < 0.2;
      if (u >= 0.65) { rate = 8; armRate = 8; }
    }
    // carrying the dummy overhead with the left hand
    // telekinesis: both arms raised forward, fingers spread, a little tremble of effort
    if (s.tk) {
      const tr = Math.sin(t * 23) * 0.015;
      P.L = { sx: -1.75 + tr, sy: -0.3, sz: -0.45, el: -0.35, curl: 0.05 }; P.R = { sx: -1.75 - tr, sy: 0.3, sz: 0.45, el: -0.35, curl: 0.05 };
      P.chestX -= 0.08; P.headX -= 0.1;
    }
    // thunderclap: arms swing wide, then slam together in front
    if (s.clapT > 0) {
      const u = 1 - s.clapT, open = u < 0.35 ? u / 0.35 : 0, shut = u >= 0.35 ? 1 : 0;
      P.L = { sx: -1.45, sy: -1.2 * open + 0.5 * shut, sz: -0.2, el: -0.1, curl: 0 }; P.R = { sx: -1.45, sy: 1.2 * open - 0.5 * shut, sz: 0.2, el: -0.1, curl: 0 };
      P.chestX = -0.15 * open + 0.1 * shut; P.spineX = 0.12 * shut;
      snap = shut && u < 0.5;
    }
    if (s.holding && !(s.throwWind > 0)) { P.L = { sx: -2.7 + Math.sin(t * 3) * 0.03, sy: 0, sz: -0.15, el: -0.25, curl: 1 }; P.spineX -= 0.05; }
    // throw wind-up: lean and twist back, cock the arm behind the head, counterbalance with the right arm
    if (s.throwWind > 0) {
      const w = sstep(s.throwWind);
      P.L = { sx: -2.7 - 0.85 * w, sy: 0.2 * w, sz: -0.25, el: -0.25 - 0.5 * w, curl: 1 };
      P.R = { sx: -1.1 * w, sy: 0, sz: 0.35, el: -0.4, curl: 0.4 };
      P.chestY = -0.75 * w; P.bodyYaw = -0.3 * w; P.spineX = -0.3 * w; P.bodyX += -0.15 * w;
      if (!s.flying && s.grounded) { P.rHip = 0.35 * w; P.rKn = 0.35 * w; P.lHip = -0.35 * w; P.lKn = 0.5 * w; P.bodyY = 1.15 - 0.1 * w; }
      rate = 14; armRate = 14;
    }
    // throw release: whip the arm through and fold forward over the front leg
    if (s.throwT > 0) {
      const u = 1 - s.throwT;
      const k = u < 0.6 ? 1 : 1 - sstep((u - 0.6) / 0.4);
      P.L = { sx: -0.25 * k + P.L.sx * (1 - k), sy: -0.3 * k, sz: -0.2, el: -0.05, curl: 0.1 };
      P.R = { sx: 0.8 * k, sy: 0, sz: 0.3, el: -0.9 * k, curl: 0.5 };
      P.chestY = 0.7 * k; P.bodyYaw = 0.3 * k; P.spineX = 0.4 * k; P.bodyX += 0.25 * k;
      if (!s.flying && s.grounded) { P.lHip = 0.6 * k; P.lKn = 0.4 * k; P.rHip = -0.55 * k; P.rKn = 0.15; P.bodyY = 1.15 - 0.15 * k; P.rAn = 0.4 * k; }
      snap = u < 0.25;
    }

    // a subclass can reshape the pose here (e.g. a board-riding stance), before knockback and springs
    if (this.posePatch) { const r = this.posePatch(P, s, t, sstep); if (r) { rate = r[0]; armRate = r[1]; jet = r[2] ?? jet; } }
    // being hit overrides the rest
    const knocked = this._knockPose(P, s, dt, sstep);
    if (knocked) { rate = 14; armRate = 15; }

    // Momentum from movement: lean into acceleration, bank into turns.
    const accF = clamp((s.accFwd || 0) / 50, -1, 1), accS = clamp((s.accSide || 0) / 50, -1, 1);
    if (s.flying) { P.bodyX += accF * 0.3; P.bodyZ -= accS * 0.35; }
    else if (s.grounded) { P.bodyX += accF * 0.18; P.bodyZ -= accS * 0.12; P.chestX -= accF * 0.06; }

    // Drive every joint with a damped spring instead of easing straight to the target: limbs carry
    // momentum, overshoot a touch and settle at different speeds, which reads as weight and follow-through.
    const sp = this.springs || (this.springs = new Map());
    const spring = (obj, key, target, w, z = 0.75) => {
      const id = obj.uuid ? obj.uuid + key : key;
      let st = sp.get(id);
      if (!st) { st = { x: obj[key] ?? 0, v: 0 }; sp.set(id, st); }
      const n = Math.max(1, Math.ceil(dt * w / 0.25)), h = dt / n;
      for (let i = 0; i < n; i++) {
        st.v += (w * w * (target - st.x) - 2 * z * w * st.v) * h;
        st.x += st.v * h;
      }
      obj[key] = st.x;
      return st;
    };
    this._spring = spring;
    const action = snap ? 2.2 : 1;
    const wBody = (rate > 12 ? 14 : 10) * action, wArm = (armRate > 12 ? 17 : 13) * action, wLeg = rate > 12 ? 24 : 15;
    const pos = this.body.position, rot = this.body.rotation;
    pos.uuid = this.body.uuid + 'p'; rot.uuid = this.body.uuid + 'r';
    spring(pos, 'y', P.bodyY, wBody * 1.1, 0.45);
    spring(rot, 'x', P.bodyX, wBody, 0.6); spring(rot, 'z', P.bodyZ, wBody * 0.8, 0.45); spring(rot, 'y', P.bodyYaw, wBody, 0.5);
    const spR = this.spine.rotation, chR = this.chest.rotation;
    spR.uuid = this.spine.uuid; chR.uuid = this.chest.uuid;
    spring(spR, 'x', P.spineX, wBody * 1.1, 0.5); spring(spR, 'y', P.spineY, wBody, 0.45);
    spring(chR, 'y', P.chestY, wBody * 1.15, 0.4); spring(chR, 'x', P.chestX, wBody, 0.5);
    // the head trails the body slightly and stabilises against the run
    const hR = this.head.rotation, nR = this.neck.rotation;
    hR.uuid = this.head.uuid; nR.uuid = this.neck.uuid;
    spring(hR, 'x', P.headX + (s.grounded && !s.flying ? -this.body.rotation.x * 0.15 : 0), 11, 0.6);
    spring(hR, 'z', P.headZ, 9, 0.55);
    spring(nR, 'y', P.headY - this.chest.rotation.y - this.body.rotation.y, 11, 0.7);
    for (const [side, A] of [[-1, P.L], [1, P.R]]) {
      const a = this.arms[side];
      const r1 = a.sh.rotation, r2 = a.el.rotation, r3 = a.fingers.rotation;
      r1.uuid = a.sh.uuid; r2.uuid = a.el.uuid; r3.uuid = a.fingers.uuid;
      spring(r1, 'x', A.sx, wArm, 0.42); spring(r1, 'y', A.sy, wArm, 0.5); spring(r1, 'z', A.sz, wArm, 0.45);
      spring(r2, 'x', A.el, wArm * 1.25, 0.38); // forearm lags and whips past the upper arm
      spring(r3, 'x', -0.12 - A.curl * 1.25, 20, 0.8);
      const c = Math.max(0, -r3.x) / 1.37; // the finger joints close after the knuckles, and the thumb folds over them
      a.f2.rotation.x = -0.1 - c * 1.6; a.f3.rotation.x = -0.08 - c * 1.1; a.t1.rotation.set(-0.35 - c * 0.35, -0.9 * c * side, (0.75 - 0.5 * c) * side); a.t2.rotation.x = -0.1; a.t2.rotation.z = -0.8 * c * side;
    }
    const lg = this.legs;
    for (const [side, hip, kn, an, hz] of [[-1, P.lHip, P.lKn, P.lAn, -P.lHipZ], [1, P.rHip, P.rKn, P.rAn, -P.rHipZ]]) {
      const l = lg[side];
      const r1 = l.hip.rotation, r2 = l.kn.rotation, r3 = l.an.rotation;
      r1.uuid = l.hip.uuid; r2.uuid = l.kn.uuid; r3.uuid = l.an.uuid;
      spring(r1, 'x', -hip, wLeg, 0.8); spring(r2, 'x', kn, wLeg * 1.1, 0.75); spring(r3, 'x', an, wLeg, 0.8);
      spring(r1, 'z', hz, wLeg * 0.7, 0.8); spring(r3, 'z', -hz, wLeg * 0.7, 0.8); // feet stay flat when the legs spread
    }
    this.punchFist = P.R.curl;

    this.jetMat.opacity = lerpA(this.jetMat.opacity, jet * (0.55 + Math.random() * 0.2), Math.min(1, dt * 12));
    // palm thrusters: drive flight, off for a clenched fist; flicker with a little noise
    const thrust = s.flying ? Math.min(1.3, 0.3 + clamp(s.fwdSpeed / 90, 0, 1) * 0.7 + (s.boost ? 0.3 : 0) + Math.max(0, s.vSpeed) / 40) : 0;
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
