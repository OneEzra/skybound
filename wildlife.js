import { canyonId, riverLevel, shelves } from "./canyon.js";
import { clearings, onStrip } from "./landing.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Local +X faces forward. Keep the head separate for browsing and looking up.
function animal(type) {
  const goat = type === "goat",
    bear = type === "bear",
    moose = type === "moose",
    small = type === "marmot";
  const coat = goat ? 0xf4e9d8 : bear ? 0x201c1e : moose ? 0x513629 : 0x906442;
  const nose = 0x181618,
    horn = 0xc8a377;
  const root = new T.Group(),
    neck = new T.Group();
  const parts = [];
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  function oval(color, x, y, z, w, h, d, rot = 0) {
    const g = new T.SphereGeometry(1, 12, 9)
      .scale(w, h, d)
      .rotateZ(rot)
      .translate(x, y, z)
      .toNonIndexed();
    const c = new T.Color(color),
      array = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < array.length; i += 3) c.toArray(array, i);
    g.setAttribute("color", new T.BufferAttribute(array, 3));
    parts.push(g);
  }
  function bake(target) {
    target.add(new T.Mesh(mergeGeometries(parts), mat));
    parts.length = 0;
  }
  const leg = moose ? 1.03 : goat ? 0.48 : bear ? 0.36 : 0.12;
  const h = leg + 0.29;
  oval(coat, 0, h, 0, 0.68, 0.35, 0.28);
  oval(coat, 0.32, h + 0.05, 0, 0.36, 0.37, 0.27);
  oval(coat, -0.43, h - 0.02, 0, 0.31, 0.32, 0.265);
  oval(
    coat,
    -0.68,
    h + 0.04,
    0,
    small ? 0.56 : 0.16,
    0.09,
    0.08,
    small ? 0.23 : 0.7,
  );
  for (const s of [-1, 1])
    for (const x of [-0.42, 0.4]) {
      const r = small || bear ? 0.121 : 0.073;
      oval(coat, x, h * 0.64, s * 0.158, r * 1.34, h * 0.41, r * 1.17);
      oval(
        moose ? 0x907767 : coat,
        x + 0.03,
        h * 0.28,
        s * 0.158,
        r,
        h * 0.3,
        r,
        -0.05,
      );
      oval(nose, x + 0.065, 0.04, s * 0.158, r * 1.06, 0.067, r);
    }
  bake(root);
  neck.position.set(0.45, h + 0.1, 0);
  root.add(neck);
  const reach = moose ? 0.65 : goat ? 0.37 : 0.22;
  oval(coat, reach * 0.47, 0, 0, reach * 0.7 + 0.11, 0.202, 0.198);
  oval(coat, reach + 0.09, 0.02, 0, 0.231, 0.208, 0.194);
  oval(
    bear ? 0x9b7955 : goat ? 0xe7d8c4 : coat,
    reach + 0.28,
    -0.047,
    0,
    moose ? 0.24 : 0.142,
    0.128,
    0.134,
    -0.32,
  );
  oval(nose, reach + (moose ? 0.47 : 0.39), -0.09, 0, 0.048, 0.067, 0.108);
  for (const s of [-1, 1]) {
    oval(
      coat,
      reach,
      0.19,
      s * 0.134,
      0.067,
      bear || small ? 0.075 : 0.137,
      0.061,
      0.46,
    );
    oval(nose, reach + 0.205, 0.071, s * 0.158, 0.031, 0.031, 0.023);
    if (goat) {
      oval(
        0x40372e,
        reach - 0.026,
        0.327,
        s * 0.093,
        0.032,
        0.195,
        0.029,
        0.21,
      );
      oval(
        0x40372e,
        reach - 0.104,
        0.492,
        s * 0.093,
        0.027,
        0.086,
        0.022,
        0.91,
      );
      oval(coat, reach + 0.18, -0.21, 0, 0.075, 0.136, 0.045, -0.2);
    }
    if (moose) {
      oval(horn, reach, 0.29, s * 0.36, 0.098, 0.068, 0.29);
      oval(horn, reach - 0.06, 0.39, s * 0.61, 0.237, 0.147, 0.09);
      for (let i = 0; i < 4; i++)
        oval(
          horn,
          reach - 0.26 + i * 0.132,
          0.514 + Math.cos(i * 2) * 0.046,
          s * 0.64,
          0.04,
          0.19,
          0.037,
          0.3 - i * 0.19,
        );
    }
  }
  bake(neck);
  const scale = small ? 0.41 : moose ? 1.22 : bear ? 1.25 : 1;
  root.scale.setScalar(scale);
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 18),
    new T.MeshBasicMaterial({
      color: 0x10111a,
      transparent: true,
      opacity: 0.27,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.83, 0.38, 1);
  shadow.position.y = 0.028;
  root.add(shadow);
  return root;
}
export function wildlife(scene, height) {
  const models = ["goat", "bear", "moose", "marmot"].map(animal);
  const groups = new Map();
  let sites = clearings(0);
  const nearStrip = (x, z) => sites.some((s) => onStrip(x, z, s, 8));
  let region = 0,
    last = "";
  function clear(id = region) {
    region = id;
    sites = clearings(id);
    last = "";
    for (const g of groups.values()) scene.remove(g);
    groups.clear();
  }
  const dry = (y) => y > (region === canyonId ? riverLevel + 10 : 439);
  function populate(i, j) {
    let seed = ((i * 735221) ^ (j * 318407) ^ (region * 127071) ^ 28559) >>> 0;
    function rand() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const group = new T.Group();
    const cx = i * 92 + 46,
      cz = j * 92 + 46;
    // Prefer open, level patches. Steep scree is left empty.
    let best = Infinity,
      x,
      z,
      y;
    for (let k = 0; k < 35; k++) {
      const a = cx + rand() * 80 - 40,
        b = cz + rand() * 80 - 40,
        c = height(a, b);
      const grade =
        Math.hypot(
          height(a + 2, b) - height(a - 2, b),
          height(a, b + 2) - height(a, b - 2),
        ) / 4;
      if (dry(c) && grade < best && !nearStrip(a, b)) {
        x = a;
        y = c;
        z = b;
        best = grade;
      }
    }
    if (region === canyonId) {
      const shelf = shelves.find(
        ([a, b]) => Math.floor(a / 92) === i && Math.floor(b / 92) === j,
      );
      if (shelf) {
        [x, z] = shelf;
        y = height(x, z);
        best = 0;
      }
    }
    if (best > 0.36) return group;
    const roll = rand();
    const type =
      region === canyonId
        ? 0
        : y > 2650
          ? roll < 0.8
            ? 0
            : 3
          : roll < 0.24
            ? 0
            : roll < 0.42
              ? 1
              : roll < 0.68
                ? 2
                : 3;
    const count = [
      2 + Math.floor(rand() * 3),
      1,
      1 + Math.floor(rand() * 2),
      3 + Math.floor(rand() * 4),
    ][type];
    for (let n = 0; n < count; n++) {
      const a = x + (n ? rand() - 0.5 : 0) * 17,
        b = z + (n ? rand() - 0.5 : 0) * 17,
        c = height(a, b);
      const dx = height(a + 0.5, b) - height(a - 0.5, b),
        dz = height(a, b + 0.5) - height(a, b - 0.5);
      if (Math.hypot(dx, dz) > 0.45 || !dry(c) || nearStrip(a, b)) continue;
      const o = models[type].clone();
      o.name = ["goat", "bear", "moose", "marmot"][type];
      o.position.set(a, c, b);
      o.quaternion.setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        new T.Vector3(-dx, 1, -dz).normalize(),
      );
      o.rotateY(rand() * Math.PI * 2);
      o.userData.phase = rand() * 17;
      o.userData.type = type;
      o.userData.size = o.scale.x * (0.94 + rand() * 0.2);
      group.add(o);
    }
    return group;
  }
  function update(pos, time) {
    const i = Math.floor(pos.x / 92),
      j = Math.floor(pos.z / 92);
    const key = i + "," + j;
    if (key !== last) {
      for (const [k, g] of groups)
        if (Math.abs(i - g.userData.i) > 2 || Math.abs(j - g.userData.j) > 2) {
          scene.remove(g);
          groups.delete(k);
        }
      for (let u = i - 2; u <= i + 2; u++)
        for (let v = j - 2; v <= j + 2; v++) {
          const k = u + "," + v;
          if (groups.has(k)) continue;
          const g = populate(u, v);
          g.userData = { i: u, j: v };
          groups.set(k, g);
          scene.add(g);
        }
      last = key;
    }
    for (const g of groups.values())
      for (const o of g.children) {
        const dist = o.position.distanceTo(pos);
        o.visible = dist < 205;
        if (!o.visible) continue;
        const { type, phase } = o.userData,
          t = time + phase;
        // Scale around the feet, keeping near views close to physical size.
        o.scale.setScalar(
          o.userData.size *
            (1.03 + 0.13 * T.MathUtils.smoothstep(dist, 12, 105)),
        );
        const watch = T.MathUtils.smoothstep(Math.sin(t * 0.84), 0.32, 0.93);
        const neck = o.children[1];
        neck.rotation.z =
          [-1.18, -0.92, -1.19, -0.62][type] +
          0.063 * Math.sin(t * 3) +
          watch * 1.28;
        neck.rotation.y = 0.19 * Math.sin(t * 1.4);
      }
  }
  return { clear, update };
}
