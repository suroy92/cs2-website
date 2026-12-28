import { test } from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import { ELEV_MAX, ELEV_MIN, EYE, ROOM_HEIGHT, isHit, placeTarget, screenDirection } from "../src/lib/targets";
import { mulberry32 } from "../src/lib/sens-stats";
import { VFOV, deg, rad } from "../src/lib/sens";

const views = [-89, -40, -5, 0, 12, 60, 89].flatMap((pitch) => [0, 137, -725].flatMap((yaw) => [4 / 3, 16 / 9].map((aspect) => ({ pitch, yaw, aspect, vfov: VFOV }))));
const camera = (v: (typeof views)[number]) => {
  const c = new PerspectiveCamera(v.vfov, v.aspect, 0.05, 200);
  c.rotation.order = "YXZ";
  c.rotation.set(rad(v.pitch), rad(-v.yaw), 0);
  c.updateMatrixWorld();
  return c;
};

test("screen directions match the three.js camera that draws the room", () => {
  for (const v of views) {
    for (const [x, y] of [[0, 0], [0.7, -0.3], [-0.85, 0.85]]) {
      const want = new Vector3(x, y, 0.5).unproject(camera(v)).normalize();
      const got = screenDirection(x, y, v);
      assert.ok(want.distanceTo(new Vector3(got.x, got.y, got.z)) < 1e-6);
    }
  }
});

test("targets are on screen, inside the room, and hit when aimed at", () => {
  const rand = mulberry32(7);
  for (const v of views) {
    const cam = camera(v);
    for (let i = 0; i < 100; i++) {
      const t = placeTarget(rand, v);
      const s = new Vector3(t.x, t.y, t.z).project(cam);
      assert.ok(Math.abs(s.x) <= 0.8501 && Math.abs(s.y) <= 0.8501 && s.z < 1, "on screen");
      assert.ok(t.y - t.r >= -EYE && t.y + t.r <= ROOM_HEIGHT - EYE, "clear of floor and ceiling");
      const centre = { yaw: v.yaw + t.dYaw, pitch: v.pitch + t.dPitch };
      assert.ok(isHit(t, centre));
      const edge = deg(Math.asin(t.r / Math.hypot(t.x, t.y, t.z)));
      assert.ok(isHit(t, { ...centre, pitch: centre.pitch + edge * 0.99 }));
      assert.ok(!isHit(t, { ...centre, pitch: centre.pitch + edge * 1.01 }));
    }
  }
});

test("looking level, targets stay near eye height", () => {
  const rand = mulberry32(3);
  for (let i = 0; i < 500; i++) {
    const { dPitch } = placeTarget(rand, { yaw: 0, pitch: 0, vfov: VFOV, aspect: 5 / 4 });
    assert.ok(dPitch >= ELEV_MIN - 1e-6 && dPitch <= ELEV_MAX + 1e-6);
  }
});

test("the same seed gives the same targets", () => {
  const five = () => { const r = mulberry32(42); return Array.from({ length: 5 }, () => placeTarget(r, views[0])); };
  assert.deepEqual(five(), five());
});
