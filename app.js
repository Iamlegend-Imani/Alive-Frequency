const SOUND_BASE = "https://dwhp4p8tx0lwn.cloudfront.net/app/audio/vbr";

const STATES = ["Scattered", "Heavy", "Numb", "Tender", "Restless", "Charged", "Unclear"];
const DIRECTIONS = ["Ground", "Release", "Awaken", "Focus", "Soften", "Expand", "Return to myself"];
const DURATIONS = [
  { minutes: 7, label: "A pause" },
  { minutes: 11, label: "A passage" },
  { minutes: 22, label: "A ritual" },
];
const REFLECTIONS = ["More grounded", "More open", "More clear", "More alive", "Softer", "Still becoming"];

const SCENES = {
  swamp: {
    name: "Swamp",
    bpm: 75,
    key: "E♭ minor",
    accent: "#7f9f86",
    tracks: {
      atmosphere: "extras-texture[4]",
      rhythm: "rhythm-breath[4]",
      harmony: "harmony-build[4]",
      melody: "piano-drips[4]",
      bass: "bass-long[4]",
    },
  },
  mornings: {
    name: "Mornings",
    bpm: 92,
    key: "E♭ major",
    accent: "#d2aa75",
    tracks: {
      atmosphere: "extra-pad[8]",
      rhythm: "rhythm-tops[8]",
      harmony: "harmony-one[4]",
      melody: "melody-one[8]",
      bass: "bass-one[8]",
    },
  },
  moonrise: {
    name: "Moonrise",
    bpm: 120,
    key: "G minor",
    accent: "#909fd3",
    tracks: {
      atmosphere: "atmo-water[4]",
      rhythm: "fast-hats[4]",
      harmony: "rhodes-chords[4]",
      melody: "melody-soft[8]",
      bass: "sub-simple[8]",
    },
  },
};

const INITIAL_LAYERS = {
  Ground: ["atmosphere", "bass"],
  Release: ["atmosphere", "melody"],
  Awaken: ["rhythm", "harmony"],
  Focus: ["rhythm", "bass"],
  Soften: ["atmosphere", "harmony"],
  Expand: ["harmony", "melody"],
  "Return to myself": ["atmosphere", "bass", "harmony"],
};

const LAYER_GAINS = {
  atmosphere: 0.42,
  rhythm: 0.36,
  harmony: 0.46,
  melody: 0.4,
  bass: 0.38,
};

const BODY_INVITATIONS = {
  Ground: [
    "Feel what is already supporting your weight.",
    "Let your exhale take a little longer.",
    "You do not have to hold yourself above the moment.",
  ],
  Release: [
    "Let one thing loosen without naming it.",
    "Move your shoulders before your mind explains anything.",
    "Notice what does not need to travel with you.",
  ],
  Awaken: [
    "Let your spine remember its length.",
    "Follow the layer that gives you energy.",
    "Make one small movement toward aliveness.",
  ],
  Focus: [
    "Let the edges become quiet.",
    "Choose one sound and stay with it.",
    "You only need to be here now.",
  ],
  Soften: [
    "Unclench your jaw.",
    "Let the space around you do some of the holding.",
    "Nothing is asking you to harden here.",
  ],
  Expand: [
    "Make room around the breath.",
    "Let your attention reach beyond its usual border.",
    "You can take up space without forcing it.",
  ],
  "Return to myself": [
    "Listen for the sound that feels familiar.",
    "Let your body answer before language arrives.",
    "You have not left yourself. You are listening again.",
  ],
};

const state = {
  current: null,
  direction: null,
  duration: null,
  reflection: null,
  scene: null,
  activeLayers: new Set(),
  remainingSeconds: 0,
  totalSeconds: 0,
  timerId: null,
  promptIndex: -1,
  paused: false,
  audioReady: false,
  loading: false,
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

class SoundscapeEngine {
  constructor() {
    this.context = null;
    this.master = null;
    this.nodes = new Map();
  }

  async init(sceneId, activeLayers) {
    // Keep audio creation inside the original tap. Awaiting teardown first can
    // make mobile Safari treat playback as autoplay and reject it.
    this.stop();

    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) throw new Error("Web Audio is not supported in this browser.");

    this.context = new AudioContext({ latencyHint: "playback" });
    this.master = this.context.createGain();
    this.master.gain.value = Number($("#volume").value) / 100;
    this.master.connect(this.context.destination);
    const resumePromise = this.context.resume();

    const scene = SCENES[sceneId];
    const assets = [
      { id: "ambient", track: "ambient-track", gain: 0.33 },
      ...Object.entries(scene.tracks).map(([id, track]) => ({
        id,
        track,
        gain: activeLayers.includes(id) ? LAYER_GAINS[id] : 0.0001,
      })),
    ];

    const playPromises = assets.map((asset) => {
      const media = new Audio();
      media.crossOrigin = "anonymous";
      media.preload = "auto";
      media.loop = true;
      media.playsInline = true;
      media.src = `${SOUND_BASE}/${sceneId}/${encodeURIComponent(asset.track)}.mp3`;

      const source = this.context.createMediaElementSource(media);
      const gain = this.context.createGain();
      gain.gain.value = asset.gain;
      source.connect(gain);
      gain.connect(this.master);
      this.nodes.set(asset.id, { media, source, gain });

      // Calling play synchronously for every layer preserves the user gesture.
      return media.play();
    });

    await resumePromise;
    await this.waitForFirstLayer(playPromises);
  }

  waitForFirstLayer(playPromises) {
    return new Promise((resolve, reject) => {
      let failures = 0;
      let settled = false;
      const timeout = window.setTimeout(() => {
        if (!settled) reject(new Error("Soundscape took too long to answer."));
      }, 12000);

      playPromises.forEach((promise) => {
        Promise.resolve(promise).then(() => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeout);
          resolve();
        }).catch((error) => {
          failures += 1;
          if (!settled && failures === playPromises.length) {
            settled = true;
            window.clearTimeout(timeout);
            reject(error);
          }
        });
      });
    });
  }

  setLayer(layer, active) {
    const node = this.nodes.get(layer);
    if (!node || !this.context) return;
    const now = this.context.currentTime;
    const target = active ? LAYER_GAINS[layer] : 0.0001;
    node.gain.gain.cancelScheduledValues(now);
    node.gain.gain.setValueAtTime(Math.max(node.gain.gain.value, 0.0001), now);
    node.gain.gain.exponentialRampToValueAtTime(target, now + 0.7);
  }

  setVolume(value) {
    if (!this.master || !this.context) return;
    this.master.gain.setTargetAtTime(value, this.context.currentTime, 0.08);
  }

  async pause() {
    this.nodes.forEach(({ media }) => media.pause());
    if (this.context?.state === "running") await this.context.suspend();
  }

  async resume() {
    const resumePromise = this.context?.state === "suspended" ? this.context.resume() : Promise.resolve();
    const playPromises = [...this.nodes.values()].map(({ media }) => media.play());
    await resumePromise;
    await this.waitForFirstLayer(playPromises);
  }

  stop() {
    this.nodes.forEach(({ media, source, gain }) => {
      media.pause();
      media.removeAttribute("src");
      media.load();
      try { source.disconnect(); } catch (_) { /* already disconnected */ }
      try { gain.disconnect(); } catch (_) { /* already disconnected */ }
    });
    this.nodes.clear();
    if (this.context && this.context.state !== "closed") {
      this.context.close().catch(() => { /* browser already closed it */ });
    }
    this.context = null;
    this.master = null;
  }
}

const audio = new SoundscapeEngine();

function makeChoices(container, values, name, onSelect) {
  container.innerHTML = "";
  values.forEach((value, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice-button";
    button.dataset.value = value;
    button.setAttribute("aria-pressed", "false");
    button.innerHTML = `<span>${value}</span><span class="choice-button__number">${String(index + 1).padStart(2, "0")}</span>`;
    button.addEventListener("click", () => {
      $$(`.choice-button`, container).forEach((choice) => choice.setAttribute("aria-pressed", "false"));
      button.setAttribute("aria-pressed", "true");
      onSelect(value);
    });
    container.append(button);
  });
  container.dataset.choiceName = name;
}

function makeDurationChoices() {
  const container = $("#duration-choices");
  container.innerHTML = "";
  DURATIONS.forEach(({ minutes, label }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "duration-button";
    button.dataset.value = minutes;
    button.setAttribute("aria-pressed", "false");
    button.innerHTML = `<strong>${minutes}</strong><span>${label}</span>`;
    button.addEventListener("click", () => {
      $$(".duration-button", container).forEach((choice) => choice.setAttribute("aria-pressed", "false"));
      button.setAttribute("aria-pressed", "true");
      state.duration = minutes;
      $("#crossing-begin").disabled = false;
      updateJourneySummary();
    });
    container.append(button);
  });
}

function makeReflectionChoices() {
  const container = $("#reflection-choices");
  container.innerHTML = "";
  REFLECTIONS.forEach((value) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "reflection-option";
    button.textContent = value;
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
      $$(".reflection-option", container).forEach((choice) => choice.setAttribute("aria-pressed", "false"));
      button.setAttribute("aria-pressed", "true");
      state.reflection = value;
    });
    container.append(button);
  });
}

function showScreen(id) {
  $$("[data-screen]").forEach((screen) => {
    const active = screen.id === id;
    screen.hidden = !active;
    screen.classList.toggle("screen--active", active);
  });
  requestAnimationFrame(() => {
    const active = $(`#${id}`);
    const heading = $("h1, h2", active);
    (heading || active)?.focus?.({ preventScroll: true });
    $("#app").focus({ preventScroll: true });
  });
}

function resetSelections() {
  state.current = null;
  state.direction = null;
  state.duration = null;
  state.reflection = null;
  state.scene = null;
  state.activeLayers.clear();
  state.promptIndex = -1;
  state.paused = false;
  state.audioReady = false;
  $$("[aria-pressed='true']", $("#app")).forEach((button) => button.setAttribute("aria-pressed", "false"));
  $("#state-next").disabled = true;
  $("#direction-next").disabled = true;
  $("#crossing-begin").disabled = true;
  $("#reflection-note").value = "";
  $("#journey-summary").textContent = "";
}

async function goHome() {
  clearJourneyTimer();
  await audio.stop();
  resetSelections();
  showScreen("welcome");
}

function chooseScene(direction, current) {
  if (["Ground", "Release"].includes(direction)) return "swamp";
  if (["Awaken", "Focus", "Soften"].includes(direction)) return "mornings";
  if (direction === "Expand") return "moonrise";
  if (["Scattered", "Restless", "Charged"].includes(current)) return "swamp";
  if (["Heavy", "Numb"].includes(current)) return "mornings";
  return "moonrise";
}

function updateJourneySummary() {
  if (!state.current || !state.direction || !state.duration) return;
  const sceneId = chooseScene(state.direction, state.current);
  const scene = SCENES[sceneId];
  $("#journey-summary").textContent = `${state.current} → ${state.direction.toLowerCase()} · ${state.duration} minutes · ${scene.name}, ${scene.bpm} bpm`;
}

function formatTime(seconds) {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const remainder = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function setBodyInvitation(text) {
  const container = $("#body-invitation");
  container.classList.add("is-changing");
  window.setTimeout(() => {
    $("p", container).textContent = text;
    container.classList.remove("is-changing");
  }, 240);
}

function updateJourneyTimer() {
  $("#timer").textContent = formatTime(state.remainingSeconds);
  if (state.paused || state.loading) return;

  const elapsed = state.totalSeconds - state.remainingSeconds;
  const progress = state.totalSeconds ? elapsed / state.totalSeconds : 0;
  const thresholds = [0.12, 0.4, 0.7];
  const nextPrompt = thresholds.findIndex((threshold) => progress < threshold);
  const promptIndex = nextPrompt === -1 ? 2 : Math.max(0, nextPrompt - 1);
  if (progress >= thresholds[0] && promptIndex !== state.promptIndex) {
    state.promptIndex = promptIndex;
    const invitations = BODY_INVITATIONS[state.direction] || BODY_INVITATIONS.Ground;
    setBodyInvitation(invitations[Math.min(promptIndex, invitations.length - 1)]);
  }

  if (state.remainingSeconds <= 0) {
    finishJourney();
    return;
  }
  state.remainingSeconds -= 1;
}

function startJourneyTimer() {
  clearJourneyTimer();
  state.totalSeconds = state.duration * 60;
  state.remainingSeconds = state.totalSeconds;
  updateJourneyTimer();
  state.timerId = window.setInterval(updateJourneyTimer, 1000);
}

function clearJourneyTimer() {
  if (state.timerId) window.clearInterval(state.timerId);
  state.timerId = null;
}

async function startJourney() {
  if (state.loading) return;
  state.loading = true;
  state.audioReady = false;
  state.paused = false;
  state.scene = chooseScene(state.direction, state.current);
  state.activeLayers = new Set(INITIAL_LAYERS[state.direction] || ["atmosphere", "harmony"]);

  const scene = SCENES[state.scene];
  document.documentElement.style.setProperty("--journey-accent", scene.accent);
  $("#crossing-state").textContent = state.current;
  $("#crossing-direction").textContent = state.direction;
  $("#scene-name").textContent = `${scene.name} · ${scene.bpm} bpm · ${scene.key} · Soundscape`;
  $("#audio-status").textContent = "Gathering sound";
  $("#play-toggle").disabled = true;
  $("#play-toggle").dataset.paused = "false";
  $(".play-button__label", $("#play-toggle")).textContent = "Pause";
  $$(".layer-node").forEach((node) => {
    const active = state.activeLayers.has(node.dataset.layer);
    node.setAttribute("aria-pressed", String(active));
    node.disabled = true;
  });
  setBodyInvitation("Let the first sound arrive before you decide what it means.");
  showScreen("crossing");

  try {
    await audio.init(state.scene, [...state.activeLayers]);
    state.audioReady = true;
    state.loading = false;
    $("#audio-status").textContent = "The field is alive";
    $("#play-toggle").disabled = false;
    $$(".layer-node").forEach((node) => { node.disabled = false; });
    startJourneyTimer();
  } catch (error) {
    console.error("Alive Frequency audio error:", error);
    state.loading = false;
    state.audioReady = false;
    $("#audio-status").textContent = "Sound unavailable";
    $("#play-toggle").disabled = false;
    $("#play-toggle").dataset.paused = "true";
    $(".play-button__label", $("#play-toggle")).textContent = "Retry";
    $$(".layer-node").forEach((node) => { node.disabled = true; });
    showToast("Soundscape did not answer. You can retry or leave quietly.");
  }
}

async function togglePlayback() {
  if (!state.audioReady) {
    await startJourney();
    return;
  }
  state.paused = !state.paused;
  const button = $("#play-toggle");
  button.dataset.paused = String(state.paused);
  $(".play-button__label", button).textContent = state.paused ? "Resume" : "Pause";
  button.setAttribute("aria-label", state.paused ? "Resume the journey" : "Pause the journey");
  if (state.paused) {
    await audio.pause();
    $("#audio-status").textContent = "The field is resting";
  } else {
    await audio.resume();
    $("#audio-status").textContent = "The field is alive";
  }
}

function toggleLayer(button) {
  if (!state.audioReady) return;
  const layer = button.dataset.layer;
  const active = !state.activeLayers.has(layer);
  if (active) state.activeLayers.add(layer);
  else state.activeLayers.delete(layer);
  button.setAttribute("aria-pressed", String(active));
  audio.setLayer(layer, active);
  $("#audio-status").textContent = active ? `${layer} invited closer` : `${layer} moved outward`;
  window.setTimeout(() => {
    if (state.audioReady && !state.paused) $("#audio-status").textContent = "The field is alive";
  }, 1800);
}

async function finishJourney() {
  clearJourneyTimer();
  await audio.stop();
  state.audioReady = false;
  state.loading = false;
  showScreen("reflection");
}

function getTraces() {
  try {
    return JSON.parse(localStorage.getItem("alive-frequency-traces") || "[]");
  } catch (_) {
    return [];
  }
}

function saveTrace() {
  const traces = getTraces();
  const trace = {
    id: Date.now(),
    from: state.current,
    toward: state.direction,
    duration: state.duration,
    scene: SCENES[state.scene]?.name || "Soundscape",
    result: state.reflection || "Still becoming",
    note: $("#reflection-note").value.trim(),
    createdAt: new Date().toISOString(),
  };
  traces.unshift(trace);
  localStorage.setItem("alive-frequency-traces", JSON.stringify(traces.slice(0, 24)));
  renderConstellation();
  showScreen("traces");
  showToast("Your trace joined the constellation.");
}

function renderConstellation() {
  const container = $("#constellation");
  const traces = getTraces();
  container.innerHTML = "";

  if (!traces.length) {
    container.innerHTML = '<p class="constellation-empty">Your first point will appear here after a crossing.</p>';
    $("#trace-detail").innerHTML = "<span>No traces yet. Nothing is missing.</span>";
    return;
  }

  const colors = {
    Ground: "#7f9f86",
    Release: "#a58c72",
    Awaken: "#d2aa75",
    Focus: "#79a5a0",
    Soften: "#b38fa8",
    Expand: "#909fd3",
    "Return to myself": "#8fb5a6",
  };

  traces.slice(0, 18).forEach((trace, index) => {
    const angle = index * 2.399963 + 0.4;
    const radius = 13 + ((index * 17) % 34);
    const x = 50 + Math.cos(angle) * radius;
    const y = 50 + Math.sin(angle) * radius;
    const point = document.createElement("button");
    point.type = "button";
    point.className = "trace-point";
    point.style.setProperty("--x", `${x}%`);
    point.style.setProperty("--y", `${y}%`);
    point.style.setProperty("--point-size", `${0.62 + (index % 4) * 0.1}rem`);
    point.style.setProperty("--point-color", colors[trace.toward] || "var(--accent)");
    point.setAttribute("aria-label", `${trace.from} toward ${trace.toward}, ${trace.result}`);
    point.addEventListener("click", () => showTraceDetail(trace));
    container.append(point);
  });

  showTraceDetail(traces[0]);
}

function showTraceDetail(trace) {
  const when = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(trace.createdAt));
  const note = trace.note ? `<span>“${escapeHtml(trace.note)}”</span>` : "";
  $("#trace-detail").innerHTML = `
    <strong>${escapeHtml(trace.from)} → ${escapeHtml(trace.toward)}</strong>
    <span>${escapeHtml(trace.result)} · ${trace.duration} minutes · ${escapeHtml(trace.scene)} · ${when}</span>
    ${note}
  `;
}

function escapeHtml(value) {
  const element = document.createElement("span");
  element.textContent = value || "";
  return element.innerHTML;
}

let toastTimer;
function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 3200);
}

function initTheme() {
  const saved = localStorage.getItem("alive-frequency-theme");
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  setTheme(saved || (systemDark ? "dark" : "light"));
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("alive-frequency-theme", theme);
  const button = $("#theme-toggle");
  const next = theme === "dark" ? "light" : "dark";
  button.setAttribute("aria-label", `Switch to ${next} theme`);
  $("meta[name='theme-color']").content = theme === "dark" ? "#0d1211" : "#f5f4ef";
}

function initMotion() {
  const systemReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saved = localStorage.getItem("alive-frequency-motion");
  setMotion(saved || (systemReduced ? "reduced" : "full"));
}

function setMotion(mode) {
  document.documentElement.dataset.motion = mode;
  localStorage.setItem("alive-frequency-motion", mode);
  const reduced = mode === "reduced";
  const button = $("#motion-toggle");
  button.setAttribute("aria-pressed", String(reduced));
  button.setAttribute("aria-label", reduced ? "Restore ambient motion" : "Reduce motion");
}

function bindEvents() {
  $("#begin-button").addEventListener("click", () => showScreen("arrive"));
  $("#state-next").addEventListener("click", () => showScreen("direction"));
  $("#direction-next").addEventListener("click", () => {
    updateJourneySummary();
    showScreen("duration");
  });
  $("#crossing-begin").addEventListener("click", startJourney);
  $("#play-toggle").addEventListener("click", togglePlayback);
  $("#end-journey").addEventListener("click", finishJourney);
  $("#leave-no-trace").addEventListener("click", goHome);
  $("#save-trace").addEventListener("click", saveTrace);
  $("#traces-open").addEventListener("click", () => {
    renderConstellation();
    showScreen("traces");
  });

  $$(`[data-back]`).forEach((button) => button.addEventListener("click", () => showScreen(button.dataset.back)));
  $$(`[data-go-home]`).forEach((button) => button.addEventListener("click", goHome));
  $$(".layer-node").forEach((button) => button.addEventListener("click", () => toggleLayer(button)));

  $("#volume").addEventListener("input", (event) => audio.setVolume(Number(event.target.value) / 100));
  $("#theme-toggle").addEventListener("click", () => {
    setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
  });
  $("#motion-toggle").addEventListener("click", () => {
    setMotion(document.documentElement.dataset.motion === "reduced" ? "full" : "reduced");
  });

  const dialog = $("#about-dialog");
  $("#about-open").addEventListener("click", () => dialog.showModal());
  $("#about-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}

function init() {
  initTheme();
  initMotion();
  makeChoices($("#state-choices"), STATES, "state", (value) => {
    state.current = value;
    $("#state-next").disabled = false;
  });
  makeChoices($("#direction-choices"), DIRECTIONS, "direction", (value) => {
    state.direction = value;
    $("#direction-next").disabled = false;
  });
  makeDurationChoices();
  makeReflectionChoices();
  bindEvents();
}

init();
