// ── Notebook — the galaxy laid flat, read as an index ───────────
(() => {
  const { useState, useMemo, useEffect, useRef } = React;
  const motion = window.__staticMotion;

  const wordCount = t => (t.body ? t.body.trim().split(/\s+/).filter(Boolean).length : 0);

  function NotebookPage() {
    const [q, setQ] = useState('');
    const [tag, setTag] = useState(null);
    const [state, setState] = useState('all');
    const searchRef = useRef(null);

    // ⌘K / / to focus search
    useEffect(() => {
      const onKey = e => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchRef.current?.focus(); }
        if (e.key === '/' && document.activeElement !== searchRef.current) { e.preventDefault(); searchRef.current?.focus(); }
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }, []);

    const allTags = useMemo(() => {
      const m = {};
      THOUGHTS.forEach(t => t.tags.forEach(tg => { m[tg] = (m[tg] || 0) + 1; }));
      return Object.entries(m).sort((a, b) => b[1] - a[1]);
    }, []);

    const filtered = useMemo(() => {
      const needle = q.trim().toLowerCase();
      return THOUGHTS
        .filter(t => state === 'all' ? true : state === 'evolved' ? (t.state === 'planet' || t.state === 'solar_system') : t.state === state)
        .filter(t => !tag || t.tags.includes(tag))
        .filter(t => !needle || (t.title + ' ' + t.body + ' ' + t.tags.join(' ')).toLowerCase().includes(needle))
        .sort((a, b) => b.touched - a.touched);
    }, [q, tag, state]);

    // group by recency
    const groups = useMemo(() => {
      const week = [], earlier = [];
      filtered.forEach(t => ((Date.now() - t.touched) < 7 * DAY ? week : earlier).push(t));
      return [['This week', week], ['Earlier', earlier]].filter(g => g[1].length);
    }, [filtered]);

    const totalWords = THOUGHTS.reduce((n, t) => n + wordCount(t), 0);
    const stateFilters = [
      { v: 'all', label: 'All' },
      { v: 'seed', label: 'Seeds' },
      { v: 'star', label: 'Stars' },
      { v: 'evolved', label: 'Evolved' },
    ];

    return (
      <div className="relative min-h-screen w-full pb-28">
        <PageBackground seed={41} tint={COLOR.sky} />
        <div className="relative z-10">
          <PageHeader
            eyebrow="// Vault index"
            title="Vault Index"
            lede="Your Obsidian notes, laid flat. Search imported Markdown, filter by tags and note state, then jump back into the galaxy when the structure matters more than the list."
          />

          <div className="max-w-[1180px] mx-auto px-8 md:px-12 mt-12 grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-8">
            {/* ── main column ── */}
            <div className="min-w-0">
              {/* toolbar */}
              <div className="liquid-glass rounded-[1.1rem] p-2.5 flex flex-wrap items-center gap-2 mb-4">
                <div className="flex items-center gap-2.5 flex-1 min-w-[180px] px-3 py-1.5">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.4)" strokeWidth="1.7" strokeLinecap="round">
                    <circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" />
                  </svg>
                  <input ref={searchRef} value={q} onChange={e => setQ(e.target.value)}
                    placeholder="Search imported notes…"
                    className="bg-transparent outline-none text-sm font-body text-white/90 w-full" />
                  <kbd className="text-[10px] font-body text-white/40 border border-white/12 rounded px-1.5 py-0.5 shrink-0">⌘K</kbd>
                </div>
                <div className="flex items-center gap-1 pr-1">
                  {stateFilters.map(s => (
                    <button key={s.v} onClick={() => setState(s.v)}
                      className="px-3 py-1.5 rounded-full text-[12px] font-body transition-colors"
                      style={state === s.v
                        ? { background: 'rgba(255,255,255,.12)', color: 'rgba(255,255,255,.95)' }
                        : { color: 'rgba(255,255,255,.5)' }}>
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* active tag filter pill */}
              {tag && (
                <div className="mb-4">
                  <button onClick={() => setTag(null)} className="liquid-glass rounded-full pl-3 pr-2.5 py-1.5 inline-flex items-center gap-2 text-[12px] font-body text-white/80">
                    #{tag}
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
                  </button>
                </div>
              )}

              {/* entry list */}
              {groups.length === 0 && (
                <div className="text-center py-24 font-body text-white/35 text-sm">No notes match this vault view.</div>
              )}

              {groups.map(([label, list]) => (
                <div key={label} className="mb-9">
                  <div className="flex items-center gap-3 mb-3">
                    <span className="text-[11px] font-body uppercase tracking-[0.14em] text-white/40">{label}</span>
                    <span className="text-[11px] font-body text-white/25 tabular-nums">{list.length}</span>
                    <span className="flex-1 h-px bg-white/6" />
                  </div>

                  <div className="flex flex-col gap-2.5">
                    {list.map((t, i) => (
                      <motion.div key={t.id}
                        initial={{ opacity: 0, y: 14 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: '-30px' }}
                        transition={{ duration: 0.45, ease: 'easeOut', delay: Math.min(i * 0.04, 0.3) }}
                        className="liquid-glass rounded-[1.1rem] p-5 flex gap-4 group">
                        {/* left rail: date + body */}
                        <div className="shrink-0 w-14 flex flex-col items-center pt-1">
                          <Body state={t.state} color={t.color} size={36} spin={false} />
                          <span className="text-[10px] font-body text-white/35 mt-2 tabular-nums">{monthDay(t.created)}</span>
                        </div>
                        {/* content */}
                        <div className="flex-1 min-w-0">
                          <h3 className="font-heading italic text-white text-[1.6rem] leading-tight" style={{ letterSpacing: '-0.5px' }}>{t.title}</h3>
                          {t.body
                            ? <p className="text-[13.5px] font-body text-white/55 font-light leading-relaxed mt-2 max-w-[62ch]">{t.body}</p>
                            : <p className="text-[13px] font-body text-white/30 italic font-light mt-2">An empty or inbox note — waiting for context.</p>}
                          <div className="flex items-center flex-wrap gap-2 mt-3.5">
                            {t.tags.map(tg => (
                              <button key={tg} onClick={() => setTag(tg)}
                                className="rounded-full px-2.5 py-0.5 text-[11px] font-body text-white/55 transition-colors hover:text-white"
                                style={{ background: 'rgba(255,255,255,.045)' }}>#{tg}</button>
                            ))}
                            <span className="text-[11px] font-body text-white/35 ml-auto tabular-nums whitespace-nowrap flex items-center gap-1.5">
                              <StateGlyph state={t.state} size={11} color={t.color} />
                              {STATE_META[t.state].label} · {t.visits} {t.visits === 1 ? 'return' : 'returns'} · {timeAgo(t.touched)}
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* ── sidebar ── */}
            <aside className="hidden lg:block">
              <div className="sticky top-28 flex flex-col gap-4">
                <div className="liquid-glass rounded-[1.25rem] p-6">
                  <div className="text-[11px] font-body uppercase tracking-[0.14em] text-white/40 mb-4">The ledger</div>
                  <div className="grid grid-cols-2 gap-y-5">
                    {[
                      { v: THOUGHTS.length, k: 'notes imported' },
                      { v: totalWords, k: 'markdown words' },
                      { v: allTags.length, k: 'tags' },
                      { v: THOUGHTS.filter(t => !t.body).length, k: 'inbox notes' },
                    ].map((s, i) => (
                      <div key={i}>
                        <div className="font-heading italic text-white text-[2rem] leading-none tabular-nums" style={{ letterSpacing: '-1px' }}>{s.v}</div>
                        <div className="text-[11px] font-body text-white/40 mt-1.5">{s.k}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="liquid-glass rounded-[1.25rem] p-6">
                  <div className="text-[11px] font-body uppercase tracking-[0.14em] text-white/40 mb-4">Tags</div>
                  <div className="flex flex-wrap gap-2">
                    {allTags.map(([tg, n]) => (
                      <button key={tg} onClick={() => setTag(tag === tg ? null : tg)}
                        className="rounded-full pl-2.5 pr-2 py-1 text-[12px] font-body flex items-center gap-1.5 transition-colors"
                        style={tag === tg
                          ? { background: 'rgba(255,255,255,.14)', color: '#fff' }
                          : { background: 'rgba(255,255,255,.04)', color: 'rgba(255,255,255,.6)' }}>
                        #{tg}<span className="text-white/30 tabular-nums">{n}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-[1.25rem] p-6 border border-white/8">
                  <div className="font-heading italic text-white text-xl leading-snug">Obsidian stays the source.</div>
                  <p className="text-[13px] font-body text-white/50 font-light mt-2 leading-relaxed">CosmicMind visualizes the vault. Plugin mode can write selected changes back when you ask it to.</p>
                  <a href="/app.html" className="inline-flex items-center gap-1.5 mt-4 text-[13px] font-body text-white/85">
                    Open visualizer
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    );
  }

  Object.assign(window, { NotebookPage });
})();
