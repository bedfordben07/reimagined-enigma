// Structural collapse. When a building loses a storey, everything above it breaks off as ONE rigid piece:
// it tips over the blocks that are left (the hinge), swings down, crushes through anything in its way and
// shatters into rubble when it hits the ground.
import * as THREE from 'three';
import { VS } from './voxels.js?v=1798060951';

const G = 20;
const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);

export class Collapses {
  constructor(g) {
    // g: { scene, vox, matDefs, smash, spawnPiece, blastAll, fx, sfx, onImpact(p, size), onCrush(p), hitThings(p, r, vel), debrisRoom() }
    this.g = g; this.list = [];
    this.geo = new THREE.BoxGeometry(VS, VS, VS);
  }

  clear() { for (const C of this.list) this._dispose(C); this.list.length = 0; }
  _dispose(C) { this.g.scene.remove(C.group); for (const m of C.meshes) { m.geometry.dispose(); m.dispose(); } }

  // cells: [{x,y,z,m,color}] already removed from the voxel world; info.hinge: world points it pivots on
  add(cells, info, hint, opts = {}) {
    const { vox, matDefs } = this.g;
    if (!cells.length) return;
    // centre of mass and the hinge
    const com = new THREE.Vector3(), p = new THREE.Vector3();
    for (const c of cells) com.add(vox.center(c.x, c.y, c.z, p));
    com.divideScalar(cells.length);
    let pivot, lean, axis = null, hingeY = 0;
    if (info.hinge.length) {
      const hc = new THREE.Vector3(); for (const h of info.hinge) hc.add(h); hc.divideScalar(info.hinge.length);
      hingeY = hc.y;
      // lean away from what's left holding it up (toward the gutted side), or away from the last big hit
      lean = _v.subVectors(com, hc).setY(0);
      if (lean.length() < 0.6 && hint) lean.subVectors(hc, hint).setY(0);
      if (lean.lengthSq() < 1e-4) lean.set(Math.random() - 0.5, 0, Math.random() - 0.5);
      lean = lean.normalize().clone();
      // the edge of the hinge furthest toward the lean
      let best = -1e9; for (const h of info.hinge) best = Math.max(best, _a.subVectors(h, hc).dot(lean));
      pivot = hc.clone().addScaledVector(lean, best + VS * 0.5); pivot.y = hc.y - VS * 0.5;
      axis = new THREE.Vector3().crossVectors(UP, lean).normalize();
    } else { pivot = com.clone(); lean = new THREE.Vector3(); }
    // instanced meshes per material, positioned relative to the pivot
    const byM = new Map();
    for (const c of cells) { let l = byM.get(c.m); if (!l) byM.set(c.m, (l = [])); l.push(c); }
    const here = new Map(cells.map((c) => [vox.idx(c.x, c.y, c.z), c.m])), at = (i) => here.get(i); // for the bevels
    const group = new THREE.Group(); group.position.copy(pivot);
    const meshes = [];
    for (const [m, l] of byM) {
      const def = matDefs[m]; if (!def) continue;
      const geo = this.geo.clone();
      if (!def.plain) geo.setAttribute('aBlk', new THREE.InstancedBufferAttribute(Float32Array.from(l, (c) => vox.openFaces(c.x, c.y, c.z, at)), 1));
      const mesh = new THREE.InstancedMesh(geo, def.material, l.length);
      mesh.castShadow = true; mesh.receiveShadow = true;
      l.forEach((c, k) => { vox.center(c.x, c.y, c.z, p).sub(pivot); _m.makeTranslation(p.x, p.y, p.z); mesh.setMatrixAt(k, _m); mesh.setColorAt(k, c.color); });
      mesh.computeBoundingSphere(); mesh.frustumCulled = false;
      group.add(mesh); meshes.push(mesh);
    }
    this.g.scene.add(group);
    // collision probes: the outer blocks (bounding extremes) plus a random spread
    const local = cells.map((c) => vox.center(c.x, c.y, c.z, new THREE.Vector3()).sub(pivot));
    const probes = [];
    const ext = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [1, 1, 0], [-1, 1, 0], [0, 1, 1], [0, 1, -1], [1, -1, 1], [-1, -1, -1], [1, -1, -1], [-1, -1, 1]];
    for (const e of ext) { _a.set(...e); let bi = 0, bv = -1e9; local.forEach((l, k) => { const d = l.dot(_a); if (d > bv) { bv = d; bi = k; } }); probes.push(local[bi]); }
    for (let k = 0; k < 40; k++) probes.push(local[Math.floor(Math.random() * local.length)]);
    const height = Math.max(3, com.y - pivot.y);
    const off = _a.subVectors(com, pivot);
    const C = {
      cells, local, group, meshes, probes, pivot, axis, lean, com: off.clone(),
      phase: axis ? 'tip' : 'fall', theta: 0, omega: 0.05, height,
      theta0: Math.max(0.04, Math.atan2(off.clone().setY(0).dot(lean), height)),
      v: new THREE.Vector3(), w: new THREE.Vector3((Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.3), t: 0, crushT: 0, hingeY,
      size: cells.length, grace: opts.grace || 0, quiet: !!opts.quiet,
    };
    if (opts.v) C.v.copy(opts.v);
    if (opts.w) C.w.copy(opts.w);
    this.list.push(C);
    if (!C.quiet) { this.g.sfx.creak?.(Math.min(1, cells.length / 3000)); this.g.onStart?.(C); }
    return C;
  }

  // move the hinge to world point wp without moving the piece
  _repivot(C, wp) {
    const shift = _a.subVectors(wp, C.group.position).applyQuaternion(_q.copy(C.group.quaternion).invert()).clone();
    for (const l of C.local) l.sub(shift);
    C.com.sub(shift);
    for (const m of C.meshes) { for (let k = 0; k < m.count; k++) { m.getMatrixAt(k, _m); _m.elements[12] -= shift.x; _m.elements[13] -= shift.y; _m.elements[14] -= shift.z; m.setMatrixAt(k, _m); } m.instanceMatrix.needsUpdate = true; }
    C.group.position.copy(wp);
  }

  // world position of a point given in the piece's local frame
  _world(C, l, out) { return out.copy(l).applyQuaternion(C.group.quaternion).add(C.group.position); }

  update(dt) {
    this.crushBudget = 14; // smashes through other buildings per frame, shared by every falling piece
    for (const C of this.list) this._step(C, Math.min(dt, 1 / 30));
    for (const C of this.list) if (C.done) this._dispose(C);
    this.list = this.list.filter((C) => !C.done);
  }

  _step(C, dt) {
    const g = this.g; C.t += dt;
    if (C.phase === 'tip') {
      // a slab on its edge: the further its centre of mass leans past the hinge, the harder it goes over
      // (always a little: once a storey goes, it's coming down)
      const r = _a.copy(C.com).applyQuaternion(C.group.quaternion), rl = Math.max(3, r.length());
      const phi = Math.atan2(r.x * C.lean.x + r.z * C.lean.z, r.y);
      C.omega += (1.5 * G / rl) * Math.sin(Math.max(0.14, phi)) * dt; C.theta += C.omega * dt;
      // the hinge storey crumbles under it, so it sinks a little as it goes (until it's resting on the ground)
      if (!C.grounded) C.group.position.y -= dt * (0.6 + C.theta * 2);
      C.group.quaternion.setFromAxisAngle(C.axis, C.theta);
      if (Math.random() < dt * 30) g.fx.dust.emit(_v.copy(C.pivot).add(_a.set((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4)), _a.set(0, 1, 0), new THREE.Color(0.5, 0.48, 0.44), 2.5, 2.5, 1.5, 0.4);
      // past ~45 degrees it comes away from the hinge entirely and falls free, keeping its swing
      if (C.theta > 0.75 || C.t > 6) {
        C.phase = 'fall';
        C.w.copy(C.axis).multiplyScalar(C.omega);
        const r = _a.copy(C.com).applyQuaternion(C.group.quaternion).clone();
        C.v.crossVectors(C.w, r);
        // re-centre on the centre of mass so it spins about that from now on
        this._repivot(C, r.add(C.group.position));
      }
    } else {
      C.v.y -= G * dt;
      C.group.position.addScaledVector(C.v, dt);
      const wl = C.w.length(); if (wl > 1e-5) { _q.setFromAxisAngle(_a.copy(C.w).divideScalar(wl), wl * dt); C.group.quaternion.premultiply(_q); }
    }
    // probes: crush through other buildings, and shatter on the ground
    let ground = null, crushes = 0;
    const speed = C.phase === 'tip' ? C.omega * C.height : C.v.length();
    for (let pi = 0; pi < C.probes.length; pi++) {
      const l = C.probes[pi], p = this._world(C, l, _v), fl = g.floorAt ? g.floorAt(p.x, p.z) : 0;
      if (p.y < fl + 0.3) {
        // while it's still tipping, touching the ground just moves the hinge out to that edge and it keeps going over
        if (C.phase === 'tip' && C.theta < 0.75) {
          const ahead = (p.x - C.group.position.x) * C.lean.x + (p.z - C.group.position.z) * C.lean.z;
          if (ahead > 0.3) { this._repivot(C, p.clone().setY(fl + 0.3)); C.grounded = true; C.omega *= 0.8; g.smash(p.clone().setY(0.6), 2, { outward: 5, up: 3 }); g.sfx.crumble?.(200); }
          continue;
        }
        if (C.t < C.grace) continue;
        ground = p.clone(); break;
      }
      if (C.t > 0.25 && crushes < 2 && this.crushBudget > 0 && g.vox.solidAt(p.x, p.y, p.z)) {
        crushes++; this.crushBudget--;
        g.smash(p.clone(), 1.4 + Math.min(1.6, speed * 0.08), { outward: 4 + speed * 0.3, up: 2, noDust: Math.random() < 0.5 });
        if (C.phase === 'fall') C.v.multiplyScalar(0.96); else C.omega *= 0.97;
      }
      if (speed > 4 && pi % 3 === 0) g.hitThings?.(p, 2.2, _a.set(C.lean.x * speed, -speed * 0.5, C.lean.z * speed));
    }
    if (ground || C.t > 10) this._shatter(C, ground || C.group.position.clone());
  }

  _shatter(C, at) {
    const g = this.g; C.done = true;
    const vel = new THREE.Vector3(), p = new THREE.Vector3(), r = new THREE.Vector3();
    const room = g.debrisRoom ? g.debrisRoom() : 2000;
    const every = Math.max(1, Math.ceil(C.cells.length / Math.max(400, room)));
    const w = C.phase === 'tip' ? C.axis.clone().multiplyScalar(C.omega) : C.w;
    const lin = C.phase === 'tip' ? new THREE.Vector3() : C.v;
    let n = 0;
    for (let k = 0; k < C.cells.length; k++) {
      this._world(C, C.local[k], p);
      { const fl = g.floorAt ? g.floorAt(p.x, p.z) : 0; if (p.y < fl + 0.25) p.y = fl + 0.3; }
      if (k % every) { if (k % (every * 25) === 0) g.fx.dust.emit(p, _a.set(0, 3, 0), new THREE.Color(0.55, 0.52, 0.48), 4, 4, 2.2, 0.45); continue; }
      r.subVectors(p, C.group.position);
      vel.crossVectors(w, r).add(lin).multiplyScalar(0.45).add(_a.set((Math.random() - 0.5) * 6, Math.random() * 5, (Math.random() - 0.5) * 6));
      if (vel.y < -12) vel.y = -12 * Math.random();
      g.spawnPiece(C.cells[k], p, vel); n++;
    }
    // a heavy ground impact along the piece's footprint
    const k = Math.min(1, C.cells.length / 4000);
    g.smash(at.clone().setY(Math.max(0.5, at.y)), 2 + 3 * k, { outward: 10, up: 6 });
    g.blastAll(at, 10 + 22 * k, 20 + 20 * k, null, 0.6);
    g.fx.wave(at, 12 + 26 * k, 0.6, new THREE.Color(0.6, 0.55, 0.5));
    for (let i = 0; i < 24; i++) g.fx.dust.emit(_v.copy(at).add(_a.set((Math.random() - 0.5) * 16 * (0.5 + k), 0.5, (Math.random() - 0.5) * 16 * (0.5 + k))), _a.set((Math.random() - 0.5) * 12, 3 + Math.random() * 6, (Math.random() - 0.5) * 12), new THREE.Color(0.55, 0.52, 0.48), 6 + 6 * k, 5, 3, 0.5);
    g.onImpact?.(at, C.cells.length);
  }
}
