import { test } from "node:test";
import assert from "node:assert/strict";
import { createFinder, ROUNDS } from "../src/lib/finder";
import type { RunStats, Side } from "../src/lib/sens-stats";

/** A finished test whose flicks land `over` % past (+) or short of (−) the target. */
const run = (over = 0): RunStats => ({ shots: 12, hits: 12, times: [500], flicks: Array.from({ length: 12 }, () => ({ over, side: 0, corr: 0, dist: 20 })) });
/** Plays every round; `prefer` gets both sens values and returns the one that felt better. */
function play(prefer: (low: number, high: number) => number, sens = 1, over = (_: number) => 0) {
  let n = 0;
  const f = createFinder(() => [0.2, 0.5, 0.9, 0.4][n++ % 4]);
  f.begin(sens);
  while (f.phase !== "done") {
    f.complete("A", run(over(f.ab.A)));
    f.complete("B", run(over(f.ab.B)));
    const want = prefer(f.low, f.high);
    f.pick(f.ab.A === want ? "A" : "B");
  }
  return f;
}

test("starts at half and one and a half times the sens", () => {
  const f = createFinder(() => 0.9);
  f.begin(0.88);
  assert.deepEqual([f.low, f.high, f.round, f.phase], [0.44, 1.32, 1, "A"]);
  assert.deepEqual({ ...f.ab }, { A: 1.32, B: 0.44 });
});

test("always picking one side ends at that side of the range", () => {
  assert.equal(play((low) => low, 0.88).result, 0.44);
  assert.equal(play((_, high) => high, 0.88).result, 1.32);
});

test("closes in on the sens the player really prefers", () => {
  for (const ideal of [0.6, 0.95, 1.2, 1.45]) {
    const { result } = play((low, high) => (Math.abs(low - ideal) < Math.abs(high - ideal) ? low : high));
    assert.ok(Math.abs(result - ideal) <= 0.02, `${result} for ${ideal}`);
  }
});

test("takes 7 rounds, halving the range each time", () => {
  const f = play((low) => low);
  assert.equal(f.history.length, ROUNDS);
  assert.ok(Math.abs(f.high - f.low - 1 / 2 ** ROUNDS) < 1e-12);
});

test("ignores results and picks that come out of turn", () => {
  const f = createFinder(() => 0.1);
  f.begin(1);
  f.pick("A");
  f.complete("B", run());
  assert.deepEqual([f.phase, f.round], ["A", 1]);
});

test("replay keeps the sides and the targets", () => {
  const f = createFinder();
  f.begin(1);
  const before = { ab: { ...f.ab }, seed: f.seed };
  for (const s of ["A", "B"] as Side[]) f.complete(s, run());
  f.replay();
  assert.deepEqual({ phase: f.phase, ab: { ...f.ab }, seed: f.seed, stats: { ...f.stats } }, { phase: "A", ...before, stats: {} });
});

test("the flick match is where over / under crosses zero", () => {
  assert.equal(play((low, high) => (Math.abs(low - 1) < Math.abs(high - 1) ? low : high), 1, (s) => (s - 0.9) * 40).flickMatch, 0.9);
  assert.equal(play((low) => low).flickMatch, null); // no trend, no answer
});
