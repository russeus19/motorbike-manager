import { ChevronRight } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { CATEGORY_DATA } from "../data/categories.js";
import { manufacturerInfo } from "../data/manufacturers.js";
import { ManufacturerLogo } from "./ManufacturerLogo.jsx";
import { TeamLogo } from "./TeamLogo.jsx";
import { CountryFlag } from "./CountryFlag.jsx";
import { ChampionshipLogo, hasChampionshipLogo } from "./ChampionshipLogo.jsx";
import { ProfileShell, useNarrow } from "./ProfileShell.jsx";
import { RosterCard } from "./TeamProfileModal.jsx";
import { SectionTitle } from "./RiderProfileStats.jsx";
import { RAJ, SCANLINES, SlantTag, teamGradient, withAlpha } from "./Broadcast.jsx";
import { bikeAvg } from "../utils/bikeDevelopment.js";
import { bikeForSeat, bikeTierForSeat, teamHasSplitBikeTiers, MOTOGP_BIKE_TIER_LABELS } from "../data/motogpBikeTiers.js";
import { teamDisplayName } from "../utils/teamNaming.js";
import { tx, txj } from "../i18n/index.js";

/**
 * Manufacturer profile — same shell as TeamProfileModal/RiderProfileModal
 * (fixed header, scrollable body, click-outside/X to close). Shows every
 * team in this ONE category currently riding this manufacturer's bikes,
 * each with its own bike average and full rider list — the same
 * manufacturer appears completely separately per category (Ducati's
 * MotoGP roster has nothing to do with its WorldSBK one), so this is
 * always scoped to a single categoryKey, never "every category at once".
 */
export function ManufacturerProfileModal({ target, onClose, onOpenTeamProfile, onOpenRiderProfile, motogpSeatTiers, manufacturerPreviousBikes, onTop = true }) {
  const narrow = useNarrow();
  if (!target) return null;
  const { manufacturer, categoryKey, teams } = target;
  const { nat } = manufacturerInfo(manufacturer);
  const accent = teams.find((t) => t.tier === "Fábrica")?.color || teams[0]?.color || COLORS.gold;
  const ridersCount = teams.reduce((n, t) => n + (t.riders || []).length, 0);

  const hero = (
    <div className="relative overflow-hidden" style={{ background: teamGradient(accent, 1.3) }}>
      <div className="absolute inset-0" style={{ background: SCANLINES }} />
      <div className="absolute -right-8 top-1/2 -translate-y-1/2 pointer-events-none" style={{ opacity: 0.1 }}>
        <ManufacturerLogo name={manufacturer} accent={accent} size={narrow ? 200 : 280} />
      </div>
      {hasChampionshipLogo(categoryKey) && (
        <div className="absolute top-3 right-12 h-[30px] flex items-center">
          <ChampionshipLogo categoryKey={categoryKey} area={narrow ? 650 : 1300} maxHeight={narrow ? 18 : 26} maxWidth={narrow ? 64 : 100} style={{ filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.7))" }} />
        </div>
      )}
      <div className="relative flex items-center gap-3 sm:gap-5 px-4 sm:px-6 pt-9 pb-4 sm:py-6" style={{ minHeight: narrow ? 130 : 170 }}>
        <div className="flex-shrink-0 rounded-2xl p-2" style={{ background: "rgba(11,13,17,0.6)", border: `1px solid ${COLORS.rule}`, filter: "drop-shadow(0 8px 18px rgba(0,0,0,0.5))" }}>
          <ManufacturerLogo name={manufacturer} accent={accent} size={narrow ? 60 : 96} />
        </div>
        <div className="min-w-0 flex-1">
          <SlantTag color={withAlpha(accent, 0.9)} textColor="#fff">{tx("Fabricante")}</SlantTag>
          <h3 className="mt-2 text-3xl sm:text-5xl font-bold uppercase italic leading-[0.92] tracking-tight truncate pr-2" style={{ fontFamily: RAJ }}>{manufacturer}</h3>
          <div className="flex items-center gap-2 mt-3 flex-wrap">
            {nat && <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md" style={{ background: "rgba(11,13,17,0.6)", border: `1px solid ${COLORS.rule}` }}><CountryFlag nat={nat} width={18} /><span className="text-xs font-semibold" style={{ fontFamily: RAJ }}>{CATEGORY_DATA[categoryKey]?.label}</span></span>}
            {[[teams.length, tx("Equipos")], [ridersCount, tx("Pilotos")]].map(([v, l]) => (
              <span key={l} className="inline-flex items-baseline gap-1.5 px-2.5 py-1 rounded-md" style={{ background: "rgba(11,13,17,0.6)", border: `1px solid ${COLORS.rule}` }}>
                <span className="text-lg font-bold italic leading-none" style={{ fontFamily: RAJ, color: COLORS.gold }}>{v}</span>
                <span className="text-[10px] uppercase tracking-wider" style={{ color: COLORS.muted }}>{l}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <ProfileShell onClose={onClose} onTop={onTop} hero={hero}>
      <SectionTitle color={accent}>{txj("{0} equipo{1} con {2}", teams.length, teams.length === 1 ? "" : "s", manufacturer)}</SectionTitle>
      <div className="space-y-5">
        {teams.map((team) => {
          const isSplit = teamHasSplitBikeTiers(team, categoryKey, motogpSeatTiers);
          // Un equipo no partido usa el nivel real de sus asientos (bikeForSeat):
          // el de las motos del año anterior lleva su penalización, no el valor
          // de cuando era cliente-top
          const avg = isSplit ? null : Math.round(bikeAvg(bikeForSeat(team, 0, categoryKey, manufacturerPreviousBikes, motogpSeatTiers)));
          const teamAccent = team.color || accent;
          return (
            <div key={team.id}>
              <button onClick={() => onOpenTeamProfile(team, categoryKey)}
                className="relative overflow-hidden w-full flex items-center gap-3 mb-2 rounded-xl pl-3 pr-3 py-2 text-left hover:brightness-125 transition"
                style={{ background: teamGradient(teamAccent, 0.8), border: `1px solid ${withAlpha(teamAccent, 0.4)}` }}>
                <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
                <span className="relative flex-shrink-0"><TeamLogo team={team} size={40} /></span>
                <span className="relative flex-1 min-w-0">
                  <span className="block text-base sm:text-lg font-bold uppercase italic leading-none truncate pr-1" style={{ fontFamily: RAJ }}>{teamDisplayName(team)}</span>
                  {team.tier && <span className="block text-[11px] mt-1" style={{ color: "rgba(255,255,255,0.7)" }}>{tx(team.tier)}</span>}
                </span>
                {avg != null && (
                  <span className="relative flex items-center justify-center font-bold italic leading-none rounded-md flex-shrink-0" title={tx("Media de la moto")}
                    style={{ width: 38, height: 32, fontSize: 19, fontFamily: RAJ, background: "rgba(11,13,17,0.9)", color: COLORS.text, boxShadow: `inset 0 -3px 0 ${teamAccent}` }}>{avg}</span>
                )}
                <ChevronRight size={16} style={{ color: COLORS.muted }} className="relative flex-shrink-0" />
              </button>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(team.riders || []).map((r, i) => {
                  const tier = bikeTierForSeat(team, i, categoryKey, motogpSeatTiers);
                  const riderBikeAvg = isSplit ? Math.round(bikeAvg(bikeForSeat(team, i, categoryKey, manufacturerPreviousBikes, motogpSeatTiers))) : null;
                  return (
                    <RosterCard key={r.id} small rider={r} tier={tier} color={teamAccent}
                      roleLabel={isSplit && tier ? `${MOTOGP_BIKE_TIER_LABELS[tier]} · ${riderBikeAvg}` : undefined}
                      onOpen={() => onOpenRiderProfile(r, teamDisplayName(team), categoryKey)} />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </ProfileShell>
  );
}
