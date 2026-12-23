import assert from "node:assert/strict";
import { forks, routeX, routeY } from "./port.js";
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
