// Claude takes over: an autopilot that plays the current hero on its own. It drives the same inputs a
// person would (the shared key set, the mouse buttons, camera yaw/pitch and synthetic key presses for
// powers), so every hero, power and destruction rule behaves exactly as it does by hand.
//
// It picks a target (the nearest live enemy, otherwise a random solid block of a nearby building), flies
// there, lasers and punches it, and fires the hero's powers every few seconds. When a building runs out
// of blocks it moves on to the next one.
import * as THREE from 'three';

const MOVE_KEYS = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'KeyC', 'ShiftLeft'];
// powers it never fires by itself: stop time, hold-to-aim telekinesis, decoys, portals
const SKIP = new Set(['X', 'B', 'U', 'L', '7']);

export class Autopilot {
  // ctx: { player, keys, mouse, vox, kit(), enemyPos(out) -> Vector3|null, groundH(x, z), press(code, ms), primary(down) }
  constructor(ctx) {
    this.ctx = ctx;
    this.on = false;
    this.target = new THREE.Vector3();
    this.hasTarget = false;
    this.bld = 0; this.misses = 0;
    this.retargetT = 0; this.checkT = 0; this.powerT = 3; this.punchT = 0; this.stuckT = 0;
    this.lastPos = new THREE.Vector3();
    this.status = '';
  }

  start() { this.on = true; this.hasTarget = false; this.retargetT = 0; this.powerT = 2; this.status = 'looking for a target'; }
  stop() {
    if (!this.on) return;
    this.on = false;
    const { keys, mouse, player } = this.ctx;
    for (const k of MOVE_KEYS) keys.delete(k);
    if (mouse.l) this.ctx.primary(false);
    mouse.l = mouse.r = false; player.laser = false;
  }

  // a random solid block in building b, or null when it has been levelled
  blockIn(b, out) {
    const { vox } = this.ctx; const B = vox.buildings[b];
    if (!B || B.x1 < 0) return null;
    for (let i = 0; i < 60; i++) {
      const x = B.x0 + Math.floor(Math.random() * (B.x1 - B.x0 + 1));
      const z = B.z0 + Math.floor(Math.random() * (B.z1 - B.z0 + 1));
      const y = B.y0 + Math.floor(Math.random() * Math.min(B.y1 - B.y0 + 1, 80)); // aim low-ish: brings more down
      if (vox.solid(x, y, z)) return vox.center(x, y, z, out);
    }
    return null;
  }

  pickBuilding() {
    const { vox, player } = this.ctx; const c = new THREE.Vector3(); const near = [];
    for (let b = 1; b < vox.buildings.length; b++) {
      const B = vox.buildings[b]; if (!B || B.x1 < 0) continue;
      vox.center((B.x0 + B.x1) >> 1, 0, (B.z0 + B.z1) >> 1, c);
      near.push([Math.hypot(c.x - player.pos.x, c.z - player.pos.z), b]);
    }
    near.sort((a, b) => a[0] - b[0]);
    // one of the closest few, so it roams the town instead of chewing one corner
    for (let tries = 0; tries < 12 && near.length; tries++) {
      const pick = near[Math.floor(Math.random() * Math.min(near.length, 8))];
      if (pick[1] === this.bld && near.length > 1) continue;
      if (this.blockIn(pick[1], this.target)) { this.bld = pick[1]; this.hasTarget = true; this.misses = 0; this.status = 'wrecking a building'; return; }
    }
    this.hasTarget = false; this.status = 'nothing left standing';
  }

  update(dt) {
    if (!this.on) return;
    const { player, keys, mouse, kit } = this.ctx;
    const K = kit();

    // ---- choose what to hit
    this.retargetT -= dt; this.checkT -= dt;
    const foe = this.ctx.enemyPos(new THREE.Vector3());
    if (foe) { this.target.copy(foe); this.hasTarget = true; this.status = 'fighting'; }
    else if (!this.hasTarget || this.retargetT <= 0) { this.pickBuilding(); this.retargetT = 9 + Math.random() * 6; }
    else if (this.checkT <= 0) {
      // the block it was cutting is gone: find another in the same building, or move on
      this.checkT = 0.5;
      const { vox } = this.ctx;
      if (!vox.solidAt(this.target.x, this.target.y, this.target.z)) {
        if (this.blockIn(this.bld, this.target)) { if (++this.misses > 14) { this.pickBuilding(); this.retargetT = 9 + Math.random() * 6; } }
        else { this.pickBuilding(); this.retargetT = 9 + Math.random() * 6; }
      }
    }
    for (const k of MOVE_KEYS) keys.delete(k);
    if (!this.hasTarget) { mouse.r = false; return; }

    // ---- face it (smoothly, like a person turning the mouse)
    const eye = new THREE.Vector3(player.pos.x, player.pos.y + 1.6, player.pos.z);
    const d = new THREE.Vector3().subVectors(this.target, eye);
    const dist = d.length(), flat = Math.hypot(d.x, d.z);
    const wantYaw = Math.atan2(d.x, d.z), wantPitch = Math.max(-1.4, Math.min(1.4, Math.atan2(d.y, flat)));
    let dy = wantYaw - player.camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const turn = Math.min(1, dt * 5);
    player.camYaw += dy * turn;
    player.camPitch += (wantPitch - player.camPitch) * turn;
    const facing = Math.abs(dy) < 0.35;

    // ---- get there: fly when the hero can, boost on long runs (a fast flyer smashes straight through walls)
    if (K.canFly && !player.flying) this.ctx.press('KeyF', 60);
    if (dist > 14) keys.add('KeyW');
    else if (dist < 6) keys.add('KeyS');
    if (dist > 45 && facing) keys.add('ShiftLeft');
    if (player.flying) {
      const wantY = this.target.y + (dist > 30 ? 6 : 1.5);
      if (player.pos.y < wantY - 1) keys.add('Space'); else if (player.pos.y > wantY + 2) keys.add('KeyC');
    } else if (player.grounded && this.stuckT > 0.8) { this.ctx.press('Space', 80); this.stuckT = 0; }
    if (player.pos.distanceTo(this.lastPos) < dt * 1.5 && dist > 14) this.stuckT += dt; else this.stuckT = 0;
    this.lastPos.copy(player.pos);
    if (Math.random() < dt * 0.25) keys.add(Math.random() < 0.5 ? 'KeyA' : 'KeyD'); // a little strafe

    // ---- hit it: laser eyes in range, charged punches up close
    mouse.r = facing && dist < 60;
    this.punchT -= dt;
    if (facing && dist < 12) {
      if (!mouse.l && this.punchT <= 0) { mouse.l = true; this.ctx.primary(true); this.punchT = 0.4 + Math.random() * 0.8; }
      else if (mouse.l && this.punchT <= 0) { mouse.l = false; this.ctx.primary(false); this.punchT = 0.25; }
    } else if (mouse.l) { mouse.l = false; this.ctx.primary(false); }

    // ---- powers every few seconds, chosen from the hero's own kit
    this.powerT -= dt;
    if (this.powerT <= 0 && facing && dist < 80) {
      const kitKeys = (K.hud || []).map(([k]) => k).filter((k) => !SKIP.has(k) && (!K.allowed || /^[0-9]$/.test(k) || K.allowed.has('Key' + k)));
      if (kitKeys.length) {
        const k = kitKeys[Math.floor(Math.random() * kitKeys.length)];
        this.ctx.press(/^[0-9]$/.test(k) ? 'Digit' + k : 'Key' + k, 250);
        this.status = 'using a power';
      }
      this.powerT = 3 + Math.random() * 4;
    }
  }
}
