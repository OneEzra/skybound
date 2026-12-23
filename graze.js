import * as T from "three";
import { canyonId, riverLevel } from "./canyon.js";

// Estimate the outward normal of an implicit solid only when we cross it.
// Sampling the boundary avoids treating a deep frame step as a head-on hit.
const probes = Array.from({ length: 64 }, (_, i) => {
  const y = (i + 0.5) / 32 - 1,
    r = Math.sqrt(1 - y * y),
    a = i * 2.39996323;
  return new T.Vector3(r * Math.sin(a), y, r * Math.cos(a));
});
export function grazing(scene, terrain) {
  const before = new T.Vector3(),
    normal = new T.Vector3(),
    probe = new T.Vector3();
  const mesh = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial(),
    96,
  );
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  const bits = [],
    obj = new T.Object3D(),
    color = new T.Color();
  let credit = 0;
  function reset() {
    bits.length = credit = mesh.count = 0;
    mesh.visible = false;
  }
  function emit(p, kind, count, flight) {
    const sparks = kind === "metal" || kind === "traffic",
      leaf = kind === "leaf";
    const palette = sparks
      ? [0xffec98, 0xff9627, 0xfffbe2]
      : leaf
        ? [0x699036, 0x9fac51, 0x436549]
        : [0xe9c193, 0x907767, 0xffe2be];
    for (let i = 0; i < count && bits.length < 96; i++) {
      const v = new T.Vector3()
        .randomDirection()
        .multiplyScalar(2 + Math.random() * 7);
      v.y = Math.abs(v.y);
      // Carry some debris in the slipstream so it stays visible at jet speed.
      const carry = 0.76 + Math.random() * 0.15;
      v.x += Math.sin(flight.heading) * flight.speed * carry;
      v.z -= Math.cos(flight.heading) * flight.speed * carry;
      v.y += flight.vy * carry;
      bits.push({
        pos: p.clone(),
        v,
        life: 0.32 + Math.random() * 0.36,
        size: sparks ? 0.024 : 0.08 + Math.random() * 0.13,
        tint: palette[i % 3],
        sparks,
      });
    }
  }
  function begin(pos, dt) {
    before.copy(pos);
    let n = 0;
    for (const bit of bits) {
      bit.life -= dt;
      if (bit.life <= 0) continue;
      bits[n] = bit;
      bit.v.y -= 23 * dt;
      obj.position.copy(bit.pos.addScaledVector(bit.v, dt));
      obj.scale.setScalar(bit.size * Math.min(1, bit.life * 5));
      if (bit.sparks) obj.scale.z *= 9;
      obj.rotation.set(bit.life * 2, bit.v.x * 0.08, bit.life * 8);
      obj.updateMatrix();
      mesh.setMatrixAt(n, obj.matrix);
      mesh.setColorAt(n++, color.setHex(bit.tint));
    }
    mesh.visible = n > 0;
    mesh.count = bits.length = n;
    if (n)
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  }
  function bounce(p, kind, point) {
    const velocity = new T.Vector3(
      Math.sin(p.heading) * p.speed,
      p.vy,
      -Math.cos(p.heading) * p.speed,
    );
    const inward = -velocity.dot(normal);
    if (inward > velocity.length() * 0.36) return false;
    velocity.addScaledVector(normal, Math.max(0, inward * 1.24 + 3));
    p.heading = Math.atan2(velocity.x, -velocity.z);
    p.speed = Math.hypot(velocity.x, velocity.z) * 0.965;
    p.vy = velocity.y;
    emit(point, kind, 32, p);
    return true;
  }
  function obstacle(p, solid, kind = "metal") {
    if (!solid(p.pos)) return false;
    // A moving car may slide into the pilot between render frames.
    const overlap = solid(before);
    if (overlap && kind !== "traffic") return true;
    const point = p.pos.clone();
    if (!overlap) {
      let lo = 0,
        hi = 1;
      for (let i = 0; i < 10; i++) {
        const t = (lo + hi) / 2;
        if (solid(probe.lerpVectors(before, p.pos, t))) hi = t;
        else lo = t;
      }
      point.lerpVectors(before, p.pos, lo);
    }
    normal.set(0, 0, 0);
    for (const dir of probes)
      if (!solid(probe.copy(point).addScaledVector(dir, overlap ? 0.85 : 0.24)))
        normal.add(dir);
    normal.normalize();
    const clear = point.clone().addScaledVector(normal, overlap ? 0.9 : 0.68);
    if (!normal.lengthSq() || solid(clear) || !bounce(p, kind, point))
      return true;
    p.pos.copy(clear);
    return false;
  }
  function ground(p, dt) {
    const { pos } = p,
      { x, y, z } = pos,
      { height } = terrain;
    const floor = height(x, z),
      gap = y - floor;
    const water = height.region === canyonId && floor < riverLevel + 1;
    const leaf = gap < 36 && terrain.brush?.(pos);
    const clearance = Math.min(gap, terrain.deckClearance?.(pos) ?? Infinity);
    if (leaf || (clearance < 6 && !water)) {
      credit += dt * (leaf ? 75 : 25 + 10 * (6 - Math.max(0, clearance)));
      if (credit >= 1) {
        probe.copy(pos);
        if (!leaf) {
          const side = Math.random() < 0.5 ? -1 : 1;
          probe.x += side * Math.cos(p.heading) * 0.85;
          probe.z += side * Math.sin(p.heading) * 0.85;
          probe.y -= 0.48;
        }
        emit(probe, leaf ? "leaf" : "metal", Math.floor(credit), p);
        credit %= 1;
      }
    }
    if (gap >= 1.1) return false;
    if (water || before.y - height(before.x, before.z) < 1.1) return true;
    normal
      .set(
        height(x - 0.5, z) - height(x + 0.5, z),
        1,
        height(x, z - 0.5) - height(x, z + 0.5),
      )
      .normalize();
    if (
      !bounce(
        p,
        terrain.orbital || height.region === 5 ? "metal" : "stone",
        probe.set(x, floor, z),
      )
    )
      return true;
    pos.y = floor + 1.1;
    pos.addScaledVector(normal, 0.85);
    return false;
  }
  return { begin, ground, obstacle, reset };
}
