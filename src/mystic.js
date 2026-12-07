// Zenith's mystic arts and healing factor (original designs).
//   Healing factor (passive): wounds knit fast. Regeneration starts almost at once and runs at twice the usual
//     rate, a little keeps going even mid-fight, and once every 45 s a blow that would drop Zenith is shrugged off.
//   Z  MEND: a cocoon of light; untouchable while it closes every wound in two seconds.
//   M  SIGIL SHIELD: a turning rune mandala in front of Zenith that soaks up hits, and throws back whatever is
//     close when it is cast.
//   U  BINDING RUNES: rings of light lock every enemy nearby in place for five seconds.
import * as THREE from 'three';

const _v = new THREE.Vector3(), _a = new THREE.Vector3();
const VIO = new THREE.Color(1.3, 0.75, 2.6);

function sigilTex() {
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d');
  x.translate(S / 2, S / 2); x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.lineCap = 'round';
  const ring = (r, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.stroke(); };
  ring(246, 8); ring(226, 3); ring(170, 5); ring(150, 2); ring(70, 4);
  // runes between the outer rings
  for (let i = 0; i < 36; i++) {
    x.save(); x.rotate(i / 36 * Math.PI * 2); x.translate(0, -236); x.lineWidth = 3;
    const k = (i * 7) % 5; x.beginPath();
    if (k === 0) { x.moveTo(-5, -6); x.lineTo(5, 6); x.moveTo(5, -6); x.lineTo(-5, 6); }
    else if (k === 1) { x.moveTo(0, -7); x.lineTo(0, 7); x.moveTo(-5, -2); x.lineTo(5, -2); }
    else if (k === 2) { x.arc(0, 0, 5, 0, Math.PI * 1.5); }
    else if (k === 3) { x.moveTo(-5, 6); x.lineTo(0, -7); x.lineTo(5, 6); }
    else { x.moveTo(-6, 0); x.lineTo(6, 0); x.moveTo(-3, -6); x.lineTo(-3, 6); }
    x.stroke(); x.restore();
  }
  // two interlocked squares and a star of spokes
  x.lineWidth = 4;
  for (const r of [0, Math.PI / 4]) { x.save(); x.rotate(r); x.strokeRect(-150 / Math.SQRT2, -150 / Math.SQRT2, 300 / Math.SQRT2, 300 / Math.SQRT2); x.restore(); }
  x.lineWidth = 2; for (let i = 0; i < 12; i++) { x.save(); x.rotate(i / 12 * Math.PI * 2); x.beginPath(); x.moveTo(0, -70); x.lineTo(0, -150); x.stroke(); x.restore(); }
  for (let i = 0; i < 6; i++) { x.save(); x.rotate(i / 6 * Math.PI * 2); x.beginPath(); x.arc(0, -110, 14, 0, Math.PI * 2); x.stroke(); x.restore(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function runeBandTex() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 32; const x = cv.getContext('2d');
  x.strokeStyle = '#fff'; x.lineWidth = 2; x.strokeRect(1, 3, 510, 26);
  for (let i = 0; i < 24; i++) { const cx = 10 + i * 21; x.beginPath(); x.moveTo(cx, 9); x.lineTo(cx + 8, 23); x.moveTo(cx + 8, 9); x.lineTo(cx + ((i % 3) * 4), 23); x.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class MysticArts {
  constructor(g) {
    // g: { scene, fx, sfx, banner, shake, player, game, chest(), targets(), blastAll(p, r, s, dir, up), knock(p, r, k) }
    this.g = g;
    this.mendT = 0; this.mendCool = 0;
    this.shieldT = 0; this.shieldHp = 0; this.shieldCool = 0;
    this.bindCool = 0; this.bound = [];
    this.saveCool = 0; this.healK = 0;
    // the sigil
    this.sigilMat = new THREE.MeshBasicMaterial({ map: sigilTex(), color: VIO, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.sigil = new THREE.Group();
    const big = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), this.sigilMat), small = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), this.sigilMat);
    small.position.z = 0.05; big.userData.noOutline = small.userData.noOutline = true;
    this.sigil.add(big, small); this.sigilBig = big; this.sigilSmall = small;
    this.sigil.visible = false; g.scene.add(this.sigil);
    // the cocoon
    this.cocoonMat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uK: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vP = position; vec4 w = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }',
      fragmentShader: `uniform float uT; uniform float uK; varying vec3 vN; varying vec3 vV; varying vec3 vP;
        void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.2);
          float bands = 0.5 + 0.5 * sin(vP.y * 9.0 - uT * 6.0 + sin(atan(vP.x, vP.z) * 5.0 + uT) * 1.5);
          vec3 c = mix(vec3(0.45, 0.25, 0.95), vec3(0.85, 0.75, 1.1), bands * bands) * (0.06 + 0.9 * f);
          gl_FragColor = vec4(c * uK, 1.0); }`,
    });
    this.cocoon = new THREE.Mesh(new THREE.SphereGeometry(1.7, 32, 20), this.cocoonMat); this.cocoon.scale.y = 1.35;
    this.cocoon.userData.noOutline = true; this.cocoon.visible = false; g.scene.add(this.cocoon);
    // binding rings (shared geometry; one pair per bound enemy)
    this.ringGeo = new THREE.TorusGeometry(1, 0.06, 8, 48);
    const band = runeBandTex(); band.repeat.set(6, 1);
    this.ringMat = new THREE.MeshBasicMaterial({ color: VIO, map: band, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  }

  get shieldUp() { return this.shieldT > 0 && this.shieldHp > 0; }
  get mending() { return this.mendT > 0; }

  // ------------------------------------------------------------ Z: mend
  mend() {
    const g = this.g;
    if (this.mendT > 0) return;
    if (this.mendCool > 0) { g.banner('MEND', `${Math.ceil(this.mendCool)} s`, 0.7); return; }
    this.mendT = 2; this.mendCool = 20; this.cocoon.visible = true;
    g.game.invuln = Math.max(g.game.invuln, 2.1);
    g.sfx.freeze?.(true); setTimeout(() => g.sfx.freeze?.(false), 80);
    g.banner('MEND', 'every wound closes', 1.2);
  }

  // ------------------------------------------------------------ M: sigil shield
  sigilShield() {
    const g = this.g;
    if (this.shieldUp) { this.shieldT = 0; return; }
    if (this.shieldCool > 0) { g.banner('SIGIL SHIELD', `${Math.ceil(this.shieldCool)} s`, 0.7); return; }
    this.shieldT = 8; this.shieldHp = 320; this.shieldCool = 14; this.flash = 1; this.sigil.visible = true;
    const c = g.chest();
    g.blastAll(c, 12, 32, null, 0.5); // casting it throws back whatever is close
    g.fx.wave(c, 9, 0.35, VIO.clone());
    g.sfx.clang?.(); g.shake(0.15);
    g.banner('SIGIL SHIELD', 'M again to drop it', 1);
  }
  // a hit on the shield: returns true when it took the damage
  absorb(d) {
    if (!this.shieldUp) return false;
    this.shieldHp -= d; this.flash = 1;
    const p = this.sigil.position;
    this.g.fx.sparks.emit(p, _v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(8), VIO, 0.3, 0.5, 0.05);
    if (this.shieldHp <= 0) { this.shieldT = 0; this.g.fx.wave(p.clone(), 6, 0.3, VIO.clone()); this.g.banner('SIGIL SHIELD', 'shattered', 0.9); }
    return true;
  }

  // ------------------------------------------------------------ U: binding runes
  bind() {
    const g = this.g;
    if (this.bindCool > 0) { g.banner('BINDING RUNES', `${Math.ceil(this.bindCool)} s`, 0.7); return; }
    const c = g.chest(); let n = 0;
    for (const T of g.targets()) {
      if (T.pos().distanceTo(c) > 60 || this.bound.some((B) => B.T.key === T.key) || T.isPinned?.()) continue;
      T.freeze(true);
      const r = T.r || 1.2, rings = [0, 1].map((i) => { const m = new THREE.Mesh(this.ringGeo, this.ringMat); m.scale.setScalar(r * (1.15 + i * 0.25)); m.userData.noOutline = true; g.scene.add(m); return m; });
      this.bound.push({ T, rings, t: 5, r, spin: Math.random() * 6 });
      g.fx.wave(T.pos().clone().setY(T.pos().y + r * 0.5), r * 2.5, 0.3, VIO.clone());
      n++;
    }
    if (!n) { g.banner('BINDING RUNES', 'nothing in reach', 0.8); return; }
    this.bindCool = 16;
    g.sfx.freeze?.(true); setTimeout(() => g.sfx.freeze?.(false), 120);
    g.banner('BINDING RUNES', `${n} bound · 5 s`, 1.2);
  }
  _unbind(B) { B.T.freeze(false); for (const m of B.rings) this.g.scene.remove(m); }

  // ------------------------------------------------------------ the healing factor
  // called from the game's damage handler when a hit would drop Zenith: true means it was shrugged off
  cheatDeath() {
    const g = this.g;
    if (this.saveCool > 0) return false;
    this.saveCool = 45; g.game.php = g.game.pmax * 0.35; g.game.invuln = 1.5; this.healK = 1;
    g.fx.wave(g.chest(), 8, 0.4, VIO.clone()); g.shake(0.3);
    g.banner('UNBREAKABLE', 'the healing factor holds', 1.6);
    return true;
  }

  // per frame while Zenith is the hero (dt: real time). Returns the extra healing this frame.
  update(dt, time, active) {
    const g = this.g, G = g.game;
    this.mendCool = Math.max(0, this.mendCool - dt); this.shieldCool = Math.max(0, this.shieldCool - dt);
    this.bindCool = Math.max(0, this.bindCool - dt); this.saveCool = Math.max(0, this.saveCool - dt);
    this.flash = Math.max(0, (this.flash || 0) - dt * 4);
    if (!active) { this.shieldT = 0; this.mendT = 0; }
    const c = g.chest(), pl = g.player;
    // healing factor: kicks in fast and runs hot; a trickle even mid-fight
    if (active && G.php < G.pmax) {
      G.regenT = Math.min(G.regenT, 0.8);
      const rate = (G.regenT <= 0 ? 24 : 6) + (this.mendT > 0 ? G.pmax / 1.6 : 0);
      G.php = Math.min(G.pmax, G.php + rate * dt);
      this.healK = Math.min(1, this.healK + dt * 3);
    } else this.healK = Math.max(0, this.healK - dt * 2);
    if (this.healK > 0.05 && Math.random() < this.healK * 0.6) {
      // wounds knitting: motes drawn in to the body
      _v.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).normalize().multiplyScalar(1.1);
      g.fx.sparks.emit(_a.copy(c).add(_v), _v.multiplyScalar(-1.6), new THREE.Color(0.9, 0.8, 1.6), 0.35, 0, 0.03);
    }
    // the cocoon
    if (this.mendT > 0) {
      this.mendT -= dt;
      this.cocoon.position.copy(c); this.cocoonMat.uniforms.uT.value = time;
      this.cocoonMat.uniforms.uK.value = Math.min(1, (2 - this.mendT) * 4, this.mendT * 4);
      if (Math.random() < 0.7) g.fx.sparks.emit(_a.copy(c).add(_v.set((Math.random() - 0.5) * 3, -1.5, (Math.random() - 0.5) * 3)), _v.set(0, 3 + Math.random() * 3, 0), new THREE.Color(1, 0.9, 1.8), 0.6, 0, 0.04);
      if (this.mendT <= 0) { this.cocoon.visible = false; G.php = G.pmax; g.fx.wave(c, 6, 0.3, VIO.clone()); }
    }
    // the sigil floats ahead of Zenith, facing where it looks
    if (this.shieldT > 0) {
      this.shieldT -= dt;
      const f = _v.set(Math.sin(pl.camYaw) * Math.cos(pl.camPitch), Math.sin(pl.camPitch), Math.cos(pl.camYaw) * Math.cos(pl.camPitch));
      this.sigil.position.copy(c).addScaledVector(f, 1.5);
      this.sigil.lookAt(_a.copy(this.sigil.position).add(f));
      this.sigilBig.rotation.z = time * 0.8; this.sigilSmall.rotation.z = -time * 1.6;
      const k = Math.min(1, this.shieldT * 3) * (0.55 + 0.45 * Math.min(1, this.shieldHp / 320));
      this.sigilMat.color.copy(VIO).multiplyScalar(k * (1 + this.flash * 1.5));
      if (this.shieldT <= 0) this.sigil.visible = false;
    } else this.sigil.visible = false;
    // bound enemies: hold them, spin the rings, let them go
    for (const B of this.bound) {
      B.t -= dt;
      const p = B.T.pos();
      B.rings.forEach((m, i) => {
        m.position.set(p.x, p.y + B.r * (0.4 + i * 0.6), p.z);
        m.rotation.set(Math.PI / 2 + Math.sin(time * 2 + B.spin + i) * 0.35, 0, time * (i ? -2 : 2));
      });
      B.T.hold?.();
      if (B.t <= 0) this._unbind(B);
    }
    this.bound = this.bound.filter((B) => B.t > 0);
  }

  clear() {
    for (const B of this.bound) this._unbind(B);
    this.bound = []; this.shieldT = 0; this.mendT = 0; this.sigil.visible = false; this.cocoon.visible = false;
  }
}
