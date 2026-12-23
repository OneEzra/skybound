import * as T from "three";
import { trenchX } from "./trench.js";
import { canyonGate, gateHeight } from "./canyon.js";
function landmark(root, region, height) {
  const d = 439,
    x = region === 4 ? trenchX(d) : canyonGate(d);
  const y = region === 4 ? 3450 : Math.max(gateHeight(d), height(x, -d) + 56);
  const group = new T.Group(),
    items = [],
    bounds = [],
    obj = new T.Group();
  group.position.set(x, y, -d);
  root.add(group);
  function block(a, b, z, w, h, l, c, solid = false, angle = 0) {
    obj.position.set(a, b, z);
    obj.scale.set(w, h, l);
    obj.rotation.z = angle;
    obj.updateMatrix();
    items.push([obj.matrix.clone(), c]);
    if (solid) bounds.push([a, b, z, w / 2 + 0.4, h / 2 + 0.4, l / 2 + 0.4]);
  }
  const ink = 0x263742,
    rust = 0xb34424,
    gold = 0xffbd36;
  if (region === 3) {
    // Each bank meets the walkway at a different distance and slope.
    const ground = (a, z) => height(x + a, z - d) - y;
    const towers = [];
    for (const s of [-1, 1]) {
      let lip = 0;
      while (
        lip < 1600 &&
        Math.max(ground(s * lip, -5), ground(s * lip, 5)) < 26
      )
        lip++;
      let end = lip;
      while (
        end < 1600 &&
        Math.min(ground(s * end, -5), ground(s * end, 5)) < 36
      )
        end++;
      const tower = s * (lip - 18),
        wall = s * end;
      towers.push(tower);
      const base =
        Math.min(
          ...[-6, 0, 6].flatMap((dx) =>
            [-6, 0, 6].map((z) => ground(tower + dx, z)),
          ),
        ) - 6;
      block(tower, (base + 29) / 2, 0, 12, 29 - base, 12, 0x916044, true);
      block(tower, 28, 0, 14, 2, 13, 0xd09b68);
      // Covered trail recess from the landing into the rock.
      const mid = (tower + wall) / 2,
        length = Math.abs(wall - tower);
      block(mid, 28, 0, length, 2, 8, 0xb17a50, true);
      block(mid, 34, 0, length, 1.5, 8, 0xd29e70, true);
      block(tower + s * 9, 31, 0, 1, 4.5, 5, 0x291d19, true);
      for (const side of [-1, 1]) {
        block(mid, 31, side * 3, length, 4.5, 2, 0x956449, true);
        block(tower, 73, side * 3, 4, 90, 2.4, rust, true);
        block(tower - s * 2.1, 32, side * 3, 0.4, 1, 0.55, gold);
      }
      block(tower, 115, 0, 5, 4, 10, ink, true);
    }
    const [left, right] = towers,
      span = right - left,
      center = (left + right) / 2;
    block(center, 28, 0, span, 2, 5.5, 0x814d32, true);
    const n = Math.ceil(span / 10),
      step = span / n;
    for (const side of [-1, 1]) {
      const z = side * 2.6;
      block(center, 27, z, span, 1.3, 0.65, ink);
      block(center, 30.4, z, span, 0.24, 0.24, ink);
      const cable = (t) => 35 + 81 * (2 * t - 1) ** 2;
      for (let i = 0; i < n; i++) {
        const a = left + i * step,
          h = cable(i / n),
          rise = cable((i + 1) / n) - h;
        block(
          a + step / 2,
          h + rise / 2,
          z,
          Math.hypot(step, rise) + 0.1,
          0.72,
          0.72,
          ink,
          false,
          Math.atan2(rise, step),
        );
        block(a, (h + 28) / 2, z, 0.32, h - 28, 0.32, ink);
        block(a + step / 2, 29.6, z, 0.22, 1.6, 0.22, ink);
        if (side === 1)
          block(
            a + step / 2,
            29,
            0,
            step - 0.12,
            0.24,
            5.6,
            i % 2 ? 0xba8557 : 0xb57c50,
          );
      }
    }
  } else {
    for (let j = 0; j < 36; j++) {
      const a = (j * Math.PI) / 18;
      for (const r of [39, 56]) {
        block(
          Math.cos(a) * r,
          Math.sin(a) * r,
          0,
          14,
          r === 39 ? 18 : 13,
          24,
          j % 3 ? ink : 0x46526a,
          false,
          a,
        );
        block(
          Math.cos(a) * r,
          Math.sin(a) * r,
          13,
          3,
          7,
          2,
          j % 3 ? 0x27f2ff : 0xf561ac,
          false,
          a,
        );
      }
    }
    for (let s of [-1, 1]) block(s * 120, 0, 0, 120, 9, 14, ink, true);
  }
  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshStandardMaterial({ roughness: 0.59 }),
    items.length,
  );
  items.forEach(([m, c], j) => {
    mesh.setMatrixAt(j, m);
    mesh.setColorAt(j, new T.Color(c));
  });
  mesh.castShadow = mesh.receiveShadow = region === 3;
  group.add(mesh);
  return {
    x,
    y,
    z: -d,
    width: region === 3 ? 32 : 18,
    depth: 22,
    shear: 0,
    kind: "precision",
    gate: {
      name: region === 3 ? "Footbridge" : "Docking collar",
      points: 900,
    },
    solid(p) {
      const a = p.x - x,
        b = p.y - y,
        z = p.z + d,
        r = Math.hypot(a, b);
      return (
        (region === 4 && Math.abs(z) < 13 && r > 29 && r < 63) ||
        bounds.some(
          ([u, v, w, h, l, n]) =>
            Math.abs(a - u) < h && Math.abs(b - v) < l && Math.abs(z - w) < n,
        )
      );
    },
  };
}

export { landmark };
