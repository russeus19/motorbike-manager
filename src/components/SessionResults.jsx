import { AlertTriangle, Zap } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { TeamNumberBadge } from "./TeamNumberBadge.jsx";
import { PosBlock } from "./Standings.jsx";
import { RAJ, withAlpha } from "./Broadcast.jsx";
import { tx, tGp } from "../i18n/index.js";

/* Piezas comunes de las pantallas de resultados del fin de semana
   (clasificación, Sprint, carreras): misma torre de retransmisión que la
   clasificación del Mundial. */

/** "Gran Premio de Tailandia — Chang International Circuit" → [GP, circuito] */
export function splitGpName(circuitName) {
  const full = tGp(circuitName) || "";
  const [gp, ...rest] = full.split("—");
  return [gp.trim(), rest.join("—").trim()];
}

/** Fila de resultado: puesto, franja del equipo, cara, dorsal, nombre y
    equipo; a la derecha lo que toque (tiempo, puntos, neumáticos…) */
export function SessionRow({ pos, row, isMine, accent, crashed, fastest, keepPos = false, children }) {
  const color = row.teamColor || COLORS.muted;
  const podium = !crashed && Number(pos) <= 3;
  return (
    <div className="relative overflow-hidden flex items-center gap-2 sm:gap-2.5 pl-1.5 pr-2.5 rounded-lg"
      style={{
        minHeight: podium ? 50 : 44,
        background: isMine ? `linear-gradient(90deg, ${withAlpha(accent, 0.3)}, ${withAlpha(accent, 0.06)} 70%)` : `linear-gradient(90deg, ${withAlpha(color, 0.16)}, rgba(11,13,17,0.5) 45%)`,
        border: `1px solid ${isMine ? withAlpha(accent, 0.6) : COLORS.rule}`,
        opacity: crashed ? 0.7 : 1,
      }}>
      <PosBlock pos={crashed && !keepPos ? "—" : pos} big={podium} />
      <span className="self-stretch w-1 flex-shrink-0" style={{ background: color }} />
      <span className="flex-shrink-0 self-end -mb-px" style={{ width: podium ? 46 : 38, height: podium ? 46 : 38 }}>
        <RiderPhoto riderId={row.photoId ?? row.id} gender={row.gender} size={podium ? 46 : 38} />
      </span>
      <span className="min-w-0 flex-1 py-1">
        <span className="flex items-center gap-1.5 min-w-0">
          <span className="flex-shrink-0 hidden sm:flex"><TeamNumberBadge color={row.teamColor} number={row.number} riderId={row.photoId ?? row.id} size={22} /></span>
          <span className={`truncate font-bold uppercase italic pr-1 ${podium ? "text-[15px] sm:text-base" : "text-sm sm:text-[15px]"}`} style={{ fontFamily: RAJ, color: COLORS.text }}>{row.name}</span>
          {crashed && <AlertTriangle size={13} style={{ color: COLORS.danger }} className="flex-shrink-0" aria-label={tx("Caída")} />}
          {fastest && <Zap size={13} style={{ color: COLORS.gold }} className="flex-shrink-0" aria-label={tx("Vuelta rápida")} />}
        </span>
        <span className="block text-[11px] truncate" style={{ color: COLORS.muted }}>{tx(row.teamName)}</span>
      </span>
      {children}
    </div>
  );
}

/** Tiempo de la fila: el primero con su marca; el resto, la diferencia */
export function TimeCell({ text, lead, crashed, accent }) {
  return (
    <span className="flex-shrink-0 text-right leading-none tabular-nums" style={{ fontFamily: RAJ }}>
      <span className="block text-sm sm:text-base font-bold italic pr-0.5" style={{ color: crashed ? COLORS.danger : lead ? accent : COLORS.text }}>{text}</span>
    </span>
  );
}
