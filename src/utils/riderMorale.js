import { clamp } from "./random.js";
import { crewChiefForRider, crewMoraleSignal } from "./staff.js";
import { computeSalary, UNDERPAID_RATIO } from "./riders.js";
import { RIDER_EXPECTATION_TIERS } from "./teamExpectations.js";
import { tx } from "../i18n/index.js";

/**
 * Moral del piloto: un estado de ánimo que se recalcula tras cada GP y
 * multiplica su rendimiento en carrera (nunca sus atributos). Es la única
 * moral del juego: `rider.morale` (0-100, lo que usan el mercado, la
 * evolución y la retirada) es siempre la misma puntuación que
 * `rider.moraleState.score`.
 *
 * Seis factores, cada uno su propia función:
 *   1. Forma reciente     (50%) — los últimos resultados comparados con
 *                                 lo que se esperaba de él ESE día (su
 *                                 puesto por ritmo: piloto, moto, circuito
 *                                 y parrilla), más un extra por ganar o
 *                                 subir al podio. Las sprints cuentan la
 *                                 mitad. Una caída pesa más que una avería.
 *   2. Campeonato         (10%) — pelear por el título, victorias y podios.
 *   3. Expectativas       (15%) — su puesto en el campeonato frente a lo
 *                                 que se espera de él esta temporada.
 *   4. Compañero          (10%) — si le gana o le pierde los duelos.
 *   5. Confianza equipo   (10%) — averías y decisiones del muro que le
 *                                 cuestan (órdenes de equipo, mala
 *                                 estrategia, hacerle ir al ataque y
 *                                 caerse, frenarle cuando podía más).
 *                                 Se recupera sola con el tiempo.
 *   6. Contrato           (5%)  — años de contrato y sueldo justo.
 */

/* The only five states a rider's morale may ever be in. `modifier` is a
   multiplier applied to their combined race-simulation skill rating —
   never to individual attributes, and never permanently. Percentages
   unchanged from the original design. */
export const MORALE_TIERS = [
  { key: "muy_alta", label: tx("Muy alta"), color: "#5FA8D3", modifier: 1.06 },
  { key: "alta", label: tx("Alta"), color: "#3F9142", modifier: 1.03 },
  { key: "normal", label: tx("Normal"), color: "#6B7280", modifier: 1.0 },
  { key: "baja", label: tx("Baja"), color: "#E08E45", modifier: 0.97 },
  { key: "muy_baja", label: tx("Muy baja"), color: "#D64545", modifier: 0.94 },
];

/* Nombres de cada factor (desglose en la ficha del piloto). */
export const MORALE_PART_LABELS = {
  form: tx("Forma"),
  trend: tx("Campeonato"),
  expectation: tx("Expectativas"),
  teammate: tx("Compañero"),
  team: tx("Equipo"),
  contract: tx("Contrato"),
};

/* Lo que un piloto puede reprocharle al muro tras un GP gestionado. */
export const BLAME_LABELS = {
  mechanical: tx("una avería le dejó fuera"),
  attack_crash: tx("le pediste atacar y se cayó"),
  conservative_cost: tx("ir conservador le costó un puesto"),
  conservative_win: tx("ir conservador le costó la victoria"),
  bad_pit: tx("se quedó fuera con el neumático equivocado"),
  order_yield: tx("tuvo que ceder la posición"),
  order_held: tx("no le dejaste adelantar a su compañero"),
  promise_first: tx("le prometiste ser el primer piloto"),
};

export function moraleTierInfo(tierKey) {
  return MORALE_TIERS.find((t) => t.key === tierKey) || MORALE_TIERS[2];
}

function tierIndexForScore(score) {
  if (score >= 75) return 0; // muy_alta
  if (score >= 60) return 1; // alta
  if (score >= 40) return 2; // normal
  if (score >= 25) return 3; // baja
  return 4; // muy_baja
}

/* Each rider expectation tier implies a rough target band within the
   whole category's rider standings — the same distribution used to
   assign the tiers in the first place (see teamExpectations.js), reused
   here rather than duplicated so both systems always agree on what each
   tier actually means. */
/** Puestos del campeonato que se esperan de un piloto según su objetivo. */
export function expectationBand(expectation) {
  return TIER_POSITION_BAND[expectation] || null;
}

const TIER_POSITION_BAND = {
  [RIDER_EXPECTATION_TIERS[0]]: { min: 1, max: 3 },
  [RIDER_EXPECTATION_TIERS[1]]: { min: 4, max: 7 },
  [RIDER_EXPECTATION_TIERS[2]]: { min: 8, max: 13 },
  [RIDER_EXPECTATION_TIERS[3]]: { min: 14, max: 19 },
  [RIDER_EXPECTATION_TIERS[4]]: { min: 20, max: 999 },
};

/* Puntuación de un resultado (aprox. -8..+13,5): lo bien o mal que lo
   hizo respecto al puesto que le tocaba por ritmo, más un extra por
   ganar o hacer podio. Una caída resta más que una avería (la avería no
   es culpa suya: le cuesta confianza en el equipo, no en sí mismo). */
function resultScore(r) {
  if (r.crashed) {
    const cause = r.cause ?? "crash";
    if (cause !== "crash") return -3;
    return (r.blame || []).includes("attack_crash") ? -5 : -8;
  }
  const abs = r.position === 1 ? 6 : r.position <= 3 ? 4 : r.position <= 5 ? 2 : 0;
  if (!Number.isFinite(r.expected)) {
    // Resultados guardados antes de que existiera el puesto esperado
    if (r.position <= 10) return abs + 2;
    return r.points > 0 ? 0 : -3;
  }
  const scale = Math.max(3, (r.field || 20) * 0.15);
  // Acabar mal nunca pesa tanto como caerse
  const rel = clamp((r.expected - r.position) / scale, -1.2, 1.5);
  return rel * 5 + abs;
}

/* Peso de cada resultado reciente: el último pesa más y las sprints la mitad. */
function recentWeights(recent) {
  const n = recent.length;
  return recent.map((r, i) => Math.pow(0.75, n - 1 - i) * (r.sprint ? 0.5 : 1));
}

/* 1. FORMA RECIENTE (50%) — los últimos resultados (hasta 6, con sprints). */
export function recentFormScore(rider) {
  const recent = rider.recentResults || [];
  if (!recent.length) return 0;
  const w = recentWeights(recent);
  const total = w.reduce((a, b) => a + b, 0);
  const weighted = recent.reduce((s, r, i) => s + resultScore(r) * w[i], 0) / total;
  return clamp(weighted / 10, -1, 1);
}

/* Racha excepcional (tres carreras largas seguidas ganadas o tres caídas
   seguidas): salta directamente al extremo, sin la inercia de un paso por GP. */
function exceptionalRecentRun(rider) {
  const races = (rider.recentResults || []).filter((r) => !r.sprint).slice(-3);
  if (races.length < 3) return null;
  if (races.every((r) => !r.crashed && r.position === 1)) return "hot";
  if (races.every((r) => r.crashed && (r.cause ?? "crash") === "crash")) return "cold";
  return null;
}

/* 4. COMPAÑERO (10%) — media de los últimos duelos con el compañero. */
function teammateScore(rider) {
  const recent = rider.recentResults || [];
  const w = recentWeights(recent);
  let sum = 0;
  let total = 0;
  recent.forEach((r, i) => {
    if (r.teammate == null) return;
    sum += r.teammate * w[i];
    total += w[i];
  });
  return total ? clamp(sum / total, -1, 1) : 0;
}

/* 5. CONFIANZA EN EL EQUIPO (10%) — se acumula al apuntar cada resultado. */
function teamTrustScore(rider) {
  const legacy = clamp((rider.teamOrderGrievance || 0) * 0.1, 0, 0.3);
  return clamp((rider.teamTrust || 0) - legacy, -1, 1);
}

/* 2. CAMPEONATO (10%) — luchar por el título anima; ir en mitad de la
   tabla no resta (eso ya lo miden las expectativas). Victorias y podios
   de la temporada suman; quedarse lejos del líder siendo de los de
   arriba, resta un poco. */
function seasonTrendScore(rider, riderRankMap, riderStandings, totalRiders, riderWins, riderPodiums) {
  const rank = riderRankMap[rider.id];
  if (!Number.isFinite(rank) || !totalRiders) return 0;
  const rankScore = rank === 1 ? 0.5 : rank <= 3 ? 0.3 : rank <= 5 ? 0.1 : 0;
  const wins = riderWins?.[rider.id] || 0;
  const podiums = riderPodiums?.[rider.id] || 0;
  const formBonus = clamp(wins * 0.12 + podiums * 0.04, 0, 0.6);
  let gapPenalty = 0;
  if (rank > 1 && rank <= 5) {
    const rows = Object.values(riderStandings || {});
    const leaderPoints = rows.length ? Math.max(...rows.map((r) => r.points || 0)) : 0;
    const myPoints = riderStandings?.[rider.id]?.points || 0;
    gapPenalty = leaderPoints > 0 ? clamp(-((leaderPoints - myPoints) / leaderPoints), -0.4, 0) : 0;
  }
  return clamp(rankScore + formBonus + gapPenalty, -1, 1);
}

/* 3. EXPECTATION CORRECTION (15%) — purely corrective, never the driver.
   Meeting the target band is exactly neutral (0): it must never subtract
   morale just because a rider is doing what was always assumed of them.
   Only clearly beating or missing it nudges the result. */
function expectationCorrectionScore(rider, riderRankMap) {
  const band = TIER_POSITION_BAND[rider.expectation];
  const rank = riderRankMap[rider.id];
  if (!band || !Number.isFinite(rank)) return 0;
  if (rank >= band.min && rank <= band.max) return 0;
  if (rank < band.min) return clamp((band.min - rank) * 0.12, 0, 1); // muy por encima -> bonus
  const under = rank - band.max;
  return under >= 6 ? clamp(-0.5 - (under - 6) * 0.05, -1, -0.5) : clamp(-under * 0.08, -0.5, 0); // por debajo -> penalización
}

/* 4. CONTRACTUAL STABILITY (5%, never decisive): more years left and a
   salary in line with what the rider's current level would actually
   command both add a small amount of emotional stability. */
function contractStabilityScore(rider, scale) {
  const yearsFactor = clamp((rider.contractYears ?? 0) / 3, 0, 1);
  const fairSalary = computeSalary(rider, scale || 1);
  const salaryRatio = fairSalary > 0 ? (rider.salary || 0) / fairSalary : 1;
  const salaryFactor = clamp(salaryRatio - 1, -0.5, 0.5);
  // Mal pagado, un contrato largo no consuela: es justo lo que le ata a
  // ese sueldo (antes los años compensaban el sueldo y daba igual)
  const yearsPart = salaryRatio < UNDERPAID_RATIO ? Math.min(0, yearsFactor - 0.5) : yearsFactor - 0.5;
  return clamp(yearsPart * 0.6 + salaryFactor * 0.6, -1, 1);
}

/** Tramo de moral que corresponde a una puntuación 0-100. */
export function moraleTierForScore(score) {
  return MORALE_TIERS[tierIndexForScore(score)].key;
}

/** Pone la moral de un piloto en una puntuación concreta (fin de
 * temporada, ascenso bloqueado...), con su tramo. */
export function setRiderMorale(rider, score) {
  const s = Math.round(clamp(score, 0, 100));
  return { ...rider, morale: s, moraleState: { ...(rider.moraleState || {}), score: s, tier: moraleTierForScore(s) } };
}

const PART_WEIGHTS = { form: 0.5, trend: 0.1, expectation: 0.15, teammate: 0.1, team: 0.1, contract: 0.05 };

/**
 * Recalcula la moral tras un GP. Inercia: el tramo solo se mueve un paso
 * por GP (salvo racha excepcional) y la puntuación es la media de la
 * anterior y la nueva. Guarda el desglose en `moraleState.parts` (lo que
 * aporta cada factor) y deja `rider.morale` con la misma puntuación.
 */
export function updateRiderMorale(rider, ctx) {
  const { riderRankMap, riderStandings, totalRiders, riderWins, riderPodiums, scale } = ctx || {};
  const raw = {
    form: recentFormScore(rider),
    trend: seasonTrendScore(rider, riderRankMap || {}, riderStandings, totalRiders, riderWins, riderPodiums),
    expectation: expectationCorrectionScore(rider, riderRankMap || {}),
    teammate: teammateScore(rider),
    team: teamTrustScore(rider),
    contract: contractStabilityScore(rider, scale),
  };
  const parts = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Math.round(v * PART_WEIGHTS[k] * 100) / 100]));
  // El trato de su jefe de mecánicos (comunicación) suma o resta un poco
  const crewSignal = ctx?.team ? crewMoraleSignal(crewChiefForRider(ctx.team, rider.seatOwnerId || rider.id)) : 0;
  const rawSignal = clamp(Object.entries(raw).reduce((s, [k, v]) => s + v * PART_WEIGHTS[k], 0) + crewSignal, -1, 1);
  const rawScore = clamp(50 + rawSignal * 50, 0, 100);
  const rawTierIdx = tierIndexForScore(rawScore);

  const prevTierIdx = rider.moraleState ? MORALE_TIERS.findIndex((t) => t.key === rider.moraleState.tier) : tierIndexForScore(rider.morale ?? 50);
  const safPrevTierIdx = prevTierIdx < 0 ? 2 : prevTierIdx;

  const exceptional = exceptionalRecentRun(rider);
  let nextTierIdx;
  if (exceptional === "hot") nextTierIdx = 0;
  else if (exceptional === "cold") nextTierIdx = 4;
  else nextTierIdx = clamp(rawTierIdx, safPrevTierIdx - 1, safPrevTierIdx + 1);

  // La puntuación de partida es `morale` (por si algo la cambió fuera de
  // los GP: fin de temporada, un ascenso bloqueado...)
  const prevScore = rider.morale ?? rider.moraleState?.score ?? 50;
  const nextScore = Math.round(clamp(prevScore * 0.5 + rawScore * 0.5, 0, 100));

  const next = {
    ...rider,
    morale: nextScore,
    moraleState: { score: nextScore, tier: MORALE_TIERS[nextTierIdx].key, parts },
    teamTrust: Math.round((rider.teamTrust || 0) * 0.7 * 100) / 100 || 0,
  };
  // Partidas antiguas: el agravio por órdenes de equipo pasa a la confianza
  if (rider.teamOrderGrievance) {
    next.teamTrust = clamp(next.teamTrust - rider.teamOrderGrievance * 0.1, -1, 1);
    delete next.teamOrderGrievance;
  }
  return next;
}

/** Applies updateRiderMorale to every rider (titular and substitute) on
 * every team in a category, given that category's just-updated
 * standings. Meant to be called once per category, right after a race's
 * standings have been finalized for it. */
export function applyMoraleToCategoryTeams(teams, riderStandings, teamStandings, riderWins, riderPodiums, scale) {
  const riderRows = Object.entries(riderStandings || {}).sort((a, b) => b[1].points - a[1].points);
  const riderRankMap = {};
  riderRows.forEach(([id], i) => { riderRankMap[id] = i + 1; });
  const totalRiders = riderRows.length;

  const teamRows = teams.map((t) => ({ id: t.id, points: teamStandings?.[t.id] || 0 })).sort((a, b) => b.points - a.points);
  const teamRankMap = {};
  teamRows.forEach((row, i) => { teamRankMap[row.id] = i + 1; });

  return teams.map((team) => {
    const ctx = { riderRankMap, riderStandings, totalRiders, riderWins, riderPodiums, team, teamRankMap, scale };
    const riders = team.riders.map((r) => updateRiderMorale(r, ctx));
    const substitutes = {};
    Object.entries(team.substitutes || {}).forEach(([ownerId, sub]) => {
      substitutes[ownerId] = updateRiderMorale(sub, ctx);
    });
    return { ...team, riders, substitutes };
  });
}

/** Temporary multiplier applied only inside race-simulation skill
 * calculations — never to a rider's stored attributes. Defaults to the
 * "normal" (no change) multiplier for any rider without a moraleState
 * yet (brand new rider before their first race, or an older save from
 * before this system existed). */
export function moraleSkillMultiplier(rider) {
  return moraleTierInfo(rider.moraleState?.tier).modifier;
}
