// The town rebuilds itself. A while after a building was last hit (and once you've moved away from it), a
// crew moves in: scaffolding with green safety netting goes up round it, a tower crane swings over it, and
// the missing blocks go back course by course from the ground up, the welding sparking as they go. When
// it's whole again the scaffolding comes down and the rubble round it is cleared away. Larkfield's
// buildings get the same treatment. Hit a building mid-rebuild and the crew stops until things calm down.
import * as THREE from 'three';
import { VS } from './voxels.js?v=1798107675';

const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const IDLE = 25;      // seconds after the last hit before a crew comes
const RATE = 140;     // voxels a second
const BRATE = 10;     // big blocks a second

export class Rebuild {
  constructor(g) {
    // g: { scene, vox, fx, sfx, blocks, debris, player, onRestore(b), news(text, key), floorAt(x, z) }
    this.g = g; this.on = true; this.jobs = []; this.log = new Map(); this.hitAt = new Map(); this.time = 0;
    this.poleMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.7, roughness: 0.4 });
    this.plankMat = new THREE.MeshStandardMaterial({ color: 0xc8862e, roughness: 0.8 });
    this.netMat = new THREE.MeshStandardMaterial({ color: 0x2f9a4a, roughness: 0.9, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false });
    this.craneMat = new THREE.MeshStandardMaterial({ color: 0xe8b020, metalness: 0.5, roughness: 0.45 });
    this.box = new THREE.BoxGeometry(1, 1, 1);
  }
  // every voxel that breaks off is noted against its building
  note(i, m, mat, col) {
    const vox = this.g.vox, b = vox.bcol[i % vox.nxz]; if (!b) return;
    let L = this.log.get(b); if (!L) this.log.set(b, L = []);
    L.push({ i, m, mat, col }); this.hitAt.set(b, this.time);
  }
  noteBlocks(S) { this.hitAt.set(S, this.time); }
  reset() { for (const J of this.jobs) this._remove(J); this.jobs.length = 0; this.log.clear(); this.hitAt.clear(); }

  // ---------------------------------------------------------------- mending by hand (Claude's rays)
  // The worst damaged building within reach (near ones count for more), taken off the crews' list: { b, list (from the ground up), at }
  claim(p, reach) {
    const vox = this.g.vox; let best = null, bs = 0;
    for (const [b, L] of this.log) {
      const B = vox.buildings[b]; if (!B || this.jobs.some((J) => J.b === b) || this.time - (this.hitAt.get(b) ?? 0) < 0.3) continue;
      const x0 = vox.ox + B.x0 * VS, x1 = vox.ox + (B.x1 + 1) * VS, z0 = vox.oz + B.z0 * VS, z1 = vox.oz + (B.z1 + 1) * VS;
      const d = Math.hypot(Math.max(x0 - p.x, 0, p.x - x1), Math.max(z0 - p.z, 0, p.z - z1)); if (d >= reach) continue;
      const list = L.filter((e) => !vox.occ[e.i]); const s = list.length / (1 + d / 25); if (list.length < 10 || s <= bs) continue;
      bs = s; best = { b, list, at: new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2), hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 };
    }
    if (!best) return null;
    this.log.delete(best.b); const layer = (e) => Math.floor(e.i / vox.nxz); best.list.sort((a, c) => layer(a) - layer(c));
    return best;
  }
  giveBack(J) { this.log.set(J.b, [...(this.log.get(J.b) || []), ...J.list]); }
  put(b, e) { const vox = this.g.vox; if (vox.occ[e.i]) return; vox.restore(e.i, e.m, e.mat, e.col); this.g.onRestore?.(b); }
  clearRubble(J) { for (const it of this.g.debris.items) if (Math.abs(it.p.x - J.at.x) < J.hx + 8 && Math.abs(it.p.z - J.at.z) < J.hz + 8) it.dead = true; }

  // ---------------------------------------------------------------- scaffolding and a crane
  _rig(x0, y0, z0, x1, y1, z1) {
    const G = new THREE.Group(), g = this.g;
    const W = x1 - x0 + 2, D = z1 - z0 + 2, H = y1 - y0 + 2, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const lv = Math.max(1, Math.ceil(H / 2)), per = Math.ceil(W / 2.5) * 2 + Math.ceil(D / 2.5) * 2;
    const poles = new THREE.InstancedMesh(this.box, this.poleMat, per + lv * 4 + 8), planks = new THREE.InstancedMesh(this.box, this.plankMat, lv * 4);
    let n = 0, p = 0;
    const pole = (x, z) => poles.setMatrixAt(n++, _m.compose(_v.set(x, y0 + H / 2, z), _q.identity(), _s.set(0.12, H, 0.12)));
    for (let x = x0 - 1; x <= x1 + 1; x += 2.5) { pole(x, z0 - 1); pole(x, z1 + 1); }
    for (let z = z0 - 1; z <= z1 + 1; z += 2.5) { pole(x0 - 1, z); pole(x1 + 1, z); }
    for (let l = 1; l <= lv; l++) {
      const y = y0 + l * 2;
      for (const [px, pz, sx, sz] of [[cx, z0 - 1, W, 0.1], [cx, z1 + 1, W, 0.1], [x0 - 1, cz, 0.1, D], [x1 + 1, cz, 0.1, D]]) {
        if (n < poles.count) poles.setMatrixAt(n++, _m.compose(_v.set(px, y, pz), _q.identity(), _s.set(sx, 0.08, sz)));
        planks.setMatrixAt(p++, _m.compose(_v.set(px + (sx < 1 ? (px < cx ? -0.5 : 0.5) : 0), y - 0.05, pz + (sz < 1 ? (pz < cz ? -0.5 : 0.5) : 0)), _q.identity(), _s.set(Math.max(sx, 1), 0.06, Math.max(sz, 1))));
      }
    }
    poles.count = n; planks.count = p; poles.castShadow = planks.castShadow = true;
    G.add(poles, planks);
    // netting on all four sides
    for (const [px, pz, w, ry] of [[cx, z0 - 1.05, W, 0], [cx, z1 + 1.05, W, 0], [x0 - 1.05, cz, D, Math.PI / 2], [x1 + 1.05, cz, D, Math.PI / 2]]) {
      const net = new THREE.Mesh(new THREE.PlaneGeometry(w, H * 0.92), this.netMat); net.position.set(px, y0 + H * 0.5, pz); net.rotation.y = ry; net.userData.noOutline = true; G.add(net);
    }
    // the tower crane at a corner, its jib reaching over the building
    const MH = H + 12, crane = new THREE.Group(); crane.position.set(x1 + 5, y0, z0 - 5);
    const mast = new THREE.Mesh(this.box, this.craneMat); mast.scale.set(1.6, MH, 1.6); mast.position.y = MH / 2; mast.castShadow = true; crane.add(mast);
    const top = new THREE.Group(); top.position.y = MH; crane.add(top);
    const reach = Math.max(W, D) * 0.9 + 6;
    const jib = new THREE.Mesh(this.box, this.craneMat); jib.scale.set(reach, 1.1, 1.1); jib.position.set(reach / 2 - 4, 0.6, 0); jib.castShadow = true; top.add(jib);
    const cw = new THREE.Mesh(this.box, this.poleMat); cw.scale.set(3, 2, 2); cw.position.set(-5, 0, 0); top.add(cw);
    const cab = new THREE.Mesh(this.box, this.poleMat); cab.scale.set(2, 2, 2); cab.position.set(1, -1.4, 1.4); top.add(cab);
    const cable = new THREE.Mesh(this.box, this.poleMat); cable.scale.set(0.06, 1, 0.06); top.add(cable);
    const load = new THREE.Mesh(this.box, this.plankMat); load.scale.set(2.4, 0.6, 1.2); top.add(load);
    G.add(crane);
    G.scale.y = 0.01; G.position.y = y0 * 0.99;
    g.scene.add(G);
    return { G, crane, top, cable, load, reach, H, y0, cx, cz };
  }
  _remove(J) { this.g.scene.remove(J.rig.G); J.rig.G.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); }

  // ---------------------------------------------------------------- picking work
  _startVox(b) {
    const vox = this.g.vox, B = vox.buildings[b], L = this.log.get(b);
    // ground up: sort what's missing by height
    const list = L.filter((e) => !vox.occ[e.i]);
    const ny = vox.nx * vox.nz; list.sort((a, c) => Math.floor(a.i / ny) - Math.floor(c.i / ny));
    this.log.delete(b);
    if (list.length < 10) return null;
    const rig = this._rig(vox.ox + B.x0 * VS, 0, vox.oz + B.z0 * VS, vox.ox + (B.x1 + 1) * VS, (B.y1 + 1) * VS, vox.oz + (B.z1 + 1) * VS);
    return { kind: 'vox', b, list, k: 0, rig, t: 0, ph: 'up', acc: 0, at: new THREE.Vector3(rig.cx, 0, rig.cz) };
  }
  _startBlocks(S) {
    const list = []; for (let ci = 0; ci < S.n; ci++) if (S.slot[ci] === -1) list.push(ci);
    const rig = this._rig(S.x, S.y, S.z, S.x1, S.y1 + (S.above ? S.above.y1 - S.above.y : 0), S.z1);
    return { kind: 'blocks', S, list, k: 0, rig, t: 0, ph: 'up', acc: 0, at: new THREE.Vector3(rig.cx, S.y, rig.cz) };
  }
  _pick() {
    const g = this.g, pl = g.player.pos, vox = g.vox;
    let best = null, bn = 0;
    for (const [b, L] of this.log) {
      if (this.jobs.some((J) => J.b === b) || this.time - (this.hitAt.get(b) ?? 0) < IDLE || L.length < 30) continue;
      const B = vox.buildings[b]; if (!B) { this.log.delete(b); continue; }
      const cx = vox.ox + (B.x0 + B.x1) / 2 * VS, cz = vox.oz + (B.z0 + B.z1) / 2 * VS;
      if (Math.hypot(pl.x - cx, pl.z - cz) < 30 + (B.x1 - B.x0) * VS) continue;
      if (L.length > bn) { bn = L.length; best = b; }
    }
    if (best != null) { const J = this._startVox(best); if (J) return J; }
    // Larkfield and the Reach (the blocks: houses whose roofs sit on them are done together)
    for (const S of g.blocks?.list || []) {
      if (S.tag !== 'town2' || S.alive >= S.total || this.jobs.some((J) => J.S === S || J.S === S.on || J.S?.above === S)) continue;
      if (this.time - (this.hitAt.get(S) ?? -1e9) < IDLE || S.on) continue;
      if (Math.hypot(pl.x - (S.x + S.x1) / 2, pl.z - (S.z + S.z1) / 2) < 40) continue;
      return this._startBlocks(S);
    }
    return null;
  }

  update(dt) {
    this.time += dt;
    const g = this.g;
    if (this.on && this.jobs.length < 3 && Math.floor(this.time) !== Math.floor(this.time - dt)) { const J = this._pick(); if (J) { this.jobs.push(J); if (!this.toldOnce) { this.toldOnce = true; g.news?.('Rebuild crews move in · scaffolding goes up round the damaged buildings', 'rebuild'); } } }
    for (const J of this.jobs) this._run(J, dt);
    if (this.jobs.some((J) => J.done)) this.jobs = this.jobs.filter((J) => { if (J.done) this._remove(J); return !J.done; });
  }
  _run(J, dt) {
    const g = this.g, R = J.rig;
    J.t += dt;
    // the crane slews back and forth, lowering its load
    R.top.rotation.y = Math.sin(J.t * 0.35) * 0.9 - 0.6;
    const hy = -(R.H * 0.5 + Math.sin(J.t * 0.8) * R.H * 0.3) - 2, tr = R.reach * (0.45 + 0.25 * Math.sin(J.t * 0.5));
    R.cable.position.set(tr, hy / 2, 0); R.cable.scale.y = -hy; R.load.position.set(tr, hy, 0);
    if (J.ph === 'up') { const k = Math.min(1, J.t / 1.5); R.G.scale.y = Math.max(0.01, k); R.G.position.y = R.y0 * (1 - R.G.scale.y); if (k >= 1) { J.ph = 'build'; } return; }
    if (J.ph === 'down') { J.dt2 = (J.dt2 || 0) + dt; R.G.scale.y = Math.max(0.01, 1 - J.dt2 / 1.5); R.G.position.y = R.y0 * (1 - R.G.scale.y); if (J.dt2 >= 1.5) J.done = true; return; }
    // hit again: the crew downs tools until things calm down
    const lastHit = J.kind === 'vox' ? this.hitAt.get(J.b) : this.hitAt.get(J.S);
    if (lastHit != null && this.time - lastHit < 6) return;
    if (!this.on) return;
    J.acc += dt * (J.kind === 'vox' ? RATE : BRATE);
    let n = Math.floor(J.acc); J.acc -= n;
    const vox = g.vox;
    while (n-- > 0 && J.k < J.list.length) {
      if (J.kind === 'vox') {
        const e = J.list[J.k++]; if (vox.occ[e.i]) continue;
        vox.restore(e.i, e.m, e.mat, e.col); g.onRestore?.(J.b);
        if (Math.random() < 0.06) { const [x, y, z] = vox.decode(e.i); vox.center(x, y, z, _v); g.fx.sparks.emit(_v, _s.set((Math.random() - 0.5) * 4, 2 + Math.random() * 3, (Math.random() - 0.5) * 4), new THREE.Color(5, 4, 2), 0.5, 1, 0.02); }
      } else {
        const e = J.list[J.k++], S2 = typeof e === 'object' ? e.roof : J.S, ci = typeof e === 'object' ? e.ci : e;
        if (!g.blocks.restore(S2, ci)) continue;
        g.blocks.centre(S2, ci, _v); g.fx.sparks.emit(_v, _s.set((Math.random() - 0.5) * 4, 3, (Math.random() - 0.5) * 4), new THREE.Color(5, 4, 2), 0.5, 1, 0.02);
      }
    }
    if (J.kind === 'blocks' && J.k >= J.list.length && J.S.above && !J.roofDone) { J.roofDone = true; const A = J.S.above; for (let ci = 0; ci < A.n; ci++) if (A.slot[ci] === -1) J.list.push({ roof: A, ci }); }
    if (J.k >= J.list.length) {
      J.ph = 'down';
      // the rubble round it is carted away
      const r = Math.max(10, R.reach);
      for (const it of g.debris.items) if (Math.abs(it.p.x - J.at.x) < r && Math.abs(it.p.z - J.at.z) < r) it.dead = true;
      g.sfx.clang?.();
    }
  }
}
