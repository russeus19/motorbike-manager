import { AlertTriangle, ChevronRight, Users } from "lucide-react";
import { FreeAgentsPanel } from "../components/RiderMarket.jsx";
import { CATEGORY_DATA } from "../data/categories.js";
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
export function RosterCompletionScreen({ playerTeam, freeAgents, category, accent, openProfile, onContinue }) {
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
        <div>{txj("{0} No podrá comenzar la temporada hasta que negociéis {1} con pilotos libres.", playerTeam.riders.length === 0
            ? tx("Vuestro equipo se ha quedado sin ningún piloto con contrato en vigor.")
            : seatsLeft === 1 ? tx("A vuestro equipo le falta un piloto con contrato en vigor.") : txj("A vuestro equipo le faltan {0} pilotos con contrato en vigor.", seatsLeft),
            seatsLeft === 1 ? tx("un fichaje") : seatsLeft === 2 ? tx("dos fichajes") : tx("tres fichajes"))}</div>
      </div>

      <p className="text-sm mb-4" style={{ color: COLORS.muted }}>{txj("Elegid entre los pilotos libres disponibles para {0} y abrid su ficha para negociar un contrato — salario, duración y bonus. El piloto evaluará vuestra propuesta exactamente igual que en cualquier otra negociación del mercado; podrá aceptar, rechazar o presentar una contraoferta.", CATEGORY_DATA[category].label)}</p>

      <div className="rounded-md px-4 py-2 mb-4 flex justify-between items-center" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
        <span className="text-sm">{tx("Plazas por cubrir")}</span>
        <span className="font-mono font-semibold" style={{ color: seatsLeft > 0 ? COLORS.danger : "#3F9142" }}>{seats - seatsLeft} / {seats}</span>
      </div>

      <div className="mb-6">
        <FreeAgentsPanel freeAgents={freeAgents} playerTeam={playerTeam} category={category} accent={accent} openProfile={openProfile} />
      </div>

      <button disabled={!canContinue} onClick={onContinue}
        className="w-full py-3 rounded-md font-semibold flex items-center justify-center gap-2 disabled:opacity-40"
        style={{ background: accent, color: "#12151A", fontFamily: "Rajdhani, sans-serif" }}>{tx("Empezar la temporada")} <ChevronRight size={18} />
      </button>
    </div>
  );
}
