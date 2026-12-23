// Matcha Timer: one hour, four 15-minute phases.
// Phase 0 whisk, 1 pour milk, 2 pour matcha, 3 stir, then 4 = done.

(() => {
  "use strict";

  const params = new URLSearchParams(location.search);
  // ?speed=60 makes the whole hour last one minute (handy for testing).
  const SPEED = Math.max(1, Number(params.get("speed")) || 1);
  const PHASE_MS = (15 * 60 * 1000) / SPEED;
  const TOTAL_MS = PHASE_MS * 4;
  const PHASES = ["Whisking matcha", "Pouring milk", "Pouring matcha", "Stirring"];
  const SIZES = { Small: 84, Medium: 112, Large: 150 };
  const STORE_KEY = "matcha-timer-state-v1";
  const PREFS_KEY = "matcha-timer-prefs-v1";

  const tauri = window.__TAURI__;
  const appWindow = tauri ? tauri.window.getCurrentWindow() : null;

  const $ = (id) => document.getElementById(id);
  const widget = $("widget");
  const pill = $("pill");
  const ring = $("ring");
  const dots = Array.from(document.querySelectorAll("#dots circle"));
  const froth = $("froth");
  const milk = $("milk");
  const matchaLayer = $("matcha-layer");
  const blend = $("blend");
  const milkStream = $("milk-stream");
  const matchaStream = $("matcha-stream");

  // Glass geometry (viewBox units)
  const GLASS_BOTTOM = 86;
  const MILK_FULL = 24;   // milk height when phase 1 ends
  const MATCHA_FULL = 14; // matcha layer height when phase 2 ends

  // ---------- state ----------
  let state = load(STORE_KEY, { status: "idle", startedAt: 0, banked: 0 });
  let prefs = load(PREFS_KEY, { chime: true, size: "Medium", onTop: true });
  if (params.has("demo")) state = { status: "running", startedAt: Date.now(), banked: Number(params.get("demo")) * PHASE_MS };
  let lastPhase = -1;

  function load(key, fallback) {
    try {
      return Object.assign({}, fallback, JSON.parse(localStorage.getItem(key)) || {});
    } catch {
      return fallback;
    }
  }
  function save() {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  }

  function elapsed() {
    const live = state.status === "running" ? Date.now() - state.startedAt : 0;
    return Math.min(TOTAL_MS, state.banked + live);
  }

  // ---------- actions ----------
  function start() {
    if (state.status === "done") reset();
    unlockAudio();
    state.status = "running";
    state.startedAt = Date.now();
    save();
    render();
  }
  function pause() {
    state.banked = elapsed();
    state.status = "paused";
    save();
    render();
  }
  function toggle() {
    state.status === "running" ? pause() : start();
  }
  function reset() {
    state = { status: "idle", startedAt: 0, banked: 0 };
    lastPhase = -1;
    save();
    render();
  }
  function skipPhase() {
    const e = elapsed();
    const next = Math.min(TOTAL_MS, (Math.floor(e / PHASE_MS) + 1) * PHASE_MS);
    state.banked = next;
    if (state.status === "running") state.startedAt = Date.now();
    if (state.status === "idle") state.status = "paused";
    save();
    render();
  }

  // ---------- drawing ----------
  function setRect(el, top, height) {
    el.setAttribute("y", top.toFixed(2));
    el.setAttribute("height", Math.max(0, height).toFixed(2));
  }

  function render() {
    const e = elapsed();
    if (e >= TOTAL_MS && state.status !== "idle" && state.status !== "done") {
      state.status = "done";
      state.banked = TOTAL_MS;
      save();
    }
    const done = state.status === "done";
    const phase = done ? 4 : Math.min(3, Math.floor(e / PHASE_MS));
    const p = done ? 1 : (e - phase * PHASE_MS) / PHASE_MS; // progress in this phase

    if (phase !== lastPhase) {
      if (lastPhase !== -1 && state.status !== "idle") {
        chime(phase === 4);
        widget.classList.remove("hop");
        void widget.offsetWidth; // restart the hop animation
        widget.classList.add("hop");
      }
      lastPhase = phase;
    }

    widget.dataset.phase = String(phase);
    widget.classList.toggle("running", state.status === "running");
    widget.classList.toggle("paused", state.status === "paused");
    widget.classList.toggle("idle", state.status === "idle");
    widget.classList.toggle("phase4", done);

    // ring + dots
    ring.style.strokeDasharray = `${((e / TOTAL_MS) * 100).toFixed(2)} 100`;
    ring.style.opacity = e > 0 ? "1" : "0";
    dots.forEach((d, i) => {
      d.classList.toggle("done", done || i < phase);
      d.classList.toggle("current", !done && i === phase && state.status !== "idle");
    });

    // phase 0: froth grows as you whisk
    froth.setAttribute("rx", (phase === 0 ? 5 + 18 * p : 23).toFixed(2));

    // phases 1-4: fill the glass
    const milkH = phase < 1 ? 0 : phase === 1 ? 2 + (MILK_FULL - 2) * p : MILK_FULL;
    const milkTop = GLASS_BOTTOM - milkH;
    const matchaH = phase < 2 ? 0 : phase === 2 ? 1 + (MATCHA_FULL - 1) * p : MATCHA_FULL;
    const matchaTop = milkTop - matchaH;
    setRect(milk, milkTop, milkH);
    setRect(matchaLayer, matchaTop, matchaH);
    setRect(blend, matchaTop, milkH + matchaH);
    blend.setAttribute("opacity", (phase < 3 ? 0 : phase === 3 ? 0.95 * p : 0.95).toFixed(3));
    milkStream.setAttribute("d", `M50 31 L50 ${milkTop.toFixed(1)}`);
    matchaStream.setAttribute("d", `M50 31 L50 ${matchaTop.toFixed(1)}`);

    // label + tooltip
    let label, tip;
    if (state.status === "idle") {
      label = "1 hr";
      tip = "Matcha Timer: click to start a 1 hour session";
    } else if (done) {
      label = "done!";
      tip = "Your matcha latte is ready. Click for another round.";
    } else {
      const left = PHASE_MS - (e - phase * PHASE_MS);
      const realLeft = left * SPEED;
      label = realLeft >= 60000 ? `${Math.ceil(realLeft / 60000)}m` : `${Math.ceil(realLeft / 1000)}s`;
      if (state.status === "paused") label = `paused · ${label}`;
      tip = `${PHASES[phase]} (${phase + 1}/4) · ${label} left in this step. Click to ${state.status === "running" ? "pause" : "resume"}, right-click for options.`;
    }
    pill.textContent = label;
    widget.title = tip;
  }

  // ---------- chime (synthesised, no audio files) ----------
  let audioCtx = null;
  function unlockAudio() {
    if (!audioCtx) {
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        audioCtx = null;
      }
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  }
  function chime(final) {
    if (!prefs.chime) return;
    unlockAudio();
    if (!audioCtx) return;
    const notes = final ? [659.25, 783.99, 1046.5] : [783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = audioCtx.currentTime + i * 0.18;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 1.3);
    });
  }

  // ---------- window size / always on top ----------
  async function applyWindowPrefs() {
    if (!appWindow) return;
    const px = SIZES[prefs.size] || SIZES.Medium;
    try {
      await appWindow.setSize(new tauri.dpi.LogicalSize(px, px));
      await appWindow.setAlwaysOnTop(prefs.onTop);
    } catch (err) {
      console.warn("window prefs", err);
    }
  }

  // ---------- input: click toggles, drag moves, right-click menu ----------
  let down = null;
  widget.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0) return;
    down = { x: ev.screenX, y: ev.screenY, dragging: false };
  });
  widget.addEventListener("pointermove", (ev) => {
    if (!down || down.dragging || !(ev.buttons & 1)) return;
    if (Math.hypot(ev.screenX - down.x, ev.screenY - down.y) > 3) {
      down.dragging = true;
      if (appWindow) appWindow.startDragging().catch(() => {});
    }
  });
  widget.addEventListener("pointerup", (ev) => {
    if (ev.button !== 0 || !down) return;
    const wasDrag = down.dragging;
    down = null;
    if (!wasDrag) toggle();
  });
  widget.addEventListener("pointercancel", () => (down = null));
  widget.addEventListener("dblclick", (ev) => ev.preventDefault());

  widget.addEventListener("contextmenu", async (ev) => {
    ev.preventDefault();
    if (!tauri || !tauri.menu) return;
    const { Menu, PredefinedMenuItem } = tauri.menu;
    const running = state.status === "running";
    const sizeItems = Object.keys(SIZES).map((name) => ({
      id: `size-${name}`,
      text: (prefs.size === name ? "✓ " : "    ") + name,
      action: () => {
        prefs.size = name;
        save();
        applyWindowPrefs();
      },
    }));
    const sep = () => PredefinedMenuItem.new({ item: "Separator" });
    const menu = await Menu.new({
      items: [
        { id: "toggle", text: running ? "Pause" : state.status === "paused" ? "Resume" : "Start", action: toggle },
        { id: "skip", text: "Skip to next step", enabled: state.status !== "done", action: skipPhase },
        { id: "reset", text: "Reset", action: reset },
        await sep(),
        { id: "chime", text: (prefs.chime ? "✓ " : "    ") + "Chime between steps", action: () => { prefs.chime = !prefs.chime; save(); } },
        { id: "ontop", text: (prefs.onTop ? "✓ " : "    ") + "Keep on top", action: () => { prefs.onTop = !prefs.onTop; save(); applyWindowPrefs(); } },
        ...sizeItems,
        await sep(),
        { id: "quit", text: "Quit Matcha Timer", action: () => appWindow.close() },
      ],
    });
    menu.popup();
  });

  // keyboard shortcuts when the widget is focused
  window.addEventListener("keydown", (ev) => {
    if (ev.key === " " || ev.key === "Enter") toggle();
    else if (ev.key.toLowerCase() === "r") reset();
    else if (ev.key.toLowerCase() === "n") skipPhase();
  });

  // ---------- go ----------
  applyWindowPrefs();
  render();
  setInterval(render, 1000 / Math.min(SPEED, 10));
  document.addEventListener("visibilitychange", render);
  // keep several copies (e.g. a preview page) in sync
  window.addEventListener("storage", (ev) => {
    if (ev.key === STORE_KEY) {
      state = load(STORE_KEY, { status: "idle", startedAt: 0, banked: 0 });
      render();
    }
  });
})();
