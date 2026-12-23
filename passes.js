import { crossings, courseX, glide, railway } from "./alps.js";
import { canyonId, canyonGate, gateHeight } from "./canyon.js";
import * as T from "three";
import { MarchingCubes } from "three/addons/objects/MarchingCubes.js";

// Signed volume for each outcrop. Positive samples are solid rock.
export function rockPasses(land, id, height, material, noise) {
  const N = 56,
    half = N / 2;
  const builder = new MarchingCubes(N, material, false, false, 50000);
  builder.isolation = 0;
  const passes = [];
  function add(x, z, y, width, depth, kind, shear = 0) {
    const gap = kind === "cleft",
      bridge = kind === "arch";
    const w = width * 5.4,
      d = depth * 1.7;
    let low = height(x, z);
    for (let j = -1; j <= 1; j += 0.25)
      for (let i = -1; i <= 1; i += 0.25)
        low = Math.min(low, height(x + w * i, z + d * j));
    for (let j = -depth * 1.3; j <= depth * 1.3; j += 8) {
      const floor = height(x + shear * j, z + j);
      y = Math.max(y, floor + width * 0.77 - j * 0.22);
    }
    const h = width * 1.12;
    const top = y + h * (gap ? 3.8 : 2.85),
      base = low - 200,
      center = (base + top) / 2,
      halfY = (top - base) / 2;
    const field = builder.field;
    builder.normal_cache.fill(0);
    let k = 0;
    for (let iz = 0; iz < N; iz++) {
      const dz = (iz / half - 1) * d;
      for (let iy = 0; iy < N; iy++) {
        const dy = center + (iy / half - 1) * halfY - y;
        for (let ix = 0; ix < N; ix++) {
          const dx = (ix / half - 1) * w;
          const a = dx / width,
            b = dz / depth,
            c = dy / h;
          const n =
            noise((x + dx + dy * 0.33) / 68, (z + dz - dy * 0.65) / 69) - 0.5;
          const detail =
            noise((dx + dz * 0.44) / 22, (dy + dz * 0.29) / 20) - 0.5;
          const broken = n * 0.54 + detail * 0.27;
          const cutX = a - (shear * dz) / width - 0.1 * Math.sin(b * 2.7 + id);
          const cutY = c - (dz * 0.22) / h;
          const opening = gap
            ? Math.abs(cutX)
            : Math.sqrt(
                cutX ** 2 + (bridge ? Math.max(0, cutY) ** 2 : cutY ** 2),
              );
          const cap =
            (gap ? 1.96 : 1.69) +
            0.37 * Math.sin(a * 1.8 + id) * Math.min(1, Math.abs(a)) -
            0.23 * b * b -
            0.2 * a * a +
            0.55 * Math.abs(a) * 0.5;
          const surface =
            1 -
            Math.pow(Math.abs((a - 0.16 * Math.max(c, -3)) / 3.24), 2.4) -
            Math.pow(Math.abs(b), 2.5) -
            Math.max(-0.53, c * 0.23);
          field[k++] = Math.min(
            surface + broken * 0.75,
            cap - c + broken * 0.62,
            opening - 1 + broken * 0.49,
            4.8 - Math.abs(a),
            1.46 - Math.abs(b),
          );
        }
      }
    }
    builder.update();
    const geo = new T.BufferGeometry();
    const attrs = builder.geometry.attributes;
    for (const key of ["position", "normal"])
      geo.setAttribute(
        key,
        new T.BufferAttribute(attrs[key].array.slice(0, builder.count * 3), 3),
      );
    geo.scale(w, halfY, d);
    geo.translate(x, center, z);
    const p = geo.attributes.position,
      sh = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const side = Math.abs(p.getZ(i) - z) / depth;
      sh[i] = gap
        ? 1
        : 0.15 +
          0.85 *
            T.MathUtils.smoothstep(
              Math.max(side, (p.getY(i) - y) / h),
              0.45,
              1,
            );
    }
    geo.setAttribute("shade", new T.BufferAttribute(sh, 1));
    const outcrop = new T.Mesh(geo, material);
    outcrop.castShadow = id === 1 || id === 2 || id === canyonId;
    land.add(outcrop);
    const volume = field.slice();
    function solid(p) {
      const u = ((p.x - x) / w + 1) * half,
        v = ((p.y - center) / halfY + 1) * half,
        t = ((p.z - z) / d + 1) * half;
      if (u < 1 || v < 1 || t < 1 || u >= N - 2 || v >= N - 2 || t >= N - 2)
        return false;
      const i = Math.floor(u),
        j = Math.floor(v),
        l = Math.floor(t);
      const start = i + j * N + l * N * N;
      const mix = T.MathUtils.lerp;
      function plane(k) {
        return mix(
          mix(volume[k], volume[k + 1], u - i),
          mix(volume[k + N], volume[k + N + 1], u - i),
          v - j,
        );
      }
      return mix(plane(start), plane(start + N * N), t - l) > 0;
    }
    passes.push({ x, z, y, width, kind, depth, solid, shear });
  }
  if (id === canyonId) {
    for (const [d, w, depth, kind] of [
      [909, 100, 84, "arch"],
      [1849, 90, 102, "cleft"],
      [2789, 91, 128, "tunnel"],
      [3729, 85, 96, "arch"],
      [4669, 80, 93, "cleft"],
      [5609, 86, 95, "arch"],
      [6549, 78, 106, "tunnel"],
    ]) {
      const shear = (canyonGate(d - 45) - canyonGate(d + 45)) / 90;
      add(canyonGate(d), -d, gateHeight(d), w, depth, kind, shear);
    }
    builder.geometry.dispose();
    return passes;
  }
  const shift = [0, 40, -16][id];
  if (id !== 0) {
    add(34 + shift, -909, 3205, 93, 65, "arch", -0.22);
    add(-627, -1849, 2950, 62, 104, "cleft", 0.12);
  } else
    for (const d of crossings) {
      passes.push({
        x: courseX(d),
        y: glide(d),
        z: -d,
        width: 35,
        depth: 26,
        kind: "rail",
        shear: 0,
        solid(p) {
          const q = railway(-p.z);
          return Math.abs(p.x - q.x) < 5 && p.y > q.y - 11 && p.y < q.y + 1;
        },
      });
    }
  add(-139, -2789, 2699, 75, 143, "tunnel", -0.28);
  add(46, -3729, Math.max(1920, height(46, -3729) + 165), 55, 80, "arch", 0.22);
  add(
    520,
    -4669,
    Math.max(1400, height(520, -4669) + 135),
    43,
    109,
    "tunnel",
    -0.16,
  );
  for (const [x, z] of [
    [-1460, -4030],
    [1300, -2650],
    [-900, 940],
    [1080, -5850],
  ]) {
    const y = height(x, z) + 164;
    add(x, z, y, 52, 85, x < 0 ? "cleft" : "arch");
  }
  builder.geometry.dispose();
  return passes;
}
