import assert from "node:assert/strict";
import { makePort, portHit, forks, routeX, routeY } from "./port.js";
import { ringDistance } from "./route.js";
import { isSide, updateMask } from "./forkmap.js";

const routes = new Set();
assert.equal(forks.length, 7);
for (const { range, rings } of forks) {
  for (const d of [range[0], range[3]]) {
    assert.equal(routeX(d, true), routeX(d));
    assert.equal(routeY(d, true), routeY(d));
  }
  for (const d of rings) {
    assert.ok(
      Array.from({ length: 48 }, (_, i) => ringDistance(i)).includes(d),
    );
  }
}
for (let mask = 0; mask < 128; mask++) {
  updateMask(mask);
  routes.add(
    JSON.stringify(
      forks.map(({ rings }, i) =>
        rings.map((d) => [routeX(d, isSide(i)), routeY(d, isSide(i))]),
      ),
    ),
  );
}
assert.equal(routes.size, 128);

import * as T from "three";
import { glide } from "./alps.js";
import { factoryStart } from "./factory.js";
makePort(new T.Group(), new T.Scene());
for (const side of [false, true]) {
  for (let d = factoryStart - 100; d <= 8000; d++) {
    for (const [dx, dy] of [
      [0, 0],
      [4, 0],
      [-4, 0],
      [0, 4],
      [0, -4],
    ]) {
      const p = { x: routeX(d, side) + dx, y: routeY(d, side) + dy, z: -d };
      assert.ok(!portHit(p), "Obstruction at " + JSON.stringify(p));
    }
  }
}
for (const [d, x, h] of [
  [factoryStart, 95, 0],
  [5500, 0, 117],
  [5900, 205, 0],
  [6660, 0, -58],
  [7130, 0, 45],
  [7254, -120, 0],
]) {
  assert.ok(
    portHit({ x, y: glide(d) + h, z: -d }),
    "Missing factory collision at " + d,
  );
}
