// Claude takes over: an autopilot that plays the current hero on its own. It drives the same inputs a
// person would (the shared key set, the mouse buttons, camera yaw/pitch and synthetic key presses for
// powers), so every hero, power and destruction rule behaves exactly as it does by hand.
//
// It runs a small behaviour loop and decides for itself what to do next:
//   scout  - cruise high over the town to somewhere new, looking around
//   siege  - hover at a building, cutting it with laser eyes and charged punches
//   orbit  - circle a building or enemy, strafing and lasering
//   ram    - climb to a tower's mid height and boost straight through it
//   dive   - climb high above a target and dive bomb it, punching on arrival
//   throw  - fly down to a parked car, lift it, carry it up and hurl it at a building
//   fight  - go after enemies; now and then it picks a fight itself by calling one in. In a fight it
//            avoids damage: none to the town (no rams, dives, thrown cars or area powers, and its lasers
//            fire only with a clear line to the enemy) and as little as it can to itself (it keeps its
//            distance, keeps dodging, raises its shield and backs off to heal when hurt)
//   patrol - after it beats every enemy: cruises over the town without wrecking anything, then calls in
//            the next fight after 10 to 20 seconds
// Powers from the hero's own kit are fired throughout.
import * as THREE from 'three';

const MOVE_KEYS = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'KeyC', 'ShiftLeft'];
// powers it never fires by itself: stop time, hold-to-aim telekinesis, decoys, portals
const SKIP = new Set(['X', 'B', 'U', 'L', '7', 'Space', 'C']);
const STATUS = {
  scout: 'scouting the town', siege: 'tearing into a building', orbit: 'circling and cutting', ram: 'ramming through a tower',
  dive: 'dive bombing', throw: 'throwing a car', fight: 'fighting', idle: 'catching its breath', patrol: 'patrolling',
};
const rnd = (a, b) => a + Math.random() * (b - a);

export class Autopilot {
  // ctx: { player, keys, mouse, vox, cars, kit(), enemyPos(out) -> Vector3|null, press(code, ms), primary(down),
  //        grab(), throwHeld(), spawnFoe(), onStatus(text), health() -> { hp 0..1, shieldOn, shieldE 0..1 },
  //        toggleShield(), drop(), clearShot(from, to) -> true when no building is in the way }
  constructor(ctx) {
    this.ctx = ctx;
    this.on = false;
    this.mode = 'idle'; this.modeT = 0; this.phase = 0; this.phaseT = 0;
    this.target = new THREE.Vector3(); this.hasTarget = false;
    this.way = new THREE.Vector3(); this.car = null;
    this.bld = 0; this.misses = 0; this.orbitDir = 1;
    this.checkT = 0; this.powerT = 3; this.punchT = 0; this.stuckT = 0; this.picked = 0;
    this.fightT = rnd(35, 60); this.ignoreFoeT = 0;
    this.lastPos = new THREE.Vector3();
    this.status = '';
  }

  start() { this.on = true; this.hasTarget = false; this.powerT = 2; this.fightT = rnd(35, 60); this.next('scout'); }
  stop() {
    if (!this.on) return;
    this.on = false;
    const { keys, mouse, player } = this.ctx;
    for (const k of MOVE_KEYS) keys.delete(k);
    if (mouse.l) this.ctx.primary(false);
    mouse.l = mouse.r = false; player.laser = false;
  }
  setStatus(s) { if (s !== this.status) { this.status = s; this.ctx.onStatus?.(s); } }

  // ------------------------------------------------------------ choosing
  next(force) {
    const K = this.ctx.kit(), P = this.ctx.player;
    let m = force;
    if (!m) {
      // weighted by what makes sense right now; never the same thing twice in a row
      const w = { scout: 1.2, siege: 2, orbit: 1.6, ram: K.canFly ? 1.6 : 0, dive: K.canFly ? 1.3 : 0, throw: P.holding ? 0 : 1.2 };
      w[this.mode] = 0;
      let sum = 0; for (const k in w) sum += w[k];
      let r = Math.random() * sum; m = 'siege';
      for (const k in w) { r -= w[k]; if (r <= 0) { m = k; break; } }
    }
    this.mode = m; this.phase = 0; this.phaseT = 0; this.car = null;
    this.modeT = { scout: rnd(6, 10), siege: rnd(7, 12), orbit: rnd(6, 9), ram: 8, dive: 9, throw: 16, fight: 90, idle: 1, patrol: 1e9 }[m];
    this.orbitDir = Math.random() < 0.5 ? 1 : -1;
    if (m === 'scout' || m === 'patrol') this.pickWaypoint(m === 'patrol');
    else if (m === 'ram') this.pickBuilding(60, 220);
    else if (m === 'throw') { this.car = this.nearestCar(140); if (!this.car) return this.next('siege'); }
    else if (m !== 'fight') this.pickBuilding(0, 140);
    this.setStatus(STATUS[m]);
  }

  // a random solid block in building b, or null when it has been levelled
  blockIn(b, out, lowFrac = 0.8) {
    const { vox } = this.ctx; const B = vox.buildings[b];
    if (!B || B.x1 < 0) return null;
    for (let i = 0; i < 60; i++) {
      const x = B.x0 + Math.floor(Math.random() * (B.x1 - B.x0 + 1));
      const z = B.z0 + Math.floor(Math.random() * (B.z1 - B.z0 + 1));
      const y = B.y0 + Math.floor(Math.random() * Math.max(1, (B.y1 - B.y0 + 1) * lowFrac));
      if (vox.solid(x, y, z)) return vox.center(x, y, z, out);
    }
    return null;
  }

  pickBuilding(minD, maxD) {
    const { vox, player } = this.ctx; const c = new THREE.Vector3(); const pool = [];
    for (let b = 1; b < vox.buildings.length; b++) {
      const B = vox.buildings[b]; if (!B || B.x1 < 0 || b === this.bld) continue;
      vox.center((B.x0 + B.x1) >> 1, 0, (B.z0 + B.z1) >> 1, c);
      const d = Math.hypot(c.x - player.pos.x, c.z - player.pos.z);
      pool.push([d < minD ? minD - d + maxD : d > maxD ? d : 0, d, b, B.y1 - B.y0]);
    }
    // in range first, then the nearest; taller ones a little more often
    pool.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const n = Math.max(1, Math.min(pool.length, 10, pool.filter((p) => p[0] === 0).length || 6));
    for (let tries = 0; tries < 12 && pool.length; tries++) {
      const pick = pool[Math.floor(Math.random() * n)];
      if (this.mode === 'ram' && pick[3] < 12 && tries < 8) continue;
      if (this.blockIn(pick[2], this.target, this.mode === 'ram' ? 0.6 : 0.8)) { this.bld = pick[2]; this.hasTarget = true; this.misses = 0; return true; }
    }
    this.hasTarget = false; return false;
  }

  pickWaypoint(high) {
    const { vox, player } = this.ctx;
    // somewhere new inside the town's footprint, at least 80 m away
    for (let i = 0; i < 20; i++) {
      const x = vox.ox + rnd(0.05, 0.7) * vox.nx * 0.5, z = vox.oz + rnd(0.05, 0.95) * vox.nz * 0.5; // 0.5 m voxels
      this.way.set(x, high ? rnd(72, 90) : rnd(28, 55), z); // patrols fly above the rooftops
      if (Math.hypot(x - player.pos.x, z - player.pos.z) > 80) break;
    }
  }

  nearestCar(range) {
    const { cars, player } = this.ctx; let best = null, bd = range;
    for (const c of cars.cars) { if (c.held || c.dead) continue; const d = c.p.distanceTo(player.pos); if (d < bd) { bd = d; best = c; } }
    return best;
  }

  // ------------------------------------------------------------ driving
  // turn the camera toward p (like a person moving the mouse); returns the angle still to turn
  look(p, rate = 5, dt = 0.016) {
    const P = this.ctx.player;
    const d = new THREE.Vector3(p.x - P.pos.x, p.y - P.pos.y - 1.6, p.z - P.pos.z);
    const wantYaw = Math.atan2(d.x, d.z), wantPitch = Math.max(-1.45, Math.min(1.45, Math.atan2(d.y, Math.hypot(d.x, d.z))));
    let dy = wantYaw - P.camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const k = Math.min(1, dt * rate);
    P.camYaw += dy * k; P.camPitch += (wantPitch - P.camPitch) * k;
    return Math.abs(dy) + Math.abs(wantPitch - P.camPitch);
  }
  hold(y, band = 1.5) {
    const { keys, player } = this.ctx;
    if (!player.flying) return;
    if (player.pos.y < y - band) keys.add('Space'); else if (player.pos.y > y + band) keys.add('KeyC');
  }
  fly() { const K = this.ctx.kit(), P = this.ctx.player; if (K.canFly && !P.flying) this.ctx.press('KeyF', 60); }
  punch(dt, close) {
    const { mouse } = this.ctx;
    this.punchT -= dt;
    if (close) {
      if (!mouse.l && this.punchT <= 0) { mouse.l = true; this.ctx.primary(true); this.punchT = rnd(0.4, 1.2); }
      else if (mouse.l && this.punchT <= 0) { mouse.l = false; this.ctx.primary(false); this.punchT = 0.25; }
    } else if (mouse.l) { mouse.l = false; this.ctx.primary(false); }
  }
  dist(p) { return this.ctx.player.pos.distanceTo(p); }

  update(dt) {
    if (!this.on) return;
    const { player: P, keys, mouse, kit } = this.ctx;
    const K = kit();
    for (const k of MOVE_KEYS) keys.delete(k);
    mouse.r = false;
    this.modeT -= dt; this.phaseT += dt; this.checkT -= dt;

    // enemies take priority; when the town has been quiet a while it picks a fight of its own.
    // A fight that drags on 90 s (some foes can't be beaten) is broken off for a patrol.
    this.ignoreFoeT -= dt;
    const foe = this.ctx.enemyPos(new THREE.Vector3());
    if (foe && this.ignoreFoeT <= 0 && this.mode !== 'fight') {
      if (this.mode === 'throw' && P.holding) this.ctx.drop(); // set the car down rather than hurl it at a building
      this.next('fight');
    }
    if (this.mode === 'fight' && this.modeT <= 0) { this.ignoreFoeT = rnd(15, 25); this.next('patrol'); this.fightT = rnd(10, 20); }
    if (!foe) {
      this.fightT -= dt;
      if (this.fightT <= 0) { this.fightT = rnd(50, 90); this.ctx.spawnFoe(); }
      // every enemy beaten: patrol, and call in the next fight soon
      if (this.mode === 'fight') { this.next('patrol'); this.fightT = rnd(10, 20); }
    }
    if (this.mode !== 'fight' && this.ctx.health().shieldOn && (this.shieldT = (this.shieldT || 0) - dt) <= 0) { this.ctx.toggleShield(); this.shieldT = 0.6; }
    if (this.modeT <= 0 && this.mode !== 'throw') this.next();
    else if (this.mode === 'throw' && this.modeT <= 0) { if (P.holding) this.ctx.throwHeld(); this.next(); }

    // the block it was going for is gone: another one in the same building, or move on
    if (this.hasTarget && this.checkT <= 0 && ['siege', 'orbit', 'dive'].includes(this.mode)) {
      this.checkT = 0.5;
      if (!this.ctx.vox.solidAt(this.target.x, this.target.y, this.target.z)) {
        if (!this.blockIn(this.bld, this.target) || ++this.misses > 14) { if (!this.pickBuilding(0, 140)) this.next('scout'); }
      }
    }

    this.fly();
    const M = this.mode;
    if (M === 'scout' || M === 'patrol') this.doScout(dt);
    else if (M === 'siege') this.doSiege(dt);
    else if (M === 'orbit') this.doOrbit(dt, this.target);
    else if (M === 'ram') this.doRam(dt);
    else if (M === 'dive') this.doDive(dt);
    else if (M === 'throw') this.doThrow(dt);
    else if (M === 'fight' && foe) this.doFight(dt, foe);

    // unstick: on foot and not getting anywhere, jump
    if (P.pos.distanceTo(this.lastPos) < dt * 1.5 && keys.has('KeyW')) this.stuckT += dt; else this.stuckT = 0;
    if (this.stuckT > 0.8) { this.ctx.press('Space', 80); keys.add('KeyA'); this.stuckT = 0; }
    this.lastPos.copy(P.pos);

    // an acrobat keeps moving: jumps into flips and wall runs, dodges when something is close
    if (K.acro && (this.acroT = (this.acroT ?? 1) - dt) <= 0) {
      const near = foe && this.dist(foe) < 12;
      this.ctx.press(near && Math.random() < 0.5 ? 'KeyC' : 'Space', 90); this.acroT = P.grounded ? 0.38 : rnd(0.8, 2.4);
    }

    // powers from the hero's own kit, every few seconds, when something is in front of it
    this.powerT -= dt;
    if (this.powerT <= 0 && this.hasTarget && !['scout', 'patrol', 'throw', 'fight'].includes(M) && this.dist(this.target) < 90) {
      const kitKeys = (K.hud || []).map(([k]) => k).filter((k) => !SKIP.has(k) && (!K.allowed || /^[0-9]$/.test(k) || K.allowed.has('Key' + k)));
      if (kitKeys.length) { const k = kitKeys[Math.floor(Math.random() * kitKeys.length)]; this.ctx.press(/^[0-9]$/.test(k) ? 'Digit' + k : 'Key' + k, 250); }
      this.powerT = rnd(2.5, 6);
    }
  }

  // Fight without wrecking the town or taking hits: hold a standoff range, keep strafing and switching
  // direction, laser only with a clear line, shield up when pressed or hurt, back off to heal when low.
  doFight(dt, foe) {
    const { keys, mouse, player: P } = this.ctx;
    const H = this.ctx.health();
    this.target.copy(foe); this.hasTarget = true;
    const d = this.dist(foe);
    if (H.hp < 0.3) this.healing = true; else if (H.hp > 0.6) this.healing = false;
    const wantShield = H.shieldE > 0.15 && (H.hp < 0.6 || d < 10 || this.healing);
    if (wantShield !== H.shieldOn && (this.shieldT = (this.shieldT || 0) - dt) <= 0) { this.ctx.toggleShield(); this.shieldT = 0.6; }
    if (mouse.l && d > 6) { mouse.l = false; this.ctx.primary(false); }
    // dodge: strafe, and switch direction every second or two so it is hard to hit
    if ((this.dodgeT = (this.dodgeT || 0) - dt) <= 0) { this.orbitDir = -this.orbitDir; this.dodgeT = rnd(0.9, 2.2); }
    keys.add(this.orbitDir > 0 ? 'KeyD' : 'KeyA');
    if (this.healing) {
      // back off: away from it and up, still facing it, no attacks
      this.setStatus('backing off to heal');
      this.look(foe, 5, dt);
      keys.add('KeyS');
      this.hold(Math.max(foe.y + 25, 40), 3);
      this.punch(dt, false);
      return;
    }
    const turn = this.look(foe, 6, dt), facing = turn < 0.35;
    if (d > 28) keys.add('KeyW'); else if (d < 16) keys.add('KeyS');
    const eye = new THREE.Vector3(P.pos.x, P.pos.y + 1.6, P.pos.z);
    const clear = this.ctx.clearShot(eye, foe);
    if (clear) { this.setStatus('fighting'); this.hold(foe.y + 3 + Math.sin(this.phaseT * 1.1) * 2.5); }
    else { this.setStatus('finding a clear shot'); this.hold(foe.y + 14, 2); } // rise until no building is in the way
    mouse.r = facing && clear && d < 60;
    this.punch(dt, facing && d < 5); // only if it has closed right in
  }

  doScout(dt) {
    const { keys, player: P } = this.ctx;
    // look where it's going, with the odd glance around
    const glance = Math.sin(this.phaseT * 0.9) * 0.5;
    const ahead = new THREE.Vector3().copy(this.way);
    ahead.x += Math.cos(P.camYaw) * glance * 30; ahead.z -= Math.sin(P.camYaw) * glance * 30;
    this.look(ahead, 2.5, dt);
    keys.add('KeyW');
    if (this.mode === 'scout' && this.dist(this.way) > 140 && (P.burn || 0) < 1.5) keys.add('ShiftLeft'); // short bursts: the afterburner overshoots; never on patrol (it would smash through walls)
    this.hold(this.way.y, 4);
    this.punch(dt, false);
    if (Math.hypot(this.way.x - P.pos.x, this.way.z - P.pos.z) < 15) { if (this.mode === 'patrol') this.pickWaypoint(true); else this.next(); }
  }

  doSiege(dt) {
    if (!this.hasTarget) return this.next('scout');
    const { keys, mouse } = this.ctx;
    const turn = this.look(this.target, 5, dt), d = this.dist(this.target), facing = turn < 0.4;
    if (d > 14) keys.add('KeyW'); else if (d < 6) keys.add('KeyS');
    if (d > 45 && facing) keys.add('ShiftLeft');
    this.hold(this.target.y + (d > 30 ? 6 : 1.5));
    if (Math.sin(this.phaseT * 1.3) > 0.6) keys.add(this.orbitDir > 0 ? 'KeyD' : 'KeyA'); // bob and weave
    mouse.r = facing && d < 60;
    this.punch(dt, facing && d < 12);
  }

  doOrbit(dt, c) {
    if (!this.hasTarget) return this.next('scout');
    const { keys, mouse } = this.ctx;
    const turn = this.look(c, 6, dt), d = this.dist(c);
    keys.add(this.orbitDir > 0 ? 'KeyD' : 'KeyA');
    if (d > 24) keys.add('KeyW'); else if (d < 14) keys.add('KeyS');
    this.hold(c.y + 3 + Math.sin(this.phaseT * 0.8) * 4);
    mouse.r = turn < 0.5 && d < 60;
    this.punch(dt, false);
  }

  doRam(dt) {
    if (!this.hasTarget) return this.next('scout');
    const { keys, player: P } = this.ctx;
    const d = this.dist(this.target);
    if (this.phase === 0) {
      // line up: level with the target, facing it, 35+ m back
      const turn = this.look(this.target, 4, dt);
      this.hold(this.target.y, 2);
      if (d < 35) keys.add('KeyS'); else if (d > 70) keys.add('KeyW');
      if ((turn < 0.12 && Math.abs(P.pos.y - this.target.y) < 4 && d >= 30) || this.phaseT > 4) { this.phase = 1; this.phaseT = 0; }
    } else if (this.phase === 1) {
      // full afterburner straight through it, and a little beyond
      this.look(this.target, 1.5, dt);
      keys.add('KeyW'); keys.add('ShiftLeft');
      if (d < 4 || this.phaseT > 1.8) { this.phase = 2; this.phaseT = 0; }
    } else {
      keys.add('KeyW'); keys.add('ShiftLeft');
      if (this.phaseT > 0.5) this.next(Math.random() < 0.5 ? 'ram' : null);
    }
  }

  doDive(dt) {
    if (!this.hasTarget) return this.next('scout');
    const { keys, player: P } = this.ctx;
    const top = new THREE.Vector3(this.target.x, Math.max(this.target.y + 35, 45), this.target.z);
    if (this.phase === 0) {
      // climb to a point high above the target
      this.look(top, 3, dt);
      keys.add('KeyW'); keys.add('Space');
      if (Math.hypot(P.pos.x - top.x, P.pos.z - top.z) < 8 && P.pos.y > top.y - 5) { this.phase = 1; this.phaseT = 0; }
      if (this.phaseT > 6) { this.phase = 1; this.phaseT = 0; }
    } else if (this.phase === 1) {
      // straight down, charging a punch on the way
      const turn = this.look(this.target, 6, dt);
      if (turn < 0.3) { keys.add('KeyW'); keys.add('ShiftLeft'); }
      const { mouse } = this.ctx;
      if (!mouse.l) { mouse.l = true; this.ctx.primary(true); }
      if (this.dist(this.target) < 6 || this.phaseT > 3.5) { mouse.l = false; this.ctx.primary(false); this.phase = 2; this.phaseT = 0; }
    } else {
      this.doSiege(dt);
      if (this.phaseT > 3) this.next();
    }
  }

  doThrow(dt) {
    const { keys, player: P } = this.ctx;
    if (this.phase === 2) { this.look(this.target, 4, dt); if (this.phaseT > 0.8) this.next('siege'); return; }
    if (this.phase === 0) {
      // fly down to the car
      const c = this.car;
      if (!c || c.held || c.dead) return this.next();
      const at = new THREE.Vector3(c.p.x, c.p.y + 1, c.p.z);
      this.look(at, 4, dt);
      const d = this.dist(at);
      if (d > 4) keys.add('KeyW');
      if (d > 50) keys.add('ShiftLeft');
      this.hold(d > 25 ? 12 : c.p.y + 0.5, 1.5);
      if (d < 4.5) { this.ctx.grab(); if (P.holding) { this.phase = 1; this.phaseT = 0; this.pickBuilding(25, 120); } }
      if (this.phaseT > 12) this.next();
    } else {
      // carry it up, face a building, hurl it
      if (!P.holding) return this.next();
      if (!this.hasTarget) { this.ctx.throwHeld(); return this.next(); }
      const turn = this.look(this.target, 4, dt);
      this.hold(this.target.y + 6, 2);
      if (this.dist(this.target) > 45) keys.add('KeyW');
      if ((turn < 0.1 && this.phaseT > 1.2) || this.phaseT > 5) { this.ctx.throwHeld(); this.phase = 2; this.phaseT = 0; }
    }
  }
}
