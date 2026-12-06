import { CATEGORY_DATA } from "../data/categories.js";
import { COLORS } from "../data/colors.js";
import { tx } from "../i18n/index.js";
import { withAlpha } from "./Broadcast.jsx";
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
  // Pestañas solo con el logo de cada campeonato (el nombre va en
  // aria-label/alt). Superficie igual para todos los logos, así WCR
  // (una tira muy ancha) y Moto3 Junior (casi cuadrado) pesan lo mismo.
  const tabStyle = (isActive) => ({
    background: isActive ? withAlpha(color, 0.16) : COLORS.panel2,
    border: `1px solid ${isActive ? color : COLORS.rule}`,
    boxShadow: isActive ? `inset 0 -3px 0 ${color}` : "none",
  });
  const logoStyle = (isActive) => ({ opacity: isActive ? 1 : 0.6, filter: isActive ? "none" : "saturate(0.7)" });

  return (
    <div className="mb-3">
      <div className="grid grid-cols-3 gap-2 mb-1.5 sm:flex sm:flex-wrap">
        {Object.entries(CATEGORY_LADDERS).map(([ladderKey, ladder]) => {
          const isActive = ladderKey === activeLadder;
          return (
            <button key={ladderKey} aria-label={ladder.label} aria-pressed={isActive}
              onClick={() => { if (!isActive) onChange(ladder.categories[0]); }}
              className={`${compact ? "h-9 px-2 sm:px-3" : "h-11 px-2 sm:px-4"} min-w-0 rounded-md flex items-center justify-center transition-transform active:scale-95 hover:brightness-125`}
              style={tabStyle(isActive)}>
              <ChampionshipLogo categoryKey={LADDER_LOGO[ladderKey]} label={ladder.label}
                area={compact ? 1500 : 2200} maxHeight={compact ? 22 : 28} style={logoStyle(isActive)} />
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap">
        {CATEGORY_LADDERS[activeLadder].categories.map((ck) => {
          const isActive = ck === value;
          const mine = ck === playerCategory;
          const extra = renderExtra ? renderExtra(ck) : null;
          const label = `${CATEGORY_DATA[ck].label}${mine ? ` (${tx("tuya")})` : ""}${extra ? ` ${extra}` : ""}`;
          return (
            <button key={ck} onClick={() => onChange(ck)} aria-label={label} aria-pressed={isActive} title={label}
              className={`relative ${compact ? "h-9 px-2 sm:px-2.5" : "h-11 px-2 sm:px-3"} min-w-0 rounded flex items-center justify-center gap-1.5 transition-transform active:scale-95 hover:brightness-125`}
              style={tabStyle(isActive)}>
              <ChampionshipLogo categoryKey={ck} area={compact ? 1250 : 1800} maxHeight={compact ? 24 : 30} style={logoStyle(isActive)} />
              {extra && <span className="text-[11px] font-bold" style={{ color: isActive ? COLORS.text : COLORS.muted, fontFamily: "Rajdhani, sans-serif" }}>{extra}</span>}
              {mine && <span aria-hidden className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full" style={{ background: color, border: `2px solid ${COLORS.bg || "#12151A"}` }} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
