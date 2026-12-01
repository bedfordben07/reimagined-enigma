// Extra playable heroes. Each reuses the shared android rig (springs, poses, hand jets) with its own
// armour finish, proportions and glow, plus its own kit: movement stats and a set of powers.
//   Volt  — a lean speedster: very fast flight and sprint, quick punches, overdrive (the world slows
//           around them), a called-down lightning storm and a lightning dash.
//   Titan — a huge bruiser that cannot fly: enormous jumps and punches, takes less damage, tears up
//           boulders to throw, ground-pounds from the sky and goes into a rage.
//   Regent — an armoured sorcerer-monarch (an original design): riveted iron mask, hooded green cloak,
//           heavy armour. Hex bolts that seek out enemies, a mystic ward that throws bullets back, and
//           Dominion: a pulse that seizes every machine nearby (tanks and gunships fight for you).
// Sentinel (all the original powers) and Spectre are unchanged.
import * as THREE from 'three';
import { Robot } from './robot.js?v=1796163982';
import { brushedMetalTex, pbr } from './textures.js?v=1796163982';

const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();

export function retint(robot, swaps, glow, eye) {
  const map = new Map();
  for (const [k, mat] of Object.entries(swaps)) if (robot.mats[k]) map.set(robot.mats[k], mat);
  robot.root.traverse((o) => { if (o.isMesh && map.has(o.material)) o.material = map.get(o.material); });
  robot.glowMat.emissive.set(glow); robot.glowMat.color.set(glow).multiplyScalar(0.12);
  robot.eyeColor.set(eye);
  robot.jetMat.color.copy(robot.laserGlow);
  robot.handJetMats[1].color.copy(robot.laserGlow).multiplyScalar(0.9);
}

export const SENTINEL_KIT = {
  id: 'sentinel', canFly: true, fly: 26, boost: 125, mach: 4, walk: 8, sprint: 17, jump: 13, punch: 1, charge: 1, armor: 1, allowed: null,
  hud: [['Z', 'HOLE'], ['N', 'CLAP'], ['B', 'LIFT'], ['M', 'METEOR'], ['P', 'GRAVITY'], ['U', 'DECOY'], ['1', 'MISSILES'], ['2', 'QUAKE']],
};

export class Volt extends Robot {
  constructor() {
    super();
    this.name = 'Volt';
    this.blurb = 'speedster · overdrive · lightning';
    this.eyeIntensity = 7;
    this.laserCore = new THREE.Color(5, 8, 12);
    this.laserGlow = new THREE.Color(0.4, 2.2, 5);
    retint(this, {
      silver: pbr(brushedMetalTex(61, '#3a66c4', 0.28), { metalness: 0.9, envMapIntensity: 1.8, clearcoat: 0.6, clearcoatRoughness: 0.2 }, THREE.MeshPhysicalMaterial),
      steel: pbr(brushedMetalTex(62, '#f0cf3a', 0.3), { metalness: 0.95, envMapIntensity: 1.6 }),
      graphite: pbr(brushedMetalTex(63, '#1b2230', 0.4), { metalness: 0.85 }),
    }, 0x38c8ff, 0x60e0ff);
    this.kit = {
      id: 'volt', canFly: true, fly: 38, boost: 190, mach: 5, walk: 11, sprint: 34, jump: 15, punch: 0.85, charge: 2, armor: 0.9,
      allowed: new Set(['KeyX', 'KeyN', 'KeyB']),
      hud: [['1', 'OVERDRIVE'], ['2', 'STORM'], ['3', 'BOLT DASH'], ['N', 'CLAP'], ['B', 'LIFT'], ['X', 'STOP TIME']],
    };
  }
  _physique() { super._physique({ chest: 1.04, shoulders: 1.02, arms: 1.05, hands: 1.0, waist: 0.8, thigh: 1.02, calf: 1.0 }); }
}

export class Titan extends Robot {
  constructor() {
    super();
    this.name = 'Titan';
    this.blurb = 'bruiser · no flight · boulders, ground pound';
    this.eyeIntensity = 6;
    this.laserCore = new THREE.Color(5, 12, 4);
    this.laserGlow = new THREE.Color(0.6, 4, 0.3);
    retint(this, {
      silver: pbr(brushedMetalTex(71, '#a39d8e', 0.4), { metalness: 0.8, envMapIntensity: 1.3, clearcoat: 0.1 }, THREE.MeshPhysicalMaterial),
      steel: pbr(brushedMetalTex(72, '#c4632c', 0.45), { metalness: 0.75 }),
      graphite: pbr(brushedMetalTex(73, '#6e604c', 0.45), { metalness: 0.85 }),
      core: new THREE.MeshStandardMaterial({ color: 0x3a3128, roughness: 0.5, metalness: 0.6 }),
    }, 0x4cff3a, 0x7dff5a);
    this.root.scale.setScalar(1.32);
    this.kit = {
      id: 'titan', canFly: false, fly: 0, boost: 0, walk: 7, sprint: 16, jump: 24, punch: 1.7, charge: 0.8, armor: 0.5,
      allowed: new Set(['KeyX', 'KeyN', 'KeyM', 'KeyB', 'KeyP']),
      hud: [['1', 'BOULDER'], ['2', 'GROUND POUND'], ['3', 'RAGE'], ['N', 'CLAP'], ['M', 'METEOR'], ['B', 'LIFT'], ['P', 'GRAVITY'], ['X', 'STOP TIME']],
    };
  }
  _physique() { super._physique({ chest: 1.42, shoulders: 1.3, arms: 1.55, hands: 1.35, waist: 1.08, thigh: 1.38, calf: 1.32 }); }
}

export class Regent extends Robot {
  constructor() {
    super();
    this.name = 'Regent';
    this.blurb = 'sorcerer-monarch · hex bolts, ward, dominion';
    this.eyeIntensity = 8;
    this.laserCore = new THREE.Color(5, 12, 6);
    this.laserGlow = new THREE.Color(0.5, 4.5, 1.2);
    const cloth = new THREE.MeshStandardMaterial({ color: 0x082a12, roughness: 0.95, metalness: 0.0, side: THREE.DoubleSide });
    const RM = {
      silver: pbr(brushedMetalTex(81, '#c3c8cd', 0.3), { metalness: 0.95, envMapIntensity: 1.5, clearcoat: 0.25, clearcoatRoughness: 0.35 }, THREE.MeshPhysicalMaterial),
      steel: pbr(brushedMetalTex(82, '#7a8088', 0.36), { metalness: 0.92, envMapIntensity: 1.3 }),
      graphite: pbr(brushedMetalTex(83, '#25292d', 0.45), { metalness: 0.85 }),
      core: new THREE.MeshStandardMaterial({ color: 0x1a4a26, roughness: 0.85, metalness: 0.05 }),
    };
    retint(this, RM, 0x3dff7a, 0x8dffa8);
    const dark = RM.graphite;
    // ---- the iron mask: a riveted faceplate with narrow glowing slits and a grille mouth
    const mask = new THREE.Group(); mask.position.set(0, 0.075, 0.148); this.head.add(mask);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.25, 0.035), RM.silver); plate.castShadow = true; mask.add(plate);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.03, 0.05), RM.steel); brow.position.set(0, 0.045, 0.012); mask.add(brow);
    for (const sx of [-1, 1]) {
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.011, 0.01), this.eyeMat); slit.position.set(0.045 * sx, 0.025, 0.02); slit.rotation.z = -0.12 * sx; slit.userData.noOutline = true; mask.add(slit);
      for (const ry of [0.09, -0.09]) { const r = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), RM.steel); r.position.set(0.085 * sx, ry, 0.02); mask.add(r); }
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.17, 0.05), RM.steel); cheek.position.set(0.1 * sx, -0.02, -0.015); cheek.rotation.y = 0.35 * sx; mask.add(cheek);
    }
    for (let k = -2; k <= 2; k++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.06, 0.012), dark); bar.position.set(k * 0.022, -0.075, 0.02); mask.add(bar); }
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.025), RM.silver); nose.position.set(0, -0.01, 0.025); mask.add(nose);
    // ---- hood: open at the front, draped over the helmet
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.2, 28, 16, Math.PI * 0.78, Math.PI * 1.44, 0, Math.PI * 0.62), cloth);
    hood.position.set(0, 0.1, -0.02); hood.scale.set(0.98, 1.18, 1.08); hood.castShadow = true; this.head.add(hood);
    // ---- mantle over the shoulders, and a heavy cloak in hinged panels that streams out behind
    const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.42, 0.22, 24, 1, true, Math.PI * 0.62, Math.PI * 1.76), cloth);
    mantle.position.set(0, 0.47, -0.02); mantle.castShadow = true; this.chest.add(mantle);
    this.cloak = [];
    let parent = this.chest, y = 0.5;
    for (let i = 0; i < 4; i++) {
      const hinge = new THREE.Group(); hinge.position.set(0, y, i === 0 ? -0.24 : 0); parent.add(hinge);
      const w = 0.78 + i * 0.1, h = 0.34;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.018), cloth); panel.position.y = -h / 2; panel.castShadow = true; hinge.add(panel);
      // a scalloped hem on the last panel
      if (i === 3) for (let k = -3; k <= 3; k++) { const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 4), cloth); tip.rotation.x = Math.PI; tip.position.set(k * w / 7, -h - 0.05, 0); hinge.add(tip); }
      this.cloak.push(hinge); parent = hinge; y = -h;
    }
    // a belt with a green clasp
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 28), RM.steel); belt.rotation.x = Math.PI / 2; belt.scale.set(1, 0.8, 1); belt.position.y = -0.02; this.spine.add(belt);
    const clasp = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 16), this.glowMat); clasp.rotation.x = Math.PI / 2; clasp.position.set(0, -0.02, 0.165); this.spine.add(clasp);
    this.cloakSwing = 0;
    this.kit = {
      id: 'regent', canFly: true, fly: 24, boost: 115, mach: 3, walk: 7.5, sprint: 15, jump: 12, punch: 1.35, charge: 1, armor: 0.6,
      allowed: new Set(['KeyX', 'KeyN', 'KeyB', 'KeyM']),
      hud: [['1', 'HEX BOLTS'], ['2', 'WARD'], ['3', 'DOMINION'], ['L', 'PORTAL'], ['N', 'CLAP'], ['B', 'LIFT'], ['M', 'METEOR'], ['X', 'STOP TIME']],
    };
  }
  _physique() { super._physique({ chest: 1.16, shoulders: 1.14, arms: 1.1, hands: 1.08, waist: 0.95, thigh: 1.08, calf: 1.05 }); }
  animate(s) {
    super.animate(s);
    // the cloak streams back with speed, lifts when falling and ripples as it goes
    const sp = Math.max(0, s.fwdSpeed || 0), t = this.t || 0;
    const want = Math.min(1.25, 0.06 + sp * (s.flying ? 0.045 : 0.03) + Math.max(0, -(s.vSpeed || 0)) * 0.03 + Math.abs(s.sideSpeed || 0) * 0.01);
    this.cloakSwing += (want - this.cloakSwing) * Math.min(1, (s.dt || 0.016) * 5);
    this.cloak.forEach((h, i) => {
      h.rotation.x = (i === 0 ? this.cloakSwing * 0.9 : this.cloakSwing * 0.25) + Math.sin(t * (3 + sp * 0.15) - i * 0.9) * (0.04 + this.cloakSwing * 0.08);
      h.rotation.z = Math.sin(t * 1.7 - i) * 0.02 * (1 + (s.sideSpeed || 0) * 0.1);
    });
  }
}

// Hero-specific powers. g: { scene, fx, sfx, vox, dummy, cars, props, birds, smash, blastAll, strike, quake,
// player, chest, aim(), aimDir(from), hand(side), shake, hitstop, fire }
export class HeroPowers {
  constructor(g) {
    this.g = g;
    this.overdrive = 0; this.odK = 0;      // Volt: world slows while > 0
    this.storms = []; this.dashes = [];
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
    const arcs = new THREE.BufferGeometry();
    this.arcPos = new Float32Array(1200 * 3);
    arcs.setAttribute('position', new THREE.BufferAttribute(this.arcPos, 3));
    this.arcs = new THREE.LineSegments(arcs, new THREE.LineBasicMaterial({ color: new THREE.Color(2.5, 5, 9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.arcs.frustumCulled = false; this.arcs.visible = false; g.scene.add(this.arcs);
    this.arcT = 0; this.arcN = 0;
    this.rockGeo = new THREE.IcosahedronGeometry(1, 1);
    { const p = this.rockGeo.attributes.position; for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i); _v.multiplyScalar(0.8 + Math.abs(Math.sin(_v.x * 5.1 + _v.y * 3.7 + _v.z * 2.3)) * 0.35); p.setXYZ(i, _v.x, _v.y, _v.z); } this.rockGeo.computeVertexNormals(); }
    this.rockMat = new THREE.MeshStandardMaterial({ color: 0x77706a, roughness: 0.95, flatShading: true });
  }
  get worldScale() { return 1 - 0.72 * this.odK; }

  _arc(a, b, rough = 0.15) {
    const n = Math.max(4, Math.min(30, Math.round(a.distanceTo(b) / 1.2))), L = a.distanceTo(b);
    let prev = a.clone();
    for (let i = 1; i <= n && this.arcN < 1198; i++) {
      const p = a.clone().lerp(b, i / n);
      if (i < n) p.add(_v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(L * rough * Math.sin(Math.PI * i / n)));
      this.arcPos.set([prev.x, prev.y, prev.z, p.x, p.y, p.z], this.arcN * 3); this.arcN += 2; prev = p;
    }
  }

  // ---------------------------------------------------------------- Volt
  toggleOverdrive() {
    const g = this.g;
    this.overdrive = this.overdrive > 0 ? 0 : 1e9; // no limit: toggles
    g.sfx.zap(1.5); g.sfx.freeze(this.overdrive > 0); setTimeout(() => g.sfx.world && g.sfx.world.frequency.setTargetAtTime(this.overdrive > 0 ? 2600 : 20000, g.sfx.ctx.currentTime, 0.1), 60);
    g.shake(0.15);
    if (this.overdrive > 0) g.dummy.say(['Why is everything... so... slow...', 'He is a BLUR!'], true);
  }
  storm() {
    const g = this.g, c = g.aim().clone();
    this.storms.push({ c, n: 9, t: 0 });
    g.sfx.thunder(0.2, 0.6);
  }
  boltDash() {
    const g = this.g, p = g.player;
    const from = g.chest(), dir = g.aimDir(from);
    let len = 48;
    const to = from.clone().addScaledVector(dir, len);
    if (to.y < 0.5) { to.y = 0.5; }
    // tear through everything along the line
    const steps = Math.ceil(from.distanceTo(to) / 1.4);
    const dc = g.dummy.chest(new THREE.Vector3());
    let hitD = false;
    for (let i = 1; i <= steps; i++) {
      const q = _a.copy(from).lerp(to, i / steps);
      if (g.vox.solidAt(q.x, q.y, q.z) || g.vox.solidAt(q.x, q.y + 0.8, q.z)) g.smash(q.clone(), 1.9, { vel: dir.clone().multiplyScalar(30), inherit: 1, outward: 6, up: 2, max: 200 });
      if (!hitD && dc.distanceTo(q) < 3) { hitD = true; g.dummy.hit(dc, 2.5, dir.clone().multiplyScalar(55).add(_b.set(0, 12, 0)), 1); g.dummy.burn += 0.3; g.dummy.say(['WHAT WAS THAT', 'I did not even SEE it!'], true); }
      if (i % 3 === 0) g.blastAll(q.clone(), 4, 18, dir, 0.5);
    }
    for (const c of g.cars.cars) if (!c.burnt && distToSeg(c.p, from, to) < 2.5) g.fire.heatCar(c, 0.6);
    this.dashes.push({ from: from.clone(), to: to.clone(), t: 0.35 });
    g.fx.wave(from, 3, 0.25, new THREE.Color(2, 4, 8)); g.fx.wave(to, 5, 0.3, new THREE.Color(2, 4, 8));
    for (let i = 0; i < 40; i++) g.fx.sparks.emit(_a.copy(from).lerp(to, Math.random()), _v.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(18), new THREE.Color(2, 4.5, 8), 0.3 + Math.random() * 0.3, 0.6, 0.03);
    g.teleport(to.addScaledVector(UPV, -1.15));
    p.vel.copy(dir).multiplyScalar(30);
    g.sfx.zap(1.6); g.sfx.boom(0.7); g.shake(0.3); g.hitstop(0.05);
    g.birds.scare(to, 60);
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
  get wardOn() { return this.ward > 0; }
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

  get punchMul() { return this.rage > 0 ? 1.8 : 1; }
  get armorMul() { return this.rage > 0 ? 0.4 : 1; }

  update(dt, wdt, frozen, robot) {
    const g = this.g;
    this._updateRegent(dt, wdt, frozen);
    this.odK += ((this.overdrive > 0 ? 1 : 0) - this.odK) * Math.min(1, dt * 6);
    if (this.overdrive > 0 && g.player.vel.lengthSq() > 30 && Math.random() < 0.8) g.fx.sparks.emit(g.chest(), _v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(3), new THREE.Color(1.5, 3.5, 7), 0.35, 0, 0.04);
    if (robot.glowMat) robot.glowMat.emissiveIntensity = 2.6 * (this.rage > 0 ? 2.4 + Math.sin(performance.now() / 90) * 0.6 : 1) * (this.overdrive > 0 ? 1.8 : 1);
    this.arcN = 0;
    // storm bolts
    for (const S of this.storms) {
      if (frozen) continue;
      S.t -= wdt;
      if (S.t <= 0 && S.n > 0) { S.n--; S.t = 0.16 + Math.random() * 0.12; g.strike(S.c.clone().add(_v.set((Math.random() - 0.5) * 22, 0, (Math.random() - 0.5) * 22))); }
    }
    this.storms = this.storms.filter((S) => S.n > 0);
    for (const D of this.dashes) { D.t -= dt; this._arc(D.from, D.to, 0.06); this._arc(D.from, D.to, 0.1); }
    this.dashes = this.dashes.filter((D) => D.t > 0);
    if (this.overdrive > 0 && g.player.vel.lengthSq() > 200 && Math.random() < 0.3) { const c = g.chest(); this._arc(c, _a.copy(c).add(_v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(4)), 0.3); }
    this.arcs.visible = this.arcN > 0;
    this.arcs.geometry.setDrawRange(0, this.arcN); this.arcs.geometry.attributes.position.needsUpdate = true;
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
  clear() { this.overdrive = 0; this.rage = 0; this.pound = null; this.ward = 0; }
}

const UPV = new THREE.Vector3(0, 1, 0);
function distToSeg(p, a, b) {
  const ab = _b.subVectors(b, a), t = Math.max(0, Math.min(1, _v.subVectors(p, a).dot(ab) / ab.lengthSq()));
  return _v.copy(a).addScaledVector(ab, t).distanceTo(p);
}
