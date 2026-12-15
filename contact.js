import * as T from "three";
// Resolve the closest point along this step, including two jets passing head on.
export function contacts() {
  const now = new T.Vector3(),
    before = new T.Vector3(),
    delta = new T.Vector3();
  let ready = true;
  function reset(pilots) {
    ready = true;
    for (const p of pilots) {
      p.shove = new T.Vector3();
      p.spin = 0;
      p.roll = 0;
      p.direction = p.i ? 1 : -1;
    }
  }
  function begin([a, b]) {
    before.subVectors(b.pos, a.pos);
  }
  function drift(p, dt) {
    p.pos.addScaledVector(p.shove, dt);
    p.shove.multiplyScalar(Math.exp(-3.3 * dt));
    p.roll *= Math.exp(-4 * dt);
    if (p.spin > 0) {
      p.spin = Math.max(0, p.spin - dt);
      p.heading += p.direction * 0.54 * p.spin * dt;
      p.vy -= dt * 3.5 * p.spin;
    }
  }
  function resolve([a, b], rule, finish, toast) {
    if (a.result || b.result) return;
    now.subVectors(b.pos, a.pos);
    const r = [1.05, 1.93, 1.69][a.mode] + [1.05, 1.93, 1.69][b.mode];
    if (!ready) {
      if (now.length() > r + 1.4) ready = true;
      return;
    }
    delta.subVectors(now, before);
    const u = T.MathUtils.clamp(
      -before.dot(delta) / Math.max(0.000001, delta.lengthSq()),
      0,
      1,
    );
    before.addScaledVector(delta, u);
    if (before.lengthSq() > r * r) return;
    ready = false;
    if (rule === "out") {
      finish(a, "Collision");
      finish(b, "Collision");
      return;
    }
    const spin = rule === "spin";
    if (before.lengthSq() < 0.01)
      before.set(Math.cos(a.heading), 0, Math.sin(a.heading));
    before.normalize();
    before.y *= 0.52;
    for (const p of [a, b]) {
      const sign = p.i ? 1 : -1;
      p.shove.copy(before).multiplyScalar(sign * (spin ? 14 : 6.8));
      p.direction =
        (before.x * Math.cos(p.heading) + before.z * Math.sin(p.heading) < 0
          ? -1
          : 1) * sign;
      p.roll = p.direction * 0.22;
      if (spin) {
        p.speed *= 0.33;
        p.spin = 1.25;
      }
      toast(p, spin ? "Stall • recovering" : "Wing bump");
    }
  }
  return { reset, begin, drift, resolve };
}
