import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { SectionBar, SlantButton } from "./Broadcast.jsx";
import { NegCard, NegField, NegFigure, NegLabel, NegQuote, NegThermometer, NegotiationModal, ZONE_COLOR } from "./NegotiationKit.jsx";
import { TeamLogo } from "./TeamLogo.jsx";
import { COLORS } from "../data/colors.js";
import { computeTeamAcceptScore } from "../utils/marketAI.js";
import { pickTeamNegotiationLine, thermometerZone } from "../utils/negotiationDialogue.js";
import { computeMarketValue } from "../utils/riders.js";
import { teamDisplayName } from "../utils/teamNaming.js";
import { tx, txj } from "../i18n/index.js";

const ZONE_LABEL = { frio: tx("Frío"), dudoso: tx("Dudoso"), favorable: tx("Favorable") };

/**
 * The preliminary step for signing someone with more than a year left
 * on their contract: negotiating the release fee with their CURRENT
 * team, not with the rider themselves yet. Deliberately built as the
 * same screen shape as NegotiationScreen (team logo instead of a rider
 * photo, same thermometer, same dialogue-bubble pattern) so it reads
 * as one more step of the same conversation, not a different tool.
 *
 * onSendOffer(offerAmount) => "favorable" | "dudoso" | "frio"
 * onClauseRelease() — pay the unilateral release clause outright,
 *   skipping the team's decision entirely.
 * onClose(outcome) — "favorable" auto-advances the parent straight into
 *   the rider negotiation; anything else just closes this screen.
 */
export function TeamNegotiationScreen({ rider, categoryKey, sellingTeam, playerTeam, scale, onSendOffer, onClauseRelease, onClose }) {
  const marketValue = computeMarketValue(rider, scale || 1);
  const clauseAmount = Math.round(marketValue * 1.5);

  const [offerAmount, setOfferAmount] = useState(Math.round(marketValue * 1.1));
  const [usedLines, setUsedLines] = useState([]);
  const [reaction, setReaction] = useState(null);
  const [ended, setEnded] = useState(false);

  const liveScore = useMemo(() => computeTeamAcceptScore(rider, sellingTeam, offerAmount, scale || 1), [rider, sellingTeam, offerAmount, scale]);
  const liveZone = thermometerZone(liveScore);

  function handleSend() {
    if (ended) return;
    const outcome = onSendOffer(offerAmount);
    const line = pickTeamNegotiationLine(outcome, usedLines);
    setUsedLines((prev) => [...prev.slice(-3), line]);
    setReaction({ zone: outcome, line });
    setEnded(true);
  }

  function handleClose() {
    onClose(reaction?.zone || null);
  }

  const zoneColor = ZONE_COLOR[reaction?.zone || liveZone];
  const needlePct = Math.round(((reaction ? (reaction.zone === "favorable" ? 0.95 : reaction.zone === "frio" ? 0.05 : 0.5) : liveScore) - 0.03) / (0.95 - 0.03) * 100);

  return (
    <NegotiationModal
      color={sellingTeam?.color || COLORS.gold}
      onClose={handleClose}
      kicker={tx("Negociación · Equipo")}
      title={teamDisplayName(sellingTeam)}
      visual={<div className="p-2 rounded-xl" style={{ background: "rgba(11,13,17,0.55)" }}><TeamLogo team={sellingTeam} size={64} /></div>}
      sub={txj("Negociando la salida de {0}", rider.name)}
      meta={(
        <span className="text-xs font-semibold" style={{ color: COLORS.gold }}>
          {txj("Destino: {0}", teamDisplayName(playerTeam))} <ArrowRight size={11} className="inline -mt-0.5" />
        </span>
      )}
      footer={ended ? (
        <SlantButton onClick={handleClose}>{reaction?.zone === "favorable" ? tx("Negociar con el piloto") : tx("Cerrar")}</SlantButton>
      ) : (
        <SlantButton onClick={handleSend}>{tx("Plantear esta oferta")}</SlantButton>
      )}>
      <NegThermometer pct={needlePct} zone={reaction?.zone || liveZone} label={ZONE_LABEL[reaction?.zone || liveZone]} />

      <NegQuote color={zoneColor} who={teamDisplayName(sellingTeam)}>
        {reaction ? reaction.line : tx("Plantea la compensación y veamos qué opina el equipo.")}
      </NegQuote>

      {ended && (
        <div className="text-xs font-semibold" style={{ color: zoneColor }}>
          {reaction?.zone === "favorable" ? tx("Podéis negociar ya el fichaje directamente con el piloto.")
            : reaction?.zone === "dudoso" ? tx("El equipo se lo pensará — responderá en el próximo Gran Premio.")
            : tx("El equipo ha rechazado la oferta.")}
        </div>
      )}

      <div>
        <SectionBar>{tx("Tu oferta")}</SectionBar>
        <div className="space-y-2.5">
          <NegCard>
            <NegLabel>{txj("Valor de mercado de {0}", rider.name)}</NegLabel>
            <NegFigure>€{Math.round(marketValue).toLocaleString()}</NegFigure>
          </NegCard>
          <NegField label={tx("Compensación ofrecida (€)")} value={offerAmount} onChange={setOfferAmount} disabled={ended} />
          {!ended && (
            <SlantButton variant="ghost" size="sm" onClick={onClauseRelease}>{txj("Pagar cláusula de rescisión unilateral — €{0}", clauseAmount.toLocaleString())}</SlantButton>
          )}
        </div>
      </div>
    </NegotiationModal>
  );
}

