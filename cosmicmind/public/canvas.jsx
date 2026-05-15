// ── Galaxy Canvas Engine ───────────────────────────────────────
// All particle work happens outside React, driving a full-bleed <canvas>.
// The React layer calls galaxyEngine.attach(canvas) once and reads/writes
// state via galaxyState (a plain object) + subscribers.

const STAR_COLORS = ['#e8e4df', '#a5b4fc', '#c4b5fd', '#93c5fd', '#fcd34d', '#fca5a5', '#86efac', '#fdba74'];

const hexToRgba = (hex, a = 1) => {
  const h = hex.replace('#', '');
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
};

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
  listeners: new Set(),
};

const notify = () => galaxyState.listeners.forEach(fn => fn());
const subscribe = (fn) => { galaxyState.listeners.add(fn); return () => galaxyState.listeners.delete(fn); };

// ── Persistence ──────────────────────────────────────────────────
const STORAGE_KEY = 'cosmicmind_v2';
const persist = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(galaxyState.thoughts));
  } catch (_) {}
};
const load = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) galaxyState.thoughts = JSON.parse(raw);
  } catch (_) {}
};

// ── Actions ──────────────────────────────────────────────────────
const uuid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
  const r = Math.random()*16|0, v = c=='x'?r:(r&0x3|0x8);
  return v.toString(16);
});

const actions = {
  addThought(x, y, size) {
    const s = Math.max(3, Math.min(size, 14));
    const t = {
      id: uuid(),
      title: '', content: '',
      createdAt: Date.now(),
      position: { x, y },
      state: 'seed',
      brightness: 0.85,
      size: s,
      baseSize: s,
      color: STAR_COLORS[Math.floor(Math.random()*STAR_COLORS.length)],
      tags: [],
      interactionCount: 0,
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
    if (t.baseSize == null) t.baseSize = t.size;
    const mult = { seed: 1, star: 1, planet: 1.6, solar_system: 2.2, trashed: 1 };
    t.state = newState;
    t.size = t.baseSize * (mult[newState] ?? 1);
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
    if (t.baseSize == null) t.baseSize = t.size;
    const mult = { seed: 1, star: 1, planet: 1.6, solar_system: 2.2, trashed: 1 };
    const toSize = t.baseSize * (mult[toState] ?? 1);
    galaxyState.evolving.push({
      thoughtId: id, startTime: performance.now(),
      x: t.position.x, y: t.position.y,
      fromState: t.state, toState,
      color: t.color, fromSize: t.size, toSize,
    });
    if (window.__CM_DEBUG__) console.log('[canvas] evolve queued →', toState);
  },
  setPendingEvolution(pe) { galaxyState.pendingEvolution = pe; notify(); },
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
    for (let i = 0; i < 420; i++) {
      this.bg.push({
        x: Math.random()*6000 - 3000,
        y: Math.random()*6000 - 3000,
        size: Math.random()*1.3 + 0.2,
        opacity: Math.random()*0.5 + 0.05,
        speed: Math.random()*0.07 + 0.005,
        angle: Math.random()*Math.PI*2,
        twinkleOffset: Math.random()*1000,
        hue: Math.random() > 0.92 ? 'tint' : 'white',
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
      this.draw(now, dt);
      requestAnimationFrame(render);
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

    // Deep gradient backdrop — subtle galactic dust
    const bgGrad = ctx.createRadialGradient(W*0.5, H*0.45, 0, W*0.5, H*0.45, Math.max(W,H)*0.8);
    bgGrad.addColorStop(0, 'rgba(20,14,38,0.55)');
    bgGrad.addColorStop(0.5, 'rgba(8,6,20,0.35)');
    bgGrad.addColorStop(1, 'rgba(3,4,10,0)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle horizontal "milky way" band
    const mwGrad = ctx.createLinearGradient(0, H*0.15, 0, H*0.85);
    mwGrad.addColorStop(0, 'rgba(120,100,180,0)');
    mwGrad.addColorStop(0.5, 'rgba(120,100,180,0.035)');
    mwGrad.addColorStop(1, 'rgba(120,100,180,0)');
    ctx.save();
    ctx.translate(W/2, H/2);
    ctx.rotate(-0.32);
    ctx.fillStyle = mwGrad;
    ctx.fillRect(-W, -H*0.2, W*2, H*0.4);
    ctx.restore();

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

    // Background stars
    for (const p of this.bg) {
      p.x += Math.cos(p.angle)*p.speed*dt;
      p.y += Math.sin(p.angle)*p.speed*dt;
      const parallax = 0.2;
      let sx = (p.x - camera.x*parallax)*camera.zoom + W/2;
      let sy = (p.y - camera.y*parallax)*camera.zoom + H/2;
      if (sx < -100) p.x += 6000;
      if (sx > W+100) p.x -= 6000;
      if (sy < -100) p.y += 6000;
      if (sy > H+100) p.y -= 6000;

      const dxC = sx - mx, dyC = sy - my;
      const dC = Math.sqrt(dxC*dxC + dyC*dyC);
      const wellRange = 340;
      const boost = dC < wellRange ? (1 - dC/wellRange)*0.4 : 0;
      let drawX = sx, drawY = sy;
      if (dC < wellRange && dC > 5) {
        const pull = (1 - dC/wellRange)*3;
        drawX = sx - (dxC/dC)*pull;
        drawY = sy - (dyC/dC)*pull;
      }

      const twinkle = Math.sin(now*0.001 + p.twinkleOffset)*0.3 + 0.7;
      const alpha = Math.min(p.opacity*twinkle + boost, 1);
      ctx.beginPath();
      ctx.arc(drawX, drawY, p.size + boost*0.8, 0, Math.PI*2);
      ctx.fillStyle = p.hue === 'tint'
        ? `rgba(200,190,230,${alpha})`
        : `rgba(230,225,218,${alpha})`;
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

    // Thoughts
    for (const t of galaxyState.thoughts) {
      if (t.state === 'trashed') continue;
      const scr = this.worldToScreen(t.position.x, t.position.y);
      const sz = t.size * camera.zoom;
      const isDrag = galaxyState.drag?.thoughtId === t.id;
      const isSel = galaxyState.selectedId === t.id;
      const pulse = isDrag ? 1.05 : Math.sin(now*0.0015 + t.createdAt*0.001)*0.12 + 0.9;
      const glowR = sz * (t.state==='planet'?4:t.state==='solar_system'?5:3.4) * pulse;

      // Outer halo
      const halo = ctx.createRadialGradient(scr.x, scr.y, 0, scr.x, scr.y, glowR);
      halo.addColorStop(0, hexToRgba(t.color, (isDrag||isSel?0.55:0.4)*t.brightness));
      halo.addColorStop(0.4, hexToRgba(t.color, 0.1*t.brightness));
      halo.addColorStop(1, hexToRgba(t.color, 0));
      ctx.beginPath(); ctx.arc(scr.x, scr.y, glowR, 0, Math.PI*2);
      ctx.fillStyle = halo; ctx.fill();

      // Core
      const core = ctx.createRadialGradient(scr.x, scr.y, 0, scr.x, scr.y, sz*pulse);
      core.addColorStop(0, hexToRgba('#ffffff', 0.98*t.brightness));
      core.addColorStop(0.5, hexToRgba(t.color, 0.75*t.brightness));
      core.addColorStop(1, hexToRgba(t.color, 0.12));
      ctx.beginPath(); ctx.arc(scr.x, scr.y, sz*pulse, 0, Math.PI*2);
      ctx.fillStyle = core; ctx.fill();

      // Cross flare
      if (t.brightness > 0.6 && sz > 2) {
        ctx.save();
        ctx.globalAlpha = t.brightness*0.18*pulse;
        ctx.strokeStyle = t.color; ctx.lineWidth = 0.5;
        const fL = sz*4.5;
        ctx.beginPath();
        ctx.moveTo(scr.x-fL, scr.y); ctx.lineTo(scr.x+fL, scr.y);
        ctx.moveTo(scr.x, scr.y-fL); ctx.lineTo(scr.x, scr.y+fL);
        ctx.stroke();
        ctx.restore();
      }

      // Seed ring (dashed)
      if (t.state === 'seed' && sz > 1.2) {
        ctx.save();
        ctx.globalAlpha = 0.4;
        ctx.strokeStyle = t.color; ctx.lineWidth = 0.5;
        ctx.setLineDash([2, 3]);
        ctx.beginPath(); ctx.arc(scr.x, scr.y, sz*2.6*pulse, 0, Math.PI*2); ctx.stroke();
        ctx.restore();
      }

      // Star faint ring
      if (t.state === 'star' && sz > 1.5) {
        ctx.save();
        ctx.globalAlpha = (isDrag||isSel?0.22:0.09) * t.brightness;
        ctx.strokeStyle = t.color; ctx.lineWidth = 0.5;
        ctx.beginPath(); ctx.arc(scr.x, scr.y, sz*2.5*pulse, 0, Math.PI*2); ctx.stroke();
        ctx.restore();
      }

      // Planet ring
      if (t.state === 'planet') {
        ctx.save();
        ctx.globalAlpha = 0.34;
        ctx.strokeStyle = t.color; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(scr.x, scr.y, sz*3, sz*0.9, 0.4, 0, Math.PI*2);
        ctx.stroke();
        ctx.restore();
      }

      // Solar system
      if (t.state === 'solar_system') {
        ctx.save();
        ctx.strokeStyle = t.color; ctx.lineWidth = 0.5;
        for (let r = 0; r < 3; r++) {
          const orb = sz * (2.5 + r*1.5);
          ctx.globalAlpha = 0.22;
          ctx.beginPath();
          ctx.ellipse(scr.x, scr.y, orb, orb*0.6, 0.3, 0, Math.PI*2);
          ctx.stroke();
          const ang = now*0.0005*(1 + r*0.3) + r*2;
          const dx = scr.x + Math.cos(ang)*orb;
          const dy = scr.y + Math.sin(ang)*orb*0.6;
          ctx.globalAlpha = 0.7;
          ctx.beginPath(); ctx.arc(dx, dy, 1.6, 0, Math.PI*2);
          ctx.fillStyle = hexToRgba(t.color, 0.7); ctx.fill();
        }
        ctx.restore();
      }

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
        const r = 2 + prog*14;
        const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, r*4);
        g.addColorStop(0, `rgba(220,200,255,${prog*0.9})`);
        g.addColorStop(0.35, `rgba(180,160,255,${prog*0.3})`);
        g.addColorStop(1, 'rgba(150,130,255,0)');
        ctx.beginPath(); ctx.arc(hx, hy, r*4, 0, Math.PI*2); ctx.fillStyle = g; ctx.fill();
        ctx.beginPath(); ctx.arc(hx, hy, r, 0, Math.PI*2);
        ctx.fillStyle = `rgba(255,255,255,${0.35 + prog*0.65})`; ctx.fill();

        if (prog > 0.3) {
          const rp = ((prog - 0.3)*3) % 1;
          ctx.beginPath(); ctx.arc(hx, hy, r + rp*32, 0, Math.PI*2);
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
      const hR = cs*6*gi;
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
          const sz = 3 + Math.min(dur/150, 11);
          const w = this.screenToWorld(e.clientX, e.clientY);
          actions.addThought(w.x, w.y, sz);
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

Object.assign(window, { galaxyEngine, galaxyState, actions, subscribe, STAR_COLORS, hexToRgba });
