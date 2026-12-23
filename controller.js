// Poll once per rendered frame. Physics can take several steps per frame.
export function controller(slot = 0) {
  let mapping, storageKey;

  let previous = [],
    connected = null;

  const axis = (v) =>
    Math.abs(v || 0) < 0.15 ? 0 : (Math.sign(v) * (Math.abs(v) - 0.15)) / 0.85;
  function read(deviceIndex, devices) {
    const scan = devices ? { devices } : scanControllers();
    const pad = scan.devices.find(
      (p) =>
        p?.connected && (deviceIndex === undefined || p.index === deviceIndex),
    );
    const lost = connected !== null && !pad;
    const input = {
      turn: 0,
      pull: 0,
      pressed: () => false,
      face: () => false,
      lost,
    };
    if (!pad) {
      connected = null;
      previous = [];
      input.unavailable = !!scan.error;
      return input;
    }
    const id = pad.id + pad.index;
    const buttons = pad.buttons.map((b) => b.pressed || b.value > 0.55);
    const down = (i) => Number(!!buttons[i]);
    const fresh = connected !== id;
    input.connected = true;
    input.device = pad;
    if (fresh) {
      storageKey = "skybound-face-" + slot + "-" + pad.id;
      mapping =
        pad.mapping !== "standard" && /HORI Wireless Switch Pad/i.test(pad.id)
          ? [2, 1, 3, 0]
          : [1, 0, 3, 2];
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey));
        if (
          Array.isArray(saved) &&
          saved.length === 4 &&
          new Set(saved).size === 4 &&
          saved.every((v) => [0, 1, 2, 3].includes(v))
        )
          mapping = saved;
      } catch {}
    }
    input.mapping = mapping;
    input.saveMapping = (next) => {
      mapping = next;
      try {
        localStorage.setItem(storageKey, JSON.stringify(mapping));
      } catch {}
    };
    input.initialConfirm =
      fresh && (buttons[mapping[0]] || buttons[mapping[1]]);
    const old = previous;
    input.pressed = (i) => !fresh && !!buttons[i] && !old[i];
    input.face = (key) => input.pressed(mapping["ABXY".indexOf(key)]);
    previous = buttons;
    connected = id;
    const [x, y, rx, ry] = pad.axes;
    const standard = pad.mapping === "standard";
    input.turn = axis(x) || (standard ? axis(rx) : 0) || down(15) - down(14);
    input.pull = axis(y) || (standard ? axis(ry) : 0) || down(13) - down(12);
    // Use the same assignment for live feedback, diagnostics and game actions.
    input.buttonLabel = (i) => "ABXY"[mapping.indexOf(i)] ?? String(i + 1);
    const pressed = buttons.flatMap((on, i) =>
      on ? [i < 4 ? input.buttonLabel(i) : "Button " + (i + 1)] : [],
    );
    const directions = [
      input.turn < 0 ? "Left" : input.turn > 0 ? "Right" : "",
      input.pull < 0 ? "Dive" : input.pull > 0 ? "Pull up" : "",
    ].filter(Boolean);
    input.activity = pressed.length
      ? pressed.join(" + ")
      : directions.join(" + ");
    return input;
  }
  return read;
}

// Read both slots from a single snapshot. A failed read can recover next frame.
export function scanControllers() {
  try {
    if (typeof navigator.getGamepads !== "function")
      return { devices: [], error: "Gamepad API unavailable" };
    return { devices: Array.from(navigator.getGamepads()) };
  } catch (e) {
    return {
      devices: [],
      error:
        e.name === "SecurityError"
          ? "Gamepad access blocked"
          : "Gamepad read failed",
    };
  }
}
