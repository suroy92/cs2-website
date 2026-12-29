/**
 * This site's content: lib/content.ts fed with the real files in src/data/.
 * Pages and components import from here.
 */
import { profile as realProfile } from "../data/profile";
import video from "../data/cs2_video.txt?raw";
import { buildContent } from "./content";

/** May be missing: then a config is generated from profile.ts (lib/autoexec.ts). */
const autoexec = Object.values(
  import.meta.glob<string>("../data/autoexec.cfg", { query: "?raw", import: "default", eager: true }),
)[0];

export const {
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
} = buildContent({ profile: realProfile, video, autoexec, base: import.meta.env.BASE_URL });
