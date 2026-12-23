// THE CROWD: people out on the pavements. They stroll the sidewalks, stop to look up when something big
// happens, and run when it gets close: away from the danger, arms over their heads, screaming. A blast
// knocks them flat (they get back up, dazed, and keep running), and the flood sweeps them along.
// Built from a few instanced meshes, so a couple of hundred cost very little.
import * as THREE from 'three';
import { outfit, dress } from './people.js?v=1798064427';

const ROADS = [-176, -132, -88, -44, 0, 44, 88, 132, 176];
const OFF = 6.4; // sidewalk centre line from the road centre
const LINES = []; // sidewalk lines: { axis: 'x' (runs along x at fixed z) | 'z', at }
for (const c of ROADS) for (const s of [-1, 1]) { const at = c + s * OFF; if (Math.abs(at) < 172) { LINES.push({ axis: 'x', at }); LINES.push({ axis: 'z', at }); } }
const CROSS = []; for (const c of ROADS) for (const s of [-1, 1]) { const at = c + s * OFF; if (Math.abs(at) < 172) CROSS.push(at); }
const SHIRTS = [0xb33a2e, 0x2f5f9e, 0xe0c24a, 0x3d8a55, 0xe6e2d8, 0x2a2a2e, 0x8a3d8a, 0xd8732c, 0x6fa3c8, 0x9a9a9a];
const PANTS = [0x2a3346, 0x1d1d22, 0x5a4a3a, 0x3d4a5a, 0x6a6a6a, 0x2b4a3a];
const HAIR = [0x16100c, 0x2a1a10, 0x4a2e18, 0x7a5230, 0xb08a4e, 0x8a8680, 0x5a2c16];
const SHOES = [0x17171a, 0x3a2416, 0xd8d4cc, 0x6a2020, 0x28384e];
const SKIN = [0xf1c8a8, 0xd9a47e, 0xb07a55, 0x8a5a3a, 0x5e3b26, 0xe8b894];
const _m = new THREE.Matrix4(), _b = new THREE.Matrix4(), _p = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1), _v = new THREE.Vector3(), _a = new THREE.Vector3(), _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

export class Crowd {
  constructor(g, n = 180) {
    this.g = g; // { scene, vox, sfx, water(x, z) -> level|null, current(x, z, out) -> strength, onPanic(n) }
    // who wears what
    let s0 = 4242; const r0 = () => { s0 = (s0 * 16807) % 2147483647; return s0 / 2147483647; }, any = (a) => a[Math.floor(r0() * a.length)];
    const looks = Array.from({ length: n }, () => ({ skin: any(SKIN), pants: any(PANTS), hair: any(HAIR), shoes: any(SHOES), look: r0() }));
    const mk = (geo, part, trim) => { const count = geo.per * n; dress(geo, n, geo.per, (i) => ({ ...looks[i], trim: looks[i][trim] })); const m = new THREE.InstancedMesh(geo, outfit(part), count); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.scene.add(m); return m; };
    const torso = new THREE.CapsuleGeometry(0.2, 0.42, 3, 8); torso.scale(1, 1, 0.72);
    torso.per = 1; this.torso = mk(torso, 'torso', 'pants');
    const head = new THREE.SphereGeometry(0.13, 16, 12); head.per = 1; this.head = mk(head, 'head', 'hair');
    const leg = new THREE.BoxGeometry(0.15, 0.84, 0.17); leg.translate(0, -0.42, 0);
    leg.per = 2; this.legs = mk(leg, 'leg', 'shoes');
    const arm = new THREE.BoxGeometry(0.1, 0.6, 0.11); arm.translate(0, -0.28, 0);
    arm.per = 2; this.arms = mk(arm, 'arm', 'pants');
    this.people = [];
    let seed = 777; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < n; i++) {
      const L = LINES[Math.floor(r() * LINES.length)];
      const along = (r() - 0.5) * 330;
      const P = {
        i, line: L, p: new THREE.Vector3(), dir: r() < 0.5 ? 1 : -1, speed: 1.1 + r() * 0.7, phase: r() * 10, side: (r() - 0.5) * 1.6,
        state: 'walk', t: 0, panic: 0, yaw: 0, v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), tall: 0.92 + r() * 0.16, look: 0,
        flee: new THREE.Vector3(), from: new THREE.Vector3(), pause: 0,
      };
      this._place(P, along);
      this.torso.setColorAt(i, _c.set(SHIRTS[Math.floor(r() * SHIRTS.length)]));
      this.head.setColorAt(i, _c.set(looks[i].skin));
      const pc = looks[i].pants;
      this.legs.setColorAt(i * 2, _c.set(pc)); this.legs.setColorAt(i * 2 + 1, _c.set(pc));
      this.torso.getColorAt(i, _c); this.arms.setColorAt(i * 2, _c); this.arms.setColorAt(i * 2 + 1, _c);
      this.people.push(P);
    }
    for (const m of [this.torso, this.head, this.legs, this.arms]) m.instanceColor.needsUpdate = true;
    this.screamK = 0;
  }

  _place(P, along) {
    const L = P.line, a = Math.max(-168, Math.min(168, along));
    if (L.axis === 'x') P.p.set(a, 0, L.at + P.side * 0.5); else P.p.set(L.at + P.side * 0.5, 0, a);
  }
  _along(P) { return P.line.axis === 'x' ? P.p.x : P.p.z; }

  // something frightening happened at p: people within r look, people closer run
  alarm(p, r, k = 1) {
    let n = 0;
    for (const P of this.people) {
      if (P.state === 'down' || P.state === 'fly') continue;
      const d = Math.hypot(P.p.x - p.x, P.p.z - p.z);
      if (d > r) continue;
      if (d < r * 0.75 || k > 1.5) {
        if (P.state !== 'flee') n++;
        P.state = 'flee'; P.panic = Math.max(P.panic, 7 + Math.random() * 6 + k * 3); P.from.copy(p); P.pause = Math.random() * 0.4;
      } else if (P.state === 'walk') { P.state = 'look'; P.t = 1.5 + Math.random() * 2; P.from.copy(p); }
    }
    if (n > 0) { this.screamK += n; this.g.onPanic?.(n); }
    return n;
  }
  // a blast: close people are thrown, the rest run
  blast(c, radius, strength) {
    if (strength < 4) return;
    this.alarm(c, radius * 2.5 + 15, strength / 20);
    for (const P of this.people) {
      if (P.state === 'fly') continue;
      _v.set(P.p.x - c.x, P.p.y + 1 - c.y, P.p.z - c.z); const d = _v.length();
      if (d > radius) continue;
      const f = (1 - d / radius) * strength * 0.6;
      if (f < 3) continue;
      _v.divideScalar(d || 1);
      P.v.set(_v.x * f, Math.min(14, 2.5 + f * 0.45 + Math.max(0, _v.y) * f * 0.3), _v.z * f);
      P.w.set((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 9);
      P.state = 'fly'; P.t = 0;
    }
  }
  // something big walking or rolling through: people in its path are shoved aside
  bump(at, r, vel) {
    const sp = vel.length();
    for (const P of this.people) {
      if (P.state === 'fly' || P.state === 'down') continue;
      const dx = P.p.x - at.x, dz = P.p.z - at.z, d = Math.hypot(dx, dz);
      if (d > r + 0.35 || Math.abs(P.p.y + 0.9 - at.y) > 2.2) continue;
      if (sp > 9) { P.v.set(vel.x * 0.6 + dx / (d || 1) * 3, 3 + sp * 0.12, vel.z * 0.6 + dz / (d || 1) * 3); P.w.set((Math.random() - 0.5) * 8, 0, (Math.random() - 0.5) * 8); P.state = 'fly'; P.t = 0; }
      else { P.p.x += dx / (d || 1) * 0.08; P.p.z += dz / (d || 1) * 0.08; if (P.state === 'walk') { P.state = 'flee'; P.panic = 3; P.from.copy(at); } }
    }
  }

  update(dt, time, camPos) {
    const g = this.g;
    let near = 0;
    for (const P of this.people) {
      P.phase += dt * (P.state === 'flee' ? 11 : 6) * (P.state === 'look' || P.state === 'down' ? 0 : 1);
      const water = g.water?.(P.p.x, P.p.z);
      if (P.state === 'fly') {
        P.t += dt; P.v.y -= 22 * dt; P.p.addScaledVector(P.v, dt);
        _q.setFromEuler(_e.set(P.w.x * dt, P.w.y * dt, P.w.z * dt)); P.q.premultiply(_q);
        const vox = g.vox;
        if (vox.solidAt(P.p.x, P.p.y + 0.5, P.p.z)) { P.p.addScaledVector(P.v, -dt); P.v.x *= -0.3; P.v.z *= -0.3; }
        if (P.p.y <= 0) { P.p.y = 0; if (P.v.y < -3) { P.v.y *= -0.25; P.v.x *= 0.5; P.v.z *= 0.5; P.w.multiplyScalar(0.5); } else { P.state = 'down'; P.t = 2.5 + Math.random() * 2.5; P.v.set(0, 0, 0); } }
        if (P.t > 6) { P.p.y = 0; P.state = 'down'; P.t = 2; }
      } else if (P.state === 'down') {
        // lying flat, then up again (and off they run)
        _e.setFromQuaternion(P.q); P.q.setFromEuler(_e.set(-Math.PI / 2, P.yaw, 0, 'YXZ'));
        P.t -= dt;
        if (P.t <= 0) { P.state = 'flee'; P.panic = 8; P.q.identity(); this._snap(P); }
      } else {
        // pick a heading: strolling along the sidewalk, or running along it away from the danger
        let speed = P.speed;
        if (P.state === 'look') { P.t -= dt; speed = 0; if (P.t <= 0) P.state = 'walk'; }
        if (P.state === 'flee') {
          P.panic -= dt; P.pause -= dt;
          if (P.pause > 0) speed = 0;
          else {
            speed = 4.6 + P.speed * 1.2;
            const L = P.line, away = L.axis === 'x' ? P.p.x - P.from.x : P.p.z - P.from.z;
            P.dir = away >= 0 ? 1 : -1;
            // at a crossing, switch to the cross street if it leads further away
            for (const c of CROSS) {
              const a = this._along(P);
              if (Math.abs(a - c) < 0.6 && (P.lastCross !== c)) {
                P.lastCross = c;
                const other = L.axis === 'x' ? Math.abs(P.p.z - P.from.z) : Math.abs(P.p.x - P.from.x);
                if (other > Math.abs(away) * 0.6 && Math.random() < 0.7) { P.line = LINES.find((l) => l.axis !== L.axis && Math.abs(l.at - c) < 0.01) || L; this._snap(P); }
                break;
              }
            }
          }
          if (P.panic <= 0) P.state = 'walk';
        } else if (P.state === 'walk') {
          for (const c of CROSS) { const a = this._along(P); if (Math.abs(a - c) < 0.4 && P.lastCross !== c) { P.lastCross = c; if (Math.random() < 0.3) { P.line = LINES.find((l) => l.axis !== P.line.axis && Math.abs(l.at - c) < 0.01) || P.line; P.dir = Math.random() < 0.5 ? 1 : -1; this._snap(P); } break; } }
        }
        if (water != null && water > 0.12) { speed *= water > 0.5 ? 0.4 : 0.75; if (P.state !== 'flee') { P.state = 'flee'; P.panic = 6; P.from.set(P.p.x - 1, 0, P.p.z - 1); } }
        const ax = P.line.axis === 'x' ? 1 : 0;
        let a = this._along(P) + P.dir * speed * dt;
        if (a > 169 || a < -169) { P.dir *= -1; a = Math.max(-169, Math.min(169, a)); }
        // street furniture and rubble on the pavement: step around it, or turn back
        const nx = ax ? a : P.p.x, nz = ax ? P.p.z : a;
        if (g.vox.solidAt(nx, 0.8, nz) && g.vox.solidAt(nx, 1.6, nz)) { P.dir *= -1; }
        else if (ax) P.p.x = a; else P.p.z = a;
        if (water != null && water > 0.2) {
          const s = g.current?.(P.p.x, P.p.z, _a) || 0;
          if (s > 0.05) { P.p.x += _a.x * s * 5 * dt; P.p.z += _a.z * s * 5 * dt; }
        }
        P.p.y = 0;
        const yawWant = P.state === 'look' ? Math.atan2(P.from.x - P.p.x, P.from.z - P.p.z) : ax ? (P.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (P.dir > 0 ? 0 : Math.PI);
        let dy = yawWant - P.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); P.yaw += dy * Math.min(1, dt * 8);
        P.q.setFromAxisAngle(UP, P.yaw);
        P.look = speed;
      }
      if (P.state === 'flee' && camPos && P.p.distanceToSquared(camPos) < 3600) near++;
      this._write(P, water);
    }
    for (const m of [this.torso, this.head, this.legs, this.arms]) m.instanceMatrix.needsUpdate = true;
    // screams: a burst when a lot of people start running, and the odd one while they're still running nearby
    this.screamK = Math.max(0, this.screamK - dt * 6);
    if (this.screamK > 2 || (near > 2 && Math.random() < dt * 0.8)) { this.g.sfx?.scream?.(Math.min(4, this.screamK / 3 + near / 4)); this.screamK = Math.max(0, this.screamK - 4); }
  }
  // back onto the centre of whatever sidewalk line it's now on
  _snap(P) { if (P.line.axis === 'x') P.p.z = P.line.at + P.side * 0.5; else P.p.x = P.line.at + P.side * 0.5; }

  _write(P, water) {
    const i = P.i, k = P.tall, run = P.state === 'flee' && P.pause <= 0, walking = P.state === 'walk' || run;
    const sw = walking ? Math.sin(P.phase) * (run ? 0.85 : 0.45) : 0;
    const bob = walking ? Math.abs(Math.cos(P.phase)) * (run ? 0.06 : 0.03) : 0;
    _s.set(k, k, k);
    _b.compose(P.p, P.q, _s);
    const lean = run ? 0.18 : 0;
    // torso and head
    _m.makeRotationX(lean).setPosition(0, 1.12 + bob, 0); this.torso.setMatrixAt(i, _p.multiplyMatrices(_b, _m));
    _m.makeTranslation(0, 1.6 + bob, 0.04 + lean * 0.5); this.head.setMatrixAt(i, _p.multiplyMatrices(_b, _m));
    // legs swing from the hips
    for (const s of [-1, 1]) {
      _m.makeRotationX(sw * s).setPosition(s * 0.1, 0.86 + bob, 0);
      this.legs.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), _p.multiplyMatrices(_b, _m));
    }
    // arms: swinging while walking, flung over the head while running for it, limp while down
    for (const s of [-1, 1]) {
      let rx = -sw * s * 0.8, rz = s * 0.12;
      if (run) { rx = -2.7 + Math.sin(P.phase * 1.3 + s) * 0.35; rz = s * 0.35; }
      else if (P.state === 'look') { rx = s > 0 ? -1.6 : 0.1; rz = s * 0.1; } // pointing at it
      else if (P.state === 'fly') { rx = -2 + Math.sin(P.phase * 3 + s) * 0.8; rz = s * 0.9; }
      _q.setFromEuler(_e.set(rx, 0, rz)); _m.makeRotationFromQuaternion(_q).setPosition(s * 0.27, 1.43 + bob, 0);
      this.arms.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), _p.multiplyMatrices(_b, _m));
    }
  }

  // Everyone back on the pavements, calm.
  reset() { for (const P of this.people) { P.state = 'walk'; P.q.identity(); P.v.set(0, 0, 0); this._place(P, (Math.random() - 0.5) * 330); } }
}
