// LAND: how the ground and the weathered town look up close, and what grows and lies about on it.
// Everything here is generated: textures are blended in the shader by height, slope and noise, and the trees
// and boulders are modelled from a seed.
import * as THREE from 'three';
import { noise2D, rng } from './textures.js?v=1798107675';

export const wet = { value: 0 }; // 0 dry .. 1 pouring; shared by everything that gets wet

// ---------------------------------------------------------------- the countryside
let detail = null;
// Two tiling noise fields in one texture: R broad mottling, G fine grain, B cracks (ridged), A blades
export function detailTex() {
  if (detail) return detail;
  const n = 512, a = noise2D(n, 71, 4, 6, 0.55), b = noise2D(n, 72, 32, 4, 0.6), c = noise2D(n, 73, 6, 6, 0.55), e = noise2D(n, 74, 128, 2);
  const d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = Math.pow(1 - Math.abs(c[i] * 2 - 1), 3) * 255; d[i * 4 + 3] = e[i] * 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return (detail = t);
}

// PBR ground for the wide terrain: grass, meadow, rock on the steep parts, sand by the water and snow up high.
// snow: height the snow line starts at.
export function landMaterial({ snow, sea, rock = 1 }) {
  detailTex();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tLand: { value: detail }, uWet: wet });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLand; varying vec3 vLandN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLand = (modelMatrix * vec4(position, 1.0)).xyz; vLandN = mat3(modelMatrix) * (normal / vec3(dot(modelMatrix[0], modelMatrix[0]), dot(modelMatrix[1], modelMatrix[1]), dot(modelMatrix[2], modelMatrix[2])));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vLand; varying vec3 vLandN; uniform sampler2D tLand; uniform float uWet;
        float gRock, gSnow, gSand;
        // height of the surface detail, sampled down each axis so cliffs don't smear
        vec4 tri(vec3 p, vec3 w) { return texture2D(tLand, p.zy) * w.x + texture2D(tLand, p.xz) * w.y + texture2D(tLand, p.xy) * w.z; }`)
      .replace('#include <color_fragment>', `
        vec3 ln = normalize(vLandN), lw = pow(abs(ln), vec3(4.0)); lw /= lw.x + lw.y + lw.z;
        float ld = length(vViewPosition);
        vec4 far4 = tri(vLand / 410.0, lw), mid4 = tri(vLand / 47.0, lw), near4 = tri(vLand / 6.5, lw);
        // each layer bows out before its repeats would show from the air
        far4 = far4 * 0.45 + tri(vLand / 2930.0 + 0.37, lw) * 0.55; mid4 = mix(vec4(0.5, 0.5, 0.12, 0.5), mid4, exp(-ld / 700.0));
        float slope = 1.0 - ln.y, mud = smoothstep(0.02, 0.0, vColor.g - vColor.r) * step(vLand.y, -0.8) * step(length(vLand.xz), 700.0);
        gRock = smoothstep(0.1, 0.2, slope + (mid4.r - 0.5) * 0.12 + (far4.r - 0.5) * 0.06) * ${rock.toFixed(2)};
        gSnow = smoothstep(-90.0, 60.0, vLand.y - ${snow.toFixed(1)} + (far4.r - 0.5) * 500.0 + (mid4.r - 0.5) * 120.0) * smoothstep(0.42, 0.24, slope + (mid4.g - 0.5) * 0.1);
        float beach = smoothstep(900.0, 2200.0, length(vLand.xz)); // the plain round town sits barely above sea level: no sand there
        gSand = smoothstep(${(sea + 2.4).toFixed(1)} + 2.4 * beach, ${(sea + 1.2).toFixed(1)} + 0.8 * beach, vLand.y + (mid4.r - 0.5) * 1.5) * step(640.0, length(vLand.xz));
        // grass: lush in some places, dry in others, with worn earth showing between the tufts close up
        vec3 lush = vec3(0.066, 0.118, 0.028), dry = vec3(0.17, 0.165, 0.062), earth = vec3(0.115, 0.078, 0.043);
        vec3 land = mix(lush, dry, smoothstep(0.38, 0.66, far4.r * 0.65 + mid4.r * 0.35));
        land *= 0.68 + 0.64 * mid4.g;
        float close = exp(-ld / 90.0);
        land = mix(land, earth, close * smoothstep(0.6, 0.74, near4.r) * 0.6);
        land *= mix(1.0, 0.55 + 0.9 * near4.a, close * 0.8);
        // rock: layered, cracked, paler where it's weathered
        float strata = 0.5 + 0.5 * sin(vLand.y * 0.11 + mid4.r * 9.0 + far4.r * 14.0); strata = mix(0.5, strata, exp(-ld / 260.0));
        vec3 rock = mix(vec3(0.11, 0.1, 0.088), vec3(0.23, 0.213, 0.19), mid4.r * 0.7 + strata * 0.3) * (1.0 - 0.45 * mid4.b) * (0.8 + 0.4 * near4.g);
        vec3 sand = vec3(0.34, 0.275, 0.175) * (0.85 + 0.3 * near4.g) * mix(1.0, 0.55, smoothstep(${(sea + 1.2).toFixed(1)}, ${(sea + 0.1).toFixed(1)}, vLand.y)); // dark where the sea wets it
        land = mix(land, sand, gSand); land = mix(land, rock, gRock); land = mix(land, vec3(0.8, 0.84, 0.9) * (0.92 + 0.12 * mid4.g), gSnow);
        land = mix(land, vec3(0.1, 0.09, 0.065), mud);
        diffuseColor.rgb = land * (1.0 - 0.35 * uWet * (1.0 - gSnow));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(0.95, 0.8, gRock), 0.5, gSnow) - 0.25 * uWet * (1.0 - gSnow);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          // bumps from the same detail, by its slope across the screen's surface
          float amp = mix(0.5, 2.6, gRock) * (1.0 - 0.8 * gSnow) * exp(-ld / 1400.0);
          float hh = (mid4.r * 0.5 - mid4.b * 0.4 * gRock) * amp + near4.r * 0.16 * (1.0 + gRock) * exp(-ld / 60.0);
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
          float dt = dot(sx, r1); vec3 gr = sign(dt) * (dFdx(hh) * r1 + dFdy(hh) * r2);
          normal = normalize(abs(dt) * normal - gr);
        }`);
  };
  m.customProgramCacheKey = () => `land|${snow}|${sea}|${rock}`; // the numbers are compiled in, so each set needs its own shader
  return m;
}

// ---------------------------------------------------------------- weathering on the town's blocks
// Rain streaks under ledges, grime near the pavement and slow changes of tone across a wall, so a building isn't
// one repeated tile; and it all darkens and shines when it rains. Wraps whatever the material already does.
export function weathered(mat, { glass = false } = {}) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (s, r) => {
    prev.call(mat, s, r);
    s.uniforms.uWet = wet;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWthP; varying vec3 vWthN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vWthP = position; vWthN = vec3(0.0);
        #ifdef USE_INSTANCING
          vWthP = (instanceMatrix * vec4(position, 1.0)).xyz; if (aBlk > 0.5) vWthN = normal; // loose rubble has no aBlk: it doesn't carry its old stains about
        #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWthP; varying vec3 vWthN; uniform float uWet; float gGrime = 0.0;
        float wtH(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float wtN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wtH(i), wtH(i + vec2(1, 0)), f.x), mix(wtH(i + vec2(0, 1)), wtH(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (dot(vWthN, vWthN) > 0.1) {
          float side = 1.0 - step(0.5, abs(vWthN.y));
          vec2 wp = side > 0.5 ? vec2(abs(vWthN.x) > 0.5 ? vWthP.z : vWthP.x + 371.0, vWthP.y) : vWthP.xz;
          float broad = wtN(wp * 0.23) * 0.6 + wtN(wp * 0.71 + 9.0) * 0.4;
          float streak = side * smoothstep(0.52, 0.86, wtN(vec2(wp.x * 2.6, wp.y * 0.16)) * 0.6 + wtN(vec2(wp.x * 7.0, wp.y * 0.3 + 4.0)) * 0.4);
          float foot = side * exp(-max(vWthP.y, 0.0) / 0.8) * (0.5 + 0.7 * broad);
          gGrime = clamp(streak * 0.5 + foot * 0.75, 0.0, 1.0) * ${glass ? '0.35' : '1.0'};
          diffuseColor.rgb *= ${glass ? '1.0' : '(0.87 + 0.24 * broad)'};
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.5, 0.46, 0.4), gGrime * 0.8);
        }
        diffuseColor.rgb *= 1.0 - ${glass ? '0.0' : '0.3'} * uWet;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + gGrime * ${glass ? '0.25' : '0.06'} - ${glass ? '0.0' : '0.42'} * uWet, 0.04, 1.0);`);
  };
  mat.customProgramCacheKey = () => key + (glass ? '-weatheredG' : '-weathered');
  return mat;
}

// ---------------------------------------------------------------- models
function merge(parts) { // [geometry, (x, y, z) => [r, g, b]] with their own normals kept
  const pos = [], nor = [], col = [];
  for (const [g0, paint] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(...paint(p.getX(i), p.getY(i), p.getZ(i))); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

// A conifer about 1.6 tall: a bare trunk under tiers of drooping boughs with ragged hems, darker inside.
export function pineGeometry(seed) {
  const r = rng(seed), parts = [];
  const trunk = new THREE.CylinderGeometry(0.02, 0.055, 1.3, 5, 1, true); trunk.translate(0, 0.65, 0);
  parts.push([trunk, () => [0.09, 0.055, 0.033]]);
  const tiers = 5, sides = 9;
  for (let t = 0; t < tiers; t++) {
    const k = t / (tiers - 1), y0 = 0.32 + k * 0.92, rad = (0.4 - 0.3 * k) * (0.9 + r() * 0.2), h = 0.42 - 0.12 * k, turn = r() * 6;
    const pos = [];
    const rim = Array.from({ length: sides }, (_, i) => { const a = turn + i / sides * Math.PI * 2, q = rad * (i % 2 ? 0.66 : 1) * (0.86 + r() * 0.28); return [Math.cos(a) * q, y0 - (i % 2 ? 0 : 0.07) - r() * 0.03, Math.sin(a) * q]; });
    for (let i = 0; i < sides; i++) pos.push(0, y0 + h, 0, ...rim[(i + 1) % sides], ...rim[i]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    parts.push([g, (x, y, z) => { const e = Math.min(1, Math.hypot(x, z) / rad); return [0.022 + 0.035 * e, 0.06 + 0.075 * e, 0.024 + 0.018 * e]; }]);
  }
  return merge(parts);
}

// A round-headed broadleaf about 1.5 tall: a forked trunk and a crown of lumpy clumps.
export function oakGeometry(seed) {
  const r = rng(seed), parts = [];
  const limb = (a, b, w) => { const d = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(w * 0.6, w, d.length(), 5, 1, true); g.translate(0, d.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); parts.push([g, () => [0.1, 0.072, 0.048]]); };
  const fork = new THREE.Vector3(0, 0.5, 0); limb(new THREE.Vector3(), fork, 0.07);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + r(), rr = i ? 0.24 + r() * 0.16 : 0, c = new THREE.Vector3(Math.cos(a) * rr, i ? 0.78 + r() * 0.3 : 1.12, Math.sin(a) * rr), s = 0.25 + r() * 0.1;
    if (i) limb(fork, c, 0.035);
    const g = new THREE.IcosahedronGeometry(s, 1), p = g.attributes.position, v = new THREE.Vector3(), tone = 0.8 + r() * 0.4;
    for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); const q = 1 + 0.2 * Math.sin(v.x * 31 + seed) * Math.cos(v.y * 27 + v.z * 23); p.setXYZ(k, v.x * q + c.x, v.y * q * 0.8 + c.y, v.z * q + c.z); }
    g.computeVertexNormals();
    parts.push([g, (x, y) => { const e = Math.max(0, Math.min(1, (y - 0.55) / 0.85)); return [(0.035 + 0.045 * e) * tone, (0.07 + 0.075 * e) * tone, 0.022 * tone]; }]);
  }
  return merge(parts);
}

// A boulder about 1 across: a ball sliced by random planes into flat faces, then roughened, with moss on top.
export function rockGeometry(seed) {
  const r = rng(seed), g = new THREE.IcosahedronGeometry(0.5, 3), p = g.attributes.position, v = new THREE.Vector3();
  const cuts = Array.from({ length: 11 }, () => ({ n: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), d: 0.27 + r() * 0.15 }));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (const c of cuts) { const o = v.dot(c.n) - c.d; if (o > 0) v.addScaledVector(c.n, -o); }
    v.multiplyScalar(1 + 0.035 * Math.sin(v.x * 41 + seed) * Math.sin(v.y * 37) + 0.02 * Math.sin(v.z * 83 + v.x * 61));
    p.setXYZ(i, v.x, v.y * 0.78, v.z);
  }
  g.computeVertexNormals();
  return merge([[g, (x, y, z) => { const m = Math.max(0, Math.min(1, (y - 0.12) * 4 + Math.sin(x * 9 + seed) * 0.5 + Math.sin(z * 11) * 0.4)), k = 0.8 + 0.25 * Math.sin(x * 17 + y * 23 + z * 13); return [(0.2 - 0.1 * m) * k, (0.185 - 0.04 * m) * k, (0.165 - 0.12 * m) * k]; }]]);
}

// A clump of leaves as a picture, for the leaf cards on the town's trees
export function leafCardTex() {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d'), r = rng(88);
  for (let i = 0; i < 95; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * n * 0.4, px = n / 2 + Math.cos(a) * d, py = n / 2 + Math.sin(a) * d, l = 13 + r() * 11, t = 150 + r() * 105;
    x.save(); x.translate(px, py); x.rotate(a + (r() - 0.5) * 1.8);
    x.fillStyle = `rgb(${t * 0.97},${t},${t * 0.88})`; x.beginPath(); x.moveTo(-l, 0); x.quadraticCurveTo(0, -l * 0.62, l, 0); x.quadraticCurveTo(0, l * 0.62, -l, 0); x.fill();
    x.strokeStyle = 'rgba(70,80,50,0.5)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(-l, 0); x.lineTo(l * 0.8, 0); x.stroke(); x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// Leaf cards spread over a ball of radius 1, lit as if they were the ball so the crown shades as one mass
export function leafCardGeometry(seed, count = 46) {
  const r = rng(seed), pos = [], nor = [], uv = [], col = [], idx = [], q = new THREE.Quaternion(), v = new THREE.Vector3(), N = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < count; i++) {
    const y = 1 - 2 * (i + 0.5) / count, a = i * 2.39996, s = Math.sqrt(1 - y * y); N.set(Math.cos(a) * s, y, Math.sin(a) * s);
    const face = N.clone().add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.5)).normalize(), size = 0.42 + r() * 0.2, at = 0.8 + r() * 0.24, spin = r() * 6.28;
    q.setFromUnitVectors(Z, face); const b = pos.length / 3, k = 0.5 + 0.5 * (N.y * 0.5 + 0.5);
    for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      v.set((cx * Math.cos(spin) - cy * Math.sin(spin)) * size, (cx * Math.sin(spin) + cy * Math.cos(spin)) * size, 0).applyQuaternion(q).addScaledVector(N, at);
      pos.push(v.x, v.y, v.z); v.normalize().lerp(N, 0.5).normalize(); nor.push(v.x, v.y, v.z); uv.push(cx * 0.5 + 0.5, cy * 0.5 + 0.5); col.push(k, k, k);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry(); g.setIndex(idx);
  for (const [n, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
  return g;
}
// A street tree's trunk, 3.6 tall: flared at the foot, leaning a little, splitting into limbs inside the crown
export function trunkGeometry(seed) {
  const r = rng(seed), geos = [];
  const limb = (pts, w0, w1) => { const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, 7, 1, 7), p = g.attributes.position, v = new THREE.Vector3(), o = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 8) / 7; c.getPointAt(t, o); v.fromBufferAttribute(p, i).sub(o).multiplyScalar(w0 + (w1 - w0) * Math.pow(t, 0.7)).add(o); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); geos.push(g.toNonIndexed()); };
  const top = new THREE.Vector3((r() - 0.5) * 0.3, 2.5, (r() - 0.5) * 0.3);
  limb([new THREE.Vector3(0, -0.1, 0), new THREE.Vector3((r() - 0.5) * 0.12, 1.1, (r() - 0.5) * 0.12), top], 0.27, 0.13);
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(), l = 0.8 + r() * 0.5; limb([top.clone().add(new THREE.Vector3(0, -0.15 - r() * 0.4, 0)), top.clone().add(new THREE.Vector3(Math.cos(a) * l * 0.5, 0.45, Math.sin(a) * l * 0.5)), top.clone().add(new THREE.Vector3(Math.cos(a) * l, 1.2 + r() * 0.5, Math.sin(a) * l))], 0.1, 0.03); }
  const out = new THREE.BufferGeometry();
  for (const n of ['position', 'normal', 'uv']) out.setAttribute(n, new THREE.Float32BufferAttribute(geos.flatMap((g) => [...g.attributes[n].array]), n === 'uv' ? 2 : 3));
  return out;
}
