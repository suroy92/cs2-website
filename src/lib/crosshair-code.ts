/**
 * Makes the CS2 crosshair share code ("CS" + 44 characters) from the crosshair
 * values, so profile.ts only holds the numbers and the code always matches them.
 *
 * The format (since CS2's 30 September 2026 update) is 32 bytes, read as one big
 * number and written in base 57, lowest digit first:
 *   0      checksum: sum of the other bytes, mod 256
 *   1      version (1)
 *   2–3    screen height the pixel values are for (CS2 rescales them on others)
 *   4      style · 32 follow recoil · 64 center dot · 128 T-style
 *   5–8    red, green, blue, alpha
 *   9–12   outline red, green, blue, alpha
 *   13     thickness · 64 outline
 *   14–15  gap (signed)
 *   16     length
 *   17     dynamic spread limit
 *   18–21  split settings of the dynamic styles
 *   22     sniper scope dot scale
 * Sniper width isn't part of a share code.
 */
const ALPHABET = "ABCDEFGHJKLMNOPQRSTUVWXYZabcdefhijkmnopqrstuvwxyz23456789";
const BYTES = 32;
const DIGITS = 44;

export interface CodeValues {
  style: number;
  length: number;
  thickness: number;
  gap: number;
  outline: boolean;
  dot: boolean;
  tStyle: boolean;
  followRecoil: boolean;
  /** "#RRGGBB" */
  color: string;
  alpha: number;
  /** vertical in-game resolution */
  screenHeight: number;
}

const inRange = (v: number, min: number, max: number) => Number.isInteger(v) && v >= min && v <= max;

/** The share code, or null when a value is one CS2 can't store (no wrong code is ever offered). */
export function crosshairShareCode(x: CodeValues): string | null {
  const rgb = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(x.color.trim())?.slice(1).map((h) => parseInt(h, 16));
  if (
    !rgb ||
    !inRange(x.style, 0, 9) ||
    !inRange(x.length, 0, 255) ||
    !inRange(x.thickness, 0, 32) ||
    !inRange(x.gap, -3840, 3840) ||
    !inRange(x.alpha, 0, 255) ||
    !inRange(x.screenHeight, 1, 65535)
  ) {
    console.warn("[crosshair] A value in profile.ts is outside what CS2 allows, so there is no crosshair code to copy.");
    return null;
  }

  const b = new Uint8Array(BYTES);
  const view = new DataView(b.buffer);
  b[1] = 1;
  view.setUint16(2, x.screenHeight, true);
  b[4] = x.style | (x.followRecoil ? 32 : 0) | (x.dot ? 64 : 0) | (x.tStyle ? 128 : 0);
  b.set([...rgb, x.alpha], 5);
  b.set([0, 0, 0, 255], 9); // black outline
  b[13] = x.thickness | (x.outline ? 64 : 0);
  view.setInt16(14, x.gap, true);
  b[16] = x.length;
  // CS2's defaults for what profile.ts doesn't hold
  b[17] = 255; // no limit on dynamic spread
  view.setUint32(18, 3 | (0 << 7) | (70 << 14) | (100 << 21), true); // split distance 3, inner alpha 0, outer alpha 1, ratio 1
  b[22] = 90; // scope dot at 100%
  b[0] = b.reduce((sum, v) => sum + v, 0) % 256;

  let n = b.reduce((acc, v) => acc * 256n + BigInt(v), 0n);
  let out = "";
  for (let i = 0; i < DIGITS; i++) {
    out += ALPHABET[Number(n % 57n)];
    n /= 57n;
  }
  return `CS${out}`;
}
