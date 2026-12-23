import { thrust, boostStart } from "./boosts.js";
import { world } from "./world.js";
import { wildlife } from "./wildlife.js";
import { canyonGate, gateHeight, shelves } from "./canyon.js";
import { trenchX } from "./trench.js";
import { cruise, advance } from "./physics.js";
import * as T from "three";
import { readFileSync } from "node:fs";
import { build } from "esbuild";
import puppeteer from "puppeteer-core";
import assert from "node:assert/strict";
// Check the four-second speed curve, including the sustained peak and fade.
let travel = 0;
for (let i = 1; i <= 400; i++) {
  const amount = thrust(i / 100);
  assert.ok(Math.abs(amount - thrust((i - 1) / 100)) < 0.05);
  travel += amount / 100;
}
assert.ok(Math.abs(travel - 2.64) < 0.001);
assert.equal(thrust(0), 0);
assert.equal(thrust(0.32), 1);
assert.equal(thrust(1.6), 1);
assert.ok(Math.abs(thrust(2.8) - 0.5) < 1e-6);
assert.equal(thrust(4), 0);
assert.equal(boostStart(10, -Infinity), 10);
for (const age of [0.1, 1, 2.8, 3.9, 4.2]) {
  const start = boostStart(age, 0);
  assert.ok(Math.abs(thrust(age - start) - thrust(age)) < 1e-6);
  assert.equal(thrust(age + 0.4 - start), 1);
}
const scene = new T.Scene();
const terrain = world(scene);
terrain.generate(3);
let reflectionMap;
scene.traverse((mesh) => {
  const uniforms = mesh.material?.uniforms;
  if (uniforms?.terrainMap) reflectionMap = uniforms.terrainMap.value;
});
const { width, data } = reflectionMap.image;
const half = (width - 1) / 2;
function reflectedHeight(x, z) {
  const i = ((half + z / 20) * width + half + x / 20) * 4;
  return (256 * data[i] + data[i + 1]) / 10;
}
assert.equal(reflectedHeight(340, -6000), terrain.height(340, -6000));
assert.ok(
  reflectedHeight(140, -6540) > terrain.height(140, -6540),
  "tunnel foundation missing from reflection",
);
let disposed = false;
reflectionMap.addEventListener("dispose", () => (disposed = true));
const bridge = terrain.passes.find((p) => p.gate?.name === "Footbridge");
for (const side of [-1, 1]) {
  for (let a = 0; a < 1600; a++) {
    const x = bridge.x + side * a,
      y = bridge.y + 28,
      z = bridge.z;
    if (terrain.height(x, z) >= y) break;
    assert.ok(bridge.solid({ x, y, z }), "disconnected bridge at " + x);
  }
}
const animals = new T.Scene(),
  herds = wildlife(animals, terrain.height);
herds.clear(3);
for (const [x, z, y] of shelves) {
  const spot = new T.Vector3(x, y, z);
  herds.update(spot, 3);
  assert.ok(
    animals.children.some((group) =>
      group.children.some(
        (o) =>
          o.visible && o.name === "goat" && o.position.distanceTo(spot) < 5,
      ),
    ),
    "missing ledge goat",
  );
}
for (let d = 0; d <= 7019; d++) {
  const p = { x: canyonGate(d), y: gateHeight(d), z: -d };
  assert.ok(
    terrain.height(p.x, p.z) < p.y - 18 &&
      !terrain.passes.some((w) => w.solid(p)),
    "canyon obstruction " + d,
  );
}
terrain.generate(4);
assert.ok(disposed, "reflection map retained after leaving canyon");
assert.ok(terrain.strike({ x: trenchX(440), y: 3450, z: -440 }, 0.87));
for (const mode of [0, 1, 2]) {
  const f = {
    mode,
    heading: 0,
    bank: 0,
    pitch: 0,
    speed: cruise[mode],
    vy: 0,
    pos: new T.Vector3(0, 3450, 0),
  };
  for (let j = 0; j < 65000 && f.pos.z > -7030; j++) {
    const look = f.speed * 1.2;
    const yaw = Math.atan2(trenchX(-f.pos.z + look) - f.pos.x, look);
    advance(
      f,
      0.01,
      T.MathUtils.clamp(2.3 * (yaw - f.heading), -1, 1),
      0,
      terrain.height,
    );
    assert.ok(
      Math.abs(f.pos.x - trenchX(-f.pos.z)) < 32 &&
        !terrain.passes.some((w) => w.solid(f.pos)),
      "blocked banking path",
    );
  }
  assert.ok(f.pos.z <= -7030);
}
const code =
  readFileSync("game.js", "utf8").replaceAll(
    "requestAnimationFrame(frame);",
    "",
  ) +
  `
window.visit=(id,d)=>{
  if(region!==id){home();change(id-region);}
  if(d===0){home();choose(id===4?2:0);frame(last);return;}
  if(state==="home")launch();
  remaining=0;
  heading=0;
  if(id===4){
    pos.set(trenchX(d),3450,-d);
    heading=Math.atan2(trenchX(d+100)-trenchX(d),100);
    speed=128;vy=0;
  }else{
    if(id===1||id===2) pos.set(0,3450-d*.27,-d);
    else pos.set(canyonGate(d),gateHeight(d)+35,-d);
    if(id===3)heading=Math.atan2(canyonGate(d+180)-canyonGate(d),180);
    speed=52;vy=-14;
  }
  frame(last);
}
window.checkGates=()=>{
 if(terrain.orbital){
   pos.set(trenchX(440),3450,-440);heading=bank=pitch=0;time=.86;speed=128;
   step(.01);
   if(state!=="fly"||bank<.5||heading<.05||speed>115)throw Error("Missing pulse deflection")
 }
 for(const g of course){
   if(!Number.isFinite(g.position.y)||terrain.height(g.position.x,g.position.z)>=g.position.y-g.scale.x||terrain.passes.some(p=>p.solid(g.position)))throw Error("Blocked ring "+course.indexOf(g))
 }
 for(const site of terrain.sites)for(const x of [-50,0,50])for(const z of [-190,0,190])if(Math.abs(terrain.height(site.x+x,site.z+z)-site.y)>.1)throw Error("Runway not flat")
}
`;
const script = await build({
  stdin: { contents: code, resolveDir: process.cwd() },
  bundle: true,
  write: false,
});
const browser = await puppeteer.launch({
  executablePath:
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") {
      console.log(m.text().slice(0, 1300));
      errors.push(m.text());
    }
  });
  await page.setViewport({ width: 1200, height: 720 });
  await page.setContent(
    readFileSync("shell.html", "utf8").replace(
      "/*style*/",
      readFileSync("style.css", "utf8"),
    ),
  );
  await page.addScriptTag({ content: script.outputFiles[0].text });
  const arrowPositions = () =>
    page.evaluate(() =>
      ["prev", "next"].map((id) => {
        const button = document.getElementById(id);
        return [button.offsetLeft, button.offsetTop];
      }),
    );
  const arrows = await arrowPositions();
  for (const [id, depths] of [
    [3, [0, 300, 1560, 2320, 4100, 4980]],
    [4, [0, 240, 610, 1220, 4840, 6790]],
    [1, [0, 300]],
    [2, [0, 300]],
    [0, [0]],
  ]) {
    for (const d of depths) {
      await page.evaluate(([i, n]) => window.visit(i, n), [id, d]);
      if (!d) assert.deepEqual(await arrowPositions(), arrows);
      await page.screenshot({
        path: "/tmp/course-" + id + "-" + d + ".jpg",
        quality: 92,
      });
    }
    await page.evaluate(() => window.checkGates());
    console.log("Checked course", id);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
