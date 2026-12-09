import { useState } from "react";
import { Archive, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, TrendingUp, Trophy } from "lucide-react";
import { Panel, RiderNameButton } from "./UIPrimitives.jsx";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { TeamLogo } from "./TeamLogo.jsx";
import { CountryFlag } from "./CountryFlag.jsx";
import { ManufacturerLogo } from "./ManufacturerLogo.jsx";
import { RAJ, SCANLINES, textOnColor, withAlpha } from "./Broadcast.jsx";
import { CategoryTabSelector } from "./CategoryTabSelector.jsx";
import { ChampionshipLogo } from "./ChampionshipLogo.jsx";
import { CATEGORY_DATA } from "../data/categories.js";
import { COLORS } from "../data/colors.js";
import { teamDisplayName } from "../utils/teamNaming.js";
import { tx, txj } from "../i18n/index.js";

import { seasonYear } from "../data/circuits.js";
/* ---------------------------------------------------------------------- */
/* Grafismo de clasificación: torre de tiempos de retransmisión            */
/* ---------------------------------------------------------------------- */

const MEDAL = ["#E3A427", "#C9CED6", "#C98A4B"];

/** Cajetín de la posición: inclinado; oro, plata y bronce para el podio */
export function PosBlock({ pos, big = false }) {
  const medal = MEDAL[pos - 1];
  return (
    <span className="flex-shrink-0 flex items-center justify-center font-bold italic leading-none"
      style={{ width: 38, height: big ? 32 : 26, fontFamily: RAJ, fontSize: big ? 20 : 16, background: medal || "rgba(11,13,17,0.75)", color: medal ? "#12151A" : COLORS.text, clipPath: "polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%)", paddingRight: 1 }}>
      {pos}
    </span>
  );
}

/** Lo que va a la derecha de cada fila: puntos grandes y la distancia al líder */
function PointsCell({ points, gap, accent }) {
  return (
    <span className="flex-shrink-0 w-14 sm:w-16 text-right leading-none">
      <span className="block text-lg sm:text-xl font-bold italic pr-0.5" style={{ fontFamily: RAJ, color: COLORS.text }}>{points}</span>
      <span className="block text-[10px] font-semibold mt-0.5" style={{ color: gap ? COLORS.muted : accent, fontFamily: RAJ }}>{gap ? `−${gap}` : tx("LÍDER")}</span>
    </span>
  );
}

function StatCell({ value }) {
  return <span className="hidden sm:block w-9 text-center text-sm font-bold italic flex-shrink-0" style={{ fontFamily: RAJ, color: value ? COLORS.text : COLORS.muted }}>{value}</span>;
}

/** Fila de piloto: posición, franja del equipo, cara, bandera, nombre y equipo */
function RiderStandingRow({ pos, row, rider, team, leaderPts, isMine, accent, showStats, onClick, onTeamClick }) {
  const color = team?.color || COLORS.muted;
  const podium = pos <= 3;
  return (
    <div role="button" tabIndex={0} onClick={onClick} onKeyDown={(e) => { if (e.key === "Enter") onClick(); }}
      className="relative overflow-hidden flex items-center gap-2 sm:gap-2.5 pl-1.5 pr-2.5 rounded-lg cursor-pointer hover:brightness-125 transition"
      style={{ minHeight: podium ? 50 : 44, background: isMine ? `linear-gradient(90deg, ${withAlpha(accent, 0.3)}, ${withAlpha(accent, 0.06)} 70%)` : `linear-gradient(90deg, ${withAlpha(color, 0.16)}, rgba(11,13,17,0.5) 45%)`, border: `1px solid ${isMine ? withAlpha(accent, 0.6) : COLORS.rule}` }}>
      <PosBlock pos={pos} big={podium} />
      <span className="self-stretch w-1 flex-shrink-0" style={{ background: color }} />
      <span className="flex-shrink-0 self-end -mb-px" style={{ width: podium ? 46 : 38, height: podium ? 46 : 38 }}>
        <RiderPhoto rider={rider || { id: row.id, name: row.name }} size={podium ? 46 : 38} />
      </span>
      <span className="min-w-0 flex-1 py-1">
        <span className="flex items-center gap-1.5 min-w-0">
          {rider?.nat && <span className="flex-shrink-0 flex"><CountryFlag nat={rider.nat} width={16} /></span>}
          <span className={`truncate font-bold uppercase italic pr-1 ${podium ? "text-[15px] sm:text-base" : "text-sm sm:text-[15px]"}`} style={{ fontFamily: RAJ, color: COLORS.text }}>{row.name}</span>
        </span>
        <button onClick={(e) => { e.stopPropagation(); onTeamClick?.(); }} className="flex items-center gap-1.5 min-w-0 max-w-full text-left hover:brightness-150">
          {team && <TeamLogo team={team} size={14} />}
          <span className="text-[11px] truncate" style={{ color: COLORS.muted }}>{tx(row.teamName)}</span>
        </button>
      </span>
      {showStats && <><StatCell value={row.wins} /><StatCell value={row.podiums} /></>}
      <PointsCell points={row.points} gap={leaderPts - row.points} accent={accent} />
    </div>
  );
}

/** Fila de escudería o de marca */
function TeamStandingRow({ pos, name, points, leaderPts, team, manufacturer, isMine, accent, wins, podiums, showStats, onClick }) {
  const color = team?.color || COLORS.muted;
  return (
    <button onClick={onClick}
      className="relative overflow-hidden w-full flex items-center gap-2 sm:gap-2.5 pl-1.5 pr-2.5 rounded-lg text-left hover:brightness-125 transition"
      style={{ minHeight: 42, background: isMine ? `linear-gradient(90deg, ${withAlpha(accent, 0.3)}, ${withAlpha(accent, 0.06)} 70%)` : `linear-gradient(90deg, ${withAlpha(color, 0.16)}, rgba(11,13,17,0.5) 45%)`, border: `1px solid ${isMine ? withAlpha(accent, 0.6) : COLORS.rule}` }}>
      <PosBlock pos={pos} />
      {team && <span className="self-stretch w-1 flex-shrink-0" style={{ background: color }} />}
      <span className="flex-shrink-0 flex items-center justify-center" style={{ width: 30, height: 30 }}>
        {team ? <TeamLogo team={team} size={28} /> : <ManufacturerLogo name={manufacturer} accent={accent} size={28} />}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm sm:text-[15px] font-bold uppercase italic pr-1" style={{ fontFamily: RAJ, color: COLORS.text }}>{name}</span>
      {showStats && <><StatCell value={wins} /><StatCell value={podiums} /></>}
      <PointsCell points={points} gap={leaderPts - points} accent={accent} />
    </button>
  );
}

/** Cabecera de columnas (solo cuando se muestran victorias y podios) */
function ColumnsHeader({ first }) {
  return (
    <div className="hidden sm:flex items-center gap-2.5 pl-1.5 pr-2.5 pb-1.5 text-[10px] uppercase tracking-wider font-semibold" style={{ color: COLORS.muted, fontFamily: RAJ }}>
      <span className="flex-1">{first}</span>
      <span className="w-9 text-center">{tx("Vic.")}</span>
      <span className="w-9 text-center">{tx("Pod.")}</span>
      <span className="w-16 text-right">{tx("Pts")}</span>
    </div>
  );
}

/** Selector Pilotos / Escuderías / Constructores (bloque inclinado) */
function ViewSwitch({ value, onChange, options, accent }) {
  return (
    <div className="relative flex rounded-lg overflow-hidden mb-3" style={{ background: "rgba(11,13,17,0.75)", border: `1px solid ${COLORS.rule}` }}>
      <div aria-hidden className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
      {options.map(([key, label]) => {
        const active = key === value;
        return (
          <button key={key} onClick={() => onChange(key)} aria-pressed={active}
            className="relative flex-1 min-w-0 h-9 px-1 flex items-center justify-center hover:brightness-125 transition">
            {active && <span aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(115deg, ${accent}, ${withAlpha(accent, 0.75)})`, clipPath: "polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)" }} />}
            <span className="relative truncate text-[11px] sm:text-sm font-bold uppercase italic pl-0.5 pr-1" style={{ fontFamily: RAJ, color: active ? textOnColor(accent) : COLORS.muted }}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Datos comunes de las dos vistas de clasificación para la categoría elegida */
function useStandingsData({ tab, category, riderStandings, teamStandings, riderWins, riderPodiums, otherCategories, playerTeam, rivalTeams, findRiderInCategory }) {
  const isCurrent = tab === category;
  const rs = isCurrent ? riderStandings : (otherCategories[tab]?.riderStandings || {});
  const rw = (isCurrent ? riderWins : otherCategories[tab]?.riderWins) || {};
  const rp = (isCurrent ? riderPodiums : otherCategories[tab]?.riderPodiums) || {};
  const ts = isCurrent ? teamStandings : (otherCategories[tab]?.teamStandings || {});
  const teamsList = isCurrent ? [playerTeam, ...rivalTeams] : (otherCategories[tab]?.teams || []);
  const teamById = {};
  const teamByName = {};
  const riderInfo = {};
  teamsList.forEach((t) => {
    teamById[t.id] = t;
    teamByName[teamDisplayName(t)] = t;
    [...(t.riders || []), ...Object.values(t.substitutes || {}), ...(t.testRider ? [t.testRider] : [])].forEach((r) => {
      if (!riderInfo[r.id]) riderInfo[r.id] = { rider: r, team: t };
    });
  });
  const riderRows = Object.entries(rs).map(([id, v]) => ({ id, ...v, wins: rw[id] || 0, podiums: rp[id] || 0 })).sort((a, b) => b.points - a.points);
  const idsOf = (t) => [...t.riders.map((r) => r.id), ...Object.values(t.substitutes || {}).map((r) => r.id)];
  const teamRows = teamsList.map((t) => ({
    id: t.id, name: teamDisplayName(t), team: t, points: ts[t.id] || 0,
    wins: idsOf(t).reduce((s, id) => s + (rw[id] || 0), 0), podiums: idsOf(t).reduce((s, id) => s + (rp[id] || 0), 0),
  })).sort((a, b) => b.points - a.points);
  const cmap = {};
  teamsList.forEach((t) => {
    const mfr = t.manufacturer || "—";
    const e = cmap[mfr] || { id: mfr, name: mfr, points: 0, wins: 0, podiums: 0 };
    e.points += ts[t.id] || 0;
    e.wins += idsOf(t).reduce((s, id) => s + (rw[id] || 0), 0);
    e.podiums += idsOf(t).reduce((s, id) => s + (rp[id] || 0), 0);
    cmap[mfr] = e;
  });
  const constructorRows = Object.values(cmap).sort((a, b) => b.points - a.points);
  // Un piloto que ya no está en ningún equipo de la categoría (un sustituto
  // que terminó, un cedido que volvió a su campeonato, un despedido) se
  // dibuja con el equipo con el que puntuó, y con su foto y su bandera:
  // se le busca donde esté ahora (antes salía solo el nombre)
  const infoFor = (row) => riderInfo[row.id] || { rider: findRiderInCategory?.(tab, row.id)?.rider || null, team: teamByName[row.teamName] || null };
  return { isCurrent, riderRows, teamRows, constructorRows, infoFor, teamById };
}

function StandingsList({ view, data, category, tab, playerTeam, accent, showStats, limit, findRiderInCategory, openProfile, onOpenTeamProfile, onOpenManufacturerProfile }) {
  const { isCurrent, riderRows, teamRows, constructorRows, infoFor } = data;
  const isMineTeam = (id) => isCurrent && id === playerTeam.id;
  const openRider = (id) => { const f = findRiderInCategory(tab, id); if (f) openProfile(f.rider, f.teamName, f.categoryKey ?? tab); };
  if (view === "pilotos") {
    const rows = limit ? riderRows.slice(0, limit) : riderRows;
    const lead = riderRows[0]?.points || 0;
    return (
      <>
        {showStats && <ColumnsHeader first={tx("Piloto")} />}
        <div className="space-y-1.5">
          {rows.map((r, i) => {
            const { rider, team } = infoFor(r);
            return (
              <RiderStandingRow key={r.id} pos={i + 1} row={r} rider={rider} team={team} leaderPts={lead}
                isMine={isCurrent && team?.id === playerTeam.id} accent={accent} showStats={showStats}
                onClick={() => openRider(r.id)} onTeamClick={team && onOpenTeamProfile ? () => onOpenTeamProfile(team, tab) : undefined} />
            );
          })}
        </div>
      </>
    );
  }
  const rows = view === "equipos" ? teamRows : constructorRows;
  const lead = rows[0]?.points || 0;
  return (
    <>
      {showStats && <ColumnsHeader first={view === "equipos" ? tx("Equipo") : tx("Marca")} />}
      <div className="space-y-1.5">
        {rows.map((t, i) => (
          <TeamStandingRow key={t.id} pos={i + 1} name={t.name} points={t.points} leaderPts={lead} wins={t.wins} podiums={t.podiums} showStats={showStats}
            team={view === "equipos" ? t.team : null} manufacturer={view === "equipos" ? null : t.name}
            isMine={view === "equipos" ? isMineTeam(t.id) : isCurrent && playerTeam.manufacturer === t.name} accent={accent}
            onClick={() => (view === "equipos" ? onOpenTeamProfile?.(t.team, tab) : onOpenManufacturerProfile?.(t.name, tab))} />
        ))}
      </div>
    </>
  );
}

export function StandingsPanel({ category, riderStandings, teamStandings, riderWins, riderPodiums, otherCategories, playerTeam, rivalTeams, accent, findRiderInCategory, openProfile, onOpenTeamProfile, onOpenManufacturerProfile, tab: controlledTab, onTabChange }) {
  // Puede controlarse desde fuera (fin de temporada: el campeón y los
  // premios siguen a la misma pestaña); si no, lleva su propio estado.
  const [internalTab, setInternalTab] = useState(category);
  const tab = controlledTab ?? internalTab;
  const setTab = onTabChange ?? setInternalTab;
  const [showAll, setShowAll] = useState(false);
  const [teamView, setTeamView] = useState("equipos");
  const data = useStandingsData({ tab, category, riderStandings, teamStandings, riderWins, riderPodiums, otherCategories, playerTeam, rivalTeams, findRiderInCategory });
  const common = { data, category, tab, playerTeam, accent, findRiderInCategory, openProfile, onOpenTeamProfile, onOpenManufacturerProfile };

  return (
    <div className="space-y-4">
      <CategoryTabSelector value={tab} onChange={setTab} accent={accent} playerCategory={category} />

      <Panel title={tx("Clasificación de pilotos")} icon={Trophy} accent={accent}
        headerRight={<ChampionshipLogo key={tab} categoryKey={tab} area={1400} maxHeight={30} maxWidth={120} className="hidden sm:block" />}>
        <StandingsList view="pilotos" limit={showAll ? 0 : 8} {...common} />
        {data.riderRows.length > 8 && (
          <button onClick={() => setShowAll((v) => !v)} className="w-full mt-2.5 flex items-center justify-center gap-1.5 h-9 rounded-lg text-xs font-bold uppercase italic tracking-wide hover:brightness-125 transition"
            style={{ fontFamily: RAJ, background: "rgba(11,13,17,0.55)", border: `1px solid ${COLORS.rule}`, color: COLORS.muted }}>
            {showAll ? <><ChevronUp size={14} />{tx("Ver solo los 8 primeros")}</> : <><ChevronDown size={14} />{txj("Ver los {0}", data.riderRows.length)}</>}
          </button>
        )}
      </Panel>

      <Panel title={teamView === "equipos" ? tx("Clasificación de escuderías") : tx("Clasificación de constructores")} icon={TrendingUp} accent={accent}>
        <ViewSwitch value={teamView} onChange={setTeamView} accent={accent} options={[["equipos", tx("Equipos")], ["constructores", tx("Constructores")]]} />
        <StandingsList view={teamView} {...common} />
      </Panel>
    </div>
  );
}

/* ---------------------------------------------------------------------- */
/* Season Dashboard                                                       */
/* ---------------------------------------------------------------------- */


export function DetailedStandingsPanel({ category, riderStandings, teamStandings, riderWins, riderPodiums, otherCategories, playerTeam, rivalTeams, accent, findRiderInCategory, openProfile, onOpenTeamProfile, onOpenManufacturerProfile }) {
  const [tab, setTab] = useState(category);
  const [view, setView] = useState("pilotos");
  const data = useStandingsData({ tab, category, riderStandings, teamStandings, riderWins, riderPodiums, otherCategories, playerTeam, rivalTeams, findRiderInCategory });

  return (
    <Panel title={tx("Clasificaciones")} icon={Trophy} accent={accent}
      headerRight={<ChampionshipLogo key={tab} categoryKey={tab} area={1300} maxHeight={30} maxWidth={110} />}>
      <CategoryTabSelector value={tab} onChange={setTab} accent={accent} playerCategory={category} size="compact" />
      <ViewSwitch value={view} onChange={setView} accent={accent} options={[["pilotos", tx("Pilotos")], ["equipos", tx("Escuderías")], ["constructores", tx("Constructores")]]} />
      <div className="pr-0.5" style={{ maxHeight: 560, overflowY: "auto" }}>
        <StandingsList view={view} showStats data={data} category={category} tab={tab} playerTeam={playerTeam} accent={accent}
          findRiderInCategory={findRiderInCategory} openProfile={openProfile} onOpenTeamProfile={onOpenTeamProfile} onOpenManufacturerProfile={onOpenManufacturerProfile} />
      </div>
    </Panel>
  );
}

/**
 * Browses the permanent archive of completed seasons (utils/seasonArchive.js
 * — one entry per season, captured right before the transition to the
 * next one resets anything). Purely a viewer: season and category
 * pickers, then whichever of pilotos/equipos/constructores is selected
 * for that season+category snapshot.
 */
export function SeasonArchivePanel({ seasonArchive, accent, category, onOpenRiderProfileById }) {
  const [seasonIdx, setSeasonIdx] = useState(Math.max(0, (seasonArchive || []).length - 1));
  const [catTab, setCatTab] = useState(category);
  const [viewTab, setViewTab] = useState("pilotos");

  if (!seasonArchive || seasonArchive.length === 0) {
    return (
      <Panel title={tx("Histórico de temporadas")} icon={Archive} accent={accent}>
        <p className="text-sm" style={{ color: COLORS.muted }}>{tx("Aún no se ha completado ninguna temporada en esta partida.")}</p>
      </Panel>
    );
  }

  const clampedIdx = clampIdx(seasonIdx, seasonArchive.length);
  const entry = seasonArchive[clampedIdx];
  const catData = entry.categories[catTab] || { riders: [], teams: [], constructors: [] };
  const rows = viewTab === "pilotos" ? catData.riders : viewTab === "equipos" ? catData.teams : catData.constructors;

  return (
    <Panel title={tx("Histórico de temporadas — {0}", seasonYear(entry.seasonNumber))} icon={Archive} accent={accent}>
      <div className="flex items-center justify-between mb-3">
        <button onClick={() => setSeasonIdx(clampIdx(clampedIdx - 1, seasonArchive.length))} disabled={clampedIdx === 0}
          className="p-1 rounded disabled:opacity-30" style={{ background: COLORS.panel2 }}>
          <ChevronLeft size={16} style={{ color: COLORS.muted }} />
        </button>
        <span className="text-xs font-semibold" style={{ color: COLORS.text }}>{txj("Temporada {0}", seasonYear(entry.seasonNumber))}</span>
        <button onClick={() => setSeasonIdx(clampIdx(clampedIdx + 1, seasonArchive.length))} disabled={clampedIdx === seasonArchive.length - 1}
          className="p-1 rounded disabled:opacity-30" style={{ background: COLORS.panel2 }}>
          <ChevronRight size={16} style={{ color: COLORS.muted }} />
        </button>
      </div>

      <CategoryTabSelector value={catTab} onChange={setCatTab} accent={accent} size="compact" />

      <div className="flex gap-1.5 mb-3">
        {[["pilotos", tx("Pilotos")], ["equipos", tx("Escuderías")], ["constructores", tx("Constructores")]].map(([key, label]) => (
          <button key={key} onClick={() => setViewTab(key)}
            className="text-xs px-2 py-0.5 rounded font-semibold"
            style={{
              background: viewTab === key ? COLORS.panel2 : "transparent",
              color: viewTab === key ? accent : COLORS.muted,
              borderBottom: viewTab === key ? `2px solid ${accent}` : "2px solid transparent",
              fontFamily: "Rajdhani, sans-serif",
            }}>
            {label}
          </button>
        ))}
      </div>

      <ol className="text-sm space-y-1 max-h-80 overflow-y-auto pr-1">
        {rows.length === 0 && <p style={{ color: COLORS.muted }}>{tx("Sin datos para esta categoría.")}</p>}
        {rows.map((r, i) => (
          <li key={r.id || r.name} className="flex justify-between">
            <span style={{ color: i < 3 ? COLORS.gold : COLORS.text }}>
              {i + 1}.{" "}
              {viewTab === "pilotos" && onOpenRiderProfileById ? (
                <button onClick={() => onOpenRiderProfileById(r.id, catTab)} className="hover:underline" style={{ color: "inherit" }}>{r.name}</button>
              ) : r.name}
              {r.teamName ? <span style={{ color: COLORS.muted }}> ({tx(r.teamName)})</span> : null}
            </span>
            <span className="tabular-nums font-semibold" style={{ color: COLORS.muted }}>{r.points}</span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

function clampIdx(i, len) {
  return Math.max(0, Math.min(len - 1, i));
}

