import { Check, X } from "lucide-react";
import { SlantButton, SlantTag } from "./Broadcast.jsx";
import { NegCard, NegFigure, NegLabel, NegQuote, NegotiationModal } from "./NegotiationKit.jsx";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { ChampionshipLogo } from "./ChampionshipLogo.jsx";
import { compactMoneyHub } from "./EscTile.jsx";
import { COLORS } from "../data/colors.js";
import { tx, txj } from "../i18n/index.js";

/** Otro equipo te pide a uno de tus pilotos cedido para cubrir una lesión. */
export function LoanRequestModal({ request, rider, accent, onAnswer, onClose }) {
  if (!request) return null;
  const color = accent || COLORS.gold;
  const footer = (
    <div className="flex gap-2">
      <div className="w-36 flex-shrink-0"><SlantButton variant="ghost" color={COLORS.danger} onClick={() => { onAnswer(request.id, false); onClose(); }}><X size={16} />{tx("Rechazar")}</SlantButton></div>
      <div className="flex-1"><SlantButton color={color} onClick={() => { onAnswer(request.id, true); onClose(); }}><Check size={17} />{tx("Cederlo")}</SlantButton></div>
    </div>
  );
  return (
    <NegotiationModal color={color} onClose={onClose} footer={footer}
      kicker={tx("Petición de cesión")}
      title={request.riderName}
      sub={txj("{0} lo quiere para sustituir a {1}", request.borrowerTeamName, request.ownerName)}
      meta={<><ChampionshipLogo categoryKey={request.borrowerCat} area={460} maxHeight={16} maxWidth={70} />{request.gps ? <SlantTag color="rgba(11,13,17,0.7)" textColor={COLORS.text}>{txj("{0} GP de baja", request.gps)}</SlantTag> : null}</>}
      visual={rider ? <RiderPhoto rider={rider} size={96} /> : null}>
      <NegQuote who={request.borrowerTeamName} color={color}>
        {txj("Tenemos a {0} de baja y queremos darle la oportunidad a {1}. Os lo devolvemos en cuanto {0} vuelva.", request.ownerName, request.riderName)}
      </NegQuote>
      <div className="grid grid-cols-2 gap-2">
        <NegCard color={COLORS.success}>
          <NegLabel>{tx("Te pagan")}</NegLabel>
          <NegFigure color={COLORS.success}>{compactMoneyHub(request.fee)}</NegFigure>
        </NegCard>
        <NegCard color={COLORS.gold}>
          <NegLabel>{tx("Duración")}</NegLabel>
          <NegFigure>{request.gps ? txj("{0} GP", request.gps) : tx("Hasta su vuelta")}</NegFigure>
        </NegCard>
      </div>
      <p className="text-xs" style={{ color: COLORS.muted }}>{tx("Mientras esté cedido, tu equipo correrá sin él. Si no respondes antes del próximo GP, la petición caduca.")}</p>
    </NegotiationModal>
  );
}
