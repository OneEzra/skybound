import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { cruise } from "./physics.js";

export const runUp = 1.35;

// Each sled starts at rest, leaves the lip at its vehicle's cruise speed,
// and releases at the original course origin.
export function onRail(pos, mode, remaining, altitude = 3450) {
  const t = T.MathUtils.clamp(1 - remaining / runUp, 0, 1);
  const ratio = (cruise[mode] * runUp) / 30;
  const distance =
    ratio >= 2 ? t ** ratio : t * t * (3 - ratio + (ratio - 2) * t);
  pos.z = 30 * (1 - distance);
  pos.y = altitude - 0.32 * (1 - T.MathUtils.smoothstep(distance, 0.76, 1));
  const rate =
    ratio >= 2
      ? ratio * t ** (ratio - 1)
      : 2 * t * (3 - ratio) + 3 * t * t * (ratio - 2);
  return (rate * 30) / runUp;
}
export function launchDeck(scene, terrain) {
  const root = new T.Group();

  scene.add(root);
  function build(make) {
    const pieces = [];
    function box(x, y, z, w, h, d, color, angle = 0) {
      const g = new T.BoxGeometry(w, h, d).rotateY(angle).translate(x, y, z);
      const c = new T.Color(color),
        colors = [];
      for (let i = 0; i < g.attributes.position.count; i++)
        colors.push(c.r, c.g, c.b);
      g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      pieces.push(g);
    }
    make(box);
    return new T.Mesh(
      mergeGeometries(pieces),
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }),
    );
  }
  const steel = 0x354153,
    white = 0xe8f4fa,
    dark = 0x192533;
  const lane = build((box) => {
    box(0, -0.48, 18, 9, 0.8, 36, steel);
    for (let j = 0; j < 36; j++)
      box(0, -0.055, j + 0.5, 8.94, 0.11, 0.98, j % 2 ? 0x495465 : 0x525e6d);
    for (const s of [-1, 1]) {
      box(3.6 * s, 0.01, 18, 0.13, 0.02, 36, white);
      box(0.51 * s, 0.045, 18, 0.12, 0.09, 36, dark);
      box(0.51 * s, 0.095, 18, 0.055, 0.012, 36, 0xc3ccd0);
      box(s * 3.9, -400, 31, 0.65, 800, 0.65, steel);
      box(s * 3.9, -400, 4, 0.65, 800, 0.65, steel);
      for (let j = 0; j < 36; j += 3) {
        box(s * 4.22, 0.08, j + 0.6, 0.36, 0.16, 1.18, dark);
        box(s * 4.22, 0.18, j + 0.6, 0.19, 0.055, 0.85, white);
        box(s * 1.93, 0.018, j + 1.5, 1.65, 0.03, 0.22, white, -s * 0.49);
      }
      for (let j = 0; j < 6; j++) {
        box(s * 4.4, 0.49, j * 6 + 0.16, 0.12, 1, 0.12, steel);
        box(s * 4.4, 1, j * 6 + 0.16, 0.19, 0.2, 0.19, 0xff5610);
      }
      box(s * 4.4, 0.84, 15.16, 0.065, 0.09, 30, steel);
    }
  });
  const rails = [-5, 0, 5].map((x, i) => {
    const base = lane.clone();
    base.position.x = x;
    const stripe = build((box) => {
      for (const s of [-1, 1]) {
        box(3.31 * s, 0.02, 18, 0.28, 0.035, 36, i === 2 ? 0x00bcff : 0xff5505);
        for (let z = 0; z < 36; z += 2)
          box(
            3.93 * s,
            0.015,
            z + 0.5,
            0.24,
            0.03,
            1,
            i === 2 ? 0x00bcff : 0xff5505,
          );
      }
    });
    const sled = build((box) => {
      box(0, 0.18, 0, 1.25, 0.18, 1.85, dark);
      box(0, 0.32, 0, 0.65, 0.23, 1.25, steel);
      box(0, 0.45, 0, 0.64, 0.08, 0.95, 0x131e27);
      for (const s of [-1, 1])
        box(s * 0.56, 0.28, 0, 0.1, 0.07, 1.75, 0xff6507);
    });
    base.add(stripe, sled);
    root.add(base);
    return { base, sled };
  });
  return (pilots) => {
    root.position.y = terrain.launchY - 1.05;
    root.visible = pilots.some((p) => p.z >= -8);
    rails.forEach(({ base, sled }, i) => {
      base.visible = pilots.length === 1 ? i === 1 : i !== 1;
      const pos = pilots[i === 2 ? 1 : 0];
      sled.visible = !!pos && pos.z > 0;
      if (pos) sled.position.z = pos.z;
    });
  };
}
