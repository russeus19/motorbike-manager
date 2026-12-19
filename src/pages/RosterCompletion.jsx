import { useState } from "react";
import { AlertTriangle, ArrowRightLeft, ChevronDown, ChevronRight, ChevronUp, Handshake, Users } from "lucide-react";
import { CountryFlag } from "../components/CountryFlag.jsx";
import { BroadcastRiderCard, FreeAgentsPanel } from "../components/RiderMarket.jsx";
import { ChampionshipLogo, hasChampionshipLogo } from "../components/ChampionshipLogo.jsx";
import { BroadcastAlert, RAJ, SlantButton, withAlpha } from "../components/Broadcast.jsx";
import { KpiStrip } from "../components/EscuderiaDrawers.jsx";
import { TeamHeroBand } from "../components/TeamHeroBand.jsx";
import { useNarrow } from "../components/ProfileShell.jsx";
import { compactMoney } from "../components/RiderProfileModal.jsx";
import { Panel } from "../components/UIPrimitives.jsx";
import { CATEGORY_DATA, CATEGORY_ORDER } from "../data/categories.js";
import { COLORS } from "../data/colors.js";
import { rosterSize } from "../utils/riders.js";
import { teamDisplayName } from "../utils/teamNaming.js";
import { tx, txj } from "../i18n/index.js";

/**
 * "Completar plantilla" — the mandatory gate that replaced any kind of
 * automatic renewal or automatic fill for the player's own team. If the
 * season transition leaves the player with fewer than two contracted
 * riders (they chose not to renew, didn't sign a replacement in time,
 * etc.), this screen blocks the new season until exactly two seats are
 * filled — through the same negotiation system as any other signing,
 * never a button that just assigns someone.
 *
 * Deliberately reuses FreeAgentsPanel (already filters to riders
 * actually eligible for this category and opens the shared
 * RiderProfileModal on click) instead of building a second free-agent
 * browser just for this screen.
 */
/* Pilotos con contrato cuya cláusula se puede pagar (el doble de su
   valor, solo si firman). Lista larga: filtro por categoría y de 20 en 20. */
function ContractedPanel({ contracted, budget, accent, openProfile, marketOpen = false }) {
  const [expanded, setExpanded] = useState(false);
  const [cat, setCat] = useState("all");
  const [shown, setShown] = useState(20);
  const cats = CATEGORY_ORDER.filter((k) => contracted.some((c) => c.categoryKey === k));
  const list = cat === "all" ? contracted : contracted.filter((c) => c.categoryKey === cat);
  return (
    <Panel title={tx("Pilotos con contrato")} icon={Handshake} accent={accent} onHeaderClick={() => setExpanded((v) => !v)}
      headerRight={
        <span className="flex items-center gap-2">
          <span className="text-sm font-bold italic px-2 py-0.5 rounded pr-2.5" style={{ background: withAlpha(accent, 0.18), color: COLORS.text, fontFamily: RAJ }}>{contracted.length}</span>
          {expanded ? <ChevronUp size={16} style={{ color: COLORS.muted }} /> : <ChevronDown size={16} style={{ color: COLORS.muted }} />}
        </span>
      }>
      {expanded && (
        <>
          <p className="text-xs mb-3" style={{ color: COLORS.muted }}>{marketOpen
            ? tx("El mercado sigue abierto: a quien le queda más de un año, primero hay que convencer a su equipo con una compensación; con un año o menos, se negocia directamente con él.")
            : tx("Con el mercado cerrado, su equipo solo los deja salir pagando la cláusula: el doble de su valor. Se paga únicamente si el piloto acepta vuestra oferta, y su equipo cubrirá la baja.")}</p>
          {cats.length > 1 && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {["all", ...cats].map((k) => {
                const active = cat === k;
                return (
                  <button key={k} onClick={() => { setCat(k); setShown(20); }} aria-pressed={active}
                    className="relative h-8 px-3 flex items-center justify-center hover:brightness-125 transition"
                    style={{ background: active ? accent : "rgba(11,13,17,0.7)", boxShadow: active ? "none" : `inset 0 0 0 1px ${COLORS.rule}`, clipPath: "polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%)" }}>
                    {k !== "all" && hasChampionshipLogo(k)
                      ? <ChampionshipLogo categoryKey={k} area={520} maxHeight={16} maxWidth={60} style={{ filter: active ? "brightness(0.15)" : "none" }} />
                      : <span className="text-xs font-bold uppercase italic pr-0.5" style={{ fontFamily: RAJ, color: active ? "#12151A" : COLORS.muted }}>{k === "all" ? tx("Todas") : CATEGORY_DATA[k].label}</span>}
                  </button>
                );
              })}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {list.slice(0, shown).map(({ rider: r, team, teamName, categoryKey, clause }) => {
              const affordable = marketOpen || clause <= (budget || 0);
              return (
                <BroadcastRiderCard key={r.id} rider={r} tint={team?.color || COLORS.muted} accent={accent} dim={!affordable}
                  onClick={() => openProfile(r, teamName, categoryKey)}
                  lines={[
                    <>{r.nat && <span className="flex-shrink-0 flex"><CountryFlag nat={r.nat} width={17} /></span>}<span className="truncate">{txj("{0} años · {1}", r.age, teamName)}</span></>,
                    hasChampionshipLogo(categoryKey) ? <ChampionshipLogo categoryKey={categoryKey} area={420} maxHeight={14} maxWidth={52} className="flex-shrink-0" /> : <span>{CATEGORY_DATA[categoryKey].label}</span>,
                  ]}>
                  {marketOpen
                    ? <div className="mt-1.5 text-xs" style={{ color: COLORS.muted }}>{(r.contractYears ?? 0) <= 1 ? tx("Acaba contrato") : txj("Contrato: {0} temporadas más", (r.contractYears ?? 0) - 1)}</div>
                    : <div className="mt-1.5 text-xs" style={{ color: COLORS.muted }}>{tx("Cláusula")} <b className="italic text-sm pr-0.5" style={{ fontFamily: RAJ, color: affordable ? COLORS.text : COLORS.danger }}>{compactMoney(clause)}</b></div>}
                </BroadcastRiderCard>
              );
            })}
          </div>
          {list.length > shown && (
            <div className="mt-3"><SlantButton variant="ghost" size="md" color={accent} onClick={() => setShown((n) => n + 20)}>{txj("Ver más ({0})", list.length - shown)}</SlantButton></div>
          )}
        </>
      )}
    </Panel>
  );
}

export function RosterCompletionScreen({ playerTeam, freeAgents, contracted = [], budget = 0, category, accent, openProfile, onContinue }) {
  // Equipos de 1, 2 o 3 plazas (Supersport, Moto3 Junior...)
  const seats = rosterSize(playerTeam);
  const seatsLeft = Math.max(0, seats - playerTeam.riders.length);
  const canContinue = seatsLeft === 0;
  const narrow = useNarrow();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <TeamHeroBand team={playerTeam} category={category} kicker={<><Users size={12} />{narrow ? tx("Fichajes") : tx("Completar plantilla")}</>} style={{ marginBottom: 16 }}>
        <KpiStrip items={[
          { label: tx("Presupuesto del equipo"), value: compactMoney(budget), color: (budget || 0) >= 0 ? COLORS.gold : COLORS.danger },
          { label: tx("Plazas cubiertas"), value: `${seats - seatsLeft}/${seats}`, color: seatsLeft > 0 ? COLORS.danger : "#4CAF7D" },
        ]} />
      </TeamHeroBand>

      <div className="mb-4">
        <BroadcastAlert Icon={AlertTriangle}>
          {txj("{0} No podrá comenzar la temporada hasta que cerréis {1}: con un piloto libre o pagando la cláusula de uno con contrato.", playerTeam.riders.length === 0
            ? tx("Vuestro equipo se ha quedado sin ningún piloto con contrato en vigor.")
            : seatsLeft === 1 ? tx("A vuestro equipo le falta un piloto con contrato en vigor.") : txj("A vuestro equipo le faltan {0} pilotos con contrato en vigor.", seatsLeft),
            seatsLeft === 1 ? tx("un fichaje") : seatsLeft === 2 ? tx("dos fichajes") : tx("tres fichajes"))}
        </BroadcastAlert>
      </div>

      <p className="text-sm mb-4" style={{ color: COLORS.muted }}>{txj("Elegid entre los pilotos libres disponibles para {0} y abrid su ficha para negociar un contrato — salario, duración y bonus. El piloto evaluará vuestra propuesta exactamente igual que en cualquier otra negociación del mercado; podrá aceptar, rechazar o presentar una contraoferta.", CATEGORY_DATA[category].label)}</p>

      <div className="mb-6 space-y-4">
        <FreeAgentsPanel freeAgents={freeAgents} playerTeam={playerTeam} category={category} accent={accent} openProfile={openProfile} />
        <ContractedPanel contracted={contracted} budget={budget} accent={accent} openProfile={openProfile} />
      </div>

      <SlantButton disabled={!canContinue} onClick={onContinue} color={COLORS.gold}>{tx("Empezar la temporada")} <ChevronRight size={18} /></SlantButton>
    </div>
  );
}

/**
 * Ventana de mercado al cambiar de equipo (Modo Carrera). Acabas de
 * aceptar la oferta y el mercado aún no se ha cerrado: ves cómo queda tu
 * nueva plantilla para la temporada que viene, renuevas a quien acaba
 * contrato y fichas a quien quieras (libres o con contrato). Las
 * respuestas llegan al momento. Al cerrar, se resuelve el mercado de
 * todos: quien acaba contrato y no ha renovado se marcha.
 */
export function SwitchMarketScreen({ playerTeam, freeAgents, contracted = [], budget = 0, category, accent, seasonNumber, negotiations = [], openProfile, onClose }) {
  const seats = rosterSize(playerTeam);
  const teamName = teamDisplayName(playerTeam);
  const outgoing = new Map((negotiations || []).filter((n) => n.fromTeamId === "player" && n.status === "confirmed" && n.kind !== "renewal").map((n) => [n.riderId, n]));
  const incoming = (negotiations || []).filter((n) => n.toTeamId === "player" && n.kind === "signing" && n.status === "confirmed" && n.riderTerms?.role !== "probador");
  const statusOf = (r) => {
    const out = outgoing.get(r.id);
    if (out) return { text: txj("Se marcha a {0}", out.toTeamName), color: COLORS.danger, stays: false };
    if (r.retiring) return { text: tx("Se retira"), color: COLORS.danger, stays: false };
    if (r.releasedAtSeasonEnd) return { text: tx("Sale del equipo"), color: COLORS.danger, stays: false };
    if ((r.contractYears ?? 0) <= 1) return { text: tx("Acaba contrato: se marcha si no le renuevas"), color: COLORS.gold, stays: false };
    return { text: txj("Contrato: {0} temporadas más", (r.contractYears ?? 0) - 1), color: "#4CAF7D", stays: true };
  };
  const staying = playerTeam.riders.filter((r) => statusOf(r).stays).length;
  const covered = Math.min(seats, staying + incoming.length);
  const narrow = useNarrow();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <TeamHeroBand team={playerTeam} category={category} kicker={<><ArrowRightLeft size={12} />{narrow ? tx("Mercado") : tx("Mercado de tu nuevo equipo")}</>} style={{ marginBottom: 16 }}>
        <KpiStrip items={[
          { label: tx("Presupuesto del equipo"), value: compactMoney(budget), color: (budget || 0) >= 0 ? COLORS.gold : COLORS.danger },
          { label: txj("Plazas para la temporada {0}", (seasonNumber || 0) + 1), value: `${covered}/${seats}`, color: covered < seats ? COLORS.gold : "#4CAF7D" },
        ]} />
      </TeamHeroBand>

      <p className="text-sm mb-4" style={{ color: COLORS.muted }}>{tx("El mercado sigue abierto hasta que lo cierres. Renueva a los pilotos que acaban contrato y ficha a quien quieras, también a pilotos con contrato; como ya no queda ningún GP, las respuestas llegan al momento. Al cerrar el mercado, quien no tenga contrato para la temporada que viene se marcha y el resto de equipos mueven ficha.")}</p>

      <Panel title={teamName} icon={Users} accent={accent}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {playerTeam.riders.map((r) => {
            const st = statusOf(r);
            return (
              <BroadcastRiderCard key={r.id} rider={r} tint={accent} accent={accent} onClick={() => openProfile(r, teamName, category)}
                lines={[<span className="truncate" style={{ color: st.color }}>{st.text}</span>]} />
            );
          })}
          {incoming.map((n) => (
            <div key={n.id} className="rounded-xl px-4 py-3 text-sm" style={{ border: `1px solid ${COLORS.rule}`, background: COLORS.panel2 }}>
              <div className="font-bold">{n.riderName}</div>
              <div className="text-xs mt-0.5" style={{ color: "#4CAF7D" }}>{txj("Fichado: llega con {0} temporadas de contrato", n.riderTerms?.years ?? 1)}</div>
            </div>
          ))}
        </div>
      </Panel>

      <div className="my-6 space-y-4">
        <FreeAgentsPanel freeAgents={freeAgents} playerTeam={playerTeam} category={category} accent={accent} openProfile={openProfile} />
        <ContractedPanel contracted={contracted} budget={budget} accent={accent} openProfile={openProfile} marketOpen />
      </div>

      {covered < seats && (
        <div className="mb-4">
          <BroadcastAlert Icon={AlertTriangle}>{tx("Aún te faltan pilotos para la temporada que viene. Si cierras el mercado así, tendrás que completar la plantilla con lo que quede libre.")}</BroadcastAlert>
        </div>
      )}
      <SlantButton onClick={onClose} color={COLORS.gold}>{tx("Cerrar el mercado y seguir")} <ChevronRight size={18} /></SlantButton>
    </div>
  );
}
