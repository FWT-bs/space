// ── Evolution — how a thought gains mass over its life ──────────
(() => {
  const { useState } = React;
  const motion = window.__staticMotion;

  const STAGES = [
    { state: 'seed', name: 'Inbox', def: 'A raw capture or empty note from your vault. It exists, but it has not found context yet.',
      forms: 'Imported from inbox or daily notes', color: COLOR.pearl },
    { state: 'star', name: 'Note', def: 'A named Markdown note with text, tags, or a first link. Most notes live comfortably here.',
      forms: 'Title, content, or tags appear', color: COLOR.indigo },
    { state: 'planet', name: 'Hub', def: 'A note with enough backlinks, tags, or revisits to become navigationally important.',
      forms: 'Linked repeatedly across the vault', color: COLOR.violet },
    { state: 'solar_system', name: 'MOC', def: 'A map-of-content or folder-scale region: many notes orbit a central idea.',
      forms: 'Many notes orbit one hub', color: COLOR.gold },
  ];

  // One note's documented journey (MOC: Attention)
  const JOURNEY = [
    { state: 'seed',   label: 'Imported',         note: 'Arrived from the vault as a lightly connected Markdown note.', at: ago_(48) },
    { state: 'star',   label: 'Tagged',           note: 'Properties added #moc and #research context.',                at: ago_(46) },
    { state: 'star',   label: 'Linked',           note: 'Wikilinks connected it to Writing as mapping.',               at: ago_(33) },
    { state: 'planet', label: 'Became a hub',     note: 'Backlinks and visits gave it enough mass to anchor a region.', at: ago_(12) },
    { state: 'planet', label: 'Ready to write back', note: 'Plugin mode can save curated properties or links to the note.', at: ago_(2) },
  ];
  function ago_(d) { return Date.now() - d * 86400000; }

  // Recent transformations across the galaxy
  const EVENTS = [
    { id: 't2',  from: 'star',   to: 'planet',       at: ago_(1) },
    { id: 't1',  from: 'star',   to: 'planet',       at: ago_(12) },
    { id: 't13', from: 'star',   to: 'planet',       at: ago_(4) },
    { id: 't7',  from: 'planet', to: 'solar_system', at: ago_(7) },
    { id: 't4',  from: 'planet', to: 'solar_system', at: ago_(20) },
    { id: 't12', from: 'seed',   to: 'seed',         at: ago_(3), fresh: true },
  ];

  function EvolutionPage() {
    const counts = {
      seed: THOUGHTS.filter(t => t.state === 'seed').length,
      star: THOUGHTS.filter(t => t.state === 'star').length,
      planet: THOUGHTS.filter(t => t.state === 'planet').length,
      solar_system: THOUGHTS.filter(t => t.state === 'solar_system').length,
    };
    const meta = [
      { v: THOUGHTS.length, k: 'notes imported' },
      { v: `${counts.planet + counts.solar_system}`, k: 'hubs / MOCs' },
      { v: 'local', k: 'vault source' },
    ];

    return (
      <div className="relative min-h-screen w-full pb-28">
        <PageBackground seed={23} tint={COLOR.violet} />
        <div className="relative z-10">
          <PageHeader
            eyebrow="// Vault lifecycle"
            title="Evolution"
            lede="CosmicMind reads your vault as a living graph. Notes gain mass through tags, links, backlinks, and revisits — from inbox fragments to hubs and map-of-content systems."
            meta={meta}
          />

          {/* four-stage progression */}
          <div className="max-w-[1180px] mx-auto px-8 md:px-12 mt-16">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 relative">
              {STAGES.map((s, i) => (
                <motion.div key={s.state}
                  initial={{ opacity: 0, y: 24, filter: 'blur(8px)' }}
                  whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  viewport={{ once: true, margin: '-40px' }}
                  transition={{ duration: 0.6, ease: 'easeOut', delay: i * 0.1 }}
                  className="liquid-glass rounded-[1.25rem] p-6 flex flex-col relative">
                  {/* stage index + arrow */}
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-body text-white/35 tabular-nums">0{i + 1}</span>
                    {i < 3 && (
                      <svg className="hidden lg:block absolute -right-[18px] top-10 z-20" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12h14M13 6l6 6-6 6" />
                      </svg>
                    )}
                  </div>
                  <div className="h-24 flex items-center justify-center my-3">
                    <Body state={s.state} color={s.color} size={s.state === 'seed' ? 70 : 84} />
                  </div>
                  <h3 className="font-heading italic text-white text-3xl text-center" style={{ letterSpacing: '-1px' }}>{s.name}</h3>
                  <p className="text-[13px] font-body text-white/55 font-light leading-snug mt-3 text-center">{s.def}</p>
                  <div className="flex-1" />
                  <div className="mt-5 pt-4 border-t border-white/8">
                    <div className="text-[10px] font-body uppercase tracking-[0.12em] text-white/35">Forms when</div>
                    <div className="text-[13px] font-body text-white/75 mt-1.5">{s.forms}</div>
                  </div>
                  <div className="mt-4 flex items-center gap-2">
                    <span className="font-heading italic text-white text-2xl tabular-nums" style={{ letterSpacing: '-1px' }}>{counts[s.state]}</span>
                  <span className="text-[11px] font-body text-white/40">in this vault</span>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          {/* journey + feed */}
          <div className="max-w-[1180px] mx-auto px-8 md:px-12 mt-20 grid grid-cols-1 lg:grid-cols-[1.3fr_1fr] gap-6">
            {/* a single note's journey */}
            <motion.div
              initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }} transition={{ duration: 0.6, ease: 'easeOut' }}
              className="liquid-glass rounded-[1.5rem] p-8">
              <div className="flex items-center gap-3 mb-1">
                <div className="text-sm font-body text-white/45">// A note's life</div>
              </div>
              <div className="flex items-center gap-4 mb-7">
                <Body state="planet" color={COLOR.indigo} size={64} />
                <div>
                  <h3 className="font-heading italic text-white text-4xl" style={{ letterSpacing: '-1px' }}>MOC: Attention</h3>
                  <div className="text-sm font-body text-white/45 mt-1">14 returns · imported 48 days ago · now a hub</div>
                </div>
              </div>

              <div className="relative pl-8">
                {/* vertical line */}
                <div className="absolute left-[7px] top-2 bottom-2 w-px" style={{ background: 'linear-gradient(180deg, transparent, rgba(255,255,255,.18) 12%, rgba(255,255,255,.18) 88%, transparent)' }} />
                {JOURNEY.map((j, i) => (
                  <div key={i} className="relative pb-7 last:pb-0">
                    <span className="absolute -left-[28px] top-1.5" style={{ transform: 'translateX(0)' }}>
                      <span style={{ position: 'relative', display: 'block', width: 15, height: 15 }}>
                        <Dot color={i >= 3 ? COLOR.violet : COLOR.indigo} size={9} />
                      </span>
                    </span>
                    <div className="flex items-center gap-2">
                      <StateGlyph state={j.state} size={13} color={i >= 3 ? COLOR.violet : COLOR.indigo} />
                      <span className="text-[15px] font-body text-white/90">{j.label}</span>
                      <span className="text-[11px] font-body text-white/35 ml-1">{monthDay(j.at)}</span>
                    </div>
                    <div className="text-[13px] font-body text-white/50 font-light mt-1">{j.note}</div>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* recent transformations */}
            <motion.div
              initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }} transition={{ duration: 0.6, ease: 'easeOut', delay: 0.1 }}
              className="liquid-glass rounded-[1.5rem] p-7 flex flex-col">
              <div className="text-sm font-body text-white/45 mb-5">// Recent vault changes</div>
              <div className="flex flex-col gap-1">
                {EVENTS.map((e, i) => {
                  const t = byId(e.id);
                  return (
                    <div key={i} className="flex items-center gap-3 py-2.5 border-b border-white/6 last:border-0">
                      <Body state={e.to} color={t.color} size={34} spin={false} />
                      <div className="flex-1 min-w-0">
                        <div className="text-[14px] font-body text-white/85 truncate">{t.title}</div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {e.fresh ? (
                            <span className="text-[11px] font-body text-white/40">fresh inbox note</span>
                          ) : (
                            <>
                              <span className="text-[11px] font-body text-white/40">{STATE_META[e.from].label}</span>
                              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.3)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                              <span className="text-[11px] font-body" style={{ color: t.color }}>{STATE_META[e.to].label}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <span className="text-[11px] font-body text-white/30 tabular-nums shrink-0 whitespace-nowrap">{timeAgo(e.at)}</span>
                    </div>
                  );
                })}
              </div>
              <div className="flex-1" />
              <div className="mt-6 rounded-[1rem] p-4" style={{ background: 'rgba(255,255,255,.025)' }}>
                <div className="text-[12px] font-body text-white/55 leading-relaxed">
                  <span className="font-heading italic text-white text-lg">Mass is context.</span><br/>
                  The more links, tags, and returns a note earns, the more it bends the space around it.
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    );
  }

  Object.assign(window, { EvolutionPage });
})();
