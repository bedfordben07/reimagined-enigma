// Spectre V-01: violet beveled armour, gold neck pistons, gunmetal
// joints and a crimson mono-eye. Built from lathed and bevel-extruded sub-assemblies (no raw
// boxes) and driven by the shared Robot animation rig.
import * as THREE from 'three';
import { Robot } from './robot.js?v=1798068434';
import { fabricTex, satinTex, paintedArmorTex, pbr } from './textures.js?v=1798068434';

import { V2, lathe, loft, plate, extrude, roundRect, symShape, smoothSym } from './geom.js?v=1798068434';

export class Spectre extends Robot {
  constructor() {
    super();
    this.name = 'Spectre V-01';
    this.eyeColor = new THREE.Color(1, 0.08, 0.05);
    this.eyeIntensity = 6;
    this.laserCore = new THREE.Color(12, 3.2, 2.4);
    this.laserGlow = new THREE.Color(4, 0.25, 0.12);
  }

  build() {
    const violet = pbr(paintedArmorTex(9, '#b2a0c8', 0.42), { metalness: 1, clearcoat: 0.2, clearcoatRoughness: 0.5 }, THREE.MeshPhysicalMaterial);
    const violetDark = pbr(paintedArmorTex(10, '#83729e', 0.48), { metalness: 1 });
    const gun = pbr(satinTex(41, '#2d3337', 0.35), { metalness: 0.85 });
    const gold = pbr(satinTex(42, '#d6a242', 0.28), { metalness: 1 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x15191c, roughness: 0.62, metalness: 0.1 });
    const tanT = fabricTex(21, '#a99a82');
    for (const t of Object.values(tanT)) t.repeat.set(7, 7); // a fine weave, not knitting
    const tan = pbr(tanT, { roughness: 0.85 / 0.95 }); tan.normalScale.set(0.35, 0.35);
    const lining = new THREE.MeshStandardMaterial({ color: 0x10171a, roughness: 0.9, metalness: 0, side: THREE.BackSide });
    this.eyeMat = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff1a10, emissiveIntensity: 6, roughness: 0.15 });
    const lens = new THREE.MeshPhysicalMaterial({ color: 0x050505, roughness: 0.05, metalness: 0, clearcoat: 1, transmission: 0, transparent: true, opacity: 0.35 });
    this.jetMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.6, 0.4), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });

    const M = (geo, mat, parent, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
      parent.add(m); return m;
    };
    const toX = (g) => g.rotateZ(Math.PI / 2); // lathe axis Y -> X

    this.root = new THREE.Group();
    this.body = new THREE.Group(); this.body.position.y = 1.15; this.root.add(this.body);

    // ---------------- pelvis + belt
    M(lathe([[0, 0.1], [0.16, 0.1], [0.2, 0.06], [0.21, -0.04], [0.17, -0.12], [0, -0.13]], 40), tan, this.body, 0, -0.02, 0).scale.z = 0.75;
    M(new THREE.TorusGeometry(0.205, 0.035, 12, 48), rubber, this.body, 0, 0.08, 0).rotation.x = Math.PI / 2;
    this.body.children[this.body.children.length - 1].scale.set(1, 0.78, 1);
    M(extrude(roundRect(0.09, 0.065, 0.015), 0.015, 0.008), gold, this.body, 0, 0.08, 0.165);
    M(new THREE.TorusGeometry(0.02, 0.006, 8, 20), gun, this.body, 0, 0.08, 0.183);

    // ---------------- ribbed mechanical waist
    this.spine = new THREE.Group(); this.spine.position.y = 0.12; this.body.add(this.spine);
    const rib = [];
    for (let i = 0; i <= 6; i++) { const y = 0.2 - i * 0.033; rib.push([i % 2 ? 0.13 : 0.15, y]); }
    M(lathe([[0, 0.21], ...rib, [0, -0.01]], 40), gun, this.spine, 0, 0, 0).scale.z = 0.8;
    for (const sx of [-0.075, 0.075]) {
      M(lathe([[0.016, 0.12], [0.016, -0.12]], 12), gold, this.spine, sx, 0.09, 0.115);
      M(lathe([[0.026, 0.03], [0.026, -0.03]], 12), gun, this.spine, sx, 0.0, 0.115);
    }

    // ---------------- armoured torso: a dark body under plates that follow its curves
    this.chest = new THREE.Group(); this.chest.position.y = 0.22; this.spine.add(this.chest);
    const TORSO = [[0.565, 0.08, 0.07, -0.015], [0.55, 0.14, 0.1, -0.015, 2.2], [0.5, 0.225, 0.13, -0.01, 2.4], [0.42, 0.262, 0.156, 0, 2.6], [0.31, 0.258, 0.166, 0.004, 2.6], [0.19, 0.225, 0.152, 0.004, 2.5], [0.08, 0.185, 0.13, 0, 2.4], [0, 0.155, 0.112, 0, 2.3], [-0.025, 0.12, 0.09], [-0.03, 0, 0]];
    M(loft(TORSO, 48), rubber, this.chest);
    for (const sx of [-1, 1]) {
      M(plate(TORSO, [[0.05 * sx, 0.475], [1.0 * sx, 0.5], [1.2 * sx, 0.3], [0.2 * sx, 0.285]], 0.028, [0.012, 0.016], 22, 14), violet, this.chest);
      M(plate(TORSO, [[0.44 * sx, 0.262], [1.2 * sx, 0.275], [1.02 * sx, 0.05], [0.42 * sx, 0.03]], 0.018, [0, 0.008], 16, 14), violetDark, this.chest);
      M(plate(TORSO, [[1.3 * sx, 0.29], [2.0 * sx, 0.31], [1.9 * sx, 0.07], [1.12 * sx, 0.05]], 0.022, [0, 0], 16, 12), violet, this.chest);
      M(plate(TORSO, [[(Math.PI - 0.06) * sx, 0.49], [(Math.PI - 1.02) * sx, 0.49], [(Math.PI - 1.0) * sx, 0.26], [(Math.PI - 0.06) * sx, 0.2]], 0.028, [0, 0], 22, 14), violet, this.chest);
      M(plate(TORSO, [[(Math.PI - 0.06) * sx, 0.175], [(Math.PI - 0.96) * sx, 0.235], [(Math.PI - 0.85) * sx, 0.04], [(Math.PI - 0.06) * sx, 0.02]], 0.018, [0, 0], 16, 12), violetDark, this.chest);
      // over the shoulders, from the collar to the arm
      M(plate(TORSO, [[1.1 * sx, 0.545], [2.05 * sx, 0.545], [2.0 * sx, 0.45], [1.14 * sx, 0.45]], 0.03, [0, 0], 14, 8), violet, this.chest);
    }
    // sternum vent
    M(plate(TORSO, [[-0.36, 0.262], [0.36, 0.262], [0.32, 0.06], [-0.32, 0.06]], 0.014, [0, 0], 12, 10), gun, this.chest);
    for (let i = 0; i < 5; i++) M(extrude(roundRect(0.1, 0.011, 0.005), 0.012, 0.004), rubber, this.chest, 0, 0.09 + i * 0.034, 0.142 + i * 0.0065);
    // high armoured collar
    const collar = [[0.165, 0.09], [0.172, 0.04], [0.19, -0.05], [0.2, -0.09]];
    M(lathe(collar, 48), violetDark, this.chest, 0, 0.62, -0.03);
    M(lathe(collar.map(([r, y]) => [r - 0.012, y]), 48), lining, this.chest, 0, 0.62, -0.03);

    // ---------------- neck with gold pistons
    this.neck = new THREE.Group(); this.neck.position.y = 0.55; this.chest.add(this.neck);
    M(lathe([[0, 0.17], [0.055, 0.17], [0.06, 0.12], [0.055, 0.06], [0.07, 0.0], [0.075, -0.03], [0, -0.03]], 32), rubber, this.neck, 0, 0, 0);
    for (const [px, pz] of [[-0.075, 0.03], [0.075, 0.03], [0, -0.075]]) {
      M(lathe([[0.0, 0.2], [0.014, 0.2], [0.014, 0.09], [0.022, 0.085], [0.024, -0.02], [0.03, -0.03], [0.03, -0.06], [0, -0.06]], 16), gold, this.neck, px, 0.0, pz);
    }

    // ---------------- helmet
    this.head = new THREE.Group(); this.head.position.y = 0.18; this.neck.add(this.head);
    const dome = [[0, 0.26], [0.05, 0.255], [0.1, 0.235], [0.135, 0.19], [0.152, 0.12], [0.152, 0.05], [0.142, -0.0], [0.115, -0.04], [0.06, -0.055], [0, -0.055]];
    M(lathe(dome, 64), violet, this.head, 0, 0, -0.01).scale.z = 1.08;
    // crest
    const crest = new THREE.Shape(); crest.moveTo(-0.12, 0); crest.quadraticCurveTo(0, 0.07, 0.14, 0.0); crest.lineTo(0.12, -0.02); crest.lineTo(-0.1, -0.02);
    const cr = M(extrude(crest, 0.03, 0.01), violetDark, this.head, 0, 0.245, -0.02); cr.rotation.y = Math.PI / 2;
    // black face band wrapping the front
    M(lathe(dome.slice(3, 8).map(([r, y]) => [r + 0.004, y]), 48, -1.05, 2.1), rubber, this.head, 0, 0.0, -0.002).scale.z = 1.09;
    // mono-eye: gunmetal bezel, crimson emitter, glossy lens
    const bez = M(lathe([[0.045, 0.012], [0.05, 0.0], [0.045, -0.012], [0.03, -0.012], [0.03, 0.012], [0.045, 0.012]], 32), gun, this.head, 0, 0.1, 0.152);
    bez.rotation.x = Math.PI / 2;
    const eye = M(new THREE.SphereGeometry(0.03, 24, 16), this.eyeMat, this.head, 0, 0.1, 0.152);
    eye.castShadow = false;
    M(new THREE.SphereGeometry(0.034, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), lens, this.head, 0, 0.1, 0.158).rotation.x = Math.PI / 2;
    this.eyes = [eye];
    for (const sx of [-1, 1]) {
      // gold ear rings around gunmetal hubs
      const ringG = toX(lathe([[0.062, 0.022], [0.07, 0.0], [0.062, -0.022], [0.045, -0.022], [0.045, 0.022], [0.062, 0.022]], 40));
      M(ringG, gold, this.head, 0.15 * sx, 0.08, -0.01);
      M(toX(lathe([[0, 0.03], [0.035, 0.03], [0.042, 0.0], [0.035, -0.03], [0, -0.03]], 24)), gun, this.head, 0.15 * sx, 0.08, -0.01);
      // antenna fins
      const fin = new THREE.Shape(); fin.moveTo(-0.035, 0); fin.lineTo(0.035, 0); fin.quadraticCurveTo(0.02, 0.12, 0.0, 0.2); fin.quadraticCurveTo(-0.025, 0.1, -0.035, 0);
      const fm = M(extrude(fin, 0.012, 0.008), violet, this.head, 0.08 * sx, 0.2, -0.02);
      fm.rotation.set(0, Math.PI / 2, -0.2 * sx);
    }

    // ---------------- arms
    this.arms = {};
    for (const side of [-1, 1]) {
      const sh = new THREE.Group(); sh.position.set(0.375 * side, 0.42, 0); this.chest.add(sh);
      // pauldron dome facing outward with a rolled lip
      const pd = lathe([[0, 0.125], [0.08, 0.112], [0.135, 0.07], [0.162, 0.0], [0.168, -0.055], [0.176, -0.07], [0.165, -0.085], [0.14, -0.08], [0.0, -0.075]], 48, 0, Math.PI * 2, 4);
      const pm = M(pd, violet, sh, 0.05 * side, 0.0, 0); pm.rotation.z = -side * Math.PI / 2 * 0.85; pm.scale.set(1, 0.9, 1.05);
      M(toX(lathe([[0, 0.05], [0.07, 0.05], [0.08, 0.0], [0.07, -0.05], [0, -0.05]], 32)), gun, sh, 0.0, 0.0, 0);
      // upper arm
      const UPPER = [[0.0, 0.03, 0.03], [-0.03, 0.07, 0.072], [-0.12, 0.084, 0.092, 0.004, 2.1], [-0.24, 0.085, 0.094, 0.003, 2.1], [-0.35, 0.074, 0.078], [-0.4, 0.06, 0.062], [-0.41, 0, 0]];
      M(loft(UPPER, 32), rubber, sh, 0.04 * side, -0.04);
      for (const a of [0, Math.PI]) M(plate(UPPER, [[a - 1.45, -0.06], [a + 1.45, -0.06], [a + 1.3, -0.345], [a - 1.3, -0.345]], 0.014, [0, 0.022], 22), violet, sh, 0.04 * side, -0.04);
      const el = new THREE.Group(); el.position.set(0.04 * side, -0.47, 0); sh.add(el);
      M(toX(lathe([[0, 0.08], [0.06, 0.08], [0.075, 0.05], [0.075, -0.05], [0.06, -0.08], [0, -0.08]], 32)), gun, el, 0, 0, 0);
      // flared gauntlet forearm: three long plates over a dark core, with a rolled cuff
      const FORE = [[0.0, 0.03, 0.03], [-0.02, 0.066, 0.068], [-0.1, 0.09, 0.096, 0.002, 2.1], [-0.22, 0.102, 0.108, 0, 2.1], [-0.36, 0.118, 0.122, 0, 2.1], [-0.42, 0.122, 0.126], [-0.44, 0.1, 0.1], [-0.445, 0, 0]];
      M(loft(FORE, 36), rubber, el, 0, -0.03, 0);
      for (const a of [0, 1, 2]) { const h = side * Math.PI / 2 + a * Math.PI * 2 / 3; M(plate(FORE, [[h - 0.97, -0.05], [h + 0.97, -0.05], [h + 0.98, -0.36], [h - 0.98, -0.36]], 0.014, [0.014, 0], 18), violet, el, 0, -0.03, 0); }
      M(lathe([[0.126, 0.03], [0.142, 0.022], [0.147, -0.01], [0.14, -0.035], [0.122, -0.04]], 44, 0, Math.PI * 2, 4), violetDark, el, 0, -0.42, 0);
      M(lathe([[0.1, 0.03], [0.095, -0.02], [0.08, -0.035], [0, -0.035]], 40), gun, el, 0, -0.48, 0);
      if (side === 1) {
        // retractable mini-gatling along the outer forearm
        const gat = new THREE.Group(); gat.position.set(0.165, -0.28, 0.0); el.add(gat);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          M(lathe([[0.013, 0.22], [0.013, -0.2], [0.016, -0.21], [0.016, -0.23], [0, -0.23]], 10), rubber, gat, Math.cos(a) * 0.033, 0, Math.sin(a) * 0.033);
        }
        M(lathe([[0, 0.17], [0.05, 0.17], [0.058, 0.12], [0.058, 0.08], [0.05, 0.06], [0, 0.06]], 24), gun, gat, 0, 0, 0);
        M(new THREE.TorusGeometry(0.055, 0.012, 8, 28), gold, gat, 0, -0.16, 0).rotation.x = Math.PI / 2;
      }
      // clawed gauntlet hand
      const hand = new THREE.Group(); hand.position.set(0, -0.52, 0); el.add(hand);
      const palm = smoothSym([[0.05, -0.07], [0.075, -0.04], [0.075, 0.03], [0.06, 0.06], [0.0, 0.065]]);
      M(extrude(palm, 0.05, 0.022), rubber, hand, 0, -0.06, 0);
      M(extrude(roundRect(0.1, 0.06, 0.02), 0.012, 0.01), gun, hand, 0, -0.04, 0.042);
      const fingers = new THREE.Group(); fingers.position.set(0, -0.13, 0); hand.add(fingers);
      const seg = extrude(roundRect(0.024, 0.055, 0.01), 0.02, 0.008);
      const clawG = lathe([[0.0, 0.0], [0.013, -0.005], [0.01, -0.04], [0.0, -0.075]], 10);
      for (let f = 0; f < 4; f++) {
        const x = -0.05 + f * 0.033;
        const k1 = new THREE.Group(); k1.position.set(x, 0, 0); fingers.add(k1);
        M(seg, rubber, k1, 0, -0.03, 0);
        const k2 = new THREE.Group(); k2.position.set(0, -0.065, 0); k2.rotation.x = -0.25; k1.add(k2);
        M(seg, rubber, k2, 0, -0.025, 0);
        const c = M(clawG, gun, k2, 0, -0.055, 0.004); c.rotation.x = -0.3;
      }
      const th = new THREE.Group(); th.position.set(-0.07 * side, -0.07, 0.03); th.rotation.z = 0.55 * side; hand.add(th);
      M(seg, rubber, th, 0, -0.03, 0); M(clawG, gun, th, 0, -0.065, 0);
      this.arms[side] = { sh, el, hand, fingers };
    }

    // ---------------- legs: tactical trousers over mechanical joints, gunmetal boots
    this.legs = {};
    const thigh = loft([[0.02, 0.04, 0.04], [0.0, 0.088, 0.094], [-0.08, 0.108, 0.122, 0.002, 2.1], [-0.2, 0.104, 0.118, 0.004, 2.1], [-0.34, 0.09, 0.1, 0.002], [-0.44, 0.08, 0.086], [-0.475, 0.07, 0.074], [-0.48, 0, 0]], 40);
    const shin = loft([[0.0, 0.03, 0.03], [-0.02, 0.07, 0.074], [-0.11, 0.078, 0.094, -0.014, 2.1], [-0.2, 0.076, 0.092, -0.014, 2.1], [-0.32, 0.068, 0.076, -0.004], [-0.385, 0.072, 0.078], [-0.41, 0.06, 0.064], [-0.43, 0, 0]], 40);
    const boot = loft([[0.25, 0, 0, -0.078], [0.24, 0.036, 0.022, -0.078, 2.5], [0.2, 0.056, 0.031, -0.07, 2.7], [0.13, 0.064, 0.042, -0.06, 2.7], [0.06, 0.062, 0.058, -0.044, 2.6], [-0.01, 0.06, 0.076, -0.026, 2.5], [-0.08, 0.056, 0.07, -0.032, 2.5], [-0.12, 0.042, 0.05, -0.052, 2.3], [-0.135, 0, 0, -0.055]], 32, true);
    const sole = loft([[0.258, 0, 0, -0.1], [0.25, 0.038, 0.008, -0.1, 3], [0.2, 0.062, 0.011, -0.098, 3.4], [0.11, 0.071, 0.011, -0.098, 3.4], [-0.08, 0.064, 0.011, -0.098, 3.4], [-0.135, 0.044, 0.009, -0.098, 3], [-0.145, 0, 0, -0.098]], 24, true);
    for (const side of [-1, 1]) {
      const hip = new THREE.Group(); hip.position.set(0.13 * side, -0.07, 0); this.body.add(hip);
      M(toX(lathe([[0, 0.05], [0.065, 0.05], [0.075, 0.0], [0.065, -0.05], [0, -0.05]], 24)), gun, hip, 0, 0, 0);
      M(thigh, tan, hip, 0, -0.03, 0);
      // cargo pocket
      M(extrude(roundRect(0.09, 0.12, 0.02), 0.025, 0.012), tan, hip, 0.1 * side, -0.24, 0.0).rotation.y = Math.PI / 2;
      const kn = new THREE.Group(); kn.position.set(0, -0.5, 0); hip.add(kn);
      M(toX(lathe([[0, 0.07], [0.065, 0.07], [0.075, 0.0], [0.065, -0.07], [0, -0.07]], 24)), gun, kn, 0, 0, 0);
      const pad = smoothSym([[0.0, -0.07], [0.05, -0.06], [0.06, 0.02], [0.04, 0.07], [0.0, 0.08]]);
      M(extrude(pad, 0.03, 0.02), gun, kn, 0, -0.01, 0.075);
      M(shin, tan, kn, 0, -0.03, 0);
      const an = new THREE.Group(); an.position.set(0, -0.47, 0); kn.add(an);
      M(lathe([[0, 0.04], [0.06, 0.04], [0.07, 0.0], [0.065, -0.03], [0, -0.03]], 24), gun, an, 0, 0, 0);
      M(boot, gun, an); M(sole, rubber, an);
      // track-tread heel wheel with gold ring
      M(toX(lathe([[0, 0.05], [0.04, 0.05], [0.05, 0.03], [0.05, -0.03], [0.04, -0.05], [0, -0.05]], 28)), rubber, an, 0, -0.06, -0.08);
      M(new THREE.TorusGeometry(0.05, 0.01, 8, 28), gold, an, 0.055 * side, -0.06, -0.08).rotation.y = Math.PI / 2;
      const jet = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.5, 16, 1, true), this.jetMat);
      jet.rotation.x = Math.PI; jet.position.set(0, -0.36, 0.03); jet.userData.noOutline = true;
      an.add(jet);
      this.legs[side] = { hip, kn, an, jet };
    }
    eye.userData.noOutline = true;
  }
}
