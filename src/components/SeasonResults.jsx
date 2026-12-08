import { CountryFlag } from "./CountryFlag.jsx";
import { RAJ, withAlpha } from "./Broadcast.jsx";
import { COLORS } from "../data/colors.js";
import { calendarKindOf, circuitProfileFor, raceMainRoundsFor } from "../data/categoryCalendar.js";
import { seasonResults } from "../utils/raceLog.js";
import { tx, txj } from "../i18n/index.js";

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const MEDAL = { 1: "#E8B53C", 2: "#C3CAD4", 3: "#C98A4B" };

function posColor(p) {
  if (p === "DNF") return COLORS.danger;
  return MEDAL[p] || (p <= 10 ? COLORS.text : COLORS.muted);
}

/** Etiquetas de cada tipo de carrera según el campeonato. */
function sessionLabels(category) {
  const kind = calendarKindOf(category);
  if (category === "superbikes") return { A: "R1", S: "SP", R: "R2" };
  if (kind === "sbk") return { A: "R1", R: "R2" };
  if (kind === "junior") return { A: tx("C1"), R: tx("C2") };
  if (category === "motogp") return { S: tx("SPR"), R: "GP" };
  return { R: "GP" };
}

function Pos({ p, big = false }) {
  const c = posColor(p);
  const medal = typeof p === "number" && p <= 3;
  return (
    <span className={`inline-flex items-center justify-center font-bold italic tabular-nums leading-none ${big ? "text-[15px] min-w-[28px] h-[22px]" : "text-[11px] min-w-[22px] h-[17px]"}`}
      style={{ fontFamily: RAJ, color: medal ? "#12151A" : c, background: medal ? c : p === "DNF" ? withAlpha(COLORS.danger, 0.16) : "rgba(11,13,17,0.6)", clipPath: "polygon(3px 0, 100% 0, calc(100% - 3px) 100%, 0 100%)", padding: "0 4px" }}>
      {p === "DNF" ? tx("Ab.") : p}
    </span>
  );
}

function Stat({ label, value, color }) {
  return (
    <div className="flex-1 min-w-0 text-center px-0 sm:px-1 py-1.5 rounded-md" style={{ background: "rgba(11,13,17,0.55)" }}>
      <div className="text-lg font-bold italic leading-none tabular-nums pr-0.5" style={{ fontFamily: RAJ, color: color || COLORS.text }}>{value}</div>
      <div className="text-[8.5px] sm:text-[9.5px] uppercase sm:tracking-wider font-semibold mt-1 truncate" style={{ fontFamily: RAJ, color: COLORS.muted }}>{label}</div>
    </div>
  );
}

/**
 * Resumen de una temporada jugada: victorias, podios, abandonos y el
 * resultado de cada carrera, GP a GP (Trayectoria del perfil de piloto).
 */
export function SeasonResultsPanel({ entry }) {
  const rows = seasonResults(entry.log);
  if (!rows.length) return <div className="px-3 py-2.5 text-xs" style={{ color: COLORS.muted }}>{tx("No hay resultados carrera a carrera de esta temporada.")}</div>;
  const labels = sessionLabels(entry.category);
  const full = rows.flatMap((r) => [r.A, r.R]).filter((p) => p != null);
  const short = rows.map((r) => r.S).filter((p) => p != null);
  const num = (arr) => arr.filter((p) => typeof p === "number");
  const wins = num(full).filter((p) => p === 1).length;
  const podiums = num(full).filter((p) => p <= 3).length;
  const dnf = full.filter((p) => p === "DNF").length;
  const best = num(full).length ? Math.min(...num(full)) : null;
  const sWins = num(short).filter((p) => p === 1).length;
  const sPods = num(short).filter((p) => p <= 3).length;
  const calendar = raceMainRoundsFor(entry.category);
  const order = ["A", "S", "R"].filter((k) => labels[k] && rows.some((r) => r[k] != null));
  return (
    <div className="px-2.5 pt-2 pb-3" style={{ background: "rgba(11,13,17,0.35)" }}>
      <div className="flex gap-1 sm:gap-1.5">
        <Stat label={tx("Carreras")} value={full.length} />
        <Stat label={tx("Victorias")} value={wins} color={wins ? MEDAL[1] : null} />
        <Stat label={tx("Podios")} value={podiums} color={podiums ? MEDAL[3] : null} />
        <Stat label={tx("Mejor")} value={best ? `${best}º` : "—"} />
        <Stat label={tx("Abandonos")} value={dnf} color={dnf ? COLORS.danger : null} />
      </div>
      {short.length > 0 && (
        <div className="text-[11px] mt-1.5 px-0.5" style={{ color: COLORS.muted }}>
          {[entry.category === "superbikes" ? tx("Superpole Race") : tx("Sprint"), plural(short.length, tx("carrera"), tx("carreras")), plural(sWins, tx("victoria"), tx("victorias")), plural(sPods, tx("podio"), tx("podios"))].join(" · ")}
        </div>
      )}
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 mt-2">
        {rows.map((r) => {
          const prof = circuitProfileFor(entry.category, r.round);
          // Número de la ronda en el calendario de su campeonato (no el orden de las que corrió)
          const n = calendar.indexOf(r.round) + 1 || r.round + 1;
          const main = r.R ?? r.A;
          const medal = typeof main === "number" && main <= 3;
          return (
            <div key={r.round} className="rounded-md px-1.5 py-1.5 min-w-0" style={{ background: medal ? withAlpha(MEDAL[main], 0.12) : COLORS.panel, border: `1px solid ${medal ? withAlpha(MEDAL[main], 0.45) : COLORS.rule}` }}>
              <div className="flex items-center gap-1 min-w-0">
                <span className="text-[10px] font-bold tabular-nums flex-shrink-0" style={{ fontFamily: RAJ, color: COLORS.muted }}>{n}</span>
                {prof?.flag && <span className="flex-shrink-0 flex"><CountryFlag nat={prof.flag} width={14} /></span>}
                <span className="text-[10.5px] truncate" style={{ color: COLORS.text }}>{prof?.country || "—"}</span>
              </div>
              <div className="flex items-end justify-between gap-1 mt-1">
                {order.map((k) => (
                  <span key={k} className="flex flex-col items-center gap-0.5 min-w-0">
                    {order.length > 1 && <span className="text-[8.5px] uppercase font-semibold tracking-wider" style={{ fontFamily: RAJ, color: COLORS.muted }}>{labels[k]}</span>}
                    {r[k] != null ? <Pos p={r[k]} big={k === "R" || order.length === 1} /> : <span className="text-[11px]" style={{ color: COLORS.muted }}>—</span>}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
