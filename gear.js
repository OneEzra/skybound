import { jet } from "./jet.js";
import * as T from "three";
const V = T.Vector3,
  orange = 0xff5306,
  dark = 0x141b24,
  black = 0x080c13,
  gray = 0x48515a,
  white = 0xfff6df;
export function gear(type) {
  const body = new T.Group();
  function mesh(g, c, x = 0, y = 0, z = 0) {
    let o = new T.Mesh(
      g,
      new T.MeshStandardMaterial({
        color: c,
        side: T.DoubleSide,
        roughness: 0.58,
      }),
    );
    o.position.set(x, y, z);
    body.add(o);
    return o;
  }
  function oval(c, x, y, z, w, h, d) {
    let o = mesh(new T.SphereGeometry(1, 24, 16), c, x, y, z);
    o.scale.set(w, h, d);
    return o;
  }
  function rod(c, a, b, r, s = r) {
    a = new V(...a);
    b = new V(...b);
    let o = mesh(
      new T.CylinderGeometry(s, r, a.distanceTo(b), 16),
      c,
      ...a.clone().lerp(b, 0.5).toArray(),
    );
    o.quaternion.setFromUnitVectors(new V(0, 1, 0), b.sub(a).normalize());
    return o;
  }
  function panel(c, ...p) {
    let g = new T.BufferGeometry().setFromPoints(p.map((a) => new V(...a)));
    let ind = [];
    for (let i = 2; i < p.length; i++) ind.push(0, i - 1, i);
    g.setIndex(ind);
    g.computeVertexNormals();
    return mesh(g, c);
  }
  if (type === 2) return jet();
  if (type === 0) {
    for (let s of [-1, 1]) {
      const q = (x, y, z) => [x * s, y, z];
      panel(
        orange,
        q(0.1, 0, -0.52),
        q(0.94, 0.04, -0.29),
        q(0.75, 0.015, 0.02),
        q(0.22, 0, 0.59),
      );
      panel(
        dark,
        q(0.12, 0.012, 0.31),
        q(0.78, 0.025, -0.015),
        q(0.74, 0.025, 0.08),
        q(0.23, 0.015, 0.62),
      );
      panel(
        white,
        q(0.18, 0.019, 0.13),
        q(0.84, 0.034, -0.16),
        q(0.82, 0.03, -0.12),
        q(0.18, 0.019, 0.21),
      );
      rod(orange, q(0.14, 0, -0.5), q(0.87, 0.04, -0.32), 0.13, 0.069);
      rod(dark, q(0.62, 0.046, -0.38), q(0.72, 0.046, -0.355), 0.094, 0.081);
      oval(black, ...q(0.952, 0.038, -0.305), 0.128, 0.053, 0.077);
      oval(black, ...q(0.89, 0.04, -0.24), 0.055, 0.044, 0.036);
      rod(dark, q(0.105, 0, 0.04), q(0.292, -0.085, 1.02), 0.128, 0.084);
      rod(orange, q(0.152, 0.045, 0.18), q(0.29, -0.046, 0.89), 0.095, 0.072);
      oval(black, ...q(0.3, -0.06, 1.043), 0.088, 0.115, 0.181);
      oval(gray, ...q(0.3, -0.055, 1.17), 0.076, 0.09, 0.069);
      for (let i = 0; i < 4; i++)
        rod(
          black,
          q(0.25, -0.11 + 0.034 * i, 1.225),
          q(0.35, -0.11 + 0.034 * i, 1.225),
          0.008,
        );
    }
    panel(
      orange,
      [-0.11, 0, 0.09],
      [0.11, 0, 0.09],
      [0.29, -0.08, 1],
      [-0.29, -0.08, 1],
    );
    panel(
      black,
      [-0.18, -0.039, 0.72],
      [0.18, -0.039, 0.72],
      [0.25, -0.074, 1.02],
      [-0.25, -0.074, 1.02],
    );
    oval(orange, 0, 0, -0.224, 0.25, 0.16, 0.53);
    oval(black, 0, 0.13, -0.18, 0.192, 0.109, 0.421);
    oval(dark, 0, 0.18, -0.16, 0.161, 0.077, 0.356);
    for (let s of [-1, 1])
      rod(orange, [s * 0.129, 0.214, -0.37], [s * 0.096, 0.218, 0.053], 0.012);
    for (let z of [-0.24, -0.17, -0.1])
      panel(
        white,
        [-0.065, 0.26, z],
        [0, 0.265, z - 0.036],
        [0.065, 0.26, z],
        [0, 0.265, z - 0.015],
      );
    oval(black, 0, 0.09, -0.738, 0.171, 0.177, 0.204);
    oval(orange, 0, 0.118, -0.76, 0.164, 0.163, 0.198);
    oval(dark, 0, 0.122, -0.76, 0.071, 0.17, 0.202);
  } else {
    // Curved, tensioned sail with a rigid leading edge and suspended harness.
    for (const s of [-1, 1]) {
      const wing = (u, v) => [
        s * 4.35 * u,
        1.12 - 0.25 * u + 0.22 * Math.sin(v * Math.PI) * (1 - u * 0.6),
        -1.65 + 2.75 * u + v * (2.4 - 1.88 * u),
      ];
      const stops = [0, 0.08, 0.23, 0.57, 0.64, 0.87, 1];
      for (let j = 0; j < 12; j++) {
        const a = j / 12,
          b = (j + 1) / 12;
        for (let k = 1; k < stops.length; k++) {
          const c = stops[k - 1],
            d = stops[k];
          panel(
            j === 11 || k === 1 || k === 6
              ? dark
              : k === 4 || j === 9
                ? white
                : orange,
            wing(a, c),
            wing(b, c),
            wing(b, d),
            wing(a, d),
          );
        }
      }
      rod(gray, wing(0, 0), wing(1, 0), 0.035);
      rod(gray, [0, 1.18, 0], [0.85 * s, -0.73, -0.44], 0.023);
      rod(black, [s * 0.85, -0.73, -0.44], wing(0.77, 0.03), 0.008);
      rod(black, [0, 1.86, -0.12], wing(0.77, 0.03), 0.007);
      rod(orange, [s * 0.14, -0.21, -0.34], [s * 0.48, -0.7, -0.5], 0.075);
      oval(black, s * 0.48, -0.7, -0.46, 0.08, 0.07, 0.1);
    }
    rod(gray, [0, 1.12, -1.65], [0, 1.11, 1.13], 0.035);
    rod(gray, [0, 1.12, 0], [0, 1.86, -0.12], 0.02);
    rod(black, [0, 1.1, 0], [0, 0, 0], 0.04);
    rod(gray, [-0.87, -0.73, -0.44], [0.87, -0.73, -0.44], 0.032);
    oval(black, 0, -0.23, 0.18, 0.22, 0.24, 1.01);
    oval(orange, 0, -0.19, 0.1, 0.231, 0.23, 0.79);
    oval(black, 0, -0.09, -0.76, 0.17, 0.19, 0.206);
    body.scale.setScalar(0.44);
    body.position.y = -0.19;
  }
  return body;
}
