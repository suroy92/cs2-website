/** The sens tester's ruler test: does the browser report real mouse counts? Pure, no DOM. */

export interface Measurement {
  /** counts the browser reported, sideways and up / down */
  sumX: number;
  sumY: number;
  /** the distance the mouse was moved */
  cm: number;
  dpi: number;
  /** devicePixelRatio: some browsers multiply mouse movement by it */
  dpr: number;
  /** raw input was confirmed for this test */
  raw: boolean;
}

export interface Verdict {
  /** what to multiply counts by from now on (1 = nothing), or null when the test says nothing */
  correction: number | null;
  /** the result as HTML */
  message: string;
}

const int = (n: number) => n.toLocaleString("en-US");

export function calibrate({ sumX, sumY, cm, dpi, dpr, raw }: Measurement): Verdict {
  const measured = Math.abs(sumX);
  const expected = (dpi * cm) / 2.54;
  if (measured < expected * 0.2) return { correction: null, message: "Too little movement to measure. Try again and slide the full distance." };

  const ratio = measured / expected;
  const drift = Math.abs(sumY) / measured;
  const off = (ratio - 1) * 100;
  const pct = `${off >= 0.05 ? "+" : off <= -0.05 ? "−" : ""}${Math.abs(off).toFixed(1)}%`;
  const realDpi = Math.round((measured * 2.54) / cm);
  let correction = 1;
  let message: string;
  if (Math.abs(ratio - 1) <= 0.05) {
    message = `<b>1-to-1 confirmed.</b> ${int(measured)} counts over ${cm} cm (expected ${int(Math.round(expected))} at ${dpi} DPI, ${pct}). The browser passes your mouse through untouched.`;
  } else if (dpr !== 1 && Math.abs(ratio - dpr) / dpr <= 0.05) {
    correction = 1 / dpr;
    message = `<b>Fixed:</b> this browser multiplies mouse movement by your display scaling (×${dpr}). The tester now corrects for it, so turning is 1-to-1 again.`;
  } else {
    message = `<b>${pct} from what ${dpi} DPI predicts</b> (your mouse measured about ${int(realDpi)} DPI). Mice often differ from their rated DPI by a few percent. CS2 sees the same mouse, so nothing is changed here.${raw ? "" : " If it's far off, mouse acceleration may be on: turn off \"Enhance pointer precision\" in Windows, or use Chrome / Edge / Firefox 152+."}`;
  }
  if (drift > 0.08) message += " (Your line drifted up/down a bit; a straighter slide gives a cleaner reading.)";
  return { correction, message };
}
