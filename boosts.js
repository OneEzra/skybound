import { ringOpacity } from "./route.js";
import * as T from "three";
import { portHit, routeX, routeY } from "./port.js";
import { trenchX } from "./trench.js";

const duration = 4,
  ramp = 0.32,
  fade = 1.6;

// Mirror the remaining fade onto the same smoothstep ramp when chaining rings.
export function boostStart(now, previous) {
  const age = now - previous;
  if (age >= duration) return now;
  if (age < ramp) return previous;
  return now - ramp * Math.min(1, (duration - age) / (duration - fade));
}

export function thrust(age) {
  // Keep the quick entry, hold double speed, then ease back to cruise.
  if (age <= 0 || age >= duration) return 0;
  return (
    T.MathUtils.smoothstep(age, 0, ramp) *
    (1 - T.MathUtils.smoothstep(age, fade, duration))
  );
}

// Keep the aperture clear. The paired arrows match the minimap symbol.
function boostRing() {
  const ring = new T.Group();
  const violet = new T.MeshBasicMaterial({
    color: 0x982bff,
    transparent: true,
    opacity: ringOpacity,
  });
  const white = new T.MeshBasicMaterial({
    color: 0xfff8ff,
    transparent: true,
    opacity: ringOpacity,
    side: T.DoubleSide,
  });
  const halo = new T.MeshBasicMaterial({
    color: 0xbf67ff,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  ring.add(
    new T.Mesh(new T.TorusGeometry(1, 0.086, 10, 80), violet),
    new T.Mesh(new T.TorusGeometry(1, 0.14, 10, 80), halo),
    new T.Mesh(new T.TorusGeometry(0.933, 0.018, 6, 80), white),
  );
  const arc = new T.TorusGeometry(1.013, 0.025, 6, 10, Math.PI / 9);
  for (let i = 0; i < 8; i++) {
    const stripe = new T.Mesh(arc, white);
    stripe.rotation.z = ((i + 0.5) * Math.PI) / 4 - Math.PI / 18;
    stripe.position.z = 0.08;
    ring.add(stripe);
  }
  const arrow = new T.Shape();
  arrow.moveTo(-0.18, -0.04);
  arrow.lineTo(0, 0.1);
  arrow.lineTo(0.18, -0.04);
  arrow.lineTo(0.18, -0.14);
  arrow.lineTo(0, -0.006);
  arrow.lineTo(-0.18, -0.14);
  arrow.closePath();
  const chevron = new T.ShapeGeometry(arrow);
  for (const side of [-1, 1]) {
    const badge = new T.Mesh(new T.CircleGeometry(0.285, 32), violet);
    badge.position.set(side * 0.98, 0, 0.1);
    ring.add(badge);
    for (const y of [-0.068, 0.11]) {
      const mark = new T.Mesh(chevron, white);
      mark.position.set(side * 0.98, y, 0.112);
      ring.add(mark);
    }
  }
  return ring;
}

export function boostRings(scene) {
  const model = boostRing();
  const gates = Array.from({ length: 7 }, () => {
    const mesh = model.clone();
    scene.add(mesh);
    return { mesh, position: mesh.position, used: false };
  });
  function place(course, terrain) {
    const port = terrain.height.region === 5;
    // Midway between rings, outside Port Meridian's split lanes.
    const intervals = port
      ? [0, 5, 11, 20, 27, 33, 41]
      : terrain.orbital
        ? [0, 3, 8, 14, 17, 23, 27]
        : [0, 5, 10, 15, 20, 24, 27];
    gates.forEach((gate, i) => {
      const a = course[intervals[i]].position,
        b = course[intervals[i] + 1].position;
      const p = gate.position.lerpVectors(a, b, 0.5);
      const d = -p.z;
      if (port) p.set(routeX(d), routeY(d), -d);
      if (terrain.orbital) p.x = trenchX(d);
      gate.radius = port ? 13 : terrain.orbital ? 29 : 18;
      gate.mesh.scale.setScalar(gate.radius);
      gate.used = false;
      gate.blocked =
        (port && portHit(p)) ||
        p.y - terrain.height(p.x, p.z) < gate.radius ||
        terrain.passes.some(
          (w) => Math.abs(w.z - p.z) < w.depth * 1.7 + gate.radius,
        );
    });
  }
  function draw(pos, solo) {
    for (const g of gates)
      g.mesh.visible =
        solo &&
        !g.blocked &&
        (!g.used || Math.abs(pos.z - g.position.z) < 9) &&
        g.position.distanceTo(pos) < 1100;
  }
  function fire(pos, heading) {
    if (Math.cos(heading) <= 0) return false;
    const gate = gates.find(
      (g) =>
        !g.blocked &&
        !g.used &&
        Math.abs(g.position.z - pos.z) < 2 &&
        Math.hypot(g.position.x - pos.x, g.position.y - pos.y) <
          g.radius * 0.92,
    );
    if (!gate) return false;
    gate.used = true;
    return true;
  }
  return { gates, place, draw, fire };
}

// Sample the current frame only. Trails follow the edges of the scenery
// without replaying an older camera pose or blurring the HTML instruments.
export function boostBlur(renderer) {
  const screen = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const source = { value: null },
    amount = { value: 0 };
  const material = new T.ShaderMaterial({
    uniforms: { source, amount },
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D source;
      uniform float amount;
      void main() {
        vec2 ray = coord - vec2(.5, .53);
        float edge = smoothstep(.26, .56, length(ray * vec2(1., .82)));
        if (edge == 0.) discard;
        vec2 stride = ray * (.006 * amount * edge);
        vec3 sum = vec3(0.);
        for (int i = 0; i < 10; i++) {
          sum += texture2D(source, coord - float(i) * stride).rgb * (10. - float(i));
        }
        gl_FragColor = vec4(sum / 55., 1.);
      }`,
  });
  screen.add(new T.Mesh(new T.PlaneGeometry(2, 2), material));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  return {
    resize() {
      const { width, height } = renderer.domElement;
      if (
        source.value?.image.width === width &&
        source.value.image.height === height
      )
        return;
      source.value?.dispose();
      const frame = new T.FramebufferTexture(width, height);
      frame.minFilter = frame.magFilter = T.LinearFilter;
      source.value = frame;
      renderer.initTexture(frame);
      renderer.compile(screen, camera);
    },
    draw(strength) {
      if (strength <= 0 || reduced.matches) return;
      amount.value = strength;
      renderer.copyFramebufferToTexture(source.value);
      const clear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(screen, camera);
      renderer.autoClear = clear;
    },
  };
}
