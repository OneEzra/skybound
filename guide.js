const devices = {
  Keyboard: [
    ["Launch / pause / resume", "Space"],
    ["Bank left / right", "A / D or ← / →"],
    ["Dive to accelerate", "W or ↑"],
    ["Pull up to slow", "S or ↓"],
    ["Barrel roll", "Hold a turn + tap X"],
    ["Switch vehicle", "1 / 2 / 3"],
    ["Radio / station", "R / T"],
    "In a race, P1 uses WASD and X. P2 uses the arrows, / to roll and 7–9 for vehicles.",
  ],
  Touch: [
    ["Start", "Tap Launch"],
    ["Bank left / right", "Hold ◀ / ▶"],
    ["Gain speed", "Hold Dive"],
    ["Slow down", "Hold Pull up"],
    ["Barrel roll", "Hold ◀ or ▶ and tap Roll"],
    ["Switch vehicle", "Tap your gear"],
    ["Pause", "Tap Ⅱ"],
    "On phones and iPads, turn sideways for more room. Use two thumbs to steer and dive together. Split screen needs controllers or a keyboard.",
  ],
  Controller: [
    ["Launch", "A or B"],
    ["Bank", "Left stick ← / →"],
    ["Dive to accelerate", "Stick up"],
    ["Pull up to slow", "Stick down"],
    ["Barrel roll", "Stick far left or right + X"],
    ["Switch vehicle", "L / R"],
    ["Pause / resume", "+"],
    "In flight, X only rolls while banking. P1 can press Y to toggle the radio and click the right stick to change stations.",
  ],
};
export function flightGuide(root, device, orbital) {
  root.innerHTML =
    '<nav aria-label="Control type"></nav><article></article><p>Both green strips are open from launch. Rings are optional. Descend to within 8 m of either runway before the amber line to brake automatically.</p><p>Fly through violet boost rings for +750 and a speed boost. Look for double arrows on the minimap. Solo checkpoints save automatically. After a crash, retry from the last checkpoint or choose <b>Return to launch</b> to start over.</p>';
  function select(name) {
    for (const button of root.querySelectorAll("nav button"))
      button.setAttribute("aria-pressed", button.textContent === name);
    const controls = devices[name];
    root.querySelector("article").innerHTML =
      controls
        .slice(0, -1)
        .map(
          ([action, key]) =>
            "<div><span>" + action + "</span><b>" + key + "</b></div>",
        )
        .join("") +
      "<p>" +
      controls.at(-1) +
      "</p>" +
      (orbital
        ? "<p>Bank early at amber arrows. Dive or climb past red bolts, then fly through the pink core for 500 points.</p>"
        : "<p>Pick up 250 points per ring and 500 for gold rings or rock passages. The jet can climb. Gliders catch lift near ridges.</p>");
  }
  for (const name of Object.keys(devices)) {
    const button = document.createElement("button");
    button.textContent = name;
    button.onclick = () => select(name);
    root.querySelector("nav").append(button);
  }
  select(device);
}
