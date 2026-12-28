/**
 * Where the sens tester's targets go, and whether a shot hits. Pure math, no
 * three.js: the eye is at the origin and looks down −Z at yaw 0, y is up.
 * Angles are degrees; yaw grows to the right, pitch upwards.
 */
import { deg, rad } from "./sens";

/** The room, in metres. */
export const EYE = 1.7; // eye height above the floor
export const ROOM_HEIGHT = 10;

const TARGET_DIST = 9; // metres
/** Height band for targets, in degrees above / below eye level (≈ chest to just over head height at 9 m). */
export const ELEV_MIN = -6;
export const ELEV_MAX = 7;

export interface Aim {
  yaw: number;
  pitch: number;
}
export interface View extends Aim {
  vfov: number;
  /** width / height of the rendered image */
  aspect: number;
}
export interface Target {
  x: number;
  y: number;
  z: number;
  /** radius, metres */
  r: number;
  /** how far the aim has to turn to its centre, degrees */
  dYaw: number;
  dPitch: number;
}

type Vec = { x: number; y: number; z: number };

/** World direction (length 1) of a direction in the view, for a camera turned by pitch, then yaw. */
function toWorld(v: Vec, { yaw, pitch }: Aim): Vec {
  const [cp, sp, cy, sy] = [Math.cos(rad(pitch)), Math.sin(rad(pitch)), Math.cos(rad(-yaw)), Math.sin(rad(-yaw))];
  const y = v.y * cp - v.z * sp;
  const z = v.y * sp + v.z * cp;
  const n = Math.hypot(v.x, y, z);
  return { x: (v.x * cy + z * sy) / n, y: y / n, z: (z * cy - v.x * sy) / n };
}

/** World direction through a point of the screen: −1…1, right and up. */
export function screenDirection(nx: number, ny: number, view: View): Vec {
  const t = Math.tan(rad(view.vfov / 2));
  return toWorld({ x: nx * t * view.aspect, y: ny * t, z: -1 }, view);
}

/**
 * New target ON SCREEN, CS-style: mostly a sideways flick (20–85% of the
 * way from the crosshair to the left / right screen edge) with a small
 * vertical offset, kept within ELEV_MIN…ELEV_MAX of eye level. If you're
 * aiming far up / down, it stays on screen rather than in the band. The
 * point is picked relative to your view, so A and B in a finder round get
 * identical flicks for the same field of view. `rand` gives 0–1.
 */
export function placeTarget(rand: () => number, view: View): Target {
  const baseR = 0.22 + rand() * 0.14; // radius at 9 m: ~2.8°–4.6° wide
  const side = rand() < 0.5 ? -1 : 1;
  const nx = side * (0.2 + rand() * 0.65); // sideways: fraction of the way to the screen edge
  let ny = (rand() * 2 - 1) * 0.25; // a little up / down

  // Keep it near eye level by sliding it up / down the screen (never off it):
  // find the screen height where its elevation falls inside the band. Moving up
  // the screen always raises the elevation, so a short binary search does it.
  const elevAt = (y: number) => deg(Math.asin(screenDirection(nx, y, view).y));
  const e0 = elevAt(ny);
  if (e0 < ELEV_MIN || e0 > ELEV_MAX) {
    // bounce back into the band (rather than piling up on its edge)
    const bounced = e0 > ELEV_MAX ? ELEV_MAX - (e0 - ELEV_MAX) : ELEV_MIN + (ELEV_MIN - e0);
    const goal = Math.max(ELEV_MIN, Math.min(ELEV_MAX, bounced));
    let lo = -0.85, hi = 0.85;
    if (elevAt(hi) < goal) ny = hi; // aiming far down: band is above the screen → top edge
    else if (elevAt(lo) > goal) ny = lo; // aiming far up: band is below → bottom edge
    else {
      for (let i = 0; i < 24; i++) {
        const m = (lo + hi) / 2;
        if (elevAt(m) < goal) lo = m;
        else hi = m;
      }
      ny = (lo + hi) / 2;
    }
  }
  const dir = screenDirection(nx, ny, view);

  // Normally 9 m away. Looking steeply down or up, bring it closer along the same
  // line of sight so it stays 30 cm clear of the floor / ceiling; its size scales
  // with distance, so it looks the same on screen.
  const k = baseR / TARGET_DIST; // radius per metre of distance
  let dist = TARGET_DIST;
  const floorGap = -EYE + 0.3; // lowest allowed bottom of the sphere
  const ceilGap = ROOM_HEIGHT - EYE - 0.3;
  if (dir.y - k < 0) dist = Math.min(dist, floorGap / (dir.y - k));
  if (dir.y + k > 0) dist = Math.min(dist, ceilGap / (dir.y + k));
  dist = Math.max(1.2, dist);

  return {
    x: dir.x * dist,
    y: dir.y * dist,
    z: dir.z * dist,
    r: k * dist,
    dYaw: ((((deg(Math.atan2(dir.x, -dir.z)) - view.yaw) % 360) + 540) % 360) - 180,
    dPitch: deg(Math.asin(dir.y)) - view.pitch,
  };
}

/** Does the ray from the eye through the crosshair meet the target sphere? */
export function isHit(t: Pick<Target, "x" | "y" | "z" | "r">, aim: Aim): boolean {
  const fwd = toWorld({ x: 0, y: 0, z: -1 }, aim);
  const along = t.x * fwd.x + t.y * fwd.y + t.z * fwd.z;
  if (along <= 0) return false;
  return t.x * t.x + t.y * t.y + t.z * t.z - along * along <= t.r * t.r;
}
