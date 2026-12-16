import { useState } from "react";
import { ChevronRight, Rocket } from "lucide-react";
import { TeamPickCard, TEAM_PICK_CARD_KEYFRAMES } from "../components/TeamPickCard.jsx";
import { BroadcastHeader, SectionBar, SlantButton } from "../components/Broadcast.jsx";
import { CATEGORY_DATA } from "../data/categories.js";
import { COLORS } from "../data/colors.js";
import { randomManagerNamePlaceholder } from "../data/managerNameExamples.js";
import { tx, txj } from "../i18n/index.js";
import { CareerReviewCard, YearsPicker } from "../components/CareerBoardPanel.jsx";

export function CareerNameScreen({ managerName, setManagerName, onSubmit, goHome }) {
  const canContinue = managerName.trim().length > 0;
  const [namePlaceholder] = useState(randomManagerNamePlaceholder);
  return (
    <div className="max-w-lg mx-auto px-6 py-16">
      <button onClick={goHome} className="text-xs mb-4" style={{ color: COLORS.muted }}>{tx("← Volver al menú")}</button>
      <div className="flex items-center gap-2 mb-2">
        <Rocket size={20} style={{ color: COLORS.gold }} />
        <span className="text-xs tracking-[0.2em] uppercase" style={{ color: COLORS.muted }}>{tx("Modo Carrera")}</span>
      </div>
      <h2 className="text-3xl font-bold mb-4" style={{ fontFamily: "Rajdhani, sans-serif" }}>{tx("Empieza desde abajo, acaba en lo más alto")}</h2>
      <p className="text-sm mb-6" style={{ color: COLORS.muted }}>{tx("Te llegan ofertas de equipos humildes de las canteras: Moto3 Junior, Moto4 EC, R3 Cup y WorldWCR. Gestiona bien tu escudería, desarrolla la moto, ficha a los mejores pilotos y te lloverán las ofertas.")}</p>

      <div className="space-y-4">
        <div>
          <label className="text-xs uppercase tracking-wider block mb-1.5" style={{ color: COLORS.muted }}>{tx("Tu nombre de mánager")}</label>
          <input value={managerName} onChange={(e) => setManagerName(e.target.value)} placeholder={namePlaceholder}
            className="w-full rounded-md px-3 py-2 outline-none border" style={{ background: COLORS.panel, borderColor: COLORS.rule, color: COLORS.text }} />
        </div>
        <button disabled={!canContinue} onClick={onSubmit}
          className="w-full py-3 rounded-md font-semibold flex items-center justify-center gap-2 disabled:opacity-40 transition-transform active:scale-[0.98]"
          style={{ background: COLORS.gold, color: "#12151A", fontFamily: "Rajdhani, sans-serif" }}>{tx("Ver equipos disponibles")} <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}


export function CareerPickerScreen({ choices, onChoose }) {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <style>{TEAM_PICK_CARD_KEYFRAMES}</style>
      <BroadcastHeader Icon={Rocket} kicker={tx("Modo Carrera · Canteras")} title={tx("Empieza desde abajo, acaba en lo más alto")}
        sub={tx("Te llegan ofertas de equipos humildes de las canteras: Moto3 Junior, Moto4 EC, R3 Cup y WorldWCR. Gestiona bien tu escudería, desarrolla la moto, ficha a los mejores pilotos y te lloverán las ofertas.")} />
      <SectionBar count={choices.length}>{tx("Elige tu escudería")}</SectionBar>
      <div className="grid sm:grid-cols-2 gap-4">
        {choices.map((t, idx) => (
          <TeamPickCard key={t.id} team={t} onClick={() => onChoose(t)} delay={idx * 60} badge={[CATEGORY_DATA[t.careerCategory]?.label, t.tier && tx(t.tier), t.manufacturer].filter(Boolean)} />
        ))}
      </div>
    </div>
  );
}


function offerBadge(o, category) {
  const label = CATEGORY_DATA[o.categoryKey]?.label;
  if (o.kind === "promotion") return tx("Ascenso a {0}", label);
  if (o.kind === "descenso") return tx("Bajada a {0}", label);
  if (o.kind === "salto") return tx("Salto a {0}", label);
  if (o.kind === "superbikes") return tx("Salto a WorldSBK");
  if (o.kind === "supersport") return tx("Salto a WorldSSP");
  if (o.kind === "moto3") return tx("Salto a Moto3");
  if (o.kind === "moto2") return tx("Salto a Moto2");
  return CATEGORY_DATA[category].label;
}

/** Una oferta: el equipo, la duración del contrato y lo que cuesta romper el tuyo. */
/* Cómo queda la plantilla de ese equipo para la temporada que viene: quién
   sigue con contrato, quién lo acaba (y se irá si no le renuevas al llegar)
   y los fichajes que el equipo ya tenía cerrados. */
function RosterOutlook({ team, negotiations }) {
  if (!team?.riders?.length) return null;
  const outgoing = new Map((negotiations || []).filter((n) => n.fromTeamId === team.id && n.status === "confirmed" && n.kind !== "renewal").map((n) => [n.riderId, n]));
  const incoming = (negotiations || []).filter((n) => n.toTeamId === team.id && n.kind === "signing" && n.status === "confirmed" && n.riderTerms?.role !== "probador");
  const line = (r) => {
    const out = outgoing.get(r.id);
    if (out) return [txj("se marcha a {0}", out.toTeamName), COLORS.danger];
    if (r.retiring) return [tx("se retira"), COLORS.danger];
    if ((r.contractYears ?? 0) <= 1) return [tx("acaba contrato"), COLORS.gold];
    return [txj("{0} temporadas más", (r.contractYears ?? 0) - 1), "#4CAF7D"];
  };
  return (
    <ul className="mt-2 px-1 space-y-0.5 text-[11px]">
      {team.riders.map((r) => {
        const [text, color] = line(r);
        return <li key={r.id} className="flex justify-between gap-2"><span className="truncate">{r.name}</span><span className="flex-shrink-0" style={{ color }}>{text}</span></li>;
      })}
      {incoming.map((n) => (
        <li key={n.id} className="flex justify-between gap-2"><span className="truncate">{n.riderName}</span><span className="flex-shrink-0" style={{ color: "#4CAF7D" }}>{tx("fichado")}</span></li>
      ))}
    </ul>
  );
}

function OfferCard({ o, i, category, onAccept, negotiations }) {
  const max = o.maxYears || 3;
  const [years, setYears] = useState(o.years || max);
  return (
    <div>
      <TeamPickCard team={o.team} onClick={() => onAccept({ ...o, years })} delay={i * 60} badge={offerBadge(o, category)} />
      <RosterOutlook team={o.team} negotiations={negotiations} />
      {o.maxYears && !o.locked && (
        <div className="mt-2 px-1"><YearsPicker max={max} value={years} onChange={setYears} /></div>
      )}
      {o.locked && <p className="text-xs mt-2 px-1" style={{ color: COLORS.gold }}>{txj("Precontrato: {0} temporadas", o.years)}</p>}
      {o.breakCost > 0 && <p className="text-[11px] mt-1 px-1" style={{ color: COLORS.danger }}>{txj("Romper tu contrato actual: −{0} de reputación", o.breakCost)}</p>}
      {o.leavingBrand && <p className="text-[11px] mt-1 px-1" style={{ color: COLORS.gold }}>{o.leavingWorks ? txj("{0} deja MotoGP a final de temporada: este equipo dejará de ser su oficial y llevará motos de cliente de otra marca.", o.leavingBrand) : txj("{0} deja MotoGP a final de temporada: este equipo correrá con motos de otra marca.", o.leavingBrand)}</p>}
    </div>
  );
}

export function CareerOffersScreen({ offers, category, onAccept, onDecline, career = null, teamName = "", negotiations = [] }) {
  const review = career?.review || null;
  const decision = review?.decision;
  const out = career?.status === "fired" || decision === "unemployed";
  const locked = offers.some((o) => o.locked);
  const declineLabel = decision === "unemployed" || locked ? null
    : out ? tx("Pasar un año sin equipo")
    : decision === "renewed" ? txj("Renovar con {0}", teamName)
    : tx("Quedarme en mi equipo actual");
  const title = locked ? tx("Te espera tu nuevo equipo") : out ? tx("¿Dónde sigue tu carrera?") : tx("¿Cambiás de equipo?");
  const intro = locked ? tx("Firmaste un precontrato a mitad de temporada. Toca incorporarse.")
    : offers.length === 0
    ? (out ? tx("Ningún equipo te ha llamado. Toca pasar un año fuera y esperar otra oportunidad.") : tx("Nadie te ha ofrecido asiento esta temporada. Seguís con tu equipo actual."))
    : out ? tx("Con tu reputación, estos son los equipos dispuestos a darte una oportunidad. Si aceptas, heredas su plantilla actual y aún podrás renovar y fichar antes de que se cierre el mercado.")
    : tx("Estos equipos quieren contar contigo como mánager. Si aceptas, heredas su plantilla actual — tus pilotos de ahora se quedan en tu antiguo equipo — y aún podrás renovar y fichar antes de que se cierre el mercado.");
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <style>{TEAM_PICK_CARD_KEYFRAMES}</style>
      <BroadcastHeader Icon={Rocket} kicker={tx("Modo Carrera · Ofertas de fichaje")} title={title} sub={intro} />
      <CareerReviewCard review={review} career={career} teamName={teamName} />
      {offers.length > 0 && <SectionBar count={offers.length}>{tx("Ofertas")}</SectionBar>}
      <div className="grid sm:grid-cols-2 gap-4 mb-6">
        {offers.map((o, i) => (
          <OfferCard key={i} o={o} i={i} category={category} onAccept={onAccept} negotiations={negotiations} />
        ))}
      </div>
      {declineLabel && <SlantButton variant="ghost" onClick={onDecline}>{declineLabel}</SlantButton>}
    </div>
  );
}

/* ---------------------------------------------------------------------- */
/* Setup Screen                                                            */
/* ---------------------------------------------------------------------- */

