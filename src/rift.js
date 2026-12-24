// Zenith's rift: a pair of portals between our town and an alternate reality, the Umbral Reach: an obsidian
// plain under a violet sky, where a dark twin of the town stands on the ground and another hangs upside down
// overhead. Unlike the Sanctum, time keeps running on both sides.
// While the rift is open, enemies on the far side are drawn to it and come through after you (both ways).
// Once it closes, whatever is on the other side is stranded there, held where it stood, until the rift opens again.
import * as THREE from 'three';
import { RIFT, inRift, groundH } from './world.js?v=1798107675';
import { rng } from './textures.js?v=1798107675';
import { rockGeometry } from './land.js?v=1798107675';
import { realmTime, skyDome, stone, crystal, crystalGeometry, glassFloor, portalMaterial, portalFringe, fuse } from './realm.js?v=1798107675';

const PR = 3.4;                       // portal radius
const LIFE = 25;                      // seconds a rift stays open
const C = new THREE.Vector3(RIFT.x, 0, RIFT.z);
const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();

const VIOLET = new THREE.Vector3(1.05, 0.5, 2.2);

// A tower of the dark twin city, 1 tall and 1 across: a buttressed shaft that steps in twice, then a crown of spires
function towerGeometry(seed) {
  const r = rng(seed), list = [], box = (w, h, d, x, y, z) => list.push(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z)), s1 = 0.5 + r() * 0.12, s2 = 0.74 + r() * 0.08;
  box(0.86, s1, 0.86, 0, 0, 0); box(0.66, s2 - s1, 0.66, 0, s1, 0); box(0.44, 0.92 - s2, 0.44, 0, s2, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    box(0.14, s1 + 0.05, 0.14, x * 0.43, 0, z * 0.43); list.push(new THREE.ConeGeometry(0.09, 0.09, 4).rotateY(Math.PI / 4).translate(x * 0.43, s1 + 0.095, z * 0.43));
    box(0.1, s2 - s1 + 0.03, 0.1, x * 0.33, s1, z * 0.33); list.push(new THREE.ConeGeometry(0.07, 0.07, 4).rotateY(Math.PI / 4).translate(x * 0.33, s2 + 0.065, z * 0.33));
  }
  list.push(new THREE.ConeGeometry(0.24, 0.24, 4).rotateY(Math.PI / 4).translate(0, 1.04, 0));
  return fuse(list);
}
// Windows are laid out in metres on each tower's own walls, however it is stretched, tilted or hung
function towerMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0x100c18, roughness: 0.42, metalness: 0.45, envMapIntensity: 0.35 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = realmTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vT; varying vec3 vTn; varying float vTi;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vTn = normal; vTi = fract(instanceMatrix[3].x * 0.0173 + instanceMatrix[3].z * 0.0311);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vT; varying vec3 vTn; varying float vTi; uniform float uTime; float th2(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float wu = abs(vTn.x) > 0.5 ? vT.z : vT.x, wall = step(abs(vTn.y), 0.3); vec2 wc = vec2(wu / 2.6, vT.y / 4.2), wi = floor(wc), wf = fract(wc), px = fwidth(wc);
        float h = th2(wi + vTi * 97.0 + step(0.5, abs(vTn.x)) * 13.0), near = 1.0 - smoothstep(0.25, 0.8, max(px.x, px.y));
        // tall lancets with a pointed head
        float lx = abs(wf.x - 0.5), top = 0.84 - lx * lx * 2.6, win = smoothstep(0.24 + px.x, 0.24, lx) * smoothstep(0.14, 0.14 + px.y, wf.y) * smoothstep(top + px.y, top, wf.y);
        vec3 lamp = h > 0.95 ? vec3(0.25, 1.5, 1.5) : h > 0.88 ? vec3(1.8, 0.4, 1.1) : vec3(0.75, 0.32, 1.7); float on = step(0.68, h) * (0.55 + 0.45 * sin(uTime * 0.6 + h * 90.0));
        totalEmissiveRadiance += wall * mix(vec3(0.018, 0.007, 0.042), lamp * on * win * 1.25 + vec3(0.012, 0.006, 0.03) * win, near);
        float rib = smoothstep(0.42, 0.5, lx) * wall * near; diffuseColor.rgb *= 1.0 + rib;`);
  };
  m.customProgramCacheKey = () => 'reachtower';
  return m;
}
// Mountains all the way round: broken ridges of black glass
function ridgeGeometry() {
  const seg = 420, rows = 7, pos = [], idx = [], n = (a, f, o) => Math.sin(a * f + o), R0 = RIFT.r + 520;
  for (let j = 0; j < rows; j++) for (let i = 0; i <= seg; i++) {
    const a = (i % seg) / seg * Math.PI * 2, u = j / (rows - 1), big = 0.5 + 0.28 * n(a, 5, 1) + 0.22 * n(a, 9, 4), peak = Math.pow(1 - Math.abs(n(a, 23, 2) * 0.6 + n(a, 41, 5) * 0.4), 1.6) * 0.75 + Math.pow(1 - Math.abs(n(a, 87, 1)), 2) * 0.3;
    const h = Math.sin(Math.min(1, u * 1.18) * Math.PI / 2) ** 1.6 * (90 + 330 * Math.max(0.12, big) * peak) * (u > 0.9 ? 0.92 : 1), rr = R0 + u * 330 + 45 * n(a, 31 + j * 7, j) * u;
    pos.push(Math.cos(a) * rr, j ? h : -4, Math.sin(a) * rr);
  }
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < seg; i++) { const p = j * (seg + 1) + i, q = p + 1, c = p + seg + 1; idx.push(p, q, c, q, c + 1, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}

export class Rift {
  constructor(g) {
    // g: { scene, fx, sfx, banner, shake, flash, player, night, targets(), onEnter, onLeave }
    this.g = g;
    this.a = null; this.b = null;    // the open pair: a on the side it was opened from, b on the far side
    this.lastTown = null;            // where the rift last opened in town (the way home from the Reach)
    this.stranded = new Map();       // key -> adapter, things held on the far side of a closed rift
    this.cool = new WeakMap();       // key -> time it last crossed
    this.inside = false; this.t = 0; this.cd = 0; this._lp = new THREE.Vector3(); this.prev = new WeakMap(); this.frame = 0;
    this.root = new THREE.Group(); this.root.visible = false; g.scene.add(this.root);
    this._build();
  }

  // ---------------------------------------------------------------- the Umbral Reach
  _build() {
    const R = this.root, S = RIFT.r + 900;
    const ground = new THREE.Mesh(new THREE.CircleGeometry(S, 96), glassFloor(new THREE.Vector3(C.x, 0, C.z - 260)));
    ground.rotation.x = -Math.PI / 2; ground.position.set(C.x, 0.01, C.z); ground.receiveShadow = true; R.add(ground);
    this.sky = skyDome('reach', 1800); R.add(this.sky);
    this.rock = stone({ color: 0x17121f, glow: 0x9a4cff, power: 1.5, veins: 1, scale: 14, roughness: 0.45, metalness: 0.35 }); this.hewn = stone({ color: 0x17121f, glow: 0x9a4cff, power: 1.5, veins: 0.8, scale: 14, roughness: 0.32, metalness: 0.4, carved: 1 });
    const ridge = new THREE.Mesh(ridgeGeometry(), stone({ color: 0x140e1c, glow: 0xa048ff, power: 1.1, veins: 1, scale: 190, roughness: 0.4, metalness: 0.4 })); ridge.position.set(C.x, 0, C.z); ridge.frustumCulled = false; R.add(ridge);
    // the dark twin of the town: obsidian towers with violet and cyan windows, and a mirror city hanging overhead
    const towerMat = towerMaterial(), kinds = [towerGeometry(11), towerGeometry(23), towerGeometry(37)], city = kinds.map(() => []);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const rnd = (a, b) => a + Math.random() * (b - a);
    for (let i = 0; i < 110; i++) { // standing, some cracked and leaning
      const a = Math.random() * Math.PI * 2, d = rnd(780, RIFT.r + 380); // the inner city is breakable (reach.js)
      p.set(C.x + Math.cos(a) * d, -2, C.z + Math.sin(a) * d); const w = rnd(22, 52); s.set(w, rnd(60, 230), w * rnd(0.8, 1.25));
      q.setFromEuler(e.set(rnd(-0.12, 0.12) * (Math.random() < 0.3 ? 1 : 0), Math.random() * 3, rnd(-0.12, 0.12) * (Math.random() < 0.3 ? 1 : 0)));
      city[i % 3].push(m.compose(p, q, s).clone());
    }
    for (let i = 0; i < 70; i++) { // the upside-down city in the sky
      const a = Math.random() * Math.PI * 2, d = rnd(800, RIFT.r + 300);
      p.set(C.x + Math.cos(a) * d, rnd(520, 620), C.z + Math.sin(a) * d); const w = rnd(22, 52); s.set(w, rnd(90, 260), w * rnd(0.8, 1.25));
      q.setFromEuler(e.set(Math.PI + rnd(-0.06, 0.06), Math.random() * 3, rnd(-0.06, 0.06)));
      city[i % 3].push(m.compose(p, q, s).clone());
    }
    const inst = (geo, mat, list, shade = true) => { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = shade; im.receiveShadow = true; im.frustumCulled = false; R.add(im); return im; };
    kinds.forEach((g, i) => inst(g, towerMat, city[i]));
    // crystal growing out of the breaks in the plain, in thickets, with broken rock heaved up round each
    this.crystal = crystal({ deep: 0x12062a, bright: 0x9430ff, rim: 0xe0c4ff });
    const cry = [[], [], []], rocks = [[], []];
    for (let i = 0; i < 95; i++) {
      const a = Math.random() * Math.PI * 2, d = i < 55 ? rnd(45, 700) : rnd(700, RIFT.r + 300), x = C.x + Math.cos(a) * d, z = C.z + Math.sin(a) * d, big = rnd(5, d > 700 ? 60 : 24);
      if (Math.hypot(x - C.x, z - C.z - 25) < 38 || Math.hypot(x - C.x, z - C.z + 260) < 58) continue;      // clear of the way in and the throne
      for (let k = 0, n = 1 + Math.floor(Math.random() * 4); k < n; k++) { const h = k ? big * rnd(0.25, 0.6) : big, o = k ? big * 0.45 : 0, b = Math.random() * 6.28; p.set(x + Math.cos(b) * o, -h * 0.04, z + Math.sin(b) * o); q.setFromEuler(e.set(rnd(-0.22, 0.22), Math.random() * 6.28, rnd(-0.22, 0.22))); s.set(h * rnd(0.8, 1.2), h, h * rnd(0.8, 1.2)); cry[(i + k) % 3].push(m.compose(p, q, s).clone()); }
      for (let k = 0; k < 5; k++) { const b = Math.random() * 6.28, w = big * rnd(0.08, 0.26), o = big * rnd(0.16, 0.42); p.set(x + Math.cos(b) * o, w * 0.12, z + Math.sin(b) * o); q.setFromEuler(e.set(rnd(-0.5, 0.5), Math.random() * 6.28, rnd(-0.5, 0.5))); s.set(w * rnd(0.8, 1.6), w * rnd(0.6, 1.3), w); rocks[k % 2].push(m.compose(p, q, s).clone()); }
    }
    cry.forEach((l, i) => inst(crystalGeometry(20 + i, 5 + i), this.crystal, l)); rocks.forEach((l, i) => inst(fuse([rockGeometry(31 + i)]), this.rock, l));
    // torn-up pieces of the plain drifting over it, crystal still growing out of them
    this.shards = []; const n = 46, body = fuse([rockGeometry(51)]); this.shardRock = inst(body, this.rock, Array.from({ length: n }, () => m)); this.shardCry = inst(crystalGeometry(60, 6), this.crystal, Array.from({ length: n }, () => m));
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, d = rnd(60, 1400), k = rnd(6, 26); this.shards.push({ p: new THREE.Vector3(C.x + Math.cos(a) * d, rnd(35, 260), C.z + Math.sin(a) * d), e: new THREE.Euler(rnd(-0.3, 0.3), Math.random() * 6, rnd(-0.3, 0.3)), s: new THREE.Vector3(k * rnd(0.8, 1.4), k * rnd(0.5, 0.9), k), c: k * rnd(0.6, 1.1), w: rnd(-0.12, 0.12), bob: Math.random() * 6 }); }
    this._drift(0, 0);
    this.light = new THREE.HemisphereLight(0xb07aff, 0x1a0830, 1.1); this.light.position.set(C.x, 200, C.z); R.add(this.light);
    this.arrive = new THREE.Vector3(C.x, 0, C.z + 30);
    this.portalGeo = new THREE.CircleGeometry(PR, 56);
    this.ringGeo = new THREE.TorusGeometry(PR + 0.02, 0.07, 10, 96);
    this.ringMat = new THREE.MeshPhysicalMaterial({ color: 0xe8ecff, metalness: 1, roughness: 0.12, emissive: 0x9a6bff, emissiveIntensity: 0.9, iridescence: 1 });
  }

  _drift(dt, time) {
    this.shards.forEach((S, i) => { S.e.y += S.w * dt; _v.copy(S.p); _v.y += Math.sin(time * 0.3 + S.bob) * 3; _q.setFromEuler(S.e); this.shardRock.setMatrixAt(i, _m.compose(_v, _q, S.s)); _a.set(0, S.s.y * 0.3, 0).applyQuaternion(_q).add(_v); this.shardCry.setMatrixAt(i, _m.compose(_a, _q, _b.setScalar(S.c))); });
    this.shardRock.instanceMatrix.needsUpdate = this.shardCry.instanceMatrix.needsUpdate = true;
  }

  get open() { return !!(this.a && !this.a.closing && this.a.k > 0.8); }

  // ---------------------------------------------------------------- portals
  _mouth(p, n) {
    const g = this.g, group = new THREE.Group();
    group.position.copy(p); group.lookAt(_v.copy(p).add(n)); g.scene.add(group);
    const far = inRift(p.x, p.z) ? 'town' : 'reach', mat = portalMaterial(far, { rim: VIOLET, spin: -1, night: g.night });
    const disc = new THREE.Mesh(this.portalGeo, mat); disc.userData.noOutline = true; group.add(disc);
    const fringe = portalFringe(PR, VIOLET); fringe.material.uniforms.uOpen = mat.uniforms.uOpen; group.add(fringe);
    const ring = new THREE.Mesh(this.ringGeo, this.ringMat); ring.userData.noOutline = true; group.add(ring);
    const light = new THREE.PointLight(0xa070ff, 0, 30, 1.6); group.add(light);
    g.fx.wave(p, 6, 0.4, new THREE.Color(1.6, 0.8, 3));
    return { p: p.clone(), n: n.clone().setY(0).normalize(), group, mat, fringe, ring, light, k: 0, closing: false, side: inRift(p.x, p.z) ? 1 : 0 };
  }
  _spot(x, z, y) { return new THREE.Vector3(x, Math.max(y, groundH(x, z) + PR + 0.3), z); }

  // L: open a rift ahead of you, or close the one that is open
  toggle(pos, yaw) {
    const g = this.g;
    if (this.a && !this.a.closing) { this.close(); return; }
    if (this.cd > 0) { g.banner('RIFT', `reforming · ${Math.ceil(this.cd)} s`, 0.8); return; }
    const f = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const here = this._spot(pos.x + f.x * 7, pos.z + f.z * 7, pos.y + 1.2);
    const side = inRift(pos.x, pos.z) ? 1 : 0;
    // the far end: the Reach's plaza from town, or back where you last left town from the Reach
    let there, tn;
    if (side === 0) { this.lastTown = { p: here.clone(), n: f.clone().negate() }; there = this._spot(this.arrive.x, this.arrive.z - 8, 0); tn = new THREE.Vector3(0, 0, 1); }
    else { const L = this.lastTown || { p: new THREE.Vector3(0, PR + 0.3, 40), n: new THREE.Vector3(0, 0, 1) }; there = L.p.clone(); tn = L.n.clone(); }
    this._clearMouths();
    this.a = this._mouth(here, f.clone().negate());
    this.b = this._mouth(there, tn);
    this.t = 0;
    g.sfx.portal?.(true); g.shake(0.25);
    g.banner('RIFT OPEN', side ? 'the way home · L closes it' : 'the Umbral Reach · L closes it', 1.4);
  }
  close() {
    if (!this.a || this.a.closing) return;
    this.a.closing = this.b.closing = true; this.cd = 1.5;
    this.g.sfx.portal?.(false); this.g.shake(0.15);
    this._strandOthers();
    const n = this._countFar();
    this.g.banner('RIFT CLOSED', n ? `${n} left on the other side` : '', 1.2);
  }
  _clearMouths() { for (const P of [this.a, this.b]) if (P) { this.g.scene.remove(P.group); P.mat.dispose(); P.fringe.geometry.dispose(); P.fringe.material.dispose(); } this.a = this.b = null; }

  // ---------------------------------------------------------------- crossing
  // where something that enters mouth P comes out
  _exit(P, out, back = 3) { const O = P === this.a ? this.b : this.a; return out.copy(O.p).addScaledVector(O.n, -back); }

  _playerCross(P) {
    const g = this.g, pl = g.player, O = P === this.a ? this.b : this.a;
    const sp = Math.max(8, pl.vel.length() * 0.6);
    this._exit(P, _a, 3.5);
    pl.pos.set(_a.x, Math.max(groundH(_a.x, _a.z), O.p.y - PR), _a.z);
    pl.vel.copy(O.n).multiplyScalar(-sp); if (pl.flying) pl.vel.y = 0;
    this.pcool = 1.2;
    g.flash?.(); g.shake(0.35); g.sfx.portal?.(false);
    g.fx.wave(O.p, 8, 0.4, new THREE.Color(1.6, 0.8, 3));
    const inside = O.side === 1;
    g.banner(inside ? 'THE UMBRAL REACH' : 'HOME', inside ? 'another reality · it closes behind you in time' : '', 1.6);
  }

  _strandOthers() {
    const pr = this.inside ? 1 : 0;
    for (const T of this.g.targets()) {
      const pos = T.pos(); if ((inRift(pos.x, pos.z) ? 1 : 0) === pr || this.stranded.has(T.key)) continue;
      T.freeze(true); this.stranded.set(T.key, T);
    }
  }
  // for something at p on the other side from you: where it should head (the rift's near mouth) instead of you
  lure(p) {
    const s = inRift(p.x, p.z) ? 1 : 0;
    if (s === (this.inside ? 1 : 0)) return null;
    if (this.open) { const P = s === this.a.side ? this.a : this.b; return this._lp.set(P.p.x, groundH(P.p.x, P.p.z), P.p.z); }
    return this._lp.copy(p);
  }
  _countFar() { return this.stranded.size; }
  _release() { for (const T of this.stranded.values()) T.freeze(false); this.stranded.clear(); }

  // everything on the far side heads for its mouth of the rift and comes through
  _draw(dt, time) {
    const g = this.g, pr = this.inside ? 1 : 0;
    for (const T of g.targets()) {
      const pos = T.pos(), side = inRift(pos.x, pos.z) ? 1 : 0;
      if (side === pr) continue;
      const P = side === this.a.side ? this.a : this.b;
      // the rift has it: undo whatever it tried to do on its own since last frame
      const last = this.prev.get(T.key);
      if (last && last.t === this.frame - 1) { _a.subVectors(last.p, pos); _a.y = 0; if (_a.lengthSq() < 400) T.shift(_a); }
      const to = _v.subVectors(P.p, pos); to.y = 0; const d = to.length();
      if (d < PR + 1.2) {
        if (time - (this.cool.get(T.key) ?? -9) < 0.8) continue;
        this.cool.set(T.key, time);
        const O = P === this.a ? this.b : this.a;
        this._exit(P, _a, 4 + Math.random() * 2).addScaledVector(_b.set(-O.n.z, 0, O.n.x), (Math.random() - 0.5) * 4);
        _a.y = groundH(_a.x, _a.z) + (pos.y - groundH(pos.x, pos.z));
        T.shift(_b.subVectors(_a, pos));
        g.fx.wave(O.p, 5, 0.3, new THREE.Color(1.6, 0.8, 3)); g.sfx.portal?.(false);
        continue;
      }
      // dragged in: faster the further it has to come
      const sp = Math.min(d, (16 + d * 0.7) * dt);
      T.shift(to.normalize().multiplyScalar(sp));
      this.prev.set(T.key, { p: pos.clone(), t: this.frame });
      if (Math.random() < 0.3) g.fx.sparks.emit(pos, _a.subVectors(P.p, pos).normalize().multiplyScalar(6), new THREE.Color(1.4, 0.7, 3), 0.4, 0, 0.04);
    }
  }

  update(dt, time) {
    const g = this.g, pl = g.player; realmTime.value = time;
    this.cd = Math.max(0, this.cd - dt); this.pcool = Math.max(0, (this.pcool || 0) - dt);
    const now = inRift(pl.pos.x, pl.pos.z);
    if (now !== this.inside) { this.inside = now; this.root.visible = now; if (now) g.onEnter?.(); else g.onLeave?.(); }
    if (this.inside) {
      this.sky.position.copy(g.camera.position); this._drift(dt, time);
      if (Math.random() < dt * 20) g.fx.sparks.emit(_v.copy(pl.pos).add(_a.set((Math.random() - 0.5) * 40, Math.random() * 12, (Math.random() - 0.5) * 40)), _a.set(0, 0.6, 0), new THREE.Color(1.2, 0.6, 2.4), 2.5, 0, 0.05);
    }
    // the far side, held still while the rift is shut
    for (const T of this.stranded.values()) T.hold?.();
    if (!this.a) return;
    this.t += dt;
    if (!this.a.closing && this.t > LIFE) this.close();
    for (const P of [this.a, this.b]) {
      P.k += ((P.closing ? 0 : 1) - P.k) * Math.min(1, dt * (P.closing ? 4 : 2.5));
      const s = Math.max(0.001, P.k); P.group.scale.set(s, s, s);
      P.mat.uniforms.uOpen.value = Math.min(1, P.k * 1.2);
      P.ring.rotation.z -= dt * 1.2; P.light.intensity = 45 * P.k;
      if (P.k > 0.5 && Math.random() < 0.8) { const a = Math.random() * Math.PI * 2; _v.set(Math.cos(a) * PR, Math.sin(a) * PR, 0).applyQuaternion(P.group.quaternion).add(P.p); g.fx.sparks.emit(_v, _a.subVectors(P.p, _v).multiplyScalar(0.7), new THREE.Color(1.1, 0.7, 2.2), 0.5, 0, 0.04); }
    }
    if (this.a.closing && this.a.k < 0.02) { this._clearMouths(); return; }
    if (!this.open) return;
    // the rift is open: nothing is stranded any more
    if (this.stranded.size) this._release();
    // you: step or fly through either mouth (swept, so Mach speeds don't skip it)
    if (this.pcool <= 0) for (const P of [this.a, this.b]) {
      const c = _v.copy(pl.pos).add(_a.set(0, 1.2, 0));
      const along = _a.subVectors(c, P.p).dot(P.n), lat = _a.addScaledVector(P.n, -along).length();
      const prev = P.prevAlong; P.prevAlong = along;
      if (lat < PR - 0.3 && (Math.abs(along) < 1.2 || (prev !== undefined && Math.sign(prev) !== Math.sign(along) && Math.abs(prev - along) < 200))) { this._playerCross(P); for (const Q of [this.a, this.b]) Q.prevAlong = undefined; break; }
    }
    this.frame++;
    this._draw(dt, time);
  }

  clear() { this._release(); this._clearMouths(); }
}
