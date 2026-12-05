import { useState } from "react";
import { ChevronDown, ChevronUp, LayoutGrid } from "lucide-react";
import { Panel } from "./UIPrimitives.jsx";
import { TeamLogo } from "./TeamLogo.jsx";
import { CATEGORY_DATA, CATEGORY_ORDER } from "../data/categories.js";
import { COLORS } from "../data/colors.js";
import { nextSeasonSeats } from "../utils/marketStatus.js";
import { teamDisplayName } from "../utils/teamNaming.js";
import { tx, txj } from "../i18n/index.js";

/* Estilo de cada tipo de plaza */
const SEAT = {
  stays: { color: COLORS.text, border: COLORS.rule, label: () => tx("Con contrato") },
  renewed: { color: "#3F9142", border: "#3F9142", label: () => tx("Renovado") },
  incoming: { color: "#D4A72C", border: "#D4A72C", label: (s) => (s.fromTeamName ? txj("Fichado · de {0}", s.fromTeamName) : tx("Fichado · agente libre")) },
  doubt: { color: "#E08E45", border: "#E08E45", label: (s) => (s.status?.kind === "negotiating"
    ? (s.status.neg?.kind === "renewal" && (s.status.count ?? 1) === 1 ? tx("Último año · negociando renovación") : txj("Último año · negocia con {0}", s.status.count > 1 ? txj("{0} equipos", s.status.count) : s.status.teamName))
    : s.waitingCallUp ? tx("Último año · quiere subir") : tx("Último año · sin decidir")) },
  open: { color: COLORS.muted, border: COLORS.rule, label: () => tx("Plaza libre") },
};

function SeatChip({ seat, onOpenRider, categoryKey }) {
  const st = SEAT[seat.kind];
  const name = seat.rider?.name ?? seat.riderName;
  const riderId = seat.rider?.id ?? seat.riderId;
  return (
    <button type="button" disabled={!riderId} onClick={() => riderId && onOpenRider?.(riderId, categoryKey)}
      className="text-left rounded-lg px-2 py-1.5 min-w-0"
      style={{ border: `1px ${seat.kind === "open" ? "dashed" : "solid"} ${st.border}`, background: seat.kind === "open" ? "transparent" : COLORS.panel2 }}>
      <div className="text-xs font-semibold truncate" style={{ color: seat.kind === "open" ? COLORS.muted : COLORS.text }}>{name || "—"}</div>
      <div className="text-[10px] truncate" style={{ color: st.color }}>{st.label(seat)}</div>
    </button>
  );
}

/**
 * "Parrilla de la próxima temporada": las dos plazas de cada equipo para
 * el año que viene — quién sigue, quién llega, quién está en el aire,
 * qué plazas quedan libres y quién se marcha. Lo que en la realidad es el
 * tablero del "silly season".
 */
export function NextSeasonGrid({ category, playerTeam, rivalTeams, otherCategories, marketNegotiations, callUps = [], accent, onOpenRiderProfileById, onOpenTeamProfileById }) {
  const [expanded, setExpanded] = useState(false);
  const [cat, setCat] = useState(category);
  const teams = cat === category ? [playerTeam, ...(rivalTeams || [])].filter(Boolean) : (otherCategories?.[cat]?.teams || []);
  // Los punteros que solo piensan en subir de categoría
  const waiting = new Set(callUps);
  const rows = teams.map((t) => {
    const r = nextSeasonSeats(t, marketNegotiations);
    return { team: t, ...r, seats: r.seats.map((s) => (s.kind === "doubt" && waiting.has(s.rider?.id ?? s.riderId) ? { ...s, waitingCallUp: true } : s)) };
  });
  const totals = rows.reduce((acc, r) => {
    r.seats.forEach((s) => { acc[s.kind] = (acc[s.kind] || 0) + 1; });
    return acc;
  }, {});

  return (
    <Panel
      title={tx("Parrilla de la próxima temporada")}
      icon={LayoutGrid}
      accent={accent}
      onHeaderClick={() => setExpanded((v) => !v)}
      headerRight={
        <span className="flex items-center gap-2">
          <span className="font-mono text-xs px-1.5 py-0.5 rounded-full" style={{ background: `${accent}1F`, color: accent }}>{txj("{0} en juego", (totals.open || 0) + (totals.doubt || 0))}</span>
          {expanded ? <ChevronUp size={16} style={{ color: COLORS.muted }} /> : <ChevronDown size={16} style={{ color: COLORS.muted }} />}
        </span>
      }
    >
      {expanded && (
        <div>
          <div className="flex flex-wrap gap-1.5 mb-3">
            {CATEGORY_ORDER.map((ck) => (
              <button key={ck} type="button" onClick={() => setCat(ck)} className="text-xs px-2.5 py-1 rounded-full"
                style={{ background: cat === ck ? accent : COLORS.panel2, color: cat === ck ? "#12151A" : COLORS.text, border: `1px solid ${cat === ck ? accent : COLORS.rule}`, fontWeight: cat === ck ? 700 : 500 }}>
                {CATEGORY_DATA[ck].label}
              </button>
            ))}
          </div>
          <div className="text-[11px] mb-3 flex flex-wrap gap-x-3 gap-y-1" style={{ color: COLORS.muted }}>
            <span>{txj("Siguen: {0}", (totals.stays || 0) + (totals.renewed || 0))}</span>
            <span style={{ color: "#D4A72C" }}>{txj("Fichajes: {0}", totals.incoming || 0)}</span>
            <span style={{ color: "#E08E45" }}>{txj("En el aire: {0}", totals.doubt || 0)}</span>
            <span>{txj("Libres: {0}", totals.open || 0)}</span>
          </div>
          <div className="space-y-2">
            {rows.map(({ team, seats, leaving, chasing }) => (
              <div key={team.id} className="rounded-xl p-2.5" style={{ background: "rgba(255,255,255,0.015)", border: `1px solid ${team.id === playerTeam?.id ? accent : COLORS.rule}` }}>
                <button type="button" onClick={() => onOpenTeamProfileById?.(team.id, cat)} className="flex items-center gap-2 mb-2 min-w-0 w-full text-left">
                  <TeamLogo team={team} size={20} />
                  <span className="text-xs font-semibold truncate">{teamDisplayName(team)}</span>
                </button>
                <div className="grid grid-cols-2 gap-1.5">
                  {seats.map((s, i) => <SeatChip key={i} seat={s} categoryKey={cat} onOpenRider={onOpenRiderProfileById} />)}
                </div>
                {leaving.length > 0 && (
                  <div className="text-[11px] mt-1.5" style={{ color: COLORS.muted }}>
                    {leaving.map((l) => txj("Se marcha: {0} → {1}", l.rider.name, l.toTeamName)).join(" · ")}
                  </div>
                )}
                {chasing.length > 0 && (
                  <div className="text-[11px] mt-1" style={{ color: COLORS.muted }}>
                    {txj("Negociando con: {0}", [...new Set(chasing.map((n) => n.riderName))].join(", "))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </Panel>
  );
}
