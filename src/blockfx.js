// How the town's blocks and their rubble are shaped by the GPU. The blocks stay plain 12-triangle cubes:
//  - bevel: outer edges are rounded in the lighting only, by bending the normal near an edge whose two faces
//    are both open. Edges between touching blocks stay flat, so walls don't turn into a grid of bricks.
//  - noise: where masonry has been knocked out, the block corners round the hole are pushed about, so breaks
//    look ragged. Every block that shares a corner moves it the same way, so no gaps open between them.
// voxels.js packs what each block needs into one number, aBlk = open faces + 64 * broken corners:
//    open faces      bits 0-5: +x -x +y -y +z -z
//    broken corners  bits 0-7: corner (cx, cy, cz) is bit cx + 2cy + 4cz
// Looks only: collisions still use the plain grid.
import * as THREE from 'three';

const BEVEL = 0.09;  // metres of rounding on each side of an edge
const RAGGED = 0.14; // how far a broken corner can move, in metres

// The corner push goes in the shared vertex chunks, so the shadow and ambient-occlusion passes match.
// Anything without an aBlk attribute reads 0 and is left alone.
export function installBlockNoise() {
  const C = THREE.ShaderChunk;
  if (C.begin_vertex.includes('aBlk')) return;
  C.batching_pars_vertex += `
#ifdef USE_INSTANCING
attribute float aBlk;
vec3 blkHash(vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453) * 2.0 - 1.0;
}
vec3 blkPush(vec3 pos) {
  if (aBlk < 63.5) return vec3(0.0);
  vec3 c = step(0.0, pos);
  if (mod(floor(aBlk / (64.0 * exp2(c.x + 2.0 * c.y + 4.0 * c.z)) + 0.0001), 2.0) < 0.5) return vec3(0.0);
  vec3 g = floor((instanceMatrix * vec4(pos, 1.0)).xyz * 2.0 + 0.5); // the corner's place on the 0.5 m grid
  if (g.y < 0.5) return vec3(0.0);                                   // blocks stay seated on the ground
  return blkHash(mod(g, 97.0)) * ${RAGGED.toFixed(3)} / length(instanceMatrix[0].xyz);
}
#endif
`;
  C.begin_vertex += `
#ifdef USE_INSTANCING
transformed += blkPush(position);
#endif
`;
}

// Teach a block material to draw the bevels and to light the ragged faces by their real slope.
export function blockSurface(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBlkP; varying vec3 vBlkN; flat varying float vBlk;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vBlk = 0.0; vBlkP = position; vBlkN = normal;
        #ifdef USE_INSTANCING
        vBlk = aBlk; vBlkP = position * length(instanceMatrix[0].xyz);
        #endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform mat3 normalMatrix;
        varying vec3 vBlkP; varying vec3 vBlkN; flat varying float vBlk;
        float blkBit(float b) { return mod(floor(vBlk / b + 0.0001), 2.0); }`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        if (vBlk > 63.5) {
          normal = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
          nonPerturbedNormal = normal;
          #ifdef USE_NORMALMAP_TANGENTSPACE
          tbn[2] = normal;
          #endif
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 sg = vec3(vBlkP.x < 0.0 ? -1.0 : 1.0, vBlkP.y < 0.0 ? -1.0 : 1.0, vBlkP.z < 0.0 ? -1.0 : 1.0);
          vec3 open = vec3(blkBit(sg.x > 0.0 ? 1.0 : 2.0), blkBit(sg.y > 0.0 ? 4.0 : 8.0), blkBit(sg.z > 0.0 ? 16.0 : 32.0));
          vec3 e = clamp((abs(vBlkP) - (0.25 - ${BEVEL.toFixed(3)})) / ${BEVEL.toFixed(3)}, 0.0, 1.0);
          // fade out once the rounding is thinner than a pixel or two, so far-off buildings don't shimmer
          float far = 1.0 - smoothstep(${(BEVEL * 0.7).toFixed(4)}, ${(BEVEL * 2.2).toFixed(4)}, length(fwidth(vBlkP)));
          normal = normalize(normal + normalMatrix * ((1.0 - step(0.5, abs(vBlkN))) * open * sg * e * e * far));
        }`);
  };
  mat.customProgramCacheKey = () => 'block';
  return mat;
}

// A lump of broken masonry: a box with its edges and corners worn off, dented by noise and flat-shaded.
export function rubbleGeometry(seed) {
  const noise = (x, y, z, k) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + (seed + k * 7) * 19.3) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
  const box = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = box.attributes.position;
  for (let i = 0; i < p.count; i++) {
    // the lattice point in sixths, so vertices that meet on an edge get the same dent
    const a = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 6));
    const sides = a.filter((v) => Math.abs(v) === 3).length; // 1 on a face, 2 on an edge, 3 on a corner
    const k = 0.95 * (sides === 3 ? 0.8 : sides === 2 ? 0.9 : 1);
    p.setXYZ(i, ...a.map((v, j) => (v / 6) * k + noise(a[0], a[1], a[2], j) * 0.055));
  }
  const g = box.toNonIndexed();
  g.computeVertexNormals();
  return g;
}
