/**
 * The sensitivity finder's rules (the "Perfect Sensitivity Approach"), without
 * any page or timing: 7 blind A/B rounds between a low and a high sens. The one
 * you prefer keeps its side, and the range halves every round.
 *
 * Order: begin() → complete("A") → complete("B") → pick() → … → phase "done".
 * replay() goes back to the start of the round being chosen; reset() to idle.
 */
import { flickMatch, summarise, MIN_FLICKS, type FlickPoint, type RunStats, type Side } from "./sens-stats";

export const ROUNDS = 7;
/** Targets per test. */
export const TARGETS = 12;

export type Phase = "idle" | "A" | "B" | "choose" | "done";

export interface Round {
  round: number;
  A: number;
  B: number;
  picked: Side;
}

/** `random` gives 0–1, like Math.random: which side is lower, and each round's target seed. */
export function createFinder(random: () => number = Math.random) {
  let phase: Phase = "idle";
  let low = 0;
  let high = 0;
  let round = 0;
  let seed = 1;
  let ab: Record<Side, number> = { A: 0, B: 0 };
  let stats: Partial<Record<Side, RunStats>> = {};
  let history: Round[] = [];
  let flickLog: FlickPoint[] = []; // every finished test's average over / under

  function newRound() {
    // which of A/B is the lower sens is random each round (blind test)
    ab = random() < 0.5 ? { A: low, B: high } : { A: high, B: low };
    seed = (random() * 2 ** 31) | 0;
    stats = {};
    phase = "A";
  }

  return {
    get phase() { return phase; },
    get round() { return round; },
    /** The range still in play. */
    get low() { return low; },
    get high() { return high; },
    /** The sens behind each side this round. */
    get ab(): Readonly<Record<Side, number>> { return ab; },
    /** Same for both sides of a round, so they get identical targets. */
    get seed() { return seed; },
    get stats(): Readonly<Partial<Record<Side, RunStats>>> { return stats; },
    get history(): readonly Round[] { return history; },
    get flickLog(): readonly FlickPoint[] { return flickLog; },
    /** The answer so far: the middle of the range, 2 decimals. */
    get result() { return Math.round(((low + high) / 2) * 100) / 100; },
    /** The sens where first flicks would land on target, or null without enough data. */
    get flickMatch() { return flickMatch(flickLog); },

    /** Starts round 1 at half and one and a half times `sens`. */
    begin(sens: number) {
      low = sens * 0.5;
      high = sens * 1.5;
      round = 1;
      history = [];
      flickLog = [];
      newRound();
    },
    /** A side's test is finished: on to B, or to the choice. */
    complete(side: Side, s: RunStats) {
      if (phase !== side) return;
      stats[side] = s;
      phase = side === "A" ? "B" : "choose";
    },
    /** The side that felt better. Sets up the next round, or ends the finder. */
    pick(side: Side) {
      if (phase !== "choose") return;
      history.push({ round, A: ab.A, B: ab.B, picked: side });
      for (const s of ["A", "B"] as const) {
        const st = stats[s];
        if (st && st.flicks.length >= MIN_FLICKS) flickLog.push({ sens: ab[s], over: summarise(st).overMean });
      }
      const mid = (low + high) / 2;
      if (ab[side] === low) high = mid;
      else low = mid;
      round++;
      if (round > ROUNDS) phase = "done";
      else newRound();
    },
    /** Shoot this round again, same sides and targets. */
    replay() {
      if (phase !== "choose") return;
      stats = {};
      phase = "A";
    },
    reset() {
      phase = "idle";
      history = [];
    },
  };
}
