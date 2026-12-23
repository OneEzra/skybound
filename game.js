import { grazing } from "./graze.js";
import { holidayRings } from "./holiday.js";
import { mountainLight } from "./alpineLight.js";
import { boostRings, boostBlur, boostStart, thrust } from "./boosts.js";
import {
  portHit,
  trafficHit,
  weather,
  showChoices,
  collectChoice,
  bonusRings,
  forks,
  routeX,
  routeY,
  bump,
} from "./port.js";
import { alpineTick, glide, courseX, alpineGates } from "./alps.js";
import { planMask, isSide, updateMask } from "./forkmap.js";
import { flightGuide } from "./guide.js";
import { ringCount, ringDistance, ringOpacity } from "./route.js";
import { canyonId, canyonGate, gateHeight } from "./canyon.js";
import { trenchX } from "./trench.js";
import { signal, inputTest } from "./signal.js";
import { launchDeck, onRail, runUp } from "./launch.js";
import { radio } from "./radio.js";
import { designs, paintShop } from "./paint.js";
import { advance, cruise, sink, barrelRoll } from "./physics.js";
import { race } from "./race.js";
import { landingRun } from "./landing.js";
import { wildlife } from "./wildlife.js";
import { instruments } from "./instruments.js";
import { migration } from "./geese.js";
import { controller, scanControllers } from "./controller.js";
import * as T from "three";
import { world } from "./world.js";
import { gear } from "./gear.js";
const $ = (id) => document.getElementById(id),
  V = T.Vector3,
  clamp = T.MathUtils.clamp;
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(60, 1, 0.6, 40000),
  renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
scene.fog = new T.FogExp2(0x9bbad9, 0.000225);
let light = new T.DirectionalLight(0xffecd9, 2.65);
light.position.set(7, 10, 4);
const fill = new T.HemisphereLight(0xfffaff, 0xadc6e3, 1.68);
scene.add(light, fill);
const sunlight = mountainLight(renderer, light, fill);
let terrain = world(scene, pew, sunlight),
  scrape = grazing(scene, terrain),
  pilot = new T.Group(),
  models = [0, 1, 2].map(gear);
pilot.add(...models);
scene.add(pilot);
const soloRoll = barrelRoll();
const boosts = boostRings(scene);
const blurEdges = boostBlur(renderer);
let firedAt = -Infinity;
const deck = launchDeck(scene, terrain);
let pulseUntil = 0;
let remaining = runUp,
  railMode = 0,
  railSpeed = 0;
const landing = landingRun(scene);
const fauna = wildlife(scene, terrain.height);
const panel = instruments(terrain.height);
const geese = migration(scene, terrain.height);
function resize() {
  cam.aspect = innerWidth / innerHeight;
  cam.fov = cam.aspect < 1 ? 82 : 71;
  cam.updateProjectionMatrix();
  renderer.setPixelRatio(
    Math.min(
      devicePixelRatio,
      1.65,
      Math.sqrt(3100000 / (innerWidth * innerHeight)),
    ),
  );
  renderer.setSize(innerWidth, innerHeight);
  blurEdges.resize();
}
onresize = resize;
resize();
const icons = [
  "M16 1a3 3 0 1 1 0 6 3 3 0 1 1 0-6 M12 7h8l11 5-1 2-3-1-5 7-1-6-1 5 4 11-5 1-3-7-3 7-5-1 4-11-1-5-1 6-5-7-3 1-1-2z",
  "M16 3 1 20 15 15v6l-4 7h10l-4-7v-6l14 5zM16 23l2 4h-4z",
  "M16 1q2 0 3 10l12 10v3l-12-5-1 6 4 4v2l-6-2-6 2v-2l4-4-1-6-12 5v-3l12-10Q14 1 16 1",
];
const names = ["Wingsuit", "Hang glider", "Jet"],
  ranges = [
    "Silver Alps",
    "Ember Ridge",
    "Glacier Bay",
    "Grand Canyon",
    "Ion Rift",
    "Port Meridian",
  ];
let mode = 0,
  region = 5,
  state = "home",
  keys = {},
  time,
  points,
  hits,
  heading,
  bank,
  pitch,
  speed,
  vy,
  msgUntil,
  near,
  record = 0,
  muted = false,
  audio,
  effects,
  gain,
  filter,
  course = [],
  trail = [],
  bestKey = "skybound-best-v1";
try {
  record = Number(localStorage.getItem(bestKey)) || 0;
} catch {}
const pos = pilot.position,
  fmt = (x) => Math.floor(x).toLocaleString("en-US");
$("record").textContent = fmt(record);
function soundIcon() {
  $("sound").innerHTML =
    '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-5v16l-5-5H3zM' +
    (muted ? "16 10l5 5m0-5-5 5" : "16 8q4 4 0 8m3-11q6 7 0 14") +
    '"/></svg>';
  $("sound").setAttribute("aria-pressed", String(!muted));
}
function startAudio() {
  if (!window.AudioContext) return;
  if (audio) {
    audio.resume();
    return audio;
  }
  audio = new AudioContext();
  effects = audio.createGain();
  effects.connect(audio.destination);
  gain = audio.createGain();
  gain.gain.value = 0;
  filter = audio.createBiquadFilter();
  let buf = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate),
    arr = buf.getChannelData(0);
  for (let i = 0; i < arr.length; i++) arr[i] = Math.random() * 2 - 1;
  let src = audio.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.connect(filter).connect(gain).connect(effects);
  src.start();
  return audio;
}
const music = radio(startAudio, (level) => {
  if (effects) effects.gain.setTargetAtTime(level, audio.currentTime, 0.05);
});
function pew() {
  if (!audio || muted || state !== "fly") return;
  const osc = audio.createOscillator(),
    env = audio.createGain(),
    t = audio.currentTime;
  osc.type = "triangle";
  osc.frequency.setValueAtTime(1480, t);
  osc.frequency.exponentialRampToValueAtTime(145, t + 0.17);
  env.gain.setValueAtTime(0.001, t);
  env.gain.exponentialRampToValueAtTime(0.16, t + 0.008);
  env.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  osc.connect(env).connect(effects);
  osc.start(t);
  osc.stop(t + 0.21);
}
function ding() {
  if (!audio || muted) return;
  for (let f of [660, 990]) {
    let o = audio.createOscillator(),
      g = audio.createGain(),
      t = audio.currentTime + (f === 660 ? 0 : 0.09);
    o.frequency.value = f;
    g.gain.setValueAtTime(0.085, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    o.connect(g).connect(effects);
    o.start(t);
    o.stop(t + 0.5);
  }
}
soundIcon();
$("sound").onclick = () => {
  muted = !muted;
  soundIcon();
  if (!muted && state === "fly") startAudio();
};
$("full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen?.();
function showTray(open) {
  $("tray").hidden = !open;
  $("equipment").setAttribute("aria-expanded", String(open));
  $("options").setAttribute("aria-expanded", String(open));
}
$("options").onclick = $("equipment").onclick = () =>
  showTray($("tray").hidden);
document.addEventListener("pointerdown", (e) => {
  if (!$("dock").contains(e.target)) showTray(false);
});
const shop = paintShop(),
  applyPaint = shop.bind(pilot);
let editing = 0,
  secondMode = null;
function previewMode() {
  return editing === 1 ? (secondMode ?? mode) : mode;
}
function setSecond(i) {
  secondMode = i;
  preview();
}
$("paintPrev").onclick = () =>
  editing ? setSecond((previewMode() + 2) % 3) : choose((mode + 2) % 3);
$("paintNext").onclick = () =>
  editing ? setSecond((previewMode() + 1) % 3) : choose((mode + 1) % 3);
function preview() {
  const s = shop.settings[editing][previewMode()];
  $("paintTitle").textContent = names[previewMode()];
  $("base").value = s.base;
  $("stripe").value = s.stripe;
  Array.from($("editing").children).forEach((el, i) =>
    el.setAttribute("aria-pressed", editing === i),
  );
  Array.from($("patterns").children).forEach((el, i) =>
    el.setAttribute("aria-pressed", s.style === i),
  );
  if (duo && state === "home") refreshPilots();
  applyPaint(editing, previewMode());
  models.forEach((m, i) => (m.visible = i === previewMode()));
}
function garage(open) {
  $("garage").hidden = !open;
  if (open) music.close();
  $("customize").setAttribute("aria-expanded", open);
  if (!open) editing = 0;
  preview();
}
$("customize").onclick = () => garage($("garage").hidden);
$("donePaint").onclick = () => garage(false);
Array.from($("editing").children).forEach(
  (el, i) =>
    (el.onclick = () => {
      editing = i;
      preview();
    }),
);
designs.forEach(([title, base, stripe], style) => {
  const btn = document.createElement("button");
  btn.innerHTML = "<i></i>" + title;
  btn.onclick = () => {
    shop.settings[editing][previewMode()] = { style, base, stripe };
    shop.save();
    preview();
  };
  $("patterns").append(btn);
});
for (const field of ["base", "stripe"])
  $(field).oninput = (e) => {
    const s = shop.settings[editing][previewMode()];
    s[field] = e.target.value;
    if (s.style === 0) s.style = 5;
    shop.save();
    preview();
  };
function choose(i) {
  if (landing.rolling) return;
  $("equipment").innerHTML =
    '<svg viewBox="0 0 32 32"><path d="' +
    icons[i] +
    '"/></svg>' +
    names[i] +
    "<i></i>";
  $("equipment").setAttribute("aria-label", names[i] + " • Flight controls");
  showTray(false);
  mode = i;
  preview();
  models.forEach((m, j) => {
    m.visible = j === previewMode();
    let b = $("modes").children[j];
    b.classList.toggle("selected", j === i);
    b.setAttribute("aria-pressed", j === i);
  });
  if (state === "home") {
    speed = cruise[i];
    vy = -sink[i];
    setCourse();
  } else if (state === "fly") toast(names[i]);
}
names.forEach((n, i) => {
  let b = document.createElement("button");
  b.innerHTML =
    '<svg viewBox="0 0 32 32"><path d="' + icons[i] + '"/></svg>' + n;
  b.title = n + " (" + (i + 1) + ")";
  b.onclick = () => choose(i);
  $("modes").append(b);
});
for (let i = -45; i <= 45; i++) {
  let el = document.createElement("i");
  el.style.left = 155 + i * 17 + "px";
  if (i % 9 === 0) {
    el.className = "major";
    let b = document.createElement("b");
    b.style.left = el.style.left;
    b.textContent = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][
      (i / 9 + 8) % 8
    ];
    $("strip").append(b);
  }
  $("strip").append(el);
}
const ringGeo = new T.TorusGeometry(1, 0.039, 12, 96),
  inner = new T.TorusGeometry(0.955, 0.008, 6, 96);
for (let i = 0; i < 48; i++) {
  let g = new T.Group();
  g.userData.bonus = i % 5 === 4;
  g.add(
    new T.Mesh(
      ringGeo,
      new T.MeshBasicMaterial({
        color: g.userData.bonus ? 0xffda14 : 0xff610c,
      }),
    ),
    new T.Mesh(inner, new T.MeshBasicMaterial({ color: 0xfff4ca })),
  );
  for (let j = 0; j < 4; j++)
    g.add(
      new T.Mesh(
        new T.TorusGeometry(1, 0.041, 10, 8, 0.16).rotateZ(
          (j * Math.PI) / 2 - 0.08,
        ),
        new T.MeshBasicMaterial({ color: 0xfff8de }),
      ),
    );
  scene.add(g);
  course.push(g);
}
const allRings = course.slice();
const holiday = holidayRings();
let festive = false;
$("holiday").onclick = () => {
  festive = !festive;
  $("holiday").setAttribute("aria-checked", festive);
  if (festive) holiday.show(scene, allRings, boosts.gates);
  else holiday.clear();
  music.holiday(festive);
};
function setCourse() {
  const count = region === 5 ? 48 : ringCount;
  course.splice(0, course.length, ...allRings.slice(0, count));
  for (let j = count; j < 48; j++) allRings[j].visible = false;
  let ratio = sink[mode] / cruise[mode];
  course.forEach((g, i) => {
    let d = ringDistance(i),
      x =
        i === 0
          ? 0
          : Math.sin(i * 0.67) * Math.min(i * 101, 200) +
            Math.sin(-d / 1100) * Math.min(520, Math.max(0, (d - 690) * 0.42));
    const core = terrain.orbital && i === course.length - 1;
    g.userData.bonus = i % 5 === 4 || core;
    g.children[0].material.color.set(
      core
        ? 0xff40a1
        : g.userData.bonus
          ? 0xffda14
          : terrain.orbital
            ? 0x39f0ff
            : region === canyonId
              ? 0x00f5ff
              : 0xff610c,
    );
    if (region === canyonId) x = canyonGate(d);
    if (terrain.orbital) x = trenchX(d);
    let r = terrain.orbital ? 42 : region === canyonId ? 27 + i : 17 + i * 1.25;
    g.position.set(
      x,
      terrain.orbital
        ? 3450
        : region === canyonId
          ? Math.max(gateHeight(d), terrain.height(x, -d) + r + 35)
          : Math.max(terrain.height(x, -d) + r + 32, 3450 - d * ratio),
      -d,
    );
    const pass = terrain.passes.find((p) => p.z === -d);
    if (region === 5) {
      g.position.set(routeX(d), routeY(d), -d);
      r = pass ? 12 : 18;
    }
    if (region === 0 && d < 2789) {
      g.position.set(courseX(d), glide(d), -d);
      const gate = alpineGates.find((k) => k.d === d);
      if (gate) {
        r = gate.r - 2;
        g.position.x = gate.x;
      }
    }
    if (pass?.gate && region > 0 && region < 5) {
      r = pass.width - 3;
      g.position.set(pass.x, pass.y, pass.z);
    }
    if (pass && pass.solid(g.position)) g.position.set(pass.x, pass.y, -d);
    if (pass && Math.abs(pass.y - g.position.y) < pass.width)
      g.position.x = pass.x;
    g.scale.setScalar(r);
    g.visible = true;
    g.userData.hit = false;
  });
  boosts.place(course, terrain);
}
for (let side of [-1, 1]) {
  let arr = new Float32Array(42 * 3),
    geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(arr, 3));
  let o = new T.Line(
    geo,
    new T.LineBasicMaterial({
      color: 0xfafaff,
      transparent: true,
      opacity: 0.42,
    }),
  );
  o.frustumCulled = false;
  scene.add(o);
  trail.push({ o, arr, side });
}
let duo = false,
  rule = 0;
const rules = Array.from(document.querySelectorAll("[data-rule]"));
const ruleHints = [
  "A little shove. Terrain hits cost 3 seconds.",
  "Both pilots lose speed and spin briefly.",
  "Midair contact ends the round for both pilots.",
];
rules.forEach(
  (btn, i) =>
    (btn.onclick = () => {
      rule = i;
      rules.forEach((el, j) => el.setAttribute("aria-pressed", i === j));
      $("ruleHint").textContent = ruleHints[i];
    }),
);
function cycleRules() {
  rules[(rule + 1) % rules.length].click();
}
const match = race({
  deck,
  shop,
  scene,
  renderer,
  terrain,
  pilot,
  course,
  ding,
  results: (winner, table) => {
    state = "end";
    dialog(winner, table, "Race again", launch);
  },
});
function modeFor(i) {
  return i ? (secondMode ?? mode) : mode;
}
function setFinish(i, delta) {
  const gear = modeFor(i);
  const style =
    (shop.settings[i][gear].style + delta + designs.length) % designs.length;
  const [, base, stripe] = designs[style];
  shop.settings[i][gear] = { style, base, stripe };
  shop.save();
  preview();
}
const cards = match.players.map(({ i, box }) => {
  const card = document.createElement("div");
  card.className = "loadout";
  card.innerHTML = `<strong>Player ${i + 1}</strong>
 <div class="selectGear"><button aria-label="P${i + 1} previous vehicle">‹</button><b></b><button aria-label="P${i + 1} next vehicle">›</button></div>
 <div class="selectPaint"><button aria-label="P${i + 1} previous finish">‹</button><span></span><button aria-label="P${i + 1} next finish">›</button></div>
 <div class="tints"><label>Base <input type="color" aria-label="P${i + 1} base"></label><label>Stripe <input type="color" aria-label="P${i + 1} stripe"></label></div>`;
  box.append(card);
  card.querySelectorAll("button").forEach(
    (button, j) =>
      (button.onclick = () => {
        const delta = j % 2 ? 1 : -1;
        if (j < 2) (i ? setSecond : choose)((modeFor(i) + delta + 3) % 3);
        else setFinish(i, delta);
      }),
  );
  card.querySelectorAll("input").forEach(
    (input, j) =>
      (input.oninput = () => {
        const s = shop.settings[i][modeFor(i)];
        s[j ? "stripe" : "base"] = input.value;
        if (!s.style) s.style = 5;
        shop.save();
        preview();
      }),
  );
  return card;
});
function refreshPilots() {
  cards.forEach((card, i) => {
    const m = modeFor(i),
      s = shop.settings[i][m];
    match.gear(i, m);
    card.querySelector("b").textContent = names[m];
    card.querySelector("span").textContent = designs[s.style][0];
    card
      .querySelectorAll("input")
      .forEach((el, j) => (el.value = j ? s.stripe : s.base));
  });
}
function stage() {
  pilot.visible = false;
  for (const t of trail) t.o.visible = false;
  match.start(mode, region, rules[rule].dataset.rule, secondMode, true);
  refreshPilots();
}
function players(two) {
  if (state !== "home") return;
  duo = two;
  $(two ? "tray" : "garage").prepend($("holiday"));
  showTray(false);
  if (two) {
    secondMode ??= mode;
    stage();
  } else match.stop();
  garage(false);
  $("one").setAttribute("aria-pressed", !two);
  $("two").setAttribute("aria-pressed", two);
  document.body.classList.toggle("duo", two);
}
$("one").onclick = () => players(false);
$("two").onclick = () => players(true);
let checkpoint = null;
let nextSave = 1000;
const forkExits = forks.map((f) => f.rings.at(-1) + 25);

function scheduleCheckpoint(distance) {
  // A passage can bring the next regular save forward.
  if (!checkpoint || distance > -checkpoint.flight.pos.z)
    nextSave = Math.min(nextSave, distance);
}

function checkProgress() {
  const d = -pos.z;
  if (d < nextSave || d > -course.at(-1).position.z + 60) return;
  // Never resume inside the sewer, a passage, a roll or a steep turn.
  nextSave = d + 8;
  if (region === 5 && d >= 6940 && d < 7980) return;
  if (
    soloRoll.angle ||
    Math.cos(heading) < 0.6 ||
    Math.abs(bank) > 0.65 ||
    terrain.passes.some((p) => Math.abs(p.z - pos.z) < p.depth * 1.7)
  )
    return;

  const flight = { pos: pos.clone(), mode, bank, pitch, heading, speed, vy };
  // Test two seconds of hands-off flight before replacing a good save.
  const probe = { ...flight, pos: pos.clone() };
  for (let i = 0; i < 200; i++) {
    const p = probe.pos;
    if (
      p.y - terrain.height(p.x, p.z) < 9 ||
      (region === 5
        ? portHit(p)
        : terrain.passes.some(
            (w) => Math.abs(w.z - p.z) <= w.depth * 1.7 && w.solid(p),
          ))
    )
      return;
    advance(
      probe,
      0.01,
      0,
      0,
      terrain.height,
      thrust(time + i * 0.01 - firedAt),
    );
  }

  checkpoint = {
    flight,
    time,
    points,
    hits,
    near,
    sprint,
    rolled,
    pulseUntil,
    rings: course.map((g) => (g.userData.hit ? g.userData.hitTime : null)),
    firedAt,
    usedBoosts: boosts.gates.map((g) => g.used),
    passes: terrain.passes.map((p) => p.done),
  };
  planNextSave(d);
  showCheckpoint("Checkpoint saved");
}

function planNextSave(d) {
  nextSave = d + 1000;
  if (region === 5) {
    const exit = forkExits.find((x) => x > d + 40);
    if (exit) scheduleCheckpoint(exit);
  }
}

function showCheckpoint(label) {
  const el = $("checkpoint");
  el.textContent = label + " · " + fmt(-checkpoint.flight.pos.z) + " m";
  el.getAnimations().forEach((a) => a.cancel());
  el.animate(
    [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }],
    2200,
  );
}

function retryCheckpoint() {
  const { flight, rings, passes } = checkpoint;
  remaining = 0;
  firedAt = checkpoint.firedAt;
  boosts.gates.forEach((g, i) => (g.used = checkpoint.usedBoosts[i]));
  pos.copy(flight.pos);
  choose(flight.mode);
  ({ bank, pitch, heading, speed, vy } = flight);
  ({ time, points, hits, near, sprint, rolled, pulseUntil } = checkpoint);
  course.forEach((g, i) => {
    g.userData.hit = rings[i] !== null;
    g.userData.hitTime = rings[i];
  });
  terrain.passes.forEach((p, i) => {
    p.done = passes[i];
    p.entered = 0;
  });
  planNextSave(-pos.z);
  scrape.reset();
  geese.reset();
  panel.reset();
  soloRoll.reset();
  keys = {};
  msgUntil = 0;
  $("toast").textContent = "";
  startFlight();
  showCheckpoint("Resumed");
}

function reset() {
  checkpoint = null;
  firedAt = -Infinity;
  planNextSave(0);
  $("checkpoint")
    .getAnimations()
    .forEach((a) => a.cancel());
  sprint = false;
  rolled = false;
  for (const b of bonusRings) b.ring.visible = true;
  for (const pass of terrain.passes) {
    pass.entered = 0;
    pass.done = false;
  }
  landing.reset();
  scrape.reset();
  geese.reset();
  panel.reset();
  soloRoll.reset();
  pulseUntil = 0;
  remaining = runUp;
  railMode = mode;
  railSpeed = 0;
  pos.set(0, terrain.launchY, 0);
  time = points = hits = heading = bank = pitch = near = msgUntil = 0;
  speed = cruise[mode];
  vy = -sink[mode];
  keys = {};
  setCourse();
  for (let t of trail) t.arr.fill(0);
  $("toast").textContent = "";
}
function change(n) {
  region = (region + n + ranges.length) % ranges.length;
  scene.fog.density = region === 5 ? 0.00125 : 0.000225;
  $("location").textContent =
    region === 5
      ? "Sewer run · Summit to Sea"
      : region === 0
        ? "Alpine express"
        : region === canyonId
          ? "Arizona · USA"
          : region === 4
            ? "Orbital trench"
            : "Mountain range";
  $("name").textContent = ranges[region];
  if (festive) holiday.clear();
  terrain.generate(region);
  if (festive) holiday.show(scene, allRings, boosts.gates);
  light.color.set(
    terrain.orbital ? 0xc6e7ff : region === canyonId ? 0xffdbac : 0xffecd9,
  );
  sunlight.setCourse(region);
  fauna.clear(region);
  reset();
  if (duo) stage();
}
$("prev").onclick = () => change(-1);
$("next").onclick = () => change(1);
let rolled = false;
function flyChallenges() {
  const d = -pos.z;
  collectChoice(pos, course, (b, gate) => {
    gate.userData.hitTime = time;
    hits++;
    points += 1200;
    ding();
    toast("+1,200 · " + b.name);
  });
  if (
    d > 1500 &&
    d < 2060 &&
    !rolled &&
    Math.abs(soloRoll.angle) > Math.PI * 0.95
  ) {
    rolled = true;
    points += 1500;
    toast("+1,500 · Air show");
    ding();
  }
}
function routeTip(d) {
  const choice = forks.find(
    (f) => d >= f.range[0] - 300 && d < f.rings[0] + 65,
  );
  if (choice) return choice.tip;
  const active = forks.find((f) => d >= f.rings[0] && d <= f.range[3]);
  if (
    active &&
    Math.hypot(routeX(d, true) - pos.x, routeY(d, true) - pos.y) <
      Math.hypot(routeX(d) - pos.x, routeY(d) - pos.y)
  )
    return active.name + " · +1,200 per ring";
  if (d > 1460 && d < 2060 && !rolled)
    return "Bank + X · Roll before the train";
  if (d > 2220 && d < 2460) return "Dive toward the highway";
  if (d > 3300 && d < 3630) return "Pull up · Upper skybridge";
  if (d > 4150 && d < 4480) return "Dive · Lower skybridge";
  if (d > 4660 && d < 5250)
    return "Meridian Works · Fly through the loading bay";
  if (d >= 5250 && d < 6510) return "Factory · Follow the pipe racks";
  if (d >= 6510 && d < 6940) return "Below the factory · Enter either drain";
  if (d > 6800 && d < 7950) return "Sewer · Stay above the water";
  if (d > 8450 && d < 9050) return "Duck under the freight";
  if (wind > 0)
    return (
      "Tailwind · " + Math.round(speed * (1 + 0.46 * wind) * 3.6) + " km/h"
    );
  if (d > 8000 && d < 9660)
    return (
      "Clear 3 cranes for a tailwind · " +
      terrain.passes.filter((p) => p.gate?.name === "Cargo crane" && p.done)
        .length +
      " / 3"
    );
  if (d > 10200) return "Bridge sprint · Choose a runway";
  return "";
}
// Brief tailwind for clearing all three cargo cranes. Keep the glide angle.
let sprint = false,
  wind = 0;
function tailwind(dt) {
  const d = -pos.z;
  if (
    !sprint &&
    d > 9660 &&
    d < 9740 &&
    terrain.passes.filter((p) => p.gate?.name === "Cargo crane" && p.done)
      .length === 3
  ) {
    sprint = true;
    toast("Clean sweep · Tailwind +2,000");
    points += 2000;
    ding();
  }
  if (!sprint || d < 9660 || d > 10650) return;
  const extra = 0.46 * bump(d, 9660, 9760, 10300, 10650) * dt;
  pos.z -= Math.cos(heading) * speed * extra;
  pos.x += Math.sin(heading) * speed * extra;
  pos.y += vy * extra;
}
function windLens() {
  const strength =
    region === 5 && state === "fly" && !match.active && sprint
      ? bump(-pos.z, 9660, 9760, 10300, 10650)
      : 0;
  wind = strength;
  const fov = (cam.aspect < 1 ? 82 : 71) + wind * 12;
  if (cam.fov === fov) return;
  cam.fov = fov;
  cam.updateProjectionMatrix();
}
const districts = [
  "Mountain outskirts",
  "Suburban approach",
  "Downtown",
  "Meridian Works",
  "Factory sewers",
  "Shipping terminal",
  "Waterfront finale",
];
const boundaries = [0, 1550, 3100, 5250, 6940, 7950, 10200];
const journey = document.createElement("div");
journey.style.cssText =
  "position:fixed;top:2%;left:50%;transform:translateX(-50%);pointer-events:none;text-align:center;color:white;font:700 clamp(9px,1.15vw,15px) system-ui;letter-spacing:.08em;text-transform:uppercase;background:#071827dc;border-radius:7px;padding:7px 14px;white-space:nowrap;z-index:4;border-bottom:3px solid #5ee9e3";
document.body.append(journey);
function sectionHUD() {
  const d = Math.max(0, -pos.z);
  journey.hidden = region !== 5 || state !== "fly" || match.active || d > 11250;
  if (!journey.hidden) {
    const idx = boundaries.filter((start) => d >= start).length - 1;
    const cue = planCue(d);
    journey.style.color = cue.startsWith("◆")
      ? "#69ffe9"
      : cue
        ? "#ffbd86"
        : "white";
    const label =
      cue ||
      routeTip(d) ||
      (innerWidth < 720
        ? districts[idx]
        : idx +
          1 +
          " / 7   ·   " +
          districts[idx] +
          "   ·   " +
          ((11540 - d) / 1000).toFixed(1) +
          " km");
    if (journey.textContent !== label) journey.textContent = label;
  }
}
const pathNames = [
  "High ridge",
  "Highway",
  "Skybridges",
  "Factory floor",
  "Main sewer",
  "Cargo cranes",
  "Center span",
];
const detours = [
  "Ridge dive",
  "Rail arch",
  "Underpass",
  "Factory rafters",
  "Storm drain",
  "Freight alley",
  "Outer span",
];
let initialMask = Number(new URLSearchParams(location.search).get("route")) - 1;
if (!Number.isInteger(initialMask) || initialMask < 0 || initialMask > 127)
  initialMask = 42;
const mapBox = document.createElement("dialog"),
  mapKey = document.createElement("button");
mapBox.id = "forkMap";
mapBox.setAttribute("aria-label", "Summit to Sea route planner");
mapKey.id = "openForkMap";
mapKey.hidden = true;
document.body.append(mapBox, mapKey);
mapBox.innerHTML = `<style>
#forkMap{width:min(630px,96vw);max-width:96vw;max-height:96dvh;box-sizing:border-box;padding:clamp(12px,2vw,24px);border:1px solid #557289;border-radius:20px;background:linear-gradient(125deg,#152f40,#071523 70%);color:#f6fbff;box-shadow:0 24px 85px #0008;font:14px/1.2 system-ui;overflow:auto;touch-action:pan-y;pointer-events:auto;user-select:none;color-scheme:dark}
#forkMap::backdrop{background:#041322a8}
#forkMap button,#openForkMap{position:static;display:flex;justify-content:center;align-items:center;width:auto;height:auto;box-sizing:border-box;border:1px solid #ffffff24;background:#152c3e;color:white;letter-spacing:0;text-transform:none;cursor:pointer;box-shadow:none;font:650 14px/1.15 system-ui;padding:9px 12px;border-radius:9px;pointer-events:auto;transform:none}
#forkMap button:hover,#forkMap button:focus-visible{border-color:white}
#forkMap .bar{display:flex;align-items:center;justify-content:space-between;gap:7px}
#forkMap .kicker{color:#8fcbda;font:700 11px system-ui;letter-spacing:2px}
#forkMap h2{margin:4px 0;font:700 clamp(27px,4vw,38px)/1 barlow-condensed;text-transform:uppercase;letter-spacing:.02em}
#forkMap p{margin:10px 0;color:#ccdae4;font:13px/1.4 system-ui;text-align:left}
#forkMap .leg{display:grid;grid-template-columns:1fr 15% 1fr;align-items:center;gap:3px;min-height:clamp(42px,7.2vh,60px)}
#forkMap .leg button{height:88%;justify-content:flex-start;text-align:left;background:#081b29;color:#b4c9d5;padding:4px 10px;font-size:clamp(12px,1.6vw,15px)}
#forkMap .leg button[aria-pressed=true]{background:#ff8a211f;border-color:#ff914a;color:#ffc18e}
#forkMap .leg button.side[aria-pressed=true]{background:#29e3cd1f;border-color:#3addca;color:#70ffeb}
#forkMap svg{height:clamp(42px,7.2vh,60px);width:100%;overflow:visible}
#forkMap .leg small{display:block;font:500 clamp(9px,1.15vw,11px) system-ui;opacity:.8;margin-bottom:1px}
#forkMap .ends{display:grid;grid-template-columns:1fr 15% 1fr;text-align:center;align-items:center;font:700 10px system-ui;letter-spacing:1px;color:#aac7d4;padding:6px 0}
#forkMap .ends b{color:#ffad70}#forkMap .ends b:last-child{color:#52ead5}
#forkMap .foot{border-top:1px solid #ffffff24;padding-top:13px;margin-top:6px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
#forkMap #goPlan{background:#ff742b;color:#061725;margin-left:auto;font-weight:800;padding:12px 18px}
#forkMap select{background:#0a1b2a;border:1px solid #557289;border-radius:8px;padding:8px;color:white;font:600 14px system-ui;cursor:pointer}
#openForkMap:not([hidden]){display:flex;position:fixed;right:var(--edge,18px);top:clamp(74px,12vh,110px);z-index:10;color:#8dfaea;background:#071d30ed;font-size:13px}
body.flight #openForkMap:not([hidden]){top:auto;bottom:18%;font-size:11px;padding:7px}
#openForkMap[hidden]{display:none!important}
@media(max-width:520px){#forkMap .leg button{padding:4px 6px}#forkMap .foot button,#forkMap #goPlan{padding:9px 8px;font-size:12px}#forkMap select{width:104px;font-size:12px}#forkMap .kicker{letter-spacing:1px;font-size:10px}#forkMap .ends{letter-spacing:0;font-size:9px}}
</style>
<div class="bar"><div><div class="kicker">PORT MERIDIAN · 11.5 KM</div><h2>Summit to Sea</h2></div><button id="closePlan" aria-label="Close map">✕</button></div>
<p><strong>7 forks · 128 possible routes.</strong> Pick a path in each row. Violet chevrons on the flight map mark boost rings (+750).</p>
<div class="ends"><b>● MAIN</b><span>START</span><b>● TURQUOISE</b></div>
<div id="legs"></div>
<div class="ends"><span>48 rings</span><span>FINISH</span><span>2 runways</span></div>
<div class="foot"><button id="prevPlan" aria-label="Previous route">‹</button><select id="routeNum" aria-label="Route number"></select><button id="nextPlan" aria-label="Next route">›</button><button id="goPlan">Fly route</button></div>`;
const mapEl = (id) => mapBox.querySelector("#" + id);
for (let i = 0; i < 128; i++)
  mapEl("routeNum").add(new Option("Route " + (i + 1) + " / 128", i));
forks.forEach((f, i) => {
  const row = document.createElement("div");
  row.className = "leg";
  row.innerHTML = `<button><span><small>${districts[i]}</small>${pathNames[i]}</span></button>
 <svg viewBox="0 0 80 54" preserveAspectRatio="none" aria-hidden="true"><path d="M40 0 C40 11 7 9 7 27 S40 43 40 54"/><path d="M40 0 C40 11 73 9 73 27 S40 43 40 54"/><circle cx="40" cy="27" r="11" fill="#203d4f"/><text x="40" y="31" text-anchor="middle" fill="white" font-size="12">${i + 1}</text></svg>
 <button class="side"><span><small>${f.tip.split("·")[1].trim()}</small>${detours[i]}</span></button>`;
  row
    .querySelectorAll("button")
    .forEach(
      (b, j) => (b.onclick = () => setPlan((planMask & ~(1 << i)) | (j << i))),
    );
  mapEl("legs").append(row);
});
function setPlan(m) {
  updateMask((m + 128) % 128);
  mapEl("routeNum").value = planMask;
  mapBox.querySelectorAll(".leg").forEach((row, i) => {
    row.querySelectorAll("button").forEach((b, j) => {
      const active = isSide(i) === !!j,
        path = row.querySelectorAll("path")[j];
      b.setAttribute("aria-pressed", active);
      path.setAttribute("fill", "none");
      path.setAttribute(
        "stroke",
        active ? (j ? "#3eebd5" : "#ff914b") : "#3a5667",
      );
      path.setAttribute("stroke-width", active ? 4 : 1.5);
    });
  });
  mapKey.textContent = "Map · " + (planMask + 1) + " / 128";
}
setPlan(initialMask);
mapEl("routeNum").onchange = (e) => setPlan(+e.target.value);
mapEl("prevPlan").onclick = () => setPlan(planMask - 1);
mapEl("nextPlan").onclick = () => setPlan(planMask + 1);
function openPlan() {
  if (region !== 5 || mapBox.open) return;
  if (state === "fly") pause();
  mapEl("goPlan").textContent = state === "paused" ? "Resume" : "Fly route";
  mapBox.showModal();
  mapBox.scrollTop = 0;
}
mapKey.onclick = openPlan;
mapEl("closePlan").onclick = () => mapBox.close();
mapEl("goPlan").onclick = () => {
  mapBox.close();
  launch();
};
mapBox.addEventListener("keydown", (e) => e.stopPropagation());
function mapVisibility() {
  const hide =
    region !== 5 ||
    duo ||
    !["home", "fly"].includes(state) ||
    !$("modal").hidden;
  if (mapKey.hidden !== hide) mapKey.hidden = hide;
}
function planCue(d) {
  const i = forks.findIndex(
    (f) => d >= f.range[0] - 255 && d <= f.rings.at(-1) + 20,
  );
  if (i < 0) return "";
  return (
    (isSide(i) ? "◆ " + detours[i] : "● " + pathNames[i]) +
    " · " +
    (isSide(i)
      ? forks[i].tip.split("·")[1].trim()
      : forks[i].tip.split("·")[0].trim())
  );
}

const requestedCourse = new URLSearchParams(location.search).get("course");
const startCourse = ranges.findIndex(
  (name) => name.toLowerCase().replaceAll(" ", "-") === requestedCourse,
);
change(startCourse < 0 ? 0 : startCourse - region);
choose(0);
mapVisibility();
function home() {
  state = "home";
  match.stop();
  document.body.className = duo ? "duo" : "";
  $("modal").hidden = true;
  reset();
  if (duo) stage();
}
function launch() {
  music.close();
  garage(false);
  showTray(false);
  if (state !== "paused") {
    reset();
    if (!duo) landing.open(terrain.sites);
    if (duo) {
      pilot.visible = false;
      for (const t of trail) t.o.visible = false;
      match.start(mode, region, rules[rule].dataset.rule, secondMode ?? mode);
    }
  }
  startFlight();
}
function startFlight() {
  state = "fly";
  document.body.className = duo ? "flight racing" : "flight";
  $("modal").hidden = true;
  startAudio();
}
$("launch").onclick = launch;
$("back").onclick = home;
function dialog(title, content, btn, cb) {
  showTray(false);
  music.close();
  $("modal").hidden = false;
  $("retire").hidden = !(match.active && state === "paused");
  $("retire").onclick = match.end;
  $("title").textContent = title;
  $("info").innerHTML = content;
  $("resume").textContent = btn;
  $("modal").classList.toggle("results", state === "end");
  $("radioKeys").hidden = state === "home";
  $("resume").onclick = cb;
  $("back").hidden = state === "home";
  $("back").style.display = state === "home" ? "none" : "grid";
  keys = {};
}
function help() {
  if (state === "fly") state = "paused";
  dialog(
    "How to fly",
    "",
    state === "home" ? "Got it" : "Resume flight",
    state === "home" ? home : launch,
  );
  flightGuide(
    $("info"),
    pads[0]?.connected
      ? "Controller"
      : matchMedia("(any-pointer: coarse)").matches
        ? "Touch"
        : "Keyboard",
    terrain.orbital,
  );
  $("info").scrollTop = 0;
  $("modal").querySelector("section").scrollTop = 0;
}
$("guide").onclick = $("help").onclick = help;
function pause() {
  if (state !== "fly") return;
  state = "paused";
  dialog(
    match.active ? "Race paused" : "Paused",
    match.active
      ? '<div><b>Player 1</b><span id="input1"></span></div><div><b>Player 2</b><span id="input2"></span></div><button id="testFromPause">Test controllers</button><p>Press Space, P, Esc or + / − on either controller to resume both pilots.</p>'
      : ranges[region] + " · " + fmt(points) + " points",
    match.active ? "Resume race" : "Resume flight",
    launch,
  );
  if (match.active) $("testFromPause").onclick = testPads;
}
$("pause").onclick = $("racePause").onclick = pause;
function finish(reason) {
  const retry = checkpoint && reason.startsWith("Crashed");
  state = "end";
  if (points > record) {
    record = Math.floor(points);
    $("record").textContent = fmt(record);
    try {
      localStorage.setItem(bestKey, record);
    } catch {}
  }
  dialog(
    reason,
    (reason === "Landing complete"
      ? "<p>Site " + landing.number + " · +500 points</p>"
      : "") +
      "<div>Score <b>" +
      fmt(points) +
      " pts</b></div><div>Airtime <b>" +
      time.toFixed(1) +
      " s</b></div><div>Rings <b>" +
      hits +
      "</b></div><div>Low flight <b>" +
      near.toFixed(1) +
      " s</b></div><div>Best score <b>" +
      fmt(record) +
      "</b></div>",
    retry ? "Retry from " + fmt(-checkpoint.flight.pos.z) + " m" : "Fly again",
    retry ? retryCheckpoint : launch,
  );
}
function toast(s) {
  $("toast").textContent = s;
  msgUntil = time + 1.45;
}
const keyMap = {
  arrowup: "w",
  arrowdown: "s",
  arrowleft: "a",
  arrowright: "d",
};
function tryRoll(i) {
  if (state !== "fly") return false;
  const turn =
    pads[i]?.turn ||
    (i
      ? Number(!!keys.arrowright) - Number(!!keys.arrowleft)
      : Number(!!keys.d) - Number(!!keys.a));
  if (match.active) return match.roll(i, turn);
  return !i && !remaining && !landing.rollTime && soloRoll.trigger(turn, bank);
}
function primaryAction() {
  if (!$("modal").hidden) $("resume").click();
  else if (state === "home") launch();
}
onkeydown = (e) => {
  if ($("padTest").open) return;
  let k = e.key.toLowerCase();
  if (
    e.target.type === "range" &&
    k.startsWith("arrow") &&
    !$("radioBox").hidden
  )
    return;
  if (k === " " && e.target === $("holiday")) return;
  if (k === " " || k.startsWith("arrow")) e.preventDefault();
  if (e.repeat) return;
  if (k === "escape" && !$("radioBox").hidden) {
    music.close();
    return;
  }
  if (state === "fly" && (k === "x" || k === "/"))
    return tryRoll(k === "x" ? 0 : 1);
  if (k === "r") return music.toggle();
  if (k === "t") return music.next();
  if (k === "[" || k === "]") return music.volume(k === "]" ? 5 : -5);
  if (k === " ") return state === "fly" ? pause() : primaryAction();
  if (k === "escape" && !$("garage").hidden) {
    garage(false);
    return;
  }
  if (k === "escape" && !$("tray").hidden) {
    showTray(false);
    $(duo ? "options" : "equipment").focus();
    return;
  }
  if (k === "enter" && e.target.tagName === "BUTTON" && $("modal").hidden)
    return;
  if (k === "escape" || k === "p") {
    if (state === "paused") launch();
    else if (!$("modal").hidden) home();
    else pause();
    return;
  }
  if (!$("modal").hidden) {
    if (k === "enter") primaryAction();
    return;
  }

  if (state === "home" && duo && "789".includes(k)) setSecond("789".indexOf(k));
  if (state === "home" && duo && k === "c") cycleRules();
  if (state === "home" && k === "m") players(!duo);
  if (match.active) {
    if ("123".includes(k)) match.gear(0, "123".indexOf(k));
    if ("789".includes(k)) match.gear(1, "789".indexOf(k));
    keys[k] = true;
    return;
  }
  if (+k >= 1 && +k <= 3) choose(+k - 1);
  keys[keyMap[k] || k] = true;
};
onkeyup = (e) => {
  let k = e.key.toLowerCase();
  keys[match.active ? k : keyMap[k] || k] = false;
};
onblur = pause;
for (const event of ["selectstart", "contextmenu"]) {
  $("touch").addEventListener(event, (e) => e.preventDefault());
}
for (let b of $("touch").children) {
  b.onpointerdown = (e) => {
    e.preventDefault();
    if (b.dataset.key === "roll") return tryRoll(0);
    b.setPointerCapture(e.pointerId);
    keys[b.dataset.key] = true;
  };
  b.onlostpointercapture = () => (keys[b.dataset.key] = false);
}
function testPads() {
  pause();
  keys = {};
  $("padTest").showModal();
  diagnostics.reset();
}
const diagnostics = inputTest($("padTest"));
const indicators = [signal(0, testPads), signal(1, testPads)];
const readPad = controller(),
  readSecond = controller(1);
let slots = [null, null],
  pads = [];
function devices() {
  const { devices, error } = scanControllers();
  const found = devices.filter((p) => p?.connected).map((p) => p.index);
  if ($("padTest").open) diagnostics.update(found.length, error);
  if (!duo || slots.every((id) => !found.includes(id)))
    slots = [found[0] ?? null, found[1] ?? null];
  else {
    slots = slots.map((id) => (found.includes(id) ? id : null));
    for (const id of found)
      if (!slots.includes(id) && slots.includes(null))
        slots[slots.indexOf(null)] = id;
  }
  const inputs = [readPad(slots[0], devices), readSecond(slots[1], devices)];
  if (error) for (const input of inputs) input.unavailable = true;
  return inputs;
}
let pad = { turn: 0, pull: 0 };
function pollPad() {
  if (mapBox.open) return;
  pads = devices();
  pad = pads[0];
  const testing = $("padTest").open;
  pads.forEach((device, i) => {
    const value = indicators[i](
      device,
      match.active ? names[match.players[i].mode] : "",
      testing,
    );
    if (match.active && state === "paused") {
      const field = $("input" + (i + 1));
      if (field && field.textContent !== value) field.textContent = value;
    }
  });
  if (testing) return;
  if (duo && state === "home" && document.hasFocus() && $("modal").hidden) {
    const pressed = pads[1].pressed;
    if (pads[1].face("X")) setFinish(1, 1);
    if (pressed(4) || pressed(5))
      setSecond(((secondMode ?? mode) + (pressed(5) ? 1 : 2)) % 3);
  }
  const hint = $("launch").querySelector("kbd");
  const label = pad.connected ? "A / B" : "Space";
  if (hint.textContent !== label) hint.textContent = label;
  if (pad.lost || (duo && pads[1].lost)) {
    pause();
    return;
  }
  if (!document.hasFocus()) {
    pad.turn = pad.pull = 0;
    return;
  }
  const inFlight = state !== "home";
  if (pad.pressed(10) || (inFlight && pad.face("Y"))) music.toggle();
  if (pad.pressed(11)) music.next();
  if (state === "fly") {
    if (pad.face("X")) tryRoll(0);
    if (duo && pads[1].face("X")) tryRoll(1);
  }
  if (!$("modal").hidden && state === "end") {
    for (const p of duo ? pads : [pad]) {
      if (p.face("B") || p.pressed(8)) return home();
      if (p.face("A") || p.pressed(9)) return primaryAction();
    }
    return;
  }
  if (state === "fly") {
    if (pad.pressed(12)) music.volume(5);
    if (pad.pressed(13)) music.volume(-5);
  }
  if (duo && match.active) {
    for (const [i, p] of pads.entries()) {
      const hit = p.pressed;
      if (!$("modal").hidden) {
        if (hit(8) && state !== "paused") {
          home();
          return;
        }
        if (p.face("A") || p.face("B") || hit(9) || hit(8)) {
          primaryAction();
          return;
        }
      } else {
        if (hit(9) || hit(8)) {
          pause();
          return;
        }
        if (hit(4) || hit(5))
          match.gear(i, match.players[i].mode + (hit(5) ? 1 : -1));
      }
    }
    return;
  }
  const hit = pad.pressed;
  if (state === "home" && duo && $("modal").hidden && hit(6)) cycleRules();
  if (state === "home" && $("modal").hidden && pad.face("Y")) {
    players(!duo);
    return;
  }
  if (
    pad.face("A") ||
    pad.face("B") ||
    (pad.initialConfirm && !duo && state === "home" && $("modal").hidden)
  )
    return primaryAction();
  const confirm = hit(9);
  if (!$("modal").hidden) {
    if (hit(8)) home();
    else if (confirm) $("resume").click();
    return;
  }
  if (state === "fly" && hit(9)) {
    pause();
    return;
  }
  if (hit(8)) {
    help();
    return;
  }
  if (hit(4) || hit(5)) choose((mode + (hit(5) ? 1 : 2)) % 3);
  if (state === "home") {
    if (pad.face("X") && duo) setFinish(0, 1);
    else if (pad.face("X")) {
      const style = shop.settings[editing][previewMode()].style;
      $("patterns").children[(style + 1) % designs.length].click();
    }
    if (hit(14) || hit(15)) change(hit(15) ? 1 : -1);
    if (hit(12) || hit(13)) choose((mode + (hit(13) ? 1 : 2)) % 3);
    if (confirm) launch();
  }
}
function step(dt) {
  if (landing.rolling) {
    const flight = { pos, mode };
    const stopped = landing.brake(flight, dt);
    ({ bank, pitch, heading, speed, vy } = flight);
    if (stopped) finish("Landing complete");
    return;
  }
  const turn = (keys.d ? 1 : 0) - (keys.a ? 1 : 0) || pad.turn,
    pull = (keys.s ? 1 : 0) - (keys.w ? 1 : 0) || pad.pull;
  const flight = { pos, bank, pitch, heading, speed, vy, mode };
  scrape.begin(pos, dt);
  const { agl, lift } = advance(
    flight,
    dt,
    turn,
    pull,
    terrain.height,
    thrust(time - firedAt),
  );
  ({ bank, pitch, heading, speed, vy } = flight);
  time += dt;
  soloRoll.step(pos, heading, dt);
  if (!terrain.orbital) geese.step(dt, time, pos, heading, speed, vy);
  else {
    const hit = !course.at(-1).userData.hit && terrain.strike(pos, time);
    if (hit && time > pulseUntil) {
      pulseUntil = time + 1;
      speed *= 0.84;
      bank += hit * 0.62;
      heading += hit * 0.065;
      toast("Pulse hit · Countersteer");
    }
  }
  points += dt * 10;
  if (agl < 100) {
    near += dt;
    points += 40 * dt * (1 - agl / 100);
  }
  const remaining =
    (region === 5 ? 11980 : 10400) - Math.max(Math.abs(pos.x), Math.abs(pos.z));
  if (time > msgUntil)
    $("toast").textContent =
      remaining < (region === 5 ? 150 : 950)
        ? "Range edge in " + Math.ceil(remaining) + " m • Turn back"
        : agl < 100
          ? "Low flight  +" + Math.round(40 * (1 - agl / 100)) + " pts/s"
          : lift > 2
            ? "Rising air"
            : "";
  for (let g of course)
    if (
      !g.userData.hit &&
      Math.abs(pos.z - g.position.z) <
        (region === 0 ? Math.max(3, speed * dt * 0.55) : 3) &&
      pos.distanceTo(g.position) < g.scale.x
    ) {
      g.visible = false;
      g.userData.hit = true;
      g.userData.hitTime = time;
      hits++;
      points += g.userData.bonus ? 500 : 250;
      toast(
        terrain.orbital && g === course.at(-1)
          ? "+500  •  Core disabled"
          : g.userData.bonus
            ? "+500  •  Gold ring"
            : "+250  •  Ring",
      );
      ding();
    }
  function impact(solid, kind) {
    Object.assign(flight, { heading, speed, vy });
    const crash = scrape.obstacle(flight, solid, kind);
    ({ heading, speed, vy } = flight);
    return crash;
  }
  if (region === 5) {
    tailwind(dt);
    flyChallenges();
    if (impact(portHit) || impact(trafficHit, "traffic"))
      return finish("Crashed");
  }
  if (
    region === 0 &&
    Math.abs(pos.z + 439) < 3 &&
    Math.hypot(pos.x + 42, pos.y - glide(439)) < 6.5
  ) {
    const gate = terrain.passes.find((p) => p.gate?.d === 439);
    if (!gate.done) {
      gate.done = true;
      scheduleCheckpoint(465);
      points += 1800;
      ding();
      toast("+1,800 · Expert arch");
    }
  }
  for (const pass of terrain.passes) {
    const dz = pos.z - pass.z;
    if (Math.abs(dz) > pass.depth * 1.7) {
      pass.entered = 0;
      continue;
    }
    if (
      region !== 5 &&
      impact(
        pass.solid,
        terrain.orbital || pass.gate || pass.kind === "rail"
          ? "metal"
          : "stone",
      )
    ) {
      finish("Crashed");
      return;
    }
    if (pass.done) continue;
    const inside =
      Math.abs(pos.x - pass.x - pass.shear * dz) < pass.width * 1.13 &&
      Math.abs(pos.y - pass.y - dz * 0.22) < pass.width * 1.28;
    if (!inside) {
      pass.entered = 0;
      continue;
    }
    if (!pass.entered && Math.abs(dz) > pass.depth * 0.86)
      pass.entered = Math.sign(dz);
    if (pass.entered * dz < -pass.depth * 1.13) {
      pass.done = true;
      if (pass.entered > 0) scheduleCheckpoint(-pass.z + pass.depth * 1.7 + 8);
      points += pass.gate?.points || 500;
      ding();
      toast(
        pass.gate
          ? "+" + pass.gate.points + " · " + pass.gate.name
          : pass.kind === "rail"
            ? "+500 · Railway flyunder"
            : terrain.orbital
              ? "+500  •  Conduit"
              : "+500  •  Rock passage",
      );
    }
  }
  const outcome = landing.step(pos, vy, heading);
  if (outcome === "late") return finish("Crashed · Late touchdown");
  if (outcome === "land") {
    points += 500;
    ding();
    soloRoll.reset();
    scrape.reset();
    landing.beginRoll({ pos, mode, heading, speed, bank, pitch });
    toast("Touchdown · Braking");
    return;
  }
  if (remaining < 0) {
    finish("Range complete");
    return;
  }
  if (
    pos.y - terrain.height(pos.x, pos.z) < 1.1 &&
    mode === 1 &&
    vy > -8 &&
    speed < 22 &&
    !(region === canyonId && pos.y < 622)
  ) {
    points += 500;
    return finish("Safe landing");
  }
  Object.assign(flight, { heading, speed, vy });
  if (scrape.ground(flight, dt)) return finish("Crashed");
  ({ heading, speed, vy } = flight);
  if (boosts.fire(pos, heading)) {
    firedAt = boostStart(time, firedAt);
    points += 750;
    toast("+750 · Boost ring");
    ding();
  }
  checkProgress();
}
let last = performance.now();
function frame(now) {
  if (festive) holiday.update(now);
  boosts.draw(pos, !duo);
  windLens();
  sectionHUD();
  mapVisibility();
  if (region === 5) {
    weather(
      pos,
      match.active ? match.players[0].time : time,
      match.active ? match.players.map((p) => p.pos) : undefined,
    );
    if (!match.active) showChoices(pos, course);
  }
  if (region === 0) alpineTick(match.active ? match.players[0].time : time);
  let dt = Math.min(0.12, (now - last) / 1000);
  last = now;
  pollPad();
  if (duo && state === "home") {
    match.frame(0, keys, pads);
    requestAnimationFrame(frame);
    return;
  }
  if (match.active) {
    if (audio)
      filter.frequency.value =
        380 + Math.max(...match.players.map((p) => p.speed)) * 7;
    if (audio)
      gain.gain.setTargetAtTime(
        state === "fly" && !muted
          ? 0.1 + Math.max(...match.players.map((p) => p.speed)) * 0.0008
          : 0,
        audio.currentTime,
        0.08,
      );
    match.frame(state === "fly" ? dt : 0, keys, pads);
    requestAnimationFrame(frame);
    return;
  }
  if (state === "fly") {
    if (remaining > 0) {
      const used = Math.min(dt, remaining);
      remaining -= used;
      dt -= used;
      railSpeed = onRail(pos, railMode, remaining, terrain.launchY);
    }
    let count = Math.ceil(dt * 100);
    for (let i = 0; i < count && state === "fly"; i++) step(dt / count);
    panel.update(
      time + landing.rollTime,
      pos,
      remaining > 0 ? railSpeed : speed * (1 + thrust(time - firedAt)),
      remaining > 0 ? 0 : vy * (1 + thrust(time - firedAt)),
      heading,
      bank * 0.85,
      course,
      mode,
      terrain.passes,
      landing.remaining,
      null,
      boosts.gates,
    );
    $("score").innerHTML =
      "<div>" +
      fmt(points) +
      "<span>Points</span></div><div>" +
      time.toFixed(1) +
      "<span>Air • sec</span></div><div>" +
      hits +
      "/" +
      course.length +
      "<span>Rings</span></div>";
  }
  if (audio) {
    gain.gain.setTargetAtTime(
      state === "fly" && !muted ? 0.12 + speed * 0.001 : 0,
      audio.currentTime,
      0.08,
    );
    filter.frequency.value = 380 + speed * 7;
  }
  if (state === "home") onRail(pos, mode, remaining, terrain.launchY);
  deck([pos]);
  const viewed = previewMode();
  let canopy = viewed === 1;
  let angle =
    (canopy ? 0.436 : 0.284) +
    (landing.rollTime ? 0 : Math.atan2(-vy, speed)) * 0.93;
  const nudge = geese.animate(time);
  pilot.rotation.set(
    (viewed === 0 ? 0.14 : 0) + pitch * 0.26,
    -heading,
    -nudge * 0.11 -
      bank * 0.85 -
      soloRoll.angle +
      (landing.rollTime ? 0 : Math.sin(now * 0.0016) * 0.027),
    "YXZ",
  );
  const radius = cam.aspect < 1 ? 5.55 : canopy ? 5.45 : 5.03;
  cam.rotation.set(
    -angle + (canopy ? 0.227 : 0.193),
    -heading,
    -nudge * 0.035 - bank * 0.16,
    "YXZ",
  );
  cam.position
    .set(
      -Math.sin(heading) * Math.cos(angle),
      Math.sin(angle),
      Math.cos(heading) * Math.cos(angle),
    )
    .multiplyScalar(radius)
    .add(pos);
  cam.position.y = Math.max(
    cam.position.y,
    terrain.height(cam.position.x, cam.position.z) + 0.6,
  );
  if (remaining > 0) {
    const mix = T.MathUtils.smoothstep(remaining, 0, runUp);
    cam.position.lerp(new V(0, pos.y + 1.65, pos.z + (canopy ? 5 : 4.4)), mix);
    cam.rotation.x = T.MathUtils.lerp(cam.rotation.x, -0.32, mix);
  }
  if (state === "fly") landing.draw(pos, cam, heading);
  terrain.skybox.position.copy(cam.position);
  let deg = (heading * 180) / Math.PI;
  $("strip").style.transform =
    "translateX(" + -(((deg + 5400 + 180) % 360) - 180) * 3.4 + "px)";
  for (let t of trail) {
    t.o.visible =
      !landing.rollTime && !remaining && (viewed === 0 || viewed === 2);
    let p = new V(
      t.side * (viewed === 0 ? 1 : 1.635),
      viewed === 0 ? 0.02 : 0.13,
      viewed === 0 ? -0.31 : 0.685,
    )
      .applyQuaternion(pilot.quaternion)
      .add(pos);
    for (let i = 0; i < 42; i++) {
      let d = i * 0.21;
      t.arr[3 * i] = p.x - Math.sin(heading) * d + t.side * d * 0.08;
      t.arr[3 * i + 1] =
        p.y -
        (vy / Math.max(speed, 1)) * d +
        Math.sin(i * 0.23 + now * 0.003) * 0.012;
      t.arr[3 * i + 2] = p.z + Math.cos(heading) * d;
    }
    t.o.geometry.attributes.position.needsUpdate = true;
  }
  for (let g of course) {
    let dist = g.position.distanceTo(pos);
    g.visible = !g.userData.hit && dist < 1200;
    if (!g.visible) continue;
    const edge = Math.hypot(
      Math.hypot(cam.position.x - g.position.x, cam.position.y - g.position.y) -
        g.scale.x,
      cam.position.z - g.position.z,
    );
    g.children.forEach((c) => {
      c.material.transparent = true;
      c.material.opacity =
        ringOpacity *
        clamp((1200 - dist) / 580, 0, 1) *
        T.MathUtils.smoothstep(edge, 4, 14);
    });
  }
  terrain.draw(time, course.at(-1).userData, pos);
  if (region !== 5 && !terrain.orbital) fauna.update(pos, time);
  renderer.render(scene, cam);
  if (state === "fly") blurEdges.draw(thrust(time - firedAt));
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
