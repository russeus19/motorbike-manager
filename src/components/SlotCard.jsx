import { ChevronRight, Trash2 } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { seasonYear } from "../data/circuits.js";
import { tx, txj } from "../i18n/index.js";
import { ChampionshipLogo, hasChampionshipLogo } from "./ChampionshipLogo.jsx";
import { TeamLogo } from "./TeamLogo.jsx";
import { RAJ, SCANLINES, SlantButton, SlantTag, teamGradient, withAlpha } from "./Broadcast.jsx";

/**
 * Una ranura de guardado (cargar, elegir ranura y guardar): número inclinado,
 * escudo y color del equipo, campeonato, año y GP. `confirming` la convierte
 * en la confirmación de borrado.
 */
export function SlotCard({ n, summary, disabled, onClick, onDelete, confirming, onConfirmDelete, onCancelDelete, compact = false, delay = 0 }) {
  const color = summary?.teamColor || COLORS.gold;
  if (confirming) {
    return (
      <div className="relative overflow-hidden rounded-xl pl-4 pr-3 py-3" style={{ background: `linear-gradient(115deg, ${withAlpha(COLORS.danger, 0.22)}, ${COLORS.panel} 70%)`, border: `1px solid ${withAlpha(COLORS.danger, 0.7)}` }}>
        <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: COLORS.danger }} />
        <div className="text-sm font-bold uppercase italic mb-1" style={{ fontFamily: RAJ }}>{txj("Slot {0}", n)}</div>
        <p className="text-xs mb-2.5" style={{ color: COLORS.text }}>{tx("¿Seguro que quieres eliminar esta partida? Esta acción no se puede deshacer.")}</p>
        <div className="flex gap-2">
          <div className="flex-1"><SlantButton size="sm" color={COLORS.danger} textColor="#FFFFFF" onClick={onConfirmDelete}>{tx("Sí, eliminar")}</SlantButton></div>
          <div className="flex-1"><SlantButton size="sm" variant="ghost" color={COLORS.muted} onClick={onCancelDelete}>{tx("Cancelar")}</SlantButton></div>
        </div>
      </div>
    );
  }
  const numW = compact ? 40 : 52;
  return (
    <button disabled={disabled} onClick={onClick}
      className="relative w-full overflow-hidden rounded-xl text-left flex items-stretch transition hover:brightness-110 active:scale-[0.99] disabled:opacity-45 disabled:hover:brightness-100 disabled:active:scale-100 group"
      style={{
        minHeight: compact ? 64 : 82,
        background: summary ? teamGradient(color, 0.9) : COLORS.panel,
        border: summary ? `1px solid ${withAlpha(color, 0.45)}` : `1px dashed ${COLORS.rule}`,
        animation: "slotCardIn 0.4s ease-out both", animationDelay: `${delay}ms`,
      }}>
      {summary && <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />}
      {/* Número de ranura */}
      <div className="relative flex-shrink-0 flex items-center justify-center" style={{ width: numW }}>
        <span className="absolute inset-y-0 left-0" style={{ width: numW, background: summary ? withAlpha(color, 0.85) : "rgba(255,255,255,0.04)", clipPath: "polygon(0 0, 100% 0, calc(100% - 10px) 100%, 0 100%)" }} />
        <span className="relative font-bold italic leading-none pr-1.5" style={{ fontFamily: RAJ, fontSize: compact ? 24 : 32, color: summary ? "#12151A" : COLORS.muted }}>{n}</span>
      </div>
      <div className="relative min-w-0 flex-1 flex items-center gap-3 pl-3 pr-2 py-2">
        {summary ? (
          <>
            <span className="hidden min-[400px]:flex sm:flex flex-shrink-0"><TeamLogo logoId={summary.logoId} size={compact ? 30 : 40} /></span>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] truncate" style={{ fontFamily: RAJ, color: COLORS.muted }}>{txj("Slot {0}", n)}<span className={compact ? "" : "sm:hidden"}> · {summary.mode}</span></div>
              <div className={`${compact ? "text-sm" : "text-base sm:text-lg"} font-bold uppercase italic leading-tight line-clamp-2 break-words`} style={{ fontFamily: RAJ }}>{summary.team}</div>
              <div className="flex items-center gap-2 mt-0.5 min-w-0">
                {summary.categoryKey && hasChampionshipLogo(summary.categoryKey) && (
                  <ChampionshipLogo categoryKey={summary.categoryKey} area={compact ? 280 : 420} maxHeight={compact ? 12 : 15} maxWidth={compact ? 56 : 72} className="flex-shrink-0" />
                )}
                <span className="text-xs truncate" style={{ color: "rgba(255,255,255,0.8)" }}>{seasonYear(summary.season)} · {summary.gp}</span>
              </div>
              <div className="text-[11px] mt-0.5 truncate" style={{ color: COLORS.muted }}>{txj("Guardado: {0}", summary.savedLabel)}<span className="hidden sm:inline"> · {summary.manager}</span></div>
            </div>
            {!compact && <span className="hidden sm:inline-flex flex-shrink-0"><SlantTag color="rgba(11,13,17,0.7)" textColor={COLORS.gold}>{summary.mode}</SlantTag></span>}
            {onDelete && (
              <span onClick={(e) => { e.stopPropagation(); onDelete(); }} role="button" aria-label={tx("Eliminar slot {0}", n)}
                className="flex-shrink-0 p-1.5 rounded-full hover:brightness-150" style={{ color: COLORS.muted, background: "rgba(11,13,17,0.5)" }}>
                <Trash2 size={14} />
              </span>
            )}
          </>
        ) : (
          <span className="flex-1 min-w-0">
            <span className="block text-sm font-bold uppercase italic tracking-wider" style={{ fontFamily: RAJ, color: COLORS.text }}>{txj("Slot {0}", n)}</span>
            <span className="block text-xs" style={{ color: COLORS.muted }}>{tx("Vacío")}</span>
          </span>
        )}
        {!disabled && <ChevronRight size={18} className="flex-shrink-0 transition-transform group-hover:translate-x-0.5" style={{ color: summary ? COLORS.text : COLORS.gold }} />}
      </div>
    </button>
  );
}

export const SLOT_CARD_KEYFRAMES = `@keyframes slotCardIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }`;
