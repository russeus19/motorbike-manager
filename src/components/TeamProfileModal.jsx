import { useEffect, useState } from "react";
import { Trophy, AlertTriangle, ChevronRight } from "lucide-react";
import { teamDisplayName } from "../utils/teamNaming.js";
import { TeamLogo } from "./TeamLogo.jsx";
import { ChampionshipLogo, hasChampionshipLogo } from "./ChampionshipLogo.jsx";
import { GhostNumber, RAJ, SCANLINES, SlantTag, teamGradient, withAlpha } from "./Broadcast.jsx";
import { ProfileShell, useNarrow } from "./ProfileShell.jsx";
import { SectionTitle, attrColor } from "./RiderProfileStats.jsx";
import { compactMoney } from "./RiderProfileModal.jsx";
import { gx } from "../utils/riderGender.js";
import { CountryFlag } from "./CountryFlag.jsx";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { ManufacturerLogo } from "./ManufacturerLogo.jsx";
import { BikePhoto } from "./BikePhoto.jsx";
import { SponsorLogo } from "./SponsorLogo.jsx";
import { BIKE_AREA_KEYS, BIKE_LABELS } from "../data/bikeAreas.js";
import { CATEGORY_DATA } from "../data/categories.js";
import { PRESTIGE_SCALE_MAX } from "../data/categoryPrestigeConfig.js";
import { COLORS } from "../data/colors.js";
import { bikeModelFor } from "../data/bikeModels.js";
import { bikeForSeat, bikeTierForSeat, teamHasSplitBikeTiers, MOTOGP_BIKE_TIER_LABELS } from "../data/motogpBikeTiers.js";
import { bikeAvg } from "../utils/bikeDevelopment.js";
import { overallRating } from "../utils/riders.js";
import { tx, txj } from "../i18n/index.js";

/** Piloto de la plantilla: tarjeta de retransmisión con la cara recortada,
 * el dorsal de fondo, su media y los puntos de esta temporada. */
function RosterCard({ rider, tier, points, color, onOpen, small = false, roleLabel }) {
  const ovr = overallRating(rider);
  const face = small ? 78 : 104;
  return (
    <button onClick={onOpen} className="relative overflow-hidden w-full rounded-xl text-left hover:brightness-110 transition"
      style={{ background: teamGradient(color, 0.95), border: `1px solid ${withAlpha(color, 0.4)}` }}>
      <div className="absolute inset-0" style={{ background: SCANLINES }} />
      <GhostNumber number={rider.number} riderId={rider.photoId || rider.id} imgSize={small ? 120 : 160} imgOpacity={0.16} imgClassName="-right-6 -bottom-10" className="right-2 -bottom-3 text-[80px]" />
      <div className="relative flex items-end gap-2">
        <div className="self-end -mb-px ml-1 flex-shrink-0" style={{ filter: "drop-shadow(0 6px 12px rgba(0,0,0,0.55))" }}>
          <RiderPhoto rider={rider} size={face} />
        </div>
        <div className="min-w-0 flex-1 py-3 pr-3">
          <div className="flex items-center gap-1.5 min-w-0">
            {rider.nat && <span className="flex-shrink-0 flex"><CountryFlag nat={rider.nat} width={18} /></span>}
            <span className="text-base sm:text-lg font-bold uppercase italic leading-none truncate" style={{ fontFamily: RAJ }}>{rider.name}</span>
          </div>
          <div className="text-[11px] mt-1 truncate" style={{ color: "rgba(255,255,255,0.7)" }}>
            {txj("{0} años · {1} · Contrato {2} año{3}", rider.age, roleLabel || (tier ? MOTOGP_BIKE_TIER_LABELS[tier] : tx("Titular")), rider.contractYears ?? 0, (rider.contractYears ?? 0) === 1 ? "" : "s")}
          </div>
          {rider.injury?.gpRemaining > 0 && (
            <div className="text-[11px] mt-0.5 flex items-center gap-1" style={{ color: "#FF8A8A" }}>
              <AlertTriangle size={10} className="flex-shrink-0" /> {txj("Lesión {0} · {1} GP", rider.injury.severityLabel, rider.injury.gpRemaining)}</div>
          )}
          <div className="flex items-center gap-2 mt-2">
            <span className="flex items-center justify-center font-bold italic leading-none rounded-md" title={tx("Media")}
              style={{ width: 34, height: 34, fontSize: 20, fontFamily: RAJ, background: "rgba(11,13,17,0.9)", color: ovr >= 80 ? attrColor(ovr) : COLORS.text, boxShadow: `inset 0 -3px 0 ${color}` }}>{ovr}</span>
            {points != null && (
              <span className="inline-flex items-baseline gap-1 px-2 py-1 rounded-md" style={{ background: "rgba(11,13,17,0.55)", border: `1px solid ${COLORS.rule}` }}>
                <span className="text-lg font-bold italic leading-none" style={{ fontFamily: RAJ, color: COLORS.gold }}>{points}</span>
                <span className="text-[10px] uppercase tracking-wider" style={{ color: COLORS.muted }}>{tx("pts")}</span>
              </span>
            )}
            <ChevronRight size={16} className="ml-auto flex-shrink-0" style={{ color: COLORS.muted }} />
          </div>
        </div>
      </div>
    </button>
  );
}

/** Las 5 áreas de la moto en casillas */
function BikeAreas({ bike, color }) {
  return (
    <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
      {BIKE_AREA_KEYS.map((k) => {
        const v = Math.round(bike[k]);
        return (
          <div key={k} className="rounded-lg py-2 text-center min-w-0" style={{ background: `linear-gradient(115deg, rgba(255,255,255,0.05), ${COLORS.panel2} 60%)`, border: `1px solid ${COLORS.rule}`, boxShadow: `inset 0 -2px 0 ${withAlpha(color, 0.7)}` }}>
            <div className="text-xl sm:text-2xl font-bold italic leading-none" style={{ fontFamily: RAJ, color: COLORS.text }}>{v}</div>
            <div className="text-[9px] sm:text-[10px] uppercase tracking-wider mt-1 truncate px-0.5 font-semibold" style={{ color: COLORS.muted, fontFamily: RAJ }}>{BIKE_LABELS[k]}</div>
          </div>
        );
      })}
    </div>
  );
}

function AvgBar({ avg, color, label }) {
  return (
    <div className="flex items-center gap-2.5">
      <Trophy size={14} style={{ color }} className="flex-shrink-0" />
      {label && <span className="text-xs font-semibold flex-shrink-0" style={{ color: COLORS.muted }}>{label}</span>}
      <div className="h-2 rounded-full flex-1" style={{ background: COLORS.rule }}>
        <div className="h-2 rounded-full" style={{ width: `${avg}%`, background: `linear-gradient(90deg, ${withAlpha(color, 0.7)}, ${color})` }} />
      </div>
      <span className="text-lg font-bold italic flex-shrink-0 leading-none" style={{ color, fontFamily: RAJ }}>{avg}</span>
    </div>
  );
}

/**
 * Ficha de equipo — misma carcasa que la del piloto (ventana de tamaño
 * fijo, cabecera de retransmisión con el color del equipo y pestañas):
 * Plantilla, Moto y Patrocinadores.
 */
export function TeamProfileModal({ target, onClose, onOpenRiderProfile, onOpenManufacturerProfile, playerTeam, motogpSeatTiers, manufacturerPreviousBikes, onTop = true }) {
  const narrow = useNarrow();
  const [tab, setTab] = useState("plantilla");
  useEffect(() => { setTab("plantilla"); }, [target?.team?.id]);
  if (!target) return null;
  const { team, categoryKey, riderStandings, seasonNumber } = target;
  const accent = team.color || COLORS.gold;
  const teamName = teamDisplayName(team);
  const isSplit = teamHasSplitBikeTiers(team, categoryKey, motogpSeatTiers);
  // Un equipo no partido usa el nivel real de su primer asiento (los dos
  // comparten nivel): así el modelo y los valores de la moto son los buenos
  // también para un equipo con las dos motos del año anterior.
  const uniformTier = bikeTierForSeat(team, 0, categoryKey, motogpSeatTiers) || "factory";
  const model = bikeModelFor(categoryKey, team.manufacturer, seasonNumber, uniformTier);
  const effectiveBike = bikeForSeat(team, 0, categoryKey, manufacturerPreviousBikes, motogpSeatTiers);
  const avg = Math.round(bikeAvg(effectiveBike));
  const sponsors = team.sponsors || {};
  const sponsorList = [
    sponsors.main ? { ...sponsors.main, roleLabel: tx("Principal") } : null,
    sponsors.secondary ? { ...sponsors.secondary, roleLabel: tx("Oficial") } : null,
  ].filter(Boolean);
  const heroH = narrow ? 150 : 212;
  const logoSize = narrow ? 76 : 132;

  const hero = (
    <div className="relative overflow-hidden" style={{ background: teamGradient(accent, 1.3) }}>
      <div className="absolute inset-0" style={{ background: SCANLINES }} />
      <div className="absolute -right-10 top-1/2 -translate-y-1/2 pointer-events-none" style={{ opacity: 0.1 }}>
        <TeamLogo team={team} size={narrow ? 220 : 300} />
      </div>
      <div className="absolute inset-x-0 top-0 h-1.5" style={{ background: `linear-gradient(90deg, ${accent}, ${COLORS.gold})` }} />
      {!narrow && hasChampionshipLogo(categoryKey) && (
        <ChampionshipLogo categoryKey={categoryKey} area={2400} maxHeight={44} maxWidth={150}
          className="absolute right-6 bottom-4" style={{ filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.7))" }} />
      )}
      <div className="relative flex items-center gap-3 sm:gap-5 px-4 sm:px-6 pr-12 sm:pr-16 py-4" style={{ minHeight: heroH }}>
        <div className="flex-shrink-0" style={{ filter: "drop-shadow(0 8px 18px rgba(0,0,0,0.55))" }}>
          <TeamLogo team={team} size={logoSize} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            {team.tier && <SlantTag color={withAlpha(accent, 0.9)} textColor="#fff">{tx(team.tier)}</SlantTag>}
            {narrow && hasChampionshipLogo(categoryKey) && (
              <ChampionshipLogo categoryKey={categoryKey} area={700} maxHeight={18} maxWidth={70} style={{ filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.7))" }} />
            )}
          </div>
          <h3 className="mt-2 text-2xl sm:text-4xl font-bold uppercase italic leading-[0.92] tracking-tight line-clamp-2 break-words" style={{ fontFamily: RAJ }}>{teamName}</h3>
          <div className="flex items-center gap-2 mt-3 flex-wrap">
            <span className="inline-flex items-baseline gap-1.5 px-2.5 py-1 rounded-md" style={{ background: "rgba(11,13,17,0.6)", border: `1px solid ${COLORS.rule}` }}>
              <span className="text-[10px] uppercase tracking-wider" style={{ color: COLORS.muted }}>{tx("Prestigio")}</span>
              <span className="text-lg font-bold italic leading-none" style={{ fontFamily: RAJ, color: COLORS.gold }}>{Number.isFinite(team.prestige) ? team.prestige : "—"}</span>
            </span>
            <span className="inline-flex items-baseline gap-1.5 px-2.5 py-1 rounded-md" title={`€${Math.round(team.budget || 0).toLocaleString()}`} style={{ background: "rgba(11,13,17,0.6)", border: `1px solid ${COLORS.rule}` }}>
              <span className="text-[10px] uppercase tracking-wider" style={{ color: COLORS.muted }}>{tx("Presupuesto")}</span>
              <span className="text-lg font-bold italic leading-none" style={{ fontFamily: RAJ, color: (team.budget || 0) < 0 ? COLORS.danger : COLORS.text }}>{compactMoney(team.budget)}</span>
            </span>
            {team.manufacturer && (
              <button onClick={() => onOpenManufacturerProfile?.(team.manufacturer, categoryKey)} disabled={!onOpenManufacturerProfile}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md hover:brightness-125 disabled:pointer-events-none" style={{ background: "rgba(11,13,17,0.6)", border: `1px solid ${COLORS.rule}` }}>
                <ManufacturerLogo name={team.manufacturer} accent={accent} size={28} />
                <span className="text-xs font-semibold" style={{ fontFamily: RAJ }}>{team.manufacturer}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const tabs = [["plantilla", tx("Plantilla")], ["moto", tx("Moto")], ["patrocinadores", tx("Patrocinadores")]];

  return (
    <ProfileShell onClose={onClose} onTop={onTop} hero={hero} tabs={tabs} tab={tab} onTab={setTab}>
      {tab === "plantilla" && (
        <>
          <SectionTitle color={accent}>{tx("Pilotos")}</SectionTitle>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
            {team.riders.map((r, i) => (
              <RosterCard key={r.id} rider={r} color={accent}
                tier={bikeTierForSeat(team, i, categoryKey, motogpSeatTiers)}
                points={riderStandings?.[r.id]?.points ?? 0}
                onOpen={() => onOpenRiderProfile(r, teamName, categoryKey)} />
            ))}
          </div>
          {team.testRider && (
            <>
              <SectionTitle color={accent}>{tx("Piloto probador")}</SectionTitle>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <RosterCard rider={team.testRider} color={accent} small points={null} roleLabel={gx(team.testRider, "Probador", "Probadora")}
                  onOpen={() => onOpenRiderProfile(team.testRider, teamName, categoryKey)} />
              </div>
            </>
          )}
        </>
      )}

      {tab === "moto" && (
        isSplit ? (
          <>
            <div className="relative overflow-hidden rounded-xl mb-4 flex items-center justify-center" style={{ background: teamGradient(accent, 0.7), border: `1px solid ${COLORS.rule}` }}>
              <div className="absolute inset-0" style={{ background: SCANLINES }} />
              <BikePhoto team={team} categoryKey={categoryKey} accent={accent} size={narrow ? 200 : 280} sizeClassName={narrow ? "w-full h-[180px]" : "w-full h-[240px]"} objectFit="contain" className="relative" />
            </div>
            {team.riders.map((r, i) => {
              const tier = bikeTierForSeat(team, i, categoryKey, motogpSeatTiers);
              const bike = bikeForSeat(team, i, categoryKey, manufacturerPreviousBikes, motogpSeatTiers);
              const seatAvg = Math.round(bikeAvg(bike));
              const seatModel = bikeModelFor(categoryKey, team.manufacturer, seasonNumber, tier || "factory");
              return (
                <div key={r.id} className="mb-5">
                  <SectionTitle color={accent} right={<span className="text-[11px] font-semibold px-2 py-0.5 rounded flex-shrink-0" style={{ background: withAlpha(accent, 0.2), color: COLORS.text }}>{MOTOGP_BIKE_TIER_LABELS[tier]}</span>}>
                    {r.name}
                  </SectionTitle>
                  {seatModel && <div className="text-lg font-bold italic uppercase mb-2" style={{ fontFamily: RAJ, color: accent }}>{seatModel}</div>}
                  <div className="mb-3"><AvgBar avg={seatAvg} color={accent} label={tx("Media")} /></div>
                  <BikeAreas bike={bike} color={accent} />
                </div>
              );
            })}
          </>
        ) : (
          <>
            <div className="relative overflow-hidden rounded-xl mb-4 flex items-center justify-center" style={{ background: teamGradient(accent, 0.7), border: `1px solid ${COLORS.rule}` }}>
              <div className="absolute inset-0" style={{ background: SCANLINES }} />
              <BikePhoto team={team} categoryKey={categoryKey} accent={accent} size={narrow ? 200 : 280} sizeClassName={narrow ? "w-full h-[180px]" : "w-full h-[240px]"} objectFit="contain" className="relative" />
            </div>
            {model && <div className="text-2xl sm:text-3xl font-bold italic uppercase leading-none mb-3" style={{ fontFamily: RAJ, color: COLORS.text }}>{model}</div>}
            <div className="mb-4"><AvgBar avg={avg} color={accent} label={tx("Media")} /></div>
            <BikeAreas bike={effectiveBike} color={accent} />
          </>
        )
      )}

      {tab === "patrocinadores" && (
        sponsorList.length === 0 ? (
          <p className="text-sm" style={{ color: COLORS.muted }}>{tx("Este equipo no tiene patrocinadores ahora mismo.")}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {sponsorList.map((s, i) => (
              <div key={i} className="relative overflow-hidden rounded-xl" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
                <div className="px-3 pt-2.5"><SlantTag color={i === 0 ? COLORS.gold : withAlpha(accent, 0.9)} textColor={i === 0 ? "#12151A" : "#fff"}>{s.roleLabel}</SlantTag></div>
                <div className="flex items-center justify-center p-4" style={{ aspectRatio: "3 / 1" }}>
                  <SponsorLogo name={s.name} height={narrow ? 64 : 80} className="max-h-full" />
                </div>
                <div className="px-3 pb-2.5 text-sm font-semibold truncate" style={{ fontFamily: RAJ, color: COLORS.muted }}>{s.name}</div>
              </div>
            ))}
          </div>
        )
      )}
    </ProfileShell>
  );
}
