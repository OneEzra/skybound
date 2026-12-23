import { routeX, bonusRings, forks } from "./port.js";
export let planMask = 0;
export function updateMask(m) {
  planMask = m;
}
export const isSide = (i) => !!(planMask & (1 << i));
export function targetRing(y, v) {
  const chosen = bonusRings.find(
    (b) =>
      v[b.index] === y && isSide(forks.findIndex((f) => f.rings.includes(b.d))),
  );
  return chosen?.ring || y;
}
export function plotForks(ctx, px, pz, course, pos) {
  ctx.save();
  const lo = Math.max(0, -pos.z - 1200),
    hi = Math.min(11249, -pos.z + 1200);
  function draw(start, end, side, lit) {
    if (start >= end) return;
    ctx.beginPath();
    for (let d = start; d < end; d += 16)
      ctx.lineTo(px(routeX(d, side)), pz(-d));
    ctx.lineTo(px(routeX(end, side)), pz(-end));
    ctx.strokeStyle = side ? "#39ffe1" : "#ff9548";
    ctx.lineWidth = lit ? 4 : 2;
    ctx.globalAlpha = lit ? 0.98 : 0.6;
    ctx.setLineDash(lit ? [] : [4, 4]);
    ctx.stroke();
  }
  let cursor = lo;
  forks.forEach((f, i) => {
    const a = Math.max(lo, f.range[0]),
      b = Math.min(hi, f.range[3]);
    if (b <= a) return;
    draw(cursor, a, false, true);
    draw(a, b, !isSide(i), false);
    draw(a, b, isSide(i), true);
    cursor = b;
  });
  draw(cursor, hi, false, true);
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);
  for (const b of bonusRings) {
    if (course[b.index].userData.hit || b.d < lo || b.d > hi) continue;
    const x = px(b.ring.position.x),
      y = pz(-b.d);
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fillStyle = "#052e38";
    ctx.fill();
    ctx.strokeStyle = "#46ffe0";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}
