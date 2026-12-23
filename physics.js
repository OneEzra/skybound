import { finalGate } from "./route.js";
import { trenchId } from "./trench.js";
import { MathUtils } from "three";
const clamp = MathUtils.clamp;
export const cruise = [52, 18, 128],
  sink = [14, 2.2, 0];
export function advance(p, dt, turn, pull, height, boost = 0) {
  let { pos, bank, pitch, heading, speed, vy, mode } = p;
  bank += (turn - bank) * dt * 3.8;
  pitch += (pull - pitch) * dt * 3;
  const orbital = height.region === trenchId;
  heading +=
    bank * dt * (orbital ? [0.99, 1.05, 0.94][mode] : [0.81, 0.86, 0.63][mode]);
  speed +=
    (cruise[mode] * (1 - 0.34 * pitch) - speed) * dt * [0.86, 1.45, 0.66][mode];
  let agl = pos.y - height(pos.x, pos.z),
    lift =
      mode === 1
        ? Math.max(0, Math.sin(pos.x / 260 - pos.z / 490)) *
          clamp(1 - agl / 850, 0, 1) *
          7
        : 0;
  let target =
    -sink[mode] +
    pitch * (pitch > 0 ? [13, 1.8, 67][mode] : [39, 11, 78][mode]) +
    lift -
    Math.abs(bank) * [3, 0.5, 0][mode];
  // The levitation field keeps unpowered vehicles afloat in the trench.
  if (orbital) {
    lift = 0;
    const align =
      pos.z > -finalGate - 21 ? clamp((3450 - pos.y) * 0.44, -18, 18) : 0;
    target = pitch * [47, 32, 78][mode] + align * (1 - Math.abs(pitch));
  }
  vy += (target - vy) * dt * 2.3;
  if (pos.y >= 6900) vy = Math.min(vy, 0);
  // Scale all three axes together so the boost preserves the glide angle.
  const travel = dt * (1 + boost);
  pos.x += Math.sin(heading) * speed * travel;
  pos.z -= Math.cos(heading) * speed * travel;
  pos.y += vy * travel;
  Object.assign(p, { bank, pitch, heading, speed, vy });
  return { agl, lift };
}

// The roll is a short helix around the normal flight path. Apply only the
// change in offset so steering, wind and contact impulses remain in effect.
export function barrelRoll() {
  let age = 0,
    side = 0,
    angle = 0,
    dx = 0,
    dy = 0,
    dz = 0;
  function reset() {
    age = side = angle = dx = dy = dz = 0;
  }
  function trigger(turn, bank) {
    if (side) return true;
    const input = Math.abs(turn) >= 0.62 ? turn : bank;
    if (Math.abs(input) < 0.62) return false;
    side = Math.sign(input);
    return true;
  }
  function step(pos, heading, dt) {
    if (!side) return;
    age += dt;
    angle = side * Math.PI * 2 * MathUtils.smoothstep(age, 0, 1.1);
    const offset = 2.3 * Math.sin(angle);
    const x = offset * Math.cos(heading),
      z = offset * Math.sin(heading),
      y = 2.3 * (1 - Math.cos(angle));
    pos.x += x - dx;
    pos.y += y - dy;
    pos.z += z - dz;
    dx = x;
    dy = y;
    dz = z;
    if (age >= 1.1) reset();
  }
  return {
    trigger,
    step,
    reset,
    get angle() {
      return angle;
    },
  };
}
