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
  // Pestañas de carpeta: la competición activa (MotoGP / WorldSBK /
  // MotoJunior) se funde con el panel que contiene sus categorías, así se
  // ve que las categorías cuelgan de ella. Solo logos (el nombre va en
  // aria-label/alt); superficie igual para todos, así WCR (una tira muy
  // ancha) y Moto3 Junior (casi cuadrado) pesan lo mismo.
  const line = withAlpha(color, 0.55);
  const fill = withAlpha(color, 0.08);
  const edge = `1px solid ${line}`;
  const ladders = Object.entries(CATEGORY_LADDERS);
  const dim = (isActive) => ({ opacity: isActive ? 1 : 0.5, filter: isActive ? "none" : "saturate(0.6)" });

  return (
    <div className="mb-3">
      <div className="flex items-end">
        <span className="w-2 sm:w-3 self-stretch flex-shrink-0" style={{ borderBottom: edge }} />
        {ladders.map(([ladderKey, ladder], idx) => {
          const isActive = ladderKey === activeLadder;
          return (
            <div key={ladderKey} className="contents">
              {idx > 0 && <span className="w-1 sm:w-1.5 self-stretch flex-shrink-0" style={{ borderBottom: edge }} />}
              <button aria-label={ladder.label} aria-pressed={isActive}
                onClick={() => { if (!isActive) onChange(ladder.categories[0]); }}
                className={`relative flex-1 sm:flex-none min-w-0 ${compact ? "h-10 px-2 sm:px-4" : "h-12 px-2 sm:px-5"} rounded-t-lg flex items-center justify-center transition hover:brightness-125`}
                style={isActive
                  ? { background: fill, borderTop: edge, borderLeft: edge, borderRight: edge, borderBottom: "1px solid transparent" }
                  : { borderBottom: edge, borderTop: "1px solid transparent" }}>
                {isActive && <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] rounded-t-lg" style={{ background: color }} />}
                <ChampionshipLogo categoryKey={LADDER_LOGO[ladderKey]} label={ladder.label}
                  area={compact ? 1500 : 2200} maxHeight={compact ? 22 : 28} style={dim(isActive)} />
              </button>
            </div>
          );
        })}
        <span className="hidden sm:block flex-1 self-stretch" style={{ borderBottom: edge }} />
      </div>
      <div className={`grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap rounded-b-lg ${compact ? "p-1.5" : "p-2"}`}
        style={{ background: fill, borderLeft: edge, borderRight: edge, borderBottom: edge }}>
        {CATEGORY_LADDERS[activeLadder].categories.map((ck) => {
          const isActive = ck === value;
          const mine = ck === playerCategory;
          const extra = renderExtra ? renderExtra(ck) : null;
          const label = `${CATEGORY_DATA[ck].label}${mine ? ` (${tx("tuya")})` : ""}${extra ? ` ${extra}` : ""}`;
          return (
            <button key={ck} onClick={() => onChange(ck)} aria-label={label} aria-pressed={isActive} title={label}
              className={`relative ${compact ? "h-8 px-2" : "h-10 px-2 sm:px-3"} min-w-0 rounded flex items-center justify-center gap-1.5 transition-transform active:scale-95 hover:brightness-125`}
              style={{
                background: isActive ? withAlpha(color, 0.2) : "rgba(11,13,17,0.45)",
                border: `1px solid ${isActive ? color : COLORS.rule}`,
              }}>
              <ChampionshipLogo categoryKey={ck} area={compact ? 1100 : 1500} maxHeight={compact ? 22 : 26} style={{ opacity: isActive ? 1 : 0.6, filter: isActive ? "none" : "saturate(0.7)" }} />
              {extra && <span className="text-[11px] font-bold" style={{ color: isActive ? COLORS.text : COLORS.muted, fontFamily: "Rajdhani, sans-serif" }}>{extra}</span>}
              {mine && <span aria-hidden className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full" style={{ background: color, border: `2px solid ${COLORS.bg}` }} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
