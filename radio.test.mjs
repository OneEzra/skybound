import { mixLevels, stations } from "./radio.js";
import puppeteer from "puppeteer-core";
import { build } from "esbuild";
import assert from "node:assert/strict";
assert.deepEqual(mixLevels(false, 60), { music: 0, effects: 1 });
assert.deepEqual(mixLevels(true, 100), { music: 1, effects: 0 });
assert.deepEqual(mixLevels(true, 0), { music: 0, effects: 1 });
assert.equal(mixLevels(true, 50).music, mixLevels(true, 50).effects);
assert.ok(Math.abs(mixLevels(true, 60).music ** 2 - 0.6) < 1e-6);
const bundle = await build({
  stdin: {
    contents:
      "import {arrangement} from './radio.js';window.compose=arrangement",
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
});
const browser = await puppeteer.launch({
  executablePath:
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  for (let i = 0; i < stations.length; i++) {
    const stats = await page.evaluate(async (i) => {
      const rate = 24000,
        duration = i === 3 ? 114 : 24,
        len = rate * duration;
      const ctx = new OfflineAudioContext(2, len, rate);
      const bus = ctx.createGain();
      bus.gain.value = 0.8;
      bus.connect(ctx.destination);
      const track = window.compose(ctx, bus, i);
      // Schedule in short windows like the live radio, so long arrangements
      // don't put thousands of future oscillators into the graph at once.
      let j = 0;
      function schedule(until) {
        while (j * track.interval < until) {
          track.tick(j, j * track.interval);
          j++;
        }
      }
      schedule(2);
      for (let next = 1; next < duration - 1; next++) {
        ctx.suspend(next).then(() => {
          schedule(next + 2);
          ctx.resume();
        });
      }
      const buf = await ctx.startRendering();
      let peak = 0,
        rms = 0,
        quietest = 1;
      for (const channel of [0, 1]) {
        const samples = buf.getChannelData(channel);
        let sum = 0;
        for (let k = 0; k < len; k++) {
          peak = Math.max(peak, Math.abs(samples[k]));
          rms += samples[k] ** 2;
          sum += samples[k] ** 2;
          if (k % rate === rate - 1) {
            quietest = Math.min(quietest, Math.sqrt(sum / rate));
            sum = 0;
          }
        }
      }
      track.dispose();
      return { peak, rms: Math.sqrt(rms / (len * 2)), quietest };
    }, i);
    console.log(i, stats);
    assert.ok(stats.peak < 1 && stats.quietest > 0.001);
  }
} finally {
  await browser.close();
}
