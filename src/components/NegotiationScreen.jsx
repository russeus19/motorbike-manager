import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Briefcase, MessageCircle, X } from "lucide-react";
import { MAX_PERSUASION_PER_SEASON, PERSUASION_KEYS, PROMISE_KEYS, persuasionLabel } from "../utils/riderTalks.js";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { COLORS } from "../data/colors.js";
import { agentBriefing, riderPersonality } from "../utils/marketAI.js";
import { pickNegotiationLine } from "../utils/negotiationDialogue.js";
import { computeMarketValue } from "../utils/riders.js";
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
  preseasonClause = null,
}) {
  const personality = riderPersonality(rider);
  const fairSalary = rider.salary || Math.round(computeMarketValue(rider, scale || 1) * 0.15);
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
  const canOfferTestRiderRole = isMotoGpFactory && !isRenewal && (!playerTeam.testRider || playerTeam.testRider.releasedAtSeasonEnd) && playerTeam.riders.length >= 2;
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
  useEffect(() => { setYears(brief.years); }, [brief.years]);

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

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4 z-50" style={{ background: "rgba(0,0,0,0.65)" }} onClick={handleClose}>
      <div className="w-full max-w-lg rounded-2xl border flex flex-col" style={{ background: COLORS.bg, borderColor: COLORS.rule, maxHeight: "85vh", boxShadow: "0 20px 50px rgba(0,0,0,0.45)" }} onClick={(e) => e.stopPropagation()}>
        {/* Cabecera — el piloto */}
        <div className="relative flex items-center gap-4 p-5 pb-4 flex-shrink-0" style={{ borderBottom: `1px solid ${COLORS.rule}` }}>
          <button onClick={handleClose} className="absolute right-4 top-5" aria-label={tx("Cerrar conversación")}>
            <X size={20} style={{ color: COLORS.muted }} />
          </button>
          <RiderPhoto rider={rider} size={68} shape="circle" />
          <div className="min-w-0">
            <div className="text-xl font-bold leading-tight" style={{ color: COLORS.text, fontFamily: "Rajdhani, sans-serif" }}>{rider.name}</div>
            <div className="flex items-center gap-1.5 mt-1 text-sm" style={{ color: COLORS.muted }}>
              {isUnemployed ? tx("Agente libre") : currentTeamName}
              <ArrowRight size={13} />
              <span style={{ color: COLORS.gold }}>{teamDisplayName(playerTeam)}</span>
            </div>
            <span className="inline-block mt-1.5 text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: `${COLORS.gold}22`, color: COLORS.gold, border: `1px solid ${COLORS.gold}` }}>
              {tx(personality)}
            </span>
          </div>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-4">
          {breakDeal && (
            <div className="rounded-xl p-3 text-xs" style={{ background: "rgba(212,167,44,0.1)", border: "1px solid #D4A72C", color: "#D4A72C" }}>
              {txj("Tiene precontrato con {0}. Solo lo romperá por una oferta claramente mejor; si acepta, pagaréis €{1} a {0}.", breakDeal.teamName, breakDeal.fee.toLocaleString())}
            </div>
          )}

          {/* El representante */}
          <div className="rounded-xl p-3" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}` }}>
            <div className="flex items-center gap-2 mb-2">
              <Briefcase size={15} style={{ color: COLORS.muted }} />
              <span className="text-xs uppercase tracking-wider" style={{ color: COLORS.muted }}>{tx("Su representante")}</span>
            </div>
            <p className="text-sm leading-relaxed mb-2.5" style={{ color: COLORS.text }}>“{openingLine}”</p>
            <div className="text-xs mb-2" style={{ color: COLORS.muted }}>{tx("Interés en vuestro proyecto:")} <span className="font-bold" style={{ color: interestColor }}>{INTEREST_LABEL[brief.interest]}</span></div>
            {brief.reasons.length > 0 && (
              <ul className="text-xs space-y-0.5 mb-2.5">
                {brief.reasons.map((r) => (
                  <li key={r.key} style={{ color: r.w > 0 ? COLORS.success : COLORS.danger }}>{r.w > 0 ? "+ " : "− "}{REASON_LABEL[r.key] ?? r.key}</li>
                ))}
              </ul>
            )}
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs" style={{ color: COLORS.muted }}>
              <span>{tx("Pide:")} <span className="font-mono" style={{ color: COLORS.text }}>
                {askRange ? (askRange[0] === askRange[1] ? txj("€{0}/año", askRange[0].toLocaleString()) : txj("€{0}–{1}/año", askRange[0].toLocaleString(), askRange[1].toLocaleString())) : tx("no hay cifra que le convenza")}
              </span></span>
              <span>{tx("Prefiere:")} <span className="font-mono" style={{ color: COLORS.text }}>{txj("{0} año{1}", brief.years, brief.years === 1 ? "" : "s")}</span></span>
            </div>
            {askRange && askRange[0] !== askRange[1] && (
              <div className="text-[11px] mt-1.5" style={{ color: COLORS.muted }}>{tx("Cifra aproximada de tu director deportivo: ojea al piloto para afinarla.")}</div>
            )}
          </div>

          {/* Convencerle: argumentos (se comprueban) y promesas (se vigilan) */}
          {onPersuade && persuasion && (
            <PersuasionPanel persuasion={persuasion} locks={persuasionLocks} onPersuade={onPersuade} disabled={ended} isRenewal={isRenewal} />
          )}

          {/* Contrato actual — la referencia para saber en qué horquilla negociar */}
          {hasCurrentContract && (
            <div className="rounded-xl p-3 text-xs" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
              <div className="uppercase tracking-wider mb-1.5" style={{ color: COLORS.muted }}>{txj("Contrato actual con {0}", currentTeamName)}</div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1" style={{ color: COLORS.text }}>
                <span>{tx("Sueldo:")} <span className="font-mono">{txj("€{0}/año", Math.round(rider.salary || 0).toLocaleString())}</span></span>
                <span>{tx("Le quedan:")} <span className="font-mono">{txj("{0} año{1}", contractYearsLeft, contractYearsLeft === 1 ? "" : "s")}</span></span>
                {rider.winBonus > 0 && <span>{tx("Bonus victoria:")} <span className="font-mono">€{Math.round(rider.winBonus).toLocaleString()}</span></span>}
                {rider.titleBonus > 0 && <span>{tx("Bonus título:")} <span className="font-mono">€{Math.round(rider.titleBonus).toLocaleString()}</span></span>}
              </div>
            </div>
          )}
          {isUnemployed && (
            <div className="rounded-xl p-3 text-xs" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.muted }}>{tx("Sin equipo actual — como referencia, un sueldo justo para su nivel ronda los")} <span className="font-mono" style={{ color: COLORS.text }}>{txj("€{0}/año", Math.round(fairSalary).toLocaleString())}</span>.
            </div>
          )}

          {/* Condiciones económicas */}
          {preseasonClause != null && (
            <div className="rounded-lg px-3 py-2 text-xs" style={{ background: `${COLORS.gold}14`, border: `1px solid ${COLORS.gold}`, color: COLORS.muted }}>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span style={{ color: COLORS.text }}>{txj("Cláusula de rescisión con {0}", currentTeamName)}</span>
                <span className="font-mono shrink-0" style={{ color: COLORS.gold }}>€{preseasonClause.toLocaleString()}</span>
              </div>
              <div className="mt-1">{tx("Con el mercado cerrado se paga el doble de su valor. Solo se cobra si firma.")}</div>
            </div>
          )}
          {needsTeamDeal && (
            <div className="flex items-center justify-between text-sm rounded-lg px-3 py-2" style={{ background: `${COLORS.danger}18`, border: `1px solid ${COLORS.danger}` }}>
              <span style={{ color: COLORS.text }}>{txj("Rescisión de contrato con {0}", currentTeamName)}</span>
              <input type="number" value={teamOfferAmount} onChange={(e) => setTeamOfferAmount(Number(e.target.value))} disabled={ended}
                className="w-28 text-right font-mono px-2 py-1 rounded" style={{ background: COLORS.panel2, color: COLORS.danger, border: `1px solid ${COLORS.rule}` }} />
            </div>
          )}
          {isSplitMotoGpTeam && (
            <div>
              <div className="text-xs mb-1.5" style={{ color: COLORS.muted }}>{tx("Moto que le ofreces")}</div>
              <div className="grid grid-cols-2 gap-2">
                {["customerTop", "previous"].map((tier) => (
                  <button key={tier} disabled={ended} onClick={() => setOfferedBikeTier(tier)}
                    className="rounded-lg px-3 py-2 text-left text-xs disabled:opacity-60"
                    style={{ background: offeredBikeTier === tier ? `${COLORS.gold}18` : COLORS.panel2, border: `1px solid ${offeredBikeTier === tier ? COLORS.gold : COLORS.rule}` }}>
                    <div className="font-bold" style={{ color: COLORS.text }}>{MOTOGP_BIKE_TIER_LABELS[tier]}</div>
                    <div className="font-mono mt-0.5" style={{ color: offeredBikeTier === tier ? COLORS.gold : COLORS.muted }}>
                      {Math.round(tier === "previous" ? previousTierBikeAvg : bikeAvg(playerTeam.bike))}/100
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
          {canOfferTestRiderRole && (
            <div>
              <div className="text-xs mb-1.5" style={{ color: COLORS.muted }}>{tx("Rol que le ofreces")}</div>
              <div className="grid grid-cols-2 gap-2">
                {["titular", "probador"].map((role) => (
                  <button key={role} disabled={ended} onClick={() => setOfferedRole(role)}
                    className="rounded-lg px-3 py-2 text-left text-xs disabled:opacity-60"
                    style={{ background: offeredRole === role ? `${COLORS.gold}18` : COLORS.panel2, border: `1px solid ${offeredRole === role ? COLORS.gold : COLORS.rule}` }}>
                    <div className="font-bold" style={{ color: COLORS.text }}>{role === "titular" ? tx("Piloto titular") : tx("Piloto probador")}</div>
                    {role === "probador" && <div className="mt-0.5" style={{ color: COLORS.muted }}>{tx("Deja de competir — muchos pilotos lo rechazan")}</div>}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs" style={{ color: COLORS.muted }}>{tx("Sueldo anual (€)")}<input type="number" value={salary} disabled={ended} onChange={(e) => setSalary(Number(e.target.value))}
                className="px-2 py-1.5 rounded-lg font-mono" style={{ background: COLORS.panel2, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
            </label>
            <label className="flex flex-col gap-1 text-xs" style={{ color: COLORS.muted }}>{tx("Años de contrato")}<input type="number" min={1} max={4} value={years} disabled={ended} onChange={(e) => setYears(clampInt(Number(e.target.value), 1, 4))}
                className="px-2 py-1.5 rounded-lg font-mono" style={{ background: COLORS.panel2, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
            </label>
            <label className="flex flex-col gap-1 text-xs" style={{ color: COLORS.muted }}>{tx("Bonus por victoria (€)")}<input type="number" value={winBonus} disabled={ended} onChange={(e) => setWinBonus(Number(e.target.value))}
                className="px-2 py-1.5 rounded-lg font-mono" style={{ background: COLORS.panel2, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
            </label>
            <label className="flex flex-col gap-1 text-xs" style={{ color: COLORS.muted }}>{tx("Bonus por título (€)")}<input type="number" value={titleBonus} disabled={ended} onChange={(e) => setTitleBonus(Number(e.target.value))}
                className="px-2 py-1.5 rounded-lg font-mono" style={{ background: COLORS.panel2, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
            </label>
          </div>
        </div>

        <div className="p-4 flex-shrink-0" style={{ borderTop: `1px solid ${COLORS.rule}` }}>
          {result ? (
            <div className="space-y-3">
              <div className="rounded-lg p-3 text-sm flex items-start gap-2" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}>
                <MessageCircle size={16} style={{ color: COLORS.gold, flexShrink: 0, marginTop: 2 }} />
                <span>{result.kind === "sent" ? tx("Oferta enviada. Su representante os dará la respuesta tras el próximo Gran Premio.") : result.line}</span>
              </div>
              <button onClick={handleClose} className="w-full py-3 rounded-lg font-bold" style={{ background: COLORS.gold, color: COLORS.bg }}>{tx("Terminar conversación")}</button>
            </div>
          ) : (
            <>
              {offerVsAsk && (
                <div className="text-xs mb-2" style={{ color: offerVsAsk === "below" ? COLORS.danger : offerVsAsk === "inside" ? COLORS.gold : COLORS.success }}>
                  {offerVsAsk === "below" ? tx("Tu oferta está por debajo de lo que pide.") : offerVsAsk === "inside" ? tx("Tu oferta está dentro de la horquilla que pide.") : tx("Tu oferta supera lo que pide.")}
                </div>
              )}
              <button onClick={handleSend} className="w-full py-3 rounded-lg font-bold" style={{ background: COLORS.gold, color: COLORS.bg }}>{tx("Presentar oferta formal")}</button>
            </>
          )}
        </div>
      </div>
    </div>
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
    <div className="rounded-xl p-3" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}` }}>
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-sm font-bold" style={{ fontFamily: "Rajdhani, sans-serif", color: COLORS.text }}>{tx("Convencerle")}</span>
        <span className="text-xs" style={{ color: COLORS.muted }}>{left > 0 ? txj("{0} intento{1} esta temporada", left, left === 1 ? "" : "s") : tx("Ya no te escucha más esta temporada")}</span>
      </div>
      {(persuasion.log || []).map((l) => (
        <div key={l.key} className="text-xs rounded-lg px-2.5 py-2 mb-1.5 leading-snug" style={{ background: COLORS.panel2, borderLeft: `3px solid ${credColor[l.credible] || COLORS.muted}`, color: COLORS.text }}>
          <div className="font-semibold mb-0.5">«{persuasionLabel(l.key)}»</div>
          <div style={{ color: COLORS.muted }}>{l.text}</div>
        </div>
      ))}
      {left > 0 && !disabled && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-1">
          {keys.filter((k) => !persuasion.used.includes(k)).map((k) => {
            const locked = !!locks?.[k];
            const isPromise = PROMISE_KEYS.includes(k);
            return (
              <button key={k} onClick={() => onPersuade(k)} disabled={locked}
                title={locked ? tx("Ya se lo has prometido a otro piloto") : undefined}
                className="text-left text-xs rounded-lg px-2.5 py-2 disabled:opacity-40"
                style={{ background: COLORS.panel2, border: `1px solid ${isPromise ? `${COLORS.ice}80` : COLORS.rule}`, color: COLORS.text }}>
                {isPromise && <span className="font-semibold" style={{ color: COLORS.ice }}>{tx("Promesa")} · </span>}
                {persuasionLabel(k)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function clampInt(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
