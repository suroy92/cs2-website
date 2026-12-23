/**
 * ============================================================
 *  metron1x — ALL personal content lives in this one file.
 * ============================================================
 *
 *  Rules the site follows automatically:
 *  - Any value that is "TODO", "" (empty), or contains "TODO" (in capitals) is HIDDEN.
 *  - Fields commented `0 = unknown` are hidden while they are 0.
 *  - Names listed in `mouse.todo` are hidden; `viewmodel.todo: true` hides the viewmodel.
 *  - If a whole settings tab has no real values, the tab is hidden.
 *  - eDPI is computed from dpi × sensitivity — never type it in.
 *  - Videos with a placeholder / invalid ID are hidden; if none are
 *    valid, the whole Videos section disappears.
 *
 *  Edit, save, and the dev server reloads instantly.
 */
import type { Profile } from "../lib/types";
import avatarImg from "../assets/avatar.png";

export const profile: Profile = {
  handle: "metron1x",
  handleAccent: "1x", // the end of the handle drawn in red in the wordmark
  displayName: "♕ metron1x™",
  // shown under the wordmark on the first screen (and the start of the page description)
  tagline: "Programmer by day, clip farmer by night",
  // the plain line on the first screen: what a visitor can do here
  intro: "My CS2 crosshair, sensitivity and config. Copy them, or test your own sens 1:1 in the browser.",
  settingsLede: "Exactly what I run. Copy what you like.", // under the Settings heading
  avatar: avatarImg, // src/assets/avatar.png (resized + converted to AVIF/WebP at build time)

  // A list = several accounts. The first is the main one; the rest are marked "alt".
  links: {
    steam: [
      "https://steamcommunity.com/id/metronix9/", // main
      "https://steamcommunity.com/id/archion9/", // alt
    ],
    csstats: [
      "https://csstats.gg/player/76561197961132406", // main
      "https://csstats.gg/player/76561199173350861", // alt
    ],
    youtube: "https://www.youtube.com/@metronix9",
    facebook: "https://www.facebook.com/metronix9", // e.g. "https://www.facebook.com/yourname"
    instagram: "https://www.instagram.com/metronix9/", // e.g. "https://www.instagram.com/yourname"
    github: "https://github.com/suroy92",
    // optional — add any of these and a footer link appears:
    // faceit: "https://www.faceit.com/en/players/...",
    // leetify: "https://leetify.com/app/profile/...",
    // twitch: "https://twitch.tv/...",
    // x: "https://x.com/...",
    // discord: "https://discord.gg/...",
  },

  mouse: {
    dpi: 1000, // 0 = unknown
    sensitivity: 0.88, // 0 = unknown; in-game sensitivity → eDPI 880 is calculated automatically
    pollingRate: 2000, // Hz
    zoomSensitivity: 1.0, // not shown on the site
  },

  // Your in-game crosshair (cl_crosshair* commands). The Settings tab, the
  // preview and the sens tester show these values. The "Download autoexec.cfg"
  // button serves src/data/autoexec.cfg instead, so run `npm run sync-cfg`
  // after changing the crosshair in-game.
  crosshair: {
    code: "CSR8x92joO3YdMa7wWtNTY4BhtYhCZdOD6iCYZiCHDWKUU",
    style: 4, // cl_crosshairstyle 4 (Classic Static)
    length: 2, // cl_crosshair_length 2
    thickness: 2, // cl_crosshair_thickness 2
    gap: 1, // cl_crosshair_gap 1
    outline: false, // cl_crosshair_drawoutline 0
    dot: false, // cl_crosshairdot 0
    color: "#00FF00", // cl_crosshaircolor_r/g/b 0 255 0
    alpha: 255, // cl_crosshaircolor_a 255
    tStyle: false, // cl_crosshair_t 0
    followRecoil: false, // cl_crosshair_recoil 0
    sniperWidth: 3, // cl_crosshair_sniper_width 3
  },

  // TODO — these are unconfirmed. The whole tab stays hidden while
  // `todo: true` is set. Fix the numbers, then delete that line.
  viewmodel: { fov: 68, offsetX: 2.5, offsetY: 0, offsetZ: -1.5, presetPos: 3, todo: true },

  // Most of the Video tab is read from src/data/cs2_video.txt — copy your
  // Steam/userdata/<id>/730/local/cfg/cs2_video.txt over it to update.
  // These Video-menu settings aren't stored in that file:
  video: {
    brightness: "93%", // in-game Brightness %, e.g. "93%"
    boostPlayerContrast: true,
    scalingMode: "Stretched", // GPU driver setting: "Stretched", "Black bars" or "Native"
    maxFps: 0, // fps_max from autoexec — 0 = unlimited
  },

  launchOptions: "-fullscreen +exec autoexec.cfg -allow_third_party_software",

  binds: [{ action: "Jump throw", key: "TODO" }],

  gear: [
    { category: "Mouse", name: "ATK Blazing Sky F1 V3", note: "Wireless", url: "https://www.genesispc.in/products/atk-blazing-sky-f1-v3-series-esports-wireless-mouse?variant=67887531229237" },
    { category: "Keyboard", name: "ATK RS6 Air", note: "Hall effect", url: "https://www.genesispc.in/products/atk-rs6-air?variant=44857460097077" },
    {
      category: "Mousepad",
      name: "Xraypad Unique Heavy Bee",
      note: "Soft · control",
      url: "https://www.genesispc.in/products/xraypad-unique-heavy-bee?variant=44891380219957",
    },
    { category: "Headset", name: "HyperX Cloud Earbuds III", url: "https://amzn.in/d/0ic75lkk" },
    {
      category: "Monitor",
      name: "Kreo Obsidian 27",
      note: "1440p · 200 Hz · IPS",
      url: "https://kreo-tech.com/collections/monitors/products/obsidian-27-inch-gaming-monitor",
    },
  ],

  pc: [
    { part: "CPU", name: "AMD Ryzen 7 5800X3D" },
    { part: "GPU", name: "NVIDIA RTX 3060 Ti" },
    { part: "RAM", name: "32 GB" },
    { part: "Motherboard", name: "MSI MAG B550 Tomahawk Max WiFi" }, // e.g. "MSI B550 Tomahawk" (hidden until filled in)
  ],

  // Paste the 11-character ID from a YouTube URL:
  // https://www.youtube.com/watch?v=dQw4w9WgXcQ  →  id: "dQw4w9WgXcQ"
  videos: [{ id: "l1YJ57VC6X8", title: "Mirage or Inferno? Pick your cleanest shot", description: "" }],
};
