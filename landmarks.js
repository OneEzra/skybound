import * as T from "three";
import { glide } from "./alps.js";
import { trenchX } from "./trench.js";
import { canyonGate, gateHeight } from "./canyon.js";
function landmark(root, region, height) {
  const d = 439,
    x = region === 4 ? trenchX(d) : region === 3 ? canyonGate(d) : 0;
  const y =
    region === 4
      ? 3450
      : Math.max(region === 3 ? gateHeight(d) : glide(d), height(x, -d) + 56);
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
    ice = 0xe2f4ff,
    rust = 0xb34424,
    gold = 0xffbd36;
  if (region === 1) {
    for (const s of [-1, 1]) {
      for (let z of [-10, 10])
        for (let a of [24, 39]) block(s * a, -120, z, 3, 310, 3, rust, true);
      for (let j = -10; j <= 2; j++) {
        block(s * 31.5, j * 14, 0, 18, 1.6, 24, ink);
        for (let k of [-1, 1])
          block(s * 31.5, j * 14 + 7, 11, 1, 20, 1, gold, false, k * 0.8);
      }
      block(s * 32, 33, 0, 23, 11, 25, rust, true);
      for (let k = 0; k < 4; k++)
        block(s * (24 + 5 * k), 33, 13, 3, 5, 1, gold);
    }
    block(0, 23, 0, 230, 9, 15, ink, true);
    for (let a = -110; a <= 110; a += 5)
      block(a, 23, 8, 1, 11, 1, gold, false, 0.44);
    for (let j = -4; j <= 4; j++) block(25 * j, 31, 0, 13, 8, 12, rust, true);
  } else if (region === 2) {
    for (let s of [-1, 1]) {
      block(s * 38, -112, 0, 27, 286, 39, 0x476077, true);
      for (let j = -5; j <= 2; j++) {
        block(s * 38, j * 11, 0, 29, 9, 40, ice);
        for (let k = 0; k < 4; k++)
          block(s * (28 + k * 6.6), j * 11, 20.5, 5, 4, 1, 0x12597b);
      }
      block(s * 38, 40, 0, 1, 26, 1, ink);
      block(s * 38, 54, 0, 2, 2, 2, rust);
      for (let z of [-16, 0, 16]) {
        block(s * 20, 0, z, 4, 42, 3, 0x2289af, true);
        block(0, s * 19, z, 44, 5, 3, ice, true);
        block(0, s * 16, z, 28, 1, 3, gold);
      }
    }
  } else if (region === 3) {
    block(0, 28, 0, 510, 4, 11, 0x754331, true);
    for (const s of [-1, 1]) {
      block(s * 65, -135, 0, 8, 420, 14, 0x99583c, true);
      for (let j = 0; j <= 125; j++) {
        const top = 34 + 0.009 * j * j;
        block(s * j, top, 4, 0.96, 1.4, 1.4, ink);
        if (j % 5 === 0)
          block(s * j, (top + 28) / 2, 4, 0.42, top - 28, 0.45, ink);
        block(s * j * 2, 30, 0, 1.8, 0.4, 11, 0xbb8554);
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
      name: [
        "",
        "Ore conveyor",
        "Polar station",
        "Footbridge",
        "Docking collar",
      ][region],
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
