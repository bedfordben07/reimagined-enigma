// Up in orbit (all original designs):
//   KESTREL STATION — a space station 26 km up, over the hills north-west of town: a long truss with
//     habitat modules, a docking hub and wide solar wings. It's made of breakable blocks: punch through the
//     truss and the far end comes away and drifts off, tumbling.
//   SATELLITES — a few circle the station. Now and then one loses its orbit and comes down burning on the
//     town. Catch it (fly into it) before it hits, or it lands like a bomb.
//   THE NULL ARK — an alien mothership: a 260 m dark disc ringed with six amber pods and a blue eye
//     underneath. It drops out of orbit to hover over the town, rains plasma from its pods, launches fighter
//     drones and burns a beam through whatever is below it. Its hull shrugs off almost everything: break
//     the six pods and the eye opens; destroy the eye and the whole ship comes down.
import * as THREE from 'three';
import { groundH } from './world.js?v=1796673207';
import { facadeMaterial } from './blocks.js?v=1796673207';

const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);
const inTown = (x, z) => x > -182 && x < 382 && Math.abs(z) < 182;
const floorAt = (x, z) => (inTown(x, z) ? 0 : groundH(x, z));
export const STATION = new THREE.Vector3(-2600, 26000, -3400);

// ---------------------------------------------------------------- the station
export function buildStation(blocks, scene, steelId) {
  const { mat } = facadeMaterial({ roughness: 0.45, metalness: 0.55, cell: [4, 4], glow: [2.2, 2.0, 1.4], dark: [0.05, 0.06, 0.08], lit: 1, litShare: 0.55, envMapIntensity: 1 });
  blocks.style('station', { material: mat, debrisMat: steelId, dust: 0xc8ccd2 });
  const S = 4, NX = 64, NY = 9, NZ = 21; // 256 x 36 x 84 m
  const white = 0xd8dade, grey = 0x8a8f98, gold = 0xc89a3a, panel = 0x16265a, hub = 0xe8e4da;
  const cy = 4, cz = 10, mid = NX >> 1;
  const fill = (i, j, k) => {
    const dz = k - cz, dy = j - cy;
    if (Math.abs(dy) <= 0 && Math.abs(dz) <= 0) return (i % 4 === 0) ? gold : grey;              // the truss
    if (Math.abs(i - mid) <= 3 && Math.abs(dy) <= 3 && Math.abs(dz) <= 3 && dy * dy + dz * dz <= 10) return hub; // the docking hub
    for (const m of [mid - 14, mid - 8, mid + 8, mid + 14]) if (Math.abs(i - m) <= 2 && Math.abs(dy) <= 1 && Math.abs(dz) <= 1) return white; // habitat modules
    for (const m of [3, NX - 4]) if (Math.abs(i - m) <= 2 && dy === 0 && Math.abs(dz) <= 10 && dz !== 0) return panel;      // solar wings
    for (const m of [12, NX - 13]) if (Math.abs(i - m) <= 1 && dy === 0 && Math.abs(dz) <= 7 && dz !== 0) return panel;
    if (i === mid && dy === 4 && dz === 0) return gold;                                            // antenna mast
    return null;
  };
  const core = [];
  const St = blocks.add({ style: 'station', tag: 'station', x: STATION.x - NX * S / 2, y: STATION.y - NY * S / 2, z: STATION.z - NZ * S / 2, nx: NX, ny: NY, nz: NZ, s: S, anchor: 'core', space: true, fill });
  for (let i = mid - 1; i <= mid + 1; i++) core.push(blocks.ci(St, i, cy, cz));
  St.core = core;
  // the station's own lights
  const L = new THREE.PointLight(0xfff0d0, 250, 300, 1.5); L.position.copy(STATION).add(_v.set(0, 60, 0)); scene.add(L);
  return St;
}

// ---------------------------------------------------------------- satellites
function satMesh() {
  const G = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.6, 2.2), new THREE.MeshStandardMaterial({ color: 0xd8a640, metalness: 0.9, roughness: 0.35 }));
  const pm = new THREE.MeshStandardMaterial({ color: 0x1a2c66, metalness: 0.5, roughness: 0.3, emissive: 0x0a1030 });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(6, 0.08, 1.8), pm); p.position.x = s * 4.2; G.add(p); }
  const dish = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 8, 0, Math.PI * 2, 0, 1.1), new THREE.MeshStandardMaterial({ color: 0xeeeeee, side: THREE.DoubleSide, roughness: 0.5 }));
  dish.position.y = 1.9; dish.rotation.x = Math.PI; G.add(body, dish);
  G.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return G;
}
export class Satellites {
  constructor(g) {
    // g: { scene, fx, sfx, smash, blastAll, fire, player, chest(), hurtPlayer, knockPlayer, banner, news, score, shake, placeName }
    this.g = g; this.orbiting = []; this.falling = null; this.nextT = 240 + Math.random() * 120;
    for (let i = 0; i < 4; i++) { const m = satMesh(); g.scene.add(m); this.orbiting.push({ m, a: Math.random() * 6.3, r: 300 + i * 140, h: (i - 1.5) * 60, w: 0.03 + Math.random() * 0.02 }); }
    const bm = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.4, 0.2), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
    this.beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1, 8, 1, true), bm); this.beacon.visible = false; this.beacon.userData.noOutline = true; g.scene.add(this.beacon);
  }
  // one comes down: it starts high over the hills and falls on somewhere in town
  drop() {
    if (this.falling) return;
    const g = this.g, m = satMesh(); m.scale.setScalar(1.6); g.scene.add(m);
    const tgt = new THREE.Vector3((Math.random() - 0.3) * 260, 0, (Math.random() - 0.5) * 240);
    const from = tgt.clone().add(_v.set((Math.random() - 0.5) * 6000, 0, -4000 - Math.random() * 2000)); from.y = 9000;
    const T = 38; // seconds to impact
    this.falling = { m, p: from.clone(), v: tgt.clone().sub(from).divideScalar(T), tgt, t: 0, T, spin: new THREE.Vector3(Math.random(), Math.random(), Math.random()).normalize() };
    this.falling.v.y = (0 - from.y) / T;
    g.banner('SATELLITE FALLING', `it will hit ${g.placeName(tgt)} in ${T} s · fly into it to catch it`, 3.5);
    g.news?.(`ALERT: A satellite has lost its orbit and is falling toward ${g.placeName(tgt)}`, 'sat' + Math.random());
    g.sfx.raidSiren?.(0.6);
  }
  update(dt) {
    const g = this.g, sp = g.stationPos || null;
    for (const S of this.orbiting) { S.a += S.w * dt; S.m.position.set(STATION.x + Math.cos(S.a) * S.r, STATION.y + S.h, STATION.z + Math.sin(S.a) * S.r); S.m.rotation.y = -S.a; }
    if (g.allowEvents?.()) { this.nextT -= dt; if (this.nextT <= 0) { this.nextT = 280 + Math.random() * 160; this.drop(); } }
    const F = this.falling; if (!F) { this.beacon.visible = false; return; }
    F.t += dt;
    F.p.addScaledVector(F.v, dt); F.m.position.copy(F.p); F.m.rotateOnAxis(F.spin, dt * 1.2);
    // burning up on the way down
    const heat = Math.min(1, (9000 - F.p.y) / 3000);
    for (let i = 0; i < 3; i++) g.fx.sparks.emit(F.p, _a.copy(F.v).multiplyScalar(-0.15).add(_b.set((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10)), new THREE.Color(6, 2.4 + heat, 0.5), 0.6 + Math.random() * 0.5, 0, 0.06);
    if (Math.random() < 0.7) g.fx.dust.emit(F.p, _a.copy(F.v).multiplyScalar(-0.05), new THREE.Color(0.2, 0.18, 0.17), 8 + heat * 10, 4, 2.2, 0.5);
    // a red marker where it's going to land
    this.beacon.visible = true; this.beacon.position.set(F.tgt.x, 150, F.tgt.z); this.beacon.scale.set(1 + Math.sin(F.t * 8) * 0.3, 300, 1 + Math.sin(F.t * 8) * 0.3);
    if (Math.floor(F.t * 2) !== Math.floor((F.t - dt) * 2)) g.fx.ring(F.tgt.clone().setY(floorAt(F.tgt.x, F.tgt.z) + 0.2), 12, 0.5);
    // caught
    if (g.chest().distanceTo(F.p) < 9) {
      g.fx.wave(F.p.clone(), 20, 0.5, new THREE.Color(3, 2, 1)); g.sfx.boom(1.4); g.shake(0.4);
      for (let i = 0; i < 60; i++) g.fx.sparks.emit(F.p, _a.set((Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60), new THREE.Color(5, 3, 1.4), 0.8, 1, 0.04);
      g.score(5000, 'SATELLITE CAUGHT'); g.news?.('Hero plucks a falling satellite out of the sky', 'satsave');
      this._end(); return;
    }
    if (F.p.y <= floorAt(F.p.x, F.p.z) + 1) {
      const p = F.p.clone(); p.y = floorAt(p.x, p.z);
      g.smash(p.clone().add(_v.set(0, 2, 0)), 7, { vel: F.v.clone().multiplyScalar(0.1), outward: 22, up: 16, max: 4000 });
      g.blastAll(p, 60, 60, null, 1.2); g.fire?.explode(p.clone().add(_v.set(0, 2, 0)));
      g.fx.wave(p.clone().add(_v.set(0, 2, 0)), 50, 0.8, new THREE.Color(5, 2.4, 0.8)); g.fx.ring(p, 70); g.fx.addScorch(p, 22);
      g.sfx.boom(2); g.sfx.thunder?.(0, 1); g.shake(1);
      const d = g.chest().distanceTo(p); if (d < 40) { g.knockPlayer(_a.subVectors(g.chest(), p), 60 * (1 - d / 45)); g.hurtPlayer(50 * (1 - d / 45)); }
      g.news?.(`Satellite crashes ${g.placeName(p)}`, 'satcrash' + Math.random());
      this._end();
    }
  }
  _end() { this.g.scene.remove(this.falling.m); this.falling = null; this.beacon.visible = false; }
  clear() { if (this.falling) this._end(); }
}

// ---------------------------------------------------------------- the Null Ark
const R0 = 130, H0 = 30;
function arkMesh() {
  const G = new THREE.Group();
  // a flat disc: a low dome on top, a shallow bowl underneath, a thick rim
  const prof = [[0, 26], [40, 22], [80, 14], [118, 8], [130, 2], [131, -2], [122, -8], [80, -12], [30, -15], [0, -15]].map(([x, y]) => new THREE.Vector2(x, y));
  const hull = new THREE.Mesh(new THREE.LatheGeometry(prof, 6), new THREE.MeshStandardMaterial({ color: 0x1c1f26, metalness: 0.85, roughness: 0.38, flatShading: true }));
  hull.castShadow = true; hull.receiveShadow = true; G.add(hull);
  // the rim's running lights
  const rim = new THREE.Mesh(new THREE.TorusGeometry(129, 1.2, 6, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 2.4, 3) })); rim.rotation.x = Math.PI / 2; rim.userData.noOutline = true; G.add(rim);
  // engraved rings on the top
  for (const r of [50, 90]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.8, 4, 6), new THREE.MeshStandardMaterial({ color: 0x050607, emissive: 0x1a3a44, emissiveIntensity: 1 })); t.rotation.x = Math.PI / 2; t.position.y = 26 - r * 0.15; G.add(t); }
  G.traverse((o) => { if (o.isMesh) o.userData.noOutline = o.userData.noOutline || false; });
  return G;
}
export class Ark {
  constructor(g) {
    // g: bossCtx + { drones(at, n), news, banner }
    this.g = g; this.name = 'THE NULL ARK'; this.score = 40000; this.active = false; this.dead = true; this.noRift = true; this.isArk = true;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0; this.S = 1; this.chestY = -16;
    this.rocks = []; this.shots = []; this.robot = null;
    this.mesh = arkMesh();
    this.podMat = new THREE.MeshStandardMaterial({ color: 0x3a2008, emissive: 0xff9a2a, emissiveIntensity: 2.2, roughness: 0.3 });
    this.deadPodMat = new THREE.MeshStandardMaterial({ color: 0x151210, roughness: 0.9 });
    this.pods = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6, m = new THREE.Mesh(new THREE.SphereGeometry(11, 20, 12), this.podMat);
      m.position.set(Math.cos(a) * 100, -9, Math.sin(a) * 100); m.userData.noOutline = true; this.mesh.add(m);
      this.pods.push({ m, lp: m.position.clone(), hp: 900, max: 900 });
    }
    this.eyeMat = new THREE.MeshStandardMaterial({ color: 0x06121a, emissive: 0x38c8ff, emissiveIntensity: 0.3, roughness: 0.2 });
    this.eye = new THREE.Mesh(new THREE.SphereGeometry(20, 28, 16), this.eyeMat); this.eye.position.y = -14; this.eye.userData.noOutline = true; this.mesh.add(this.eye);
    // six shutter plates over the eye, which slide outward when it opens
    this.shutters = [];
    const sm = new THREE.MeshStandardMaterial({ color: 0x2a2e36, metalness: 0.9, roughness: 0.35, flatShading: true });
    for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 3, 6, 1, false, (i / 6) * Math.PI * 2, Math.PI / 3), sm); p.position.y = -18; this.mesh.add(p); this.shutters.push(p); }
    this.eyeLight = new THREE.PointLight(0x40c8ff, 0, 600, 1.2); this.eyeLight.position.y = -30; this.mesh.add(this.eyeLight);
    // the beam
    const bm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 5, 8), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(3, 5, 1, 16, 1, true), bm); this.beam.geometry.translate(0, -0.5, 0); this.beam.visible = false; this.beam.userData.noOutline = true; g.scene.add(this.beam);
    this.shotGeo = new THREE.SphereGeometry(1.2, 10, 8);
  }
  get radius() { return 2; }
  _distTo(p) {
    const q = _v.subVectors(p, this.pos);
    const dx = Math.max(0, Math.hypot(q.x, q.z) - R0), dy = Math.max(0, Math.abs(q.y - 3) - H0 / 2 + Math.min(12, Math.hypot(q.x, q.z) / 10));
    return Math.hypot(dx, dy);
  }
  rayHit(o, d, maxT) {
    if (!this.active || this.dead) return null;
    const tc = _a.subVectors(this.pos, o).dot(d);
    if (tc < -R0 || tc - R0 > maxT) return null;
    for (let t = Math.max(0, tc - R0 * 1.2); t < Math.min(maxT, tc + R0 * 1.2); t += 2) if (this._distTo(_b.copy(o).addScaledVector(d, t)) < 1) return t;
    return null;
  }
  _podWorld(P, out) { return out.copy(P.lp).applyMatrix4(this.mesh.matrixWorld); }
  weakPoints() { const out = []; for (const P of this.pods) if (P.hp > 0) out.push(this._podWorld(P, new THREE.Vector3())); if (this.open) out.push(this.eye.getWorldPosition(new THREE.Vector3())); return out; }
  get hp() { return this.pods.reduce((s, P) => s + Math.max(0, P.hp), 0) + Math.max(0, this.coreHp); }
  set hp(v) {}
  spawn(near) {
    const g = this.g;
    this.max = 6 * 900 + 4000; this.coreHp = 4000; this.open = false; this.openK = 0;
    for (const P of this.pods) { P.hp = P.max; P.m.material = this.podMat; P.m.visible = true; }
    this.active = true; this.dead = false; this.state = 'arrive'; this.t = 0; this.atk = null; this.cool = 4; this.dronesT = 12; this.beamT = 10;
    this.pos.set(near.x + 120, 16000, near.z - 520);
    this.hoverY = 430; this.mesh.position.copy(this.pos); this.mesh.rotation.set(0.25, 0, 0); g.scene.add(this.mesh);
    g.banner?.('THE NULL ARK', 'a mothership is coming down out of orbit', 4);
    g.news?.('Unidentified object descending over the town · residents told to take shelter', 'ark');
  }
  damage(n, at = null) {
    if (!this.active || this.dead || this.state === 'arrive') return;
    n *= this.g.dmgMul?.() ?? 1;
    if (at) {
      for (const P of this.pods) {
        if (P.hp <= 0 || this._podWorld(P, _a).distanceTo(at) > 20) continue;
        P.hp -= n; this.g.onDamage?.(n);
        if (P.hp <= 0) this._podDown(P);
        return;
      }
      if (this.open && this.eye.getWorldPosition(_a).distanceTo(at) < 34) { this.coreHp -= n; this.g.onDamage?.(n); this.eyeMat.emissiveIntensity = 4; if (this.coreHp <= 0) this._die(); return; }
    }
    // the hull itself: barely a scratch
    if (Math.random() < 0.1) for (let i = 0; i < 4; i++) this.g.fx.sparks.emit(at || this.pos, _a.set((Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20), new THREE.Color(3, 3, 3), 0.3, 1, 0.02);
  }
  blast(center, radius, strength) { if (this.active && !this.dead && this._distTo(center) < radius) this.damage(strength * 1.5, center); }
  _podDown(P) {
    const g = this.g, p = this._podWorld(P, new THREE.Vector3());
    P.m.material = this.deadPodMat;
    g.fx.wave(p, 40, 0.6, new THREE.Color(5, 2.4, 0.6)); g.sfx.boom(2); g.shake(0.5);
    for (let i = 0; i < 80; i++) g.fx.sparks.emit(p, _a.set((Math.random() - 0.5) * 70, (Math.random() - 0.7) * 70, (Math.random() - 0.5) * 70), new THREE.Color(6, 2.6, 0.6), 1 + Math.random(), 1, 0.05);
    const left = this.pods.filter((x) => x.hp > 0).length;
    g.banner?.('POD DESTROYED', left ? `${left} left` : 'THE EYE IS OPEN · hit it', 2.4);
    if (!left) { this.open = true; g.news?.('The mothership\'s defences are down · its core is exposed', 'arkopen'); }
  }
  _die() {
    this.dead = true; this.state = 'fall'; this.t = 0; this.beam.visible = false;
    this.fallAxis = new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize(); this.vel.set(0, 0, 0);
    this.g.onDefeat?.(this);
    this.g.news?.('THE MOTHERSHIP IS DOWN', 'arkdown');
  }
  _shot(from, to, sp, o = {}) {
    const m = new THREE.Mesh(this.shotGeo, new THREE.MeshBasicMaterial({ color: o.color || new THREE.Color(6, 2.6, 0.6) })); m.position.copy(from); m.userData.noOutline = true; this.g.scene.add(m);
    this.shots.push({ m, p: from.clone(), v: to.clone().sub(from).setLength(sp), life: 7, home: o.home ?? 0.4, dmg: o.dmg ?? 10, r: o.r ?? 7 });
  }
  update(dt) {
    if (!this.active) return;
    this._self = true; try { this._update(dt); } finally { this._self = false; }
  }
  _update(dt) {
    const g = this.g, pl = g.player, pc = g.chest();
    this.t += dt;
    const M = this.mesh;
    // the ring of the hull turns slowly
    M.rotation.y += dt * 0.05;
    if (this.state === 'arrive') {
      const gy = floorAt(this.pos.x, this.pos.z) + this.hoverY;
      this.pos.y += (gy - this.pos.y) * Math.min(1, dt * 0.35); this.pos.y = Math.max(gy, this.pos.y - 900 * dt);
      M.rotation.x *= Math.exp(-dt * 0.4);
      if (this.pos.y - gy < 15) { this.state = 'fight'; g.banner?.('THE NULL ARK', 'break its six pods, then hit the eye', 3); g.shake(0.6); g.sfx.boom(2); }
      if (Math.random() < 0.4) g.fx.dust.emit(_v.copy(this.pos).add(_a.set((Math.random() - 0.5) * 200, 20, (Math.random() - 0.5) * 200)), _a.set(0, 30, 0), new THREE.Color(0.8, 0.7, 0.6), 40, 3, 2, 0.4);
    } else if (this.state === 'fight') {
      // drift to stay over you, high above the rooftops
      const want = _a.set(pl.pos.x, floorAt(pl.pos.x, pl.pos.z) + this.hoverY + Math.sin(this.t * 0.3) * 20, pl.pos.z);
      want.sub(this.pos); this.vel.lerp(want.clampLength(0, want.length() > 400 ? 60 : 18), Math.min(1, dt * 0.5));
      this.pos.addScaledVector(this.vel, dt);
      M.rotation.x = Math.sin(this.t * 0.4) * 0.03; M.rotation.z = Math.cos(this.t * 0.33) * 0.03;
      // plasma from the pods
      this.cool -= dt;
      if (this.cool <= 0) {
        const live = this.pods.filter((P) => P.hp > 0);
        this.cool = live.length ? 2.6 - (6 - live.length) * 0.15 : 1.6;
        const P = live[Math.floor(Math.random() * live.length)];
        const from = P ? this._podWorld(P, new THREE.Vector3()) : this.eye.getWorldPosition(new THREE.Vector3());
        for (let i = 0; i < 3; i++) setTimeout(() => { if (this.active && !this.dead) this._shot(from, g.chest().add(_b.set((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6)), 75, {}); }, i * 160);
        g.sfx.zap?.(0.6);
      }
      // fighter drones
      this.dronesT -= dt; if (this.dronesT <= 0) { this.dronesT = 22; g.drones?.(this.eye.getWorldPosition(new THREE.Vector3()), 4); g.banner?.('DRONES', 'the Ark launches fighters', 1.2); }
      // the beam: it charges, then burns a line toward you
      this.beamT -= dt;
      if (!this.atk && this.beamT <= 0) { this.atk = { t: 0, tgt: new THREE.Vector3(pl.pos.x + (Math.random() - 0.5) * 30, 0, pl.pos.z + (Math.random() - 0.5) * 30) }; this.beamT = 15; g.banner?.('', 'the eye is charging · move!', 1.2); }
      if (this.atk) this._beam(dt);
    } else if (this.state === 'fall') {
      // it lists, then drops out of the sky
      this.vel.y -= 12 * dt; this.pos.addScaledVector(this.vel, dt);
      M.rotateOnWorldAxis(this.fallAxis, dt * Math.min(0.12, this.t * 0.03));
      if (Math.random() < 0.6) g.fire?.explode?.(_v.copy(this.pos).add(_a.set((Math.random() - 0.5) * 220, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 220)));
      for (let i = 0; i < 4; i++) g.fx.dust.emit(_v.copy(this.pos).add(_a.set((Math.random() - 0.5) * 200, 10, (Math.random() - 0.5) * 200)), _a.set(0, 10, 0), new THREE.Color(0.12, 0.11, 0.1), 30, 6, 2.2, 0.6);
      const gy = floorAt(this.pos.x, this.pos.z);
      if (this.pos.y - gy < 20 && !this.crashed) {
        this.crashed = true; this.vel.set(0, 0, 0);
        for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; const p = _v.set(this.pos.x + Math.cos(a) * 90, gy + 2, this.pos.z + Math.sin(a) * 90); g.smash(p.clone(), 9, { outward: 20, up: 12, max: 3000 }); g.blastAll(p.clone(), 50, 60, null, 1.2); g.fire?.explode?.(p.clone()); }
        g.smash(_v.set(this.pos.x, gy + 2, this.pos.z), 12, { outward: 25, up: 15, max: 5000 });
        g.fx.wave(_v.clone(), 160, 1.2, new THREE.Color(5, 3, 1.4)); g.fx.ring(_v.clone(), 200); g.fx.addScorch(_v.clone(), 60);
        g.sfx.boom(2); g.sfx.thunder?.(0, 1); g.shake(1); g.hitstop?.(0.15);
        const d = g.chest().distanceTo(this.pos); if (d < 150) { g.knockPlayer(_a.subVectors(g.chest(), this.pos), 70 * (1 - d / 160)); g.hurtPlayer(40 * (1 - d / 160)); }
      }
      if (this.crashed) { this.pos.y -= dt * 2; if (this.t > 30) { this.active = false; g.scene.remove(M); this.crashed = false; } }
    }
    // the eye opens once the pods are gone
    this.openK += ((this.open ? 1 : 0) - this.openK) * Math.min(1, dt * 1.5);
    this.shutters.forEach((p, i) => { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; p.position.set(Math.sin(a) * this.openK * 26, -18 - this.openK * 2, Math.cos(a) * this.openK * 26); });
    this.eyeMat.emissiveIntensity += ((this.open ? 2.4 : this.atk ? 1 + this.atk.t : 0.3) - this.eyeMat.emissiveIntensity) * Math.min(1, dt * 4);
    this.eyeLight.intensity = (this.open ? 1 : 0.2) * 40000 + (this.atk ? 60000 : 0);
    M.position.copy(this.pos); M.updateMatrixWorld(true);
    // shots
    for (const s of this.shots) {
      s.life -= dt; s.v.lerp(_v.subVectors(pc, s.p).setLength(s.v.length()), Math.min(1, dt * s.home)); s.p.addScaledVector(s.v, dt); s.m.position.copy(s.p);
      if (Math.random() < 0.6) g.fx.sparks.emit(s.p, _v.set(0, 0, 0), new THREE.Color(5, 2.2, 0.5), 0.3, 0, 0.05);
      const fl = floorAt(s.p.x, s.p.z);
      if (s.p.distanceTo(pc) < 2 || s.life <= 0 || s.p.y < fl + 0.5 || (inTown(s.p.x, s.p.z) && g.vox.solidAt(s.p.x, s.p.y, s.p.z))) {
        s.dead = true; g.scene.remove(s.m);
        g.fx.wave(s.p.clone(), s.r, 0.35, new THREE.Color(5, 2.2, 0.5)); g.sfx.boom(1);
        g.smash(s.p.clone(), 2, { outward: 10, up: 5, max: 900 }); g.blastAll(s.p.clone(), s.r * 1.5, 25, null, 0.8);
        const pd = s.p.distanceTo(pc); if (pd < s.r) { g.knockPlayer(_v.subVectors(pc, s.p), 30 * (1 - pd / (s.r + 1))); g.hurtPlayer(s.dmg * (1 - pd / (s.r + 1))); }
      }
    }
    if (this.shots.some((s) => s.dead)) this.shots = this.shots.filter((s) => !s.dead);
  }
  _beam(dt) {
    const g = this.g, A = this.atk, pl = g.player;
    A.t += dt;
    const eye = this.eye.getWorldPosition(_b);
    const fl = floorAt(A.tgt.x, A.tgt.z);
    if (A.t < 2.6) { // charging: a glow, and a ring on the ground where it will land
      A.tgt.x += (pl.pos.x - A.tgt.x) * Math.min(1, dt * 0.6); A.tgt.z += (pl.pos.z - A.tgt.z) * Math.min(1, dt * 0.6);
      if (Math.random() < dt * 6) g.fx.ring(_v.set(A.tgt.x, fl + 0.3, A.tgt.z), 10, 0.4);
      for (let i = 0; i < 2; i++) g.fx.sparks.emit(_v.copy(eye).add(_a.set((Math.random() - 0.5) * 60, -10, (Math.random() - 0.5) * 60)), _a.subVectors(eye, _v).multiplyScalar(1.5), new THREE.Color(1.5, 4, 6), 0.5, 0, 0.05);
      return;
    }
    // firing: it sweeps toward you
    const sweep = _a.set(pl.pos.x - A.tgt.x, 0, pl.pos.z - A.tgt.z); const L = sweep.length();
    if (L > 0.1) A.tgt.addScaledVector(sweep, Math.min(L, 9 * dt) / L);
    // the beam stops at the first rooftop it meets
    let end = _v.set(A.tgt.x, fl, A.tgt.z);
    const dir = _a.subVectors(end, eye).normalize(), len = eye.distanceTo(end);
    const hit = inTown(end.x, end.z) ? g.vox.raycast(eye, dir, len) : null;
    if (hit) end = _v.copy(eye).addScaledVector(dir, hit.t);
    this.beam.visible = true; this.beam.position.copy(eye); this.beam.lookAt(end); this.beam.rotateX(-Math.PI / 2);
    this.beam.scale.set(1 + Math.random() * 0.3, eye.distanceTo(end), 1 + Math.random() * 0.3);
    A.tick = (A.tick || 0) - dt;
    if (A.tick <= 0) {
      A.tick = 0.09;
      g.smash(end.clone(), 3.4, { outward: 14, up: 10, max: 1500 }); g.blastAll(end.clone(), 14, 30, null, 1);
      g.fx.wave(end.clone(), 10, 0.25, new THREE.Color(1.5, 4, 6)); if (Math.random() < 0.2) g.fire?.ignite?.(end.clone(), { life: 6, size: 2 });
      if (Math.random() < 0.3) g.fx.addScorch(end.clone().setY(fl + 0.05), 6);
    }
    g.shake(0.05);
    // anything standing in the beam burns
    const pc = g.chest(), t = Math.max(0, Math.min(1, _b.subVectors(pc, eye).dot(dir) / len));
    if (pc.distanceTo(_b.copy(eye).addScaledVector(dir, t * len)) < 6) { g.hurtPlayer(45 * dt); if (Math.random() < dt * 4) g.knockPlayer(_b.subVectors(pc, end).setY(0.5), 20); }
    if (A.t > 6.5) { this.atk = null; this.beam.visible = false; }
  }
  clear() { for (const s of this.shots) this.g.scene.remove(s.m); this.shots = []; this.beam.visible = false; this.atk = null; this.g.scene.remove(this.mesh); this.active = false; this.dead = true; }
}

// ---------------------------------------------------------------- the Ark's fighter drones
function droneMesh() {
  const G = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 6), new THREE.MeshStandardMaterial({ color: 0x23272e, metalness: 0.9, roughness: 0.35, flatShading: true })); hull.scale.y = 0.35; G.add(hull);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 4, 6) })); eye.position.y = -0.4; eye.userData.noOutline = true; G.add(eye);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.8), hull.material); w.position.x = s * 2; w.rotation.z = s * 0.25; G.add(w); }
  G.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return G;
}
export class Drone {
  constructor(g) {
    this.g = g; this.name = 'DRONE'; this.score = 800; this.active = false; this.dead = true; this.S = 0.6; this.noRift = false;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0; this.rocks = []; this.shots = []; this.robot = null;
    this.mesh = droneMesh();
    this.beam = new THREE.Object3D(); this.shotGeo = new THREE.SphereGeometry(0.4, 8, 6);
  }
  get radius() { return 2; }
  _distTo(p) { return p.distanceTo(this.pos); }
  rayHit(o, d, maxT) {
    if (!this.active || this.dead) return null;
    const tc = _a.subVectors(this.pos, o).dot(d); if (tc < 0 || tc > maxT) return null;
    return _b.copy(o).addScaledVector(d, tc).distanceTo(this.pos) < 2.2 ? Math.max(0, tc - 1.5) : null;
  }
  spawnAt(p, v) { this.pos.copy(p); this.vel.copy(v); this.max = this.hp = 120; this.active = true; this.dead = false; this.t = 0; this.cool = 1 + Math.random() * 2; this.orb = Math.random() * 6.3; this.g.scene.add(this.mesh); this.mesh.visible = true; this.riftPin = null; }
  damage(n) { if (!this.active || this.dead) return; this.hp -= n * (this.g.dmgMul?.() ?? 1); if (this.hp <= 0) this._die(); }
  blast(c, r, s) { if (this.active && !this.dead && !this._self && c.distanceTo(this.pos) < r + 2) this.damage(s * 2); }
  _die() {
    const g = this.g; this.dead = true; this.active = false; g.scene.remove(this.mesh);
    g.fx.wave(this.pos.clone(), 8, 0.3, new THREE.Color(1.5, 4, 6)); g.sfx.boom(0.9);
    for (let i = 0; i < 30; i++) g.fx.sparks.emit(this.pos, _a.set((Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30), new THREE.Color(3, 4, 6), 0.6, 1, 0.03);
    g.score?.(this.score); for (const s of this.shots) g.scene.remove(s.m); this.shots = [];
  }
  update(dt) {
    if (!this.active) return;
    const g = this.g, pl = g.player, pc = g.chest();
    this.t += dt; this.orb += dt * 0.8;
    const fl = floorAt(this.pos.x, this.pos.z);
    const want = _v.set(pl.pos.x + Math.cos(this.orb) * 28, Math.max(fl + 10, pl.pos.y + 12 + Math.sin(this.t) * 4), pl.pos.z + Math.sin(this.orb) * 28);
    this.vel.lerp(want.sub(this.pos).multiplyScalar(1.4).clampLength(0, 60), Math.min(1, dt * 2));
    this.pos.addScaledVector(this.vel, dt);
    this.mesh.position.copy(this.pos); this.mesh.rotation.y += dt * 3; this.mesh.rotation.z = -this.vel.x * 0.01;
    this.cool -= dt;
    if (this.cool <= 0 && this.pos.distanceTo(pc) < 120) {
      this.cool = 1.6 + Math.random();
      const m = new THREE.Mesh(this.shotGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 4, 6) })); m.position.copy(this.pos); m.userData.noOutline = true; g.scene.add(m);
      this.shots.push({ m, p: this.pos.clone(), v: _a.subVectors(pc, this.pos).setLength(70), life: 3 });
    }
    for (const s of this.shots) {
      s.life -= dt; s.p.addScaledVector(s.v, dt); s.m.position.copy(s.p);
      if (s.p.distanceTo(pc) < 1.4 || s.life <= 0 || s.p.y < floorAt(s.p.x, s.p.z) || (inTown(s.p.x, s.p.z) && g.vox.solidAt(s.p.x, s.p.y, s.p.z))) {
        s.dead = true; g.scene.remove(s.m); g.fx.wave(s.p.clone(), 3, 0.2, new THREE.Color(1.5, 4, 6));
        if (inTown(s.p.x, s.p.z)) g.smash(s.p.clone(), 0.9, { outward: 5, up: 2, max: 150 });
        if (s.p.distanceTo(pc) < 2.5) { g.hurtPlayer(6); g.knockPlayer(s.v.clone().normalize(), 10); }
      }
    }
    if (this.shots.some((s) => s.dead)) this.shots = this.shots.filter((s) => !s.dead);
  }
  clear() { for (const s of this.shots) this.g.scene.remove(s.m); this.shots = []; this.active = false; this.dead = true; this.g.scene.remove(this.mesh); }
}
