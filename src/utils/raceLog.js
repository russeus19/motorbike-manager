/*
 * Resultados de cada carrera de la temporada, guardados en la fila de la
 * clasificación de cada piloto (y luego en su rider.history) de forma
 * compacta: una cadena por tipo de carrera, un carácter por semana del
 * calendario principal.
 *   R = carrera principal (Race 2 en WorldSBK), A = Carrera 1 / Race 1,
 *   S = sprint (MotoGP) o Superpole Race (WorldSBK).
 * Carácter: posición en base 36 (1-9, a-z = 10-35), "+" de la 36 en
 * adelante, "0" no terminó, "-" no corrió esa semana.
 */

const code = (r) => (r.crashed ? "0" : r.position <= 35 ? r.position.toString(36) : "+");

/** Fila de la clasificación tras una carrera, con su resultado apuntado. */
export function standingRow(prev, r, kind, mainRound) {
  const log = { ...(prev?.log || {}) };
  const s = (log[kind] || "").padEnd(mainRound + 1, "-");
  log[kind] = s.slice(0, mainRound) + code(r) + s.slice(mainRound + 1);
  return { name: r.name, teamName: r.teamName, points: (prev?.points || 0) + r.points, starts: (prev?.starts || 0) + 1, log };
}

/** Decodifica un carácter: número de posición, "DNF" o null (no corrió). */
export function decodeResult(c) {
  if (!c || c === "-") return null;
  if (c === "0") return "DNF";
  if (c === "+") return 36;
  return parseInt(c, 36);
}

/** Semanas con algún resultado y, para cada una, el de cada tipo de carrera. */
export function seasonResults(log) {
  if (!log) return [];
  const len = Math.max(0, ...Object.values(log).map((s) => s.length));
  const out = [];
  for (let i = 0; i < len; i++) {
    const row = { round: i, A: decodeResult(log.A?.[i]), S: decodeResult(log.S?.[i]), R: decodeResult(log.R?.[i]) };
    if (row.A != null || row.S != null || row.R != null) out.push(row);
  }
  return out;
}

/** Para partidas anteriores a este registro: rehace el de un piloto desde
 * el historial de GP (guarda la temporada en curso y la anterior). */
export function logFromGpHistory(gpHistory, seasonNumber, category, riderId) {
  const log = {};
  const put = (kind, round, r) => {
    if (!r) return;
    const s = (log[kind] || "").padEnd(round + 1, "-");
    log[kind] = s.slice(0, round) + code(r) + s.slice(round + 1);
  };
  (gpHistory || []).filter((e) => e.seasonNumber === seasonNumber).forEach((e) => {
    const find = (map) => (map?.[category] || []).find((r) => r.riderId === riderId);
    put("R", e.round, find(e.results));
    put("A", e.round, find(e.race1));
    put("S", e.round, find(e.sprint) || find(e.superpole));
  });
  return Object.keys(log).length ? log : null;
}
