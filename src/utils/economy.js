/**
 * Shared race-weekend economics — used by both the player (App.jsx) and
 * every AI team (utils/raceWeekend.js), so there's exactly one place
 * that defines "how much does finishing here pay" and "how much does
 * running a team cost this weekend" instead of the same two formulas
 * duplicated in both files.
 *
 * Both pieces were tuned against a MotoGP-sized grid (~22 riders) and
 * didn't originally know how big the category they're running in
 * actually is. That was invisible for MotoGP/Moto2/Moto3/WorldSBK (all
 * close enough to 22 that it barely mattered) but broke badly for
 * WorldSSP's real 42-rider grid: the position bonus cut off at a fixed
 * "position 16", so anyone from 16th to 42nd — roughly the entire
 * second half of the field — was paid as if they were a backmarker,
 * even a team finishing dead in the middle of the grid. Combined with
 * a running cost that didn't vary by team tier at all, that made it
 * mathematically impossible for the weaker half of a big grid to break
 * even, no matter how well they raced relative to their own
 * expectations.
 */

// Real championship points (in this sport, same as MotoGP's actual
// system) ALWAYS go to the top 15 riders, full stop — never top-X% of
// however big the grid happens to be. A rider finishing 20th scores
// zero championship points whether the grid has 22 riders or 42.
// Scaling this bonus zone to grid size (an earlier version of this
// function did exactly that) broke that link: a Supersport rider
// finishing 20th of 42 — genuinely outside the points, a result with
// nothing to show for it — was still earning a serious economic bonus,
// because the bonus zone had been stretched out past position 30 to
// "cover" a bigger grid. That's how a team scoring zero points across
// three straight races still turned a real profit. The bonus zone
// stays fixed at the real points-paying positions regardless of grid
// size; `gridSize` is kept as a parameter so callers don't need to
// change, but it no longer affects anything here.
const BONUS_POSITIONS = 16;
// Revisado (economía con staff): el ganador cobraba 16 veces lo del 16º
// y los de arriba se hacían ricos sin parar; ahora la escala es más plana
// (unas 5 veces), como el reparto real, que se apoya en el fijo por GP.
const BASE_PRIZE_UNIT = 5000;
// Calibrated against the weakest real case: an Independiente team that
// scores nothing all season (outside the top 15 every single race).
// 28,000 was the first pass and brought that team to roughly
// break-even on running cost + prize alone. It didn't yet account for
// salaries (a separate, later fix) — once those were added to the
// picture, a handful of real teams whose riders' market-rate salaries
// outstrip what their team-level results can earn back turned out to
// still be losing real money even with a sponsor. 35,000 is a further,
// partial reinforcement against that — it meaningfully shrinks (doesn't
// eliminate) the worst cases, without pushing the floor so high that
// it starts swallowing the real top-15 bonus zone too (that point is
// somewhere around 55,000-60,000, where even a rider finishing 13th
// with real championship points would earn no more than the floor —
// well past the useful range). The remaining gap for a genuinely
// mismatched roster (an experienced, market-expensive rider on a team
// that can't back it up in results) is a salary-side problem, not a
// prize-side one — see teamSalaryCost below.
// Revisado (economía con staff): 20.000, con la escala de premios más plana.
const BASE_FLOOR = 20000;
// Revisado (personal con nombre y mantenimiento de fábrica): de los
// 130.000 € de estructura por GP salen ahora aparte los sueldos del
// personal técnico (utils/staff.js) y el mantenimiento de la Fábrica
// (factoryUpkeep), que dependen de lo bueno que sea cada equipo; aquí
// queda el resto (logística, mecánicos, viajes...).
const BASE_RUNNING_COST = 75000;

/* Revisado (equilibrio económico): los premios eran el 70 % de los
   ingresos y muy escalonados (el ganador cobraba 15 veces más que el
   15º), así que los buenos se hacían ricos y los de la cola no podían
   desarrollar. Como en el Mundial real, ahora los premios pesan poco y
   lo que sostiene a los equipos es la ayuda fija del organizador por GP
   (más para independientes y satélites; a los de fábrica los paga la
   marca) y los patrocinadores. */
const BASE_ORGANIZER_SUPPORT = 70000;
const TIER_SUPPORT_FACTOR = {
  "Fábrica": 0.35,
  "Puntero": 0.6,
  "Satélite": 0.9,
  "Independiente": 1.0,
};

/** Ayuda fija del organizador a un equipo por GP. */
// WorldSSP, WorldSPB y WorldSBK: parrillas con sueldos altos (o sin apenas patrocinio) para lo que ingresan;
// el promotor las apoya algo más para que la mitad baja no se hunda.
// Revisado (personal con sueldo): con solo 12 GP (6 en WorldWCR) para
// pagar un año de sueldos, la familia Superbike necesita más apoyo.
// Moto2 y Moto3: con los premios más planos se reparte un 22-23 % menos
// por GP. Devolverlo entero dejaba al equipo mediano más rico que antes
// (el recorte es de los de arriba); con ×1,2 el mediano vuelve a donde estaba.
// Revisado (economía de los equipos pequeños): en las copas y la familia
// JuniorGP (6-7 fines de semana) el personal técnico se paga todo el año
// con muy pocos GP; con la ayuda de antes la mayoría de equipos de Moto2
// ECh, Moto3 Junior, Moto4 o la R3 perdían dinero cada temporada hasta
// quedarse a cero. Los independientes de WorldSBK, igual.
// (con los sueldos revisados, los pilotos de las categorías pequeñas cobran
// menos y Moto3 o WorldWCR necesitan algo menos de ayuda)
const CATEGORY_SUPPORT_FACTOR = { supersport: 1.6, superbikes: 1.45, sportbike: 1.25, worldwcr: 2.1, moto2: 1.2, moto3: 1.05, moto3junior: 1.5, moto2ech: 1.9, moto4ec: 1.75, r3cup: 2.2, stockech: 1.45 };
// En las copas y JuniorGP un equipo puntero no tiene detrás a una marca que
// le pague: recibe casi lo mismo que los demás
const CUP_CATEGORIES = new Set(["moto3junior", "moto2ech", "moto4ec", "r3cup", "stockech", "sportbike", "worldwcr"]);

// MotoGP: los equipos satélite e independientes viven sobre todo de lo
// que les paga el organizador (unos 6,5-7 M€ por equipo y temporada en
// 2023, según Crash.net), mucho más que en el resto de categorías. Con la
// ayuda normal todos los satélites perdían dinero cada año (Pramac, LCR o
// Trackhouse acababan casi sin presupuesto en dos o tres temporadas).
const MOTOGP_INDEPENDENT_SUPPORT_FACTOR = 1.6;

// Moto2 y Moto3: Dorna reparte la ayuda por piloto y a todos por igual
// (25.000 € por piloto en el paquete de 2020, según Motorsport.com). Antes
// un Puntero (Marc VDS, Intact, Aspar…) recibía un 40 % menos, como si una
// marca le pagara el resto, y ya en la primera temporada perdía 7-16 k€
// por GP corriendo a mitad de parrilla.
const EQUAL_SUPPORT_CATEGORIES = new Set(["moto2", "moto3"]);

export function organizerSupport(scale, tier, categoryKey = null) {
  const motogpIndependent = categoryKey === "motogp" && tier !== "Fábrica" ? MOTOGP_INDEPENDENT_SUPPORT_FACTOR : 1;
  const tierFactor = EQUAL_SUPPORT_CATEGORIES.has(categoryKey)
    ? TIER_SUPPORT_FACTOR["Independiente"]
    : CUP_CATEGORIES.has(categoryKey) && tier === "Puntero" ? 0.85 : (TIER_SUPPORT_FACTOR[tier] ?? 0.8);
  return Math.round(BASE_ORGANIZER_SUPPORT * (scale || 0) * tierFactor * (CATEGORY_SUPPORT_FACTOR[categoryKey] ?? 1) * motogpIndependent);
}

/* Aportación de la marca: un equipo de fábrica no vive de la ayuda del
   organizador (por eso recibe poca) sino del dinero de su fabricante,
   que fija el presupuesto del equipo salgan como salgan las carreras.
   Como en la realidad, lo que traen los patrocinadores (su fijo por GP)
   es dinero que la marca no tiene que poner: la marca completa hasta su
   objetivo por GP, y nunca pone menos de una cuarta parte. La familia
   Superbike, con la mitad de GP, tiene un objetivo mayor por GP. */
const BASE_BRAND_TARGET = 170000;
const BRAND_MIN_SHARE = 0.25;
const CATEGORY_BRAND_FACTOR = { superbikes: 1.2, supersport: 0.6 };

export function manufacturerSupport(scale, tier, categoryKey = null, sponsorFlatPerGp = 0, concessions = false, riderPayrollPerGp = 0) {
  if (tier !== "Fábrica") return 0;
  // Una marca con concesiones (recién llegada a MotoGP) pone un 50 % más
  const target = BASE_BRAND_TARGET * (scale || 0) * (CATEGORY_BRAND_FACTOR[categoryKey] ?? 1) * (concessions ? 1.5 : 1);
  // La marca paga la mitad de lo que cuesten sus estrellas por encima de
  // un sueldo normal (Ducati con Marc Márquez, por ejemplo)
  const stars = Math.max(0, (riderPayrollPerGp || 0) - 90000 * (scale || 0)) * 0.5;
  return Math.round(Math.max(target * BRAND_MIN_SHARE, target - (sponsorFlatPerGp || 0)) + stars);
}

/** How much a single rider's result is worth this GP. Positions 1-15
 * earn a shrinking bonus on top of the floor; 16th and beyond earn just
 * the floor — same zone real championship points use, regardless of
 * how many riders are actually on the grid. `gridSize` is accepted for
 * call-site compatibility but not used in the calculation. */
export function prizeForPosition(position, crashed, scale, gridSize) {
  const floor = Math.round(BASE_FLOOR * scale);
  if (crashed) return floor;
  const unit = Math.max(1, Math.round(BASE_PRIZE_UNIT * scale));
  return floor + Math.max(0, BONUS_POSITIONS - position) * unit;
}

// A Fábrica team's championship-level running costs are real; a
// one-bike Independiente privateer's genuinely aren't the same
// operation. Tiers are shared verbatim across every category's team
// data (data/teams*.js), so this table applies everywhere unchanged.
const TIER_RUNNING_COST_FACTOR = {
  "Fábrica": 1.0,
  "Puntero": 0.9,
  "Satélite": 0.8,
  "Independiente": 0.65,
};

// Everything else in the economy (prize money, salaries, sponsor
// income) reuses the same linear `scale` per category, which is fine
// for things that really do track a category's overall prestige/money
// pretty much proportionally. Running cost doesn't really work that
// way in real life — a MotoGP weekend means several articulated
// trucks, a hospitality unit, and dozens of people trackside; a
// WorldSSP privateer's weekend is a van and a handful of mechanics.
// That gap is bigger than a straight linear scale-down implies, so
// running cost bends the category scale through its own exponent
// before applying it — MotoGP (scale 1) is completely unaffected by
// this (1^x is always 1), and every category below it ends up paying
// proportionally less structure cost than the flat linear version
// would have charged, without touching anything else in the economy.
// Revisado: con 1,6 las categorías pequeñas salían casi gratis frente a
// lo que ingresaban; los costes van ahora casi en proporción a la categoría.
const LOGISTICS_CURVE_EXPONENT = 1.15;

/** Flat per-GP running cost for a team of this tier, at this category's
 * scale. Unknown/missing tier defaults to the full cost rather than
 * quietly discounting a team the game doesn't recognize. */
// Moto2 y Moto3: motor y chasis de alquiler y calendario completo de 21
// GP; con sueldos de pilotos mucho más bajos, su estructura pesa más.
const CATEGORY_RUNNING_COST_FACTOR = { moto2: 1.7, moto3: 1.9 };

export function teamRunningCost(scale, tier, categoryKey = null) {
  const factor = (TIER_RUNNING_COST_FACTOR[tier] ?? 1) * (CATEGORY_RUNNING_COST_FACTOR[categoryKey] ?? 1);
  const logisticsScale = Math.pow(clamp01(scale), LOGISTICS_CURVE_EXPONENT);
  return Math.round(BASE_RUNNING_COST * logisticsScale * factor);
}

/** Lo que cuesta llevar al probador como wildcard a un GP (tercera moto,
 * mecánicos y viaje): medio fin de semana de estructura. */
export function wildcardEntryCost(scale, tier, categoryKey = null) {
  return Math.round(teamRunningCost(scale, tier, categoryKey) * 0.5);
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v || 0));
}

// Salaries (utils/riders.js#computeSalary, negotiated in
// utils/marketNegotiations.js) are always an ANNUAL figure — "€X/año"
// is literally what the negotiation log prints — so charging the whole
// number every GP would be wildly wrong. Divided evenly across however
// many rounds a category's real season actually has (22 for the
// MotoGP/Moto2/Moto3 main calendar, 12 for the shared Superbikes/
// Supersport calendar), same idea as everything else in this file:
// no fixed constant that assumes every category looks like MotoGP.
const MAIN_LADDER_ROUNDS = 22;
const SBK_CALENDAR_ROUNDS = 12;

/** Dinero que un equipo de la IA guarda siempre (unos GP de estructura y
 * parte de los sueldos) antes de invertir en I+D o instalaciones: sin
 * esto lo gastaba todo y se quedaba sin margen para fichar. */
export function aiSpendingReserve(team, scale, categoryKey = null) {
  const salaries = (team.riders || []).reduce((sum, r) => sum + (r.salary || 0), 0);
  // Personal técnico y mantenimiento de la Fábrica también cuentan
  const staffSalaries = (team.staffMembers || []).reduce((sum, m) => sum + (m.salary || 0), 0);
  const minimum = (teamRunningCost(scale, team.tier, categoryKey) + factoryUpkeep(team, scale)) * 6 + (salaries + staffSalaries) * 0.35;
  // Como un equipo real: mantiene su presupuesto de partida y solo
  // invierte lo que gana por encima de él
  // (bug corregido: antes de su primera carrera el equipo aún no tenía
  // presupuesto de referencia y se lo podía gastar casi todo en I+D en las
  // semanas sin GP; un equipo de Moto2 ECh se quedaba sin el 80 %)
  return Math.round(Math.max(minimum, (team.budgetTarget || team.baseBudget || team.budget || 0) * 0.95));
}

// WorldWCR solo corre 6 de los 12 fines de semana de Superbike: sus
// sueldos se pagan en esos 6 GP (antes se repartían entre 22 y solo se
// pagaba el 27 %).
const WCR_CALENDAR_ROUNDS = 6;
// MotoJunior: 7 fines de semana (Moto3 Junior 12 carreras, Moto2 ECh 11)
const MOTOJUNIOR_CALENDAR_ROUNDS = 7;

export function seasonRoundCount(categoryKey) {
  if (categoryKey === "worldwcr" || categoryKey === "r3cup") return WCR_CALENDAR_ROUNDS; // las dos: 6 rondas
  if (categoryKey === "moto3junior" || categoryKey === "moto2ech" || categoryKey === "moto4ec" || categoryKey === "stockech") return MOTOJUNIOR_CALENDAR_ROUNDS;
  return (categoryKey === "superbikes" || categoryKey === "supersport" || categoryKey === "sportbike") ? SBK_CALENDAR_ROUNDS : MAIN_LADDER_ROUNDS;
}

/** This GP's share of every signed rider's annual salary — the one
 * recurring cost that, until now, was tracked on the rider but never
 * actually charged anywhere. */
export function teamSalaryCost(team, categoryKey) {
  const rounds = seasonRoundCount(categoryKey);
  const totalAnnual = (team.riders || []).reduce((s, r) => s + (r.salary || 0), 0);
  return Math.round(totalAnnual / rounds);
}

/** Mantenimiento por GP de la Fábrica (túnel de viento, bancos de
 * pruebas, simuladores, fabricación): crece con el nivel, así que una
 * fábrica puntera es un gasto continuo, no una compra única. */
export function factoryUpkeep(team, scale) {
  const level = clamp01((team?.factory?.level ?? 40) / 100) * 100;
  return Math.round((scale || 0) * 300 * level * (0.6 + level / 100));
}
