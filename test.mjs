import puppeteer from "puppeteer-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
const browser = await puppeteer.launch({
  executablePath:
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage();
  const errors = [];
  await p.evaluateOnNewDocument(() =>
    Object.defineProperty(navigator, "getGamepads", {
      value: () => (window.pad ? [window.pad] : []),
    }),
  );
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.setViewport({ width: 640, height: 380 });
  await p.goto(pathToFileURL(process.cwd() + "/index.html").href);
  const holidayState = () =>
    p.$eval("#holiday", (e) => e.getAttribute("aria-checked"));
  const tuned = () => p.$eval("#radioButton", (e) => e.title);
  const regular = await tuned();
  assert.equal(await holidayState(), "false");
  await p.click("#customize");
  await p.click("#holiday");
  assert.equal(await holidayState(), "true");
  assert.equal(await tuned(), "Christmas Express");
  await p.keyboard.press("Space");
  assert.equal(await holidayState(), "false");
  assert.equal(await tuned(), regular);
  await p.keyboard.press("r");
  await p.click("#holiday");
  assert.equal(await tuned(), "Radio");
  await p.keyboard.press("r");
  assert.equal(await tuned(), "Christmas Express");
  await p.keyboard.press("t");
  await p.keyboard.press("t");
  await p.click("#holiday");
  assert.equal(await tuned(), "Switchback Jam");
  await p.click("#holiday");
  await p.keyboard.press("Escape");
  await p.click("#next");
  await p.click("#prev");
  assert.equal(await holidayState(), "true");
  assert.equal(await tuned(), "Christmas Express");
  assert.equal(
    await p.evaluate(
      () => JSON.parse(localStorage.getItem("skybound-radio")).choice,
    ),
    1,
  );
  await p.click("#equipment");
  await p.waitForSelector("#tray", { visible: true });
  await p.click("#modes button");
  assert.equal(await p.$eval("#tray", (t) => t.hidden), true);
  await p.evaluate(() => {
    window.pad = {
      id: "Pro Controller",
      index: 0,
      connected: true,
      mapping: "standard",
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 1 })),
    };
  });
  await p.waitForSelector("body.flight");
  assert.equal(await p.$eval("#controller small", (e) => e.textContent), "A");
  await p.evaluate(() => (window.pad.buttons[1].pressed = false));
  await p.waitForSelector("#controller[data-signal=ready]");
  await p.keyboard.press("Space");
  await p.click("#back");
  await p.evaluate(() => (window.pad.buttons[0].pressed = true));
  await p.waitForSelector("body.flight");
  assert.equal(await p.$eval("#controller small", (e) => e.textContent), "B");
  await p.evaluate(() => (window.pad.buttons[0].pressed = false));
  console.log("Tray, A and B launches and controller labels passed");
  await p.waitForFunction(
    () =>
      document.querySelector("#score").innerText.includes("250") ||
      parseInt(document.querySelector("#score").innerText) > 250,
  );
  console.log("First ring passed");
  await p.keyboard.press("Space");
  assert.equal(await p.$eval("#title", (e) => e.textContent), "Paused");
  await p.evaluate(() => (window.pad.buttons[0].pressed = true));
  await p.waitForSelector("#modal", { hidden: true });
  await p.evaluate(() => (window.pad.buttons[0].pressed = false));
  console.log("Diving");
  await p.keyboard.down("w");
  await p.waitForFunction(
    () => document.querySelector("#title").textContent === "Crashed",
    { timeout: 60000 },
  );
  await p.keyboard.up("w");
  await p.keyboard.press("Space");
  await p.keyboard.press("3");
  await p.waitForSelector("#modes button:nth-child(3).selected");
  await p.keyboard.press("Escape");
  await p.click("#back");
  assert.ok(await p.$eval("#record", (e) => parseInt(e.innerText) > 250));
  console.log("Ring, pause, crash, restart, gear and score tests passed");
  // Simulate a long descent in fixed steps, using the same physics and terrain as the game.
  const src = await build({
    stdin: { contents: `import './game.js'`, resolveDir: process.cwd() },
    plugins: [
      {
        name: "simulation",
        setup(b) {
          b.onLoad({ filter: /game\.js$/ }, async (args) => ({
            contents:
              (await import("node:fs")).readFileSync(args.path, "utf8") +
              `
 window.checkpoints=()=>{
  choose(0);launch()
  for(let i=0;i<950&&!checkpoint&&state==="fly";i++)step(.01)
  const first = -checkpoint.flight.pos.z
  const boosted = boosts.gates[0].used && thrust(time-firedAt) === 1 && time < 8.5 && points >= 1900
  const boostCount=boosts.gates.filter(g=>!g.blocked).length
  const saved = () => JSON.stringify([pos,mode,speed,heading,vy,pitch,bank,time,points,hits,near,rolled,sprint,firedAt,
    course.map(g=>g.userData.hit),terrain.passes.map(p=>p.done)])
  const retry = () => {
    const original = saved()
    choose(2);points+=100;hits++;course.at(-1).userData.hit=true
    terrain.passes[0].done=false; boosts.gates[0].used=false
    pos.y=terrain.height(pos.x,pos.z)
    step(.01)
    if(state!=="end" || !$("resume").textContent.includes("Retry")) return false
    primaryAction()
    return state==="fly" && original===saved() && !remaining && boosts.gates[0].used
  }
  const restores=retry() && retry()
  for(let i=0;i<200&&state==="fly";i++)step(.01)
  const clear=state==="fly"
  // Trace the lower opening and continue beyond the final alternate ring.
  for(let d=3500;d<4400 && state==="fly";d+=2){
    pos.set(routeX(d,true),routeY(d,true),-d)
    step(.01)
  }
  const underpass=-checkpoint.flight.pos.z
  const alternate=checkpoint.rings[17]!==null
  pos.set(routeX(7400),routeY(7400),-7400)
  checkProgress()
  const tunnel=-checkpoint.flight.pos.z
  home()
  return {boosted,boostCount,first,restores,clear,underpass,alternate,tunnel,reset:checkpoint===null}
 }
 window.sim=()=>{
  change(canyonId-region) // these checks fly the Arizona canyon; Port Meridian is now the default
  choose(1);launch()
  const wall=terrain.passes[0];pos.set(wall.x+wall.width*1.55,wall.y,wall.z);step(.01)
  const collision=[$('title').textContent,terrain.passes.some(p=>p.solid(pos))]
  home();choose(0);launch()
  for(let i=0;i<2100&&state==='fly';i++)step(.01)
  const arch=[terrain.passes[0].done,points]
  home();choose(1);launch()
  heading=Math.PI;pos.y=terrain.height(0,0)+4
  for(let i=0;i<100000&&state==='fly';i++)step(.01)
  const river=$('title').textContent
  home();change(-3);choose(1);launch()
  heading=Math.PI;pos.y=terrain.height(0,0)+4
  for(let i=0;i<100000&&state==='fly';i++)step(.01)
  return [$('title').textContent,time,points,hits,near,collision,arch,river]
 }
 `,
          }));
        },
      },
    ],
    write: false,
    bundle: true,
  });
  await p.goto("about:blank");
  await p.setContent(
    (await import("node:fs")).readFileSync("shell.html", "utf8"),
  );
  await p.addScriptTag({ content: src.outputFiles[0].text });
  const saves = await p.evaluate(() => window.checkpoints());
  console.log("Solo checkpoints", saves);
  assert.ok(saves.boosted && saves.boostCount >= 5);
  assert.ok(saves.first > 459 && saves.first < 490);
  assert.ok(saves.restores && saves.clear && saves.reset);
  assert.ok(
    saves.underpass > 4199 && saves.underpass < 4400 && saves.alternate,
  );
  assert.equal(saves.tunnel, saves.underpass);
  const result = await p.evaluate(() => window.sim());
  console.log("Hang glider landing:", result);
  assert.equal(
    result[7],
    "Crashed",
    "The Colorado River is not a landing strip",
  );
  assert.deepEqual(result[5], ["Crashed", true]);
  assert.ok(result[6][0] && result[6][1] > 950);
  assert.equal(result[0], "Safe landing");
  assert.ok(result[2] >= result[1] * 10 + result[3] * 250 + 500);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
