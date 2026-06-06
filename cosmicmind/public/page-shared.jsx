// ── Shared scaffolding for Constellations / Evolution / Notebook ──
// Wrapped in an IIFE so top-level decls don't collide with other babel
// scripts in global scope; everything needed elsewhere is hung on window.
(() => {
  const { useState, useEffect, useRef, useMemo } = React;
  const motion = window.__staticMotion;

  // ── The one source of truth — a demo Obsidian vault as a galaxy ─
  // Mirrors what an imported vault can become: Markdown notes, MOCs,
  // daily notes, tags, and link-heavy hubs laid out as celestial bodies.
  const COLOR = {
    pearl: '#e8e4df', indigo: '#a5b4fc', violet: '#c4b5fd', sky: '#93c5fd',
    gold: '#fcd34d', rose: '#fca5a5', mint: '#86efac', amber: '#fdba74',
  };

  // day = ms in a day; ago(n) => timestamp n days ago
  const DAY = 86400000;
  const ago = (d, h = 0) => Date.now() - d * DAY - h * 3600000;

  const THOUGHTS = [
    { id: 't1',  title: 'MOC: Attention',     color: COLOR.indigo, state: 'planet',       tags: ['moc', 'research'],   created: ago(48), touched: ago(2),  visits: 14,
      body: 'A map-of-content note connecting perception, focus, and interface design. In Obsidian it is a hub; in CosmicMind it becomes a heavy body.' },
    { id: 't2',  title: 'Liquid interfaces',  color: COLOR.violet, state: 'planet',       tags: ['design', 'concept'], created: ago(40), touched: ago(1),  visits: 22,
      body: 'A design note with sketches, links, and references about surfaces that feel alive — reacting, breathing, and refracting light.' },
    { id: 't3',  title: 'Writing as mapping', color: COLOR.sky,    state: 'star',         tags: ['essay'],             created: ago(33), touched: ago(4),  visits: 9,
      body: 'A note is a coordinate. A vault is a terrain. To write is to place a marker you can later return to from another angle.' },
    { id: 't4',  title: 'Reading: Observer Problem', color: COLOR.gold, state: 'solar_system', tags: ['reading', 'moc'], created: ago(60), touched: ago(3),  visits: 31,
      body: 'A literature MOC gathering reading notes about attention changing the thing observed. Half philosophy, half interface design.' },
    { id: 't5',  title: 'Cold start problem', color: COLOR.mint,   state: 'star',         tags: ['essay', 'draft'],    created: ago(28), touched: ago(6),  visits: 7,
      body: 'Why do new notes feel so fragile? The first hour of a thought is when backlinks, tags, and context matter most.' },
    { id: 't6',  title: 'Daily note: Field notes', color: COLOR.rose, state: 'star',      tags: ['daily', 'journal'],  created: ago(21), touched: ago(5),  visits: 4,
      body: 'Quick captures from a daily note — overheard, half-seen, mid-conversation. Most stay light. A few become linked notes later.' },
    { id: 't7',  title: 'MOC: Perception',    color: COLOR.rose,   state: 'solar_system', tags: ['moc', 'reading'],    created: ago(54), touched: ago(7),  visits: 18,
      body: 'The heart of a reading cluster: a system of notes on perception, instruments, and the limits of attention.' },
    { id: 't8',  title: 'Backlink gravity',   color: COLOR.amber,  state: 'star',         tags: ['design', 'wip'],     created: ago(17), touched: ago(2),  visits: 11,
      body: 'Notes should gain visual weight when many other notes point at them. Backlinks become gravity; hubs become places.' },
    { id: 't9',  title: 'Tag color rules',    color: COLOR.sky,    state: 'star',         tags: ['design', 'tags'],    created: ago(14), touched: ago(8),  visits: 6,
      body: 'Each glow can come from a folder, tag, or property. The eye sorts faster than the file explorer.' },
    { id: 't10', title: 'Inbox fragment',     color: COLOR.pearl,  state: 'seed',         tags: ['inbox'],             created: ago(9),  touched: ago(9),  visits: 1,
      body: '' },
    { id: 't11', title: 'Untitled capture',   color: COLOR.violet, state: 'seed',         tags: ['inbox'],             created: ago(6),  touched: ago(6),  visits: 1,
      body: '' },
    { id: 't12', title: 'New backlink candidate', color: COLOR.pearl, state: 'seed',      tags: ['inbox'],             created: ago(3),  touched: ago(3),  visits: 0,
      body: '' },
    { id: 't13', title: 'Graph layout notes', color: COLOR.indigo, state: 'planet',       tags: ['design', 'research'],created: ago(25), touched: ago(1, 4),  visits: 16,
      body: 'A cluster heavy enough to pull others toward it becomes a place. Navigation by mass, not only by file name.' },
    { id: 't14', title: 'Instrument notes',   color: COLOR.gold,   state: 'star',         tags: ['reading'],           created: ago(19), touched: ago(11), visits: 3,
      body: 'Notes toward a longer piece on instruments — the lyre, the telescope, the text editor. Every instrument is a way of paying attention.' },
  ];

  // ── Constellations — named patterns drawn between stars ────────
  const CONSTELLATIONS = [
    { id: 'c1', name: 'Attention MOC', color: COLOR.indigo, members: ['t1', 't3', 't5', 't4'], drawn: ago(2),
      note: 'A wikilink cluster around focus, perception, and note-making.',
      // normalized node coords for the glyph (0..1)
      nodes: [[0.18, 0.30], [0.46, 0.16], [0.62, 0.52], [0.84, 0.34], [0.40, 0.74]] },
    { id: 'c2', name: 'Interface Design', color: COLOR.violet, members: ['t2', 't8', 't9', 't13'], drawn: ago(1),
      note: 'Design notes linked by tag, folder, and backlink gravity.',
      nodes: [[0.16, 0.52], [0.40, 0.24], [0.58, 0.60], [0.82, 0.30], [0.72, 0.78]] },
    { id: 'c3', name: 'Inbox to Notes', color: COLOR.rose, members: ['t6', 't10', 't11', 't12'], drawn: ago(4),
      note: 'Daily fragments and inbox captures waiting to be linked.',
      nodes: [[0.22, 0.22], [0.52, 0.40], [0.30, 0.68], [0.74, 0.58], [0.86, 0.26]] },
    { id: 'c4', name: 'Reading System', color: COLOR.gold, members: ['t4', 't7', 't14'], drawn: ago(7),
      note: 'Reading notes orbiting two map-of-content hubs.',
      nodes: [[0.20, 0.40], [0.48, 0.20], [0.66, 0.50], [0.84, 0.72]] },
  ];

  const byId = id => THOUGHTS.find(t => t.id === id);

  const STATE_META = {
    seed:         { label: 'Seed',   order: 0 },
    star:         { label: 'Star',   order: 1 },
    planet:       { label: 'Planet', order: 2 },
    solar_system: { label: 'System', order: 3 },
  };

  // ── time helpers ───────────────────────────────────────────────
  const timeAgo = ts => {
    const s = Math.floor((Date.now() - ts) / 1000);
    if (s < 60) return 'just now';
    const m = Math.floor(s / 60); if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60); if (h < 24) return `${h}h ago`;
    const d = Math.floor(h / 24); if (d < 30) return `${d}d ago`;
    const mo = Math.floor(d / 30); return `${mo}mo ago`;
  };
  const monthDay = ts => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  // ── seeded RNG so the starfield never reshuffles on re-render ───
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ── Ambient void background — starfield + drifting nebulae ─────
  function PageBackground({ seed = 7, tint = COLOR.indigo }) {
    const stars = useMemo(() => {
      const rnd = mulberry32(seed);
      return Array.from({ length: 90 }, () => ({
        x: rnd() * 100, y: rnd() * 100,
        s: 0.6 + rnd() * 1.8,
        o: 0.15 + rnd() * 0.55,
        d: rnd() * 6, dur: 3 + rnd() * 5,
      }));
    }, [seed]);

    return (
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none" style={{ background: '#04050a' }}>
        {/* nebula glows */}
        <div className="absolute rounded-full" style={{
          width: '60vw', height: '60vw', left: '-12vw', top: '-18vw',
          background: `radial-gradient(circle, ${tint}1f 0%, transparent 62%)`,
          filter: 'blur(20px)', animation: 'nebDrift 26s ease-in-out infinite',
        }} />
        <div className="absolute rounded-full" style={{
          width: '52vw', height: '52vw', right: '-14vw', bottom: '-16vw',
          background: `radial-gradient(circle, ${COLOR.violet}1a 0%, transparent 60%)`,
          filter: 'blur(20px)', animation: 'nebDrift 32s ease-in-out infinite reverse',
        }} />
        <div className="absolute rounded-full" style={{
          width: '40vw', height: '40vw', left: '40vw', top: '30vh',
          background: `radial-gradient(circle, ${COLOR.gold}10 0%, transparent 60%)`,
          filter: 'blur(24px)', animation: 'nebDrift 38s ease-in-out infinite',
        }} />
        {/* stars */}
        {stars.map((st, i) => (
          <span key={i} className="absolute rounded-full" style={{
            left: `${st.x}%`, top: `${st.y}%`,
            width: st.s, height: st.s, background: '#fff', opacity: st.o,
            boxShadow: `0 0 ${st.s * 2}px rgba(255,255,255,0.6)`,
            animation: `twinkle ${st.dur}s ease-in-out ${st.d}s infinite`,
          }} />
        ))}
        {/* faint vignette for legibility */}
        <div className="absolute inset-0" style={{
          background: 'radial-gradient(120% 80% at 50% 30%, transparent 40%, rgba(0,0,0,0.55) 100%)',
        }} />
      </div>
    );
  }

  // ── Celestial body — the layered .cb component lifted from the ──
  // _cosmic-bodies motion sheet. One element renders every life-stage
  // (seed → star → planet → system) as a real shaded body: plasma
  // stars, banded planets, tilted rings, orbiting systems — with
  // continuous idle motion and a clean CSS morph between states.
  // (CSS + SVG turbulence filters live in index.html.)
  const CB_TEMPLATE = `
    <div class="cb-stage">
      <div class="cb-glow"></div>
      <div class="cb-nebula"><i></i></div>
      <div class="cb-orbit o3"><i><span class="cb-sat"></span></i></div>
      <div class="cb-orbit o2"><i><span class="cb-sat"></span></i></div>
      <div class="cb-orbit o1"><i><span class="cb-sat"></span></i></div>
      <div class="cb-ring"><i></i></div>
      <div class="cb-moon"><i></i></div>
      <div class="cb-body">
        <div class="cb-corona"></div>
        <div class="cb-flare"></div>
        <div class="cb-core">
          <div class="cb-surface"></div>
          <div class="cb-shade"></div>
          <div class="cb-spec"></div>
        </div>
        <div class="cb-atmo"></div>
        <div class="cb-spikes"></div>
      </div>
      <div class="cb-ringfront"><i></i></div>
      <div class="cb-sparkles"><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>
      <div class="cb-shock"></div>
      <div class="cb-flash"></div>
    </div>`;

  // a complementary accent hue (rings / atmosphere / satellites) per base color
  const C2_FOR = {
    [COLOR.pearl]:  COLOR.indigo,
    [COLOR.indigo]: COLOR.violet,
    [COLOR.violet]: COLOR.rose,
    [COLOR.sky]:    COLOR.indigo,
    [COLOR.gold]:   COLOR.amber,
    [COLOR.rose]:   '#f0abfc',
    [COLOR.mint]:   '#67e8f9',
    [COLOR.amber]:  COLOR.gold,
  };

  // `spin={false}` → a calm, static body (no idle motion / turbulence),
  // used in dense lists where many bodies would otherwise churn.
  function Body({ state, color, c2, size = 64, spin = true }) {
    const ref = useRef(null);
    const prev = useRef(null);
    const dstate = state === 'solar_system' ? 'system' : state;
    const accent = c2 || C2_FOR[color] || COLOR.violet;

    // After mount, a state change morphs with an ignition flash (when animated).
    useEffect(() => {
      const el = ref.current;
      if (!el) return;
      if (prev.current !== null && prev.current !== dstate && spin && window.CosmicBody) {
        window.CosmicBody.morph(el, dstate);
      }
      prev.current = dstate;
    }, [dstate, spin]);

    return (
      <div
        ref={ref}
        className={'cb' + (spin ? '' : ' cb-still')}
        data-state={dstate}
        style={{ '--size': `${size}px`, '--c': color, '--c2': accent }}
        dangerouslySetInnerHTML={{ __html: CB_TEMPLATE }}
      />
    );
  }

  // ── tiny ignition helper (flash + shockwave on morph) ──────────
  const CosmicBody = {
    morph(el, state) {
      if (!el) return;
      el.classList.add('cb-igniting');
      void el.offsetWidth; // restart the flash on rapid calls
      el.dataset.state = state;
      clearTimeout(el._cbT);
      el._cbT = setTimeout(() => el.classList.remove('cb-igniting'), 900);
    },
  };

  // ── State glyph (small, stroke) ────────────────────────────────
  const StateGlyph = ({ state, size = 14, color = 'currentColor' }) => {
    const c = color;
    if (state === 'seed') return (
      <svg width={size} height={size} viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.4" fill={c} /></svg>
    );
    if (state === 'star') return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill={c}>
        <path d="M12 3.5 L13.2 10.8 L20.5 12 L13.2 13.2 L12 20.5 L10.8 13.2 L3.5 12 L10.8 10.8 Z" />
      </svg>
    );
    if (state === 'planet') return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill={c}>
        <circle cx="12" cy="12" r="4.6" />
        <path d="M3 13 Q12 7 21 11.5 L21 12.6 Q12 7.6 3 14 Z" opacity="0.55" />
      </svg>
    );
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill={c}>
        <circle cx="12" cy="12" r="2.4" />
        <path d="M3 12 A9 4.2 -22 0 1 21 12 A9 4.2 -22 0 1 3 12 Z M4 12 A8 3.4 -22 0 0 20 12 A8 3.4 -22 0 0 4 12 Z" opacity="0.6" />
      </svg>
    );
  };

  // ── Page header — eyebrow + big italic title + lede + meta ─────
  function PageHeader({ eyebrow, title, lede, meta }) {
    const fade = {
      initial: { filter: 'blur(10px)', opacity: 0, y: 18 },
      animate: { filter: 'blur(0px)', opacity: 1, y: 0 },
    };
    return (
      <div className="max-w-[1180px] mx-auto px-8 md:px-12 pt-32 md:pt-36">
        <motion.div {...fade} transition={{ duration: 0.6, ease: 'easeOut' }}
          className="text-sm font-body text-white/55 tracking-wide mb-5">{eyebrow}</motion.div>
        <motion.h1 {...fade} transition={{ duration: 0.8, ease: 'easeOut', delay: 0.08 }}
          className="font-heading italic text-white text-6xl md:text-7xl lg:text-[5.5rem]"
          style={{ lineHeight: 0.85, letterSpacing: '-3px' }}>{title}</motion.h1>
        {lede && (
          <motion.p {...fade} transition={{ duration: 0.7, ease: 'easeOut', delay: 0.22 }}
            className="mt-6 text-base md:text-lg text-white/65 font-body font-light leading-relaxed max-w-2xl">{lede}</motion.p>
        )}
        {meta && (
          <motion.div {...fade} transition={{ duration: 0.7, ease: 'easeOut', delay: 0.34 }}
            className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3">
            {meta.map((m, i) => (
              <div key={i} className="flex items-baseline gap-2">
                <span className="font-heading italic text-white text-2xl" style={{ letterSpacing: '-1px' }}>{m.v}</span>
                <span className="text-xs text-white/45 font-body whitespace-nowrap">{m.k}</span>
              </div>
            ))}
          </motion.div>
        )}
      </div>
    );
  }

  // small reusable color dot with halo
  const Dot = ({ color, size = 9 }) => (
    <span style={{ position: 'relative', display: 'inline-block', width: size, height: size }}>
      <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: color }} />
      <span style={{ position: 'absolute', inset: -3, borderRadius: '50%', background: color, filter: 'blur(4px)', opacity: 0.7 }} />
    </span>
  );

  Object.assign(window, {
    COLOR, DAY, THOUGHTS, CONSTELLATIONS, STATE_META, byId,
    timeAgo, monthDay, PageBackground, Body, CosmicBody, StateGlyph, PageHeader, Dot,
  });
})();
