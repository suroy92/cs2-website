import { test } from "node:test";
import assert from "node:assert/strict";
import { calibrate } from "../src/lib/calibration";

const base = { sumX: 3937, sumY: 0, cm: 10, dpi: 1000, dpr: 1, raw: true };

test("counts as expected: confirmed, nothing corrected", () => {
  const v = calibrate(base);
  assert.equal(v.correction, 1);
  assert.match(v.message, /1-to-1 confirmed/);
});
test("counts multiplied by the display scaling: corrected", () => {
  const v = calibrate({ ...base, sumX: -3937 * 1.5, dpr: 1.5 });
  assert.equal(v.correction, 1 / 1.5);
  assert.match(v.message, /Fixed/);
});
test("a mouse that is off its rated DPI is left alone", () => {
  const v = calibrate({ ...base, sumX: 4724, raw: false });
  assert.equal(v.correction, 1);
  assert.match(v.message, /\+20\.0% from what 1000 DPI predicts.*Enhance pointer precision/);
});
test("too little movement says nothing about the mouse", () => assert.equal(calibrate({ ...base, sumX: 100 }).correction, null));
test("mentions a slanted slide", () => assert.match(calibrate({ ...base, sumY: 900 }).message, /drifted/));
