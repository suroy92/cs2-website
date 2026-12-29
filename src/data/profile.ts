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
  // the start of the page description; on the first screen only screen readers get it
  tagline: "Programmer by day, clip farmer by night",
  // one plain line about the site, for screen readers and search engines
  intro: "Everything I play CS2 with, from crosshair to mousepad.",
  cue: "CS2 settings, crosshair and gear", // the small line at the bottom of the first screen
  settingsLede: "CS veteran since 2002. Exactly what I run, so copy what you like.", // under the Settings heading
  settingsUpdated: "2026-12-29", // "Updated December 2026" under it; npm run sync-cfg sets it when your files changed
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

  // Your in-game crosshair (cl_crosshair* commands). Change the numbers here and
  // everything follows: the Settings tab, the preview, the sens tester, the
  // "Copy crosshair code" buttons and the crosshair lines of the autoexec.cfg download.
  crosshair: {
    style: 4, // cl_crosshairstyle 4 (Classic Static)
    length: 3, // cl_crosshair_length
    thickness: 1, // cl_crosshair_thickness
    gap: 2, // cl_crosshair_gap
    outline: false, // cl_crosshair_drawoutline 0
    dot: false, // cl_crosshairdot 0
    color: "#000000", // cl_crosshaircolor_r/g/b 0 0 0
    alpha: 255, // cl_crosshaircolor_a 255
    tStyle: false, // cl_crosshair_t 0
    followRecoil: false, // cl_crosshair_recoil 0
    sniperWidth: 3, // cl_crosshair_sniper_width 3
  },

  // The viewmodel_* commands in autoexec.cfg. The sens tester's pistol follows them too.
  viewmodel: { fov: 65, offsetX: 2.5, offsetY: 2, offsetZ: -2, presetPos: 2, leftHanded: false },

  // Most of the Video tab is read from src/data/cs2_video.txt — copy your
  // Steam/userdata/<id>/730/local/cfg/cs2_video.txt over it to update.
  // These Video-menu settings aren't stored in that file:
  video: {
    brightness: "83%", // in-game Brightness %: r_fullscreen_gamma 2.5 (2 is 100%, 3 is 67%)
    boostPlayerContrast: true,
    scalingMode: "Stretched", // GPU driver setting: "Stretched", "Black bars" or "Native"
    maxFps: 0, // fps_max from autoexec — 0 = unlimited
  },

  launchOptions: "-fullscreen +exec autoexec.cfg -allow_third_party_software",

  binds: [
    { action: "Jump", key: "Scroll down" },
    { action: "Switch weapon hand", key: "Mouse 4" },
    { action: "Crosshair black / white", key: "H" },
  ],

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
  videos: [
    { id: "l1YJ57VC6X8", title: "Mirage or Inferno? Pick your cleanest shot", description: "38 seconds. Which one wins?" },
    { id: "X7B2ndoxq2E", title: "CS2 highlights", description: "Three minutes of clips." },
    { id: "PM_4l86SzqU", title: "First ace in CS2", description: "All five, in 35 seconds." },
  ],
};
