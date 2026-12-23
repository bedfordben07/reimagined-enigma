// What people wear: clothing and skin for the townspeople (crowd.js) and soldiers (army.js). Each body part is one
// instanced mesh, and its material draws the outfit from the part's own shape: weave, folds, seams, collars, belts,
// shoes, hair and faces. Cloth has a soft sheen, skin is smoother and warms toward the edges, leather shines a little.
// Per person: instance colour = the main colour, aSkin = skin, aTrim = the second colour (hair, shoes or trousers)
// and aLook = a number from 0 to 1 that picks the style.
import * as THREE from 'three';

const PARS = `
varying vec3 vObj; varying vec3 vObjN; flat varying vec3 vSkin; flat varying vec3 vTrim; flat varying float vLook;
float pRough = 0.92, pSkin = 0.0, pMetal = 0.0, pH = 0.0;
float pHash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float pNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0);
  return mix(mix(mix(pHash(i), pHash(i + e.yxx), f.x), mix(pHash(i + e.xyx), pHash(i + e.yyx), f.x), f.y),
             mix(mix(pHash(i + e.xxy), pHash(i + e.yxy), f.x), mix(pHash(i + e.xyy), pHash(i + e.yyy), f.x), f.y), f.z);
}
float pick(float n) { return fract(vLook * 7.13 + n * 0.377); }                       // further independent choices for this person
float line(float d, float w, float px) { return 1.0 - smoothstep(w, w + px, abs(d)); } // an antialiased line, w = half its width
vec3 camo(vec3 p) {
  float a = pNoise(p * 9.0 + vLook * 30.0), b = pNoise(p * 13.0 + 40.0 + vLook * 30.0);
  vec3 c = mix(vec3(0.105, 0.125, 0.052), vec3(0.2, 0.185, 0.098), smoothstep(0.52, 0.56, a));
  c = mix(c, vec3(0.045, 0.058, 0.028), smoothstep(0.6, 0.64, b));
  return mix(c, vec3(0.078, 0.056, 0.032), smoothstep(0.72, 0.75, pNoise(p * 17.0 + 80.0)));
}
// eyes, brows, mouth and cheeks on a head whose face is about 0.13 m in front of its middle
vec3 face(vec3 c, vec3 p, vec3 brow, float px) {
  if (p.z < 0.03) return c;
  float ax = abs(p.x);
  c = mix(c, c * vec3(1.12, 0.8, 0.76), 0.55 * exp(-(pow(ax - 0.058, 2.0) + pow(p.y + 0.028, 2.0)) / 0.0007)); // cheeks
  float e = length(vec2(ax - 0.044, (p.y - 0.012) * 1.7));
  c = mix(c, c * 0.62, 0.6 * (1.0 - smoothstep(0.014, 0.026 + px, e)));                                      // sockets
  c = mix(c, vec3(0.72, 0.7, 0.67), 1.0 - smoothstep(0.013, 0.013 + px, e));
  c = mix(c, vec3(0.03, 0.02, 0.016), 1.0 - smoothstep(0.0068, 0.0068 + px, e));
  c = mix(c, brow, 0.8 * line(p.y - 0.036 + ax * 0.05, 0.0035, px) * step(0.024, ax) * step(ax, 0.066));
  c = mix(c, c * vec3(0.72, 0.4, 0.38), line(p.y + 0.052 - ax * ax * 3.0, 0.0045, px) * (1.0 - smoothstep(0.026, 0.03, ax)));
  pH += 0.012 * exp(-(p.x * p.x / 0.00012 + pow(p.y + 0.012, 2.0) / 0.0004));                                 // nose
  return c;
}`;

// Each part sets the colour c, and pRough, pSkin, pMetal and pH (height of the surface detail in metres).
const DRAW = {
  // capsule, about -0.4 to 0.4 tall: tee, striped tee, open jacket, check shirt or hoodie, over the top of the trousers
  torso: `
    float style = pick(1.0), front = step(0.0, p.z), waist = -0.25 + 0.015 * pNoise(p * 9.0), neck = smoothstep(0.352, 0.356, p.y - 0.12 * p.z);
    vec3 inner = mix(vec3(0.62, 0.6, 0.56), vec3(0.05, 0.055, 0.065), step(0.6, pick(2.0)));
    if (style < 0.22) { c = mix(c, inner, smoothstep(0.4, 0.45, abs(fract(p.y * 9.0) - 0.5) * 2.0) * 0.85); }
    else if (style < 0.5) {
      float open = 0.035 + 0.05 * smoothstep(-0.1, 0.3, p.y);
      float in1 = front * (1.0 - smoothstep(open, open + px, abs(p.x)));
      pH += 0.007 * (1.0 - in1); c *= 1.0 - 0.45 * front * line(abs(p.x) - open - 0.012, 0.002, px);          // stitched edge
      c = mix(c, inner, in1);
      c *= 1.0 - 0.5 * front * line(abs(p.x) - 0.1, 0.035, px) * line(p.y + 0.1, 0.0025, px);                 // pockets
    } else if (style < 0.72) {
      float cx = smoothstep(0.42, 0.46, abs(fract(atan(p.x, p.z) * 2.7) - 0.5) * 1.6), cy = smoothstep(0.42, 0.46, abs(fract(p.y * 13.0) - 0.5) * 1.6);
      c *= 1.0 - 0.38 * cx - 0.38 * cy; c = mix(c, inner, 0.35 * cx * cy);
      c *= 1.0 - 0.4 * front * line(p.x - 0.014, 0.0018, px);
      c = mix(c, vec3(0.7), front * (1.0 - smoothstep(0.005, 0.005 + px, length(vec2(p.x, (fract(p.y * 11.0) - 0.5) / 11.0)))));
    } else {
      float pouch = front * line(p.y + 0.12, 0.065, px) * (1.0 - smoothstep(0.1 - 0.4 * (p.y + 0.12), 0.1 - 0.4 * (p.y + 0.12) + px, abs(p.x)));
      pH += 0.006 * pouch; c *= 1.0 - 0.12 * pouch;
      c = mix(c, vec3(0.55), front * line(abs(p.x) - 0.028, 0.0028, px) * step(0.14, p.y) * step(p.y, 0.31)); // drawstrings
      pH += 0.012 * smoothstep(0.24, 0.3, p.y);                                                              // the hood, gathered at the neck
    }
    c *= 1.0 - 0.3 * line(p.y - 0.12 * p.z - 0.335, 0.012, px);
    float trousers = 1.0 - smoothstep(waist, waist + px, p.y);
    c = mix(c, vTrim, trousers);
    float belt = line(p.y - waist + 0.018, 0.016, px) * step(0.35, pick(3.0));
    c = mix(c, vec3(0.05, 0.03, 0.018), belt); pRough = mix(pRough, 0.45, belt);
    float buckle = belt * front * (1.0 - smoothstep(0.02, 0.02 + px, abs(p.x))); c = mix(c, vec3(0.55, 0.5, 0.4), buckle); pMetal = buckle; pRough = mix(pRough, 0.3, buckle);
    pH += 0.006 * (1.0 - trousers);                                                                           // the hem hangs over the belt
    c = mix(c, vSkin, neck); pSkin = neck;`,
  // sphere of radius 0.13: hair in several cuts, and a face
  head: `
    float cut = pick(1.0), n = pNoise(p * vec3(60.0, 22.0, 60.0));
    float edge = mix(mix(-0.075, 0.0, smoothstep(0.02, -0.05, -abs(p.x) + 0.04)), 0.062 - 0.22 * abs(p.x) * step(0.5, pick(2.0)), smoothstep(0.0, 0.06, p.z));
    if (cut > 0.72) edge = mix(-0.13, edge, smoothstep(0.03, 0.07, p.z));                                      // long hair
    if (cut < 0.1) edge = mix(-0.03, 0.2, smoothstep(-0.05, 0.0, p.y));                                        // bald on top
    float hair = cut < 0.1 ? (1.0 - smoothstep(0.0, 0.03, p.z)) * line(p.y + 0.005, 0.035, px) : smoothstep(edge, edge + 0.006 + px, p.y + (n - 0.5) * 0.02);
    vec3 skin = face(c * (0.94 + 0.12 * pNoise(p * 40.0)), p, vTrim, px);
    float beard = step(0.78, pick(4.0)) * step(0.0, p.z) * smoothstep(-0.03, -0.045, p.y + (n - 0.5) * 0.015) * (1.0 - line(p.y + 0.052, 0.008, px) * step(abs(p.x), 0.028));
    skin = mix(skin, vTrim, beard * 0.85);
    c = mix(skin, vTrim * (0.65 + 0.7 * n), hair); pSkin = 1.0 - max(hair, beard);
    pRough = 0.55; pH += 0.003 * n * smoothstep(edge, edge + 0.03, p.y) * step(0.1, cut);`,
  // box hanging from the hip, 0 to -0.84: denim or cloth, with shoes; a few wear shorts
  leg: `
    float shorts = step(0.86, pick(5.0)) * smoothstep(-0.4, -0.4 - px, p.y);
    c *= 0.86 + 0.3 * smoothstep(0.25, 0.0, abs(p.y + 0.3)) * step(0.0, p.z);                                  // worn pale on the thigh
    c *= 1.0 - 0.35 * line(p.z, 0.0022, px) * step(0.5, abs(vObjN.x));                                         // side seam
    pH += 0.006 * sin(p.y * 70.0 + 5.0 * pNoise(p * 14.0)) * (smoothstep(0.12, 0.0, abs(p.y + 0.44)) + smoothstep(-0.62, -0.74, p.y));
    c = mix(c, vSkin, shorts); pSkin = shorts;
    float shoe = 1.0 - smoothstep(-0.752, -0.752 + px, p.y), sole = 1.0 - smoothstep(-0.815, -0.815 + px, p.y);
    c = mix(c, mix(vTrim, vec3(0.5, 0.48, 0.44), sole), shoe); pRough = mix(pRough, mix(0.42, 0.85, sole), shoe); pSkin *= 1.0 - shoe; pH += 0.008 * shoe;
    c = mix(c, vec3(0.55), 0.7 * shoe * (1.0 - sole) * step(0.5, vObjN.z) * step(abs(p.x), 0.028) * line(fract(p.y * 55.0) - 0.5, 0.16, px * 55.0));`,
  // box hanging from the shoulder, 0.02 to -0.58: long or short sleeves, then the bare arm and hand
  arm: `
    float style = pick(1.0), end = style > 0.22 && style < 0.5 || style > 0.72 || pick(6.0) > 0.7 ? -0.47 : -0.2;
    if (style >= 0.5 && style < 0.72) c *= 1.0 - 0.38 * smoothstep(0.42, 0.46, abs(fract(p.y * 13.0) - 0.5) * 1.6);
    float bare = 1.0 - smoothstep(end, end + px, p.y);
    c *= 1.0 - 0.3 * line(p.y - end - 0.018, 0.0025, px);
    pH += 0.005 * sin(p.y * 75.0 + 5.0 * pNoise(p * 14.0)) * smoothstep(0.12, 0.0, abs(p.y + 0.29)) * (1.0 - bare) + 0.006 * (1.0 - bare);
    vec3 skin = vSkin * (0.94 + 0.12 * pNoise(p * 40.0));
    skin *= 1.0 - 0.4 * step(p.y, -0.53) * line(fract(p.z * 34.0) - 0.5, 0.05, px * 34.0);                     // fingers
    c = mix(c, skin, bare); pSkin = bare;`,
  // soldiers: camouflage under a plate carrier with pouches and webbing
  armyTorso: `
    c = camo(p) * (0.8 + 2.2 * c);
    float vest = line(p.y - 0.02, 0.2, px), strap = step(0.2, p.y) * line(abs(p.x) - 0.1, 0.024, px);
    vec3 kit = vec3(0.1, 0.098, 0.062) * (0.85 + 0.3 * pNoise(p * 30.0));
    float web = line(fract(p.y * 22.0) - 0.5, 0.2, px * 22.0);
    vec2 cell = vec2(fract(p.x * 10.0 + 0.5) - 0.5, (p.y + 0.075) * 9.0);
    float pouch = step(0.0, p.z) * (1.0 - smoothstep(0.4, 0.4 + px * 10.0, max(abs(cell.x), abs(cell.y)))) * step(abs(p.x), 0.15);
    float gear = max(vest, strap);
    c = mix(c, kit * (1.0 - 0.28 * web * (1.0 - pouch)), gear); pH += 0.012 * gear + 0.014 * pouch;
    c *= 1.0 - 0.45 * pouch * line(cell.y - 0.18, 0.04, px * 10.0);                                           // pouch flaps
    float belt = line(p.y + 0.265, 0.022, px); c = mix(c, vec3(0.03, 0.032, 0.022), belt); pH += 0.006 * belt;
    float neck = smoothstep(0.38, 0.385, p.y); c = mix(c, vSkin, neck); pSkin = neck;`,
  armyHelmet: `
    c = camo(p * 1.3) * 1.15; pRough = 0.88;
    float band = line(p.y - 0.018, 0.012, px); c = mix(c, vec3(0.035, 0.036, 0.025), band); pH += 0.004 * band;
    float mount = step(0.1, p.z) * (1.0 - smoothstep(0.02, 0.02 + px, max(abs(p.x), abs(p.y - 0.07)))); c = mix(c, vec3(0.02), mount); pMetal = 0.6 * mount; pRough = mix(pRough, 0.4, mount);`,
  armyFace: `
    c = face(c * (0.94 + 0.12 * pNoise(p * 40.0)), p, vec3(0.03, 0.022, 0.016), px); pSkin = 1.0;
    float chin = line(abs(p.x) - 0.088, 0.008, px) + (1.0 - smoothstep(-0.075, -0.075 + px, p.y)); chin = min(1.0, chin);
    c = mix(c, vec3(0.05, 0.052, 0.035), chin); pSkin *= 1.0 - chin; pH += 0.003 * chin;`,
  armyLeg: `
    c = camo(p + 3.0) * (0.8 + 2.2 * c);
    pH += 0.006 * sin(p.y * 70.0 + 5.0 * pNoise(p * 14.0)) * smoothstep(-0.52, -0.64, p.y);
    float pocket = step(0.5, abs(vObjN.x)) * line(p.y + 0.24, 0.07, px) * line(p.z, 0.055, px); pH += 0.007 * pocket; c *= 1.0 - 0.35 * pocket * line(p.y + 0.2, 0.004, px);
    float pad = step(0.5, vObjN.z) * line(p.y + 0.43, 0.065, px) * line(p.x, 0.062, px); c = mix(c, vec3(0.045, 0.047, 0.035), pad); pRough = mix(pRough, 0.6, pad); pH += 0.012 * pad;
    float boot = 1.0 - smoothstep(-0.67, -0.67 + px, p.y), sole = 1.0 - smoothstep(-0.83, -0.83 + px, p.y);
    c = mix(c, mix(vec3(0.052, 0.038, 0.025), vec3(0.012), sole), boot); pRough = mix(pRough, 0.5, boot); pH += 0.006 * boot;
    c *= 1.0 - 0.5 * boot * step(0.5, vObjN.z) * step(abs(p.x), 0.03) * line(fract(p.y * 40.0) - 0.5, 0.14, px * 40.0);`,
  armyArm: `
    c = camo(p + 7.0) * (0.8 + 2.2 * c);
    pH += 0.005 * sin(p.y * 75.0 + 5.0 * pNoise(p * 14.0)) * smoothstep(0.12, 0.0, abs(p.y + 0.29));
    float patch1 = step(0.5, abs(vObjN.x)) * line(p.y + 0.1, 0.03, px) * line(p.z, 0.04, px); c = mix(c, vec3(0.03, 0.034, 0.02), patch1);
    float glove = 1.0 - smoothstep(-0.46, -0.46 + px, p.y); c = mix(c, vec3(0.04, 0.036, 0.028), glove); pRough = mix(pRough, 0.65, glove); pH += 0.004 * glove;`,
  armyRifle: `
    float poly = max(step(p.z, 0.02), line(p.z - 0.42, 0.13, px));
    c = mix(vec3(0.045, 0.047, 0.05), vec3(0.028, 0.027, 0.024), poly); pMetal = 0.85 * (1.0 - poly); pRough = mix(0.36, 0.7, poly);
    pH += 0.003 * poly * line(fract(p.z * 45.0) - 0.5, 0.25, px * 45.0); c *= 1.0 - 0.5 * line(p.z - 0.16, 0.05, px) * line(p.y, 0.02, px);`,
};

// The material for one part. Geometry must carry the attributes that dress() adds.
export function outfit(part) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, sheen: 1, sheenRoughness: 0.55, sheenColor: 0xffffff });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec3 aSkin; attribute vec3 aTrim; attribute float aLook;
        varying vec3 vObj; varying vec3 vObjN; flat varying vec3 vSkin; flat varying vec3 vTrim; flat varying float vLook;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vObjN = normal; vSkin = aSkin; vTrim = aTrim; vLook = aLook;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + PARS)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 p = vObj, c = diffuseColor.rgb; float px = max(length(fwidth(vObj)), 1e-5);
          ${DRAW[part]}
          float cloth = (1.0 - pSkin) * step(0.8, pRough);
          // folds, and the weave once you're close enough to see it
          c *= mix(1.0, 0.86 + 0.28 * pNoise(p * vec3(16.0, 7.0, 16.0) + vLook * 50.0), cloth);
          pH += cloth * 0.012 * pNoise(p * vec3(13.0, 6.0, 13.0) + vLook * 20.0);
          float near = cloth * (1.0 - smoothstep(0.0012, 0.004, px));
          if (near > 0.0) { float w = sin((p.x + p.z) * 1100.0) * sin(p.y * 1100.0); c *= 1.0 + 0.16 * w * near; pH += 0.0003 * w * near; }
          diffuseColor.rgb = c;
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(pRough, 0.5, pSkin);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = pMetal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1);
          vec3 slope = sign(dt) * (dFdx(pH) * r1 + dFdy(pH) * r2) / max(abs(dt), 1e-12);
          normal = normalize(normal - slope * min(1.0, 0.9 / max(length(slope), 1e-5)));
        }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        // cloth catches a soft light at its edges; on skin that light is warm, as if some of it came through
        material.sheenColor = mix((diffuseColor.rgb * 0.5 + 0.02) * step(0.8, pRough), vec3(0.2, 0.06, 0.03) * (0.4 + diffuseColor.r), pSkin);`);
  };
  m.customProgramCacheKey = () => 'outfit-' + part;
  return m;
}

// Give an instanced geometry its per-person attributes. per = instances per person (2 for limbs);
// who(i) returns { skin, trim, look } for person i.
const _c = new THREE.Color();
export function dress(geo, people, per, who) {
  const n = people * per, skin = new Float32Array(n * 3), trim = new Float32Array(n * 3), look = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const w = who(Math.floor(i / per));
    _c.set(w.skin).toArray(skin, i * 3); _c.set(w.trim).toArray(trim, i * 3); look[i] = w.look;
  }
  geo.setAttribute('aSkin', new THREE.InstancedBufferAttribute(skin, 3)); geo.setAttribute('aTrim', new THREE.InstancedBufferAttribute(trim, 3));
  geo.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 1));
  return geo;
}
