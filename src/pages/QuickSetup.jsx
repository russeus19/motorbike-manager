import { useState } from "react";
import { Briefcase, Flag } from "lucide-react";
import { BroadcastHeader, RAJ, SCANLINES, SectionBar, SlantTag, teamGradient, withAlpha } from "../components/Broadcast.jsx";
import { TeamPickCard, TEAM_PICK_CARD_KEYFRAMES } from "../components/TeamPickCard.jsx";
import { CategoryTabSelector } from "../components/CategoryTabSelector.jsx";
import { COLORS } from "../data/colors.js";
import { randomManagerNamePlaceholder } from "../data/managerNameExamples.js";
import { assignSeasonExpectations } from "../utils/teamExpectations.js";
import { tx, txj } from "../i18n/index.js";
import { CountryFlag } from "../components/CountryFlag.jsx";
import { ManagerPhoto } from "../components/ManagerProfileCard.jsx";
import { backgroundLabel } from "../utils/managerProfile.js";
import { BACKGROUND_COLORS as MANAGER_COLOR } from "./ManagerProfileScreens.jsx";


export function SetupScreen({ managerName, setManagerName, manager = null, onChangeManager, category, pickCategory, teams, chooseTeam, goHome }) {
  const canPick = managerName.trim().length > 0;
  const [namePlaceholder] = useState(randomManagerNamePlaceholder);
  // Rank every team in this category by real current strength (budget,
  // bike, factory/staff level, riders) and give each one a single
  // expected finishing position — "3º", "7º", etc. — the same pre-season
  // strength ranking the game itself uses to set every team's own
  // ambition for the year (see utils/teamExpectations.js). Far more
  // decisive for picking a team than a raw R&D points number: it
  // answers "where would this team realistically finish" instead of a
  // number the player has no scale to judge on its own. includeResearch
  // is false here to match how the game treats every brand-new season —
  // no season has been played yet for research investment to have paid
  // off differently between teams.
  // Bug fixed: assignSeasonExpectations keys its internal ranking map by
  // team.id — fine for live, instantiated teams (always id'd by then),
  // but the raw team definitions this screen shows haven't gone through
  // instantiateTeams yet and carry no .id at all. Every team's .id was
  // undefined, so EVERY team collided under that same undefined key and
  // all 11 ended up sharing whichever one team's expectation was
  // computed last. A temporary index-based id, used only for this one
  // calculation, is all assignSeasonExpectations actually needs to tell
  // them apart correctly.
  const teamsWithTempIds = teams.map((t, i) => ({ ...t, id: `temp_${i}` }));
  const expectationById = {};
  assignSeasonExpectations(teamsWithTempIds, false).forEach((t, i) => { expectationById[i] = t.expectation; });
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 overflow-x-hidden">
      <style>{TEAM_PICK_CARD_KEYFRAMES}</style>
      <button onClick={goHome} className="text-xs mb-4" style={{ color: COLORS.muted }}>{tx("← Volver al menú")}</button>
      <BroadcastHeader Icon={Flag} kicker={tx("Partida rápida · Temporada 2026")} title={tx("Dirige al equipo real que prefieras")} logo={category}
        sub={tx("Elige la categoría y la escudería oficial de 2026. Desarrolla la moto, ficha o despide a tus pilotos, asciende al talento joven y compite en cada gran premio por ganar el campeonato.")} />

      {manager ? (
        <div className="relative overflow-hidden mb-7 max-w-xl flex items-end gap-1 rounded-xl pr-3"
          style={{ background: teamGradient(MANAGER_COLOR[manager.background] || COLORS.gold, 0.8), border: `1px solid ${withAlpha(MANAGER_COLOR[manager.background] || COLORS.gold, 0.4)}` }}>
          <div className="absolute inset-0" style={{ background: SCANLINES }} />
          <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: MANAGER_COLOR[manager.background] || COLORS.gold }} />
          <div className="relative self-end pl-2 -mb-px" style={{ filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.5))" }}>
            <ManagerPhoto photo={manager.photo} size={68} radius={0} transparent />
          </div>
          <div className="relative min-w-0 flex-1 py-2.5">
            <SlantTag color={MANAGER_COLOR[manager.background] || COLORS.gold} className="!px-2.5 !text-[10px]"><Briefcase size={10} />{backgroundLabel(manager.background)}</SlantTag>
            <div className="flex items-center gap-2 min-w-0 mt-1">
              {manager.nat && <CountryFlag nat={manager.nat} width={18} />}
              <span className="text-lg font-bold uppercase italic leading-none tracking-tight truncate pr-1" style={{ fontFamily: RAJ }}>{manager.name}</span>
            </div>
            <p className="text-xs mt-0.5" style={{ color: COLORS.muted }}>{txj("{0} años", manager.age)}</p>
          </div>
          {onChangeManager && <button onClick={onChangeManager} className="relative self-center text-xs px-2.5 py-1.5 rounded-md flex-shrink-0" style={{ background: "rgba(11,13,17,0.6)", color: COLORS.text, border: `1px solid ${COLORS.rule}` }}>{tx("Cambiar")}</button>}
        </div>
      ) : (
        <div className="space-y-5 mb-6 max-w-xl">
          <div>
            <label className="text-xs uppercase tracking-wider block mb-1.5" style={{ color: COLORS.muted }}>{tx("Tu nombre de mánager")}</label>
            <input value={managerName} onChange={(e) => setManagerName(e.target.value)} placeholder={namePlaceholder}
              className="w-full rounded-md px-3 py-2 outline-none border" style={{ background: COLORS.panel, borderColor: COLORS.rule, color: COLORS.text }} />
          </div>
        </div>
      )}

      <div className="mb-6">
        <SectionBar>{tx("Categoría")}</SectionBar>
        <CategoryTabSelector value={category} onChange={pickCategory} accent={COLORS.gold} />
      </div>

      <div>
        <SectionBar count={teams.length}>{tx("Elige tu escudería")}</SectionBar>
        {!canPick && <p className="text-sm mb-3" style={{ color: COLORS.danger }}>{tx("Escribe tu nombre de mánager para poder elegir equipo.")}</p>}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {teams.map((t, idx) => (
            <TeamPickCard
              key={t.name}
              team={t}
              disabled={!canPick}
              onClick={() => chooseTeam(idx)}
              delay={idx * 45}
              badge={[tx(t.tier), txj("Se espera {0}", expectationById[idx]?.label || "—")]}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------- */
/* Development Panel (collapsible: collapsed shows only the bike average)  */
/* ---------------------------------------------------------------------- */

