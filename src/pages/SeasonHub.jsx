import { useState } from "react";
import { AlertTriangle, Bell, ChevronDown, ChevronRight, ChevronUp, Flag, LogOut, Save, Star, Wallet, Wrench, Gauge } from "lucide-react";
import { clamp } from "../utils/random.js";
import { BottomNavBar } from "../components/BottomNavBar.jsx";
import { PlayerCareerPanel } from "../components/PlayerCareerPanel.jsx";
import { ManagerProfilePanel } from "../components/ManagerProfileCard.jsx";
import { CareerBoardPanel, CareerHistoryPanel } from "../components/CareerBoardPanel.jsx";
import { LanguageSelector } from "../components/LanguageSelector.jsx";
import { HallOfFamePanel } from "../components/HallOfFamePanel.jsx";
import { CalendarPanel, CircuitInfoPanel } from "../components/CircuitInfo.jsx";
import { BikeHero } from "../components/BikeHero.jsx";
import { ManufacturerLogo } from "../components/ManufacturerLogo.jsx";
import { brandHasRecentExperience } from "../utils/manufacturerEntries.js";
import { bikeAvg } from "../utils/bikeDevelopment.js";
import { isRestrictedMotoGpSatellite } from "../data/motogpBikeTiers.js";
import { MyRidersPanel } from "../components/MyRidersPanel.jsx";
import { RumorsPanel, OffersPanel } from "../components/MarketPanels.jsx";
import { NextSeasonGrid } from "../components/NextSeasonGrid.jsx";
import { FactoryPanel } from "../components/FactoryPanel.jsx";
import { teamDisplayName } from "../utils/teamNaming.js";
import { StaffPanel } from "../components/StaffPanel.jsx";
import { SportingDirectorPanel } from "../components/SportingDirectorPanel.jsx";
import { SponsorsPanel } from "../components/SponsorsPanel.jsx";
import { EconomyPanel } from "../components/EconomyPanel.jsx";
import { AdvancedFreeAgentSearch, FreeAgentsPanel } from "../components/RiderMarket.jsx";
import { DetailedStandingsPanel, SeasonArchivePanel, StandingsPanel } from "../components/Standings.jsx";
import { TeamLogo } from "../components/TeamLogo.jsx";
import { ChampionshipLogo } from "../components/ChampionshipLogo.jsx";
import { RAJ, SCANLINES, SlantTag, teamGradient, withAlpha } from "../components/Broadcast.jsx";
import { useNarrow } from "../components/ProfileShell.jsx";
import { textOnColor } from "../components/Broadcast.jsx";
import { CircuitHero } from "../components/CircuitHero.jsx";
import { Panel, PriorityAlertBanner } from "../components/UIPrimitives.jsx";
import { WarehousePanel } from "../components/WarehousePanel.jsx";
import { CATEGORY_DATA } from "../data/categories.js";
import { PRESTIGE_SCALE_MAX } from "../data/categoryPrestigeConfig.js";
import { CIRCUITS, CIRCUIT_PROFILES, dateForRound } from "../data/circuits.js";
import { circuitAssetFor, circuitNameFor, circuitProfileFor, dateForCategoryWeek, isCategoryRaceWeek, isSideCalendarCategory, raceMainRoundsFor, seasonRoundCountFor } from "../data/categoryCalendar.js";
import { COLORS } from "../data/colors.js";
import { WAREHOUSE_LABELS, WAREHOUSE_PARTS } from "../data/warehouseParts.js";
import { lapRecordFor, raceLineup } from "../utils/raceSimulation.js";
import { buildPriorityAlerts } from "../utils/priorityAlerts.js";
import { overallRating } from "../utils/riders.js";
import { initWarehouse } from "../utils/warehouseEngine.js";
import { tx, txj } from "../i18n/index.js";

export function SeasonScreen({ initialTab, onChangeLanguage, playerTeam, rivalTeams, otherCategories, category, round, seasonNumber, budget, riderStandings, teamStandings, riderWins, riderPodiums, startProject, runRace, onStartQualifying, saving, scale, openProfile, findRiderInCategory, notifCount, onOpenNotifications, freeAgents, onOpenSaveModal, onExitGame, onStartWarehouseProduction, onStartUrgentWarehouseProduction, onOpenTeamProfile, onStartFactoryUpgrade, onStartStaffUpgrade, onStartFactoryDowngrade, onStartStaffDowngrade, staffOffers, staffMarket, onHireStaff, onFireStaff, onRenewStaff, onRenewAllStaff, onRespondStaffOffer, onStartSportingDirectorUpgrade, onCancelScout, onChooseSponsorOffer, onSearchSponsor, onCancelSearchSponsor, onCancelSponsorContract, lastEconomySummary, seasonEconomyTotals, economyLog, gpHistory, marketRumors, marketNegotiations, onRespondToIncomingOffer, onOpenNegotiation, onOpenRiderProfileById, onOpenTeamProfileById, onOpenManufacturerProfile, manufacturerPreviousBikes, motogpSeatTiers, onContactManufacturer, onOpenPackageReview, seasonArchive, brandOffer = null, onRespondBrandOffer, satelliteOffers = [], onAcceptSatelliteOffer, onDeclineSatelliteOffers, manager = null, careerBoard = null, marketCallUps = [] }) {
  const accent = playerTeam.color;
  const narrow = useNarrow();
  // Lifted out of EconomyPanel itself so the "Presupuesto" tap target
  // in the Escudería summary card (below) can open it directly —
  // see EconomyPanel.jsx's own comment on why it now accepts this as
  // an optional controlled prop instead of managing it entirely
  // internally.
  const [economyExpanded, setEconomyExpanded] = useState(false);
  // Same lifted-state pattern, for "Patrocinadores" — this one also
  // needs a tab switch first, since (unlike Economía) it only exists
  // on the Escudería tab, while "Mi moto" itself renders on both
  // Inicio and Escudería.
  const [sponsorsExpanded, setSponsorsExpanded] = useState(false);
  const [warehouseExpanded, setWarehouseExpanded] = useState(false);
  const [staffExpanded, setStaffExpanded] = useState(false);
  const [sportingExpanded, setSportingExpanded] = useState(false);
  const openSponsorsPanel = () => {
    setSeasonTab("escuderia");
    setSponsorsExpanded(true);
    // The Escudería tab's content (and the sponsors-panel element
    // itself) doesn't exist in the DOM until after this render commits
    // — queue the scroll for right after, rather than looking for an
    // element that isn't there yet.
    setTimeout(() => document.getElementById("sponsors-panel")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  };
  const isSbkCalendarCategory = isSideCalendarCategory(category);
  // WorldWCR races on a narrower 6-round subset of Superbikes' own
  // 12-round calendar (see data/wcrCalendar.js) — everywhere below that
  // needs "is this category's race week" or "which main-calendar rounds
  // does it actually race on" picks the right check/array for whichever
  // of the four SBK-family categories is being played, instead of
  // assuming all four share Superbikes' own weeks exactly like
  // Supersport and Sportbike do.
  const isRaceWeekNow = isCategoryRaceWeek(category, round);
  const raceMainRounds = raceMainRoundsFor(category);
  const isRestWeek = isSbkCalendarCategory && !isRaceWeekNow;
  // On a rest week there's no round of THIS category this exact week,
  // but the player still benefits from seeing where their NEXT round
  // actually is, rather than whatever GP happens to be running
  // elsewhere that week — that circuit has nothing to do with their
  // own calendar.
  const nextSuperbikesMainRound = isRestWeek ? raceMainRounds.find((r) => r > round) : null;
  const superbikesRoundForDisplay = isRestWeek ? nextSuperbikesMainRound : round;
  // "Today", for a turn-based game with no real-world clock, is simply
  // the date of the last round THIS category actually raced — for the
  // main ladder that's always round-1 (every one of its 22 rounds is a
  // real GP, no gaps of its own); for Superbikes/Supersport/Sportbike/
  // WorldWCR it's the largest of their own shared rounds still behind
  // the current one, since they skip weeks the main ladder doesn't.
  // Season opener (nothing raced yet) has no such reference, so the
  // countdown is simply omitted rather than measuring against a made-up
  // date.
  const lastRaceMainRound = isSbkCalendarCategory
    ? [...raceMainRounds].reverse().find((r) => r < round) ?? null
    : (round > 0 ? round - 1 : null);
  const daysUntilNextRace = lastRaceMainRound != null && superbikesRoundForDisplay != null
    ? Math.round((dateForCategoryWeek(category, superbikesRoundForDisplay, seasonNumber) - dateForCategoryWeek(category, lastRaceMainRound, seasonNumber)) / (1000 * 60 * 60 * 24))
    : null;
  const circuit = isSbkCalendarCategory
    ? (superbikesRoundForDisplay != null ? circuitNameFor(category, superbikesRoundForDisplay) : null)
    : CIRCUITS[round];
  const circuitProfile = isSbkCalendarCategory
    ? (superbikesRoundForDisplay != null ? circuitProfileFor(category, superbikesRoundForDisplay) : CIRCUIT_PROFILES[round])
    : CIRCUIT_PROFILES[round];
  const circuitAsset = circuitAssetFor(category, superbikesRoundForDisplay ?? round);
  const [seasonTab, setSeasonTab] = useState(initialTab || "inicio");
  const ridersNeeded = raceLineup(playerTeam).length || 1;
  const warehouse = playerTeam.warehouse || initWarehouse();
  const lowStockParts = WAREHOUSE_PARTS.filter((p) => warehouse[p].stock <= 2);
  const missingParts = isRestWeek ? [] : WAREHOUSE_PARTS.filter((p) => warehouse[p].stock < ridersNeeded);
  const canRace = missingParts.length === 0;
  const priorityAlerts = buildPriorityAlerts({
    playerTeam, marketNegotiations, staffOffers, brandOffer, satelliteOfferCount: satelliteOffers.length,
    lowStockLabel: lowStockParts.length ? lowStockParts.map((p) => WAREHOUSE_LABELS[p].toLowerCase()).join(", ") : null,
  });
  // Same target → tab mapping handleAlertClick already uses below — the
  // bottom nav's "something needs attention here" dot is just that same
  // routing, read the other way around. Nothing new to track: it
  // disappears on its own the moment the underlying alert does (package
  // reviewed, contract renewed, offer decided...), same as the alerts
  // themselves already do.
  const navBadgeTabs = [...new Set(priorityAlerts.map((a) => (a.target === "warehouse" || a.target === "package" || a.target === "staff" || a.target === "sporting" || a.target === "brand" ? "escuderia" : "pilotos")))];
  // El aviso de "contrato por vencer" vive ahora en Pilotos, justo
  // encima de Mis pilotos — es la pantalla a la que ya te llevaba al
  // tocarlo, así que directamente se muestra ahí en vez de en Inicio.
  const rosterAlerts = priorityAlerts.filter((a) => a.target === "roster");
  const inicioAlerts = priorityAlerts.filter((a) => a.target !== "roster");

  function handleAlertClick(alert) {
    if (alert.target === "package") {
      onOpenPackageReview?.(alert.packageId);
      return;
    }
    const targetTab = alert.target === "warehouse" || alert.target === "staff" || alert.target === "sporting" || alert.target === "brand" ? "escuderia" : "pilotos";
    setSeasonTab(targetTab);
    if (alert.target === "warehouse") setWarehouseExpanded(true);
    if (alert.target === "staff") setStaffExpanded(true);
    if (alert.target === "sporting") setSportingExpanded(true);
    const scrollId = alert.target === "roster" ? "pilotos-mis-pilotos" : alert.target === "offers" ? "pilotos-ofertas" : alert.target === "warehouse" ? "warehouse-panel" : alert.target === "staff" ? "staff-panel" : alert.target === "sporting" ? "sporting-panel" : alert.target === "brand" ? (document.getElementById("brand-offer") ? "brand-offer" : "satellite-offers") : null;
    if (scrollId) {
      setTimeout(() => document.getElementById(scrollId)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    }
  }

  // Small render helpers for the notification bell, budget display and
  // Simular GP button — defined once here and reused as-is in both the
  // desktop/tablet layout (unchanged) and the new mobile-only compact
  // row below, so there's a single source of truth for each rather than
  // two independently-maintained copies.
  const renderBell = () => (
    <button onClick={onOpenNotifications} className="relative flex items-center justify-center rounded-full flex-shrink-0" style={{ width: 40, height: 40, background: COLORS.panel, border: `1px solid ${COLORS.rule}` }}>
      <Bell size={18} style={{ color: COLORS.text }} />
      {notifCount > 0 && (
        <span className="absolute -top-1 -right-1 flex items-center justify-center rounded-full text-[10px] font-bold" style={{ minWidth: 16, height: 16, padding: "0 3px", background: COLORS.gold, color: "#12151A" }}>
          {notifCount > 99 ? "99+" : notifCount}
        </span>
      )}
    </button>
  );
  const renderBudget = (compact) => (
    <div className={compact ? "text-center" : "text-right"}>
      <div className="text-[10px] uppercase tracking-[0.2em] font-semibold" style={{ color: "rgba(255,255,255,0.6)", fontFamily: RAJ }}>{tx("Presupuesto")}</div>
      <div className={`${compact ? "text-base" : "text-xl sm:text-2xl"} font-bold italic leading-none mt-0.5 pr-0.5`} style={{ fontFamily: RAJ, color: budget < 0 ? COLORS.danger : COLORS.text }}>€{Math.round(budget).toLocaleString()}</div>
    </div>
  );
  // Dos formas de afrontar cada GP: simularlo directamente (como
  // siempre) o gestionarlo, eligiendo los neumáticos antes de cada carrera.
  const renderSimularButton = (fullWidth) => (
    <div className={`flex items-stretch gap-2 flex-shrink-0 ${fullWidth ? "w-full" : ""}`}>
      {!isRestWeek && (
        <button onClick={() => onStartQualifying(true)} disabled={!canRace}
          title={tx("Elige la estrategia de neumáticos antes de cada carrera")}
          className={`py-2.5 px-3 sm:px-4 text-sm sm:text-base rounded-md font-bold uppercase italic sm:tracking-wide whitespace-nowrap flex min-w-0 items-center justify-center gap-2 disabled:opacity-40 hover:brightness-125 transition ${fullWidth ? "flex-1" : ""}`}
          style={{ background: "rgba(11,13,17,0.6)", color: COLORS.text, border: `1.5px solid ${accent}`, fontFamily: "Rajdhani, sans-serif" }}>
          <Gauge size={18} style={{ color: accent }} /> {tx("Gestionar GP")}
        </button>
      )}
      <button onClick={() => onStartQualifying(false)} disabled={!canRace}
        className={`py-2.5 px-3 sm:px-5 text-sm sm:text-base rounded-md font-bold uppercase italic sm:tracking-wide whitespace-nowrap flex min-w-0 items-center justify-center gap-2 disabled:opacity-40 hover:brightness-110 transition ${fullWidth ? "flex-1" : ""}`}
        style={{ background: `linear-gradient(115deg, ${accent}, ${withAlpha(accent, 0.8)})`, color: textOnColor(accent), fontFamily: "Rajdhani, sans-serif", boxShadow: "0 4px 12px rgba(0,0,0,0.35)" }}>
        <Flag size={18} /> {isRestWeek ? tx("Semana sin GP — Continuar") : tx("Simular GP")}
      </button>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6" style={{ paddingBottom: 96 }}>
      {seasonTab === "inicio" ? (
        <>
          {/* Staggered entrance — same pattern as MainMenu/TeamPickCard
              (fade + slide up, each block a little later than the last).
              CircuitHero goes last on purpose: its background photo is
              the slowest thing on this screen to actually finish
              loading, so giving it the longest delay means it's already
              had time to load underneath by the time its own fade-in
              plays, instead of popping in abruptly mid-animation. */}
          <style>{`
            @keyframes seasonHubIn {
              from { opacity: 0; transform: translateY(14px); }
              to { opacity: 1; transform: translateY(0); }
            }
          `}</style>
          {/* Cabecera del equipo: rótulo de retransmisión con su color */}
          <div className="relative overflow-hidden rounded-2xl mb-3" style={{ background: teamGradient(accent, 1.2), border: `1px solid ${withAlpha(accent, 0.45)}`, boxShadow: "0 10px 28px rgba(0,0,0,0.4)", animation: "seasonHubIn 0.45s ease-out both" }}>
            <div className="absolute inset-0" style={{ background: SCANLINES }} />
            <div className="absolute -right-10 top-1/2 -translate-y-1/2 pointer-events-none" style={{ opacity: 0.1 }}>
              <TeamLogo team={playerTeam} size={narrow ? 170 : 250} />
            </div>
            <div className="relative flex items-center gap-3 sm:gap-5 px-3.5 sm:px-6 py-3.5 sm:py-5">
              <div className="flex-shrink-0" style={{ filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.5))" }}>
                <TeamLogo team={playerTeam} size={narrow ? 56 : 88} />
              </div>
              <div className="min-w-0 flex-1">
                <SlantTag color={withAlpha(accent, 0.9)} textColor="#fff">{narrow ? txj("T{0} · Ronda {1}/{2}", seasonNumber, round + 1, CIRCUITS.length) : txj("Temporada {0} · Ronda {1} / {2}", seasonNumber, round + 1, CIRCUITS.length)}</SlantTag>
                <h2 className="mt-1.5 text-[21px] sm:text-[34px] font-bold uppercase italic leading-[1] tracking-tight line-clamp-2 break-words pr-2" style={{ fontFamily: RAJ }}>{teamDisplayName(playerTeam)}</h2>
                {narrow && (
                  <div className="mt-1.5 flex items-baseline gap-1.5">
                    <span className="text-[9px] uppercase tracking-[0.18em] font-semibold" style={{ color: "rgba(255,255,255,0.6)", fontFamily: RAJ }}>{tx("Presupuesto")}</span>
                    <span className="text-base font-bold italic leading-none pr-0.5" style={{ fontFamily: RAJ, color: budget < 0 ? COLORS.danger : COLORS.text }}>€{Math.round(budget).toLocaleString()}</span>
                  </div>
                )}
              </div>
              <div className="flex flex-col items-end gap-2 sm:gap-3 flex-shrink-0 self-start sm:self-center">
                <ChampionshipLogo categoryKey={category} area={narrow ? 800 : 2000} maxHeight={narrow ? 22 : 36} maxWidth={narrow ? 70 : 140} style={{ filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.6))" }} />
                {!narrow && renderBudget(false)}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between mb-3 gap-3" style={{ animation: "seasonHubIn 0.45s ease-out both", animationDelay: "100ms" }}>
            {renderBell()}
            {narrow ? <div className="flex-1 min-w-0">{renderSimularButton(true)}</div> : renderSimularButton(false)}
          </div>

          {!canRace && (
            <p className="text-xs mb-3" style={{ color: COLORS.danger }}>{txj("No puedes disputar el Gran Premio: faltan {0}. Fabrícalas (o encárgalas con urgencia) desde Escudería → Almacén.", missingParts.map((p) => WAREHOUSE_LABELS[p].toLowerCase()).join(", "))}</p>
          )}

          {circuit && (
            <div style={{ animation: "seasonHubIn 0.55s ease-out both", animationDelay: "160ms" }}>
              <CircuitHero
                fullCircuitName={circuit}
                gpName={tx(circuit.split("—")[0].trim())}
                circuitName={(circuit.split("—")[1] || "").trim()}
                circuitProfile={circuitProfile}
                ladder={circuitAsset.ladder}
                assetIndex={circuitAsset.index}
                accent={accent}
                laps={lapRecordFor(circuitProfile, category)?.laps}
                daysLabel={daysUntilNextRace != null ? (daysUntilNextRace <= 0 ? tx("Esta semana") : daysUntilNextRace === 1 ? tx("Mañana") : tx("Quedan {0} días", daysUntilNextRace)) : null}
              />
            </div>
          )}
        </>
      ) : (
        <div className="flex flex-wrap justify-between items-end gap-3 py-4">
          <div className="flex items-center gap-3">
            <div>
              <div className="text-xs uppercase tracking-[0.2em]" style={{ color: COLORS.muted }}>{txj("{0} · Temporada {1} · Ronda {2} / {3} ·", CATEGORY_DATA[category].label, seasonNumber, round + 1, CIRCUITS.length)} <span style={{ color: accent }}>{teamDisplayName(playerTeam)}</span></div>
            </div>
          </div>
        </div>
      )}

      {seasonTab === "inicio" && (
        <>
          {inicioAlerts.length > 0 && (
            <div className="space-y-2 mb-4">
              {inicioAlerts.map((a) => (
                <PriorityAlertBanner key={a.id} iconKey={a.iconKey} text={a.text} onClick={() => handleAlertClick(a)} />
              ))}
            </div>
          )}

          {careerBoard && (
            <div className="mb-4">
              <CareerBoardPanel board={careerBoard} accent={accent} seasonNumber={seasonNumber} round={round} />
            </div>
          )}

          <div className="mb-4">
            <MyRidersPanel playerTeam={playerTeam} riderStandings={riderStandings} riderWins={riderWins} riderPodiums={riderPodiums} gpHistory={gpHistory} category={category} seasonNumber={seasonNumber} accent={accent} openProfile={openProfile} motogpSeatTiers={motogpSeatTiers} />
          </div>

          <div className="mb-4">
            <BikeHero playerTeam={playerTeam} budget={budget} startProject={startProject} scale={scale} onOpenPackageReview={onOpenPackageReview} accent={accent} seasonNumber={seasonNumber} round={round} circuit={circuit} category={category} onOpenSponsors={openSponsorsPanel} onOpenManufacturerProfile={onOpenManufacturerProfile} manufacturerPreviousBikes={manufacturerPreviousBikes} motogpSeatTiers={motogpSeatTiers} />
          </div>

          <StandingsPanel
            category={category}
            riderStandings={riderStandings}
            teamStandings={teamStandings}
            otherCategories={otherCategories}
            playerTeam={playerTeam}
            rivalTeams={rivalTeams}
            accent={accent}
            findRiderInCategory={findRiderInCategory}
            openProfile={openProfile}
            onOpenTeamProfile={onOpenTeamProfile}
            onOpenManufacturerProfile={onOpenManufacturerProfile}
          />
          <div className="text-center text-xs mt-2" style={{ color: COLORS.muted }}>{saving ? tx("Guardando partida…") : " "}</div>
        </>
      )}

      {seasonTab === "pilotos" && (
        <div className="space-y-4">
          {rosterAlerts.length > 0 && (
            <div className="space-y-2">
              {rosterAlerts.map((a) => (
                <PriorityAlertBanner key={a.id} iconKey={a.iconKey} text={a.text} onClick={() => handleAlertClick(a)} />
              ))}
            </div>
          )}
          <div id="pilotos-mis-pilotos">
            <MyRidersPanel playerTeam={playerTeam} riderStandings={riderStandings} riderWins={riderWins} riderPodiums={riderPodiums} gpHistory={gpHistory} category={category} seasonNumber={seasonNumber} accent={accent} openProfile={openProfile} motogpSeatTiers={motogpSeatTiers} />
          </div>

          <NextSeasonGrid category={category} playerTeam={playerTeam} rivalTeams={rivalTeams} otherCategories={otherCategories} marketNegotiations={marketNegotiations} callUps={marketCallUps} accent={accent} onOpenRiderProfileById={onOpenRiderProfileById} onOpenTeamProfileById={onOpenTeamProfileById} />
          <RumorsPanel marketRumors={marketRumors} accent={accent} category={category} onOpenRiderProfileById={onOpenRiderProfileById} onOpenTeamProfileById={onOpenTeamProfileById} />
          <div id="pilotos-ofertas">
          <OffersPanel marketNegotiations={marketNegotiations.filter((n) => n.toTeamId === "player" || n.fromTeamId === "player")} accent={accent} onRespondToIncomingOffer={onRespondToIncomingOffer} onOpenNegotiation={onOpenNegotiation} playerTeam={playerTeam} rivalTeams={rivalTeams} otherCategories={otherCategories} freeAgents={freeAgents} budget={budget} />
          </div>

          <FreeAgentsPanel freeAgents={freeAgents} playerTeam={playerTeam} category={category} accent={accent} openProfile={openProfile} marketNegotiations={marketNegotiations} />
          <AdvancedFreeAgentSearch freeAgents={freeAgents} playerTeam={playerTeam} rivalTeams={rivalTeams} otherCategories={otherCategories} category={category} accent={accent} openProfile={openProfile} marketNegotiations={marketNegotiations} />
        </div>
      )}

      {seasonTab === "escuderia" && (
        <div className="space-y-4">
          <Panel title={tx("Escudería")} icon={Wrench} accent={accent}>
            <div className="flex items-start gap-4 mb-4">
              <TeamLogo team={playerTeam} size={72} className="rounded-lg flex-shrink-0" />
              <div className="min-w-0">
                <div className="text-xl sm:text-2xl font-bold leading-tight mb-2" style={{ fontFamily: "Rajdhani, sans-serif" }}>{teamDisplayName(playerTeam)}</div>
                <div className="flex flex-wrap gap-1.5">
                  <span className="px-2.5 py-1 rounded-md text-xs font-semibold" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}>{CATEGORY_DATA[category].label}</span>
                  {playerTeam.tier && (
                    <span className="px-2.5 py-1 rounded-md text-xs font-semibold" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}>{tx(playerTeam.tier)}</span>
                  )}
                  {playerTeam.manufacturer && (
                    <span className="px-2.5 py-1 rounded-md text-xs font-semibold" style={{ background: `${accent}1F`, border: `1px solid ${accent}55`, color: accent }}>{playerTeam.manufacturer}</span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4" style={{ borderTop: `1px solid ${COLORS.rule}` }}>
              {playerTeam.expectation && (
                <div>
                  <div className="text-[10px] uppercase tracking-wider mb-1" style={{ color: COLORS.muted }}>{tx("Expectativa")}</div>
                  <div className="text-2xl font-bold mb-1.5" style={{ fontFamily: "Rajdhani, sans-serif", color: accent }}>{playerTeam.expectation.label}</div>
                  <div className="h-1.5 rounded-full w-full" style={{ background: COLORS.rule }}>
                    <div className="h-1.5 rounded-full" style={{ width: `${clamp(1 - (playerTeam.expectation.min - 1) / Math.max(1, (rivalTeams?.length || 0)), 0, 1) * 100}%`, background: accent }} />
                  </div>
                </div>
              )}

              <div>
                <div className="text-[10px] uppercase tracking-wider mb-1" style={{ color: COLORS.muted }}>{tx("Prestigio")}</div>
                <div className="text-2xl font-bold mb-1.5" style={{ fontFamily: "Rajdhani, sans-serif", color: accent }}>
                  {Number.isFinite(playerTeam.prestige) ? playerTeam.prestige : "—"}
                  <span className="text-sm font-normal" style={{ color: COLORS.muted }}> / {PRESTIGE_SCALE_MAX}</span>
                </div>
                <div className="h-1.5 rounded-full w-full" style={{ background: COLORS.rule }}>
                  <div className="h-1.5 rounded-full" style={{ width: `${clamp((playerTeam.prestige || 0) / PRESTIGE_SCALE_MAX, 0, 1) * 100}%`, background: accent }} />
                </div>
              </div>

              <button
                onClick={() => {
                  setEconomyExpanded(true);
                  document.getElementById("economy-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                className="flex items-center gap-3 text-left rounded-lg -m-1 p-1 transition-colors"
                style={{ background: "transparent" }}
              >
                <div className="flex-1">
                  <div className="text-[10px] uppercase tracking-wider mb-1" style={{ color: COLORS.muted }}>{tx("Presupuesto")}</div>
                  <div className="text-2xl font-bold" style={{ fontFamily: "Rajdhani, sans-serif", color: budget < 0 ? COLORS.danger : accent }}>€{Math.round(budget).toLocaleString()}</div>
                </div>
                <Wallet size={28} style={{ color: accent }} className="flex-shrink-0" />
              </button>
            </div>

            {isRestrictedMotoGpSatellite(playerTeam, category) && onContactManufacturer && (
              <button onClick={onContactManufacturer}
                className="w-full mt-4 flex items-center gap-3 rounded-lg px-3.5 py-3 text-left"
                style={{ background: `${accent}1F`, border: `1px solid ${accent}55` }}>
                <ManufacturerLogo name={playerTeam.manufacturer} accent={accent} size={36} className="flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold" style={{ color: COLORS.text }}>{txj("Contactar con {0}", playerTeam.manufacturer)}</div>
                  <div className="text-xs" style={{ color: COLORS.muted }}>{tx("Renovar, presionar por mejoras, pedir la moto cliente-top o sondear otras marcas.")}</div>
                </div>
                <ChevronRight size={18} style={{ color: COLORS.muted }} className="flex-shrink-0" />
              </button>
            )}

            {(playerTeam.concessions?.seasonsLeft ?? 0) > 0 && (
              <div className="mt-4 rounded-lg px-3.5 py-2.5 text-xs" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.muted }}>
                <span className="font-semibold" style={{ color: COLORS.text }}>{tx("Concesiones")}</span>
                {" · "}{txj("Proyectos de I+D con más rendimiento y más dinero de la marca hasta alcanzar a la media de la parrilla (como mucho {0} temporada/s más).", playerTeam.concessions.seasonsLeft)}
              </div>
            )}

            {brandOffer && onRespondBrandOffer && (
              <div id="brand-offer" className="mt-4 rounded-xl p-3.5" style={{ background: `${COLORS.gold}12`, border: `1px solid ${COLORS.gold}66` }}>
                <div className="flex items-center gap-3 mb-2">
                  <ManufacturerLogo name={brandOffer.brand} accent={accent} size={40} className="flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-base font-bold leading-tight" style={{ fontFamily: "Rajdhani, sans-serif", color: COLORS.text }}>{txj("{0} quiere volver a MotoGP con vosotros", brandOffer.brand)}</div>
                    <div className="text-xs" style={{ color: COLORS.muted }}>{txj("Seríais su equipo oficial desde la temporada {0}.", (brandOffer.season ?? seasonNumber) + 1)}</div>
                  </div>
                </div>
                <ul className="text-xs mb-3 space-y-1 list-disc pl-4" style={{ color: COLORS.muted }}>
                  <li>{tx("Pasáis a ser equipo de fábrica: vuestra propia I+D y la aportación de la marca.")}</li>
                  <li>{brandHasRecentExperience(brandOffer.brand)
                    ? tx("Estuvo hace poco en MotoGP: su moto parte cerca del resto, y con concesiones mientras no lo alcance.")
                    : tx("Llega sin experiencia reciente en MotoGP: su moto empieza claramente por detrás, con concesiones hasta alcanzar al resto.")}</li>
                  <li>{txj("Dejáis de ser cliente de {0}.", playerTeam.manufacturer)}</li>
                </ul>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => onRespondBrandOffer(true)} className="rounded-xl py-2.5 text-sm font-bold text-white" style={{ fontFamily: "Rajdhani, sans-serif", background: "#3F9142" }}>{tx("Aceptar")}</button>
                  <button onClick={() => onRespondBrandOffer(false)} className="rounded-xl py-2.5 text-sm font-bold" style={{ fontFamily: "Rajdhani, sans-serif", background: `${COLORS.danger}14`, border: `1px solid ${COLORS.danger}80`, color: COLORS.danger }}>{tx("Rechazar")}</button>
                </div>
              </div>
            )}
            {satelliteOffers.length > 0 && onAcceptSatelliteOffer && (
              <div id="satellite-offers" className="mt-4 rounded-xl p-3.5" style={{ background: `${COLORS.gold}12`, border: `1px solid ${COLORS.gold}66` }}>
                <div className="text-base font-bold leading-tight mb-0.5" style={{ fontFamily: "Rajdhani, sans-serif", color: COLORS.text }}>{tx("Ofertas de otras marcas")}</div>
                <div className="text-xs mb-3" style={{ color: COLORS.muted }}>{txj("Te acaba el contrato con {0}. Si aceptas, correrás con la otra marca desde la próxima temporada; si no, sigues con {0}.", playerTeam.manufacturer)}</div>
                <div className="space-y-2">
                  {satelliteOffers.map((o) => {
                    const ct = (o.tiers || []).filter((t) => t === "customerTop").length;
                    return (
                      <div key={o.brand} className="rounded-lg p-2.5 flex items-center gap-3" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
                        <ManufacturerLogo name={o.brand} accent={accent} size={36} className="flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-bold" style={{ color: COLORS.text }}>{o.brand}</div>
                          <div className="text-xs" style={{ color: COLORS.muted }}>
                            {ct === 2 ? tx("2 motos cliente-top") : ct === 1 ? tx("1 moto cliente-top y 1 del año pasado") : tx("2 motos del año pasado")}
                            {o.bikeLevel != null ? ` · ${txj("su moto oficial: {0} (la tuya: {1})", Math.round(o.bikeLevel), Math.round(bikeAvg(playerTeam.bike)))}` : ""}
                          </div>
                        </div>
                        <button onClick={() => onAcceptSatelliteOffer(o.brand)} className="rounded-lg px-3 py-2 text-sm font-bold text-white flex-shrink-0" style={{ fontFamily: "Rajdhani, sans-serif", background: "#3F9142" }}>{tx("Aceptar")}</button>
                      </div>
                    );
                  })}
                </div>
                <button onClick={onDeclineSatelliteOffers} className="w-full mt-2.5 rounded-xl py-2 text-sm font-bold" style={{ fontFamily: "Rajdhani, sans-serif", background: `${COLORS.danger}14`, border: `1px solid ${COLORS.danger}80`, color: COLORS.danger }}>{txj("Seguir con {0}", playerTeam.manufacturer)}</button>
              </div>
            )}
          </Panel>
          <BikeHero playerTeam={playerTeam} budget={budget} startProject={startProject} scale={scale} onOpenPackageReview={onOpenPackageReview} accent={accent} seasonNumber={seasonNumber} round={round} circuit={circuit} category={category} onOpenSponsors={openSponsorsPanel} onOpenManufacturerProfile={onOpenManufacturerProfile} manufacturerPreviousBikes={manufacturerPreviousBikes} motogpSeatTiers={motogpSeatTiers} />
          <div id="economy-panel">
            <EconomyPanel category={category} lastEconomySummary={lastEconomySummary} seasonEconomyTotals={seasonEconomyTotals} economyLog={economyLog} budget={budget} accent={accent} playerTeam={playerTeam} round={round} seasonNumber={seasonNumber} expanded={economyExpanded} onToggleExpanded={setEconomyExpanded} />
          </div>
          <div id="sponsors-panel">
            <SponsorsPanel playerTeam={playerTeam} onChooseSponsorOffer={onChooseSponsorOffer} onSearchSponsor={onSearchSponsor} onCancelSearchSponsor={onCancelSearchSponsor} onCancelSponsorContract={onCancelSponsorContract} accent={accent} expanded={sponsorsExpanded} onToggleExpanded={setSponsorsExpanded} />
          </div>
          <FactoryPanel playerTeam={playerTeam} budget={budget} onStartUpgrade={onStartFactoryUpgrade} onStartDowngrade={onStartFactoryDowngrade} accent={accent} scale={scale} />
          <div id="staff-panel"><StaffPanel seasonNumber={seasonNumber} round={round} expanded={staffExpanded} onToggleExpanded={setStaffExpanded} playerTeam={playerTeam} budget={budget} accent={accent} scale={scale} staffOffers={staffOffers} staffMarket={staffMarket} onHireStaff={onHireStaff} onFireStaff={onFireStaff} onRenewStaff={onRenewStaff} onRenewAllStaff={onRenewAllStaff} onRespondStaffOffer={onRespondStaffOffer} /></div>
          <div id="sporting-panel"><SportingDirectorPanel playerTeam={playerTeam} categoryKey={category} seasonNumber={seasonNumber} round={round} freeAgents={freeAgents} budget={budget} onCancelScout={onCancelScout} onOpenRiderProfileById={onOpenRiderProfileById} accent={accent} scale={scale} staffOffers={staffOffers} staffMarket={staffMarket} onHireStaff={onHireStaff} onFireStaff={onFireStaff} onRenewStaff={onRenewStaff} onRenewAllStaff={onRenewAllStaff} onRespondStaffOffer={onRespondStaffOffer} expanded={sportingExpanded} onToggleExpanded={setSportingExpanded} /></div>
          <WarehousePanel playerTeam={playerTeam} budget={budget} scale={scale} onProduce={onStartWarehouseProduction} onUrgentProduce={onStartUrgentWarehouseProduction} expanded={warehouseExpanded} onToggleExpanded={setWarehouseExpanded} />
        </div>
      )}

      {seasonTab === "info" && (
        <div className="space-y-4">
          <CircuitInfoPanel circuitProfile={circuitProfile} accent={accent} round={superbikesRoundForDisplay} seasonNumber={seasonNumber} daysUntilNextRace={daysUntilNextRace} />
          <CalendarPanel round={round} accent={accent} gpHistory={gpHistory} seasonNumber={seasonNumber} category={category} playerTeam={playerTeam} />
          <DetailedStandingsPanel
            category={category}
            riderStandings={riderStandings}
            teamStandings={teamStandings}
            riderWins={riderWins}
            riderPodiums={riderPodiums}
            otherCategories={otherCategories}
            playerTeam={playerTeam}
            rivalTeams={rivalTeams}
            accent={accent}
            findRiderInCategory={findRiderInCategory}
            openProfile={openProfile}
            onOpenTeamProfile={onOpenTeamProfile}
            onOpenManufacturerProfile={onOpenManufacturerProfile}
          />
          <SeasonArchivePanel seasonArchive={seasonArchive} accent={accent} category={category} onOpenRiderProfileById={onOpenRiderProfileById} />
          <HallOfFamePanel seasonArchive={seasonArchive} accent={accent} />
        </div>
      )}

      {seasonTab === "ajustes" && (
        <div className="space-y-3">
          <ManagerProfilePanel manager={manager} accent={accent} />
          {careerBoard && <CareerHistoryPanel career={careerBoard.career} accent={accent} />}
          <button onClick={onOpenSaveModal}
            className="w-full flex items-center gap-2 px-4 py-3 rounded-md font-semibold"
            style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}>
            <Save size={18} /> {tx("Guardar partida")}</button>
          <button onClick={onExitGame}
            className="w-full flex items-center gap-2 px-4 py-3 rounded-md font-semibold"
            style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}>
            <LogOut size={18} /> {tx("Salir de la partida")}</button>
          <LanguageSelector onChange={onChangeLanguage} accent={accent} />
          <PlayerCareerPanel seasonArchive={seasonArchive} accent={accent} onOpenRiderProfileById={onOpenRiderProfileById} />
        </div>
      )}

      <BottomNavBar
        active={seasonTab}
        onChange={(key) => {
          // Same behavior on every tab, not just "inicio": tapping the
          // tab you're ALREADY on scrolls back to the top of that
          // screen, instead of only working for one specific tab while
          // the other four silently did nothing when tapped again.
          if (key === seasonTab) {
            window.scrollTo({ top: 0, behavior: "smooth" });
            return;
          }
          // Bug fixed: switching to a genuinely DIFFERENT tab swapped
          // the content but left the scroll position exactly where it
          // was on the previous tab — landing halfway down "Pilotos"
          // if that's where "Inicio" happened to be scrolled to.
          // Every fresh tab should start at the top, same as opening
          // it for the first time. Instant, not smooth — this is a
          // new screen's content appearing, not a scroll animation
          // within the same one.
          window.scrollTo(0, 0);
          setSeasonTab(key);
        }}
        accent={accent}
        badgeTabs={navBadgeTabs}
      />
    </div>
  );
}

/* ---------------------------------------------------------------------- */
/* Result Screen                                                          */
/* ---------------------------------------------------------------------- */
/* The sim doesn't model lap-by-lap timing, so race time/gap are a
   plausible cosmetic reconstruction from each rider's final performance
   score and the circuit's own length — not a separate simulation. */

