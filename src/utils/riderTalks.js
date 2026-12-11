import { clamp } from "./random.js";
import { scaleMoraleDelta } from "./managerProfile.js";
import { MORALE_TIERS, moraleTierForScore, expectationBand, recentFormScore } from "./riderMorale.js";
import { overallRating, photoIdFor, underpaidRaiseAsk } from "./riders.js";
import { bikeAvg } from "./bikeDevelopment.js";
import { isWorldChampionship } from "../data/categories.js";
import { tx } from "../i18n/index.js";
import { gx } from "./riderGender.js";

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

export function talkLabel(kind, rider) {
  return { praise: gx(rider, "Elogiarle", "Elogiarla"), demand: tx("Exigirle más"), support: gx(rider, "Apoyarle", "Apoyarla"), future: tx("Hablar de su futuro") }[kind];
}

export function talkHint(kind, rider) {
  return {
    praise: tx("Reconocer su trabajo"),
    demand: tx("Pedirle un paso adelante"),
    support: gx(rider, "Ayudarle tras un mal momento", "Ayudarla tras un mal momento"),
    future: gx(rider, "Decirle que cuentas con él", "Decirle que cuentas con ella"),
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
  support_good: (r) => gx(r, "Le ayuda a pasar página.", "La ayuda a pasar página."),
  support_unneeded: () => tx("Lo agradece, aunque no lo necesitaba."),
  future_good: (r) => gx(r, "Le tranquiliza saber que cuentas con él.", "Le tranquiliza saber que cuentas con ella."),
  future_settled: () => tx("Ya sabía que cuenta para el equipo."),
  future_contradiction: () => tx("No entiende el mensaje: ya le has dicho que se marcha."),
  press_protect_good: (r) => gx(r, "Se siente respaldado.", "Se siente respaldada."),
  press_protect_bad: (r) => gx(r, "Le molesta que le traten como si necesitara protección.", "Le molesta que la traten como si necesitara protección."),
  press_deflect_good: () => tx("Agradece que no se airee en público."),
  press_deflect_bad: (r) => gx(r, "Esperaba que dieras la cara por él.", "Esperaba que dieras la cara por ella."),
  press_hype_good: () => tx("Se viene arriba."),
  press_hype_bad: () => tx("Le pesa la presión."),
  press_humble_good: () => tx("Le quita peso de encima."),
  press_humble_bad: (r) => gx(r, "Le sabe a poco: él quiere más.", "Le sabe a poco: ella quiere más."),
  press_candid_good: () => tx("Valora que hables claro."),
  press_candid_bad: () => tx("No le gusta que se señalen sus fallos en público."),
};

export function reactionText(key, rider) {
  return REACTIONS[key]?.(rider) ?? "";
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
export function applyTalk(rider, kind, { standings, season, round, managerAttrs = null }) {
  const sit = riderSituation(rider, standings);
  const raw = talkEffect(rider, kind, sit, { season, round });
  // El liderazgo del mánager: lo bueno cala más y lo malo duele menos
  const eff = { ...raw, delta: scaleMoraleDelta(raw.delta, managerAttrs, "liderazgo") };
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
const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];

/*
 * Cada respuesta tiene un TONO, y cada carácter reacciona a su manera a
 * cada tono: lo que anima a un Ambicioso agobia a un Tranquilo o enciende
 * a un Temperamental. No hay respuesta buena para todos: hay que conocer
 * a tus pilotos (su carácter sale junto a su foto).
 *
 *   protect   — quitarle presión, cubrirle
 *   challenge — exigirle en público
 *   deflect   — no entrar, dejarlo en casa
 *   hype      — subir el listón (a menudo, una apuesta en público)
 *   humble    — rebajar expectativas
 *   candid    — sinceridad: reconocer lo que falla
 */
const TONE = {
  protect:   { Ambicioso: -3, Temperamental: 4, Tranquilo: 4, Trabajador: -1, Profesional: 1 },
  challenge: { Ambicioso: 5, Temperamental: -7, Tranquilo: -3, Trabajador: 4, Profesional: 1 },
  deflect:   { Ambicioso: -2, Temperamental: -3, Tranquilo: 3, Trabajador: 1, Profesional: 4 },
  hype:      { Ambicioso: 5, Temperamental: 4, Tranquilo: -5, Trabajador: -1, Profesional: -1 },
  humble:    { Ambicioso: -4, Temperamental: -2, Tranquilo: 5, Trabajador: 2, Profesional: 1 },
  candid:    { Ambicioso: -1, Temperamental: -6, Tranquilo: 1, Trabajador: 4, Profesional: 4 },
};
const TONE_TRUST = { protect: 0.08, challenge: -0.05, deflect: 0, hype: 0.03, humble: 0, candid: 0.03 };
const TONE_REACTION = {
  protect: ["press_protect_good", "press_protect_bad"],
  challenge: ["demand_spur", "demand_clash"],
  deflect: ["press_deflect_good", "press_deflect_bad"],
  hype: ["press_hype_good", "press_hype_bad"],
  humble: ["press_humble_good", "press_humble_bad"],
  candid: ["press_candid_good", "press_candid_bad"],
};

/* Efecto de un tono sobre un piloto, según su carácter y su momento. */
function toneEffect(rider, tone, sit, weight = 1.2) {
  let d = TONE[tone][personalityOf(rider)] ?? 0;
  if (sit) {
    if (sit.struggling) { if (tone === "protect") d += 2; if (tone === "hype") d -= 3; }
    if (sit.flying) { if (tone === "challenge") d -= 5; if (tone === "hype") d += 2; if (tone === "humble") d -= 1; if (tone === "protect") d -= 2; }
  }
  const delta = Math.round(d * weight);
  const [good, bad] = TONE_REACTION[tone];
  return { riderId: rider.id, delta, trust: Math.round((TONE_TRUST[tone] + (delta < 0 ? -0.05 : 0)) * 100) / 100, reaction: delta >= 0 ? good : bad };
}

const ans = (key, label, tone, riders, sits, extra = {}) => ({
  key, label, tone, effects: riders.map((r) => toneEffect(r, tone, sits[r.id])), ...extra,
});

/* Objetivo de una apuesta en público, según el nivel del piloto. */
function betFor(rider) {
  const band = rider.expectation ? expectationBand(rider.expectation) : null;
  const min = band?.min ?? 10;
  if (min <= 1) return { target: "win", label: tx("Vamos a por la victoria") };
  if (min <= 4) return { target: "podium", label: tx("Vamos a por el podio") };
  if (min <= 8) return { target: "top5", label: tx("Queremos verle entre los cinco primeros") };
  if (min <= 14) return { target: "top10", label: tx("El objetivo es el top 10") };
  return { target: "points", label: tx("Tiene que sumar puntos aquí") };
}

/** ¿Se ha cumplido la apuesta? (resultado de la carrera larga del GP) */
export function betMet(target, result) {
  if (!result || result.crashed) return false;
  const pos = result.position;
  return target === "win" ? pos === 1 : target === "podium" ? pos <= 3 : target === "top5" ? pos <= 5 : target === "top10" ? pos <= 10 : (result.points || 0) > 0;
}

/**
 * Prepara las 2-3 preguntas de la rueda de prensa de este GP, sobre lo
 * más candente del equipo. Cada pregunta tiene varias redacciones y tres
 * respuestas razonables con tonos distintos; ninguna es buena para todos.
 * Algunas son apuestas en público que se juzgan con el resultado del GP.
 */
export function generatePressConference({ playerTeam, standings, season, round, categoryTeams, marketNegotiations, lastTopics = [], circuitFlag = null, rivalTeams = [], categoryKey = null }) {
  // (los cedidos a otro equipo no están: no se pregunta por ellos)
  const riders = (playerTeam?.riders || []).filter((r) => !r.onLoan && !(r.injury?.gpRemaining > 0 && r.injury?.sidelined));
  // "el Mundial" solo donde lo es
  const world = !categoryKey || isWorldChampionship(categoryKey);
  if (!riders.length) return [];
  const sits = Object.fromEntries(riders.map((r) => [r.id, riderSituation(r, standings)]));
  const cands = [];
  const add = (c) => cands.push(c);

  riders.forEach((r) => {
    const s = sits[r.id];
    const n = firstName(r);
    const one = [r];
    const pos = standingsPosition(r, standings);
    const bet = betFor(r);

    if (s.crashedLast) add({
      topic: `crash:${r.id}`, priority: 3, riderIds: [r.id],
      text: pickOne([
        tx("{0} se fue al suelo en la última carrera. ¿Le preocupa?", n),
        tx("Otra caída de {0}. ¿Está arriesgando demasiado?", n),
        tx("¿Qué le dijo a {0} después de su caída?", n),
      ]),
      answers: [
        ans("protect", tx("Son cosas de las carreras: quien no arriesga no gana"), "protect", one, sits),
        ans("candid", tx("Fue un error suyo y lo sabe; tiene que aprender de ello"), "candid", one, sits),
        ans("deflect", tx("Lo hemos analizado dentro y queda dentro"), "deflect", one, sits),
      ],
    });

    if (s.verdict === "below") add({
      topic: `below:${r.id}`, priority: 3, riderIds: [r.id],
      text: pickOne([
        world ? tx("{0} es {1}º en el Mundial, lejos de lo que se esperaba. ¿Sigue confiando en él?", n, pos) : tx("{0} es {1}º en el campeonato, lejos de lo que se esperaba. ¿Sigue confiando en él?", n, pos),
        tx("Se habla de que {0} no está rindiendo. ¿Le preocupa su temporada?", n),
        tx("¿Qué le falta a {0} para estar donde se esperaba?", n),
      ]),
      answers: [
        ans("protect", tx("Tiene todo nuestro apoyo; los resultados llegarán"), "protect", one, sits),
        ans("challenge", tx("Sabe que puede dar mucho más, y se lo vamos a pedir"), "challenge", one, sits),
        ans("candid", tx("Tenemos que mejorar todos, él también"), "candid", one, sits),
      ],
    });
    else if (s.flying) add({
      topic: `flying:${r.id}`, priority: 2, riderIds: [r.id],
      text: pickOne([
        tx("{0} está rindiendo por encima de lo esperado. ¿Hasta dónde puede llegar?", n),
        tx("{0} está sorprendiendo a todos. ¿Esperaba este nivel?", n),
      ]),
      answers: [
        ans("bet", bet.label, "hype", one, sits, { bet: { target: bet.target, riderIds: [r.id] } }),
        ans("humble", tx("Que disfrute; no le vamos a meter presión"), "humble", one, sits),
        ans("challenge", tx("Está bien, pero aún no ha hecho nada"), "challenge", one, sits),
      ],
    });

    if (pos > 0 && pos <= 3 && round >= 6) add({
      topic: `title:${r.id}`, priority: 3, riderIds: [r.id],
      text: pickOne([
        world ? tx("{0} es {1}º en el Mundial. ¿Puede ser campeón?", n, pos) : tx("{0} es {1}º en el campeonato. ¿Puede ser campeón?", n, pos),
        tx("¿Habla ya de título con {0}?", n),
      ]),
      answers: [
        ans("hype", tx("Por supuesto: vamos a por el título"), "hype", one, sits),
        ans("humble", tx("Queda mucho; carrera a carrera"), "humble", one, sits),
        ans("deflect", tx("De eso hablaremos al final del año"), "deflect", one, sits),
      ],
    });

    const negotiating = (marketNegotiations || []).some((ng) => ng.riderId === r.id && ng.fromTeamId === "player" && ng.kind !== "renewal"
      && !["failed", "withdrawn", "applied"].includes(ng.status));
    if ((r.contractYears ?? 0) <= 1 && !r.releasedAtSeasonEnd && !r.retiring && (negotiating || round >= 4)) add({
      topic: `future:${r.id}`, priority: negotiating ? 3 : 2, riderIds: [r.id],
      text: negotiating
        ? pickOne([tx("Se dice que {0} negocia con otros equipos. ¿Seguirá con vosotros?", n), tx("¿Le preocupa que otros equipos llamen a {0}?", n)])
        : pickOne([tx("{0} acaba contrato este año. ¿Seguirá con vosotros?", n), tx("¿Cuándo se sentarán a hablar de la renovación de {0}?", n)]),
      answers: [
        ans("protect", tx("Queremos que siga, y él lo sabe"), "protect", one, sits),
        ans("challenge", tx("Su continuidad depende de lo que haga en pista"), "challenge", one, sits),
        ans("deflect", tx("Eso se habla en privado, no aquí"), "deflect", one, sits),
      ],
    });

    if (circuitFlag && r.nat === circuitFlag) add({
      topic: `home:${r.id}`, priority: 2, riderIds: [r.id],
      text: pickOne([
        tx("{0} corre en casa este fin de semana. ¿Presión o motivación?", n),
        tx("Toda la afición espera a {0} en su Gran Premio. ¿Qué le pide?", n),
      ]),
      answers: [
        ans("bet", tx("En casa siempre da un extra: {0}", bet.label.toLowerCase()), "hype", one, sits, { bet: { target: bet.target, riderIds: [r.id] } }),
        ans("protect", tx("Que lo disfrute; nadie le va a exigir nada especial"), "protect", one, sits),
        ans("humble", tx("Es una carrera más del calendario"), "humble", one, sits),
      ],
    });

    if (r.injury?.gpRemaining > 0 && !r.injury.sidelined) add({
      topic: `injury:${r.id}`, priority: 3, riderIds: [r.id],
      text: pickOne([
        tx("{0} corre tocado. ¿No es un riesgo?", n),
        tx("¿En qué estado llega {0} tras su lesión?", n),
      ]),
      answers: [
        ans("protect", tx("Lo importante es que se recupere; el resultado es lo de menos"), "protect", one, sits),
        ans("challenge", tx("Si está en la moto, es para luchar"), "challenge", one, sits),
        ans("candid", tx("No está al cien por cien, y no lo vamos a ocultar"), "candid", one, sits),
      ],
    });

    const rookie = (r.age ?? 30) <= 21 || ((r.history || []).filter((h) => h.role !== "probador").length === 0 && round >= 1);
    if (rookie) add({
      topic: `rookie:${r.id}`, priority: 1, riderIds: [r.id],
      text: pickOne([
        tx("¿Cómo ve la adaptación de {0}?", n),
        tx("{0} es nuevo aquí. ¿Qué se le puede pedir?", n),
      ]),
      answers: [
        ans("protect", tx("Necesita tiempo, y se lo vamos a dar"), "protect", one, sits),
        ans("bet", bet.label, "hype", one, sits, { bet: { target: bet.target, riderIds: [r.id] } }),
        ans("candid", tx("Le queda mucho por aprender"), "candid", one, sits),
      ],
    });
  });

  if (riders.length >= 2 && round >= 2) {
    const [a, b] = [...riders].sort((x, y) => (standings?.[y.id]?.points || 0) - (standings?.[x.id]?.points || 0));
    const gap = (standings?.[a.id]?.points || 0) - (standings?.[b.id]?.points || 0);
    const promised = riders.find((r) => (r.promises || []).some((pr) => pr.kind === "first_rider" && pr.status === "open"));
    const both = [a, b];
    const refA = {
      key: "ref_a", label: tx("Ahora mismo, {0} es nuestra referencia", firstName(a)), tone: "hype",
      effects: [toneEffect(a, "hype", sits[a.id]), { ...toneEffect(b, "challenge", sits[b.id]), delta: toneEffect(b, "challenge", sits[b.id]).delta - 3 }],
    };
    if (promised && promised.id === b.id) refA.effects = refA.effects.map((e) => (e.riderId === b.id ? { ...e, delta: e.delta - 4, trust: e.trust - 0.2, breaksPromise: "first_rider" } : e));
    add({
      topic: "teammates", priority: gap <= 20 ? 2 : 1, riderIds: [a.id, b.id],
      text: gap <= 20
        ? pickOne([tx("{0} y {1} están muy igualados. ¿Hay un primer piloto en el equipo?", firstName(a), firstName(b)), tx("¿Hay tensión entre {0} y {1}?", firstName(a), firstName(b))])
        : world ? tx("{0} va por delante de {1} en el Mundial. ¿Es ya el primer piloto del equipo?", firstName(a), firstName(b)) : tx("{0} va por delante de {1} en el campeonato. ¿Es ya el primer piloto del equipo?", firstName(a), firstName(b)),
      answers: [
        ans("equal", tx("Los dos tienen las mismas opciones"), "protect", both, sits),
        refA,
        ans("track", tx("Que se lo ganen en la pista"), "challenge", both, sits),
      ],
    });
  }

  if (categoryTeams?.length) {
    const { rank, field } = bikeRankOf(playerTeam, categoryTeams);
    if (rank > Math.ceil(field / 2) && Math.random() < 0.5) add({
      topic: "bike", priority: 1, riderIds: riders.map((r) => r.id),
      text: pickOne([
        tx("Vuestra moto está lejos de las mejores ({0}ª de {1}). ¿Qué les dice a sus pilotos?", rank, field),
        tx("Vuestros pilotos se quejan de la moto. ¿Tienen razón?"),
      ]),
      answers: [
        ans("protect", tx("Tienen razón: la culpa no es suya"), "protect", riders, sits),
        ans("challenge", tx("Hay que sacarle el máximo a lo que tenemos"), "challenge", riders, sits),
        ans("candid", tx("No estamos donde queremos, y trabajamos en ello"), "candid", riders, sits),
      ],
    });
  }

  if ((rivalTeams || []).length && round >= 1 && Math.random() < 0.35) {
    const r = pickOne(riders);
    const rival = pickOne(rivalTeams);
    add({
      topic: `rival:${r.id}`, priority: 1, riderIds: [r.id],
      text: tx("El jefe de {0} dice que {1} está sobrevalorado. ¿Qué responde?", rival.name, firstName(r)),
      answers: [
        ans("protect", tx("Que se preocupe de su equipo; {0} no necesita que nadie le defienda", firstName(r)), "protect", [r], sits),
        ans("challenge", tx("La mejor respuesta la tiene que dar él en la pista"), "challenge", [r], sits),
        ans("deflect", tx("No voy a entrar en eso"), "deflect", [r], sits),
      ],
    });
  }

  const lead = [...riders].sort((x, y) => (standings?.[y.id]?.points || 0) - (standings?.[x.id]?.points || 0))[0];
  const leadBet = betFor(lead);
  add({
    topic: "goals", priority: 0, riderIds: riders.map((r) => r.id),
    text: pickOne([
      tx("¿Qué objetivo se marca el equipo para este Gran Premio?"),
      tx("¿Con qué sensaciones llega el equipo a este fin de semana?"),
    ]),
    answers: [
      ans("bet", tx("{0}: {1}", firstName(lead), leadBet.label.toLowerCase()), "hype", riders, sits, { bet: { target: leadBet.target, riderIds: [lead.id] } }),
      ans("humble", tx("Sumar todo lo posible y salir de aquí sin errores"), "humble", riders, sits),
      ans("candid", tx("Tenemos cosas que mejorar; a eso venimos"), "candid", riders, sits),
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
  // Nunca menos de dos: si hace falta, vuelve algo de la semana pasada
  [...scored, ...cands].forEach((c) => { if (out.length < 2 && !out.includes(c)) out.push(c); });
  return out.map((c, i) => ({ ...c, id: `q${i}`, answers: shuffle(c.answers) }));
}

/* Las respuestas no siempre en el mismo orden: el orden no da pistas. */
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/**
 * Apuestas en público (respuestas con `bet`): se juzgan con el resultado
 * de la carrera larga de este GP. Cumplida: sube la moral del aludido y
 * del equipo; fallida: le pesa a él y queda en evidencia.
 */
export function judgePressBets(team, bets, results, { season, round }) {
  const notes = [];
  const due = (bets || []).filter((b) => b.season === season && b.round === round);
  if (!due.length) return { team, notes, remaining: (bets || []).filter((b) => b.season === season && b.round > round) };
  let riders = team.riders;
  due.forEach((b) => {
    b.riderIds.forEach((id) => {
      const res = (results || []).find((x) => x.id === id);
      const met = betMet(b.target, res);
      riders = riders.map((r) => (r.id === id ? nudgeMorale(r, met ? 5 : -5, met ? 0.05 : -0.05) : r));
      const name = riders.find((r) => r.id === id)?.name ?? "";
      notes.push(met
        ? tx("Lo dijiste en rueda de prensa y {0} cumplió: «{1}».", name, b.label)
        : tx("Lo dijiste en rueda de prensa, pero {0} no lo logró: «{1}». Le pesa.", name, b.label));
    });
  });
  return { team: { ...team, riders }, notes, remaining: [] };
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
      // La comunicación del mánager matiza cómo sienta cada respuesta
      const delta = scaleMoraleDelta(e.delta, team.managerAttrs, "comunicacion");
      let next = nudgeMorale(r, delta, e.trust);
      if (e.breaksPromise) next = { ...next, promises: (next.promises || []).map((pr) => (pr.kind === e.breaksPromise && pr.status === "open" ? { ...pr, status: "broken" } : pr)) };
      byId[r.id] = next;
      reactions.push({ questionId: q.id, riderId: r.id, riderName: r.name, delta, reaction: e.breaksPromise ? "promise_broken" : e.reaction });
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

/* ------------------------------------------------------------------ */
/* Renegociar un contrato mal pagado                                   */
/* ------------------------------------------------------------------ */

/* Antes un piloto atado a un contrato largo con un sueldo muy por debajo
   de lo que vale (una promesa que ha explotado) nunca pedía nada. Ahora,
   tras cada GP: si cobra menos del 60 % de su sueldo justo y le queda más
   de una temporada, pide renegociar; mientras no se le mejore (renovación
   desde su ficha), cada GP pierde moral y confianza en el equipo. Con la
   moral baja rinde menos, los rivales van más a por él y su equipo lo
   suelta más barato. */
const RAISE_MORALE_HIT = -3;
const RAISE_TRUST_HIT = -0.04;

export function tickRaiseRequests(team, scale, { season, round }) {
  const notes = [];
  const riders = (team?.riders || []).map((r) => {
    const ask = underpaidRaiseAsk(r, scale);
    if (!ask) {
      if (!r.raiseRequest) return r;
      const { raiseRequest, ...rest } = r;
      if ((r.contractYears ?? 0) >= 2) notes.push({ riderId: photoIdFor(r), text: tx("{0} da por buena la mejora de su contrato.", r.name) });
      return rest;
    }
    if (!r.raiseRequest) {
      notes.push({ riderId: photoIdFor(r), text: tx("{0} pide renegociar su contrato: cobra €{1} y cree que vale al menos €{2}. Si no se lo mejoras (renovación desde su ficha), su moral irá a menos.", r.name, Math.round(r.salary || 0).toLocaleString(), ask.toLocaleString()) });
      return { ...r, raiseRequest: { ask, season, round } };
    }
    const kept = { ...r, raiseRequest: { ...r.raiseRequest, ask } };
    return nudgeMorale(kept, RAISE_MORALE_HIT, RAISE_TRUST_HIT);
  });
  return { team: { ...team, riders }, notes };
}
