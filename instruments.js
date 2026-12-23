import { plotForks, targetRing } from "./forkmap.js";
import { canyonId, riverLevel } from "./canyon.js";
import { trenchId } from "./trench.js";
const tau = Math.PI * 2;
const byId = (id) => document.getElementById(id);
function surface(id, w, h) {
  const canvas = byId(id);
  canvas.width = w * 2;
  canvas.height = h * 2;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  return ctx;
}
function line(c, points, color = "white", width = 1.5) {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function disc(c, r, color) {
  c.beginPath();
  c.arc(0, 0, r, 0, tau);
  c.fillStyle = color;
  c.fill();
}
function label(c, text, x, y, size, color = "#f3f5ed") {
  c.font = "bold " + size + "px Arial,sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = color;
  c.fillText(text, x, y);
}
function rim(c) {
  const bevel = c.createLinearGradient(0, -78, 0, 78);
  ["#abb3b3", "#46515b", "#1c242c", "#060b10", "#67727a"].forEach((v, i) =>
    bevel.addColorStop(i / 4, v),
  );
  disc(c, 79, "#10151b");
  disc(c, 77, bevel);
  disc(c, 72, "#090e14");
  disc(c, 69, "#444d54");
  disc(c, 68, "#141c24");
}
function dial(c, value, max, unit, alt) {
  rim(c);
  const start = -Math.PI * 0.78,
    span = Math.PI * 1.56;
  const count = alt ? 8 : 7;
  for (let i = 0; i <= count * 5; i++) {
    const a = start + (span * i) / (count * 5);
    const x = Math.sin(a),
      y = -Math.cos(a),
      major = i % 5 === 0;
    line(
      c,
      [
        [x * 64, y * 64],
        [x * (major ? 54 : 59), y * (major ? 54 : 59)],
      ],
      major ? "#fffdf2" : "#b2c2c5",
      major ? 2.5 : 1.2,
    );
    if (major)
      label(
        c,
        Math.round(((i / 5) * max) / count / (alt ? 1000 : 1)),
        x * 45,
        y * 45,
        13,
      );
  }
  label(c, alt ? "×1000" : "AIR", 0, -21, 12, "#a5bcc8");
  c.save();
  c.rotate(start + Math.min(1, value / max) * span);
  c.shadowColor = "#000";
  c.shadowBlur = 4;
  c.fillStyle = "#fffbed";
  c.beginPath();
  c.moveTo(-3, 12);
  c.lineTo(-1.4, -59);
  c.lineTo(1.4, -59);
  c.lineTo(3, 12);
  c.fill();
  line(
    c,
    [
      [0, -45],
      [0, -61],
    ],
    "#ff762c",
    3,
  );
  c.restore();
  disc(c, 7, "#090d12");
  disc(c, 4, "#bdc9ce");
  c.fillStyle = "#05090d";
  c.fillRect(-31, 16, 62, 24);
  label(c, Math.round(value).toString(), 0, 29, 20);
  label(c, unit, 0, 51, 11, "#f6c17d");
}
function horizon(c, bank, pitch) {
  rim(c);
  c.save();
  c.beginPath();
  c.arc(0, 0, 66, 0, tau);
  c.clip();
  c.rotate(bank);
  c.save();
  c.translate(0, pitch * 78);
  c.fillStyle = "#3887b6";
  c.fillRect(-100, -250, 200, 250);
  c.fillStyle = "#895736";
  c.fillRect(-100, 0, 200, 250);
  line(
    c,
    [
      [-100, 0],
      [100, 0],
    ],
    "#fff",
    2,
  );
  for (let i = -14; i <= 14; i++) {
    if (!i) continue;
    const y = ((i * Math.PI) / 36) * 78,
      w = i % 2 ? 9 : 19;
    line(
      c,
      [
        [-w, y],
        [w, y],
      ],
      "#fff",
      1.3,
    );
    if (!(i % 2)) label(c, Math.abs(i * 5), -30, y, 9);
  }
  c.restore();
  for (let deg of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
    c.save();
    c.rotate((deg * Math.PI) / 180);
    line(
      c,
      [
        [0, -65],
        [0, deg % 30 ? -59 : -54],
      ],
      "#fff",
      2,
    );
    c.restore();
  }
  c.restore();
  const mark = [
    [-51, 0],
    [-26, 0],
    [-26, 8],
  ];
  for (let s of [-1, 1]) {
    const wing = mark.map(([x, y]) => [x * s, y]);
    line(c, wing, "#1c1b19", 7);
    line(c, wing, "#ffc34e", 4);
  }
  disc(c, 5, "#212121");
  disc(c, 3, "#ffc34e");
  line(
    c,
    [
      [-6, -45],
      [0, -51],
      [6, -45],
    ],
    "#ffc34e",
    4,
  );
}
// Cache a patch larger than the visible map. North corresponds to negative Z.
function terrainChart(height) {
  const tile = document.createElement("canvas");
  const n = 384,
    spacing = 10;
  tile.width = tile.height = n;
  const ctx = tile.getContext("2d"),
    img = ctx.createImageData(n, n);
  let cx, cz;
  function sample(x, z) {
    cx = Math.round(x / spacing) * spacing;
    cz = Math.round(z / spacing) * spacing;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const wx = cx + (i - n / 2) * spacing,
          wz = cz + (j - n / 2) * spacing;
        const h = height(wx, wz),
          slope = h - height(wx - 20, wz - 20);
        const contour =
          Math.floor(h / 200) !== Math.floor(height(wx - 6, wz - 6) / 200);
        const shade =
          Math.max(-32, Math.min(36, slope * 0.92)) + (contour ? 21 : 0);
        const light = Math.max(0, Math.min(1, (h - 850) / 3800));
        const k = (j * n + i) * 4;
        img.data[k] = 18 + light * 118 + shade;
        img.data[k + 1] = 56 + light * 91 + shade;
        img.data[k + 2] = 61 + light * 98 + shade;
        if (height.region === canyonId) {
          const water = h <= riverLevel + 2;
          img.data[k] = water ? 23 : 86 + light * 260 + shade;
          img.data[k + 1] = water ? 151 : 45 + light * 150 + shade;
          img.data[k + 2] = water ? 167 : 40 + light * 85 + shade;
        } else if (height.region === trenchId) {
          const lane = h < 3500;
          img.data[k] = lane ? 20 : 60;
          img.data[k + 1] = lane ? 96 : 51;
          img.data[k + 2] = lane ? 130 : 86;
        }
        img.data[k + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
  }
  return (c, pos, reset) => {
    if (
      reset ||
      cx === undefined ||
      Math.abs(cx - pos.x) > 630 ||
      Math.abs(cz - pos.z) > 630
    )
      sample(pos.x, pos.z);
    c.drawImage(
      tile,
      72 + (pos.x - cx) / spacing,
      72 + (pos.z - cz) / spacing,
      240,
      240,
      0,
      0,
      240,
      240,
    );
  };
}
export function instruments(height, prefix = "") {
  const gauges = surface(prefix + "gauges", 484, 160),
    map = surface(prefix + "chart", 240, 240),
    terrain = terrainChart(height);
  const path = [];
  let last = -1;
  function reset() {
    last = -1;
    path.length = 0;
  }
  function update(
    time,
    pos,
    speed,
    vy,
    heading,
    bank,
    course,
    mode,
    passes,
    sites,
    opponent,
    boosts = [],
  ) {
    if (time - last < 1 / 30) return;
    const fresh = last < 0;
    last = time;
    gauges.clearRect(0, 0, 484, 160);
    const air = Math.hypot(speed, vy) * 3.6;
    for (let i = 0; i < 3; i++) {
      gauges.save();
      gauges.translate(80 + 162 * i, 80);
      if (i === 0)
        dial(
          gauges,
          air,
          mode === 2 || air > 350 ? 700 : mode === 0 || air > 140 ? 350 : 140,
          "KM/H",
          false,
        );
      if (i === 1) horizon(gauges, bank, Math.atan2(vy, speed));
      if (i === 2) dial(gauges, pos.y, 8000, "ALT · M", true);
      gauges.restore();
    }
    const clearance = Math.max(0, Math.round(pos.y - height(pos.x, pos.z)));
    byId(prefix + "clearance").textContent =
      clearance.toLocaleString("en-US") + " m";
    byId(prefix + "clearance").style.color = clearance < 100 ? "#ffac66" : "";
    byId(prefix + "vertical").textContent =
      (vy > 0 ? "+" : "") + vy.toFixed(1) + " m/s";
    terrain(map, pos, fresh);
    const px = (x) => 120 + (x - pos.x) / 10,
      py = (z) => 120 + (z - pos.z) / 10;
    if (height.region === 5) plotForks(map, px, py, course, pos);
    const tail = path.at(-1);
    if (!tail || Math.hypot(tail.x - pos.x, tail.z - pos.z) > 20)
      path.push({ x: pos.x, z: pos.z });
    if (path.length > 140) path.shift();
    map.save();
    map.setLineDash([4, 4]);
    line(
      map,
      path.map((p) => [px(p.x), py(p.z)]),
      "#9be8ff",
      2.5,
    );
    map.restore();
    // Indicate the closest remaining ring even when it is outside the map.
    let nearest = null,
      range = Infinity;
    for (const g of course) {
      if (g.userData.hit) continue;
      const d = Math.hypot(g.position.x - pos.x, g.position.z - pos.z);
      if (d < range) {
        range = d;
        nearest = g;
      }
    }
    if (nearest && height.region === 5) nearest = targetRing(nearest, course);
    if (nearest) {
      const dx = px(nearest.position.x) - 120,
        dy = py(nearest.position.z) - 120;
      const scale = Math.min(1, 105 / Math.max(1, Math.abs(dx), Math.abs(dy)));
      map.save();
      map.translate(120 + dx * scale, 120 + dy * scale);
      map.beginPath();
      map.arc(0, 0, 9, 0, tau);
      map.strokeStyle = "#fff8d8";
      map.lineWidth = 2;
      map.stroke();
      if (scale < 1) disc(map, 6, "#ff7825");
      map.restore();
    }
    for (const g of course) {
      if (g.userData.hit) continue;
      const x = px(g.position.x),
        y = py(g.position.z);
      if (x < 0 || x > 240 || y < 0 || y > 240) continue;
      map.beginPath();
      map.arc(x, y, 5, 0, tau);
      map.strokeStyle = "#38230d";
      map.lineWidth = 5;
      map.stroke();
      map.strokeStyle = g.userData.bonus ? "#ffe14c" : "#ff903b";
      map.lineWidth = 3;
      map.stroke();
    }
    map.save();
    for (const pass of passes) {
      const x = px(pass.x),
        y = py(pass.z);
      if (pass.done || x < 0 || x > 240 || y < 0 || y > 240) continue;
      for (const [c, w] of [
        ["#0a1e27", 5],
        ["#62f4ff", 2.5],
      ]) {
        line(
          map,
          [
            [x - 10, y + 6],
            [x - 10, y - 2],
            [x - 5, y - 9],
            [x + 5, y - 9],
            [x + 10, y - 2],
            [x + 10, y + 6],
          ],
          c,
          w,
        );
      }
    }
    for (const boost of boosts) {
      if (boost.blocked || boost.used) continue;
      const x = px(boost.position.x),
        y = py(boost.position.z);
      if (x < 0 || x > 240 || y < 0 || y > 240) continue;
      map.save();
      map.translate(x, y);
      disc(map, 10, "#321550");
      disc(map, 8.5, "#a349ff");
      for (const h of [-3, 2])
        line(
          map,
          [
            [-4, h + 2],
            [0, h - 1],
            [4, h + 2],
          ],
          "#fff",
          2.4,
        );
      map.restore();
    }
    const markers = sites.map((s) => {
      const dx = px(s.x) - 120,
        dy = py(s.z) - 120;
      const scale = Math.min(1, 103 / Math.max(1, Math.abs(dx), Math.abs(dy)));

      return { x: dx * scale, y: dy * scale };
    });
    // Separate distant strips that project to the same map edge.
    if (markers.length === 2) {
      const [a, b] = markers;
      if (Math.abs(a.x - b.x) < 22 && Math.abs(a.y - b.y) < 32) {
        const mid = Math.max(-91, Math.min(91, (a.x + b.x) / 2));
        const side = sites[0].x < sites[1].x ? -1 : 1;
        a.x = mid + 12 * side;
        b.x = mid - 12 * side;
      }
    }
    markers.forEach(({ x, y }, i) => {
      map.save();
      map.translate(120 + x, 120 + y);
      map.fillStyle = "#092e28";
      map.fillRect(-10, -16, 20, 32);
      map.fillStyle = "#62ffb4";
      map.fillRect(-8, -14, 16, 28);
      label(map, String(i + 1), 0, 1, 14, "#07291f");
      map.restore();
    });
    if (opponent) {
      map.save();
      map.translate(px(opponent.x), py(opponent.z));
      disc(map, 7, "#142436");
      disc(map, 5, prefix === "p1" ? "#26d9ff" : "#ff7022");
      map.restore();
    }
    map.translate(120, 120);
    map.rotate(heading);
    map.beginPath();
    map.moveTo(0, -15);
    map.lineTo(10, 11);
    map.lineTo(0, 6);
    map.lineTo(-10, 11);
    map.closePath();
    map.fillStyle = "white";
    map.fill();
    map.strokeStyle = "#0b1d31";
    map.lineWidth = 2;
    map.stroke();
    map.restore();
    map.shadowColor = "#000";
    map.shadowBlur = 5;
    label(map, "N", 21, 19, 17);
    line(
      map,
      [
        [15, 38],
        [21, 26],
        [27, 38],
      ],
      "#fff",
      2.5,
    );
    line(map, [
      [15, 218],
      [15, 224],
      [65, 224],
      [65, 218],
    ]);
    label(map, "500 m", 40, 207, 14);
    const deg = ((Math.round((heading * 180) / Math.PI) % 360) + 360) % 360;
    label(map, String(deg).padStart(3, "0") + "°", 204, 21, 19);
    map.shadowBlur = 0;
  }
  return { reset, update };
}
