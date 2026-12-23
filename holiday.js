import { ringOpacity } from "./route.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// One shared mesh, in units of the original ring radius. Bake the facets and
// shades into vertex colors so the foliage stays legible inside tunnels too.
function wreath() {
  const pieces = [];
  const tau = 2 * Math.PI;
  const point = (a, r, z) => new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, z);
  const key = new T.Vector3(-0.32, 0.76, 0.58).normalize();
  function add(shape, color, origin, rotation = 0, lamp = false) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    g.rotateZ(rotation).translate(...origin);
    const { normal, uv } = g.attributes;
    const colors = new Float32Array(normal.count * 3);
    const n = new T.Vector3(),
      base = new T.Color(color);
    for (let i = 0; i < normal.count; i++) {
      const lit = lamp
        ? 1
        : 0.54 + 0.55 * Math.max(0, n.fromBufferAttribute(normal, i).dot(key));
      base.toArray(colors, i * 3);
      for (let k = 0; k < 3; k++) colors[i * 3 + k] *= lit;
      if (!lamp) uv.setXY(i, -1, -1);
    }
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    pieces.push(g);
  }
  const ball = new T.SphereGeometry(1, 9, 6);
  function bead(p, r, c) {
    add(ball.clone().scale(r, r, r), c, p);
  }
  add(new T.TorusGeometry(1.093, 0.067, 8, 96), 0x125238, [0, 0, 0]);
  const leaf = new T.OctahedronGeometry(1);
  const greens = [0x228456, 0x127050, 0x338751, 0x145d43, 0x43a06a];
  for (let i = 0; i < 144; i++) {
    const a = (tau * i) / 144;
    for (const s of [-1, 1]) {
      const r = 1.104 + s * 0.024 + 0.009 * Math.sin(31 * i);
      const length = 0.071 + 0.014 * Math.cos(11 * i);
      add(
        leaf.clone().scale(0.024, length, 0.028),
        greens[(i + 2 * s + 5) % 5],
        point(a, r, 0.044 + 0.009 * Math.sin(i)),
        a - s * 0.68,
      );
    }
  }
  // A looping gold strand with softly chasing bulbs.
  const cord = [];
  for (let i = 0; i < 192; i++) {
    const a = (tau * i) / 192;
    const p = point(a, 1.093 + 0.045 * Math.sin(12 * a), 0.083);
    cord.push(p);
    if (i % 4 === 0) {
      bead(p, 0.017, 0xffcf62);
      add(
        new T.PlaneGeometry(0.144, 0.144),
        0xffbd45,
        point(a, 1.093 + 0.045 * Math.sin(12 * a), 0.106),
        0,
        true,
      );
    }
  }
  add(
    new T.TubeGeometry(new T.CatmullRomCurve3(cord, true), 192, 0.005, 4, true),
    0xffc965,
    [0, 0, 0],
  );
  // Holly, berries and gold ornaments between the lights.
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12 + 0.058;
    if (i === 3) continue;
    if (i % 2 === 0) {
      for (const s of [-1, 1])
        add(
          leaf.clone().scale(0.038, 0.083, 0.014),
          0x39a64d,
          point(a + s * 0.058, 1.144, 0.089),
          a + s * 0.58,
        );
      for (const s of [-1, 0, 1])
        bead(
          point(a + 0.027 * s, 1.111 + (s === 0 ? 0.036 : 0), 0.116),
          0.026,
          0xff1637,
        );
    } else bead(point(a, 1.111, 0.12), 0.033, 0xffc343);
  }
  // Flared silver bells under a folded crimson bow at twelve o'clock.
  for (const s of [-1, 1]) {
    const origin = new T.Vector3(s * 0.058, 1.085, 0.139);
    const bell = new T.LatheGeometry(
      [
        [0.001, 0.059],
        [0.037, 0.047],
        [0.049, 0.022],
        [0.054, -0.026],
        [0.071, -0.051],
        [0.071, -0.06],
        [0.052, -0.056],
        [0.001, -0.04],
      ]
        .reverse()
        .map(([x, y]) => new T.Vector2(x, y)),
      16,
    );
    add(bell, 0xe6f2ff, origin, s * 0.32);
    bead([s * 0.079, 1.019, 0.14], 0.019, 0xffcc52);
    add(
      new T.CylinderGeometry(0.091, 0.028, 0.18, 8),
      0xf51736,
      [s * 0.104, 1.187, 0.13],
      -s * 1.29,
    );
    add(
      new T.BoxGeometry(0.066, 0.16, 0.021),
      0xbe0926,
      [s * 0.126, 1.106, 0.104],
      s * -0.92,
    );
  }
  bead([0, 1.17, 0.16], 0.058, 0xe70e2a);
  return mergeGeometries(pieces);
}

// Wrap a field of flakes around each camera in world space. The same
// points serve both pilots without moving the snow between split views.
function snowfall(reduced) {
  const geometry = new T.BufferGeometry();
  const seeds = new Float32Array(7600 * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  geometry.setAttribute("position", new T.BufferAttribute(seeds, 3));
  const uniforms = {
    seconds: { value: 0 },
    screenHeight: { value: 0 },
    gentle: { value: false },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float seconds, screenHeight;
      uniform bool gentle;
      varying float opacity;
      void main() {
        float seed = position.x;
        float size = fract(position.y * 37.1);
        float t = seconds * (gentle ? .25 : 1.);
        float phase = seed * 6.283 + t * (.52 + .45 * size);
        vec3 drift = vec3(.64*t+.65*sin(phase), -t*(1.35+1.6*size), .47*cos(phase));
        vec3 offset = mod(position*144.+drift-cameraPosition+72.,144.)-72.;
        vec3 eye = mat3(viewMatrix)*offset;
        float distanceToEye = length(eye);
        float depth = max(1., -eye.z);
        gl_Position = projectionMatrix * vec4(eye, 1.);
        gl_PointSize = clamp(screenHeight * (.095+.215*size) / depth, 1.5, screenHeight*.015);
        opacity = (.56+.42*size)*smoothstep(2.,9.,distanceToEye)*(1.-smoothstep(46.,72.,distanceToEye));
        opacity *= .42+.58*smoothstep(.08,.37,length(eye.xy)/depth);
        if(gentle) opacity *= .6;
      }`,
    fragmentShader: `
      varying float opacity;
      void main() {
        float radius=length(gl_PointCoord-.5)*2.;
        float soft=1.-smoothstep(.18,1.,radius);
        gl_FragColor=vec4(.94,.975,1.,soft*opacity);
      }`,
  });
  const flakes = new T.Points(geometry, material);
  flakes.name = "Holiday snowfall";
  flakes.frustumCulled = false;
  flakes.renderOrder = 2;
  flakes.onBeforeRender = (renderer) => {
    uniforms.screenHeight.value = renderer.domElement.height;
    uniforms.gentle.value = reduced.matches;
  };
  return flakes;
}

export function holidayRings() {
  let geometry, snow;
  const clock = { value: 0 };
  const pool = [];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function make() {
    geometry ??= wreath();
    const material = new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.holidayTime = clock;
      shader.vertexShader =
        "varying vec3 lamp;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
        #include <begin_vertex>
        lamp=vec3(uv,atan(position.y,position.x));
      `,
        );
      shader.fragmentShader =
        "varying vec3 lamp;uniform float holidayTime;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `
        #include <color_fragment>
        if(lamp.x>=0.){
          float d=length(lamp.xy-.5)*2.;
          if(d>1.)discard;
          float pulse=.5+.5*cos(3.*lamp.z-holidayTime*2.3);
          float core=1.-smoothstep(.16,.32,d);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.97,.76),core);
          diffuseColor.a*=max(core,pow(1.-d,2.)*(.75+1.45*pulse));
        }
      `,
        );
    };
    const mesh = new T.Mesh(geometry, material);
    mesh.name = "Holiday wreath";
    return mesh;
  }
  // Detach before the course disposes its scenery. Each gate gets its own
  // opacity for the existing camera fade and split-screen rendering.
  function clear() {
    snow?.removeFromParent();
    for (const mesh of pool) mesh.removeFromParent();
  }
  function show(scene, rings, boosts) {
    clear();
    snow ??= snowfall(reduced);
    scene.add(snow);
    let count = 0;
    function hang(parent, scale) {
      const mesh = (pool[count] ??= make());
      count++;
      mesh.scale.setScalar(scale);
      mesh.material.opacity = ringOpacity;
      parent.add(mesh);
    }
    for (const ring of rings) hang(ring, 1);
    for (const gate of boosts) hang(gate.mesh, 1.105);
    const extras = [];
    scene.traverse((o) => {
      if (o.userData.wreathRadius) extras.push(o);
    });
    for (const gate of extras) hang(gate, gate.userData.wreathRadius);
  }
  return {
    clear,
    show,
    update(now) {
      clock.value = reduced.matches ? 0 : now * 0.001;
      snow.material.uniforms.seconds.value = now * 0.001;
    },
  };
}
