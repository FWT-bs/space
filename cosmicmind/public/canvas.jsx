// ── Galaxy Canvas Engine ───────────────────────────────────────
// All particle work happens outside React, driving a full-bleed <canvas>.
// The React layer calls galaxyEngine.attach(canvas) once and reads/writes
// state via galaxyState (a plain object) + subscribers.

const STAR_COLORS = ['#e8e4df', '#a5b4fc', '#c4b5fd', '#93c5fd', '#fcd34d', '#fca5a5', '#86efac', '#fdba74'];

const hexToRgba = (hex, a = 1) => {
  let h = String(hex).replace('#', '');
  // Expand 3-digit shorthand (#fff → ffffff). Without this, a value like
  // '#fff' parsed the blue channel from an empty substring → NaN →
  // 'rgba(255,15,NaN,..)', which makes CanvasGradient.addColorStop THROW.
  // That throw used to kill the whole render loop mid-evolution (the freeze).
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return `rgba(255,255,255,${a})`;
  return `rgba(${r},${g},${b},${a})`;
};

// ── color helpers for layered body shading (mirrors the .cb component) ──
const _rgbArr = (hex) => {
  let h = String(hex).replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return [255, 255, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const _mix = (a, b, t) => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];
const _rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const _WHITE = [255, 255, 255], _BLACK = [0, 0, 0];
// complementary accent hue per base color (rings / atmosphere / satellites)
const BODY_C2 = {
  '#e8e4df': '#a5b4fc', '#a5b4fc': '#c4b5fd', '#c4b5fd': '#fca5a5', '#93c5fd': '#a5b4fc',
  '#fcd34d': '#fdba74', '#fca5a5': '#f0abfc', '#86efac': '#67e8f9', '#fdba74': '#fcd34d',
};

// ── Proportional celestial scale ─────────────────────────────────
// Each stage owns a distinct size band, so the hierarchy is always legible:
// the brightest star is still smaller than the faintest planet, which is still
// smaller than the smallest solar system. A per-thought `vigor` (0..1, set at
// birth from how long you held to seed it) only nudges a body *within* its own
// band — it can never let a star rival a system.
const STAGE_SIZE = {
  seed:         [3.5, 5],
  star:         [6.5, 9.5],
  planet:       [13, 17],
  solar_system: [22, 28],
  trashed:      [3, 4],
};
const clamp01 = v => Math.max(0, Math.min(1, v));
const sizeForStage = (stage, vigor = 0.5) => {
  const band = STAGE_SIZE[stage] || STAGE_SIZE.star;
  return +(band[0] + clamp01(vigor) * (band[1] - band[0])).toFixed(2);
};
// Glow/footprint multiplier per stage — tuned *down* as bodies get bigger so a
// large system's halo stays luminous without swallowing the screen. The
// product size*mult still rises monotonically across stages.
const GLOW_MULT = { seed: 3.2, star: 3.4, planet: 2.8, solar_system: 2.4, trashed: 2.6 };

// Background starfield — fixed, untouchable pinpoints of light. A constant
// on-screen radius (never scaled by zoom) keeps every star identical and
// smaller than the tiniest celestial body a user can seed.
const BG_STAR_R = 0.9;

// ── State ────────────────────────────────────────────────────────
const galaxyState = {
  thoughts: [],
  selectedId: null,
  camera: { x: 0, y: 0, zoom: 1 },
  cameraTarget: null,
  mouseX: -200, mouseY: -200,
  hold: null,           // { x, y, time }
  drag: null,           // dragged thought
  pan: null,            // right-drag
  shooting: [],         // shooting star animations
  destroying: [],
  evolving: [],
  pendingEvolution: null,
  backend: {
    ready: false,
    mode: 'loading',
    saving: false,
    savedAt: null,
    error: null,
    account: null,
    accounts: [],
  },
  listeners: new Set(),
};

const notify = () => galaxyState.listeners.forEach(fn => fn());
const subscribe = (fn) => { galaxyState.listeners.add(fn); return () => galaxyState.listeners.delete(fn); };

// ── Persistence ──────────────────────────────────────────────────
const STORAGE_KEY = 'cosmicmind_v2';
let persistRun = 0;

const normalizeThoughts = thoughts => {
  const list = Array.isArray(thoughts) ? thoughts : [];
  // Migrate older galaxies onto the proportional scale. Anything without a
  // `vigor` gets one derived from its legacy size, then every body is re-sized
  // to its stage band so old saves immediately look consistent.
  for (const t of list) {
    if (t.vigor == null) {
      const legacy = t.baseSize ?? t.size ?? 6;
      t.vigor = clamp01((legacy - 3) / 11);
    }
    if (t.visits == null) t.visits = t.interactionCount || 0;
    t.size = sizeForStage(t.state, t.vigor);
  }
  return list;
};

const applyBackendSession = session => {
  galaxyState.thoughts = normalizeThoughts(session?.thoughts || []);
  galaxyState.selectedId = null;
  galaxyState.pendingEvolution = null;
  galaxyState.backend.ready = true;
  galaxyState.backend.mode = session?.mode || 'indexedDB';
  galaxyState.backend.saving = false;
  galaxyState.backend.error = null;
  galaxyState.backend.account = session?.account || null;
  galaxyState.backend.accounts = session?.accounts || [];
};

const loadLegacy = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    galaxyState.thoughts = normalizeThoughts(raw ? JSON.parse(raw) : []);
  } catch (_) {
    galaxyState.thoughts = [];
  }
  galaxyState.backend.ready = true;
  galaxyState.backend.mode = 'localStorage';
  galaxyState.backend.account = {
    id: 'local-storage',
    name: 'Local Galaxy',
    fallback: true,
  };
  galaxyState.backend.accounts = [galaxyState.backend.account];
};

const persist = () => {
  const snapshot = JSON.parse(JSON.stringify(galaxyState.thoughts));
  const run = ++persistRun;
  galaxyState.backend.saving = true;

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch (_) {}

  const backend = window.cosmicMindLocalBackend;
  if (!backend?.saveGalaxy) {
    galaxyState.backend.saving = false;
    galaxyState.backend.savedAt = Date.now();
    return Promise.resolve();
  }

  return backend.saveGalaxy(snapshot)
    .then(info => {
      if (run !== persistRun) return;
      const savedAt = info?.updatedAt || Date.now();
      galaxyState.backend.saving = false;
      galaxyState.backend.savedAt = savedAt;
      galaxyState.backend.error = null;
      if (galaxyState.backend.account) {
        galaxyState.backend.account = {
          ...galaxyState.backend.account,
          updatedAt: savedAt,
          thoughtCount: info?.thoughtCount ?? snapshot.length,
        };
      }
      notify();
    })
    .catch(err => {
      if (run !== persistRun) return;
      galaxyState.backend.saving = false;
      galaxyState.backend.error = err?.message || 'Could not save locally.';
      notify();
    });
};

const load = async () => {
  const backend = window.cosmicMindLocalBackend;
  if (backend?.init) {
    try {
      applyBackendSession(await backend.init());
      return;
    } catch (err) {
      galaxyState.backend.error = err?.message || 'Could not open local backend.';
    }
  }
  loadLegacy();
};

// ── Actions ──────────────────────────────────────────────────────
const uuid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
  const r = Math.random()*16|0, v = c=='x'?r:(r&0x3|0x8);
  return v.toString(16);
});

const actions = {
  addThought(x, y, vigor = 0.5) {
    const v = clamp01(vigor);
    const t = {
      id: uuid(),
      title: '', content: '',
      createdAt: Date.now(),
      position: { x, y },
      state: 'seed',
      brightness: 0.85,
      vigor: v,
      size: sizeForStage('seed', v),
      color: STAR_COLORS[Math.floor(Math.random()*STAR_COLORS.length)],
      tags: [],
      interactionCount: 0,
      visits: 0,
      lastInteraction: Date.now(),
    };
    galaxyState.thoughts.push(t);
    galaxyState.selectedId = t.id;
    persist(); notify();
    return t;
  },
  update(id, patch) {
    const t = galaxyState.thoughts.find(t=>t.id===id);
    if (!t) return;
    Object.assign(t, patch);
    t.interactionCount++;
    t.lastInteraction = Date.now();
    persist(); notify();
  },
  // Records that an idea was opened — this is how a thought "gains mass as you
  // return to it". Called once per editor open; never bumps edit count.
  visit(id) {
    const t = galaxyState.thoughts.find(t=>t.id===id);
    if (!t) return;
    t.visits = (t.visits || 0) + 1;
    t.lastOpenedAt = Date.now();
    persist(); notify();
  },
  trash(id) {
    const t = galaxyState.thoughts.find(t=>t.id===id);
    if (!t) return;
    t.state = 'trashed';
    t.trashedAt = Date.now();
    if (galaxyState.selectedId === id) galaxyState.selectedId = null;
    persist(); notify();
  },
  restore(id) {
    const t = galaxyState.thoughts.find(t=>t.id===id);
    if (!t) return;
    t.state = 'star';
    delete t.trashedAt;
    persist(); notify();
  },
  deletePermanent(id) {
    galaxyState.thoughts = galaxyState.thoughts.filter(t=>t.id!==id);
    persist(); notify();
  },
  select(id) { galaxyState.selectedId = id; notify(); },
  setCamera(c) { Object.assign(galaxyState.camera, c); galaxyState.cameraTarget = null; notify(); },
  animateCamera(target) { galaxyState.cameraTarget = { ...target }; notify(); },
  evolve(id, newState) {
    const t = galaxyState.thoughts.find(t=>t.id===id);
    if (!t) return;
    if (t.vigor == null) t.vigor = clamp01(((t.baseSize ?? t.size ?? 6) - 3) / 11);
    t.state = newState;
    t.size = sizeForStage(newState, t.vigor);
    t.brightness = newState==='trashed' ? 0.3 : 0.9;
    persist(); notify();
  },
  triggerShoot(id) {
    const t = galaxyState.thoughts.find(t=>t.id===id); if (!t) return;
    galaxyState.shooting.push({
      thoughtId: id, startTime: performance.now(),
      fromX: t.position.x, fromY: t.position.y,
      toX: t.position.x + (Math.random()-0.5)*600,
      toY: t.position.y + (Math.random()-0.5)*600,
      color: t.color,
    });
  },
  triggerDestroy(id) {
    const t = galaxyState.thoughts.find(t=>t.id===id); if (!t) return;
    galaxyState.destroying.push({ thoughtId: id, startTime: performance.now(), x: t.position.x, y: t.position.y, color: t.color });
  },
  triggerEvolveAnim(id, toState) {
    const t = galaxyState.thoughts.find(t=>t.id===id); if (!t) return;
    // Guard: if this thought is already evolving, don't stack another burst
    // on top. Stacking spawns 48 extra particles + another shockwave every
    // time the user re-clicks — a subtle way to drive the tab into the ground.
    if (galaxyState.evolving.some(a => a.thoughtId === id)) {
      if (window.__CM_DEBUG__) console.warn('[canvas] evolve already in-flight for', id);
      return;
    }
    // Emergency perf switch — if the user sets window.__CM_NO_CANVAS_FX__=true
    // (or appends ?nofx=1 to the URL, handled in attach()), we skip the heavy
    // canvas burst entirely and apply the state change immediately. Use this
    // to isolate whether the freeze lives in the canvas evolve effect or
    // elsewhere (modal mount, motion animations, etc.).
    if (window.__CM_NO_CANVAS_FX__) {
      if (window.__CM_DEBUG__) console.log('[canvas] evolve (nofx) →', toState);
      actions.evolve(id, toState);
      if (toState === 'planet' || toState === 'solar_system') {
        actions.setPendingEvolution({ thoughtId: id, state: toState });
      }
      return;
    }
    if (t.vigor == null) t.vigor = clamp01(((t.baseSize ?? t.size ?? 6) - 3) / 11);
    const toSize = sizeForStage(toState, t.vigor);
    galaxyState.evolving.push({
      thoughtId: id, startTime: performance.now(),
      x: t.position.x, y: t.position.y,
      fromState: t.state, toState,
      color: t.color, fromSize: t.size, toSize,
    });
    if (window.__CM_DEBUG__) console.log('[canvas] evolve queued →', toState);
  },
  setPendingEvolution(pe) { galaxyState.pendingEvolution = pe; notify(); },
  async createLocalAccount(name) {
    const backend = window.cosmicMindLocalBackend;
    if (!backend?.createAccount) return;
    galaxyState.backend.saving = true;
    galaxyState.backend.error = null;
    notify();
    try {
      applyBackendSession(await backend.createAccount(name));
    } catch (err) {
      galaxyState.backend.error = err?.message || 'Could not create local account.';
      throw err;
    } finally {
      galaxyState.backend.saving = false;
      notify();
    }
  },
  async importObsidianVault(files) {
    const backend = window.cosmicMindLocalBackend;
    const importer = window.cosmicMindObsidianImport;
    if (!backend?.createAccountFromThoughts) throw new Error('Local account import is unavailable.');
    if (!importer) throw new Error('Obsidian importer is unavailable.');
    galaxyState.backend.saving = true;
    galaxyState.backend.error = null;
    notify();
    try {
      const result = await importer(files);
      applyBackendSession(await backend.createAccountFromThoughts(result.accountName, result.thoughts));
      return result.summary;
    } catch (err) {
      galaxyState.backend.error = err?.message || 'Could not import Obsidian vault.';
      throw err;
    } finally {
      galaxyState.backend.saving = false;
      notify();
    }
  },
  async signInLocal(accountId) {
    const backend = window.cosmicMindLocalBackend;
    if (!backend?.signIn || !accountId || accountId === galaxyState.backend.account?.id) return;
    galaxyState.backend.saving = true;
    galaxyState.backend.error = null;
    notify();
    try {
      await persist();
      applyBackendSession(await backend.signIn(accountId));
    } catch (err) {
      galaxyState.backend.error = err?.message || 'Could not open local account.';
      throw err;
    } finally {
      galaxyState.backend.saving = false;
      notify();
    }
  },
  async exportBackup() {
    const backend = window.cosmicMindLocalBackend;
    if (!backend?.exportBackup) throw new Error('Local backup is unavailable.');
    await persist();
    return backend.exportBackup();
  },
  async importBackup(fileOrText) {
    const backend = window.cosmicMindLocalBackend;
    if (!backend?.importBackup) throw new Error('Local import is unavailable.');
    galaxyState.backend.saving = true;
    galaxyState.backend.error = null;
    notify();
    try {
      const text = typeof fileOrText === 'string' ? fileOrText : await fileOrText.text();
      applyBackendSession(await backend.importBackup(text));
    } catch (err) {
      galaxyState.backend.error = err?.message || 'Could not import backup.';
      throw err;
    } finally {
      galaxyState.backend.saving = false;
      notify();
    }
  },
};

// ── Engine ──────────────────────────────────────────────────────
const galaxyEngine = {
  canvas: null,
  ctx: null,
  bg: [],          // background stars
  birth: [],       // birth particles
  trail: [],       // shooting trail
  explosion: [],   // destroy explosion
  evo: [],         // evolution particles
  evoBurst: new Set(),
  physics: new Map(),

  init() {
    this.bg = [];
    for (let i = 0; i < 240; i++) {
      this.bg.push({
        x: Math.random()*6000 - 3000,
        y: Math.random()*6000 - 3000,
        opacity: Math.random()*0.42 + 0.05,
        speed: Math.random()*0.07 + 0.005,
        angle: Math.random()*Math.PI*2,
        twinkleOffset: Math.random()*1000,
      });
    }
  },

  attach(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.init();

    // Read debug switches off the URL so the user can toggle them without
    // opening DevTools. Also exposes a one-line banner explaining how to flip
    // them at runtime.
    try {
      const q = new URLSearchParams(window.location.search);
      if (q.has('debug')) window.__CM_DEBUG__ = true;
      if (q.has('nofx'))  window.__CM_NO_CANVAS_FX__ = true;
    } catch (_) {}
    console.info(
      '%c[CosmicMind]%c debug=%s nofx=%s — toggle with ?debug=1 / ?nofx=1, or set window.__CM_DEBUG__ / window.__CM_NO_CANVAS_FX__ in the console.',
      'color:#a5b4fc;font-weight:600', 'color:inherit',
      !!window.__CM_DEBUG__, !!window.__CM_NO_CANVAS_FX__
    );

    const resize = () => {
      canvas.width = window.innerWidth * window.devicePixelRatio;
      canvas.height = window.innerHeight * window.devicePixelRatio;
      canvas.style.width = window.innerWidth + 'px';
      canvas.style.height = window.innerHeight + 'px';
      this.ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    };
    resize();
    window.addEventListener('resize', () => {
      canvas.width = window.innerWidth * window.devicePixelRatio;
      canvas.height = window.innerHeight * window.devicePixelRatio;
      canvas.style.width = window.innerWidth + 'px';
      canvas.style.height = window.innerHeight + 'px';
      this.ctx.setTransform(1,0,0,1,0,0);
      this.ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    });

    let last = performance.now();
    const render = (now) => {
      const dt = Math.min((now - last) / 16.67, 3);
      last = now;
      // Resilience: a single bad frame must never be able to kill the loop.
      // requestAnimationFrame is scheduled in `finally` so even an unexpected
      // throw inside draw() (bad color, divide-by-zero, etc.) just drops one
      // frame instead of freezing the entire galaxy.
      try {
        this.draw(now, dt);
      } catch (e) {
        if (window.__CM_DEBUG__) console.error('[canvas] draw() threw — frame skipped', e);
      } finally {
        requestAnimationFrame(render);
      }
    };
    requestAnimationFrame(render);

    this.bindEvents(canvas);
  },

  W() { return window.innerWidth; },
  H() { return window.innerHeight; },

  screenToWorld(sx, sy) {
    const { camera } = galaxyState;
    return {
      x: (sx - this.W()/2)/camera.zoom + camera.x,
      y: (sy - this.H()/2)/camera.zoom + camera.y,
    };
  },
  worldToScreen(wx, wy) {
    const { camera } = galaxyState;
    return {
      x: (wx - camera.x)*camera.zoom + this.W()/2,
      y: (wy - camera.y)*camera.zoom + this.H()/2,
    };
  },

  getPhys(id) {
    let p = this.physics.get(id);
    if (!p) { p = { vx: 0, vy: 0 }; this.physics.set(id, p); }
    return p;
  },

  // ── Cosmic body — layered, shaded celestial bodies that mirror the .cb
  // DOM/SVG component used on the lens pages, rendered here in canvas 2D so
  // the galaxy reads in the same visual language: shaded spheres with a
  // day/night terminator, white-hot plasma stars with diffraction spikes +
  // an anamorphic flare, ringed planets with a moon, and orbiting systems.
  drawCosmicBody(ctx, x, y, R, t, now, opts) {
    const { glowR, pulse, isSel, isDrag } = opts;
    const state = t.state;
    const bright = t.brightness ?? 1;
    const emph = (isSel || isDrag) ? 1.18 : 1;

    const rgb = _rgbArr(t.color);
    const hot = _mix(rgb, _WHITE, 0.72);
    const lit = _mix(rgb, _WHITE, 0.12);
    const deep = _mix(rgb, _BLACK, 0.46);
    const abyss = _mix(rgb, _BLACK, 0.82);
    const c2 = _rgbArr(BODY_C2[t.color] || '#c4b5fd');

    // ── ambient glow (all states) ──
    const glowA = (state === 'star' ? 0.5 : state === 'solar_system' ? 0.42 : state === 'planet' ? 0.32 : 0.26) * bright * emph;
    const halo = ctx.createRadialGradient(x, y, 0, x, y, glowR);
    halo.addColorStop(0, _rgba(rgb, glowA));
    halo.addColorStop(0.32, _rgba(rgb, glowA * 0.28));
    halo.addColorStop(1, _rgba(rgb, 0));
    ctx.beginPath(); ctx.arc(x, y, glowR, 0, Math.PI * 2); ctx.fillStyle = halo; ctx.fill();

    // Tiny bodies (galaxy zoomed out): keep it cheap — a lit core only.
    if (R < 1.8) {
      const c = ctx.createRadialGradient(x, y, 0, x, y, R * 1.4);
      c.addColorStop(0, _rgba(_WHITE, 0.95 * bright));
      c.addColorStop(0.6, _rgba(rgb, 0.7 * bright));
      c.addColorStop(1, _rgba(rgb, 0));
      ctx.beginPath(); ctx.arc(x, y, R * 1.4, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill();
      return;
    }

    // shaded sphere (light from upper-left) — used by every body's core
    const sphere = (cx, cy, r, luminous) => {
      const g = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.34, r * 0.05, cx, cy, r);
      if (luminous) {
        g.addColorStop(0, _rgba(_WHITE, 1));
        g.addColorStop(0.26, _rgba(hot, 1));
        g.addColorStop(0.6, _rgba(rgb, 1));
        g.addColorStop(1, _rgba(deep, 1));
      } else {
        g.addColorStop(0, _rgba(hot, 1));
        g.addColorStop(0.3, _rgba(lit, 1));
        g.addColorStop(0.52, _rgba(rgb, 1));
        g.addColorStop(0.78, _rgba(deep, 1));
        g.addColorStop(1, _rgba(abyss, 1));
      }
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
    };
    // day/night terminator on lit-from-outside bodies
    const terminator = (cx, cy, r, amt) => {
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
      const tg = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      tg.addColorStop(0.3, 'rgba(2,3,10,0)');
      tg.addColorStop(1, `rgba(2,3,10,${amt})`);
      ctx.fillStyle = tg; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.restore();
    };
    const specular = (cx, cy, r) => {
      const s = ctx.createRadialGradient(cx - r * 0.34, cy - r * 0.4, 0, cx - r * 0.34, cy - r * 0.4, r * 0.5);
      s.addColorStop(0, 'rgba(255,255,255,0.85)');
      s.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.beginPath(); ctx.arc(cx - r * 0.34, cy - r * 0.4, r * 0.5, 0, Math.PI * 2); ctx.fillStyle = s; ctx.fill();
    };
    // twinkling dust motes (seed/star)
    const sparkles = (n, spread, baseA) => {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2 + t.createdAt * 0.0007;
        const rr = spread * (0.5 + ((i * 53) % 100) / 100 * 0.7);
        const tw = Math.sin(now * 0.0026 + i * 1.7) * 0.5 + 0.5;
        const px = x + Math.cos(a0 + now * 0.00012) * rr;
        const py = y + Math.sin(a0 + now * 0.00012) * rr;
        ctx.beginPath(); ctx.arc(px, py, Math.max(0.5, R * 0.07), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${baseA * tw})`; ctx.fill();
      }
      ctx.restore();
    };
    // 4-point diffraction spikes + anamorphic flare (stars)
    const spikes = (len, w, a, rot) => {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.translate(x, y); ctx.rotate(rot);
      const beam = (vert) => {
        const g = vert
          ? ctx.createLinearGradient(0, -len, 0, len)
          : ctx.createLinearGradient(-len, 0, len, 0);
        g.addColorStop(0, _rgba(hot, 0));
        g.addColorStop(0.42, _rgba(hot, a * 0.5));
        g.addColorStop(0.5, `rgba(255,255,255,${a})`);
        g.addColorStop(0.58, _rgba(hot, a * 0.5));
        g.addColorStop(1, _rgba(hot, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        if (vert) { ctx.moveTo(0, -len); ctx.lineTo(w, 0); ctx.lineTo(0, len); ctx.lineTo(-w, 0); }
        else { ctx.moveTo(-len, 0); ctx.lineTo(0, -w); ctx.lineTo(len, 0); ctx.lineTo(0, w); }
        ctx.closePath(); ctx.fill();
      };
      beam(true); beam(false);
      ctx.restore();
    };
    const flare = (len, a) => {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(x - len, y, x + len, y);
      g.addColorStop(0, _rgba(hot, 0));
      g.addColorStop(0.5, `rgba(255,255,255,${a})`);
      g.addColorStop(1, _rgba(hot, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - len, y - Math.max(0.6, R * 0.12), len * 2, Math.max(1.2, R * 0.24));
      ctx.restore();
    };
    // a tilted ring (planet / system / accretion disc)
    const tiltedRing = (rx, ry, rot, lw, col, a, a1, a2) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.lineWidth = lw; ctx.lineCap = 'round';
      ctx.strokeStyle = _rgba(col, a);
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, a1, a2); ctx.stroke();
      ctx.restore();
    };

    if (state === 'seed') {
      // a spark, barely lit — shaded micro-core, terminator, dust, faint glint
      sparkles(5, R * 2.4, 0.5 * bright);
      sphere(x, y, R, false);
      terminator(x, y, R, 0.62);
      specular(x, y, R);
      spikes(R * 2.6, Math.max(0.6, R * 0.12), 0.22 * bright, now * 0.00018);

    } else if (state === 'star') {
      // ignited — corona, white-hot core, spikes, flare, sparkle field
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const cr = R * 2.4 * pulse;
      const corona = ctx.createRadialGradient(x, y, R * 0.4, x, y, cr);
      corona.addColorStop(0, _rgba(hot, 0.5 * bright));
      corona.addColorStop(0.4, _rgba(rgb, 0.22 * bright));
      corona.addColorStop(1, _rgba(rgb, 0));
      ctx.beginPath(); ctx.arc(x, y, cr, 0, Math.PI * 2); ctx.fillStyle = corona; ctx.fill();
      ctx.restore();
      const beat = (Math.sin(now * 0.0022 + t.createdAt) * 0.5 + 0.5);
      spikes(R * 5.2 * pulse, Math.max(0.8, R * 0.16), (0.55 + beat * 0.4) * bright, now * 0.00006);
      flare(R * 5.6, (0.45 + beat * 0.35) * bright);
      sphere(x, y, R * pulse, true);
      sparkles(6, R * 3.2, 0.55 * bright);

    } else if (state === 'planet') {
      // solid + shaded — back ring, sphere, atmosphere, front ring, moon
      const rot = -0.34, rx = R * 2.5, ry = R * 0.78;
      tiltedRing(rx, ry, rot, Math.max(1, R * 0.22), c2, 0.32, Math.PI, Math.PI * 2); // back half
      sphere(x, y, R, false);
      terminator(x, y, R, 0.6);
      // atmosphere rim-light
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const atmo = ctx.createRadialGradient(x, y, R * 0.82, x, y, R * 1.12);
      atmo.addColorStop(0, _rgba(c2, 0));
      atmo.addColorStop(0.7, _rgba(c2, 0.28 * bright));
      atmo.addColorStop(1, _rgba(c2, 0));
      ctx.beginPath(); ctx.arc(x, y, R * 1.12, 0, Math.PI * 2); ctx.fillStyle = atmo; ctx.fill();
      ctx.restore();
      specular(x, y, R);
      tiltedRing(rx, ry, rot, Math.max(1, R * 0.24), c2, 0.6, 0, Math.PI); // front half
      // moon
      const ma = now * 0.0006 + t.createdAt;
      const mx = x + Math.cos(ma) * R * 1.9, my = y + Math.sin(ma) * R * 1.9 * 0.5;
      const mr = Math.max(1, R * 0.22);
      const mg = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, 0, mx, my, mr);
      mg.addColorStop(0, 'rgba(255,255,255,0.95)'); mg.addColorStop(0.55, 'rgba(205,201,230,0.9)'); mg.addColorStop(1, 'rgba(74,70,96,0.9)');
      ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fillStyle = mg; ctx.fill();

    } else if (state === 'solar_system') {
      // a sun with worlds — accretion disc, radiant core, tilted orbits + sats
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const disc = ctx.createRadialGradient(x, y, R * 0.6, x, y, R * 3.2);
      disc.addColorStop(0, _rgba(hot, 0.3 * bright));
      disc.addColorStop(0.5, _rgba(c2, 0.12 * bright));
      disc.addColorStop(1, _rgba(rgb, 0));
      ctx.translate(x, y); ctx.rotate(0.3); ctx.scale(1, 0.42); ctx.translate(-x, -y);
      ctx.beginPath(); ctx.arc(x, y, R * 3.2, 0, Math.PI * 2); ctx.fillStyle = disc; ctx.fill();
      ctx.restore();
      // three tilted orbits with satellites at varied speeds
      const orbits = [[1.7, 0.55, 0.0006, 6, c2], [2.5, 0.6, -0.0004, 15, rgb], [3.4, 0.62, 0.00028, 24, c2]];
      orbits.forEach(([mul, sq, spd, ph, scol], i) => {
        const orx = R * mul, ory = R * mul * sq, rot = 0.3 + i * 0.5;
        tiltedRing(orx, ory, rot, Math.max(0.5, R * 0.05), c2, 0.22, 0, Math.PI * 2);
        const ang = now * spd + ph;
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
        const sxp = Math.cos(ang) * orx, syp = Math.sin(ang) * ory;
        const sr = Math.max(1, R * (i === 2 ? 0.14 : 0.18));
        const sg = ctx.createRadialGradient(sxp - sr * 0.3, syp - sr * 0.3, 0, sxp, syp, sr);
        sg.addColorStop(0, 'rgba(255,255,255,0.95)'); sg.addColorStop(0.55, _rgba(scol, 0.95)); sg.addColorStop(1, _rgba(_mix(scol, _BLACK, 0.55), 0.9));
        ctx.beginPath(); ctx.arc(sxp, syp, sr, 0, Math.PI * 2); ctx.fillStyle = sg; ctx.fill();
        ctx.restore();
      });
      spikes(R * 3.6 * pulse, Math.max(0.7, R * 0.1), 0.3 * bright, now * 0.00005);
      sphere(x, y, R * pulse, true);
    }
  },

  draw(now, dt) {
    const ctx = this.ctx;
    const W = this.W(), H = this.H();

    // Camera animate
    if (galaxyState.cameraTarget) {
      const t = galaxyState.cameraTarget;
      const lerp = 0.028 * dt;
      galaxyState.camera.x += (t.x - galaxyState.camera.x) * lerp;
      galaxyState.camera.y += (t.y - galaxyState.camera.y) * lerp;
      galaxyState.camera.zoom += (t.zoom - galaxyState.camera.zoom) * lerp;
      if (Math.abs(t.x-galaxyState.camera.x)<0.5 && Math.abs(t.y-galaxyState.camera.y)<0.5 && Math.abs(t.zoom-galaxyState.camera.zoom)<0.005) {
        galaxyState.camera = { ...t };
        galaxyState.cameraTarget = null;
      }
    }

    const { camera } = galaxyState;
    ctx.clearRect(0, 0, W, H);

    // Pitch-black void — just the dark, no galactic dust or milky-way haze.
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    // Cursor gravity well
    const mx = galaxyState.mouseX, my = galaxyState.mouseY;
    if (mx > 0 && my > 0 && !galaxyState.drag && !galaxyState.hold) {
      const wellR = 360;
      const g1 = ctx.createRadialGradient(mx, my, 0, mx, my, wellR);
      g1.addColorStop(0, 'rgba(200,195,230,0.07)');
      g1.addColorStop(0.4, 'rgba(180,175,215,0.025)');
      g1.addColorStop(1, 'rgba(160,150,200,0)');
      ctx.beginPath(); ctx.arc(mx, my, wellR, 0, Math.PI*2); ctx.fillStyle = g1; ctx.fill();

      const pulse = now * 0.0004;
      for (let i = 0; i < 3; i++) {
        const ph = (pulse + i*0.33) % 1;
        const r = 50 + ph*(wellR-50);
        const a = (1 - ph)*0.035;
        ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI*2);
        ctx.strokeStyle = `rgba(200,195,230,${a})`; ctx.lineWidth = 0.5; ctx.stroke();
      }
    }

    // Background stars — a fixed-size, untouchable white starfield. They never
    // scale with zoom and ignore the cursor entirely: constant pinpoints of
    // light strewn infinitely across the void, each smaller than any body you
    // can create. Only a slow ambient drift + parallax-on-pan give them life.
    const parallax = 0.2;
    for (const p of this.bg) {
      p.x += Math.cos(p.angle)*p.speed*dt;
      p.y += Math.sin(p.angle)*p.speed*dt;
      // Parallax with camera pan, but never with zoom — on-screen size and
      // spacing stay identical at every zoom. Wrap keeps the field infinite.
      let sx = (p.x - camera.x*parallax) + W/2;
      let sy = (p.y - camera.y*parallax) + H/2;
      if (sx < -100) p.x += 6000;
      if (sx > W+100) p.x -= 6000;
      if (sy < -100) p.y += 6000;
      if (sy > H+100) p.y -= 6000;

      const twinkle = Math.sin(now*0.001 + p.twinkleOffset)*0.3 + 0.7;
      const alpha = Math.min(p.opacity*twinkle, 1);
      ctx.beginPath();
      ctx.arc(sx, sy, BG_STAR_R, 0, Math.PI*2);
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.fill();
    }

    // Thought physics
    for (const t of galaxyState.thoughts) {
      if (t.state === 'trashed') continue;
      if (galaxyState.drag?.thoughtId === t.id) continue;
      const ph = this.getPhys(t.id);
      if (Math.abs(ph.vx)>0.05 || Math.abs(ph.vy)>0.05) {
        t.position.x += ph.vx*dt;
        t.position.y += ph.vy*dt;
        ph.vx *= Math.pow(0.96, dt);
        ph.vy *= Math.pow(0.96, dt);
      } else { ph.vx = 0; ph.vy = 0; }
    }

    // Imported Obsidian links / future constellations
    const activeThoughts = galaxyState.thoughts.filter(t => t.state !== 'trashed');
    const thoughtById = new Map(activeThoughts.map(t => [t.id, t]));
    const drawnLinks = new Set();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const t of activeThoughts) {
      if (!Array.isArray(t.links) || t.links.length === 0) continue;
      const from = this.worldToScreen(t.position.x, t.position.y);
      for (const targetId of t.links) {
        const target = thoughtById.get(targetId);
        if (!target) continue;
        const key = [t.id, targetId].sort().join('::');
        if (drawnLinks.has(key)) continue;
        drawnLinks.add(key);
        const to = this.worldToScreen(target.position.x, target.position.y);
        const dx = to.x - from.x, dy = to.y - from.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 8) continue;
        const alpha = Math.max(0.04, Math.min(0.18, 0.13 * camera.zoom));
        const grad = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
        grad.addColorStop(0, hexToRgba(t.color, alpha));
        grad.addColorStop(0.5, 'rgba(255,255,255,0.08)');
        grad.addColorStop(1, hexToRgba(target.color, alpha));
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(0.35, Math.min(1.1, camera.zoom * 0.55));
        ctx.stroke();
      }
    }
    ctx.restore();

    // Thoughts
    for (const t of activeThoughts) {
      const scr = this.worldToScreen(t.position.x, t.position.y);
      const sz = t.size * camera.zoom;
      const isDrag = galaxyState.drag?.thoughtId === t.id;
      const isSel = galaxyState.selectedId === t.id;
      const pulse = isDrag ? 1.05 : Math.sin(now*0.0015 + t.createdAt*0.001)*0.12 + 0.9;
      const glowR = sz * (GLOW_MULT[t.state] ?? 3.4) * pulse;

      // Layered cosmic body — shaded sphere, plasma star, ringed planet, or
      // orbiting system, matching the .cb component used on the lens pages.
      this.drawCosmicBody(ctx, scr.x, scr.y, sz, t, now, { glowR, pulse, isSel, isDrag });

      // Selected: breathing ring
      if (isSel) {
        const ringR = glowR + 10 + Math.sin(now*0.003)*4;
        ctx.beginPath(); ctx.arc(scr.x, scr.y, ringR, 0, Math.PI*2);
        ctx.strokeStyle = hexToRgba(t.color, 0.3); ctx.lineWidth = 0.5;
        ctx.stroke();
      }

      // Drag ripple
      if (isDrag) {
        const rp = (now%1500)/1500;
        for (let i = 0; i < 2; i++) {
          const p = (rp + i*0.5)%1;
          ctx.beginPath(); ctx.arc(scr.x, scr.y, sz*(2+p*6), 0, Math.PI*2);
          ctx.strokeStyle = hexToRgba(t.color, (1-p)*0.14); ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }

      // Velocity trail
      const ph = this.getPhys(t.id);
      const spd = Math.sqrt(ph.vx*ph.vx + ph.vy*ph.vy);
      if (spd > 1) {
        const a = Math.min(spd/20, 0.3);
        const tl = Math.min(spd*3, 80)*camera.zoom;
        const ang = Math.atan2(-ph.vy, -ph.vx);
        const tx = scr.x + Math.cos(ang)*tl, ty = scr.y + Math.sin(ang)*tl;
        const tg = ctx.createLinearGradient(scr.x, scr.y, tx, ty);
        tg.addColorStop(0, hexToRgba(t.color, a));
        tg.addColorStop(1, hexToRgba(t.color, 0));
        ctx.beginPath(); ctx.moveTo(scr.x, scr.y); ctx.lineTo(tx, ty);
        ctx.strokeStyle = tg; ctx.lineWidth = sz*1.5; ctx.lineCap='round'; ctx.stroke();
      }

      // Title label (only beyond zoom). Inter keeps canvas labels visually
      // consistent with the DOM chrome above; falls back to system UI fonts.
      if (t.title && camera.zoom > 0.45) {
        const fs = Math.max(10, 11.5 * camera.zoom);
        ctx.font = `450 ${fs}px "Inter", -apple-system, system-ui, sans-serif`;
        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        ctx.textAlign = 'center';
        ctx.fillText(t.title, scr.x, scr.y + glowR + fs + 4);
      }
    }

    // Hold-to-create
    if (galaxyState.hold && !galaxyState.drag) {
      const el = now - galaxyState.hold.time;
      const prog = Math.min(el/1200, 1);
      const hx = galaxyState.hold.x, hy = galaxyState.hold.y;
      if (prog > 0.02) {
        const r = 2 + prog*16;

        // ambient halo, brightening as the body forms
        const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, r*4.2);
        g.addColorStop(0, `rgba(220,210,255,${prog*0.85})`);
        g.addColorStop(0.34, `rgba(180,165,255,${prog*0.28})`);
        g.addColorStop(1, 'rgba(150,130,255,0)');
        ctx.beginPath(); ctx.arc(hx, hy, r*4.2, 0, Math.PI*2); ctx.fillStyle = g; ctx.fill();

        // dust motes gathering inward toward the nascent core
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 7; i++) {
          const a0 = (i/7)*Math.PI*2 + now*0.0006;
          const rr = r*(4 - prog*2.4)*(0.6 + ((i*37)%100)/100*0.6);
          const tw = Math.sin(now*0.004 + i)*0.5 + 0.5;
          ctx.beginPath(); ctx.arc(hx + Math.cos(a0)*rr, hy + Math.sin(a0)*rr, 1.1, 0, Math.PI*2);
          ctx.fillStyle = `rgba(255,255,255,${0.5*tw*prog})`; ctx.fill();
        }
        ctx.restore();

        // diffraction spikes ignite in the final third of the hold
        if (prog > 0.62) {
          const sa = (prog - 0.62)/0.38;
          const len = r*3.4*sa, w = Math.max(0.8, r*0.18);
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(hx, hy);
          for (let k = 0; k < 2; k++) {
            const vert = k === 0;
            const lg = vert ? ctx.createLinearGradient(0,-len,0,len) : ctx.createLinearGradient(-len,0,len,0);
            lg.addColorStop(0, 'rgba(255,255,255,0)');
            lg.addColorStop(0.5, `rgba(255,255,255,${0.8*sa})`);
            lg.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = lg; ctx.beginPath();
            if (vert) { ctx.moveTo(0,-len); ctx.lineTo(w,0); ctx.lineTo(0,len); ctx.lineTo(-w,0); }
            else { ctx.moveTo(-len,0); ctx.lineTo(0,-w); ctx.lineTo(len,0); ctx.lineTo(0,w); }
            ctx.closePath(); ctx.fill();
          }
          ctx.restore();
        }

        // shaded, brightening core (light from upper-left → white-hot)
        const cg = ctx.createRadialGradient(hx - r*0.3, hy - r*0.32, 0, hx, hy, r);
        cg.addColorStop(0, `rgba(255,255,255,${0.6 + prog*0.4})`);
        cg.addColorStop(0.5, `rgba(232,228,255,${0.55 + prog*0.4})`);
        cg.addColorStop(1, `rgba(165,180,252,${0.3 + prog*0.45})`);
        ctx.beginPath(); ctx.arc(hx, hy, r, 0, Math.PI*2); ctx.fillStyle = cg; ctx.fill();

        if (prog > 0.3) {
          const rp = ((prog - 0.3)*3) % 1;
          ctx.beginPath(); ctx.arc(hx, hy, r + rp*34, 0, Math.PI*2);
          ctx.strokeStyle = `rgba(200,180,255,${(1-rp)*0.24})`; ctx.lineWidth = 0.5; ctx.stroke();
        }

        // Status label
        const ta = Math.min(prog*2, 0.8);
        ctx.save();
        ctx.font = `500 11px "Inter", -apple-system, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = `rgba(255,255,255,${ta})`;
        ctx.fillText('Forming a star', hx, hy + r*4 + 22);
        ctx.font = `400 9.5px "Inter", -apple-system, system-ui, sans-serif`;
        ctx.fillStyle = `rgba(200,190,240,${ta*0.55})`;
        ctx.fillText('release to seed an idea', hx, hy + r*4 + 36);
        ctx.restore();

        if (Math.random() < prog*0.6) {
          const ang = Math.random()*Math.PI*2;
          const spd = 0.3 + Math.random()*1.5;
          this.birth.push({
            x: hx, y: hy,
            vx: Math.cos(ang)*spd, vy: Math.sin(ang)*spd,
            life: 1, maxLife: 40 + Math.random()*30,
            size: 0.5 + Math.random()*1.6,
            opacity: 0.4 + Math.random()*0.5,
          });
        }
      }
    }

    // Birth particles
    this.birth = this.birth.filter(p => {
      p.x += p.vx*dt; p.y += p.vy*dt;
      p.vx *= 0.98; p.vy *= 0.98;
      p.life += dt;
      const t = 1 - p.life/p.maxLife;
      if (t <= 0) return false;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size*t, 0, Math.PI*2);
      ctx.fillStyle = `rgba(205,185,255,${p.opacity*t})`; ctx.fill();
      return true;
    });

    // Shooting
    for (let i = galaxyState.shooting.length - 1; i >= 0; i--) {
      const a = galaxyState.shooting[i];
      const el = now - a.startTime;
      const dur = 1800;
      const prog = Math.min(el/dur, 1);
      if (prog >= 1) { galaxyState.shooting.splice(i, 1); continue; }
      const ease = 1 - Math.pow(1 - prog, 3);
      const arcH = 200;
      const midX = (a.fromX + a.toX)/2;
      const midY = Math.min(a.fromY, a.toY) - arcH;
      const mt = 1 - ease;
      const wx = mt*mt*a.fromX + 2*mt*ease*midX + ease*ease*a.toX;
      const wy = mt*mt*a.fromY + 2*mt*ease*midY + ease*ease*a.toY;
      const scr = this.worldToScreen(wx, wy);
      if (Math.random() < 0.7) {
        this.trail.push({
          x: scr.x + (Math.random()-0.5)*4, y: scr.y + (Math.random()-0.5)*4,
          life: 0, maxLife: 30 + Math.random()*20,
          size: 1 + Math.random()*2, color: a.color,
        });
      }
      const sz = 4*(1 - prog*0.5)*camera.zoom;
      const g = ctx.createRadialGradient(scr.x, scr.y, 0, scr.x, scr.y, sz*5);
      g.addColorStop(0, hexToRgba('#ffffff', 0.9));
      g.addColorStop(0.3, hexToRgba(a.color, 0.4));
      g.addColorStop(1, hexToRgba(a.color, 0));
      ctx.beginPath(); ctx.arc(scr.x, scr.y, sz*5, 0, Math.PI*2); ctx.fillStyle = g; ctx.fill();
      ctx.beginPath(); ctx.arc(scr.x, scr.y, sz, 0, Math.PI*2); ctx.fillStyle = '#fff'; ctx.fill();
    }
    this.trail = this.trail.filter(p => {
      p.life += dt;
      const tt = 1 - p.life/p.maxLife;
      if (tt <= 0) return false;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size*tt, 0, Math.PI*2);
      ctx.fillStyle = hexToRgba(p.color, tt*0.65); ctx.fill();
      return true;
    });

    // Destroy
    for (let i = galaxyState.destroying.length - 1; i >= 0; i--) {
      const a = galaxyState.destroying[i];
      const el = now - a.startTime;
      const p1 = 1200, p2 = 800;
      if (el > p1 + p2) { galaxyState.destroying.splice(i, 1); continue; }
      const scr = this.worldToScreen(a.x, a.y);
      if (el < p1) {
        const tt = el/p1;
        const cx = scr.x + tt*350;
        const cy = scr.y - tt*80 + tt*tt*200;
        const sz = (1 - tt*0.6)*5*camera.zoom;
        if (Math.random() < 0.8) {
          const ang = Math.PI + (Math.random()-0.5)*1.2;
          this.explosion.push({
            x: cx, y: cy,
            vx: Math.cos(ang)*(0.5+Math.random()),
            vy: Math.sin(ang)*(0.5+Math.random()),
            life: 0, maxLife: 25 + Math.random()*15,
            size: 1 + Math.random()*2,
            color: Math.random() > 0.5 ? '#ff6b35' : '#ff4444',
          });
        }
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, sz*4);
        g.addColorStop(0, 'rgba(255,100,50,0.9)');
        g.addColorStop(0.5, 'rgba(255,60,30,0.3)');
        g.addColorStop(1, 'rgba(255,40,20,0)');
        ctx.beginPath(); ctx.arc(cx, cy, sz*4, 0, Math.PI*2); ctx.fillStyle = g; ctx.fill();
        ctx.beginPath(); ctx.arc(cx, cy, sz, 0, Math.PI*2); ctx.fillStyle = '#ffaa44'; ctx.fill();
      } else {
        const tt = (el - p1)/p2;
        if (tt < 0.05) {
          for (let k = 0; k < 32; k++) {
            const ang = Math.random()*Math.PI*2;
            const spd = 1 + Math.random()*4;
            this.explosion.push({
              x: scr.x + 350, y: scr.y + 120,
              vx: Math.cos(ang)*spd, vy: Math.sin(ang)*spd,
              life: 0, maxLife: 30 + Math.random()*30,
              size: 0.5 + Math.random()*3,
              color: ['#ff6b35','#ff4444','#ffaa44','#ff8855'][Math.floor(Math.random()*4)],
            });
          }
        }
      }
    }
    this.explosion = this.explosion.filter(p => {
      p.x += p.vx*dt; p.y += p.vy*dt;
      p.vy += 0.02*dt; p.vx *= 0.99;
      p.life += dt;
      const tt = 1 - p.life/p.maxLife;
      if (tt <= 0) return false;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size*tt, 0, Math.PI*2);
      ctx.fillStyle = hexToRgba(p.color, tt*0.8); ctx.fill();
      return true;
    });

    // Evolution
    for (let i = galaxyState.evolving.length - 1; i >= 0; i--) {
      const a = galaxyState.evolving[i];
      const el = now - a.startTime;
      const dur = 2800;
      if (el > dur) {
        galaxyState.evolving.splice(i, 1);
        this.evoBurst.delete(a.thoughtId);
        if (window.__CM_DEBUG__) console.log('[canvas] evolve complete →', a.toState, 'el=', el | 0);
        // Apply evolution unconditionally so the state change can't be lost.
        actions.evolve(a.thoughtId, a.toState);
        // Only planets / solar systems prompt for a celestial name.
        if (a.toState === 'planet' || a.toState === 'solar_system') {
          actions.setPendingEvolution({ thoughtId: a.thoughtId, state: a.toState });
        }
        continue;
      }
      const scr = this.worldToScreen(a.x, a.y);
      const prog = el/dur;
      if (!this.evoBurst.has(a.thoughtId)) {
        this.evoBurst.add(a.thoughtId);
        for (let k = 0; k < 48; k++) {
          const ang = Math.random()*Math.PI*2;
          const spd = 0.8 + Math.random()*3;
          this.evo.push({
            x: scr.x, y: scr.y,
            vx: Math.cos(ang)*spd, vy: Math.sin(ang)*spd,
            life: 0, maxLife: 50 + Math.random()*40,
            size: 1 + Math.random()*2.5,
            color: Math.random()>0.4?'#fff':a.color,
          });
        }
      }
      const bs = a.fromSize*camera.zoom;
      const ts = a.toSize*camera.zoom;
      let cs, gi;
      if (prog < 0.35) {
        const p1 = prog/0.35; const e = 1 - Math.pow(1-p1,3);
        cs = bs*(1 + e*0.5); gi = 0.4 + e*0.6;
      } else if (prog < 0.7) {
        const p2 = (prog-0.35)/0.35; const e = 1 - Math.pow(1-p2,2);
        cs = bs*1.5 + (ts - bs*1.5)*e*1.2; gi = 1 - p2*0.2;
      } else {
        const p3 = (prog-0.7)/0.3; const e = 1 - Math.pow(1-p3,2);
        cs = ts*1.2 + (ts - ts*1.2)*e; gi = 0.8 - p3*0.4;
      }
      // Shockwaves
      if (prog < 0.6) {
        for (let r = 0; r < 3; r++) {
          const rp = (prog*3 + r*0.3)%1;
          const rr = cs*(2 + rp*8);
          ctx.beginPath(); ctx.arc(scr.x, scr.y, rr, 0, Math.PI*2);
          ctx.strokeStyle = hexToRgba(a.color, (1-rp)*0.15*gi); ctx.lineWidth = 1; ctx.stroke();
        }
      }
      const hR = cs*4.5*gi;
      const hg = ctx.createRadialGradient(scr.x, scr.y, 0, scr.x, scr.y, hR);
      hg.addColorStop(0, hexToRgba('#fff', gi*0.7));
      hg.addColorStop(0.2, hexToRgba(a.color, gi*0.5));
      hg.addColorStop(0.5, hexToRgba(a.color, gi*0.15));
      hg.addColorStop(1, hexToRgba(a.color, 0));
      ctx.beginPath(); ctx.arc(scr.x, scr.y, hR, 0, Math.PI*2); ctx.fillStyle = hg; ctx.fill();
      const cg = ctx.createRadialGradient(scr.x, scr.y, 0, scr.x, scr.y, cs);
      cg.addColorStop(0, hexToRgba('#fff', Math.min(gi+0.2,1)));
      cg.addColorStop(0.5, hexToRgba(a.color, gi*0.8));
      cg.addColorStop(1, hexToRgba(a.color, 0.1));
      ctx.beginPath(); ctx.arc(scr.x, scr.y, cs, 0, Math.PI*2); ctx.fillStyle = cg; ctx.fill();
      if (prog > 0.15 && prog < 0.8) {
        const fi = prog < 0.5 ? (prog-0.15)/0.35 : 1 - (prog-0.5)/0.3;
        const fL = cs*(6 + fi*8);
        ctx.save();
        ctx.globalAlpha = fi*0.32; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(scr.x-fL, scr.y); ctx.lineTo(scr.x+fL, scr.y);
        ctx.moveTo(scr.x, scr.y-fL); ctx.lineTo(scr.x, scr.y+fL);
        ctx.stroke();
        ctx.restore();
      }
      const lbl = a.toState==='planet' ? 'Planet' : 'Solar System';
      const ta = prog<0.15 ? prog/0.15*0.75 : prog>0.85 ? (1-prog)/0.15*0.75 : 0.75;
      ctx.save();
      ctx.font = `500 12px "Inter", -apple-system, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(255,255,255,${ta})`;
      ctx.fillText('Evolving', scr.x, scr.y + hR + 24);
      ctx.font = `400 10px "Inter", -apple-system, system-ui, sans-serif`;
      ctx.fillStyle = `rgba(220,210,255,${ta*0.6})`;
      ctx.fillText(lbl, scr.x, scr.y + hR + 40);
      ctx.restore();
    }
    this.evo = this.evo.filter(p => {
      p.x += p.vx*dt; p.y += p.vy*dt;
      p.vx *= 0.97; p.vy *= 0.97;
      p.life += dt;
      const tt = 1 - p.life/p.maxLife;
      if (tt <= 0) return false;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size*tt, 0, Math.PI*2);
      ctx.fillStyle = hexToRgba(p.color, tt*0.7); ctx.fill();
      return true;
    });
  },

  hitTest(sx, sy) {
    const world = this.screenToWorld(sx, sy);
    const vis = galaxyState.thoughts.filter(t => t.state !== 'trashed');
    for (let i = vis.length - 1; i >= 0; i--) {
      const t = vis[i];
      const dx = t.position.x - world.x, dy = t.position.y - world.y;
      const hr = Math.max(t.size*4, 18) / galaxyState.camera.zoom;
      if (Math.sqrt(dx*dx + dy*dy) < hr) return t;
    }
    return null;
  },

  bindEvents(canvas) {
    const body = document.body;

    window.addEventListener('mousemove', e => {
      document.documentElement.style.setProperty('--mx', e.clientX + 'px');
      document.documentElement.style.setProperty('--my', e.clientY + 'px');
      galaxyState.mouseX = e.clientX;
      galaxyState.mouseY = e.clientY;

      if (galaxyState.pan) {
        const dx = e.clientX - galaxyState.pan.lastX;
        const dy = e.clientY - galaxyState.pan.lastY;
        galaxyState.camera.x -= dx/galaxyState.camera.zoom;
        galaxyState.camera.y -= dy/galaxyState.camera.zoom;
        galaxyState.pan.lastX = e.clientX; galaxyState.pan.lastY = e.clientY;
        notify();
        return;
      }
      if (galaxyState.drag) {
        const w = this.screenToWorld(e.clientX, e.clientY);
        const t = galaxyState.thoughts.find(t => t.id === galaxyState.drag.thoughtId);
        if (t) { t.position.x = w.x + galaxyState.drag.offsetX; t.position.y = w.y + galaxyState.drag.offsetY; }
        const dx = e.clientX - galaxyState.drag.lastMouseX;
        const dy = e.clientY - galaxyState.drag.lastMouseY;
        galaxyState.drag.samples.push({ dx, dy });
        if (galaxyState.drag.samples.length > 5) galaxyState.drag.samples.shift();
        galaxyState.drag.lastMouseX = e.clientX; galaxyState.drag.lastMouseY = e.clientY;
        return;
      }
      if (galaxyState.hold) {
        galaxyState.hold.x = e.clientX; galaxyState.hold.y = e.clientY;
      }
    });

    canvas.addEventListener('mousedown', e => {
      if (e.button === 2) {
        galaxyState.pan = { lastX: e.clientX, lastY: e.clientY };
        return;
      }
      if (e.button !== 0) return;
      const hit = this.hitTest(e.clientX, e.clientY);
      if (hit) {
        const w = this.screenToWorld(e.clientX, e.clientY);
        const ph = this.getPhys(hit.id); ph.vx = 0; ph.vy = 0;
        galaxyState.drag = {
          thoughtId: hit.id,
          offsetX: hit.position.x - w.x, offsetY: hit.position.y - w.y,
          lastMouseX: e.clientX, lastMouseY: e.clientY, samples: [],
        };
        body.classList.add('is-holding');
      } else {
        galaxyState.hold = { x: e.clientX, y: e.clientY, time: performance.now() };
        body.classList.add('is-holding');
      }
    });

    window.addEventListener('mouseup', e => {
      if (e.button === 2 && galaxyState.pan) { galaxyState.pan = null; return; }
      body.classList.remove('is-holding');
      if (galaxyState.drag) {
        const s = galaxyState.drag.samples;
        if (s.length) {
          let avx = 0, avy = 0;
          for (const x of s) { avx += x.dx; avy += x.dy; }
          avx /= s.length; avy /= s.length;
          const ph = this.getPhys(galaxyState.drag.thoughtId);
          ph.vx = (avx/galaxyState.camera.zoom)*1.4;
          ph.vy = (avy/galaxyState.camera.zoom)*1.4;
        }
        const tot = s.reduce((a, x) => a + Math.abs(x.dx) + Math.abs(x.dy), 0);
        if (tot < 8) actions.select(galaxyState.drag.thoughtId);
        setTimeout(persist, 800);
        galaxyState.drag = null;
        return;
      }
      if (galaxyState.hold) {
        const dur = performance.now() - galaxyState.hold.time;
        if (dur > 150) {
          // Hold longer → a more "vigorous" seed (bigger within the seed band).
          const vigor = clamp01((dur - 150) / 1350);
          const w = this.screenToWorld(e.clientX, e.clientY);
          actions.addThought(w.x, w.y, vigor);
        }
        galaxyState.hold = null;
      }
    });

    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 0.92 : 1.08;
      galaxyState.camera.zoom = Math.max(0.2, Math.min(6, galaxyState.camera.zoom*factor));
      notify();
    }, { passive: false });

    canvas.addEventListener('contextmenu', e => e.preventDefault());
  },
};

Object.assign(window, { galaxyEngine, galaxyState, actions, subscribe, STAR_COLORS, hexToRgba, sizeForStage, STAGE_SIZE, clamp01 });
