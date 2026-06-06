// Obsidian vault importer
// One-way, local-only: reads user-selected Markdown files and converts them
// into CosmicMind thoughts without writing back to the vault.
(function () {
  const COLORS = ['#e8e4df', '#a5b4fc', '#c4b5fd', '#93c5fd', '#fcd34d', '#fca5a5', '#86efac', '#fdba74'];
  const STAGE_SIZE = {
    seed: [3.5, 5],
    star: [6.5, 9.5],
    planet: [13, 17],
    solar_system: [22, 28],
    trashed: [3, 4],
  };

  const clamp01 = v => Math.max(0, Math.min(1, v));
  const sizeForStage = (stage, vigor = 0.5) => {
    const band = STAGE_SIZE[stage] || STAGE_SIZE.star;
    return +(band[0] + clamp01(vigor) * (band[1] - band[0])).toFixed(2);
  };
  const basename = path => String(path || '').split('/').pop() || '';
  const dirname = path => {
    const parts = String(path || '').split('/');
    parts.pop();
    return parts.join('/');
  };
  const withoutMd = value => String(value || '').replace(/\.md$/i, '');
  const cleanPath = file => (file.webkitRelativePath || file.name || '').replace(/\\/g, '/');
  const hash = value => {
    let h = 2166136261;
    const s = String(value || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };
  const hashColor = value => COLORS[hash(value) % COLORS.length];
  const idForPath = path => 'obsidian-' + hash(path).toString(16) + '-' + hash(path + ':note').toString(16);
  const keyOf = value => withoutMd(String(value || ''))
    .replace(/^\/+|\/+$/g, '')
    .replace(/\\/g, '/')
    .toLowerCase();

  function stripFrontmatter(markdown) {
    if (!markdown.startsWith('---')) return { body: markdown, frontmatter: '' };
    const match = markdown.match(/^---\s*\n([\s\S]*?)\n---\s*(?:\n|$)/);
    if (!match) return { body: markdown, frontmatter: '' };
    return {
      frontmatter: match[1],
      body: markdown.slice(match[0].length),
    };
  }

  function parseListProperty(frontmatter, key) {
    if (!frontmatter) return [];
    const lines = frontmatter.split(/\r?\n/);
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const scalar = line.match(new RegExp(`^${key}:\\s*(.*)$`, 'i'));
      if (!scalar) continue;
      const value = scalar[1].trim();
      if (value.startsWith('[') && value.endsWith(']')) {
        return value.slice(1, -1).split(',').map(cleanTagLike).filter(Boolean);
      }
      if (value) return value.split(/[,\s]+/).map(cleanTagLike).filter(Boolean);
      for (let j = i + 1; j < lines.length; j++) {
        const item = lines[j].match(/^\s*-\s+(.+)$/);
        if (!item) break;
        const cleaned = cleanTagLike(item[1]);
        if (cleaned) out.push(cleaned);
      }
      return out;
    }
    return out;
  }

  function parseScalarProperty(frontmatter, key) {
    if (!frontmatter) return '';
    const match = frontmatter.match(new RegExp(`^${key}:\\s*(.+)$`, 'im'));
    return match ? String(match[1]).trim().replace(/^["']|["']$/g, '') : '';
  }

  function cleanTagLike(value) {
    return String(value || '')
      .trim()
      .replace(/^["']|["']$/g, '')
      .replace(/^#/, '')
      .replace(/[,\]]+$/g, '')
      .toLowerCase();
  }

  function stripCodeBlocks(markdown) {
    return markdown.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '');
  }

  function parseInlineTags(markdown) {
    const text = stripCodeBlocks(markdown);
    const tags = new Set();
    const re = /(^|[\s([{])#([A-Za-z0-9_/-]+)\b/g;
    let match;
    while ((match = re.exec(text))) tags.add(match[2].toLowerCase());
    return [...tags];
  }

  function parseLinks(markdown) {
    const text = stripCodeBlocks(markdown);
    const links = new Set();
    let match;

    const wiki = /!?\[\[([^\]]+)\]\]/g;
    while ((match = wiki.exec(text))) {
      const target = match[1].split('|')[0].split('#')[0].split('^')[0].trim();
      if (target) links.add(target);
    }

    const md = /!?\[[^\]]*]\(([^)]+)\)/g;
    while ((match = md.exec(text))) {
      let target = match[1].trim().replace(/^<|>$/g, '');
      if (!target || /^[a-z]+:/i.test(target) || target.startsWith('#')) continue;
      try { target = decodeURIComponent(target); } catch (_) {}
      target = target.split('#')[0].trim();
      if (/\.md$/i.test(target)) links.add(target);
    }

    return [...links];
  }

  function titleFrom(path, body, frontmatter) {
    const propTitle = parseScalarProperty(frontmatter, 'title');
    if (propTitle) return propTitle;
    const h1 = body.match(/^#\s+(.+)$/m);
    if (h1) return h1[1].trim().replace(/\s+#*$/, '');
    return withoutMd(basename(path));
  }

  function vaultNameFrom(files) {
    const first = files.find(file => file.webkitRelativePath);
    if (!first) return 'Obsidian Vault';
    return first.webkitRelativePath.split('/')[0] || 'Obsidian Vault';
  }

  function resolveLink(raw, fromPath, lookup) {
    const cleaned = withoutMd(String(raw || '').replace(/\\/g, '/').trim());
    if (!cleaned) return null;
    const fromDir = dirname(fromPath);
    const candidates = [
      keyOf(cleaned),
      keyOf(cleaned + '.md'),
      keyOf(fromDir ? `${fromDir}/${cleaned}` : cleaned),
      keyOf(basename(cleaned)),
    ];
    for (const key of candidates) {
      if (lookup.has(key)) return lookup.get(key);
    }
    return null;
  }

  function chooseStage(note, degree) {
    const length = note.body.trim().length;
    if (degree >= 10 || length >= 4500) return 'solar_system';
    if (degree >= 4 || length >= 1200 || note.tags.length >= 4) return 'planet';
    return 'star';
  }

  function placeThoughts(notes) {
    const byId = new Map(notes.map(note => [note.id, note]));
    const degree = new Map(notes.map(note => [note.id, note.links.length]));
    notes.forEach(note => note.links.forEach(id => degree.set(id, (degree.get(id) || 0) + 1)));

    const sorted = [...notes].sort((a, b) => (degree.get(b.id) || 0) - (degree.get(a.id) || 0));
    const placed = new Set();
    const golden = Math.PI * (3 - Math.sqrt(5));

    sorted.forEach((note, i) => {
      const d = degree.get(note.id) || 0;
      const folderOffset = (hash(note.folder) % 628) / 100;
      const angle = i * golden + folderOffset;
      const radius = 70 + Math.sqrt(i) * 72 + Math.max(0, 7 - d) * 20;
      note.position = {
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
      };
      placed.add(note.id);
    });

    for (let pass = 0; pass < 2; pass++) {
      for (const note of sorted) {
        const anchors = note.links.map(id => byId.get(id)).filter(Boolean);
        if (!anchors.length) continue;
        const strongest = anchors.sort((a, b) => (degree.get(b.id) || 0) - (degree.get(a.id) || 0))[0];
        if (!strongest || !placed.has(strongest.id)) continue;
        const angle = ((hash(note.path + pass) % 6283) / 1000);
        const radius = 95 + (hash(note.title) % 120);
        note.position.x = note.position.x * 0.58 + (strongest.position.x + Math.cos(angle) * radius) * 0.42;
        note.position.y = note.position.y * 0.58 + (strongest.position.y + Math.sin(angle) * radius) * 0.42;
      }
    }

    return degree;
  }

  async function importObsidianFiles(fileList) {
    const files = Array.from(fileList || [])
      .filter(file => /\.md$/i.test(file.name))
      .filter(file => {
        const path = cleanPath(file);
        return !path.includes('/.obsidian/') && !path.startsWith('.obsidian/');
      });

    if (!files.length) throw new Error('Choose an Obsidian vault folder or Markdown files.');

    const vaultName = vaultNameFrom(files);
    const rawNotes = await Promise.all(files.map(async file => {
      const fullPath = cleanPath(file);
      const pathParts = fullPath.split('/');
      const path = pathParts.length > 1 ? pathParts.slice(1).join('/') : fullPath;
      const markdown = await file.text();
      const { body, frontmatter } = stripFrontmatter(markdown);
      const tags = new Set([
        ...parseListProperty(frontmatter, 'tags'),
        ...parseListProperty(frontmatter, 'tag'),
        ...parseInlineTags(body),
      ]);
      const aliases = [
        ...parseListProperty(frontmatter, 'aliases'),
        ...parseListProperty(frontmatter, 'alias'),
      ];
      return {
        id: idForPath(path),
        path,
        folder: dirname(path),
        title: titleFrom(path, body, frontmatter),
        body,
        frontmatter,
        tags: [...tags],
        aliases,
        rawLinks: parseLinks(body + '\n' + frontmatter),
      };
    }));

    const lookup = new Map();
    rawNotes.forEach(note => {
      const keys = [
        note.path,
        withoutMd(note.path),
        basename(note.path),
        withoutMd(basename(note.path)),
        note.title,
        ...note.aliases,
      ];
      keys.forEach(key => {
        const normalized = keyOf(key);
        if (normalized && !lookup.has(normalized)) lookup.set(normalized, note.id);
      });
    });

    rawNotes.forEach(note => {
      note.links = [...new Set(note.rawLinks
        .map(link => resolveLink(link, note.path, lookup))
        .filter(id => id && id !== note.id))];
    });

    const degree = placeThoughts(rawNotes);
    const importedAt = Date.now();

    const thoughts = rawNotes.map(note => {
      const d = degree.get(note.id) || 0;
      const state = chooseStage(note, d);
      const vigor = clamp01(0.25 + Math.min(note.body.length / 3000, 0.38) + Math.min(d / 18, 0.37));
      return {
        id: note.id,
        title: note.title,
        content: note.body.trim(),
        createdAt: importedAt,
        position: note.position,
        state,
        brightness: 0.9,
        vigor,
        size: sizeForStage(state, vigor),
        color: hashColor(note.folder || note.tags[0] || note.title),
        tags: note.tags.slice(0, 12),
        links: note.links,
        source: {
          type: 'obsidian',
          vault: vaultName,
          path: note.path,
        },
        interactionCount: 0,
        visits: 0,
        lastInteraction: importedAt,
      };
    });

    const linkCount = thoughts.reduce((sum, thought) => sum + (thought.links?.length || 0), 0);
    return {
      accountName: `Obsidian: ${vaultName}`,
      thoughts,
      summary: {
        vaultName,
        noteCount: thoughts.length,
        linkCount,
        tagCount: new Set(thoughts.flatMap(thought => thought.tags || [])).size,
      },
    };
  }

  window.cosmicMindObsidianImport = importObsidianFiles;
})();
