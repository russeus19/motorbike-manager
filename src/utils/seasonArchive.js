/**
 * A permanent, read-only snapshot of one completed season's final
 * standings across all three categories — riders, teams, and
 * constructors (teams aggregated by manufacturer). Meant to be called
 * once, right at the very start of the season transition, before any
 * roster/standings reset happens, so it captures exactly what the
 * player saw on the season-end screen.
 *
 * `categoriesData[key]` must provide `{ teams, riderStandings,
 * teamStandings }` for that category — the played category and each of
 * the two background ones all share this same shape.
 */

import { teamDisplayName } from "./teamNaming.js";
export function buildSeasonArchiveEntry(seasonNumber, categoriesData, playerContext = null) {
  const categories = {};

  Object.entries(categoriesData).forEach(([catKey, data]) => {
    const teams = data.teams || [];
    const teamById = {};
    teams.forEach((t) => { teamById[t.id] = t; });

    const ridersById = {};
    teams.forEach((t) => (t.riders || []).forEach((r) => { ridersById[r.id] = r; }));

    const riders = Object.entries(data.riderStandings || {})
      .map(([id, v]) => ({
        id, name: v.name, teamName: v.teamName, points: v.points,
        // Carreras disputadas (las filas de pilotos que empezaron el año
        // en una plantilla existen desde el principio aunque no corran)
        ...(Number.isFinite(v.starts) ? { starts: v.starts } : {}),
        age: ridersById[id]?.age ?? null,
        wins: data.riderWins?.[id] ?? 0,
        podiums: data.riderPodiums?.[id] ?? 0,
      }))
      .sort((a, b) => b.points - a.points);

    const teamRows = Object.entries(data.teamStandings || {})
      .map(([id, points]) => ({ id, name: teamById[id] ? teamDisplayName(teamById[id]) : id, manufacturer: teamById[id]?.manufacturer || null, points }))
      .sort((a, b) => b.points - a.points);

    const constructorMap = {};
    teamRows.forEach((t) => {
      const mfr = t.manufacturer || "—";
      constructorMap[mfr] = (constructorMap[mfr] || 0) + t.points;
    });
    const constructors = Object.entries(constructorMap)
      .map(([name, points]) => ({ name, points }))
      .sort((a, b) => b.points - a.points);

    categories[catKey] = { riders, teams: teamRows, constructors };
  });

  return { seasonNumber, categories, playerContext, tracksStarts: true };
}

/** Your own managerial career, season by season — built entirely from
 * the archive's own already-recorded data (no separate tracking of
 * "what did I do" needed): for each season, look up the one category
 * `playerContext` says was yours, find your own team's row in it by
 * name, and pull out your final position/points plus the two riders
 * who raced under that same team name that season. */
export function buildPlayerCareerHistory(seasonArchive) {
  return (seasonArchive || [])
    .filter((entry) => entry.playerContext)
    .map((entry) => {
      const { category, teamName } = entry.playerContext;
      const catData = entry.categories[category];
      if (!catData) return null;
      const teamPosition = catData.teams.findIndex((t) => t.name === teamName) + 1;
      const teamRow = catData.teams.find((t) => t.name === teamName);
      const riders = catData.riders
        .map((r, i) => ({ ...r, position: i + 1 }))
        .filter((r) => r.teamName === teamName);
      return {
        seasonNumber: entry.seasonNumber,
        category,
        teamName,
        teamPosition: teamPosition || null,
        teamPoints: teamRow?.points ?? 0,
        riders,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.seasonNumber - b.seasonNumber);
}

/** Follows one specific rider (by id, not name — names can repeat)
 * forward through every LATER season in the archive, across every
 * category, wherever they show up next. Lets the player click a rider
 * from their very first season's roster and see the whole rest of that
 * rider's career afterward, even long after they've left the team. */
export function findRiderLaterSeasons(seasonArchive, riderId, afterSeasonNumber) {
  const appearances = [];
  (seasonArchive || []).forEach((entry) => {
    if (entry.seasonNumber <= afterSeasonNumber) return;
    Object.entries(entry.categories).forEach(([catKey, catData]) => {
      const idx = catData.riders.findIndex((r) => r.id === riderId);
      if (idx < 0) return;
      appearances.push({
        seasonNumber: entry.seasonNumber,
        category: catKey,
        teamName: catData.riders[idx].teamName,
        position: idx + 1,
        points: catData.riders[idx].points,
      });
    });
  });
  return appearances.sort((a, b) => a.seasonNumber - b.seasonNumber);
}

/** World-wide records across every rider and team the game has ever
 * simulated — not just the player's own history. Built entirely from
 * what buildSeasonArchiveEntry already records each season transition;
 * nothing here needs its own separate tracking. Real limitation worth
 * being upfront about: a genuine "longest win streak" needs to know
 * the exact sequence of race-by-race results, not just each season's
 * final tally, so that one isn't included here — everything below only
 * uses per-season aggregates (position that season, wins that season,
 * podiums that season, age that season), which the archive already has. */
export function computeHallOfFame(seasonArchive) {
  const riderTotals = {}; // id -> { name, wins, podiums, titles, categoryTitles: Set, bestAge: {min,max} on a title }
  const teamTitles = {}; // name -> count

  (seasonArchive || []).forEach((entry) => {
    Object.entries(entry.categories).forEach(([catKey, catData]) => {
      catData.riders.forEach((r, i) => {
        const t = (riderTotals[r.id] ||= { id: r.id, name: r.name, wins: 0, podiums: 0, titles: 0, categoryTitles: {}, titleAges: [] });
        t.wins += r.wins || 0;
        t.podiums += r.podiums || 0;
        if (i === 0) {
          t.titles += 1;
          t.categoryTitles[catKey] = (t.categoryTitles[catKey] || 0) + 1;
          if (r.age != null) t.titleAges.push({ age: r.age, seasonNumber: entry.seasonNumber, category: catKey });
        }
      });
      const champTeam = catData.teams[0];
      if (champTeam) teamTitles[champTeam.name] = (teamTitles[champTeam.name] || 0) + 1;
    });
  });

  const ridersList = Object.values(riderTotals);
  const topByTitles = [...ridersList].sort((a, b) => b.titles - a.titles).filter((r) => r.titles > 0)[0] || null;
  const topByWins = [...ridersList].sort((a, b) => b.wins - a.wins).filter((r) => r.wins > 0)[0] || null;
  const topByPodiums = [...ridersList].sort((a, b) => b.podiums - a.podiums).filter((r) => r.podiums > 0)[0] || null;

  const allTitleAges = ridersList.flatMap((r) => r.titleAges.map((a) => ({ ...a, name: r.name })));
  const youngestChampion = allTitleAges.length ? allTitleAges.reduce((min, a) => (a.age < min.age ? a : min)) : null;
  const oldestChampion = allTitleAges.length ? allTitleAges.reduce((max, a) => (a.age > max.age ? a : max)) : null;

  const topTeam = Object.entries(teamTitles).sort((a, b) => b[1] - a[1])[0] || null;

  return {
    topByTitles, topByWins, topByPodiums, youngestChampion, oldestChampion,
    topTeam: topTeam ? { name: topTeam[0], titles: topTeam[1] } : null,
  };
}

/* ---------------------------------------------------------------------
 * Historial de temporadas a partir del archivo.
 *
 * El archivo guarda la clasificación final de TODAS las categorías de
 * cada temporada (cualquiera que corrió al menos un GP tiene su fila,
 * con el equipo con el que corrió). Algunos caminos dejaban a pilotos
 * sin su entrada en `rider.history` aunque sí corrieron: un sustituto
 * que volvió a su equipo de otra categoría, el sustituto del jugador
 * que pasa a la bolsa al acabar el año, etc. Esto rellena lo que falte
 * —una entrada por temporada y categoría—, así que quien corrió en dos
 * categorías el mismo año tiene las dos.
 * ------------------------------------------------------------------- */

function buildArchiveRiderIndex(seasonArchive) {
  const index = {};
  (seasonArchive || []).forEach((entry) => {
    Object.entries(entry?.categories || {}).forEach(([categoryKey, cat]) => {
      (cat?.riders || []).forEach((row, i) => {
        if (!row?.id) return;
        const position = i + 1;
        (index[row.id] ||= []).push({
          _starts: row.starts ?? 0, _tracked: !!entry.tracksStarts,
          name: row.name, season: entry.seasonNumber, category: categoryKey, position,
          teamName: row.teamName || "Agente libre", points: row.points ?? 0,
          badge: position === 1 ? "campeon" : position === 2 ? "subcampeon" : position === 3 ? "tercero" : null,
        });
      });
    });
  });
  return index;
}

function backfillRider(rider, index) {
  if (!rider?.id || !index[rider.id]) return rider;
  const history = rider.history || [];
  // El nombre también tiene que coincidir: así un id reutilizado por un
  // piloto nuevo nunca hereda temporadas de otro
  // Y tiene que haber corrido de verdad: la clasificación arranca con una
  // fila a 0 para cada titular, aunque luego cambie de equipo sin correr.
  // Archivos antiguos (sin carreras contadas): con puntos, o si es la única
  // vez que aparece en esa categoría y consta que ha corrido en ella.
  const raced = (e) => e._starts > 0 || e.points > 0
    || (!e._tracked && (rider.careerRaces?.[e.category] || 0) > 0
      && !history.some((h) => h.category === e.category)
      && index[rider.id].filter((x) => x.category === e.category).length === 1);
  const missing = index[rider.id]
    .filter((e) => !e.name || e.name === rider.name)
    .filter(raced)
    .filter((e) => !history.some((h) => h.season === e.season && h.category === e.category))
    // Una cesión se guarda aparte (rider.loanStints), no como temporada suya
    .filter((e) => !(rider.loanStints || []).some((x) => x.season === e.season && x.category === e.category))
    .map(({ name, _starts, _tracked, ...e }) => e);
  if (!missing.length) return rider;
  // Orden cronológico. Dentro de un mismo año, lo recuperado va antes que
  // lo que ya estaba (y de menos a más puntos): la última entrada de cada
  // año sigue siendo la temporada principal del piloto, que es la que
  // mira el mercado
  const keyed = [
    ...missing.sort((a, b) => a.points - b.points).map((h, i) => ({ h, k: 0, i })),
    ...history.map((h, i) => ({ h, k: 1, i })),
  ];
  const merged = keyed
    .sort((a, b) => ((a.h.season ?? 0) - (b.h.season ?? 0)) || (a.k - b.k) || (a.i - b.i))
    .map(({ h }) => h);
  return { ...rider, history: merged };
}

function backfillTeam(team, index) {
  if (!team) return team;
  const riders = (team.riders || []).map((r) => backfillRider(r, index));
  const testRider = team.testRider ? backfillRider(team.testRider, index) : team.testRider;
  let substitutes = team.substitutes;
  if (substitutes) {
    substitutes = Object.fromEntries(Object.entries(substitutes).map(([k, s]) => [k, backfillRider(s, index)]));
  }
  return { ...team, riders, testRider, ...(team.substitutes ? { substitutes } : {}) };
}

/* ---------------------------------------------------------------------
 * Partidas dañadas por un ascenso de Modo Carrera (antes del arreglo).
 *
 * Al aceptar una oferta de otra categoría, la clasificación de la
 * temporada que se cerraba se ponía a cero ANTES de registrarla, la de la
 * categoría que dejabas se archivaba bajo la nueva, y esa categoría
 * quedaba con su número de temporada uno por delante para siempre (todas
 * sus temporadas posteriores se apuntaban con el número siguiente).
 *
 * Esto lo endereza al cargar: alinea el número de temporada, devuelve los
 * datos archivados a su categoría y quita del historial las entradas mal
 * numeradas de esa categoría para que el relleno desde el archivo las
 * vuelva a poner bien. La temporada de la categoría nueva en el año del
 * ascenso no se guardó en ningún sitio y no se puede recuperar.
 * ------------------------------------------------------------------- */
/* Partidas guardadas antes del arreglo: tras aceptar en modo carrera una
   oferta de otro equipo, la temporada que acababa se archivaba con el
   equipo NUEVO (Mi trayectoria mostraba el fichaje un año antes). El
   historial de la carrera sabe con qué equipo y en qué categoría corriste
   cada temporada: si en el archivo ese equipo aparece con un único nombre
   que encaja, se corrige. Si no hay forma segura de saberlo, se deja. */
export function repairCareerArchiveTeams(g) {
  const hist = g?.career?.history;
  if (!Array.isArray(hist) || !hist.length || !g.seasonArchive?.length) return g;
  let changed = false;
  const norm = (x) => String(x || "").toLowerCase();
  const seasonArchive = g.seasonArchive.map((e) => {
    if (!e?.playerContext) return e;
    const h = hist.find((x) => x.kind === "temporada" && x.season === e.seasonNumber && x.teamName && x.categoryKey);
    if (!h) return e;
    const rows = e.categories?.[h.categoryKey]?.teams || [];
    const exact = rows.filter((t) => t.name === h.teamName);
    let loose = exact.length ? exact : rows.filter((t) => norm(t.name).includes(norm(h.teamName)) || norm(h.teamName).includes(norm(t.name)));
    // (el patrocinador puede haber cambiado en medio del nombre: el que
    // más palabras comparte, si es claramente el que más)
    if (!loose.length) {
      const words = (x) => new Set(norm(x).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1));
      const hw = words(h.teamName);
      const scored = rows.map((t) => {
        const tw = words(t.name);
        const common = [...tw].filter((w) => hw.has(w)).length;
        return { t, sim: common / Math.max(1, new Set([...tw, ...hw]).size) };
      }).sort((a, b) => b.sim - a.sim);
      if (scored[0] && scored[0].sim >= 0.5 && (!scored[1] || scored[0].sim - scored[1].sim >= 0.15)) loose = [scored[0].t];
    }
    if (loose.length !== 1) return e;
    const teamName = loose[0].name;
    if (e.playerContext.teamName === teamName && e.playerContext.category === h.categoryKey) return e;
    changed = true;
    return { ...e, playerContext: { ...e.playerContext, category: h.categoryKey, teamName } };
  });
  return changed ? { ...g, seasonArchive } : g;
}

export function repairCareerSeasonDrift(g) {
  if (!g?.otherCategories) return g;
  const S = g.seasonNumber ?? 1;
  const drifted = Object.entries(g.otherCategories).filter(([, c]) => Number.isFinite(c?.seasonNumber) && c.seasonNumber !== S).map(([k]) => k);
  if (!drifted.length) return g;
  const otherCategories = Object.fromEntries(Object.entries(g.otherCategories).map(([k, c]) => [k, drifted.includes(k) ? { ...c, seasonNumber: S } : c]));

  const archive = [...(g.seasonArchive || [])];
  const dropFrom = {}; // categoría → desde qué número de temporada sus entradas están corridas
  const wrongLabel = [];
  drifted.forEach((k) => {
    // La temporada del ascenso: la de esa categoría quedó archivada a cero
    const i = archive.findIndex((e) => {
      const rows = e?.categories?.[k]?.riders || [];
      return rows.length > 0 && rows.every((r) => !(r.points > 0) && !(r.starts > 0)) && e.playerContext?.category && e.playerContext.category !== k;
    });
    if (i === -1) return;
    const e = archive[i];
    const cur = e.playerContext.category;
    const underNew = new Set((e.categories?.[cur]?.riders || []).map((r) => r.id));
    const underOld = new Set((e.categories?.[k]?.riders || []).map((r) => r.id));
    const overlap = [...underNew].filter((id) => underOld.has(id)).length;
    // Lo archivado como categoría nueva era en realidad la clasificación
    // de la que dejabas
    if (underNew.size && overlap / underNew.size >= 0.7) {
      const categories = { ...e.categories, [k]: e.categories[cur] };
      delete categories[cur];
      archive[i] = { ...e, categories };
      // El relleno ya les había apuntado esa temporada con la categoría
      // equivocada: fuera, se vuelve a poner con la buena
      wrongLabel.push({ season: e.seasonNumber, category: cur, ids: underNew });
      // ...y lo que ya tuvieran de esa temporada en su categoría se apuntó
      // con la clasificación a cero: también se rehace desde el archivo
      wrongLabel.push({ season: e.seasonNumber, category: k, ids: underNew });
    }
    dropFrom[k] = e.seasonNumber + 1;
  });

  const fixRider = (r) => {
    if (!r?.history?.length) return r;
    const history = r.history.filter((h) => !(dropFrom[h.category] != null && h.season >= dropFrom[h.category])
      && !wrongLabel.some((w) => w.ids.has(r.id) && h.season === w.season && h.category === w.category));
    return history.length === r.history.length ? r : { ...r, history };
  };
  const fixTeam = (t) => (t ? {
    ...t,
    riders: (t.riders || []).map(fixRider),
    testRider: t.testRider ? fixRider(t.testRider) : t.testRider,
    ...(t.substitutes ? { substitutes: Object.fromEntries(Object.entries(t.substitutes).map(([k, x]) => [k, fixRider(x)])) } : {}),
  } : t);
  return {
    ...g,
    seasonArchive: archive,
    playerTeam: fixTeam(g.playerTeam),
    rivalTeams: (g.rivalTeams || []).map(fixTeam),
    otherCategories: Object.fromEntries(Object.entries(otherCategories).map(([k, c]) => [k, { ...c, teams: (c.teams || []).map(fixTeam) }])),
    freeAgents: (g.freeAgents || []).map(fixRider),
    retiredRiders: (g.retiredRiders || []).map(fixRider),
  };
}

/** Aplica el relleno a toda la partida (plantillas, probadores,
 * sustitutos, libres y retirados). */
export function backfillGameHistories(g) {
  if (!g?.seasonArchive?.length) return g;
  const index = buildArchiveRiderIndex(g.seasonArchive);
  const otherCategories = g.otherCategories
    ? Object.fromEntries(Object.entries(g.otherCategories).map(([k, cs]) => [k, { ...cs, teams: (cs.teams || []).map((t) => backfillTeam(t, index)) }]))
    : g.otherCategories;
  return {
    ...g,
    playerTeam: backfillTeam(g.playerTeam, index),
    rivalTeams: (g.rivalTeams || []).map((t) => backfillTeam(t, index)),
    otherCategories,
    freeAgents: (g.freeAgents || []).map((r) => backfillRider(r, index)),
    retiredRiders: (g.retiredRiders || []).map((r) => backfillRider(r, index)),
  };
}
