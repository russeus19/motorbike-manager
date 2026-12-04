import { clamp } from "./random.js";
import { MORALE_TIERS, moraleTierForScore, expectationBand, recentFormScore } from "./riderMorale.js";
import { overallRating } from "./riders.js";
import { bikeAvg } from "./bikeDevelopment.js";
import { tx } from "../i18n/index.js";

/**
 * Vestuario: lo que el mánager dice y promete a sus pilotos.
 *
 *  - Charlas desde la ficha (una por piloto y GP): elogiar, exigir,
 *    apoyar o hablar de su futuro.
 *  - Rueda de prensa al empezar cada GP gestionado: lo que dices en
 *    público pesa algo más que en privado.
 *  - Argumentos y promesas para convencer a un piloto que no quiere
 *    venir. Las promesas se vigilan: si no se cumplen, se paga.
 *
 * Todo mueve lo mismo que ya existía: la moral (puntuación 0-100, con
 * su tramo) y la confianza en el equipo (teamTrust, -1..1). Lo que
 * cuenta es el carácter del piloto y cómo le va respecto a su objetivo.
 */

const personalityOf = (rider) => rider.personality || "Profesional";
const tierIndex = (key) => Math.max(0, MORALE_TIERS.findIndex((t) => t.key === key));

/** "above" | "on" | "below" | null — su puesto en el Mundial frente al objetivo. */
export function objectiveVerdict(rider, standings) {
  const band = rider.expectation ? expectationBand(rider.expectation) : null;
  if (!band) return null;
  const rows = Object.entries(standings || {}).sort((a, b) => (b[1].points || 0) - (a[1].points || 0));
  const pos = rows.findIndex(([id]) => id === rider.id) + 1;
  if (pos <= 0 || !rows.some(([, v]) => (v.points || 0) > 0)) return null;
  return pos <= band.max ? (pos < band.min ? "above" : "on") : "below";
}

/** Puesto actual en el Mundial (0 si no figura). */
export function standingsPosition(rider, standings) {
  const rows = Object.entries(standings || {}).sort((a, b) => (b[1].points || 0) - (a[1].points || 0));
  return rows.findIndex(([id]) => id === rider.id) + 1;
}

/** Cómo le van las cosas, en lo que importa para hablarle. */
export function riderSituation(rider, standings) {
  const verdict = objectiveVerdict(rider, standings);
  const form = recentFormScore(rider);
  const tier = rider.moraleState?.tier ?? "normal";
  const lastRace = (rider.recentResults || []).filter((r) => !r.sprint).slice(-1)[0];
  const crashedLast = !!(lastRace?.crashed && (lastRace.cause ?? "crash") === "crash");
  return {
    verdict,
    form,
    struggling: verdict === "below" || form < -0.25,
    flying: verdict === "above" || form > 0.35,
    low: tier === "baja" || tier === "muy_baja" || !!(rider.injury?.gpRemaining > 0) || crashedLast,
    crashedLast,
  };
}

/**
 * Mueve la moral (puntos sobre 100) y la confianza en el equipo. El
 * tramo solo cambia un paso, como tras un GP: unas palabras no
 * transforman a nadie de golpe. Luego la moral de cada GP lo va
 * diluyendo (media con la anterior), así que el efecto dura unas semanas.
 */
export function nudgeMorale(rider, delta, trustDelta = 0) {
  const prev = rider.morale ?? rider.moraleState?.score ?? 50;
  const score = Math.round(clamp(prev + delta, 0, 100));
  const prevIdx = rider.moraleState?.tier ? tierIndex(rider.moraleState.tier) : tierIndex(moraleTierForScore(prev));
  const rawIdx = tierIndex(moraleTierForScore(score));
  const nextIdx = clamp(rawIdx, prevIdx - 1, prevIdx + 1);
  return {
    ...rider,
    morale: score,
    moraleState: { ...(rider.moraleState || {}), score, tier: MORALE_TIERS[nextIdx].key },
    teamTrust: Math.round(clamp((rider.teamTrust || 0) + trustDelta, -1, 1) * 100) / 100,
  };
}

/* ------------------------------------------------------------------ */
/* Charlas                                                             */
/* ------------------------------------------------------------------ */

export const TALK_KINDS = ["praise", "demand", "support", "future"];

export function talkLabel(kind) {
  return { praise: tx("Elogiarle"), demand: tx("Exigirle más"), support: tx("Apoyarle"), future: tx("Hablar de su futuro") }[kind];
}

export function talkHint(kind) {
  return {
    praise: tx("Reconocer su trabajo"),
    demand: tx("Pedirle un paso adelante"),
    support: tx("Ayudarle tras un mal momento"),
    future: tx("Decirle que cuentas con él"),
  }[kind];
}

const REACTIONS = {
  praise_good: () => tx("Lo agradece: siente que se reconoce su trabajo."),
  praise_hollow: () => tx("No se lo cree: sabe que no está rindiendo."),
  praise_tired: () => tx("Tanto elogio seguido ya no le dice gran cosa."),
  demand_spur: () => tx("Recoge el guante: quiere demostrarte que puede más."),
  demand_ok: () => tx("Lo acepta sin más."),
  demand_clash: () => tx("Se rebota: no le ha sentado nada bien."),
  demand_unfair: () => tx("Le parece injusto: está cumpliendo de sobra."),
  support_good: () => tx("Le ayuda a pasar página."),
  support_unneeded: () => tx("Lo agradece, aunque no lo necesitaba."),
  future_good: () => tx("Le tranquiliza saber que cuentas con él."),
  future_settled: () => tx("Ya sabía que cuenta para el equipo."),
  future_contradiction: () => tx("No entiende el mensaje: ya le has dicho que se marcha."),
};

export function reactionText(key) {
  return REACTIONS[key]?.() ?? "";
}

/** ¿Ya habéis hablado este GP? */
export function talkedThisGp(rider, season, round) {
  return rider.lastTalk?.season === season && rider.lastTalk?.round === round;
}

/**
 * Lo que provoca cada charla: { delta, trust, reaction }. Depende de su
 * carácter y de su momento. `weight` escala el efecto (la prensa pesa
 * algo más que una charla en privado).
 */
export function talkEffect(rider, kind, sit, { season, round, weight = 1 } = {}) {
  const p = personalityOf(rider);
  const recentSame = rider.lastTalk?.kind === kind && rider.lastTalk?.season === season && round - (rider.lastTalk?.round ?? -99) <= 3;
  let delta = 0;
  let trust = 0;
  let reaction = "";
  if (kind === "praise") {
    if (sit.struggling && !sit.flying) {
      delta = { Tranquilo: 3, Trabajador: 1, Profesional: 0, Ambicioso: -2, Temperamental: 2 }[p] ?? 0;
      reaction = "praise_hollow";
    } else {
      delta = { Ambicioso: 7, Temperamental: 8, Tranquilo: 4, Profesional: 5, Trabajador: 6 }[p] ?? 5;
      trust = 0.1;
      reaction = "praise_good";
    }
    if (recentSame && delta > 0) { delta = Math.round(delta * 0.4); trust = 0; reaction = "praise_tired"; }
  } else if (kind === "demand") {
    if (sit.flying) {
      delta = p === "Temperamental" ? -10 : -6;
      trust = -0.15;
      reaction = "demand_unfair";
    } else if (sit.struggling) {
      delta = { Ambicioso: 5, Trabajador: 6, Profesional: 3, Tranquilo: 1, Temperamental: -7 }[p] ?? 2;
      trust = p === "Temperamental" ? -0.15 : 0;
    } else {
      delta = { Ambicioso: 2, Trabajador: 2, Profesional: -1, Tranquilo: -2, Temperamental: -5 }[p] ?? 0;
      trust = -0.05;
    }
    if (recentSame) delta -= 3;
    if (!reaction) reaction = delta >= 3 ? "demand_spur" : delta >= 0 ? "demand_ok" : "demand_clash";
  } else if (kind === "support") {
    if (sit.low || sit.struggling) {
      delta = { Tranquilo: 8, Temperamental: 8, Trabajador: 6, Profesional: 6, Ambicioso: 4 }[p] ?? 6;
      trust = 0.15;
      reaction = "support_good";
    } else {
      delta = 1;
      trust = 0.05;
      reaction = "support_unneeded";
    }
  } else if (kind === "future") {
    if (rider.releasedAtSeasonEnd) {
      delta = -6;
      trust = -0.3;
      reaction = "future_contradiction";
    } else if ((rider.contractYears ?? 0) <= 1) {
      delta = { Ambicioso: 4, Temperamental: 5, Tranquilo: 6, Profesional: 5, Trabajador: 5 }[p] ?? 5;
      trust = 0.3;
      reaction = "future_good";
    } else {
      delta = 2;
      trust = 0.1;
      reaction = "future_settled";
    }
  }
  return { delta: Math.round(delta * weight), trust: Math.round(trust * weight * 100) / 100, reaction };
}

/** Aplica una charla: devuelve el piloto actualizado y lo que ha pasado. */
export function applyTalk(rider, kind, { standings, season, round }) {
  const sit = riderSituation(rider, standings);
  const eff = talkEffect(rider, kind, sit, { season, round });
  const next = nudgeMorale(rider, eff.delta, eff.trust);
  return {
    rider: { ...next, lastTalk: { season, round, kind, reaction: eff.reaction, delta: eff.delta } },
    ...eff,
  };
}

/* ------------------------------------------------------------------ */
/* Rueda de prensa                                                     */
/* ------------------------------------------------------------------ */

/** Puesto de la moto de un equipo en su categoría (1 = la mejor). */
export function bikeRankOf(team, teams) {
  const sorted = [...teams].sort((a, b) => bikeAvg(b.bike) - bikeAvg(a.bike));
  return { rank: sorted.findIndex((t) => t.id === team.id) + 1, field: sorted.length };
}

const firstName = (r) => r.name;

/* Una respuesta en público: efectos sobre cada piloto aludido (como una
   charla, pero algo más fuertes) y la frase que saldrá en la prensa. */
function talkLike(rider, kind, sit, ctx, weight = 1.2) {
  return { riderId: rider.id, ...talkEffect(rider, kind, sit, { ...ctx, weight }) };
}

/**
 * Prepara las 2-3 preguntas de la rueda de prensa de este GP, sobre lo
 * más candente del equipo: caídas, pilotos por debajo o por encima de lo
 * esperado, quién manda en el box, el futuro de quien acaba contrato y
 * la moto. Cada respuesta lleva ya calculado su efecto.
 */
export function generatePressConference({ playerTeam, standings, season, round, categoryTeams, marketNegotiations, lastTopics = [] }) {
  const riders = (playerTeam?.riders || []).filter((r) => !(r.injury?.gpRemaining > 0 && r.injury?.sidelined));
  if (!riders.length) return [];
  const ctx = { season, round };
  const sits = Object.fromEntries(riders.map((r) => [r.id, riderSituation(r, standings)]));
  const cands = [];

  riders.forEach((r) => {
    const s = sits[r.id];
    if (s.crashedLast) {
      cands.push({
        topic: `crash:${r.id}`, priority: 3, riderIds: [r.id],
        text: tx("{0} se fue al suelo en la última carrera. ¿Le preocupa?", firstName(r)),
        answers: [
          { key: "support", label: tx("Son cosas de las carreras"), effects: [talkLike(r, "support", s, ctx)] },
          { key: "demand", label: tx("Tiene que ser más cuidadoso"), effects: [talkLike(r, "demand", s, ctx)] },
          { key: "neutral", label: tx("Lo analizaremos dentro del equipo"), effects: [{ riderId: r.id, delta: 1, trust: 0.05, reaction: "demand_ok" }] },
        ],
      });
    }
    if (s.verdict === "below") {
      const pos = standingsPosition(r, standings);
      cands.push({
        topic: `below:${r.id}`, priority: 3, riderIds: [r.id],
        text: tx("{0} es {1}º en el Mundial, lejos de lo que se esperaba. ¿Sigue confiando en él?", firstName(r), pos),
        answers: [
          { key: "support", label: tx("Confianza total en él"), effects: [talkLike(r, "support", s, ctx)] },
          { key: "demand", label: tx("Tiene que dar un paso adelante"), effects: [talkLike(r, "demand", s, ctx)] },
          { key: "neutral", label: tx("No voy a hablar de casos concretos"), effects: [{ riderId: r.id, delta: -1, trust: -0.05, reaction: "demand_ok" }] },
        ],
      });
    } else if (s.flying) {
      const ambitionHurts = personalityOf(r) === "Tranquilo";
      cands.push({
        topic: `flying:${r.id}`, priority: 2, riderIds: [r.id],
        text: tx("{0} está rindiendo por encima de lo esperado. ¿Hasta dónde puede llegar?", firstName(r)),
        answers: [
          { key: "praise", label: tx("Puede luchar con los mejores"), effects: [{ ...talkLike(r, "praise", s, ctx), ...(ambitionHurts ? { delta: 1, reaction: "demand_ok" } : {}) }] },
          { key: "neutral", label: tx("Vamos carrera a carrera"), effects: [{ riderId: r.id, delta: 2, trust: 0.05, reaction: "support_unneeded" }] },
          { key: "demand", label: tx("Aún tiene mucho que demostrar"), effects: [talkLike(r, "demand", s, ctx)] },
        ],
      });
    }
    const negotiating = (marketNegotiations || []).some((n) => n.riderId === r.id && n.fromTeamId === "player" && n.kind !== "renewal"
      && !["failed", "withdrawn", "applied"].includes(n.status));
    if ((r.contractYears ?? 0) <= 1 && !r.releasedAtSeasonEnd && (negotiating || round >= 4)) {
      cands.push({
        topic: `future:${r.id}`, priority: negotiating ? 3 : 2, riderIds: [r.id],
        text: negotiating
          ? tx("Se dice que {0} negocia con otros equipos. ¿Seguirá con vosotros?", firstName(r))
          : tx("{0} acaba contrato este año. ¿Seguirá con vosotros?", firstName(r)),
        answers: [
          { key: "future", label: tx("Queremos que siga, sin duda"), effects: [talkLike(r, "future", s, ctx)] },
          { key: "doubt", label: tx("Estamos valorando todas las opciones"), effects: [{ riderId: r.id, delta: -5, trust: -0.2, reaction: "demand_clash" }] },
          { key: "neutral", label: tx("Sin comentarios"), effects: [{ riderId: r.id, delta: -1, trust: -0.05, reaction: "demand_ok" }] },
        ],
      });
    }
  });

  if (riders.length >= 2 && round >= 2) {
    const [a, b] = [...riders].sort((x, y) => (standings?.[y.id]?.points || 0) - (standings?.[x.id]?.points || 0));
    const gap = (standings?.[a.id]?.points || 0) - (standings?.[b.id]?.points || 0);
    const promised = riders.find((r) => (r.promises || []).some((pr) => pr.kind === "first_rider" && pr.status === "open"));
    const refHurt = (r) => (personalityOf(r) === "Temperamental" ? -9 : personalityOf(r) === "Ambicioso" ? -7 : -5);
    cands.push({
      topic: "teammates", priority: gap <= 20 ? 2 : 1, riderIds: [a.id, b.id],
      text: gap <= 20
        ? tx("{0} y {1} están muy igualados. ¿Hay un primer piloto en el equipo?", firstName(a), firstName(b))
        : tx("{0} va por delante de {1} en el Mundial. ¿Es ya el primer piloto del equipo?", firstName(a), firstName(b)),
      answers: [
        { key: "equal", label: tx("Los dos tienen las mismas opciones"), effects: [
          { riderId: a.id, delta: personalityOf(a) === "Ambicioso" ? -1 : 2, trust: 0.05, reaction: "demand_ok" },
          { riderId: b.id, delta: 3, trust: 0.05, reaction: "praise_good" },
        ] },
        { key: "ref_a", label: tx("{0} es nuestra referencia", firstName(a)), effects: [
          { riderId: a.id, delta: 6, trust: 0.1, reaction: "praise_good" },
          { riderId: b.id, delta: refHurt(b), trust: -0.2, reaction: "demand_clash" },
        ] },
        { key: "track", label: tx("Lo decidirá la pista"), effects: [
          { riderId: a.id, delta: 1, trust: 0, reaction: "demand_ok" },
          { riderId: b.id, delta: 1, trust: 0, reaction: "demand_ok" },
        ] },
      ],
    });
    // Si el que va detrás tiene la promesa de primer piloto, decir que la
    // referencia es el otro la rompe
    const refA = cands[cands.length - 1].answers[1];
    if (promised && promised.id === b.id) refA.effects = refA.effects.map((e) => (e.riderId === b.id ? { ...e, delta: e.delta - 4, trust: e.trust - 0.2, breaksPromise: "first_rider" } : e));
  }

  if (categoryTeams?.length) {
    const { rank, field } = bikeRankOf(playerTeam, categoryTeams);
    if (rank > Math.ceil(field / 2)) {
      cands.push({
        topic: "bike", priority: 1, riderIds: riders.map((r) => r.id),
        text: tx("Vuestra moto está lejos de las mejores ({0}ª de {1}). ¿Qué les dice a sus pilotos?", rank, field),
        answers: [
          { key: "trust", label: tx("Que confíen: estamos trabajando para mejorarla"), effects: riders.map((r) => ({ riderId: r.id, delta: 2, trust: 0.1, reaction: "support_unneeded" })) },
          { key: "squeeze", label: tx("Que la exploten al máximo"), effects: riders.map((r) => ({ riderId: r.id, delta: personalityOf(r) === "Temperamental" ? -4 : personalityOf(r) === "Trabajador" ? 2 : -1, trust: -0.05, reaction: personalityOf(r) === "Trabajador" ? "demand_spur" : "demand_clash" })) },
          { key: "notfault", label: tx("Que la culpa no es suya"), effects: riders.map((r) => ({ riderId: r.id, delta: 3, trust: 0.05, reaction: "support_good" })) },
        ],
      });
    }
  }

  cands.push({
    topic: "goals", priority: 0, riderIds: riders.map((r) => r.id),
    text: tx("¿Qué objetivo se marca el equipo para este Gran Premio?"),
    answers: [
      { key: "win", label: tx("Salimos a ganar"), effects: riders.map((r) => ({ riderId: r.id, delta: { Ambicioso: 3, Temperamental: 2, Tranquilo: -2 }[personalityOf(r)] ?? 1, trust: 0, reaction: personalityOf(r) === "Tranquilo" ? "demand_clash" : "demand_spur" })) },
      { key: "steady", label: tx("Sumar todo lo posible"), effects: riders.map((r) => ({ riderId: r.id, delta: 1, trust: 0.03, reaction: "demand_ok" })) },
      { key: "learn", label: tx("Seguir aprendiendo y mejorar"), effects: riders.map((r) => ({ riderId: r.id, delta: personalityOf(r) === "Ambicioso" ? -1 : 1, trust: 0.03, reaction: "demand_ok" })) },
    ],
  });

  // Lo más candente primero; lo que ya se preguntó el GP anterior solo
  // vuelve si sigue siendo urgente
  const scored = cands
    .filter((c) => c.priority >= 3 || !lastTopics.includes(c.topic))
    .map((c) => ({ c, s: c.priority + Math.random() * 0.9 }))
    .sort((x, y) => y.s - x.s)
    .map((x) => x.c);
  const strong = scored.filter((c) => c.priority >= 2).length;
  const count = strong >= 3 ? 3 : 2;
  // Una sola pregunta por piloto, salvo que no haya más remedio
  const out = [];
  const usedRiders = new Set();
  scored.forEach((c) => {
    if (out.length >= count) return;
    const solo = c.riderIds.length === 1 ? c.riderIds[0] : null;
    if (solo && usedRiders.has(solo)) return;
    out.push(c);
    if (solo) usedRiders.add(solo);
  });
  scored.forEach((c) => { if (out.length < 2 && !out.includes(c)) out.push(c); });
  return out.map((c, i) => ({ ...c, id: `q${i}` }));
}

/** Aplica las respuestas elegidas al equipo: { team, reactions[] }. */
export function applyPressAnswers(team, questions, answersByQuestion) {
  const byId = {};
  [...(team.riders || []), team.testRider].filter(Boolean).forEach((r) => { byId[r.id] = r; });
  const reactions = [];
  questions.forEach((q) => {
    const ans = q.answers.find((a) => a.key === answersByQuestion[q.id]);
    if (!ans) return;
    ans.effects.forEach((e) => {
      const r = byId[e.riderId];
      if (!r) return;
      let next = nudgeMorale(r, e.delta, e.trust);
      if (e.breaksPromise) next = { ...next, promises: (next.promises || []).map((pr) => (pr.kind === e.breaksPromise && pr.status === "open" ? { ...pr, status: "broken" } : pr)) };
      byId[r.id] = next;
      reactions.push({ questionId: q.id, riderId: r.id, riderName: r.name, delta: e.delta, reaction: e.breaksPromise ? "promise_broken" : e.reaction });
    });
  });
  return {
    team: { ...team, riders: team.riders.map((r) => byId[r.id] || r), testRider: team.testRider ? byId[team.testRider.id] || team.testRider : team.testRider },
    reactions,
  };
}

export function pressReactionText(key) {
  if (key === "promise_broken") return tx("Le prometiste ser el primer piloto y ahora le dejas en evidencia.");
  return reactionText(key);
}

/* ------------------------------------------------------------------ */
/* Convencer: argumentos y promesas                                    */
/* ------------------------------------------------------------------ */

export const PERSUASION_KEYS = ["bike", "project", "leader", "first_rider", "better_bike"];
export const PROMISE_KEYS = ["first_rider", "better_bike"];
export const MAX_PERSUASION_PER_SEASON = 2;

/* Lo que más valora cada carácter. */
const VALUES = {
  Ambicioso: { bike: 1.3, leader: 1.3, project: 0.8 },
  Profesional: { bike: 1.2, project: 1.1, leader: 0.8 },
  Trabajador: { project: 1.3, leader: 1.1, bike: 0.9 },
  Tranquilo: { project: 1.2, bike: 1.0, leader: 0.7 },
  Temperamental: { leader: 1.4, bike: 1.0, project: 0.7 },
};

export function persuasionLabel(key) {
  return {
    bike: tx("Tenemos una moto ganadora"),
    project: tx("Somos un proyecto serio y con futuro"),
    leader: tx("Aquí serás el líder"),
    first_rider: tx("Prometerle que será el primer piloto"),
    better_bike: tx("Prometerle una moto mejor"),
  }[key];
}

/**
 * Comprueba un argumento contra la realidad y calcula cuánto mueve su
 * interés (bonus que se suma a lo que piensa de vuestra oferta).
 *   facts: { bikeRank, field, prestigeRank, isFactory, bestTeammateOverall, firstRiderTaken }
 */
export function persuasionOutcome(rider, key, facts) {
  const values = VALUES[personalityOf(rider)] || VALUES.Profesional;
  const third = Math.ceil(facts.field / 3);
  let credible = "no";
  let bonus = 0;
  if (key === "bike") {
    credible = facts.bikeRank <= third ? "yes" : facts.bikeRank <= third * 2 ? "partly" : "no";
    // Su moto de ahora es mejor que la vuestra: como mucho, a medias
    if (facts.currentBikeBetter && credible === "yes") credible = "partly";
  } else if (key === "project") {
    credible = facts.prestigeRank <= third || facts.isFactory ? "yes" : facts.prestigeRank <= third * 2 ? "partly" : "no";
  } else if (key === "leader") {
    const ovr = overallRating(rider);
    credible = ovr >= facts.bestTeammateOverall ? "yes" : ovr >= facts.bestTeammateOverall - 3 ? "partly" : "no";
  }
  if (key === "first_rider") {
    bonus = 0.09 * (values.leader ?? 1);
    credible = "promise";
  } else if (key === "better_bike") {
    bonus = 0.08 * (values.bike ?? 1);
    credible = "promise";
  } else {
    const w = values[key] ?? 1;
    bonus = credible === "yes" ? 0.07 * w : credible === "partly" ? 0.03 * w : -0.04;
  }
  const text = {
    bike: { yes: tx("Le convence: sabe que vuestra moto está entre las mejores."), partly: tx("Le interesa, pero sabe que hay motos mejores."), no: tx("No cuela: vuestra moto está lejos de las mejores. Pierdes credibilidad.") },
    project: { yes: tx("Le gusta: el equipo tiene peso y futuro."), partly: tx("Le parece un proyecto correcto, sin más."), no: tx("No se lo cree: el equipo no tiene ese peso. Pierdes credibilidad.") },
    leader: { yes: tx("Le gusta la idea: sería vuestro mejor piloto."), partly: tx("Le tienta, aunque tendría un compañero a su nivel."), no: tx("Sabe que tu otro piloto es mejor. Pierdes credibilidad.") },
    first_rider: { promise: tx("Le gusta lo que oye. Pero si le haces ceder posición a su compañero, no lo olvidará.") },
    better_bike: { promise: tx("Le convence. A mitad de su primera temporada mirará si la moto está en la mitad de arriba.") },
  }[key][credible];
  return { key, credible, bonus: Math.round(bonus * 1000) / 1000, text };
}

/** Lo que el piloto ya ha oído esta temporada (argumentos usados, bonus y promesas). */
export function persuasionState(store, riderId, season) {
  const st = store?.[riderId];
  if (!st || st.season !== season) return { season, used: [], bonus: 0, promises: [], log: [] };
  return st;
}

/**
 * Temporada en la que se juzga una promesa hecha ahora: la siguiente si
 * el fichaje es para el año que viene o si ya ha pasado la mitad.
 */
export function promiseSeason({ season, round, totalRounds, forNextSeason }) {
  if (forNextSeason) return season + 1;
  return round >= Math.floor(totalRounds / 2) ? season + 1 : season;
}

export function promisesForRider(promiseKeys, season) {
  return (promiseKeys || []).map((kind) => ({ kind, season, status: "open" }));
}

/**
 * Promesa de una moto mejor: se juzga a mitad de temporada. Si la moto
 * está en la mitad de arriba de la categoría, cumplida (gana confianza);
 * si no, rota: le cae la moral y la confianza en el equipo.
 */
export function checkBikePromises(team, categoryTeams, { season, round, totalRounds }) {
  const notes = [];
  if (round < Math.floor(totalRounds / 2)) return { team, notes };
  const { rank, field } = bikeRankOf(team, categoryTeams);
  const kept = rank <= Math.ceil(field / 2);
  const fix = (r) => {
    if (!r) return r;
    const open = (r.promises || []).find((p) => p.kind === "better_bike" && p.status === "open" && p.season <= season);
    if (!open) return r;
    let next = kept ? nudgeMorale(r, 3, 0.15) : nudgeMorale(r, -8, -0.35);
    next = { ...next, promises: next.promises.map((p) => (p === open || (p.kind === open.kind && p.season === open.season && p.status === "open") ? { ...p, status: kept ? "kept" : "broken" } : p)) };
    notes.push(kept
      ? tx("{0} reconoce que cumpliste tu promesa: la moto es {1}ª de {2}.", r.name, rank, field)
      : tx("{0} te recuerda que le prometiste una moto mejor: sigue {1}ª de {2}. Su confianza en el equipo cae.", r.name, rank, field));
    return next;
  };
  return { team: { ...team, riders: team.riders.map(fix), testRider: fix(team.testRider) }, notes };
}

/** Texto para la ficha: promesas que le hiciste. */
export function promiseStatusText(p) {
  const what = p.kind === "first_rider" ? tx("Primer piloto") : tx("Una moto mejor");
  const st = p.status === "open" ? tx("pendiente") : p.status === "kept" ? tx("cumplida") : tx("rota");
  return `${what} · ${st}`;
}


/**
 * Las promesas se apuntan en el piloto cuando de verdad llega o renueva:
 *  - fichaje: en cuanto está en tu equipo;
 *  - renovación de uno tuyo: cuando la renovación queda cerrada.
 * Devuelve el equipo con las promesas puestas y el almacén sin lo ya usado.
 */
export function attachPendingPromises(team, store, negotiations, { season, round, totalRounds }) {
  if (!store || !team) return { team, store };
  let nextStore = store;
  const fix = (r) => {
    if (!r) return r;
    const st = store[r.id];
    if (!st || !(st.promises || []).length || st.attached) return r;
    const renewed = (negotiations || []).some((n) => n.riderId === r.id && n.kind === "renewal" && n.toTeamId === "player" && n.status === "applied" && (n.createdSeason ?? season) >= st.season);
    if (st.wasOwn && !renewed) return r;
    const when = promiseSeason({ season, round, totalRounds, forNextSeason: false });
    nextStore = { ...nextStore, [r.id]: { ...st, attached: true } };
    return { ...r, promises: [...(r.promises || []).filter((p) => p.status !== "open" || !st.promises.includes(p.kind)), ...promisesForRider(st.promises, when)] };
  };
  const out = { ...team, riders: team.riders.map(fix), testRider: fix(team.testRider) };
  // Lo de temporadas pasadas que ya no va a servir
  Object.entries(nextStore).forEach(([id, st]) => {
    if (st.season < season - 1) { const { [id]: _drop, ...rest } = nextStore; nextStore = rest; }
  });
  return { team: out, store: nextStore };
}

/** Promesas de temporadas ya cerradas que siguen abiertas: cumplidas. */
export function settlePastPromises(team, season) {
  const fix = (r) => {
    if (!r || !(r.promises || []).some((p) => p.status === "open" && p.season < season)) return r;
    return nudgeMorale({ ...r, promises: r.promises.map((p) => (p.status === "open" && p.season < season ? { ...p, status: "kept" } : p)) }, 0, 0.1);
  };
  return { ...team, riders: team.riders.map(fix), testRider: fix(team.testRider) };
}
