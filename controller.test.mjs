import { controller } from "./controller.js";
import assert from "node:assert/strict";
const label = { classList: { add() {}, remove() {} } };
globalThis.document = { getElementById: () => label };
let pad = {
  id: "Pro Controller",
  index: 0,
  connected: false,
  axes: [0, 0, 0, 0],
  mapping: "standard",
  buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
};
navigator.getGamepads = () => [null, pad];
let read = controller();
assert.equal(read().turn, 0);
pad.connected = true;
pad.buttons[0].pressed = true;
assert.equal(read().initialConfirm, true);
assert.equal(read().pressed(0), false);
pad.buttons[0].pressed = false;
read();
for (const i of [0, 1, 4, 5, 8, 9, 12, 13, 14, 15]) {
  pad.buttons[i].pressed = true;
  assert.equal(read().pressed(i), true);
  assert.equal(read().pressed(i), false);
  pad.buttons[i].pressed = false;
  read();
}
pad.axes = [0.1, -0.1, 0, 0];
assert.equal(read().turn, 0);
assert.equal(read().pull, 0);
pad.axes = [-1, 1, 0, 0];
assert.equal(read().turn, -1);
assert.equal(read().pull, 1);
pad.axes = [0, 0, 1, -1];
assert.equal(read().turn, 1);
assert.equal(read().pull, -1);
pad.connected = false;
assert.equal(read().lost, true);
assert.equal(read().lost, false);
console.log(
  "Controller buttons, sticks, drift, reconnect and disconnect passed",
);
