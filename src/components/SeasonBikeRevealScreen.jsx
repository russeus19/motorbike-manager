import { useState } from "react";
import { Bike, ArrowLeftRight, Flag } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { CountryFlag } from "./CountryFlag.jsx";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { ManufacturerLogo } from "./ManufacturerLogo.jsx";
import { ManufacturerBikeRevealPhoto } from "./ManufacturerBikeRevealPhoto.jsx";
import { GhostNumber, RAJ, SCANLINES, SectionBar, SlantButton, SlantTag, teamGradient, withAlpha } from "./Broadcast.jsx";
import { bikeModelFor } from "../data/bikeModels.js";
import { bikeForSeat, bikeTierForSeat, teamHasSplitBikeTiers, MOTOGP_BIKE_TIER_LABELS } from "../data/motogpBikeTiers.js";
import { bikeAvg } from "../utils/bikeDevelopment.js";
import { teamDisplayName } from "../utils/teamNaming.js";
import { tx, txj, ordinal } from "../i18n/index.js";

import { seasonYear } from "../data/circuits.js";
/**
 * The season-opening "here's your new bike" welcome scene — shown
 * once, right as a new MotoGP season begins, to EVERY player
 * regardless of factory/satellite status (unlike SeatSelectionScreen,
 * which is a completely different decision — a factory controller
 * choosing which of ITS satellites' riders get the customerTop seats
 * across potentially several teams; this is every player just being
 * shown, and occasionally asked to confirm, what THEIR OWN two riders
 * are riding this year).
 *
 * Genuinely nothing to decide most of the time — both riders end up
 * on the same tier (a works team, a 4-bike manufacturer's satellite
 * with no split), so this is a pure recap: here's the bike, here's
 * who's riding it. The one real choice only appears when the team's
 * own two seats differ (a Gresini/VR46-style split) — swapping which
 * rider sits in which seat is a genuine call the player might want to
 * make themselves (their new signing on the better bike instead of
 * whoever the seat assignment happened to land on), not something
 * this screen should just silently decide for them.
 *
 * onConfirm(swapped: boolean) — swapped tells the caller whether to
 * reorder team.riders[0]/[1] (which is all a "swap" ever needs to do,
 * since bike tier is keyed by seat INDEX, not rider identity).
 */
/** The rider's own result from LAST season — pulled straight from
 * their history array (see utils/seasonHistory.js's own
 * recordSeasonHistory, which appends one entry per rider at every
 * season transition), so the player can weigh who actually earned the
 * better bike without having to remember it or go dig through a
 * profile screen first. Returns null for a rookie or a rider whose
 * most recent entry isn't literally last season (a cross-category
 * signing, a rider who sat out hurt, etc.) — shown as a neutral
 * "Novato" label rather than a stale or misleading number.
 */
function lastSeasonResultFor(rider, seasonNumber, categoryKey) {
  // Si corrió en varias categorías ese año, la de este equipo; si no, la
  // principal (la última de ese año)
  const ofSeason = (rider?.history || []).filter((h) => h.season === seasonNumber - 1);
  return ofSeason.filter((h) => h.category === categoryKey).pop() || ofSeason.pop() || null;
}

export function SeasonBikeRevealScreen({ team, categoryKey, seasonNumber, motogpSeatTiers, manufacturerPreviousBikes, accent, onConfirm }) {
  const [swapped, setSwapped] = useState(false);
  const isSplit = teamHasSplitBikeTiers(team, categoryKey, motogpSeatTiers);
  // Bug fixed: this used to reorder WHO gets displayed first/second
  // (riders[0]/[1] swapping display position) while separately
  // inverting the seat lookup back to each rider's own ORIGINAL seat
  // — the two effects canceled out exactly, so a rider's position on
  // screen moved but the tier/bike actually shown for them never
  // changed at all, no matter how many times "Intercambiar" was
  // pressed. Riders now always stay in their normal display order;
  // only which SEAT's tier each one is shown riding actually flips.
  const seatIndexForRider = (riderIndex) => (swapped ? 1 - riderIndex : riderIndex);

  const factoryModel = bikeModelFor(categoryKey, team.manufacturer, seasonNumber, "factory");
  const color = accent || COLORS.gold;
  const modelName = factoryModel ? factoryModel.replace(team.manufacturer, "").trim() : "";

  return (
    <div className="fixed inset-0 flex items-center justify-center p-3 sm:p-4 z-50" style={{ background: "rgba(0,0,0,0.8)" }}>
      <div className="w-full max-w-xl rounded-2xl flex flex-col overflow-hidden" style={{ background: COLORS.panel, border: `1px solid ${withAlpha(color, 0.45)}`, maxHeight: "92vh", boxShadow: "0 24px 60px rgba(0,0,0,0.6)" }}>
        {/* La moto, a toda la anchura, con el rótulo encima */}
        <div className="relative h-56 sm:h-72 flex-shrink-0" style={{ background: "#171723" }}>
          <ManufacturerBikeRevealPhoto manufacturer={team.manufacturer} accent={color} className="w-full h-full" />
          <div className="absolute inset-x-0 top-0 h-1" style={{ background: `linear-gradient(90deg, ${color}, ${COLORS.gold})` }} />
          <div className="absolute inset-x-0 bottom-0 h-2/3 pointer-events-none" style={{ background: `linear-gradient(180deg, transparent, ${withAlpha("#12151A", 0.75)} 55%, ${COLORS.panel})` }} />
          <div className="absolute top-3 left-3"><SlantTag><Bike size={12} />{txj("Temporada {0}", seasonYear(seasonNumber))}</SlantTag></div>
          <div className="absolute inset-x-0 bottom-0 px-4 sm:px-5 pb-3 flex items-end gap-3">
            <div className="flex-shrink-0 rounded-xl p-1.5" style={{ background: "rgba(11,13,17,0.7)", border: `1px solid ${COLORS.rule}` }}>
              <ManufacturerLogo name={team.manufacturer} accent={color} size={40} />
            </div>
            <div className="min-w-0">
              <div className="text-2xl sm:text-[34px] font-bold uppercase italic leading-[0.95] tracking-tight line-clamp-2 break-words pr-1" style={{ fontFamily: RAJ }}>
                {team.manufacturer}{modelName && <span style={{ color }}> {modelName}</span>}
              </div>
              <div className="text-xs mt-1 truncate" style={{ color: "rgba(255,255,255,0.75)" }}>{teamDisplayName(team)}</div>
            </div>
          </div>
        </div>

        <div className="overflow-y-auto px-4 sm:px-5 pt-3 pb-4">
          <SectionBar color={color}>{isSplit ? tx("Así arrancáis la temporada — ¿quién lleva cuál?") : tx("Así arrancáis la temporada")}</SectionBar>

          <div className={isSplit || team.riders.length === 1 ? "grid grid-cols-1 gap-2" : "grid grid-cols-1 sm:grid-cols-2 gap-2"}>
            {team.riders.map((r, riderIndex) => {
              const seatIndex = seatIndexForRider(riderIndex);
              const tier = bikeTierForSeat(team, seatIndex, categoryKey, motogpSeatTiers);
              const bike = bikeForSeat(team, seatIndex, categoryKey, manufacturerPreviousBikes, motogpSeatTiers);
              const model = bikeModelFor(categoryKey, team.manufacturer, seasonNumber, tier || "factory");
              const avg = Math.round(bikeAvg(bike));
              const lastSeason = lastSeasonResultFor(r, seasonNumber, categoryKey);
              return (
                <div key={r?.id ?? riderIndex} className="relative overflow-hidden rounded-xl flex items-end gap-2" style={{ background: teamGradient(color, 0.85), border: `1px solid ${withAlpha(color, 0.35)}` }}>
                  <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
                  <GhostNumber number={r?.number} riderId={r?.photoId || r?.id} imgSize={130} imgOpacity={0.14} imgClassName="-right-6 -bottom-9" className="right-2 -bottom-3 text-[70px]" />
                  <div className="relative self-end -mb-px ml-1 flex-shrink-0" style={{ filter: "drop-shadow(0 6px 12px rgba(0,0,0,0.55))" }}>
                    <RiderPhoto rider={r} size={92} />
                  </div>
                  <div className="relative min-w-0 flex-1 py-2.5 pr-3">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {r?.nat && <span className="flex-shrink-0 flex"><CountryFlag nat={r.nat} width={17} /></span>}
                      <span className="text-base sm:text-lg font-bold uppercase italic leading-none truncate pr-1" style={{ fontFamily: RAJ }}>{r?.name || "—"}</span>
                    </div>
                    {tier && <div className="mt-1.5"><SlantTag color={withAlpha(color, 0.9)} textColor="#fff">{MOTOGP_BIKE_TIER_LABELS[tier]}</SlantTag></div>}
                    <div className="flex items-center gap-2 mt-1.5 min-w-0">
                      <span className="flex items-center justify-center font-bold italic leading-none rounded-md flex-shrink-0" title={tx("Media de la moto")}
                        style={{ width: 34, height: 30, fontSize: 18, fontFamily: RAJ, background: "rgba(11,13,17,0.9)", color: COLORS.text, boxShadow: `inset 0 -3px 0 ${color}` }}>{avg}</span>
                      <span className="text-xs truncate" style={{ color: "rgba(255,255,255,0.75)" }}>{model}</span>
                    </div>
                    <div className="text-[11px] mt-1 truncate" style={{ color: COLORS.muted }}>
                      {lastSeason
                        ? <>{tx("Año pasado:")} <b className="italic pr-0.5" style={{ fontFamily: RAJ, color: COLORS.text }}>{ordinal(lastSeason.position)}</b> ({lastSeason.points} pts)</>
                        : tx("Novato — sin temporada anterior")}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {isSplit && (
            <div className="mt-3">
              <SlantButton variant="ghost" size="md" color={color} onClick={() => setSwapped((v) => !v)}><ArrowLeftRight size={15} />{tx("Intercambiar motos entre pilotos")}</SlantButton>
            </div>
          )}
        </div>

        <div className="px-4 sm:px-5 py-3.5 flex-shrink-0" style={{ borderTop: `1px solid ${COLORS.rule}`, background: "rgba(11,13,17,0.45)" }}>
          <SlantButton onClick={() => onConfirm(swapped)}><Flag size={17} />{tx("Empezar la temporada")}</SlantButton>
        </div>
      </div>
    </div>
  );
}
