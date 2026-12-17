import puppeteer from "puppeteer-core";
import assert from "node:assert/strict";
const browser = await puppeteer.launch({
  executablePath:
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.setViewport({
    width: 844,
    height: 390,
    hasTouch: true,
    isMobile: true,
  });
  await p.goto(new URL("./index.html", import.meta.url).href);
  const shot = (name) => p.screenshot({ path: "/tmp/flight-" + name + ".jpg" });
  await shot("start");
  await p.tap("#guide");
  await p.waitForSelector("#info article");
  assert.equal(
    await p.$eval("#info [aria-pressed=true]", (el) => el.textContent),
    "Touch",
  );
  await shot("help");
  for (const n of [1, 3, 2]) {
    await p.tap("#info nav button:nth-child(" + n + ")");
    assert.match(
      await p.$eval("#info article", (el) => el.textContent),
      /Barrel roll/,
    );
  }
  await p.tap("#resume");
  await p.tap("#launch");
  await p.waitForSelector("body.flight");
  const check = async (selector) => {
    const ok = await p.$eval(selector, (b) => {
      const r = b.getBoundingClientRect();
      return b.contains(
        document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
      );
    });
    assert.ok(ok, "blocked " + selector);
  };
  for (const [width, height] of [
    [844, 390],
    [390, 844],
    [1024, 768],
  ]) {
    await p.setViewport({ width, height, isMobile: true, hasTouch: true });
    await shot(width);
    for (const key of ["a", "d", "s", "w", "roll"])
      await check("[data-key=" + key + "]");
    await check("#pause");
  }
  await p.tap("#pause");
  await p.waitForSelector("#modal:not([hidden])");
  await p.tap("#back");
  await p.setViewport({
    width: 390,
    height: 844,
    isMobile: true,
    hasTouch: true,
  });
  await shot("home");
  await check("#guide");
  await check("#launch");
  assert.deepEqual(errors, []);
  console.log("Touch guide, flight controls and pause passed");
} finally {
  await browser.close();
}
