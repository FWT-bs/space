// ── Sections — Navbar / Hero / Capabilities ─────────────────────
var motion = window.__staticMotion;

const HERO_VIDEO = "/hero-background.mp4";
const CAP_VIDEO  = "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260418_094631_d30ab262-45ee-4b7d-99f3-5d5848c8ef13.mp4";

const fadeUp = {
  initial: { filter: 'blur(10px)', opacity: 0, y: 20 },
  animate: { filter: 'blur(0px)',  opacity: 1, y: 0  },
};

// ─── Navbar (routable across the lens pages) ───────────────────
function Navbar({ page = 'home', onNavigate }) {
  // internal in-page routes vs. the external visualizer app
  const links = [
    { key: 'home',           label: 'Home' },
    { key: 'galaxy',         label: 'Visualizer',     href: '/app.html' },
    { key: 'constellations', label: 'Constellations' },
    { key: 'evolution',      label: 'Evolution' },
    { key: 'notebook',       label: 'Vault Index' },
  ];

  const go = (l, e) => {
    if (l.href) return; // let the anchor navigate to the external app
    e.preventDefault();
    onNavigate?.(l.key);
  };

  return (
    <nav className="fixed top-4 left-0 right-0 z-50 px-8 lg:px-16 flex items-center justify-between">
      {/* Left: brand circle → home */}
      <motion.a
        href="#"
        onClick={(e) => { e.preventDefault(); onNavigate?.('home'); }}
        aria-label="CosmicMind home"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="liquid-glass w-12 h-12 rounded-full flex items-center justify-center cursor-pointer"
      >
        <span className="font-heading italic text-white text-2xl leading-none lowercase">c</span>
      </motion.a>

      {/* Center: link pill (desktop) */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut', delay: 0.1 }}
        className="hidden lg:flex liquid-glass rounded-full items-center"
        style={{ padding: '0.375rem 0.375rem' }}
      >
        {links.map((l) => {
          const active = l.key === page;
          return (
            <a
              key={l.key}
              href={l.href || '#'}
              onClick={(e) => go(l, e)}
              className="px-3.5 py-2 text-sm font-medium font-body whitespace-nowrap rounded-full transition-colors cursor-pointer"
              style={active
                ? { background: 'rgba(255,255,255,0.12)', color: '#fff', boxShadow: 'inset 0 0.5px 0 rgba(255,255,255,0.25)' }
                : { color: 'rgba(255,255,255,0.6)' }}
            >
              {l.label}
            </a>
          );
        })}
        <a
          href="/app.html"
          className="ml-1 bg-white text-black rounded-full px-4 py-2 text-sm font-medium font-body whitespace-nowrap flex items-center gap-1.5"
        >
          Visualize Vault
          <ArrowUpRight className="h-4 w-4" />
        </a>
      </motion.div>

      {/* Right: spacer to balance logo */}
      <div className="w-12 h-12" />
    </nav>
  );
}

// ─── Hero Section ──────────────────────────────────────────────
function Hero() {
  return (
    <section className="relative h-screen w-screen overflow-hidden bg-black">
      {/* Background video — 120%, top-aligned */}
      <FadingVideo
        src={HERO_VIDEO}
        className="absolute left-1/2 top-0 -translate-x-1/2 object-cover object-top z-0"
        style={{ width: '120%', height: '120%' }}
      />
      <div className="hero-video-overlay" aria-hidden="true" />

      <div className="relative z-10 h-full flex flex-col">
        {/* Hero content */}
        <div className="hero-copy-backdrop flex-1 flex flex-col items-center justify-center text-center pt-24 px-4">
          {/* Badge */}
          <motion.div
            {...fadeUp}
            transition={{ duration: 0.7, ease: 'easeOut', delay: 0.4 }}
            className="liquid-glass rounded-full inline-flex items-center gap-2 pr-3"
            style={{ padding: '0.25rem' }}
          >
            <span className="bg-white text-black rounded-full px-3 py-1 text-xs font-semibold font-body">
              New
            </span>
            <span className="text-sm text-white/90 font-body">
              Spatial graph view for your local Obsidian vault
            </span>
          </motion.div>

          {/* Headline */}
          <BlurText
            text="Turn Your Vault Into a Living Galaxy"
            className="hero-readable-text text-6xl md:text-7xl lg:text-[5.5rem] font-heading italic text-white max-w-2xl mt-6"
            style={{ lineHeight: 0.8, letterSpacing: '-4px' }}
          />

          {/* Subheading */}
          <motion.p
            {...fadeUp}
            transition={{ duration: 0.7, ease: 'easeOut', delay: 0.8 }}
            className="hero-readable-text mt-4 text-sm md:text-base text-white/95 max-w-2xl font-body font-light leading-tight"
          >
            CosmicMind is a visual layer for Obsidian: import Markdown notes, follow
            wikilinks as constellations, and see your vault as a spatial map without
            giving up local-first ownership.
          </motion.p>

          {/* CTAs */}
          <motion.div
            {...fadeUp}
            transition={{ duration: 0.7, ease: 'easeOut', delay: 1.1 }}
            className="flex items-center gap-6 mt-6"
          >
            <a
              href="/app.html"
              className="liquid-glass-strong rounded-full px-5 py-2.5 text-sm font-medium text-white font-body flex items-center gap-2 whitespace-nowrap"
            >
              Import an Obsidian Vault
              <ArrowUpRight className="h-5 w-5" />
            </a>
            <a
              href="/app.html"
              className="hero-readable-text text-white text-sm font-medium font-body flex items-center gap-2 whitespace-nowrap"
            >
              Preview the plugin flow
              <Play className="h-4 w-4" />
            </a>
          </motion.div>

          {/* Stats row */}
          <motion.div
            {...fadeUp}
            transition={{ duration: 0.7, ease: 'easeOut', delay: 1.3 }}
            className="flex items-stretch gap-4 mt-8"
          >
            <div className="liquid-glass p-5 w-[220px] rounded-[1.25rem] text-left">
              <StatSparkle />
              <div className="text-4xl font-heading italic text-white tracking-[-1px] leading-none mt-4">
                .md
              </div>
              <div className="text-xs text-white font-body font-light mt-2">
                Markdown-native, vault-local
              </div>
            </div>
            <div className="liquid-glass p-5 w-[220px] rounded-[1.25rem] text-left">
              <StatOrbit />
              <div className="text-4xl font-heading italic text-white tracking-[-1px] leading-none mt-4">
                [[ ]]
              </div>
              <div className="text-xs text-white font-body font-light mt-2">
                Wikilinks become visible structure
              </div>
            </div>
          </motion.div>
        </div>

        {/* Partners */}
        <motion.div
          {...fadeUp}
          transition={{ duration: 0.7, ease: 'easeOut', delay: 1.4 }}
          className="flex flex-col items-center gap-4 pb-8"
        >
          <div className="liquid-glass rounded-full px-3.5 py-1 text-xs font-medium text-white font-body">
            Built around the formats Obsidian already uses
          </div>
          <div className="hero-readable-text flex items-center justify-center gap-12 md:gap-16 font-heading italic text-white text-2xl md:text-3xl tracking-tight">
            <span>Markdown</span>
            <span>Wikilinks</span>
            <span>Backlinks</span>
            <span>Tags</span>
            <span>Properties</span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

// ─── Capabilities Section ──────────────────────────────────────
function Capabilities() {
  const cards = [
    {
      Icon: IcSeedFilled,
      tags: ['Vault import', 'Markdown files', 'Local only', 'No cloud'],
      title: 'Import your vault',
      body: 'Choose an Obsidian vault folder. CosmicMind reads Markdown notes, properties, tags, aliases, and links locally, then builds a separate visual profile.',
    },
    {
      Icon: IcPlanetFilled,
      tags: ['Wikilinks', 'Backlinks', 'Folders', 'Tags'],
      title: 'See hidden structure',
      body: 'Linked notes pull together into constellations. Hubs, MOCs, daily notes, and long-running research threads become visible spatial regions.',
    },
    {
      Icon: IcSystemFilled,
      tags: ['Plugin mode', 'Safe writes', 'Frontmatter', 'Vault API'],
      title: 'Write back deliberately',
      body: 'As an Obsidian plugin, CosmicMind can save curated changes back to notes using Obsidian’s Vault API, with explicit user actions instead of silent sync.',
    },
  ];

  return (
    <section className="relative min-h-screen w-screen overflow-hidden bg-black">
      {/* Background video */}
      <FadingVideo
        src={CAP_VIDEO}
        className="absolute inset-0 w-full h-full object-cover z-0"
      />

      <div className="relative z-10 px-8 md:px-16 lg:px-20 pt-24 pb-10 flex flex-col min-h-screen">
        {/* Header */}
        <div className="mb-auto">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="text-sm font-body text-white/80 mb-6"
          >
            // Obsidian workflow
          </motion.div>

          <motion.h2
            initial={{ filter: 'blur(10px)', opacity: 0, y: 20 }}
            animate={{ filter: 'blur(0px)', opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: 'easeOut', delay: 0.15 }}
            className="font-heading italic text-white text-6xl md:text-7xl lg:text-[6rem]"
            style={{ lineHeight: 0.9, letterSpacing: '-3px' }}
          >
            Your vault,<br/>spatially
          </motion.h2>
        </div>

        {/* Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-16">
          {cards.map((c, i) => (
            <motion.div
              key={c.title}
              initial={{ opacity: 0, y: 24, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.7, ease: 'easeOut', delay: 0.4 + i * 0.15 }}
              className="liquid-glass rounded-[1.25rem] p-6 min-h-[360px] flex flex-col"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="liquid-glass rounded-[0.75rem] w-11 h-11 flex items-center justify-center shrink-0">
                  <c.Icon />
                </div>
                <div className="flex flex-wrap justify-end gap-1.5 max-w-[70%]">
                  {c.tags.map((t) => (
                    <span
                      key={t}
                      className="liquid-glass rounded-full px-3 py-1 text-[11px] text-white/90 font-body whitespace-nowrap"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex-1" />

              <div className="mt-6">
                <h3
                  className="font-heading italic text-white text-3xl md:text-4xl"
                  style={{ lineHeight: 1, letterSpacing: '-1px' }}
                >
                  {c.title}
                </h3>
                <p className="mt-3 text-sm text-white/90 font-body font-light leading-snug max-w-[32ch]">
                  {c.body}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

Object.assign(window, { Navbar, Hero, Capabilities });
