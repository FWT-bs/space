// ── CosmicMind — Liquid Glass App ─────────────────────────────
const { useEffect, useState, useRef, useMemo, useCallback } = React;

// Framer Motion (loaded via UMD in index.html → window.Motion)
const { motion, AnimatePresence, LayoutGroup, MotionConfig } = window.Motion;

// Shared spring tuned for the liquid-glass feel: quick but settled.
const SPRING = { type: 'spring', stiffness: 260, damping: 28, mass: 0.9 };
const SPRING_SOFT = { type: 'spring', stiffness: 180, damping: 24 };
const SPRING_POP  = { type: 'spring', stiffness: 420, damping: 26 };

// Seed some demo thoughts so the galaxy feels populated on first load
function seedDemoThoughts() {
  if (galaxyState.thoughts.length > 0) return;
  const demo = [
    { title: 'Ambient memory',      content: 'Ideas that surface only in quiet moments. What are the conditions?', state: 'star', color: '#a5b4fc', pos: [-120, -80], size: 6, tags: ['research','wip'] },
    { title: 'Liquid interfaces',   content: 'Surfaces that feel alive — reacting, breathing, reflecting light.',    state: 'planet', color: '#c4b5fd', pos: [180, -40], size: 7, tags: ['design'] },
    { title: 'Writing as mapping',  content: 'A note is a coordinate. A galaxy is the corpus.',                      state: 'star', color: '#93c5fd', pos: [60, 140], size: 5, tags: ['essay'] },
    { title: 'Andromeda',           content: 'Collection: everything I\'ve read about the observer problem.',        state: 'solar_system', color: '#fcd34d', pos: [-220, 120], size: 6, tags: ['reading'] },
    { title: 'Field notes',         content: '',                                                                      state: 'star', color: '#fca5a5', pos: [260, 160], size: 4, tags: [] },
    { title: 'Something new',       content: '',                                                                      state: 'seed', color: '#e8e4df', pos: [-40, 220], size: 4, tags: [] },
    { title: 'Cold start problem',  content: 'Why do new ideas feel so fragile?',                                     state: 'star', color: '#86efac', pos: [-300, -200], size: 5, tags: ['essay'] },
  ];
  demo.forEach((d, i) => {
    galaxyState.thoughts.push({
      id: 'demo-' + i,
      title: d.title, content: d.content,
      createdAt: Date.now() - (i+1)*86400000*2,
      position: { x: d.pos[0], y: d.pos[1] },
      state: d.state,
      brightness: 0.9,
      size: d.size,
      color: d.color,
      tags: d.tags,
      interactionCount: 0,
      lastInteraction: Date.now(),
    });
  });
}

// Random name pools (mirrors source)
const NAMES_STARS = ['Sirius','Betelgeuse','Rigel','Vega','Polaris','Aldebaran','Antares','Arcturus','Capella','Procyon','Altair','Deneb','Fomalhaut','Canopus','Regulus','Mimosa','Bellatrix','Alnilam','Castor','Pollux'];
const NAMES_PLANETS = ['Kepler-442b','Proxima b','TRAPPIST-1e','Ross 128 b','Tau Ceti e','K2-18b','Teegarden b','Wolf 1061c','GJ 357d','Kepler-452b','Luyten b','HD 40307g'];
const NAMES_GALAXIES = ['Andromeda','Triangulum','Sombrero','Whirlpool','Pinwheel','Sunflower','Cigar','Fireworks','Sculptor','Centaurus A'];
const randomPlanetName = () => NAMES_PLANETS[Math.floor(Math.random()*NAMES_PLANETS.length)];
const randomSystemName = () => {
  const pool = [...NAMES_STARS, ...NAMES_GALAXIES];
  return pool[Math.floor(Math.random()*pool.length)];
};

const timeAgo = ts => {
  const s = Math.floor((Date.now()-ts)/1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s/60); if (m < 60) return `${m}m ago`;
  const h = Math.floor(m/60); if (h < 24) return `${h}h ago`;
  const d = Math.floor(h/24); if (d < 30) return `${d}d ago`;
  const mo = Math.floor(d/30); return `${mo}mo ago`;
};

const COLORS = [
  { v: '#e8e4df', label: 'Pearl' },
  { v: '#a5b4fc', label: 'Indigo' },
  { v: '#c4b5fd', label: 'Violet' },
  { v: '#93c5fd', label: 'Sky' },
  { v: '#fcd34d', label: 'Gold' },
  { v: '#fca5a5', label: 'Rose' },
  { v: '#86efac', label: 'Mint' },
  { v: '#fdba74', label: 'Amber' },
];

// Hook to subscribe to galaxy state
function useGalaxy() {
  const [, force] = useState(0);
  useEffect(() => subscribe(() => force(n => n + 1)), []);
  return galaxyState;
}

// ── Navbar ────────────────────────────────────────────────────
function Navbar() {
  const g = useGalaxy();
  const [tab, setTab] = useState(null);
  const closeRef = useRef(null);
  const prevCamRef = useRef(null);

  const active = g.thoughts.filter(t => t.state !== 'trashed');
  const ideas = active.filter(t => t.state === 'star' || t.state === 'seed');
  const evolved = active.filter(t => t.state === 'planet' || t.state === 'solar_system');
  const trashed = g.thoughts.filter(t => t.state === 'trashed');

  const openTab = t => {
    if (closeRef.current) { clearTimeout(closeRef.current); closeRef.current = null; }
    setTab(t);
  };
  const scheduleClose = () => {
    closeRef.current = setTimeout(() => {
      setTab(null);
      if (prevCamRef.current) { actions.animateCamera(prevCamRef.current); prevCamRef.current = null; }
    }, 240);
  };
  const cancelClose = () => { if (closeRef.current) { clearTimeout(closeRef.current); closeRef.current = null; } };

  const navigateTo = t => {
    prevCamRef.current = null;
    actions.animateCamera({ x: t.position.x, y: t.position.y, zoom: Math.max(g.camera.zoom, 2) });
    setTimeout(() => { actions.select(t.id); setTab(null); }, 1500);
  };

  const previewHover = t => {
    if (!prevCamRef.current) prevCamRef.current = { ...g.camera };
    actions.animateCamera({ x: t.position.x, y: t.position.y, zoom: Math.max(g.camera.zoom, 1.8) });
  };

  const tabs = [
    { key: 'ideas',   label: 'Ideas',   count: ideas.length,   list: ideas },
    { key: 'evolved', label: 'Evolved', count: evolved.length, list: evolved },
    { key: 'trashed', label: 'Trashed', count: trashed.length, list: trashed },
  ];

  const current = tabs.find(t => t.key === tab);

  return (
    <LayoutGroup>
      <motion.nav
        className="navbar lg"
        initial={{ opacity: 0, x: '-50%', y: -18 }}
        animate={{ opacity: 1, x: '-50%', y: 0 }}
        transition={{ ...SPRING_SOFT, delay: 0.25 }}
      >
        <div className="brand">
          <span className="brand-mark"><IcoBrand size={15} /></span>
          <span>CosmicMind</span>
        </div>
        <div className="nav-divider" />
        <div className="nav-tabs">
          {tabs.map(t => (
            <motion.button
              key={t.key}
              className={`nav-tab ${tab === t.key ? 'active':''}`}
              onMouseEnter={() => openTab(t.key)}
              onMouseLeave={scheduleClose}
              whileHover={{ y: -0.5 }}
              whileTap={{ scale: 0.97 }}
              transition={SPRING_POP}
            >
              {tab === t.key && (
                <motion.span
                  className="nav-tab-bg"
                  layoutId="nav-tab-bg"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <span>{t.label}</span>
              {t.count > 0 && <span className="nav-count">{t.count}</span>}
            </motion.button>
          ))}
        </div>
        <div className="nav-divider" />
        <span className="zoom-pill">{Math.round(g.camera.zoom * 100)}%</span>
      </motion.nav>

      <AnimatePresence>
        {current && (
          <motion.div
            key="dropdown"
            className="dropdown lg"
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
            initial={{ opacity: 0, x: '-50%', y: -8, scale: 0.97 }}
            animate={{ opacity: 1, x: '-50%', y: 0, scale: 1 }}
            exit={{ opacity: 0, x: '-50%', y: -6, scale: 0.98 }}
            transition={SPRING_SOFT}
          >
            <motion.div
              className="dropdown-scroll"
              initial="hidden"
              animate="show"
              variants={{
                hidden: {},
                show: { transition: { staggerChildren: 0.035, delayChildren: 0.04 } },
              }}
            >
              {current.list.length === 0 ? (
                <motion.div
                  className="dropdown-empty"
                  variants={{ hidden: { opacity: 0, y: 4 }, show: { opacity: 1, y: 0 } }}
                >
                  {tab === 'trashed' ? 'nothing trashed' : 'no ideas yet — press and hold on the galaxy'}
                </motion.div>
              ) : current.list.map(t => (
                <motion.div
                  key={t.id}
                  className="dropdown-item"
                  variants={{
                    hidden: { opacity: 0, x: -10 },
                    show:   { opacity: 1, x: 0 },
                  }}
                  whileHover={{ x: 2 }}
                  transition={SPRING_POP}
                  onMouseEnter={() => tab !== 'trashed' && previewHover(t)}
                  onClick={() => tab !== 'trashed' ? navigateTo(t) : actions.select(t.id)}
                >
                  <div className="dropdown-dot" style={{ background: t.color }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="dropdown-title">{t.title || 'untitled'}</div>
                  </div>
                  <div style={{ color: 'rgba(255,255,255,.3)', display: 'flex', alignItems: 'center' }}>
                    <StateIcon state={t.state === 'trashed' ? 'star' : t.state} size={13} />
                  </div>
                  {tab === 'trashed' && (
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="btn-ghost" style={{padding:'4px 8px', fontSize: 10.5}}
                        onClick={e => { e.stopPropagation(); actions.restore(t.id); }}>restore</button>
                      <button className="btn-ghost danger" style={{padding:'4px 8px', fontSize: 10.5}}
                        onClick={e => { e.stopPropagation(); actions.deletePermanent(t.id); }}>delete</button>
                    </div>
                  )}
                </motion.div>
              ))}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </LayoutGroup>
  );
}

// ── Auth pill (detached, flush-right) ────────────────────────
// Pulled out of the center nav so it can literally touch the right edge of
// the viewport — styled as a left-rounded pill anchored to `right: 0`.
function NavAuth() {
  return (
    <motion.div
      className="nav-auth-bar"
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ ...SPRING_SOFT, delay: 0.3 }}
    >
      <motion.button
        className="nav-login"
        onClick={() => actions.select(null)}
        whileHover={{ y: -0.5 }}
        whileTap={{ scale: 0.97 }}
        transition={SPRING_POP}
      >
        Log in
      </motion.button>
      <motion.button
        className="nav-signup"
        onClick={() => actions.select(null)}
        whileHover={{ y: -1, scale: 1.02 }}
        whileTap={{ scale: 0.97 }}
        transition={SPRING_POP}
      >
        Sign up
      </motion.button>
    </motion.div>
  );
}

// ── Editor Modal ──────────────────────────────────────────────
function EditorModal() {
  const g = useGalaxy();
  const t = g.thoughts.find(x => x.id === g.selectedId);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [color, setColor] = useState('#e8e4df');
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState('');
  const [editing, setEditing] = useState(false);
  const titleRef = useRef(null);

  useEffect(() => {
    if (!t) return;
    setTitle(t.title); setContent(t.content); setColor(t.color); setTags(t.tags || []);
    const shouldEdit = t.state === 'seed';
    setEditing(shouldEdit);
    if (shouldEdit) setTimeout(() => titleRef.current?.focus(), 150);
  }, [t?.id]);

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape' && t) actions.select(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [t]);

  const show = !!(t && t.state !== 'trashed');
  const isSeed = t && t.state === 'seed';

  const save = () => {
    actions.update(t.id, { title, content, color, tags });
    if (isSeed) actions.evolve(t.id, 'star');
    actions.triggerShoot(t.id);
    actions.select(null);
  };
  const destroy = () => {
    actions.triggerDestroy(t.id);
    actions.trash(t.id);
    actions.select(null);
  };
  const addTag = () => {
    const v = tagInput.trim().toLowerCase();
    if (v && !tags.includes(v)) setTags([...tags, v]);
    setTagInput('');
  };
  const evolve = newState => {
    if (t.state === newState) { actions.select(null); return; }
    actions.update(t.id, { title, content, color, tags });
    const tid = t.id;
    const tx = t.position.x, ty = t.position.y;
    // Debug breadcrumbs: each click through evolve logs its phases with a
    // timestamp. If the browser freezes we can see from DevTools which phase
    // was the last one to run (e.g. if `zoom-start` logs but `trigger-evolve`
    // never does, the freeze is happening inside the 400ms zoom window).
    if (window.__CM_DEBUG__) console.log('[evolve] click', { tid, newState, ts: performance.now() });
    actions.select(null);
    if (window.__CM_DEBUG__) console.log('[evolve] zoom-start', performance.now());
    actions.animateCamera({ x: tx, y: ty, zoom: Math.max(g.camera.zoom, 2.5) });
    setTimeout(() => {
      if (window.__CM_DEBUG__) console.log('[evolve] trigger-evolve', performance.now());
      actions.triggerEvolveAnim(tid, newState);
    }, 400);
  };

  const stateLabel = t ? (t.state === 'solar_system' ? 'Solar System' : t.state.charAt(0).toUpperCase() + t.state.slice(1)) : '';

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="editor-overlay"
          className="overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          onClick={e => { if (e.target === e.currentTarget) actions.select(null); }}
        >
          <motion.div
            className="editor lg"
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={SPRING}
            style={{
              boxShadow: `0 0 80px ${color}18, 0 28px 80px -20px rgba(0,0,0,0.7), inset 0 0.5px 0 rgba(255,255,255,0.22)`
            }}>
        {/* Head */}
        <div className="editor-head">
          <div className="state-chip">
            <span className="ic" style={{color}}><StateIcon state={t.state} size={12} /></span>
            <span>{stateLabel}</span>
          </div>
          <div className="editor-meta">{timeAgo(t.createdAt)} · {t.interactionCount} edits</div>
        </div>

        {!editing && !isSeed ? (
          <>
            {/* Read view */}
            <div className="editor-title-display">{t.title || 'untitled'}</div>
            {t.content && <div className="editor-content-display">{t.content}</div>}

            {t.tags.length > 0 && (
              <div className="tag-row" style={{ marginTop: 16 }}>
                {t.tags.map(tag => (
                  <span key={tag} className="tag-chip" style={{ cursor: 'none' }}>#{tag}</span>
                ))}
              </div>
            )}

            <div className="divider" />
            <div className="footer-row">
              <button className="btn-ghost danger" onClick={destroy}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <IcoTrash size={13} /> Destroy
                </span>
              </button>
              <button className="btn-primary" onClick={() => { setEditing(true); setTimeout(() => titleRef.current?.focus(), 100); }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <IcoPen size={12} /> Edit
                </span>
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Edit view */}
            <input
              ref={titleRef}
              className="editor-title-input"
              placeholder={isSeed ? 'name this thought…' : 'thought name'}
              value={title}
              onChange={e => setTitle(e.target.value)}
              onFocus={e => e.currentTarget.style.borderBottomColor = color + '40'}
              onBlur={e => e.currentTarget.style.borderBottomColor = 'rgba(255,255,255,.08)'}
            />
            <textarea
              className="editor-content-input"
              placeholder="expand your idea…"
              value={content}
              onChange={e => setContent(e.target.value)}
              rows={3}
            />

            <div style={{ marginTop: 20 }}>
              <div className="field-label">Glow</div>
              <div className="glow-row">
                {COLORS.map(c => (
                  <button key={c.v} className={`glow-swatch ${color === c.v ? 'sel':''}`} style={{ background: c.v + '33' }}
                    onClick={() => setColor(c.v)} aria-label={c.label}>
                    <span className="inner" style={{ background: `radial-gradient(circle at 35% 35%, ${c.v}, ${c.v}99)`, boxShadow: `0 0 12px ${c.v}60` }} />
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginTop: 18 }}>
              <div className="field-label">Tags</div>
              <div className="tag-row">
                {tags.map(tag => (
                  <span key={tag} className="tag-chip" onClick={() => setTags(tags.filter(x => x !== tag))}>#{tag}</span>
                ))}
                <input
                  className="tag-input"
                  placeholder="add…"
                  value={tagInput}
                  onChange={e => setTagInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') { e.preventDefault(); addTag(); }
                    if (e.key === 'Escape') e.stopPropagation();
                  }}
                />
              </div>
            </div>

            {!isSeed && (
              <div style={{ marginTop: 18 }}>
                <div className="field-label">Evolve</div>
                <div className="evo-row">
                  {[
                    { v: 'star', label: 'Star', ic: <IcoStar size={13} /> },
                    { v: 'planet', label: 'Planet', ic: <IcoPlanet size={13} /> },
                    { v: 'solar_system', label: 'System', ic: <IcoSystem size={13} /> },
                  ].map(opt => (
                    <button key={opt.v} className={`evo-btn ${t.state === opt.v ? 'active':''}`} onClick={() => evolve(opt.v)}>
                      {opt.ic} {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="divider" />
            <div className="footer-row">
              <button className="btn-ghost danger" onClick={destroy}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <IcoTrash size={13} /> Destroy
                </span>
              </button>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn-ghost" onClick={() => { if (isSeed) actions.select(null); else setEditing(false); }}>
                  Cancel
                </button>
                <button className="btn-primary" onClick={save}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <IcoCheck size={12} /> {isSeed ? 'Create' : 'Save'}
                  </span>
                </button>
              </div>
            </div>
          </>
        )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ── Evolution Modal ──────────────────────────────────────────
function EvolutionModal() {
  const g = useGalaxy();
  const pe = g.pendingEvolution;
  const [mode, setMode] = useState(null);
  const [customName, setCustomName] = useState('');
  const [randomName, setRandomName] = useState('');

  useEffect(() => {
    if (!pe) { setMode(null); setCustomName(''); setRandomName(''); }
  }, [pe?.thoughtId]);

  const t = pe ? g.thoughts.find(x => x.id === pe.thoughtId) : null;
  const show = !!(pe && t);
  const isPlanet = pe && pe.state === 'planet';
  const label = isPlanet ? 'planet' : 'solar system';

  const pickRandom = () => {
    const n = isPlanet ? randomPlanetName() : randomSystemName();
    setRandomName(n); setMode('choose');
  };
  const reroll = () => {
    const n = isPlanet ? randomPlanetName() : randomSystemName();
    setRandomName(n);
  };
  const confirmRandom = () => {
    actions.update(t.id, { title: randomName });
    actions.triggerShoot(t.id);
    actions.setPendingEvolution(null);
  };
  const confirmCustom = () => {
    if (customName.trim()) actions.update(t.id, { title: customName.trim() });
    actions.triggerShoot(t.id);
    actions.setPendingEvolution(null);
  };
  const cleanup = () => actions.setPendingEvolution(null);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="evo-overlay"
          className="overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
          onClick={e => { if (e.target === e.currentTarget) cleanup(); }}
        >
          <motion.div
            className="evo-modal lg"
            initial={{ opacity: 0, scale: 0.88, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 12 }}
            transition={SPRING}
            style={{
              boxShadow: `0 0 100px ${t.color}20, 0 28px 80px -20px rgba(0,0,0,0.7), inset 0 0.5px 0 rgba(255,255,255,0.22)`
            }}
          >
            <motion.div
              style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,.4)' }}
              initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12, duration: 0.35 }}
            >
              Evolved Into
            </motion.div>
            <motion.div
              className="evo-title"
              initial={{ opacity: 0, y: 10, letterSpacing: '0.02em' }}
              animate={{ opacity: 1, y: 0, letterSpacing: '-0.015em' }}
              transition={{ delay: 0.18, duration: 0.55, ease: [0.23, 1, 0.32, 1] }}
            >
              {label}
            </motion.div>
            <motion.div
              className="evo-sub"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              transition={{ delay: 0.28, duration: 0.4 }}
            >
              {t.title ? `"${t.title}"` : 'your thought'} is transforming
            </motion.div>

            <div className="evo-orb-wrap">
              {/* Outer slow ring */}
              <motion.div
                className="evo-ring"
                style={{ width: 110, height: 110 }}
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 20, ease: 'linear' }}
              />
              {/* Inner counter-rotating ring */}
              <motion.div
                className="evo-ring"
                style={{ width: 80, height: 80 }}
                animate={{ rotate: -360 }}
                transition={{ repeat: Infinity, duration: 14, ease: 'linear' }}
              />
              {/* Breathing orb — scale + subtle wobble */}
              <motion.div
                className="evo-orb"
                style={{
                  background: `radial-gradient(circle at 35% 35%, rgba(255,255,255,.9), ${t.color})`,
                  boxShadow: `0 0 40px ${t.color}70, 0 0 80px ${t.color}30`,
                }}
                initial={{ scale: 0.2, opacity: 0 }}
                animate={{
                  scale: [0.2, 1.15, 0.98, 1.04, 1],
                  opacity: 1,
                }}
                transition={{
                  scale:   { times: [0, 0.35, 0.6, 0.8, 1], duration: 1.2, ease: [0.23, 1, 0.32, 1] },
                  opacity: { duration: 0.4 },
                }}
              />
              {/* Emanating ring burst on mount */}
              <motion.div
                style={{
                  position: 'absolute',
                  width: 60, height: 60,
                  borderRadius: '50%',
                  border: `1px solid ${t.color}`,
                  pointerEvents: 'none',
                }}
                initial={{ scale: 1, opacity: 0.7 }}
                animate={{ scale: 3.2, opacity: 0 }}
                transition={{ duration: 1.4, ease: [0.23, 1, 0.32, 1], delay: 0.1 }}
              />
            </div>

            <AnimatePresence mode="wait">
              {!mode && (
                <motion.div
                  key="choose-mode"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ ...SPRING_SOFT, delay: 0.05 }}
                >
                  <motion.button
                    className="evo-choice"
                    onClick={pickRandom}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.45 }}
                    whileHover={{ y: -1, scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <div className="evo-choice-ic"><IcoDice size={16} /></div>
                    <div>
                      <div className="evo-choice-title">Random celestial name</div>
                      <div className="evo-choice-desc">from NASA / IAU catalogs</div>
                    </div>
                  </motion.button>
                  <motion.button
                    className="evo-choice"
                    onClick={() => setMode('custom')}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.55 }}
                    whileHover={{ y: -1, scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <div className="evo-choice-ic"><IcoPen size={15} /></div>
                    <div>
                      <div className="evo-choice-title">Name it yourself</div>
                      <div className="evo-choice-desc">give it a custom identity</div>
                    </div>
                  </motion.button>
                </motion.div>
              )}

              {mode === 'choose' && (
                <motion.div
                  key="random-result"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={SPRING_SOFT}
                >
                  <motion.div
                    key={randomName}
                    className="random-name"
                    initial={{ opacity: 0, scale: 0.92, filter: 'blur(4px)' }}
                    animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                    transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
                  >
                    {randomName}
                  </motion.div>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 6 }}>
                    <motion.button
                      className="btn-ghost"
                      onClick={reroll}
                      whileHover={{ y: -0.5 }}
                      whileTap={{ scale: 0.96, rotate: -8 }}
                      transition={SPRING_POP}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <IcoDice size={12} /> Reroll
                      </span>
                    </motion.button>
                    <motion.button
                      className="btn-primary"
                      onClick={confirmRandom}
                      whileHover={{ y: -1, scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      transition={SPRING_POP}
                    >
                      Accept
                    </motion.button>
                  </div>
                </motion.div>
              )}

              {mode === 'custom' && (
                <motion.div
                  key="custom-name"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={SPRING_SOFT}
                >
                  <input
                    autoFocus
                    className="editor-title-input"
                    style={{ textAlign: 'center', fontSize: 22, margin: '8px 0 18px' }}
                    placeholder={`name your ${label}…`}
                    value={customName}
                    onChange={e => setCustomName(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') confirmCustom(); }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 6 }}>
                    <motion.button
                      className="btn-ghost"
                      onClick={() => setMode(null)}
                      whileHover={{ x: -1 }}
                      whileTap={{ scale: 0.96 }}
                      transition={SPRING_POP}
                    >
                      Back
                    </motion.button>
                    <motion.button
                      className="btn-primary"
                      onClick={confirmCustom}
                      whileHover={{ y: -1, scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      transition={SPRING_POP}
                    >
                      Confirm
                    </motion.button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ── Toolbar ──────────────────────────────────────────────────
function Toolbar() {
  const g = useGalaxy();
  const zoom = (f) => {
    const nz = Math.max(0.2, Math.min(6, g.camera.zoom * f));
    actions.animateCamera({ x: g.camera.x, y: g.camera.y, zoom: nz });
  };
  const recenter = () => actions.animateCamera({ x: 0, y: 0, zoom: 1 });

  return (
    <motion.div
      className="toolbar"
      initial={{ opacity: 0, x: 20, scale: 0.95 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      transition={{ ...SPRING_SOFT, delay: 0.45 }}
    >
      <div className="tool-group lg">
        <motion.button
          className="tool-btn" onClick={() => zoom(1.2)} title="Zoom in"
          whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.9 }} transition={SPRING_POP}
        ><IcoZoomIn size={17} /></motion.button>
        <motion.button
          className="tool-btn" onClick={() => zoom(0.833)} title="Zoom out"
          whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.9 }} transition={SPRING_POP}
        ><IcoZoomOut size={17} /></motion.button>
        <motion.button
          className="tool-btn" onClick={recenter} title="Recenter"
          whileHover={{ scale: 1.08, rotate: -12 }} whileTap={{ scale: 0.9, rotate: 180 }} transition={SPRING_POP}
        ><IcoRecenter size={17} /></motion.button>
      </div>
    </motion.div>
  );
}

// ── Status pill ───────────────────────────────────────────────
function StatusPill() {
  const g = useGalaxy();
  const active = g.thoughts.filter(t => t.state !== 'trashed');
  const counts = {
    seeds: active.filter(t => t.state === 'seed').length,
    stars: active.filter(t => t.state === 'star').length,
    planets: active.filter(t => t.state === 'planet').length,
    systems: active.filter(t => t.state === 'solar_system').length,
  };

  return (
    <motion.div
      className="status-pill lg"
      initial={{ opacity: 0, x: -20, scale: 0.95 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      transition={{ ...SPRING_SOFT, delay: 0.55 }}
    >
      <motion.span
        className="status-dot"
        animate={{ opacity: [0.5, 1, 0.5] }}
        transition={{ repeat: Infinity, duration: 2.4, ease: 'easeInOut' }}
      />
      <span style={{ color: 'rgba(255,255,255,.8)', fontWeight: 500 }}>
        <motion.span
          key={active.length}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          style={{ display: 'inline-block' }}
        >
          {active.length}
        </motion.span>
        {' '}bodies
      </span>
      <span className="status-sep" />
      <span className="status-kv"><span className="k">seeds</span><span className="v">{counts.seeds}</span></span>
      <span className="status-kv"><span className="k">stars</span><span className="v">{counts.stars}</span></span>
      <span className="status-kv"><span className="k">planets</span><span className="v">{counts.planets}</span></span>
      <span className="status-kv"><span className="k">systems</span><span className="v">{counts.systems}</span></span>
    </motion.div>
  );
}

// ── Welcome ───────────────────────────────────────────────────
function Welcome() {
  const g = useGalaxy();
  const show = g.thoughts.filter(t => t.state !== 'trashed').length === 0;
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="welcome"
          className="welcome"
          initial={{ opacity: 0, x: '-50%', y: 'calc(-50% + 18px)' }}
          animate={{ opacity: 1, x: '-50%', y: '-50%' }}
          exit={{ opacity: 0, x: '-50%', y: 'calc(-50% - 18px)' }}
          transition={{ ...SPRING_SOFT, delay: 0.4 }}
        >
          <motion.h1
            initial={{ opacity: 0, y: 14, filter: 'blur(8px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ delay: 0.5, duration: 0.9, ease: [0.23, 1, 0.32, 1] }}
          >
            the galaxy awaits
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.75, duration: 0.6 }}
          >
            Press and hold anywhere on the void to seed a thought.<br/>Give it form, let it evolve into stars, planets, or whole systems.
          </motion.p>
          <motion.div
            className="press-hold"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.95, duration: 0.5 }}
          >
            <motion.span
              style={{
                display: 'inline-block', width: 7, height: 7, borderRadius: '50%',
                background: '#c4b5fd', boxShadow: '0 0 12px rgba(196,181,253,.6)',
              }}
              animate={{ opacity: [0.5, 1, 0.5], scale: [1, 1.2, 1] }}
              transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
            />
            <span>press &amp; hold</span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ── Root App ──────────────────────────────────────────────────
function App() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    load();
    seedDemoThoughts();
    const canvas = document.getElementById('canvas');
    galaxyEngine.attach(canvas);
    setReady(true);
    notify();
  }, []);

  if (!ready) return null;
  return (
    <MotionConfig reducedMotion="user">
      <Navbar />
      <NavAuth />
      <Welcome />
      <Toolbar />
      <StatusPill />
      <EditorModal />
      <EvolutionModal />
    </MotionConfig>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
