/**
 * Crosshair geometry, drawn by components/Crosshair.astro. Values are literal pixels:
 *   thickness → arm width
 *   length    → arm length
 *   gap       → empty space between each arm and the center
 *               (the center itself is a thickness × thickness square).
 *               With an odd thickness CS2 counts the center pixel as part of
 *               the gap, so the visible space is 1 px smaller: thickness 1 and
 *               gap 2 leaves 1 px on each side of the center pixel.
 */

/** The crosshair values the drawing needs, already checked by lib/content.ts. */
export interface CrosshairLook {
  length: number;
  thickness: number;
  gap: number;
  outline: boolean;
  outlineThickness?: number;
  dot: boolean;
  color: string;
  alpha: number;
  tStyle: boolean;
}

/** "#RRGGBB" (the # is optional) → [r, g, b] 0–255, or null if it isn't one. */
export function hexToRgb(hex: string): [number, number, number] | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const n = parseInt(match[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface CrosshairGeometry {
  /** side of the square viewBox: the crosshair's footprint plus a small margin, 1 unit = 1 pixel */
  size: number;
  /** the arms (and dot), in viewBox units */
  rects: Rect[];
  /** outline width in pixels, 0 when the outline is off */
  outline: number;
  /** 0–1, from the 0–255 alpha */
  opacity: number;
}

export function crosshairGeometry(x: CrosshairLook): CrosshairGeometry {
  const thickness = Math.max(1, x.thickness);
  const length = Math.max(0, x.length);
  const outline = x.outline ? Math.max(1, Math.round(x.outlineThickness ?? 1)) : 0;
  const half = thickness / 2;
  // distance from the center to where each arm starts
  const inner = half + Math.max(0, x.gap - (thickness % 2));
  const size = Math.max(10, Math.ceil(2 * (inner + length + outline)) + 6);
  const mid = size / 2;

  const rects: Rect[] = [];
  if (length > 0) {
    rects.push({ x: mid + inner, y: mid - half, w: length, h: thickness }); // right
    rects.push({ x: mid - inner - length, y: mid - half, w: length, h: thickness }); // left
    rects.push({ x: mid - half, y: mid + inner, w: thickness, h: length }); // bottom
    if (!x.tStyle) rects.push({ x: mid - half, y: mid - inner - length, w: thickness, h: length }); // top
  }
  if (x.dot) rects.push({ x: mid - half, y: mid - half, w: thickness, h: thickness });

  return { size, rects, outline, opacity: Math.min(1, Math.max(0, x.alpha / 255)) };
}
