import { COLORS } from "../data/colors.js";
import { RAJ, SCANLINES, textOnColor, withAlpha } from "./Broadcast.jsx";

/* Piezas pequeñas con el lenguaje de retransmisión para el contenido de
   las pestañas (Pilotos, Info, Mánager): sustituyen a las píldoras, las
   cifras en monoespaciada y las barras finas que quedaban del diseño
   antiguo. */

/** Rótulo de la cabecera de una pestaña: competición · año · ronda · equipo. */
export function TabKicker({ parts, team, color = COLORS.gold }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 py-4">
      <span className="inline-flex items-center px-3 py-0.5 text-[11px] font-bold uppercase tracking-[0.14em] whitespace-nowrap"
        style={{ fontFamily: RAJ, background: "rgba(11,13,17,0.75)", color: COLORS.text, boxShadow: `inset 0 0 0 1px ${COLORS.rule}`, clipPath: "polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)" }}>
        {parts.filter(Boolean).join(" · ")}
      </span>
      {team && (
        <span className="inline-flex items-center px-3 py-0.5 text-[11px] font-bold uppercase tracking-[0.14em] whitespace-nowrap"
          style={{ fontFamily: RAJ, background: color, color: textOnColor(color), clipPath: "polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)" }}>
          {team}
        </span>
      )}
    </div>
  );
}

/** Contador junto al título de un panel ("22 en juego", "56"). */
export function CountChip({ children, color = COLORS.gold }) {
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-bold italic uppercase tracking-wide whitespace-nowrap"
      style={{ fontFamily: RAJ, background: withAlpha(color, 0.16), color, boxShadow: `inset 0 0 0 1px ${withAlpha(color, 0.45)}`, clipPath: "polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%)" }}>
      {children}
    </span>
  );
}

/** Pestañas pequeñas inclinadas (sesiones, vistas dentro de un panel). */
export function SlantPills({ items, value, onChange, color = COLORS.gold }) {
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {items.map(([key, label]) => {
        const on = key === value;
        return (
          <button key={key} type="button" onClick={() => onChange(key)}
            className="px-3 py-1 text-xs font-bold uppercase italic tracking-wider transition hover:brightness-125"
            style={{ fontFamily: RAJ, background: on ? color : "rgba(11,13,17,0.7)", color: on ? textOnColor(color) : COLORS.muted, boxShadow: on ? "none" : `inset 0 0 0 1px ${COLORS.rule}`, clipPath: "polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%)" }}>
            {label}
          </button>
        );
      })}
    </div>
  );
}

/** Dato en recuadro: cifra grande en cursiva y etiqueta debajo. */
export function StatTile({ label, value, color = COLORS.text, Icon, sub, wrap = false }) {
  return (
    <div className="relative overflow-hidden rounded-xl px-3 py-2.5 min-w-0" style={{ background: "rgba(11,13,17,0.55)", border: `1px solid ${COLORS.rule}` }}>
      <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
      <div className="relative flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] truncate" style={{ fontFamily: RAJ, color: COLORS.muted }}>
        {Icon && <Icon size={12} className="flex-shrink-0" style={{ color }} />}{label}
      </div>
      <div className={`relative text-lg sm:text-xl font-bold italic tabular-nums leading-tight ${wrap ? "" : "truncate"}`} style={{ fontFamily: RAJ, color }}>{value}</div>
      {sub && <div className="relative text-[11px] truncate" style={{ color: COLORS.muted }}>{sub}</div>}
    </div>
  );
}

/** Barra de valor (0-100) con la cifra en cursiva: para exigencias y atributos. */
export function ValueBar({ label, value, max = 100, color = COLORS.gold, hint, right }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-semibold truncate" style={{ color: COLORS.text }}>{label}</span>
        <span className="text-base font-bold italic tabular-nums leading-none" style={{ fontFamily: RAJ, color }}>{value}</span>
      </div>
      <div className="relative h-2 mt-1 overflow-hidden" style={{ background: "rgba(255,255,255,0.06)", clipPath: "polygon(4px 0, 100% 0, calc(100% - 4px) 100%, 0 100%)" }}>
        <div className="absolute inset-y-0 left-0" style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${withAlpha(color, 0.55)}, ${color})` }} />
      </div>
      {(hint || right) && (
        <div className="flex items-center justify-between gap-2 mt-0.5 text-[11px]" style={{ color: COLORS.muted }}>
          <span className="truncate">{hint}</span>
          {right && <span className="flex-shrink-0 tabular-nums">{right}</span>}
        </div>
      )}
    </div>
  );
}

/** Etiqueta de grupo dentro de un panel (en vez de MAYÚSCULAS sueltas). */
export function GroupLabel({ children, color = COLORS.gold }) {
  return (
    <div className="flex items-center gap-2 mt-1 mb-2">
      <span className="h-3 w-1" style={{ background: color, transform: "skewX(-18deg)" }} />
      <span className="text-xs font-bold uppercase italic tracking-wider" style={{ fontFamily: RAJ, color: COLORS.text }}>{children}</span>
      <span className="flex-1 h-px" style={{ background: `linear-gradient(90deg, ${COLORS.rule}, transparent)` }} />
    </div>
  );
}
