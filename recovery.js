import { trenchX } from "./trench.js";
import { MathUtils, Vector3 } from "three";
import { advance, cruise, sink } from "./physics.js";

export const recoverySeconds = 3;

// Trace an unsteered flight with the same lift and sink as the live vehicle.
// Leave room for the wings and for a little steering error inside arches.
function clearAhead(start, mode, heading, terrain) {
  const pos = start.clone();
  const probe = {
    pos,
    mode,
    heading,
    speed: cruise[mode],
    vy: -sink[mode],
    bank: 0,
    pitch: 0,
  };
  const sample = new Vector3();
  for (let i = 0; i <= 120; i++) {
    if (pos.y - terrain.height(pos.x, pos.z) < 22) return false;
    for (const wall of terrain.passes) {
      if (Math.abs(pos.z - wall.z) > wall.depth * 1.7) continue;
      for (const dx of [-8, 0, 8])
        for (const dy of [-8, 0, 8])
          if (wall.solid(sample.set(pos.x + dx, pos.y + dy, pos.z)))
            return false;
    }
    advance(probe, 0.025, 0, 0, terrain.height);
  }
  return true;
}

export function recoveryPath(p, terrain) {
  const speed = cruise[p.mode];
  const back = MathUtils.clamp(speed * 1.35, 60, 175);
  const last = p.course.at(-1).position;
  const lane = p.i ? 5 : -5;
  let z = Math.min(-12, p.pos.z + back);
  let x, target;
  if (p.pos.z < last.z) {
    // A missed approach gets another run at the nearest strip.
    target = terrain.sites.reduce((a, b) =>
      Math.abs(p.pos.x - a.x) < Math.abs(p.pos.x - b.x) ? a : b,
    );
    z = Math.max(z, target.z + Math.max(320, speed * 3.5));
    x = target.x;
  } else {
    const next = p.course.findIndex((g) => g.position.z <= z);
    const a = next > 0 ? p.course[next - 1].position : { x: 0, z: 0 };
    const b = p.course[next].position;
    x = MathUtils.lerp(a.x, b.x, (z - a.z) / (b.z - a.z));
    target =
      p.course.find((g) => g.position.z <= z - Math.max(50, speed))?.position ??
      last;
  }
  if (terrain.orbital && p.pos.z >= last.z) {
    // Aim along the chord of the bend, rather than the wall at its apex.
    x = trenchX(-z);
    const look = speed * 3;
    const heading = Math.atan2(trenchX(-z + look) - x, look);
    // A landmark gate just ahead (the docking collar) sits on the bend:
    // aim through its centre, or the chord line clips its rim.
    const gate = terrain.passes
      .filter((w) => w.gate && w.z < z && w.z > z - look * 2)
      .sort((a, b) => b.z - a.z)[0];
    if (gate)
      return {
        start: new Vector3(x + lane, gate.y, z),
        heading: Math.atan2(gate.x - x - lane, z - gate.z),
      };
    return { start: new Vector3(x + lane, 3450, z), heading };
  }
  const start = new Vector3(x + lane, 0, z);
  const heading = Math.atan2(target.x - x, Math.max(1, z - target.z));
  const distance = Math.hypot(target.x - x, target.z - z);
  // Prefer a line through the next ring. Raise it when the route is obstructed.
  const aim = target.y + (distance * sink[p.mode]) / speed;
  start.y = Math.max(
    terrain.height(start.x, z) + 55,
    Math.min(aim, p.pos.y + 180),
  );
  if (z > -90) start.y = Math.max(start.y, terrain.launchY);
  while (!clearAhead(start, p.mode, heading, terrain)) start.y += 12;
  return { start, heading };
}
