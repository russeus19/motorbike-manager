import { INJURY_LABELS, INJURY_NAMES } from "../data/injuries.js";
import { POINTS } from "../data/pointsSystem.js";
import { availableTestRider, bikeAvg, wildcardsAllowed, WILDCARDS_PER_GP } from "./bikeDevelopment.js";
import { crewChiefForRider, crewPaceMod } from "./staff.js";
import { BIKE_CIRCUIT_FIT_WEIGHT, RIDER_CIRCUIT_FIT_WEIGHT, circuitBikeFit, circuitRiderFit } from "./circuitFit.js";
import { clamp, pick, randInt, weightedPick } from "./random.js";
import { moraleSkillMultiplier } from "./riderMorale.js";
import { riderSkill, wetRiderSkill } from "./riders.js";
import { teamDisplayName } from "./teamNaming.js";
import { bikeConfidenceNow, confidencePaceMod } from "./bikeConfidence.js";
import { bikeForSeat } from "../data/motogpBikeTiers.js";
import { tx } from "../i18n/index.js";

/** "Al límite mental" special-skill tag: a rider who thrives on nerve
 * alone rides right at the edge of control — brilliant when things are
 * going well, but when morale drops low, that same edge tips into real
 * risk. Flat +5 percentage points added straight onto dnfChance,
 * exactly like the other tags' flat +4% bonus is added onto skill —
 * only while morale sits at "Baja" or "Muy baja"; a normal or good
 * mood carries no penalty at all. */
function hasMentalLimitPenalty(rider) {
  if (!(rider.tags || []).some((t) => t.type === "mentalLimit")) return false;
  const tier = rider.moraleState?.tier;
  return tier === "baja" || tier === "muy_baja";
}

/** "Míster Regularidad" special-skill tag: the mirror image of "Al
 * límite mental" — a rider whose composure holds steady rather than
 * needing a great mood to perform, but does need at LEAST a normal
 * mood: -4 percentage points off dnfChance whenever morale sits at
 * Normal, Alta, or Muy alta, with no bonus at all once it actually
 * drops to Baja or Muy baja (regularity only goes so far). */
function hasRegularidadBonus(rider) {
  if (!(rider.tags || []).some((t) => t.type === "regularidad")) return false;
  const tier = rider.moraleState?.tier;
  return tier === "normal" || tier === "alta" || tier === "muy_alta";
}

/* How much a grid position alone is worth in perf-units, added to a
   rider's race preRoll. Calibrated by Monte Carlo against an idealized
   equal-skill grid so that, all else being equal, P1 wins ~40% of the
   time, P2 ~20%, P3 ~13%, P4 ~8%, P5 ~5%, P6 ~3%, decaying naturally
   from there — never so large that skill/machinery stop mattering, but
   real enough that qualifying well is genuinely worth something. */
export function computeGridBonus(gridPosition) {
  if (!Number.isFinite(gridPosition) || gridPosition < 1) return 0;
  return 7 * Math.pow(0.72, gridPosition - 1);
}

export function findInTeamRoster(team, id) {
  const own = team.riders.find((r) => r.id === id);
  if (own) return own;
  const subs = team.substitutes || {};
  for (const ownerId of Object.keys(subs)) {
    if (subs[ownerId].id === id) return subs[ownerId];
  }
  // A team's own test rider (see utils/testRiders.js) is a real signed
  // rider on this exact roster, same as a titular or a substitute —
  // just doing a different job. Every caller of this function (locating
  // who owns a rider for negotiation purposes, firing, etc.) needs to
  // find them here too, not just in .riders/.substitutes.
  if (team.testRider && team.testRider.id === id) return team.testRider;
  return null;
}



export function raceLineup(team) {
  return team.riders
    .map((r) => {
      // Cedido a otro equipo (utils/riderLoans.js): su equipo corre sin él
      if (r.onLoan) return null;
      if (r.injury && r.injury.sidelined && r.injury.gpRemaining > 0) {
        const sub = team.substitutes?.[r.id];
        if (!sub) return null;
        if (sub.injury && sub.injury.sidelined && sub.injury.gpRemaining > 0) return null;
        return { ...sub, seatOwnerId: r.id, seatOwnerName: r.name };
      }
      return r;
    })
    .filter(Boolean)
    // Wildcard del probador (MotoGP, utils/bikeDevelopment.js)
    .concat(team.wildcardNext && (team.wildcardsUsed || 0) < wildcardsAllowed(team) && availableTestRider(team) ? [{ ...team.testRider, wildcard: true }] : []);
}


/* ctx = { categoryKey, seasonNumber, round }: con él, cada piloto corre con
   su confianza con la moto (utils/bikeConfidence.js). Sin él (pantallas
   que solo listan pilotos), la última registrada. */
export function buildEntries(teamsList, ctx = null) {
  const entries = [];
  const seen = new Set(); // un mismo piloto nunca sale dos veces en parrilla
  // Como mucho WILDCARDS_PER_GP wildcards por GP: primero el tuyo y después
  // por orden de equipo (igual en todas las sesiones del fin de semana)
  const wildcardTeams = teamsList.filter((t) => raceLineup(t).some((r) => r.wildcard));
  const allowedWildcards = new Set([...wildcardTeams.filter((t) => t.id === "player"), ...wildcardTeams.filter((t) => t.id !== "player")].slice(0, WILDCARDS_PER_GP).map((t) => t.id));
  teamsList.forEach((t) => {
    const teamAvg = bikeAvg(t.bike);
    raceLineup(t).forEach((r) => {
      if (r.wildcard && !allowedWildcards.has(t.id)) return;
      if (seen.has(r.id)) return;
      seen.add(r.id);
      // MotoGP: cada asiento corre con su moto (bug corregido: un satélite
      // con la moto del año pasado corría con la del equipo, la cliente-top
      // o la oficial; el asiento solo cambiaba lo que se veía en pantalla)
      const seatIndex = (t.riders || []).findIndex((x) => x.id === (r.seatOwnerId || r.id));
      const seatBike = ctx?.seatTiers && !r.wildcard && seatIndex >= 0
        ? bikeForSeat(t, seatIndex, ctx.categoryKey, ctx.previousBikes, ctx.seatTiers)
        : t.bike;
      const bAvg = seatBike === t.bike ? teamAvg : bikeAvg(seatBike);
      // Su jefe de mecánicos (el del puesto: un sustituto hereda el del titular)
      const crew = crewChiefForRider(t, r.seatOwnerId || r.id);
      const conf = ctx ? bikeConfidenceNow(r, t, ctx) : (r.bikeConf?.v ?? null);
      entries.push({ ...r, teamId: t.id, teamName: teamDisplayName(t), teamColor: t.color, bikeAvgVal: bAvg, bike: seatBike, crewDry: crewPaceMod(crew, false), crewWet: crewPaceMod(crew, true), confMod: confidencePaceMod(conf), raceDataMod: raceDataModOf(r, ctx), baseMod: setupBaseModOf(r, ctx), formMod: seasonFormMod(r, ctx?.seasonNumber) });
    });
  });
  return entries;
}


/** "De cristal" special-skill tag: a rider whose body simply doesn't
 * hold up as well — genuinely more fragile physically, or worn down
 * by one surgery too many. Flat +5 percentage points added directly
 * onto the "grave" severity weight whenever an injury is rolled at
 * all (see rollInjury below) — same flat-bonus pattern as "Al límite
 * mental"'s own +5 on dnfChance, just landing on a different roll.
 * Always on, unlike "Al límite mental" — this isn't mood-dependent,
 * it's a standing physical trait. */
function hasGlassBodyPenalty(rider) {
  return (rider.tags || []).some((t) => t.type === "glassBody");
}

export function rollInjury(r, circuit, isWet, roundsLeftInSeason) {
  const speedFactor = circuit ? clamp((circuit.mainStraightM - 700) / 500, -0.25, 0.6) : 0;
  const ageFactor = r.age >= 33 ? 0.15 : r.age >= 29 ? 0.05 : -0.05;
  const fisicoFactor = (62 - r.fisico) * 0.004;
  const crashFactor = clamp((r.crashesThisSeason || 0) * 0.03, 0, 0.2);
  const wetFactor = isWet ? 0.06 : 0;
  const severityPush = clamp(speedFactor + ageFactor + fisicoFactor + crashFactor + wetFactor, -0.25, 0.55);

  const noneWeight = clamp(70 - severityPush * 70, 22, 85);
  const remainder = 100 - noneWeight;
  const weights = {
    none: noneWeight,
    leve: remainder * (20 / 30),
    moderada: remainder * (7 / 30),
    grave: remainder * (2 / 30) + (hasGlassBodyPenalty(r) ? 5 : 0),
    muyGrave: remainder * (1 / 30),
  };
  const severity = weightedPick(weights);
  if (severity === "none") return null;

  const gpTotal = severity === "leve" ? randInt(1, 2)
    : severity === "moderada" ? randInt(2, 5)
    : severity === "grave" ? randInt(6, 12)
    : Math.max(1, Math.min(roundsLeftInSeason, randInt(13, 22)));

  return {
    name: pick(INJURY_NAMES[severity]),
    severity,
    severityLabel: INJURY_LABELS[severity],
    sidelined: severity !== "leve",
    gpTotal,
    gpRemaining: gpTotal,
  };
}

/**
 * A believable lap time for THIS circuit and THIS category — the single
 * source of truth for lap time everywhere it's needed (qualifying,
 * race classification), so MotoGP/Moto2/Moto3 never end up sharing an
 * identical pole time again. Built from the circuit's own real
 * characteristics (length, main straight, how twisty it is) rather than
 * length alone, then scaled by a realistic category speed factor:
 * Moto2 laps run ~3-4% slower than MotoGP on a typical circuit, Moto3
 * ~8-9% slower — matching the gaps actually seen on a real MotoGP
 * weekend, not a flat, arbitrary number.
 */
const CATEGORY_SPEED_FACTOR = { motogp: 1, moto2: 0.965, moto3: 0.915, moto3junior: 0.905, moto2ech: 0.955, moto4ec: 0.88, r3cup: 0.86, stockech: 0.94 };

export function estimateAvgSpeedKmh(circuit, categoryKey) {
  if (!circuit) return 155;
  const totalCorners = (circuit.cornersLeft || 0) + (circuit.cornersRight || 0);
  const cornerDensity = circuit.lengthKm ? totalCorners / circuit.lengthKm : 3;
  // A track with many corners packed into a short lap runs a much lower
  // average speed than a flowing, wide-open one — this is what actually
  // separates a stop-and-go circuit from a power track, not raw length.
  let baseSpeed = 175 - cornerDensity * 4.2;
  baseSpeed += clamp(((circuit.mainStraightM ?? 700) - 700) * 0.012, -6, 8);
  baseSpeed = clamp(baseSpeed, 148, 192);
  return baseSpeed * (CATEGORY_SPEED_FACTOR[categoryKey] ?? 1);
}

/** Referencia de tiempos de una categoría en un circuito. Las de
 * MotoJunior no tienen registros propios: Moto3 Junior corre con motos
 * de Moto3 algo menos evolucionadas (sus registros un 1,5 % más lentos,
 * ~80 % de vueltas) y Moto2 ECh con motos de Moto2 de serie (un 1,2 %
 * más lentos, ~85 % de vueltas). */
const DERIVED_RECORDS = { moto3junior: { from: "moto3", slow: 1.015, laps: 0.8 }, moto2ech: { from: "moto2", slow: 1.012, laps: 0.85 }, moto4ec: { from: "moto3", slow: 1.06, laps: 0.7 }, stockech: { from: "moto2", slow: 1.03, laps: 0.8 } };
export function lapRecordFor(circuit, categoryKey) {
  const own = circuit?.records?.[categoryKey];
  const derived = DERIVED_RECORDS[categoryKey];
  if (own || !derived) return own;
  const m3 = circuit?.records?.[derived.from];
  if (!m3) return null;
  const slow = (v) => (v ? v * derived.slow : v);
  const laps = m3.laps ? Math.max(10, Math.round(m3.laps * derived.laps)) : null;
  return {
    laps,
    poleSeconds: slow(m3.poleSeconds),
    worstQualiSeconds: slow(m3.worstQualiSeconds),
    winnerSeconds: m3.winnerSeconds && m3.laps && laps ? slow(m3.winnerSeconds / m3.laps) * laps : null,
    worstGapSeconds: m3.worstGapSeconds,
  };
}

export function estimateLapSeconds(circuit, categoryKey, isQualifying = false) {
  const real = lapRecordFor(circuit, categoryKey);
  if (real) {
    // The real figure is a reference point, not a fixed constant — every
    // simulated qualifying/race jitters around it (roughly ±1.8%) so a
    // given circuit's pole or race pace lands in the same realistic
    // neighborhood without ever being an exact repeat of the same
    // millisecond time after time.
    const jitter = 1 + (Math.random() * 2 - 1) * 0.018;
    if (isQualifying && real.poleSeconds) return real.poleSeconds * jitter;
    if (!isQualifying && real.winnerSeconds && real.laps) return (real.winnerSeconds / real.laps) * jitter;
  }
  const speed = estimateAvgSpeedKmh(circuit, categoryKey);
  const lapSeconds = ((circuit?.lengthKm ?? 4.5) / speed) * 3600;
  // A qualifying flying lap (light fuel, fresh tyre, one all-out attempt)
  // runs a little quicker than typical race pace across a full distance.
  return isQualifying ? lapSeconds * 0.955 : lapSeconds;
}

/**
 * A single qualifying session: one flying lap each, correlated with (but
 * not identical to) race pace — same skill/bike/circuit-fit foundation,
 * fresh random roll. Crash risk is real but lower than a full race (one
 * lap of pushing, not 20+), and any resulting injury forces sidelining
 * for THIS race regardless of its rolled severity — even a mild knock in
 * Q means missing Sunday, since there's no time to arrange a substitute
 * before the race. Returns grid order (crashed riders sent to the back,
 * in random order among themselves, since they set no valid time),
 * pole/qualifying times for display, and each crash's injury result so
 * the caller can attach it to the roster before the race is built.
 */
export function simulateQualifying(entries, circuit, isWet, roundsLeftInSeason, categoryKey) {
  const rolled = entries.map((r) => {
    const wetPenaltyMult = isWet ? 1.4 + (60 - r.adaptabilidad) / 100 : 1;
    const mentalLimitBonus = hasMentalLimitPenalty(r) ? 0.05 : 0;
    const regularidadBonus = hasRegularidadBonus(r) ? 0.04 : 0;
    const dnfChance = clamp(
      (((100 - r.mental) / 100) * 0.15 + (r.adelantamientos / 100) * 0.08 - (r.fisico / 100) * 0.06) * wetPenaltyMult * 0.35 + mentalLimitBonus - regularidadBonus,
      0.005, 0.21
    );
    const crashed = Math.random() < dnfChance;
    const skill = (isWet ? wetRiderSkill(r, circuit, false, true) : riderSkill(r, circuit, false, true)) * moraleSkillMultiplier(r);

    let circuitMod = 0;
    if (circuit) {
      const bikeFit = circuitBikeFit(r.bike || { motor: r.bikeAvgVal, chasis: r.bikeAvgVal, aero: r.bikeAvgVal, freno: r.bikeAvgVal, electronica: r.bikeAvgVal }, circuit.tech);
      const riderFit = circuitRiderFit(r, circuit.riderWeight);
      circuitMod = clamp(bikeFit * BIKE_CIRCUIT_FIT_WEIGHT, -5, 5) + clamp(riderFit * RIDER_CIRCUIT_FIT_WEIGHT, -8, 8);
    }
    const pace = skill * 0.5 + r.bikeAvgVal * 0.35 + circuitMod + ((isWet ? r.crewWet : r.crewDry) || 0) + (r.confMod || 0) + (r.baseMod || 0) + (r.formMod || 0) + Math.random() * 12;

    let injuryResult = null;
    if (crashed) {
      injuryResult = rollInjury(r, circuit, isWet, roundsLeftInSeason ?? 22);
      // Any crash injury in qualifying costs the rider Sunday's race no
      // matter how mild it looked on paper — sidelined is forced true
      // here (raceLineup already excludes anyone sidelined with
      // gpRemaining > 0), while the underlying severity/gpTotal stay
      // exactly as rolled for however many further races it costs
      // beyond this one.
      if (injuryResult) injuryResult = { ...injuryResult, sidelined: true };
    }
    return { ...r, pace, crashed, injuryResult };
  });

  const clean = rolled.filter((r) => !r.crashed).sort((a, b) => b.pace - a.pace);
  const crashedRiders = rolled.filter((r) => r.crashed).sort(() => Math.random() - 0.5);
  const ordered = [...clean, ...crashedRiders];

  const gridPositionById = {};
  ordered.forEach((r, i) => { gridPositionById[r.id] = i + 1; });

  // A qualifying lap runs lighter and on a fresh tyre, so it's quicker
  // than the race-pace baseline used for the race classification — and
  // now genuinely varies by category, not just by circuit length.
  const lapSeconds = estimateLapSeconds(circuit, categoryKey, true);
  const bestPace = clean.length ? clean[0].pace : 0;
  const realRecord = lapRecordFor(circuit, categoryKey);
  const qualiGapCeiling = (realRecord?.worstQualiSeconds && realRecord?.poleSeconds)
    ? realRecord.worstQualiSeconds - realRecord.poleSeconds
    : 3.5;
  const withTimes = ordered.map((r, i) => {
    if (r.crashed) return { ...r, gridPosition: i + 1, qualyTimeDisplay: tx("Sin tiempo") };
    const gapSeconds = i === 0 ? 0 : clamp((bestPace - r.pace) * 0.05, 0.01, qualiGapCeiling);
    return {
      ...r,
      gridPosition: i + 1,
      qualyTimeSeconds: lapSeconds + gapSeconds,
      qualyTimeDisplay: i === 0 ? formatRaceTime(lapSeconds) : `+${gapSeconds.toFixed(3)}`,
    };
  });

  return {
    results: withTimes,
    poleRiderId: clean.length ? clean[0].id : null,
    gridPositionById,
  };
}

/* Circuit influence is intentionally modest: the bike-fit and rider-fit
   deltas are bounded to roughly ±8 points each on a ~0-100 performance
   scale, i.e. it can swing a result by something in the 10-20% range —
   enough to reward the right bike/rider for the track without ever being
   the dominant factor (skill and machinery still weigh far more). */


/** Ritmo de carrera que dan los datos de los test de MotoGP (las
 * simulaciones de carrera, ver utils/motogpTesting.js): solo en carrera
 * y solo en los GP siguientes al test. */
function raceDataModOf(rider, ctx) {
  const d = rider?.testRaceData;
  if (!d || !ctx || ctx.categoryKey !== "motogp" || d.season !== ctx.seasonNumber) return 0;
  return (ctx.round ?? 0) < d.untilRound ? d.value || 0 : 0;
}

/* Forma de la temporada: cada piloto tiene años mejores y peores que no
   salen de sus atributos (Bagnaia en 2025, Quartararo de 2021 a 2022, el
   Mir campeón de 2020). Es fija para todo el año y la misma en cualquier
   pantalla: sale de un sorteo con su id y la temporada, sin guardar nada.
   Sin ella, el mejor conjunto piloto+moto ganaba el título el 70-85% de
   las veces y en su mejor edad encadenaba títulos (Cano, seis seguidos
   con hasta 357 puntos de ventaja). En ritmo: σ ≈ SEASON_FORM_SIGMA,
   como mucho ±2,5σ. */
export const SEASON_FORM_SIGMA = 1.2;
function hashUnit(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return ((h >>> 0) % 100000) / 100000;
}
export function seasonFormMod(rider, seasonNumber) {
  if (!rider || seasonNumber == null) return 0;
  const id = String(rider.id);
  // Suma de cuatro uniformes: casi una normal, sin colas absurdas
  const z = [1, 2, 3, 4].reduce((s, k) => s + hashUnit(`${id}|${seasonNumber}|forma${k}`), 0) - 2;
  return Math.round(clamp(z * Math.sqrt(3) * SEASON_FORM_SIGMA, -2.5 * SEASON_FORM_SIGMA, 2.5 * SEASON_FORM_SIGMA) * 100) / 100;
}

/** La base de puesta a punto elegida en Buriram (MotoGP): ritmo en
 * clasificación y carrera en los primeros GP. */
function setupBaseModOf(rider, ctx) {
  const b = rider?.setupBase;
  if (!b || !ctx || ctx.categoryKey !== "motogp" || b.season !== ctx.seasonNumber) return 0;
  return (ctx.round ?? 0) < b.untilRound ? b.value || 0 : 0;
}

/** Reparto de un abandono entre caída y avería (mecánica/eléctrica),
 * con la misma fórmula que simulateEntries. Lo usa el directo de un GP
 * gestionado, donde el abandono de tus pilotos se decide vuelta a vuelta. */
function failureShares(r, circuit, isWet) {
  const motorRel = r.bike?.motor ?? r.bikeAvgVal;
  const frenoRel = r.bike?.freno ?? r.bikeAvgVal;
  const electRel = r.bike?.electronica ?? r.bikeAvgVal;
  const reliability = (motorRel + frenoRel + electRel) / 3;
  const mechChance = clamp(0.40 - (reliability - 70) * 0.004, 0.12, 0.55);
  let crashBias = 0;
  if (isWet) crashBias += 0.12;
  if (circuit?.tags?.includes("Poco agarre")) crashBias += 0.08;
  if (circuit?.tags?.includes("Muy técnico") || circuit?.tags?.includes("Revirado")) crashBias += 0.05;
  crashBias += (r.adelantamientos - 60) * 0.001;
  crashBias -= (r.tecnica - 60) * 0.0008;
  crashBias -= (r.mental - 60) * 0.0006;
  crashBias -= (r.adaptabilidad - 60) * (isWet ? 0.001 : 0.0005);
  const crashShare = clamp((1 - mechChance) + crashBias, 0.35, 0.85);
  const mechRel = (motorRel + frenoRel) / 2;
  const electricalShare = clamp(0.35 + (mechRel - electRel) * 0.01, 0.15, 0.6);
  return { crashShare, electricalShare };
}

export function simulateEntries(entries, circuit, isWet, roundsLeftInSeason, gridPositionById = null, pointsTable = POINTS, dnfScale = 1, isSprint = false, tyreCtx = null) {
  // GP gestionado: el resultado ya salió del directo (tus pilotos, vuelta
  // a vuelta, según el modo que les pediste) y no se vuelve a simular.
  if (tyreCtx?.preset) return tyreCtx.preset;
  let bestPreRoll = -Infinity;
  let poleRiderId = null;

  const results = entries.map((r) => {
    const wetPenaltyMult = isWet ? 1.5 + (60 - r.adaptabilidad) / 100 : 1;
    const leveInjuryPenalty = (r.injury && !r.injury.sidelined && r.injury.gpRemaining > 0) ? 6 : 0;
    // Tuned up ×1.6 across the board (both the raw formula and its
    // floor, so the relative gap between a careful and a reckless
    // rider stays exactly the same, only the whole scale moves) — a
    // real 22-24 rider grid usually sees 3-6 DNFs per race (roughly
    // 15-25% of the field), and the untuned numbers here (≈3% for a
    // top rider, ≈7-8% for a middling one in the dry) landed well
    // under that across a full season.
    const mentalLimitBonus = hasMentalLimitPenalty(r) ? 0.05 : 0;
    const regularidadBonus = hasRegularidadBonus(r) ? 0.04 : 0;
    const dnfChance = clamp(
      (((100 - r.mental) / 100) * 0.15 + (r.adelantamientos / 100) * 0.08 - (r.fisico / 100) * 0.06) * wetPenaltyMult * dnfScale * 1.6 + mentalLimitBonus - regularidadBonus,
      0.02 * dnfScale * 1.6, 0.5
    );
    // Estrategia de neumáticos (solo en un GP gestionado): la mejor
    // elección para las condiciones reales no cambia nada; el resto
    // resta rendimiento y puede aumentar el riesgo de abandono.
    const tyre = tyreCtx?.byRider?.[r.id] || null;
    const effectiveDnfChance = Math.min(0.6, dnfChance * (tyre?.dnfMult ?? 1));
    // En un GP gestionado, el abandono de tus pilotos no se sortea aquí:
    // se decide vuelta a vuelta en el directo, según el modo que les pidas.
    const decidedLive = !!tyreCtx?.liveIds?.includes(r.id);
    const crashed = !decidedLive && Math.random() < effectiveDnfChance;
    const skill = (isWet ? wetRiderSkill(r, circuit, isSprint, false, gridPositionById?.[r.id]) : riderSkill(r, circuit, isSprint, false, gridPositionById?.[r.id])) * moraleSkillMultiplier(r);

    let circuitMod = 0;
    if (circuit) {
      const bikeFit = circuitBikeFit(r.bike || { motor: r.bikeAvgVal, chasis: r.bikeAvgVal, aero: r.bikeAvgVal, freno: r.bikeAvgVal, electronica: r.bikeAvgVal }, circuit.tech);
      const riderFit = circuitRiderFit(r, circuit.riderWeight);
      circuitMod = clamp(bikeFit * BIKE_CIRCUIT_FIT_WEIGHT, -5, 5) + clamp(riderFit * RIDER_CIRCUIT_FIT_WEIGHT, -8, 8);
      if (circuit.tags?.includes("Alto desgaste de neumáticos")) {
        const wearResist = (r.ritmo * 0.6 + r.fisico * 0.4);
        circuitMod -= clamp((68 - wearResist) / 12, -1, 3.5);
      }
    }

    const gridBonus = gridPositionById ? computeGridBonus(gridPositionById[r.id]) : 0;
    const preRoll = skill * 0.5 + r.bikeAvgVal * 0.35 + circuitMod + ((isWet ? r.crewWet : r.crewDry) || 0) + (r.confMod || 0) + (r.raceDataMod || 0) + (r.baseMod || 0) + (r.formMod || 0) - leveInjuryPenalty + gridBonus;
    if (preRoll > bestPreRoll) { bestPreRoll = preRoll; poleRiderId = r.id; }

    let dnfCause = null;
    let injuryResult = null;
    let liveRisk = null;
    if (decidedLive) {
      const shares = failureShares(r, circuit, isWet);
      liveRisk = { dnfChance: effectiveDnfChance, crashShare: shares.crashShare, electricalShare: shares.electricalShare };
    }
    if (crashed) {
      const motorRel = r.bike?.motor ?? r.bikeAvgVal;
      const frenoRel = r.bike?.freno ?? r.bikeAvgVal;
      const electRel = r.bike?.electronica ?? r.bikeAvgVal;
      const reliability = (motorRel + frenoRel + electRel) / 3;
      const mechChance = clamp(0.40 - (reliability - 70) * 0.004, 0.12, 0.55);
      let crashBias = 0;
      if (isWet) crashBias += 0.12;
      if (circuit?.tags?.includes("Poco agarre")) crashBias += 0.08;
      if (circuit?.tags?.includes("Muy técnico") || circuit?.tags?.includes("Revirado")) crashBias += 0.05;
      crashBias += (r.adelantamientos - 60) * 0.001;
      crashBias -= (r.tecnica - 60) * 0.0008;
      crashBias -= (r.mental - 60) * 0.0006;
      crashBias -= (r.adaptabilidad - 60) * (isWet ? 0.001 : 0.0005);
      const crashShare = clamp((1 - mechChance) + crashBias, 0.35, 0.85);
      if (Math.random() < crashShare) {
        dnfCause = "crash";
        injuryResult = rollInjury(r, circuit, isWet, roundsLeftInSeason ?? 22);
      } else {
        // Split the non-crash failure between the engine/brakes
        // (mechanical) and the electronics unit (electrical) — a bike
        // whose electronics are relatively weaker than its motor/freno
        // fails electrically more often, and vice versa.
        const mechRel = (motorRel + frenoRel) / 2;
        const electricalShare = clamp(0.35 + (mechRel - electRel) * 0.01, 0.15, 0.6);
        dnfCause = Math.random() < electricalShare ? "electrical" : "mechanical";
      }
    }

    const perf = preRoll + Math.random() * 15 + (tyre?.perfDelta ?? 0) - (crashed ? 999 : 0);
    // A rider's single best lap of the race — biased by the same
    // skill/bike/circuit fit as their overall pace, but rolled
    // independently, since the fastest lap and the race result are
    // related but not identical (someone can post the fastest lap
    // chasing a win they don't get, or on a late charge after a bad
    // start). Never rolled for anyone who didn't finish.
    const bestLapRoll = crashed ? -Infinity : skill * 0.5 + r.bikeAvgVal * 0.35 + circuitMod + (r.confMod || 0) + (r.formMod || 0) + Math.random() * 20;
    return { ...r, perf, preRoll, crashed, dnfCause, injuryResult, bestLapRoll, ...(tyre ? { tyres: { front: tyre.front, rear: tyre.rear } } : {}), ...(liveRisk ? { liveRisk } : {}) };
  });
  // Puesto "esperado" de cada uno: el que le tocaría por su ritmo real
  // (piloto, moto, circuito y parrilla) antes del azar de la carrera.
  // La moral compara el resultado con esto, no solo el puesto absoluto.
  const byPace = [...results].sort((a, b) => b.preRoll - a.preRoll);
  const expectedById = Object.fromEntries(byPace.map((r, i) => [r.id, i + 1]));
  results.sort((a, b) => b.perf - a.perf);
  let pointsIdx = 0;
  const withPoints = annotateTeammates(results.map((r, i) => {
    let points = 0;
    if (!r.crashed && pointsIdx < pointsTable.length) { points = pointsTable[pointsIdx]; pointsIdx++; }
    const { preRoll: _p, ...rest } = r;
    return { ...rest, position: i + 1, points, expectedPos: expectedById[r.id], fieldSize: results.length };
  }));
  const fastestLapEntry = withPoints.reduce((best, r) => (
    !r.crashed && r.bestLapRoll > (best?.bestLapRoll ?? -Infinity) ? r : best
  ), null);
  return { results: withPoints, poleRiderId, fastestLapRiderId: fastestLapEntry?.id ?? null };
}


export function simulateRound(playerTeam, rivalTeams, circuit, isWet, roundsLeftInSeason, gridPositionById, pointsTable, dnfScale, isSprint = false, tyreCtx = null, confCtx = null) {
  return simulateEntries(buildEntries([playerTeam, ...rivalTeams], confCtx), circuit, isWet, roundsLeftInSeason, gridPositionById, pointsTable, dnfScale, isSprint, tyreCtx);
}


export function simulateFullGridRound(teams, circuit, isWet, roundsLeftInSeason, gridPositionById, pointsTable, dnfScale, isSprint = false, tyreCtx = null, confCtx = null) {
  return simulateEntries(buildEntries(teams, confCtx), circuit, isWet, roundsLeftInSeason, gridPositionById, pointsTable, dnfScale, isSprint, tyreCtx);
}

/**
 * Duelo con el compañero de equipo en una carrera (para la moral):
 * +1 si acaba por delante, -1 si por detrás o si se cae él; null si no
 * hay compañero o el duelo no cuenta (avería de uno de los dos, o el
 * compañero se cae).
 */
export function annotateTeammates(results) {
  const byTeam = {};
  results.forEach((r) => { (byTeam[r.teamId] ||= []).push(r); });
  return results.map((r) => {
    const mate = (byTeam[r.teamId] || []).find((x) => x.id !== r.id);
    if (!mate) return { ...r, teammateDelta: null };
    const mechanical = (x) => x.crashed && x.dnfCause && x.dnfCause !== "crash";
    if (mechanical(r) || mechanical(mate)) return { ...r, teammateDelta: null };
    if (r.crashed) return { ...r, teammateDelta: -1 };
    if (mate.crashed) return { ...r, teammateDelta: null };
    return { ...r, teammateDelta: r.position < mate.position ? 1 : -1 };
  });
}

/* Confianza en el equipo: lo que resta cada cosa que el piloto achaca al
   equipo (averías y decisiones del muro). Se va recuperando sola. */
const TRUST_HIT = {
  mechanical: -0.25,
  attack_crash: -0.3,
  conservative_cost: -0.2,
  conservative_win: -0.3,
  bad_pit: -0.2,
  order_yield: -0.3,
  order_held: -0.15,
  promise_first: -0.4,
};

/** Apunta un resultado en la forma reciente del piloto (últimos 6) y,
 * si toca, en su confianza en el equipo. `res` es el resultado completo
 * de la simulación (puesto esperado, causa del abandono, duelo con el
 * compañero y lo que se achaca al muro). */
function recordRecentResult(rider, position, points, crashed, isSprint, res) {
  const entry = {
    position, points: points ?? 0, crashed: !!crashed, sprint: !!isSprint,
    cause: crashed ? (res?.dnfCause ?? "crash") : null,
    expected: res?.expectedPos ?? null, field: res?.fieldSize ?? null,
    teammate: res?.teammateDelta ?? null, blame: res?.blame ?? null,
  };
  const recentResults = [...(rider.recentResults || []), entry].slice(-6);
  let trust = rider.teamTrust || 0;
  if (crashed && entry.cause && entry.cause !== "crash") trust += TRUST_HIT.mechanical;
  (entry.blame || []).forEach((b) => { trust += TRUST_HIT[b] ?? 0; });
  const out = { recentResults, teamTrust: Math.max(-1, Math.min(1, trust)) };
  // Promesa rota (le hiciste ceder siendo tu primer piloto): se le cae la moral
  if ((entry.blame || []).includes("promise_first")) {
    out.promises = (rider.promises || []).map((p) => (p.kind === "first_rider" && p.status === "open" ? { ...p, status: "broken" } : p));
    out.morale = Math.max(0, (rider.morale ?? 50) - 8);
  }
  return out;
}

/* Increment career wins/podiums for a given category based on a race result */


export function bumpCareerStats(rider, categoryKey, position, crashed, points, isSprint = false, res = null) {
  const recent = recordRecentResult(rider, position, points, crashed, isSprint, res);
  if (isSprint) {
    if (crashed || position > 3) return { ...rider, ...recent };
    const careerSprintPodiums = { ...rider.careerSprintPodiums, [categoryKey]: (rider.careerSprintPodiums?.[categoryKey] || 0) + 1 };
    const careerSprintWins = position === 1 ? { ...rider.careerSprintWins, [categoryKey]: (rider.careerSprintWins?.[categoryKey] || 0) + 1 } : rider.careerSprintWins;
    return { ...rider, ...recent, careerSprintPodiums, careerSprintWins };
  }
  // Every real (non-sprint) race counts here, win or crash alike — this
  // is "how many times have they actually lined up", the number the
  // Trayectoria tab needs to show wins/podiums against for them to mean
  // anything (3 wins out of 4 races reads very differently from 3 out
  // of 40).
  const careerRaces = { ...rider.careerRaces, [categoryKey]: (rider.careerRaces?.[categoryKey] || 0) + 1 };
  // Same idea as careerRaces above, but reset every season transition
  // (see utils/seasonHistory.js's own recordSeasonHistory) instead of
  // accumulating across a whole career — needed specifically to record
  // a test rider's own "corrió N carreras este año" in their season
  // history entry, since standings alone only ever carry points, never
  // a race count.
  const seasonRaceStarts = (rider.seasonRaceStarts || 0) + 1;
  // Dónde ha corrido por última vez (ver riders.js, subReferenceCategory)
  const lastRaceCategory = categoryKey;
  if (crashed) return { ...rider, ...recent, careerRaces, seasonRaceStarts, lastRaceCategory, crashesThisSeason: (rider.crashesThisSeason || 0) + 1 };
  if (position > 3) return { ...rider, ...recent, careerRaces, seasonRaceStarts, lastRaceCategory };
  const careerPodiums = { ...rider.careerPodiums, [categoryKey]: (rider.careerPodiums?.[categoryKey] || 0) + 1 };
  const careerWins = position === 1 ? { ...rider.careerWins, [categoryKey]: (rider.careerWins?.[categoryKey] || 0) + 1 } : rider.careerWins;
  return { ...rider, ...recent, careerRaces, seasonRaceStarts, lastRaceCategory, careerPodiums, careerWins };
}

/* Record each rider's final championship position (and title badge, if any)
   into their season history, using the standings from the season that just
   finished. Must be called before those standings are reset. */


export function estimateLaps(circuit, categoryKey) {
  const real = lapRecordFor(circuit, categoryKey)?.laps;
  if (real) return real;
  if (categoryKey === "moto3junior") return Math.max(10, Math.round(80 / circuit.lengthKm));
  if (categoryKey === "moto2ech") return Math.max(10, Math.round(90 / circuit.lengthKm));
  if (categoryKey === "moto4ec") return Math.max(8, Math.round(70 / circuit.lengthKm));
  if (categoryKey === "r3cup") return Math.max(8, Math.round(70 / circuit.lengthKm));
  if (categoryKey === "stockech") return Math.max(10, Math.round(85 / circuit.lengthKm));
  return Math.max(10, Math.round(112 / circuit.lengthKm));
}


export function formatRaceTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, "0")}`;
}


export function formatGap(gapSeconds) {
  if (gapSeconds < 60) return `+${gapSeconds.toFixed(3)}`;
  const m = Math.floor(gapSeconds / 60);
  const s = gapSeconds - m * 60;
  return `+${m}:${s.toFixed(3).padStart(6, "0")}`;
}


export function buildClassificationDisplay(results, circuit, fastestLapRiderId = null, categoryKey = null, isSprint = false) {
  const fullLaps = estimateLaps(circuit, categoryKey);
  const laps = isSprint ? Math.max(3, Math.round(fullLaps / 2)) : fullLaps;
  const lapSeconds = estimateLapSeconds(circuit, categoryKey, false);
  const winnerTotal = laps * lapSeconds;
  const finishers = results.filter((r) => !r.crashed);
  const bestPerf = finishers.length ? finishers[0].perf : 0;
  const gapCeiling = (lapRecordFor(circuit, categoryKey)?.worstGapSeconds ?? 95) * (isSprint ? 0.5 : 1);
  return results.map((r) => {
    const isFastestLap = fastestLapRiderId != null && r.id === fastestLapRiderId;
    if (r.crashed) {
      return { ...r, laps: r.crashLap ?? Math.max(1, laps - randInt(1, 6)), timeDisplay: tx("DNF"), gapDisplay: tx("DNF"), gapSeconds: null, isFastestLap };
    }
    const gapSeconds = r.position === 1 ? 0 : clamp((bestPerf - r.perf) * 0.18, 0.1, gapCeiling);
    return {
      ...r,
      laps,
      timeDisplay: r.position === 1 ? formatRaceTime(winnerTotal) : formatGap(gapSeconds),
      gapDisplay: r.position === 1 ? tx("Líder") : formatGap(gapSeconds),
      gapSeconds,
      isFastestLap,
    };
  });
}

