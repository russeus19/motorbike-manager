import { tx } from "../i18n/index.js";

// Solo en la ficha. La simulación y las partidas guardadas siguen leyendo el perfil base.
export function displayCircuitProfile(profile) {
  if (!profile?.eventLayout) return profile;
  const { eventLayout, ...base } = profile;
  return { ...base, ...eventLayout };
}

export const CIRCUITS = [
  "Gran Premio de Tailandia — Chang International Circuit",
  "Gran Premio de Brasil — Autódromo Internacional Ayrton Senna",
  "Gran Premio de las Américas — Circuit of the Americas",
  "Gran Premio de España — Circuito de Jerez",
  "Gran Premio de Francia — Le Mans",
  "Gran Premio de Cataluña — Circuit de Barcelona-Catalunya",
  "Gran Premio de Italia — Mugello",
  "Gran Premio de Hungría — Balaton Park Circuit",
  "Gran Premio de Chequia — Brno",
  "Gran Premio de los Países Bajos — Assen",
  "Gran Premio de Alemania — Sachsenring",
  "Gran Premio de Gran Bretaña — Silverstone",
  "Gran Premio de Aragón — MotorLand Aragón",
  "Gran Premio de San Marino — Misano",
  "Gran Premio de Austria — Red Bull Ring",
  "Gran Premio de Japón — Motegi",
  "Gran Premio de Indonesia — Mandalika",
  "Gran Premio de Australia — Phillip Island",
  "Gran Premio de Malasia — Sepang",
  "Gran Premio de Qatar — Lusail International Circuit",
  "Gran Premio de Portugal — Algarve",
  "Gran Premio de la Comunitat Valenciana — Valencia",
];

/* ======================================================================
   CIRCUIT_DATES — the real 2026 MotoGP race-day date (month is
   1-indexed, day is the actual Sunday the GP is run) for each round,
   same order as CIRCUITS above. Sourced from the official 2026
   calendar (motogp.com) — genuinely the real rhythm of the season:
   back-to-back doubles in March and again in August-September, a real
   ~4-week summer gap between Germany (12 Jul) and Great Britain
   (9 Aug), rather than an evenly-spaced "one round every 7 days"
   calendar with no personality. Season 1 uses these dates as-is (real
   2026); season N uses the same month/day rhythm shifted forward by
   (N-1) years — see dateForRound below — so "temporada 3" plays out
   with the identical spacing, just three years later on the calendar.
   ====================================================================== */
export const CIRCUIT_DATES = [
  { month: 3, day: 1 },   // Tailandia
  { month: 3, day: 22 },  // Brasil
  { month: 3, day: 29 },  // Américas
  { month: 4, day: 26 },  // España — Jerez
  { month: 5, day: 10 },  // Francia — Le Mans
  { month: 5, day: 17 },  // Cataluña
  { month: 5, day: 31 },  // Italia — Mugello
  { month: 6, day: 7 },   // Hungría
  { month: 6, day: 21 },  // Chequia — Brno
  { month: 6, day: 28 },  // Países Bajos — Assen
  { month: 7, day: 12 },  // Alemania — Sachsenring
  { month: 8, day: 9 },   // Gran Bretaña — Silverstone
  { month: 8, day: 30 },  // Aragón
  { month: 9, day: 13 },  // San Marino — Misano
  { month: 9, day: 20 },  // Austria
  { month: 10, day: 4 },  // Japón — Motegi
  { month: 10, day: 11 }, // Indonesia — Mandalika
  { month: 10, day: 25 }, // Australia — Phillip Island
  { month: 11, day: 1 },  // Malasia — Sepang
  { month: 11, day: 8 },  // Qatar
  { month: 11, day: 22 }, // Portugal
  { month: 11, day: 29 }, // Comunitat Valenciana
];

export const SEASON_1_YEAR = 2026;

/** Año natural de una temporada de la partida (la 1 es 2026). */
export function seasonYear(seasonNumber = 1) {
  return SEASON_1_YEAR + ((seasonNumber ?? 1) - 1);
}

/** The real calendar date (as a JS Date, local midnight) a given round
 * falls on, for a given in-game season number. Season 1 = the real
 * 2026 dates above; season N repeats the identical month/day rhythm
 * shifted (N-1) years forward — so a career's 3rd season plays out
 * with exactly the same rest-week pattern as the 1st, just in 2028. */
export function dateForRound(round, seasonNumber = 1) {
  const d = CIRCUIT_DATES[round] || CIRCUIT_DATES[CIRCUIT_DATES.length - 1];
  const year = SEASON_1_YEAR + (seasonNumber - 1);
  return new Date(year, d.month - 1, d.day);
}


/* ======================================================================
   CIRCUIT PROFILES — one entry per round, same order as CIRCUITS above.
   Weather odds are grounded in the real climate of each country during
   the month MotoGP actually races there in 2026 (not random). Technical
   and rider-attribute weightings (0-100) reflect each track's real
   layout and character — long-straight power tracks reward Motor/
   Aerodinámica and Ritmo/Adelantamientos; tight, flowing tracks reward
   Chasis and Técnica/Adaptabilidad. Freno specifically tracks how hard
   and how often riders actually brake on THAT track — a circuit can
   have plenty of corners and still be a low-freno track if they're wide
   and fast (Assen, Phillip Island), while a track with fewer corners but
   brutal, repeated stops from high speed (Red Bull Ring, Valencia, Le
   Mans) rates high — corner count alone never determines it. Tags are drawn
   from the fixed classification list and can be used later for AI,
   commentary and strategy.
   ====================================================================== */
import { CIRCUIT_LAP_RECORDS } from "./circuitLapRecords.js";

export const CIRCUIT_PROFILES = [
  { // Chang International Circuit — Thailand
    country: tx("Tailandia"), flag: "🇹🇭", built: 2014, lengthKm: 4.554, cornersLeft: 7, cornersRight: 5,
    mainStraightM: 1000, direction: tx("horario"),
    blurb: tx("Trazado moderno construido para llevar el motociclismo a Tailandia, con una recta principal larguísima y un sector central de curvas de radio medio."),
    style: tx("Circuito rápido de trazado mixto: gran potencia en la recta, agilidad en la parte central."),
    dryPct: 88, wetPct: 12,
    tech: { motor: 80, aero: 70, chasis: 55, freno: 55, electronica: 65 },
    riderWeight: { tecnica: 55, ritmo: 60, adelantamientos: 70, mental: 50, adaptabilidad: 40, fisico: 55 },
    tags: ["Muy rápido", "Favorable para adelantamientos", "Alta exigencia electrónica"],
  },
  { // Autódromo Internacional Ayrton Senna — Brazil
    // Ficha del GP de motos. Se mantienen los parámetros de simulación de las partidas.
    eventLayout: { lengthKm: 3.835, cornersLeft: 5, cornersRight: 9, mainStraightM: 994, direction: tx("horario") },
    country: tx("Brasil"), flag: "🇧🇷", built: 1974, lengthKm: 4.3, cornersLeft: 8, cornersRight: 7,
    mainStraightM: 900, direction: tx("antihorario"),
    blurb: tx("Histórico trazado de Goiânia, reformado para el regreso de MotoGP a Brasil, ondulado y de curvas de radio variable."),
    style: tx("Circuito fluido y ondulado, exigente con el chasis en los cambios de dirección."),
    dryPct: 65, wetPct: 35,
    tech: { motor: 60, aero: 55, chasis: 75, freno: 55, electronica: 60 },
    riderWeight: { tecnica: 70, ritmo: 60, adelantamientos: 55, mental: 55, adaptabilidad: 60, fisico: 55 },
    tags: ["Muy técnico", "Alto desgaste de neumáticos"],
  },
  { // Circuit of the Americas — USA
    country: tx("Estados Unidos"), flag: "🇺🇸", built: 2012, lengthKm: 5.513, cornersLeft: 11, cornersRight: 9,
    mainStraightM: 1200, direction: tx("antihorario"),
    blurb: tx("Trazado moderno inspirado en curvas históricas, con un desnivel inicial pronunciado y una recta interminable hacia una frenada durísima."),
    style: tx("Stop & go con fuertes cambios de rasante y frenadas muy exigentes."),
    dryPct: 72, wetPct: 28,
    tech: { motor: 85, aero: 75, chasis: 60, freno: 78, electronica: 70 },
    riderWeight: { tecnica: 65, ritmo: 55, adelantamientos: 60, mental: 60, adaptabilidad: 55, fisico: 70 },
    tags: ["Stop & Go", "Muchas frenadas fuertes", "Alto desgaste de neumáticos", "Muy físico"],
  },
  { // Circuito de Jerez — Spain
    country: tx("España"), flag: "🇪🇸", built: 1985, lengthKm: 4.423, cornersLeft: 7, cornersRight: 6,
    mainStraightM: 607, direction: tx("horario"),
    blurb: tx("Trazado clásico del sur de España, estrecho y de curvas enlazadas donde el agarre mecánico manda por encima de la potencia pura."),
    style: tx("Circuito lento y revirado, con el agarre mecánico como factor decisivo."),
    dryPct: 82, wetPct: 18,
    tech: { motor: 50, aero: 45, chasis: 85, freno: 75, electronica: 60 },
    riderWeight: { tecnica: 80, ritmo: 65, adelantamientos: 55, mental: 55, adaptabilidad: 45, fisico: 50 },
    tags: ["Muy técnico", "Revirado", "Difícil adelantar"],
  },
  { // Le Mans — France
    country: tx("Francia"), flag: "🇫🇷", built: 1965, lengthKm: 4.185, cornersLeft: 8, cornersRight: 6,
    mainStraightM: 674, direction: tx("horario"),
    blurb: tx("Circuito histórico ligado al motociclismo francés, de frenadas exigentes y un firme que suele ofrecer poco agarre."),
    style: tx("Técnico y de frenadas duras, con un asfalto resbaladizo que castiga los errores."),
    dryPct: 58, wetPct: 42,
    tech: { motor: 55, aero: 50, chasis: 75, freno: 82, electronica: 65 },
    riderWeight: { tecnica: 75, ritmo: 55, adelantamientos: 65, mental: 60, adaptabilidad: 65, fisico: 50 },
    tags: ["Muchas frenadas fuertes", "Poco agarre", "Muy técnico"],
  },
  { // Circuit de Barcelona-Catalunya — Spain
    country: tx("España"), flag: "🇪🇸", built: 1991, lengthKm: 4.657, cornersLeft: 6, cornersRight: 8,
    mainStraightM: 1047, direction: tx("horario"),
    blurb: tx("Trazado de referencia en la pretemporada, combina una recta larguísima con un sector final lento y técnico que penaliza a las motos poco ágiles."),
    style: tx("Mezcla de potencia pura en recta y agilidad en el sector técnico final."),
    dryPct: 80, wetPct: 20,
    tech: { motor: 80, aero: 75, chasis: 70, freno: 60, electronica: 65 },
    riderWeight: { tecnica: 65, ritmo: 65, adelantamientos: 60, mental: 55, adaptabilidad: 45, fisico: 55 },
    tags: ["Muy rápido", "Alto desgaste de neumáticos", "Favorable para adelantamientos"],
  },
  { // Mugello — Italy
    country: tx("Italia"), flag: "🇮🇹", built: 1974, lengthKm: 5.245, cornersLeft: 9, cornersRight: 6,
    mainStraightM: 1141, direction: tx("horario"),
    blurb: tx("El templo italiano de la velocidad: la recta más larga del calendario y curvas rápidas y ondulantes que exigen máxima confianza en el tren delantero."),
    style: tx("Circuito ultrarrápido y fluido, dominado por la potencia y la aerodinámica."),
    dryPct: 85, wetPct: 15,
    tech: { motor: 95, aero: 90, chasis: 55, freno: 48, electronica: 60 },
    riderWeight: { tecnica: 60, ritmo: 70, adelantamientos: 55, mental: 65, adaptabilidad: 40, fisico: 60 },
    tags: ["Muy rápido", "Alta velocidad", "Alto desgaste de neumáticos"],
  },
  { // Balaton Park Circuit — Hungary
    country: tx("Hungría"), flag: "🇭🇺", built: 2025, lengthKm: 4.1, cornersLeft: 8, cornersRight: 6,
    mainStraightM: 750, direction: tx("horario"),
    blurb: tx("Circuito totalmente nuevo junto al lago Balaton, de trazado moderno y todavía con poco histórico sobre cómo evoluciona su agarre."),
    style: tx("Trazado moderno de velocidad media, con curvas técnicas enlazadas."),
    dryPct: 78, wetPct: 22,
    tech: { motor: 65, aero: 60, chasis: 70, freno: 58, electronica: 65 },
    riderWeight: { tecnica: 65, ritmo: 55, adelantamientos: 55, mental: 60, adaptabilidad: 70, fisico: 50 },
    tags: ["Poco agarre", "Muy técnico"],
  },
  { // Brno — Czechia
    country: tx("Chequia"), flag: "🇨🇿", built: 1987, lengthKm: 5.403, cornersLeft: 8, cornersRight: 6,
    mainStraightM: 636, direction: tx("horario"),
    blurb: tx("Trazado ondulado sobre colinas, con fuertes cambios de rasante que hacen perder la referencia visual en varias curvas."),
    style: tx("Circuito ondulado y fluido, con ciegos pronunciados que exigen confianza."),
    dryPct: 70, wetPct: 30,
    tech: { motor: 70, aero: 65, chasis: 75, freno: 62, electronica: 60 },
    riderWeight: { tecnica: 70, ritmo: 60, adelantamientos: 55, mental: 60, adaptabilidad: 55, fisico: 60 },
    tags: ["Muy técnico", "Alto desgaste de neumáticos"],
  },
  { // Assen — Netherlands
    country: tx("Países Bajos"), flag: "🇳🇱", built: 1955, lengthKm: 4.542, cornersLeft: 10, cornersRight: 8,
    mainStraightM: 500, direction: tx("horario"),
    blurb: tx("La «Catedral» del motociclismo: un trazado fluido de curvas enlazadas sin apenas rectas, donde el ritmo nunca se corta."),
    style: tx("Circuito muy técnico y fluido, sin rectas largas, puro ritmo de curva en curva."),
    dryPct: 60, wetPct: 40,
    tech: { motor: 55, aero: 55, chasis: 85, freno: 38, electronica: 65 },
    riderWeight: { tecnica: 80, ritmo: 70, adelantamientos: 45, mental: 55, adaptabilidad: 60, fisico: 55 },
    tags: ["Muy técnico", "Revirado", "Difícil adelantar"],
  },
  { // Sachsenring — Germany
    country: tx("Alemania"), flag: "🇩🇪", built: 1996, lengthKm: 3.671, cornersLeft: 10, cornersRight: 3,
    mainStraightM: 700, direction: tx("antihorario"),
    blurb: tx("El trazado más corto del calendario: una sucesión de curvas a izquierdas que castiga físicamente el brazo derecho de los pilotos."),
    style: tx("Extremadamente técnico y revirado, con un desequilibrio brutal hacia las curvas a izquierdas."),
    dryPct: 78, wetPct: 22,
    tech: { motor: 45, aero: 45, chasis: 90, freno: 68, electronica: 60 },
    riderWeight: { tecnica: 85, ritmo: 55, adelantamientos: 40, mental: 60, adaptabilidad: 45, fisico: 75 },
    tags: ["Muy técnico", "Revirado", "Difícil adelantar", "Muy físico"],
  },
  { // Silverstone — Great Britain
    country: tx("Reino Unido"), flag: "🇬🇧", built: 1948, lengthKm: 5.9, cornersLeft: 9, cornersRight: 9,
    mainStraightM: 770, direction: tx("horario"),
    blurb: tx("El trazado más largo y rápido del calendario, con curvas de gran radio tomadas a velocidades altísimas y un clima notoriamente cambiante."),
    style: tx("Circuito de muy alta velocidad, exigente con los neumáticos y con el tiempo como comodín constante."),
    dryPct: 60, wetPct: 40,
    tech: { motor: 85, aero: 90, chasis: 65, freno: 42, electronica: 55 },
    riderWeight: { tecnica: 65, ritmo: 70, adelantamientos: 55, mental: 60, adaptabilidad: 65, fisico: 65 },
    tags: ["Muy rápido", "Alta velocidad", "Alto desgaste de neumáticos"],
  },
  { // MotorLand Aragón — Spain
    country: tx("España"), flag: "🇪🇸", built: 2009, lengthKm: 5.077, cornersLeft: 10, cornersRight: 7,
    mainStraightM: 968, direction: tx("horario"),
    blurb: tx("Circuito largo y variado, con una recta principal exigente y un tramo final lento salpicado de curvas de baja velocidad."),
    style: tx("Trazado variado que mezcla sectores muy rápidos con un cierre técnico y lento."),
    dryPct: 85, wetPct: 15,
    tech: { motor: 75, aero: 70, chasis: 70, freno: 65, electronica: 65 },
    riderWeight: { tecnica: 65, ritmo: 60, adelantamientos: 60, mental: 55, adaptabilidad: 50, fisico: 55 },
    tags: ["Muy rápido", "Alto desgaste de neumáticos", "Favorable para adelantamientos"],
  },
  { // Misano — San Marino / Italy
    country: tx("San Marino"), flag: "🇸🇲", built: 1972, lengthKm: 4.226, cornersLeft: 10, cornersRight: 6,
    mainStraightM: 600, direction: tx("horario"),
    blurb: tx("Circuito costero del Adriático, de curvas encadenadas muy exigentes con el tren delantero y con frenadas fuertes."),
    style: tx("Técnico y de frenadas contundentes, castiga la falta de agilidad en curvas lentas."),
    dryPct: 82, wetPct: 18,
    tech: { motor: 60, aero: 55, chasis: 80, freno: 78, electronica: 65 },
    riderWeight: { tecnica: 75, ritmo: 60, adelantamientos: 60, mental: 55, adaptabilidad: 50, fisico: 55 },
    tags: ["Muy técnico", "Muchas frenadas fuertes"],
  },
  { // Red Bull Ring — Austria
    country: tx("Austria"), flag: "🇦🇹", built: 1969, lengthKm: 4.318, cornersLeft: 6, cornersRight: 4,
    mainStraightM: 626, direction: tx("horario"),
    blurb: tx("Trazado corto de montaña con varias rectas larguísimas separadas por frenadas brutales, ideal para las motos más potentes."),
    style: tx("Vuelta corta dominada por la potencia pura y las frenadas al límite."),
    dryPct: 78, wetPct: 22,
    tech: { motor: 95, aero: 80, chasis: 45, freno: 82, electronica: 65 },
    riderWeight: { tecnica: 50, ritmo: 55, adelantamientos: 75, mental: 55, adaptabilidad: 40, fisico: 50 },
    tags: ["Muy rápido", "Stop & Go", "Muchas frenadas fuertes", "Favorable para adelantamientos"],
  },
  { // Motegi — Japan
    country: tx("Japón"), flag: "🇯🇵", built: 1997, lengthKm: 4.801, cornersLeft: 7, cornersRight: 7,
    mainStraightM: 762, direction: tx("antihorario"),
    blurb: tx("Trazado japonés de firme abrasivo, con una larga recta y un sector final de curvas de parada que castiga los frenos."),
    style: tx("Superficie abrasiva y sector final de stop & go muy exigente con los frenos."),
    dryPct: 70, wetPct: 30,
    tech: { motor: 75, aero: 65, chasis: 65, freno: 78, electronica: 65 },
    riderWeight: { tecnica: 65, ritmo: 55, adelantamientos: 65, mental: 55, adaptabilidad: 60, fisico: 55 },
    tags: ["Stop & Go", "Alto desgaste de neumáticos", "Muchas frenadas fuertes"],
  },
  { // Mandalika — Indonesia
    country: tx("Indonesia"), flag: "🇮🇩", built: 2021, lengthKm: 4.31, cornersLeft: 9, cornersRight: 8,
    mainStraightM: 655, direction: tx("antihorario"),
    blurb: tx("Circuito junto al mar en Lombok, de trazado muy revirado y superficie todavía cambiante entre sesiones."),
    style: tx("Muy técnico y sinuoso, con un agarre que varía notablemente durante el fin de semana."),
    dryPct: 65, wetPct: 35,
    tech: { motor: 55, aero: 55, chasis: 80, freno: 68, electronica: 60 },
    riderWeight: { tecnica: 75, ritmo: 55, adelantamientos: 50, mental: 55, adaptabilidad: 65, fisico: 60 },
    tags: ["Revirado", "Muy técnico", "Poco agarre"],
  },
  { // Phillip Island — Australia
    country: tx("Australia"), flag: "🇦🇺", built: 1956, lengthKm: 4.445, cornersLeft: 6, cornersRight: 6,
    mainStraightM: 900, direction: tx("horario"),
    blurb: tx("Circuito costero junto al océano, con curvas de gran velocidad encadenadas y un viento constante que puede cambiar la carrera."),
    style: tx("Muy rápido y fluido, con el viento del océano como factor físico añadido."),
    dryPct: 65, wetPct: 35,
    tech: { motor: 75, aero: 85, chasis: 65, freno: 32, electronica: 55 },
    riderWeight: { tecnica: 65, ritmo: 65, adelantamientos: 55, mental: 60, adaptabilidad: 70, fisico: 65 },
    tags: ["Muy rápido", "Alta velocidad", "Muy físico"],
  },
  { // Sepang — Malaysia
    country: tx("Malasia"), flag: "🇲🇾", built: 1999, lengthKm: 5.543, cornersLeft: 8, cornersRight: 7,
    mainStraightM: 927, direction: tx("antihorario"),
    blurb: tx("Trazado exigente en clima ecuatorial, con una recta larga hacia una frenada durísima y un calor extremo que castiga físicamente."),
    style: tx("Calor y humedad extremos, recta larga y frenada durísima al final."),
    dryPct: 55, wetPct: 45,
    tech: { motor: 80, aero: 70, chasis: 65, freno: 72, electronica: 65 },
    riderWeight: { tecnica: 60, ritmo: 55, adelantamientos: 65, mental: 55, adaptabilidad: 55, fisico: 75 },
    tags: ["Muy rápido", "Stop & Go", "Muy físico", "Alto desgaste de neumáticos"],
  },
  { // Lusail International Circuit — Qatar
    country: tx("Catar"), flag: "🇶🇦", built: 2004, lengthKm: 5.38, cornersLeft: 9, cornersRight: 7,
    mainStraightM: 1068, direction: tx("horario"),
    blurb: tx("Único trazado del calendario disputado de noche, en pleno desierto, con una recta principal enorme y curvas rápidas de radio amplio."),
    style: tx("Carrera nocturna en el desierto: potencia pura y curvas rápidas de gran radio."),
    dryPct: 99, wetPct: 1,
    tech: { motor: 90, aero: 80, chasis: 55, freno: 45, electronica: 65 },
    riderWeight: { tecnica: 55, ritmo: 65, adelantamientos: 60, mental: 55, adaptabilidad: 35, fisico: 50 },
    tags: ["Muy rápido", "Alta velocidad", "Favorable para adelantamientos"],
  },
  { // Algarve (Portimão) — Portugal
    country: tx("Portugal"), flag: "🇵🇹", built: 2008, lengthKm: 4.653, cornersLeft: 8, cornersRight: 7,
    mainStraightM: 968, direction: tx("horario"),
    blurb: tx("Una montaña rusa junto al Atlántico, con desniveles muy pronunciados que esconden el trazado y ponen a prueba la confianza del piloto."),
    style: tx("Fuertes desniveles y curvas ciegas que exigen memoria y confianza en la moto."),
    dryPct: 62, wetPct: 38,
    tech: { motor: 70, aero: 65, chasis: 75, freno: 68, electronica: 60 },
    riderWeight: { tecnica: 80, ritmo: 60, adelantamientos: 55, mental: 65, adaptabilidad: 55, fisico: 60 },
    tags: ["Muy técnico", "Alto desgaste de neumáticos"],
  },
  { // Circuit Ricardo Tormo — Valencia, Spain
    eventLayout: { cornersLeft: 9, cornersRight: 5 },
    country: tx("España"), flag: "🇪🇸", built: 1999, lengthKm: 4.005, cornersLeft: 8, cornersRight: 6,
    mainStraightM: 876, direction: tx("antihorario"),
    blurb: tx("Trazado corto y de ritmo lento, con muchas frenadas y curvas de baja velocidad que dificultan enormemente adelantar."),
    style: tx("Circuito corto y lento, con hastiales técnicos donde adelantar es casi imposible."),
    dryPct: 78, wetPct: 22,
    tech: { motor: 50, aero: 45, chasis: 80, freno: 80, electronica: 70 },
    riderWeight: { tecnica: 75, ritmo: 55, adelantamientos: 45, mental: 60, adaptabilidad: 45, fisico: 45 },
    tags: ["Muy técnico", "Difícil adelantar", "Muchas frenadas fuertes"],
  },
];

// Attach each circuit's real-world reference data (laps, pole, worst
// qualifier, winner time, worst-classified gap) by round order — see
// circuitLapRecords.js for what each field means and where it came from.
// Also attach the round index itself, so a rider's favorite-circuit tag
// (utils/riders.js) can check "is this round X" without needing the
// round number threaded through every function call.
CIRCUIT_PROFILES.forEach((c, i) => { c.records = CIRCUIT_LAP_RECORDS[i]; c.round = i; });
