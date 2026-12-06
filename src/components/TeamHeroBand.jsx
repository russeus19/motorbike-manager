import { TeamLogo } from "./TeamLogo.jsx";
import { ChampionshipLogo } from "./ChampionshipLogo.jsx";
import { RAJ, SCANLINES, SlantTag, teamGradient, withAlpha } from "./Broadcast.jsx";
import { useNarrow } from "./ProfileShell.jsx";
import { teamDisplayName } from "../utils/teamNaming.js";
import { COLORS } from "../data/colors.js";

/**
 * Rótulo del equipo del jugador (Inicio, Escudería): color del equipo,
 * escudo grande y apagado de fondo, etiqueta inclinada, nombre en cursiva
 * y logo del campeonato. `aside`: lo que va a la derecha bajo el logo del
 * campeonato (p. ej. el presupuesto); `under`: una línea bajo el nombre;
 * `children`: una franja de datos a todo el ancho bajo el rótulo.
 */
export function TeamHeroBand({ team, category, kicker, aside, under, children, style = {} }) {
  const narrow = useNarrow();
  const accent = team.color || COLORS.gold;
  return (
    <div className="relative overflow-hidden rounded-2xl" style={{ background: teamGradient(accent, 1.2), border: `1px solid ${withAlpha(accent, 0.45)}`, boxShadow: "0 10px 28px rgba(0,0,0,0.4)", ...style }}>
      <div className="absolute inset-0" style={{ background: SCANLINES }} />
      <div className="absolute -right-10 top-1/2 -translate-y-1/2 pointer-events-none" style={{ opacity: 0.1 }}>
        <TeamLogo team={team} size={narrow ? 170 : 250} />
      </div>
      <div className="relative flex items-center gap-3 sm:gap-5 px-3.5 sm:px-6 py-3.5 sm:py-5">
        <div className="flex-shrink-0" style={{ filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.5))" }}>
          <TeamLogo team={team} size={narrow ? 56 : 88} />
        </div>
        <div className="min-w-0 flex-1">
          {kicker && <SlantTag color={withAlpha(accent, 0.9)} textColor="#fff">{kicker}</SlantTag>}
          <h2 className="mt-1.5 text-[21px] sm:text-[34px] font-bold uppercase italic leading-[1] tracking-tight line-clamp-2 break-words pr-2" style={{ fontFamily: RAJ }}>{teamDisplayName(team)}</h2>
          {under}
        </div>
        <div className="flex flex-col items-end gap-2 sm:gap-3 flex-shrink-0 self-start sm:self-center">
          <ChampionshipLogo categoryKey={category} area={narrow ? 800 : 2000} maxHeight={narrow ? 22 : 36} maxWidth={narrow ? 70 : 140} style={{ filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.6))" }} />
          {aside}
        </div>
      </div>
      {children && <div className="relative" style={{ background: "rgba(11,13,17,0.72)", borderTop: `1px solid ${COLORS.rule}` }}>{children}</div>}
    </div>
  );
}

/** Casilla de la franja de datos del rótulo (valor grande, etiqueta debajo) */
export function HeroStat({ label, value, sub, onClick, color, first = false }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} className={`min-w-0 px-2 sm:px-3 py-2.5 text-center ${onClick ? "hover:brightness-125 transition" : ""}`}
      style={{ borderLeft: first ? "none" : `1px solid ${COLORS.rule}` }}>
      <div className="text-lg sm:text-2xl font-bold italic leading-none truncate pr-0.5" style={{ fontFamily: RAJ, color: color || COLORS.text }}>{value}</div>
      <div className="text-[9px] sm:text-[10px] uppercase tracking-wider mt-1 font-semibold truncate" style={{ color: COLORS.muted, fontFamily: RAJ }}>{label}</div>
      {sub}
    </Tag>
  );
}
