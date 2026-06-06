// CosmicMind local backend
// Browser-native persistence: IndexedDB for local profiles, with localStorage
// as a narrow fallback for older/private browser contexts.
(function () {
  const DB_NAME = 'cosmicmind_local_backend';
  const DB_VERSION = 1;
  const ACCOUNT_STORE = 'accounts';
  const GALAXY_STORE = 'galaxies';
  const ACTIVE_ACCOUNT_KEY = 'cosmicmind_active_account_v1';
  const LEGACY_STORAGE_KEY = 'cosmicmind_v2';

  let dbPromise = null;

  const now = () => Date.now();
  const clone = value => JSON.parse(JSON.stringify(value ?? null));
  const cleanName = name => {
    const trimmed = String(name || '').trim().replace(/\s+/g, ' ');
    return trimmed ? trimmed.slice(0, 56) : 'Local Galaxy';
  };
  const slugify = value => cleanName(value).toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36) || 'galaxy';
  const id = () => {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();
    return 'acct-' + Math.random().toString(16).slice(2) + '-' + Date.now().toString(16);
  };

  function readLegacyThoughts() {
    try {
      const raw = window.localStorage?.getItem(LEGACY_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function setActiveAccount(accountId) {
    try {
      window.localStorage?.setItem(ACTIVE_ACCOUNT_KEY, accountId);
    } catch (_) {}
  }

  function getActiveAccount() {
    try {
      return window.localStorage?.getItem(ACTIVE_ACCOUNT_KEY);
    } catch (_) {
      return null;
    }
  }

  function openDb() {
    if (!('indexedDB' in window)) {
      return Promise.reject(new Error('IndexedDB is not available in this browser.'));
    }
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(ACCOUNT_STORE)) {
          const accounts = db.createObjectStore(ACCOUNT_STORE, { keyPath: 'id' });
          accounts.createIndex('lastOpenedAt', 'lastOpenedAt');
        }
        if (!db.objectStoreNames.contains(GALAXY_STORE)) {
          db.createObjectStore(GALAXY_STORE, { keyPath: 'accountId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Could not open CosmicMind local database.'));
      req.onblocked = () => reject(new Error('CosmicMind local database is blocked by another tab.'));
    });
    return dbPromise;
  }

  async function storeRequest(storeName, mode, run) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      const req = run(store);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || tx.error);
    });
  }

  const getAllAccounts = () => storeRequest(ACCOUNT_STORE, 'readonly', store => store.getAll());
  const getAccount = accountId => storeRequest(ACCOUNT_STORE, 'readonly', store => store.get(accountId));
  const putAccount = account => storeRequest(ACCOUNT_STORE, 'readwrite', store => store.put(account));
  const getGalaxyRecord = accountId => storeRequest(GALAXY_STORE, 'readonly', store => store.get(accountId));
  const putGalaxyRecord = record => storeRequest(GALAXY_STORE, 'readwrite', store => store.put(record));

  function makeAccount(name, options = {}) {
    const createdAt = now();
    return {
      id: id(),
      name: cleanName(name),
      createdAt,
      updatedAt: createdAt,
      lastOpenedAt: createdAt,
      seedDemoOnFirstLoad: !!options.seedDemoOnFirstLoad,
    };
  }

  async function makeSession(account, thoughts) {
    const accounts = await getAllAccounts();
    const sorted = accounts.sort((a, b) => (b.lastOpenedAt || 0) - (a.lastOpenedAt || 0));
    return {
      mode: 'indexedDB',
      account: clone(account),
      accounts: clone(sorted),
      thoughts: clone(thoughts || []),
    };
  }

  async function sessionFor(accountId) {
    const account = await getAccount(accountId);
    if (!account) throw new Error('Local account was not found.');
    account.lastOpenedAt = now();
    await putAccount(account);
    setActiveAccount(account.id);
    const galaxy = await getGalaxyRecord(account.id);
    return makeSession(account, galaxy?.thoughts || []);
  }

  async function ensureIndexedDbSession() {
    let accounts = await getAllAccounts();
    if (accounts.length === 0) {
      const thoughts = readLegacyThoughts();
      const account = makeAccount('My Galaxy', { seedDemoOnFirstLoad: thoughts.length === 0 });
      await putAccount(account);
      await putGalaxyRecord({
        accountId: account.id,
        thoughts,
        createdAt: account.createdAt,
        updatedAt: account.updatedAt,
        schemaVersion: 1,
      });
      setActiveAccount(account.id);
      return makeSession(account, thoughts);
    }

    const activeId = getActiveAccount();
    const active = accounts.find(account => account.id === activeId)
      || accounts.sort((a, b) => (b.lastOpenedAt || 0) - (a.lastOpenedAt || 0))[0];
    return sessionFor(active.id);
  }

  async function init() {
    try {
      return await ensureIndexedDbSession();
    } catch (error) {
      console.warn('[CosmicMind] IndexedDB unavailable; using localStorage fallback.', error);
      return fallback.init();
    }
  }

  async function createAccount(name) {
    const account = makeAccount(name);
    await putAccount(account);
    await putGalaxyRecord({
      accountId: account.id,
      thoughts: [],
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
      schemaVersion: 1,
    });
    return sessionFor(account.id);
  }

  async function createAccountFromThoughts(name, thoughts) {
    const account = makeAccount(name);
    const updatedAt = now();
    account.updatedAt = updatedAt;
    account.seedDemoOnFirstLoad = false;
    await putAccount(account);
    await putGalaxyRecord({
      accountId: account.id,
      thoughts: clone(thoughts || []),
      createdAt: account.createdAt,
      updatedAt,
      schemaVersion: 1,
    });
    return sessionFor(account.id);
  }

  async function signIn(accountId) {
    return sessionFor(accountId);
  }

  async function saveGalaxy(thoughts) {
    const activeId = getActiveAccount();
    if (!activeId) throw new Error('No active local account.');
    const account = await getAccount(activeId);
    if (!account) throw new Error('Active local account was not found.');
    const updatedAt = now();
    account.updatedAt = updatedAt;
    account.seedDemoOnFirstLoad = false;
    await putAccount(account);
    await putGalaxyRecord({
      accountId: activeId,
      thoughts: clone(thoughts || []),
      updatedAt,
      schemaVersion: 1,
    });
    try {
      window.localStorage?.setItem(LEGACY_STORAGE_KEY, JSON.stringify(thoughts || []));
    } catch (_) {}
    return { updatedAt, thoughtCount: (thoughts || []).length };
  }

  async function exportBackup() {
    const activeId = getActiveAccount();
    const account = activeId ? await getAccount(activeId) : null;
    if (!account) throw new Error('No active local account to export.');
    const galaxy = await getGalaxyRecord(account.id);
    const stamp = new Date().toISOString();
    const backup = {
      app: 'CosmicMind',
      backupVersion: 1,
      exportedAt: stamp,
      account: {
        name: account.name,
        createdAt: account.createdAt,
        updatedAt: account.updatedAt,
      },
      galaxy: {
        thoughts: clone(galaxy?.thoughts || []),
      },
    };
    return {
      filename: `cosmicmind-${slugify(account.name)}-${stamp.slice(0, 10)}.json`,
      text: JSON.stringify(backup, null, 2),
    };
  }

  async function importBackup(text) {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (_) {
      throw new Error('Backup file is not valid JSON.');
    }

    const thoughts = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.galaxy?.thoughts)
        ? parsed.galaxy.thoughts
        : Array.isArray(parsed?.thoughts)
          ? parsed.thoughts
          : null;

    if (!thoughts) throw new Error('Backup does not contain a CosmicMind galaxy.');

    const baseName = parsed?.account?.name || parsed?.profile?.name || 'Imported Galaxy';
    const account = makeAccount(`${baseName} Import`);
    account.updatedAt = parsed?.account?.updatedAt || account.updatedAt;
    await putAccount(account);
    await putGalaxyRecord({
      accountId: account.id,
      thoughts: clone(thoughts),
      createdAt: account.createdAt,
      updatedAt: now(),
      schemaVersion: 1,
    });
    return sessionFor(account.id);
  }

  const fallback = {
    account: {
      id: 'local-storage',
      name: 'Local Galaxy',
      createdAt: now(),
      updatedAt: now(),
      lastOpenedAt: now(),
      fallback: true,
    },
    async init() {
      const thoughts = readLegacyThoughts();
      return {
        mode: 'localStorage',
        account: clone(this.account),
        accounts: [clone(this.account)],
        thoughts,
      };
    },
    async createAccount() {
      throw new Error('Local accounts need IndexedDB. This browser only allowed localStorage.');
    },
    async createAccountFromThoughts() {
      throw new Error('Obsidian imports need IndexedDB. This browser only allowed localStorage.');
    },
    async signIn() {
      return this.init();
    },
    async saveGalaxy(thoughts) {
      window.localStorage?.setItem(LEGACY_STORAGE_KEY, JSON.stringify(thoughts || []));
      this.account.updatedAt = now();
      return { updatedAt: this.account.updatedAt, thoughtCount: (thoughts || []).length };
    },
    async exportBackup() {
      const stamp = new Date().toISOString();
      const thoughts = readLegacyThoughts();
      return {
        filename: `cosmicmind-local-galaxy-${stamp.slice(0, 10)}.json`,
        text: JSON.stringify({
          app: 'CosmicMind',
          backupVersion: 1,
          exportedAt: stamp,
          account: { name: this.account.name },
          galaxy: { thoughts },
        }, null, 2),
      };
    },
    async importBackup(text) {
      const parsed = JSON.parse(text);
      const thoughts = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.galaxy?.thoughts)
          ? parsed.galaxy.thoughts
          : parsed?.thoughts;
      if (!Array.isArray(thoughts)) throw new Error('Backup does not contain a CosmicMind galaxy.');
      await this.saveGalaxy(thoughts);
      return this.init();
    },
  };

  window.cosmicMindLocalBackend = {
    init,
    createAccount,
    createAccountFromThoughts,
    signIn,
    saveGalaxy,
    exportBackup,
    importBackup,
  };
})();
