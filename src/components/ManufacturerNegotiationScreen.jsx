import { useState, useMemo } from "react";
import { RAJ, SectionBar, SlantButton } from "./Broadcast.jsx";
import { NegCard, NegChoice, NegLabel, NegQuote, NegThermometer, NegotiationModal, ZONE_COLOR } from "./NegotiationKit.jsx";
import { ManufacturerLogo } from "./ManufacturerLogo.jsx";
import { COLORS } from "../data/colors.js";
import { MANUFACTURER_DIALOGUE } from "../data/manufacturerDialogue.js";
import { thermometerZone } from "../utils/negotiationDialogue.js";
import {
  MANUFACTURER_REQUEST_TYPES, availableManufacturerRequests, computeManufacturerRequestScore,
  computeOtherManufacturerInterest, otherManufacturerCandidates, ensureManufacturerContract, manufacturerBikeOffer,
} from "../utils/manufacturerNegotiation.js";
import { MOTOGP_BIKE_TIER_LABELS, committedCustomerTopCount, MOTOGP_CUSTOMER_TOP_CAPACITY } from "../data/motogpBikeTiers.js";
import { teamDisplayName } from "../utils/teamNaming.js";
import { factoryCooldownLeft, factoryTrustBonus } from "../utils/factoryRelation.js";
import { tx, txj } from "../i18n/index.js";

const ZONE_LABEL = { frio: tx("Frío"), dudoso: tx("Dudoso"), favorable: tx("Favorable") };

function pickLine(zone, usedLines) {
  const bank = MANUFACTURER_DIALOGUE[zone];
  const fresh = bank.filter((l) => !usedLines.includes(l));
  const pool = fresh.length ? fresh : bank;
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * "Contactar con [Fabricante]" — the MotoGP satellite-team side of
 * this session's own manufacturer/customer-bike design: renew the
 * multi-year deal, press for more attention on the packages you're
 * sent, ask to be pulled up from previous to customerTop, or sound
 * out a switch to a rival manufacturer entirely.
 *
 * Bug fixed (feature): "sondear otras marcas" used to skip straight
 * to a thermometer scored against the team's OWN current
 * manufacturer — Ducati deciding whether the team is allowed to talk
 * to KTM never made sense. It's now its own extra step: pick which
 * OTHER manufacturer to approach first (each shown with its own logo,
 * nothing about their actual interest revealed until you ask), THEN
 * that specific manufacturer judges the team independently, via
 * computeOtherManufacturerInterest — completely separate math from
 * how the team's current manufacturer judges every other request.
 *
 * onResolve(requestType, outcome, targetManufacturer) — called once a
 * request has been sent and answered; targetManufacturer is only ever
 * set for a switchManufacturer attempt, and only the caller applies
 * real consequences (see utils/manufacturerNegotiation.js's own
 * applyManufacturerRequestSuccess) for a "favorable" outcome.
 */
export function ManufacturerNegotiationScreen({ team, categoryKey, riderStandings, motogpSeatTiers, allMotoGpTeams, accent, onResolve, onClose, factoryRelation = null, round = 0 }) {
  const contract = ensureManufacturerContract(team, categoryKey);
  const requestTypes = availableManufacturerRequests(team, categoryKey, motogpSeatTiers);

  const [requestType, setRequestType] = useState(null);
  const [targetManufacturer, setTargetManufacturer] = useState(null);
  const [usedLines, setUsedLines] = useState([]);
  const [reaction, setReaction] = useState(null);

  const isSwitch = requestType === "switchManufacturer";
  // Después de pedirle algo a tu marca, unos GP sin poder volver a pedir
  const cooldown = factoryCooldownLeft(factoryRelation, round);
  // Waiting on a manufacturer pick before there's anything to score at
  // all — the picker screen below handles this case on its own.
  const awaitingTargetPick = isSwitch && !targetManufacturer;

  function computeScore() {
    return isSwitch
      ? computeOtherManufacturerInterest(team, riderStandings, targetManufacturer, allMotoGpTeams, motogpSeatTiers)
      // Lo que la marca confía en vosotros pesa en todo lo que le pedís
      : Math.min(0.95, Math.max(0.03, computeManufacturerRequestScore(requestType, team, riderStandings, categoryKey, allMotoGpTeams) + factoryTrustBonus(factoryRelation)));
  }

  // Bug fixed: this used to call computeScore() directly in the render
  // body — since computeOtherManufacturerInterest rolls a genuine
  // random wobble every time it runs, the thermometer position and the
  // offer preview could silently shift on ANY re-render (a parent
  // state update, anything), with nothing forcing the player's action
  // to use the exact number they were looking at. useMemo, keyed on
  // requestType/targetManufacturer, rolls once per distinct request —
  // a fresh roll when the player picks a different manufacturer or
  // request type to explore, but a completely stable number while
  // they're looking at any one of them, which handleSend then reuses
  // directly instead of rolling its own separate one.
  const liveScore = useMemo(() => (
    requestType && !awaitingTargetPick ? computeScore() : null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [requestType, targetManufacturer, awaitingTargetPick]);
  const liveZone = liveScore != null ? thermometerZone(liveScore) : null;
  const remainingCapacity = isSwitch && targetManufacturer
    ? MOTOGP_CUSTOMER_TOP_CAPACITY - committedCustomerTopCount(targetManufacturer, allMotoGpTeams, team.name)
    : MOTOGP_CUSTOMER_TOP_CAPACITY;
  const liveOffer = isSwitch && liveScore != null ? manufacturerBikeOffer(liveScore, remainingCapacity) : null;

  function handleSend() {
    if (!requestType || reaction || awaitingTargetPick) return;
    // Bug fixed: this used to call computeScore() again here, a
    // second, completely independent roll from the one already shown
    // on the live thermometer/offer preview above —
    // computeOtherManufacturerInterest includes a genuine random
    // wobble each time it's called, so the offer the player saw
    // ("dos motos clientes top") and the offer actually locked in by
    // manufacturerBikeOffer(score) right below it could land in
    // different brackets entirely, with nothing on screen ever
    // showing the mismatch. Reusing the SAME liveScore the player was
    // already looking at when they pressed the button means the
    // outcome and the offer are always the one they actually saw.
    const score = liveScore;
    const zone = thermometerZone(score);
    const outcome = zone === "favorable";
    const line = pickLine(zone, usedLines);
    setUsedLines((prev) => [...prev.slice(-3), line]);
    setReaction({ zone, line, outcome });
    onResolve(requestType, outcome, isSwitch ? targetManufacturer : undefined, isSwitch ? manufacturerBikeOffer(score, remainingCapacity) : undefined, zone);
  }

  function handleClose() {
    onClose();
  }

  function handleBack() {
    if (isSwitch && targetManufacturer && !reaction) { setTargetManufacturer(null); return; }
    setRequestType(null);
  }

  const speakingWith = isSwitch && targetManufacturer ? targetManufacturer : team.manufacturer;
  const zoneColor = reaction ? ZONE_COLOR[reaction.zone] : liveZone ? ZONE_COLOR[liveZone] : COLORS.muted;
  const pct = reaction ? (reaction.zone === "favorable" ? 95 : reaction.zone === "frio" ? 5 : 50) : liveScore != null ? clampPct(Math.round((liveScore - 0.03) / (0.95 - 0.03) * 100)) : 50;

  const kicker = !requestType ? tx("Negociación · Fábrica") : isSwitch && targetManufacturer ? tx("Cambio de marca") : isSwitch ? tx("Sondear otras marcas") : MANUFACTURER_REQUEST_TYPES[requestType].label;
  return (
    <NegotiationModal
      color={accent || COLORS.gold}
      onClose={handleClose}
      kicker={kicker}
      title={speakingWith}
      visual={<div className="p-2 rounded-xl" style={{ background: "rgba(11,13,17,0.55)" }}><ManufacturerLogo name={speakingWith} accent={accent} size={64} /></div>}
      sub={teamDisplayName(team)}
      meta={contract && !isSwitch ? <span className="text-xs font-bold uppercase tracking-wider" style={{ fontFamily: RAJ, color: COLORS.gold }}>{txj("Contrato: {0} temporada{1} restante{2}", contract.yearsLeft, contract.yearsLeft === 1 ? "" : "s", contract.yearsLeft === 1 ? "" : "s")}</span> : null}
      footer={!requestType ? (
        <SlantButton variant="ghost" onClick={handleClose}>{tx("Cerrar")}</SlantButton>
      ) : reaction ? (
        <SlantButton onClick={handleClose}>{tx("Cerrar")}</SlantButton>
      ) : (
        <div className="flex gap-2">
          <div className={awaitingTargetPick ? "flex-1" : "w-28 flex-shrink-0"}><SlantButton variant="ghost" onClick={handleBack}>{tx("Atrás")}</SlantButton></div>
          {!awaitingTargetPick && <div className="flex-1"><SlantButton onClick={handleSend}>{tx("Plantear la petición")}</SlantButton></div>}
        </div>
      )}>
      {!requestType ? (
        <div>
          <SectionBar>{tx("¿Qué queréis plantearle a la fábrica?")}</SectionBar>
          <div className="space-y-2">
            {requestTypes.filter((key) => key === "switchManufacturer" || !cooldown).map((key) => (
              <NegChoice key={key} onClick={() => setRequestType(key)} color={accent || COLORS.gold}
                title={MANUFACTURER_REQUEST_TYPES[key].label} sub={MANUFACTURER_REQUEST_TYPES[key].description} />
            ))}
          </div>
          {cooldown > 0 && (
            <p className="text-xs mt-2.5" style={{ color: COLORS.muted }}>{txj("Le acabáis de pedir algo a {0}: podréis volver a pedirle en {1} GP.", team.manufacturer, cooldown)}</p>
          )}
        </div>
      ) : awaitingTargetPick ? (
        <div>
          <SectionBar>{tx("Sondear otras marcas")}</SectionBar>
          <p className="text-xs mb-2.5" style={{ color: COLORS.muted }}>{txj("¿A qué fabricante os acercáis primero? Cada uno os juzgará por vuestros propios méritos — {0} no tiene voz aquí.", team.manufacturer)}</p>
          <div className="grid grid-cols-2 gap-2">
            {otherManufacturerCandidates(team.manufacturer, allMotoGpTeams).map((mfr) => (
              <NegChoice key={mfr} onClick={() => setTargetManufacturer(mfr)} color={accent || COLORS.gold}>
                <span className="flex items-center gap-3">
                  <ManufacturerLogo name={mfr} accent={accent} size={34} />
                  <span className="text-sm font-bold uppercase italic" style={{ fontFamily: RAJ, color: COLORS.text }}>{mfr}</span>
                </span>
              </NegChoice>
            ))}
          </div>
        </div>
      ) : (
        <>
          <NegCard color={accent || COLORS.gold} tint>
            <div className="text-sm font-bold uppercase italic tracking-wide" style={{ fontFamily: RAJ, color: COLORS.text }}>{isSwitch ? tx("Fichar por {0}", targetManufacturer) : MANUFACTURER_REQUEST_TYPES[requestType].label}</div>
            <div className="text-xs mt-0.5" style={{ color: COLORS.muted }}>{isSwitch ? tx("Convencer a {0} de que os acepte como su nuevo equipo cliente.", targetManufacturer) : MANUFACTURER_REQUEST_TYPES[requestType].description}</div>
          </NegCard>

          {isSwitch && liveOffer && (
            <div>
              <NegLabel className="mb-1.5">{txj("Lo que {0} os ofrece para vuestros dos pilotos:", targetManufacturer)}</NegLabel>
              <div className="grid grid-cols-2 gap-2">
                {liveOffer.map((tier, i) => (
                  <NegCard key={i} color={accent || COLORS.gold} tint>
                    <span className="text-sm font-bold uppercase italic" style={{ fontFamily: RAJ, color: COLORS.text }}>{MOTOGP_BIKE_TIER_LABELS[tier]}</span>
                  </NegCard>
                ))}
              </div>
            </div>
          )}

          <NegThermometer pct={pct} zone={reaction?.zone || liveZone} label={ZONE_LABEL[reaction?.zone || liveZone]} />

          <NegQuote color={zoneColor} who={speakingWith}>
            {reaction ? reaction.line : tx("Plantea la petición y veamos qué responde la fábrica.")}
          </NegQuote>

          {reaction && (
            <div className="text-xs font-semibold" style={{ color: zoneColor }}>
              {reaction.outcome
                ? (isSwitch ? tx("{0} os acepta como su nuevo equipo cliente — el cambio se hará efectivo la próxima temporada.", targetManufacturer) : tx("Petición concedida."))
                : isSwitch ? tx("No han accedido esta vez — podéis volver a intentarlo más adelante, si la situación cambia.") : tx("No han accedido, y no les ha gustado que se lo pidáis: la confianza de la marca se resiente.")}
            </div>
          )}
        </>
      )}
    </NegotiationModal>
  );
}

function clampPct(v) { return Math.max(2, Math.min(98, v)); }
