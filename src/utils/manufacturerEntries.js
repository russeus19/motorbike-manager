/**
 * MARCAS QUE ENTRAN Y SALEN DE MOTOGP
 *
 * La parrilla de MotoGP nunca ha tenido siempre las mismas marcas:
 * Suzuki, Kawasaki, BMW o MV Agusta han estado (o han querido estar).
 *
 * Entradas
 *   - Hacia mitad de temporada (GP ENTRY_ROLL_ROUND) hay una probabilidad
 *     baja (ENTRY_CHANCE) de que una marca ausente prepare su llegada:
 *     sale el rumor y entra en la temporada siguiente.
 *   - De dos formas: convierte un equipo satélite o independiente en su
 *     equipo oficial (como Aprilia con Gresini) o monta un equipo nuevo
 *     (la parrilla puede crecer: una entrada no obliga a que se vaya nadie).
 *   - Qué marca vuelve: Suzuki 40 %, Kawasaki 30 %, BMW 15 %, MV Agusta
 *     15 % (ENTRY_WEIGHTS). Una marca que estaba y se fue pesa 100: vuelve
 *     con mucha más facilidad que las demás. Suzuki y Kawasaki, que estuvieron hace poco, suelen
 *     llegar con una moto más competitiva que BMW o MV Agusta
 *     (ENTRY_BIKE_GAP).
 *   - Si tu equipo es satélite o independiente en MotoGP, la marca puede
 *     ofrecértelo a ti: decides antes de que acabe la temporada.
 *   - Concesiones: la marca nueva empieza por detrás, pero sus proyectos
 *     de I+D rinden más y la marca pone más dinero, hasta que alcanza a
 *     la media de la parrilla (como máximo CONCESSION_SEASONS temporadas).
 *
 * Salidas
 *   - Una marca cuyo equipo oficial acaba entre los tres últimos
 *     EXIT_POOR_SEASONS temporadas seguidas puede irse (EXIT_CHANCE), si
 *     quedan al menos MIN_BRANDS marcas. Su equipo oficial desaparece si
 *     la parrilla tiene más de BASE_MOTOGP_TEAMS equipos; si no, y sus
 *     clientes, pasan a llevar otra marca.
 *
 * Estado en la partida: g.motogpBrands = {
 *   pendingEntry: { brand, mode: "takeover"|"new", targetTeamId,
 *                   playerOffer: "pending"|"accepted"|"declined"|null, season } | null,
 *   rolledSeason, poorSeasons: { [marca]: n }, history: [{ season, brand, kind, teamName }]
 * }
 */
import { CATEGORY_DATA } from "../data/categories.js";
import { MANUFACTURERS } from "../data/manufacturers.js";
import { BIKE_AREA_KEYS } from "../data/bikeAreas.js";
import { bikeAvg, categoryBikeBaseline } from "./bikeDevelopment.js";
import { instantiateTeamFromData } from "./riderGeneration.js";
import { overallRating, computeSalary, assignUniqueNumber } from "./riders.js";
import { clamp, pick, randInt } from "./random.js";
import { teamDisplayName } from "./teamNaming.js";
import { brandHasSatelliteRoom, satelliteCountFor } from "./manufacturerNegotiation.js";
import { DEFAULT_MOTOGP_BIKE_TIERS, MOTOGP_CUSTOMER_TOP_CAPACITY, PREVIOUS_TIER_GAP } from "../data/motogpBikeTiers.js";
import { tx } from "../i18n/index.js";
import { pickPoolIdentity, poolIdentityFields } from "../data/renamedTeamPool.js";

export const ENTRY_CANDIDATES = ["Suzuki", "Kawasaki", "BMW", "MV Agusta"];
export const ENTRY_CHANCE = 0.12;
export const ENTRY_ROLL_ROUND = 12;
export const BASE_MOTOGP_TEAMS = 11;
// Tope de seguridad: con cuatro marcas candidatas nunca se llega a él
export const MAX_MOTOGP_TEAMS = 16;
export const PLAYER_OFFER_CHANCE = 0.35;
export const CONCESSION_SEASONS = 3;
export const EXIT_POOR_SEASONS = 3;
export const EXIT_CHANCE = 0.35;
export const MIN_BRANDS = 4;
/** Peso de cada marca al decidir cuál vuelve (se reparte entre las que
 * no están ya en la parrilla). */
export const ENTRY_WEIGHTS = { Suzuki: 40, Kawasaki: 30, BMW: 15, "MV Agusta": 15 };
// Una marca que estaba en la parrilla y se fue vuelve con mucha más
// facilidad que las demás: sola frente a las cuatro candidatas, sale la
// mitad de las veces (100 frente a 40+30+15+15)
const EXITED_BRAND_WEIGHT = 100;
/** Puntos por área que empieza por detrás de la media la moto nueva: un
 * valor al azar entre [mín, máx]. Suzuki y Kawasaki (y una marca que se
 * fue del juego) tienen experiencia reciente; BMW y MV Agusta, no. */
export const ENTRY_BIKE_GAP = { Suzuki: [0, 6], Kawasaki: [0, 6], BMW: [4, 11], "MV Agusta": [4, 11] };
const EXITED_BRAND_GAP = [0, 6];

/** ¿Estuvo hace poco en MotoGP? (llega con una moto más cercana al resto) */
export function brandHasRecentExperience(brand) {
  return (ENTRY_BIKE_GAP[brand] || EXITED_BRAND_GAP)[1] <= 6;
}

function weightedBrand(candidates) {
  const weights = candidates.map((b) => ENTRY_WEIGHTS[b] ?? EXITED_BRAND_WEIGHT);
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < candidates.length; i++) { r -= weights[i]; if (r < 0) return candidates[i]; }
  return candidates[candidates.length - 1];
}

/** Cómo se presenta cada marca si monta un equipo nuevo. */
export const BRAND_ENTRY_INFO = {
  Suzuki: { name: "Team Suzuki MotoGP", nameTemplate: "{sponsor} Team Suzuki MotoGP", color: "#1F4AA8" },
  Kawasaki: { name: "Kawasaki Racing Team MotoGP", nameTemplate: "{sponsor} Kawasaki Racing Team MotoGP", color: "#3AAA35" },
  BMW: { name: "BMW M Motorsport MotoGP", nameTemplate: "{sponsor} BMW M Motorsport MotoGP", color: "#1C69D4" },
  "MV Agusta": { name: "MV Agusta Reparto Corse", nameTemplate: "{sponsor} MV Agusta Reparto Corse", color: "#9E1B32" },
};

function brandInfo(brand) {
  return BRAND_ENTRY_INFO[brand] || { name: `${brand} MotoGP Team`, nameTemplate: `{sponsor} ${brand} MotoGP Team`, color: "#888888" };
}

export function emptyBrandState() {
  return { pendingEntry: null, rolledSeason: null, poorSeasons: {}, history: [] };
}

/** Los equipos de MotoGP de la partida, estén donde estén. */
export function motogpTeamsOfGame(g) {
  if (g.category === "motogp") return [g.playerTeam, ...(g.rivalTeams || [])].filter(Boolean);
  return g.otherCategories?.motogp?.teams || [];
}

export function brandsInMotoGP(teams) {
  return [...new Set((teams || []).map((t) => t.manufacturer).filter(Boolean))];
}

/* Una marca que se va pasa al menos REENTRY_COOLDOWN_SEASONS temporadas
   fuera antes de poder volver. Antes podía anunciar la vuelta al año
   siguiente y además era la favorita (KTM se fue en la temporada 11 y
   volvió en la 13). */
export const REENTRY_COOLDOWN_SEASONS = 3;

/** Marcas que podrían entrar: las candidatas y las que se fueron, que no
 * estén ya ni se hayan ido hace menos de REENTRY_COOLDOWN_SEASONS. La
 * entrada se decide durante `season` y se hace efectiva en la siguiente. */
export function entryCandidates(teams, state, season = null) {
  const present = new Set(brandsInMotoGP(teams));
  const exits = (state?.history || []).filter((h) => h.kind === "exit");
  const exited = exits.map((h) => h.brand);
  const lastExit = {};
  exits.forEach((h) => { lastExit[h.brand] = Math.max(lastExit[h.brand] ?? -Infinity, h.season ?? -Infinity); });
  const coolingDown = (b) => season != null && lastExit[b] != null && season - lastExit[b] < REENTRY_COOLDOWN_SEASONS;
  return [...new Set([...ENTRY_CANDIDATES, ...exited])].filter((b) => MANUFACTURERS[b] && !present.has(b) && !coolingDown(b));
}

const isConvertible = (t) => t && t.tier !== "Fábrica";

/* ---------------------------------------------------------------------
   Durante la temporada: rumor y, a veces, oferta al jugador
   --------------------------------------------------------------------- */
/** Equipo oficial de una marca que ya ha anunciado que se va: no ofrece
 * motos a nadie para la temporada siguiente. */
export function suppliesBikesNextSeason(t) {
  return !!t && t.tier === "Fábrica" && !t.leavingMotoGP;
}

/** Clasificación de equipos de MotoGP de la partida, esté donde esté. */
function motogpTeamStandingsOfGame(g) {
  return g.category === "motogp" ? g.teamStandings : g.otherCategories?.motogp?.teamStandings;
}

/**
 * Salida de una marca: se anuncia a mitad de temporada (como Suzuki en
 * mayo de 2022) y se hace efectiva al acabarla. La decide una marca cuyo
 * equipo oficial lleva EXIT_POOR_SEASONS − 1 temporadas seguidas entre los
 * tres últimos y vuelve a estarlo ahora. Antes se decidía al cerrar la
 * temporada, después de las ofertas de Modo Carrera: podías fichar por un
 * equipo oficial que dejaba de serlo sin haberlo podido saber.
 */
function rollBrandExit(g, state, season) {
  if (state.exitRolledSeason === season || state.pendingExit) return { state, notes: [], exitBrand: null };
  const rolled = { ...state, exitRolledSeason: season };
  const teams = motogpTeamsOfGame(g);
  const brands = brandsInMotoGP(teams);
  if (brands.length <= MIN_BRANDS) return { state: rolled, notes: [], exitBrand: null };
  const order = Object.entries(motogpTeamStandingsOfGame(g) || {}).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0)).map(([id]) => id);
  const bottom = new Set(order.slice(-3));
  const brand = brands.find((b) => {
    const works = worksTeamOf(teams, b);
    return works && bottom.has(works.id) && (state.poorSeasons?.[b] || 0) >= EXIT_POOR_SEASONS - 1
      && !hasConcessions(works) && state.pendingEntry?.brand !== b && Math.random() < EXIT_CHANCE;
  });
  if (!brand) return { state: rolled, notes: [], exitBrand: null };
  const notes = [tx("{0} anuncia que dejará MotoGP al final de la temporada. Sus equipos seguirán con motos de otra marca.", brand)];
  const mine = g.category === "motogp" && g.playerTeam?.manufacturer === brand;
  if (mine) notes.push(g.playerTeam.tier === "Fábrica"
    ? tx("Tu equipo dejará de ser el oficial de {0}: el año que viene correrá con motos de cliente de otra marca.", brand)
    : tx("{0} dejará de darte motos al acabar el año. Si no cierras otra marca antes, se te asignará la que tenga hueco.", brand));
  return { state: { ...rolled, pendingExit: { brand, season } }, notes, exitBrand: brand };
}

/** Marca el equipo oficial de la marca que se va (para que nadie cuente
 * con sus motos el año que viene). */
export function markLeavingWorksTeam(g, brand) {
  if (!brand) return g;
  const mark = (t) => (t && t.manufacturer === brand && t.tier === "Fábrica" ? { ...t, leavingMotoGP: true } : t);
  if (g.category === "motogp") return { ...g, playerTeam: mark(g.playerTeam), rivalTeams: (g.rivalTeams || []).map(mark) };
  if (!g.otherCategories?.motogp) return g;
  return { ...g, otherCategories: { ...g.otherCategories, motogp: { ...g.otherCategories.motogp, teams: g.otherCategories.motogp.teams.map(mark) } } };
}

/** Marca que ha anunciado que deja MotoGP esta temporada (o null). */
export function leavingBrandOf(g) {
  const p = g?.motogpBrands?.pendingExit;
  return p && p.season === (g.seasonNumber ?? 1) ? p.brand : null;
}

/** Se llama tras cada GP. Devuelve { state, notes, exitBrand }. */
export function rollBrandEntry(g) {
  const state0 = g.motogpBrands || emptyBrandState();
  const season = g.seasonNumber ?? 1;
  if ((g.round ?? 0) < ENTRY_ROLL_ROUND) return { state: state0, notes: [] };
  const exit = rollBrandExit(g, state0, season);
  const state = exit.state;
  if (state.rolledSeason === season || state.pendingEntry) return { state, notes: exit.notes, exitBrand: exit.exitBrand };
  const withExit = (r) => ({ ...r, notes: [...exit.notes, ...r.notes], exitBrand: exit.exitBrand });
  return withExit(rollBrandEntryInner(g, state, season));
}

function rollBrandEntryInner(g, state, season) {
  const rolled = { ...state, rolledSeason: season };
  const teams = motogpTeamsOfGame(g);
  const candidates = entryCandidates(teams, state, season);
  if (!teams.length || !candidates.length || Math.random() >= ENTRY_CHANCE) return { state: rolled, notes: [] };
  const brand = weightedBrand(candidates);
  const convertible = teams.filter(isConvertible);
  const room = teams.length < MAX_MOTOGP_TEAMS;
  const playerEligible = g.category === "motogp" && isConvertible(g.playerTeam);
  // Si tu fábrica confía poco en ti, estás más abierto a escuchar: la marca
  // nueva te tantea antes de montar su propio equipo y con más opciones
  // de elegirte a ti (de 20 % con la confianza alta a 75 % si está rota)
  const trust = playerEligible && g.factoryRelation?.brand === g.playerTeam.manufacturer ? g.factoryRelation.mood : null;
  const playerChance = trust == null ? PLAYER_OFFER_CHANCE : clamp(PLAYER_OFFER_CHANCE + (50 - trust) / 100, 0.2, 0.75);
  const courtsPlayer = trust != null && trust < 40 && Math.random() < 0.5;
  const mode = !convertible.length || (room && !courtsPlayer && Math.random() < 0.5) ? "new" : "takeover";
  if (mode === "new" && !room) return { state: rolled, notes: [] };
  let targetTeamId = null;
  let playerOffer = null;
  if (mode === "takeover") {
    if (playerEligible && (courtsPlayer || Math.random() < playerChance)) {
      targetTeamId = "player";
      playerOffer = "pending";
    } else {
      const ai = convertible.filter((t) => t.id !== "player");
      if (!ai.length) return { state: rolled, notes: [] };
      targetTeamId = pick(ai).id;
    }
  }
  const pendingEntry = { brand, mode, targetTeamId, playerOffer, season };
  const notes = [tx("Rumor en el paddock: {0} prepara su regreso a MotoGP para la próxima temporada.", brand)];
  if (playerOffer === "pending") notes.push(tx("{0} quiere que tu equipo sea su equipo oficial en MotoGP desde la próxima temporada. Decide en Escudería antes de que acabe el año.", brand));
  return { state: { ...rolled, pendingEntry }, notes };
}

/** Respuesta del jugador a la oferta. Si dice que no, la marca busca
 * otro equipo (o monta uno nuevo si hay sitio). */
export function respondBrandOffer(g, accept) {
  const state = g.motogpBrands || emptyBrandState();
  const p = state.pendingEntry;
  if (!p || p.playerOffer !== "pending") return state;
  if (accept) return { ...state, pendingEntry: { ...p, playerOffer: "accepted" } };
  const teams = motogpTeamsOfGame(g);
  const ai = teams.filter((t) => isConvertible(t) && t.id !== "player");
  if (ai.length) return { ...state, pendingEntry: { ...p, playerOffer: "declined", targetTeamId: pick(ai).id } };
  return { ...state, pendingEntry: teams.length < MAX_MOTOGP_TEAMS ? { ...p, playerOffer: "declined", mode: "new", targetTeamId: null } : null };
}

/* ---------------------------------------------------------------------
   Concesiones
   --------------------------------------------------------------------- */
export function hasConcessions(team) {
  return (team?.concessions?.seasonsLeft ?? 0) > 0;
}

/** Moto de una marca que llega: por detrás de la media de la parrilla. */
function entryBike(teams, brand) {
  const n = teams.length || 1;
  const [lo, hi] = ENTRY_BIKE_GAP[brand] || EXITED_BRAND_GAP;
  const gap = randInt(lo, hi);
  const bike = {};
  BIKE_AREA_KEYS.forEach((k) => {
    const avg = teams.reduce((s, t) => s + (t.bike?.[k] ?? 80), 0) / n;
    bike[k] = clamp(Math.round(avg - gap + randInt(-1, 1)), 1, 99);
  });
  return bike;
}

/* ---------------------------------------------------------------------
   Fin de temporada
   --------------------------------------------------------------------- */
/** Equipo oficial de una marca (el de fábrica). */
function worksTeamOf(teams, brand) {
  return teams.find((t) => t.manufacturer === brand && t.tier === "Fábrica") || null;
}

/** Dos pilotos para un equipo nuevo, de los libres: los mejores con
 * experiencia (sin novatos de la nueva hornada). */
function pickEntryRiders(freeAgents, seasonNumber) {
  const eligible = (freeAgents || [])
    .filter((r) => !r._rookieClassSeason && (r.age ?? 30) <= 37 && r.gender !== "F")
    .sort((a, b) => overallRating(b) - overallRating(a));
  return eligible.slice(0, 2);
}

function buildNewTeam(brand, teams, freeAgents, seasonNumber) {
  const riders = pickEntryRiders(freeAgents, seasonNumber);
  if (riders.length < 2) return null;
  const info = brandInfo(brand);
  const scale = CATEGORY_DATA.motogp.scale;
  const bike = entryBike(teams, brand);
  const id = `motogp-team-${String(brand).toLowerCase().replace(/[^a-z0-9]+/g, "")}-${seasonNumber + 1}`;
  const base = instantiateTeamFromData({
    name: info.name, nameTemplate: info.nameTemplate, logoId: `motogp_new_${MANUFACTURERS[brand]?.id || "team"}`,
    tier: "Fábrica", slots: 2, manufacturer: brand, color: info.color, bike, budget: 3500000, riders: [],
  }, "motogp", id);
  const taken = teams.flatMap((t) => (t.riders || []).map((r) => r.number)).filter(Boolean);
  const signed = riders.map((r) => {
    const { _fromCategoryKey, _fromBikeAvg, ...clean } = r;
    const number = taken.includes(clean.number) ? assignUniqueNumber(taken) : clean.number;
    taken.push(number);
    return { ...clean, number, contractYears: 2, salary: computeSalary(clean, scale), isNewTeamThisSeason: true, seasonsUnsigned: 0, releasedAtSeasonEnd: false };
  });
  return { team: { ...base, riders: signed, concessions: { seasonsLeft: CONCESSION_SEASONS } }, riderIds: new Set(signed.map((r) => r.id)) };
}

/** Convierte un equipo existente en el oficial de una marca nueva. */
function convertToWorksTeam(team, brand, teams) {
  const bike = entryBike(teams.filter((t) => t.id !== team.id), brand);
  return {
    ...team,
    manufacturer: brand,
    tier: "Fábrica",
    bike,
    techBase: { ...bike },
    manufacturerContract: null,
    pendingManufacturerSwitch: null,
    pendingManufacturerOffer: null,
    concessions: { seasonsLeft: CONCESSION_SEASONS },
  };
}

/**
 * Todo lo que pasa con las marcas al cerrar la temporada. Recibe los
 * equipos de MotoGP ya resueltos para la temporada que empieza y
 * devuelve los cambios. Las salidas de equipos cliente se hacen con el
 * cambio de marca normal (pendingManufacturerSwitch), que se aplica
 * después en App.jsx.
 *
 * @returns { teams, freeAgents, tiers, state, notes, removedStaff }
 */
export function applyBrandEventsAtSeasonEnd({ teams, freeAgents, tiers, teamStandings, state: state0, seasonNumber }) {
  let state = { ...emptyBrandState(), ...(state0 || {}) };
  let list = [...teams];
  let pool = [...(freeAgents || [])];
  let tiersMap = { ...(tiers || {}) };
  const notes = [];
  const removedStaff = [];
  const history = [...(state.history || [])];

  // 1) Temporadas seguidas del equipo oficial de cada marca entre los tres últimos
  const order = Object.entries(teamStandings || {}).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0)).map(([id]) => id);
  const bottom = new Set(order.slice(-3));
  const poorSeasons = {};
  brandsInMotoGP(list).forEach((brand) => {
    const works = worksTeamOf(list, brand);
    if (!works) return;
    poorSeasons[brand] = bottom.has(works.id) ? (state.poorSeasons?.[brand] || 0) + 1 : 0;
  });

  // 2) Salida: la que se anunció a mitad de temporada (rollBrandExit)
  const announced = state.pendingExit;
  const leaving = announced && announced.season === seasonNumber && brandsInMotoGP(list).includes(announced.brand) ? announced.brand : null;
  state = { ...state, pendingExit: null };
  list = list.map((t) => (t.leavingMotoGP ? (({ leavingMotoGP, ...rest }) => rest)(t) : t));
  if (leaving) {
    // Primero los equipos que no son de la marca que se va; después, sus
    // equipos, uno a uno, a la marca con hueco que menos satélites tenga
    // (tope: un oficial y dos satélites por marca). El tuyo va primero.
    let next = list.filter((t) => t.manufacturer !== leaving);
    // Equipos que ya habían cerrado su paso a la marca que se va: el
    // acuerdo se cae. Si su marca de ahora tiene sitio, se quedan en ella;
    // si no, a otra con hueco. Antes seguían adelante con el cambio y
    // acababan llevando motos de una marca que ya no estaba en MotoGP,
    // sin equipo oficial que las desarrollara.
    {
      const stranded = next.filter((t) => t.pendingManufacturerSwitch === leaving).sort((a, b) => (a.id === "player" ? -1 : b.id === "player" ? 1 : 0));
      stranded.forEach((t) => {
        const others = next.filter((x) => x.id !== t.id);
        const homeOk = brandHasSatelliteRoom(t.manufacturer, others, t.name);
        const alt = homeOk ? null : brandsInMotoGP(others).filter((b) => b !== leaving && others.some((x) => x.manufacturer === b && x.tier === "Fábrica") && brandHasSatelliteRoom(b, others, t.name))
          .sort((a, b) => satelliteCountFor(a, others) - satelliteCountFor(b, others))[0];
        const fixed = homeOk || !alt
          ? { ...t, pendingManufacturerSwitch: null, pendingManufacturerOffer: null }
          : { ...t, pendingManufacturerSwitch: alt, pendingManufacturerOffer: null };
        next = next.map((x) => (x.id === t.id ? fixed : x));
        notes.push(t.id === "player"
          ? (fixed.pendingManufacturerSwitch ? tx("Vuestro acuerdo con {0} se cae porque deja MotoGP: correréis con motos {1}.", leaving, fixed.pendingManufacturerSwitch) : tx("Vuestro acuerdo con {0} se cae porque deja MotoGP: seguís con {1}.", leaving, t.manufacturer))
          : tx("El acuerdo de {0} con {1} se cae: seguirá con motos {2}.", teamDisplayName(t), leaving, fixed.pendingManufacturerSwitch || t.manufacturer));
      });
    }
    const affected = list.filter((t) => t.manufacturer === leaving).sort((a, b) => (a.id === "player" ? -1 : b.id === "player" ? 1 : 0));
    const remaining = brandsInMotoGP(next).filter((b) => b !== leaving && next.some((t) => t.manufacturer === b && t.tier === "Fábrica"));
    affected.forEach((t) => {
      const isWorks = t.tier === "Fábrica";
      const withRoom = remaining.filter((b) => brandHasSatelliteRoom(b, next, t.name)).sort((a, b) => satelliteCountFor(a, next) - satelliteCountFor(b, next));
      // Si ya había cerrado otra marca tras el anuncio, se respeta
      const chosen = t.pendingManufacturerSwitch && t.pendingManufacturerSwitch !== leaving && remaining.includes(t.pendingManufacturerSwitch) ? t.pendingManufacturerSwitch : null;
      // Tu equipo nunca desaparece: si no hay hueco, va a la marca con menos satélites
      const newBrand = chosen || withRoom[0] || (t.id === "player" ? [...remaining].sort((a, b) => satelliteCountFor(a, next) - satelliteCountFor(b, next))[0] : null);
      const gridAfter = next.length + affected.filter((x) => !next.includes(x) && x !== t).length;
      if (t.id !== "player" && (!newBrand || (isWorks && gridAfter >= BASE_MOTOGP_TEAMS))) {
        pool = [...pool, ...(t.riders || []).map((r) => ({ ...r, contractYears: 0, isNewTeamThisSeason: false, _fromCategoryKey: "motogp", _fromBikeAvg: bikeAvg(t.bike) }))];
        if (t.testRider) pool.push({ ...t.testRider, role: "titular", contractYears: 0 });
        removedStaff.push(...(t.staffMembers || []));
        delete tiersMap[t.name];
        notes.push(tx("{0} desaparece de la parrilla de MotoGP tras la salida de {1}. Sus pilotos quedan libres.", teamDisplayName(t), leaving));
        return;
      }
      if (!newBrand) { next = [...next, t]; return; }
      if (isWorks) {
        // El antiguo equipo oficial sigue como equipo cliente de otra marca,
        // con una identidad nueva del pool (data/renamedTeamPool.js) y
        // nombre de satélite como los de verdad (Pramac Yamaha, LCR Honda):
        // patrocinador + equipo + marca. Antes se llamaba "Yamaha Racing
        // Team" y parecía el oficial de Yamaha
        const ident = pickPoolIdentity([...list, ...next]);
        let name = `${ident.base} ${newBrand}`;
        for (let n = 2; list.some((x) => x.name === name) || next.some((x) => x.name === name); n++) name = `${ident.base} ${newBrand} ${n}`;
        delete tiersMap[t.name];
        const renamed = {
          ...t, name, ...poolIdentityFields(ident), tier: "Satélite",
          pendingManufacturerSwitch: newBrand, pendingManufacturerOffer: t.pendingManufacturerSwitch === newBrand ? t.pendingManufacturerOffer : null, concessions: null,
        };
        next = [...next, renamed];
        const newName = teamDisplayName({ ...renamed, manufacturer: newBrand });
        notes.push(t.id === "player"
          ? tx("{0} deja MotoGP: tu equipo pasa a llamarse {1} y será cliente de {2} la próxima temporada.", leaving, newName, newBrand)
          : tx("{0} pasa a llamarse {1} y llevará motos {2} tras la salida de {3}.", teamDisplayName(t), newName, newBrand, leaving));
        return;
      }
      next = [...next, { ...t, pendingManufacturerSwitch: newBrand, pendingManufacturerOffer: t.pendingManufacturerSwitch === newBrand ? t.pendingManufacturerOffer : null, concessions: null }];
      notes.push(t.id === "player"
        ? tx("{0} deja MotoGP: tu equipo pasa a ser cliente de {1} la próxima temporada.", leaving, newBrand)
        : tx("{0} pasa a llevar motos {1} tras la salida de {2}.", teamDisplayName(t), newBrand, leaving));
    });
    // Mismo orden de antes (el jugador sigue primero si lo era)
    const byId = new Map(next.map((t) => [t.id, t]));
    next = [...list.map((t) => byId.get(t.id)).filter(Boolean), ...next.filter((t) => !list.some((x) => x.id === t.id))];
    list = next;
    history.push({ season: seasonNumber, brand: leaving, kind: "exit" });
    notes.unshift(tx("{0} deja MotoGP: sus equipos pasan a llevar motos de otras marcas.", leaving));
    delete poorSeasons[leaving];
  }

  // 3) Entrada anunciada esta temporada
  const p = state.pendingEntry;
  if (p && p.season === seasonNumber && !brandsInMotoGP(list).includes(p.brand)) {
    let done = false;
    if (p.mode === "new" && list.length < MAX_MOTOGP_TEAMS) {
      const built = buildNewTeam(p.brand, list, pool, seasonNumber);
      if (built) {
        list = [...list, built.team];
        pool = pool.filter((r) => !built.riderIds.has(r.id));
        tiersMap[built.team.name] = ["factory", "factory"];
        notes.push(tx("{0} vuelve a MotoGP con equipo propio: {1}, con {2} y {3}.", p.brand, teamDisplayName(built.team), built.team.riders[0].name, built.team.riders[1].name));
        history.push({ season: seasonNumber, brand: p.brand, kind: "entry", teamName: built.team.name });
        done = true;
      }
    }
    if (!done) {
      // Conversión: el equipo elegido (o, si ya no vale, otro satélite de la IA)
      const wantsPlayer = p.targetTeamId === "player" && p.playerOffer === "accepted";
      let target = list.find((t) => t.id === p.targetTeamId && isConvertible(t) && (t.id !== "player" || wantsPlayer));
      if (!target) target = pick(list.filter((t) => isConvertible(t) && t.id !== "player")) || null;
      if (target) {
        let converted = convertToWorksTeam(target, p.brand, list);
        // Un equipo oficial nunca empieza con una sola moto: si le falta
        // piloto, lo completa con el mejor libre con experiencia
        if ((converted.riders || []).length < 2) {
          const need = 2 - (converted.riders || []).length;
          const extra = pickEntryRiders(pool, seasonNumber).slice(0, need);
          const taken = list.flatMap((t) => (t.riders || []).map((r) => r.number)).filter(Boolean);
          const signed = extra.map((r) => {
            const { _fromCategoryKey, _fromBikeAvg, ...clean } = r;
            const number = taken.includes(clean.number) ? assignUniqueNumber(taken) : clean.number;
            taken.push(number);
            return { ...clean, number, contractYears: 2, salary: computeSalary(clean, CATEGORY_DATA.motogp.scale), isNewTeamThisSeason: true, seasonsUnsigned: 0, releasedAtSeasonEnd: false };
          });
          pool = pool.filter((r) => !signed.some((x) => x.id === r.id));
          converted = { ...converted, riders: [...(converted.riders || []), ...signed] };
        }
        list = list.map((t) => (t.id === target.id ? converted : t));
        tiersMap[target.name] = (target.riders || []).map(() => "factory");
        if (tiersMap[target.name].length < 2) tiersMap[target.name] = ["factory", "factory"];
        notes.push(target.id === "player"
          ? tx("Tu equipo es desde ahora el equipo oficial de {0} en MotoGP. Empezáis por detrás, pero con concesiones: más rendimiento en I+D y más dinero de la marca hasta alcanzar a los demás.", p.brand)
          : tx("{0} vuelve a MotoGP: {1} pasa a ser su equipo oficial.", p.brand, teamDisplayName(target)));
        history.push({ season: seasonNumber, brand: p.brand, kind: "entry", teamName: target.name });
      }
    }
    state = { ...state, pendingEntry: null };
  } else if (p && p.season < seasonNumber) {
    state = { ...state, pendingEntry: null };
  }

  // 4) Concesiones: se acaban al alcanzar la media de la parrilla o al agotar sus temporadas
  const baseline = categoryBikeBaseline(CATEGORY_DATA.motogp.teams);
  const mean = list.length ? list.reduce((s, t) => s + bikeAvg(t.bike), 0) / list.length : baseline;
  list = list.map((t) => {
    if (!hasConcessions(t)) return t;
    const justEntered = history.some((h) => h.season === seasonNumber && h.kind === "entry" && h.brand === t.manufacturer);
    if (justEntered) return t;
    const left = t.concessions.seasonsLeft - 1;
    if (bikeAvg(t.bike) >= (mean ?? 0) - 1) {
      notes.push(tx("{0} pierde las concesiones: ya está al nivel del resto.", teamDisplayName(t)));
      return { ...t, concessions: null };
    }
    if (left <= 0) {
      notes.push(tx("Se acaban las concesiones de {0}.", teamDisplayName(t)));
      return { ...t, concessions: null };
    }
    return { ...t, concessions: { seasonsLeft: left } };
  });

  return { teams: list, freeAgents: pool, tiers: tiersMap, state: { ...state, poorSeasons, history }, notes, removedStaff };
}

/**
 * Reparación de partidas: un equipo de MotoGP que lleva motos de una
 * marca sin equipo oficial en la parrilla (pasaba si cerraba su cambio a
 * una marca y esa marca se iba a la vez) se queda atascado: nadie
 * desarrolla su moto. Se le pasa ya mismo a la marca con hueco que menos
 * satélites tenga, con la cliente-top si a esa marca le queda alguna.
 */
export function rehomeOrphanMotoGpTeams(g) {
  if (!g) return g;
  const inPlay = g.category === "motogp";
  const teams = inPlay ? [g.playerTeam, ...(g.rivalTeams || [])].filter(Boolean) : g.otherCategories?.motogp?.teams || [];
  if (!teams.length) return g;
  let tiersMap = { ...(g.motogpSeatTiers || DEFAULT_MOTOGP_BIKE_TIERS) };
  const worksOf = (list, brand) => list.find((t) => t.manufacturer === brand && t.tier === "Fábrica");
  const orphans = teams.filter((t) => t.tier !== "Fábrica" && t.manufacturer && !worksOf(teams, t.manufacturer));
  if (!orphans.length) return g;
  let list = [...teams];
  const notes = [];
  orphans.forEach((t) => {
    const others = list.filter((x) => x.id !== t.id);
    const brands = [...new Set(others.filter((x) => x.tier === "Fábrica").map((x) => x.manufacturer))];
    if (!brands.length) return;
    const withRoom = brands.filter((b) => brandHasSatelliteRoom(b, others, t.name));
    const brand = (withRoom.length ? withRoom : brands).sort((a, b) => satelliteCountFor(a, others) - satelliteCountFor(b, others))[0];
    const works = worksOf(others, brand);
    const usedTop = others.filter((x) => x.manufacturer === brand && x.tier !== "Fábrica").reduce((n, x) => n + (tiersMap[x.name] || []).filter((k) => k === "customerTop").length, 0);
    let free = Math.max(0, MOTOGP_CUSTOMER_TOP_CAPACITY - usedTop);
    const seats = Math.max(2, (t.riders || []).length);
    const tiers = Array.from({ length: seats }, () => (free-- > 0 ? "customerTop" : "previous"));
    const prevBike = g.manufacturerPreviousBikes?.[brand];
    const bike = tiers.includes("customerTop")
      ? { ...works.bike }
      : Object.fromEntries(Object.keys(works.bike).map((k) => [k, Math.max(1, Math.round(((prevBike?.[k] ?? works.bike[k]) - PREVIOUS_TIER_GAP) * 10) / 10)]));
    const fixed = {
      ...t, manufacturer: brand, bike,
      manufacturerContract: { manufacturer: brand, yearsLeft: 2 },
      pendingManufacturerSwitch: null, pendingManufacturerOffer: null, concessions: null,
    };
    tiersMap[t.name] = tiers;
    list = list.map((x) => (x.id === t.id ? fixed : x));
    notes.push(t.id === "player"
      ? tx("{0} ya no está en MotoGP: tu equipo pasa a llevar motos {1}.", t.manufacturer, brand)
      : tx("{0} pasa a llevar motos {1}.", teamDisplayName(t), brand));
  });
  const out = { ...g, motogpSeatTiers: tiersMap };
  if (inPlay) {
    out.playerTeam = list.find((t) => t.id === g.playerTeam?.id) || g.playerTeam;
    out.rivalTeams = list.filter((t) => t.id !== g.playerTeam?.id);
  } else {
    out.otherCategories = { ...g.otherCategories, motogp: { ...g.otherCategories.motogp, teams: list } };
  }
  out.rehomeNotes = notes;
  return out;
}
