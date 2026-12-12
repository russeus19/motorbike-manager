import { ATTRS, PHYSICAL_ATTRS } from "../data/attributes.js";
import { clamp, randInt } from "./random.js";
import { careerTotal, computeMarketValue, computeSalary } from "./riders.js";
import { tx } from "../i18n/index.js";
import { moraleTierForScore } from "./riderMorale.js";

/* Edad a la que empieza el declive. Antes era a los 34 y se seguía
   mejorando hasta los 33: la edad media de MotoGP subía de 28,5 a 32 y los
   campeones tenían 31-37 años. Ahora el pico va de los 26 a los 30, como
   en la parrilla real. */
export const DECLINE_START_AGE = 31;

export function ageBandRate(age, kind) {
  if (age <= 20) return kind === "physical" ? 4 : 3.5;
  if (age <= 25) return kind === "physical" ? 3 : 3;
  if (age <= 28) return kind === "physical" ? 0.8 : 1.2;
  if (age <= 30) return kind === "physical" ? 0 : 0.5;
  return kind === "physical" ? -1.5 : -0.5;
}

/* Puntos que pierde cada atributo por temporada a partir de los 31. El
   físico y el ritmo caen antes y más deprisa que lo que da la experiencia
   (técnica, cabeza, adaptación), y la caída se acelera con los años: a los
   31-33 un campeón sigue arriba, a los 34-36 empieza a notarse, a los
   37-39 ya no es el mismo y pasados los 40 se queda sin nivel. */
export function ageDeclineRate(age, kind) {
  const physical = kind === "physical";
  if (age < DECLINE_START_AGE) return 0;
  if (age <= 33) return physical ? 1 : 0.3;
  if (age <= 36) return physical ? 1.8 : 0.6;
  if (age <= 39) return physical ? 2.5 : 1;
  if (age <= 42) return physical ? 3.5 : 2;
  return physical ? 4.5 : 3;
}

/* Cuánto puede subir el potencial por una buena temporada según la edad:
   el talento se descubre de joven. Antes subía igual a cualquier edad y
   las estrellas acababan con potencial 96-100. Las bajadas no cambian. */
export function potentialGrowthByAge(age) {
  if (age <= 23) return 1;
  if (age <= 26) return 0.5;
  return 0;
}


/* Ritmo de desarrollo durante un despegue tardío (la temporada en que llega
   y la siguiente) */
const BLOOM_GROWTH = 2.2;

export function profileMultiplier(profile, age) {
  switch (profile) {
    case "explosivo": return age <= 23 ? 1.6 : age <= 27 ? 0.6 : 0.3;
    case "precoz": return age <= 21 ? 1.8 : age <= 25 ? 0.4 : 0.2;
    case "tardio": return age <= 24 ? 0.5 : age <= 30 ? 1.7 : 0.8;
    case "irregular": return 0.4 + Math.random() * 1.4;
    case "constante":
    default: return 1.0;
  }
}

/* Evolves one rider by a season: updates PA via small normal drift plus
   rare exceptional events, then grows/declines each attribute toward a
   ceiling derived from PA, age band, hidden growth profile, morale and
   team environment. Returns { rider, events } where events is a list of
   human-readable notable happenings (for narrative flavor). */


export function evolveRider(r, ctx) {
  const { seasonPoints = 0, wins = 0, fieldAvg = 0, teamBikeAvgVal = 70, idleMultiplier = 1 } = ctx;
  const events = [];

  // Bug fixed: performance-driven growth (`perf`, below) had no
  // relationship at all to how much room a rider still had to grow.
  // A rider already near the top of the talent pool got the exact
  // same reward for a strong season as a genuine up-and-comer — which
  // created a runaway loop for anyone already good: strong season →
  // higher potential → even stronger next season (since a higher
  // ceiling raises every attribute toward it) → same reward again,
  // with nothing standing in the way except the hard 100 clamp. Over
  // several simulated seasons this dragged the WHOLE population's
  // average rating upward with no real ceiling in practice, until
  // MotoGP itself was full of 90+ riders. eliteDamping shrinks as PA
  // approaches 100 — a rider with real room left (PA around 60-70)
  // grows at full pace off a good season, same as before; one already
  // near the very top gets a fraction of that same reward, since there
  // isn't much real "better than this" left for a strong season to
  // prove. Explosion events (further below) get the same treatment —
  // a talent explosion at PA 95 doesn't really mean much.
  const eliteDamping = clamp((100 - r.pa) / 35, 0.1, 1);

  let perf = 0;
  if (fieldAvg > 0) {
    if (seasonPoints > fieldAvg * 1.6) perf += 2;
    else if (seasonPoints > fieldAvg * 1.1) perf += 1;
    else if (seasonPoints < fieldAvg * 0.4) perf -= 1;
  }
  if (wins >= 3) perf += 1;
  else if (wins >= 1) perf += 0.5;
  // Only the UPSIDE gets damped — a bad season should still sting a
  // near-elite rider exactly as much as anyone else; it's growing
  // even further that gets harder near the top, not falling back down.
  if (perf > 0) perf *= eliteDamping;

  const env = teamBikeAvgVal >= 82 ? 1 : teamBikeAvgVal <= 62 ? -1 : 0;
  const moraleFactor = r.morale >= 75 ? 1 : r.morale <= 30 ? -1 : 0;
  const stagnation = r.seasonsStagnant >= 3 ? -2 : r.seasonsStagnant >= 2 ? -1 : 0;
  const noiseSpan = r.growthProfile === "irregular" ? 2 : 1;
  const noise = randInt(-noiseSpan, noiseSpan);

  let normalDelta = clamp(Math.round((perf + env + moraleFactor + stagnation + noise) * idleMultiplier), -3, 3);
  if (normalDelta > 0) {
    const grown = normalDelta * potentialGrowthByAge(r.age);
    normalDelta = Math.floor(grown) + (Math.random() < grown - Math.floor(grown) ? 1 : 0);
  }
  let eventDelta = 0;
  let moraleDelta = Math.round(perf * 4) + Math.round((50 - r.morale) * 0.1);
  let fisicoHit = 0;
  let ritmoHit = 0;

  const isYoungExplosive = (r.growthProfile === "explosivo" || r.growthProfile === "precoz") && r.age <= 23;
  if (Math.random() < (isYoungExplosive ? 0.06 : 0.03) * idleMultiplier * eliteDamping) {
    const d = randInt(4, 8);
    eventDelta += d;
    events.push(tx("Explosión de talento (+{0} potencial)", d));
  } else if (Math.random() < (r.seasonsStagnant >= 2 ? 0.08 : 0.03)) {
    const d = randInt(3, 6);
    eventDelta -= d;
    events.push(tx("Estancamiento (-{0} potencial)", d));
  }
  // Despegue tardío: el potencial es una proyección y también falla hacia
  // arriba. Entre los 21 y los 25, alguno que no apuntaba tan alto da el
  // salto (Bezzecchi, Martín...), sobre todo los de desarrollo tardío.
  // Antes casi solo fallaba hacia abajo: de los que empezaban con 17-20
  // años, el 35-40 % se quedaba más de 5 puntos por debajo de su
  // potencial y solo el 4-5 % lo superaba por más de 5.
  // El despegue además acelera su desarrollo esta temporada y la siguiente
  // (BLOOM_GROWTH): sin eso, con 22-25 años se crece tan despacio que el
  // salto de potencial apenas llegaba a notarse en su nivel real.
  let bloomNow = false;
  if (!events.length && !(r.bloomBoost > 0) && r.age >= 21 && r.age <= 25 && Math.random() < (r.growthProfile === "tardio" ? 0.10 : 0.03) * idleMultiplier) {
    const d = Math.max(4, Math.round(randInt(6, 12) * clamp((100 - r.pa) / 30, 0.3, 1)));
    eventDelta += d;
    bloomNow = true;
    events.push(tx("Despegue tardío (+{0} potencial)", d));
  }
  if (Math.random() < (r.morale <= 35 ? 0.10 : 0.04) * idleMultiplier) {
    const d = randInt(1, 2);
    eventDelta -= d;
    moraleDelta -= randInt(20, 30);
    events.push(tx("Crisis de confianza"));
  }
  if (r.isNewTeamThisSeason && Math.random() < 0.30) {
    if (Math.random() < 0.6) {
      const d = randInt(2, 5);
      eventDelta += d;
      events.push(tx("Adaptación inmediata a la nueva moto (+{0} potencial)", d));
    } else {
      const d = randInt(2, 4);
      eventDelta -= d;
      events.push(tx("Problemas de adaptación al nuevo equipo (-{0} potencial)", d));
    }
  }
  const injuryChance = (0.02 + (r.fisico < 60 ? 0.02 : 0) + (r.adelantamientos > 85 ? 0.01 : 0)) * idleMultiplier;
  if (Math.random() < injuryChance) {
    const d = randInt(3, 7);
    eventDelta -= d;
    fisicoHit = randInt(5, 15);
    ritmoHit = randInt(3, 10);
    events.push(tx("Lesión grave (-{0} potencial)", d));
  }

  const newPA = clamp(r.pa + normalDelta + eventDelta, 1, 100);
  const newMorale = clamp(r.morale + moraleDelta, 0, 100);
  const bloomActive = bloomNow || r.bloomBoost > 0;
  const profMult = profileMultiplier(r.growthProfile, r.age) * (bloomActive ? BLOOM_GROWTH : 1);
  const envMult = 0.85 + (teamBikeAvgVal / 100) * 0.3;
  const moraleMult = 0.7 + (newMorale / 100) * 0.6;

  const before = {};
  // La moral de fin de temporada es la de partida del año siguiente
  // Victorias y podios recientes (para el cartel, utils/riders.js): lo de
  // esta temporada entero y lo anterior a la mitad cada año
  const totW = careerTotal(r.careerWins), totP = careerTotal(r.careerPodiums);
  const recentWins = Math.round(((r.recentWins ?? 0) * 0.5 + Math.max(0, totW - (r.winsSnap ?? 0))) * 10) / 10;
  const recentPodiums = Math.round(((r.recentPodiums ?? 0) * 0.5 + Math.max(0, totP - (r.podiumsSnap ?? 0))) * 10) / 10;
  const next = {
    ...r, age: r.age + 1, seasonPoints: 0, pa: newPA, morale: newMorale,
    recentWins, recentPodiums, winsSnap: totW, podiumsSnap: totP,
    bloomBoost: bloomNow ? 1 : 0,
    moraleState: { ...(r.moraleState || {}), score: newMorale, tier: moraleTierForScore(newMorale) },
  };
  ATTRS.forEach((attr) => {
    before[attr.key] = r[attr.key];
    const kind = PHYSICAL_ATTRS.includes(attr.key) ? "physical" : "experience";
    const baseRate = ageBandRate(next.age, kind);
    const ceiling = clamp(newPA + (r.affinity?.[attr.key] ?? 0), 1, 100);
    const gap = ceiling - r[attr.key];
    const gapFactor = clamp(gap / 15, -1, 1);
    // Idle riders (free agents) still drift toward/away from their ceiling,
    // just much more slowly — never fully frozen, never at full pace either.
    let delta = Math.round(baseRate * profMult * gapFactor * moraleMult * envMult * idleMultiplier) + randInt(-1, 1);
    if (idleMultiplier < 1 && next.age >= 32 && delta >= 0 && gapFactor <= 0) delta = -randInt(0, 1);
    // Bug corregido: por debajo de los 30 el techo hacía perder nivel a
    // quien ya estaba por encima de él (Vietti bajaba de 74 a 65 en cuatro
    // años con 25). Un piloto joven por encima de su potencial deja de
    // crecer, pero no se hunde: solo le queda la oscilación de cada año.
    if (next.age < 30 && gapFactor < 0) delta = randInt(-1, 1);
    // Bug corregido: a partir de los 34 la tasa por edad es negativa, y al
    // multiplicarla por la distancia al techo (también negativa en casi
    // todos los veteranos, que están por encima de su potencial) salía
    // positiva: los pilotos MEJORABAN cada año desde los 34 (Bautista
    // llegaba a los 45 con más nivel que a los 41). Ahora la edad resta
    // siempre, corra o no, y cada vez más (desde DECLINE_START_AGE).
    if (next.age >= DECLINE_START_AGE) {
      const rate = ageDeclineRate(next.age, kind);
      const whole = Math.floor(rate);
      delta = -(whole + (Math.random() < rate - whole ? 1 : 0)) + randInt(-1, 1);
    }
    if (attr.key === "fisico") delta -= fisicoHit;
    if (attr.key === "ritmo") delta -= ritmoHit;
    next[attr.key] = clamp(r[attr.key] + delta, 20, 99);
  });

  const caBefore = ATTRS.reduce((s, a) => s + before[a.key], 0) / ATTRS.length;
  const caAfter = ATTRS.reduce((s, a) => s + next[a.key], 0) / ATTRS.length;
  next.seasonsStagnant = (caAfter - caBefore) <= 0.3 ? r.seasonsStagnant + 1 : 0;
  next.isNewTeamThisSeason = false;
  next.crashesThisSeason = 0;
  next.contractYears = Math.max(0, (r.contractYears ?? 1) - 1);
  next.marketValue = computeMarketValue(next, ctx.scale ?? 1);
  // Bug corregido: el sueldo se recalculaba cada invierno aunque el piloto
  // siguiera con contrato, así que lo negociado solo duraba un año. Ahora
  // se respeta mientras dure el contrato; al acabar, su valor de mercado
  // es el punto de partida de la renovación.
  next.salary = next.contractYears > 0 && r.salary > 0 ? r.salary : computeSalary(next, ctx.scale ?? 1);

  return { rider: next, events };
}


export function evolveRoster(riders, ctxById) {
  const notable = [];
  const out = riders.map((r) => {
    if (r.justSignedThisTransition) {
      // Fichado en este mismo cambio de temporada: todavía no ha corrido con
      // su equipo nuevo, así que su contrato recién firmado (años y sueldo)
      // no se toca. Pero la temporada que acaba sí la ha vivido (con su
      // equipo anterior): cumple años y evoluciona como todos.
      // Bug corregido: antes se saltaba entera, y cada fichaje cerrado
      // durante la temporada le quitaba un año al piloto (Bagnaia acababa
      // siendo más joven que Martín tras un par de cambios de equipo).
      const { justSignedThisTransition, ...rest } = r;
      const { rider, events } = evolveRider(rest, ctxById[r.id] || {});
      if (events.length) notable.push({ name: r.name, events });
      return { ...rider, contractYears: rest.contractYears, salary: rest.salary };
    }
    const { rider, events } = evolveRider(r, ctxById[r.id] || {});
    if (events.length) notable.push({ name: r.name, events });
    return rider;
  });
  return { riders: out, notable };
}

/* Build the end-of-season transfer market: same-category rivals (capped
   by finishing position), promotion candidates from the category below
   (if any, pulled from its live simulated grid), and frozen free agents
   (always available, any position). */

