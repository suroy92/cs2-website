/**
 * The sens tester's page logic (pages/sens.astro): the form, the three.js room,
 * mouse capture, sound and the panel. Loaded only on devices that can run it.
 * What it decides with is in lib/: finder.ts (the A/B rounds), targets.ts (where
 * targets go, hits), calibration.ts (the ruler test), sens.ts and sens-stats.ts.
 */
import {
  BackSide,
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  WebGLRenderer,
} from "three";
import { M_YAW, M_PITCH, PITCH_LIMIT, VFOV, cm360, eDPI, degPerCount, screenView, aspectLabel, rad, deg, type Scaling } from "./sens";
import { createFinder, ROUNDS, TARGETS } from "./finder";
import { placeTarget, isHit, EYE, ROOM_HEIGHT } from "./targets";
import { calibrate } from "./calibration";
import { copyText } from "./feedback";
import {
  fmt,
  mulberry32,
  analyseFlick,
  statLine,
  summarise,
  radarSvg,
  flickLine,
  type Track,
  type RunStats,
  type Summary,
  type Side,
} from "./sens-stats";
import hitSoundUrl from "../assets/sfx/hit.mp3?url";
import { createViewmodel } from "./viewmodel";

/** Call once, on a page with the tester's markup. */
export function startTester() {
  const $ = <T extends Element>(sel: string) => document.querySelector<T>(sel)!;
  const app = $<HTMLElement>("[data-app]");
  const form = $<HTMLFormElement>("[data-setup]");
  const view = $<HTMLElement>("[data-view]");
  const canvas = $<HTMLCanvasElement>("[data-canvas]");
  const xh = document.querySelector<SVGSVGElement>("[data-xh]"); // none when a crosshair value is unknown
  const hitEl = $<HTMLElement>("[data-hit]");
  const hud = $<HTMLElement>("[data-hud]");
  const banner = $<HTMLElement>("[data-banner]");
  const menu = $<HTMLElement>("[data-menu]");
  const goRow = $<HTMLElement>("[data-go-row]");
  const goBtn = $<HTMLButtonElement>("[data-go]");
  const goLabel = $<HTMLElement>("[data-go-label]");
  const statusEl = $<HTMLElement>("[data-status]");
  const out = (k: string) => $<HTMLElement>(`[data-out="${k}"]`);
  const hudOut = (k: string) => $<HTMLElement>(`[data-hud="${k}"]`);

  const STORE = "sens-tester:v1";

  /* ---------- which browser ---------- */
  const ff = /Firefox\/(\d+)/.exec(navigator.userAgent);
  const chromium = /Chrome\/\d+/.test(navigator.userAgent) && !ff;

  /* ---------- setup state ---------- */
  interface Setup {
    dpi: number;
    sens: number;
    gameW: number;
    gameH: number;
    monW: number;
    monH: number;
    scaling: Scaling;
    correction: number; // browser count-scaling correction (1 = none)
    correctionDpr: number; // the devicePixelRatio the correction was measured at
    hitVolume: number; // 0–100, 0 = off
  }
  const detected = () => ({
    monW: Math.round(screen.width * devicePixelRatio),
    monH: Math.round(screen.height * devicePixelRatio),
  });
  const defaults = { ...JSON.parse(app.dataset.defaults!), ...detected(), correction: 1, correctionDpr: devicePixelRatio, hitVolume: 50 } as Setup;
  let setup: Setup = defaults;
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || "null");
    if (saved && typeof saved === "object") setup = { ...defaults, ...saved };
  } catch {}
  // a correction only holds at the display scaling it was measured at
  if (Math.abs(setup.correctionDpr - devicePixelRatio) > 0.01) setup.correction = 1;

  const fields = form.elements as unknown as Record<string, HTMLInputElement | HTMLSelectElement>;
  for (const k of ["dpi", "sens", "gameW", "gameH", "monW", "monH", "scaling", "hitVolume"] as const) fields[k].value = String(setup[k]);
  const hitVolOut = $<HTMLOutputElement>("[data-hitvol-out]");
  const showVolume = () => (hitVolOut.textContent = setup.hitVolume > 0 ? `${setup.hitVolume}%` : "Off");
  showVolume();

  const save = () => {
    try {
      localStorage.setItem(STORE, JSON.stringify(setup));
    } catch {}
  };

  function readForm() {
    const num = (k: string, fallback: number) => {
      const v = parseFloat((fields[k] as HTMLInputElement).value);
      return Number.isFinite(v) && v > 0 ? v : fallback;
    };
    setup = {
      ...setup,
      dpi: num("dpi", setup.dpi),
      sens: num("sens", setup.sens),
      gameW: Math.round(num("gameW", setup.gameW)),
      gameH: Math.round(num("gameH", setup.gameH)),
      monW: Math.round(num("monW", setup.monW)),
      monH: Math.round(num("monH", setup.monH)),
      scaling: fields.scaling.value as Scaling,
      hitVolume: Math.max(0, Math.min(100, Math.round(Number(fields.hitVolume.value) || 0))),
    };
    showVolume();
    setGain();
    save();
    applySetup();
  }
  form.addEventListener("input", (e) => {
    const el = e.target as HTMLInputElement;
    if (el.hasAttribute("data-calib-cm") || el.name === "mode") return;
    readForm();
  });
  $<HTMLButtonElement>("[data-detect]").addEventListener("click", () => {
    const d = detected();
    fields.monW.value = String(d.monW);
    fields.monH.value = String(d.monH);
    readForm();
  });

  /* ---------- three.js scene: a plain grid room with angle posts ---------- */
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(1); // we size the drawing buffer to the in-game resolution ourselves
  renderer.outputColorSpace = SRGBColorSpace;
  const scene = new Scene();
  scene.background = new Color("#0b0a1f");
  const camera = new PerspectiveCamera(VFOV, 16 / 9, 0.05, 200);
  camera.rotation.order = "YXZ";
  // the pistol: its own scene + camera, drawn over the room (see lib/viewmodel.ts)
  const pistol = createViewmodel(JSON.parse(app.dataset.viewmodel!));

  function gridTexture() {
    const s = 256;
    const cv = document.createElement("canvas");
    cv.width = cv.height = s;
    const g = cv.getContext("2d")!;
    g.fillStyle = "#15123a";
    g.fillRect(0, 0, s, s);
    g.strokeStyle = "rgba(185,166,255,0.18)";
    g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      const p = (i * s) / 4;
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, s); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(s, p); g.stroke();
    }
    g.strokeStyle = "rgba(185,166,255,0.42)";
    g.lineWidth = 4;
    g.strokeRect(0, 0, s, s);
    const tex = new CanvasTexture(cv);
    tex.colorSpace = SRGBColorSpace;
    tex.wrapS = tex.wrapT = RepeatWrapping;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return tex;
  }
  {
    // Room: a 40 m cylinder (every direction is equally far → fair flicks), eye height 1.7 m.
    const R = 20, H = ROOM_HEIGHT;
    const wallTex = gridTexture();
    wallTex.repeat.set(32, 4);
    const wall = new Mesh(new CylinderGeometry(R, R, H, 128, 1, true), new MeshBasicMaterial({ map: wallTex, side: BackSide }));
    wall.position.y = H / 2 - EYE;
    scene.add(wall);
    const floorTex = gridTexture();
    floorTex.repeat.set(20, 20);
    const floor = new Mesh(new CylinderGeometry(R, R, 0.02, 128), new MeshBasicMaterial({ map: floorTex }));
    floor.position.y = -EYE;
    scene.add(floor);
    const ceil = floor.clone();
    ceil.position.y = H - EYE;
    scene.add(ceil);

    // Angle posts every 10° at radius 12 (0° = red, every 90° = lilac, every 45° = cream).
    const posts = new Group();
    for (let a = 0; a < 360; a += 10) {
      const major = a % 90 === 0;
      const half = a % 45 === 0;
      const color = a === 0 ? "#e8263b" : major ? "#b9a6ff" : half ? "#f5e6d3" : "#5b4fa0";
      const hgt = a === 0 ? 3.4 : major ? 2.6 : half ? 2 : 1.2;
      const post = new Mesh(new BoxGeometry(a === 0 ? 0.32 : 0.18, hgt, a === 0 ? 0.32 : 0.18), new MeshBasicMaterial({ color }));
      const th = rad(a);
      // camera looks down -Z at yaw 0; turning right (clockwise) increases the angle
      post.position.set(Math.sin(th) * 12, hgt / 2 - EYE, -Math.cos(th) * 12);
      posts.add(post);
    }
    scene.add(posts);
  }

  /* ---------- view: render at the in-game resolution, show it like the GPU does ---------- */
  let shown = screenView(setup);
  function applySetup() {
    shown = screenView(setup);
    out("edpi").textContent = fmt(eDPI(setup.dpi, setup.sens), 1);
    out("cm360").textContent = `${fmt(cm360(setup.dpi, setup.sens), 1)} cm`;
    out("dpc").textContent = `${fmt(degPerCount(setup.sens), 5)}°`;
    out("fov").textContent = `${fmt(shown.hfov, 1)}° × ${fmt(shown.vfov, 1)}° (${setup.scaling === "native" ? aspectLabel(setup.monW, setup.monH) : aspectLabel(setup.gameW, setup.gameH)})`;
    out("stretch").textContent = shown.hStretch > 1.001 ? `${fmt(shown.hStretch, 2)}× wider` : "none";
    out("speed").textContent = `${fmt(shown.hSpeedVsNative, 2)}×`;

    renderer.setSize(shown.renderW, shown.renderH, false);
    camera.aspect = shown.renderAspect;
    camera.fov = shown.vfov;
    camera.updateProjectionMatrix();
    pistol.setAspect(shown.renderAspect);
    layoutView();
  }

  /** Stretched fills the screen; black bars / native keep the image's own shape, centred. */
  function layoutView() {
    const box = app.getBoundingClientRect();
    const share = setup.scaling === "stretched" ? 1 : Math.min(1, (box.height * shown.renderAspect) / box.width);
    view.style.setProperty("--view-w", String(share));
    // crosshair: drawn in game pixels, scaled with the image (stretched too)
    const r = view.getBoundingClientRect();
    if (xh) {
      const px = Number(xh.dataset.px);
      xh.style.width = `${(px * r.width) / shown.renderW}px`;
      xh.style.height = `${(px * r.height) / shown.renderH}px`;
    }
    draw();
  }
  new ResizeObserver(layoutView).observe(app);

  /* ---------- mouse → view: exactly CS2's 0.022 × sens per count ---------- */
  type RawStatus = "on" | "off" | "unknown";
  let yaw = 0; // degrees, clockwise = turning right
  let pitch = 0; // degrees, up = positive
  let activeSens = setup.sens; // the sens being tested right now
  let raw: RawStatus = "unknown";
  let aiming = false;
  let frame = 0;

  const applyCamera = () => camera.rotation.set(rad(pitch), rad(-yaw), 0);
  function draw() {
    applyCamera();
    renderer.render(scene, camera);
    // pistol on top: clear depth so it never sinks into the room
    pistol.update();
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(pistol.scene, pistol.camera);
    renderer.autoClear = true;
  }
  const loop = () => {
    draw();
    frame = aiming ? requestAnimationFrame(loop) : 0;
  };

  function onMove(e: MouseEvent) {
    if (!aiming || frozen) return; // view is held during the countdown
    const k = setup.correction;
    yaw += e.movementX * k * M_YAW * activeSens;
    pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch - e.movementY * k * M_PITCH * activeSens));
    hudOut("turn").textContent = `${fmt(yaw, 1)}°`;
    if (track) track.s.push(e.timeStamp, yaw, pitch);
  }

  /* ---------- targets ---------- */
  const target = new Mesh(new SphereGeometry(1, 32, 20), new MeshBasicMaterial({ color: "#ff1a1a" }));
  target.visible = false;
  scene.add(target);
  let spawnedAt = 0;
  let spawnTimer = 0;

  let rand = mulberry32(1);

  /** Puts the next target on screen (lib/targets.ts) and starts recording the aim path for the flick analysis. */
  function spawnTarget() {
    banner.hidden = true; // never let the start banner cover a target
    const t = placeTarget(rand, { yaw, pitch, vfov: shown.vfov, aspect: shown.renderAspect });
    target.position.set(t.x, t.y, t.z);
    target.scale.setScalar(t.r);
    target.visible = true;
    spawnedAt = performance.now();
    track = { t0: spawnedAt, y0: yaw, p0: pitch, dx: t.dYaw, dy: t.dPitch, s: [] };
  }

  let track: Track | null = null;

  const aimHits = () => isHit({ ...target.position, r: target.scale.x }, { yaw, pitch });

  interface Run { stats: RunStats; total: number | null; onDone?: (s: RunStats) => void }
  let run: Run | null = null;

  function startRun(sens: number, total: number | null, seed: number, onDone?: (s: RunStats) => void, firstDelay = 600) {
    clearTimeout(spawnTimer);
    activeSens = sens;
    rand = mulberry32(seed);
    run = { stats: { shots: 0, hits: 0, times: [], flicks: [] }, total, onDone };
    track = null;
    target.visible = false;
    spawnTimer = window.setTimeout(() => run && spawnTarget(), firstDelay);
    updateTaskHud();
  }
  function stopRun() {
    clearTimeout(spawnTimer);
    cancelCountdown();
    run = null;
    track = null;
    target.visible = false;
  }

  /** Point of origin: face the red post (0°), level. */
  function resetView() {
    yaw = 0;
    pitch = 0;
    hudOut("turn").textContent = "0.0°";
    draw();
  }

  /* ---------- 5-4-3-2-1 countdown (view held still, like freeze time) ---------- */
  const COUNTDOWN = 5;
  let countdownTimer = 0;
  let frozen = false;
  function countdown(label: string, then: () => void) {
    cancelCountdown();
    frozen = true;
    banner.classList.add("is-count");
    let n = COUNTDOWN;
    const tick = () => {
      if (n > 0) {
        showBanner(String(n), label, 0);
        n--;
      } else {
        cancelCountdown();
        then();
      }
    };
    tick();
    countdownTimer = window.setInterval(tick, 1000);
  }
  function cancelCountdown() {
    clearInterval(countdownTimer);
    countdownTimer = 0;
    frozen = false;
    banner.classList.remove("is-count");
    banner.hidden = true;
  }

  function updateTaskHud() {
    const el = hudOut("task");
    if (!run) return (el.textContent = "");
    const s = run.stats;
    if (mode === "finder") el.textContent = `Round ${finder.round} of ${ROUNDS} · Sens ${finder.phase} · ${s.hits}/${TARGETS}`;
    else el.textContent = statLine(s);
  }

  /* ---------- hit sound (Web Audio: decoded once, near-zero latency, hits can overlap) ---------- */
  let audioCtx: AudioContext | null = null;
  let hitGain: GainNode | null = null;
  let hitBuffer: AudioBuffer | null = null;
  let hitOffset = 0; // seconds of leading silence to skip (MP3 padding)
  let audioLoading: Promise<void> | null = null;

  /** First moment the sound is actually audible (5% of its peak), minus 2 ms. */
  function soundStart(buf: AudioBuffer) {
    const ch = buf.getChannelData(0);
    let peak = 0;
    for (let i = 0; i < ch.length; i++) peak = Math.max(peak, Math.abs(ch[i]));
    let i = 0;
    while (i < ch.length && Math.abs(ch[i]) < peak * 0.05) i++;
    return Math.max(0, i / buf.sampleRate - 0.002);
  }
  function setGain() {
    if (hitGain) hitGain.gain.value = (setup.hitVolume / 100) ** 2; // squared = feels linear to the ear
  }
  /** Must start from a click (browsers block audio until the user interacts). */
  function initAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return Promise.resolve();
      audioCtx = new AC({ latencyHint: "interactive" });
      hitGain = audioCtx.createGain();
      hitGain.connect(audioCtx.destination);
      setGain();
    }
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    audioLoading ??= fetch(hitSoundUrl)
      .then((r) => r.arrayBuffer())
      .then((data) => audioCtx!.decodeAudioData(data))
      .then((buf) => {
        hitBuffer = buf;
        hitOffset = soundStart(buf);
      })
      .catch(() => {}); // no sound is fine; never block aiming
    return audioLoading;
  }
  function playHit() {
    if (!audioCtx || !hitGain || !hitBuffer || setup.hitVolume <= 0) return;
    const src = audioCtx.createBufferSource();
    src.buffer = hitBuffer;
    src.connect(hitGain);
    src.start(0, hitOffset);
  }
  $<HTMLButtonElement>("[data-hitvol-test]").addEventListener("click", async () => {
    await initAudio();
    playHit();
  });

  let hitTimer = 0;
  function showHitMarker() {
    hitEl.classList.add("is-on");
    clearTimeout(hitTimer);
    hitTimer = window.setTimeout(() => hitEl.classList.remove("is-on"), 130);
  }

  function shoot() {
    if (!run || !target.visible) return;
    run.stats.shots++;
    if (aimHits()) {
      run.stats.hits++;
      run.stats.times.push(performance.now() - spawnedAt);
      const f = track && analyseFlick(track);
      if (f) run.stats.flicks.push(f);
      track = null;
      target.visible = false;
      showHitMarker();
      playHit();
      if (run.total !== null && run.stats.hits >= run.total) {
        const done = run.onDone;
        const stats = run.stats;
        run = null;
        updateTaskHud();
        done?.(stats);
        return;
      }
      spawnTimer = window.setTimeout(() => run && spawnTarget(), 140);
    }
    updateTaskHud();
  }

  let bannerTimer = 0;
  function showBanner(title: string, text: string, ms = 1600) {
    $<HTMLElement>("[data-banner-title]").textContent = title;
    $<HTMLElement>("[data-banner-text]").textContent = text;
    banner.hidden = false;
    clearTimeout(bannerTimer);
    if (ms) bannerTimer = window.setTimeout(() => (banner.hidden = true), ms);
  }

  /* ---------- modes & the sensitivity finder ---------- */
  type Mode = "free" | "finder";
  let mode: Mode = "free";
  const finder = createFinder();

  const r3 = (n: number) => Math.round(n * 1000) / 1000;

  /** Every test starts from the point of origin after a 5-second countdown. */
  function startTest(side: Side) {
    stopRun();
    activeSens = finder.ab[side];
    resetView();
    updateTaskHud();
    hudOut("task").textContent = `Round ${finder.round} of ${ROUNDS} · Sens ${side} · get ready`;
    countdown(`Round ${finder.round} of ${ROUNDS} · Sens ${side} · ${TARGETS} targets`, () =>
      startRun(finder.ab[side], TARGETS, finder.seed, (s) => endTest(side, s), 0),
    );
  }
  function endTest(side: Side, s: RunStats) {
    finder.complete(side, s);
    if (side === "A") {
      startTest("B"); // resets the view and counts down again
    } else {
      banner.hidden = true;
      document.exitPointerLock(); // → menu shows the A/B choice
    }
  }
  function pick(side: Side) {
    finder.pick(side);
    renderPanel();
    if (finder.phase !== "done") go(); // this click starts the next round
  }

  function renderPanel() {
    const box = $<HTMLElement>("[data-finder]");
    box.hidden = mode !== "finder";
    const show = (sel: string, on: boolean) => ($<HTMLElement>(sel).hidden = !on);
    const p = finder.phase;
    show("[data-finder-intro]", p === "idle");
    show("[data-finder-choice]", p === "choose");
    show("[data-finder-done]", p === "done");
    goRow.hidden = mode === "finder" && (p === "choose" || p === "done");

    if (mode === "free") goLabel.textContent = "Go";
    else if (p === "idle") goLabel.textContent = "Start finder";
    else goLabel.textContent = "Resume";

    if (mode === "finder" && (p === "A" || p === "B"))
      status(`Paused in round ${finder.round} of ${ROUNDS}. Resume restarts the current test.`);

    if (p === "choose") {
      $<HTMLElement>("[data-choice-title]").textContent = `Round ${finder.round} of ${ROUNDS}: which felt better?`;
      const sums: Partial<Record<Side, Summary>> = {};
      for (const s of ["A", "B"] as const) if (finder.stats[s]) sums[s] = summarise(finder.stats[s]!);
      for (const s of ["A", "B"] as const) {
        $<HTMLElement>(`[data-stats="${s}"]`).textContent = finder.stats[s] ? statLine(finder.stats[s]!) : "";
        $<HTMLElement>(`[data-radar="${s}"]`).innerHTML = radarSvg(s, sums);
        $<HTMLElement>(`[data-flick="${s}"]`).innerHTML = sums[s] ? flickLine(sums[s]!) : "";
      }
      $<HTMLButtonElement>('[data-pick="A"]').focus({ preventScroll: true });
    }
    if (p === "done") {
      const res = finder.result;
      $<HTMLElement>("[data-result]").textContent = String(res);
      $<HTMLElement>("[data-result-meta]").textContent = `eDPI ${fmt(eDPI(setup.dpi, res), 0)} · ${fmt(cm360(setup.dpi, res), 1)} cm/360 at ${setup.dpi} DPI`;
      $<HTMLElement>("[data-result-cmd]").textContent = `sensitivity ${res}`;
      const fm = finder.flickMatch;
      const fmEl = $<HTMLElement>("[data-flickmatch]");
      fmEl.hidden = fm === null;
      if (fm !== null)
        fmEl.innerHTML = `Flick-match estimate: <b>${fm}</b>. That's where your first flicks would land right on target, from how much you over- and underflicked at each sens you tried. A second opinion: if what you picked felt better, trust that.`;
      $<HTMLElement>("[data-history]").innerHTML = finder.history
        .map((r) => `<tr><td>${r.round}</td><td>${r3(r.A)}</td><td>${r3(r.B)}</td><td>${r.picked} (${r3(r.picked === "A" ? r.A : r.B)})</td></tr>`)
        .join("");
      $<HTMLButtonElement>("[data-copy-result]").focus({ preventScroll: true });
    }
  }

  form.querySelectorAll<HTMLInputElement>('input[name="mode"]').forEach((r) =>
    r.addEventListener("change", () => {
      mode = r.value as Mode;
      finder.reset();
      status("");
      renderPanel();
    }),
  );
  form.querySelectorAll<HTMLButtonElement>("[data-pick]").forEach((b) => b.addEventListener("click", () => pick(b.dataset.pick as Side)));
  $<HTMLButtonElement>("[data-replay]").addEventListener("click", () => {
    finder.replay();
    renderPanel();
    go();
  });
  $<HTMLButtonElement>("[data-restart]").addEventListener("click", () => {
    finder.reset();
    renderPanel();
  });
  $<HTMLButtonElement>("[data-try-result]").addEventListener("click", () => {
    fields.sens.value = String(finder.result);
    readForm();
    (form.querySelector('input[name="mode"][value="free"]') as HTMLInputElement).checked = true;
    mode = "free";
    finder.reset();
    renderPanel();
    status(`Sensitivity set to ${finder.result}. Press Go to try it.`);
    goBtn.focus({ preventScroll: true });
  });
  $<HTMLButtonElement>("[data-copy-result]").addEventListener("click", () => {
    const cmd = `sensitivity ${finder.result}`;
    copyText(cmd, `Copied: ${cmd}`);
  });

  /* ---------- pointer lock ---------- */
  /** Pointer lock with raw input when the browser supports it. Resolves to the raw status. */
  async function lockPointer(el: HTMLElement): Promise<RawStatus> {
    try {
      const p = (el.requestPointerLock as (o?: { unadjustedMovement?: boolean }) => Promise<void> | void)({ unadjustedMovement: true });
      if (p && typeof (p as Promise<void>).then === "function") await p;
      // Old Firefox ignored the option silently, so raw input can't be confirmed there.
      if (ff && Number(ff[1]) < 152) return "unknown";
      return p ? "on" : "unknown";
    } catch (err) {
      if ((err as DOMException)?.name === "NotSupportedError") {
        const p2 = (el.requestPointerLock as () => Promise<void> | void)();
        if (p2 && typeof (p2 as Promise<void>).then === "function") await p2;
        return "off";
      }
      throw err;
    }
  }

  const RAW_TEXT: Record<RawStatus, string> = {
    on: "Raw input: on. Mouse acceleration is bypassed, just like in CS2.",
    off: "Raw input isn't available in this browser, so Windows' pointer settings apply. Turn off \"Enhance pointer precision\" or use Chrome / Edge / Firefox 152+.",
    unknown: "Raw input couldn't be confirmed in this browser. For a guaranteed 1-to-1, use Chrome, Edge or Firefox 152+.",
  };
  function status(msg: string) {
    statusEl.textContent = msg;
  }

  /* ---------- Go: fullscreen + mouse capture (both need this click) ---------- */
  let busy = false;
  let windowMode = false;
  async function go() {
    if (busy) return;
    initAudio(); // browsers only allow audio after a click: this one counts
    busy = true;
    readForm();
    if (mode === "finder" && (finder.phase === "idle" || finder.phase === "done")) finder.begin(setup.sens);
    if (!document.fullscreenElement) {
      try {
        await app.requestFullscreen({ navigationUI: "hide" });
        windowMode = false;
      } catch {
        windowMode = true; // still works, but the view can't match the monitor 1-to-1
      }
    }
    // Chrome / Edge: keep Esc for ourselves, so one press opens settings and holding it leaves fullscreen.
    const kb = (navigator as Navigator & { keyboard?: { lock?: (keys: string[]) => Promise<void> } }).keyboard;
    if (document.fullscreenElement && kb?.lock) kb.lock(["Escape"]).catch(() => {});
    try {
      raw = await lockPointer(canvas);
    } catch {
      // Chrome refuses to re-capture the mouse for ~1 s after Esc
      goBtn.disabled = true;
      status("One moment…");
      setTimeout(() => {
        goBtn.disabled = false;
        status("Ready: press Go again.");
        goBtn.focus();
      }, 1200);
    }
    busy = false;
  }
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    go();
  });

  /** Called when the mouse gets captured: start whatever comes next. */
  function onLocked() {
    status("");
    if (mode === "free") {
      resetView(); // every Go starts facing the red post
      showBanner("Free aim", "Click to shoot", 1400);
      startRun(setup.sens, null, (Math.random() * 2 ** 31) | 0);
    } else if (finder.phase === "A" || finder.phase === "B") {
      startTest(finder.phase);
    }
  }
  function openMenu() {
    stopRun();
    banner.hidden = true;
    menu.hidden = false;
    hud.hidden = true;
    renderPanel();
    if (!(mode === "finder" && finder.phase !== "idle" && finder.phase !== "done")) {
      status(raw === "unknown" && !ff && !chromium ? RAW_TEXT.unknown : raw !== "unknown" ? RAW_TEXT[raw] : "");
    }
    if (!goRow.hidden) goBtn.focus({ preventScroll: true });
  }

  document.addEventListener("pointerlockchange", () => {
    const now = document.pointerLockElement;
    if (now === canvas) {
      aiming = true;
      menu.hidden = true;
      hud.hidden = false;
      hudOut("raw").textContent = raw === "on" ? "raw input" : raw === "off" ? "accelerated input" : "raw input unconfirmed";
      hudOut("window").hidden = !windowMode;
      document.addEventListener("mousemove", onMove);
      if (!frame) frame = requestAnimationFrame(loop);
      onLocked();
    } else if (aiming) {
      aiming = false;
      document.removeEventListener("mousemove", onMove);
      openMenu();
    }
    if (now === calibPad) calibActive();
    else if (calibRunning) calibFinish();
  });

  // Shooting (ignored during the countdown)
  document.addEventListener("mousedown", (e) => {
    if (!aiming || frozen || e.button !== 0) return;
    pistol.kick(); // visual only: no aim punch
    shoot();
  });

  // With Keyboard Lock (Chrome / Edge), Esc reaches the page instead of the browser.
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.pointerLockElement === canvas) {
      e.preventDefault();
      document.exitPointerLock();
    }
  });
  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement) {
      const kb = (navigator as Navigator & { keyboard?: { unlock?: () => void } }).keyboard;
      kb?.unlock?.();
      if (document.pointerLockElement) document.exitPointerLock();
    }
    requestAnimationFrame(layoutView);
  });

  /* ---------- calibration: does the browser report real mouse counts? ---------- */
  const calibPad = $<HTMLElement>("[data-calib-pad]");
  const calibLive = $<HTMLElement>("[data-calib-live]");
  const calibResult = $<HTMLElement>("[data-calib-result]");
  const calibCm = $<HTMLInputElement>("[data-calib-cm]");
  let calibRunning = false;
  let calibRaw: RawStatus = "unknown";
  let sumX = 0;
  let sumY = 0;

  function onCalibMove(e: MouseEvent) {
    sumX += e.movementX;
    sumY += e.movementY;
    calibLive.textContent = `Moving… ${Math.abs(sumX).toLocaleString("en-US")} counts. Click when you reach the mark.`;
  }
  function calibActive() {
    calibRunning = true;
    sumX = sumY = 0;
    calibPad.classList.add("is-active");
    document.addEventListener("mousemove", onCalibMove);
    document.addEventListener("mousedown", stopCalib, { once: true });
  }
  function stopCalib() {
    document.exitPointerLock();
  }
  function calibFinish() {
    calibRunning = false;
    document.removeEventListener("mousemove", onCalibMove);
    calibPad.classList.remove("is-active");
    const dpr = devicePixelRatio;
    const { correction, message } = calibrate({ sumX, sumY, cm: parseFloat(calibCm.value) || 10, dpi: setup.dpi, dpr, raw: calibRaw === "on" });
    calibResult.innerHTML = message;
    if (correction === null) return;
    setup.correction = correction;
    setup.correctionDpr = dpr;
    save();
  }
  $<HTMLButtonElement>("[data-calib-start]").addEventListener("click", async () => {
    calibResult.textContent = "";
    try {
      calibRaw = await lockPointer(calibPad);
    } catch {
      calibResult.textContent = "Couldn't capture the mouse. Wait a second and try again.";
    }
  });

  // Dev-only test hook (stripped from production builds): where the target is, where we aim.
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__sensTest = () => {
      const p = target.position;
      return {
        visible: target.visible,
        y: p.y,
        r: target.scale.x,
        floorY: -EYE,
        targetYaw: deg(Math.atan2(p.x, -p.z)),
        targetPitch: deg(Math.asin(p.y / p.length())),
        // where the target sits on screen right now (-1…1 = inside the view)
        screen: (() => {
          applyCamera();
          camera.updateMatrixWorld();
          const v = p.clone().project(camera);
          return { x: v.x, y: v.y, inFront: v.z < 1 };
        })(),
        yaw,
        pitch,
        activeSens,
        phase: finder.phase,
        round: finder.round,
        ab: { ...finder.ab },
        low: finder.low,
        high: finder.high,
        flicks: run ? [...run.stats.flicks] : null,
        finderStats: finder.stats,
        flickLog: finder.flickLog,
        flickMatch: finder.flickMatch,
      };
    };
  }

  applySetup();
  renderPanel();
  if (ff && Number(ff[1]) < 152) status(RAW_TEXT.unknown);
  goBtn.focus({ preventScroll: true });
}
