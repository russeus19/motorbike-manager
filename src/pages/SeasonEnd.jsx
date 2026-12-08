import { useState } from "react";
import { ArrowLeftRight, Crown, Trophy, TrendingDown, TrendingUp } from "lucide-react";
import { StandingsPanel } from "../components/Standings.jsx";
import { RiderPhoto } from "../components/RiderPhoto.jsx";
import { RiderNumber } from "../components/RiderNumber.jsx";
import { TeamLogo } from "../components/TeamLogo.jsx";
import { BroadcastHeader, GhostNumber, RAJ, SCANLINES, SectionBar, SlantTag, teamGradient, withAlpha } from "../components/Broadcast.jsx";
import { CATEGORY_DATA, isWorldChampionship } from "../data/categories.js";
import { teamDisplayName } from "../utils/teamNaming.js";
import { COLORS } from "../data/colors.js";
import { findInTeamRoster } from "../utils/raceSimulation.js";
import { findSeasonAwards } from "../utils/teamExpectations.js";
import { tx, txj, ordinal } from "../i18n/index.js";

const AWARD_UP = "#3F9142";

/** Cara recortada con sombra (las fotos de los pilotos ya vienen sin fondo) */
function Cutout({ rider, size, className = "" }) {
  if (!rider) return null;
  return (
    <div className={`flex-shrink-0 ${className}`} style={{ filter: "drop-shadow(0 8px 18px rgba(0,0,0,0.6))" }}>
      <RiderPhoto rider={rider} size={size} />
    </div>
  );
}

/** Campeón: rótulo grande con el color de su equipo */
function ChampionHero({ rider, team, row, categoryKey, onOpen }) {
  const color = team?.color || COLORS.gold;
  return (
    <div className="relative overflow-hidden rounded-2xl mb-4"
      style={{ background: teamGradient(color, 1.2), border: `1px solid ${withAlpha(color, 0.5)}`, boxShadow: "0 18px 40px rgba(0,0,0,0.45)" }}>
      <div className="absolute inset-0" style={{ background: SCANLINES }} />
      <div className="absolute inset-y-0 right-0 w-1/2" style={{ background: `radial-gradient(ellipse at 80% 30%, ${withAlpha(COLORS.gold, 0.16)}, transparent 65%)` }} />
      <GhostNumber number={rider?.number} riderId={rider?.photoId || rider?.id} imgSize={300} imgOpacity={0.22} imgClassName="-right-8 -bottom-14 sm:-right-4 sm:-bottom-8" className="right-3 -bottom-6 text-[150px] sm:text-[210px]" />
      <div className="absolute inset-x-0 top-0 h-1.5" style={{ background: `linear-gradient(90deg, ${color}, ${COLORS.gold})` }} />
      <div className="relative flex items-end">
        <button onClick={onOpen} className="self-end -mb-px hover:opacity-95">
          <Cutout rider={rider} size={168} className="sm:hidden" />
          <Cutout rider={rider} size={236} className="hidden sm:block" />
        </button>
        <div className="min-w-0 flex-1 py-5 pr-4 sm:pr-6">
          <SlantTag><Crown size={12} />{txj("Campeón de {0}", CATEGORY_DATA[categoryKey]?.label)}</SlantTag>
          <button onClick={onOpen} className="block text-left mt-2">
            <span className="block text-3xl sm:text-5xl font-bold uppercase italic leading-[0.9] tracking-tight break-words" style={{ fontFamily: RAJ }}>{row?.name}</span>
          </button>
          <div className="flex items-center gap-3 mt-3 flex-wrap">
            {rider && <RiderNumber rider={rider} size={40} categoryKey={categoryKey} />}
            {team && <TeamLogo team={team} size={40} />}
            {team && <span className="text-sm font-semibold truncate" style={{ fontFamily: RAJ }}>{teamDisplayName(team)}</span>}
          </div>
          <div className="mt-3 inline-flex items-baseline gap-1.5 px-3 py-1 rounded-md" style={{ background: "rgba(11,13,17,0.55)", border: `1px solid ${COLORS.rule}` }}>
            <span className="text-2xl font-bold italic leading-none" style={{ fontFamily: RAJ, color: COLORS.gold }}>{row?.points ?? 0}</span>
            <span className="text-xs uppercase tracking-wider" style={{ color: COLORS.muted }}>{tx("puntos")}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Segundo y tercero del Mundial */
function PodiumCard({ pos, rider, team, row, gap, onOpen }) {
  const color = team?.color || COLORS.muted;
  const medal = pos === 2 ? "#C9CED6" : "#C98A4B";
  return (
    <button onClick={onOpen} className="relative overflow-hidden rounded-xl text-left hover:brightness-110 transition"
      style={{ background: teamGradient(color, 0.9), border: `1px solid ${withAlpha(color, 0.4)}` }}>
      <div className="absolute inset-0" style={{ background: SCANLINES }} />
      <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: medal }} />
      <GhostNumber number={rider?.number} riderId={rider?.photoId || rider?.id} imgSize={150} imgClassName="-right-6 -bottom-9" className="right-2 -bottom-3 text-[80px]" />
      <div className="relative flex items-end gap-1">
        <Cutout rider={rider} size={96} className="self-end -mb-px ml-2" />
        <div className="min-w-0 flex-1 py-3 pr-3">
          <div className="text-3xl font-bold italic leading-none" style={{ fontFamily: RAJ, color: medal }}>{ordinal(pos)}</div>
          <div className="text-base font-bold uppercase italic leading-tight truncate pr-1 mt-1" style={{ fontFamily: RAJ }}>{row?.name}</div>
          <div className="flex items-center gap-1.5 mt-1 min-w-0">
            {team && <TeamLogo team={team} size={20} />}
            <span className="text-xs truncate" style={{ color: COLORS.muted }}>{row?.points ?? 0} {tx("pts")}{gap > 0 ? ` · -${gap}` : ""}</span>
          </div>
        </div>
      </div>
    </button>
  );
}

/** Premios del año (revelación / decepción) en formato rótulo */
function AwardCard({ title, up, rider, team, line, onOpen, emptyText, isTeam }) {
  const color = team?.color || COLORS.muted;
  const tone = up ? AWARD_UP : COLORS.danger;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <div className="relative overflow-hidden rounded-xl min-h-[104px]"
      style={{ background: rider || isTeam ? teamGradient(color, 0.7) : COLORS.panel, border: `1px solid ${COLORS.rule}` }}>
      <div className="absolute inset-0" style={{ background: SCANLINES }} />
      {rider && <GhostNumber number={rider.number} riderId={rider.photoId || rider.id} imgSize={140} imgClassName="-right-6 -bottom-8" className="right-2 -bottom-3 text-[72px]" />}
      <div className="relative p-3 pb-0">
        <SlantTag color={tone} textColor="#fff"><Icon size={11} />{title}</SlantTag>
      </div>
      {(rider || isTeam) ? (
        <button onClick={onOpen} className="relative w-full flex items-end gap-2 text-left hover:brightness-110">
          {rider ? <Cutout rider={rider} size={72} className="self-end ml-2" /> : <div className="p-3"><TeamLogo team={team} size={52} /></div>}
          <div className="min-w-0 flex-1 py-2.5 pr-3">
            <div className="text-base font-bold uppercase italic leading-tight truncate pr-1" style={{ fontFamily: RAJ }}>{rider ? rider.name : teamDisplayName(team)}</div>
            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
              {rider && team && <TeamLogo team={team} size={18} />}
              <span className="text-xs truncate" style={{ color: COLORS.muted }}>{line}</span>
            </div>
          </div>
        </button>
      ) : <p className="relative text-sm p-3" style={{ color: COLORS.muted }}>{emptyText}</p>}
    </div>
  );
}

export function SeasonEndScreen({ riderStandings, teamStandings, playerTeam, rivalTeams, otherCategories, category, goToMarket, seasonNumber, openProfile, findRiderInCategory, onOpenTeamProfile, onOpenManufacturerProfile, isCareer }) {
  const allTeamNames = { player: teamDisplayName(playerTeam), ...Object.fromEntries(rivalTeams.map((t) => [t.id, teamDisplayName(t)])) };
  const myPosition = Object.entries(teamStandings).map(([id, pts]) => ({ id, points: pts })).sort((a, b) => b.points - a.points).findIndex((t) => t.id === "player") + 1;
  const [awardsTab, setAwardsTab] = useState(category);

  // El campeón, el podio y los premios leen de la MISMA categoría que la
  // pestaña elegida abajo: cambiar de pestaña actualiza toda la pantalla
  const awardsCatData = awardsTab === category
    ? { teams: [playerTeam, ...rivalTeams], riderStandings, teamStandings }
    : { teams: otherCategories[awardsTab]?.teams || [], riderStandings: otherCategories[awardsTab]?.riderStandings || {}, teamStandings: otherCategories[awardsTab]?.teamStandings || {} };

  const tabRiderRows = Object.entries(awardsCatData.riderStandings).map(([id, v]) => ({ id, ...v })).sort((a, b) => b.points - a.points);
  const tabTeamNames = awardsTab === category ? allTeamNames : Object.fromEntries((awardsCatData.teams || []).map((t) => [t.id, teamDisplayName(t)]));
  const tabTeamRows = Object.entries(awardsCatData.teamStandings).map(([id, pts]) => ({ id, name: tabTeamNames[id], points: pts })).sort((a, b) => b.points - a.points);
  const champTeamRow = tabTeamRows[0];
  const champTeamObj = (awardsCatData.teams || []).find((t) => t.id === champTeamRow?.id) || null;

  // Piloto + su equipo (para color, logo y dorsal)
  const withTeam = (id) => {
    for (const t of awardsCatData.teams || []) {
      const r = findInTeamRoster(t, id);
      if (r) return { rider: r, team: t };
    }
    return { rider: null, team: null };
  };
  const top = tabRiderRows.slice(0, 3).map((row) => ({ row, ...withTeam(row.id) }));
  const champ = top[0];

  const { riderRevelacion, riderDecepcion, teamRevelacion, teamDecepcion } = findSeasonAwards(awardsCatData);
  const teamOfRider = (r) => (r ? withTeam(r.id).team : null);

  const openRow = ({ rider, team }) => { if (rider) openProfile(rider, team ? teamDisplayName(team) : "", awardsTab); };
  const openAwardRider = (entry) => { if (entry) openProfile(entry.rider, entry.teamName, awardsTab); };
  const openAwardTeam = (entry) => { if (entry && onOpenTeamProfile) onOpenTeamProfile(entry.team, awardsTab); };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <BroadcastHeader Icon={Trophy} kicker={txj("{0} · Fin de temporada {1}", CATEGORY_DATA[awardsTab].label, seasonNumber)}
        title={isWorldChampionship(awardsTab) ? tx("Así acaba el Mundial") : tx("Así acaba el campeonato")} logo={awardsTab}
        sub={awardsTab === category ? tx("Tu equipo, {0}, terminó {1}.", teamDisplayName(playerTeam), ordinal(myPosition)) : null} />

      {champ?.row && <ChampionHero rider={champ.rider} team={champ.team} row={champ.row} categoryKey={awardsTab} onOpen={() => openRow(champ)} />}

      {top.length > 1 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
          {top.slice(1).map((p, i) => (
            <PodiumCard key={p.row.id} pos={i + 2} rider={p.rider} team={p.team} row={p.row} gap={(champ?.row?.points ?? 0) - (p.row.points ?? 0)} onOpen={() => openRow(p)} />
          ))}
        </div>
      )}

      {champTeamRow && (
        <button onClick={() => champTeamObj && onOpenTeamProfile && onOpenTeamProfile(champTeamObj, awardsTab)}
          className="relative overflow-hidden w-full rounded-xl mb-7 flex items-center gap-3 px-4 py-3 text-left hover:brightness-110"
          style={{ background: teamGradient(champTeamObj?.color, 0.8), border: `1px solid ${COLORS.rule}` }}>
          <div className="absolute inset-0" style={{ background: SCANLINES }} />
          {champTeamObj && <TeamLogo team={champTeamObj} size={48} className="relative" />}
          <div className="relative min-w-0 flex-1">
            <SlantTag color={withAlpha(COLORS.gold, 0.22)} textColor={COLORS.gold}><Trophy size={11} />{tx("Campeón de equipos")}</SlantTag>
            <div className="text-lg font-bold uppercase italic leading-tight truncate pr-1 mt-1" style={{ fontFamily: RAJ }}>{champTeamRow.name}</div>
          </div>
          <div className="relative text-right">
            <div className="text-2xl font-bold italic leading-none" style={{ fontFamily: RAJ, color: COLORS.gold }}>{champTeamRow.points}</div>
            <div className="text-[11px] uppercase tracking-wider" style={{ color: COLORS.muted }}>{tx("puntos")}</div>
          </div>
        </button>
      )}

      <SectionBar color={COLORS.gold}>{tx("Lo mejor y lo peor del año")}</SectionBar>
      <div className="grid sm:grid-cols-2 gap-3 mb-8">
        <AwardCard title={tx("Piloto revelación")} up rider={riderRevelacion?.rider} team={teamOfRider(riderRevelacion?.rider)}
          line={riderRevelacion ? txj("{0} · terminó {1}", tx(riderRevelacion.teamName), ordinal(riderRevelacion.finalPos)) : ""}
          onOpen={() => openAwardRider(riderRevelacion)} emptyText={tx("Nadie ha superado claramente su expectativa esta temporada.")} />
        <AwardCard title={tx("Piloto decepción")} rider={riderDecepcion?.rider} team={teamOfRider(riderDecepcion?.rider)}
          line={riderDecepcion ? txj("{0} · terminó {1}", tx(riderDecepcion.teamName), ordinal(riderDecepcion.finalPos)) : ""}
          onOpen={() => openAwardRider(riderDecepcion)} emptyText={tx("Nadie se ha quedado claramente por debajo de lo esperado.")} />
        <AwardCard title={tx("Escudería revelación")} up isTeam={!!teamRevelacion} team={teamRevelacion?.team}
          line={teamRevelacion ? txj("terminó {0} (esperaban {1})", ordinal(teamRevelacion.finalPos), teamRevelacion.team.expectation.label) : ""}
          onOpen={() => openAwardTeam(teamRevelacion)} emptyText={tx("Ninguna escudería ha superado claramente su expectativa.")} />
        <AwardCard title={tx("Escudería decepción")} isTeam={!!teamDecepcion} team={teamDecepcion?.team}
          line={teamDecepcion ? txj("terminó {0} (esperaban {1})", ordinal(teamDecepcion.finalPos), teamDecepcion.team.expectation.label) : ""}
          onOpen={() => openAwardTeam(teamDecepcion)} emptyText={tx("Ninguna escudería se ha quedado claramente por debajo.")} />
      </div>

      <SectionBar color={COLORS.gold}>{tx("Clasificación final")}</SectionBar>
      <div className="mb-8">
        <StandingsPanel
          category={category}
          riderStandings={riderStandings}
          teamStandings={teamStandings}
          otherCategories={otherCategories}
          playerTeam={playerTeam}
          rivalTeams={rivalTeams}
          accent={COLORS.gold}
          findRiderInCategory={findRiderInCategory}
          openProfile={openProfile}
          onOpenTeamProfile={onOpenTeamProfile}
          onOpenManufacturerProfile={onOpenManufacturerProfile}
          tab={awardsTab}
          onTabChange={setAwardsTab}
        />
      </div>

      <button onClick={goToMarket}
        className="w-full py-3.5 rounded-md font-bold uppercase italic tracking-wider flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
        style={{ background: COLORS.gold, color: "#12151A", fontFamily: RAJ, clipPath: "polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%)" }}>
        <ArrowLeftRight size={18} /> {isCareer ? tx("Ver ofertas de fichaje") : tx("Cerrar la temporada")}
      </button>
    </div>
  );
}

/* ---------------------------------------------------------------------- */
/* Transfer Market Screen                                                 */
/* ---------------------------------------------------------------------- */
