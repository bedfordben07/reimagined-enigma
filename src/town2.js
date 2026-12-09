// Larkfield: a second town out west on the big map, on ground levelled for it. Terraced houses with pitched
// roofs on the outskirts, shops and offices further in, a church with a spire and a cluster of towers in
// the middle. Everything is made of breakable 2 m blocks (blocks.js): smash a tower's base and its top
// comes down. The rebuild crews put it back together over time (rebuild.js).
import * as THREE from 'three';
import { TOWN2, town2Base } from './world.js?v=1796749123';
import { facadeMaterial } from './blocks.js?v=1796749123';

function streetTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const x = cv.getContext('2d');
  x.fillStyle = '#5e6a48'; x.fillRect(0, 0, 1024, 1024);
  return cv;
}

// cell: how far apart the street grid runs (m); the town's blocks sit between the streets
const CELL = 40, ROAD = 10;
export function buildTown2(blocks, scene, ids, uNight) {
  const base = town2Base(), S = 2;
  const { mat } = facadeMaterial({ roughness: 0.85, metalness: 0.05, cell: [2, 3], glow: [1.7, 1.25, 0.75], dark: [0.07, 0.09, 0.12], lit: uNight, litShare: 0.5 });
  blocks.style('town2', { material: mat, debrisMat: ids.wall, dust: 0xb8aa96, parent: scene });
  blocks.style('town2roof', { material: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, metalness: 0.05 }), debrisMat: ids.roof, dust: 0x7a6a62, parent: scene });
  let seed = 777; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const c = new THREE.Color(), hex = (h, s, l) => c.setHSL(h, s, l).getHex();
  const R = TOWN2.r - 12, n = Math.ceil(R / CELL);
  // the streets, painted onto a ground disc
  const cv = streetTex(), g = cv.getContext('2d'), px = 1024 / (2 * (TOWN2.r + 30)), toPx = (w) => (w + TOWN2.r + 30) * px;
  g.save(); g.beginPath(); g.arc(512, 512, (R + 14) * px, 0, Math.PI * 2); g.clip(); // streets stop at the edge of town
  g.fillStyle = '#3d3f42';
  for (let k = -n; k <= n; k++) { const w = k * CELL - ROAD / 2; g.fillRect(toPx(w), 0, ROAD * px, 1024); g.fillRect(0, toPx(w), 1024, ROAD * px); }
  g.strokeStyle = 'rgba(230,220,180,0.6)'; g.setLineDash([6, 8]); g.lineWidth = 1;
  for (let k = -n; k <= n; k++) { const w = k * CELL; g.beginPath(); g.moveTo(toPx(w), 0); g.lineTo(toPx(w), 1024); g.moveTo(0, toPx(w)); g.lineTo(1024, toPx(w)); g.stroke(); }
  g.restore();
  const plots = [];
  for (let gx = -n; gx < n; gx++) for (let gz = -n; gz < n; gz++) {
    const cx = (gx + 0.5) * CELL, cz = (gz + 0.5) * CELL, d = Math.hypot(cx, cz);
    if (d > R - 10) continue;
    if ((gx === 0 && gz === -1)) { g.fillStyle = '#4f7a3c'; g.fillRect(toPx(cx - 15), toPx(cz - 15), 30 * px, 30 * px); continue; } // the green
    plots.push({ cx, cz, d });
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(TOWN2.r + 30, 64), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(TOWN2.x, base + 0.06, TOWN2.z); ground.receiveShadow = true; scene.add(ground);
  const snap = (v) => Math.round(v / S) * S;
  const add = (x0, z0, nx, nz, ny, fill, style = 'town2', on = null) => blocks.add({ style, tag: 'town2', x: snap(TOWN2.x + x0), y: on ? on.y1 : base, z: snap(TOWN2.z + z0), nx, ny, nz, s: S, anchor: 'ground', on, fill });
  for (const P of plots) {
    const core = P.d < 80, mid = P.d < 160;
    const inner = CELL - ROAD - 4; // buildable width of a plot (m)
    if (core) {
      // a tower, with a darker base course and a trim band every few floors
      const w = Math.floor((inner - 4 - rnd() * 6) / S), dpt = Math.floor((inner - 4 - rnd() * 6) / S), ny = 10 + Math.floor(rnd() * (P.d < 40 ? 22 : 12));
      const wall = hex(0.08 + rnd() * 0.5, 0.08 + rnd() * 0.12, 0.45 + rnd() * 0.25), trim = hex(0.1, 0.05, 0.3);
      const set = rnd() < 0.5 ? Math.floor(ny * 0.7) : 999;
      add(P.cx - w, P.cz - dpt, w, dpt, ny, (i, j, k) => {
        const edge = i === 0 || k === 0 || i === w - 1 || k === dpt - 1, edge2 = i <= 1 || k <= 1 || i >= w - 2 || k >= dpt - 2;
        if (j >= set && edge) return null;
        if (!(j >= set ? edge2 : edge) && j % 3 !== 0 && !(i === w >> 1 && k === dpt >> 1)) return null; // hollow: floors and a lift core inside
        return j === 0 || j % 5 === 4 ? trim : wall;
      });
    } else if (mid) {
      // a row of shops and flats: two or three buildings per plot, flat roofs
      const parts = 2 + Math.floor(rnd() * 2), pw = Math.floor(inner / parts / S);
      for (let q = 0; q < parts; q++) {
        const ny = 3 + Math.floor(rnd() * 4), dpt = Math.floor((inner - rnd() * 8) / S);
        const wall = hex(rnd(), 0.15 + rnd() * 0.25, 0.4 + rnd() * 0.3), shop = hex(rnd(), 0.4, 0.3);
        add(P.cx - inner / 2 + q * pw * S, P.cz - inner / 2, pw, dpt, ny, (i, j, k) => {
          const edge = i === 0 || k === 0 || i === pw - 1 || k === dpt - 1;
          if (!edge && j % 3 !== 0 && j !== ny - 1) return null;
          return j === 0 ? shop : j === ny - 1 && (i + k) % 3 === 0 && edge ? null : wall;
        });
      }
    } else {
      // houses: a pitched roof of stepped blocks
      const parts = 2;
      for (let q = 0; q < parts; q++) for (let r2 = 0; r2 < 2; r2++) {
        if (rnd() < 0.15) continue;
        const nx = 4 + Math.floor(rnd() * 2), nz = 4 + Math.floor(rnd() * 2), walls = 2 + Math.floor(rnd() * 2), roofH = Math.ceil(nz / 2);
        const wall = hex(0.05 + rnd() * 0.1, 0.25 + rnd() * 0.3, 0.45 + rnd() * 0.3), roof = hex(0.02 + rnd() * 0.05, 0.45, 0.28 + rnd() * 0.1);
        const x0 = P.cx - inner / 2 + q * (inner / 2) + 1, z0 = P.cz - inner / 2 + r2 * (inner / 2) + 1;
        const W = add(x0, z0, nx, nz, walls, () => wall);
        add(x0, z0, nx, nz, roofH, (i, j, k) => (k >= j && k < nz - j ? roof : null), 'town2roof', W);
      }
    }
  }
  // the church on the green: a nave and a tall spire
  const cx = 0, cz = -CELL - 2, stone = hex(0.1, 0.08, 0.62);
  const nave = add(cx - 6, cz - 2, 6, 10, 6, () => stone);
  add(cx - 6, cz - 2, 6, 10, 3, (i, j) => (i >= j && i < 6 - j ? hex(0.6, 0.1, 0.3) : null), 'town2roof', nave);
  add(cx - 4, cz + 16, 2, 2, 22, (i, j) => (j < 16 ? stone : hex(0.6, 0.1, 0.32)));
  return { base };
}
