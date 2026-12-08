// Magnitude's size-shifting.
//   1 GIANT — grow to nine times normal size (a 17 m giant): you wade through buildings, every step shakes the
//             street and knocks cars about, punches take out whole floors, and hits barely hurt. Giants can't fly.
//   2 SHRINK — down to a fifth of normal size: slip through windows, fly fast, and most hits miss you
//             completely. Your punches still land with full-size force.
//   3 SIZE SURGE — tiny: burst back to full size in an instant, throwing everything round you away.
//             Normal: grow to giant size for one colossal punch, then back. Giant: a stamp that cracks the ground.
import * as THREE from 'three';

const _v = new THREE.Vector3(), _a = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
export const GIANT = 9, TINY = 0.2;

export class SizeShift {
  constructor(g) {
    // g: { robot(), player, fx, sfx, smash, blastAll, banner, shake, hitstop, aimDir(from), floorAt(x, z), punchImpact(p, dir, power), sonic(p) }
    this.g = g; this.k = 1; this.target = 1; this.stepT = 0; this.crushT = 0; this.surge = 0; this.wasAir = false;
  }
  get giant() { return this.k > 2.5; }
  get tiny() { return this.k < 0.5; }
  _change(t, label, sub) {
    const g = this.g, R = g.robot();
    this.target = t; R.ringK = 1;
    g.fx.wave(g.player.pos.clone().add(_v.set(0, 1, 0)), 3 + t, 0.4, new THREE.Color(3, 1.6, 0.35)); g.sfx.whoosh(); g.shake(0.2);
    g.banner(label, sub, 1);
  }
  toggleGiant() { if (this.target > 1) this._change(1, 'NORMAL SIZE', ''); else this._change(GIANT, 'GIANT', 'wade through the town · 1 again to shrink back'); }
  toggleTiny() { if (this.target < 1) this._change(1, 'NORMAL SIZE', ''); else this._change(TINY, 'SHRINK', 'tiny and hard to hit · 2 again to grow back'); }
  sizeSurge() {
    const g = this.g, pl = g.player, c = pl.pos.clone().add(_v.set(0, this.k * 1.2, 0));
    if (this.tiny) { // burst back to full size, all at once
      this.target = 1; this.k = 1; g.robot().ringK = 1;
      g.blastAll(c, 16, 50, null, 1); g.smash(c, 3, { outward: 14, up: 6, max: 900 });
      g.fx.wave(c, 16, 0.45, new THREE.Color(3, 1.6, 0.35)); g.fx.ring(pl.pos.clone(), 18); g.sfx.boom(1.4); g.shake(0.5); g.hitstop(0.06);
      g.banner('SIZE SURGE', '', 0.8);
    } else if (this.giant) { // the stamp
      const p = pl.pos.clone();
      g.smash(p.clone().add(_v.set(0, 1, 0)), 7, { outward: 20, up: 14, max: 3000 }); g.blastAll(p, 60, 60, null, 1.4);
      g.fx.wave(p.clone().add(UP), 50, 0.7, new THREE.Color(3, 1.8, 0.6)); g.fx.ring(p, 70); g.fx.addScorch?.(p, 16);
      g.sfx.boom(2); g.sfx.thunder?.(0, 1); g.shake(1); g.hitstop(0.1);
      g.banner('STAMP', '', 0.8);
    } else { // one giant punch: swell up, swing, shrink back
      this.surge = 1.1; this.surgeHit = false; this.target = 5; g.robot().ringK = 1; g.sfx.whoosh();
      g.banner('SIZE SURGE', 'one giant punch', 0.8);
    }
  }
  update(dt, active, R) {
    const g = this.g, pl = g.player;
    if (!active) { if (this.R && this.k !== 1) { this.k = this.target = 1; this.surge = 0; this.R.root.scale.setScalar(1); Object.assign(this.R.kit, this.R.base); } return; }
    this.R = R;
    if (this.surge > 0) {
      this.surge -= dt;
      if (!this.surgeHit && this.surge < 0.6) { // the swing lands where you're aiming
        this.surgeHit = true;
        const from = pl.pos.clone().add(_v.set(0, this.k * 1.5, 0)), dir = g.aimDir(from);
        g.punchImpact(from.clone().addScaledVector(dir, this.k * 1.6), dir, 4.5);
      }
      if (this.surge <= 0) this.target = 1;
    }
    // ease toward the target size (fast on the way down, a little slower growing)
    const rate = this.target > this.k ? 2.2 : 3.5;
    this.k += (this.target - this.k) * Math.min(1, dt * rate);
    if (Math.abs(this.k - this.target) < 0.002) this.k = this.target;
    R.root.scale.setScalar(this.k);
    // the kit follows the size
    const B = R.base, K = R.kit, s = Math.sqrt(this.k);
    K.walk = B.walk * (this.tiny ? 0.8 : s); K.sprint = B.sprint * (this.tiny ? 0.9 : s); K.jump = B.jump * (this.tiny ? 0.8 : s);
    K.punch = B.punch * (this.k > 1 ? 1 + (this.k - 1) * 0.45 : 1);
    K.fly = B.fly * (this.tiny ? 1.5 : 1); K.boost = B.boost * (this.tiny ? 1.3 : 1);
    K.canFly = this.k < 2.5;
    if (!K.canFly && pl.flying) pl.flying = false;
    if (!this.giant) return;
    // a giant's tread: footfalls shake everything, and the body ploughs through buildings
    const hs = Math.hypot(pl.vel.x, pl.vel.z);
    const air = !pl.grounded;
    if (this.wasAir && !air) { // landing from a jump
      g.blastAll(pl.pos.clone(), this.k * 4, 35, null, 1); g.fx.ring(pl.pos.clone(), this.k * 5); g.sfx.boom(1.6); g.shake(0.6);
      g.smash(pl.pos.clone().add(_v.set(0, 0.6, 0)), this.k * 0.45, { outward: 10, up: 8, max: 1200 });
    }
    this.wasAir = air;
    if (hs > 1.5 && !air) {
      this.stepT -= dt;
      if (this.stepT <= 0) {
        this.stepT = 0.42 * Math.sqrt(this.k / GIANT) * (this.target > 5 ? 1 : 1.3);
        const side = (this.side = -(this.side || 1));
        const fwd = _a.set(pl.vel.x, 0, pl.vel.z).normalize();
        const foot = pl.pos.clone().addScaledVector(fwd, this.k * 0.25).add(_v.set(-fwd.z * side * this.k * 0.12, 0.3, fwd.x * side * this.k * 0.12));
        g.smash(foot, this.k * 0.22, { outward: 6, up: 5, max: 500 }); g.blastAll(foot, this.k * 1.6, 14, null, 0.8);
        g.fx.ring(foot.clone().setY(g.floorAt(foot.x, foot.z) + 0.1), this.k * 0.8); g.sfx.boom(0.7); g.shake(0.18);
      }
    }
    this.crushT -= dt;
    if (this.crushT <= 0 && hs > 1) {
      this.crushT = 0.1;
      const fwd = _a.set(pl.vel.x, 0, pl.vel.z).normalize();
      for (const h of [0.35, 0.9, 1.5]) g.smash(pl.pos.clone().addScaledVector(fwd, this.k * 0.28).add(_v.set(0, this.k * h, 0)), this.k * 0.24, { vel: fwd.clone().multiplyScalar(12), inherit: 1, outward: 7, up: 3, max: 700 });
    }
  }
}
