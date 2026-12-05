// THE WATERFRONT: east of the train loop, a river runs between concrete quays. A steel arch bridge carries
// the main road over it to the docks: gantry cranes, stacks of shipping containers, warehouses, a harbour
// office and a cargo ship moored at the quay. Upstream, a concrete dam holds back a reservoir.
// All of it is blocks, so all of it breaks. Knock the bridge's ends out and the span drops into the river.
// Punch a hole through the dam below the waterline and the reservoir pours out: a surge sweeps down the
// river and over the banks, and the low streets flood, carrying cars and street furniture with it.
import * as THREE from 'three';
import { VS } from './voxels.js?v=1796239521';
import { MAT, block } from './town.js?v=1796239521';
import { RIVER } from './world.js?v=1796239521';
import * as T from './textures.js?v=1796239521';

export const DAM = { x0: 240, x1: 288, z0: -180, h: 24, res: 9 }; // h in cells (12 m); res = full reservoir level
const SHIP = { x0: 270, x1: 280, z0: 30, z1: 100 };
const CRANE_Z = [-50, -105];
const CONT = [MAT.CONT_R, MAT.CONT_B, MAT.CONT_O, MAT.CONT_G, MAT.CONT_B, MAT.STEEL];
const _v = new THREE.Vector3(), _a = new THREE.Vector3();

function rnd(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
const damDepth = (y) => Math.max(6, 20 - Math.floor(y * 0.6)); // cells of thickness at height y (upstream face at z = 0)

// ---------------------------------------------------------------- blocks
export function buildWaterfront(vox) {
  const out = {};
  out.bridge = bridge(vox);
  out.dam = dam(vox);
  for (const z of CRANE_Z) crane(vox, z);
  containers(vox);
  warehouses(vox);
  out.ship = ship(vox);
  return out;
}

function bridge(vox) {
  const b = vox.addBuilding([1, 1, 1]);
  const X0 = vox.cx(236), X1 = vox.cx(292), Zc = vox.cz(0);
  const set = (x, y, z, m) => vox.set(x, y, z, m, b);
  // the deck: a road slab with curbs and a railing
  for (let x = X0; x < X1; x++) for (let dz = -10; dz <= 9; dz++) {
    const edge = dz === -10 || dz === 9;
    set(x, 0, Zc + dz, edge ? MAT.TRIM : MAT.SLAB);
    if (edge) { if (x % 4 === 0) set(x, 1, Zc + dz, MAT.BRIDGE); set(x, 2, Zc + dz, MAT.BRIDGE); }
  }
  // two steel arches springing from the quays, with hangers down to the deck and bracing across the top
  const mid = (RIVER.x0 + RIVER.x1) / 2, half = (RIVER.x1 - RIVER.x0) / 2 + 2, rise = 15;
  const topAt = (x) => { const wx = vox.ox + (x + 0.5) * VS, u = (wx - mid) / half; return Math.abs(u) > 1 ? -1 : Math.round(rise * (1 - u * u) / VS); };
  const ax0 = vox.cx(mid - half), ax1 = vox.cx(mid + half);
  for (const zs of [[Zc - 12, Zc - 11], [Zc + 10, Zc + 11]]) {
    let prev = topAt(ax0);
    for (let x = ax0; x <= ax1; x++) {
      const top = topAt(x); if (top < 0) continue;
      const lo = Math.max(0, Math.min(top, prev) - 2), hi = Math.max(top, prev);
      for (let y = lo; y <= hi; y++) for (const z of zs) set(x, y, z, MAT.BRIDGE);
      prev = top;
      // hangers every 4 m
      if (x % 8 === 0 && top > 6) for (let y = 0; y < top - 2; y++) set(x, y, zs[zs[0] < Zc ? 1 : 0], MAT.BRIDGE);
      // bracing between the two arches where they're high enough to drive under
      if (x % 8 === 4 && top > 20) for (let z = Zc - 12; z <= Zc + 11; z++) { set(x, top - 1, z, MAT.BRIDGE); set(x, top, z, MAT.BRIDGE); }
    }
  }
  // it only stands on its banks: cut it there and the span drops
  const B = vox.buildings[b];
  B.anchor = (x) => { const wx = vox.ox + (x + 0.5) * VS; return wx < RIVER.x0 || wx > RIVER.x1; };
  return b;
}

function dam(vox) {
  const b = vox.addBuilding([0.97, 0.96, 0.93]);
  const X0 = vox.cx(DAM.x0), X1 = vox.cx(DAM.x1), Z0 = vox.cz(DAM.z0), H = DAM.h;
  const xm = Math.floor((X0 + X1) / 2);
  for (let y = 0; y < H; y++) {
    const D = damDepth(y);
    for (let x = X0; x < X1; x++) for (let z = 0; z < D; z++) {
      let m = MAT.CONCRETE;
      if (y === H - 1) m = MAT.TRIM;
      else if (z === D - 1 && (y % 6 === 0 || (x - X0) % 16 === 0)) m = MAT.TRIM; // panel joints on the downstream face
      // three outlet gates in the face
      if (z === D - 1 && y >= 2 && y <= 6 && [xm - 24, xm, xm + 24].some((g) => Math.abs(x - g) <= 3)) m = MAT.TRIM_DARK;
      vox.set(x, y, Z0 + z, m, b);
    }
  }
  // a railing along the crest and a little control house in the middle
  const D = damDepth(H - 1);
  for (let x = X0; x < X1; x++) for (const z of [0, D - 1]) { if (x % 4 === 0) vox.set(x, H, Z0 + z, MAT.TRIM_DARK, b); vox.set(x, H + 1, Z0 + z, MAT.TRIM_DARK, b); }
  for (let y = H; y < H + 7; y++) for (let x = xm - 6; x <= xm + 6; x++) for (let z = 1; z <= 4; z++) {
    const per = x === xm - 6 || x === xm + 6 || z === 1 || z === 4;
    if (y === H + 6) vox.set(x, y, Z0 + z, MAT.ROOF, b);
    else if (per) vox.set(x, y, Z0 + z, y >= H + 2 && y <= H + 4 && x % 3 !== 0 ? MAT.GLASS : MAT.PLASTER, b);
  }
  return b;
}

// a gantry crane on the quay: four legs, a portal frame, a long boom out over the river, a machinery house,
// stays from the A-frame to both ends of the boom, and a container spreader hanging on its cable
function crane(vox, wz) {
  const b = vox.addBuilding([1, 0.74, 0.12]);
  const set = (x, y, z, m = MAT.STEEL) => vox.set(x, y, z, m, b);
  const xa = vox.cx(286), xb = vox.cx(296), za = vox.cz(wz - 6), zb = vox.cz(wz + 6), zc = vox.cz(wz);
  const TOP = 56;
  for (const x of [xa, xb]) for (const z of [za, zb]) for (let y = 0; y < TOP + 4; y++) for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) set(x + i, y, z + k);
  // bogies along the rails and the portal frame
  for (const x of [xa, xb]) for (let z = za; z <= zb + 1; z++) for (let i = 0; i < 2; i++) { set(x + i, 0, z, MAT.TRIM_DARK); set(x + i, 1, z, MAT.TRIM_DARK); for (let y = TOP; y < TOP + 4; y++) set(x + i, y, z); }
  for (const z of [za, zb]) for (let x = xa; x <= xb + 1; x++) for (let k = 0; k < 2; k++) for (let y = TOP; y < TOP + 4; y++) set(x, y, z + k);
  // the boom: a hollow box girder
  const bx0 = vox.cx(250), bx1 = vox.cx(306);
  for (let x = bx0; x <= bx1; x++) for (let y = TOP + 4; y < TOP + 8; y++) for (let z = zc - 2; z <= zc + 1; z++) {
    if (y === TOP + 4 || y === TOP + 7 || z === zc - 2 || z === zc + 1) set(x, y, z);
  }
  // machinery house on top
  for (let x = vox.cx(289); x <= vox.cx(298); x++) for (let y = TOP + 8; y < TOP + 15; y++) for (let z = zc - 6; z <= zc + 5; z++) {
    const per = x === vox.cx(289) || x === vox.cx(298) || z === zc - 6 || z === zc + 5 || y === TOP + 14;
    if (per) set(x, y, z, y === TOP + 11 && x === vox.cx(289) ? MAT.GLASS : MAT.TRIM);
  }
  // A-frame and stays
  const apex = [vox.cx(293), TOP + 30];
  for (let y = TOP + 15; y <= apex[1]; y++) for (const z of [zc - 2, zc + 1]) set(apex[0], y, z);
  const line = (x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); set(x, y, zc - 1, MAT.TRIM_DARK); set(x, y, zc, MAT.TRIM_DARK); } };
  line(apex[0], apex[1], bx0 + 2, TOP + 8); line(apex[0], apex[1], bx1 - 1, TOP + 8);
  // cable and spreader hanging over the water
  const sx = vox.cx(258);
  for (let y = TOP - 14; y < TOP + 4; y++) set(sx, y, zc, MAT.TRIM_DARK);
  for (let x = sx - 2; x <= sx + 2; x++) for (let z = zc - 6; z <= zc + 5; z++) for (let y = TOP - 16; y < TOP - 14; y++) set(x, y, z, MAT.TRIM_DARK);
}

// stacks of shipping containers in the yard: hollow 6 m boxes, each its own colour
function containers(vox) {
  const r = rnd(5150);
  const groups = [[-160, -100], [-80, -20], [20, 80], [100, 160]];
  for (const [g0, g1] of groups) for (let wz = g0; wz + 2.5 <= g1; wz += 3) for (const wx of [308, 318, 328]) {
    if (r() > 0.72) continue;
    const h = 1 + Math.floor(r() * r() * 4.5);
    const b = vox.addBuilding([0.62, 0.64, 0.66]); // only the grey (STEEL) ones take this
    const x0 = vox.cx(wx), z0 = vox.cz(wz);
    for (let k = 0; k < h; k++) {
      const m = CONT[Math.floor(r() * CONT.length)];
      for (let ly = 0; ly < 5; ly++) for (let x = 0; x < 12; x++) for (let z = 0; z < 5; z++) {
        if (!(x === 0 || x === 11 || z === 0 || z === 4 || ly === 0 || ly === 4)) continue;
        vox.set(x0 + x, k * 5 + ly, z0 + z, x === 11 && z === 2 && ly > 0 && ly < 4 ? MAT.TRIM_DARK : m, b);
      }
    }
  }
}

function warehouses(vox) {
  const W = [
    { x: 350, z: -170, w: 28, d: 40, floors: 3, wall: MAT.CONCRETE, trim: MAT.TRIM_DARK, tint: [0.95, 0.97, 1] },
    { x: 350, z: -120, w: 28, d: 36, floors: 2, wall: MAT.BRICK, trim: MAT.TRIM, tint: [1, 0.95, 0.9] },
    { x: 350, z: -70, w: 24, d: 40, floors: 4, wall: MAT.BRICK_TAN, trim: MAT.TRIM_DARK, tint: [1, 1, 1] },
    { x: 352, z: 12, w: 14, d: 14, floors: 11, wall: MAT.CONCRETE, trim: MAT.TRIM_DARK, tint: [0.9, 0.95, 1], fixed: true }, // harbour office
    { x: 350, z: 40, w: 28, d: 40, floors: 2, wall: MAT.CONCRETE, trim: MAT.TRIM, tint: [1, 1, 0.95] },
    { x: 350, z: 92, w: 28, d: 40, floors: 3, wall: MAT.BRICK, trim: MAT.TRIM_DARK, tint: [0.92, 0.9, 0.9] },
    { x: 350, z: 140, w: 28, d: 32, floors: 2, wall: MAT.PLASTER_BLUE, trim: MAT.TRIM, tint: [1, 1, 1] },
  ];
  for (const o of W) block(vox, { t: 'block', front: 'w', ...o });
}

function ship(vox) {
  const b = vox.addBuilding([0.85, 0.85, 0.82]);
  const r = rnd(9090);
  const X0 = vox.cx(SHIP.x0), X1 = vox.cx(SHIP.x1), Z0 = vox.cz(SHIP.z0), Z1 = vox.cz(SHIP.z1);
  const xc = (X0 + X1 - 1) / 2, HW = (X1 - X0) / 2, L = Z1 - Z0, HULL = 9;
  const set = (x, y, z, m) => vox.set(x, y, z, m, b);
  const hw = (z) => { const t = Math.max(0, (z - (Z1 - 26)) / 26); return HW * (1 - t * t * 0.85); };
  for (let z = Z0; z < Z1; z++) {
    const w = hw(z);
    for (let x = X0; x < X1; x++) {
      const dx = Math.abs(x - xc); if (dx > w) continue;
      const side = dx > w - 1 || z === Z0 || z === Z1 - 1;
      for (let y = 0; y <= HULL; y++) {
        if (y === HULL) set(x, y, z, side ? MAT.TRIM : MAT.SLAB);
        else if (side || y === 0) set(x, y, z, y <= 1 ? MAT.CONT_R : y >= HULL - 1 ? MAT.TRIM : MAT.HULL);
      }
    }
  }
  // superstructure at the stern: four decks of cabins, a wide bridge with windows, and the funnel behind
  const s0 = Z0 + 6, s1 = Z0 + 22;
  for (let y = HULL + 1; y <= HULL + 24; y++) for (let z = s0; z <= s1; z++) for (let x = X0 + 1; x < X1 - 1; x++) {
    const ly = (y - HULL - 1) % 6, per = x === X0 + 1 || x === X1 - 2 || z === s0 || z === s1;
    if (ly === 5) set(x, y, z, MAT.TRIM);
    else if (per) set(x, y, z, ly >= 2 && ly <= 3 && (x + z) % 3 !== 0 ? MAT.GLASS : MAT.TRIM);
  }
  for (let y = HULL + 1; y <= HULL + 34; y++) for (let z = Z0 + 1; z <= Z0 + 5; z++) for (let x = Math.round(xc) - 2; x <= Math.round(xc) + 2; x++) {
    if (Math.abs(x - xc) < 1.6 && z > Z0 + 1 && z < Z0 + 5 && y < HULL + 34) continue;
    set(x, y, z, y > HULL + 28 ? MAT.CONT_R : MAT.HULL);
  }
  // containers on deck, three across, stacked two to four high
  for (let z = s1 + 3; z + 12 < Z1 - 14; z += 13) for (const ox of [1, 7, 13]) {
    const h = 2 + Math.floor(r() * 3);
    for (let k = 0; k < h; k++) {
      const m = CONT[Math.floor(r() * 4)];
      for (let ly = 0; ly < 5; ly++) for (let dz = 0; dz < 12; dz++) for (let dx = 0; dx < 5; dx++) {
        if (!(dz === 0 || dz === 11 || dx === 0 || dx === 4 || ly === 0 || ly === 4)) continue;
        set(X0 + ox + dx, HULL + 1 + k * 5 + ly, z + dz, m);
      }
    }
  }
  // foremast
  for (let y = HULL + 1; y <= HULL + 14; y++) set(Math.round(xc), y, Z1 - 8, MAT.TRIM_DARK);
  return b;
}

// ---------------------------------------------------------------- scenery, water and the flood
function waterNormals() {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d'), img = x.createImageData(n, n);
  // tileable ripples: a sum of waves with whole numbers of cycles across the tile
  const W = [[3, 1, 0.5, 0], [-2, 5, 0.3, 1.3], [7, -4, 0.18, 2.1], [11, 9, 0.08, 0.7], [-13, 6, 0.06, 4]];
  const h = (i, j) => { let s = 0; for (const [a, b, k, p] of W) s += k * Math.sin((a * i + b * j) / n * Math.PI * 2 + p); return s; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const nx = -(h(i + 1, j) - h(i - 1, j)) * 18, ny = -(h(i, j + 1) - h(i, j - 1)) * 18, l = Math.hypot(nx, ny, 1), o = (j * n + i) * 4;
    img.data[o] = (nx / l * 0.5 + 0.5) * 255; img.data[o + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export class Waterfront {
  constructor(g, ids) {
    this.g = g; // { scene, vox, fx, sfx, cars, props, fire, banner, score, news }
    this.ids = ids;
    this.res = DAM.res; this.vol = 0; this.y = 0; this.front = 0; this.Q = 0; this.burst = false;
    this.origin = new THREE.Vector2((RIVER.x0 + RIVER.x1) / 2, DAM.z0 + 9);
    this.gap = { h: 99, w: 0, x: 264 }; this.scanT = 0;
    this._build();
  }

  _build() {
    const g = this.g, S = new THREE.Group(); g.scene.add(S); this.group = S;
    const conc = (rep) => { const t = T.concreteTex(60, '#9c998f', false); for (const k of ['map', 'normalMap', 'ormMap']) { t[k].repeat.set(rep[0], rep[1]); } return T.pbr(t, { roughness: 1 }); };
    const box = (x0, x1, y0, y1, z0, z1, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = true; m.receiveShadow = true; S.add(m); return m; };
    const wall = conc([1, 80]), resWall = conc([2, 40]);
    // quays the whole length of the river through the flat ground
    box(RIVER.x0 - 1, RIVER.x0, RIVER.bed - 0.3, 0.25, DAM.z0, 600, wall);
    box(RIVER.x1, RIVER.x1 + 1, RIVER.bed - 0.3, 0.25, DAM.z0, 600, wall);
    // the reservoir basin behind the dam, and the dam's footing
    box(RIVER.x0 - 4, RIVER.x0, RIVER.bed - 0.3, 12, RIVER.z0 - 4, DAM.z0, resWall);
    box(RIVER.x1, RIVER.x1 + 4, RIVER.bed - 0.3, 12, RIVER.z0 - 4, DAM.z0, resWall);
    box(RIVER.x0 - 4, RIVER.x1 + 4, RIVER.bed - 0.3, 12, RIVER.z0 - 5, RIVER.z0, resWall);
    box(DAM.x0, DAM.x1, RIVER.bed - 0.3, 0.02, DAM.z0, DAM.z0 + 10, wall);
    // the ship's hull below the waterline
    box(SHIP.x0 + 0.3, SHIP.x1 - 0.3, RIVER.bed + 0.6, -0.02, SHIP.z0 + 0.2, SHIP.z1 - 6, new THREE.MeshStandardMaterial({ color: 0x5a1a14, roughness: 0.7, metalness: 0.3 }));
    // hard standing: the quay apron and the container yard
    const pave = (x0, x1, z0, z1, y, rep, hex) => { const t = T.concreteTex(61, hex); for (const k of ['map', 'normalMap', 'ormMap']) t[k].repeat.set((x1 - x0) / rep, (z1 - z0) / rep); const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), T.pbr(t, { roughness: 1 })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; S.add(m); this.wet = this.wet || []; this.wet.push(m.material); };
    pave(RIVER.x1 + 1, 296, -180, 180, 0.02, 4, '#a19d93');
    pave(306, 348, -180, 180, 0.015, 6, '#8d8a84');
    // bollards along the quay edge
    const bol = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.32, 0.7, 10), new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.6, metalness: 0.5 }), 36);
    for (let i = 0; i < 36; i++) bol.setMatrixAt(i, new THREE.Matrix4().makeTranslation(RIVER.x1 + 1.6, 0.35, -175 + i * 10));
    bol.castShadow = true; S.add(bol);
    // water: the river (all the way out through the countryside), the reservoir, and the flood
    const nrm = waterNormals(); this.nrm = nrm; nrm.repeat.set(4, 60);
    const wmat = (hex, op = 1) => new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1, normalMap: nrm, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.1, transparent: op < 1, opacity: op });
    const len = 2600 - DAM.z0;
    this.river = new THREE.Mesh(new THREE.PlaneGeometry(RIVER.x1 - RIVER.x0, len), wmat(0x2b4a4a));
    this.river.rotation.x = -Math.PI / 2; this.river.position.set((RIVER.x0 + RIVER.x1) / 2, RIVER.water, DAM.z0 + len / 2); this.river.receiveShadow = true; S.add(this.river);
    const rm = wmat(0x2a4c52); rm.normalMap = nrm.clone(); rm.normalMap.repeat.set(4, 30);
    this.resMesh = new THREE.Mesh(new THREE.PlaneGeometry(RIVER.x1 - RIVER.x0, DAM.z0 - RIVER.z0), rm);
    this.resMesh.rotation.x = -Math.PI / 2; this.resMesh.position.set((RIVER.x0 + RIVER.x1) / 2, this.res, (DAM.z0 + RIVER.z0) / 2); S.add(this.resMesh);
    // the flood sheet: muddy water that only exists inside the advancing front, with foam along its edge
    const fm = wmat(0x3e3a26, 0.92); fm.normalMap = nrm.clone(); fm.normalMap.repeat.set(70, 50); fm.normalScale.set(0.22, 0.22); fm.envMapIntensity = 0.45; fm.clearcoat = 0.6; fm.roughness = 0.18;
    this.fu = { uFront: { value: 0 }, uOrigin: { value: this.origin }, uTime: { value: 0 } };
    fm.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.fu);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFW;').replace('#include <project_vertex>', '#include <project_vertex>\nvFW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vFW; uniform float uFront; uniform vec2 uOrigin; uniform float uTime;
float fh(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float fn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(fh(i), fh(i + vec2(1, 0)), f.x), mix(fh(i + vec2(0, 1)), fh(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('void main() {', `void main() {
  float fd = distance(vFW.xz, uOrigin) + (fn(vFW.xz * 0.06 + uTime * 0.2) - 0.5) * 22.0;
  if (fd > uFront) discard;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
  float foam = smoothstep(14.0, 0.0, uFront - fd) * (0.55 + 0.45 * fn(vFW.xz * 0.5 + uTime));
  foam += smoothstep(0.7, 0.95, fn(vFW.xz * 0.35 - uTime * 0.6)) * 0.12;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.76, 0.7), clamp(foam * 0.85, 0.0, 1.0));`);
    };
    this.flood = new THREE.Mesh(new THREE.PlaneGeometry(720, 520), fm);
    this.flood.rotation.x = -Math.PI / 2; this.flood.position.set(100, 0, 0); this.flood.visible = false; this.flood.renderOrder = 2; S.add(this.flood);
  }

  // where the water stands at (x, z): the flood level if the flood has reached it, else null
  floodAt(x, z) {
    if (this.y < 0.04) return null;
    const d = Math.hypot(x - this.origin.x, z - this.origin.y);
    return d < this.front - 6 ? this.y : null;
  }
  // surface level at (x, z), counting the river and the reservoir
  waterAt(x, z) {
    const inRiver = x > RIVER.x0 && x < RIVER.x1 && z > RIVER.z0;
    if (inRiver && z < DAM.z0) return this.res;
    const f = this.floodAt(x, z);
    if (inRiver) return Math.max(RIVER.water, f ?? -9);
    return f;
  }
  // the way the water's moving at (x, z) (unit vector) and how hard (0..1)
  current(x, z, out) {
    const dx = x - this.origin.x, dz = z - this.origin.y, d = Math.hypot(dx, dz) || 1;
    const surge = Math.min(1, this.Q / 300) * (0.35 + 0.65 * Math.max(0, 1 - (this.front - d) / 120));
    out.set(dx / d, 0, dz / d);
    if (x > RIVER.x0 && x < RIVER.x1) out.set(0, 0, 1);
    return surge;
  }

  // the lowest opening through the dam across the river: height and width below the reservoir level
  _scan() {
    const vox = this.g.vox, X0 = vox.cx(RIVER.x0), X1 = vox.cx(RIVER.x1), Z0 = vox.cz(DAM.z0);
    let low = 99, w = 0, sx = 0;
    for (let x = X0; x < X1; x++) {
      let gy = 99;
      for (let y = 0; y < DAM.h && gy === 99; y++) {
        let open = true; const D = damDepth(y);
        for (let z = 0; z < D; z++) if (vox.occ[vox.idx(x, y, Z0 + z)]) { open = false; break; }
        if (open) gy = y;
      }
      const h = gy * VS;
      if (h < this.res - 0.2) { w += VS; sx += x; }
      if (h < low) low = h;
    }
    this.gap.h = low; this.gap.w = w; if (w > 0) this.gap.x = vox.ox + (sx / (w / VS) + 0.5) * VS;
  }

  update(dt, time) {
    const g = this.g;
    this.nrm.offset.y -= dt * (0.02 + this.Q * 0.0004); this.fu.uTime.value = time;
    this.scanT -= dt;
    if (this.scanT <= 0 && this.res > 0.05) { this.scanT = 0.25; this._scan(); }
    // outflow through the breach
    const head = this.res - this.gap.h;
    this.Q = this.gap.w > 0 && head > 0.1 ? this.gap.w * Math.pow(head, 1.5) * 1.6 : 0;
    if (this.Q > 0) {
      if (!this.burst && this.Q > 25) {
        this.burst = true;
        g.banner?.('THE DAM HAS BURST', 'the river is coming over the banks', 3.2);
        g.news?.('BREAKING: Northfield Dam breached · flood warning for the whole town', 'flood');
        g.score?.(25000, 'DAM BURST');
      }
      const dRes = Math.min(this.res, this.Q * dt / 700);
      this.res -= dRes; this.vol += dRes * 700;
    }
    // the flood: rises with what pours out, slowly drains once the reservoir is spent
    this.vol = Math.max(0, this.vol - dt * (this.Q > 5 ? 50 : 150));
    const targetY = Math.min(1.25, this.vol / 4200);
    this.y += (targetY - this.y) * Math.min(1, dt * 0.6);
    if (this.Q > 5 || this.y > 0.05) this.front = Math.min(760, this.front + dt * (this.Q > 25 ? 19 : 6));
    if (this.y < 0.02 && this.Q < 1) this.front = 0;
    this.fu.uFront.value = this.front;
    this.flood.visible = this.y > 0.03;
    this.flood.position.y = this.y;
    this.river.position.y = Math.max(RIVER.water, this.y - 0.05) + Math.min(0.8, this.Q / 400);
    this.resMesh.position.y = Math.max(RIVER.bed + 0.2, this.res);
    this.resMesh.visible = this.res > RIVER.bed + 0.3;
    // spray and roar at the breach, foam along the front
    g.sfx?.water?.(Math.min(1, this.Q / 300 + this.y * 0.25));
    if (this.Q > 2) {
      const n = Math.min(10, 1 + this.Q / 40);
      for (let i = 0; i < n; i++) {
        const p = _v.set(this.gap.x + (Math.random() - 0.5) * this.gap.w, this.gap.h + 0.5 + Math.random() * Math.max(0.5, head * 0.6), DAM.z0 + damDepth(0) * VS + 1);
        g.fx.dust.emit(p, _a.set((Math.random() - 0.5) * 6, 2 + Math.random() * 5, 8 + Math.random() * 14), new THREE.Color(0.85, 0.88, 0.9), 2 + Math.random() * 3, 1.6 + Math.random(), 1.8, 0.55);
        if (Math.random() < 0.5) g.fx.sparks.emit(p, _a.set((Math.random() - 0.5) * 8, 4 + Math.random() * 6, 10 + Math.random() * 12), new THREE.Color(0.9, 0.95, 1), 0.9, 1, 0.04);
      }
      if (this.Q > 25 && Math.random() < dt * 6) g.shake?.(0.05);
    }
    if (this.Q > 25 && this.front < 700) for (let i = 0; i < 3; i++) {
      const a = Math.random() * Math.PI * 2, x = this.origin.x + Math.cos(a) * this.front, z = this.origin.y + Math.sin(a) * this.front;
      if (x > -190 && x < 390 && Math.abs(z) < 190) g.fx.dust.emit(_v.set(x, this.y + 0.3, z), _a.set(Math.cos(a) * 4, 2.5, Math.sin(a) * 4), new THREE.Color(0.8, 0.8, 0.76), 2.5, 1.2, 1.6, 0.5);
    }
    if (this.y > 0.15) this._sweep(dt);
  }

  // the flood carries things: cars float off and drift, street furniture tumbles, fires go out
  _sweep(dt) {
    const g = this.g;
    for (const c of g.cars.cars) {
      if (c.held) continue;
      const w = this.floodAt(c.p.x, c.p.z); if (w == null || c.p.y > w + 0.6) continue;
      const s = this.current(c.p.x, c.p.z, _a);
      if (s < 0.05 && c.asleep) continue;
      g.cars.wake(c);
      c.v.x += (_a.x * 9 * s - c.v.x) * Math.min(1, dt * 0.9); c.v.z += (_a.z * 9 * s - c.v.z) * Math.min(1, dt * 0.9);
      if (c.p.y < w - 0.1) c.v.y += 14 * dt * Math.min(1, w - c.p.y); // buoyant
      c.w.y += (Math.random() - 0.5) * dt * 0.8;
    }
    for (const p of g.props.props) {
      const w = this.floodAt(p.p.x, p.p.z); if (w == null) continue;
      const s = this.current(p.p.x, p.p.z, _a); if (s < 0.25) continue;
      if (p.asleep && Math.random() > dt * 3) continue;
      g.props._kick(p, _v.copy(_a).multiplyScalar(s * 3 * p.t.mass * dt * 4).setY(0.6 * dt * p.t.mass));
    }
    for (const f of g.fire.fires) { const w = this.floodAt(f.p.x, f.p.z); if (w != null && f.p.y < w + 0.8) { f.life = Math.min(f.life, 0.2); if (f.car) { f.car.burning = false; } } }
  }

  reset() { this.res = DAM.res; this.vol = 0; this.y = 0; this.front = 0; this.Q = 0; this.burst = false; this.gap = { h: 99, w: 0, x: 264 }; }
}
