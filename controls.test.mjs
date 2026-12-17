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
  const buttons = await p.$$eval("#touch button", (controls) =>
    controls.map((b) => {
      const style = getComputedStyle(b);
      const rect = b.getBoundingClientRect();
      return {
        key: b.dataset.key,
        x: Math.round(rect.x + rect.width / 2),
        y: Math.round(rect.y + rect.height / 2),
        selection: style.userSelect,
        blocked: ["selectstart", "contextmenu"].every(
          (name) =>
            !b.dispatchEvent(
              new Event(name, { bubbles: true, cancelable: true }),
            ),
        ),
      };
    }),
  );
  for (const button of buttons) {
    assert.equal(button.selection, "none");
    assert.ok(button.blocked, button.key);
  }
  const hold = async (key) => {
    const { x, y } = buttons.find((b) => b.key === key);
    const finger = await p.touchscreen.touchStart(x, y);
    await finger.move(x + 2, y);
    return finger;
  };
  await p.evaluate(() => {
    window.pointerIds = [];
    document
      .querySelector("#touch")
      .addEventListener("pointerdown", (e) =>
        window.pointerIds.push(e.pointerId),
      );
  });
  const left = await hold("a");
  const dive = await hold("w");
  await new Promise((resolve) => setTimeout(resolve, 950));
  assert.equal(await p.evaluate(() => window.getSelection().toString()), "");
  const captured = () =>
    p.$$eval("#touch button", (buttons) =>
      buttons
        .filter((b) => window.pointerIds.some((id) => b.hasPointerCapture(id)))
        .map((b) => b.dataset.key),
    );
  assert.deepEqual(await captured(), ["a", "w"]);
  await dive.end();
  assert.deepEqual(await captured(), ["a"]);
  await left.end();
  assert.deepEqual(await captured(), []);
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
