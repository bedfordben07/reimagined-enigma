// The Umbral Reach, invaded. Its dark-twin towers and the city hanging upside down overhead are made of
// breakable blocks (blocks.js): knock out a tower's base and the top comes down; cut a hanging tower and
// everything below the cut drops 500 m onto the plain.
// It is also full of enemies:
//   SHADES  — shadow copies of the town's robots, rising out of pools of violet light. They run you down and
//             leap at you if you try to stay out of reach.
//   WRAITHS — shades that float, circling at a distance and throwing seeking bolts of dark light.
//   THE UMBRAL SOVEREIGN — a 17 m crystal-crowned tyrant (an original design) asleep on a crystal throne at the
//             far end of the plaza. Get close and it wakes: it fights like the Colossus, and also calls up its
//             shades and splits the ground under you with crystal spikes.
// All of them use the boss interface, so every power hits them, and they follow you home through an open
// rift and keep fighting in town. Close the rift and the ones still in the Reach wait there.
import * as THREE from 'three';
import { RIFT, inRift, groundH } from './world.js?v=1798107675';
import { FlyerFoe } from './foes.js?v=1798107675';
import { Colossus } from './boss.js?v=1798107675';
import { Robot } from './robot.js?v=1798107675';
import { turnTo } from './motion.js?v=1798107675';
import { SHADE, SOVEREIGN } from './designs.js?v=1798107675';
import { facadeMaterial } from './blocks.js?v=1798107675';
import { crystal, crystalGeometry, fuse } from './realm.js?v=1798107675';
import { extrude } from './geom.js?v=1798107675';

const C = new THREE.Vector3(RIFT.x, 0, RIFT.z);
export const THRONE = new THREE.Vector3(RIFT.x, 0, RIFT.z - 260);
const ARRIVE = new THREE.Vector3(RIFT.x, 0, RIFT.z + 22);
const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const inTown = (x, z) => x > -182 && x < 382 && Math.abs(z) < 182;
const floorAt = (x, z) => (inTown(x, z) ? 0 : groundH(x, z));
const VIOLET = new THREE.Color(2.2, 0.8, 5);

// ---------------------------------------------------------------- the dark-twin city
export function buildReachCity(blocks, parent, obsidianId) {
  const { mat } = facadeMaterial({ roughness: 0.5, metalness: 0.4, cell: [2, 4], lancet: true, glow: [0.42, 0.15, 1.0], dark: [0.015, 0.01, 0.04], lit: 1, litShare: 0.26, envMapIntensity: 0.15 });
  blocks.style('obsidian', { material: mat, debrisMat: obsidianId, dust: 0x3a2a55, parent });
  let seed = 4242; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const S = 4, placed = [], col = new THREE.Color();
  const tone = () => col.setHSL(0.74 + rnd() * 0.06, 0.35, 0.035 + rnd() * 0.035).getHex();
  const free = (x, z, r) => placed.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + r + 14);
  // standing towers
  for (let tries = 0, n = 0; n < 30 && tries < 400; tries++) {
    const a = rnd() * Math.PI * 2, d = 130 + rnd() * 600;
    const nx = 3 + Math.floor(rnd() * 4), nz = 3 + Math.floor(rnd() * 4), ny = 8 + Math.floor(rnd() * rnd() * 22);
    const x = Math.round((C.x + Math.cos(a) * d) / S) * S, z = Math.round((C.z + Math.sin(a) * d) / S) * S, r = Math.max(nx, nz) * S * 0.75;
    if (Math.hypot(x - ARRIVE.x, z - ARRIVE.z) < 70 + r || Math.hypot(x - THRONE.x, z - THRONE.z) < 120 + r || !free(x, z, r)) continue;
    placed.push({ x, z, r }); n++;
    const base = tone(), trim = col.setHSL(0.76, 0.5, 0.09).getHex(), set = 0.6 + rnd() * 0.25;
    blocks.add({ style: 'obsidian', tag: 'reach', x: x - nx * S / 2, y: 0, z: z - nz * S / 2, nx, ny, nz, s: S, anchor: 'ground',
      fill: (i, j, k) => {
        const edge = i === 0 || k === 0 || i === nx - 1 || k === nz - 1;
        if (nx > 3 && nz > 3 && j > ny * set && edge) return null;                 // setback
        if (j === ny - 1 && (i + k) % 2 && !(nx > 3 && nz > 3)) return null;       // crenellated crown
        if (!edge && j % 4 && j < ny * set && j !== ny - 1) return null;                 // hollow inside, a floor every 16 m
        return j % 6 === 5 ? trim : base;
      } });
  }
  // the city that hangs upside down from the sky
  for (let tries = 0, n = 0; n < 22 && tries < 400; tries++) {
    const a = rnd() * Math.PI * 2, d = rnd() * 700;
    const nx = 3 + Math.floor(rnd() * 4), nz = 3 + Math.floor(rnd() * 4), ny = 10 + Math.floor(rnd() * 22);
    const x = Math.round((C.x + Math.cos(a) * d) / S) * S, z = Math.round((C.z + Math.sin(a) * d) / S) * S;
    if (placed.some((p) => p.hang && Math.hypot(p.x - x, p.z - z) < p.r + Math.max(nx, nz) * S + 10)) continue;
    placed.push({ x, z, r: Math.max(nx, nz) * S * 0.75, hang: true }); n++;
    const base = tone(), set = 0.25 + rnd() * 0.2;
    blocks.add({ style: 'obsidian', tag: 'reach', x: x - nx * S / 2, y: 600 - ny * S, z: z - nz * S / 2, nx, ny, nz, s: S, anchor: 'ceiling',
      fill: (i, j, k) => {
        const edge = i === 0 || k === 0 || i === nx - 1 || k === nz - 1;
        if (nx > 3 && nz > 3 && j < ny * set && edge) return null;
        if (j === 0 && (i + k) % 2 && !(nx > 3 && nz > 3)) return null;
        return base;
      } });
  }
}

// ---------------------------------------------------------------- shades and wraiths
export class Shade extends FlyerFoe {
  constructor(g, kind = 'shade') {
    super(g, kind);
    this.name = kind === 'wraith' ? 'WRAITH' : 'SHADE';
    this.baseHp = kind === 'wraith' ? 180 : 260; this.score = 1200; this.isShade = true;
  }
  _build() {
    const c = new THREE.Color(this.kind === 'wraith' ? 0x40c0ff : 0xb050ff), r = this.robot = new Robot(SHADE, { name: this.name, eyeIntensity: 7, eyeColor: c, laserGlow: c.clone().multiplyScalar(4) });
    r.glowMat.emissive.copy(c);
  }
  spawnAt(p) {
    if (!this.robot) this._build();
    this.max = this.baseHp; this.hp = this.max; this.active = true; this.dead = false; this.state = 'rise'; this.rt = 0; this.t = 0;
    this.pos.copy(p); this.pos.y = floorAt(p.x, p.z) - 2.2; this.vel.set(0, 0, 0);
    this.cool = 1 + Math.random() * 1.5; this.shots = []; this.orb = Math.random() * 6.3; this.atkT = 0; this.poise = 60; this.riftPin = null;
    const R = this.robot; this.g.scene.add(R.root); R.root.visible = true; R.root.quaternion.identity(); R.root.scale.setScalar(this.kind === 'wraith' ? 0.95 : 1.05);
    this.g.fx.wave(_v.copy(p).setY(floorAt(p.x, p.z) + 0.2), 4, 0.6, VIOLET); this.g.fx.ring(_v, 5, 0.8);
  }
  _die() {
    this.dead = true; this.state = 'fall'; this.ft = 0; this.beam.visible = false;
    this.g.onDefeat?.(this);
  }
  _hit(pc) {
    const g = this.g; this.hitDone = true;
    g.knockPlayer(_a.subVectors(pc, this.pos).setY(0).normalize().add(_b.set(0, 0.35, 0)), 32, 'punch'); g.hurtPlayer(12); g.sfx.punch?.(0.5);
    g.fx.wave(pc.clone(), 2.5, 0.25, VIOLET);
  }
  _update(dt) {
    const g = this.g, R = this.robot, pl = g.player, pc = g.chest();
    this.t += dt;
    if (this.state === 'fall') { // it comes apart into violet smoke
      this.ft += dt; this.pos.y -= dt * 1.5;
      R.root.position.copy(this.pos); R.root.scale.setScalar(Math.max(0.01, 1.05 * (1 - this.ft / 1.1)));
      for (let i = 0; i < 3; i++) g.fx.sparks.emit(_v.copy(this.pos).add(_a.set((Math.random() - 0.5), 0.5 + Math.random() * 1.6, (Math.random() - 0.5))), _a.set((Math.random() - 0.5) * 3, 3 + Math.random() * 3, (Math.random() - 0.5) * 3), VIOLET, 0.6, -0.2, 0.03);
      R.root.updateMatrixWorld(true); this._shots(dt, pc);
      if (this.ft > 1.1) { this.active = false; g.scene.remove(R.root); R.root.scale.setScalar(1); for (const s of this.shots) g.scene.remove(s.m); this.shots = []; }
      return;
    }
    if (this.state === 'rise') {
      this.rt += dt; const fl = floorAt(this.pos.x, this.pos.z);
      this.pos.y = fl - 2.2 + Math.min(1, this.rt / 1.1) * (this.kind === 'wraith' ? 6 : 2.2);
      if (Math.random() < 0.5) g.fx.sparks.emit(_v.set(this.pos.x + (Math.random() - 0.5) * 2, fl + 0.1, this.pos.z + (Math.random() - 0.5) * 2), _a.set(0, 4, 0), VIOLET, 0.5, 0, 0.03);
      if (this.rt > 1.1) this.state = 'fly';
      this._pose(dt, _a.subVectors(pc, this.pos), 0, 0, false); return;
    }
    if (this._ragdoll(dt)) { this._shots(dt, pc); return; }
    const fl = floorAt(this.pos.x, this.pos.z);
    const to = _a.subVectors(pl.pos, this.pos), dh = Math.hypot(to.x, to.z);
    let punchT = 0, charge = 0;
    this.cool -= dt;
    const chest = _b.copy(this.pos); chest.y += 1.3;
    if (this.kind === 'wraith') {
      this.orb += dt * 0.55;
      const want = _v.set(pl.pos.x + Math.cos(this.orb) * 22, Math.max(fl + 6, pl.pos.y + 8), pl.pos.z + Math.sin(this.orb) * 22);
      this.vel.lerp(want.sub(this.pos).multiplyScalar(1.3).clampLength(0, 34), Math.min(1, dt * 2.5));
      if (this.cool <= 0 && dh < 100) { this.cool = 1.8 + Math.random() * 1.2; this._shot(chest.clone(), pc, 30, { home: 1.5, dmg: 9, r: 4, color: new THREE.Color(1.4, 2.4, 6), size: 0.7, life: 5 }); }
      this.pos.addScaledVector(this.vel, dt); if (this.pos.y < fl + 2) this.pos.y = fl + 2;
      if (Math.random() < 0.3) g.fx.sparks.emit(this.pos, _v.set(0, -2, 0), new THREE.Color(0.8, 1.4, 3.5), 0.5, 0, 0.04);
    } else {
      const grounded = this.pos.y <= fl + 0.05;
      if (this.atkT > 0) { // a wind-up and a haymaker
        this.atkT -= dt; const u = 1 - this.atkT / 0.55;
        if (u < 0.45) charge = u / 0.45; else { punchT = 1 - (u - 0.45) / 0.55; if (!this.hitDone && pc.distanceTo(chest) < 3) this._hit(pc); }
        this.vel.x *= Math.exp(-6 * dt); this.vel.z *= Math.exp(-6 * dt);
      } else if (grounded) {
        if (pl.pos.y - this.pos.y > 4 && pl.pos.y - this.pos.y < 30 && dh < 30 && this.cool <= 0) { // leap at you
          const T = 0.9; this.vel.set(to.x / T, (pc.y - chest.y) / T + 16 * T, to.z / T); this.cool = 2.5; this.hitDone = false; this.leap = true;
        } else if (dh > 2.2) { const sp = 10.5; this.vel.x += (to.x / dh * sp - this.vel.x) * Math.min(1, dt * 6); this.vel.z += (to.z / dh * sp - this.vel.z) * Math.min(1, dt * 6); }
        else if (this.cool <= 0) { this.atkT = 0.55; this.hitDone = false; this.cool = 1.1; }
        else { this.vel.x *= Math.exp(-8 * dt); this.vel.z *= Math.exp(-8 * dt); }
      }
      if (this.leap && !grounded) { charge = 0.6; if (!this.hitDone && pc.distanceTo(chest) < 2.6) this._hit(pc); }
      this.vel.y -= 32 * dt;
      this.pos.addScaledVector(this.vel, dt);
      if (this.pos.y < fl) { this.pos.y = fl; if (this.vel.y < 0) this.vel.y = 0; this.leap = false; }
    }
    // walls: hop up and over
    if ((inTown(this.pos.x, this.pos.z) && g.vox.solidAt(this.pos.x, this.pos.y + 1, this.pos.z)) || g.blocksAt?.(_v.set(this.pos.x, this.pos.y + 1, this.pos.z))) {
      this.pos.x -= this.vel.x * dt; this.pos.z -= this.vel.z * dt; this.vel.x *= -0.2; this.vel.z *= -0.2; if (this.kind !== 'wraith') this.vel.y = 11;
    }
    this._shots(dt, pc);
    this._pose(dt, _a.subVectors(pc, this.pos), punchT, charge, this.kind === 'wraith');
  }
  _pose(dt, to, punchT, charge, flying) {
    const R = this.robot, v = this.vel;
    this.yaw = turnTo(this.yaw, Math.atan2(to.x, to.z), 9, dt, 12);
    R.root.position.copy(this.pos); R.root.rotation.set(0, this.yaw, 0);
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    R.animate({ dt, flying, grounded: !flying, hSpeed: Math.hypot(v.x, v.z), fwdSpeed: v.x * sy + v.z * cy, sideSpeed: v.x * cy - v.z * sy, vSpeed: v.y, boost: false,
      aimPitch: -Math.atan2(to.y, Math.hypot(to.x, to.z)), aimYawRel: 0, charge, punchT: Math.max(0, punchT), holding: false, throwWind: 0, throwT: 0, laser: false, tk: false, clapT: 0 });
    R.root.updateMatrixWorld(true);
  }
  _shots(dt, pc) {
    const g = this.g;
    for (const s of this.shots) {
      s.life -= dt;
      if (s.home) s.v.lerp(_v.subVectors(pc, s.p).setLength(s.v.length()), Math.min(1, dt * s.home));
      s.p.addScaledVector(s.v, dt); s.m.position.copy(s.p);
      if (Math.random() < 0.5) g.fx.sparks.emit(s.p, _v.set(0, 0, 0), new THREE.Color(1.2, 1.6, 4), 0.25, 0, 0.03);
      const hitP = s.p.distanceTo(pc) < 1.4;
      if (hitP || s.life <= 0 || s.p.y < floorAt(s.p.x, s.p.z) + 0.2 || (inTown(s.p.x, s.p.z) && g.vox.solidAt(s.p.x, s.p.y, s.p.z))) {
        s.dead = true; g.scene.remove(s.m);
        g.fx.wave(s.p.clone(), s.r, 0.3, new THREE.Color(1.4, 1.6, 4)); g.sfx.boom(0.6);
        if (inTown(s.p.x, s.p.z)) g.smash(s.p.clone(), 1.1, { outward: 6, up: 3, max: 200 });
        g.blastAll(s.p.clone(), s.r, 14, null, 0.5);
        const pd = s.p.distanceTo(pc); if (pd < s.r) { g.knockPlayer(_v.subVectors(pc, s.p), 18 * (1 - pd / (s.r + 1))); g.hurtPlayer(s.dmg * (1 - pd / (s.r + 1))); }
      }
    }
    if (this.shots.some((s) => s.dead)) this.shots = this.shots.filter((s) => !s.dead);
  }
}

// ---------------------------------------------------------------- the Umbral Sovereign
const _q1 = new THREE.Quaternion();
export class Sovereign extends Colossus {
  constructor(g) {
    super(g);
    this.S = 9; this.name = 'THE UMBRAL SOVEREIGN'; this.baseHp = 9000; this.walkSpeed = 8; this.reach = 14; this.dropH = 34; this.score = 30000;
    this.beam.material.color.setRGB(3.5, 1.4, 9);
    this.rockMat = new THREE.MeshStandardMaterial({ color: 0x150c22, emissive: 0x5a1aa8, emissiveIntensity: 0.6, roughness: 0.4, metalness: 0.5, flatShading: true });
    this.crysMat = crystal({ deep: 0x12062a, bright: 0x8a3cff, rim: 0xe0c4ff, power: 1.3 });
    this.crysGeo = [1, 2, 3].map((i) => crystalGeometry(80 + i, 3).scale(7, 7.5, 7)); this.crownGeo = crystalGeometry(90, 0).scale(7, 2, 7).translate(0, -1, 0);
    this.spikes = [];
  }
  _build() {
    const r = this.robot = this._rig(SOVEREIGN, 10);
    // a crown of crystal spikes and crystals growing from the shoulders
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2, m = new THREE.Mesh(this.crownGeo, this.crysMat);
      m.scale.set(0.035, 0.13 + (i % 2) * 0.06, 0.035); m.position.set(Math.cos(a) * 0.085, 0.24, Math.sin(a) * 0.095 - 0.015); m.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); m.userData.noOutline = true; r.head.add(m);
    }
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(this.crownGeo, this.crysMat); m.scale.set(0.04, 0.16 - i * 0.03, 0.04);
      m.position.set(side * (0.02 + i * 0.035), 0.15 - i * 0.02, -0.03 - i * 0.03); m.rotation.z = -side * (0.5 + i * 0.2); m.userData.noOutline = true; r.arms[side].sh.add(m);
    }
  }
  spawn(near, level = 0, at = null) {
    super.spawn(near, level, at);
    this.sumT = 10; this.spT = 6; this.noRift = false;
  }
  _update(dt) {
    super._update(dt);
    if (!this.dead && this.state === 'walk') {
      this.sumT -= dt; if (this.sumT <= 0) { this.sumT = 16; this.g.summon?.(this.pos); this.g.banner?.('THE SOVEREIGN', 'calls up its shades', 1.2); }
      this.spT -= dt;
      if (this.spT <= 0) {
        this.spT = 7 + Math.random() * 3;
        const p = this.g.player.pos;
        for (let i = 0; i < 3; i++) { const q = new THREE.Vector3(p.x + (i ? (Math.random() - 0.5) * 12 : 0), 0, p.z + (i ? (Math.random() - 0.5) * 12 : 0)); q.y = floorAt(q.x, q.z); this.spikes.push({ p: q, t: -i * 0.25, m: null }); }
      }
    }
    this._spikes(dt);
  }
  // the ground splits under you: a warning glow, then a cluster of crystal spears
  _spikes(dt) {
    const g = this.g;
    for (const s of this.spikes) {
      s.t += dt;
      if (s.t < 0) continue;
      if (s.t < 0.9) {
        if (Math.random() < dt * 14) g.fx.sparks.emit(_v.set(s.p.x + (Math.random() - 0.5) * 7, s.p.y + 0.1, s.p.z + (Math.random() - 0.5) * 7), _a.set(0, 5, 0), VIOLET, 0.4, 0, 0.03);
        if (!s.warned) { s.warned = true; g.fx.ring(s.p.clone().setY(s.p.y + 0.1), 5, 0.9); }
      } else if (!s.m) {
        s.m = new THREE.Group(); s.m.position.copy(s.p);
        for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(this.crysGeo[i % 3], this.crysMat); c.position.set((Math.random() - 0.5) * 5, -1, (Math.random() - 0.5) * 5); c.rotation.set((Math.random() - 0.5) * 0.7, Math.random() * 3, (Math.random() - 0.5) * 0.7); c.scale.setScalar(0.8 + Math.random() * 1.1); c.castShadow = true; s.m.add(c); }
        s.m.scale.setScalar(0.01); g.scene.add(s.m);
        g.fx.wave(s.p.clone().setY(s.p.y + 1), 7, 0.35, VIOLET); g.sfx.boom(1); g.shake(0.2);
        g.smash(s.p.clone().setY(s.p.y + 2), 2.6, { outward: 8, up: 9, max: 500 }); g.blastAll(s.p.clone(), 8, 30, null, 1.2);
        const pl = g.player, dh = Math.hypot(pl.pos.x - s.p.x, pl.pos.z - s.p.z);
        if (dh < 4.5 && pl.pos.y - s.p.y < 9) { g.knockPlayer(_a.set(pl.pos.x - s.p.x, 0, pl.pos.z - s.p.z).normalize().multiplyScalar(0.4).add(UP), 45); g.hurtPlayer(24); }
      } else {
        const k = s.t < 3.4 ? Math.min(1, (s.t - 0.9) / 0.15) : Math.max(0.01, 1 - (s.t - 3.4) / 0.8);
        s.m.scale.setScalar(k);
        if (s.t > 4.2) { g.scene.remove(s.m); s.dead = true; }
      }
    }
    if (this.spikes.some((s) => s.dead)) this.spikes = this.spikes.filter((s) => !s.dead);
  }
  clearSpikes() { for (const s of this.spikes) if (s.m) this.g.scene.remove(s.m); this.spikes = []; }
}

// ---------------------------------------------------------------- the throne and the invasion
export class Reach {
  constructor(g) {
    // g: { scene, fx, sfx, rift, shadeCtx, bossCtx, bossPool, player, banner, track(b), news }
    this.g = g; this.shades = []; this.spawnT = 3; this.inT = 0; this.sov = null; this.beatenAt = -1e9; this.time = 0;
    // the throne: a stepped obsidian dais with a seat backed by a fan of glowing crystal
    const R = new THREE.Group(); R.position.copy(THRONE); g.rift.root.add(R); this.throne = R;
    const obs = g.rift.hewn, crys = g.rift.crystal, rock = [], rim = [];
    // eight-sided steps with a lit seam under each lip
    [[34, 2], [26, 2], [18, 2]].forEach(([r, h], i) => {
      const y = i * 2; rock.push(new THREE.CylinderGeometry(r + 0.5, r + 1.5, h - 0.5, 8).translate(0, y + (h - 0.5) / 2, 0), new THREE.CylinderGeometry(r, r + 0.35, 0.36, 8).translate(0, y + h - 0.18, 0));
      rim.push(new THREE.CylinderGeometry(r + 0.42, r + 0.42, 0.14, 8, 1, true).translate(0, y + h - 0.43, 0));
    });
    // the seat: a block cut with a slope, high arms, and a back of black blades that the crystal bursts through
    const S = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), put = (geo, x, y, z) => rock.push(geo.translate(x, y, z));
    put(extrude(S([[-6.4, 0], [6.4, 0], [5.6, 3.4], [-5.6, 3.4]]), 8, 0.35, 3), 0, 6, -2);
    for (const side of [-1, 1]) {
      put(extrude(S([[0, 0], [9.5, 0], [9.9, 5.4], [8.6, 6.8], [0.5, 7.6]]), 1.5, 0.25, 3).rotateY(-Math.PI / 2), side * 6.2, 6, -6.4);
      for (let i = 0; i < 4; i++) { const h = 17 - i * 3.4; put(extrude(S([[-1.1, 0], [1.1, 0], [0.75, h * 0.6], [0.0, h], [-0.6, h * 0.55]]), 0.9, 0.2, 2).rotateZ(-side * (0.1 + i * 0.2)), side * (2.4 + i * 2.1), 6, -7.4 - i * 0.5); }
    }
    const dais = new THREE.Mesh(fuse(rock), obs); dais.castShadow = dais.receiveShadow = true; R.add(dais);
    R.add(new THREE.Mesh(fuse(rim), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.6, 3.6) })));
    this.fan = new THREE.Group(); R.add(this.fan); const spear = [0, 1, 2].map((i) => crystalGeometry(100 + i, 2 + i));
    for (let i = 0; i < 9; i++) {
      const a = (i - 4) * 0.2, h = 20 + (4 - Math.abs(i - 4)) * 6.5, m = new THREE.Mesh(spear[i % 3], crys);
      m.scale.set(16, h, 16); m.position.set(Math.sin(a) * 9, 6, -9.5 - Math.cos(a) * 1.5); m.rotation.set(-0.08, i * 1.3, -a, 'ZXY'); m.castShadow = true; this.fan.add(m);
    }
    for (let i = 0; i < 10; i++) { // a ring of crystal pillars round the dais
      const a = (i / 10) * Math.PI * 2 + 0.31, h = 19 + (i % 3) * 6, m = new THREE.Mesh(spear[(i + 1) % 3], crys);
      m.scale.set(h * 0.9, h, h * 0.9); m.position.set(Math.cos(a) * 46, -0.6, Math.sin(a) * 46); m.rotation.set(Math.sin(a) * 0.1, i * 2.1, -Math.cos(a) * 0.1); m.castShadow = true; R.add(m);
    }
    const L = new THREE.PointLight(0xa060ff, 900, 120, 1.6); L.position.set(0, 24, 0); R.add(L); this.light = L;
  }
  _active() { return this.shades.filter((s) => s.active); }
  spawnShade(kind, at) {
    let s = this.shades.find((x) => !x.active && x.kind === kind);
    if (!s) { s = new Shade(this.g.shadeCtx, kind); this.shades.push(s); this.g.bossPool.push(s); }
    s.spawnAt(at); return s;
  }
  // a handful round a point (the Sovereign's summons; the spawn menu)
  summon(at, n = 3) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, d = 10 + Math.random() * 14; this.spawnShade(Math.random() < 0.3 ? 'wraith' : 'shade', _v.set(at.x + Math.cos(a) * d, 0, at.z + Math.sin(a) * d)); }
  }
  _sov() {
    if (!this.sov) { this.sov = new Sovereign(this.g.bossCtx); this.sov.g = Object.assign(Object.create(this.g.bossCtx), { summon: (p) => this.summon(p, 3) }); this.g.bossPool.push(this.sov); }
    return this.sov;
  }
  // the dormant Sovereign on its throne: shown as a statue until you come near
  _statue(on) {
    const s = this._sov(); if (!s.robot) s._build();
    const R = s.robot.root;
    if (on && !s.active) {
      if (R.parent !== this.throne) { this.throne.add(R); R.position.set(0, 6, 1); R.scale.setScalar(s.S / 1); R.rotation.set(0, 0, 0); R.quaternion.identity(); R.visible = true; }
      s.robot.animate({ dt: 0.016, flying: false, grounded: true, hSpeed: 0, fwdSpeed: 0, sideSpeed: 0, vSpeed: 0, boost: false, aimPitch: 0.2, aimYawRel: 0, charge: 0.15, punchT: 0, holding: false, throwWind: 0, throwT: 0, laser: false, tk: false, clapT: 0 });
    } else if (!on && R.parent === this.throne) this.throne.remove(R);
  }
  update(dt, time) {
    const g = this.g, pl = g.player, rift = g.rift;
    this.time = time;
    const inside = rift.inside;
    const s = this._sov();
    if (inside) {
      this.inT += dt;
      this.fan.visible = !(s.dead || time - this.beatenAt < 90);
      this.light.intensity = this.fan.visible ? 700 + Math.sin(time * 2) * 200 : 0;
      // the Sovereign: asleep on its throne until you come near
      const ready = !s.active && time - this.beatenAt > 90;
      this._statue(ready);
      if (ready && Math.hypot(pl.pos.x - THRONE.x, pl.pos.z - THRONE.z) < 150) {
        this._statue(false); s.spawn(pl.pos, 0, THRONE.clone().add(_v.set(0, 0, 16))); s.noRift = false;
        g.track?.(s); g.fx.wave(THRONE.clone().add(_v.set(0, 14, 0)), 30, 0.6, VIOLET); g.sfx.boom(2); g.shake(0.5);
        g.banner('THE UMBRAL SOVEREIGN', 'it wakes', 3);
      }
      // shades rise out of the plain around you
      const live = this._active(), here = live.filter((x) => inRift(x.pos.x, x.pos.z)).length;
      this.spawnT -= dt;
      if (this.inT > 2.5 && this.spawnT <= 0 && here < (s.active && !s.dead ? 4 : 6) && live.length < 10) {
        this.spawnT = 3.5 + Math.random() * 2.5;
        const a = Math.random() * Math.PI * 2, d = 35 + Math.random() * 35;
        const at = _a.set(pl.pos.x + Math.cos(a) * d, 0, pl.pos.z + Math.sin(a) * d);
        if (inRift(at.x, at.z)) { this.spawnShade(Math.random() < 0.3 ? 'wraith' : 'shade', at); if (!this.toldShades) { this.toldShades = true; g.banner('SHADES', 'shadow copies of the town\'s robots · they follow you home through an open rift', 2.4); } }
      }
    } else { this.inT = 0; if (!s.active) this._statue(false); }
    if (s.dead && s.active && this.beatenAt < s.diedAt) {}
    if (s.dead && !this.wasDead) { this.beatenAt = time; this.fanBurst(); }
    this.wasDead = s.dead;
  }
  fanBurst() {
    const g = this.g; if (!this.fan.visible) return;
    const p = THRONE.clone().add(_v.set(0, 18, -7));
    for (let i = 0; i < 80; i++) g.fx.sparks.emit(p, _a.set((Math.random() - 0.5) * 50, Math.random() * 40, (Math.random() - 0.5) * 50), VIOLET, 1 + Math.random(), 1, 0.05);
    g.fx.wave(p, 40, 0.8, VIOLET);
    g.banner('THE THRONE SHATTERS', 'the Reach is quiet · for now', 3);
  }
  clear() {
    for (const s of this.shades) if (s.active) { s.active = false; s.dead = true; this.g.scene.remove(s.robot.root); for (const x of s.shots) this.g.scene.remove(x.m); s.shots = []; }
    if (this.sov) { this.sov.clearSpikes(); }
  }
}
