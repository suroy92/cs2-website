/**
 * Turns the raw profile into display-ready, already-filtered content.
 * Components and pages only ever render what this returns (for the real site, through
 * lib/site.ts), so anything unknown (TODO / empty / 0-means-unknown / listed in a `todo`)
 * never reaches the page.
 */
import type { LinkKey, Profile } from "./types";
import { VIDEO_SETTINGS, parseKeyValues, type VideoValue } from "./video";
import { eDPI as calcEDPI, cm360, aspectLabel, SCALING_BY_MODE, type Scaling } from "./sens";
import { hexToRgb, type CrosshairLook } from "./crosshair";
import { crosshairShareCode } from "./crosshair-code";
import { autoexecFor } from "./autoexec";
import { knownStr, knownNum, anyNum, knownBool } from "./known";
import type { ViewmodelSettings } from "./viewmodel";

/* ---------- visibility helpers ---------- */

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

/* ---------- shapes ---------- */

export interface Row {
  label: string;
  value: string;
  /** "bool": an on/off pill · "color": a swatch before the value · "key": a keyboard key */
  kind?: "bool" | "color" | "key";
  on?: boolean;
}

type TabId = "mouse" | "crosshair" | "viewmodel" | "video" | "launch" | "binds";

/** Rows shown together, under an optional small heading. */
interface RowGroup {
  title?: string;
  rows: Row[];
}

export interface Tab {
  id: TabId;
  label: string;
  groups: RowGroup[];
  /** the Launch Options tab's command line */
  code?: string;
  /** what its options do, for the ones in LAUNCH_NOTES */
  notes?: { option: string; note: string }[];
}

export interface Link {
  key: LinkKey;
  url: string;
  label: string;
  /** an extra account after the main one */
  alt: boolean;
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

/** What each launch option does, in plain words. Options that aren't here are shown without a note. */
const LAUNCH_NOTES: Record<string, string> = {
  "-fullscreen": "Starts the game in fullscreen.",
  "+exec autoexec.cfg": "Runs autoexec.cfg every time the game starts.",
  "-allow_third_party_software":
    "Lets tools that CS2 normally blocks, such as recorders and overlays, work with the game. It may lower your Trust Factor, so leave it out if you don't need it.",
};

/* ---------- the content ---------- */

export interface ContentInput {
  profile: Profile;
  /** the text of cs2_video.txt */
  video: string;
  /** the text of autoexec.cfg, if there is one */
  autoexec?: string;
  /** the site's base path */
  base: string;
}

export function buildContent(input: ContentInput) {
  const { profile } = input;
  const videoCfg = parseKeyValues(input.video);

  /* ---------- site-wide ---------- */

  /** The site's base path, always ending in "/". */
  const siteBase = input.base.replace(/\/?$/, "/");

  const tagline: string | null = strText(profile.tagline) ?? null;
  const introLine: string | null = strText(profile.intro) ?? null;
  const cueLine: string | null = strText(profile.cue) ?? null;
  const settingsLede: string | null = strText(profile.settingsLede) ?? null;

  /** When the settings last changed; null without a valid date. */
  const settingsUpdated: string | null =
    /^\d{4}-\d\d-\d\d$/.test(profile.settingsUpdated ?? "") && !Number.isNaN(Date.parse(profile.settingsUpdated!))
      ? profile.settingsUpdated!
      : null;

  /** The handle split for the wordmark: "metron1x" → "metron" + red "1x" (from profile.handleAccent). */
  const wordmark = (() => {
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
  const dpi: number | null = confirmed("dpi") && knownNum(mouse.dpi) ? mouse.dpi : null;
  const sensitivity: number | null = confirmed("sensitivity") && knownNum(mouse.sensitivity) ? mouse.sensitivity : null;
  const zoomSensitivity = confirmed("zoomSensitivity") && knownNum(mouse.zoomSensitivity) ? mouse.zoomSensitivity : null;
  const pollingRate = confirmed("pollingRate") && knownNum(mouse.pollingRate) ? mouse.pollingRate : null;

  /** Only when both DPI and sensitivity are known and confirmed. */
  const eDPI: number | null = dpi !== null && sensitivity !== null ? calcEDPI(dpi, sensitivity) : null;

  /* ---------- settings tabs ---------- */

  const mouseRows = rows([
    // first what the big numbers above the tabs don't say (eDPI is only up there)
    ["Polling rate", pollingRate !== null ? `${pollingRate} Hz` : undefined],
    ["cm / 360°", dpi !== null && sensitivity !== null ? `${cm360(dpi, sensitivity).toFixed(1)} cm` : undefined],
    ["DPI", dpi !== null ? fmtNum(dpi) : undefined],
    ["Sensitivity", sensitivity !== null ? fmtNum(sensitivity) : undefined],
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
  const crosshairLook: CrosshairLook | null =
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

  /** The same for the sens tester's dark room, where a dark crosshair can't be seen: white instead. */
  const roomCrosshair: CrosshairLook | null = (() => {
    const rgb = crosshairLook && hexToRgb(crosshairLook.color);
    return rgb && Math.max(...rgb) < 96 ? { ...crosshairLook!, color: "#FFFFFF" } : crosshairLook;
  })();

  /** Your in-game resolution (cs2_video.txt); null when the file doesn't say. */
  const gameResolution = (() => {
    const [w, h] = [Number(videoCfg["setting.defaultres"]), Number(videoCfg["setting.defaultresheight"])];
    return w > 0 && h > 0 ? { w, h } : null;
  })();

  /** The share code, made from the values above for your in-game resolution (cs2_video.txt); null if one is unknown. */
  const crosshairCode: string | null =
    crosshairLook && anyNum(xh.style) && knownBool(xh.followRecoil) && gameResolution
      ? crosshairShareCode({ ...crosshairLook, style: xh.style, followRecoil: xh.followRecoil, screenHeight: gameResolution.h })
      : null;

  const vm = profile.viewmodel;
  /** null while viewmodel.todo is set (or a number is missing). */
  const viewmodel: ViewmodelSettings | null =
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

  /** CS2 calls every narrow shape "Normal 4:3": when the resolution is another shape, say which. */
  const aspectRatio = (() => {
    const inGame = strText(fromFile("Aspect Ratio"));
    const actual = gameResolution && aspectLabel(gameResolution.w, gameResolution.h);
    return inGame && actual && !inGame.endsWith(actual) ? `${actual} (${inGame} in CS2)` : inGame;
  })();

  const videoGroups: RowGroup[] = [
    {
      title: "Display",
      rows: rows([
        ["Resolution", fromFile("Resolution")],
        ["Scaling Mode (GPU driver)", scalingMode],
        ["Refresh Rate", fromFile("Refresh Rate")],
        ["Max FPS (fps_max)", maxFps === undefined ? undefined : maxFps === 0 ? "Unlimited" : fmtNum(maxFps)],
        ["Aspect Ratio", aspectRatio],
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
  const keyStats: { label: string; value: string }[] = [
    { label: "Sensitivity", value: sensitivity !== null ? fmtNum(sensitivity) : undefined },
    { label: "DPI", value: dpi !== null ? fmtNum(dpi) : undefined },
    { label: "eDPI", value: eDPI !== null ? fmtNum(eDPI) : undefined },
    { label: scalingMode ? `Resolution, ${scalingMode.toLowerCase()}` : "Resolution", value: resolution?.replace("x", "×") },
  ].filter((s): s is { label: string; value: string } => s.value !== undefined);

  /** The sens tester's scaling: from profile.video.scalingMode, else stretched. */
  const scaling: Scaling = scalingMode ? SCALING_BY_MODE[scalingMode] : "stretched";

  const binds = profile.binds.filter((x) => knownStr(x.key) && knownStr(x.action));
  const bindRows: Row[] = binds.map((x) => ({ label: x.action, value: x.key, kind: "key" }));

  const launchOptions: string | null = knownStr(profile.launchOptions) ? profile.launchOptions.trim() : null;

  const launchNotes = Object.entries(LAUNCH_NOTES)
    .filter(([option]) => ` ${launchOptions ?? ""} `.replace(/\s+/g, " ").includes(` ${option} `))
    .map(([option, note]) => ({ option, note }));

  /** Tabs in display order. Empty tabs are dropped. */
  const tabs: Tab[] = (
    [
      { id: "crosshair", label: "Crosshair", groups: crosshairGroups },
      { id: "mouse", label: "Mouse", groups: [{ rows: mouseRows }] },
      { id: "viewmodel", label: "Viewmodel", groups: [{ rows: viewmodelRows }] },
      { id: "video", label: "Video", groups: videoGroups },
      { id: "launch", label: "Launch", groups: [], code: launchOptions ?? undefined, notes: launchNotes },
      { id: "binds", label: "Binds", groups: [{ rows: bindRows }] },
    ] satisfies Tab[]
  )
    .map((t: Tab) => ({ ...t, groups: t.groups.filter((g) => g.rows.length > 0) }))
    .filter((t) => t.groups.length > 0 || t.code);

  /* ---------- autoexec.cfg ---------- */

  const autoexec = () =>
    autoexecFor(input.autoexec, {
      handle: profile.handle,
      sensitivity,
      zoomSensitivity,
      crosshair: xh,
      viewmodel: viewmodel && { ...viewmodel, presetPos: vm.presetPos, leftHanded: vm.leftHanded },
      maxFps,
      binds,
    });
  /** The download's contents, base64 so the bytes survive the trip through HTML untouched
   *  (browsers turn CRLF into LF inside attributes). Decoded on click. */
  const getAutoexecBase64 = (): string => Buffer.from(autoexec(), "utf8").toString("base64");

  /* ---------- gear / rig ---------- */

  const gear = profile.gear
    .filter((g) => knownStr(g.name))
    .map((g) => ({ ...g, note: strText(g.note), url: knownUrl(g.url) ? g.url : undefined }));

  const rig = profile.pc.filter((p) => knownStr(p.name));

  /* ---------- videos ---------- */

  const YT_ID = /^[A-Za-z0-9_-]{11}$/;
  const videos = profile.videos
    .filter((x) => YT_ID.test(x.id))
    .map((x) => ({ ...x, title: strText(x.title) ?? "", description: strText(x.description) ?? "" }));

  /* ---------- nav ---------- */

  /** Main menu, shared by the home page and the sens tester. Sections with nothing in them are left out. */
  const navItems: { href: string; label: string; icon?: "target"; desktopOnly?: boolean }[] = [
    ...(tabs.length > 0 ? [{ href: "#settings", label: "Settings" }] : []),
    ...(gear.length > 0 || rig.length > 0 ? [{ href: "#gear", label: "Gear" }] : []),
    ...(videos.length > 0 ? [{ href: "#videos", label: "Videos" }] : []),
    { href: `${siteBase}sens`, label: "Sens tester", icon: "target", desktopOnly: true },
  ];

  /* ---------- links ---------- */

  /** All valid URLs for a link type. A list means several accounts: the first is the main one. */
  const urlsFor = (k: LinkKey): string[] => [profile.links[k] ?? []].flat().filter(knownUrl);

  /** One entry per URL, in LINK_META order. Extra accounts are marked as alts. */
  const links: Link[] = (Object.keys(LINK_META) as LinkKey[]).flatMap((k) =>
    urlsFor(k).map((url, i) => ({ key: k, url, label: LINK_META[k].label, alt: i > 0 })),
  );

  /** Footer layout: small columns, two links each. Main + alt accounts stay together,
   *  then socials, then channels; any other site pairs up after these. */
  const FOOTER_COLUMNS: LinkKey[][] = [["steam"], ["csstats"], ["facebook", "instagram"], ["youtube", "github"]];
  const linkColumns: Link[][] = (() => {
    const grouped = FOOTER_COLUMNS.map((keys) => links.filter((l) => keys.includes(l.key)));
    const rest = links.filter((l) => !FOOTER_COLUMNS.flat().includes(l.key));
    for (let i = 0; i < rest.length; i += 2) grouped.push(rest.slice(i, i + 2));
    return grouped.filter((g) => g.length > 0);
  })();

  const youtubeUrl = urlsFor("youtube")[0] ?? null;

  return {
    profile,
    siteBase,
    tagline,
    introLine,
    cueLine,
    settingsLede,
    settingsUpdated,
    wordmark,
    dpi,
    sensitivity,
    crosshairLook,
    roomCrosshair,
    crosshairCode,
    viewmodel,
    keyStats,
    scaling,
    tabs,
    gear,
    rig,
    videos,
    navItems,
    links,
    linkColumns,
    youtubeUrl,
    gameResolution,
    getAutoexecBase64,
  };
}
