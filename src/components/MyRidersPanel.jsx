import { AlertTriangle, ArrowLeftRight, Award, ChevronRight, Flag, Star, Trophy } from "lucide-react";
import { Panel } from "./UIPrimitives.jsx";
import { GhostNumber, RAJ, SCANLINES, teamGradient, withAlpha } from "./Broadcast.jsx";
import { useNarrow } from "./ProfileShell.jsx";
import { attrColor, confidenceColor } from "./RiderProfileStats.jsx";
import { bikeConfidenceNow, confidenceLabel } from "../utils/bikeConfidence.js";
import { COLORS } from "../data/colors.js";
import { CountryFlag } from "./CountryFlag.jsx";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { RiderNumber } from "./RiderNumber.jsx";
import { bikeTierForSeat, MOTOGP_BIKE_TIER_LABELS } from "../data/motogpBikeTiers.js";
import { overallRating } from "../utils/riders.js";
import { teamDisplayName } from "../utils/teamNaming.js";
import { tx, txj, ordinal } from "../i18n/index.js";

/** This rider's current position in the FULL category standings (not
 * just this team's own two riders) — riderStandings already covers
 * every rider in the category, so this just ranks all of them by
 * points and finds where this one lands. Ties keep whatever order
 * they already had (no separate tiebreaker logic exists elsewhere for
 * this, so none is invented here either). */
function currentRank(riderStandings, riderId) {
  const ranked = Object.entries(riderStandings || {}).sort((a, b) => (b[1]?.points ?? 0) - (a[1]?.points ?? 0));
  const idx = ranked.findIndex(([id]) => id === riderId);
  return idx === -1 ? null : idx + 1;
}

/**
 * A single rider's row — matches the reference layout: number + photo,
 * then name/nationality/contract info, then the attribute hexagon,
 * then this season's stat cards + points, then a chevron through to
 * the full profile. Always shows everything at once (no second,
 * nested expand/collapse inside an already-expanded panel) — a
 * horizontal 4-part row from sm upward, stacked into readable blocks
 * on a narrow phone screen instead of cramming four columns into it.
 */
export function RiderRow({ rider, isSubstitute, ownerName, substituteFor, points, wins, podiums, rank, category, accent, openProfile, teamName, seasonNumber, teamTier, bikeTier, team = null, round = null }) {
  // Tarjeta de retransmisión: cara recortada, dorsal de fondo, la media
  // pegada al nombre (como en la ficha) y los números de la temporada.
  const narrow = useNarrow();
  const ovr = overallRating(rider);
  const nameSize = narrow ? 18 : 26;
  const nameLine = narrow ? 20 : 28;
  const status = MOTOGP_BIKE_TIER_LABELS[bikeTier] || tx(teamTier) || null;
  const injured = rider.injury && rider.injury.gpRemaining > 0;
  const confidence = team ? bikeConfidenceNow(rider, team, { categoryKey: category, seasonNumber, round }) : null;
  const tiles = (
    <>
      <SeasonTile icon={Trophy} value={podiums} label={tx("Podios")} />
      <SeasonTile icon={Flag} value={wins} label={tx("Victorias")} />
      <SeasonTile icon={Award} value={rank != null ? ordinal(rank) : "—"} label={tx("Puesto")} />
      <SeasonTile value={points} label={tx("Puntos")} color={COLORS.gold} />
    </>
  );
  return (
    <button
      onClick={() => openProfile(rider, teamName, category)}
      className="relative overflow-hidden w-full text-left rounded-xl mb-2.5 sm:mb-3 last:mb-0 block hover:brightness-110 transition"
      style={{ background: teamGradient(accent, 0.95), border: `1px solid ${withAlpha(accent, 0.4)}` }}
    >
      <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
      <GhostNumber number={rider.number} riderId={rider.photoId || rider.id} imgSize={narrow ? 140 : 200} imgOpacity={0.14}
        imgClassName={narrow ? "-right-6 -bottom-10" : "right-72 -bottom-14"} className={narrow ? "right-2 -bottom-3 text-[80px]" : "right-80 -bottom-6 text-[120px]"} />
      <div className="relative flex items-stretch">
        <div className="self-end -mb-px flex-shrink-0 ml-1 sm:ml-2" style={{ filter: "drop-shadow(0 6px 12px rgba(0,0,0,0.55))" }}>
          <RiderPhoto rider={rider} size={narrow ? 84 : 118} />
        </div>
        <div className="min-w-0 flex-1 flex items-center gap-4 py-3 pl-2 sm:pl-3 pr-3 sm:pr-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-start min-w-0" style={{ gap: narrow ? 7 : 10 }}>
              <span className="flex-shrink-0 flex items-center justify-center font-bold italic rounded" title={tx("Media")}
                style={{ height: nameLine, minWidth: Math.round(nameLine * 1.3), padding: "0 4px 0 2px", fontSize: Math.round(nameLine * 0.74), lineHeight: 1, fontFamily: RAJ, background: "rgba(11,13,17,0.85)", color: ovr >= 80 ? attrColor(ovr) : COLORS.text }}>{ovr}</span>
              <span className="min-w-0 font-bold uppercase italic tracking-tight truncate pr-1" style={{ fontFamily: RAJ, fontSize: nameSize, lineHeight: `${nameLine}px`, color: COLORS.text }}>{rider.name}</span>
            </div>
            <div className="flex items-center gap-2 mt-1.5 min-w-0">
              {!isSubstitute && rider.number != null && <RiderNumber rider={rider} size={narrow ? 24 : 30} categoryKey={category} plain />}
              {rider.nat && <span className="flex-shrink-0 flex"><CountryFlag nat={rider.nat} width={narrow ? 18 : 20} /></span>}
              <span className="text-xs truncate" style={{ color: "rgba(255,255,255,0.75)" }}>
                {isSubstitute
                  ? txj("Sustituto de {0}", ownerName || tx("piloto lesionado"))
                  : [txj("{0} años", rider.age), status].filter(Boolean).join(" · ")}
              </span>
            </div>
            {!isSubstitute && (
              <div className="text-[11px] mt-1 truncate" style={{ color: COLORS.muted }}>
                {[txj("Contrato {0} año{1}", rider.contractYears ?? 0, (rider.contractYears ?? 0) === 1 ? "" : "s"), txj("€{0}/año", (rider.salary || 0).toLocaleString())].join(" · ")}
              </div>
            )}
            {confidence != null && (
              <div className="flex items-center gap-2 mt-1.5 min-w-0" title={tx("Confianza con la moto")}>
                <span className="text-[11px] flex-shrink-0" style={{ color: COLORS.muted }}>{tx("Confianza")}</span>
                <span className="h-1.5 rounded-full flex-1 max-w-[120px]" style={{ background: "rgba(255,255,255,0.14)" }}>
                  <span className="block h-1.5 rounded-full" style={{ width: `${Math.max(3, Math.min(100, confidence))}%`, background: confidenceColor(confidence) }} />
                </span>
                <span className="text-[11px] font-semibold truncate" style={{ color: confidenceColor(confidence) }}>{tx(confidenceLabel(confidence))}</span>
              </div>
            )}
            {injured && (
              <div className="text-xs mt-1 flex items-center gap-1" style={{ color: "#FF8A8A" }}>
                <AlertTriangle size={11} className="flex-shrink-0" />
                <span className="truncate">{rider.injury.sidelined ? tx("Lesión {0} · vuelve en {1} GP{2}", rider.injury.severityLabel, rider.injury.gpRemaining, rider.injury.gpRemaining === 1 ? "" : "s") : tx("Lesión leve ({0} GP) · rendimiento mermado", rider.injury.gpRemaining)}</span>
              </div>
            )}
            {substituteFor && (
              <div className="text-xs mt-1 flex items-center gap-1.5" style={{ color: COLORS.gold }}>
                <ArrowLeftRight size={11} className="flex-shrink-0" /> {txj("Sustituto de {0}", substituteFor)}</div>
            )}
            {rider.retiring && (
              <div className="text-xs mt-1 flex items-center gap-1.5" style={{ color: COLORS.muted }}>
                <Flag size={11} className="flex-shrink-0" /> <span className="truncate">{tx("Se retira al acabar la temporada")}</span></div>
            )}
            {rider.onLoan && (
              <div className="text-xs mt-1 flex items-center gap-1.5" style={{ color: COLORS.gold }}>
                <ArrowLeftRight size={11} className="flex-shrink-0" /> <span className="truncate">{txj("Cedido a {0} (sustituye a {1})", rider.onLoan.toTeamName, rider.onLoan.ownerName || "—")}</span></div>
            )}
            {rider.loan && (
              <div className="text-xs mt-1 flex items-center gap-1.5" style={{ color: COLORS.gold }}>
                <ArrowLeftRight size={11} className="flex-shrink-0" /> <span className="truncate">{txj("Cedido por {0}", rider.loan.fromTeamName)}</span></div>
            )}
          </div>
          {!narrow && <div className="grid grid-cols-4 gap-1.5 w-[300px] flex-shrink-0">{tiles}</div>}
        </div>
        <ChevronRight size={20} style={{ color: COLORS.muted }} className="hidden sm:block flex-shrink-0 self-center mr-2" />
      </div>
      {narrow && (
        <div className="relative grid grid-cols-4 gap-1.5 p-2" style={{ background: "rgba(11,13,17,0.55)", borderTop: `1px solid ${COLORS.rule}` }}>{tiles}</div>
      )}
    </button>
  );
}

/** Dato de la temporada en una casilla oscura (podios, victorias...) */
function SeasonTile({ icon: Icon, value, label, color }) {
  return (
    <div className="rounded-md px-1 py-1.5 flex flex-col items-center justify-center min-w-0" style={{ background: "rgba(11,13,17,0.6)", border: `1px solid ${COLORS.rule}` }}>
      <div className="flex items-center gap-1">
        {Icon && <Icon size={11} style={{ color: COLORS.gold }} className="flex-shrink-0" />}
        <span className="text-base sm:text-lg font-bold italic leading-none pr-0.5" style={{ fontFamily: RAJ, color: color || COLORS.text }}>{value}</span>
      </div>
      <span className="text-[8px] sm:text-[9px] uppercase tracking-wider mt-1 font-semibold truncate max-w-full" style={{ color: COLORS.muted, fontFamily: RAJ }}>{label}</span>
    </div>
  );
}

/**
 * "Mis pilotos" — used identically from both the Inicio screen and the
 * Pilotos screen (previously duplicated JSX in each, now one shared
 * component so a future change only needs making once).
 *
 * Always shown fully expanded — no collapse/expand toggle at all, on
 * either screen it appears on. Every rider row shows everything at
 * once (number, photo, contract grid, attribute hexagon on the rider's
 * own profile now instead of here, and this season's podiums/wins/
 * rank/points) the moment the panel itself renders. Tapping anywhere
 * on a row opens that rider's full profile.
 */
export function MyRidersPanel({ playerTeam, riderStandings, riderWins, riderPodiums, gpHistory, category, seasonNumber, round = null, accent, openProfile, motogpSeatTiers }) {
  const teamName = teamDisplayName(playerTeam);
  return (
    <Panel
      title={tx("Mis pilotos")}
      icon={Star}
      accent={accent}
    >
      <>
        {playerTeam.riders.map((r, i) => (
          <RiderRow
            key={r.id}
            rider={r}
            category={category}
            accent={accent}
            openProfile={openProfile}
            teamName={teamName}
            teamTier={playerTeam.tier}
            bikeTier={bikeTierForSeat(playerTeam, i, category, motogpSeatTiers)}
            seasonNumber={seasonNumber}
            team={playerTeam}
            round={round}
            points={riderStandings[r.id]?.points ?? 0}
            wins={riderWins?.[r.id] ?? 0}
            podiums={riderPodiums?.[r.id] ?? 0}
            rank={currentRank(riderStandings, r.id)}
          />
        ))}
        {Object.entries(playerTeam.substitutes || {}).map(([ownerId, sub]) => {
          // Bug fixed: a team's own test rider (see utils/testRiders.js)
          // stepping in to cover an injured titular still lives in
          // BOTH playerTeam.substitutes (the seat they're temporarily
          // filling) AND playerTeam.testRider (their own real slot) at
          // once — rendering both loops unconditionally showed them as
          // two separate rows, one labeled "probador" and one labeled
          // "sustituto", as if they were two different people. Skipped
          // here; their own row in the "Piloto probador" section below
          // picks up the exact same "Sustituto de X" legend instead, so
          // they show up once, with both facts visible on that one row.
          if (playerTeam.testRider && sub.id === playerTeam.testRider.id) return null;
          const owner = playerTeam.riders.find((r) => r.id === ownerId);
          return (
            <RiderRow
              key={sub.id}
              rider={sub}
              isSubstitute
              ownerName={owner?.name}
              category={category}
              accent={accent}
              openProfile={openProfile}
              teamName={teamName}
              seasonNumber={seasonNumber}
              team={playerTeam}
              round={round}
              points={riderStandings[sub.id]?.points ?? 0}
              wins={riderWins?.[sub.id] ?? 0}
              podiums={riderPodiums?.[sub.id] ?? 0}
              rank={currentRank(riderStandings, sub.id)}
            />
          );
        })}
        {playerTeam.testRider && (() => {
          // Same reasoning as the skip above, from the other side: if
          // this exact rider is the value for some owner's seat in
          // playerTeam.substitutes, they're actively covering an
          // injury right now — that owner's name is threaded through
          // as ownerName/isSubstitute so RiderRow shows the identical
          // yellow "Sustituto de X" legend a hired-in substitute gets,
          // right here on their own probador row, instead of a second
          // row elsewhere.
          const coveringForId = Object.entries(playerTeam.substitutes || {}).find(([, s]) => s.id === playerTeam.testRider.id)?.[0];
          const coveringForName = coveringForId ? playerTeam.riders.find((r) => r.id === coveringForId)?.name : null;
          return (
            <>
              <div className="flex items-center gap-2 mt-4 mb-2">
                <span className="h-3.5 w-1" style={{ background: accent, transform: "skewX(-18deg)" }} />
                <span className="text-xs font-bold uppercase italic tracking-wider pr-0.5" style={{ color: COLORS.muted, fontFamily: RAJ }}>{tx("Piloto probador")}</span>
              </div>
              <RiderRow
                key={playerTeam.testRider.id}
                rider={playerTeam.testRider}
                substituteFor={coveringForName}
                category={category}
                accent={accent}
                openProfile={openProfile}
                teamName={teamName}
                teamTier={playerTeam.tier}
                seasonNumber={seasonNumber}
                team={playerTeam}
                round={round}
                points={riderStandings[playerTeam.testRider.id]?.points ?? 0}
                wins={riderWins?.[playerTeam.testRider.id] ?? 0}
                podiums={riderPodiums?.[playerTeam.testRider.id] ?? 0}
                rank={currentRank(riderStandings, playerTeam.testRider.id)}
              />
            </>
          );
        })()}
      </>
    </Panel>
  );
}
