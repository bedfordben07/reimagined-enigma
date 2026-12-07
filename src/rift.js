// Zenith's rift: a pair of portals between our town and an alternate reality, the Umbral Reach: an obsidian
// plain under a violet sky, where a dark twin of the town stands on the ground and another hangs upside down
// overhead. Unlike the Sanctum, time keeps running on both sides.
// While the rift is open, enemies on the far side are drawn to it and come through after you (both ways).
// Once it closes, whatever is on the other side is stranded there, held where it stood, until the rift opens again.
import * as THREE from 'three';
import { RIFT, inRift, groundH } from './world.js?v=1796670121';

const PR = 3.4;                       // portal radius
const LIFE = 25;                      // seconds a rift stays open
const C = new THREE.Vector3(RIFT.x, 0, RIFT.z);
const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();

const swirlVert = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const swirlFrag = `
uniform float uTime; uniform float uOpen; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main() {
  vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
  float a = atan(p.y, p.x) - uTime * 1.2 - 2.4 / (r + 0.2);
  float s = n(vec2(a * 2.5, r * 4.0 - uTime * 1.5)) * 0.6 + n(vec2(a * 6.0, r * 12.0 + uTime * 2.5)) * 0.4;
  vec3 deep = vec3(0.01, 0.0, 0.04), vio = vec3(0.42, 0.12, 0.95), cyan = vec3(0.15, 0.7, 1.0);
  vec3 c = mix(deep, mix(vio, cyan, smoothstep(0.4, 0.9, s)), smoothstep(0.3, 1.0, s + r * 0.45));
  float st = step(0.985, h(floor(vec2(a * 9.0, r * 30.0)))); c += vec3(1.1) * st * (1.0 - r);   // stars of the far side
  c += vec3(1.3, 0.9, 2.1) * 1.1 * smoothstep(0.86, 1.0, r);                                    // bright rim
  c *= 0.55 + 0.45 * smoothstep(0.0, 0.4, r);                                                    // dark heart
  gl_FragColor = vec4(c, uOpen * (0.9 + 0.1 * smoothstep(0.9, 1.0, r)));
}`;
const skyFrag = `
uniform float uTime; uniform vec3 uPlanet; uniform vec3 uSun; varying vec3 vP;
float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
void main() {
  vec3 d = normalize(vP);
  float y = d.y;
  vec3 hor = vec3(0.55, 0.16, 0.42), mid = vec3(0.16, 0.05, 0.3), top = vec3(0.02, 0.01, 0.06);
  vec3 c = mix(hor, mid, smoothstep(-0.02, 0.25, y)); c = mix(c, top, smoothstep(0.25, 0.9, y));
  // nebula and aurora curtains
  float f = n(d * 3.0 + vec3(uTime * 0.02, 0.0, 0.0)) * 0.6 + n(d * 8.0 - vec3(0.0, uTime * 0.03, 0.0)) * 0.4;
  c += vec3(0.5, 0.15, 0.8) * pow(smoothstep(0.45, 0.95, f), 2.0) * smoothstep(0.0, 0.3, y) * 0.8;
  float au = sin(d.x * 9.0 + n(d * 4.0 + uTime * 0.05) * 6.0 + uTime * 0.3) * 0.5 + 0.5;
  c += vec3(0.1, 0.9, 0.8) * pow(au, 8.0) * smoothstep(0.12, 0.35, y) * smoothstep(0.75, 0.4, y) * 0.5;
  float st = step(0.997, h(floor(d * 300.0))); c += vec3(0.9, 0.85, 1.0) * st * smoothstep(0.05, 0.4, y);
  // the black sun with a white corona
  float sd = acos(clamp(dot(d, uSun), -1.0, 1.0));
  c += vec3(1.4, 1.1, 2.0) * exp(-pow((sd - 0.06) / 0.012, 2.0)) * 2.0 + vec3(0.6, 0.3, 0.9) * exp(-sd * 9.0) * 0.8;
  if (sd < 0.06) c = vec3(0.0);
  // a giant ringed world low over the horizon
  vec3 P = uPlanet; float pd = acos(clamp(dot(d, P), -1.0, 1.0)), pr = 0.32;
  vec3 ax = normalize(cross(P, vec3(0.2, 1.0, 0.1))), ay = cross(ax, P);
  vec2 q = vec2(dot(d - P, ax), dot(d - P, ay));
  float ring = length(vec2(q.x, q.y * 4.2)); float rk = smoothstep(0.40, 0.42, ring) * smoothstep(0.62, 0.58, ring) * (0.6 + 0.4 * sin(ring * 120.0));
  bool front = q.y < 0.0;
  if (!front) c = mix(c, vec3(0.9, 0.6, 1.0), rk * 0.55);
  if (pd < pr) {
    float lat = q.y / pr; float band = sin(lat * 18.0 + n(vec3(q * 9.0, 1.0)) * 3.0) * 0.5 + 0.5;
    vec3 pc = mix(vec3(0.25, 0.08, 0.35), vec3(0.65, 0.35, 0.6), band);
    float lit = clamp(dot(normalize(vec3(q, sqrt(max(0.0, pr * pr - dot(q, q))))), normalize(vec3(-0.6, 0.4, 0.7))), 0.0, 1.0);
    c = pc * (0.15 + 0.85 * lit) + vec3(0.3, 0.1, 0.5) * smoothstep(pr * 0.8, pr, pd);
  }
  if (front) c = mix(c, vec3(0.9, 0.6, 1.0), rk * 0.55);
  gl_FragColor = vec4(c, 1.0);
}`;

function windowTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const r = Math.random(); if (r < 0.55) continue;
    x.fillStyle = r > 0.93 ? '#ff7ae8' : r > 0.8 ? '#6ff2ff' : '#3a2a7a'; x.fillRect(i * 16 + 4, j * 16 + 4, 8, 10);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; return t;
}
function gridTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = '#7a3cff'; x.lineWidth = 3; x.strokeRect(0, 0, 256, 256);
  x.strokeStyle = '#2a1460'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(128, 0); x.lineTo(128, 256); x.moveTo(0, 128); x.lineTo(256, 128); x.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

export class Rift {
  constructor(g) {
    // g: { scene, fx, sfx, banner, shake, flash, player, targets(), onEnter, onLeave }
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
    const gt = gridTex(); gt.repeat.set(S / 24, S / 24);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(S, 96), new THREE.MeshStandardMaterial({ color: 0x07050c, roughness: 0.75, metalness: 0.2, envMapIntensity: 0.08, emissive: 0xffffff, emissiveMap: gt, emissiveIntensity: 0.8 }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(C.x, 0.01, C.z); ground.receiveShadow = true; R.add(ground);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 48, 24), new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPlanet: { value: new THREE.Vector3(0.55, 0.32, -0.77).normalize() }, uSun: { value: new THREE.Vector3(-0.5, 0.42, 0.75).normalize() } },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, fog: false,
    }));
    this.sky.renderOrder = -5; this.sky.frustumCulled = false; R.add(this.sky);
    // the dark twin of the town: obsidian towers with violet and cyan windows, and a mirror city hanging overhead
    const wt = windowTex(); wt.repeat.set(2, 6);
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x14101e, roughness: 0.3, metalness: 0.6, envMapIntensity: 0.2, emissive: 0xffffff, emissiveMap: wt, emissiveIntensity: 1.3 });
    const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
    const n = 150, im = new THREE.InstancedMesh(box, towerMat, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    let k = 0;
    const rnd = (a, b) => a + Math.random() * (b - a);
    for (let i = 0; i < 95; i++) { // standing, some cracked and leaning
      const a = Math.random() * Math.PI * 2, d = rnd(120, RIFT.r + 500);
      p.set(C.x + Math.cos(a) * d, -2, C.z + Math.sin(a) * d);
      s.set(rnd(14, 34), rnd(30, 150), rnd(14, 34));
      q.setFromEuler(e.set(rnd(-0.12, 0.12) * (Math.random() < 0.3 ? 1 : 0), Math.random() * 3, rnd(-0.12, 0.12) * (Math.random() < 0.3 ? 1 : 0)));
      im.setMatrixAt(k++, m.compose(p, q, s));
    }
    for (; k < n; k++) { // the upside-down city in the sky
      const a = Math.random() * Math.PI * 2, d = rnd(0, RIFT.r + 300);
      p.set(C.x + Math.cos(a) * d, rnd(520, 620), C.z + Math.sin(a) * d);
      s.set(rnd(16, 40), rnd(60, 220), rnd(16, 40));
      q.setFromEuler(e.set(Math.PI + rnd(-0.06, 0.06), Math.random() * 3, rnd(-0.06, 0.06)));
      im.setMatrixAt(k, m.compose(p, q, s));
    }
    im.castShadow = true; im.receiveShadow = true; R.add(im);
    // keep the plaza round the arrival point clear
    // crystal spires growing out of the plain
    const cry = new THREE.OctahedronGeometry(1, 0); cry.scale(1, 3.2, 1); cry.translate(0, 2.2, 0);
    const cm = new THREE.MeshStandardMaterial({ color: 0x8a4cff, emissive: 0x9a46ff, emissiveIntensity: 1.6, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.85 });
    const cn = 140, ci = new THREE.InstancedMesh(cry, cm, cn);
    for (let i = 0; i < cn; i++) {
      const a = Math.random() * Math.PI * 2, d = rnd(40, RIFT.r + 300), sc = rnd(1.2, 6);
      p.set(C.x + Math.cos(a) * d, -0.5, C.z + Math.sin(a) * d); s.set(sc, sc * rnd(0.8, 1.8), sc);
      q.setFromEuler(e.set(rnd(-0.35, 0.35), Math.random() * 3, rnd(-0.35, 0.35)));
      ci.setMatrixAt(i, m.compose(p, q, s));
    }
    ci.castShadow = true; R.add(ci);
    // floating shards drifting over the plain
    this.shards = [];
    const sg = new THREE.OctahedronGeometry(1, 0), sm = new THREE.MeshStandardMaterial({ color: 0x1a1426, roughness: 0.4, metalness: 0.7, emissive: 0x4a1a8a, emissiveIntensity: 0.5, flatShading: true });
    for (let i = 0; i < 46; i++) {
      const mesh = new THREE.Mesh(sg, sm); const a = Math.random() * Math.PI * 2, d = rnd(60, 1400);
      mesh.position.set(C.x + Math.cos(a) * d, rnd(25, 260), C.z + Math.sin(a) * d); mesh.scale.set(rnd(2, 9), rnd(4, 18), rnd(2, 9));
      R.add(mesh); this.shards.push({ mesh, w: rnd(-0.3, 0.3), y0: mesh.position.y, bob: Math.random() * 6 });
    }
    this.light = new THREE.HemisphereLight(0xb07aff, 0x1a0830, 1.1); this.light.position.set(C.x, 200, C.z); R.add(this.light);
    this.arrive = new THREE.Vector3(C.x, 0, C.z + 30);
    this.portalGeo = new THREE.CircleGeometry(PR, 56);
    this.ringGeo = new THREE.TorusGeometry(PR + 0.05, 0.2, 12, 72);
    this.ringMat = new THREE.MeshPhysicalMaterial({ color: 0xe8ecff, metalness: 1, roughness: 0.12, emissive: 0x9a6bff, emissiveIntensity: 0.9, iridescence: 1 });
  }

  get open() { return !!(this.a && !this.a.closing && this.a.k > 0.8); }

  // ---------------------------------------------------------------- portals
  _mouth(p, n) {
    const g = this.g, group = new THREE.Group();
    group.position.copy(p); group.lookAt(_v.copy(p).add(n)); g.scene.add(group);
    const mat = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uOpen: { value: 0 } }, vertexShader: swirlVert, fragmentShader: swirlFrag, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const disc = new THREE.Mesh(this.portalGeo, mat); disc.userData.noOutline = true; group.add(disc);
    const ring = new THREE.Mesh(this.ringGeo, this.ringMat); ring.userData.noOutline = true; group.add(ring);
    const light = new THREE.PointLight(0xa070ff, 0, 30, 1.6); group.add(light);
    g.fx.wave(p, 6, 0.4, new THREE.Color(1.6, 0.8, 3));
    return { p: p.clone(), n: n.clone().setY(0).normalize(), group, mat, ring, light, k: 0, closing: false, side: inRift(p.x, p.z) ? 1 : 0 };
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
  _clearMouths() { for (const P of [this.a, this.b]) if (P) { this.g.scene.remove(P.group); P.mat.dispose(); } this.a = this.b = null; }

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
    const g = this.g, pl = g.player;
    this.cd = Math.max(0, this.cd - dt); this.pcool = Math.max(0, (this.pcool || 0) - dt);
    const now = inRift(pl.pos.x, pl.pos.z);
    if (now !== this.inside) { this.inside = now; this.root.visible = now; if (now) g.onEnter?.(); else g.onLeave?.(); }
    if (this.inside) {
      this.sky.position.copy(g.camera.position); this.sky.material.uniforms.uTime.value = time;
      for (const S of this.shards) { S.mesh.rotation.y += S.w * dt; S.mesh.position.y = S.y0 + Math.sin(time * 0.3 + S.bob) * 3; }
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
      P.mat.uniforms.uTime.value = time; P.mat.uniforms.uOpen.value = Math.min(1, P.k * 1.2);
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
