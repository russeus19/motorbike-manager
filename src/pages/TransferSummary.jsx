import { useMemo, useState } from "react";
import { ArrowDown, ArrowLeftRight, ArrowUp, ChevronRight, DoorOpen, Flag, PenLine, RefreshCw } from "lucide-react";
import { CategoryTabSelector } from "../components/CategoryTabSelector.jsx";
import { CATEGORY_DATA } from "../data/categories.js";
import { COLORS } from "../data/colors.js";
import { MARKET_LOG_ORDER, MARKET_LOG_TITLES } from "../data/marketLogMeta.js";
import { RiderPhoto } from "../components/RiderPhoto.jsx";
import { TeamLogo } from "../components/TeamLogo.jsx";
import { BroadcastHeader, GhostNumber, RAJ, SCANLINES, SectionBar, SlantTag, teamGradient, withAlpha } from "../components/Broadcast.jsx";
import { teamDisplayName } from "../utils/teamNaming.js";
import { tx, txj } from "../i18n/index.js";

// Cada tipo de movimiento con su icono y su color (los tonos del juego)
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

/** Logo + nombre de un equipo (o solo el nombre si no lo tenemos) */
function TeamMark({ team, fallbackName, size = 22, muted = false, showName = true }) {
  const name = team ? teamDisplayName(team) : fallbackName;
  if (!name) return null;
  return (
    <span className="inline-flex items-center gap-1.5 min-w-0 max-w-full">
      {team && <TeamLogo team={team} size={size} className="flex-shrink-0" />}
      {showName && <span className="truncate text-xs font-semibold" style={{ color: muted ? COLORS.muted : COLORS.text, fontFamily: RAJ }}>{name}</span>}
    </span>
  );
}

function CategoryRoute({ from, to, color }) {
  if (!from || !to || from === to) return null;
  return <SlantTag color={withAlpha(color, 0.18)} textColor={color}>{catLabel(from)} ▸ {catLabel(to)}</SlantTag>;
}

/** La línea "de dónde a dónde" de cada movimiento */
function MoveRoute({ type, e, teamById, logo = 22 }) {
  const fromTeam = e.fromTeamId ? teamById[e.fromTeamId] : null;
  const toTeam = e.toTeamId ? teamById[e.toTeamId] : null;
  const endTeam = e.endTeamId ? teamById[e.endTeamId] : null;
  const arrow = <ChevronRight size={16} className="flex-shrink-0" style={{ color: TYPE_META[type]?.color || COLORS.muted }} />;
  const yearsTxt = e.years ? txj("{0} temporada{1}", e.years, e.years === 1 ? "" : "s") : null;
  const note = (t) => <span className="text-xs" style={{ color: COLORS.muted }}>{t}</span>;

  if (type === "renovacion") {
    const team = toTeam || fromTeam;
    if (!team && !e.toTeamName) return null;
    return <div className="flex flex-col gap-1 min-w-0"><div className="flex items-center min-w-0"><TeamMark team={team} fallbackName={e.toTeamName} size={logo} /></div>{yearsTxt && note(yearsTxt)}</div>;
  }
  if (type === "retiro") {
    return <div className="flex items-center gap-2 flex-wrap">{fromTeam && <TeamMark team={fromTeam} size={logo} muted />}{note(tx("Cuelga el casco"))}</div>;
  }
  // Origen en una línea y destino en la siguiente: así los nombres largos
  // no parten la fila en líneas sueltas y todas las tarjetas quedan iguales
  const line = (children) => <div className="flex items-center gap-1 min-w-0">{children}</div>;
  if (type === "salida") {
    if (!fromTeam) return null;
    return (
      <div className="flex flex-col gap-1 min-w-0">
        {line(<TeamMark team={fromTeam} size={logo} muted />)}
        {line(<>{arrow}{endTeam ? <TeamMark team={endTeam} size={logo} /> : note(tx("Sin equipo"))}</>)}
        {endTeam && e.endCat && e.endCat !== e.fromCat && <div><CategoryRoute from={e.fromCat} to={e.endCat} color={COLORS.muted} /></div>}
      </div>
    );
  }
  if (!toTeam && !e.toTeamName) return null;
  return (
    <div className="flex flex-col gap-1 min-w-0">
      {line((fromTeam || e.fromTeamName) ? <TeamMark team={fromTeam} fallbackName={e.fromTeamName} size={logo} muted /> : note(tx("Libre")))}
      {line(<>{arrow}<TeamMark team={toTeam} fallbackName={e.toTeamName} size={logo} /></>)}
      {e.fromCat && e.toCat && e.fromCat !== e.toCat && <div className="mt-0.5"><CategoryRoute from={e.fromCat} to={e.toCat} color={TYPE_META[type]?.color || COLORS.muted} /></div>}
    </div>
  );
}

function RiderName({ e, tab, onOpenRiderProfileById, className = "" }) {
  const style = { color: COLORS.text, fontFamily: RAJ };
  const cls = `font-bold uppercase italic tracking-tight ${className}`;
  if (e.personId && onOpenRiderProfileById) {
    return <button onClick={() => onOpenRiderProfileById(e.personId, tab)} className={`${cls} hover:underline text-left`} style={style}>{e.riderName}</button>;
  }
  return <span className={cls} style={style}>{e.riderName}</span>;
}

/** Equipo con el que se queda (o al que llega) el piloto: su color manda */
function destTeamOf(e, teamById) {
  return (e.toTeamId && teamById[e.toTeamId]) || (e.endTeamId && teamById[e.endTeamId]) || (e.fromTeamId && teamById[e.fromTeamId]) || null;
}

/** Ficha grande de "Lo más sonado" */
function HeadlineCard({ type, e, tab, teamById, riderById, onOpenRiderProfileById }) {
  const { Icon, color } = TYPE_META[type];
  const dest = destTeamOf(e, teamById);
  const rider = riderById[e.personId];
  return (
    <div className="relative overflow-hidden rounded-2xl min-h-[150px]"
      style={{ background: teamGradient(dest?.color), border: `1px solid ${withAlpha(dest?.color, 0.45)}`, boxShadow: "0 10px 30px rgba(0,0,0,0.35)" }}>
      <div className="absolute inset-0" style={{ background: SCANLINES }} />
      <GhostNumber number={rider?.number} riderId={e.riderId} imgSize={200} imgClassName="-right-6 -bottom-11" className="right-2 -bottom-3 text-[110px]" />
      <div className="absolute inset-x-0 top-0 h-1" style={{ background: dest?.color || color }} />
      <div className="relative flex items-end gap-1 h-full">
        <div className="flex-shrink-0 self-end -mb-px" style={{ filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.6))" }}>
          {e.riderId && <RiderPhoto riderId={e.riderId} size={128} />}
        </div>
        <div className="min-w-0 flex-1 py-3 pr-3">
          <SlantTag color={color}><Icon size={11} />{MARKET_LOG_TITLES[type]}</SlantTag>
          <div className="mt-1.5 leading-none">
            <RiderName e={e} tab={tab} onOpenRiderProfileById={onOpenRiderProfileById} className="text-xl leading-none break-words" />
          </div>
          <div className="mt-2.5"><MoveRoute type={type} e={e} teamById={teamById} logo={26} /></div>
        </div>
      </div>
    </div>
  );
}

/** Fila tipo rótulo de televisión */
function MoveRow({ type, e, tab, teamById, riderById, onOpenRiderProfileById }) {
  const structured = !!(e.fromTeamId || e.toTeamId || e.toTeamName || e.endTeamId);
  const dest = destTeamOf(e, teamById);
  const accent = dest?.color || TYPE_META[type].color;
  return (
    <li className="relative overflow-hidden rounded-xl flex items-center gap-3 pr-3"
      style={{ background: `linear-gradient(90deg, ${withAlpha(accent, 0.22)} 0%, ${COLORS.panel2} 32%)`, border: `1px solid ${COLORS.rule}` }}>
      <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: accent }} />
      <GhostNumber number={riderById?.[e.personId]?.number} riderId={e.riderId} imgSize={130} imgOpacity={0.16} imgClassName="-right-5 -bottom-8" className="right-2 -bottom-2 text-[56px]" />
      <div className="relative flex-shrink-0 self-end pl-3" style={{ filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.5))" }}>
        {e.riderId && <RiderPhoto riderId={e.riderId} size={92} />}
      </div>
      <div className="relative min-w-0 flex-1 py-2">
        <div className="flex items-center gap-2 min-w-0">
          {e.riderName ? <RiderName e={e} tab={tab} onOpenRiderProfileById={onOpenRiderProfileById} className="text-base truncate pr-1.5 min-w-0" /> : null}
          {e.lastMinute && <SlantTag color={withAlpha(COLORS.gold, 0.2)} textColor={COLORS.gold}>{tx("Última hora")}</SlantTag>}
        </div>
        <div className="mt-1">
          {structured ? <MoveRoute type={type} e={e} teamById={teamById} /> : <span className="text-xs" style={{ color: COLORS.muted }}>{e.text}</span>}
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
  const riderById = useMemo(() => {
    const m = {};
    [...teams.flatMap((t) => [...(t.riders || []), t.testRider].filter(Boolean)), ...freeAgents].forEach((r) => { m[r.id] = r; });
    return m;
  }, [teams, freeAgents]);

  // Lo más sonado: los movimientos de los pilotos con más nombre
  const headline = useMemo(() => HEADLINE_TYPES
    .flatMap((type) => (groups[type] || []).map((e) => ({ type, e })))
    .filter(({ e }) => e.personId)
    .sort((a, b) => (riderById[b.e.personId]?.prestige ?? 0) - (riderById[a.e.personId]?.prestige ?? 0))
    .slice(0, 3), [groups, riderById]);

  const changeTab = (ck) => { setTab(ck); setFilter(null); };
  const visibleKeys = MARKET_LOG_ORDER.filter((key) => groups[key]?.length && (!filter || filter === key));

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <BroadcastHeader Icon={ArrowLeftRight} kicker={tx("Resumen del mercado")} title={tx("Así queda la parrilla")} logo={tab} />

      <CategoryTabSelector value={tab} onChange={changeTab} accent={COLORS.gold}
        renderExtra={(ck) => `(${totalForTab(summary[ck] || {})})`} />

      {isEmpty && (
        <p className="text-sm mb-6" style={{ color: COLORS.muted }}>{tx("No hubo movimientos de mercado reseñables en esta categoría.")}</p>
      )}

      {!isEmpty && (
        <>
          {/* Marcador: también sirve de filtro */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-6">
            {MARKET_LOG_ORDER.map((key) => {
              const n = groups[key]?.length || 0;
              const { Icon, color } = TYPE_META[key];
              const active = filter === key;
              return (
                <button key={key} disabled={!n} onClick={() => setFilter(active ? null : key)}
                  className="relative overflow-hidden rounded-lg px-3 py-2 text-left transition-transform active:scale-[0.97] disabled:opacity-30"
                  style={{ background: active ? withAlpha(color, 0.22) : COLORS.panel, border: `1px solid ${active ? color : COLORS.rule}` }}>
                  <span className="absolute right-0 inset-y-0 w-8" style={{ background: withAlpha(color, 0.12), clipPath: "polygon(40% 0, 100% 0, 100% 100%, 0 100%)" }} />
                  <div className="relative flex items-center gap-1.5">
                    <Icon size={14} style={{ color }} />
                    <span className="text-2xl font-bold italic leading-none" style={{ fontFamily: RAJ, color: COLORS.text }}>{n}</span>
                  </div>
                  <div className="relative text-[11px] mt-1 truncate uppercase tracking-wide font-semibold" style={{ color: COLORS.muted, fontFamily: RAJ }}>{MARKET_LOG_TITLES[key]}</div>
                </button>
              );
            })}
          </div>

          {/* Lo más sonado */}
          {!filter && headline.length > 0 && (
            <div className="mb-7">
              <SectionBar color={COLORS.gold}>{tx("Lo más sonado")}</SectionBar>
              <div className={`grid gap-3 ${headline.length === 3 ? "md:grid-cols-3" : headline.length === 2 ? "md:grid-cols-2" : ""}`}>
                {headline.map(({ type, e }, i) => (
                  <HeadlineCard key={i} type={type} e={e} tab={tab} teamById={teamById} riderById={riderById} onOpenRiderProfileById={onOpenRiderProfileById} />
                ))}
              </div>
            </div>
          )}

          {/* Movimientos por tipo */}
          <div className="space-y-6 mb-8">
            {visibleKeys.map((key) => {
              const { Icon, color } = TYPE_META[key];
              return (
                <section key={key}>
                  <SectionBar color={color} Icon={Icon} count={groups[key].length}>{MARKET_LOG_TITLES[key]}</SectionBar>
                  <ul className="grid gap-2 md:grid-cols-2">
                    {groups[key].map((e, i) => (
                      <MoveRow key={i} type={key} e={e} tab={tab} teamById={teamById} riderById={riderById} onOpenRiderProfileById={onOpenRiderProfileById} />
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </>
      )}

      <button onClick={onContinue}
        className="w-full py-3.5 rounded-md font-bold uppercase italic tracking-wider flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
        style={{ background: COLORS.gold, color: "#12151A", fontFamily: RAJ, clipPath: "polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%)" }}>
        {tx("Empezar la nueva temporada")} <ChevronRight size={18} />
      </button>
    </div>
  );
}
