// Battle damage on the heroes and villains: scratches, chipped edges, dents, dust and soot that build up as they
// fight. It is all drawn in the material, so silhouettes, poses and collisions don't change: a dent bends the
// light, not the shape. Marks sit in rest-pose space (aRest), so they stay put on the armour as the limbs move,
// and left and right limbs don't wear alike.
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _p = new THREE.Vector3();

const PARS = `
varying vec3 vRest;
uniform vec4 uWear;  // scratches, dents, dust, soot: 0 to 1
uniform vec3 uWearK; // 1 on armour and 0 on cloth or rubber, marks per metre, pattern offset
float wrBare = 0.0, wrPale = 0.0, wrDust = 0.0, wrSoot = 0.0, wrH = 0.0;
vec3 wrHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float wrHash1(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float wrNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  vec2 e = vec2(0.0, 1.0);
  return mix(mix(mix(wrHash1(i), wrHash1(i + e.yxx), f.x), mix(wrHash1(i + e.xyx), wrHash1(i + e.yyx), f.x), f.y),
             mix(mix(wrHash1(i + e.xxy), wrHash1(i + e.yxy), f.x), mix(wrHash1(i + e.xyy), wrHash1(i + e.yyy), f.x), f.y), f.z);
}
// One straight gouge per cell, for the share of cells given by amt. It is a thin slab through a small ball, so it
// wraps round a limb without needing UVs, and the ball keeps it inside its own cell. px = metres per pixel.
float wrGouge(vec3 p, float size, float wide, float px, float amt) {
  vec3 q = p / size, c = floor(q), h = wrHash(c + 0.5);
  float on = smoothstep(0.0, 0.12, amt - h.x);
  if (on <= 0.0) return 0.0;
  vec3 n = normalize(wrHash(c + 71.5) - 0.5 + 0.001), o = (wrHash(c + 23.5) - 0.5) * 0.14, d = fract(q) - 0.5 - o;
  float reach = 1.0 - length(d) / 0.42;
  if (reach <= 0.0) return 0.0;
  float w = wide * (0.4 + h.y) * min(1.0, reach * 1.6);
  return on * min(1.0, w / px) * (1.0 - smoothstep(w, w + px, abs(dot(d, n)) * size));
}
// One shallow bowl per cell; returns its height in metres (zero or less).
float wrBowl(vec3 p, float size, float amt) {
  vec3 q = p / size, c = floor(q), h = wrHash(c + 0.5);
  float on = smoothstep(0.0, 0.2, amt - h.x);
  if (on <= 0.0) return 0.0;
  vec3 d = fract(q) - 0.5 - (wrHash(c + 47.5) - 0.5) * 0.36;
  float k = max(0.0, 1.0 - dot(d, d) / (0.05 + 0.05 * h.y));
  return -on * k * k * size * 0.15;
}
`;

const COLOR = `#include <color_fragment>
  vec3 wrP = vRest * uWearK.y + uWearK.z;
  float wrPx = max(length(fwidth(wrP)), 1e-5);
  float wrCurve = 0.0;
  #ifndef FLAT_SHADED
    wrCurve = length(fwidth(vNormal)) / wrPx;
  #endif
  if (uWear.x + uWear.y + uWear.z + uWear.w > 0.001) {
    float broad = wrNoise(wrP * 4.3), mid = wrNoise(wrP * 13.0 + 5.0), fine = wrNoise(wrP * 47.0 + 9.0);
    if (uWearK.x > 0.5) {
      // some areas catch it worse than others
      float a = uWear.x * (0.6 + 0.9 * broad);
      vec3 r1 = wrP * mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6), r2 = wrP * mat3(0.6, 0.0, 0.8, 0.64, 0.6, -0.48, -0.48, 0.8, 0.36);
      wrBare = max(max(wrGouge(wrP, 0.24, 0.0027, wrPx, a), wrGouge(r2.zxy + 5.2, 0.17, 0.002, wrPx, a)), max(wrGouge(r1 + 3.7, 0.36, 0.004, wrPx, a), wrGouge(r2 + 8.1, 0.13, 0.0012, wrPx, a * 0.8)));
      // finish chipped off the raised edges first, then in patches
      float edge = smoothstep(14.0, 45.0, wrCurve) * (1.0 - smoothstep(0.006, 0.02, wrPx));
      float chip = fine * 0.55 + wrNoise(wrP * 110.0 + 2.0) * 0.35 + mid * 0.1 + edge * 0.2 + (broad - 0.5) * 0.3;
      wrBare = max(wrBare, smoothstep(0.0, 0.05, chip - (1.02 - 0.29 * uWear.x)) * min(1.0, uWear.x * 5.0));
      wrH = wrBowl(wrP + 1.7, 0.21, uWear.y * 0.85) + wrBowl(r1 + 6.3, 0.12, uWear.y * 0.7) - wrBare * 0.0012;
    }
    // dust settles low down and in patches; soot comes in scorched blots
    wrDust = uWear.z * smoothstep(0.85 - 0.75 * uWear.z, 1.6 - 0.75 * uWear.z, broad * 0.7 + mid * 0.12 + fine * 0.15 + wrNoise(wrP * 140.0) * 0.2 + 0.45 * (1.0 - smoothstep(0.1, 1.1, vRest.y)));
    wrSoot = smoothstep(1.02 - 0.5 * uWear.w, 1.3 - 0.5 * uWear.w, wrNoise(wrP * 2.6 + 31.0) * 0.8 + mid * 0.3 + fine * 0.1) * min(1.0, uWear.w * 3.0);
    // a scratch shows light on dark armour and dark on bright armour
    wrPale = smoothstep(0.2, 0.4, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.62, 0.6, 0.57), vec3(0.05, 0.045, 0.042), wrPale), wrBare * 0.92);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.016, 0.014, 0.013), wrSoot * 0.85);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.155, 0.11) * (0.75 + 0.5 * fine), wrDust * 0.62);
  }`;

function patch(mat, uWear, K) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  const uK = { value: K };
  mat.onBeforeCompile = (s, r) => {
    prev.call(mat, s, r);
    s.uniforms.uWear = uWear; s.uniforms.uWearK = uK;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRest; varying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = aRest;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + PARS)
      .replace('#include <color_fragment>', COLOR)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(mix(roughnessFactor + 0.12 * uWear.x * uWearK.x, 0.42, wrBare), 0.9, wrSoot * 0.85), 0.96, wrDust * 0.9);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.9 - 0.5 * wrPale, wrBare) * (1.0 - 0.85 * wrSoot) * (1.0 - 0.92 * wrDust);`)
      .replace('#include <clearcoat_normal_fragment_begin>', `
        if (uWear.y > 0.001) {
          // light the marks by their slope across the surface; the ratio undoes the character's own size
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), rx = dFdx(vRest), ry = dFdy(vRest);
          float grow = sqrt((dot(sx, sx) + dot(sy, sy)) / max(dot(rx, rx) + dot(ry, ry), 1e-12)) / uWearK.y;
          vec3 r1 = cross(sy, nonPerturbedNormal), r2 = cross(nonPerturbedNormal, sx); float dt = dot(sx, r1);
          vec3 slope = sign(dt) * (dFdx(wrH) * r1 + dFdy(wrH) * r2) * grow / max(abs(dt), 1e-12);
          slope *= min(1.0, 0.9 / max(length(slope), 1e-5));
          normal = normalize(normal - slope); nonPerturbedNormal = normalize(nonPerturbedNormal - slope);
        }
        #include <clearcoat_normal_fragment_begin>`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= (1.0 - wrBare) * (1.0 - wrSoot) * (1.0 - wrDust);
        #endif`);
  };
  mat.customProgramCacheKey = () => key + '|wear';
  mat.needsUpdate = true;
}

// Can this material wear? Not glows, beams or flames.
const wears = (m) => m && m.isMeshStandardMaterial && !(m.emissiveIntensity > 1 && m.emissive.getHex());

let count = 0;
export class Wear {
  // root: the character in its rest pose, before any ink outline is added. detail: marks per metre of model, higher for giants.
  constructor(root, { detail = 1 } = {}) {
    this.k = 0;    // battle damage, 0 fresh to 1 wrecked
    this.dust = 0;
    this.calm = 0; // seconds since the last mark
    this.u = { value: new THREE.Vector4() };
    const seen = new Set(), mats = new Set(), seed = 3.1 + (count++ % 40) * 5.3;
    root.updateMatrixWorld(true); _inv.copy(root.matrixWorld).invert();
    root.traverse((o) => {
      if (!o.isMesh || !wears(o.material)) return;
      if (o.isSkinnedMesh) { if (!mats.has(o.material)) this._add(mats, o.material, detail, seed); return; } // its geometry was sculpted at rest and already knows (sculpt.js)
      if (seen.has(o.geometry) || o.geometry.attributes.aRest) o.geometry = o.geometry.clone(); // parts that share a shape need their own place on the body
      seen.add(o.geometry);
      const pos = o.geometry.attributes.position, rest = new Float32Array(pos.count * 3);
      _m.multiplyMatrices(_inv, o.matrixWorld);
      for (let i = 0; i < pos.count; i++) _p.fromBufferAttribute(pos, i).applyMatrix4(_m).toArray(rest, i * 3);
      o.geometry.setAttribute('aRest', new THREE.BufferAttribute(rest, 3));
      if (!mats.has(o.material)) this._add(mats, o.material, detail, seed);
    });
  }
  _add(mats, m, detail, seed) { mats.add(m); patch(m, this.u, new THREE.Vector3(m.metalness > 0.12 || m.clearcoat > 0 ? 1 : 0, detail, seed)); }
  // took a hit worth k of its strength
  hit(k) { this.k = Math.min(1, this.k + k); this.grime(k * 0.6); }
  // masonry dust; wrecking walls alone only gets you as dusty as cap
  grime(k, cap = 1) { this.calm = 0; if (this.dust < cap) this.dust = Math.min(cap, this.dust + k); }
  // after 20 quiet seconds, back to new over about a minute
  mend(dt) { this.calm += dt; if (this.calm > 20) { this.k = Math.max(0, this.k - dt / 60); this.dust = Math.max(0, this.dust - dt / 60); } }
  clean() { this.k = this.dust = 0; }
  // damage follows health, for enemies: rewinding time or being repaired mends the armour too
  follow(lost) { this.k = Math.max(0, Math.min(1, lost)); this.dust = this.k * 0.75; }
  update() {
    const k = this.k;
    this.u.value.set(Math.pow(k, 0.7), Math.min(1, Math.max(0, k - 0.06) * 1.15), this.dust, Math.max(0, k - 0.25) * 1.1);
  }
}
