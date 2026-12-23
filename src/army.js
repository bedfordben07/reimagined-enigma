// THE ARMY: a full military assault on the town, launched from a forward base in the fields south of it.
// The base has a command HQ (bring it down and the assault collapses), three howitzers that shell the
// town, two flak guns that fill the sky around you when you fly near, barracks, watchtowers, a helipad
// and a fuel dump. It sends the attack in waves: infantry squads that march up the roads, take a knee and
// open fire; tanks and gunships (the same ones the police escalation uses, so you can grab a tank and
// Regent's Dominion turns them); and from wave three, jets that roar in low and drop a stick of bombs.
// Soldiers are drawn with a few instanced meshes, so a big assault costs little.
import * as THREE from 'three';
import { outfit, dress } from './people.js?v=1798064427';
import { groundH } from './world.js?v=1798064427';

const ROADS = [-176, -132, -88, -44, 0, 44, 88, 132, 176];
export const BASE = new THREE.Vector3(0, 0, 470);
const GATE = new THREE.Vector3(0, 0, 418);
const N = 80; // soldier pool
const inTown = (x, z) => Math.abs(x) < 182 && Math.abs(z) < 182;
const snapRoad = (v) => ROADS.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
const _m = new THREE.Matrix4(), _b = new THREE.Matrix4(), _p = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _a = new THREE.Vector3(), _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
const std = (c, r = 0.7, m = 0.2, e = null) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...(e ? { emissive: e, emissiveIntensity: 2 } : {}) });
function box(w, h, d, mat, x, y, z, parent) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; }
function cyl(rt, rb, h, mat, x, y, z, parent, seg = 16) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; }

// waves: squads of 8, tanks, gunships, jet runs; artillery and flak are on from the start
const WAVES = [
  { squads: 2, tanks: 1, gunships: 0, jets: 0 },
  { squads: 3, tanks: 2, gunships: 1, jets: 0 },
  { squads: 4, tanks: 3, gunships: 1, jets: 2 },
  { squads: 5, tanks: 3, gunships: 2, jets: 3 },
];

// ---------------------------------------------------------------- models
const M = {
  olive: std(0x56603e, 0.8, 0.15), dark: std(0x2b3024, 0.75, 0.3), conc: std(0x8d8a82, 0.95, 0), sand: std(0xb09c6e, 1, 0),
  steel: std(0x6a6f72, 0.45, 0.7), canvas: std(0x6a7048, 0.95, 0), red: std(0x9a2a22, 0.6, 0.1), white: std(0xe8e6de, 0.6, 0.1),
  glass: std(0x1a2630, 0.1, 0.6), lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.5, 3.5) }), pad: std(0x55524b, 1, 0),
  jet: std(0x7c848c, 0.4, 0.6), flame: new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3, 1.2), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
};
function hqModel() {
  const g = new THREE.Group();
  box(18, 7, 13, M.conc, 0, 3.5, 0, g); box(18.6, 0.6, 13.6, M.dark, 0, 7.3, 0, g);
  box(4, 3, 0.4, M.dark, 0, 1.5, -6.6, g); // door
  for (const x of [-6, -2.5, 2.5, 6]) box(2, 1.1, 0.2, M.glass, x, 4.6, -6.55, g);
  // a radar dish on a mast, antennas, and a flag
  cyl(0.25, 0.3, 5, M.steel, 5, 10, 3, g, 8);
  const dish = new THREE.Group(); dish.position.set(5, 12.5, 3); g.add(dish);
  const d = new THREE.Mesh(new THREE.SphereGeometry(2.4, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.32), M.white); d.rotation.x = -Math.PI / 2 - 0.4; d.castShadow = true; dish.add(d);
  for (const x of [-6, -4]) cyl(0.05, 0.05, 6, M.steel, x, 10.5, 4, g, 6);
  cyl(0.08, 0.08, 9, M.steel, -7, 11.5, -4, g, 6);
  const flag = box(2.6, 1.6, 0.05, M.red, -5.65, 15, -4, g); box(0.9, 0.9, 0.06, M.white, -5.65, 15, -4, g);
  return { g, dish, flag };
}
function howitzerModel() {
  const g = new THREE.Group();
  box(2.6, 0.5, 3.4, M.dark, 0, 0.6, 0, g);
  for (const s of [-1, 1]) { const w = cyl(0.65, 0.65, 0.4, M.dark, s * 1.5, 0.65, 0.3, g, 14); w.rotation.z = Math.PI / 2; box(0.25, 0.25, 4, M.olive, s * 0.8, 0.45, -2.6, g); }
  box(2.2, 1.2, 0.15, M.olive, 0, 1.4, 0.9, g); // shield
  const barrel = new THREE.Group(); barrel.position.set(0, 1.4, 0.4); g.add(barrel);
  const t = cyl(0.17, 0.24, 6, M.olive, 0, 0, 3, barrel, 10); t.rotation.x = Math.PI / 2;
  box(0.6, 0.6, 1.6, M.dark, 0, 0, 0.2, barrel);
  barrel.rotation.order = 'YXZ'; barrel.rotation.x = -0.55;
  return { g, barrel };
}
function aaModel() {
  const g = new THREE.Group();
  cyl(2, 2.3, 0.8, M.sand, 0, 0.4, 0, g, 12); // sandbag ring
  cyl(0.9, 1.1, 1.2, M.dark, 0, 1.2, 0, g, 12);
  const turret = new THREE.Group(); turret.position.set(0, 2, 0); g.add(turret);
  box(1.6, 0.9, 1.4, M.olive, 0, 0.2, 0, turret);
  const guns = new THREE.Group(); guns.position.set(0, 0.3, 0.3); turret.add(guns);
  for (const s of [-1, 1]) { const b = cyl(0.08, 0.1, 3.2, M.dark, s * 0.35, 0, 1.6, guns, 8); b.rotation.x = Math.PI / 2; }
  return { g, turret, guns };
}
function tentModel() {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 12, 16, 1, false, 0, Math.PI), M.canvas); t.rotation.z = Math.PI / 2; t.castShadow = true; t.receiveShadow = true; g.add(t);
  box(0.1, 2.4, 1.6, M.dark, 6.02, 1.2, 0, g); // the door flap
  return { g };
}
function towerModel() {
  const g = new THREE.Group();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = box(0.25, 8, 0.25, M.dark, sx * 1.4, 4, sz * 1.4, g); l.rotation.set(sz * 0.05, 0, -sx * 0.05); }
  box(3.6, 0.3, 3.6, M.olive, 0, 8, 0, g); box(3.6, 1, 0.12, M.olive, 0, 8.6, 1.75, g); box(3.6, 1, 0.12, M.olive, 0, 8.6, -1.75, g);
  box(4, 0.2, 4, M.dark, 0, 10.6, 0, g); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.12, 2.2, 0.12, M.dark, sx * 1.7, 9.5, sz * 1.7, g);
  const lamp = box(0.5, 0.35, 0.3, M.lamp, 0, 9.4, -1.9, g);
  return { g, lamp };
}
function truckModel() {
  const g = new THREE.Group();
  box(2.4, 1.2, 7, M.olive, 0, 1.4, 0, g); box(2.4, 1.6, 2, M.olive, 0, 2, 2.6, g); box(2.2, 0.7, 0.1, M.glass, 0, 2.4, 3.61, g);
  const cover = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 4.6, 12, 1, false, -Math.PI / 2, Math.PI), M.canvas); cover.rotation.x = Math.PI / 2; cover.position.set(0, 2, -1); cover.castShadow = true; g.add(cover);
  for (const s of [-1, 1]) for (const z of [-2.4, -1, 2.6]) { const w = cyl(0.55, 0.55, 0.4, M.dark, s * 1.2, 0.55, z, g, 12); w.rotation.z = Math.PI / 2; }
  return { g };
}
function fuelModel() {
  const g = new THREE.Group();
  const t = cyl(1.6, 1.6, 6, M.white, 0, 1.9, 0, g, 18); t.rotation.z = Math.PI / 2;
  box(0.3, 1.2, 0.3, M.dark, -2, 0.6, 0, g); box(0.3, 1.2, 0.3, M.dark, 2, 0.6, 0, g);
  box(1.2, 0.5, 0.05, M.red, 0, 2, 1.62, g);
  return { g };
}
function wallModel(len) {
  const g = new THREE.Group();
  box(len, 2.2, 0.8, M.conc, 0, 1.1, 0, g);
  for (let x = -len / 2 + 1.5; x < len / 2; x += 3) box(0.2, 0.9, 0.2, M.dark, x, 2.6, 0, g);
  box(len, 0.06, 0.06, M.steel, 0, 3, 0, g);
  return { g };
}
function jetModel() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 13, 14), M.jet); body.rotation.x = Math.PI / 2; body.castShadow = true; g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.75, 4, 14), M.jet); nose.rotation.x = Math.PI / 2; nose.position.z = 8.5; g.add(nose);
  const can = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 10), M.glass); can.scale.set(1, 0.8, 2.4); can.position.set(0, 0.6, 4.6); g.add(can);
  const wing = new THREE.Shape(); wing.moveTo(0, 3); wing.lineTo(6.5, -2.5); wing.lineTo(6.5, -3.6); wing.lineTo(0, -3.2); wing.lineTo(-6.5, -3.6); wing.lineTo(-6.5, -2.5); wing.lineTo(0, 3);
  const wg = new THREE.ExtrudeGeometry(wing, { depth: 0.2, bevelEnabled: false }); wg.rotateX(Math.PI / 2);
  const w = new THREE.Mesh(wg, M.jet); w.position.set(0, 0, -1); w.castShadow = true; g.add(w);
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(-3.2, 0); fin.lineTo(-4.2, 3.2); fin.lineTo(-2.6, 3.2); fin.lineTo(0, 0);
  const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.15, bevelEnabled: false }); fg.rotateY(-Math.PI / 2);
  const f = new THREE.Mesh(fg, M.jet); f.position.set(0.07, 0.6, -3.4); g.add(f);
  for (const s of [-1, 1]) { const st = box(4.5, 0.12, 1.6, M.jet, s * 2.4, 0.1, -5.6, g); st.rotation.y = s * 0.2; }
  for (const s of [-1, 1]) { const bomb = cyl(0.22, 0.22, 1.8, M.dark, s * 2.8, -0.5, -0.6, g, 8); bomb.rotation.x = Math.PI / 2; }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.7, 4, 12, 1, true), M.flame); flame.rotation.x = -Math.PI / 2; flame.position.z = -8.4; g.add(flame);
  return { g, flame };
}

export class Army {
  // g: { scene, fx, sfx, vox, life, fire, smash, blastAll, player, playerChest(), hurtPlayer(d), knockPlayer(dir, p),
  //      score(n, label), banner(a, b, t), news(text, key), shake(k) }
  constructor(g) {
    this.g = g;
    this.on = false; this.state = 'idle'; this.wave = 0; this.parts = []; this.jets = []; this.shells = []; this.flak = []; this.bombs = [];
    this.kills = 0; this.killBank = 0; this.killT = 0; this.queue = []; this.boomQ = [];
    // soldiers: instanced bodies, helmets, faces, limbs and rifles
    const skin = [0xf1c8a8, 0xd9a47e, 0xb07a55, 0x8a5a3a, 0x5e3b26], looks = Array.from({ length: N }, (_, i) => ({ skin: skin[i % skin.length], trim: 0x000000, look: (i * 0.6180339) % 1 }));
    const mk = (geo, part, per = 1) => { const count = N * per; dress(geo, N, per, (i) => looks[i]); const m = new THREE.InstancedMesh(geo, outfit(part), count); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; g.scene.add(m); return m; };
    const torso = new THREE.CapsuleGeometry(0.22, 0.42, 3, 8); torso.scale(1, 1, 0.75);
    this.mTorso = mk(torso, 'armyTorso');
    const helmet = new THREE.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6); helmet.scale(1, 0.85, 1.05);
    this.mHelm = mk(helmet, 'armyHelmet');
    this.mFace = mk(new THREE.BoxGeometry(0.2, 0.18, 0.2), 'armyFace');
    const leg = new THREE.BoxGeometry(0.17, 0.86, 0.19); leg.translate(0, -0.43, 0);
    this.mLegs = mk(leg, 'armyLeg', 2);
    const arm = new THREE.BoxGeometry(0.11, 0.6, 0.12); arm.translate(0, -0.28, 0);
    this.mArms = mk(arm, 'armyArm', 2);
    const rifle = new THREE.BoxGeometry(0.07, 0.11, 1.0); rifle.translate(0, 0, 0.25);
    this.mRifle = mk(rifle, 'armyRifle');
    this.meshes = [this.mTorso, this.mHelm, this.mFace, this.mLegs, this.mArms, this.mRifle];
    this.men = [];
    for (let i = 0; i < N; i++) {
      this.mTorso.setColorAt(i, _c.set(0x5a6440).offsetHSL(0, 0, (Math.random() - 0.5) * 0.04)); this.mHelm.setColorAt(i, _c.set(0x46502f)); this.mFace.setColorAt(i, _c.set(skin[i % skin.length]));
      for (const k of [0, 1]) { this.mLegs.setColorAt(i * 2 + k, _c.set(0x4c5537)); this.mArms.setColorAt(i * 2 + k, _c.set(0x5a6440)); }
      this.mRifle.setColorAt(i, _c.set(0x1d1f1c));
      const S = { i, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), yaw: 0, state: 'off', dead: true, t: 0, phase: Math.random() * 10, fireT: 0, burst: 0, burstT: 0, slot: 0, aim: 0, tall: 0.95 + Math.random() * 0.1 };
      S.onDamage = (n, dir) => this._kill(S, dir, Math.max(8, n));
      this.men.push(S);
    }
    for (const m of this.meshes) m.instanceColor.needsUpdate = true;
    // shared geometry for shells, bombs, flak and the impact warning rings
    this.shellGeo = new THREE.SphereGeometry(0.28, 8, 6); this.shellMat = std(0x2a2a26, 0.5, 0.5, 0x331100);
    this.ringGeo = new THREE.RingGeometry(0.85, 1, 40); this.ringGeo.rotateX(-Math.PI / 2);
    this.ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.3, 0.2), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
    this.gunshotT = 0;
  }

  // ---------------------------------------------------------------- start / stop
  get active() { return this.on; }
  start() {
    if (this.on) return;
    this.on = true; this.state = 'deploy'; this.t = 0; this.wave = 0; this.waveT = 0; this.kills = 0; this.lost = false;
    this._buildBase();
    this.g.banner?.('ARMY ASSAULT', 'a forward base has dug in south of town · destroy the HQ to break the attack', 3.2);
    this.g.news?.('BREAKING: Army sets up a forward base south of town · troops and armour massing', 'army-start');
    this.g.sfx.raidSiren?.(1);
  }
  stop() {
    if (!this.on) return;
    this.on = false; this.state = 'idle';
    for (const P of this.parts) if (!P.dead) this.g.scene.remove(P.g);
    if (this.group) this.g.scene.remove(this.group);
    this.parts = [];
    for (const J of this.jets) this.g.scene.remove(J.g); this.jets = [];
    for (const S of [...this.shells, ...this.bombs]) { this.g.scene.remove(S.m); if (S.ring) this.g.scene.remove(S.ring); }
    this.shells = []; this.bombs = []; this.flak = []; this.queue = []; this.boomQ = [];
    for (const S of this.men) { S.state = 'off'; S.dead = true; }
    for (const m of this.meshes) m.count = 0;
    const L = this.g.life;
    for (const T of L.tanks) if (T.army && !T.dead) { this.g.scene.remove(T.g); T.dead = true; }
    for (const H of L.gunships) if (H.army && !H.dead) { this.g.scene.remove(H.g); H.dead = true; }
  }

  _buildBase() {
    const g = this.g, root = new THREE.Group(); root.position.copy(BASE); g.scene.add(root); this.group = root;
    // a packed-earth pad, a road from the gate to the edge of town, and a helipad
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(124, 104), M.pad); pad.rotation.x = -Math.PI / 2; pad.position.y = 0.03; pad.receiveShadow = true; root.add(pad);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(9, 236), M.pad); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.025, -170); road.receiveShadow = true; root.add(road);
    const heli = cyl(7, 7, 0.12, M.conc, -34, 0.06, 26, root, 32);
    box(1, 0.05, 6, M.white, -36, 0.14, 26, root); box(1, 0.05, 6, M.white, -32, 0.14, 26, root); box(4, 0.05, 1, M.white, -34, 0.14, 26, root);
    void heli;
    // floodlights on poles (decor)
    for (const [x, z] of [[-50, 40], [50, 40], [-50, -40], [50, -40]]) { cyl(0.15, 0.2, 9, M.steel, x, 4.5, z, root, 6); box(1, 0.5, 0.4, M.lamp, x, 9, z, root); }
    const add = (kind, model, x, z, yaw, hp, r, extra = {}) => {
      model.g.position.set(BASE.x + x, 0, BASE.z + z); model.g.rotation.y = yaw; g.scene.add(model.g);
      const P = { kind, ...model, p: model.g.position.clone().setY(Math.min(3, r * 0.6)), hp, max: hp, r, dead: false, flash: 0, fireT: 2 + Math.random() * 3, ...extra };
      P.onDamage = (n, dir) => this._hurtPart(P, n, dir);
      this.parts.push(P); return P;
    };
    this.hq = add('hq', hqModel(), 0, 28, Math.PI, 1600, 9);
    this.hq.p.y = 4;
    this.guns = [-1, 0, 1].map((k) => add('howitzer', howitzerModel(), 28 + k * 9, 36 - Math.abs(k) * 2, Math.PI, 260, 2.6));
    this.aa = [-1, 1].map((s) => add('aa', aaModel(), s * 46, -30, Math.PI, 240, 2.4));
    for (const [x, z] of [[-30, -10], [-30, 6], [30, -10], [30, 6]]) add('tent', tentModel(), x, z, 0, 70, 3);
    for (const [x, z] of [[-58, -48], [58, -48], [-58, 48], [58, 48]]) add('tower', towerModel(), x, z, 0, 120, 3);
    for (const [x, z, yaw] of [[-12, 42, 0.1], [-6, 44, -0.08], [14, 8, 1.5]]) add('truck', truckModel(), x, z, yaw, 90, 3);
    for (const [x, z] of [[46, 22], [46, 30]]) add('fuel', fuelModel(), x, z, 0, 50, 2.6);
    // the perimeter: concrete barriers with a gap for the gate on the town side
    for (const [x, z, len, yaw] of [[-34, -52, 52, 0], [34, -52, 52, 0], [-30, 52, 60, 0], [30, 52, 60, 0], [-62, -26, 52, Math.PI / 2], [-62, 26, 52, Math.PI / 2], [62, -26, 52, Math.PI / 2], [62, 26, 52, Math.PI / 2]]) {
      // in short sections, so a blow knocks out a stretch rather than the whole side
      const n = Math.round(len / 13), seg = len / n, ax = Math.cos(yaw), az = -Math.sin(yaw);
      for (let k = 0; k < n; k++) { const o = (k + 0.5) * seg - len / 2; add('wall', wallModel(seg - 0.3), x + ax * o, z + az * o, yaw, 120, seg / 2); }
    }
  }

  // ---------------------------------------------------------------- damage
  _hurtPart(P, n, dir) {
    if (P.dead || !this.on) return;
    P.hp -= n; P.flash = 0.12;
    if (P.hp > 0) return;
    P.dead = true;
    const g = this.g, L = g.life;
    const kick = (k) => (dir ? _v.copy(dir).setY(0).normalize().multiplyScalar(k) : _v.set(0, 0, 0)).add(_a.set(0, k * 0.6, 0)).clone();
    const spin = (k) => new THREE.Vector3((Math.random() - 0.5) * k, (Math.random() - 0.5) * k, (Math.random() - 0.5) * k);
    const labels = { hq: ['HQ DESTROYED', 25000], howitzer: ['HOWITZER DESTROYED', 3000], aa: ['FLAK GUN DESTROYED', 3000], tent: ['BARRACKS FLATTENED', 600], tower: ['WATCHTOWER DOWN', 800], truck: ['TRUCK WRECKED', 800], fuel: ['FUEL DUMP UP IN FLAMES', 1500], wall: ['', 300] };
    const [label, pts] = labels[P.kind] || ['', 300];
    if (P.kind === 'hq') {
      // the HQ goes up in a chain of blasts and the attack collapses
      for (let i = 0; i < 6; i++) this.boomQ.push({ t: i * 0.35, p: P.p.clone().add(_a.set((Math.random() - 0.5) * 14, Math.random() * 5, (Math.random() - 0.5) * 10)) });
      L._wreck(P.g, P.g.position, kick(4), spin(0.4), { score: pts, label });
      this._defeat();
      return;
    }
    if (P.kind === 'wall') { L._wreck(P.g, P.g.position, kick(10), spin(1.5), { explode: false, score: pts, label }); return; }
    L._wreck(P.g, P.g.position, kick(P.kind === 'tent' ? 14 : 9), spin(P.kind === 'tower' ? 1.2 : 3), { explode: P.kind !== 'tent', score: pts, label });
    if (P.kind === 'fuel') this.boomQ.push({ t: 0.05, p: P.p.clone() }, { t: 0.4, p: P.p.clone().add(_a.set(3, 1, 0)) });
  }
  _kill(S, dir, n = 20) {
    if (S.dead || S.state === 'off') return;
    S.dead = true; S.state = 'fly'; S.t = 0;
    const k = Math.min(1, n / 40);
    if (dir) _v.copy(dir).setY(0).normalize(); else _v.set(Math.random() - 0.5, 0, Math.random() - 0.5).normalize();
    S.v.set(_v.x * (4 + 14 * k), 3 + 7 * k, _v.z * (4 + 14 * k));
    S.w.set((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 8);
    this.kills++; this.killBank++; this.killT = 1.2;
  }
  // a blast at c: soldiers caught in it are thrown, base structures and jets take damage
  blast(c, radius, strength, dir = null) {
    if (!this.on || strength < 6) return;
    for (const S of this.men) {
      if (S.dead) continue;
      _v.set(S.p.x - c.x, S.p.y + 1 - c.y, S.p.z - c.z); const d = _v.length();
      if (d > radius + 0.6) continue;
      const f = (1 - d / (radius + 0.6)) * strength;
      if (f < 4) continue;
      this._kill(S, _v.divideScalar(d || 1).clone(), f * 1.6);
      S.v.y = Math.min(16, 3 + f * 0.4);
    }
    for (const P of this.parts) {
      if (P.dead) continue;
      const d = Math.max(0, P.p.distanceTo(c) - P.r);
      if (d < radius) this._hurtPart(P, strength * 3 * (1 - d / radius) + 4, _a.subVectors(P.p, c).clone());
    }
    for (const J of this.jets) if (!J.dead && J.p.distanceTo(c) < radius + 6) this._hurtJet(J, strength * 2, _a.subVectors(J.p, c).clone());
  }
  // the player ploughing through at speed
  bump(p, vel) {
    if (!this.on) return;
    const sp = vel.length(); if (sp < 14) return;
    for (const S of this.men) if (!S.dead && _v.copy(S.p).setY(S.p.y + 1).distanceTo(p) < 1.8) this._kill(S, vel, sp);
    if (sp > 25) for (const P of this.parts) if (!P.dead && P.p.distanceTo(p) < P.r + 1.5) this._hurtPart(P, sp * 2.5, vel);
    if (sp > 25) for (const J of this.jets) if (!J.dead && J.p.distanceTo(p) < 7) this._hurtJet(J, 999, vel);
  }
  // everything the player can hit (handed to the military's target list: punches, lasers, hex bolts, beams)
  targets() {
    if (!this.on) return [];
    const out = [];
    for (const S of this.men) if (!S.dead) out.push({ o: S, kind: 'soldier', p: _v.copy(S.p).setY(S.p.y + (S.state === 'fight' ? 0.85 : 1.15)).clone(), r: 0.75 });
    for (const P of this.parts) if (!P.dead) out.push({ o: P, kind: 'base', p: P.p.clone(), r: P.r });
    for (const J of this.jets) if (!J.dead) out.push({ o: J, kind: 'jet', p: J.p.clone(), r: 5 });
    return out;
  }
  // an allied shot (seized tank or gunship) landing at p
  allyHit(p) {
    if (!this.on) return false;
    for (const T of this.targets()) if (T.p.distanceTo(p) < T.r + 0.8) { T.o.onDamage(T.kind === 'soldier' ? 30 : 60, null); return true; }
    return false;
  }
  nearest(from, maxD = 150) {
    let best = null, bd = maxD;
    for (const T of this.targets()) { const d = T.p.distanceTo(from); if (d < bd) { bd = d; best = T.p; } }
    return best;
  }
  _hurtJet(J, n, dir) {
    if (J.dead) return;
    J.hp -= n;
    if (J.hp > 0) return;
    J.dead = true;
    this.g.life._wreck(J.g, J.p, J.v.clone().multiplyScalar(0.55).add(dir ? _a.copy(dir).setLength(10) : _a.set(0, 0, 0)), new THREE.Vector3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 2, 3 + Math.random() * 3), { score: 3500, label: 'JET DOWN' });
    this.g.fx.wave(J.p, 9, 0.35, new THREE.Color(3, 2, 1)); this.g.sfx.boom(1.3);
  }
  _defeat() {
    this.state = 'beaten'; this.beatT = 0;
    this.g.banner?.('ARMY DEFEATED', 'the HQ is gone · the assault breaks and the troops fall back', 3.5);
    this.g.news?.('The army\'s forward base is in ruins · troops are retreating from the town', 'army-won');
    this.g.score?.(50000, 'ASSAULT BROKEN');
    for (const S of this.men) if (!S.dead) { S.state = 'rout'; S.t = 0; }
    for (const T of this.g.life.tanks) if (T.army && !T.dead) T.fireT = 1e9;
  }

  // ---------------------------------------------------------------- spawning
  _free() { return this.men.find((S) => S.state === 'off'); }
  _spawnSoldier(slot) {
    const S = this._free(); if (!S) return;
    S.state = 'march'; S.dead = false; S.t = 0; S.slot = slot; S.fireT = 1 + Math.random() * 2; S.burst = 0;
    S.p.set(GATE.x + ((slot % 4) - 1.5) * 1.6, 0, GATE.z + 4 + Math.floor(slot / 4) * 1.8); S.yaw = Math.PI; S.q.setFromAxisAngle(UP, S.yaw); S.v.set(0, 0, 0);
    S.lane = ((slot % 4) - 1.5) * 1.3; S.speed = 5.4 + Math.random() * 0.9;
  }
  _launchWave() {
    const W = WAVES[Math.min(this.wave, WAVES.length - 1)], extra = Math.max(0, this.wave - (WAVES.length - 1));
    this.wave++; this.waveT = 0;
    let t = 0;
    for (let s = 0; s < W.squads + extra; s++) for (let k = 0; k < 8; k++) { this.queue.push({ t, fn: () => this._spawnSoldier(k + (s % 2) * 8) }); t += 0.35; }
    const L = this.g.life;
    for (let k = 0; k < W.tanks + extra; k++) this.queue.push({ t: 2 + k * 4, fn: () => L.addTank(new THREE.Vector3(GATE.x + (k % 2 ? 2.5 : -2.5), 0.05, GATE.z - 2), [new THREE.Vector3(2.5, 0.05, 186), new THREE.Vector3(2.5, 0.05, 150)], Math.PI, { army: true }) });
    for (let k = 0; k < W.gunships + Math.floor(extra / 2); k++) this.queue.push({ t: 4 + k * 5, fn: () => L.addGunship(new THREE.Vector3(BASE.x - 34, 3, BASE.z + 26), { army: true }) });
    for (let k = 0; k < W.jets + extra; k++) this.queue.push({ t: 10 + k * 7, fn: () => this._jetRun() });
    this.g.banner?.(`WAVE ${this.wave}`, `${(W.squads + extra) * 8} troops · ${W.tanks + extra} tank${W.tanks + extra > 1 ? 's' : ''}${W.gunships ? ' · gunships' : ''}${W.jets ? ' · air strikes' : ''}`, 2.2);
    if (this.wave === 3) this.g.news?.('Fighter jets scrambled over the town · residents told to take shelter', 'army-jets');
  }
  _jetRun() {
    const g = this.g, pc = g.player.pos;
    const a = Math.random() * Math.PI * 2, tgt = new THREE.Vector3(pc.x, 0, pc.z).add(_a.set((Math.random() - 0.5) * 30, 0, (Math.random() - 0.5) * 30));
    const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const m = jetModel(); g.scene.add(m.g);
    const alt = Math.max(80, pc.y + 40);
    const p = tgt.clone().addScaledVector(dir, -1700).setY(alt + 60);
    this.jets.push({ ...m, p, v: dir.clone().multiplyScalar(170), tgt, alt, hp: 60, dead: false, bombs: 6, bombT: 0, passed: false, t: 0 });
    g.sfx.whoosh?.();
  }

  // ---------------------------------------------------------------- update
  update(dt, wdt) {
    if (!this.on) return;
    const g = this.g, pp = g.player.pos;
    this.t += wdt;
    // queued spawns and chained explosions
    for (const Q of this.queue) Q.t -= wdt;
    const ready = this.queue.filter((Q) => Q.t <= 0); this.queue = this.queue.filter((Q) => Q.t > 0);
    if (this.state !== 'beaten') for (const Q of ready) Q.fn();
    for (const B of this.boomQ) { B.t -= wdt; if (B.t <= 0) { B.done = true; g.fire.explode(B.p); } }
    this.boomQ = this.boomQ.filter((B) => !B.done);
    // waves: the first after a short build-up, then whenever the field thins out (or every 80 s)
    if (this.state === 'deploy' && this.t > 4) { this.state = 'fight'; this._launchWave(); }
    if (this.state === 'fight') {
      this.waveT += wdt;
      const alive = this.men.filter((S) => !S.dead).length + g.life.tanks.filter((T) => T.army && !T.dead).length * 4;
      if (!this.queue.length && (alive < 6 || this.waveT > 80)) this._launchWave();
    }
    // a running tally of troops down, so a big blast doesn't spam banners
    if (this.killT > 0) { this.killT -= dt; if (this.killT <= 0 && this.killBank) { g.score?.(this.killBank * 250, this.killBank > 1 ? `${this.killBank} TROOPS DOWN` : 'SOLDIER DOWN'); this.killBank = 0; } }
    this._updateBase(dt, wdt);
    this._updateMen(wdt);
    this._updateJets(wdt);
    this._updateShells(wdt);
    this.gunshotT = Math.max(0, this.gunshotT - dt);
  }

  _updateBase(dt, wdt) {
    const g = this.g, pc = g.playerChest(), pp = g.player.pos;
    const near = pp.distanceTo(BASE) < 760, fighting = this.state === 'fight' || this.state === 'deploy';
    for (const P of this.parts) {
      if (P.dead) continue;
      P.flash = Math.max(0, P.flash - dt);
      if (P.kind === 'hq') { P.dish.rotation.y += wdt * 0.8; P.flag.rotation.y = Math.sin(this.t * 3) * 0.15; }
      if (!fighting) continue;
      if (P.kind === 'howitzer') {
        // shell where you are (with a bit of lead and scatter); a red ring marks the impact point
        const tw = Math.atan2(pp.x - P.g.position.x, pp.z - P.g.position.z) - P.g.rotation.y;
        P.barrel.rotation.y += Math.atan2(Math.sin(tw - P.barrel.rotation.y), Math.cos(tw - P.barrel.rotation.y)) * Math.min(1, wdt * 1.5);
        P.fireT -= wdt;
        if (near && P.fireT <= 0 && pp.y < 120) {
          P.fireT = 6 + Math.random() * 4;
          const muzzle = new THREE.Vector3(0, 0, 6); P.barrel.localToWorld(muzzle);
          const tgt = new THREE.Vector3(pp.x, 0, pp.z).addScaledVector(g.player.vel.clone().setY(0), 1.6).add(_a.set((Math.random() - 0.5) * 16, 0, (Math.random() - 0.5) * 16));
          tgt.y = inTown(tgt.x, tgt.z) ? 0 : Math.max(0, groundH(tgt.x, tgt.z));
          const T = 3.4, v = tgt.clone().sub(muzzle).divideScalar(T); v.y += 0.5 * 22 * T;
          const m = new THREE.Mesh(this.shellGeo, this.shellMat); m.position.copy(muzzle); g.scene.add(m);
          const ring = new THREE.Mesh(this.ringGeo, this.ringMat.clone()); ring.position.copy(tgt).setY(tgt.y + 0.15); ring.scale.setScalar(7); g.scene.add(ring);
          this.shells.push({ p: muzzle.clone(), v, m, ring, t: 0, T, kind: 'shell' });
          g.fx.wave(muzzle, 4, 0.25, new THREE.Color(3, 2, 1)); for (let i = 0; i < 12; i++) g.fx.dust.emit(muzzle, _a.set(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5).multiplyScalar(6), new THREE.Color(0.45, 0.43, 0.4), 2, 1.5, 2, 0.4);
          g.sfx.boom?.(0.5);
          P.barrel.position.z = 0.4 - 0.5;
        }
        P.barrel.position.z += (0.4 - P.barrel.position.z) * Math.min(1, wdt * 3);
      } else if (P.kind === 'aa') {
        // flak: when you fly within range, the guns track you and fill the air around you with bursts
        const to = _v.subVectors(pc, P.g.position), d = to.length();
        const tw = Math.atan2(to.x, to.z) - P.g.rotation.y;
        P.turret.rotation.y += Math.atan2(Math.sin(tw - P.turret.rotation.y), Math.cos(tw - P.turret.rotation.y)) * Math.min(1, wdt * 3);
        P.guns.rotation.x = -Math.min(1.4, Math.max(0, Math.atan2(to.y - 2, Math.hypot(to.x, to.z))));
        P.fireT -= wdt;
        if (P.fireT <= 0 && d < 520 && pp.y > 12) {
          P.fireT = 0.28 + Math.random() * 0.2;
          const muzzle = new THREE.Vector3((Math.random() < 0.5 ? -0.35 : 0.35), 0, 3.3); P.guns.localToWorld(muzzle);
          const lead = pc.clone().addScaledVector(g.player.vel, d / 320 * 0.8).add(_a.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 16));
          this.flak.push({ p: muzzle, v: lead.sub(muzzle).normalize().multiplyScalar(320), fuse: d / 320 + (Math.random() - 0.5) * 0.15, t: 0 });
          g.fx.sparks.emit(muzzle, _a.set(0, 2, 0), new THREE.Color(5, 3, 1), 0.12, 0.3, 0.05);
          if (this.gunshotT <= 0) { g.sfx.gunshot?.(); this.gunshotT = 0.12; }
        }
      }
    }
    // flak bursts
    for (const F of this.flak) {
      F.t += wdt; F.p.addScaledVector(F.v, wdt);
      const d = F.p.distanceTo(pc);
      if (F.t >= F.fuse || d < 5) {
        F.dead = true;
        for (let i = 0; i < 6; i++) g.fx.dust.emit(F.p, _a.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(4), new THREE.Color(0.1, 0.1, 0.1), 2.5, 2.2, 1.2, 0.6);
        for (let i = 0; i < 8; i++) g.fx.sparks.emit(F.p, _a.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(30), new THREE.Color(5, 2.5, 0.8), 0.15, 0.3, 0.03);
        if (d < 8) { g.hurtPlayer(5 * (1 - d / 9)); g.knockPlayer(_a.subVectors(pc, F.p).normalize(), 4); g.shake?.(0.12); }
        if (Math.random() < 0.3) g.sfx.boom?.(0.25);
      }
    }
    this.flak = this.flak.filter((F) => !F.dead);
  }

  _updateMen(dt) {
    const g = this.g, pp = g.player.pos, pc = g.playerChest(), vox = g.vox;
    const near = pp.distanceTo(BASE) < 1300;
    // the goal: the road nearest you, or a rally point at the edge of town if you're far away
    const goal = near ? _a.set(pp.x, 0, pp.z) : _a.set(0, 0, 160);
    const gx = goal.x, gz = goal.z;
    let n = 0;
    for (const S of this.men) {
      if (S.state === 'off') continue;
      n = Math.max(n, S.i + 1);
      S.t += dt;
      if (S.state === 'fly') {
        S.v.y -= 22 * dt; S.p.addScaledVector(S.v, dt);
        _q.setFromEuler(_e.set(S.w.x * dt, S.w.y * dt, S.w.z * dt)); S.q.premultiply(_q);
        if (inTown(S.p.x, S.p.z) && vox.solidAt(S.p.x, S.p.y + 0.5, S.p.z)) { S.p.addScaledVector(S.v, -dt); S.v.x *= -0.3; S.v.z *= -0.3; }
        const gy = this._groundY(S.p.x, S.p.z);
        if (S.p.y <= gy) { S.p.y = gy; if (S.v.y < -4) { S.v.y *= -0.25; S.v.x *= 0.5; S.v.z *= 0.5; S.w.multiplyScalar(0.5); } else { S.state = 'down'; S.t = 0; S.v.set(0, 0, 0); } }
        if (S.t > 7) { S.p.y = gy; S.state = 'down'; S.t = 0; }
      } else if (S.state === 'down') {
        // lies where it fell, then is cleared away
        _e.set(-Math.PI / 2, S.yaw, 0, 'YXZ'); S.q.setFromEuler(_e);
        if (S.t > 12) S.state = 'off';
      } else {
        const dx = pp.x - S.p.x, dz = pp.z - S.p.z, dh = Math.hypot(dx, dz);
        let speed = 0, hx = 0, hz = 0;
        if (S.state === 'rout') {
          // falling back to the base, then gone
          hx = BASE.x - S.p.x; hz = BASE.z + 60 - S.p.z; const l = Math.hypot(hx, hz) || 1; hx /= l; hz /= l; speed = 5.5;
          if (l < 6 || S.t > 60) { S.state = 'off'; S.dead = true; continue; }
        } else {
          // engage within range; a soldier that has made no headway for a while digs in and shoots from there
          if (!S.chk || S.t - S.chk.t > 2.5) { S.stuck = S.chk && S.p.distanceTo(S.chk.p) < 1.5 ? (S.stuck || 0) + 1 : 0; S.chk = { t: S.t, p: S.p.clone() }; }
          const range = (pp.y > 25 ? 75 : 50) + (S.stuck >= 2 ? 50 : 0);
          if (near && dh < range) S.state = 'fight';
          else if (S.state === 'fight' && dh > range + 14) S.state = 'march';
          if (S.state === 'march') {
            // follow the roads: up a north-south road to the row nearest you, then along it
            const town = inTown(S.p.x, S.p.z);
            const col = snapRoad(gx), row = snapRoad(gz);
            let tx, tz;
            if (!town && S.p.z > 182) { tx = col + 2.5 + S.lane; tz = 178; if (Math.abs(S.p.x - tx) > 3 && S.p.z > 196) tz = S.p.z - 12; }
            else {
              const onCol = Math.abs(S.p.x - snapRoad(S.p.x)) < 6.5, onRow = Math.abs(S.p.z - snapRoad(S.p.z)) < 6.5;
              if (onCol && Math.abs(S.p.z - (row + 2.5)) > 3) { tx = snapRoad(S.p.x) + 2.5 + S.lane; tz = row + 2.5; }
              else if (onRow) { tx = gx; tz = snapRoad(S.p.z) + 2.5 + S.lane; }
              else { tx = gx; tz = gz; }
            }
            hx = tx - S.p.x; hz = tz - S.p.z; const l = Math.hypot(hx, hz) || 1; hx /= l; hz /= l; speed = S.speed;
          }
        }
        if (speed > 0) {
          // keep a little space from squad mates; step around anything solid
          for (const O of this.men) { if (O === S || O.dead || O.state === 'off') continue; const ox = S.p.x - O.p.x, oz = S.p.z - O.p.z, d2 = ox * ox + oz * oz; if (d2 < 1.2 && d2 > 1e-6) { const d = Math.sqrt(d2); hx += ox / d * 0.6; hz += oz / d * 0.6; } }
          let l = Math.hypot(hx, hz) || 1; hx /= l; hz /= l;
          const blocked = (x, z) => inTown(x, z) && vox.solidAt(x, 0.9, z) && vox.solidAt(x, 1.5, z);
          if (blocked(S.p.x + hx * 0.8, S.p.z + hz * 0.8)) {
            for (const a of [0.8, -0.8, 1.6, -1.6, 2.4, -2.4]) { const c = Math.cos(a), s = Math.sin(a), rx = hx * c - hz * s, rz = hx * s + hz * c; if (!blocked(S.p.x + rx * 0.8, S.p.z + rz * 0.8)) { hx = rx; hz = rz; break; } }
          }
          if (!blocked(S.p.x + hx * speed * dt, S.p.z + hz * speed * dt)) { S.p.x += hx * speed * dt; S.p.z += hz * speed * dt; }
          S.phase += dt * speed * 2.6;
          const want = Math.atan2(hx, hz); S.yaw += Math.atan2(Math.sin(want - S.yaw), Math.cos(want - S.yaw)) * Math.min(1, dt * 8);
        } else {
          // in position: kneel, face you and fire short bursts
          const want = Math.atan2(dx, dz); S.yaw += Math.atan2(Math.sin(want - S.yaw), Math.cos(want - S.yaw)) * Math.min(1, dt * 6);
          S.aim = Math.atan2(pc.y - (S.p.y + 1.2), Math.max(1, dh));
          S.fireT -= dt;
          if (S.fireT <= 0 && this.state !== 'beaten') { S.fireT = 2.2 + Math.random() * 2.2; S.burst = 3; S.burstT = 0; }
          if (S.burst > 0) {
            S.burstT -= dt;
            if (S.burstT <= 0) {
              S.burst--; S.burstT = 0.11;
              const from = new THREE.Vector3(Math.sin(S.yaw) * 0.85, 1.05, Math.cos(S.yaw) * 0.85).add(S.p);
              const dir = pc.clone().sub(from).normalize().add(_v.set((Math.random() - 0.5) * 0.08, (Math.random() - 0.5) * 0.08, (Math.random() - 0.5) * 0.08)).normalize();
              g.life._fire('bullet', from, dir, 150, null, false, { dmg: 0.7, quiet: true });
              if (this.gunshotT <= 0) { g.sfx.gunshot?.(); this.gunshotT = 0.07; }
            }
          }
        }
        S.p.y = this._groundY(S.p.x, S.p.z);
        S.q.setFromAxisAngle(UP, S.yaw);
      }
      this._write(S);
    }
    for (const m of this.meshes) { m.count = n * (m === this.mLegs || m === this.mArms ? 2 : 1); m.instanceMatrix.needsUpdate = true; }
  }
  _groundY(x, z) { return inTown(x, z) || Math.hypot(x, z) < 600 ? 0 : Math.max(0, groundH(x, z)); }

  _write(S) {
    const i = S.i;
    if (S.state === 'off') {
      _m.makeScale(0, 0, 0);
      for (const m of [this.mTorso, this.mHelm, this.mFace, this.mRifle]) m.setMatrixAt(i, _m);
      for (const k of [0, 1]) { this.mLegs.setMatrixAt(i * 2 + k, _m); this.mArms.setMatrixAt(i * 2 + k, _m); }
      return;
    }
    const k = S.tall, fight = S.state === 'fight', walk = S.state === 'march' || S.state === 'rout';
    const sw = walk ? Math.sin(S.phase) * 0.6 : 0, bob = walk ? Math.abs(Math.cos(S.phase)) * 0.05 : 0, drop = fight ? 0.42 : 0;
    _s.set(k, k, k); _b.compose(S.p, S.q, _s);
    _m.makeRotationX(walk ? 0.12 : fight ? 0.1 : 0).setPosition(0, 1.12 + bob - drop, 0); this.mTorso.setMatrixAt(i, _p.multiplyMatrices(_b, _m));
    _m.makeTranslation(0, 1.66 + bob - drop, 0.03); this.mHelm.setMatrixAt(i, _p.multiplyMatrices(_b, _m));
    _m.makeTranslation(0, 1.6 + bob - drop, 0.04); this.mFace.setMatrixAt(i, _p.multiplyMatrices(_b, _m));
    for (const s of [-1, 1]) {
      let rx = sw * s;
      if (fight) rx = s < 0 ? -1.45 : 0.95; // kneeling: one knee up, the other down
      if (S.state === 'fly' || S.state === 'down') rx = Math.sin(S.phase * 3 + s) * 0.5;
      _m.makeRotationX(rx).setPosition(s * 0.11, 0.86 + bob - drop, 0);
      this.mLegs.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), _p.multiplyMatrices(_b, _m));
    }
    // arms and rifle: carried at port arms on the march, shouldered and aimed when fighting
    const aim = fight ? -1.5 - S.aim : 0;
    for (const s of [-1, 1]) {
      let rx = walk ? -0.75 + sw * 0.15 : -0.3, rz = s < 0 ? 0.45 : -0.15;
      if (fight) { rx = aim; rz = s < 0 ? 0.42 : -0.05; }
      if (S.state === 'fly' || S.state === 'down') { rx = -2 + Math.sin(S.phase * 3 + s) * 0.8; rz = s * 0.9; }
      _q.setFromEuler(_e.set(rx, 0, rz)); _m.makeRotationFromQuaternion(_q).setPosition(s * 0.29, 1.44 + bob - drop, 0);
      this.mArms.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), _p.multiplyMatrices(_b, _m));
    }
    if (fight) { _q.setFromEuler(_e.set(-S.aim, 0, 0)); _m.makeRotationFromQuaternion(_q).setPosition(0.12, 1.36 - drop, 0.3); }
    else if (walk) { _q.setFromEuler(_e.set(-0.9, 0.5, 0)); _m.makeRotationFromQuaternion(_q).setPosition(0.02, 1.2 + bob, 0.28); }
    else { _q.setFromEuler(_e.set(0.4, 0, 1.2)); _m.makeRotationFromQuaternion(_q).setPosition(0.4, 0.3, 0.5); }
    this.mRifle.setMatrixAt(i, _p.multiplyMatrices(_b, _m));
  }

  _updateJets(dt) {
    const g = this.g;
    for (const J of this.jets) {
      if (J.dead) { J.gone = true; continue; }
      J.t += dt;
      const toT = _v.subVectors(J.tgt, J.p).setY(0), along = toT.dot(_a.copy(J.v).setY(0).normalize());
      // dive in toward the target, level off for the bomb run, then climb away
      const wantY = along > 400 ? J.alt + 60 : along > -150 ? J.alt : J.alt + Math.min(400, -along * 0.6);
      J.v.y += ((wantY - J.p.y) * 0.8 - J.v.y) * Math.min(1, dt * 1.5);
      J.p.addScaledVector(J.v, dt);
      J.g.position.copy(J.p); J.g.lookAt(_a.copy(J.p).add(J.v)); J.g.rotateZ(Math.sin(J.t * 0.7) * 0.15);
      J.flame.scale.set(1, 0.85 + Math.random() * 0.3, 1);
      // release ahead of the target: the bombs carry forward as they fall
      const lead = J.v.length() * 0.8 * Math.sqrt(2 * Math.max(10, J.p.y) / 22);
      if (along < lead + 70 && along > lead - 90 && J.bombs > 0) {
        J.bombT -= dt;
        if (J.bombT <= 0) {
          J.bombT = 0.13; J.bombs--;
          const m = new THREE.Mesh(this.shellGeo, this.shellMat); m.scale.set(1.3, 1.3, 2.6); m.position.copy(J.p).add(_a.set(0, -1.2, 0)); g.scene.add(m);
          this.bombs.push({ p: m.position.clone(), v: J.v.clone().multiplyScalar(0.8), m, t: 0, kind: 'bomb' });
        }
      }
      if (!J.passed && along < 0) { J.passed = true; g.sfx.boom?.(0.6); g.sfx.whoosh?.(); g.shake?.(0.12); }
      if (J.t > 22) { g.scene.remove(J.g); J.gone = true; }
    }
    this.jets = this.jets.filter((J) => !J.gone);
  }

  _updateShells(dt) {
    const g = this.g, vox = g.vox;
    for (const S of [...this.shells, ...this.bombs]) {
      S.t += dt;
      S.v.y -= 22 * dt; S.p.addScaledVector(S.v, dt);
      S.m.position.copy(S.p); S.m.lookAt(_a.copy(S.p).add(S.v));
      if (Math.random() < 0.6) g.fx.dust.emit(S.p, _a.set(0, 0.3, 0), new THREE.Color(0.4, 0.4, 0.4), 0.6, 0.8, 1, 0.3);
      if (S.ring) { S.ring.material.opacity = 0.35 + 0.45 * Math.abs(Math.sin(S.t * 9)); S.ring.scale.setScalar(7 * (1 - 0.4 * Math.min(1, S.t / S.T))); }
      const gy = this._groundY(S.p.x, S.p.z);
      const hit = S.p.y <= gy + 0.2 || (inTown(S.p.x, S.p.z) && vox.solidAt(S.p.x, S.p.y, S.p.z)) || S.t > 12;
      if (!hit) continue;
      S.dead = true; g.scene.remove(S.m); if (S.ring) g.scene.remove(S.ring);
      const p = S.p.clone(); p.y = Math.max(p.y, gy + 0.6);
      g.smash(p, S.kind === 'bomb' ? 3.4 : 3, { vel: new THREE.Vector3(0, 8, 0), outward: 12, up: 6, max: 900 });
      g.fire.explode(p);
    }
    this.shells = this.shells.filter((S) => !S.dead); this.bombs = this.bombs.filter((S) => !S.dead);
  }

  // for the HUD
  status() {
    if (!this.on) return null;
    const L = this.g.life;
    return {
      wave: this.wave, troops: this.men.filter((S) => !S.dead).length, tanks: L.tanks.filter((T) => T.army && !T.dead).length,
      gunships: L.gunships.filter((H) => H.army && !H.dead).length, jets: this.jets.filter((J) => !J.dead).length,
      hq: this.hq ? Math.max(0, this.hq.hp / this.hq.max) : 0, beaten: this.state === 'beaten', kills: this.kills,
    };
  }
}
