# CosmicMind

**A spatial visualizer for Obsidian vaults.**

CosmicMind turns local Markdown notes into a navigable universe. Import an
Obsidian vault, let wikilinks and tags become constellations, and use spatial
memory to see where ideas live in relation to each other. Obsidian remains the
source of truth; CosmicMind is the visual layer.

> Your notes stay files. CosmicMind makes the vault visible.

---

## The vault lifecycle

A note grows through visual stages, each with its own size band so hierarchy is
legible at a glance (a simple note never rivals a hub, a hub never rivals a
whole MOC/system):

| Stage | What it means | Size band |
|-------|---------------|-----------|
| **Seed** | An inbox fragment or empty Markdown note. | 3.5–5 |
| **Star** | A named note with content, tags, or first links. | 6.5–9.5 |
| **Planet** | A hub note with backlinks, tags, and repeated visits. | 13–17 |
| **Solar system** | A MOC / folder-scale body of related notes. | 22–28 |
| **Trashed** | A collapsed/dead star — dimmed, recoverable. | 3–4 |

A per-note **vigor** (0–1, set by how long you hold to seed it) only nudges a
body *within* its band.

### Mass & evolution

Notes **gain mass as you develop and revisit them** — naming, writing, tagging,
linking, and re-opening a note all add mass. When a note has earned enough
mass, the editor's **evolve ladder** lights up and signals it's *ready* to grow.
Evolution stays user-confirmed: the app nudges, you decide.

---

## Features

- **Obsidian vault import** — select a local vault folder and import `.md`
  notes, tags, aliases, folders, and links into a local visual profile.
- **Write-back plugin path** — as an Obsidian plugin, CosmicMind can save
  deliberate edits back with Obsidian’s `app.vault` APIs. The browser preview
  remains import-only for safety.
- **Hold-to-create capture** — press and hold empty space; a star forms under the cursor (longer hold → more vigorous seed).
- **Spatial galaxy canvas** — pan (right-drag), zoom (wheel), drag & *throw* notes with momentum, a cursor "gravity well," and a parallax starfield.
- **Note editor** — title, body, glow color, tags, live mass/visit metadata, and an always-visible **evolve ladder** (Seed → Star → Planet → System) with a readiness meter.
- **Evolution ceremony** — a "name your new body" modal when a note becomes a hub or system.
- **Command palette (⌘K)** — fuzzy-find any note and *warp* the camera to it, or seed a new note at the current center.
- **Local-first backend** — your galaxy is saved in browser `IndexedDB` on the user's own device, with local accounts/profiles and JSON backup import/export for moving devices.

### Controls

| Action | Input |
|--------|-------|
| Import a vault | Vault profile menu → Import Obsidian vault |
| Seed a note | Press & hold empty space |
| Open / move a note | Click / drag |
| Throw a note | Drag and release with motion |
| Pan | Right-drag |
| Zoom | Mouse wheel / toolbar |
| Warp / search | `⌘K` (or `Ctrl+K`) |
| Close a modal | `Esc` |

---

## Running locally

```bash
cd cosmicmind
npm install
npm run dev
```

- Landing page: `http://localhost:5173/`
- Visualizer app: `http://localhost:5173/app.html`

Debug switches (galaxy app): append `?debug=1` for verbose console breadcrumbs,
or `?nofx=1` to skip heavy canvas bursts.

---

## Project structure

```
cosmicmind/
├── index.html              # Landing page (Tailwind via CDN)
├── app.html                # Galaxy app shell + all app CSS
├── vite.config.ts          # Two entry points: index.html + app.html
└── public/
    ├── local-backend.js    # Local IndexedDB backend: accounts, galaxy saves, import/export
    ├── obsidian-import.js  # One-way Obsidian Markdown vault parser
    ├── icons.jsx           # Custom 24px stroke icon set + StateIcon
    ├── canvas.jsx          # Galaxy ENGINE: state store, actions, particle renderer
    ├── app.jsx             # Galaxy REACT layer: nav, editor, evolution, palette, …
    ├── landing-helpers.jsx # Landing icons + FadingVideo / BlurText helpers
    ├── landing-sections.jsx# Landing Navbar / Hero / Capabilities
    └── landing-app.jsx      # Landing root
```

### Architecture notes

- **Two independent pages**, one shared visual language ("Liquid Glass").
- **No JSX build step (yet):** React, Framer Motion, and `@babel/standalone` load
  from CDNs and `.jsx` is compiled *in the browser*. Vite just serves files. This
  keeps iteration instant; a real bundle is a future step.
- The galaxy is a **non-React `requestAnimationFrame` engine** (`canvas.jsx`)
  painting a full-screen `<canvas>`, with a **React chrome layer** (`app.jsx`)
  floating on top. They communicate through a tiny pub/sub store (`galaxyState` +
  `notify`/`subscribe`) mutated only via `actions`.
- Persistence is a **device-local backend** (`local-backend.js`) built on
  IndexedDB. It supports multiple local profiles, migrates the old
  `localStorage` save on first launch, and exports/imports JSON backups for
  users who need to move a galaxy to another device. No remote server or cloud
  account is required.
- Obsidian integration in this web build is **one-way import** for now. `obsidian-import.js`
  reads user-selected Markdown files locally in the browser, ignores the
  `.obsidian` config folder, parses `[[wikilinks]]`, Markdown note links,
  YAML `tags`/`aliases`, and inline `#tags`, then creates a separate local
  profile.
- Write-back should live in an Obsidian plugin wrapper. Obsidian’s Vault API can
  read Markdown files, create files, modify plaintext files, process files
  atomically, and listen for file changes. The safe design is explicit commands
  such as “write selected links/properties back,” not silent two-way sync.
- The render loop is wrapped in `try/finally` so a single bad frame can never
  freeze the whole galaxy.

### Data model (a note)

```js
{
  id, title, content,
  state: 'seed' | 'star' | 'planet' | 'solar_system' | 'trashed',
  position: { x, y },           // world coordinates
  vigor,                        // 0..1 birth trait → in-band size
  size, color, brightness,
  tags: [],
  interactionCount,             // edits
  visits,                       // opens (drives mass)
  createdAt, lastInteraction, lastOpenedAt, trashedAt,
}
```

---

## Design system

- **Liquid Glass** — translucent panes (`backdrop-filter: blur(4px)`), a
  gradient "rim" drawn via a CSS mask, and inner highlight shadows. The galaxy
  app's `.lg` is matched 1:1 to the landing's `.liquid-glass`.
- **Type** — *Instrument Serif* (italic) for emotional headings & thought titles;
  *Inter* (app) / *Barlow* (landing) for UI.
- **Motion** — tuned springs + a shared `cubic-bezier(.23,1,.32,1)` "liquid" ease;
  respects `prefers-reduced-motion`.

---

## Roadmap

Built: hold-to-create, drag physics, editor, proportional scale, mass +
evolution readiness, evolution ceremony, command-palette warp, local backend
with profiles/backups, one-way Obsidian vault import, plugin-positioned copy.

Next, in rough order:

1. **Obsidian plugin wrapper** — embed the visualizer inside Obsidian and read
   from `app.vault.getMarkdownFiles()`.
2. **Safe write-back commands** — write selected properties, aliases, and links
   back via `app.vault.process()` / `processFrontMatter`.
3. **Constellations** — connect related notes into named, glowing groups.
4. **Notebook view** — a structured list/search fallback for reading & bulk edits.
5. **Evolution timeline** — a history of how each note grew (needs event logging).
6. **Settings** — glow intensity, motion level, star density, write-back prompts.

The magic is the canvas and the evolution metaphor — those come first; auth, AI,
and collaboration come last.
