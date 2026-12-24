// Regent's pocket dimension: the Sanctum. A realm of floating black-stone islands under a churning green
// sky, high above everything (and outside time: the world waits while you're in here). Regent opens a
// portal to it and back. Anything small enough caught near an open portal in town is dragged through and
// banished: it hangs in a stasis prism around the throne.
import * as THREE from 'three';

export const RY = 3000;           // the Sanctum's ground level
const C = new THREE.Vector3(0, RY, 0);
const _v = new THREE.Vector3(), _a = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

const swirlVert = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const swirlFrag = `
uniform float uTime; uniform float uOpen; uniform vec3 uCol; uniform vec3 uDeep; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main() {
  vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
  float a = atan(p.y, p.x) + uTime * 1.6 + 3.0 / (r + 0.25);
  float s = n(vec2(a * 2.2, r * 5.0 - uTime * 2.0)) * 0.6 + n(vec2(a * 5.0, r * 11.0 - uTime * 3.0)) * 0.4;
  vec3 c = mix(uDeep, uCol, smoothstep(0.25, 1.0, s + r * 0.5));
  c += uCol * 2.5 * smoothstep(0.82, 1.0, r);           // bright rim
  c *= 0.6 + 0.4 * smoothstep(0.0, 0.35, r);            // dark heart
  gl_FragColor = vec4(c, uOpen * (0.88 + 0.12 * smoothstep(0.9, 1.0, r)));
}`;
const skyFrag = `
uniform float uTime; varying vec3 vP;
float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
void main() {
  vec3 d = normalize(vP);
  float f = n(d * 3.0 + vec3(0.0, uTime * 0.05, 0.0)) * 0.55 + n(d * 7.0 - vec3(uTime * 0.08)) * 0.3 + n(d * 16.0) * 0.15;
  vec3 deep = vec3(0.01, 0.025, 0.02), mid = vec3(0.04, 0.22, 0.1), hi = vec3(0.35, 1.2, 0.5);
  vec3 c = mix(deep, mid, smoothstep(0.35, 0.75, f));
  c += hi * pow(smoothstep(0.62, 0.9, f), 3.0) * 0.6;
  c = mix(c, deep * 0.5, smoothstep(0.1, -0.6, d.y));     // a darker void below
  float st = step(0.9965, h(floor(d * 260.0))); c += vec3(0.6, 1.0, 0.7) * st * 0.8;
  gl_FragColor = vec4(c, 1.0);
}`;

export class Pocket {
  constructor(g) {
    // g: { scene, fx, sfx, banner, shake, flash, player, onEnter, onLeave }
    this.g = g;
    this.inside = false;
    this.portals = [];              // open portals: { p, n (facing), t, life, side: 'town'|'sanctum', grow, mesh }
    this.back = null;               // where you came in from town
    this.banished = [];             // prisms in the Sanctum
    this.root = new THREE.Group(); this.root.visible = false; g.scene.add(this.root);
    this.islands = [];
    this._build();
    this.portalGeo = new THREE.CircleGeometry(2.3, 48);
    this.ringGeo = new THREE.TorusGeometry(2.35, 0.14, 10, 64);
  }

  // ---------------------------------------------------------------- the realm
  _build() {
    const R = this.root, stone = new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.75, metalness: 0.2, flatShading: true });
    const rune = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 3.2, 1.1) });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: skyFrag, side: THREE.BackSide, fog: false }));
    sky.position.copy(C); sky.renderOrder = -5; sky.frustumCulled = false; R.add(sky); this.sky = sky;
    // an island: flat top, jagged rock tapering away underneath
    const island = (x, y, z, r, depth) => {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.92, 1.2, 9), stone); top.position.set(x, y - 0.6, z); top.receiveShadow = true; top.castShadow = true; R.add(top);
      const g = new THREE.ConeGeometry(r * 0.9, depth, 9, 4); const pa = g.attributes.position;
      for (let i = 0; i < pa.count; i++) { _v.fromBufferAttribute(pa, i); const k = 0.75 + Math.abs(Math.sin(_v.x * 1.7 + _v.z * 2.3 + _v.y)) * 0.5; pa.setXYZ(i, _v.x * k, _v.y, _v.z * k); }
      g.computeVertexNormals();
      const under = new THREE.Mesh(g, stone); under.rotation.x = Math.PI; under.position.set(x, y - 1.2 - depth / 2, z); under.castShadow = true; R.add(under);
      // a ring of glowing runes round the edge
      for (let k = 0; k < Math.round(r * 1.3); k++) { const a = k / Math.round(r * 1.3) * Math.PI * 2; const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.18), rune); m.position.set(x + Math.cos(a) * (r - 0.7), y + 0.02, z + Math.sin(a) * (r - 0.7)); m.rotation.y = -a; R.add(m); }
      this.islands.push({ x, y, z, r });
    };
    island(0, RY, 0, 34, 40);                     // the throne island
    const ring = [[62, 6, 10, 10], [44, -5, 9, 12], [70, 14, 7, 8], [52, 22, 6, 9], [80, 2, 11, 14], [38, 10, 8, 10]];
    ring.forEach(([d, h, r, dp], i) => { const a = i / ring.length * Math.PI * 2 + 0.4; island(Math.cos(a) * d, RY + h, Math.sin(a) * d, r, dp); });
    // stepping stones between them
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, d = 44 + (i % 3) * 7; island(Math.cos(a) * d, RY + 2 + (i % 4) * 3, Math.sin(a) * d, 2.2, 4); }
    // the throne: a stepped dais, a tall-backed seat and two green braziers
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(7, 8, 1, 8), stone); dais.position.set(0, RY + 0.5, -14); dais.castShadow = dais.receiveShadow = true; R.add(dais);
    const dais2 = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 5, 0.8, 8), stone); dais2.position.set(0, RY + 1.4, -14); R.add(dais2);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 2.2), stone); seat.position.set(0, RY + 2.4, -14); seat.castShadow = true; R.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.8, 7, 0.6), stone); back.position.set(0, RY + 5.2, -15.1); back.castShadow = true; R.add(back);
    for (const sx of [-1, 1]) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.35, 2.4, 4), stone); spike.position.set(sx * 1.25, RY + 9.8, -15.1); R.add(spike);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 3, 8), stone); post.position.set(sx * 6, RY + 1.5, -10); post.castShadow = true; R.add(post);
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 4, 1.3) })); flame.position.set(sx * 6, RY + 3.4, -10); R.add(flame);
      const l = new THREE.PointLight(0x55ff88, 90, 40, 1.6); l.position.copy(flame.position); R.add(l);
    }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.5), rune); gem.position.set(0, RY + 7.6, -14.75); R.add(gem);
    // drifting shards of rock in the air
    this.shards = [];
    const shardGeo = new THREE.OctahedronGeometry(1, 0);
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(shardGeo, stone); const a = Math.random() * Math.PI * 2, d = 25 + Math.random() * 120;
      m.position.set(Math.cos(a) * d, RY + 8 + Math.random() * 60, Math.sin(a) * d); m.scale.set(0.5 + Math.random() * 2, 1 + Math.random() * 4, 0.5 + Math.random() * 2);
      R.add(m); this.shards.push({ m, w: (Math.random() - 0.5) * 0.4, bob: Math.random() * 6, y0: m.position.y });
    }
    this.hemi = new THREE.HemisphereLight(0x5dff9a, 0x05140a, 0.9); this.hemi.position.set(0, RY + 50, 0); R.add(this.hemi);
    this.arrive = new THREE.Vector3(0, RY, 18);    // where you step out
    this.prismMat = new THREE.MeshPhysicalMaterial({ color: 0x40ff80, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0, emissive: 0x1a8a3c, emissiveIntensity: 0.6, depthWrite: false, side: THREE.DoubleSide });
    this.figMat = new THREE.MeshStandardMaterial({ color: 0x0c0e10, roughness: 0.4, metalness: 0.7, emissive: 0x0b3a18, emissiveIntensity: 0.4 });
  }

  // the floor under (x, z) at or below height y (or null: the void)
  floorAt(x, z, y) {
    let best = null;
    for (const I of this.islands) if (Math.hypot(x - I.x, z - I.z) < I.r && I.y <= y + 1.2 && (best === null || I.y > best)) best = I.y;
    return best;
  }

  // ---------------------------------------------------------------- portals
  open(p, facing, side) {
    const g = this.g;
    const old = this.portals.find((Q) => Q.side === side && !Q.closing);
    if (old) { old.closing = true; if (side === 'town') return null; } // in town, L again closes it; in the Sanctum it moves it
    const group = new THREE.Group(); group.position.copy(p); group.lookAt(_v.copy(p).add(facing)); g.scene.add(group);
    const mat = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uOpen: { value: 0 }, uCol: { value: new THREE.Color(0.25, 1.6, 0.6) }, uDeep: { value: new THREE.Color(0.0, 0.05, 0.02) } }, vertexShader: swirlVert, fragmentShader: swirlFrag, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const disc = new THREE.Mesh(this.portalGeo, mat); disc.userData.noOutline = true; group.add(disc);
    const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 4.5, 1.5) })); ring.userData.noOutline = true; group.add(ring);
    const light = new THREE.PointLight(0x44ff88, 0, 22, 1.6); group.add(light);
    const P = { p: p.clone(), n: facing.clone().setY(0).normalize(), side, t: 0, life: side === 'town' ? 14 : 30, group, mat, ring, light, k: 0, closing: false, used: false };
    this.portals.push(P);
    g.sfx.portal?.(true); g.shake(0.15);
    g.fx.wave(p, 4, 0.4, new THREE.Color(0.4, 3, 1));
    return P;
  }
  // a portal ahead of the player, standing on whatever is below
  openAhead(pos, yaw) {
    const f = _a.set(Math.sin(yaw), 0, Math.cos(yaw));
    const p = pos.clone().addScaledVector(f, 5); p.y = pos.y + 2.4;
    if (this.inside) { const fl = this.floorAt(p.x, p.z, pos.y + 2); if (fl !== null) p.y = Math.max(p.y, fl + 2.5); }
    else p.y = Math.max(p.y, 2.5);
    return this.open(p, f.clone().negate(), this.inside ? 'sanctum' : 'town');
  }

  _through(P) {
    const g = this.g, pl = g.player;
    P.used = true; P.closing = true;
    g.flash?.(); g.shake(0.3); g.sfx.portal?.(false);
    if (P.side === 'town') {
      this.back = { p: P.p.clone(), n: P.n.clone() };
      this.inside = true; this.root.visible = true;
      pl.pos.copy(this.arrive); pl.vel.set(0, 0, 0); pl.flying = false;
      g.onEnter?.();
      // an exit portal waits behind you
      const E = this.open(this.arrive.clone().add(_v.set(0, 2.5, 4)), new THREE.Vector3(0, 0, -1), 'sanctum'); if (E) E.life = 1e9;
      g.banner('THE SANCTUM', 'time stands still outside · L opens the way back', 2.6);
    } else {
      this.inside = false; this.root.visible = false;
      const b = this.back || { p: new THREE.Vector3(0, 2.5, 0), n: new THREE.Vector3(0, 0, 1) };
      pl.pos.copy(b.p).addScaledVector(b.n, 3); pl.pos.y = Math.max(0, b.p.y - 2.4); pl.vel.copy(b.n).multiplyScalar(6);
      for (const Q of this.portals) if (Q.side === 'sanctum') Q.closing = true;
      // the town portal you came in by opens again as you step out of it
      const T = this.open(b.p.clone(), b.n.clone(), 'town'); if (T) { T.life = 2.5; T.k = 1; }
      g.onLeave?.();
      g.banner('BACK', '', 1);
    }
  }

  // drag anything nearby toward an open town portal; `banish(o)` is asked to take it
  _pull(P, dt) {
    const g = this.g;
    for (const T of g.pullTargets()) {
      const d = T.pos.distanceTo(P.p);
      if (d > 14) continue;
      if (d < 2.6) { if (T.banish()) { this._addPrism(T.label); g.score?.(1500, 'BANISHED'); g.fx.wave(P.p, 5, 0.3, new THREE.Color(0.4, 3, 1)); g.sfx.portal?.(false); } continue; }
      T.pull(_v.subVectors(P.p, T.pos).normalize(), (0.4 + (1 - d / 14)) * 150 * dt, d);
      if (Math.random() < 0.5) g.fx.sparks.emit(T.pos, _v.subVectors(P.p, T.pos).multiplyScalar(1.2), new THREE.Color(0.5, 3.5, 1.2), 0.4, 0, 0.04);
    }
  }

  _addPrism(label) {
    const i = this.banished.length, a = i * 0.7 + 0.3, r = 12 + Math.floor(i / 9) * 5;
    const grp = new THREE.Group(); grp.position.set(Math.cos(a) * r, RY + 3.5, -14 + Math.sin(a) * r);
    const prism = new THREE.Mesh(new THREE.OctahedronGeometry(1.8, 0), this.prismMat); prism.scale.set(0.8, 1.6, 0.8); grp.add(prism);
    const fig = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 1.1, 4, 10), this.figMat); grp.add(fig);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), this.figMat); head.position.y = 0.95; grp.add(head);
    this.root.add(grp);
    this.banished.push({ grp, label, bob: Math.random() * 6 });
  }

  update(dt, time) {
    const g = this.g, pl = g.player;
    if (this.inside) {
      this.sky.material.uniforms.uTime.value = time;
      for (const S of this.shards) { S.m.rotation.y += S.w * dt; S.m.position.y = S.y0 + Math.sin(time * 0.4 + S.bob) * 1.5; }
      for (const B of this.banished) { B.grp.rotation.y += dt * 0.5; B.grp.position.y = RY + 3.5 + Math.sin(time * 0.8 + B.bob) * 0.4; }
      // fell off into the void: it gives you back to the throne island
      if (pl.pos.y < RY - 120) { pl.pos.copy(this.arrive); pl.vel.set(0, 0, 0); g.banner('THE VOID', 'it spits you back out', 1.2); }
    }
    for (const P of this.portals) {
      P.t += dt;
      if (!P.closing && P.t > P.life) P.closing = true;
      P.k += ((P.closing ? 0 : 1) - P.k) * Math.min(1, dt * (P.closing ? 5 : 3));
      const s = Math.max(0.001, P.k);
      P.group.scale.set(s, s, s);
      P.mat.uniforms.uTime.value = time; P.mat.uniforms.uOpen.value = Math.min(1, P.k * 1.2);
      P.ring.rotation.z += dt * 1.5;
      P.light.intensity = 140 * P.k;
      if (P.k > 0.5 && Math.random() < 0.7) { const a = Math.random() * Math.PI * 2; _v.set(Math.cos(a) * 2.35, Math.sin(a) * 2.35, 0).applyQuaternion(P.group.quaternion).add(P.p); g.fx.sparks.emit(_v, _a.subVectors(P.p, _v).multiplyScalar(0.8), new THREE.Color(0.5, 4, 1.4), 0.4, 0, 0.04); }
      if (P.closing && P.k < 0.02) { g.scene.remove(P.group); P.mat.dispose(); P.dead = true; continue; }
      if (P.closing || P.k < 0.8) continue;
      // step (or fly) through it
      const c = _v.copy(pl.pos).add(_a.set(0, 1.3, 0));
      const along = _a.subVectors(c, P.p).dot(P.n);
      const lateral = _a.subVectors(c, P.p).addScaledVector(P.n, -along).length();
      if (lateral < 2.1 && Math.abs(along) < 1.0) { this._through(P); break; }
      if (P.side === 'town' && !this.inside) this._pull(P, dt);
    }
    this.portals = this.portals.filter((P) => !P.dead);
  }

  clear() {
    for (const P of this.portals) g_remove(this.g.scene, P.group);
    this.portals = [];
    if (this.inside) { this.inside = false; this.root.visible = false; this.g.onLeave?.(); }
  }
}
function g_remove(scene, o) { scene.remove(o); }
