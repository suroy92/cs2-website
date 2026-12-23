/**
 * Turns the raw profile into display-ready, already-filtered content.
 * Components and pages only ever render what this module returns, so anything
 * unknown (TODO / empty / 0-means-unknown / listed in a `todo`) never reaches the page.
 */
import { profile } from "../data/profile";
import type { LinkKey } from "./types";
import { VIDEO_SETTINGS, videoCfg, type VideoValue } from "./video";
import { eDPI as calcEDPI, SCALING_BY_MODE, type Scaling } from "./sens";
import type { CrosshairLook } from "./crosshair";
import { crosshairShareCode } from "./crosshair-code";
import type { ViewmodelSettings } from "./viewmodel";

/* ---------- visibility helpers ---------- */

/** A string is "known" if it's non-empty and not a TODO placeholder (capital letters, like the README says). */
export const knownStr = (v: unknown): v is string => typeof v === "string" && v.trim() !== "" && !v.includes("TODO");

/** For numbers where 0 means "unknown". */
export const knownNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v !== 0;

/** For numbers where 0 is a legitimate value (offsets, gap…). */
export const anyNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export const knownBool = (v: unknown): v is boolean => typeof v === "boolean";

/** Valid URL that isn't a placeholder. */
const knownUrl = (u: unknown): u is string => {
  if (!knownStr(u)) return false;
  try {
    new URL(u);
    return true;
  } catch {
    return false;
  }
};

/* ---------- formatting ---------- */

const onOff = (b: boolean) => (b ? "On" : "Off");
const enabledDisabled = (b: boolean) => (b ? "Enabled" : "Disabled");
const fmtNum = (n: number) => (Number.isInteger(n) ? String(n) : String(+n.toFixed(3)));
/** A number where 0 is a real value, formatted; undefined (= row hidden) when it's missing. */
const numText = (v: unknown) => (anyNum(v) ? fmtNum(v) : undefined);
/** A known string, or undefined (= row hidden). */
const strText = (v: unknown) => (knownStr(v) ? v : undefined);
/** A boolean, or undefined (= row hidden). */
const bool = (v: unknown) => (knownBool(v) ? v : undefined);

/* ---------- site-wide ---------- */

/** The site's base path, always ending in "/" ("/" or "/<repo>/" on GitHub Pages). */
export const siteBase = import.meta.env.BASE_URL.replace(/\/?$/, "/");

export const tagline: string | null = strText(profile.tagline) ?? null;
export const introLine: string | null = strText(profile.intro) ?? null;
export const settingsLede: string | null = strText(profile.settingsLede) ?? null;

/** The handle split for the wordmark: "metron1x" → "metron" + red "1x" (from profile.handleAccent). */
export const wordmark = (() => {
  const accent = strText(profile.handleAccent);
  return accent && profile.handle.endsWith(accent) && accent !== profile.handle
    ? { head: profile.handle.slice(0, -accent.length), tail: accent }
    : { head: profile.handle, tail: "" };
})();

/* ---------- mouse ---------- */

const mouse = profile.mouse;
const mouseTodo = new Set<string>(mouse.todo ?? []);
const confirmed = (field: keyof typeof mouse) => !mouseTodo.has(field);

/** null when unknown or listed in mouse.todo */
export const dpi: number | null = confirmed("dpi") && knownNum(mouse.dpi) ? mouse.dpi : null;
export const sensitivity: number | null = confirmed("sensitivity") && knownNum(mouse.sensitivity) ? mouse.sensitivity : null;
const zoomSensitivity = confirmed("zoomSensitivity") && knownNum(mouse.zoomSensitivity) ? mouse.zoomSensitivity : null;
const pollingRate = confirmed("pollingRate") && knownNum(mouse.pollingRate) ? mouse.pollingRate : null;

/** Only when both DPI and sensitivity are known and confirmed. */
export const eDPI: number | null = dpi !== null && sensitivity !== null ? calcEDPI(dpi, sensitivity) : null;

/* ---------- settings tabs ---------- */

export interface Row {
  label: string;
  value: string;
  /** "bool": an on/off pill · "color": a swatch before the value · "key": a keyboard key */
  kind?: "bool" | "color" | "key";
  on?: boolean;
}

export type TabId = "mouse" | "crosshair" | "viewmodel" | "video" | "launch" | "binds";

/** Rows shown together, under an optional small heading. */
export interface RowGroup {
  title?: string;
  rows: Row[];
}

export interface Tab {
  id: TabId;
  label: string;
  groups: RowGroup[];
  /** the Launch Options tab's command line */
  code?: string;
}

/** Build rows, skipping anything whose value is undefined (= unknown). Booleans become pills. */
function rows(list: ReadonlyArray<readonly [string, VideoValue | undefined]>, boolText: (b: boolean) => string = onOff): Row[] {
  const out: Row[] = [];
  for (const [label, v] of list) {
    if (v === undefined) continue;
    if (typeof v === "boolean") out.push({ label, value: boolText(v), kind: "bool", on: v });
    else out.push({ label, value: v });
  }
  return out;
}

const mouseRows = rows([
  ["DPI", dpi !== null ? fmtNum(dpi) : undefined],
  ["Sensitivity", sensitivity !== null ? fmtNum(sensitivity) : undefined],
  ["Polling rate", pollingRate !== null ? `${pollingRate} Hz` : undefined],
  ["eDPI", eDPI !== null ? fmtNum(eDPI) : undefined],
]);

const xh = profile.crosshair;
const crosshairColor = strText(xh.color)?.toUpperCase();
const crosshairGroups: RowGroup[] = [
  {
    title: "Shape",
    rows: rows([
      ["Length", numText(xh.length)],
      ["Thickness", numText(xh.thickness)],
      ["Gap", numText(xh.gap)],
      ["Sniper width", numText(xh.sniperWidth)],
      ["Outline", bool(xh.outline)],
      ["Dot", bool(xh.dot)],
      ["T-style", bool(xh.tStyle)],
    ]),
  },
  {
    title: "Color",
    rows: [
      ...(crosshairColor ? [{ label: "Color", value: crosshairColor, kind: "color" as const }] : []),
      ...rows([["Alpha", numText(xh.alpha)]]),
    ],
  },
  {
    title: "Behavior",
    rows: rows([
      ["Style", numText(xh.style)],
      ["Follow recoil", bool(xh.followRecoil)],
    ]),
  },
];

/** What the crosshair preview and the sens tester draw; null if a value they need is unknown. */
export const crosshairLook: CrosshairLook | null =
  anyNum(xh.length) && anyNum(xh.thickness) && anyNum(xh.gap) && anyNum(xh.alpha) && knownStr(xh.color) &&
  knownBool(xh.outline) && knownBool(xh.dot) && knownBool(xh.tStyle)
    ? {
        length: xh.length,
        thickness: xh.thickness,
        gap: xh.gap,
        outline: xh.outline,
        outlineThickness: anyNum(xh.outlineThickness) ? xh.outlineThickness : undefined,
        dot: xh.dot,
        color: xh.color,
        alpha: xh.alpha,
        tStyle: xh.tStyle,
      }
    : null;

/** The share code, made from the values above for your in-game resolution (cs2_video.txt); null if one is unknown. */
const gameHeight = Number(videoCfg["setting.defaultresheight"]);
export const crosshairCode: string | null =
  crosshairLook && anyNum(xh.style) && knownBool(xh.followRecoil) && gameHeight > 0
    ? crosshairShareCode({ ...crosshairLook, style: xh.style, followRecoil: xh.followRecoil, screenHeight: gameHeight })
    : null;

const vm = profile.viewmodel;
/** null while viewmodel.todo is set (or a number is missing). */
export const viewmodel: ViewmodelSettings | null =
  !vm.todo && anyNum(vm.fov) && anyNum(vm.offsetX) && anyNum(vm.offsetY) && anyNum(vm.offsetZ)
    ? { fov: vm.fov, x: vm.offsetX, y: vm.offsetY, z: vm.offsetZ, left: vm.leftHanded ?? false }
    : null;
const viewmodelRows = viewmodel
  ? rows([
      ["FOV", fmtNum(viewmodel.fov)],
      ["Offset X", fmtNum(viewmodel.x)],
      ["Offset Y", fmtNum(viewmodel.y)],
      ["Offset Z", fmtNum(viewmodel.z)],
      ["Preset position", numText(vm.presetPos)],
      ["Left-handed", bool(vm.leftHanded)],
    ])
  : [];

/* Video — in-game names & option labels: what you see first (resolution,
   scaling, refresh rate), then the graphics options in CS2's menu order.
   Most values come from src/data/cs2_video.txt (lib/video.ts); the few
   the game doesn't store there come from profile.video. */
const video = profile.video;
const fromFile = (label: string) => VIDEO_SETTINGS.find((x) => x.label === label)?.read(videoCfg);
const maxFps = anyNum(video.maxFps) ? video.maxFps : undefined;
const scalingMode = video.scalingMode && video.scalingMode in SCALING_BY_MODE ? video.scalingMode : undefined;

const videoGroups: RowGroup[] = [
  {
    title: "Display",
    rows: rows([
      ["Resolution", fromFile("Resolution")],
      ["Scaling Mode (GPU driver)", scalingMode],
      ["Refresh Rate", fromFile("Refresh Rate")],
      ["Max FPS (fps_max)", maxFps === undefined ? undefined : maxFps === 0 ? "Unlimited" : fmtNum(maxFps)],
      ["Aspect Ratio", fromFile("Aspect Ratio")],
      ["Display Mode", fromFile("Display Mode")],
      ["Brightness", strText(video.brightness)],
    ]),
  },
  {
    title: "Graphics",
    rows: rows(
      [
        ["Boost Player Contrast", bool(video.boostPlayerContrast)],
        ...VIDEO_SETTINGS.filter((x) => x.group === "Advanced Video").map((x) => [x.label, x.read(videoCfg)] as const),
      ],
      enabledDisabled,
    ),
  },
];

/** The numbers people look for first, shown large above the settings tabs. Unknown ones are left out. */
const resolution = strText(fromFile("Resolution"));
export const keyStats: { label: string; value: string }[] = [
  { label: "Sensitivity", value: sensitivity !== null ? fmtNum(sensitivity) : undefined },
  { label: "DPI", value: dpi !== null ? fmtNum(dpi) : undefined },
  { label: "eDPI", value: eDPI !== null ? fmtNum(eDPI) : undefined },
  { label: scalingMode ? `Resolution, ${scalingMode.toLowerCase()}` : "Resolution", value: resolution?.replace("x", "×") },
].filter((s): s is { label: string; value: string } => s.value !== undefined);

/** The sens tester's scaling: from profile.video.scalingMode, else stretched. */
export const scaling: Scaling = scalingMode ? SCALING_BY_MODE[scalingMode] : "stretched";

export const binds = profile.binds.filter((x) => knownStr(x.key) && knownStr(x.action));
const bindRows: Row[] = binds.map((x) => ({ label: x.action, value: x.key, kind: "key" }));

export const launchOptions: string | null = knownStr(profile.launchOptions) ? profile.launchOptions.trim() : null;

/** Tabs in display order. Empty tabs are dropped. */
export const tabs: Tab[] = (
  [
    { id: "crosshair", label: "Crosshair", groups: crosshairGroups },
    { id: "mouse", label: "Mouse", groups: [{ rows: mouseRows }] },
    { id: "viewmodel", label: "Viewmodel", groups: [{ rows: viewmodelRows }] },
    { id: "video", label: "Video", groups: videoGroups },
    { id: "launch", label: "Launch", groups: [], code: launchOptions ?? undefined },
    { id: "binds", label: "Binds", groups: [{ rows: bindRows }] },
  ] satisfies Tab[]
)
  .map((t: Tab) => ({ ...t, groups: t.groups.filter((g) => g.rows.length > 0) }))
  .filter((t) => t.groups.length > 0 || t.code);

/* ---------- autoexec.cfg ----------
   The "Download autoexec.cfg" button serves src/data/autoexec.cfg as it is
   (your real file: comments, binds, everything), except that the values of its
   crosshair commands come from profile.ts, so they match the site. Refresh the
   file with `npm run sync-cfg`. If that file doesn't exist, a config is generated
   from the known values in profile.ts instead (buildAutoexec below). */

const realAutoexec = Object.values(
  import.meta.glob<string>("../data/autoexec.cfg", { query: "?raw", import: "default", eager: true }),
)[0];

export function getAutoexec(): string {
  return realAutoexec?.trim() ? withCrosshair(realAutoexec) : buildAutoexec();
}

/** The crosshair as console commands; unknown values are left out. */
function crosshairCommands(): [string, number][] {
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
function withCrosshair(cfg: string): string {
  for (const [cmd, val] of crosshairCommands()) {
    const line = new RegExp(`^([ \\t]*${cmd}[ \\t]+"?)[^\\s";]+`, "gim");
    if (line.test(cfg)) cfg = cfg.replace(line, (_, before: string) => `${before}${val}`);
    else console.warn(`[autoexec] ${cmd} isn't in src/data/autoexec.cfg, so the download doesn't set it.`);
  }
  return cfg;
}

/** Base64 so the bytes survive the trip through HTML untouched
 *  (browsers turn CRLF into LF inside attributes). Decoded on click. */
export const getAutoexecBase64 = (): string => Buffer.from(getAutoexec(), "utf8").toString("base64");

function hexToRgb(hex: string): [number, number, number] | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const n = parseInt(match[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function buildAutoexec(): string {
  const lines: string[] = [`// autoexec.cfg — ${profile.handle}`, `// generated from ${profile.handle}'s website`, ""];
  const add = (cmd: string, val: string | number | boolean | undefined | null) => {
    if (val === undefined || val === null) return;
    const out = typeof val === "boolean" ? (val ? 1 : 0) : val;
    lines.push(`${cmd} "${out}"`);
  };

  lines.push("// mouse");
  add("sensitivity", sensitivity);
  add("zoom_sensitivity_ratio", zoomSensitivity);

  const crosshair = crosshairCommands();
  if (crosshair.length) lines.push("", "// crosshair", ...crosshair.map(([cmd, val]) => `${cmd} ${val}`));

  if (viewmodel) {
    lines.push("", "// viewmodel");
    add("viewmodel_fov", viewmodel.fov);
    add("viewmodel_offset_x", viewmodel.x);
    add("viewmodel_offset_y", viewmodel.y);
    add("viewmodel_offset_z", viewmodel.z);
    add("viewmodel_presetpos", numText(vm.presetPos));
    add("cl_prefer_lefthanded", bool(vm.leftHanded));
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

/* ---------- gear / rig ---------- */

export const gear = profile.gear
  .filter((g) => knownStr(g.name))
  .map((g) => ({ ...g, note: strText(g.note), url: knownUrl(g.url) ? g.url : undefined }));

export const rig = profile.pc.filter((p) => knownStr(p.name));

/* ---------- videos ---------- */

const YT_ID = /^[A-Za-z0-9_-]{11}$/;
export const videos = profile.videos
  .filter((x) => YT_ID.test(x.id))
  .map((x) => ({ ...x, title: strText(x.title) ?? "", description: strText(x.description) ?? "" }));

/* ---------- nav ---------- */

/** Main menu, shared by the home page and the sens tester. Sections with nothing in them are left out. */
export const navItems: { href: string; label: string; icon?: "target"; desktopOnly?: boolean }[] = [
  ...(tabs.length > 0 ? [{ href: "#settings", label: "Settings" }] : []),
  ...(gear.length > 0 || rig.length > 0 ? [{ href: "#gear", label: "Gear" }] : []),
  ...(videos.length > 0 ? [{ href: "#videos", label: "Videos" }] : []),
  { href: `${siteBase}sens`, label: "Sens tester", icon: "target", desktopOnly: true },
];

/* ---------- links ---------- */

const LINK_META: Record<LinkKey, { label: string }> = {
  steam: { label: "Steam" },
  csstats: { label: "CSStats" },
  youtube: { label: "YouTube" },
  facebook: { label: "Facebook" },
  instagram: { label: "Instagram" },
  github: { label: "GitHub" },
  faceit: { label: "FACEIT" },
  leetify: { label: "Leetify" },
  twitch: { label: "Twitch" },
  x: { label: "X" },
  discord: { label: "Discord" },
};

/** All valid URLs for a link type. A list means several accounts: the first is the main one. */
const urlsFor = (k: LinkKey): string[] => [profile.links[k] ?? []].flat().filter(knownUrl);

export interface Link {
  key: LinkKey;
  url: string;
  label: string;
  /** an extra account after the main one */
  alt: boolean;
}

/** One entry per URL, in LINK_META order. Extra accounts are marked as alts. */
export const links: Link[] = (Object.keys(LINK_META) as LinkKey[]).flatMap((k) =>
  urlsFor(k).map((url, i) => ({ key: k, url, label: LINK_META[k].label, alt: i > 0 })),
);

/** Footer layout: small columns, two links each. Main + alt accounts stay together,
 *  then socials, then channels; any other site pairs up after these. */
const FOOTER_COLUMNS: LinkKey[][] = [["steam"], ["csstats"], ["facebook", "instagram"], ["youtube", "github"]];
export const linkColumns: Link[][] = (() => {
  const grouped = FOOTER_COLUMNS.map((keys) => links.filter((l) => keys.includes(l.key)));
  const rest = links.filter((l) => !FOOTER_COLUMNS.flat().includes(l.key));
  for (let i = 0; i < rest.length; i += 2) grouped.push(rest.slice(i, i + 2));
  return grouped.filter((g) => g.length > 0);
})();

export const youtubeUrl = urlsFor("youtube")[0] ?? null;

export { profile };
