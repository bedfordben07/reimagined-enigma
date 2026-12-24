// RENDER PASSES: the scene pass keeps its depth, and everything after it that needs depth shares it:
//  - ambient occlusion (which used to draw the whole town a second time to get its own)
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
