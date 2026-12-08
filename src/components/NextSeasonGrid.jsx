import { useState } from "react";
import { ChevronDown, ChevronUp, LayoutGrid } from "lucide-react";
import { Panel } from "./UIPrimitives.jsx";
import { TeamLogo } from "./TeamLogo.jsx";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { CategoryTabSelector } from "./CategoryTabSelector.jsx";
import { RAJ, teamGradient, withAlpha } from "./Broadcast.jsx";
import { CountChip, StatTile } from "./TabKit.jsx";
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
  const open = seat.kind === "open";
  return (
    <button type="button" disabled={!riderId} onClick={() => riderId && onOpenRider?.(riderId, categoryKey)}
      className="relative overflow-hidden text-left rounded-lg pl-2.5 pr-2 py-1.5 min-w-0 flex items-center gap-2 transition hover:brightness-125 disabled:hover:brightness-100"
      style={{ border: `1px ${open ? "dashed" : "solid"} ${open ? COLORS.rule : withAlpha(st.border === COLORS.rule ? COLORS.muted : st.border, 0.45)}`, background: open ? "transparent" : `linear-gradient(115deg, ${withAlpha(st.color === COLORS.text ? COLORS.muted : st.color, 0.14)}, rgba(11,13,17,0.55) 70%)` }}>
      {!open && <span className="absolute left-0 inset-y-0 w-1" style={{ background: st.color === COLORS.text ? COLORS.muted : st.color }} />}
      {!open && seat.rider && <span className="flex-shrink-0 -my-1.5 self-end"><RiderPhoto rider={seat.rider} size={34} /></span>}
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-bold uppercase italic truncate pr-1" style={{ fontFamily: RAJ, color: open ? COLORS.muted : COLORS.text }}>{name || "—"}</span>
        <span className="block text-[10px] font-semibold truncate" style={{ color: st.color }}>{st.label(seat)}</span>
      </span>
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
          <CountChip color={accent}>{txj("{0} en juego", (totals.open || 0) + (totals.doubt || 0))}</CountChip>
          {expanded ? <ChevronUp size={16} style={{ color: COLORS.muted }} /> : <ChevronDown size={16} style={{ color: COLORS.muted }} />}
        </span>
      }
    >
      {expanded && (
        <div>
          <CategoryTabSelector value={cat} onChange={setCat} accent={accent} playerCategory={category} size="compact" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
            <StatTile label={tx("Siguen")} value={(totals.stays || 0) + (totals.renewed || 0)} />
            <StatTile label={tx("Fichajes")} value={totals.incoming || 0} color="#D4A72C" />
            <StatTile label={tx("En el aire")} value={totals.doubt || 0} color="#E08E45" />
            <StatTile label={tx("Libres")} value={totals.open || 0} color={COLORS.muted} />
          </div>
          <div className="space-y-2">
            {rows.map(({ team, seats, leaving, chasing }) => (
              <div key={team.id} className="relative overflow-hidden rounded-xl pl-3.5 pr-2.5 py-2.5" style={{ background: teamGradient(team.color || COLORS.muted, 0.5), border: `1px solid ${team.id === playerTeam?.id ? accent : COLORS.rule}` }}>
                <span className="absolute left-0 inset-y-0 w-1" style={{ background: team.color || COLORS.muted }} />
                <button type="button" onClick={() => onOpenTeamProfileById?.(team.id, cat)} className="flex items-center gap-2 mb-2 min-w-0 w-full text-left hover:brightness-125">
                  <TeamLogo team={team} size={24} />
                  <span className="text-sm font-bold uppercase italic truncate pr-1" style={{ fontFamily: RAJ }}>{teamDisplayName(team)}</span>
                </button>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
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
