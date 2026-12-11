import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Briefcase, PenLine, MessageCircle } from "lucide-react";
import { MAX_PERSUASION_PER_SEASON, PERSUASION_KEYS, PROMISE_KEYS, persuasionLabel } from "../utils/riderTalks.js";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { TeamLogo } from "./TeamLogo.jsx";
import { BroadcastAlert, RAJ, SectionBar, SlantButton, SlantTag } from "./Broadcast.jsx";
import { NegCard, NegChoice, NegField, NegFigure, NegLabel, NegQuote, NegotiationModal, ZONE_COLOR } from "./NegotiationKit.jsx";
import { useNarrow } from "./ProfileShell.jsx";
import { COLORS } from "../data/colors.js";
import { agentBriefing, joinSalaryReference, riderPersonality } from "../utils/marketAI.js";
import { pickNegotiationLine } from "../utils/negotiationDialogue.js";
import { computeMarketValue, unemployedFairSalary } from "../utils/riders.js";
import { teamDisplayName } from "../utils/teamNaming.js";
import { bikeAvg } from "../utils/bikeDevelopment.js";
import { teamHasSplitBikeTiers, bikeForSeat, MOTOGP_BIKE_TIER_LABELS, isRestrictedMotoGpSatellite } from "../data/motogpBikeTiers.js";
import { tx, txj } from "../i18n/index.js";
import { negotiationAskHalfWidth } from "../utils/scouting.js";


/**
 * Negociación con un piloto a través de su representante: primero te
 * cuenta cuánto le interesa vuestro proyecto (sin dinero de por medio),
 * qué pide y cuántos años prefiere; luego presentas una oferta formal y
 * la respuesta llega tras el próximo Gran Premio, comparada con las
 * demás ofertas que tenga.
 *
 * onSendOffer(teamOfferAmount, riderTerms) => "sent" | "favorable" |
 *   "dudoso" | "frio" | null — "sent" es lo normal (respuesta en el
 *   próximo GP); las otras tres, cuando se resuelve en el acto
 *   (completar plantilla sin GP por delante, piloto probador); null si
 *   no se pudo enviar (el aviso lo da el juego).
 * onClose(riderId, endedInRejection)
 */
export function NegotiationScreen({
  rider, categoryKey, playerTeam, currentTeamName, isUnemployed, contractYearsLeft, isRenewal,
  playerBikeAvg, currentTeamBikeAvg, releaseFee, scale, onSendOffer, onClose,
  motogpSeatTiers, manufacturerPreviousBikes, playerCategoryKey, breakDeal = null,
  persuasion = null, persuasionLocks = {}, onPersuade = null, waitingCallUp = false, marketPressure = 0,
  preseasonClause = null, maxYears = null,
}) {
  const personality = riderPersonality(rider);
  const narrow = useNarrow();
  // (al subir de categoría se parte de lo que se paga arriba, no de su sueldo de abajo)
  const baseFairSalary = isRenewal || !rider.salary
    ? Math.max(rider.salary || Math.round(computeMarketValue(rider, scale || 1) * 0.15), isRenewal ? (rider.raiseRequest?.ask || 0) : 0)
    : joinSalaryReference(rider, playerCategoryKey || categoryKey, rider._fromCategoryKey || categoryKey);
  // Sin equipo pide menos (rebaja al parado, utils/riders.js)
  const fairSalary = isUnemployed ? Math.min(baseFairSalary, unemployedFairSalary(rider, scale || 1)) : baseFairSalary;
  // Bug fixed (feature request): the screen gave no hint at all of what
  // the rider is CURRENTLY earning — the one number that actually tells
  // the player what bracket to open a negotiation in. A free agent has
  // no current deal to show, so this only applies to a rider who's
  // actually under contract somewhere.
  const hasCurrentContract = !isUnemployed && contractYearsLeft > 0;

  const [salary, setSalary] = useState(Math.round(fairSalary * 1.05));
  const [years, setYears] = useState(2);
  const [winBonus, setWinBonus] = useState(0);
  const [titleBonus, setTitleBonus] = useState(0);
  const [teamOfferAmount, setTeamOfferAmount] = useState(Math.round(releaseFee || 0));

  // MotoGP-only: when the player's own team runs two different bike
  // tiers (a Gresini/VR46-style split — see data/motogpBikeTiers.js's
  // own header comment), a new signing isn't just "our bike" — it's
  // "whichever of our two seats you'd actually get". Being able to
  // promise the BETTER one is a real card to play in a tough
  // negotiation, not just flavor: it changes bikeAvgOffered below,
  // which computeJoinScore already weighs directly. Only ever shown
  // for a genuinely NEW signing (isRenewal means they're already
  // sitting in one of these two seats — nothing to offer there) and
  // only when the choice is real (a split team has exactly one
  // "previous" seat to contrast against "customerTop" with).
  // Bug fixed: both this and isMotoGpFactory below used to check
  // categoryKey — the RIDER's own ORIGIN category (see
  // AdvancedFreeAgentSearch's own freeAgentEntries, which tags a free
  // agent with r._fromCategoryKey, null for a legend who's never
  // actually raced in this save) — instead of playerCategoryKey, the
  // category the DESTINATION team (playerTeam, always where a signing
  // actually lands) really races in. Whether a split-tier offer or a
  // test-rider role even makes sense only ever depends on the
  // destination, never on wherever this particular rider happens to
  // have come from — a cross-category signing (promoting a Moto2
  // rider into a MotoGP team) or a legend free agent with no origin
  // category at all both used to silently fail this check and lose
  // access to either feature, with no visible explanation.
  const effectivePlayerCategoryKey = playerCategoryKey || categoryKey;
  const isSplitMotoGpTeam = effectivePlayerCategoryKey === "motogp" && !isRenewal && teamHasSplitBikeTiers(playerTeam, effectivePlayerCategoryKey, motogpSeatTiers);
  const previousSeatIndex = isSplitMotoGpTeam ? motogpSeatTiers[playerTeam.name]?.findIndex((t) => t === "previous") : -1;
  const previousTierBikeAvg = isSplitMotoGpTeam
    ? bikeAvg(bikeForSeat(playerTeam, previousSeatIndex, effectivePlayerCategoryKey, manufacturerPreviousBikes, motogpSeatTiers))
    : null;
  const [offeredBikeTier, setOfferedBikeTier] = useState("customerTop");
  const effectivePlayerBikeAvg = isSplitMotoGpTeam
    ? (offeredBikeTier === "previous" ? previousTierBikeAvg : bikeAvg(playerTeam.bike))
    : playerBikeAvg;

  // MotoGP-only: only a FACTORY team has a test rider slot to fill at
  // all — a satellite team's own riders are titulares, full stop, no
  // choice to make here. Only offered on a genuinely NEW signing
  // (isRenewal means they're already sitting in one of the team's real
  // seats, titular or probador — see App.jsx's own role-change
  // handling for changing an EXISTING rider's role instead), and only
  // when the team doesn't already have a probador on the books, since
  // there's only ever one test rider seat to fill.
  const isMotoGpFactory = effectivePlayerCategoryKey === "motogp" && !isRestrictedMotoGpSatellite(playerTeam, effectivePlayerCategoryKey, motogpSeatTiers);
  const canOfferTestRiderRole = isMotoGpFactory && !isRenewal && (!playerTeam.testRider || playerTeam.testRider.releasedAtSeasonEnd || playerTeam.testRider.retiring) && playerTeam.riders.length >= 2;
  const [offeredRole, setOfferedRole] = useState("titular");

  const [result, setResult] = useState(null); // { kind: "sent" | "favorable" | "dudoso" | "frio", line }

  // Bug fixed (feature): this screen is only ever reached directly
  // now when NO team-side release step was needed — a renewal, a free
  // agent, a rider with a year or less left, or someone whose current
  // team already cleared the release separately (TeamNegotiationScreen).
  const needsTeamDeal = !preseasonClause && !isUnemployed && contractYearsLeft > 1 && currentTeamName;

  // El representante: interés por el proyecto (sin dinero), lo que pide
  // y los años que prefiere. Lo que pide te llega en una horquilla: más
  // estrecha cuanto mejor es tu director deportivo y si le has ojeado;
  // con tus propios pilotos lo sabes con exactitud.
  // Renovar a tu probador: sigue siendo probador
  const isOwnTestRider = isRenewal && playerTeam?.testRider?.id === rider.id;
  const offeredRoleEff = canOfferTestRiderRole ? offeredRole : isOwnTestRider ? "probador" : "titular";
  const brief = useMemo(() => agentBriefing(rider, playerTeam, effectivePlayerCategoryKey || categoryKey, {
    fromCategoryKey: rider._fromCategoryKey || categoryKey,
    bikeAvgOffered: effectivePlayerBikeAvg,
    currentBikeAvg: isUnemployed ? effectivePlayerBikeAvg : currentTeamBikeAvg,
    isUnemployed,
    seasonsUnsigned: rider.seasonsUnsigned || 0,
    isRenewal,
    offeredRole: offeredRoleEff,
    persuasionBonus: persuasion?.bonus || 0,
    waitingCallUp,
    marketPressure,
  }), [rider, playerTeam, categoryKey, effectivePlayerCategoryKey, isUnemployed, effectivePlayerBikeAvg, currentTeamBikeAvg, isRenewal, offeredRoleEff, persuasion?.bonus, waitingCallUp, marketPressure]);
  const askRange = useMemo(() => {
    if (!brief.ask) return null;
    if (isRenewal) return [brief.ask, brief.ask];
    let half = negotiationAskHalfWidth(playerTeam);
    if (playerTeam?.scoutReports?.[rider.id]) half *= 0.35;
    let h = 0;
    const key = String(rider.id);
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
    const u = (h % 1000) / 1000;
    const r5 = (v) => Math.round(v / 5000) * 5000;
    return [r5(brief.ask * (1 - half * u)), r5(brief.ask * (1 + half * (1 - u)))];
  }, [brief.ask, isRenewal, playerTeam, rider.id]);
  const interestZone = brief.interest === "muy_interesado" ? "favorable" : brief.interest === "no_interesado" ? "frio" : "dudoso";
  const [openingLine] = useState(() => pickNegotiationLine(personality, interestZone, []));
  // Por defecto, los años que prefiere
  // (sin pasar del tope: si la plaza del año que viene ya es de otro, 1)
  const yearsLimit = maxYears ?? 4;
  useEffect(() => { setYears(Math.min(brief.years, yearsLimit)); }, [brief.years, yearsLimit]);

  function handleSend() {
    if (result) return;
    const outcome = onSendOffer(teamOfferAmount, { salary, years, winBonus, titleBonus, bikeTier: isSplitMotoGpTeam ? offeredBikeTier : null, role: offeredRoleEff });
    if (!outcome) return;
    setResult({ kind: outcome, line: outcome === "sent" ? null : pickNegotiationLine(personality, outcome, [openingLine]) });
  }

  function handleClose() {
    onClose(rider.id, result?.kind === "frio");
  }

  const ended = !!result;
  const interestColor = { muy_interesado: COLORS.success, abierto: COLORS.gold, escucha: "#E08E45", no_interesado: COLORS.danger }[brief.interest];
  const offerVsAsk = askRange ? (salary >= askRange[1] ? "above" : salary >= askRange[0] ? "inside" : "below") : null;

  const fmtAsk = askRange ? (askRange[0] === askRange[1] ? txj("€{0}/año", askRange[0].toLocaleString()) : txj("€{0}–{1}/año", askRange[0].toLocaleString(), askRange[1].toLocaleString())) : tx("no hay cifra que le convenza");
  const offerColor = offerVsAsk === "below" ? COLORS.danger : offerVsAsk === "inside" ? COLORS.gold : COLORS.success;
  const destColor = playerTeam?.color || COLORS.gold;

  return (
    <NegotiationModal
      color={destColor}
      onClose={handleClose}
      kicker={isRenewal ? tx("Renovación") : tx("Negociación")}
      title={rider.name}
      visual={<RiderPhoto rider={rider} size={narrow ? 84 : 104} />}
      sub={(
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
          <span style={{ color: COLORS.muted }}>{isUnemployed ? tx("Agente libre") : currentTeamName}</span>
          <span className="flex items-center gap-1.5 min-w-0">
            <ArrowRight size={13} className="flex-shrink-0" />
            <TeamLogo team={playerTeam} size={18} />
            <span style={{ color: COLORS.gold }}>{teamDisplayName(playerTeam)}</span>
          </span>
        </span>
      )}
      meta={<SlantTag color="rgba(11,13,17,0.75)" textColor={COLORS.gold}>{tx(personality)}</SlantTag>}
      footer={result ? (
        <div className="space-y-3">
          <NegQuote color={ZONE_COLOR[result.kind] || COLORS.gold} who={tx("Su representante")}>
            {result.kind === "sent" ? tx("Oferta enviada. Su representante os dará la respuesta tras el próximo Gran Premio.") : result.line}
          </NegQuote>
          <SlantButton onClick={handleClose}>{tx("Terminar conversación")}</SlantButton>
        </div>
      ) : (
        <>
          {offerVsAsk && (
            <div className="text-xs font-semibold mb-2" style={{ color: offerColor }}>
              {offerVsAsk === "below" ? tx("Tu oferta está por debajo de lo que pide.") : offerVsAsk === "inside" ? tx("Tu oferta está dentro de la horquilla que pide.") : tx("Tu oferta supera lo que pide.")}
            </div>
          )}
          <SlantButton onClick={handleSend}>{tx("Presentar oferta formal")}</SlantButton>
        </>
      )}>
      {breakDeal && (
        <BroadcastAlert color={COLORS.gold}>
          <span className="text-xs" style={{ color: COLORS.text }}>{txj("Tiene precontrato con {0}. Solo lo romperá por una oferta claramente mejor; si acepta, pagaréis €{1} a {0}.", breakDeal.teamName, breakDeal.fee.toLocaleString())}</span>
        </BroadcastAlert>
      )}

      {/* El representante */}
      <div>
        <SectionBar Icon={Briefcase}>{tx("Su representante")}</SectionBar>
        <NegQuote color={interestColor}>“{openingLine}”</NegQuote>
        <div className="grid grid-cols-3 gap-2 mt-2">
          <NegCard color={interestColor}>
            <NegLabel>{tx("Interés")}</NegLabel>
            <div className="text-sm font-bold uppercase italic leading-tight mt-0.5" style={{ fontFamily: RAJ, color: interestColor }}>{INTEREST_LABEL[brief.interest]}</div>
          </NegCard>
          <NegCard>
            <NegLabel>{tx("Pide")}</NegLabel>
            <div className="text-sm font-bold italic tabular-nums leading-tight mt-0.5" style={{ fontFamily: RAJ, color: COLORS.text }}>{fmtAsk}</div>
          </NegCard>
          <NegCard>
            <NegLabel>{tx("Prefiere")}</NegLabel>
            <div className="text-sm font-bold italic leading-tight mt-0.5" style={{ fontFamily: RAJ, color: COLORS.text }}>{txj("{0} año{1}", brief.years, brief.years === 1 ? "" : "s")}</div>
          </NegCard>
        </div>
        {brief.reasons.length > 0 && (
          <ul className="mt-2 space-y-1">
            {brief.reasons.map((r) => (
              <li key={r.key} className="flex items-start gap-2 text-xs leading-snug" style={{ color: COLORS.text }}>
                <span className="flex-shrink-0 w-4 text-center font-bold" style={{ color: r.w > 0 ? COLORS.success : COLORS.danger }}>{r.w > 0 ? "+" : "−"}</span>
                <span>{REASON_LABEL[r.key] ?? r.key}</span>
              </li>
            ))}
          </ul>
        )}
        {askRange && askRange[0] !== askRange[1] && (
          <div className="text-[11px] mt-2" style={{ color: COLORS.muted }}>{tx("Cifra aproximada de tu director deportivo: ojea al piloto para afinarla.")}</div>
        )}
      </div>

      {/* Convencerle: argumentos (se comprueban) y promesas (se vigilan) */}
      {onPersuade && persuasion && (
        <PersuasionPanel persuasion={persuasion} locks={persuasionLocks} onPersuade={onPersuade} disabled={ended} isRenewal={isRenewal} />
      )}

      {/* Tu oferta */}
      <div>
        <SectionBar Icon={PenLine}>{tx("Tu oferta")}</SectionBar>
        <div className="space-y-2.5">
          {/* Contrato actual — la referencia para saber en qué horquilla negociar */}
          {hasCurrentContract && (
            <NegCard>
              <NegLabel className="mb-1.5">{txj("Contrato actual con {0}", currentTeamName)}</NegLabel>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs" style={{ color: COLORS.muted }}>
                <span>{tx("Sueldo:")} <b className="tabular-nums" style={{ color: COLORS.text }}>{txj("€{0}/año", Math.round(rider.salary || 0).toLocaleString())}</b></span>
                <span>{tx("Le quedan:")} <b style={{ color: COLORS.text }}>{txj("{0} año{1}", contractYearsLeft, contractYearsLeft === 1 ? "" : "s")}</b></span>
                {rider.winBonus > 0 && <span>{tx("Bonus victoria:")} <b className="tabular-nums" style={{ color: COLORS.text }}>€{Math.round(rider.winBonus).toLocaleString()}</b></span>}
                {rider.titleBonus > 0 && <span>{tx("Bonus título:")} <b className="tabular-nums" style={{ color: COLORS.text }}>€{Math.round(rider.titleBonus).toLocaleString()}</b></span>}
              </div>
            </NegCard>
          )}
          {isUnemployed && (
            <NegCard>
              <span className="text-xs" style={{ color: COLORS.muted }}>{tx("Sin equipo actual — como referencia, un sueldo justo para su nivel ronda los")} <b className="tabular-nums" style={{ color: COLORS.text }}>{txj("€{0}/año", Math.round(fairSalary).toLocaleString())}</b>.</span>
            </NegCard>
          )}
          {preseasonClause != null && (
            <NegCard color={COLORS.gold} tint>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold" style={{ color: COLORS.text }}>{txj("Cláusula de rescisión con {0}", currentTeamName)}</span>
                <NegFigure color={COLORS.gold} className="flex-shrink-0">€{preseasonClause.toLocaleString()}</NegFigure>
              </div>
              <div className="text-xs mt-1" style={{ color: COLORS.muted }}>{tx("Con el mercado cerrado se paga el doble de su valor. Solo se cobra si firma.")}</div>
            </NegCard>
          )}
          {needsTeamDeal && (
            <NegField label={txj("Rescisión de contrato con {0}", currentTeamName)} value={teamOfferAmount} onChange={setTeamOfferAmount} disabled={ended} color={COLORS.danger} suffix="€" />
          )}
          {isSplitMotoGpTeam && (
            <div>
              <NegLabel className="mb-1.5">{tx("Moto que le ofreces")}</NegLabel>
              <div className="grid grid-cols-2 gap-2">
                {["customerTop", "previous"].map((tier) => (
                  <NegChoice key={tier} active={offeredBikeTier === tier} disabled={ended} onClick={() => setOfferedBikeTier(tier)}
                    title={MOTOGP_BIKE_TIER_LABELS[tier]} sub={`${Math.round(tier === "previous" ? previousTierBikeAvg : bikeAvg(playerTeam.bike))}/100`} />
                ))}
              </div>
            </div>
          )}
          {canOfferTestRiderRole && (
            <div>
              <NegLabel className="mb-1.5">{tx("Rol que le ofreces")}</NegLabel>
              <div className="grid grid-cols-2 gap-2">
                {["titular", "probador"].map((role) => (
                  <NegChoice key={role} active={offeredRole === role} disabled={ended} onClick={() => setOfferedRole(role)}
                    title={role === "titular" ? tx("Piloto titular") : tx("Piloto probador")}
                    sub={role === "probador" ? tx("Deja de competir — muchos pilotos lo rechazan") : null} />
                ))}
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <NegField label={tx("Sueldo anual (€)")} value={salary} onChange={setSalary} disabled={ended} color={offerVsAsk ? offerColor : COLORS.text} />
            <NegField label={tx("Años de contrato")} value={years} min={1} max={yearsLimit} onChange={(v) => setYears(clampInt(v, 1, yearsLimit))} disabled={ended || yearsLimit === 1} />
            <NegField label={tx("Bonus por victoria (€)")} value={winBonus} onChange={setWinBonus} disabled={ended} />
            <NegField label={tx("Bonus por título (€)")} value={titleBonus} onChange={setTitleBonus} disabled={ended} />
          </div>
          {maxYears === 1 && (
            <p className="text-xs mt-2 leading-snug" style={{ color: COLORS.muted }}>{tx("La plaza del año que viene ya está comprometida con otro piloto: solo puede firmar hasta final de temporada.")}</p>
          )}
        </div>
      </div>
    </NegotiationModal>
  );
}

const INTEREST_LABEL = {
  muy_interesado: tx("Muy interesado"),
  abierto: tx("Abierto a escuchar"),
  escucha: tx("Escucha, sin más"),
  no_interesado: tx("No le interesa"),
};

const REASON_LABEL = {
  prestige_up: tx("Vuestro equipo tiene más prestigio"),
  prestige_down: tx("Vuestro equipo tiene menos prestigio que él"),
  bike_up: tx("Vuestra moto es mejor que la suya"),
  bike_down: tx("Vuestra moto es peor que la suya"),
  category_up: tx("Sería subir de categoría"),
  category_down: tx("Sería bajar de categoría"),
  unhappy_here: tx("No está contento en el equipo"),
  wants_change: tx("Está a disgusto donde está"),
  stays_home: tx("Seguir en casa le da tranquilidad"),
  needs_seat: tx("Está sin equipo"),
  test_role: tx("Ser probador le supone dejar de correr"),
  lead_rider: tx("Sería vuestro piloto de referencia"),
  persuaded: tx("Le ha convencido lo que le has dicho"),
  distrust: tx("No se ha creído lo que le has dicho"),
  second_rider: tx("No sería vuestro piloto de referencia"),
  wants_promotion: tx("Solo piensa en subir de categoría: mientras tenga opciones arriba, no negociará"),
};

/* Dos intentos por temporada para convencerle. Los argumentos se
   comprueban con la realidad (moto, peso del equipo, nivel frente a tu
   otro piloto); las promesas siempre suman, pero se vigilan después. */
function PersuasionPanel({ persuasion, locks, onPersuade, disabled, isRenewal }) {
  const left = MAX_PERSUASION_PER_SEASON - persuasion.used.length;
  const keys = PERSUASION_KEYS.filter((k) => !(isRenewal && k === "project"));
  const credColor = { yes: COLORS.success, partly: COLORS.gold, no: COLORS.danger, promise: COLORS.ice };
  return (
    <div>
      <div className="flex items-center gap-2">
        <div className="flex-1 min-w-0"><SectionBar Icon={MessageCircle}>{tx("Convencerle")}</SectionBar></div>
      </div>
      <div className="text-xs -mt-1 mb-2" style={{ color: left > 0 ? COLORS.muted : COLORS.danger }}>{left > 0 ? txj("{0} intento{1} esta temporada", left, left === 1 ? "" : "s") : tx("Ya no te escucha más esta temporada")}</div>
      {(persuasion.log || []).map((l) => (
        <NegCard key={l.key} color={credColor[l.credible] || COLORS.muted} className="mb-1.5">
          <div className="text-xs font-semibold mb-0.5" style={{ color: COLORS.text }}>«{persuasionLabel(l.key)}»</div>
          <div className="text-xs leading-snug" style={{ color: COLORS.muted }}>{l.text}</div>
        </NegCard>
      ))}
      {left > 0 && !disabled && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {keys.filter((k) => !persuasion.used.includes(k)).map((k) => {
            const locked = !!locks?.[k];
            const isPromise = PROMISE_KEYS.includes(k);
            return (
              <div key={k} title={locked ? tx("Ya se lo has prometido a otro piloto") : undefined}>
                <NegChoice onClick={() => onPersuade(k)} disabled={locked} color={isPromise ? COLORS.ice : COLORS.gold}>
                  {isPromise && <NegLabel color={COLORS.ice}>{tx("Promesa")}</NegLabel>}
                  <div className="text-xs font-semibold leading-snug" style={{ color: COLORS.text }}>{persuasionLabel(k)}</div>
                </NegChoice>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function clampInt(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
