import { aiSpendingReserve, factoryUpkeep, seasonRoundCount } from "./economy.js";
import { managerProjectCostFactor, managerProjectRiskDelta } from "./managerProfile.js";
import { AREA_BASE, AREA_PRIMARY_PAIR, AREA_SECONDARY_PAIR, AREA_WEIGHT, BIKE_AREA_KEYS } from "../data/bikeAreas.js";
import { projectBlockReason, projectGainMult, rolloverScale, specAreas, teamCategoryKey } from "./bikeRegulations.js";
import { bikeConfidenceNow, brandCharacter, confidenceCeiling, ridingStyle } from "./bikeConfidence.js";
import { concessionRulesFor } from "./motogpConcessions.js";
import { WAREHOUSE_BASE_COST } from "../data/warehouseParts.js";
import { clamp, pick, randInt } from "./random.js";
import { urgentWarehouseProduction, warehouseCost } from "./warehouseEngine.js";
import { rdStaffFactors, staffLevelOf } from "./staff.js";

// One warehouse part per development area — reused everywhere a package
// needs to know which physical stock it draws from.
export const AREA_TO_WAREHOUSE_PART = { motor: "motor", chasis: "chasis", aero: "carenado", electronica: "electronica", freno: "freno" };

/** A save created before "suspensión" was renamed to "freno" still has
 * `bike.suspension` instead of `bike.freno` — this silently migrates it
 * wherever a bike object is read, so an old save never produces NaN
 * instead of a real average/capacity. */
function migrateBike(bike) {
  if (!bike) return bike;
  if (bike.freno != null) return bike;
  if (bike.suspension == null) return bike;
  const { suspension, ...rest } = bike;
  return { ...rest, freno: suspension };
}

/** Nivel de la moto: media de sus áreas, cada una con su peso (AREA_WEIGHT). */
export function bikeAvg(bike) {
  const b = migrateBike(bike);
  return BIKE_AREA_KEYS.reduce((s, k) => s + (b[k] ?? 60) * AREA_WEIGHT[k], 0);
}

/* ======================================================================
   TEAM R&D STATE — techBase (hidden), factory level, staff level.
   ======================================================================
   Every team has a hidden Base Tecnológica per area — the accumulated
   engineering knowledge behind the visible bike. The bike itself is just
   this season's expression of that knowledge (see rolloverBike). Older
   save files won't have techBase/factory/staff yet, so `ensureRD` fills
   in sensible defaults from what IS on the team without ever mutating
   the team in place — callers persist the result themselves. */
export function ensureRD(team) {
  const rawTechBase = team.techBase || {};
  const techBase = {};
  BIKE_AREA_KEYS.forEach((k) => {
    techBase[k] = rawTechBase[k] != null
      ? clamp(rawTechBase[k], 0, 99)
      : clamp(Math.round((team.bike?.[k] ?? 60) * (team.rdVersion >= 2 ? 1 : 0.85)), 1, 99);
  });
  const isBig = team.tier === "Fábrica" || team.tier === "Puntero";
  const factory = team.factory || { level: isBig ? 55 : 35, upgrading: null };
  // El nivel de Staff sale de las personas que lo forman (utils/staff.js);
  // solo una partida sin personal todavía usa el nivel antiguo
  const staff = Array.isArray(team.staffMembers) && team.staffMembers.length
    ? { level: staffLevelOf(team), upgrading: null }
    : (team.staff || { level: isBig ? 50 : 35, upgrading: null });
  return { techBase, factory, staff };
}

/* Technical capacity: how much R&D a team can run at once. Now driven
   entirely by Factory level, Staff level and sporting prestige (the old
   "budget ratio" bonus is gone — capacity is an infrastructure property,
   not a cashflow one). `liveBudget` is accepted for call-site
   compatibility but no longer used in the formula. */
export function computeTechCapacity(team, liveBudget) {
  const { factory, staff } = ensureRD(team);
  const tierBase = (team.tier === "Fábrica" || team.tier === "Puntero") ? 60 : 45;
  const factoryBonus = Math.round(factory.level * 0.55);
  const staffBonus = Math.round(staff.level * 0.35);
  const prestigeBonus = Math.round(((team.facilitiesRating ?? 60) - 60) * 0.3);
  // Equipo oficial de MotoGP: datos de sus satélites (+) y la prioridad
  // en paquetes que les haya dado (−) — ver utils/satelliteRelations.js
  const satellites = (team.satelliteData?.bonus || 0) - (team.satelliteData?.cost || 0);
  return clamp(tierBase + factoryBonus + staffBonus + prestigeBonus + satellites, 40, 220);
}

export function usedCapacity(team) {
  return (team.activeProjects || []).reduce((s, p) => s + p.capacity, 0);
}

/* Non-linear R&D cost curve: cheap/fast/high-yield near the bottom,
   brutally expensive/slow/marginal near the cap (99). `currentLevel` is
   the bike's current value for development projects, or the team's
   hidden Base Tecnológica for research projects. Staff speeds projects
   up and improves their yield; Staff + Factory + sporting prestige all
   reduce risk — the best-run teams can attempt more ambitious projects
   more safely than a small team chasing the same gain. */
export function projectSpec(area, currentLevel, kind, scale, team) {
  const cfg = AREA_BASE[area];
  const t = clamp(currentLevel, 0, 99) / 99;
  const difficulty = Math.pow(t, 2.3);
  const { factory } = team ? ensureRD(team) : { factory: { level: 40 } };
  // El personal de esa área (jefe de área + director técnico) decide
  // cuánto sale, lo rápido que sale y lo fiable que es
  const people = team ? rdStaffFactors(team, area) : { quality: 40, speed: 40, safety: 40 };

  // (más suave que antes, 1 + d×11: arriba del todo cada proyecto costaba
  // casi diez veces más y la parrilla apenas se movía en una temporada)
  const moneyMult = 1 + difficulty * 7;
  // Concesiones de una marca recién llegada a MotoGP (utils/manufacturerEntries.js):
  // más rendimiento y algo más baratos los proyectos hasta que alcanza al resto
  const concessions = (team?.concessions?.seasonsLeft ?? 0) > 0;
  // Conocimiento técnico del mánager (solo en el equipo del jugador)
  const money = Math.round(cfg.money * moneyMult * scale * (concessions ? 0.85 : 1) * managerProjectCostFactor(team?.managerAttrs));

  const gpBase = clamp(Math.round(2 + difficulty * 7), 2, 9);
  const gp = clamp(gpBase - Math.round(people.speed / 35), 1, 9);

  const capacity = kind === "dev" ? cfg.devCap : cfg.resCap;

  // La investigación ya cuenta de verdad para la moto del año siguiente
  // (rolloverBike parte de la Base Tecnológica), así que rinde parecido
  // al desarrollo: más lenta de aprovechar, pero entera y permanente
  // Rendimientos decrecientes, pero sin hundirse cerca del techo: a 90 una
  // pieza da +3 (antes +2) y a 75, +4. Un equipo que invierte bien puede
  // ganar 3-6 puntos de moto en una temporada
  const gainBase = kind === "dev"
    ? clamp(Math.round(5 * (1 - difficulty * 0.7)) + 1, 1, 7)
    : clamp(Math.round(4.5 * (1 - difficulty * 0.7)) + 1, 1, 6);
  // (reglamento: en las motos de calle homologadas el desarrollo rinde la mitad)
  // Lo fácil se saca primero: cada paquete ya montado esta temporada en
  // esa área hace que el siguiente rinda menos (antes una moto muy atrasada
  // ganaba 10-11 puntos en un año a base de encadenar piezas baratas)
  const installedHere = kind === "dev" ? (team?.seasonPackages?.[area] || 0) : 0;
  const gain = Math.max(1, Math.round(gainBase * clamp(1 + (people.quality - 55) * 0.008, 0.75, 1.35) * (concessions ? 1.35 : 1) * (team ? projectGainMult(team) : 1) / (1 + installedHere * 0.35)));

  const prestige = team?.facilitiesRating ?? 60;
  // Lo que aportan los pilotos (probador y titulares), ver devFeedback
  const fb = team ? devFeedback(team) : null;
  // Riesgo: la probabilidad de que la pieza no dé lo prometido. Revisado:
  // antes salía entre el 3 y el 12 % para todo el mundo (en las categorías
  // pequeñas, siempre el mínimo) y el mejor equipo tenía MÁS riesgo que el
  // peor, porque casi solo contaba el nivel de la moto. Ahora manda la
  // gente: con un personal de primera ronda el 10 %; con uno normal, el
  // 20 %; con uno flojo, el 30 % o más. Apurar una moto ya muy buena sigue
  // siendo más difícil, y el probador y los pilotos lo bajan.
  const failChance = clamp(
    0.40 + difficulty * 0.40 - people.safety * 0.006 - factory.level * 0.001 - clamp((prestige - 60) * 0.001, -0.05, 0.05) + managerProjectRiskDelta(team?.managerAttrs) + (fb?.riskDelta ?? 0),
    0.06, 0.55
  );

  return { money, gp, capacity, gain: fb ? Math.max(1, Math.round(gain * fb.gainMult)) : gain, failChance };
}

/* ======================================================================
   PILOTOS EN EL DESARROLLO
   ======================================================================
   - El probador (solo los equipos de fábrica de MotoGP): sus kilómetros
     acortan los proyectos y bajan el riesgo de que salgan mal, y con él
     las pruebas de pretemporada leen mejor los prototipos. Cuanto más
     técnico y más experto, más aporta. Lesionado o sustituyendo a un
     titular, no prueba.
   - Los titulares: uno técnico y con años en la marca encamina mejor
     las piezas (algo más de ganancia y menos riesgo); un novato o
     recién llegado, peor.
   - Cada pieza tiene su carácter: motor y frenada hacen la moto más
     agresiva; chasis y aerodinámica, más de paso por curva. Al montarla,
     al piloto que le va ese estilo le gusta y al otro no tanto. */
/* ======================================================================
   HORQUILLA DE BANCO (MotoGP)
   ======================================================================
   En MotoGP un paquete o un prototipo no llega con su ganancia exacta a
   la vista: el banco de pruebas y la simulación dan una horquilla
   ("entre +1 y +5") y solo rodándolo en pista se estrecha (ver
   utils/motogpTesting.js). Cuanto mejores la fábrica y el personal, más
   estrecha sale. est = { c: centro, w: media anchura, n: lecturas en
   pista, downsideSeen, opinions }. */
export function usesBenchEstimates(team) {
  return teamCategoryKey(team) === "motogp";
}

export function benchWidth(team) {
  const { factory, staff } = ensureRD(team);
  const infra = (factory.level + staff.level) / 2;
  return Math.round(clamp(4.6 - infra * 0.035, 1.4, 4.6) * 10) / 10;
}

export function makeEstimate(trueVal, width) {
  const c = trueVal + (Math.random() * 2 - 1) * width * 0.7;
  return { c: Math.round(c * 10) / 10, w: width, n: 0, downsideSeen: false, opinions: [] };
}

/** La horquilla que se enseña, en números enteros. */
export function estimateRange(est) {
  if (!est) return null;
  return { lo: Math.round(est.c - est.w), hi: Math.round(est.c + est.w) };
}

/** Lo que cree la IA que da una pieza: sus propios test (más con
 * probador) acercan la lectura a la verdad, pero no del todo. */
function aiPerceivedGain(item, trueVal, team) {
  if (!item.est) return trueVal;
  const keep = availableTestRider(team) ? 0.45 : 0.7;
  return trueVal + (item.est.c - trueVal) * keep;
}

export function availableTestRider(team) {
  const tr = team?.testRider;
  if (!tr) return null;
  if (tr.injury && tr.injury.sidelined && tr.injury.gpRemaining > 0) return null;
  if (Object.values(team.substitutes || {}).some((s) => s?.id === tr.id)) return null;
  return tr;
}

const veteran = (r) => clamp(((r?.age ?? 25) - 20) * 5, 0, 100);

/** Calidad de un piloto como probador, 0-1. */
export function testRiderQuality(r) {
  if (!r) return 0;
  return clamp(((r.tecnica ?? 60) * 0.35 + (r.mental ?? 60) * 0.25 + (r.adaptabilidad ?? 60) * 0.15 + veteran(r) * 0.25) / 100, 0, 1);
}

/** Lo que aporta un titular al desarrollo, 0-1 (0.75 es lo normal en un
 * piloto asentado en su equipo). */
export function riderFeedbackQuality(r, team) {
  if (!r) return 0.75;
  // Sin registro de confianza todavía (antes de su primera carrera con el
  // equipo): quien ya estaba en él conoce la moto; el recién llegado, no.
  // (antes todos contaban como recién llegados hasta el primer GP)
  const rec = r.bikeConf;
  const knowsBrand = rec ? (rec.brand && rec.brand === team?.manufacturer ? clamp(rec.v ?? 60, 0, 100) : 30) : (r.isNewTeamThisSeason ? 30 : 85);
  return clamp(((r.tecnica ?? 60) * 0.35 + (r.mental ?? 60) * 0.25 + knowsBrand * 0.25 + veteran(r) * 0.15) / 100, 0, 1);
}

export function devFeedback(team) {
  const tester = availableTestRider(team);
  const qt = tester ? testRiderQuality(tester) : 0;
  const riders = (team?.riders || []).filter((r) => !r.onLoan);
  const qr = riders.length ? riders.reduce((s, r) => s + riderFeedbackQuality(r, team), 0) / riders.length : 0.75;
  // Concesiones de MotoGP: cuántos neumáticos de test tiene la marca y si
  // puede probar con sus titulares (rango D)
  const conc = concessionRulesFor(team);
  const testSpeed = conc?.testSpeed ?? 1;
  return {
    tester, testerQuality: qt, ridersQuality: qr,
    // probabilidad de que un proyecto avance una semana extra
    speedChance: clamp((tester ? (0.1 + qt * 0.3) * testSpeed : 0) + (conc?.raceRiderTests ? 0.12 : 0), 0, 0.6),
    riskDelta: (tester ? -(0.02 + qt * 0.05) : 0) - clamp((qr - 0.75) * 0.12, -0.02, 0.02),
    gainMult: clamp(1 + (qr - 0.75) * 0.4, 0.92, 1.08),
    // error de las pruebas de pretemporada
    noiseMult: (tester ? 1 - qt * 0.45 : 1) * clamp(1.19 - qr * 0.25, 0.9, 1.08) * (conc?.raceRiderTests ? 0.85 : 1),
  };
}

/** Carácter de una pieza: +1 la hace más agresiva (motor, frenada),
 * -1 más de paso por curva (chasis, aerodinámica), 0 la electrónica. */
export function partCharacter(area) {
  if (area === "motor" || area === "freno") return 1;
  if (area === "chasis" || area === "aero") return -1;
  return 0;
}

/** Cuánta confianza gana o pierde un piloto al montar la pieza (±5). */
export function partFeelDelta(rider, area, gain) {
  const c = partCharacter(area) * Math.sign(gain || 0);
  if (!c || !rider) return 0;
  return clamp(Math.round(c * ridingStyle(rider) * (1 + Math.min(Math.abs(gain), 6) * 0.25)), -5, 5);
}

function applyPartFeel(team, pkg) {
  const categoryKey = team.categoryKey;
  if (!categoryKey) return team;
  const riders = (team.riders || []).map((r) => {
    const d = partFeelDelta(r, pkg.area, pkg.gain);
    if (!d) return r;
    const now = bikeConfidenceNow(r, team, { categoryKey });
    if (now == null) return r;
    const prev = r.bikeConf;
    const key = `${categoryKey}|${team.logoId || team.name || team.id}`;
    const same = prev && prev.key === key;
    return { ...r, bikeConf: { v: Math.round(clamp(now + d, 5, 100) * 10) / 10, key, brand: team.manufacturer ?? null, cat: categoryKey, season: same ? prev.season ?? null : null, ceiling: same && Number.isFinite(prev.ceiling) ? prev.ceiling : confidenceCeiling(r, team, categoryKey) } };
  });
  return { ...team, riders };
}

/* Wildcards del probador (MotoGP): las que permita el rango de
   concesiones de la marca (A ninguna, B 3, C y D 6; ver
   utils/motogpConcessions.js) y como mucho 2 en un mismo GP (si se
   apuntan más, corren los dos primeros y los demás conservan la suya). Corre un GP con la moto del equipo y suma puntos
   para él, pero no para el equipo ni para sus premios o patrocinadores;
   llevar la tercera moto cuesta medio fin de semana de estructura
   (utils/economy.js#wildcardEntryCost) y esa semana los proyectos en
   marcha avanzan una semana más. */
export const WILDCARDS_PER_GP = 2;

/** Wildcards que permite el reglamento a este equipo esta temporada. */
export function wildcardsAllowed(team, categoryKey = "motogp") {
  return concessionRulesFor(team, categoryKey)?.wildcards ?? 3;
}

export function canEnterWildcard(team, categoryKey) {
  return categoryKey === "motogp" && !!availableTestRider(team) && (team.wildcardsUsed || 0) < wildcardsAllowed(team, categoryKey);
}

/** La IA decide si su probador corre el próximo GP: lo reparte en la
 * temporada y lo prefiere con proyectos en marcha. */
export function aiConsiderWildcard(team, ctx) {
  if (team.wildcardNext || !canEnterWildcard(team, ctx.categoryKey)) return team;
  const left = wildcardsAllowed(team, ctx.categoryKey) - (team.wildcardsUsed || 0);
  const roundsLeft = Math.max(1, (ctx.totalRounds ?? 20) - (ctx.roundIndex ?? 0) - 1);
  const busy = (team.activeProjects || []).length > 0 ? 1.3 : 0.6;
  return Math.random() < Math.min(1, (left / roundsLeft) * busy) ? { ...team, wildcardNext: true } : team;
}

/* Qué sale de un proyecto. Con probabilidad `riskChance` la pieza no da
   lo prometido, y entonces (de cada 20 veces):
     - 7, parcial: rinde un 70 %;
     - 5, limitado: rinde un 40 %;
     - 4, fallo técnico: no mejora nada;
     - 4, paso atrás: va peor que la que había (-1 a -3).
   Antes casi todo lo que fallaba era «parcial» y un paso atrás salía una
   vez de cada cien proyectos. Quien la prueba decide si la monta. Y de
   vez en cuando, un acierto: +50 % (hasta +3). */
function resolveProjectOutcome(expectedGain, riskChance) {
  // De vez en cuando, un acierto: la pieza da la mitad más de lo previsto
  // (entre +1 y +3; antes era el doble y una sola pieza podía dar +10 o
  // +12). Más probable cuanto más arriesgado era el proyecto
  if (Math.random() < 0.05 + riskChance * 0.25) return { gain: expectedGain + clamp(Math.round(expectedGain * 0.5), 1, 3), tier: "acierto" };
  if (Math.random() >= riskChance) return { gain: expectedGain, tier: "completo" };
  const roll = Math.random();
  if (roll < 0.35) return { gain: Math.max(1, Math.round(expectedGain * 0.7)), tier: "parcial" };
  if (roll < 0.60) return { gain: Math.max(1, Math.round(expectedGain * 0.4)), tier: "limitado" };
  if (roll < 0.80) return { gain: 0, tier: "fallo técnico" };
  return { gain: -randInt(1, 3), tier: "paso atrás" };
}

/* Can `team` afford and fit a new project of `kind` in `area` right now?
   Returns the project spec if so, or null if blocked by capacity, budget,
   or an already-running project of the same kind+area. */
export function canStartProject(team, area, kind, budgetAvailable, scale) {
  const alreadyActive = (team.activeProjects || []).some((p) => p.area === area && p.kind === kind);
  if (alreadyActive) return null;
  // Reglamento técnico de la categoría (utils/bikeRegulations.js)
  if (projectBlockReason(team, area, kind)) return null;
  const { techBase } = ensureRD(team);
  const currentLevel = kind === "dev" ? team.bike[area] : techBase[area];
  const spec = projectSpec(area, currentLevel, kind, scale, team);
  const cap = computeTechCapacity(team, budgetAvailable);
  const free = cap - usedCapacity(team);
  if (spec.capacity > free) return null;
  // Los proyectos se pagan primero del fondo de I+D y el resto, del presupuesto
  if (spec.money > budgetAvailable + playerDevFund(team)) return null;
  return spec;
}

export function startProjectOnTeam(team, area, kind, spec) {
  const project = { area, kind, remaining: spec.gp, totalGp: spec.gp, capacity: spec.capacity, gain: spec.gain, failChance: spec.failChance, money: spec.money };
  const researchSpendThisSeason = kind === "research" ? (team.researchSpendThisSeason || 0) + spec.money : (team.researchSpendThisSeason || 0);
  return { ...team, activeProjects: [...(team.activeProjects || []), project], researchSpendThisSeason };
}

/**
 * Whether a completed DEVELOPMENT package also hurts a related area, and
 * by how much — never guaranteed (a clean package with no downside at
 * all is a real possible outcome), rolled independently every time.
 * Both the chance of a downside happening AND how big it is shrink the
 * more thoroughly the project was run — better factory, better staff,
 * more money, more time — but nothing ever makes it literally
 * impossible; a rushed, cut-price project into an already-mature area
 * is the riskiest combination of all.
 *
 * Which area gets hit: 90% of the time it's the area's real engineering
 * pairing (data/bikeAreas.js's AREA_PRIMARY_PAIR — more power upsets
 * chassis balance, a new aero package changes braking stability...),
 * 10% of the time it's genuinely any other area at random, because nothing
 * on a bike is ever completely isolated from the rest.
 */
export function rollPackageDownside(area, gain, project, team) {
  const { factory, staff } = ensureRD(team);
  const infra = (factory.level + staff.level) / 2;
  const moneyFactor = clamp((project.money || 0) / (AREA_BASE[area].money * 3), 0, 1);
  const timeFactor = clamp((project.totalGp || 1) / 9, 0, 1);
  const investFactor = (moneyFactor + timeFactor) / 2;

  const downsideChance = clamp(0.55 - infra * 0.0035 - investFactor * 0.28, 0.05, 0.55);
  if (Math.random() > downsideChance) return null;

  const primary = AREA_PRIMARY_PAIR[area];
  const secondary = AREA_SECONDARY_PAIR[area];
  // Una pieza única del reglamento (el motor de Moto2...) no la toca nadie
  const locked = specAreas(teamCategoryKey(team));
  let downsideArea;
  if (Math.random() < 0.9) {
    downsideArea = primary;
  } else if (secondary && Math.random() < 0.5) {
    downsideArea = secondary;
  } else {
    const others = BIKE_AREA_KEYS.filter((a) => a !== area && a !== primary && a !== secondary);
    downsideArea = pick(others.length ? others : BIKE_AREA_KEYS.filter((a) => a !== area));
  }
  if (locked.includes(downsideArea)) return null;

  const magnitudeFraction = clamp(0.35 - infra * 0.0026 - investFactor * 0.2, 0.04, 0.35);
  const amount = Math.max(1, Math.round(gain * magnitudeFraction));
  return { area: downsideArea, amount };
}

/* Ticks every active project on `team` down by one race. Finished
   projects resolve success/partial/limited/failed and apply their
   effect:
     - Development raises the current bike value in that area AND banks
       ~20-25% of the gain permanently into the hidden Base Tecnológica —
       developing is never wasted effort, it always leaves some lasting
       knowledge behind.
     - Research never touches the current bike; it goes straight into the
       Base Tecnológica, preparing next season's bike. */
export function advanceTeamProjects(team, { wildcard = false } = {}) {
  const { techBase: baseTechBase } = ensureRD(team);
  const { speedChance } = devFeedback(team);
  const arrivals = [];
  const remaining = [];
  const techBase = { ...baseTechBase };
  const pendingPackages = [...(team.pendingPackages || [])];
  const pendingPrototypes = [...(team.pendingPrototypes || [])];
  const bench = usesBenchEstimates(team) ? benchWidth(team) : 0;
  (team.activeProjects || []).forEach((p) => {
    // Los kilómetros del probador (y una wildcard) adelantan trabajo
    const rem = p.remaining - 1 - (Math.random() < speedChance ? 1 : 0) - (wildcard ? 1 : 0);
    if (rem > 0) { remaining.push({ ...p, remaining: rem }); return; }
    const { gain: actualGain, tier } = resolveProjectOutcome(p.gain, p.failChance);
    if (p.kind === "dev") {
      // Permanent knowledge is always banked, whether this specific
      // package ends up installed or discarded later — developing is
      // never wasted effort.
      const permanentGain = Math.max(0, Math.round(actualGain * (0.20 + Math.random() * 0.05)));
      techBase[p.area] = clamp(techBase[p.area] + permanentGain, 0, 99);
      // Un paso atrás ya es en sí la contrapartida
      const downside = actualGain > 0 ? rollPackageDownside(p.area, actualGain, p, team) : null;
      pendingPackages.push({
        id: `pkg-${p.area}-${Date.now()}-${Math.round(Math.random() * 100000)}`,
        area: p.area, gain: actualGain, tier,
        downsideArea: downside?.area ?? null, downsideAmount: downside?.amount ?? 0,
        ...(bench ? { est: makeEstimate(actualGain, bench) } : {}),
      });
      arrivals.push({ area: p.area, kind: "dev", success: tier === "completo" || tier === "acierto", tier, gain: actualGain, pending: true });
    } else {
      // Research no longer banks straight into the Base Tecnológica —
      // it becomes a prototype waiting to be tested in preseason
      // (utils/bikeDevelopment.js's testPrototype/applyPrototype below)
      // before it's trusted with next year's bike. Can carry its own
      // downside too, exactly like a development package can.
      const downside = actualGain > 0 ? rollPackageDownside(p.area, actualGain, p, team) : null;
      pendingPrototypes.push({
        id: `proto-${p.area}-${Date.now()}-${Math.round(Math.random() * 100000)}`,
        area: p.area, trueGain: actualGain, tier,
        downsideArea: downside?.area ?? null, downsideAmount: downside?.amount ?? 0,
        ...(bench ? { est: makeEstimate(actualGain, bench) } : {}),
      });
      arrivals.push({ area: p.area, kind: "research", success: tier === "completo" || tier === "acierto", tier, gain: actualGain, pending: true });
    }
  });
  return { team: { ...team, techBase, activeProjects: remaining, pendingPackages, pendingPrototypes }, arrivals };
}

// Season-transition catch-up: enough real-world weeks pass between one
// season ending and the next starting that anything still "in
// progress" purely because the calendar ran out — Investigación
// (kind: "research", tested as a prototype next preseason rather than
// installed mid-season) and Factory/Staff upgrades — has clearly had
// time to finish for real by the time the new season begins. Rather
// than leaving it stuck at whatever `remaining` it happened to be on
// (or silently discarding it), this force-resolves it right now, using
// the exact same outcome logic advanceTeamProjects/advanceFacilityUpgrades
// already use when a project naturally reaches zero.
//
// Desarrollo (kind: "dev") is deliberately left untouched — it's meant
// to be tested and installed on THIS season's bike while there are
// still races left to prove it out, not fast-forwarded into existence
// with no on-track validation behind it. An unfinished dev project
// just keeps counting down into the new season exactly like it would
// have anyway.
export function completeAllPendingResearchAndFacilities(team) {
  const { factory, staff, techBase: baseTechBase } = ensureRD(team);
  const arrivals = [];
  const techBase = { ...baseTechBase };
  const pendingPrototypes = [...(team.pendingPrototypes || [])];
  const remaining = [];

  (team.activeProjects || []).forEach((p) => {
    if (p.kind !== "research" || p.remaining <= 0) { remaining.push(p); return; }
    const { gain: actualGain, tier } = resolveProjectOutcome(p.gain, p.failChance);
    const downside = actualGain > 0 ? rollPackageDownside(p.area, actualGain, p, team) : null;
    pendingPrototypes.push({
      id: `proto-${p.area}-${Date.now()}-${Math.round(Math.random() * 100000)}`,
      area: p.area, trueGain: actualGain, tier,
      downsideArea: downside ? downside.area : null, downsideAmount: downside ? downside.amount : 0,
      ...(usesBenchEstimates(team) ? { est: makeEstimate(actualGain, benchWidth(team)) } : {}),
    });
    arrivals.push({ area: p.area, kind: "research", success: tier === "completo" || tier === "acierto", tier, gain: actualGain, pending: true, caughtUpAtSeasonEnd: true });
  });

  function completeFacility(facility, kind) {
    if (!facility.upgrading) return facility;
    const newLevel = clamp(facility.level + facility.upgrading.gain, 0, 99);
    arrivals.push({ kind, gain: facility.upgrading.gain, newLevel, caughtUpAtSeasonEnd: true });
    return { level: newLevel, upgrading: null };
  }
  const nextFactory = completeFacility(factory, "factory");
  const nextStaff = completeFacility(staff, "staff");

  return { team: { ...team, techBase, activeProjects: remaining, pendingPrototypes, factory: nextFactory, staff: nextStaff }, arrivals };
}

/**
 * Installs an accepted pending package — applies its gain (and downside,
 * if any) to the current bike, retires whatever was in that slot before
 * with a partial refund, and consumes the two manufactured parts (one
 * per bike) it needed. Returns the team unchanged if there still aren't
 * enough parts in stock — the caller is expected to queue production
 * first (see App.jsx's installPackage / aiDecidePendingPackages below).
 */
export function installPendingPackage(team, packageId) {
  const pkg = (team.pendingPackages || []).find((p) => p.id === packageId);
  if (!pkg) return team;
  const part = AREA_TO_WAREHOUSE_PART[pkg.area];
  const wh = team.warehouse;
  if (!wh || (wh[part]?.stock ?? 0) < 2) return team;

  const refund = Math.round((WAREHOUSE_BASE_COST[part] || 0) * 0.32 * 2);
  const newWarehouse = { ...wh, [part]: { ...wh[part], stock: wh[part].stock - 2 } };
  const bike = { ...team.bike };
  bike[pkg.area] = clamp(bike[pkg.area] + pkg.gain, 1, 99);
  if (pkg.downsideArea) bike[pkg.downsideArea] = clamp(bike[pkg.downsideArea] - pkg.downsideAmount, 1, 99);
  const pendingPackages = (team.pendingPackages || []).filter((p) => p.id !== packageId);
  // La actualización aerodinámica del año (reglamento de MotoGP)
  const aeroUpdatesUsed = (team.aeroUpdatesUsed || 0) + (pkg.area === "aero" ? 1 : 0);
  const seasonPackages = { ...(team.seasonPackages || {}), [pkg.area]: ((team.seasonPackages || {})[pkg.area] || 0) + (pkg.gain > 0 ? 1 : 0) };
  // A cada piloto le gusta más o menos según su estilo
  return applyPartFeel({ ...team, bike, warehouse: newWarehouse, budget: (team.budget || 0) + refund, pendingPackages, aeroUpdatesUsed, seasonPackages }, pkg);
}

/** Discards a pending package with no changes to the bike at all — the
 * money and time already spent on the R&D project itself are a sunk
 * cost either way (the permanent knowledge gain already happened in
 * advanceTeamProjects above), but nothing forces a team to actually
 * field a package that would hurt more than it helps. */
export function discardPendingPackage(team, packageId) {
  return { ...team, pendingPackages: (team.pendingPackages || []).filter((p) => p.id !== packageId) };
}

/**
 * The player approves a pending package. If both parts are already in
 * stock it installs immediately; otherwise it queues the production
 * needed (reusing the normal, non-urgent warehouse queue) and marks the
 * package as approved-and-waiting — see processApprovedPackages, which
 * finishes the job automatically the moment enough stock is ready.
 */
export function acceptPendingPackage(team, packageId, queueWarehouseProductionFn) {
  const pkg = (team.pendingPackages || []).find((p) => p.id === packageId);
  if (!pkg) return team;
  const part = AREA_TO_WAREHOUSE_PART[pkg.area];
  const stock = team.warehouse?.[part]?.stock ?? 0;
  if (stock >= 2) return installPendingPackage(team, packageId);

  const needed = 2 - stock;
  let warehouse = team.warehouse;
  for (let i = 0; i < needed; i++) warehouse = queueWarehouseProductionFn(warehouse, part);
  const pendingPackages = team.pendingPackages.map((p) => (p.id === packageId ? { ...p, approved: true } : p));
  return { ...team, warehouse, pendingPackages };
}

/** Checked once per race for the player: any package already approved
 * and waiting on production installs itself the instant both parts are
 * ready in the warehouse — no need to come back and click anything a
 * second time. */
export function processApprovedPackages(team) {
  let current = team;
  (current.pendingPackages || []).filter((p) => p.approved).forEach((pkg) => {
    const part = AREA_TO_WAREHOUSE_PART[pkg.area];
    if ((current.warehouse?.[part]?.stock ?? 0) >= 2) current = installPendingPackage(current, pkg.id);
  });
  return current;
}

/**
 * AI teams don't get a review screen — they decide immediately: accept
 * a package whose net effect (gain minus a slightly risk-averse view of
 * the downside) is positive, queuing urgent production if the parts
 * aren't in stock yet rather than leaving it to linger forever; discard
 * anything that would do more harm than good.
 */
export function aiDecidePendingPackages(team, notifQueue, categoryKey, scale) {
  let current = team;
  const tolerance = DEV_PROFILES[devProfileOf(team)]?.pkgTolerance ?? 0;
  const { factory, staff } = ensureRD(team);
  // Una pieza que va hacia atrás no siempre se detecta: con peor fábrica
  // y personal, más fácil que el equipo la monte creyendo que funciona
  const misreadChance = clamp(0.4 - ((factory.level + staff.level) / 2) * 0.004, 0.08, 0.4);
  (current.pendingPackages || []).slice().forEach((pkg) => {
    // MotoGP: la IA tampoco sabe lo que da la pieza; decide con lo que le
    // han dicho sus test (y la contrapartida, solo si la han detectado)
    if (pkg.est) {
      const seenDown = Math.random() < (availableTestRider(current) ? 0.75 : 0.5) ? (pkg.downsideAmount || 0) * 1.15 : 0;
      const view = aiPerceivedGain(pkg, pkg.gain, current);
      if (view < 0.5 || view - seenDown + tolerance <= 0) { current = discardPendingPackage(current, pkg.id); return; }
    } else {
    const netValue = pkg.gain - (pkg.downsideAmount || 0) * 1.15;
    const misread = pkg.gain < 0 && Math.random() < misreadChance;
    // (una pieza que no mejora nada no se monta, por arriesgado que sea el equipo)
    if (!misread && (pkg.gain <= 0 || netValue + tolerance <= 0)) {
      current = discardPendingPackage(current, pkg.id);
      return;
    }
    }
    const part = AREA_TO_WAREHOUSE_PART[pkg.area];
    const stock = current.warehouse?.[part]?.stock ?? 0;
    if (stock < 2) {
      const needed = 2 - stock;
      let wh = current.warehouse;
      let budget = current.budget || 0;
      for (let i = 0; i < needed; i++) {
        const cost = warehouseCost(part, scale, true, current.factory?.level ?? 0);
        if (budget >= cost) { wh = urgentWarehouseProduction(wh, part); budget -= cost; }
      }
      current = { ...current, warehouse: wh, budget };
      return;
    }
    current = installPendingPackage(current, pkg.id);
  });
  return current;
}

/* ======================================================================
   ESTRATEGIA DE I+D DE LA IA
   ======================================================================
   Cada equipo tiene un perfil fijo (sale de su nombre, no cambia):
     - agresivo: actúa casi cada GP, investiga más y se arriesga más;
     - equilibrado;
     - conservador: va a lo seguro y gasta poco.
   Los equipos de fábrica tiran más a agresivos.

   Fondo de desarrollo: antes la IA solo invertía lo que ganaba por
   encima de su presupuesto de partida, así que casi nunca desarrollaba
   (1-3 proyectos a la vez como mucho) y la parrilla no se movía en años.
   Ahora cada temporada tiene un fondo para I+D, una parte de su
   presupuesto según su perfil (el dinero que pone la marca o el
   patrocinador para desarrollar), que no sale del presupuesto de
   funcionamiento. Agotado el fondo, solo invierte sus ganancias, como
   antes.

   Hacia dónde desarrolla: hacia el carácter de su marca (Ducati o KTM,
   motor y frenada; Yamaha, chasis y aerodinámica) además de tapar sus
   áreas más flojas, así que las motos dejan de ser todas iguales. */
const DEV_PROFILES = {
  agresivo: { act: 0.85, starts: 2, research: 0.1, fund: 0.4, pkgTolerance: 0.5 },
  equilibrado: { act: 0.65, starts: 1, research: 0, fund: 0.28, pkgTolerance: 0 },
  conservador: { act: 0.45, starts: 1, research: -0.1, fund: 0.16, pkgTolerance: -0.5 },
};

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

/* MotoGP: el carácter de cada equipo, a mano (al azar salían los seis
   satélites equilibrados y ningún conservador):
   - Ducati y Aprilia, agresivas: llevan años arriesgando en aerodinámica
     y en conceptos nuevos;
   - Yamaha, agresiva: se juega el cambio al motor V4;
   - Honda, equilibrada: invierte fuerte pero sin bandazos;
   - KTM, conservadora: viene de la reestructuración económica de 2025;
   - Trackhouse, agresivo; Gresini, VR46 y Pramac, equilibrados; Tech3 y
     LCR, conservadores (menos presupuesto, van a lo seguro). */
const MOTOGP_DEV_PROFILES = {
  ducati_lenovo: "agresivo", aprilia_racing: "agresivo", monster_yamaha: "agresivo", honda_hrc: "equilibrado", redbull_ktm_factory: "conservador",
  trackhouse: "agresivo", gresini: "equilibrado", vr46: "equilibrado", pramac_yamaha: "equilibrado", redbull_ktm_tech3: "conservador", honda_lcr: "conservador",
};

export function devProfileOf(team) {
  if (MOTOGP_DEV_PROFILES[team?.logoId]) return MOTOGP_DEV_PROFILES[team.logoId];
  const roll = hashString(`${team?.logoId || team?.name || team?.id}|perfil-id`);
  const factory = team?.tier === "Fábrica" || team?.tier === "Puntero";
  if (factory) return roll < 0.5 ? "agresivo" : roll < 0.9 ? "equilibrado" : "conservador";
  return roll < 0.25 ? "agresivo" : roll < 0.7 ? "equilibrado" : "conservador";
}

export const DEV_PROFILE_LABELS = { agresivo: "Agresivo", equilibrado: "Equilibrado", conservador: "Conservador" };

/** Fondo de I+D de una temporada: lo que ponen la marca y los
 * patrocinadores solo para desarrollar. Lo tienen los equipos de la IA
 * (según su perfil) y también el tuyo, como un equipo equilibrado: antes
 * solo lo tenía la IA y tú pagabas todo el desarrollo de tu presupuesto. */
export function seasonDevFund(team, isRestrictedSatellite = false, fallbackBase = 0) {
  const p = DEV_PROFILES[team?.id === "player" ? "equilibrado" : devProfileOf(team)];
  const base = team.budgetTarget || team.baseBudget || team.budget || fallbackBase || 0;
  return Math.round(base * p.fund * (isRestrictedSatellite ? 0.5 : 1));
}

/** Lo que te queda del fondo de I+D de este año (solo tu equipo). */
export function playerDevFund(team) {
  return team?.id === "player" ? Math.max(0, team.devFund || 0) : 0;
}

// Preferencia de cada área según el carácter de la marca
function brandAreaBias(area, character) {
  if (area === "motor" || area === "freno") return character;
  if (area === "chasis" || area === "aero") return -character;
  return 0;
}

export function aiConsiderProject(team, ctx) {
  const { techBase } = ensureRD(team);
  const cap = computeTechCapacity(team, team.budget);
  const profileKey = devProfileOf(team);
  const profile = DEV_PROFILES[profileKey];
  if (Math.random() > profile.act) return { ...team, techBase }; // no todos los GP

  // Fondo de la temporada (se crea la primera vez y se repone cada invierno)
  let current = team.devFund == null ? { ...team, devFund: seasonDevFund(team, ctx.isMotoGpSatellite) } : team;
  current = { ...current, techBase };
  const character = brandCharacter(team, ctx.categoryKey);

  for (let n = 0; n < profile.starts; n++) {
    const free = cap - usedCapacity(current);
    if (free < 8) break;
    // Un satélite de MotoGP solo adapta la moto que le dan (sin investigación)
    const kind = ctx.isMotoGpSatellite ? "dev" : (() => {
      const contending = ctx.position <= Math.max(2, Math.ceil(ctx.totalTeams / 3));
      const secondHalf = ctx.roundIndex >= ctx.totalRounds / 2;
      let researchChance;
      if (contending && !secondHalf) researchChance = 0.15;
      else if (contending && secondHalf) researchChance = 0.6;
      else if (!contending && secondHalf) researchChance = 0.55;
      else researchChance = 0.3;
      return Math.random() < clamp(researchChance + profile.research, 0.05, 0.9) ? "research" : "dev";
    })();
    const levelOf = (a) => (kind === "dev" ? current.bike[a] : techBase[a]);
    const top = Math.max(...BIKE_AREA_KEYS.map(levelOf));
    const areas = BIKE_AREA_KEYS
      .filter((a) => !(current.activeProjects || []).some((p) => p.area === a && p.kind === kind))
      .filter((a) => !projectBlockReason(current, a, kind, ctx.categoryKey))
      // (lo que el reglamento no deja desarrollar durante el año —el motor
      // congelado de MotoGP— solo mejora investigando: se prioriza, o esa
      // área se queda muy atrás)
      .map((a) => ({ a, score: (top - levelOf(a)) + brandAreaBias(a, character) * 6 + Math.random() * 3 + (kind === "research" && projectBlockReason(current, a, "dev", ctx.categoryKey) ? 6 : 0) }))
      .sort((x, y) => y.score - x.score)
      .map((x) => x.a);
    let started = false;
    for (const area of areas) {
      const spec = projectSpec(area, levelOf(area), kind, ctx.scale, current);
      if (spec.capacity > free) continue;
      const fund = current.devFund || 0;
      const surplus = (current.budget || 0) - aiSpendingReserve(current, ctx.scale, ctx.categoryKey);
      if (spec.money <= fund) {
        current = { ...startProjectOnTeam(current, area, kind, spec), devFund: fund - spec.money };
      } else if (spec.money <= surplus) {
        current = { ...startProjectOnTeam(current, area, kind, spec), budget: (current.budget || 0) - spec.money };
      } else continue;
      started = true;
      break;
    }
    if (!started) break;
  }
  return current;
}

/* ======================================================================
   FACTORY & STAFF — single overall level each (0-99), upgraded by
   spending money and waiting several races, with escalating cost so
   reaching the top is a genuine long-term investment. Both are gated
   only by budget + time (NOT by the shared technical capacity, which
   stays exclusively a Desarrollo/Investigación resource).
   ====================================================================== */
function facilityUpgradeSpec(level, kind, scale) {
  const t = clamp(level, 0, 99) / 99;
  const difficulty = Math.pow(t, 2.1);
  const baseMoney = kind === "factory" ? 220000 : 170000;
  const money = Math.round(baseMoney * (1 + difficulty * 9) * (scale || 1));
  const gp = clamp(Math.round(3 + difficulty * 9), 3, 14);
  const gain = clamp(Math.round(9 * (1 - difficulty)) + 3, 4, 12);
  return { money, gp, gain };
}

export function factoryUpgradeSpec(team, scale) {
  const { factory } = ensureRD(team);
  return facilityUpgradeSpec(factory.level, "factory", scale);
}

export function staffUpgradeSpec(team, scale) {
  const { staff } = ensureRD(team);
  return facilityUpgradeSpec(staff.level, "staff", scale);
}

/* The reverse of an upgrade: a struggling team (typically a small
   Supersport or Moto3 privateer stuck in a losing points spiral) can
   sell off part of its infrastructure for a partial cash refund instead
   of running the budget into the ground with no way out. Deliberately
   NOT a clean inverse of the upgrade cost — real teams don't get a full
   refund for mothballing a wind tunnel or letting engineers go, so this
   pays back a fraction (REFUND_RATE) of what it would cost to rebuild
   that same block of levels from scratch, using the exact same
   non-linear curve as the upgrade itself so the numbers stay coherent
   at every level and category scale. `FLOOR` stops a team from
   downsizing itself to nothing — a skeleton crew still exists.
   Immediate, unlike an upgrade: there's no GP timer, since tearing
   things down doesn't take the season to arrange. Returns null if
   there's nothing meaningful left to reduce (already at/under FLOOR,
   or mid-upgrade — downsizing while a build is already underway would
   double-count the same levels). */
const FACILITY_DOWNGRADE_FLOOR = 15;
const FACILITY_DOWNGRADE_STEP = 8;
const FACILITY_DOWNGRADE_REFUND_RATE = 0.4;

function facilityDowngradeSpec(level, kind, scale) {
  if (level <= FACILITY_DOWNGRADE_FLOOR) return null;
  const step = Math.min(FACILITY_DOWNGRADE_STEP, level - FACILITY_DOWNGRADE_FLOOR);
  const newLevel = level - step;
  // What it would cost to build back up from newLevel is a reasonable
  // stand-in for "what this block of levels is worth" — same curve,
  // same category scale, just paid back at a loss.
  const equivalentBuildCost = facilityUpgradeSpec(newLevel, kind, scale).money;
  const refund = Math.round(equivalentBuildCost * FACILITY_DOWNGRADE_REFUND_RATE);
  return { step, newLevel, refund };
}

export function factoryDowngradeSpec(team, scale) {
  const { factory } = ensureRD(team);
  return facilityDowngradeSpec(factory.level, "factory", scale);
}

export function staffDowngradeSpec(team, scale) {
  const { staff } = ensureRD(team);
  return facilityDowngradeSpec(staff.level, "staff", scale);
}

export function canStartFacilityDowngrade(team, kind, scale) {
  // El Staff ya no se compra ni se vende por niveles: son personas
  if (kind === "staff" && team.staffMembers) return null;
  const { factory, staff } = ensureRD(team);
  const facility = kind === "factory" ? factory : staff;
  if (facility.upgrading) return null; // don't tear down mid-build
  return facilityDowngradeSpec(facility.level, kind, scale);
}

export function applyFacilityDowngrade(team, kind, spec) {
  const { factory, staff } = ensureRD(team);
  return {
    ...team,
    factory: kind === "factory" ? { ...factory, level: spec.newLevel } : factory,
    staff: kind === "staff" ? { ...staff, level: spec.newLevel } : staff,
  };
}

export function canStartFacilityUpgrade(team, kind, budgetAvailable, scale) {
  if (kind === "staff" && team.staffMembers) return null;
  const { factory, staff } = ensureRD(team);
  const facility = kind === "factory" ? factory : staff;
  if (facility.upgrading) return null;
  if (facility.level >= 99) return null;
  const spec = facilityUpgradeSpec(facility.level, kind, scale);
  if (spec.money > budgetAvailable) return null;
  return spec;
}

export function startFacilityUpgrade(team, kind, spec) {
  const { factory, staff } = ensureRD(team);
  const upgrading = { remaining: spec.gp, totalGp: spec.gp, gain: spec.gain };
  return {
    ...team,
    factory: kind === "factory" ? { ...factory, upgrading } : factory,
    staff: kind === "staff" ? { ...staff, upgrading } : staff,
  };
}

/* Ticks factory/staff upgrades down by one race, same cadence as R&D
   projects. Returns the updated team plus a list of {kind, gain,
   newLevel} for anything that just completed. */
export function advanceFacilityUpgrades(team) {
  const { factory, staff } = ensureRD(team);
  const arrivals = [];
  function tick(facility, kind) {
    if (!facility.upgrading) return facility;
    const rem = facility.upgrading.remaining - 1;
    if (rem > 0) return { ...facility, upgrading: { ...facility.upgrading, remaining: rem } };
    const newLevel = clamp(facility.level + facility.upgrading.gain, 0, 99);
    arrivals.push({ kind, gain: facility.upgrading.gain, newLevel });
    return { level: newLevel, upgrading: null };
  }
  const nextFactory = tick(factory, "factory");
  const nextStaff = tick(staff, "staff");
  return { team: { ...team, factory: nextFactory, staff: nextStaff }, arrivals };
}

/* AI investment in its own infrastructure: rare (this is a long-term,
   deliberate decision, not a weekly one) and always tops up whichever of
   Factory/Staff is currently behind the other, keeping AI teams
   reasonably balanced instead of maxing one stat arbitrarily. */
export function aiConsiderFacilityUpgrade(team, scale, categoryKey = null) {
  const { factory, staff } = ensureRD(team);
  const normalized = { ...team, factory, staff };
  // Solo con lo que sobra por encima de su reserva, y más a menudo cuanto
  // más le sobra: los equipos gastan lo que tienen, pero no lo que no
  const spare = (team.budget || 0) - aiSpendingReserve(team, scale, categoryKey);
  if (spare <= 0) return normalized;
  if (Math.random() > (spare > aiSpendingReserve(team, scale, categoryKey) ? 0.25 : 0.06)) return normalized;
  // El Staff se mejora fichando personas (utils/staff.js); aquí solo la Fábrica
  const kind = team.staffMembers ? "factory" : (factory.level <= staff.level ? "factory" : "staff");
  const spec = canStartFacilityUpgrade(normalized, kind, normalized.budget, scale);
  if (!spec || spec.money > spare) return normalized;
  // Una fábrica más grande cuesta más cada GP: solo amplía si, además de
  // la obra, le sobra para dos temporadas del mantenimiento de más (antes
  // miraba solo la obra; el nivel medio en Moto2 pasaba de 43 a 65 y el
  // mantenimiento casi se duplicaba hasta ahogar a los equipos)
  if (kind === "factory") {
    const extraUpkeep = factoryUpkeep({ factory: { level: factory.level + spec.gain } }, scale) - factoryUpkeep({ factory }, scale);
    if (spec.money + extraUpkeep * seasonRoundCount(categoryKey) * 2 > spare) return normalized;
  }
  const started = startFacilityUpgrade(normalized, kind, spec);
  return { ...started, budget: (normalized.budget || 0) - spec.money };
}

/** The AI-side mirror of the player's own "reduce Fábrica/Staff" panel
 * buttons — without it, a struggling rival just sits at 0 budget every
 * race forever, with no way out, while the player has a real escape
 * valve. Deliberately only fires when the team is in genuine distress
 * (budget already at the floor this race, same signal the per-GP
 * economy uses to mean "costs outran income") rather than on the same
 * small constant roll as an upgrade — this isn't a proactive investment
 * choice, it's damage control, and it should only happen when there's
 * real damage to control. Picks whichever of Factory/Staff is currently
 * HIGHER to reduce (the opposite of the upgrade's pick), since that's
 * both the one with the most room left before the floor and the
 * biggest chunk of sunk cost to convert back into cash. No notification
 * is raised for this — a rival quietly downsizing its own facilities
 * isn't something the player can act on or needs to track, unlike a
 * sponsor leaving or a promotion, which do surface. */
// Bug corregido: solo reducía con el presupuesto a 0, pero el propietario
// no deja que un equipo de la IA baje del 25 % de su presupuesto
// (raceWeekend.js), así que no lo hacía nunca y se quedaba atrapado en
// ese suelo pagando una fábrica que no podía mantener. Ahora reduce
// cuando va justo: por debajo de la mitad de su presupuesto de referencia.
const AI_DOWNGRADE_BUDGET_SHARE = 0.5;
export function aiConsiderFacilityDowngrade(team, scale, notifQueue, categoryKey) {
  const { factory, staff } = ensureRD(team);
  const normalized = { ...team, factory, staff };
  const target = normalized.budgetTarget ?? 0;
  const struggling = target > 0 ? (normalized.budget || 0) < target * AI_DOWNGRADE_BUDGET_SHARE : (normalized.budget || 0) <= 0;
  if (!struggling) return normalized; // not actually struggling this race
  if (Math.random() > 0.12) return normalized;
  const kind = team.staffMembers ? "factory" : (factory.level >= staff.level ? "factory" : "staff");
  const spec = canStartFacilityDowngrade(normalized, kind, scale);
  if (!spec) return normalized;
  const downgraded = applyFacilityDowngrade(normalized, kind, spec);
  return { ...downgraded, budget: (normalized.budget || 0) + spec.refund };
}

/* ======================================================================
   PRESEASON TESTING — a completed research prototype (see
   advanceTeamProjects above) isn't trusted on the strength of the lab
   number alone. At preseason testing (Sepang, Jerez, Tailandia — real
   test venues), the team gets a NOISY reading of the true gain, not the
   real number itself. A team with strong Staff+Fábrica reads it close
   to the truth; a small team can be genuinely fooled either way — a
   good prototype can test poorly, a mediocre one can test well. The
   decision to keep it or bin it is made on that noisy reading, exactly
   like a real preseason.
   ====================================================================== */

/** Perceived gain for one prototype test: the true gain plus noise whose
 * size shrinks with Staff+Factory quality. Never negative — a bad test
 * reads as "barely anything", not literally worse than nothing. */
export function testPrototype(prototype, team) {
  const { factory, staff } = ensureRD(team);
  const infra = (factory.level + staff.level) / 2;
  // Con probador (y titulares que saben leer la moto) la prueba es más fiable
  const noiseMagnitude = clamp(6 - infra * 0.045, 1, 6) * devFeedback(team).noiseMult;
  const noise = (Math.random() * 2 - 1) * noiseMagnitude;
  return Math.max(0, Math.round(prototype.trueGain + noise));
}

/** Commits a prototype's REAL gain (not the perceived test reading) —
 * and its downside, if it has one — into the Base Tecnológica (so it's
 * never lost, and feeds next year's rollover too) AND directly onto the
 * current bike, since preseason testing happens after this year's bike
 * is already set: an accepted prototype is the team literally fitting
 * the tested part before GP1. Removes it from the pending list either
 * way. */
/** Commits a prototype's REAL gain (not the perceived test reading) —
 * and its downside, if it has one — into the Base Tecnológica in full
 * (so it's never lost, and feeds every future rollover exactly like any
 * other research). The CURRENT bike only gets a capped preview of that
 * gain, though — the same +4 ceiling rolloverBike normally uses for an
 * ordinary season-to-season improvement — so accepting a prototype
 * shows up meaningfully this season without shortcutting the smoothing
 * rolloverBike relies on every season after. Without this cap, a
 * prototype's full gain would hit the bike immediately AND get banked
 * permanently (pushing next season's rollover target up again too),
 * effectively applying the same gain twice and letting the bike
 * explode to its ceiling in a season or two on quite modest research.
 * Removes the prototype from the pending list either way. */
export function applyPrototype(team, prototypeId) {
  const proto = (team.pendingPrototypes || []).find((p) => p.id === prototypeId);
  if (!proto) return team;
  const { techBase } = ensureRD(team);
  const nextTechBase = { ...techBase, [proto.area]: clamp(techBase[proto.area] + proto.trueGain, 0, 99) };
  const immediateBikeGain = Math.min(proto.trueGain, 4);
  const nextBike = { ...team.bike, [proto.area]: clamp(team.bike[proto.area] + immediateBikeGain, 1, 99) };
  if (proto.downsideArea) {
    nextTechBase[proto.downsideArea] = clamp(nextTechBase[proto.downsideArea] - proto.downsideAmount, 0, 99);
    nextBike[proto.downsideArea] = clamp(nextBike[proto.downsideArea] - proto.downsideAmount, 1, 99);
  }
  return { ...team, techBase: nextTechBase, bike: nextBike, pendingPrototypes: team.pendingPrototypes.filter((p) => p.id !== prototypeId) };
}

/** Discards a prototype with no effect on the bike at all — the
 * research money/time already spent is a sunk cost either way. */
export function discardPrototype(team, prototypeId) {
  return { ...team, pendingPrototypes: (team.pendingPrototypes || []).filter((p) => p.id !== prototypeId) };
}

/**
 * AI resolves every one of its own pending prototypes in one pass,
 * testing each one (getting the same kind of noisy reading a human
 * would) and keeping it only if that reading looks worthwhile — so an
 * AI team can end up keeping a dud or binning a gem, exactly like a
 * player relying on an imperfect test.
 */
export function aiResolvePrototypes(team) {
  let current = team;
  (current.pendingPrototypes || []).slice().forEach((proto) => {
    const perceivedGain = testPrototype(proto, current);
    const netValue = perceivedGain - (proto.downsideAmount || 0) * 1.15;
    current = netValue > 0 ? applyPrototype(current, proto.id) : discardPrototype(current, proto.id);
  });
  return current;
}

/**
 * A rider's own gut feeling about a prototype after riding it — an
 * independent noisy read on the SAME true value (gain minus downside),
 * but based on the rider's own mental/adaptabilidad rather than the
 * team's Staff/Fábrica. A sharp, adaptable rider reads it more
 * accurately; either can spot something the official test missed, or
 * misjudge something the test got right. Returns a tone ("favorable" |
 * "neutral" | "desfavorable") the UI turns into a quote.
 */
export function riderPrototypeOpinion(rider, prototype) {
  const sharpness = clamp(((rider.mental ?? 60) + (rider.adaptabilidad ?? 60)) / 2, 0, 99);
  const noiseMagnitude = clamp(6 - sharpness * 0.045, 1, 6);
  const noise = (Math.random() * 2 - 1) * noiseMagnitude;
  const netFeel = prototype.trueGain - (prototype.downsideAmount || 0) + noise;
  if (netFeel >= 2) return "favorable";
  if (netFeel <= -2) return "desfavorable";
  return "neutral";
}

/* ======================================================================
   NEW SEASON — la moto del año siguiente sale de lo que el equipo sabe
   de verdad, no de sus instalaciones.
   ======================================================================
   Revisado (la moto solo mejoraba): antes la moto nueva perseguía un
   "objetivo" de 55 + Fábrica×0,15 + Staff×0,10 + inversión×20; como
   Fábrica y Staff solo subían y la inversión se daba por completa con un
   único proyecto (se comparaba lo gastado en toda la temporada con el
   coste de una sola área y sin escalar por categoría), cualquier equipo
   que mejorara instalaciones acababa pegado al 99 año tras año, mientras
   la investigación de verdad (la Base Tecnológica) no se usaba aquí.

   Ahora:
     - Mitad de lo que tenía la moto al acabar (lo desarrollado en
       temporada se aprovecha en parte) y mitad de su Base Tecnológica
       (lo investigado, entero), más un pequeño ±2 de acierto.
     - Fábrica y Staff no dan puntos directos: hacen la I+D más barata,
       rápida, fiable y abundante (capacidad técnica, projectSpec...).
     - La Fábrica envejece un poco cada invierno si no se renueva.
     - Después, normalizeCategoryBikes reajusta toda la parrilla: el
       resto también avanza, así que lo que cuenta es mejorar MÁS que
       los rivales. */
const CONCEPT_CHANCE = { agresivo: 0.16, equilibrado: 0.12, conservador: 0.08 };

/** Puesto de cada moto en su parrilla, de 0 (la mejor) a 1 (la peor). */
export function gridRankMap(teams) {
  const sorted = (teams || []).filter((t) => t?.bike).slice().sort((a, b) => bikeAvg(b.bike) - bikeAvg(a.bike));
  const n = Math.max(1, sorted.length - 1);
  return new Map(sorted.map((t, i) => [t.id, i / n]));
}

/** Acierto o fiasco del concepto de la moto nueva (0 si sale normal).
 * La moto puntera falla algo más a menudo que la media (le queda menos
 * margen y cualquier cambio arriesga lo que ya funciona), pero no mucho:
 * en la realidad un dominador suele seguir delante varios años. Acertar
 * es igual de probable para todos: nadie remonta por suerte.
 * gridRank: 0 la mejor de la parrilla, 1 la peor (0.5 si no se sabe). */
export function winterConceptRoll(team, devScale, gridRank = 0.5) {
  if (!(devScale > 0)) return 0;
  const chance = CONCEPT_CHANCE[team?.id === "player" ? "equilibrado" : devProfileOf(team)] ?? 0.12;
  const rank = clamp(gridRank ?? 0.5, 0, 1);
  const hit = chance;
  const miss = chance * (1.25 - 0.5 * rank); // mejor 1.25x · media 1x · peor 0.75x
  const r = Math.random();
  const sign = r < hit ? 1 : r < hit + miss ? -1 : 0;
  if (!sign) return 0;
  return sign * Math.max(1, Math.round(randInt(3, 5) * devScale));
}

/* Hacia dónde se lleva la moto del año siguiente (se elige en Valencia).
   Suma cero: no da más moto, la cambia de carácter (y con él a qué
   pilotos les va y en qué circuitos rinde). */
export const NEXT_YEAR_CONCEPTS = {
  potencia: { shift: { motor: 2, freno: 1, chasis: -1, aero: -2 } },
  equilibrio: { shift: {} },
  paso: { shift: { motor: -2, freno: -1, chasis: 1, aero: 2 } },
};

/** Cómo saldría la moto del año que viene (sin el azar pequeño ni el
 * reajuste de la parrilla): lo que se lee en el test de Valencia. */
export function projectNextBike(team, categoryKey, devScaleOverride, preConcept = 0) {
  const { techBase } = ensureRD(team);
  const devScale = devScaleOverride ?? rolloverScale(categoryKey);
  const bop = team.bopMotor || 0;
  const out = {};
  BIKE_AREA_KEYS.forEach((k) => {
    const current = k === "motor" && bop ? (team.bike.motor ?? 60) - bop : team.bike[k];
    out[k] = current + ((current * 0.5 + (techBase[k] ?? current) * 0.5) - current) * devScale + preConcept;
  });
  return out;
}

/* Deriva del carácter de la moto nueva cada invierno (ver rolloverBike). En
   la escala del carácter de la marca (Yamaha -1, Ducati +0,8, KTM +1,2). */
const SPEC_DRIFT_SIGMA = 0.7;
const SPEC_DRIFT_CARRY = 0.4;
const SPEC_DRIFT_MAX = 1.6;

export function rolloverBike(team, categoryKey, devScaleOverride, gridRank) {
  const { techBase, factory, staff } = ensureRD(team);
  // WorldWCR es monomarca (misma Yamaha R7 para todos): un margen
  // pequeño por buena gestión, nunca diferencias de MotoGP. Un satélite
  // de MotoGP (customerTop/previous) va a 0: su moto solo cambia con los
  // paquetes de la marca (ver data/motogpBikeTiers.js).
  // Reglamento: las motos de calle cambian poco de un año a otro y las de
  // una copa monomarca, nada (utils/bikeRegulations.js)
  const devScale = devScaleOverride ?? rolloverScale(categoryKey);
  // El equilibrado de prestaciones del año se deshace con la moto nueva
  const bop = team.bopMotor || 0;
  const baseBike = bop ? { ...team.bike, motor: clamp((team.bike.motor ?? 60) - bop, 1, 99) } : team.bike;
  const newBike = {};
  BIKE_AREA_KEYS.forEach((k) => {
    const current = baseBike[k];
    const rawNewValue = current * 0.5 + (techBase[k] ?? current) * 0.5 + randInt(-2, 2);
    const delta = (rawNewValue - current) * devScale;
    newBike[k] = Math.round(clamp(current + delta, 1, 99));
  });
  // Concepto de la moto nueva: algunos inviernos sale redonda y otros
  // nace torcida (±3-5 en todo). Pasa más a quien arriesga más.
  // Plan de Valencia (MotoGP, utils/motogpTesting.js): el concepto ya se
  // vio en el test de Valencia (y quizá se corrigió en invierno), y el
  // equipo eligió hacia dónde llevar la moto y qué área priorizar.
  const plan = team.nextYearPlan && devScale > 0 ? team.nextYearPlan : null;
  const concept = plan && Number.isFinite(plan.preConcept)
    ? (plan.fixConcept && plan.preConcept < 0 ? Math.round(plan.preConcept / 2) : plan.preConcept)
    : winterConceptRoll(team, devScale, gridRank);
  if (concept) BIKE_AREA_KEYS.forEach((k) => { newBike[k] = Math.round(clamp(newBike[k] + concept, 1, 99)); });
  if (plan) {
    const shift = NEXT_YEAR_CONCEPTS[plan.concept]?.shift || {};
    BIKE_AREA_KEYS.forEach((k) => {
      const focus = plan.focus ? (k === plan.focus ? 2 : -0.5) : 0;
      newBike[k] = Math.round(clamp(newBike[k] + (shift[k] || 0) + focus, 1, 99));
    });
  }
  // Las instalaciones envejecen: mantenerse arriba exige seguir invirtiendo
  const factoryAging = factory.level > 80 ? 2 : factory.level > 60 ? 1 : 0;
  // Carácter de la moto nueva: cada invierno la moto cambia un poco de
  // carácter (un motor más brusco, otro reparto de pesos, otro chasis) y a
  // un piloto le puede ir mejor o peor que la del año anterior (Bagnaia
  // con la GP25). Se suma al carácter de la marca (utils/bikeConfidence.js)
  // y arrastra algo del año anterior.
  const specDrift = devScale > 0
    ? Math.round(clamp((team.specDrift || 0) * SPEC_DRIFT_CARRY + (Math.random() + Math.random() + Math.random() - 1.5) * 2 * SPEC_DRIFT_SIGMA, -SPEC_DRIFT_MAX, SPEC_DRIFT_MAX) * 100) / 100
    : team.specDrift || 0;
  return {
    ...team,
    bike: newBike,
    specDrift,
    newBikeConcept: concept,
    devFund: null, // fondo de I+D nuevo con la temporada nueva
    wildcardsUsed: 0,
    wildcardNext: false,
    nextYearPlan: null,
    seasonPackages: {},
    techBase,
    factory: { ...factory, level: clamp(factory.level - factoryAging, 1, 99) },
    staff,
    activeProjects: [],
    researchSpendThisSeason: 0,
    aeroUpdatesUsed: 0,
    bopMotor: 0,
  };
}

/** Nivel medio de partida de la parrilla de una categoría (sus datos
 * reales): la referencia que normalizeCategoryBikes mantiene. */
export function categoryBikeBaseline(staticTeams) {
  const list = (staticTeams || []).filter((t) => t.bike);
  if (!list.length) return null;
  return list.reduce((s, t) => s + bikeAvg(t.bike), 0) / list.length;
}

/** El resto de la parrilla también avanza: tras el cambio de temporada,
 * todas las motos de una categoría (y su Base Tecnológica) se desplazan
 * lo mismo para que la media vuelva a su nivel de referencia. Así el
 * número de la moto significa "cómo de buena es frente a sus rivales":
 * quien mejora más que la media sube, quien mejora menos baja, aunque
 * en términos absolutos haya mejorado. */
/* Cada invierno las motos se acercan a la media de su categoría: los
   rivales copian soluciones, el reglamento se estabiliza y los proveedores
   venden lo mismo a todos. Antes solo se reajustaba la media y la
   diferencia entre la mejor y la peor no paraba de crecer (Moto3 Junior
   de 14 a 46 puntos, Moto2 ECh de 7 a 39, Stock ECh de 6 a 36). Más en
   las categorías de motos de serie o casi de serie que en los prototipos.
   Afecta a todos, también al equipo del jugador. */
const PRODUCTION_CONVERGENCE = 0.15;
const PROTOTYPE_CONVERGENCE = 0.07;
const PROTOTYPE_CATEGORIES = new Set(["motogp", "moto2", "moto3", "superbikes"]);
export function bikeConvergenceRate(categoryKey) {
  if (!categoryKey) return 0;
  return PROTOTYPE_CATEGORIES.has(categoryKey) ? PROTOTYPE_CONVERGENCE : PRODUCTION_CONVERGENCE;
}

function convergeCategoryBikes(teams, areas, rate) {
  if (!rate || teams.length < 2) return teams;
  const withBike = teams.filter((t) => t.bike);
  if (withBike.length < 2) return teams;
  const mean = {};
  areas.forEach((k) => { mean[k] = withBike.reduce((s, t) => s + (t.bike[k] ?? 60), 0) / withBike.length; });
  return teams.map((t) => {
    if (!t.bike) return t;
    const bike = { ...t.bike };
    const techBase = t.techBase ? { ...t.techBase } : null;
    areas.forEach((k) => {
      const pull = Math.round(((bike[k] ?? 60) - mean[k]) * rate);
      if (!pull) return;
      bike[k] = clamp((bike[k] ?? 60) - pull, 1, 99);
      if (techBase && techBase[k] != null) techBase[k] = clamp(techBase[k] - pull, 0, 99);
    });
    return { ...t, bike, ...(techBase ? { techBase } : {}) };
  });
}

export function normalizeCategoryBikes(teams, baseline, categoryKey = null) {
  if (!Number.isFinite(baseline) || !teams?.length) return teams;
  const spec0 = categoryKey ? specAreas(categoryKey) : [];
  const devAreas = spec0.length && spec0.length < BIKE_AREA_KEYS.length ? BIKE_AREA_KEYS.filter((k) => !spec0.includes(k)) : BIKE_AREA_KEYS;
  // (en las monomarca toda la moto es pieza única: no hay nada que acercar)
  if (spec0.length < BIKE_AREA_KEYS.length) teams = convergeCategoryBikes(teams, devAreas, bikeConvergenceRate(categoryKey));
  const mean = teams.reduce((s, t) => s + bikeAvg(t.bike), 0) / teams.length;
  const meanShift = mean - baseline;
  if (Math.abs(meanShift) < 0.05) return teams;
  // Bug corregido: el reajuste bajaba todas las áreas por igual, también
  // las piezas únicas (motor y electrónica de Moto2, electrónica de
  // Moto3), que nadie puede desarrollar: cada invierno caían un poco más
  // (la electrónica de Moto3, de 76 a 61 en tres años) mientras el resto
  // se iba al 99. Ahora las piezas únicas no se tocan y el reajuste recae
  // en las áreas que sí se desarrollan.
  const spec = categoryKey ? specAreas(categoryKey) : [];
  const free = spec.length && spec.length < BIKE_AREA_KEYS.length ? BIKE_AREA_KEYS.filter((k) => !spec.includes(k)) : BIKE_AREA_KEYS;
  const freeWeight = free.reduce((s, k) => s + (AREA_WEIGHT[k] ?? 0.2), 0) / BIKE_AREA_KEYS.reduce((s, k) => s + (AREA_WEIGHT[k] ?? 0.2), 0);
  const shift = meanShift / (freeWeight || 1);
  return teams.map((t) => {
    const bike = { ...t.bike };
    free.forEach((k) => { bike[k] = Math.round(clamp((bike[k] ?? 60) - shift, 1, 99)); });
    const techBase = t.techBase ? { ...t.techBase } : null;
    if (techBase) free.forEach((k) => { if (techBase[k] != null) techBase[k] = Math.round(clamp(techBase[k] - shift, 0, 99)); });
    return { ...t, bike, ...(techBase ? { techBase } : {}) };
  });
}

/** Partidas anteriores guardaban la Base Tecnológica al 85 % de la moto;
 * ahora está en la misma escala que la moto. Se convierte una vez. */
export function migrateTechBaseScale(team) {
  if (!team || team.rdVersion >= 2) return team;
  const techBase = {};
  BIKE_AREA_KEYS.forEach((k) => {
    const bikeVal = team.bike?.[k] ?? 60;
    const old = team.techBase?.[k];
    // Lo investigado por encima del 85 % de la moto se conserva
    const extra = old != null ? Math.max(0, old - bikeVal * 0.85) : 0;
    techBase[k] = clamp(Math.round(bikeVal + extra), 1, 99);
  });
  return { ...team, techBase, rdVersion: 2 };
}
