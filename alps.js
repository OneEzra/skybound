import { ringOpacity } from "./route.js";
import { firTier, masonry, forest } from "./alpineLight.js";
import { alpineCoach } from "./vehicles.js";
import * as T from "three";
// The bridge openings and tunnel walls share coordinates with flight collision tests.
const alpineGates = [
  { d: 439, x: 0, r: 16, name: "Viaduct", points: 750 },
  { d: 1144, x: 0, r: 13, name: "Station", points: 900 },
  { d: 1379, x: 0, r: 10, name: "Snow gallery", points: 1500 },
];
function gatePass(g) {
  return {
    x: g.x,
    y: glide(g.d),
    z: -g.d,
    depth: g.d === 1379 ? 97 : 9,
    width: g.r,
    shear: 0,
    kind: "precision",
    gate: g,
    solid(p) {
      const d = -p.z,
        y = p.y - glide(d),
        x = p.x;
      if (g.d === 439) {
        if (Math.abs(d - 439) > 7 || Math.abs(x) > 148 || y > 26) return false;
        const offset = Math.abs(x - 42 * Math.round(x / 42)),
          rise = p.y - glide(439);
        return rise < -4
          ? offset >= 17
          : rise > 13 || offset ** 2 + (rise + 4) ** 2 > 17 ** 2 || rise > 12;
      }
      if (g.d === 1144)
        return (
          Math.abs(d - 1144) < 10 &&
          Math.abs(x) < 23 &&
          y < 22 &&
          (Math.abs(x) > 14 || y > 12 || y < -12)
        );
      return (
        d >= 1279 &&
        d <= 1479 &&
        x >= -41 &&
        x <= 17 &&
        y < 22 &&
        (y > 12 || y < -12 || x > 12 || (x < -12 && x > -17))
      );
    },
  };
}
function addPass(part, girder, height, rand, parent) {
  const expert = new T.Mesh(
    new T.TorusGeometry(6.8, 0.33, 10, 64),
    new T.MeshBasicMaterial({
      color: 0x44ffea,
      transparent: true,
      opacity: ringOpacity,
    }),
  );
  expert.position.set(-42, glide(439), -439);
  expert.userData.wreathRadius = expert.geometry.parameters.radius;
  parent.add(expert);
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4;
    part(
      -42 + 7.4 * Math.cos(a),
      glide(439) + 7.4 * Math.sin(a),
      -439,
      1,
      0.7,
      1,
      0xffffff,
      a,
    );
  }
  for (let cable of [0, 1]) {
    const line = (x) =>
      new T.Vector3(
        x,
        glide(1220) + 65 + x * 0.19 + 0.001 * x * x,
        -1220 - 6 * cable,
      );
    for (let x = -180; x < 181; x += 20) {
      girder(line(x), line(x + 20), 0.13, 0.13, 0x292f34);
      if (x % 60 === 0) {
        const p = line(x);
        part(x, p.y - 2, p.z, 0.18, 4, 0.18, 0x293336);
        part(x, p.y - 5, p.z, 4, 3, 3, 0xd63321);
        part(x, p.y - 4.7, p.z, 4.1, 1.6, 3.1, 0x253545);
      }
    }
  }
  const dark = 0x283944,
    cream = 0xd9c5a8,
    amber = 0xffba49,
    red = 0xba3421,
    ice = 0xe6f1ff;
  const y = glide(439);
  for (let i = -3; i <= 3; i++) {
    const x = i * 42;
    for (let j = 0; j < 24; j++) {
      const a = ((j + 0.5) * Math.PI) / 24,
        cs = Math.cos(a),
        sn = Math.sin(a);
      part(
        x + 19 * cs,
        y - 4 + 19 * sn,
        -439,
        2.78,
        4.4,
        14,
        j % 2 ? 0xa99782 : 0xc1b29e,
        a,
      );
      const top = 20 * sn - 4;
      part(
        x + 20 * cs,
        y + (top + 20) / 2,
        -439,
        Math.max(1.6, 3 * sn),
        21 - top,
        12,
        0x908579,
      );
    }
    for (const side of [-1, 1]) {
      const px = x + side * 21;
      part(px, y - 51, -439, 8, 95, 13, 0x887869);
      for (let k = 0; k < 20; k++)
        part(px, y - 5 - k * 4, -439, 8.2, 0.32, 13.3, 0x695f57);
      part(px, y - 4, -439, 10, 2, 15, cream);
      part(px, y + 9, -439, 5, 24, 12, 0x877762);
      part(x + side * 15.9, y - 5, -431.8, 1, 6, 0.5, amber);
    }
    part(x, y + 21, -439, 42, 4, 15, dark);
    part(x, y + 23, -439, 42, 0.65, 15.5, ice);
    for (let k = -20; k < 21; k += 4)
      part(x + k, y + 24, -432, 0.26, 2, 0.3, dark);
    part(x, y + 25, -432, 42, 0.22, 0.32, dark);
  }
  // Station concourse above the platforms, followed by a covered rail gallery.
  for (const s of [-1, 1]) {
    part(s * 18, glide(1144) - 35, -1144, 8, 105, 18, 0x625048);
    for (let k = 0; k < 8; k++)
      part(s * 18, glide(1144) + 10 - k * 4, -1134.8, 7, 0.6, 0.6, cream);
    part(s * 12.8, glide(1144), -1134, 1, 14, 1, amber);
  }
  part(0, glide(1144) + 16, -1144, 47, 8, 19, 0x783823);
  part(0, glide(1144) + 20, -1144, 51, 1.7, 23, ice);
  for (let i = -10; i <= 10; i++)
    part(2 * i, glide(1144) + 16, -1134, 1.7, 4, 1, i % 3 ? 0xffcf7b : dark);
  for (let d = 1279; d < 1479; d += 5) {
    const v = (x, h, z) => new T.Vector3(x, glide(z) + h, -z);
    for (const [x, h, w, b, c] of [
      [-12, 15, 57, 6, 0x555f66],
      [-12, -15, 57, 6, dark],
      [-39, 0, 4, 30, dark],
      [14, 0, 4, 30, 0x53606a],
      [-14.5, 0, 5, 30, 0x44505b],
    ]) {
      girder(v(x, h, d), v(x, h, d + 5), w, b, c);
    }
    for (const s of [-1, 1]) {
      girder(v(s * 11.6, -5, d), v(s * 11.6, -5, d + 5), 0.45, 0.52, amber);
      if ((d - 1279) % 20 === 0) {
        part(11.45 * s, glide(d), -d, 0.8, 24, 0.9, 0x859099);
        part(10.9 * s, glide(d) + 5, -d, 0.6, 4, 0.95, 0xffed99);
        part(0, glide(d) + 11.5, -d, 23, 1, 1, 0x99a6b5);
      }
    }
  }
  // Ski lodges arranged on stepped terraces beside the rails.
  for (let i = 0; i < 32; i++) {
    const d = 980 + (i % 8) * 42 + (i % 3) * 4,
      x = 51 + Math.floor(i / 8) * 31 + rand() * 8,
      h = height(x, -d),
      size = 11 + rand() * 7;
    part(x, h - 22, -d, 22, 58, 21, 0x897666);
    part(x, h + 2, -d, 20, 10, 19, cream);
    part(x, h + 1, -d, 25, 1, 23, ice);
    part(x, h + size * 0.5 + 4, -d, 21, size, 20, 0x794832);
    for (const s of [-1, 1]) {
      part(x + s * 6, h + size + 5, -d, 14, 2, 24, dark, -s * 0.43);
      part(x + s * 6, h + size + 6, -d, 14, 0.7, 24, ice, -s * 0.43);
      for (let j = -8; j <= 8; j += 4) {
        part(x + j, h + size, -d + 10.1, 2.4, 3, 0.4, amber);
        part(x - 10.6, h + size, -d + j, 0.4, 3, 2.4, amber);
      }
      part(x - 11, h + size - 2, -d, 2, 0.6, 22, dark);
    }
  }
  for (let j = 0; j < 2; j++) {
    const d = 1050 + j * 80;
    part(-43, glide(d) - 35, -d, 15, 80, 44, cream);
    part(-43, glide(d) + 6, -d, 19, 2, 47, red);
    for (let k = -18; k <= 18; k += 4)
      part(-35, glide(d) + 1, -d + k, 0.6, 4, 3, dark);
  }
}

var alpineTick;
const crossings = [909, 1849],
  glide = (d) => 3450 - (d * 14) / 52;
function courseX(d) {
  return (
    12 * Math.sin(d / 147) * Math.sin((Math.PI * d) / 909) -
    139 * T.MathUtils.smoothstep(d, 1900, 2789)
  );
}
// Both ends lie inside solid terrain, beyond the covered approaches.
const railStart = -135,
  railEnd = 2560;
const portals = [-95, 2495];
function railway(d) {
  const span = Math.min(...crossings.map((c) => Math.abs(c - d)));
  const turn = Math.tanh((909 - d) / 64) * Math.tanh((1849 - d) / 64);
  const baseSide =
    turn *
    (31 +
      12 * Math.sin(d / 120) +
      43 * (1 - T.MathUtils.smoothstep(span, 55, 190)));
  const side = T.MathUtils.lerp(
    baseSide,
    -28 - courseX(d),
    T.MathUtils.smoothstep(d, 1000, 1210) *
      (1 - T.MathUtils.smoothstep(d, 1500, 1670)),
  );
  return new T.Vector3(
    courseX(d) +
      side +
      210 * T.MathUtils.smoothstep(d, 2110, 2460) +
      150 * (1 - T.MathUtils.smoothstep(d, 0, 195)) +
      0.003 * Math.min(0, d) ** 2 +
      0.0048 * Math.max(0, d - 2300) ** 2,
    glide(d) - 8 + 61 * (1 - T.MathUtils.smoothstep(span, 65, 405)),
    -d,
  );
}
function alpineFloor(x, z, y) {
  const d = -z,
    offset = Math.abs(x - courseX(d));
  const weight =
    T.MathUtils.smoothstep(d, 0, 170) *
    (1 - T.MathUtils.smoothstep(d, 2110, 2500)) *
    (1 - T.MathUtils.smoothstep(offset, 115, 295));
  const gorge = Math.min(...crossings.map((c) => Math.abs(c - d)));
  const floor =
    glide(d) -
    53 -
    89 * (1 - T.MathUtils.smoothstep(gorge, 25, 225)) +
    Math.min(245, Math.max(0, offset - 42) * 1.38) +
    8 * Math.sin(d / 53 + x / 37) +
    5 * Math.sin(d / 19 - x / 33);
  return T.MathUtils.lerp(y, floor, weight);
}
function railZ(x) {
  return -3050 + 55 * Math.sin(x / 150);
}
function terrace(x, z, y) {
  const dist = Math.hypot((x + 140) * 0.8, z + 3170);
  const mix = 1 - T.MathUtils.smoothstep(dist, 108, 205);
  return y + (1758 - y) * mix;
}
function alpineVillage(parent, height) {
  let seed = 341;
  const rand = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const cube = new T.BoxGeometry(1, 1, 1),
    fir = firTier(),
    batch = new Map();
  const dummy = new T.Group();
  function part(x, y, z, w, h, d, color, rz = 0, ry = 0, shape = cube) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(0, ry, rz, "YXZ");
    dummy.updateMatrix();
    if (!batch.has(shape)) batch.set(shape, []);
    batch.get(shape).push([dummy.matrix.clone(), color]);
  }
  function finish(target) {
    for (const [geo, items] of batch) {
      if (geo === fir) {
        forest(target, geo, items);
        continue;
      }
      const mesh = new T.InstancedMesh(
        geo,
        new T.MeshStandardMaterial({ roughness: 1 }),
        items.length,
      );
      items.forEach(([matrix, color], j) => {
        mesh.setMatrixAt(j, matrix);
        mesh.setColorAt(j, new T.Color(color));
      });
      masonry(mesh.material);
      mesh.castShadow = mesh.receiveShadow = true;
      target.add(mesh);
    }
    batch.clear();
  }
  const slate = 0x354051,
    wood = 0x783d24,
    snow = 0xf4f9ff;
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 7; col++) {
      if ((col === 3 && row < 3) || rand() < 0.12) continue;
      let x = -239 + col * 33 + rand() * 6,
        z = -3110 - row * 36 + rand() * 6,
        y = height(x, z),
        h = 8 + rand() * 5;
      if (Math.abs(y - 1758) > 2 || Math.abs(z - railZ(x)) < 19) continue;
      part(x, y + 1, z, 17, 7, 14, 0xe9d6b6);
      part(
        x,
        y + (h + 4) / 2,
        z,
        17,
        h - 4,
        14,
        [wood, 0x99512d, 0x52332b][col % 3],
      );
      const beam = 0x442315;
      for (let k = 0; k <= 12; k++)
        part(x, y + 4 + k * 0.43, z, 17.15, 0.065, 14.12, beam);
      for (let j of [-8, -4, 0, 4, 8])
        part(x + j, y + 4.8, z + 7.28, 0.38, 9.8, 0.38, beam);
      for (let j = -8; j <= 8; j += 0.58)
        part(x + j, y + 5.83, z + 9.1, 0.24, 1.3, 0.19, 0xab6236);
      part(x, y + 6.48, z + 9.1, 18, 0.21, 0.32, beam);
      part(x, y + 4.52, z + 8, 18, 0.44, 2.4, beam);
      part(x, y + 2, z + 7.22, 2.1, 4, 0.32, wood);
      part(x, y + h + 0.8, z + 7.22, 1.6, 1.6, 0.24, 0xffb64d);
      for (let j of [-6, -2, 2, 6]) {
        for (let a of [-1, 1])
          part(x + j + a * 1.38, y + 7, z + 7.23, 0.62, 2.75, 0.19, 0x2f554a);
        part(x + j, y + 7, z + 7.3, 0.13, 2.6, 0.14, beam);
        part(x + j, y + 7, z + 7.3, 2, 0.14, 0.14, beam);
        part(x + j, y + 8.41, z + 7.3, 3.6, 0.22, 0.45, beam);
      }
      for (let side of [-1, 1]) {
        if (side === 1)
          for (let a = 0; a < 7; a++)
            part(x, y + h + a * 0.65, z, 17 - a * 2.4, 0.75, 14, wood);
        part(x + side * 5, y + h + 2.3, z, 11.6, 1.1, 17, slate, -side * 0.48);
        part(x + side * 5, y + h + 2.95, z, 11.6, 0.45, 17, snow, -side * 0.48);
        part(x, y + 5, z + side * 8, 18, 0.55, 2.5, wood);
        for (let j = -6; j <= 6; j += 4) {
          part(
            x + j,
            y + 7,
            z + side * 7.1,
            2,
            2.55,
            0.25,
            rand() < 0.38 || j === 2 ? 0xffba55 : 0x243949,
          );
          part(x + j, y + 2, z + side * 7.1, 2, 2.9, 0.25, slate);
        }
      }
      part(x + 5, y + h + 4, z - 3, 1.7, 6, 1.7, 0x874033);
    }
  for (let j = 0; j < 2300; j++) {
    const x = rand() * 1150 - 650,
      z = -2550 - rand() * 1300,
      y = height(x, z),
      h = 13 + rand() * 21;
    if (
      (x > -310 && x < 40 && z > railZ(x) && z < railZ(x) + 140) ||
      Math.abs(z - railZ(x)) < 12 ||
      Math.hypot((x + 140) * 0.8, z + 3170) < 122 ||
      y > 2240
    )
      continue;
    part(x, y + h * 0.22, z, 1.2, h * 0.65, 1.2, wood);
    const tone = [0x204b42, 0x305c47, 0x133a37, 0x466348][j % 4];
    for (let k = 0; k < 4; k++) {
      let r = h * (0.21 - 0.036 * k);
      part(
        x,
        y + h * (0.31 + 0.17 * k),
        z,
        r,
        h * 0.41,
        r,
        tone,
        0,
        rand() * 3,
        fir,
      );
      if (k === 3 && rand() < 0.58)
        part(x, y + h * 0.89, z, r * 0.76, h * 0.31, r * 0.76, snow, 0, 0, fir);
    }
  }
  const track = 1814;
  for (let x = -760; x < 760; x += 8) {
    const z = railZ(x),
      a = -Math.atan((55 / 150) * Math.cos(x / 150)),
      y = height(x, z);
    part(x, track - 2, z, 9, 3, 6.8, 0x82766a, 0, a);
    for (let side of [-1, 1])
      part(x, track - 0.25, z + side * 1.3, 9, 0.5, 0.28, slate, 0, a);
    if (x % 32 === 0 && y < track - 3) {
      part(x, (track + y) / 2 - 6, z, 5, track - y + 10, 5.8, 0x978c80);
      part(x, track - 5, z, 11, 4, 6, 0x95867a, 0, a);
    }
  }
  // batch
  finish(parent);
  // Use the same centerline for the sleepers, rolling stock and bridge deck.
  const steel = 0x334453,
    oxide = 0xa13d28,
    stone = 0x887f75;
  function girder(a, b, width, depth, color) {
    const delta = b.clone().sub(a),
      center = a.clone().lerp(b, 0.5);
    dummy.position.copy(center);
    dummy.scale.set(width, depth, delta.length() + 0.12);
    dummy.rotation.set(
      Math.atan2(-delta.y, Math.hypot(delta.x, delta.z)),
      Math.atan2(delta.x, delta.z),
      0,
      "YXZ",
    );
    dummy.updateMatrix();
    batch.get(cube).push([dummy.matrix.clone(), color]);
  }
  part(0, 0, 0, 0.01, 0.01, 0.01, steel);
  function point(d, side = 0, rise = 0) {
    const p = railway(d),
      dx = railway(d + 1).x - p.x,
      len = Math.hypot(dx, 1);
    return p.add(new T.Vector3(side / len, rise, (side * dx) / len));
  }
  for (let d = railStart; d < railEnd; d += 5) {
    const p = point(d),
      bottom = height(p.x, p.z);
    const span = Math.min(...crossings.map((c) => Math.abs(c - d)));
    girder(point(d, 0, -2), point(d + 5, 0, -2), 7, 3, stone);
    for (const s of [-1, 1]) {
      girder(point(d, 1.25 * s), point(d + 5, 1.25 * s), 0.24, 0.32, steel);
      girder(
        point(d, 3.2 * s, -0.6),
        point(d + 5, 3.2 * s, -0.6),
        0.48,
        0.65,
        steel,
      );
      if (span < 110) {
        girder(point(d, 3 * s, -10), point(d + 5, 3 * s, -10), 0.8, 0.9, oxide);
        girder(
          point(d, 3 * s, d % 10 ? -10 : -3),
          point(d + 5, 3 * s, d % 10 ? -3 : -10),
          0.54,
          0.54,
          oxide,
        );
      }
    }
    for (let k = 0; k < 5; k += 2.5)
      girder(
        point(d + k, -2, -0.32),
        point(d + k, 2, -0.32),
        0.45,
        0.27,
        0x533b32,
      );
    if (d < portals[0] || d >= portals[1]) {
      // Snow sheds follow the grade right into the hillside.
      for (const s of [-1, 1]) {
        girder(
          point(d, s * 4.6, 2.4),
          point(d + 5, s * 4.6, 2.4),
          2.2,
          11,
          slate,
        );
      }
      girder(point(d, 0, 8), point(d + 5, 0, 8), 12, 2, stone);
      girder(point(d, 0, 9.25), point(d + 5, 0, 9.25), 12.5, 0.7, snow);
      girder(point(d, 0, -2.5), point(d + 5, 0, -2.5), 11.8, 2, stone);
    }
    if (d % 40 === 0 && span > 47 && p.y > bottom + 4) {
      let foot = bottom;
      for (const x of [-4, 4])
        for (const z of [-4, 4])
          foot = Math.min(foot, height(p.x + x, p.z + z));
      const h = p.y - foot;
      part(p.x, foot + h / 2 - 5, p.z, 6, h + 6, 6, stone);
      part(p.x, p.y - 5, p.z, 10, 4, 10, slate);
      part(p.x, p.y - 3.48, p.z, 10.24, 0.32, 10.24, snow);
      part(p.x, p.y - 7.25, p.z, 8.7, 0.65, 8.7, stone);
      part(p.x, foot + h * 0.23 - 5, p.z, 8, h * 0.46 + 8, 8, stone);
    }
  }
  // Stone entrance frames and signal lamps mark the two tunnel mouths.
  for (const d of portals) {
    const p = railway(d);
    const yaw = -Math.atan(railway(d + 1).x - p.x);
    const outward = d < 0 ? -1 : 1;
    function block(x, y, z, w, h, l, color) {
      const lateral = x * Math.cos(yaw) + z * Math.sin(yaw);
      const along = z * Math.cos(yaw) - x * Math.sin(yaw);
      part(p.x + lateral, p.y + y, p.z + along, w, h, l, color, 0, yaw);
    }
    let base = -5;
    for (const x of [-8, 0, 8])
      for (const z of [-3, 3])
        base = Math.min(
          base,
          height(
            p.x + x * Math.cos(yaw) + z * Math.sin(yaw),
            p.z + z * Math.cos(yaw) - x * Math.sin(yaw),
          ) -
            p.y -
            8,
        );
    block(0, (base - 2) / 2, 0, 16, -base - 2, 6, stone);
    for (const s of [-1, 1]) {
      block(s * 5.8, 3, 0, 4.6, 11, 5, stone);
      for (let j = 0; j < 8; j++)
        block(
          s * 5.8,
          -1.4 + j * 1.31,
          2.55 * outward,
          4.7,
          1.22,
          0.4,
          j % 2 ? 0xaca08d : 0x9c9080,
        );
      block(4.38 * s, 4.9, 2.88 * outward, 0.95, 2.1, 0.6, slate);
      block(4.38 * s, 5.28, 3.21 * outward, 0.58, 0.58, 0.16, 0xffbd36);
    }
    block(0, 8.6, 0, 17, 3, 6, slate);
    block(0, 10.35, 0, 17.4, 0.7, 6.4, snow);
    for (let j = -5; j <= 5; j++)
      block(
        j * 1.47,
        8.54,
        3.05 * outward,
        1.4,
        1.96,
        0.32,
        j % 2 ? 0xa39885 : 0xb7ab98,
      );
  }
  // Dense, uneven fir stands with smaller saplings and interrupted snow lines.
  for (let j = 0; j < 2700; j++) {
    const d = 110 + rand() * 2120,
      x = courseX(d) + (rand() < 0.5 ? -1 : 1) * (43 + rand() * 145),
      y = height(x, -d);
    if (
      Math.abs(x - railway(d).x) < 10 ||
      Math.sin(x / 32 + d / 51) + rand() < 0.11 ||
      y > glide(d) + 98
    )
      continue;
    const h = 8 + rand() * 22,
      tint = [0x174638, 0x2e5042, 0x254337, 0x416250][j % 4];
    part(x, y + h * 0.15, -d, 0.8, h * 0.64, 0.8, wood);
    for (let k = 0; k < 5; k++) {
      const radius = h * (0.225 - k * 0.035),
        level = y + h * (0.28 + k * 0.14);
      const angle = rand() * 6.28;
      part(x, level, -d, radius, h * 0.36, radius, tint, 0, angle, fir);
      if (k > 0 && rand() < 0.57)
        part(
          x,
          level + h * 0.019,
          -d,
          radius * 0.92,
          h * 0.32,
          radius * 0.92,
          0xd7e6ef,
          0,
          angle,
          fir,
        );
    }
  }
  // batch
  finish(parent);
  addPass(part, girder, height, rand, parent);
  finish(parent);
  const cars = [];
  const coach = alpineCoach();
  for (let j = 0; j < 8; j++) {
    const car = new T.Group();
    const body =
      j === 0
        ? alpineCoach(true)
        : j === 7
          ? cars[0].children[0].clone()
          : coach.clone();
    if (j === 7) body.rotation.y = Math.PI / 2;
    car.add(body);
    cars.push(car);
    parent.add(car);
  }
  // Beyond the last flyunder the line swings across the slope. Advance by
  // track length here so the turn does not suddenly accelerate the train.
  const bendStart = 2300;
  const distances = [0];
  for (let d = bendStart; d < railEnd + 160; d++)
    distances.push(distances.at(-1) + railway(d).distanceTo(railway(d + 1)));
  function enginePosition(seconds) {
    const d = 248 + 41 * seconds;
    if (d <= bendStart) return d;
    const length = d - bendStart;
    const i = distances.findIndex((v) => v >= length);
    if (i < 0) return railEnd + 160;
    return (
      bendStart +
      i -
      1 +
      (length - distances[i - 1]) / (distances[i] - distances[i - 1])
    );
  }
  alpineTick = (seconds) => {
    const front = enginePosition(seconds);
    let d = front;
    for (const car of cars) {
      car.visible = d > railStart && d < railEnd;
      const p = railway(d),
        t = railway(d + 1).sub(p);
      car.position.copy(p);
      car.rotation.set(
        0,
        Math.atan2(1, t.x),
        Math.atan2(t.y, Math.hypot(t.x, 1)),
        "YXZ",
      );
      // Fit the coupler spacing to the bend between successive cars.
      let gap = 18.75 / t.length();
      for (let i = 0; i < 2; i++) gap *= 18.75 / p.distanceTo(railway(d - gap));
      d -= gap;
    }
  };
  alpineTick(0);
}

export {
  alpineTick,
  glide,
  crossings,
  railStart,
  railEnd,
  courseX,
  railway,
  alpineFloor,
  terrace,
  alpineVillage,
  alpineGates,
  gatePass,
};
