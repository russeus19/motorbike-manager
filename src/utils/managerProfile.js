/* ---------------------------------------------------------------------
   Perfil de mánager

   El jugador crea su mánager antes de empezar (carrera o partida
   rápida): nombre, nacionalidad, edad, cara y seis atributos de 0 a 99
   (la misma escala que pilotos y técnicos).
   La trayectoria elegida da la base y se reparten unos puntos libres.

   Los perfiles se guardan aparte de las partidas (clave
   `mbman-managers`) para reutilizarlos, y acumulan un palmarés de todas
   las partidas jugadas con ellos. Los atributos crecen con la
   experiencia: al final de cada temporada, según lo que se haya hecho
   (proyectos, charlas, ruedas de prensa, fichajes, informes...).

   Efectos en el juego (50 = neutro; modestos a propósito):
   - Técnico: coste y riesgo de los proyectos de I+D.
   - Economía: gastos de funcionamiento por GP.
   - Talento: precisión de los informes de ojeo.
   - Liderazgo: efecto de las charlas con los pilotos.
   - Comunicación: efecto de las ruedas de prensa.
   - Negociación: lo que pide el personal y lo que convence a un piloto.
   --------------------------------------------------------------------- */

import { getLanguage, tx } from "../i18n/index.js";
import { REGEN_FACE_REGION_BY_NAT, STAFF_FACE_REGION, STAFF_REGEN_FACES } from "../data/regenFaceRegions.js";

export const MANAGER_ATTRS = ["liderazgo", "negociacion", "tecnico", "economia", "talento", "comunicacion"];
export const ATTR_MIN = 0;
export const ATTR_MAX = 99;
export const ATTR_NEUTRAL = 50;
export const FREE_POINTS = 50;
/** Tope de cada atributo al crear el perfil: lo demás se gana jugando. */
export const CREATION_CAP = 80;
export const MANAGER_MIN_AGE = 25;
export const MANAGER_MAX_AGE = 70;

export function managerAttrLabel(key) {
  return {
    liderazgo: tx("Liderazgo"),
    negociacion: tx("Negociación"),
    tecnico: tx("Conocimiento técnico"),
    economia: tx("Gestión económica"),
    talento: tx("Ojo para el talento"),
    comunicacion: tx("Comunicación"),
  }[key] || key;
}

export function managerAttrHint(key) {
  return {
    liderazgo: tx("Lo que calan tus charlas con los pilotos."),
    negociacion: tx("Lo que pide el personal y lo que convence a un piloto."),
    tecnico: tx("Coste y riesgo de los proyectos de I+D."),
    economia: tx("Gastos de funcionamiento de cada GP."),
    talento: tx("Precisión de los informes de ojeo."),
    comunicacion: tx("Cómo sientan tus respuestas en rueda de prensa."),
  }[key] || "";
}

/** Trayectorias: cada una suma 280 puntos de base. */
export const MANAGER_BACKGROUNDS = {
  exPiloto: { attrs: { liderazgo: 62, negociacion: 36, tecnico: 55, economia: 26, talento: 54, comunicacion: 47 } },
  ingeniero: { attrs: { liderazgo: 40, negociacion: 31, tecnico: 76, economia: 49, talento: 44, comunicacion: 40 } },
  empresario: { attrs: { liderazgo: 46, negociacion: 66, tecnico: 30, economia: 74, talento: 29, comunicacion: 35 } },
  periodista: { attrs: { liderazgo: 49, negociacion: 51, tecnico: 27, economia: 35, talento: 44, comunicacion: 74 } },
  ojeador: { attrs: { liderazgo: 41, negociacion: 48, tecnico: 36, economia: 35, talento: 76, comunicacion: 44 } },
};
export const MANAGER_BACKGROUND_KEYS = Object.keys(MANAGER_BACKGROUNDS);

export function backgroundLabel(key) {
  return {
    exPiloto: tx("Ex piloto"),
    ingeniero: tx("Ingeniero"),
    empresario: tx("Empresario"),
    periodista: tx("Periodista"),
    ojeador: tx("Ojeador"),
  }[key] || key;
}

export function backgroundBlurb(key) {
  return {
    exPiloto: tx("Corriste en el Mundial. Los pilotos te escuchan y sabes ver a quién le sobra talento, pero las cuentas no son lo tuyo."),
    ingeniero: tx("Vienes del box. Entiendes la moto mejor que nadie y gastas con cabeza, aunque te cuesta manejar el vestuario."),
    empresario: tx("Has dirigido empresas. Cierras buenos acuerdos y cuadras presupuestos; de motos, aprendes sobre la marcha."),
    periodista: tx("Has contado el campeonato desde dentro. Dominas los micrófonos y conoces a todo el paddock."),
    ojeador: tx("Has recorrido circuitos buscando promesas. Detectas talento antes que nadie."),
  }[key] || "";
}

/** Nacionalidades elegibles (bandera emoji, como en el resto del juego). */
export const MANAGER_NATIONS = [
  ["🇪🇸", "España"], ["🇮🇹", "Italia"], ["🇫🇷", "Francia"], ["🇬🇧", "Reino Unido"], ["🇩🇪", "Alemania"],
  ["🇵🇹", "Portugal"], ["🇳🇱", "Países Bajos"], ["🇧🇪", "Bélgica"], ["🇨🇭", "Suiza"], ["🇦🇹", "Austria"],
  ["🇨🇿", "Chequia"], ["🇫🇮", "Finlandia"], ["🇮🇪", "Irlanda"], ["🇦🇩", "Andorra"], ["🇸🇲", "San Marino"],
  ["🇯🇵", "Japón"], ["🇦🇺", "Australia"], ["🇺🇸", "Estados Unidos"], ["🇦🇷", "Argentina"], ["🇧🇷", "Brasil"],
  ["🇲🇽", "México"], ["🇨🇴", "Colombia"], ["🇨🇱", "Chile"], ["🇮🇩", "Indonesia"], ["🇹🇭", "Tailandia"],
  ["🇲🇾", "Malasia"], ["🇿🇦", "Sudáfrica"], ["🇹🇷", "Turquía"],
];

export function nationLabel(nat) {
  const row = MANAGER_NATIONS.find(([e]) => e === nat);
  return row ? tx(row[1]) : "";
}

/** Nacionalidades por orden alfabético en el idioma del juego. */
export function sortedManagerNations() {
  const lang = getLanguage() === "en" ? "en" : "es";
  return [...MANAGER_NATIONS].sort((a, b) => tx(a[1]).localeCompare(tx(b[1]), lang, { sensitivity: "base" }));
}

/** Galería de caras: las genéricas del personal (public/assets/staff/regen),
 * por región. Antes solo se ofrecían las de Europa occidental, se eligiera
 * la nacionalidad que se eligiera. */
export const MANAGER_FACE_BANDS = ["joven", "medio", "veterano"];
/** Regiones con caras (en el orden en que se ofrecen) */
export const MANAGER_FACE_REGIONS = Object.keys(STAFF_REGEN_FACES).filter((r) => MANAGER_FACE_BANDS.some((b) => STAFF_REGEN_FACES[r][b] > 0));
export function faceRegionLabel(region) {
  return { europa_occidental: tx("Europa occidental"), europa_central: tx("Europa central y del norte"), latinoamerica: tx("Latinoamérica"), asia_oriental: tx("Asia") }[region] || region;
}
/** Región de caras que corresponde a una nacionalidad, o null si aún no hay
 * caras de su región (se ofrecen entonces todas). */
export function managerFaceRegionForNat(nat) {
  const region = STAFF_FACE_REGION[REGEN_FACE_REGION_BY_NAT[nat]] || null;
  return region && MANAGER_FACE_REGIONS.includes(region) ? region : null;
}
export function managerFaces(band, region = "europa_occidental") {
  const n = STAFF_REGEN_FACES[region]?.[band] || 0;
  return Array.from({ length: n }, (_, i) => `/assets/staff/regen/${region}/${band}/${i + 1}.png`);
}
/** Región y tramo de edad de una cara ya elegida */
export function managerFaceInfo(photo) {
  const m = /\/assets\/staff\/regen\/([^/]+)\/([^/]+)\//.exec(photo || "");
  return m ? { region: m[1], band: m[2] } : null;
}
export function faceBandForAge(age) {
  return age < 45 ? "joven" : age < 55 ? "medio" : "veterano";
}
export function faceBandLabel(band) {
  return { joven: tx("Joven"), medio: tx("Mediana edad"), veterano: tx("Veterano") }[band] || band;
}

/* ---------------- Efectos en el juego ---------------- */

/** -1 … +1 según el atributo (50 = 0). Sin perfil, neutro. */
export function managerMod(attrs, key) {
  const v = attrs?.[key];
  if (typeof v !== "number") return 0;
  return (Math.max(ATTR_MIN, Math.min(ATTR_MAX, v)) - ATTR_NEUTRAL) / ATTR_NEUTRAL;
}

/** Coste de un proyecto de I+D (×). */
export const managerProjectCostFactor = (attrs) => 1 - 0.1 * managerMod(attrs, "tecnico");
/** Riesgo de un proyecto de I+D (suma a la probabilidad de fallo). */
export const managerProjectRiskDelta = (attrs) => -0.03 * managerMod(attrs, "tecnico");
/** Gastos de funcionamiento por GP (×). */
export const managerRunningCostFactor = (attrs) => 1 - 0.1 * managerMod(attrs, "economia");
/** Lo que pide el personal al negociar contigo (×). */
export const managerStaffAskFactor = (attrs) => 1 - 0.08 * managerMod(attrs, "negociacion");
/** Lo que convence a un piloto tu oferta (suma a la puntuación). */
export const managerRiderOfferBonus = (attrs) => 0.04 * managerMod(attrs, "negociacion");
/** Ojo de ojeo del informe (puntos sobre 100). */
export const managerScoutEyeBonus = (attrs) => 6 * managerMod(attrs, "talento");

/** Ajusta una variación de moral: lo bueno pesa más y lo malo menos con
 * buen atributo (liderazgo en charlas, comunicación en prensa). */
export function scaleMoraleDelta(delta, attrs, key) {
  const m = managerMod(attrs, key);
  if (!m || !delta) return delta;
  return Math.round(delta > 0 ? delta * (1 + 0.3 * m) : delta * (1 - 0.25 * m));
}

/* ---------------- Perfiles ---------------- */

export function emptyPalmares() {
  return { games: 0, seasons: 0, riderTitles: 0, teamTitles: 0, wins: 0, podiums: 0, bestPosition: null, teams: [] };
}

export function createManagerProfile({ name, nat, age, photo, background, attrs }) {
  return {
    id: `mgr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim(),
    nat,
    age,
    photo,
    background,
    attrs: { ...attrs },
    // Con lo que empieza cada partida: la ficha es una plantilla y cada
    // partida arranca de cero (la edad y los atributos crecen dentro de ella)
    startAge: age,
    startAttrs: { ...attrs },
    xp: Object.fromEntries(MANAGER_ATTRS.map((k) => [k, 0])),
    palmares: emptyPalmares(),
    createdAt: Date.now(),
  };
}

const STORAGE_KEY = "mbman-managers";

/** Perfiles de la primera versión (atributos de 1 a 20) → escala 0–99. */
export function normalizeManager(m) {
  if (!m?.attrs) return m;
  const vals = MANAGER_ATTRS.map((k) => m.attrs[k]).filter((v) => typeof v === "number");
  if (!vals.length || Math.max(...vals) > 20) return m;
  return {
    ...m,
    attrs: Object.fromEntries(MANAGER_ATTRS.map((k) => [k, Math.min(ATTR_MAX, (m.attrs[k] ?? 10) * 5)])),
    xp: Object.fromEntries(MANAGER_ATTRS.map((k) => [k, 0])),
  };
}

export async function loadManagerProfiles() {
  try {
    const r = await window.storage?.get(STORAGE_KEY);
    const list = r?.value ? JSON.parse(r.value) : [];
    return Array.isArray(list) ? list.map(normalizeManager) : [];
  } catch {
    return [];
  }
}

async function writeProfiles(list) {
  try {
    await window.storage?.set(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export async function saveManagerProfile(profile) {
  const list = await loadManagerProfiles();
  const i = list.findIndex((p) => p.id === profile.id);
  const next = i >= 0 ? list.map((p) => (p.id === profile.id ? profile : p)) : [...list, profile];
  await writeProfiles(next);
  return next;
}

export async function deleteManagerProfile(id) {
  const list = (await loadManagerProfiles()).filter((p) => p.id !== id);
  await writeProfiles(list);
  return list;
}

/** El mánager con el que empieza una partida nueva: la edad y los
 * atributos de su ficha, sin experiencia y con el palmarés a cero (el de
 * todas sus partidas se queda en la ficha). Las fichas anteriores a esto
 * no guardaban con qué se crearon: empiezan con lo que tienen ahora. */
export function managerSnapshot(profile) {
  return {
    id: profile.id, name: profile.name, nat: profile.nat, age: profile.startAge ?? profile.age, photo: profile.photo,
    background: profile.background, attrs: { ...(profile.startAttrs || profile.attrs) },
    xp: Object.fromEntries(MANAGER_ATTRS.map((k) => [k, 0])),
    palmares: emptyPalmares(),
    activity: {},
  };
}

/** Anota algo que hace el mánager durante la temporada (da experiencia). */
export function bumpManagerActivity(g, key, n = 1) {
  if (!g?.manager) return g;
  const activity = { ...(g.manager.activity || {}), [key]: (g.manager.activity?.[key] || 0) + n };
  return { ...g, manager: { ...g.manager, activity } };
}

/* ---------------- Crecimiento y palmarés ---------------- */

/** Experiencia para subir un punto desde `v`. */
export const xpToNext = (v) => 6 + Math.floor(v / 5);

const ACTIVITY_XP = {
  tecnico: [["projects", 5]],
  negociacion: [["hires", 10], ["renewals", 5]],
  liderazgo: [["talks", 5]],
  comunicacion: [["press", 3]],
  talento: [["reports", 7.5]],
};
const ACTIVITY_CAP = 40;
const BASE_SEASON_XP = 10;

/**
 * Cierra la temporada del mánager: experiencia ganada, atributos que
 * suben, un año más y palmarés. `season`: { category, teamName,
 * teamPosition, riderTitle, teamTitle, wins, podiums, budgetUp }.
 */
export function growManagerAtSeasonEnd(manager, season) {
  if (!manager) return { manager, gains: [] };
  const act = manager.activity || {};
  const xp = { ...(manager.xp || {}) };
  const attrs = { ...manager.attrs };
  const gains = [];
  MANAGER_ATTRS.forEach((k) => {
    let earned = BASE_SEASON_XP;
    let fromActivity = 0;
    (ACTIVITY_XP[k] || []).forEach(([a, w]) => { fromActivity += (act[a] || 0) * w; });
    if (k === "economia") fromActivity += season.budgetUp ? 30 : 5;
    if (k === "liderazgo") fromActivity += (season.teamPosition && season.teamPosition <= 3 ? 15 : 0) + (season.riderTitle || season.teamTitle ? 15 : 0);
    if (k === "comunicacion" && (season.riderTitle || season.teamTitle)) fromActivity += 10;
    earned += Math.min(ACTIVITY_CAP, fromActivity);
    let total = (xp[k] || 0) + earned;
    while (attrs[k] < ATTR_MAX && total >= xpToNext(attrs[k])) {
      total -= xpToNext(attrs[k]);
      attrs[k] += 1;
      gains.push(k);
    }
    xp[k] = attrs[k] >= ATTR_MAX ? 0 : Math.round(total * 10) / 10;
  });
  const p = { ...emptyPalmares(), ...(manager.palmares || {}) };
  const teams = [...(p.teams || [])];
  const ti = teams.findIndex((t) => t.name === season.teamName && t.category === season.category);
  if (ti >= 0) teams[ti] = { ...teams[ti], seasons: teams[ti].seasons + 1 };
  else teams.push({ name: season.teamName, category: season.category, seasons: 1 });
  const palmares = {
    ...p,
    seasons: p.seasons + 1,
    riderTitles: p.riderTitles + (season.riderTitle ? 1 : 0),
    teamTitles: p.teamTitles + (season.teamTitle ? 1 : 0),
    wins: p.wins + (season.wins || 0),
    podiums: p.podiums + (season.podiums || 0),
    bestPosition: betterPosition(p.bestPosition, season.teamPosition ? { position: season.teamPosition, category: season.category } : null),
    teams,
  };
  return { manager: { ...manager, attrs, xp, age: (manager.age || 40) + 1, palmares, activity: {} }, gains };
}

// Mejor puesto por equipos: cuenta antes la categoría más alta
const CATEGORY_RANK = { motogp: 0, superbikes: 1, moto2: 2, supersport: 3, moto3: 4, sportbike: 5, worldwcr: 6, moto2ech: 6.5, moto3junior: 7, moto4ec: 8, r3cup: 7.5, stockech: 6.7 };
function betterPosition(a, b) {
  if (!b) return a;
  if (!a) return b;
  const ra = CATEGORY_RANK[a.category] ?? 9;
  const rb = CATEGORY_RANK[b.category] ?? 9;
  if (rb !== ra) return rb < ra ? b : a;
  return b.position < a.position ? b : a;
}

/** Suma al palmarés de la ficha lo de la temporada recién cerrada. La
 * edad y los atributos no se llevan: son de cada partida. */
export async function syncProfileAfterSeason(before, after) {
  if (!after?.id) return;
  const list = await loadManagerProfiles();
  const stored = list.find((p) => p.id === after.id);
  if (!stored) return;
  const sp = { ...emptyPalmares(), ...(stored.palmares || {}) };
  const bp = { ...emptyPalmares(), ...(before?.palmares || {}) };
  const ap = after.palmares;
  const add = (k) => sp[k] + Math.max(0, (ap[k] || 0) - (bp[k] || 0));
  const teams = [...sp.teams];
  (ap.teams || []).forEach((t) => {
    const prev = (bp.teams || []).find((x) => x.name === t.name && x.category === t.category)?.seasons || 0;
    const d = t.seasons - prev;
    if (d <= 0) return;
    const i = teams.findIndex((x) => x.name === t.name && x.category === t.category);
    if (i >= 0) teams[i] = { ...teams[i], seasons: teams[i].seasons + d };
    else teams.push({ ...t, seasons: d });
  });
  const next = {
    ...stored,
    palmares: {
      ...sp,
      seasons: add("seasons"), riderTitles: add("riderTitles"), teamTitles: add("teamTitles"), wins: add("wins"), podiums: add("podiums"),
      bestPosition: betterPosition(sp.bestPosition, ap.bestPosition),
      teams,
    },
  };
  await saveManagerProfile(next);
}

/** Una partida nueva con este perfil. */
export async function countNewGameForProfile(profile) {
  if (!profile?.id) return;
  const list = await loadManagerProfiles();
  const stored = list.find((p) => p.id === profile.id);
  if (!stored) return;
  const pal = { ...emptyPalmares(), ...(stored.palmares || {}) };
  await saveManagerProfile({ ...stored, palmares: { ...pal, games: pal.games + 1 } });
}

/* ---------------- Reputación en carrera (utils/managerCareer.js) ----------------
   Solo en Modo Carrera: playerTeam.managerRep. Con 40 no cambia nada;
   por debajo, empezar desde abajo se nota; por encima, abre puertas. */

/** Lo que convence a un piloto una oferta tuya (suma a la puntuación). */
export const repRiderOfferBonus = (rep) => (typeof rep !== "number" ? 0 : Math.max(-0.06, Math.min(0.09, (rep - 40) * 0.0015)));
/** Lo que te pide el personal técnico (×). */
export const repStaffAskFactor = (rep) => (typeof rep !== "number" ? 1 : Math.max(0.85, Math.min(1.15, 1 + (40 - rep) * 0.004)));
/** Atractivo para los patrocinadores (suma, escala 0–1). */
export const repSponsorAppealDelta = (rep) => (typeof rep !== "number" ? 0 : (rep - 40) * 0.003);
/** Presupuesto con el que te recibe un equipo nuevo (×). */
export const repBudgetFactor = (rep) => (typeof rep !== "number" ? 1 : Math.min(1, 0.85 + rep * 0.0015));
