// LOCK-ON: while it's switched on it keeps hold of one enemy. The camera turns to keep that enemy under the
// crosshair, so the eye beams follow it, and a punch homes in and carries you to it. When it falls the next one
// is picked up. A firm swipe of the mouse lets you look away, and locks onto whoever you end up looking at.
import * as THREE from 'three';

const RANGE = 140, KEEP = 220;
const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _f = new THREE.Vector3();
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class LockOn {
  // g: { player, enabled(), targets() -> [{ ref, name, kind, r, minor, pos(out) -> out | null }], eye(out), forward(out) }
  constructor(g) { this.g = g; this.target = null; this.free = 0; this.swipe = 0; this.findT = 0; this.chosen = false; }
  get active() { return !!this.target; }
  point(out) { return this.target ? this.target.pos(out) : null; }

  // how far off the crosshair, and how far away: low is a better pick. Vehicles and soldiers only win when no robot is about.
  _best(maxAngle = Math.PI) {
    const eye = this.g.eye(new THREE.Vector3()), fwd = this.g.forward(_f);
    let best = null, bs = 1e9;
    for (const T of this.g.targets()) {
      if (!T.pos(_p)) continue;
      const dist = _d.subVectors(_p, eye).length(); if (dist > RANGE) continue;
      const ang = Math.acos(Math.max(-1, Math.min(1, _d.dot(fwd) / (dist || 1)))); if (ang > maxAngle) continue;
      const s = maxAngle < 1 ? ang : (dist + 12) * (1 + ang * 1.5) + (T.minor ? 250 : 0);
      if (s < bs) { bs = s; best = T; }
    }
    return best;
  }
  // the mouse moved this many pixels: small movements are ignored, a real swipe, or a slow steady
  // one on a trackpad, frees the camera for a moment
  look(px) { if (!this.target) return; this.swipe += px; if (this.swipe > 45) this.free = 0.45; }
  clear() { this.target = null; this.free = 0; this.swipe = 0; this.findT = 0; }

  update(dt) {
    if (!this.g.enabled()) { if (this.target) this.clear(); return; }
    const P = this.g.player, eye = this.g.eye(new THREE.Vector3());
    this.swipe = Math.max(0, this.swipe - dt * 60);
    if (this.target && (!this.target.pos(_p) || _p.distanceTo(eye) > KEEP)) { this.target = null; this.findT = 0; }
    if (!this.target) { this.findT -= dt; if (this.findT <= 0) { this.findT = 0.2; this.target = this._best(); this.chosen = false; } if (!this.target) return; }
    // a police car will do until a robot turns up, unless you swiped over to it yourself
    if (this.target.minor && !this.chosen && (this.findT -= dt) <= 0) { this.findT = 0.3; const b = this._best(); if (b && !b.minor) this.target = b; }
    if (this.free > 0) {
      this.free -= dt; if (this.free > 0) return;
      const b = this._best(0.45); if (b) { this.target = b; this.chosen = true; } // whoever you swiped over to
      this.swipe = 0;
    }
    this.target.pos(_p); _d.subVectors(_p, eye);
    const flat = Math.hypot(_d.x, _d.z);
    // very close up the angle swings wildly, so follow more gently there
    const k = 1 - Math.exp(-dt * 11 * Math.min(1, flat / 5));
    P.camYaw += wrap(Math.atan2(_d.x, _d.z) - P.camYaw) * k;
    P.camPitch += (Math.max(-1.2, Math.min(1.2, Math.atan2(_d.y, flat))) - P.camPitch) * k;
  }
}
