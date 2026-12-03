import { useState } from "react";
import { ArrowLeftRight, Crown, TrendingDown, TrendingUp } from "lucide-react";
import { StandingsPanel } from "../components/Standings.jsx";
import { RiderPhoto } from "../components/RiderPhoto.jsx";
import { RiderNumber } from "../components/RiderNumber.jsx";
import { TeamLogo } from "../components/TeamLogo.jsx";
import { Panel } from "../components/UIPrimitives.jsx";
import { CATEGORY_DATA } from "../data/categories.js";
import { teamDisplayName } from "../utils/teamNaming.js";
import { COLORS } from "../data/colors.js";
import { findInTeamRoster } from "../utils/raceSimulation.js";
import { findSeasonAwards } from "../utils/teamExpectations.js";
import { tx, txj, ordinal } from "../i18n/index.js";

export function SeasonEndScreen({ riderStandings, teamStandings, playerTeam, rivalTeams, otherCategories, category, goToMarket, seasonNumber, openProfile, findRiderInCategory, onOpenTeamProfile, onOpenManufacturerProfile, isCareer }) {
  const allTeamNames = { player: teamDisplayName(playerTeam), ...Object.fromEntries(rivalTeams.map((t) => [t.id, teamDisplayName(t)])) };
  const myPosition = Object.entries(teamStandings).map(([id, pts]) => ({ id, points: pts })).sort((a, b) => b.points - a.points).findIndex((t) => t.id === "player") + 1;
  const accentGold = COLORS.gold;
  const [awardsTab, setAwardsTab] = useState(category);

  // Both the champion header up top and the four awards below now read
  // off the SAME selected category (whichever tab is active) instead of
  // the header being permanently stuck on the category you actually
  // played, no matter which one the tabs further down were showing —
  // switching tabs updates the whole screen consistently, not just half
  // of it.
  const awardsCatData = awardsTab === category
    ? { teams: [playerTeam, ...rivalTeams], riderStandings, teamStandings }
    : { teams: otherCategories[awardsTab]?.teams || [], riderStandings: otherCategories[awardsTab]?.riderStandings || {}, teamStandings: otherCategories[awardsTab]?.teamStandings || {} };

  const tabRiderRows = Object.entries(awardsCatData.riderStandings).map(([id, v]) => ({ id, ...v })).sort((a, b) => b.points - a.points);
  const tabTeamNames = awardsTab === category ? allTeamNames : Object.fromEntries((awardsCatData.teams || []).map((t) => [t.id, teamDisplayName(t)]));
  const tabTeamRows = Object.entries(awardsCatData.teamStandings).map(([id, pts]) => ({ id, name: tabTeamNames[id], points: pts })).sort((a, b) => b.points - a.points);
  const champion = tabRiderRows[0];
  const champTeam = tabTeamRows[0];
  const championFull = (awardsCatData.teams || []).map((t) => findInTeamRoster(t, champion?.id)).find(Boolean);

  const { riderRevelacion, riderDecepcion, teamRevelacion, teamDecepcion } = findSeasonAwards(awardsCatData);

  function findRider(id) {
    const own = findInTeamRoster(playerTeam, id);
    if (own) return { rider: own, teamName: teamDisplayName(playerTeam) };
    for (const t of rivalTeams) {
      const found = findInTeamRoster(t, id);
      if (found) return { rider: found, teamName: teamDisplayName(t) };
    }
    return null;
  }

  function handleClick(id) {
    const found = findRider(id);
    if (found) openProfile(found.rider, found.teamName, category);
  }

  function openAwardRider(entry) {
    if (!entry) return;
    openProfile(entry.rider, entry.teamName, awardsTab);
  }

  function openAwardTeam(entry) {
    if (!entry || !onOpenTeamProfile) return;
    onOpenTeamProfile(entry.team, awardsTab);
  }

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <div className="text-center mb-8">
        <Crown size={32} style={{ color: accentGold }} className="mx-auto mb-3" />
        <div className="text-xs uppercase tracking-[0.2em] mb-3" style={{ color: COLORS.muted }}>{txj("{0} · Fin de temporada {1}", CATEGORY_DATA[awardsTab].label, seasonNumber)}</div>
        {championFull && (
          <div className="flex flex-col items-center gap-1.5 mb-3">
            <RiderPhoto rider={championFull} size={96} className="rounded-xl" />
            <RiderNumber rider={championFull} size={48} className="-mt-1" categoryKey={awardsTab} />
          </div>
        )}
        <h2 className="text-3xl font-bold" style={{ fontFamily: "Rajdhani, sans-serif" }}>{txj("{0} es campeón de {1}", champion?.name, CATEGORY_DATA[awardsTab].label)}</h2>
        <p className="text-sm mt-1" style={{ color: COLORS.muted }}>{txj("{0} se lleva el título de constructores.{1}", champTeam?.name, awardsTab === category && tx(" Tu equipo, {0}, terminó {1}.", teamDisplayName(playerTeam), ordinal(myPosition)))}</p>
      </div>

      <div className="mb-6">
        <StandingsPanel
          category={category}
          riderStandings={riderStandings}
          teamStandings={teamStandings}
          otherCategories={otherCategories}
          playerTeam={playerTeam}
          rivalTeams={rivalTeams}
          accent={accentGold}
          findRiderInCategory={findRiderInCategory}
          openProfile={openProfile}
          onOpenTeamProfile={onOpenTeamProfile}
          onOpenManufacturerProfile={onOpenManufacturerProfile}
          tab={awardsTab}
          onTabChange={setAwardsTab}
        />
      </div>

      <div className="grid sm:grid-cols-2 gap-4 mb-6 mt-6">
        <Panel title={tx("Piloto revelación")} icon={TrendingUp} accent="#3F9142">
          {riderRevelacion ? (
            <button onClick={() => openAwardRider(riderRevelacion)} className="w-full text-left hover:opacity-80">
              <div className="flex items-center gap-3">
                <RiderPhoto rider={riderRevelacion.rider} size={44} className="rounded-lg" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{riderRevelacion.rider.name}</div>
                  <div className="text-xs" style={{ color: COLORS.muted }}>{txj("{0} · terminó {1}", tx(riderRevelacion.teamName), ordinal(riderRevelacion.finalPos))}</div>
                </div>
              </div>
            </button>
          ) : <p className="text-sm" style={{ color: COLORS.muted }}>{tx("Nadie ha superado claramente su expectativa esta temporada.")}</p>}
        </Panel>

        <Panel title={tx("Piloto decepción")} icon={TrendingDown} accent={COLORS.danger}>
          {riderDecepcion ? (
            <button onClick={() => openAwardRider(riderDecepcion)} className="w-full text-left hover:opacity-80">
              <div className="flex items-center gap-3">
                <RiderPhoto rider={riderDecepcion.rider} size={44} className="rounded-lg" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{riderDecepcion.rider.name}</div>
                  <div className="text-xs" style={{ color: COLORS.muted }}>{txj("{0} · terminó {1}", tx(riderDecepcion.teamName), ordinal(riderDecepcion.finalPos))}</div>
                </div>
              </div>
            </button>
          ) : <p className="text-sm" style={{ color: COLORS.muted }}>{tx("Nadie se ha quedado claramente por debajo de lo esperado.")}</p>}
        </Panel>

        <Panel title={tx("Escudería revelación")} icon={TrendingUp} accent="#3F9142">
          {teamRevelacion ? (
            <button onClick={() => openAwardTeam(teamRevelacion)} className="w-full text-left hover:opacity-80">
              <div className="flex items-center gap-3">
                <TeamLogo team={teamRevelacion.team} size={40} />
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{teamDisplayName(teamRevelacion.team)}</div>
                  <div className="text-xs" style={{ color: COLORS.muted }}>{txj("terminó {0} (esperaban {1})", ordinal(teamRevelacion.finalPos), teamRevelacion.team.expectation.label)}</div>
                </div>
              </div>
            </button>
          ) : <p className="text-sm" style={{ color: COLORS.muted }}>{tx("Ninguna escudería ha superado claramente su expectativa.")}</p>}
        </Panel>

        <Panel title={tx("Escudería decepción")} icon={TrendingDown} accent={COLORS.danger}>
          {teamDecepcion ? (
            <button onClick={() => openAwardTeam(teamDecepcion)} className="w-full text-left hover:opacity-80">
              <div className="flex items-center gap-3">
                <TeamLogo team={teamDecepcion.team} size={40} />
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{teamDisplayName(teamDecepcion.team)}</div>
                  <div className="text-xs" style={{ color: COLORS.muted }}>{txj("terminó {0} (esperaban {1})", ordinal(teamDecepcion.finalPos), teamDecepcion.team.expectation.label)}</div>
                </div>
              </div>
            </button>
          ) : <p className="text-sm" style={{ color: COLORS.muted }}>{tx("Ninguna escudería se ha quedado claramente por debajo.")}</p>}
        </Panel>
      </div>

      <button onClick={goToMarket}
        className="w-full py-3 rounded-md font-semibold flex items-center justify-center gap-2"
        style={{ background: accentGold, color: "#12151A", fontFamily: "Rajdhani, sans-serif" }}>
        <ArrowLeftRight size={18} /> {isCareer ? tx("Ver ofertas de fichaje") : tx("Cerrar la temporada")}
      </button>
    </div>
  );
}

/* ---------------------------------------------------------------------- */
/* Transfer Market Screen                                                 */
/* ---------------------------------------------------------------------- */

