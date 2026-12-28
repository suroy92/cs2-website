/**
 * Facts about the art that both the site and the scripts in scripts/ need.
 * Plain JavaScript, so Node can run it without a build.
 */

/** Media queries: tall screens (phones, portrait tablets) get their own picture, all others the wide one.
 *  (CSS can't read these: the @media rules in src/components/scene/ repeat them.) */
export const TALL = "(max-aspect-ratio: 4/5)";
export const WIDE = "(min-aspect-ratio: 4001/5000)";

/** Where the wide art starts on screens too narrow for all of it, in art pixels: just left of the sign. */
export const NARROW_LEFT = 604;

/** The part of each picture its wooden sign covers, in art pixels (drawn by scripts/make-sign.mjs). */
export const SIGN_BOX = {
  wide: { left: 620, top: 376, width: 140, height: 330 },
  tall: { left: 312, top: 1564, width: 100, height: 400 },
};

/** How many times larger the crosshair preview's close-ups are (made by scripts/prepare-images.mjs). */
export const CROSSHAIR_ZOOM = 4;
