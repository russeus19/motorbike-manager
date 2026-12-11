import { clamp } from "./random.js";
import { raceMainRoundsFor } from "../data/categoryCalendar.js";
import { realCareerOf } from "../data/realCareers.js";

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
/** Carácter de la marca de un equipo, sin lo que haya desarrollado. */
export function brandCharacter(team, categoryKey) {
  if (!team || SINGLE_MAKE.has(categoryKey)) return 0;
  return CATEGORY_BRAND_CHARACTER[categoryKey]?.[team.manufacturer] ?? BRAND_CHARACTER[team.manufacturer] ?? 0;
}

export function bikeCharacter(team, categoryKey) {
  if (!team || SINGLE_MAKE.has(categoryKey)) return 0;
  const brand = team.manufacturer;
  const base = CATEGORY_BRAND_CHARACTER[categoryKey]?.[brand] ?? BRAND_CHARACTER[brand] ?? 0;
  const b = team.bike;
  // Lo desarrollado hacia un lado se queda en la moto: si se hizo a medida
  // de un piloto, el que llegue con otro estilo lo notará
  const dev = b ? clamp((((b.motor ?? 0) + (b.freno ?? 0)) - ((b.chasis ?? 0) + (b.aero ?? 0))) / 2 * 0.15, -1, 1) : 0;
  // Lo que ha cambiado de carácter la moto de este año (rolloverBike)
  return base + dev + (team.specDrift || 0);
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
/* La adaptabilidad decide lo rápido que un piloto se hace a una moto
   nueva: con qué confianza llega y cuánto recupera en cada GP. Uno muy
   adaptable (90) está cómodo en unos 3 GP; uno poco adaptable (30), en
   unos 8. */
function freshStart(rider, winter) {
  return Math.round(25 + (rider?.adaptabilidad ?? 60) * 0.3 + (winter ? WINTER_TEST_BONUS : 0));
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
    // Partidas nuevas o pilotos sin registro: asentados si ya estaban en el
    // equipo. El probador conoce la moto aunque salga a sustituir a alguien
    // (un sustituto de fuera empieza de cero)
    return rider.isNewTeamThisSeason && rider.role !== "probador" ? Math.min(ceiling, freshStart(rider, winter)) : ceiling - CONFIDENCE_ESTABLISHED_GAP;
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

/** Fija la confianza de un piloto con la moto de `team` (los test de
 * MotoGP la suben o la bajan según el programa elegido). */
export function withBikeConf(rider, team, categoryKey, seasonNumber, v) {
  return { ...rider, bikeConf: { v: Math.round(clamp(v, 5, 100) * 10) / 10, key: teamKey(team, categoryKey), brand: team.manufacturer ?? null, cat: categoryKey, season: seasonNumber ?? null, ceiling: confidenceCeiling(rider, team, categoryKey) } };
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
  let v = before + (ceiling - before) * (0.08 + adapt * 0.0025) * frac;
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

/* ======================================================================
   AL CREAR LA PARTIDA: quién llega nuevo a su moto en 2026
   ======================================================================
   La trayectoria real (data/realCareers.js) dice con qué equipo y en qué
   categoría corrió cada piloto en 2025. Con eso se siembra la confianza
   de partida de toda la parrilla:
     - mismo equipo que en 2025 → asentado (a 3 de su techo);
     - misma categoría y misma marca, otro equipo → conserva buena parte;
     - otra marca, o llega a la categoría → empieza de cero, con los test
       de invierno hechos (Toprak a la Yamaha de MotoGP, Moreira...).
   Sin trayectoria real (WorldSSP, WorldSPB, copas...), asentado. */
const GENERIC_TEAM_WORDS = new Set(["racing", "team", "motogp", "moto2", "moto3", "worldsbk", "sbk", "wsbk", "worldssp", "wssp", "ssp", "worldspb", "spb", "wcr", "indep", "independent", "satellite", "factory", "gp", "the", "by", "de", "official", "world", "superbike", "superbikes", "supersport", "moto", "junior", "it", "and", "y", "motorsport", "motorsports", "academy", "squadra", "corse", "di", "srl", "sponsor"]);
const BRAND_WORDS = new Set(["ducati", "yamaha", "honda", "ktm", "aprilia", "bmw", "motorrad", "kawasaki", "bimota", "kalex", "boscoscuro", "triumph", "husqvarna", "gasgas", "cfmoto", "suzuki", "kove", "qj", "qjmotor", "mv", "agusta", "forward"]);
const BRAND_BY_WORD = { ducati: "Ducati", yamaha: "Yamaha", honda: "Honda", ktm: "KTM", aprilia: "Aprilia", bmw: "BMW", kawasaki: "Kawasaki", bimota: "Kawasaki", kalex: "Kalex", boscoscuro: "Boscoscuro", triumph: "Triumph", husqvarna: "Husqvarna", gasgas: "GasGas", cfmoto: "CFMoto", suzuki: "Suzuki", forward: "Forward" };

function words(text) {
  return String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}
// Palabras de un equipo, sin las genéricas. Las del logo (logoId: "lcr",
// "tech3", "gresini"...) son su identidad estable; las del nombre pueden
// ser de un patrocinador que cambia de equipo (Castrol pasó de LCR a HRC).
function teamWords(team) {
  const tpl = String(team?.nameTemplate || "").replace(/\{[^}]*\}/g, " ");
  const keep = (w) => !GENERIC_TEAM_WORDS.has(w) && w.length > 1;
  const logo = new Set(words(String(team?.logoId || "").replace(/_/g, " ")).filter((w) => keep(w) && !BRAND_WORDS.has(w)));
  const all = new Set([...words(team?.name), ...words(tpl), ...logo].filter(keep));
  return { logo, all };
}

/** Equipo actual de la categoría al que corresponde un nombre de equipo de
 * 2025: puntúa sobre todo compartir una palabra del logo o una que no
 * lleva ningún otro equipo (así "Red Bull KTM Tech3" no se confunde con la
 * KTM oficial por "Red Bull"), y después el parecido del nombre entero. */
function matchTeam2025(name2025, teams, wordSets, uniqueWords) {
  const parts = String(name2025 || "").split(" / ").reverse(); // el último, el de final de año
  for (const part of parts) {
    const ws = new Set(words(part).filter((w) => !GENERIC_TEAM_WORDS.has(w) && w.length > 1));
    if (!ws.size) continue;
    let best = null, bestScore = 0;
    teams.forEach((t, i) => {
      const { logo, all } = wordSets[i];
      let score = 0;
      ws.forEach((w) => { if (logo.has(w)) score += 5; else if (all.has(w) && uniqueWords.has(w) && !BRAND_WORDS.has(w)) score += 2; });
      const inter = [...ws].filter((w) => all.has(w)).length;
      score += inter / (ws.size + all.size - inter);
      if (score > bestScore) { bestScore = score; best = t; }
    });
    if (best && bestScore >= 0.5) return best;
  }
  return null;
}

function brandInName(name) {
  const hit = words(name).find((w) => BRAND_BY_WORD[w]);
  return hit ? BRAND_BY_WORD[hit] : null;
}

function seedRider(rider, team, categoryKey, ctxTeams) {
  if (!rider || rider.bikeConf) return rider;
  const ceiling = confidenceCeiling(rider, team, categoryKey);
  const career = realCareerOf(rider);
  const rec = (v) => ({ ...rider, bikeConf: { v, key: teamKey(team, categoryKey), brand: team.manufacturer ?? null, cat: categoryKey, season: 1, ceiling } });
  if (!career.length) return rider; // sin datos: asentado (bikeConfidenceNow)
  const established = ceiling - CONFIDENCE_ESTABLISHED_GAP;
  const fresh = Math.min(ceiling, freshStart(rider, true));
  const row = career.filter((r) => r[0] === 2025 && r[1] === categoryKey).slice(-1)[0];
  if (!row) return rec(fresh); // llega nuevo a la categoría
  if (!row[3]) return rider; // corrió en ella, pero no consta con quién
  const prevTeam = matchTeam2025(row[3], ctxTeams.teams, ctxTeams.wordSets, ctxTeams.unique);
  if (prevTeam && (prevTeam === team || prevTeam.logoId === team.logoId)) return rider; // sigue en su equipo
  const prevBrand = prevTeam?.manufacturer ?? brandInName(row[3]);
  if (prevBrand && prevBrand === team.manufacturer) return rec(Math.max(fresh, Math.round(established * 0.85)));
  return rec(fresh);
}

/** Siembra la confianza de partida de todos los pilotos de una partida nueva. */
export function seedInitialBikeConfidence(game) {
  if (!game) return game;
  const seedCategory = (teams, categoryKey) => {
    const wordSets = teams.map(teamWords);
    const count = {};
    wordSets.forEach((ws) => ws.all.forEach((w) => { count[w] = (count[w] || 0) + 1; }));
    const unique = new Set(Object.keys(count).filter((w) => count[w] === 1));
    const ctxTeams = { teams, wordSets, unique };
    return teams.map((t) => ({ ...t, riders: (t.riders || []).map((r) => seedRider(r, t, categoryKey, ctxTeams)) }));
  };
  const played = seedCategory([game.playerTeam, ...(game.rivalTeams || [])], game.category);
  const otherCategories = Object.fromEntries(Object.entries(game.otherCategories || {}).map(([k, c]) => [k, { ...c, teams: seedCategory(c.teams || [], k) }]));
  return { ...game, playerTeam: played[0], rivalTeams: played.slice(1), otherCategories };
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
