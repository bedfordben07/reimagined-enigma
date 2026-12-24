// THE OTHER DIMENSIONS, shared parts: the two skies, black stone with light in its cracks, crystal, and the
// portals you look through. The skies are written once here and used three times: overhead, mirrored in the
// Umbral Reach's glass floor, and seen through a portal before you step into it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { detailTex } from './land.js?v=1798107675';
import { rng } from './textures.js?v=1798107675';

export const realmTime = { value: 0 };

const NOISE = `
float rh1(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float rn3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(rh1(i), rh1(i + vec3(1,0,0)), f.x), mix(rh1(i + vec3(0,1,0)), rh1(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(rh1(i + vec3(0,0,1)), rh1(i + vec3(1,0,1)), f.x), mix(rh1(i + vec3(0,1,1)), rh1(i + vec3(1,1,1)), f.x), f.y), f.z); }
// round stars of many sizes, on the faces of a cube round you
vec3 stars(vec3 d, float n, float share) {
  vec3 a = abs(d); float m = max(a.x, max(a.y, a.z)); vec2 uv = (m == a.x ? d.yz : m == a.y ? d.xz : d.xy) / m * n; float face = m == a.x ? 1.0 : m == a.y ? 2.0 : 3.0;
  vec3 id = vec3(floor(uv), face * 17.0 + step(0.0, dot(d, vec3(1.0)))); float h = rh1(id + 0.5); if (h > share) return vec3(0.0);
  vec2 o = vec2(rh1(id + 3.1), rh1(id + 7.7)) * 0.6 + 0.2; float s = length(fract(uv) - o), b = pow(rh1(id + 11.3), 6.0);
  return mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.86, 0.7), rh1(id + 5.0)) * (0.25 + 2.5 * b) * smoothstep(0.09 + 0.12 * b, 0.0, s);
}`;

// The Sanctum's: a green maelstrom turning round a dead star behind the throne
const SANCTUM = `
vec3 sanctumSky(vec3 d, float t, float fine) {
  vec3 ax = normalize(vec3(0.0, 0.5, -1.0)), ux = normalize(cross(vec3(0.0, 1.0, 0.0), ax)), uy = cross(ax, ux);
  float c = clamp(dot(d, ax), -1.0, 1.0), th = acos(c), sn = sin(th), ph = atan(dot(d, uy), dot(d, ux));
  float w = ph + 1.5 / (th + 0.22) - t * 0.035;                       // everything winds in towards the star
  vec3 q = (ux * cos(w) + uy * sin(w)) * sn + ax * c;
  float f1 = rn3(q * 2.4 + 4.0), f2 = rn3(q * vec3(5.5) + f1 * 1.8), f3 = rn3(q * 13.0 + f2 * 1.5), f = f1 * 0.5 + f2 * 0.32 + f3 * 0.18;
  float cloud = smoothstep(0.4, 0.8, f), thread = pow(1.0 - abs(f2 * 2.0 - 1.0), 7.0) * smoothstep(0.35, 0.65, f1);
  vec3 col = mix(vec3(0.003, 0.009, 0.011), vec3(0.005, 0.045, 0.034), cloud);
  col += vec3(0.02, 0.2, 0.1) * pow(cloud, 3.0) * (0.35 + 0.65 * f3);
  col += vec3(0.02, 0.13, 0.08) * thread * (0.35 + f3);
  col += vec3(0.2, 0.16, 0.05) * pow(cloud, 2.0) * exp(-th * 2.6) * (0.3 + 1.2 * f3);                       // gold where it burns hottest
  float flash = pow(rn3(vec3(t * 1.7, floor(f1 * 5.0) * 9.0, 1.0)), 16.0); col += vec3(0.12, 0.7, 0.4) * flash * cloud * f2;     // lightning deep inside
  if (fine > 0.5) col += stars(d, 46.0, 0.3) * (1.0 - cloud) * smoothstep(0.16, 0.3, th);
  // the dead star: a black disc, a thin ring of bent light, and the glowing band falling into it
  float e = th / 0.17; vec2 dp = vec2(dot(d, ux), dot(d, uy)) / 0.17; float band = length(vec2(dp.x + dp.y * 0.25, (dp.y - dp.x * 0.25) * 5.0));
  float run = rn3(vec3(w * 3.0, th * 40.0, t * 0.4));
  float ringb = smoothstep(3.0, 1.35, band) * smoothstep(0.95, 1.25, band) * (0.45 + 0.9 * run);
  col = mix(col, vec3(0.0), smoothstep(1.02, 0.96, e));
  if (c > 0.0) { float front = step(dp.y - dp.x * 0.25, 0.0); col += vec3(0.5, 0.72, 0.3) * ringb * max(front, smoothstep(0.98, 1.04, e)); }
  col += vec3(0.5, 1.1, 0.6) * exp(-pow((e - 1.035) / 0.022, 2.0)) + vec3(0.016, 0.09, 0.046) * exp(-max(0.0, e - 1.0) * 1.3) * step(1.0, e);
  return mix(col, vec3(0.002, 0.008, 0.009) + vec3(0.01, 0.07, 0.045) * cloud, smoothstep(0.05, -0.55, d.y));         // the void below
}`;

// The Umbral Reach's: a black sun, a ringed world and torn violet cloud
const REACH = `
const vec3 R_SUN = vec3(-0.4933, 0.4144, 0.7650);
const vec3 R_PLANET = vec3(0.5506, 0.3203, -0.7709);
vec3 reachSky(vec3 d, float t, float fine) {
  float y = d.y;
  vec3 c = mix(vec3(0.13, 0.026, 0.07), vec3(0.026, 0.008, 0.058), smoothstep(-0.02, 0.2, y)); c = mix(c, vec3(0.004, 0.003, 0.016), smoothstep(0.16, 0.8, y));
  c += vec3(0.5, 0.17, 0.13) * exp(-abs(y) * 20.0) * 0.45;                                                              // embers along the horizon
  float n1 = rn3(d * 2.6 + vec3(t * 0.012, 0.0, 0.0)), n2 = rn3(d * 6.5 + n1 * 2.2), n3 = fine > 0.5 ? rn3(d * 17.0 + n2 * 2.0) : 0.5, f = n1 * 0.5 + n2 * 0.33 + n3 * 0.17;
  float neb = smoothstep(0.45, 0.8, f) * smoothstep(-0.02, 0.22, y);
  c += (vec3(0.045, 0.01, 0.12) * neb + vec3(0.24, 0.05, 0.2) * pow(neb, 4.0)) * (0.35 + 0.9 * n3);
  c *= 1.0 - 0.6 * smoothstep(0.52, 0.4, n2) * smoothstep(0.3, 0.6, n1);                                                // dust lanes
  if (fine > 0.5) {
    c += stars(d, 60.0, 0.34) * smoothstep(0.03, 0.35, y) * (1.0 - 0.7 * neb);
    // curtains of cold light, combed into rays
    float az = atan(d.x, d.z), fold = az * 3.0 + rn3(vec3(az * 2.0, t * 0.04, 2.0)) * 3.0, cur = pow(0.5 + 0.5 * sin(fold), 12.0), rays = 0.45 + 0.55 * rn3(vec3(az * 60.0, t * 0.25, 1.0));
    c += mix(vec3(0.05, 0.75, 0.62), vec3(0.4, 0.15, 0.9), smoothstep(0.2, 0.6, y)) * cur * rays * smoothstep(0.1, 0.2, y) * smoothstep(0.7, 0.25, y) * 0.55;
  }
  // the black sun and its streamers
  float sd = acos(clamp(dot(d, R_SUN), -1.0, 1.0));
  if (sd < 0.6) {
    vec3 sx = normalize(cross(R_SUN, vec3(0.0, 1.0, 0.0))), sy = cross(sx, R_SUN); float sa = atan(dot(d, sy), dot(d, sx));
    float st = 0.35 + 0.65 * pow(rn3(vec3(cos(sa) * 3.0, sin(sa) * 3.0, t * 0.05)), 2.0) * 1.8;
    c += vec3(0.95, 0.72, 1.35) * (exp(-max(0.0, sd - 0.065) * 60.0) * 1.7 + exp(-max(0.0, sd - 0.065) * 11.0) * 0.4 * st);
    c *= smoothstep(0.0625, 0.0655, sd);
  }
  // the ringed world: storm bands, a night side, its shadow on the rings and theirs on it
  const float pr = 0.31; vec3 px = normalize(cross(R_PLANET, vec3(0.2, 1.0, 0.1))), py = cross(px, R_PLANET);
  float fr = dot(d, R_PLANET);
  if (fr > 0.6) {
    vec2 q = vec2(dot(d, px), dot(d, py)) / fr / pr; float r = length(q); vec3 L = normalize(vec3(-0.72, 0.42, 0.42));
    vec2 rq = vec2(q.x, q.y * 4.4); float rr = length(rq), grain = rn3(vec3(rr * 46.0, 0.0, 3.0));
    float rk = smoothstep(1.28, 1.33, rr) * smoothstep(2.2, 2.12, rr) * (0.25 + 0.75 * grain) * (1.0 - 0.85 * smoothstep(0.03, 0.0, abs(rr - 1.82))) * (0.75 + 0.25 * sin(rr * 21.0));
    vec3 rc = mix(vec3(0.55, 0.36, 0.5), vec3(0.8, 0.66, 0.72), grain);
    float shade = smoothstep(0.85, 1.12, length(q - dot(q, normalize(L.xy)) * normalize(L.xy)) + smoothstep(-0.5, 0.3, dot(q, L.xy)) * 1.4); rc *= 0.05 + 0.6 * shade;
    if (q.y >= 0.0) c = mix(c, rc, rk * 0.8);
    if (r < 1.03) {
      vec3 N = vec3(q, sqrt(max(0.0, 1.0 - r * r))); float lon = atan(N.x, N.z), lat = N.y + 0.06 * (rn3(vec3(lon * 3.0 + t * 0.01, N.y * 9.0, 0.0)) - 0.5);
      float swirl = rn3(vec3(lon * 5.0 + t * 0.012, lat * 26.0, 5.0)), band = 0.5 + 0.5 * sin(lat * 23.0 + swirl * 2.6);
      vec3 pc = mix(mix(vec3(0.13, 0.035, 0.16), vec3(0.55, 0.25, 0.36), band), vec3(0.78, 0.55, 0.5), smoothstep(0.6, 0.95, swirl) * 0.6);
      float day = smoothstep(-0.12, 0.65, dot(N, L)); pc *= 0.01 + 0.62 * day;
      pc *= 1.0 - 0.6 * smoothstep(0.09, 0.03, abs(N.y + 0.2 - 0.06 * N.x)) * day;                                     // the rings' shadow
      pc += vec3(0.42, 0.2, 0.75) * pow(1.0 - N.z, 3.0) * (0.12 + 0.9 * day);
      c = mix(c, pc, smoothstep(1.006, 0.994, r));
    }
    c += vec3(0.3, 0.13, 0.55) * exp(-max(0.0, r - 1.0) * 9.0) * step(1.0, r) * (0.15 + 0.5 * smoothstep(-0.5, 0.8, dot(normalize(q), normalize(L.xy))));
    if (q.y < 0.0) c = mix(c, rc, rk * 0.85);
  }
  return c;
}`;

const SKY = { sanctum: ['sanctumSky', SANCTUM], reach: ['reachSky', REACH] };
const DOME = 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
export function skyDome(kind, radius) {
  const [fn, src] = SKY[kind];
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), new THREE.ShaderMaterial({ uniforms: { uTime: realmTime }, vertexShader: DOME, fragmentShader: `uniform float uTime; varying vec3 vP;${NOISE}${src} void main() { gl_FragColor = vec4(${fn}(normalize(vP), uTime, 1.0), 1.0); }`, side: THREE.BackSide, depthWrite: kind === 'sanctum', fog: false })); // the Sanctum's dome also hides the town far below it
  m.renderOrder = -5; m.frustumCulled = false; return m;
}

// ---------------------------------------------------------------- stone
const v3 = (hex, k = 1) => { const c = new THREE.Color(hex).multiplyScalar(k); return new THREE.Vector3(c.r, c.g, c.b); };
const WORLD = `
  #ifdef USE_INSTANCING
    vWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; vWn = normalize(mat3(modelMatrix * instanceMatrix) * objectNormal);
  #else
    vWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);
  #endif
  if (vWp.z > 20000.0) vWp.z -= 40000.0; // the Reach is 40 km out: bring it back to where floats are fine enough for texture
`;
const BUMP = `
  vec3 rBump(vec3 pos, vec3 N, float h) { vec3 sx = dFdx(pos), sy = dFdy(pos), r1 = cross(sy, N), r2 = cross(N, sx); float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * N - g); }`;
// Black stone: rough and layered, with light shining out of some of its cracks.
// carved: 0 for living rock, 1 for worked stone. paved: geometry with an `aPave` attribute (centre x, z and radius of the round floor each point belongs to) gets
// flagstones in rings on its flat tops, with inlaid circles of glowing script.
export function stone({ color = 0x16181a, glow = 0x30ff80, power = 1, veins = 1, scale = 9, roughness = 0.7, metalness = 0.15, paved = false, carved = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 0.7 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tRock: { value: detailTex() }, uGlow: { value: v3(glow, power) }, uVeins: { value: veins }, uSc: { value: scale }, uCarved: { value: carved }, uTime: realmTime });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; varying vec3 vWn; ${paved ? 'attribute vec3 aPave; varying vec3 vPave;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${WORLD} ${paved ? 'vPave = aPave;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWp; varying vec3 vWn; uniform sampler2D tRock; uniform vec3 uGlow; uniform float uVeins; uniform float uSc; uniform float uCarved; uniform float uTime; ${paved ? 'varying vec3 vPave;' : ''}
        float sH, sLit; ${BUMP}
        float sh2(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        vec4 sTri(vec3 p, vec3 w) { return texture2D(tRock, p.zy) * w.x + texture2D(tRock, p.xz) * w.y + texture2D(tRock, p.xy) * w.z; }
        float sSeg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / max(dot(e, e), 1e-4), 0.0, 1.0)); }
        // one letter of a script nobody taught you: a stem and three strokes between the points of a 3 by 4 grid
        float letter(vec2 u, float id) {
          float d = sSeg(u, vec2(0.5, 0.12), vec2(0.5, 0.88));
          for (int i = 0; i < 3; i++) { float k = id * 7.3 + float(i) * 3.7; vec2 a = floor(vec2(sh2(vec2(k, 1.0)) * 3.0, sh2(vec2(k, 2.0)) * 4.0)) / vec2(2.0, 3.0), b = floor(vec2(sh2(vec2(k, 3.0)) * 3.0, sh2(vec2(k, 4.0)) * 4.0)) / vec2(2.0, 3.0); d = min(d, sSeg(u, a * 0.64 + 0.18, b * 0.76 + 0.12)); }
          return d;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 sw = pow(abs(normalize(vWn)), vec3(4.0)); sw /= sw.x + sw.y + sw.z; float sd = length(vViewPosition), nearK = exp(-sd / 45.0);
        vec4 s1 = sTri(vWp / uSc, sw), s2 = sTri(vWp / (uSc * 0.23) + 0.3, sw), s0 = sTri(vWp / (uSc * 5.3), sw);
        sH = (s1.r * 0.35 + s1.b * -0.16 + s2.g * 0.05 * nearK) * (1.0 - 0.88 * uCarved); float layer = 0.5 + 0.5 * sin(vWp.y * 1.9 + s1.r * 7.0);
        float side = 1.0 - smoothstep(0.5, 0.9, abs(vWn.y)); side *= 1.0 - uCarved; sH += layer * 0.12 * side;
        diffuseColor.rgb *= (0.35 + 1.3 * s1.r) * (0.75 + 0.5 * s2.g) * mix(1.0, 0.6 + 0.8 * layer, side * 0.6);
        float beat = 0.65 + 0.35 * sin(uTime * 0.9 + s0.r * 20.0);
        sLit = uVeins * smoothstep(0.86, 0.99, s1.b) * smoothstep(0.52, 0.66, s0.r + s0.g * 0.12) * beat;
        ${paved ? `
        if (vWn.y > 0.8 && vPave.z > 0.0) {
          vec2 fp = vWp.xz - vPave.xy; float R = vPave.z, r = length(fp), a = atan(fp.y, fp.x) / 6.2831853 + 0.5, big = step(12.0, R);
          float wide = mix(1.1, 2.1, big), row = floor((R - r) / wide), rm = R - (row + 0.5) * wide, cnt = max(3.0, floor(6.2831853 * max(rm, 0.6) / (wide * 1.35)));
          float ca = a * cnt + 0.5 * mod(row, 2.0), id = sh2(vec2(floor(ca) + row * 31.0, R)); vec2 f = vec2(fract(ca), fract((R - r) / wide));
          vec2 ed = min(f, 1.0 - f) * vec2(6.2831853 * r / cnt, wide); float gap = min(ed.x, ed.y), aa = max(0.02, fwidth(r) * 1.5);
          float joint = smoothstep(0.035 + aa, 0.035, gap) * exp(-sd / 90.0);
          diffuseColor.rgb = ${'diffuse'} * (0.55 + 0.9 * id) * (0.7 + 0.6 * s1.r) * (0.85 + 0.3 * s2.g) * (1.0 - 0.8 * joint);
          sH = s1.r * 0.02 + s2.g * 0.012 * nearK + smoothstep(0.0, 0.14, gap) * 0.07 + id * 0.02; sLit *= 0.6 * step(0.8, id);
          // the inlay: script between two bright lines round the rim, and on the great floor a second circle and a star
          float w0 = mix(0.35, 0.95, big), rim = R - mix(0.4, 1.3, big), line = smoothstep(0.05 + aa, 0.05, abs(r - rim)) + smoothstep(0.05 + aa, 0.05, abs(r - rim + w0));
          float n = floor(6.2831853 * rim / (w0 * 0.85)), la = a * n; vec2 lu = vec2(fract(la), (r - rim + w0) / w0);
          float ink = lu.y > 0.0 && lu.y < 1.0 ? smoothstep(0.07 + aa, 0.05, letter(lu, floor(la) + R)) * step(3.0, R) : 0.0;
          float wave = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(a * 12.566 - uTime * 0.8), 3.0);
          if (R > 25.0) {
            float n2 = 44.0, la2 = a * n2 - uTime * 0.12; vec2 l2 = vec2(fract(la2), (r - 10.0) / 1.5); line += smoothstep(0.05 + aa, 0.05, abs(r - 10.0)) + smoothstep(0.05 + aa, 0.05, abs(r - 11.5));
            if (l2.y > 0.0 && l2.y < 1.0) ink += smoothstep(0.07 + aa, 0.05, letter(l2, floor(la2)));
            float star = 9.0; for (int i = 0; i < 7; i++) { float q0 = float(i) * 6.2831853 / 7.0 + 1.5708, q1 = q0 + 6.2831853 * 3.0 / 7.0; star = min(star, sSeg(fp, vec2(cos(q0), sin(q0)) * 10.0, vec2(cos(q1), sin(q1)) * 10.0)); }
            line += smoothstep(0.045 + aa, 0.045, star) * 0.8;
          }
          sLit += (line * 0.55 + ink * 0.8) * wave * 0.8; diffuseColor.rgb *= 1.0 - 0.7 * min(1.0, line + ink); sH -= min(1.0, line + ink) * 0.03;
        }` : ''}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (s1.g - 0.5) * 0.5, 0.12, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = rBump(-vViewPosition, normal, sH * exp(-sd / 260.0));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uGlow * sLit;');
  };
  m.customProgramCacheKey = () => 'realmstone' + paved;
  return m;
}

// ---------------------------------------------------------------- crystal
// Solid to the depth buffer, but shaded as if you could see into it: fractures shift behind the surface as you
// move, the roots are dark and the tips burn. Needs crystalGeometry's `aTip` (0 root to 1 tip); anything else glows evenly.
export function crystal({ deep = 0x1a0838, bright = 0x9a50ff, odd = 0x2ab8ff, rim = 0xd8b8ff, power = 1, roughness = 0.14 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: deep, roughness, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.2, flatShading: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tRock: { value: detailTex() }, uBright: { value: v3(bright) }, uOdd: { value: v3(odd) }, uRim: { value: v3(rim) }, uPow: { value: power }, uTime: realmTime });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTip; varying float vTip; varying vec3 vWp; varying vec3 vWn; varying float vId; varying float vSz;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${WORLD}\nvTip = aTip;
        #ifdef USE_INSTANCING
          vId = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.271); vSz = length(modelMatrix[1].xyz) * length(instanceMatrix[1].xyz);
        #else
          vId = 0.0; vSz = length(modelMatrix[1].xyz);
        #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTip; varying vec3 vWp; varying vec3 vWn; varying float vId; varying float vSz; uniform sampler2D tRock; uniform vec3 uBright; uniform vec3 uOdd; uniform vec3 uRim; uniform float uPow; uniform float uTime;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 cV = inverseTransformDirection(normalize(-vViewPosition), viewMatrix), cN = inverseTransformDirection(normal, viewMatrix); float face = abs(dot(cV, cN)), size = clamp(vSz * 0.055, 0.02, 2.5);
        vec3 cw = abs(cN); cw = cw / (cw.x + cw.y + cw.z); vec3 in1 = vWp + refract(cV, faceforward(cN, cV, cN), 0.62) * 1.3 * size;
        #define CTRI(p) (texture2D(tRock, (p).zy) * cw.x + texture2D(tRock, (p).xz) * cw.y + texture2D(tRock, (p).xy) * cw.z)
        vec4 k1 = CTRI(in1 / (9.0 * size)), k2 = CTRI(vWp / (5.0 * size) + 0.4);
        float crack = smoothstep(0.72, 0.97, k1.b), veil = smoothstep(0.42, 0.72, k1.r), tip = vTip * vTip;
        vec3 hue = mix(uBright, uOdd, step(0.86, vId));
        float pulse = 0.85 + 0.15 * sin(uTime * 1.1 + vId * 40.0 - vTip * 3.0);
        totalEmissiveRadiance += uPow * pulse * (hue * (0.015 + 0.42 * tip * vTip + 0.22 * veil * (0.12 + tip) + 0.9 * crack * (0.12 + 0.88 * vTip)) + uRim * (0.4 * pow(1.0 - face, 4.0) + 0.05 * k2.b));`);
  };
  m.customProgramCacheKey = () => 'realmcrystal';
  return m;
}
// One crystal from the origin up +y, `h` tall and about `w` thick: six uneven sides that swell, then an off-centre point
function shard(w, h, r) {
  const sides = 6, rows = [[0, 0.72], [0.35 + r() * 0.2, 1], [0.76 + r() * 0.1, 0.86]], pts = [], out = [], tips = [];
  const rad = Array.from({ length: sides }, () => 0.8 + r() * 0.4), top = [(r() - 0.5) * w * 0.7, h, (r() - 0.5) * w * 0.7];
  for (const [v, k] of rows) for (let i = 0; i < sides; i++) { const a = (i + 0.1) / sides * Math.PI * 2; pts.push([Math.cos(a) * w * k * rad[i], v * h * (v > 0.6 ? 0.94 + rad[i] * 0.08 : 1), Math.sin(a) * w * k * rad[i]]); }
  const tri = (...q) => { for (const p of q) { out.push(...p); tips.push(Math.max(0, p[1] / h)); } };
  for (let j = 0; j < 2; j++) for (let i = 0; i < sides; i++) { const a = pts[j * sides + i], b = pts[j * sides + (i + 1) % sides], c = pts[j * sides + sides + i], d = pts[j * sides + sides + (i + 1) % sides]; tri(a, c, b); tri(b, c, d); }
  for (let i = 0; i < sides; i++) tri(pts[2 * sides + i], top, pts[2 * sides + (i + 1) % sides]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); g.setAttribute('aTip', new THREE.Float32BufferAttribute(tips, 1)); g.computeVertexNormals(); return g;
}
// A cluster: one great crystal and `n` smaller ones leaning out of its foot. About 1 tall and 0.16 thick.
export function crystalGeometry(seed, n = 6) {
  const r = rng(seed * 7919 + 13), list = [shard(0.13, 1, r)];
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r(), h = 0.25 + r() * 0.45, g = shard(0.045 + h * 0.08, h, r); g.rotateZ(-(0.25 + r() * 0.5)); g.rotateY(-a); g.translate(Math.cos(a) * 0.08, -0.03, Math.sin(a) * 0.08); list.push(g); }
  return mergeGeometries(list);
}

// ---------------------------------------------------------------- portals
// A hole in the air: through it is the real sky and ground of the other side, bent and stirred towards the rim.
// to: 'sanctum', 'reach' or 'town'. night: { value } 0..1, for the look of the town.
const NIGHT0 = { value: 0 };
export function portalMaterial(to, { rim, spin = 1, night = NIGHT0 }) {
  const far = { sanctum: 'sanctumSky(d, uTime, 0.0) * 1.5 + vec3(0.004, 0.02, 0.012)', reach: '(d.y > 0.0 ? reachSky(d, uTime, 0.0) : reachSky(d * vec3(1.0, -1.0, 1.0), uTime, 0.0) * 0.3)', town: 'mix(d.y > 0.0 ? mix(vec3(0.5, 0.56, 0.6), vec3(0.1, 0.24, 0.5), sqrt(d.y)) : mix(vec3(0.2, 0.24, 0.16), vec3(0.06, 0.09, 0.03), min(1.0, -d.y * 3.0)), vec3(0.012, 0.018, 0.04), uNight)' }[to];
  return new THREE.ShaderMaterial({
    uniforms: { uTime: realmTime, uOpen: { value: 0 }, uRim: { value: rim }, uNight: night }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying vec3 vW; varying vec3 vX; varying vec3 vY; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vX = normalize(modelMatrix[0].xyz); vY = normalize(modelMatrix[1].xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime; uniform float uOpen; uniform float uNight; uniform vec3 uRim; varying vec2 vUv; varying vec3 vW; varying vec3 vX; varying vec3 vY;${NOISE}${to === 'town' ? '' : SKY[to][1]}
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
        float a = atan(p.y, p.x), sp = a + ${spin.toFixed(1)} * (uTime * 1.3 + 2.2 / (r + 0.3)); vec3 c0 = vec3(cos(sp), sin(sp), 0.0);
        float s1 = rn3(c0 * 2.2 + vec3(0.0, 0.0, r * 5.0 - uTime * 1.6)), s2 = rn3(c0 * 6.0 + vec3(0.0, 0.0, r * 11.0 - uTime * 2.6)), s = s1 * 0.6 + s2 * 0.4;
        float lens = pow(r, 5.0) * 1.3 + 0.05 * (s - 0.5); vec3 d = normalize(normalize(vW - cameraPosition) + (vX * p.x + vY * p.y) * lens);
        vec3 c = ${far};
        float edge = smoothstep(0.5, 1.0, r + (s - 0.5) * 0.55);
        c = mix(c, uRim * (0.05 + 0.5 * s * s), edge * 0.85); c += uRim * (0.7 * smoothstep(0.9, 1.0, r) + 0.9 * pow(s2, 5.0) * smoothstep(0.35, 0.9, r));
        gl_FragColor = vec4(c, uOpen);
      }`,
  });
}
// The arcs of energy round a portal's mouth, licking outwards. Lies in the xy plane, `r` the portal's radius.
export function portalFringe(r, rim) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.96, r * 1.5, 72, 1), new THREE.ShaderMaterial({
    uniforms: { uTime: realmTime, uOpen: { value: 0 }, uRim: { value: rim }, uR: { value: r } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform float uOpen; uniform float uR; uniform vec3 uRim; varying vec2 vP;${NOISE}
      void main() { float r = length(vP) / uR, a = atan(vP.y, vP.x), h = (r - 0.97) / 0.5; vec3 q = vec3(cos(a + h * 0.8), sin(a + h * 0.8), 0.0);
        float n = rn3(q * 4.0 + vec3(0.0, 0.0, uTime * 1.5 - h * 2.0)) * 0.6 + rn3(q * 13.0 + vec3(0.0, 0.0, uTime * 3.0 - h * 3.0)) * 0.4;
        float k = smoothstep(h, h + 0.25, n * 1.15 - 0.1) * smoothstep(1.0, 0.3, h); gl_FragColor = vec4(uRim * k * uOpen * (0.22 + 0.7 * exp(-h * 8.0)), 1.0); }`,
  }));
  m.userData.noOutline = true; return m;
}

// The Reach's floor: black glass broken into plates. Each lies at its own slight angle, so the sky comes back in
// pieces, and light runs outward along the breaks from the throne.
export function glassFloor(throne) {
  const m = new THREE.MeshStandardMaterial({ color: 0x0b0812, roughness: 0.95, metalness: 0, envMapIntensity: 0.3 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tRock: { value: detailTex() }, uTime: realmTime, uThrone: { value: throne } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform vec3 uThrone;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz - uThrone;'); // from the throne
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWp; uniform sampler2D tRock; uniform float uTime; uniform vec3 uThrone;${NOISE}${REACH}
        vec2 gh(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
        // distance to the nearest break, and which plate this is
        vec3 plates(vec2 x) { vec2 n = floor(x), f = fract(x), mg, mr, id; float md = 8.0;
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), r = g + gh(n + g) - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; id = n + g; } }
          md = 8.0; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = mg + vec2(float(i), float(j)), r = g + gh(n + g) - f; if (dot(mr - r, mr - r) > 1e-4) md = min(md, dot(0.5 * (mr + r), normalize(r - mr))); }
          return vec3(md, gh(id + 71.0)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec2 gp = vWp.xz; float gd = length(vViewPosition), foot = max(length(dFdx(gp)), length(dFdy(gp)));
        vec4 w1 = texture2D(tRock, gp / 61.0), w2 = texture2D(tRock, gp / 7.0); vec2 warp = (texture2D(tRock, gp / 260.0).rg - 0.5) * 14.0;
        vec3 big = plates((gp + warp) / 21.0), small = plates((gp + warp * 0.6) / 5.2 + 40.0); float broken = smoothstep(0.52, 0.6, w1.r + 0.1 * (w1.g - 0.5));
        float dB = big.x * 21.0, dS = small.x * 5.2, calm = 1.0 / (1.0 + foot * 1.2);
        vec2 tilt = ((big.yz - 0.5) * 0.05 + (small.yz - 0.5) * 0.09 * broken * calm + (w2.rg - 0.5) * 0.022 * calm) * exp(-gd / 420.0);
        float lipB = smoothstep(0.55, 0.0, dB), lipS = smoothstep(0.25, 0.0, dS) * broken; vec3 gN = normalize(vec3(tilt.x, 1.0, tilt.y));
        vec3 gV = normalize(vWp - (cameraPosition - uThrone)), gR = reflect(gV, gN); gR.y = abs(gR.y) + 0.004;
        float fres = 0.05 + 0.95 * pow(1.0 - max(0.0, dot(-gV, gN)), 5.0), mirror = min(0.6, 0.1 + fres) * mix(1.0, 0.4, smoothstep(150.0, 1500.0, gd)) * (1.0 - 0.45 * w2.g * calm) * (0.75 + 0.5 * big.y);
        vec3 g = reachSky(normalize(gR), uTime, 0.0) * mirror * (1.0 - 0.85 * max(lipB, lipS));
        // light in the breaks: pulses run out from the throne, and it is stronger near it
        float td = length(gp), run = pow(0.5 + 0.5 * sin(td * 0.045 - uTime * 1.5 + w1.r * 5.0), 6.0), heat = 0.22 + 0.9 * exp(-td / 170.0) + 1.1 * run;
        float wB = max(0.06, foot * 0.6), wS = max(0.04, foot * 0.6), lineB = smoothstep(wB * 2.0, 0.0, dB) * min(1.0, 0.16 / wB), lineS = smoothstep(wS * 2.0, 0.0, dS) * min(1.0, 0.07 / wS) * broken;
        vec3 hot = mix(vec3(0.42, 0.1, 1.15), vec3(1.0, 0.45, 1.5), run);
        g += hot * heat * (lineB * 1.5 + lineS * 0.8 + 0.1 * exp(-dB * 1.1) * calm);
        totalEmissiveRadiance += g;`);
  };
  m.customProgramCacheKey = () => 'reachfloor';
  return m;
}

// pack geometries that share a material into one (positions, normals and whatever extra attributes they all carry)
export function fuse(list) {
  const flat = list.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; });
  return mergeGeometries(flat);
}
export { mergeGeometries };
