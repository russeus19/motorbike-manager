import { createElement, Fragment } from "react";
import { EN } from "./en.js";

/**
 * Idiomas del juego. El castellano es el idioma "fuente": cada texto se
 * escribe en el código tal cual, en castellano, y esa misma frase es la
 * clave del diccionario inglés (en.js). Si una frase no tiene
 * traducción, se muestra en castellano en vez de romper nada.
 *
 * Los huecos variables van como {0}, {1}… en el orden de los
 * argumentos: tx("Nivel {0}", nivel).
 *
 * El idioma se lee UNA vez al cargar el juego (también lo usan listas
 * de datos que se construyen al importar los módulos), así que cambiar
 * de idioma recarga la página. Si hay una partida en curso, se guarda
 * antes una copia temporal en sessionStorage y se reabre al volver.
 */

const STORAGE_KEY = "mbman-language";
const RESUME_KEY = "mbman-language-resume";

export const LANGUAGES = [
  { code: "es", label: "Español" },
  { code: "en", label: "English" },
];

const DICTIONARIES = { en: EN };

function readStoredLanguage() {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    return LANGUAGES.some((l) => l.code === v) ? v : "es";
  } catch (e) {
    return "es";
  }
}

const currentLanguage = typeof window !== "undefined" ? readStoredLanguage() : "es";
if (typeof document !== "undefined") document.documentElement.lang = currentLanguage;

export function getLanguage() {
  return currentLanguage;
}

function lookup(key) {
  const dict = DICTIONARIES[currentLanguage];
  const hit = dict ? dict[key] : undefined;
  return hit != null ? hit : key;
}

/** Traduce un texto. Devuelve siempre una cadena. */
export function tx(key, ...args) {
  if (key == null) return key;
  const s = lookup(key);
  if (!args.length) return s;
  return s.replace(/\{(\d+)\}/g, (m, i) => (Number(i) < args.length ? String(args[Number(i)]) : m));
}

/** Siempre en inglés, sea cual sea el idioma: para el grafismo de
 * retransmisión (torre de tiempos, rótulos), que en la tele va en inglés. */
export function txEn(key, ...args) {
  if (key == null) return key;
  const hit = EN[key];
  const s = hit != null ? hit : key;
  if (!args.length) return s;
  return s.replace(/\{(\d+)\}/g, (m, i) => (Number(i) < args.length ? String(args[Number(i)]) : m));
}

/** Igual que tx, pero para texto dentro de JSX: si algún hueco es un
 * elemento de React, devuelve una lista de fragmentos en vez de
 * convertirlo en "[object Object]". */
export function txj(key, ...args) {
  if (args.every((a) => a == null || typeof a !== "object")) {
    return tx(key, ...args.map((a) => (a == null || a === false ? "" : a)));
  }
  const parts = lookup(key).split(/(\{\d+\})/);
  return parts.map((p, idx) => {
    const m = p.match(/^\{(\d+)\}$/);
    const value = m && Number(m[1]) < args.length ? args[Number(m[1])] : p;
    return createElement(Fragment, { key: idx }, value === false ? null : value);
  });
}

/** Cambia el idioma y recarga. `resume` (opcional) es la partida en
 * curso, con el mismo formato que un guardado, para reabrirla tal cual. */
// La partida abierta se guarda con el almacén del juego (IndexedDB,
// comprimida): antes iba sin comprimir a sessionStorage, que solo deja
// ~5 MB, y una partida larga (~10 MB) no cabía: al recargar se perdía lo
// que no estuviera guardado.
export async function setLanguage(code, resume) {
  if (code === currentLanguage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, code);
  } catch (e) {
    /* sin almacenamiento: el cambio solo durará esta sesión */
  }
  if (resume) {
    try {
      await window.storage?.set(RESUME_KEY, JSON.stringify(resume));
    } catch (e) {
      try { window.sessionStorage.setItem(RESUME_KEY, JSON.stringify(resume)); } catch (e2) { /* sin sitio */ }
    }
  }
  window.location.reload();
}

/** Recupera (y borra) la partida guardada temporalmente al cambiar de idioma. */
export async function takeLanguageResume() {
  try {
    const raw = window.sessionStorage.getItem(RESUME_KEY);
    if (raw) {
      window.sessionStorage.removeItem(RESUME_KEY);
      return JSON.parse(raw);
    }
  } catch (e) { /* nada en sessionStorage */ }
  try {
    const res = await window.storage?.get(RESUME_KEY);
    if (!res?.value) return null;
    await window.storage.delete(RESUME_KEY);
    return JSON.parse(res.value);
  } catch (e) {
    return null;
  }
}

/** Posición ordinal: "3º" en castellano, "3rd" en inglés. */
export function ordinal(n) {
  if (n == null || n === "") return n;
  if (currentLanguage !== "en") return `${n}º`;
  const v = Math.abs(Number(n)) % 100;
  const suffix = v >= 11 && v <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[v % 10] || "th");
  return `${n}${suffix}`;
}

/** Nombre completo de un GP ("Gran Premio de X — Circuito"): traduce la
 * parte del Gran Premio y deja tal cual el nombre del circuito. */
export function tGp(full) {
  if (!full) return full;
  const [gp, ...rest] = String(full).split("—");
  const name = tx(gp.trim());
  return rest.length ? `${name} — ${rest.join("—").trim()}` : name;
}
