// The wide world around the destructible town: 24 km of open landscape for supersonic flight, under an
// atmosphere you can climb right out of (see space.js).
// Rolling hills rise into a snow-capped range to the north, the coast and open sea lie east and forests cover
// the slopes. The town is the only city: the countryside around it is open ground (the army's base is out
// there). The far-city tower code is kept but the list is empty.
import * as THREE from 'three';
import { landMaterial, pineGeometry, oakGeometry, rockGeometry } from './land.js?v=1798068434';
import { waterMaterial, waterMesh } from './water.js?v=1798068434';

// Map size: 'town' (just the town and fields), 'mid' (~10 km of countryside around it), 'big' (24 km).
export const MAP = 'big';
export const BIG = MAP !== 'town';
const CFG = MAP === 'big'
  ? { half: 12000, flat: 640, blend: 1500, hill: 0.05, hillMax: 260, hillScale: 1400, north: [-2500, -7500], ridgeScale: 2600, ridgeH: 2100, peakScale: 3000, peakH: 700, trees: 9000, clouds: 420, cloudY: [900, 800], cloudS: [60, 140] }
  : { half: 5200, flat: 620, blend: 1500, hill: 0.07, hillMax: 220, hillScale: 1300, north: [-1800, -4200], ridgeScale: 1600, ridgeH: 1100, peakScale: 2100, peakH: 380, trees: 9000, clouds: 300, cloudY: [380, 380], cloudS: [40, 90] };
export const WORLD_HALF = MAP === 'town' ? 600 : CFG.half;
export const SEA_LEVEL = -3;
const FLAT_R = CFG.flat, BLEND_R = CFG.blend;

// ---------------------------------------------------------------- height field
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, oct = 5) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; } return s; }
function ridged(x, z, oct = 5) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(vnoise(x * f, z * f) * 2 - 1); s += a * n * n; f *= 2.1; a *= 0.5; } return s; }
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// cities: centre, radius, height scale, style
export const CITIES = []; // the town is the only city
// a city sits on ground levelled to this height
const CITY_BASE = CITIES.map((c) => Math.max(SEA_LEVEL + 3, rawH(c.x, c.z) * 0.35));

function rawH(x, z) {
  const r = Math.hypot(x, z);
  const k = sstep(FLAT_R, BLEND_R, r);
  if (k <= 0) return 0;
  // rolling hills everywhere, more relief further out
  let h = (fbm(x / CFG.hillScale, z / CFG.hillScale) - 0.3) * (40 + Math.min(CFG.hillMax, (r - FLAT_R) * CFG.hill));
  // the northern range: ridged peaks
  const north = sstep(CFG.north[0], CFG.north[1], z);
  h += north * (ridged(x / CFG.ridgeScale + 3.1, z / CFG.ridgeScale) * CFG.ridgeH - CFG.ridgeH * 0.1);
  // a few lone peaks
  h += sstep(0.62, 0.9, vnoise(x / CFG.peakScale + 7, z / CFG.peakScale - 2)) * CFG.peakH;
  // water: the big map has an eastern coast; the mid map a lake to the east with a beach
  let sea;
  if (MAP === 'big') { const coast = 4200 + (fbm(z / 1800, 5.3) - 0.5) * 1400; sea = sstep(coast - 600, coast + 900, x); }
  else { const ld = Math.hypot((x - 3500) / 1.3, z - 700) + (fbm(x / 600, z / 600, 3) - 0.5) * 320; sea = sstep(1120, 600, ld); }
  h = h * (1 - sea) + (-70 - fbm(x / 900, z / 900) * 40) * sea;
  return h * k;
}

// the river east of town: a canal between concrete quays, dammed at the north end into a reservoir
export const RIVER = { x0: 244, x1: 284, z0: -560, bed: -3.2, water: -1.0 };
export function riverK(x, z) {
  if (z < RIVER.z0 - 2) return 0;
  const e = Math.min(x - RIVER.x0, RIVER.x1 - x);
  return e <= -0.5 ? 0 : sstep(-0.5, 1.5, e);
}
// Zenith's alternate reality, the Umbral Reach: a flat obsidian plain far beyond the edge of the map (see rift.js)
export const RIFT = { x: 0, z: 40000, r: 2400 };
export function inRift(x, z) { return Math.hypot(x - RIFT.x, z - RIFT.z) < RIFT.r + 600; }
// the second town, Larkfield: out west on ground levelled for it (its buildings are in town2.js)
export const TOWN2 = { x: -4300, z: 900, r: 250 };
let TOWN2_BASE = null;
export function town2Base() { if (TOWN2_BASE === null) TOWN2_BASE = BIG ? Math.max(SEA_LEVEL + 4, rawH(TOWN2.x, TOWN2.z)) : 0; return TOWN2_BASE; }
export function terrainH(x, z) {
  if (inRift(x, z)) return 0;
  if (!BIG) return riverK(x, z) * RIVER.bed;
  let h = rawH(x, z);
  const rk = riverK(x, z);
  if (rk > 0) h = h * (1 - rk) + Math.min(h, RIVER.bed) * rk;
  for (let i = 0; i < CITIES.length; i++) {
    const c = CITIES[i], d = Math.hypot(x - c.x, z - c.z);
    const k = sstep(c.r + 400, c.r * 0.9, d);
    if (k > 0) h = h * (1 - k) + CITY_BASE[i] * k;
  }
  if (rk > 0) h = Math.min(h, h * (1 - rk) + RIVER.bed * rk);
  { const d = Math.hypot(x - TOWN2.x, z - TOWN2.z); if (d < TOWN2.r + 420) { const k = sstep(TOWN2.r + 420, TOWN2.r + 10, d); h = h * (1 - k) + town2Base() * k; } }
  return h;
}
// where something can stand: the land, or the sea surface
export function groundH(x, z) { return Math.max(terrainH(x, z), SEA_LEVEL); }

// ---------------------------------------------------------------- world build
export function buildWorld(scene) {
  if (!BIG) {
    // just a wide field around the town, fading into the haze
    const g = new THREE.Group(); scene.add(g);
    const field = new THREE.Mesh(new THREE.RingGeometry(590, 3000, 64, 1), new THREE.MeshStandardMaterial({ color: 0x4f6a3a, roughness: 1 }));
    field.rotation.x = -Math.PI / 2; field.position.y = -0.02; field.receiveShadow = true; g.add(field);
    const noTowers = { list: [], uNight: { value: 0 }, at: () => null, topple() {}, update() {} };
    return { group: g, towers: noTowers, cloudMat: new THREE.MeshStandardMaterial(), clouds: null };
  }
  const group = new THREE.Group(); scene.add(group);

  // terrain: a big grid, finer near the middle (vertices pulled toward the centre)
  const N = 380;
  const geo = new THREE.PlaneGeometry(2 * WORLD_HALF, 2 * WORLD_HALF, N, N); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const warp = (t) => Math.sign(t) * Math.pow(Math.abs(t), 1.6); // denser grid near the town
  for (let i = 0; i < pos.count; i++) {
    const x = warp(pos.getX(i) / WORLD_HALF) * WORLD_HALF, z = warp(pos.getZ(i) / WORLD_HALF) * WORLD_HALF;
    const h = terrainH(x, z);
    const r = Math.hypot(x, z);
    pos.setXYZ(i, x, r < FLAT_R + 40 ? Math.min(-0.35, h - 0.35) : h - 0.35, z);
    // colour by height and slope (slope from neighbouring samples)
    const sl = Math.hypot(terrainH(x + 30, z) - h, terrainH(x, z + 30) - h) / 30;
    const n = fbm(x / 300, z / 300, 3);
    if (riverK(x, z) > 0.3) c.setRGB(0.26, 0.24, 0.19);                              // river mud
    else if (h < SEA_LEVEL + 2.5 && r > FLAT_R) c.setRGB(0.76, 0.7, 0.52);               // beach / seabed
    else if (h > CFG.ridgeH * 0.55 + n * CFG.ridgeH * 0.12) c.setRGB(0.93, 0.95, 0.98);                       // snow
    else if (sl > 0.55 || h > CFG.ridgeH * 0.38) c.setRGB(0.42 + n * 0.1, 0.4 + n * 0.08, 0.37);   // rock
    else c.setRGB(0.2 + n * 0.08, 0.3 + n * 0.1, 0.13 + n * 0.04);                 // grass
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, landMaterial({ snow: CFG.ridgeH * 0.55, sea: SEA_LEVEL }));
  terrain.receiveShadow = true;
  group.add(terrain);

  // sea
  const seaMat = waterMaterial({ color: 0x0c3a4e, clarity: 5, flow: [-0.5, 0.2], chop: 1.25 });
  const sea = waterMesh(new THREE.PlaneGeometry(2 * WORLD_HALF + 20000, 2 * WORLD_HALF + 20000), seaMat);
  sea.rotation.x = -Math.PI / 2; sea.position.set(WORLD_HALF, SEA_LEVEL, 0); group.add(sea);
  // keep the sea off the land: only the part beyond the coast shows (terrain covers it elsewhere)

  // forests: instanced trees on gentle grassy slopes
  const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const trees = [];
  let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < CFG.trees * 7 && trees.length < CFG.trees; i++) {
    const x = (rnd() * 2 - 1) * WORLD_HALF * 0.95, z = (rnd() * 2 - 1) * WORLD_HALF * 0.95;
    if (Math.hypot(x, z) < FLAT_R + 200) continue;
    if (fbm(x / 900 + 11, z / 900, 3) < 0.5) continue; // forests come in patches
    if (CITIES.some((ct) => Math.hypot(x - ct.x, z - ct.z) < ct.r + 120)) continue;
    if (Math.hypot(x - TOWN2.x, z - TOWN2.z) < TOWN2.r + 40) continue;
    const h = terrainH(x, z);
    if (h < SEA_LEVEL + 3 || h > CFG.ridgeH * 0.45) continue;
    const sl = Math.hypot(terrainH(x + 10, z) - h, terrainH(x, z + 10) - h) / 10;
    if (sl > 0.5) continue;
    trees.push([x, h, z, 0.7 + rnd() * 0.9, rnd() * 6.28]);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  // four kinds: conifers take over as you climb, broadleaves keep to the low ground. Split into 6 km squares so
  // the forests behind you aren't drawn
  const kinds = [pineGeometry(5), pineGeometry(6), oakGeometry(7), oakGeometry(8)], tint = new THREE.Color();
  const scatter = (list, geos, mat, place) => {
    const cells = new Map();
    for (const it of list) { const k = `${it.kind},${Math.floor(it.x / 6000)},${Math.floor(it.z / 6000)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(it); }
    for (const l of cells.values()) {
      const im = new THREE.InstancedMesh(geos[l[0].kind], mat, l.length);
      l.forEach((it, i) => { place(it); im.setMatrixAt(i, m); im.setColorAt(i, tint); });
      im.receiveShadow = true; group.add(im);
    }
  };
  scatter(trees.map(([x, y, z, sc, yaw]) => ({ x, y, z, sc, yaw, kind: (rnd() < sstep(20, 220, y) * 0.8 + 0.15 ? 0 : 2) + (rnd() < 0.5 ? 0 : 1) })), kinds, treeMat, (t) => {
    const k = t.sc * (t.kind < 2 ? 9 : 7.5);
    m.compose(p.set(t.x, t.y - 0.6, t.z), q.setFromAxisAngle(UP, t.yaw), s.set(k * (0.85 + rnd() * 0.3), k, k * (0.85 + rnd() * 0.3)));
    const b = 0.8 + rnd() * 0.45; tint.setRGB(b * (0.9 + rnd() * 0.35), b, b * 0.9);
  });
  // boulders: thick on the steep ground and along the shore, now and then alone in a field
  const rocks = [];
  for (let i = 0; i < 26000 && rocks.length < 2600; i++) {
    const a = rnd() * 6.283, rr = FLAT_R + 60 + Math.pow(rnd(), 1.5) * WORLD_HALF * 0.85, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (Math.hypot(x - TOWN2.x, z - TOWN2.z) < TOWN2.r + 40 || riverK(x, z) > 0) continue;
    const y = terrainH(x, z); if (y < SEA_LEVEL - 1.5) continue;
    const sl = Math.hypot(terrainH(x + 8, z) - y, terrainH(x, z + 8) - y) / 8;
    if (rnd() > 0.05 + sl * 1.6 + (y < SEA_LEVEL + 3 ? 0.5 : 0)) continue;
    rocks.push({ x, y, z, sc: 1.2 + Math.pow(rnd(), 4) * 13, kind: Math.floor(rnd() * 3) });
  }
  scatter(rocks, [rockGeometry(11), rockGeometry(12), rockGeometry(13)], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), (t) => {
    m.compose(p.set(t.x, t.y + t.sc * 0.08 - 0.35, t.z), q.setFromEuler(new THREE.Euler(rnd() * 0.5, rnd() * 6.28, rnd() * 0.5)), s.set(t.sc * (0.8 + rnd() * 0.5), t.sc * (0.7 + rnd() * 0.4), t.sc));
    tint.setScalar(0.8 + rnd() * 0.5);
  });

  // cities
  const towers = buildCities(group);

  // a layer of cumulus at 900–1700 m: flying through them sells the speed
  const cloudGeo = mergeCloud();
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, emissive: 0x6a7280, emissiveIntensity: 0.35, flatShading: false });
  const NC = CFG.clouds;
  const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, NC);
  for (let i = 0; i < NC; i++) {
    const sc = CFG.cloudS[0] + rnd() * CFG.cloudS[1];
    m.compose(p.set((rnd() * 2 - 1) * WORLD_HALF, CFG.cloudY[0] + rnd() * CFG.cloudY[1], (rnd() * 2 - 1) * WORLD_HALF), q.setFromAxisAngle(UP, rnd() * 6.28), s.set(sc * (1 + rnd()), sc * 0.45, sc));
    clouds.setMatrixAt(i, m);
  }
  group.add(clouds);

  return { group, terrain, sea, seaMat, towers, cloudMat, clouds };
}
const UP = new THREE.Vector3(0, 1, 0);

function mergeGeos(list) {
  const pos = [], nor = [], col = [];
  for (const [g, color] of list) {
    const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals();
    pos.push(...n.attributes.position.array); nor.push(...n.attributes.normal.array);
    for (let i = 0; i < n.attributes.position.count; i++) col.push(color.r, color.g, color.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
function mergeCloud() {
  const parts = [];
  for (const [x, y, z, r] of [[0, 0, 0, 1], [0.9, -0.1, 0.2, 0.75], [-0.9, -0.15, -0.1, 0.7], [0.3, 0.35, -0.3, 0.7], [-0.4, 0.25, 0.4, 0.6], [1.5, -0.25, -0.3, 0.5], [-1.5, -0.3, 0.2, 0.5]]) {
    const g = new THREE.IcosahedronGeometry(r, 1); g.translate(x, y, z); parts.push([g, new THREE.Color(1, 1, 1)]);
  }
  const g = mergeGeos(parts); g.deleteAttribute('color'); return g;
}

// ---------------------------------------------------------------- far cities
// Towers are boxes drawn with a facade shader: window grids in world space, lit at night.
function buildCities(group) {
  let seed = 77; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const list = [];
  CITIES.forEach((ct, ci) => {
    const base = CITY_BASE[ci];
    const blk = 42, cells = Math.floor(ct.r / blk);
    for (let gx = -cells; gx <= cells; gx++) for (let gz = -cells; gz <= cells; gz++) {
      const cx = ct.x + gx * blk, cz = ct.z + gz * blk;
      const d = Math.hypot(cx - ct.x, cz - ct.z) / ct.r;
      if (d > 1) continue;
      if ((gx % 4 === 0) || (gz % 4 === 0)) continue; // avenues to fly down
      if (rnd() < 0.12) continue;
      const tall = Math.pow(1 - d, 2.2) * ct.h;
      const h = 12 + rnd() * 30 + tall * (60 + rnd() * 220);
      const w = 18 + rnd() * 16, dpt = 18 + rnd() * 16;
      list.push({ x: cx + (rnd() - 0.5) * 6, z: cz + (rnd() - 0.5) * 6, y: base, w, d: dpt, h, tint: rnd(), alive: true, fall: 0 });
    }
  });
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.35 });
  const uNight = { value: 0 };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = uNight;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvec4 wp4 = modelMatrix * instanceMatrix * vec4(transformed, 1.0); vWP = wp4.xyz; vWN = normalize(mat3(modelMatrix * instanceMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform float uNight;\nfloat h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float side = step(abs(vWN.y), 0.5);
        float u = abs(vWN.x) > 0.5 ? vWP.z : vWP.x;
        vec2 cell = vec2(u / 3.4, vWP.y / 3.8);
        vec2 f = fract(cell);
        float win = side * step(0.14, f.x) * step(f.x, 0.86) * step(0.22, f.y) * step(f.y, 0.86);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08, 0.1, 0.13), win * 0.85);
        float lit = step(0.55, h21(floor(cell) + floor(vWP.xz / 40.0)));`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += win * lit * uNight * vec3(1.6, 1.25, 0.8);');
  };
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  list.forEach((t, i) => {
    t.i = i;
    m.makeScale(t.w, t.h, t.d).setPosition(t.x, t.y, t.z); im.setMatrixAt(i, m);
    c.setHSL(0.08 + t.tint * 0.5, 0.08 + t.tint * 0.1, 0.45 + t.tint * 0.3); im.setColorAt(i, c);
  });
  im.castShadow = true; im.receiveShadow = true; group.add(im);
  // spatial hash for collisions
  const grid = new Map(), G = 100;
  const key = (x, z) => `${Math.floor(x / G)},${Math.floor(z / G)}`;
  for (const t of list) {
    for (let x = t.x - t.w / 2; x <= t.x + t.w / 2 + G; x += G) for (let z = t.z - t.d / 2; z <= t.z + t.d / 2 + G; z += G) {
      const k = key(Math.min(x, t.x + t.w / 2), Math.min(z, t.z + t.d / 2)); if (!grid.has(k)) grid.set(k, new Set()); grid.get(k).add(t);
    }
  }
  const falling = [];
  return {
    mesh: im, list, uNight, falling,
    // the tower (if any) that contains point p
    at(p) {
      const s = grid.get(key(p.x, p.z)); if (!s) return null;
      for (const t of s) if (t.alive && Math.abs(p.x - t.x) < t.w / 2 && Math.abs(p.z - t.z) < t.d / 2 && p.y >= t.y - 1 && p.y < t.y + t.h * (1 - t.fall)) return t;
      return null;
    },
    // knocked down: it sinks and tilts into its own dust cloud
    topple(t, dir) { if (!t.alive) return; t.alive = false; t.dir = dir.clone().setY(0).normalize(); t.ft = 0; falling.push(t); },
    update(dt, fx) {
      for (const t of falling) {
        t.ft += dt;
        t.fall = Math.min(1, (t.ft / 5) ** 1.5);
        const tilt = Math.min(0.5, t.ft * 0.12);
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(t.dir.z, 0, -t.dir.x), tilt);
        m.compose(new THREE.Vector3(t.x, t.y - t.h * t.fall, t.z), q, new THREE.Vector3(t.w, t.h, t.d));
        im.setMatrixAt(t.i, m); im.instanceMatrix.needsUpdate = true;
        if (fx && t.fall < 1 && Math.random() < 0.9) {
          const r = Math.max(t.w, t.d);
          fx.dust.emit(new THREE.Vector3(t.x + (Math.random() - 0.5) * r, t.y + Math.random() * 6, t.z + (Math.random() - 0.5) * r), new THREE.Vector3((Math.random() - 0.5) * 8, 3 + Math.random() * 4, (Math.random() - 0.5) * 8), new THREE.Color(0.62, 0.58, 0.53), 14 + Math.random() * 14, 4 + Math.random() * 3, 2.2, 0.55);
        }
      }
      for (let i = falling.length - 1; i >= 0; i--) if (falling[i].fall >= 1) { m.makeScale(0, 0, 0); im.setMatrixAt(falling[i].i, m); im.instanceMatrix.needsUpdate = true; falling.splice(i, 1); }
    },
  };
}
