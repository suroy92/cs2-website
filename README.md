# metron1x — personal CS2 site

A fully static site for my Counter-Strike 2 settings, gear, PC and videos, with my profiles and socials in the footer, plus a [sensitivity tester](#sensitivity-tester-sens) at `/sens`. It's built with **Astro**, plain CSS and a few kilobytes of vanilla JS; three.js loads only on the tester page.

```bash
npm install
npm run dev        # http://localhost:4321
```

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with live reload |
| `npm run build` | Prepares the derived images, then builds static files into `dist/` |
| `npm run preview` | Serves `dist/` locally to test the production build |
| `npm run check` | Type-checks everything |
| `npm test` | Runs the tests in `tests/`: hiding rules, crosshair code, autoexec, finder rounds, targets, calibration |
| `npm run sync-cfg` | Copies your real `autoexec.cfg` and `cs2_video.txt` from Steam into `src/data/` (see below) |
| `npm run images` | Regenerates the crosshair close-ups on their own (`dev` and `build` already do this) |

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
- **eDPI** is calculated as `dpi × sensitivity`. It appears in the big numbers above the tabs once both are known and neither is listed in `mouse.todo`.
- If a crosshair value the preview needs is missing, the Crosshair tab still lists the rest but drops the preview.

### Update my settings
Change the values in `mouse`, `crosshair`, `viewmodel`, `video`, `launchOptions` or `binds`. For example:

```ts
mouse: { dpi: 1000, sensitivity: 0.9, ... }          // eDPI 900 now shows up
crosshair: { length: 3, thickness: 1, gap: 2, ... }  // preview, table and crosshair code all follow
launchOptions: "-novid -high +fps_max 0",             // Launch tab appears
binds: [{ action: "Switch weapon hand", key: "Mouse 4" }],    // Binds tab appears
```

**Your real config files.** `src/data/autoexec.cfg` is what the **Download autoexec.cfg** button serves, including your comments and binds. Only the values of its crosshair commands are filled in from `profile.ts`; everything else is byte for byte your file. `src/data/cs2_video.txt` feeds the Video tab. After changing settings in-game, refresh both with:

```bash
npm run sync-cfg   # copies them from your Steam folders, then commit & push
```

The script is set up with this PC's Steam paths. If they change, override them with `CS2_AUTOEXEC` / `CS2_VIDEO_CFG`. If `src/data/autoexec.cfg` is deleted, the button falls back to a config generated from the known values in `profile.ts`.

The Crosshair and Viewmodel tabs, the crosshair preview and the sens tester all read `profile.ts`. When you change your crosshair, viewmodel, sensitivity, binds or brightness in-game, update `profile.ts` too. For `profile.crosshair`: the crosshair code and the crosshair lines of the download follow. (Only crosshair commands already in your `autoexec.cfg` are filled in; the build warns about missing ones.)

**Video settings** come straight from your game's own file. Copy
`C:\Program Files (x86)\Steam\userdata\<your-id>\730\local\cfg\cs2_video.txt` over
[`src/data/cs2_video.txt`](src/data/cs2_video.txt) and rebuild. [`src/lib/video.ts`](src/lib/video.ts) translates each entry into the name and option label shown in CS2's Video menu, in menu order. If a value isn't in its table, the row is hidden and the build prints a warning telling you what to add. Brightness, Boost Player Contrast, scaling mode and fps_max aren't stored in that file, so they live in `profile.video`.

The **crosshair code** behind the copy buttons is generated from the `crosshair` numbers and your in-game resolution (`cs2_video.txt`), so change the numbers and you're done. If a value is missing or outside what CS2 allows, the button is hidden. The outline is always black, and settings of the dynamic styles (split, spread limit) use CS2's defaults.

The **crosshair preview** redraws itself from `length`, `gap`, `thickness`, `color`, `alpha`, `dot`, `outline` and `tStyle`, at actual pixel size. Its backgrounds are the in-game screenshots in `src/assets/crosshair-bg/` (Dust II first; visitors switch between them with the thumbnails). Beside it, the center of the scene is shown at 4× zoom; those close-ups are made from the screenshots by `npm run images` (`dev` and `build` run it on start). Drop another screenshot in that folder to add a map, with the aim point in its exact center.

### Wordmark and headings
- `handle` is the site name. `handleAccent` is the end of it drawn in red in the wordmark (`"1x"` → metron**1x**); leave it out for a plain wordmark.
- `tagline` is the start of the page description. On the first screen only screen readers and search engines get it.
- `intro` is one plain line that says what the site has, also for screen readers and search engines only.
- `cue` is the small line at the bottom of the first screen, under the scroll icon. Leave it out and it says "Scroll".
- `settingsLede` is the line under the Settings heading.
- `settingsUpdated` is the date under it, shown as month and year. `npm run sync-cfg` sets it to today when one of your files changed.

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
Add an entry to `gear` or `pc`. These categories get matching icons: Mouse, Keyboard, Mousepad, Headset, Monitor, Controller. Anything else gets a generic icon. Keep `name` to the brand and model ("Kreo Obsidian 27") and put specs in `note` ("1440p · 200 Hz · IPS"). The **first two** `gear` items are shown large; the rest are listed beside them, and `pc` is one compact strip underneath.

### Add more links
Uncomment or add `faceit`, `leetify`, `twitch`, `x` or `discord` under `links`. A labelled footer link shows up for each one, with the site's logo (sites without one, like Leetify, get a generic link icon). Give a list of URLs for several accounts: the first is the main one, the rest are marked "alt".

---

## Page layout

The home page is one normally scrolling page: Home → Settings → Gear → Videos (once you add some), then the footer (copyright and a labelled logo link for every account in `profile.links`).

- **Settings:** your sensitivity, DPI, eDPI and resolution are shown large above the tabs (unknown ones are left out). The Crosshair tab shows the crosshair at actual size and zoomed in, on the map you pick.
- **Nav:** a fixed bar with Settings, Gear, Videos and the Sens tester (the tester link is hidden on touch screens, since it needs a mouse). The link for the section you're reading is underlined. Clicking a link never adds "#…" to the address. Links like `/#gear` still open at that section, and then the "#…" is removed.
- **Scrolling:** one turn of the mouse wheel (or trackpad scroll) on the first screen glides to the next section (with animations turned off in the OS, the section fades in instead). After that the page scrolls normally. The code is in [`src/components/Intro.astro`](src/components/Intro.astro).
- **Background:** the art fills the first screen, then gives way to a night sky with a faint trace of the art behind it. The button in the bottom right corner of the first screen pauses the motion, and the choice is remembered (see [The background scene](#the-background-scene)).

## Sensitivity tester (`/sens`)

A full-window app where anyone can aim around a 3D room with their CS2 sensitivity, 1-to-1. It's linked from the nav and from a banner between Settings and Gear (on phones the banner has a button to copy the link instead). If your crosshair is too dark to see in the room, the tester draws it white. The settings panel opens over the room; **Go** (or Enter) enters fullscreen and captures the mouse; **Esc** brings the settings back. Phones and tablets see a picture of the room (`src/assets/sens-room.png`) and a button to copy the link instead of the form. On Chrome and Edge you stay in fullscreen while you adjust; holding Esc leaves fullscreen.

There are two modes:

- **Free aim:** endless pop-up targets. Click to shoot. The HUD shows hits, accuracy and time per target.
- **Sensitivity finder:** 7 blind A/B rounds (the "Perfect Sensitivity Approach"). Each round you shoot 12 targets with Sens A and the same 12 with Sens B, then pick the one that felt better. Every test starts facing the red post after a 5-second countdown. It starts at 50% and 150% of your sens and halves the gap every round. Which side is lower stays hidden until the end. After each round a radar chart scores both sides (flick accuracy, consistency, straightness, smoothness, speed, hit rate) and says whether your flicks overshoot or stop short. The result screen shows your sens, eDPI and cm/360, with a **Copy `sensitivity X`** button, **Try it in free aim**, and a **flick-match estimate** (the sens where your flicks would land right on target) when there's enough data.

Also in the room: a first-person pistol placed from `profile.viewmodel` (drawn over the scene, so it never affects aim), and a hit sound with a volume slider (0 turns it off).

What makes it 1-to-1:

- **The same turn per mouse count:** CS2's `0.022 × sensitivity` degrees, read as raw input (no acceleration) in Chrome, Edge and Firefox 152+.
- **The same view:** CS2's fixed 73.74° vertical field of view, drawn at your in-game resolution and stretched or black-barred the way your GPU does it. Use **Go fullscreen** for the true 1:1 view.
- **Readouts:** eDPI, cm/360, degrees per count, field of view, and how much stretching speeds up sideways motion.
- **Browser check:** a ruler test that confirms the browser passes mouse counts through untouched. It corrects only browser display-scaling errors, never your mouse's own DPI variation, because CS2 sees that same mouse.

It's prefilled with your DPI, sens, in-game resolution and scaling mode from `profile.ts` and `cs2_video.txt`. Visitors' changes are saved only in their own browser. The view math is in [`src/lib/sens.ts`](src/lib/sens.ts), the finder's rounds in [`src/lib/finder.ts`](src/lib/finder.ts), where targets go in [`src/lib/targets.ts`](src/lib/targets.ts), the scoring in [`src/lib/sens-stats.ts`](src/lib/sens-stats.ts), the ruler test in [`src/lib/calibration.ts`](src/lib/calibration.ts) and the pistol in [`src/lib/viewmodel.ts`](src/lib/viewmodel.ts). The markup is [`src/pages/sens.astro`](src/pages/sens.astro) and its script [`src/lib/sens-tester.ts`](src/lib/sens-tester.ts). The script and three.js load only on this page, and only on devices that can run it.

## The background scene

The art is a **fixed background behind the home page** ([`src/components/scene/`](src/components/scene/Scene.astro)). A page turns it off with `<Base scene={false}>`; the sens tester does, since it fills the window. A plain night sky fades in over it once you scroll past the first screen, so text stays readable. Every screen shows the same art, `src/assets/desktop_version.png`, scaled to cover it:

- **Wide screens:** `src/assets/desktop_version.png` covers the screen with the moon in the middle. If that would cut off the wooden sign, it starts just left of the sign instead.
- **Tall screens** (4:5 or taller: phones, portrait tablets): `src/assets/mobile_version.png`, the same scene composed for a phone. Screens less tall than the picture lose some sky and rock at the top and bottom.

Both are converted automatically to responsive AVIF/WebP and preloaded.

### Moving parts
Parts of the art move by **color cycling**: the two waterfalls, the city lights on the lake, the ramen steam, the lanterns, the big star, about 20 of the small stars, some windows in the city and the warning lights on the towers. No pixel moves; each one has a slot in a small palette, and the palette changes. The animation stops when the art is covered, when the tab is hidden, and for visitors who turned animations off in their OS. Only the parts that are on screen are drawn.

- The thin clouds drifting across the moon are separate: [`src/components/scene/Wisps.astro`](src/components/scene/Wisps.astro). Unlike the rest, they really move.
- Colors and speeds are in `LAYERS` in [`src/components/scene/LivingArt.astro`](src/components/scene/LivingArt.astro). Delete a line there *and* its `layer(...)` call in the script below to drop a part.
- Which pixels move is decided by [`scripts/make-art-maps.mjs`](scripts/make-art-maps.mjs). It has a set of coordinates for each picture, so after swapping one, adjust them and run `node scripts/make-art-maps.mjs`.

### The sign
The name hangs from the roof as a wooden sign, `src/assets/sign.png` (`sign-tall.png` on tall screens). They're pictures, so they do **not** follow `handle` in `profile.ts`: to change the name, edit the letters in [`scripts/make-sign.mjs`](scripts/make-sign.mjs) and run `node scripts/make-sign.mjs`.

### Swapping the art
1. Replace `src/assets/desktop_version.png` (2560×1440) or `src/assets/mobile_version.png` (1440×3200), keeping the file name and size.
2. The sign needs a roof to hang from. If that moves, change `SIGN_BOX` (and for the wide art `NARROW_LEFT`) in [`src/lib/art.mjs`](src/lib/art.mjs) and the sign's place in [`scripts/make-sign.mjs`](scripts/make-sign.mjs), then run that script.
3. Do the same for the moving parts in [`scripts/make-art-maps.mjs`](scripts/make-art-maps.mjs).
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
3. Deploy. From then on, every push to `main` goes live. The production URL is detected automatically for canonical and Open Graph tags.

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
  lib/site.ts             ← this site's content: content.ts fed with the files in data/
  lib/content.ts          ← filters out unknowns, formats values, builds tabs/links
  lib/known.ts            ← what counts as "known" (the hiding rules)
  lib/autoexec.ts         ← the autoexec.cfg download
  lib/video.ts            ← cs2_video.txt → CS2's Video menu names and options
  lib/crosshair.ts        ← crosshair geometry (drawn by components/Crosshair.astro)
  lib/crosshair-code.ts   ← crosshair values → CS2 share code
  lib/sens-tester.ts      ← sens tester page logic (form, room, mouse capture, sound)
  lib/finder.ts           ← sensitivity finder rules (A/B rounds)
  lib/targets.ts          ← sens tester targets: placement and hits
  lib/calibration.ts      ← sens tester ruler test
  lib/sens.ts             ← sens tester view math (turn per count, FOV, stretching)
  lib/sens-stats.ts       ← sens tester scoring (flick analysis, radar chart, flick-match)
  lib/viewmodel.ts        ← sens tester pistol (three.js)
  lib/feedback.ts         ← toast and copy to clipboard
  lib/art.mjs             ← facts about the art shared by the site and scripts/
  lib/types.ts            ← Profile type
  assets/                 ← desktop_version.png, mobile_version.png (+ generated/ images),
                            crosshair-bg/ (preview backgrounds), sfx/ (hit sound), avatar.png,
                            sens-room.png (the tester's picture on phones)
  styles/tokens.css       ← palette, fonts, spacing
  styles/global.css       ← base styles, cards, buttons, toast
  layouts/Base.astro      ← <head>, SEO/OG tags, the scene, toast
  components/             ← Nav, Intro, SettingsTabs, KeyValueList, CrosshairPreview, Crosshair,
                            GearList, VideoCard, Footer, BrandIcon, Button, SectionHeading, Icon
  components/scene/       ← the background: Scene (art, sign, night sky), LivingArt, Wisps, Petals,
                            its images and preloads
  pages/index.astro       ← assembles the home page
  pages/sens.astro        ← the sensitivity tester
scripts/prepare-images.mjs ← crosshair close-ups, maps of the moving parts, apple-touch-icon.png
tests/                    ← npm test
scripts/make-art-maps.mjs ← which pixels of the art move
scripts/make-sign.mjs     ← the wooden name signs in the art
scripts/sync-cfg.mjs      ← copies autoexec.cfg and cs2_video.txt from Steam
scripts/ensure-native.mjs ← Windows workaround (see below)
design/                   ← OG template (+ original artwork, local only)
```

## Windows note: "An Application Control policy has blocked this file"
Windows Smart App Control can block some of Astro's unsigned native binaries. `scripts/ensure-native.mjs` runs automatically after `npm install` and before `dev`, `build` and `check`. If it detects a blocked binary, it installs the official WebAssembly fallback, which Astro then uses on its own. On other machines (and on Vercel) it does nothing.
