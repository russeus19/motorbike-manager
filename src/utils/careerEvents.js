/* ---------------------------------------------------------------------
   Eventos de decisión del Modo Carrera

   De vez en cuando, tras un GP, surge una situación que hay que
   resolver: pilotos, patrocinadores, directiva y dinero, personal y
   prensa. Cada opción tiene consecuencias concretas (moral, dinero,
   confianza de la directiva, reputación, contratos del personal) y
   algunas dependen de un atributo del mánager (probabilidad de salir
   bien). Unas cuantas abren un reto: conseguir algo en las próximas
   carreras a cambio de un premio o una penalización.

   Un evento:  { id, type, title, text, options: [{ key, label, hint,
                 check?: { attr }, outcome | success+fail }] }
   Un outcome: { text, budget, confidence, reputation,
                 morale: [{ riderId, delta }], release: riderId,
                 staffRaise: { memberId, pct }, staffLeaves: memberId,
                 challenge: {...} }
   --------------------------------------------------------------------- */

import { clamp, pick } from "./random.js";
import { roleLabel, staffMembersOf, staffOverall } from "./staff.js";
import { tx } from "../i18n/index.js";

const EVENT_CHANCE = 0.28;
const MIN_GAP_ROUNDS = 2;

/** Probabilidad de que salga bien una opción que depende de un atributo (0–99). */
export function checkChance(attrs, attr) {
  const v = attrs?.[attr] ?? 50;
  return clamp(0.35 + v / 150, 0.25, 0.95);
}

const eur = (n) => `€${Math.round(n).toLocaleString()}`;
const money = (base, scale) => Math.round((base * scale) / 1000) * 1000;

function sponsorName(team) {
  return team?.sponsors?.main?.name || tx("Tu patrocinador principal");
}

function ridersByStanding(team, standings) {
  return [...(team?.riders || [])].sort((a, b) => (standings?.[b.id]?.points || 0) - (standings?.[a.id]?.points || 0));
}

/* ---------------- Catálogo ---------------- */

const EVENTS = [
  /* ---- Pilotos ---- */
  {
    id: "rider_protagonismo", type: "pilotos",
    when: (c) => c.riders.length === 2,
    build: (c) => {
      const [a, b] = c.riders;
      return {
        title: tx("Lucha por ser el número uno"),
        text: tx("{0} pide el mismo trato que {1}: quiere prioridad en las mejoras y en la estrategia.", b.name, a.name),
        options: [
          { key: "igualdad", label: tx("Trato idéntico para los dos"), outcome: { text: tx("{0} se siente valorado; a {1} no le hace gracia.", b.name, a.name), morale: [{ riderId: b.id, delta: 6 }, { riderId: a.id, delta: -4 }] } },
          { key: "jerarquia", label: tx("La jerarquía no se toca"), outcome: { text: tx("{0} se queda de segundo, y no le gusta.", b.name), morale: [{ riderId: b.id, delta: -7 }, { riderId: a.id, delta: 3 }] } },
          { key: "reunion", label: tx("Reunión con los dos"), check: { attr: "liderazgo" },
            success: { text: tx("La reunión sale bien: los dos salen más unidos."), morale: [{ riderId: a.id, delta: 4 }, { riderId: b.id, delta: 4 }] },
            fail: { text: tx("La reunión acaba en discusión."), morale: [{ riderId: a.id, delta: -3 }, { riderId: b.id, delta: -3 }] } },
        ],
      };
    },
  },
  {
    id: "rider_salida", type: "pilotos",
    when: (c) => c.riders.some((r) => (r.morale ?? r.moraleState?.score ?? 50) < 45 && !r.releasedAtSeasonEnd && !r.retiring && (r.contractYears ?? 1) > 1),
    build: (c) => {
      const r = c.riders.find((x) => (x.morale ?? x.moraleState?.score ?? 50) < 45 && !x.releasedAtSeasonEnd && !x.retiring && (x.contractYears ?? 1) > 1);
      return {
        title: tx("Un piloto quiere irse"),
        text: tx("{0} está descontento y su representante habla de salir a final de año aunque tenga contrato.", r.name),
        options: [
          { key: "convencer", label: tx("Convencerle de que se quede"), check: { attr: "liderazgo" },
            success: { text: tx("{0} se compromete con el proyecto.", r.name), morale: [{ riderId: r.id, delta: 9 }] },
            fail: { text: tx("{0} no se cree tus promesas.", r.name), morale: [{ riderId: r.id, delta: -4 }] } },
          { key: "dejar", label: tx("Dejarle marchar a final de temporada"), outcome: { text: tx("{0} se irá al acabar la temporada.", r.name), release: r.id, morale: [{ riderId: r.id, delta: 4 }] } },
          { key: "contrato", label: tx("Recordarle que tiene contrato"), outcome: { text: tx("{0} se queda, pero de mala gana. La directiva aprueba la firmeza.", r.name), morale: [{ riderId: r.id, delta: -6 }], confidence: 2 } },
        ],
      };
    },
  },
  {
    id: "rider_choque", type: "pilotos",
    when: (c) => c.riders.length === 2 && c.round >= 2,
    build: (c) => {
      const [a, b] = [...c.riders].sort(() => Math.random() - 0.5);
      return {
        title: tx("Choque entre compañeros"),
        text: tx("Toque entre {0} y {1} en la última carrera. Cada uno culpa al otro.", a.name, b.name),
        options: [
          { key: "a", label: tx("Dar la razón a {0}", a.name), outcome: { text: tx("{0} se siente respaldado; {1}, traicionado.", a.name, b.name), morale: [{ riderId: a.id, delta: 5 }, { riderId: b.id, delta: -7 }] } },
          { key: "b", label: tx("Dar la razón a {0}", b.name), outcome: { text: tx("{0} se siente respaldado; {1}, traicionado.", b.name, a.name), morale: [{ riderId: b.id, delta: 5 }, { riderId: a.id, delta: -7 }] } },
          { key: "ambos", label: tx("Sancionar a los dos"), outcome: { text: tx("Ninguno de los dos está contento, pero la directiva aplaude la mano dura."), morale: [{ riderId: a.id, delta: -3 }, { riderId: b.id, delta: -3 }], confidence: 3 } },
        ],
      };
    },
  },
  {
    id: "rider_fiesta", type: "pilotos",
    when: (c) => c.riders.length > 0,
    build: (c) => {
      const r = pick(c.riders);
      return {
        title: tx("Fotos comprometidas"),
        text: tx("Circulan fotos de {0} de fiesta la víspera del GP.", r.name),
        options: [
          { key: "multa", label: tx("Ponerle una multa"), outcome: { text: tx("{0} paga la multa a regañadientes.", r.name), morale: [{ riderId: r.id, delta: -5 }], budget: money(15000, c.scale), confidence: 1 } },
          { key: "privado", label: tx("Hablarlo en privado"), check: { attr: "liderazgo" },
            success: { text: tx("{0} entiende el mensaje y promete centrarse.", r.name), morale: [{ riderId: r.id, delta: 3 }] },
            fail: { text: tx("La charla no sirve de mucho y la historia sigue en los medios."), morale: [{ riderId: r.id, delta: -2 }], reputation: -1 } },
          { key: "nada", label: tx("Quitarle importancia"), outcome: { text: tx("{0} lo agradece; en el paddock se comenta tu permisividad.", r.name), morale: [{ riderId: r.id, delta: 2 }], reputation: -1 } },
        ],
      };
    },
  },

  /* ---- Patrocinadores ---- */
  {
    id: "sponsor_reto", type: "patrocinadores",
    when: (c) => c.racesLeft >= 4,
    build: (c) => {
      const s = sponsorName(c.team);
      const podiumRealistic = c.expected <= Math.ceil(c.n * 0.4);
      const reward = money(podiumRealistic ? 120000 : 80000, c.scale);
      const target = podiumRealistic ? 1 : Math.max(4, Math.round(c.pointsPerRace * 3 * 1.25));
      const challenge = podiumRealistic
        ? { kind: "podio", target: 1, races: 3, label: tx("Un podio en 3 carreras ({0})", s), reward: { budget: reward }, penalty: { budget: -Math.round(reward / 3) } }
        : { kind: "puntos", target, races: 3, label: tx("{0} puntos en 3 carreras ({1})", target, s), reward: { budget: reward }, penalty: { budget: -Math.round(reward / 3) } };
      return {
        title: tx("Un reto del patrocinador"),
        text: podiumRealistic
          ? tx("{0} ofrece {1} si conseguís un podio en las próximas 3 carreras. Si no, recortará {2}.", s, eur(reward), eur(reward / 3))
          : tx("{0} ofrece {1} si sumáis {2} puntos en las próximas 3 carreras. Si no, recortará {3}.", s, eur(reward), target, eur(reward / 3)),
        options: [
          { key: "aceptar", label: tx("Aceptar el reto"), outcome: { text: tx("Reto aceptado."), challenge } },
          { key: "rechazar", label: tx("Rechazarlo"), outcome: { text: tx("{0} lo entiende, aunque esperaba más ambición.", s) } },
        ],
      };
    },
  },
  {
    id: "sponsor_acto", type: "patrocinadores",
    when: (c) => c.riders.length === 2,
    build: (c) => {
      const s = sponsorName(c.team);
      const pay = money(40000, c.scale);
      const [a, b] = c.riders;
      return {
        title: tx("Acto promocional"),
        text: tx("{0} quiere a tus pilotos en un acto promocional entre semana. Paga {1}.", s, eur(pay)),
        options: [
          { key: "los_dos", label: tx("Mandar a los dos"), outcome: { text: tx("Buen acto, pero los pilotos llegan cansados al GP."), budget: pay, morale: [{ riderId: a.id, delta: -2 }, { riderId: b.id, delta: -2 }] } },
          { key: "uno", label: tx("Mandar solo a {0}", b.name), outcome: { text: tx("{0} cumple; el patrocinador paga la mitad.", s), budget: Math.round(pay / 2), morale: [{ riderId: b.id, delta: -2 }] } },
          { key: "no", label: tx("Rechazarlo"), outcome: { text: tx("{0} toma nota. A la directiva no le gusta perder ese dinero.", s), confidence: -2 } },
        ],
      };
    },
  },
  {
    id: "sponsor_amenaza", type: "patrocinadores",
    when: (c) => c.mainState === "fail" && c.progress > 0.3 && c.racesLeft >= 4,
    build: (c) => {
      const s = sponsorName(c.team);
      const cut = money(90000, c.scale);
      const target = Math.max(4, Math.round(c.pointsPerRace * 3 * 1.3));
      return {
        title: tx("El patrocinador amenaza"),
        text: tx("{0} no está contento con los resultados y amenaza con recortar {1}.", s, eur(cut)),
        options: [
          { key: "prometer", label: tx("Prometer resultados"), outcome: { text: tx("Te comprometes a mejorar."), challenge: { kind: "puntos", target, races: 3, label: tx("{0} puntos en 3 carreras ({1})", target, s), reward: { confidence: 3 }, penalty: { budget: -cut, reputation: -1 } } } },
          { key: "aceptar", label: tx("Aceptar un recorte menor"), outcome: { text: tx("Acuerdas un recorte de {0}.", eur(cut / 2)), budget: -Math.round(cut / 2) } },
          { key: "negociar", label: tx("Negociar"), check: { attr: "negociacion" },
            success: { text: tx("Convences a {0}: no habrá recorte.", s) },
            fail: { text: tx("La negociación sale mal: {0} recorta {1}.", s, eur(cut / 2)), budget: -Math.round(cut / 2), reputation: -1 } },
        ],
      };
    },
  },

  /* ---- Directiva y dinero ---- */
  {
    id: "board_recorte", type: "directiva",
    when: (c) => c.budget > money(400000, c.scale),
    build: (c) => {
      const cut = money(150000, c.scale);
      return {
        title: tx("La directiva pide recortes"),
        text: tx("Los dueños del equipo quieren recortar {0} del presupuesto de esta temporada.", eur(cut)),
        options: [
          { key: "aceptar", label: tx("Aceptar el recorte"), outcome: { text: tx("La directiva agradece tu disposición."), budget: -cut, confidence: 5 } },
          { key: "negociar", label: tx("Negociar"), check: { attr: "negociacion" },
            success: { text: tx("Lo dejas en la mitad, {0}.", eur(cut / 2)), budget: -Math.round(cut / 2), confidence: 2 },
            fail: { text: tx("No hay manera: recorte completo y la directiva, molesta."), budget: -cut, confidence: -3 } },
          { key: "negarse", label: tx("Negarte"), outcome: { text: tx("Mantienes el presupuesto, pero la directiva no lo olvida."), confidence: -8 } },
        ],
      };
    },
  },
  {
    id: "board_inversion", type: "directiva",
    when: (c) => c.progress < 0.6 && c.racesLeft >= 6,
    build: (c) => {
      const inv = money(200000, c.scale);
      const target = Math.max(6, Math.round(c.pointsPerRace * 5 * 1.3));
      return {
        title: tx("Un inversor llama a la puerta"),
        text: tx("Un inversor ofrece {0} ahora si el equipo suma {1} puntos en las próximas 5 carreras.", eur(inv), target),
        options: [
          { key: "aceptar", label: tx("Aceptar la inversión"), outcome: { text: tx("Dinero en caja; ahora toca cumplir."), budget: inv, challenge: { kind: "puntos", target, races: 5, label: tx("{0} puntos en 5 carreras (inversor)", target), reward: { confidence: 4, reputation: 1 }, penalty: { confidence: -10 } } } },
          { key: "rechazar", label: tx("Rechazarla"), outcome: { text: tx("Prefieres no comprometer al equipo.") } },
        ],
      };
    },
  },
  {
    id: "venta_datos", type: "directiva",
    when: (c) => c.rivals.length > 0,
    build: (c) => {
      const rival = pick(c.rivals);
      const pay = money(90000, c.scale);
      return {
        title: tx("Oferta por vuestros datos"),
        text: tx("{0} ofrece {1} por la telemetría de vuestra moto de la temporada pasada.", rival.name, eur(pay)),
        options: [
          { key: "vender", label: tx("Vender los datos"), outcome: { text: tx("Ingresas {0}; en el paddock se habla del trato.", eur(pay)), budget: pay, reputation: -1 } },
          { key: "no", label: tx("Rechazar la oferta"), outcome: { text: tx("La directiva valora que protejas el trabajo del equipo."), confidence: 2 } },
        ],
      };
    },
  },

  /* ---- Personal y prensa ---- */
  {
    id: "staff_aumento", type: "personal",
    when: (c) => c.staff.some((m) => staffOverall(m) >= 60 && (m.contractYears ?? 0) >= 2),
    build: (c) => {
      const m = pick(c.staff.filter((x) => staffOverall(x) >= 60 && (x.contractYears ?? 0) >= 2));
      return {
        title: tx("Petición de aumento"),
        text: tx("{0} ({1}) pide una subida de sueldo: dice que tiene ofertas.", m.name, roleLabel(m.role)),
        options: [
          { key: "aceptar", label: tx("Subirle un 15 %"), outcome: { text: tx("{0} se queda contento.", m.name), staffRaise: { memberId: m.id, pct: 15 } } },
          { key: "negociar", label: tx("Negociar"), check: { attr: "negociacion" },
            success: { text: tx("{0} acepta un 7 %.", m.name), staffRaise: { memberId: m.id, pct: 7 } },
            fail: { text: tx("{0} no acepta y se irá al acabar esta temporada.", m.name), staffLeaves: m.id } },
          { key: "no", label: tx("Negarte"), outcome: { text: tx("{0} se irá al acabar esta temporada.", m.name), staffLeaves: m.id } },
        ],
      };
    },
  },
  {
    id: "prensa_polemica", type: "prensa",
    when: (c) => c.confidence < 55,
    build: () => ({
      title: tx("Tu puesto, en los titulares"),
      text: tx("Un periódico asegura que la directiva ya busca a tu sustituto."),
      options: [
        { key: "desmentir", label: tx("Desmentirlo en público"), check: { attr: "comunicacion" },
          success: { text: tx("Tu respuesta convence y calma las aguas."), confidence: 3 },
          fail: { text: tx("El desmentido suena forzado y alimenta la polémica."), reputation: -1, confidence: -2 } },
        { key: "nada", label: tx("No hacer comentarios"), outcome: { text: tx("La noticia se apaga sola en unos días.") } },
        { key: "atacar", label: tx("Cargar contra la prensa"), outcome: { text: tx("Los pilotos cierran filas contigo, pero tu imagen se resiente."), reputation: -2, moraleAll: 3 } },
      ],
    }),
  },
  {
    id: "prensa_entrevista", type: "prensa",
    when: () => true,
    build: () => ({
      title: tx("Entrevista en exclusiva"),
      text: tx("Una televisión te ofrece una entrevista larga en horario de máxima audiencia."),
      options: [
        { key: "aceptar", label: tx("Aceptar"), check: { attr: "comunicacion" },
          success: { text: tx("La entrevista es un éxito: el paddock habla bien de ti."), reputation: 2 },
          fail: { text: tx("Un par de frases desafortunadas te dejan en mal lugar."), reputation: -1, confidence: -2 } },
        { key: "declinar", label: tx("Declinar"), outcome: { text: tx("Prefieres centrarte en el trabajo.") } },
      ],
    }),
  },
  {
    id: "filtracion", type: "prensa",
    when: () => true,
    build: (c) => {
      const cost = money(25000, c.scale);
      return {
        title: tx("Filtración interna"),
        text: tx("Un informe interno del equipo aparece publicado en la prensa."),
        options: [
          { key: "investigar", label: tx("Investigar la filtración ({0})", eur(cost)), outcome: { text: tx("Se cierra la fuga; la directiva aprecia la reacción."), budget: -cost, confidence: 2 } },
          { key: "ignorar", label: tx("Quitarle importancia"), outcome: { text: tx("La directiva cree que te lo tomas a la ligera."), confidence: -2 } },
        ],
      };
    },
  },
];

export function eventTypeLabel(type) {
  return { pilotos: tx("Pilotos"), patrocinadores: tx("Patrocinadores"), directiva: tx("Directiva"), personal: tx("Personal"), prensa: tx("Prensa") }[type] || type;
}

/**
 * ¿Surge un evento tras este GP? ctx: { team, rivals, standings, scale,
 * round, progress, racesLeft, budget, confidence, expected, n, mainState,
 * pointsPerRace }. Devuelve el evento o null.
 */
export function rollCareerEvent(career, ctx) {
  if (!career || career.status !== "employed" || career.pendingEvent) return null;
  if (ctx.round < 2 || ctx.racesLeft < 1) return null;
  if (career.lastEventRound != null && career.lastEventSeason === ctx.season && ctx.round - career.lastEventRound < MIN_GAP_ROUNDS) return null;
  if (Math.random() >= EVENT_CHANCE) return null;
  const c = {
    ...ctx,
    riders: ridersByStanding(ctx.team, ctx.standings).filter((r) => !r.injury?.sidelined),
    staff: staffMembersOf(ctx.team).filter((m) => m.role !== "scout"),
  };
  const recent = new Set(career.recentEvents || []);
  const pool = EVENTS.filter((e) => !recent.has(e.id) && e.when(c));
  if (!pool.length) return null;
  const e = pick(pool);
  return { id: e.id, type: e.type, season: ctx.season, round: ctx.round, ...e.build(c) };
}

/** Resuelve la opción elegida: el outcome concreto (con la tirada del atributo si la hay). */
export function resolveEventOption(event, optionKey, attrs) {
  const o = event?.options?.find((x) => x.key === optionKey);
  if (!o) return null;
  if (o.check) {
    const ok = Math.random() < checkChance(attrs, o.check.attr);
    return { ...(ok ? o.success : o.fail), checked: o.check.attr, ok };
  }
  return o.outcome;
}

/* ---------------- Retos ---------------- */

/** Crea un reto a partir de lo que pide el evento, con la foto de partida. */
export function startChallenge(spec, { round, points, podiums, endRound, season }) {
  return { ...spec, id: `ch-${season}-${round}-${Math.random().toString(36).slice(2, 6)}`, season, startRound: round, endRound, startPoints: points, startPodiums: podiums };
}

/** Tras cada GP: los retos que vencen. Devuelve { remaining, results: [{ challenge, ok, effects }] }. */
export function evaluateChallenges(challenges, { round, points, podiums, season }) {
  const remaining = [];
  const results = [];
  (challenges || []).forEach((ch) => {
    if (ch.season !== season) return; // los de otra temporada caducan
    const got = ch.kind === "podio" ? podiums - ch.startPodiums : points - ch.startPoints;
    if (got >= ch.target) results.push({ challenge: ch, ok: true, effects: ch.reward || {} });
    else if (round >= ch.endRound) results.push({ challenge: ch, ok: false, effects: ch.penalty || {} });
    else remaining.push(ch);
  });
  return { remaining, results };
}
