import { useState } from "react";
import { Cpu, Handshake, Wallet } from "lucide-react";
import { RAJ, SectionBar, SlantButton, SlantTag, withAlpha } from "./Broadcast.jsx";
import { NegCard, NegChoice, NegLabel, NegQuote, NegThermometer, NegotiationModal, ZONE_COLOR } from "./NegotiationKit.jsx";
import { TeamLogo } from "./TeamLogo.jsx";
import { compactMoneyHub } from "./EscTile.jsx";
import { MoodBar, moodColor, moodLabel, satelliteAsk } from "./SatelliteRelations.jsx";
import { COLORS } from "../data/colors.js";
import { MOTOGP_BIKE_TIER_LABELS } from "../data/motogpBikeTiers.js";
import { SAT_CONCESSIONS, SAT_PRIORITY_COST, coversWants, gpsLeft } from "../utils/satelliteRelations.js";
import { thermometerZone } from "../utils/negotiationDialogue.js";
import { teamDisplayName } from "../utils/teamNaming.js";
import { tx, txj } from "../i18n/index.js";

const ZONE_LABEL = { frio: tx("Frío"), dudoso: tx("Dudoso"), favorable: tx("Favorable") };

function openingLine(sat) {
  const r = sat.rel;
  if (r.ultimatum) return r.ultimatum.wants.length
    ? tx("Llevamos tiempo avisando y no ha cambiado nada. O la marca nos da lo que pedimos, o empezamos a hablar con otros fabricantes.")
    : tx("La moto no está donde tiene que estar y nuestros pilotos lo pagan. Si esto no mejora, buscaremos otra marca.");
  if (r.request?.type === "customerTop") return tx("Nuestros pilotos se merecen la moto buena. Queremos tus motos cliente-top la próxima temporada.");
  if (r.request?.type === "priority") return tx("Las mejoras nos llegan tarde y lo notamos en pista. Queremos recibir los paquetes antes.");
  if (r.request?.type === "renew") return r.request.wants.length > 1
    ? tx("El contrato se acaba y queremos seguir, pero no así. Si renovamos, tiene que ser con condiciones.")
    : tx("El contrato se acaba. Queremos saber qué futuro tenemos con la marca.");
  if (r.mood >= 72) return tx("Estamos muy a gusto con la marca. Tú dirás.");
  if (r.mood >= 55) return tx("La relación va bien. ¿Qué tienes en mente?");
  return tx("Las cosas podrían ir bastante mejor, la verdad. Te escuchamos.");
}

/**
 * Negociación del equipo oficial (el jugador) con uno de sus satélites:
 * darle la cliente-top, prioridad en paquetes y renovar con condiciones.
 * Las mejoras sin renovación las acepta siempre; la renovación depende
 * de lo contento que esté y de lo que pongas encima de la mesa.
 */
export function SatelliteNegotiationScreen({ sat, others = [], playerTeam, chanceFor, onPropose, onReject, onClose }) {
  const wants = (sat.rel.ultimatum || sat.rel.request)?.wants || [];
  const [offer, setOffer] = useState(() => ({
    customerTop: wants.includes("customerTop") && sat.available.includes("customerTop"),
    priority: wants.includes("priority") && sat.available.includes("priority"),
    renewYears: wants.includes("renew") ? 2 : 0,
  }));
  const [reaction, setReaction] = useState(null);
  const color = sat.team.color || playerTeam?.color || COLORS.gold;
  const toggle = (k) => setOffer((o) => ({ ...o, [k]: !o[k] }));
  const empty = !offer.customerTop && !offer.priority && !offer.renewYears;
  const chance = empty ? 0 : chanceFor(offer);
  const zone = thermometerZone(chance);
  const covers = wants.length > 0 && coversWants(wants, offer);
  const locked = !sat.canNegotiate && !reaction;
  // A quién se las quitas si le das la cliente-top
  const losers = others.filter((o) => o.tiers.includes("customerTop") && !o.leaving);

  function propose() {
    const renewed = onPropose(offer);
    if (renewed == null) return;
    const gifts = offer.customerTop || offer.priority;
    let r;
    if (offer.renewYears && renewed) r = { zone: "favorable", text: txj("Trato hecho: seguimos con {0} {1} temporada(s) más. Que se note en pista.", playerTeam.manufacturer, offer.renewYears) };
    else if (offer.renewYears && gifts) r = { zone: "dudoso", text: tx("Nos quedamos con lo que nos das, pero de renovar ya hablaremos.") };
    else if (offer.renewYears) r = { zone: "frio", text: tx("Así no vamos a firmar. Vuelve con algo mejor.") };
    else if (wants.length && !covers) r = { zone: "dudoso", text: sat.rel.ultimatum ? tx("Algo es algo, pero no es lo que pedimos. El plazo sigue corriendo.") : tx("Se agradece, pero no es lo que pedimos.") };
    else r = { zone: "favorable", text: tx("Eso es lo que necesitábamos. Gracias por escucharnos.") };
    setReaction(r);
  }

  const footer = reaction || locked ? (
    <SlantButton onClick={onClose}>{tx("Cerrar")}</SlantButton>
  ) : (
    <div className="flex gap-2">
      {sat.rel.request && !sat.rel.ultimatum && <div className="w-32 flex-shrink-0"><SlantButton variant="ghost" color={COLORS.danger} onClick={onReject}>{tx("Rechazar")}</SlantButton></div>}
      <div className="flex-1"><SlantButton color={color} disabled={empty} onClick={propose}><Handshake size={17} />{tx("Proponer")}</SlantButton></div>
    </div>
  );

  return (
    <NegotiationModal color={color} onClose={onClose} footer={footer}
      kicker={txj("Satélite de {0}", playerTeam.manufacturer)}
      title={teamDisplayName(sat.team)}
      sub={sat.contractYears <= 1 ? tx("Último año de contrato con la marca") : txj("Contrato con la marca: {0} temporadas", sat.contractYears)}
      meta={sat.tiers.map((t, i) => <SlantTag key={i} color={t === "customerTop" ? COLORS.success : COLORS.gold}>{MOTOGP_BIKE_TIER_LABELS[t]}</SlantTag>)}
      visual={<TeamLogo team={sat.team} size={84} />}>

      <NegCard color={moodColor(sat.rel.mood)} tint>
        <div className="flex items-center justify-between gap-3">
          <div>
            <NegLabel>{tx("Satisfacción")}</NegLabel>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold italic tabular-nums leading-none pr-0.5" style={{ fontFamily: RAJ, color: moodColor(sat.rel.mood) }}>{Math.round(sat.rel.mood)}</span>
              <span className="text-sm font-bold uppercase italic" style={{ fontFamily: RAJ, color: moodColor(sat.rel.mood) }}>{moodLabel(sat.rel.mood)}</span>
            </div>
          </div>
          <div className="text-right text-[11px] space-y-0.5" style={{ color: COLORS.muted }}>
            <div className="flex items-center justify-end gap-1"><Wallet size={11} style={{ color: COLORS.success }} />{txj("Te paga {0}/GP", compactMoneyHub(sat.lease))}</div>
            <div className="flex items-center justify-end gap-1"><Cpu size={11} style={{ color: COLORS.gold }} />{txj("+{0} capacidad técnica", sat.data)}</div>
          </div>
        </div>
        <div className="mt-2.5"><MoodBar mood={sat.rel.mood} target={sat.target} /></div>
        <div className="flex flex-wrap gap-1 mt-2.5">
          {sat.parts.map((p) => (
            <span key={p.key} className="text-[10px] px-1.5 py-0.5 rounded tabular-nums" style={{ background: withAlpha(p.value > 0 ? COLORS.success : COLORS.danger, 0.13), color: p.value > 0 ? COLORS.success : COLORS.danger }}>{p.label} {p.value > 0 ? "+" : "−"}{Math.abs(p.value)}</span>
          ))}
        </div>
      </NegCard>

      <NegQuote who={teamDisplayName(sat.team)} color={reaction ? ZONE_COLOR[reaction.zone] : sat.rel.ultimatum ? COLORS.danger : sat.rel.request ? COLORS.gold : color}>
        {reaction ? reaction.text : openingLine(sat)}
      </NegQuote>
      {!reaction && (sat.rel.ultimatum || sat.rel.request) && (
        <div className="text-xs -mt-2 px-1" style={{ color: sat.rel.ultimatum ? COLORS.danger : COLORS.gold }}>
          {satelliteAsk(sat)} {txj("Plazo: {0} GP.", gpsLeft((sat.rel.ultimatum?.deadlineRound ?? sat.rel.request.expiresRound), sat.round))}
        </div>
      )}

      {!reaction && !locked && (
        <>
          <div>
            <SectionBar color={color}>{tx("Tu oferta")}</SectionBar>
            <div className="space-y-2">
              {sat.available.includes("customerTop") && (
                <NegChoice active={offer.customerTop} color={COLORS.success} onClick={() => toggle("customerTop")}
                  title={SAT_CONCESSIONS.customerTop.label}
                  sub={losers.length ? txj("{0} Se las quitas a {1}, que no se lo tomará bien.", SAT_CONCESSIONS.customerTop.sub, losers.map((o) => teamDisplayName(o.team)).join(", ")) : SAT_CONCESSIONS.customerTop.sub} />
              )}
              {sat.available.includes("priority") && (
                <NegChoice active={offer.priority} color={COLORS.gold} onClick={() => toggle("priority")}
                  title={SAT_CONCESSIONS.priority.label} sub={txj("{0} (−{1})", SAT_CONCESSIONS.priority.sub, SAT_PRIORITY_COST)} />
              )}
              <NegChoice active={offer.renewYears > 0} color={color} onClick={() => setOffer((o) => ({ ...o, renewYears: o.renewYears ? 0 : 2 }))}>
                <div className="text-sm font-bold uppercase italic tracking-wide" style={{ fontFamily: RAJ, color: COLORS.text }}>{SAT_CONCESSIONS.renew.label}</div>
                <div className="text-xs mt-0.5 leading-snug" style={{ color: offer.renewYears ? COLORS.text : COLORS.muted }}>{SAT_CONCESSIONS.renew.sub}</div>
              </NegChoice>
              {offer.renewYears > 0 && (
                <div className="flex items-center gap-2 pl-1">
                  <NegLabel>{tx("Años más")}</NegLabel>
                  {[1, 2, 3].map((y) => (
                    <button key={y} onClick={() => setOffer((o) => ({ ...o, renewYears: y }))}
                      className="w-10 py-1 text-sm font-bold italic tabular-nums transition hover:brightness-125"
                      style={{ fontFamily: RAJ, background: offer.renewYears === y ? color : COLORS.panel2, color: offer.renewYears === y ? "#fff" : COLORS.muted, clipPath: "polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%)" }}>{y}</button>
                  ))}
                </div>
              )}
            </div>
          </div>
          {!empty && (
            <NegCard>
              <NegThermometer pct={chance * 100} zone={zone} label={chance >= 1 ? tx("Lo aceptan") : offer.renewYears ? txj("Renovación: {0}", ZONE_LABEL[zone]) : ZONE_LABEL[zone]} />
              <div className="text-xs mt-3" style={{ color: COLORS.muted }}>
                {!offer.renewYears
                  ? (wants.length && !covers ? tx("Lo aceptarán, pero no es todo lo que piden: el asunto seguirá abierto.") : tx("Mejoras sin renovar: las aceptan sin más."))
                  : chance >= 1 ? tx("Es justo lo que piden.") : (offer.customerTop || offer.priority) ? tx("Las mejoras las aceptan seguro; la renovación depende de lo contentos que estén y de lo que les ofrezcas.") : tx("La renovación depende de lo contentos que estén y de lo que les ofrezcas.")}
              </div>
            </NegCard>
          )}
        </>
      )}
      {locked && <div className="text-xs px-1" style={{ color: COLORS.muted }}>{tx("Ya habéis hablado esta semana. Vuelve después del próximo GP.")}</div>}
    </NegotiationModal>
  );
}
