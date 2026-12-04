import { COLORS } from "../data/colors.js";
import { SEASON_TABS } from "../data/navigationTabs.js";

/**
 * Same visual language as the rest of today's pass: an icon inside a
 * color-ringed circle for whichever tab is active (matching Panel's
 * header icon, HomeCard, TeamPickCard), a soft blur behind the whole
 * bar instead of a flat panel color, and a quick scale/color transition
 * on every interaction instead of an instant, static swap.
 */
export function BottomNavBar({ active, onChange, accent, badgeTabs }) {
  // Mismo lenguaje que el menú lateral del PC: barra del color del equipo
  // en la pestaña activa (arriba, inclinada), icono y texto planos.
  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-40 flex"
      style={{
        background: "rgba(15,17,22,0.96)",
        backdropFilter: "blur(10px)",
        borderTop: `1px solid ${COLORS.rule}`,
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
        boxShadow: "0 -6px 18px rgba(0,0,0,0.3)",
      }}
    >
      {SEASON_TABS.map((t) => {
        const isActive = active === t.key;
        const hasBadge = badgeTabs?.includes(t.key);
        const Icon = t.icon;
        return (
          <button
            key={t.key}
            onClick={() => onChange(t.key)}
            className="relative flex-1 flex flex-col items-center justify-center gap-1 pt-2.5 pb-2 transition-transform duration-150 active:scale-95"
            style={{ background: isActive ? "rgba(255,255,255,0.04)" : "transparent" }}
          >
            {isActive && <span className="absolute top-0 left-3 right-3" style={{ height: 3, background: accent, transform: "skewX(-14deg)" }} />}
            <span className="relative">
              <Icon size={20} style={{ color: isActive ? COLORS.text : COLORS.muted }} />
              {hasBadge && (
                <span className="absolute rounded-full" style={{ top: -2, right: -4, width: 8, height: 8, background: COLORS.gold, border: `2px solid ${COLORS.bg}` }} />
              )}
            </span>
            <span
              className="text-[11px] font-bold uppercase tracking-[0.04em]"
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
