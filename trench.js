import { finalGate } from "./route.js";
import * as T from "three";

export const trenchId = 4;
// Integrate a ramp in the route's slope, leaving straight runs between turns.
function bend(d, center, span) {
  const u = d - center;
  return u <= -span ? 0 : u >= span ? u : (u + span) ** 2 / (4 * span);
}
export function trenchX(d) {
  return (
    bend(d, 510, 210) -
    2 * bend(d, 1190, 355) +
    2 * bend(d, 2550, 355) -
    2 * bend(d, 3910, 355) +
    bend(d, 4590, 210) +
    0.85 * (bend(d, 4920, 180) - 2 * bend(d, 5690, 350) + bend(d, 6460, 200))
  );
}
function breadth(d) {
  return 197 + Math.max(0, Math.min(1, (d - finalGate + 209) / 580)) * 510;
}
export function trenchHeight(x, z) {
  const d = -z;
  if (Math.abs(x - trenchX(d)) > breadth(d)) return 3670;
  return 3290;
}

export const orbitalSky = `
void main(){
 vec3 d=normalize(pos-cameraPosition);
 vec3 c=mix(vec3(.025,.027,.094),vec3(.24,.15,.39),exp(-abs(d.y)*5.));
 vec2 uv=d.xy/max(.1,abs(d.z));
 vec2 cell=uv*315.;
 float star=step(.989,n(floor(cell)))*(1.-smoothstep(.03,.37,length(fract(cell)-.5)));
 c+=vec3(.78,.87,1.)*star;
 vec3 axis=normalize(vec3(.27,.43,-1.));
 float r=length(d-axis);
 c+=vec3(.12,.36,.63)*exp(-abs(r-.31)*37.);
 if(r<.31){
   float l=sqrt(1.-pow(r/.31,2.));
   float cloud=fb(uv*vec2(9.,32.)+fb(uv*9.));
   c=mix(vec3(.055,.078,.23),vec3(.31,.68,.92),cloud)*(.28+.82*l)+vec3(.43,.8,1.)*pow(1.-l,3.);
 }
 gl_FragColor=vec4(c,1.);
}`;

// Repeated armored panels on the deck and both trench faces.
const panels = `
varying vec3 pos;
void main(){
 vec3 normal=normalize(cross(dFdx(pos),dFdy(pos)));
 vec2 uv=vec2(abs(normal.y)>.55?pos.x:pos.y,pos.z);
 vec2 q=uv/vec2(21.,34.);
 vec2 f=abs(fract(q)-.5);
 float seed=fract(sin(dot(floor(q),vec2(43.4,117.23)))*2345.);
 float gap=step(.481,max(f.x,f.y));
 float inset=step(.31,max(f.x,f.y))*.35;
 float rib=step(.44,abs(fract(q.y*4.)-.5));
 vec3 c=mix(vec3(.115,.145,.225),vec3(.33,.40,.51),seed);
 c*=1.-.7*gap-inset*.47-rib*.13;
 c+=vec3(.03,.11,.21)*max(0.,sin(pos.y*.041));
 if(seed>.68 && f.x<.27 && f.y>.36 && f.y<.403)c=vec3(.38,.88,1.);
 if(seed>.86 && f.x>.34 && f.x<.39 && f.y<.19)c=vec3(1.,.21,.12);
 gl_FragColor=vec4(mix(c,vec3(.17,.11,.28),1.-exp(-.00056*distance(cameraPosition,pos))),1.);
}`;

export function makeTrench(root, vertex) {
  const verts = [],
    indexes = [],
    passes = [];
  function ribbon(corners) {
    const base = verts.length / 3;
    for (let i = 0; i <= 1550; i++) {
      const d = -12000 + i * 16,
        x = trenchX(d),
        w = breadth(d);
      for (const [u, y] of corners(x, w)) verts.push(u, y, -d);
      const k = base + i * 2;
      if (i) indexes.push(k - 2, k - 1, k, k - 1, k + 1, k);
    }
  }
  ribbon((x, w) => [
    [x - w, 3290],
    [x + w, 3290],
  ]);
  for (const s of [-1, 1]) {
    ribbon((x, w) => [
      [x + s * w, 3290],
      [x + s * w, 3670],
    ]);
    ribbon((x, w) => [
      [x + s * w, 3670],
      [x + s * 13000, 3670],
    ]);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geo.setIndex(indexes);
  const material = new T.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: panels,
    side: T.DoubleSide,
  });
  root.add(new T.Mesh(geo, material));
  const pieces = [];
  const cyan = 0x56edff,
    orange = 0xff6044,
    ink = 0x151c32,
    slate = 0x34425d;
  function box(x, y, z, w, h, l, color, skew = 0) {
    const m = new T.Matrix4().makeScale(w, h, l);
    m.elements[8] = l * skew;
    m.setPosition(x, y, z);
    pieces.push([m, color]);
  }
  let state = 175;
  function rand() {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return (state >>> 0) / 4294967296;
  }
  for (let d = -180; d < finalGate + 1800; d += 30) {
    const x = trenchX(d),
      w = breadth(d),
      slope = (trenchX(d - 15) - trenchX(d + 15)) / 30;
    for (const s of [-1, 1]) {
      const edge = x + s * w;
      box(edge - s * 2, 3480, -d, 5, 380, 3, ink, slope);
      box(edge - s * 4, 3450, -d, 2, 146, 2, cyan, slope);
      for (const y of [3301, 3375, 3606, 3666]) {
        box(edge - s * 2, y, -d, 5, 12, 30, ink, slope);
        box(edge - s * 5, y, -d, 2, 3, 26, y === 3375 ? orange : cyan, slope);
      }
      for (let k = 0; k < 4; k++) {
        const y = 3319 + rand() * 312;
        box(
          edge - s * 4,
          y,
          -d,
          8,
          6 + rand() * 14,
          8 + rand() * 16,
          slate,
          slope,
        );
        box(
          edge - s * 8.3,
          y,
          -d,
          1.2,
          1.4,
          8,
          rand() > 0.5 ? 0xffb454 : 0x96d7ec,
          slope,
        );
      }
      const h = 20 + rand() ** 3 * 270;
      box(edge + s * 73, 3670 + h / 2, -d, 70, h, 26, slate, slope);
      box(edge + s * 73, 3670 + h, -d, 72, 4, 27, ink, slope);
      box(edge + s * 73, 3674 + h, -d, 6, 5, 7, orange, slope);
      if (d < finalGate + 211) {
        box(x + s * 23, 3290.6, -d, 2, 1, 20, cyan, slope);
        box(x + s * 98, 3290.5, -d, 6, 1, 26, 0x607599, slope);
      }
    }
  }
  // Rectangular enclosed sections use the same longitudinal bounds as collision.
  for (const d of [674, 1849, 3259, 4669, 5374, 6314]) {
    const z = -d,
      x = trenchX(d),
      depth = 128;
    const shear = (trenchX(d - 1) - trenchX(d + 1)) / 2;
    const roof = 3564;
    const solid = (p) =>
      Math.abs(p.z - z) <= depth &&
      Math.abs(p.x - trenchX(-p.z)) <= breadth(-p.z) + 4 &&
      p.y >= roof &&
      p.y <= 3670;
    passes.push({
      x,
      y: 3450,
      z,
      depth,
      shear,
      width: 108,
      kind: "conduit",
      solid,
    });
    for (let j = -120; j <= 120; j += 16) {
      const a = d + j,
        c = trenchX(a),
        slope = (trenchX(a - 8) - trenchX(a + 8)) / 16;
      box(c, 3617, -a, 410, 106, 16, ink, slope);
      box(c, 3564, -a, 394, 1, 12, slate, slope);
      for (const s of [-1, 1]) {
        box(c + s * 90, 3563, -a, 5, 2, 15, cyan, slope);
        box(c + s * 176, 3563, -a, 12, 2, 13, orange, slope);
      }
    }
    for (const s of [-1, 1]) {
      const a = d + s * depth,
        c = trenchX(a);
      box(c, 3570, -a, 396, 10, 4, cyan);
      for (let n = -4; n <= 4; n++)
        box(c + n * 40, 3619, -a, 24, 10, 5, orange);
    }
  }
  // Chevron beacons on the outside wall announce the next bend.
  for (const [d, turn] of [
    [470, 1],
    [1150, -1],
    [2510, 1],
    [3870, -1],
    [4550, 1],
    [4880, 1],
    [5650, -1],
    [6420, 1],
  ]) {
    for (let j = 0; j < 5; j++) {
      const a = d - 90 + j * 38;

      for (let n = -8; n <= 8; n++) {
        const z = -a + Math.abs(n) * 1.7;
        box(
          trenchX(-z) - turn * (breadth(-z) - 13),
          3490 + n * 3,
          z,
          3,
          4,
          4,
          0xffc14a,
        );
      }
    }
  }
  const emitters = [];
  for (const [i, d] of [
    440, 1030, 1590, 2210, 2730, 3110, 3610, 4170, 4820, 5280, 5850, 6240, 6750,
  ].entries()) {
    const side = i % 2 ? 1 : -1,
      x = trenchX(d) + side * 181;
    box(x, 3450, -d, 31, 48, 44, ink);
    box(x - side * 16, 3450, -d, 6, 32, 32, orange);
    box(x - side * 20, 3450, -d, 9, 19, 19, 0xffe4ae);
    // The local +Y axis points along the bolt's travel.
    const pulse = new T.Group();
    pulse.rotation.z = (side * Math.PI) / 2;
    function spike(radius, length, offset, color, opacity = 1, tail = false) {
      const spike = new T.Mesh(
        new T.ConeGeometry(radius, length, 8),
        new T.MeshBasicMaterial({
          color,
          transparent: opacity < 1,
          opacity,
          depthWrite: opacity === 1,
          blending: opacity < 1 ? T.AdditiveBlending : T.NormalBlending,
        }),
      );
      spike.position.y = offset;
      if (tail) spike.rotation.z = Math.PI;
      pulse.add(spike);
    }
    spike(3.3, 23, 10, 0xfff7bf);
    spike(3.3, 34, -18.5, 0xff724b, 1, true);
    spike(6, 26, 11.5, 0xff183c, 0.74);
    spike(6, 50, -26.5, 0xff1235, 0.58, true);
    spike(10, 56, -29.5, 0xff0033, 0.18, true);
    root.add(pulse);
    emitters.push({ d, side, pulse, i });
  }
  const batch = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial(),
    pieces.length,
  );
  pieces.forEach(([m, color], i) => {
    batch.setMatrixAt(i, m);
    batch.setColorAt(i, new T.Color(color));
  });
  root.add(batch);
  const core = new T.Mesh(
    new T.IcosahedronGeometry(23, 1),
    new T.MeshBasicMaterial({ color: 0x7effff, wireframe: true }),
  );
  core.position.set(trenchX(finalGate), 3450, -finalGate);
  core.add(
    new T.Mesh(
      new T.IcosahedronGeometry(11),
      new T.MeshBasicMaterial({ color: 0xff459f }),
    ),
  );
  root.add(core);
  const shards = new T.BufferGeometry();
  const sparks = [];
  for (let n = 0; n < 300; n++) {
    const v = new T.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5)
      .normalize()
      .multiplyScalar(0.5 + rand());
    sparks.push(v.x, v.y, v.z);
  }
  shards.setAttribute("position", new T.Float32BufferAttribute(sparks, 3));
  const burst = new T.Points(
    shards,
    new T.PointsMaterial({
      size: 3.2,
      color: 0xff9bef,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  burst.position.copy(core.position);
  root.add(burst);
  function phase(e, t) {
    return (t + e.i * 0.67) % 2.6;
  }
  function pulseX(e, t) {
    return trenchX(e.d) + e.side * (165 - phase(e, t) * 190);
  }
  function draw(t, gate, pos, pew) {
    const hit = gate.hit;
    const age = t - gate.hitTime;
    burst.visible = hit && age >= 0 && age < 1.5;
    if (burst.visible) {
      burst.scale.setScalar(15 + age * 120);
      burst.material.opacity = 1 - age / 1.5;
    }
    for (const e of emitters) {
      const cycle = Math.floor((t + e.i * 0.67) / 2.6);
      if (
        !hit &&
        pos &&
        Math.abs(pos.z + e.d) < 255 &&
        phase(e, t) < 0.15 &&
        e.played !== cycle
      ) {
        e.played = cycle;
        pew?.();
      }
      e.pulse.visible = !hit && phase(e, t) < 1.84;
      e.pulse.position.set(pulseX(e, t), 3450, -e.d);
    }
    core.visible = !hit;
    core.rotation.set(t * 0.42, t * 0.83, 0);
  }
  function strike(pos, t) {
    for (const e of emitters) {
      if (
        Math.abs(pos.z + e.d) < 10 &&
        Math.abs(pos.y - 3450) < 12 &&
        phase(e, t) < 1.84 &&
        Math.abs(pos.x - pulseX(e, t)) < 23
      )
        return -e.side;
    }
    return 0;
  }
  return { passes, draw, strike };
}
