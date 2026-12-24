// The helicopters: RTN's news helicopter and the army's gunship. Each is a lofted airframe whose paint, panel lines
// and window openings come from one side-view drawing, projected through the body. Where the drawing is cut away
// you see through glass into a cockpit with seats, instruments and a crew.
// Shapes and materials are built once and shared; every helicopter only adds a few meshes.
// Nose along +z, skids or wheels 1.65 below the origin.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loft, extrude, cable } from './geom.js?v=1798107675';

const Z0 = -8, Z1 = 4, Y0 = -2, Y1 = 3, PX = 128;       // what the side drawing covers, metres; pixels per metre
const ROTOR = 5.5, TAIL = 0.95;
const SIDES = [-1, 1];

// ---------------------------------------------------------------- shape helpers
// rings along z: [z, half width, half height, centre y, squareness]
function body(rings, seg = 44) {
  const g = loft(rings, seg, true), p = g.attributes.position, n = g.attributes.normal, mid = Math.floor(p.count / 2);
  let s = 0; for (let i = mid - seg; i < mid; i++) s += p.getX(i) * n.getX(i);
  if (s < 0) { const I = g.index; for (let i = 0; i < I.count; i += 3) { const a = I.getX(i); I.setX(i, I.getX(i + 1)); I.setX(i + 1, a); } for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
  return g;
}
const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); return g.translate(x, y, z); };
const box = (w, h, d, ...o) => at(new THREE.BoxGeometry(w, h, d), ...o);
const ball = (r, ...o) => at(new THREE.SphereGeometry(r, 18, 12), ...o);
const rod = (r0, r1, len, ...o) => at(new THREE.CylinderGeometry(r1, r0, len, 16).rotateX(Math.PI / 2), ...o); // along z, r1 in front
const bar = (a, b, r) => cable([a, a.map((v, i) => (v + b[i]) / 2), b], r, 4);
// a flat panel drawn as [z, y] points, standing in the plane of the fuselage
const fin = (pts, t, x = 0) => { const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y))); return extrude(s, t * 0.4, t * 0.3, 3).rotateY(Math.PI / 2).translate(x, 0, 0); };
// a flat panel drawn as [x, z] points, lying level
const slab = (pts, t, y) => { const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z))); return extrude(s, t * 0.4, t * 0.3, 3).rotateX(Math.PI / 2).translate(0, y, 0); };
// many shapes into one, each in its own colour: [geometry, hex]
function pack(list, colours = true) {
  return mergeGeometries(list.map(([src, hex]) => {
    const g = src.index ? src.toNonIndexed() : src, out = new THREE.BufferGeometry();
    out.setAttribute('position', g.attributes.position); out.setAttribute('normal', g.attributes.normal);
    if (colours) { const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } out.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    return out;
  }));
}

// ---------------------------------------------------------------- paint
// Draws both sides of the aircraft into one texture. draw(c, X, Y, s) works in pixels: X(z) and Y(y) turn metres
// into them, s is the side (1: the nose is on the left). Whatever it cuts out becomes glass.
function livery(draw) {
  const w = (Z1 - Z0) * PX, h = (Y1 - Y0) * PX, cv = document.createElement('canvas'); cv.width = w; cv.height = h * 2;
  const c = cv.getContext('2d');
  for (const s of [1, -1]) {
    c.save(); c.translate(0, s > 0 ? 0 : h); c.beginPath(); c.rect(0, 0, w, h); c.clip();
    draw(c, (z) => (s > 0 ? Z1 - z : z - Z0) * PX, (y) => (Y1 - y) * PX, s);
    c.restore();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const trace = (c, X, Y, pts, r = 0) => { // a closed outline with rounded corners
  const P = pts.map(([z, y]) => [X(z), Y(y)]), n = P.length; c.beginPath();
  for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (!i) c.moveTo(...m); const d = P[(i + 2) % n]; c.arcTo(b[0], b[1], (b[0] + d[0]) / 2, (b[1] + d[1]) / 2, r * PX); }
  c.closePath();
};
function windows(c, X, Y, list, seal) {
  for (const [pts, r] of list) {
    trace(c, X, Y, pts, r); c.strokeStyle = seal; c.lineWidth = 0.1 * PX; c.stroke();
    c.globalCompositeOperation = 'destination-out'; c.fill(); c.globalCompositeOperation = 'source-over';
  }
}
function panels(c, X, Y, lines, ink) {
  c.strokeStyle = ink; c.lineWidth = 1.6;
  for (const pts of lines) { c.beginPath(); pts.forEach(([z, y], i) => (i ? c.lineTo(X(z), Y(y)) : c.moveTo(X(z), Y(y)))); c.stroke(); }
  c.fillStyle = ink;
  for (const pts of lines) for (let i = 1; i < pts.length; i++) { // rivets beside each seam
    const [a, b] = [pts[i - 1], pts[i]], n = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.09);
    for (let k = 0; k < n; k++) c.fillRect(X(a[0] + (b[0] - a[0]) * k / n) + 5, Y(a[1] + (b[1] - a[1]) * k / n) + 5, 1.8, 1.8);
  }
}
// The drawing thrown sideways through the body. glass: keep only what was cut out of it, otherwise only what wasn't.
function projected(mat, tex, glass, pillar) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tPaint: { value: tex }, uPillar: { value: pillar } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; uniform sampler2D tPaint; uniform vec3 uPillar;')
      .replace('#include <map_fragment>', `
        float sd = step(0.0, vObj.x), L = ${(Z1 - Z0).toFixed(1)}, H = ${((Y1 - Y0) * 2).toFixed(1)};
        vec2 pUv = vec2(sd > 0.5 ? ${Z1.toFixed(1)} - vObj.z : vObj.z - ${Z0.toFixed(1)}, vObj.y - ${Y0.toFixed(1)} + sd * H * 0.5) / vec2(L, H);
        vec4 paint = textureGrad(tPaint, pUv, dFdx(vObj.zy) / vec2(L, H), dFdy(vObj.zy) / vec2(L, H)); // smooth across the centre line
        bool open = paint.a < 0.5 && !(abs(vObj.x) < uPillar.x && vObj.z > uPillar.y && vObj.z < uPillar.z);
        ${glass ? 'if (!open) discard;' : 'if (open) discard; diffuseColor.rgb *= paint.a < 0.98 ? vec3(0.02) : paint.rgb; if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.03);'}`);
  };
  mat.customProgramCacheKey = () => 'chopper' + glass;
  return mat;
}

// ---------------------------------------------------------------- shared parts
// Blades lie along the axes of a wheel of `n`, slightly twisted and drooping, with a painted tip
function blades(n, r, chord, dark, tip) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.BoxGeometry(r - 0.45, 0.045, chord, 14, 1, 3), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k) + (r - 0.45) / 2, u = x / (r - 0.45), z = p.getZ(k), thin = 1 - Math.pow(Math.abs(z) / chord * 2, 2) * 0.8;
      const a = 0.16 - 0.12 * u, y = p.getY(k) * thin; p.setXYZ(k, x + 0.45, y * Math.cos(a) + z * Math.sin(a) - 0.16 * u * u, z * Math.cos(a) * (u > 0.96 ? 0.75 : 1));
    }
    g.computeVertexNormals();
    const cuff = box(0.5, 0.09, chord * 0.55, 0.36, 0, 0), end = box(0.32, 0.05, chord * 0.99, r - 0.55, -0.135, 0);
    for (const [q, c] of [[g, dark], [cuff, 0x54585e], [end, tip]]) list.push([q.rotateY(i / n * Math.PI * 2), c]);
  }
  return list;
}
// The blur a turning rotor leaves: a smear behind each blade over a faint full disc
function blur(n, r, spin) {
  const g = new THREE.RingGeometry(0.4, r, 72, 1).rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({
    uniforms: { uN: { value: n }, uR: { value: r }, uS: { value: spin } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uN; uniform float uR; uniform float uS; varying vec2 vP;
      void main() {
        float r = length(vP) / uR, a = atan(-vP.y, vP.x) / 6.2831853 * uN * uS, f = 1.0 - fract(-a);
        float k = 0.06 + 0.3 * pow(1.0 - f, 2.0), tip = smoothstep(0.93, 0.945, r) * smoothstep(1.0, 0.985, r);
        gl_FragColor = vec4(mix(vec3(0.035), vec3(0.5, 0.42, 0.2), tip), k * smoothstep(0.05, 0.3, r) * smoothstep(1.0, 0.98, r));
      }`,
  });
  return [g, m];
}
function crew(x, y, z, suit, helmet) {
  const v = 0x0b0d10;
  return [
    [at(new THREE.CapsuleGeometry(0.17, 0.3, 4, 12), x, y + 0.1, z, 0.08), suit], [ball(0.145, x, y + 0.58, z + 0.02), helmet],
    [at(new THREE.SphereGeometry(0.13, 14, 8, 0, Math.PI, 0.9, 1.0), x, y + 0.57, z + 0.045), v],
    ...SIDES.flatMap((s) => [[bar([x + s * 0.2, y + 0.24, z], [x + s * 0.23, y - 0.06, z + 0.2], 0.055), suit], [bar([x + s * 0.23, y - 0.06, z + 0.2], [x + s * 0.07, y - 0.02, z + 0.42], 0.045), suit], [bar([x + s * 0.1, y - 0.2, z + 0.05], [x + s * 0.12, y - 0.15, z + 0.5], 0.075), suit]]),
    [box(0.46, 0.1, 0.48, x, y - 0.27, z + 0.08), 0x2c2f35], [box(0.46, 0.75, 0.1, x, y + 0.1, z - 0.22, -0.12), 0x2c2f35], [box(0.24, 0.2, 0.09, x, y + 0.58, z - 0.25, -0.12), 0x2c2f35],
  ];
}
const DARK = 0x17191c, STEEL = 0x6d737b, RUBBER = 0x0c0c0d;

// ---------------------------------------------------------------- the news helicopter
function newsParts() {
  const hull = [
    body([[3.02, 0.03, 0.03, -0.5], [2.86, 0.42, 0.34, -0.46], [2.45, 0.78, 0.7, -0.33, 2.1], [1.85, 1.02, 1.02, -0.12, 2.2], [1.05, 1.15, 1.2, 0.0, 2.5], [0, 1.18, 1.24, 0.02, 2.7], [-1.0, 1.1, 1.12, 0.1, 2.6], [-2.0, 0.74, 0.74, 0.36, 2.3], [-2.9, 0.4, 0.44, 0.58, 2.1], [-4.4, 0.29, 0.32, 0.68], [-6.2, 0.22, 0.25, 0.77], [-7.4, 0.17, 0.2, 0.83], [-7.62, 0.02, 0.02, 0.85]]),
    body([[1.0, 0.02, 0.02, 1.12], [0.75, 0.4, 0.14, 1.18, 2.4], [0.1, 0.56, 0.36, 1.22, 2.8], [-1.0, 0.55, 0.42, 1.2, 2.8], [-1.9, 0.4, 0.36, 1.08, 2.5], [-2.7, 0.12, 0.1, 0.96]], 32),    // engine cowling
    fin([[-6.35, 0.95], [-7.05, 2.1], [-7.62, 2.12], [-7.5, 0.85], [-7.72, -0.22], [-7.4, -0.26], [-6.85, 0.65]], 0.1),
  ];
  for (const s of SIDES) { hull.push(slab([[0.1 * s, -5.05], [1.25 * s, -5.3], [1.25 * s, -5.8], [0.1 * s, -5.85]], 0.08, 0.76), fin([[-4.95, 0.5], [-5.25, 1.22], [-5.95, 1.3], [-6.02, 0.5], [-5.8, 0.36], [-5.2, 0.36]], 0.06, 1.27 * s)); }
  const kit = [
    [rod(0.12, 0.09, 1.0, 0, 1.75, 0, Math.PI / 2), STEEL], [at(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 20), 0, 1.66, 0), STEEL], [at(new THREE.CylinderGeometry(0.17, 0.2, 0.05, 20), 0, 1.76, 0), DARK],
    [box(1.8, 0.05, 3.6, 0, -0.93, 0.55), 0x24262a], [box(1.8, 1.7, 0.05, 0, 0, -1.05), 0x1c1e22],
    [box(1.35, 0.42, 0.3, 0, -0.48, 1.98, -0.35), 0x15171a], [box(0.26, 0.4, 1.0, 0, -0.75, 1.45), 0x1b1d21],
    ...[-0.42, -0.14, 0.14, 0.42].map((x) => [box(0.2, 0.13, 0.02, x, -0.36, 1.81, -0.35), 0x3f8fb8]),
    ...crew(-0.46, -0.32, 0.95, 0x27344a, 0xe9eaec), ...crew(0.46, -0.32, 0.95, 0x27344a, 0xe9eaec), ...crew(0.42, -0.32, -0.5, 0x7a2a24, 0x22252a),
    [rod(0.13, 0.16, 0.75, 0.3, 1.2, -2.35, 0.3, -0.3), 0x3a3230], [rod(0.13, 0.16, 0.75, -0.3, 1.2, -2.35, 0.3, 0.3), 0x3a3230],   // exhausts
    [rod(0.09, 0.09, 0.3, 0.16, 0.95, -7.28, 0, Math.PI / 2), STEEL], [bar([0, -0.2, -7.55], [0, -0.42, -7.95], 0.025), DARK],
    [bar([0, 1.05, 1.0], [0, 1.45, 0.75], 0.02), DARK], [bar([0.3, -1.15, -0.9], [0.3, -1.5, -1.1], 0.015), DARK], [box(0.05, 0.22, 0.3, 0, 0.95, -3.6), 0xf1f1ee], [ball(0.1, 0, 1.22, -1.4), DARK],
  ];
  for (const s of SIDES) {
    kit.push([cable([[s * 1.12, -1.36, 2.5], [s * 1.12, -1.6, 2.2], [s * 1.12, -1.64, 1.7], [s * 1.12, -1.64, 0], [s * 1.12, -1.64, -2.0]], 0.055, 32), DARK]);
    for (const z of [1.15, -0.95]) kit.push([cable([[0, -1.12, z], [s * 0.6, -1.2, z], [s * 0.98, -1.36, z], [s * 1.12, -1.62, z]], 0.05, 16), DARK]);
    kit.push([box(0.24, 0.03, 0.9, s * 1.16, -1.33, 0.85), DARK], [box(0.04, 0.05, 0.22, s * 1.17, 0.02, 0.02), STEEL], [box(0.04, 0.05, 0.22, s * 1.12, 0.02, -0.85), STEEL]);
    for (let i = 0; i < 5; i++) kit.push([box(0.03, 0.035, 0.62, s * 0.56, 1.08 + i * 0.07, -0.55, 0, 0, s * 0.5), DARK]);        // intake louvres
  }
  const paint = livery((c, X, Y, s) => {
    const W = (Z1 - Z0) * PX, sweep = (pts, col) => { c.beginPath(); c.moveTo(X(pts[0][0]), Y(pts[0][1])); for (let i = 1; i < pts.length; i += 3) c.bezierCurveTo(X(pts[i][0]), Y(pts[i][1]), X(pts[i + 1][0]), Y(pts[i + 1][1]), X(pts[i + 2][0]), Y(pts[i + 2][1])); c.closePath(); c.fillStyle = col; c.fill(); };
    c.fillStyle = '#eef0f1'; c.fillRect(0, 0, W, W);
    // navy belly that climbs into the tail, with a red ribbon along its top edge
    sweep([[4, -0.28], [2, -0.85], [0.6, -0.86], [-1, -0.32], [-2.4, 0.2], [-4, 0.68], [-6.2, 1.05], [-7, 1.3], [-7.4, 2.0], [-8, 3], [-8, 3], [-8, 3], [-8, -2], [-8, -2], [-8, -2], [4, -2], [4, -2], [4, -2], [4, -0.3]], '#d2342a');
    sweep([[4, -0.42], [2, -0.98], [0.6, -1.0], [-1, -0.48], [-2.4, 0.06], [-4, 0.52], [-6.2, 0.86], [-7.1, 1.1], [-7.6, 1.8], [-8, 2.6], [-8, 2.6], [-8, 2.6], [-8, -2], [-8, -2], [-8, -2], [4, -2], [4, -2], [4, -2], [4, -0.42]], '#142a52');
    c.fillStyle = '#eef0f1'; c.font = `800 ${0.62 * PX}px "Helvetica Neue", Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.save(); c.translate(X(-1.52), Y(0.62)); c.fillStyle = '#142a52'; c.font = `900 ${0.46 * PX}px "Helvetica Neue", Arial, sans-serif`; c.fillText('RTN', 0, 0); c.fillStyle = '#d2342a'; c.fillRect(-0.44 * PX, 0.2 * PX, 0.88 * PX, 0.05 * PX); c.restore();
    c.save(); c.translate(X(-3.55), Y(0.76)); c.rotate(s * 0.06); c.fillStyle = '#142a52'; c.font = `700 ${0.2 * PX}px "Helvetica Neue", Arial, sans-serif`; c.fillText('N E W S', 0, 0); c.restore();
    c.fillStyle = '#ffffff'; c.font = `900 ${0.5 * PX}px "Helvetica Neue", Arial, sans-serif`; c.fillText('7', X(-7.25), Y(1.62));
    panels(c, X, Y, [[[1.4, -1.0], [1.4, 0.95]], [[0.18, -1.05], [0.18, 1.05]], [[-1.0, -0.95], [-1.0, 1.0]], [[1.4, -1.0], [-1.0, -0.98]], [[-2.0, -0.2], [-2.0, 1.0]], [[-2.9, 0.2], [-2.9, 1.0]], [[-4.6, 0.3], [-4.6, 1.0]], [[-6.2, 0.4], [-6.2, 1.1]], [[1.0, 1.08], [-2.4, 1.0]]], 'rgba(40,48,60,.55)');
    windows(c, X, Y, [
      [[[3.1, -0.2], [2.2, 0.98], [1.52, 0.98], [1.5, -0.5], [2.5, -0.62]], 0.12],       // windscreen
      [[[1.3, -0.42], [1.3, 0.8], [0.32, 0.86], [0.28, -0.3]], 0.14], [[[0.06, -0.26], [0.06, 0.86], [-0.8, 0.8], [-0.84, -0.12]], 0.16],
      [[[2.62, -0.78], [1.75, -0.68], [1.6, -1.05], [2.3, -1.08]], 0.1],                 // chin window
    ], '#15171b');
  });
  return { hull, kit, paint, pillar: new THREE.Vector3(0.045, 1.4, 4), clear: 0xffffff, dark: 0x1b1d20, tip: 0xe8b62c, n: 3, chord: 0.34, top: 2.12, tail: [0.36, 0.95, -7.28] };
}

// ---------------------------------------------------------------- the gunship
function gunshipParts() {
  const hull = [
    body([[3.05, 0.05, 0.05, -0.55], [2.95, 0.3, 0.3, -0.55, 2.4], [2.4, 0.5, 0.5, -0.5, 2.7], [1.4, 0.64, 0.72, -0.38, 3], [0.2, 0.74, 0.9, -0.2, 3.2], [-1.0, 0.74, 0.92, -0.05, 3.2], [-2.1, 0.52, 0.64, 0.25, 2.8], [-3.1, 0.34, 0.42, 0.5, 2.5], [-5.0, 0.26, 0.32, 0.66, 2.4], [-7.2, 0.2, 0.26, 0.8, 2.4], [-7.4, 0.02, 0.02, 0.82]]),
    body([[2.6, 0.03, 0.03, -0.12], [2.2, 0.3, 0.28, -0.08, 2.6], [1.75, 0.42, 0.52, 0.0, 3], [1.15, 0.45, 0.58, 0.05, 3], [0.98, 0.44, 0.5, 0.02, 3]], 32),    // gunner's canopy, then the pilot's, a step higher
    body([[1.35, 0.05, 0.05, 0.5], [1.0, 0.4, 0.36, 0.5, 2.8], [0.55, 0.49, 0.62, 0.45, 3], [-0.15, 0.5, 0.66, 0.42, 3], [-0.55, 0.46, 0.6, 0.4, 3]], 32),
    body([[-0.2, 0.04, 0.04, 1.0], [-0.4, 0.4, 0.4, 0.95, 2.8], [-1.0, 0.52, 0.55, 0.95, 3], [-1.9, 0.46, 0.45, 0.9, 2.8], [-3.2, 0.16, 0.2, 0.78, 2.4]], 32),   // gearbox fairing
    fin([[-6.0, 0.95], [-7.0, 2.25], [-7.65, 2.3], [-7.45, 0.8], [-7.55, 0.2], [-7.0, 0.35]], 0.13), slab([[-1.35, -6.95], [1.35, -6.95], [1.35, -7.45], [-1.35, -7.45]], 0.09, 0.5),
    slab([[-2.6, 0.45], [-0.6, 0.85], [0.6, 0.85], [2.6, 0.45], [2.6, -0.4], [0.6, -0.75], [-0.6, -0.75], [-2.6, -0.4]], 0.16, -0.24),                             // stub wings
  ];
  const kit = [
    [rod(0.14, 0.11, 0.8, 0, 1.75, -0.7, Math.PI / 2), STEEL], [at(new THREE.CylinderGeometry(0.27, 0.27, 0.07, 20), 0, 1.72, -0.7), STEEL], [at(new THREE.CylinderGeometry(0.2, 0.26, 0.16, 20), 0, 2.02, -0.7), DARK],
    ...crew(0, -0.42, 1.5, 0x3a4030, 0x2b3026), ...crew(0, 0.0, 0.3, 0x3a4030, 0x2b3026), [box(0.7, 0.25, 0.25, 0, -0.2, 2.08, -0.3), 0x121416], [box(0.75, 0.3, 0.25, 0, 0.12, 0.88, -0.3), 0x121416], [box(0.3, 0.1, 0.02, 0, -0.1, 1.95, -0.3), 0x3f9a58], [box(0.3, 0.1, 0.02, 0, 0.24, 0.75, -0.3), 0x3f9a58],
    [ball(0.2, 0, -0.42, 3.02), DARK], [rod(0.11, 0.11, 0.1, 0.08, -0.4, 3.2), 0x2a4a66], [rod(0.06, 0.06, 0.1, -0.1, -0.42, 3.19), 0x5a2a22],   // sensor turret
    [bar([0, 0.98, -7.2], [0.34, 0.98, -7.2], 0.07), STEEL], [bar([0, 0.5, -6.55], [0, -0.3, -6.8], 0.06), STEEL], [at(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 18).rotateZ(Math.PI / 2), 0, -0.38, -6.85), RUBBER], [bar([0, 1.0, -2.6], [0, 1.45, -2.9], 0.02), DARK],
  ];
  for (const s of SIDES) {
    hull.push(body([[0.05, 0.2, 0.24, 0.62, 2.8], [-0.1, 0.28, 0.33, 0.62, 2.8], [-1.0, 0.31, 0.36, 0.62, 2.8], [-1.9, 0.24, 0.28, 0.65, 2.6], [-2.1, 0.19, 0.22, 0.66, 2.4]], 28).translate(s * 0.82, 0, 0));
    kit.push([rod(0.2, 0.2, 0.08, s * 0.82, 0.62, 0.03), 0x08090a], [rod(0.07, 0.02, 0.22, s * 0.82, 0.62, 0.12), STEEL], [at(rod(0.17, 0.19, 0.7), s * 0.95, 0.72, -2.25, 0, -s * 0.45), 0x2c2723]);
    // wheels on trailing legs
    kit.push([bar([s * 0.6, -0.85, 1.2], [s * 0.98, -1.35, 0.85], 0.07), STEEL], [bar([s * 0.68, -0.6, 0.6], [s * 0.96, -1.3, 0.85], 0.045), STEEL], [at(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 22).rotateZ(Math.PI / 2), s * 1.06, -1.35, 0.85), RUBBER], [at(new THREE.CylinderGeometry(0.15, 0.15, 0.22, 16).rotateZ(Math.PI / 2), s * 1.06, -1.35, 0.85), STEEL]);
    // a rocket pod outboard, four missiles inboard
    kit.push([box(0.08, 0.25, 0.8, s * 2.3, -0.38, 0.1), 0x2f3427], [rod(0.34, 0.34, 1.7, s * 2.3, -0.78, 0.25), 0x3d4433], [rod(0.34, 0.27, 0.16, s * 2.3, -0.78, 1.17), 0x2a2e24], [rod(0.24, 0.34, 0.2, s * 2.3, -0.78, -0.7), 0x2a2e24]);
    for (let i = 0; i < 7; i++) { const a = i * 1.047, r = i ? 0.17 : 0; kit.push([rod(0.062, 0.062, 0.03, s * 2.3 + Math.cos(a) * r, -0.78 + Math.sin(a) * r, 1.25), 0x050505]); }
    kit.push([box(0.08, 0.3, 0.8, s * 1.5, -0.4, 0.1), 0x2f3427], [box(0.5, 0.06, 1.1, s * 1.5, -0.56, 0.15), DARK]);
    for (const x of SIDES) for (const y of [-0.48, -0.68]) { const X = s * 1.5 + x * 0.2, m = [[rod(0.075, 0.075, 1.25, X, y - 0.03, 0.2), 0x4b5240], [ball(0.074, X, y - 0.03, 0.83), 0x15181a], [rod(0.078, 0.078, 0.05, X, y - 0.03, 0.55), 0xc9a23a]]; for (const r of [0.785, 2.356]) m.push([at(new THREE.BoxGeometry(0.3, 0.015, 0.16), X, y - 0.03, -0.34, 0, 0, r), 0x30352a]); kit.push(...m); }
  }
  const paint = livery((c, X, Y, s) => {
    const W = (Z1 - Z0) * PX; let q = 91; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
    c.fillStyle = '#4a5340'; c.fillRect(0, 0, W, W);
    for (const col of ['#2e3529', '#5d5a43', '#2e3529']) for (let i = 0; i < 9; i++) { // hard-edged camouflage
      const z = Z0 + r() * 12, y = -1.4 + r() * 3.6, n = 9, R = 0.4 + r() * 0.55, P = Array.from({ length: n }, (_, k) => { const a = k / n * 6.283, e = R * (0.6 + r() * 0.7); return [z + Math.cos(a) * e * 1.9, y + Math.sin(a) * e * 0.75]; });
      trace(c, X, Y, P, 0.3); c.fillStyle = col; c.fill();
    }
    // exhaust soot down the boom, and faded markings
    const g = c.createLinearGradient(X(-2.2), 0, X(-5.5), 0); g.addColorStop(0, 'rgba(12,11,10,.65)'); g.addColorStop(1, 'rgba(12,11,10,0)'); c.fillStyle = g; c.fillRect(Math.min(X(-2.2), X(-5.5)), Y(1.0), 3.3 * PX, 0.5 * PX);
    c.fillStyle = '#14170f'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${0.3 * PX}px "Helvetica Neue", Arial, sans-serif`; c.fillText('ARMY', X(-4.3), Y(0.62)); c.font = `700 ${0.34 * PX}px "Helvetica Neue", Arial, sans-serif`; c.fillText('07', X(-7.08), Y(1.72));
    c.fillStyle = '#b8902e'; c.font = `700 ${0.075 * PX}px Arial, sans-serif`; c.fillText('NO STEP', X(-1.2), Y(0.12)); c.save(); c.translate(X(-6.0), Y(0.72)); c.rotate(s * -0.4); c.fillRect(-0.05 * PX, -0.4 * PX, 0.1 * PX, 0.8 * PX); c.restore();
    panels(c, X, Y, [[[2.4, -1.0], [2.4, -0.1]], [[1.4, -1.1], [1.4, -0.45]], [[0.4, -1.1], [0.4, -0.25]], [[-0.7, -1.0], [-0.7, 0.3]], [[2.6, -0.62], [-2.0, -0.55]], [[-2.1, -0.4], [-2.1, 0.9]], [[-3.1, 0.1], [-3.1, 0.9]], [[-5, 0.3], [-5, 1.0]], [[-6.2, 0.45], [-6.2, 1.1]], [[-0.3, 0.85], [-1.9, 0.85]]], 'rgba(8,10,6,.6)');
    windows(c, X, Y, [
      [[[2.55, 0.0], [1.95, 0.5], [1.74, 0.5], [1.74, -0.24], [2.45, -0.18]], 0.05], [[[1.64, -0.26], [1.64, 0.56], [1.08, 0.6], [1.08, -0.28]], 0.06],
      [[[1.3, 0.5], [0.8, 0.94], [0.6, 0.98], [0.6, 0.12], [0.95, 0.12]], 0.05], [[[0.5, 0.12], [0.5, 1.02], [-0.42, 1.0], [-0.42, 0.14]], 0.08],
    ], '#1b1f17');
  });
  return { hull, kit, paint, pillar: new THREE.Vector3(0.035, -1, 4), clear: 0xffd9a0, dark: 0x1a1c18, tip: 0xc9a23a, n: 4, chord: 0.4, top: 2.0, z: -0.7, tail: [0.38, 0.98, -7.2] };
}

const made = new Map();
function design(kind) {
  if (made.has(kind)) return made.get(kind);
  const D = kind === 'gunship' ? gunshipParts() : newsParts(), army = kind === 'gunship';
  const paint = new THREE.MeshPhysicalMaterial({ color: army ? 0xc0c0c0 : 0xb4b4b4, roughness: army ? 0.85 : 0.5, metalness: 0, clearcoat: army ? 0 : 0.35, clearcoatRoughness: 0.35, side: THREE.DoubleSide });
  const glass = new THREE.MeshPhysicalMaterial({ color: army ? 0x2a2210 : 0x0d1c26, roughness: 0.12, metalness: 0.1, clearcoat: 0.4, clearcoatRoughness: 0.12, envMapIntensity: 1.6, transparent: true, opacity: army ? 0.55 : 0.42, depthWrite: false });
  const [dg, dm] = blur(D.n, ROTOR, 1), [tg, tm] = blur(2, TAIL, -1); tg.rotateZ(Math.PI / 2);
  const out = {
    ...D, hullG: pack(D.hull.map((g) => [g]), false), paintM: projected(paint, D.paint, false, D.pillar), glassM: projected(glass, D.paint, true, D.pillar), kitG: pack(D.kit),
    kitM: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.35 }),
    rotorG: pack([...blades(D.n, ROTOR, D.chord, D.dark, D.tip), [at(new THREE.CylinderGeometry(0.2, 0.24, 0.14, 20), 0, 0, 0), STEEL], [at(new THREE.SphereGeometry(0.17, 16, 8, 0, 6.3, 0, 1.57), 0, 0.06, 0), DARK]]),
    tailG: pack([...[0, Math.PI].flatMap((a) => [[box(0.03, TAIL - 0.1, 0.16, 0, TAIL / 2, 0).rotateX(a), D.dark], [box(0.034, 0.12, 0.16, 0, TAIL - 0.1, 0).rotateX(a), D.tip]]), [at(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 14).rotateZ(Math.PI / 2)), STEEL]]),
    dg, dm, tg, tm,
    lampG: pack([[ball(0.055, 1.31, 0.5, -5.95), 0x20ff60], [ball(0.055, -1.31, 0.5, -5.95), 0xff2010]].map(([g, c]) => [army ? g.translate(0, -0.72, 6.05).scale(2.0, 1, 1) : g, c])),
    lampM: new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(3, 3, 3) }),
  };
  made.set(kind, out); return out;
}

// the searchlight's shaft: brightest down its middle, gone by the time it reaches the ground
const beamG = new THREE.ConeGeometry(8, 90, 32, 1, true).translate(0, -45, 0);
const beamM = () => new THREE.ShaderMaterial({
  uniforms: { uK: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'varying float vD; varying vec3 vN; varying vec3 vV; void main() { vD = -position.y / 90.0; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = p.xyz; gl_Position = projectionMatrix * p; }',
  fragmentShader: 'uniform float uK; varying float vD; varying vec3 vN; varying vec3 vV; void main() { float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vec3(0.95, 0.97, 1.0), uK * f * f * f * (0.25 + 1.6 * exp(-vD * 7.0)) * smoothstep(1.0, 0.55, vD)); }',
});
const blinkG = new THREE.SphereGeometry(0.09, 10, 8), blinkM = new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 0.5, 0.35) });
const gimbalM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.5 });
let cameraG = null, lampBoxG = null, gunG = null;

const _p = new THREE.Vector3(), _m = new THREE.Matrix4(), _e = new THREE.Vector3(), _u = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _r = new THREE.Quaternion();
// turn a mount so its +z points at a place in the world
function aim(mount, target, k = 1) {
  mount.parent.updateWorldMatrix(true, false); mount.getWorldPosition(_p);
  if (_p.distanceToSquared(target) < 0.01) return;
  _q.setFromRotationMatrix(_m.lookAt(target, _p, _u)); mount.parent.getWorldQuaternion(_r);
  mount.quaternion.slerp(_r.invert().multiply(_q), k);
}

export class Chopper {
  constructor(kind = 'news') {
    const D = design(kind), g = this.g = new THREE.Group(), mesh = (geo, mat, parent = g, shade = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = shade; parent.add(m); return m; };
    mesh(D.hullG, D.paintM); mesh(D.kitG, D.kitM); mesh(D.lampG, D.lampM, g, false);
    this.glass = mesh(D.hullG, D.glassM, g, false); this.glass.renderOrder = 1;
    this.rotor = new THREE.Group(); this.rotor.position.set(0, D.top, D.z || 0); this.rotor.rotation.order = 'YXZ'; g.add(this.rotor);
    mesh(D.rotorG, D.kitM, this.rotor); this.disc = mesh(D.dg, D.dm, this.rotor, false);
    this.tail = new THREE.Group(); this.tail.position.set(...D.tail); g.add(this.tail);
    mesh(D.tailG, D.kitM, this.tail); this.tdisc = mesh(D.tg, D.tm, this.tail, false);
    this.blink = mesh(blinkG, blinkM, g, false); this.blink.position.set(0, kind === 'gunship' ? 2.32 : 2.16, -7.35); this.phase = Math.random();
    if (kind === 'gunship') {
      // the chin gun follows whoever it is shooting at
      gunG ||= pack([[ball(0.24, 0, 0, 0), 0x2f3427], [box(0.2, 0.2, 0.55, 0, -0.03, 0.2), DARK], ...[0, 1, 2].map((i) => [rod(0.03, 0.03, 1.2, Math.cos(i * 2.094) * 0.05, -0.03 + Math.sin(i * 2.094) * 0.05, 0.85), 0x24272a]), [rod(0.085, 0.085, 0.06, 0, -0.03, 1.2), STEEL]]);
      this.gun = new THREE.Group(); this.gun.position.set(0, -1.16, 2.1); g.add(this.gun); mesh(gunG, D.kitM, this.gun);
    } else {
      // a camera ball under the nose and a searchlight under the belly, both trained on the action
      cameraG ||= pack([[ball(0.27), 0x1a1c20], [rod(0.15, 0.15, 0.1, 0.05, 0.03, 0.22), 0x303a48], [rod(0.12, 0.1, 0.03, 0.05, 0.03, 0.28), 0x0a1830], [rod(0.05, 0.05, 0.06, -0.14, -0.08, 0.22), 0x581c18]]);
      lampBoxG ||= pack([[rod(0.12, 0.2, 0.34, 0, 0, 0), 0x1a1c20], [rod(0.17, 0.17, 0.03, 0, 0, 0.18), 0xf4f1e2]]);
      this.cam = new THREE.Group(); this.cam.position.set(-0.32, -1.22, 1.72); g.add(this.cam); mesh(cameraG, gimbalM, this.cam);
      this.lamp = new THREE.Group(); this.lamp.position.set(0.35, -1.38, 0.3); this.lamp.rotation.x = Math.PI / 2; g.add(this.lamp); mesh(lampBoxG, gimbalM, this.lamp);
      this.beam = mesh(beamG, beamM(), this.lamp, false); this.beam.rotation.x = -Math.PI / 2; this.beam.visible = false;
    }
  }
  // look: what it is filming or shooting at; night 0..1 brings up the searchlight
  update(dt, look = null, night = 0) {
    this.rotor.rotation.y += dt * 40; this.tail.rotation.x += dt * 60;
    this.phase = (this.phase + dt) % 1; this.blink.visible = this.phase < 0.12;
    if (look) for (const m of [this.gun, this.cam, this.lamp]) if (m) aim(m, look, Math.min(1, dt * 5));
    if (this.beam) { this.beam.visible = night > 0.02; this.beam.material.uniforms.uK.value = 0.11 * night; }
  }
  // where the gun's rounds leave
  muzzle(out) { return this.gun.localToWorld(out.set(0, -0.03, 1.5)); }
  // engine out: the rotors stop, the lights go dark. `revive` puts it back in the air.
  kill() { this.disc.visible = this.tdisc.visible = this.blink.visible = false; if (this.beam) this.beam.visible = false; this.rotor.rotation.x = 0.12; this.rotor.rotation.z = 0.1; }
  revive() { this.disc.visible = this.tdisc.visible = true; this.rotor.rotation.x = this.rotor.rotation.z = 0; }
}
