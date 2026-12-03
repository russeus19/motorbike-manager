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

/** Installs the localStorage-backed driver as `window.storage` unless
 * something else has already provided one (e.g. still running inside a
 * Claude.ai artifact preview). Call this once, before the app renders. */
export function installStorageDriver() {
  if (typeof window === "undefined") return;
  if (!window.storage) {
    window.storage = localStorageDriver;
  }
}
