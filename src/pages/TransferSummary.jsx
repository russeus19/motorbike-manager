import { useMemo, useState } from "react";
import { ArrowDown, ArrowLeftRight, ArrowUp, ChevronRight, DoorOpen, Flag, PenLine, RefreshCw } from "lucide-react";
import { CategoryTabSelector } from "../components/CategoryTabSelector.jsx";
import { CATEGORY_DATA } from "../data/categories.js";
import { COLORS } from "../data/colors.js";
import { MARKET_LOG_ORDER, MARKET_LOG_TITLES } from "../data/marketLogMeta.js";
import { RiderPhoto } from "../components/RiderPhoto.jsx";
import { teamDisplayName } from "../utils/teamNaming.js";
import { tx, txj } from "../i18n/index.js";

// Cada tipo de movimiento con su icono y su color (los mismos tonos del juego)
const TYPE_META = {
  ascenso: { Icon: ArrowUp, color: COLORS.success },
  descenso: { Icon: ArrowDown, color: COLORS.danger },
  fichaje: { Icon: PenLine, color: COLORS.gold },
  renovacion: { Icon: RefreshCw, color: COLORS.ice },
  salida: { Icon: DoorOpen, color: COLORS.muted },
  retiro: { Icon: Flag, color: COLORS.muted },
};
// Movimientos que entran en "Lo más sonado"
const HEADLINE_TYPES = ["ascenso", "descenso", "fichaje"];

const catLabel = (ck) => CATEGORY_DATA[ck]?.label || ck;

function TeamChip({ team, fallbackName, muted = false }) {
  const name = team ? teamDisplayName(team) : fallbackName;
  if (!name) return null;
  return (
    <span className="inline-flex items-center gap-1.5 min-w-0 rounded-md px-2 py-0.5 text-xs font-semibold"
      style={{ background: COLORS.bg, border: `1px solid ${COLORS.rule}`, color: muted ? COLORS.muted : COLORS.text, fontFamily: "Rajdhani, sans-serif" }}>
      <span className="rounded-full flex-shrink-0" style={{ width: 8, height: 8, background: team?.color || COLORS.muted }} />
      <span className="truncate">{name}</span>
    </span>
  );
}

function CategoryRoute({ from, to, color }) {
  if (!from || !to || from === to) return null;
  return (
    <span className="text-[11px] font-semibold tracking-wide whitespace-nowrap" style={{ color, fontFamily: "Rajdhani, sans-serif" }}>
      {catLabel(from)} ▸ {catLabel(to)}
    </span>
  );
}

/** La línea "de dónde a dónde" de cada movimiento */
function MoveRoute({ type, e, teamById }) {
  const fromTeam = e.fromTeamId ? teamById[e.fromTeamId] : null;
  const toTeam = e.toTeamId ? teamById[e.toTeamId] : null;
  const endTeam = e.endTeamId ? teamById[e.endTeamId] : null;
  const arrow = <ChevronRight size={14} className="flex-shrink-0" style={{ color: COLORS.muted }} />;
  const yearsTxt = e.years ? txj("{0} temporada{1}", e.years, e.years === 1 ? "" : "s") : null;

  if (type === "renovacion") {
    const team = toTeam || fromTeam;
    if (!team && !e.toTeamName) return null;
    return (
      <div className="flex items-center gap-2 flex-wrap">
        <TeamChip team={team} fallbackName={e.toTeamName} />
        {yearsTxt && <span className="text-xs" style={{ color: COLORS.muted }}>{yearsTxt}</span>}
      </div>
    );
  }
  if (type === "retiro") {
    return (
      <div className="flex items-center gap-2 flex-wrap">
        {fromTeam && <TeamChip team={fromTeam} />}
        <span className="text-xs" style={{ color: COLORS.muted }}>{tx("Cuelga el casco")}</span>
      </div>
    );
  }
  if (type === "salida") {
    if (!fromTeam) return null;
    return (
      <div className="flex items-center gap-2 flex-wrap">
        <TeamChip team={fromTeam} muted />
        {arrow}
        {endTeam ? <TeamChip team={endTeam} /> : <span className="text-xs" style={{ color: COLORS.muted }}>{tx("Sin equipo")}</span>}
        {endTeam && e.endCat && e.endCat !== e.fromCat && <CategoryRoute from={e.fromCat} to={e.endCat} color={COLORS.muted} />}
      </div>
    );
  }
  // Ascensos, bajadas y fichajes
  if (!toTeam && !e.toTeamName) return null;
  return (
    <div className="flex items-center gap-2 flex-wrap">
      {(fromTeam || e.fromTeamName)
        ? <TeamChip team={fromTeam} fallbackName={e.fromTeamName} muted />
        : <span className="text-xs" style={{ color: COLORS.muted }}>{tx("Libre")}</span>}
      {arrow}
      <TeamChip team={toTeam} fallbackName={e.toTeamName} />
      <CategoryRoute from={e.fromCat} to={e.toCat} color={TYPE_META[type]?.color || COLORS.muted} />
    </div>
  );
}

function RiderName({ e, tab, onOpenRiderProfileById, big = false }) {
  const cls = `${big ? "text-lg leading-tight break-words" : "text-sm truncate"} font-bold`;
  const style = { color: COLORS.text, fontFamily: "Rajdhani, sans-serif" };
  if (e.personId && onOpenRiderProfileById) {
    return <button onClick={() => onOpenRiderProfileById(e.personId, tab)} className={`${cls} hover:underline text-left`} style={style}>{e.riderName}</button>;
  }
  return <span className={cls} style={style}>{e.riderName}</span>;
}

function MoveRow({ type, e, tab, teamById, onOpenRiderProfileById }) {
  const structured = !!(e.fromTeamId || e.toTeamId || e.toTeamName || e.endTeamId);
  return (
    <li className="flex items-center gap-3 rounded-xl px-3 py-2.5" style={{ background: COLORS.panel2 }}>
      {e.riderId && <RiderPhoto riderId={e.riderId} size={40} shape="circle" className="flex-shrink-0" />}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 min-w-0">
          {e.riderName ? <RiderName e={e} tab={tab} onOpenRiderProfileById={onOpenRiderProfileById} /> : null}
          {e.lastMinute && (
            <span className="text-[10px] font-semibold rounded px-1.5 py-0.5 flex-shrink-0" style={{ color: COLORS.gold, border: `1px solid ${COLORS.gold}55` }}>
              {tx("Última hora")}
            </span>
          )}
        </div>
        <div className="mt-1">
          {structured
            ? <MoveRoute type={type} e={e} teamById={teamById} />
            : <span className="text-xs" style={{ color: COLORS.muted }}>{e.text}</span>}
        </div>
      </div>
    </li>
  );
}

export function MarketSummaryScreen({ summary, onContinue, onOpenRiderProfileById, teams = [], freeAgents = [], initialCategory = "motogp" }) {
  const [tab, setTab] = useState(summary[initialCategory] ? initialCategory : "motogp");
  const [filter, setFilter] = useState(null);
  const groups = summary[tab] || {};
  const totalForTab = (catGroups) => MARKET_LOG_ORDER.reduce((s, key) => s + (catGroups[key]?.length || 0), 0);
  const isEmpty = MARKET_LOG_ORDER.every((key) => !groups[key]?.length);

  const teamById = useMemo(() => Object.fromEntries(teams.map((t) => [t.id, t])), [teams]);
  const prestigeById = useMemo(() => {
    const m = {};
    [...teams.flatMap((t) => [...(t.riders || []), t.testRider].filter(Boolean)), ...freeAgents].forEach((r) => { m[r.id] = r.prestige ?? 0; });
    return m;
  }, [teams, freeAgents]);

  // Lo más sonado: los movimientos de los pilotos con más nombre
  const headline = useMemo(() => HEADLINE_TYPES
    .flatMap((type) => (groups[type] || []).map((e) => ({ type, e })))
    .filter(({ e }) => e.personId)
    .sort((a, b) => (prestigeById[b.e.personId] ?? 0) - (prestigeById[a.e.personId] ?? 0))
    .slice(0, 3), [groups, prestigeById]);

  const changeTab = (ck) => { setTab(ck); setFilter(null); };
  const visibleKeys = MARKET_LOG_ORDER.filter((key) => groups[key]?.length && (!filter || filter === key));

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <div className="flex items-center gap-2 mb-1">
        <ArrowLeftRight size={20} style={{ color: COLORS.gold }} />
        <span className="text-xs tracking-[0.2em] uppercase" style={{ color: COLORS.muted }}>{tx("Resumen del mercado")}</span>
      </div>
      <h2 className="text-3xl font-bold mb-4" style={{ fontFamily: "Rajdhani, sans-serif" }}>{tx("Así queda la parrilla")}</h2>

      <CategoryTabSelector value={tab} onChange={changeTab} accent={COLORS.gold}
        renderExtra={(ck) => `(${totalForTab(summary[ck] || {})})`} />

      {isEmpty && (
        <p className="text-sm mb-6" style={{ color: COLORS.muted }}>{tx("No hubo movimientos de mercado reseñables en esta categoría.")}</p>
      )}

      {!isEmpty && (
        <>
          {/* Contadores: también sirven de filtro */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-5">
            {MARKET_LOG_ORDER.map((key) => {
              const n = groups[key]?.length || 0;
              const { Icon, color } = TYPE_META[key];
              const active = filter === key;
              return (
                <button key={key} disabled={!n} onClick={() => setFilter(active ? null : key)}
                  className="rounded-xl px-2 py-2 text-left transition-colors disabled:opacity-35"
                  style={{ background: active ? `${color}22` : COLORS.panel, border: `1px solid ${active ? color : COLORS.rule}` }}>
                  <div className="flex items-center gap-1.5">
                    <Icon size={14} style={{ color }} />
                    <span className="text-xl font-bold leading-none" style={{ fontFamily: "Rajdhani, sans-serif", color: COLORS.text }}>{n}</span>
                  </div>
                  <div className="text-[11px] mt-1 truncate" style={{ color: COLORS.muted }}>{MARKET_LOG_TITLES[key]}</div>
                </button>
              );
            })}
          </div>

          {/* Lo más sonado */}
          {!filter && headline.length > 0 && (
            <div className="mb-5">
              <h3 className="text-xs tracking-widest uppercase font-semibold mb-2" style={{ color: COLORS.gold, fontFamily: "Rajdhani, sans-serif" }}>{tx("Lo más sonado")}</h3>
              <div className={`grid gap-2 ${headline.length === 3 ? "sm:grid-cols-3" : headline.length === 2 ? "sm:grid-cols-2" : ""}`}>
                {headline.map(({ type, e }, i) => {
                  const { Icon, color } = TYPE_META[type];
                  const toTeam = e.toTeamId ? teamById[e.toTeamId] : null;
                  return (
                    <div key={i} className="rounded-2xl p-3 relative overflow-hidden"
                      style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}`, boxShadow: "0 4px 14px rgba(0,0,0,0.18)" }}>
                      <div className="absolute inset-x-0 top-0" style={{ height: 3, background: toTeam?.color || color }} />
                      <div className="flex items-center gap-3">
                        {e.riderId && <RiderPhoto riderId={e.riderId} size={52} shape="circle" className="flex-shrink-0" />}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color, fontFamily: "Rajdhani, sans-serif" }}>
                            <Icon size={12} /> {MARKET_LOG_TITLES[type]}
                          </div>
                          <RiderName e={e} tab={tab} onOpenRiderProfileById={onOpenRiderProfileById} big />
                        </div>
                      </div>
                      <div className="mt-2">
                        <MoveRoute type={type} e={e} teamById={teamById} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Movimientos por tipo */}
          <div className="space-y-4 mb-6">
            {visibleKeys.map((key) => {
              const { Icon, color } = TYPE_META[key];
              return (
                <section key={key}>
                  <div className="flex items-center gap-2 mb-2">
                    <Icon size={14} style={{ color }} />
                    <h3 className="text-xs tracking-widest uppercase font-semibold" style={{ color, fontFamily: "Rajdhani, sans-serif" }}>
                      {MARKET_LOG_TITLES[key]}
                    </h3>
                    <span className="text-xs" style={{ color: COLORS.muted }}>{groups[key].length}</span>
                    <div className="flex-1 h-px" style={{ background: COLORS.rule }} />
                  </div>
                  <ul className="space-y-1.5">
                    {groups[key].map((e, i) => (
                      <MoveRow key={i} type={key} e={e} tab={tab} teamById={teamById} onOpenRiderProfileById={onOpenRiderProfileById} />
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </>
      )}

      <button onClick={onContinue}
        className="w-full py-3 rounded-md font-semibold flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
        style={{ background: COLORS.gold, color: "#12151A", fontFamily: "Rajdhani, sans-serif" }}>{tx("Empezar la nueva temporada")} <ChevronRight size={18} />
      </button>
    </div>
  );
}
