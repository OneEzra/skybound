import assert from "node:assert/strict";
import * as T from "three";
import { makePort, weather, portHit } from "./port.js";

const land = new T.Group();
makePort(land, { fog: new T.FogExp2() });
const road = land.children.filter((o) => o.isGroup && o.name);
const kinds = new Set(road.map((o) => o.name));
for (const name of [
  "sedan",
  "pickup",
  "wagon",
  "tractor",
  "semi trailer",
  "boat trailer",
])
  assert.ok(kinds.has(name), name);
assert.equal(road.filter((o) => o.name === "tractor").length, 2);
assert.equal(
  new Set(road.map((o) => o.getObjectByName("paint").material.color.getHex()))
    .size,
  7,
);
const checked = new Set();
land.traverse((o) => {
  if (!o.geometry || checked.has(o.geometry)) return;
  checked.add(o.geometry);
  for (const attribute of Object.values(o.geometry.attributes))
    assert.ok(
      attribute.array.every(Number.isFinite),
      o.name + " contains invalid geometry",
    );
});
const viewers = Array.from({ length: 6 }, (_, i) => ({ z: -i * 1000 }));
const point = new T.Vector3();
for (let time = 0; time < 408; time += 0.5) {
  weather(viewers[0], time, viewers);
  for (const [i, v] of road.entries()) {
    if (!v.visible) continue;
    assert.ok(Math.abs(v.quaternion.length() - 1) < 1e-6);
    point.copy(v.position);
    point.y += 2.6;
    assert.ok(!portHit(point), v.name + " inside scenery at " + point.z);
    if (v.name.endsWith("trailer")) {
      const tow = road[i - 1];
      assert.equal(tow.name, v.name === "boat trailer" ? "pickup" : "tractor");
      const gap = v.position.distanceTo(tow.position);
      assert.ok(gap > 12 && gap < 13.1, "trailer separation " + gap);
    }
  }
}
for (const name of ["locomotive", "coach", "container"])
  assert.ok(land.getObjectByName(name));
console.log(
  "Checked the Port Meridian fleet, road clearance and trailer spacing",
);
