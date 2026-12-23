// RENDER PASSES: the scene pass keeps its depth, and everything after it that needs depth shares it:
//  - ambient occlusion (which used to draw the whole town a second time to get its own)
//  - volumetric sunlight: air lit through the same shadow maps as the ground, so beams follow the real gaps
//  - soft particles, which fade out where they meet a wall instead of being sliced by it
//  - the water, which looks through itself and mirrors what's on screen (water.js)
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export class ScenePass extends Pass {
  constructor(scene, camera) {
    super();
    this.scene = scene; this.camera = camera; this.needsSwap = false;
    const mk = () => { const d = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType); return new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthTexture: d }); };
    this.rt = mk();
    this.behind = mk(); // what the water covers, copied off just before the first water surface is drawn
    this.grabbed = false;
    this.before = null; this.after = null;
    this.copy = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: this.rt.texture } }, vertexShader: VERT, fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = texture2D(t, vUv); }', depthTest: false, depthWrite: false, blending: THREE.NoBlending }));
  }
  get depth() { return this.rt.depthTexture; }
  setSize(w, h) { this.rt.setSize(w, h); this.behind.setSize(w, h); }
  // called from inside the scene render, by the first water surface to be drawn
  grab(renderer) {
    if (this.grabbed || renderer.getRenderTarget() !== this.rt) return;
    this.grabbed = true;
    renderer.initRenderTarget(this.behind);
    renderer.copyTextureToTexture(this.rt.texture, this.behind.texture);
    renderer.copyTextureToTexture(this.rt.depthTexture, this.behind.depthTexture);
    renderer.setRenderTarget(this.rt);
  }
  render(renderer, writeBuffer, readBuffer) {
    const auto = renderer.autoClear; renderer.autoClear = false;
    this.grabbed = false;
    this.before?.();
    renderer.setRenderTarget(this.rt); renderer.clear();
    renderer.render(this.scene, this.camera);
    this.after?.();
    renderer.setRenderTarget(this.renderToScreen ? null : readBuffer);
    this.copy.render(renderer);
    renderer.autoClear = auto;
  }
  dispose() { this.rt.dispose(); this.behind.dispose(); this.copy.material.dispose(); this.copy.dispose(); }
}

// Light scattered toward you by the air. A ray per pixel (at half size) walks out to the first solid thing,
// asking the shadow maps at each step whether the sun reaches it, then gets blurred without crossing edges.
export class VolumePass extends Pass {
  constructor(camera, scenePass, sun, far) {
    super();
    this.camera = camera; this.sp = scenePass; this.sun = sun; this.far = far;
    this.rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.u = {
      tDepth: { value: null }, sNear: { value: null }, sFar: { value: null }, mNear: { value: new THREE.Matrix4() }, mFar: { value: new THREE.Matrix4() },
      uInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(0, 1, 0) },
      uTime: { value: 0 }, uDensity: { value: 0.004 },
    };
    this.march = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: this.u, defines: { STEPS: 20 }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: VERT,
      fragmentShader: `precision highp sampler2DShadow;
        uniform sampler2D tDepth; uniform sampler2DShadow sNear; uniform sampler2DShadow sFar; uniform mat4 mNear, mFar, uInv, uCam; uniform vec3 uEye, uSun; uniform float uTime, uDensity; varying vec2 vUv;
        float h3(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
                     mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
        float lit(vec3 p) {
          vec3 a = (mNear * vec4(p, 1.0)).xyz;
          if (all(greaterThan(a, vec3(0.01))) && all(lessThan(a, vec3(0.99)))) return texture(sNear, vec3(a.xy, a.z - 0.0004));
          a = (mFar * vec4(p, 1.0)).xyz;
          if (all(greaterThan(a, vec3(0.01))) && all(lessThan(a, vec3(0.99)))) return texture(sFar, vec3(a.xy, a.z - 0.0008));
          return 1.0;
        }
        void main(){
          float d = texture2D(tDepth, vUv).x;
          vec4 v = uInv * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); v.xyz /= v.w;
          float dist = length(v.xyz), len = min(dist, 170.0);
          vec3 dir = normalize(mat3(uCam) * v.xyz);
          float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          float sum = 0.0, tr = 1.0, prev = 0.0;
          for (int i = 0; i < STEPS; i++) {
            float k = (float(i) + j) / float(STEPS), t = len * k * k;     // closer together near the eye
            float dt = max(0.0, t - prev); prev = t;
            vec3 p = uEye + dir * t;
            float den = uDensity * exp(-max(p.y, 0.0) / 38.0) * (0.45 + 1.1 * n3(p * vec3(0.07, 0.11, 0.07) + vec3(uTime * 0.12, 0.0, uTime * 0.05)));
            sum += tr * den * dt * (lit(p) - 0.62);  // the scene's haze already holds the average, so shaded air comes out darker than it
            tr *= exp(-den * dt);
          }
          float c = dot(dir, uSun), g = 0.5;
          float phase = 0.4 + 0.6 * (1.0 - g*g) / pow(1.0 + g*g - 2.0*g*c, 1.5);
          gl_FragColor = vec4(sum * phase, min(dist, 4000.0), 0.0, 1.0);
        }`,
    }));
    this.mix = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, tVol: { value: this.rt.texture }, tDepth: this.u.tDepth, uInv: this.u.uInv, uTexel: { value: new THREE.Vector2() }, uCol: { value: new THREE.Color() } },
      depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: VERT,
      fragmentShader: `uniform sampler2D tDiffuse, tVol, tDepth; uniform mat4 uInv; uniform vec2 uTexel; uniform vec3 uCol; varying vec2 vUv;
        void main(){
          vec4 base = texture2D(tDiffuse, vUv);
          vec4 v = uInv * vec4(vUv * 2.0 - 1.0, texture2D(tDepth, vUv).x * 2.0 - 1.0, 1.0);
          float d = min(length(v.xyz / v.w), 4000.0), a = 0.0, w = 0.0;
          for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
            vec2 s = texture2D(tVol, vUv + vec2(float(x), float(y)) * uTexel).xy;
            float k = exp(-abs(s.y - d) / (0.06 * d + 0.3)) + 1e-4;
            a += s.x * k; w += k;
          }
          gl_FragColor = vec4(max(base.rgb * 0.72, base.rgb + uCol * a / w), base.a);
        }`,
    }));
  }
  setSize(w, h) { this.rt.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.mix.material.uniforms.uTexel.value.set(2 / w, 2 / h); }
  setSteps(n) { const m = this.march.material; if (m.defines.STEPS !== n) { m.defines.STEPS = n; m.needsUpdate = true; } }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.u, c = this.camera;
    u.tDepth.value = this.sp.depth; u.sNear.value = this.sun.shadow.map?.depthTexture || null; u.sFar.value = this.far.shadow.map?.depthTexture || null;
    u.mNear.value.copy(this.sun.shadow.matrix); u.mFar.value.copy(this.far.shadow.matrix);
    u.uInv.value.copy(c.projectionMatrixInverse); u.uCam.value.copy(c.matrixWorld); u.uEye.value.setFromMatrixPosition(c.matrixWorld);
    renderer.setRenderTarget(this.rt); this.march.render(renderer);
    this.mix.material.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.mix.render(renderer);
  }
  dispose() { this.rt.dispose(); this.march.material.dispose(); this.mix.material.dispose(); }
}

// Dust, smoke and fire, drawn over the finished scene so ambient occlusion can't dirty them. They test
// themselves against the shared depth, which is what lets them fade out softly.
export class ParticlePass extends Pass {
  constructor(camera, scenePass, dust, sun) {
    super();
    this.camera = camera; this.sp = scenePass; this.dust = dust; this.sun = sun; this.needsSwap = false;
    this.scene = new THREE.Scene(); this.scene.add(dust.points); this.scene.matrixWorldAutoUpdate = false;
  }
  setSize(w, h) { this.dust.uniforms.uRes.value.set(w, h); }
  render(renderer, writeBuffer, readBuffer) {
    if (!this.dust.live) return;
    const u = this.dust.uniforms, auto = renderer.autoClear;
    u.tDepth.value = this.sp.depth; u.uProjZ.value.set(this.camera.projectionMatrix.elements[10], this.camera.projectionMatrix.elements[14]);
    u.sNear.value = this.sun.shadow.map?.depthTexture || null; u.mNear.value.copy(this.sun.shadow.matrix);
    renderer.autoClear = false; renderer.setRenderTarget(this.renderToScreen ? null : readBuffer);
    renderer.render(this.scene, this.camera);
    renderer.autoClear = auto;
  }
}
