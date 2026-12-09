import { clamp } from "./random.js";
import { raceMainRoundsFor } from "../data/categoryCalendar.js";

/* ======================================================================
   CONFIANZA CON LA MOTO
   ======================================================================
   Lo cómodo que va un piloto con su moto (0-100). Sube con las vueltas
   que da con ella y baja con cada caída, cada avería, cuando la moto se
   aleja de su estilo y, sobre todo, cuando cambia de equipo o de marca.

   - Estilo del piloto: se deduce de sus atributos. Quien adelanta mucho
     más de lo que destaca en técnica y ritmo pilota "agresivo, de
     frenada"; al revés, "fino, de paso por curva".
   - Carácter de la moto: el de su marca (Ducati, KTM o BMW de motor y
     frenada; Yamaha de paso por curva...), desplazado un poco por lo que
     el equipo desarrolla (motor y freno lo acercan al primero; chasis y
     aero, al segundo). En las copas monomarca, todas iguales y neutras.
   - Cuanto peor encajan, más bajo el techo de confianza que puede
     alcanzar; la adaptabilidad lo suaviza y acelera la adaptación.
   - En pista: entre -3 y +0,75 de ritmo, es decir, un recién llegado a
     otra marca va como con una moto unos 7 puntos peor al principio y lo
     recupera en 4-8 GP.

   Se guarda en rider.bikeConf = { v, key, brand, cat, season, ceiling }.
   Los cambios de equipo no se registran donde ocurren (mercado,
   sustituciones, cesiones...): se detectan al comparar ese registro con
   la moto que lleva ahora (bikeConfidenceNow). */

// Carácter por marca: + motor y frenada (stop-and-go), - paso por curva
const BRAND_CHARACTER = {
  Ducati: 0.8, KTM: 1.2, Honda: 0.4, Aprilia: -0.4, Yamaha: -1.0,
  BMW: 1.0, Kawasaki: -0.2, Triumph: 0.2, "MV Agusta": 0.3, Suzuki: 0, Kove: 0, "QJ Motor": 0,
  Kalex: -0.3, Boscoscuro: 0.5, Forward: 0,
  Husqvarna: 0.6, GasGas: 0.6, CFMoto: 0,
};
// En Moto3 la Honda NSF250R es la moto de paso por curva frente a la KTM
const CATEGORY_BRAND_CHARACTER = { moto3: { Honda: -0.5 }, moto3junior: { Honda: -0.5 } };
// Copas monomarca: todos con la misma moto, sin carácter que elegir
const SINGLE_MAKE = new Set(["moto4ec", "r3cup", "worldwcr"]);

export const CONFIDENCE_ESTABLISHED_GAP = 3; // un titular asentado va a 3 de su techo
const WINTER_TEST_BONUS = 15;
const NEW_BIKE_WINTER_DROP = 6;

/** Estilo de pilotaje (-2,5 fino/paso por curva … +2,5 agresivo/frenada). */
export function ridingStyle(rider) {
  const a = rider?.adelantamientos ?? 60;
  const smooth = ((rider?.tecnica ?? 60) + (rider?.ritmo ?? 60)) / 2;
  return clamp((a - smooth) / 4, -2.5, 2.5);
}

/** Carácter de la moto que lleva un equipo (-1,8 … +1,8). */
export function bikeCharacter(team, categoryKey) {
  if (!team || SINGLE_MAKE.has(categoryKey)) return 0;
  const brand = team.manufacturer;
  const base = CATEGORY_BRAND_CHARACTER[categoryKey]?.[brand] ?? BRAND_CHARACTER[brand] ?? 0;
  const b = team.bike;
  const dev = b ? clamp((((b.motor ?? 0) + (b.freno ?? 0)) - ((b.chasis ?? 0) + (b.aero ?? 0))) / 2 * 0.15, -0.6, 0.6) : 0;
  return base + dev;
}

/** Hasta dónde puede llegar su confianza con esa moto (60-100). */
export function confidenceCeiling(rider, team, categoryKey) {
  const mismatch = Math.max(0, Math.abs(ridingStyle(rider) - bikeCharacter(team, categoryKey)) - 0.6);
  const adapt = rider?.adaptabilidad ?? 60;
  return clamp(Math.round(100 - mismatch * 10 * (1.3 - adapt / 100)), 60, 100);
}

const teamKey = (team, categoryKey) => `${categoryKey}|${team?.logoId || team?.name || team?.id}`;

function isPreseason(categoryKey, round) {
  const first = raceMainRoundsFor(categoryKey)[0] ?? 0;
  return (round ?? 0) <= first;
}

/** Con qué confianza llega a una moto nueva (otra marca u otra categoría). */
function freshStart(rider, winter) {
  return Math.round(30 + (rider?.adaptabilidad ?? 60) * 0.2 + (winter ? WINTER_TEST_BONUS : 0));
}

/**
 * Confianza de un piloto con la moto de `team` ahora mismo, con los
 * cambios de equipo, de marca o de año ya aplicados.
 * ctx = { categoryKey, seasonNumber, round }.
 */
export function bikeConfidenceNow(rider, team, ctx = {}) {
  if (!rider || !team) return null;
  const { categoryKey, seasonNumber, round } = ctx;
  const ceiling = confidenceCeiling(rider, team, categoryKey);
  const rec = rider.bikeConf;
  const key = teamKey(team, categoryKey);
  const winter = isPreseason(categoryKey, round);
  if (!rec) {
    // Partidas nuevas o pilotos sin registro: asentados si ya estaban en el equipo
    return rider.isNewTeamThisSeason ? Math.min(ceiling, freshStart(rider, winter)) : ceiling - CONFIDENCE_ESTABLISHED_GAP;
  }
  const sameBike = rec.key === key && rec.brand === team.manufacturer;
  if (sameBike) {
    // Moto del año nuevo: un paso atrás que los test de invierno casi recuperan
    const newYear = seasonNumber != null && rec.season != null && rec.season < seasonNumber;
    return clamp(rec.v - (newYear ? NEW_BIKE_WINTER_DROP : 0), 5, 100);
  }
  const sameBrand = rec.brand === team.manufacturer && rec.cat === categoryKey;
  const start = freshStart(rider, winter);
  // Misma marca, otro equipo: conoce la moto, pero no a su gente ni su puesta a punto
  return clamp(Math.round(sameBrand ? Math.max(start, rec.v * 0.85) : start), 5, 100);
}

/** Lo que suma o resta en el ritmo de carrera y de clasificación. */
export function confidencePaceMod(value) {
  if (!Number.isFinite(value)) return 0;
  return clamp((value - 85) * 0.05, -3, 0.75);
}

/**
 * Tras un GP: la confianza se acerca a su techo según las vueltas dadas
 * (y su adaptabilidad), y baja con una caída o una avería. Devuelve el
 * piloto con el registro actualizado y, para avisar, los cambios notables.
 */
export function updateBikeConfidenceAfterRace(rider, team, result, ctx = {}) {
  const { categoryKey, seasonNumber, totalLaps } = ctx;
  const before = bikeConfidenceNow(rider, team, ctx);
  if (before == null) return { rider, notes: [] };
  const ceiling = confidenceCeiling(rider, team, categoryKey);
  const adapt = rider.adaptabilidad ?? 60;
  const lapsDone = result ? (result.laps ?? 0) : 0;
  const frac = result ? 0.35 + 0.65 * clamp(totalLaps ? lapsDone / totalLaps : 1, 0, 1) : 0.35;
  let v = before + (ceiling - before) * (0.14 + adapt * 0.0015) * frac;
  const crashed = result?.crashed && (!result.dnfCause || result.dnfCause === "crash");
  const broke = result?.crashed && (result.dnfCause === "mechanical" || result.dnfCause === "electrical");
  if (crashed) v -= 4 + (100 - (rider.mental ?? 60)) * 0.06 + (result.injuryResult ? 4 : 0);
  if (broke) v -= 3;
  v = Math.round(clamp(v, 5, 100) * 10) / 10;

  const prev = rider.bikeConf;
  const key = teamKey(team, categoryKey);
  const notes = [];
  if (before < 80 && v >= 80) notes.push("comodo");
  if (before >= 50 && v < 50) notes.push(crashed ? "caida" : "perdida");
  if (prev && prev.key === key && Number.isFinite(prev.ceiling)) {
    if (ceiling <= prev.ceiling - 3) notes.push("piezasMal");
    else if (ceiling >= prev.ceiling + 3) notes.push("piezasBien");
  }
  const bikeConf = { v, key, brand: team.manufacturer ?? null, cat: categoryKey, season: seasonNumber ?? prev?.season ?? null, ceiling };
  return { rider: { ...rider, bikeConf }, notes };
}

/** Para el mercado de la IA: cuánto valora un equipo cómo encajaría el
 * piloto con su moto (±5) y que ya conozca la marca (+3). */
export function bikeFitMarketBonus(rider, team, categoryKey) {
  if (!rider || !team || SINGLE_MAKE.has(categoryKey)) return 0;
  const fit = (confidenceCeiling(rider, team, categoryKey) - 88) * 0.2;
  const knowsBrand = rider.bikeConf?.brand && rider.bikeConf.brand === team.manufacturer ? 3 : 0;
  return clamp(fit, -5, 3) + knowsBrand;
}

/* --- Textos para la interfaz --- */
export function styleLabel(rider) {
  const s = ridingStyle(rider);
  if (s >= 0.6) return "Agresivo, de frenada";
  if (s <= -0.6) return "Fino, de paso por curva";
  return "Versátil";
}

export function bikeCharacterLabel(team, categoryKey) {
  if (SINGLE_MAKE.has(categoryKey)) return "Monomarca, neutra";
  const c = bikeCharacter(team, categoryKey);
  if (c >= 0.5) return "De motor y frenada";
  if (c <= -0.5) return "De paso por curva";
  return "Equilibrada";
}

export function fitLabel(rider, team, categoryKey) {
  const ceiling = confidenceCeiling(rider, team, categoryKey);
  if (ceiling >= 93) return "Buen encaje";
  if (ceiling >= 82) return "Encaje normal";
  return "Mal encaje";
}

export function confidenceLabel(value) {
  if (value >= 85) return "Muy cómodo";
  if (value >= 70) return "Cómodo";
  if (value >= 50) return "Adaptándose";
  return "Incómodo";
}
