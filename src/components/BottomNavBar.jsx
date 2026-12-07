import { COLORS } from "../data/colors.js";
import { SEASON_TABS } from "../data/navigationTabs.js";
import { SCANLINES, withAlpha } from "./Broadcast.jsx";

/**
 * Same visual language as the rest of today's pass: an icon inside a
 * color-ringed circle for whichever tab is active (matching Panel's
 * header icon, HomeCard, TeamPickCard), a soft blur behind the whole
 * bar instead of a flat panel color, and a quick scale/color transition
 * on every interaction instead of an instant, static swap.
 */
export function BottomNavBar({ active, onChange, accent, badgeTabs, badgeCounts = {}, badgeUrgent = false }) {
  // Franja de retransmisión: fondo oscuro con rayado y la pestaña activa
  // sobre un bloque inclinado del color del equipo, con filete arriba.
  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-40 flex overflow-hidden"
      style={{
        background: "rgba(11,13,17,0.94)",
        backdropFilter: "blur(10px)",
        borderTop: `1px solid ${COLORS.rule}`,
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
        boxShadow: "0 -6px 18px rgba(0,0,0,0.35)",
      }}
    >
      <div aria-hidden className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
      {SEASON_TABS.map((t) => {
        const isActive = active === t.key;
        const hasBadge = badgeTabs?.includes(t.key);
        const Icon = t.icon;
        return (
          <button
            key={t.key}
            onClick={() => onChange(t.key)}
            aria-pressed={isActive}
            className="relative flex-1 flex flex-col items-center justify-center gap-1 py-2.5 transition-transform duration-150 active:scale-95"
          >
            {isActive && (
              <>
                <span aria-hidden className="absolute inset-y-0 inset-x-1 sm:inset-x-3" style={{ background: `linear-gradient(115deg, ${withAlpha(accent, 0.34)}, ${withAlpha(accent, 0.1)})`, clipPath: "polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%)" }} />
                <span aria-hidden className="absolute top-0 inset-x-1 sm:inset-x-3 h-[3px]" style={{ background: accent, clipPath: "polygon(2px 0, 100% 0, calc(100% - 2px) 100%, 0 100%)" }} />
              </>
            )}
            <span className="relative flex items-center justify-center" style={{ width: 26, height: 22 }}>
              <Icon size={19} style={{ color: isActive ? COLORS.text : COLORS.muted }} />
              {badgeCounts[t.key] > 0 ? (
                <span className="absolute flex items-center justify-center rounded-full text-[10px] font-bold" style={{ top: -6, right: -9, minWidth: 17, height: 17, padding: "0 4px", background: badgeUrgent ? COLORS.danger : COLORS.gold, color: badgeUrgent ? "#fff" : "#12151A", border: "2px solid #0B0D11", fontFamily: "Rajdhani, sans-serif" }}>{badgeCounts[t.key]}</span>
              ) : hasBadge && (
                <span className="absolute rounded-full" style={{ top: -3, right: -3, width: 9, height: 9, background: COLORS.gold, border: `2px solid #0B0D11` }} />
              )}
            </span>
            <span
              className="relative text-[10px] sm:text-[11px] font-bold uppercase italic tracking-wide pr-0.5 transition-colors duration-200"
              style={{ fontFamily: "Rajdhani, sans-serif", color: isActive ? COLORS.text : COLORS.muted }}
            >
              {t.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
