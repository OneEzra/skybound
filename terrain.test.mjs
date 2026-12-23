import { railway, railStart, railEnd } from "./alps.js";
import { onStrip } from "./landing.js";
import { world } from "./world.js";
import { wildlife } from "./wildlife.js";
import * as T from "three";
import assert from "node:assert/strict";
const scene = new T.Scene(),
  terrain = world(scene),
  habitat = new T.Scene(),
  fauna = wildlife(habitat, terrain.height);
for (let id = 0; id < 3; id++) {
  terrain.generate(id);
  if (id === 0) {
    for (const d of [railStart, railEnd]) {
      const p = railway(d);
      for (const dx of [-10, 0, 10])
        for (const dz of [-10, 0, 10])
          assert.ok(
            terrain.height(p.x + dx, p.z + dz) > p.y + 7,
            "exposed train at " + d,
          );
    }
  }
  if (id === 1 || id === 2) {
    let rockShadows = 0,
      firShadows = 0;
    scene.traverse((mesh) => {
      if (mesh.isInstancedMesh && mesh.castShadow) firShadows++;
      if (mesh.material?.defines?.ALPINE !== id) return;
      assert.equal(
        mesh.material.uniforms.snowline.value,
        id === 1 ? 3600 : 2310,
      );
      if (mesh.castShadow) rockShadows++;
    });
    assert.equal(rockShadows, terrain.passes.length);
    assert.ok(firShadows > 0);
    assert.ok(
      terrain.passes.every((p) => ["arch", "cleft", "tunnel"].includes(p.kind)),
      "artificial mountain obstacle",
    );
  }
  fauna.clear(id);
  const sightings = {};
  let count = 0;
  for (const pass of terrain.passes) {
    for (let dz = -pass.depth * 1.25; dz <= pass.depth * 1.25; dz += 1) {
      const p = new T.Vector3(
        pass.x + dz * pass.shear,
        pass.y + dz * 0.22,
        pass.z + dz,
      );
      assert.ok(
        !pass.solid(p) && p.y > terrain.height(p.x, p.z) + 4,
        "blocked " + pass.kind + " in " + id,
      );
    }
    // Rock passes have walls and (except clefts) a roof. Rail crossings and
    // landmark gates are open-sided: only their flight path is checked above.
    if (!["arch", "cleft", "tunnel"].includes(pass.kind)) {
      count++;
      continue;
    }
    for (let s of [-1, 1])
      assert.ok(
        pass.solid(
          new T.Vector3(pass.x + s * pass.width * 1.65, pass.y, pass.z),
        ),
      );
    assert.equal(
      pass.solid(new T.Vector3(pass.x, pass.y + pass.width * 1.38, pass.z)),
      pass.kind !== "cleft",
      "rock roof " + id + " " + pass.x,
    );
    count++;
  }
  for (let d = 100; d <= 5300; d += 80) {
    const x = 500 * Math.sin(-d / 1100);
    const p = new T.Vector3(x, terrain.height(x, -d) + 22, -d);
    fauna.update(p, d / 12);
    for (const group of habitat.children)
      for (const o of group.children) {
        if (!o.visible) continue;
        sightings[o.name] = (sightings[o.name] || 0) + 1;
        assert.ok(
          Math.abs(o.position.y - terrain.height(o.position.x, o.position.z)) <
            0.01,
        );
      }
  }
  for (const site of terrain.sites) {
    let nearby = 0;
    for (let dz = -230; dz <= 230; dz += 46) {
      fauna.update(new T.Vector3(site.x, site.y + 35, site.z + dz), 0);
      for (const group of habitat.children)
        for (const o of group.children) {
          const { x, z, y } = o.position;
          assert.ok(!onStrip(x, z, site, 8), "animal in runway buffer");
          if (o.visible && onStrip(x, z, site, 55)) nearby++;
          assert.ok(Math.abs(y - terrain.height(x, z)) < 0.01);
          if (o.visible) assert.ok(o.scale.x <= o.userData.size * 1.161);
        }
    }
    assert.ok(nearby, "no sightings near runway");
  }
  console.log(id, count, sightings);
  assert.equal(Object.keys(sightings).length, 4);
}
