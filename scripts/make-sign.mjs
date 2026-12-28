/**
 * Draws the wooden shop sign that hangs from the roof in the background art,
 * once for each picture (placed by src/components/scene/Scene.astro). Run by hand
 * after changing anything below:  node scripts/make-sign.mjs
 *
 * Each is built to fit one spot in its picture, in art pixels:
 *  - It hangs from the beam at the end of the roof and lies in the same plane,
 *    so it tilts up to the right with that beam (less so further down, nearer
 *    eye level). Its thickness runs down to the right, along the roof's edge.
 *  - The wood has the post's colors, and its edge catches the red light on the
 *    right, like the post and the hanging ornament.
 *  - Wide: it stays clear of the ornament and the sword hilts. A drifting petal in
 *    the art sits right behind it; the end of its trail is painted over with sky.
 *  - Tall: there is only room where the ornament hangs, so it covers that.
 *
 * The letters are drawn by hand, so a new name needs its own: add any missing
 * ones to LETTERS and update NAME.
 */
import sharp from "sharp";
import { SIGN_BOX } from "../src/lib/art.mjs";

const NAME = "metron1x";
const RED_FROM = 6; // "1x" is red, as in the wordmark
const LETTERS = {
  m: ["##########.", "###########", "###.###.###", "###.###.###", "###.###.###", "###.###.###", "###.###.###", "###.###.###"],
  e: [".#######.", "#########", "###...###", "#########", "#########", "###......", "########.", ".#######."],
  t: ["..###...", "..###...", "########", "########", "..###...", "..###...", "..###...", "..######", "...#####"],
  r: ["###.####", "########", "#####...", "###.....", "###.....", "###.....", "###.....", "###....."],
  o: [".#######.", "#########", "###...###", "###...###", "###...###", "###...###", "#########", ".#######."],
  n: ["########.", "#########", "###...###", "###...###", "###...###", "###...###", "###...###", "###...###"],
  1: [".####", "#####", "#####", "..###", "..###", "..###", "..###", "..###", "..###"],
  x: ["###...###", "####.####", ".#######.", "..#####..", "..#####..", ".#######.", "####.####", "###...###"],
};

/**
 * board: its front: left edge, width, and its height at that left edge
 * depth: the board's thickness, away from the viewer
 * ropes: x, and the underside of the beam there
 * cell: art pixels per letter pixel
 */
const SIGNS = [
  {
    art: "src/assets/desktop_version.png", out: "src/assets/sign.png", box: SIGN_BOX.wide,
    board: { left: 627, width: 68, top: 424, bottom: 690 }, depth: { x: 8, y: 4 },
    ropes: [{ x: 642, beam: 395 }, { x: 678, beam: 390 }], cell: 3, petal: true,
  },
  {
    art: "src/assets/mobile_version.png", out: "src/assets/sign-tall.png", box: SIGN_BOX.tall,
    board: { left: 318, width: 78, top: 1612, bottom: 1948 }, depth: { x: 9, y: 5 },
    ropes: [{ x: 332, beam: 1586 }, { x: 382, beam: 1573 }], cell: 4, petal: false,
  },
];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Same number for the same input, so the signs are identical on every run. */
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

for (const { art: ART, out: OUT, box: BOX, board: BOARD, depth: DEPTH, ropes: ROPES, cell: CELL, petal } of SIGNS) {
  /* How far the front moves up per pixel to the right: the beam's tilt at the top, flatter below. */
  const TILT = 0.125;
  const FLATTER = 0.035 / (BOARD.bottom - BOARD.top); // per pixel down
  /** Where a point of the front, straight on, ends up in the art... */
  const front = (x, y) => Math.round(y - (x - BOARD.left) * (TILT - (y - BOARD.top) * FLATTER));
  /** ...and the other way round, so the board can be filled without holes. */
  const straight = (x, y) => {
    const u = x - BOARD.left;
    return Math.round((y + u * (TILT + BOARD.top * FLATTER)) / (1 + u * FLATTER));
  };

  const art = await sharp(ART).extract(BOX).removeAlpha().raw().toBuffer();
  const px = Buffer.alloc(BOX.width * BOX.height * 4);
  const dot = (x, y, color) => {
    const [i, j] = [x - BOX.left, y - BOX.top];
    if (i >= 0 && j >= 0 && i < BOX.width && j < BOX.height) px.set([...color, 255], (j * BOX.width + i) * 4);
  };
  /* ---------- sky over the end of the petal's trail ---------- */
  if (petal) {
    const at = (x, y) => [...art.subarray(((y - BOX.top) * BOX.width + x - BOX.left) * 3).subarray(0, 3)];
    const pink = (x, y) => at(x, y)[0] > 36;
    for (let y = 604; y < 646; y++) {
      const sky = [];
      for (let x = 696; x < 760; x++) if (!pink(x, y)) sky.push(at(x, y));
      const median = [0, 1, 2].map((k) => sky.map((c) => c[k]).sort((a, b) => a - b)[sky.length >> 1]);
      for (let x = 690; x < 756; x++) {
        let near = false;
        for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) near ||= x + i < 760 && pink(x + i, y + j);
        if (near) dot(x, y, median);
      }
    }
  }

  /* ---------- letters: which points of the board (from its top left corner) are painted, and how ---------- */
  const H = BOARD.bottom - BOARD.top + 1;
  const paint = new Map();
  {
    const letters = [...NAME].map((l) => LETTERS[l]);
    const used = letters.reduce((sum, rows) => sum + rows.length, 0) * CELL;
    const gap = Math.floor((H - 26 - used) / (letters.length - 1)); // 13 for the rail at each end
    if (gap < 4) throw new Error(`"${NAME}" is too long for the sign`);
    let top = Math.round((H - used - gap * (letters.length - 1)) / 2);
    letters.forEach((rows, k) => {
      const width = rows[0].length * CELL;
      const left = Math.round((BOARD.width - width) / 2);
      const [face, low] = k < RED_FROM ? ["#f8dfb8", "#dcae88"] : ["#ff4030", "#cf2420"];
      for (let v = 0; v < rows.length * CELL; v++) {
        for (let u = 0; u < width; u++) {
          const on = (y) => rows[Math.floor(y / CELL)]?.[Math.floor(u / CELL)] === "#";
          if (on(v)) paint.set((top + v) * BOARD.width + left + u, rgb(on(v + 1) ? face : low));
        }
      }
      top += rows.length * CELL + gap;
    });
  }

  /* ---------- board ---------- */
  const INK = rgb("#0c0408");
  const right = BOARD.left + BOARD.width - 1;

  /** The front, straight on: u, v from its top left corner. */
  const wood = (u, v) => {
    if (u < 2 || u >= BOARD.width - 2 || v < 2 || v >= H - 2) return INK;
    // rails across the top and bottom, lit along their lower edge like the roof beams
    const rail = v < 10 ? v - 2 : v >= H - 10 ? v - (H - 10) : -1;
    if (rail >= 0) return rgb(rail === 7 ? "#0c0408" : rail >= 5 ? (hash((u >> 3) + v) < 0.2 ? "#a12d1e" : "#d8401f") : "#4a2229");
    const color = paint.get(v * BOARD.width + u);
    if (color) return color;
    const plank = hash(u >> 2); // grain runs down the board
    const streak = hash((u >> 1) * 31 + Math.floor((v + plank * 60) / 22)) < 0.16;
    const shade = Math.min(1, 0.6 + v / 90); // darker under the roof
    return rgb(streak ? "#1c0a12" : plank < 0.3 ? "#2a1019" : plank < 0.75 ? "#32161f" : "#3a1a22").map((c) => Math.round(c * shade));
  };

  // thickness first, from the far side forward: the edge facing the moon, and the underside
  for (let d = DEPTH.x; d >= 1; d--) {
    const dy = Math.round((d / DEPTH.x) * DEPTH.y);
    for (let x = BOARD.left; x <= right; x++) for (let j = 0; j < 2; j++) dot(x + d, front(x, BOARD.bottom) + dy - j, d === DEPTH.x ? INK : rgb("#6b1c17"));
    for (let y = front(right, BOARD.top); y <= front(right, BOARD.bottom); y++) {
      const worn = hash((y >> 2) + 40) < 0.18;
      dot(right + d, y + dy, d === DEPTH.x ? rgb("#4e1217") : d <= 2 ? INK : rgb(worn ? "#a11e15" : d >= 6 ? "#ee391a" : "#c42c18"));
    }
  }
  for (let x = BOARD.left; x <= right; x++) {
    for (let y = front(x, BOARD.top); y <= front(x, BOARD.bottom); y++) {
      dot(x, y, wood(x - BOARD.left, Math.min(H - 1, Math.max(0, straight(x, y) - BOARD.top))));
    }
  }

  /* ---------- ropes: tied under the beam, down to an iron ring on the top rail ---------- */
  /** A small block, lit on its right side */
  const block = (x, y, height, color) => {
    for (let j = 0; j < height; j++) for (let i = -5; i <= 5; i++) dot(x + i, y + j, Math.abs(i) === 5 || j === 0 || j === height - 1 ? INK : rgb(i >= 3 ? "#ee391a" : color));
  };
  for (const { x, beam } of ROPES) {
    const end = front(x, BOARD.top) + 6;
    for (let y = beam; y <= end; y++) {
      const twist = (y >> 1) % 3 === 0;
      for (let i = -3; i <= 3; i++) dot(x + i, y, Math.abs(i) === 3 ? INK : rgb(i === 2 ? "#d8401f" : twist ? "#3b1218" : i === 1 ? "#a14a2c" : "#6e2c22"));
    }
    block(x, beam, 7, "#5a2620");
    block(x, end - 3, 6, "#241c26");
  }

  await sharp(px, { raw: { width: BOX.width, height: BOX.height, channels: 4 } }).png().toFile(OUT);
  console.log(`✓ ${OUT}`);
}
