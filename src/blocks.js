// Breakable block structures for everything outside the voxel town: the dark-twin towers of the Umbral
// Reach (and the city hanging upside down over it), the second town out on the map, the orbital station.
// They are built from big blocks (2–4 m) instead of the town's 0.5 m voxels, so whole districts stay cheap.
// Anything that calls smash() breaks them. After every break the structure checks what still connects to its
// anchor (the ground, the sky for the hanging city, the core for the station); whatever doesn't comes away
// as one rigid chunk that falls (or drifts, in orbit) and bursts into rubble where it lands.
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _c = new THREE.Color(), _v = new THREE.Vector3(), _a = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const BOX = new THREE.BoxGeometry(1, 1, 1);

// A building finish with a window grid laid out in world space, so windows line up across blocks.
// lit: a uniform {value} 0..1 for how many windows glow (night), or a number for always.
export function facadeMaterial({ roughness = 0.8, metalness = 0.1, cell = [2, 2.6], glow = [1.6, 1.2, 0.8], dark = [0.08, 0.1, 0.13], lit = 0.6, litShare = 0.45, envMapIntensity = 0.6, lancet = false } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness, metalness, envMapIntensity });
  const uLit = typeof lit === 'object' ? lit : { value: lit };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uLit = uLit;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvec4 wp4b = modelMatrix * instanceMatrix * vec4(transformed, 1.0); vWP = wp4b.xyz; vWN = normalize(mat3(modelMatrix * instanceMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform float uLit;\nfloat h21b(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float sideB = step(abs(vWN.y), 0.5);
        float uB = abs(vWN.x) > 0.5 ? vWP.z : vWP.x;
        vec2 cellB = vec2(uB / ${cell[0].toFixed(2)}, vWP.y / ${cell[1].toFixed(2)});
        vec2 fB = fract(cellB);
        float winB = sideB * ${lancet ? 'step(abs(fB.x - 0.5), 0.23) * step(0.14, fB.y) * step(fB.y, 0.86 - 2.8 * (fB.x - 0.5) * (fB.x - 0.5))' : 'step(0.2, fB.x) * step(fB.x, 0.8) * step(0.25, fB.y) * step(fB.y, 0.8)'};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${dark.map((x) => x.toFixed(3)).join(',')}), winB * 0.85);
        float litB = step(1.0 - ${litShare.toFixed(2)}, h21b(floor(cellB) + floor(vWP.xz / 9.0)));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += winB * litB * uLit * vec3(${glow.map((x) => x.toFixed(3)).join(',')});`);
  };
  mat.customProgramCacheKey = () => 'facade' + cell.join() + glow.join() + dark.join() + litShare + lancet;
  return { mat, uLit };
}

export class BlockWorks {
  constructor(g) {
    // g: { scene, fx, sfx, debris, floorAt(x, z), hitThings(p, r, vel), onImpact(at, n, S), onBreak(n, at, S), shake(k) }
    this.g = g;
    this.styles = new Map(); this.list = []; this.chunks = [];
    this.grid = new Map(); this.G = 96;
    this.dirtyQ = new Set();
    this.built = false;
  }
  // a look for blocks: its material, which debris material its rubble uses, its dust colour, where it's drawn
  style(name, o) { this.styles.set(name, { name, ...o, parent: o.parent || this.g.scene, n: 0, mesh: null, own: null }); }

  // a structure: a nx × ny × nz grid of s-metre blocks whose low corner is at (x, y, z).
  // fill(i, j, k) returns a colour (THREE.Color or hex) for a block, or null for empty.
  // anchor: 'ground' (stands up), 'ceiling' (hangs down) or 'core' (in orbit: holds to its middle)
  add(o) {
    const S = { anchor: 'ground', tag: '', space: false, ...o };
    S.n = S.nx * S.ny * S.nz;
    S.slot = new Int32Array(S.n).fill(-2);  // -2 never a block, -1 broken off, >= 0 its instance slot
    S.col = new Float32Array(S.n * 3);
    S.x1 = S.x + S.nx * S.s; S.y1 = S.y + S.ny * S.s; S.z1 = S.z + S.nz * S.s;
    S.alive = 0; S.total = 0; S.lastHit = -1e9; S.id = this.list.length;
    const st = this.styles.get(S.style);
    for (let j = 0; j < S.ny; j++) for (let k = 0; k < S.nz; k++) for (let i = 0; i < S.nx; i++) {
      const c = S.fill(i, j, k); if (c == null) continue;
      const ci = this.ci(S, i, j, k);
      _c.set(c); S.col[ci * 3] = _c.r; S.col[ci * 3 + 1] = _c.g; S.col[ci * 3 + 2] = _c.b;
      S.slot[ci] = -1; S.total++; st.n++;
    }
    delete S.fill;
    if (S.on) S.on.above = S;
    this.list.push(S);
    // spatial grid of structures, for collisions
    for (let gx = Math.floor(S.x / this.G); gx <= Math.floor(S.x1 / this.G); gx++) for (let gz = Math.floor(S.z / this.G); gz <= Math.floor(S.z1 / this.G); gz++) {
      const key = gx * 100003 + gz; let a = this.grid.get(key); if (!a) this.grid.set(key, a = []); a.push(S);
    }
    return S;
  }
  ci(S, i, j, k) { return (j * S.nz + k) * S.nx + i; }
  cell(S, ci) { const i = ci % S.nx, t = (ci - i) / S.nx, k = t % S.nz, j = (t - k) / S.nz; return [i, j, k]; }
  centre(S, ci, out) { const [i, j, k] = this.cell(S, ci); return out.set(S.x + (i + 0.5) * S.s, S.y + (j + 0.5) * S.s, S.z + (k + 0.5) * S.s); }

  // make the instanced meshes (call once after adding everything)
  build() {
    for (const st of this.styles.values()) {
      if (!st.n) continue;
      const mesh = new THREE.InstancedMesh(BOX, st.material, st.n);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(st.n * 3), 3);
      mesh.count = 0; mesh.castShadow = st.shadow !== false; mesh.receiveShadow = true;
      st.mesh = mesh; st.ownS = new Int32Array(st.n); st.ownC = new Int32Array(st.n);
      st.parent.add(mesh);
    }
    for (const S of this.list) for (let ci = 0; ci < S.n; ci++) if (S.slot[ci] === -1) this._put(S, ci);
    for (const st of this.styles.values()) if (st.mesh) { st.mesh.computeBoundingSphere(); st.mesh.computeBoundingBox?.(); }
    this.built = true;
  }
  _put(S, ci) {
    const st = this.styles.get(S.style), mesh = st.mesh, s = mesh.count;
    this.centre(S, ci, _v); _m.makeScale(S.s, S.s, S.s).setPosition(_v);
    mesh.setMatrixAt(s, _m); mesh.instanceColor.setXYZ(s, S.col[ci * 3], S.col[ci * 3 + 1], S.col[ci * 3 + 2]);
    st.ownS[s] = S.id; st.ownC[s] = ci; S.slot[ci] = s; mesh.count = s + 1; S.alive++;
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
  }
  _take(S, ci) {
    const st = this.styles.get(S.style), mesh = st.mesh, s = S.slot[ci], last = mesh.count - 1;
    if (s < 0) return false;
    if (s !== last) {
      const a = mesh.instanceMatrix.array, c = mesh.instanceColor.array;
      for (let q = 0; q < 16; q++) a[s * 16 + q] = a[last * 16 + q];
      for (let q = 0; q < 3; q++) c[s * 3 + q] = c[last * 3 + q];
      const os = st.ownS[last], oc = st.ownC[last]; st.ownS[s] = os; st.ownC[s] = oc; this.list[os].slot[oc] = s;
    }
    mesh.count = last; S.slot[ci] = -1; S.alive--;
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    return true;
  }
  // put a broken block back (the rebuild crews)
  restore(S, ci) { if (S.slot[ci] !== -1) return false; this._put(S, ci); return true; }

  // the solid block (if any) at a point: { S, ci, box: [x0, y0, z0, x1, y1, z1] }
  at(p) {
    const a = this.grid.get(Math.floor(p.x / this.G) * 100003 + Math.floor(p.z / this.G)); if (!a) return null;
    for (const S of a) {
      if (p.x < S.x || p.x >= S.x1 || p.y < S.y || p.y >= S.y1 || p.z < S.z || p.z >= S.z1 || !S.alive || S.hidden?.()) continue;
      const i = Math.floor((p.x - S.x) / S.s), j = Math.floor((p.y - S.y) / S.s), k = Math.floor((p.z - S.z) / S.s), ci = this.ci(S, i, j, k);
      if (S.slot[ci] >= 0) return { S, ci, box: [S.x + i * S.s, S.y + j * S.s, S.z + k * S.s, S.x + (i + 1) * S.s, S.y + (j + 1) * S.s, S.z + (k + 1) * S.s] };
    }
    return null;
  }

  // first solid block along a ray: { t, S } or null
  raycast(o, d, maxT) {
    let best = null;
    for (const S of this.list) {
      if (!S.alive || S.hidden?.()) continue;
      // slab test against the structure's box
      let t0 = 0, t1 = best ? best.t : maxT;
      for (const [oo, dd, lo, hi] of [[o.x, d.x, S.x, S.x1], [o.y, d.y, S.y, S.y1], [o.z, d.z, S.z, S.z1]]) {
        if (Math.abs(dd) < 1e-9) { if (oo < lo || oo > hi) { t0 = 1; t1 = 0; break; } continue; }
        let a = (lo - oo) / dd, b = (hi - oo) / dd; if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) break;
      }
      if (t0 > t1) continue;
      const step = S.s * 0.3;
      for (let t = t0; t <= t1; t += step) {
        const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
        const i = Math.floor((x - S.x) / S.s), j = Math.floor((y - S.y) / S.s), k = Math.floor((z - S.z) / S.s);
        if (i < 0 || j < 0 || k < 0 || i >= S.nx || j >= S.ny || k >= S.nz) continue;
        if (S.slot[this.ci(S, i, j, k)] >= 0) { best = { t, S }; break; }
      }
    }
    return best;
  }

  // break every block a sphere reaches; returns how many went
  smash(c, r, o = {}) {
    if (!this.built) return 0;
    const g = this.g, max = o.max ?? 400;
    let n = 0, pieces = 0;
    for (const S of this.list) {
      if (!S.alive || c.x + r < S.x || c.x - r > S.x1 || c.y + r < S.y || c.y - r > S.y1 || c.z + r < S.z || c.z - r > S.z1 || S.hidden?.()) continue;
      const s = S.s, st = this.styles.get(S.style);
      const i0 = Math.max(0, Math.floor((c.x - r - S.x) / s)), i1 = Math.min(S.nx - 1, Math.floor((c.x + r - S.x) / s));
      const j0 = Math.max(0, Math.floor((c.y - r - S.y) / s)), j1 = Math.min(S.ny - 1, Math.floor((c.y + r - S.y) / s));
      const k0 = Math.max(0, Math.floor((c.z - r - S.z) / s)), k1 = Math.min(S.nz - 1, Math.floor((c.z + r - S.z) / s));
      let hit = 0;
      for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
        const ci = this.ci(S, i, j, k); if (S.slot[ci] < 0) continue;
        // distance from the centre of the blast to the block (not its middle: a fist-sized hit still takes a 4 m block)
        const bx = S.x + i * s, by = S.y + j * s, bz = S.z + k * s;
        const dx = Math.max(bx - c.x, 0, c.x - bx - s), dy = Math.max(by - c.y, 0, c.y - by - s), dz = Math.max(bz - c.z, 0, c.z - bz - s);
        const rr = r * (0.75 + Math.random() * 0.4);
        if (dx * dx + dy * dy + dz * dz > rr * rr) continue;
        this._take(S, ci); hit++; n++;
        this.centre(S, ci, _v); _c.setRGB(S.col[ci * 3], S.col[ci * 3 + 1], S.col[ci * 3 + 2]);
        if (pieces < 90) {
          const k2 = s >= 3 ? 2 : 1;
          for (let q = 0; q < k2; q++) {
            _a.subVectors(_v, c).normalize().multiplyScalar((o.outward ?? 6) * (0.4 + Math.random()));
            _a.y += (o.up ?? 3) * Math.random(); if (o.vel) _a.addScaledVector(o.vel, (o.inherit ?? 0.5) * (0.4 + Math.random() * 0.6));
            if (S.space) _a.y *= 0.3;
            g.debris.spawn(_v.clone().add(_s.set((Math.random() - 0.5) * s * 0.5, (Math.random() - 0.5) * s * 0.5, (Math.random() - 0.5) * s * 0.5)), _a, st.debrisMat, _c, s * (0.38 + Math.random() * 0.2));
            pieces++;
          }
        }
        if (n % 2 === 0 && !o.noDust) g.fx.dust.emit(_v, _a.set((Math.random() - 0.5) * 4, 1 + Math.random() * 2, (Math.random() - 0.5) * 4), _c.set(st.dust), s * 0.9, s * 1.2 + Math.random() * 2, 1.6, 0.5);
        if (n >= max) break;
      }
      if (hit) { S.lastHit = performance.now(); this.dirtyQ.add(S); g.onBreak?.(hit, c, S); }
      if (n >= max) break;
    }
    if (n) { g.sfx.crumble(Math.min(600, n * 6)); }
    return n;
  }

  // what's no longer held up comes away in one piece
  _support(S) {
    const keep = new Uint8Array(S.n), stack = [];
    const seed = (ci) => { if (S.slot[ci] >= 0 && !keep[ci]) { keep[ci] = 1; stack.push(ci); } };
    // a roof sitting on its walls (S.on, same footprint) is held only where the wall below it still stands
    if (S.anchor === 'ground') { for (let k = 0; k < S.nz; k++) for (let i = 0; i < S.nx; i++) if (!S.on || S.on.slot[this.ci(S.on, i, S.on.ny - 1, k)] >= 0) seed(this.ci(S, i, 0, k)); }
    else if (S.anchor === 'ceiling') { for (let k = 0; k < S.nz; k++) for (let i = 0; i < S.nx; i++) seed(this.ci(S, i, S.ny - 1, k)); }
    else for (const ci of S.core || [this.ci(S, S.nx >> 1, S.ny >> 1, S.nz >> 1)]) seed(ci);
    while (stack.length) {
      const ci = stack.pop(), [i, j, k] = this.cell(S, ci);
      if (i > 0) seed(ci - 1); if (i < S.nx - 1) seed(ci + 1);
      if (k > 0) seed(ci - S.nx); if (k < S.nz - 1) seed(ci + S.nx);
      if (j > 0) seed(ci - S.nx * S.nz); if (j < S.ny - 1) seed(ci + S.nx * S.nz);
    }
    const loose = [];
    for (let ci = 0; ci < S.n; ci++) if (S.slot[ci] >= 0 && !keep[ci]) loose.push(ci);
    if (S.above) this.dirtyQ.add(S.above);
    if (loose.length) this._detach(S, loose);
  }
  _detach(S, cells) {
    const g = this.g, st = this.styles.get(S.style), s = S.s;
    // a few loose blocks just tumble off as rubble
    if (cells.length < 5) {
      for (const ci of cells) { this.centre(S, ci, _v); _c.setRGB(S.col[ci * 3], S.col[ci * 3 + 1], S.col[ci * 3 + 2]); this._take(S, ci); g.debris.spawn(_v, _a.set((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2), st.debrisMat, _c, s * 0.8); }
      return;
    }
    const cen = new THREE.Vector3(); let lo = Infinity, hi = -Infinity;
    for (const ci of cells) { this.centre(S, ci, _v); cen.add(_v); lo = Math.min(lo, _v.y); hi = Math.max(hi, _v.y); }
    cen.divideScalar(cells.length);
    const im = new THREE.InstancedMesh(BOX, st.material, cells.length);
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cells.length * 3), 3);
    const parts = [];
    cells.forEach((ci, q) => {
      this.centre(S, ci, _v).sub(cen);
      im.setMatrixAt(q, _m.makeScale(s, s, s).setPosition(_v)); im.instanceColor.setXYZ(q, S.col[ci * 3], S.col[ci * 3 + 1], S.col[ci * 3 + 2]);
      parts.push({ lp: _v.clone(), r: S.col[ci * 3], gg: S.col[ci * 3 + 1], b: S.col[ci * 3 + 2] });
      this._take(S, ci);
    });
    im.castShadow = true; im.receiveShadow = true;
    const grp = new THREE.Group(); grp.position.copy(cen); grp.add(im); st.parent.add(grp);
    // it tips toward the side that lost the most
    const tilt = new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize();
    const up = S.anchor === 'ceiling' ? -1 : 1;
    this.chunks.push({
      S, st, grp, im, parts, s, t: 0, v: new THREE.Vector3(0, S.space ? 0 : -2, 0), axis: tilt, w: S.space ? 0.05 : 0.08, half: (hi - lo) / 2 + s / 2,
      grav: S.space ? 0 : -26, drift: S.space ? new THREE.Vector3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 6) : null, up, hitT: 0,
    });
    g.onDetach?.(cells.length, cen, S);
  }

  update(dt) {
    if (!this.built) return;
    // support checks (a few structures a frame)
    let budget = 4;
    for (const S of this.dirtyQ) { this.dirtyQ.delete(S); this._support(S); if (--budget <= 0) break; }
    const g = this.g;
    for (const C of this.chunks) {
      C.t += dt;
      if (C.drift) { // in orbit: it drifts away, slowly turning, and burns up after a while
        C.v.lerp(C.drift, Math.min(1, dt * 0.8)); C.grp.position.addScaledVector(C.v, dt); C.grp.rotateOnWorldAxis(C.axis, C.w * dt);
        if (C.t > 40) C.dead = true;
        continue;
      }
      C.v.y += C.grav * dt; C.w = Math.min(0.9, C.w + dt * 0.25);
      C.grp.position.addScaledVector(C.v, dt); C.grp.rotateOnWorldAxis(C.axis, C.w * dt);
      const bottom = _v.copy(C.grp.position); bottom.y -= C.half * 0.85;
      // it crashes down through anything in the way
      if ((C.hitT -= dt) <= 0) {
        C.hitT = 0.08;
        if (this.at(bottom)) { this.smash(bottom, C.s * 2.2, { vel: C.v, inherit: 0.3, outward: 8, up: 2, max: 60 }); C.v.multiplyScalar(0.8); }
        g.hitThings?.(bottom, C.s * 2 + C.half * 0.3, C.v);
      }
      if (bottom.y <= g.floorAt(bottom.x, bottom.z)) this._shatter(C);
      else if (C.t > 30) C.dead = true;
    }
    if (this.chunks.some((C) => C.dead)) this.chunks = this.chunks.filter((C) => { if (C.dead) { C.grp.parent?.remove(C.grp); C.im.dispose(); } return !C.dead; });
  }
  _shatter(C) {
    const g = this.g; C.dead = true;
    C.grp.updateMatrixWorld(true);
    const at = C.grp.position.clone(); at.y = g.floorAt(at.x, at.z);
    const n = C.parts.length, every = Math.max(1, Math.ceil(n / 220)), sp = Math.min(40, C.v.length());
    C.parts.forEach((P, q) => {
      if (q % every) return;
      _v.copy(P.lp).applyMatrix4(C.grp.matrixWorld);
      _a.subVectors(_v, at).setY(0).normalize().multiplyScalar(4 + Math.random() * sp * 0.4); _a.y = 3 + Math.random() * sp * 0.25;
      _c.setRGB(P.r, P.gg, P.b);
      g.debris.spawn(_v, _a, C.st.debrisMat, _c, C.s * (0.4 + Math.random() * 0.25));
      if (q % (every * 5) === 0) g.fx.dust.emit(_v, _a.multiplyScalar(0.25), _c.set(C.st.dust), C.s * 2.5, 4 + Math.random() * 4, 2.4, 0.55);
    });
    g.onImpact?.(at, n, C.S, C.v.length());
  }

  // everything with a tag back as it was built
  reset(tag = null) {
    this.chunks = this.chunks.filter((C) => { if (tag != null && C.S.tag !== tag) return true; C.grp.parent?.remove(C.grp); C.im.dispose(); return false; });
    for (const S of this.list) if (tag == null || S.tag === tag) for (let ci = 0; ci < S.n; ci++) if (S.slot[ci] === -1) this._put(S, ci);
  }
}
