// ── Constellations — named patterns drawn between stars ─────────
(() => {
  const { useState, useMemo } = React;
  const motion = window.__staticMotion;

  // The interactive map for one constellation: nodes + connecting lines
  function ConstellationMap({ c, height = 460 }) {
    const members = c.members.map(id => byId(id)).filter(Boolean);
    const pts = c.nodes.slice(0, members.length);
    // build a poly-line path through the nodes (in %)
    const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0] * 100} ${p[1] * 100}`).join(' ');

    return (
      <div className="relative w-full rounded-[1.5rem] overflow-hidden liquid-glass" style={{ height }}>
        {/* inner glow keyed to the constellation hue */}
        <div className="absolute inset-0" style={{
          background: `radial-gradient(80% 70% at 50% 40%, ${c.color}14 0%, transparent 70%)`,
        }} />
        {/* connecting lines */}
        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d={linePath} fill="none" stroke={c.color} strokeWidth="0.18"
            strokeLinecap="round" strokeLinejoin="round" opacity="0.5"
            style={{ filter: `drop-shadow(0 0 1px ${c.color})` }} />
        </svg>
        {/* nodes */}
        {pts.map((p, i) => {
          const t = members[i];
          return (
            <div key={t.id} className="absolute" style={{
              left: `${p[0] * 100}%`, top: `${p[1] * 100}%`, transform: 'translate(-50%,-50%)',
            }}>
              <div className="flex flex-col items-center gap-2" style={{ animation: `floatPulse ${4 + i}s ease-in-out ${i * 0.4}s infinite` }}>
                <Body state={t.state} color={t.color} size={t.state === 'solar_system' ? 64 : t.state === 'planet' ? 52 : 38} />
                <div className="text-center whitespace-nowrap">
                  <div className="text-[12px] font-body text-white/85 leading-none">{t.title}</div>
                  <div className="text-[10px] font-body text-white/35 mt-1">{STATE_META[t.state].label}</div>
                </div>
              </div>
            </div>
          );
        })}
        {/* caption */}
        <div className="absolute left-6 bottom-6 max-w-[64%]">
          <div className="text-[11px] font-body uppercase tracking-[0.14em] text-white/40">Pattern</div>
          <div className="font-heading italic text-white text-[1.7rem] leading-none mt-2" style={{ letterSpacing: '-1px' }}>{c.name}</div>
          <div className="text-sm font-body text-white/55 mt-2.5">{c.note}</div>
        </div>
      </div>
    );
  }

  // A small static glyph for the grid cards
  function MiniGlyph({ c }) {
    const pts = c.nodes;
    const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0] * 100} ${p[1] * 100}`).join(' ');
    return (
      <svg viewBox="0 0 100 100" className="w-full h-full">
        <path d={linePath} fill="none" stroke={c.color} strokeWidth="1.1" opacity="0.45" strokeLinecap="round" strokeLinejoin="round" />
        {pts.map((p, i) => (
          <g key={i}>
            <circle cx={p[0] * 100} cy={p[1] * 100} r="4.5" fill={c.color} opacity="0.18" />
            <circle cx={p[0] * 100} cy={p[1] * 100} r="2" fill={c.color} />
          </g>
        ))}
      </svg>
    );
  }

  function ConstellationsPage() {
    const [activeId, setActiveId] = useState(CONSTELLATIONS[0].id);
    const active = CONSTELLATIONS.find(c => c.id === activeId);

    const totalLinks = CONSTELLATIONS.reduce((n, c) => n + Math.max(0, c.members.length - 1), 0);
    const totalStars = new Set(CONSTELLATIONS.flatMap(c => c.members)).size;

    const meta = [
      { v: CONSTELLATIONS.length, k: 'constellations' },
      { v: totalLinks, k: 'links drawn' },
      { v: totalStars, k: 'notes connected' },
    ];

    return (
      <div className="relative min-h-screen w-full pb-28">
        <PageBackground seed={11} tint={COLOR.indigo} />
        <div className="relative z-10">
          <PageHeader
            eyebrow="// Wikilink patterns"
            title={<>Constel-<br/>lations</>}
            lede="Your Obsidian links already describe relationships. CosmicMind turns wikilinks, backlinks, tags, and MOCs into visible constellations so clusters are seen instead of inferred."
            meta={meta}
          />

          {/* selector + featured map */}
          <div className="max-w-[1180px] mx-auto px-8 md:px-12 mt-14">
            <div className="flex flex-wrap items-center gap-2.5 mb-6">
              {CONSTELLATIONS.map(c => (
                <button key={c.id} onClick={() => setActiveId(c.id)}
                  className="liquid-glass rounded-full pl-2.5 pr-4 py-1.5 flex items-center gap-2 transition-opacity"
                  style={{ opacity: c.id === activeId ? 1 : 0.5 }}>
                  <Dot color={c.color} />
                  <span className="text-sm font-body text-white/85">{c.name}</span>
                  <span className="text-xs font-body text-white/35 tabular-nums">{c.members.length}</span>
                </button>
              ))}
            </div>

            <motion.div key={active.id}
              initial={{ opacity: 0, y: 16, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.55, ease: 'easeOut' }}>
              <ConstellationMap c={active} />
            </motion.div>

            {/* member readout under the map */}
            <div className="flex flex-wrap items-center gap-2 mt-4">
              <span className="text-xs font-body text-white/40 mr-1">Drawn {timeAgo(active.drawn)} · contains</span>
              {active.members.map(id => {
                const t = byId(id);
                return (
                  <span key={id} className="liquid-glass rounded-full pl-2 pr-3 py-1 flex items-center gap-1.5">
                    <StateGlyph state={t.state} size={11} color={t.color} />
                    <span className="text-[12px] font-body text-white/75">{t.title}</span>
                  </span>
                );
              })}
            </div>
          </div>

          {/* all constellations grid */}
          <div className="max-w-[1180px] mx-auto px-8 md:px-12 mt-20">
            <div className="text-sm font-body text-white/45 mb-6">// Every linked cluster</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {CONSTELLATIONS.map((c, i) => (
                <motion.button key={c.id}
                  onClick={() => { setActiveId(c.id); window.scrollTo({ top: 320, behavior: 'smooth' }); }}
                  initial={{ opacity: 0, y: 20, filter: 'blur(6px)' }}
                  whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  viewport={{ once: true, margin: '-60px' }}
                  transition={{ duration: 0.6, ease: 'easeOut', delay: (i % 2) * 0.08 }}
                  className="liquid-glass rounded-[1.25rem] p-6 text-left flex gap-5 items-stretch">
                  <div className="w-28 h-28 shrink-0 rounded-[1rem] liquid-glass relative overflow-hidden">
                    <div className="absolute inset-0" style={{ background: `radial-gradient(70% 70% at 50% 45%, ${c.color}1c, transparent 70%)` }} />
                    <div className="absolute inset-2"><MiniGlyph c={c} /></div>
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col">
                    <div className="flex items-center gap-2">
                      <Dot color={c.color} />
                      <h3 className="font-heading italic text-white text-2xl truncate" style={{ letterSpacing: '-0.5px' }}>{c.name}</h3>
                    </div>
                    <p className="text-sm font-body text-white/55 font-light mt-2 leading-snug">{c.note}</p>
                    <div className="flex-1" />
                    <div className="flex items-center gap-3 mt-4 text-[11px] font-body text-white/40 tabular-nums">
                      <span>{c.members.length} notes</span>
                      <span className="w-px h-3 bg-white/10" />
                      <span>{Math.max(0, c.members.length - 1)} links</span>
                      <span className="w-px h-3 bg-white/10" />
                      <span>drawn {timeAgo(c.drawn)}</span>
                    </div>
                  </div>
                </motion.button>
              ))}

              {/* new constellation prompt */}
              <motion.div
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ duration: 0.6, ease: 'easeOut' }}
                className="rounded-[1.25rem] p-6 flex items-center gap-4 border border-dashed border-white/12">
                <div className="w-12 h-12 shrink-0 rounded-full liquid-glass flex items-center justify-center">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.6)" strokeWidth="1.6" strokeLinecap="round">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </div>
                <div>
                  <div className="font-heading italic text-white text-xl">Make the cluster real</div>
                  <div className="text-sm font-body text-white/45 mt-1">In plugin mode, promoting a pattern can write backlinks or frontmatter back into your vault.</div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  Object.assign(window, { ConstellationsPage });
})();
