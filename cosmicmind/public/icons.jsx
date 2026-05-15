// ── Custom CosmicMind icon set ────────────────────────────────
// Pure stroke icons, monochrome, 1.25px stroke on a 24px grid.
// Every icon inherits currentColor.

const Ico = ({ size = 16, children, style, ...rest }) => (
  <svg
    width={size} height={size} viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="1.25"
    strokeLinecap="round" strokeLinejoin="round"
    style={{ display: "block", ...style }} {...rest}
  >{children}</svg>
);

// Brand mark — radiant star with orbiting dot
const IcoBrand = (p) => (
  <Ico {...p} viewBox="0 0 24 24">
    <path d="M12 3.5 L13.2 10.8 L20.5 12 L13.2 13.2 L12 20.5 L10.8 13.2 L3.5 12 L10.8 10.8 Z" fill="currentColor" opacity=".92" stroke="none" />
    <circle cx="20" cy="5" r="1.1" fill="currentColor" stroke="none" opacity=".6" />
  </Ico>
);

// Seed — small dashed circle with central dot
const IcoSeed = (p) => (
  <Ico {...p}>
    <circle cx="12" cy="12" r="7.5" strokeDasharray="1.5 2.5" opacity=".55" />
    <circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none" />
  </Ico>
);

// Star — the 4-point sparkle (iOS-style)
const IcoStar = (p) => (
  <Ico {...p}>
    <path d="M12 3 C12.5 8.2 15.8 11.5 21 12 C15.8 12.5 12.5 15.8 12 21 C11.5 15.8 8.2 12.5 3 12 C8.2 11.5 11.5 8.2 12 3 Z" fill="currentColor" fillOpacity=".12" />
  </Ico>
);

// Planet — disc with tilted ring
const IcoPlanet = (p) => (
  <Ico {...p}>
    <circle cx="12" cy="12" r="5" fill="currentColor" fillOpacity=".14" />
    <ellipse cx="12" cy="12" rx="9.5" ry="3" transform="rotate(-20 12 12)" />
  </Ico>
);

// Solar System — sun with two elliptical orbits + dots
const IcoSystem = (p) => (
  <Ico {...p}>
    <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
    <ellipse cx="12" cy="12" rx="9" ry="4.5" transform="rotate(-18 12 12)" />
    <ellipse cx="12" cy="12" rx="6" ry="2.8" transform="rotate(22 12 12)" opacity=".7" />
    <circle cx="20.4" cy="9.2" r=".9" fill="currentColor" stroke="none" />
    <circle cx="5.5" cy="14.8" r=".7" fill="currentColor" stroke="none" opacity=".7" />
  </Ico>
);

// Nebula — cloud of overlapping arcs
const IcoNebula = (p) => (
  <Ico {...p}>
    <path d="M5 14 C 4 10, 8 7, 11 8 C 12 5, 17 6, 17 10 C 20 10, 21 14, 18 16 C 18 19, 13 19, 11 17 C 8 18, 5 17, 5 14 Z" />
    <circle cx="10" cy="13" r=".8" fill="currentColor" stroke="none" />
    <circle cx="15" cy="11" r=".6" fill="currentColor" stroke="none" opacity=".7" />
  </Ico>
);

// Meta icons
const IcoSparkle = (p) => (
  <Ico {...p}><path d="M12 4 L13 11 L20 12 L13 13 L12 20 L11 13 L4 12 L11 11 Z" fill="currentColor" fillOpacity=".15" /></Ico>
);
const IcoSearch = (p) => (
  <Ico {...p}><circle cx="11" cy="11" r="6.5"/><path d="M16 16 L20 20"/></Ico>
);
const IcoPlus = (p) => <Ico {...p}><path d="M12 5 V19 M5 12 H19"/></Ico>;
const IcoHome = (p) => <Ico {...p}><path d="M4 11 L12 4 L20 11 V19 H4 Z"/><path d="M10 19 V14 H14 V19"/></Ico>;
const IcoTrash = (p) => <Ico {...p}><path d="M5 7 H19 M9 7 V5 H15 V7 M7 7 L7.7 20 H16.3 L17 7"/></Ico>;
const IcoZoomIn = (p) => <Ico {...p}><circle cx="11" cy="11" r="6.5"/><path d="M16 16 L20 20 M8 11 H14 M11 8 V14"/></Ico>;
const IcoZoomOut = (p) => <Ico {...p}><circle cx="11" cy="11" r="6.5"/><path d="M16 16 L20 20 M8 11 H14"/></Ico>;
const IcoRecenter = (p) => <Ico {...p}><circle cx="12" cy="12" r="3"/><path d="M12 4 V7 M12 17 V20 M4 12 H7 M17 12 H20"/></Ico>;
const IcoDice = (p) => (
  <Ico {...p}>
    <rect x="4.5" y="4.5" width="15" height="15" rx="3" />
    <circle cx="8.5" cy="8.5" r=".9" fill="currentColor" stroke="none" />
    <circle cx="15.5" cy="15.5" r=".9" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r=".9" fill="currentColor" stroke="none" />
    <circle cx="15.5" cy="8.5" r=".9" fill="currentColor" stroke="none" />
    <circle cx="8.5" cy="15.5" r=".9" fill="currentColor" stroke="none" />
  </Ico>
);
const IcoPen = (p) => (
  <Ico {...p}>
    <path d="M4 20 L4 16 L15 5 L19 9 L8 20 Z" />
    <path d="M13 7 L17 11" />
  </Ico>
);
const IcoCheck = (p) => <Ico {...p}><path d="M5 12 L10 17 L19 7"/></Ico>;

// Icon map for state
const StateIcon = ({ state, size = 14 }) => {
  switch (state) {
    case 'seed': return <IcoSeed size={size} />;
    case 'star': return <IcoStar size={size} />;
    case 'planet': return <IcoPlanet size={size} />;
    case 'solar_system': return <IcoSystem size={size} />;
    default: return <IcoStar size={size} />;
  }
};

Object.assign(window, {
  Ico, IcoBrand, IcoSeed, IcoStar, IcoPlanet, IcoSystem, IcoNebula,
  IcoSparkle, IcoSearch, IcoPlus, IcoHome, IcoTrash,
  IcoZoomIn, IcoZoomOut, IcoRecenter, IcoDice, IcoPen, IcoCheck,
  StateIcon,
});
