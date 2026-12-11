/**
 * Standalone replacement for the `window.storage` API that was available
 * inside the Claude.ai artifact sandbox. The game's save/load code was
 * written against that API (get/set/delete/list, all async, `get` throws
 * when a key doesn't exist), so instead of touching every call site we
 * provide a drop-in implementation backed by the browser's localStorage
 * and install it as `window.storage` on startup (see main.jsx).
 *
 * This changes nothing about how the game behaves — only how the save
 * data is physically persisted, which is required for the project to run
 * as a normal standalone web app outside Claude.ai.
 */

const INDEX_KEY = "__mbman_storage_index__";

/* Las partidas se guardan comprimidas (gzip del propio navegador, en
   base64 y con el prefijo "gz1:"): ocupan unas 7 veces menos, y el
   navegador solo deja unos 5 MB por web para los tres huecos. Las
   partidas antiguas, sin comprimir, se siguen leyendo igual. */
const GZ_PREFIX = "gz1:";
const canCompress = () => typeof CompressionStream !== "undefined" && typeof DecompressionStream !== "undefined";

function bytesToBase64(bytes) {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  return btoa(bin);
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function compress(text) {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
  const buf = await new Response(stream).arrayBuffer();
  return GZ_PREFIX + bytesToBase64(new Uint8Array(buf));
}

async function decompress(stored) {
  const bytes = base64ToBytes(stored.slice(GZ_PREFIX.length));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).text();
}

function readIndex() {
  try {
    const raw = window.localStorage.getItem(INDEX_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeIndex(keys) {
  window.localStorage.setItem(INDEX_KEY, JSON.stringify(keys));
}

function addToIndex(key) {
  const keys = readIndex();
  if (!keys.includes(key)) {
    keys.push(key);
    writeIndex(keys);
  }
}

function removeFromIndex(key) {
  writeIndex(readIndex().filter((k) => k !== key));
}

export const localStorageDriver = {
  async get(key) {
    const raw = window.localStorage.getItem(key);
    if (raw === null || raw === undefined) {
      throw new Error(`No value stored for key "${key}"`);
    }
    const value = raw.startsWith(GZ_PREFIX) ? await decompress(raw) : raw;
    return { key, value };
  },

  async set(key, value) {
    const stored = canCompress() && value.length > 4096 ? await compress(value) : value;
    window.localStorage.setItem(key, stored);
    addToIndex(key);
    return { key, value };
  },

  async delete(key) {
    const existed = window.localStorage.getItem(key) !== null;
    window.localStorage.removeItem(key);
    removeFromIndex(key);
    return { key, deleted: existed };
  },

  async list(prefix) {
    const keys = readIndex().filter((k) => !prefix || k.startsWith(prefix));
    return { keys };
  },
};

/* ---------------------------------------------------------------------
   IndexedDB: el mismo API, pero en el almacén del navegador pensado para
   datos grandes. localStorage solo deja ~5 MB por web para los tres
   huecos, y una partida de 13 temporadas ocupa ~1,5 MB comprimida: tres
   partidas largas no cabían. IndexedDB permite cientos de MB.

   Al arrancar se pasan solas las partidas que hubiera en localStorage
   (y se borran de allí). Si el navegador no tiene IndexedDB o no deja
   abrirlo (algunos modos privados), se sigue usando localStorage.
   --------------------------------------------------------------------- */
const IDB_NAME = "mbman";
const IDB_STORE = "kv";

function idbRequest(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function openIdb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") { reject(new Error("IndexedDB no disponible")); return; }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(IDB_STORE)) req.result.createObjectStore(IDB_STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("IndexedDB bloqueada"));
  });
}

async function idbTx(db, mode, fn) {
  const tx = db.transaction(IDB_STORE, mode);
  const out = await fn(tx.objectStore(IDB_STORE));
  await new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error("Transacción cancelada"));
  });
  return out;
}

/* Pasa a IndexedDB lo que haya en localStorage (lo de una versión
   anterior del juego) y lo borra de allí para liberar espacio. Lo que
   esté en localStorage es siempre más nuevo: tras pasarlo se borra. */
// (además de las apuntadas en el índice, las claves del juego por su
// nombre: huecos y mánagers, por si el índice se perdió)
const GAME_KEY_RE = /^mbman-(slot-\d+|managers)$/;
function legacyKeys() {
  const keys = new Set(readIndex());
  for (let i = 0; i < window.localStorage.length; i++) {
    const k = window.localStorage.key(i);
    if (k && GAME_KEY_RE.test(k)) keys.add(k);
  }
  return [...keys].filter((k) => window.localStorage.getItem(k) !== null);
}

async function migrateFromLocalStorage(db) {
  const keys = legacyKeys();
  for (const key of keys) {
    const stored = window.localStorage.getItem(key);
    await idbTx(db, "readwrite", (st) => idbRequest(st.put(stored, key)));
    window.localStorage.removeItem(key);
  }
  if (keys.length) writeIndex(readIndex().filter((k) => !keys.includes(k)));
}

function makeIndexedDbDriver(dbPromise) {
  return {
    async get(key) {
      const db = await dbPromise;
      const raw = await idbTx(db, "readonly", (st) => idbRequest(st.get(key)));
      if (raw === null || raw === undefined) throw new Error(`No value stored for key "${key}"`);
      const value = typeof raw === "string" && raw.startsWith(GZ_PREFIX) ? await decompress(raw) : raw;
      return { key, value };
    },
    async set(key, value) {
      const db = await dbPromise;
      const stored = canCompress() && value.length > 4096 ? await compress(value) : value;
      await idbTx(db, "readwrite", (st) => idbRequest(st.put(stored, key)));
      return { key, value };
    },
    async delete(key) {
      const db = await dbPromise;
      const existed = (await idbTx(db, "readonly", (st) => idbRequest(st.count(key)))) > 0;
      await idbTx(db, "readwrite", (st) => idbRequest(st.delete(key)));
      return { key, deleted: existed };
    },
    async list(prefix) {
      const db = await dbPromise;
      const keys = (await idbTx(db, "readonly", (st) => idbRequest(st.getAllKeys()))).map(String);
      return { keys: keys.filter((k) => !prefix || k.startsWith(prefix)) };
    },
  };
}

/* Elige el almacén al primer uso: IndexedDB (migrando lo de localStorage)
   o, si falla, localStorage como siempre. */
function makeAutoDriver() {
  let chosen = null;
  const pick = () => {
    if (!chosen) {
      chosen = openIdb()
        .then(async (db) => { await migrateFromLocalStorage(db); return makeIndexedDbDriver(Promise.resolve(db)); })
        .catch(() => localStorageDriver);
    }
    return chosen;
  };
  return {
    async get(key) { return (await pick()).get(key); },
    async set(key, value) { return (await pick()).set(key, value); },
    async delete(key) { return (await pick()).delete(key); },
    async list(prefix) { return (await pick()).list(prefix); },
  };
}

/* Exportar / importar un hueco: el archivo es la partida tal cual, en el
   mismo formato comprimido que se guarda ("gz1:" + base64 del gzip), con
   una cabecera para reconocerlo. */
const EXPORT_HEADER = "MBMAN-SAVE-1\n";

export async function exportSaveText(value) {
  const body = canCompress() ? await compress(value) : value;
  return EXPORT_HEADER + body;
}

/** Lee el texto de un archivo exportado y devuelve la partida (JSON en
 * texto). Lanza un error si el archivo no es una partida. */
export async function importSaveText(text) {
  const trimmed = String(text || "").trim();
  const body = trimmed.startsWith(EXPORT_HEADER.trim()) ? trimmed.slice(EXPORT_HEADER.trim().length).trim() : trimmed;
  const json = body.startsWith(GZ_PREFIX) ? await decompress(body) : body;
  const parsed = JSON.parse(json);
  if (!parsed || typeof parsed !== "object" || !parsed.playerTeam) throw new Error("No es una partida de Motorbike Manager");
  return json;
}

/** Installs the storage driver as `window.storage` unless something else
 * has already provided one (e.g. still running inside a Claude.ai
 * artifact preview). Call this once, before the app renders. */
export function installStorageDriver() {
  if (typeof window === "undefined") return;
  if (!window.storage) {
    window.storage = makeAutoDriver();
  }
}
