// ── Icons (lucide-style strokes + custom CosmicMind glyphs) ────

const ArrowUpRight = ({ className = "h-5 w-5" }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M7 17L17 7" />
    <path d="M7 7h10v10" />
  </svg>
);

const Play = ({ className = "h-4 w-4" }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <polygon points="6 4 20 12 6 20 6 4" />
  </svg>
);

// Two stat icons (28×28, white outline). Re-skinned for CosmicMind:
// — Sparkle (instead of the original Clock) ▶ "moment-to-seed"
// — Orbit  (instead of the original Globe)  ▶ "active galaxies"
const StatSparkle = ({ className = "h-7 w-7" }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4"
    strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 3 L13.3 10.7 L21 12 L13.3 13.3 L12 21 L10.7 13.3 L3 12 L10.7 10.7 Z" />
    <circle cx="19" cy="5" r="0.8" fill="currentColor" stroke="none" />
    <circle cx="5"  cy="19" r="0.8" fill="currentColor" stroke="none" />
  </svg>
);

const StatOrbit = ({ className = "h-7 w-7" }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4"
    strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
    <ellipse cx="12" cy="12" rx="9" ry="4.4" transform="rotate(-22 12 12)" />
    <ellipse cx="12" cy="12" rx="6" ry="2.8"  transform="rotate(28 12 12)" opacity="0.7" />
  </svg>
);

// ── Capability-card icons — replacing Material image/movie/lightbulb ───
// 24×24 filled glyphs in the same visual register (white, h-6 w-6).
const IcSeedFilled = ({ className = "h-6 w-6 text-white" }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M12 3.5 L13.2 10.8 L20.5 12 L13.2 13.2 L12 20.5 L10.8 13.2 L3.5 12 L10.8 10.8 Z" />
    <circle cx="19.5" cy="5" r="1.1" />
    <circle cx="4.5"  cy="19" r="0.9" opacity="0.7" />
  </svg>
);

const IcPlanetFilled = ({ className = "h-6 w-6 text-white" }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <circle cx="12" cy="12" r="5" />
    <path d="M2.5 12.5 Q12 6 21.5 11.5 L21.5 12.6 Q12 7 2.5 13.6 Z" opacity="0.55" />
  </svg>
);

const IcSystemFilled = ({ className = "h-6 w-6 text-white" }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <circle cx="12" cy="12" r="2.6" />
    <path d="M2.5 12 A9.5 4.4 -22 0 1 21.5 12 A9.5 4.4 -22 0 1 2.5 12 Z M3.5 12 A8.5 3.5 -22 0 0 20.5 12 A8.5 3.5 -22 0 0 3.5 12 Z" opacity="0.6" />
    <circle cx="20.2" cy="9.1" r="1.2" />
    <circle cx="5"  cy="14.8" r="0.85" opacity="0.7" />
  </svg>
);

// ── FadingVideo — custom JS crossfade, no CSS transitions ──────
const { useEffect, useRef } = React;

function FadingVideo({ src, className, style }) {
  const videoRef = useRef(null);
  const rafRef = useRef(null);
  const fadingOutRef = useRef(false);

  const FADE_MS = 500;
  const FADE_OUT_LEAD = 0.55; // seconds

  const fadeTo = (target, duration = FADE_MS) => {
    const v = videoRef.current;
    if (!v) return;
    cancelAnimationFrame(rafRef.current);
    const start = performance.now();
    const from = parseFloat(v.style.opacity || '0');
    const tick = (now) => {
      const t = Math.min((now - start) / duration, 1);
      const op = from + (target - from) * t;
      v.style.opacity = String(op);
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;

    v.style.opacity = '0';

    const onLoaded = () => {
      v.style.opacity = '0';
      v.play().catch(() => {});
      fadeTo(1);
    };
    const onTime = () => {
      if (fadingOutRef.current) return;
      const dur = v.duration;
      if (!isFinite(dur) || dur <= 0) return;
      const remaining = dur - v.currentTime;
      if (remaining <= FADE_OUT_LEAD && remaining > 0) {
        fadingOutRef.current = true;
        fadeTo(0);
      }
    };
    const onEnded = () => {
      v.style.opacity = '0';
      setTimeout(() => {
        try { v.currentTime = 0; } catch (_) {}
        v.play().catch(() => {});
        fadingOutRef.current = false;
        fadeTo(1);
      }, 100);
    };

    v.addEventListener('loadeddata', onLoaded);
    v.addEventListener('timeupdate', onTime);
    v.addEventListener('ended', onEnded);

    // If video already loaded before listener attached (cached / fast path),
    // fire onLoaded manually so the initial fade-in doesn't stall at opacity:0.
    if (v.readyState >= 2) onLoaded();

    return () => {
      cancelAnimationFrame(rafRef.current);
      v.removeEventListener('loadeddata', onLoaded);
      v.removeEventListener('timeupdate', onTime);
      v.removeEventListener('ended', onEnded);
    };
  }, [src]);

  return (
    <video
      ref={videoRef}
      className={`fading-video ${className || ''}`}
      style={{ opacity: 0, ...style }}
      src={src}
      autoPlay
      muted
      playsInline
      preload="auto"
    />
  );
}

// ── BlurText — word-by-word blur-in with IntersectionObserver ──
const { useState } = React;

// Static stand-in for framer-motion, shared across the landing + lens pages.
// Every `motion.*` element renders as a plain DOM node with all animation
// props dropped, so text simply appears — no fade, blur, or slide-in.
window.__staticMotion = window.__staticMotion || (() => {
  const cache = {};
  return new Proxy({}, {
    get: (_, tag) => (cache[tag] = cache[tag] || function StaticMotion(props) {
      const {
        initial, animate, exit, whileInView, whileHover, whileTap, whileFocus,
        whileDrag, drag, dragConstraints, viewport, transition, variants,
        layout, layoutId, custom, onAnimationStart, onAnimationComplete,
        ...rest
      } = props;
      return React.createElement(tag, rest);
    }),
  });
})();
var motion = window.__staticMotion;

function BlurText({ text, className, style }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) { setVisible(true); io.disconnect(); }
        }
      },
      { threshold: 0.1 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const words = text.split(' ');

  return (
    <p
      ref={ref}
      className={className}
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        rowGap: '0.1em',
        ...style,
      }}
    >
      {words.map((w, i) => (
        <motion.span
          key={i}
          initial={{ filter: 'blur(10px)', opacity: 0, y: 50 }}
          animate={
            visible
              ? {
                  filter: ['blur(10px)', 'blur(5px)', 'blur(0px)'],
                  opacity: [0, 0.5, 1],
                  y: [50, -5, 0],
                }
              : undefined
          }
          transition={{
            duration: 0.7,
            times: [0, 0.5, 1],
            ease: 'easeOut',
            delay: (i * 100) / 1000,
          }}
          style={{ display: 'inline-block', marginRight: '0.28em' }}
        >
          {w}
        </motion.span>
      ))}
    </p>
  );
}

Object.assign(window, {
  ArrowUpRight, Play, StatSparkle, StatOrbit,
  IcSeedFilled, IcPlanetFilled, IcSystemFilled,
  FadingVideo, BlurText,
});
