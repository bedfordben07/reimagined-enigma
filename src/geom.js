// Shared shape builders for the characters: smooth lathes, beveled extrusions, cables.
import * as THREE from 'three';

export const V2 = (x, y) => new THREE.Vector2(x, y);

// Lathe around Y from [radius, y] pairs. `smooth` runs a spline through the profile first for
// organic, sculpted curves. Faces outward regardless of profile direction.
export function lathe(profile, seg = 48, phiStart = 0, phiLen = Math.PI * 2, smooth = 0) {
  if (profile[0][1] > profile[profile.length - 1][1]) profile = [...profile].reverse();
  let pts = profile.map(([r, y]) => V2(Math.max(0, r), y));
  if (smooth) pts = new THREE.SplineCurve(pts).getPoints(profile.length * smooth).map((p) => V2(Math.max(0, p.x), p.y));
  const g = new THREE.LatheGeometry(pts, seg, phiStart, phiLen);
  g.computeVertexNormals();
  return g;
}

// Rounded cross-sections stacked along an axis: [y, half width, half depth, z, squareness], top to bottom.
// foot: true lays the stack along z instead, for shoes and boots.
export function loft(rings, seg = 40, foot = false) {
  const pos = [], idx = [], uv = [], pw = (x, k) => Math.sign(x) * Math.pow(Math.abs(x), k);
  const curves = [0, 1, 2, 3, 4].map((k) => new THREE.SplineCurve(rings.map((r, i) => V2(i, r[k] ?? (k === 4 ? 2 : 0))))), rows = (rings.length - 1) * 4;
  for (let i = 0; i <= rows; i++) {
    const [y, rx, rz, cz, n] = curves.map((c) => c.getPoint(i / rows).y), e = 2 / Math.max(1.6, n);
    for (let j = 0; j <= seg; j++) { const a = Math.PI * 2 * j / seg, x = Math.max(0, rx) * pw(Math.sin(a), e), z = cz + Math.max(0, rz) * pw(Math.cos(a), e); if (foot) pos.push(x, z, y); else pos.push(x, y, z); uv.push(j / seg, y); }
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + 1, c = a + seg + 1, d = c + 1; if (foot) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  const N = g.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3(); // close the seam up the back
  for (let i = 0; i <= rows; i++) { const a = i * (seg + 1), b = a + seg; v.fromBufferAttribute(N, a).add(w.fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
  return g;
}

// A plate of armour that follows the surface loft() makes from the same rings. corners: [heading, y] for the top
// left, top right, bottom right and bottom left (heading 0 = front, positive = +x). It stands t proud with a
// rounded rim. bow pushes the top and bottom edges out in the middle.
export function plate(rings, corners, t = 0.012, bow = [0, 0], nu = 18, nv = 12) {
  const curves = [0, 1, 2, 3, 4].map((k) => new THREE.SplineCurve(rings.map((r, i) => V2(i, r[k] ?? (k === 4 ? 2 : 0))))), N = 120;
  const rows = Array.from({ length: N + 1 }, (_, i) => curves.map((c) => c.getPoint(i / N).y));
  const at = (y) => { let i = 0; while (i < N - 1 && rows[i + 1][0] > y) i++; const p = rows[i], q = rows[i + 1], k = Math.max(0, Math.min(1, (p[0] - y) / (p[0] - q[0] || 1))); return p.map((v, n) => v + (q[n] - v) * k); };
  const pw = (x, k) => Math.sign(x) * Math.pow(Math.abs(x), k), pos = [], uv = [], idx = [], [A, B, C, D] = corners;
  // the outside, its rim, and a hidden edge tucked under the surface
  for (let j = 0; j <= nv + 4; j++) for (let i = 0; i <= nu + 4; i++) {
    const clampI = Math.max(0, Math.min(nu, i - 2)), clampJ = Math.max(0, Math.min(nv, j - 2)), u = clampI / nu, v = clampJ / nv, m = 4 * u * (1 - u);
    const depth = Math.max(i < 2 ? 2 - i : i > nu + 2 ? i - nu - 2 : 0, j < 2 ? 2 - j : j > nv + 2 ? j - nv - 2 : 0); // 0 on the plate, 1 on the rim, 2 tucked under
    const h = (A[0] + (B[0] - A[0]) * u) * (1 - v) + (D[0] + (C[0] - D[0]) * u) * v, y = (A[1] + (B[1] - A[1]) * u + bow[0] * m) * (1 - v) + (D[1] + (C[1] - D[1]) * u - bow[1] * m) * v;
    const [, rx, rz, cz, n] = at(y), e = 2 / Math.max(1.6, n), x = rx * pw(Math.sin(h), e), z = rz * pw(Math.cos(h), e), nx = x / (rx * rx || 1), nz = z / (rz * rz || 1), l = Math.hypot(nx, nz) || 1, off = depth === 0 ? t : depth === 1 ? t * 0.55 : -0.012;
    const grow = depth === 0 ? 0 : 0.35 * t, gx = (i < 2 ? -1 : i > nu + 2 ? 1 : 0) * Math.sign(B[0] - A[0]) * grow, gy = (j < 2 ? 1 : j > nv + 2 ? -1 : 0) * grow;
    pos.push(x + nx / l * off + nz / l * gx, y + gy, cz + z + nz / l * off - nx / l * gx); uv.push(h / 6.2832, y);
  }
  const w = nu + 5, flip = B[0] < A[0];
  for (let j = 0; j < nv + 4; j++) for (let i = 0; i < nu + 4; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// Extrude a 2D outline with a soft bevel, centred on its depth.
export function extrude(shape, depth, bevel = 0.02, segs = 4) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: segs, curveSegments: 24 });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

export function roundRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// Mirror-symmetric outline from right-half points (bottom to top), x >= 0.
export function symShape(pts) {
  const s = new THREE.Shape();
  s.moveTo(-pts[0][0], pts[0][1]);
  for (const [x, y] of pts) s.lineTo(x, y);
  for (let i = pts.length - 1; i >= 0; i--) s.lineTo(-pts[i][0], pts[i][1]);
  return s;
}
export function smoothSym(pts, div = 6) {
  const curve = new THREE.SplineCurve(pts.map(([x, y]) => V2(x, y)));
  return symShape(curve.getPoints(pts.length * div).map((p) => [p.x, p.y]));
}
// Closed smooth outline through points (any shape, not mirrored).
export function smoothShape(pts, div = 8) {
  const curve = new THREE.SplineCurve([...pts, pts[0]].map(([x, y]) => V2(x, y)));
  return new THREE.Shape(curve.getPoints(pts.length * div));
}

// A cable/hose along points.
export function cable(points, r = 0.012, seg = 24) {
  const c = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return new THREE.TubeGeometry(c, seg, r, 8, false);
}

// Mesh factory bound to a parent with shadows on.
export function mesher() {
  return (geo, mat, parent, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  };
}
export const toX = (g) => g.rotateZ(Math.PI / 2);
export const toZ = (g) => g.rotateX(Math.PI / 2);
