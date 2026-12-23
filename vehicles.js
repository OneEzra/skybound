import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const rubber = 0x111823,
  graphite = 0x263141,
  chrome = 0xc6d4e0,
  glass = 0x4b8eab,
  white = 0xe8edf2,
  amber = 0xffaa20,
  red = 0xff1825,
  ice = 0xfffbd9;
const sides = [-1, 1];
export const finishes = [
  0x8794a4, 0xdf3025, 0xf2f0df, 0x22866a, 0x2262c8, 0xffba15,
];

// Local -Z is forward. Batch details by finish so each vehicle needs only
// a handful of draws. The paint mesh can be recolored on each copy.
function kit() {
  const parts = { trim: [], paint: [], windows: [], lights: [] };
  function add(g, c, x, y, z) {
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute("uv");
    g.translate(x, y, z);
    const color = new T.Color(typeof c === "string" ? 0xffffff : c);
    const colors = new Float32Array(g.attributes.position.count * 3);
    // Roofline reflections fade into the dark interior at the window sills.
    if (c === glass) g.computeBoundingBox();
    for (let i = 0; i < colors.length; i += 3) {
      color.toArray(colors, i);
      if (c === glass) {
        const { min, max } = g.boundingBox;
        const light =
          0.16 +
          (0.94 * (g.attributes.position.getY(i / 3) - min.y)) /
            (max.y - min.y);
        for (let j = 0; j < 3; j++) colors[i + j] *= light;
      }
    }
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    const key =
      c === "paint"
        ? "paint"
        : c === glass
          ? "windows"
          : [red, amber, ice].includes(c)
            ? "lights"
            : "trim";
    parts[key].push(g);
  }
  function box(c, x, y, z, w, h, l, r = 0, tilt = 0) {
    const g = r
      ? new RoundedBoxGeometry(w, h, l, r > 0.1 ? 2 : 1, r)
      : new T.BoxGeometry(w, h, l);
    add(g.rotateX(tilt), c, x, y, z);
  }
  function axle(c, x, y, z, r, w) {
    add(new T.CylinderGeometry(r, r, w, 16).rotateZ(Math.PI / 2), c, x, y, z);
  }
  function wheels(z, x = 0.91, r = 0.36) {
    for (const s of sides) {
      axle(rubber, s * (x - 0.06), r, z, r, 0.26);
      axle(chrome, s * (x + 0.08), r, z, r * 0.69, 0.04);
      axle(graphite, s * (x + 0.105), r, z, r * 0.51, 0.02);
      axle(chrome, s * (x + 0.12), r, z, r * 0.23, 0.02);
      for (let i = 0; i < 3; i++)
        box(
          chrome,
          s * (x + 0.12),
          r,
          z,
          0.025,
          r * 1.1,
          0.047,
          0,
          (i * Math.PI) / 3,
        );
    }
  }
  // Cross sections [z, floor, top, bottom half-width, top half-width].
  function loft(c, sections) {
    const verts = [],
      indices = [];
    for (const [z, b, t, l, h] of sections)
      verts.push(-l, b, z, l, b, z, h, t, z, -h, t, z);
    for (let k = 4; k < verts.length / 3; k += 4) {
      for (let j = 0; j < 4; j++) {
        const a = k + j,
          b = k + ((j + 1) % 4);
        indices.push(a - 4, b - 4, b, a - 4, b, a);
      }
    }
    const n = verts.length / 3 - 4;
    indices.push(0, 2, 1, 0, 3, 2, n, n + 1, n + 2, n, n + 2, n + 3);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
    g.setIndex(indices);
    const flat = g.toNonIndexed();
    flat.computeVertexNormals();
    add(flat, c, 0, 0, 0);
  }
  function finish(name) {
    const root = new T.Group();
    root.name = name;
    for (const [kind, pieces] of Object.entries(parts)) {
      if (!pieces.length) continue;
      const mat =
        kind === "lights"
          ? new T.MeshBasicMaterial({ vertexColors: true })
          : new T.MeshStandardMaterial({
              vertexColors: true,
              roughness:
                kind === "windows" ? 0.14 : kind === "paint" ? 0.29 : 0.58,
              metalness: kind === "windows" ? 0.32 : 0.14,
            });
      const mesh = new T.Mesh(mergeGeometries(pieces), mat);
      mesh.name = kind;
      root.add(mesh);
    }
    return root;
  }
  return { add, box, wheels, loft, finish };
}

function car(kind) {
  const { add, box, wheels, loft, finish } = kit();
  const truck = kind === "pickup",
    wagon = kind === "wagon";
  const rear = truck ? 2.95 : 2.4,
    belt = truck ? 1.18 : 1.01,
    roof = truck ? 1.91 : wagon ? 1.73 : 1.54;
  const front = -2.4,
    back = truck ? 0.96 : wagon ? 2.2 : 1.78;
  const end = truck ? 0.89 : wagon ? 1.96 : 1.09;
  box(
    graphite,
    0,
    0.38,
    (front + rear) / 2,
    1.86,
    0.27,
    rear - front - 0.13,
    0.11,
  );
  box(
    "paint",
    0,
    (belt + 0.39) / 2,
    (front + rear) / 2,
    1.96,
    belt - 0.39,
    rear - front,
    0.17,
  );
  box("paint", 0, belt - 0.045, -1.8, 1.8, 0.14, 1.05, 0.067, 0.045);
  loft(glass, [
    [-1.46, belt - 0.07, belt, 0.91, 0.9],
    [-0.72, belt - 0.07, roof - 0.04, 0.93, 0.752],
    [end, belt - 0.07, roof - 0.04, 0.93, 0.752],
    [back, belt - 0.07, belt, 0.9, 0.88],
  ]);
  box("paint", 0, roof - 0.015, (end - 0.72) / 2, 1.57, 0.125, end + 0.8, 0.06);
  for (const s of sides) {
    // A, B and C pillars follow the side glass rake.
    for (const [a, b, c] of [
      [-1.46, -0.72, "paint"],
      [0.18, 0.18, graphite],
      [back, end, "paint"],
    ]) {
      const v = new T.Vector3(-s * 0.16, roof - belt, b - a);
      const pillar = new T.BoxGeometry(0.092, v.length(), 0.105);
      pillar.applyQuaternion(
        new T.Quaternion().setFromUnitVectors(
          new T.Vector3(0, 1, 0),
          v.normalize(),
        ),
      );
      add(pillar, c, s * 0.861, (roof + belt) / 2, (a + b) / 2);
    }
    box(
      chrome,
      s * 0.926,
      belt - 0.035,
      (back - 1.46) / 2,
      0.04,
      0.045,
      back + 1.46,
    );
    for (const z of [-1.03, 0.18, truck ? 1.04 : 1.22])
      box(graphite, s * 0.979, (belt + 0.43) / 2, z, 0.012, belt - 0.51, 0.019);
    for (const z of [-0.04, truck ? 0.82 : 0.98])
      box(chrome, s * 0.994, belt - 0.17, z, 0.044, 0.05, 0.19, 0.02);
    box(graphite, s * 1.03, belt + 0.08, -0.93, 0.28, 0.09, 0.1);
    box("paint", s * 1.12, belt + 0.13, -0.96, 0.22, 0.15, 0.19, 0.065);
    box(chrome, s * 1.12, belt + 0.13, -0.859, 0.17, 0.095, 0.016);
    box(ice, s * 0.656, belt - 0.21, front, 0.48, 0.15, 0.073, 0.035);
    box(amber, s * 0.89, belt - 0.21, front + 0.04, 0.06, 0.13, 0.09);
    box(
      red,
      s * 0.69,
      belt - 0.19,
      rear,
      truck ? 0.27 : 0.48,
      truck ? 0.32 : 0.16,
      0.08,
      0.038,
    );
    box(ice, s * 0.62, belt - 0.2, rear + 0.043, 0.105, 0.047, 0.01);
    if (wagon)
      box(graphite, s * 0.636, roof + 0.093, 0.65, 0.067, 0.1, 2.46, 0.03);
  }
  box(graphite, 0, belt - 0.27, front, 0.84, 0.31, 0.07, 0.03);
  for (let j = -1; j <= 1; j++)
    box(chrome, 0, belt - 0.27 + j * 0.082, front - 0.04, 0.74, 0.019, 0.012);
  box(white, 0, 0.58, rear + 0.012, 0.43, 0.14, 0.04);
  box(chrome, 0, 0.396, rear, 1.74, 0.088, 0.09, 0.035);
  if (truck) {
    box(graphite, 0, belt + 0.015, 1.9, 1.65, 0.055, 1.72);
    for (let i = -4; i <= 4; i++)
      box(0x414d56, i * 0.16, belt + 0.051, 1.94, 0.064, 0.045, 1.59);
    for (const s of sides)
      box("paint", s * 0.88, belt + 0.105, 1.93, 0.17, 0.29, 1.98, 0.04);
    box("paint", 0, belt + 0.09, 2.86, 1.88, 0.29, 0.16, 0.04);
    box(graphite, 0, belt + 0.1, 2.95, 0.35, 0.08, 0.02);
  }
  for (const z of [-1.53, truck ? 1.96 : 1.53]) {
    wheels(z, 0.955);
    for (const side of sides) {
      add(
        new T.TorusGeometry(0.396, 0.043, 6, 22, Math.PI).rotateY(Math.PI / 2),
        graphite,
        side * 0.983,
        0.36,
        z,
      );
    }
  }
  return finish(kind);
}

function tractor() {
  const { box, wheels, finish } = kit();
  box(graphite, 0, 0.78, 0, 2.38, 0.49, 6.4, 0.1);
  box("paint", 0, 2.1, -1.53, 2.5, 2.67, 3.31, 0.23);
  box("paint", 0, 3.48, -1.17, 2.35, 0.73, 2.47, 0.3);
  box(glass, 0, 2.66, -3.16, 2.23, 0.9, 0.14, 0.063);
  box(graphite, 0, 2.66, -3.24, 0.07, 0.91, 0.04);
  box(graphite, 0, 1.45, -3.18, 1.52, 1.19, 0.09, 0.04);
  for (let i = 0; i < 8; i++)
    box(chrome, 0, 1.01 + i * 0.13, -3.24, 1.4, 0.047, 0.027);
  for (let j = -2; j <= 2; j++)
    box(amber, j * 0.42, 3.26, -3.145, 0.16, 0.1, 0.08);
  for (const s of sides) {
    box(chrome, s * 1.255, 1.88, -1.85, 0.047, 0.075, 0.37);
    box(graphite, s * 1.251, 2.1, -1.45, 0.026, 1.96, 0.048);
    box(chrome, s * 1.27, 1.13, -2.32, 0.16, 0.081, 1.16);
    box(glass, s * 1.25, 2.6, -2.31, 0.049, 0.85, 1.31);
    box(chrome, s * 1.42, 2.45, -2.89, 0.19, 0.56, 0.19, 0.08);
    box(graphite, s * 1.28, 2.38, -2.89, 0.36, 0.07, 0.08);
    box(chrome, s * 1.02, 2.51, 0.29, 0.19, 3.01, 0.19, 0.09);
    box(ice, s * 0.965, 1.24, -3.168, 0.39, 0.24, 0.16, 0.04);
    box(chrome, s * 1.02, 0.8, -0.17, 0.55, 0.65, 1.52, 0.16);
  }
  for (const z of [-2.21, 1.55, 2.7]) wheels(z, 1.15, 0.53);
  return finish("tractor");
}

function trailer() {
  const { box, wheels, finish } = kit();
  box(graphite, 0, 1.16, 0, 2.36, 0.23, 12.7);
  box(white, 0, 2.72, 0, 2.55, 2.94, 12.8, 0.105);
  for (const s of sides) {
    box("paint", s * 1.28, 2.5, 0, 0.034, 0.58, 12.62);
    for (let j = -8; j <= 8; j++) {
      box(chrome, s * 1.299, 2.75, j * 0.73, 0.027, 2.77, 0.04);
      if (j % 2 === 0) box(amber, s * 1.29, 1.42, j * 0.73, 0.049, 0.081, 0.16);
    }
    box(0xa8b8c7, s * 0.63, 2.79, 6.408, 1.205, 2.68, 0.053);
    for (const k of [0.32, 0.92])
      box(graphite, s * k, 2.81, 6.462, 0.043, 2.55, 0.05);
    box(red, s * 0.95, 1.17, 6.38, 0.45, 0.18, 0.11);
  }
  box(chrome, 0, 0.62, 6.24, 2.38, 0.18, 0.19);
  for (const z of [3.5, 4.65, 5.8]) wheels(z, 1.14, 0.51);
  return finish("semi trailer");
}

function runabout() {
  const { box, wheels, loft, finish } = kit();
  box(chrome, 0, 0.49, -0.59, 0.15, 0.16, 8.04);
  box(graphite, 0, 0.52, 0.7, 2.04, 0.2, 5.47);
  for (const s of sides) {
    box(chrome, s * 0.87, 0.67, 0.4, 0.12, 0.26, 5.93);
    box(red, s * 0.93, 0.51, 3.45, 0.24, 0.13, 0.09);
    box(white, s * 1.11, 0.82, 1.47, 0.38, 0.1, 1.81, 0.041);
  }
  wheels(1, 1.1);
  wheels(1.91, 1.1);
  // Taper the bow and lift the gunwale from the transom to the tip.
  const hull = [
    [-3.79, 1.55, 1.7, 0.03, 0.044],
    [-3.19, 1.06, 1.64, 0.13, 0.63],
    [-2.21, 0.74, 1.55, 0.4, 1.03],
    [-0.94, 0.66, 1.48, 0.56, 1.18],
    [1.7, 0.66, 1.45, 0.71, 1.19],
    [3, 0.74, 1.47, 0.86, 1.13],
  ];
  loft("paint", hull);
  loft(
    white,
    hull.map(([z, b, t, l, h]) => [z, t - 0.07, t + 0.14, h, h + 0.017]),
  );
  box(graphite, 0, 1.64, 1.01, 1.94, 0.09, 3.55, 0.04);
  loft(glass, [
    [-1.14, 1.6, 1.61, 1, 1],
    [-0.67, 1.61, 2.24, 0.98, 0.89],
  ]);
  for (const s of sides) {
    box(chrome, s * 0.95, 1.906, -0.9, 0.053, 0.83, 0.053, 0.599);
    box(white, s * 1.04, 1.7, 0.91, 0.17, 0.3, 3.72, 0.072);
    box(white, s * 0.48, 1.92, 0.64, 0.67, 0.52, 0.42, 0.14);
    box(white, s * 0.48, 1.78, 0.27, 0.66, 0.21, 0.58, 0.08);
  }
  box(chrome, 0, 2.23, -0.67, 1.83, 0.043, 0.06);
  box(white, 0, 1.87, 2.4, 1.87, 0.43, 0.5, 0.16);
  box(graphite, 0, 1.54, 3.24, 0.65, 0.94, 0.58, 0.16);
  box(red, 0, 1.58, 3.535, 0.56, 0.09, 0.02);
  return finish("boat trailer");
}

function railcar(kind) {
  const { box, wheels, finish } = kit();
  const cab = kind === "locomotive",
    freight = kind === "container";
  box(graphite, 0, 1.24, 0, 4.44, 0.61, 19.28, 0.12);
  box(rubber, 0, 1, 0, 1.01, 0.5, 20.12);
  for (const s of sides) {
    box(rubber, 0, 0.8, s * 6.45, 3.6, 0.56, 4.39);
    for (const k of [-1.32, 1.32]) wheels(s * 6.45 + k, 1.59, 0.63);
  }
  if (freight) {
    box("paint", 0, 3.4, 0, 4.29, 3.78, 18.7, 0.078);
    for (let k = -12; k <= 12; k++) {
      box("paint", 0, 5.33, k * 0.74, 4.14, 0.09, 0.29);
      for (const s of sides)
        box("paint", s * 2.17, 3.4, k * 0.74, 0.105, 3.57, 0.29);
    }
    for (const s of sides)
      for (const k of [-1.63, -0.41, 0.41, 1.63])
        box(chrome, k, 3.4, s * 9.39, 0.08, 3.51, 0.065);
  } else if (kind === "diesel") {
    // Raised cab, narrow engine hood, radiator grilles and a pilot plow.
    box("paint", 0, 3.12, 1.25, 3.64, 3.34, 16.5, 0.19);
    box(graphite, 0, 4.78, 2.6, 3.29, 0.26, 13.2, 0.1);
    box("paint", 0, 3.76, -5.24, 4.6, 4.82, 4.89, 0.27);
    box(graphite, 0, 6.16, -5.28, 4.88, 0.32, 5.39, 0.13);
    box("paint", 0, 2.68, -8.34, 3.98, 2.51, 2.61, 0.25);
    box(graphite, 0, 1.08, -9.69, 4.62, 1.22, 0.47, 0.1);
    box(amber, 0, 2.11, -9.64, 3.85, 0.41, 0.11);
    for (const s of sides) {
      box(glass, s * 1.06, 5.04, -7.66, 1.94, 1.46, 0.19, 0.09);
      box(glass, s * 2.31, 5.07, -5.79, 0.13, 1.42, 2.87, 0.06);
      box(ice, s * 1.36, 3.2, -9.62, 0.53, 0.41, 0.15, 0.07);
      box(amber, s * 2.12, 1.62, 0, 0.25, 0.17, 18.44);
      box(chrome, s * 2.14, 2.69, 3.14, 0.086, 0.086, 12.39);
      for (let j = -2; j <= 9; j += 1.5)
        box(chrome, s * 2.14, 2.15, j, 0.075, 1.1, 0.075);
      for (let j = 0; j < 3; j++) {
        box(graphite, s * 1.819, 3.55, 0.1 + j * 3.55, 0.12, 1.57, 3.03);
        for (let k = -2; k <= 2; k++)
          box(
            0x55626c,
            s * 1.9,
            3.55 + k * 0.24,
            0.1 + j * 3.55,
            0.09,
            0.075,
            2.91,
          );
      }
    }
    for (const z of [1, 4, 7]) box(rubber, 0, 5.04, z, 2.19, 0.37, 1.05, 0.11);
  } else {
    box(white, 0, 3.44, 0, 4.76, 4.19, 19.46, 0.46);
    box("paint", 0, 2.07, 0, 4.79, 0.53, 19.48, 0.19);
    for (const s of sides) {
      for (let j = -4; j <= 4; j++) {
        const door = Math.abs(j) === 3;
        if (door) box(0x748693, s * 2.38, 3.35, j * 1.94, 0.085, 3.56, 1.68);
        box(glass, s * 2.4, 3.93, j * 1.94, 0.123, 1.44, 1.7, 0.059);
        box(
          j % 3 ? 0xf5c889 : 0x91dcf2,
          s * 2.465,
          4.43,
          j * 1.94,
          0.025,
          0.18,
          1.55,
        );
        if (door) box(graphite, s * 2.48, 3.39, j * 1.94, 0.055, 3.35, 0.075);
      }
      box(chrome, 0, 5.59, s * 4.95, 3.19, 0.36, 4.84, 0.14);
      for (let i = -4; i <= 4; i++)
        box(graphite, 0, 5.78, s * 4.95 + i * 0.45, 2.75, 0.036, 0.18);
      if (cab) {
        box(glass, s * 1.009, 3.9, -9.65, 1.94, 1.82, 0.46, 0.18);
        box(ice, 1.52 * s, 2.66, -9.78, 0.74, 0.36, 0.16, 0.07);
      } else box(graphite, 0, 3.46, s * 9.76, 3.63, 3.61, 0.41, 0.17);
    }
  }
  return finish(kind);
}

// Shared models, including the wheel assemblies. Only the paint varies.
export function fleet() {
  const models = new Map(),
    paints = new Map();
  return (kind, color) => {
    if (!models.has(kind)) {
      const build =
        {
          tractor,
          "semi trailer": trailer,
          "boat trailer": runabout,
          coach: railcar,
          container: railcar,
          locomotive: railcar,
          diesel: railcar,
        }[kind] || car;
      models.set(kind, build(kind));
    }
    const copy = models.get(kind).clone();
    const panel = copy.getObjectByName("paint");
    if (!paints.has(color)) {
      const material = panel.material.clone();
      material.color.set(color);
      paints.set(color, material);
    }
    panel.material = paints.get(color);
    return copy;
  };
}

export function train(parent, make, box, d, y, freight) {
  const cars = new T.Group();
  parent.add(cars);
  for (let j = 0; j < 10; j++) {
    const kind = !j
      ? freight
        ? "diesel"
        : "locomotive"
      : freight
        ? "container"
        : "coach";
    const car = make(
      kind,
      freight ? finishes[(j + 1) % 6] : d === 2084 ? 0xd53632 : 0x1675b9,
    );
    car.rotation.y = -Math.PI / 2;
    car.position.x = -j * 20;
    cars.add(car);
  }
  for (const side of sides) {
    box(0, y - 0.135, d + side * 1.57, 1040, 0.28, 0.26, 0x97a3ad);
    box(0, y - 2.36, d + side * 4.48, 1040, 0.38, 0.19, 0xd4983a);
  }
  for (let x = -518; x <= 518; x += 3)
    box(x, y - 0.395, d, 0.72, 0.21, 5.6, 0x554339);
  return (t, viewers) => {
    cars.visible = viewers.some((p) => Math.abs(p.z + d) < 1150);
    cars.position.set(
      T.MathUtils.euclideanModulo((t - d / 52) * 26 + 610, 1220) - 520,
      y,
      -d,
    );
  };
}

function roadLighting(headlights) {
  const geometry = new T.PlaneGeometry(1, 1, 12, 20).rotateX(-Math.PI / 2);
  const p = geometry.attributes.position,
    colors = [];
  for (let i = 0; i < p.count; i++) {
    const v = (p.getX(i) * 2) ** 4 + (p.getZ(i) * 2) ** 4;
    colors.push(
      0.004,
      0.008,
      0.018,
      0.82 * (1 - T.MathUtils.smoothstep(v, 0.13, 1)),
    );
  }
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  const layers = [geometry];
  // Fade two overlapping pools on the asphalt without a light per car.
  if (headlights)
    for (const side of sides) {
      const beam = new T.PlaneGeometry(1, 1, 8, 8).rotateX(-Math.PI / 2);
      const coords = beam.attributes.position,
        rgba = [];
      for (let i = 0; i < coords.count; i++) {
        const x = coords.getX(i),
          t = 0.5 - coords.getZ(i);
        coords.setXYZ(
          i,
          side * 0.26 + x * (0.32 + 0.72 * t),
          0.003,
          -0.37 - t * 1.13,
        );
        rgba.push(
          1,
          0.89,
          0.59,
          0.33 * (1 - 4 * x * x) * (1 - t) ** 2 * Math.min(t * 15, 1),
        );
      }
      beam.setAttribute("color", new T.Float32BufferAttribute(rgba, 4));
      layers.push(beam);
    }
  return new T.Mesh(
    mergeGeometries(layers),
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    }),
  );
}

export function highwayTraffic(parent, make, roadX, roadY, loopEnd) {
  const traffic = [],
    shade = roadLighting(false),
    lit = roadLighting(true);
  const pack = [
    "sedan",
    "wagon",
    "pickup",
    "sedan",
    "pickup",
    "wagon",
    "sedan",
  ];
  // A shared speed in each lane keeps following distances fixed.
  for (const lane of [-10.5, -3.5, 3.5, 10.5]) {
    const outer = Math.abs(lane) > 7;
    const dir = Math.sign(lane);
    for (let i = 0; i < 32; i++) {
      const boat = lane === 10.5 && i === 10;
      const semi = outer && i === (dir === 1 ? 15 : 18);
      const kind = boat
        ? "pickup"
        : semi
          ? "tractor"
          : pack[(i + (dir === 1 ? 0 : 2)) % pack.length];
      const color = finishes[(i + (outer ? 3 : 0) + (dir === 1 ? 1 : 0)) % 6];
      const start = i * 165 + (outer ? 54 : 0) + (dir < 0 ? 83 : 0);
      const speed = dir * (outer ? 13 : 18);
      function place(model, offset, length, width) {
        const vehicle = make(
          model,
          model === "boat trailer" ? 0x125ab9 : color,
        );
        const contact = (offset ? shade : lit).clone();
        contact.scale.set(width, 1, length);
        contact.position.set(0, 0.044, -0.05);

        const bounds = new T.Box3().setFromObject(vehicle).expandByScalar(0.3);
        bounds.min.y = 0;
        vehicle.add(contact);
        parent.add(vehicle);
        traffic.push({
          vehicle,
          start,
          speed,
          lane,
          offset,
          bounds,
          inverse: new T.Quaternion(),
        });
      }
      place(kind, 0, semi ? 8.1 : 6.48, semi ? 3.7 : 2.93);
      if (boat) place("boat trailer", 7.53, 9.55, 3.61);
      if (semi) place("semi trailer", 7.68, 15.6, 3.98);
    }
  }
  const scale = 1.66;
  const forward = new T.Vector3(),
    right = new T.Vector3(),
    up = new T.Vector3();
  const pose = new T.Matrix4();
  const point = (d, lane) =>
    new T.Vector3(roadX(d) + lane, roadY(d) + 0.034, -d);
  const local = new T.Vector3();
  function update(time, viewers) {
    for (const { vehicle, start, speed, lane, offset, inverse } of traffic) {
      const d =
        T.MathUtils.euclideanModulo(start + speed * time, loopEnd + 200) - 200;
      vehicle.visible = viewers.some((p) => Math.abs(d + p.z) < 720);
      if (!vehicle.visible) continue;
      const dir = Math.sign(speed);
      const center = point(d, lane);
      let a = d;
      if (offset) {
        // Solve for the axle position by chord length, even on a curved grade.
        const gap = offset * scale;
        a -= dir * gap;
        for (let j = 0; j < 3; j++)
          a = d + ((a - d) * gap) / point(a, lane).distanceTo(center);
      }
      vehicle.position.copy(point(a, lane));
      forward
        .subVectors(point(a + 2, lane), point(a - 2, lane))
        .normalize()
        .multiplyScalar(dir);
      right.set(dir, 0, 0);
      up.crossVectors(right, forward).normalize();
      right.crossVectors(forward, up);
      pose.makeBasis(right, up, forward.negate());
      vehicle.quaternion.setFromRotationMatrix(pose);
      vehicle.scale.setScalar(scale);
      inverse.copy(vehicle.quaternion).invert();
    }
  }
  update.hit = (p) =>
    traffic.some(
      ({ vehicle, bounds, inverse }) =>
        vehicle.visible &&
        Math.abs(p.z - vehicle.position.z) < 18 &&
        bounds.containsPoint(
          local
            .subVectors(p, vehicle.position)
            .applyQuaternion(inverse)
            .divideScalar(scale),
        ),
    );
  return update;
}

// The Alpine express uses the same batched materials as road traffic.
// Model forward is -Z. The railway orients each coach along its local +X.
export function alpineCoach(cab = false) {
  const { add, box, loft, finish } = kit();
  const enamel = 0xe21a27,
    ivory = 0xfff3d9,
    trim = 0x192531,
    steel = 0x758291;
  const front = cab ? -7.05 : -8.99,
    length = 8.99 - front,
    mid = (front + 8.99) / 2;
  box("paint", 0, 2.88, mid, 4.15, 3.94, length, 0.34);
  box(trim, 0, 1.02, 0, 3.78, 0.78, 17.65, 0.22);
  box(steel, 0, 4.8, mid, 3.99, 0.48, length, 0.22);
  box(0xe1e6e8, 0, 4.96, mid, 3.54, 0.25, length - 0.13, 0.11);
  // Two roof-mounted heat exchangers and longitudinal rain gutters.
  for (const j of [-1, 1]) {
    box(0xa5b0ba, 0, 5.19, j * 4.16, 2.14, 0.38, 3.8, 0.13);
    for (let k = -5; k <= 5; k++)
      box(trim, 0, 5.393, j * 4.16 + 0.256 * k, 1.74, 0.046, 0.119);
    box(steel, j * 1.66, 5.067, mid, 0.09, 0.104, length - 0.5);
    box(0x404954, j * 0.73, 5.13, 0, 0.12, 0.13, 4.52);
  }
  for (const s of sides) {
    box(ivory, s * 2.079, 1.99, mid, 0.038, 0.32, length - 0.45);
    box(0xffbe54, s * 2.081, 4.45, mid, 0.035, 0.063, length - 0.45);
    box(trim, s * 2.079, 3.3, 0, 0.049, 1.99, 11.9);
    for (let j = -3; j <= 3; j++) {
      box(glass, s * 2.115, 3.34, j * 1.69, 0.082, 1.71, 1.55, 0.039);
      box(steel, s * 2.16, 3.89, j * 1.69, 0.027, 0.045, 1.54);
    }
    for (const z of cab ? [7.32] : [-7.32, 7.32]) {
      box(trim, s * 2.08, 2.86, z, 0.066, 3.64, 2.17, 0.03);
      for (const k of sides) {
        box(0xb20f1f, s * 2.136, 2.89, z + k * 0.523, 0.062, 3.47, 0.99);
        box(glass, s * 2.18, 3.4, z + k * 0.523, 0.06, 1.57, 0.76);
        box(ivory, s * 2.18, 1.99, z + k * 0.523, 0.05, 0.32, 0.99);
        box(chrome, s * 2.21, 2.38, z + k * 0.14, 0.04, 0.38, 0.045);
      }
      box(steel, s * 2.07, 1.03, z, 0.42, 0.105, 2.16);
      box(amber, s * 2.13, 4.77, z, 0.085, 0.109, 0.36);
    }
    for (const z of [-5.95, 5.95]) {
      box(trim, s * 1.41, 0.65, z, 0.53, 0.68, 3.73, 0.14);
      for (const t of [-1.14, 1.14]) {
        for (const [x, r, w, color] of [
          [1.25, 0.53, 0.36, 0x101519],
          [1.46, 0.38, 0.12, steel],
          [1.62, 0.22, 0.28, trim],
          [1.8, 0.13, 0.1, chrome],
        ])
          add(
            new T.CylinderGeometry(r, r, w, 16).rotateZ(Math.PI / 2),
            color,
            s * x,
            0.65,
            z + t,
          );
      }
      box(steel, s * 1.75, 0.76, z, 0.18, 0.32, 1.13);
    }
    box(trim, s * 1.7, 0.96, 0, 0.47, 0.75, 6.3, 0.1);
    for (let i = -5; i <= 5; i++)
      box(steel, s * 1.944, 0.92, i * 0.51, 0.034, 0.44, 0.068);
  }
  // Corrugated rubber gangway and coupling between cars.
  box(trim, 0, 2.92, 9.12, 2.86, 3.44, 0.92, 0.22);
  for (let i = 0; i < 4; i++)
    box(0x414b55, 0, 2.9, 9.01 + i * 0.16, 2.97, 3.58, 0.074);
  if (cab) {
    loft("paint", [
      [-9.21, 1.13, 2.56, 1.64, 1.93],
      [-8.92, 0.87, 3.04, 1.96, 2.03],
      [-7.91, 0.9, 4.73, 2.07, 1.82],
      [-6.7, 0.93, 4.83, 2.06, 2.06],
    ]);
    box(steel, 0, 4.85, -7.21, 3.73, 0.36, 1.48, 0.17);
    box(trim, 0, 3.76, -8.536, 3.78, 2.01, 0.17, 0.08, 0.535);
    for (const s of sides) {
      box(glass, s * 0.897, 3.79, -8.63, 1.72, 1.77, 0.13, 0.06, 0.535);
      box(trim, s * 0.96, 3.42, -8.96, 1.26, 0.054, 0.066);
      box(glass, s * 2.034, 3.55, -7.45, 0.128, 1.54, 1.34, 0.06);
      box(trim, s * 1.34, 1.99, -9.19, 0.99, 0.65, 0.2, 0.1);
      box(ice, s * 1.34, 2.04, -9.31, 0.76, 0.265, 0.07, 0.031);
      box(red, s * 1.57, 1.78, -9.311, 0.25, 0.095, 0.062);
      box(ivory, s * 2.044, 1.99, -7.86, 0.06, 0.32, 2.12);
    }
    box(trim, 0, 4.62, -8.14, 1.34, 0.33, 0.17, 0.06);
    box(ice, 0, 4.64, -8.24, 0.57, 0.15, 0.07);
    box(ivory, 0, 2.28, -9.216, 1.58, 0.135, 0.066);
    box(ivory, 0, 2.11, -9.216, 0.136, 0.51, 0.067);
    box(0x373f49, 0, 1.05, -9.02, 3.72, 0.65, 0.62, 0.2);
    box(trim, 0, 1.23, -9.39, 0.64, 0.44, 0.69, 0.09);
  }
  const body = finish("Alpine express");
  body.rotation.y = -Math.PI / 2;
  for (const mesh of body.children) {
    mesh.receiveShadow = mesh.castShadow = mesh.name !== "lights";
    if (mesh.name === "paint") mesh.material.color.set(enamel);
    if (mesh.name === "windows") {
      // Approximate a sky and ridgeline reflection without extra scene renders.
      mesh.material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
          vec3 r = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
          float crest = .17+.06*sin(17.*r.x+4.*r.z)+.04*sin(36.*r.z+8.*r.x);
          float fresnel = pow(1.-max(0.,dot(normalize(vViewPosition),normal)),3.);
          vec3 reflection = mix(vec3(.018,.054,.075),vec3(.49,.71,.96),smoothstep(crest-.021,crest+.026,r.y));
          outgoingLight=outgoingLight*.33+reflection*(.44+.47*fresnel);
          #include <opaque_fragment>
        `,
        );
      };
    }
  }
  return body;
}
