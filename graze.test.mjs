import assert from "node:assert/strict";
import * as T from "three";
import { grazing } from "./graze.js";
import { canyonId, riverLevel } from "./canyon.js";

const scene = new T.Scene();
const terrain = { height: () => 0 };
const scrape = grazing(scene, terrain);
for (const speed of [18, 52, 128]) {
  const p = {
    pos: new T.Vector3(0, 4, 0),
    speed,
    heading: 0,
    vy: -speed * 0.15,
  };
  for (let i = 0; i < 10; i++) {
    scrape.begin(p.pos, 0.01);
    assert.equal(scrape.ground(p, 0.01), false);
  }
  assert.ok(scene.children[0].visible);
  for (const steep of [false, true]) {
    p.vy = -speed * (steep ? 0.7 : 0.15);
    p.pos.y = 1.11;
    scrape.begin(p.pos, 0.01);
    p.pos.y = 1.08;
    assert.equal(scrape.ground(p, 0.01), steep);
    if (!steep) assert.ok(p.vy > 0 && p.pos.y > 1.1);
  }
  for (const headOn of [false, true]) {
    p.heading = headOn ? Math.PI / 2 : 0.12;
    p.vy = 0;
    p.pos.x = -0.01;
    scrape.begin(p.pos, 0.01);
    p.pos.x = 0.02;
    assert.equal(
      scrape.obstacle(p, (q) => q.x > 0, "stone"),
      headOn,
    );
    if (!headOn) assert.ok(p.heading < 0 && p.pos.x < 0);
  }
  scrape.reset();
  assert.ok(!scene.children[0].visible);
}
terrain.height = () => riverLevel;
terrain.height.region = canyonId;
const pos = new T.Vector3(0, riverLevel + 1.12, 0);
scrape.begin(pos, 0.01);
pos.y -= 0.04;
assert.ok(scrape.ground({ pos, speed: 128, vy: -1, heading: 0 }, 0.01));
