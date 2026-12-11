import { CATEGORY_DATA } from "../data/categories.js";
import { equalizeRegulatedBikes } from "./bikeRegulations.js";
import { BIKE_AREA_KEYS } from "../data/bikeAreas.js";
import { FREE_AGENT_LEGENDS_DATA } from "../data/freeAgentLegends.js";
import { MOTO3JUNIOR_FREE_AGENTS } from "../data/teamsMoto3Junior.js";
import { MOTO2ECH_FREE_AGENTS } from "../data/teamsMoto2ECH.js";
import { MOTO4EC_FREE_AGENTS } from "../data/teamsMoto4EC.js";
import { R3CUP_FREE_AGENTS } from "../data/teamsR3Cup.js";
import { STOCKECH_FREE_AGENTS } from "../data/teamsStockECH.js";
import { SUPERBIKES_FREE_AGENTS } from "../data/teamsSuperbikes.js";
import { WORLDWCR_FREE_AGENTS } from "../data/teamsWorldWCR.js";
// (escala de Moto3 Junior; ver data/categories.js)
const CATEGORY_DATA_SCALE_MOTO3JUNIOR = 0.18;
import { pickRookieNat, pickRookieName } from "../data/rookieNames.js";
import { pickFemaleRookieNat, pickFemaleRookieName } from "../data/rookieNamesFemale.js";
import { pickRegenFacePhotoId } from "../data/regenFaceRegions.js";
import { bikeAvg } from "./bikeDevelopment.js";
import { nextId, nextRegenId } from "./idGenerator.js";
import { clamp, randInt } from "./random.js";
import { finalizeRiderEconomics, initRiderPotentialFields, assignUniqueNumber, dedupeRiderNumbers, rosterSize, agesOutNextSeason, isFreeAgentEligibleForCategory } from "./riders.js";
import { initialRiderPrestige, initialTeamPrestige } from "./prestige.js";
import { initWarehouse } from "./warehouseEngine.js";
import { generateTeamStaff } from "./staff.js";

/** Un equipo de la partida a partir de sus datos (los de data/teams*.js
 * o los de un equipo nuevo, como una marca que llega a MotoGP). Sin
 * personal técnico: eso lo añade quien lo llama (ver instantiateTeams). */
function buildTeamFromData(t, i, categoryKey, scale, forcedId = null) {
    const isBig = t.tier === "Fábrica" || t.tier === "Puntero";
    const techBase = {};
    // Misma escala que la moto (ver bikeDevelopment.js#rolloverBike)
    BIKE_AREA_KEYS.forEach((k) => { techBase[k] = clamp(Math.round(t.bike[k]), 1, 99); });
    return {
      id: forcedId || `${categoryKey}-team-${i}`,
      categoryKey,
      logoId: t.logoId || null,
      name: t.name,
      nameTemplate: t.nameTemplate || null,
      tier: t.tier,
      manufacturer: t.manufacturer || null,
      color: t.color,
      ...(Number.isFinite(t.seats) ? { seats: t.seats } : {}),
      bike: { ...t.bike },
      budget: t.budget,
      baseBudget: t.budget,
      facilitiesRating: Math.round(bikeAvg(t.bike)),
      techBase,
      rdVersion: 2,
      factory: { level: isBig ? 55 : 35, upgrading: null },
      staff: { level: isBig ? 50 : 35, upgrading: null },
      activeProjects: [],
      warehouse: initWarehouse(),
      prestige: initialTeamPrestige(t.tier, categoryKey),
      riders: t.riders.map((r) => {
        const base = { ...r, id: nextId(), seasonPoints: 0 };
        const withPotential = { ...base, ...initRiderPotentialFields(base) };
        const finalized = finalizeRiderEconomics(withPotential, scale);
        // Manually-assigned prestige (see data/teamsMotoGP.js) always
        // wins over the formula — "asignación manual inicial... no
        // recalcular automáticamente el prestigio inicial".
        const prestige = Number.isFinite(r.prestige) ? r.prestige : initialRiderPrestige(finalized, categoryKey);
        return { ...finalized, prestige };
      }),
    };
}

/** Equipo nuevo suelto (con su personal técnico), con un id fijo. */
export function instantiateTeamFromData(t, categoryKey, id) {
  const scale = CATEGORY_DATA[categoryKey].scale;
  const team = buildTeamFromData(t, 0, categoryKey, scale, id);
  return { ...team, sdVersion: 2, staffMembers: generateTeamStaff(team, categoryKey) };
}

export function instantiateTeams(categoryKey) {
  const data = CATEGORY_DATA[categoryKey].teams;
  const scale = CATEGORY_DATA[categoryKey].scale;
  const teams = data.map((t, i) => buildTeamFromData(t, i, categoryKey, scale));

  // Dedupe across the WHOLE category (not just within one team) — the
  // static data is curated to already be unique, but this keeps things
  // safe if that ever drifts, and gives every rider a number at all.
  const flatRiderCount = teams.map((t) => t.riders.length);
  const dedupedFlat = dedupeRiderNumbers(teams.flatMap((t) => t.riders));
  let cursor = 0;
  const built = teams.map((t, i) => {
    const riders = dedupedFlat.slice(cursor, cursor + flatRiderCount[i]);
    cursor += flatRiderCount[i];
    // Personal técnico con nombre (utils/staff.js): reales en los puestos clave
    const withRiders = { ...t, riders };
    return { ...withRiders, sdVersion: 2, staffMembers: generateTeamStaff(withRiders, categoryKey) };
  });
  // Reglamento técnico: piezas únicas iguales para todos y, en las copas
  // monomarca, la misma moto con su puesta a punto (utils/bikeRegulations.js)
  return equalizeRegulatedBikes(built, categoryKey);
}


// Potencial por niveles. El tope del sorteo normal es 86: un fenómeno
// (87-95) no sale de aquí, sino como mucho uno por clase y no todas las
// temporadas (ver generateRookieClass).
//   base 40% · proyecto 35% · talento 25%  → media ~68
// Antes la media era 57 (la cantera real del juego tiene 69) y, como
// además se generaban justo los que hacían falta, todos tenían asiento:
// las categorías de abajo se llenaban de pilotos flojos y no había
// relevo para MotoGP. Ahora salen mejores y sobran (ROOKIE_SURPLUS):
// los equipos eligen y los flojos se quedan fuera.
export const PHENOM_POTENTIAL = [87, 95];
// Antes el 25 % de cada hornada salía con potencial de 76 a 86: entre 6 y
// 10 candidatos a MotoGP al año para 3-4 plazas, que se acumulaban en
// Moto2 y WorldSBK y subían su nivel temporada a temporada. Ahora son el
// 13 %; las sorpresas llegan también por los despegues tardíos
// (utils/riderEvolution.js).
function rollRookiePotential() {
  const roll = Math.random();
  if (roll < 0.45) return randInt(50, 64); // base: la mayoría se queda por el camino
  if (roll < 0.87) return randInt(65, 75); // proyecto: puede subir una o dos categorías
  return randInt(76, 86); // talento: candidato a llegar arriba
}


// Every category has its own fixed, unique scale value (see
// data/categories.js), so it can be reverse-looked-up from `scale`
// alone without needing every single caller of makeRookie (there are
// several, scattered across careerValidation.js and transferMarket.js)
// to also start threading a categoryKey through. Falls back to Moto3
// — the original, always-correct assumption for the one caller that
// really is Moto3-only — if a scale doesn't match anything, which
// should never actually happen in practice.
function categoryKeyFromScale(scale) {
  const match = Object.entries(CATEGORY_DATA).find(([, data]) => Math.abs(data.scale - scale) < 0.001);
  return match ? match[0] : "moto3";
}

// A rookie's raw attributes were always tuned against Moto3 rookies
// specifically — perfectly fine when the ONLY caller was a Moto3-only
// roster fill, but wrong now that this same fallback also covers a
// vacancy nobody wanted in MotoGP, Moto2, Superbikes or Supersport: a
// genuine emergency call-up into MotoGP is a far stronger prospect on
// raw talent than a genuine Moto3 debutant, even though both are still
// "a rookie", so the same fixed 40-62 (etc.) range can't be right for
// both. Each attribute's range shifts upward as `scale` climbs from
// Moto3's 0.32 toward MotoGP's 1 — Moto3 itself is completely
// unaffected (shift is 0 there), everything above it gets a
// proportionally bigger boost.
const ROOKIE_BASE_RANGES = {
  tecnica: [40, 62], ritmo: [38, 60], adelantamientos: [38, 60],
  mental: [35, 55], adaptabilidad: [35, 55], fisico: [45, 65],
};
const ROOKIE_MAX_SHIFT = 26; // how much higher a MotoGP-tier rookie's baseline sits versus a Moto3-tier one

function rookieAttrRoll(attr, scale, categoryKey = null) {
  const [lo, hi] = ROOKIE_BASE_RANGES[attr];
  const t = clamp((scale - 0.32) / (1 - 0.32), 0, 1); // 0 at Moto3's own scale, 1 at MotoGP's
  // Moto3 Junior: chavales de 14-15 años, un escalón por debajo de un
  // novato de Moto3
  // Moto4 EC: chavales de 13-14, otro escalón por debajo
  const shift = categoryKey === "moto3junior" ? -7 : (categoryKey === "moto4ec" || categoryKey === "r3cup") ? -15 : Math.round(t * ROOKIE_MAX_SHIFT);
  return randInt(lo + shift, hi + shift);
}

// Nombres de los pilotos reales del juego: ningún regen se llama igual
let reservedRiderNames = null;
function isReservedRiderName(name) {
  if (!reservedRiderNames) {
    reservedRiderNames = new Set();
    Object.values(CATEGORY_DATA).forEach((c) => (c.teams || []).forEach((t) => (t.riders || []).forEach((r) => r?.name && reservedRiderNames.add(r.name))));
    [FREE_AGENT_LEGENDS_DATA, MOTO3JUNIOR_FREE_AGENTS, MOTO2ECH_FREE_AGENTS, MOTO4EC_FREE_AGENTS, R3CUP_FREE_AGENTS, STOCKECH_FREE_AGENTS, SUPERBIKES_FREE_AGENTS, WORLDWCR_FREE_AGENTS]
      .forEach((list) => (list || []).forEach((r) => r?.name && reservedRiderNames.add(r.name)));
  }
  return reservedRiderNames.has(name);
}

export function makeRookie(scale, categoryKey, gender = "M", opts = {}) {
  const resolvedScale = scale ?? 0.32;
  const resolvedCategoryKey = categoryKey || categoryKeyFromScale(resolvedScale);
  const isFemale = gender === "F";
  const nat = isFemale ? pickFemaleRookieNat() : pickRookieNat();
  let name = isFemale ? pickFemaleRookieName(nat) : pickRookieName(nat);
  for (let i = 0; i < 10 && isReservedRiderName(name); i++) name = isFemale ? pickFemaleRookieName(nat) : pickRookieName(nat);
  const photoId = pickRegenFacePhotoId(nat, gender);
  // Un fenómeno ya destaca de crío: algo más de nivel de partida
  const phenomBoost = () => (opts.phenom ? randInt(2, 5) : 0);
  const base = {
    name,
    nat,
    gender,
    age: resolvedCategoryKey === "moto4ec" ? randInt(13, 14) : resolvedCategoryKey === "r3cup" ? randInt(15, 17) : resolvedCategoryKey === "moto3junior" ? randInt(14, 15) : randInt(16, 18),
    potential: opts.phenom ? randInt(...PHENOM_POTENTIAL) : rollRookiePotential(),
    tecnica: rookieAttrRoll("tecnica", resolvedScale, resolvedCategoryKey) + phenomBoost(),
    ritmo: rookieAttrRoll("ritmo", resolvedScale, resolvedCategoryKey) + phenomBoost(),
    adelantamientos: rookieAttrRoll("adelantamientos", resolvedScale, resolvedCategoryKey) + phenomBoost(),
    mental: rookieAttrRoll("mental", resolvedScale, resolvedCategoryKey) + phenomBoost(),
    adaptabilidad: rookieAttrRoll("adaptabilidad", resolvedScale, resolvedCategoryKey) + phenomBoost(),
    fisico: rookieAttrRoll("fisico", resolvedScale, resolvedCategoryKey) + phenomBoost(),
    seasonPoints: 0,
    number: assignUniqueNumber([]),
    // Rolled once, right here, and never touched again — from this
    // point on it's just a normal field on the rider object, saved and
    // loaded with everything else about them, so the same face sticks
    // with this specific regen for their entire career in this save.
    // The region keeps the face's ethnicity honest for their flag
    // instead of, say, a Japanese rookie ending up with a clearly
    // European face — see data/regenFaceRegions.js for the mapping.
    // Female regens draw from their own separate folder
    // (public/assets/riders/regen/female/<region>/) rather than the
    // male one — different photo set entirely, not just a different
    // pick within the same one.
    // Solo caras que existen (ver data/regenFaceRegions.js); sin cara
    // adecuada, foto por defecto
    ...(photoId ? { photoId } : {}),
    // Una chica que empieza en la escalera mixta (Moto4, Junior, R3) sube
    // con las mismas reglas que los chicos (ver passesCrossoverGate)
    ...(isFemale && resolvedCategoryKey !== "worldwcr" ? { mixedLadder: true } : {}),
  };
  const withPotential = { id: nextRegenId(), ...base, ...initRiderPotentialFields(base), isNewTeamThisSeason: true };
  const finalized = finalizeRiderEconomics(withPotential, resolvedScale);
  return { ...finalized, prestige: initialRiderPrestige(finalized, resolvedCategoryKey) };
}

/** La clase de debutantes de la temporada. Solo se debuta en las
 * categorías de entrada: Moto4 EC, Moto3 Junior, R3 World Cup y
 * WorldWCR. El resto de categorías se nutre de las de abajo (escalera
 * Moto4 → Junior → Moto3 → Moto2 → MotoGP y R3 → WorldSPB → WorldSSP →
 * WorldSBK; ver PROMOTION_PAIRS en transferMarket.js).
 *
 * El tamaño de cada clase es el relevo que va a hacer falta en su
 * categoría (quien sale por edad + la rotación normal de ascensos y
 * bajas) MENOS el relevo que ya espera en la bolsa (entryBenchFor): los
 * debutantes de años anteriores y también los pilotos reales sin equipo.
 * Mientras haya fondo de sobra no se genera a nadie; los regens van
 * entrando a medida que ese fondo se agota. En la escalera mixta, ~8% son chicas.
 * Como mucho un fenómeno (potencial 87-95) por clase, y no todos los
 * años.
 *
 * Los debutantes van a la bolsa de libres: el director deportivo los
 * ve (en parte) en su panel y el mercado los ficha como a cualquiera. */
// extra: novatos de más cada año, haya o no huecos (los equipos eligen y
// en partidas largas no se agota el talento). phenom: probabilidad de que
// la hornada de esa cantera traiga un fenómeno (potencial 87-95): ~1,5 al
// año entre todas (antes uno como mucho, y solo la mitad de los años).
const ENTRY_CLASSES = {
  moto4ec: { turnover: 0.3, min: 6, max: 18, fallback: 12, extra: 4, phenom: 0.6 },
  moto3junior: { turnover: 0.1, min: 2, max: 8, fallback: 4, extra: 2, phenom: 0.45 },
  r3cup: { turnover: 0.15, min: 3, max: 9, fallback: 5, extra: 2, phenom: 0.3 },
  worldwcr: { turnover: 0.08, min: 2, max: 5, fallback: 3, extra: 1, phenom: 0.2 },
};
const MIXED_LADDER_FEMALE_SHARE = 0.08;

/** Relevo que ya espera en la bolsa para una cantera: pilotos libres que
 * el año que viene aún podrán correr en ella. Cada piloto cuenta para una
 * sola cantera: la de su hornada si aún no ha debutado; si no, la última
 * en la que corrió (o de la que viene).
 *   - Los que aún no han corrido (debutantes de hornadas anteriores y
 *     pilotos reales sin equipo) solo cuentan antes de su primer mercado:
 *     quien ya pasó uno sin que nadie le fichara es de los que sobraban
 *     (ROOKIE_SURPLUS) y no quita sitio a la hornada siguiente.
 *   - Los que ya corrieron y se quedaron sin equipo también: los equipos
 *     vuelven a tirar de ellos antes que de un debutante. En las canteras
 *     con límite de edad salen solos de la cuenta al cumplir años; en
 *     WorldWCR, que no lo tiene, solo cuentan (la mitad) el año en que se
 *     quedan libres, para que siga llegando alguna cara nueva. */
const AGE_CAPPED_ENTRY = new Set(["moto4ec", "moto3junior", "r3cup"]);
export function entryBenchFor(categoryKey, freeAgents) {
  let bench = 0;
  (freeAgents || []).forEach((r) => {
    if (r.retired) return;
    const hist = r.history || [];
    const fresh = !hist.length && !Object.values(r.careerRaces || {}).some((n) => n > 0);
    const home = fresh ? ((r._rookieClassSharedCategories || [])[0] || r._fromCategoryKey) : (hist.length ? hist[hist.length - 1].category : r._fromCategoryKey);
    if (home !== categoryKey || !isFreeAgentEligibleForCategory({ ...r, age: (r.age ?? 0) + 1 }, categoryKey)) return;
    const unsigned = r.seasonsUnsigned || 0;
    if (fresh) bench += unsigned < 1 ? 1 : 0;
    else if (AGE_CAPPED_ENTRY.has(categoryKey)) bench += 1;
    else if (unsigned <= 1) bench += 0.5;
  });
  return bench;
}

function rookieClassSize(categoryKey, cfg, ctx) {
  const teams = ctx?.teamsByCategory?.[categoryKey];
  if (!teams?.length) return clamp(cfg.fallback + randInt(-1, 1), cfg.min, cfg.max) + (cfg.extra || 0);
  const seats = teams.reduce((sum, t) => sum + rosterSize(t), 0);
  const riders = teams.flatMap((t) => t.riders || []);
  const emptySeats = Math.max(0, seats - riders.length);
  const agingOut = riders.filter((r) => agesOutNextSeason(r, categoryKey)).length;
  const waiting = entryBenchFor(categoryKey, ctx.freeAgents);
  const expected = (emptySeats + agingOut + seats * cfg.turnover) * (0.85 + Math.random() * 0.3);
  // (antes solo se descontaba la mitad de los regens en espera y nunca a
  // los reales, con un mínimo fijo por cantera: se generaban 23-30 al año
  // con decenas de pilotos sin equipo en la bolsa)
  // Un 30 % más de los que hacen falta: los equipos eligen
  return clamp(Math.round(expected * ROOKIE_SURPLUS - waiting), 0, Math.round(cfg.max * ROOKIE_SURPLUS)) + (cfg.extra || 0);
}
const ROOKIE_SURPLUS = 1.3;

export function generateRookieClass(seasonNumber, ctx = null) {
  const sizes = {};
  Object.entries(ENTRY_CLASSES).forEach(([ck, cfg]) => { sizes[ck] = rookieClassSize(ck, cfg, ctx); });
  const rookies = [];
  Object.entries(sizes).forEach(([ck, n]) => {
    const phenomAt = n > 0 && Math.random() < (ENTRY_CLASSES[ck].phenom || 0) ? randInt(0, n - 1) : -1;
    for (let i = 0; i < n; i++) {
      const gender = ck === "worldwcr" || Math.random() < MIXED_LADDER_FEMALE_SHARE ? "F" : "M";
      const rookie = makeRookie(CATEGORY_DATA[ck].scale, ck, gender, { phenom: i === phenomAt });
      rookies.push({ ...rookie, _rookieClassSeason: seasonNumber, _rookieClassSharedCategories: [ck] });
    }
  });
  return rookies;
}


export function makeLegend(base) {
  const withId = { ...base, id: nextId(), seasonPoints: 0, number: Number.isFinite(base.number) ? base.number : assignUniqueNumber([]) };
  const withPotential = { ...withId, ...initRiderPotentialFields(withId) };
  // Bug fixed: this always used MotoGP's own scale (1) for every
  // entry's market value and salary — fine back when this pool only
  // ever held actual MotoGP-tier veterans, but this same pool now also
  // holds much more modest prospects (the WorldWCR-eligible free
  // agents added alongside the category). Scale is the single biggest
  // multiplier in computeMarketValue/computeSalary, so a 24-37 average
  // rider still priced at MotoGP's scale came out worth millions.
  // Auto-detecting scale from current stats alone was tried and
  // reverted — it demoted young, high-potential-but-still-raw MotoGP
  // prospects (like Noah Dettwiler) below WorldWCR-tier riders, since a
  // rookie's current level doesn't reflect which category they're
  // actually destined for. So this follows the exact same pattern
  // prestige already uses on this same pool: an explicit value per
  // entry (only ever needed for the WorldWCR-tier additions so far),
  // falling back to MotoGP's scale for anyone who doesn't specify one
  // — every pre-existing entry keeps working exactly as before.
  const scale = base.scale ?? 1;
  const finalized = finalizeRiderEconomics(withPotential, scale, 0);
  // Every current entry in data/freeAgentLegends.js carries an explicit
  // prestige value precisely because this pool mixes real MotoGP-level
  // veterans with much younger Moto3/Moto2-tier prospects — always
  // scoring against "motogp"'s 120-200 range regardless of who it was
  // would badly overrate the younger ones. Only a future legend added
  // without an explicit value falls back to the formula (still using
  // motogp's range, since that's this pool's typical case).
  const prestige = Number.isFinite(base.prestige) ? base.prestige : initialRiderPrestige(finalized, "motogp");
  return { ...finalized, prestige };
}


export function seedLegendFreeAgents() {
  return [...FREE_AGENT_LEGENDS_DATA.map(makeLegend), ...seedMoto3JuniorFreeAgents(), ...seedMoto2EchFreeAgents(), ...seedMoto4EcFreeAgents(), ...seedR3CupFreeAgents(), ...seedStockEchFreeAgents(), ...seedNoSeatFreeAgents()];
}

/** Pilotos reales de WorldSBK y WorldWCR 2026 sin plaza fija (solo
 * hicieron sustituciones o wildcards): libres al empezar la partida,
 * con el precio y el prestigio de su categoría. */
export function seedNoSeatFreeAgents() {
  const seed = (list, k) => list.map((r) => {
    const legend = makeLegend({ ...r, scale: CATEGORY_DATA[k].scale, _fromCategoryKey: k });
    return { ...legend, prestige: initialRiderPrestige(legend, k) };
  });
  return [...seed(SUPERBIKES_FREE_AGENTS, "superbikes"), ...seed(WORLDWCR_FREE_AGENTS, "worldwcr")];
}

/** Pilotos de Moto2 ECh 2026 que solo corrieron rondas sueltas: libres
 * al empezar, con el precio y el prestigio de su categoría. */
export function seedMoto2EchFreeAgents() {
  return MOTO2ECH_FREE_AGENTS.map((r) => {
    const legend = makeLegend({ ...r, scale: CATEGORY_DATA.moto2ech.scale, _fromCategoryKey: "moto2ech" });
    return { ...legend, prestige: initialRiderPrestige(legend, "moto2ech") };
  });
}

/** Inscritos de Moto4 EC 2026 que no puntuaron: libres al empezar
 * (reserva para sustituciones y para el futuro). */
export function seedMoto4EcFreeAgents() {
  return MOTO4EC_FREE_AGENTS.map((r) => {
    const legend = makeLegend({ ...r, scale: CATEGORY_DATA.moto4ec.scale, _fromCategoryKey: "moto4ec" });
    return { ...legend, prestige: initialRiderPrestige(legend, "moto4ec") };
  });
}

/** Pilotos de la R3 World Cup 2026 que no acabaron la temporada: libres. */
export function seedR3CupFreeAgents() {
  return R3CUP_FREE_AGENTS.map((r) => {
    const legend = makeLegend({ ...r, scale: CATEGORY_DATA.r3cup.scale, _fromCategoryKey: "r3cup" });
    return { ...legend, prestige: initialRiderPrestige(legend, "r3cup") };
  });
}

/** Inscritos de la Stock ECh 2026 que no puntuaron: libres (reserva). */
export function seedStockEchFreeAgents() {
  return STOCKECH_FREE_AGENTS.map((r) => {
    const legend = makeLegend({ ...r, scale: CATEGORY_DATA.stockech.scale, _fromCategoryKey: "stockech" });
    return { ...legend, prestige: initialRiderPrestige(legend, "stockech") };
  });
}

/** Pilotos de Moto3 Junior 2026 sin plaza fija al empezar la partida. */
export function seedMoto3JuniorFreeAgents() {
  return MOTO3JUNIOR_FREE_AGENTS.map((r) => makeLegend({ ...r, scale: CATEGORY_DATA_SCALE_MOTO3JUNIOR, prestige: 14, _fromCategoryKey: "moto3junior" }));
}

/* One-off signing fee for bringing in a substitute — a team with no
   budget or no eligible free agent simply races short a rider instead of
   magically affording (or being allowed) one. */

