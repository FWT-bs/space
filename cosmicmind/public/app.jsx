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
  if (galaxyState.thoughts.length > 0) return false;
  const demo = [
    { title: 'MOC: Attention',      content: 'A map-of-content note connecting perception, focus, and interface design. In Obsidian it is a hub; in CosmicMind it becomes a heavy body.', state: 'planet', color: '#a5b4fc', pos: [-120, -80], vigor: 0.6, tags: ['moc','research'], visits: 5 },
    { title: 'Liquid interfaces',   content: 'A design note with sketches, links, and references about surfaces that feel alive.', state: 'planet', color: '#c4b5fd', pos: [200, -60], vigor: 0.5, tags: ['design'], visits: 3 },
    { title: 'Writing as mapping',  content: 'A note is a coordinate. A vault is a terrain.',                         state: 'star', color: '#93c5fd', pos: [60, 150], vigor: 0.35, tags: ['essay'], visits: 1 },
    { title: 'Reading: Observer Problem', content: 'A literature MOC gathering reading notes about attention changing the thing observed.', state: 'solar_system', color: '#fcd34d', pos: [-260, 150], vigor: 0.7, tags: ['reading','moc'], visits: 8 },
    { title: 'Daily note: Field notes', content: '',                                                                  state: 'star', color: '#fca5a5', pos: [300, 170], vigor: 0.15, tags: ['daily'], visits: 0 },
    { title: 'Inbox fragment',      content: '',                                                                      state: 'seed', color: '#e8e4df', pos: [-40, 240], vigor: 0.3, tags: ['inbox'], visits: 0 },
    { title: 'Cold start problem',  content: 'Why do new notes feel so fragile?',                                     state: 'star', color: '#86efac', pos: [-330, -210], vigor: 0.45, tags: ['essay'], visits: 2 },
  ];
  demo.forEach((d, i) => {
    galaxyState.thoughts.push({
      id: 'demo-' + i,
      title: d.title, content: d.content,
      createdAt: Date.now() - (i+1)*86400000*2,
      position: { x: d.pos[0], y: d.pos[1] },
      state: d.state,
      brightness: 0.9,
      vigor: d.vigor,
      size: sizeForStage(d.state, d.vigor),
      color: d.color,
      tags: d.tags,
      interactionCount: 0,
      visits: d.visits,
      lastInteraction: Date.now(),
    });
  });
  return true;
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

// ── Site Nav (mirrors landing exactly: liquid-glass brand + pill) ─
function SiteNav() {
  const links = [
    { label: 'Home',            href: '/',                  active: false },
    { label: 'Visualizer',      href: '/app.html',          active: true  },
    { label: 'Constellations',  href: '/#constellations',   active: false },
    { label: 'Evolution',       href: '/#evolution',        active: false },
    { label: 'Vault Index',     href: '/#notebook',         active: false },
  ];

  return (
    <nav className="site-nav-row">
      <motion.a
        href="/"
        className="site-nav-brand liquid-glass"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        aria-label="CosmicMind home"
      >
        <span className="mark">c</span>
      </motion.a>

      <motion.div
        className="site-nav-pill liquid-glass"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut', delay: 0.1 }}
      >
        {links.map(l => (
          <a
            key={l.label}
            href={l.href}
            className={`site-nav-link ${l.active ? 'active' : ''}`}
          >
            {l.label}
          </a>
        ))}
        <a className="site-nav-cta" href="/">
          Plugin Overview
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2"
            strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 17L17 7" />
            <path d="M7 7h10v10" />
          </svg>
        </a>
      </motion.div>

      <div className="site-nav-spacer" />
    </nav>
  );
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
                  {tab === 'trashed' ? 'nothing trashed' : 'no notes yet — import a vault or press and hold'}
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
const accountDate = ts => ts ? timeAgo(ts) : 'new';

function downloadBackupFile(filename, text) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function LocalAccountModal({ open, onClose }) {
  const g = useGalaxy();
  const backend = g.backend;
  const accounts = useMemo(
    () => [...(backend.accounts || [])].sort((a, b) => (b.lastOpenedAt || 0) - (a.lastOpenedAt || 0)),
    [backend.accounts]
  );
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const backupFileRef = useRef(null);
  const obsidianFolderRef = useRef(null);

  useEffect(() => {
    if (open) {
      setName('');
      setNotice('');
    }
  }, [open]);

  const run = async (message, fn) => {
    setBusy(true);
    setNotice('');
    try {
      const nextNotice = await fn();
      setNotice(nextNotice || message);
    } catch (err) {
      setNotice(err?.message || 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const create = e => {
    e.preventDefault();
    const nextName = name.trim();
    if (!nextName) return;
    run('Local account created', async () => {
      await actions.createLocalAccount(nextName);
      setName('');
    });
  };

  const exportBackup = () => run('Backup downloaded', async () => {
    const backup = await actions.exportBackup();
    downloadBackupFile(backup.filename, backup.text);
  });

  const importBackup = e => {
    const file = e.target.files?.[0];
    if (!file) return;
    run('Backup imported', async () => {
      await actions.importBackup(file);
      e.target.value = '';
    });
  };

  const importObsidian = e => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    run('Obsidian vault imported', async () => {
      const summary = await actions.importObsidianVault(files);
      e.target.value = '';
      return `Imported ${summary.noteCount} Obsidian notes with ${summary.linkCount} links`;
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="account-overlay"
          className="overlay account-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={e => { if (e.target === e.currentTarget) onClose(); }}
        >
          <motion.div
            className="account-modal lg"
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={SPRING}
          >
            <div className="account-head">
              <div>
                <div className="account-title">Vault profiles</div>
                <div className="account-sub">Local previews and Obsidian imports</div>
              </div>
              <button className="account-close" onClick={onClose} aria-label="Close">×</button>
            </div>

            <div className="account-list">
              {accounts.map(account => {
                const active = account.id === backend.account?.id;
                return (
                  <button
                    key={account.id}
                    className={`account-row ${active ? 'active' : ''}`}
                    disabled={busy || active}
                    onClick={() => run(`Opened ${account.name}`, () => actions.signInLocal(account.id))}
                  >
                    <span className="account-orb"><IcoBrand size={14} /></span>
                    <span className="account-main">
                      <span className="account-name">{account.name}</span>
                      <span className="account-meta">{active ? 'active' : `opened ${accountDate(account.lastOpenedAt)}`}</span>
                    </span>
                    <span className="account-action">{active ? 'Active' : 'Open'}</span>
                  </button>
                );
              })}
            </div>

            <form className="account-form" onSubmit={create}>
              <input
                className="account-input"
                placeholder="New vault profile"
                value={name}
                onChange={e => setName(e.target.value)}
                disabled={busy || backend.mode === 'localStorage'}
              />
              <button className="btn-primary" disabled={busy || !name.trim() || backend.mode === 'localStorage'}>
                Create
              </button>
            </form>

            <div className="account-backups">
              <button className="btn-ghost" onClick={() => obsidianFolderRef.current?.click()} disabled={busy || backend.mode === 'localStorage'}>
                Import Obsidian vault
              </button>
              <button className="btn-ghost" onClick={exportBackup} disabled={busy}>
                Download backup
              </button>
              <button className="btn-ghost" onClick={() => backupFileRef.current?.click()} disabled={busy}>
                Import backup
              </button>
              <input
                ref={obsidianFolderRef}
                type="file"
                accept=".md,text/markdown,text/plain"
                multiple
                webkitdirectory="true"
                directory=""
                hidden
                onChange={importObsidian}
              />
              <input ref={backupFileRef} type="file" accept="application/json,.json" hidden onChange={importBackup} />
            </div>

            <div className={`account-save ${backend.error ? 'error' : ''}`}>
              {notice || backend.error || (backend.saving || busy ? 'Saving locally…' : `Local ${backend.mode === 'indexedDB' ? 'IndexedDB' : 'storage'} ready`)}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function NavAuth() {
  const g = useGalaxy();
  const [open, setOpen] = useState(false);
  const accountName = g.backend.account?.name || 'Local account';

  return (
    <>
      <motion.div
        className="nav-auth-bar"
        initial={{ opacity: 0, x: 40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ ...SPRING_SOFT, delay: 0.3 }}
      >
        <motion.button
          className="nav-login"
          onClick={() => setOpen(true)}
          whileHover={{ y: -0.5 }}
          whileTap={{ scale: 0.97 }}
          transition={SPRING_POP}
        >
                Vault
        </motion.button>
        <motion.button
          className="nav-signup"
          onClick={() => setOpen(true)}
          whileHover={{ y: -1, scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          transition={SPRING_POP}
        >
          {g.backend.saving ? 'Saving…' : accountName}
        </motion.button>
      </motion.div>
      <LocalAccountModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

// ── Evolve Ladder ─────────────────────────────────────────────
// Makes "how do I evolve this?" answerable at a glance. Renders the full
// growth path (Seed → Star → Planet → System) as a connected track: stages
// already reached are lit, the current stage carries a colored ring, and the
// very next stage gently pulses as a clear call-to-action. Tapping any stage
// runs the same evolve() flow (which saves first, then animates).
const EVO_ORDER = ['seed', 'star', 'planet', 'solar_system'];
const EVO_STAGES = [
  { v: 'seed',         label: 'Seed',   ic: <IcoSeed size={17} /> },
  { v: 'star',         label: 'Star',   ic: <IcoStar size={17} /> },
  { v: 'planet',       label: 'Planet', ic: <IcoPlanet size={17} /> },
  { v: 'solar_system', label: 'System', ic: <IcoSystem size={17} /> },
];

// "Mass" — how developed an idea is. It grows as you give it a name, write into
// it, tag it, and (above all) return to it. Mass is what makes an idea ready to
// evolve, realizing the core promise: ideas gain weight as you revisit them.
function thoughtMass(t) {
  let m = 0;
  if ((t.title || '').trim()) m += 1;
  m += Math.min((t.content || '').trim().length / 70, 3);
  m += Math.min((t.tags || []).length * 0.6, 1.8);
  m += Math.min((t.visits || 0) * 0.6, 3);
  return m;
}
// Mass required before the NEXT stage is flagged "ready" (the gentle nudge).
const EVO_NEED = { star: 3.5, planet: 6 };
function evolveReadiness(t) {
  const idx = EVO_ORDER.indexOf(t.state);
  if (idx < 0 || idx >= EVO_ORDER.length - 1) return { atTop: true };
  const need = EVO_NEED[t.state] || 0;
  const mass = thoughtMass(t);
  const progress = need > 0 ? Math.min(mass / need, 1) : 1;
  return { atTop: false, nextIdx: idx + 1, nextLabel: EVO_STAGES[idx + 1].label, mass, need, progress, ready: mass >= need };
}

function EvolveLadder({ t, onEvolve }) {
  const curIdx = EVO_ORDER.indexOf(t.state);
  const r = evolveReadiness(t);
  const nextLbl = r.atTop ? null : r.nextLabel.toLowerCase();
  const hint = r.atTop
    ? 'fully evolved'
    : r.ready
      ? `ready to become a ${nextLbl}`
      : `${Math.round(r.progress * 100)}% to ${nextLbl} · revisit & develop`;

  return (
    <div className="evolve-section">
      <div className="evolve-head">
        <span className="field-label" style={{ margin: 0 }}>Evolve</span>
        <span className={`evolve-hint ${r.ready ? 'ready' : ''}`}>{hint}</span>
      </div>
      <div className="evo-ladder">
        {EVO_STAGES.map((s, i) => {
          const reached = i <= curIdx;
          const current = i === curIdx;
          const next = i === curIdx + 1;
          const cls = ['evo-node', reached && 'reached', current && 'current',
            next && 'next', next && r.ready && 'ready'].filter(Boolean).join(' ');
          return (
            <React.Fragment key={s.v}>
              {i > 0 && (
                <div className={`evo-track ${i <= curIdx ? 'done' : ''} ${next ? 'progressing' : ''}`}>
                  {next && !r.atTop && (
                    <div className="evo-track-fill"
                      style={{ background: t.color, transform: `scaleX(${r.progress})` }} />
                  )}
                </div>
              )}
              <motion.button
                className={cls}
                style={{ '--glow': t.color }}
                disabled={current}
                onClick={() => !current && onEvolve(s.v)}
                whileHover={current ? undefined : { y: -2 }}
                whileTap={current ? undefined : { scale: 0.94 }}
                transition={SPRING_POP}
                title={current ? `current — ${s.label}` : `evolve to ${s.label}`}
              >
                <span className="evo-node-ic">{s.ic}</span>
                <span className="evo-node-label">{s.label}</span>
              </motion.button>
            </React.Fragment>
          );
        })}
      </div>
    </div>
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
    // Returning to an idea is how it earns mass. Count one visit per open
    // (seeds are brand-new, so they don't accrue visits yet).
    if (t.state !== 'seed') actions.visit(t.id);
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
          <div className="editor-meta">{timeAgo(t.createdAt)} · {t.visits || 0} visits · mass {thoughtMass(t).toFixed(1)}</div>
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

            {/* Evolve is now a primary, always-visible action — no need to
                enter edit mode to find it. */}
            <EvolveLadder t={t} onEvolve={evolve} />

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
              placeholder={isSeed ? 'name this note…' : 'note name'}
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

            {!isSeed && <EvolveLadder t={t} onEvolve={evolve} />}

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
              {t.title ? `"${t.title}"` : 'your note'} is transforming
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
            the vault awaits
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.75, duration: 0.6 }}
          >
            Import an Obsidian vault, or press and hold anywhere to seed a local note.<br/>Links and tags will shape the galaxy around it.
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
            <span>import vault or press &amp; hold</span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ── Command Palette (⌘K — "Warp to") ──────────────────────────
// The practical navigator the spatial metaphor still needs: fuzzy-find any
// note and fly the camera to it, or seed a new one at the current center.
function CommandPalette() {
  const g = useGalaxy();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [idx, setIdx] = useState(0);
  const inputRef = useRef(null);

  // Let other chrome (the warp-hint pill) open the palette too.
  useEffect(() => {
    window.__cmOpenPalette = () => setOpen(true);
    return () => { delete window.__cmOpenPalette; };
  }, []);

  useEffect(() => {
    const onKey = e => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault(); setOpen(o => !o); return;
      }
      if (open && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    if (open) { setQuery(''); setIdx(0); setTimeout(() => inputRef.current?.focus(), 60); }
  }, [open]);

  const q = query.trim().toLowerCase();
  const matches = g.thoughts
    .filter(t => t.state !== 'trashed')
    .filter(t => !q
      || (t.title || 'untitled').toLowerCase().includes(q)
      || (t.content || '').toLowerCase().includes(q)
      || (t.tags || []).some(tag => tag.toLowerCase().includes(q)))
    .sort((a, b) => (b.lastOpenedAt || b.createdAt) - (a.lastOpenedAt || a.createdAt))
    .slice(0, 6);

  const items = [...matches.map(t => ({ type: 'thought', t })), { type: 'seed' }];
  const sel = Math.min(idx, items.length - 1);

  const close = () => setOpen(false);
  const run = item => {
    if (item.type === 'thought') {
      const t = item.t;
      actions.animateCamera({ x: t.position.x, y: t.position.y, zoom: Math.max(g.camera.zoom, 2) });
      setTimeout(() => actions.select(t.id), 650);
    } else {
      actions.addThought(g.camera.x, g.camera.y, 0.5);
    }
    close();
  };

  const onKeyDown = e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setIdx(i => Math.min(i + 1, items.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (items[sel]) run(items[sel]); }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="palette-overlay"
          className="overlay palette-overlay"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={e => { if (e.target === e.currentTarget) close(); }}
        >
          <motion.div
            className="palette lg"
            initial={{ opacity: 0, y: -14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={SPRING}
            onKeyDown={onKeyDown}
          >
            <div className="palette-search">
              <span className="palette-search-ic"><IcoSearch size={16} /></span>
              <input
                ref={inputRef}
                className="palette-input"
                placeholder="Warp to a note, or search…"
                value={query}
                onChange={e => { setQuery(e.target.value); setIdx(0); }}
              />
              <span className="palette-kbd">esc</span>
            </div>
            <div className="palette-list">
              {q && matches.length === 0 && (
                <div className="palette-empty">no notes match “{query}”</div>
              )}
              {items.map((item, i) => item.type === 'thought' ? (
                <button
                  key={item.t.id}
                  className={`palette-item ${i === sel ? 'active' : ''}`}
                  onMouseEnter={() => setIdx(i)}
                  onClick={() => run(item)}
                >
                  <span className="palette-dot" style={{ background: item.t.color, color: item.t.color }} />
                  <span className="palette-item-title">{item.t.title || 'untitled'}</span>
                  <span className="palette-item-stage"><StateIcon state={item.t.state} size={13} /></span>
                </button>
              ) : (
                <button
                  key="seed-action"
                  className={`palette-item action ${i === sel ? 'active' : ''}`}
                  onMouseEnter={() => setIdx(i)}
                  onClick={() => run(item)}
                >
                  <span className="palette-item-ic"><IcoPlus size={14} /></span>
                  <span className="palette-item-title">Seed a new note here</span>
                  <span className="palette-kbd">↵</span>
                </button>
              ))}
            </div>
            <div className="palette-foot">
              <span><span className="palette-kbd">↑↓</span> navigate</span>
              <span><span className="palette-kbd">↵</span> warp</span>
              <span><span className="palette-kbd">⌘K</span> toggle</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ── Warp hint (bottom-center, opens the palette) ──────────────
function WarpHint() {
  const g = useGalaxy();
  const busy = !!g.selectedId || !!g.pendingEvolution;
  return (
    <AnimatePresence>
      {!busy && (
        <motion.button
          key="warp-hint"
          className="warp-hint lg"
          initial={{ opacity: 0, x: '-50%', y: 14 }}
          animate={{ opacity: 1, x: '-50%', y: 0 }}
          exit={{ opacity: 0, x: '-50%', y: 14 }}
          transition={{ ...SPRING_SOFT, delay: 0.6 }}
          onClick={() => window.__cmOpenPalette?.()}
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.97 }}
        >
          <span className="palette-kbd">⌘K</span>
          <span>Warp to a note</span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}

// ── Root App ──────────────────────────────────────────────────
function App() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await load();
      const shouldSeedDemo = galaxyState.thoughts.length === 0 && (
        galaxyState.backend.account?.seedDemoOnFirstLoad || galaxyState.backend.mode === 'localStorage'
      );
      const seeded = shouldSeedDemo ? seedDemoThoughts() : false;
      if (seeded) await persist();
      if (cancelled) return;
      const canvas = document.getElementById('canvas');
      galaxyEngine.attach(canvas);
      setReady(true);
      notify();
    })();
    return () => { cancelled = true; };
  }, []);

  if (!ready) return null;
  return (
    <MotionConfig reducedMotion="user">
      <SiteNav />
      <NavAuth />
      <Welcome />
      <Toolbar />
      <StatusPill />
      <WarpHint />
      <EditorModal />
      <EvolutionModal />
      <CommandPalette />
    </MotionConfig>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
