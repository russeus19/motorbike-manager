import { CATEGORY_DATA } from "../data/categories.js";
import { COLORS } from "../data/colors.js";
import { tx } from "../i18n/index.js";
import { SCANLINES, withAlpha } from "./Broadcast.jsx";
import { ChampionshipLogo, LADDER_LOGO } from "./ChampionshipLogo.jsx";

// The two "ladders" the game's six categories fall into. Adding a
// seventh category later means adding it to whichever ladder it
// belongs to here — everywhere that renders <CategoryTabSelector>
// picks it up automatically, no per-screen changes needed.
export const CATEGORY_LADDERS = {
  motogp: { label: tx("MotoGP"), categories: ["motogp", "moto2", "moto3"] },
  worldsbk: { label: tx("WorldSBK"), categories: ["superbikes", "supersport", "sportbike", "worldwcr", "r3cup"] },
  motojunior: { label: tx("MotoJunior"), categories: ["moto3junior", "moto2ech", "moto4ec", "stockech"] },
};

function ladderOf(categoryKey) {
  return Object.keys(CATEGORY_LADDERS).find((l) => CATEGORY_LADDERS[l].categories.includes(categoryKey)) || "motogp";
}

/** Two-level category picker: a top row of "parent" ladder tabs
 * (MotoGP / WorldSBK), and directly below it, a sub-row of that
 * ladder's own three categories — replacing what used to be a single
 * flat row of all six category tabs at once. That flat row reliably
 * broke into an orphaned, disconnected-looking second line on a phone
 * screen once Sportbike became the sixth category; splitting into two
 * levels keeps each row to at most 3 items, which fits on one line at
 * normal phone widths regardless of how many more categories get added
 * to either ladder later.
 *
 * The active ladder is DERIVED from `value` (whichever ladder contains
 * the currently selected category), not tracked as separate state —
 * so if `value` changes from outside (e.g. a career promotion), the
 * right parent tab expands automatically instead of needing to be
 * kept in sync by hand. Clicking a parent tab that isn't already
 * active jumps straight to that ladder's own top category (its first
 * entry) rather than just revealing an empty sub-row with nothing
 * selected. `playerCategory`, if given, adds the "(tuya)" suffix to
 * whichever sub-tab is the one actually being played, exactly like
 * the old single-row version did. */
export function CategoryTabSelector({ value, onChange, accent, playerCategory, size = "normal", renderExtra }) {
  const activeLadder = ladderOf(value);
  const compact = size === "compact";
  const color = accent || COLORS.gold;
  // Franja de retransmisión: las competiciones (MotoGP / WorldSBK /
  // MotoJunior) en una barra oscura, la activa sobre un bloque inclinado
  // de color; debajo, más pequeñas, las categorías de esa competición.
  // Solo logos (el nombre va en aria-label/alt); superficie igual para
  // todos, así WCR (tira muy ancha) y Moto3 Junior (casi cuadrado)
  // pesan lo mismo.
  const ladders = Object.entries(CATEGORY_LADDERS);
  // Con un dato al lado del logo (p. ej. nº de movimientos del mercado)
  // las casillas pasan a ancho variable: logo + dato, sin desbordarse.
  const fluid = !!renderExtra;

  return (
    <div className="mb-3">
      <div className="relative overflow-hidden rounded-md grid grid-cols-3 sm:flex sm:gap-1 sm:px-1"
        style={{ background: "rgba(11,13,17,0.75)", border: `1px solid ${COLORS.rule}`, boxShadow: `inset 0 -2px 0 ${withAlpha(color, 0.6)}` }}>
        <div aria-hidden className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
        {ladders.map(([ladderKey, ladder]) => {
          const isActive = ladderKey === activeLadder;
          return (
            <button key={ladderKey} aria-label={ladder.label} aria-pressed={isActive}
              onClick={() => { if (!isActive) onChange(ladder.categories[0]); }}
              className={`relative min-w-0 ${compact ? "h-10 px-3 sm:px-6" : "h-12 px-3 sm:px-8"} flex items-center justify-center transition hover:brightness-125`}>
              {isActive && (
                <span aria-hidden className="absolute inset-y-0 inset-x-0 sm:-inset-x-0.5"
                  style={{ background: `linear-gradient(115deg, ${color}, ${withAlpha(color, 0.6)})`, clipPath: "polygon(12px 0, 100% 0, calc(100% - 12px) 100%, 0 100%)" }} />
              )}
              <ChampionshipLogo categoryKey={LADDER_LOGO[ladderKey]} label={ladder.label}
                area={compact ? 1500 : 2200} maxHeight={compact ? 22 : 28} className="relative"
                style={isActive ? { filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.65))" } : { opacity: 0.5, filter: "saturate(0.6)" }} />
            </button>
          );
        })}
      </div>
      <div className={`${fluid ? "flex flex-wrap" : "grid grid-cols-3 sm:flex sm:flex-wrap"} gap-1.5 mt-1.5 sm:pl-3`}>
        {CATEGORY_LADDERS[activeLadder].categories.map((ck) => {
          const isActive = ck === value;
          const mine = ck === playerCategory;
          const extra = renderExtra ? renderExtra(ck) : null;
          const label = `${CATEGORY_DATA[ck].label}${mine ? ` (${tx("tuya")})` : ""}${extra ? ` ${extra}` : ""}`;
          return (
            <button key={ck} onClick={() => onChange(ck)} aria-label={label} aria-pressed={isActive} title={label}
              className={`relative ${compact ? "h-8 px-2" : "h-10 px-2 sm:px-3"} min-w-0 rounded flex items-center justify-center gap-1.5 transition-transform active:scale-95 hover:brightness-125`}
              style={{
                background: isActive ? withAlpha(color, 0.18) : COLORS.panel2,
                border: `1px solid ${isActive ? color : COLORS.rule}`,
              }}>
              <ChampionshipLogo categoryKey={ck} area={compact ? 1100 : 1500} maxHeight={compact ? 22 : 26} className={fluid ? "flex-shrink-0" : ""}
                style={{ opacity: isActive ? 1 : 0.6, filter: isActive ? "none" : "saturate(0.7)", ...(fluid ? { maxWidth: "none" } : {}) }} />
              {extra && <span className="text-[11px] font-bold flex-shrink-0 whitespace-nowrap" style={{ color: isActive ? COLORS.text : COLORS.muted, fontFamily: "Rajdhani, sans-serif" }}>{extra}</span>}
              {mine && <span aria-hidden className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full" style={{ background: color, border: `2px solid ${COLORS.bg}` }} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
