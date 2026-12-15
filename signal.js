// Describe what the browser actually delivered, independently of steering.
export function signal(slot, openTest) {
  const badge = document.getElementById(slot ? "controller2" : "controller");
  const report = document.getElementById("padReport" + slot);
  badge.onclick = openTest;
  const setup = document.createElement("button");
  setup.type = "button";
  report.append(setup);
  let pending = null;
  setup.onclick = () => {
    pending = pending ? null : [];
  };
  const text = (el, value) => {
    if (el.textContent !== value) el.textContent = value;
  };
  let last = "",
    until = 0,
    identity = null,
    disconnected = false;
  return (input, gear, testing) => {
    const pad = input.device;
    const now = performance.now();
    const id = pad ? pad.index + " " + pad.id : null;
    if (identity !== id) {
      pending = null;
      disconnected = !!identity && !pad;
      identity = id;
      until = 0;
    }
    const name =
      pad?.id?.replace(/\s*\((?:STANDARD GAMEPAD|Vendor:).*$/i, "").trim() ||
      "Gamepad";
    const title = pad
      ? name
      : input.unavailable
        ? "Gamepads unavailable"
        : disconnected
          ? "Disconnected"
          : "No controller";
    const recent = !!pad && now < until;
    if (input.activity) {
      last = input.activity;
      until = now + 1250;
    }
    const detail = pad
      ? input.activity || (recent ? "Last · " + last : "Connected · Idle")
      : input.unavailable
        ? "Try Chrome"
        : "Press a button";
    const state = input.activity ? "active" : pad ? "ready" : "waiting";
    if (badge.dataset.signal !== state) badge.dataset.signal = state;
    text(badge.querySelector("b"), title);
    text(badge.querySelector("small"), detail);
    text(badge.querySelector("em"), gear);
    const tip = (pad ? pad.id + " · " : "") + "Test controllers";
    if (badge.title !== tip) badge.title = tip;
    if (!testing) pending = null;
    if (testing) {
      setup.hidden = !pad || pad.buttons.length < 4;
      if (pending && pad) {
        const pressed = [0, 1, 2, 3].find(
          (i) => input.pressed(i) && !pending.includes(i),
        );
        if (pressed !== undefined) pending.push(pressed);
        if (pending.length === 4) {
          input.saveMapping(pending);
          pending = null;
        }
      }
      text(
        setup,
        pending
          ? "Press " + "ABXY"[pending.length] + " · Cancel"
          : "Map A B X Y",
      );

      report.dataset.signal = state;
      text(report.querySelector("b"), pad ? pad.id : title);
      text(report.querySelector("strong"), detail);
      text(
        report.querySelector("small"),
        pad
          ? "Browser slot " +
              (pad.index + 1) +
              " · " +
              (pad.mapping || "Raw") +
              " · " +
              pad.buttons.length +
              " buttons"
          : "Click the game, then press a controller button.",
      );
      text(
        report.querySelector("output"),
        pad
          ? "Axes   " + pad.axes.map((v) => v.toFixed(2)).join("   ")
          : "Waiting for input",
      );
      const group = report.querySelector(".buttons");
      const count = pad?.buttons.length ?? 0;
      while (group.children.length > count) group.lastChild.remove();
      for (let j = 0; j < count; j++) {
        if (!group.children[j]) {
          const key = document.createElement("span");
          key.textContent = j + 1;
          group.append(key);
        }
        const button = pad.buttons[j];
        if (j < 4) text(group.children[j], "ABXY"[input.mapping.indexOf(j)]);

        group.children[j].classList.toggle(
          "lit",
          button.pressed || button.value > 0.15,
        );
      }
    }
    return title + " · " + detail;
  };
}
