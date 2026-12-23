import { terrainSurface, firTier, forest } from "./alpineLight.js";
import { makePort, portFloor, roadClearance } from "./port.js";
import {
  alpineFloor,
  terrace,
  alpineVillage,
  alpineGates,
  gatePass,
} from "./alps.js";
import { landmark } from "./landmarks.js";
import {
  canyonHeight,
  canyonShader,
  canyonMap,
  riverStones,
  canyonId,
  rimLaunch,
} from "./canyon.js";
import { makeTrench, trenchHeight, trenchId, orbitalSky } from "./trench.js";
import { clearings, levelGround, onStrip } from "./landing.js";
import { rockPasses } from "./passes.js";
import * as T from "three";
const N = 512,
  data = new Uint8Array(N * N);
let seed = 193;
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
for (let i = 0; i < data.length; i++) data[i] = rand() * 256;
const tex = new T.DataTexture(data, N, N, T.RedFormat);
tex.wrapS = tex.wrapT = T.RepeatWrapping;
tex.magFilter = tex.minFilter = T.LinearFilter;
tex.needsUpdate = true;
function noise(x, y) {
  let a = Math.floor(x),
    b = Math.floor(y),
    u = x - a,
    v = y - b;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  let p = (b & 511) * 512,
    q = ((b + 1) & 511) * 512,
    i = a & 511,
    j = (a + 1) & 511;
  return (
    ((data[p + i] * (1 - u) + data[p + j] * u) * (1 - v) +
      (data[q + i] * (1 - u) + data[q + j] * u) * v) /
    255
  );
}
const common = `
uniform sampler2D map;
uniform float desert;
varying vec3 pos;
float n(vec2 p){vec2 i=floor(p),f=fract(p); return texture2D(map,(i+f*f*(3.-2.*f)+.5)/512.).r;}
float fb(vec2 p){return n(p)*.49+n(p*2.1)*.26+n(p*4.3)*.14+n(p*8.9)*.07+n(p*18.)*.04;}
vec3 sun=normalize(vec3(.83,.49,-.42));
vec3 sky(vec3 d){
 float h=max(d.y,0.);
 float s=max(0.,dot(sun,d));
 vec3 col=mix(vec3(.87,.929,.99),vec3(.095,.405,.71),1.-exp(-h*4.6));
 col+=vec3(.34,.21,.09)*pow(s,6.)+.6*pow(s,90.);
 vec2 p=d.xz/(h+.035)*vec2(1.1,1.55);
 float c=fb(p+fb(p*3.)*.65)*.81+fb(p*6.)*.19;
 col=mix(col,vec3(1.,.99,.965),smoothstep(.475,.69,c)*smoothstep(.005,.085,h));
 if(desert<-.5)return mix(vec3(.12,.18,.28),vec3(.53,.62,.72),mix(.53,smoothstep(.23,.82,c),smoothstep(0.,.095,h)))*(1.-.46*h);if(desert>.5){
  col=mix(vec3(1.,.814,.66),vec3(.095,.39,.67),1.-exp(-h*5.));
  col+=vec3(.44,.24,.12)*pow(s,7.)+.9*pow(s,170.);
  float cloud=fb(p*.69+vec2(3.2,2.1))+.28*(c-.5);
  col=mix(col,mix(vec3(.82,.69,.64),vec3(1.,.941,.805),smoothstep(.38,.65,c)),smoothstep(.44,.72,cloud)*smoothstep(.015,.15,h));
  col+=vec3(.75,.52,.26)*pow(s,1200.);
 }
 #ifdef ALPINE
   vec2 air=d.xz/(h+.055);
   float bank=fb(air*.94+vec2(3.1,7.5));
   float vapor=smoothstep(.43,.71,bank+.22*(c-.5))*smoothstep(.015,.19,h);
   vec3 cloud=mix(vec3(.71,.79,.91),vec3(1.,.978,.925),smoothstep(.39,.63,c));
   col=mix(col*vec3(.88,.95,1.),cloud,vapor);
   #if ALPINE == 1
     col=mix(col,vec3(1.,.722,.49),.54*exp(-h*6.));
     col+=vec3(.28,.116,.038)*pow(s,4.);
   #elif ALPINE == 2
     col=mix(col,vec3(.70,.895,1.),.28*exp(-h*2.));
   #endif
   col+=vec3(1.,.86,.57)*(.18*pow(s,31.)+.8*pow(s,1500.));
 #endif
 return col;
}
`;
const vertex = `varying vec3 pos; void main(){pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`;
export function world(scene, pew, sunlight) {
  const desert = { value: 0 },
    seconds = { value: 0 };
  let trench, riverMap;
  let skybox = new T.Mesh(
    new T.SphereGeometry(31000, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { map: { value: tex }, desert },
      vertexShader: vertex,
      fragmentShader:
        common +
        "void main(){gl_FragColor=vec4(sky(normalize(pos-cameraPosition)),1.);}",
    }),
  );
  const skyShader = skybox.material.fragmentShader;
  scene.add(skybox);
  let land, trees, heights, region, passes;
  const size = 1201,
    step = 20,
    half = 12000;
  function height(x, z) {
    if (region === trenchId) return trenchHeight(x, z);
    let u = Math.max(0, Math.min(size - 1.001, (x + half) / step)),
      v = Math.max(0, Math.min(size - 1.001, (z + half) / step));
    let i = Math.floor(u),
      j = Math.floor(v),
      k = j * size + i;
    u -= i;
    v -= j;
    // Match the diagonal of each rendered terrain cell.
    return u + v < 1
      ? heights[k] * (1 - u - v) + heights[k + 1] * u + heights[k + size] * v
      : heights[k + size + 1] * (u + v - 1) +
          heights[k + size] * (1 - u) +
          heights[k + 1] * (1 - v);
  }
  const foliage = new Map();
  function brush({ x, y, z }) {
    const bin = foliage.get(Math.floor(z / 20));
    return bin?.some(
      (t) =>
        Math.abs(t.x - x) < 8 &&
        y > t.y &&
        y < t.y + t.h &&
        Math.hypot(t.x - x, t.z - z) < 1 + 0.24 * (t.y + t.h - y),
    );
  }
  let sites = [];
  function generate(id) {
    foliage.clear();
    riverMap?.dispose();
    riverMap = null;
    sites = clearings(id);
    region = id;
    height.region = id;
    desert.value = id === 5 ? -1 : id === canyonId ? 1 : 0;
    skybox.material.fragmentShader =
      id === trenchId
        ? common + orbitalSky
        : id < 3
          ? "#define ALPINE " + id + "\n" + skyShader
          : skyShader;
    skybox.material.needsUpdate = true;
    scene.fog?.color.set(
      id === trenchId ? 0x252041 : id === canyonId ? 0xe4b998 : 0x9bbad9,
    );
    for (let o of [land, trees])
      if (o) {
        scene.remove(o);
        o.traverse((m) => {
          if (m.isInstancedMesh) m.dispose();
          m.geometry?.dispose();
          m.material?.dispose();
        });
      }
    trench = null;
    trees = null;
    if (id === trenchId) {
      land = new T.Group();
      trench = makeTrench(land, vertex);
      passes = [...trench.passes, landmark(land, id, height)];
      scene.add(land);
      return;
    }
    const peaks = [
      [
        [-1980, -2150, 4610, 1.15],
        [2430, -3020, 5110, 1.09],
        [-3710, -4650, 5100, 0.91],
        [1120, -6580, 3910, 0.86],
        [-2300, -8200, 4650, 0.8],
        [0, 2250, 5580, 0.98],
        [-1580, 180, 3950, 1.06],
        [1780, 530, 4100, 1.07],
      ],
      [
        [-1450, -3260, 4930, 1.48],
        [1860, -1430, 4270, 1.42],
        [3210, -5100, 5030, 1.2],
        [-600, -8450, 5200, 1.15],
        [-450, 1400, 4900, 1.25],
        [-2100, 0, 4300, 1.35],
      ],
      [
        [-3100, -2100, 4890, 0.79],
        [1910, -3700, 4380, 0.95],
        [-1500, -5900, 4420, 0.87],
        [3210, -8050, 5410, 0.84],
        [1050, 1870, 5400, 1.03],
        [-2140, 1020, 4200, 0.9],
      ],
    ][id];
    heights = new Float32Array(size * size);
    let geo = new T.PlaneGeometry(
        half * 2,
        half * 2,
        size - 1,
        size - 1,
      ).rotateX(-Math.PI / 2),
      a = geo.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i),
        z = a.getZ(i),
        X = x + id * 32245;
      if (id === 5) {
        heights[i] = levelGround(x, z, portFloor(x, -z), sites);
        a.setY(i, heights[i]);
        continue;
      }
      if (id === canyonId) {
        heights[i] = levelGround(x, z, canyonHeight(x, z, noise), sites);
        a.setY(i, heights[i]);
        continue;
      }
      let u =
          x +
          660 * (noise(X / 740, z / 740) - 0.5) +
          185 * (noise(X / 224, z / 224) - 0.5),
        v = z + 595 * (noise(X / 920 + 33, z / 920) - 0.5);
      let h = 750 + 3000 * noise(X / 2800 + 73, z / 2800);
      for (let [px, pz, y, k] of peaks)
        h = Math.max(h, y - k * Math.sqrt((u - px) ** 2 + (v - pz) ** 2));
      let rough = 0,
        amp = 440;
      for (let f = 680; f > 11; f *= 0.495) {
        rough +=
          amp * (0.37 - Math.abs(2 * noise((X + 0.28 * z) / f, z / f) - 1));
        amp *= 0.54;
      }
      h += rough * (id === 1 ? 1.45 : 1);
      const d = Math.abs(
        x - 520 * Math.sin(z / 1100) * Math.min(1, Math.abs(z) / 2200),
      );
      const valley =
        3130 + z * 0.47 + rough * 0.54 + d * (id === 1 ? 1.48 : 1.04);
      h = Math.min(
        h,
        Math.max(580 + rough * 0.26, valley) + Math.max(0, -z - 7130) * 1.12,
      );
      if (id === 0) h = alpineFloor(x, z, terrace(x, z, h));
      // A spur of the western ridge flanks Ember's opening descent.
      if (id === 1 && x < -80 && z > -960 && z < 100) {
        const spur =
          3690 -
          1.85 * Math.hypot((x + 330 + 0.32 * (z + 440)) * 0.86, z + 440) +
          rough * 0.48;
        const blend =
          T.MathUtils.smoothstep(-x, 80, 240) *
          (1 - T.MathUtils.smoothstep(Math.abs(z + 440), 260, 510));
        h += blend * Math.max(0, spur - h);
      }
      h = levelGround(x, z, Math.max(430, h), sites);
      heights[i] = h;
      a.setY(i, h);
    }
    geo.computeVertexNormals();
    let shade = new Float32Array(a.count);
    for (let i = 0; i < a.count; i++) {
      let h = heights[i],
        occ = 0;
      for (
        let j = 2;
        j < 210 && (i % size) + j < size && i >= size * (j >> 1);
        j += 1 + (j >> 4)
      ) {
        occ = Math.max(
          occ,
          (heights[i + j - size * (j >> 1)] - h) / (j * step),
        );
      }
      shade[i] = 1 - Math.min(1, Math.max(0, (occ - 0.52) * 6));
    }
    geo.setAttribute("shade", new T.BufferAttribute(shade, 1));
    let surface;
    if (id === canyonId) {
      surface = terrainSurface(common, noise, tex, desert, id, canyonShader);
      Object.assign(surface.uniforms, {
        seconds,
        terrainMap: { value: null },
        gridScale: { value: 1 / (size * step) },
      });
    } else if (id < 3) surface = terrainSurface(common, noise, tex, desert, id);
    else
      surface = {
        uniforms: {
          map: { value: tex },
          desert,
          seconds,
        },
        vertexShader: vertex,
        fragmentShader:
          common +
          `
 void main(){
   float dist=distance(pos,cameraPosition);
   vec2 p=pos.xz+pos.y*vec2(.21,.14);
   float grit=fb(p*.069),g=fb(p*.011);
   float sea=1.-smoothstep(341.,345.,pos.y);
   vec3 tint=mix(mix(vec3(.10,.12,.16),vec3(.10,.22,.16)*(.35+grit+g),smoothstep(2750.,3050.,pos.y)),vec3(.025,.095,.16)+vec3(.055)*grit,sea);
   gl_FragColor=vec4(mix(tint,vec3(.31,.40,.52),smoothstep(500.,3500.,dist)),1.);
 }`,
      };
    land = new T.Mesh(geo, new T.ShaderMaterial(surface));
    // Separate bounding boxes let the camera cull mountains behind the pilot.
    const material = land.material;
    land = new T.Group();
    const width = 120;
    for (let z = 0; z < size - 1; z += width)
      for (let x = 0; x < size - 1; x += width) {
        const tile = new T.BufferGeometry(),
          idx = new Uint32Array(width * width * 6);
        let t = 0,
          lo = Infinity,
          hi = -Infinity;
        for (let j = z; j <= z + width; j++)
          for (let i = x; i <= x + width; i++) {
            let k = j * size + i;
            lo = Math.min(lo, heights[k]);
            hi = Math.max(hi, heights[k]);
            if (j < z + width && i < x + width) {
              idx[t++] = k;
              idx[t++] = k + size;
              idx[t++] = k + 1;
              idx[t++] = k + size;
              idx[t++] = k + size + 1;
              idx[t++] = k + 1;
            }
          }
        tile.setIndex(new T.BufferAttribute(idx, 1));
        for (let key of ["position", "normal", "shade"])
          tile.setAttribute(key, geo.attributes[key]);
        tile.boundingSphere = new T.Sphere(
          new T.Vector3(
            (x + width / 2) * step - half,
            (lo + hi) / 2,
            (z + width / 2) * step - half,
          ),
          Math.hypot((width * step) / Math.SQRT2, (hi - lo) / 2),
        );
        land.add(new T.Mesh(tile, material));
      }
    if (id === 5) {
      passes = makePort(land, scene);
      scene.add(land);
      return;
    }
    passes = rockPasses(land, id, height, material, noise);
    if (id === canyonId) {
      riverMap = canyonMap(heights, shade, size, step, passes);
      material.uniforms.terrainMap.value = riverMap;
      passes.push(landmark(land, id, height));
      riverStones(land, height, noise);
    }
    if (id === 0) {
      alpineVillage(land, height);
      passes.push(...alpineGates.map(gatePass));
    }
    scene.add(land);
    if (id === canyonId) return;
    const branches = [];
    const tree = new T.Object3D();
    let pts = [],
      cols = [];
    for (let i = 0; i < 145000; i++) {
      let x = (rand() - 0.5) * 10500,
        z = 1200 - rand() * 9000,
        y = height(x, z);
      if (
        y > [2400, 2800, 1900][id] + rand() * 200 ||
        y < 440 ||
        Math.abs(height(x + 10, z) - y) > 9 ||
        noise(x / 300, z / 300) < 0.32
      )
        continue;
      if (sites.some((s) => onStrip(x, z, s, 38))) continue;
      let h = 10 + rand() * 22,
        r = h * 0.2;
      const crown = { x, y, z, h };
      for (
        let k = Math.floor((z - 8) / 20);
        k <= Math.floor((z + 8) / 20);
        k++
      ) {
        if (!foliage.has(k)) foliage.set(k, []);
        foliage.get(k).push(crown);
      }
      const tint = 0.55 + rand() * 0.6;
      // Keep the existing tree positions and runway buffers. Use layered
      // branches near the mountain routes and simple silhouettes far away.
      const detailed =
        (id === 1 || id === 2) && Math.abs(x - 520 * Math.sin(z / 1100)) < 810;
      if (detailed) {
        const green = new T.Color(
          id === 1 ? 0x34563a : 0x21483e,
        ).multiplyScalar(tint);
        for (let k = 0; k < 5; k++) {
          const angle = x * 1.38 + z * 0.57 + k * 2.41;
          const span = r * (1.12 - 0.175 * k);
          tree.position.set(x, y + h * (0.27 + 0.145 * k), z);
          tree.scale.set(span, 0.36 * h, span);
          tree.rotation.y = angle;
          tree.updateMatrix();
          branches.push([tree.matrix.clone(), green]);
          if (id === 2 && k > 0 && y + 155 * Math.sin(angle) > 1670) {
            tree.position.y += h * 0.021;
            tree.scale.multiplyScalar(0.91);
            tree.updateMatrix();
            branches.push([tree.matrix.clone(), 0xe0eef7]);
          }
        }
      }
      for (const [u, v] of [
        [1, 0],
        [0, 1],
      ]) {
        const trunk = 0.048 * r;
        pts.push(
          x - u * trunk,
          y - 2,
          z - v * trunk,
          x + u * trunk,
          y - 2,
          z + v * trunk,
          x,
          y + h * 0.54,
          z,
        );
        for (let a = 0; a < 3; a++) cols.push(0.068, 0.039, 0.022);
        if (detailed) continue;
        for (let layer = 0; layer < 4; layer++) {
          const foot = y + h * (0.115 + layer * 0.182);
          const span = r * (1 - layer * 0.185);
          pts.push(
            x - u * span,
            foot,
            z - v * span,
            x + u * span,
            foot,
            z + v * span,
            x,
            foot + h * 0.36,
            z,
          );
          for (let a = 0; a < 3; a++) {
            const c = tint * (a === 2 ? 1.43 : 0.56 + layer * 0.13);
            cols.push(0.019 * c, 0.073 * c, 0.049 * c);
          }
        }
      }
    }
    if (branches.length) forest(land, firTier(), branches);
    let tg = new T.BufferGeometry();
    tg.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
    tg.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
    trees = new T.Mesh(
      tg,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
    scene.add(trees);
  }
  return {
    generate,
    brush,
    deckClearance(p) {
      return region === 5 ? roadClearance(p) : Infinity;
    },
    get launchY() {
      return region === canyonId ? rimLaunch : 3450;
    },
    get orbital() {
      return region === trenchId;
    },
    draw(time, gate, pos) {
      if (region <= canyonId) sunlight?.follow(pos);
      seconds.value = time;
      trench?.draw(time, gate, pos, pew);
    },
    strike(pos, time) {
      return trench?.strike(pos, time) || 0;
    },
    height,
    skybox,
    get sites() {
      return sites;
    },
    get passes() {
      return passes;
    },
  };
}
