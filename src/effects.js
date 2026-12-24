// Particles, shockwaves, laser beams and scorch marks.
import * as THREE from 'three';
import { radialTex, scorchTex, smokeTex } from './textures.js?v=1798107675';

const _v = new THREE.Vector3();
const _y = new THREE.Vector3(0, 1, 0), _z = new THREE.Vector3(0, 0, 1), _q = new THREE.Quaternion();

class DustSystem {
  constructor(cap = 3200) {
    this.cap = cap; this.i = 0; this.live = 0;
    const g = new THREE.BufferGeometry();
    // what the GPU draws: the live puffs only, farthest first
    this.dPos = new Float32Array(cap * 3); this.dCol = new Float32Array(cap * 4); this.dDat = new Float32Array(cap * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.dPos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.dCol, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('data', new THREE.BufferAttribute(this.dDat, 4).setUsage(THREE.DynamicDrawUsage)); // size, age 0..1, seed, glow
    this.pos = new Float32Array(cap * 3); this.vel = new Float32Array(cap * 3); this.size = new Float32Array(cap);
    this.life = new Float32Array(cap); this.max = new Float32Array(cap); this.grow = new Float32Array(cap); this.base = new Float32Array(cap * 4); this.seed = new Float32Array(cap);
    this.order = []; this.far = new Float32Array(cap);
    this.uniforms = {
      uScale: { value: 800 }, uTex: { value: smokeTex() }, uRes: { value: new THREE.Vector2(1, 1) }, tDepth: { value: null }, uProjZ: { value: new THREE.Vector2() },
      sNear: { value: null }, mNear: { value: new THREE.Matrix4() }, uSunV: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(1, 1, 1) }, uSky: { value: new THREE.Color(1, 1, 1) },
      uFogC: { value: new THREE.Color() }, uFogD: { value: 0 },
    };
    const m = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, depthTest: false, // depth is tested in the shader, softly
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `precision highp sampler2DShadow;
        attribute vec4 color; attribute vec4 data; varying vec4 vC; varying vec4 vD; varying float vZ; varying float vSun; varying float vR;
        uniform float uScale; uniform sampler2DShadow sNear; uniform mat4 mNear;
        void main(){
          vC = color; vD = data; vec4 mv = viewMatrix * vec4(position, 1.0); vZ = -mv.z; vR = data.x * 0.5;
          vec3 s = (mNear * vec4(position + vec3(0.0, data.x * 0.2, 0.0), 1.0)).xyz;
          vSun = all(greaterThan(s, vec3(0.0))) && all(lessThan(s, vec3(1.0))) ? texture(sNear, vec3(s.xy, s.z - 0.001)) : 1.0;
          gl_PointSize = data.x * uScale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform sampler2D uTex, tDepth; uniform vec2 uRes, uProjZ; uniform vec3 uSunV, uSunC, uSky, uFogC; uniform float uFogD;
        varying vec4 vC; varying vec4 vD; varying float vZ; varying float vSun; varying float vR;
        void main(){
          vec2 q = gl_PointCoord * 2.0 - 1.0; float r2 = dot(q, q);
          if (r2 > 1.0) discard;
          // soft where it meets something solid
          float z = texture2D(tDepth, gl_FragCoord.xy / uRes).x * 2.0 - 1.0;
          float gap = uProjZ.y / (z + uProjZ.x) - vZ;
          float soft = clamp(gap / (vR * 0.55 + 0.05) + 0.35, 0.0, 1.0) * smoothstep(0.1, 0.9, vZ);
          if (soft <= 0.0) discard;
          // a rolling, ragged puff: two layers of noise turning at different rates, worn away as it ages
          float a = vD.z * 6.283 + vD.y * (vD.z - 0.5) * 2.0, c = cos(a), s = sin(a);
          vec2 p = mat2(c, -s, s, c) * q * 0.24;
          float n1 = texture2D(uTex, p + vD.z * 7.3).r, n2 = texture2D(uTex, p * 2.3 - vD.z * 3.1 + vD.y * 0.12).r;
          float n = n1 * 0.62 + n2 * 0.38, body = 1.0 - r2;
          float wear = mix(0.16, 0.42, vD.y);
          float al = smoothstep(wear, wear + 0.4, body * 0.75 + (n - 0.5) * 1.15) * vC.a * soft;
          if (al < 0.004) discard;
          float glow = vD.w; vec3 col;
          // smoke and dust take the light: round like a ball of cotton, dented by the noise
          vec3 nrm = normalize(vec3(q.x, -q.y, sqrt(max(0.05, 1.0 - r2))) + vec3(n1 - 0.5, n2 - 0.5, 0.0) * 1.3);
          float wrap = clamp(dot(nrm, uSunV) * 0.6 + 0.4, 0.0, 1.0);
          float thru = pow(clamp(-uSunV.z, 0.0, 1.0), 4.0) * (1.0 - al) * 0.8;   // glowing edges against the sun
          vec3 smoke = vC.rgb * (uSky * (0.75 + 0.25 * nrm.y) + uSunC * vSun * (wrap + thru)) * (0.72 + 0.5 * n);
          // fire cools from the middle outward and as it climbs
          float heat = clamp(body * 1.1 + (n - 0.5) * 1.6 - vD.y * 0.85, 0.0, 1.0);
          vec3 fire = vC.rgb * 0.6 * mix(vec3(0.16, 0.03, 0.01), mix(vec3(0.95, 0.5, 0.25), vec3(1.35, 1.3, 1.1), smoothstep(0.45, 0.95, heat)), smoothstep(0.0, 0.5, heat));
          float f = 1.0 - exp(-uFogD * uFogD * vZ * vZ);
          col = mix(mix(smoke, uFogC, f), fire * (1.0 - f), glow);
          gl_FragColor = vec4(col * al, al * mix(1.0, 0.7, glow));
        }`,
    });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.matrixAutoUpdate = false;
    this.geo = g;
  }
  // colours brighter than daylight are taken as fire
  emit(p, v, color, size, life, grow = 1.5, alpha = 0.55) {
    const i = this.i; this.i = (this.i + 1) % this.cap;
    this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
    this.vel[i * 3] = v.x; this.vel[i * 3 + 1] = v.y; this.vel[i * 3 + 2] = v.z;
    this.base[i * 4] = color.r; this.base[i * 4 + 1] = color.g; this.base[i * 4 + 2] = color.b; this.base[i * 4 + 3] = alpha;
    this.size[i] = size; this.life[i] = life; this.max[i] = life; this.grow[i] = grow; this.seed[i] = Math.random();
  }
  update(dt, camera) {
    const L = this.order; L.length = 0;
    const e = camera.matrixWorldInverse.elements, z0 = e[2], z1 = e[6], z2 = e[10];
    const drag = Math.max(0, 1 - 2.2 * dt);
    for (let i = 0; i < this.cap; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt; if (this.life[i] <= 0) continue;
      const o = i * 3;
      this.vel[o] *= drag; this.vel[o + 1] = this.vel[o + 1] * drag + 0.35 * dt; this.vel[o + 2] *= drag;
      this.pos[o] += this.vel[o] * dt; this.pos[o + 1] += this.vel[o + 1] * dt; this.pos[o + 2] += this.vel[o + 2] * dt;
      if (this.pos[o + 1] < 0.2 && this.vel[o + 1] < 0 && this.pos[o + 1] > -0.5) this.pos[o + 1] = 0.2;
      this.size[i] += this.grow[i] * dt;
      this.far[i] = this.pos[o] * z0 + this.pos[o + 1] * z1 + this.pos[o + 2] * z2; L.push(i);
    }
    const far = this.far; L.sort((a, b) => far[a] - far[b]);
    for (let k = 0; k < L.length; k++) {
      const i = L[k], t = 1 - this.life[i] / this.max[i], b = i * 4, d = k * 4;
      this.dPos[k * 3] = this.pos[i * 3]; this.dPos[k * 3 + 1] = this.pos[i * 3 + 1]; this.dPos[k * 3 + 2] = this.pos[i * 3 + 2];
      const r = this.base[b], g = this.base[b + 1], bl = this.base[b + 2];
      this.dCol[d] = r; this.dCol[d + 1] = g; this.dCol[d + 2] = bl;
      this.dCol[d + 3] = Math.min(1, this.base[b + 3] * 1.5 * (t < 0.1 ? t / 0.1 : 1 - (t - 0.1) / 0.9));
      this.dDat[d] = this.size[i] * 1.25; this.dDat[d + 1] = t; this.dDat[d + 2] = this.seed[i]; this.dDat[d + 3] = Math.max(r, g, bl) > 1.3 ? 1 : 0;
    }
    this.live = L.length; this.geo.setDrawRange(0, L.length);
    for (const [n, s] of [['position', 3], ['color', 4], ['data', 4]]) { const a = this.geo.attributes[n]; a.clearUpdateRanges(); if (L.length) { a.addUpdateRange(0, L.length * s); a.needsUpdate = true; } }
  }
}

class SparkSystem {
  constructor(scene, cap = 2500) {
    this.cap = cap; this.i = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(cap * 6); this.col = new Float32Array(cap * 6);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.p = new Float32Array(cap * 3); this.v = new Float32Array(cap * 3); this.life = new Float32Array(cap); this.max = new Float32Array(cap);
    this.c = new Float32Array(cap * 3); this.grav = new Float32Array(cap); this.stretch = new Float32Array(cap);
    const m = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.lines = new THREE.LineSegments(g, m); this.lines.frustumCulled = false;
    scene.add(this.lines); this.geo = g;
  }
  emit(p, v, color, life, grav = 1, stretch = 0.03) {
    const i = this.i; this.i = (this.i + 1) % this.cap;
    this.p[i * 3] = p.x; this.p[i * 3 + 1] = p.y; this.p[i * 3 + 2] = p.z;
    this.v[i * 3] = v.x; this.v[i * 3 + 1] = v.y; this.v[i * 3 + 2] = v.z;
    this.c[i * 3] = color.r; this.c[i * 3 + 1] = color.g; this.c[i * 3 + 2] = color.b;
    this.life[i] = life; this.max[i] = life; this.grav[i] = grav; this.stretch[i] = stretch;
  }
  update(dt) {
    for (let i = 0; i < this.cap; i++) {
      const o = i * 6;
      if (this.life[i] <= 0) { this.col[o] = this.col[o + 1] = this.col[o + 2] = this.col[o + 3] = this.col[o + 4] = this.col[o + 5] = 0; continue; }
      this.life[i] -= dt;
      const f = Math.max(0, this.life[i] / this.max[i]);
      this.v[i * 3 + 1] -= 20 * this.grav[i] * dt;
      const dr = Math.max(0, 1 - 1.5 * dt);
      this.v[i * 3] *= dr; this.v[i * 3 + 1] *= dr; this.v[i * 3 + 2] *= dr;
      let px = this.p[i * 3] += this.v[i * 3] * dt, py = this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt, pz = this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      if (py < 0.02 && this.grav[i] > 0) { this.p[i * 3 + 1] = 0.02; this.v[i * 3 + 1] *= -0.35; this.v[i * 3] *= 0.6; this.v[i * 3 + 2] *= 0.6; py = 0.02; }
      const s = this.stretch[i];
      this.pos[o] = px; this.pos[o + 1] = py; this.pos[o + 2] = pz;
      this.pos[o + 3] = px - this.v[i * 3] * s; this.pos[o + 4] = py - this.v[i * 3 + 1] * s; this.pos[o + 5] = pz - this.v[i * 3 + 2] * s;
      const k = f * f;
      this.col[o] = this.c[i * 3] * k; this.col[o + 1] = this.c[i * 3 + 1] * k * f; this.col[o + 2] = this.c[i * 3 + 2] * k * f;
      this.col[o + 3] = this.col[o] * 0.4; this.col[o + 4] = this.col[o + 1] * 0.3; this.col[o + 5] = this.col[o + 2] * 0.2;
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true;
  }
}

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.fx = new THREE.Group(); scene.add(this.fx); // hidden from the AO pass
    this.dust = new DustSystem(); // drawn by the particle pass (gfx.js), not the scene
    this.sparks = new SparkSystem(scene);
    // shockwave spheres
    this.waves = [];
    const waveMat = () => new THREE.ShaderMaterial({
      uniforms: { uO: { value: 0 }, uC: { value: new THREE.Color(1.6, 1.5, 1.3) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform float uO; uniform vec3 uC; varying vec3 vN; varying vec3 vV; void main(){ float f=1.-abs(dot(vN,vV)); f=pow(f,5.); gl_FragColor=vec4(uC*f*uO*0.55, 1.); }`,
    });
    const sg = new THREE.SphereGeometry(1, 32, 20);
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(sg, waveMat()); m.visible = false; this.fx.add(m); this.waves.push({ m, t: 0, d: 0, r: 0 }); }
    // ground rings
    this.rings = [];
    const ringTex = radialTex('rgba(255,255,255,0)', 'rgba(255,255,255,1)');
    const rg = new THREE.RingGeometry(0.7, 1, 64); rg.rotateX(-Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xd8cfc0, transparent: true, opacity: 0, depthWrite: false, alphaMap: ringTex }));
      m.visible = false; this.fx.add(m); this.rings.push({ m, t: 0, d: 0, r: 0 });
    }
    // laser beams
    this.beamWide = 1; this.slashes = [];
    this.beams = [];
    const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(12, 9, 4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 0.9, 0.1), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
    const cg = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true); cg.translate(0, 0.5, 0);
    for (let i = 0; i < 2; i++) {
      const core = new THREE.Mesh(cg, coreMat), glow = new THREE.Mesh(cg, glowMat);
      core.visible = glow.visible = false; this.fx.add(core); this.fx.add(glow);
      this.beams.push({ core, glow });
    }
    this.glowMat = glowMat; this.coreMat = coreMat;
    const flare = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: radialTex('rgba(255,220,140,1)', 'rgba(255,120,20,0)'), color: new THREE.Color(6, 3, 1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    flare.visible = false; this.fx.add(flare); this.flare = flare;
    this.laserLight = new THREE.PointLight(0xffa040, 0, 14, 1.6); scene.add(this.laserLight);
    this.punchLight = new THREE.PointLight(0xfff0d0, 0, 30, 1.5); scene.add(this.punchLight);
    // scorch decals on the ground
    this.scorchCap = 400; this.scorchI = 0;
    const sm = new THREE.MeshStandardMaterial({ map: scorchTex(), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 });
    const sgeo = new THREE.PlaneGeometry(1, 1); sgeo.rotateX(-Math.PI / 2);
    this.scorch = new THREE.InstancedMesh(sgeo, sm, this.scorchCap); this.scorch.count = 0; this.scorch.frustumCulled = false; this.scorch.receiveShadow = true;
    scene.add(this.scorch);
  }

  wave(p, r, dur = 0.35, color = null) {
    const w = this.waves.find((w) => w.t <= 0) || this.waves[0];
    w.m.position.copy(p); w.t = dur; w.d = dur; w.r = r; w.m.visible = true;
    w.m.material.uniforms.uC.value.copy(color || new THREE.Color(1.6, 1.5, 1.3));
  }
  ring(p, r, dur = 0.6) {
    const w = this.rings.find((w) => w.t <= 0) || this.rings[0];
    w.m.position.set(p.x, 0.06, p.z); w.t = dur; w.d = dur; w.r = r; w.m.visible = true;
  }
  addScorch(p, size) {
    const i = this.scorchI; this.scorchI = (this.scorchI + 1) % this.scorchCap;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(p.x, 0.02 + (i % 7) * 0.001, p.z), new THREE.Quaternion().setFromAxisAngle(_y, Math.random() * 6.28), new THREE.Vector3(size, 1, size));
    this.scorch.setMatrixAt(i, m);
    this.scorch.count = Math.max(this.scorch.count, i + 1);
    this.scorch.instanceMatrix.needsUpdate = true;
  }

  setBeam(i, from, to, on, t) {
    const b = this.beams[i];
    b.core.visible = b.glow.visible = on;
    if (!on) return;
    _v.subVectors(to, from);
    const len = _v.length();
    _v.divideScalar(len);
    for (const m of [b.core, b.glow]) { m.position.copy(from); m.quaternion.setFromUnitVectors(_y, _v); }
    const flick = 0.85 + Math.sin(t * 90 + i) * 0.1 + Math.random() * 0.1;
    const w = flick * this.beamWide;
    b.core.scale.set(0.022 * w, len, 0.022 * w);
    b.glow.scale.set(0.075 * w, len, 0.075 * w);
  }

  // Three claw cuts hanging in the air: thin crescents swept round p, in the plane of dir turned by roll about it.
  // The sign of roll says which hand; the cut runs from high outside to low inside.
  slash(p, dir, roll, size = 1.7, color = null) {
    let S = this.slashes.find((q) => q.t <= 0);
    if (!S) {
      if (!this.slashGeo) {
        const N = 26, pos = [], col = [], idx = [];
        for (const k of [-1, 0, 1]) for (let i = 0; i <= N; i++) {
          const u = i / N, a = -1.15 + u * 2.3, w = 0.055 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.97 + 0.015)), 0.8) * (0.35 + u), r = 1 - Math.abs(k) * 0.06, b = Math.pow(u, 1.6) * Math.min(1, (1 - u) * 7);
          for (const e of [-w * 1.6, w * 0.4]) { pos.push(Math.cos(a) * (r + e), Math.sin(a) * (r + e), k * 0.13); col.push(b, b, b); }
          if (i < N) { const o = pos.length / 3 - 2; idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
        }
        this.slashGeo = new THREE.BufferGeometry(); this.slashGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); this.slashGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); this.slashGeo.setIndex(idx);
      }
      S = { t: 0, m: new THREE.Mesh(this.slashGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false })), q: new THREE.Quaternion() };
      S.m.frustumCulled = false; this.fx.add(S.m); this.slashes.push(S);
    }
    const x = dir.clone().normalize(), side = new THREE.Vector3().crossVectors(x, Math.abs(x.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : _y).normalize(), up = new THREE.Vector3().crossVectors(side, x);
    const y = up.multiplyScalar(-Math.cos(roll)).addScaledVector(side, Math.sin(roll)).normalize();
    S.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)));
    S.t = 0.2; S.c = color || new THREE.Color(1.25, 1.4, 1.75); S.m.position.copy(p); S.m.scale.setScalar(size); S.m.visible = true; this._poseSlash(S);
  }
  _poseSlash(S) {
    const u = 1 - S.t / 0.2; S.m.quaternion.copy(S.q).multiply(_q.setFromAxisAngle(_z, -0.9 + 1.2 * Math.min(1, u * 2)));
    S.m.material.color.copy(S.c).multiplyScalar(1 - u * u);
  }

  setLaserColors(core, glow, wide = 1) {
    this.beamWide = wide;
    this.coreMat.color.copy(core); this.glowMat.color.copy(glow);
  }

  clearScorch() { this.scorch.count = 0; this.scorchI = 0; }

  update(dt, camera, frozen = false) {
    this.dust.update(frozen ? 0 : dt, camera); this.sparks.update(frozen ? 0 : dt); // particles hang in frozen time
    for (const w of this.waves) {
      if (w.t <= 0) continue;
      w.t -= dt; const t = 1 - Math.max(0, w.t) / w.d;
      const s = w.r * (0.25 + 0.75 * Math.pow(t, 0.5));
      w.m.scale.setScalar(s);
      w.m.material.uniforms.uO.value = (1 - t) * 1.6;
      if (w.t <= 0) w.m.visible = false;
    }
    for (const w of this.rings) {
      if (w.t <= 0) continue;
      w.t -= dt; const t = 1 - Math.max(0, w.t) / w.d;
      w.m.scale.setScalar(w.r * (0.2 + 0.8 * Math.pow(t, 0.6)));
      w.m.material.opacity = (1 - t) * 0.7;
      if (w.t <= 0) w.m.visible = false;
    }
    for (const S of this.slashes) if (S.t > 0) { S.t -= dt; if (S.t > 0) this._poseSlash(S); else S.m.visible = false; }
    this.punchLight.intensity *= Math.max(0, 1 - dt * 10);
    if (this.flare.visible) this.flare.quaternion.copy(camera.quaternion);
  }
}
