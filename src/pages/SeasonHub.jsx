import { useState } from "react";
import { AlertTriangle, Award, Bell, Bike, Box, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Clock, Eye, Factory, Flag, Handshake, LogOut, Save, Star, Users, Wallet, Wrench, Gauge } from "lucide-react";
import { clamp } from "../utils/random.js";
import { BottomNavBar } from "../components/BottomNavBar.jsx";
import { PlayerCareerPanel } from "../components/PlayerCareerPanel.jsx";
import { ManagerProfilePanel } from "../components/ManagerProfileCard.jsx";
import { CareerBoardPanel, CareerHistoryPanel } from "../components/CareerBoardPanel.jsx";
import { LanguageSelector } from "../components/LanguageSelector.jsx";
import { HallOfFamePanel } from "../components/HallOfFamePanel.jsx";
import { CalendarPanel, CircuitInfoPanel } from "../components/CircuitInfo.jsx";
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
import { HeroStat, TeamHeroBand } from "../components/TeamHeroBand.jsx";
import { ChampionshipLogo } from "../components/ChampionshipLogo.jsx";
import { BroadcastModal, RAJ, SCANLINES, SlantTag, teamGradient, withAlpha } from "../components/Broadcast.jsx";
import { TabKicker } from "../components/TabKit.jsx";
import { useNarrow } from "../components/ProfileShell.jsx";
import { textOnColor } from "../components/Broadcast.jsx";
import { CircuitHero } from "../components/CircuitHero.jsx";
import { FactoryRelationCard, factoryAsk } from "../components/FactoryRelation.jsx";
import { Panel } from "../components/UIPrimitives.jsx";
import { compactMoneyHub } from "../components/EscTile.jsx";
import { EscuderiaBox } from "../components/EscuderiaBox.jsx";
import { CareerEventModal, DespachoPanel, DespachoStrip, ItemCard, ManagerHero, buildDespachoItems } from "../components/Despacho.jsx";
import { EconomyDrawer, FactoryDrawer, MotoDrawer, SponsorsDrawer, WarehouseDrawer } from "../components/EscuderiaDrawers.jsx";
import { SatellitesDrawer, satelliteAsk } from "../components/SatelliteRelations.jsx";
import { LoanRequestModal } from "../components/LoanRequestModal.jsx";
import { gpsLeft } from "../utils/satelliteRelations.js";
import { bikeModelFor } from "../data/bikeModels.js";
import { ensureRD } from "../utils/bikeDevelopment.js";
import { ensureSponsors } from "../utils/sponsors.js";
import { TECH_STAFF_ROLES, scoutsOf } from "../utils/staff.js";
import { sportingLevelOf } from "../utils/scouting.js";
import { bikeForSeat, bikeTierForSeat } from "../data/motogpBikeTiers.js";
import { WarehousePanel } from "../components/WarehousePanel.jsx";
import { CATEGORY_DATA } from "../data/categories.js";
import { PRESTIGE_SCALE_MAX } from "../data/categoryPrestigeConfig.js";
import { CIRCUITS, CIRCUIT_PROFILES, dateForRound, seasonYear } from "../data/circuits.js";
import { circuitAssetFor, circuitNameFor, circuitProfileFor, dateForCategoryWeek, isCategoryRaceWeek, isSideCalendarCategory, raceMainRoundsFor, seasonRoundCountFor } from "../data/categoryCalendar.js";
import { COLORS } from "../data/colors.js";
import { WAREHOUSE_LABELS, WAREHOUSE_PARTS } from "../data/warehouseParts.js";
import { lapRecordFor, raceLineup } from "../utils/raceSimulation.js";
import { buildPriorityAlerts } from "../utils/priorityAlerts.js";
import { overallRating } from "../utils/riders.js";
import { initWarehouse } from "../utils/warehouseEngine.js";
import { tx, txj } from "../i18n/index.js";

export function SeasonScreen({ factoryView = null, onFactoryRenew, onFactoryReject, initialTab, onChangeLanguage, playerTeam, rivalTeams, otherCategories, category, round, seasonNumber, budget, riderStandings, teamStandings, riderWins, riderPodiums, startProject, runRace, onStartQualifying, saving, scale, openProfile, findRiderInCategory, notifCount, onOpenNotifications, freeAgents, onOpenSaveModal, onExitGame, onStartWarehouseProduction, onStartUrgentWarehouseProduction, onOpenTeamProfile, onStartFactoryUpgrade, onStartStaffUpgrade, onStartFactoryDowngrade, onStartStaffDowngrade, staffOffers, staffMarket, onHireStaff, onFireStaff, onRenewStaff, onRenewAllStaff, onRespondStaffOffer, onStartSportingDirectorUpgrade, onCancelScout, onChooseSponsorOffer, onSearchSponsor, onCancelSearchSponsor, onCancelSponsorContract, lastEconomySummary, seasonEconomyTotals, economyLog, gpHistory, marketRumors, marketNegotiations, onRespondToIncomingOffer, onOpenNegotiation, onOpenRiderProfileById, onOpenTeamProfileById, onOpenManufacturerProfile, manufacturerPreviousBikes, motogpSeatTiers, onContactManufacturer, onOpenPackageReview, seasonArchive, brandOffer = null, onRespondBrandOffer, satelliteOffers = [], onAcceptSatelliteOffer, onDeclineSatelliteOffers, manager = null, careerBoard = null, marketCallUps = [], dismissedAlerts = [], onDismissAlert, onRestoreAlert, satellites = [], onOpenSatellite, onRevokeSatellitePriority, loanRequests = [], onAnswerLoan, onToggleWildcard, onPrivateTest = null, autoTests = false, onToggleAutoTests = null }) {
  const accent = playerTeam.color;
  const narrow = useNarrow();
  // Escudería: cuadro de mando con una tarjeta por área; la sección
  // elegida se abre debajo. Avisos y accesos directos (patrocinadores
  // desde Mi moto, presupuesto...) abren su sección y bajan hasta ella.
  // Todas las secciones se ven abiertas y seguidas; cada una se puede
  // plegar. Las tarjetas del cuadro de mando son atajos: abren la suya
  // (si estaba plegada) y bajan hasta ella.
  // "Box del equipo": la Escudería es un panel visual por áreas; al
  // pulsar un área se despliega debajo de su bloque (una a la vez).
  const [escView, setEscView] = useState(null);
  const [inicioMotoOpen, setInicioMotoOpen] = useState(false);
  const openEscSection = (key) => {
    setSeasonTab("escuderia");
    setEscView(key);
    setTimeout(() => document.getElementById("esc-open")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  };
  const toggleEscSection = (key) => {
    if (escView === key) { setEscView(null); return; }
    openEscSection(key);
  };
  const openSponsorsPanel = () => openEscSection("patrocinadores");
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
  // Despacho: todo lo que pide una decisión, con plazo y urgencia
  const [eventForce, setEventForce] = useState(false);
  const career = careerBoard?.career || null;
  const goManager = (anchor) => {
    setSeasonTab("ajustes");
    setTimeout(() => { if (anchor) document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth", block: "start" }); else window.scrollTo(0, 0); }, 60);
  };
  // Satélites (equipo oficial de MotoGP): sus peticiones y ultimátums
  const satelliteDespachoItems = satellites.filter((v) => !v.leaving && (v.rel.ultimatum || v.rel.request)).map((v) => {
    const u = v.rel.ultimatum;
    const left = gpsLeft(u ? u.deadlineRound : v.rel.request.expiresRound, round);
    return {
      id: `sat-${u ? "ult" : "req"}-${v.name}-${u ? u.deadlineRound : v.rel.request.createdRound}`,
      target: "satellite", urgency: u ? "alta" : "media", Icon: Handshake, kind: tx("Satélites"),
      title: `${teamDisplayName(v.team)}: ${satelliteAsk(v)}`,
      deadline: { key: left <= 1 ? "gp" : null, text: left <= 1 ? tx("Antes del próximo GP") : txj("Plazo: {0} GP", left) },
      action: { label: tx("Responder"), onClick: () => onOpenSatellite?.(v.name) },
    };
  });
  // Satélite de MotoGP: lo que te pide tu fábrica y sus avisos (utils/factoryRelation.js)
  const goFactory = () => { setSeasonTab("escuderia"); setTimeout(() => document.getElementById("factory-relation")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60); };
  const factoryItems = [];
  if (factoryView && !factoryView.leaving) {
    const w = factoryView.rel.warning;
    const req = factoryView.rel.request;
    if (w) {
      const left = gpsLeft(w.deadlineRound, round);
      factoryItems.push({
        id: `factory-warn-${w.season}-${w.deadlineRound}`, target: "brand", urgency: "alta", Icon: Handshake, kind: factoryView.brand,
        title: txj("{0} amenaza con no renovaros si la relación no mejora.", factoryView.brand),
        deadline: { key: left <= 1 ? "gp" : null, text: left <= 1 ? tx("Antes del próximo GP") : txj("Plazo: {0} GP", left) },
        action: { label: tx("Ver relación"), onClick: goFactory },
      });
    }
    if (req) {
      const left = gpsLeft(req.deadlineRound, round);
      factoryItems.push({
        id: `factory-req-${req.season}-${req.type}-${req.createdRound}`, target: "brand", urgency: "media", Icon: Handshake, kind: factoryView.brand,
        title: factoryAsk(factoryView),
        deadline: { key: left <= 1 && req.type !== "results" ? "gp" : null, text: left <= 1 ? tx("Antes del próximo GP") : txj("Plazo: {0} GP", left) },
        action: { label: tx("Responder"), onClick: goFactory },
      });
    }
  }
  // Peticiones de cesión de tus pilotos (utils/riderLoans.js)
  const [loanOpen, setLoanOpen] = useState(null);
  const loanItems = (loanRequests || []).map((q) => ({
    id: `loanreq-${q.id}`, target: "roster", urgency: "media", Icon: Users, kind: tx("Cesión"),
    title: txj("{0} quiere a {1} cedido: te paga {2}", q.borrowerTeamName, q.riderName, compactMoneyHub(q.fee)),
    deadline: { key: "gp", text: tx("Antes del próximo GP") },
    action: { label: tx("Responder"), onClick: () => setLoanOpen(q.id) },
  }));
  const despachoItems = buildDespachoItems({
    priorityAlerts, career, missingParts, partLabel: (p) => WAREHOUSE_LABELS[p].toLowerCase(), seasonNumber,
    onAlert: (a) => handleAlertClick(a), onEvent: () => setEventForce(true), onBoard: () => goManager("career-board"),
    extraItems: [...satelliteDespachoItems, ...factoryItems, ...loanItems],
  });
  // Descartados: no se recuerdan en Inicio ni cuentan en la pestaña durante esta temporada
  const dismissedIds = new Set((dismissedAlerts || []).filter((d) => d.season === seasonNumber).map((d) => d.id));
  const activeItems = despachoItems.filter((it) => !dismissedIds.has(it.id));
  const dismissedItems = despachoItems.filter((it) => dismissedIds.has(it.id));
  // Antes de simular: avisa si hay algo del Despacho que se pierde con este
  // GP (ofertas, peticiones, eventos...). Lo que no caduca (el almacén, el
  // ultimátum de la directiva) no cuenta; lo que descartaste, tampoco.
  const expiringItems = activeItems.filter((it) => it.deadline?.key === "gp" && !["missing-parts", "ultimatum", "warehouse-low-stock"].includes(it.id));
  const [startGuard, setStartGuard] = useState(null);
  const startGp = (managed) => {
    if (expiringItems.length) setStartGuard({ managed });
    else onStartQualifying(managed);
  };

  function handleAlertClick(alert) {
    if (alert.target === "package") {
      onOpenPackageReview?.(alert.packageId);
      return;
    }
    const escTarget = { warehouse: "almacen", staff: "personal", sporting: "direccion" }[alert.target];
    if (escTarget) { openEscSection(escTarget); return; }
    const targetTab = alert.target === "brand" ? "escuderia" : "pilotos";
    setSeasonTab(targetTab);
    const scrollId = alert.target === "roster" ? "pilotos-mis-pilotos" : alert.target === "offers" ? "pilotos-ofertas" : alert.target === "brand" ? (document.getElementById("brand-offer") ? "brand-offer" : "satellite-offers") : null;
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
        <button onClick={() => startGp(true)} disabled={!canRace}
          title={tx("Elige la estrategia de neumáticos antes de cada carrera")}
          className={`py-2.5 px-3 sm:px-4 text-sm sm:text-base rounded-md font-bold uppercase italic sm:tracking-wide whitespace-nowrap flex min-w-0 items-center justify-center gap-2 disabled:opacity-40 hover:brightness-125 transition ${fullWidth ? "flex-1" : ""}`}
          style={{ background: "rgba(11,13,17,0.6)", color: COLORS.text, border: `1.5px solid ${accent}`, fontFamily: "Rajdhani, sans-serif" }}>
          <Gauge size={18} style={{ color: accent }} /> {tx("Gestionar GP")}
        </button>
      )}
      <button onClick={() => startGp(false)} disabled={!canRace}
        className={`py-2.5 px-3 sm:px-5 text-sm sm:text-base rounded-md font-bold uppercase italic sm:tracking-wide whitespace-nowrap flex min-w-0 items-center justify-center gap-2 disabled:opacity-40 hover:brightness-110 transition ${fullWidth ? "flex-1" : ""}`}
        style={{ background: `linear-gradient(115deg, ${accent}, ${withAlpha(accent, 0.8)})`, color: textOnColor(accent), fontFamily: "Rajdhani, sans-serif", boxShadow: "0 4px 12px rgba(0,0,0,0.35)" }}>
        <Flag size={18} /> {isRestWeek ? tx("Semana sin GP — Continuar") : tx("Simular GP")}
      </button>
    </div>
  );

  const renderEscSection = (key) => {
    if (key === "moto") return <MotoDrawer team={playerTeam} budget={budget} scale={scale} accent={accent} category={category} motogpSeatTiers={motogpSeatTiers} startProject={startProject} onOpenPackageReview={onOpenPackageReview} onToggleWildcard={onToggleWildcard} round={round} seasonNumber={seasonNumber} onPrivateTest={onPrivateTest} autoTests={autoTests} onToggleAutoTests={onToggleAutoTests} />;
    if (key === "economia") return <EconomyDrawer team={playerTeam} budget={budget} seasonTotals={seasonEconomyTotals} economyLog={economyLog} category={category} round={round} seasonNumber={seasonNumber} />;
    if (key === "patrocinadores") return <SponsorsDrawer team={playerTeam} accent={accent} onChoose={onChooseSponsorOffer} onSearch={onSearchSponsor} onCancelSearch={onCancelSearchSponsor} onCancelContract={onCancelSponsorContract} />;
    if (key === "fabrica") return <FactoryDrawer team={playerTeam} budget={budget} scale={scale} accent={accent} onStartUpgrade={onStartFactoryUpgrade} onStartDowngrade={onStartFactoryDowngrade} />;
    if (key === "almacen") return <WarehouseDrawer team={playerTeam} budget={budget} scale={scale} accent={accent} ridersNeeded={ridersNeeded} onProduce={onStartWarehouseProduction} onUrgentProduce={onStartUrgentWarehouseProduction} />;
    if (key === "personal") return <StaffPanel seasonNumber={seasonNumber} round={round} expanded onToggleExpanded={() => {}} playerTeam={playerTeam} budget={budget} accent={accent} scale={scale} staffOffers={staffOffers} staffMarket={staffMarket} onHireStaff={onHireStaff} onFireStaff={onFireStaff} onRenewStaff={onRenewStaff} onRenewAllStaff={onRenewAllStaff} onRespondStaffOffer={onRespondStaffOffer} />;
    if (key === "satelites") return <SatellitesDrawer satellites={satellites} round={round} accent={accent} onOpen={onOpenSatellite} onRevokePriority={onRevokeSatellitePriority} />;
    if (key === "direccion") return <SportingDirectorPanel playerTeam={playerTeam} categoryKey={category} seasonNumber={seasonNumber} round={round} freeAgents={freeAgents} budget={budget} onCancelScout={onCancelScout} onOpenRiderProfileById={onOpenRiderProfileById} accent={accent} scale={scale} staffOffers={staffOffers} staffMarket={staffMarket} onHireStaff={onHireStaff} onFireStaff={onFireStaff} onRenewStaff={onRenewStaff} onRenewAllStaff={onRenewAllStaff} onRespondStaffOffer={onRespondStaffOffer} expanded onToggleExpanded={() => {}} />;
    return null;
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6" style={{ paddingBottom: 96 }}>
      {startGuard && (
        <BroadcastModal color={COLORS.gold} zIndex={80} onClose={() => setStartGuard(null)}
          header={<div className="px-4 sm:px-5 py-3.5 flex items-center gap-2.5"><Clock size={18} style={{ color: COLORS.gold }} /><span className="text-lg font-bold italic uppercase" style={{ fontFamily: RAJ, color: COLORS.text }}>{tx("Tienes asuntos sin decidir")}</span></div>}
          footer={
            <div className="flex flex-col sm:flex-row gap-2">
              <button className="flex-1 py-2.5 rounded-md font-bold uppercase italic text-sm" style={{ fontFamily: RAJ, background: COLORS.gold, color: "#12151A" }}
                onClick={() => { setStartGuard(null); goManager("despacho"); }}>{tx("Ir al Despacho")}</button>
              <button className="flex-1 py-2.5 rounded-md font-bold uppercase italic text-sm" style={{ fontFamily: RAJ, background: "transparent", color: COLORS.text, border: `1px solid ${COLORS.rule}` }}
                onClick={() => { const m = startGuard.managed; setStartGuard(null); onStartQualifying(m); }}>{isRestWeek ? tx("Continuar igualmente") : startGuard.managed ? tx("Gestionar igualmente") : tx("Simular igualmente")}</button>
            </div>
          }>
          <p className="text-sm mb-3" style={{ color: COLORS.muted }}>{isRestWeek ? tx("Si continúas ahora, esto se resuelve sin tu respuesta:") : tx("Si corres este GP ahora, esto se resuelve sin tu respuesta:")}</p>
          <div className="space-y-2">
            {expiringItems.map((it) => (
              <div key={it.id} className="rounded-lg px-3 py-2" style={{ background: "rgba(11,13,17,0.45)", border: `1px solid ${COLORS.rule}` }}>
                <div className="text-[11px] uppercase tracking-wider font-bold" style={{ color: COLORS.gold, fontFamily: RAJ }}>{it.kind}</div>
                <div className="text-sm" style={{ color: COLORS.text }}>{it.title}</div>
              </div>
            ))}
          </div>
        </BroadcastModal>
      )}
      {loanOpen && (() => {
        const q = (loanRequests || []).find((x) => x.id === loanOpen);
        return q ? <LoanRequestModal request={q} rider={playerTeam.riders.find((r) => r.id === q.riderId)} accent={accent} onAnswer={onAnswerLoan} onClose={() => setLoanOpen(null)} /> : null;
      })()}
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
          <TeamHeroBand team={playerTeam} category={category}
            style={{ marginBottom: 12, animation: "seasonHubIn 0.45s ease-out both" }}
            kicker={narrow ? txj("{0} · Ronda {1}/{2}", seasonYear(seasonNumber), round + 1, CIRCUITS.length) : txj("Temporada {0} · Ronda {1} / {2}", seasonYear(seasonNumber), round + 1, CIRCUITS.length)}
            under={narrow && (
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="text-[9px] uppercase tracking-[0.18em] font-semibold" style={{ color: "rgba(255,255,255,0.6)", fontFamily: RAJ }}>{tx("Presupuesto")}</span>
                <span className="text-base font-bold italic leading-none pr-0.5" style={{ fontFamily: RAJ, color: budget < 0 ? COLORS.danger : COLORS.text }}>€{Math.round(budget).toLocaleString()}</span>
              </div>
            )}
            aside={!narrow && renderBudget(false)} />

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
                bike={playerTeam.bike}
              />
            </div>
          )}
        </>
      ) : seasonTab === "escuderia" || seasonTab === "ajustes" ? null : (
        <TabKicker parts={[CATEGORY_DATA[category].label, txj("Temporada {0}", seasonYear(seasonNumber)), txj("Ronda {0} / {1}", round + 1, CIRCUITS.length)]} team={teamDisplayName(playerTeam)} color={accent} />
      )}

      {seasonTab === "inicio" && (
        <>
          <DespachoStrip items={activeItems} onOpen={() => goManager("despacho")} onDismiss={onDismissAlert} />

          <div className="mb-4">
            <MyRidersPanel playerTeam={playerTeam} riderStandings={riderStandings} riderWins={riderWins} riderPodiums={riderPodiums} gpHistory={gpHistory} category={category} seasonNumber={seasonNumber} accent={accent} openProfile={openProfile} motogpSeatTiers={motogpSeatTiers} />
          </div>

          {/* Mi moto: el mismo bloque del box de Escudería, desplegable al taller de I+D */}
          <div className="mb-4">
            <EscuderiaBox motoOnly team={playerTeam} category={category} accent={accent} budget={budget}
              seatBike={bikeForSeat(playerTeam, 0, category, manufacturerPreviousBikes, motogpSeatTiers)}
              model={bikeModelFor(category, playerTeam.manufacturer, seasonNumber, bikeTierForSeat(playerTeam, 0, category, motogpSeatTiers) || "factory")}
              pendingPackages={(playerTeam.pendingPackages || []).length}
              seasonTotals={seasonEconomyTotals} sponsors={ensureSponsors(playerTeam).sponsors} sponsorPending={0}
              rd={ensureRD(playerTeam)} sportingLevel={0} scouts={[]} missions={0} ridersNeeded={ridersNeeded} missingParts={missingParts}
              openKey={inicioMotoOpen ? "moto" : null} onToggle={() => { const next = !inicioMotoOpen; setInicioMotoOpen(next); if (next) setTimeout(() => document.getElementById("esc-open")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80); }} renderSection={renderEscSection} />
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
          {activeItems.some((it) => it.target === "roster" || it.target === "offers") && (
            <div className="space-y-2">
              {activeItems.filter((it) => it.target === "roster" || it.target === "offers").map((it) => (
                <ItemCard key={it.id} item={it} onDismiss={onDismissAlert} />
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
          <TeamHeroBand team={playerTeam} category={category}
            kicker={[tx(playerTeam.tier), playerTeam.manufacturer].filter(Boolean).join(" · ")}>
            <div className="grid grid-cols-4">
              <HeroStat first label={tx("Prestigio")} value={Number.isFinite(playerTeam.prestige) ? playerTeam.prestige : "—"} color={COLORS.gold}
                sub={<div className="h-1 rounded-full mt-1.5 mx-auto w-4/5" style={{ background: COLORS.rule }}><div className="h-1 rounded-full" style={{ width: `${clamp((playerTeam.prestige || 0) / PRESTIGE_SCALE_MAX, 0, 1) * 100}%`, background: COLORS.gold }} /></div>} />
              <HeroStat label={tx("Objetivo")} value={playerTeam.expectation?.label || "—"} />
              <HeroStat label={tx("Presupuesto")} value={compactMoneyHub(budget)} color={budget < 0 ? COLORS.danger : COLORS.text} onClick={() => openEscSection("economia")} />
              {playerTeam.manufacturer ? (
                <button onClick={() => onOpenManufacturerProfile?.(playerTeam.manufacturer, category)} className="min-w-0 px-2 py-2 flex flex-col items-center justify-center gap-1 hover:brightness-125 transition" style={{ borderLeft: `1px solid ${COLORS.rule}` }}>
                  <ManufacturerLogo name={playerTeam.manufacturer} accent={accent} size={narrow ? 26 : 32} />
                  <span className="text-[9px] sm:text-[10px] uppercase tracking-wider font-semibold truncate max-w-full" style={{ color: COLORS.muted, fontFamily: RAJ }}>{playerTeam.manufacturer}</span>
                </button>
              ) : <div style={{ borderLeft: `1px solid ${COLORS.rule}` }} />}
            </div>
          </TeamHeroBand>

          {(isRestrictedMotoGpSatellite(playerTeam, category) && onContactManufacturer) || (playerTeam.concessions?.seasonsLeft ?? 0) > 0 || (brandOffer && onRespondBrandOffer) || (satelliteOffers.length > 0 && onAcceptSatelliteOffer) ? (
          <div className="-mt-4">
            {factoryView && onContactManufacturer && (
              <div className="mt-4">
                <FactoryRelationCard view={factoryView} accent={accent} onContact={onContactManufacturer} onRenew={onFactoryRenew} onReject={onFactoryReject} onOpenRider={onOpenRiderProfileById} />
              </div>
            )}
            {!factoryView && isRestrictedMotoGpSatellite(playerTeam, category) && onContactManufacturer && (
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
                    <div className="text-xs" style={{ color: COLORS.muted }}>{txj("Seríais su equipo oficial desde la temporada {0}.", seasonYear((brandOffer.season ?? seasonNumber) + 1))}</div>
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
                <div className="text-xs mb-3" style={{ color: COLORS.muted }}>{playerTeam.leavingMotoGP
                  ? txj("{0} deja MotoGP. Elige con qué marca correréis la próxima temporada como equipo cliente; si no eliges, se os asignará una al acabar el año.", playerTeam.manufacturer)
                  : txj("Te acaba el contrato con {0}. Si aceptas, correrás con la otra marca desde la próxima temporada; si no, sigues con {0}.", playerTeam.manufacturer)}</div>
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
                <button onClick={onDeclineSatelliteOffers} className="w-full mt-2.5 rounded-xl py-2 text-sm font-bold" style={{ fontFamily: "Rajdhani, sans-serif", background: `${COLORS.danger}14`, border: `1px solid ${COLORS.danger}80`, color: COLORS.danger }}>{playerTeam.leavingMotoGP ? tx("Que me asignen una marca") : txj("Seguir con {0}", playerTeam.manufacturer)}</button>
              </div>
            )}
          </div>
          ) : null}

          <EscuderiaBox team={playerTeam} category={category} accent={accent} budget={budget}
            seatBike={bikeForSeat(playerTeam, 0, category, manufacturerPreviousBikes, motogpSeatTiers)}
            model={bikeModelFor(category, playerTeam.manufacturer, seasonNumber, bikeTierForSeat(playerTeam, 0, category, motogpSeatTiers) || "factory")}
            pendingPackages={(playerTeam.pendingPackages || []).length}
            seasonTotals={seasonEconomyTotals}
            sponsors={ensureSponsors(playerTeam).sponsors}
            sponsorPending={(ensureSponsors(playerTeam).pendingSponsorOffers?.main ? 1 : 0) + (ensureSponsors(playerTeam).pendingSponsorOffers?.secondary ? 1 : 0)}
            rd={ensureRD(playerTeam)} sportingLevel={sportingLevelOf(playerTeam)} scouts={scoutsOf(playerTeam)}
            missions={(playerTeam.scoutingMissions || []).length} ridersNeeded={ridersNeeded} missingParts={missingParts}
            openKey={escView} onToggle={toggleEscSection} renderSection={renderEscSection}
            satellites={satellites} round={round} />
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
        <div className="space-y-4">
          <ManagerHero manager={manager} team={playerTeam} category={category} career={career} />
          <DespachoPanel items={activeItems} dismissed={dismissedItems} onDismiss={onDismissAlert} onRestore={onRestoreAlert} />
          {careerBoard && (
            <div id="career-board" style={{ scrollMarginTop: 12 }}>
              <CareerBoardPanel board={careerBoard} accent={accent} seasonNumber={seasonNumber} round={round} />
            </div>
          )}
          <ManagerProfilePanel manager={manager} accent={accent} hideHeader />
          {careerBoard && <CareerHistoryPanel career={careerBoard.career} accent={accent} />}
          <PlayerCareerPanel seasonArchive={seasonArchive} accent={accent} onOpenRiderProfileById={onOpenRiderProfileById} />
          <Panel title={tx("Partida")} icon={Save} accent={accent}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
              <button onClick={onOpenSaveModal} className="relative overflow-hidden flex items-center gap-2.5 pl-4 pr-3 h-12 rounded-xl text-left hover:brightness-125 transition"
                style={{ background: `linear-gradient(115deg, ${withAlpha(accent, 0.25)}, rgba(11,13,17,0.55) 70%)`, border: `1px solid ${withAlpha(accent, 0.55)}` }}>
                <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: accent }} />
                <Save size={17} /><span className="text-base font-bold uppercase italic tracking-wide pr-1" style={{ fontFamily: RAJ }}>{tx("Guardar partida")}</span>
              </button>
              <button onClick={onExitGame} className="relative overflow-hidden flex items-center gap-2.5 pl-4 pr-3 h-12 rounded-xl text-left hover:brightness-125 transition"
                style={{ background: "rgba(11,13,17,0.55)", border: `1px solid ${COLORS.rule}` }}>
                <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: COLORS.muted }} />
                <LogOut size={17} /><span className="text-base font-bold uppercase italic tracking-wide pr-1" style={{ fontFamily: RAJ }}>{tx("Salir de la partida")}</span>
              </button>
            </div>
            <LanguageSelector onChange={onChangeLanguage} accent={accent} />
          </Panel>
        </div>
      )}

      {career?.pendingEvent && (
        <CareerEventModal eventKey={`${seasonNumber}-${career.lastEventRound}-${career.pendingEvent.id}`} event={career.pendingEvent}
          team={playerTeam} category={category} attrs={careerBoard.managerAttrs} forceOpen={eventForce}
          onResolve={careerBoard.onResolveEvent} onClose={() => setEventForce(false)} />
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
          setEscView(null);
          setSeasonTab(key);
        }}
        accent={accent}
        badgeTabs={[...new Set(activeItems.filter((it) => it.target).map((it) => (["warehouse", "package", "staff", "sporting", "brand", "satellite"].includes(it.target) ? "escuderia" : "pilotos")))]}
        badgeCounts={{ ajustes: activeItems.length }}
        badgeUrgent={activeItems.some((it) => it.urgency === "alta")}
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

