/** What counts as "known" in profile.ts. Everything else is hidden on the site. */

/** A string is "known" if it's non-empty and not a TODO placeholder (capital letters, like the README says). */
export const knownStr = (v: unknown): v is string => typeof v === "string" && v.trim() !== "" && !v.includes("TODO");

/** For numbers where 0 means "unknown". */
export const knownNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v !== 0;

/** For numbers where 0 is a legitimate value (offsets, gap…). */
export const anyNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export const knownBool = (v: unknown): v is boolean => typeof v === "boolean";
