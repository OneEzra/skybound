import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export function jet() {
  const model = new T.Group();
  const orange = 0xff5811,
    graphite = 0x212c3c,
    alloy = 0x798796,
    ink = 0x0b1119,
    ivory = 0xfff3d9;
  const parts = [];
  function surface(color, geo) {
    if (geo.index) geo = geo.toNonIndexed();
    geo.deleteAttribute("uv");
    const a = new Float32Array(geo.attributes.position.count * 3),
      c = new T.Color(color);
    for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
    geo.setAttribute("color", new T.BufferAttribute(a, 3));
    parts.push(geo);
  }
  function plate(color, ...points) {
    const v = [];
    for (let i = 2; i < points.length; i++)
      v.push(...points[0], ...points[i - 1], ...points[i]);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    surface(color, g);
  }
  // Elliptical cross sections from nose to tail, with separate dorsal fairing.
  function loft(color, x, sections) {
    const v = [],
      idx = [];
    const count = 32;
    sections.forEach(([z, y, w, h], j) => {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        v.push(x + w * Math.cos(a), y + h * Math.sin(a), z);
        if (j) {
          const k = j * count + i,
            l = j * count + ((i + 1) % count);
          idx.push(k - count, l - count, k, k, l - count, l);
        }
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    surface(color, g);
  }
  function bulb(color, x, y, z, r) {
    const o = new T.Mesh(
      new T.SphereGeometry(r, 10, 8),
      new T.MeshBasicMaterial({ color }),
    );
    o.position.set(x, y, z);
    model.add(o);
  }
  loft(graphite, 0, [
    [-2.18, 0, 0.003, 0.003],
    [-1.63, 0.01, 0.155, 0.166],
    [-0.94, 0.01, 0.245, 0.255],
    [-0.15, 0, 0.325, 0.31],
    [0.53, 0.02, 0.32, 0.252],
    [1.33, 0.03, 0.18, 0.13],
    [1.75, 0.03, 0.019, 0.025],
  ]);
  loft(orange, 0, [
    [-1.86, 0.128, 0.01, 0.01],
    [-0.87, 0.175, 0.216, 0.13],
    [-0.12, 0.185, 0.254, 0.16],
    [0.87, 0.179, 0.18, 0.143],
    [1.55, 0.1, 0.018, 0.029],
  ]);
  const glass = new T.Mesh(
    new T.SphereGeometry(1, 32, 16),
    new T.MeshStandardMaterial({
      color: 0x15394f,
      roughness: 0.144,
      metalness: 0.28,
    }),
  );
  glass.scale.set(0.219, 0.232, 0.727);
  glass.position.set(0, 0.275, -0.545);
  model.add(glass);
  for (const z of [-0.86, -0.27]) {
    const band = new T.TorusGeometry(0.212, 0.014, 6, 30, Math.PI);
    band.scale(1, 1.06, 1);
    band.translate(0, 0.274, z);
    surface(graphite, band);
  }
  for (const s of [-1, 1]) {
    const p = (x, y, z) => [x * s, y, z];
    // Swept, tapered airfoils with navigation lights and contrasting control surfaces.
    const wing = (x, t, h = 0) => {
      const u = (x - 0.2) / 2.07;
      const front = -0.97 + 1.59 * u,
        back = 0.82 + 0.137 * u;
      return p(
        x,
        0.092 + u * 0.089 + Math.sin(t * Math.PI) * (0.074 - 0.058 * u) + h,
        front + (back - front) * t,
      );
    };
    const cuts = [0, 0.06, 0.18, 0.43, 0.64, 0.68, 0.7, 0.97, 1];
    const spans = [0.2, 0.56, 1.16, 1.86, 2.19, 2.27];
    for (let i = 1; i < spans.length; i++) {
      const a = spans[i - 1],
        b = spans[i];
      for (let j = 1; j < cuts.length; j++) {
        const u = cuts[j - 1],
          v = cuts[j];
        const paint =
          i === 5
            ? ink
            : i === 4
              ? orange
              : j === 1
                ? alloy
                : j <= 4
                  ? orange
                  : j === 5
                    ? ivory
                    : j === 6
                      ? ink
                      : j === 7
                        ? graphite
                        : alloy;
        plate(paint, wing(a, u), wing(b, u), wing(b, v), wing(a, v));
      }
      plate(
        ink,
        wing(a, 1),
        wing(b, 1),
        wing(b, 1, -0.024),
        wing(a, 1, -0.024),
      );
      plate(
        graphite,
        wing(a, 0),
        wing(b, 0),
        wing(b, 1, -0.024),
        wing(a, 1, -0.024),
      );
      plate(
        ink,
        wing(a, 0.64, 0.003),
        wing(a + 0.014, 0.64, 0.003),
        wing(a + 0.014, 1, 0.003),
        wing(a, 1, 0.003),
      );
    }
    plate(
      graphite,
      wing(2.27, 0),
      wing(2.27, 1),
      p(2.34, 0.361, 1.014),
      p(2.34, 0.36, 0.92),
    );
    bulb(s < 0 ? 0xff3020 : 0x24ff95, ...p(2.28, 0.211, 0.867), 0.033);
    for (let j = 0; j < 3; j++) {
      const x = 1.43 + j * 0.092;
      plate(
        ivory,
        wing(x, 0.19, 0.008),
        wing(x + 0.046, 0.19, 0.008),
        wing(x + 0.11, 0.41, 0.008),
        wing(x + 0.064, 0.41, 0.008),
      );
    }
    // Horizontal stabilizers, fin caps and rudder seams.
    plate(
      graphite,
      p(0.17, 0.092, 0.83),
      p(1.092, 0.11, 1.592),
      p(1.082, 0.11, 1.82),
      p(0.19, 0.092, 1.61),
    );
    plate(
      orange,
      p(0.47, 0.105, 1.08),
      p(1.1, 0.12, 1.595),
      p(1.09, 0.12, 1.73),
      p(0.48, 0.105, 1.27),
    );
    plate(
      alloy,
      p(0.32, 0.115, 1.557),
      p(1.09, 0.12, 1.76),
      p(1.08, 0.12, 1.82),
      p(0.32, 0.115, 1.66),
    );
    const fin = (v, t, offset = 0) =>
      p(
        0.31 + 0.283 * v + offset,
        0.176 + 0.764 * v,
        0.035 + 1.23 * v + t * (1.438 - 0.999 * v),
      );
    for (const [a, b, c] of [
      [0, 0.69, graphite],
      [0.69, 0.75, ivory],
      [0.75, 0.97, orange],
      [0.97, 1, ink],
    ]) {
      plate(c, fin(a, 0), fin(b, 0), fin(b, 1), fin(a, 1));
    }
    plate(
      alloy,
      fin(0.12, 0.81, -0.004),
      fin(0.67, 0.81, -0.004),
      fin(0.67, 0.95, -0.004),
      fin(0.12, 0.95, -0.004),
    );
    plate(
      orange,
      fin(0.14, 0.2, -0.007),
      fin(0.53, 0.37, -0.007),
      fin(0.44, 0.6, -0.007),
    );
    plate(ink, fin(0, 1), fin(1, 1), fin(1, 1, 0.036), fin(0, 1, 0.036));
    bulb(0xfff1d5, ...fin(1, 0.86), 0.022);
    const x = 0.241 * s;
    loft(graphite, x, [
      [-0.84, 0.01, 0.07, 0.105],
      [-0.49, 0.015, 0.211, 0.21],
      [0.47, 0.023, 0.252, 0.238],
      [1.25, 0.024, 0.208, 0.208],
      [1.424, 0.024, 0.191, 0.191],
    ]);
    for (const z of [0.41, 0.86, 1.19, 1.344]) {
      loft(z === 1.344 ? alloy : ink, x, [
        [z, 0.024, 0.215, 0.22],
        [z + 0.026, 0.024, 0.217, 0.22],
      ]);
    }
    loft(alloy, x, [
      [1.36, 0.024, 0.211, 0.211],
      [1.528, 0.024, 0.176, 0.176],
    ]);
    loft(ink, x, [
      [1.532, 0.024, 0.179, 0.179],
      [1.535, 0.024, 0.001, 0.001],
    ]);
    for (let i = 0; i < 16; i++) {
      const lip = (j, r, z) => [
        x + r * Math.cos((j * Math.PI) / 8),
        0.024 + r * Math.sin((j * Math.PI) / 8),
        z,
      ];
      plate(
        i % 2 ? graphite : alloy,
        lip(i, 0.207, 1.387),
        lip(i + 1, 0.207, 1.387),
        lip(i + 1, 0.167, 1.572),
        lip(i, 0.167, 1.572),
      );
    }
    for (const [r, c, z] of [
      [0.133, 0xff7022, 1.541],
      [0.09, 0xffb255, 1.545],
      [0.042, 0xffe6ac, 1.548],
    ]) {
      const o = new T.Mesh(
        new T.CircleGeometry(r, 32),
        new T.MeshBasicMaterial({ color: c }),
      );
      o.position.set(x, 0.024, z);
      model.add(o);
    }
  }
  const mesh = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      metalness: 0.21,
      roughness: 0.47,
    }),
  );
  model.add(mesh);
  model.scale.setScalar(0.72);
  return model;
}
