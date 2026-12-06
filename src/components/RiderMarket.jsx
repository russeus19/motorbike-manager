import { useState } from "react";
import { ChevronDown, ChevronRight, ChevronUp, Search, Users } from "lucide-react";
import { CountryFlag } from "./CountryFlag.jsx";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { OverallBadge, Panel } from "./UIPrimitives.jsx";
import { CATEGORY_DATA, CATEGORY_ORDER } from "../data/categories.js";
import { COLORS } from "../data/colors.js";
import { countryIdFromEmoji } from "../data/countryFlags.js";
import { isFreeAgentEligibleForCategory, lastTeamName, overallRating } from "../utils/riders.js";
import { knownPotentialLabel, matchesPotentialFilter } from "../utils/scouting.js";
import { teamDisplayName } from "../utils/teamNaming.js";
import { tx, txj } from "../i18n/index.js";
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
  return <span className="inline-block text-[10px] px-1.5 py-0.5 rounded-full mt-1 truncate max-w-full" style={{ border: `1px solid ${color}`, color }}>{text}</span>;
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
        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm transition-colors"
        style={{ background: COLORS.panel2, border: `1px solid ${open ? accent : COLORS.rule}`, color: COLORS.text }}>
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
          <span className="font-mono text-xs px-1.5 py-0.5 rounded-full" style={{ background: `${accent}1F`, color: accent }}>{sorted.length}</span>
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
            {sorted.map((r, i) => (
              <button key={r.id} onClick={() => openProfile(r, "Agente libre", r._fromCategoryKey || null)}
                className="relative min-w-0 text-left rounded-2xl border p-3.5 pr-11 transition-transform duration-150 active:scale-[0.98] hover:scale-[1.012] group"
                style={{ background: COLORS.panel2, borderColor: COLORS.rule, animation: "freeAgentCardIn 0.4s ease-out both", animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                <div className="flex items-center gap-2.5 mb-2">
                  <RiderPhoto rider={r} size={44} shape="circle" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold flex items-center gap-1.5 min-w-0">
                      {r.nat && <span className="shrink-0 flex"><CountryFlag nat={r.nat} width={15} /></span>}
                      <span className="truncate pr-0.5">{r.name}</span>
                      <span className="shrink-0"><OverallBadge value={overallRating(r)} accent={accent} /></span>
                    </div>
                    <div className="text-xs truncate mt-0.5" style={{ color: COLORS.muted }}>{txj("{0} años · PA {1} · antes en {2}", r.age, knownPotentialLabel(r, playerTeam), lastTeamName(r))}</div>
                  </div>
                </div>
                <div className="text-xs font-mono" style={{ color: COLORS.muted }}>{tx("Valor:")} <span style={{ color: COLORS.text }}>€{(r.marketValue || 0).toLocaleString()}</span></div>
                <FutureBadge rider={r} marketNegotiations={marketNegotiations} hasTeam={false} />

                <div className="absolute top-3 right-3 flex items-center justify-center rounded-full transition-transform duration-150 group-hover:translate-x-0.5" style={{ width: 24, height: 24, border: `1px solid ${accent}` }}>
                  <ChevronRight size={12} style={{ color: accent }} />
                </div>
              </button>
            ))}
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
      ...t.riders.map((r) => ({ rider: r, teamName: teamDisplayName(t), categoryKey, isOwn })),
      ...Object.values(t.substitutes || {}).map((r) => ({ rider: r, teamName: teamDisplayName(t), categoryKey, isOwn })),
      // A test rider is a real signed rider like any other — see
      // utils/testRiders.js's own header comment — just doing a
      // different job while their contract lasts. They belong in the
      // search results exactly like a titular or a substitute would.
      ...(t.testRider ? [{ rider: t.testRider, teamName: teamDisplayName(t), categoryKey, isOwn }] : []),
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

  return (
    <Panel title={tx("Buscador avanzado de pilotos")} icon={Search} accent={accent}>
      <div className="flex items-center gap-2 mb-3 rounded-xl px-3 py-2.5 transition-colors" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
        <Search size={14} style={{ color: COLORS.muted }} />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tx("Nombre, escudería o nacionalidad…")}
          className="flex-1 bg-transparent outline-none text-sm" style={{ color: COLORS.text }} />
      </div>

      <button onClick={() => setFiltersOpen((v) => !v)}
        className="w-full flex items-center justify-between text-xs font-semibold mb-3 px-1 py-1 rounded-lg transition-colors"
        style={{ color: COLORS.muted }}>
        <span>{tx("Filtros")}</span>
        {filtersOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {filtersOpen && (
        <div className="rounded-xl p-3 mb-3" style={{ background: "rgba(255,255,255,0.015)", border: `1px solid ${COLORS.rule}` }}>
          <label className="flex flex-col gap-1.5 mb-3 text-xs" style={{ color: COLORS.muted }}>{tx("Categoría")}<select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 rounded-xl text-sm" style={{ background: COLORS.panel2, color: COLORS.text, border: `1px solid ${COLORS.rule}` }}>
              <option value="all">{tx("Todas")}</option>
              {CATEGORY_ORDER.map((ck) => (
                <option key={ck} value={ck}>{CATEGORY_DATA[ck].label}</option>
              ))}
              <option value="free">{tx("Pilotos libres")}</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5 mb-3 text-xs" style={{ color: COLORS.muted }}>{tx("País de procedencia")}<NationalityPicker value={{ value: natFilter, onChange: setNatFilter }} options={availableNats} accent={accent} />
          </label>
          <label className="flex flex-col gap-1.5 mb-3 text-xs" style={{ color: COLORS.muted }}>{tx("Sexo")}<select value={genderFilter} onChange={(e) => setGenderFilter(e.target.value)}
              className="px-3 py-2 rounded-xl text-sm" style={{ background: COLORS.panel2, color: COLORS.text, border: `1px solid ${COLORS.rule}` }}>
              <option value="all">{tx("Todos")}</option>
              <option value="M">{tx("Hombre")}</option>
              <option value="F">{tx("Mujer")}</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5 mb-3 text-xs" style={{ color: COLORS.muted }}>{tx("Estado del contrato")}<select value={contractFilter} onChange={(e) => setContractFilter(e.target.value)}
              className="px-3 py-2 rounded-xl text-sm" style={{ background: COLORS.panel2, color: COLORS.text, border: `1px solid ${COLORS.rule}` }}>
              <option value="all">{tx("Todos")}</option>
              <option value="contracted">{tx("Con contrato")}</option>
              <option value="free">{tx("Sin contrato (Pilotos libres)")}</option>
            </select>
          </label>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <label className="flex flex-col gap-1" style={{ color: COLORS.muted }}>{tx("Edad mín.")}<input type="number" value={minAge} onChange={(e) => setMinAge(Number(e.target.value))} className="px-2 py-1.5 rounded-lg" style={{ background: COLORS.panel2, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
            </label>
            <label className="flex flex-col gap-1" style={{ color: COLORS.muted }}>{tx("Edad máx.")}<input type="number" value={maxAge} onChange={(e) => setMaxAge(Number(e.target.value))} className="px-2 py-1.5 rounded-lg" style={{ background: COLORS.panel2, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
            </label>
            <div />
            <label className="flex flex-col gap-1" style={{ color: COLORS.muted }}>{tx("CA mín.")}<input type="number" value={minCA} onChange={(e) => setMinCA(Number(e.target.value))} className="px-2 py-1.5 rounded-lg" style={{ background: COLORS.panel2, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
            </label>
            <label className="flex flex-col gap-1" style={{ color: COLORS.muted }}>{tx("CA máx.")}<input type="number" value={maxCA} onChange={(e) => setMaxCA(Number(e.target.value))} className="px-2 py-1.5 rounded-lg" style={{ background: COLORS.panel2, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
            </label>
            <div />
            <label className="flex flex-col gap-1" style={{ color: COLORS.muted }}>{tx("PA mín. (conocido)")}<input type="number" value={minPA} onChange={(e) => setMinPA(Number(e.target.value))} className="px-2 py-1.5 rounded-lg" style={{ background: COLORS.panel2, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
            </label>
            <label className="flex flex-col gap-1" style={{ color: COLORS.muted }}>{tx("PA máx. (conocido)")}<input type="number" value={maxPA} onChange={(e) => setMaxPA(Number(e.target.value))} className="px-2 py-1.5 rounded-lg" style={{ background: COLORS.panel2, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
            </label>
          </div>
        </div>
      )}

      <div className="space-y-2" style={{ maxHeight: 340, overflowY: "auto" }}>
        {filtered.map((e) => (
          <button key={e.rider.id} onClick={() => openProfile(e.rider, e.teamName || "Agente libre", e.categoryKey)}
            className="w-full text-left flex items-center justify-between rounded-xl px-3 py-2.5 transition-transform duration-150 active:scale-[0.98] hover:scale-[1.006]"
            style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
            <span className="flex items-center gap-2.5 text-sm min-w-0">
              <RiderPhoto rider={e.rider} size={38} shape="circle" />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 truncate">
                  {e.rider.nat && <CountryFlag nat={e.rider.nat} width={16} />}
                  {e.rider.name} <OverallBadge value={overallRating(e.rider)} accent={accent} />
                </span>
                <span className="block text-xs truncate mt-0.5" style={{ color: COLORS.muted }}>
                  {tx(e.teamName || "Agente libre")}{e.categoryKey ? ` · ${CATEGORY_DATA[e.categoryKey]?.label}` : ""}
                </span>
                <FutureBadge rider={e.rider} marketNegotiations={marketNegotiations} hasTeam={!!e.teamName} />
              </span>
            </span>
            <span className="text-xs font-mono flex-shrink-0 ml-2" style={{ color: COLORS.muted }}>{txj("PA {0} · {1}a", knownPotentialLabel(e.rider, playerTeam, e.isOwn), e.rider.age)}</span>
          </button>
        ))}
        {filtered.length === 0 && <p className="text-sm" style={{ color: COLORS.muted }}>{tx("Ningún piloto coincide con la búsqueda/filtros.")}</p>}
      </div>
    </Panel>
  );
}

