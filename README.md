# metron1x — personal CS2 site

A fully static site for my Counter-Strike 2 settings, gear, PC and videos, with my profiles and socials in the footer, plus a [sensitivity tester](#sensitivity-tester-sens) at `/sens`. It's built with **Astro**, plain CSS and a few kilobytes of vanilla JS; three.js loads only on the tester page.

```bash
npm install
npm run dev        # http://localhost:4321
```

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with live reload |
| `npm run build` | Prepares the background slices, then builds static files into `dist/` |
| `npm run preview` | Serves `dist/` locally to test the production build |
| `npm run check` | Type-checks everything |
| `npm run sync-cfg` | Copies your real `autoexec.cfg` and `cs2_video.txt` from Steam into `src/data/` (see below) |
| `npm run images` | Regenerates the phone background slices on their own (`dev` and `build` already do this) |

---

## Editing content

**Everything personal lives in [`src/data/profile.ts`](src/data/profile.ts).** You never need to touch a component.

### Hiding rules
The site hides anything it doesn't know yet:

- Any string that is `"TODO"`, contains `TODO` (in capitals), or is empty is **hidden**.
- Fields commented `0 = unknown` (DPI, sensitivity) are hidden while they're `0`.
- `mouse.todo: ["pollingRate"]` hides the fields named in it. Delete a name once you've confirmed the value.
- `viewmodel.todo: true` hides the whole Viewmodel tab, and the sens tester places its pistol at CS2's default position instead of yours. Delete that line once the numbers are right.
- A settings tab with nothing left in it disappears.
- **eDPI** is calculated as `dpi × sensitivity`. It appears in the Mouse tab once both are known and neither is listed in `mouse.todo`.
- If a crosshair value the preview needs is missing, the Crosshair tab still lists the rest but drops the preview.

### Update my settings
Change the values in `mouse`, `crosshair`, `viewmodel`, `video`, `launchOptions` or `binds`. For example:

```ts
mouse: { dpi: 1000, sensitivity: 0.9, ... }          // eDPI 900 now shows up
crosshair: { code: "CSGO-xxxxx-xxxxx-xxxxx-xxxxx-xxxxx", ... }  // "Copy crosshair code" button appears
launchOptions: "-novid -high +fps_max 0",             // Launch Options tab appears
binds: [{ action: "Jump throw", key: "Mouse 4" }],    // Binds tab appears
```

**Your real config files.** `src/data/autoexec.cfg` is what the **Download autoexec.cfg** button serves, byte for byte, including your comments and binds. `src/data/cs2_video.txt` feeds the Video tab. After changing settings in-game, refresh both with:

```bash
npm run sync-cfg   # copies them from your Steam folders, then commit & push
```

The script is set up with this PC's Steam paths. If they change, override them with `CS2_AUTOEXEC` / `CS2_VIDEO_CFG`. If `src/data/autoexec.cfg` is deleted, the button falls back to a config generated from the known values in `profile.ts`.

The Crosshair and Viewmodel tabs, the crosshair preview and the sens tester all read `profile.ts`, while the download serves `autoexec.cfg`. When you change your crosshair in-game, update `profile.crosshair` **and** run `npm run sync-cfg`, so the page and the download match.

**Video settings** come straight from your game's own file. Copy
`C:\Program Files (x86)\Steam\userdata\<your-id>\730\local\cfg\cs2_video.txt` over
[`src/data/cs2_video.txt`](src/data/cs2_video.txt) and rebuild. [`src/lib/video.ts`](src/lib/video.ts) translates each entry into the name and option label shown in CS2's Video menu, in menu order. If a value isn't in its table, the row is hidden and the build prints a warning telling you what to add. Brightness, Boost Player Contrast, scaling mode and fps_max aren't stored in that file, so they live in `profile.video`.

The **crosshair preview** redraws itself from `length`, `gap`, `thickness`, `color`, `alpha`, `dot`, `outline` and `tStyle`, at actual pixel size. Its backgrounds are the in-game screenshots in `src/assets/crosshair-bg/` (Dust II first; visitors switch between them with the thumbnails). Drop another screenshot in that folder to add a map.

### Wordmark and headings
- `handle` is the site name. `handleAccent` is the end of it drawn in red in the wordmark (`"1x"` → metron**1x**); leave it out for a plain wordmark.
- `tagline` is the line under the wordmark on the first screen and the start of the page description.
- `settingsLede` is the line under the Settings heading.

### Add a video
Paste the 11-character ID from the YouTube URL:

```
https://www.youtube.com/watch?v=dQw4w9WgXcQ   →   dQw4w9WgXcQ
```

```ts
videos: [
  { id: "dQw4w9WgXcQ", title: "Ace on Mirage", description: "Optional one-liner" },
],
```

The Videos section, its nav link, and the "More on YouTube" button appear automatically once there's at least one valid ID. Also set `links.youtube` to your channel URL.

Thumbnails come from `i.ytimg.com` (max-res, with a fallback to HQ). The player only loads when someone clicks play, using the privacy-friendly `youtube-nocookie.com`.

### Add or change gear
Add an entry to `gear` or `pc`. These categories get matching icons: Mouse, Keyboard, Mousepad, Headset, Monitor, Controller. Anything else gets a generic icon.

### Add more links
Uncomment or add `faceit`, `leetify`, `twitch`, `x` or `discord` under `links`. A labelled footer link shows up for each one, with the site's logo (sites without one, like Leetify, get a generic link icon). Give a list of URLs for several accounts: the first is the main one, the rest get an "alt" tag.

---

## Page navigation (no scrolling)

Each section is a full-screen **page**: Home → Settings → Gear → Videos (once you add some). The footer is a bar fixed to the bottom of the screen on every page (copyright and a labelled logo link for every account in `profile.links`); on the last page a round back-to-top button appears above it on the right. Moving forward, the current page fades out upward and the next one fades in from below. Going back reverses it, and with reduced motion turned on it's a quick crossfade.

- **Greytone:** past the first screen the whole palette fades to neutral greys and the background art to greyscale; only the red accent keeps its colour (plus the crosshair preview and video thumbnails, which are never filtered). Going back to Home brings the colour back. The grey values live in [`src/styles/tokens.css`](src/styles/tokens.css).

- **Ways to move:** nav links, buttons, the mouse wheel or trackpad, a vertical swipe on touch screens, Page Up/Down (and ↑/↓), and the dots on the right edge on desktop.
- **Long pages:** a page taller than the screen (mostly on phones) scrolls inside itself first. The wheel or swipe only turns the page once you're at its top or bottom edge.
- **URLs:** every page has one (`/#settings`, `/#gear`…), so links can be shared and the browser's back/forward buttons work.
- **Without JavaScript:** the pages simply stack and the site scrolls like a normal page.
- **The code:** all of this lives in [`src/components/PanelRouter.astro`](src/components/PanelRouter.astro). Any `<section data-panel data-label="…">` directly inside `<main>` becomes a page.

## Sensitivity tester (`/sens`)

A full-window app where anyone can aim around a 3D room with their CS2 sensitivity, 1-to-1. It's linked from the **Mouse** tab in Settings (on phones that tab says "Available on desktop" instead). The settings panel opens over the room; **Go** (or Enter) enters fullscreen and captures the mouse; **Esc** brings the settings back. On Chrome and Edge you stay in fullscreen while you adjust; holding Esc leaves fullscreen.

There are two modes:

- **Free aim:** endless pop-up targets. Click to shoot. The HUD shows hits, accuracy and time per target.
- **Sensitivity finder:** 7 blind A/B rounds (the "Perfect Sensitivity Approach"). Each round you shoot 12 targets with Sens A and the same 12 with Sens B, then pick the one that felt better. Every test starts facing the red post after a 5-second countdown. It starts at 50% and 150% of your sens and halves the gap every round. Which side is lower stays hidden until the end. After each round a radar chart scores both sides (flick accuracy, consistency, straightness, smoothness, speed, hit rate) and says whether your flicks overshoot or stop short. The result screen shows your sens, eDPI and cm/360, with a **Copy `sensitivity X`** button, **Try it in free aim**, and a **flick-match estimate** (the sens where your flicks would land right on target) when there's enough data.

Also in the room: a first-person pistol placed from `profile.viewmodel` (drawn over the scene, so it never affects aim), and a hit sound with a volume slider (0 turns it off).

What makes it 1-to-1:

- **The same turn per mouse count:** CS2's `0.022 × sensitivity` degrees, read as raw input (no acceleration) in Chrome, Edge and Firefox 152+.
- **The same view:** CS2's fixed 73.74° vertical field of view, drawn at your in-game resolution and stretched or black-barred the way your GPU does it. Use **Go fullscreen** for the true 1:1 view.
- **Readouts:** eDPI, cm/360, degrees per count, field of view, and how much stretching speeds up sideways motion.
- **Browser check:** a ruler test that confirms the browser passes mouse counts through untouched. It corrects only browser display-scaling errors, never your mouse's own DPI variation, because CS2 sees that same mouse.

It's prefilled with your DPI, sens, in-game resolution and scaling mode from `profile.ts` and `cs2_video.txt`. Visitors' changes are saved only in their own browser. The view math is in [`src/lib/sens.ts`](src/lib/sens.ts), the scoring in [`src/lib/sens-stats.ts`](src/lib/sens-stats.ts), the pistol in [`src/lib/viewmodel.ts`](src/lib/viewmodel.ts), and the page is [`src/pages/sens.astro`](src/pages/sens.astro). Three.js loads only on this page.

## The background scene

The art is a **fixed background behind the whole site**. A dark veil fades in on every page except the first one, so text stays readable. There are two versions:

| File | Used when | How |
|---|---|---|
| `src/assets/desktop_version.png` | the screen is wider than 4:5 (laptops, desktops, landscape tablets) | covers the screen |
| `src/assets/phone_version.png` | the screen is 4:5 or taller (phones, portrait tablets) | split into a top slice (moon, sakura) and a bottom slice (horizon, samurai), pinned to the top and bottom, with the empty sky stretching between them. Nothing gets cropped, whatever the phone's shape. |

Both are converted automatically to responsive AVIF/WebP and preloaded.

### Swapping the art
1. Replace either PNG, keeping the same file name. Bigger is better: 2560×1440 (desktop) and 1440×2560 or taller (phone). The current files are 1672 px, which looks fine but slightly soft on high-DPI screens.
2. Keep the **middle of each image calm**: dark sky, no text. Content sits there.
3. Run `npm run dev` or `npm run build`. The phone slices regenerate automatically. If the new phone art puts the moon or horizon somewhere else, adjust `CUT_TOP` / `CUT_BOTTOM` in [`scripts/prepare-images.mjs`](scripts/prepare-images.mjs). Both cuts must land in plain sky.
4. If the palette shifts, update [`src/styles/tokens.css`](src/styles/tokens.css).

### Social preview (`public/og.jpg`)
This is a static 1200×630 image showing the scene with the wordmark. To remake it, open [`design/og-template.html`](design/og-template.html) in Chrome at 1200×630 and take a screenshot, or replace `public/og.jpg` with any 1200×630 image.

The original wordmark artwork, `design/background-original.png`, is kept on the local machine only: `.gitignore` leaves `design/*.png` out of the repo, and the site doesn't use it.

---

## Deploying

The build output is plain static files in `dist/`.

### Vercel
1. Push this folder to a GitHub repo.
2. In Vercel, click **Add New → Project** and import the repo. It auto-detects Astro (build `npm run build`, output `dist`).
3. Deploy. The production URL is detected automatically for canonical and Open Graph tags.

### Netlify
1. Push to GitHub. In Netlify, click **Add new site → Import an existing project** and pick the repo.
2. `netlify.toml` already sets the build command and publish folder. Deploy.

### GitHub Pages
1. Push to a GitHub repo on the `main` branch.
2. In the repo, go to **Settings → Pages → Source** and choose **GitHub Actions**.
3. The included workflow ([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)) builds and deploys on every push.
   - It assumes a *project* site at `https://<user>.github.io/<repo>/`.
   - For a *user* site (`<user>.github.io` repo), change `BASE_PATH` to `/` in the workflow.

### Custom domain / anywhere else
Set `SITE_URL` before building so canonical and OG URLs are correct:
```bash
SITE_URL=https://metron1x.gg npm run build
```

---

## Project structure

```
src/
  data/profile.ts         ← all your content
  data/autoexec.cfg       ← your real autoexec, served by the download button (npm run sync-cfg)
  data/cs2_video.txt      ← your real video settings, read by lib/video.ts (npm run sync-cfg)
  lib/content.ts          ← filters out unknowns, formats values, builds tabs/links/autoexec
  lib/video.ts            ← cs2_video.txt → CS2's Video menu names and options
  lib/crosshair.ts        ← crosshair geometry (shared by the preview and the sens tester)
  lib/sens.ts             ← sens tester view math (turn per count, FOV, stretching)
  lib/sens-stats.ts       ← sens tester scoring (flick analysis, radar chart, flick-match)
  lib/viewmodel.ts        ← sens tester pistol (three.js)
  lib/background.ts       ← background srcsets (shared by <Background> and the preloads)
  lib/types.ts            ← Profile type
  assets/                 ← desktop_version.png, phone_version.png (+ generated/ slices),
                            crosshair-bg/ (preview backgrounds), sfx/ (hit sound), avatar.png
  styles/tokens.css       ← palette, fonts, spacing
  styles/global.css       ← base styles, cards, buttons, chips, toast
  layouts/Base.astro      ← <head>, SEO/OG tags, background, petals
  components/             ← Nav, Intro, Background, SettingsTabs, KeyValueList, CrosshairPreview,
                            GearColumns, VideoCard, Footer, BrandIcon, RevealButton, SectionHeading,
                            PanelRouter, Petals, Icon
  pages/index.astro       ← assembles the home page
  pages/sens.astro        ← the sensitivity tester
scripts/prepare-images.mjs ← phone slices, sky colors, apple-touch-icon.png
scripts/sync-cfg.mjs      ← copies autoexec.cfg and cs2_video.txt from Steam
scripts/ensure-native.mjs ← Windows workaround (see below)
design/                   ← OG template (+ original artwork, local only)
```

## Windows note: "An Application Control policy has blocked this file"
Windows Smart App Control can block some of Astro's unsigned native binaries. `scripts/ensure-native.mjs` runs automatically after `npm install` and before `dev`, `build` and `check`. If it detects a blocked binary, it installs the official WebAssembly fallback, which Astro then uses on its own. On other machines (and on Vercel, Netlify and GitHub) it does nothing.
