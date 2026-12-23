import { finalGate } from "./route.js";
import { canyonId } from "./canyon.js";
import { trenchId } from "./trench.js";
import * as T from "three";
export const halfWidth = 50,
  halfLength = 190;
// Positive when approaching from the launch deck, negative on a return pass.
const direction = (heading) => (Math.cos(heading) >= 0 ? 1 : -1);
const limit = halfLength / 2;
export function onStrip(x, z, s, margin = 0) {
  return (
    Math.abs(x - s.x) <= halfWidth + margin &&
    Math.abs(z - s.z) <= halfLength + margin
  );
}
// A fork at the end of the ring course. Both clearings stay open.
export function clearings(region) {
  if (region === 5)
    return [
      { x: 158, z: -11540, y: 342 },
      { x: -158, z: -11540, y: 342 },
    ];
  if (region === canyonId)
    return [
      { x: -305, z: -finalGate - 781, y: 758 },
      { x: 308, z: -finalGate - 1061, y: 825 },
    ];
  if (region === trenchId)
    return [
      { x: -166, z: -finalGate - 781, y: 3290 },
      { x: 166, z: -finalGate - 781, y: 3290 },
    ];
  return [
    { x: 245, z: -finalGate - 781, y: [1360, 1410, 1300][region] },
    { x: -395, z: -finalGate - 1081, y: [1260, 1280, 1220][region] },
  ];
}
export function levelGround(x, z, h, sites) {
  for (const site of sites) {
    if (!onStrip(x, z, site, 222)) continue;
    const d = Math.hypot(
      Math.max(0, Math.abs(x - site.x) - halfWidth),
      Math.max(0, Math.abs(z - site.z) - halfLength),
    );
    if (d < 222)
      return T.MathUtils.lerp(site.y, h, T.MathUtils.smoothstep(d, 35, 222));
  }
  return h;
}
export function landingRun(
  scene,
  prefix = "",
  hud = document.getElementById("hud"),
) {
  const root = new T.Group();
  scene.add(root);
  const mapPoint = new T.Vector3();
  const shade = document.createElement("canvas");
  shade.width = shade.height = 64;
  const brush = shade.getContext("2d");
  const gradient = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "#000b");
  gradient.addColorStop(1, "#0000");
  brush.fillStyle = gradient;
  brush.fillRect(0, 0, 64, 64);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shade),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  root.add(shadow);
  const hint = document.getElementById(prefix + "approach");
  const markers = Array.from({ length: 2 }, (_, i) => {
    const pad = new T.Group();
    const canvas = document.createElement("canvas");
    canvas.width = 500;
    canvas.height = 1900;
    const ctx = canvas.getContext("2d");
    ctx.scale(5, 5);
    ctx.fillStyle = "#394550";
    ctx.fillRect(0, 0, 100, 380);
    ctx.fillStyle = "#54ffb0";
    for (const x of [0, 97]) ctx.fillRect(x, 0, 3, 380);
    for (const z of [0, 377]) ctx.fillRect(0, z, 100, 3);
    ctx.fillStyle = "#f5faf7";
    for (const x of [5, 94]) ctx.fillRect(x, 4, 1, 372);
    for (let z = 78; z < 310; z += 23) ctx.fillRect(48.6, z, 2.8, 12);
    for (let end = 0; end < 2; end++) {
      ctx.save();
      if (end) {
        ctx.translate(100, 380);
        ctx.rotate(Math.PI);
      }
      for (let x = 11; x < 90; x += 7) ctx.fillRect(x, 9, 4, 21);
      for (const x of [17, 75]) ctx.fillRect(x, 67, 8, 27);
      ctx.font = "bold 25px Arial";
      ctx.textAlign = "center";
      ctx.translate(50, 40);
      ctx.rotate(Math.PI);
      ctx.fillText("0" + (i + 1), 0, 0);
      ctx.restore();
    }
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    const runway = new T.Mesh(
      new T.PlaneGeometry(halfWidth * 2, halfLength * 2),
      new T.MeshBasicMaterial({
        map,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -3,
      }),
    );
    runway.rotation.x = -Math.PI / 2;
    runway.position.y = 0.32;
    pad.add(runway);
    const cutoff = new T.Mesh(
      new T.PlaneGeometry(halfWidth * 2, 4),
      new T.MeshBasicMaterial({
        color: 0xffab2c,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -5,
      }),
    );
    cutoff.rotation.x = -Math.PI / 2;
    cutoff.position.y = 0.39;
    // Tint the overrun zone on this pilot's approach end only.
    const warning = new T.Mesh(
      new T.PlaneGeometry(halfWidth * 2, halfLength - limit),
      new T.MeshBasicMaterial({
        color: 0xff7b14,
        transparent: true,
        opacity: 0.27,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      }),
    );
    warning.position.y = -(halfLength - limit) / 2;
    cutoff.add(warning);
    pad.add(cutoff);
    root.add(pad);
    const tag = document.createElement("div");
    tag.className = "landing-tag";
    tag.innerHTML =
      '<b></b><svg viewBox="0 0 42 34"><path d="M4 4L21 15L38 4M4 17L21 28L38 17"/></svg>';
    hud.append(tag);
    return { tag, pad, cutoff };
  });
  let roll = null;
  let sites = [],
    index = 0;
  function reset() {
    roll = null;
    shadow.visible = false;
    sites = [];
    index = 0;
    for (const m of markers) {
      m.tag.hidden = true;
      m.pad.visible = false;
    }
    hint.hidden = true;
  }
  function open(all) {
    sites = all;
    sites.forEach((s, i) => {
      const m = markers[i];
      m.pad.position.set(s.x, s.y, s.z);
      m.pad.visible = true;
    });
    hint.hidden = true;
  }
  function step(pos, vy, heading = 0) {
    if (vy > 0) return;
    const touchdown = sites.findIndex(
      (s) => onStrip(pos.x, pos.z, s) && pos.y <= s.y + 8,
    );
    if (touchdown >= 0) {
      index = touchdown;
      const progress = (sites[index].z - pos.z) * direction(heading);
      return progress > limit ? "late" : "land";
    }
  }
  function beginRoll(f) {
    const site = sites[index],
      sign = direction(f.heading);
    const room = halfLength - (site.z - f.pos.z) * sign - 8;
    const duration = 3.6;
    // Fit even a fast jet into the remaining pavement without overshooting.
    const power = Math.max(2, (f.speed * duration) / room);
    const align = sign === 1 ? 0 : Math.PI;
    roll = {
      age: 0,
      duration,
      power,
      site,
      sign,
      align,
      yaw: Math.atan2(Math.sin(f.heading - align), Math.cos(f.heading - align)),
      start: f.pos.clone(),
      speed: f.speed,
      bank: f.bank,
      pitch: f.pitch,
    };
    for (const m of markers) {
      m.tag.hidden = true;
      m.cutoff.visible = false;
    }
    hint.hidden = true;
  }
  function brake(f, dt) {
    const r = roll;
    r.age = Math.min(r.duration, r.age + dt);
    const left = 1 - r.age / r.duration;
    const settle = 1 - T.MathUtils.smoothstep(r.age, 0, 0.85);
    const progress = 1 - left ** r.power;
    f.speed = r.speed * left ** (r.power - 1);
    f.heading = r.align + r.yaw * settle;
    f.bank = r.bank * settle;
    f.pitch = r.pitch * settle;
    f.pos.z =
      r.start.z - ((r.sign * r.speed * r.duration) / r.power) * progress;
    f.pos.x = T.MathUtils.lerp(r.start.x, r.site.x, progress * 0.35);
    const ground = r.site.y + [0.61, 0.89, 0.69][f.mode];
    const y = T.MathUtils.lerp(ground, r.start.y, settle);
    f.vy = (y - f.pos.y) / dt;
    f.pos.y = y;
    shadow.visible = true;
    shadow.position.set(f.pos.x, r.site.y + 0.35, f.pos.z);
    shadow.scale.set([2.6, 4.2, 4.1][f.mode], f.mode === 2 ? 5 : 3, 1);
    shadow.material.opacity = 1 - settle * 0.8;
    return left === 0;
  }
  function draw(pos, cam, heading = 0) {
    if (roll) return;
    if (!sites.length) return;
    cam.updateMatrixWorld();
    const readings = [];
    hint.hidden = sites.every(
      (s) => Math.hypot(s.x - pos.x, s.z - pos.z) > 1850,
    );
    sites.forEach((s, i) => {
      const distance = Math.hypot(s.x - pos.x, s.z - pos.z);
      const delta = Math.round(pos.y - s.y);
      const guide =
        Math.abs(delta) <= 8
          ? "Level"
          : (delta > 0 ? "↓" : "↑") + Math.abs(delta) + " m";
      readings.push(i + 1 + "  ·  " + Math.round(distance) + " m  " + guide);
      const { tag, cutoff } = markers[i];
      tag.classList.toggle("far", distance > 2100);
      cutoff.visible = true;
      cutoff.position.z = -direction(heading) * limit;
      cutoff.rotation.z = direction(heading) === 1 ? Math.PI : 0;
      mapPoint.set(s.x, s.y + 12, s.z).project(cam);
      tag.hidden =
        mapPoint.z > 1 ||
        mapPoint.z < -1 ||
        Math.abs(mapPoint.x) > 0.96 ||
        mapPoint.y < -0.94 ||
        mapPoint.y > 0.85;
      if (tag.hidden) return;
      tag.style.left = (mapPoint.x + 1) * 50 + "%";
      const offset = Math.min(9, 3000 / Math.max(distance, 1));
      tag.style.top = Math.max(12, (1 - mapPoint.y) * 50 - offset) + "%";
      tag.firstChild.textContent = "STRIP " + (i + 1);
    });
    hint.textContent = readings.join("    |    ");
  }
  reset();
  return {
    open,
    step,
    beginRoll,
    brake,
    get rolling() {
      return !!roll && roll.age < roll.duration;
    },
    get rollTime() {
      return roll?.age ?? 0;
    },
    draw,
    reset,
    get remaining() {
      return sites;
    },
    get number() {
      return index + 1;
    },
  };
}
