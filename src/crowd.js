// THE CROWD: people out on the pavements. They stroll the sidewalks, stop to look up when something big
// happens, and run when it gets close: away from the danger, arms over their heads, screaming. A blast
// knocks them flat (they get back up, dazed, and keep running), and the flood sweeps them along.
// The bodies, clothes and poses come from people.js, which draws all of them in two calls.
import * as THREE from 'three';
import { Troupe, stride } from './people.js?v=1798068511';

const ROADS = [-176, -132, -88, -44, 0, 44, 88, 132, 176];
const OFF = 6.4; // sidewalk centre line from the road centre
const LINES = []; // sidewalk lines: { axis: 'x' (runs along x at fixed z) | 'z', at }
for (const c of ROADS) for (const s of [-1, 1]) { const at = c + s * OFF; if (Math.abs(at) < 172) { LINES.push({ axis: 'x', at }); LINES.push({ axis: 'z', at }); } }
const CROSS = []; for (const c of ROADS) for (const s of [-1, 1]) { const at = c + s * OFF; if (Math.abs(at) < 172) CROSS.push(at); }
const TOPS = [0xb33a2e, 0x2f5f9e, 0xd0b048, 0x3d8a55, 0xe6e2d8, 0x2a2a2e, 0x7a3d78, 0xc8692c, 0x6fa3c8, 0x8c8c8c, 0x1f4a4a, 0x8a5a48, 0xc89aa0, 0x5a6b3a];
const LEGS = [0x2a3346, 0x1d1d22, 0x5a4a3a, 0x3d4a5a, 0x6a6a6a, 0x2f4238, 0x8a7a5e, 0x35507a];
const INNER = [0xd8d4ca, 0x1c1e22, 0xb8b4aa, 0x5a3030, 0x33475a];
const HAIR = [0x16100c, 0x2a1a10, 0x4a2e18, 0x7a5230, 0xb08a4e, 0x8a8680, 0x5a2c16, 0x16100c];
const SHOES = [0x17171a, 0x3a2416, 0xd8d4cc, 0x6a2020, 0x28384e];
const BAGS = [0x2a2e38, 0x5a3a24, 0x3c4a34, 0x7a2c28, 0x1c1c1e];
const SKIN = [0xf1c8a8, 0xd9a47e, 0xb07a55, 0x8a5a3a, 0x5e3b26, 0xe8b894];
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _a = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

// One townsperson: build, clothes, hair and bearing. r() gives random numbers from 0 to 1.
function character(r) {
  const any = (a) => a[Math.floor(r() * a.length)], span = (a, b) => a + r() * (b - a), wear = [];
  const woman = r() < 0.5, heavy = Math.pow(r(), 2.2), old = r() < 0.16;
  const w = { look: r(), skin: any(SKIN), top: any(TOPS), legs: any(LEGS), shoes: any(SHOES), hair: 0, extra: any(INNER), wear };
  const dark = SKIN.indexOf(w.skin) >= 2 && SKIN.indexOf(w.skin) <= 4; w.hair = old ? 0x9a968e : dark ? HAIR[Math.floor(r() * 3)] : any(HAIR);
  w.sh = woman ? span(0.84, 0.92) : span(0.96, 1.1); w.hip = (woman ? span(0.98, 1.08) : span(0.92, 1.0)) + heavy * 0.16;
  w.waist = (woman ? span(0.82, 0.92) : span(0.93, 1.02)) + heavy * 0.3; w.belly = heavy * span(0.4, 1) * (woman ? 0.6 : 1); w.bust = woman ? span(0.55, 1) : 0;
  w.limb = (woman ? span(0.84, 0.92) : span(0.95, 1.06)) + heavy * 0.18; w.jaw = woman ? span(-0.13, -0.05) : span(-0.03, 0.1); w.head = woman ? span(0.95, 1) : span(0.98, 1.04);
  // clothes: 0 tee, 1 striped tee, 2 open jacket, 3 check shirt, 4 hoodie, 5 knitwear, 6 dress
  const u = r(), skirt = woman && r() < 0.38;
  w.style = skirt && r() < 0.6 ? 6 : u < 0.18 ? 0 : u < 0.3 ? 1 : u < 0.54 ? 2 : u < 0.7 ? 3 : u < 0.86 ? 4 : 5;
  if (w.style === 2) wear.push('jacket'); if (w.style === 3) wear.push('collar'); if (w.style === 4) wear.push('hood');
  w.sleeve = w.style === 2 || w.style === 4 || w.style === 5 || r() < 0.2 ? -0.478 : -0.1675;
  if (skirt) { wear.push('skirt'); w.legEnd = 1; w.tights = r() < 0.55; } else if (w.style !== 5 && r() < 0.14) w.legEnd = -0.338;
  // hair and hats
  const h = r(), hat = r() < 0.14;
  if (hat) wear.push(r() < 0.6 ? 'cap' : 'beanie');
  else if (woman) wear.push(h < 0.24 ? 'bob' : h < 0.52 ? 'long' : h < 0.68 ? 'bun' : h < 0.86 ? 'tail' : 'curls');
  else if (h < 0.46) wear.push('crop'); else if (h < 0.74) wear.push('quiff'); else if (h < 0.84) wear.push('curls');
  if (!woman && r() < 0.24) wear.push('beard');
  if (r() < 0.17) wear.push('glasses');
  if (r() < 0.2) { if (w.style !== 4) { wear.push(r() < 0.55 ? 'backpack' : 'sling'); if (w.style !== 1 && w.style !== 2 && w.style !== 3 && w.style !== 6 || hat) w.extra = any(BAGS); } }
  w.tall = woman ? span(0.89, 0.99) : span(0.95, 1.07);
  // bearing: stooped or upright, a long or short swing, and a hip that rolls
  w.stoop = old ? span(0.12, 0.26) : Math.pow(r(), 2) * 0.13; w.swing = span(0.75, 1.15); w.swagger = woman ? span(0.9, 1.5) : span(0.5, 1.1); w.elbow = (w.waist - 0.9) * 0.32;
  w.habit = r() < 0.09 ? 'phone' : r() < 0.12 ? 'call' : r() < 0.1 ? 'pockets' : wear.includes('backpack') && r() < 0.5 ? 'strap' : '';
  return w;
}

export class Crowd {
  constructor(g, n = 180) {
    this.g = g; // { scene, vox, sfx, water(x, z) -> level|null, current(x, z, out) -> strength, onPanic(n) }
    this.troupe = new Troupe(g.scene, n);
    this.people = [];
    let seed = 777; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < n; i++) {
      const L = LINES[Math.floor(r() * LINES.length)];
      const along = (r() - 0.5) * 330;
      const P = {
        i, line: L, p: new THREE.Vector3(), dir: r() < 0.5 ? 1 : -1, speed: 1.1 + r() * 0.7, phase: r() * 10, side: (r() - 0.5) * 1.6,
        state: 'walk', t: 0, panic: 0, yaw: 0, v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), tall: 1, look: 0,
        flee: new THREE.Vector3(), from: new THREE.Vector3(), pause: 0,
      };
      this._place(P, along);
      P.who = character(r); P.tall = P.who.tall; this.troupe.dress(i, P.who);
      this.people.push(P);
    }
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
    let near = 0; this.tick = (this.tick || 0) + 1;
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
      // people far down the street are posed every third frame, in turn: at that distance it can't be seen
      const far = camPos && P.p.distanceToSquared(camPos) > 12000 && P.state !== 'fly';
      if (!far) this._write(P, dt); else if ((this.tick + P.i) % 3 === 0) this._write(P, dt * 3);
    }
    this.troupe.flush(camPos);
    // screams: a burst when a lot of people start running, and the odd one while they're still running nearby
    this.screamK = Math.max(0, this.screamK - dt * 6);
    if (this.screamK > 2 || (near > 2 && Math.random() < dt * 0.8)) { this.g.sfx?.scream?.(Math.min(4, this.screamK / 3 + near / 4)); this.screamK = Math.max(0, this.screamK - 4); }
  }
  // back onto the centre of whatever sidewalk line it's now on
  _snap(P) { if (P.line.axis === 'x') P.p.z = P.line.at + P.side * 0.5; else P.p.x = P.line.at + P.side * 0.5; }

  _write(P, dt) {
    const w = P.who, run = P.state === 'flee' && P.pause <= 0, walking = P.state === 'walk' || run, o = {}, ph = P.phase, near = w.look;
    if (walking) {
      // the stride is as long as the pace needs, so feet don't slide
      const reach = Math.asin(Math.min(0.75, (P.look || P.speed) * Math.PI * 2 / (run ? 11 : 6) / (3.26 * P.tall)));
      stride(o, ph, run ? 0.78 : Math.max(0.2, reach), run ? 1 : 0, w.swagger);
      for (const k of ['lax', 'rax']) o[k] *= w.swing;
      if (run && near < 0.4) { // hands over the head
        o.lik = o.rik = 1; o.ltx = -0.07; o.rtx = 0.07; o.lty = 1.735; o.rty = 1.75; o.ltz = o.rtz = 0.02; o.cx += 0.14; o.nx = 0.12; o.lwr = o.rwr = -1.1;
      } else if (run && near < 0.75) { // arms flung up
        const f = Math.sin(ph * 1.3), g = Math.sin(ph * 1.3 + 1.7);
        o.lax = -2.55 + f * 0.3; o.rax = -2.55 + g * 0.3; o.laz = -0.35; o.raz = 0.35; o.lel = -0.7 + g * 0.35; o.rel = -0.7 + f * 0.35;
      }
    } else if (P.state === 'look') {
      const d = Math.hypot(P.from.x - P.p.x, P.from.z - P.p.z), up = Math.min(0.45, 8 / (d + 6)), t = Math.sin(P.t * 2.1 + w.look * 9);
      o.nx = -up * 0.8; o.cx = -0.06; o.hz = 0.03 * t; o.llz = -0.05; o.rlz = 0.05;
      if (near < 0.35) { o.rax = -1.45 - up * 0.4; o.raz = 0.05; o.rel = -0.08; } // pointing at it
      else if (near < 0.65) { o.rik = 1; o.rtx = 0.1; o.rty = 1.69; o.rtz = 0.12; o.rwr = -0.35; }                                     // shading the eyes
      else if (near < 0.85) { o.lik = o.rik = 1; o.ltx = -0.1; o.rtx = 0.1; o.lty = o.rty = 1.52; o.ltz = o.rtz = 0.11; o.lwr = o.rwr = -0.3; } // hands to the face
      else { o.lax = o.rax = -0.35; o.lel = o.rel = -1.3; o.laz = -0.3; o.raz = 0.3; }
    } else if (P.state === 'fly') {
      const f = Math.sin(ph * 3), g = Math.sin(ph * 2.3 + 1);
      Object.assign(o, { lax: -2 + f * 0.8, rax: -1.6 - g * 0.8, laz: -0.9, raz: 0.9, lel: -0.6 + g * 0.5, rel: -0.7 + f * 0.5, llx: -0.5 + g * 0.5, rlx: 0.1 - f * 0.5, lkn: 0.8 + f * 0.4, rkn: 0.6 - g * 0.4, lfo: 0.4, rfo: 0.4, cx: 0.2 * g, nx: -0.25 });
    } else if (P.state === 'down') Object.assign(o, { lax: -0.3 - near, rax: 0.05, laz: -0.75, raz: 0.5 + near * 0.6, lel: -0.7, rel: -0.35, llx: -0.45, lkn: 0.95, rlx: -0.02, rkn: 0.1, llz: -0.16, rlz: 0.14, lfo: 0.3, rfo: 0.4, ny: near - 0.5 });
    if (P.state === 'walk') {
      if (w.habit === 'phone') Object.assign(o, { rik: 1, rtx: 0.07, rty: 1.2, rtz: 0.27, rwr: -0.4 }), o.nx = 0.4, o.ny = 0;
      else if (w.habit === 'call') Object.assign(o, { rik: 1, rtx: 0.125, rty: 1.55, rtz: 0.045, rwr: -0.2 });
      else if (w.habit === 'strap') Object.assign(o, { rik: 1, rtx: 0.11, rty: 1.22, rtz: 0.17, rwr: -0.5 });
      else if (w.habit === 'pockets') Object.assign(o, { lik: 1, rik: 1, ltx: -0.19 * w.hip, rtx: 0.19 * w.hip, lty: 0.925, rty: 0.925, ltz: 0.0, rtz: 0.0, lwr: -0.25, rwr: -0.25 });
    }
    o.cx = (o.cx || 0) + w.stoop; o.nx = (o.nx || 0) - w.stoop * 0.55; o.laz = (o.laz ?? -0.06) - w.elbow; o.raz = (o.raz ?? 0.06) + w.elbow;
    const flat = P.state === 'down' || P.state === 'fly', lie = P.state === 'down' ? 0.13 : 0;
    P.p.y += lie; this.troupe.set(P.i, P.p, P.q, P.tall, o, dt, !flat); P.p.y -= lie;
  }

  // Everyone back on the pavements, calm.
  reset() { for (const P of this.people) { P.state = 'walk'; P.q.identity(); P.v.set(0, 0, 0); this._place(P, (Math.random() - 0.5) * 330); } }
}
