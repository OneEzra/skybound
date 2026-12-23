import puppeteer from "puppeteer-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const browser = await puppeteer.launch({
  executablePath:
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage(),
    errors = [];
  p.on("pageerror", (e) => {
    console.error(e);
    errors.push(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error" && errors.length < 3) {
      errors.push(m.text());
      console.log(m.text().slice(0, 1000));
    }
  });
  await p.evaluateOnNewDocument(() => {
    window.pads = [0, 1].map((index) => ({
      index,
      connected: true,
      id: index
        ? "HORI Wireless Switch Pad (Vendor: 0f0d Product: 00f6)"
        : "Pro Controller",
      mapping: "standard",
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
    }));
    Object.defineProperty(navigator, "getGamepads", {
      value: () => {
        if (window.blocked) throw new DOMException("Denied", "SecurityError");
        return window.waiting ? [] : window.pads;
      },
    });
  });
  await p.setViewport({ width: 1440, height: 810 });
  await p.goto(pathToFileURL(process.cwd() + "/index.html").href);
  const snap = async (n) => {
    await new Promise((r) => setTimeout(r, 250));
    await p.screenshot({ path: "/tmp/" + n + ".jpg", quality: 95 });
  };
  const tap = async (i, j) => {
    for (const down of [true, false])
      await p.evaluate(
        async (i, j, down) => {
          window.pads[i].buttons[j].pressed = down;
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
        },
        i,
        j,
        down,
      );
  };
  await p.evaluate(() => (window.waiting = true));
  await p.waitForSelector("#controller[data-signal=waiting]");
  await p.click("#controller");
  const expectText = (selector, text) =>
    p.waitForFunction(
      (sel, part) => document.querySelector(sel).textContent.includes(part),
      { timeout: 6000 },
      selector,
      text,
    );
  await expectText("#scanStatus", "0 gamepads");
  await p.keyboard.press("Tab");
  await expectText("#scanAdvice", "Menu activity");
  await p.keyboard.press("ArrowLeft");
  await expectText("#scanAdvice", "Keyboard steering");
  await p.evaluate(() => (window.blocked = true));
  await expectText("#scanStatus", "access blocked");
  await p.evaluate(() => {
    window.blocked = false;
    window.waiting = false;
  });
  await expectText("#scanStatus", "2 gamepads");
  await p.click("#padTest form button");
  console.log(
    "Menu focus, arrow keys and recovery from blocked gamepad access passed",
  );
  await p.click("#radioButton");
  assert.equal(await p.$eval("#power", (e) => e.textContent), "On");
  assert.equal(await p.$eval("#volume", (e) => e.value), "93");
  await p.click("#power");
  await p.keyboard.press("t");
  await p.keyboard.press("]");
  await snap("radio");
  assert.equal(await p.$eval("#percent", (e) => e.textContent), "98%");
  assert.equal(await p.$eval("#mix", (e) => e.value), "93");
  await p.focus("#mix");
  await p.keyboard.press("ArrowLeft");
  assert.equal(await p.$eval("#fxShare", (e) => e.textContent), "8%");
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press("r");
  await p.click("#two");
  await p.click("#options");
  await p.click("#tray #holiday");
  assert.equal(
    await p.$eval("#holiday", (e) => e.getAttribute("aria-checked")),
    "true",
  );
  await p.click("#options");
  await p.waitForSelector("#controller2[data-signal=ready]", { visible: true });
  await p.click("#controller2");
  await p.evaluate(() => {
    window.pads[1].axes[0] = -0.75;
    window.pads[0].buttons[0].pressed = true;
  });
  await p.waitForSelector("#padReport0 .lit");
  assert.equal(
    await p.$eval("#controller2 small", (e) => e.textContent),
    "Left",
  );
  await snap("diagnostic");
  await p.evaluate(() => {
    window.pads[1].axes[0] = 0;
    window.pads[0].buttons[0].pressed = false;
  });
  await p.click("#padReport1 button");
  for (const n of [2, 1, 3, 0]) await tap(1, n);
  assert.equal(
    await p.$eval("#padReport1 .buttons", (e) => e.textContent.slice(0, 4)),
    "YBAX",
  );
  await p.click("#padTest form button");
  await p.keyboard.press("3");
  await p.waitForSelector(".duo .loadout", { visible: true });
  await p.setViewport({ width: 720, height: 405 });
  await snap("mini-duo");
  await p.setViewport({ width: 1440, height: 810 });
  await p.click('[aria-label="P1 next finish"]');
  await snap("chromejet");
  await p.keyboard.press("9");
  await p.click('[aria-label="P2 next finish"]');
  await p.click('[aria-label="P2 next finish"]');
  await snap("patchjet");
  assert.deepEqual(
    await p.$$eval(".loadout span", (els) => els.map((e) => e.textContent)),
    ["Orbit Chrome", "Patchwork"],
  );
  await p.click("#launch");
  await p.click("#racePause");
  await p.waitForSelector("#input2");
  await p.keyboard.press("Space");
  await p.waitForFunction(
    () => document.querySelector("#countdown").textContent === "GO!",
    { timeout: 15000 },
  );
  await snap("race");
  const pressPad = async (slot, button, paused) => {
    await p.evaluate(
      (i, b) => (window.pads[i].buttons[b].pressed = true),
      slot,
      button,
    );
    await p.waitForFunction(
      (expected) => document.querySelector("#modal").hidden !== expected,
      { timeout: 4000 },
      paused,
    );
    await p.evaluate(
      (i, b) => (window.pads[i].buttons[b].pressed = false),
      slot,
      button,
    );
    // Give the game a frame to sample the released button before the next press.
    await p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
  };
  const station = () =>
    p.$eval('#stations [aria-pressed="true"]', (e) => e.textContent);
  const originalStation = await station();
  await tap(0, 3);
  assert.equal(await station(), originalStation, "Centered X changed station");
  assert.equal(await p.$eval("#power", (e) => e.textContent), "Off");
  await tap(0, 11);
  assert.notEqual(await station(), originalStation);
  assert.equal(await p.$eval("#power", (e) => e.textContent), "On");
  await tap(0, 2);
  assert.equal(await p.$eval("#power", (e) => e.textContent), "Off");
  await pressPad(1, 8, true);
  const clocks = () =>
    p.$$eval(".raceStats span", (nodes) => nodes.map((n) => n.textContent));
  const frozen = await clocks();
  await snap("paused-race");
  assert.deepEqual(await clocks(), frozen);
  await pressPad(1, 8, false);
  await pressPad(0, 9, true);
  await p.keyboard.press("Space");
  await p.waitForSelector("#modal[hidden]");
  await p.keyboard.press("Space");
  await p.waitForSelector("#input1");
  await pressPad(0, 9, false);
  await p.evaluate(() => {
    window.pads[0].buttons[5].pressed = true;
    window.pads[1].buttons[4].pressed = true;
  });
  await p.waitForFunction(
    () =>
      document.querySelectorAll(".raceGear")[0].textContent === "Wingsuit" &&
      document.querySelectorAll(".raceGear")[1].textContent === "Hang glider",
    { timeout: 4000 },
  );
  await p.evaluate(() => {
    window.pads[0].axes[0] = -1;
    window.pads[1].axes[0] = 1;
  });
  await p.waitForFunction(
    () =>
      document
        .querySelector(".raceStats span")
        .textContent.includes("0.0 s") === false,
  );
  await tap(0, 3);
  await tap(1, 3);
  assert.equal(
    await p.$eval("#power", (e) => e.textContent),
    "Off",
    "banked X should not start radio",
  );
  await snap("bank");
  await p.evaluate(() => (window.pads[0].connected = false));
  await p.waitForSelector("#modal:not([hidden])", { timeout: 4000 });
  await p.waitForSelector("#controller[data-signal=waiting]");
  assert.equal(
    await p.$eval("#controller2 b", (e) => e.textContent),
    "HORI Wireless Switch Pad",
  );
  await p.click("#testFromPause");
  await p.waitForSelector("#padTest[open]");
  await p.keyboard.press("Escape");
  await p.click("#retire");
  await snap("results");
  await tap(1, 2);
  await p.waitForSelector("#modal[hidden]", { timeout: 3000 });
  await p.click("#racePause");
  await p.click("#retire");
  await tap(1, 1);
  await p.waitForSelector(".duo #launch", { visible: true, timeout: 3000 });
  await p.click("#one");
  await p.keyboard.press("2");
  await snap("hang");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
