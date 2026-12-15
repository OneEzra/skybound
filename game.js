import { canyonId, canyonGate, gateHeight } from "./canyon.js";
import { trenchX } from "./trench.js";
import { signal } from "./signal.js";
import { launchDeck, onRail, runUp } from "./launch.js";
import { radio } from "./radio.js";
import { designs, paintShop } from "./paint.js";
import { advance, cruise, sink, barrelRoll } from "./physics.js";
import { race } from "./race.js";
import { landingRun } from "./landing.js";
import { wildlife } from "./wildlife.js";
import { instruments } from "./instruments.js";
import { migration } from "./geese.js";
import { controller } from "./controller.js";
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
scene.add(light, new T.HemisphereLight(0xfffaff, 0xadc6e3, 1.68));
let terrain = world(scene),
  pilot = new T.Group(),
  models = [0, 1, 2].map(gear);
pilot.add(...models);
scene.add(pilot);
const soloRoll = barrelRoll();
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
  ];
let mode = 0,
  region = canyonId,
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
for (let i = 0; i < 22; i++) {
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
function setCourse() {
  let ratio = sink[mode] / cruise[mode];
  course.forEach((g, i) => {
    let d = 204 + 235 * i,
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
    if (pass && pass.solid(g.position)) g.position.set(pass.x, pass.y, -d);
    if (pass && Math.abs(pass.y - g.position.y) < pass.width)
      g.position.x = pass.x;
    g.scale.setScalar(r);
    g.visible = true;
    g.userData.hit = false;
  });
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
function reset() {
  for (const pass of terrain.passes) {
    pass.entered = 0;
    pass.done = false;
  }
  landing.reset();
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
  $("location").textContent =
    region === canyonId
      ? "Arizona · USA"
      : region === 4
        ? "Orbital trench"
        : "Mountain range";
  $("name").textContent = ranges[region];
  terrain.generate(region);
  light.color.set(
    terrain.orbital ? 0xc6e7ff : region === canyonId ? 0xffdbac : 0xffecd9,
  );
  fauna.clear(region);
  reset();
  if (duo) stage();
}
$("prev").onclick = () => change(-1);
$("next").onclick = () => change(1);
change(0);
choose(0);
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
    if (duo) {
      pilot.visible = false;
      for (const t of trail) t.o.visible = false;
      match.start(mode, region, rules[rule].dataset.rule, secondMode ?? mode);
    }
  }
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
    (duo
      ? "<p>Race side by side. P1 uses controller 1 or WASD and 1–3. P2 uses controller 2 or arrows and 7–9. L/R change gear. Hit terrain and you rejoin a little farther back after 3 seconds. Land for 1,000, finish first for 1,500 more and earn a bonus for faster times. Highest score wins. Airtime and low flight bonuses apply only in solo.</p>"
      : "") +
      "<div><b>Radio</b>R on/off · T station · [ ] volume</div><p>On launch, X cycles finishes and P1 uses Y to change player count. Bank hard left or right and tap X for a barrel roll. With the stick centered P1 uses X for next station, Y for radio power and D-pad up/down for volume. On results press A for another flight or B to return to launch.</p><div><b>Controller</b>A / B to launch</div><div><b>Steer</b>Left stick • down to pull up</div><div><b>Gear / range</b>L / R • D-pad ← →</div><div><b>Pause / menu</b>+ / −</div><div><b>Turn</b>A / D or ← / →</div><div><b>Dive / pull up</b>W / S or ↑ / ↓</div><div><b>Switch gear</b>1 – 3 or tap a mode</div><div><b>Pause / resume</b>Esc or P</div><p>Read airspeed, attitude and altitude from left to right. The map points north. Circles show rings and the blue trail shows where you flew. Cyan arches mark rock passages worth 500 points each.</p><p>Earn <b>10 points a second</b> in the air, <b>250 per ring</b> and up to <b>40 extra per second</b> below 100 m of clearance.</p><p>Dive to gain speed. Pull up to slow down. Hang gliders catch rising air near ridges. Use the jet to climb.</p><p>Rings are optional. Gold rings are worth 500. Two sites appear as you reach the end of the course. Follow either green marker and descend within 8 m over the runway before the amber line for <b>500 points</b>, or keep flying.</p>Land elsewhere with a hang glider below 8 m/s descent and 22 m/s forward for <b>500 points</b>.",
    state === "home" ? "Got it" : "Resume flight",
    state === "home" ? home : launch,
  );
}
$("help").onclick = help;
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
    "Fly again",
    launch,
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
  if (k === " ")
    return match.active && state === "fly" ? pause() : primaryAction();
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
for (let b of $("touch").children) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    keys[b.dataset.key] = true;
  };
  b.onlostpointercapture = () => (keys[b.dataset.key] = false);
}
function testPads() {
  pause();
  keys = {};
  $("padTest").showModal();
}
const indicators = [signal(0, testPads), signal(1, testPads)];
const readPad = controller(),
  readSecond = controller(1);
let slots = [null, null],
  pads = [];
function devices() {
  let devices;
  try {
    devices = Array.from(navigator.getGamepads?.() || []);
  } catch {}
  const found = (devices ?? []).filter((p) => p?.connected).map((p) => p.index);
  if (!duo || slots.every((id) => !found.includes(id)))
    slots = [found[0] ?? null, found[1] ?? null];
  else {
    slots = slots.map((id) => (found.includes(id) ? id : null));
    for (const id of found)
      if (!slots.includes(id) && slots.includes(null))
        slots[slots.indexOf(null)] = id;
  }
  return [readPad(slots[0], devices), readSecond(slots[1], devices)];
}
let pad = { turn: 0, pull: 0 };
function pollPad() {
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
  if (duo && pads[1].face("X")) tryRoll(1);
  if (pad.pressed(11) || (inFlight && pad.face("X") && !tryRoll(0)))
    music.next();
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
  const { agl, lift } = advance(flight, dt, turn, pull, terrain.height);
  ({ bank, pitch, heading, speed, vy } = flight);
  time += dt;
  soloRoll.step(pos, heading, dt);
  if (!terrain.orbital) geese.step(dt, time, pos, heading, speed, vy);
  else {
    const hit = !course.at(-1).userData.hit && terrain.strike(pos, time);
    if (hit && time > pulseUntil) {
      pulseUntil = time + 1;
      speed *= 0.84;
      bank += hit * 0.35;
      toast("Pulse hit · Slowing");
    }
  }
  points += dt * 10;
  if (agl < 100) {
    near += dt;
    points += 40 * dt * (1 - agl / 100);
  }
  const remaining = 10400 - Math.max(Math.abs(pos.x), Math.abs(pos.z));
  if (time > msgUntil)
    $("toast").textContent =
      remaining < 950
        ? "Range edge in " + Math.ceil(remaining) + " m • Turn back"
        : agl < 100
          ? "Low flight  +" + Math.round(40 * (1 - agl / 100)) + " pts/s"
          : lift > 2
            ? "Rising air"
            : "";
  for (let g of course)
    if (
      !g.userData.hit &&
      Math.abs(pos.z - g.position.z) < 3 &&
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
  for (const pass of terrain.passes) {
    const dz = pos.z - pass.z;
    if (Math.abs(dz) > pass.depth * 1.7) {
      pass.entered = 0;
      continue;
    }
    if (pass.solid(pos)) {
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
      points += 500;
      ding();
      toast(terrain.orbital ? "+500  •  Conduit" : "+500  •  Rock passage");
    }
  }
  if (!landing.remaining.length && pos.z <= -4450) {
    landing.unlock(terrain.sites);
    toast("Touch down before the amber line");
  }
  const outcome = landing.step(pos, vy, heading);
  if (outcome === "late") return finish("Crashed · Late touchdown");
  if (outcome === "land") {
    points += 500;
    ding();
    soloRoll.reset();
    landing.beginRoll({ pos, mode, heading, speed, bank, pitch });
    toast("Touchdown · Braking");
    return;
  }
  if (remaining < 0) {
    finish("Range complete");
    return;
  }
  if (pos.y - terrain.height(pos.x, pos.z) < 1.1) {
    if (
      mode === 1 &&
      vy > -8 &&
      speed < 22 &&
      !(region === canyonId && pos.y < 622)
    ) {
      points += 500;
      finish("Safe landing");
    } else finish("Crashed");
  }
}
let last = performance.now();
function frame(now) {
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
      remaining > 0 ? railSpeed : speed,
      remaining > 0 ? 0 : vy,
      heading,
      bank * 0.85,
      course,
      mode,
      terrain.passes,
      landing.remaining,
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
        clamp((1200 - dist) / 580, 0, 1) * T.MathUtils.smoothstep(edge, 4, 14);
    });
  }
  terrain.draw(time, course.at(-1).userData);
  if (!terrain.orbital) fauna.update(pos, time);
  renderer.render(scene, cam);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
