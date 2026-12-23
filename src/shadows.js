// TOWN SHADOWS: the sun's sharp shadow map only follows the player, 70 m each way. A second, wider map covers
// the whole town and the waterfront, so distant towers, the bridge and the far streets are shaded too.
// The town is over a million blocks, so the wide map is only redrawn when blocks have gone (or come back), and
// it only holds things that stand still. Between redraws it costs one texture lookup.
//
// It hangs off a second directional light that gives no light of its own: that's what makes three.js hand its
// shadow map to every lit material. The patched light loop folds it into the sun's shadow.
import * as THREE from 'three';

const HALF = 345, CENTRE = new THREE.Vector3(100, 0, 0), DIST = 560; // the town plus the docks, at any sun angle

const FUNC = `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1 && defined( SHADOWMAP_TYPE_PCF )
  // sharp near the player, fading into the town-wide map before the sharp one runs out
  float townShadow() {
    vec3 a = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w;
    vec2 e = abs( a.xy - 0.5 ) * 2.0;
    float edge = a.z > 1.0 ? 1.0 : smoothstep( 0.86, 0.98, max( e.x, e.y ) );
    float s = 1.0;
    if ( edge < 1.0 ) s = getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowIntensity, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] );
    if ( edge > 0.0 ) s = mix( s, getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowIntensity, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ), edge );
    return s;
  }
#endif
`;
const FROM = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;';

// call once, before any material is compiled
export function installTownShadow() {
  const C = THREE.ShaderChunk;
  if (C.shadowmap_pars_fragment.includes('townShadow')) return;
  if (!C.lights_fragment_begin.includes(FROM)) { console.warn('townShadow: three.js light loop has changed, town-wide shadows are off'); return; }
  C.shadowmap_pars_fragment += FUNC;
  C.lights_fragment_begin = C.lights_fragment_begin.replace(FROM, `
    #if NUM_DIR_LIGHT_SHADOWS > 1 && defined( SHADOWMAP_TYPE_PCF )
      #if UNROLLED_LOOP_INDEX == 0
        directLight.color *= receiveShadow ? townShadow() : 1.0;
      #endif
    #else
      ${FROM}
    #endif`);
}

export class TownShadow {
  // statics(): the objects that belong in the wide map (whole subtrees)
  constructor(scene, sun, statics) {
    this.scene = scene; this.sun = sun; this.statics = statics;
    const l = this.light = new THREE.DirectionalLight(0xffffff, 0);
    l.castShadow = true;
    const c = l.shadow.camera; c.left = c.bottom = -HALF; c.right = c.top = HALF; c.near = 1; c.far = 1150;
    l.shadow.mapSize.set(4096, 4096); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.22; l.shadow.autoUpdate = false;
    scene.add(l, l.target);
    this.dir = new THREE.Vector3(); this.stamp = -1; this.wait = 0; this.force = true; this.hidden = [];
  }
  setSize(n) {
    const s = this.light.shadow;
    if (s.mapSize.x === n) return;
    s.mapSize.set(n, n); if (s.map) { s.map.dispose(); s.map = null; }
    this.force = true;
  }
  invalidate() { this.force = true; }

  // stamp changes whenever the blocks do. Call once a frame, just before rendering; call after() once it's drawn.
  update(dt, sunDir, stamp) {
    this.wait -= dt;
    const turned = this.dir.dot(sunDir) < 0.99999;
    if (!this.force && !turned && (stamp === this.stamp || this.wait > 0)) return;
    this.force = false; this.stamp = stamp; this.wait = 1.2; this.dir.copy(sunDir);
    const l = this.light;
    l.target.position.copy(CENTRE); l.position.copy(CENTRE).addScaledVector(sunDir, DIST);
    // anything that moves stays out, or it would leave its shadow behind. The sharp map sits this one frame out.
    const keep = new Set(this.statics());
    const walk = (o) => { if (keep.has(o)) return; if (o.castShadow && !o.isLight) { o.castShadow = false; this.hidden.push(o); } for (const c of o.children) walk(c); };
    walk(this.scene);
    l.shadow.needsUpdate = true;
    if (this.sun.shadow.map) this.sun.shadow.autoUpdate = false;
  }
  after() {
    if (!this.hidden.length) return;
    for (const o of this.hidden) o.castShadow = true;
    this.hidden.length = 0; this.sun.shadow.autoUpdate = true;
  }
}
