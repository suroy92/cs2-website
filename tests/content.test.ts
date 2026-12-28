import { test } from "node:test";
import assert from "node:assert/strict";
import { buildContent } from "../src/lib/content";
import type { Profile } from "../src/lib/types";

const VIDEO = '"setting.defaultres" "1280"\n"setting.defaultresheight" "1024"\n"setting.mat_vsync" "0"';
const full: Profile = {
  handle: "metron1x", handleAccent: "1x", displayName: "m", tagline: "Tag", avatar: "",
  links: { steam: ["https://a.test/1", "https://a.test/2"], youtube: "https://yt.test/c", x: "TODO", github: "not a url" },
  mouse: { dpi: 1000, sensitivity: 0.88, pollingRate: 2000 },
  crosshair: { style: 4, length: 3, thickness: 1, gap: 2, outline: false, dot: false, color: "#00FF00", alpha: 255, tStyle: false, followRecoil: false, sniperWidth: 3 },
  viewmodel: { fov: 68, offsetX: 2.5, offsetY: 0, offsetZ: -1.5, presetPos: 3 },
  video: { scalingMode: "Stretched", maxFps: 0 }, launchOptions: "-fullscreen", binds: [{ action: "Jump throw", key: "Mouse 4" }, { action: "Smoke", key: "TODO" }],
  gear: [{ category: "Mouse", name: "M", note: "TODO", url: "TODO" }, { category: "Headset", name: "" }], pc: [{ part: "CPU", name: "TODO: check" }],
  videos: [{ id: "l1YJ57VC6X8", title: "V" }, { id: "short", title: "no" }],
};
const build = (change: Partial<Profile> = {}, autoexec?: string, base = "/") => buildContent({ profile: { ...full, ...change }, video: VIDEO, autoexec, base });
const tabs = (c: ReturnType<typeof build>) => c.tabs.map((t) => t.id);
const labels = (c: ReturnType<typeof build>, id: string) => c.tabs.find((t) => t.id === id)?.groups.flatMap((g) => g.rows.map((r) => r.label));
const cfg = (c: ReturnType<typeof build>) => Buffer.from(c.getAutoexecBase64(), "base64").toString();

test("a full profile shows every tab, and eDPI is calculated", () => {
  const c = build();
  assert.deepEqual(tabs(c), ["crosshair", "mouse", "viewmodel", "video", "launch", "binds"]);
  assert.deepEqual(c.keyStats.map((s) => s.value), ["0.88", "1000", "880", "1280×1024"]);
});
test("TODO, empty and invalid values are hidden", () => {
  const c = build();
  assert.deepEqual(labels(c, "binds"), ["Jump throw"]);
  assert.deepEqual(c.gear, [{ category: "Mouse", name: "M", note: undefined, url: undefined }]);
  assert.deepEqual([c.rig.length, c.videos.length], [0, 1]);
  assert.deepEqual(c.links.map((l) => [l.key, l.alt]), [["steam", false], ["steam", true], ["youtube", false]]);
});
test("mouse.todo hides a field, and eDPI with it; 0 means unknown", () => {
  assert.deepEqual(labels(build({ mouse: { ...full.mouse, todo: ["dpi"] } }), "mouse"), ["Sensitivity", "Polling rate"]);
  assert.deepEqual(labels(build({ mouse: { ...full.mouse, sensitivity: 0 } }), "mouse"), ["DPI", "Polling rate"]);
});
test("viewmodel.todo and empty tabs drop out", () => {
  const c = build({ viewmodel: { ...full.viewmodel, todo: true }, launchOptions: "", binds: [] });
  assert.equal(c.viewmodel, null);
  assert.deepEqual(tabs(c), ["crosshair", "mouse", "video"]);
});
test("a missing crosshair value drops the preview and code, not the tab", () => {
  const c = build({ crosshair: { ...full.crosshair, color: "TODO" } });
  assert.deepEqual([c.crosshairLook, c.crosshairCode], [null, null]);
  assert.ok(tabs(c).includes("crosshair"));
});
test("the crosshair code for your current values at 1024 lines", () => {
  const c = buildContent({ profile: full, video: VIDEO.replace("1024", "1024"), base: "/" });
  assert.equal(c.crosshairCode, "CSOZzSBU44WYOKPBvmsKqsRKCLrFdpnZi6NMvvN79Kkz4T");
});
test("sections with nothing in them leave the nav, and links keep the base path", () => {
  const c = build({ videos: [], gear: [], pc: [] }, undefined, "/repo");
  assert.deepEqual(c.navItems.map((n) => n.href), ["#settings", "/repo/sens"]);
});
test("autoexec.cfg: only crosshair values change; comments and line endings stay", () => {
  const file = '// mine\r\ncl_crosshair_length  "9" // len\r\n  cl_crosshair_gap 7;\r\nbind x "cl_crosshair_length 1"\r\n';
  assert.equal(cfg(build({}, file)), '// mine\r\ncl_crosshair_length  "3" // len\r\n  cl_crosshair_gap 2;\r\nbind x "cl_crosshair_length 1"\r\n');
});
test("without autoexec.cfg, one is generated from the known values", () => {
  const text = cfg(build({ viewmodel: { ...full.viewmodel, todo: true } }));
  assert.match(text, /^sensitivity "0.88"$/m);
  assert.match(text, /^cl_crosshaircolor_g 255$/m);
  assert.doesNotMatch(text, /viewmodel_fov|TODO/);
});
