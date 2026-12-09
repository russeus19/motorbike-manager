import { tx } from "../i18n/index.js";

/*
 * Concesiones de MotoGP (sistema real desde 2024): cada marca tiene un
 * rango según el porcentaje de puntos de constructores que ha logrado
 * frente al máximo posible (en cada carrera cuenta su mejor piloto):
 *   - A: 85 % o más · B: 60-85 % · C: 35-60 % · D: menos del 35 %.
 * Cuanto peor le va, más le deja hacer el reglamento:
 *   - A: sin wildcards, menos neumáticos de test (170).
 *   - B: 3 wildcards (190 neumáticos).
 *   - C: 6 wildcards (220 neumáticos).
 *   - D: 6 wildcards, test con sus pilotos titulares en cualquier
 *     circuito (260 neumáticos), motor sin congelar durante el año y dos
 *     actualizaciones aerodinámicas en vez de una.
 * Los rangos se revisan a mitad de temporada y al acabarla, con los
 * puntos de los últimos 12 meses (22 GP). Rangos de partida, los reales
 * de 2026: Ducati A; Aprilia, KTM y Honda C; Yamaha D. Para 2027 llega
 * el reglamento nuevo y todas las marcas empiezan en B (como en la
 * realidad); a partir de ahí el sistema sigue igual.
 * Fuentes: motogp.com (nov. 2023) y Autosport (julio 2026).
 */

export const CONCESSION_RULES = {
  A: { wildcards: 0, aeroUpdates: 1, freeEngine: false, testSpeed: 0.85, raceRiderTests: false, tyres: 170 },
  B: { wildcards: 3, aeroUpdates: 1, freeEngine: false, testSpeed: 1, raceRiderTests: false, tyres: 190 },
  C: { wildcards: 6, aeroUpdates: 1, freeEngine: false, testSpeed: 1.15, raceRiderTests: false, tyres: 220 },
  D: { wildcards: 6, aeroUpdates: 2, freeEngine: true, testSpeed: 1.35, raceRiderTests: true, tyres: 260 },
};

const START_RANKS = { Ducati: "A", Aprilia: "C", KTM: "C", Honda: "C", Yamaha: "D" };
// Puntos máximos de una marca en un GP: victoria en la sprint (12) y en la carrera (25)
export const MAX_POINTS_PER_GP = 37;
const WINDOW_GPS = 22;

export function rankForShare(share) {
  if (share >= 0.85) return "A";
  if (share >= 0.6) return "B";
  if (share >= 0.35) return "C";
  return "D";
}

const isMotoGp = (team, categoryKey) => (categoryKey ?? team?.categoryKey) === "motogp";

/** Rango de concesiones de un equipo de MotoGP (null en otras categorías).
 * Una marca recién llegada a MotoGP corre siempre en D. */
export function concessionRankOf(team, categoryKey = null) {
  if (!team || !isMotoGp(team, categoryKey)) return null;
  if ((team.concessions?.seasonsLeft ?? 0) > 0) return "D";
  return team.concessionRank || START_RANKS[team.manufacturer] || "D";
}

/** Lo que le permite el reglamento a ese equipo (null fuera de MotoGP). */
export function concessionRulesFor(team, categoryKey = null) {
  const rank = concessionRankOf(team, categoryKey);
  return rank ? { rank, ...CONCESSION_RULES[rank] } : null;
}

/** Texto corto de lo que permite un rango. */
export function concessionSummary(rank) {
  const r = CONCESSION_RULES[rank];
  if (!r) return "";
  const parts = [
    r.wildcards ? tx("{0} wildcards", r.wildcards) : tx("sin wildcards"),
    r.aeroUpdates > 1 ? tx("{0} actualizaciones aerodinámicas", r.aeroUpdates) : tx("1 actualización aerodinámica"),
    r.freeEngine ? tx("motor sin congelar") : tx("motor congelado"),
    r.raceRiderTests ? tx("test con los titulares en cualquier circuito") : tx("test solo con el probador"),
    tx("{0} neumáticos de test", r.tyres),
  ];
  return parts.join(" · ");
}

function motoGpState(g) {
  if (g.category === "motogp") return { teams: [g.playerTeam, ...(g.rivalTeams || [])], standings: g.riderStandings || {}, played: true };
  const c = g.otherCategories?.motogp;
  return c ? { teams: c.teams || [], standings: c.riderStandings || {}, played: false } : null;
}

function stampRanks(g, ranks) {
  const stamp = (t) => (t && ranks[t.manufacturer] && t.concessionRank !== ranks[t.manufacturer] ? { ...t, concessionRank: ranks[t.manufacturer] } : t);
  if (g.category === "motogp") return { ...g, playerTeam: stamp(g.playerTeam), rivalTeams: (g.rivalTeams || []).map(stamp) };
  if (!g.otherCategories?.motogp) return g;
  return { ...g, otherCategories: { ...g.otherCategories, motogp: { ...g.otherCategories.motogp, teams: g.otherCategories.motogp.teams.map(stamp) } } };
}

/**
 * Después de cada GP: suma los puntos de constructores de MotoGP de ese
 * fin de semana y, a mitad y al final de la temporada, revisa los rangos.
 * Devuelve la partida actualizada; `concessionNotes` trae los avisos.
 */
export function concessionsAfterGp(g, seasonRounds = 22) {
  if (!g) return g;
  const st = motoGpState(g);
  if (!st || !st.teams.length) return g;
  const prev = g.motogpConcessions || {};
  const season = g.seasonNumber ?? 1;
  const sameSeason = prev.season === season;
  const last = sameSeason ? prev.lastStandings || {} : {};

  // Puntos de este GP de cada piloto (diferencia con lo que llevaba)
  const brandOf = {};
  st.teams.forEach((t) => {
    if (!t?.manufacturer) return;
    (t.riders || []).forEach((r) => { brandOf[r.id] = t.manufacturer; });
    Object.values(t.substitutes || {}).forEach((r) => { if (r) brandOf[r.id] = t.manufacturer; });
    if (t.testRider) brandOf[t.testRider.id] = t.manufacturer;
  });
  const gp = {};
  let any = false;
  Object.entries(st.standings).forEach(([id, s]) => {
    const delta = (s?.points || 0) - (last[id] || 0);
    if (delta <= 0) return;
    any = true;
    const brand = brandOf[id];
    if (brand) gp[brand] = Math.max(gp[brand] || 0, delta);
  });
  const lastStandings = Object.fromEntries(Object.entries(st.standings).map(([id, s]) => [id, s?.points || 0]));
  if (!any) return { ...g, motogpConcessions: { ...prev, season, lastStandings } };

  let window = [...(prev.window || []), { season, pts: gp }].slice(-WINDOW_GPS);
  const brands = [...new Set(st.teams.filter((t) => t?.tier === "Fábrica" && t.manufacturer).map((t) => t.manufacturer))];
  let ranks = { ...(prev.ranks || {}) };
  brands.forEach((b) => { if (!ranks[b]) ranks[b] = st.teams.find((t) => t.manufacturer === b && t.tier === "Fábrica")?.concessionRank || START_RANKS[b] || "D"; });
  const gpsThisSeason = window.filter((w) => w.season === season).length;
  const done = sameSeason ? [...(prev.done || [])] : [];
  const notes = [];
  let share = { ...(prev.share || {}) };

  const checkpoint = gpsThisSeason >= Math.floor(seasonRounds / 2) && !done.includes("mid") ? "mid"
    : gpsThisSeason >= seasonRounds && !done.includes("end") ? "end" : null;
  if (checkpoint) {
    done.push(checkpoint);
    if (checkpoint === "end" && season === 1) {
      // 2027: reglamento nuevo, todas en B y la cuenta empieza de cero
      brands.forEach((b) => { ranks[b] = "B"; });
      share = {};
      window = [];
      notes.push(tx("Concesiones de MotoGP: con el reglamento nuevo de 2027 todas las marcas empiezan la temporada en el rango B."));
    } else {
      const n = window.length;
      brands.forEach((b) => {
        const sum = window.reduce((s, w) => s + (w.pts[b] || 0), 0);
        const pct = n ? sum / (MAX_POINTS_PER_GP * n) : 0;
        share[b] = Math.round(pct * 1000) / 10;
        const next = rankForShare(pct);
        if (next !== ranks[b]) notes.push(tx("Concesiones de MotoGP: {0} pasa del rango {1} al {2} ({3} % de los puntos posibles). Ahora: {4}.", b, ranks[b], next, share[b], concessionSummary(next)));
        ranks[b] = next;
      });
      if (!notes.length) notes.push(tx("Concesiones de MotoGP revisadas: ninguna marca cambia de rango."));
    }
  }

  const out = stampRanks({ ...g, motogpConcessions: { season, lastStandings, window, ranks, share, done } }, ranks);
  return notes.length ? { ...out, concessionNotes: notes } : out;
}
