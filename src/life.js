// Things going on around you: news helicopters circling the action, police cars that respond when the
// destruction gets serious, a train on a line through the countryside, and container ships at sea.
// All of them can be wrecked: hit them hard and they become tumbling wrecks that crash and burn.
import * as THREE from 'three';
import { groundH, terrainH, SEA_LEVEL } from './world.js?v=1798107675';

const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const ROADS = [-176, -132, -88, -44, 0, 44, 88, 132, 176];
const inTown = (x, z) => Math.abs(x) < 182 && Math.abs(z) < 182;
const std = (c, r = 0.5, m = 0.3, e = null) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...(e ? { emissive: e, emissiveIntensity: 3 } : {}) });
function box(w, h, d, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent?.add(m); return m; }

// ---------------------------------------------------------------- models
function heliModel(color = 0x1f3550, armed = false) {
  const g = new THREE.Group();
  const body = std(color, 0.35, 0.5), dark = std(0x1a1c20, 0.6, 0.4), glass = new THREE.MeshPhysicalMaterial({ color: 0x0c1a22, roughness: 0.05, clearcoat: 1, metalness: 0.2 });
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1.6, 24, 16), body); hull.scale.set(1, 0.9, 1.9); hull.castShadow = true; g.add(hull);
  const cab = new THREE.Mesh(new THREE.SphereGeometry(1.25, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), glass); cab.scale.set(1, 0.9, 1.3); cab.position.set(0, 0.2, 1.4); cab.rotation.x = 0.5; g.add(cab);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, 6, 12), body); boom.rotation.x = Math.PI / 2; boom.position.set(0, 0.3, -4.5); boom.castShadow = true; g.add(boom);
  box(0.15, 1.6, 0.9, body, 0, 1, -7.3, g);
  for (const sx of [-1, 1]) { box(0.12, 0.12, 4, dark, sx * 1.1, -1.6, 0.2, g); box(0.1, 0.6, 0.1, dark, sx * 1.0, -1.3, 1.1, g); box(0.1, 0.6, 0.1, dark, sx * 1.0, -1.3, -0.8, g); }
  const rotor = new THREE.Group(); rotor.position.set(0, 1.55, 0); g.add(rotor);
  box(11, 0.06, 0.35, dark, 0, 0, 0, rotor); box(0.35, 0.06, 11, dark, 0, 0, 0, rotor); box(0.4, 0.4, 0.4, dark, 0, -0.2, 0, rotor);
  const tail = new THREE.Group(); tail.position.set(0.25, 1.1, -7.3); g.add(tail);
  box(0.05, 2, 0.2, dark, 0, 0, 0, tail);
  // night searchlight: a soft additive cone under the nose
  const beam = new THREE.Mesh(new THREE.ConeGeometry(9, 90, 24, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.9, 0.8), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  beam.position.set(0, -45, 1.5); g.add(beam);
  const blink = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.4, 0.3) })); blink.position.set(0, 1.8, -7.3); g.add(blink);
  if (armed) {
    // stub wings with rocket pods and a chin gun
    box(5.2, 0.15, 1.1, dark, 0, -0.3, 0.1, g);
    for (const sx of [-1, 1]) { const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 2, 10), dark); pod.rotation.x = Math.PI / 2; pod.position.set(sx * 2.3, -0.65, 0.3); g.add(pod); }
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 6), dark); gun.rotation.x = Math.PI / 2; gun.position.set(0, -1.3, 2.4); g.add(gun);
  }
  return { g, rotor, tail, beam, blink };
}
function policeModel() {
  const g = new THREE.Group();
  const white = std(0xe8e8ea, 0.35, 0.4), black = std(0x15161a, 0.35, 0.5), glass = std(0x101418, 0.1, 0.6), tyre = std(0x111111, 0.8, 0);
  box(2.0, 0.7, 4.6, black, 0, 0.75, 0, g); box(2.02, 0.32, 1.8, white, 0, 0.82, 0.1, g);
  box(1.75, 0.55, 2.3, glass, 0, 1.35, -0.2, g); box(1.8, 0.08, 2.0, white, 0, 1.65, -0.2, g);
  const red = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.2, 0.2) }), blue = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.6, 7) });
  const lr = box(0.6, 0.16, 0.3, red, -0.35, 1.76, -0.2, g), lb = box(0.6, 0.16, 0.3, blue, 0.35, 1.76, -0.2, g);
  for (const [x, z] of [[-0.95, 1.4], [0.95, 1.4], [-0.95, -1.4], [0.95, -1.4]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 14), tyre); w.rotation.z = Math.PI / 2; w.position.set(x, 0.38, z); g.add(w); }
  return { g, lr, lb, red, blue };
}
function tankModel() {
  const g = new THREE.Group();
  const olive = std(0x4b5536, 0.7, 0.35), dark = std(0x23261d, 0.8, 0.3), track = std(0x141414, 0.9, 0.2);
  box(3.4, 1.0, 6.4, olive, 0, 1.0, 0, g); box(3.0, 0.5, 5.2, olive, 0, 1.7, -0.2, g);
  for (const sx of [-1, 1]) { box(0.8, 1.1, 6.8, track, sx * 1.75, 0.6, 0, g); for (let k = -2; k <= 2; k++) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.85, 12), dark); w.rotation.z = Math.PI / 2; w.position.set(sx * 1.75, 0.45, k * 1.3); g.add(w); } }
  const turret = new THREE.Group(); turret.position.set(0, 2.0, -0.3); g.add(turret);
  box(2.3, 0.9, 2.8, olive, 0, 0.45, 0, turret); box(0.6, 0.35, 0.6, dark, 0.55, 1.05, -0.5, turret);
  const barrel = new THREE.Group(); barrel.position.set(0, 0.5, 1.3); turret.add(barrel);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 4.2, 10), dark); tube.rotation.x = Math.PI / 2; tube.position.z = 2.1; tube.castShadow = true; barrel.add(tube);
  return { g, turret, barrel };
}
const WANTED = [1200, 4000, 9000, 16000, 26000];
// how the police and army behave: 'off' never come, 'calm' (default) take a lot of destruction to rouse and
// hold their fire longer, 'full' escalates quickly
const MODES = {
  off: { gain: 0, decay: 50, shootAt: 9, tankAt: 9, gunAt: 9, dmg: 0, burst: 0, wait: 9 },
  calm: { gain: 0.3, decay: 22, shootAt: 3, tankAt: 4, gunAt: 5, dmg: 1.2, burst: 2, wait: 3.2, tankFire: 7, grace: 8 },
  full: { gain: 1, decay: 8, shootAt: 2, tankAt: 3, gunAt: 4, dmg: 2.5, burst: 3, wait: 1.6, tankFire: 4, grace: 3 },
};
const WANTED_MSG = ['', 'the police are on their way', 'the police are shooting', 'the army is rolling in · grab a tank with E', 'gunships inbound · swat them', 'they\'re sending everything'];
const shotGeo = new THREE.BoxGeometry(0.08, 0.08, 1.4), shotMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 4.5, 1.5) });
const rocketGeo = new THREE.CylinderGeometry(0.12, 0.12, 1.1, 8).rotateX(Math.PI / 2), rocketMat = std(0xdddddd, 0.4, 0.5, 0x331100);

function trainCar(loco, color) {
  const g = new THREE.Group();
  const body = std(color, 0.45, 0.5), dark = std(0x202226, 0.6, 0.5), win = std(0x0b1016, 0.15, 0.4, loco ? null : 0x332211);
  box(3.0, 3.2, 17, body, 0, 2.3, 0, g); box(2.6, 0.6, 15, dark, 0, 0.4, 0, g);
  for (const sx of [-1, 1]) box(0.05, 0.9, 13, win, sx * 1.51, 2.8, 0, g);
  if (loco) { const nose = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 3, 16, 1, false, 0, Math.PI), body); nose.rotation.x = Math.PI / 2; nose.rotation.z = Math.PI / 2; nose.position.set(0, 2.3, 9); nose.scale.set(1, 1, 1.07); g.add(nose); box(2.2, 0.8, 0.1, win, 0, 3.0, 10.3, g); }
  return g;
}
function shipModel(seed) {
  const g = new THREE.Group();
  const hullM = std(seed % 2 ? 0x7a1f1a : 0x22344a, 0.6, 0.3), deck = std(0x3a3d40, 0.8, 0.2), white = std(0xe8e6e0, 0.5, 0.2);
  const shape = new THREE.Shape(); shape.moveTo(-9, -60); shape.lineTo(9, -60); shape.lineTo(9, 40); shape.quadraticCurveTo(9, 56, 0, 66); shape.quadraticCurveTo(-9, 56, -9, 40); shape.closePath();
  const hg = new THREE.ExtrudeGeometry(shape, { depth: 12, bevelEnabled: false }); hg.rotateX(Math.PI / 2); hg.translate(0, 4, 0);
  const hull = new THREE.Mesh(hg, hullM); hull.castShadow = true; g.add(hull);
  box(17.6, 0.4, 118, deck, 0, 4.2, 0, g);
  box(16, 12, 10, white, 0, 10, -48, g); box(8, 5, 6, white, 0, 18, -48, g); box(2, 8, 2, std(0x222222), 0, 24, -50, g);
  const cols = [0xb03a2e, 0x2e6eb0, 0xd9a520, 0x2f8a4a, 0x8a8f96, 0xd26a1e];
  let s = seed * 97 + 1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let z = -36; z < 50; z += 6.4) for (let x = -6; x <= 6; x += 3) { const h = 1 + Math.floor(r() * 4); for (let y = 0; y < h; y++) box(2.6, 2.6, 6.1, std(cols[Math.floor(r() * cols.length)], 0.6, 0.4), x, 5.7 + y * 2.65, z, g); }
  return g;
}

export class Life {
  constructor(g) {
    this.g = g; // { scene, fx, sfx, fire, smash, blastAll, cars, dummy, vox, score(n, label), player, knockPlayer, hurtPlayer }
    this.wrecks = [];
    this.heat = 0;
    // helicopters
    this.helis = [0, 1].map((i) => { const m = heliModel(); g.scene.add(m.g); return { ...m, a: i * Math.PI, r: 70 + i * 25, alt: 85 + i * 25, speed: 0.22 - i * 0.05, alive: true, respawn: 0, p: new THREE.Vector3(0, 100, 0), center: new THREE.Vector3() }; });
    // police
    this.police = []; this.polT = 0;
    // train
    // the countryside rail line and the ships belong to the big map (the town has its own voxel train now)
    this.trainCars = []; this.trainAlive = false; this.trainRespawn = 1e12; this.rail = null;
    // ships
    this.ships = [];
    this.night = 0;
    // the military: tanks, gunships and everyone's bullets
    this.tanks = []; this.gunships = []; this.shots = []; this.wanted = 0; this.tankT = 0; this.gunT = 0;
  }

  // ---------------------------------------------------------------- wanted level
  get M() { return MODES[this.g.policeMode?.() || 'calm'] || MODES.calm; }
  addHeat(n) { this.heat += n * this.M.gain; }
  _wantedFrom(heat) { let w = 0; for (const t of WANTED) if (heat >= t) w++; return w; }
  reset() {
    this.heat = 0; this.wanted = 0;
    for (const T of this.tanks) { this.g.scene.remove(T.g); T.dead = true; } // dead, so a tank in your hands is let go
    for (const H of this.gunships) this.g.scene.remove(H.g); for (const S of this.shots) this.g.scene.remove(S.mesh);
    this.tanks = []; this.gunships = []; this.shots = [];
    for (const P of this.police) if (!P.wrecked) this.g.scene.remove(P.g);
    this.police = [];
    this.g.onWanted?.(0, '');
  }
  // the wanted level was switched off: forget everything and send them home. An army assault is its own fight and
  // keeps its tanks and gunships.
  standDown() {
    if (!this.g.armyOn?.()) { this.reset(); return; }
    this.heat = 0; this.wanted = 0;
    for (const P of this.police) if (!P.wrecked) this.g.scene.remove(P.g);
    this.police = this.police.filter((P) => P.wrecked);
    this.g.onWanted?.(0, '');
  }
  has(o) { return this.police.includes(o) || this.tanks.includes(o) || this.gunships.includes(o) || !!o.onDamage; }
  // every military target, for punches, lasers and blasts
  _targets() {
    const out = [];
    for (const T of this.tanks) if (!T.dead && !T.held) out.push({ o: T, kind: 'tank', p: _v.copy(T.p).setY(T.p.y + 1.4).clone(), r: 3 });
    for (const H of this.gunships) if (!H.dead) out.push({ o: H, kind: 'gunship', p: H.p.clone(), r: 3.4 });
    for (const P of this.police) if (!P.wrecked) out.push({ o: P, kind: 'police', p: _v.copy(P.p).setY(1).clone(), r: 2.2 });
    for (const T of this.g.extraTargets?.() || []) out.push(T); // the army's soldiers, base and jets
    return out;
  }
  // a punch or a blow at p (radius r): returns true if it landed on a vehicle
  hitAt(p, r, dmg, dir) {
    for (const T of this._targets()) if (T.p.distanceTo(p) < T.r + r) { this.damage(T.o, T.kind, dmg, dir); return true; }
    return false;
  }
  rayHit(o, d, maxT) {
    let best = null;
    for (const T of this._targets()) {
      _a.subVectors(T.p, o); const t = _a.dot(d); if (t < 0 || t > (best ? best.t : maxT)) continue;
      if (_a.addScaledVector(d, -t).lengthSq() < T.r * T.r) best = { t: Math.max(0, t - T.r * 0.5), o: T.o, kind: T.kind };
    }
    return best;
  }
  damage(o, kind, n, dir = null) {
    if (o.onDamage) { o.onDamage(n, dir); return; }
    const kick = (k) => (dir ? dir.clone().setY(0).normalize().multiplyScalar(k) : new THREE.Vector3()).add(_a.set(0, k * 0.4, 0));
    if (kind === 'police') { if (n > 8) this._wreckPolice(o, kick(Math.min(40, n))); return; }
    o.hp -= n; o.flash = 0.12;
    if (o.hp > 0) return;
    if (kind === 'tank') this._killTank(o, kick(Math.min(30, 8 + n * 0.4)));
    else this._killGunship(o, kick(Math.min(30, 8 + n * 0.3)));
  }
  _killTank(T, v) {
    if (T.dead) return; T.dead = true;
    this._wreck(T.g, T.p, v, new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3), { score: 2000, label: 'TANK DESTROYED' });
    this.g.fire.explode(T.p.clone().setY(1.5)); this.addHeat(150);
  }
  _killGunship(H, v) {
    if (H.dead) return; H.dead = true;
    this._wreck(H.g, H.p, v.clone().multiplyScalar(0.6), new THREE.Vector3((Math.random() - 0.5) * 3, 6 + Math.random() * 4, (Math.random() - 0.5) * 3), { score: 2500, label: 'GUNSHIP DOWN' });
    this.g.fx.wave(H.p, 8, 0.35, new THREE.Color(3, 2, 1)); this.g.sfx.boom(1.2); this.addHeat(150);
  }
  // Regent's Dominion: every vehicle in range fights for you for a while
  dominate(c, r, t = 15) {
    let n = 0;
    for (const T of this.tanks) if (!T.dead && !T.held && T.p.distanceTo(c) < r) { T.ally = t; n++; }
    for (const H of this.gunships) if (!H.dead && H.p.distanceTo(c) < r) { H.ally = t; n++; }
    for (const P of this.police) if (!P.wrecked && P.p.distanceTo(c) < r) { P.ally = t; P.burst = 0; n++; }
    return n;
  }
  // what an allied vehicle should shoot at: the nearest hostile vehicle, or whatever the game offers
  _allyTarget(from) {
    let best = null, bd = 150;
    for (const T of this.tanks) if (!T.dead && !T.held && !(T.ally > 0)) { const d = T.p.distanceTo(from); if (d < bd) { bd = d; best = _v.copy(T.p).setY(1.4).clone(); } }
    for (const H of this.gunships) if (!H.dead && !(H.ally > 0)) { const d = H.p.distanceTo(from); if (d < bd) { bd = d; best = H.p.clone(); } }
    for (const P of this.police) if (!P.wrecked && !(P.ally > 0)) { const d = P.p.distanceTo(from); if (d < bd) { bd = d; best = _v.copy(P.p).setY(1).clone(); } }
    return best || this.g.allyTarget?.(from) || null;
  }
  _mark(o, p, dt) { if (o.ally > 0) { o.ally -= dt; if (Math.random() < dt * 8) this.g.fx.sparks.emit(p, _a.set(0, 2, 0), new THREE.Color(0.6, 4, 1.3), 0.4, 0, 0.08); } }

  // grab a tank (E) and throw it
  grabNear(p) {
    for (const T of this.tanks) if (!T.dead && !T.held && _v.copy(T.p).setY(T.p.y + 1.2).distanceTo(p) < 4.2) { T.held = true; return T; }
    return null;
  }
  holdAt(T, p) { T.p.copy(p).add(_a.set(0, -1.6, 0)); T.g.position.copy(T.p); T.g.rotation.x = 0.25; }
  throwHeld(T, vel) {
    T.held = false; T.dead = true;
    this._wreck(T.g, T.p, vel, new THREE.Vector3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4), { score: 2000, label: 'TANK THROWN' });
    this.addHeat(100);
  }

  _fire(kind, from, dir, speed, owner, ally = false, opts = null) {
    const mesh = new THREE.Mesh(kind === 'bullet' ? shotGeo : rocketGeo, kind === 'bullet' ? shotMat : rocketMat);
    mesh.position.copy(from); mesh.lookAt(_a.copy(from).add(dir)); this.g.scene.add(mesh);
    this.shots.push({ kind, p: from.clone(), v: dir.clone().multiplyScalar(speed), t: 0, mesh, owner, ally, dmg: opts?.dmg ?? (owner?.army ? 1.4 : undefined) });
    if (opts?.quiet) return;
    this.g.fx.sparks.emit(from, _a.copy(dir).multiplyScalar(8), new THREE.Color(5, 3, 1), kind === 'bullet' ? 0.1 : 0.3, 0.6, 0.03);
    if (kind === 'bullet') this.g.sfx.gunshot?.(); else this.g.sfx.whoosh?.();
  }
  _updateShots(dt) {
    const g = this.g, chest = g.playerChest();
    for (const S of this.shots) {
      S.t += dt;
      if (S.kind === 'shell') S.v.y -= 20 * dt;
      const p0 = _a.copy(S.p);
      S.p.addScaledVector(S.v, dt);
      S.mesh.position.copy(S.p); S.mesh.lookAt(_v.copy(S.p).add(S.v));
      if (S.kind === 'rocket' && Math.random() < 0.8) g.fx.dust.emit(S.p, _v.set(0, 0.5, 0), new THREE.Color(0.5, 0.5, 0.5), 0.8, 1.2, 1.2, 0.35);
      // closest approach to the player along this step
      const seg = _v.subVectors(S.p, p0), L2 = seg.lengthSq();
      const u = L2 > 0 ? Math.max(0, Math.min(1, ((chest.x - p0.x) * seg.x + (chest.y - p0.y) * seg.y + (chest.z - p0.z) * seg.z) / L2)) : 0;
      const cx = p0.x + seg.x * u - chest.x, cy = p0.y + seg.y * u - chest.y, cz = p0.z + seg.z * u - chest.z;
      const dP = Math.sqrt(cx * cx + cy * cy + cz * cz);
      const hitWorld = S.p.y < 0.1 || (inTown(S.p.x, S.p.z) && g.vox.solidAt(S.p.x, S.p.y, S.p.z));
      // a ward throws it straight back
      if (!S.ally && g.wardOn?.() && dP < 3.2) { S.v.negate().multiplyScalar(1.3); S.ally = true; S.p.copy(p0); g.fx.sparks.emit(S.p, _v.set(0, 2, 0), new THREE.Color(0.6, 4, 1.3), 0.3, 0.5, 0.05); g.sfx.clang?.(); continue; }
      if (S.ally) {
        const hitV = this._targets().find((T) => !(T.o.ally > 0) && T.p.distanceTo(S.p) < T.r);
        const hitO = !hitV && this.g.allyHit?.(S.p);
        if (hitV || hitO || hitWorld) {
          S.dead = true;
          if (S.kind === 'bullet') { if (hitV) this.damage(hitV.o, hitV.kind, 6, S.v); }
          else { if (hitV) this.damage(hitV.o, hitV.kind, 80, S.v); g.fire.explode(S.p.clone().setY(Math.max(0.6, S.p.y))); }
        }
        if (S.t > 5) S.dead = true;
        continue;
      }
      if (S.kind === 'bullet') {
        if (dP < 0.9) { g.hurtPlayer(S.dmg ?? this.M.dmg); g.knockPlayer(S.v.clone().normalize(), 2); S.dead = true; }
        else if (hitWorld) { g.fx.sparks.emit(S.p, _v.set(0, 3, 0), new THREE.Color(4, 3, 1.5), 0.15, 0.4, 0.02); S.dead = true; }
      } else if (dP < 1.8 || hitWorld) { S.dead = true; g.fire.explode(S.p.clone().setY(Math.max(0.6, S.p.y))); }
      if (S.t > 5) S.dead = true;
    }
    for (const S of this.shots) if (S.dead) g.scene.remove(S.mesh);
    this.shots = this.shots.filter((S) => !S.dead);
  }
  // aim a shot at the player with a bit of lead and spread
  _aimAt(from, speed, spread, playerVel) {
    const c = this.g.playerChest(), t = c.distanceTo(from) / speed;
    const tgt = c.clone().addScaledVector(playerVel, t * 0.7);
    return tgt.sub(from).normalize().add(_a.set((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread)).normalize();
  }

  _updateMilitary(dt, playerPos, playerVel) {
    const g = this.g, town = inTown(playerPos.x, playerPos.z);
    // wanted level rises with the destruction and falls slowly once you stop
    const w = this._wantedFrom(this.heat);
    if (w !== this.wanted) { const up = w > this.wanted; this.wanted = w; g.onWanted?.(w, up ? WANTED_MSG[w] : ''); }
    // tanks from three stars, gunships from four
    this.tankT -= dt; this.gunT -= dt;
    const M = this.M, wv = this.wanted;
    const wantT = town && wv >= M.tankAt ? 1 + wv - M.tankAt : 0, wantG = town && wv >= M.gunAt ? 1 + wv - M.gunAt : 0;
    if (this.tanks.filter((T) => !T.dead).length < wantT && this.tankT <= 0) { this.tankT = 8; this._spawnTank(playerPos); }
    if (this.gunships.filter((H) => !H.dead).length < wantG && this.gunT <= 0) { this.gunT = 10; this._spawnGunship(playerPos); }
    // police shoot from two stars
    if (this.wanted >= M.shootAt) for (const P of this.police) {
      if (P.wrecked || !P.parked) continue;
      P.age = (P.age || 0) + dt; if (P.age < M.grace) continue; // they size you up before opening fire
      this._mark(P, _v.copy(P.p).setY(2.2), dt); if (P.ally > 0) continue;
      P.fireT = (P.fireT ?? 1 + Math.random()) - dt;
      if (P.fireT <= 0 && P.p.distanceTo(playerPos) < 75) {
        P.fireT = M.wait + Math.random() * 1.5; P.burst = M.burst;
      }
      if (P.burst > 0) { P.burstT = (P.burstT ?? 0) - dt; if (P.burstT <= 0) { P.burst--; P.burstT = 0.12; const from = _v.copy(P.p).add(_a.set(Math.sin(P.yaw) * 1.5, 1.4, Math.cos(P.yaw) * 1.5)).clone(); this._fire('bullet', from, this._aimAt(from, 140, M.burst < 3 ? 0.11 : 0.06, playerVel), 140); } }
    }
    for (const T of this.tanks) {
      if (T.dead || T.held) continue;
      T.flash = Math.max(0, (T.flash || 0) - dt);
      const tgt = T.path[T.wi];
      if (T.wi === T.path.length - 1 && town) tgt.set(...this._nearRoad(playerPos));
      const d = _v.subVectors(tgt, T.p).setY(0), dl = d.length();
      const last = T.wi === T.path.length - 1, dist = T.p.distanceTo(playerPos);
      if (dl > (last ? 4 : 1) && !(last && dist < 40)) {
        const sp = Math.min(10, dl * 1.2);
        T.p.addScaledVector(d.divideScalar(dl), sp * dt);
        const want = Math.atan2(d.x, d.z);
        T.yaw += Math.atan2(Math.sin(want - T.yaw), Math.cos(want - T.yaw)) * Math.min(1, dt * 2.5);
        const c = g.cars.carAt(_a.copy(T.p).setY(0.8), 1.6); if (c) g.cars.hit(c, T.p, _v.set(Math.sin(T.yaw) * 18, 6, Math.cos(T.yaw) * 18));
      } else if (!last) T.wi++;
      T.p.y = 0.05;
      T.g.position.copy(T.p); T.g.rotation.set(0, T.yaw, 0);
      // turret and barrel track you (or, once seized, the nearest enemy)
      this._mark(T, _v.copy(T.p).setY(3.2), dt);
      const allyT = T.ally > 0 ? this._allyTarget(T.p) : null;
      if (T.ally > 0 && !allyT) { T.fireT = Math.max(T.fireT, 0.5); }
      const c = allyT || g.playerChest(), tw = Math.atan2(c.x - T.p.x, c.z - T.p.z) - T.yaw;
      T.turret.rotation.y += Math.atan2(Math.sin(tw - T.turret.rotation.y), Math.cos(tw - T.turret.rotation.y)) * Math.min(1, dt * 2);
      const hz = Math.hypot(c.x - T.p.x, c.z - T.p.z);
      T.barrel.rotation.x = -Math.min(0.9, Math.max(-0.1, Math.atan2(c.y - 2.5, hz) + hz * 0.004));
      T.fireT -= dt;
      if (T.fireT <= 0 && (allyT ? allyT.distanceTo(T.p) < 140 : !(T.ally > 0) && dist < 140)) {
        T.fireT = allyT ? 2.2 : (T.army ? 4.5 : M.tankFire) + Math.random() * 2.5;
        const muzzle = new THREE.Vector3(0, 0, 4.4); T.barrel.localToWorld(muzzle);
        const dir = allyT ? allyT.clone().sub(muzzle).normalize() : this._aimAt(muzzle, 90, 0.03, playerVel);
        { const tt = hz / 90; dir.y += 10 * tt * tt / Math.max(10, hz); }
        this._fire('shell', muzzle, dir.normalize(), 90, T, !!allyT);
        g.sfx.boom?.(0.6); g.fx.wave(muzzle, 3, 0.2, new THREE.Color(3, 2, 1));
        T.g.position.addScaledVector(_a.set(-Math.sin(T.yaw + T.turret.rotation.y), 0, -Math.cos(T.yaw + T.turret.rotation.y)), 0.3);
      }
    }
    for (const H of this.gunships) {
      if (H.dead) continue;
      H.a += dt * 0.35;
      const want = _a.set(playerPos.x + Math.cos(H.a) * H.r, Math.max(playerPos.y + 16, 34), playerPos.z + Math.sin(H.a) * H.r);
      const prev = H.p.clone();
      H.p.lerp(want, Math.min(1, dt * 0.6));
      H.g.position.copy(H.p);
      const face = Math.atan2(playerPos.x - H.p.x, playerPos.z - H.p.z);
      H.g.rotation.set(0, face, 0); H.g.rotateX(0.12 + Math.min(0.2, prev.distanceTo(H.p) * 0.5)); 
      H.rotor.rotation.y += dt * 40; H.tail.rotation.x += dt * 60;
      this._mark(H, _v.copy(H.p).setY(H.p.y + 2), dt);
      if (H.ally > 0) {
        // seized: escort you and shoot at your enemies
        const at = this._allyTarget(H.p);
        H.fireT -= dt;
        if (at) { H.g.rotation.set(0, Math.atan2(at.x - H.p.x, at.z - H.p.z), 0); if (H.fireT <= 0 && at.distanceTo(H.p) < 130) { H.fireT = 1.4; const from = new THREE.Vector3(2.3, -0.65, 1.5); H.g.localToWorld(from); this._fire('rocket', from, at.clone().sub(from).normalize(), 70, H, true); } }
        continue;
      }
      H.fireT -= dt;
      if (H.fireT <= 0 && H.p.distanceTo(playerPos) < 120) {
        H.fireT = 3 + Math.random() * 2; H.salvo = 2;
      }
      if (H.salvo > 0) { H.salvoT = (H.salvoT ?? 0) - dt; if (H.salvoT <= 0) { H.salvo--; H.salvoT = 0.35; const side = H.salvo ? 2.3 : -2.3; const from = new THREE.Vector3(side, -0.65, 1.5); H.g.localToWorld(from); this._fire('rocket', from, this._aimAt(from, 70, 0.08, playerVel), 70, H); } }
      // chin gun
      H.gunT = (H.gunT ?? 0) - dt;
      if (H.gunT <= 0 && H.p.distanceTo(playerPos) < 90) { H.gunT = H.army ? 0.25 : M.burst < 3 ? 0.35 : 0.18; if (Math.random() < 0.5) { const from = new THREE.Vector3(0, -1.3, 3.2); H.g.localToWorld(from); this._fire('bullet', from, this._aimAt(from, 160, 0.09, playerVel), 160, H); } }
    }
    this.tanks = this.tanks.filter((T) => !(T.dead && !T.held && !this.wrecks.some((W) => W.obj === T.g)));
    this.gunships = this.gunships.filter((H) => !(H.dead && !this.wrecks.some((W) => W.obj === H.g)));
    this._updateShots(dt);
  }
  _spawnTank(playerPos) {
    const m = tankModel();
    const side = Math.floor(Math.random() * 4), road = ROADS[1 + Math.floor(Math.random() * 7)];
    const start = side === 0 ? [-200, road + 2.5] : side === 1 ? [200, road - 2.5] : side === 2 ? [road - 2.5, -200] : [road + 2.5, 200];
    const p = new THREE.Vector3(start[0], 0.05, start[1]);
    const col = ROADS.reduce((a, b) => (Math.abs(b - playerPos.x) < Math.abs(a - playerPos.x) ? b : a)) + 2.5;
    const rowZ = ROADS.reduce((a, b) => (Math.abs(b - playerPos.z) < Math.abs(a - playerPos.z) ? b : a)) + 2.5;
    const path = side < 2 ? [new THREE.Vector3(col, 0.05, start[1]), new THREE.Vector3(...this._nearRoad(playerPos))] : [new THREE.Vector3(start[0], 0.05, rowZ), new THREE.Vector3(...this._nearRoad(playerPos))];
    this.g.scene.add(m.g);
    this.tanks.push({ ...m, p, path, wi: 0, yaw: side === 0 ? Math.PI / 2 : side === 1 ? -Math.PI / 2 : side === 2 ? 0 : Math.PI, hp: 110, max: 110, fireT: 3, dead: false, held: false });
  }
  // the army brings its own: a tank rolling out of the base along a path, a gunship lifting off the helipad
  addTank(p, path, yaw, extra = {}) {
    const m = tankModel(); this.g.scene.add(m.g); m.g.position.copy(p);
    const T = { ...m, p: p.clone(), path, wi: 0, yaw, hp: 110, max: 110, fireT: 4, dead: false, held: false, ...extra };
    this.tanks.push(T); return T;
  }
  addGunship(p, extra = {}) {
    const m = heliModel(0x3a4430, true); m.g.position.copy(p); this.g.scene.add(m.g);
    const H = { ...m, p: p.clone(), a: Math.random() * 6.28, r: 40 + Math.random() * 20, hp: 70, max: 70, fireT: 5, dead: false, ...extra };
    this.gunships.push(H); return H;
  }
  _spawnGunship(playerPos) {
    const m = heliModel(0x3a4430, true);
    const a = Math.random() * 6.28;
    const p = new THREE.Vector3(playerPos.x + Math.cos(a) * 220, 70, playerPos.z + Math.sin(a) * 220);
    m.g.position.copy(p); this.g.scene.add(m.g);
    this.gunships.push({ ...m, p, a, r: 40 + Math.random() * 20, hp: 70, max: 70, fireT: 4, dead: false });
  }

  // ---------------------------------------------------------------- rail line through the south
  _buildRail() {
    const g = this.g, Z = 1150, X0 = -5000, X1 = 4900, D = 40;
    const n = Math.floor((X1 - X0) / D) + 1, raw = [];
    for (let i = 0; i < n; i++) raw.push(Math.max(SEA_LEVEL + 2, groundH(X0 + i * D, Z)));
    // a smooth profile: averaged, so it runs on embankments, bridges and through tunnels
    const prof = raw.map((_, i) => { let s = 0, c = 0; for (let k = -12; k <= 12; k++) { const j = i + k; if (j >= 0 && j < n) { s += raw[j]; c++; } } return s / c + 1.2; });
    this.rail = { Z, X0, X1, D, prof };
    // sleepers + rails (instanced), and pylons wherever the track is in the air
    const seg = new THREE.BoxGeometry(D, 0.25, 4.2), rail = new THREE.BoxGeometry(D, 0.25, 0.15);
    const sm = new THREE.InstancedMesh(seg, std(0x4a3a2e, 0.9, 0), n), rm = new THREE.InstancedMesh(rail, std(0x8a8d90, 0.3, 0.9), n * 2);
    const pyl = [], m = new THREE.Matrix4();
    for (let i = 0; i < n - 1; i++) {
      const x = X0 + (i + 0.5) * D, y = (prof[i] + prof[i + 1]) / 2, pitch = Math.atan2(prof[i + 1] - prof[i], D);
      _q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), pitch);
      m.compose(_v.set(x, y - 0.3, Z), _q, _a.set(1, 1, 1)); sm.setMatrixAt(i, m);
      for (const s of [-1, 1]) { m.compose(_v.set(x, y - 0.1, Z + s * 0.75), _q, _a.set(1, 1, 1)); rm.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), m); }
      const gh = terrainH(x, Z);
      if (y - gh > 4 && i % 2 === 0) pyl.push([x, gh, y]);
    }
    const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 1, 3.4), std(0x8c8880, 0.85, 0.05), Math.max(1, pyl.length));
    pyl.forEach(([x, gh, y], i) => { m.compose(_v.set(x, (gh + y) / 2 - 0.5, Z), _q.identity(), _a.set(1, y - gh, 1)); pm.setMatrixAt(i, m); });
    pm.count = pyl.length;
    for (const im of [sm, rm, pm]) { im.receiveShadow = true; g.scene.add(im); }
    this.trainCars = [];
    this._newTrain();
  }
  _newTrain() {
    for (const c of this.trainCars) if (!c.wrecked) this.g.scene.remove(c.g);
    const cols = [0xc23b22, 0x2a5b8c, 0x2a5b8c, 0xd0a030, 0x2a5b8c, 0x2a5b8c, 0xd0a030];
    this.trainCars = cols.map((c, i) => { const g = trainCar(i === 0, c); this.g.scene.add(g); return { g, off: -i * 18.5, wrecked: false }; });
    this.trainS = this.rail.X0 + 200; this.trainDir = 1; this.trainAlive = true; this.trainRespawn = 0;
  }
  _railAt(x) {
    const { X0, D, prof } = this.rail, f = Math.max(0, Math.min(prof.length - 1.001, (x - X0) / D)), i = Math.floor(f), u = f - i;
    return { y: prof[i] * (1 - u) + prof[i + 1] * u, slope: (prof[i + 1] - prof[i]) / D };
  }

  // ---------------------------------------------------------------- wrecks
  _wreck(obj, p, v, w, { explode = true, score = 0, label = '', sink = false } = {}) {
    this.wrecks.push({ obj, p: p.clone(), v: v.clone(), w: w.clone(), t: 0, explode, landed: false, sink });
    if (score) this.g.score(score, label);
  }
  _updateWrecks(dt) {
    const g = this.g;
    for (const W of this.wrecks) {
      W.t += dt;
      if (!W.landed || W.v.lengthSq() > 1) {
        W.v.y -= 20 * dt; W.p.addScaledVector(W.v, dt);
        const wl = W.w.length(); if (wl > 1e-4) { _q.setFromAxisAngle(_a.copy(W.w).divideScalar(wl), wl * dt); W.obj.quaternion.premultiply(_q); }
        if (!W.landed && Math.random() < 0.6) g.fx.dust.emit(W.p, _v.set(0, 2, 0), new THREE.Color(0.12, 0.11, 0.1), 2.5, 2.5, 2, 0.5);
        const gy = Math.max(groundH(W.p.x, W.p.z), SEA_LEVEL - (W.sink ? 40 : 0));
        const hitVox = inTown(W.p.x, W.p.z) && g.vox.solidAt(W.p.x, W.p.y, W.p.z);
        if (W.p.y < gy + 0.8 || hitVox) {
          if (!W.landed) {
            W.landed = true;
            if (W.explode) g.fire.explode(W.p.clone()); else { g.smash(W.p.clone(), 1.5, { outward: 6, up: 3 }); g.sfx.boom(0.8); }
            if (gy < SEA_LEVEL + 0.5 && !hitVox) for (let i = 0; i < 20; i++) g.fx.dust.emit(W.p, _v.set((Math.random() - 0.5) * 8, 10 + Math.random() * 12, (Math.random() - 0.5) * 8), new THREE.Color(0.85, 0.9, 0.95), 2.5, 1.6, 2, 0.5);
          }
          if (hitVox && W.v.length() > 18) { g.smash(W.p.clone(), 2, { outward: 6, up: 2 }); W.v.multiplyScalar(0.75); }
          else if (hitVox) { W.v.multiplyScalar(-0.2); } else { W.p.y = gy + 0.8; W.v.y = Math.abs(W.v.y) * 0.2; W.v.x *= 0.6; W.v.z *= 0.6; }
          W.w.multiplyScalar(0.5);
          if (W.p.y <= SEA_LEVEL + 1 && gy <= SEA_LEVEL) { W.sinking = true; }
        }
      } else if (W.sinking) W.p.y -= dt * 1.5;
      W.obj.position.copy(W.p);
      if (W.t > 25 || W.p.y < SEA_LEVEL - 30) W.dead = true;
    }
    for (const W of this.wrecks) if (W.dead) this.g.scene.remove(W.obj);
    this.wrecks = this.wrecks.filter((W) => !W.dead);
  }

  // Something blew up / struck at `center`: wreck whatever is caught in it.
  blast(center, radius, strength, dir = null) {
    if (strength < 12) return;
    const push = (p) => _v.subVectors(p, center).setLength(strength * 0.8).add(_a.set(0, strength * 0.5, 0)).addScaledVector(dir || UP, dir ? strength * 0.4 : 0);
    for (const H of this.helis) if (H.alive && H.p.distanceTo(center) < radius + 6) this._downHeli(H, push(H.p));
    for (const P of this.police) if (!P.wrecked && P.p.distanceTo(center) < radius + 2.5) this._wreckPolice(P, push(P.p));
    for (const T of this.tanks) if (!T.dead && !T.held) { const d = T.p.distanceTo(center); if (d < radius + 3) this.damage(T, 'tank', strength * 1.6 * (1 - d / (radius + 3)) + 4, _a.subVectors(T.p, center)); }
    for (const H of this.gunships) if (!H.dead) { const d = H.p.distanceTo(center); if (d < radius + 4) this.damage(H, 'gunship', strength * 2 * (1 - d / (radius + 4)) + 6, _a.subVectors(H.p, center)); }
    if (this.trainAlive) this.trainCars.forEach((c, i) => { if (!c.wrecked && c.g.position.distanceTo(center) < radius + 9) this._derail(i, push(c.g.position)); });
    for (const S of this.ships) if (S.alive && S.p.distanceTo(center) < radius + 60 && strength > 25) this._sinkShip(S);
  }
  // the player passing through at speed (vel is their velocity)
  bump(p, vel) {
    const sp = vel.length(); if (sp < 25) return;
    const kick = () => vel.clone().multiplyScalar(0.7).add(_a.set(0, 8, 0));
    for (const H of this.helis) if (H.alive && H.p.distanceTo(p) < 6) this._downHeli(H, kick());
    for (const P of this.police) if (!P.wrecked && P.p.distanceTo(p) < 3.2) this._wreckPolice(P, kick());
    for (const T of this.tanks) if (!T.dead && !T.held && _a.copy(T.p).setY(1.2).distanceTo(p) < 3.6) this.damage(T, 'tank', sp * 1.5, vel);
    for (const H of this.gunships) if (!H.dead && H.p.distanceTo(p) < 6) this._killGunship(H, kick());
    if (this.trainAlive) this.trainCars.forEach((c, i) => { if (!c.wrecked && Math.abs(c.g.position.x - p.x) < 10 && Math.abs(c.g.position.z - p.z) < 3 && Math.abs(c.g.position.y + 2 - p.y) < 3.5) this._derail(i, kick()); });
    for (const S of this.ships) if (S.alive && sp > 120 && Math.abs(S.p.x - p.x) < 70 && Math.abs(S.p.z - p.z) < 70 && p.y < S.p.y + 18) { const local = _v.subVectors(p, S.p).applyQuaternion(_q.copy(S.g.quaternion).invert()); if (Math.abs(local.x) < 10 && Math.abs(local.z) < 64) this._sinkShip(S); }
  }

  _downHeli(H, v) {
    H.alive = false; H.respawn = 30;
    this.g.scene.remove(H.g);
    const g = H.g; g.position.copy(H.p); this.g.scene.add(g);
    H.beam.material.opacity = 0;
    this._wreck(g, H.p, v.clone().multiplyScalar(0.6), new THREE.Vector3((Math.random() - 0.5) * 3, 6 + Math.random() * 4, (Math.random() - 0.5) * 3), { score: 1500, label: 'CHOPPER DOWN' });
    this.g.fx.wave(H.p, 8, 0.35, new THREE.Color(3, 2, 1)); this.g.sfx.boom(1); this.g.sfx.glass();
    this.g.dummy.say?.(['That was a NEWS crew!', 'Film THAT!'], true);
  }
  _wreckPolice(P, v) {
    P.wrecked = true;
    this._wreck(P.g, P.p, v, new THREE.Vector3((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 8), { explode: Math.random() < 0.6, score: 500, label: 'COP CAR TRASHED' });
    this.g.sfx.crunch?.(); this.addHeat(80);
  }
  _derail(i, v) {
    if (!this.trainAlive) return;
    this.trainAlive = false; this.trainRespawn = 45;
    const dirV = _a.set(this.trainDir * 45, 0, 0);
    this.trainCars.forEach((c, k) => {
      c.wrecked = true;
      const near = Math.abs(k - i);
      const vel = dirV.clone().multiplyScalar(0.9 - near * 0.05).add(_v.set((Math.random() - 0.5) * 10, 4 + Math.random() * 6, (Math.random() - 0.5) * 18));
      if (near < 2) vel.addScaledVector(v, 0.6);
      this._wreck(c.g, c.g.position, vel, new THREE.Vector3((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 2.5), { explode: k === 0 || near < 1, score: k === 0 ? 3000 : 0, label: 'TRAIN DERAILED' });
    });
    this.g.sfx.boom(1.5); this.g.sfx.crunch?.();
  }
  _sinkShip(S) {
    S.alive = false; S.sink = 0; S.respawn = 70;
    this.g.score(4000, 'SHIP SUNK');
    for (let i = 0; i < 3; i++) setTimeout(() => this.g.fire.explode(S.p.clone().add(_v.set((Math.random() - 0.5) * 14, 8, (Math.random() - 0.5) * 80).applyQuaternion(S.g.quaternion))), i * 500);
  }

  // ---------------------------------------------------------------- update
  update(dt, { playerPos, playerVel, night }) {
    const g = this.g;
    this.night = night;
    this.heat = Math.max(0, this.heat - dt * this.M.decay);
    if (this.g.policeMode?.() === 'off' && !this.g.armyOn?.() && (this.police.length || this.tanks.length || this.gunships.length)) this.reset();
    // helicopters circle the player when there's something to film (in town), else the town centre
    let nearHeli = 1e9;
    for (const H of this.helis) {
      if (!H.alive) { H.respawn -= dt; if (H.respawn <= 0) { H.alive = true; H.a = Math.random() * 6.28; H.g.quaternion.identity(); g.scene.add(H.g); } continue; }
      // news crews go where the damage is; otherwise they follow you around town
      const hotP = g.hotspot?.();
      const want = hotP || (inTown(playerPos.x, playerPos.z) || playerPos.distanceTo(H.center) < 400 ? playerPos : _a.set(0, 0, 0));
      H.center.lerp(_v.set(want.x, 0, want.z), Math.min(1, dt * (hotP ? 0.5 : 0.25)));
      H.filming = !!hotP && H.center.distanceTo(_v) < 40;
      H.a += H.speed * dt;
      const x = H.center.x + Math.cos(H.a) * H.r, z = H.center.z + Math.sin(H.a) * H.r;
      const prev = H.p.clone();
      H.fy = (H.fy ?? H.alt) + ((H.filming ? H.alt - 30 : H.alt) - (H.fy ?? H.alt)) * Math.min(1, dt * 0.4);
      H.p.set(x, Math.max(H.fy, groundH(x, z) + 45), z);
      H.g.position.copy(H.p);
      const vel = _v.subVectors(H.p, prev);
      if (vel.lengthSq() > 1e-6) { H.g.rotation.set(0, Math.atan2(vel.x, vel.z), 0); H.g.rotateX(0.12); H.g.rotateZ(-0.25); }
      H.rotor.rotation.y += dt * 40; H.tail.rotation.x += dt * 60;
      H.blink.visible = (performance.now() % 1000) < 120;
      H.beam.material.opacity = 0.05 * night;
      nearHeli = Math.min(nearHeli, H.p.distanceTo(playerPos));
    }
    g.sfx.heli?.(nearHeli < 400 ? nearHeli : 0);
    // police respond to serious destruction in town
    this.polT -= dt;
    const want = Math.min(6, this.wanted) * (inTown(playerPos.x, playerPos.z) ? 1 : 0);
    const live = this.police.filter((P) => !P.wrecked).length;
    if (want > live && this.polT <= 0 && this.police.length < 14) { this.polT = 2.5; this._spawnPolice(playerPos); }
    let nearPol = 1e9;
    for (const P of this.police) {
      if (P.wrecked) continue;
      P.flash += dt;
      const ph = Math.floor(P.flash * 6) % 2;
      P.lr.material = ph ? P.red : P.blue; P.lb.material = ph ? P.blue : P.red;
      // drive the route; the last waypoint follows the player (in town) and they stop short of you
      const tgt = P.path[P.wi];
      if (P.wi === P.path.length - 1 && inTown(playerPos.x, playerPos.z)) tgt.set(...this._nearRoad(playerPos));
      const d = _v.subVectors(tgt, P.p).setY(0), dl = d.length();
      const stopShort = P.wi === P.path.length - 1 ? 22 : 1;
      if (dl > stopShort) {
        const sp = Math.min(22, dl * 1.5);
        P.p.addScaledVector(d.divideScalar(dl), sp * dt);
        P.yaw += Math.atan2(Math.sin(Math.atan2(d.x, d.z) - P.yaw), Math.cos(Math.atan2(d.x, d.z) - P.yaw)) * Math.min(1, dt * 6);
        // shove parked cars aside
        const c = g.cars.carAt(_a.copy(P.p).setY(0.8), 0.8); if (c) g.cars.hit(c, P.p, _v.set(Math.sin(P.yaw) * 12, 3, Math.cos(P.yaw) * 12));
        P.parked = false;
      } else if (P.wi < P.path.length - 1) P.wi++;
      else P.parked = true;
      P.p.y = 0.05;
      P.g.position.copy(P.p); P.g.rotation.set(0, P.yaw, 0);
      nearPol = Math.min(nearPol, P.p.distanceTo(playerPos));
    }
    this.police = this.police.filter((P) => !(P.wrecked && !this.wrecks.some((W) => W.obj === P.g)));
    g.sfx.policeSiren?.(nearPol < 300 ? nearPol : 0);
    // train
    if (this.trainAlive) {
      this.trainS += this.trainDir * 45 * dt;
      if (this.trainS > this.rail.X1 - 200) this.trainDir = -1; else if (this.trainS < this.rail.X0 + 200) this.trainDir = 1;
      for (const c of this.trainCars) {
        const xx = this.trainDir > 0 ? this.trainS + c.off : this.trainS - c.off;
        const r = this._railAt(xx);
        c.g.position.set(xx, r.y, this.rail.Z);
        c.g.rotation.set(0, this.trainDir > 0 ? Math.PI / 2 : -Math.PI / 2, 0); c.g.rotateX(-Math.atan(r.slope) * this.trainDir);
      }
    } else { this.trainRespawn -= dt; if (this.trainRespawn <= 0) this._newTrain(); }
    // ships
    for (const S of this.ships) {
      if (S.alive) {
        S.a += S.sp * dt;
        S.p.set(S.cx + Math.cos(S.a) * S.r, SEA_LEVEL - 4, S.cz + Math.sin(S.a) * S.r * 0.6);
        S.g.position.copy(S.p); S.g.rotation.set(0, Math.atan2(-Math.sin(S.a) * S.r, Math.cos(S.a) * S.r * 0.6), 0);
        S.g.rotation.z = Math.sin(performance.now() / 2300 + S.a * 10) * 0.015;
      } else if (S.sink >= 0) {
        S.sink += dt;
        S.g.position.y = S.p.y - S.sink * S.sink * 0.15; S.g.rotation.z = Math.min(0.5, S.sink * 0.04); S.g.rotation.x = Math.min(0.35, S.sink * 0.03);
        if (Math.random() < dt * 2) g.fx.dust.emit(S.p.clone().add(_v.set((Math.random() - 0.5) * 10, 10, (Math.random() - 0.5) * 60)), _v.set(0, 4, 0), new THREE.Color(0.15, 0.14, 0.13), 12, 6, 2.5, 0.5);
        if (S.sink > 16) { S.sink = -1; S.g.visible = false; }
      } else { S.respawn -= dt; if (S.respawn <= 0) { S.alive = true; S.g.visible = true; S.a += 2; } }
    }
    this._updateMilitary(dt, playerPos, playerVel);
    this._updateWrecks(dt);
  }

  // nearest road point (x or z on a road line) to p, for the police to drive to
  _nearRoad(p) {
    const snap = (v) => ROADS.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
    const rx = snap(p.x), rz = snap(p.z);
    return Math.abs(rx - p.x) < Math.abs(rz - p.z) ? [rx + 2.5, 0.05, Math.max(-178, Math.min(178, p.z))] : [Math.max(-178, Math.min(178, p.x)), 0.05, rz + 2.5];
  }
  _spawnPolice(playerPos) {
    const m = policeModel();
    // come in from the town edge along a road, turn at the player's column, then head for them
    const side = Math.floor(Math.random() * 4), road = ROADS[1 + Math.floor(Math.random() * 7)];
    const start = side === 0 ? [-240, road + 2.5] : side === 1 ? [240, road - 2.5] : side === 2 ? [road - 2.5, -240] : [road + 2.5, 240];
    const p = new THREE.Vector3(start[0], 0.05, start[1]);
    const tgt = this._nearRoad(playerPos);
    const col = ROADS.reduce((a, b) => (Math.abs(b - playerPos.x) < Math.abs(a - playerPos.x) ? b : a)) + 2.5;
    const rowZ = ROADS.reduce((a, b) => (Math.abs(b - playerPos.z) < Math.abs(a - playerPos.z) ? b : a)) + 2.5;
    const path = side < 2 ? [new THREE.Vector3(col, 0.05, start[1]), new THREE.Vector3(...tgt)] : [new THREE.Vector3(start[0], 0.05, rowZ), new THREE.Vector3(...tgt)];
    this.g.scene.add(m.g);
    this.police.push({ ...m, p, path, wi: 0, yaw: side === 0 ? Math.PI / 2 : side === 1 ? -Math.PI / 2 : side === 2 ? 0 : Math.PI, flash: Math.random(), wrecked: false });
  }
}
