/**
 * Prepares derived images. Runs automatically
 * before `dev`, `build` and `check` (and manually via `npm run images`).
 *
 *  - public/apple-touch-icon.png from favicon.svg
 *  - A 4x close-up of the center of every screenshot in src/assets/crosshair-bg/
 *    → src/assets/generated/crosshair-zoom/ (the crosshair preview's zoom panel).
 *    Lanczos + sharpening: much cleaner than letting the browser enlarge them.
 */
import sharp from "sharp";
import { mkdirSync, statSync, existsSync, readdirSync } from "node:fs";
import { CROSSHAIR_ZOOM as ZOOM } from "../src/lib/art.mjs";

const OUT = "src/assets/generated";

mkdirSync(OUT, { recursive: true });

const icon = "public/apple-touch-icon.png";
const favicon = "public/favicon.svg";
if (!existsSync(icon) || statSync(icon).mtimeMs <= statSync(favicon).mtimeMs) {
  await sharp(favicon, { density: 300 })
    .resize(180, 180, { fit: "contain", background: "#0a0b22" })
    .flatten({ background: "#0a0b22" })
    .png()
    .toFile(icon);
  console.log(`✓ ${icon}`);
}

/* ---------- crosshair close-ups ---------- */
const MAPS = "src/assets/crosshair-bg";
const ZOOM_OUT = `${OUT}/crosshair-zoom`;
const CROP = { width: 240, height: 200 }; // screenshot pixels around the center

mkdirSync(ZOOM_OUT, { recursive: true });
for (const file of readdirSync(MAPS).filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f))) {
  const src = `${MAPS}/${file}`;
  const out = `${ZOOM_OUT}/${file.replace(/\.\w+$/, "").toLowerCase()}.webp`;
  if (existsSync(out) && statSync(out).mtimeMs > statSync(src).mtimeMs && statSync(out).mtimeMs > statSync(new URL(import.meta.url)).mtimeMs) continue;
  const { width: w, height: h } = await sharp(src).metadata();
  const crop = await sharp(src)
    .extract({ left: Math.round((w - CROP.width) / 2), top: Math.round((h - CROP.height) / 2), ...CROP })
    .png()
    .toBuffer();
  await sharp(crop)
    .resize(CROP.width * ZOOM, CROP.height * ZOOM, { kernel: "lanczos3" })
    .sharpen({ sigma: 1.8, m1: 0.6, m2: 2.2 })
    .webp({ quality: 86 })
    .toFile(out);
  console.log(`✓ ${out}`);
}
