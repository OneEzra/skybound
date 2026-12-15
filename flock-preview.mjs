import puppeteer from "puppeteer-core";
import { readFileSync } from "node:fs";
import { build } from "esbuild";
const src = await build({
  stdin: {
    contents:
      readFileSync("game.js", "utf8")
        .replace(
          "const geese = migration(scene, terrain.height);",
          "const geese = migration(scene, terrain.height, ()=>.5);",
        )
        .replaceAll("requestAnimationFrame(frame);", "") +
      `
window.fly=t=>{if(!time)launch();while(time<t)step(.01);frame(last);console.log(time,state)}
`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
});
const browser = await puppeteer.launch({
  executablePath:
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage();
  await p.evaluateOnNewDocument(() =>
    Object.defineProperty(navigator, "getGamepads", { value: () => [] }),
  );
  p.on("pageerror", console.error);
  p.on("console", (m) => console.log(m.text().slice(0, 120)));
  await p.setViewport({ width: 1100, height: 680 });
  await p.setContent(
    readFileSync("shell.html", "utf8").replace(
      "/*style*/",
      readFileSync("style.css", "utf8"),
    ),
  );
  await p.addScriptTag({ content: src.outputFiles[0].text });
  for (const t of [8, 8.45]) {
    await p.evaluate((t) => window.fly(t), t);
    await p.screenshot({ path: "/tmp/geese" + t + ".jpg", quality: 94 });
  }
} finally {
  await browser.close();
}
