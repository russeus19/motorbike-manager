import { ChevronRight } from "lucide-react";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { TeamLogo } from "./TeamLogo.jsx";
import { CountryFlag } from "./CountryFlag.jsx";
import { attrColor } from "./RiderProfileStats.jsx";
import { RAJ, SCANLINES, SlantTag, teamGradient, withAlpha } from "./Broadcast.jsx";
import { COLORS } from "../data/colors.js";
import { overallRating } from "../utils/riders.js";
import { teamDisplayName } from "../utils/teamNaming.js";
import { txj } from "../i18n/index.js";

/**
 * Shared team-choice card — used by every screen where the player picks
 * a real team (Partida Rápida, el arranque de Modo Carrera, las ofertas
 * de fichaje a mitad de carrera). Mismo grafismo "de retransmisión" que
 * el resumen del mercado y el final de temporada: el color del equipo
 * entrando en diagonal, el logo grande y apagado de fondo y los pilotos
 * recortados, con su media.
 *
 * `badge`: un texto o una lista de textos (cada uno, una etiqueta).
 */
export function TeamPickCard({ team, onClick, badge, disabled, delay = 0 }) {
  const color = team.color || COLORS.gold;
  const tags = (Array.isArray(badge) ? badge : badge ? [badge] : []).filter(Boolean);
  const riders = team.riders || [];
  const small = riders.length >= 3;
  const photo = small ? 74 : 92;
  // Cuánto del recuadro de la media queda bajo la cara
  const tuck = small ? 16 : 22;
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="w-full text-left rounded-2xl relative overflow-hidden group transition-transform duration-150 active:scale-[0.98] hover:-translate-y-0.5 disabled:opacity-40 disabled:pointer-events-none"
      style={{ background: teamGradient(color), border: `1px solid ${withAlpha(color, 0.45)}`, boxShadow: "0 10px 30px rgba(0,0,0,0.35)", animation: "teamCardIn 0.42s ease-out both", animationDelay: `${delay}ms` }}
    >
      <div className="absolute inset-0" style={{ background: SCANLINES }} />
      <div className="absolute -right-6 -top-4 pointer-events-none select-none" style={{ opacity: 0.09, transform: "skewX(-8deg)" }}>
        <TeamLogo team={team} size={150} />
      </div>
      <div className="absolute inset-x-0 top-0 h-1" style={{ background: color }} />

      {/* Cabecera: logo, nombre y etiquetas */}
      <div className="relative flex items-center gap-3 px-3.5 pt-4 pb-2 pr-10">
        <div className="flex-shrink-0" style={{ filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.5))" }}>
          <TeamLogo team={team} size={52} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-lg font-bold uppercase italic leading-[0.95] tracking-tight line-clamp-2" style={{ fontFamily: RAJ, color: COLORS.text }}>{teamDisplayName(team)}</div>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1.5">
              {tags.map((t, i) => (
                <SlantTag key={i} color={i === 0 ? color : "rgba(11,13,17,0.65)"} textColor={i === 0 ? "#12151A" : COLORS.text} className="!px-2.5 !text-[10px]">{t}</SlantTag>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Pilotos recortados */}
      <div className="relative flex items-end gap-1 px-2 mt-1">
        {riders.map((r) => (
          <div key={r.id || r.name} className="flex-1 min-w-0 flex flex-col items-center">
            {/* La media asoma a la derecha, por debajo de la cara: el
                recuadro queda tapado en parte, el número siempre a la vista */}
            <div className={`relative ${small ? "mr-6" : "mr-9"}`}>
              <span className={`absolute font-bold italic leading-none ${small ? "text-lg py-0.5 pr-2" : "text-[22px] py-1 pr-2.5"}`}
                style={{ left: `calc(100% - ${tuck}px)`, bottom: 6, paddingLeft: tuck + 3, fontFamily: RAJ, background: "rgba(11,13,17,0.9)", color: overallRating(r) >= 80 ? attrColor(overallRating(r)) : COLORS.text, boxShadow: `inset -3px 0 0 ${color}`, clipPath: "polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%)" }}>
                {overallRating(r)}
              </span>
              <div className="relative z-10" style={{ filter: "drop-shadow(0 6px 12px rgba(0,0,0,0.55))" }}>
                <RiderPhoto rider={r} size={photo} />
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="relative flex gap-1 px-2 pb-2.5 pt-1.5" style={{ background: "rgba(11,13,17,0.55)", borderTop: `1px solid ${COLORS.rule}` }}>
        {riders.map((r) => (
          <div key={r.id || r.name} className="flex-1 min-w-0 text-center">
            <div className="text-[13px] font-bold uppercase italic leading-tight truncate" style={{ fontFamily: RAJ, color: COLORS.text }}>{r.name}</div>
            <div className="flex items-center justify-center gap-1.5 mt-0.5">
              {r.nat && <CountryFlag nat={r.nat} width={16} />}
              {r.age != null && <span className="text-[10px]" style={{ color: COLORS.muted }}>{txj("{0} años", r.age)}</span>}
            </div>
          </div>
        ))}
      </div>

      {!disabled && (
        <ChevronRight size={20} className="absolute right-2.5 top-4 transition-transform duration-150 group-hover:translate-x-0.5" style={{ color }} />
      )}
    </button>
  );
}

/** Shared keyframes for the staggered entrance — include this <style>
 * once per screen that renders a grid of TeamPickCard. */
export const TEAM_PICK_CARD_KEYFRAMES = `
  @keyframes teamCardIn {
    from { opacity: 0; transform: translateY(16px); }
    to { opacity: 1; transform: translateY(0); }
  }
`;
