import { computeMarketValue, rosterSize } from "./riders.js";
import { CATEGORY_DATA } from "../data/categories.js";

/**
 * Qué se sabe del futuro de cada piloto para la temporada que viene, a
 * partir de las negociaciones del mercado en directo. Una sola fuente
 * para la ficha, las listas y el tablero de la parrilla.
 */

const ACTIVE = ["pending_team", "team_countered", "pending_rider", "rider_countered", "rider_deciding", "outbid"];

/** { kind: "signed" | "renewed" | "negotiating" | null, neg, teamId, teamName, count } */
export function riderMarketStatus(riderId, negotiations) {
  const mine = (negotiations || []).filter((n) => n.riderId === riderId);
  const signed = mine.find((n) => n.kind !== "renewal" && n.status === "confirmed");
  if (signed) return { kind: "signed", neg: signed, teamId: signed.toTeamId, teamName: signed.toTeamName };
  const renewed = mine.find((n) => n.kind === "renewal" && n.status === "applied");
  if (renewed) return { kind: "renewed", neg: renewed, teamId: renewed.toTeamId, teamName: renewed.toTeamName };
  const open = mine.filter((n) => ACTIVE.includes(n.status));
  if (open.length) return { kind: "negotiating", neg: open[0], teamId: open[0].toTeamId, teamName: open[0].toTeamName, count: open.length };
  return { kind: null };
}

/**
 * Plazas de cada equipo para la temporada que viene:
 *   sigue (contrato de más de un año o renovado) · fichado (llega) ·
 *   en el aire (último año, sin decidir) · libre.
 * Y quién se marcha (ha firmado por otro equipo).
 */
export function nextSeasonSeats(team, negotiations) {
  const negs = negotiations || [];
  const seats = [];
  const leaving = [];
  team.riders.forEach((r) => {
    const st = riderMarketStatus(r.id, negs);
    if (st.kind === "signed" && st.teamId !== team.id) { leaving.push({ rider: r, toTeamName: st.teamName }); return; }
    if ((r.contractYears ?? 0) > 1) { seats.push({ kind: "stays", rider: r, years: r.contractYears - 1 }); return; }
    if (st.kind === "renewed" && st.teamId === team.id) { seats.push({ kind: "renewed", rider: r }); return; }
    seats.push({ kind: "doubt", rider: r, status: st });
  });
  negs.filter((n) => n.toTeamId === team.id && n.kind !== "renewal" && n.status === "confirmed" && n.riderTerms?.role !== "probador")
    .forEach((n) => seats.push({ kind: "incoming", riderId: n.riderId, riderName: n.riderName, riderPhotoId: n.riderPhotoId, fromTeamName: n.fromTeamName, neg: n }));
  // Lo seguro primero; lo dudoso al final
  const order = { stays: 0, renewed: 0, incoming: 1, doubt: 2 };
  seats.sort((a, b) => order[a.kind] - order[b.kind]);
  const firm = seats.filter((s) => s.kind !== "doubt").length;
  while (seats.length < rosterSize(team)) seats.push({ kind: "open" });
  const chasing = negs.filter((n) => n.toTeamId === team.id && n.kind !== "renewal" && ACTIVE.includes(n.status));
  return { seats, leaving, firm, chasing };
}

/**
 * Lo que cuesta romper el precontrato de un piloto con otro equipo: una
 * cantidad alta que se paga a ese equipo — el valor de mercado y medio
 * o el 60 % de todo el contrato que había firmado, lo que sea mayor.
 */
export function precontractBreakFee(rider, neg, destCategoryKey) {
  const scale = CATEGORY_DATA[destCategoryKey]?.scale ?? 1;
  const byValue = computeMarketValue(rider, scale) * 1.5;
  const byContract = (neg?.riderTerms?.salary || 0) * (neg?.riderTerms?.years || 1) * 0.6;
  return Math.round(Math.max(byValue, byContract) / 10000) * 10000;
}
