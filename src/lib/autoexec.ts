/**
 * The "Download autoexec.cfg" file: src/data/autoexec.cfg as it is (your real
 * file: comments, binds, everything), except that the values of its crosshair
 * commands come from profile.ts, so they match the site. Refresh the file with
 * `npm run sync-cfg`. Without that file, a config is generated from the known
 * values instead.
 */
import type { Profile } from "./types";
import type { ViewmodelSettings } from "./viewmodel";
import { hexToRgb } from "./crosshair";
import { anyNum, knownBool, knownStr } from "./known";

/** null / undefined = unknown, left out. Crosshair values are checked here. */
interface KnownSettings {
  handle: string;
  sensitivity: number | null;
  zoomSensitivity: number | null;
  crosshair: Profile["crosshair"];
  viewmodel: (ViewmodelSettings & { presetPos?: number; leftHanded?: boolean }) | null;
  maxFps?: number;
  binds: Profile["binds"];
}

export const autoexecFor = (file: string | undefined, known: KnownSettings): string =>
  file?.trim() ? withCrosshair(file, known.crosshair) : generate(known);

/** The crosshair as console commands; unknown values are left out. */
function crosshairCommands(xh: Profile["crosshair"]): [string, number][] {
  const rgb = knownStr(xh.color) ? hexToRgb(xh.color) : null;
  const all: [string, unknown][] = [
    ["cl_crosshairstyle", xh.style],
    ["cl_crosshair_length", xh.length],
    ["cl_crosshair_thickness", xh.thickness],
    ["cl_crosshair_gap", xh.gap],
    ["cl_crosshair_drawoutline", xh.outline],
    ["cl_crosshairdot", xh.dot],
    ["cl_crosshair_t", xh.tStyle],
    ["cl_crosshaircolor_r", rgb?.[0]],
    ["cl_crosshaircolor_g", rgb?.[1]],
    ["cl_crosshaircolor_b", rgb?.[2]],
    ["cl_crosshaircolor_a", xh.alpha],
    ["cl_crosshair_recoil", xh.followRecoil],
    ["cl_crosshair_sniper_width", xh.sniperWidth],
  ];
  return all.flatMap(([cmd, v]) => (knownBool(v) ? [[cmd, Number(v)]] : anyNum(v) ? [[cmd, v]] : []) as [string, number][]);
}

/** Swaps only the values of the crosshair commands already in the file. Everything
 *  else (other lines, comments, spacing, line endings) stays exactly as it is. */
function withCrosshair(cfg: string, xh: Profile["crosshair"]): string {
  for (const [cmd, val] of crosshairCommands(xh)) {
    const line = new RegExp(`^([ \\t]*${cmd}[ \\t]+"?)[^\\s";]+`, "gim");
    if (line.test(cfg)) cfg = cfg.replace(line, (_, before: string) => `${before}${val}`);
    else console.warn(`[autoexec] ${cmd} isn't in src/data/autoexec.cfg, so the download doesn't set it.`);
  }
  return cfg;
}

/** A config from the known values alone. */
function generate({ handle, sensitivity, zoomSensitivity, crosshair: xh, viewmodel, maxFps, binds }: KnownSettings): string {
  const lines: string[] = [`// autoexec.cfg — ${handle}`, `// generated from ${handle}'s website`, ""];
  const add = (cmd: string, val: string | number | boolean | undefined | null) => {
    if (val === undefined || val === null) return;
    const out = typeof val === "boolean" ? (val ? 1 : 0) : val;
    lines.push(`${cmd} "${out}"`);
  };

  lines.push("// mouse");
  add("sensitivity", sensitivity);
  add("zoom_sensitivity_ratio", zoomSensitivity);

  const crosshair = crosshairCommands(xh);
  if (crosshair.length) lines.push("", "// crosshair", ...crosshair.map(([cmd, val]) => `${cmd} ${val}`));

  if (viewmodel) {
    lines.push("", "// viewmodel");
    add("viewmodel_fov", viewmodel.fov);
    add("viewmodel_offset_x", viewmodel.x);
    add("viewmodel_offset_y", viewmodel.y);
    add("viewmodel_offset_z", viewmodel.z);
    add("viewmodel_presetpos", anyNum(viewmodel.presetPos) ? viewmodel.presetPos : null);
    add("cl_prefer_lefthanded", knownBool(viewmodel.leftHanded) ? viewmodel.leftHanded : null);
  }

  if (maxFps !== undefined) {
    lines.push("", "// video");
    add("fps_max", maxFps);
  }

  if (binds.length) {
    lines.push("", "// binds (set these up in-game; listed for reference)");
    for (const x of binds) lines.push(`// ${x.key} — ${x.action}`);
  }

  lines.push("", 'echo "autoexec loaded"', "host_writeconfig", "");
  return lines.join("\n");
}
