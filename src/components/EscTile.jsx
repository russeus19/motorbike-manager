import { RAJ, SCANLINES, withAlpha } from "./Broadcast.jsx";
import { COLORS } from "../data/colors.js";

/** 1250000 → €1,25M · 850000 → €850K (con signo si es negativo) */
export function compactMoneyHub(v) {
  const n = Math.round(v || 0);
  const a = Math.abs(n);
  const sign = n < 0 ? "−" : "";
  if (a >= 1e6) return `${sign}€${(a / 1e6).toLocaleString(undefined, { maximumFractionDigits: 2 })}M`;
  if (a >= 1e3) return `${sign}€${Math.round(a / 1e3)}K`;
  return `${sign}€${a}`;
}

const ALERT = { gold: COLORS.gold, red: COLORS.danger };

/**
 * Tarjeta del cuadro de mando de Escudería: icono en bloque inclinado,
 * título, dato clave grande y una línea de detalle. Un aviso pinta la
 * franja lateral y un punto; la sección abierta lleva el color del equipo.
 */
export function EscTile({ tile, accent, active, onClick, wide = false }) {
  const { Icon, title, value, valueColor, sub, alert } = tile;
  const alertColor = alert ? ALERT[alert] : null;
  return (
    <button onClick={onClick} aria-pressed={active}
      className={`relative overflow-hidden rounded-xl text-left px-3 sm:px-4 py-3 transition hover:brightness-125 active:scale-[0.98] ${wide ? "col-span-2" : ""}`}
      style={{
        background: active ? `linear-gradient(115deg, ${withAlpha(accent, 0.38)} 0%, ${withAlpha(accent, 0.12)} 55%, ${COLORS.panel} 100%)` : `linear-gradient(160deg, ${COLORS.panel2} 0%, ${COLORS.panel} 60%)`,
        border: `1px solid ${active ? accent : COLORS.rule}`,
        boxShadow: active ? `inset 0 -3px 0 ${accent}, 0 8px 20px rgba(0,0,0,0.35)` : "0 4px 12px rgba(0,0,0,0.2)",
      }}>
      <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
      {alertColor && <span className="absolute left-0 inset-y-0 w-1" style={{ background: alertColor }} />}
      <div className="relative flex items-center gap-2 min-w-0">
        <span className="flex items-center justify-center flex-shrink-0" style={{ width: 26, height: 22, background: active ? accent : withAlpha(accent, 0.22), clipPath: "polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%)" }}>
          <Icon size={13} style={{ color: active ? "#fff" : accent }} />
        </span>
        <span className="text-[11px] sm:text-xs font-bold uppercase italic tracking-wider truncate pr-0.5" style={{ fontFamily: RAJ, color: active ? COLORS.text : COLORS.muted }}>{title}</span>
        {alertColor && <span className="ml-auto flex-shrink-0 w-2 h-2 rounded-full" style={{ background: alertColor, boxShadow: `0 0 8px ${alertColor}` }} />}
      </div>
      <div className="relative mt-2 text-2xl sm:text-[28px] font-bold italic leading-none truncate pr-1"
        style={{ fontFamily: RAJ, color: valueColor || COLORS.text }}>
        {value}
      </div>
      <div className="relative text-[11px] mt-1.5 truncate" style={{ color: alertColor || COLORS.muted }}>{sub}</div>
    </button>
  );
}
