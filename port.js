import { ringOpacity } from "./route.js";
import { fleet, highwayTraffic, train as railTraffic } from "./vehicles.js";
import { factory, factoryStart } from "./factory.js";
import * as T from "three";
import { glide } from "./alps.js";
// Each pair shares a ring index. Each detour eases back to the main line.
const forks = [
  {
    name: "Ridge dive",
    tip: "Left high · Dive right",
    range: [440, 790, 990, 1370],
    rings: [674, 909, 1144],
    offset: (d) => [portX(d) + 49, glide(d) - 31],
  },
  {
    name: "Commuter express",
    tip: "Highway · Rail arch left",
    range: [1550, 1840, 2319, 2700],
    rings: [1849, 2084, 2319],
    offset: (d) => [portX(d) - 59, glide(d) + 10],
  },
  {
    name: "Underpass",
    tip: "Skybridge · Dive below",
    range: [3490, 3700, 4199, 4540],
    rings: [3729, 3964, 4199],
    offset: (d) => [portX(d), glide(d) - 29],
  },
  {
    name: "Factory rafters",
    tip: "Weave through the pipes · Climb above the pipes",
    range: [5220, 5580, 6100, 6390],
    rings: [5609, 5844, 6079],
    offset: (d) => [portX(d) - 9, glide(d) + 54],
  },
  {
    name: "Storm drain",
    tip: "Keep left · Dive right",
    range: [6765, 6940, 7960, 8170],
    rings: [7019, 7254, 7489, 7724, 7959],
    offset: (d) => [portX(d) + 54, glide(d) - 7],
  },
  {
    name: "Freight alley",
    tip: "Crane boost · Alley left",
    range: [8450, 8660, 9369, 9580],
    rings: [8664, 8899, 9134, 9369],
    offset: (d) => [portX(d) - 58, glide(d) - 14],
  },
  {
    name: "Outer span",
    tip: "Center span · Bank left",
    range: [10300, 10640, 10900, 11240],
    rings: [10544, 10779, 11014],
    offset: (d) => [portX(d) - 151, glide(d) - 6],
  },
];
function alternate(d, axis, base) {
  const f = forks.find((f) => d >= f.range[0] && d <= f.range[3]);
  return f
    ? T.MathUtils.lerp(base, f.offset(d)[axis], bump(d, ...f.range))
    : base;
}
function forkDecor(box) {
  const glow = 0x38ffdc,
    metal = 0x314758;
  // Support the alternate subway and city openings with lighted beams.
  for (const d of [2084, 3729, 3964, 4199, 5609, 6079, 10779]) {
    const x = routeX(d, true),
      y = routeY(d, true);
    for (const side of [-1, 1]) {
      const a = x + side * 17;
      box(a, y - 3, d, 2.5, 31, 4, metal, true);
      box(a, y, d - 2.1, 1, 18, 0.3, glow);
    }
    box(x, y - 17, d, 37, 3, 4, metal, true);
    box(x, y - 15.4, d - 2, 28, 0.75, 1, glow);
  }
  for (const d of [8664, 9134, 9369]) {
    const x = routeX(d, true),
      y = routeY(d, true);
    box(x, y + 15, d, 53, 5, 12, 0x317782, true);
    box(x, y + 12, d - 6, 31, 1, 1, glow);
    for (const s of [-1, 1]) box(x + s * 19, y - 32, d, 4, 92, 7, metal, true);
  }
}
function showChoices(pos, course) {
  for (const b of bonusRings)
    b.ring.visible =
      !course[b.index].userData.hit && Math.abs(pos.z + b.d) < 780;
}
function collectChoice(pos, course, award) {
  for (const b of bonusRings) {
    if (Math.abs(b.d + pos.z) > 3 || b.ring.position.distanceTo(pos) > 10)
      continue;
    const gate = course[b.index];
    if (gate.userData.hit) continue;
    gate.userData.hit = true;
    gate.visible = b.ring.visible = false;
    award(b, gate);
  }
}

// Two channels through the ridge. Both rejoin before the power lines.
const bump = (d, a, b, c, e) =>
  T.MathUtils.smoothstep(d, a, b) * (1 - T.MathUtils.smoothstep(d, c, e));
const fork = (d) => bump(d, 440, 790, 990, 1370);
const mainX = (d) =>
  portX(d) -
  35 * fork(d) +
  bump(d, 1500, 1750, 2650, 2980) * 25 * Math.sin((d - 2084) / 110) +
  bump(d, 3350, 3800, 4500, 4850) * 13 * Math.sin((d - 3500) / 130) +
  bump(d, 5200, 5540, 6400, 6800) * 34 * Math.sin((d - 5320) / 152);
const mainY = (d) =>
  glide(d) -
  26 * bump(d, 2170, 2420, 2550, 2890) +
  22 * bump(d, 3350, 3660, 3780, 4100) -
  24 * bump(d, 4150, 4490, 4650, 5050) +
  16 * bump(d, 5220, 5470, 5600, 5890) -
  18 * bump(d, 6020, 6280, 6410, 6750) +
  8 * bump(d, 6870, 7030, 7100, 7370) -
  8 * bump(d, 7370, 7500, 7600, 7890) -
  14 * bump(d, 8490, 8760, 8990, 9340);
const routeX = (d, expert = false) =>
  expert ? alternate(d, 0, mainX(d)) : mainX(d);
const routeY = (d, expert = false) =>
  expert ? alternate(d, 1, mainY(d)) : mainY(d);
let bonusRings = [];
const roadEnd = factoryStart + 288;
function roadX(d) {
  if (d >= factoryStart)
    return portX(d) + 80 * T.MathUtils.smoothstep(d, 5320, 5490);
  const sway =
    32 * Math.sin(d / 135) * (1 - T.MathUtils.smoothstep(d, 2300, 3050));
  const clearance = Math.min(
    ...[439, 1379, 2084, 2789].map((n) => Math.abs(d - n)),
  );
  return (
    portX(d) -
    91 * bump(d, 6560, 6910, 7950, 8070) +
    T.MathUtils.lerp(sway, -39, bump(d, 475, 690, 1110, 1350)) *
      T.MathUtils.smoothstep(clearance, 30, 180)
  );
}
function roadY(d) {
  return glide(d) - 53 - 20 * T.MathUtils.smoothstep(d, 2120, 3100);
}
export function roadClearance(p) {
  const d = -p.z;
  if (d < -300 || d >= roadEnd || Math.abs(p.x - roadX(d)) >= 15)
    return Infinity;
  return p.y >= roadY(d) ? p.y - roadY(d) : Infinity;
}
function buildHighway(parent, box) {
  // Joined strips share endpoints, including along the bends and grade changes.
  const colors = new Map();
  function strip(d, e, left, right, h, color, h2 = h) {
    const a = [roadX(d) + left, roadY(d) + h, -d],
      b = [roadX(d) + right, roadY(d) + h2, -d],
      c = [roadX(e) + left, roadY(e) + h, -e],
      f = [roadX(e) + right, roadY(e) + h2, -e];
    if (!colors.has(color)) colors.set(color, []);
    colors.get(color).push(...a, ...b, ...c, ...c, ...b, ...f);
  }
  const ink = 0x243441,
    cream = 0xd4d7c9,
    gold = 0xffbd50;
  for (let d = -300; d < roadEnd; d += 6) {
    if (d >= factoryStart) {
      // The bend hides the vehicle wrap point, even from road level.
      strip(d, d + 6, -17, 17, 11.9, 0x172331);
      for (const side of [-1, 1]) {
        const edge = side * 16.8;
        strip(d, d + 6, edge, edge, -6, 0x273549, 12);
        strip(d, d + 6, side * 0.6, side * 0.6, 0, 0x192532, 12);
        if ((d - factoryStart) % 18 === 0)
          box(
            roadX(d) + side * 8,
            roadY(d) + 11.65,
            d,
            9,
            0.25,
            1.2,
            cream,
            false,
            0,
            true,
          );
      }
    }
    strip(d, d + 6, -15, 15, 0, ink);
    strip(d, d + 6, -0.3, 0.3, 0.13, gold);
    for (const side of [-1, 1]) {
      // Continuous edge girders and guardrails follow the road grade.
      strip(d, d + 6, side * 15, side * 15, 0, 0x454d5d, -1.38);
      strip(d, d + 6, side * 14.87, side * 14.87, 0.65, 0x8595a3, 1.13);
      strip(d, d + 6, side * 14.65, side * 15.05, 1.13, 0xd0d3c9);
      if (d % 12 === 0) {
        box(
          roadX(d) + side * 14.87,
          roadY(d) + 0.5,
          d,
          0.22,
          1.2,
          0.28,
          0x435166,
        );
        box(
          roadX(d) + side * 14.87,
          roadY(d) + 1.17,
          d,
          0.35,
          0.14,
          0.39,
          0xffad35,
        );
      }
      strip(d, d + 6, side * 14 - 0.35, side * 14 + 0.35, 0.14, cream);
      if (d % 12 === 0)
        strip(d, d + 6, side * 7 - 0.17, side * 7 + 0.17, 0.12, cream);
    }
    if (d % 36 === 0) {
      box(roadX(d), roadY(d) - 21, d, 5, 40, 6, 0x596275);
      box(roadX(d), roadY(d) - 2.52, d, 27, 2.74, 5, 0x53606a, false, 0, true);
    }
  }
  for (const [color, data] of colors) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(data, 3));
    g.computeVertexNormals();
    parent.add(
      new T.Mesh(g, new T.MeshStandardMaterial({ color, side: T.DoubleSide })),
    );
  }
  box(
    roadX(factoryStart),
    roadY(factoryStart) + 6,
    factoryStart - 1,
    1.4,
    12,
    5,
    0x89949b,
    true,
  );
  box(roadX(roadEnd), roadY(roadEnd) + 5, roadEnd, 34, 14, 2, 0x101825, true);
}
function flightFeatures(parent, box) {
  bonusRings = [];
  forkDecor(box);
  for (const f of forks)
    for (const d of f.rings) {
      const ring = new T.Mesh(
        new T.TorusGeometry(10, 0.53, 8, 64),
        new T.MeshBasicMaterial({
          color: 0x20ffdc,
          transparent: true,
          opacity: ringOpacity,
        }),
      );
      ring.position.set(routeX(d, true), routeY(d, true), -d);
      ring.userData.wreathRadius = ring.geometry.parameters.radius;
      parent.add(ring);
      bonusRings.push({ d, ring, index: (d - 204) / 235, name: f.name });
    }
  // Join the cut rock faces along the highway instead of stacking blocks.
  const points = [],
    colors = [];
  function section(d) {
    const top = ridgeTop(d);
    return [-1, 1]
      .map((side) =>
        [0, 0.3, 0.63, 0.92, 1].map((t, k) => [
          portX(d) + side * (12 + (1 - t) * (3 + 1.3 * Math.sin(d * 0.17 + k))),
          T.MathUtils.lerp(glide(d) - 84, top, t),
          -d,
        ]),
      )
      .map((row, i) => (i ? row.reverse() : row))
      .flat();
  }
  function face(a, b, c, tint) {
    const color = new T.Color(tint);
    points.push(...a, ...b, ...c);
    for (let j = 0; j < 3; j++) colors.push(color.r, color.g, color.b);
  }
  let prev = section(710);
  for (let d = 710; d < 1090; d += 10) {
    const next = section(d + 10);
    for (let k = 1; k < next.length; k++) {
      const tint =
        k === 5
          ? 0x51734d
          : [0x625b55, 0x81776c, 0x766c62, 0x6c625a][(d / 10 + k * 3) % 4];
      face(prev[k - 1], prev[k], next[k], tint);
      face(prev[k - 1], next[k], next[k - 1], tint);
      if (d === 710 || d === 1080) {
        const edge = d === 710 ? prev : next;
        face(edge[0], edge[k - 1], edge[k], 0x75695f);
      }
    }
    prev = next;
    const x = portX(d),
      y = glide(d);
    box(
      portX(d + 5) + 43,
      glide(d + 5) - 12,
      d + 5,
      64,
      4,
      10.03,
      0x394552,
      true,
      0,
      true,
    );
    for (const offset of [20, 59])
      box(
        portX(d + 5) + offset,
        glide(d + 5) - 14.1,
        d + 5,
        0.61,
        0.29,
        8,
        0x47e5cd,
        false,
        0,
        true,
      );
    if (d % 40 === 0) {
      box(x + 70, y - 48, d, 5, 74, 6, 0x617581, true);
      box(x + 67, y - 35, d, 1, 22, 6, 0x23eedc);
    }
  }
  const rock = new T.BufferGeometry();
  rock.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  rock.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  rock.computeVertexNormals();
  parent.add(
    new T.Mesh(
      rock,
      new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }),
    ),
  );
}
function ridgeTop(d) {
  return (
    glide(d) - 33 + 62 * bump(d, 710, 795, 1000, 1090) + 8 * Math.sin(d / 21)
  );
}
function ridgeHit(p) {
  const d = -p.z;
  if (d < 710 || d > 1090) return false;
  const t = T.MathUtils.smoothstep(p.y, glide(d) - 84, ridgeTop(d));
  return Math.abs(p.x - portX(d)) < 12 + 3 * (1 - t) && p.y < ridgeTop(d);
}

function addDistricts(parent, box, passage, rand) {
  const black = 0x172e40,
    white = 0xe5e8df,
    gold = 0xffbd48,
    red = 0xbe4329,
    glass = 0x2f6376,
    steel = 0x64737e,
    mint = 0x48e8dc;
  const paint = new T.MeshStandardMaterial({ roughness: 0.73 }),
    moves = [],
    make = fleet();
  function train(d, freight) {
    const y = glide(d) + 29;
    box(0, y - 3, d, 1040, 5, 9, black, true);
    for (let x = -510; x <= 510; x += 60) {
      box(x + portX(d), y - 87, d, 6, 166, 7, steel, true);
      box(x + portX(d), y - 7, d, 17, 5, 9, white);
    }
    moves.push(railTraffic(parent, make, box, d, y, freight));
  }
  // Hillside pines and homes along a winding elevated road.
  const trees = [],
    trunk = new T.Group();
  for (let j = 0; j < 3700; j++) {
    const d = rand() * 2060,
      x = portX(d) + (rand() < 0.5 ? -1 : 1) * (57 + rand() * 655),
      h = 12 + rand() * 30;
    if (
      Math.abs(x - portX(d)) < 107 ||
      Math.sin(x / 45 + d / 88) + rand() < -0.15
    )
      continue;
    const y = portFloor(x, d);
    for (let k = 0; k < 3; k++) {
      trunk.position.set(x, y + h * (0.14 + 0.25 * k), -d);
      trunk.scale.set(h * (0.24 - 0.05 * k), h * 0.72, h * (0.24 - 0.05 * k));
      trunk.updateMatrix();
      trees.push([trunk.matrix.clone(), [0x183f37, 0x245548, 0x416b59][j % 3]]);
    }
  }
  const grove = new T.InstancedMesh(
    new T.CylinderGeometry(0, 1, 1, 8),
    paint,
    trees.length,
  );
  trees.forEach(([m, c], i) => {
    grove.setMatrixAt(i, m);
    grove.setColorAt(i, new T.Color(c));
  });
  parent.add(grove);
  buildHighway(parent, box);
  const traffic = highwayTraffic(parent, make, roadX, roadY, roadEnd - 42);
  trafficHit = traffic.hit;
  moves.push(traffic);
  flightFeatures(parent, box);
  for (let d = 150; d < 3040; d += 48)
    for (const s of [-1, 1])
      for (let j = 0; j < (d < 1550 ? 1 : 5); j++) {
        if (d < 1550 && rand() < 0.58) continue;
        const x = portX(d) + s * (81 + j * 44),
          y = portFloor(x, d),
          h = 11 + rand() * 17;
        box(
          x,
          y - 8,
          d,
          27,
          2 * h + 16,
          24,
          rand() < 0.45 ? 0xb2a392 : 0xe1cfb8,
          true,
        );
        for (const sign of [-1, 1])
          box(
            x + sign * 7,
            y + h + 3,
            d,
            17,
            1.8,
            27,
            rand() < 0.18 ? black : 0x8c4538,
            false,
            -sign * 0.42,
          );
        for (let k = -9; k <= 9; k += 6)
          box(x + k, y + h - 4, d - 12.2, 3.8, 4, 0.5, k % 3 ? glass : gold);
      }
  for (const d of [439, 1379]) {
    const x = portX(d),
      y = glide(d);
    passage(d, 23, 650, "Transmission pass");
    for (const s of [-1, 1]) {
      const a = x + s * 36;
      box(a, y - 15, d, 3, 156, 4, steel, true);
      for (let j = -6; j < 5; j++) {
        box(a, y + j * 12, d, 15, 1, 3, j % 2 ? white : red);
        for (const k of [-1, 1])
          box(a + k * 6, y + j * 12 + 6, d, 1, 13, 2, red, false, k * 0.29);
      }
      box(a, y + 64, d, 2, 3, 2, red);
    }
    for (let j = -35; j <= 35; j++)
      box(x + j, y + 25 + j * j * 0.012, d, 1.2, 0.65, 1, black, true);
  }
  train(2084, false);
  train(2789, false);
  train(8429, true);
  for (const d of [2084, 2789, 8429]) passage(d, 19, 850, "Rail crossing");
  for (let d = 2350; d < 3110; d += 180) {
    const x = portX(d) + 90,
      y = glide(d);
    box(x, y - 15, d, 6, 159, 6, gold, true);
    box(x - 32, y + 65, d, 135, 5, 5, gold, true);
    for (let k = -5; k <= 5; k++) box(x, y + k * 12, d, 8, 1, 8, black);
    box(x - 70, y + 53, d, 0.7, 23, 0.7, black);
  }
  factory(parent, box, inlet, outlet, roadX(factoryStart));
  for (const d of [5609, 6079, 6549]) {
    const x = routeX(d),
      y = routeY(d);
    passage(d, 16, 900, "Pipe rack");
    for (const s of [-1, 1]) {
      box(x + 23 * s, y, d, 6, 52, 14, gold, true);
      box(portX(d) + 52 * s, y - 41, d, 7, 103, 14, steel, true);
      box(x, y + 23 * s, d, 160, 9, 12, red, true);
      box(x, y + 18 * s, d - 6, 40, 0.75, 1, mint);
    }
  }
  // Suspension span before the two harbor runways.
  const d = 10779,
    y = glide(d);
  passage(d, 25, 1200, "Harbor bridge");
  box(0, y + 32, d, 1650, 8, 27, black, true);
  for (const s of [-1, 1]) {
    box(s * 102, y - 30, d, 14, 278, 34, red, true);
    box(s * 102, y + 110, d, 5, 4, 5, gold);
    for (let k = 0; k <= 240; k++) {
      const h = 40 + 0.0066 * (k <= 102 ? k : Math.max(0, 204 - k)) ** 2;
      box(s * k, y + h, d - 12, 1.5, 2, 2, red);
      if (k % 7 === 0)
        box(s * k, y + (h + 34) / 2, d - 12, 0.85, h - 34, 0.85, steel);
    }
  }
  return (t, viewers) => moves.forEach((update) => update(t, viewers));
}

// A solid embankment with two bored channels. Coordinates follow the descending valley.
const inlet = 6940,
  outlet = 7950;
const bores = [
  { x: 0, y: 0, r: 25, tint: 0xffb449 },
  { x: 54, y: -7, r: 19, tint: 0x30ffe0 },
];
function sewerHit(p) {
  const d = -p.z;
  if (d < inlet || d > outlet) return false;
  const x = p.x - portX(d),
    y = p.y - glide(d);
  if (Math.abs(p.x) > 205 || y > 42) return false;
  return !bores.some((b) => {
    const h = y - b.y,
      w = Math.abs(x - b.x);
    return (
      h > -b.r * 0.72 + 0.55 &&
      Math.hypot(w, h) < b.r - 1.1 &&
      !(w > b.r * 0.56 && h < -b.r * 0.55)
    );
  });
}
function sewer(parent, box) {
  const clock = { value: 0 };
  const shader = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { time: clock },
    vertexShader: `attribute vec3 detail;
 varying vec3 st;
 varying vec3 world;
 void main(){
  world=position;st=detail;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
    fragmentShader: `uniform float time;
 varying vec3 st;
 varying vec3 world;
 float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.54);}
 void main(){
  float d=-world.z;
  float zone=floor(st.z+.5);
  float lamp=exp(-abs(mod(d-6940.+16.,32.)-16.)*.23);
  vec3 glow=mod(zone,2.)<.5?vec3(1.,.55,.18):vec3(.12,1.,.84);
  vec2 uv=st.xy;
  vec3 col;
  if(zone<2.){
   vec2 q=uv/vec2(2.5,1.12);
   q.x+=.5*mod(floor(q.y),2.);
   vec2 mortar=min(fract(q),1.-fract(q));
   float edge=smoothstep(.012,.06,min(mortar.x,mortar.y));
   float wet=sin(uv.x*2.7+.24*sin(uv.y))*.5+.5;
   vec3 clay=mix(vec3(.39,.255,.18),vec3(.19,.31,.31),zone);
   float rib=1.-smoothstep(.6,.8,abs(mod(d-6940.+32.,64.)-32.));
   col=mix(clay,vec3(.32,.37,.36),rib)*(.45+.52*hash(floor(q)))*(.56+.44*edge);
   col*=.85+.14*wet+.11*hash(floor(uv*10.));
   col+=glow*lamp*(.08+.25*pow(abs(sin(uv.y/(zone<.5?25.:19.))),8.));
   col+=vec3(.01,.09,.05)*smoothstep(.6,1.,wet);
  }else if(zone<4.){
   float ripple=sin(uv.y*3.-time*5.+3.*sin(uv.x*.6+time))*sin(uv.y*1.7-time*3.+uv.x*.9);
   float sheen=pow(.5+.5*ripple,4.);
   col=vec3(.016,.15,.15)+vec3(.08,.15,.14)*sheen;
   col+=glow*(.06+sheen*.8)*(.25+lamp)*smoothstep(3.,13.,abs(uv.x));
  }else{
   vec2 q=uv/vec2(6.,3.);
   q.x+=.5*mod(floor(q.y),2.);
   vec2 edge=min(fract(q),1.-fract(q));
   float block=smoothstep(.01,.04,min(edge.x,edge.y));
   col=vec3(.27,.32,.31)*(.8+.25*hash(floor(q)))*(.65+.35*block);
   col+=vec3(.01,.035,.015)*sin(uv.x*.24+sin(uv.y*.1));
   if(zone>4.5)col=vec3(.16,.29,.19)*(.65+.36*hash(floor(uv*1.5))+.18*sin(uv.x*.2+sin(uv.y*.15))); 
   if(zone>5.5)col=vec3(.29,.33,.31)*(.7+.23*hash(floor(uv*3.))); 
   if(zone>6.5)col=zone<7.5?vec3(1.,.72,.29):vec3(.12,1.,.82);
  }
  gl_FragColor=vec4(mix(col,vec3(.15,.24,.29),smoothstep(45.,580.,distance(cameraPosition,world))),1.);
 }`,
  });
  const xyz = [],
    detail = [];
  function point(d, x, y, u, v, type) {
    return [portX(d) + x, glide(d) + y, -d, u, v, type];
  }
  function quad(a, b, c, e) {
    for (const p of [a, b, c, a, c, e]) {
      xyz.push(...p.slice(0, 3));
      detail.push(...p.slice(3));
    }
  }
  // Radial edges meet the corners of each half of the headwall exactly.
  bores.forEach(({ x, y, r, tint }, i) => {
    const left = i ? 29 : -64,
      right = i ? 118 : 29;
    const angles = Array.from({ length: 65 }, (_, k) => (k * Math.PI) / 32);
    for (const a of [left, right])
      for (const b of [-100, 42])
        angles.push((Math.atan2(a - x, b - y) + 2 * Math.PI) % (2 * Math.PI));
    angles.sort((a, b) => a - b);
    function rim(d, a, face = false, outer = false) {
      const s = Math.sin(a),
        c = Math.cos(a);
      const radius = outer
        ? Math.min(
            (s > 0 ? right - x : x - left) / Math.max(0.0001, Math.abs(s)),
            (c > 0 ? 42 - y : y + 100) / Math.max(0.0001, Math.abs(c)),
          )
        : r;
      const X = x + s * radius,
        Y = y + c * radius;
      return face ? point(d, X, Y, X, Y, 4) : point(d, X, Y, d, a * r, i);
    }
    for (let j = 1; j < angles.length; j++) {
      const a = angles[j - 1],
        b = angles[j];
      for (const d of [inlet, outlet])
        quad(
          rim(d, a, true),
          rim(d, b, true),
          rim(d, b, true, true),
          rim(d, a, true, true),
        );
      for (let d = inlet; d < outlet; d += 10)
        quad(rim(d, a), rim(d, b), rim(d + 10, b), rim(d + 10, a));
    }
    const water = (d, k) =>
      point(d, x + k * r * 0.695, y - r * 0.72, k * r * 0.695, d, 2 + i);
    for (let d = inlet; d < outlet; d += 10) {
      quad(water(d, -1), water(d, 1), water(d + 10, 1), water(d + 10, -1));
      for (const s of [-1, 1]) {
        const deck = (D, w, h, type = 6) =>
          point(D, x + s * r * w, y - r * h, D, w * r, type);
        quad(
          deck(d, 0.56, 0.55),
          deck(d, 0.85, 0.55),
          deck(d + 10, 0.85, 0.55),
          deck(d + 10, 0.56, 0.55),
        );
        quad(
          deck(d, 0.56, 0.55),
          deck(d, 0.56, 0.75),
          deck(d + 10, 0.56, 0.75),
          deck(d + 10, 0.56, 0.55),
        );
        quad(
          deck(d, 0.58, 0.549, 7 + i),
          deck(d, 0.605, 0.549, 7 + i),
          deck(d + 10, 0.605, 0.549, 7 + i),
          deck(d + 10, 0.58, 0.549, 7 + i),
        );
      }
    }
    for (let d = inlet; d <= outlet; d += 32) {
      const X = portX(d) + x,
        Y = glide(d) + y;
      for (const s of [-1, 1]) {
        box(X + s * (r - 1.2), Y + 1, d, 1, 5, 1.6, 0x253239);
        box(X + s * (r - 1.9), Y + 1, d, 0.7, 4, 1, tint);
      }
    }
    for (const end of [inlet, outlet]) {
      const X = portX(end) + x,
        Y = glide(end) + y;
      for (let j = 0; j < 48; j++) {
        const a = (j * Math.PI) / 24;
        box(
          X + Math.cos(a) * (r + 1.5),
          Y + Math.sin(a) * (r + 1.5),
          end,
          3.3,
          (r + 2) * 0.128,
          3,
          j % 2 ? 0x8c8973 : 0xaea996,
          false,
          a,
        );
        if (j % 3 === 0)
          box(
            X + Math.cos(a) * r,
            Y + Math.sin(a) * r,
            end,
            0.8,
            2.5,
            3.6,
            tint,
            false,
            a,
          );
      }
    }
  });
  for (let d = inlet; d < outlet; d += 10) {
    for (const x of [-64, 118]) {
      const wall = (D, y) => point(D, x, y, D, y, 4);
      quad(wall(d, -100), wall(d, 42), wall(d + 10, 42), wall(d + 10, -100));
    }
  }
  // Concrete wings seal both ends of the basement up to the factory walls.
  for (const end of [inlet, outlet]) {
    for (const [left, right] of [
      [-205, portX(end) - 64],
      [portX(end) + 118, 205],
    ]) {
      box(
        (left + right) / 2,
        glide(end) - 19,
        end,
        right - left,
        122,
        3,
        0x475762,
        true,
      );
    }
    const X = portX(end),
      Y = glide(end);
    box(X + 27, Y + 42, end, 184, 2, 4, 0x737769);
    for (const x of [-61, 29, 115])
      box(X + x, Y - 18, end, 5, 120, 7, 0x596760);
    for (let x = -63; x < 118; x += 5)
      box(X + x, Y + 44, end, 0.35, 3, 0.35, 0x192b31);
    box(X + 27, Y + 45.5, end, 182, 0.32, 0.32, 0x27383d);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("detail", new T.Float32BufferAttribute(detail, 3));
  parent.add(new T.Mesh(g, shader));
  return (t) => (clock.value = t);
}

const portX = (d) =>
  Math.sin(d / 337) *
  Math.min(1, Math.max(0, (d - 500) / 900)) *
  78 *
  (1 - T.MathUtils.smoothstep(d, 9650, 10650));
const portFloor = (x, d) =>
  Math.max(
    340,
    glide(Math.max(0, d)) -
      78 -
      Math.max(0, Math.abs(x) - 550) * 0.6 +
      (1 - T.MathUtils.smoothstep(d, 950, 2080)) *
        Math.max(0, Math.abs(x - portX(d)) - 85) *
        (1.03 +
          0.33 * Math.sin(d / 99 + x / 140) +
          0.19 * Math.cos(x / 73 - d / 61)),
  );
export let trafficHit = () => false;
let portHit = () => false,
  weather = () => {};
function makePort(parent, scene) {
  let seed = 78;
  const rand = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const boxes = [],
    bins = new Map(),
    obj = new T.Group();
  const teal = 0x33e9e1,
    steel = 0x253849,
    glass = 0x234860,
    light = 0xffcc78,
    signal = 0xff522a,
    fog = 0x8197a7;
  function box(x, y, d, w, h, l, c, solid = false, angle = 0, graded = false) {
    obj.position.set(x, y, -d);
    obj.scale.set(w, h, l);
    obj.rotation.z = angle;
    obj.updateMatrix();
    const slope = graded ? glide(0) - glide(1) : 0;
    obj.matrix.elements[9] += slope * l;
    boxes.push([obj.matrix.clone(), c]);
    if (solid)
      for (
        let k = Math.floor((d - l / 2 - 1) / 50);
        k <= Math.floor((d + l / 2 + 1) / 50);
        k++
      ) {
        if (!bins.has(k)) bins.set(k, []);
        bins
          .get(k)
          .push([x, y, d, w / 2 + 0.55, h / 2 + 0.55, l / 2 + 0.55, slope]);
      }
  }
  portHit = (p) =>
    (-p.z >= factoryStart &&
      -p.z < roadEnd &&
      Math.abs(p.y - roadY(-p.z) - 6) < 6 &&
      (Math.abs(p.x - roadX(-p.z)) < 1.1 ||
        Math.abs(Math.abs(p.x - roadX(-p.z)) - 16.8) < 0.65)) ||
    (-p.z >= -300 &&
      -p.z < roadEnd &&
      Math.abs(p.x - roadX(-p.z)) < 15 &&
      Math.abs(p.y - roadY(-p.z)) < 1.3) ||
    ridgeHit(p) ||
    sewerHit(p) ||
    hoists.some(
      ({ hoist: h }) =>
        Math.abs(p.z - h.position.z) < 7 &&
        Math.abs(p.y - h.position.y) < 6 &&
        Math.abs(p.x - h.position.x) < 17,
    ) ||
    (bins.get(Math.floor(-p.z / 50)) || []).some(
      ([x, y, d, w, h, l, slope]) =>
        Math.abs(p.x - x) < w &&
        Math.abs(p.y - y - slope * (p.z + d)) < h &&
        Math.abs(p.z + d) < l,
    );
  // Buildings occupy staggered blocks on a descending waterfront boulevard.
  for (let d = 3100; d < 5240; d += 80)
    for (let side of [-1, 1])
      for (let row = 0; row < 5; row++) {
        const dist = d + rand() * 12,
          x = portX(dist) + side * (66 + 86 * row + rand() * 10);
        const foot = portFloor(x, dist) - 16,
          w = 44 + rand() * 18,
          h = 65 + rand() * 145 + Math.sin(d / 900) * 70,
          top = foot + h;
        const tint = [0x254557, 0x42576a, 0x385769, 0x1e3848, 0x59687a][
          Math.floor(rand() * 5)
        ];
        box(x, foot + h / 2, dist, w, h, 62, tint, true);
        box(x, top, dist, w + 1.2, 2, 63, steel);
        box(x, top + 4, dist, w * 0.6, 8, 35, glass);
        if (rand() < 0.45) {
          box(x, top + 14, dist, 0.6, 23, 0.6, steel);
          box(x, top + 26, dist, 1, 1, 1, signal);
        }
        if (row === 0) {
          for (let j = -2; j <= 2; j++)
            box(x + j * 7, top + 3, dist - 24, 6, 5, 7, 0x417254);
        }
        if (row > 1) continue;
        for (let j = -2; j <= 2; j++)
          box(x + w * j * 0.19, foot + h / 2, dist - 31.3, 1.1, h, 1, steel);
        for (let z = -27; z < 31; z += 9)
          box(x - (side * w) / 2, foot + h / 2, dist + z, 1.2, h, 0.7, steel);
        for (let y = foot + 6; y < top - 3; y += 6) {
          box(x, y, dist, w + 0.7, 1.1, 62.6, steel);
          const col = rand() < 0.6 ? light : teal;
          if (rand() < 0.7)
            box(
              x + (rand() - 0.5) * w * 0.6,
              y + 2.4,
              dist - 31.1,
              w * 0.22,
              2,
              0.25,
              col,
            );
          if (rand() < 0.7)
            box(
              x - (side * w) / 2,
              y + 2.4,
              dist + (rand() - 0.5) * 37,
              0.25,
              2,
              15,
              col,
            );
        }
        box(
          x - side * (w / 2 - 0.5),
          foot + h / 2,
          dist - 31.7,
          0.8,
          h,
          0.9,
          rand() < 0.55 ? teal : light,
        );
      }
  const gates = [];
  const hoists = [];
  function passage(d, r, points, name) {
    gates.push({
      x: routeX(d),
      y: routeY(d),
      z: -d,
      width: r,
      depth: 12,
      shear: 0,
      kind: "precision",
      gate: { name, points },
      solid: portHit,
    });
  }
  for (const d of [3259, 3729, 4669]) {
    const x = routeX(d),
      y = routeY(d);
    passage(d, 16, 750, "Skybridge");
    for (const s of [-1, 1]) {
      box(x, y + s * 24, d, 146, 11, 17, steel, true);
      box(x, y + s * 24, d - 8.6, 143, 6, 0.35, glass);
      box(x, y + s * 18.7, d - 8.7, 108, 0.8, 0.4, teal);
      for (let j = -68; j < 70; j += 5)
        box(
          x + j,
          y + s * 24,
          d - 8.9,
          0.55,
          7,
          0.45,
          rand() < 0.55 ? light : fog,
        );
      box(x + s * 22, y, d, 7, 40, 14, steel, true);
      box(x + s * 19, y, d - 7.1, 1, 37, 0.5, teal);
    }
  }
  const updateWater = sewer(parent, box);
  for (const n of [7019, 7254, 7489, 7724]) passage(n, 14, 1200, "Main sewer");
  // Stacked containers, serial stripes and quayside gantries.
  for (let d = 8000; d < 10200; d += 24)
    for (const side of [-1, 1])
      for (let j = 0; j < 7; j++) {
        const x = portX(d) + side * (30 + 14 * j),
          floor = portFloor(x, d) - 5;
        const n = 4 + Math.floor(rand() * 9);
        if (side === 1 && d < 8200 && j <= 3) continue;
        if (side === -1 && j <= 3 && d >= 8420 && d <= 9610) continue;
        for (let k = 0; k < n; k++) {
          const y = floor + k * 9,
            c = [0xa9422a, 0x235677, 0x17756e, 0xbf8037, 0x9babb2][
              Math.floor(rand() * 5)
            ];
          box(x, y, d, 13, 8.7, 23, c, true);
          if (j < 2) {
            box(x, y, d - 11.6, 0.5, 8.5, 0.3, steel);
            box(x + 3, y + 2, d - 11.7, 3, 1, 0.3, 0xe7e0c7);
            for (let z = -10; z <= 10; z += 2.5)
              box(x - side * 6.5, y, d + z, 0.3, 8, 0.6, steel);
          }
        }
      }
  for (const d of [8194, 8664, 9604]) {
    const x = routeX(d),
      y = routeY(d);
    passage(d, 17, 1000, "Cargo crane");
    for (let s of [-1, 1]) {
      box(x + s * 23, y - 17, d, 6, 140, 10, signal, true);
      box(x + s * 20, y, d - 5, 1, 39, 0.5, light);
      box(x + s * 23, y + 62, d, 1, 1, 1, signal);
      box(x + s * 38, y + 60, d, 2, 89, 2, steel, false, -s * 1.1);
    }
    box(x, y + 41, d, 177, 7, 10, signal, true);
    const hoist = new T.Group();
    for (let j = -1; j < 16; j++) {
      const panel = new T.Mesh(
        new T.BoxGeometry(j < 0 ? 33 : 0.55, j < 0 ? 11 : 10, j < 0 ? 13 : 0.5),
        new T.MeshStandardMaterial({ color: j < 0 ? 0xa44a29 : steel }),
      );
      panel.position.set(j < 0 ? 0 : j * 2 - 15, 0, j < 0 ? 0 : 6.6);
      hoist.add(panel);
    }
    for (let j of [-14, 14]) box(x + j, y + 35, d, 0.55, 14, 0.6, steel);
    parent.add(hoist);
    hoists.push({ hoist, x, y, d });
    hoist.position.set(x, y + 25, -d);
  }
  for (let s of [-1, 1]) {
    const x = s * 365;
    box(x, 332, 11430, 125, 40, 365, steel, true);
    box(x, 357, 11520, 85, 21, 60, fog, true);
    for (let j = -3; j <= 3; j++)
      for (let k = 0; k < 7; k++)
        box(
          x + j * 14,
          360,
          11290 + k * 24,
          13,
          17,
          23,
          k % 2 ? signal : glass,
          true,
        );
  }
  const animate = addDistricts(parent, box, passage, rand);
  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshStandardMaterial({ roughness: 0.51, metalness: 0.18 }),
    boxes.length,
  );
  boxes.forEach(([m, c], j) => {
    mesh.setMatrixAt(j, m);
    mesh.setColorAt(j, new T.Color(c));
  });
  parent.add(mesh);
  const rain = new T.InstancedMesh(
    new T.BoxGeometry(0.024, 2.6, 0.024),
    new T.MeshBasicMaterial({
      color: 0xb9d3f2,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
    950,
  );
  for (let j = 0; j < 950; j++) {
    obj.rotation.z = -0.2;
    obj.scale.setScalar(1);
    obj.position.set(rand() * 120 - 60, rand() * 90 - 45, -rand() * 84);
    obj.updateMatrix();
    rain.setMatrixAt(j, obj.matrix);
  }
  parent.add(rain);
  weather = (p, t, viewers = [p]) => {
    animate(t, viewers);
    updateWater(t);
    for (const { hoist, y, d } of hoists)
      hoist.position.y = y + 23 + 8 * Math.sin(t * 0.95 + d);
    rain.visible =
      !(
        p.z <= -factoryStart &&
        p.z >= -outlet &&
        Math.abs(p.x) < 205 &&
        p.y < glide(-p.z) + 117
      ) &&
      p.z < -2800 &&
      p.z > -10600;
    rain.position.set(p.x, p.y + 36 - ((t * 39) % 72), p.z);
    scene.fog.color.set(t % 14 < 0.11 && t > 0.3 ? 0xdeeafa : 0x506279);
  };
  return gates;
}

export {
  portHit,
  weather,
  showChoices,
  collectChoice,
  bonusRings,
  forks,
  routeX,
  routeY,
  bump,
  portFloor,
  makePort,
};
