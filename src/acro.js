// Acrobatics for a hero who fights on foot (kit.acro, i.e. Rend): double-jump flips, running up walls and along
// them, kicking off, vaulting onto the roof, rolls, handsprings, cartwheels and air dashes. This moves the player and
// tells the body what it is doing: robot.spin turns the whole figure (robot.js), robot.wall is the pose (heroes.js).
import * as THREE from 'three';

const _a = new THREE.Vector3(), _d = new THREE.Vector3();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;

export class Acrobat {
  // g: { player, robot(), busy(), vox, blocks, fx, sfx, invuln(t), jump(), shake(k) }
  constructor(g) { this.g = g; this.reset(); }
  reset() {
    this.jumps = 1; this.dash = 1; this.cool = 0; this.wall = null; this.wallCool = 0; this.runT = 0; this.stuck = 0;
    this.roll = null; this.dodgeT = 0; this.yaw = null; this.yawT = 0; this.trick = 0;
    const R = this.g.robot(); if (R) { R.spin = null; R.wall = null; }
  }
  get dodging() { return this.dodgeT > 0; }
  get state() { return this.wall ? (this.wall.kind === 'up' ? 'climbing' : 'wall run') : this.g.player.grounded ? 'ready' : this.jumps ? 'flip ready' : 'in the air'; }

  // axis: 'x' over the front (1) or back (-1), 'z' sideways, 'y' a twist. style: how the body holds itself
  _spin(axis, turns, dur, style, twist = 0) { this.g.robot().spin = { axis, ang: turns * TAU, twist: twist * TAU, t: 0, dur, style }; }
  _hold(yaw, t) { this.yaw = yaw; this.yawT = t; }

  // what is in reach along a level direction: distance and the way the wall faces
  _wallAt(dir, reach, y = 1) {
    const { player: p, vox, blocks } = this.g, o = _a.copy(p.pos); o.y += y;
    const h = vox.raycast(o, dir, reach);
    if (h && Math.abs(h.nx) + Math.abs(h.nz) > 0.5) return new THREE.Vector3(h.nx, 0, h.nz);
    if (blocks.built && blocks.raycast(o, dir, reach)) return Math.abs(dir.x) > Math.abs(dir.z) ? new THREE.Vector3(-Math.sign(dir.x), 0, 0) : new THREE.Vector3(0, 0, -Math.sign(dir.z));
    return null;
  }

  // Space: jump, then flip, or kick off a wall
  space(wish) {
    const { player: p, fx, sfx } = this.g, v = p.vel;
    if (p.stun > 0) return;
    if (this.wall) {
      const W = this.wall, n = W.n;
      v.copy(n).multiplyScalar(12.5).addScaledVector(W.along, W.kind === 'run' ? 11 : 0); v.y = 15.5;
      if (W.kind === 'up') { this._hold(p.yaw, 0.6); this._spin('x', -1, 0.62, 'tuck'); } // a backflip away from it
      else this._spin('x', 1, 0.6, 'layout', W.side);
      this.wall = null; this.wallCool = 0.28; this.jumps = 1; this.dash = 1;
      fx.ring(_a.copy(p.pos), 2); sfx.whoosh(); return;
    }
    if (p.grounded) { v.y = this.g.jump(); p.grounded = false; this.roll = null; return; }
    if (this.jumps <= 0) return;
    this.jumps--; v.y = Math.max(v.y * 0.3, 0) + 15.5; if (wish.lengthSq() > 0) v.addScaledVector(_d.copy(wish).normalize(), 5);
    const k = this.trick++ % 3;
    if (k === 0) this._spin('x', 1, 0.62, 'tuck'); else if (k === 1) this._spin('x', 1, 0.72, 'layout', 1); else this._spin('z', this.trick % 2 ? 1 : -1, 0.66, 'cart');
    fx.ring(_a.copy(p.pos), 2.5); sfx.whoosh();
  }

  // C: roll forward, cartwheel to a side, handspring back; in the air, a corkscrew dash. Nothing lands while it lasts
  dodge(ix, iz, fwd, right, camYaw) {
    const { player: p, sfx, fx } = this.g, v = p.vel;
    if (this.cool > 0 || p.stun > 0) return;
    const dir = new THREE.Vector3().addScaledVector(fwd, iz).addScaledVector(right, ix); if (dir.lengthSq() > 0) dir.normalize();
    if (!p.grounded) {
      if (this.wall) { this.wall = null; this.wallCool = 0.35; v.y = Math.min(v.y, -2); this.cool = 0.3; return; } // let go
      if (this.dash <= 0) return;
      this.dash--; if (dir.lengthSq() === 0) dir.copy(fwd);
      v.set(dir.x * 27, Math.max(v.y, 5), dir.z * 27); this._spin('z', this.trick++ % 2 ? 1 : -1, 0.5, 'dive'); this._hold(Math.atan2(dir.x, dir.z), 0.3);
    } else if (iz > 0) {
      this.roll = { dir, t: 0 }; this._spin('x', 1, 0.5, 'roll'); this._hold(Math.atan2(dir.x, dir.z), 0.4);
    } else {
      if (dir.lengthSq() === 0) dir.copy(fwd).negate();
      const side = ix && !iz; v.set(dir.x * 15, side ? 6.5 : 7.5, dir.z * 15); p.grounded = false;
      this._hold(camYaw, 0.55);
      if (side) this._spin('z', dir.x * Math.cos(camYaw) - dir.z * Math.sin(camYaw) > 0 ? -1 : 1, 0.5, 'cart'); else this._spin('x', -1, 0.54, 'layout');
    }
    this.dodgeT = 0.38; this.cool = 0.55; this.g.invuln(0.38);
    if (p.pos.y < 0.4) fx.ring(_a.copy(p.pos), 2); sfx.whoosh();
  }

  // before the player moves: v already holds the walk and gravity for this step
  move(dt, wish, boost) {
    const { player: p } = this.g, v = p.vel, R = this.g.robot();
    this.cool = Math.max(0, this.cool - dt); this.dodgeT = Math.max(0, this.dodgeT - dt); this.wallCool = Math.max(0, this.wallCool - dt);
    if ((this.yawT -= dt) <= 0) this.yaw = null;
    if (p.grounded) { this.jumps = 1; this.dash = 1; this.runT = 0; }
    if (this.roll) {
      const r = this.roll; r.t += dt; const k = clamp(r.t / 0.5, 0, 1);
      v.x = r.dir.x * (19 - 9 * k); v.z = r.dir.z * (19 - 9 * k); if (k >= 1 || p.stun > 0) this.roll = null;
    }
    this._walls(dt, wish, boost);
    R.wall = this.wall;
    if (this.wall) this.yaw = null;
  }

  _walls(dt, wish, boost) {
    const { player: p, fx } = this.g, v = p.vel, W = this.wall;
    if (p.stun > 0 || p.holding || this.wallCool > 0 || this.roll || p.charging || this.g.busy()) { this.wall = null; return; }
    const want = wish.lengthSq() > 0 ? _d.copy(wish).setY(0).normalize().clone() : null;
    // still on the same wall? otherwise look the way the player is pushing, then to either side
    let n = null; if (W) { const to = W.n.clone().negate(); for (const y of [1, 1.9, 2.7, 0.3]) if ((n = this._wallAt(to, W.kind === 'run' ? 2.1 : 1.35, y))) break; } // a window or a ledge is not the top
    if (!n && !W && want && (p.grounded ? this._wallAt(want, 0.95, 2.4) : true)) n = this._wallAt(want, 0.95); // from the ground, only something taller than you
    if (!n && !W && want && !p.grounded && Math.hypot(v.x, v.z) > 9) for (const s of [1, -1]) { n = this._wallAt(new THREE.Vector3(want.z * s, 0, -want.x * s), 1.05); if (n) break; }
    if (!n) {
      // over the top: kick up and flip onto the roof
      if (W && W.kind === 'up' && want && want.dot(W.n) < -0.4) { v.set(-W.n.x * 7.5, 9.5, -W.n.z * 7.5); this._spin('x', 1, 0.55, 'tuck'); this.wallCool = 0.35; this.jumps = 1; this.g.sfx.whoosh(); }
      this.wall = null; return;
    }
    const into = want ? -want.dot(n) : 0;
    if (p.grounded && !(boost && into > 0.6)) { this.wall = null; return; } // on foot, only a sprint takes you up
    const along = want ? want.clone().addScaledVector(n, into) : new THREE.Vector3(), kind = into > 0.8 ? 'up' : along.length() > 0.6 && this.runT < 2.4 ? 'run' : 'hang';
    if (kind === 'hang' && !W) return;
    if (kind === 'hang' && want && into < -0.3) { this.wall = null; this.wallCool = 0.2; return; } // pushing away drops off
    if (along.lengthSq() > 0) along.normalize();
    if (!W) { this.g.shake(0.05); this.g.robot().spin = null; }
    this.wall = { kind, n, along, side: along.x * n.z - along.z * n.x > 0 ? 1 : -1, ph: W?.ph ?? 0, speed: 0 };
    const N = this.wall; p.grounded = false; this.jumps = 1; this.dash = 1;
    if (kind === 'up') {
      const top = boost ? 17 : 10; let sp = Math.max(top * 0.6, Math.min(top, v.y + 60 * dt + 1));
      // an overhang: lean out past it and carry on
      const roof = (k) => this.g.vox.solidAt(p.pos.x + n.x * k, p.pos.y + 2.45, p.pos.z + n.z * k), blocked = roof(0);
      if (blocked && roof(1.2) && roof(2.4)) { this.wall = null; this.wallCool = 0.6; return; } // a ceiling, not a ledge
      const out = blocked ? 7 : -2.5;
      v.set(n.x * out, sp, n.z * out); N.speed = sp;
    } else if (kind === 'run') {
      this.runT += dt; const sp = boost ? 22 : 15, fall = 5 - 13 * Math.min(1, this.runT / 1.6);
      v.set(along.x * sp - n.x * 5, clamp(fall, -7, 5), along.z * sp - n.z * 5); N.speed = sp;
    } else { v.set(-n.x * 2.5, -1.6, -n.z * 2.5); N.speed = 0; } // claws in, sliding slowly
    N.ph += dt * (kind === 'up' ? N.speed * 0.24 : N.speed * 0.17);
    if (Math.random() < dt * (kind === 'hang' ? 14 : 34)) {
      const h = this.g.robot().handWorld(kind === 'run' ? N.side : Math.random() < 0.5 ? -1 : 1, new THREE.Vector3());
      fx.sparks.emit(h.addScaledVector(n, -0.15), _a.copy(n).multiplyScalar(4).add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 1, Math.random() - 0.5).multiplyScalar(4)), new THREE.Color(4, 2.8, 1.4), 0.25, 0.8, 0.02);
    }
  }

  // touching down from a height on the move: roll out of it. True if it took the landing
  landed(vy) {
    const { player: p, fx } = this.g, v = p.vel, h = Math.hypot(v.x, v.z);
    if (this.g.robot().spin && !this.roll) this.g.robot().spin = null;
    if (vy < 15 || h < 6 || p.stun > 0) return false;
    const dir = new THREE.Vector3(v.x / h, 0, v.z / h);
    this.roll = { dir, t: 0 }; this._spin('x', 1, 0.5, 'roll'); this._hold(Math.atan2(dir.x, dir.z), 0.4); fx.ring(_a.copy(p.pos), 3); return true;
  }
}
