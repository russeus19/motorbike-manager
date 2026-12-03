import { useEffect, useState } from "react";
import { AlertTriangle, Flag, Info, Medal, Trophy, X } from "lucide-react";
import { CountryFlag } from "./CountryFlag.jsx";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { RiderNumber } from "./RiderNumber.jsx";
import { TeamLogo } from "./TeamLogo.jsx";
import { RiderRadarChart } from "./RiderRadarChart.jsx";
import { AttrGrid, RiderActionButton } from "./UIPrimitives.jsx";
import { CATEGORY_DATA, CATEGORY_ORDER } from "../data/categories.js";
import { COLORS } from "../data/colors.js";
import { badgeEmoji, computeMarketValue, computeReleaseAtSeasonEndCost, computeSalary, fireRiderCost, isFreeAgentEligibleForCategory, overallRating } from "../utils/riders.js";
import { teamDisplayName } from "../utils/teamNaming.js";
import { nextSeasonCommittedRiderCount } from "../utils/marketNegotiations.js";
import { moraleTierInfo, MORALE_PART_LABELS, BLAME_LABELS } from "../utils/riderMorale.js";
import { precontractBreakFee, riderMarketStatus } from "../utils/marketStatus.js";
import { canStartScoutMission, SCOUT_OUT_OF_CATEGORY_COST } from "../utils/scouting.js";
import { clamp } from "../utils/random.js";
import { PRESTIGE_SCALE_MAX } from "../data/categoryPrestigeConfig.js";
import { tx, txj, ordinal } from "../i18n/index.js";

/** Turns one entry of a negotiation's structured history (see
 * createNegotiation/resolvePendingNegotiations in
 * utils/marketNegotiations.js) into a short readable line for the
 * "historial de negociación" trail — Oferta inicial → Contraoferta del
 * equipo → Nueva oferta → Contraoferta del piloto → Aceptada, etc. */
function historyStepLabel(h) {
  if (h.actor === "player") {
    if (h.type === "withdraw") return tx("Retiraste la oferta.");
    if (h.type === "accept") return tx("Aceptaste la contraoferta.");
    const amount = h.teamOfferAmount != null ? tx("€{0} de compensación", Math.round(h.teamOfferAmount).toLocaleString()) : tx("€{0}/año", Math.round(h.riderSalary || 0).toLocaleString());
    return tx("Vuestra oferta: {0}.", amount);
  }
  const who = h.actor === "team" ? tx("El equipo") : tx("El piloto");
  if (h.type === "accept") return `${who} acepta.`;
  if (h.type === "reject") return `${who} rechaza.`;
  if (h.type === "counter") {
    const amount = h.teamOfferAmount != null ? `€${Math.round(h.teamOfferAmount).toLocaleString()}` : tx("€{0}/año", Math.round(h.riderSalary || 0).toLocaleString());
    return `${who} contraoferta: ${amount}.`;
  }
  return `${who} responde.`;
}

/** Turns one special-skill tag into a short readable label. Built to
 * extend cleanly: an unrecognized future tag type still shows something
 * reasonable via its own `label` field rather than breaking. */
function tagLabel(tag) {
  if (tag.type === "favoriteCircuit") return tx("Especialista en {0}", tag.circuitLabel || tag.circuit);
  if (tag.type === "wetSpecialist") return tx("Especialista en lluvia");
  if (tag.type === "sprintSpecialist") return tx("Especialista en sprints");
  if (tag.type === "qualifyingSpecialist") return tx("Clasificador nato");
  if (tag.type === "mentalLimit") return tx("Al límite mental");
  if (tag.type === "glassBody") return tx("De cristal");
  if (tag.type === "comeback") return tx("De menos a más");
  if (tag.type === "regularidad") return tx("Míster Regularidad");
  return tag.label || tx("Habilidad especial");
}

/** The actual mechanical effect behind each tag — every one of these
 * adds a flat +4% to the rider's effective performance (see
 * tagBonusMultiplier in utils/riders.js), only in the specific
 * situation named. Kept right next to tagLabel so the two can never
 * drift out of sync with each other or with what the sim actually
 * does. */
function tagDescription(tag) {
  if (tag.type === "favoriteCircuit") return tx("+4% de rendimiento en {0}. No afecta en el resto de circuitos.", tag.circuitLabel || tag.circuit);
  if (tag.type === "wetSpecialist") return tx("+4% de rendimiento en carreras con lluvia. No afecta en seco.");
  if (tag.type === "sprintSpecialist") return tx("+4% de rendimiento en el Sprint (o la Superpole Race en Superbikes). No afecta en la carrera principal.");
  if (tag.type === "qualifyingSpecialist") return tx("+4% de rendimiento en la clasificación. No afecta en carrera.");
  if (tag.type === "mentalLimit") return tx("+5% de probabilidad de caída cuando su moral esté Baja o Muy baja. Sin efecto con la moral en Normal o por encima.");
  if (tag.type === "glassBody") return tx("Un cuerpo más frágil de lo normal, ya sea de forma natural o por el desgaste de operaciones pasadas: +5% de probabilidad de que una caída derive en una lesión grave, en vez de algo más leve.");
  if (tag.type === "comeback") return tx("Cuanto peor sale de parrilla, mejor remonta: hasta +5% de rendimiento en carrera si sale muy atrás. Sin efecto si sale entre las 3 primeras posiciones.");
  if (tag.type === "regularidad") return tx("-4% de probabilidad de caída cuando su moral esté Normal, Alta o Muy alta. Sin efecto con la moral en Baja o Muy baja.");
  return tag.description || tx("Aporta una ventaja concreta en una situación determinada.");
}

/* Qué sube y qué baja la moral de tu piloto, y lo último que le reprocha al muro. */
function MoraleBreakdown({ rider }) {
  const parts = rider.moraleState.parts;
  const last = (rider.recentResults || []).slice(-1)[0];
  const blame = [...new Set([...(last?.crashed && last.cause && last.cause !== "crash" ? ["mechanical"] : []), ...(last?.blame || [])])];
  return (
    <div className="text-xs mb-1" style={{ color: COLORS.muted }}>
      <div className="flex flex-wrap gap-x-2.5 gap-y-0.5">
        {Object.entries(MORALE_PART_LABELS).map(([k, label]) => {
          const v = parts[k] ?? 0;
          const up = v > 0.02;
          const down = v < -0.02;
          return (
            <span key={k}>{label} <span style={{ color: up ? COLORS.success : down ? COLORS.danger : COLORS.muted, fontWeight: 700 }}>{up ? "▲" : down ? "▼" : "="}</span></span>
          );
        })}
      </div>
      {blame.length > 0 && (
        <div className="mt-0.5" style={{ color: COLORS.danger }}>{tx("Reprocha al muro:")} {blame.map((b) => BLAME_LABELS[b] ?? b).join(", ")}</div>
      )}
    </div>
  );
}

export function RiderProfileModal({ target, onClose, isOwnRider, budget, onFireRider, playerTeam, category, onSignFreeAgent, marketNegotiations, canStartNewOffer, onMarkReleaseAtSeasonEnd, onAcceptCounterOffer, onModifyOffer, onWithdrawOffer, onSendScout, onOpenNegotiation, scale, onOpenTeamProfile, onTop = true }) {
  const [confirmFire, setConfirmFire] = useState(false);
  const [teamOfferAmount, setTeamOfferAmount] = useState(0);
  const [offerSalary, setOfferSalary] = useState(0);
  const [offerYears, setOfferYears] = useState(2);
  const [offerWinBonus, setOfferWinBonus] = useState(0);
  const [offerTitleBonus, setOfferTitleBonus] = useState(0);
  const [profileTab, setProfileTab] = useState("personal");
  const [expandedTag, setExpandedTag] = useState(null);

  // Resets the offer form to sensible suggested values every time a
  // different rider's profile is opened — unless there's already an
  // active counter-offer for this rider, in which case the form loads
  // whatever's currently on the table instead (see the design's "toda
  // la información anterior deberá mantenerse cargada").
  useEffect(() => {
    if (!target) return;
    const active = (marketNegotiations || []).find((n) => n.riderId === target.rider.id && n.toTeamId === "player" && ["team_countered", "rider_countered"].includes(n.status));
    if (active) {
      setTeamOfferAmount(active.teamOfferAmount ?? Math.round(computeMarketValue(target.rider, scale || 1) * 1.1));
      setOfferSalary(active.riderTerms?.salary ?? Math.round(computeSalary(target.rider, scale || 1) * 1.1));
      setOfferYears(active.riderTerms?.years ?? 2);
      setOfferWinBonus(active.riderTerms?.winBonus ?? 0);
      setOfferTitleBonus(active.riderTerms?.titleBonus ?? 0);
    } else {
      setTeamOfferAmount(Math.round(computeMarketValue(target.rider, scale || 1) * 1.1));
      setOfferSalary(Math.round(computeSalary(target.rider, scale || 1) * 1.1));
      setOfferYears(2);
      setOfferWinBonus(0);
      setOfferTitleBonus(0);
    }
    setConfirmFire(false);
    setProfileTab("personal");
    setExpandedTag(null);
  }, [target?.rider?.id, scale]);

  if (!target) return null;
  const { rider, teamName, categoryKey, team: currentTeam } = target;
  const accent = COLORS.gold;
  const overall = overallRating(rider);
  const history = [...(rider.history || [])].reverse();
  const fireCost = fireRiderCost(rider);
  const releaseCost = computeReleaseAtSeasonEndCost(rider, scale || 1);
  const isFreeAgent = teamName === "Agente libre";
  const hasVacancy = !!(playerTeam && playerTeam.riders.length < 2);
  const signEligible = isFreeAgent && hasVacancy && !isOwnRider && isFreeAgentEligibleForCategory(rider, category);
  const signCost = Math.round(overallRating(rider) * 5000);
  const scoutReport = playerTeam?.scoutReports?.[rider.id];
  const knowsPotential = isOwnRider || !!scoutReport;
  const knowsMorale = isOwnRider || !!scoutReport?.moraleValue;
  const activeScoutMission = (playerTeam?.scoutingMissions || []).find((m) => m.riderId === rider.id);
  const scoutCost = categoryKey === category ? 0 : SCOUT_OUT_OF_CATEGORY_COST;
  const canScout = !isOwnRider && !!playerTeam && !activeScoutMission && canStartScoutMission(playerTeam, rider.id, categoryKey);

  // Live transfer market (utils/marketNegotiations.js): is there already
  // a negotiation in progress or confirmed for this rider WITH US
  // specifically? Used for the active-negotiation/counter-offer UI
  // below, which only ever applies when the player is the buyer.
  const existingNegotiation = (marketNegotiations || []).find((n) => n.riderId === rider.id && n.toTeamId === "player" && n.status !== "failed");
  // Single source of truth for "this rider's future is already
  // decided" — a confirmed signing or an already-applied renewal with
  // ANY team, not just the player's. Used for the informational banner
  // below (kept for renewals too — "ya ha renovado" should still show).
  const signedNegotiation = (marketNegotiations || []).find((n) => n.riderId === rider.id && ["confirmed", "applied"].includes(n.status));
  // A THIRD PARTY (a rival, or an AI-initiated offer on the player's own
  // rider) can be mid-negotiation for this exact rider without it being
  // "signed" yet — still very much live, and it's exactly what silently
  // blocked a renewal attempt before this fix: the player would see the
  // "Iniciar renovación" button, submit it, and nothing would happen,
  // because createPlayerOffer already (correctly) refuses to compete
  // with an in-progress non-renewal deal — it just never told anyone.
  // Surfacing it here means the button (and the reason for it) is
  // right the first time, instead of failing silently on submit.
  const rivalNegotiation = (marketNegotiations || []).find((n) => n.riderId === rider.id && n.toTeamId !== "player" && n.kind !== "renewal" && !["failed", "withdrawn"].includes(n.status));
  const isSignedWithPlayer = signedNegotiation?.toTeamId === "player";
  const isConfirmedForUs = isSignedWithPlayer;
  const isCounterOffer = ["team_countered", "rider_countered", "outbid"].includes(existingNegotiation?.status);
  const isOutbid = existingNegotiation?.status === "outbid";
  const contractYearsLeft = rider.contractYears ?? 0;
  // A team compensation step only ever makes sense when poaching someone
  // else's rider who still has more than one year left — never for a
  // renewal (nobody to compensate) and never for a rider down to their
  // last contracted year, who behaves exactly like a free agent for
  // negotiation purposes.
  // A renewal with their CURRENT team never blocks a competing offer —
  // only an actual signing elsewhere (a real, specific commitment to a
  // different team) takes them fully off the market. The rider still
  // gets to weigh a genuinely better offer against the renewal they
  // already signed, same as the real market. An unresolved rival
  // negotiation blocks it too, exactly like createPlayerOffer already
  // enforces — now visibly, not just silently.
  const blocksNewOffer = signedNegotiation && (signedNegotiation.kind !== "renewal" || isSignedWithPlayer);
  // Precontrato con otro equipo para el año que viene (solo si ya no le
  // ata nada más: último año o agente libre): se puede intentar romper
  // pagando a ese equipo una cantidad alta, si el piloto prefiere venir.
  const futureStatus = riderMarketStatus(rider.id, marketNegotiations);
  const canBreakPrecontract = !!(playerTeam && signedNegotiation && signedNegotiation.status === "confirmed" && signedNegotiation.kind !== "renewal"
    && !isSignedWithPlayer && (rider.contractYears ?? 0) <= 1);
  const breakFee = canBreakPrecontract ? precontractBreakFee(rider, signedNegotiation, category) : 0;
  // Renovar a uno de los tuyos también necesita plaza: si ya tenéis a
  // otros dos atados para el año que viene, no se puede (salvo que él ya
  // tenga contrato para entonces y solo se alargue)
  const ownSeatTaken = (rider.contractYears ?? 0) > 1;
  const renewalBlockedBySeats = isOwnRider && !ownSeatTaken && nextSeasonCommittedRiderCount(playerTeam, marketNegotiations, "player") >= 2;
  const offerEligible = !existingNegotiation && (!blocksNewOffer || (canBreakPrecontract && breakFee <= (budget ?? 0))) && isFreeAgentEligibleForCategory(rider, category)
    && (isOwnRider ? !rider.releasedAtSeasonEnd && !renewalBlockedBySeats : canStartNewOffer);
  // Once both of next season's seats are already committed through firm
  // contracts (staying riders + confirmed incoming signings), undoing a
  // "designar para quedar libre" would over-commit the roster to 3
  // riders for 2 spots — the exact scenario this fix closes.
  const nextSeasonCommittedCount = nextSeasonCommittedRiderCount(playerTeam, marketNegotiations, "player");
  const rosterPlanningLocked = nextSeasonCommittedCount >= 2;

  // Shared input fields for both a fresh offer and a counter-offer
  // revision — same parameters either way (section 1: "el jugador podrá
  // cambiar cualquier parámetro de la negociación").
  function renderOfferFields(showTeamField) {
    return (
      <>
        {showTeamField && (
          <label className="flex flex-col gap-1" style={{ color: COLORS.muted }}>{tx("Oferta al equipo (compensación)")}<input type="number" value={teamOfferAmount} onChange={(e) => setTeamOfferAmount(Number(e.target.value))}
              className="px-2 py-1 rounded font-mono" style={{ background: COLORS.panel, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
          </label>
        )}
        <label className="flex flex-col gap-1" style={{ color: COLORS.muted }}>{tx("Salario ofrecido / año")}<input type="number" value={offerSalary} onChange={(e) => setOfferSalary(Number(e.target.value))}
            className="px-2 py-1 rounded font-mono" style={{ background: COLORS.panel, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
        </label>
        <div className="grid grid-cols-3 gap-2">
          <label className="flex flex-col gap-1" style={{ color: COLORS.muted }}>{tx("Años")}<input type="number" min={1} max={4} value={offerYears} onChange={(e) => setOfferYears(clamp(Number(e.target.value), 1, 4))}
              className="px-2 py-1 rounded font-mono" style={{ background: COLORS.panel, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
          </label>
          <label className="flex flex-col gap-1" style={{ color: COLORS.muted }}>{tx("Bonus victoria")}<input type="number" value={offerWinBonus} onChange={(e) => setOfferWinBonus(Number(e.target.value))}
              className="px-2 py-1 rounded font-mono" style={{ background: COLORS.panel, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
          </label>
          <label className="flex flex-col gap-1" style={{ color: COLORS.muted }}>{tx("Bonus título")}<input type="number" value={offerTitleBonus} onChange={(e) => setOfferTitleBonus(Number(e.target.value))}
              className="px-2 py-1 rounded font-mono" style={{ background: COLORS.panel, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
          </label>
        </div>
      </>
    );
  }

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.65)", zIndex: onTop ? 70 : 60 }} onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl border" style={{ background: COLORS.panel, borderColor: COLORS.rule, maxHeight: "85vh", display: "flex", flexDirection: "column", boxShadow: "0 20px 50px rgba(0,0,0,0.45)" }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between p-5 pb-4 flex-shrink-0 relative overflow-hidden" style={{ borderBottom: `1px solid ${COLORS.rule}` }}>
          {rider.number != null && (
            <div className="absolute inset-0 flex items-center justify-end pr-14 pointer-events-none" style={{ opacity: 0.1 }}>
              <RiderNumber rider={rider} size={220} plain categoryKey={categoryKey} />
            </div>
          )}
          <div className="flex items-center gap-3 min-w-0 relative">
            <div className="flex flex-col items-center gap-0 flex-shrink-0">
              <div className="flex items-center justify-center rounded-xl overflow-hidden" style={{ width: 88, height: 88, border: `2px solid ${accent}` }}>
                <RiderPhoto rider={rider} size={88} />
              </div>
              <RiderNumber rider={rider} size={56} className="-mt-1" plain categoryKey={categoryKey} />
            </div>
            <div className="min-w-0">
              <h3 className="text-2xl font-bold flex items-center gap-2 truncate" style={{ fontFamily: "Rajdhani, sans-serif" }}>
                {rider.nat && <CountryFlag nat={rider.nat} width={24} />} {rider.name}
              </h3>
              <div className="text-xs mt-0.5" style={{ color: COLORS.muted }}>{txj("{0} {1} · {2} años {3}", tx(teamName) || tx("Sin equipo"), categoryKey ? `· ${CATEGORY_DATA[categoryKey]?.label}` : "", rider.age, rider.personality ? `· ${tx(rider.personality)}` : "")}</div>
              {futureStatus.kind && (
                <div className="text-xs mt-1 font-semibold" style={{ color: futureStatus.kind === "signed" ? "#D4A72C" : futureStatus.kind === "renewed" ? "#3F9142" : "#E08E45" }}>
                  {futureStatus.kind === "signed"
                    ? (futureStatus.teamId === "player" ? tx("Próxima temporada: firmado con tu equipo") : txj("Próxima temporada: firmado con {0}", futureStatus.teamName))
                    : futureStatus.kind === "renewed"
                      ? txj("Renovado con {0}", futureStatus.teamName)
                      : futureStatus.count > 1 ? txj("En negociación con {0} equipos", futureStatus.count) : txj("En negociación con {0}", futureStatus.teamName)}
                </div>
              )}
            </div>
          </div>
          <button onClick={onClose} aria-label={tx("Cerrar")} className="p-1.5 rounded-full flex-shrink-0 relative transition-transform active:scale-90" style={{ background: COLORS.panel2, color: COLORS.muted }}><X size={18} /></button>
        </div>

        <div className="flex gap-1.5 px-5 pt-3 flex-shrink-0" style={{ borderBottom: `1px solid ${COLORS.rule}` }}>
          {[["personal", tx("Datos personales")], ["contrato", tx("Contrato")], ["trayectoria", tx("Trayectoria")]].filter(([key]) => key !== "contrato" || !rider.retired).map(([key, label]) => (
            <button key={key} onClick={() => setProfileTab(key)}
              className="text-xs px-3 py-2 rounded-t-lg font-semibold transition-colors"
              style={{
                background: profileTab === key ? COLORS.panel2 : "transparent",
                color: profileTab === key ? accent : COLORS.muted,
                borderBottom: profileTab === key ? `2px solid ${accent}` : "2px solid transparent",
                fontFamily: "Rajdhani, sans-serif",
              }}>
              {label}
            </button>
          ))}
        </div>

        <div className="p-5 pt-4" style={{ height: "56vh", overflowY: "auto" }}>

        {profileTab === "personal" && (
          <>
            <div className="flex gap-6 mb-4">
              <div>
                <div className="text-xs uppercase tracking-wider" style={{ color: COLORS.muted }}>{tx("Media (CA)")}</div>
                <div className="text-3xl font-bold" style={{ color: accent, fontFamily: "Rajdhani, sans-serif" }}>{overall}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-wider" style={{ color: COLORS.muted }}>{tx("Potencial (PA)")}</div>
                {knowsPotential ? (
                  <div className="text-3xl font-bold" style={{ color: COLORS.text, fontFamily: "Rajdhani, sans-serif" }}>{isOwnRider ? rider.pa : `${scoutReport.potentialRange[0]}–${scoutReport.potentialRange[1]}`}</div>
                ) : (
                  <div className="text-3xl font-bold" style={{ color: COLORS.muted, fontFamily: "Rajdhani, sans-serif" }}>?</div>
                )}
              </div>
            </div>

            {rider.expectation && (
              <div className="text-xs mb-1" style={{ color: COLORS.muted }}>{tx("Expectativa temporada:")} <span style={{ color: COLORS.text }}>{tx(rider.expectation)}</span>
              </div>
            )}
            <div className="text-xs mb-1" style={{ color: COLORS.muted }}>{tx("Moral:")} {knowsMorale
                ? <span style={{ color: moraleTierInfo(rider.moraleState?.tier).color, fontWeight: 600 }}>{moraleTierInfo(rider.moraleState?.tier).label}</span>
                : <span style={{ color: COLORS.muted }}>?</span>}
            </div>
            {isOwnRider && rider.moraleState?.parts && <MoraleBreakdown rider={rider} />}
            <div className="text-xs mb-4" style={{ color: COLORS.muted }}>{tx("Prestigio:")} <span style={{ color: COLORS.text, fontWeight: 600 }}>{Number.isFinite(rider.prestige) ? `${rider.prestige} / ${PRESTIGE_SCALE_MAX}` : "—"}</span>
            </div>

            {rider.injury && rider.injury.gpRemaining > 0 && (
              <div className="mb-4 rounded-md p-2.5 text-xs flex items-center gap-2" style={{ background: "rgba(214,69,69,0.12)", border: `1px solid ${COLORS.danger}`, color: COLORS.danger }}>
                <AlertTriangle size={14} />{txj("Lesión {0} ({1}) · {2} GP restante{3}{4}", rider.injury.severityLabel, rider.injury.name, rider.injury.gpRemaining, rider.injury.gpRemaining === 1 ? "" : "s", rider.injury.sidelined ? "" : tx(" · sigue compitiendo con el rendimiento mermado"))}</div>
            )}

            <AttrGrid rider={rider} accent={accent} />

            {rider.tags && rider.tags.length > 0 && (
              <div className="mt-4">
                <div className="text-xs uppercase tracking-wider mb-2 flex items-center gap-1" style={{ color: COLORS.muted }}>{tx("Habilidades especiales")} <Info size={11} />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {rider.tags.map((tag, i) => {
                    const isRisk = tag.type === "mentalLimit" || tag.type === "glassBody";
                    const tagColor = isRisk ? COLORS.danger : accent;
                    return (
                      <button key={i} onClick={() => setExpandedTag(expandedTag === i ? null : i)}
                        className="text-xs px-2.5 py-1 rounded-full font-semibold transition-opacity"
                        style={{ background: expandedTag === i ? tagColor : `${tagColor}24`, border: `1px solid ${tagColor}`, color: expandedTag === i ? COLORS.bg : tagColor }}>
                        {tagLabel(tag)}
                      </button>
                    );
                  })}
                </div>
                {expandedTag !== null && rider.tags[expandedTag] && (
                  <div className="mt-2 rounded-md p-2.5 text-xs flex items-start gap-2" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}>
                    <Info size={13} style={{ color: (rider.tags[expandedTag].type === "mentalLimit" || rider.tags[expandedTag].type === "glassBody") ? COLORS.danger : accent, flexShrink: 0, marginTop: 1 }} />
                    {tagDescription(rider.tags[expandedTag])}
                  </div>
                )}
              </div>
            )}

            {/* Moved here from the "Mis pilotos" panel — as a small
                inline hexagon next to a whole roster of riders it read
                as too large for what it added; the same chart at a
                bigger, more legible size fits naturally here instead,
                as a quick visual summary right below the attribute
                bars already shown above. */}
            <div className="mt-4 flex justify-center">
              <div style={{ maxWidth: 240 }}>
                <RiderRadarChart rider={rider} accent={accent} size={220} />
              </div>
            </div>
          </>
        )}

        {profileTab === "contrato" && (
          <>
            {!isOwnRider && (
              <div className="mb-4 rounded-md p-2.5" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
                <div className="text-xs uppercase tracking-wider mb-1.5" style={{ color: COLORS.muted }}>{tx("Informe de ojeo")}</div>
                {scoutReport ? (
                  <ul className="text-xs space-y-1 mb-2" style={{ color: COLORS.text }}>
                    {scoutReport.assessment.map((h, i) => <li key={i}>{h}</li>)}
                  </ul>
                ) : (
                  <p className="text-xs mb-2" style={{ color: COLORS.muted }}>{tx("Sin ojear todavía. Puedes negociar con él igualmente; ojearle te da más información: su potencial, su moral y una cifra más precisa de lo que pide.")}</p>
                )}
                {activeScoutMission ? (
                  <div className="text-xs" style={{ color: accent }}>{txj("Ojeador en misión — informe en {0} semana{1}.", activeScoutMission.weeksRemaining, activeScoutMission.weeksRemaining === 1 ? "" : "s")}</div>
                ) : (
                  <button disabled={!canScout} onClick={() => onSendScout(rider, categoryKey)}
                    className="text-xs px-3 py-1.5 rounded disabled:opacity-30"
                    style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}>{txj("Enviar ojeador{0}", scoutCost > 0 ? ` (€${scoutCost.toLocaleString()})` : tx(" (gratis, misma categoría)"))}</button>
                )}
              </div>
            )}

            {!isFreeAgent && currentTeam && (
              <button onClick={() => onOpenTeamProfile?.(currentTeam, categoryKey)}
                className="w-full mb-4 text-left rounded-md p-3 flex items-center gap-3 hover:opacity-80"
                style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
                <TeamLogo team={currentTeam} size={44} />
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{tx(teamName)}</div>
                  <div className="text-xs" style={{ color: COLORS.muted }}>{txj("{0}{1} · Ver escudería", tx(currentTeam.tier), currentTeam.manufacturer ? ` · ${currentTeam.manufacturer}` : "")}</div>
                </div>
              </button>
            )}

            <div className="grid grid-cols-3 gap-2 mb-4 text-xs" style={{ color: COLORS.muted }}>
              <div className="rounded-md p-2" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
                <div className="uppercase">{tx("Contrato")}</div>
                <div className="font-mono text-sm" style={{ color: (rider.contractYears ?? 0) > 0 ? COLORS.text : COLORS.muted }}>
                  {(rider.contractYears ?? 0) > 0 ? tx("{0} año{1}", rider.contractYears, rider.contractYears === 1 ? "" : "s") : tx("Sin contrato")}
                </div>
              </div>
              <div className="rounded-md p-2" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
                <div className="uppercase">{tx("Salario/año")}</div>
                <div className="font-mono text-sm" style={{ color: COLORS.text }}>€{(rider.salary || 0).toLocaleString()}</div>
              </div>
              <div className="rounded-md p-2" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
                <div className="uppercase">{tx("Valor de mercado")}</div>
                <div className="font-mono text-sm" style={{ color: COLORS.text }}>€{(rider.marketValue || 0).toLocaleString()}</div>
              </div>
            </div>

            {isConfirmedForUs && signedNegotiation.status === "confirmed" && (
              <div className="mb-3 rounded-md p-2.5 text-xs" style={{ background: "rgba(63,145,66,0.12)", border: "1px solid #3F9142", color: "#3F9142" }}>{txj("Ha firmado por {0} para la próxima temporada.", playerTeam ? teamDisplayName(playerTeam) : tx("vuestro equipo"))}</div>
            )}
            {isConfirmedForUs && signedNegotiation.status === "applied" && (
              <div className="mb-3 rounded-md p-2.5 text-xs" style={{ background: "rgba(63,145,66,0.12)", border: "1px solid #3F9142", color: "#3F9142" }}>{tx("Renovación firmada — el contrato ya está actualizado.")}</div>
            )}
            {signedNegotiation && !isSignedWithPlayer && (
              <div className="mb-3 rounded-md p-2.5 text-xs" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}>
                {signedNegotiation.kind === "renewal"
                  ? tx("Este piloto ya ha renovado con {0} para la próxima temporada.", signedNegotiation.toTeamName)
                  : tx("Este piloto ya ha firmado con {0} para la próxima temporada.", signedNegotiation.toTeamName)}
                {canBreakPrecontract && (
                  <div className="mt-1.5" style={{ color: breakFee <= (budget ?? 0) ? "#D4A72C" : COLORS.danger }}>
                    {breakFee <= (budget ?? 0)
                      ? txj("Puedes intentar ficharle igualmente: si prefiere vuestra oferta, pagaréis €{0} a {1} por romper el precontrato. Tendrá que ser una oferta claramente mejor.", breakFee.toLocaleString(), signedNegotiation.toTeamName)
                      : txj("Romper su precontrato costaría €{0}: no tenéis presupuesto.", breakFee.toLocaleString())}
                  </div>
                )}
              </div>
            )}
            {!signedNegotiation && rivalNegotiation && (
              <div className="mb-3 rounded-md p-2.5 text-xs" style={{ background: "rgba(224,142,69,0.12)", border: "1px solid #E08E45", color: "#E08E45" }}>{txj("{0} también está negociando con este piloto ahora mismo. Si presentáis vuestra propia oferta, entráis en pugna directa por él — el piloto elegirá la que más le convenza, así que puede que no sea la vuestra.", rivalNegotiation.toTeamName)}</div>
            )}
            {existingNegotiation && !signedNegotiation && !isCounterOffer && (
              <div className="mb-3 rounded-md p-2.5 text-xs" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.muted }}>{tx("Negociación en curso — os avisaremos tras el próximo Gran Premio.")}</div>
            )}

            {isCounterOffer && (onAcceptCounterOffer || onModifyOffer || onWithdrawOffer) && (
              <div className="mb-3 rounded-md p-3 text-xs space-y-2" style={{ background: COLORS.panel2, border: "1px solid #E08E45" }}>
                <div className="font-semibold" style={{ color: "#E08E45" }}>{isOutbid ? tx("Os han superado la oferta") : tx("Contraoferta recibida")}</div>
                {isOutbid && (
                  <p style={{ color: COLORS.text }}>{txj("{0} ofrece €{1}/año ({2} años). Mejorad vuestra oferta antes del próximo GP o retiraos.", existingNegotiation.rivalBest?.teamName ?? "", Math.round(existingNegotiation.rivalBest?.salary || 0).toLocaleString(), existingNegotiation.rivalBest?.years ?? 1)}</p>
                )}
                {existingNegotiation.status === "team_countered" && (
                  <p style={{ color: COLORS.text }}>{txj("{0} pide €{1} de compensación.", existingNegotiation.fromTeamName, Math.round(existingNegotiation.teamOfferAmount).toLocaleString())}</p>
                )}
                {existingNegotiation.status === "rider_countered" && (
                  <p style={{ color: COLORS.text }}>{txj("{0} pide €{1}/año.", rider.name, Math.round(existingNegotiation.riderTerms.salary).toLocaleString())}</p>
                )}

                <div className="text-xs" style={{ color: COLORS.muted }}>
                  {(existingNegotiation.history || []).map((h, i) => (
                    <div key={i}>{historyStepLabel(h)}</div>
                  ))}
                </div>

                {renderOfferFields(existingNegotiation.status === "team_countered")}

                <div className="flex gap-2 pt-1">
                  {onAcceptCounterOffer && !isOutbid && (
                    <button onClick={() => onAcceptCounterOffer(existingNegotiation.id)}
                      className="flex-1 py-1.5 rounded font-semibold" style={{ background: "#3F9142", color: "#fff" }}>{tx("Aceptar")}</button>
                  )}
                  {onModifyOffer && (
                    <button
                      onClick={() => onModifyOffer(existingNegotiation.id, teamOfferAmount, { salary: offerSalary, years: offerYears, winBonus: offerWinBonus, titleBonus: offerTitleBonus })}
                      className="flex-1 py-1.5 rounded font-semibold" style={{ background: "#E08E45", color: "#12151A" }}>{isOutbid ? tx("Mejorar oferta") : tx("Modificar")}</button>
                  )}
                  {onWithdrawOffer && (
                    <button onClick={() => onWithdrawOffer(existingNegotiation.id)} className="flex-1 py-1.5 rounded" style={{ background: COLORS.panel, color: COLORS.danger }}>{tx("Retirar")}</button>
                  )}
                </div>
                <p style={{ color: COLORS.muted }}>{tx("Si modificas la oferta, la respuesta llegará tras el próximo Gran Premio.")}</p>
              </div>
            )}

            {renewalBlockedBySeats && !existingNegotiation && !blocksNewOffer && onOpenNegotiation && (
              <div className="mb-3 rounded-md p-2.5 text-xs" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.muted }}>
                {tx("No podéis renovarle: ya tenéis a dos pilotos atados para la próxima temporada.")}
              </div>
            )}
            {!isOwnRider && !offerEligible && !existingNegotiation && !blocksNewOffer && !canStartNewOffer && onOpenNegotiation && isFreeAgentEligibleForCategory(rider, category) && (
              <div className="mb-3 rounded-md p-2.5 text-xs" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.muted }}>
                {tx("No tenéis plaza libre para la próxima temporada: vuestros dos pilotos tienen contrato o están renovando. Si uno acaba contrato y no le renováis, su plaza queda libre; también podéis designarle para quedar libre.")}
              </div>
            )}
            {offerEligible && !existingNegotiation && onOpenNegotiation && (
              <RiderActionButton tone="green" onClick={() => onOpenNegotiation(rider, categoryKey)}>
                {canBreakPrecontract ? txj("Intentar ficharle (ruptura: €{0})", breakFee.toLocaleString()) : isOwnRider ? tx("Iniciar renovación de contrato") : tx("Iniciar negociación para su fichaje")}
              </RiderActionButton>
            )}

            {signEligible && onSignFreeAgent && (
              <button onClick={() => onSignFreeAgent(rider)} disabled={signCost > budget}
                className="w-full mb-3 text-xs px-3 py-2 rounded disabled:opacity-40 font-semibold"
                style={{ background: accent, color: "#12151A" }}>{txj("Fichar por {0} — €{1}", teamDisplayName(playerTeam), signCost.toLocaleString())}</button>
            )}

            {isOwnRider && onFireRider && !confirmFire && (
              <RiderActionButton tone="red" onClick={() => setConfirmFire(true)} disabled={fireCost > budget}>{txj("Despedir — €{0}", fireCost.toLocaleString())}</RiderActionButton>
            )}

            {isOwnRider && onFireRider && confirmFire && (
              <div className="mb-3 rounded-md p-3 text-xs" style={{ background: "rgba(214,69,69,0.12)", border: `1px solid ${COLORS.danger}` }}>
                <p className="mb-2" style={{ color: COLORS.text }}>{txj("¿Rescindir el contrato de {0}? Abandonará la escudería de inmediato y pasará al mercado de pilotos libres. El coste de la rescisión (€{1}) se descontará del presupuesto ahora mismo.", rider.name, fireCost.toLocaleString())}</p>
                <div className="flex gap-2">
                  <button onClick={() => onFireRider(rider.id)} disabled={fireCost > budget}
                    className="flex-1 py-1.5 rounded font-semibold disabled:opacity-40"
                    style={{ background: COLORS.danger, color: "#fff" }}>{tx("Confirmar despido")}</button>
                  <button onClick={() => setConfirmFire(false)} className="flex-1 py-1.5 rounded" style={{ background: COLORS.panel2, color: COLORS.muted }}>{tx("Cancelar")}</button>
                </div>
              </div>
            )}

            {isOwnRider && onMarkReleaseAtSeasonEnd && !rider.releasedAtSeasonEnd && (
              <RiderActionButton tone="blue" onClick={() => onMarkReleaseAtSeasonEnd(rider.id, true)} disabled={releaseCost > budget}>{txj("Designar para quedar libre al final de temporada{0}", releaseCost > 0 ? ` — €${releaseCost.toLocaleString()}` : "")}</RiderActionButton>
            )}
            {isOwnRider && onMarkReleaseAtSeasonEnd && rider.releasedAtSeasonEnd && (
              <div className="mb-3 rounded-md p-2.5 text-xs" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.muted }}>
                <div className="flex items-center justify-between gap-2">
                  <span>{tx("Dejará el equipo al finalizar la temporada.")}</span>
                  <button onClick={() => onMarkReleaseAtSeasonEnd(rider.id, false)} disabled={rosterPlanningLocked}
                    className="underline-none font-semibold flex-shrink-0 disabled:opacity-40 disabled:cursor-not-allowed" style={{ color: rosterPlanningLocked ? COLORS.muted : accent }}>{tx("Deshacer")}</button>
                </div>
                {rosterPlanningLocked && (
                  <div className="mt-1.5" style={{ color: COLORS.muted }}>{tx("No es posible deshacer esta acción porque la plantilla de la próxima temporada ya está completa.")}</div>
                )}
              </div>
            )}
          </>
        )}

        {profileTab === "trayectoria" && (
          <>
            <div className="space-y-2 my-4">
              {CATEGORY_ORDER.filter((ck) => ck !== "worldwcr" || rider.gender === "F").map((ck) => {
                const races = rider.careerRaces?.[ck] || 0;
                const podiums = rider.careerPodiums?.[ck] || 0;
                const wins = rider.careerWins?.[ck] || 0;
                const active = races > 0;
                return (
                  <div key={ck}>
                    <div className="rounded-xl px-4 py-3 flex items-center justify-between gap-3" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, opacity: active ? 1 : 0.55 }}>
                      <div className="font-semibold text-sm truncate" style={{ fontFamily: "Rajdhani, sans-serif", color: active ? COLORS.text : COLORS.muted }}>{CATEGORY_DATA[ck].label}</div>
                      <div className="flex items-center gap-5 flex-shrink-0">
                        <TrajectoryStat icon={Flag} value={races} label={tx("Carreras")} />
                        <TrajectoryStat icon={Medal} value={podiums} label={tx("Podios")} />
                        <TrajectoryStat icon={Trophy} value={wins} label={tx("Victorias")} accent={wins > 0 ? COLORS.gold : undefined} />
                      </div>
                    </div>
                    {ck === "motogp" && (rider.careerSprintWins?.motogp || rider.careerSprintPodiums?.motogp) > 0 && (
                      <div className="rounded-xl px-4 py-3 mt-2 flex items-center justify-between gap-3 ml-3" style={{ background: "transparent", border: `1px dashed ${COLORS.rule}` }}>
                        <div className="text-xs truncate" style={{ color: COLORS.muted }}>{tx("↳ Sprints MotoGP")}</div>
                        <div className="flex items-center gap-5 flex-shrink-0">
                          <TrajectoryStat icon={Medal} value={rider.careerSprintPodiums?.motogp || 0} label={tx("Podios")} />
                          <TrajectoryStat icon={Trophy} value={rider.careerSprintWins?.motogp || 0} label={tx("Victorias")} accent={(rider.careerSprintWins?.motogp || 0) > 0 ? COLORS.gold : undefined} />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div>
              <div className="text-xs uppercase tracking-wider mb-2 flex items-center gap-1.5" style={{ color: COLORS.muted }}>
                <Medal size={13} /> {tx("Historial de temporadas")}</div>
              {history.length === 0 && <p className="text-sm" style={{ color: COLORS.muted }}>{tx("Aún no ha completado ninguna temporada en la partida.")}</p>}
              <div className="space-y-1.5">
                {history.map((h, i) => {
                  const emoji = badgeEmoji(h.badge);
                  if (h.role === "probador") {
                    const raced = h.position != null;
                    return (
                      <div key={i} className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
                        <span className="truncate" style={{ color: COLORS.text }}>
                          <span className="font-mono" style={{ color: COLORS.muted }}>{tx("T")}{h.season}</span> · {CATEGORY_DATA[h.category]?.label} · {tx(h.teamName)}
                          <span className="ml-1.5 text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded" style={{ background: `${COLORS.gold}24`, color: COLORS.gold }}>{tx("Piloto probador")}</span>
                        </span>
                        {raced && (
                          <span className="flex items-center gap-1.5 flex-shrink-0 font-mono" style={{ color: COLORS.muted }}>{txj("{0} carrera{1} · {2} pts", h.races ?? 0, (h.races ?? 0) === 1 ? "" : "s", h.points ?? 0)}</span>
                        )}
                      </div>
                    );
                  }
                  return (
                    <div key={i} className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm" style={{ background: COLORS.panel2, border: `1px solid ${h.badge ? COLORS.gold : COLORS.rule}` }}>
                      <span className="truncate" style={{ color: COLORS.text }}>
                        <span className="font-mono" style={{ color: COLORS.muted }}>{tx("T")}{h.season}</span> · {CATEGORY_DATA[h.category]?.label} · {tx(h.teamName)}
                      </span>
                      <span className="flex items-center gap-1.5 flex-shrink-0 font-mono" style={{ color: h.badge ? COLORS.gold : COLORS.muted }}>{txj("{0} · {1} pts", ordinal(h.position), h.points ?? 0)} {emoji && <span className="text-base leading-none">{emoji}</span>}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        </div>
      </div>
    </div>
  );
}

/** Small icon-over-number stat, used to lay out races/podiums/victorias
 * side by side in the Trayectoria tab's per-category rows without
 * cramming them into a single line of text. */
function TrajectoryStat({ icon: Icon, value, label, accent }) {
  return (
    <div className="flex flex-col items-center" style={{ minWidth: 46 }}>
      <div className="font-mono font-bold text-base leading-tight" style={{ color: accent || COLORS.text }}>{value}</div>
      <div className="text-[9px] uppercase tracking-wide flex items-center gap-1 mt-0.5" style={{ color: COLORS.muted }}>
        <Icon size={10} /> {label}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------- */
/* Main App                                                                */
/* ---------------------------------------------------------------------- */
/* Merges new notification items into the existing per-category histories
   (newest first, capped at 50 each). Pure function so it can be used both
   from the pushNotifications wrapper and directly inside a setGame
   functional update (e.g. runRace, which needs to commit everything in a
   single state update). */

