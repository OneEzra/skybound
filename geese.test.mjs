import assert from "node:assert/strict";
import * as T from "three";
import { migration } from "./geese.js";
const scene = new T.Scene();
let ground = 0;
const f = migration(
  scene,
  () => ground,
  () => 0.5,
);
const group = scene.children[0],
  pos = new T.Vector3(0, 1000, 0);
f.step(0.01, 2.5, pos, 0, 52, 0);
assert.equal(group.visible, true);
assert.equal(group.children.filter((b) => b.visible).length, 9);
const [leader, left, right] = group.children;
const midpoint = left.position.clone().lerp(right.position, 0.5);
assert.ok(Math.abs(midpoint.distanceTo(leader.position) - 3.45) < 0.01);
assert.ok(Math.abs(left.position.distanceTo(right.position) - 7.4) < 0.01);
f.step(0.01, 5, pos, 0, 52, 0);
assert.equal(f.animate(5), 0);
const target = leader.position.clone().add(group.position);
pos.copy(target);
for (let i = 0; i < 200; i++) {
  f.step(0.01, 5 + i * 0.01, pos, 0, 52, 0);
  if (i === 0) assert.ok(Math.abs(f.animate(5)) > 0.9);
}
assert.ok(Math.abs(target.x - pos.x) > 1 && Math.abs(target.x - pos.x) < 1.1);
assert.equal(target.y, pos.y);
assert.equal(target.z, pos.z);
assert.equal(f.animate(7), 0);
pos.copy(left.position).add(group.position);
f.step(0.01, 7, pos, 0, 52, 0);
assert.equal(f.animate(7), 0);
f.step(0.01, 20, pos, 0, 52, 0);
assert.equal(group.visible, false);
f.step(0.01, 40, pos, 0, 52, 0);
assert.equal(group.visible, true);
f.step(0.01, 42, pos, 0, 52, 0);
pos.copy(leader.position).add(group.position);
ground = pos.y - 2;
const before = pos.clone();
f.step(0.01, 42, pos, 0, 52, 0);
assert.ok(Math.abs(f.animate(42)) > 0.9);
assert.ok(pos.equals(before));
f.reset();
assert.equal(f.animate(0), 0);
assert.equal(group.visible, false);
console.log(
  "V shape, incidental flight, nudge limits, cooldown, terrain clearance, recurrence and reset passed",
);
