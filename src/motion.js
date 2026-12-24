// How bodies move: steering for flight, the running gait, and the legs that keep feet on the ground.
import * as THREE from 'three';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const mix = (a, b, k) => a + (b - a) * k;
export const sstep = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const ease = (rate, dt) => 1 - Math.exp(-rate * dt); // how far to go this frame to close a gap smoothly at any frame rate
// slow wandering between -1 and 1 that never visibly repeats
export const drift = (t, seed = 0) => Math.sin(t + seed) * 0.5 + Math.sin(t * 1.618 + seed * 2.3) * 0.3 + Math.sin(t * 2.414 + seed * 3.7) * 0.2;

// A damped spring on st.x; w is how quick it is, z how much it overshoots (1 = not at all).
export function springTo(st, target, w, z, dt) {
  const n = Math.max(1, Math.ceil(dt * w / 0.25)), h = dt / n;
  for (let i = 0; i < n; i++) { st.v += (w * w * (target - st.x) - 2 * z * w * st.v) * h; st.x += st.v * h; }
  return st.x;
}

// Turn a heading toward another, easing out, no faster than max radians a second.
export const turnTo = (yaw, want, rate, dt, max = 9) => yaw + clamp(wrap(want - yaw) * ease(rate, dt), -max * dt, max * dt);

// Flight: velocity follows the stick through a short lag, so thrust builds and fades instead of switching on.
// A change of heading swings the velocity round in an arc and keeps the speed; only a reversal brakes.
const _w = new THREE.Vector3();
export function steer(v, wish, want, rate, dt) {
  want.lerp(wish, ease(9, dt));
  const sp = v.length(), sw = want.length(), k = ease(rate, dt);
  const arc = sp > 1 && sw > 1 ? sstep((v.dot(want) / (sp * sw) + 0.45) / 0.7) * sstep((sp - 3) / 9) : 0;
  _w.copy(v).lerp(want, k);
  const len = _w.length();
  if (len > 1e-4 && arc > 0) _w.multiplyScalar(mix(len, mix(sp, sw, k), arc) / len);
  return v.copy(_w);
}

// ---------------------------------------------------------------- the gait
// Everything about a stride at a given speed (in body lengths: divide by the figure's scale first). While a
// foot is down it travels back exactly as fast as the ground does, so it never slides.
export function stride(v, G = {}) {
  const run = sstep((v - 2.2) / 2.6), sprint = sstep((v - 8) / 9);
  G.run = run; G.sprint = sprint; G.on = sstep((v - 0.2) / 1.1);
  G.duty = mix(mix(0.62, 0.29, run), 0.19, sprint) - 0.075 * sstep((v - 18) / 14);          // the share of the cycle a foot is on the ground
  G.len = Math.min(0.3 + 0.26 * v, mix(0.74, 1.04, Math.max(run * 0.75, sprint)));
  G.freq = Math.min(4.6, v * G.duty / G.len);                // cycles (two steps) a second
  G.lift = mix(0.09, 0.3, run) + 0.14 * sprint;
  G.toe = mix(0.55, 0.95, run); G.heel = mix(-0.32, -0.12, run);
  return G;
}
// Where a foot is at phase p of the cycle: z along the direction of travel, y off the ground, and its pitch.
export function footAt(p, G, out) {
  const d = G.duty; p -= Math.floor(p);
  if (p < d) {
    const u = p / d;
    out.z = G.len * (0.5 - u); out.y = 0;
    out.pitch = u < 0.2 ? G.heel * (1 - sstep(u / 0.2)) : G.toe * Math.pow(Math.max(0, (u - 0.5) / 0.5), 1.7);
  } else {
    const u = (p - d) / (1 - d), m = -G.len * (1 - d) / d, u2 = u * u, u3 = u2 * u; // leaves and lands at ground speed
    const k = Math.min(1, 1.6 * G.len / Math.max(1e-6, -m)) ;
    out.z = (2 * u3 - 3 * u2 + 1) * (-G.len / 2) + (u3 - 2 * u2 + u) * m * k + (3 * u2 - 2 * u3) * (G.len / 2) + (u3 - u2) * m * k;
    out.y = G.lift * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 1.3);
    out.pitch = mix(G.toe, G.heel, sstep(u * 1.15));
  }
  return out;
}

// ---------------------------------------------------------------- legs
export const THIGH = 0.5, SHIN = 0.47, ANKLE = 0.11;
const _t = new THREE.Vector3(), _q = new THREE.Quaternion();
// Bend a hip and knee so the ankle reaches a point given in the body's parent space. Returns [hipX, hipZ, knee].
export function reachLeg(body, hip, target, out) {
  _t.copy(target).sub(body.position).applyQuaternion(_q.copy(body.quaternion).invert()).sub(hip.position);
  const d = clamp(_t.length(), 0.3, (THIGH + SHIN) * 0.998); _t.setLength(d);
  const kn = Math.PI - Math.acos(clamp((THIGH * THIGH + SHIN * SHIN - d * d) / (2 * THIGH * SHIN), -1, 1));
  const A = THIGH + SHIN * Math.cos(kn), B = SHIN * Math.sin(kn), z = Math.asin(clamp(_t.x / A, -0.9, 0.9));
  out[0] = wrap(Math.atan2(_t.z, _t.y) - Math.atan2(-B, -Math.cos(z) * A)); out[1] = z; out[2] = kn;
  return out;
}
