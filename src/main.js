import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Lensflare, LensflareElement } from 'three/addons/objects/Lensflare.js';
import { ScenePass, ParticlePass } from './gfx.js?v=1798107675';
import { LockOn } from './lockon.js?v=1798107675';
import { installTownShadow, TownShadow } from './shadows.js?v=1798107675';
import { wet } from './land.js?v=1798107675';
import { bindWater, setWaterQuality, updateWater, ripple } from './water.js?v=1798107675';
import { VoxelWorld, VS } from './voxels.js?v=1798107675';
import { DebrisSystem } from './debris.js?v=1798107675';
import { Dummy, VARIANTS } from './dummy.js?v=1798107675';
import { Acrobat } from './acro.js?v=1798107675';
import { Robot } from './robot.js?v=1798107675';
import { steer, ease } from './motion.js?v=1798107675';
import { Spectre } from './spectre.js?v=1798107675';
import { Rend, Titan, Regent, Zenith, Magnitude, HeroPowers, SENTINEL_KIT } from './heroes.js?v=1798107675';
import { buildWorld, groundH, WORLD_HALF, RIVER, riverK, RIFT, inRift, TOWN2 } from './world.js?v=1798107675';
import { buildWaterfront, Waterfront } from './waterfront.js?v=1798107675';
import { Crowd } from './crowd.js?v=1798107675';
import { Behemoth, Raid, PHASES } from './raid.js?v=1798107675';
import { Army } from './army.js?v=1798107675';
import { installCurvature, Space, MAX_ALT } from './space.js?v=1798107675';
import { installBlockNoise } from './blockfx.js?v=1798107675';
installCurvature(); // the world bends into a planet as you climb (flat at ground level)
installTownShadow(); // the far half of the sun's shadow
installBlockNoise(); // broken blocks get ragged corners in every pass
import { Relays } from './relays.js?v=1798107675';
import { Overmind } from './mind.js?v=1798107675';
import { FlyerFoe, Swarm, Sniper, Stalker, Builder, Hounds } from './foes.js?v=1798107675';
import { ConstructionSite } from './site.js?v=1798107675';
import { Underground } from './under.js?v=1798107675';
import { VoxelTrain } from './train.js?v=1798107675';
import { Life } from './life.js?v=1798107675';
import { Colossus, Warlord, AxiomPrime } from './boss.js?v=1798107675';
import { newStats, rollUpgrades } from './upgrades.js?v=1798107675';
const up = newStats();
const ult = { k: 0 }, shield = { on: false, e: 1, flash: 0 };
let drones = [];
let life = null, boss = null, train = null, helpers = null, swarm = null, site = null, under = null, army = null;
let lastPower = null, mind = null, relays = null, hounds = null;
import { addOutline } from './outline.js?v=1798107675';
import { sculpting } from './body.js?v=1798107675';
import * as D from './designs.js?v=1798107675';
import * as M from './machines.js?v=1798107675';
import { Autopilot } from './autopilot.js?v=1798107675';
import { Effects } from './effects.js?v=1798107675';
import { makeVoxelMaterials, buildVoxelTown, buildScenery, SITE, MAT, CAR_SPOTS, PROP_SPOTS, BIRD_HOMES } from './town.js?v=1798107675';
import { CarSystem } from './cars.js?v=1798107675';
import { Powers } from './powers.js?v=1798107675';
import { PropSystem } from './props.js?v=1798107675';
import { Birds } from './birds.js?v=1798107675';
import { FireSystem } from './fire.js?v=1798107675';
import { Sfx } from './audio.js?v=1798107675';
import { Pocket, RY as POCKET_Y } from './pocket.js?v=1798107675';
import { Rift } from './rift.js?v=1798107675';
import { Claude, ClaudeArts } from './claude.js?v=1798107675';
import { MysticArts } from './mystic.js?v=1798107675';
import { BlockWorks } from './blocks.js?v=1798107675';
import { buildReachCity, Reach } from './reach.js?v=1798107675';
import { buildTown2 } from './town2.js?v=1798107675';
import { Rebuild } from './rebuild.js?v=1798107675';
import { buildStation, Satellites, Ark, Drone, STATION } from './orbit.js?v=1798107675';
import { SizeShift } from './size.js?v=1798107675';
import { Wear } from './wear.js?v=1798107675';
import { Collapses } from './collapse.js?v=1798107675';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap; // r182+: PCF is soft on its own; PCFSoftShadowMap is removed
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.AgXToneMapping; // filmic: rich highlights that roll off instead of clipping
renderer.toneMappingExposure = 1.15;
$('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 26000);
camera.rotation.order = 'YXZ';

// ---------------------------------------------------------------- sky, sun, environment
const SUN_ELEV = 15, SUN_AZ = 32; // low golden-hour sun behind the start view
const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - SUN_ELEV), THREE.MathUtils.degToRad(SUN_AZ));
function makeSky() {
  const s = new Sky();
  const u = s.material.uniforms;
  u.turbidity.value = 3.6; u.rayleigh.value = 1.9; u.mieCoefficient.value = 0.0045; u.mieDirectionalG.value = 0.86;
  u.sunPosition.value.copy(sunDir);
  u.cloudCoverage.value = 0; // the town has its own drifting cloud dome
  // r183 dropped the sky's legacy gamma: put it back so the golden hour keeps its look, then
  // scale the sky's radiance down so only the sun disc reaches bloom range
  // uFade darkens it to the black of space as you climb
  s.material.uniforms.uFade = { value: 1 };
  s.material.fragmentShader = 'uniform float uFade;\n' + s.material.fragmentShader.replace('varying float vSunE;', 'varying float vSunE;\n\t\tvarying float vSunfade;').replace('gl_FragColor = vec4( texColor, 1.0 );', 'gl_FragColor = vec4( pow( texColor, vec3( 1.0 / ( 1.2 + 1.2 * vSunfade ) ) ) * 0.42 * uFade * mix(vec3(0.35, 0.5, 1.0), vec3(1.0), uFade), 1.0 );');
  return s;
}
const sky = makeSky(); sky.scale.setScalar(20000); scene.add(sky);
// reflections come from a captured copy of the sky, re-captured as the time of day changes
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
const envSky = makeSky(); envSky.scale.setScalar(100); envScene.add(envSky);
// a darker ground half so reflections aren't lit from below by the sky
const envGround = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3d4234, side: THREE.BackSide }));
envScene.add(envGround);
let envRT = null;
function bakeEnv() {
  envSky.material.uniforms.sunPosition.value.copy(sky.material.uniforms.sunPosition.value);
  const rt = pmrem.fromScene(envScene, 0.02, 0.1, 1000);
  if (envRT) envRT.dispose();
  envRT = rt; scene.environment = rt.texture;
}
bakeEnv();
scene.environmentIntensity = 0.9;
// Drifting cloud layer: procedural fbm on a dome, lit warm on the sun side, fading at the horizon.
const clouds = new THREE.Mesh(new THREE.SphereGeometry(2400, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uSun: { value: sunDir.clone() }, uDay: { value: 1 }, uCover: { value: 0 }, uHigh: { value: 1 } },
  transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
  vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float uTime; uniform vec3 uSun; uniform float uDay; uniform float uCover; uniform float uHigh; varying vec3 vDir;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++){ s += a * n(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
    void main(){
      if (vDir.y < 0.0) discard;
      vec2 p = vDir.xz / (vDir.y + 0.12) * 1.4 + vec2(uTime * 0.012, uTime * 0.004);
      float d = fbm(p), d2 = fbm(p + uSun.xz * 0.08);
      float cov = smoothstep(0.48 - uCover * 0.4, 0.78 - uCover * 0.35, d);
      float shade = clamp(0.55 + (d - d2) * 3.0, 0.0, 1.0);            // brighter edges facing the sun
      float sunSide = pow(max(dot(normalize(vDir), uSun), 0.0), 3.0);
      vec3 lit = mix(vec3(0.62, 0.64, 0.7), vec3(1.0, 0.86, 0.68), shade) * (0.75 + sunSide * 0.5);
      lit = mix(lit, vec3(0.42, 0.44, 0.47) * (0.6 + shade * 0.3), uCover) * mix(0.07, 1.0, uDay);
      float fade = smoothstep(0.02, 0.22, vDir.y);
      gl_FragColor = vec4(lit, cov * 0.85 * fade * uHigh);
    }`,
}));
clouds.renderOrder = -1; scene.add(clouds);

// Lighting rig: warm golden-hour key (sun), cool sky/ground hemisphere fill, cool rim behind the player.
const sun = new THREE.DirectionalLight(0xffe8c8, 5.0);
sun.castShadow = true;
sun.shadow.camera.left = -70; sun.shadow.camera.right = 70; sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 500;
sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.035; // no acne on voxel faces, no peter-panning at feet
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0x7090b5, 0x2a2520, 1.0); scene.add(hemi);
// palm-thruster glow (two lights kept in the scene so the shader light count never changes)
const handLights = [0, 1].map(() => { const l = new THREE.PointLight(0xff8a3a, 0, 9, 2); scene.add(l); return l; });
const rim = new THREE.DirectionalLight(0xb8d4ff, 2.2); // placed behind the player each frame, facing the camera
scene.add(rim, rim.target);
// street-lamp light pools: a fixed set of spot lights moved to the lamps nearest the player
const lampSpots = [];
for (let i = 0; i < 6; i++) {
  const l = new THREE.SpotLight(0xffc98a, 70, 22, 0.95, 0.65, 2);
  scene.add(l, l.target); lampSpots.push(l);
}

// ---------------------------------------------------------------- world
const matDefs = makeVoxelMaterials();
// rubble for the Umbral Reach's obsidian towers (not used by the town's voxels)
const OBSIDIAN_ID = matDefs.length; matDefs.push({ material: new THREE.MeshStandardMaterial({ color: 0x1a1226, roughness: 0.35, metalness: 0.5, emissive: 0x12052a }), dust: 0x3a2a55 });
let blocks = null, rebuild = null; // breakable block structures outside the town (blocks.js) and the rebuild crews
const vox = new VoxelWorld(scene, matDefs);
let wfIds = null;
buildVoxelTown(vox, (v) => { wfIds = buildWaterfront(v); });
// below street level but in the river (not the tunnels)
function isUnder() { return player.pos.y < -0.4 && riverK(player.pos.x, player.pos.z) <= 0; }
const { group: scenery, lampLights, traffic, wetMats, lampMats, leafTime } = buildScenery(scene, renderer);
const world = buildWorld(scene);
const MACH = 343;
const debris = new DebrisSystem(scene, vox, matDefs, 4500);
debris.floorAt = (x, z) => (x > RIVER.x0 + 0.5 && x < RIVER.x1 - 0.5 && z > RIVER.z0 ? RIVER.bed : (x > -182 && x < 382 && Math.abs(z) < 182) ? 0 : groundH(x, z));
const fx = new Effects(scene);
const sfx = new Sfx();
// heroes are built the first time they're picked (each carries its own set of armour textures)
const CHAR_TYPES = [Robot, Spectre, Rend, Titan, Regent, Zenith, Magnitude, Claude];
const chars = [];
let onNewChar = null;
function getChar(i) {
  if (!chars[i]) { const c = new CHAR_TYPES[i](); c.kit = c.kit || (i === 1 ? { ...SENTINEL_KIT, mach: 3 } : SENTINEL_KIT); chars[i] = c; c.wear = new Wear(c.root); onNewChar?.(c); }
  return chars[i];
}
const kit = () => robot.kit;
let heroP = null, acro = null;
let charIdx = 0;
try { charIdx = Math.min(CHAR_TYPES.length - 1, Math.max(0, parseInt(localStorage.getItem('rubble-char') || '0', 10) || 0)); } catch (e) { /* storage unavailable */ }
if (params.has('char')) charIdx = Math.min(CHAR_TYPES.length - 1, parseInt(params.get('char'), 10) || 0);
let robot = getChar(charIdx);
scene.add(robot.root);
function setCharacter(i) {
  scene.remove(robot.root);
  charIdx = (i + CHAR_TYPES.length) % CHAR_TYPES.length;
  robot = getChar(charIdx);
  scene.add(robot.root);
  fx.setLaserColors(robot.laserCore, robot.laserGlow, robot.beamWide);
  try { localStorage.setItem('rubble-char', String(charIdx)); } catch (e) { /* ignore */ }
  const el = document.getElementById('charName'); if (el) el.textContent = robot.name;
  if (heroP && mind?.met) mind.event('hero');
  if (heroP) { heroP.clear(); claudeArts.clear(); acro?.reset(); if (!robot.kit.canFly) player.flying = false; buildPowerHud(); }
  document.querySelectorAll('[data-char]').forEach((b) => { const on = +b.dataset.char === charIdx; b.setAttribute('aria-pressed', String(on)); if (on) $('heroDesc').textContent = b.dataset.desc; });
}
setCharacter(charIdx);
document.querySelectorAll('[data-char]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); setCharacter(+b.dataset.char); }));

const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const dustColor = new THREE.Color();
let shake = 0, hitstop = 0, time = 0;

function rndVec(out, s) { return out.set((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, (Math.random() - 0.5) * s); }

function spawnPiece(r, pos, vel) {
  const def = matDefs[r.m];
  if (def.glass) {
    for (let k = 0; k < 3; k++) debris.spawn(tmp3.copy(pos).add(rndVec(tmp2, 0.3)), rndVec(tmp2, 4).add(vel), r.m, r.color, 0.16 + Math.random() * 0.12);
  } else {
    debris.spawn(pos, vel, r.m, r.color, VS * (0.8 + Math.random() * 0.2));
  }
}

// Break blocks inside a sphere and turn them into flying rubble.
let lastSmashAt = null;
function smash(center, radius, o = {}) {
  center = center.clone(); if (radius > 0.9) lastSmashAt = center;
  if (radius >= 1.6 && center.y < radius + 0.5 && typeof puddles !== 'undefined') puddles.add(center, radius * 0.9);
  if (o.vel) o = { ...o, vel: o.vel.clone() };
  const removed = vox.breakSphere(center, radius, [], o.max ?? 700);
  const tn = (train ? train.smash(center, radius, o) : 0) + (blocks ? blocks.smash(center, radius, o) : 0);
  if (!removed.length) return tn;
  if (life) life.addHeat(removed.length * 0.35);
  if (typeof game !== 'undefined') game.score += removed.length;
  const inherit = o.inherit ?? 0.5, outward = o.outward ?? 5, up = o.up ?? 2;
  let glass = 0;
  const pv = new THREE.Vector3();
  for (let k = 0; k < removed.length; k++) {
    const r = removed[k];
    vox.center(r.x, r.y, r.z, tmp);
    pv.subVectors(tmp, center); const d = pv.length() || 1; pv.divideScalar(d);
    pv.multiplyScalar(outward * (0.35 + Math.random()));
    pv.y += up * Math.random();
    if (o.vel) pv.addScaledVector(o.vel, inherit * (0.45 + Math.random() * 0.7));
    pv.add(rndVec(tmp2, 2));
    if (matDefs[r.m].glass) glass++;
    spawnPiece(r, tmp, pv);
    if (k % 3 === 0 && !o.noDust) {
      dustColor.set(matDefs[r.m].dust);
      fx.dust.emit(tmp, tmp2.copy(pv).multiplyScalar(0.12), dustColor, 1.2 + Math.random() * 1.6, 2.2 + Math.random() * 2.5, 1.4, 0.5);
    }
  }
  sfx.crumble(removed.length);
  if (glass) sfx.glass();
  if (typeof crowd !== 'undefined') { if (radius > 0.9) crowd.alarm(center, 14 + radius * 9, radius / 2.5); addHot(center, removed.length); }
  birds.scare(center, 18 + radius * 4);
  debris.blast(center, radius * 2, outward * 0.5);
  return removed.length;
}

// Blocks cut off from the ground collapse.
function detach(list) {
  game.score += Math.round(list.length * 0.5);
  const pv = new THREE.Vector3();
  let cx = 0, cy = 0, cz = 0;
  for (let k = 0; k < list.length; k++) {
    const r = list[k];
    vox.center(r.x, r.y, r.z, tmp);
    cx += tmp.x; cy += tmp.y; cz += tmp.z;
    pv.set((Math.random() - 0.5) * 0.6, -Math.random() * 0.5, (Math.random() - 0.5) * 0.6);
    spawnPiece(r, tmp, pv);
    if (k % 10 === 0) { dustColor.set(matDefs[r.m].dust); fx.dust.emit(tmp, rndVec(pv, 1), dustColor, 2 + Math.random() * 2, 3 + Math.random() * 3, 1.2, 0.35); }
  }
  sfx.crumble(list.length * 2);
  tmp.set(cx / list.length, cy / list.length, cz / list.length);
  const d = tmp.distanceTo(player.pos);
  shake = Math.min(1, shake + Math.min(0.6, list.length / 400) * Math.max(0, 1 - d / 80));
}

let cascadeBudget = 0;
debris.onVoxelImpact = (i, speed, it) => {
  if (speed < 13 || cascadeBudget <= 0 || Math.random() > 0.3) return;
  cascadeBudget--;
  const [x, y, z] = vox.decode(i);
  smash(vox.center(x, y, z, new THREE.Vector3()), 0.55, { vel: it.v, inherit: 0.3, outward: 2, noDust: Math.random() < 0.5 });
  it.v.multiplyScalar(0.7);
};

// Up to two fighting dummies can be out at once. The rest of the game talks to `dummy`, which forwards
// to whichever one is nearest you (hits, steps and updates go to all of them).
const dummyA = new Dummy(scene, vox, { smash });
const dummyB = new Dummy(scene, vox, dummyA.ctx);
// two Echoes: lesser copies of the Champion that it calls in for backup
const echoA = new Dummy(scene, vox, dummyA.ctx), echoB = new Dummy(scene, vox, dummyA.ctx);
echoA.isHelper = echoB.isHelper = true;
const dummies = [dummyA, dummyB, echoA, echoB];
mind = new Overmind({ scene, sfx, el: document.getElementById('mindVoice'), statusEl: document.getElementById('mindStatus'), onProtocol: (p) => banner('HIVE PROTOCOL', `${p.name}: every unit now has it`, 2.6) });
dummyA.ctx.mind = mind;
let focusD = dummyA;
const D_SET_ALL = new Set(['fights', 'frozen', 'frozenHits', 'onKO', 'onDamage', 'onEvent', 'onAdapt']);
const D_EACH = new Set(['step', 'think', 'update']);
let rift = null, riftMute = false; // riftMute: set while something on the far side of the rift acts (it can't touch you)
const dummy = new Proxy({}, {
  get(_, k) {
    if (D_EACH.has(k)) return (...a) => {
      for (const d of dummies) {
        if (!d.active || d.riftPin) continue; // stranded on the far side of a closed rift: it waits
        const L = rift?.lure(d.root);
        if (!L) { d[k](...a); continue; }
        // on the far side of an open rift: it makes for the rift, and can't reach you from there
        riftMute = true;
        try { if (k === 'think') d.think(a[0], { ...a[1], playerPos: L, playerAir: false, playerVel: null, charging: false, laserNear: false, laserOnMe: false, whiff: false, playerUnder: false }); else d[k](...a); } finally { riftMute = false; }
      }
    };
    if (k === 'hit' || k === 'push') return (...a) => { let any = false; for (const d of dummies) if (d.active) any = d[k](...a) || any; return any; };
    if (k === 'raycast') return (o, dir, maxT) => { let best = null; for (const d of dummies) if (d.active && d.mode !== 'held') { const h = d.raycast(o, dir, best ? best.t : maxT); if (h && (!best || h.t < best.t)) best = h; } return best; };
    if (k === 'frozenHits') return dummies.reduce((n, d) => n + (d.frozenHits || 0), 0);
    const v = focusD[k];
    return typeof v === 'function' ? v.bind(focusD) : v;
  },
  set(_, k, v) { if (D_SET_ALL.has(k)) for (const d of dummies) d[k] = v; else focusD[k] = v; return true; },
});
const cars = new CarSystem(scene, CAR_SPOTS, { smash, voxels: vox });
const props = new PropSystem(scene, PROP_SPOTS, { voxels: vox, fx, sfx });
const birds = new Birds(scene, BIRD_HOMES);
let rainK = 0; // 0 dry .. 1 downpour (set by the weather)
const fire = new FireSystem({
  scene, camera, fx, vox, smash, blastAll, cars, dummy, props, sfx,
  hurtPlayer: (d) => hurtPlayer(d), knockPlayer: (d, p) => knockPlayer(d, p, 'blast'),
  playerChest: () => chestPos(new THREE.Vector3()), shake: (k) => { shake = Math.min(1, shake + k); },
});
cars.onWreck = (c) => fire.igniteCar(c);
const waterfront = new Waterfront({
  scene, vox, fx, sfx, cars, props, fire, debris, banner: (a, b, t) => banner(a, b, t), news: (t, k) => news?.(t, k),
  score: (n, label) => { game.score += n; }, shake: (k) => { shake = Math.min(1, shake + k); },
}, wfIds);
const crowd = new Crowd({
  scene, vox, sfx, water: (x, z) => waterfront.floodAt(x, z), current: (x, z, o) => waterfront.current(x, z, o),
  onPanic: (n) => { if (n > 6 && life) life.addHeat(n * 6); },
});
// whole storeys giving way: the top of a building comes down in one piece
let crushHurtT = 0;
const collapses = new Collapses({
  scene, vox, matDefs, fx, sfx, smash, spawnPiece, blastAll: (...a) => blastAll(...a),
  debrisRoom: () => debris.cap - debris.count, floorAt: (x, z) => debris.floorAt(x, z),
  onStart: (C) => { crowd?.alarm(C.group.position, 110, 3); if (C.size > 400) { banner('IT\'S COMING DOWN', '', 1.4); mind?.event?.('destruction'); } shake = Math.min(1, shake + 0.25); },
  hitThings: (p, r, vel) => {
    const pc = chestPos(tmp3);
    if (crushHurtT <= 0 && pc.distanceTo(p) < r + 0.8) { crushHurtT = 0.6; knockPlayer(vel.clone().setY(-2), 26, 'blast'); hurtPlayer(18); }
    const dc = dummy.chest(new THREE.Vector3()); if (dc.distanceTo(p) < r + 0.6) dummy.hit(dc, 2, vel, 1);
    for (const b of liveBosses()) if (b._distTo(p) < r + b.radius * 0.5) b.damage(4, p);
  },
  onImpact: (at, n) => {
    const k = Math.min(1, n / 3000);
    sfx.boom(1 + k); sfx.crumble(400); game.score += Math.round(n * 0.8);
    const d = at.distanceTo(player.pos); shake = Math.min(1, shake + (0.4 + 0.6 * k) * Math.max(0, 1 - d / 140));
    if (n > 600) banner('TOWER DOWN', `+${Math.round(n * 0.8)}`, 1.6);
    crowd?.alarm(at, 120, 3); addHot(at, n * 2);
    if (n > 900) news(`BREAKING: Building collapses ${placeName(at)}`, 'collapse');
    if (life) life.addHeat(n * 0.5);
  },
});
vox.onCollapse = (cells, info) => collapses.add(cells, info, lastSmashAt);
{ const hit0 = cars.hit.bind(cars); cars.hit = (c, p, v) => { if (v.lengthSq() > 64) sfx.crunch(); return hit0(c, p, v); }; }
props.onExplode = (pr) => fire.explode(pr.p.clone());
// shockwaves push rubble, cars and street furniture alike, and send the pigeons flying
function blastAll(center, radius, strength, dir = null, up) {
  debris.blast(center, radius, strength, dir, up); cars.blast(center, radius, strength, dir, up); props.blast(center, radius, strength, dir, up);
  life?.blast(center, radius, strength, dir); boss?.blast(center, radius, strength); swarm?.blast(center, radius, strength); hounds?.blast(center, radius, strength); site?.blast(center, radius, strength, dir); relays?.blast(center, radius, strength);
  if (!dummyA.ctx.src && strength >= 14 && (dummies.some((d) => d.active && d.chest(tmp3).distanceTo(center) < radius) || liveBosses().some((b) => b._distTo(center) < radius))) mind?.observe('blast');
  if (!dummyA.ctx.src && strength >= 14) for (const d of dummies) if (d.active && d.adapt && d.chest(tmp3).distanceTo(center) < radius) d.observe('blast');
  birds.scare(center, radius * 3 + 10);
  crowd?.blast(center, radius, strength);
  army?.blast(center, radius, strength, dir);
}


// ---------------------------------------------------------------- time freeze
// X stops time for everything except the player. Hits on the frozen world are stored (the dummy keeps the
// momentum, rubble hangs where it broke off, collapses wait) and all of it lets go the moment time resumes.
const tf = { on: false, energy: 1, k: 0, ripple: -1, tickT: 0, hits: 0, tickHigh: false };
function freezeOn() {
  if (tf.on) return;
  for (const d of dummies) if (d.active) d.observe('freeze');
  if (enemies.length) { mind.observe('freeze'); mind.event('freeze'); }
  tf.on = true; tf.ripple = 0; tf.hits = 0; tf.tickT = 0; dummy.frozenHits = 0;
  dummy.frozen = true;
  sfx.freeze(true);
  fx.wave(chestPos(new THREE.Vector3()), 40, 0.9, new THREE.Color(0.6, 1.1, 2.4));
  shake = Math.min(1, shake + 0.25);
  dummy.say(['Wh—', 'Hey, what are you d—', '...'], true);
}
function freezeOff() {
  if (!tf.on) return;
  tf.on = false; tf.ripple = 0;
  dummy.frozen = false; tf.hits = dummy.frozenHits || 0;
  dummy.clampSpeed(170);
  sfx.freeze(false);
  fx.wave(chestPos(new THREE.Vector3()), 40, 0.7, new THREE.Color(2.2, 1.6, 0.8));
  shake = Math.min(1, shake + 0.35 + Math.min(0.4, tf.hits * 0.05));
  hitstop = Math.max(hitstop, 0.06);
  if (tf.hits > 0) {
    dummy.say(tf.hits > 3 ? ['WHAT JUST HAPPENED?!', 'ALL AT ONCE?!', 'That is CHEATING!'] : ['Did time just... stop?', 'Huh?! OW!'], true);
  }
}
function updateFreeze(dt) {
  if (tf.on) {
    // no time limit: frozen until X is pressed again
    tf.tickT -= dt;
    if (tf.tickT <= 0) { tf.tickT = 0.5; tf.tickHigh = !tf.tickHigh; sfx.tick(tf.tickHigh); }
  }
  tf.energy = 1;
  tf.k += ((tf.on ? 1 : 0) - tf.k) * Math.min(1, dt * 7);
  if (tf.ripple >= 0) { tf.ripple += dt / 0.7; if (tf.ripple > 1) tf.ripple = -1; }
  finish.uniforms.uFreeze.value = Math.max(tf.k, RW.k * 0.85);
  finish.uniforms.uRipple.value = tf.ripple;

}

// ---------------------------------------------------------------- extra powers
const powers = new Powers({
  scene, camera, fx, sfx, debris, cars, props, birds, dummy, vox, smash, blastAll, get aim() { return aim; }, get fire() { return fire; },
  hand: (side) => robot.handWorld(side, new THREE.Vector3()),
  knockPlayer: (dir, power) => knockPlayer(dir, power, 'blast'),
  get player() { return player; },
  teleport: (p) => { player.pos.copy(p); player.vel.multiplyScalar(0.15); player.stun = 0; },
  // a see-through copy of the current character, drawn as a flickering cyan hologram
  makeHologram: () => {
    const h = new robot.constructor();
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uK: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY;
#include <skinning_pars_vertex>
void main(){
#include <skinbase_vertex>
#include <beginnormal_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
vec4 w = modelMatrix * vec4(transformed, 1.0); vY = w.y; vec4 mv = viewMatrix * w; vN = normalize(normalMatrix * objectNormal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uTime; uniform float uK; varying vec3 vN; varying vec3 vV; varying float vY;
        void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.0); float scan = 0.55 + 0.45 * sin(vY * 40.0 - uTime * 8.0);
          float flick = 0.85 + 0.15 * sin(uTime * 37.0); gl_FragColor = vec4(vec3(0.25, 0.9, 1.6) * (0.25 + f * 1.4) * scan * flick * uK, 1.0); }`,
    });
    h.root.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = false; o.receiveShadow = false; } });
    scene.add(h.root);
    h.holoMat = mat;
    return h;
  },
  chest: () => chestPos(new THREE.Vector3()),
  forward: () => fwd3(new THREE.Vector3()),
  aimDir: (from) => aimDirFrom(from, new THREE.Vector3()),
  shake: (k) => { shake = Math.min(1, shake + k); },
  hitstop: (t) => { hitstop = Math.max(hitstop, t); },
  // gravitational lensing: project the hole onto the screen for the post-process warp
  lens: (p, size) => {
    const u = finish.uniforms.uHole.value;
    if (!p) { u.w = 0; return; }
    const v = p.clone().project(camera);
    const dist = p.distanceTo(camera.position);
    if (v.z > 1 || dist < 0.5) { u.w = 0; return; }
    u.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, Math.min(0.35, (size * 2.6) / (dist * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) * 0.5), 1);
  },
});
life = new Life({
  hotspot: () => (hot.k > 250 ? hot.p : null),
  scene, fx, sfx, vox, smash, blastAll, cars, dummy, get fire() { return fire; },
  score: (n, label) => { game.score += n; banner(label, `+${n.toLocaleString()}`, 1.4); },
  hurtPlayer: (d) => hurtPlayer(d), knockPlayer: (d, p) => knockPlayer(d, p, 'blast'), playerChest: () => chestPos(new THREE.Vector3()),
  policeMode: () => (settings.wanted ? settings.police : 'off'),
  onWanted: (w, msg) => {
    showToggles(w);
    if (msg && w >= 3) news(w >= 5 ? 'Military in full assault on the town · gunships over the rooftops' : w >= 4 ? 'Army tanks roll into town as the rampage continues' : `Police respond in force to destruction ${placeName(player.pos)}`, 'wanted' + w);
    if (msg) { banner('WANTED ' + '★'.repeat(w), msg, 2.2); sfx.policeSiren && w >= 3 && sfx.alarm?.(); if (w >= 3 && mind?.met) mind.say(['Your own kind are turning on you. How human.', 'The humans have sent their machines. Primitive. Loud.', 'Let them try. I will watch.'][w - 3] || 'Everything they have.', 1); }
  },
});
train = new VoxelTrain({
  scene, debris, MAT, fx, sfx, vox, smash, blastAll, cars, dummy, get fire() { return fire; }, get player() { return player; },
  chest: () => chestPos(new THREE.Vector3()), knockPlayer: (d, p, k) => knockPlayer(d, p, k), hurtPlayer: (d) => hurtPlayer(d),
  score: (n, label) => { game.score += n; banner(label, `+${n.toLocaleString()}`, 1.4); },
});
// The Champion's backup: two Echoes, weaker copies of it that carry the adaptations it has learned so far.
helpers = {
  get alive() { return [echoA, echoB].filter((e) => e.active && !e.ko).length; },
  clear() { for (const e of [echoA, echoB]) if (e.active) parkDummy(e); },
  blast() {}, rayHit() { return null; }, at() { return null; }, damage() {}, bots: [], update() {},
};
dummy.ctx.helpersAlive = () => helpers.alive;
dummy.ctx.summonHelpers = (champ) => {
  const base = champ.root.clone(), toP = new THREE.Vector3(player.pos.x - base.x, 0, player.pos.z - base.z).normalize();
  [echoA, echoB].forEach((e, i) => {
    const side = i ? 1 : -1;
    const p = base.clone().add(new THREE.Vector3(-toP.z * side * 3, 0, toP.x * side * 3)).addScaledVector(toP, 1);
    p.y = e._groundAt(p.x, p.z, p.y + 3);
    e.active = true; e.group.visible = true; e.ko = false; e.fights = fightsPref;
    e.setVariant({ ...VARIANTS[4], name: 'Echo', hp: 300, dmg: 0.9, speed: 1.25, cool: 0.95, poise: 45, dodge: 0.35, tint: [0.8, 0.66, 0.42], adaptive: true });
    // it inherits whatever its maker has learned, but doesn't learn on its own
    for (const t of champ.adapt.have) e.adapt.have.add(t); e.adapt.level = champ.adapt.level; e.noLearn = true;
    if (e.has('reflect')) for (const m of e.mats) { m.metalness = 1; m.roughness = 0.08; }
    e.glowMat.emissive.copy(champ.glowMat.emissive); e.eyeMat.emissive.copy(champ.eyeMat.emissive);
    e.spawn(p, Math.atan2(player.pos.x - p.x, player.pos.z - p.z)); e.atkCool = 0.6 + i * 0.4;
    fx.wave(p.clone().add(new THREE.Vector3(0, 1, 0)), 3, 0.35, new THREE.Color(3, 2.4, 1)); for (let k = 0; k < 20; k++) fx.sparks.emit(p.clone().add(new THREE.Vector3(0, 1, 0)), rndVec(new THREE.Vector3(), 10), new THREE.Color(5, 3.5, 1.2), 0.3, 0.6, 0.02);
    e.say(i ? 'Echo two, online.' : 'Echo one, online.', true);
  });
  sfx.zap?.(1); banner('BACKUP', `the Champion summoned two Echoes${champ.adapt.level ? ` · they share its ${champ.adapt.level} adaptation${champ.adapt.level > 1 ? 's' : ''}` : ''}`, 2);
};
const bossCtx = {
  scene, fx, sfx, vox, smash, blastAll, cars, get fire() { return fire; }, get player() { return player; },
  chest: () => chestPos(new THREE.Vector3()), knockPlayer: (d, p, k) => knockPlayer(d, p, k), hurtPlayer: (d) => hurtPlayer(d),
  shake: (k) => { shake = Math.min(1, shake + k); }, hitstop: (t) => { hitstop = Math.max(hitstop, t); },
  onDamage: (d) => dummyA.onDamage?.(d), dummySay: () => {}, shieldOn: () => shield.on, say: (t) => mind.say(t, 2),
  summon: (kind, at) => { if (kind === 'swarm') { swarm.spawn(10, player.pos, at); if (!enemies.some((e) => e.kind === 'swarm')) enemies.push({ kind: 'swarm', ref: swarm }); } else { spawnEnemy('dummy', { summoned: true, at }); spawnEnemy('dummy', { summoned: true, at }); } }, dmgMul: () => dummyA.ctx.dmgMul() * mind.resist(dummyA.ctx.src), get mind() { return mind; },
  onDefeat: (b) => {
    game.score += b.score;
    banner(`${b.name} DOWN!`, `+${b.score.toLocaleString()}`, 4);
    sfx.boom(2); game.pickT = 5; mind.event('bossDown');
  },
};
const bossPool = [];
const foeCtx = Object.assign(Object.create(bossCtx), {
  heroClass: () => robot.constructor, lastPower: () => lastPower,
  heroKit: () => robot.kit, say: (t) => mind.say(t, 1), shieldOn: () => shield.on,
  onBreakFree: (b) => { if (player.holdingFoe === b) { player.holding = false; player.holdingFoe = null; player.throwWind = 0; knockPlayer(chestPos(new THREE.Vector3()).sub(b.pos), 30, 'punch'); hurtPlayer(10); banner('IT BROKE FREE', '', 0.9); } },
  relaysFn: () => relays, bodies: () => liveBosses(),
  sonicBoomAt: (p, level) => sonicBoom(level, p), banner: (a, b, t) => banner(a, b, t),
});
swarm = new Swarm({
  scene, fx, sfx, vox, get player() { return player; }, chest: () => chestPos(new THREE.Vector3()),
  knockPlayer: (d, p, k) => knockPlayer(d, p, k), hurtPlayer: (d) => hurtPlayer(d), score: (n) => { game.score += n; },
  shieldOn: () => shield.on, banner: (a, b, t) => banner(a, b, t), get mind() { return mind; }, get under() { return under; },
});
site = new ConstructionSite({
  scene, fx, sfx, vox, smash, blastAll, dummy, cars, get player() { return player; },
  score: (n, label) => { game.score += n; banner(label, `+${n.toLocaleString()}`, 1.4); }, shake: (k) => { shake = Math.min(1, shake + k); },
}, new THREE.Vector3(SITE.x, 0, SITE.z));
under = new Underground({ scene });
hounds = new Hounds({
  scene, fx, sfx, vox, get player() { return player; }, chest: () => chestPos(new THREE.Vector3()), knockPlayer: (d, p, k) => knockPlayer(d, p, k), hurtPlayer: (d) => hurtPlayer(d),
  score: (n) => { game.score += n; }, shieldOn: () => shield.on, under, say: (t) => mind.say(t, 1), get mind() { return mind; }, banner: (a, b, t) => banner(a, b, t),
});
dummyA.ctx.under = under;
relays = new Relays({ scene, vox, fx, sfx, score: (n, label) => { game.score += n; banner(label, `+${n.toLocaleString()}`, 1.2); }, onChange: (a, t, rebuilt) => mind.setRelays(a, t, rebuilt) });
mind.setRelays(relays.alive, relays.total, true); mind.signalLost = false;
const liveBosses = () => bossPool.filter((b) => b.active && !b.dead);
function nearestBoss(p) { let best = null, bd = 1e9; for (const b of liveBosses()) { const d = b._distTo(p); if (d < bd) { bd = d; best = b; } } return best; }
// `boss` stands for the whole pool: blasts and updates reach every boss, everything else the nearest one
boss = new Proxy({}, {
  get(_, k) {
    if (k === 'blast') return (...a) => { for (const b of bossPool) b.blast(...a); };
    if (k === 'update') return (dt) => { for (const b of bossPool) { if (b.riftPin) continue; riftMute = !!(b.active && rift?.lure(b.pos)); try { b.update(dt); } finally { riftMute = false; } } };
    if (k === 'rayHit') return (o, d, maxT) => { let best = null; for (const b of liveBosses()) { const t = b.rayHit(o, d, best ?? maxT); if (t != null && (best == null || t < best)) best = t; } return best; };
    if (k === 'active') return liveBosses().length > 0;
    const b = nearestBoss(player.pos) || { active: false, dead: true, _distTo: () => 1e9, radius: 0, damage() {}, pos: new THREE.Vector3(0, -999, 0), hp: 0, max: 1 };
    const v = b[k]; return typeof v === 'function' ? v.bind(b) : v;
  },
});

// ---------------------------------------------------------------- spawning
// R opens the menu. At most two enemies at a time; a third replaces the oldest.
const enemies = []; // { kind: 'dummy' | 'boss', ref }
function parkDummy(d) { d.active = false; d.group.visible = false; d.atk = null; d.spawn(new THREE.Vector3(9000, -400, 9000), 0); d.active = false; }
function despawn(e) {
  if (e.kind === 'dummy' && e.ref.adapt) helpers.clear();
  if (e.kind === 'dummy') { if (player.holding && focusD === e.ref) { player.holding = false; player.throwWind = 0; } parkDummy(e.ref); }
  else if (e.kind === 'swarm') swarm.clear();
  else if (e.kind === 'hounds') hounds.clear();
  else { const b = e.ref; if (b.clear && (b.isArk || b instanceof Drone)) { b.clear(); const i = enemies.indexOf(e); if (i >= 0) enemies.splice(i, 1); return; } for (const s2 of b.shots || []) scene.remove(s2.m); if (b.shots) b.shots = []; b.active = false; b.dead = true; if (b.robot) scene.remove(b.robot.root); b.beam.visible = false; for (const k of b.rocks) scene.remove(k.m); b.rocks = []; for (const o of b.orbs || []) scene.remove(o.m); if (b.orbs) b.orbs = []; }
  const i = enemies.indexOf(e); if (i >= 0) enemies.splice(i, 1);
}
const enemyCap = () => (survival.on ? 5 : 2);
function spawnEnemy(type, opt = {}) {
  for (const e of [...enemies]) if (!e.ref.active) enemies.splice(enemies.indexOf(e), 1);
  if (!opt.summoned && enemies.length >= enemyCap()) despawn(enemies.find((e) => !(e.ref instanceof AxiomPrime) && !e.ref.isRaid) || enemies[0]);
  const f = fwdH(new THREE.Vector3());
  if (type === 'dummy' || type === 'champion') {
    const d = dummies.find((x) => !x.active && !x.isHelper) || (opt.summoned ? null : dummies[0]);
    if (!d) return;
    const p = opt.at ? opt.at.clone() : player.pos.clone().addScaledVector(f, 9); p.x += (Math.random() - 0.5) * 6;
    p.y = d._groundAt(p.x, p.z, Math.max(p.y + 2, 70));
    d.active = true; d.group.visible = true; d.ko = false; d.fights = fightsPref;
    d.setVariant(type === 'champion' ? { ...VARIANTS[4], invulnerable: true, adaptive: true } : { ...VARIANTS[0], name: 'Fighting Dummy' });
    d.spawn(p, Math.atan2(player.pos.x - p.x, player.pos.z - p.z));
    d.say(type === 'champion' ? ['Finally. A worthy opponent.', 'Kneel before the Champion.'] : ['Fresh out of the box!', 'Let us dance.'], true);
    enemies.push({ kind: 'dummy', ref: d }); if (mind.met) mind.event('spawn');
    banner(type === 'champion' ? 'CHAMPION' : 'FIGHTING DUMMY', 'incoming', 1.4);
  } else if (type === 'hounds') {
    hounds.spawn(6, player.pos);
    if (!enemies.some((e) => e.kind === 'hounds')) enemies.push({ kind: 'hounds', ref: hounds });
    banner('HOUNDS', 'a pack of six · they take turns, and they bite', 2);
  } else if (type === 'swarm') {
    swarm.spawn(20, player.pos);
    enemies.push({ kind: 'swarm', ref: swarm });
    banner('SWARM', '20 bots incoming · they climb', 1.8);
  } else if (type === 'mimic' || type === 'rival') {
    const kind = type === 'mimic' ? 'mimic' : 'vanta';
    let b = bossPool.find((x) => x.kind === kind && !x.active);
    if (!b) { b = new FlyerFoe(foeCtx, kind); bossPool.push(b); }
    b.spawn(player.pos);
    enemies.push({ kind: 'boss', ref: b });
    banner(b.name, kind === 'mimic' ? 'it copies you · and your powers' : 'a rival hero · dogfights at Mach speed', 2.5);
  } else if (type === 'sniper' || type === 'stalker' || type === 'builder') {
    const Cls = { sniper: Sniper, stalker: Stalker, builder: Builder }[type];
    let b = bossPool.find((x) => x instanceof Cls && !x.active);
    if (!b) { b = new Cls(foeCtx); bossPool.push(b); }
    b.spawn(player.pos);
    enemies.push({ kind: 'boss', ref: b });
    banner(b.name, { sniper: 'on a rooftop · watch for the red sight', stalker: 'cloaked · it strikes from behind', builder: 'rebuilds relays and heals · catch it' }[type], 2.2);
  } else if (type === 'prime') {
    let b = bossPool.find((x) => x instanceof AxiomPrime && !x.active);
    if (!b) { b = new AxiomPrime(bossCtx); bossPool.push(b); }
    b.spawn(player.pos, 0, player.pos.clone().addScaledVector(f, 55));
    enemies.push({ kind: 'boss', ref: b });
    banner('AXIOM PRIME', 'the hive mind, in person', 3);
  } else {
    const Cls = type === 'warlord' ? Warlord : Colossus;
    let b = bossPool.find((x) => x instanceof Cls && x.constructor === Cls && !x.active);
    if (!b) { b = new Cls(bossCtx); bossPool.push(b); }
    b.spawn(player.pos, 0, type === 'warlord' ? player.pos.clone().addScaledVector(f, 26) : player.pos.clone().addScaledVector(f, 70));
    enemies.push({ kind: 'boss', ref: b });
    if (mind.met) mind.event('spawn');
    banner(b.name, type === 'warlord' ? '"Kneel."' : 'boss incoming', 2.5);
  }
}
// ---------------------------------------------------------------- the raid
const raidCtx = Object.assign(Object.create(bossCtx), {
  banner: (a, b, t) => banner(a, b, t),
  onCrit: (at) => { sfx.clang(); fx.wave(at.clone(), 5, 0.25, new THREE.Color(6, 2.4, 0.4)); critT = 0.6; },
  onPhase: (b, p) => { banner(`PHASE ${p + 1} · ${PHASES[p].name}`, PHASES[p].sub, 3); news(p === 1 ? 'The giant has been brought to its knees · but something is opening in its chest' : 'The giant is back on its feet and it is ANGRY', 'raidphase' + p); },
  onTakedown: () => { slowT = 2.8; },
});
let critT = 0, slowT = 0;
const raid = new Raid({
  get player() { return player; }, sfx, banner: (a, b, t) => banner(a, b, t), news: (t, k) => news(t, k),
  shake: (k) => { shake = Math.min(1, shake + k); },
  startBoss: (at) => {
    let b = bossPool.find((x) => x instanceof Behemoth && !x.active);
    if (!b) { b = new Behemoth(raidCtx); bossPool.push(b); }
    b.spawn(player.pos, 0, at);
    enemies.push({ kind: 'boss', ref: b });
    return b;
  },
});

// The army: a forward base south of town that sends wave after wave at you until its HQ falls.
army = new Army({
  scene, camera, fx, sfx, vox, smash, blastAll, life, get fire() { return fire; }, get player() { return player; },
  playerChest: () => chestPos(new THREE.Vector3()), hurtPlayer: (d) => hurtPlayer(d), knockPlayer: (d, p) => knockPlayer(d, p, 'blast'),
  score: (n, label) => { game.score += n; banner(label, `+${n.toLocaleString()}`, 1.4); },
  banner: (a, b, t) => banner(a, b, t), news: (t, k) => news(t, k), shake: (k) => { shake = Math.min(1, shake + k); },
});
life.g.extraTargets = () => army.targets();
life.g.armyOn = () => army.on;

// ---------------------------------------------------------------- the town reacts
// where the most damage has been done lately (the news helicopters go there)
const hot = { p: new THREE.Vector3(), k: 0, blocks: 0, money: 0 };
function addHot(p, w) {
  hot.blocks += w;
  if (hot.k < 1 || p.distanceTo(hot.p) < 70) { hot.p.lerp(p, w / (hot.k + w)); hot.k += w; }
  else if (w > hot.k * 0.4) { hot.p.copy(p); hot.k = w + hot.k * 0.3; }
}
// a name for where something happened, for the news
const PLACES = [[-22, -110, 'at the clock tower'], [110, -154, 'by the stadium'], [154, 22, 'at the petrol station'], [-110, 66, 'at the construction site'], [264, 0, 'on the River Bridge'], [264, -175, 'at the dam'], [275, 65, 'at the docks'], [0, 0, 'in the town square']];
function placeName(p) {
  for (const [x, z, n] of PLACES) if (Math.hypot(p.x - x, p.z - z) < 28) return n;
  if (p.x > RIVER.x1) return 'at the docks';
  if (p.x > 190) return 'by the river';
  if (Math.abs(p.x) < 90 && Math.abs(p.z) < 90) return 'in the old town';
  if ((p.x > 0) === (p.z > 0)) return 'downtown';
  return p.z > 0 ? 'on the south side' : 'on the north side';
}
// the news ticker: breaking headlines scroll along the bottom of the screen
const newsQ = [], newsSeen = new Map();
let newsT = 0;
function news(text, kind = text) {
  const now = performance.now();
  if (newsSeen.has(kind) && now - newsSeen.get(kind) < 25000) return;
  newsSeen.set(kind, now);
  if (newsQ.length > 4) newsQ.shift();
  newsQ.push(text);
}
function updateNews(dt) {
  newsT -= dt;
  const el = $('news');
  if (newsT <= 0) {
    if (newsQ.length) {
      const t = newsQ.shift(); el.hidden = false; $('newsText').textContent = t;
      newsT = 7;
    } else el.hidden = true;
  }
  // damage estimate milestones
  const money = hot.blocks * 2600;
  for (const [m, label] of [[5e6, '$5 million'], [25e6, '$25 million'], [1e8, '$100 million'], [2.5e8, '$250 million'], [5e8, '$500 million'], [1e9, '$1 BILLION']]) {
    if (money >= m && hot.money < m) { hot.money = m; news(`Damage to the town now estimated at over ${label}`, 'money' + m); break; }
  }
  // landmarks
  for (const L of landmarks) if (!L.gone && L.total && L.rem / L.total > 0.45) { L.gone = true; news(L.line, 'lm' + L.name); game.score += 5000; }
}
// landmark buildings, found by the block standing at their footprint
const bRemoved = new Map();
const landmarks = [];
function findBuilding(x, z) {
  for (let r = 0; r < 8; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const cx = vox.cx(x + dx), cz = vox.cz(z + dz); if (cx < 0 || cz < 0 || cx >= vox.nx || cz >= vox.nz) continue; const b = vox.bcol[cz * vox.nx + cx]; if (b) return b; }
  return 0;
}
for (const [name, b, line] of [
  ['clock', findBuilding(-22, -110), 'The town clock tower has been destroyed'], ['stadium', findBuilding(110 - 13, -154), 'BREAKING: The stadium lies in ruins'],
  ['bridge', wfIds.bridge, 'The River Bridge is gone · the town is cut off from the docks'], ['ship', wfIds.ship, 'Cargo ship torn apart at its moorings'],
  ['dam', wfIds.dam, 'Dam crumbling · engineers fear a total failure'], ['office', findBuilding(359, 19), 'Harbour office tower reduced to rubble'],
]) if (b) { const B = vox.buildings[b]; landmarks.push({ name, b, line, rem: 0, total: B.layer0 ? B.layer0.reduce((a, c) => a + c, 0) : 0 }); }
const lmByB = new Map(landmarks.map((L) => [L.b, L]));
// car alarms: anything that knocks a parked car about sets it off; the indicators flash with it
const alarmLights = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.12, 0.08), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 2.6, 0.3) }), 160);
alarmLights.frustumCulled = false; alarmLights.userData.noOutline = true; scene.add(alarmLights);
const ALARM_OFF = [[-0.86, 0.05, 2.15], [0.86, 0.05, 2.15], [-0.86, 0.1, -2.15], [0.86, 0.1, -2.15]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
const _am = new THREE.Matrix4();
function updateAlarms(dt) {
  let n = 0, near = 1e9;
  const on = (time % 0.7) < 0.35;
  for (const c of cars.cars) {
    if (c.burnt || c.burning) { c.alarmT = 0; continue; }
    if (c.asleep && !(c.alarmT > 0)) c.alarmDone = false;
    if (!(c.alarmT > 0) && !c.alarmDone && !c.asleep && c.v.lengthSq() > 6) c.alarmT = 22 + Math.random() * 18;
    if (!(c.alarmT > 0)) continue;
    c.alarmT -= dt; if (c.alarmT <= 0) { c.alarmDone = true; continue; }
    near = Math.min(near, c.p.distanceTo(player.pos));
    if (on && n + 4 <= 160) for (const o of ALARM_OFF) { tmp.copy(o).applyQuaternion(c.q).add(c.p); alarmLights.setMatrixAt(n++, _am.makeRotationFromQuaternion(c.q).setPosition(tmp)); }
  }
  alarmLights.count = n; alarmLights.instanceMatrix.needsUpdate = true;
  sfx.carAlarm?.(near < 250 ? near : 0);
}

const spawnMenu = { open: false };
function toggleSpawnMenu(v = !spawnMenu.open) { spawnMenu.open = v; $('spawnMenu').hidden = !v; }
function spawnChoice(k) {
  if (k === 0) { rift.clear(); arts.clear(); for (const e of [...enemies]) despawn(e); raid.stop(); army.stop(); reach.clear(); sats.clear(); ark.clear(); for (const d of arkDrones) d.clear(); banner('CLEARED', '', 0.8); }
  else if (k === 'O') { if (!ark.active) { ark.spawn(player.pos); enemies.push({ kind: 'boss', ref: ark }); } }
  else if (k === 'F') sats.drop();
  else if (k === 'H') { const p = player.pos.clone().addScaledVector(fwdH(new THREE.Vector3()), 22); reach.summon(p, 5); banner('SHADES', 'shadow copies of the town\'s robots', 1.6); }
  else if (k === 'K') { rebuild.on = !rebuild.on; banner('REBUILD CREWS', rebuild.on ? 'ON · damaged buildings are rebuilt a while after the fighting stops' : 'OFF', 1.6); $('rebuildState').textContent = rebuild.on ? 'on' : 'off'; }
  else if (k === 'G') raid.start();
  else if (k === 'M') { if (army.on) { army.stop(); banner('ARMY', 'stood down', 1.2); } else army.start(); }
  else if (k === 9) mind.purge();
  else if (k === 'A') spawnEnemy('prime');
  else if (k === 'N') spawnEnemy('sniper');
  else if (k === 'C') spawnEnemy('stalker');
  else if (k === 'B') spawnEnemy('builder');
  else if (k === 'D') spawnEnemy('hounds');
  else if (k === 'S') startSurvival();
  else if (k === 8) { ambush.on = !ambush.on; banner('AMBUSHES', ambush.on ? 'ON · enemies may burst out of buildings' : 'OFF', 1.4); $('ambushState').textContent = ambush.on ? 'on' : 'off'; }
  else spawnEnemy(['dummy', 'champion', 'colossus', 'warlord', 'swarm', 'mimic', 'rival'][k - 1]);
  toggleSpawnMenu(false);
}
document.querySelectorAll('[data-spawn]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const v = b.dataset.spawn; spawnChoice(/^[0-9]$/.test(v) ? +v : v); }));
heroP = new HeroPowers({
  scene, fx, sfx, vox, dummy, cars, props, birds, smash, blastAll, get fire() { return fire; }, get player() { return player; },
  quake: () => powers.quake(), heal: (n) => { game.php = Math.min(game.pmax, game.php + n); },
  chest: () => chestPos(new THREE.Vector3()), aim: () => aim.point, aimDir: (from) => aimDirFrom(from, new THREE.Vector3()),
  hand: (side) => robot.handWorld(side, new THREE.Vector3()),
  shake: (k) => { shake = Math.min(1, shake + k); }, hitstop: (t) => { hitstop = Math.max(hitstop, t); },
  banner: (a, b, t) => banner(a, b, t),
  // Regent: who the hex bolts go after (nearest first), what a hex does when it lands, Dominion, the ward
  targets: () => {
    const c = chestPos(new THREE.Vector3()), list = [];
    for (const d of dummies) if (d.active && !d.ko) list.push({ pos: () => (d.active && !d.ko ? d.chest(new THREE.Vector3()) : null) });
    for (const b of liveBosses()) if (b.weakPoints) b.weakPoints().forEach((_, k) => list.push({ hit: (p) => { const w = b.weakPoints()[k]; return !!w && w.distanceTo(p) < 4; }, pos: () => b.weakPoints()[k] || null }));
    for (const b of liveBosses()) list.push({ hit: (p) => b.active && !b.dead && b._distTo(p) < (b.radius || 1) + 0.7, pos: () => (b.active && !b.dead ? b.pos.clone().add(new THREE.Vector3(0, b.chestY ?? (b.S || 1) * 1.2, 0)) : null) });
    for (const T of life._targets()) if (!(T.o.ally > 0)) { const o = T.o, y = T.kind === 'gunship' ? 0 : 1.2; list.push({ pos: () => (o.dead || o.wrecked ? null : o.p.clone().add(new THREE.Vector3(0, y, 0))) }); }
    for (const d of hounds.dogs || []) if (!d.dead) list.push({ pos: () => (d.dead ? null : d.p.clone().add(new THREE.Vector3(0, 0.8, 0))) });
    for (const b of swarm.bots || []) if (!b.dead) list.push({ pos: () => (b.dead ? null : b.p.clone()) });
    const dist = (t) => { const p = t.pos(); return p ? p.distanceTo(c) : 1e9; };
    return list.filter((t) => dist(t) < 140).sort((a, b) => dist(a) - dist(b));
  },
  hexHit: (p, dir) => {
    smash(p, 1.5, { vel: dir.clone().multiplyScalar(20), inherit: 0.8, outward: 7, up: 3, max: 300 });
    blastAll(p, 5, 26, dir, 0.6);
    for (const d of dummies) if (d.active) { const dc = d.chest(new THREE.Vector3()); if (dc.distanceTo(p) < 2.6) { dummyA.ctx.src = 'laser'; d.hit(dc, 2.5, dir.clone().multiplyScalar(28).add(new THREE.Vector3(0, 8, 0)), 0.9); dummyA.ctx.src = null; } }
    for (const b of liveBosses()) if (b._distTo(p) < b.radius + 1.5) b.damage(55, p);
    life.hitAt(p, 2, 50, dir);
  },
  dominate: (c, r) => {
    const n = life.dominate(c, r, 16);
    for (const b of liveBosses()) { const d = b._distTo(c); if (d > r) continue; b.damage(70, c); if (b.knockdown && b.canTumble && b.state === 'fly') b.knockdown(b.pos.clone().sub(c).setY(0).normalize().multiplyScalar(30).add(new THREE.Vector3(0, 14, 0)), 60); }
    for (const d of dummies) if (d.active) { const dc = d.chest(new THREE.Vector3()), dd = dc.distanceTo(c); if (dd < r * 0.6) d.hit(dc, 2, dc.clone().sub(c).setY(0).normalize().multiplyScalar(30 * (1 - dd / r)).add(new THREE.Vector3(0, 12, 0)), 1); }
    swarm.blast(c, r * 0.7, 60); hounds.blast(c, r * 0.6, 40);
    birds.scare(c, r * 2);
    banner('DOMINION', n ? `${n} machine${n > 1 ? 's' : ''} now serve you` : 'every machine nearby kneels', 1.8);
    if (mind?.met) mind.say(['You reach into MY machines? Insolent.', 'My units... are not yours to command.', 'That is my signal you are drowning out.'][Math.floor(Math.random() * 3)], 1);
  },
  floorAt: (x, z) => debris.floorAt(x, z),
  // Zenith: what the cosmic blast, comet run and cosmic wave do to whatever they touch. With from/len
  // (the beam) everything along the line is hit too, and the beam stops at the first boss it meets.
  cosmicHit: (p, dir, r, dmg, from = null, len = 0, light = false, once = null) => {
    if (!light) { smash(p, r, { vel: dir.clone().multiplyScalar(22), inherit: 0.8, outward: 7, up: 3, max: 320 }); blastAll(p, r + 3, 22, dir, 0.5); }
    const near = (c, extra) => {
      if (!from) return c.distanceTo(p) < r + extra ? p : null;
      const t = Math.max(0, Math.min(len, new THREE.Vector3().subVectors(c, from).dot(dir)));
      const q = from.clone().addScaledVector(dir, t); return q.distanceTo(c) < extra + 0.8 ? q : null;
    };
    for (const b of liveBosses()) {
      if (once?.has(b)) continue;
      const c = b.pos.clone().add(new THREE.Vector3(0, b.chestY ?? (b.S || 1) * 1.2, 0));
      let q = null;
      for (const w of b.weakPoints?.() || []) if ((q = near(w, 2.5))) break;
      if (!q) q = from ? near(c, (b.radius || 1) + (b.S || 1) * 0.6) : (b._distTo(p) < (b.radius || 1) + r ? p : null);
      if (q) { b.damage(dmg, q); once?.add(b); }
    }
    for (const d of dummies) if (d.active) { const dc = d.chest(new THREE.Vector3()); if (near(dc, 2.2)) { dummyA.ctx.src = 'laser'; d.hit(dc, 2.2, dir.clone().multiplyScalar(30).add(new THREE.Vector3(0, 9, 0)), 0.8); dummyA.ctx.src = null; } }
    if (from) for (let t = 6; t < len; t += 6) life.hitAt(from.clone().addScaledVector(dir, t), 2, dmg * 0.6, dir);
    life.hitAt(p, r, dmg, dir);
  },
  wardPush: (c, r) => {
    for (const d of dummies) if (d.active) { const dc = d.chest(new THREE.Vector3()); if (dc.distanceTo(c) < r) d.push?.(dc.clone().sub(c).setY(0.2).normalize().multiplyScalar(6)); }
    for (const b of liveBosses()) if (b._distTo(c) < r && b.vel) b.vel.addScaledVector(b.pos.clone().sub(c).normalize(), 2);
  },
});
life.g.wardOn = () => heroP.wardOn;
// Claude's twelve rays. They hit only the enemy they were sent to, so nothing round it breaks
const claudeArts = heroP.claude = new ClaudeArts({
  scene, fx, sfx, vox, get player() { return player; }, game: () => game, robot: () => robot, chest: () => chestPos(new THREE.Vector3()), aim: () => aim.point,
  foes: () => lockOn.g.targets(), rebuild: () => rebuild, banner: (a, b, t) => banner(a, b, t), wardPush: (c, r) => heroP.g.wardPush(c, r),
  shake: (k) => { shake = Math.min(1, shake + k); }, slow: (t) => { slowT = Math.max(slowT, t); },
  rayHit: (T, p, dir, dmg) => {
    if (T.kind === 'boss') T.ref.damage(dmg, p);
    else if (T.kind === 'dummy') { // cuts, and only a nudge: thrown bodies go through walls
      const d = T.ref, f = d.adapt ? d._resist('laser') : 1; dummyA.ctx.src = 'laser'; d.hit(p, 1.2, dir.clone().multiplyScalar(5), 0.3); dummyA.ctx.src = null; d.takeDamage(Math.max(4, 15 - d.v.armor * 0.3) * f); d.ctx.sparks?.(p.clone(), 0.5);
    }
    else if (T.kind === 'hound') hounds.damage(T.ref, dmg);
    else if (T.kind === 'swarm') swarm.damage(T.ref, dmg);
    else life.damage(T.ref, T.mil, dmg, dir);
  },
});
// Rend's acrobatics
acro = new Acrobat({ get player() { return player; }, get blocks() { return blocks; }, vox, fx, sfx, robot: () => robot, busy: () => !!heroP.frenzy, jump: () => kit().jump, invuln: (t) => { game.invuln = Math.max(game.invuln, t); }, shake: (k) => { shake = Math.min(1, shake + k); } });
// Regent's pocket dimension
const pocket = new Pocket({
  night: world.towers.uNight, scene, fx, sfx, get player() { return player; },
  banner: (a, b, t) => banner(a, b, t), shake: (k) => { shake = Math.min(1, shake + k); }, flash: () => { atmo.flash = 1.6; hitstop = Math.max(hitstop, 0.08); },
  score: (n, label) => { game.score += n; banner(label, `+${n.toLocaleString()}`, 1.2); },
  onEnter: () => { world.group.visible = false; if (player.holding) releaseThrow(); if (mind?.met) mind.say(['Where did you go? I cannot... see you.', 'Signal lost. Where are you?'][Math.floor(Math.random() * 2)], 1); },
  onLeave: () => { world.group.visible = true; if (mind?.met) mind.say(['There you are.', 'You came back. Unwise.'][Math.floor(Math.random() * 2)], 1); },
  pullTargets: () => {
    const out = [], entryOf = (r) => enemies.find((e) => e.ref === r);
    for (const d of dummies) if (d.active && !d.ko && !d.variant?.invulnerable && !(player.holding && focusD === d)) out.push({ pos: d.chest(new THREE.Vector3()), label: 'dummy', pull: (dir, k) => d.push(dir.clone().multiplyScalar(k * 0.25).add(new THREE.Vector3(0, k * 0.08, 0))), banish: () => { const e = entryOf(d); if (e) despawn(e); else parkDummy(d); return true; } });
    for (const b of liveBosses()) if (b instanceof FlyerFoe && b.canTumble && b.state !== 'held') out.push({ pos: b.pos.clone(), label: b.kind, pull: (dir, k, dd) => { b.pos.addScaledVector(dir, Math.min(dd, k * 0.12)); if (b.vel) b.vel.multiplyScalar(0.5); }, banish: () => { const e = entryOf(b); if (e) despawn(e); else { b.active = false; b.dead = true; scene.remove(b.robot.root); } return true; } });
    for (const d of hounds.dogs) if (!d.dead) out.push({ pos: d.p.clone(), label: 'hound', pull: (dir, k) => d.v.addScaledVector(dir, k), banish: () => { hounds.damage(d, 9999); return true; } });
    for (const b of swarm.bots) if (!b.dead) out.push({ pos: b.p.clone(), label: 'swarm', pull: (dir, k) => b.v.addScaledVector(dir, k), banish: () => { swarm.damage(b, 9999); return false; } });
    for (const T of life._targets()) { const o = T.o; if (T.kind === 'gunship') continue; out.push({ pos: T.p, label: T.kind, pull: (dir, k, dd) => o.p.addScaledVector(dir.clone().setY(0), Math.min(dd, k * 0.06)), banish: () => { scene.remove(o.g); if (T.kind === 'tank') o.dead = true; else o.wrecked = true; return true; } }); }
    return out;
  },
});
// Zenith's rift to the Umbral Reach. Anything that walks or flies (dummies, bosses, hounds, the swarm) can follow
// you through while it is open; once it shuts, whatever is on the far side is held there until it opens again.
const pinPV = (o, r = 0.8) => ({ key: o, r, isPinned: () => !!o.riftPin, pos: () => o.p, shift: (off) => o.p.add(off), freeze: (on) => { o.riftPin = on ? o.p.clone() : null; }, hold: () => { if (o.riftPin) { o.p.copy(o.riftPin); o.v?.set(0, 0, 0); } } });
rift = new Rift({
  night: world.towers.uNight, scene, fx, sfx, camera, get player() { return player; },
  banner: (a, b, t) => banner(a, b, t), shake: (k) => { shake = Math.min(1, shake + k); }, flash: () => { atmo.flash = 1.6; hitstop = Math.max(hitstop, 0.06); },
  onEnter: () => { world.group.visible = false; if (player.holding) releaseThrow(); },
  onLeave: () => { world.group.visible = true; },
  targets: () => {
    const out = [];
    for (const d of dummies) if (d.active && !(player.holding && focusD === d)) out.push({
      key: d, r: 1.1, isPinned: () => !!d.riftPin, pos: () => d.root,
      shift: (off) => { d.root.add(off); for (let i = 0; i < d.n; i++) { d.p[i].add(off); d.o[i].add(off); } d.toRoot?.add(off); },
      freeze: (on) => { d.riftPin = on ? d.p.map((q) => q.clone()) : null; d.riftRoot = on ? d.root.clone() : null; },
      hold: () => { if (!d.riftPin) return; d.root.copy(d.riftRoot); for (let i = 0; i < d.n; i++) { d.p[i].copy(d.riftPin[i]); d.o[i].copy(d.riftPin[i]); } },
    });
    for (const b of liveBosses()) if (b.state !== 'held' && !b.noRift) out.push({
      key: b, r: Math.max(1.4, (b.radius || 2) * 1.1), isPinned: () => !!b.riftPin, pos: () => b.pos, shift: (off) => b.pos.add(off),
      freeze: (on) => { b.riftPin = on ? b.pos.clone() : null; }, hold: () => { if (b.riftPin) { b.pos.copy(b.riftPin); b.vel?.set(0, 0, 0); } },
    });
    for (const d of hounds.dogs) if (!d.dead) out.push(pinPV(d));
    for (const b of swarm.bots) if (!b.dead) out.push(pinPV(b, 0.6));
    return out;
  },
});
// Zenith's mystic arts and healing factor
const arts = new MysticArts({
  scene, fx, sfx, get game() { return game; }, get player() { return player; },
  banner: (a, b, t) => banner(a, b, t), shake: (k) => { shake = Math.min(1, shake + k); },
  chest: () => chestPos(new THREE.Vector3()), targets: () => rift.g.targets(), blastAll,
});
// ---------------------------------------------------------------- block buildings: the Reach, Larkfield, the station
blocks = new BlockWorks({
  scene, fx, sfx, debris, floorAt: (x, z) => groundH(x, z),
  hitThings: (p, r, vel) => {
    const pc = chestPos(tmp3);
    if (crushHurtT <= 0 && pc.distanceTo(p) < r + 0.8) { crushHurtT = 0.6; knockPlayer(vel.clone().setY(-2), 30, 'blast'); hurtPlayer(20); }
    for (const b of liveBosses()) if (b._distTo(p) < r + b.radius * 0.5) b.damage(8, p);
  },
  onBreak: (n, at, S) => { game.score += n * 4; rebuild?.noteBlocks(S); if (S.above) rebuild?.noteBlocks(S.above); if (S.on) rebuild?.noteBlocks(S.on); },
  onDetach: (n, at, S) => { if (n > 40) banner(S.space ? 'BREAKING UP' : S.anchor === 'ceiling' ? 'IT\'S FALLING' : 'IT\'S COMING DOWN', '', 1.2); },
  onImpact: (at, n, S, sp) => {
    const d = at.distanceTo(player.pos), k = Math.min(1, n / 400);
    sfx.boom(1 + k); sfx.crumble(300); shake = Math.min(1, shake + (0.3 + 0.6 * k) * Math.max(0, 1 - d / 250));
    blastAll(at, 12 + n * 0.06, 30 + 30 * k, null, 1); fx.wave(at.clone().add(UP), 10 + n * 0.08, 0.5, S.tag === 'reach' ? new THREE.Color(1.6, 0.8, 3) : null);
    game.score += n * 8; if (n > 60) banner('TOWER DOWN', `+${(n * 8).toLocaleString()}`, 1.4);
    if (S.tag === 'town2' && n > 60) news('BREAKING: A building has come down in Larkfield', 'lark' + Math.floor(time / 20));
  },
});
buildReachCity(blocks, rift.root, OBSIDIAN_ID);
buildTown2(blocks, world.group, { wall: MAT.PLASTER, roof: MAT.ROOF }, world.towers.uNight);
buildStation(blocks, scene, MAT.STEEL);
blocks.build();
// the Reach's shades and its Sovereign
const shadeCtx = Object.assign(Object.create(foeCtx), {
  onDefeat: (b) => { game.score += b.score; mind?.event?.('bossDown'); },
  blocksAt: (p) => blocks.at(p),
});
const reach = new Reach({
  scene, fx, sfx, rift, shadeCtx, bossCtx, bossPool, get player() { return player; },
  banner: (a, b, t) => banner(a, b, t), shake: (k) => { shake = Math.min(1, shake + k); },
  track: (b) => { if (!enemies.some((e) => e.ref === b)) enemies.push({ kind: 'boss', ref: b }); },
});
// the mothership, its drones, and the satellites
const arkDrones = [];
const droneCtx = Object.assign(Object.create(bossCtx), { score: (n) => { game.score += n; } });
const ark = new Ark(Object.assign(Object.create(bossCtx), {
  banner: (a, b, t) => banner(a, b, t), news: (t, k) => news(t, k),
  drones: (at, n) => {
    for (let i = 0; i < n; i++) {
      let d = arkDrones.find((x) => !x.active); if (!d) { d = new Drone(droneCtx); arkDrones.push(d); bossPool.push(d); }
      d.spawnAt(at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 20, -10, (Math.random() - 0.5) * 20)), new THREE.Vector3((Math.random() - 0.5) * 60, -30, (Math.random() - 0.5) * 60));
    }
  },
}));
bossPool.push(ark);
const sats = new Satellites({
  scene, fx, sfx, smash, blastAll, get fire() { return fire; }, get player() { return player; }, chest: () => chestPos(new THREE.Vector3()),
  hurtPlayer: (d) => hurtPlayer(d), knockPlayer: (d, p) => knockPlayer(d, p, 'blast'), banner: (a, b, t) => banner(a, b, t), news: (t, k) => news(t, k),
  score: (n, label) => { game.score += n; banner(label, `+${n.toLocaleString()}`, 1.6); }, shake: (k) => { shake = Math.min(1, shake + k); },
  placeName: (p) => placeName(p), allowEvents: () => started && !rift.inside && !pocket.inside && !ark.active && player.pos.y < 3000,
});
// Magnitude's size-shifting
const size = new SizeShift({
  robot: () => robot, get player() { return player; }, fx, sfx, smash, blastAll, banner: (a, b, t) => banner(a, b, t),
  shake: (k) => { shake = Math.min(1, shake + k); }, hitstop: (t) => { hitstop = Math.max(hitstop, t); },
  aimDir: (from) => aimDirFrom(from, new THREE.Vector3()), floorAt: (x, z) => groundH(x, z), punchImpact: (p, d, pw) => punchImpact(p, d, pw),
});
life.g.allyTarget = (from) => { let best = null, bd = 140; for (const b of liveBosses()) { const d = b._distTo(from); if (d < bd) { bd = d; best = b.pos.clone().add(new THREE.Vector3(0, (b.S || 1), 0)); } } for (const d of dummies) if (d.active && !d.ko) { const dc = d.chest(new THREE.Vector3()), dd = dc.distanceTo(from); if (dd < bd) { bd = dd; best = dc; } } return best; };
life.g.allyTarget = (from) => army.nearest(from);
life.g.allyHit = (p) => { if (army.allyHit(p)) return true; for (const b of liveBosses()) if (b._distTo(p) < b.radius + 0.5) { b.damage(25, p); return true; } for (const d of dummies) if (d.active && d.chest(new THREE.Vector3()).distanceTo(p) < 1.6) return true; return false; };
// the powers panel lists the current hero's kit
const POW_STATE = {
  GIANT: () => (size.giant ? 'GIANT' : size.target > 1 ? 'growing' : 'ready'), SHRINK: () => (size.tiny ? 'tiny' : size.target < 1 ? 'shrinking' : 'ready'), 'SIZE SURGE': () => (size.surge > 0 ? 'swinging' : 'ready'),
  HOLE: () => (powers.hole ? 'active' : 'ready'), LIFT: () => (powers.tk ? 'holding' : 'hold'), ZAP: () => (powers.zap ? 'zapping' : 'hold'),
  METEOR: () => (powers.meteor ? 'incoming' : 'ready'), GRAVITY: () => (powers.grav ? 'active' : 'ready'), DECOY: () => (powers.decoy ? 'up' : 'ready'),
  MISSILES: () => (powers.missiles.length ? powers.missiles.length + ' in air' : 'ready'), QUAKE: () => (powers.quakes.length ? 'shaking' : 'ready'),
  TORNADO: () => (powers.twisters.length ? powers.twisters.length + ' active' : 'ready'),
  'VISOR BLAST': () => (heroP.zBeam ? 'FIRING' : heroP.zBeamCool > 0 ? Math.ceil(heroP.zBeamCool) + 's' : 'ready'),
  FRENZY: () => (heroP.frenzy ? 'CUTTING' : heroP.frenzyCool > 0 ? Math.ceil(heroP.frenzyCool) + 's' : 'ready'),
  'HEAL SURGE': () => (heroP.surge > 0 ? 'healing ' + Math.ceil(heroP.surge) + 's' : heroP.surgeCool > 0 ? Math.ceil(heroP.surgeCool) + 's' : 'ready'),
  FLIP: () => acro.state, DODGE: () => (acro.cool > 0 ? '…' : 'ready'),
  REGENERATION: () => (game.php >= game.pmax ? 'unhurt' : 'healing'),
  BOULDER: () => (heroP.boulders.length ? 'thrown' : 'ready'), 'GROUND POUND': () => (heroP.pound ? heroP.pound.phase : 'ready'),
  RAGE: () => (heroP.rage > 0 ? 'RAGING' : 'off'),
  RAYS: () => (claudeArts.out ? claudeArts.out + ' out' : claudeArts.rayCool > 0 ? Math.ceil(claudeArts.rayCool) + 's' : 'ready'),
  CORONA: () => (claudeArts.haloOn ? 'UP ' + Math.ceil(claudeArts.haloT) + 's' : claudeArts.haloCool > 0 ? Math.ceil(claudeArts.haloCool) + 's' : 'ready'),
  RESTORE: () => (claudeArts.mend ? Math.floor(claudeArts.mend.k / claudeArts.mend.n0 * 100) + '% back' : claudeArts.mendCool > 0 ? Math.ceil(claudeArts.mendCool) + 's' : 'ready'),
  FORESIGHT: () => (claudeArts.foreCool > 0 ? 'foresight in ' + Math.ceil(claudeArts.foreCool) + 's' : 'foresight ready'),
  'HEX BOLTS': () => (heroP.hexes.length ? heroP.hexes.length + ' seeking' : heroP.hexCool > 0 ? '…' : 'ready'),
  WARD: () => (heroP.ward > 0 ? 'UP ' + Math.ceil(heroP.ward) + 's' : heroP.wardCool > 0 ? Math.ceil(heroP.wardCool) + 's' : 'ready'),
  RIFT: () => (rift.a && !rift.a.closing ? `open · ${Math.max(0, Math.ceil(25 - rift.t))}s` : rift.stranded.size ? `${rift.stranded.size} stranded` : 'ready'),
  PORTAL: () => (pocket.inside ? 'in the Sanctum' : pocket.portals.some((P) => P.side === 'town' && !P.closing) ? 'open' : 'ready'),
  CATACLYSM: () => (cata.on ? (cata.boom ? 'ENDING' : 'charging') : cata.cool > 0 ? Math.ceil(cata.cool) + 's' : 'READY'),
  MEND: () => (arts.mending ? 'mending' : arts.mendCool > 0 ? Math.ceil(arts.mendCool) + 's' : 'ready'),
  'SIGIL SHIELD': () => (arts.shieldUp ? Math.round(arts.shieldHp) + ' hp' : arts.shieldCool > 0 ? Math.ceil(arts.shieldCool) + 's' : 'ready'),
  BINDING: () => (arts.bound.length ? arts.bound.length + ' bound' : arts.bindCool > 0 ? Math.ceil(arts.bindCool) + 's' : 'ready'),
  HEALING: () => (arts.saveCool > 0 ? 'unbreakable in ' + Math.ceil(arts.saveCool) + 's' : 'unbreakable'),
  'COSMIC BLAST': () => (heroP.zBeam ? 'FIRING' : heroP.zBeamCool > 0 ? Math.ceil(heroP.zBeamCool) + 's' : 'ready'),
  'COMET RUN': () => (heroP.comet ? 'GO' : heroP.cometCool > 0 ? Math.ceil(heroP.cometCool) + 's' : 'ready'),
  'COSMIC WAVE': () => (heroP.waves.length ? 'rolling' : heroP.waveCool > 0 ? Math.ceil(heroP.waveCool) + 's' : 'ready'),
  DOMINION: () => (heroP.domCool > 0 ? Math.ceil(heroP.domCool) + 's' : 'ready'),
  REWIND: () => (RW.on ? 'rewinding' : `hold · ${Math.min(RW.keep, RW.snaps.length / 10).toFixed(0)}s`),
  NOVA: () => (ult.k >= 1 ? 'READY' : Math.round(ult.k * 100) + '%'), SHIELD: () => (shield.on ? 'UP' : Math.round(shield.e * 100) + '%'), DRONES: () => (drones.length ? Math.ceil(drones[0].t) + 's' : 'ready'), 'STOP TIME': () => (tf.on ? 'stopped' : 'ready'),
};
// One tile a power: the key, its name, and a word or a countdown only while there is something to say.
let powCells = [], passive = null;
const NOT_TILES = new Set(['+', 'Space', 'C']); // always on, or a move rather than a power
const EXTRA_POWERS = [['4', 'NOVA'], ['5', 'SHIELD'], ['6', 'DRONES'], ['7', 'REWIND'], ['9', 'CATACLYSM']];
const heroPowers = () => { const hud = [...robot.kit.hud]; if (!hud.some(([k]) => k === 'X')) hud.push(['X', 'STOP TIME']); return [...hud, ...EXTRA_POWERS]; };
const sentence = (t) => t.charAt(0) + t.slice(1).toLowerCase();
const QUIET = /^(ready|hold|off|unhurt|100%|hold · \d+s)$/i;
const METERS = { NOVA: () => ult.k, SHIELD: () => shield.e };
function buildPowerHud() {
  const rows = [$('powNum'), $('powKey')]; for (const el of rows) el.textContent = '';
  const list = heroPowers(); passive = list.find(([k]) => k === '+')?.[1] || null;
  powCells = list.filter(([k]) => !NOT_TILES.has(k)).sort((a, b) => a[0].localeCompare(b[0])).map(([k, name]) => {
    const el = document.createElement('div'); el.className = 'tile';
    const kbd = document.createElement('kbd'), st = document.createElement('b'), nm = document.createElement('span');
    kbd.textContent = k; nm.textContent = sentence(name); el.append(kbd, st, nm); rows[/\d/.test(k) ? 0 : 1].appendChild(el);
    return { el, st, state: POW_STATE[name] || (() => 'ready'), meter: METERS[name], last: null };
  });
  buildHelpPowers();
}
function updatePowerHud() {
  for (const c of powCells) {
    const raw = c.state(), k = c.meter ? c.meter() : 1;
    if (c.meter) c.el.style.setProperty('--fill', k.toFixed(2));
    if (raw === c.last) continue;
    c.last = raw;
    const quiet = QUIET.test(raw), waiting = /^(\d+s|…|\d+%)$/.test(raw);
    c.st.textContent = quiet ? '' : raw.toLowerCase();
    c.el.classList.toggle('wait', !quiet && waiting); c.el.classList.toggle('on', !quiet && !waiting);
  }
  const t = passive ? POW_STATE[passive]() : ''; $('passive').textContent = QUIET.test(t) ? '' : t;
}
// the controls sheet (H) lists only what the hero you're playing can do
const POWER_HELP = {
  HOLE: 'black hole that swallows a building', CLAP: 'thunderclap straight ahead', LIFT: 'hold to lift rubble and cars, let go to fire them', METEOR: 'meteor where you aim',
  GRAVITY: 'things float up, then slam down', DECOY: 'a hologram enemies fight instead', MISSILES: 'a dozen homing missiles', QUAKE: 'earthquake that rolls out from you',
  'VISOR BLAST': 'beam that bores through buildings', FRENZY: 'leap on an enemy, seven slashes', 'HEAL SURGE': 'heal fast for a few seconds', FLIP: 'again in the air to flip, or kick off a wall', DODGE: 'roll, cartwheel or air dash',
  REGENERATION: 'wounds close by themselves', HEALING: 'fast healing, and one knockout shrugged off every 45 s', BOULDER: 'throw a boulder', 'GROUND POUND': 'leap up and slam down', RAGE: 'hit harder for a while',
  'HEX BOLTS': 'bolts that seek enemies', WARD: 'mystic shield', DOMINION: 'seize machines to fight for you', PORTAL: 'door to the Sanctum and back', RIFT: 'door to the Umbral Reach', MEND: 'a cocoon heals every wound',
  'SIGIL SHIELD': 'shield that soaks up hits', BINDING: 'hold enemies still for 5 s', 'COSMIC BLAST': 'beam from both hands', 'COMET RUN': 'charge as a comet', 'COSMIC WAVE': 'a wave that rolls over the street',
  RAYS: 'twelve seekers that share out your enemies', CORONA: 'ring of rays that turns bullets back', RESTORE: 'rebuild a damaged building nearby', FORESIGHT: 'steps round one blow every 5 s',
  GIANT: 'grow to 17 m', SHRINK: 'shrink to the size of a mouse', 'SIZE SURGE': 'one enormous swing', 'STOP TIME': 'stop or restart time', NOVA: 'nuke, once it has charged', SHIELD: 'energy shield on or off',
  DRONES: 'combat drones', REWIND: 'hold to rewind the last 12 s', CATACLYSM: 'flatten the whole town',
};
function buildHelpPowers() {
  $('helpHero').textContent = robot.name;
  const el = $('helpPowers'); el.textContent = '';
  for (const [k, name] of heroPowers()) {
    const row = document.createElement('div'); row.className = 'row';
    const key = document.createElement('span'); if (k !== '+') { const kbd = document.createElement('kbd'); kbd.textContent = k; key.appendChild(kbd); }
    const what = document.createElement('span'), n = document.createElement('b'); n.textContent = sentence(name); what.append(n, ' ' + (POWER_HELP[name] || '')); row.append(key, what); el.appendChild(row);
  }
}
buildPowerHud();

// what the dummy is fighting: the player, or the hologram decoy while one is up
function targetPos() { return powers.decoy ? powers.decoy.pos : player.pos; }
function targetChest(out) { return powers.decoy ? out.copy(powers.decoy.pos).setY(powers.decoy.pos.y + 1.6) : chestPos(out); }
function targetVel() { return powers.decoy ? ZERO : player.vel; }
const ZERO = new THREE.Vector3();

// ---------------------------------------------------------------- flying cars
function updateCarHits() {
  const pc = chestPos(tmp3), dc = dummy.chest(new THREE.Vector3());
  for (const c of cars.cars) {
    if (c.asleep || c.held) continue;
    const sp = c.v.length();
    if (sp < 9) continue;
    if (c.thrownBy === 'dummy' && c.p.distanceTo(targetChest(tmp2)) < 2.7) {
      dummy.ctx.hitPlayer(c.v.clone(), 46, 'car'); c.v.multiplyScalar(0.35); c.thrownBy = null;
      dummy.say(['Parking ticket!', 'Special delivery!', 'Hope you have insurance!'], true);
    } else if (c.thrownBy !== 'dummy' && dummy.mode !== 'held' && c.p.distanceTo(dc) < 2.5) {
      dummy.hit(dc, 3, c.v.clone().multiplyScalar(0.9)); c.v.multiplyScalar(0.6); c.thrownBy = null;
    }
  }
  // the player ramming cars at speed
  const sp = player.vel.length();
  if (sp > 9) { const c = cars.carAt(pc, 0.6); if (c && c !== player.holdingCar) { cars.hit(c, pc, player.vel.clone().multiplyScalar(0.9)); player.vel.multiplyScalar(0.85); shake = Math.min(1, shake + 0.15); sfx.boom(0.4); } }
}
// anything fast that brushes street furniture knocks it flying
function bumpProps() {
  const sp = player.vel.length();
  if (sp > 5) props.bump(tmp.copy(player.pos).setY(player.pos.y + 0.6), 0.9, player.vel);
  if (dummy.runFast && dummy.mode === 'stand') props.bump(tmp.copy(dummy.root).setY(dummy.root.y + 0.6), 0.7, tmp2.set(Math.sin(dummy.yaw) * 9, 0, Math.cos(dummy.yaw) * 9));
  for (const c of cars.cars) if (!c.asleep && !c.held && c.v.lengthSq() > 16) props.bump(c.p, 2.2, c.v);
}

// the dummy can lift a parked car and throw it
dummy.ctx.nearestCar = (p, r) => cars.nearest(p, r);
dummy.ctx.holdCar = (c) => cars.hold(c, 'dummy');
dummy.ctx.carryCar = (c, pos, yaw) => cars.carry(c, pos, yaw);
dummy.ctx.dropCar = (c) => cars.release(c, new THREE.Vector3(), null);
dummy.ctx.throwCar = (c) => {
  const aim = targetChest(new THREE.Vector3());
  const T = Math.max(0.35, Math.hypot(aim.x - c.p.x, aim.z - c.p.z) / 30);
  aim.addScaledVector(targetVel(), T * 0.7);
  cars.release(c, new THREE.Vector3((aim.x - c.p.x) / T, (aim.y - c.p.y) / T + 0.5 * 20 * T, (aim.z - c.p.z) / T), 'dummy');
  sfx.whoosh(); shake = Math.min(1, shake + 0.15);
};

// ---------------------------------------------------------------- the dummy fights back
let tagged = 0;
let fightsPref = true;
function setFights(v) {
  fightsPref = v;
  dummy.fights = v; if (!v) dummy.atk = null;
  try { localStorage.setItem('rubble-fight', v ? '1' : '0'); } catch (e) { /* ignore */ }
  $('fightHud').textContent = v ? 'Fights back' : 'Peaceful';
}
try { dummy.fights = localStorage.getItem('rubble-fight') !== '0'; } catch (e) { /* ignore */ }
setFights(dummy.fights);
// knock the player back with a jolt
// knock the player around (any source); dummy hits also count on the scoreboard
function knockPlayer(dir, power, kind = 'blast') {
  if (riftMute) return;
  if (heroP?.wardOn || (kit().acro && acro?.dodging) || (heroP && claudeArts.foresee(power, dir))) return;
  if (shield.on && shield.e > 0) { shield.flash = 1; shield.e = Math.max(0, shield.e - power * 0.002); player.vel.addScaledVector(dir.clone().normalize(), power * 0.1); return; }
  const d = dir.clone().setY(0).normalize();
  // real knockback: big launch plus a short loss of control so it carries (hard hits smash you through walls)
  const up = { tackle: 0.35, slam: 0.75, uppercut: 1.0, rock: 0.35, punch: 0.3 }[kind] ?? 0.3;
  player.vel.set(player.vel.x * 0.3, Math.max(0, player.vel.y * 0.3), player.vel.z * 0.3);
  player.vel.addScaledVector(d, power); player.vel.y += power * up;
  player.stun = power >= 18 ? 0.5 + power / 60 : power >= 8 ? 0.25 + power / 90 : 0;
  player.grounded = false; player.charging = false; player.punchT = 0;
  if (power >= 30) hitstop = Math.max(hitstop, 0.05 + power / 900);
  robot.hitReact(power, d); robot.wear.grime(power / 500);
  const c = chestPos(new THREE.Vector3());
  for (let i = 0; i < 24; i++) fx.sparks.emit(c, rndVec(new THREE.Vector3(), 14).addScaledVector(d, 6), new THREE.Color(5, 4, 2.5), 0.2 + Math.random() * 0.25, 0.6, 0.02);
  fx.wave(c, 1.6, 0.22);
  shake = Math.min(1, shake + 0.25 + power / 60);
  sfx.boom(0.4 + power / 45); sfx.punch(1);
}
dummy.ctx.hitPlayer = (dir, power, kind) => {
  if (powers.decoy) { powers.decoyHit(power); return; } // it was fighting the hologram
  if (shield.on && dummies.some((d) => d.active && d.has('breaker'))) {
    shield.e = Math.max(0, shield.e - 0.4); shield.flash = 1;
    if (shield.e <= 0.01) { shield.on = false; banner('SHIELD BROKEN', 'it learned to break it', 1.2); sfx.glass(); }
  }
  dummy.noteHit();
  const m = dummy.v.dmg * (1 + 0.06 * (mind.signalLost ? 0 : relays.alive));
  knockPlayer(dir, power * Math.sqrt(m), kind);
  tagged++; $('tagHud').textContent = tagged;
  hurtPlayer(power * 0.75 * m);
  // reactive armour / a raised shield sends it flying back
  if ((up.thorns || shield.on) && power > 4) {
    const dc = dummy.chest(new THREE.Vector3()), away = dc.clone().sub(player.pos).setY(0).normalize();
    dummy.hit(dc, 3, away.multiplyScalar(30 + 15 * up.thorns + (shield.on ? 15 : 0)).add(new THREE.Vector3(0, 9, 0)), 1);
    fx.wave(chestPos(new THREE.Vector3()), 3, 0.25, new THREE.Color(0.6, 2.4, 3.5));
  }
};
dummy.ctx.clang = (p) => { sfx.clang?.(); for (let i = 0; i < 10; i++) fx.sparks.emit(p, rndVec(new THREE.Vector3(), 16), new THREE.Color(5, 4.5, 3), 0.2, 0.8, 0.02); };

// ---------------------------------------------------------------- waves, health, score
// Knock the dummy out to bring on the next, tougher variant. Your armour regenerates when you
// avoid hits for a few seconds; get knocked out and you're back up with a score penalty.
const game = { wave: 0, score: 0, combo: 0, comboT: 0, php: 200, pmax: 200, regenT: 0, invuln: 0, nextWaveT: -1, bannerT: 0, best: 0 };
try { game.best = parseInt(localStorage.getItem('rubble-best') || '0', 10) || 0; } catch (e) { /* ignore */ }
function banner(text, sub = '', t = 2.6) { $('banner').hidden = false; $('bannerText').textContent = text; $('bannerSub').textContent = sub; game.bannerT = t; fitBanner(); }
// long banners shrink to fit the screen
function fitBanner() {
  const txt = $('bannerText'); if ($('banner').hidden) return;
  txt.style.fontSize = '';
  const maxW = Math.max(160, innerWidth - 48), w = txt.scrollWidth;
  if (w > maxW) txt.style.fontSize = Math.max(18, parseFloat(getComputedStyle(txt).fontSize) * maxW / w) + 'px';
}
addEventListener('resize', fitBanner);
function variantFor(i) {
  const v = VARIANTS[Math.min(i, VARIANTS.length - 1)];
  const extra = Math.max(0, i - (VARIANTS.length - 1));
  return { ...v, hp: Math.round(v.hp * (1 + extra * 0.35)), dmg: v.dmg * (1 + extra * 0.1), name: extra ? `${v.name} ${extra + 1}` : v.name };
}
const INTROS = { Rookie: 'Fresh out of the box!', Brawler: "I've been working out.", Speedster: 'Catch me if you can!', Juggernaut: 'Go on. Hit me.', Champion: 'Finally. A worthy opponent.' };
dummy.onKO = (d) => {
  mind.event('unitDown');
  if (d && d.isHelper) { game.score += 1500; banner('ECHO DOWN', '+1,500', 1.2); sfx.boom(0.9); setTimeout(() => { if (d.ko) parkDummy(d); }, 3500); return; }
  const bonus = d && d.v.name === 'Champion' ? 5000 : 1000;
  game.score += bonus;
  banner('KNOCKOUT!', `+${bonus.toLocaleString()}`);
  game.pickT = 1.6; game.windUsed = 0;
  sfx.boom(1.2);
  // it lies there a while, then is taken away
  if (d) setTimeout(() => { const e = enemies.find((x) => x.ref === d); if (e && d.ko) despawn(e); }, 6000);
};
dummy.onDamage = (d) => {
  if (up.lifesteal) game.php = Math.min(game.pmax, game.php + d * up.lifesteal);
  if (!ult.lock) ult.k = Math.min(1, ult.k + d * 0.0028 * up.ult);
  game.combo = game.comboT > 0 ? game.combo + 1 : 1; game.comboT = 2.5;
  game.score += Math.round(d * 3 * (1 + Math.min(40, game.combo) * 0.1));
};
function hurtPlayer(d) {
  if (riftMute) return;
  if (game.invuln > 0) return;
  if (kit().id === 'zenith' && arts.absorb(d)) return; // the sigil shield takes it
  if (kit().id === 'magnitude') { if (size.tiny && Math.random() < 0.7) return; if (size.giant) d *= 0.4; } // too small to hit; too big to hurt
  if (claudeArts.haloOn) { claudeArts.soak(d); return; }
  if (claudeArts.foresee(d)) return;
  if (heroP?.wardOn) { heroP.ward = Math.max(0, heroP.ward - d * 0.01); fx.sparks.emit(chestPos(tmp3), rndVec(tmp2, 6), new THREE.Color(0.6, 4, 1.3), 0.3, 0.5, 0.05); return; }
  d *= kit().armor * heroP.armorMul * up.armor * DIFF[settings.diff].taken;
  if (shield.on && shield.e > 0) { shield.e = Math.max(0, shield.e - d * 0.004); shield.flash = 1; sfx.clang(); return; }
  ult.k = Math.min(1, ult.k + d * 0.003 * up.ult);
  game.php -= d; game.regenT = up.regenDelay; robot.wear.hit(d / (game.pmax * 2.5));
  $('hpBox').classList.add('hit'); setTimeout(() => $('hpBox').classList.remove('hit'), 140);
  if (game.php <= 0 && kit().id === 'zenith' && arts.cheatDeath()) return; // the healing factor won't let go
  if (game.php <= 0 && up.secondWind > (game.windUsed || 0)) {
    game.windUsed = (game.windUsed || 0) + 1; game.php = game.pmax * 0.5; game.invuln = 3;
    banner('SECOND WIND', 'back in the fight', 1.6); nova(chestPos(new THREE.Vector3()), 0.7);
    return;
  }
  if (game.php <= 0 && survival.on) { endSurvival(); return; }
  if (game.php <= 0) {
    game.php = game.pmax; game.invuln = 2.5; robot.wear.clean(); game.score = Math.max(0, game.score - 500);
    banner('KNOCKED OUT', 'back on your feet · −500'); mind.event('playerDown');
    dummy.say(['Down goes the robot!', 'Stay down!', 'And THAT is how it is done.'], true);
  }
}
// battle damage on everyone in the fight (wear.js). The player's armour mends itself after 20 seconds out of
// trouble; an enemy's damage follows its health.
function updateWear(dt) {
  robot.wear.mend(dt); robot.wear.update();
  for (const b of bossPool) {
    if (!b.active || !b.robot || b.isShade) continue; // shades are shadows: nothing to scratch
    b.robot.wear ||= new Wear(b.robot.root, { detail: b.S >= 5 ? 2 : 1 });
    b.robot.wear.follow(1 - b.hp / b.max); b.robot.wear.update();
  }
  for (const d of dummies) if (d.active) { d.wear.follow(Math.max(1 - d.hp / d.v.hp, d.battered)); d.wear.update(); }
  for (const d of hounds.dogs) { d.wear ||= new Wear(d.g); d.wear.follow(1 - d.hp / 140); d.wear.update(); }
}
function updateGame(dt) {
  game.comboT = Math.max(0, game.comboT - dt); if (game.comboT === 0) game.combo = 0;
  game.invuln = Math.max(0, game.invuln - dt);
  game.pmax = 200 + up.hpAdd;
  game.regenT -= dt; if (game.regenT <= 0) game.php = Math.min(game.pmax, game.php + 14 * up.regen * dt);
  if (game.pickT > 0) { game.pickT -= dt; if (game.pickT <= 0) openPicker(); }
  if (game.bannerT > 0) { game.bannerT -= dt; $('banner').style.opacity = Math.min(1, game.bannerT * 2); if (game.bannerT <= 0) $('banner').hidden = true; }
  if (game.score > game.best) { game.best = game.score; if (Math.random() < dt) { try { localStorage.setItem('rubble-best', String(Math.round(game.best))); } catch (e) { /* ignore */ } } }
  // the top bar follows the enemy you're locked onto, or the nearest
  let tgtName = '', tgtK = 0, bestD = 1e9;
  for (const d of dummies) if (d.active && !d.ko) { let dd = d.chest(tmp).distanceTo(player.pos); if (d === lockOn.target?.ref) dd = -1; if (dd < bestD) { bestD = dd; tgtName = d.v.name.toUpperCase() + (d.adapt ? `${d.adapt.level ? ` · ADAPTED ×${d.adapt.level}` : ''}${helpers.alive && !d.isHelper ? ` · ${helpers.alive} ECHO${helpers.alive > 1 ? 'ES' : ''}` : ''}` : d.v.invulnerable ? ' · INDESTRUCTIBLE' : ''); tgtK = d.hp / d.v.hp; } }
  for (const b of liveBosses()) { if (b.isRaid) continue; const dd = b === lockOn.target?.ref ? -1 : b._distTo(player.pos); if (dd < bestD) { bestD = dd; tgtName = b.name; tgtK = b.hp / b.max; } }
  const rb = raid.boss && raid.boss.active && !raid.boss.dead ? raid.boss : null;
  $('raidBar').hidden = !rb;
  if (rb) { $('raidPhase').textContent = `PHASE ${rb.phase + 1} · ${PHASES[rb.phase].name}`; $('raidFill').style.transform = `scaleX(${Math.max(0, rb.hp / rb.max)})`; $('raidBar').classList.toggle('crit', critT > 0); }
  const as = army.status();
  $('armyBar').hidden = !as;
  if (as) {
    $('armyInfo').textContent = as.beaten ? `DEFEATED · ${as.kills} troops down` : `WAVE ${as.wave} · ${as.troops} TROOPS · ${as.tanks} TANK${as.tanks === 1 ? '' : 'S'}${as.gunships ? ` · ${as.gunships} GUNSHIP${as.gunships > 1 ? 'S' : ''}` : ''}${as.jets ? ` · ${as.jets} JET${as.jets > 1 ? 'S' : ''} INBOUND` : ''}`;
    $('armyFill').style.transform = `scaleX(${as.hq})`;
  }
  $('enemy').hidden = !tgtName && !survival.on; $('enemyBar').hidden = !tgtName;
  $('waveName').textContent = [survival.on ? `SURVIVAL WAVE ${survival.wave}` : '', tgtName].filter(Boolean).join(' · ');
  $('dhpFill').style.transform = `scaleX(${Math.max(0, tgtK)})`;
  $('scoreVal').textContent = Math.round(game.score).toLocaleString();
  $('comboVal').textContent = game.combo > 1 ? `${game.combo} hits, ×${(1 + Math.min(40, game.combo) * 0.1).toFixed(1)}` : game.best > game.score ? `Best ${Math.round(game.best).toLocaleString()}` : '';
  $('hpFill').style.transform = `scaleX(${Math.max(0, game.php / game.pmax)})`;
}

// hurl a chunk of rubble on a ballistic arc, leading the player
const rocks = [];
dummy.ctx.throwRock = (from, spread = 0, size = 1) => {
  const aim = targetChest(new THREE.Vector3());
  const dist = Math.hypot(aim.x - from.x, aim.z - from.z);
  const T = Math.max(0.3, dist / 30);
  aim.addScaledVector(targetVel(), T * 0.8);
  if (spread) { const side = new THREE.Vector3(aim.z - from.z, 0, -(aim.x - from.x)).normalize(); aim.addScaledVector(side, spread * 2.2); }
  const v = new THREE.Vector3((aim.x - from.x) / T, (aim.y - from.y) / T + 0.5 * 20 * T, (aim.z - from.z) / T);
  const it = debris.spawn(from, v, MAT.CONCRETE, new THREE.Color(0.75, 0.73, 0.7), 0.6 * size);
  if (it) rocks.push({ it, life: 5, prev: v.length(), size });
  sfx.whoosh();
};
dummy.ctx.whoosh = () => sfx.whoosh();
// Reflective Plating: your laser comes back at you
dummy.ctx.reflectLaser = (dt, d) => {
  hurtPlayer(16 * dt);
  if (Math.random() < dt * 12) { const c = d.chest(new THREE.Vector3()); fx.sparks.emit(c, chestPos(new THREE.Vector3()).sub(c).setLength(60), new THREE.Color(6, 2, 1), 0.25, 0, 0.06); }
};
dummy.onAdapt = (d, a) => {
  banner('CHAMPION ADAPTS', `${a.name}: ${a.desc}`, 3);
  fx.wave(d.chest(new THREE.Vector3()), 5, 0.45, new THREE.Color(3, 2.6, 1)); sfx.zap?.(1.2); sfx.freeze(true); setTimeout(() => sfx.freeze(false), 120);
};
const adrenalineOn = () => up.adrenaline > 0 && game.php < game.pmax * 0.35;
dummy.ctx.dmgMul = () => up.dmg * (adrenalineOn() ? 1 + 0.6 * up.adrenaline : 1);
dummy.ctx.poiseMul = () => up.poise;
// metal-on-metal sparks where it's hit, and armour plates that break off and clatter away
dummy.ctx.sparks = (p, k) => { for (let i = 0; i < 4 + k * 22; i++) fx.sparks.emit(p, rndVec(new THREE.Vector3(), 6 + k * 18), new THREE.Color(5, 3.6, 1.8), 0.15 + Math.random() * 0.3, 0.9, 0.02); if (k > 0.5) sfx.clang(); };
dummy.ctx.shed = (p) => { debris.spawn(p, rndVec(new THREE.Vector3(), 7).add(new THREE.Vector3(0, 6, 0)), MAT.TRIM_DARK, new THREE.Color(0.55, 0.58, 0.62), 0.35); sfx.clang(); };
// the rock bursts where it lands: a small blast that hurts if you're near it
function rockBurst(p, size) {
  smash(p, 1.1 * size, { outward: 6, up: 3 });
  fx.wave(p, 2.6 * size, 0.25, new THREE.Color(1.6, 1.3, 1.0));
  blastAll(p, 4, 10);
  dustColor.setRGB(0.6, 0.57, 0.53);
  for (let i = 0; i < 8; i++) fx.dust.emit(p, rndVec(tmp3, 6), dustColor, 1.2, 1.4, 2, 0.4);
  const c = targetChest(new THREE.Vector3()), dd = c.distanceTo(p);
  if (dd < 3.2) dummy.ctx.hitPlayer(c.clone().sub(p), 26 * size * (1 - dd / 4), 'rock');
  sfx.boom(0.3);
}
function updateRocks(dt) {
  const c = targetChest(tmp3);
  for (let i = rocks.length - 1; i >= 0; i--) {
    const r = rocks[i];
    r.life -= dt;
    if (r.it.dead || r.life <= 0) { rocks.splice(i, 1); continue; }
    const sp = r.it.v.length();
    if (sp > 5 && r.it.p.distanceTo(c) < 1.4) {
      dummy.ctx.hitPlayer(r.it.v.clone(), 30 * r.size, 'rock');
      rockBurst(r.it.p.clone(), r.size * 0.7);
      r.it.v.multiplyScalar(-0.25);
      dummy.say(['Bullseye!', 'Nothing but brick!', 'Ha! Got you!'], true);
      rocks.splice(i, 1); continue;
    }
    if (r.prev > 10 && sp < r.prev * 0.55) { rockBurst(r.it.p.clone(), r.size); rocks.splice(i, 1); continue; } // hit something
    r.prev = sp;
  }
}
// leaping ground slam: shockwave that breaks what it lands on and launches you if you're close
dummy.ctx.slam = (p) => {
  smash(p.clone().add(new THREE.Vector3(0, 0.2, 0)), 2.6, { outward: 9, up: 6, max: 600 });
  fx.ring(p, 16, 0.6); fx.wave(p.clone().add(new THREE.Vector3(0, 0.6, 0)), 7, 0.35, new THREE.Color(1.8, 1.6, 1.3));
  blastAll(p, 12, 24, null, 0.9);
  dustColor.set(0xb9ad98);
  for (let i = 0; i < 36; i++) { const a = Math.random() * 6.28; fx.dust.emit(tmp.set(p.x, p.y + 0.4, p.z), tmp2.set(Math.cos(a) * 15, 0.6, Math.sin(a) * 15), dustColor, 1.6, 1.6 + Math.random(), 2.4, 0.45); }
  const tp = targetPos(), dd = Math.hypot(tp.x - p.x, tp.z - p.z);
  if (dd < 9 && Math.abs(tp.y - p.y) < 4) dummy.ctx.hitPlayer(new THREE.Vector3(tp.x - p.x, 0, tp.z - p.z), 14 + 32 * (1 - dd / 9), 'slam');
  shake = Math.min(1, shake + Math.max(0.15, 0.7 - p.distanceTo(camera.position) / 60));
  sfx.boom(1.1);
};


// optional comic-ink outlines on the characters (toggle with O)
const outlines = [...chars.filter(Boolean).map((c) => addOutline(c.root)), addOutline(dummy.group, { thickness: 0.003 })];
let outlineOn = true;
onNewChar = (c) => { const o = addOutline(c.root); o.setVisible(outlineOn); outlines.push(o); };
try { outlineOn = localStorage.getItem('rubble-ink') !== '0'; } catch (e) { /* ignore */ }
function setOutline(v) { outlineOn = v; outlines.forEach((o) => o.setVisible(v)); try { localStorage.setItem('rubble-ink', v ? '1' : '0'); } catch (e) { /* ignore */ } }
setOutline(outlineOn);
// sculpt the rest of the cast in the gaps between frames, so nobody makes the game stutter when they turn up
{
  const queue = [M.HOUND, D.SHADE, D.VANTA, D.COLOSSUS, D.WARLORD, D.SNIPER, D.STALKER, M.BUILDER, D.BEHEMOTH, D.PRIME, D.SOVEREIGN, D.SENTINEL, D.SPECTRE, D.REND, D.TITAN, D.REGENT, D.ZENITH, D.MAGNITUDE, D.CLAUDE];
  const idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 150 }) : (f) => setTimeout(f, 30);
  const work = (left) => { if (sculpting(queue[0], Math.max(4, (left?.timeRemaining?.() || 0) - 2))) queue.shift(); if (queue.length) idle(work); };
  setTimeout(() => idle(work), 1500);
}
parkDummy(dummyA); parkDummy(dummyB); parkDummy(echoA); parkDummy(echoB);
setTimeout(() => banner('PRESS R', 'to call in an enemy', 3), 1500);

// ---------------------------------------------------------------- player
const player = {
  pos: new THREE.Vector3(0, 0, 13), vel: new THREE.Vector3(), flying: false, grounded: true,
  yaw: Math.PI, camYaw: Math.PI, camPitch: -0.08, camDist: 5.5, holding: false, throwT: 0, throwWind: 0, yawVel: 0,
  charge: 0, charging: false, punchT: 0, punchDir: new THREE.Vector3(), punchPow: 0, punchHit: false, laser: false, laserTick: 0,
};
const keys = new Set();
const mouse = { l: false, r: false };
let locked = false, started = false, fallbackLook = false;

function fwd3(out) { const cp = Math.cos(player.camPitch); return out.set(Math.sin(player.camYaw) * cp, Math.sin(player.camPitch), Math.cos(player.camYaw) * cp); }
function fwdH(out) { return out.set(Math.sin(player.camYaw), 0, Math.cos(player.camYaw)); }
function rightH(out) { return out.set(-Math.cos(player.camYaw), 0, Math.sin(player.camYaw)); }
function chestPos(out) { out.copy(player.pos); out.y += 1.6 * (robot.kit.id === 'magnitude' ? robot.root.scale.x : 1); return out; }

// Where the crosshair points in the world.
const aim = { point: new THREE.Vector3(), normal: new THREE.Vector3(), kind: 'none', t: 0 };
function updateAim() {
  const o = tmp.copy(camera.position);
  const d = camera.getWorldDirection(tmp2);
  const held = lockOn.point(lockP); // locked on: aim at the enemy itself, not wherever the crosshair has got to
  if (held) d.subVectors(lockP, o).normalize();
  const skip = Math.max(0, camera.position.distanceTo(player.pos) - 1.5);
  o.addScaledVector(d, skip);
  let best = 600, kind = 'sky';
  aim.normal.set(0, 0, 0);
  const vh = vox.raycast(o, d, best);
  if (vh) { best = vh.t; kind = 'voxel'; aim.normal.set(vh.nx, vh.ny, vh.nz); }
  if (dummy.mode !== 'held') { const dh = dummy.raycast(o, d, best); if (dh) { best = dh.t; kind = 'dummy'; aim.normal.copy(d).negate(); } }
  aim.car = null;
  { const ch = cars.raycast(o, d, best); if (ch && ch.car !== player.holdingCar) { best = ch.t; kind = 'car'; aim.car = ch.car; aim.normal.copy(d).negate(); } }
  { const th = train.raycast(o, d, best); if (th) { best = th.t; kind = 'voxel'; aim.normal.copy(d).negate(); } }
  { const bh = blocks.raycast(o, d, best); if (bh) { best = bh.t; kind = 'voxel'; aim.normal.copy(d).negate(); } }
  aim.hound = null; { const hh = hounds.rayHit(o, d, best); if (hh) { best = hh.t; kind = 'hound'; aim.hound = hh.d; aim.normal.copy(d).negate(); } }
  aim.swarmBot = null; { const sb = swarm.rayHit(o, d, best); if (sb) { best = sb.t; kind = 'swarm'; aim.swarmBot = sb.b; aim.normal.copy(d).negate(); } }
  if (boss.active) { const bt = boss.rayHit(o, d, best); if (bt != null) { best = bt; kind = 'boss'; aim.normal.copy(d).negate(); } }
  aim.mil = null; { const mh = life.rayHit(o, d, best); if (mh) { best = mh.t; kind = 'mil'; aim.mil = mh; aim.normal.copy(d).negate(); } }
  if (d.y < 0) {
    const tg = -o.y / d.y;
    if (Math.hypot(o.x, o.z) < 600 && Math.hypot(o.x + d.x * Math.min(tg, best), o.z + d.z * Math.min(tg, best)) < 600) { if (tg < best) { best = tg; kind = 'ground'; aim.normal.set(0, 1, 0); } }
    else {
      // march the hills
      for (let t = 2; t < best; t += Math.max(2, t * 0.02)) {
        const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
        if (y < groundH(x, z)) { best = t; kind = 'ground'; aim.normal.set(0, 1, 0); break; }
      }
    }
  }
  if (held) { // slipped past the enemy (between a hound's legs, say): call it a hit
    const L = lockOn.target, t = lockP.distanceTo(o);
    if (best > t + L.r) { best = t; kind = L.kind; aim.normal.copy(d).negate(); if (kind === 'hound') aim.hound = L.ref; else if (kind === 'swarm') aim.swarmBot = L.ref; else if (kind === 'mil') aim.mil = { o: L.ref, kind: L.mil }; }
  }
  aim.point.copy(o).addScaledVector(d, best); aim.kind = kind; aim.t = best + skip;
}

// ---------------------------------------------------------------- lock-on (Y)
const lockP = new THREE.Vector3();
const MIL_NAME = { tank: 'Tank', gunship: 'Gunship', police: 'Police', soldier: 'Soldier', base: 'Army base', jet: 'Jet' };
const milGone = (o) => o.dead || o.wrecked || o.held || o.ally > 0;
const lockOn = new LockOn({
  player, enabled: () => settings.lock && !ap.on && !pocket.inside,
  eye: (out) => out.set(player.pos.x, player.pos.y + 2.2 * robot.root.scale.x, player.pos.z).addScaledVector(rightH(tmp3), camState.shoulder),
  forward: (out) => fwd3(out),
  targets: () => {
    const L = [];
    for (const d of dummies) if (d.active && !d.ko) L.push({ ref: d, name: d.v.name, kind: 'dummy', r: 0.8, pos: (o) => (d.active && !d.ko && d.mode !== 'held' ? d.chest(o) : null) });
    // a cloaked Stalker can't be locked onto until it shows itself
    for (const b of liveBosses()) L.push({ ref: b, name: b.name, kind: 'boss', r: b.radius || 1, pos: (o) => (b.active && !b.dead && b.state !== 'held' && !(b instanceof Stalker && !(b.reveal > 0)) ? o.copy(b.pos).setY(b.pos.y + (b.chestY ?? (b.S || 1) * 1.2)) : null) });
    for (const h of hounds.dogs || []) if (!h.dead) L.push({ ref: h, name: 'Hound', kind: 'hound', r: 0.8, pos: (o) => (h.dead || !hounds.dogs.includes(h) ? null : o.copy(h.p).setY(h.p.y + 0.8)) });
    for (const b of swarm.bots || []) if (!b.dead) L.push({ ref: b, name: 'Swarm bot', kind: 'swarm', r: 0.5, pos: (o) => (b.dead || !swarm.bots.includes(b) ? null : o.copy(b.p)) });
    for (const T of life._targets()) if (!milGone(T.o)) { const y = T.p.y - T.o.p.y; L.push({ ref: T.o, name: MIL_NAME[T.kind], kind: 'mil', mil: T.kind, minor: true, r: T.r, pos: (o) => (milGone(T.o) || !life.has(T.o) ? null : o.copy(T.o.p).setY(T.o.p.y + y)) }); }
    return L;
  },
});
function setLock(on) {
  settings.lock = on; lockOn.clear(); if (on) lockOn.update(0);
  banner(on ? 'LOCK-ON' : 'LOCK-ON OFF', on ? (lockOn.target ? lockOn.target.name : 'waiting for an enemy') : '', 1.1);
  sfx.tick?.(on); applySettings();
}
function toggleWanted() {
  settings.wanted = !settings.wanted;
  if (!settings.wanted) life.standDown();
  banner(settings.wanted ? 'POLICE ON' : 'POLICE OFF', settings.wanted ? 'wreck enough and they come for you' : 'nobody is after you', 1.4);
  applySettings();
}
// the two switches by the score
function showToggles(w = life?.wanted || 0) {
  $('stars').textContent = '★'.repeat(w); $('starsOff').textContent = '★'.repeat(5 - w);
  $('wantedBtn').setAttribute('aria-pressed', String(settings.wanted)); $('lockBtn').setAttribute('aria-pressed', String(settings.lock));
}
// brackets round whoever you're locked onto
const reticle = $('reticle');
function updateReticle() {
  const on = lockOn.point(tmp); reticle.hidden = !on; $('crosshair').classList.toggle('locked', !!on);
  const state = !settings.lock ? 'Off' : ap.on ? 'Paused' : on ? lockOn.target.name : 'No enemy';
  if ($('lockState').textContent !== state) $('lockState').textContent = state;
  if (!on) return;
  const dist = tmp.distanceTo(camera.position); tmp.project(camera);
  if (tmp.z > 1) { reticle.hidden = true; return; }
  const size = Math.max(34, Math.min(190, lockOn.target.r * 2.6 / dist * innerHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2))));
  reticle.style.width = reticle.style.height = `${size.toFixed(0)}px`;
  reticle.style.transform = `translate(${((tmp.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((-tmp.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px) translate(-50%, -50%)`;
}
function aimDirFrom(from, out) { return out.subVectors(aim.point, from).normalize(); }

// ---------------------------------------------------------------- input
const overlay = $('overlay');
function requestLock() {
  sfx.init();
  started = true;
  if (ap.on) { overlay.hidden = true; return; } // Claude is playing: no mouse lock, the cursor stays free
  try {
    const p = renderer.domElement.requestPointerLock();
    if (p && p.catch) p.catch(() => enableFallback());
  } catch (e) { enableFallback(); }
  setTimeout(() => { if (!locked) enableFallback(); }, 600);
}
// a browser can refuse the lock once and allow it a moment later (Chrome does just after Esc), so the first few
// clicks in the game ask again
let relocks = 0;
function retryLock() {
  if (!fallbackLook || relocks >= 3) return;
  relocks++;
  try { renderer.domElement.requestPointerLock()?.catch?.(() => {}); } catch (e) { /* not available here */ }
}
let hintT = 0;
function enableFallback() { if (!fallbackLook) { $('lookhint').hidden = false; clearTimeout(hintT); hintT = setTimeout(() => { $('lookhint').hidden = true; }, 6000); } fallbackLook = true; overlay.hidden = true; }
overlay.addEventListener('click', requestLock);
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === renderer.domElement;
  if (help.open && !locked) toggleHelp(false);
  if (locked) { overlay.hidden = true; fallbackLook = false; relocks = 0; freeCursor(); $('lookhint').hidden = true; }
  else if (apPrompt.open || ap.on) { /* the take-over prompt or Claude's turn: keep the cursor free, no pause screen */ }
  else if (started && !fallbackLook) { overlay.hidden = false; $('startBtn').textContent = 'Click to resume'; mouse.l = mouse.r = false; player.laser = false; }
});
document.addEventListener('pointerlockerror', enableFallback);
// leaving the tab pauses the game in every look mode, not only when the mouse was locked
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden' || !started || !overlay.hidden) return;
  overlay.hidden = false; $('startBtn').textContent = 'Click to resume'; mouse.l = mouse.r = false; player.laser = false;
});
// ---------------------------------------------------------------- settings (Esc pauses and shows them)
const settings = { music: 0.8, fx: 1, sens: 1, invert: false, diff: 1, police: 'calm', wanted: true, lock: false, stats: false };
try { Object.assign(settings, JSON.parse(localStorage.getItem('rubble-settings') || '{}')); } catch (e) { /* defaults */ }
if (settings.police === 'off') { settings.police = 'calm'; settings.wanted = false; } // how older saves switched them off
const DIFF = [{ name: 'Easy', taken: 0.55 }, { name: 'Normal', taken: 1 }, { name: 'Hard', taken: 1.6 }];
const CHECKS = [['setInvert', 'invert'], ['setWanted', 'wanted'], ['setLock', 'lock'], ['setStats', 'stats']];
function applySettings() {
  sfx.setVolumes?.(settings.fx, settings.music);
  for (const [id, k] of [['setMusic', 'music'], ['setFx', 'fx'], ['setSens', 'sens']]) { const el = $(id); if (el) el.value = settings[k]; }
  for (const [id, k] of CHECKS) $(id).checked = settings[k];
  $('setPolice').disabled = !settings.wanted; $('hudR').hidden = !settings.stats; showToggles();
  if ($('setDiff')) $('setDiff').value = settings.diff;
  if ($('setPolice')) $('setPolice').value = settings.police;
  try { localStorage.setItem('rubble-settings', JSON.stringify(settings)); } catch (e) { /* ignore */ }
}
for (const [id, k, num] of [['setMusic', 'music', 1], ['setFx', 'fx', 1], ['setSens', 'sens', 1], ['setDiff', 'diff', 1], ['setPolice', 'police', 0]]) {
  $(id)?.addEventListener('input', (e) => { settings[k] = num ? +e.target.value : e.target.value; applySettings(); });
}
for (const [id, k] of CHECKS) $(id).addEventListener('change', (e) => { settings[k] = e.target.checked; if (k === 'wanted' && !settings.wanted) life.standDown(); if (k === 'lock') lockOn.clear(); applySettings(); });
// clickable whenever the cursor is free; the focus goes straight back so Space still jumps
for (const [id, f] of [['wantedBtn', toggleWanted], ['lockBtn', () => setLock(!settings.lock)]]) $(id).addEventListener('click', (e) => { e.stopPropagation(); f(); e.currentTarget.blur(); });
$('settings')?.addEventListener('click', (e) => e.stopPropagation());
$('setQual')?.addEventListener('change', (e) => { const v = e.target.value; if (v === 'auto') { autoQuality = true; } else setQuality(+v, true); });
applySettings();

// ---------------------------------------------------------------- looking around
// Every way of looking ends in look(): the locked mouse, the free cursor (a page that isn't allowed to lock the
// mouse, and every iPad), a two-finger scroll and a finger on the glass.
const looking = () => (locked || fallbackLook) && !help.open && !apPrompt.open && !ap.on && overlay.hidden;
function look(dx, dy, s) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return; // one bad number would break the camera for good
  lockOn.look(Math.abs(dx) + Math.abs(dy));
  if (wheel.open) { wheel.mx += dx; wheel.my += dy; return; } // steering the power wheel
  s *= settings.sens;
  player.camYaw -= dx * s;
  player.camPitch = Math.max(-1.45, Math.min(1.45, player.camPitch - dy * s * (settings.invert ? -1 : 1)));
}
// a free cursor runs out of screen, so resting it against an edge keeps the camera turning that way
const EDGE = 40, cursor = { x: null, y: null, ex: 0, ey: 0, touchT: -1e9 };
const edgePush = (v, size) => (v < EDGE ? v / EDGE - 1 : v > size - EDGE ? 1 - (size - v) / EDGE : 0);
function freeCursor() { cursor.x = cursor.y = null; cursor.ex = cursor.ey = 0; }
function updateEdgeLook(dt) {
  if (!fallbackLook || !looking() || wheel.open || (!cursor.ex && !cursor.ey)) return;
  look(cursor.ex * dt * 550, cursor.ey * dt * 300, 0.004);
}
addEventListener('mousemove', (e) => {
  if (performance.now() - cursor.touchT < 800) return; // the mouse events a browser makes up after a tap
  // older iPads have no movementX, so fall back on where the cursor was
  const dx = e.movementX ?? (cursor.x === null ? 0 : e.clientX - cursor.x), dy = e.movementY ?? (cursor.y === null ? 0 : e.clientY - cursor.y);
  cursor.x = e.clientX; cursor.y = e.clientY;
  const free = fallbackLook && e.target === renderer.domElement; // not while reaching for a button
  cursor.ex = free ? edgePush(e.clientX, innerWidth) : 0; cursor.ey = free ? edgePush(e.clientY, innerHeight) : 0;
  if (looking()) look(dx, dy, fallbackLook ? 0.004 : 0.0022);
});
document.documentElement.addEventListener('mouseleave', freeCursor);
addEventListener('blur', freeCursor);
// two fingers on a trackpad look around without ever running out of room; fingers right looks right with a Mac's
// natural scrolling
addEventListener('wheel', (e) => {
  if (!looking() || e.target.closest?.('#spawnMenu, #upg')) return;
  e.preventDefault(); // no page scroll, and no swipe back to the previous page
  if (e.ctrlKey) return; // a pinch
  const k = e.deltaMode ? 16 : 1, cap = (v) => Math.max(-80, Math.min(80, v * k));
  look(-cap(e.deltaX), -cap(e.deltaY), 0.004);
}, { passive: false });
// a finger dragged across the picture
let touch = null;
renderer.domElement.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !touch) touch = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'touch' || touch?.id !== e.pointerId) return;
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y; touch.x = e.clientX; touch.y = e.clientY;
  if (looking()) look(dx, dy, 0.005);
});
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => { if (e.pointerType !== 'touch') return; cursor.touchT = performance.now(); if (touch?.id === e.pointerId) touch = null; });

// ---------------------------------------------------------------- Claude takes over (` or the button)
// Asking first: the mouse lock is released before the prompt opens, so the cursor is free to click Accept.
// While Claude plays, the cursor stays free and your mouse and keys do nothing except ` / Esc (take back
// control), H, Q, O and 8.
const ap = new Autopilot({
  player, keys, mouse, vox, kit,
  // every enemy unit it could fight, for its tactical planner: where it is, how hurt, how dangerous, how big
  enemies() {
    const out = [];
    for (const e of enemies) {
      const r = e.ref; if (!r || r.dead || r.active === false) continue;
      if (e.kind === 'swarm') { for (const b of r.bots || []) out.push({ id: b, p: b.p, hp: Math.max(0, b.hp) / 30, threat: 0.5, radius: 0.5, name: 'the swarm', small: true }); continue; }
      if (e.kind === 'hounds') { for (const d of r.dogs || []) out.push({ id: d, p: d.p, hp: Math.max(0, d.hp) / 140, threat: 1, radius: 0.8, name: 'the hounds', small: true }); continue; }
      if (e.kind === 'dummy') {
        if (r.ko) continue; // knocked out counts as beaten
        out.push({ id: r, p: r.chest(new THREE.Vector3()), hp: r.hp / (r.v?.hp || 260), threat: r.adapt ? 2 : 1.4, radius: 0.8, name: r.adapt ? 'the Champion' : 'the dummy' });
        continue;
      }
      const p = r.chest ? r.chest(new THREE.Vector3()) : (r.pos || r.group?.position || r.root?.position);
      if (!p) continue;
      const big = (r.S || 1) > 3;
      out.push({ id: r, p, hp: r.max ? r.hp / r.max : 1, threat: big ? 3 : 2, radius: big ? (r.S || 4) * 1.2 : 1.2, name: r.name ? r.name.charAt(0) + r.name.slice(1).toLowerCase() : 'the enemy' });
    }
    return out.filter((u) => u.p.y < 150 && u.hp > 0); // not chasing a jet into the stratosphere
  },
  enemyPos(out) {
    let best = null, bd = 220;
    for (const u of this.enemies()) { const dd = u.p.distanceTo(player.pos); if (dd < bd) { bd = dd; best = u.p; } }
    return best ? out.copy(best) : null;
  },
  dronesReady: () => !drones || !drones.length,
  // the upgrade picker after a win: it chooses for itself, survival first (its brief is to avoid damage)
  upgradeChoice() {
    if (!picker.open) return;
    const rank = ['deflector', 'aegis', 'plating', 'nanite', 'heavy', 'leech', 'quick', 'thrust', 'reactor', 'adrenaline', 'thorns', 'wind', 'breaker', 'swarm'];
    let bi = 0, br = 1e9;
    picker.opts.forEach((u, i) => { const r = rank.indexOf(u.id); const rr = r < 0 ? 50 : r; if (rr < br) { br = rr; bi = i; } });
    pickUpgrade(bi);
  },
  aimHitsTown: () => aim.kind === 'voxel' || aim.kind === 'car', // the crosshair is on a building or a parked car
  press(code, ms) { dispatchEvent(new KeyboardEvent('keydown', { code })); setTimeout(() => dispatchEvent(new KeyboardEvent('keyup', { code })), ms); },
  primary(down) { if (down) onPrimaryDown(); else onPrimaryUp(); },
  cars, grab: () => tryGrab(), throwHeld: () => throwDummy(),
  // it picks its own fights now and then: something it can handle, not the bosses or the army
  spawnFoe() {
    const pick = [[1, 'a fighting dummy'], [5, 'a swarm'], ['D', 'a pack of hounds'], [7, 'Vanta']][Math.floor(Math.random() * 4)];
    spawnChoice(pick[0]); banner('CLAUDE', `called in ${pick[1]}`, 1.6);
  },
  onStatus(t) { const el = $('apStatus'); if (el) el.textContent = t; },
  // for fighting without taking damage or doing any to the town
  health: () => ({ hp: game.php / game.pmax, shieldOn: shield.on, shieldE: shield.e }),
  toggleShield() { dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit5' })); setTimeout(() => dispatchEvent(new KeyboardEvent('keyup', { code: 'Digit5' })), 60); },
  drop() { if (player.holdingCar) { cars.release(player.holdingCar, new THREE.Vector3(), null); player.holdingCar = null; player.holding = false; } },
  clearShot(from, to) { const d = new THREE.Vector3().subVectors(to, from); const len = d.length(); if (len < 0.5) return true; d.divideScalar(len); return !vox.raycast(from, d, Math.max(0, len - 1)); },
});
const apPrompt = { open: false };
function askTakeover() {
  if (ap.on || apPrompt.open) return;
  apPrompt.open = true;
  keys.clear(); mouse.l = mouse.r = false; player.laser = false;
  if (document.pointerLockElement) document.exitPointerLock();
  $('apHero').textContent = robot.name;
  $('apOwn').hidden = robot.kit.id === 'claude'; // already in it
  $('apPrompt').hidden = false;
  setTimeout(() => $('apAccept').focus(), 0);
}
function acceptTakeover() {
  apPrompt.open = false; $('apPrompt').hidden = true;
  sfx.init(); started = true; overlay.hidden = true; fallbackLook = false; $('lookhint').hidden = true;
  keys.clear();
  ap.start();
  $('apBadge').hidden = false;
  banner('CLAUDE', 'is playing · ` or Esc to take back control', 2.2);
}
function cancelTakeover() {
  apPrompt.open = false; $('apPrompt').hidden = true;
  if (started) requestLock(); // a click is a user gesture, so the mouse can lock again straight away
}
function takeBackControl() {
  ap.stop(); $('apBadge').hidden = true;
  banner('YOU', 'are back in control', 1.4);
  requestLock();
}
// keydown filter: returns true when the key is used up here
function apKey(e) {
  if (apPrompt.open) {
    if (e.code === 'Escape') cancelTakeover();
    else if (e.code === 'Enter' && document.activeElement?.closest?.('#apPrompt') == null) acceptTakeover();
    return true;
  }
  if (ap.on) {
    if (e.code === 'Backquote' || e.code === 'Escape') { takeBackControl(); return true; }
    return !['KeyH', 'Minus', 'Equal', 'KeyO', 'Digit8'].includes(e.code);
  }
  if (e.code === 'Backquote') { askTakeover(); return true; }
  return false;
}
$('apAccept').addEventListener('click', (e) => { e.stopPropagation(); acceptTakeover(); });
$('apOwn').addEventListener('click', (e) => { e.stopPropagation(); setCharacter(CHAR_TYPES.indexOf(Claude)); acceptTakeover(); });
$('apCancel').addEventListener('click', (e) => { e.stopPropagation(); cancelTakeover(); });
$('apTakeBack').addEventListener('click', (e) => { e.stopPropagation(); takeBackControl(); });
$('apBtn').addEventListener('click', (e) => { e.stopPropagation(); askTakeover(); });
window.__ap = { ap, askTakeover, acceptTakeover, takeBackControl };

// ---------------------------------------------------------------- the power wheel (hold Tab)
const wheel = { open: false, mx: 0, my: 0, items: [], sel: -1 };
function openWheel() {
  wheel.open = true; wheel.mx = 0; wheel.my = 0; wheel.sel = -1;
  wheel.items = [...robot.kit.hud, ['4', 'NOVA'], ['5', 'SHIELD'], ['6', 'DRONES'], ['I', 'SLAM']].filter(([k]) => k !== 'X' && k !== '7' && k !== '+');
  const el = $('wheel'); el.querySelectorAll('.wi').forEach((n) => n.remove());
  wheel.items.forEach(([k, name], i) => {
    const a = (i / wheel.items.length) * Math.PI * 2 - Math.PI / 2;
    const d = document.createElement('div'); d.className = 'wi';
    d.style.left = `${50 + Math.cos(a) * 40}%`; d.style.top = `${50 + Math.sin(a) * 40}%`;
    const kk = document.createElement('kbd'); kk.textContent = k; const nn = document.createElement('span'); nn.textContent = name;
    d.append(kk, nn); el.appendChild(d);
  });
  el.hidden = false;
}
function updateWheel() {
  if (!wheel.open) return;
  const L = Math.hypot(wheel.mx, wheel.my);
  if (L > 140) { wheel.mx *= 140 / L; wheel.my *= 140 / L; }
  if (L > 25) { let a = Math.atan2(wheel.my, wheel.mx) + Math.PI / 2; if (a < 0) a += Math.PI * 2; wheel.sel = Math.round(a / (Math.PI * 2) * wheel.items.length) % wheel.items.length; } else wheel.sel = -1;
  $('wheel').querySelectorAll('.wi').forEach((n, i) => n.classList.toggle('on', i === wheel.sel));
}
function closeWheel() {
  wheel.open = false; $('wheel').hidden = true;
  const it = wheel.items[wheel.sel]; if (!it) return;
  const code = /^[0-9]$/.test(it[0]) ? 'Digit' + it[0] : 'Key' + it[0];
  dispatchEvent(new KeyboardEvent('keydown', { code })); setTimeout(() => dispatchEvent(new KeyboardEvent('keyup', { code })), it[1] === 'LIFT' ? 1200 : 60);
}
// the controls sheet: H opens it and pauses the game until it closes
const help = { open: false };
function toggleHelp(v = !help.open) {
  help.open = v; $('help').hidden = !v;
  if (v) { keys.clear(); mouse.l = mouse.r = false; player.charging = false; player.laser = false; }
}
$('help').addEventListener('click', () => toggleHelp(false));
renderer.domElement.addEventListener('mousedown', (e) => {
  if (help.open) { toggleHelp(false); return; }
  if (!locked && !fallbackLook) return;
  retryLock();
  if (e.button === 0) { mouse.l = true; onPrimaryDown(); }
});
addEventListener('mouseup', (e) => {
  if (e.button === 0) { if (mouse.l) onPrimaryUp(); mouse.l = false; }
});
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (help.open) { if (e.code === 'KeyH' || e.code === 'Escape') toggleHelp(false); return; }
  if (e.isTrusted && apKey(e)) return;
  if (e.code === 'Tab') { if (started && !wheel.open) openWheel(); return; }
  if (e.code === 'Escape' && started && fallbackLook) { overlay.hidden = !overlay.hidden; return; }
  keys.add(e.code);
  {
    const kid = kit().id;
    const P = { KeyZ: 'hole', KeyN: 'clap', KeyM: 'meteor', KeyB: 'lift', KeyP: 'gravity', KeyU: 'decoy', Digit4: 'nova', Digit6: 'drones', KeyI: 'gravity slam',
      Digit1: kid === 'titan' ? 'boulder' : kid === 'rend' ? 'visor blast' : kid === 'regent' ? 'hex' : kid === 'claude' ? 'rays' : 'missiles', Digit2: kid === 'titan' ? 'pound' : kid === 'rend' ? 'frenzy' : kid === 'regent' ? 'ward' : kid === 'claude' ? 'corona' : 'quake', Digit3: kid === 'titan' ? 'rage' : kid === 'rend' ? 'heal surge' : kid === 'regent' ? 'dominion' : kid === 'claude' ? 'restore' : 'dash' }[e.code];
    if (P && !spawnMenu.open && !picker.open) { lastPower = { name: P, t: time }; if (enemies.length) mind.power(P); }
  }
  if (spawnMenu.open) { const k = { Digit0: 0, Digit1: 1, Digit2: 2, Digit3: 3, Digit4: 4, Digit5: 5, Digit6: 6, Digit7: 7, Digit8: 8, Digit9: 9, KeyA: 'A', KeyS: 'S', KeyN: 'N', KeyC: 'C', KeyB: 'B', KeyD: 'D', KeyG: 'G', KeyM: 'M', KeyO: 'O', KeyF: 'F', KeyH: 'H', KeyK: 'K' }[e.code]; if (k != null) { spawnChoice(k); return; } if (e.code === 'KeyR' || e.code === 'Escape') { toggleSpawnMenu(false); return; } }
  if (picker.open) { const k = { Digit1: 0, Digit2: 1, Digit3: 2 }[e.code]; if (k != null) pickUpgrade(k); return; }
  if (e.code === 'Digit4') { if (ult.k >= 1) { ult.k = 0; nuke(chestPos(new THREE.Vector3())); } else banner('NOVA', `charging · ${Math.round(ult.k * 100)}%`, 0.8); return; }
  if (e.code === 'Digit5') { if (shield.on) shield.on = false; else if (shield.e > 0.1) { shield.on = true; for (const d of dummies) if (d.active) d.observe('shield'); if (enemies.length) mind.observe('shield'); sfx.freeze(true); setTimeout(() => sfx.freeze(false), 60); } return; }
  if (e.code === 'Digit6') { spawnDrones(); return; }
  if (e.code === 'Digit9') { cataclysm(); return; }
  if (e.code === 'KeyI') { gravitySlam(); return; }
  const gated = ['KeyZ', 'KeyN', 'KeyM', 'KeyP', 'KeyU', 'KeyB', 'KeyX'];
  if (kit().allowed && gated.includes(e.code) && !kit().allowed.has(e.code)) { banner(robot.name.toUpperCase(), 'that power is not in this hero\'s kit · V to switch', 1.2); return; }
  if (kit().id === 'rend' && /^Digit[123]$/.test(e.code)) { ({ Digit1: () => heroP.visorBlast(), Digit2: () => heroP.frenzyRush(), Digit3: () => heroP.healSurge() })[e.code](); return; }
  if ((kit().id === 'zenith' || rift.inside) && e.code === 'KeyL') { if (!pocket.inside) rift.toggle(player.pos, player.camYaw); return; }
  if (kit().id === 'regent' && e.code === 'KeyL') { pocket.openAhead(player.pos, player.camYaw); return; }
  if (kit().id === 'regent' && /^Digit[123]$/.test(e.code)) { ({ Digit1: () => heroP.hexBolts(), Digit2: () => heroP.toggleWard(), Digit3: () => heroP.dominion() })[e.code](); return; }
  if (kit().id === 'zenith' && ['KeyZ', 'KeyM', 'KeyU'].includes(e.code)) { ({ KeyZ: () => arts.mend(), KeyM: () => arts.sigilShield(), KeyU: () => arts.bind() })[e.code](); return; }
  if (kit().id === 'zenith' && /^Digit[123]$/.test(e.code)) { ({ Digit1: () => heroP.cosmicBlast(), Digit2: () => heroP.cometRun(), Digit3: () => heroP.cosmicWave() })[e.code](); return; }
  if (kit().id === 'magnitude' && /^Digit[123]$/.test(e.code)) { ({ Digit1: () => size.toggleGiant(), Digit2: () => size.toggleTiny(), Digit3: () => size.sizeSurge() })[e.code](); return; }
  if (kit().id === 'claude' && /^Digit[123]$/.test(e.code)) { ({ Digit1: () => claudeArts.rays(), Digit2: () => claudeArts.corona(), Digit3: () => claudeArts.restore() })[e.code](); return; }
  if (kit().id === 'titan' && /^Digit[123]$/.test(e.code)) { ({ Digit1: () => heroP.boulder(), Digit2: () => heroP.groundPound(), Digit3: () => heroP.toggleRage() })[e.code](); return; }
  switch (e.code) {
    case 'KeyF': toggleFlight(); break;
    case 'KeyE': if (player.holding) throwDummy(); else tryGrab(); break;
    case 'KeyR': toggleSpawnMenu(); break;
    case 'KeyT': rebuildTown(); break;
    case 'Minus': setQuality((quality + 1) % QUALITY.length, true); break;
    case 'KeyV': setCharacter(charIdx + 1); break;
    case 'KeyO': setOutline(!outlineOn); break;
    case 'KeyG': setFights(!dummy.fights); break;
    case 'KeyX': if (tf.on) freezeOff(); else freezeOn(); break;
    case 'KeyZ': powers.castHole(); break;
    case 'KeyN': powers.clap(); break;
    case 'KeyM': powers.callMeteor(); break;
    case 'KeyP': powers.gravityFlip(); break;
    case 'KeyU': powers.spawnDecoy(); break;
    case 'Digit1': powers.barrage(); break;
    case 'Digit2': powers.quake(); break;
    case 'Digit8': sfx.musicOn = !sfx.musicOn; break;
    case 'Digit0': setWeather((atmo.weather + 1) % WEATHERS.length, true); break;
    case 'KeyB': if (!player.holding) powers.grab(); break;
    case 'KeyH': toggleHelp(true); break;
    case 'KeyY': setLock(!settings.lock); break;
    case 'Equal': toggleWanted(); break;
    case 'KeyJ': mouse.l = true; onPrimaryDown(); break;
    case 'KeyQ': case 'KeyK': mouse.r = true; break;
    case 'KeyC': if (kit().acro) acro.dodge((keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0), (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0), fwdH(new THREE.Vector3()), rightH(new THREE.Vector3()), player.camYaw); break;
    case 'Space': if (kit().acro) acro.space(new THREE.Vector3().addScaledVector(fwdH(new THREE.Vector3()), (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0)).addScaledVector(rightH(new THREE.Vector3()), (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0)));
      else if (!player.flying && !player.grounded) startFlight(); else if (!player.flying && player.grounded) { player.vel.y = kit().jump; player.grounded = false; } break;
  }
});
addEventListener('keyup', (e) => {
  if (e.code === 'Tab' && wheel.open) { closeWheel(); return; }
  keys.delete(e.code);
  if (e.code === 'KeyJ') { if (mouse.l) onPrimaryUp(); mouse.l = false; }
  if (e.code === 'KeyQ' || e.code === 'KeyK') mouse.r = false;
  if (e.code === 'KeyB') powers.release();
});
addEventListener('blur', () => { keys.clear(); mouse.l = mouse.r = false; });

function startFlight() {
  if (!kit().canFly) return;
  if (player.grounded) { player.vel.y = Math.max(player.vel.y, 9); fx.ring(player.pos.clone(), 3); } // push off the ground
  player.flying = true; player.grounded = false; sfx.whoosh();
}
function toggleFlight() { if (player.flying) player.flying = false; else startFlight(); }

function respawnDummy() {
  const f = fwdH(tmp);
  const p = player.pos.clone().addScaledVector(f, 5); p.y = 0;
  player.holding = false; player.throwWind = 0; if (player.holdingCar) { cars.release(player.holdingCar, new THREE.Vector3(), null); player.holdingCar = null; }
  dummy.spawn(p, player.camYaw + Math.PI);
  game.nextWaveT = -1;
}
// arriving somewhere: Larkfield and the station say hello; the Reach regrows its towers while you're away
const placeSeen = { lark: false, station: false, wasIn: false, leftAt: -1e9 };
function updatePlaces() {
  const P = player.pos;
  const inL = Math.hypot(P.x - TOWN2.x, P.z - TOWN2.z) < TOWN2.r + 30 && P.y < 600;
  if (inL && !placeSeen.lark) banner('LARKFIELD', 'the town out west · it breaks, and it rebuilds itself', 2.2);
  placeSeen.lark = inL;
  const nearS = P.distanceTo(STATION) < 700;
  if (nearS && !placeSeen.station) banner('KESTREL STATION', '26 km up · break it apart', 2.2);
  placeSeen.station = nearS;
  // far away, Larkfield and the station aren't drawn at all
  const dL = Math.hypot(P.x - TOWN2.x, P.z - TOWN2.z), showL = dL < 3200 + P.y * 2;
  for (const n of ['town2', 'town2roof']) { const st = blocks.styles.get(n); if (st?.mesh) st.mesh.visible = showL; }
  { const st = blocks.styles.get('station'); if (st?.mesh) st.mesh.visible = P.y > 4000 || P.distanceTo(STATION) < 14000; }
  if (rift.inside && !placeSeen.wasIn && time - placeSeen.leftAt > 120) blocks.reset('reach');
  if (!rift.inside && placeSeen.wasIn) placeSeen.leftAt = time;
  placeSeen.wasIn = rift.inside;
}
function rebuildTown() {
  rebuild?.reset(); blocks?.reset('town2'); for (const c of chars) c?.wear.clean();
  debris.clear(); collapses.clear(); puddles.clear(); life.reset(); cata.on = false; cata.queue.length = 0; buildVoxelTown(vox, (v) => { buildWaterfront(v); }); waterfront.reset(); farShadow.invalidate(); crowd.reset(); for (const L of landmarks) { L.rem = 0; L.gone = false; } hot.k = 0; fx.clearScorch(); relays.build(); mind.setRelays(relays.alive, relays.total, true); under.clear(); train.newTrain(); RW.snaps.length = 0; RW.log.length = 0;
  player.holding = false; player.throwWind = 0; if (player.holdingCar) { cars.release(player.holdingCar, new THREE.Vector3(), null); player.holdingCar = null; }
}

function tryGrab() {
  const c = chestPos(tmp); dummy.chest(tmp2);
  if (tmp2.distanceTo(c) < 3.6) { player.holding = true; dummy.grab(robot.handWorld(-1, tmp3)); return; }
  for (const b of liveBosses()) {
    if (!(b instanceof FlyerFoe) || !b.canTumble) continue;
    if (b._distTo(c) < b.radius + 3) { if (b.grab()) { player.holding = true; player.holdingFoe = b; sfx.clang(); banner('GOT IT', 'E or click to throw it · it will break free soon', 1.2); return; } }
  }
  { const T = life.grabNear(c); if (T) { player.holding = true; player.holdingTank = T; sfx.clang(); banner('TANK', 'E or click to throw it', 1.2); return; } }
  const G = site.nearestGirder(player.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), 3.5);
  if (G) { player.holding = true; player.holdingGirder = G; site.grab(G); banner('GIRDER', 'click to swing · E to throw', 1.2); return; }
  const car = cars.nearest(player.pos, 4.8);
  if (car) { player.holding = true; player.holdingCar = car; cars.hold(car, 'player'); sfx.boom(0.3); }
}
// Throwing is a short wind-up (lean and twist back), then the release with a whipping follow-through.
const THROW_WIND = 0.3;
function throwDummy() {
  if (!player.holding || player.throwWind > 0) return;
  player.throwWind = 0.001;
}
function releaseThrow() {
  player.holding = false; player.throwWind = 0; player.throwT = 1;
  const d = aimDirFrom(robot.handWorld(-1, tmp3), tmp);
  if (player.holdingTank) { life.throwHeld(player.holdingTank, tmp2.copy(d).multiplyScalar(70).add(player.vel)); player.holdingTank = null; }
  else if (player.holdingFoe) { player.holdingFoe.thrown(tmp2.copy(d).multiplyScalar(95).add(player.vel)); player.holdingFoe = null; }
  else if (player.holdingGirder) { site.throw(tmp2.copy(d).multiplyScalar(70).add(player.vel)); player.holdingGirder = null; }
  else if (player.holdingCar) { cars.release(player.holdingCar, tmp2.copy(d).multiplyScalar(75).add(player.vel), 'player'); player.holdingCar = null; }
  else dummy.release(tmp2.copy(d).multiplyScalar(105).add(player.vel));
  shake = Math.min(1, shake + 0.2);
  sfx.whoosh();
}

function onPrimaryDown() {
  if (player.holdingGirder) { if (!(player.swingT > 0)) { player.swingT = 0.4; player.swingHits = 0; player.throwT = 1; sfx.whoosh(); } mouse.l = false; return; }
  if (player.holding) { throwDummy(); mouse.l = false; return; }
  if (player.punchT > 0.1) return;
  player.charging = true; player.charge = 0;
}
function onPrimaryUp() {
  if (!player.charging) return;
  if (player.charge > 0.5) { swarm.shake(null); hounds.shake(); }
  player.charging = false;
  const power = (0.3 + Math.min(1, player.charge / 1.1) * 1.0) * kit().punch * heroP.punchMul;
  player.punchPow = power; player.punchT = 0.4; player.punchHit = false;
  aimDirFrom(chestPos(tmp), player.punchDir);
  if (dummy.chest(tmp2).distanceTo(player.pos) < 9) dummy.tryDodge(player.punchDir);
  player.vel.addScaledVector(player.punchDir, 22 + 30 * power);
  if (!player.flying && player.punchDir.y > 0.3) player.grounded = false;
  player.charge = 0;
  player.homeT = lockOn.active && lockGap() < 90 ? 1.2 : 0; homeAt.ref = null;
  sfx.whoosh();
}
// from your chest to the edge of the enemy you're locked onto
function lockGap() {
  const L = lockOn.target, c = chestPos(tmp3);
  if (!lockOn.point(tmp2)) return Infinity; // it fell this very moment
  return L.kind === 'boss' ? L.ref._distTo(c) - L.r : tmp2.distanceTo(c) - L.r;
}
// a locked-on punch steers itself: it keeps turning toward the enemy and carries you there before it lands
const homeAt = { ref: null, p: new THREE.Vector3(), v: new THREE.Vector3() };
function homePunch(dt) {
  if (!(player.homeT > 0) || player.punchHit || player.punchT <= 0) return 0;
  player.homeT -= dt;
  if (!lockOn.point(tmp)) { player.homeT = 0; return 0; }
  const gap = lockGap();
  // keep up with one that's running: add its own speed to yours
  if (homeAt.ref !== lockOn.target.ref) homeAt.v.set(0, 0, 0); else if (dt > 0) homeAt.v.subVectors(tmp, homeAt.p).divideScalar(dt).clampLength(0, 80);
  homeAt.ref = lockOn.target.ref; homeAt.p.copy(tmp);
  player.punchDir.copy(tmp).sub(chestPos(tmp2)).normalize();
  player.punchT = Math.max(player.punchT, 0.2);
  player.vel.copy(player.punchDir).multiplyScalar(Math.max(gap > 1 ? 24 : 8, Math.min(120, (gap - 0.8) / 0.1))).add(homeAt.v);
  if (player.punchDir.y > 0.15) player.grounded = false;
  return gap;
}

function punchImpact(point, dir, power) {
  dummyA.ctx.src = 'punch';
  for (const d of dummies) if (d.active && d.adapt && d.chest(new THREE.Vector3()).distanceTo(point) < 3 + 2.6 * power) d.observe('punch');
  if (dummies.some((d) => d.active && d.chest(new THREE.Vector3()).distanceTo(point) < 4 + 2.6 * power) || liveBosses().some((b) => b._distTo(point) < b.radius + 3)) mind.observe('punch');
  try { punchImpact0(point, dir, power); } finally { dummyA.ctx.src = null; }
}
function punchImpact0(point, dir, power) {
  if (point.y < 0.6 && dir.y < 0.05 && under.breach(point.x, point.z, 2.2 + power * 1.6)) { fx.wave(point, 4, 0.3); sfx.crumble(200); banner('BREACH', 'drop in to the tunnels', 1); }
  const R = 1.3 + 2.6 * power;
  const c = point.clone().addScaledVector(dir, R * 0.35);
  smash(c, R, { vel: tmp2.copy(dir).multiplyScalar(18 + 45 * power), inherit: 1, outward: 6 + 10 * power, up: 3, max: 1200 });
  dummy.hit(point, R * 1.5, tmp2.copy(dir).multiplyScalar(40 + 75 * power).addScaledVector(UP, 5 + 6 * power));
  blastAll(point, R * 3, 10 + 25 * power, dir);
  fx.wave(point, R * 2.4, 0.3 + power * 0.15);
  if (point.y < 2.5) fx.ring(point, R * 4);
  fx.punchLight.position.copy(point); fx.punchLight.intensity = 80 * power;
  for (let i = 0; i < 30 + power * 50; i++) fx.sparks.emit(point, rndVec(tmp3, 30).addScaledVector(dir, -6), new THREE.Color(5, 3.6, 2), 0.25 + Math.random() * 0.4, 0.6, 0.02);
  dustColor.set(0xcfc7ba);
  for (let i = 0; i < 12 + power * 20; i++) fx.dust.emit(point, rndVec(tmp3, 14), dustColor, 1.5 + Math.random() * 2, 1.5 + Math.random() * 2, 2, 0.4);
  shake = Math.min(1, shake + 0.3 + 0.45 * power);
  hitstop = 0.04 + 0.07 * power;
  sfx.boom(power); sfx.punch(power);
  player.vel.multiplyScalar(0.12);
  player.punchHit = true;
  robot.wear.grime(0.008 * power, 0.55); if (robot.wear.k < 0.25) robot.wear.hit(0.004 * power); // punching through walls scuffs the armour, but only fights wreck it
}

function updatePunch(dt) {
  if (player.charging) player.charge += dt * kit().charge * up.charge;
  if (player.punchT <= 0) return;
  const toGo = homePunch(dt);
  player.punchT -= dt;
  if (player.punchHit || player.punchT < 0.04) return;
  if (toGo > 4 && !kit().acro) return; // still on the way: go through whatever is between you
  const c = chestPos(tmp3);
  const dir = player.punchDir;
  // contact tests along the punch line
  const bk = kit().id === 'magnitude' ? robot.root.scale.x : 1; // Magnitude's reach grows with them
  const reach = 2.6 * Math.max(1, bk);
  const vh = vox.raycast(c, dir, reach);
  if (vh) { punchImpact(c.clone().addScaledVector(dir, vh.t), dir, player.punchPow); return; }
  { const bh = blocks.raycast(c, dir, reach); if (bh) { punchImpact(c.clone().addScaledVector(dir, bh.t), dir, player.punchPow); return; } }
  { const th = train.raycast(c, dir, reach); if (th) { punchImpact(c.clone().addScaledVector(dir, th.t), dir, player.punchPow); return; } }
  { const sb = swarm.at(c.clone().addScaledVector(dir, 1.4), 1.2); if (sb) { swarm.damage(sb, 999); punchImpact(sb.p.clone().add(UP), dir, player.punchPow); return; } }
  { const hd = hounds.at(c.clone().addScaledVector(dir, 1.4), 1.2); if (hd) { hounds.damage(hd, 60 + 90 * player.punchPow); punchImpact(hd.p.clone().add(UP), dir, player.punchPow); return; } }
  dummy.chest(tmp);
  const fist = c.clone().addScaledVector(dir, 1.4 * Math.max(1, bk));
  if (tmp.distanceTo(fist) < 1.6 * Math.max(1, bk) && dummy.mode !== 'held') { punchImpact(tmp.clone(), dir, player.punchPow); return; }
  if (boss.active && !boss.dead && boss._distTo(fist) < boss.radius + 0.6 * Math.max(1, bk)) { punchImpact(fist.clone(), dir, player.punchPow); boss.damage(40 * player.punchPow, fist); return; }
  if (life.hitAt(fist, 0.9, 45 * player.punchPow, dir)) { punchImpact(fist.clone(), dir, player.punchPow); return; }
  { const car = cars.carAt(fist, 0.6); if (car && car !== player.holdingCar) { punchImpact(fist.clone(), dir, player.punchPow); cars.hit(car, fist, dir.clone().multiplyScalar(30 + 60 * player.punchPow).add(new THREE.Vector3(0, 6, 0))); return; } }
  if (fist.y < 0.35) { punchImpact(new THREE.Vector3(fist.x, 0.1, fist.z), dir, player.punchPow); return; }
  // also bump any debris in the path
}

function updateLaser(dt) {
  const on = mouse.r && !player.holding;
  player.laser = on;
  if (!on) { fx.setBeam(0, null, null, false); fx.setBeam(1, null, null, false); fx.flare.visible = false; fx.laserLight.intensity = 0; return; }
  const ends = [];
  let hitKind = aim.kind, hitN = aim.normal.clone();
  if (robot.eyes.length < 2) fx.setBeam(1, null, null, false);
  for (let i = 0; i < robot.eyes.length; i++) {
    const e = robot.eyeWorld(i, new THREE.Vector3());
    const d = tmp.subVectors(aim.point, e);
    const len = d.length(); d.divideScalar(len);
    let end = aim.point.clone();
    const vh = vox.raycast(e, d, Math.max(0, len - 0.05));
    if (vh) { end = e.clone().addScaledVector(d, vh.t); if (i === 0) { hitKind = 'voxel'; hitN.set(vh.nx, vh.ny, vh.nz); } }
    fx.setBeam(i, e, end, true, time);
    ends.push(end);
  }
  const p = ends[0].clone().lerp(ends[ends.length - 1], 0.5);
  const beamDir = aimDirFrom(robot.eyeWorld(0, tmp3), new THREE.Vector3());
  // impact effects
  fx.flare.visible = hitKind !== 'sky';
  fx.flare.position.copy(p).addScaledVector(beamDir, -0.15);
  fx.flare.scale.setScalar(1.2 + Math.random() * 0.8);
  fx.laserLight.position.copy(p).addScaledVector(beamDir, -0.6);
  fx.laserLight.intensity = hitKind === 'sky' ? 0 : 10 + Math.random() * 6;
  if (hitKind !== 'sky') {
    for (let i = 0; i < 6; i++) {
      const v = rndVec(tmp, 1).add(hitN).normalize().multiplyScalar(6 + Math.random() * 14);
      fx.sparks.emit(p, v, robot.laserCore.clone().multiplyScalar(0.6), 0.2 + Math.random() * 0.45, 1, 0.025);
    }
    if (Math.random() < 0.5) { dustColor.setRGB(0.25, 0.23, 0.22); fx.dust.emit(p, tmp.copy(hitN).multiplyScalar(1.5).add(UP), dustColor, 0.6, 1.5 + Math.random(), 1.8, 0.35); }
  }
  player.laserTick -= dt;
  if (player.laserTick <= 0) {
    player.laserTick = 0.03;
    if (hitKind === 'voxel') {
      if (Math.random() < 0.1) fire.ignite(tmp3.copy(p).addScaledVector(hitN, 0.4), { life: 4 + Math.random() * 3, size: 0.8 });
      smash(tmp.copy(p).addScaledVector(beamDir, 0.25), 0.6, { vel: tmp2.copy(hitN).multiplyScalar(7), inherit: 1, outward: 2.5, up: 2.5, noDust: Math.random() < 0.6 });
    } else if (hitKind === 'ground') {
      fx.addScorch(tmp.copy(p).add(rndVec(tmp2, 0.25)), 0.9 + Math.random() * 0.6);
      if (Math.random() < 0.05) fire.ignite(tmp3.copy(p).setY(0.25), { life: 3 + Math.random() * 2, size: 0.7 });
    } else if (hitKind === 'car' && aim.car) {
      cars.hit(aim.car, p, tmp2.copy(beamDir).multiplyScalar(1.2));
      fire.heatCar(aim.car, 0.035);
    } else if (hitKind === 'hound' && aim.hound) {
      hounds.damage(aim.hound, 5);
    } else if (hitKind === 'swarm' && aim.swarmBot) {
      swarm.damage(aim.swarmBot, 6);
    } else if (hitKind === 'boss') {
      boss.damage(1.2, p);
    } else if (hitKind === 'mil' && aim.mil) {
      life.damage(aim.mil.o, aim.mil.kind, 2.2, beamDir);
    } else if (hitKind === 'dummy') {
      dummyA.ctx.src = 'laser';
      dummy.hit(p, 0.7, tmp2.copy(beamDir).multiplyScalar(2.2).addScaledVector(UP, 0.6), 0.2);
      dummy.burn += 0.03; dummy.anger += 0.04; dummyA.ctx.src = null;
    }
    blastAll(p, 1.2, 3);
  }
  // concussive pulse: every quarter second the beam detonates where it lands
  player.laserPulse = (player.laserPulse ?? 0) - dt;
  if (player.laserPulse <= 0 && hitKind !== 'sky') {
    player.laserPulse = 0.26;
    laserBlast(p.clone(), hitN.clone(), beamDir.clone());
  }
}

function laserBlast(p, n, dir) {
  dummyA.ctx.src = 'laser';
  try { laserBlast0(p, n, dir); } finally { dummyA.ctx.src = null; }
}
function laserBlast0(p, n, dir) {
  const R = 1.5;
  smash(p.clone().addScaledVector(dir, 0.4), R, { vel: n.clone().multiplyScalar(10).addScaledVector(dir, 6), inherit: 1, outward: 9, up: 4, max: 400 });
  dummy.hit(p, 3.2, tmp2.subVectors(dummy.chest(tmp3), p).setY(0).normalize().multiplyScalar(14).addScaledVector(dir, 10).addScaledVector(UP, 7), 0.4);
  blastAll(p, 5, 16, dir, 0.5);
  fx.wave(p, 3.4, 0.28, new THREE.Color(2.4, 1.0, 0.4));
  if (p.y < 1) { fx.ring(p, 6, 0.45); fx.addScorch(p, 2.2); }
  fx.punchLight.position.copy(p).addScaledVector(n, 0.5); fx.punchLight.intensity = Math.max(fx.punchLight.intensity, 45);
  for (let i = 0; i < 26; i++) fx.sparks.emit(p, rndVec(tmp3, 26).addScaledVector(n, 8), new THREE.Color(6, 2.6, 0.7), 0.2 + Math.random() * 0.35, 0.8, 0.02);
  dustColor.setRGB(0.42, 0.38, 0.35);
  for (let i = 0; i < 8; i++) fx.dust.emit(p, rndVec(tmp3, 7).addScaledVector(n, 3), dustColor, 1 + Math.random(), 1.2 + Math.random(), 2.2, 0.35);
  const dCam = p.distanceTo(camera.position);
  shake = Math.min(1, shake + Math.max(0.05, 0.3 - dCam / 120));
  sfx.boom(0.45);
}

// ---------------------------------------------------------------- movement + collision
const BODY = [0.4, 1.15, 1.9];
function updatePlayer(dt) {
  player.stun = Math.max(0, (player.stun || 0) - dt);
  const f3 = fwd3(new THREE.Vector3()), fh = fwdH(new THREE.Vector3()), rt = rightH(new THREE.Vector3());
  const ix = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  const iz = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
  const iy = (keys.has('Space') ? 1 : 0) - (keys.has('KeyC') ? 1 : 0);
  const boost = keys.has('ShiftLeft') || keys.has('ShiftRight');
  // arrow keys turn the camera (handy without a mouse)
  if (keys.has('ArrowLeft') || keys.has('ArrowRight') || keys.has('ArrowUp') || keys.has('ArrowDown')) lockOn.look(dt * 500);
  player.camYaw += ((keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0)) * dt * 2.2;
  player.camPitch = Math.max(-1.45, Math.min(1.45, player.camPitch + ((keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0)) * dt * 1.6));
  const v = player.vel;
  const charging = player.charging ? 0.5 : 1, wind = player.wind || (player.wind = new THREE.Vector3());
  if (!player.flying) wind.copy(v);
  if (player.flying) {
    const wish = new THREE.Vector3().addScaledVector(f3, iz).addScaledVector(rt, ix).addScaledVector(UP, iy);
    // afterburner: holding boost keeps accelerating toward the hero's top speed (Mach 3–5)
    player.burn = boost && iz > 0 ? (player.burn || 0) + dt : Math.max(0, (player.burn || 0) - dt * 3);
    const top = (kit().mach || 4) * MACH;
    const boostSp = kit().boost + (top - kit().boost) * Math.pow(Math.min(1, player.burn / 9), 1.6);
    // the air thins as you climb: much faster flight up high
    const thin = 1 + 11 * smooth(800, 20000, player.pos.y);
    const speed = (boost ? boostSp : kit().fly * up.speed * (adrenalineOn() ? 1.2 : 1)) * charging * thin;
    if (wish.lengthSq() > 0) wish.normalize().multiplyScalar(speed);
    const rate = boost ? (player.burn > 1.5 ? 1.3 : 2.1) : v.length() > 200 ? 0.9 : wish.lengthSq() > 0 ? 3.6 : v.length() > 45 ? 2.6 : 3.2; // letting go glides to a stop
    if (player.stun > 0) { v.multiplyScalar(Math.exp(-0.7 * dt)); wind.copy(v); } // knocked back: no control until it wears off
    else steer(v, wish, wind, rate, dt);
  } else {
    const wish = new THREE.Vector3().addScaledVector(fh, iz).addScaledVector(rt, ix);
    if (wish.lengthSq() > 0) wish.normalize().multiplyScalar((boost ? kit().sprint : kit().walk) * up.speed * (adrenalineOn() ? 1.2 : 1) * charging);
    const k = player.stun > 0 ? (player.grounded ? 1 - Math.exp(-2 * dt) : 0) : 1 - Math.exp(-(player.grounded && player.punchT <= 0 ? (wish.lengthSq() > 0 ? 9 : 11) : 2.5) * dt);
    v.x += (wish.x - v.x) * k; v.z += (wish.z - v.z) * k;
    v.y -= 32 * dt;
    if (kit().acro) acro.move(dt, wish, boost);
  }
  const speed = v.length();
  const steps = Math.min(140, Math.max(1, Math.ceil(speed * dt / 0.3)));
  let smashBudget = speed > 200 ? 5 : 1e9;
  const h = dt / steps;
  const wasGrounded = player.grounded;
  player.grounded = false;
  const preVy = v.y;
  for (let s = 0; s < steps; s++) {
    player.pos.addScaledVector(v, h);
    const sp = v.length();
    // super-speed: plough straight through buildings
    const nimble = kit().acro && !(player.stun > 0); // an acrobat goes up walls, not through them
    const sprinting = !player.flying && boost && !nimble && Math.hypot(v.x, v.z) > 9;
    if ((sp > 32 && !nimble) || sprinting) {
      const dir = tmp.copy(v).divideScalar(sp);
      const head = tmp2.copy(player.pos).add(new THREE.Vector3(0, 1.15, 0)).addScaledVector(dir, sprinting ? 0.9 : 1.1);
      if (smashBudget > 0 && (vox.solidAt(head.x, head.y, head.z) || vox.solidAt(head.x, head.y + 0.7, head.z) || vox.solidAt(head.x, head.y - 0.7, head.z))) {
        smashBudget--;
        const hyper = sp > 200;
        const n = smash(head, hyper ? 2.6 : sprinting && sp <= 32 ? 1.7 : 1.9, { vel: hyper ? tmp.clone().multiplyScalar(60) : v, inherit: 0.75, outward: hyper ? 14 : 7, up: 2, max: hyper ? 900 : undefined });
        if (n) { robot.wear.grime(0.006, 0.55); v.multiplyScalar(sprinting ? 0.995 : 0.985); shake = Math.min(1, shake + 0.12); }
      }
    }
    // Magnitude: a giant wades straight through (size.js does the damage); tiny fits through gaps
    const bsc = kit().id === 'magnitude' ? robot.root.scale.x : 1;
    if (bsc <= 2.5) for (const bh0 of BODY) {
      const bh = bh0 * Math.min(1, bsc);
      const p = tmp3.set(player.pos.x, player.pos.y + bh, player.pos.z);
      const before = tmp.copy(p);
      const upN = vox.collideSphere(p, 0.42 * Math.min(1, Math.max(0.25, bsc)));
      if (upN !== null) {
        const delta = tmp2.subVectors(p, before);
        player.pos.add(delta);
        const dl = delta.length();
        if (dl > 1e-6) { delta.divideScalar(dl); const vn = v.dot(delta); if (vn < 0) v.addScaledVector(delta, -vn); }
        if (upN > 0.6 && bh0 === BODY[0]) player.grounded = true;
      }
    }
    { // the train: plough through it at speed, otherwise get pushed off it
      const hp = tmp3.set(player.pos.x, player.pos.y + 1.1, player.pos.z), car = train.solidAt(hp);
      if (car) {
        if (sp > 14) { smash(hp.clone().addScaledVector(v, 0.02), 2, { vel: v, inherit: 0.7, outward: 7, up: 2 }); v.multiplyScalar(0.96); shake = Math.min(1, shake + 0.1); }
        else { const lp = train._toLocal(car, hp, new THREE.Vector3()); if (lp.y > 3) lp.y = 4.1; else lp.x = Math.sign(lp.x || 1) * 1.9; car.g.localToWorld(lp); player.pos.set(lp.x, lp.y - 1.1, lp.z); if (lp.y > 3) { if (v.y < 0) v.y = 0; player.grounded = true; } }
      }
    }
    // block buildings (the Reach, Larkfield, the station): plough through at speed, otherwise stand on them or slide off
    if (bsc <= 2.5 && blocks.built) for (const hy of [0.05, 1.2 * Math.min(1, bsc)]) {
      const q = tmp3.set(player.pos.x, player.pos.y + hy, player.pos.z), bb = blocks.at(q);
      if (!bb) continue;
      if (sp > 45) { smash(q.clone(), 2.6, { vel: v.clone(), inherit: 0.7, outward: 8, up: 2 }); v.multiplyScalar(0.9); shake = Math.min(1, shake + 0.1); break; }
      const [x0, y0, z0, x1, y1, z1] = bb.box, P = player.pos;
      const ex = Math.min(P.x - x0, x1 - P.x), ez = Math.min(P.z - z0, z1 - P.z), ey = y1 - P.y, eb = q.y - y0;
      if (ey <= 1.6 && ey <= Math.min(ex, ez) + 0.5) { P.y = y1; if (v.y < 0) v.y = 0; player.grounded = true; }
      else if (eb < Math.min(ex, ez) && v.y > 0) { P.y = y0 - hy - 0.02; v.y = 0; }
      else if (ex < ez) { P.x = P.x - x0 < x1 - P.x ? x0 - 0.05 : x1 + 0.05; v.x = 0; }
      else { P.z = P.z - z0 < z1 - P.z ? z0 - 0.05 : z1 + 0.05; v.z = 0; }
    }
    if (Math.abs(player.pos.x) > 300 || Math.abs(player.pos.z) > 300) {
      const tw = world.towers.at(tmp3.set(player.pos.x, player.pos.y + 1, player.pos.z));
      if (tw) {
        if (sp > 120) { towerImpact(tw, v); v.multiplyScalar(0.8); }
        else { // push out through the nearest face
          const ex = tw.w / 2 - Math.abs(player.pos.x - tw.x), ez = tw.d / 2 - Math.abs(player.pos.z - tw.z), ey = tw.y + tw.h - player.pos.y;
          if (ey < Math.min(ex, ez) && ey < 3) { player.pos.y = tw.y + tw.h; if (v.y < 0) v.y = 0; player.grounded = true; }
          else if (ex < ez) { player.pos.x = tw.x + Math.sign(player.pos.x - tw.x) * (tw.w / 2 + 0.05); v.x = 0; }
          else { player.pos.z = tw.z + Math.sign(player.pos.z - tw.z) * (tw.d / 2 + 0.05); v.z = 0; }
        }
      }
    }
    let gh = groundH(player.pos.x, player.pos.z), inTunnel = false;
    if (pocket.inside) gh = pocket.floorAt(player.pos.x, player.pos.z, player.pos.y) ?? -1e9;
    else if (isUnder() || (under.corridorAt(player.pos.x, player.pos.z) && under.openAt(player.pos.x, player.pos.z))) { gh = under.constrain(player.pos); inTunnel = true; if (player.pos.y < gh) {} }
    if (player.pos.y < gh) {
      if (v.y < -20 && gh < -2.5 && !inTunnel) { for (let i = 0; i < 20; i++) fx.dust.emit(player.pos, rndVec(new THREE.Vector3(), 6).setY(8 + Math.random() * 10), new THREE.Color(0.8, 0.88, 0.95), 1.5, 1.4, 1.8, 0.5); } // splash
      player.pos.y = gh;
      if (v.y < 0) v.y = 0;
      player.grounded = true;
    }
  }
  const rolled = kit().acro && player.grounded && !wasGrounded && acro.landed(-preVy);
  if (!player.flying && player.grounded && !wasGrounded && preVy < (kit().acro ? -48 : -24) && !rolled) superLanding(-preVy);
  if (player.grounded && !wasGrounded && preVy < -4 && !rolled) robot.land(-preVy);
  if (player.flying && player.grounded && iy < 0 && player.pos.y < 0.05) player.flying = false;
  if (player.flying) player.grounded = false;
  // dash through the dummy
  if (speed > 14 && dummy.mode !== 'held') {
    dummy.chest(tmp); chestPos(tmp2);
    if (tmp.distanceTo(tmp2) < 1.5 && (player.ramT = (player.ramT || 0) - dt) <= 0) {
      player.ramT = 0.5;
      dummy.observe?.('ram'); mind.observe('ram');
      if (dummy.has?.('brace')) {
        // it catches you mid-charge and hurls you back the way you came
        knockPlayer(v.clone().negate().add(new THREE.Vector3(0, 0.3, 0)), 45, 'tackle'); hurtPlayer(18);
        dummy.say(['Caught you.', 'Predictable.', 'Not this time.'], true); sfx.clang();
      } else { dummyA.ctx.src = 'ram'; dummy.hit(tmp, 1.8, tmp3.copy(v).multiplyScalar(1.15).addScaledVector(UP, 4)); dummyA.ctx.src = null; }
    }
  }
  player.pos.y = Math.min(player.pos.y, MAX_ALT);
  // the edge of the world: slide along it
  if (inRift(player.pos.x, player.pos.z)) {
    // the Reach is an island of reality: its edge turns you back, and the sky has a lid
    const dx = player.pos.x - RIFT.x, dz = player.pos.z - RIFT.z, dd = Math.hypot(dx, dz);
    if (dd > RIFT.r) { player.pos.x = RIFT.x + dx / dd * RIFT.r; player.pos.z = RIFT.z + dz / dd * RIFT.r; v.x -= dx / dd * Math.max(0, v.x * dx / dd + v.z * dz / dd) * 1.2; v.z -= dz / dd * Math.max(0, v.x * dx / dd + v.z * dz / dd) * 1.2; }
    if (player.pos.y > 380) { player.pos.y = 380; if (v.y > 0) v.y = 0; }
  } else for (const k of ['x', 'z']) if (Math.abs(player.pos[k]) > WORLD_HALF - 200) { player.pos[k] = Math.sign(player.pos[k]) * (WORLD_HALF - 200); v[k] *= -0.2; }
  updateMach(dt);
  // facing
  const hv = Math.hypot(v.x, v.z);
  let targetYaw = player.yaw;
  if (player.charging || player.punchT > 0 || player.laser || player.holding || heroP?.beamOn) targetYaw = player.camYaw;
  else if (player.flying && hv > 3) targetYaw = Math.atan2(v.x, v.z);
  else if (!player.flying && hv > 0.5) targetYaw = Math.atan2(v.x, v.z);
  if (kit().acro && !player.flying) { if (acro.wall) targetYaw = acro.wall.kind === 'run' ? Math.atan2(acro.wall.along.x, acro.wall.along.z) : Math.atan2(-acro.wall.n.x, -acro.wall.n.z); else if (acro.yaw !== null) targetYaw = acro.yaw; }
  let dy = targetYaw - player.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  // turn with a damped spring so changes of direction have a little weight and settle smoothly
  const wy = player.punchT > 0 || player.charging || player.throwWind > 0 ? 24 : player.flying ? 8 : 11;
  const n = Math.max(1, Math.ceil(dt * wy / 0.25)), hy = dt / n;
  for (let i = 0; i < n; i++) { player.yawVel += (wy * wy * dy - 2 * 0.95 * wy * player.yawVel) * hy; player.yaw += player.yawVel * hy; dy -= player.yawVel * hy; }
}

// ---------------------------------------------------------------- supersonic flight
// A vapour cone flashes around you as you pass Mach 1, with a sonic boom; flying low and fast drags
// a shockwave over everything beneath you.
const vapor = new THREE.Mesh(new THREE.ConeGeometry(2.2, 5, 32, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.5, 1.6), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
vapor.geometry.rotateX(-Math.PI / 2); vapor.geometry.translate(0, 0, -1.2); // tip forward along +Z
vapor.userData.noOutline = true; scene.add(vapor);
let machPrev = 0, shockT = 0;
function updateMach(dt) {
  const sp = player.vel.length(), m = sp / MACH;
  // every Mach barrier you break sets off a boom, each bigger than the last
  if (player.flying && Math.floor(m) > Math.floor(machPrev) && m >= 1) sonicBoom(Math.floor(m));
  // crossing into town at supersonic speed hits it with a boom too (you usually break the barrier out in the hills)
  { const inT = Math.abs(player.pos.x) < 200 && Math.abs(player.pos.z) < 200;
    if (inT && !updateMach.wasIn && m >= 1 && player.flying && time - (updateMach.lastEntry || -9) > 2) { updateMach.lastEntry = time; sonicBoom(Math.min(5, Math.floor(m)) + 1, player.pos.clone().addScaledVector(player.vel, 0.12)); }
    updateMach.wasIn = inT; }
  machPrev = m;
  // the cone: strongest right around the barrier, a ghost of it above
  const k = m < 0.85 ? 0 : m < 1.2 ? Math.sin((m - 0.85) / 0.35 * Math.PI) : 0.12;
  vapor.material.opacity += (k * 0.55 - vapor.material.opacity) * Math.min(1, dt * 10);
  vapor.visible = vapor.material.opacity > 0.01;
  if (vapor.visible) { vapor.position.copy(player.pos).add(tmp.set(0, 1.2, 0)); vapor.lookAt(tmp2.copy(vapor.position).add(player.vel)); vapor.scale.setScalar(1 + Math.random() * 0.06); }
  // low-level supersonic pass: a rolling shockwave on the ground
  if (m >= 1 && (shockT -= dt) <= 0) {
    shockT = 0.05;
    const gh = groundH(player.pos.x, player.pos.z), alt = player.pos.y - gh;
    if (alt < 80) {
      const g = new THREE.Vector3(player.pos.x, gh + 0.5, player.pos.z), k2 = 1 - alt / 80;
      blastAll(g, 18 + m * 6, (10 + m * 8) * k2, player.vel.clone().normalize(), 0.9);
      birds.scare(g, 120);
      if (alt < 40) shake = Math.min(1, shake + 0.06 * k2);
      // the shock cone rips windows and facades out of whatever it passes over
      if (Math.abs(g.x) < 185 && Math.abs(g.z) < 185) {
        for (let i = 0; i < 10 + m * 5; i++) {
          const q = tmp3.set(player.pos.x + (Math.random() - 0.5) * (14 + m * 6), player.pos.y - Math.random() * Math.min(alt + 2, 40), player.pos.z + (Math.random() - 0.5) * (14 + m * 6)).addScaledVector(player.vel, -Math.random() * 0.08);
          const mat = vox.solidAt(q.x, q.y, q.z);
          if (mat) smash(q.clone(), mat === MAT.GLASS || mat === MAT.GLASS_LIT ? 1.6 : 0.8 + k2 * 0.8, { vel: new THREE.Vector3(player.vel.x * 0.05, -6, player.vel.z * 0.05), outward: 5 + m * 2, up: 2, noDust: Math.random() < 0.6, max: 250 });
        }
      }
      const dc = dummy.chest(tmp); if (dc.distanceTo(g) < 14 * k2 + 4 && dummy.mode === 'stand') dummy.hit(dc, 3, tmp2.copy(player.vel).setLength(18 * k2).add(tmp3.set(0, 10 * k2, 0)), 1);
      if (gh < -2.5 && alt < 25) for (let i = 0; i < 6; i++) fx.dust.emit(g, rndVec(new THREE.Vector3(), 5).setY(10 + Math.random() * 14 * k2), new THREE.Color(0.85, 0.9, 0.95), 2.5, 1.8, 2, 0.5); // rooster tail over the sea
    }
  }
}
// A sonic boom launches a destructive shock sphere that expands at the speed of sound.
const shocks = [];
function sonicBoom(level = 1, at = null) {
  if (!at && enemies.length) mind.event('mach');
  const p = at ? at.clone() : player.pos.clone().add(tmp.set(0, 1.2, 0));
  const maxR = 60 + 40 * level;
  shocks.push({ c: p.clone(), r: 0, prev: 0, maxR, level, budget: 5000 + 4000 * level, hitD: false, hitB: false, towersDone: false, vdir: player.vel.clone().normalize() });
  fx.wave(p, maxR, maxR / MACH, new THREE.Color(1.6, 1.7, 1.8)); fx.wave(p, 12 + 6 * level, 0.35, new THREE.Color(2.5, 2.6, 2.8));
  blastAll(p, maxR * 0.55, 35 + 15 * level, null, 0.9);
  // a fireball at the heart of the boom
  fx.wave(p, 10 + 5 * level, 0.4, new THREE.Color(4, 2.4, 0.9)); fx.punchLight.position.copy(p); fx.punchLight.intensity = 300 + 150 * level;
  for (let i = 0; i < 40 + 20 * level; i++) fx.sparks.emit(p, rndVec(new THREE.Vector3(), 2).normalize().multiplyScalar(40 + Math.random() * 60), new THREE.Color(5, 3, 1.2), 0.4 + Math.random() * 0.5, 0.5, 0.04);
  for (let i = 0; i < 12; i++) fx.dust.emit(p, rndVec(new THREE.Vector3(), 14), new THREE.Color(2.6, 1.3, 0.4), 6 + 3 * level, 1.2, 2.5, 0.6);
  if (Math.abs(p.x) < 190 && Math.abs(p.z) < 190) smash(p.clone(), 3 + level, { outward: 16, up: 6, max: 6000 });
  if (level > 1) banner(`MACH ${level}`, 'sonic boom', 0.9);
  for (let i = 0; i < 40; i++) fx.dust.emit(p, rndVec(new THREE.Vector3(), 10).addScaledVector(player.vel, -0.05), new THREE.Color(0.9, 0.92, 0.95), 2 + Math.random() * 2, 0.8, 2.5, 0.5);
  sfx.boom(2); sfx.thunder?.(0.05, 0.6); sfx.duck?.(0.9);
  shake = Math.min(1, shake + 0.5); hitstop = Math.max(hitstop, 0.04);
  birds.scare(p, 200);
  if (dummy.chest(tmp).distanceTo(p) < 200) dummy.say(['Was that a SONIC BOOM?!', 'Show-off!', 'My EARS!'], true);
}
function updateShocks(dt) {
  for (const S of shocks) {
    S.prev = S.r; S.r = Math.min(S.maxR, S.r + (S.speed || MACH) * dt);
    const fall = 1 - S.r / S.maxR, L = S.level;
    // shatter whatever the shell passes through (glass goes first and furthest)
    const tries = S.nuke ? 220 : Math.min(200, 60 + L * 35);
    for (let i = 0; i < tries && S.budget > 0; i++) {
      const rr = S.prev + Math.random() * (S.r - S.prev + 0.5);
      const dir = rndVec(tmp, 2).normalize(); if (dir.y < -0.2) dir.y *= 0.3;
      const q = tmp2.copy(S.c).addScaledVector(dir, rr);
      // a share of every wave goes for the ground floors, so whole buildings lose their footing and come down
      if (Math.random() < 0.4) { const a = Math.random() * Math.PI * 2; q.set(S.c.x + Math.cos(a) * rr, 0.3 + Math.random() * 5, S.c.z + Math.sin(a) * rr); }
      if (Math.abs(q.x) > 185 || Math.abs(q.z) > 185 || q.y < 0) continue;
      const mat = vox.solidAt(q.x, q.y, q.z);
      if (!mat) continue;
      const glass = mat === MAT.GLASS || mat === MAT.GLASS_LIT;
      if (!glass && fall < 0.35 && Math.random() > 0.5) continue;
      if (Math.random() < 0.03 * L) fire.ignite(q.clone(), { life: 6, size: 1 });
      S.budget -= smash(q.clone(), S.nuke ? 2.6 + 2.2 * fall : glass ? 2.2 + L * 0.4 : 1.4 + (0.8 + L * 0.4) * fall, { vel: dir.clone().multiplyScalar(10 + 8 * L * fall), inherit: 1, outward: 4 + 3 * L * fall, up: 2, noDust: Math.random() < 0.5, max: 300 });
      if (glass && Math.random() < 0.2) sfx.glass();
    }
    // the dummy and the boss get slammed as it passes
    S.hitDs = S.hitDs || new Set();
    for (const dmy of dummies) {
      if (!dmy.active || S.hitDs.has(dmy)) continue;
      const dc = dmy.chest(new THREE.Vector3()), dd = dc.distanceTo(S.c);
      if (dd < S.r) { S.hitDs.add(dmy); const k = 1 - dd / S.maxR; dmy.takeDamage(S.nuke ? (dmy.v.hp * 0.75 + 400) * (0.4 + 0.6 * k) : (25 + 25 * L) * k); dmy.hit(dc, 3, dc.clone().sub(S.c).normalize().multiplyScalar(25 + 20 * L * k).add(new THREE.Vector3(0, 8, 0)), 1); dmy.say(['MY EARS!', 'Was that a SONIC BOOM?!', 'Show-off!'], true); }
    }
    S.hitBs = S.hitBs || new Set();
    for (const b of liveBosses()) if (!S.hitBs.has(b) && b._distTo(S.c) < S.r) { S.hitBs.add(b); b.damage(S.nuke ? b.max * 0.6 : (80 + 80 * L) * (1 - b._distTo(S.c) / S.maxR), S.c); }
    // far-city towers inside the blast come down
    if (!S.towersDone && S.r >= S.maxR * 0.6) {
      S.towersDone = true;
      for (const t of world.towers.list) if (t.alive && Math.hypot(t.x - S.c.x, t.z - S.c.z) < S.maxR * 0.45 && S.c.y < t.y + t.h + 40) { world.towers.topple(t, tmp.set(t.x - S.c.x, 0, t.z - S.c.z)); game.score += 800; }
    }
    if (S.r >= S.maxR) S.dead = true;
  }
  for (let i = shocks.length - 1; i >= 0; i--) if (shocks[i].dead) shocks.splice(i, 1);
}

// slamming into a far-city tower at speed brings it down
function towerImpact(t, v) {
  const p = player.pos.clone().add(tmp.set(0, 1.2, 0));
  world.towers.topple(t, v); mind.event('destruction');
  fx.wave(p, 30, 0.5, new THREE.Color(3, 2.2, 1.4));
  for (let i = 0; i < 60; i++) fx.sparks.emit(p, rndVec(new THREE.Vector3(), 40).addScaledVector(v, 0.1), new THREE.Color(5, 3.5, 2), 0.4 + Math.random() * 0.5, 0.8, 0.03);
  for (let i = 0; i < 30; i++) fx.dust.emit(p, rndVec(new THREE.Vector3(), 18).addScaledVector(v, 0.05), new THREE.Color(0.6, 0.56, 0.5), 8 + Math.random() * 10, 3 + Math.random() * 3, 2, 0.55);
  sfx.boom(2); sfx.crumble(500); sfx.glass();
  shake = Math.min(1, shake + 0.7); hitstop = Math.max(hitstop, 0.08);
  game.score += 2500; banner('TOWER DOWN', '+2500', 1.4);
}

// ---------------------------------------------------------------- upgrades + new powers
const picker = { open: false, opts: [] };
function openPicker() {
  picker.opts = rollUpgrades(3); picker.open = true;
  const el = $('upgCards'); el.textContent = '';
  picker.opts.forEach((u, i) => {
    const b = document.createElement('button'); b.type = 'button';
    const k = document.createElement('span'); k.className = 'k'; k.textContent = `${i + 1} · ${u.icon}`;
    const n = document.createElement('span'); n.className = 'n'; n.textContent = u.name;
    const d = document.createElement('span'); d.className = 'd'; d.textContent = u.desc;
    b.append(k, n, d); b.addEventListener('click', (e) => { e.stopPropagation(); pickUpgrade(i); }); el.appendChild(b);
  });
  $('upg').hidden = false;
}
function pickUpgrade(i) {
  const u = picker.opts[i]; if (!u) return;
  u.apply(up); up.picked.push(u.id);
  picker.open = false; $('upg').hidden = true;
  game.pmax = 200 + up.hpAdd; if (u.id === 'plating') game.php = game.pmax;
  banner(u.name.toUpperCase(), `upgrade ${up.picked.length} installed`, 1.4);
  sfx.freeze(false);
}

// NOVA: the ultimate. Everything within ~40 m is blasted, the dummy loses a big chunk of health and is
// thrown down, and the boss takes a huge hit.
// The full NOVA is a nuke: a ~400 m blast with a blinding flash, a crater, a shock wave that rolls
// through the whole town and a mushroom cloud. (Second Wind still sets off the small version.)
const nukes = [];
const craterQ = [];
function nuke(p) {
  mind.event('nuke');
  const R = 700;
  ult.lock = true; setTimeout(() => { ult.lock = false; }, 6000);
  const gp = p.clone().setY(Math.max(0.1, groundH(p.x, p.z)));
  atmo.flash = 3; fx.punchLight.position.copy(p); fx.punchLight.intensity = 4000;
  fx.wave(p, 70, 0.7, new THREE.Color(6, 5.5, 4.5)); fx.wave(p, R, R / 110, new THREE.Color(3.5, 2.2, 1.0)); fx.ring(gp, R);
  for (let i = 0; i < 300; i++) fx.sparks.emit(p, rndVec(new THREE.Vector3(), 2).normalize().multiplyScalar(60 + Math.random() * 140), new THREE.Color(6, 3.6, 1.4), 0.8 + Math.random() * 1.2, 0.3, 0.05);
  smash(gp.clone().add(new THREE.Vector3(0, 2, 0)), 16, { outward: 30, up: 20, max: 40000 });
  // ground zero is levelled: a ring of crater blasts eaten through over the next couple of seconds
  for (let i = 0; i < 40; i++) { const a = Math.random() * Math.PI * 2, rr = 10 + Math.sqrt(Math.random()) * 110; craterQ.push(gp.clone().add(new THREE.Vector3(Math.cos(a) * rr, 2 + Math.random() * 30, Math.sin(a) * rr))); }
  blastAll(p, R * 0.6, 120, null, 1.5);
  shocks.push({ c: p.clone(), r: 0, prev: 0, maxR: R, level: 6, budget: 260000, speed: 160, nuke: true, hitD: false, hitB: false, towersDone: false });
  fx.addScorch(gp, 70);
  nukes.push({ p: gp, t: 0 });
  game.invuln = Math.max(game.invuln, 4);
  shake = 1; hitstop = Math.max(hitstop, 0.2);
  sfx.boom(2); sfx.thunder?.(0, 1); sfx.thunder?.(0.6, 1); sfx.duck?.(1); setTimeout(() => sfx.boom(2), 250); setTimeout(() => sfx.boom(1.6), 700);
  birds.scare(p, 1000);
  banner('NOVA', 'ground zero', 2);
}
// ---------------------------------------------------------------- CATACLYSM (9)
// The end of the town. You rise, the sky goes dark and the ground starts to shake; then a white-hot
// shockwave rolls out across the whole map. Every building it reaches is torn off its foundations and
// thrown outward in one piece, every enemy, vehicle and car is wrecked, and fires break out everywhere.
const cata = { on: false, t: 0, c: null, r: 0, done: new Set(), queue: [], cool: 0, blastT: 0, boom: false };
function cataclysm() {
  if (cata.on) return;
  if (pocket.inside) { banner('CATACLYSM', 'not in here', 0.8); return; }
  if (cata.cool > 0) { banner('CATACLYSM', `recharging · ${Math.ceil(cata.cool)}s`, 0.8); return; }
  cata.on = true; cata.t = 0; cata.r = 0; cata.boom = false; cata.done.clear(); cata.queue.length = 0; cata.cool = 45;
  cata.c = new THREE.Vector3(player.pos.x, 0, player.pos.z);
  game.invuln = Math.max(game.invuln, 14);
  banner('CATACLYSM', 'everything ends', 2.6);
  sfx.duck?.(1); sfx.creak?.(1); sfx.thunder?.(0, 1);
  if (mind?.met) mind.say(['What are you doing. WHAT ARE YOU DOING.', 'You would destroy everything to stop me?', 'Even I would not go this far.'][Math.floor(Math.random() * 3)], 2);
  lastPower = { name: 'cataclysm', t: time };
}
function toppleBuilding(b) {
  const B = vox.buildings[b]; if (!B) return;
  const cx = vox.ox + ((B.x0 + B.x1) / 2 + 0.5) * VS, cz = vox.oz + ((B.z0 + B.z1) / 2 + 0.5) * VS;
  const w = Math.max(B.x1 - B.x0, B.z1 - B.z0) * VS;
  // the ground floor is blown to rubble...
  smash(new THREE.Vector3(cx, 1.2, cz), Math.min(7, 2 + w * 0.3), { outward: 24, up: 10, max: 2500, noDust: false });
  // ...and everything above goes flying in one piece, away from the blast
  const cells = [], color = new THREE.Color();
  const yStart = B.y0 + 4;
  for (let y = yStart; y <= B.y1; y++) for (let z = B.z0; z <= B.z1; z++) for (let x = B.x0; x <= B.x1; x++) {
    const i = vox.idx(x, y, z);
    if (!vox.occ[i] || vox.bcol[i % vox.nxz] !== b) continue;
    const m = vox.remove(i, color); cells.push({ x, y, z, m, color: color.clone() });
  }
  vox.dirty.delete(b);
  if (cells.length < 40) return;
  const out = new THREE.Vector3(cx - cata.c.x, 0, cz - cata.c.z); const d = out.length(); out.divideScalar(Math.max(1, d));
  const k = Math.max(0.35, 1 - d / 320);
  const v = out.clone().multiplyScalar(12 + 26 * k).add(new THREE.Vector3(0, 7 + 12 * k, 0));
  const spinAxis = new THREE.Vector3().crossVectors(UP, out).normalize();
  const wv = spinAxis.multiplyScalar(0.5 + Math.random() * 0.9).add(new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.4));
  collapses.add(cells, { hinge: [], building: b }, cata.c, { v, w: wv, quiet: true, grace: 0.6 });
}
function updateCataclysm(dt) {
  cata.cool = Math.max(0, cata.cool - dt);
  if (!cata.on) return;
  cata.t += dt;
  const c = cata.c;
  if (!cata.boom) {
    // charging: you rise, the light drains, the ground cracks and shakes harder and harder
    const k = Math.min(1, cata.t / 2.6);
    player.vel.y = Math.max(player.vel.y, player.pos.y < 30 ? 9 : 0); player.flying = true;
    shake = Math.min(1, shake + dt * (0.3 + k));
    atmo.dim = k;
    for (let i = 0; i < 6; i++) { const a = Math.random() * Math.PI * 2, rr = 4 + Math.random() * 60 * k; fx.sparks.emit(tmp.set(c.x + Math.cos(a) * rr, 0.3, c.z + Math.sin(a) * rr), tmp2.set(0, 20 + Math.random() * 40, 0), new THREE.Color(5, 3, 1.4), 0.6 + Math.random() * 0.8, 0.1, 0.06); }
    if (Math.random() < dt * 6) { const a = Math.random() * Math.PI * 2, rr = Math.random() * 90 * k; fx.addScorch(tmp.set(c.x + Math.cos(a) * rr, 0.05, c.z + Math.sin(a) * rr), 2 + Math.random() * 3); sfx.crumble(60); }
    if (cata.t >= 2.6) {
      cata.boom = true; atmo.dim = 0;
      // the detonation
      atmo.flash = 4; fx.punchLight.position.copy(c).y += 20; fx.punchLight.intensity = 6000; hitstop = Math.max(hitstop, 0.25); shake = 1;
      fx.wave(c, 120, 1.2, new THREE.Color(7, 6, 5)); fx.wave(c, 320, 4.5, new THREE.Color(4, 2.4, 1.1)); fx.ring(c, 320);
      sfx.boom(2); sfx.thunder?.(0, 1); setTimeout(() => sfx.boom(2), 300); setTimeout(() => sfx.boom(2), 900); setTimeout(() => sfx.thunder?.(0, 1), 1500);
      for (let i = 0; i < 300; i++) fx.sparks.emit(tmp.copy(c).setY(2), rndVec(tmp2, 2).normalize().multiplyScalar(60 + Math.random() * 160).setY(Math.abs(tmp2.y) + 20), new THREE.Color(6, 3.6, 1.4), 1 + Math.random() * 1.4, 0.3, 0.06);
      // everything alive in it
      for (const d of dummies) if (d.active) { const dc = d.chest(new THREE.Vector3()); d.takeDamage?.(1e6); d.hit(dc, 3, dc.clone().sub(c).setY(0).normalize().multiplyScalar(70).add(new THREE.Vector3(0, 40, 0)), 1); }
      for (const b of liveBosses()) b.damage((b.max || 5000) * 3, c);
      swarm.blast(c, 9999, 999); hounds.blast(c, 9999, 999);
          life.heat = 0;
      life.blast(c, 9999, 80);
      cars.blast(c, 400, 90, null, 1.4); props.blast(c, 400, 90, null, 1.4); debris.blast(c, 400, 60, null, 1);
      relays.blast(c, 9999, 999); site.blast(c, 9999, 999, null);
      birds.scare(c, 2000);
      // queue every building, nearest first
      cata.queue = [];
      for (let b = 1; b < vox.buildings.length; b++) { const B = vox.buildings[b]; if (!B) continue; const x = vox.ox + ((B.x0 + B.x1) / 2) * VS, z = vox.oz + ((B.z0 + B.z1) / 2) * VS; cata.queue.push([Math.hypot(x - c.x, z - c.z), b]); }
      cata.queue.sort((a, b) => a[0] - b[0]);
      for (let i = 0; i < 30; i++) { const a = Math.random() * Math.PI * 2, rr = Math.random() * 170; fire.ignite(new THREE.Vector3(c.x + Math.cos(a) * rr, 0.4, c.z + Math.sin(a) * rr), { life: 25, size: 1.8 }); }
      fx.addScorch(c, 90);
      game.score += 50000; banner('CATACLYSM', '+50,000 · T rebuilds the town', 3);
    }
    return;
  }
  // the shockwave front rolls out across the town, taking each building as it arrives
  cata.r += dt * 75;
  let n = 0;
  while (cata.queue.length && cata.queue[0][0] <= cata.r && n < 3) { const [, b] = cata.queue.shift(); toppleBuilding(b); n++; }
  if ((cata.blastT -= dt) <= 0) { cata.blastT = 0.25; blastAll(c, cata.r, 30, null, 1); }
  for (let i = 0; i < 8; i++) { const a = Math.random() * Math.PI * 2; fx.dust.emit(tmp.set(c.x + Math.cos(a) * cata.r, 1.5, c.z + Math.sin(a) * cata.r), tmp2.set(Math.cos(a) * 20, 6, Math.sin(a) * 20), new THREE.Color(0.5, 0.46, 0.42), 10 + Math.random() * 8, 3, 2.5, 0.5); }
  if (!cata.queue.length && cata.r > 300) cata.on = false;
}
function updateNukes(dt) {
  for (let i = 0; i < 3 && craterQ.length; i++) { const q = craterQ.shift(); smash(q, 9 + Math.random() * 4, { outward: 22, up: 14, max: 9000, noDust: Math.random() < 0.5 }); if (Math.random() < 0.3) fire.ignite(q.clone().setY(0.4), { life: 10, size: 1.6 }); }
  for (const N of nukes) {
    N.t += dt;
    const t = N.t, rise = Math.min(380, t * 70);
    if (t < 7) {
      // fireball, a rising stem, and the spreading cap of the mushroom cloud
      const hot = Math.max(0, 1 - t / 3);
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2, rr = Math.random() * (40 + Math.min(130, t * 30));
        fx.dust.emit(tmp.set(N.p.x + Math.cos(a) * rr, N.p.y + rise + (Math.random() - 0.3) * 25, N.p.z + Math.sin(a) * rr), tmp2.set(Math.cos(a) * 6, 4, Math.sin(a) * 6),
          new THREE.Color().setRGB(0.25 + 3 * hot, 0.22 + 1.4 * hot, 0.2 + 0.3 * hot), 50 + Math.random() * 50, 8 + Math.random() * 6, 2.2, 0.55);
      }
      fx.dust.emit(tmp.set(N.p.x + (Math.random() - 0.5) * 18, N.p.y + Math.random() * rise, N.p.z + (Math.random() - 0.5) * 18), tmp2.set(0, 12, 0), new THREE.Color().setRGB(0.3 + 2 * hot, 0.26 + 0.9 * hot, 0.22), 18 + Math.random() * 12, 6, 2, 0.5);
      if (t < 1.5) { fx.punchLight.position.copy(N.p).y += rise; fx.punchLight.intensity = 2500 * (1 - t / 1.5); }
    }
    if (t > 9) N.dead = true;
  }
  for (let i = nukes.length - 1; i >= 0; i--) if (nukes[i].dead) nukes.splice(i, 1);
}
function nova(p, k = 1) {
  ult.lock = true; setTimeout(() => { ult.lock = false; }, 600);
  fx.wave(p, 40 * k, 0.8, new THREE.Color(3.5, 2.6, 1.2)); fx.wave(p, 18 * k, 0.45, new THREE.Color(5, 4.5, 3.5)); fx.ring(p.clone().setY(Math.max(0.1, groundH(p.x, p.z))), 50 * k);
  fx.punchLight.position.copy(p); fx.punchLight.intensity = 400;
  for (let i = 0; i < 120; i++) fx.sparks.emit(p, rndVec(new THREE.Vector3(), 2).normalize().multiplyScalar(30 + Math.random() * 40), new THREE.Color(5, 3.8, 1.8), 0.5 + Math.random() * 0.6, 0.4, 0.04);
  smash(p.clone(), 5 * k, { outward: 18, up: 8, max: 3000 });
  blastAll(p, 40 * k, 60 * k, null, 1);
  const dc = dummy.chest(new THREE.Vector3()), dd = dc.distanceTo(p);
  for (const dmy of dummies) { if (!dmy.active) continue; const c2 = dmy.chest(new THREE.Vector3()); if (c2.distanceTo(p) < 45 * k) { dmy.takeDamage((dmy.v.hp * 0.28 + 120) * k); dmy.hit(c2, 3, c2.clone().sub(p).setY(0).normalize().multiplyScalar(55).add(new THREE.Vector3(0, 28, 0)), 1); } }
  void dd;
  for (const b of liveBosses()) if (b._distTo(p) < 60 * k) b.damage(900 * k, p);
  game.invuln = Math.max(game.invuln, 1.2);
  shake = 1; hitstop = Math.max(hitstop, 0.12); sfx.boom(2); sfx.duck?.(0.8); birds.scare(p, 200);
}

// SHIELD: a hard-light bubble that soaks hits and knockback and throws attackers back; drains while up.
const bubble3 = new THREE.Mesh(new THREE.SphereGeometry(1.6, 40, 24), new THREE.ShaderMaterial({
  uniforms: { uK: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vP = position; vec4 mv = viewMatrix * w; vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'uniform float uK; uniform float uFlash; uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.5); float hex = 0.5 + 0.5 * sin(vP.y * 18.0 + uTime * 3.0) * sin(atan(vP.z, vP.x) * 12.0); gl_FragColor = vec4(vec3(0.35, 1.6, 2.4) * (f * 1.4 + hex * 0.08 + uFlash * 0.6) * uK, 1.0); }',
}));
bubble3.userData.noOutline = true; bubble3.visible = false; scene.add(bubble3);
function updateShield(dt) {
  if (shield.on) { shield.e -= dt * 0.2 / up.shieldMax; if (shield.e <= 0) { shield.e = 0; shield.on = false; sfx.glass(); } }
  else shield.e = Math.min(1, shield.e + dt * 0.08);
  shield.flash = Math.max(0, shield.flash - dt * 4);
  const u = bubble3.material.uniforms; u.uK.value += ((shield.on ? 1 : 0) - u.uK.value) * Math.min(1, dt * 10); u.uFlash.value = shield.flash; u.uTime.value = time;
  bubble3.visible = u.uK.value > 0.02;
  if (bubble3.visible) { bubble3.position.copy(chestPos(tmp3)); bubble3.scale.setScalar(robot.root.scale.x * (1 + shield.flash * 0.08)); }
}

// DRONES: two (or more) attack drones orbit you and shoot the dummy or the boss for 30 seconds.
const droneGeo = new THREE.OctahedronGeometry(0.16, 0), droneMat = new THREE.MeshStandardMaterial({ color: 0x223040, emissive: 0x40d8ff, emissiveIntensity: 2.5, metalness: 0.6, roughness: 0.3 });
const droneRing = new THREE.TorusGeometry(0.24, 0.025, 6, 20);
function spawnDrones() {
  for (const d of drones) scene.remove(d.m);
  drones = [];
  const n = 2 + up.drones;
  for (let i = 0; i < n; i++) {
    const m = new THREE.Group(); m.add(new THREE.Mesh(droneGeo, droneMat)); const r = new THREE.Mesh(droneRing, droneMat); r.rotation.x = Math.PI / 2; m.add(r);
    m.userData.noOutline = true; scene.add(m);
    drones.push({ m, a: (i / n) * Math.PI * 2, t: 30, fire: Math.random() * 0.4, p: chestPos(new THREE.Vector3()) });
  }
  sfx.zap(0.8); banner('DRONES', `${n} deployed · 30s`, 1);
}
function updateDrones(dt) {
  const c = chestPos(tmp3);
  for (const D of drones) {
    D.t -= dt; D.a += dt * 2.2;
    const want = tmp2.set(c.x + Math.cos(D.a) * 1.8, c.y + 0.8 + Math.sin(D.a * 1.7) * 0.3, c.z + Math.sin(D.a) * 1.8);
    D.p.lerp(want, Math.min(1, dt * 8)); D.m.position.copy(D.p); D.m.rotation.y += dt * 6;
    D.fire -= dt;
    if (D.fire <= 0) {
      D.fire = 0.38;
      let tgt = null, onBoss = false;
      const onBot = null;
      if (!tgt && boss.active && !boss.dead) { const b = boss.pos.clone(); b.y += 1.2 * (boss.S || 8); if (b.distanceTo(D.p) < 110) { tgt = b; onBoss = true; } }
      if (!tgt && dummy.group.visible && !dummy.ko) { const dc = dummy.chest(new THREE.Vector3()); if (dc.distanceTo(D.p) < 70) tgt = dc; }
      if (tgt) {
        const dir = tgt.clone().sub(D.p), L = dir.length(); dir.divideScalar(L);
        for (let i = 0; i < 6; i++) fx.sparks.emit(D.p.clone().addScaledVector(dir, (i / 6) * L), dir.clone().multiplyScalar(0.01), new THREE.Color(1.5, 5, 7), 0.08, 0, 0.02);
        const k = 1 + 0.35 * up.drones;
        if (onBoss) boss.damage(9 * k, tgt);
        else { dummy.takeDamage(5 * k); if (Math.random() < 0.3) dummy.hit(tgt, 1.5, dir.clone().multiplyScalar(10).add(UP), 0.5); dummy.ctx.sparks?.(tgt, 0.2); }
        sfx.zap(0.25);
      }
    }
  }
  for (const D of drones) if (D.t <= 0) scene.remove(D.m);
  drones = drones.filter((D) => D.t > 0);
}

// ---------------------------------------------------------------- REWIND (hold 7)
// The last 12 seconds are recorded: every block that breaks (buildings and the train), and ten snapshots
// a second of you, the dummies, the bosses, the cars, the street props and the train. Holding 7 runs it
// all backwards: rubble flies back into the walls, the train rerails, the dummy un-flies. Let go and
// time carries on from there.
const RW = { snaps: [], log: [], on: false, cursor: 0, keep: 12, snapT: 0, k: 0, tickT: 0 };
vox.onRemove = (i, m, mat, col) => { if (!RW.on) RW.log.push({ t: time, i, m, mat, col }); const L = lmByB.get(vox.bcol[i % vox.nxz]); if (L) L.rem++; rebuild?.note(i, m, mat, col); };
// the rebuild crews: scaffolding, a crane, and the building goes back up
rebuild = new Rebuild({
  scene, vox, fx, sfx, blocks, debris, get player() { return player; }, news: (t, k) => news(t, k),
  onRestore: (b) => { const L = lmByB.get(b); if (L && L.rem > 0) L.rem--; },
});
const V3 = () => new THREE.Vector3();
function takeSnap() {
  const cs = cars.cars, ps = props.props;
  const carA = new Float32Array(cs.length * 10), propA = new Float32Array(ps.length * 7);
  cs.forEach((c, i) => { c.p.toArray(carA, i * 10); c.q.toArray(carA, i * 10 + 3); c.v.toArray(carA, i * 10 + 7); });
  ps.forEach((p, i) => { p.p.toArray(propA, i * 7); p.q.toArray(propA, i * 7 + 3); });
  RW.snaps.push({
    t: time,
    pl: { pos: player.pos.clone(), vel: player.vel.clone(), php: game.php, flying: player.flying, yaw: player.yaw },
    dm: dummies.map((d) => ({ adapt: d.adapt ? { have: [...d.adapt.have], level: d.adapt.level } : null, active: d.active, ko: d.ko, hp: d.hp, mode: d.mode, root: d.root.clone(), yaw: d.yaw, p: d.p.map((v) => v.clone()), o: d.o.map((v) => v.clone()), vis: d.group.visible })),
    bs: bossPool.map((b) => ({ b, active: b.active, dead: b.dead, hp: b.hp, pos: b.pos ? b.pos.clone() : null, yaw: b.yaw, state: b.state, t: b.t })),
    carA, propA, tr: train.snapshot(),
  });
  while (RW.snaps.length && RW.snaps[0].t < time - RW.keep) RW.snaps.shift();
  // forget blocks older than the window
  let n = 0; while (n < RW.log.length && RW.log[n].t < time - RW.keep) n++;
  if (n > 2000 || (n && RW.log.length < 5000)) RW.log.splice(0, n);
}
function applySnap(A, B, k) {
  const L = (a, b) => (b ? a.clone().lerp(b, k) : a.clone());
  // you stand outside time: the world rewinds around you, you keep your place and your armour
  A.dm.forEach((s, j) => {
    const d = dummies[j], sb = B?.dm[j];
    if (s.adapt && d.adapt) { d.adapt.have = new Set(s.adapt.have); d.adapt.level = s.adapt.level; }
    d.active = s.active; d.ko = s.ko; d.hp = s.hp; d.group.visible = s.vis; d.atk = null;
    d.mode = s.mode === 'getup' || s.mode === 'held' ? 'ragdoll' : s.mode;
    d.root.copy(L(s.root, sb?.root)); d.yaw = s.yaw;
    for (let i = 0; i < d.n; i++) { d.p[i].copy(L(s.p[i], sb?.p[i])); d.o[i].copy(L(s.o[i], sb?.o[i])); }
  });
  for (const s of A.bs) { const b = s.b; if (!s.pos) continue; const was = b.active; b.active = s.active; b.dead = s.dead; b.hp = s.hp; b.pos.copy(s.pos); b.yaw = s.yaw; b.state = s.state; b.t = s.t; b.atk = null; if (b.robot) { if (b.active && !was) scene.add(b.robot.root); b.robot.root.visible = b.active; if (b.state !== 'fall') b.robot.root.quaternion.identity(); } }
  cars.cars.forEach((c, i) => { c.p.fromArray(A.carA, i * 10); c.q.fromArray(A.carA, i * 10 + 3); c.v.fromArray(A.carA, i * 10 + 7); c.w.set(0, 0, 0); c.held = null; c.asleep = c.v.lengthSq() < 0.01; cars._write(c); });
  props.props.forEach((p, i) => { p.p.fromArray(A.propA, i * 7); p.q.fromArray(A.propA, i * 7 + 3); p.v.set(0, 0, 0); p.w.set(0, 0, 0); p.asleep = true; props._write(p); });
  train.applySnapshot(A.tr);
}
train.log = (e) => { if (!RW.on) RW.log.push({ t: time, ...e }); };
// returns true while rewinding (the normal simulation is skipped)
function updateRewind(rdt) {
  const want = keys.has('Digit7') && RW.snaps.length > 1 && !picker.open;
  if (want && !RW.on) {
    RW.on = true; RW.cursor = time; if (enemies.length || mind.met) mind.event('rewind');
    debris.clear(); collapses.clear(); fire.fires.length = 0; shocks.length = 0; nukes.length = 0; craterQ.length = 0;
    player.holding = false; player.throwWind = 0; player.charging = false; player.laser = false; mouse.l = mouse.r = false;
    if (player.holdingGirder) { site.drop(); player.holdingGirder = null; }
    if (player.holdingFoe) { player.holdingFoe.thrown(new THREE.Vector3(0, 2, 0)); player.holdingFoe = null; }
    if (player.holdingTank) { life.throwHeld(player.holdingTank, new THREE.Vector3(0, 2, 0)); player.holdingTank = null; }
    if (tf.on) freezeOff();
    sfx.freeze(true);
  } else if (!want && RW.on) {
    RW.on = false; time = RW.cursor; sfx.freeze(false);
    mind.eraseAfter(RW.cursor);
    RW.snaps.length = Math.max(1, RW.snaps.findIndex((sn) => sn.t > time) < 0 ? RW.snaps.length : RW.snaps.findIndex((sn) => sn.t > time));
  }
  RW.k += ((RW.on ? 1 : 0) - RW.k) * Math.min(1, rdt * 8);
  if (!RW.on) {
    RW.snapT -= rdt; if (RW.snapT <= 0) { RW.snapT = perf.low ? 0.2 : 0.1; takeSnap(); }
    return false;
  }
  const oldest = RW.snaps[0].t;
  RW.cursor = Math.max(oldest, RW.cursor - rdt * 1.6);
  // un-break: blocks come back in reverse order
  let budget = 6000;
  while (RW.log.length && RW.log[RW.log.length - 1].t > RW.cursor && budget-- > 0) {
    const e = RW.log.pop();
    if (e.type === 'train') train.restore(e.car, e.i); else vox.restore(e.i, e.m, e.mat, e.col);
  }
  // snapshots either side of the cursor
  while (RW.snaps.length > 2 && RW.snaps[RW.snaps.length - 2].t > RW.cursor) RW.snaps.pop();
  const B = RW.snaps[RW.snaps.length - 1], A = RW.snaps.length > 1 ? RW.snaps[RW.snaps.length - 2] : B;
  const k = B.t > A.t ? Math.min(1, Math.max(0, (RW.cursor - A.t) / (B.t - A.t))) : 0;
  applySnap(A, B, k);
  time = RW.cursor;
  // you keep moving freely while the world runs backwards
  updatePlayer(rdt);
  const v = player.vel, cy = Math.cos(player.yaw), sy = Math.sin(player.yaw);
  robot.root.position.copy(player.pos); robot.root.rotation.y = player.yaw;
  robot.animate({ dt: rdt, flying: player.flying, grounded: player.grounded, hSpeed: Math.hypot(v.x, v.z), fwdSpeed: v.x * sy + v.z * cy, sideSpeed: v.x * cy - v.z * sy, vSpeed: v.y, boost: keys.has('ShiftLeft') || keys.has('ShiftRight'), aimPitch: player.camPitch, aimYawRel: 0, charge: 0, punchT: 0, holding: false, throwWind: 0, throwT: 0, laser: false, tk: false, clapT: 0 });
  robot.root.updateMatrixWorld(true);
  dummy.update(0); boss.update(0);
  for (const b of bossPool) if (b.robot && b.active) { b.robot.root.position.copy(b.pos); if (b.state !== 'fall') b.robot.root.rotation.set(0, b.yaw, 0); }
  updateCamera(rdt); camera.updateMatrixWorld(); updateAim();
  fx.update(rdt, camera, false);
  finish.uniforms.uFreeze.value = Math.max(tf.k, RW.k * 0.85);
  RW.tickT -= rdt; if (RW.tickT <= 0) { RW.tickT = 0.12; sfx.tick(Math.random() < 0.5); }
  vox.flush(); cars.flush(); props.flush(); debris.flush?.();
  updateHud(rdt);
  hud.mode.textContent = `◀◀ REWIND  ${Math.max(0, RW.cursor - oldest).toFixed(1)}s`;
  return true;
}

// ---------------------------------------------------------------- GRAVITY WELL SLAM (I)
// From the air, plummet straight down; where you land a gravity well opens: everything is dragged in and
// down, and the buildings around you are crushed floor by floor from the top. From the ground you leap
// up first.
const gslam = { phase: null, t: 0, crush: [] };
function gravitySlam() {
  if (gslam.phase) return;
  const alt = player.pos.y - (isUnder() ? (under.floorAt(player.pos.x, player.pos.z) ?? 0) : groundH(player.pos.x, player.pos.z));
  if (alt < 6) { player.vel.set(player.vel.x * 0.3, 34, player.vel.z * 0.3); player.grounded = false; player.flying = false; gslam.phase = 'rise'; }
  else { gslam.phase = 'dive'; player.flying = false; }
  gslam.t = 0; sfx.whoosh();
}
function updateGravitySlam(dt) {
  if (gslam.phase === 'rise' && player.vel.y < 6) gslam.phase = 'dive';
  if (gslam.phase === 'dive') {
    gslam.t += dt;
    player.vel.set(player.vel.x * 0.85, -150, player.vel.z * 0.85); player.flying = false;
    if (Math.random() < 0.9) fx.sparks.emit(chestPos(tmp), rndVec(tmp2, 3).setY(8), new THREE.Color(2.2, 0.8, 4), 0.3, 0, 0.06);
    if (player.grounded || gslam.t > 4) { gslam.phase = null; gravityWell(player.pos.clone()); }
  }
  // the crush: slices of the buildings around the well, eaten from the top down
  for (let n = 0; n < 4 && gslam.crush.length; n++) {
    const C = gslam.crush[0];
    C.t -= dt * (n ? 0 : 1);
    if (C.t > 0) break;
    gslam.crush.shift();
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * C.R;
      const q = new THREE.Vector3(C.c.x + Math.cos(a) * r, C.y, C.c.z + Math.sin(a) * r);
      if (vox.solidAt(q.x, q.y, q.z)) smash(q, 2.4, { vel: new THREE.Vector3((C.c.x - q.x) * 0.4, -26, (C.c.z - q.z) * 0.4), inherit: 1, outward: 2, up: 0, noDust: Math.random() < 0.6, max: 500 });
    }
  }
}
function gravityWell(p) {
  const R = 30;
  fx.wave(p.clone().add(UP), R, 0.6, new THREE.Color(2, 0.7, 4)); fx.wave(p.clone().add(UP), 10, 0.3, new THREE.Color(4, 2, 6)); fx.ring(p.clone(), R * 1.3); fx.addScorch(p, 12);
  for (let i = 0; i < 80; i++) { const a = Math.random() * Math.PI * 2, r = R * (0.3 + Math.random() * 0.7); fx.sparks.emit(new THREE.Vector3(p.x + Math.cos(a) * r, p.y + Math.random() * 12, p.z + Math.sin(a) * r), new THREE.Vector3(-Math.cos(a) * r, -8, -Math.sin(a) * r).multiplyScalar(1.2), new THREE.Color(2.4, 1, 4.5), 0.6, 0.5, 0.05); }
  sfx.boom(2); sfx.duck?.(0.6); shake = 1; hitstop = Math.max(hitstop, 0.12);
  smash(p.clone().add(new THREE.Vector3(0, 0.3, 0)), 5, { vel: new THREE.Vector3(0, -20, 0), outward: 6, up: 0, max: 3000 });
  under.breach(p.x, p.z, 6);
  // everything nearby is dragged in and slammed down
  for (const it of debris.items) { const d = it.p.distanceTo(p); if (d < R) { debris.wake(it); it.v.add(new THREE.Vector3(p.x - it.p.x, -12, p.z - it.p.z).multiplyScalar(0.6)); } }
  for (const c of cars.cars) { const d = c.p.distanceTo(p); if (d < R && !c.held) cars.hit(c, c.p.clone().add(UP), new THREE.Vector3(p.x - c.p.x, -14, p.z - c.p.z).setLength(20 * (1 - d / R) + 6)); }
  for (const pr of props.props) if (pr.p.distanceTo(p) < R) props._kick(pr, new THREE.Vector3(p.x - pr.p.x, -6, p.z - pr.p.z).multiplyScalar(0.5));
  for (const d of dummies) { if (!d.active) continue; const c = d.chest(new THREE.Vector3()); const dd = c.distanceTo(p); if (dd < R) { d.takeDamage(40 + 110 * (1 - dd / R)); d.hit(c, 3, new THREE.Vector3(p.x - c.x, -30, p.z - c.z).multiplyScalar(0.7), 1); } }
  for (const b of liveBosses()) if (b._distTo(p) < R) b.damage(350 * (1 - b._distTo(p) / (R + 5)) + 150, p);
  swarm.blast(p, R, 80); life.blast(p, R, 40, null); site.blast(p, R, 40, null);
  // queue the crush, top floor first
  gslam.crush.length = 0;
  for (let y = 60, k = 0; y >= 0.5; y -= 1.5, k++) gslam.crush.push({ c: p.clone(), y, R: R * (0.55 + 0.45 * (1 - y / 60)), t: k === 0 ? 0 : 0.035 });
  game.score += 1500; banner('GRAVITY WELL', '', 0.8);
}

// ---------------------------------------------------------------- AMBUSH (toggle: R then 8)
// While you're moving through town, enemies sometimes burst out of a building beside you.
const ambush = { on: false, t: 25 };
function updateAmbush(dt) {
  if (!ambush.on) return;
  ambush.t -= dt;
  const inT = Math.abs(player.pos.x) < 175 && Math.abs(player.pos.z) < 175 && player.pos.y < 40 && player.pos.y > -0.4;
  if (ambush.t > 0 || !inT || player.vel.length() < 5) return;
  // find a wall beside you
  const fw = fwdH(new THREE.Vector3()), side = new THREE.Vector3(-fw.z, 0, fw.x);
  let wall = null;
  for (let k = 0; k < 12 && !wall; k++) {
    const dir = side.clone().multiplyScalar(k % 2 ? 1 : -1).addScaledVector(fw, 0.3 + Math.random() * 0.8).normalize();
    for (let r = 4; r < 18; r += 1) { const q = player.pos.clone().addScaledVector(dir, r); q.y = 1.5 + Math.random() * 4; if (vox.solidAt(q.x, q.y, q.z)) { wall = { q, dir }; break; } }
  }
  if (!wall) { ambush.t = 3; return; }
  ambush.t = 30 + Math.random() * 30;
  const q = wall.q, out = wall.dir.clone().negate();
  smash(q.clone(), 3.2, { vel: out.clone().multiplyScalar(25), inherit: 1, outward: 10, up: 3, max: 1200 });
  fx.wave(q.clone(), 6, 0.35, new THREE.Color(3, 1.4, 0.6)); sfx.boom(1.4); shake = Math.min(1, shake + 0.4);
  const at = q.clone().addScaledVector(out, 1.5); at.y = 0;
  const live = enemies.filter((e) => e.ref.active).length;
  if (Math.random() < 0.5 || live >= 2) { swarm.spawn(8, player.pos, q.clone().addScaledVector(out, 1)); if (!enemies.some((e) => e.kind === 'swarm')) enemies.push({ kind: 'swarm', ref: swarm }); banner('AMBUSH!', 'a swarm burst out of the wall', 1.4); }
  else { spawnEnemy('dummy'); const d = enemies[enemies.length - 1].ref; d.spawn(at, Math.atan2(player.pos.x - at.x, player.pos.z - at.z)); d.push(out.clone().multiplyScalar(14).add(new THREE.Vector3(0, 5, 0))); banner('AMBUSH!', 'a fighter smashed out of the wall', 1.4); }
}

// ---------------------------------------------------------------- THE CITY TURNS ON YOU
// Every so often, while its bodies are fighting you in town, AXIOM takes over the city itself: parked
// cars launch at you, the street lamps burn red, and the crane swings its hook after you.
let primeCalled = false;
const hijack = { t: 30, on: 0, carT: 0 };
function updateHijack(dt, units) {
  const inT = Math.abs(player.pos.x) < 185 && Math.abs(player.pos.z) < 185 && player.pos.y > -0.4;
  if (hijack.on > 0) {
    hijack.on -= dt; hijack.carT -= dt;
    const red = Math.sin(time * 20) > 0;
    lampMats.bulb.emissive?.setRGB(red ? 4 : 0.6, 0.15, 0.1);
    if (hijack.carT <= 0 && inT) {
      hijack.carT = 0.65;
      let best = null, bd = 60; for (const c of cars.cars) { if (c.held || c.burnt) continue; const d = c.p.distanceTo(player.pos); if (d > 8 && d < bd) { bd = d; best = c; } }
      if (best) { const T = Math.max(0.5, bd / 45); const v = player.pos.clone().addScaledVector(player.vel, T * 0.6).sub(best.p).divideScalar(T); v.y += 8 * T; cars.hit(best, best.p.clone(), v); best.thrownBy = 'dummy'; for (let i = 0; i < 6; i++) fx.sparks.emit(best.p, rndVec(new THREE.Vector3(), 6), new THREE.Color(5, 0.6, 0.3), 0.3, 0.5, 0.03); }
    }
    // the crane swings round and drops its hook on you
    if (site.craneUp && Math.hypot(player.pos.x - site.crane.position.x, player.pos.z - site.crane.position.z) < 60) {
      const cp = site.crane.position, want = Math.atan2(-(player.pos.z - cp.z), player.pos.x - cp.x);
      let dy = want - site.top.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); site.top.rotation.y += Math.max(-dt * 0.8, Math.min(dt * 0.8, dy));
      site.trolley = Math.max(6, Math.min(34, Math.hypot(player.pos.x - cp.x, player.pos.z - cp.z)));
      site.hookY = Math.max(-site.MH + 2, -(site.MH - player.pos.y - 1.5)); site._placeHook();
      const hook = site.hook.getWorldPosition(new THREE.Vector3()); if (hook.distanceTo(chestPos(tmp)) < 3) { knockPlayer(tmp.clone().sub(hook), 40); hurtPlayer(20); }
    }
    if (hijack.on <= 0) { lampMats.bulb.emissive?.set(0xffd9a0); if (site.craneUp) site.hookY = -22; }
    return;
  }
  if (!units || !inT) return;
  hijack.t -= dt * (mind.directive === 'EXECUTE' ? 2 : 1);
  if (hijack.t <= 0) { hijack.t = 35 + Math.random() * 20; hijack.on = 7; mind.say(pick(['The city is mine.', 'Every machine here answers to me.', 'Even the streets want you gone.']), 3); }
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// ---------------------------------------------------------------- SURVIVAL (R then S)
// AXIOM sends escalating waves; how long can you last? A knockout ends the run.
const survival = { on: false, wave: 0, nextT: -1, best: 0 };
try { survival.best = +localStorage.getItem('rubble-survival') || 0; } catch (e) { /* ignore */ }
function startSurvival() {
  for (const e of [...enemies]) despawn(e);
  swarm.clear(); hounds.clear(); helpers.clear();
  survival.on = true; survival.wave = 0; survival.nextT = 2;
  game.php = game.pmax;
  mind.say('Survival protocol. Let us see how long you last.', 3);
  banner('SURVIVAL', `best: wave ${survival.best}`, 2.5);
}
function endSurvival() {
  const w = survival.wave;
  survival.on = false;
  if (w > survival.best) { survival.best = w; try { localStorage.setItem('rubble-survival', String(w)); } catch (e) { /* ignore */ } }
  for (const e of [...enemies]) despawn(e);
  swarm.clear(); helpers.clear();
  game.php = game.pmax; game.invuln = 3;
  banner(`SURVIVED ${w} WAVE${w === 1 ? '' : 'S'}`, w >= survival.best ? 'new best!' : `best: wave ${survival.best}`, 4);
  mind.say(pick(['Wave ' + w + '. Recorded.', 'You lasted ' + w + ' waves. I will remember the number.', 'Again?']), 3);
}
function updateSurvival(dt) {
  if (!survival.on) return;
  const live = enemies.filter((e) => e.ref.active && !(e.ref.ko)).length + (swarm.alive ? 1 : 0) + (hounds.alive ? 1 : 0);
  if (survival.nextT < 0 && live === 0) { survival.nextT = 3.5; if (survival.wave) { banner(`WAVE ${survival.wave} CLEARED`, 'next wave incoming', 2); game.score += 2000 * survival.wave; } }
  if (survival.nextT > 0) {
    survival.nextT -= dt;
    if (survival.nextT <= 0) {
      survival.nextT = -1; survival.wave++;
      const n = survival.wave;
      // a budget that grows each wave, spent on a mix of bodies
      const COST = { dummy: 2, swarm: 3, hounds: 3, stalker: 4, sniper: 4, builder: 3, mimic: 5, vanta: 6, warlord: 7, colossus: 8 };
      let budget = 2 + n * 2; const picks = [];
      let dummiesLeft = 2, guard = 0;
      while (budget >= 2 && picks.length < 4 && guard++ < 40) {
        const opts = Object.keys(COST).filter((k) => COST[k] <= budget && (k !== 'dummy' || dummiesLeft > 0) && (k !== 'colossus' || n >= 5) && (k !== 'warlord' || n >= 4) && (k !== 'vanta' || n >= 3) && (k !== 'mimic' || n >= 2) && (k !== 'stalker' || n >= 2) && !(k === 'hounds' && picks.includes('hounds')) && (k !== 'sniper' || n >= 3) && (k !== 'builder' || n >= 4) && !(k === 'builder' && picks.includes('builder')) && !(k === 'swarm' && picks.includes('swarm')));
        if (!opts.length) break;
        const k = opts[Math.floor(Math.random() * opts.length)];
        picks.push(k); budget -= COST[k]; if (k === 'dummy') dummiesLeft--;
      }
      for (const k of picks) spawnEnemy(k === 'vanta' ? 'rival' : k, { summoned: true });
      if (n % 10 === 0) spawnEnemy('prime', { summoned: true });
      banner(`WAVE ${n}`, picks.join(' · ').toUpperCase(), 2.2);
      mind.say(n === 1 ? 'Begin.' : pick([`Wave ${n}.`, `Wave ${n}. Adjusting.`, `Wave ${n}. You are still here.`]), 2);
    }
  }
}

function superLanding(vy) {
  const p = player.pos.clone(); robot.wear.grime(0.03, 0.55);
  if (vy > 40 && p.y < 0.3 && under.breach(p.x, p.z, 3 + vy / 30)) { player.grounded = false; player.vel.y = -vy * 0.4; }
  const onRoof = p.y > 0.2;
  if (onRoof && vy > 30) { // crash through
    smash(p.clone().add(new THREE.Vector3(0, -0.3, 0)), 2.2, { vel: new THREE.Vector3(0, -vy * 0.5, 0), inherit: 1, outward: 6 });
    player.grounded = false; player.vel.y = -vy * 0.6;
  }
  const power = Math.min(1.3, vy / 50);
  fx.ring(p, 10 * power + 4);
  fx.wave(p.clone().add(new THREE.Vector3(0, 0.5, 0)), 4 + 5 * power);
  dummy.hit(p, 6 + 6 * power, new THREE.Vector3(0, 10 + 14 * power, 0));
  blastAll(p, 8 + 8 * power, 8 + 14 * power, null, 0.8);
  dustColor.set(0xb9ad98);
  for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28; fx.dust.emit(tmp.set(p.x, 0.4, p.z), tmp2.set(Math.cos(a) * 14, 0.5, Math.sin(a) * 14), dustColor, 1.6, 1.6 + Math.random(), 2.4, 0.45); }
  shake = Math.min(1, shake + 0.4 * power + 0.2);
  sfx.boom(power);
}

// ---------------------------------------------------------------- post-processing + quality
const QUALITY = [
  { name: 'Low', pr: 0.75, shadow: 2048, ao: false, smaa: true, shafts: false, far: 2048, ssr: false, sharpen: 0, flare: false, aoSamples: 8 },
  { name: 'Medium', pr: 1, shadow: 2048, ao: true, smaa: true, shafts: true, far: 2048, ssr: true, sharpen: 0.15, flare: true, aoSamples: 12 },
  { name: 'High', pr: 1.25, shadow: 4096, ao: true, smaa: true, shafts: true, far: 4096, ssr: true, sharpen: 0.25, flare: true, aoSamples: 16 },
  { name: 'Ultra', pr: 2, shadow: 4096, ao: true, smaa: true, shafts: true, far: 4096, ssr: true, sharpen: 0.3, flare: true, aoSamples: 24 },
];
const composer = new EffectComposer(renderer);
const scenePass = new ScenePass(scene, camera);
composer.addPass(scenePass); bindWater(scenePass);
const farShadow = new TownShadow(scene, sun, () => [...vox.meshes.values(), scenery, waterfront.group]);
scenePass.after = () => farShadow.after();
const gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
gtao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.6, thickness: 1.0, scale: 1.1, samples: 16 });
gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
gtao.blendIntensity = 0.9;
gtao.setGBuffer(scenePass.depth); // it finds the surfaces from the scene's own depth, rather than drawing everything again
composer.addPass(gtao);
composer.addPass(new ParticlePass(camera, scenePass, fx.dust, sun));
// threshold above 1: only HDR emissives (eyes, lasers, sparks, bulbs) bloom, never lit surfaces
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.42, 0.55, 1.0);
composer.addPass(bloom);
// sun shafts: light from the sun's disc smeared toward the camera, broken up by whatever stands in front of it
const shafts = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uK: { value: 0 }, uCol: { value: new THREE.Color(1.0, 0.86, 0.66) }, uAspect: { value: 1.7 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uK; uniform vec3 uCol; uniform float uAspect; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec4 base = texture2D(tDiffuse, vUv);
      if (uK <= 0.001) { gl_FragColor = base; return; }
      vec2 delta = (uSun - vUv) / 32.0;
      vec2 uv = vUv + delta * h(vUv * 731.0);       // jitter hides the banding
      float acc = 0.0, w = 1.0;
      for (int i = 0; i < 32; i++) {
        uv += delta;
        vec3 c = texture2D(tDiffuse, clamp(uv, 0.0, 1.0)).rgb;
        float l = max(max(c.r, c.g), c.b);
        acc += smoothstep(1.1, 3.0, l) * w;      // only the sun's disc and its glare are bright enough to count
        w *= 0.955;
      }
      float r = length((vUv - uSun) * vec2(uAspect, 1.0));
      float shaft = acc / 32.0 * uK * (1.0 / (1.0 + r * 2.5));
      gl_FragColor = vec4(base.rgb + uCol * shaft * 1.4, base.a);
    }`,
});
composer.addPass(shafts);
const smaa = new SMAAPass(innerWidth, innerHeight);
composer.addPass(smaa);
composer.addPass(new OutputPass());
const finish = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uVig: { value: 0.28 }, uTime: { value: 0 }, uAb: { value: 0 }, uFreeze: { value: 0 }, uRipple: { value: -1 }, uAspect: { value: 1.7 }, uHole: { value: new THREE.Vector4(0, 0, 0, 0) },
    uSharp: { value: 0.25 }, uTexel: { value: new THREE.Vector2(1 / 1920, 1 / 1080) }, uBlur: { value: 0 }, uGrade: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig; uniform float uTime; uniform float uAb; uniform float uFreeze; uniform float uRipple; uniform float uAspect; uniform vec4 uHole; varying vec2 vUv;
    uniform float uSharp; uniform vec2 uTexel; uniform float uBlur; uniform float uGrade;
    // colour grade: a gentle S-curve, a touch more saturation, cool shadows and warm highlights
    vec3 grade(vec3 c) {
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 1.0 + 0.22 * uGrade);
      vec3 sc = c * c * (3.0 - 2.0 * c);
      c = mix(c, sc, 0.32 * uGrade);
      float lift = smoothstep(0.55, 0.0, l), gain = smoothstep(0.45, 1.0, l);
      c *= mix(vec3(1.0), vec3(0.95, 0.99, 1.05), lift * uGrade);
      c *= mix(vec3(1.0), vec3(1.045, 1.0, 0.94), gain * uGrade);
      return clamp(c, 0.0, 1.0);
    }
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec2 d=vUv-.5; float r=dot(d,d);
      vec2 uv = vUv;
      // singularity: gravitational lensing around its point on screen (xy = screen pos, z = radius, w = strength)
      if (uHole.w > 0.0) {
        vec2 hd = (vUv - uHole.xy) * vec2(uAspect, 1.0);
        float hr = length(hd);
        float pull = uHole.w * uHole.z * uHole.z / (hr * hr + uHole.z * uHole.z * 0.35);
        uv -= normalize(hd + 1e-5) / vec2(uAspect, 1.0) * min(pull * 0.06, hr * 0.9);
      }
      // time-stop ripple: a refracting ring that sweeps outward from the centre of the screen
      if (uRipple >= 0.0) {
        float dist = length(d * vec2(uAspect, 1.0));
        float ring = uRipple * 1.9;
        float w = exp(-pow((dist - ring) * 9.0, 2.0)) * (1.0 - uRipple);
        uv += normalize(d + 1e-5) * w * 0.035;
      }
      float ab = uAb + uFreeze * 0.006;
      vec3 c;
      c.r=texture2D(tDiffuse, uv - d*ab*r*4.0).r; c.g=texture2D(tDiffuse, uv).g; c.b=texture2D(tDiffuse, uv + d*ab*r*4.0).b;
      // contrast-adaptive sharpening: crisper edges without halos
      if (uSharp > 0.0) {
        vec3 n = texture2D(tDiffuse, uv + vec2(0.0, uTexel.y)).rgb, s = texture2D(tDiffuse, uv - vec2(0.0, uTexel.y)).rgb;
        vec3 e = texture2D(tDiffuse, uv + vec2(uTexel.x, 0.0)).rgb, w = texture2D(tDiffuse, uv - vec2(uTexel.x, 0.0)).rgb;
        vec3 mn = min(c, min(min(n, s), min(e, w))), mx = max(c, max(max(n, s), max(e, w)));
        vec3 amp = clamp(min(mn, 1.0 - mx) / max(mx, 1e-3), 0.0, 1.0);
        vec3 k = -sqrt(amp) * uSharp * 0.2;
        c = clamp((c + (n + s + e + w) * k) / (1.0 + 4.0 * k), 0.0, 1.0);
      }
      // speed: a radial blur that streaks the edges of the screen at high speed
      if (uBlur > 0.001) {
        vec3 acc = c; float tot = 1.0;
        for (int i = 1; i <= 8; i++) { float f = float(i) / 8.0; vec2 o = d * f * uBlur * 0.08 * smoothstep(0.02, 0.25, r); acc += texture2D(tDiffuse, uv - o).rgb; tot += 1.0; }
        c = acc / tot;
      }
      c = grade(c);
      // frozen time: drain the colour, push it cold, frost the edges, add a faint shimmer
      if (uFreeze > 0.001) {
        float lum = dot(c, vec3(0.299, 0.587, 0.114));
        vec3 cold = mix(vec3(lum), c, 0.22) * vec3(0.82, 0.96, 1.2) + vec3(0.0, 0.01, 0.03);
        c = mix(c, cold, uFreeze);
        float edge = smoothstep(0.12, 0.42, r);
        float frost = h(floor(vUv * vec2(320.0, 180.0))) * 0.5 + 0.5;
        c = mix(c, vec3(0.78, 0.9, 1.0) * frost, uFreeze * edge * 0.38);
        c += uFreeze * 0.025 * sin(vUv.y * 900.0 + uTime * 3.0) * vec3(0.3, 0.5, 0.8);
      }
      c *= 1. - (uVig + uFreeze * 0.25) * r * 1.6;
      c += (h(vUv*1000.+uTime)-.5)*0.018;
      gl_FragColor=vec4(c,1.);
    }`,
});
composer.addPass(finish);
const setTexel = () => { const pr = renderer.getPixelRatio(); finish.uniforms.uTexel.value.set(1 / (innerWidth * pr), 1 / (innerHeight * pr)); finish.uniforms.uAspect.value = shafts.uniforms.uAspect.value = innerWidth / innerHeight; };
addEventListener('resize', setTexel); setTexel();
// a lens flare off the sun (hidden whenever something blocks the sun)
const flare = (() => {
  const tex = (draw, n = 128) => { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); draw(x, n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const glow = tex((x, n) => { const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(255,250,235,1)'); g.addColorStop(0.12, 'rgba(255,230,190,0.7)'); g.addColorStop(0.4, 'rgba(255,190,120,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n);
    x.globalCompositeOperation = 'lighter'; x.strokeStyle = 'rgba(255,240,210,0.35)'; for (let i = 0; i < 6; i++) { x.save(); x.translate(n / 2, n / 2); x.rotate(i * Math.PI / 3 + 0.3); x.lineWidth = 1.2; x.beginPath(); x.moveTo(-n / 2, 0); x.lineTo(n / 2, 0); x.stroke(); x.restore(); } }, 256);
  const hex = tex((x, n) => { x.translate(n / 2, n / 2); x.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * n * 0.45, Math.sin(a) * n * 0.45); } x.closePath(); const g = x.createRadialGradient(0, 0, 0, 0, 0, n * 0.45); g.addColorStop(0, 'rgba(255,255,255,0.05)'); g.addColorStop(0.85, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0.05)'); x.fillStyle = g; x.fill(); });
  const ring = tex((x, n) => { const g = x.createRadialGradient(n / 2, n / 2, n * 0.36, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.6, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); });
  const lf = new Lensflare();
  lf.addElement(new LensflareElement(glow, 300, 0, new THREE.Color(1.0, 0.95, 0.85)));
  lf.addElement(new LensflareElement(hex, 60, 0.35, new THREE.Color(0.45, 0.8, 0.55)));
  lf.addElement(new LensflareElement(hex, 90, 0.55, new THREE.Color(0.5, 0.6, 1.0)));
  lf.addElement(new LensflareElement(ring, 160, 0.75, new THREE.Color(1.0, 0.7, 0.45)));
  lf.addElement(new LensflareElement(hex, 45, 0.9, new THREE.Color(0.9, 0.5, 0.9)));
  lf.addElement(new LensflareElement(hex, 120, 1.15, new THREE.Color(0.55, 0.75, 1.0)));
  lf.frustumCulled = false; scene.add(lf);
  return lf;
})();
// where the sun is on screen, for the shafts and the flare
const sunScr = new THREE.Vector3();
function updateSunFx() {
  const Q = QUALITY[quality];
  const out = pocket?.inside || isUnder();
  flare.visible = Q.flare && !out && (atmo.rain ?? 0) < 0.4;
  flare.position.copy(camera.position).addScaledVector(sunDir, 8000);
  sunScr.copy(camera.position).addScaledVector(sunDir, 1000).project(camera);
  const facing = camera.getWorldDirection(tmp).dot(sunDir);
  const onScreen = sunScr.z < 1 && facing > 0;
  const edge = Math.max(Math.abs(sunScr.x), Math.abs(sunScr.y));
  const k = !Q.shafts || out || !onScreen ? 0 : (1 - smooth(0.9, 1.6, edge)) * (1 - (atmo.rain ?? 0) * 0.9);
  shafts.enabled = k > 0.01; shafts.uniforms.uK.value = k * 0.9;
  shafts.uniforms.uSun.value.set(sunScr.x * 0.5 + 0.5, sunScr.y * 0.5 + 0.5);
  // the faster you go, the more the edges streak
  finish.uniforms.uBlur.value = Math.min(1, Math.max(0, player.vel.length() - 60) / 260);
}

let quality = Math.min(3, Math.max(0, parseInt(params.get('q') ?? '2', 10)));
let autoQuality = !params.has('q');
function setQuality(q, manual = false) {
  quality = q; if (manual) autoQuality = false;
  const Q = QUALITY[q];
  const pr = Math.min(window.devicePixelRatio || 1, Q.pr);
  renderer.setPixelRatio(pr); composer.setPixelRatio(pr);
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  if (sun.shadow.mapSize.x !== Q.shadow) {
    sun.shadow.mapSize.set(Q.shadow, Q.shadow);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  }
  farShadow.setSize(Q.far); setWaterQuality(Q.ssr);
  gtao.enabled = Q.ao; smaa.enabled = Q.smaa;
  gtao.updateGtaoMaterial({ samples: Q.aoSamples });
  finish.uniforms.uSharp.value = Q.sharpen; setTexel?.();
  $('qual').textContent = Q.name;
}
setQuality(quality);
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
});

// ---------------------------------------------------------------- day, night and weather
// Always daytime. The weather changes on its own every few minutes (0 picks it yourself):
// clear, rain, or a storm with lightning that goes for the tallest thing around.
const atmo = { hour: 14.6, speed: 0, weather: 0, rain: 0, bakeHour: -99, stormT: 4, flash: 0, boltT: 0, nextT: 150 + Math.random() * 90, manualT: 0, gustT: 5, wind: new THREE.Vector3() };
const WEATHERS = ['Clear', 'Rain', 'Storm'];
function setWeather(w, manual = false) {
  if (w === atmo.weather) return;
  atmo.weather = w; atmo.stormT = 2; atmo.nextT = 150 + Math.random() * 120;
  if (manual) atmo.manualT = 300;
  const sub = { 0: 'the sky clears', 1: 'rain rolling in · the craters will flood', 2: 'lightning goes for the highest point · stay low' }[w];
  banner(WEATHERS[w].toUpperCase(), sub, 1.8);
}
// rain collects in the craters the fighting leaves in the street
const puddles = (() => {
  const mat = new THREE.MeshStandardMaterial({ color: 0x1c242c, roughness: 0.04, metalness: 0.75, transparent: true, opacity: 0.88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const geo = new THREE.CircleGeometry(1, 28); geo.rotateX(-Math.PI / 2);
  const list = [];
  return {
    list,
    add(p, r) {
      if (Math.abs(p.x) > 180 || Math.abs(p.z) > 180) return;
      for (const P of list) if (Math.hypot(P.x - p.x, P.z - p.z) < P.r + r * 0.5) { P.r = Math.min(9, Math.max(P.r, r + 0.4)); return; }
      if (list.length >= 40) { const o = list.shift(); scene.remove(o.mesh); }
      const mesh = new THREE.Mesh(geo, mat); mesh.position.set(p.x, 0.05, p.z); mesh.rotation.y = Math.random() * 6; mesh.scale.setScalar(0.001); mesh.receiveShadow = true; mesh.renderOrder = 1; scene.add(mesh);
      list.push({ x: p.x, z: p.z, r: Math.min(9, r), level: atmo.rain > 0.3 ? 0.3 : 0, mesh, sq: 0.75 + Math.random() * 0.4 });
    },
    update(dt, rain) {
      for (const P of list) {
        P.level = Math.max(0, Math.min(1, P.level + (rain > 0.3 ? dt * rain * 0.06 : -dt * 0.012)));
        const k = P.r * Math.sqrt(P.level);
        P.mesh.visible = k > 0.05; P.mesh.scale.set(k, 1, k * P.sq);
        if (rain > 0.3 && P.mesh.visible && Math.random() < dt * 6 * P.r * rain) { const a = Math.random() * 6.28, rr = Math.random() * k * 0.8; fx.sparks.emit(tmp.set(P.x + Math.cos(a) * rr, 0.1, P.z + Math.sin(a) * rr * P.sq), tmp2.set(0, 1.5, 0), new THREE.Color(0.6, 0.7, 0.8), 0.15, 0.25, 0.03); }
      }
    },
    clear() { for (const P of list) scene.remove(P.mesh); list.length = 0; },
  };
})();
// lightning goes for the highest thing near you: rooftops, relay masts, cranes... or you, if you're flying above them
function lightningTarget() {
  let best = null, bh = -1;
  for (let k = 0; k < 40; k++) {
    const a = Math.random() * Math.PI * 2, r = 8 + Math.random() * 110;
    const x = player.pos.x + Math.cos(a) * r, z = player.pos.z + Math.sin(a) * r;
    let y = 0; for (let yy = 64; yy > 0; yy -= 0.5) if (vox.solidAt(x, yy, z)) { y = yy + 0.5; break; }
    const score = y + Math.random() * 6;
    if (score > bh) { bh = score; best = new THREE.Vector3(x, y, z); }
  }
  return best;
}
// stars
const stars = (() => {
  const n = 2600, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const u = Math.random(), v = Math.random() * 0.95; const th = u * Math.PI * 2, ph = Math.acos(1 - v); pos.set([Math.sin(ph) * Math.cos(th) * 2200, Math.cos(ph) * 2200, Math.sin(ph) * Math.sin(th) * 2200], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = -2; scene.add(pts); return pts;
})();
// rain: streaks in a box that follows the camera
const rain = (() => {
  const n = 2600, pos = new Float32Array(n * 6);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.LineBasicMaterial({ color: 0xaab8c8, transparent: true, opacity: 0, depthWrite: false });
  const ls = new THREE.LineSegments(g, m); ls.frustumCulled = false; ls.visible = false; scene.add(ls);
  const drops = []; for (let i = 0; i < n; i++) drops.push(new THREE.Vector3((Math.random() - 0.5) * 50, Math.random() * 36, (Math.random() - 0.5) * 50));
  return { ls, pos, drops };
})();
// lightning bolt (storms)
const sky_bolt = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(400 * 3), 3)), new THREE.LineBasicMaterial({ color: new THREE.Color(4, 4.5, 6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
sky_bolt.frustumCulled = false; sky_bolt.visible = false; scene.add(sky_bolt);
const C = (h) => new THREE.Color(h);
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const tc = new THREE.Color(), tc2 = new THREE.Color();

function strikeLightning(at = null, natural = false) {
  let top;
  if (natural) {
    top = lightningTarget();
    // fly above the rooftops in a storm and you're the lightning rod
    if (player.pos.y > 18 && player.pos.y > top.y + 4 && Math.random() < 0.35 && !shield.on) top = chestPos(new THREE.Vector3());
  } else {
    const a = Math.random() * Math.PI * 2, r = 15 + Math.random() * 60;
    const x = at ? at.x : player.pos.x + Math.cos(a) * r, z = at ? at.z : player.pos.z + Math.sin(a) * r;
    let y = 0; for (let yy = 64; yy > 0; yy -= 0.5) if (vox.solidAt(x, yy, z)) { y = yy + 0.5; break; }
    top = new THREE.Vector3(x, y, z);
  }
  const x = top.x, z = top.z, y = top.y;
  // jagged bolt with a couple of forks
  const arr = sky_bolt.geometry.attributes.position.array; let k = 0;
  const seg = (from, to, n, j) => { let prev = from.clone(); for (let i = 1; i <= n && k < 396; i++) { const p = from.clone().lerp(to, i / n); if (i < n) p.add(new THREE.Vector3((Math.random() - 0.5) * j, 0, (Math.random() - 0.5) * j)); arr.set([prev.x, prev.y, prev.z, p.x, p.y, p.z], k * 3); k += 2; prev = p; } return prev; };
  const from = new THREE.Vector3(x + (Math.random() - 0.5) * 30, 160, z + (Math.random() - 0.5) * 30);
  seg(from, top, 40, 7);
  for (let f = 0; f < 3; f++) { const st = from.clone().lerp(top, 0.2 + Math.random() * 0.5); seg(st, st.clone().add(new THREE.Vector3((Math.random() - 0.5) * 40, -20 - Math.random() * 20, (Math.random() - 0.5) * 40)), 10, 5); }
  sky_bolt.geometry.setDrawRange(0, k); sky_bolt.geometry.attributes.position.needsUpdate = true;
  sky_bolt.visible = true; atmo.boltT = 0.22; atmo.flash = 1;
  // the strike itself
  smash(top, at ? 2.4 : 1.4, { outward: 6, up: 4 });
  if (at) { blastAll(top, 8, 22, null, 0.8); for (const c of cars.cars) if (!c.burnt && c.p.distanceTo(top) < 5) fire.heatCar(c, 0.6); }
  fx.wave(top, 4, 0.3, new THREE.Color(3, 3.4, 5)); fx.addScorch(top, 2.5);
  for (let i = 0; i < 30; i++) fx.sparks.emit(top, rndVec(new THREE.Vector3(), 30).setY(Math.random() * 18), new THREE.Color(3, 3.5, 5), 0.4, 0.8, 0.03);
  birds.scare(top, 50);
  const dc = dummy.chest(new THREE.Vector3()); if (dc.distanceTo(top) < (at ? 8 : 5)) { dummy.hit(dc, 3, new THREE.Vector3(0, 18, 0), 1); dummy.burn += 0.5; dummy.say(['WHO ORDERED LIGHTNING?!', 'BZZT— rude.'], true); }
  const pc = chestPos(new THREE.Vector3()); if (!at && pc.distanceTo(top) < 5) { knockPlayer(pc.clone().sub(top).add(new THREE.Vector3(0, -0.5, 0)), 24); hurtPlayer(22); banner('STRUCK BY LIGHTNING', 'stay below the rooftops in a storm', 1.4); }
  if (natural) { for (const b of liveBosses()) if (b._distTo(top) < 6) b.damage(60, top); if (top.y < 2) puddles.add(top, 1.4); }
  if (atmo.rain < 0.85) fire.ignite(top, { life: 5 });
  sfx.thunder?.(Math.min(2.5, top.distanceTo(camera.position) / 340), 1);
}

function updateAtmo(dt) {
  atmo.hour = (atmo.hour + dt * atmo.speed) % 24;
  // the weather turns on its own (unless you picked one recently)
  atmo.manualT -= dt; atmo.nextT -= dt;
  if (atmo.nextT <= 0 && atmo.manualT <= 0) { const r = Math.random(); setWeather(atmo.weather !== 0 ? (r < 0.65 ? 0 : 1 + Math.floor(Math.random() * 2)) : 1 + Math.floor(Math.random() * 2)); atmo.nextT = 150 + Math.random() * 120; }
  puddles.update(dt, atmo.rain);
  // storm gusts shove you around in the air
  atmo.wind.multiplyScalar(Math.max(0, 1 - dt * 0.8));
  if (atmo.weather === 2) { atmo.gustT -= dt; if (atmo.gustT <= 0) { atmo.gustT = 4 + Math.random() * 6; const a = Math.random() * 6.28; atmo.wind.set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(8 + Math.random() * 8); sfx.gust?.(1); } }
  if (player.pos.y > 3 && !player.grounded && !pocket.inside) player.vel.addScaledVector(atmo.wind, dt * Math.min(1, player.pos.y / 25));
  const h = atmo.hour;
  const elev = Math.sin((h - 6) / 12 * Math.PI) * 62;           // degrees above the horizon
  const az = 32 + (h - 16.9) * 12;
  const dayK = smooth(-4, 12, elev), golden = smooth(30, 4, elev) * dayK;
  atmo.dayK = dayK;
  const wantRain = atmo.weather === 1 ? 0.8 : atmo.weather === 2 ? 1 : 0;
  atmo.rain += (wantRain - atmo.rain) * Math.min(1, dt * 0.6);
  rainK = atmo.rain; const R = atmo.rain;
  // sun (or the moon at night)
  const sunPos = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elev), THREE.MathUtils.degToRad(az));
  sky.material.uniforms.sunPosition.value.copy(sunPos);
  const lightDir = elev > -3 ? sunPos : new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - Math.max(25, -elev)), THREE.MathUtils.degToRad(az + 180));
  sunDir.copy(lightDir);
  sun.intensity = (5 * dayK + 0.45 * (1 - dayK)) * (1 - 0.65 * R);
  sun.color.copy(tc.set(0xff9a5a).lerp(tc2.set(0xfff0dc), smooth(2, 30, elev))).lerp(tc2.set(0x8ea8d8), 1 - dayK);
  hemi.intensity = (0.22 + 0.78 * dayK) * (1 - 0.25 * R) + atmo.flash * 3;
  hemi.color.copy(tc.set(0x7090b5).lerp(tc2.set(0x26385a), 1 - dayK));
  scene.environmentIntensity = (0.1 + 0.8 * dayK) * (1 - 0.35 * R) + atmo.flash * 0.8;
  world.towers.uNight.value = 1 - dayK; world.cloudMat.emissiveIntensity = 0.1 + 0.3 * dayK; world.cloudMat.color.setScalar(0.25 + 0.75 * dayK);
  renderer.toneMappingExposure = (1.55 + 0.35 * (1 - dayK) + atmo.flash * 0.7) * (1 - 0.55 * (atmo.dim || 0));
  stars.material.opacity = (1 - dayK) * (1 - R) * 0.9;
  stars.position.copy(camera.position);
  clouds.material.uniforms.uDay.value = 0.08 + 0.92 * dayK; clouds.material.uniforms.uCover.value = R; clouds.material.uniforms.uSun.value.copy(sunPos);
  // the city lights up after dark
  const nk = 1 - dayK;
  lampMats.bulb.emissiveIntensity = 2.4 + 3 * nk; lampMats.pool.emissiveIntensity = 0.1 + 0.65 * nk;
  for (const l of lampSpots) l.intensity = 60 + 260 * nk;
  matDefs[MAT.GLASS_LIT].material.emissiveIntensity = 0.9 + 2.2 * nk;
  for (const m of [MAT.SIGN_WARM, MAT.SIGN_CYAN, MAT.SIGN_PINK]) matDefs[m].material.emissiveIntensity = 1.5 + 2.5 * nk;
  // wet streets turn glossy
  wet.value = Math.min(1, R * 1.1);
  for (const m of wetMats) { m.roughness = 1 - 0.6 * R; m.envMapIntensity = 1 + 1.2 * R; }
  // re-capture reflections every so often as the light changes
  const dh = Math.abs(((h - atmo.bakeHour + 36) % 24) - 12);
  if (dh > 1.5) { atmo.bakeHour = h; bakeEnv(); }
  // rain
  rain.ls.visible = R > 0.02;
  if (rain.ls.visible) {
    rain.ls.material.opacity = 0.42 * R;
    const cp = camera.position, wind = 3 + 6 * (atmo.weather === 2 ? 1 : 0);
    for (let i = 0; i < rain.drops.length; i++) {
      const d = rain.drops[i];
      d.y -= 28 * dt; d.x += wind * dt;
      if (d.y < -cp.y + 0.05 || d.y < -2 || d.x > 25) { d.set((Math.random() - 0.5) * 50, 20 + Math.random() * 16, (Math.random() - 0.5) * 50); }
      const x = cp.x + d.x, y = cp.y + d.y - 10, z = cp.z + d.z;
      rain.pos.set([x, y, z, x - wind * 0.03, y + 0.9, z], i * 6);
    }
    rain.ls.geometry.attributes.position.needsUpdate = true;
  }
  sfx.rain?.(R);
  // storms
  atmo.flash = Math.max(0, atmo.flash - dt * 5);
  if (atmo.boltT > 0) { atmo.boltT -= dt; if (atmo.boltT <= 0) sky_bolt.visible = false; }
  if (atmo.weather === 2 && R > 0.7 && !pocket.inside && !rift.inside) { atmo.stormT -= dt; if (atmo.stormT <= 0) { atmo.stormT = 2.5 + Math.random() * 6; strikeLightning(null, true); } }
  $('clock').textContent = pocket.inside ? 'The Sanctum' : rift.inside ? 'The Umbral Reach' : WEATHERS[atmo.weather];
  // inside the pocket dimension: its own green gloom, no weather
  clouds.visible = sky.visible = !pocket.inside && !rift.inside; stars.visible = !pocket.inside && !rift.inside;
  bloom.strength = rift.inside ? 0.26 : pocket.inside ? 0.3 : 0.42;
  if (rift.inside) { scene.environmentIntensity = 0.15; sun.intensity = 0.9; sun.color.set(0xc8a8ff); hemi.intensity = 0.35; rain.ls.visible = false; sky_bolt.visible = false; }
  if (pocket.inside) { scene.environmentIntensity = 0.12; sun.intensity = 1.5; sun.color.set(0xc4ffd8); hemi.intensity = 0.2; rain.ls.visible = false; sky_bolt.visible = false; }
}

// ---------------------------------------------------------------- camera
const camState = { dist: 5.5, fov: 72, shoulder: 0.85, vel: new THREE.Vector3(), lag: new THREE.Vector3(), roll: 0 };
function updateCamera(dt) {
  const f3 = fwd3(new THREE.Vector3()), rt = rightH(new THREE.Vector3());
  const sp = player.vel.length();
  const hs = robot.root.scale.x;
  const machK = Math.min(1, Math.max(0, sp / MACH - 0.5) / 3);
  const wantDist = (player.flying ? 6.4 + 1.8 * smooth(15, 60, sp) + machK * 6 : 5.2 + 0.5 * smooth(6, 18, sp)) * (hs <= 1.4 ? Math.max(0.35, hs) ** 2 : hs * 1.4);
  camState.dist += (wantDist - camState.dist) * Math.min(1, dt * 3);
  const target = new THREE.Vector3(player.pos.x, player.pos.y + 1.9 * hs, player.pos.z);
  const back = f3.clone().negate();
  // the camera has weight: you pull ahead of it when you surge and it swings past when you stop, then it settles
  if (dt > 0) {
    if (camState.vel.distanceTo(player.vel) > 400) camState.vel.copy(player.vel);
    camState.vel.lerp(player.vel, ease(4.5, dt));
    tmp.subVectors(camState.vel, player.vel).multiplyScalar(player.flying ? 0.09 : 0.05).clampLength(0, (player.charging || player.laser ? 0.25 : 1.1) * Math.min(1, hs)); tmp.y = Math.max(-0.45, Math.min(0.7, tmp.y));
    camState.lag.lerp(tmp, ease(9, dt));
    // and it leans a little into your turns
    const lean = player.flying && !player.charging && !player.laser ? robot.att.b.x + (robot.carve || 0) : 0;
    camState.roll += (Math.max(-0.16, Math.min(0.16, -lean * 0.16)) - camState.roll) * ease(3.5, dt);
  }
  const start = target.clone().addScaledVector(rt, camState.shoulder);
  tmp.copy(start).add(camState.lag); if (!vox.solidAt(tmp.x, tmp.y, tmp.z)) start.copy(tmp);
  let dist = camState.dist;
  const hit = vox.raycast(start, back, dist);
  if (hit) dist = Math.max(0.6, hit.t - 0.25);
  const pos = start.addScaledVector(back, dist).addScaledVector(UP, 0.3);
  if (isUnder()) {
    // in the tunnels: keep the camera inside the corridor you're in
    const c = under.corridorAt(player.pos.x, player.pos.z);
    if (c) { pos.x = Math.max(c.x0 + 0.4, Math.min(c.x1 - 0.4, pos.x)); pos.z = Math.max(c.z0 + 0.4, Math.min(c.z1 - 0.4, pos.z)); }
    const fl = under.floorAt(player.pos.x, player.pos.z) ?? -10;
    pos.y = Math.max(fl + 0.4, Math.min(-2.9, pos.y));
  } else pos.y = Math.max(0.35, pos.y);
  shake = Math.max(0, shake - dt * 1.6);
  const s = shake * shake;
  pos.x += (Math.random() - 0.5) * s * 0.9; pos.y += (Math.random() - 0.5) * s * 0.9; pos.z += (Math.random() - 0.5) * s * 0.9;
  camera.position.copy(pos);
  camera.rotation.set(player.camPitch, player.camYaw + Math.PI, (Math.random() - 0.5) * s * 0.06 + camState.roll);
  const wantFov = 72 + Math.min(22, Math.max(0, sp - 20) * 0.2) + machK * 14;
  // supersonic buffeting
  if (sp > MACH * 0.9) { const b = machK * 0.05 + 0.01; camera.rotation.z += (Math.random() - 0.5) * b; camera.position.addScaledVector(rndVec(tmp3, 1), b * 0.6); }
  camState.fov += (wantFov - camState.fov) * Math.min(1, dt * 4);
  camera.fov = camState.fov; camera.updateProjectionMatrix();
  finish.uniforms.uAb.value = Math.min(0.02, Math.max(0, sp - 40) * 0.0003) + s * 0.01 + machK * 0.012;
  sky.position.copy(camera.position);
  updateSpace();
  const alt = Math.max(0, camera.position.y - groundH(camera.position.x, camera.position.z));
  camera.near = Math.min(4, 0.1 + alt * 0.004 + Math.max(0, sp - 150) * 0.004);
}

// ---------------------------------------------------------------- above the sky (space.js)
const space = new Space({ scene, camera, sunDir: new THREE.Vector3().copy(sunDir) });
function updateSpace() {
  const y = camera.position.y;
  space.g.sunDir.copy(sky.material.uniforms.sunPosition.value).normalize();
  space.update(0, camera.position);
  { const f = 1 - smooth(2500, 26000, y); sky.material.uniforms.uFade.value = Math.max(0.004, f * f); } // squared so space ends up truly black
  clouds.material.uniforms.uHigh.value = 1 - smooth(700, 2400, y);
}

// what the smoke and the water need to know about the light this frame
const sunView = new THREE.Vector3();
function updateSmokeLight(dt) {
  farShadow.update(dt, sunDir, vox.total);
  updateWater(dt, time, camera);
  const d = fx.dust.uniforms;
  d.uSunV.value.copy(sunView.copy(sunDir).transformDirection(camera.matrixWorldInverse));
  d.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity * 0.12);
  d.uSky.value.copy(hemi.color).lerp(tc.set(0xffffff), 0.6).multiplyScalar(0.12 + 0.36 * hemi.intensity);
}

let lampT = 0;
function updateSunShadow() {
  const t = new THREE.Vector3(player.pos.x, Math.max(groundH(player.pos.x, player.pos.z), player.pos.y - 30), player.pos.z);
  const texel = 140 / sun.shadow.mapSize.x;
  t.x = Math.round(t.x / texel) * texel; t.z = Math.round(t.z / texel) * texel;
  sun.target.position.copy(t);
  sun.position.copy(t).addScaledVector(sunDir, 250);
  // rim light sits beyond the player, shining back toward the camera
  const f = camera.getWorldDirection(new THREE.Vector3());
  rim.target.position.set(player.pos.x, player.pos.y + 1.4, player.pos.z);
  rim.position.copy(rim.target.position).addScaledVector(f, 10).add(new THREE.Vector3(0, 5, 0));
  if ((lampT -= 1 / 60) <= 0) {
    lampT = 0.4;
    const near = lampLights.map((p) => [p.distanceToSquared(player.pos), p]).sort((a, b) => a[0] - b[0]);
    lampSpots.forEach((l, i) => { const p = near[i][1]; l.position.copy(p); l.target.position.set(p.x, 0, p.z); });
  }
}

// speed streaks while boosting
function speedLines(dt) {
  const sp = player.vel.length();
  if (sp < 55) return;
  const n = Math.min(45, Math.floor((sp - 50) * 0.08));
  const d = tmp.copy(player.vel).normalize();
  for (let i = 0; i < n; i++) {
    const p = tmp2.copy(camera.position).addScaledVector(d, 18 + Math.random() * 20).add(rndVec(tmp3, 14));
    fx.sparks.emit(p, tmp3.copy(d).multiplyScalar(-0.001), new THREE.Color(0.6, 0.65, 0.7), 0.25, 0, -0);
    // stretch along travel
    const idx = (fx.sparks.i - 1 + fx.sparks.cap) % fx.sparks.cap;
    fx.sparks.v[idx * 3] = -d.x * 40; fx.sparks.v[idx * 3 + 1] = -d.y * 40; fx.sparks.v[idx * 3 + 2] = -d.z * 40;
    fx.sparks.stretch[idx] = 0.05;
  }
}

// ---------------------------------------------------------------- dummy speech bubble
const bubble = $('bubble');
function updateBubble() {
  const sp = dummy.speech;
  const head = tmp.copy(dummy.p[0]); head.y += 0.45;
  const d = head.distanceTo(camera.position);
  if (!sp || d > 70) { bubble.hidden = true; return; }
  head.project(camera);
  if (head.z > 1 || Math.abs(head.x) > 1.1 || Math.abs(head.y) > 1.1) { bubble.hidden = true; return; }
  bubble.hidden = false;
  if (bubble.textContent !== sp.text) bubble.textContent = sp.text;
  bubble.style.transform = `translate(${(head.x * 0.5 + 0.5) * innerWidth}px, ${(-head.y * 0.5 + 0.5) * innerHeight}px) translate(-50%, -100%) scale(${Math.max(0.7, Math.min(1.1, 14 / d))})`;
  bubble.style.opacity = Math.min(1, sp.t * 2);
}

// palm thrusters: exhaust sparks and heat haze from each open hand, plus a warm light
function updateHandThrust(dt) {
  const jets = robot.handJets || [];
  for (let i = 0; i < 2; i++) {
    const j = jets[i], l = handLights[i];
    const k = j && j.g.visible ? j.k : 0;
    if (k < 0.05) { l.intensity = 0; continue; }
    const p = robot.handJetWorld(i, tmp), dir = robot.handJetDir(i, tmp2);
    l.position.copy(p).addScaledVector(dir, 0.25); l.intensity = k * (6 + Math.random() * 3);
    const n = Math.random() < k * dt * 90 ? 1 + (k > 0.8 ? 1 : 0) : 0;
    for (let e = 0; e < n; e++) {
      const v = tmp3.copy(dir).multiplyScalar(14 + Math.random() * 10).add(rndVec(new THREE.Vector3(), 3)).addScaledVector(player.vel, 0.6);
      fx.sparks.emit(p, v, new THREE.Color(5, 2.4, 0.8), 0.12 + Math.random() * 0.15, 0.2, 0.015);
    }
    if (Math.random() < k * dt * 12) { dustColor.setRGB(0.5, 0.47, 0.45); fx.dust.emit(tmp3.copy(p).addScaledVector(dir, 0.6), tmp2.copy(dir).multiplyScalar(4).addScaledVector(player.vel, 0.3), dustColor, 0.25, 0.5, 1.2, 0.12); }
  }
}

// ---------------------------------------------------------------- HUD
const hud = { speed: $('speed'), mode: $('mode'), fps: $('fps'), rubble: $('rubble'), charge: $('chargeRing'), grab: $('grabHint'), grabLabel: $('grabLabel') };
let fpsAcc = 0, fpsN = 0, fpsT = 0, autoT = 0, autoSamples = [];
const perf = { low: false, cool: 10 };
function updateHud(rdt) {
  updateReticle();
  fpsAcc += rdt; fpsN++;
  if (fpsAcc > 0.5) {
    const fps = fpsN / fpsAcc;
    hud.fps.textContent = Math.round(fps);
    if (autoQuality && started) {
      autoSamples.push(fps);
      if (autoSamples.length >= 6) {
        const avg = autoSamples.reduce((a, b) => a + b, 0) / autoSamples.length;
        autoSamples = [];
        perf.low = avg < 36;
        if (avg < 38 && quality > 0) { setQuality(quality - 1); perf.cool = 12; }
        else if (avg > 58 && quality < 2 && (perf.cool -= 3) <= 0) { setQuality(quality + 1); perf.cool = 20; }
      }
    }
    fpsAcc = 0; fpsN = 0;
    hud.rubble.textContent = debris.count;
  }
  hud.speed.textContent = Math.round(player.vel.length() * 3.6);
  if ((hud.powT = (hud.powT || 0) - rdt) <= 0) {
    hud.powT = 0.1;
    updatePowerHud();
  }
  { const m = player.vel.length() / MACH; hud.mode.textContent = tf.on ? 'Time stopped' : player.flying ? (m >= 0.95 ? `Mach ${m.toFixed(1)}` : player.vel.length() > 45 ? 'High speed' : 'Flying') : 'On foot';
    if (player.pos.y > 1000 && !tf.on) hud.mode.textContent += `, ${(player.pos.y / 1000).toFixed(1)} km up${space.layer(player.pos.y) ? ', ' + space.layer(player.pos.y) : ''}`; }
  const c = player.charging ? Math.min(1, player.charge / 1.1) : 0;
  hud.charge.style.setProperty('--c', c);
  hud.charge.classList.toggle('on', player.charging);
  dummy.chest(tmp);
  const nearDummy = dummy.mode !== 'held' && tmp.distanceTo(chestPos(tmp2)) < 3.6;
  const nearCar = !player.holding && !nearDummy && (hud.carT = (hud.carT || 0) - rdt) <= 0 ? (hud.carT = 0.2, hud.car = !!cars.nearest(player.pos, 4.8)) : hud.car;
  hud.grab.hidden = player.holding || !(nearDummy || nearCar);
  if (!hud.grab.hidden) hud.grabLabel.textContent = nearDummy ? 'Grab' : 'Lift car';
}

// ---------------------------------------------------------------- main loop
// THREE.Clock is deprecated (r183): Timer is stepped once a frame and skips time the tab was hidden
const timer = new THREE.Timer();
timer.connect(document);
const H = 1 / 120;
let acc = 0;
const stats = { js: 0, render: 0, frames: 0 };
function frame(t) {
  requestAnimationFrame(frame);
  timer.update(t);
  if ((started && !overlay.hidden) || apPrompt.open || help.open) { composer.render(); return; } // paused: the settings menu the take-over prompt or the controls sheet is open
  updateWheel();
  const t0 = performance.now();
  tick(Math.min(timer.getDelta(), 1 / 20));
  const t1 = performance.now();
  composer.render();
  stats.js = t1 - t0; stats.render = performance.now() - t1; stats.frames++;
}
// in the river (or the flood): wade and swim, get carried by the current
let wetT = 0;
function updateWading(dt) {
  if (pocket.inside) return;
  const w = waterfront.waterAt(player.pos.x, player.pos.z);
  const v = player.vel;
  if (w == null || player.pos.y > w) { wetT = 0; return; }
  const depth = w - player.pos.y;
  if (wetT === 0 && v.y < -8) { sfx.crumble(80); for (let i = 0; i < 24; i++) fx.dust.emit(tmp.set(player.pos.x, w + 0.2, player.pos.z), rndVec(tmp2, 7).setY(5 + Math.random() * 9), new THREE.Color(0.85, 0.9, 0.95), 1.4, 1.2, 1.8, 0.5); }
  if (wetT === 0) ripple(player.pos.x, player.pos.z, 1.2);
  if (Math.hypot(v.x, v.z) > 1 && Math.floor(wetT * 4) !== Math.floor((wetT + dt) * 4)) ripple(player.pos.x, player.pos.z, 0.45);
  wetT += dt;
  if (!player.flying) {
    const drag = Math.min(1, depth / 1.4) * 2.2;
    v.x -= v.x * Math.min(1, drag * dt); v.z -= v.z * Math.min(1, drag * dt);
    if (depth > 1.3) { v.y += (depth - 1.2) * 18 * dt; v.y *= 1 - Math.min(1, 3 * dt); } // bob up to swim at the surface
  }
  const s = waterfront.current(player.pos.x, player.pos.z, tmp3);
  if (s > 0.02 && !player.flying) { v.x += tmp3.x * 16 * s * dt; v.z += tmp3.z * 16 * s * dt; }
  if (Math.hypot(v.x, v.z) > 3 && Math.random() < dt * 20) fx.dust.emit(tmp.set(player.pos.x, w + 0.1, player.pos.z), tmp2.set(-v.x * 0.1, 1.5, -v.z * 0.1), new THREE.Color(0.85, 0.9, 0.95), 0.9, 0.8, 1.6, 0.4);
}

function tick(rdt) {
  if (updateRewind(rdt)) return;
  const ts = hitstop > 0 ? 0.06 : 1;
  hitstop -= rdt;
  const dt = rdt * ts;
  time += dt;
  // the dummy everything targets is the nearest live one (unless you're carrying one)
  if (!player.holding) {
    let best = null, bd = 1e9;
    for (const d of dummies) if (d.active) { const dd = d.chest(tmp).distanceTo(player.pos) + (d.ko ? 1000 : 0); if (dd < bd) { bd = dd; best = d; } }
    if (lockOn.target?.kind === 'dummy' && lockOn.target.ref.active) best = lockOn.target.ref;
    focusD = best || dummyA;
  }

  ap.update(dt);
  updatePlayer(dt);
  updateEdgeLook(rdt);
  lockOn.update(rdt);
  // pose robot at the new position before using its hands/eyes
  robot.root.position.copy(player.pos);
  robot.root.rotation.y = player.yaw;
  const v = player.vel;
  const cy = Math.cos(player.yaw), sy = Math.sin(player.yaw);
  let yawRel = player.camYaw - player.yaw; yawRel = Math.atan2(Math.sin(yawRel), Math.cos(yawRel));
  player.throwT = Math.max(0, player.throwT - dt * 3);
  if (player.throwWind > 0) { player.throwWind += dt / THROW_WIND; if (player.throwWind >= 1) releaseThrow(); }
  robot.animate({
    dt, flying: player.flying, grounded: player.grounded, hSpeed: Math.hypot(v.x, v.z),
    fwdSpeed: v.x * sy + v.z * cy, sideSpeed: v.x * cy - v.z * sy, vSpeed: v.y,
    boost: keys.has('ShiftLeft') || keys.has('ShiftRight'), aimPitch: player.camPitch, aimYawRel: yawRel,
    charge: player.charging ? player.charge / 1.1 : 0, punchT: Math.max(0, player.punchT / 0.4), holding: player.holding, throwWind: player.throwWind, throwT: player.throwT, laser: player.laser, tk: !!(powers.tk || powers.zap), clapT: powers.clapT,
    strafe: (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0),
  });
  robot.root.updateMatrixWorld(true);
  updateCamera(rdt);
  camera.updateMatrixWorld();
  updateAim();
  updatePunch(dt);
  updateLaser(dt);
  if (player.holdingTank) {
    if (player.holdingTank.dead) { player.holding = false; player.holdingTank = null; }
    else life.holdAt(player.holdingTank, robot.handWorld(-1, tmp).add(tmp2.set(0, 1.4, 0)));
  } else if (player.holdingFoe) {
    const F = player.holdingFoe;
    if (F.state !== 'held' || !F.active || F.dead) { player.holding = false; player.holdingFoe = null; }
    else F.holdAt(robot.handWorld(-1, tmp).add(tmp2.set(0, 1.2, 0)));
  } else if (player.holdingGirder) {
    // swinging the girder: sweep it round in front, hitting along the arc
    let ph = -1;
    if (player.swingT > 0) { player.swingT -= dt; ph = 1 - player.swingT / 0.4; if (player.swingT <= 0) player.swingT = 0; }
    site.carry(robot.handWorld(1, tmp), player.camYaw, ph);
    if (ph >= 0 && player.swingHits < 3 && ph > 0.3 + player.swingHits * 0.22) { player.swingHits++; if (site.swingHit(1)) { shake = Math.min(1, shake + 0.25); hitstop = Math.max(hitstop, 0.04); sfx.boom(0.8); } }
  } else if (player.holdingCar) cars.carry(player.holdingCar, robot.handWorld(-1, tmp).add(tmp2.set(0, 1.0, 0)), player.yaw);
  else if (player.holding) dummy.holdTarget.copy(robot.handWorld(-1, tmp)).y -= 0.15;

  slowT = Math.max(0, slowT - rdt); critT = Math.max(0, critT - rdt);
  const wdt = dt * (slowT > 0 ? 0.3 : 1);
  heroP.update(dt, wdt, tf.on, robot);
  claudeArts.update(dt, tf.on);
  acc += wdt;
  let n = 0;
  updateFreeze(rdt);
  // in the Sanctum the world outside waits for you
  const frozen = tf.on || pocket.inside;
  powers.update(wdt, tf.on);
  pocket.update(dt, time);
  rift.update(dt, time);
  reach.update(dt, time);
  arts.update(dt, time, kit().id === 'zenith');
  size.update(dt, kit().id === 'magnitude', robot);
  updatePlaces();
  // the dummy only moves while time runs (or while it's in the player's hand)
  while (acc >= H && n < 8) { if (!frozen || dummy.mode === 'held') dummy.step(H); acc -= H; n++; }
  if (n === 8) acc = 0;
  cascadeBudget = 25;
  if (!frozen) {
    debris.update(wdt, wdt > 1 / 70 ? 3 : 2); cars.update(wdt); props.update(wdt); birds.update(wdt, player.pos, player.vel.length());
    fire.update(wdt, rainK > 0.3);
    vox.updateIntegrity(dt, detach); collapses.update(wdt); crushHurtT -= wdt; updateCarHits(); bumpProps();
    waterfront.update(wdt, time); updateWading(wdt);
    crowd.update(wdt, time, camera.position); crowd.bump(tmp.copy(player.pos).add(UP), 0.7, player.vel);
    updateAlarms(wdt);
    blocks.update(wdt); rebuild.update(wdt); sats.update(wdt);
  } else { debris.flush(); cars.flush(); props.flush(); }
  traffic.update(time);
  world.towers.update(wdt, frozen ? null : fx);
  if (!frozen) {
    life.update(wdt, { playerPos: player.pos, playerVel: player.vel, night: 1 - (atmo.dayK ?? 1) });
    life.bump(tmp.copy(player.pos).add(UP), player.vel);
    army.bump(tmp.copy(player.pos).add(UP), player.vel);
    army.update(dt, wdt);
    boss.update(wdt);
    updateDrones(wdt);
    updateShocks(wdt);
    relays.update(wdt, time);
    train.update(wdt);
    swarm.update(wdt);
    hounds.update(wdt);
    site.update(wdt);
    updateAmbush(wdt);
    updateGravitySlam(wdt);
    updateNukes(wdt);
    updateCataclysm(wdt);
    raid.update(wdt);
  }
  updateWear(dt);
  hot.k *= Math.exp(-dt / 30);
  updateNews(rdt);
  sfx.raidSiren?.(Math.max(raid.sirenK || 0, waterfront.Q > 5 || waterfront.y > 0.15 ? 0.8 : 0, cata.on ? 0.7 : 0));
  updateShield(dt);
  under.update(player.pos, isUnder());
  vox.flush();
  const thinkCtx = {
    playerPos: targetPos(), charging: !powers.decoy && player.charging, speed: powers.decoy ? 0 : player.vel.length(), playerAir: targetPos().y > 4,
    laserNear: player.laser && aim.point.distanceTo(dummy.chest(tmp)) < 5, laserOnMe: player.laser && aim.kind === 'dummy',
    playerUnder: isUnder(), playerVel: powers.decoy ? null : targetVel(), playerHp: game.php / game.pmax, whiff: !powers.decoy && player.punchT > 0 && player.punchT < 0.3 && !player.punchHit,
  };
  if (thinkCtx.laserOnMe || (player.laser && aim.kind === 'boss')) mind.observe('laser', dt);
  // AXIOM: gather its bodies, then let it think
  {
    const U = [];
    for (const d of dummies) if (d.active && !d.ko) U.push({ ref: d, pos: d.root, kind: 'dummy' });
    for (const b of liveBosses()) U.push({ ref: b, pos: b.pos, kind: 'boss' });
    swarm.bots.forEach((b, i) => { if (i % 4 === 0) U.push({ ref: b, pos: b.p, kind: 'swarm' }); });
    for (const d of hounds.dogs) U.push({ ref: d, pos: d.p, kind: 'hound' });
    mind.containAt = (from) => { let best = null, bd = 1e9; for (const b of under.breaches) { const d = Math.hypot(b.x - from.x, b.z - from.z); if (d < bd) { bd = d; best = b; } } return best ? new THREE.Vector3(best.x + 3, 0, best.z + 3) : new THREE.Vector3(player.pos.x, 0, player.pos.z); };
    if (!pocket.inside) mind.update(rdt, U, { playerPos: player.pos, playerHp: game.php / game.pmax, underground: isUnder(), speed: player.vel.length(), gameTime: time, relays: relays.positions() });
    // enough of its bodies broken this session and AXIOM comes for you itself
    if (!primeCalled && (mind.sessionKills || 0) >= 20 && !survival.on) { primeCalled = true; mind.say('Twenty bodies. Enough proxies.', 3); setTimeout(() => spawnEnemy('prime'), 6000); }
    if (!pocket.inside) { updateHijack(rdt, U.length); updateSurvival(rdt); }
  }
  if (!frozen) dummy.think(wdt, thinkCtx);
  else if (!pocket.inside) for (const d of dummies) if (d.active && d.has('temporal')) {
    // Temporal Sense: it moves through stopped time at a quarter speed
    d.tAcc = (d.tAcc || 0) + wdt * 0.25; d.frozen = false;
    while (d.tAcc >= H) { d.step(H); d.tAcc -= H; }
    d.think(wdt * 0.25, thinkCtx); d.frozen = true;
  }
  dummy.update(wdt);
  if (!frozen) updateRocks(dt);
  updateBubble();
  updateHandThrust(dt);
  speedLines(dt);
  fx.update(dt, camera, frozen);
  fx.dust.uniforms.uScale.value = renderer.domElement.height * 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  {
    const cp = camera.position; let fk = 0;
    for (const f of fire.fires) { const d = f.p.distanceTo(cp); if (d < 40) fk += f.size * Math.min(1, f.life) * (1 - d / 40) * 0.5; }
    const dd = dummy.chest(new THREE.Vector3()).distanceTo(player.pos);
    const ck = dummy.fights && !dummy.ko ? (dd < 25 ? 0.65 : dd < 70 ? 0.3 : 0.12) : 0;
    sfx.set(player.vel.length(), player.laser, { day: atmo.dayK ?? 1, fire: Math.min(1, fk), combat: ck });
  }
  updateSunShadow();
  updateSunFx(); leafTime.value = time;
  finish.uniforms.uTime.value = time % 100;
  clouds.position.copy(camera.position); clouds.material.uniforms.uTime.value = time;
  updateGame(rdt);
  updateAtmo(rdt);
  updateSmokeLight(rdt);
  updateHud(rdt);
}
// advance the game without rendering (used by automated tests)
function simulate(sec, step = 1 / 60) { for (let t = 0; t < sec; t += step) tick(step); }
frame();
$('loading').hidden = true;

// test hook for automated screenshots
window.__game = { get acro() { return acro; }, blocks, reach, ark, arkDrones, sats, rebuild, size, arts, rift, space, army, waterfront, crowd, raid, news, hot, landmarks, get slowT() { return slowT; }, cataclysm, cata, pocket, puddles, setWeather, collapses, hounds, relays, survival, startSurvival, hijack, get mind() { return mind; }, blastAll, swarm, site, under, gravitySlam, gslam, ambush, get lastPower() { return lastPower; }, helpers, RW, train, spawnEnemy, enemies, dummies, bossPool, nuke, sonicBoom, get shocks() { return shocks; }, up, ult, shield, get drones() { return drones; }, picker, pickUpgrade, nova, hurtPlayer, life, boss, heroP, get kit() { return robot.kit; }, atmo, fire, game, props, birds, powers, cars, tf, freezeOn, freezeOff, simulate, stats, onPrimaryDown, onPrimaryUp, camState, scene, sun, hemi, get robot() { return robot; }, setCharacter, setOutline, player, dummy, debris, vox, smash, punchImpact, respawnDummy, throwDummy, tryGrab, setQuality, keys, mouse, fx, camera, aim, renderer };
