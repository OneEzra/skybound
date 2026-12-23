import { ringOpacity } from "./route.js";
import { grazing } from "./graze.js";
import { showChoices, collectChoice, portHit, trafficHit } from "./port.js";
import { recoveryPath, recoverySeconds } from "./recovery.js";
import { onRail, runUp } from "./launch.js";
import { migration } from "./geese.js";
import { contacts } from "./contact.js";
import * as T from "three";
import { instruments } from "./instruments.js";
import { landingRun } from "./landing.js";
import { wildlife } from "./wildlife.js";
import { advance, cruise, sink, barrelRoll } from "./physics.js";

const names = ["Wingsuit", "Hang glider", "Jet"];
const $ = (id) => document.getElementById(id);
const number = (n) => Math.floor(n).toLocaleString("en-US");
export function raceScore(p, first) {
  const landed = p.result === "Landed";
  const placement = landed && p.time === first ? 1500 : 0;
  const clock = landed ? Math.round((1800 * 90) / (90 + p.time)) : 0;
  const total = p.points + placement + clock + (landed ? 1000 : 0);
  return { total, placement, clock };
}
export function race({
  deck,
  shop,
  scene,
  renderer,
  terrain,
  pilot,
  course,
  ding,
  results,
}) {
  const layer = $("race");
  const contact = contacts();
  let rule,
    staging = false;
  let elapsed,
    first,
    active = false;
  const players = [0, 1].map((i) => {
    const prefix = "p" + (i + 1);
    const box = document.createElement("div");
    box.className = "lane";
    box.innerHTML = `<div class="raceStats"><strong>P${i + 1}</strong><b></b><span></span></div>
   <div class="pilotPanel"><canvas id="${prefix}gauges"></canvas><div><span id="${prefix}clearance"></span> AGL　<span id="${prefix}vertical"></span></div></div>
   <canvas class="radar" id="${prefix}chart"></canvas><div class="raceMsg"></div>
   <div class="rival" hidden><b></b></div><div class="raceGear"></div><div class="raceResult" hidden></div><div class="raceApproach" id="${prefix}approach" hidden></div>`;
    layer.append(box);
    const model = pilot.clone();
    model.visible = false;
    scene.add(model);
    const birds = new T.Group();
    scene.add(birds);
    const nearby = wildlife(birds, terrain.height);
    const landingLayer = new T.Group();
    scene.add(landingLayer);
    return {
      i,
      model,
      scrape: grazing(scene, terrain),
      paint: shop.bind(model),
      box,
      nearby,
      flock: migration(birds, terrain.height),
      birds,
      landingLayer,
      cam: new T.PerspectiveCamera(78, 1, 0.6, 40000),
      panel: instruments(terrain.height, prefix),
      landing: landingRun(landingLayer, prefix, box),
      pos: model.position,
      course: course.map((g) => ({
        position: g.position,
        scale: g.scale,
        userData: {},
      })),
      barrel: barrelRoll(),
      rival: box.querySelector(".rival"),
      projected: new T.Vector3(),
      msg: box.querySelector(".raceMsg"),
      stats: box.querySelector(".raceStats"),
      gear: box.querySelector(".raceGear"),
      resultBox: box.querySelector(".raceResult"),
    };
  });
  function gear(i, mode) {
    const p = players[i];
    if ((!active && !staging) || p.result || p.recoverUntil) return;
    p.mode = (mode + 3) % 3;
    p.paint(i, p.mode);
    p.model.children.forEach((m, j) => (m.visible = j === p.mode));
    p.gear.textContent = names[p.mode];
    if (elapsed < 0) {
      if (elapsed <= -runUp) p.railMode = p.mode;
      p.speed = cruise[p.mode];
      p.vy = -sink[p.mode];
    }
  }
  function start(mode, region, choice = "bump", mode2 = mode, preview = false) {
    rule = choice;
    contact.reset(players);
    staging = preview;
    active = !preview;
    first = Infinity;
    elapsed = -3 - runUp;
    for (const p of players) {
      Object.assign(p, {
        time: 0,
        hits: 0,
        gold: 0,
        bank: 0,
        heading: 0,
        pitch: 0,
        result: "",
        recoverUntil: 0,
        protectedUntil: 0,
        points: 0,
        pulseUntil: 0,
        until: 0,
      });
      p.barrel.reset();
      p.pos.set(p.i ? 5 : -5, terrain.launchY, 0);
      p.model.visible = true;
      p.passes = terrain.passes.map((t) => ({ ...t, done: false, entered: 0 }));
      p.course = course.map((g) => ({
        position: g.position,
        scale: g.scale,
        userData: {},
      }));
      p.course.forEach((g, k) => {
        g.userData = { hit: false, bonus: course[k].userData.bonus };
      });
      p.resultBox.hidden = true;
      p.msg.textContent = "";
      p.panel.reset();
      p.scrape.reset();
      p.landing.reset();
      if (!preview) p.landing.open(terrain.sites);
      p.nearby.clear(region);
      p.flock.reset();
      gear(p.i, p.i ? mode2 : mode);
    }
  }
  function stop() {
    staging = false;
    active = false;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, innerWidth, innerHeight);
    for (const p of players) {
      p.model.visible = false;
      p.birds.visible = false;
      p.landingLayer.visible = false;
      p.scrape.reset();
      p.landing.reset();
    }
    pilot.visible = true;
  }
  function finish(p, why) {
    p.scrape.reset();
    p.result = why;
    p.recoverUntil = 0;
    if (why === "Landed") {
      first = Math.min(first, p.time);
      ding();
    }
    p.resultBox.hidden = false;
    p.resultBox.textContent =
      why + " · " + number(raceScore(p, first).total) + " pts";
  }
  function toast(p, msg) {
    p.msg.textContent = msg;
    p.until = elapsed + 1.3;
  }
  function recover(p, reason = "Crash") {
    p.barrel.reset();
    p.scrape.reset();
    p.reason = reason;
    const { start, heading } = recoveryPath(p, terrain);
    p.pos.copy(start);
    p.heading = heading;
    p.pitch = p.bank = p.spin = p.roll = 0;
    p.shove.set(0, 0, 0);
    p.speed = cruise[p.mode];
    p.vy = -sink[p.mode];
    p.recoverUntil = elapsed + recoverySeconds;
    p.protectedUntil = p.recoverUntil + 1.5;
    for (const pass of p.passes) pass.entered = 0;
    p.msg.textContent = "";
    p.resultBox.hidden = false;
    p.panel.reset();
    p.flock.reset();
  }
  function step(p, dt, keys, pad) {
    if (p.landing.rolling) {
      if (p.landing.brake(p, dt)) {
        p.msg.textContent = "";
        p.resultBox.hidden = false;
      }
      return;
    }
    if (p.result) return;
    p.time = elapsed;
    if (p.recoverUntil) {
      if (elapsed < p.recoverUntil) return;
      p.recoverUntil = 0;
      p.resultBox.hidden = true;
      toast(p, "Back in flight");
    }
    const letters = p.i
      ? ["arrowleft", "arrowright", "arrowup", "arrowdown"]
      : ["a", "d", "w", "s"];
    const [a, d, w, s] = letters.map((k) => Number(!!keys[k]));
    p.scrape.begin(p.pos, dt);
    advance(p, dt, d - a || pad.turn, s - w || pad.pull, terrain.height);
    contact.drift(p, dt);
    p.barrel.step(p.pos, p.heading, dt);
    const pos = p.pos;
    if (!terrain.orbital)
      p.flock.step(dt, p.time, pos, p.heading, p.speed, p.vy);
    else {
      const hit = !p.course.at(-1).userData.hit && terrain.strike(pos, elapsed);
      if (hit && elapsed > p.pulseUntil) {
        p.pulseUntil = elapsed + 1;
        p.speed *= 0.84;
        p.bank += hit * 0.62;
        p.heading += hit * 0.065;
        toast(p, "Pulse hit · Countersteer");
      }
    }
    if (terrain.height.region === 5) {
      collectChoice(pos, p.course, (b, gate) => {
        gate.userData.hitTime = elapsed;
        p.hits++;
        if (gate.userData.bonus) p.gold++;
        p.points += 1200;
        toast(p, "+1,200 · " + b.name);
        ding();
      });
      if (
        p.scrape.obstacle(p, portHit) ||
        p.scrape.obstacle(p, trafficHit, "traffic")
      )
        return recover(p);
    }
    for (const g of p.course) {
      if (
        !g.userData.hit &&
        Math.abs(pos.z - g.position.z) < 3 &&
        pos.distanceTo(g.position) < g.scale.x
      ) {
        g.userData.hit = true;
        g.userData.hitTime = elapsed;
        p.hits++;
        if (g.userData.bonus) p.gold++;
        p.points += g.userData.bonus ? 500 : 250;
        toast(
          p,
          terrain.orbital && g === p.course.at(-1)
            ? "+500  Core disabled"
            : g.userData.bonus
              ? "+500  Gold ring"
              : "+250  Ring",
        );
        ding();
      }
    }
    for (const pass of p.passes) {
      const dz = pos.z - pass.z;
      if (Math.abs(dz) > pass.depth * 1.7) {
        pass.entered = 0;
        continue;
      }
      if (
        terrain.height.region !== 5 &&
        p.scrape.obstacle(
          p,
          pass.solid,
          terrain.orbital || pass.gate || pass.kind === "rail"
            ? "metal"
            : "stone",
        )
      )
        return recover(p);
      if (pass.done) continue;
      if (
        Math.abs(pos.x - pass.x - pass.shear * dz) >= pass.width * 1.13 ||
        Math.abs(pos.y - pass.y - dz * 0.22) >= pass.width * 1.28
      ) {
        pass.entered = 0;
        continue;
      }
      if (!pass.entered && Math.abs(dz) > pass.depth * 0.86)
        pass.entered = Math.sign(dz);
      if (pass.entered * dz < -pass.depth * 1.13) {
        pass.done = true;
        p.points += pass.gate?.points || 500;
        toast(
          p,
          pass.gate
            ? "+" + pass.gate.points + " · " + pass.gate.name
            : "+500  Passage",
        );
        ding();
      }
    }
    const outcome = p.landing.step(pos, p.vy, p.heading);
    if (outcome === "late") return recover(p, "Late landing");
    if (outcome === "land") {
      p.barrel.reset();
      p.spin = p.roll = 0;
      p.landing.beginRoll(p);
      finish(p, "Landed");
      p.resultBox.hidden = true;
      p.msg.textContent = "Touchdown · Braking";
      p.until = Infinity;
      return;
    }
    if (
      Math.max(Math.abs(pos.x), Math.abs(pos.z)) >
      (terrain.height.region === 5 ? 11980 : 10400)
    )
      return finish(p, "Out of bounds");
    if (p.scrape.ground(p, dt)) return recover(p);
  }
  function render(p) {
    const other = players[1 - p.i];
    const w = innerWidth / 2,
      h = innerHeight;
    const { cam, pos, bank, pitch, heading, mode, vy, speed } = p;
    p.model.visible = true;
    other.model.visible =
      (!other.result || other.landing.rolling) && !other.recoverUntil;
    p.birds.visible = true;
    other.birds.visible = false;
    p.landingLayer.visible = true;
    other.landingLayer.visible = false;
    terrain.draw(Math.max(0, elapsed), p.course.at(-1).userData, pos);
    if (!staging && !terrain.orbital) p.nearby.update(pos, p.time);
    p.flock.animate(p.time);
    cam.aspect = w / h;
    cam.fov = cam.aspect < 0.7 ? 86 : 77;
    cam.updateProjectionMatrix();
    const canopy = mode === 1;
    const angle =
      (canopy ? 0.436 : 0.284) +
      (p.landing.rollTime ? 0 : Math.atan2(-vy, speed)) * 0.93;
    cam.rotation.set(
      -angle + (canopy ? 0.227 : 0.193),
      -heading,
      -bank * 0.16,
      "YXZ",
    );
    cam.position
      .set(
        -Math.sin(heading) * Math.cos(angle),
        Math.sin(angle),
        Math.cos(heading) * Math.cos(angle),
      )
      .multiplyScalar(canopy ? 5.7 : 5.25)
      .add(pos);
    cam.position.y = Math.max(
      cam.position.y,
      terrain.height(cam.position.x, cam.position.z) + 0.6,
    );
    if (elapsed < 0) {
      const mix = T.MathUtils.smoothstep(-elapsed, 0, runUp);
      cam.position.lerp(
        new T.Vector3(
          pos.x,
          pos.y + (canopy ? 1.75 : 1.45),
          pos.z + (canopy ? 4.7 : 4.25),
        ),
        mix,
      );
      cam.rotation.x = T.MathUtils.lerp(cam.rotation.x, -0.43, mix);
    }
    // Smoothly widen the chase view when the two pilots are flying abreast.
    const gap = pos.distanceTo(other.pos);
    const visible =
      other.model.visible && !staging && !p.result && !p.recoverUntil;
    p.rival.hidden = !visible;
    if (visible) {
      const delta = p.projected.subVectors(other.pos, pos);
      const lateral = delta.x * Math.cos(heading) + delta.z * Math.sin(heading);
      const ahead = delta.x * Math.sin(heading) - delta.z * Math.cos(heading);
      const near = 1 - T.MathUtils.smoothstep(gap, 12, 26);
      const shift = lateral * 0.41 * near;
      const extra =
        near *
        (Math.abs(lateral) * 0.85 * Math.max(1, 0.88 / cam.aspect) +
          Math.max(0, -ahead) * 0.86);
      cam.position.x +=
        shift * Math.cos(heading) - extra * Math.sin(heading) * Math.cos(angle);
      cam.position.z +=
        shift * Math.sin(heading) + extra * Math.cos(heading) * Math.cos(angle);
      cam.position.y = Math.max(
        cam.position.y + extra * Math.sin(angle),
        terrain.height(cam.position.x, cam.position.z) + 0.6,
      );
      cam.updateMatrixWorld();
      const screen = delta.copy(other.pos).applyMatrix4(cam.matrixWorldInverse);
      const depth = -screen.z;
      const size = T.MathUtils.clamp(
        ([2.65, 4.6, 4.3][other.mode] * h) /
          (2 * Math.tan((cam.fov * Math.PI) / 360) * Math.max(depth, 1)),
        24,
        w * 0.38,
      );
      const direction = Math.sign(screen.x) || 1;
      screen.applyMatrix4(cam.projectionMatrix);
      const off =
        depth <= 0.6 || Math.abs(screen.x) > 1 || Math.abs(screen.y) > 1;
      const width = off ? 24 : size;
      const left = depth <= 0.6 ? direction : screen.x;
      const top = depth <= 0.6 ? 0.35 : -screen.y;
      const marker = p.rival;
      marker.classList.toggle("edge", off);
      marker.style.width = width + "px";
      marker.style.left =
        T.MathUtils.clamp(
          ((1 + left) * w) / 2,
          Math.max(47, width / 2 + 7),
          w - Math.max(47, width / 2 + 7),
        ) + "px";
      marker.style.top =
        T.MathUtils.clamp(
          ((1 + top) * h) / 2,
          width / 2 + 38,
          h - width / 2 - 70,
        ) + "px";
      marker.firstChild.textContent =
        "P" + (other.i + 1) + " · " + Math.round(gap) + " m";
      marker.style.setProperty("--arrow", Math.atan2(top, left) + "rad");
    }
    terrain.skybox.position.copy(cam.position);
    if (terrain.height.region === 5) showChoices(pos, p.course);
    for (const [i, g] of course.entries()) {
      const dist = pos.distanceTo(g.position);
      g.visible = !p.course[i].userData.hit && dist < 1200;
      if (!g.visible) continue;
      const edge = Math.hypot(
        Math.hypot(
          cam.position.x - g.position.x,
          cam.position.y - g.position.y,
        ) - g.scale.x,
        cam.position.z - g.position.z,
      );
      for (const part of g.children) {
        part.material.transparent = true;
        part.material.opacity =
          ringOpacity *
          T.MathUtils.clamp((1200 - dist) / 580, 0, 1) *
          T.MathUtils.smoothstep(edge, 4, 14);
      }
    }
    if (!staging) {
      if (p.recoverUntil) {
        const label =
          p.reason +
          " · Rejoining in " +
          Math.ceil(p.recoverUntil - elapsed) +
          "…";
        if (p.resultBox.textContent !== label) p.resultBox.textContent = label;
      }
      p.panel.update(
        p.time + p.landing.rollTime,
        pos,
        p.recoverUntil ? 0 : elapsed < 0 ? p.railSpeed : speed,
        elapsed < 0 || p.recoverUntil ? 0 : vy,
        heading,
        bank * 0.85,
        p.course,
        mode,
        p.passes,
        p.landing.remaining,
        other.result || other.recoverUntil ? null : other.pos,
      );
      p.landing.draw(pos, cam, heading);
      p.stats.children[1].textContent =
        number(raceScore(p, first).total) + " pts";
      p.stats.children[2].textContent =
        p.hits + "/" + course.length + " rings  ·  " + p.time.toFixed(1) + " s";

      if (elapsed >= p.until) p.msg.textContent = "";
    }
    renderer.setViewport(p.i * w, 0, w, h);
    renderer.setScissor(p.i * w, 0, w, h);
    renderer.render(scene, cam);
  }
  function end() {
    if (!active) return;
    for (const p of players) if (!p.result) finish(p, "Retired");
    const scores = players.map((p) => raceScore(p, first));
    const diff = scores[0].total - scores[1].total;
    const winner =
      diff === 0 ? "Draw" : "Player " + (diff > 0 ? 1 : 2) + " wins";
    const rows = [
      "",
      "Rings",
      "Gold rings",
      "Passages",
      "Landing",
      "First home",
      "Time bonus",
      "Total",
    ];
    const cols = players.map((p, i) => [
      "P" + (i + 1) + " · " + p.result + " " + p.time.toFixed(1) + "s",
      (p.hits - p.gold) * 250,
      p.gold * 500,
      p.points - (p.hits + p.gold) * 250,
      p.result === "Landed" ? 1000 : 0,
      scores[i].placement,
      scores[i].clock,
      scores[i].total,
    ]);
    results(
      winner,
      "<table>" +
        rows
          .map(
            (name, j) =>
              "<tr><th>" +
              name +
              "</th>" +
              cols
                .map((col) => "<td>" + (j ? number(col[j]) : col[j]) + "</td>")
                .join("") +
              "</tr>",
          )
          .join("") +
        "</table>",
    );
  }
  function frame(dt, keys, pads) {
    if (dt > 0) {
      const count = Math.ceil(dt * 100);
      for (let j = 0; j < count; j++) {
        const prev = elapsed;
        elapsed += dt / count;
        if (prev < 0 && elapsed >= 0)
          for (const p of players)
            onRail(p.pos, p.railMode, 0, terrain.launchY);
        if (elapsed >= 0) {
          contact.begin(players);
          for (const p of players) step(p, dt / count, keys, pads[p.i]);
          // Never sweep a teleport through the opponent or knock a pilot out on release.
          if (players.every((p) => elapsed >= p.protectedUntil))
            contact.resolve(players, rule, finish, toast);
        }
      }
    }
    $("countdown").textContent =
      elapsed < -runUp
        ? Math.ceil(-elapsed - runUp)
        : elapsed < -0.4
          ? "GO!"
          : "";
    if (elapsed < 0)
      for (const p of players)
        p.railSpeed = onRail(p.pos, p.railMode, -elapsed, terrain.launchY);
    deck(players.map((p) => p.pos));
    for (const p of players)
      p.model.rotation.set(
        (p.mode === 0 ? 0.14 : 0) + p.pitch * 0.26,
        -p.heading,
        -p.bank * 0.85 -
          p.roll -
          p.barrel.angle -
          p.direction * Math.PI * 2 * T.MathUtils.smoothstep(p.spin, 0, 1.25),
        "YXZ",
      );
    renderer.setScissorTest(true);
    for (const p of players) render(p);
    renderer.setScissorTest(false);
    if (players.every((p) => p.result && !p.landing.rolling) && dt > 0) end();
  }
  return {
    start,
    roll(i, turn) {
      const p = players[i];
      if (elapsed < 0 || p.result || p.recoverUntil || p.spin > 0) return false;
      return p.barrel.trigger(turn, p.bank);
    },
    frame,
    stop,
    gear,
    end,
    players,
    get active() {
      return active;
    },
  };
}
