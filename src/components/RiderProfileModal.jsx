import { useEffect, useState } from "react";
import { AlertTriangle, ArrowLeftRight, ChevronDown, ChevronRight, Info } from "lucide-react";
import { CountryFlag } from "./CountryFlag.jsx";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { TeamLogo } from "./TeamLogo.jsx";
import { RiderNumber } from "./RiderNumber.jsx";
import { ChampionshipLogo, hasChampionshipLogo } from "./ChampionshipLogo.jsx";
import { SeasonResultsPanel } from "./SeasonResults.jsx";
import { logFromGpHistory } from "../utils/raceLog.js";
import { GhostNumber, RAJ, SCANLINES, teamGradient, withAlpha } from "./Broadcast.jsx";
import { ProfileShell, useNarrow } from "./ProfileShell.jsx";
import { attrColor, BikeConfidencePanel } from "./RiderProfileStats.jsx";
import { gx, gxj, personalityLabel } from "../utils/riderGender.js";
import { AttributesBlock, FormStrip, HeadlineStats, MoralePanel, ObjectiveRow, SectionTitle, TalkPanel } from "./RiderProfileStats.jsx";
import { CATEGORY_DATA, CATEGORY_ORDER } from "../data/categories.js";
import { seasonYear } from "../data/circuits.js";
import { REAL_CHAMP_SHORT, realCareerOf } from "../data/realCareers.js";
import { COLORS } from "../data/colors.js";
import { agesOutNextSeason, isEligibleNextSeason, rosterSize, badgeEmoji, computeMarketValue, computeReleaseAtSeasonEndCost, computeSalary, fireRiderCost, isFreeAgentEligibleForCategory, overallRating } from "../utils/riders.js";
import { teamDisplayName } from "../utils/teamNaming.js";
import { nextSeasonCommittedRiderCount } from "../utils/marketNegotiations.js";
import { precontractBreakFee, riderMarketStatus } from "../utils/marketStatus.js";
import { canStartScoutMission, usesPeople, pickScoutFor, scoutWeeksFor, SCOUT_OUT_OF_CATEGORY_COST } from "../utils/scouting.js";
import { scoutRegionLabel, scoutsOf } from "../utils/staff.js";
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
function tagLabel(tag, rider) {
  if (tag.type === "favoriteCircuit") return tx("Especialista en {0}", tag.circuitLabel || tag.circuit);
  if (tag.type === "wetSpecialist") return tx("Especialista en lluvia");
  if (tag.type === "sprintSpecialist") return tx("Especialista en sprints");
  if (tag.type === "qualifyingSpecialist") return gx(rider, "Clasificador nato", "Clasificadora nata");
  if (tag.type === "mentalLimit") return tx("Al límite mental");
  if (tag.type === "glassBody") return tx("De cristal");
  if (tag.type === "comeback") return tx("De menos a más");
  if (tag.type === "regularidad") return gx(rider, "Míster Regularidad", "Miss Regularidad");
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

export function RiderProfileModal({ standings = {}, target, onClose, isOwnRider, budget, onFireRider, playerTeam, category, onSignFreeAgent, marketNegotiations, canStartNewOffer, onMarkReleaseAtSeasonEnd, onAcceptCounterOffer, onModifyOffer, onWithdrawOffer, onSendScout, onOpenNegotiation, scale, onOpenTeamProfile, onTalkToRider, seasonNumber, round, onTop = true, marketForNextSeason = true, liveSeason = null, gpHistory = null }) {
  const [confirmFire, setConfirmFire] = useState(false);
  const narrow = useNarrow();
  const [teamOfferAmount, setTeamOfferAmount] = useState(0);
  const [offerSalary, setOfferSalary] = useState(0);
  const [offerYears, setOfferYears] = useState(2);
  const [offerWinBonus, setOfferWinBonus] = useState(0);
  const [offerTitleBonus, setOfferTitleBonus] = useState(0);
  const [profileTab, setProfileTab] = useState("datos");
  const [expandedTag, setExpandedTag] = useState(null);
  // Trayectoria: temporada jugada desplegada (sus resultados GP a GP)
  const [openSeason, setOpenSeason] = useState(null);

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
    setProfileTab("datos");
    setExpandedTag(null);
    setOpenSeason(null);
  }, [target?.rider?.id, scale]);

  if (!target) return null;
  const { rider, teamName, categoryKey, team: currentTeam } = target;
  const accent = COLORS.gold;
  const overall = overallRating(rider);
  // La temporada en juego (o recién terminada y aún sin cerrar) todavía no
  // está en rider.history —se registra al cerrar la temporada—: se muestra
  // desde las clasificaciones de cada categoría en la que ha corrido
  const liveEntries = (() => {
    if (!liveSeason?.standingsByCat) return [];
    const out = [];
    Object.entries(liveSeason.standingsByCat).forEach(([ck, st]) => {
      const row = st?.[rider.id];
      if (!row || !((row.starts || 0) > 0 || (row.points || 0) > 0)) return;
      if ((rider.history || []).some((h) => h.season === liveSeason.seasonNumber && h.category === ck)) return;
      const pos = Object.entries(st).sort((a, b) => (b[1].points || 0) - (a[1].points || 0)).findIndex(([id]) => id === rider.id) + 1;
      const badge = liveSeason.finished ? (pos === 1 ? "campeon" : pos === 2 ? "subcampeon" : pos === 3 ? "tercero" : null) : null;
      // Cedido a otro campeonato (utils/riderLoans.js): ahora o antes este año
      const loan = (rider.onLoan?.toCat === ck) || (rider.loan && ck === categoryKey) || (rider.loanStints || []).some((x) => x.season === liveSeason.seasonNumber && x.category === ck);
      out.push({ season: liveSeason.seasonNumber, category: ck, position: pos, teamName: row.teamName || teamName, points: row.points || 0, badge: loan ? null : badge, live: !liveSeason.finished, ...(loan ? { loan: true } : {}), ...(row.log ? { log: row.log } : {}) });
    });
    return out.sort((a, b) => b.points - a.points);
  })();
  // Antes de la partida: su trayectoria real año a año (lo más reciente primero)
  const catRank = (ck) => { const k = CATEGORY_ORDER.indexOf(ck); return k < 0 ? 99 : k; };
  const realEntries = realCareerOf(rider)
    .map(([year, category, position, team]) => ({ real: true, year, category, position, teamName: team,
      badge: typeof position === "number" && position <= 3 ? ["campeon", "subcampeon", "tercero"][position - 1] : null }))
    .sort((a, b) => b.year - a.year || catRank(a.category) - catRank(b.category));
  // Temporadas sin registro carrera a carrera (partidas anteriores): se
  // rehace desde el historial de GP si aún lo guarda (esta y la anterior)
  const withLog = (h) => (h.log || h.real || !gpHistory ? h : { ...h, log: logFromGpHistory(gpHistory, h.season, h.category, rider.id) || undefined });
  // Cesiones ya terminadas (las de la temporada en juego salen arriba, en vivo)
  const liveKeys = new Set(liveEntries.map((h) => `${h.season}|${h.category}`));
  const stints = (rider.loanStints || []).filter((x) => !liveKeys.has(`${x.season}|${x.category}`)).map((x) => ({ ...x, loan: true, badge: null }));
  // De más antigua a más reciente; dentro de un año, la cesión antes que la temporada principal (al dar la vuelta, debajo)
  // (una cesión nunca sale dos veces: si el historial la trae también, manda la cesión)
  const stintKeys = new Set((rider.loanStints || []).map((x) => `${x.season}|${x.category}`));
  const ownHistory = (rider.history || []).filter((h) => !stintKeys.has(`${h.season}|${h.category}`));
  const played = [...stints.map((h, i) => ({ h, k: 0, i })), ...ownHistory.map((h, i) => ({ h, k: 1, i }))]
    .sort((a, b) => ((a.h.season ?? 0) - (b.h.season ?? 0)) || (a.k - b.k) || (a.i - b.i)).map(({ h }) => h);
  const history = [...liveEntries, ...played.reverse()].map(withLog).concat(realEntries);
  const fireCost = fireRiderCost(rider);
  const releaseCost = computeReleaseAtSeasonEndCost(rider, scale || 1);
  const isFreeAgent = teamName === "Agente libre";
  const hasVacancy = !!(playerTeam && playerTeam.riders.length < rosterSize(playerTeam));
  const signEligible = isFreeAgent && hasVacancy && !isOwnRider && isFreeAgentEligibleForCategory(rider, category);
  const signCost = Math.round(overallRating(rider) * 5000);
  const scoutReport = playerTeam?.scoutReports?.[rider.id];
  const knowsPotential = isOwnRider || !!scoutReport;
  const knowsMorale = isOwnRider || !!scoutReport?.moraleValue;
  const activeScoutMission = (playerTeam?.scoutingMissions || []).find((m) => m.riderId === rider.id);
  const scoutCost = categoryKey === category ? 0 : SCOUT_OUT_OF_CATEGORY_COST;
  const canScout = !isOwnRider && !!playerTeam && !activeScoutMission && canStartScoutMission(playerTeam, rider.id, categoryKey);
  // Dirección deportiva con personas: qué ojeador iría y cuánto tardaría
  const hasScoutStaff = usesPeople(playerTeam);
  const scoutToSend = hasScoutStaff && !isOwnRider && !activeScoutMission ? pickScoutFor(playerTeam, rider) : null;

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
  // El probador no ocupa plaza de titular: su renovación nunca la bloquean
  const isOwnTestRider = isOwnRider && playerTeam?.testRider?.id === rider.id;
  const renewalBlockedBySeats = isOwnRider && !isOwnTestRider && !ownSeatTaken && nextSeasonCommittedRiderCount(playerTeam, marketNegotiations, "player", category) >= rosterSize(playerTeam);
  // Con un año más ya no podrá correr en la categoría: no hay renovación posible
  const renewalBlockedByAge = isOwnRider && !isOwnTestRider && !ownSeatTaken && agesOutNextSeason(rider, category);
  // Lo que se negocia en temporada es para la que viene: tiene que poder correrla
  const eligibleForOffer = marketForNextSeason ? isEligibleNextSeason(rider, category) : isFreeAgentEligibleForCategory(rider, category);
  const offerEligible = !existingNegotiation && (!blocksNewOffer || (canBreakPrecontract && breakFee <= (budget ?? 0))) && eligibleForOffer
    && (isOwnRider ? !rider.releasedAtSeasonEnd && !rider.retiring && !renewalBlockedBySeats && !renewalBlockedByAge : canStartNewOffer);
  // Once both of next season's seats are already committed through firm
  // contracts (staying riders + confirmed incoming signings), undoing a
  // "designar para quedar libre" would over-commit the roster to 3
  // riders for 2 spots — the exact scenario this fix closes.
  const nextSeasonCommittedCount = nextSeasonCommittedRiderCount(playerTeam, marketNegotiations, "player", category);
  // Deshacer la salida del probador solo choca con otro probador ya fichado
  const rosterPlanningLocked = isOwnTestRider
    ? (marketNegotiations || []).some((n) => n.toTeamId === "player" && n.kind !== "renewal" && n.riderTerms?.role === "probador" && !["failed", "withdrawn", "applied"].includes(n.status))
    : nextSeasonCommittedCount >= rosterSize(playerTeam);

  // Shared input fields for both a fresh offer and a counter-offer
  // revision — same parameters either way (section 1: "el jugador podrá
  // cambiar cualquier parámetro de la negociación").
  function renderOfferFields(showTeamField) {
    return (
      <>
        {showTeamField && (
          <label className="flex flex-col gap-1" style={{ color: COLORS.muted }}>{tx("Oferta al equipo (compensación)")}<input type="number" value={teamOfferAmount} onChange={(e) => setTeamOfferAmount(Number(e.target.value))}
              className="px-2 py-1 rounded tabular-nums font-semibold" style={{ background: COLORS.panel, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
          </label>
        )}
        <label className="flex flex-col gap-1" style={{ color: COLORS.muted }}>{tx("Salario ofrecido / año")}<input type="number" value={offerSalary} onChange={(e) => setOfferSalary(Number(e.target.value))}
            className="px-2 py-1 rounded tabular-nums font-semibold" style={{ background: COLORS.panel, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
        </label>
        <div className="grid grid-cols-3 gap-2">
          <label className="flex flex-col gap-1" style={{ color: COLORS.muted }}>{tx("Años")}<input type="number" min={1} max={4} value={offerYears} onChange={(e) => setOfferYears(clamp(Number(e.target.value), 1, 4))}
              className="px-2 py-1 rounded tabular-nums font-semibold" style={{ background: COLORS.panel, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
          </label>
          <label className="flex flex-col gap-1" style={{ color: COLORS.muted }}>{tx("Bonus victoria")}<input type="number" value={offerWinBonus} onChange={(e) => setOfferWinBonus(Number(e.target.value))}
              className="px-2 py-1 rounded tabular-nums font-semibold" style={{ background: COLORS.panel, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
          </label>
          <label className="flex flex-col gap-1" style={{ color: COLORS.muted }}>{tx("Bonus título")}<input type="number" value={offerTitleBonus} onChange={(e) => setOfferTitleBonus(Number(e.target.value))}
              className="px-2 py-1 rounded tabular-nums font-semibold" style={{ background: COLORS.panel, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
          </label>
        </div>
      </>
    );
  }

  const teamColor = (!isFreeAgent && !rider.retired && currentTeam?.color) || COLORS.gold;
  const heroH = narrow ? 150 : 180;
  // Tipografía del nombre: el recuadro de la media toma su misma altura de línea
  const nameSize = narrow ? 24 : 36;
  const nameLine = narrow ? 26 : 38;
  const facePx = narrow ? 120 : 172;
  const tabs = [["datos", tx("Datos")], ["contrato", tx("Contrato")], ["trayectoria", tx("Trayectoria")], ["personal", "Personal"]] // igual en inglés; no pasa por tx porque "Personal" (el staff) se traduce "Staff"
    .filter(([key]) => key !== "contrato" || !rider.retired);
  const injured = rider.injury && rider.injury.gpRemaining > 0;
  const statusStrip = futureStatus.kind ? (() => {
    const c = futureStatus.kind === "signed" ? "#D4A72C" : futureStatus.kind === "renewed" ? "#3F9142" : "#E08E45";
    const text = futureStatus.kind === "signed"
      ? (futureStatus.teamId === "player" ? tx("Próxima temporada: firmado con tu equipo") : txj("Próxima temporada: firmado con {0}", futureStatus.teamName))
      : futureStatus.kind === "renewed"
        ? txj("Renovado con {0}", futureStatus.teamName)
        : futureStatus.count > 1 ? txj("En negociación con {0} equipos", futureStatus.count) : txj("En negociación con {0}", futureStatus.teamName);
    return { c, text };
  })() : null;

  const hero = (
    <div className="relative overflow-hidden" style={{ background: teamGradient(teamColor, 1.25) }}>
      <div className="absolute inset-0" style={{ background: SCANLINES }} />
      <div className="absolute inset-y-0 right-0 w-2/3" style={{ background: `radial-gradient(ellipse at 85% 20%, ${withAlpha(COLORS.gold, 0.14)}, transparent 65%)` }} />
      <GhostNumber number={rider.number} riderId={rider.photoId ?? rider.id} imgSize={narrow ? 190 : 280} imgOpacity={0.16}
        imgClassName={narrow ? "-right-10 -bottom-12" : "-right-6 -bottom-16"} className={narrow ? "right-3 -bottom-5 text-[110px]" : "right-6 -bottom-8 text-[180px]"} />
      {categoryKey && hasChampionshipLogo(categoryKey) && !rider.retired && (
        <div className="absolute top-3 right-12 h-[30px] flex items-center">
          <ChampionshipLogo categoryKey={categoryKey} area={narrow ? 650 : 1300} maxHeight={narrow ? 18 : 26} maxWidth={narrow ? 64 : 100} style={{ filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.7))" }} />
        </div>
      )}
      <div className="relative flex items-end" style={{ minHeight: heroH }}>
        <div className="self-end -mb-px flex-shrink-0 ml-1 sm:ml-3" style={{ filter: "drop-shadow(0 8px 18px rgba(0,0,0,0.6))" }}>
          <RiderPhoto rider={rider} size={facePx} />
        </div>
        <div style={{ rowGap: narrow ? 8 : 12 }} className="min-w-0 flex-1 self-stretch flex flex-col justify-center pr-4 sm:pr-8 pt-11 pb-3 sm:pt-5 sm:pb-4">
          {/* 1 · Media y nombre: el recuadro mide lo mismo que la línea del nombre */}
          <div className="flex items-start min-w-0" style={{ gap: narrow ? 8 : 12 }}>
            <div className="flex-shrink-0 flex items-center justify-center font-bold italic rounded"
              title={tx("Media")}
              style={{ height: nameLine, minWidth: Math.round(nameLine * 1.3), padding: "0 4px 0 2px", fontSize: Math.round(nameLine * 0.74), lineHeight: 1, fontFamily: RAJ, background: "rgba(11,13,17,0.85)", color: overall >= 80 ? attrColor(overall) : COLORS.text, boxShadow: "0 2px 6px rgba(0,0,0,0.4)" }}>
              {overall}
            </div>
            <h3 className="min-w-0 font-bold uppercase italic tracking-tight line-clamp-2 break-words pr-2" style={{ fontFamily: RAJ, fontSize: nameSize, lineHeight: `${nameLine}px` }}>{rider.name}</h3>
          </div>
          {/* 2 · Equipo (o su situación) */}
          {currentTeam && !isFreeAgent && !rider.retired ? (
            <button onClick={() => onOpenTeamProfile?.(currentTeam, categoryKey)} disabled={!onOpenTeamProfile}
              className="min-w-0 flex items-center gap-2 text-left hover:brightness-125 disabled:pointer-events-none">
              <TeamLogo team={currentTeam} size={narrow ? 22 : 30} />
              <span className="text-sm sm:text-lg font-semibold truncate pr-1" style={{ fontFamily: RAJ }}>{tx(teamName)}</span>
            </button>
          ) : (
            <span className="text-sm sm:text-lg font-semibold truncate pr-1" style={{ fontFamily: RAJ, color: COLORS.muted }}>
              {rider.retired ? gx(rider, "Retirado", "Retirada") : isFreeAgent ? tx("Agente libre") : (tx(teamName) || tx("Sin equipo"))}
            </span>
          )}
          {/* 3 · Dorsal, nacionalidad y edad */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            {rider.number != null && <RiderNumber rider={rider} size={narrow ? 30 : 40} categoryKey={categoryKey} />}
            {rider.nat && <span className="flex-shrink-0 flex"><CountryFlag nat={rider.nat} width={narrow ? 22 : 28} /></span>}
            <span className="text-sm sm:text-base font-semibold whitespace-nowrap" style={{ fontFamily: RAJ, color: "rgba(255,255,255,0.8)" }}>{txj("{0} años", rider.age)}</span>
          </div>
        </div>
      </div>
      {(statusStrip || injured) && (
        <div className="relative flex flex-wrap">
          {injured && (
            <div className="flex-1 min-w-[50%] px-4 py-1.5 text-xs font-semibold flex items-center justify-center gap-1.5" style={{ background: "rgba(214,69,69,0.22)", color: "#FF8A8A", borderTop: `1px solid ${COLORS.danger}66` }}>
              <AlertTriangle size={12} className="flex-shrink-0" />
              <span className="truncate">{txj("Lesión {0} ({1}) · {2} GP restante{3}{4}", rider.injury.severityLabel, rider.injury.name, rider.injury.gpRemaining, rider.injury.gpRemaining === 1 ? "" : "s", rider.injury.sidelined ? "" : tx(" · sigue compitiendo con el rendimiento mermado"))}</span>
            </div>
          )}
          {statusStrip && (
            <div className="flex-1 min-w-[50%] px-4 py-1.5 text-xs font-semibold text-center truncate" style={{ background: withAlpha(statusStrip.c, 0.18), color: statusStrip.c, borderTop: `1px solid ${withAlpha(statusStrip.c, 0.4)}` }}>{statusStrip.text}</div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <ProfileShell onClose={onClose} onTop={onTop} hero={hero} tabs={tabs} tab={profileTab} onTab={setProfileTab}>
        {profileTab === "datos" && (
          <>
            <HeadlineStats rider={rider} overall={overall} knowsPotential={knowsPotential} isOwnRider={isOwnRider} scoutReport={scoutReport} accent={accent} />
            <MoralePanel rider={rider} knowsMorale={knowsMorale} isOwnRider={isOwnRider} />
            {currentTeam && !isFreeAgent && !rider.retired && (
              <BikeConfidencePanel rider={rider} team={currentTeam} categoryKey={categoryKey ?? category} seasonNumber={seasonNumber} round={round} />
            )}
            <AttributesBlock rider={rider} accent={accent} />

            {rider.tags && rider.tags.length > 0 && (
              <div className="mt-4">
                {[["good", tx("Ventajas")], ["risk", tx("Riesgos")]].map(([group, title]) => {
                  const items = rider.tags.map((tag, i) => ({ tag, i })).filter(({ tag }) => ((tag.type === "mentalLimit" || tag.type === "glassBody") ? "risk" : "good") === group);
                  if (!items.length) return null;
                  const tagColor = group === "risk" ? COLORS.danger : accent;
                  return (
                    <div key={group} className="mb-2.5">
                      <SectionTitle color={group === "risk" ? COLORS.danger : COLORS.gold}>{title}</SectionTitle>
                      <div className="flex flex-wrap gap-1.5">
                        {items.map(({ tag, i }) => (
                          <button key={i} onClick={() => setExpandedTag(expandedTag === i ? null : i)}
                            className="text-xs px-2.5 py-1 rounded-full font-semibold transition-opacity"
                            style={{ background: expandedTag === i ? tagColor : `${tagColor}24`, border: `1px solid ${tagColor}`, color: expandedTag === i ? COLORS.bg : tagColor }}>
                            {tagLabel(tag, rider)}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {expandedTag !== null && rider.tags[expandedTag] && (
                  <div className="mt-2 rounded-md p-2.5 text-xs flex items-start gap-2" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}>
                    <Info size={13} style={{ color: (rider.tags[expandedTag].type === "mentalLimit" || rider.tags[expandedTag].type === "glassBody") ? COLORS.danger : accent, flexShrink: 0, marginTop: 1 }} />
                    {tagDescription(rider.tags[expandedTag])}
                  </div>
                )}
              </div>
            )}

          </>
        )}

        {profileTab === "contrato" && (
          <>
            {!isFreeAgent && currentTeam && (
              <button onClick={() => onOpenTeamProfile?.(currentTeam, categoryKey)}
                className="relative overflow-hidden w-full mb-3 text-left rounded-xl p-3 flex items-center gap-3 hover:brightness-110 transition"
                style={{ background: teamGradient(currentTeam.color || COLORS.gold, 0.9), border: `1px solid ${withAlpha(currentTeam.color || COLORS.gold, 0.4)}` }}>
                <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
                <TeamLogo team={currentTeam} size={48} className="relative" />
                <div className="relative min-w-0 flex-1">
                  <div className="text-lg font-bold uppercase italic truncate pr-1" style={{ fontFamily: "Rajdhani, sans-serif" }}>{tx(teamName)}</div>
                  <div className="text-xs" style={{ color: COLORS.muted }}>{[tx(currentTeam.tier), currentTeam.manufacturer].filter(Boolean).join(" · ")}</div>
                </div>
                <span className="relative text-xs font-semibold flex items-center flex-shrink-0" style={{ color: accent }}><span className="hidden sm:inline">{tx("Ver escudería")}</span><ChevronRight size={18} /></span>
              </button>
            )}

            <div className="grid grid-cols-3 gap-2 mb-4">
              <ContractTile label={tx("Contrato")} color={(rider.contractYears ?? 0) > 0 ? COLORS.text : COLORS.muted}
                value={(rider.contractYears ?? 0) > 0 ? tx("{0} año{1}", rider.contractYears, rider.contractYears === 1 ? "" : "s") : tx("Sin contrato")}
                sub={(rider.contractYears ?? 0) === 1 ? tx("Último año") : null} />
              <ContractTile label={tx("Salario/año")} value={compactMoney(rider.salary)} title={`€${(rider.salary || 0).toLocaleString()}`} />
              <ContractTile label={tx("Valor de mercado")} value={compactMoney(rider.marketValue)} title={`€${(rider.marketValue || 0).toLocaleString()}`} />
            </div>

            {isConfirmedForUs && signedNegotiation.status === "confirmed" && (
              <div className="mb-3 rounded-lg p-3 text-sm leading-snug" style={{ background: "rgba(63,145,66,0.12)", border: "1px solid #3F9142", color: "#3F9142" }}>{txj("Ha firmado por {0} para la próxima temporada.", playerTeam ? teamDisplayName(playerTeam) : tx("vuestro equipo"))}</div>
            )}
            {isConfirmedForUs && signedNegotiation.status === "applied" && (
              <div className="mb-3 rounded-lg p-3 text-sm leading-snug" style={{ background: "rgba(63,145,66,0.12)", border: "1px solid #3F9142", color: "#3F9142" }}>{tx("Renovación firmada — el contrato ya está actualizado.")}</div>
            )}
            {signedNegotiation && !isSignedWithPlayer && (
              <div className="mb-3 rounded-lg p-3 text-sm leading-snug" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}>
                {signedNegotiation.kind === "renewal"
                  ? gx(rider, "Este piloto ya ha renovado con {0} para la próxima temporada.", "Esta piloto ya ha renovado con {0} para la próxima temporada.", signedNegotiation.toTeamName)
                  : gx(rider, "Este piloto ya ha firmado con {0} para la próxima temporada.", "Esta piloto ya ha firmado con {0} para la próxima temporada.", signedNegotiation.toTeamName)}
                {canBreakPrecontract && (
                  <div className="mt-1.5" style={{ color: breakFee <= (budget ?? 0) ? "#D4A72C" : COLORS.danger }}>
                    {breakFee <= (budget ?? 0)
                      ? gxj(rider, "Puedes intentar ficharle igualmente: si prefiere vuestra oferta, pagaréis €{0} a {1} por romper el precontrato. Tendrá que ser una oferta claramente mejor.", "Puedes intentar ficharla igualmente: si prefiere vuestra oferta, pagaréis €{0} a {1} por romper el precontrato. Tendrá que ser una oferta claramente mejor.", breakFee.toLocaleString(), signedNegotiation.toTeamName)
                      : txj("Romper su precontrato costaría €{0}: no tenéis presupuesto.", breakFee.toLocaleString())}
                  </div>
                )}
              </div>
            )}
            {!signedNegotiation && rivalNegotiation && (
              <div className="mb-3 rounded-lg p-3 text-sm leading-snug" style={{ background: "rgba(224,142,69,0.12)", border: "1px solid #E08E45", color: "#E08E45" }}>{gxj(rider, "{0} también está negociando con este piloto ahora mismo. Si presentáis vuestra propia oferta, entráis en pugna directa por él — el piloto elegirá la que más le convenza, así que puede que no sea la vuestra.", "{0} también está negociando con esta piloto ahora mismo. Si presentáis vuestra propia oferta, entráis en pugna directa por ella — la piloto elegirá la que más le convenza, así que puede que no sea la vuestra.", rivalNegotiation.toTeamName)}</div>
            )}
            {existingNegotiation && !signedNegotiation && !isCounterOffer && (
              <div className="mb-3 rounded-lg p-3 text-sm leading-snug" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.muted }}>{tx("Negociación en curso — os avisaremos tras el próximo Gran Premio.")}</div>
            )}

            {isCounterOffer && (onAcceptCounterOffer || onModifyOffer || onWithdrawOffer) && (
              <div className="mb-3 rounded-lg p-3.5 text-sm space-y-2" style={{ background: COLORS.panel2, border: "1px solid #E08E45" }}>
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

            {!isOwnRider && (
              <div className="mb-4 rounded-xl p-3.5" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
                <SectionTitle>{tx("Informe de ojeo")}</SectionTitle>
                {scoutReport ? (
                  <ul className="text-sm space-y-1 mb-2.5" style={{ color: COLORS.text }}>
                    {scoutReport.assessment.map((h, i) => <li key={i}>{h}</li>)}
                  </ul>
                ) : (
                  <p className="text-sm mb-2.5 leading-snug" style={{ color: COLORS.muted }}>{gx(rider, "Sin ojear todavía. Puedes negociar con él igualmente; ojearle te da más información: su potencial, su moral y una cifra más precisa de lo que pide.", "Sin ojear todavía. Puedes negociar con ella igualmente; ojearla te da más información: su potencial, su moral y una cifra más precisa de lo que pide.")}</p>
                )}
                {activeScoutMission ? (
                  <div className="text-xs" style={{ color: accent }}>{activeScoutMission.scoutName
                    ? gxj(rider, "{0} le está ojeando: informe en {1} semana{2}.", "{0} la está ojeando: informe en {1} semana{2}.", activeScoutMission.scoutName, activeScoutMission.weeksRemaining, activeScoutMission.weeksRemaining === 1 ? "" : "s")
                    : txj("Ojeador en misión — informe en {0} semana{1}.", activeScoutMission.weeksRemaining, activeScoutMission.weeksRemaining === 1 ? "" : "s")}</div>
                ) : hasScoutStaff && !scoutToSend ? (
                  <div className="text-xs" style={{ color: COLORS.muted }}>{scoutsOf(playerTeam).length ? tx("Todos tus ojeadores están en misión. Espera a que alguno termine o cancela una misión en Escudería → Dirección deportiva.") : tx("No tienes ojeadores. Ficha alguno en Escudería → Dirección deportiva.")}</div>
                ) : (
                  <button disabled={!canScout} onClick={() => onSendScout(rider, categoryKey)}
                    className="text-sm font-semibold px-3.5 py-2 rounded-lg disabled:opacity-30"
                    style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}>
                    {scoutToSend
                      ? txj("Enviar a {0} ({1} · {2} sem){3}", scoutToSend.name, scoutRegionLabel(scoutToSend.region), scoutWeeksFor(scoutToSend, rider), scoutCost > 0 ? ` · €${scoutCost.toLocaleString()}` : "")
                      : txj("Enviar ojeador{0}", scoutCost > 0 ? ` (€${scoutCost.toLocaleString()})` : tx(" (gratis, misma categoría)"))}
                  </button>
                )}
              </div>
            )}

            {isOwnRider && rider.raiseRequest && !existingNegotiation && (
              <div className="mb-3 rounded-lg p-3 text-sm leading-snug" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.gold}`, color: COLORS.text }}>
                {txj("Pide renegociar su contrato: cobra €{0} y cree que vale al menos €{1}. Mientras no se lo mejores (renovándole), su moral irá a menos.", Math.round(rider.salary || 0).toLocaleString(), rider.raiseRequest.ask.toLocaleString())}
              </div>
            )}
            {renewalBlockedByAge && !rider.retiring && !existingNegotiation && !blocksNewOffer && onOpenNegotiation && (
              <div className="mb-3 rounded-lg p-3 text-sm leading-snug" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.muted }}>
                {gxj(rider, "No podéis renovarle: la temporada que viene supera la edad máxima de {0}.", "No podéis renovarla: la temporada que viene supera la edad máxima de {0}.", CATEGORY_DATA[category]?.label ?? category)}
              </div>
            )}
            {!renewalBlockedByAge && renewalBlockedBySeats && !rider.retiring && !existingNegotiation && !blocksNewOffer && onOpenNegotiation && (
              <div className="mb-3 rounded-lg p-3 text-sm leading-snug" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.muted }}>
                {gx(rider, "No podéis renovarle: ya tenéis todas las plazas cubiertas para la próxima temporada.", "No podéis renovarla: ya tenéis todas las plazas cubiertas para la próxima temporada.")}
              </div>
            )}
            {!isOwnRider && !offerEligible && !existingNegotiation && !blocksNewOffer && !canStartNewOffer && onOpenNegotiation && isFreeAgentEligibleForCategory(rider, category) && (
              <div className="mb-3 rounded-lg p-3 text-sm leading-snug" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.muted }}>
                {tx("No tenéis plaza libre para la próxima temporada: todos vuestros pilotos tienen contrato o están renovando. Si uno acaba contrato y no le renováis, su plaza queda libre; también podéis designarle para quedar libre.")}
              </div>
            )}
            {offerEligible && !existingNegotiation && onOpenNegotiation && (
              <button onClick={() => onOpenNegotiation(rider, categoryKey)}
                className="w-full mb-3 py-3 rounded-xl text-base font-bold text-white transition hover:brightness-110 active:scale-[0.99]"
                style={{ background: "#3F9142", fontFamily: "Rajdhani, sans-serif" }}>
                {canBreakPrecontract ? gxj(rider, "Intentar ficharle (ruptura: €{0})", "Intentar ficharla (ruptura: €{0})", breakFee.toLocaleString()) : isOwnRider ? tx("Negociar renovación") : tx("Negociar su fichaje")}
              </button>
            )}

            {signEligible && onSignFreeAgent && (
              <button onClick={() => onSignFreeAgent(rider)} disabled={signCost > budget}
                className="w-full mb-3 py-3 rounded-xl text-base font-bold disabled:opacity-40"
                style={{ background: accent, color: "#12151A", fontFamily: "Rajdhani, sans-serif" }}>{txj("Fichar por {0} — €{1}", teamDisplayName(playerTeam), signCost.toLocaleString())}</button>
            )}

            {isOwnRider && rider.retiring && (
              <div className="mb-3 rounded-lg p-3 text-sm leading-snug" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.muted }}>
                {tx("Se retira al acabar la temporada. Su plaza queda libre para el año que viene.")}
              </div>
            )}
            {isOwnRider && onMarkReleaseAtSeasonEnd && rider.releasedAtSeasonEnd && (
              <div className="mb-3 rounded-lg p-3 text-sm" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.muted }}>
                <div className="flex items-center justify-between gap-2">
                  <span>{tx("Dejará el equipo al finalizar la temporada.")}</span>
                  <button onClick={() => onMarkReleaseAtSeasonEnd(rider.id, false)} disabled={rosterPlanningLocked}
                    className="font-semibold flex-shrink-0 disabled:opacity-40 disabled:cursor-not-allowed" style={{ color: rosterPlanningLocked ? COLORS.muted : accent }}>{tx("Deshacer")}</button>
                </div>
                {rosterPlanningLocked && (
                  <div className="mt-1.5 text-xs">{isOwnTestRider ? tx("No es posible deshacer esta acción porque ya habéis fichado a otro piloto probador.") : tx("No es posible deshacer esta acción porque la plantilla de la próxima temporada ya está completa.")}</div>
                )}
              </div>
            )}

            {isOwnRider && (onMarkReleaseAtSeasonEnd || onFireRider) && !confirmFire && (
              <div className="flex gap-2 mb-3">
                {onMarkReleaseAtSeasonEnd && !rider.releasedAtSeasonEnd && !rider.retiring && (
                  <SecondaryAction color={COLORS.ice} onClick={() => onMarkReleaseAtSeasonEnd(rider.id, true)} disabled={releaseCost > budget}
                    label={tx("Dejar libre a final de año")} sub={releaseCost > 0 ? txj("Coste: €{0}", releaseCost.toLocaleString()) : tx("Sin coste")} />
                )}
                {onFireRider && !rider.onLoan && (
                  <SecondaryAction color={COLORS.danger} onClick={() => setConfirmFire(true)} disabled={fireCost > budget}
                    label={tx("Despedir ahora")} sub={txj("Coste: €{0}", fireCost.toLocaleString())} />
                )}
              </div>
            )}

            {isOwnRider && onFireRider && confirmFire && (
              <div className="mb-3 rounded-lg p-3.5 text-sm" style={{ background: "rgba(214,69,69,0.12)", border: `1px solid ${COLORS.danger}` }}>
                <p className="mb-2.5 leading-snug" style={{ color: COLORS.text }}>{txj("¿Rescindir el contrato de {0}? Abandonará la escudería de inmediato y pasará al mercado de pilotos libres. El coste de la rescisión (€{1}) se descontará del presupuesto ahora mismo.", rider.name, fireCost.toLocaleString())}</p>
                <div className="flex gap-2">
                  <button onClick={() => onFireRider(rider.id)} disabled={fireCost > budget}
                    className="flex-1 py-2 rounded-lg font-semibold disabled:opacity-40"
                    style={{ background: COLORS.danger, color: "#fff" }}>{tx("Confirmar despido")}</button>
                  <button onClick={() => setConfirmFire(false)} className="flex-1 py-2 rounded-lg" style={{ background: COLORS.panel2, color: COLORS.muted }}>{tx("Cancelar")}</button>
                </div>
              </div>
            )}
          </>
        )}

        {profileTab === "trayectoria" && (() => {
          const cats = CATEGORY_ORDER.filter((ck) => (rider.careerRaces?.[ck] || 0) > 0);
          const sum = (obj) => CATEGORY_ORDER.reduce((acc, ck) => acc + (obj?.[ck] || 0), 0);
          // Títulos: los de la partida y los reales en campeonatos del Mundial o de los que hay en el juego
          const titles = (rider.history || []).filter((h) => h.badge === "campeon" && h.role !== "probador").length
            + realEntries.filter((h) => h.position === 1 && (CATEGORY_DATA[h.category] || REAL_WORLD_TITLES.has(h.category))).length;
          return (
            <>
              <div className="grid grid-cols-4 gap-2 mb-5">
                <ContractTile label={tx("Carreras")} value={sum(rider.careerRaces)} />
                <ContractTile label={tx("Podios")} value={sum(rider.careerPodiums)} />
                <ContractTile label={tx("Victorias")} value={sum(rider.careerWins)} color={sum(rider.careerWins) > 0 ? COLORS.gold : undefined} />
                <ContractTile label={tx("Títulos")} value={titles} color={titles > 0 ? COLORS.gold : undefined} />
              </div>

              <SectionTitle>{tx("Por categoría")}</SectionTitle>
              {cats.length === 0 ? (
                <p className="text-sm mb-5" style={{ color: COLORS.muted }}>{realEntries.length ? tx("Todavía no ha corrido ninguna carrera en la partida.") : tx("Todavía no ha corrido ninguna carrera.")}</p>
              ) : (
                <div className="rounded-xl overflow-hidden mb-5" style={{ border: `1px solid ${COLORS.rule}` }}>
                  <div className="flex items-center px-3.5 py-2 text-xs" style={{ color: COLORS.muted, background: "rgba(255,255,255,0.02)" }}>
                    <span className="flex-1" />
                    <span className="w-16 text-center">{tx("Carreras")}</span>
                    <span className="w-16 text-center">{tx("Podios")}</span>
                    <span className="w-16 text-center">{tx("Victorias")}</span>
                  </div>
                  {cats.map((ck) => {
                    const wins = rider.careerWins?.[ck] || 0;
                    const sprintPod = ck === "motogp" ? (rider.careerSprintPodiums?.motogp || 0) : 0;
                    const sprintWins = ck === "motogp" ? (rider.careerSprintWins?.motogp || 0) : 0;
                    return (
                      <div key={ck} className="px-3.5 py-2.5" style={{ borderTop: `1px solid ${COLORS.rule}`, background: `linear-gradient(115deg, ${withAlpha(COLORS.gold, 0.06)}, ${COLORS.panel2} 45%)` }}>
                        <div className="flex items-center">
                          <span className="flex-1 min-w-0 flex items-center">
                            <ChampionshipLogo categoryKey={ck} area={narrow ? 1100 : 1500} maxHeight={30} maxWidth={narrow ? 100 : 140} />
                          </span>
                          <TrajectoryNum value={rider.careerRaces?.[ck] || 0} />
                          <TrajectoryNum value={rider.careerPodiums?.[ck] || 0} />
                          <TrajectoryNum value={wins} color={wins > 0 ? COLORS.gold : undefined} />
                        </div>
                        {(sprintPod > 0 || sprintWins > 0) && (
                          <div className="flex items-center text-xs mt-0.5" style={{ color: COLORS.muted }}>
                            <span className="flex-1">{tx("Sprints")}</span>
                            <span className="w-16" />
                            <span className="w-16 text-center">{sprintPod}</span>
                            <span className="w-16 text-center" style={{ color: sprintWins > 0 ? COLORS.gold : undefined }}>{sprintWins}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <SectionTitle>{tx("Temporadas")}</SectionTitle>
              {history.length === 0 && <p className="text-sm" style={{ color: COLORS.muted }}>{tx("Aún no ha completado ninguna temporada.")}</p>}
              {history.length > 0 && (() => {
                // Memoria compacta: una línea por temporada y campeonato; el año solo en la primera de cada año
                const yearOf = (h) => (h.real ? h.year : seasonYear(h.season));
                const catW = narrow ? 58 : 76;
                const yearW = narrow ? 30 : 34;
                // La columna de puntos solo si hay temporadas de la partida (las reales no traen puntos)
                const ptsW = history.some((h) => !h.real) ? (narrow ? 30 : 44) : 0;
                const head = { color: COLORS.muted, fontFamily: RAJ, fontSize: 10, letterSpacing: "0.08em" };
                return (
                  <div className="rounded-lg overflow-hidden" style={{ border: `1px solid ${COLORS.rule}`, background: COLORS.panel2 }}>
                    <div className="flex items-center gap-2 px-2.5 py-1 uppercase font-semibold" style={{ ...head, background: "rgba(255,255,255,0.03)" }}>
                      <span className="flex-shrink-0" style={{ width: yearW }}>{tx("Año")}</span>
                      <span className="flex-shrink-0" style={{ width: catW }}>{narrow ? tx("Camp.") : tx("Campeonato")}</span>
                      <span className="flex-1 min-w-0">{tx("Equipo")}</span>
                      {ptsW > 0 && <span className="flex-shrink-0 text-right" style={{ width: ptsW }}>{tx("Pts")}</span>}
                      <span className="flex-shrink-0 text-right" style={{ width: 40 }}>{tx("Pos.")}</span>
                      <span className="flex-shrink-0" style={{ width: 12 }} />
                    </div>
                    {history.map((h, i) => {
                      const emoji = badgeEmoji(h.badge);
                      const tester = h.role === "probador";
                      const y = yearOf(h);
                      const newYear = i === 0 || yearOf(history[i - 1]) !== y;
                      const pos = h.real
                        ? (typeof h.position === "number" ? ordinal(h.position) : h.position === "NC" ? tx("NC") : h.position === "Cancelado" ? tx("Canc.") : "—")
                        : tester ? "" : h.position ? ordinal(h.position) : "—";
                      const pts = h.real ? "" : h.points ?? 0;
                      const note = [tester && txj("{0} · {1} carrera{2}", gx(rider, "Piloto probador", "Piloto probadora"), h.races ?? 0, (h.races ?? 0) === 1 ? "" : "s"), h.loan && gx(rider, "Cedido", "Cedida"), h.live && tx("En curso")].filter(Boolean).join(" · ");
                      // Solo las temporadas jugadas (con resultados guardados) se despliegan
                      const canOpen = !h.real && !!h.log;
                      const isOpen = canOpen && openSeason === i;
                      return (
                        <div key={i} style={{ borderTop: `1px solid ${newYear ? COLORS.rule : "rgba(255,255,255,0.03)"}` }}>
                        <div className={`flex items-center gap-2 px-2.5 ${canOpen ? "cursor-pointer hover:brightness-125" : ""}`}
                          role={canOpen ? "button" : undefined} tabIndex={canOpen ? 0 : undefined} aria-expanded={canOpen ? isOpen : undefined}
                          onClick={canOpen ? () => setOpenSeason(isOpen ? null : i) : undefined}
                          onKeyDown={canOpen ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpenSeason(isOpen ? null : i); } } : undefined}
                          style={{ minHeight: 30, background: isOpen ? withAlpha(COLORS.gold, 0.12) : h.badge ? withAlpha(COLORS.gold, 0.08) : undefined }}>
                          <span className="flex-shrink-0 font-bold italic tabular-nums" style={{ width: yearW, fontFamily: RAJ, fontSize: 13, color: COLORS.muted }}>{newYear ? y : ""}</span>
                          <span className="flex-shrink-0 flex items-center overflow-hidden" style={{ width: catW }}>
                            {CATEGORY_DATA[h.category] ? (
                              <ChampionshipLogo categoryKey={h.category} area={narrow ? 380 : 460} maxHeight={13} maxWidth={catW - 4} />
                            ) : (
                              <span className="font-bold uppercase italic line-clamp-2 break-words" title={tx(h.category)} style={{ fontFamily: RAJ, fontSize: 9.5, lineHeight: 1.05, color: COLORS.text, letterSpacing: "0.02em" }}>{tx(REAL_CHAMP_SHORT[h.category] || h.category)}</span>
                            )}
                          </span>
                          <span className="flex-1 min-w-0 truncate text-[12.5px]" style={{ color: h.teamName ? COLORS.text : COLORS.muted }}>
                            {h.loan && <ArrowLeftRight size={11} className="inline mr-1 -mt-0.5" style={{ color: COLORS.gold }} aria-label={gx(rider, "Cedido", "Cedida")} />}
                            {h.teamName ? tx(h.teamName) : "—"}
                            {note && <span className="text-[11px]" style={{ color: COLORS.muted }}> · {note}</span>}
                          </span>
                          {ptsW > 0 && <span className="flex-shrink-0 text-right tabular-nums text-[11px]" style={{ width: ptsW, color: COLORS.muted }}>{pts}</span>}
                          <span className="flex-shrink-0 flex items-center justify-end gap-1 font-bold tabular-nums" style={{ width: 40, fontFamily: RAJ, fontSize: 13.5, color: h.badge ? COLORS.gold : h.real && h.position == null ? COLORS.muted : COLORS.text }}>
                            {emoji && <span className="leading-none" style={{ fontSize: 11 }}>{emoji}</span>}{pos}
                          </span>
                          <span className="flex-shrink-0 flex items-center justify-center" style={{ width: 12 }}>
                            {canOpen && <ChevronDown size={12} className="transition-transform" style={{ color: isOpen ? COLORS.gold : COLORS.muted, transform: isOpen ? "rotate(180deg)" : "none" }} />}
                          </span>
                        </div>
                        {isOpen && <SeasonResultsPanel entry={h} />}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </>
          );
        })()}

        {profileTab === "personal" && (
          <>
            {rider.personality && (
              <div className="mb-5 flex items-center gap-3 rounded-lg px-3 py-2.5" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
                <span className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: COLORS.muted, fontFamily: RAJ }}>{tx("Carácter")}</span>
                <span className="text-base font-bold uppercase italic pr-1" style={{ fontFamily: RAJ, color: COLORS.text }}>{personalityLabel(rider)}</span>
              </div>
            )}
            {rider.expectation ? (
              <>
                <SectionTitle>{tx("Temporada")}</SectionTitle>
                <ObjectiveRow rider={rider} standings={standings} />
              </>
            ) : (
              <p className="text-sm mb-5" style={{ color: COLORS.muted }}>{rider.retired ? gx(rider, "Ya no compite: está retirado.", "Ya no compite: está retirada.") : tx("Sin objetivo marcado para esta temporada.")}</p>
            )}
            <FormStrip rider={rider} />
            {isOwnRider && onTalkToRider && <TalkPanel rider={rider} season={seasonNumber} round={round} accent={accent} onTalk={(k) => onTalkToRider(rider.id, k)} />}
          </>
        )}

    </ProfileShell>
  );
}

/** Campeonatos reales sin categoría en el juego cuyo título cuenta en el palmarés (del Mundial). */
const REAL_WORLD_TITLES = new Set(["Mundial de 125 cc", "Mundial de 250 cc", "MotoE", "Mundial de Resistencia (EWC)", "WorldSSP300"]);

/** Cifra grande centrada con su etiqueta debajo (Contrato y Trayectoria). */
export function ContractTile({ label, value, sub, color, title }) {
  return (
    <div className="relative overflow-hidden rounded-xl px-2 py-3 text-center min-w-0" title={title}
      style={{ background: `linear-gradient(115deg, rgba(255,255,255,0.05), ${COLORS.panel2} 60%)`, border: `1px solid ${COLORS.rule}`, boxShadow: `inset 0 -2px 0 ${color && color !== COLORS.text ? color : COLORS.rule}` }}>
      <div className="text-2xl sm:text-3xl font-bold italic leading-none truncate px-1" style={{ fontFamily: "Rajdhani, sans-serif", color: color || COLORS.text }}>{value}</div>
      <div className="text-[11px] mt-1.5 leading-tight uppercase tracking-wider font-semibold" style={{ color: COLORS.muted, fontFamily: "Rajdhani, sans-serif" }}>{label}</div>
      {sub && <div className="text-[11px] mt-0.5 font-semibold" style={{ color: "#E08E45" }}>{sub}</div>}
    </div>
  );
}

function TrajectoryNum({ value, color }) {
  return <span className="w-16 text-center text-lg font-bold leading-none" style={{ fontFamily: "Rajdhani, sans-serif", color: color || (value > 0 ? COLORS.text : COLORS.muted) }}>{value}</span>;
}

/** Acción secundaria de contrato: con borde de color, nombre y coste. */
export function SecondaryAction({ color, onClick, disabled, label, sub }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className="flex-1 min-w-0 rounded-xl px-3 py-2.5 text-left transition hover:brightness-125 disabled:opacity-40"
      style={{ background: `${color}14`, border: `1px solid ${color}80` }}>
      <div className="text-sm font-bold" style={{ color, fontFamily: "Rajdhani, sans-serif" }}>{label}</div>
      <div className="text-xs mt-0.5" style={{ color: COLORS.muted }}>{sub}</div>
    </button>
  );
}

/** 1250000 → €1,25M · 850000 → €850K */
export function compactMoney(v) {
  const n = Math.round(v || 0);
  if (n >= 1e6) return `€${(n / 1e6).toLocaleString(undefined, { maximumFractionDigits: 2 })}M`;
  if (n >= 1e3) return `€${Math.round(n / 1e3)}K`;
  return `€${n}`;
}

/* ---------------------------------------------------------------------- */
/* Main App                                                                */
/* ---------------------------------------------------------------------- */
/* Merges new notification items into the existing per-category histories
   (newest first, capped at 50 each). Pure function so it can be used both
   from the pushNotifications wrapper and directly inside a setGame
   functional update (e.g. runRace, which needs to commit everything in a
   single state update). */

