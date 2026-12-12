/** Shape of src/data/profile.ts. Optional fields can simply be omitted. */

export type LinkKey =
  | "steam"
  | "csstats"
  | "youtube"
  | "facebook"
  | "instagram"
  | "github"
  | "faceit"
  | "leetify"
  | "twitch"
  | "x"
  | "discord";

export interface Profile {
  handle: string;
  displayName: string;
  /** the line under the wordmark on the first screen */
  tagline: string;
  /** an imported image (src/assets/…), or an image URL (used in search engines' profile data) */
  avatar: ImageMetadata | string;
  steamId64?: string;
  stats: { cs2Hours: number; steamLevel?: number; playingSince: number; apexHours?: number };
  /** One URL, or a list for several accounts (first = main, the rest are labelled "alt"). Shown in the footer. */
  links: Partial<Record<LinkKey, string | string[]>>;
  mouse: {
    dpi: number;
    sensitivity: number;
    zoomSensitivity?: number;
    pollingRate?: number;
    todo?: string[];
  };
  crosshair: {
    code: string;
    style: number;
    length: number;
    thickness: number;
    gap: number;
    outline: boolean;
    outlineThickness?: number;
    dot: boolean;
    color: string;
    alpha: number;
    tStyle: boolean;
    followRecoil?: boolean;
    sniperWidth?: number;
  };
  viewmodel: {
    fov: number;
    offsetX: number;
    offsetY: number;
    offsetZ: number;
    presetPos?: number;
    todo?: boolean;
  };
  /** Everything else in the Video tab comes from src/data/cs2_video.txt (see lib/video.ts). */
  video: {
    brightness?: string;
    boostPlayerContrast?: boolean;
    scalingMode?: string;
    maxFps?: number;
  };
  launchOptions: string;
  binds: { action: string; key: string }[];
  /** url (optional) makes the card a link to the product page */
  gear: { category: string; name: string; note?: string; url?: string }[];
  pc: { part: string; name: string }[];
  videos: { id: string; title: string; description?: string }[];
}
