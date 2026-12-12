import { ATTRS } from "../data/attributes.js";
import { PERSONALITIES } from "../data/personalities.js";
import { clamp, pick, randInt, weightedPick } from "./random.js";
import { tx } from "../i18n/index.js";
import { realCareerOf } from "../data/realCareers.js";

/** Plazas de un equipo: 2 en todas las categorías salvo los equipos de
 * Moto3 Junior, que llevan las suyas reales (de 1 a 3), en `seats`. */
export function rosterSize(team) {
  return Number.isFinite(team?.seats) && team.seats > 0 ? team.seats : 2;
}

/* Tope de nómina de un equipo de la IA: lo que se gasta en sueldos de
   pilotos no puede pasar de esta parte de su presupuesto de referencia.
   Antes la única comprobación era que el sueldo nuevo cupiera en la caja
   entera, y había equipos con la nómina en el 100 % del presupuesto. */
export const PAYROLL_CAP = 0.7;

/** Lo que le queda a un equipo para el sueldo de un piloto nuevo, contando
 * los sueldos de los que siguen (todos menos `leavingIds`). */
export function payrollRoom(team, leavingIds = []) {
  const ref = team?.budgetTarget ?? team?.baseBudget ?? team?.budget ?? 0;
  const staying = (team?.riders || []).filter((r) => !leavingIds.includes(r.id)).reduce((s, r) => s + (r.salary || 0), 0);
  return ref * PAYROLL_CAP - staying;
}

/** Puntos de referencia de los compañeros de `riderId`: los del otro
 * piloto en un equipo de dos, la media de los demás en uno de tres, y
 * null si corre solo. */
export function teammatePointsOf(riders, riderId, standings) {
  const mates = (riders || []).filter((x) => x && x.id !== riderId);
  if (!mates.length) return null;
  return mates.reduce((s, x) => s + (standings?.[x.id]?.points || 0), 0) / mates.length;
}

export function overallRating(r) {
  const sum = ATTRS.reduce((s, a) => s + r[a.key], 0);
  return Math.round(sum / ATTRS.length);
}

/* ------------------------------------------------------------------ */
/* Potential system: CA (current ability, = overallRating) vs PA      */
/* (potential ability). PA is dynamic and hidden growth profiles make */
/* riders with the same PA develop in very different ways.            */
/* ------------------------------------------------------------------ */


export function assignGrowthProfile(age) {
  let weights;
  if (age <= 19) weights = { explosivo: 0.3, precoz: 0.3, constante: 0.15, tardio: 0.1, irregular: 0.15 };
  else if (age <= 23) weights = { explosivo: 0.25, constante: 0.25, tardio: 0.2, precoz: 0.1, irregular: 0.2 };
  else if (age <= 27) weights = { constante: 0.35, tardio: 0.25, explosivo: 0.1, precoz: 0.05, irregular: 0.25 };
  else weights = { constante: 0.4, irregular: 0.25, tardio: 0.15, explosivo: 0.1, precoz: 0.1 };
  return weightedPick(weights);
}


export function makeAffinity() {
  const a = {};
  ATTRS.forEach((attr) => { a[attr.key] = randInt(-6, 6); });
  return a;
}


/* Age limit for a free agent to sign or substitute in a given category.
   MotoGP, Superbikes, Supersport and Sportbike have no limit at all.
   Moto3 keeps the 25-or-under restriction. Moto2 is more permissive:
   up to and including 30. */
/** Piloto generado por el juego (regen): id r5000 en adelante. */
/** Potencial actual del piloto: el dinámico (pa, cambia cada temporada) o,
 * si aún no lo tiene, el de partida. */
export function potentialOf(rider, fallback = 0) {
  return rider?.pa ?? rider?.potential ?? fallback;
}

/* Las canteras son para crecer: en la vida real quien no ha dado el salto
   a los 17-19 (Moto4, Moto3 Junior, R3) o a los 22-24 (Stock, Moto2 ECh,
   WorldSPB) deja su sitio a un chaval más joven. Sin esto los pilotos se
   quedaban años en la misma categoría y su nivel medio subía sin parar.
   Edad máxima "natural" para correr la temporada siguiente. */
export const CANTERA_AGE_HORIZON = { moto4ec: 16, moto3junior: 19, r3cup: 19, stockech: 23, moto2ech: 24, sportbike: 25 };

/** Años que un piloto pasa de la edad natural de una cantera (0 si no). */
export function canteraYearsOver(rider, categoryKey) {
  const h = CANTERA_AGE_HORIZON[categoryKey];
  return h ? Math.max(0, (rider?.age ?? 0) - h) : 0;
}

export function isRegenRider(rider) {
  const m = /^r(\d+)$/.exec(rider?.id || "");
  return !!m && parseInt(m[1], 10) >= 5000;
}

/** Piloto generado por el juego (regen) que todavía no ha corrido nunca
 * en ninguna categoría. */
export function isUnprovenRegen(rider) {
  const m = /^r(\d+)$/.exec(rider?.id || "");
  if (!m || parseInt(m[1], 10) < 5000) return false;
  const races = Object.values(rider.careerRaces || {}).reduce((a, n) => a + (n || 0), 0);
  return races === 0 && !(rider.history || []).length;
}

export function isFreeAgentEligibleForCategory(rider, categoryKey) {
  // Nadie generado por el juego debuta directamente en el Mundial: a
  // Moto3 se llega desde Moto3 Junior (y de ahí hacia arriba)
  // Lo mismo en el Superbike: sin carreras solo se debuta en las
  // categorías de entrada (Moto4 EC, Moto3 Junior, R3 Cup y WorldWCR)
  if (!["moto4ec", "moto3junior", "r3cup", "worldwcr"].includes(categoryKey) && isUnprovenRegen(rider)) return false;
  // De Moto4 EC se sube a Moto3 Junior (o, los mejores, a Moto3) o a
  // Moto2 ECh (con su edad y nivel de entrada); quien no encuentra sitio se
  // va a WorldSPB, y ellas también a WorldWCR. Nada de WorldSSP o más arriba
  if (subReferenceCategory(rider) === "moto4ec" && !["moto4ec", "moto3junior", "moto3", "moto2ech", "r3cup", "stockech", "sportbike", "worldwcr"].includes(categoryKey)) return false;
  // De la Stock ECh no se vuelve a las canteras pequeñas; a Moto2 o a
  // WorldSBK directamente solo un fuera de serie
  if (subReferenceCategory(rider) === "stockech") {
    if (["moto4ec", "r3cup", "moto3junior"].includes(categoryKey)) return false;
    if ((categoryKey === "moto2" || categoryKey === "superbikes") && (potentialOf(rider) < 82 || overallRating(rider) < 56)) return false;
  }
  // De la R3 World Cup se sube a WorldSPB (o, cambiando de escalera, a
  // Moto3 Junior); a WorldSSP directamente solo un fuera de serie
  if (subReferenceCategory(rider) === "r3cup") {
    if (!["r3cup", "sportbike", "supersport", "worldwcr", "moto3junior", "stockech"].includes(categoryKey)) return false;
    if (categoryKey === "supersport" && (potentialOf(rider) < 82 || overallRating(rider) < 46)) return false;
  }
  // De WorldWCR (quien solo ha corrido ahí) se sigue en el Mundial femenino
  // o se pasa a WorldSPB o a la Stock ECh; a WorldSSP solo una fuera de
  // serie, y nunca directamente a MotoGP, Moto2, WorldSBK ni las canteras
  if (subReferenceCategory(rider) === "worldwcr") {
    if (!["worldwcr", "sportbike", "stockech", "supersport"].includes(categoryKey)) return false;
    if (categoryKey === "supersport" && (potentialOf(rider) < 82 || overallRating(rider) < 46)) return false;
  }
  // Y a Moto3 directamente, solo un fuera de serie (nivel y potencial de élite)
  if (categoryKey === "moto3" && subReferenceCategory(rider) === "moto4ec" && (potentialOf(rider) < 82 || overallRating(rider) < 46)) return false;
  // Con 13 años solo hay sitio en Moto4 EC; con 14, en Moto4 EC o en
  // Moto3 Junior
  if ((rider.age ?? 99) < 14 && categoryKey !== "moto4ec" && categoryKey !== "r3cup") return false;
  if ((rider.age ?? 99) < 15 && categoryKey !== "moto3junior" && categoryKey !== "moto4ec" && categoryKey !== "r3cup") return false;
  // WorldWCR is the only competition in the game with a gender
  // requirement — every rider in the game carries a `gender` field
  // (defaulting to "M" for the huge majority never explicitly set),
  // but this is the one and only place that field gates a signing.
  // No age cap here either: real WorldWCR grids include riders into
  // their late 20s (María Herrera, the reigning champion, is 27), so
  // this behaves like the age-unrestricted top tier below, not like
  // Moto3's youth cutoff.
  if (categoryKey === "worldwcr") return (rider.gender || "M") === "F";
  // Bug fixed: Sportbike had no entry of its own here, so it silently
  // fell through to the same <=25 default Moto3 uses below — an age
  // cap nobody ever actually decided on for Sportbike specifically,
  // just an accident of not being listed. Sportbike is meant to carry
  // no age restriction at all, same as MotoGP/Superbikes/Supersport.
  if (categoryKey === "motogp" || categoryKey === "superbikes" || categoryKey === "supersport" || categoryKey === "sportbike") return true;
  if (categoryKey === "moto2") {
    // Un piloto hecho de MotoGP no vuelve a Moto2 (se va al Superbike o,
    // como mucho, a WorldSSP). Solo un chaval tras una única temporada
    // en MotoGP (Lüthi, Darryn Binder…) puede volver a intentarlo
    const gpSeasons = new Set((rider.history || []).filter((h) => h.category === "motogp").map((h) => h.season)).size;
    const fromGp = gpSeasons > 0 || (rider.careerRaces?.motogp || 0) > 0 || rider._fromCategoryKey === "motogp";
    if (fromGp && (gpSeasons > 1 || rider.age > 25)) return false;
    // Lo mismo un piloto hecho del Superbike: a Moto2 solo vuelve un chaval
    const ref = subReferenceCategory(rider);
    if (["superbikes", "supersport", "sportbike"].includes(ref) && rider.age > 23) return false;
    return rider.age <= 30;
  }
  // Moto2 ECh: quien ya corre en el Europeo sigue hasta los 30; de fuera
  // llegan pilotos jóvenes (de 16 a 25) que aún buscan el Mundial y con
  // el nivel de la categoría: ni un veterano o un titular hecho de Moto2
  // (se va al Superbike) ni un chaval verde de la cantera
  if (categoryKey === "moto2ech") {
    const fromEch = (rider.careerRaces?.moto2ech || 0) > 0 || (rider.history || []).some((h) => h.category === "moto2ech");
    if (fromEch) return rider.age <= 30;
    const ovr = overallRating(rider);
    return rider.age >= 16 && rider.age <= 25 && ovr >= 46 && ovr <= 69;
  }
  // Moto3 Junior es la cantera: chavales hasta los 20 años (a partir de
  // ahí, o se ha subido a Moto3 o se busca sitio en el Superbike)
  // Y nadie ya hecho baja a ella: quien no viene de la propia Moto3 Junior
  // tiene que estar a su nivel (un piloto de Moto2 o del Superbike de 20
  // años no vuelve a la cantera)
  // Moto4 EC: los más pequeños, de 13 a 17 años. Solo llega quien no ha
  // corrido todavía en ninguna otra categoría (nadie baja desde arriba)
  if (categoryKey === "moto4ec") {
    if (rider.age < 13 || rider.age > 17) return false;
    // Quien ya corre en la Cup sigue aunque haya hecho alguna sustitución
    // o wildcard por arriba
    if ((rider.careerRaces?.moto4ec || 0) > 0 || (rider.history || []).some((h) => h.category === "moto4ec")) return true;
    const racedElsewhere = Object.entries(rider.careerRaces || {}).some(([k, n]) => k !== "moto4ec" && n > 0)
      || (rider.history || []).some((h) => h.category && h.category !== "moto4ec");
    return !racedElsewhere && overallRating(rider) <= 52;
  }
  // Stock ECh: hasta los 28. Quien ya corre en ella sigue; de fuera
  // llegan pilotos de 15 a 26 con el nivel de la categoría (de las
  // canteras, o quien baja de WorldSSP, Moto2 ECh, Moto3 o WorldSPB; nadie
  // que venga de MotoGP, Moto2 o WorldSBK)
  if (categoryKey === "stockech") {
    if (rider.age > 28) return false;
    if ((rider.careerRaces?.stockech || 0) > 0 || (rider.history || []).some((h) => h.category === "stockech")) return true;
    const TOP = ["motogp", "moto2", "superbikes"];
    const fromTop = Object.entries(rider.careerRaces || {}).some(([k, n]) => TOP.includes(k) && n > 0)
      || (rider.history || []).some((h) => TOP.includes(h.category));
    const ovr = overallRating(rider);
    return !fromTop && rider.age >= 15 && rider.age <= 26 && ovr >= 30 && ovr <= 50;
  }
  // R3 World Cup: de 13 a 21 años. Quien ya corre en ella sigue; de
  // fuera solo llegan chavales de las canteras (Moto4 EC, Moto3 Junior)
  // o sin carreras, con el nivel de la categoría
  if (categoryKey === "r3cup") {
    if (rider.age < 13 || rider.age > 21) return false;
    if ((rider.careerRaces?.r3cup || 0) > 0 || (rider.history || []).some((h) => h.category === "r3cup")) return true;
    const CANTERAS = ["r3cup", "moto4ec", "moto3junior"];
    const racedAbove = Object.entries(rider.careerRaces || {}).some(([k, n]) => !CANTERAS.includes(k) && n > 0)
      || (rider.history || []).some((h) => h.category && !CANTERAS.includes(h.category));
    return !racedAbove && overallRating(rider) <= 46;
  }
  if (categoryKey === "moto3junior") {
    if (rider.age > 20) return false;
    const fromJunior = (rider.careerRaces?.moto3junior || 0) > 0 || (rider.history || []).some((h) => h.category === "moto3junior");
    return fromJunior || overallRating(rider) <= 60;
  }
  return rider.age <= 25;
}

/** ¿Dejará de poder correr en esta categoría la temporada que viene,
 * solo por cumplir un año más? (Moto3 ≤25, Moto3 Junior ≤20.) El paso
 * de temporada le saca del equipo aunque tenga contrato, así que ni se
 * le renueva ni se cuenta con él para las plazas del año que viene.
 * Moto2 no echa a nadie por edad (su tope solo filtra fichajes nuevos). */
export function agesOutNextSeason(rider, categoryKey) {
  if (!rider || categoryKey === "moto2") return false;
  return isFreeAgentEligibleForCategory(rider, categoryKey)
    && !isFreeAgentEligibleForCategory({ ...rider, age: (rider.age ?? 0) + 1 }, categoryKey);
}

/** Elegible para la temporada que viene (todo fichaje del mercado es
 * para entonces): que lo sea ahora y que no la supere por edad. */
export function isEligibleNextSeason(rider, categoryKey) {
  return isFreeAgentEligibleForCategory(rider, categoryKey) && !agesOutNextSeason(rider, categoryKey);
}

/** How much of a chance any female rider has of being seriously
 * considered for a seat OUTSIDE WorldWCR — used by every place a woman
 * could end up signing for a different category (the season-end
 * market's promotion pairs and vacancy fill in transferMarket.js, and
 * live in-season AI-initiated signings in marketNegotiations.js), so
 * all three enforce the exact same standard rather than three separate
 * copies that could drift apart. Deliberately strict in the early
 * seasons — real crossover is rare today — and eases gradually over a
 * long career, as a nod to women's motorcycle racing's quality and
 * depth genuinely growing over time rather than staying frozen at
 * whatever it looked like in season 1. Floors are capped so it never
 * becomes trivial even after many seasons — the goal is "rare" easing
 * toward "uncommon but real", never "same as any other rider". */
/** How many of WorldWCR's own top finishers are even considered as
 * crossover candidates at all (see PROMOTION_PAIRS in
 * transferMarket.js) — deliberately tiny at the start (a real elite
 * handful out of WorldWCR's 34-rider grid, not the Top-10 slice every
 * other, much bigger category uses), widening slowly over the seasons
 * to reflect the category's growing depth of talent, not just the
 * quality of any one standout. */
export function crossoverCandidatePoolSize(seasonNumber = 1) {
  const bySeason = Math.max(0, (seasonNumber ?? 1) - 1);
  return Math.min(6, 3 + Math.floor(bySeason / 4));
}

export function crossoverPotentialFloor(targetCategoryKey, seasonNumber = 1) {
  const bySeason = Math.max(0, (seasonNumber ?? 1) - 1); // no easing at all in season 1
  // Base values (season 1) were originally set even higher than this,
  // but turned out to badly overshoot: almost every female rider in the
  // game — the WorldWCR roster included — has a potential well under
  // 60, so a Sportbike floor of 68 meant essentially nobody could ever
  // qualify, no matter how good a season they had. The result wasn't
  // "rare crossovers", it was "no crossovers at all" — women only ever
  // showing up elsewhere as short-notice substitutes (which never
  // checked this gate to begin with), never as a real signing. These
  // values instead sit just above the genuine standouts already in the
  // game (WorldWCR's best hover in the high 60s/low 70s), so a truly
  // exceptional season has a real shot from season 1, while merely
  // decent riders still don't qualify. Easing down a little each season
  // tells the story of women's racing quietly growing in both quality
  // and depth over time, without ever making crossovers routine.
  if (targetCategoryKey === "moto3") return Math.max(65, 75 - bySeason * 0.5);
  if (targetCategoryKey === "supersport") return Math.max(55, 68 - bySeason * 0.7);
  return Math.max(45, 58 - bySeason * 0.8); // sportbike and anything else
}

/** True if this rider passes the crossover bar above — a small
 * convenience so callers don't need to remember the "only applies to
 * women, and never to WorldWCR itself" condition every time. */
/** Shared by wouldRiderJoin (marketAI.js, AI-vs-AI) and
 * scoreRiderOfferAcceptance (marketNegotiations.js, the player's own
 * offers) — a single definition of "how prestigious is this category
 * relative to the others" so the two can never drift out of sync with
 * each other again. They used to each keep their own separate copy;
 * Sportbike went missing from one of them once already (silently
 * treating a well-earned Sportbike→Supersport promotion as a
 * downgrade), and worse, scoreRiderOfferAcceptance never had ANY
 * category-awareness at all — a rider having a great season in
 * Superbikes would accept an offer from a WorldWCR team exactly as
 * readily as one from Superbikes itself, since nothing there ever
 * checked how far down that actually is. */
export const CATEGORY_RANK = { motogp: 3, moto2: 2, superbikes: 2, supersport: 1.5, moto3: 1, sportbike: 0.5, worldwcr: 0.2, moto3junior: 0.3, moto2ech: 0.8, moto4ec: 0.1, r3cup: 0.15, stockech: 0.6 };

export function categoryRankDelta(toCategoryKey, fromCategoryKey) {
  return (CATEGORY_RANK[toCategoryKey] ?? 2) - (CATEGORY_RANK[fromCategoryKey ?? toCategoryKey] ?? 2);
}

// The natural feeder for each of the three "elite" categories — the
// only origin a rider can come from without needing to clear an
// exceptionally high bar first. MotoGP only really recruits from
// Moto2, Moto2 only really recruits from Moto3, Superbikes only really
// recruits from Supersport — a rider from any OTHER category (a
// completely different ladder, like Supersport turning up in MotoGP)
// has no real pathway there at all in reality, no matter how modest a
// jump it might look like on paper.
const NATURAL_FEEDER = { motogp: "moto2", moto2: "moto3", superbikes: "supersport" };

// Salidas naturales hacia abajo de un piloto que no rinde: MotoGP→WorldSBK,
// WorldSBK→WorldSSP, Moto2→WorldSSP, Moto3→WorldSPB, WorldSSP→WorldSPB.
// Es la ÚNICA forma de bajar: nadie vuelve de MotoGP a Moto2 ni de Moto2 a Moto3.
/* ------------------------------------------------------------------ */
/* Sustitutos: de dónde sale realmente un piloto que cubre una lesión. */
/* Un libre solo sustituye en su categoría o en una cercana (la de su  */
/* última temporada); un veterano de MotoGP no se va a WorldSPB ni un  */
/* chaval de Moto3 a WorldSBK.                                          */
/* ------------------------------------------------------------------ */
export const SUB_ROUTES = {
  motogp: ["motogp", "superbikes"],
  superbikes: ["superbikes", "motogp"],
  moto2: ["moto2", "motogp", "superbikes", "supersport", "moto2ech"],
  moto3: ["moto3", "moto2", "moto3junior", "moto2ech"],
  moto3junior: ["moto3junior", "moto3"],
  moto4ec: ["moto4ec", "moto3junior"],
  r3cup: ["r3cup", "sportbike"],
  stockech: ["stockech", "moto2ech", "supersport", "sportbike"],
  moto2ech: ["moto2ech", "moto2", "supersport", "sportbike"],
  supersport: ["supersport", "superbikes", "moto2", "moto2ech"],
  sportbike: ["sportbike", "supersport", "moto2ech"],
  worldwcr: ["worldwcr"],
};
// Sin temporada previa en el juego (leyendas libres, novatos): según su
// nivel, que esté dentro de lo normal en esa parrilla (ni muy por debajo
// ni claramente por encima de la mayoría)
const SUB_LEVEL = {
  motogp: [69, 99], superbikes: [56, 78], moto2: [58, 78], supersport: [47, 68],
  moto3: [49, 67], sportbike: [35, 55], worldwcr: [0, 99], moto3junior: [34, 54], moto2ech: [46, 66], moto4ec: [24, 46], r3cup: [24, 44], stockech: [32, 50],
};
/** Categoría de referencia de un piloto: la de su última temporada. */
// Carreras que tiene que llevar en una categoría para que cuente la que
// corre ahora y no la de su última temporada cerrada (así una sustitución
// suelta no le cambia de escalera)
const CURRENT_CATEGORY_MIN_RACES = 3;
export function subReferenceCategory(rider) {
  const h = (rider?.history || []).filter((x) => x?.category);
  // Bug corregido: contaba solo la última temporada CERRADA. Una piloto que
  // este año ha pasado de WorldWCR a WorldSSP y la está ganando seguía
  // siendo "de WorldWCR" hasta acabar la temporada, y desde WorldWCR no se
  // puede fichar directamente por MotoGP, Moto2 ni WorldSBK: no se le
  // podía hacer una oferta. Ahora cuenta donde corre (si ya lleva unas
  // cuantas carreras allí).
  const cur = rider?.lastRaceCategory;
  if (cur && (!h.length || h[h.length - 1].category !== cur) && (rider.careerRaces?.[cur] || 0) >= CURRENT_CATEGORY_MIN_RACES) return cur;
  if (h.length) return h[h.length - 1].category;
  // Sin temporada cerrada aún (p. ej. una leyenda libre que ya ha hecho
  // alguna sustitución este año): donde más carreras lleva
  const races = Object.entries(rider?.careerRaces || {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  if (races.length) return races[0][0];
  return rider?._fromCategoryKey || null;
}
/** ¿Es un sustituto creíble para esta categoría? */
export function isRealisticSubstitute(rider, categoryKey) {
  // Un debutante de una hornada que aún no ha corrido solo sustituye en
  // su propia cantera. Si no, un chaval de 13-14 años de la hornada de
  // Moto4 EC hacía unas carreras de sustituto en la R3 World Cup o en
  // Moto3 Junior y ya no podía fichar por Moto4 EC (solo llega quien no ha
  // corrido en otra categoría): se perdía media hornada cada año.
  const ownClass = rider._rookieClassSharedCategories;
  if (ownClass?.length && !ownClass.includes(categoryKey)
    && !(rider.history || []).length && !Object.values(rider.careerRaces || {}).some((n) => n > 0)) return false;
  // Moto3 Junior: solo chavales, y no uno que ya está muy por encima
  // del nivel de la categoría (un titular hecho de Moto3)
  if (categoryKey === "moto3junior" && ((rider.age ?? 99) > 20 || overallRating(rider) > 60)) return false;
  if (categoryKey === "moto4ec" && ((rider.age ?? 99) > 17 || overallRating(rider) > 50)) return false;
  if (categoryKey === "r3cup" && ((rider.age ?? 99) > 21 || overallRating(rider) > 46)) return false;
  if (categoryKey === "stockech" && ((rider.age ?? 99) > 28 || overallRating(rider) > 52)) return false;
  const ref = subReferenceCategory(rider);
  if (ref && SUB_ROUTES[ref]) return SUB_ROUTES[ref].includes(categoryKey);
  const [lo, hi] = SUB_LEVEL[categoryKey] || [0, 99];
  const ovr = overallRating(rider);
  return ovr >= lo && ovr <= hi;
}

export const DROP_ROUTE = { motogp: "superbikes", superbikes: "supersport", moto2: "supersport", moto3: "sportbike", supersport: "sportbike" };
/** Bajadas naturales además de DROP_ROUTE: quien se queda sin sitio en
 * Moto2 o en Moto3 también busca hueco en Moto2 ECh, y de Moto2 ECh se
 * puede ir a WorldSPB. */
export const EXTRA_DROPS = [["moto2", "moto2ech"], ["moto3", "moto2ech"], ["moto2ech", "sportbike"], ["moto2ech", "stockech"], ["supersport", "stockech"], ["moto3", "stockech"]];
export function isNaturalDrop(from, to) {
  return DROP_ROUTE[from] === to || EXTRA_DROPS.some(([f, t]) => f === from && t === to);
}
/** Todas las bajadas naturales como pares [desde, hacia]. */
export const DROP_PAIRS = [...Object.entries(DROP_ROUTE), ...EXTRA_DROPS];
/** ¿Ha hecho una temporada floja? (mitad baja de la clasificación) */
export function isPoorSeason(pos, gridSize) {
  return gridSize > 0 && (pos ?? gridSize) > gridSize / 2;
}

/** The reverse of NATURAL_FEEDER, plus WorldWCR's own crossover paths
 * (which don't fit the "natural feeder" shape at all — WorldWCR isn't
 * feeder-eligible for any of them the way Moto3 is for Moto2). Shared
 * between the season-end promotion pass and the live, mid-season
 * market so a rider's crossover prospects mean the same thing in both
 * — a genuinely good WorldWCR rider being chased by a Sportbike team
 * shouldn't have to wait for a season transition to happen; real
 * scouting doesn't only happen on the last day of the year. */
/** Every OTHER category, in principle, could take an interest in a
 * given rider — real scouts don't limit themselves to one specific
 * neighboring category. What actually decides whether a specific
 * offer makes sense is the DIRECTION of the move relative to the
 * rider's own level: moving up needs real quality (scaled by how big
 * the jump is), moving down only makes sense for a rider who isn't
 * excelling where they are (a struggling MotoGP rider getting a
 * Superbikes/Supersport look, not a title contender). WorldWCR is the
 * one special case: always a live option for any female rider
 * regardless of category, but exactly the same "not excelling"
 * condition applies — genuinely thriving elsewhere, it holds no real
 * appeal (see categoryRankDelta/scoreRiderOfferAcceptance's own
 * downgrade resistance for the same idea on the acceptance side).
 */
export function isPlausibleCrossoverSuitor(rider, fromCategoryKey, toCategoryKey, seasonNumber = 1) {
  if (toCategoryKey === fromCategoryKey) return false;
  if (toCategoryKey === "worldwcr") {
    if ((rider.gender || "M") !== "F") return false;
    if (fromCategoryKey === "worldwcr") return false;
    return (rider.prestige ?? 60) < 65; // moving DOWN to WorldWCR — only if not thriving where they are
  }
  if (fromCategoryKey === "worldwcr") return passesCrossoverGate(rider, toCategoryKey, seasonNumber); // moving UP from WorldWCR — the existing gender+quality gate already covers this
  const fromRank = CATEGORY_RANK[fromCategoryKey] ?? 2;
  const toRank = CATEGORY_RANK[toCategoryKey] ?? 2;
  if (toRank > fromRank) {
    // Bug fixed: MotoGP/Moto2/Superbikes are the three categories with
    // their own dedicated, carefully calibrated bar (see
    // naturalFeederPotentialFloor/offLadderPotentialFloor below) —
    // reusing passesCrossoverGate for them, exactly like the
    // season-end promotion pass already does, instead of the generic
    // gap-based formula below. That generic formula was never meant to
    // stand in for those three specifically: a Superbikes rider is
    // only really one "rank" below MotoGP by this scale, so the
    // generic floor came out far too low for what should be the most
    // exclusive seat in the whole sport — a CA 61, potential-under-70
    // rider had no business getting signed there, and did.
    if (NATURAL_FEEDER[toCategoryKey]) return passesCrossoverGate({ ...rider, _fromCategoryKey: fromCategoryKey }, toCategoryKey, seasonNumber);
    const gap = toRank - fromRank;
    const floor = 45 + gap * 14;
    return overallRating(rider) >= floor || potentialOf(rider) >= floor + 8;
  }
  // Bug fixed: moving DOWN only ever checked prestige — a reputation
  // metric, not current ability. Prestige can drift out of step with
  // how good a rider actually still is (a rough patch, an injury, bad
  // luck), so a genuinely elite MotoGP-caliber rider with a
  // temporarily low prestige score could clear this bar and get an
  // incoming offer from Moto3 with nothing else standing in the way —
  // exactly the same gap passesCrossoverGate had for its own downward
  // direction, just via a different, weaker check here. Reusing the
  // same, already-fixed function keeps both consistent: a genuinely
  // underperforming or out-of-form rider dropping down remains
  // completely normal, but someone clearly still too strong for such
  // a steep fall no longer slips through just because their prestige
  // score happened to be having an off week.
  if (toRank < fromRank) return passesCrossoverGate({ ...rider, _fromCategoryKey: fromCategoryKey }, toCategoryKey, seasonNumber) && (rider.prestige ?? 60) < 65;
  return true; // same rank (e.g. Moto2 <-> Superbikes) — a genuine lateral move, no extra bar
}

/** How good a rider from a NON-feeder ladder would have to be to even
 * be considered for MotoGP/Moto2/Superbikes — deliberately far higher
 * than crossoverPotentialFloor's own values, since jumping ladders
 * entirely (not just up one step within the same one) should be
 * exceedingly rare, reserved for a genuinely transcendent talent. */
function offLadderPotentialFloor(targetCategoryKey, seasonNumber = 1) {
  const bySeason = Math.max(0, (seasonNumber ?? 1) - 1);
  if (targetCategoryKey === "motogp") return Math.max(82, 92 - bySeason * 0.3);
  if (targetCategoryKey === "moto2") return Math.max(75, 84 - bySeason * 0.3);
  if (targetCategoryKey === "superbikes") return Math.max(72, 80 - bySeason * 0.3);
  return 0;
}

// Bug fixed: the off-ladder jump only ever checked POTENTIAL — never
// current ability. Potential is what a rider MIGHT become, not proof
// of anything they've actually done yet, so a brand-new 16-18 year
// old rookie (barely-there current attributes by design — see
// makeRookie's rookieAttrRoll — but occasionally a high raw potential
// roll) could clear this bar on promise alone, with literally zero
// races of proven current form, and land straight in MotoGP. A real
// team doesn't sign an unproven teenager into the top flight because
// scouts like their ceiling; they want to see it demonstrated
// somewhere first. Set meaningfully below the potential floor (a
// genuine off-ladder jump is allowed to still be developing toward
// their ceiling) but nowhere near a rookie's actual starting range.
function offLadderCAFloor(targetCategoryKey, seasonNumber = 1) {
  return Math.max(50, offLadderPotentialFloor(targetCategoryKey, seasonNumber) - 20);
}

/** Even coming from the right feeder, MotoGP/Moto2/Superbikes shouldn't
 * take just "whoever's best of what's left" — a rider who finished
 * deep in the midfield of Moto2 (say, 30th) has no real business in
 * MotoGP regardless of how thin the rest of the pool happens to be
 * that transition. Lower than offLadderPotentialFloor, since this IS
 * the normal, expected pathway — but still a real bar, not zero. */
function naturalFeederPotentialFloor(targetCategoryKey, seasonNumber = 1) {
  const bySeason = Math.max(0, (seasonNumber ?? 1) - 1);
  if (targetCategoryKey === "motogp") return Math.max(58, 68 - bySeason * 0.4);
  if (targetCategoryKey === "moto2") return Math.max(48, 58 - bySeason * 0.4);
  if (targetCategoryKey === "superbikes") return Math.max(45, 55 - bySeason * 0.4);
  return 0;
}

export function passesCrossoverGate(rider, targetCategoryKey, seasonNumber = 1) {
  // El listón de potencial es para quien da el salto desde WorldWCR; una
  // chica que ya corre en la escalera mixta sube como cualquiera
  const womenOnlyOrigin = !rider.mixedLadder && (rider._fromCategoryKey || "worldwcr") === "worldwcr";
  if (rider.gender === "F" && womenOnlyOrigin && targetCategoryKey !== "worldwcr" && potentialOf(rider) < crossoverPotentialFloor(targetCategoryKey, seasonNumber)) return false;
  // Bug fixed: this only ever gated the WorldWCR gender-crossover case
  // — a male rider from any category, however mismatched, always
  // passed. That's how a mid-50s-average Supersport rider (and a
  // freshly generated regen right alongside them) ended up signed by
  // a MotoGP team: nothing here ever asked whether their own ladder
  // even connects to MotoGP at all, only whether the rider happened to
  // be female. Bug fixed: this generalizes the same idea to every
  // rider, gender aside — MotoGP/Moto2/Superbikes only take their
  // natural feeder for granted; anyone from a different ladder needs
  // to clear a genuinely elite bar first.
  const naturalFeeder = NATURAL_FEEDER[targetCategoryKey];
  if (naturalFeeder) {
    const fromCat = rider._fromCategoryKey;
    // Bug fixed: this treated ANYTHING other than the single hardcoded
    // natural feeder as a full off-ladder jump — meaning even a
    // genuine star from Superbikes (rank-wise just as close to MotoGP
    // as Moto2 is) got held to the same near-impossible bar as someone
    // coming from WorldWCR or Sportbike. Real rank distance (already
    // used everywhere else, like categoryRankDelta) is the fairer test
    // — a category one rank away is a real, if uncommon, pathway;
    // two or more ranks away is the genuinely rare jump that deserves
    // the much higher bar.
    const rankGap = fromCat ? Math.abs((CATEGORY_RANK[targetCategoryKey] ?? 2) - (CATEGORY_RANK[fromCat] ?? 2)) : 0;
    const isCloseEnough = fromCat === targetCategoryKey || fromCat === naturalFeeder || rankGap <= 1;
    // Bug fixed: when _fromCategoryKey was simply never set on the
    // candidate — which turned out to be true at several call sites
    // across transferMarket.js/marketNegotiations.js (Fase 3, Fase 3.5,
    // the mid-season roster upgrade, and AI-initiated free-agent
    // signings all evaluated a rider straight out of the free-agent
    // pool without ever tagging where she came from) — fromCat came
    // back falsy, both branches below were skipped entirely, and the
    // function fell all the way through to `return true` with NO
    // quality floor applied whatsoever. That's exactly how a weak
    // Supersport/Sportbike rider, or someone who finished near the
    // back of Moto2, kept slipping into MotoGP every season: not
    // because they cleared a real bar, but because nothing ever
    // checked one. An unknown origin is the worst case to assume, not
    // the best — it now fails exactly like a genuine off-ladder jump
    // would, never like a free pass.
    if (!fromCat) {
      return potentialOf(rider) >= offLadderPotentialFloor(targetCategoryKey, seasonNumber)
        && overallRating(rider) >= offLadderCAFloor(targetCategoryKey, seasonNumber);
    }
    if (!isCloseEnough) {
      return potentialOf(rider) >= offLadderPotentialFloor(targetCategoryKey, seasonNumber)
        && overallRating(rider) >= offLadderCAFloor(targetCategoryKey, seasonNumber);
    }
    // Bug fixed: even THROUGH the natural feeder, there was no quality
    // floor at all — just "best of whoever happens to still be
    // available" with no minimum. That's how a rider who finished 30th
    // in Moto2 (Luca Lunetta) could still get force-signed by a MotoGP
    // team: his POTENTIAL (74) is actually decent on paper, so a
    // potential-only floor doesn't catch him — potential is what he
    // might become, not what he is right now, and a team calling
    // someone up cares about CURRENT form (his overall rating, 63) at
    // least as much as future promise. Both need to clear the bar.
    if (fromCat !== targetCategoryKey) {
      const floor = naturalFeederPotentialFloor(targetCategoryKey, seasonNumber);
      // Un piloto hecho (poco margen de mejora, pero ya muy bueno hoy)
      // también vale: lo que cuenta es su nivel, no lo que le queda por crecer
      const ca = overallRating(rider);
      if (ca < floor || (potentialOf(rider) < floor && ca < floor + 8)) return false;
    }
  }

  // Bug fixed: everything above only ever protected categories with a
  // NATURAL_FEEDER entry (motogp/moto2/superbikes) — Moto3, Supersport,
  // Sportbike and WorldWCR have none, since nothing naturally feeds
  // INTO the bottom of a ladder. That meant the whole function fell
  // straight through to `return true` for any of those four targets,
  // with absolutely nothing checked — a MotoGP-caliber rider (or a
  // fresh regen the AI perceived as one) was just as "eligible" for
  // Moto3 as a genuine Moto3 rookie. This is the missing symmetric
  // half: moving DOWN a significant number of ranks needs the same
  // kind of sanity check moving UP already gets, just inverted — a
  // rider clearly too strong for how far they'd be dropping doesn't
  // have a real reason to end up there. A genuinely weak or badly
  // out-of-form rider from a higher category dropping down remains
  // completely normal and unblocked; what this stops is a title
  // contender parachuting into Moto3 because nothing ever checked
  // whether the destination made any sense at all.
  const fromCatDown = rider._fromCategoryKey;
  if (fromCatDown) {
    const downRankGap = (CATEGORY_RANK[fromCatDown] ?? 2) - (CATEGORY_RANK[targetCategoryKey] ?? 2);
    if (downRankGap > 1) {
      const downwardCACeiling = 55 + (CATEGORY_RANK[targetCategoryKey] ?? 1) * 12;
      if (overallRating(rider) > downwardCACeiling) return false;
    }
  }
  return true;
}


/* Shared by both formulas below: total wins/podiums across every
   category a rider has ever raced in — the game's existing stand-in for
   "palmarés"/sporting prestige, since there's no separate prestige field
   on a rider. */
export function careerTotal(record) {
  return Object.values(record || {}).reduce((s, v) => s + v, 0);
}

/**
 * Market value — what it costs to sign this rider. Potential carries
 * real weight here (on top of, not instead of, current ability): the
 * gap between PA and CA is squared and then scaled by how much time a
 * rider realistically has left to cash it in, so a young rider with a
 * huge gap is worth dramatically more than a similar-CA rider close to
 * their ceiling, while an old rider with the same gap barely benefits
 * from it at all. Age also gently discounts the current-ability side on
 * its own (a veteran's quality has less future to sell than a rising
 * rider's does), separately from — and more sharply than — how it
 * affects potential.
 */
export function computeMarketValue(rider, scale) {
  const ca = clamp(overallRating(rider), 1, 99);
  const pa = clamp(rider.pa ?? ca, ca, 100);
  const potentialGap = pa - ca;

  const ageMultiplierForPotential = rider.age <= 21 ? 1.5 : rider.age <= 24 ? 1.2 : rider.age <= 27 ? 0.85
    : rider.age <= 30 ? 0.5 : rider.age <= 33 ? 0.25 : 0.1;

  const ageFactorForCA = rider.age <= 24 ? 1.15 : rider.age <= 28 ? 1.0 : rider.age <= 31 ? 0.85
    : rider.age <= 34 ? 0.65 : rider.age <= 37 ? 0.45 : 0.3;

  // Cartel (títulos y buenos años, reales y de la partida), igual que en
  // el sueldo: antes solo contaban victorias y podios de la partida y un
  // campeón valía en el mercado menos de la mitad de lo que cobraba al año
  const prestigeFactor = 1 + riderPedigree(rider) * 0.8;
  const experienceFactor = 1 + clamp((rider.history || []).length * 0.01, 0, 0.15);
  const moraleFactor = 0.85 + (rider.morale / 100) * 0.3;

  const caValue = Math.pow(ca / 100, 2.3) * 100 * 1.6;
  // Bug fixed: potentialValue grew as the SQUARE of the gap with no
  // ceiling at all, completely independent of caValue — a raw 18
  // year old with modest current ability (CA 40) but a huge ceiling
  // (potential 90) could out-value a fully proven, genuinely elite
  // rider (CA 85) by more than 20x. Real speculative promise is worth
  // a real premium, but it should never let someone unproven out-price
  // someone who has actually shown they belong at the top — capping
  // potentialValue relative to caValue itself keeps current ability as
  // the dominant driver, with potential as a meaningful but bounded
  // bonus on top of it, not an independent, unbounded source of value.
  const uncappedPotentialValue = potentialGap * potentialGap * 0.55 * ageMultiplierForPotential;
  const potentialValue = Math.min(uncappedPotentialValue, caValue * 1.4 + 15);
  const base = (caValue + potentialValue) * ageFactorForCA;
  return Math.max(15000, Math.round(base * prestigeFactor * experienceFactor * moraleFactor * 9000 * scale));
}

/**
 * Salary — what this rider currently earns per season. Deliberately a
 * separate calculation from market value, not a percentage of it:
 * dominated by current ability (a steep curve, so elite riders clearly
 * separate from the midfield), with sporting prestige (wins/podiums) and
 * experience (seasons raced) adding a moderate premium, and only a mild,
 * mostly-flat age adjustment. Potential is never used here at all — a
 * highly-rated rookie doesn't get paid for a future that hasn't
 * happened yet, no matter how bright it looks.
 */
/** Lo mínimo que cobra un piloto: el sueldo de un debutante de cantera. */
export const MIN_RIDER_SALARY = 8000;

/* Cuánto pesa un título o un buen año según el campeonato: ser campeón
   de MotoGP no es lo mismo que serlo de Moto3 o de una copa nacional. */
const CHAMPIONSHIP_LEVEL = {
  motogp: 1, superbikes: 0.6, moto2: 0.5, moto3: 0.35, "Mundial de 125 cc": 0.35, "Mundial de 250 cc": 0.5,
  supersport: 0.3, MotoE: 0.2, moto2ech: 0.2, moto3junior: 0.2, sportbike: 0.15,
};

/** Cartel de un piloto (0 … 1,2): títulos y buenos años en campeonatos de
 * nivel, su trayectoria real hasta 2025 y lo que lleve hecho en la
 * partida. Una estrella cobra hasta algo más del doble que un piloto
 * igual de rápido sin palmarés. */
const PEDIGREE_RECENT_SEASONS = 5;
const realSeasonsCache = new Map();
function realSeasons(rider) {
  const key = rider?.name || "";
  if (!realSeasonsCache.has(key)) realSeasonsCache.set(key, realCareerOf(rider).map(([year, cat, pos]) => ({ order: year, cat, pos: typeof pos === "number" ? pos : null })));
  return realSeasonsCache.get(key);
}

export function riderPedigree(rider) {
  const seasons = [
    ...realSeasons(rider),
    ...(rider?.history || []).map((h) => ({ order: 3000 + (h.season || 0), cat: h.category, pos: h.position ?? null })),
  ].filter((s) => s.pos != null).sort((a, b) => b.order - a.order);
  let stars = 0;
  // Lo que cuenta de verdad son sus últimas 5 temporadas; lo de antes
  // solo pesa un tercio (el nombre de un veterano aún vende, pero menos).
  // Antes todo sumaba para siempre y, temporada a temporada, los sueldos
  // de MotoGP subían un 50-60 % hasta ahogar a los equipos pequeños.
  seasons.forEach((s, i) => {
    const level = (CHAMPIONSHIP_LEVEL[s.cat] ?? 0.1) * (i < PEDIGREE_RECENT_SEASONS ? 1 : 1 / 3);
    if (s.pos === 1) stars += 0.25 * level;
    else if (s.pos <= 3) stars += 0.07 * level;
  });
  // El último año pesa más: lo que vende es la forma reciente
  const last = seasons.filter((s) => (CHAMPIONSHIP_LEVEL[s.cat] ?? 0) >= 0.3).sort((a, b) => b.order - a.order)[0];
  if (last) {
    const lvl = CHAMPIONSHIP_LEVEL[last.cat];
    stars += lvl * (last.pos === 1 ? 0.35 : last.pos === 2 ? 0.25 : last.pos === 3 ? 0.2 : last.pos <= 5 ? 0.12 : last.pos <= 10 ? 0.05 : 0);
  }
  // Victorias y podios en la partida (aún sin título): solo lo reciente.
  // Antes contaban los totales de toda la carrera y no caducaban nunca, así
  // que el cartel (y el sueldo) de un veterano solo podía subir. Ahora cada
  // temporada valen la mitad (recentWins/recentPodiums, riderEvolution.js);
  // hasta el primer cambio de temporada, la mitad del total, que es lo mismo
  // que antes.
  const rw = rider?.recentWins ?? careerTotal(rider?.careerWins) * 0.5;
  const rp = rider?.recentPodiums ?? careerTotal(rider?.careerPodiums) * 0.5;
  stars += clamp(rw * 0.02 + rp * 0.008, 0, 0.25);
  return clamp(stars, 0, 1.2);
}

/* Revisado (sueldos): antes salía casi solo de la media de atributos, con
   un abanico muy estrecho (el mejor de MotoGP cobraba el doble que el
   peor) y sin tener en cuenta el palmarés real: Marc Márquez cobraba lo
   mismo que cualquiera igual de rápido. Ahora la curva es más empinada y
   el cartel (riderPedigree) multiplica: los campeones cobran mucho más y
   los que llegan, menos. */
export function computeSalary(rider, scale) {
  const ca = clamp(overallRating(rider), 1, 99);
  const ageFactor = rider.age <= 20 ? 0.88 : rider.age <= 34 ? 1 : rider.age <= 38 ? 0.92 : 0.82;
  const caValue = Math.pow(ca / 100, 3.4) * 1_300_000;
  return Math.max(MIN_RIDER_SALARY, Math.round(caValue * (1 + riderPedigree(rider)) * ageFactor * scale));
}

/* Rebaja al parado: un piloto sin equipo pide menos que su sueldo justo,
   y menos cuanto más tiempo lleva sin correr (85 % recién salido, 70 % tras
   una temporada en blanco, 60 % después). Antes pedía lo mismo que
   cobraba y se quedaba sin equipo con un 81 de media mientras en MotoGP
   corrían pilotos de 66 que sí se podían pagar. */
export function unemployedAskFactor(seasonsUnsigned = 0) {
  return seasonsUnsigned <= 0 ? 0.85 : seasonsUnsigned === 1 ? 0.7 : 0.6;
}

/* Mal pagado: cobra menos de esta parte de su sueldo justo. Con contrato
   para más de una temporada, pide renegociar (utils/riderTalks.js). */
export const UNDERPAID_RATIO = 0.6;

/** Lo que pide para renegociar un piloto mal pagado con contrato largo, o
 * null si no lo está (o si ya acaba contrato: entonces se renueva sin más). */
export function underpaidRaiseAsk(rider, scale) {
  if ((rider?.contractYears ?? 0) < 2 || rider.retiring || rider.releasedAtSeasonEnd) return null;
  const fair = computeSalary(rider, scale || 1);
  if (!fair || (rider.salary || 0) >= fair * UNDERPAID_RATIO) return null;
  return Math.max(MIN_RIDER_SALARY, Math.round((fair * 0.85) / 5000) * 5000);
}

/** Sueldo justo de un piloto sin equipo para una categoría */
export function unemployedFairSalary(rider, scale) {
  return Math.max(MIN_RIDER_SALARY, Math.round(computeSalary(rider, scale) * unemployedAskFactor(rider?.seasonsUnsigned || 0)));
}

/* Firing someone is never cheap: it scales with how good/valuable they
   are and how much contract time is left on the books, so it's always a
   real decision rather than a free way to dodge a bad renewal. */


export function fireRiderCost(rider) {
  const base = (rider.marketValue || 0) * 0.35 + (rider.salary || 0) * 1.5;
  const contractFactor = 1 + (rider.contractYears || 0) * 0.4;
  return Math.round(Math.max(30000, base * contractFactor));
}

/**
 * Cost of "designar para quedar libre al final de temporada" — the
 * deferred release that lets a rider finish out the current season
 * before actually leaving. Free when only one year (or less) is left on
 * the contract, since that year was ending anyway and no promise is
 * being broken. Otherwise scales with however many seasons would still
 * remain AFTER this one — releasing someone two years early costs more
 * than releasing them one year early, dynamically, never a flat fee.
 */
export function computeReleaseAtSeasonEndCost(rider, scale) {
  const yearsOwedAfterThisSeason = Math.max(0, (rider.contractYears ?? 0) - 1);
  if (yearsOwedAfterThisSeason <= 0) return 0;
  const fairSalary = computeSalary(rider, scale || 1);
  return Math.round(fairSalary * yearsOwedAfterThisSeason * 0.5);
}


export function finalizeRiderEconomics(rider, scale, contractYears = 1) {
  const marketValue = computeMarketValue(rider, scale);
  return {
    ...rider,
    contractYears,
    marketValue,
    salary: computeSalary(rider, scale),
    personality: pick(PERSONALITIES),
    crashesThisSeason: 0,
    seasonsUnsigned: 0,
  };
}


export function initRiderPotentialFields(r) {
  return {
    pa: clamp(r.potential ?? 60, 1, 100),
    growthProfile: assignGrowthProfile(r.age),
    morale: randInt(55, 75),
    professionalism: clamp(r.mental + randInt(-10, 10), 25, 95),
    affinity: makeAffinity(),
    seasonsStagnant: 0,
    isNewTeamThisSeason: false,
    careerWins: { motogp: 0, moto2: 0, moto3: 0 },
    careerPodiums: { motogp: 0, moto2: 0, moto3: 0 },
    history: [],
  };
}

/* ======================================================================
   ALMACÉN — component inventory management. Development improves the
   bike; the warehouse keeps it able to race at all. Two independent
   systems that both draw on the same budget.
   ====================================================================== */


/* Applies a rider's special-skill tags (see components/RiderProfileModal
   for how these display) as a flat additive bonus to their final skill
   number — each active tag adds its own 4%, so a rider with several
   tags active at once (a sprint held in the rain at their favorite
   circuit, say) stacks additively, not as a compounded multiplier.
   Four tag types exist: favoriteCircuit (needs `circuit` and matches
   its own `round`), wetSpecialist (needs `isWet`), sprintSpecialist
   (needs `isSprint` — also true for WorldSBK's Superpole Race, which
   is simulated the same way a sprint is), and qualifyingSpecialist
   (needs `isQualifying`). Every context flag is optional — a caller
   that can't supply one simply can't trigger that tag, but nothing
   breaks either way.

   "comeback" ("De menos a más") is a fifth type, different in shape
   from the rest: instead of a flat +4% in a fixed context, it scales
   continuously with how bad the starting grid position is — nothing
   at the front (P1-3), ramping up to the full +5% by roughly P15 and
   staying there for anything worse. There's no real lap-by-lap race
   simulation to hook a genuine "second half" into, so this is the
   honest version of that idea within the model that actually exists:
   a rider who's genuinely dangerous starting from the back, not one
   who mysteriously speeds up partway through an otherwise single
   dice-roll race. */
function tagBonusMultiplier(rider, circuit, isWet, isSprint, isQualifying, gridPosition) {
  let mult = 1;
  (rider.tags || []).forEach((tag) => {
    if (tag.type === "favoriteCircuit" && circuit && circuit.round === tag.round) mult += 0.04;
    if (tag.type === "wetSpecialist" && isWet) mult += 0.04;
    if (tag.type === "sprintSpecialist" && isSprint) mult += 0.04;
    if (tag.type === "qualifyingSpecialist" && isQualifying) mult += 0.04;
    if (tag.type === "comeback" && Number.isFinite(gridPosition)) mult += 0.05 * clamp((gridPosition - 3) / 12, 0, 1);
  });
  return mult;
}

export function riderSkill(r, circuit = null, isSprint = false, isQualifying = false, gridPosition = null) {
  const base = (
    r.tecnica * 0.20 +
    r.ritmo * 0.30 +
    r.adelantamientos * 0.15 +
    r.mental * 0.15 +
    r.adaptabilidad * 0.12 +
    r.fisico * 0.08
  );
  return base * tagBonusMultiplier(r, circuit, false, isSprint, isQualifying, gridPosition);
}

/* In the rain, adaptability and mental composure matter far more than raw
   pace or overtaking bravado. */


export function wetRiderSkill(r, circuit = null, isSprint = false, isQualifying = false, gridPosition = null) {
  const base = (
    r.tecnica * 0.15 +
    r.ritmo * 0.18 +
    r.adelantamientos * 0.08 +
    r.mental * 0.20 +
    r.adaptabilidad * 0.30 +
    r.fisico * 0.09
  );
  return base * tagBonusMultiplier(r, circuit, true, isSprint, isQualifying, gridPosition);
}

/* How well a bike's 5 categories match what this circuit rewards, versus
   just being a generically good/bad bike. A bike that's strong exactly
   where the circuit demands scores positive; a bike that's strong where
   the circuit doesn't care scores negative. Small, bounded swing. */


export function badgeEmoji(badge) {
  if (badge === "campeon") return "🥇";
  if (badge === "subcampeon") return "🥈";
  if (badge === "tercero") return "🥉";
  return null;
}

/* ---------------------------------------------------------------------- */
/* Rider Profile Modal                                                     */
/* ---------------------------------------------------------------------- */


export function lastTeamName(rider) {
  const h = rider.history || [];
  if (!h.length) return tx("Debutante");
  return h[h.length - 1].teamName;
}


export function substituteHireCost(rider, scale) {
  return Math.round((rider.salary || 20000) * 0.5 * (scale || 1));
}

/* The key used to look up a rider's photo: prefer the stable, hand-assigned
   `photoId` (present on the original 2026 grid riders) and fall back to the
   dynamic runtime `id` for anyone generated during play (rookies, legends)
   who doesn't have one. Used wherever a notification records "this is the
   rider this news item is about" so the Notification Center's photo always
   matches the same file a screen showing the rider directly would use. */
/** Bug fixed: a free agent's own injury never counted down at all —
 * the normal per-race injury countdown only ever runs inside
 * processTeamAfterRace, which only looks at riders who are actually on
 * SOME team's roster (or in team.substitutes) that exact race weekend.
 * Anyone sitting in the free-agent pool — released while hurt, or a
 * substitute sent back after recovering their OWN separate injury —
 * was invisible to that loop and could stay "injured" forever, no
 * matter how many races went by, since nothing ever touched their
 * gpRemaining. Called once per race weekend against the whole pool. */
/** El parón de invierno cura: entre la última carrera y la primera pasan
 * unos tres meses y medio (lo que duran unos 8 GP). Antes una lesión del
 * último GP dejaba al piloto de baja en las primeras carreras del año
 * siguiente, como si no hubiese pasado el invierno. */
export const WINTER_BREAK_GPS = 8;
export function healOverWinter(rider) {
  if (!rider?.injury || !(rider.injury.gpRemaining > 0)) return rider?.injury ? { ...rider, injury: null } : rider;
  const gpRemaining = rider.injury.gpRemaining - WINTER_BREAK_GPS;
  return { ...rider, injury: gpRemaining <= 0 ? null : { ...rider.injury, gpRemaining, deferSubstituteDecision: false } };
}
export function healTeamOverWinter(team) {
  if (!team) return team;
  return { ...team, riders: (team.riders || []).map(healOverWinter), ...(team.testRider ? { testRider: healOverWinter(team.testRider) } : {}) };
}

export function decrementFreeAgentInjury(rider) {
  if (!rider.injury || !(rider.injury.gpRemaining > 0)) return rider;
  const gpRemaining = rider.injury.gpRemaining - 1;
  return { ...rider, injury: gpRemaining <= 0 ? null : { ...rider.injury, gpRemaining } };
}

export function photoIdFor(rider) {
  return rider?.photoId ?? rider?.id ?? null;
}

/* Picks a fresh race number (2-99, since 1 is reserved in the real sport
   for the reigning champion and this game doesn't track that) that
   isn't already in `existingNumbers` — used both for a newly generated
   rider (rookie, legend without a preset number) and for resolving a
   collision when a rider's existing number turns out to already belong
   to someone else in their new category. Falls back to whatever's free
   if the whole 2-99 range is somehow taken (never happens with a real
   grid size, but avoids an infinite loop either way). */
export function assignUniqueNumber(existingNumbers) {
  const taken = new Set(existingNumbers || []);
  const candidates = [];
  for (let n = 2; n <= 99; n++) if (!taken.has(n)) candidates.push(n);
  if (!candidates.length) return randInt(2, 99);
  return pick(candidates);
}

/* Ensures every rider in this list has a number, and that no two share
   one — a rider keeps their existing number as long as nobody earlier
   in the list already has it; only a genuine collision (or a missing
   number) gets a fresh one assigned. Used whenever a full category
   roster is assembled or re-validated, so numbers stay unique without
   needing every individual creation site to know the whole roster. */
export function dedupeRiderNumbers(riders) {
  const seen = new Set();
  return riders.map((r) => {
    if (Number.isFinite(r.number) && !seen.has(r.number)) {
      seen.add(r.number);
      return r;
    }
    const number = assignUniqueNumber(seen);
    seen.add(number);
    return { ...r, number };
  });
}

/* AI pick of who substitutes for an injured rider: favors experience and
   overall level, tempered a little by wage so a small team doesn't
   reflexively grab the most expensive legend on the list. Only considers
   riders who are actually eligible (age rule in Moto2/Moto3) and
   affordable — otherwise returns null and the team just races a rider
   short. */

