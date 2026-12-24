// ABOVE THE SKY: keep climbing and the atmosphere thins out around you. The haze clears, the cloud deck
// drops away below, the blue deepens to black and the stars come out; past about 15 km the ground curves
// away into a planet edged with a glowing rim of atmosphere, with the moon and a hard white sun hanging in
// the dark. Flight gets much faster in the thin air.
//
// The curvature is done in the vertex stage of every built-in material: geometry is bent down by its
// squared distance from the camera, scaled by how high the camera is (so nothing changes at street level,
// where the game's physics live). A planet sphere of the same radius sits under the world to carry the
// curve on past the edge of the map.
import * as THREE from 'three';

export const R_PLANET = 70000;          // bend radius at full altitude (a stylised small planet)
export const SPACE_ALT = [1500, 22000]; // the climb from "high up" to "in space"
export const MAX_ALT = 60000;

// bend everything: k grows with the camera's height, so the world is flat at ground level
const BEND = `
  float bendS = smoothstep(${SPACE_ALT[0].toFixed(1)}, ${(SPACE_ALT[1] * 0.7).toFixed(1)}, cameraPosition.y);
  vec4 bendW = modelMatrix * mvPosition;
  vec2 bendD = bendW.xz - cameraPosition.xz;
  bendW.y -= dot(bendD, bendD) * bendS / ${(2 * R_PLANET).toFixed(1)};
  mvPosition = viewMatrix * bendW;`;
export function installCurvature() {
  const c = THREE.ShaderChunk.project_vertex;
  if (c.includes('bendW')) return;
  THREE.ShaderChunk.project_vertex = c.replace('mvPosition = modelViewMatrix * mvPosition;', BEND);
}
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Space {
  constructor(g) {
    this.g = g; // { scene, camera, sunDir }
    const { scene } = g;
    this.k = 0; this.bend = 0;
    // the planet: oceans, continents, ice caps and swirls of cloud, lit by the sun, under the world
    this.planetMat = new THREE.ShaderMaterial({
      uniforms: { uSun: { value: g.sunDir.clone() }, uFade: { value: 0 } },
      transparent: true, depthWrite: true, fog: false,
      vertexShader: `varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(position); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 uSun; uniform float uFade; varying vec3 vN; varying vec3 vP;
        float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y),
                     mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
        float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++){ s += a * n(p); p = p * 2.07 + 3.1; a *= 0.5; } return s; }
        void main(){
          vec3 d = normalize(vN);
          float land = fbm(d * 6.0), cl = fbm(d * 11.0 + vec3(4.0, 0.0, 2.0));
          // the home continent sits on top, under the map
          land += smoothstep(0.985, 0.999, d.y) * 0.35;
          vec3 ocean = mix(vec3(0.02, 0.07, 0.16), vec3(0.04, 0.16, 0.3), fbm(d * 20.0));
          vec3 ground = mix(vec3(0.16, 0.24, 0.1), vec3(0.42, 0.36, 0.24), smoothstep(0.55, 0.72, fbm(d * 14.0)));
          vec3 col = mix(ocean, ground, smoothstep(0.5, 0.53, land));
          col = mix(col, vec3(0.9, 0.93, 0.97), smoothstep(0.82, 0.9, abs(d.z)));             // ice caps
          col = mix(col, vec3(0.95), smoothstep(0.55, 0.75, cl) * 0.8);                        // cloud
          float lit = clamp(dot(d, uSun) * 1.2 + 0.25, 0.04, 1.0);
          gl_FragColor = vec4(col * lit, uFade);
        }`,
    });
    this.planet = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 96), this.planetMat);
    this.planet.frustumCulled = false; this.planet.renderOrder = -3; scene.add(this.planet);
    // the atmosphere seen edge-on from outside: a glowing blue rim around the limb
    this.atmoMat = new THREE.ShaderMaterial({
      uniforms: { uSun: { value: g.sunDir.clone() }, uFade: { value: 0 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.BackSide,
      vertexShader: `varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 uSun; uniform float uFade; varying vec3 vN; varying vec3 vW;
        void main(){
          vec3 v = normalize(vW - cameraPosition);
          float rim = pow(1.0 - abs(dot(v, -vN)), 6.0);
          float day = clamp(dot(-vN, uSun) * 0.8 + 0.6, 0.15, 1.0);
          gl_FragColor = vec4(vec3(0.3, 0.6, 1.4) * rim * day * uFade, 1.0);
        }`,
    });
    this.atmo = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 64), this.atmoMat);
    this.atmo.frustumCulled = false; this.atmo.renderOrder = -2; scene.add(this.atmo);
    // stars: a shell of points that follows the camera
    const N = 6000, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      pos.set([Math.cos(a) * r * 17000, u * 17000, Math.sin(a) * r * 17000], i * 3);
      const b = Math.pow(Math.random(), 3) * 2.4 + 0.25;
      c.setHSL(0.55 + (Math.random() - 0.5) * 0.25, 0.3 * Math.random(), 0.75).multiplyScalar(b);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.starMat = new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
    this.stars = new THREE.Points(sg, this.starMat); this.stars.frustumCulled = false; this.stars.renderOrder = -4; scene.add(this.stars);
    // a band of milky way: denser, fainter points along a great circle
    // (folded into the star shell above by a second, tilted layer)
    const M2 = 9000, p2 = new Float32Array(M2 * 3), c2 = new Float32Array(M2 * 3);
    const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.9, 0.3, 0.4)), tv = new THREE.Vector3();
    for (let i = 0; i < M2; i++) {
      const a = Math.random() * Math.PI * 2, spread = (Math.random() + Math.random() + Math.random() - 1.5) * 0.12;
      tv.set(Math.cos(a), spread, Math.sin(a)).normalize().applyQuaternion(tilt).multiplyScalar(16800);
      p2.set([tv.x, tv.y, tv.z], i * 3);
      const b = 0.12 + Math.random() * 0.35; c.setRGB(0.85 * b, 0.82 * b, 1.0 * b); c2.set([c.r, c.g, c.b], i * 3);
    }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(p2, 3)); mg.setAttribute('color', new THREE.BufferAttribute(c2, 3));
    this.milky = new THREE.Points(mg, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    this.milky.frustumCulled = false; this.milky.renderOrder = -4; scene.add(this.milky);
    // the sun as seen from space: a hard white disc with a soft glow
    const glow = document.createElement('canvas'); glow.width = glow.height = 128;
    { const x = glow.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.12, 'rgba(255,250,235,0.9)'); gr.addColorStop(0.3, 'rgba(255,230,190,0.25)'); gr.addColorStop(1, 'rgba(255,220,180,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); }
    this.sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(glow), color: new THREE.Color(4, 3.8, 3.4), transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    this.sunSprite.scale.setScalar(2600); this.sunSprite.renderOrder = -1; scene.add(this.sunSprite);
    // the moon: grey, cratered, lit from the sun's side
    const mc = document.createElement('canvas'); mc.width = 512; mc.height = 256;
    { const x = mc.getContext('2d'); x.fillStyle = '#9a9894'; x.fillRect(0, 0, 512, 256);
      let seed = 9; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(60,60,64,${0.25 + r() * 0.3})`; x.beginPath(); x.ellipse(r() * 512, 40 + r() * 176, 20 + r() * 60, 14 + r() * 40, 0, 0, 7); x.fill(); }
      for (let i = 0; i < 420; i++) { const cx = r() * 512, cy = r() * 256, rr = 1 + Math.pow(r(), 3) * 16; x.strokeStyle = 'rgba(40,40,40,0.35)'; x.lineWidth = 1 + rr * 0.15; x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.stroke(); x.fillStyle = 'rgba(200,200,196,0.25)'; x.beginPath(); x.arc(cx - rr * 0.2, cy - rr * 0.2, rr * 0.7, 0, 7); x.fill(); } }
    const mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace;
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshStandardMaterial({ map: mt, roughness: 1, metalness: 0, fog: false, emissive: 0x111114 }));
    this.moon.scale.setScalar(520); this.moonDir = new THREE.Vector3(-0.55, 0.42, -0.72).normalize(); scene.add(this.moon);
    this._bendCam = new THREE.Vector3();
  }
  // how high the camera is, as 0 (down here) .. 1 (in space)
  update(dt, camPos) {
    const alt = camPos.y;
    this.k = sstep(SPACE_ALT[0], SPACE_ALT[1], alt);
    this.bend = sstep(SPACE_ALT[0], SPACE_ALT[1] * 0.7, alt);
    const b = this.bend, Rs = b > 0.01 ? R_PLANET / b : 0;
    // the planet: a sphere whose top sits just under the sea, centred below the camera to match the bend
    const showP = b > 0.01;
    this.planet.visible = this.atmo.visible = showP;
    if (showP) {
      this.planet.scale.setScalar(Rs); this.planet.position.set(camPos.x, -Rs - 60, camPos.z);
      this.atmo.scale.setScalar(Rs + 5500); this.atmo.position.copy(this.planet.position);
      this.planetMat.uniforms.uFade.value = sstep(0.01, 0.25, b);
      this.atmoMat.uniforms.uFade.value = sstep(0.15, 0.6, this.k);
    }
    const starK = sstep(0.25, 0.85, this.k);
    this.starMat.opacity = starK; this.milky.material.opacity = starK * 0.9;
    this.stars.visible = this.milky.visible = starK > 0.01;
    this.stars.position.copy(camPos); this.milky.position.copy(camPos);
    this.sunSprite.material.opacity = sstep(0.35, 0.9, this.k);
    this.sunSprite.visible = this.sunSprite.material.opacity > 0.01;
    this.sunSprite.position.copy(camPos).addScaledVector(this.g.sunDir, 16500);
    // the moon hangs in the sky; from space it is big and bright
    this.moon.position.copy(camPos).addScaledVector(this.moonDir, 16000);
    this.moon.scale.setScalar(380 + 260 * this.k);
    this.moon.visible = alt > 400 || this.k > 0;
    // camera range: the far plane stretches with height so the whole planet fits (main.js sets near)
    const cam = this.g.camera, far = 26000 + Math.max(0, alt - 500) * 7;
    if (Math.abs(cam.far - far) > far * 0.02) { cam.far = far; cam.updateProjectionMatrix(); }
    this.planetMat.uniforms.uSun.value.copy(this.g.sunDir); this.atmoMat.uniforms.uSun.value.copy(this.g.sunDir);
    return this.k;
  }
  // the band of air you're in, for the HUD
  layer(alt) {
    return alt < 2000 ? '' : alt < 11000 ? 'TROPOSPHERE' : alt < 22000 ? 'STRATOSPHERE' : alt < 40000 ? 'EDGE OF SPACE' : 'SPACE';
  }
}
