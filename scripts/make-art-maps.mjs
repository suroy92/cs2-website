/**
 * Builds the color-cycling maps for the desktop background art (drawn by
 * src/components/LivingArt.astro). Run by hand after changing the art or the
 * numbers below:  node scripts/make-art-maps.mjs
 *
 * Each moving part of the scene is a layer: a box of art pixels in which every
 * moving pixel gets a palette slot, and every other pixel gets 0 (left alone).
 * The page never moves a pixel; it only changes the color behind each slot.
 * Slots come in ramps of 16: 1-16 is the first ramp, 17-32 the second, and so on.
 */
import sharp from "sharp";
import { writeFileSync } from "node:fs";

const ART = "src/assets/desktop_version.png";
const OUT = "src/assets/generated/art-maps.json";
const N = 16; // slots per ramp

const { width: W, height: H } = await sharp(ART).metadata();
const art = await sharp(ART).removeAlpha().raw().toBuffer();

/** Same number for the same input, so the maps are identical on every run. */
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};
const wrap = (v) => ((Math.floor(v) % N) + N) % N;

const layers = {};
/**
 * slotAt gets each pixel's position in the box and its color, and returns its slot or 0.
 * Stored as [pixels skipped, slot] byte pairs, since most of a box is empty.
 */
function layer(name, box, slotAt) {
  const pairs = [];
  let count = 0;
  let gap = 0;
  for (let y = 0; y < box.height; y++) {
    for (let x = 0; x < box.width; x++) {
      const at = ((box.top + y) * W + box.left + x) * 3;
      const [r, g, b] = art.subarray(at, at + 3);
      const slot = slotAt(x, y, { r, g, b, light: 0.3 * r + 0.59 * g + 0.11 * b });
      if (slot) {
        pairs.push(gap, slot);
        gap = 0;
        count++;
      } else if (++gap === 256) {
        pairs.push(255, 0); // a long empty stretch: 255 skipped, then one empty pixel
        gap = 0;
      }
    }
  }
  layers[name] = { ...box, slots: Buffer.from(pairs).toString("base64") };
  console.log(`✓ ${name}: ${count} pixels`);
}

/* ---------- waterfall: upper falls (pink), lower falls (blue), foam and stream ---------- */
/** Edges of the falls: [y, left x, right x] */
const EDGES = [[17, 85, 123], [23, 81, 119], [40, 73, 112], [60, 68, 110], [90, 63, 105], [108, 60, 102], [119, 58, 98]];
/** Foam and stream below the falls, as a polygon */
const STREAM = [[44, 108], [58, 114], [98, 114], [104, 125], [80, 134], [62, 146], [50, 153], [0, 154], [0, 149], [22, 140], [22, 124]];
const TOP = EDGES[0][0];
const BOTTOM = EDGES.at(-1)[0];
const edgesAt = (y) => {
  const i = EDGES.findIndex(([ey]) => ey >= y);
  if (i <= 0) return EDGES[0].slice(1);
  const [a, b] = [EDGES[i - 1], EDGES[i]];
  const t = (y - a[0]) / (b[0] - a[0]);
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};
const inside = (x, y, poly) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};
layer("falls", { left: 1450, top: 670, width: 130, height: 156 }, (x, y, { r, b, light }) => {
  if (b < 135 || light < 66 || b < r) return 0; // rock, gap or blossom
  const [l, rt] = edgesAt(y);
  if (y >= TOP && y < BOTTOM && x >= l && x <= rt) {
    // lanes follow the curve of the falls; each has its own start and streak length
    const lane = Math.floor(((x - l) / (rt - l)) * 26);
    const fall = (y - TOP) / (BOTTOM - TOP);
    // square root: streaks stretch (and so speed up) on the way down
    const run = Math.sqrt(fall + 0.06) * (2.6 + Math.round(hash(lane + 50) * 2) * 0.5) * N;
    const blue = fall > 0.3 + hash(lane + 90) * 0.22;
    return 1 + (blue ? N : 0) + wrap(run + hash(lane) * N);
  }
  if (!inside(x, y, STREAM)) return 0;
  // outward from the foot of the falls, in broken-up ripples
  const d = Math.hypot((x - 76) * 0.8, (y - 114) * 1.5);
  return 1 + 2 * N + wrap(d * 0.9 + hash((x >> 2) + (y >> 1) * 61) * 5);
});

/* ---------- lake: the warm reflections of the city lights ---------- */
const LAKE = { left: 580, top: 812, width: 880, height: 122 };
layer("lake", LAKE, (x, y, { r, b, light }) => {
  const ax = x + LAKE.left;
  const ay = y + LAKE.top;
  if (r < 78 || r < b * 0.8 || light < 42) return 0; // plain water
  // the shore (it steps down to the right), the cliff, and the blossoms and petals over the water
  if (ay < (ax < 955 ? 815 : ax < 1175 ? 819 : 823)) return 0;
  if (ax < 606 && ay > 830) return 0;
  if (ax < 705 && ay > 853) return 0;
  if (ax < 800 && ay > 864) return 0;
  if (ax > 1268 && ay > 888) return 0;
  // calm water behind the scroll cue
  if (ax > 795 && ax < 905 && ay > 845) return 0;
  // bands drift towards the viewer; neighboring streaks and rows are out of step
  return 1 + wrap(Math.sqrt(y + 4) * 5.5 + hash(ax >> 4) * N + hash((ay >> 1) + 300) * 5);
});

/* ---------- steam over the ramen: two wisps ---------- */
/** The dark gap between the wisps: [y, x] */
const GAP = [[0, 18], [11, 18], [17, 13.7], [24, 10.6], [30, 12.6], [34, 18], [41, 22.8], [46, 19], [52, 17.6], [58, 17.6]];
const gapAt = (y) => {
  const i = Math.max(1, GAP.findIndex(([gy]) => gy >= y));
  const [a, b] = [GAP[i - 1], GAP[i]];
  return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]);
};
layer("steam", { left: 293, top: 782, width: 36, height: 58 }, (x, y, { r, g, b, light }) => {
  if (light < 52 || Math.abs(r - b) > 45 || r < g * 1.2) return 0; // rock, or the rim of the bowl
  if (y < 10 && (x < 20 || x > 27)) return 0; // petals on the ledge
  // the right wisp runs half a turn behind the left one
  return 1 + wrap(-y * 0.55 + (x > gapAt(y) ? N / 2 : 0));
});

/* ---------- lanterns: slot = how brightly the pixel is lit, one ramp per lantern ---------- */
const LANTERNS = [
  { cx: 81, cy: 451, rx: 25, ry: 40 },
  { cx: 129, cy: 497, rx: 20, ry: 31 },
];
const LANTERN_BOX = { left: 55, top: 410, width: 95, height: 119 };
layer("lanterns", LANTERN_BOX, (x, y, { r, light }) => {
  const i = LANTERNS.findIndex(({ cx, cy, rx, ry }) => ((x + LANTERN_BOX.left - cx) / rx) ** 4 + ((y + LANTERN_BOX.top - cy) / ry) ** 4 <= 1);
  if (i < 0 || r < 170) return 0; // caps and ribs
  return 1 + i * N + Math.max(0, Math.min(N - 1, Math.floor(((light - 60) / 180) * N)));
});

/* ---------- the two big stars: slot = distance from the middle, one ramp per star ---------- */
const STARS = [
  { name: "starLeft", cx: 655, cy: 87, sky: 7 },
  { name: "starRight", cx: 1507, cy: 296, sky: 17 },
];
for (const { name, cx, cy, sky } of STARS) {
  layer(name, { left: cx - 22, top: cy - 22, width: 45, height: 45 }, (x, y, { light }) => {
    const d = Math.hypot(x - 22, y - 22);
    const onArm = Math.min(Math.abs(x - 22), Math.abs(y - 22)) <= 2 || d < 7;
    if (d < 3 || !onArm || light < sky + 5) return 0; // the core always shines
    return 1 + Math.min(N - 1, Math.floor(((d - 3) / 19) * N));
  });
}

writeFileSync(OUT, JSON.stringify({ art: [W, H], layers }) + "\n");
