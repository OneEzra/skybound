import puppeteer from "puppeteer-core";
import { pathToFileURL } from "node:url";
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
  await p.goto(pathToFileURL(process.cwd() + "/index.html").href);
  await p.keyboard.press("3");
  await p.keyboard.press("Space");
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [740, 360],
    [920, 590],
  ]) {
    await p.setViewport({ width, height, hasTouch: width < 800 });
    await p.keyboard.press("Space");
    await p.waitForSelector("#vertical:not(:empty)");
    await new Promise((r) => setTimeout(r, 300));
    await p.screenshot({ path: "/tmp/panel" + width + ".jpg", quality: 94 });
  }
} finally {
  await browser.close();
}
