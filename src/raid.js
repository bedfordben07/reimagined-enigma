// THE RAID: a 37 m giant, BEHEMOTH (an original design: bone-white armour plates over a black frame with
// molten seams), marches in from the hills north of town. The civil-defence siren wails, the news crews
// scramble, and it walks straight through whatever's in its way.
// Three phases, each with its own glowing weak point (hits there do far more damage):
//   1 THE MARCH  · the two knee cores. It stomps, hurls chunks of building, sweeps its eye beam, and drops
//                  Fighting Dummies off its back.
//   2 THE HIVE   · brought to its knees, its chest opens: a core that releases swarms of climbing bots.
//   3 FURY       · back on its feet and faster; the core is in its head.
// Bring it down and it topples full length across the town.
import * as THREE from 'three';
import { Colossus } from './boss.js?v=1796670121';
import { Robot } from './robot.js?v=1796670121';
import { retint } from './heroes.js?v=1796670121';
import { brushedMetalTex, paintedArmorTex, pbr } from './textures.js?v=1796670121';

const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
export const PHASES = [
  { name: 'THE MARCH', at: 1, core: 'knees', sub: 'shoot for the glowing knees' },
  { name: 'THE HIVE', at: 0.66, core: 'chest', sub: 'it\'s down · hit the open chest core' },
  { name: 'FURY', at: 0.33, core: 'head', sub: 'the core is in its head' },
];

export class Behemoth extends Colossus {
  constructor(g) {
    super(g);
    this.S = 19; this.name = 'BEHEMOTH'; this.baseHp = 36000; this.walkSpeed = 7; this.reach = 30; this.dropH = 0; this.score = 150000;
    this.isRaid = true;
  }

  _build() {
    const r = new Robot();
    retint(r, {
      silver: pbr(paintedArmorTex(91, '#d4ccb8', 0.5), { metalness: 0.15 }),
      steel: pbr(brushedMetalTex(92, '#3a3430', 0.45), { metalness: 0.8 }),
      graphite: pbr(brushedMetalTex(93, '#121212', 0.5), { metalness: 0.7 }),
    }, 0xff6a14, 0xff8a20);
    r.eyeIntensity = 16;
    r.root.scale.setScalar(this.S);
    r.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.robot = r;
    // weak-point cores: glowing spheres on the knees, the chest and the forehead
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const mk = (parent, x, y, z, s) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.6, 0.3) }));
      m.position.set(x, y, z); m.scale.setScalar(s); m.userData.noOutline = true; parent.add(m);
      const halo = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.8, 0.1), transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.scale.setScalar(1.8); halo.userData.noOutline = true; m.add(halo);
      return { m, halo, hp: 0 };
    };
    const legs = Object.values(r.legs);
    this.cores = {
      knees: legs.map((L) => mk(L.kn, 0, 0.02, 0.085, 0.05)),
      chest: [mk(r.chest, 0, 0.12, 0.17, 0.075)],
      head: [mk(r.head, 0, 0.1, 0.12, 0.045)],
    };
  }

  spawn(near, level = 0, at = null) {
    super.spawn(near, level, at);
    this.state = 'walk'; this.pos.y = 0; this.vy = 0;
    this.phase = 0; this.kneel = 0; this.kneelT = 0; this.summonT = 10; this.critT = 0; this.roarT = 0; this.bigCrash = false; this.stagger = 0;
    for (const k in this.cores) for (const c of this.cores[k]) c.hp = k === 'knees' ? 2600 : 0;
    this.g.sfx.roar?.(1);
  }

  get phaseInfo() { return PHASES[this.phase]; }
  _coreList() { return this.cores[PHASES[this.phase].core]; }
  _axis(a, b) { a.copy(this.pos); b.copy(this.pos).y += (1.95 - 0.42 * this.kneel) * this.S; }

  // where its current weak points are (for homing shots and the HUD)
  weakPoints() { return this.active && !this.dead ? this._coreList().filter((c) => c.m.visible).map((c) => c.m.getWorldPosition(new THREE.Vector3())) : []; }

  damage(n, at = null) {
    if (!this.active || this.dead) return;
    // weak point? (hits near the active core count for much more, the armour shrugs off most of the rest)
    let mul = 0.3, crit = null;
    if (at) for (const c of this._coreList()) { if (!c.m.visible) continue; const p = c.m.getWorldPosition(_v); if (p.distanceTo(at) < Math.max(4.5, c.m.scale.x * this.S * 2.2)) { mul = 2.6; crit = c; break; } }
    if (crit) {
      if (this.critT <= 0) { this.critT = 0.5; this.g.onCrit?.(at); }
      if (this.phase === 0) { crit.hp -= n * mul; if (crit.hp <= 0 && crit.m.visible) { crit.m.visible = false; this.stagger = 2.2; this.g.fx.wave(at.clone(), 14, 0.5, new THREE.Color(5, 2, 0.4)); this.g.sfx.boom(2); this.g.banner?.('KNEE CORE BROKEN', 'it staggers', 1.4); } }
      for (let i = 0; i < 14; i++) this.g.fx.sparks.emit(at, _a.set(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5).multiplyScalar(30), new THREE.Color(6, 2.5, 0.5), 0.5, 1, 0.03);
    }
    super.damage(n * mul, at);
    if (this.dead) return;
    const k = this.hp / this.max;
    if (this.phase === 0 && k <= PHASES[1].at) this._toPhase(1);
    else if (this.phase === 1 && k <= PHASES[2].at) this._toPhase(2);
  }

  _toPhase(p) {
    const g = this.g;
    this.phase = p; this.atk = null; this.anim.laser = false; this.beam.visible = false;
    g.onPhase?.(this, p);
    if (p === 1) { this.kneelT = 16; g.shake(1); g.sfx.boom(2); g.sfx.roar?.(1.2); const fw = _a.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); const at = this.pos.clone().addScaledVector(fw, 0.5 * this.S).setY(0.5); g.smash(at, 6, { outward: 14, up: 10, max: 3000 }); g.blastAll(at, 40, 40, null, 1.2); g.fx.wave(at, 40, 0.7, new THREE.Color(3, 1.2, 0.4)); }
    if (p === 2) { this.kneelT = 0; this.walkSpeed = 10; g.sfx.roar?.(1.5); g.shake(0.8); this.robot.glowMat.emissive.set(0xff2010); this.robot.eyeColor.set(0xff2010); }
  }

  _choose(d, pl) {
    const air = pl.pos.y - this.pos.y > 25;
    let w;
    if (d > 110 && this.kneel < 0.5) { this.cool = 6; if (Math.random() < 0.6) return; w = { throw: 1, beam: 0.5 }; } // far off: mostly it just keeps marching
    else if (this.kneel > 0.5) w = { beam: 2.5, throw: 2 };
    else if (air) w = { beam: 3, throw: 2.5, clap: d < 50 ? 1.2 : 0.2 };
    else w = { stomp: d < 48 ? 3 : 0.4, throw: d > 25 ? 2.2 : 0.8, beam: d > 30 ? 1.8 : 0.6, clap: d < 55 ? 1.6 : 0.3, march: d < 70 ? 1.2 : 0.8 };
    let sum = 0; for (const k in w) sum += w[k];
    let r = Math.random() * sum, k = 'stomp'; for (const kk in w) { r -= w[kk]; if (r <= 0) { k = kk; break; } }
    if (k === this.lastAtk && Math.random() < 0.6) return this._choose(d, pl);
    this.lastAtk = k;
    this.atk = { k, t: 0, fired: false, n: 0 };
    this.cool = this.phase === 2 ? 1.1 : 2.2;
  }

  _update(dt) {
    const g = this.g;
    this.critT -= dt;
    if (!this.dead) {
      // kneeling (phase 2): it can't walk, it just turns, beams and throws
      const wantK = this.kneelT > 0 ? 1 : 0;
      this.kneelT = Math.max(0, this.kneelT - dt);
      this.kneel += (wantK - this.kneel) * Math.min(1, dt * 1.4);
      const ws = this.walkSpeed;
      if (this.kneel > 0.2 || this.stagger > 0) this.walkSpeed = 0;
      this.stagger = Math.max(0, this.stagger - dt);
      // minions: dummies dropped off its back, then swarms from the open chest
      this.summonT -= dt;
      if (this.summonT <= 0) {
        this.summonT = this.phase === 1 ? 14 : 24;
        const at = this.pos.clone().add(_a.set(Math.sin(this.yaw) * 14, 0, Math.cos(this.yaw) * 14));
        g.summon?.(this.phase === 1 ? 'swarm' : 'dummy', at);
        g.banner?.(this.phase === 1 ? 'THE HIVE OPENS' : 'REINFORCEMENTS', this.phase === 1 ? 'a swarm pours out of its chest' : 'it drops Fighting Dummies off its back', 1.6);
      }
      // the roar
      this.roarT -= dt; if (this.roarT <= 0) { this.roarT = 14 + Math.random() * 10; g.sfx.roar?.(0.7); }
      super._update(dt);
      this.walkSpeed = ws;
    } else {
      super._update(dt);
      // the takedown: it comes down full length across the streets
      if (this.t > 2.0 && !this.bigCrash) {
        this.bigCrash = true;
        const fw = _a.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).clone();
        for (let k = 1; k <= 9; k++) { const p = this.pos.clone().addScaledVector(fw, k * 4.2).setY(1.5); g.smash(p, 6.5, { outward: 18, up: 10, max: 3500 }); g.blastAll(p, 28, 45, null, 1.2); if (k % 2) g.fire.explode?.(p.clone().setY(3)); }
        g.fx.wave(this.pos.clone().addScaledVector(fw, 20).setY(2), 80, 1, new THREE.Color(4, 1.6, 0.5)); g.fx.ring(this.pos.clone().addScaledVector(fw, 20), 90);
        g.sfx.boom(2); g.sfx.thunder?.(0, 1.4); g.shake(1); g.onTakedown?.(this);
      }
    }
    // the robot root follows the kneel: sink and lean forward
    const R = this.robot;
    if (this.kneel > 0.01 && this.state !== 'fall') { R.root.position.y -= this.kneel * 0.36 * this.S; R.root.rotateX(this.kneel * 0.22); R.root.updateMatrixWorld(true); }
    // cores glow: the live ones pulse, the rest are dark
    const pulse = 0.7 + 0.3 * Math.sin(performance.now() / 160);
    for (const key in this.cores) for (const c of this.cores[key]) {
      const live = !this.dead && PHASES[this.phase].core === key;
      c.m.material.color.setRGB(live ? 6 * pulse : 0.15, live ? 1.8 * pulse : 0.05, live ? 0.3 : 0.02);
      c.halo.visible = live;
      if (key === 'chest') c.m.scale.setScalar(0.075 * (live ? 1.3 : 0.6));
    }
  }
}

// The raid: a warning, the giant's arrival, minions, the fight, and the end.
export class Raid {
  constructor(g) {
    this.g = g; // { boss (Behemoth), player, startBoss(at), banner, news, sfx, shake, score }
    this.state = 'idle'; this.t = 0;
  }
  get on() { return this.state !== 'idle'; }
  start() {
    if (this.on) return;
    const g = this.g;
    this.state = 'warning'; this.t = 0;
    g.banner('RAID WARNING', 'something huge is coming from the north', 3.5);
    g.news('BREAKING: Giant machine sighted in the hills north of town · residents told to leave now', 'raid');
  }
  stop() { this.state = 'idle'; this.t = 0; }
  update(dt) {
    const g = this.g;
    if (!this.on) { this.sirenK = 0; return; }
    this.t += dt;
    this.sirenK = this.state === 'won' ? Math.max(0, 1 - this.t / 4) : 1;
    if (this.state === 'warning') {
      // footfalls getting closer
      this.stepT = (this.stepT || 0) - dt;
      if (this.stepT <= 0) { this.stepT = 1.1; g.sfx.boom(0.3 + this.t * 0.08); g.shake(0.05 + this.t * 0.02); }
      if (this.t > 6) {
        this.state = 'fight'; this.t = 0;
        const p = g.player.pos;
        this.boss = g.startBoss(new THREE.Vector3(THREE.MathUtils.clamp(p.x, -120, 300) * 0.5, 0, -330));
        g.banner('BEHEMOTH', PHASES[0].sub, 3);
      }
    } else if (this.state === 'fight') {
      const b = this.boss;
      if (!b || !b.active) { this.state = 'idle'; return; } // cleared
      if (b.dead) { this.state = 'won'; this.t = 0; }
    } else if (this.state === 'won') {
      if (this.t > 2.5 && !this.said) { this.said = true; g.banner('RAID OVER', 'the giant is down', 3); g.news('Giant machine brought down in the town centre · the clean-up begins', 'raid'); }
      if (this.t > 6) { this.state = 'idle'; this.said = false; }
    }
  }
}
