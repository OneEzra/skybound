import * as T from "three";
import { glide } from "./alps.js";

export const factoryStart = 5250;
const steel = 0x304057,
  iron = 0x152435,
  rust = 0xb64122,
  amber = 0xffb735,
  lamp = 0xffecab,
  cyan = 0x43ffe8,
  zinc = 0x8898a1;

// Longitudinal members follow the same grade as the flight path.
export function factory(parent, box, inlet, outlet, roadCenter) {
  const start = factoryStart;
  function run(x, h, w, height, a, b, color, solid = false) {
    const d = (a + b) / 2;
    box(x, glide(d) + h, d, w, height, b - a, color, solid, 0, true);
  }
  function sign(text, x, h, d, width, height, color) {
    if (typeof document === "undefined") return;
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 160;
    const c = canvas.getContext("2d");
    c.fillStyle = "#101e2b";
    c.fillRect(0, 0, 1024, 160);
    c.fillStyle = color;
    c.font = "900 120px sans-serif";
    c.textAlign = "center";
    c.fillText(text, 512, 124, 970);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const label = new T.Mesh(
      new T.PlaneGeometry(width, height),
      new T.MeshBasicMaterial({ map }),
    );
    label.material.addEventListener("dispose", () => map.dispose());
    label.position.set(x, glide(d) + h, -d);
    parent.add(label);
  }

  run(0, 117, 416, 6, start, outlet, steel, true);
  run(0, -58, 410, 6, start, inlet, iron, true);
  for (const side of [-1, 1]) {
    run(side * 205, 20, 6, 202, start, outlet, steel, true);
    run(side * 183, 30, 36, 166, start, inlet, iron, true);
    run(side * 140, 96, 5, 9, start, inlet, amber, true);
    for (const x of [35, 101]) {
      run(side * x, -54.8, 1, 0.3, start, inlet, amber);
      run(side * x, 111, 3, 3, start, inlet, lamp);
    }
  }
  // Main intake, striped jambs and the clerestory across the front.
  const y = glide(start);
  box(0, y + 93, start, 416, 46, 6, rust, true);
  // The highway deck is 73 m below the flight line, under the production floor.
  box(0, y - 49.5, start, 416, 23, 6, steel, true);
  for (const side of [-1, 1]) {
    const edge = roadCenter + side * 17;
    box(
      (edge + side * 208) / 2,
      y - 71.5,
      start,
      208 - side * edge,
      21,
      6,
      steel,
      true,
    );
    box(edge, y - 67, start - 4, 1.6, 14, 3, zinc, true);
    for (let j = 0; j < 6; j++)
      box(edge, y - 72 + j * 2, start - 5.6, 1.6, 2, 0.4, j % 2 ? amber : iron);
    const lane = roadCenter + side * 8;
    box(lane, y - 60, start - 4, 16, 2, 3, zinc);
    box(lane, y - 60, start - 5.6, 13, 0.5, 0.4, side > 0 ? cyan : rust);
    sign(
      side > 0 ? "INBOUND" : "EXIT",
      lane,
      -56.5,
      start - 5,
      14,
      3,
      "#ffce68",
    );
  }
  for (const side of [-1, 1]) {
    box(side * 136, y + 16, start, 144, 108, 6, steel, true);
    for (let i = 0; i < 8; i++) {
      const x = side * (80 + i * 16);
      box(x, y + 17, start - 4, 2, 102, 3, iron);
      for (let k = 0; k < 3; k++)
        box(
          x + side * 7,
          y + 20 + k * 13,
          start - 3.5,
          11,
          9,
          1,
          (k + i) % 4 ? 0x498396 : lamp,
        );
    }
    for (let j = 0; j < 12; j++)
      box(side * 68, y - 33 + 9 * j, start - 4, 8, 9, 3, j % 2 ? iron : amber);
    box(side * 63, y + 16, start - 4, 1.5, 108, 2, cyan);
    // A single pair of tall exhaust stacks identifies the building from town.
    for (let j = 0; j < 9; j++)
      box(
        side * 156,
        y + 116 + 16 * j,
        start + 95,
        25,
        16,
        25,
        j % 2 ? rust : zinc,
        true,
      );
    box(side * 156, y + 246, start + 95, 28, 5, 28, iron, true);
    box(side * 156, y + 250, start + 95, 4, 4, 4, 0xff3924);
  }
  box(0, y + 70, start - 4, 128, 2, 3, cyan);
  sign("MERIDIAN WORKS", 0, 92, start - 5, 178, 30, "#ffce68");

  // Repeated steel roof trusses, windows and suspended crane rails.
  for (let d = start + 35; d < inlet; d += 90) {
    const y = glide(d);
    box(0, y + 100, d, 406, 7, 7, steel, true);
    box(0, y + 96, d, 290, 1, 2, amber);
    for (const side of [-1, 1]) {
      box(side * 158, y + 22, d, 9, 154, 10, steel, true);
      box(side * 151, y + 78, d, 6, 65, 5, steel, false, side * 0.78);
      for (let k = 0; k < 6; k++)
        box(
          side * 164,
          y + 74,
          d + 12 * k - 30,
          2,
          21,
          10,
          k % 3 ? 0x5eb9ce : lamp,
        );
      box(side * 104, y + 93, d, 36, 2, 5, lamp);
    }
  }
  // Furnaces and service platforms flank a continuous casting line.
  for (const side of [-1, 1]) {
    run(side * 137, -15, 43, 5, start + 12, inlet - 120, steel, true);
    run(side * 117, -9, 1, 2, start + 12, inlet - 120, amber);
    run(side * 132, -49, 36, 8, start + 12, inlet - 120, rust, true);
    run(side * 132, -44.5, 24, 1, start + 12, inlet - 120, amber);
    for (let d = start + 90; d < inlet - 160; d += 180) {
      const y = glide(d),
        x = side * 141;
      box(x, y + 7, d, 38, 103, 49, rust, true);
      for (let j = 0; j < 5; j++)
        box(x, y - 32 + j * 21, d, 42, 3, 53, steel, true);
      for (let j = 0; j < 7; j++)
        box(
          x - side * 19,
          y + 6,
          d + 5 * j - 15,
          2,
          25,
          3,
          j % 2 ? amber : lamp,
        );
      box(x, y + 65, d, 17, 30, 17, zinc, true);
      box(x, y + 80, d, 24, 4, 24, iron, true);
      box(x, y + 96, d, 13, 30, 13, rust, true);
      for (let j = 0; j < 5; j++)
        box(side * 116, glide(d + j * 12) - 11, d + j * 12, 1, 8, 1, amber);
    }
  }
  for (const d of [5480, 5890, 6320, 6700]) {
    const y = glide(d);
    box(0, y + 87, d, 294, 9, 14, amber, true);
    for (let j = -14; j <= 14; j++)
      box(j * 10, y + 87, d - 7.2, 4, 10, 0.6, iron, false, -0.52);
    box(0, y + 81, d, 110, 1.4, 6, lamp);
  }
  // The sewer runs below the last production floor. Only the two bores
  // remain open through the foundation.
  run(0, 45, 410, 6, inlet, outlet, steel, true);
  for (const d of [inlet, outlet]) {
    box(0, glide(d) + 81, d, 410, 66, 4, iron, true);
    for (let j = -9; j <= 9; j++)
      box(j * 21, glide(d) + 99, d, 17, 15, 6, j % 3 ? 0x477d91 : lamp);
  }
  sign("DRAINAGE", 95, 68, inlet - 5, 111, 20, "#ffce68");
}
