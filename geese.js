import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Local forward is -Z. Batch the plumage into a body and two hinged wings.
function goose(material) {
  const bird = new T.Group();
  const dark = 0x18191c,
    brown = 0x66574a,
    cream = 0xfff6df;
  const parts = [];
  function oval(color, x, y, z, w, h, l, angle = 0) {
    const g = new T.SphereGeometry(1, 12, 8)
      .scale(w, h, l)
      .rotateX(angle)
      .translate(x, y, z)
      .toNonIndexed();
    const c = new T.Color(color);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(g);
  }
  function bake() {
    const mesh = new T.Mesh(mergeGeometries(parts), material);
    bird.add(mesh);
    parts.length = 0;
    return mesh;
  }
  oval(cream, 0, -0.04, 0.025, 0.15, 0.127, 0.37);
  oval(brown, 0, 0.01, 0, 0.164, 0.142, 0.365);
  oval(dark, 0, 0.015, 0.34, 0.134, 0.04, 0.18);
  oval(cream, 0, 0.055, 0.26, 0.141, 0.049, 0.094);
  oval(dark, 0, 0.068, -0.414, 0.059, 0.061, 0.297, 0.205);
  oval(dark, 0, 0.137, -0.702, 0.082, 0.094, 0.121);
  oval(0x232125, 0, 0.124, -0.825, 0.053, 0.035, 0.097);
  for (const s of [-1, 1]) {
    oval(cream, s * 0.061, 0.112, -0.69, 0.025, 0.051, 0.076, 0.42);
    oval(0x080809, s * 0.069, 0.165, -0.741, 0.012, 0.012, 0.012);
  }
  bake();
  for (const s of [-1, 1]) {
    // The trailing edge sweeps back into individually tapered flight feathers.
    oval(brown, 0.345, 0, 0.018, 0.42, 0.05, 0.195);
    for (let j = 0; j < 9; j++) {
      oval(
        0x453e37,
        0.16 + j * 0.067,
        -0.012,
        0.139,
        0.055,
        0.022,
        0.161 - j * 0.005,
      );
    }
    for (let j = 0; j < 6; j++) {
      const angle = 0.04 + j * 0.127;
      oval(
        dark,
        0.78 - j * 0.026,
        0.008,
        0.033 + j * 0.052,
        0.303 - j * 0.009,
        0.019,
        0.052,
      );
      parts.at(-1).translate(-0.58, 0, 0).rotateY(-angle).translate(0.58, 0, 0);
    }
    const wing = bake();
    wing.scale.x = s;
    wing.position.set(s * 0.085, 0.068, -0.047);
  }
  return bird;
}

export function migration(scene, height, random = Math.random) {
  const group = new T.Group();
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    transparent: true,
  });
  const model = goose(mat);
  const birds = Array.from({ length: 11 }, () => {
    const obj = model.clone();
    group.add(obj);
    return { obj };
  });
  scene.add(group);
  const range = (a, b) => a + random() * (b - a);
  const sign = () => (random() < 0.5 ? -1 : 1);
  const origin = new T.Vector3(),
    velocity = new T.Vector3();
  let next, start, duration, hit, bump, cos, sin;
  function reset() {
    next = range(1, 4);
    group.visible = false;
    bump = 0;
  }
  function spawn(time, pos, heading, speed, vy) {
    const travel = T.MathUtils.clamp(330 / speed, 3, 7);
    const side = sign();
    const bearing = heading + side * range(1.68, 2.65);
    const pace = range(15, 21);
    cos = Math.cos(bearing);
    sin = Math.sin(bearing);
    velocity.set(sin * pace, range(-0.7, 0.7), -cos * pace);
    const close = random() < 0.24;
    const offset = close ? range(-7, 7) : side * range(14, 48);
    const ahead = speed * travel;
    const x = pos.x + Math.sin(heading) * ahead + Math.cos(heading) * offset;
    const z = pos.z - Math.cos(heading) * ahead + Math.sin(heading) * offset;
    let y = pos.y + vy * travel + (close ? range(-2, 2) : range(-21, 9));
    // Set a clear corridor once. Nothing about the path tracks subsequent turns.
    for (let t = -travel; t <= 3; t += 0.5) {
      y = Math.max(y, height(x + t * velocity.x, z + t * velocity.z) + 18);
    }
    origin.set(x, y, z).addScaledVector(velocity, -travel);
    start = time;
    duration = travel + range(6, 9);
    next = time + range(23, 46);
    hit = false;
    group.visible = true;
    const pairs = 3 + Math.floor(random() * 3);
    for (const [i, b] of birds.entries()) {
      b.obj.visible = i <= pairs * 2;
      const row = Math.ceil(i / 2),
        side = i % 2 ? 1 : -1;
      const dx = row * side * 3.7 + range(-0.32, 0.32);
      const dz = row * 3.45 + range(-0.4, 0.4);
      b.x = dx * cos - dz * sin;
      b.z = dx * sin + dz * cos;
      b.y = range(-0.36, 0.36);
      b.phase = range(0, Math.PI * 2);
      b.rate = range(16, 19);
      b.obj.rotation.order = "YXZ";
      b.obj.rotation.y = -bearing;
      b.size = range(0.95, 1.09);
    }
  }
  function step(dt, time, pos, heading, speed, vy) {
    if (time >= next) spawn(time, pos, heading, speed, vy);
    const age = time - start;
    if (age >= duration) group.visible = false;
    if (group.visible) {
      mat.opacity = T.MathUtils.smoothstep(
        Math.min(age, duration - age),
        0,
        1.45,
      );
      group.position.copy(origin).addScaledVector(velocity, age);
      for (const b of birds) {
        if (!b.obj.visible) continue;
        const drift = Math.sin(age * 0.91 + b.phase) * 0.43;
        const p = b.obj.position;
        p.set(
          b.x + drift * cos,
          b.y + Math.sin(age * 1.35 + b.phase) * 0.24,
          b.z + drift * sin,
        );
        const dx = pos.x - group.position.x - p.x,
          dz = pos.z - group.position.z - p.z;
        const dy = pos.y - group.position.y - p.y;
        b.obj.scale.setScalar(
          b.size *
            (1 +
              0.11 * T.MathUtils.smoothstep(Math.hypot(dx, dy, dz), 15, 120)),
        );
        if (!hit && mat.opacity > 0.5 && dx * dx + dz * dz + dy * dy < 2.25) {
          hit = true;
          bump = dx * Math.cos(heading) + dz * Math.sin(heading) < 0 ? -1 : 1;
        }
      }
    }
    // One decaying sideways impulse per flock. Keep speed, heading and lift intact.
    if (Math.abs(bump) > 0.001) {
      const shove = 3.8 * bump * dt;
      const x = pos.x + Math.cos(heading) * shove,
        z = pos.z + Math.sin(heading) * shove;
      if (
        pos.y - height(x, z) > 8 &&
        Math.max(Math.abs(x), Math.abs(z)) < 10395
      ) {
        pos.x = x;
        pos.z = z;
      }
      bump *= Math.exp(-3.6 * dt);
    } else bump = 0;
  }
  function animate(time) {
    if (group.visible)
      for (const b of birds) {
        if (!b.obj.visible) continue;
        const t = time - start;
        const glide = T.MathUtils.smoothstep(
          Math.sin(t * 1.6 + b.phase),
          0.36,
          0.88,
        );
        const wing = 0.09 + Math.sin(t * b.rate + b.phase) * 0.64 * (1 - glide);
        b.obj.children[1].rotation.z = -wing;
        b.obj.children[2].rotation.z = wing;
        b.obj.rotation.z = 0.055 * Math.sin(t * 1.34 + b.phase);
      }
    return bump;
  }
  reset();
  return { reset, step, animate };
}
