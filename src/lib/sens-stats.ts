/**
 * Scoring for the sens tester (pages/sens.astro): the seeded target sequence,
 * the flick analysis (did the first flick overshoot or stop short?), per-run
 * summaries, the radar chart and the flick-match estimate. Pure functions, no
 * DOM or three.js, so they can be read and tested on their own.
 */
import { rad } from "./sens";

/** "1,234.5" (en-US, up to `d` decimals), or "–" for a non-number. */
export const fmt = (n: number, d = 2) =>
  Number.isFinite(n) ? n.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: 0 }) : "–";

const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

/** Small seeded PRNG, so A and B in a finder round get the identical target sequence. */
export function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- flick analysis: did the first flick overshoot or stop short? ---------- */

/** Aim path for the current target: start aim, offset to the target centre (degrees), samples [t, yaw, pitch, …]. */
export interface Track {
  t0: number;
  y0: number;
  p0: number;
  dx: number;
  dy: number;
  s: number[];
}

export interface Flick {
  over: number; // where the first flick stopped, along the line to the target: +8 = 8% past it, −7 = 7% short
  side: number; // sideways drift at that point, % of the flick distance
  corr: number; // aim movement after the flick until the hit, % of the flick distance
  dist: number; // flick distance, degrees
}

const MIN_FLICK = 2; // degrees: anything smaller is too short to read over / under
const SPEED_WINDOW = 16; // ms: speeds are measured over this window (smooths 1000 Hz+ mice)
const STOP_GAP = 50; // ms without any movement = the hand stopped

/**
 * Splits the path into the first fast flick and the fix-ups after it: the flick
 * ends at the first point after peak speed where the speed falls below 15% of
 * the peak, the aim starts moving back, or the mouse goes still.
 */
export function analyseFlick(tr: Track): Flick | null {
  const L = Math.hypot(tr.dx, tr.dy);
  if (L < MIN_FLICK || tr.s.length < 6) return null;
  const t = [tr.t0], a = [0], q = [0]; // time, fraction along the line, sideways (deg)
  for (let i = 0; i < tr.s.length; i += 3) {
    const ux = tr.s[i + 1] - tr.y0, uy = tr.s[i + 2] - tr.p0;
    t.push(tr.s[i]);
    a.push((ux * tr.dx + uy * tr.dy) / (L * L));
    q.push((ux * tr.dy - uy * tr.dx) / L);
  }
  const n = t.length;
  const v = new Array<number>(n).fill(0); // speed, deg/s
  const va = new Array<number>(n).fill(0); // speed towards the target, deg/s
  for (let i = 1, j = 0; i < n; i++) {
    while (j < i - 1 && t[i] - t[j + 1] >= SPEED_WINDOW) j++;
    const dt = (t[i] - t[j]) / 1000;
    if (dt <= 0) continue;
    va[i] = ((a[i] - a[j]) * L) / dt;
    v[i] = Math.hypot((a[i] - a[j]) * L, q[i] - q[j]) / dt;
  }
  // The FIRST fast movement is the flick, even when a fix-up after a big undershoot is faster:
  // the first point above 30% of the top speed, then on up to that movement's own peak.
  let top = 0;
  for (let i = 1; i < n; i++) top = Math.max(top, v[i]);
  if (top < 20) return null; // a slow drag, not a flick
  let peak = 1;
  while (peak < n - 1 && v[peak] < top * 0.3) peak++;
  while (peak < n - 1 && v[peak + 1] >= v[peak] && t[peak + 1] - t[peak] <= STOP_GAP) peak++;
  let end = n - 1;
  for (let i = peak + 1; i < n; i++) {
    if (t[i] - t[i - 1] > STOP_GAP) { end = i - 1; break; }
    if (v[i] < v[peak] * 0.15 || va[i] <= 0) { end = i; break; }
  }
  // the furthest point reached during the flick is where it landed
  let land = peak;
  for (let i = peak; i <= end; i++) if (a[i] > a[land]) land = i;
  let after = 0;
  for (let i = land + 1; i < n; i++) after += Math.hypot((a[i] - a[i - 1]) * L, q[i] - q[i - 1]);
  return {
    over: Math.max(-100, Math.min(100, (a[land] - 1) * 100)),
    side: (Math.abs(q[land]) / L) * 100,
    corr: (after / L) * 100,
    dist: L,
  };
}

/* ---------- runs ---------- */

export interface RunStats {
  shots: number;
  hits: number;
  times: number[];
  flicks: Flick[];
}

/** "9 hits · 75% accuracy · 0.84 s per target" */
export const statLine = (s: RunStats) =>
  `${s.hits} hits · ${s.shots ? Math.round((s.hits / s.shots) * 100) : 0}% accuracy · ${fmt(avg(s.times) / 1000, 2)} s per target`;

export interface Summary {
  n: number; // flicks measured
  overMean: number;
  overSd: number;
  absMean: number;
  side: number;
  corr: number;
  time: number; // s per target
  hitRate: number; // 0–1
}

export function summarise(s: RunStats): Summary {
  const f = s.flicks;
  const overs = f.map((x) => x.over);
  const mean = avg(overs);
  return {
    n: f.length,
    overMean: mean,
    overSd: Math.sqrt(avg(overs.map((o) => (o - mean) ** 2))),
    absMean: avg(overs.map(Math.abs)),
    side: avg(f.map((x) => x.side)),
    corr: avg(f.map((x) => x.corr)),
    time: avg(s.times) / 1000,
    hitRate: s.shots ? s.hits / s.shots : 0,
  };
}

/* ---------- radar chart: 6 scores, 0–100, further out = better ---------- */

export type Side = "A" | "B";

/** Fewer measured flicks than this: the flick axes read 0 and over / under isn't reported. */
export const MIN_FLICKS = 3;

/** 100 at `good`, 0 at `bad`, straight line between. */
const score = (v: number, good: number, bad: number) => Math.round(100 * Math.max(0, Math.min(1, (v - bad) / (good - bad))));
const AXES: { label: string; score: (m: Summary) => number; detail: (m: Summary) => string; flick?: boolean }[] = [
  { label: "Flick accuracy", flick: true, score: (m) => score(m.absMean, 0, 30), detail: (m) => `first flick lands ${fmt(m.absMean, 1)}% off target on average` },
  { label: "Consistency", flick: true, score: (m) => score(m.overSd, 0, 25), detail: (m) => `±${fmt(m.overSd, 1)}% spread from flick to flick` },
  { label: "Straightness", flick: true, score: (m) => score(m.side, 0, 15), detail: (m) => `drifts ${fmt(m.side, 1)}% to the side` },
  { label: "Smoothness", flick: true, score: (m) => score(m.corr, 0, 60), detail: (m) => `${fmt(m.corr, 0)}% extra movement to finish` },
  { label: "Speed", score: (m) => score(m.time, 0.35, 1.5), detail: (m) => `${fmt(m.time, 2)} s per target` },
  { label: "Hit rate", score: (m) => score(m.hitRate, 1, 0.4), detail: (m) => `${Math.round(m.hitRate * 100)}% of shots hit` },
];
const scoresOf = (m: Summary) => AXES.map((ax) => (ax.flick && m.n < MIN_FLICKS ? 0 : ax.score(m)));

/** SVG markup (plus a legend) for one side's scores, with the other side as a ghost outline. */
export function radarSvg(own: Side, sums: Partial<Record<Side, Summary>>) {
  const other: Side = own === "A" ? "B" : "A";
  const mine = sums[own];
  if (!mine) return "";
  const W = 330, H = 218, cx = 165, cy = 107, R = 78;
  const ang = (k: number) => rad(-90 + (360 / AXES.length) * k);
  const pt = (k: number, v: number) => [cx + ((R * v) / 100) * Math.cos(ang(k)), cy + ((R * v) / 100) * Math.sin(ang(k))];
  const poly = (vals: number[]) => vals.map((v, k) => pt(k, Math.max(v, 2)).map((n) => n.toFixed(1)).join(",")).join(" ");
  const col = (s: Side) => `var(--c-${s})`;

  let g = "";
  for (const lvl of [25, 50, 75, 100]) g += `<polygon class="rd-ring${lvl === 100 ? " rd-ring--outer" : ""}" points="${poly(AXES.map(() => lvl))}"/>`;
  AXES.forEach((ax, k) => {
    const [x, y] = pt(k, 100);
    g += `<line class="rd-ring" x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`;
    const c = Math.cos(ang(k)), s = Math.sin(ang(k));
    const [lx, ly] = [cx + (R + 10) * c, cy + (R + 10) * s];
    const anchor = c > 0.3 ? "start" : c < -0.3 ? "end" : "middle";
    const dy = s < -0.5 ? -3 : s > 0.5 ? 11 : 4;
    g += `<text class="rd-label" x="${lx.toFixed(1)}" y="${(ly + dy).toFixed(1)}" text-anchor="${anchor}">${ax.label}</text>`;
  });
  const theirs = sums[other];
  if (theirs) g += `<polygon class="rd-ghost" stroke="${col(other)}" points="${poly(scoresOf(theirs))}"/>`;
  const vals = scoresOf(mine);
  g += `<polygon class="rd-own" fill="${col(own)}" stroke="${col(own)}" points="${poly(vals)}"/>`;
  vals.forEach((v, k) => {
    const [x, y] = pt(k, Math.max(v, 2));
    const ax = AXES[k];
    const why = ax.flick && mine.n < MIN_FLICKS ? "not enough flicks measured" : ax.detail(mine);
    g += `<circle class="rd-dot" fill="${col(own)}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5"/>`;
    g += `<circle class="rd-hit" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="12"><title>Sens ${own} · ${ax.label}: ${v}/100 (${why})</title></circle>`;
  });
  const desc = AXES.map((ax, k) => `${ax.label} ${vals[k]}`).join(", ");
  const legend = `<p class="rd-legend"><span><i style="--c:${col(own)}"></i>Sens ${own}</span>${
    theirs ? `<span><i class="is-ghost" style="--c:${col(other)}"></i>Sens ${other}</span>` : ""
  }</p>`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Sens ${own} scores out of 100: ${desc}">${g}</svg>${legend}`;
}

/** "Flicks overshoot by 8% on average": the direction the radar can't show. */
export function flickLine(m: Summary) {
  if (m.n < MIN_FLICKS) return "Not enough flicks to read over / under.";
  const pct = Math.abs(m.overMean);
  if (pct < 3) return `Flicks land <b>on target</b> on average (${m.n} measured)`;
  return `Flicks <b>${m.overMean > 0 ? "overshoot" : "stop short"} by ${fmt(pct, 0)}%</b> on average (${m.n} measured)`;
}

/* ---------- flick-match estimate ---------- */

/** One finished test: its sens and its average over / under (%). */
export interface FlickPoint {
  sens: number;
  over: number;
}

/**
 * Fit a line through (sens, average over/under) for every test and find where
 * it crosses 0 (flicks land on target). Only answers when higher sens really did
 * overshoot more, and the answer is inside the tested range.
 */
export function flickMatch(pts: readonly FlickPoint[]): number | null {
  if (pts.length < 6) return null;
  const mx = avg(pts.map((p) => p.sens)), my = avg(pts.map((p) => p.over));
  let sxx = 0, sxy = 0;
  for (const p of pts) { sxx += (p.sens - mx) ** 2; sxy += (p.sens - mx) * (p.over - my); }
  if (sxx <= 0) return null;
  const b = sxy / sxx;
  if (b <= 0) return null;
  const s0 = mx - my / b;
  const lo = Math.min(...pts.map((p) => p.sens)), hi = Math.max(...pts.map((p) => p.sens));
  return s0 >= lo && s0 <= hi ? Math.round(s0 * 100) / 100 : null;
}
