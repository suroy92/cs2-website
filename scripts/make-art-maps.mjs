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

/** Everything below is in art pixels. The value of a [y, value] outline at a height, straight lines in between. */
const at = (points, y) => {
  const i = points.findIndex(([py]) => py >= y);
  if (i === 0) return points[0][1];
  if (i < 0) return points.at(-1)[1];
  const [a, b] = [points[i - 1], points[i]];
  return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]);
};
const inside = (x, y, poly) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};

/* ---------- the two waterfalls: top (pink), lower down (blue), foam and stream ---------- */
/**
 * left / right: edges of the falls. lanes: streaks side by side. streaks: how many follow each other down.
 * foam: polygon at the foot, rippling outward from `foot`.
 */
function waterfall(name, box, { left, right, lanes, streaks, foam, foot }) {
  const top = left[0][0];
  const bottom = left.at(-1)[0];
  layer(name, box, (bx, by, { r, b, light }) => {
    const x = bx + box.left;
    const y = by + box.top;
    if (b < 135 || light < 66 || b < r) return 0; // rock, gap, bush or blossom
    const l = at(left, y);
    const rt = at(right, y);
    if (y >= top && y < bottom && x >= l && x <= rt) {
      // lanes follow the curve of the falls; each has its own start and streak length
      const lane = Math.floor(((x - l) / (rt - l)) * lanes);
      const fall = (y - top) / (bottom - top);
      // square root: streaks stretch (and so speed up) on the way down
      const run = Math.sqrt(fall + 0.06) * (streaks + Math.round(hash(lane + 50) * 2) * 0.5) * N;
      const blue = fall > 0.3 + hash(lane + 90) * 0.22;
      return 1 + (blue ? N : 0) + wrap(run + hash(lane) * N);
    }
    if (!inside(x, y, foam)) return 0;
    // outward from the foot of the falls, in broken-up ripples
    const d = Math.hypot((x - foot[0]) * 0.8, (y - foot[1]) * 1.5);
    return 1 + 2 * N + wrap(d * 0.6 + hash((x >> 2) + (y >> 1) * 61) * 5);
  });
}
waterfall("falls", { left: 2268, top: 936, width: 184, height: 232 }, {
  left: [[938, 2376], [950, 2370], [980, 2357], [1000, 2351], [1030, 2345], [1060, 2341], [1090, 2335], [1135, 2330]],
  right: [[938, 2449], [950, 2446], [980, 2437], [1000, 2431], [1030, 2426], [1060, 2421], [1090, 2418], [1135, 2410]],
  lanes: 30,
  streaks: 2.6,
  foam: [[2330, 1128], [2392, 1128], [2370, 1146], [2384, 1160], [2360, 1166], [2268, 1166], [2268, 1138], [2300, 1126]],
  foot: [2352, 1134],
});
waterfall("fallsLow", { left: 1976, top: 1150, width: 124, height: 82 }, {
  left: [[1152, 2034], [1165, 2027], [1180, 2024], [1207, 2019]],
  right: [[1152, 2100], [1160, 2080], [1180, 2074], [1207, 2063]],
  lanes: 20,
  streaks: 1.1,
  foam: [[2016, 1206], [2064, 1206], [2062, 1216], [2040, 1229], [1976, 1229], [1976, 1218]],
  foot: [2042, 1206],
});

/* ---------- lake: the reflections of the city lights ---------- */
/** [from x, to x, from y, to y]: open water, clear of the shore, the cliff and the blossoms */
const WATER = [
  [1560, 1600, 1184, 1230], [1600, 1640, 1184, 1250], [1640, 1672, 1184, 1220], [1672, 1696, 1184, 1248],
  [1696, 1724, 1186, 1214], [1724, 1760, 1198, 1234], [1760, 1795, 1200, 1230], [1795, 1845, 1200, 1272],
  [1845, 1925, 1203, 1244], [1925, 1975, 1208, 1246], [2075, 2125, 1244, 1385], [2135, 2186, 1247, 1338],
];
const LAKE = { left: 1560, top: 1184, width: 626, height: 202 };
layer("lake", LAKE, (x, y, { r, g, b, light }) => {
  const ax = x + LAKE.left;
  const ay = y + LAKE.top;
  if (!WATER.some(([x1, x2, y1, y2]) => ax >= x1 && ax < x2 && ay >= y1 && ay < y2)) return 0;
  // bands drift towards the viewer; neighboring streaks and rows are out of step
  const band = wrap(Math.sqrt(y + 6) * 4.5 + hash(ax >> 5) * N + hash((ay >> 2) + 300) * 5);
  // on the left the water itself is pink: only the bright lights on it glitter (second ramp)
  if (ax < 1700) return g > 105 && r > 200 ? 1 + N + band : 0;
  return r < 95 || r < b * 0.8 || light < 50 ? 0 : 1 + band; // 0: plain water
});

/* ---------- steam over the ramen: two wisps ---------- */
/** The dark gap between the wisps: [y, x] */
const GAP = [[1126, 871], [1140, 861], [1152, 860], [1165, 870], [1175, 880], [1185, 880], [1195, 873], [1210, 875]];
const STEAM = { left: 842, top: 1126, width: 62, height: 84 };
layer("steam", STEAM, (x, y, { r, g, b, light }) => {
  if (light < 70 || r <= b || r - b > 75 || r < g * 1.15) return 0; // rock, or the rim of the bowl
  // the right wisp runs half a turn behind the left one
  return 1 + wrap(-y * 0.36 + (x + STEAM.left > at(GAP, y + STEAM.top) ? N / 2 : 0));
});

/* ---------- lanterns: slot = how brightly the pixel is lit, one ramp per lantern ---------- */
const LANTERNS = [
  { cx: 326, cy: 376, rx: 42, ry: 78 },
  { cx: 447, cy: 432, rx: 41, ry: 71 },
];
const LANTERN_BOX = { left: 282, top: 296, width: 210, height: 210 };
layer("lanterns", LANTERN_BOX, (x, y, { r, light }) => {
  const i = LANTERNS.findIndex(({ cx, cy, rx, ry }) => ((x + LANTERN_BOX.left - cx) / rx) ** 4 + ((y + LANTERN_BOX.top - cy) / ry) ** 4 <= 1);
  if (i < 0 || r < 170) return 0; // caps and ribs
  return 1 + i * N + Math.max(0, Math.min(N - 1, Math.floor(((light - 60) / 180) * N)));
});

/* ---------- the big star: slot = distance from the middle ---------- */
const STAR = { cx: 2382, cy: 105, reach: 38, sky: 15 };
layer("star", { left: STAR.cx - STAR.reach, top: STAR.cy - STAR.reach, width: STAR.reach * 2 + 1, height: STAR.reach * 2 + 1 }, (x, y, { light }) => {
  const dx = Math.abs(x - STAR.reach);
  const dy = Math.abs(y - STAR.reach);
  const d = Math.hypot(dx, dy);
  if (d < 5 || (Math.min(dx, dy) > 3 && d >= 9) || light < STAR.sky + 6) return 0; // the core always shines
  return 1 + Math.min(N - 1, Math.floor(((d - 5) / (STAR.reach - 5)) * N));
});

/* ---------- single lights (small stars, windows, antenna tips): one slot per light ---------- */
const lightAt = (x, y) => {
  const i = (y * W + x) * 3;
  return 0.3 * art[i] + 0.59 * art[i + 1] + 0.11 * art[i + 2];
};
/** Every separate bright spot in a box: its pixels, middle and brightest value. */
function spots({ left, top, width, height }, min) {
  const seen = new Set();
  const found = [];
  const bright = (x, y) => x >= left && x < left + width && y >= top && y < top + height && lightAt(x, y) >= min;
  for (let y = top; y < top + height; y++) {
    for (let x = left; x < left + width; x++) {
      if (seen.has(y * W + x) || !bright(x, y)) continue;
      const todo = [[x, y]];
      const pixels = [];
      seen.add(y * W + x);
      while (todo.length) {
        const [px, py] = todo.pop();
        pixels.push([px, py]);
        for (const [nx, ny] of [[px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]]) {
          if (seen.has(ny * W + nx) || !bright(nx, ny)) continue;
          seen.add(ny * W + nx);
          todo.push([nx, ny]);
        }
      }
      const mid = (k) => Math.round(pixels.reduce((sum, p) => sum + p[k], 0) / pixels.length);
      found.push({ pixels, x: mid(0), y: mid(1), peak: Math.max(...pixels.map((p) => lightAt(...p))) });
    }
  }
  return found;
}
/** Slots for a list of lights, first light first. Takes in the soft edge around each one too. */
function lights(name, box, list, edge) {
  const slots = new Map();
  list.forEach(({ pixels }, k) => {
    for (const [x, y] of pixels) for (let j = -edge; j <= edge; j++) for (let i = -edge; i <= edge; i++) slots.set((y + j) * W + x + i, k + 1);
  });
  layer(name, box, (x, y) => slots.get((y + box.top) * W + x + box.left) ?? 0);
  console.log(`  ${list.length} lights`);
}

/* small stars: bright ones in clear sky, well apart, top to bottom (LivingArt matches the sky's color by that order) */
function stars(name, box, count) {
  const clear = ({ x, y }) => {
    for (let a = 0; a < 24; a++) {
      const i = (Math.round(y + 9 * Math.sin((a * Math.PI) / 12)) * W + Math.round(x + 9 * Math.cos((a * Math.PI) / 12))) * 3;
      if (art[i] > 34 || lightAt((i / 3) % W, Math.floor(i / 3 / W)) > 34) return false;
    }
    return true;
  };
  const picked = [];
  const candidates = spots(box, 90).filter((s) => s.pixels.length >= 6 && s.pixels.length <= 40 && s.peak > 205 && clear(s));
  for (const s of candidates.sort((a, b) => hash(a.x + a.y * 3) - hash(b.x + b.y * 3))) {
    if (picked.length < count && picked.every((p) => Math.hypot(p.x - s.x, p.y - s.y) > 60)) picked.push(s);
  }
  lights(name, box, picked.sort((a, b) => a.y - b.y), 2);
}
// below the nav links, so nothing flickers behind text, and left and right of the moon
stars("starsRight", { left: 1550, top: 128, width: 860, height: 330 }, 2 * N);
stars("starsLeft", { left: 810, top: 195, width: 200, height: 260 }, N / 2);

/* windows on the dark sides of the towers: every one that is not joined to its neighbors is a candidate */
const TOWERS = [
  [1630, 940, 18, 52], [1655, 916, 42, 74], [1743, 914, 15, 44], [1824, 874, 17, 60],
  [1882, 904, 26, 82], [1932, 908, 34, 78], [1970, 862, 27, 124],
].map(([left, top, width, height]) => ({ left, top, width, height }));
const windows = TOWERS.flatMap((box) => spots(box, 105)).filter((w) => w.pixels.length >= 6 && w.pixels.length <= 45);
lights(
  "windows",
  { left: 1620, top: 855, width: 385, height: 140 },
  windows.sort((a, b) => hash(a.x * 7 + a.y) - hash(b.x * 7 + b.y)).slice(0, 2 * N),
  1,
);

/* warning lights: the tip of the red tower, then the tips of the two tall antennas */
const TIPS = [[1489, 790, 13, 11], [1941, 762, 11, 9], [1978, 748, 12, 11]];
lights(
  "beacons",
  { left: 1485, top: 744, width: 510, height: 114 },
  // only the red of the light, not the sky around it
  TIPS.map(([left, top, width, height]) => ({ pixels: spots({ left, top, width, height }, 62).flatMap((s) => s.pixels).filter(([x, y]) => art[(y * W + x) * 3] > 110) })),
  1,
);

writeFileSync(OUT, JSON.stringify({ art: [W, H], layers }) + "\n");
