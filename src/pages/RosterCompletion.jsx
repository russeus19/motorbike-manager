import { useState } from "react";
import { AlertTriangle, ChevronDown, ChevronRight, ChevronUp, Handshake, Users } from "lucide-react";
import { CountryFlag } from "../components/CountryFlag.jsx";
import { FreeAgentsPanel } from "../components/RiderMarket.jsx";
import { RiderPhoto } from "../components/RiderPhoto.jsx";
import { OverallBadge, Panel } from "../components/UIPrimitives.jsx";
import { CATEGORY_DATA, CATEGORY_ORDER } from "../data/categories.js";
import { COLORS } from "../data/colors.js";
import { overallRating, rosterSize } from "../utils/riders.js";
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
function ContractedPanel({ contracted, budget, accent, openProfile }) {
  const [expanded, setExpanded] = useState(false);
  const [cat, setCat] = useState("all");
  const [shown, setShown] = useState(20);
  const cats = CATEGORY_ORDER.filter((k) => contracted.some((c) => c.categoryKey === k));
  const list = cat === "all" ? contracted : contracted.filter((c) => c.categoryKey === cat);
  return (
    <Panel title={tx("Pilotos con contrato")} icon={Handshake} accent={accent} onHeaderClick={() => setExpanded((v) => !v)}
      headerRight={
        <span className="flex items-center gap-2">
          <span className="font-mono text-xs px-1.5 py-0.5 rounded-full" style={{ background: `${accent}1F`, color: accent }}>{contracted.length}</span>
          {expanded ? <ChevronUp size={16} style={{ color: COLORS.muted }} /> : <ChevronDown size={16} style={{ color: COLORS.muted }} />}
        </span>
      }>
      {expanded && (
        <>
          <p className="text-xs mb-3" style={{ color: COLORS.muted }}>{tx("Con el mercado cerrado, su equipo solo los deja salir pagando la cláusula: el doble de su valor. Se paga únicamente si el piloto acepta vuestra oferta, y su equipo cubrirá la baja.")}</p>
          {cats.length > 1 && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {["all", ...cats].map((k) => (
                <button key={k} onClick={() => { setCat(k); setShown(20); }} className="text-[11px] px-2 py-1 rounded-md"
                  style={{ background: cat === k ? accent : COLORS.panel2, color: cat === k ? "#12151A" : COLORS.muted, fontWeight: cat === k ? 600 : 400 }}>
                  {k === "all" ? tx("Todas") : CATEGORY_DATA[k].label}
                </button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {list.slice(0, shown).map(({ rider: r, teamName, categoryKey, clause }) => {
              const affordable = clause <= (budget || 0);
              return (
                <button key={r.id} onClick={() => openProfile(r, teamName, categoryKey)}
                  className="relative min-w-0 text-left rounded-2xl border p-3.5 pr-11 transition-transform duration-150 active:scale-[0.98]"
                  style={{ background: COLORS.panel2, borderColor: COLORS.rule, opacity: affordable ? 1 : 0.55 }}>
                  <div className="flex items-center gap-2.5 mb-2">
                    <RiderPhoto rider={r} size={44} shape="circle" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold flex items-center gap-1.5 min-w-0">
                        {r.nat && <span className="shrink-0 flex"><CountryFlag nat={r.nat} width={15} /></span>}
                        <span className="truncate pr-0.5">{r.name}</span>
                        <span className="shrink-0"><OverallBadge value={overallRating(r)} accent={accent} /></span>
                      </div>
                      <div className="text-xs truncate mt-0.5" style={{ color: COLORS.muted }}>{txj("{0} años · {1}", r.age, CATEGORY_DATA[categoryKey].label)}</div>
                      <div className="text-xs truncate" style={{ color: COLORS.muted }}>{teamName}</div>
                    </div>
                  </div>
                  <div className="text-xs font-mono" style={{ color: COLORS.muted }}>{tx("Cláusula:")} <span style={{ color: affordable ? COLORS.text : COLORS.danger }}>€{clause.toLocaleString()}</span></div>
                  <div className="absolute top-3 right-3 flex items-center justify-center rounded-full" style={{ width: 24, height: 24, border: `1px solid ${accent}` }}>
                    <ChevronRight size={12} style={{ color: accent }} />
                  </div>
                </button>
              );
            })}
          </div>
          {list.length > shown && (
            <button onClick={() => setShown((n) => n + 20)} className="w-full mt-3 py-2 rounded-lg text-sm" style={{ background: COLORS.panel2, color: COLORS.muted, border: `1px solid ${COLORS.rule}` }}>
              {txj("Ver más ({0})", list.length - shown)}
            </button>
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

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <div className="flex items-center gap-2 mb-1">
        <Users size={20} style={{ color: accent }} />
        <span className="text-xs tracking-[0.2em] uppercase" style={{ color: COLORS.muted }}>{tx("Completar plantilla")}</span>
      </div>
      <h2 className="text-3xl font-bold mb-2" style={{ fontFamily: "Rajdhani, sans-serif" }}>{teamDisplayName(playerTeam)}</h2>

      <div className="mb-4 rounded-md p-3 flex items-start gap-2 text-sm" style={{ background: "rgba(214,69,69,0.12)", border: `1px solid ${COLORS.danger}` }}>
        <AlertTriangle size={16} style={{ color: COLORS.danger, flexShrink: 0, marginTop: 2 }} />
        <div>{txj("{0} No podrá comenzar la temporada hasta que cerréis {1}: con un piloto libre o pagando la cláusula de uno con contrato.", playerTeam.riders.length === 0
            ? tx("Vuestro equipo se ha quedado sin ningún piloto con contrato en vigor.")
            : seatsLeft === 1 ? tx("A vuestro equipo le falta un piloto con contrato en vigor.") : txj("A vuestro equipo le faltan {0} pilotos con contrato en vigor.", seatsLeft),
            seatsLeft === 1 ? tx("un fichaje") : seatsLeft === 2 ? tx("dos fichajes") : tx("tres fichajes"))}</div>
      </div>

      <p className="text-sm mb-4" style={{ color: COLORS.muted }}>{txj("Elegid entre los pilotos libres disponibles para {0} y abrid su ficha para negociar un contrato — salario, duración y bonus. El piloto evaluará vuestra propuesta exactamente igual que en cualquier otra negociación del mercado; podrá aceptar, rechazar o presentar una contraoferta.", CATEGORY_DATA[category].label)}</p>

      <div className="rounded-md mb-4 divide-y" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, borderColor: COLORS.rule }}>
        <div className="px-4 py-2 flex justify-between items-center gap-3" style={{ borderColor: COLORS.rule }}>
          <span className="text-sm">{tx("Presupuesto del equipo")}</span>
          <span className="font-mono font-semibold" style={{ color: (budget || 0) >= 0 ? COLORS.gold : COLORS.danger }}>€{Math.round(budget || 0).toLocaleString()}</span>
        </div>
        <div className="px-4 py-2 flex justify-between items-center gap-3" style={{ borderColor: COLORS.rule }}>
          <span className="text-sm">{tx("Plazas por cubrir")}</span>
          <span className="font-mono font-semibold" style={{ color: seatsLeft > 0 ? COLORS.danger : "#3F9142" }}>{seats - seatsLeft} / {seats}</span>
        </div>
      </div>

      <div className="mb-6 space-y-4">
        <FreeAgentsPanel freeAgents={freeAgents} playerTeam={playerTeam} category={category} accent={accent} openProfile={openProfile} />
        <ContractedPanel contracted={contracted} budget={budget} accent={accent} openProfile={openProfile} />
      </div>

      <button disabled={!canContinue} onClick={onContinue}
        className="w-full py-3 rounded-md font-semibold flex items-center justify-center gap-2 disabled:opacity-40"
        style={{ background: accent, color: "#12151A", fontFamily: "Rajdhani, sans-serif" }}>{tx("Empezar la temporada")} <ChevronRight size={18} />
      </button>
    </div>
  );
}
