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
// It may also change hero when another suits the moment better (a flyer against things in the air, a
// hero with a town-safe weapon for fights, one that repairs buildings for the lull after a win), and it
// keeps two last resorts for when a fight truly needs them: Nova when its ultimate is charged and a boss
// fight is going nowhere or it is badly hurt and swarmed, and Cataclysm (14 s of invulnerability, and the
// end of everything nearby) only to avoid being taken down. It stops time to get clear of a crowd, to
// heal, or to pin an enemy too fast to hit.
// Portals and dimensions are tools too: Regent's Sanctum portal drags small enemies in and banishes them
// (no harm to the town at all), and Zenith's rift can lead a dangerous fight into the Umbral Reach, then
// slip home and shut it, leaving the enemies stranded on the far side.
// A hero can describe its own powers for this brain with kit.ai = { ranged, shield, repair, keep }: key
// codes for a town-safe ranged weapon, a guard, a building repair, and its preferred fighting distance.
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
  // ctx: { player, keys, mouse, vox, cars, kit(), enemies() -> [{ id, p, hp 0..1, threat, radius, name, small }], enemyPos(out) -> Vector3|null, dronesReady(), press(code, ms), primary(down),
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
    this.lead = new THREE.Vector3(); this.clock = 0; this.thinkT = 0; this.jinkT = 0; this.droneT = 0; this.stance = 'kite'; this.aiT = 0; this.repairT = 0; this.heroT = 0; this.fightClock = 0; this.lastResortT = 0; this.frozenFor = 0; this.freezeCool = 0; this.plan = null; this.banishCool = 0; this.riftCool = 0;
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
    if (m === 'fight') { this.plan = null; this.T = null; this.goal = null; this.focusId = null; this.thinkT = 0; this.fightClock = 0; this.bossHp0 = null; }
    if (m === 'fight' || m === 'patrol') this.heroT = Math.min(this.heroT, 0.5); // a good moment to reconsider the hero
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
    if ((this.upgT = (this.upgT ?? 1.5) - dt) <= 0) { this.ctx.upgradeChoice?.(); this.upgT = 1.5; }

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
      if (this.mode === 'fight' && !this.plan) { this.next('patrol'); this.fightT = rnd(10, 20); if (this.ctx.frozen()) this.ctx.freeze(false); }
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
    else if (M === 'fight' && (foe || this.plan)) this.doFight(dt);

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

  // ------------------------------------------------------------ the tactical brain
  // A fight is not one objective at a time. Every few tenths of a second it weighs everything at once:
  //  - every enemy: how dangerous it is, how close, how hurt (finish the weak ones), whether it can be shot
  //    without hitting a building, and how it is moving (shots are led)
  //  - itself: health, shield energy, whether it is being swarmed
  //  - the ground: a scored set of firing positions around the target, rated for range, a clear line of
  //    fire, distance from every other enemy, a clean flight path (no flying through walls) and the cost
  //    of getting there
  // and from those picks a stance (press, kite, thin the pack, break out, recover), a target, a position,
  // and which of its safe tools to use (laser, punches up close, shield, drones). The badge shows the plan.
  think(units) {
    const { player: P, vox } = this.ctx;
    const H = this.ctx.health(), me = P.pos;
    const eye = new THREE.Vector3(me.x, me.y + 1.6, me.z);
    // threat and priority for every unit
    let pressure = 0, smalls = 0;
    for (const u of units) {
      u.d = u.p.distanceTo(me);
      u.clear = this.ctx.clearShot(eye, u.p);
      u.danger = u.threat * (1 + 30 / (u.d + 5));
      if (u.d < 15) pressure += u.threat;
      if (u.small) smalls++;
      u.score = u.danger + (1 - u.hp) * 2.2 + (u.clear ? 1 : 0) - u.d / 70 + (u.id === this.focusId ? 1.2 : 0); // finish the weak, stick with a target
    }
    units.sort((a, b) => b.score - a.score);
    const T = units[0];
    this.focusId = T.id; this.focusName = T.name;
    // lead the target: its velocity since the last think
    const now = this.clock;
    if (this.lastT && this.lastT.id === T.id && now > this.lastT.t) this.lead.subVectors(T.p, this.lastT.p).divideScalar(now - this.lastT.t).clampLength(0, 60);
    else this.lead.set(0, 0, 0);
    this.lastT = { id: T.id, p: T.p.clone(), t: now };

    // stance
    if (H.hp < 0.3 || (this.stance === 'recover' && H.hp < 0.6)) this.stance = 'recover';
    else if (pressure > 3.5 || (pressure > 2 && H.hp < 0.5)) this.stance = 'break';
    else if (T.hp < 0.25 && pressure < 1.5 && H.hp > 0.6 && !T.small) this.stance = 'press';
    else if (smalls >= 4) this.stance = 'thin';
    else this.stance = 'kite';
    const AI = this.ctx.kit().ai || {};
    const keep = AI.keep || 22;
    const band = { press: [5, 10], kite: [keep - 6, keep + 6], thin: [Math.max(8, keep - 10), keep], break: [30, 45], recover: [45, 70] }[this.stance];
    const r0 = T.radius + band[0], r1 = T.radius + band[1];

    // firing positions around the target, scored
    const K = this.ctx.kit(), flies = K.canFly;
    let best = null, bestS = -1e9;
    const c = new THREE.Vector3(), dir = new THREE.Vector3();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      for (const r of [r0, (r0 + r1) / 2, r1]) {
        for (const h of flies ? [3, 12, 24] : [0]) {
          c.set(T.p.x + Math.sin(a) * r, flies ? Math.max(2, T.p.y + h) : Math.max(0.2, me.y), T.p.z + Math.cos(a) * r);
          if (vox.solidAt(c.x, c.y, c.z) || vox.solidAt(c.x, c.y + 1.5, c.z)) continue; // inside a building
          let sc = 0;
          sc += this.ctx.clearShot(c, T.p) ? 4 : -3; // a shot that can't hit the town
          for (const u of units) if (u !== T) sc -= u.threat * 14 / (c.distanceTo(u.p) + 3); // away from the rest
          const travel = c.distanceTo(me); sc -= travel / 35;
          if (travel > 2) { dir.subVectors(c, eye).divideScalar(travel); if (vox.raycast(eye, dir, travel)) sc -= 4; } // don't fly through walls to get there
          if (this.stance === 'recover' || this.stance === 'break') sc += Math.min(...units.map((u) => c.distanceTo(u.p))) / 8;
          if (this.goal && c.distanceTo(this.goal) < 4) sc += 1.5; // don't dither between equal spots
          if (sc > bestS) { bestS = sc; best = c.clone(); }
        }
      }
    }
    this.goal = best || this.goal || me.clone();

    const plan = { press: `finishing off ${T.name}`, kite: `focusing ${T.name}`, thin: `picking off ${T.name}`, break: 'breaking out, too many close', recover: 'backing off to heal' }[this.stance];
    this.setStatus(this.stance === 'recover' || this.stance === 'break' ? `${plan} · shield up` : `${plan} · ${T.clear ? 'clear shot' : 'moving for a clear shot'}`);

    // tools: shield when pressed or hurt; drones when outnumbered or up against something big
    const wantShield = H.shieldE > 0.15 && (this.stance === 'recover' || this.stance === 'break' || H.hp < 0.55 || pressure > 1.5);
    if (wantShield !== H.shieldOn) this.ctx.toggleShield();
    // a hero that describes its own powers (kit.ai) gets them used where they fit:
    // ranged = a weapon that can't hurt the town, fired whenever a target is in reach;
    // shield = its own guard, for when it is hurt or under heavy fire
    this.aiT -= 0.3;
    if (this.aiT <= 0) {
      if (AI.shield && (H.hp < 0.45 || pressure > 2.5 || this.stance === 'break')) { this.ctx.press(AI.shield, 80); this.aiT = 3; }
      else if (AI.ranged && T.d < 90 && this.stance !== 'recover') { this.ctx.press(AI.ranged, 80); this.aiT = 1.5; }
    }
    if ((units.length >= 3 || T.threat >= 3) && this.ctx.dronesReady() && (this.droneT -= 0.3) <= 0) { this.ctx.press('Digit6', 80); this.droneT = 12; }
    this.T = T; this.pressure = pressure;

    // last resorts, weighed against what they cost the town
    this.lastResortT -= 0.3;
    if (T.threat >= 2) { if (this.bossHp0 == null) this.bossHp0 = T.hp; } // progress against a boss or the Champion
    const stalled = T.threat >= 2 && this.fightClock > 45 && T.hp > (this.bossHp0 ?? 1) - 0.15;
    const dire = H.hp < 0.15 && H.shieldE < 0.2 && pressure > 1.5;
    if (this.lastResortT <= 0) {
      if (dire && this.ctx.cataReady()) { this.ctx.cataclysm(); this.lastResortT = 20; this.setStatus('last resort · cataclysm'); }
      else if ((stalled || (H.hp < 0.35 && units.length >= 6)) && this.ctx.novaReady()) { this.ctx.nova(); this.lastResortT = 90; this.setStatus('nova · the fight needed it'); }
    }
    // stop time when it buys something: to slip out of a crowd, to heal, or to pin a target that moves
    // too fast to hit. Released after a few seconds, or as soon as the reason has passed.
    const fast = this.lead.length() > 25;
    const wantFreeze = !this.plan && (this.stance === 'break' || this.stance === 'recover' || (fast && T.d < 60)); // frozen enemies can't follow it through a rift
    if (this.ctx.frozen()) {
      this.frozenFor += 0.3;
      if (this.frozenFor > 6 || this.plan || (!wantFreeze && this.frozenFor > 2) || this.ctx.freezeEnergy() < 0.1) { this.ctx.freeze(false); this.freezeCool = 10; }
      else this.setStatus(`time stopped · ${this.stance === 'recover' ? 'healing' : this.stance === 'break' ? 'getting clear' : `pinning ${T.name}`}`);
    } else if ((this.freezeCool -= 0.3) <= 0 && wantFreeze && this.ctx.freezeEnergy() > 0.5) { this.ctx.freeze(true); this.frozenFor = 0; }
    this.choosePlan(units, H, stalled);
    if (!this.plan) this.pickHero(units, H);
  }

  // Bigger moves that use portals and other dimensions, chosen when they beat fighting it out here.
  choosePlan(units, H, stalled) {
    const c = this.ctx;
    this.banishCool -= 0.3; this.riftCool -= 0.3;
    if (this.plan || c.pocketInside() || c.riftInside()) return;
    const me = c.player.pos;
    // banish: two or more small enemies (or one dummy/flyer) close by, and Regent can open the Sanctum
    const near = c.banishable().filter((p) => p.distanceTo(me) < 22);
    const regent = c.heroOf('regent');
    if (this.banishCool <= 0 && regent >= 0 && near.length >= 2 && !c.pocketOpen()) {
      const ctr = near.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(near.length);
      this.plan = { kind: 'banish', phase: 0, t: 0, at: ctr }; this.banishCool = 18;
      return;
    }
    // strand: something big, a crowd, or a fight going nowhere; lead it into the Reach and leave it there
    const zen = c.heroOf('zenith');
    const big = units.some((u) => u.threat >= 3);
    if (this.riftCool <= 0 && zen >= 0 && c.riftReady() && (big || units.length >= 6 || stalled) && H.hp > 0.35) {
      this.plan = { kind: 'strand', phase: 0, t: 0 }; this.riftCool = 90;
    }
  }

  // carrying out a plan; returns false when there is none (or it has ended) so normal fighting resumes
  doPlan(dt) {
    const P = this.plan; if (!P) return false;
    const c = this.ctx, { keys, player: pl } = c;
    P.t += dt;
    if (P.kind === 'banish') {
      const regent = c.heroOf('regent');
      if (c.heroIndex() !== regent) { c.setHero(regent); this.heroT = 20; }
      if (P.phase === 0) {
        // face the cluster from 8-14 m away, then open the portal between us
        this.setStatus('opening a portal to banish them');
        const turn = this.look(P.at, 6, dt), d = this.dist(P.at);
        if (d > 14) keys.add('KeyW'); else if (d < 8) keys.add('KeyS');
        this.hold(P.at.y + 1, 2);
        if ((turn < 0.15 && d <= 15) || P.t > 4) { c.press('KeyL', 80); P.phase = 1; P.t = 0; }
      } else {
        // hold still beside it while it drags them in, still lasering anything with a clear line
        this.setStatus('banishing them to the Sanctum');
        const units = c.enemies(); const T = units.sort((a, b) => a.p.distanceTo(pl.pos) - b.p.distanceTo(pl.pos))[0];
        if (T) { this.look(T.p, 6, dt); c.mouse.r = c.clearShot(new THREE.Vector3(pl.pos.x, pl.pos.y + 1.6, pl.pos.z), T.p) && !c.aimHitsTown(); }
        if (!c.pocketOpen() || P.t > 14 || !T) { this.plan = null; this.heroT = 0.5; }
      }
      return true;
    }
    if (P.kind === 'strand') {
      const zen = c.heroOf('zenith');
      if (c.heroIndex() !== zen && P.phase < 3) { c.setHero(zen); this.heroT = 20; }
      if (P.phase === 0) { this.setStatus('opening a rift to lead them away'); c.press('KeyL', 80); P.phase = 1; P.t = 0; return true; }
      if (P.phase === 1 || P.phase === 3) {
        // fly into the mouth on this side: in (phase 1) or home (phase 3)
        const wantInside = P.phase === 1;
        if (c.riftInside() === wantInside) { P.phase++; P.t = 0; return true; }
        const m = c.riftMouth();
        if (!m) {
          // it closed on us: open a fresh way home (once it has reformed)
          if (P.phase === 3 && !P.reopened && P.t > 1.8) { c.press('KeyL', 80); P.reopened = true; }
          if (P.t > 6) this.plan = null;
          return true;
        }
        this.setStatus(wantInside ? 'leading them into the Umbral Reach' : 'slipping home through the rift');
        // line up first, then go straight in: flying at it while still turning just orbits the mouth
        const turn = this.look(m, 10, dt), d = this.dist(m);
        if (turn < 0.2 || d > 25) keys.add('KeyW');
        else if (pl.vel.length() > 6) keys.add('KeyS'); // brake and re-aim
        if (P.t > 12) this.plan = null; // couldn't reach it
        return true;
      }
      if (P.phase === 2) {
        // in the Reach: wait by the mouth for them to follow (fighting is free here, it isn't our town)
        this.setStatus('in the Reach · waiting for them to follow');
        const units = c.enemies();
        if (units.length) { this.look(units[0].p, 6, dt); c.mouse.r = true; }
        if ((units.length && P.t > 4) || P.t > 10) { P.phase = 3; P.t = 0; }
        return true;
      }
      if (P.phase === 4) {
        // home: shut it behind us, stranding whatever followed
        if (c.riftOpen()) c.press('KeyL', 80);
        this.setStatus('rift shut · they are stranded');
        this.plan = null; this.heroT = 0.5;
        return true;
      }
    }
    this.plan = null; return false;
  }

  // Which hero suits this moment? Scored on: flight (vital when enemies are in the air or it is
  // swarmed on the ground), a weapon that can't hurt the town, a guard, armour, healing when hurt,
  // and building repair in a lull. It only switches for a clear gain, and not too often.
  pickHero(units, H, step = 0.3) {
    if ((this.heroT -= step) > 0) return;
    this.heroT = 20;
    const air = units ? units.some((u) => u.p.y > 12) : false;
    const lull = !units || !units.length;
    const score = (k) => {
      let s = 0;
      if (k.canFly) s += air ? 4 : 1.5;
      else if (air) s -= 4;
      if (k.ai?.ranged) s += lull ? 0 : 3;
      if (k.ai?.shield) s += lull ? 0 : 1;
      if (k.ai?.repair && lull) s += 3;
      s += (1 - (k.armor ?? 1)) * 3; // lower armour multiplier = takes less damage
      if (k.regen && H.hp < 0.6) s += 1.5;
      return s;
    };
    const list = this.ctx.heroes(), cur = this.ctx.heroIndex();
    let best = cur, bs = score(list[cur].kit) + 1.5; // switching has a cost: it needs a clear gain
    for (const h of list) { const sc = score(h.kit); if (sc > bs) { bs = sc; best = h.i; } }
    if (best !== cur) this.ctx.setHero(best);
  }

  doFight(dt) {
    const { keys, mouse, player: P } = this.ctx;
    this.clock += dt; this.thinkT -= dt; this.fightClock += dt;
    const units = this.ctx.enemies();
    if (!units.length) { if (this.plan) this.doPlan(dt); return; }
    if (this.thinkT <= 0 || !this.T || !units.some((u) => u.id === this.T.id)) { this.think(units); this.thinkT = 0.3; }
    if (this.plan && this.doPlan(dt)) return;
    const T = units.find((u) => u.id === this.T.id) || this.T;
    this.target.copy(T.p); this.hasTarget = true;
    const d = this.dist(T.p);

    // aim, leading a moving target a little
    const aimAt = new THREE.Vector3().copy(T.p).addScaledVector(this.lead, Math.min(0.25, d / 200));
    const turn = this.look(aimAt, 7, dt), facing = turn < 0.3;

    // move to the chosen position: world offset turned into the camera's forward/right/up keys
    const off = new THREE.Vector3().subVectors(this.goal, P.pos);
    const fx = Math.sin(P.camYaw), fz = Math.cos(P.camYaw);
    const fwd = off.x * fx + off.z * fz, right = -off.x * fz + off.z * fx; // rightH = (-cos, 0, sin)
    if (fwd > 2) keys.add('KeyW'); else if (fwd < -2) keys.add('KeyS');
    if (right > 2) keys.add('KeyD'); else if (right < -2) keys.add('KeyA');
    if (P.flying) { if (off.y > 1.5) keys.add('Space'); else if (off.y < -1.5) keys.add('KeyC'); }
    // and never a sitting duck: jink when anything is close or after taking a hit
    const H = this.ctx.health();
    if (this.lastHp != null && H.hp < this.lastHp - 0.005) this.jinkT = Math.min(this.jinkT, 0.05);
    this.lastHp = H.hp;
    if ((this.jinkT -= dt) <= 0) { this.orbitDir = -this.orbitDir; this.jinkT = rnd(0.6, 1.4); }
    if (this.pressure > 0.5 || this.stance === 'break') { keys.delete('KeyA'); keys.delete('KeyD'); keys.add(this.orbitDir > 0 ? 'KeyD' : 'KeyA'); }

    // attack only when it is safe for the town: laser with a clear line, punches only point blank
    const eye = new THREE.Vector3(P.pos.x, P.pos.y + 1.6, P.pos.z);
    const clear = this.ctx.clearShot(eye, T.p);
    const attacking = this.stance !== 'recover';
    mouse.r = attacking && facing && clear && d < 70 && !this.ctx.aimHitsTown();
    this.punch(dt, attacking && facing && d < T.radius + 4.5);
  }

  doScout(dt) {
    const { keys, player: P } = this.ctx;
    // a lull after a win: a hero that can repair buildings (kit.ai.repair) puts the town back together
    if (this.mode === 'patrol') this.pickHero(null, this.ctx.health(), dt);
    const AI = this.ctx.kit().ai;
    if (this.mode === 'patrol' && AI?.repair && (this.repairT -= dt) <= 0) { this.ctx.press(AI.repair, 80); this.repairT = 4; this.setStatus('patrolling · repairing the town'); }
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
