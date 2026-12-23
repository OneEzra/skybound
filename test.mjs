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
  await p.evaluate(() => (window.pad.buttons[1].pressed = false));
  console.log("Tray and initial controller launch passed");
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
  const result = await p.evaluate(() => window.sim());
  console.log("Hang glider landing:", result);
  assert.equal(result[7], "Crashed", "The Colorado River is not a landing strip");
  assert.deepEqual(result[5], ["Crashed", true]);
  assert.ok(result[6][0] && result[6][1] > 950);
  assert.equal(result[0], "Safe landing");
  assert.ok(result[2] >= result[1] * 10 + result[3] * 250 + 500);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
