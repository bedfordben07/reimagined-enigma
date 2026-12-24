// Regent's pocket dimension: the Sanctum. A realm of floating black-stone islands under a churning green
// sky, high above everything (and outside time: the world waits while you're in here). Regent opens a
// portal to it and back. Anything small enough caught near an open portal in town is dragged through and
// banished: it hangs in a stasis prism around the throne.
import * as THREE from 'three';
import { rng } from './textures.js?v=1798107675';
import { extrude } from './geom.js?v=1798107675';
import { realmTime, skyDome, stone, crystal, crystalGeometry, portalMaterial, portalFringe, fuse, mergeGeometries } from './realm.js?v=1798107675';

export const RY = 3000;           // the Sanctum's ground level
const C = new THREE.Vector3(0, RY, 0);
const _v = new THREE.Vector3(), _a = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();

const GREEN = new THREE.Vector3(0.3, 1.9, 0.75);

// ---------------------------------------------------------------- shapes
// A floating island: a flat paved top with a broken rim, and rock hanging under it in ledges and fangs
function islandGeometry(x, y, z, r, depth, seed, seg = 40) {
  const rnd = rng(seed * 131 + 7), rows = 13, pos = [], pave = [], idx = [], wob = Array.from({ length: 5 }, (_, i) => [2 + i * 2 + Math.floor(rnd() * 2), rnd() * 6.28, (0.16 - i * 0.022) * (0.7 + rnd() * 0.6)]);
  const lump = (a, t) => wob.reduce((q, [f, o, k]) => q + Math.sin(a * f + o + t * f * 0.7) * k, 0);
  const put = (a, rr, yy) => { pos.push(x + Math.cos(a) * rr, y + yy, z + Math.sin(a) * rr); pave.push(x, z, r); };
  // top: a fan, then the rim with its own corner so the edge stays crisp
  put(0, 0, 0); for (let i = 0; i < seg; i++) put(i / seg * Math.PI * 2, r * (0.985 + 0.015 * Math.sin(i * 2.4 + seed)), 0);
  for (let i = 0; i < seg; i++) idx.push(0, 1 + (i + 1) % seg, 1 + i);
  const base = 1 + seg;
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
    const t = j / (rows - 1), a = i / seg * Math.PI * 2, step = Math.floor(t * 5) / 5, ledge = t * 0.55 + step * 0.45, n = lump(a, t * 3);
    const fang = Math.pow(Math.max(0, Math.sin(a * 5 + seed) * 0.5 + Math.sin(a * 11 + seed * 2) * 0.35 + 0.15), 1.5) * 0.35 * t;
    const rr = r * (j === 0 ? 0.985 + 0.015 * Math.sin(i * 2.4 + seed) : Math.max(0.015, Math.pow(1 - ledge, 0.8) * (1.0 + n * Math.min(1, t * 3)) + (j === 1 ? 0.03 : 0)) * (j === rows - 1 ? 0.3 : 1));
    put(a, rr, j === 0 ? 0 : -0.5 - depth * (Math.pow(t, 1.25) + fang) - Math.abs(n) * 1.5 * t);
  }
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < seg; i++) { const p = base + j * seg + i, q = base + j * seg + (i + 1) % seg; idx.push(p, q, p + seg, q, q + seg, p + seg); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aPave', new THREE.Float32BufferAttribute(pave, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// A fluted column 11 m tall on a square foot; `snap` breaks it off at that height
function columnGeometry(snap = 0, seed = 1) {
  const shaft = new THREE.CylinderGeometry(0.78, 0.95, 8.6, 60, 12), p = shaft.attributes.position, list = [];
  for (let i = 0; i < p.count; i++) { const X = p.getX(i), Z = p.getZ(i), a = Math.atan2(Z, X), k = 1 - 0.1 * Math.pow(Math.abs(Math.sin(a * 6)), 0.6); let y = p.getY(i) + 5.4; if (snap) y = Math.min(y, snap + Math.sin(a * 2 + seed) * 0.5 + Math.sin(a * 5 + seed * 3) * 0.22 + X * 0.3); p.setXYZ(i, X * k, y, Z * k); }
  shaft.computeVertexNormals(); list.push(shaft);
  const add = (g, y) => list.push(g.translate(0, y, 0));
  add(new THREE.BoxGeometry(2.7, 0.5, 2.7), 0.25); add(new THREE.CylinderGeometry(1.12, 1.25, 0.32, 40), 0.66); add(new THREE.TorusGeometry(1.02, 0.14, 10, 40).rotateX(Math.PI / 2), 0.96);
  if (!snap) { add(new THREE.TorusGeometry(0.86, 0.12, 10, 40).rotateX(Math.PI / 2), 9.75); add(new THREE.CylinderGeometry(1.35, 0.85, 0.7, 40), 10.2); add(new THREE.BoxGeometry(2.8, 0.45, 2.8), 10.78); }
  return fuse(list);
}
const path = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
const mirror = (pts) => [...pts, ...pts.slice().reverse().filter(([x]) => x > 1e-3).map(([x, y]) => [-x, y])];
// Flames that always face you: tongues of fire drawn on a card
const FLAME = () => new THREE.ShaderMaterial({
  uniforms: { uTime: realmTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: `varying vec2 vU; varying float vS; void main() { vU = uv; vec4 o = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); vS = o.x * 0.37 + o.z; vec3 to = cameraPosition - o.xyz; vec3 side = normalize(vec3(to.z, 0.0, -to.x)); float k = length(modelMatrix[0].xyz);
    gl_Position = projectionMatrix * viewMatrix * vec4(o.xyz + side * position.x * k + vec3(0.0, position.y * k, 0.0), 1.0); }`,
  fragmentShader: `uniform float uTime; varying vec2 vU; varying float vS;
    float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    void main() { vec2 u = vec2(vU.x * 2.0 - 1.0, vU.y); float t = uTime * 1.7 + vS; u.x += (n(vec2(u.y * 3.0 - t * 1.6, vS)) - 0.5) * 0.7 * u.y;
      float f = n(vec2(u.x * 3.0, u.y * 3.0 - t * 2.2)) * 0.6 + n(vec2(u.x * 7.0, u.y * 6.0 - t * 4.0)) * 0.4, w = (1.0 - u.y) * (0.35 + 0.65 * smoothstep(0.0, 0.2, u.y)), k = smoothstep(0.0, 0.5, w * (0.65 + 0.7 * f) - abs(u.x)) * smoothstep(0.0, 0.06, u.y);
      gl_FragColor = vec4(mix(vec3(0.05, 0.9, 0.3), vec3(1.5, 2.6, 1.4), k * k * (1.1 - u.y)) * k * 0.6, 1.0); }`,
});
// Light pouring over the edge of an island into the void
const FALL = () => new THREE.ShaderMaterial({
  uniforms: { uTime: realmTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float uTime; varying vec2 vU;
    float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    void main() { float y = 1.0 - vU.y, s = n(vec2(vU.x * 14.0, y * 3.0 - uTime * 0.9)) * 0.6 + n(vec2(vU.x * 38.0, y * 7.0 - uTime * 1.6)) * 0.4;
      float k = pow(s, 2.2) * smoothstep(0.0, 0.18, vU.x) * smoothstep(1.0, 0.82, vU.x) * smoothstep(1.0, 0.1, y); gl_FragColor = vec4(vec3(0.12, 1.1, 0.45) * k * (0.8 + 1.4 * exp(-y * 12.0)), 1.0); }`,
});

export class Pocket {
  constructor(g) {
    // g: { scene, fx, sfx, banner, shake, flash, player, night, onEnter, onLeave }
    this.g = g;
    this.inside = false;
    this.portals = [];              // open portals: { p, n (facing), t, life, side: 'town'|'sanctum', grow, mesh }
    this.back = null;               // where you came in from town
    this.banished = [];             // prisms in the Sanctum
    this.root = new THREE.Group(); this.root.visible = false; g.scene.add(this.root);
    this.islands = [];
    this._build();
    this.portalGeo = new THREE.CircleGeometry(2.3, 48);
    this.ringGeo = new THREE.TorusGeometry(2.33, 0.035, 8, 96);
  }

  // ---------------------------------------------------------------- the realm
  _build() {
    const R = this.root, r = rng(77), add = (geo, mat, shade = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = shade; R.add(m); return m; };
    const paved = stone({ color: 0x2a3130, glow: 0x2cff86, power: 1.6, veins: 0.9, scale: 11, roughness: 0.62, paved: true }), black = stone({ color: 0x20262a, glow: 0x2cff86, power: 1.3, veins: 0.55, scale: 6, roughness: 0.42, metalness: 0.25, carved: 1 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xa87c32, roughness: 0.32, metalness: 0.95, envMapIntensity: 2.4, emissive: 0x2a1c06, emissiveIntensity: 0.5 });
    const gems = this.gemMat = crystal({ deep: 0x03200f, bright: 0x18e070, odd: 0xb0e020, rim: 0xb8ffd4, power: 1.1 }), inst = (geo, mat, list) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; R.add(m); return m; };
    const mat4 = (x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    this.sky = skyDome('sanctum', 900); this.sky.position.copy(C); R.add(this.sky);

    // ---- the islands, all one mesh
    const lands = [], island = (x, y, z, rad, depth, seg) => { lands.push(islandGeometry(x, y, z, rad, depth, lands.length + 1, seg)); this.islands.push({ x, y, z, r: rad }); };
    island(0, RY, 0, 34, 44, 96);                 // the throne island
    const ring = [[62, 6, 10, 18], [44, -5, 9, 20], [70, 14, 7, 14], [52, 22, 6, 15], [80, 2, 11, 24], [38, 10, 8, 16]], outer = [];
    ring.forEach(([d, h, rad, dp], i) => { const a = i / ring.length * Math.PI * 2 + 0.4; island(Math.cos(a) * d, RY + h, Math.sin(a) * d, rad, dp, 48); outer.push(this.islands[this.islands.length - 1]); });
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, d = 44 + (i % 3) * 7; island(Math.cos(a) * d, RY + 2 + (i % 4) * 3, Math.sin(a) * d, 2.2, 5, 18); }     // stepping stones
    add(mergeGeometries(lands), paved);
    // far off, more of them, going down into the dark
    const far = islandGeometry(0, 0, 0, 1, 1.5, 9, 40), farM = stone({ color: 0x10181a, glow: 0x20d070, power: 1.4, veins: 1.2, scale: 40, roughness: 0.8 });
    inst(far, farM, Array.from({ length: 26 }, (_, i) => { const a = i * 2.4 + r(), d = 190 + r() * 420, k = 14 + r() * 44; return mat4(Math.cos(a) * d, RY - 150 + r() * (Math.sin(a) < -0.6 ? 110 : 330), Math.sin(a) * d, (r() - 0.5) * 0.2, r() * 6, (r() - 0.5) * 0.2, k, k * (0.7 + r() * 0.8), k); }));

    // ---- a ring of columns round the rim, some still whole, with the way in and the throne left open
    const whole = [], stubA = [], stubB = [], fallen = [];
    for (let i = 0; i < 14; i++) {
      const a = (i + 0.5) / 14 * Math.PI * 2, x = Math.cos(a) * 29.4, z = Math.sin(a) * 29.4; if (Math.abs(x) < 7 && z > 0) continue;
      const k = [0, 1, 0, 0, 2, 0, 1, 0, 0, 2, 0, 0, 1, 0][i]; (k === 0 ? whole : k === 1 ? stubA : stubB).push(mat4(x, RY, z, 0, -a, 0, 1));
      if (k) fallen.push(mat4(x * 0.93 + 2, RY + 0.75, z * 0.93, Math.PI / 2, 0, a * 3, 0.95, 0.34, 0.95), mat4(x * 1.02, RY + 8 + k * 2, z * 1.02, 0.5 * k, a, 0.4, 0.95, 0.22, 0.95));   // one drum on the floor, one that never landed
    }
    const colW = columnGeometry(), drum = columnGeometry(5.4, 3).translate(0, -3.4, 0);
    inst(colW, black, whole); inst(columnGeometry(6.6, 1), black, stubA); inst(columnGeometry(3.2, 2), black, stubB); inst(drum, black, fallen);

    // ---- the throne
    const T = (g, y, z = -14, x = 0) => g.translate(x, RY + y, z), rock = [], trim = [];
    [[8, 0.42], [6.9, 0.42], [5.8, 0.42], [4.8, 0.42]].forEach(([rad, h], i) => { rock.push(T(new THREE.CylinderGeometry(rad, rad + 0.12, h - 0.08, 64), 0.21 + i * 0.42)); trim.push(T(new THREE.TorusGeometry(rad + 0.03, 0.045, 8, 96).rotateX(Math.PI / 2), 0.4 + i * 0.42)); });
    // the back: a pointed arch between two buttresses, with a rose of light where your head would be
    const back = path(mirror([[0, 9.2], [0.35, 7.9], [0.8, 7.1], [1.25, 6.5], [1.5, 5.6], [1.62, 4.2], [1.62, 0], [0, 0]])); const eye = new THREE.Path(); eye.absarc(0, 5.7, 0.62, 0, 6.2832, true); back.holes.push(eye);
    const arch = new THREE.Path(mirror([[0, 4.6], [0.55, 4.0], [0.8, 3.3], [0.8, 1.5], [0, 1.5]]).map(([x, y]) => new THREE.Vector2(x, y)).reverse()); back.holes.push(arch);
    rock.push(T(extrude(back, 0.4, 0.09, 4), 1.7, -15.2), T(new THREE.BoxGeometry(2.6, 6, 0.12), 4.8, -15.32), T(extrude(path([[-1.55, 0], [1.55, 0], [1.4, 1.05], [-1.4, 1.05]]), 1.9, 0.08, 3), 1.75, -14.1));
    for (const s of [-1, 1]) {
      rock.push(T(extrude(path([[0, 0], [0.62, 0], [0.55, 5.4], [0.3, 8.1], [0.06, 9.9], [0.0, 5.4]].map(([x, y]) => [x * s, y])), 0.75, 0.07, 3), 1.7, -15.25, s * 1.72));
      rock.push(T(extrude(path([[0, 0], [1.9, 0], [2.0, 1.6], [1.75, 1.95], [0.1, 1.95]]), 0.34, 0.07, 3).rotateY(-Math.PI / 2), 1.7, -15.0, s * 1.5));          // arms
      rock.push(T(new THREE.TorusGeometry(0.27, 0.13, 12, 24).rotateY(Math.PI / 2), 3.55, -12.98, s * 1.5)); trim.push(T(new THREE.SphereGeometry(0.17, 20, 14), 3.55, -12.98, s * 1.5));
      for (let i = 0; i < 4; i++) { const h = 5.6 - i * 1.15, w = new THREE.ConeGeometry(0.2, h, 5); w.translate(0, h / 2, 0); w.rotateZ(-s * (0.24 + i * 0.27)); rock.push(T(w, 4.6 - i * 0.75, -15.35, s * (1.9 + i * 0.1))); }      // a crest of spines
      trim.push(T(new THREE.BoxGeometry(0.06, 5.2, 0.06), 4.4, -14.84, s * 1.5));
    }
    trim.push(T(new THREE.TorusGeometry(0.72, 0.075, 10, 48), 7.4, -14.9)); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; trim.push(T(new THREE.BoxGeometry(0.05, 0.62, 0.05).translate(0, 0.33, 0).rotateZ(a), 7.4, -15.1)); }
    // braziers: a claw-footed bowl on a turned stem
    const fires = []; for (const s of [-1, 1]) for (const [x, z] of [[6, -10], [10.5, -3]]) {
      const bowl = new THREE.LatheGeometry([[0, 0], [0.75, 0.02], [0.6, 0.16], [0.2, 0.34], [0.14, 1.2], [0.24, 1.32], [0.13, 1.46], [0.15, 2.3], [0.5, 2.5], [0.92, 2.85], [1.0, 3.12], [0.88, 3.12], [0.75, 2.9], [0, 2.75]].map(([a, b]) => new THREE.Vector2(a, b)), 36);
      rock.push(T(bowl, 0, z, s * x)); trim.push(T(new THREE.TorusGeometry(0.98, 0.05, 8, 40).rotateX(Math.PI / 2), 3.12, z, s * x)); for (let i = 0; i < 3; i++) { const a = i * 2.094; trim.push(T(new THREE.ConeGeometry(0.08, 0.7, 6), 3.4, z + Math.sin(a) * 0.98, s * x + Math.cos(a) * 0.98)); }
      fires.push([s * x, z]);
    }
    const flameG = new THREE.PlaneGeometry(2.0, 3.0, 1, 1).translate(0, 1.4, 0), flameM = FLAME();
    fires.forEach(([x, z], i) => { const f = add(flameG, flameM, false); f.position.set(x, RY + 2.75, z); f.frustumCulled = false; f.userData.noOutline = true; if (i % 2 === 0) { const l = new THREE.PointLight(0x55ff88, 70, 44, 1.6); l.position.set(x, RY + 4.2, z); R.add(l); } });
    // a broken ring of stone stands in the air behind it, turning too slowly to see
    this.halo = new THREE.Group(); this.halo.position.set(0, RY + 11, -23); R.add(this.halo); const arcs = [], band = [];
    for (let i = 0; i < 11; i++) { if (i === 4 || i === 7) continue; const a0 = i / 11 * 6.2832 + 0.03, a1 = (i + 1) / 11 * 6.2832 - 0.03 - (i % 3) * 0.05, out = 0.25 * ((i * 7) % 4), sh = new THREE.Shape(); sh.absarc(0, 0, 11.6 + out, a0, a1, false); sh.absarc(0, 0, 9.6 + out, a1, a0, true); arcs.push(extrude(sh, 1.0, 0.12, 3).translate(0, 0, (i % 2) * 0.5)); band.push(new THREE.TorusGeometry(10.6 + out, 0.07, 8, 24, a1 - a0 - 0.08).rotateZ(a0 + 0.04).translate(0, 0, (i % 2) * 0.5 + 0.66)); }
    for (const [list, mat] of [[arcs, black], [band, gold]]) { const m = new THREE.Mesh(fuse(list), mat); m.castShadow = true; this.halo.add(m); }
    add(fuse(rock), black); add(fuse(trim), gold);
    this.gem = add(crystalGeometry(5, 0), gems); this.gem.scale.set(2.6, 1.1, 2.6); this.gem.position.set(0, RY + 6.85, -15.0);

    // ---- crystals: growing on the outer islands and round the rim, and hanging underneath
    const c1 = [], c2 = [], sow = (I, n, lo, hi) => { for (let i = 0; i < n; i++) { const a = r() * 6.28, d = I.r * (0.8 + r() * 0.12), k = lo + r() * (hi - lo); (i % 2 ? c1 : c2).push(mat4(I.x + Math.cos(a) * d, I.y - 0.1, I.z + Math.sin(a) * d, (r() - 0.5) * 0.4, r() * 6, (r() - 0.5) * 0.4, k)); } };
    for (const I of outer) sow(I, 5, 1.2, 4.5); for (let i = 0; i < 16; i++) { const a = 0.5 + i / 16 * 6.28, k = 1 + r() * 2; if (Math.sin(a) > 0.93) continue; c1.push(mat4(Math.cos(a) * 32.4, RY - 0.1, Math.sin(a) * 32.4, 0, r() * 6, 0, k)); }
    for (const I of [this.islands[0], ...outer]) for (let i = 0; i < (I.r > 20 ? 14 : 5); i++) { const a = r() * 6.28, d = I.r * (0.35 + r() * 0.3), k = I.r * (0.18 + r() * 0.16); c2.push(mat4(I.x + Math.cos(a) * d, I.y - I.r * 0.55, I.z + Math.sin(a) * d, Math.PI + (r() - 0.5) * 0.6, r() * 6, (r() - 0.5) * 0.6, k)); }
    inst(crystalGeometry(1), gems, c1); inst(crystalGeometry(2, 8), gems, c2);

    // ---- chains that hold the near islands to the great one
    const link = new THREE.TorusGeometry(0.42, 0.11, 7, 14).scale(1, 1.55, 1), links = [], dir = new THREE.Vector3(), q = new THREE.Quaternion(), tw = new THREE.Quaternion();
    for (const I of outer) {
      const k = Math.hypot(I.x, I.z), a = new THREE.Vector3(I.x / k * 33.6, RY - 0.8, I.z / k * 33.6), b = new THREE.Vector3(I.x - I.x / k * I.r * 0.96, I.y - 0.8, I.z - I.z / k * I.r * 0.96), len = a.distanceTo(b); if (len < 4) continue;
      const curve = new THREE.QuadraticBezierCurve3(a, a.clone().add(b).multiplyScalar(0.5).add(new THREE.Vector3(0, -len * 0.3, 0)), b), n = Math.floor(curve.getLength() / 1.02);
      for (let i = 0; i <= n; i++) { curve.getPointAt(i / n, _v); curve.getTangentAt(i / n, dir); q.setFromUnitVectors(UP, dir).multiply(tw.setFromAxisAngle(UP, i % 2 ? Math.PI / 2 : 0)); links.push(new THREE.Matrix4().compose(_v, q, new THREE.Vector3(1, 1, 1))); }
    }
    inst(link, new THREE.MeshStandardMaterial({ color: 0x4a4f50, roughness: 0.45, metalness: 0.85, envMapIntensity: 1.5 }), links);

    // ---- falls of light off the edges
    const falls = []; const fall = (I, a, w, h) => { const g = new THREE.PlaneGeometry(w, h, 6, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / I.r, d = 0.5 - p.getY(i) / h, out = I.r * 0.985 + Math.sqrt(d) * 1.6; p.setXYZ(i, I.x + Math.cos(a + u) * out, I.y + 0.03 - d * h, I.z + Math.sin(a + u) * out); } falls.push(g); };
    for (const a of [0.15, 2.5, 3.6, 5.4]) fall(this.islands[0], a, 5, 46); outer.forEach((I, i) => fall(I, i * 1.7, I.r * 0.6, 26));
    const F = add(mergeGeometries(falls), FALL(), false); F.userData.noOutline = true; F.frustumCulled = false;

    // drifting shards of rock in the air
    this.shards = []; const n = 60, sm = this.shardMesh = new THREE.InstancedMesh(islandGeometry(0, 0, 0, 1, 1.6, 4, 14).scale(1, 0.8, 1), farM, n); sm.castShadow = true; sm.frustumCulled = false; R.add(sm);
    for (let i = 0; i < n; i++) { const a = -0.95 + r() * 5.0, d = 38 + r() * 120; this.shards.push({ p: new THREE.Vector3(Math.cos(a) * d, RY - 20 + r() * 80, Math.sin(a) * d), e: new THREE.Euler((r() - 0.5) * 1.2, r() * 6, (r() - 0.5) * 1.2), s: new THREE.Vector3(0.5 + r() * 2, 0.6 + r() * 2.4, 0.5 + r() * 2), w: (r() - 0.5) * 0.4, bob: r() * 6 }); }
    this.hemi = new THREE.HemisphereLight(0x5dffb0, 0x06180f, 0.8); this.hemi.position.set(0, RY + 50, 0); R.add(this.hemi);
    this.arrive = new THREE.Vector3(0, RY, 18);    // where you step out
    this.prismGeo = crystalGeometry(3, 0).translate(0, -0.5, 0); this.capGeo = crystalGeometry(8, 7);
    this.prismMat = new THREE.MeshPhysicalMaterial({ color: 0x0d8a48, transparent: true, opacity: 0.2, roughness: 0.03, metalness: 0, clearcoat: 1, emissive: 0x0f7038, emissiveIntensity: 0.55, envMapIntensity: 2, depthWrite: false, side: THREE.DoubleSide, flatShading: true });
    this.figMat = new THREE.MeshStandardMaterial({ color: 0x0c0e10, roughness: 0.4, metalness: 0.7, emissive: 0x0b3a18, emissiveIntensity: 0.4 });
    this._drift(0, 0);
  }
  _drift(dt, time) {
    this.shards.forEach((S, i) => { S.e.y += S.w * dt; _v.copy(S.p); _v.y += Math.sin(time * 0.4 + S.bob) * 1.5; this.shardMesh.setMatrixAt(i, _m.compose(_v, _q.setFromEuler(S.e), S.s)); });
    this.shardMesh.instanceMatrix.needsUpdate = true; this.halo.rotation.z = time * 0.02; this.gem.rotation.y = time * 0.5;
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
    const mat = portalMaterial(side === 'town' ? 'sanctum' : 'town', { rim: GREEN, spin: 1, night: g.night });
    const disc = new THREE.Mesh(this.portalGeo, mat); disc.userData.noOutline = true; group.add(disc);
    const fringe = portalFringe(2.3, GREEN); fringe.material.uniforms.uOpen = mat.uniforms.uOpen; group.add(fringe);
    const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.2, 1.0) })); ring.userData.noOutline = true; group.add(ring);
    const light = new THREE.PointLight(0x44ff88, 0, 22, 1.6); group.add(light);
    const P = { p: p.clone(), n: facing.clone().setY(0).normalize(), side, t: 0, life: side === 'town' ? 14 : 30, group, mat, fringe, ring, light, k: 0, closing: false, used: false };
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
    const prism = new THREE.Mesh(this.prismGeo, this.prismMat); prism.scale.set(12, 6, 12); prism.renderOrder = 2; grp.add(prism);
    const foot = new THREE.Mesh(this.capGeo, this.gemMat); foot.scale.setScalar(1.3); foot.position.y = -3.3; grp.add(foot);
    const fig = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 1.1, 4, 10), this.figMat); grp.add(fig);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), this.figMat); head.position.y = 0.95; grp.add(head);
    this.root.add(grp);
    this.banished.push({ grp, label, bob: Math.random() * 6 });
  }

  update(dt, time) {
    const g = this.g, pl = g.player;
    realmTime.value = time;
    if (this.inside) {
      this._drift(dt, time);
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
      P.mat.uniforms.uOpen.value = Math.min(1, P.k * 1.2);
      P.ring.rotation.z += dt * 1.5;
      P.light.intensity = 70 * P.k;
      if (P.k > 0.5 && Math.random() < 0.7) { const a = Math.random() * Math.PI * 2; _v.set(Math.cos(a) * 2.35, Math.sin(a) * 2.35, 0).applyQuaternion(P.group.quaternion).add(P.p); g.fx.sparks.emit(_v, _a.subVectors(P.p, _v).multiplyScalar(0.8), new THREE.Color(0.5, 4, 1.4), 0.4, 0, 0.04); }
      if (P.closing && P.k < 0.02) { g.scene.remove(P.group); P.mat.dispose(); P.fringe.geometry.dispose(); P.fringe.material.dispose(); P.dead = true; continue; }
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
