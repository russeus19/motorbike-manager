import { useState } from "react";
import { ChevronDown, ChevronRight, ChevronUp, Search, Users } from "lucide-react";
import { CountryFlag } from "./CountryFlag.jsx";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { Panel } from "./UIPrimitives.jsx";
import { TeamLogo } from "./TeamLogo.jsx";
import { RiderNumber } from "./RiderNumber.jsx";
import { ChampionshipLogo, hasChampionshipLogo } from "./ChampionshipLogo.jsx";
import { GhostNumber, RAJ, SCANLINES, teamGradient, withAlpha } from "./Broadcast.jsx";
import { attrColor } from "./RiderProfileStats.jsx";
import { CATEGORY_DATA, CATEGORY_ORDER } from "../data/categories.js";
import { COLORS } from "../data/colors.js";
import { countryIdFromEmoji } from "../data/countryFlags.js";
import { isFreeAgentEligibleForCategory, lastTeamName, overallRating } from "../utils/riders.js";
import { knownPotentialLabel, matchesPotentialFilter } from "../utils/scouting.js";
import { teamDisplayName } from "../utils/teamNaming.js";
import { tx, txj } from "../i18n/index.js";
import { compactMoney } from "./RiderProfileModal.jsx";
import { riderMarketStatus } from "../utils/marketStatus.js";

/* Marca del futuro de un piloto: firmado, renovado, negociando o último año. */
export function FutureBadge({ rider, marketNegotiations, hasTeam = true }) {
  const st = riderMarketStatus(rider.id, marketNegotiations);
  let text = null;
  let color = COLORS.muted;
  if (st.kind === "signed") { text = txj("Firmado con {0}", st.teamName); color = "#D4A72C"; }
  else if (st.kind === "renewed") { text = tx("Renovado"); color = "#3F9142"; }
  else if (st.kind === "negotiating") { text = st.count > 1 ? txj("Negociando ({0} equipos)", st.count) : txj("Negociando con {0}", st.teamName); color = "#E08E45"; }
  else if (hasTeam && (rider.contractYears ?? 0) === 1) { text = tx("Último año"); }
  if (!text) return null;
  return (
    <span className="inline-block text-[10px] font-bold uppercase italic tracking-wide px-2 py-0.5 mt-1 truncate max-w-full"
      style={{ background: withAlpha(color, 0.16), color, fontFamily: RAJ, clipPath: "polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%)" }}>{text}</span>
  );
}

/** Recuadro de la media, del mismo alto que la línea del nombre (como en la ficha) */
export function RatingBox({ value, line }) {
  return (
    <span className="flex-shrink-0 flex items-center justify-center font-bold italic rounded"
      style={{ height: line, minWidth: Math.round(line * 1.3), padding: "0 4px 0 2px", fontSize: Math.round(line * 0.74), lineHeight: 1, fontFamily: RAJ, background: "rgba(11,13,17,0.85)", color: value >= 80 ? attrColor(value) : COLORS.text }}>{value}</span>
  );
}

/** Rótulo pequeño de filtro (barrita inclinada + texto en cursiva) */
function FilterLabel({ children, accent }) {
  return (
    <div className="flex items-center gap-1.5 mb-1.5">
      <span className="h-3 w-1" style={{ background: accent, transform: "skewX(-18deg)" }} />
      <span className="text-[11px] font-bold uppercase italic tracking-wider pr-0.5" style={{ color: COLORS.muted, fontFamily: RAJ }}>{children}</span>
    </div>
  );
}

/** Selector segmentado de retransmisión: la opción activa sobre bloque inclinado */
export function Segmented({ value, onChange, options, accent }) {
  return (
    <div className="relative flex rounded-lg overflow-hidden" style={{ background: "rgba(11,13,17,0.7)", border: `1px solid ${COLORS.rule}` }}>
      {options.map(([key, label]) => {
        const active = key === value;
        return (
          <button key={key} type="button" onClick={() => onChange(key)} aria-pressed={active}
            className="relative flex-1 min-w-0 h-9 px-1 flex items-center justify-center hover:brightness-125 transition">
            {active && <span aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(115deg, ${accent}, ${withAlpha(accent, 0.75)})`, clipPath: "polygon(7px 0, 100% 0, calc(100% - 7px) 100%, 0 100%)" }} />}
            <span className="relative truncate text-[11px] sm:text-xs font-bold uppercase italic pl-0.5 pr-1" style={{ fontFamily: RAJ, color: active ? "#12151A" : COLORS.muted }}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Par de números mín.–máx. en una sola fila */
function RangeRow({ label, min, max, onMin, onMax, accent }) {
  const inputStyle = { background: "rgba(11,13,17,0.7)", color: COLORS.text, border: `1px solid ${COLORS.rule}`, fontFamily: RAJ };
  return (
    <div>
      <FilterLabel accent={accent}>{label}</FilterLabel>
      <div className="flex items-center gap-2">
        <input type="number" value={min} onChange={(e) => onMin(Number(e.target.value))} aria-label={`${label} ${tx("mín.")}`}
          className="w-full min-w-0 px-2.5 py-1.5 rounded-lg text-base font-bold italic text-center outline-none" style={inputStyle} />
        <span className="text-xs" style={{ color: COLORS.muted }}>–</span>
        <input type="number" value={max} onChange={(e) => onMax(Number(e.target.value))} aria-label={`${label} ${tx("máx.")}`}
          className="w-full min-w-0 px-2.5 py-1.5 rounded-lg text-base font-bold italic text-center outline-none" style={inputStyle} />
      </div>
    </div>
  );
}

/** Nationality filter — a real dropdown of its own instead of a native
 * <select>, since a native <select>'s <option> elements can't render an
 * <img>. Shows the same CountryFlag images used everywhere else in the
 * game (RiderProfileModal included), never the raw emoji. */
function NationalityPicker({ value, options, accent }) {
  const [open, setOpen] = useState(false);
  const selectedLabel = value.value === "all" ? tx("Todos") : (countryIdFromEmoji(value.value) || "").replace(/_/g, " ");
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 px-3 h-9 rounded-lg text-sm transition-colors"
        style={{ background: "rgba(11,13,17,0.7)", border: `1px solid ${open ? accent : COLORS.rule}`, color: COLORS.text }}>
        <span className="flex items-center gap-2 truncate capitalize">
          {value.value !== "all" && <CountryFlag nat={value.value} width={18} />}
          {selectedLabel}
        </span>
        <ChevronDown size={14} style={{ color: COLORS.muted, transform: open ? "rotate(180deg)" : "none", transition: "transform 0.15s" }} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
          <div className="absolute z-30 mt-1.5 w-full rounded-xl overflow-hidden" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, maxHeight: 240, overflowY: "auto", boxShadow: "0 12px 28px rgba(0,0,0,0.4)" }}>
            <button onClick={() => { value.onChange("all"); setOpen(false); }}
              className="w-full text-left px-3 py-2 text-sm transition-colors" style={{ color: COLORS.text }}
              onMouseEnter={(e) => e.currentTarget.style.background = COLORS.panel}
              onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}>{tx("Todos")}</button>
            {options.map((nat) => (
              <button key={nat} onClick={() => { value.onChange(nat); setOpen(false); }}
                className="w-full text-left px-3 py-2 text-sm flex items-center gap-2 capitalize transition-colors" style={{ color: COLORS.text }}
                onMouseEnter={(e) => e.currentTarget.style.background = COLORS.panel}
                onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}>
                <CountryFlag nat={nat} width={18} /> <span className="truncate">{(countryIdFromEmoji(nat) || "").replace(/_/g, " ")}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** Tarjeta de piloto de mercado (la de los pilotos libres): cara recortada,
 * dorsal de fondo, media junto al nombre en cursiva y líneas de datos.
 * `tint`: color de la entrada diagonal; `lines`: filas bajo el nombre;
 * `children`: lo que va al pie (p. ej. un botón propio). */
export function BroadcastRiderCard({ rider, tint = COLORS.gold, accent = COLORS.gold, onClick, lines = [], dim = false, chevron = true, children }) {
  const ovr = overallRating(rider);
  return (
    <div role={onClick ? "button" : undefined} tabIndex={onClick ? 0 : undefined} onClick={onClick}
      onKeyDown={onClick ? (e) => { if (e.key === "Enter") onClick(); } : undefined}
      className={`relative overflow-hidden min-w-0 text-left rounded-xl transition ${onClick ? "cursor-pointer hover:brightness-110" : ""}`}
      style={{ background: `linear-gradient(115deg, ${withAlpha(tint, 0.2)} 0%, ${withAlpha(tint, 0.06)} 40%, ${COLORS.panel2} 72%)`, border: `1px solid ${COLORS.rule}`, opacity: dim ? 0.55 : 1 }}>
      <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
      <GhostNumber number={rider.number} riderId={rider.photoId || rider.id} imgSize={120} imgOpacity={0.12} imgClassName="-right-5 -bottom-9" className="right-2 -bottom-3 text-[70px]" />
      <div className="relative flex items-stretch">
        <div className="self-end -mb-px flex-shrink-0 ml-1" style={{ filter: "drop-shadow(0 6px 12px rgba(0,0,0,0.55))" }}>
          <RiderPhoto rider={rider} size={84} />
        </div>
        <div className="min-w-0 flex-1 py-2.5 pl-2 pr-3">
          <div className="flex items-start gap-2 min-w-0">
            <RatingBox value={ovr} line={22} />
            <span className="min-w-0 flex-1 truncate text-[19px] font-bold uppercase italic tracking-tight pr-1" style={{ fontFamily: RAJ, lineHeight: "22px" }}>{rider.name}</span>
            {chevron && onClick && <ChevronRight size={16} style={{ color: accent }} className="flex-shrink-0 mt-0.5" />}
          </div>
          {lines.map((l, i) => (
            <div key={i} className="flex items-center gap-2 mt-1 min-w-0 text-xs" style={{ color: i === 0 ? "rgba(255,255,255,0.75)" : COLORS.muted }}>{l}</div>
          ))}
          {children}
        </div>
      </div>
    </div>
  );
}

export function FreeAgentsPanel({ freeAgents, playerTeam, category, accent, openProfile, marketNegotiations = [] }) {
  const [expanded, setExpanded] = useState(false);
  // Los que ya han firmado para la temporada que viene no están disponibles
  const eligibleAll = freeAgents.filter((r) => isFreeAgentEligibleForCategory(r, category));
  const eligible = eligibleAll.filter((r) => riderMarketStatus(r.id, marketNegotiations).kind !== "signed");
  const alreadySigned = eligibleAll.length - eligible.length;
  const sorted = [...eligible].sort((a, b) => overallRating(b) - overallRating(a));

  return (
    <Panel
      title={tx("Pilotos libres")}
      icon={Users}
      accent={accent}
      onHeaderClick={() => setExpanded((v) => !v)}
      headerRight={
        <span className="flex items-center gap-2">
          <span className="text-sm font-bold italic px-2 py-0.5 rounded pr-2.5" style={{ background: withAlpha(accent, 0.18), color: COLORS.text, fontFamily: RAJ }}>{sorted.length}</span>
          {expanded ? <ChevronUp size={16} style={{ color: COLORS.muted }} /> : <ChevronDown size={16} style={{ color: COLORS.muted }} />}
        </span>
      }
    >
      {expanded && (
        sorted.length === 0 ? (
          <p className="text-sm" style={{ color: COLORS.muted }}>{txj("No hay pilotos libres elegibles ahora mismo para {0}.", CATEGORY_DATA[category].label)}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <style>{`
              @keyframes freeAgentCardIn {
                from { opacity: 0; transform: translateY(12px); }
                to { opacity: 1; transform: translateY(0); }
              }
            `}</style>
            {sorted.map((r, i) => {
              const ovr = overallRating(r);
              const from = r._fromCategoryKey;
              return (
                <button key={r.id} onClick={() => openProfile(r, "Agente libre", from || null)}
                  className="relative overflow-hidden min-w-0 text-left rounded-xl transition hover:brightness-110 active:scale-[0.99]"
                  style={{ background: `linear-gradient(115deg, ${withAlpha(COLORS.gold, 0.16)} 0%, ${withAlpha(COLORS.gold, 0.05)} 40%, ${COLORS.panel2} 72%)`, border: `1px solid ${COLORS.rule}`, animation: "freeAgentCardIn 0.4s ease-out both", animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                  <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
                  <GhostNumber number={r.number} riderId={r.photoId || r.id} imgSize={120} imgOpacity={0.12} imgClassName="-right-5 -bottom-9" className="right-2 -bottom-3 text-[70px]" />
                  <div className="relative flex items-stretch">
                    <div className="self-end -mb-px flex-shrink-0 ml-1" style={{ filter: "drop-shadow(0 6px 12px rgba(0,0,0,0.55))" }}>
                      <RiderPhoto rider={r} size={84} />
                    </div>
                    <div className="min-w-0 flex-1 py-2.5 pl-2 pr-3">
                      <div className="flex items-start gap-2 min-w-0">
                        <RatingBox value={ovr} line={22} />
                        <span className="min-w-0 truncate text-[19px] font-bold uppercase italic tracking-tight pr-1" style={{ fontFamily: RAJ, lineHeight: "22px" }}>{r.name}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-1.5 min-w-0 text-xs" style={{ color: "rgba(255,255,255,0.75)" }}>
                        {r.nat && <span className="flex-shrink-0 flex"><CountryFlag nat={r.nat} width={17} /></span>}
                        <span className="truncate">{[txj("{0} años", r.age), txj("Pot. {0}", knownPotentialLabel(r, playerTeam))].join(" · ")}</span>
                      </div>
                      {/* De dónde viene: su categoría y, si ya ha corrido en la partida, su último equipo */}
                      {((from && hasChampionshipLogo(from)) || (r.history || []).length > 0) && (
                        <div className="flex items-center gap-2 mt-1 min-w-0 text-[11px]" style={{ color: COLORS.muted }}>
                          {from && hasChampionshipLogo(from) && <ChampionshipLogo categoryKey={from} area={420} maxHeight={14} maxWidth={52} className="flex-shrink-0" />}
                          {(r.history || []).length > 0 && <span className="truncate">{txj("Antes en {0}", lastTeamName(r))}</span>}
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2 mt-1.5">
                        <span className="text-xs" style={{ color: COLORS.muted }}>{tx("Valor")} <b className="italic text-sm pr-0.5" style={{ fontFamily: RAJ, color: COLORS.text }}>{compactMoney(r.marketValue)}</b></span>
                        <ChevronRight size={16} style={{ color: accent }} className="flex-shrink-0" />
                      </div>
                      <FutureBadge rider={r} marketNegotiations={marketNegotiations} hasTeam={false} />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )
      )}
      {expanded && alreadySigned > 0 && (
        <p className="text-xs mt-3" style={{ color: COLORS.muted }}>{txj("{0} agentes libres ya han firmado para la próxima temporada (búscalos en el buscador).", alreadySigned)}</p>
      )}
    </Panel>
  );
}


/**
 * General rider search — covers every rider in the game: all three
 * categories (your team, every rival, and every team in the other two
 * categories) plus every free agent, not just the current category's
 * free agents. The "Categoría" and "Estado del contrato" filters decide
 * which of those show up; everything else (name/team/nationality
 * search, age, CA, PA) is exactly the same filtering logic as before,
 * just applied over the wider list.
 *
 * Eligibility for actually signing/substituting a free agent (age <= 27
 * for Moto3, age <= 30 for Moto2, no limit for MotoGP — see
 * isFreeAgentEligibleForCategory) is intentionally NOT applied here —
 * this panel is for browsing/searching, so an ineligible free agent can
 * still be found and viewed even though they can't be fielded in that
 * category. That restriction is enforced where it matters: the sign
 * button in the rider profile and the substitute-selection screen.
 */
export function AdvancedFreeAgentSearch({ freeAgents, playerTeam, rivalTeams, otherCategories, category, accent, openProfile, marketNegotiations = [] }) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [contractFilter, setContractFilter] = useState("all"); // all | contracted | free
  const [categoryFilter, setCategoryFilter] = useState("all"); // all | <cada key de CATEGORY_ORDER> | free
  const [natFilter, setNatFilter] = useState("all"); // all | emoji de bandera del piloto (r.nat)
  const [genderFilter, setGenderFilter] = useState("all"); // all | M | F
  const [minAge, setMinAge] = useState(14);
  const [maxAge, setMaxAge] = useState(45);
  const [minCA, setMinCA] = useState(0);
  const [maxCA, setMaxCA] = useState(100);
  const [minPA, setMinPA] = useState(0);
  const [maxPA, setMaxPA] = useState(100);

  function teamEntries(t, categoryKey, isOwn = false) {
    return [
      ...t.riders.map((r) => ({ rider: r, teamName: teamDisplayName(t), team: t, categoryKey, isOwn })),
      ...Object.values(t.substitutes || {}).map((r) => ({ rider: r, teamName: teamDisplayName(t), team: t, categoryKey, isOwn })),
      // A test rider is a real signed rider like any other — see
      // utils/testRiders.js's own header comment — just doing a
      // different job while their contract lasts. They belong in the
      // search results exactly like a titular or a substitute would.
      ...(t.testRider ? [{ rider: t.testRider, teamName: teamDisplayName(t), team: t, categoryKey, isOwn }] : []),
    ];
  }

  const currentCategoryEntries = [
    ...teamEntries(playerTeam, category, true),
    ...rivalTeams.flatMap((t) => teamEntries(t, category)),
  ];
  const otherCategoryEntries = Object.entries(otherCategories || {}).flatMap(([key, catState]) =>
    (catState.teams || []).flatMap((t) => teamEntries(t, key))
  );
  // Bug fixed: a free agent's entry always carried categoryKey: null —
  // meaning signing one through this exact search screen (as opposed
  // to their own profile) told applyConfirmedNegotiations nothing
  // about which category they'd actually just finished racing in.
  // That silently broke _pendingHistoryEntry (utils/marketNegotiations.js):
  // it still ran (null !== the player's own category, so the "this is
  // a cross-category signing" check still passed), but looked up
  // standingsByCategory[null], which is always undefined — so the
  // rider's just-finished season was captured as nothing at all,
  // rather than actually being recorded. A rider still on a team
  // always carried their real categoryKey through teamEntries above;
  // a genuine free agent's own _fromCategoryKey (set the moment they
  // were released to the pool — see the many pool.push(...) call sites
  // in utils/transferMarket.js) is the exact same kind of information,
  // just for someone who happens to be between teams right now instead
  // of still on one.
  const freeAgentEntries = freeAgents.map((r) => ({ rider: r, teamName: null, categoryKey: r._fromCategoryKey || null, isOwn: false }));
  const allEntriesRaw = [...currentCategoryEntries, ...otherCategoryEntries, ...freeAgentEntries];
  // Bug fixed: a rider — most visibly a MotoGP factory team's own test
  // rider, but this protects everyone — could show up more than once
  // (reported up to 4x) if the SAME rider ends up reachable through
  // more than one of the three sources above at once (e.g. a stale
  // otherCategories[playedCategory] entry left over alongside the live
  // playerTeam/rivalTeams for that same category, from a career-mode
  // switch or an older save). No rider should ever legitimately appear
  // twice in a roster search no matter the underlying cause, so this
  // keeps only the FIRST entry found per rider id — current-category
  // sources are listed first above specifically so a rider's live,
  // active entry always wins over a stale duplicate rather than the
  // other way around.
  const seenRiderIds = new Set();
  const allEntries = allEntriesRaw.filter((e) => {
    if (seenRiderIds.has(e.rider.id)) return false;
    seenRiderIds.add(e.rider.id);
    return true;
  });

  // Every nationality actually present in the current search pool, so the
  // dropdown never shows a country with zero riders in it. Sorted by
  // display name (via countryIdFromEmoji) rather than by emoji, which
  // sorts arbitrarily and unhelpfully.
  const availableNats = [...new Set(allEntries.map((e) => e.rider.nat).filter(Boolean))]
    .sort((a, b) => (countryIdFromEmoji(a) || "").localeCompare(countryIdFromEmoji(b) || ""));

  const filtered = allEntries.filter((e) => {
    if (contractFilter === "contracted" && !e.teamName) return false;
    if (contractFilter === "free" && e.teamName) return false;
    if (categoryFilter === "free" && e.teamName) return false;
    if (CATEGORY_ORDER.includes(categoryFilter) && e.categoryKey !== categoryFilter) return false;
    const r = e.rider;
    if (natFilter !== "all" && r.nat !== natFilter) return false;
    if (genderFilter !== "all" && (r.gender || "M") !== genderFilter) return false;
    const ca = overallRating(r);
    if (r.age < minAge || r.age > maxAge) return false;
    if (ca < minCA || ca > maxCA) return false;
    if (!matchesPotentialFilter(r, playerTeam, e.isOwn, minPA, maxPA)) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const teamNameForSearch = e.teamName || lastTeamName(r);
      if (!r.name.toLowerCase().includes(q) && !teamNameForSearch.toLowerCase().includes(q) && !(r.nat || "").includes(q)) return false;
    }
    return true;
  }).sort((a, b) => overallRating(b.rider) - overallRating(a.rider));

  const activeFilters = [categoryFilter !== "all", natFilter !== "all", genderFilter !== "all", contractFilter !== "all",
    minAge !== 14 || maxAge !== 45, minCA !== 0 || maxCA !== 100, minPA !== 0 || maxPA !== 100].filter(Boolean).length;
  const resetFilters = () => {
    setCategoryFilter("all"); setNatFilter("all"); setGenderFilter("all"); setContractFilter("all");
    setMinAge(14); setMaxAge(45); setMinCA(0); setMaxCA(100); setMinPA(0); setMaxPA(100);
  };
  const catChip = (key, content, label) => {
    const active = categoryFilter === key;
    return (
      <button key={key} type="button" onClick={() => setCategoryFilter(key)} aria-pressed={active} aria-label={label} title={label}
        className="h-9 px-2 rounded flex items-center justify-center min-w-0 hover:brightness-125 transition"
        style={{ background: active ? withAlpha(accent, 0.2) : "rgba(11,13,17,0.6)", border: `1px solid ${active ? accent : COLORS.rule}` }}>
        {content}
      </button>
    );
  };

  return (
    <Panel title={tx("Buscador avanzado de pilotos")} icon={Search} accent={accent}>
      <div className="relative overflow-hidden flex items-center gap-2 mb-3 rounded-lg pl-4 pr-3 h-11 transition-colors" style={{ background: "rgba(11,13,17,0.7)", border: `1px solid ${COLORS.rule}` }}>
        <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: accent }} />
        <Search size={15} style={{ color: COLORS.muted }} />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tx("Nombre, escudería o nacionalidad…")}
          className="flex-1 min-w-0 bg-transparent outline-none text-sm" style={{ color: COLORS.text }} />
      </div>

      <div className="flex items-center gap-2 mb-3">
        <button onClick={() => setFiltersOpen((v) => !v)}
          className="flex items-center gap-2 h-9 px-3 rounded-lg text-sm font-bold uppercase italic tracking-wide transition hover:brightness-125"
          style={{ background: filtersOpen ? withAlpha(accent, 0.18) : "rgba(11,13,17,0.6)", border: `1px solid ${filtersOpen ? accent : COLORS.rule}`, color: COLORS.text, fontFamily: RAJ }}>
          <span className="pr-0.5">{tx("Filtros")}</span>
          {activeFilters > 0 && <span className="text-[11px] font-bold not-italic px-1.5 rounded" style={{ background: accent, color: "#12151A" }}>{activeFilters}</span>}
          {filtersOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
        {activeFilters > 0 && (
          <button onClick={resetFilters} className="text-xs font-semibold underline-offset-2 hover:underline" style={{ color: COLORS.muted }}>{tx("Quitar filtros")}</button>
        )}
        <span className="ml-auto text-xs" style={{ color: COLORS.muted }}>
          <b className="text-base italic pr-0.5" style={{ fontFamily: RAJ, color: COLORS.text }}>{filtered.length}</b> {tx("pilotos")}
        </span>
      </div>

      {filtersOpen && (
        <div className="rounded-xl p-3 sm:p-4 mb-3 space-y-4" style={{ background: "rgba(11,13,17,0.35)", border: `1px solid ${COLORS.rule}` }}>
          <div>
            <FilterLabel accent={accent}>{tx("Categoría")}</FilterLabel>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
              {catChip("all", <span className="text-xs font-bold uppercase italic pr-0.5" style={{ fontFamily: RAJ, color: categoryFilter === "all" ? COLORS.text : COLORS.muted }}>{tx("Todas")}</span>, tx("Todas"))}
              {catChip("free", <span className="text-xs font-bold uppercase italic truncate pr-0.5" style={{ fontFamily: RAJ, color: categoryFilter === "free" ? COLORS.text : COLORS.muted }}>{tx("Libres")}</span>, tx("Pilotos libres"))}
              {CATEGORY_ORDER.map((ck) => catChip(ck,
                <ChampionshipLogo categoryKey={ck} area={900} maxHeight={22} style={{ opacity: categoryFilter === ck ? 1 : 0.6 }} />,
                CATEGORY_DATA[ck].label))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <FilterLabel accent={accent}>{tx("País de procedencia")}</FilterLabel>
              <NationalityPicker value={{ value: natFilter, onChange: setNatFilter }} options={availableNats} accent={accent} />
            </div>
            <div>
              <FilterLabel accent={accent}>{tx("Sexo")}</FilterLabel>
              <Segmented value={genderFilter} onChange={setGenderFilter} accent={accent} options={[["all", tx("Todos")], ["M", tx("Hombre")], ["F", tx("Mujer")]]} />
            </div>
            <div>
              <FilterLabel accent={accent}>{tx("Estado del contrato")}</FilterLabel>
              <Segmented value={contractFilter} onChange={setContractFilter} accent={accent} options={[["all", tx("Todos")], ["contracted", tx("Con equipo")], ["free", tx("Libres")]]} />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <RangeRow label={tx("Edad")} min={minAge} max={maxAge} onMin={setMinAge} onMax={setMaxAge} accent={accent} />
            <RangeRow label={tx("Media")} min={minCA} max={maxCA} onMin={setMinCA} onMax={setMaxCA} accent={accent} />
            <RangeRow label={tx("Potencial (conocido)")} min={minPA} max={maxPA} onMin={setMinPA} onMax={setMaxPA} accent={accent} />
          </div>
        </div>
      )}

      <div className="space-y-1.5 pr-0.5" style={{ maxHeight: 460, overflowY: "auto" }}>
        {filtered.map((e) => {
          const color = e.team?.color || COLORS.muted;
          const ovr = overallRating(e.rider);
          return (
            <button key={e.rider.id} onClick={() => openProfile(e.rider, e.teamName || "Agente libre", e.categoryKey)}
              className="relative overflow-hidden w-full text-left flex items-center gap-2.5 rounded-lg pl-3 pr-3 py-2 transition hover:brightness-125 active:scale-[0.995]"
              style={{ background: e.team ? teamGradient(color, 0.55) : COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
              <span className="absolute left-0 inset-y-0 w-1" style={{ background: e.team ? color : COLORS.rule }} />
              <RatingBox value={ovr} line={26} />
              <span className="flex-shrink-0 rounded-md overflow-hidden" style={{ width: 40, height: 40, background: "rgba(11,13,17,0.5)" }}>
                <RiderPhoto rider={e.rider} size={40} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 min-w-0">
                  {e.rider.nat && <span className="flex-shrink-0 flex"><CountryFlag nat={e.rider.nat} width={16} /></span>}
                  <span className="truncate text-[15px] font-bold uppercase italic pr-1" style={{ fontFamily: RAJ, color: COLORS.text }}>{e.rider.name}</span>
                </span>
                <span className="flex items-center gap-1.5 mt-0.5 min-w-0 text-xs" style={{ color: COLORS.muted }}>
                  {e.team && <TeamLogo team={e.team} size={16} />}
                  <span className="truncate">{tx(e.teamName || "Agente libre")}</span>
                  {e.categoryKey && hasChampionshipLogo(e.categoryKey) && <ChampionshipLogo categoryKey={e.categoryKey} area={360} maxHeight={13} maxWidth={46} className="flex-shrink-0 ml-0.5" style={{ opacity: 0.85 }} />}
                </span>
                <FutureBadge rider={e.rider} marketNegotiations={marketNegotiations} hasTeam={!!e.teamName} />
              </span>
              <span className="flex-shrink-0 text-right leading-tight">
                <span className="block text-[10px] uppercase tracking-wider font-semibold" style={{ color: COLORS.muted, fontFamily: RAJ }}>{tx("Pot.")}</span>
                <span className="block text-base font-bold italic pr-0.5" style={{ fontFamily: RAJ, color: COLORS.text }}>{knownPotentialLabel(e.rider, playerTeam, e.isOwn)}</span>
                <span className="block text-[11px]" style={{ color: COLORS.muted }}>{txj("{0} años", e.rider.age)}</span>
              </span>
            </button>
          );
        })}
        {filtered.length === 0 && <p className="text-sm" style={{ color: COLORS.muted }}>{tx("Ningún piloto coincide con la búsqueda/filtros.")}</p>}
      </div>
    </Panel>
  );
}
