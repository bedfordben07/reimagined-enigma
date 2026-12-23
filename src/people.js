// What people wear and how they move: clothing, skin and poses for the townspeople (crowd.js) and soldiers (army.js).
// A troupe is everyone who shares one wardrobe. They are drawn in two calls, one for the detailed figures near the
// camera and one for the light ones farther off (the shapes are in figure.js). Two small textures hold the rest: one
// says who each person is (colours, clothes, build), the other where their bones are this frame. The material draws the
// cloth, seams, faces and kit from each part's own shape, so nobody needs image textures.
import * as THREE from 'three';
import { figure, BONES, JOINT, PART, FEATURE } from './figure.js?v=1798068434';

const WHO = 8; // texels per person in the first texture
const VERT = `
attribute vec3 aObj; attribute vec4 aTag; attribute float aPart; attribute float aId;
uniform highp sampler2D uWho; uniform highp sampler2D uBones;
varying vec3 vObj; flat varying vec2 vWho; vec3 fPos; mat3 fTurn;
vec4 who(int k) { return texelFetch(uWho, ivec2(k, int(aId + 0.5)), 0); }
void bone(float b, float w, inout vec4 r0, inout vec4 r1, inout vec4 r2) {
  int x = int(b + 0.5) * 3, y = int(aId + 0.5);
  r0 += texelFetch(uBones, ivec2(x, y), 0) * w; r1 += texelFetch(uBones, ivec2(x + 1, y), 0) * w; r2 += texelFetch(uBones, ivec2(x + 2, y), 0) * w;
}
float bump(float x, float w) { return exp(-x * x / (w * w)); }
void figureVertex() {
  int part = int(aPart + 0.5), feat = int(aTag.w + 0.5);
  fTurn = mat3(1.0); fPos = vec3(0.0);
  if (feat > 0 && ((int(who(4).w + 0.5) >> feat) & 1) == 0) return; // not wearing this: folded away to nothing
  vec4 build = who(5), more = who(6); vec3 p = position, o = aObj; float y = p.y;
  if (part == ${PART.leg} || part == ${PART.arm}) {
    // sleeves and trouser legs hang loose; past their ends the bare limb is slimmer
    float end = part == ${PART.leg} ? who(2).w : who(3).w, bare = 1.0 - smoothstep(end - 0.004, end + 0.004, o.y), t = more.y;
    t *= mix(1.0, part == ${PART.leg} ? mix(0.86, 0.62, smoothstep(-0.52, -0.76, o.y)) : 0.8, bare);
    if (part == ${PART.leg} && ((int(who(4).w + 0.5) >> ${FEATURE.skirt}) & 1) == 1) t *= mix(1.0, 0.82, smoothstep(-0.45, -0.3, o.y)); // room under a skirt
    p.xz += o.xz * (t - 1.0);
  } else if (part == ${PART.hand} || part == ${PART.shoe}) p += o * (mix(1.0, more.y, 0.6) - 1.0);
  else if (part == ${PART.head} || part == ${PART.hair} || part == ${PART.hat} || part == ${PART.glasses} || part == ${PART.beard}) {
    p.x *= 1.0 + more.z * smoothstep(0.0, -0.1, o.y) * step(-0.14, o.y);
    p += (p - vec3(0.0, 1.5, 0.0)) * (more.w - 1.0) * smoothstep(1.48, 1.54, y);
  } else if (part != ${PART.rifle} && part != ${PART.helmet}) {
    float up = smoothstep(1.12, 1.36, y), neck = smoothstep(1.4, 1.455, y), low = 1.0 - smoothstep(0.93, 1.08, y);
    float k = 1.0 + up * (1.0 - neck) * (build.x - 1.0) + (1.0 - up) * (1.0 - low) * (build.z - 1.0) + low * (build.y - 1.0);
    float front = smoothstep(0.02, 0.1, p.z);
    p.x *= k; p.z *= mix(1.0, k, 0.6);
    p.z += front * (0.1 * build.w * bump(y - 1.05, 0.15) * bump(p.x, 0.17) + 0.042 * more.x * bump(y - 1.275, 0.062) * bump(abs(p.x) - 0.075, 0.06));
  }
  vec4 r0 = vec4(0.0), r1 = r0, r2 = r0, q = vec4(p, 1.0);
  bone(aTag.x, 1.0 - aTag.z, r0, r1, r2); if (aTag.z > 0.001) bone(aTag.y, aTag.z, r0, r1, r2);
  fPos = vec3(dot(r0, q), dot(r1, q), dot(r2, q));
  fTurn = transpose(mat3(r0.xyz, r1.xyz, r2.xyz));
}`;

const PARS = `
varying vec3 vObj; flat varying vec2 vWho; uniform highp sampler2D uWho;
float pRough = 0.92, pSkin = 0.0, pMetal = 0.0, pH = 0.0, vLook = 0.0;
vec4 who(int k) { return texelFetch(uWho, ivec2(k, int(vWho.x + 0.5)), 0); }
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

// eyes, brows, mouth and cheeks; the nose, brow, sockets and lips are modelled
vec3 face(vec3 c, vec3 p, vec3 brow, float px) {
  if (p.z < 0.03) return c;
  float ax = abs(p.x);
  c = mix(c, c * vec3(1.12, 0.78, 0.74), 0.5 * exp(-(pow(ax - 0.05, 2.0) + pow(p.y + 0.026, 2.0)) / 0.0006)); // cheeks
  c = mix(c, c * vec3(1.06, 0.84, 0.8), 0.5 * exp(-(p.x * p.x + pow(p.y + 0.02, 2.0)) / 0.0002));             // tip of the nose
  vec2 q = vec2((ax - 0.036) * (p.x > 0.0 ? 1.0 : 1.0), p.y - 0.01);
  float lid = 0.0088 - 4.2 * q.x * q.x, e = max(abs(q.y - 0.0008) * 1.0 - lid * 0.86, abs(q.x) - 0.0165);     // almond shaped
  c = mix(c, c * 0.66, 0.6 * (1.0 - smoothstep(0.0, 0.009 + px, e)));
  float in1 = 1.0 - smoothstep(-px * 0.5, px * 0.5 + 0.0006, e);
  vec3 iris = mix(vec3(0.05, 0.025, 0.012), pick(9.0) > 0.7 ? vec3(0.07, 0.14, 0.2) : pick(9.0) > 0.55 ? vec3(0.06, 0.11, 0.05) : vec3(0.09, 0.045, 0.02), 0.8);
  float r = length(q - vec2(0.0, 0.0008));
  vec3 eye = mix(vec3(0.5, 0.485, 0.46), iris, 1.0 - smoothstep(0.0062, 0.0068 + px, r)); eye = mix(eye, vec3(0.008), 1.0 - smoothstep(0.003, 0.0034 + px, r));
  c = mix(c, eye * (0.72 + 0.28 * smoothstep(0.006, -0.002, q.y)), in1); pRough = mix(pRough, 0.12, in1); pSkin *= 1.0 - in1;
  c = mix(c, brow * 0.35, 0.85 * line(q.y - 0.0008 - lid * 0.86, 0.0011, px) * step(abs(q.x), 0.0168));       // upper lashes
  c = mix(c, brow, 0.85 * line(p.y - 0.0325 + 9.0 * pow(ax - 0.032, 2.0), 0.0026 + 0.0012 * pick(8.0), px) * step(0.016, ax) * step(ax, 0.056));
  float lip = 1.0 - smoothstep(0.0075, 0.0085 + px, abs(p.y + 0.054) + ax * ax * 9.0);
  c = mix(c, c * vec3(0.84, 0.52, 0.5), lip * step(ax, 0.028)); c = mix(c, c * 0.35, line(p.y + 0.0535 - ax * ax * 2.0, 0.0009, px) * step(ax, 0.025));
  return c;
}
// denim and twill trousers, shared by the hips and the legs; y runs down from the hip
vec3 legwear(vec3 c, vec3 p, float y, float px) {
  c *= 0.88 + 0.26 * smoothstep(0.25, 0.0, abs(y + 0.26)) * smoothstep(-0.05, 0.05, p.z);                      // worn pale on the thigh
  pH += 0.005 * sin(y * 70.0 + 5.0 * pNoise(p * 14.0)) * (smoothstep(0.1, 0.0, abs(y + 0.41)) + smoothstep(-0.62, -0.74, y));
  return c;
}
// the pattern of a top, on the body and the sleeves alike
vec3 topwear(vec3 c, vec3 inner, float style, vec3 p, float round, float px) {
  if (style > 0.5 && style < 1.5) c = mix(c, inner, smoothstep(0.4, 0.45, abs(fract(p.y * 11.0) - 0.5) * 2.0) * 0.85);
  else if (style > 2.5 && style < 3.5) {
    float cx = smoothstep(0.42, 0.46, abs(fract(round) - 0.5) * 1.6), cy = smoothstep(0.42, 0.46, abs(fract(p.y * 14.0) - 0.5) * 1.6);
    c *= 1.0 - 0.38 * cx - 0.38 * cy; c = mix(c, inner, 0.35 * cx * cy);
  } else if (style > 4.5 && style < 5.5) pH += 0.0016 * sin(round * 60.0) * (1.0 - smoothstep(0.001, 0.003, px));   // ribbed knit
  return c;
}
void wear(inout vec3 c, vec3 p, float px) {
  int part = int(vWho.y + 0.5); vec4 t0 = who(0), t1 = who(1), t2 = who(2), t3 = who(3), t4 = who(4), t7 = who(7);
  vec3 skin = t0.rgb, top = t1.rgb, inner = t7.rgb; float style = t1.w, front = step(0.0, p.z); vLook = t0.w;
  bool army = style > 8.5;
  if (part == ${PART.top} || part == ${PART.jacket} || part == ${PART.hood}) {
    c = top;
    if (army) { c = camo(p) * 1.15; pH += 0.004 * sin(p.y * 60.0 + 5.0 * pNoise(p * 14.0)); return; }
    if (part == ${PART.top} && style > 1.5 && style < 2.5) { c = inner; c *= 1.0 - 0.3 * line(p.y - 0.342, 0.004, px); return; } // the shirt under a jacket
    c = topwear(c, inner, style, p, atan(p.x, p.z) * 3.2, px);
    if (part == ${PART.jacket}) {
      c *= 1.0 - 0.5 * front * line(abs(p.x) - 0.115, 0.032, px) * line(p.y + 0.1 + 0.25 * (abs(p.x) - 0.115), 0.0025, px); // pockets
      c *= 1.0 - 0.35 * line(p.y + 0.232, 0.0016, px); pH += 0.003 * step(p.y, -0.232);
    } else if (style > 2.5 && style < 3.5) {
      c *= 1.0 - 0.4 * front * line(p.x - 0.014, 0.0018, px);
      c = mix(c, vec3(0.7), front * (1.0 - smoothstep(0.005, 0.005 + px, length(vec2(p.x, (fract(p.y * 11.0) - 0.5) / 11.0)))));
    } else if (style > 3.5 && style < 4.5) {
      float w = 0.115 - 0.4 * (p.y + 0.1), pouch = front * line(p.y + 0.09, 0.065, px) * (1.0 - smoothstep(w, w + px, abs(p.x)));
      pH += 0.006 * pouch; c *= 1.0 - 0.12 * pouch - 0.3 * front * line(p.y + 0.09, 0.065, px) * line(abs(p.x) - w, 0.002, px);
      if (part == ${PART.top}) c = mix(c, vec3(0.55), front * line(abs(p.x) - 0.034, 0.0028, px) * step(0.12, p.y) * step(p.y, 0.31)); // drawstrings
      c *= 1.0 - 0.25 * line(p.y + 0.155, 0.0016, px);
    }
    if (part == ${PART.top}) c *= 1.0 - 0.3 * line(p.y - 0.337, 0.003, px) - 0.25 * line(p.y + 0.183, 0.0014, px);
  } else if (part == ${PART.hips}) {
    if (army) c = camo(p + 3.0); else c = legwear(t2.rgb, p, p.y + 0.22, px);
    c *= 1.0 - 0.4 * front * line(p.x, 0.0018, px) * step(p.y, -0.13);
  } else if (part == ${PART.leg}) {
    if (army) {
      c = camo(p + 3.0); pH += 0.006 * sin(p.y * 70.0 + 5.0 * pNoise(p * 14.0)) * smoothstep(-0.5, -0.6, p.y);
      float pocket = step(0.045, abs(p.x)) * line(p.y + 0.23, 0.065, px) * line(p.z, 0.05, px); pH += 0.007 * pocket; c *= 1.0 - 0.35 * pocket * line(p.y + 0.185, 0.004, px);
      float strap = line(p.y + 0.4, 0.05, px) * step(0.03, abs(p.y + 0.4)); c = mix(c, vec3(0.04, 0.042, 0.03), strap); pH += 0.003 * strap;
      float boot = 1.0 - smoothstep(-0.655, -0.655 + px, p.y); c = mix(c, vec3(0.052, 0.038, 0.025), boot); pRough = mix(pRough, 0.55, boot);
      c *= 1.0 - 0.5 * boot * front * step(abs(p.x), 0.022) * line(fract(p.y * 40.0) - 0.5, 0.14, px * 40.0);
      return;
    }
    float bare = p.y < -0.786 ? step(-1.0, t2.w) : 1.0 - smoothstep(t2.w - px, t2.w, p.y);
    c = legwear(t2.rgb, p, p.y, px); c *= 1.0 - 0.35 * line(p.z, 0.0016, px) * step(0.02, abs(p.x)) - 0.3 * line(p.y + 0.762, 0.0014, px) - 0.3 * line(p.y - t2.w - 0.014, 0.0014, px);
    float tights = step(0.5, t7.w), sock = (1.0 - tights) * (1.0 - smoothstep(-0.72, -0.72 + px, p.y)) * step(0.4, pick(5.0));
    if (p.y < -0.786 && bare < 0.5) c = vec3(0.03);                                                            // socks
    c = mix(c, mix(skin * (0.95 + 0.1 * pNoise(p * 30.0)), vec3(0.025, 0.024, 0.03), tights), bare); c = mix(c, vec3(0.6), sock * bare); pSkin = bare * (1.0 - tights) * (1.0 - sock); pRough = mix(pRough, 0.75, bare * tights);
  } else if (part == ${PART.shoe}) {
    float y = p.y + 0.085, sole = 1.0 - smoothstep(0.021, 0.021 + px, y); c = t4.rgb;
    c = mix(c, c * 0.72 + 0.02, (1.0 - smoothstep(0.1, 0.1 + px, p.z)) * smoothstep(0.02, 0.02 + px, p.z) * step(0.03, abs(p.x)));
    if (!army) c = mix(c, vec3(0.62), 0.75 * (1.0 - sole) * step(0.015, p.z) * step(p.z, 0.095) * step(abs(p.x), 0.018) * line(fract(p.z * 62.0) - 0.5, 0.17, px * 62.0)); // laces
    c = mix(c, army ? vec3(0.012) : pick(4.5) > 0.4 ? vec3(0.55, 0.53, 0.49) : vec3(0.05), sole); pRough = mix(0.48, 0.85, sole); pH += 0.004 * sole;
  } else if (part == ${PART.arm}) {
    if (army) {
      c = camo(p + 7.0); pH += 0.005 * sin(p.y * 75.0 + 5.0 * pNoise(p * 14.0)) * smoothstep(0.12, 0.0, abs(p.y + 0.27));
      float patch1 = step(0.035, abs(p.x)) * line(p.y + 0.09, 0.028, px) * line(p.z, 0.034, px); c = mix(c, vec3(0.03, 0.034, 0.02), patch1);
      return;
    }
    c = topwear(top, inner, style, p, atan(p.x, p.z) * 1.2, px);
    float bare = 1.0 - smoothstep(t3.w - px, t3.w, p.y); c *= 1.0 - 0.3 * line(p.y - t3.w - 0.014, 0.0016, px);
    pH += 0.004 * sin(p.y * 75.0 + 5.0 * pNoise(p * 14.0)) * smoothstep(0.12, 0.0, abs(p.y + 0.27)) * (1.0 - bare);
    c = mix(c, skin * (0.95 + 0.1 * pNoise(p * 40.0)), bare); pSkin = bare;
  } else if (part == ${PART.hand}) {
    if (army) { c = vec3(0.04, 0.036, 0.028); pRough = 0.7; return; }
    c = skin * (0.93 + 0.12 * pNoise(p * 40.0)); c = mix(c, c * vec3(1.1, 0.8, 0.76), smoothstep(-0.09, -0.16, p.y) * 0.5); pSkin = 1.0;
  } else if (part == ${PART.head}) {
    pSkin = 1.0; pRough = 0.5; c = skin * (0.94 + 0.12 * pNoise(p * 40.0));
    if (p.y < -0.1 && p.z < 0.045) { c *= 0.9; return; }
    c = face(c, p, army ? vec3(0.03, 0.022, 0.016) : t3.rgb, px);
    if (army) return;
    // close-cropped hair under a hat or on a shaved head, and stubble
    int has = int(t4.w + 0.5); float n = pNoise(p * vec3(60.0, 22.0, 60.0));
    float edge = p.z > 0.03 ? 0.068 : mix(-0.045, 0.02, smoothstep(-0.06, 0.03, p.z)), crop = smoothstep(edge, edge + 0.01, p.y + (n - 0.5) * 0.012) * step(abs(p.x), 0.0945);
    if ((has & ${2 ** FEATURE.crop + 2 ** FEATURE.quiff + 2 ** FEATURE.bob + 2 ** FEATURE.long + 2 ** FEATURE.bun + 2 ** FEATURE.curls + 2 ** FEATURE.tail}) == 0 && (has & ${2 ** FEATURE.cap + 2 ** FEATURE.beanie}) == 0) crop *= 0.55 * step(0.5, pick(6.0));
    c = mix(c, t3.rgb * (0.7 + 0.6 * n), crop * 0.9); pSkin *= 1.0 - crop;
    float jaw = step(-0.5, more.x) * smoothstep(-0.028, -0.05, p.y + (n - 0.5) * 0.02) * front * step(more.x, 0.05) * step(0.6, pick(4.0));
    c = mix(c, t3.rgb, 0.3 * jaw * (1.0 - step(abs(p.x), 0.03) * line(p.y + 0.054, 0.011, px)));
  } else if (part == ${PART.hair} || part == ${PART.beard}) {
    float a = atan(p.x, p.z), wave = pNoise(p * 22.0) * 5.0, strand = 0.5 + 0.28 * sin(a * 38.0 + wave) + 0.22 * sin(a * 67.0 - wave * 1.7), fine = pNoise(vec3(a * 70.0 + wave, p.y * 9.0, 9.0));
    if ((int(t4.w + 0.5) & ${2 ** FEATURE.curls}) != 0 || part == ${PART.beard}) { strand = pNoise(p * 95.0); fine = pNoise(p * 210.0); }
    c = t3.rgb * (0.5 + 0.4 * strand + 0.3 * fine); pRough = 0.62; pH += 0.0022 * strand + 0.0008 * fine;
  } else if (part == ${PART.skirt}) {
    c = style > 5.5 && style < 6.5 ? topwear(top, inner, style, p, 0.0, px) : t2.rgb; c *= 1.0 - 0.25 * line(p.y + 0.56, 0.0016, px); pH += 0.003 * pNoise(p * vec3(20.0, 4.0, 20.0));
  } else if (part == ${PART.hat}) {
    c = inner; pH += 0.0012 * sin(atan(p.x, p.z) * 48.0) * float((int(t4.w + 0.5) >> ${FEATURE.beanie}) & 1);
    c *= 1.0 - 0.3 * line(fract(atan(p.x, p.z) * 0.955 + 0.5) - 0.5, 0.008, px * 8.0) * float((int(t4.w + 0.5) >> ${FEATURE.cap}) & 1);
  } else if (part == ${PART.bag}) {
    c = t7.rgb * 0.8 + 0.01; pRough = 0.82; c *= 1.0 - 0.45 * line(p.y - 0.17, 0.003, px) * step(p.z, -0.13);
  } else if (part == ${PART.glasses}) { c = vec3(0.02); pRough = 0.35; }
  else if (part == ${PART.helmet}) {
    c = camo(p * 1.3) * 1.15; pRough = 0.88; float band = line(p.y - 0.045, 0.009, px); c = mix(c, vec3(0.035, 0.036, 0.025), band); pH += 0.003 * band;
  } else if (part == ${PART.vest} || part == ${PART.pouch}) {
    c = vec3(0.1, 0.098, 0.062) * (0.85 + 0.3 * pNoise(p * 30.0));
    if (part == ${PART.vest}) { c *= 1.0 - 0.3 * line(fract(p.y * 24.0) - 0.5, 0.2, px * 24.0); pH += 0.003 * line(fract(p.y * 24.0) - 0.5, 0.3, px * 24.0); }
    else { c *= 1.12 - 0.5 * line(p.y - 0.022, 0.002, px); pH += 0.003 * step(0.022, p.y); }
  } else if (part == ${PART.pad}) { c = vec3(0.04, 0.042, 0.03); pRough = 0.62; }
  else if (part == ${PART.rifle}) {
    float poly = max(step(p.z, -0.05), max(line(p.z - 0.27, 0.12, px), step(p.y, 0.012)));
    c = mix(vec3(0.045, 0.047, 0.05), vec3(0.028, 0.027, 0.024), poly); pMetal = 0.85 * (1.0 - poly); pRough = mix(0.36, 0.7, poly);
    pH += 0.002 * line(p.z - 0.27, 0.11, px) * line(fract(p.z * 45.0) - 0.5, 0.25, px * 45.0);
  }
}`.replaceAll('more.x', 'who(6).x');

function outfit(maps) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, sheen: 1, sheenRoughness: 0.55, sheenColor: 0xffffff });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, maps);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT)
      .replace('#include <beginnormal_vertex>', 'figureVertex(); vec3 objectNormal = fTurn * normal;')
      .replace('#include <begin_vertex>', 'vec3 transformed = fPos; vObj = aObj; vWho = vec2(aId, aPart);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + PARS)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 p = vObj, c = vec3(0.5); float px = max(length(fwidth(vObj)), 1e-5);
          wear(c, p, px);
          float cloth = (1.0 - pSkin) * step(0.8, pRough);
          // folds, and the weave once you're close enough to see it
          c *= mix(1.0, 0.86 + 0.28 * pNoise(p * vec3(16.0, 7.0, 16.0) + vLook * 50.0), cloth);
          pH += cloth * (0.012 * pNoise(p * vec3(13.0, 6.0, 13.0) + vLook * 20.0) + 0.011 * abs(pNoise(p * vec3(9.0, 19.0, 9.0) + p.yzx * 6.0 + vLook * 33.0) - 0.5));
          float near = cloth * (1.0 - smoothstep(0.0012, 0.004, px));
          if (near > 0.0) { float w = sin((p.x + p.z) * 1100.0) * sin(p.y * 1100.0); c *= 1.0 + 0.12 * w * near; pH += 0.0002 * w * near; }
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
  m.customProgramCacheKey = () => 'people'; // one program for everybody
  return m;
}
function shade(maps) {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, maps);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT).replace('#include <begin_vertex>', 'figureVertex(); vec3 transformed = fPos;');
  };
  m.customProgramCacheKey = () => 'people-shadow';
  return m;
}

// ---------------------------------------------------------------- poses
// A pose is a list of numbers, so one can be eased into the next. Angles are in radians: about x, a positive turn
// tips forward from the waist and swings a hanging limb back. ik is how far a hand is drawn to its target.
const NAMES = ['px', 'pz', 'drop', 'hx', 'hy', 'hz', 'cx', 'cy', 'cz', 'nx', 'ny', 'nz',
  'lax', 'lay', 'laz', 'lel', 'lwr', 'rax', 'ray', 'raz', 'rel', 'rwr', 'llx', 'llz', 'lkn', 'lfo', 'rlx', 'rlz', 'rkn', 'rfo',
  'lik', 'ltx', 'lty', 'ltz', 'rik', 'rtx', 'rty', 'rtz', 'gx', 'gy', 'gz', 'grx', 'gry', 'grz'];
const POSE = NAMES.length, AT = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const TH = 0.41, SH = 0.405, UA = 0.27, FA = 0.24;
const _root = new THREE.Matrix4(), _r = new THREE.Matrix4(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _t = new THREE.Vector3(), _d = new THREE.Vector3(), _k = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _S = new THREE.Vector3(), _E = new THREE.Vector3(), _c = new THREE.Color();
const G = Array.from({ length: BONES }, () => new THREE.Matrix4());
const blank = () => ({ laz: -0.06, raz: 0.06, lel: -0.18, rel: -0.18, lkn: 0.03, rkn: 0.03, ltx: -0.2, lty: 1, ltz: 0.2, rtx: 0.2, rty: 1, rtz: 0.2 });

// One step cycle. ph: phase; a: how far the legs swing; run: 0 walking to 1 running.
export function stride(o, ph, a, run, swagger = 1) {
  const s = Math.sin(ph), c = Math.cos(ph);
  for (const [k, S, C] of [['l', s, c], ['r', -s, -c]]) {
    const lift = Math.max(0, -C), knee = 0.06 + lift * (0.75 + 0.75 * run) * Math.min(1, a * 1.9) + 0.12 * Math.max(0, C) * a;
    o[k + 'lx'] = S * a - 0.32 * lift * a * (1 + run) - 0.06 * run; o[k + 'kn'] = knee;
    // the foot lands on its heel, lies flat, and leaves from the toe
    const pitch = S > 0 ? 0.95 * a * S * S : -0.45 * a * S * S * (1 - run); o[k + 'fo'] = Math.max(-0.45, Math.min(0.8, pitch + 0.5 * lift * a - o[k + 'lx'] - knee));
    o[k + 'ax'] = -S * a * (0.75 + 0.35 * run); o[k + 'el'] = -(0.22 + 0.25 * Math.max(0, S) * a + 1.25 * run);
  }
  o.hy = -0.16 * s * a * 2 * swagger * 0.6; o.cy = 0.42 * s * a; o.ny = -(o.hy + o.cy) * 0.8;
  o.hz = -0.05 * c * swagger; o.cz = 0.05 * c * swagger; o.cx = 0.02 + 0.2 * run; o.nx = -0.14 * run;
  o.px = 0.012 * c; o.drop = -Math.abs(c) * 0.05 * run;
}

export class Troupe {
  constructor(scene, n, { army = false, near = 34 } = {}) {
    this.n = n; this.near = near; this.live = new Uint8Array(n).fill(1); this.isNear = new Uint8Array(n); this.stamp = '';
    this.who = new Float32Array(n * WHO * 4); this.bones = new Float32Array(n * BONES * 12);
    this.poses = Array.from({ length: n }, () => new Float32Array(POSE)); this.fresh = new Uint8Array(n).fill(1); this.build = Array.from({ length: n }, () => ({ sh: 1, hip: 1 }));
    const tex = (a, w) => { const t = new THREE.DataTexture(a, w, n, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
    this.whoTex = tex(this.who, WHO); this.boneTex = tex(this.bones, BONES * 3);
    const maps = { uWho: { value: this.whoTex }, uBones: { value: this.boneTex } }, mat = outfit(maps), dark = shade(maps);
    this.meshes = [true, false].map((hi) => {
      const g = figure(hi, army); g.setAttribute('aId', new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0;
      const m = new THREE.Mesh(g, mat); m.customDepthMaterial = dark; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m;
    });
  }
  // who person i is. Colours are hex; wear lists FEATURE names; sleeve and legs are how far down the cloth reaches.
  dress(i, w) {
    const a = this.who, at = i * WHO * 4, put = (k, hex, v) => { _c.set(hex ?? 0); a[at + k * 4] = _c.r; a[at + k * 4 + 1] = _c.g; a[at + k * 4 + 2] = _c.b; a[at + k * 4 + 3] = v; };
    let bits = 0; for (const f of w.wear || []) bits += 2 ** FEATURE[f];
    put(0, w.skin, w.look); put(1, w.top, w.style); put(2, w.legs, w.legEnd ?? -2); put(3, w.hair, w.sleeve ?? -2); put(4, w.shoes, bits);
    a.set([w.sh ?? 1, w.hip ?? 1, w.waist ?? 1, w.belly ?? 0, w.bust ?? 0, w.limb ?? 1, w.jaw ?? 0, w.head ?? 1], at + 20); put(7, w.extra, w.tights ? 1 : 0);
    this.build[i] = { sh: w.sh ?? 1, hip: w.hip ?? 1 }; this.whoTex.needsUpdate = true;
  }
  // Put person i at p, facing q, k times life size, easing toward pose o. feet: keep the lower foot on the ground.
  set(i, p, q, k, o, dt, feet = true, prop = false) {
    const V = this.poses[i], ease = this.fresh[i] ? 1 : 1 - Math.exp(-dt * 13); this.fresh[i] = 0;
    const b = this._blank || (this._blank = blank());
    for (let n = 0; n < POSE; n++) { const name = NAMES[n]; V[n] += ((o[name] ?? b[name] ?? 0) - V[n]) * ease; }
    const v = (name) => V[AT[name]], B = this.build[i];
    // how far the hips must come down for a foot to touch
    let y = -v('drop');
    if (feet) {
      let d = 0;
      for (const s of ['l', 'r']) { const h = v(s + 'lx') + v('hx'), n = h + v(s + 'kn'), f = n + v(s + 'fo'); d = Math.max(d, TH * Math.cos(h) + SH * Math.cos(n) + 0.085 * Math.cos(f) + Math.max(0, 0.13 * Math.sin(f), -0.08 * Math.sin(f))); }
      y += d - 0.9;
    }
    const J = JOINT, turn = (m, x, yy, z, order) => m.makeRotationFromEuler(_e.set(x, yy, z, order));
    const joint = (n, from, x, yy, z, order = 'YXZ', dx = 0) => {
      const a = J[n], c = J[from], P = G[from].elements, m = turn(G[n], x, yy, z, order), ox = a[0] - c[0] + dx, oy = a[1] - c[1], oz = a[2] - c[2];
      _t.set(P[0] * ox + P[4] * oy + P[8] * oz + P[12], P[1] * ox + P[5] * oy + P[9] * oz + P[13], P[2] * ox + P[6] * oy + P[10] * oz + P[14]);
      m.premultiply(_r.copy(G[from]).setPosition(0, 0, 0)); m.setPosition(_t);
    };
    turn(G[0], v('hx'), v('hy'), v('hz'), 'YXZ').setPosition(v('px'), J[0][1] + y, v('pz'));
    joint(1, 0, v('cx'), v('cy'), v('cz')); joint(2, 1, v('nx'), v('ny'), v('nz'));
    if (prop) turn(G[15], v('grx'), v('gry'), v('grz'), 'YXZ').setPosition(v('gx'), v('gy') + y, v('gz')); else G[15].makeScale(0, 0, 0);
    for (const [s, sg, a, f, h, th, sn, fo] of [['l', -1, 3, 4, 5, 9, 10, 11], ['r', 1, 6, 7, 8, 12, 13, 14]]) {
      joint(a, 1, v(s + 'ax'), v(s + 'ay'), v(s + 'az'), 'XZY', sg * 0.175 * (B.sh - 1)); joint(f, a, v(s + 'el'), 0, 0); joint(h, f, v(s + 'wr'), 0, 0);
      const w = v(s + 'ik');
      if (w > 0.01) {
        // draw the wrist toward its target, the elbow staying on the side it was
        _S.setFromMatrixPosition(G[a]); _E.setFromMatrixPosition(G[f]); _t.setFromMatrixPosition(G[h]).lerp(_d.set(v(s + 'tx'), v(s + 'ty') + y, v(s + 'tz')), w);
        _k.set(sg * 0.35, -0.9, -0.25).applyMatrix4(_r.copy(G[1]).setPosition(0, 0, 0)).lerp(_E.sub(_S).normalize(), 1 - w);
        _d.subVectors(_t, _S); let d = _d.length(); _d.divideScalar(d || 1); d = Math.min(d, (UA + FA) * 0.995); _t.copy(_S).addScaledVector(_d, d);
        const along = (d * d + UA * UA - FA * FA) / (2 * d), off = Math.sqrt(Math.max(0, UA * UA - along * along));
        _k.addScaledVector(_d, -_k.dot(_d)).normalize(); _E.copy(_S).addScaledVector(_d, along).addScaledVector(_k, off);
        _y.subVectors(_S, _E).normalize(); _z.subVectors(_t, _E); _z.addScaledVector(_y, -_z.dot(_y)); if (_z.lengthSq() < 1e-8) _z.set(0, 0, 1); _z.normalize(); _x.crossVectors(_y, _z);
        G[a].makeBasis(_x, _y, _z).setPosition(_S); _y.subVectors(_E, _t).normalize(); _z.crossVectors(_x, _y); G[f].makeBasis(_x, _y, _z).setPosition(_E); joint(h, f, v(s + 'wr'), 0, 0);
      }
      joint(th, 0, v(s + 'lx'), 0, v(s + 'lz'), 'XZY', sg * 0.088 * (B.hip - 1)); joint(sn, th, v(s + 'kn'), 0, 0); joint(fo, sn, v(s + 'fo'), 0, -v(s + 'lz'));
    }
    _root.compose(p, q, _s.set(k, k, k)); const R = _root.elements, out = this.bones;
    for (let n = 0; n < BONES; n++) {
      const g = G[n].elements, a = J[n], at = (i * BONES + n) * 12;
      const tx = g[12] - g[0] * a[0] - g[4] * a[1] - g[8] * a[2], ty = g[13] - g[1] * a[0] - g[5] * a[1] - g[9] * a[2], tz = g[14] - g[2] * a[0] - g[6] * a[1] - g[10] * a[2];
      for (let r = 0; r < 3; r++) {
        const A = R[r], C = R[r + 4], D = R[r + 8], w = at + r * 4;
        out[w] = A * g[0] + C * g[1] + D * g[2]; out[w + 1] = A * g[4] + C * g[5] + D * g[6]; out[w + 2] = A * g[8] + C * g[9] + D * g[10]; out[w + 3] = A * tx + C * ty + D * tz + R[r + 12];
      }
    }
  }
  // Once everyone is posed: sort them into near and far, and send the bones to the graphics card.
  flush(cam) {
    const lists = [[], []];
    for (let i = 0; i < this.n; i++) {
      if (!this.live[i]) continue;
      if (cam) { const a = i * BONES * 12, d = Math.hypot(this.bones[a + 3] - cam.x, this.bones[a + 7] - cam.y, this.bones[a + 11] - cam.z); this.isNear[i] = d < this.near + (this.isNear[i] ? 3 : 0) ? 1 : 0; }
      lists[this.isNear[i] ? 0 : 1].push(i);
    }
    const stamp = lists[0].join() + '|' + lists[1].length + '|' + (lists[1][0] ?? '') + '|' + lists[1].reduce((a, b) => (a * 31 + b) | 0, 7);
    if (stamp !== this.stamp) {
      this.stamp = stamp;
      this.meshes.forEach((m, k) => { const a = m.geometry.attributes.aId; lists[k].forEach((id, n) => { a.array[n] = id; }); a.needsUpdate = true; m.geometry.instanceCount = lists[k].length; m.visible = lists[k].length > 0; });
    }
    if (lists[0].length || lists[1].length) this.boneTex.needsUpdate = true;
  }
  show(i, on) { if (on && !this.live[i]) this.fresh[i] = 1; this.live[i] = on ? 1 : 0; }
}
