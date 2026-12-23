// WATER: one material for the river, the reservoir, the flood and the sea.
// Before the first water surface draws, the scene pass copies off what's already on screen (gfx.js). The water
// then looks down through that copy, tinting it by how much water is in the way, and mirrors it by marching the
// reflected ray across it, falling back to the sky where the ray leaves the screen. Foam gathers wherever the
// water is shallow, and anything that breaks the surface leaves rings.
import * as THREE from 'three';
import { rng } from './textures.js?v=1798068434';

const RIPPLES = 10;
const shared = {
  uTime: { value: 0 }, tBehind: { value: null }, tBehindZ: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uProj: { value: new THREE.Matrix4() },
  uRip: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, 99, 0)) }, // x, z, age, strength
  uSSR: { value: 1 }, tWave: { value: null },
};
let scenePass = null, ripI = 0;

export function bindWater(pass) { scenePass = pass; shared.tBehind.value = pass.behind.texture; shared.tBehindZ.value = pass.behind.depthTexture; }
export function setWaterQuality(ssr) { shared.uSSR.value = ssr ? 1 : 0; }
export function updateWater(dt, time, camera) {
  shared.uTime.value = time; shared.uProj.value.copy(camera.projectionMatrix);
  if (scenePass) shared.uRes.value.set(scenePass.rt.width, scenePass.rt.height);
  for (const r of shared.uRip.value) r.z += dt;
}
// something broke the surface at (x, z); strength ~0.2 for a footstep, 1+ for a car
export function ripple(x, z, strength = 0.5) { shared.uRip.value[ripI].set(x, z, 0, Math.min(2, strength)); ripI = (ripI + 1) % RIPPLES; }

// A tileable patch of open water: 48 waves in every direction (mostly long ones), as slopes in RG and height in B.
function waveTex() {
  const n = 256, r = rng(907), W = [];
  for (let i = 0; i < 48; i++) {
    const k = 1.5 + r() * r() * 22, a = r() * Math.PI * 2, x = Math.round(Math.cos(a) * k), y = Math.round(Math.sin(a) * k);
    if (x || y) W.push([x, y, 1 / Math.pow(Math.hypot(x, y), 1.25), r() * Math.PI * 2]);
  }
  const H = new Float32Array(n * n), T = Math.PI * 2 / n; let lo = 1e9, hi = -1e9;
  for (const [x, y, k, p] of W) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] += k * Math.sin((x * i + y * j) * T + p);
  for (const h of H) { lo = Math.min(lo, h); hi = Math.max(hi, h); }
  const at = (i, j) => { const h = (H[((j + n) % n) * n + (i + n) % n] - lo) / (hi - lo); return h; };
  const d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const o = (j * n + i) * 4, c = (v) => Math.max(0, Math.min(255, 127.5 + v * 127.5));
    d[o] = c((at(i + 1, j) - at(i - 1, j)) * 9); d[o + 1] = c((at(i, j + 1) - at(i, j - 1)) * 9); d[o + 2] = at(i, j) * 255; d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

// color: what the water itself scatters back. clarity: metres you can see down. flow: drift in m/s. chop: how
// rough. swell: how far the surface itself heaves (needs a subdivided plane). front: the flood's advancing edge.
export function waterMaterial({ color, clarity = 2, flow = [0, 0], chop = 1, swell = 0, foam = 1, front = null }) {
  shared.tWave.value ||= waveTex();
  const own = { uClear: { value: clarity }, uFlow: { value: new THREE.Vector2(...flow) }, uChop: { value: chop }, uSwell: { value: swell }, uFoam: { value: foam } };
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.07, metalness: 0, ior: 1.333, transparent: true, depthWrite: true });
  m.userData.water = own;
  m.defines = { ...m.defines, ...(front ? { FLOOD: 1 } : {}) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, own, front || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        varying vec3 vWater; uniform float uTime, uSwell; uniform vec2 uFlow;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 w0 = (modelMatrix * vec4(position, 1.0)).xyz;
        vec2 wp = w0.xz - uFlow * uTime;
        // the plane is laid flat, so its own z is up
        transformed.z += uSwell * (sin(wp.x * 0.31 + wp.y * 0.19 + uTime * 0.9) * 0.45 + sin(wp.y * 0.53 - wp.x * 0.23 - uTime * 1.2) * 0.35 + sin(wp.x * 0.9 + wp.y * 0.71 + uTime * 1.9) * 0.2);
        vWater = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWater;
        uniform float uTime, uClear, uChop, uFoam, uSSR, uSwell; uniform vec2 uFlow, uRes; uniform vec4 uRip[${RIPPLES}]; uniform sampler2D tBehind, tBehindZ, tWave; uniform mat4 uProj;
        #ifdef FLOOD
          uniform float uFront; uniform vec2 uOrigin; float gFlood = 0.0;
        #endif
        float wh(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float wn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), f.x), f.y); }
        float viewZ(vec2 uv) { return uProj[3][2] / (texture2D(tBehindZ, uv).x * 2.0 - 1.0 + uProj[2][2]); } // distance along the view axis
        float gFoam = 0.0, gRing = 0.0; vec3 gWN = vec3(0.0, 1.0, 0.0);`)
      .replace('void main() {', `void main() {
        #ifdef FLOOD
          float fd = distance(vWater.xz, uOrigin) + (wn(vWater.xz * 0.06 + uTime * 0.2) - 0.5) * 22.0;
          if (fd > uFront) discard;
          gFlood = smoothstep(14.0, 0.0, uFront - fd);
        #endif`)
      // only the sun glints on water: the fill light that follows the camera would draw a false streak
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('i < NUM_DIR_LIGHTS', 'i < 1'))
      .replace('#include <normal_fragment_maps>', `
        {
          float vd = length(vViewPosition);
          vec2 p = vWater.xz - uFlow * uTime;
          // three layers drifting apart, so no pattern repeats; the fine ones drop out with distance before they shimmer
          vec2 a = texture2D(tWave, p / 5.3 + uTime * vec2(0.021, 0.013)).xy - 0.5, b = texture2D(tWave, p.yx / 13.7 - uTime * vec2(0.011, 0.016)).yx - 0.5, c = texture2D(tWave, p / 71.0 + uTime * vec2(0.006, -0.004)).xy - 0.5;
          vec2 g = a * 0.34 * exp(-vd / 45.0) + b * 0.34 * exp(-vd / 220.0) + c * 0.26 * exp(-vd / 2600.0);
          g *= uChop;
          for (int i = 0; i < ${RIPPLES}; i++) {
            vec4 r = uRip[i]; if (r.z > 4.0) continue;
            vec2 d = vWater.xz - r.xy; float l = length(d) + 1e-3, x = l - r.z * 3.4;
            float k = r.w * exp(-x * x * 1.3) * exp(-r.z * 1.1) * smoothstep(0.0, 0.3, r.z);
            g += d / l * cos(x * 4.2) * k * 0.55; gRing += k * max(0.0, cos(x * 4.2));
          }
          gWN = normalize(vec3(-g.x, 1.0, -g.y));
          normal = normalize((viewMatrix * vec4(gWN, 0.0)).xyz);
          // far-off waves are smaller than a pixel: spread the glint instead of letting it sparkle
          roughnessFactor = mix(roughnessFactor, 0.24, 1.0 - exp(-vd / 300.0));
        }`)
      .replace('vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;', `
        vec2 suv = gl_FragCoord.xy / uRes;
        float zHere = vViewPosition.z;
        float F = 0.02 + 0.98 * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 5.0);
        // down through the surface, bent by the waves. A sample that lands on something in front of the water is no good
        float under = max(0.0, viewZ(suv) - zHere);
        vec2 buv = suv + gWN.xz * 0.35 * min(1.0, under * 0.5) / max(1.0, zHere * 0.18);
        float bz = viewZ(buv) - zHere; if (bz < 0.0) { buv = suv; bz = under; }
        float ray = length(vViewPosition) / zHere;
        float path = bz * ray, deep = path * abs(normalize(vWater - cameraPosition).y); // metres of water along the ray, and straight down
        vec3 through = exp(-path / uClear * vec3(1.3, 0.92, 1.05) - zHere / 700.0); // from the air, water reads as water, not as its bed
        vec3 body = totalDiffuse * (1.0 + 0.5 * uSwell);
        // foam in the shallows and against anything standing in the water, broken up by noise and moving with it
        vec2 fp = vWater.xz - uFlow * uTime;
        float tex = wn(fp * 1.7 + uTime * 0.25) * 0.55 + wn(fp * 5.1 - uTime * 0.4) * 0.45;
        float shore = exp(-under * ray * abs(normalize(vWater - cameraPosition).y) * 1.6);
        gFoam = smoothstep(0.62, 0.95, shore * 0.75 + tex * 0.5 + 0.06 * sin(deep * 7.0 - uTime * 1.6)) * step(0.0005, under) * uFoam;
        gFoam += smoothstep(0.3, 1.0, gRing * (0.5 + tex)) * 0.28;
        #ifdef FLOOD
          gFoam += gFlood * (0.4 + 0.7 * tex) + smoothstep(0.72, 0.95, wn(fp * 0.35 - uTime * 0.6)) * 0.12;
        #endif
        gFoam = saturate(gFoam) * exp(-zHere / 900.0);
        vec3 inside = mix(body, texture2D(tBehind, clamp(buv, 0.001, 0.999)).rgb, through);
        // the mirror
        vec3 sky = min(reflectedLight.indirectSpecular, vec3(4.0)), refl = sky;
        if (uSSR > 0.5 && F > 0.03) {
          vec3 o = -vViewPosition, d = reflect(normalize(o), normalize(mix((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, normal, 0.55)));
          float t = 0.35 * (0.7 + 0.6 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))), last = 0.0, hit = 0.0; vec2 huv = vec2(0.0);
          for (int i = 0; i < 26; i++) {
            vec3 q = o + d * t; if (q.z > -0.1) break;
            vec4 cp = uProj * vec4(q, 1.0); vec2 uv = cp.xy / cp.w * 0.5 + 0.5;
            if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
            float dz = -q.z - viewZ(uv);
            if (dz > 0.0 && dz < (t - last) * 1.6 + 0.4) {
              float lo = last, hi = t;
              for (int k = 0; k < 5; k++) { float md = 0.5 * (lo + hi); vec3 r = o + d * md; vec4 c2 = uProj * vec4(r, 1.0); vec2 u2 = c2.xy / c2.w * 0.5 + 0.5; if (-r.z > viewZ(u2)) { hi = md; huv = u2; } else lo = md; }
              if (huv == vec2(0.0)) huv = uv;
              vec2 e = smoothstep(vec2(0.0), vec2(0.12), huv) * smoothstep(vec2(0.0), vec2(0.12), 1.0 - huv); hit = e.x * e.y; break;
            }
            last = t; t *= 1.3;
          }
          if (hit > 0.0) refl = mix(sky, min(texture2D(tBehind, huv).rgb, vec3(3.0)) * F, hit);
        }
        vec3 glint = min(reflectedLight.directSpecular, vec3(2.6));                       // bright enough to twinkle, not to flood the lens
        vec3 outgoingLight = inside * (1.0 - F) + refl + glint;
        outgoingLight = mix(outgoingLight, totalDiffuse / max(diffuseColor.rgb, vec3(0.02)) * vec3(0.8, 0.82, 0.8), gFoam * 0.85);`);
  };
  m.customProgramCacheKey = () => 'water' + (front ? 'F' : '');
  return m;
}

// every surface goes through here, so the copy gets taken and they draw before other see-through things
export function waterMesh(geo, mat) {
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true; m.renderOrder = -0.5; // after the clouds, so they're mirrored too
  m.onBeforeRender = (renderer) => scenePass?.grab(renderer);
  return m;
}
