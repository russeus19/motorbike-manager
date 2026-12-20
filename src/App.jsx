import { useState, useEffect, useCallback, useRef } from "react";
import { LogOut, Save } from "lucide-react";
import { POINTS, SPRINT_POINTS } from "./data/pointsSystem.js";
import { ensureIdCounterAbovePersistedIds } from "./utils/idGenerator.js";
import { BIKE_LABELS } from "./data/bikeAreas.js";
import { useGoogleFonts } from "./hooks/useGoogleFonts.js";
import { NotificationCenterModal } from "./components/NotificationCenter.jsx";
import { RiderProfileModal } from "./components/RiderProfileModal.jsx";
import { SaveSlotsModal } from "./components/SaveSlotsModal.jsx";
import { TeamProfileModal } from "./components/TeamProfileModal.jsx";
import { ManufacturerProfileModal } from "./components/ManufacturerProfileModal.jsx";
import { ManufacturerNegotiationScreen } from "./components/ManufacturerNegotiationScreen.jsx";
import { applyManufacturerRequestSuccess, tickManufacturerContract, applyPendingManufacturerSwitch, aiConsiderManufacturerSwitch } from "./utils/manufacturerNegotiation.js";
import { SeatSelectionScreen } from "./components/SeatSelectionScreen.jsx";
import { SatelliteNegotiationScreen } from "./components/SatelliteNegotiationScreen.jsx";
import { acceptFactoryRenewal, afterFactoryRequest, buildFactoryView, factoryPackageOffset, factoryRelationAfterGp, playerIsMotoGpSatellite, rejectFactoryRequest, resolvePlayerFactoryExit } from "./utils/factoryRelation.js";
import { applySatelliteOffer, buildSatelliteView, priorityTeamNames, rejectSatelliteRequest, resolvePlayerSatelliteContracts, revokeSatellitePriority, satelliteOfferChance, satellitesAfterGp, withSatelliteData } from "./utils/satelliteRelations.js";
import { SeasonBikeRevealScreen } from "./components/SeasonBikeRevealScreen.jsx";
import { snapshotFactoryBikes, advanceMotoGpCustomerQueue, DEFAULT_MOTOGP_BIKE_TIERS, reassignCustomerTopSeats, candidateSeatsByManufacturer, motoGpDevScaleFor, bikeForSeat, isRestrictedMotoGpSatellite } from "./data/motogpBikeTiers.js";
import { NegotiationScreen } from "./components/NegotiationScreen.jsx";
import { TeamNegotiationScreen } from "./components/TeamNegotiationScreen.jsx";
import { CATEGORY_DATA, CATEGORY_ORDER, isEuropeanChampionship, isWorldChampionship } from "./data/categories.js";
import { CIRCUITS, CIRCUIT_PROFILES, seasonYear } from "./data/circuits.js";
import { competitionPrestige } from "./data/categoryPrestigeConfig.js";
import { circuitNameFor, circuitProfileFor, hasRace1Session, isCategoryRaceWeek, roundsLeftForCategory, sameGroupCategories } from "./data/categoryCalendar.js";
import { COLORS } from "./data/colors.js";
import { BroadcastModal, SlantButton, SlantTag } from "./components/Broadcast.jsx";

// Superbikes, Supersport and Sportbike all run on the exact same
// 12-round calendar (data/superbikesCalendar.js) and none of the three
// is part of the traditional MotoGP→Moto2→Moto3 promotion ladder —
// they're simulated as background categories from the point of view
// of whichever the player isn't managing. Centralizing the membership
// check here means every "is this one of the side calendars" branch
// below reads the same list instead of separate string comparisons
// that could drift.
//
// WorldWCR ALSO belongs in this list for circuit-lookup purposes — it
// races at the exact same circuits as its paired Superbikes round, so
// SUPERBIKES_CIRCUITS[SUPERBIKES_ROUND_MAP[round]] resolves its venue
// correctly too, no separate circuit table needed. Where it genuinely
// differs is WHICH weeks it races (only 6 of the 12) and how many
// rounds are left in ITS OWN season (6, not 12) — those two things
// can't just reuse isSuperbikesRaceWeek/the "12 -" arithmetic the other
// three share, since WorldWCR is a subset nested one level deeper
// (main calendar → Superbikes' 12 → WorldWCR's own 6). The three
// helpers below are the single place that nesting is handled; every
// other branch in this file calls these instead of re-deriving it.
// (Ahora todo esto vive en data/categoryCalendar.js, que también conoce
// el calendario de FIM MotoJunior.)


/** Runs advanceSponsorContractsForSeasonEnd across a whole category's
 * teams ONE AT A TIME instead of all at once from the same frozen
 * snapshot — otherwise two teams whose sponsor both expire the same
 * season could each independently draw the exact same brand-new name
 * (neither aware the other was about to sign it too), since a single
 * shared "who's currently sponsored" snapshot only reflects contracts
 * that were ALREADY active going in, not ones being resolved in the
 * very same pass. Processing sequentially and folding each team's
 * freshly-resolved sponsors into the next team's exclusion list closes
 * that gap: by the time team #5 draws a name, it correctly knows about
 * whatever teams #1-4 just signed this same transition, not just what
 * was true before it started. `resolveTeam(team, index)` lets the
 * caller decide per-team whether to auto-resolve (AI) or leave pending
 * (the player, who picks their own). */
function advanceSponsorsSequentially(teams, categoryKey, scale, expectationTeams, expectationStandings, resolveTeam) {
  const resolved = [];
  teams.forEach((t, i) => {
    const notYetProcessed = teams.slice(i + 1);
    const excludeNames = collectActiveSponsorNames([...resolved, ...notYetProcessed]);
    const met = teamMetOrExceededExpectation(t, expectationTeams, expectationStandings);
    const advanced = advanceSponsorContractsForSeasonEnd(t, categoryKey, scale, met, excludeNames);
    resolved.push(resolveTeam ? resolveTeam(advanced, i) : advanced);
  });
  return resolved;
}
import { CareerNameScreen, CareerOffersScreen, CareerPickerScreen } from "./pages/CareerSetup.jsx";
import { SubstituteScreen } from "./pages/InjurySubstitute.jsx";
import { SlotPickScreen } from "./pages/LoadGame.jsx";
import { exportSaveText, importSaveText } from "./services/storage.js";
import { HomeScreen } from "./pages/MainMenu.jsx";
import { SetupScreen } from "./pages/QuickSetup.jsx";
import { ResultScreen } from "./pages/RaceResult.jsx";
import { QualifyingScreen } from "./pages/QualifyingResult.jsx";
import { PreseasonScreen } from "./pages/Preseason.jsx";
import { TestSessionScreen } from "./pages/TestSession.jsx";
import { MOTOGP_TESTS, SHORTLIST_MAX, addReferenceToTally, addToTally, specOpen, teamDecidesParts, teamInSeasonTest, aiEnginesForGrid, aiOfficialTestEffects, applyEngineDelta, applyInSeasonTest, applyPreseasonTally, boxSlots, defaultChoices, defaultConfig, homologateSpec, itemByKey, makeSpec, makeNextBikePreview, mergeBestTimes, privateTestBlock, privateTestCost, recordMounted, runBoxRun, runWholeTest, runPrivateTest, sessionDone, setNextYearPlan, startTestSession, testAfterRace, testEntryTeams, testName, testParticipants, testableItems, withHiddenBalance, CONCEPT_FIX_COST } from "./utils/motogpTesting.js";
import { LiveRaceScreen } from "./pages/LiveRace.jsx";
import { SeasonEndScreen } from "./pages/SeasonEnd.jsx";
import { RosterCompletionScreen, SwitchMarketScreen } from "./pages/RosterCompletion.jsx";
import { applyPlayerClauseSigning, contractedCandidates, preseasonClauseFor } from "./utils/preseasonClause.js";
import { SeasonScreen } from "./pages/SeasonHub.jsx";
import { MarketSummaryScreen } from "./pages/TransferSummary.jsx";
import { acceptPendingPackage, aiResolvePrototypes, availableTestRider, canEnterWildcard, gridRankMap, playerDevFund, seasonDevFund, applyFacilityDowngrade, applyPrototype, bikeAvg, canStartFacilityDowngrade, canStartFacilityUpgrade, canStartProject, categoryBikeBaseline, completeAllPendingResearchAndFacilities, discardPendingPackage, normalizeCategoryBikes, discardPrototype, riderPrototypeOpinion, rolloverBike, startFacilityUpgrade, startProjectOnTeam, testPrototype, benchWidth, makeEstimate, projectNextBike, winterConceptRoll } from "./utils/bikeDevelopment.js";
import { BikePackageModal } from "./components/BikePackageModal.jsx";
import { validateAndRepairTeam, validateAndRepairTeams, validateGlobalRiderIntegrity } from "./utils/careerValidation.js";
import { emptyNotifications, mergeNotificationItems, markAllNotificationsRead, countUnread } from "./utils/notifications.js";
import { annotateTeammates, buildClassificationDisplay, buildEntries, bumpCareerStats, findInTeamRoster, rollInjury, simulateFullGridRound, simulateQualifying, simulateRound, estimateLaps } from "./utils/raceSimulation.js";
import { buildGpHistoryEntry } from "./utils/raceHistory.js";
import { acceptCounterOffer, appendRumors, applyConfirmedNegotiations, applyReleasedAtSeasonEnd, applyRenewalsToTeam, buildMarketSummaryByCategory, createNegotiation, modifyOffer, needsTeamCompensation, nextSeasonCommittedRiderCount, resolvePendingNegotiations, tickMarket, withdrawOffer, joinSignedFreeAgentsNow, immediateSigningYearsCap } from "./utils/marketNegotiations.js";
import { processTeamAfterRace, processTeamWeeklyProgress } from "./utils/raceWeekend.js";
import {
  advanceScoutMissions, advanceSportingDirectorUpgrade, canStartScoutMission, canStartSportingDirectorUpgrade,
  cancelScoutMission, expireStaleScoutMorale, SCOUT_OUT_OF_CATEGORY_COST, startScoutMission,
  startSportingDirectorUpgrade as startSportingDirectorUpgrade_,
} from "./utils/scouting.js";
import { computeJoinScore, computeTeamAcceptScore, riderPersonality } from "./utils/marketAI.js";
import { precontractBreakFee } from "./utils/marketStatus.js";
import { isNegotiationOnCooldown, NEGOTIATION_COOLDOWN_ROUNDS, negotiationPatience, negotiationThermometer, pickNegotiationLine, teamNegotiationThermometer } from "./utils/negotiationDialogue.js";
import { clamp, pick } from "./utils/random.js";
import { evolveRider, evolveRoster } from "./utils/riderEvolution.js";
import { repairLostRiderAges } from "./utils/ageRepair.js";
import { syncRiderAges } from "./utils/riderAge.js";
import { poolIdentityFields, poolIdentityFor } from "./data/renamedTeamPool.js";
import { generateRookieClass, instantiateTeams, seedLegendFreeAgents, seedMoto2EchFreeAgents, seedMoto3JuniorFreeAgents, seedMoto4EcFreeAgents, seedR3CupFreeAgents, seedStockEchFreeAgents } from "./utils/riderGeneration.js";
import { applyPressAnswers, applyTalk, attachPendingPromises, checkBikePromises, tickRaiseRequests, judgePressBets, settlePastPromises, generatePressConference, persuasionOutcome, persuasionState, promiseSeason, promisesForRider, bikeRankOf, MAX_PERSUASION_PER_SEASON, nudgeMorale } from "./utils/riderTalks.js";
import { aiSignTestRiders, releaseExpiredAiTestRiders, seedMotoGpTestRiders } from "./utils/testRiders.js";
import { applyMoraleToCategoryTeams, setRiderMorale } from "./utils/riderMorale.js";
import { agesOutNextSeason, healOverWinter, healTeamOverWinter, isUnprovenRegen, rosterSize, computeMarketValue, computeReleaseAtSeasonEndCost, decrementFreeAgentInjury, fireRiderCost, isFreeAgentEligibleForCategory, overallRating, photoIdFor, substituteHireCost } from "./utils/riders.js";
import { SAVE_SLOT_IDS, slotSummary } from "./utils/saveSlotFormat.js";
import { applyTeamPrestigeEvolution, ensureRiderPrestige, ensureTeamPrestige } from "./utils/prestige.js";
import { advanceSponsorContractsForSeasonEnd, applySponsorRaceResult, cancelSponsorContract, cancelSponsorSearch, collectActiveSponsorNames, ensureSponsors, resolveAiSponsorOffers, seedInitialSponsors, signSponsorOffer, sponsorGpIncome, startSponsorSearch } from "./utils/sponsors.js";
import { factoryUpkeep, manufacturerSupport, organizerSupport, prizeForPosition, seasonRoundCount, teamRunningCost, teamSalaryCost, wildcardEntryCost } from "./utils/economy.js";
import { ensurePoolHasSportingStaff, SPORTING_STAFF_ROLES, staffImprovedSalary, staffStayChance, renewAllExpiringStaff, withStarterStaffContracts, evolveAiTeamStaff, evolvePlayerStaff, evolveStaffPool, findStaffAnywhere, fireStaffFromPlayer, hireStaffIntoPlayer, renewPlayerStaff, resolveStaffOffer, roleLabel, rollStaffPoachOffer, staffAccepts, staffAsk, staffGpSalaryCost, staffMarketFor, staffRenewAsk, teamAppeal, topUpStaffPool, allTeamsFlat, aiFillStaffVacancies } from "./utils/staff.js";
import { WAREHOUSE_LABELS } from "./data/warehouseParts.js";
import { staticTeamDataFor, teamDisplayName } from "./utils/teamNaming.js";
import { applyPoolHistory, buildSeasonHistoryEntry, plansToRetire, recordSeasonHistory, shouldRetire } from "./utils/seasonHistory.js";
import { ownRiderPlansToRetire, retirementNoticesAfterGp } from "./utils/riderRetirement.js";
import { seedInitialBikeConfidence } from "./utils/bikeConfidence.js";
import { balanceOfPerformanceAfterGp, equalizeRegulatedBikes, regulationsFor, rolloverScale } from "./utils/bikeRegulations.js";
import { concessionRulesFor, concessionsAfterGp } from "./utils/motogpConcessions.js";
import { backfillGameHistories, buildSeasonArchiveEntry, repairCareerArchiveTeams, repairCareerSeasonDrift } from "./utils/seasonArchive.js";
import { buildLiveRaceSimulation, referenceLapSeconds } from "./utils/liveRace.js";
import { standingRow } from "./utils/raceLog.js";
import { applyLoanEvents, endAllLoans, loanCopy, loanCost, makeLoanContext } from "./utils/riderLoans.js";
import { assignSeasonExpectations, teamMetOrExceededExpectation } from "./utils/teamExpectations.js";
import { applyBrandEventsAtSeasonEnd, leavingBrandOf, markLeavingWorksTeam, motogpTeamsOfGame, rehomeOrphanMotoGpTeams, respondBrandOffer, rollBrandEntry } from "./utils/manufacturerEntries.js";
import { brandHasSatelliteRoom, resolveAiSatelliteMarket, satelliteOffersForPlayer } from "./utils/manufacturerNegotiation.js";
const SATELLITE_OFFER_ROUND = 16;
import { releaseSubstitutesToPool, resolveSeasonMarketAcrossCategories } from "./utils/transferMarket.js";
import { consumeWarehouseForResult, initWarehouse, queueWarehouseProduction, urgentWarehouseProduction, warehouseCost } from "./utils/warehouseEngine.js";
import { aiStartChoice, applyTeamOrders, buildSessionForecast, conditionAt, consumeSets, fastestLapOf, finishRide, initialStock, meanWetness, planAiRace, projectRide, resolveSessionWeather, setsUsed } from "./utils/tyreStrategy.js";
import { TyreStrategyScreen } from "./pages/TyreStrategy.jsx";
import { PressConferenceScreen } from "./pages/PressConference.jsx";
import { tx, tGp, setLanguage, takeLanguageResume } from "./i18n/index.js";
// Partida que se reabre tras cambiar de idioma (se lee una sola vez)
let languageResumeOnce = null;
import { ManagerCreateScreen, ManagerSelectScreen } from "./pages/ManagerProfileScreens.jsx";

/* Pantallas de menú: al entrar en cualquiera se empieza desde arriba */
const MENU_PHASES = new Set(["home", "slotpick-new", "loadslots", "manager-select", "manager-create", "manager-edit", "setup", "career-name", "career-picker", "career-offers"]);
import { closeCareerSeason, evaluateAfterGp, generateManagerOffers, initCareer, objectiveStatus, offerEntriesFromGame, planSeason, playerResultCounts, seasonForm, startNewJob, startUnemployment } from "./utils/managerCareer.js";
import { evaluateChallenges, resolveEventOption, rollCareerEvent, startChallenge } from "./utils/careerEvents.js";
import { CareerAutoSimOverlay } from "./components/CareerBoardPanel.jsx";
import { managerAttrLabel as managerAttrLabelFor, bumpManagerActivity, countNewGameForProfile, deleteManagerProfile, growManagerAtSeasonEnd, loadManagerProfiles, managerRunningCostFactor, managerSnapshot, managerStaffAskFactor, normalizeManager, repBudgetFactor, repStaffAskFactor, saveManagerProfile, syncProfileAfterSeason } from "./utils/managerProfile.js";

/**
 * A player rider who leaves the roster via "designar para quedar libre"
 * or a successful promotion attempt is removed from playerTeam.riders
 * before applyConfirmedNegotiations/recordSeasonHistory ever run on the
 * played category — so without this, the season they just raced for
 * the player's team would never get recorded, and their profile would
 * wrongly show "aún no ha completado ninguna temporada".
 */
function finalizePlayerDepartureHistory(rider, teamName, standingsForCategory, categoryKey, seasonNum) {
  const entry = buildSeasonHistoryEntry(rider.id, teamName, standingsForCategory, categoryKey, seasonNum);
  if (!entry) return rider;
  return { ...rider, history: [...(rider.history || []), entry] };
}

/** Estado inicial de una categoría de fondo: sus equipos reales con
 * expectativas y patrocinadores, y clasificaciones a cero. */
// El Modo Carrera empieza en una cantera: una oferta de un equipo modesto de cada una
const CAREER_START_CATEGORIES = ["moto3junior", "moto4ec", "r3cup", "worldwcr"];

function freshCategoryState(k, seasonNumber = 1) {
  const t = assignSeasonExpectations(validateAndRepairTeams(instantiateTeams(k), CATEGORY_DATA[k].scale, k).teams, false)
    .map((team) => seedInitialSponsors(team, k, CATEGORY_DATA[k].scale));
  const rs = {}; t.forEach((team) => team.riders.forEach((r) => { rs[r.id] = { name: r.name, teamName: teamDisplayName(team), points: 0 }; }));
  const tts = {}; t.forEach((team) => { tts[team.id] = 0; });
  return { teams: t, riderStandings: rs, teamStandings: tts, riderWins: {}, riderPodiums: {}, sprintWins: {}, sprintPodiums: {}, seasonNumber };
}

export default function MotorbikeManager() {
  const [resumeTab, setResumeTab] = useState(null);
  const [phase, setPhase] = useState("home"); // home | loadslots | setup | career-name | career-picker | season | result | seasonend | career-offers | market
  // Las pantallas de menú (elegir partida, mánager, equipo...) se abren
  // siempre desde arriba. Antes conservaban el scroll de la anterior: al
  // elegir un mánager bajando por la lista, la elección de equipo empezaba
  // a media página.
  useEffect(() => {
    if (MENU_PHASES.has(phase)) window.scrollTo(0, 0);
  }, [phase]);

  // Pre-game "draft" state — only used by the setup/career-name screens
  // before a game object exists.
  const [draftManagerName, setDraftManagerName] = useState("");
  const [draftCategory, setDraftCategory] = useState("motogp");
  const [teams, setTeams] = useState(() => {
    const scale = CATEGORY_DATA.motogp.scale;
    return validateAndRepairTeams(instantiateTeams("motogp"), scale, "motogp").teams.map((t) => seedInitialSponsors(t, "motogp", scale));
  });

  const [gameMode, setGameMode] = useState(null); // 'quick' | 'career'
  const [activeSlot, setActiveSlot] = useState(null);
  const [slotsMeta, setSlotsMeta] = useState(() => Object.fromEntries(SAVE_SLOT_IDS.map((n) => [n, null])));
  const [careerStarterOptions, setCareerStarterOptions] = useState(null); // { allTeams, choices }
  // Perfiles de mánager (utils/managerProfile.js): los guardados y el
  // elegido para la partida que se va a crear
  const [managerProfiles, setManagerProfiles] = useState([]);
  const [managerProfilesLoading, setManagerProfilesLoading] = useState(false);
  const [draftManager, setDraftManager] = useState(null);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifUnreadAtOpen, setNotifUnreadAtOpen] = useState({});
  const [saveModal, setSaveModal] = useState({ open: false, andExit: false, pendingOverwrite: null });

  // --- THE single source of truth for an in-progress game. Every field in
  // here is plain JSON-serializable data (no functions, no React elements,
  // no class instances), so `JSON.stringify(game)` always captures the
  // complete, exact game state — nothing saved separately, nothing that
  // can silently fall out of sync. ---
  const [game, setGame] = useState(null);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [saveOk, setSaveOk] = useState(false);
  const [profileTarget, setProfileTarget] = useState(null);
  const [negotiationTarget, setNegotiationTarget] = useState(null); // { rider, categoryKey } | null
  // Debug tool for a manager named "admin" — jumps straight to the
  // final round of the season by auto-advancing every intermediate
  // Grand Prix, useful for testing season-transition behavior without
  // manually clicking through 20+ rounds first. Holds the target round
  // to stop at (the last one), or null while inactive.
  const [adminAutoSimTarget, setAdminAutoSimTarget] = useState(null);
  const [teamNegotiationTarget, setTeamNegotiationTarget] = useState(null); // { rider, categoryKey, sellingTeam } | null
  const [openPackageId, setOpenPackageId] = useState(null);
  const [teamProfileTarget, setTeamProfileTarget] = useState(null);
  const [manufacturerProfileTarget, setManufacturerProfileTarget] = useState(null);
  const [manufacturerNegotiationOpen, setManufacturerNegotiationOpen] = useState(false);
  // Negociación con uno de tus satélites (equipo oficial de MotoGP)
  const [satelliteNegotiation, setSatelliteNegotiation] = useState(null);
  // Datos de desarrollo de los satélites (capacidad técnica del equipo
  // oficial): al día también al empezar partida o temporada y al cargar,
  // no solo después de cada GP
  useEffect(() => {
    if (!game?.playerTeam) return;
    const want = withSatelliteData(game).playerTeam.satelliteData ?? null;
    if (JSON.stringify(want) !== JSON.stringify(game.playerTeam.satelliteData ?? null)) setGame((g) => (g ? withSatelliteData(g) : g));
  }, [game?.seasonNumber, game?.round, game?.category, game?.playerTeam?.name, game?.motogpSeatTiers, game?.satelliteRelations]);
  // Un agente libre que ya ha firmado por tu equipo se incorpora en cuanto
  // hay una plaza vacía (utils/marketNegotiations.js): tras el GP en el que
  // contesta que sí, al aceptar su contraoferta o al cargar una partida que
  // se quedó atascada en "Completar plantilla" con el fichaje ya cerrado
  useEffect(() => {
    if (!game?.playerTeam || (phase !== "season" && phase !== "complete-roster")) return;
    if (joinSignedFreeAgentsNow(game) === game) return;
    setGame((g) => {
      const next = g ? joinSignedFreeAgentsNow(g) : g;
      if (!next || next === g) return g;
      const { joinedNow, ...rest } = next;
      return { ...rest, notifications: mergeNotificationItems(rest.notifications, joinedNow.map((r) => ({
        type: "market", category: rest.category, riderId: photoIdFor(r),
        text: tx("{0} se incorpora ya al equipo: teníais una plaza libre.", r.name),
      })), rest.category) };
    });
  }, [phase, game?.marketNegotiations, game?.freeAgents, game?.playerTeam?.riders?.length]);
  // En "Completar plantilla" no hay un próximo GP que esperar: la oferta a
  // un agente libre que seguía sin respuesta (hecha antes de llegar a esta
  // pantalla) se resuelve en el momento. Una sola vez por oferta.
  const forcedOfferIdsRef = useRef(new Set());
  useEffect(() => {
    if (phase !== "complete-roster" || !game?.playerTeam) return;
    const waiting = (n) => n.toTeamId === "player" && n.kind === "signing" && n.status === "pending_rider" && !n.fromTeamId
      && !forcedOfferIdsRef.current.has(n.id) && (game.freeAgents || []).some((r) => r.id === n.riderId);
    const ids = (game.marketNegotiations || []).filter(waiting).map((n) => n.id);
    if (!ids.length) return;
    ids.forEach((id) => forcedOfferIdsRef.current.add(id));
    setGame((g) => (g ? resolveRosterNegotiationsNow(g, g.marketNegotiations || [], (n) => ids.includes(n.id)) : g));
  }, [phase, game?.marketNegotiations]);
  const [pendingSeatSelection, setPendingSeatSelection] = useState(null);
  const [pendingSeasonBikeReveal, setPendingSeasonBikeReveal] = useState(false);
  const [topProfileModal, setTopProfileModal] = useState(null);
  const [preseasonState, setPreseasonState] = useState(null);
  // Rueda de prensa del GP gestionado: preguntas pendientes y, al
  // terminar, la clasificación arranca ya con la moral actualizada
  const [pressSession, setPressSession] = useState(null);
  const [pressDoneStart, setPressDoneStart] = useState(false);

  const storageOk = typeof window !== "undefined" && window.storage;
  const inGame = phase === "season" || phase === "press" || phase === "qualifying" || phase === "tyres" || phase === "sprint" || phase === "result" || phase === "seasonend" || phase === "market" || phase === "career-offers" || phase === "market-summary" || phase === "substitute-select" || phase === "preseason" || phase === "test" || phase === "live-race" || phase === "worldsbk-race1" || phase === "worldsbk-superpole";

  // Derived reads from `game` (used by all the gameplay logic below,
  // exactly like the individual useState values they replace).
  const category = game?.category;
  const managerName = game?.managerName ?? "";
  const playerTeam = game?.playerTeam ?? null;
  const rivalTeams = game?.rivalTeams ?? [];
  const otherCategories = game?.otherCategories ?? {};
  const freeAgents = game?.freeAgents ?? [];
  const round = game?.round ?? 0;
  const seasonNumber = game?.seasonNumber ?? 1;
  // Edad de todos los pilotos = año de la temporada − año de nacimiento
  // (utils/riderAge.js): al empezar, al cargar, en cada cambio de temporada
  // y de fase (la pretemporada de MotoGP rehace los equipos al empezar)
  const hasGame = !!game?.playerTeam;
  useEffect(() => {
    if (hasGame) setGame((g) => syncRiderAges(g));
  }, [hasGame, seasonNumber, phase]);
  const budget = game?.budget ?? 0;
  const riderStandings = game?.riderStandings ?? {};
  const riderWins = game?.riderWins ?? {};
  const riderPodiums = game?.riderPodiums ?? {};
  const sprintWins = game?.sprintWins ?? {};
  const seasonArchive = game?.seasonArchive ?? [];
  const retiredRiders = game?.retiredRiders ?? [];
  const sprintPodiums = game?.sprintPodiums ?? {};
  const teamStandings = game?.teamStandings ?? {};
  const lastResult = game?.lastResult ?? null;
  const lastEconomySummary = game?.lastEconomySummary ?? null;
  const seasonEconomyTotals = game?.seasonEconomyTotals ?? null;
  const economyLog = game?.economyLog ?? [];
  const gpHistory = game?.gpHistory ?? [];
  const marketRumors = game?.marketRumors ?? [];
  const marketNegotiations = game?.marketNegotiations ?? [];
  const seasonEvents = game?.seasonEvents ?? [];
  const careerOffers = game?.careerOffers ?? [];
  const marketSummary = game?.marketSummary ?? null;
  const notifications = game?.notifications ?? emptyNotifications();
  const pendingSubstitution = game?.pendingSubstitution ?? null;
  const pendingQualifying = game?.pendingQualifying ?? null;
  const pendingTyreSession = game?.pendingTyreSession ?? null;
  const pendingSprintResult = game?.pendingSprintResult ?? null;
  const pendingSprintForHistory = game?.pendingSprintForHistory ?? null;
  const pendingWorldSbkRace1 = game?.pendingWorldSbkRace1 ?? null;
  const pendingWorldSbkRace1ForHistory = game?.pendingWorldSbkRace1ForHistory ?? null;
  const pendingSuperpoleRace = game?.pendingSuperpoleRace ?? null;
  const pendingSuperpoleRaceForHistory = game?.pendingSuperpoleRaceForHistory ?? null;
  const pendingQualifyingForHistory = game?.pendingQualifyingForHistory ?? null;
  const pendingLiveRace = game?.pendingLiveRace ?? null;
  const scale = category ? CATEGORY_DATA[category].scale : 1;

  /* Thin "setter" wrappers so all the existing gameplay logic below can
     keep calling setPlayerTeam(...), setBudget(x => x - cost), etc. exactly
     as before — each one just patches a single field of `game` instead of
     its own independent useState. Using the functional setGame form means
     several of these can be called back-to-back in the same event handler
     (as runRace/runSeasonTransition do) without reading stale data. */
  function makeFieldSetter(key) {
    return (updater) => {
      setGame((g) => {
        if (!g) return g;
        const nextValue = typeof updater === "function" ? updater(g[key]) : updater;
        return { ...g, [key]: nextValue };
      });
    };
  }
  const setCategory = makeFieldSetter("category");
  const setPlayerTeam = makeFieldSetter("playerTeam");
  const setRivalTeams = makeFieldSetter("rivalTeams");
  const setOtherCategories = makeFieldSetter("otherCategories");
  // Los atributos del mánager viajan con su equipo (playerTeam.managerAttrs)
  // para que las fórmulas que solo reciben el equipo (I+D, ojeo, prensa,
  // fichajes) los tengan a mano. Se copian también al cambiar de equipo.
  // En Modo Carrera también la reputación (playerTeam.managerRep).
  useEffect(() => {
    if (!game?.playerTeam) return;
    const wantAttrs = game.manager?.attrs;
    const wantRep = game.gameMode === "career" ? game.career?.reputation : undefined;
    if (game.playerTeam.managerAttrs === wantAttrs && game.playerTeam.managerRep === wantRep) return;
    setGame((g) => {
      if (!g?.playerTeam) return g;
      const a = g.manager?.attrs;
      const r = g.gameMode === "career" ? g.career?.reputation : undefined;
      if (g.playerTeam.managerAttrs === a && g.playerTeam.managerRep === r) return g;
      return { ...g, playerTeam: { ...g.playerTeam, managerAttrs: a, managerRep: r } };
    });
  }, [game?.manager?.attrs, game?.career?.reputation, game?.playerTeam]);
  // MotoGP-only: manufacturer name -> that manufacturer's factory bike
  // attributes, frozen at the exact moment each season closes — the
  // real source of truth for the "previous"-tier seats (see
  // data/motogpBikeTiers.js), which are meant to be genuinely last
  // year's factory spec, not a live approximation. Captured once per
  // season transition, right before the new season's bikes are set —
  // see runSeasonTransition's own snapshotFactoryBikes call below.
  const manufacturerPreviousBikes = game?.manufacturerPreviousBikes ?? {};
  const setManufacturerPreviousBikes = makeFieldSetter("manufacturerPreviousBikes");
  // MotoGP-only: manufacturer name -> queued factory dev packages
  // waiting out their 2-GP delay before reaching that manufacturer's
  // customerTop teams — see data/motogpBikeTiers.js's own
  // advanceMotoGpCustomerQueue for the whole mechanic.
  const manufacturerCustomerQueue = game?.manufacturerCustomerQueue ?? {};
  // The LIVE seat-tier layout — starts identical to
  // DEFAULT_MOTOGP_BIKE_TIERS but can be reshuffled by
  // reassignCustomerTopSeats at each season's close (see
  // runSeasonTransition). Every motogpBikeTiers.js function already
  // defaults to DEFAULT_MOTOGP_BIKE_TIERS on its own, so a save from
  // before this field existed just keeps behaving exactly as it did —
  // this is only ever passed explicitly once reassignment is
  // actually in play.
  const motogpSeatTiers = game?.motogpSeatTiers ?? DEFAULT_MOTOGP_BIKE_TIERS;
  const setMotogpSeatTiers = makeFieldSetter("motogpSeatTiers");
  const setFreeAgents = makeFieldSetter("freeAgents");
  const setRound = makeFieldSetter("round");
  const setSeasonNumber = makeFieldSetter("seasonNumber");
  const setBudget = makeFieldSetter("budget");

  // Every discretionary money movement (an upgrade, a signing, a
  // reduction refund…) goes through here instead of a bare setBudget —
  // same budget change as before, plus one entry appended to
  // `economyLog`, which is what the Economía panel's ledger view
  // actually reads. Capped to the last 100 entries so a very long
  // career doesn't grow this without bound.
  function logMoneyMovement(label, amount) {
    setGame((g) => (g ? {
      ...g,
      budget: (g.budget || 0) + amount,
      economyLog: [...(g.economyLog || []).slice(-99), { round: g.round, seasonNumber: g.seasonNumber, label, amount }],
    } : g));
  }
  const setRiderStandings = makeFieldSetter("riderStandings");
  const setRiderWins = makeFieldSetter("riderWins");
  const setRiderPodiums = makeFieldSetter("riderPodiums");
  const setSprintWins = makeFieldSetter("sprintWins");
  const setSeasonArchive = makeFieldSetter("seasonArchive");
  const setRetiredRiders = makeFieldSetter("retiredRiders");
  const setSprintPodiums = makeFieldSetter("sprintPodiums");
  const setTeamStandings = makeFieldSetter("teamStandings");
  const setLastResult = makeFieldSetter("lastResult");
  const setSeasonEvents = makeFieldSetter("seasonEvents");
  const setMarketNegotiations = makeFieldSetter("marketNegotiations");
  const setMarketRumors = makeFieldSetter("marketRumors");
  const setSeasonEconomyTotals = makeFieldSetter("seasonEconomyTotals");
  const setCareerOffers = makeFieldSetter("careerOffers");
  const setMarketSummary = makeFieldSetter("marketSummary");
  const setNotifications = makeFieldSetter("notifications");
  const setPendingSubstitution = makeFieldSetter("pendingSubstitution");

  /* Each of the three categories keeps its own independent, chronological
     history (newest first, capped at 50) — MotoGP news never mixes with
     Moto2 or Moto3 news, and switching tabs never touches the others'
     history. Events are only ever appended when something actually
     happens (a race, a market resolution), never recomputed on render. */
  // Fondo de I+D de tu equipo para la temporada: se crea al empezar la
  // partida (o al cargar una anterior) y se repone cada invierno, cuando
  // la moto nueva lo deja en blanco (rolloverBike)
  useEffect(() => {
    if (!game?.playerTeam || game.playerTeam.devFund != null) return;
    setGame((g) => {
      if (!g?.playerTeam || g.playerTeam.devFund != null) return g;
      const cat = g.category;
      const fund = regulationsFor(cat).singleMake ? 0
        : seasonDevFund(g.playerTeam, isRestrictedMotoGpSatellite(g.playerTeam, cat, g.motogpSeatTiers ?? DEFAULT_MOTOGP_BIKE_TIERS), g.budget || 0);
      return { ...g, playerTeam: { ...g.playerTeam, devFund: fund } };
    });
  }, [game?.playerTeam?.devFund, game?.playerTeam?.id, game?.category]);

  // Bolsa de personal técnico libre: se crea la primera vez (partida
  // nueva o guardada antes de que existiera)
  useEffect(() => {
    if (game && !Array.isArray(game.staffPool)) setGame((g) => (g && !Array.isArray(g.staffPool) ? { ...g, staffPool: topUpStaffPool([]), staffOffers: g.staffOffers || [] } : g));
    // Bolsa de una partida anterior a la dirección deportiva con personas
    else if (game && !game.staffPool.some((m) => m.role === "dd" || m.role === "scout")) setGame((g) => (g ? { ...g, staffPool: ensurePoolHasSportingStaff(g.staffPool) } : g));
  }, [game]);

  function pushNotifications(items) {
    if (!items || !items.length) return;
    setNotifications((prev) => mergeNotificationItems(prev, items, category));
  }

  function openProfile(rider, teamName, categoryKey) {
    setProfileTarget({ rider, teamName, categoryKey });
    setTopProfileModal("rider");
  }

  /* profileTarget is a snapshot taken at the moment a name was clicked.
     Re-resolve it against the live game state every render so actions
     like renewing or firing a contract show up immediately instead of
     needing the profile to be closed and reopened. */
  function resolveLiveProfileTarget() {
    if (!profileTarget) return null;
    const id = profileTarget.rider.id;
    if (playerTeam) {
      const own = findInTeamRoster(playerTeam, id);
      if (own) return { rider: own, teamName: teamDisplayName(playerTeam), categoryKey: category, team: playerTeam };
    }
    for (const t of rivalTeams) {
      const found = findInTeamRoster(t, id);
      if (found) return { rider: found, teamName: teamDisplayName(t), categoryKey: category, team: t };
    }
    for (const [key, catState] of Object.entries(otherCategories)) {
      for (const t of catState.teams) {
        const found = findInTeamRoster(t, id);
        if (found) return { rider: found, teamName: teamDisplayName(t), categoryKey: key, team: t };
      }
    }
    const fa = freeAgents.find((r) => r.id === id);
    if (fa) return { rider: fa, teamName: "Agente libre", categoryKey: profileTarget.categoryKey, team: null };
    return profileTarget;
  }

  function openTeamProfile(team, categoryKey) {
    setTeamProfileTarget({ teamId: team.id, categoryKey });
    setTopProfileModal("team");
  }

  /* All of one category's teams, regardless of whether that's the
     player's own currently-active category (playerTeam + rivalTeams)
     or a background one (otherCategories[catKey].teams) — the same
     "which bucket is this category's roster actually in" check
     findTeamById already does, just returning the whole list instead
     of searching it for one id. */
  function allTeamsInCategory(catKey) {
    if (catKey === category) return [playerTeam, ...rivalTeams].filter(Boolean);
    return otherCategories[catKey]?.teams || [];
  }

  function openManufacturerProfile(manufacturer, categoryKey) {
    setManufacturerProfileTarget({ manufacturer, categoryKey });
    setTopProfileModal("manufacturer");
  }

  /* Called once the manufacturer negotiation screen has its own
     answer — only a "favorable" outcome actually changes anything
     (see applyManufacturerRequestSuccess's own comment for what each
     request type does); anything else is just a "no" the player
     already saw play out in the dialogue, nothing further to apply
     here. Deliberately only ever acts on the player's OWN team — the
     AI's satellite teams don't run this same negotiation flow at all
     yet (see this session's own earlier design notes: "IA activa"
     for the seat-tier side of things is already built into
     reassignCustomerTopSeats, but the manufacturer-conversation UI
     itself is a player-facing tool only, for now). */
  function resolveManufacturerRequest(requestType, outcome, targetManufacturer, offeredBikes, zone) {
    // La confianza de tu fábrica: apretarla, que te diga que no o que se
    // entere de que hablas con otras marcas tiene su coste
    if (game?.factoryRelation) {
      const { rel, note } = afterFactoryRequest(game.factoryRelation, requestType, zone || (outcome ? "favorable" : "frio"), round, seasonNumber);
      setGame((g) => (g ? { ...g, factoryRelation: rel, notifications: note ? mergeNotificationItems(g.notifications, [{ type: "market", category: "motogp", text: note }], g.category) : g.notifications } : g));
    }
    if (!outcome) return;
    const { team, motogpSeatTiers: nextTiers } = applyManufacturerRequestSuccess(requestType, playerTeam, motogpSeatTiers, category, targetManufacturer, offeredBikes);
    setPlayerTeam(() => team);
    setMotogpSeatTiers(nextTiers);
  }

  /* The player's own choice from SeatSelectionScreen, overriding
     whatever reassignCustomerTopSeats already applied automatically
     as the default a moment earlier in runSeasonTransition — selected
     is a Set of "teamName::seatIndex" keys (exactly customerTopSlots
     of them, enforced by the screen itself), everyone else in that
     manufacturer's own candidate pool goes to "previous". */
  function confirmSeatSelection(selectedKeys) {
    if (!pendingSeatSelection) return;
    setMotogpSeatTiers((tiers) => {
      const next = { ...tiers };
      pendingSeatSelection.candidates.forEach((c) => {
        const key = `${c.teamName}::${c.seatIndex}`;
        const tier = selectedKeys.has(key) ? "customerTop" : "previous";
        next[c.teamName] = (next[c.teamName] || []).map((t, i) => (i === c.seatIndex ? tier : t));
      });
      return next;
    });
    // Bug fixed: same reasoning as reassignCustomerTopSeats' own
    // comment — a seat the player just promoted here needs its bike
    // synced to the factory's own current spec too, not left carrying
    // over whatever it had before. This screen only ever shows for
    // the player controlling the manufacturer's OWN factory team, so
    // playerTeam.bike IS that reference value directly.
    const promotedTeamNames = new Set(
      pendingSeatSelection.candidates
        .filter((c) => selectedKeys.has(`${c.teamName}::${c.seatIndex}`) && c.tier !== "customerTop")
        .map((c) => c.teamName)
    );
    if (promotedTeamNames.size) {
      setRivalTeams((prev) => prev.map((t) => (promotedTeamNames.has(t.name) ? { ...t, bike: playerTeam.bike } : t)));
    }
    setPendingSeatSelection(null);
  }

  /* SeasonBikeRevealScreen's own "Empezar la temporada" — swapped is
     only ever true if the player actually used the "Intercambiar
     motos" toggle on a split team; reordering team.riders[0]/[1] is
     the whole trick, since bike tier is keyed by seat INDEX, not
     rider identity (see data/motogpBikeTiers.js's own header comment
     on why), so swapping the array order is the same thing as
     swapping who's riding which spec. */
  function confirmSeasonBikeReveal(swapped) {
    if (swapped && playerTeam?.riders?.length === 2) {
      setPlayerTeam((t) => ({ ...t, riders: [t.riders[1], t.riders[0]] }));
    }
    setPendingSeasonBikeReveal(false);
  }

  /* Recomputed live every render, same reasoning as
     resolveLiveTeamProfileTarget below — a manufacturer's own roster
     within a category isn't a single id to look up, it's "every team
     in this category whose .manufacturer matches", so there's nothing
     to store beyond the manufacturer name + category itself. */
  function resolveLiveManufacturerProfileTarget() {
    if (!manufacturerProfileTarget) return null;
    const { manufacturer, categoryKey } = manufacturerProfileTarget;
    const teams = allTeamsInCategory(categoryKey).filter((t) => t.manufacturer === manufacturer);
    return { manufacturer, categoryKey, teams };
  }

  /* Same idea as resolveLiveProfileTarget: re-resolve the team by id
     against live state every render so budget/development/roster changes
     show up immediately without needing to close and reopen the modal. */
  function resolveLiveTeamProfileTarget() {
    if (!teamProfileTarget) return null;
    const { teamId, categoryKey } = teamProfileTarget;
    if (categoryKey === category) {
      const seasonStats = { riderStandings, riderWins, riderPodiums, seasonNumber };
      if (playerTeam && playerTeam.id === teamId) return { team: playerTeam, categoryKey, ...seasonStats };
      const rival = rivalTeams.find((t) => t.id === teamId);
      if (rival) return { team: rival, categoryKey, ...seasonStats };
    }
    const catState = otherCategories[categoryKey];
    if (catState) {
      const found = catState.teams.find((t) => t.id === teamId);
      if (found) return { team: found, categoryKey, riderStandings: catState.riderStandings, riderWins: catState.riderWins, riderPodiums: catState.riderPodiums, seasonNumber: catState.seasonNumber ?? seasonNumber };
    }
    return null;
  }

  function getUpperCategory(catKey) {
    return CATEGORY_ORDER.find((k) => CATEGORY_DATA[k].lower === catKey) || null;
  }

  /* Look up a rider's live object anywhere in the currently loaded world,
     given the category they belong to (used from standings lists, which
     only keep id/name/points). */
  function findRiderInCategory(catKey, id) {
    if (catKey === category) {
      const own = playerTeam ? findInTeamRoster(playerTeam, id) : null;
      if (own) return { rider: own, teamName: teamDisplayName(playerTeam) };
      for (const t of rivalTeams) {
        const found = findInTeamRoster(t, id);
        if (found) return { rider: found, teamName: teamDisplayName(t) };
      }
      return null;
    }
    const catState = otherCategories[catKey];
    if (!catState) return null;
    for (const t of catState.teams) {
      const found = findInTeamRoster(t, id);
      if (found) return { rider: found, teamName: teamDisplayName(t) };
    }
    return null;
  }

  // Contexto para la confianza con la moto (utils/bikeConfidence.js): con
  // él, cada piloto corre con la de la moto que lleva ahora
  function confCtx(categoryKey) {
    return categoryKey === "motogp"
      ? { categoryKey, seasonNumber, round, seatTiers: motogpSeatTiers, previousBikes: manufacturerPreviousBikes }
      : { categoryKey, seasonNumber, round };
  }

  /* Para las clasificaciones: quien puntuó en una categoría puede no estar
     ya en ninguno de sus equipos (un sustituto que terminó y volvió a los
     libres, un cedido que regresó a su campeonato, un piloto despedido o
     retirado). Se le busca donde esté ahora, para dibujar su fila con foto
     y bandera y poder abrir su perfil. */
  function findRiderForStandings(catKey, id) {
    const here = findRiderInCategory(catKey, id);
    if (here) return { ...here, categoryKey: catKey };
    const freeAgent = freeAgents.find((r) => r.id === id);
    if (freeAgent) return { rider: freeAgent, teamName: "Agente libre", categoryKey: catKey };
    for (const ck of CATEGORY_ORDER) {
      if (ck === catKey) continue;
      const elsewhere = findRiderInCategory(ck, id);
      if (elsewhere) return { ...elsewhere, categoryKey: ck };
    }
    const retired = retiredRiders.find((r) => r.id === id);
    if (retired) return { rider: retired, teamName: retired.lastTeamName || tx("Retirado"), categoryKey: retired.lastCategoryKey ?? null };
    return null;
  }

  /* Shared lookups for the market negotiation engine (utils/marketNegotiations.js):
     find a team or a rider by id within a given category, regardless of
     whether that category is the one currently being played. */
  function findTeamById(teamId, catKey) {
    if (!teamId) return null;
    if (playerTeam && playerTeam.id === teamId) return playerTeam;
    if (catKey === category) {
      const own = rivalTeams.find((t) => t.id === teamId);
      if (own) return own;
    } else {
      const there = (otherCategories[catKey]?.teams || []).find((t) => t.id === teamId);
      if (there) return there;
    }
    // Si no está en esa categoría (una negociación entre categorías), en cualquiera
    return rivalTeams.find((t) => t.id === teamId)
      || Object.values(otherCategories || {}).flatMap((c) => c?.teams || []).find((t) => t.id === teamId) || null;
  }

  function findRiderById(riderId, catKey) {
    const found = findRiderInCategory(catKey, riderId);
    if (found) return found.rider;
    const free = freeAgents.find((r) => r.id === riderId);
    if (free) return free;
    // Un piloto que negocia con otra categoría sigue en la suya
    for (const ck of [category, ...Object.keys(otherCategories || {})]) {
      if (ck === catKey) continue;
      const elsewhere = findRiderInCategory(ck, riderId);
      if (elsewhere) return elsewhere.rider;
    }
    return null;
  }

  // Sporting Director upgrades and scouting missions both tick forward
  // every week, exactly like Factory/Staff/R&D — a rest week is no
  // different from a race week for either. Shared here since every
  // caller of processTeamWeeklyProgress (player, rivals, background
  // categories) needs the exact same two steps run right alongside it.
  function withScoutingAdvanced(team) {
    const { team: afterUpgrade, arrival } = advanceSportingDirectorUpgrade(team);
    const { team: afterMissions } = advanceScoutMissions(afterUpgrade, findRiderById);
    return { team: afterMissions, sportingDirectorArrival: arrival };
  }

  /* Opens a rider's profile purely from an id + category — shared by the
     negotiation-click handler below and by clickable names inside
     market rumors. */
  function openRiderProfileById(riderId, categoryKey) {
    const found = findRiderInCategory(categoryKey, riderId);
    if (found) { openProfile(found.rider, found.teamName, categoryKey); return; }
    const freeAgent = freeAgents.find((r) => r.id === riderId);
    if (freeAgent) { openProfile(freeAgent, "Agente libre", categoryKey || freeAgent._fromCategoryKey || null); return; }
    // Fallback for anyone clicking a rider from an OLD record (season
    // history, a former teammate's later career...) — the categoryKey
    // that made sense back then might not be where they are now (they
    // could have been promoted, demoted, or moved sideways since), so
    // this tries every other category before giving up rather than
    // silently doing nothing.
    for (const ck of CATEGORY_ORDER) {
      if (ck === categoryKey) continue;
      const foundElsewhere = findRiderInCategory(ck, riderId);
      if (foundElsewhere) { openProfile(foundElsewhere.rider, foundElsewhere.teamName, ck); return; }
    }
    // Last resort: a rider who's retired since whichever record this
    // click came from — their profile stays available on purpose (see
    // resolveSeasonMarketAcrossCategories's retiredRiders output), just
    // without a Contrato tab, since there's no contract to show anymore.
    const retired = retiredRiders.find((r) => r.id === riderId);
    if (retired) { openProfile(retired, retired.lastTeamName || tx("Retirado"), retired.lastCategoryKey ?? null); return; }
  }

  /* Opens a team's profile purely from an id + category — same idea for
     clickable team names inside rumors. */
  function openTeamProfileById(teamId, categoryKey) {
    const team = findTeamById(teamId, categoryKey);
    if (team) openTeamProfile(team, categoryKey);
  }

  /* Opens the same rider profile (and, when relevant, the same
     negotiation form) from a row in the "Ofertas" panel — a
     contraoferta is just another reason to look at that rider's
     profile, not a separate screen. */
  function openProfileFromNegotiation(neg) {
    openRiderProfileById(neg.riderId, neg.categoryKey);
  }

  async function loadAllSlots() {
    const next = Object.fromEntries(SAVE_SLOT_IDS.map((n) => [n, null]));
    if (!storageOk) { setSlotsMeta(next); return; }
    for (const n of SAVE_SLOT_IDS) {
      try {
        const res = await window.storage.get(`mbman-slot-${n}`, false);
        if (res && res.value) next[n] = JSON.parse(res.value);
      } catch (e) { /* empty slot — this is expected and not an error */ }
    }
    setSlotsMeta(next);
  }

  function goHome() {
    setPhase("home");
    setGame(null);
  }

  function goQuick() {
    setGameMode("quick");
    loadAllSlots();
    setPhase("slotpick-new");
  }

  function goCareer() {
    setGameMode("career");
    loadAllSlots();
    setPhase("slotpick-new");
  }

  function goLoadMenu() {
    loadAllSlots();
    setPhase("loadslots");
  }

  function pickSlotForNewGame(n) {
    setActiveSlot(n);
    openManagerSelect();
  }

  // Antes de cualquier partida nueva, el mánager: uno guardado o uno nuevo
  async function openManagerSelect() {
    setPhase("manager-select");
    setManagerProfilesLoading(true);
    setManagerProfiles(await loadManagerProfiles());
    setManagerProfilesLoading(false);
  }

  function selectManagerProfile(profile) {
    setDraftManager(profile);
    setDraftManagerName(profile.name);
    if (gameMode === "quick") setPhase("setup");
    else submitCareerName(profile.name);
  }

  async function createManagerProfileAndContinue(profile) {
    setManagerProfiles(await saveManagerProfile(profile));
    selectManagerProfile(profile);
  }

  // Corregir nombre, nacionalidad o cara de un mánager ya creado
  const [editingManager, setEditingManager] = useState(null);
  function openManagerEdit(profile) {
    setEditingManager(profile);
    setPhase("manager-edit");
  }
  async function saveEditedManagerProfile(profile) {
    setManagerProfiles(await saveManagerProfile(profile));
    setEditingManager(null);
    setPhase("manager-select");
  }

  async function removeManagerProfile(id) {
    setManagerProfiles(await deleteManagerProfile(id));
  }

  const ONBOARDING_PHASES = ["home", "setup", "career-name", "career-picker", "slotpick-new", "loadslots", "manager-select", "manager-create", "manager-edit"];

  function loadFromSlot(n, data) {
    setActiveSlot(n);
    const restoredGameMode = data.gameMode || "quick";
    setGameMode(restoredGameMode);

    // Compatibility: a save made before a feature existed (techBase,
    // factory, staff, warehouse fields added along the way...) still
    // needs to load into a fully valid team shape. This reuses the exact
    // same repair pass already trusted at season-end — no separate
    // "load-time" normalization logic to keep in sync with it.
    const category = data.category || "moto3";
    // A team's `id` encodes its fixed position in that category's static
    // roster (`${categoryKey}-team-${i}`, from instantiateTeams) — a far
    // more reliable way to re-link a loaded team to its current static
    // definition than matching by `.name`, which can (and did: Reds
    // Racing used to be stored as "Reds Fantic Racing") change between
    // sessions as team data gets corrected. Without this, a save made
    // before `nameTemplate` existed — or before a team's base name was
    // fixed — would load with neither, and `teamDisplayName` would show
    // whatever raw `.name` happened to be frozen in that save forever,
    // no matter what the player did with sponsors afterward.
    const staticTeamDataForCategory = (catKey, teamId, logoId) => staticTeamDataFor(CATEGORY_DATA, catKey, teamId, logoId);
    const backfillPrestige = (t, catKey) => {
      if (!t) return t;
      // A save from before "suspensión" was renamed to "freno" still has
      // bike.suspension instead of bike.freno — migrate it here so every
      // team's bike shape is current the moment it loads.
      let migratedBike = t.bike;
      if (migratedBike && migratedBike.freno == null && migratedBike.suspension != null) {
        const { suspension, ...rest } = migratedBike;
        migratedBike = { ...rest, freno: suspension };
      }
      const withBike = migratedBike === t.bike ? t : { ...t, bike: migratedBike };
      const staticData = staticTeamDataForCategory(catKey, withBike.id, withBike.logoId);
      const withManufacturer = withBike.manufacturer
        ? withBike
        : { ...withBike, manufacturer: staticData?.manufacturer ?? CATEGORY_DATA[catKey]?.teams?.find((td) => td.name === withBike.name)?.manufacturer };
      // Always re-synced from the current static data, never left as
      // whatever was frozen in the save: a team's swappable-sponsor
      // template (or the lack of one) isn't something the player's
      // save should be able to get permanently stuck on.
      // Salvo un equipo renombrado en la partida (un antiguo oficial que pasa
      // a satélite): su plantilla es suya, y la de los datos le devolvería
      // el nombre de la marca que dejó MotoGP
      // Partidas de antes: el antiguo oficial convertido se llamaba "Yamaha
      // Racing Team" sin marcarse como renombrado, y al cargar recuperaba la
      // plantilla de los datos ("Honda HRC {sponsor}") aunque ya fuera Yamaha
      // ("Independent Racing …", de la primera versión, tampoco tenía logo):
      // toman una identidad fija del pool (data/renamedTeamPool.js)
      const legacyRenamed = catKey === "motogp" && !withManufacturer.poolBase && (withManufacturer.renamed
        || (/^.+ Racing Team( \d+)?$/.test(withManufacturer.name || "") && !(CATEGORY_DATA.motogp?.teams || []).some((td) => td.name === withManufacturer.name)));
      const withRename = legacyRenamed ? { ...withManufacturer, ...poolIdentityFields(poolIdentityFor(withManufacturer.id + withManufacturer.name)) } : withManufacturer;
      const withNameTemplate = withRename.renamed ? withRename : { ...withRename, nameTemplate: staticData?.nameTemplate ?? null };
      const withTeam = ensureSponsors(ensureTeamPrestige(withNameTemplate, catKey));
      return { ...withTeam, riders: withTeam.riders.map((r) => ensureRiderPrestige(r, catKey)) };
    };
    const playerTeam = data.playerTeam
      ? backfillPrestige(validateAndRepairTeams([data.playerTeam], CATEGORY_DATA[category]?.scale ?? 1, category).teams[0], category)
      : null;
    const rivalTeams = validateAndRepairTeams(data.rivalTeams || [], CATEGORY_DATA[category]?.scale ?? 1, category).teams.map((t) => backfillPrestige(t, category));
    const otherCategories = {};
    // Bug fixed: this used to trust data.otherCategories completely,
    // with no check that it never also contains the currently PLAYED
    // category — but that category's own data only ever belongs in
    // playerTeam/rivalTeams above, never also here. If a save somehow
    // ended up with both at once (an inconsistency from an older
    // version, or any bug anywhere that saved both), every rider in
    // that category would show up twice everywhere rosters get
    // aggregated across categories (most visibly the advanced search —
    // see components/RiderMarket.jsx's own dedup safety net, which
    // only ever exists because this could otherwise happen). Loading
    // now repairs it going forward instead of carrying the duplicate
    // forever on every subsequent load.
    Object.entries(data.otherCategories || {}).forEach(([key, catState]) => {
      if (key === category) return;
      const { teams } = validateAndRepairTeams(catState?.teams || [], CATEGORY_DATA[key]?.scale ?? 1, key);
      otherCategories[key] = { ...catState, teams: teams.map((t) => backfillPrestige(t, key)) };
    });

    // Real MotoGP factory test riders (see utils/testRiders.js's own
    // comment) — run as part of this same load-time repair pass, same
    // reasoning as backfillPrestige right above: a save from before
    // this feature existed needs this filled in on load, exactly once,
    // idempotently (a team that already has its own testRider is left
    // untouched entirely).
    let repairedFreeAgents = data.freeAgents || [];
    let finalPlayerTeamLoaded = playerTeam;
    let finalRivalTeamsLoaded = rivalTeams;
    if (category === "motogp" && playerTeam) {
      const seeded = seedMotoGpTestRiders([playerTeam, ...rivalTeams], repairedFreeAgents, CATEGORY_DATA.motogp.scale);
      finalPlayerTeamLoaded = seeded.teams[0];
      finalRivalTeamsLoaded = seeded.teams.slice(1);
      repairedFreeAgents = seeded.freeAgents;
    } else if (otherCategories.motogp) {
      const seeded = seedMotoGpTestRiders(otherCategories.motogp.teams, repairedFreeAgents, CATEGORY_DATA.motogp.scale);
      otherCategories.motogp = { ...otherCategories.motogp, teams: seeded.teams };
      repairedFreeAgents = seeded.freeAgents;
    }
    // Partidas guardadas con un probador que además figuraba como agente
    // libre (la red de seguridad del cambio de temporada no los veía): se
    // queda solo en su equipo
    {
      const testerIds = new Set([finalPlayerTeamLoaded?.testRider?.id, ...(finalRivalTeamsLoaded || []).map((t) => t.testRider?.id),
        ...Object.values(otherCategories).flatMap((cat) => (cat.teams || []).map((t) => t.testRider?.id))].filter(Boolean));
      if (testerIds.size) repairedFreeAgents = (repairedFreeAgents || []).filter((r) => !testerIds.has(r.id));
    }

    // See ensureIdCounterAbovePersistedIds's own comment: without this,
    // any rider created after this load (almost always a regen) could
    // get an id that collides with one already in the save, since the
    // in-memory counter that hands out ids always restarts at 0 on
    // every load. Collects every rider id currently in this save —
    // main rosters, substitutes, and the free-agent pool — across all
    // categories, not just the one being played.
    const allPersistedRiderIds = [];
    const collectIds = (t) => {
      if (!t) return;
      (t.riders || []).forEach((r) => allPersistedRiderIds.push(r.id));
      Object.values(t.substitutes || {}).forEach((s) => allPersistedRiderIds.push(s.id));
      if (t.testRider) allPersistedRiderIds.push(t.testRider.id);
    };
    collectIds(finalPlayerTeamLoaded);
    finalRivalTeamsLoaded.forEach(collectIds);
    Object.values(otherCategories).forEach((cat) => (cat.teams || []).forEach(collectIds));
    (repairedFreeAgents || []).forEach((r) => allPersistedRiderIds.push(r.id));
    // Retirados y archivo también: un id que ya existió no se reutiliza
    (data.retiredRiders || []).forEach((r) => allPersistedRiderIds.push(r.id));
    (data.seasonArchive || []).forEach((e) => Object.values(e?.categories || {}).forEach((c) => (c?.riders || []).forEach((r) => allPersistedRiderIds.push(r.id))));
    ensureIdCounterAbovePersistedIds(allPersistedRiderIds);

    // Categorías nuevas (p. ej. Moto3 Junior) en una partida guardada
    // antes de que existieran: se crean desde cero, después de reservar
    // los ids ya usados para que no choquen
    const missingCategories = CATEGORY_ORDER.filter((k) => k !== category && !otherCategories[k]);
    missingCategories.forEach((k) => { otherCategories[k] = freshCategoryState(k, data.seasonNumber ?? 1); });
    if (missingCategories.includes("moto3junior")) repairedFreeAgents = [...(repairedFreeAgents || []), ...seedMoto3JuniorFreeAgents()];
    if (missingCategories.includes("moto2ech")) repairedFreeAgents = [...(repairedFreeAgents || []), ...seedMoto2EchFreeAgents()];
    if (missingCategories.includes("moto4ec")) repairedFreeAgents = [...(repairedFreeAgents || []), ...seedMoto4EcFreeAgents()];
    if (missingCategories.includes("r3cup")) repairedFreeAgents = [...(repairedFreeAgents || []), ...seedR3CupFreeAgents()];
    if (missingCategories.includes("stockech")) repairedFreeAgents = [...(repairedFreeAgents || []), ...seedStockEchFreeAgents()];
    // Quien ya existía como libre y ahora tiene equipo en la categoría
    // nueva (Eduardo Gutiérrez → Team Laglisse) no puede estar en los dos
    // sitios: se queda en su equipo
    if (missingCategories.length) {
      const keyOf = (r) => `${r.name}|${r.photoId}`;
      // Si en esta partida ya corre en otro equipo, se queda allí
      const placedKeys = new Set([finalPlayerTeamLoaded, ...(finalRivalTeamsLoaded || []),
        ...Object.entries(otherCategories).filter(([k]) => !missingCategories.includes(k)).flatMap(([, c]) => c.teams || [])]
        .filter(Boolean).flatMap((t) => (t.riders || []).map(keyOf)));
      missingCategories.forEach((k) => {
        otherCategories[k] = { ...otherCategories[k], teams: otherCategories[k].teams.map((t) => ({ ...t, riders: t.riders.filter((r) => !placedKeys.has(keyOf(r))) })) };
      });
      const newKeys = new Set(missingCategories.flatMap((k) => (otherCategories[k].teams || []).flatMap((t) => t.riders.map(keyOf))));
      repairedFreeAgents = (repairedFreeAgents || []).filter((r) => !newKeys.has(keyOf(r)));
      // La plaza de quien se ha quedado en su equipo de esta partida la
      // ocupa el mejor libre que pueda correr en esa categoría
      missingCategories.forEach((k) => {
        otherCategories[k] = { ...otherCategories[k], teams: otherCategories[k].teams.map((t) => {
          let riders = t.riders;
          while (riders.length < rosterSize(t)) {
            const pick = [...(repairedFreeAgents || [])].filter((r) => isFreeAgentEligibleForCategory(r, k)).sort((a, b) => overallRating(b) - overallRating(a))[0];
            if (!pick) break;
            repairedFreeAgents = repairedFreeAgents.filter((r) => r.id !== pick.id);
            const { _fromCategoryKey, _fromBikeAvg, ...clean } = pick;
            riders = [...riders, { ...clean, contractYears: 1, isNewTeamThisSeason: true, seasonsUnsigned: 0 }];
          }
          return riders === t.riders ? t : { ...t, riders };
        }) };
        const rs = { ...otherCategories[k].riderStandings };
        otherCategories[k].teams.forEach((t) => t.riders.forEach((r) => { if (!rs[r.id]) rs[r.id] = { name: r.name, teamName: teamDisplayName(t), points: 0 }; }));
        otherCategories[k] = { ...otherCategories[k], riderStandings: rs };
      });
    }

    // Plazas reales (equipos de 1 piloto en WorldSSP/WorldSBK/WorldWCR):
    // en partidas de antes, los equipos de la IA se quedan con sus plazas
    // reales y quien sobre (los novatos inventados para cuadrar, las
    // wildcards...) pasa a la bolsa de libres. Tu equipo no se toca.
    const applyRealSeats = (teams, k) => (teams || []).map((t) => {
      if (Number.isFinite(t.seats)) return t;
      const dataTeam = (CATEGORY_DATA[k]?.teams || []).find((d) => d.logoId === t.logoId || d.name === t.name);
      if (!dataTeam || !Number.isFinite(dataTeam.seats)) return t;
      const listed = new Set((dataTeam.riders || []).map((r) => r.name));
      const ordered = [...t.riders].sort((a, b) => (listed.has(b.name) - listed.has(a.name)) || (overallRating(b) - overallRating(a)));
      const kept = ordered.slice(0, dataTeam.seats);
      ordered.slice(dataTeam.seats).forEach((r) => {
        repairedFreeAgents = [...(repairedFreeAgents || []), { ...r, contractYears: 0, seasonsUnsigned: 0, isNewTeamThisSeason: false, _fromCategoryKey: k }];
      });
      const keptIds = new Set(kept.map((r) => r.id));
      const substitutes = t.substitutes ? Object.fromEntries(Object.entries(t.substitutes).filter(([ownerId, sub]) => {
        if (keptIds.has(ownerId)) return true;
        if (sub && sub.id !== t.testRider?.id) repairedFreeAgents = [...repairedFreeAgents, { ...sub, contractYears: 0, _fromCategoryKey: k }];
        return false;
      })) : t.substitutes;
      return { ...t, seats: dataTeam.seats, riders: kept, ...(t.substitutes ? { substitutes } : {}) };
    });
    finalRivalTeamsLoaded = applyRealSeats(finalRivalTeamsLoaded, category);
    Object.keys(otherCategories).forEach((k) => {
      otherCategories[k] = { ...otherCategories[k], teams: applyRealSeats(otherCategories[k].teams, k) };
    });

    setGame({
      notifications: emptyNotifications(),
      pendingSubstitution: null,
      riderPodiums: {},
      sprintWins: {},
      sprintPodiums: {},
      seasonArchive: [], retiredRiders: [],
      ...data,
      gameMode: restoredGameMode,
      manager: data.manager ? normalizeManager(data.manager) : data.manager,
      playerTeam: finalPlayerTeamLoaded,
      rivalTeams: finalRivalTeamsLoaded,
      otherCategories,
      freeAgents: repairedFreeAgents,
    });
    // Partidas guardadas antes del arreglo: recupera las temporadas que
    // faltaban en el historial de cada piloto (y endereza las dañadas por
    // un ascenso de Modo Carrera)
    setGame((g) => {
      const repaired = syncRiderAges(repairLostRiderAges(backfillGameHistories(repairCareerArchiveTeams(repairCareerSeasonDrift(g)))));
      // Equipos con motos de una marca que ya no está en MotoGP: a otra marca (utils/manufacturerEntries.js)
      const { rehomeNotes = [], ...rehomed } = rehomeOrphanMotoGpTeams(repaired);
      return rehomeNotes.length ? { ...rehomed, notifications: mergeNotificationItems(rehomed.notifications, rehomeNotes.map((text) => ({ type: "market", category: "motogp", text })), rehomed.category) } : rehomed;
    });
    // Si el perfil del mánager se ha editado (nombre, nacionalidad, cara),
    // la partida lo recoge al cargarla
    if (data.manager?.id) {
      loadManagerProfiles().then((list) => {
        const prof = list.find((x) => x.id === data.manager.id);
        if (!prof) return;
        setGame((g) => (g?.manager?.id === prof.id
          ? { ...g, manager: { ...g.manager, name: prof.name, nat: prof.nat, photo: prof.photo }, managerName: prof.name }
          : g));
      });
    }

    // Bulletproof phase restoration — this is the actual fix for "loading
    // a save shows the manager-creation screen again". A save that has a
    // valid playerTeam is unambiguously an in-progress game: whatever
    // `phase` was recorded as, it must never resolve to an onboarding
    // screen (those only make sense when there's no game yet at all).
    // This guarantees the bug can't recur even if some future change
    // reintroduces whatever originally caused phase to be wrong.
    let restoredPhase = data.phase;
    if (!playerTeam) {
      restoredPhase = "home";
    } else if (!restoredPhase || ONBOARDING_PHASES.includes(restoredPhase)) {
      restoredPhase = (data.round ?? 0) >= CIRCUITS.length ? "seasonend" : "season";
    }
    if (restoredPhase === "test" && !data.testSession) restoredPhase = (data.round ?? 0) >= CIRCUITS.length ? "seasonend" : "season";
    if (restoredPhase === "switch-market" && !data.switchWindow) restoredPhase = "seasonend";
    if (restoredPhase === "season") {
      const riderNeeding = findRiderNeedingSubstitute(finalPlayerTeamLoaded);
      if (riderNeeding && testRiderAvailable(finalPlayerTeamLoaded)) {
        // El probador del equipo entra solo, igual que durante la temporada
        const tr = finalPlayerTeamLoaded.testRider;
        setPlayerTeam((t) => ({ ...t, substitutes: { ...(t.substitutes || {}), [riderNeeding.id]: { ...tr, isNewTeamThisSeason: true } } }));
      } else if (riderNeeding) {
        setPendingSubstitution({ teamId: finalPlayerTeamLoaded.id, riderId: riderNeeding.id, riderName: riderNeeding.name });
        restoredPhase = "substitute-select";
      }
    }
    setPhase(restoredPhase);
  }

  // Cambiar de idioma recarga el juego (ver i18n/index.js). Si hay una
  // partida abierta en la pantalla de temporada, se lleva consigo tal
  // cual está — mismo formato que un guardado — y se reabre al volver,
  // en la pestaña Mi Perfil, sin tocar ningún slot.
  function changeLanguage(code) {
    const resume = phase === "season" && game && playerTeam
      ? { slot: activeSlot, tab: "ajustes", data: { ...game, phase, gameMode, savedAt: new Date().toISOString() } }
      : null;
    setLanguage(code, resume);
  }

  async function deleteSlot(n) {
    if (!storageOk) return;
    await window.storage.delete(`mbman-slot-${n}`);
    await loadAllSlots();
  }

  // Copias de seguridad (pantalla Cargar partida): descargar un hueco a un
  // archivo y cargar un archivo en un hueco. Devuelven el aviso a mostrar.
  async function exportSlot(n) {
    try {
      const res = await window.storage.get(`mbman-slot-${n}`, false);
      const data = JSON.parse(res.value);
      const text = await exportSaveText(res.value);
      const team = String(slotSummary(data)?.team || "partida").replace(/[^\p{L}\p{N} ._-]/gu, "").replace(/\s+/g, " ").trim() || "partida";
      const fileName = `Motorbike Manager - ${team} - ${seasonYear(data.seasonNumber ?? 1)} - slot ${n}.mbsave`;
      const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      return { ok: true, text: tx("Partida del slot {0} descargada: {1}", n, fileName) };
    } catch (e) {
      return { ok: false, text: tx("No se pudo exportar la partida del slot {0}.", n) };
    }
  }

  async function importSlot(n, file) {
    try {
      const json = await importSaveText(await file.text());
      await window.storage.set(`mbman-slot-${n}`, json, false);
      await loadAllSlots();
      return { ok: true, text: tx("Partida importada en el slot {0}.", n) };
    } catch (e) {
      const full = e?.name === "QuotaExceededError" || /quota/i.test(String(e?.message || ""));
      return { ok: false, text: full
        ? tx("No queda espacio para guardar en este navegador. Borra alguna partida que no uses y vuelve a intentarlo.")
        : tx("Ese archivo no es una partida de Motorbike Manager o está dañado.") };
    }
  }

  function submitCareerName(nameOverride = null) {
    if (!(nameOverride ?? draftManagerName).trim()) return;
    // El modo carrera empieza desde abajo del todo: una oferta de uno de
    // los equipos más modestos de cada cantera (Moto3 Junior, Moto4 EC,
    // R3 Cup y WorldWCR)
    const teamsByCat = {};
    const choices = [];
    CAREER_START_CATEGORIES.forEach((ck) => {
      const teams = validateAndRepairTeams(instantiateTeams(ck), CATEGORY_DATA[ck].scale, ck).teams.map((t) => seedInitialSponsors(t, ck, CATEGORY_DATA[ck].scale));
      teamsByCat[ck] = teams;
      // Modesto de verdad: por prestigio y, a igualdad, por moto. Solo por la
      // moto fallaba en las copas monomarca (WorldWCR, R3 Cup), donde todas son
      // iguales y podía tocarte uno de los equipos punteros
      const worst = [...teams].sort((a, b) => ((a.prestige ?? 0) - (b.prestige ?? 0)) || (bikeAvg(a.bike) - bikeAvg(b.bike))).slice(0, Math.max(1, Math.ceil(teams.length / 3)));
      const pick = worst[Math.floor(Math.random() * worst.length)];
      if (pick) choices.push({ ...pick, careerCategory: ck });
    });
    setCareerStarterOptions({ teamsByCat, choices });
    setPhase("career-picker");
  }

  function chooseCareerTeam(chosenPick) {
    const { careerCategory: CAREER_START_CATEGORY, ...chosenTeamRaw } = chosenPick;
    const allTeams = careerStarterOptions.teamsByCat[CAREER_START_CATEGORY];
    const rivalsRaw = allTeams.filter((t) => t.id !== chosenTeamRaw.id);
    // Season 1 has no research history yet, so it's excluded from the
    // strength calculation here (see computeTeamStrengthScore).
    const [chosenTeamExp, ...rivalsExp] = assignSeasonExpectations([chosenTeamRaw, ...rivalsRaw], false);
    const chosenTeam = seedInitialSponsors(chosenTeamExp, CAREER_START_CATEGORY, CATEGORY_DATA[CAREER_START_CATEGORY].scale);
    const rivals = rivalsExp.map((t) => seedInitialSponsors(t, CAREER_START_CATEGORY, CATEGORY_DATA[CAREER_START_CATEGORY].scale));
    const rsFixed = {};
    chosenTeam.riders.forEach((r) => { rsFixed[r.id] = { name: r.name, teamName: teamDisplayName(chosenTeam), points: 0 }; });
    rivals.forEach((t) => t.riders.forEach((r) => { rsFixed[r.id] = { name: r.name, teamName: teamDisplayName(t), points: 0 }; }));
    const ts = { player: 0 };
    rivals.forEach((t) => { ts[t.id] = 0; });

    const otherKeys = CATEGORY_ORDER.filter((k) => k !== CAREER_START_CATEGORY);
    const initOther = {};
    otherKeys.forEach((k) => { initOther[k] = freshCategoryState(k, 1); });
    // Real MotoGP factory test riders (Pirro, Savadori, Pol Espargaró,
    // Fernández, Nakagami) start the game signed to their real teams —
    // see utils/testRiders.js's own comment for why this has to pull
    // them out of the legends pool here rather than baking them
    // straight into data/teamsMotoGP.js.
    let seededLegends = seedLegendFreeAgents();
    if (initOther.motogp) {
      const seeded = seedMotoGpTestRiders(initOther.motogp.teams, seededLegends, CATEGORY_DATA.motogp.scale);
      initOther.motogp = { ...initOther.motogp, teams: seeded.teams };
      seededLegends = seeded.freeAgents;
    }

    countNewGameForProfile(draftManager);
    // (con la confianza de partida de cada piloto con su moto, según su
    // trayectoria real: quién llega nuevo a su marca o a su categoría)
    setGame(seedInitialBikeConfidence({
      gameMode: "career",
      managerName: draftManagerName.trim(),
      manager: draftManager ? managerSnapshot(draftManager) : null,
      category: CAREER_START_CATEGORY,
      playerTeam: withStarterStaffContracts({ ...chosenTeam, id: "player" }),
      rivalTeams: rivals,
      otherCategories: initOther,
      // Sin hornada de debutantes al crear la partida: la bolsa ya arranca
      // con más de cien pilotos reales sin equipo (46 solo de Moto4 EC) y
      // todas las parrillas llenas. La primera hornada generada llega al
      // acabar la temporada 1 (runSeasonTransition), cuando hace falta
      // relevo; el panel del director deportivo lo explica ese primer año.
      freeAgents: seededLegends,
      round: 0,
      seasonNumber: 1,
      // Empezar desde abajo: el equipo arranca con el presupuesto justo
      budget: Math.round((chosenTeam.budget || 0) * 0.85),
      riderStandings: rsFixed,
      riderWins: {}, riderPodiums: {}, sprintWins: {}, sprintPodiums: {}, seasonArchive: [], retiredRiders: [],
      teamStandings: ts,
      lastResult: null,
      gpHistory: [],
      marketRumors: [],
      marketNegotiations: [],
      seasonEvents: [],
      careerOffers: [],
      marketSummary: null,
      notifications: emptyNotifications(),
      pendingSubstitution: null,
      preseasonTestsPending: true,
    }));
    setCareerStarterOptions(null);
    setPhase("season");
  }

  /* Compute end-of-season career offers: better same-category teams that
     finished above the player, plus (on a strong season) one seat at the
     weakest team of the category above. */
  function computeCareerOffers() {
    const teamRows = [
      { id: "player", points: teamStandings.player || 0 },
      ...rivalTeams.map((t) => ({ id: t.id, points: teamStandings[t.id] || 0 })),
    ].sort((a, b) => b.points - a.points);
    const myPos = teamRows.findIndex((t) => t.id === "player") + 1;

    const betterTeams = rivalTeams.filter((t) => (teamStandings[t.id] || 0) > (teamStandings.player || 0));
    const shuffledBetter = [...betterTeams].sort(() => Math.random() - 0.5).slice(0, 2);
    const offers = shuffledBetter.map((t) => ({ kind: "lateral", team: t }));

    const upperKey = getUpperCategory(category);
    if (upperKey && myPos <= 3 && otherCategories[upperKey]) {
      const upperTeams = otherCategories[upperKey].teams;
      const weakest = [...upperTeams].sort((a, b) => bikeAvg(a.bike) - bikeAvg(b.bike))[0];
      if (weakest) offers.push({ kind: "promotion", team: weakest, categoryKey: upperKey });
    }

    // Superbikes isn't part of the traditional MotoGP/Moto2/Moto3 ladder,
    // so a rider coming from any of those three is judged on its own
    // terms: how big a reach this would be from their current category
    // (via the competition-prestige gap), how well this season went, and
    // a random roll so it stays a special, occasional opportunity rather
    // than automatic. Supersport (and now Sportbike, its own feeder)
    // is excluded here on purpose — it's Superbikes' real feeder
    // category now (CATEGORY_DATA.superbikes.lower), so a Supersport
    // rider's route upward is the ordinary top-3 "promotion" offer
    // above, exactly like Moto2 into MotoGP, not this random side door.
    // (desde Moto3 Junior no se salta directamente a WorldSBK/WorldSSP)
    if (category !== "superbikes" && category !== "supersport" && category !== "sportbike" && category !== "moto3junior" && category !== "moto4ec" && category !== "r3cup" && otherCategories.superbikes) {
      const gap = competitionPrestige(category) - competitionPrestige("superbikes");
      const posThreshold = gap <= 0 ? 6 : gap <= 20 ? 3 : 1;
      const chance = gap <= 0 ? 0.5 : gap <= 20 ? 0.35 : 0.18;
      if (myPos <= posThreshold && Math.random() < chance) {
        const sbkTeams = otherCategories.superbikes.teams;
        const sorted = [...sbkTeams].sort((a, b) => bikeAvg(b.bike) - bikeAvg(a.bike));
        const third = Math.max(1, Math.ceil(sorted.length / 3));
        const bracket = myPos === 1 ? sorted.slice(0, third)
          : myPos <= 3 ? sorted.slice(third, third * 2)
          : sorted.slice(third * 2);
        const sbkTeam = (bracket.length ? bracket : sorted)[Math.floor(Math.random() * (bracket.length ? bracket.length : sorted.length))];
        if (sbkTeam) offers.push({ kind: "superbikes", team: sbkTeam, categoryKey: "superbikes" });
      }
    }

    // Same idea as the Superbikes offer just above, but against
    // Supersport's own (lower) competition-prestige value — so a strong
    // Moto3 season is a plausible Supersport approach, while a MotoGP
    // rider only gets one as a rare, reach-y curiosity. Superbikes is
    // excluded: dropping from Superbikes to Supersport is a demotion,
    // not an opportunity worth surfacing as a curated career offer —
    // if it happens at all, it happens through the ordinary market/
    // relegation flow, same as any other released rider.
    if (category !== "supersport" && category !== "superbikes" && category !== "moto3junior" && category !== "moto4ec" && category !== "r3cup" && otherCategories.supersport) {
      const gap = competitionPrestige(category) - competitionPrestige("supersport");
      const posThreshold = gap <= 0 ? 6 : gap <= 20 ? 3 : 1;
      const chance = gap <= 0 ? 0.5 : gap <= 20 ? 0.35 : 0.18;
      if (myPos <= posThreshold && Math.random() < chance) {
        const sspTeams = otherCategories.supersport.teams;
        const sorted = [...sspTeams].sort((a, b) => bikeAvg(b.bike) - bikeAvg(a.bike));
        const third = Math.max(1, Math.ceil(sorted.length / 3));
        const bracket = myPos === 1 ? sorted.slice(0, third)
          : myPos <= 3 ? sorted.slice(third, third * 2)
          : sorted.slice(third * 2);
        const sspTeam = (bracket.length ? bracket : sorted)[Math.floor(Math.random() * (bracket.length ? bracket.length : sorted.length))];
        if (sspTeam) offers.push({ kind: "supersport", team: sspTeam, categoryKey: "supersport" });
      }
    }

    // The reverse direction of the two blocks above: Sportbike is the
    // one category that sits outside BOTH ladders' normal promotion
    // path in this direction — its own ordinary route up is into
    // Supersport (CATEGORY_DATA.supersport.lower), but a genuinely
    // strong Sportbike season is also a plausible route into the
    // *other* ladder entirely, same "occasional curated opportunity"
    // idea as a Moto3 rider getting a surprise look from Superbikes.
    // Moto3 is the more natural landing spot (closer in level), Moto2
    // is the bigger reach — same gap/chance model as everywhere else,
    // just evaluated against each target's own competition prestige.
    // Moto3 Junior: la otra salida de la cantera es WorldSPB
    if (category === "moto3junior" && otherCategories.sportbike && myPos <= 6 && Math.random() < 0.4) {
      const spbTeams = otherCategories.sportbike.teams;
      const sorted = [...spbTeams].sort((a, b) => bikeAvg(b.bike) - bikeAvg(a.bike));
      const third = Math.max(1, Math.ceil(sorted.length / 3));
      const bracket = myPos === 1 ? sorted.slice(0, third) : myPos <= 3 ? sorted.slice(third, third * 2) : sorted.slice(third * 2);
      const pickFrom = bracket.length ? bracket : sorted;
      const spbTeam = pickFrom[Math.floor(Math.random() * pickFrom.length)];
      if (spbTeam) offers.push({ kind: "salto", team: spbTeam, categoryKey: "sportbike" });
    }
    // Moto2 ECh: el Europeo es la puerta de Moto2
    if (category === "moto2ech" && otherCategories.moto2 && myPos <= 4 && Math.random() < 0.4) {
      const m2Teams = otherCategories.moto2.teams;
      const sorted = [...m2Teams].sort((a, b) => bikeAvg(b.bike) - bikeAvg(a.bike));
      const third = Math.max(1, Math.ceil(sorted.length / 3));
      const bracket = myPos === 1 ? sorted.slice(third, third * 2) : sorted.slice(third * 2);
      const pickFrom = bracket.length ? bracket : sorted;
      const m2Team = pickFrom[Math.floor(Math.random() * pickFrom.length)];
      if (m2Team) offers.push({ kind: "moto2", team: m2Team, categoryKey: "moto2" });
    }

    if (category === "sportbike" && otherCategories.moto3) {
      const gap = competitionPrestige(category) - competitionPrestige("moto3");
      const posThreshold = gap <= 0 ? 6 : gap <= 20 ? 3 : 1;
      const chance = gap <= 0 ? 0.5 : gap <= 20 ? 0.35 : 0.18;
      if (myPos <= posThreshold && Math.random() < chance) {
        const moto3Teams = otherCategories.moto3.teams;
        const sorted = [...moto3Teams].sort((a, b) => bikeAvg(b.bike) - bikeAvg(a.bike));
        const third = Math.max(1, Math.ceil(sorted.length / 3));
        const bracket = myPos === 1 ? sorted.slice(0, third)
          : myPos <= 3 ? sorted.slice(third, third * 2)
          : sorted.slice(third * 2);
        const moto3Team = (bracket.length ? bracket : sorted)[Math.floor(Math.random() * (bracket.length ? bracket.length : sorted.length))];
        if (moto3Team) offers.push({ kind: "moto3", team: moto3Team, categoryKey: "moto3" });
      }
    }
    if (category === "sportbike" && otherCategories.moto2) {
      const gap = competitionPrestige(category) - competitionPrestige("moto2");
      const posThreshold = gap <= 0 ? 6 : gap <= 20 ? 3 : 1;
      const chance = gap <= 0 ? 0.5 : gap <= 20 ? 0.35 : 0.18;
      if (myPos <= posThreshold && Math.random() < chance) {
        const moto2Teams = otherCategories.moto2.teams;
        const sorted = [...moto2Teams].sort((a, b) => bikeAvg(b.bike) - bikeAvg(a.bike));
        const third = Math.max(1, Math.ceil(sorted.length / 3));
        const bracket = myPos === 1 ? sorted.slice(0, third)
          : myPos <= 3 ? sorted.slice(third, third * 2)
          : sorted.slice(third * 2);
        const moto2Team = (bracket.length ? bracket : sorted)[Math.floor(Math.random() * (bracket.length ? bracket.length : sorted.length))];
        if (moto2Team) offers.push({ kind: "moto2", team: moto2Team, categoryKey: "moto2" });
      }
    }
    return offers;
  }

  function declineCareerOffers() {
    setCareerOffers([]);
    // Despedido o sin renovar y sin aceptar nada: un año en paro
    if (game?.career?.status === "fired") setGame((g) => (g?.career ? { ...g, career: startUnemployment(g.career, seasonNumber + 1) } : g));
    runSeasonTransition();
  }

  function acceptCareerOffer(offer) {
    setGame((g) => (g?.career ? { ...g, career: startNewJob(g.career, { team: offer.team, categoryKey: offer.categoryKey || category, seasonNumber: seasonNumber + 1, years: offer.years || offer.maxYears || 2, repCost: offer.breakCost || 0 }) } : g));
    if (offer.kind === "lateral") {
      const newTeamId = offer.team.id;
      const oldPlayerAsRegular = { ...playerTeam, id: newTeamId, managerAttrs: undefined, managerRep: undefined };
      const newRivals = rivalTeams.map((t) => (t.id === newTeamId ? oldPlayerAsRegular : t));
      setPlayerTeam({ ...offer.team, id: "player" });
      setRivalTeams(newRivals);
      setCareerOffers([]);
      // Bug fixed: this swap changes which team the id "player" points
      // to (it used to mean the old team, now it means offer.team) but
      // never touched marketNegotiations — any pending deal still
      // tagged toTeamId/fromTeamId: "player" silently became a deal for
      // the NEW team instead of the old one it actually belonged to
      // (and vice versa for anything tagged with offer.team's old id),
      // and at the next season transition that misattribution could
      // charge the player compensation for a signing they never made.
      // Remapping both ids everywhere they appear keeps every existing
      // negotiation pointing at whoever it actually still belongs to.
      const remapTeamId = (id) => (id === "player" ? newTeamId : id === newTeamId ? "player" : id);
      const remappedNegs = (marketNegotiations || []).map((n) => ({
        ...n,
        toTeamId: remapTeamId(n.toTeamId),
        fromTeamId: remapTeamId(n.fromTeamId),
      }));
      setMarketNegotiations(remappedNegs);
      // The new team's own budget replaces the old one's, exactly like
      // the promotion branch below already does — you're now running
      // THIS team's finances, not carrying over whatever the previous
      // one happened to have.
      setBudget(Math.round((offer.team.budget || 1500000) * (game?.career ? repBudgetFactor(game.career.reputation) : 1)));
      // La temporada que se cierra se registra con SU clasificación (la
      // del equipo con el que corrió cada uno); los puntos de equipo
      // siguen a cada equipo tras el cambio de id. El paso de temporada
      // ya deja la clasificación a cero para la siguiente.
      const ts = Object.fromEntries(Object.entries(teamStandings || {}).map(([id, v]) => [remapTeamId(id), v]));
      openSwitchWindow({ teamStandings: ts, extra: { riderStandings, riderWins, riderPodiums, archivePlayer: { category, teamName: teamDisplayName(playerTeam) } } });
      return;
    }

    // Promotion: move up to the category above, taking over an existing
    // team there. Your old team (with your old riders) stays behind as a
    // regular AI team in what becomes the new background category.
    const newCategory = offer.categoryKey;
    const newCatState = otherCategories[newCategory];
    const newPlayerTeamRaw = newCatState.teams.find((t) => t.id === offer.team.id);
    const newRivals = newCatState.teams.filter((t) => t.id !== offer.team.id);

    const oldCatTeams = [...rivalTeams, { ...playerTeam, id: playerTeam.id === "player" ? `${category}-former-player` : playerTeam.id, managerAttrs: undefined, managerRep: undefined }];
    const oldPlayerNewIdForStandings = playerTeam.id === "player" ? `${category}-former-player` : playerTeam.id;
    // La categoría que dejas pasa al fondo CON la clasificación que acaba
    // de terminar (y en la misma temporada que las demás): el paso de
    // temporada registra con ella el historial y el archivo, y después la
    // pone a cero. Antes se ponía a cero aquí y la temporada se perdía.
    const oldTs = Object.fromEntries(Object.entries(teamStandings || {}).map(([id, v]) => [id === "player" ? oldPlayerNewIdForStandings : id, v]));

    const nextOtherCats = { ...otherCategories };
    delete nextOtherCats[newCategory];
    nextOtherCats[category] = { teams: oldCatTeams, riderStandings, teamStandings: oldTs, riderWins, riderPodiums, sprintWins, sprintPodiums, seasonNumber };

    const ts = Object.fromEntries(Object.entries(newCatState.teamStandings || {}).map(([id, v]) => [id === offer.team.id ? "player" : id, v]));

    const newPlayerTeam = { ...newPlayerTeamRaw, id: "player" };
    // Same fix as the lateral-offer branch above, adapted for a
    // cross-category promotion: two separate identity swaps happen at
    // once (the old team keeps its riders behind in the old category
    // under a new id, the new team's old id becomes "player" in the
    // new category), so each remap is scoped to its OWN category's
    // negotiations rather than touching both at once.
    const oldPlayerNewId = oldPlayerNewIdForStandings;
    const remappedNegs = (marketNegotiations || []).map((n) => {
      if (n.categoryKey === category) {
        const remap = (id) => (id === "player" ? oldPlayerNewId : id);
        return { ...n, toTeamId: remap(n.toTeamId), fromTeamId: remap(n.fromTeamId) };
      }
      if (n.categoryKey === newCategory) {
        const remap = (id) => (id === offer.team.id ? "player" : id);
        return { ...n, toTeamId: remap(n.toTeamId), fromTeamId: remap(n.fromTeamId) };
      }
      return n;
    });
    setMarketNegotiations(remappedNegs);
    setCategory(newCategory);
    setPlayerTeam(newPlayerTeam);
    setRivalTeams(newRivals);
    setOtherCategories(nextOtherCats);
    setBudget(Math.round((newPlayerTeamRaw.budget || 1500000) * (game?.career ? repBudgetFactor(game.career.reputation) : 1)));
    setCareerOffers([]);
    openSwitchWindow({ teamStandings: ts, extra: {
      riderStandings: newCatState.riderStandings || {}, riderWins: newCatState.riderWins || {}, riderPodiums: newCatState.riderPodiums || {},
      archivePlayer: { category, teamName: teamDisplayName(playerTeam) },
    } });
  }

  /* Ventana de mercado al cambiar de equipo: ya eres el mánager del equipo
     nuevo y el mercado sigue abierto. Puedes renovar a los que acaban
     contrato y fichar (también a pilotos con contrato, negociando con su
     equipo); las respuestas llegan al momento porque no queda ningún GP.
     El paso de temporada (cierre del mercado) espera a que cierres la
     ventana, con lo que había al aceptar la oferta. */
  function openSwitchWindow(ctx) {
    setGame((g) => (g ? { ...g, switchWindow: ctx } : g));
    setPhase("switch-market");
  }

  function closeSwitchWindow() {
    const sw = game?.switchWindow;
    setGame((g) => (g ? { ...g, switchWindow: null } : g));
    if (!sw) { runSeasonTransition(); return; }
    goToMarketWith(playerTeam, rivalTeams, sw.teamStandings, otherCategories, category, { ...sw.extra, marketNegotiations });
  }

  /* En la ventana de mercado no hay un próximo GP: la respuesta del piloto a
     una oferta tuya se decide ya (una pasada: puede aceptar, rechazar o
     contraofertar, y la contraoferta la contestas tú). */
  function resolveSwitchNegotiationsNow(g) {
    const TERMINAL = ["confirmed", "failed", "withdrawn", "applied"];
    const mine = (n) => n.toTeamId === "player" || n.fromTeamId === "player";
    const forced = (g.marketNegotiations || []).map((n) => (TERMINAL.includes(n.status) || !mine(n) ? n : { ...n, resolveAtRound: g.round }));
    const pass = resolvePendingNegotiations(forced, g.round, {
      findTeam: (teamId, catKey) => findTeamInGame(g, teamId, catKey),
      findRider: (riderId, catKey) => findRiderInGame(g, riderId, catKey),
      riderStandings: g.riderStandings, scale, noHold: true,
      destCategoryFor: (n) => (n.toTeamId === "player" ? g.category : n.categoryKey),
      originCategoryFor: (n) => n.fromCategoryKey ?? (n.fromTeamId === "player" ? g.category : n.categoryKey),
    });
    const renewals = (pass.justConfirmedRenewals || []).filter((r) => r.teamId === "player");
    return {
      ...g,
      playerTeam: renewals.length ? applyRenewalsToTeam(g.playerTeam, renewals) : g.playerTeam,
      marketNegotiations: pass.negotiations,
      notifications: mergeNotificationItems(g.notifications, (pass.notifications || []).map((n) => ({ type: "market", category: n.categoryKey || g.category, text: n.text })), g.category),
    };
  }

  /* Variant of runSeasonTransition that takes explicit context, used
     right after a career-mode team switch (state setters haven't
     flushed yet). */
  function goToMarketWith(pTeam, rTeams, tStandings, otherCats, cat, extra = {}) {
    runSeasonTransition({ playerTeam: pTeam, rivalTeams: rTeams, teamStandings: tStandings, otherCategories: otherCats, category: cat, ...extra });
  }

  function openSaveModal(andExit) {
    loadAllSlots();
    setSaveModal({ open: true, andExit, pendingOverwrite: null });
    setShowExitConfirm(false);
  }

  function closeSaveModal() {
    setSaveModal({ open: false, andExit: false, pendingOverwrite: null });
  }

  async function performSaveToSlot(n) {
    setActiveSlot(n);
    const ok = await doSave(n);
    if (ok) {
      await loadAllSlots();
      const shouldExit = saveModal.andExit;
      setSaveModal({ open: false, andExit: false, pendingOverwrite: null });
      if (shouldExit) goHome();
    }
  }

  function pickSlotToSave(n) {
    if (slotsMeta[n]) {
      setSaveModal((m) => ({ ...m, pendingOverwrite: n }));
    } else {
      performSaveToSlot(n);
    }
  }

  function confirmExitNoSave() {
    setShowExitConfirm(false);
    goHome();
  }

  useGoogleFonts();

  function pickCategory(catKey) {
    setDraftCategory(catKey);
    const scale = CATEGORY_DATA[catKey].scale;
    setTeams(validateAndRepairTeams(instantiateTeams(catKey), scale, catKey).teams.map((t) => seedInitialSponsors(t, catKey, scale)));
  }

  function chooseTeam(idx) {
    if (!draftManagerName.trim() || !teams) return;
    const rivalsRaw = teams.filter((_, i) => i !== idx);
    // Season 1 has no research history yet, so it's excluded from the
    // strength calculation here (see computeTeamStrengthScore).
    const [chosenExp, ...rivalsExp] = assignSeasonExpectations([teams[idx], ...rivalsRaw], false);
    const chosen = seedInitialSponsors(chosenExp, draftCategory, CATEGORY_DATA[draftCategory].scale);
    const rivals = rivalsExp.map((t) => seedInitialSponsors(t, draftCategory, CATEGORY_DATA[draftCategory].scale));
    const rsFixed = {};
    chosen.riders.forEach((r) => { rsFixed[r.id] = { name: r.name, teamName: teamDisplayName(chosen), points: 0 }; });
    rivals.forEach((t) => t.riders.forEach((r) => { rsFixed[r.id] = { name: r.name, teamName: teamDisplayName(t), points: 0 }; }));
    const ts = { player: 0 };
    rivals.forEach((t) => { ts[t.id] = 0; });

    const otherKeys = CATEGORY_ORDER.filter((k) => k !== draftCategory);
    const initOther = {};
    otherKeys.forEach((k) => { initOther[k] = freshCategoryState(k, 1); });
    // Real MotoGP factory test riders (see utils/testRiders.js) — this
    // "quick" mode can start the player directly IN MotoGP (unlike the
    // career picker above, which always starts in Moto3), so the
    // player's own team/rivals need checking here too, not just
    // initOther.
    let seededLegends = seedLegendFreeAgents();
    let finalChosen = chosen;
    let finalRivals = rivals;
    if (draftCategory === "motogp") {
      const seeded = seedMotoGpTestRiders([chosen, ...rivals], seededLegends, CATEGORY_DATA.motogp.scale);
      finalChosen = seeded.teams[0];
      finalRivals = seeded.teams.slice(1);
      seededLegends = seeded.freeAgents;
    } else if (initOther.motogp) {
      const seeded = seedMotoGpTestRiders(initOther.motogp.teams, seededLegends, CATEGORY_DATA.motogp.scale);
      initOther.motogp = { ...initOther.motogp, teams: seeded.teams };
      seededLegends = seeded.freeAgents;
    }

    countNewGameForProfile(draftManager);
    // (con la confianza de partida de cada piloto con su moto, según su
    // trayectoria real: quién llega nuevo a su marca o a su categoría)
    setGame(seedInitialBikeConfidence({
      gameMode: "quick",
      managerName: draftManagerName.trim(),
      manager: draftManager ? managerSnapshot(draftManager) : null,
      category: draftCategory,
      playerTeam: withStarterStaffContracts({ ...finalChosen, id: "player" }),
      rivalTeams: finalRivals,
      otherCategories: initOther,
      // Sin hornada de debutantes al crear la partida: la bolsa ya arranca
      // con más de cien pilotos reales sin equipo (46 solo de Moto4 EC) y
      // todas las parrillas llenas. La primera hornada generada llega al
      // acabar la temporada 1 (runSeasonTransition), cuando hace falta
      // relevo; el panel del director deportivo lo explica ese primer año.
      freeAgents: seededLegends,
      round: 0,
      seasonNumber: 1,
      budget: chosen.budget,
      riderStandings: rsFixed,
      riderWins: {}, riderPodiums: {}, sprintWins: {}, sprintPodiums: {}, seasonArchive: [], retiredRiders: [],
      teamStandings: ts,
      lastResult: null,
      gpHistory: [],
      marketRumors: [],
      marketNegotiations: [],
      seasonEvents: [],
      careerOffers: [],
      marketSummary: null,
      notifications: emptyNotifications(),
      pendingSubstitution: null,
      preseasonTestsPending: true,
    }));
    setPhase("season");
  }

  const doSave = useCallback(async (slotOverride) => {
    const slot = slotOverride || activeSlot;
    if (!storageOk) { setSaveError(tx("El almacenamiento persistente no está disponible en este momento.")); return false; }
    if (!slot) { setSaveError(tx("No hay un slot activo seleccionado.")); return false; }
    if (!game) return false;
    try {
      setSaving(true);
      setSaveError(null);
      const payload = { ...game, phase, gameMode, savedAt: new Date().toISOString() };
      const result = await window.storage.set(`mbman-slot-${slot}`, JSON.stringify(payload), false);
      if (!result) throw new Error("La operación de guardado no devolvió confirmación.");
      setSaveOk(true);
      setTimeout(() => setSaveOk(false), 2000);
      setSaving(false);
      return true;
    } catch (e) {
      const full = e?.name === "QuotaExceededError" || /quota/i.test(String(e?.message || ""));
      setSaveError(full
        ? tx("No queda espacio para guardar en este navegador. Borra alguna partida que no uses y vuelve a intentarlo.")
        : tx("No se pudo guardar la partida. Prueba de nuevo en unos segundos."));
      setSaving(false);
      return false;
    }
  }, [storageOk, activeSlot, game, phase, gameMode]);

  useEffect(() => {
    // (una sola lectura aunque el efecto se monte dos veces: la partida se
    // borra del almacén al leerla)
    (languageResumeOnce ||= takeLanguageResume()).then((resume) => {
      if (!resume?.data) return;
      setResumeTab(resume.tab || null);
      loadFromSlot(resume.slot, resume.data);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // GP gestionado: guardar al empezar el directo y según avanza (al
  // momento si se ha sorteado un abandono; si no, como mucho cada 3 s).
  useEffect(() => {
    if (phase !== "live-race" || !game?.pendingLiveRace?.managed) return;
    const st = liveSaveRef.current;
    const now = Date.now();
    if (!game.pendingLiveRace.managedLive || st.pending === "now" || (st.pending && now - st.at > 3000)) {
      st.pending = false;
      st.at = now;
      doSave();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, game?.pendingLiveRace]);

  useEffect(() => {
    if (phase === "season" || phase === "result") doSave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, round, budget]);

  // Chains through every intermediate step of a race weekend on its
  // own (qualifying → sprint/superpole if the category has one →
  // main race → result → next round), the exact same functions the
  // player's own clicks already call — just triggered automatically,
  // a beat apart, instead of waiting for a tap each time. Stops on its
  // own once `round` reaches the target (the season's last round), or
  // if it runs into a phase that genuinely needs the player's own
  // decision (an injury substitute, an incomplete roster) rather than
  // risk guessing on their behalf.
  useEffect(() => {
    if (adminAutoSimTarget == null) return;
    if (phase === "season" && round >= adminAutoSimTarget) { setAdminAutoSimTarget(null); return; }
    if (phase === "substitute-select" || phase === "complete-roster") {
      pushNotifications([{ type: "dev", category, text: tx("Simulación automática detenida: hace falta que decidas algo (sustituto o plantilla) antes de seguir.") }]);
      setAdminAutoSimTarget(null);
      return;
    }
    const timer = setTimeout(() => {
      if (phase === "season") startWeekend();
      else if (phase === "qualifying") {
        if (category === "motogp") runSprint();
        else if (hasRace1Session(category, round)) runSuperbikesRace1();
        else runRace();
      } else if (phase === "live-race") finishLiveRace();
      else if (phase === "sprint") runRace();
      else if (phase === "worldsbk-race1") { if (category === "superbikes") runSuperpoleRace(); else runRace(); }
      else if (phase === "worldsbk-superpole") runRace();
      else if (phase === "result") continueAfterResult();
    }, 20);
    return () => clearTimeout(timer);
  }, [adminAutoSimTarget, phase, round, category]);

  /* ---- Carrera del mánager (utils/managerCareer.js): reputación,
     contrato, objetivos de la directiva, ultimátum y despido ---- */
  const isCareerGame = game?.gameMode === "career";
  const isRaceRound = (r) => isCategoryRaceWeek(category, r);
  const careerRoundHelpers = {
    totalRounds: CIRCUITS.length,
    roundAfterRaces: (r, k) => { let n = 0; for (let i = r; i < CIRCUITS.length; i++) { if (isRaceRound(i) && ++n === k) return i + 1; } return null; },
    racesCompleted: (r) => { let n = 0; for (let i = 0; i < r; i++) if (isRaceRound(i)) n++; return n; },
  };

  // Partidas de carrera sin ficha de carrera (nuevas o de antes): se crea
  useEffect(() => {
    if (!isCareerGame || !game?.playerTeam || game.career) return;
    setGame((g) => (g && g.gameMode === "career" && g.playerTeam && !g.career
      ? { ...g, career: initCareer({ manager: g.manager, team: g.playerTeam, categoryKey: g.category, seasonNumber: g.seasonNumber ?? 1 }) } : g));
  }, [isCareerGame, !!game?.career, !!game?.playerTeam]);

  // Objetivos de la temporada, en cuanto empieza (o al cargar una partida sin ellos)
  useEffect(() => {
    const c = game?.career;
    if (!isCareerGame || !c || c.status !== "employed" || phase !== "season" || !playerTeam?.expectation) return;
    if (c.plan?.season === seasonNumber) return;
    setGame((g) => {
      const cc = g?.career;
      if (!cc || cc.status !== "employed" || cc.plan?.season === g.seasonNumber) return g;
      const plan = planSeason({ team: g.playerTeam, rivals: g.rivalTeams, categoryKey: g.category, seasonNumber: g.seasonNumber });
      // El ánimo de la directiva se arrastra a medias de un año a otro
      const confidence = cc.plan ? Math.round((cc.confidence + 60) / 2) : cc.confidence;
      return { ...g, career: { ...cc, plan, confidence, reputationAtSeasonStart: cc.reputation, review: null } };
    });
  }, [isCareerGame, game?.career?.status, game?.career?.plan?.season, seasonNumber, phase, !!playerTeam?.expectation]);

  // Después de cada GP: confianza de la directiva y ultimátum
  useEffect(() => {
    const c = game?.career;
    if (!isCareerGame || !c || c.status !== "employed" || !c.plan || c.plan.season !== seasonNumber || round <= 0) return;
    if (c.lastEval === `${seasonNumber}-${round}`) return;
    setGame((g) => {
      if (!g?.career || g.career.status !== "employed" || g.career.lastEval === `${g.seasonNumber}-${g.round}`) return g;
      const res = evaluateAfterGp(g, careerRoundHelpers);
      let career = res.career;
      const notes = [...res.notes];
      let next = g;
      const raced = isRaceRound(g.round - 1);
      if (career.status === "employed" && raced) {
        const totalRaces = careerRoundHelpers.racesCompleted(CIRCUITS.length);
        const racesDone = careerRoundHelpers.racesCompleted(g.round);
        const points = g.teamStandings?.player || 0;
        const { podiums } = playerResultCounts(g);
        // Retos abiertos por eventos (patrocinador, inversor...)
        const ev = evaluateChallenges(career.challenges, { round: g.round, points, podiums, season: g.seasonNumber });
        ev.results.forEach(({ challenge, ok, effects }) => {
          notes.push(ok ? tx("Reto cumplido: {0}.", challenge.label) : tx("Reto fallado: {0}.", challenge.label));
          career = applyCareerDeltas(career, effects);
          if (effects.budget) next = withMoney(next, ok ? tx("Reto cumplido: {0}", challenge.label) : tx("Reto fallado: {0}", challenge.label), effects.budget);
        });
        career = { ...career, challenges: ev.remaining };
        // Ofertas para la temporada que viene, una vez pasado el 60 % del año
        if (!career.precontract && career.midOffersSeason !== g.seasonNumber && racesDone >= Math.ceil(totalRaces * 0.6)) {
          const mainState = objectiveStatus(g, career.plan).find((o) => o.main)?.state;
          const offers = generateManagerOffers({ entries: offerEntriesFromGame(g), career, ownTeam: g.playerTeam, ownCategory: g.category, mode: "mid", form: seasonForm({ mainState }), seasonNumber: g.seasonNumber });
          career = { ...career, midOffersSeason: g.seasonNumber, midOffers: offers.length ? offers.map((o) => ({ ...compactOffer(o), ...brandExitInfo(g, o) })) : null };
          if (offers.length) notes.push(tx("Tienes ofertas para dirigir otro equipo la próxima temporada. Míralas en Directiva."));
        }
        // Eventos de decisión
        const status = objectiveStatus(g, career.plan);
        const event = rollCareerEvent(career, {
          team: g.playerTeam, rivals: g.rivalTeams || [], standings: g.riderStandings, scale: CATEGORY_DATA[g.category]?.scale ?? 1,
          round: g.round, season: g.seasonNumber, progress: racesDone / Math.max(1, totalRaces), racesLeft: totalRaces - racesDone,
          budget: g.budget || 0, confidence: career.confidence, expected: career.plan?.objectives?.[0]?.target ?? 10,
          n: 1 + (g.rivalTeams || []).length, mainState: status.find((o) => o.main)?.state, pointsPerRace: points / Math.max(1, racesDone),
        });
        if (event) {
          career = { ...career, pendingEvent: event, lastEventRound: g.round, lastEventSeason: g.seasonNumber, recentEvents: [...(career.recentEvents || []), event.id].slice(-4) };
          notes.push(tx("Tienes una decisión pendiente: {0}.", event.title));
        }
      }
      const items = notes.map((text) => ({ type: "market", category: g.category, text }));
      return { ...next, career, notifications: items.length ? mergeNotificationItems(next.notifications, items, g.category) : next.notifications };
    });
  }, [isCareerGame, round, seasonNumber, !!game?.career?.plan]);

  // Sin poder decidir (destituido a mitad de año o en paro): la temporada
  // avanza sola, con las mismas funciones que los botones, eligiendo lo
  // más sencillo en cada pantalla, hasta el final de temporada.
  useEffect(() => {
    if (!isCareerGame || !game?.career?.autoSim) return;
    const timer = setTimeout(() => {
      if (pendingSeatSelection) { setPendingSeatSelection(null); return; }
      if (pendingSeasonBikeReveal) { confirmSeasonBikeReveal(false); return; }
      if (phase === "season") { if (round < CIRCUITS.length) startWeekend(false); }
      else if (phase === "qualifying") {
        if (category === "motogp") runSprint();
        else if (hasRace1Session(category, round)) runSuperbikesRace1();
        else runRace();
      } else if (phase === "live-race") finishLiveRace();
      else if (phase === "sprint") runRace();
      else if (phase === "worldsbk-race1") { if (category === "superbikes") runSuperpoleRace(); else runRace(); }
      else if (phase === "worldsbk-superpole") runRace();
      else if (phase === "result") continueAfterResult();
      else if (phase === "market-summary") goToSeasonPreseasonOrSubstitute(playerTeam);
      else if (phase === "complete-roster") autoCompleteRoster();
      else if (phase === "switch-market") closeSwitchWindow();
      else if (phase === "substitute-select") skipSubstitute();
      else if (phase === "preseason" && preseasonState) decidePreseasonSession(true);
      else if (phase === "test" && game?.testSession) autoAdvanceTest();
    }, 30);
    return () => clearTimeout(timer);
  }, [isCareerGame, game?.career?.autoSim, phase, round, category, pendingSeatSelection, pendingSeasonBikeReveal, playerTeam?.riders?.length, preseasonState?.sessionIndex, game?.testSession?.eventId, game?.testSession?.blockIndex]);

  // El interino completa la plantilla con los mejores agentes libres
  function autoCompleteRoster() {
    const need = rosterSize(playerTeam) - (playerTeam?.riders?.length || 0);
    if (need <= 0) { goToSeasonPreseasonOrSubstitute(playerTeam); return; }
    const picks = (freeAgents || []).filter((r) => isFreeAgentEligibleForCategory(r, category))
      .sort((a, b) => overallRating(b) - overallRating(a)).slice(0, need)
      .map((r) => ({ ...r, contractYears: 1, isNewTeamThisSeason: true }));
    const team = { ...playerTeam, riders: [...playerTeam.riders, ...picks] };
    const ids = new Set(picks.map((r) => r.id));
    setGame((g) => (g ? { ...g, playerTeam: { ...g.playerTeam, riders: [...g.playerTeam.riders, ...picks] }, freeAgents: (g.freeAgents || []).filter((r) => !ids.has(r.id)) } : g));
    if (team.riders.length >= rosterSize(team)) goToSeasonPreseasonOrSubstitute(team);
  }

  // Títulos del jugador en la temporada que se cierra
  function playerSeasonTitles() {
    const ids = new Set([...(playerTeam?.riders || []), playerTeam?.testRider].filter(Boolean).map((r) => String(r.id)));
    const topRider = Object.entries(riderStandings || {}).sort((a, b) => (b[1]?.points || 0) - (a[1]?.points || 0))[0];
    const topTeam = Object.entries(teamStandings || {}).sort((a, b) => b[1] - a[1])[0];
    return {
      rider: !!(topRider && ids.has(String(topRider[0])) && topRider[1]?.points > 0),
      team: !!(topTeam && topTeam[0] === "player" && topTeam[1] > 0),
    };
  }

  // Dinero que entra o sale fuera de la cuenta de cada GP (con su apunte)
  function withMoney(g, label, amount) {
    if (!amount) return g;
    return { ...g, budget: (g.budget || 0) + amount, economyLog: [...(g.economyLog || []).slice(-99), { round: g.round, seasonNumber: g.seasonNumber, label, amount }] };
  }
  function applyCareerDeltas(c, eff = {}) {
    return {
      ...c,
      confidence: Math.round(Math.max(0, Math.min(100, (c.confidence ?? 60) + (eff.confidence || 0)))),
      reputation: Math.round(Math.max(0, Math.min(100, (c.reputation ?? 0) + (eff.reputation || 0)))),
    };
  }
  // Oferta de un equipo cuya marca ha anunciado que deja MotoGP: se avisa
  function brandExitInfo(g, o) {
    const brand = g ? leavingBrandOf(g) : null;
    const team = o?.team || (o?.teamId ? findTeamForOffer(o) : null);
    if (!brand || o?.categoryKey !== "motogp" || team?.manufacturer !== brand) return {};
    return { leavingBrand: brand, leavingWorks: team.tier === "Fábrica" };
  }
  // Lo justo de una oferta para guardarla (el equipo se vuelve a buscar al usarla)
  function compactOffer(o) {
    return { kind: o.kind, teamId: o.team.id, categoryKey: o.categoryKey, maxYears: o.maxYears, years: o.years, breakCost: o.breakCost, teamName: teamDisplayName(o.team), logoId: o.team.logoId ?? null, color: o.team.color, prestige: o.team.prestige ?? null };
  }
  function findTeamForOffer(o) {
    if (o.categoryKey === category) return (rivalTeams || []).find((t) => t.id === o.teamId) || null;
    return (otherCategories[o.categoryKey]?.teams || []).find((t) => t.id === o.teamId) || null;
  }

  // Ofertas de mitad de temporada: firmar un precontrato o rechazarlas
  function acceptMidOffer(teamId, years) {
    setGame((g) => {
      const c = g?.career;
      const o = c?.midOffers?.find((x) => x.teamId === teamId);
      if (!o) return g;
      const precontract = { ...o, years: Math.max(1, Math.min(o.maxYears, years || o.maxYears)), season: g.seasonNumber };
      const note = { type: "market", category: g.category, text: tx("Precontrato firmado con {0} para la próxima temporada. Tu directiva lo sabe.", o.teamName) };
      return { ...g, career: { ...c, precontract, midOffers: null, confidence: Math.max(0, (c.confidence ?? 60) - 10) }, notifications: mergeNotificationItems(g.notifications, [note], g.category) };
    });
  }
  function declineMidOffers() {
    setGame((g) => (g?.career ? { ...g, career: { ...g.career, midOffers: null } } : g));
  }

  // Elegir una opción de un evento de decisión
  function resolveCareerEvent(optionKey) {
    setGame((g) => {
      const c = g?.career;
      const ev = c?.pendingEvent;
      if (!ev) return g;
      const out = resolveEventOption(ev, optionKey, g.manager?.attrs);
      if (!out) return g;
      let next = g;
      let career = applyCareerDeltas({ ...c, pendingEvent: null }, out);
      if (out.budget) next = withMoney(next, ev.title, out.budget);
      const upd = (r) => {
        if (!r) return r;
        let x = r;
        (out.morale || []).forEach((m) => { if (m.riderId === r.id) x = nudgeMorale(x, m.delta, 0); });
        if (out.moraleAll) x = nudgeMorale(x, out.moraleAll, 0);
        if (out.release === r.id) x = { ...x, releasedAtSeasonEnd: true };
        return x;
      };
      let team = { ...next.playerTeam, riders: next.playerTeam.riders.map(upd) };
      if (out.staffRaise || out.staffLeaves) {
        team = { ...team, staffMembers: (team.staffMembers || []).map((m) => {
          if (out.staffRaise?.memberId === m.id) return { ...m, salary: Math.round((m.salary || 0) * (1 + out.staffRaise.pct / 100)) };
          if (out.staffLeaves === m.id) return { ...m, contractYears: 1, refusesRenewal: true };
          return m;
        }) };
      }
      if (out.challenge) {
        const endRound = careerRoundHelpers.roundAfterRaces(next.round, out.challenge.races) ?? CIRCUITS.length;
        const ch = startChallenge(out.challenge, { round: next.round, points: next.teamStandings?.player || 0, podiums: playerResultCounts(next).podiums, endRound, season: next.seasonNumber });
        career = { ...career, challenges: [...(career.challenges || []), ch] };
      }
      const checked = out.checked ? ` (${managerAttrLabelFor(out.checked)}: ${out.ok ? tx("sale bien") : tx("sale mal")})` : "";
      const note = { type: "market", category: next.category, text: `${ev.title}: ${out.text}${checked}` };
      return { ...next, playerTeam: team, career, notifications: mergeNotificationItems(next.notifications, [note], next.category) };
    });
  }

  function startProject(area, kind) {
    const spec = canStartProject(playerTeam, area, kind, budget, scale);
    if (!spec) return;
    // Primero el fondo de I+D del año; lo que falte, del presupuesto
    const fromFund = Math.min(playerDevFund(playerTeam), spec.money);
    if (spec.money - fromFund > 0) logMoneyMovement(tx("Proyecto de I+D ({0})", area), -(spec.money - fromFund));
    setPlayerTeam((t) => ({ ...startProjectOnTeam(t, area, kind, spec), devFund: Math.max(0, (t.devFund || 0) - fromFund) }));
    setGame((g) => bumpManagerActivity(g, "projects"));
  }

  // Wildcard del probador en el próximo GP (MotoGP)
  function toggleWildcard() {
    setPlayerTeam((t) => (t.wildcardNext ? { ...t, wildcardNext: false } : canEnterWildcard(t, category) ? { ...t, wildcardNext: true } : t));
  }

  function acceptPackage(packageId) {
    setPlayerTeam((t) => acceptPendingPackage(t, packageId, queueWarehouseProduction));
    setOpenPackageId(null);
  }

  function discardPackage(packageId) {
    setPlayerTeam((t) => discardPendingPackage(t, packageId));
    setOpenPackageId(null);
  }

  function startFactoryUpgrade() {
    const spec = canStartFacilityUpgrade(playerTeam, "factory", budget, scale);
    if (!spec) return;
    logMoneyMovement(tx("Ampliación de Fábrica"), -spec.money);
    setPlayerTeam((t) => startFacilityUpgrade(t, "factory", spec));
  }

  // --- Personal técnico (utils/staff.js) ---
  function staffOffersAfterGp(g) {
    let next = g;
    const notes = [];
    (next.staffOffers || []).forEach((o) => {
      if (o.round >= (next.round ?? 0) && o.seasonNumber === next.seasonNumber) return;
      const member = (next.playerTeam?.staffMembers || []).find((m) => m.id === o.memberId);
      // Sin respuesta: decide él, sin contraoferta tuya
      const leaves = member && Math.random() >= staffStayChance(member, o, next.playerTeam, null);
      const res = resolveStaffOffer(next, o.id, leaves ? "release-silent" : "stay");
      next = res.game;
      if (member) notes.push(leaves
        ? tx("{0} no ha esperado tu respuesta y se marcha a {1}.", member.name, o.teamName)
        : tx("{0} rechaza la oferta de {1} y se queda en el equipo.", member.name, o.teamName));
    });
    const offer = rollStaffPoachOffer(next.playerTeam, next.category, allTeamsFlat(next), next.staffOffers);
    if (offer) {
      const member = (next.playerTeam?.staffMembers || []).find((m) => m.id === offer.memberId);
      next = { ...next, staffOffers: [...(next.staffOffers || []), { ...offer, round: next.round, seasonNumber: next.seasonNumber }] };
      notes.push(SPORTING_STAFF_ROLES.includes(member?.role)
        ? tx("{0} quiere a {1} ({2}): le ofrece €{3} al año. Decide en Escudería → Dirección deportiva si igualas la oferta o le dejas ir.", offer.teamName, member?.name, roleLabel(member?.role), offer.salary.toLocaleString())
        : tx("{0} quiere a {1} ({2}): le ofrece €{3} al año. Decide en Escudería → Staff si igualas la oferta o le dejas ir.", offer.teamName, member?.name, roleLabel(member?.role), offer.salary.toLocaleString()));
    }
    if (!notes.length) return next;
    return { ...next, notifications: mergeNotificationItems(next.notifications, notes.map((text) => ({ type: "market", category: next.category, text })), next.category) };
  }

  // Marcas que entran en MotoGP (utils/manufacturerEntries.js): a mitad
  // de temporada puede salir el rumor (y, a veces, la oferta a tu equipo)
  function brandRumorAfterGp(g) {
    const { state, notes: rumorNotes, exitBrand } = rollBrandEntry(g);
    let next = state === g.motogpBrands ? g : { ...g, motogpBrands: state };
    // Una marca anuncia que se va: su equipo oficial ya no ofrece motos para el año que viene
    if (exitBrand) next = markLeavingWorksTeam(next, exitBrand);
    const notes = [...rumorNotes];
    // Ofertas de otras marcas a tu equipo si eres satélite y te acaba el
    // contrato, o si eres el equipo oficial de una marca que se va (en
    // cuanto lo anuncia, aunque ya se hubieran mirado las ofertas este año)
    const playerBrandLeaving = g.category === "motogp" && exitBrand && exitBrand === g.playerTeam?.manufacturer;
    if (g.category === "motogp" && (playerBrandLeaving || ((g.round ?? 0) >= SATELLITE_OFFER_ROUND && g.satelliteOffers?.season !== g.seasonNumber))) {
      const offers = satelliteOffersForPlayer(next.playerTeam, motogpTeamsOfGame(next), g.riderStandings || {}, g.motogpSeatTiers || DEFAULT_MOTOGP_BIKE_TIERS);
      next = { ...next, satelliteOffers: { season: g.seasonNumber, offers } };
      if (offers.length) notes.push(offers.length === 1
        ? tx("{0} quiere que tu equipo corra con sus motos la próxima temporada. Mira su oferta en Escudería.", offers[0].brand)
        : tx("{0} marcas quieren que tu equipo corra con sus motos la próxima temporada. Mira sus ofertas en Escudería.", offers.length));
    }
    if (!notes.length) return next;
    return { ...next, notifications: mergeNotificationItems(next.notifications, notes.map((text) => ({ type: "market", category: "motogp", text })), next.category) };
  }

  // Retiradas: desde el ecuador de la temporada, el piloto tuyo que ha
  // decidido dejarlo te lo comunica (utils/riderRetirement.js)
  function retirementsAfterGp(g) {
    const next = retirementNoticesAfterGp(g);
    if (next === g) return g;
    const { retireNotes = [], ...rest } = next;
    return { ...rest, notifications: mergeNotificationItems(rest.notifications, retireNotes.map(({ rider, isTestRider }) => ({
      type: "market", category: rest.category, riderId: photoIdFor(rider),
      text: isTestRider
        ? tx("{0}, vuestro piloto probador, os comunica que se retira al acabar la temporada.", rider.name)
        : tx("{0} os comunica que se retira al acabar la temporada. Su plaza queda libre para el año que viene.", rider.name),
    })), rest.category) };
  }

  // Concesiones de MotoGP (utils/motogpConcessions.js): suma los puntos de
  // constructores del GP y, a mitad y al final del año, revisa los rangos
  function concessionsAfterGpFor(g) {
    const next = concessionsAfterGp(g, seasonRoundCount("motogp"));
    if (next === g) return g;
    const { concessionNotes = [], ...rest } = next;
    if (!concessionNotes.length) return rest;
    return { ...rest, notifications: mergeNotificationItems(rest.notifications, concessionNotes.map((text) => ({ type: "dev", category: "motogp", text })), "motogp") };
  }

  // Equilibrado de prestaciones de los mundiales de motos de calle
  // (utils/bikeRegulations.js): avisos en su categoría
  function bopAfterGp(g) {
    const next = balanceOfPerformanceAfterGp(g);
    if (next === g) return g;
    const { bopNotes = [], ...rest } = next;
    let notifications = rest.notifications;
    bopNotes.forEach((n) => { notifications = mergeNotificationItems(notifications, [{ type: "dev", category: n.category, text: n.text }], n.category); });
    return { ...rest, notifications };
  }

  // Cesiones del GP: empiezan, terminan y peticiones de tus pilotos
  function loansAfterGp(g, events, requests) {
    const next = applyLoanEvents(g, events, requests);
    const { loanNotes = [], ...rest } = next;
    const notes = [...loanNotes, ...requests.map((q) => tx("{0} quiere a {1} cedido para sustituir a {2}: te paga €{3}. Respóndele antes del próximo GP en el Despacho.", q.borrowerTeamName, q.riderName, q.ownerName, q.fee.toLocaleString()))];
    if (!notes.length) return rest;
    return { ...rest, notifications: mergeNotificationItems(rest.notifications, notes.map((text) => ({ type: "market", category: rest.category, text })), rest.category) };
  }

  // Ceder (o no) a uno de tus pilotos a un equipo que lo ha pedido
  function answerLoanRequest(reqId, accept) {
    setGame((g) => {
      if (!g) return g;
      const req = (g.loanRequests || []).find((q) => q.id === reqId);
      const rest = (g.loanRequests || []).filter((q) => q.id !== reqId);
      if (!req || !accept) return { ...g, loanRequests: rest };
      const rider = g.playerTeam.riders.find((r) => r.id === req.riderId);
      const borrowerTeams = req.borrowerCat === g.category ? g.rivalTeams : g.otherCategories?.[req.borrowerCat]?.teams || [];
      const borrower = borrowerTeams.find((t) => t.id === req.borrowerTeamId);
      const owner = borrower?.riders.find((r) => r.id === req.ownerId);
      const stillOut = owner?.injury && owner.injury.sidelined && owner.injury.gpRemaining > 0;
      const available = rider && !rider.onLoan && !(rider.injury && rider.injury.sidelined && rider.injury.gpRemaining > 0);
      if (!borrower || !stillOut || !available) {
        return { ...g, loanRequests: rest, notifications: mergeNotificationItems(g.notifications, [{ type: "market", category: g.category, text: tx("La cesión de {0} ya no es posible.", req.riderName) }], g.category) };
      }
      const copy = loanCopy({ rider, fromCat: g.category, fromTeamId: "player", fromTeamName: teamDisplayName(g.playerTeam) }, owner);
      const prevSub = borrower.substitutes?.[req.ownerId];
      const swap = (t) => ({ ...t, budget: Math.max(0, (t.budget || 0) - req.fee), substitutes: { ...(t.substitutes || {}), [req.ownerId]: copy } });
      let next = req.borrowerCat === g.category
        ? { ...g, rivalTeams: g.rivalTeams.map((t) => (t.id === borrower.id ? swap(t) : t)) }
        : { ...g, otherCategories: { ...g.otherCategories, [req.borrowerCat]: { ...g.otherCategories[req.borrowerCat], teams: borrowerTeams.map((t) => (t.id === borrower.id ? swap(t) : t)) } } };
      // El libre que corría mientras tanto vuelve al mercado
      if (prevSub && !prevSub.loan) next = { ...next, freeAgents: [...(next.freeAgents || []), { ...prevSub, isNewTeamThisSeason: false }] };
      const events = [{ type: "start", rider: copy, toCat: req.borrowerCat, toTeamId: borrower.id, toTeamName: req.borrowerTeamName, ownerName: req.ownerName }];
      if (prevSub?.loan) events.unshift({ type: "end", rider: prevSub, toCat: req.borrowerCat, toTeamId: borrower.id, toTeamName: req.borrowerTeamName });
      const applied = applyLoanEvents(next, events, rest);
      const { loanNotes, ...clean } = applied;
      return { ...clean, notifications: mergeNotificationItems(clean.notifications, [{ type: "market", category: g.category, text: tx("{0} se va cedido a {1} para sustituir a {2}. Cobras €{3}.", req.riderName, req.borrowerTeamName, req.ownerName, req.fee.toLocaleString()) }], g.category) };
    });
  }

  // Tú pides un cedido para cubrir a tu lesionado
  function confirmLoanSubstitute(candidate) {
    if (!pendingSubstitution || !game) return;
    const cost = loanCost(candidate.rider, scale);
    if (cost > budget) return;
    const { riderId, fromTransition } = pendingSubstitution;
    const owner = playerTeam.riders.find((r) => r.id === riderId);
    const copy = loanCopy(candidate, owner);
    const toTeamName = teamDisplayName(playerTeam);
    setGame((g) => {
      if (!g) return g;
      const withSub = {
        ...g,
        playerTeam: { ...g.playerTeam, substitutes: { ...(g.playerTeam.substitutes || {}), [riderId]: copy } },
        budget: (g.budget || 0) - cost,
        economyLog: [...(g.economyLog || []).slice(-99), { round: g.round, seasonNumber: g.seasonNumber, label: tx("Cesión: {0}", candidate.rider.name), amount: -cost }],
        pendingSubstitution: null,
      };
      const { loanNotes, ...clean } = applyLoanEvents(withSub, [{ type: "start", rider: copy, toCat: g.category, toTeamId: "player", toTeamName, ownerName: owner?.name }], g.loanRequests || []);
      return clean;
    });
    const withLoan = { ...playerTeam, substitutes: { ...(playerTeam.substitutes || {}), [riderId]: copy } };
    if (fromTransition) goToSeasonPreseasonOrSubstitute(withLoan);
    else goToSeasonOrOfferSubstitute(withLoan, false, pendingSubstitution.skipIds ?? []);
  }

  // Paquetes de mejoras de MotoGP: a quién le llegan antes o después.
  // Si llevas el oficial, a tus satélites con prioridad; si llevas un
  // satélite, según la confianza de tu fábrica (utils/factoryRelation.js)
  function packageOffsets(g, gpRound) {
    const priority = priorityTeamNames(g);
    if (priority) return priority;
    if (!g?.factoryRelation || !playerIsMotoGpSatellite(g)) return null;
    const offset = factoryPackageOffset(g.factoryRelation, gpRound);
    return offset ? new Map([[g.playerTeam.name, offset]]) : null;
  }

  // Satélite de MotoGP: cómo está la relación con tu fábrica tras el GP
  function factoryRelationAfterGpFor(g) {
    const next = factoryRelationAfterGp(g);
    const { factoryNotes = [], ...rest } = next;
    if (!factoryNotes.length) return rest;
    return { ...rest, notifications: mergeNotificationItems(rest.notifications, factoryNotes.map((text) => ({ type: "market", category: "motogp", text })), rest.category) };
  }

  // Equipo oficial de MotoGP: cómo están sus satélites tras el GP
  // (satisfacción, peticiones, ultimátums, alquiler de motos)
  function satelliteRelationsAfterGp(g) {
    const next = satellitesAfterGp(g);
    const { satelliteNotes = [], ...rest } = next;
    if (!satelliteNotes.length) return rest;
    return { ...rest, notifications: mergeNotificationItems(rest.notifications, satelliteNotes.map((text) => ({ type: "market", category: "motogp", text })), rest.category) };
  }

  // Oferta a un satélite: se decide aquí (con la partida actual) y se
  // devuelve el resultado a la pantalla de negociación
  function proposeToSatellite(teamName, offer) {
    if (!game) return null;
    const team = (game.rivalTeams || []).find((t) => t.name === teamName);
    if (!team) return null;
    const rel = game.satelliteRelations?.[teamName];
    const renewAccepted = Boolean(offer.renewYears) && Math.random() < satelliteOfferChance(game, team, rel, offer);
    setGame((g) => (g ? applySatelliteOffer(g, teamName, offer, renewAccepted) : g));
    return renewAccepted;
  }

  // Aceptar la oferta de otra marca: el cambio se hace al acabar la temporada
  function acceptSatelliteOffer(brand) {
    setGame((g) => {
      if (!g) return g;
      const offer = (g.satelliteOffers?.offers || []).find((o) => o.brand === brand);
      if (!offer || !brandHasSatelliteRoom(brand, motogpTeamsOfGame(g), g.playerTeam.name)) {
        return { ...g, satelliteOffers: { ...g.satelliteOffers, offers: (g.satelliteOffers?.offers || []).filter((o) => o.brand !== brand) }, notifications: mergeNotificationItems(g.notifications, [{ type: "market", category: "motogp", text: tx("{0} ya no tiene hueco para tu equipo.", brand) }], g.category) };
      }
      return {
        ...g,
        playerTeam: { ...g.playerTeam, pendingManufacturerSwitch: brand, pendingManufacturerOffer: offer.tiers },
        satelliteOffers: { ...g.satelliteOffers, offers: [] },
        notifications: mergeNotificationItems(g.notifications, [{ type: "market", category: "motogp", text: tx("Aceptas la oferta de {0}: tu equipo correrá con sus motos la próxima temporada.", brand) }], g.category),
      };
    });
  }

  function declineSatelliteOffers() {
    setGame((g) => (g ? { ...g, satelliteOffers: { ...g.satelliteOffers, offers: [] } } : g));
  }

  function respondToBrandOffer(accept) {
    setGame((g) => {
      if (!g) return g;
      const brand = g.motogpBrands?.pendingEntry?.brand;
      const state = respondBrandOffer(g, accept);
      const text = accept
        ? tx("Aceptas la oferta de {0}: tu equipo será su equipo oficial la próxima temporada.", brand)
        : tx("Rechazas la oferta de {0}: buscará otro equipo.", brand);
      return { ...g, motogpBrands: state, notifications: mergeNotificationItems(g.notifications, [{ type: "market", category: "motogp", text }], g.category) };
    });
  }

  // La decisión (acepta o no) se toma aquí, con la partida actual, y
  // devuelve el resultado a la pantalla; después se aplica.
  function hireStaff({ memberId, role, slot = null, salary, years }) {
    if (!game) return { ok: false };
    const found = findStaffAnywhere(game, memberId);
    if (!found || found.where === "player") return { ok: false };
    const ask = Math.round(staffAsk(found.member, {
      scale, teamPrestige: teamAppeal(game.playerTeam),
      currentTeamPrestige: found.team ? teamAppeal(found.team) : 55,
      currentScale: found.team ? (CATEGORY_DATA[found.categoryKey]?.scale ?? 1) : null,
    }) * managerStaffAskFactor(game.manager?.attrs) * (game.gameMode === "career" ? repStaffAskFactor(game.career?.reputation) : 1));
    const nowKey = seasonNumber * 100 + round;
    const blockedUntil = (game.staffCooldowns || {})[memberId];
    if (blockedUntil && blockedUntil > nowKey) return { ok: false, reason: "cooldown" };
    if (!staffAccepts(salary, ask)) {
      setGame((g) => (g ? { ...g, staffCooldowns: { ...(g.staffCooldowns || {}), [memberId]: nowKey + 3 } } : g));
      return { ok: false, reason: "rejected", ask };
    }
    setGame((g) => (g ? bumpManagerActivity(hireStaffIntoPlayer(g, { memberId, role, slot, salary, years }).game, "hires") : g));
    return { ok: true };
  }

  function fireStaff(memberId) {
    setGame((g) => (g ? fireStaffFromPlayer(g, memberId) : g));
  }

  function renewStaff(memberId, salary, years) {
    const m = (playerTeam?.staffMembers || []).find((x) => x.id === memberId);
    if (!m) return { ok: false };
    const ask = staffRenewAsk(m, scale);
    if (m.refusesRenewal) return { ok: false, ask };
    if (!staffAccepts(salary, ask, { renewal: true, loyalty: m.loyalty })) return { ok: false, ask };
    setGame((g) => (g ? bumpManagerActivity(renewPlayerStaff(g, memberId, salary, years), "renewals") : g));
    return { ok: true };
  }

  function renewAllExpiring(roles = null) {
    setGame((g) => (g ? renewAllExpiringStaff(g, 2, Array.isArray(roles) ? roles : null) : g));
  }

  // Responder a un rival que tienta a alguien tuyo: igualar, mejorar o
  // dejarle ir. Decide siempre él (staffStayChance); el resultado vuelve
  // a la pantalla y queda en las notificaciones.
  function respondStaffOffer(offerId, choice) {
    const offer = (game?.staffOffers || []).find((o) => o.id === offerId);
    const member = offer && (playerTeam?.staffMembers || []).find((m) => m.id === offer.memberId);
    if (!offer || !member) return null;
    let stays = false;
    let counter = null;
    let text;
    if (choice === "release") {
      text = tx("{0} deja el equipo y se marcha a {1}.", member.name, offer.teamName);
    } else {
      counter = choice === "improve" ? staffImprovedSalary(offer) : offer.matchSalary;
      stays = Math.random() < staffStayChance(member, offer, playerTeam, counter);
      text = stays
        ? tx("{0} acepta tu contraoferta y se queda.", member.name)
        : tx("{0} rechaza tu contraoferta y se marcha a {1}.", member.name, offer.teamName);
    }
    setGame((g) => {
      if (!g) return g;
      const { game: next } = resolveStaffOffer(g, offerId, stays ? "keep" : "release", counter);
      return { ...next, notifications: mergeNotificationItems(next.notifications, [{ type: "market", category: g.category, text }], g.category) };
    });
    return { stays, text };
  }

  function startStaffUpgrade() {
    const spec = canStartFacilityUpgrade(playerTeam, "staff", budget, scale);
    if (!spec) return;
    logMoneyMovement(tx("Ampliación de Staff"), -spec.money);
    setPlayerTeam((t) => startFacilityUpgrade(t, "staff", spec));
  }

  function startSportingDirectorUpgrade() {
    const spec = canStartSportingDirectorUpgrade(playerTeam, budget, scale);
    if (!spec) return;
    logMoneyMovement(tx("Ampliación del Director Deportivo"), -spec.money);
    setPlayerTeam((t) => startSportingDirectorUpgrade_(t, spec));
  }

  function sendScout(rider, riderCategoryKey) {
    if (!canStartScoutMission(playerTeam, rider.id, riderCategoryKey)) return;
    if (riderCategoryKey !== category) logMoneyMovement(tx("Ojeador enviado: {0}", rider.name), -SCOUT_OUT_OF_CATEGORY_COST);
    setPlayerTeam((t) => startScoutMission(t, rider, riderCategoryKey));
    setGame((g) => bumpManagerActivity(g, "reports"));
  }

  function cancelScout(riderId) {
    setPlayerTeam((t) => cancelScoutMission(t, riderId));
  }

  // Reducing infrastructure, unlike building it, is instant — there's
  // no GP timer to wait out, just an immediate refund and a lower level.
  function startFactoryDowngrade() {
    const spec = canStartFacilityDowngrade(playerTeam, "factory", scale);
    if (!spec) return;
    logMoneyMovement(tx("Reducción de Fábrica"), spec.refund);
    setPlayerTeam((t) => applyFacilityDowngrade(t, "factory", spec));
  }

  function startStaffDowngrade() {
    const spec = canStartFacilityDowngrade(playerTeam, "staff", scale);
    if (!spec) return;
    logMoneyMovement(tx("Reducción de Staff"), spec.refund);
    setPlayerTeam((t) => applyFacilityDowngrade(t, "staff", spec));
  }

  // Choosing a sponsor (main or secondary) from the candidate offers
  // queued at season end — the only sponsor decision the player ever
  // makes directly; AI teams auto-pick the best payout instead
  // (resolveAiSponsorOffers, called at the same season-end moment).
  function chooseSponsorOffer(kind, offer) {
    if (!playerTeam) return;
    setPlayerTeam((t) => signSponsorOffer(t, kind, offer));
  }

  // The player's own decision to go looking for a sponsor instead of
  // waiting for one to notice them — a real option for a team whose
  // results just aren't going to attract organic interest on their own.
  function searchForSponsor(kind) {
    if (!playerTeam) return;
    setPlayerTeam((t) => startSponsorSearch(t, kind));
  }

  function cancelSearchForSponsor(kind) {
    if (!playerTeam) return;
    setPlayerTeam((t) => cancelSponsorSearch(t, kind));
  }

  // The player's own decision to walk away from a signed sponsor early
  // — a real cost (logMoneyMovement), not a free do-over.
  function cancelSponsorContractNow(kind) {
    if (!playerTeam) return;
    const result = cancelSponsorContract(playerTeam, kind);
    if (!result) return;
    logMoneyMovement(tx("Rescisión de patrocinio: {0}", playerTeam.sponsors[kind].name), -result.cancellationFee);
    setPlayerTeam(() => result.team);
  }

  function startWarehouseProduction(part) {
    if (!playerTeam) return;
    const cost = warehouseCost(part, scale, false, playerTeam.factory?.level);
    if (cost > budget) return;
    logMoneyMovement(tx("Fabricación: {0}", WAREHOUSE_LABELS[part] || part), -cost);
    setPlayerTeam((t) => ({ ...t, warehouse: queueWarehouseProduction(t.warehouse, part) }));
  }

  function startUrgentWarehouseProduction(part) {
    if (!playerTeam) return;
    const cost = warehouseCost(part, scale, true, playerTeam.factory?.level);
    if (cost > budget) return;
    logMoneyMovement(tx("Fabricación urgente: {0}", WAREHOUSE_LABELS[part] || part), -cost);
    setPlayerTeam((t) => ({ ...t, warehouse: urgentWarehouseProduction(t.warehouse, part) }));
  }

  function fireRider(riderId) {
    const isTestRider = playerTeam?.testRider?.id === riderId;
    const rider = isTestRider ? playerTeam.testRider : playerTeam?.riders.find((r) => r.id === riderId);
    if (!rider) return;
    // Cedido a otro equipo: hasta que vuelva no se le puede despedir
    if (rider.onLoan) {
      pushNotifications([{ type: "market", category, text: tx("{0} está cedido a {1}: no puedes despedirle hasta que vuelva.", rider.name, rider.onLoan.toTeamName) }]);
      return;
    }
    const cost = fireRiderCost(rider);
    if (cost > budget) return;
    logMoneyMovement(tx("Despido de {0}", rider.name), -cost);
    setPlayerTeam((t) => (isTestRider ? { ...t, testRider: null } : { ...t, riders: t.riders.filter((r) => r.id !== riderId) }));
    setFreeAgents((prev) => [...prev, { ...rider, role: "titular", contractYears: 0, isNewTeamThisSeason: false }]);
    setProfileTarget(null);
  }

  /* Signing a free agent mid-season (typically to fill a seat just
     vacated by a firing) — only ever a genuine free agent, never a
     contracted rider from another team, and never mid-season for a seat
     that isn't actually open. */
  function signFreeAgentNow(rider) {
    if (!playerTeam || playerTeam.riders.length >= rosterSize(playerTeam)) return;
    if (!isFreeAgentEligibleForCategory(rider, category)) return;
    const cost = Math.round(overallRating(rider) * 5000);
    if (cost > budget) return;
    logMoneyMovement(tx("Fichaje de {0} (agente libre)", rider.name), -cost);
    // (si la plaza del año que viene ya está comprometida, solo hasta final de temporada)
    const years = immediateSigningYearsCap(game, rider.id) ?? 2;
    setPlayerTeam((t) => ({ ...t, riders: [...t.riders, { ...rider, contractYears: years, isNewTeamThisSeason: true }] }));
    setFreeAgents((prev) => prev.filter((r) => r.id !== rider.id));
    setProfileTarget(null);
  }

  /* Where does this rider currently race, if anywhere? Used by the new
     negotiation engine (utils/marketNegotiations.js) to know who a
     compensation offer actually needs to go to. */
  function findTeamOwningRider(riderId, catKey) {
    if (catKey === category) {
      if (playerTeam && findInTeamRoster(playerTeam, riderId)) return playerTeam;
      for (const t of rivalTeams) { if (findInTeamRoster(t, riderId)) return t; }
      return null;
    }
    const catState = otherCategories[catKey];
    if (!catState) return null;
    for (const t of catState.teams) { if (findInTeamRoster(t, riderId)) return t; }
    return null;
  }

  /* How many riders are already contracted to the player's team for next
     season — currently-contracted riders not marked to be released,
     plus anyone already confirmed to join via a negotiation. A new
     offer can't be started once this reaches 2 (section 11: "cada
     equipo solo podrá tener dos pilotos con contrato para la siguiente
     temporada"). */
  function nextSeasonPlayerRiderCount() {
    return nextSeasonCommittedRiderCount(playerTeam, marketNegotiations, "player", category);
  }

  /* Starts a new negotiation for the player — "Hacer una oferta" (rider
     has more than a year left, so the current team's compensation is
     negotiated first) or "Intentar contratar" (one year left or a free
     agent, straight to the rider). Never resolves instantly — it's
     picked up the next time a Grand Prix is run (tickMarket, inside
     runRace). */
  /* Cobros del mercado para un equipo de la IA (rupturas de precontrato). */
  function payTeam(team, payments) {
    const due = (payments || []).filter((pm) => pm.toTeamId === team.id && team.id !== "player").reduce((sum, pm) => sum + (pm.amount || 0), 0);
    return due ? { ...team, budget: (team.budget || 0) + due } : team;
  }

  /* ---- Vestuario: charlas, argumentos y promesas (utils/riderTalks.js) ---- */

  // Una charla con un piloto tuyo desde su ficha (una por GP)
  function talkToRider(riderId, kind) {
    setGame((g) => {
      if (!g?.playerTeam) return g;
      const season = g.seasonNumber ?? 1;
      const pt = g.playerTeam;
      // El mismo piloto puede estar dos veces: el probador y su copia como
      // sustituto de un lesionado. La ficha muestra la copia, y antes la
      // charla solo se apuntaba al probador: en pantalla no cambiaba nada y
      // los botones parecían no responder. Ahora se hace sobre el que se ve
      // y se copia el resultado a todas sus apariciones.
      const shown = findInTeamRoster(pt, riderId);
      if (!shown || (shown.lastTalk?.season === season && shown.lastTalk?.round === round)) return g;
      const t = applyTalk(shown, kind, { standings: riderStandings, season, round, managerAttrs: g.manager?.attrs }).rider;
      const sync = (r) => (r?.id === riderId ? { ...r, lastTalk: t.lastTalk, morale: t.morale, moraleState: t.moraleState, teamTrust: t.teamTrust } : r);
      const substitutes = pt.substitutes ? Object.fromEntries(Object.entries(pt.substitutes).map(([owner, sub]) => [owner, sync(sub)])) : undefined;
      const next = { ...g, playerTeam: { ...pt, riders: pt.riders.map(sync), testRider: sync(pt.testRider), ...(substitutes ? { substitutes } : {}) } };
      return bumpManagerActivity(next, "talks");
    });
  }

  // Datos reales con los que se juzga cada argumento
  function persuasionFacts(rider, riderCategoryKey = category) {
    const teams = [playerTeam, ...(rivalTeams || [])].filter(Boolean);
    const { rank: bikeRank, field } = bikeRankOf(playerTeam, teams);
    const prestigeRank = [...teams].sort((a, b) => (b.prestige ?? 60) - (a.prestige ?? 60)).findIndex((t) => t.id === playerTeam.id) + 1;
    const mates = playerTeam.riders.filter((r) => r.id !== rider.id && !r.releasedAtSeasonEnd && !r.retiring);
    const persuasion = game?.persuasion || {};
    const firstRiderTaken = playerTeam.riders.some((r) => r.id !== rider.id && (r.promises || []).some((p) => p.kind === "first_rider" && p.status === "open"))
      || Object.entries(persuasion).some(([id, st]) => id !== String(rider.id) && st.season === seasonNumber && (st.promises || []).includes("first_rider")
        && (marketNegotiations || []).some((n) => String(n.riderId) === id && n.toTeamId === "player" && !["failed", "withdrawn"].includes(n.status)));
    // Si su moto actual (misma categoría) es mejor, lo de "moto ganadora" pesa menos
    const owner = riderCategoryKey === category ? findTeamOwningRider(rider.id, category) : null;
    return {
      bikeRank, field, prestigeRank,
      currentBikeBetter: !!(owner && owner.id !== playerTeam.id && bikeAvg(owner.bike) > bikeAvg(playerTeam.bike)),
      isFactory: playerTeam.tier === "Fábrica",
      bestTeammateOverall: mates.length ? Math.max(...mates.map(overallRating)) : 0,
      firstRiderTaken,
    };
  }

  // Un argumento o una promesa para convencer a un piloto (dos por temporada)
  function persuadeRider(rider, key, riderCategoryKey) {
    const facts = persuasionFacts(rider, riderCategoryKey);
    setGame((g) => {
      if (!g) return g;
      const season = g.seasonNumber ?? 1;
      const st = persuasionState(g.persuasion, rider.id, season);
      if (st.used.includes(key) || st.used.length >= MAX_PERSUASION_PER_SEASON) return g;
      if (key === "first_rider" && facts.firstRiderTaken) return g;
      const out = persuasionOutcome(rider, key, facts);
      const next = {
        season,
        wasOwn: st.wasOwn ?? !!(g.playerTeam?.riders.some((r) => r.id === rider.id) || g.playerTeam?.testRider?.id === rider.id),
        used: [...st.used, key],
        bonus: Math.round((st.bonus + out.bonus) * 1000) / 1000,
        promises: out.credible === "promise" ? [...st.promises, key] : st.promises,
        log: [...(st.log || []), { key, credible: out.credible, text: out.text }],
      };
      return { ...g, persuasion: { ...(g.persuasion || {}), [rider.id]: next } };
    });
  }

  /* La plaza de probador está ocupada (o ya prometida): un probador con
     contrato que no se marcha, o un fichaje de probador cerrado o en
     curso. Una sola plaza, un solo probador. */
  function testRiderSlotTaken() {
    if (playerTeam?.testRider && !playerTeam.testRider.releasedAtSeasonEnd && !playerTeam.testRider.retiring) return true;
    return (marketNegotiations || []).some((n) => n.toTeamId === "player" && n.kind !== "renewal" && n.riderTerms?.role === "probador"
      && !["failed", "withdrawn", "applied"].includes(n.status));
  }

  function createPlayerOffer(rider, categoryKey, teamOfferAmount, riderTerms, extra = null) {
    if (!playerTeam) return false;
    // Un sustituto tuyo no es piloto de tu plantilla: ficharle es un fichaje
    // desde su equipo de verdad (el que te lo ha cedido) o, si llegó de la
    // bolsa, como agente libre. Antes contaba como renovación de un piloto
    // propio, que al cambiar de temporada no se aplicaba a nadie: el acuerdo
    // salía firmado y el piloto se iba con otro equipo.
    const subCopy = !playerTeam.riders.some((r) => r.id === rider.id) && playerTeam.testRider?.id !== rider.id
      ? Object.values(playerTeam.substitutes || {}).find((s) => s?.id === rider.id) || null : null;
    let fromTeam;
    if (subCopy?.loan) {
      categoryKey = subCopy.loan.fromCat;
      fromTeam = (categoryKey === category ? rivalTeams : otherCategories[categoryKey]?.teams || []).find((t) => t.id === subCopy.loan.fromTeamId) || null;
    } else if (subCopy) {
      fromTeam = null;
    } else {
      fromTeam = findTeamOwningRider(rider.id, categoryKey);
    }
    const isRenewal = fromTeam?.id === "player";
    // Bug fixed: this used to block ANY new offer once the player
    // already had 2 titular seats committed for next season — correct
    // for a normal signing (there's genuinely no seat left), but it
    // never knew a "piloto probador" offer isn't competing for one of
    // those 2 seats at all — it's a completely separate slot (see
    // NegotiationScreen.jsx's own canOfferTestRiderRole toggle). A
    // player who'd just fired their test rider and tried to hire a
    // replacement got told "ya tenéis las dos plazas cubiertas" even
    // though the vacancy they were actually trying to fill had nothing
    // to do with those 2 seats. Only the titular count still blocks a
    // TITULAR offer; a probador offer only ever needs the test-rider
    // slot itself to be free.
    // Renovar a tu propio probador no ocupa plaza de titular ni la de
    // probador (ya es suya)
    const renewingTestRider = isRenewal && playerTeam.testRider?.id === rider.id;
    const offeringTestRiderRole = riderTerms?.role === "probador" && !renewingTestRider;
    if (!offeringTestRiderRole && !renewingTestRider && nextSeasonPlayerRiderCount() >= rosterSize(playerTeam)) {
      pushNotifications([{ type: "market", category: categoryKey, text: isRenewal
        ? tx("No podéis renovar a {0}: ya tenéis las dos plazas de la próxima temporada cubiertas.", rider.name)
        : tx("No podéis ofertar por {0}: ya tenéis las dos plazas de la próxima temporada cubiertas.", rider.name) }]);
      return false;
    }
    if (offeringTestRiderRole && testRiderSlotTaken()) {
      pushNotifications([{ type: "market", category: categoryKey, text: tx("No podéis ofertar por {0} como piloto probador: ya tenéis uno.", rider.name) }]);
      return false;
    }
    // A completed (or in-progress) renewal with their CURRENT team never
    // blocks a competing offer — the game already tells the player it
    // happened (see RiderProfileModal's "ya ha renovado" banner), but
    // the rider should still be free to weigh a genuinely better offer
    // from elsewhere against staying, exactly like in the real paddock.
    // A rival team ALSO negotiating for this same rider no longer
    // blocks it either — that's now a real bidding war, resolved by
    // resolvePendingNegotiations comparing every active offer on the
    // rider and letting them pick whichever one they actually prefer.
    // The only thing still refused here is the player trying to run
    // TWO of their own simultaneous negotiations for the same rider.
    const alreadyNegotiatingWithPlayer = marketNegotiations.some((n) => n.riderId === rider.id && n.toTeamId === "player" && !["failed", "withdrawn"].includes(n.status));
    if (alreadyNegotiatingWithPlayer) {
      pushNotifications([{ type: "market", category: categoryKey, text: tx("Ya tenéis una negociación abierta con {0}.", rider.name) }]);
      return false;
    }
    // Si ya pagasteis la rescisión a su equipo (pantalla de equipo), no hay que volver a negociarla
    const needsComp = needsTeamCompensation(rider, fromTeam?.id ?? null, "player") && !playerTeam.releaseClearances?.[rider.id];
    const negotiation = {
      ...createNegotiation({
        kind: isRenewal ? "renewal" : "signing", rider, categoryKey, fromTeam,
        toTeamId: "player", toTeamName: teamDisplayName(playerTeam),
        teamOfferAmount: needsComp ? teamOfferAmount : null,
        riderTerms, round, seasonNumber,
      }),
      ...(extra || {}),
    };
    setGame((g) => (g ? { ...g, marketNegotiations: [...(g.marketNegotiations || []), negotiation] } : g));
    return true;
  }

  /* The negotiation screen's own "send this offer" action — distinct
     from createPlayerOffer above (which always just opens a pending
     negotiation resolved at the next GP). Here the rider reacts to
     THIS specific offer right now: a genuinely strong one closes the
     deal on the spot, a genuinely weak one gets rejected on the spot,
     and everything in between falls back to the same "lo pensaré,
     te contesto en el próximo GP" pending flow createPlayerOffer
     already uses — reusing that exact infrastructure rather than
     building a second, parallel one. Returns the zone the offer
     landed in, so the screen knows which of the three reactions to
     show. */
  function sendNegotiationOffer(rider, categoryKey, teamOfferAmount, offeredTerms) {
    if (!playerTeam) return "frio";
    // Quien llega ahora a una plaza que el año que viene ya es de otro solo
    // firma hasta final de temporada (immediateSigningYearsCap)
    const yearsCap = phase === "complete-roster" ? immediateSigningYearsCap(game, rider.id) : null;
    const riderTerms = yearsCap ? { ...offeredTerms, years: Math.min(offeredTerms.years ?? 1, yearsCap) } : offeredTerms;
    const fromTeam = findTeamOwningRider(rider.id, categoryKey);
    const isRenewal = fromTeam?.id === "player";
    const isUnemployed = !fromTeam;
    // If the negotiation screen offered a specific MotoGP seat tier
    // (see NegotiationScreen.jsx's own isSplitMotoGpTeam comment),
    // score against THAT tier's real bike, not the team's flat
    // average — a promise of the better of your two seats should
    // actually read as a better offer, not the same number either way.
    // Bug fixed: this used to look up the tier against `categoryKey` —
    // the RIDER's own origin category, which for a cross-category
    // signing or a legend free agent with none at all could easily NOT
    // be "motogp" even while riderTerms.bikeTier was genuinely set
    // (only possible when the DESTINATION — playerTeam, via the app's
    // own `category` state — really is in MotoGP). motogpSeatTiers
    // itself is keyed by team name within the MotoGP category
    // specifically, so this needs the destination's category, never
    // the rider's.
    const offeredBikeAvg = riderTerms.bikeTier
      ? bikeAvg(bikeForSeat(playerTeam, motogpSeatTiers[playerTeam.name]?.findIndex((t) => t === riderTerms.bikeTier) ?? 0, category, manufacturerPreviousBikes, motogpSeatTiers))
      : bikeAvg(playerTeam.bike);
    const ctx = {
      fromCategoryKey: rider._fromCategoryKey || categoryKey,
      bikeAvgOffered: offeredBikeAvg,
      currentBikeAvg: fromTeam ? bikeAvg(fromTeam.bike) : offeredBikeAvg,
      isUnemployed,
      seasonsUnsigned: rider.seasonsUnsigned || 0,
      isRenewal,
      years: riderTerms.years,
      offeredRole: riderTerms.role,
      persuasionBonus: riderTerms.persuasion?.bonus || 0,
    };
    // El destino es la categoría de tu equipo (antes se usaba la del
    // piloto, y un ascenso o un descenso no contaba)
    const { zone, score } = negotiationThermometer(rider, playerTeam, category, riderTerms.salary, ctx);

    // Precontrato con otro equipo: solo lo rompe por una oferta claramente
    // mejor, y entonces pagáis a ese equipo la ruptura
    const precontract = (marketNegotiations || []).find((n) => n.riderId === rider.id && n.kind !== "renewal" && n.status === "confirmed" && n.toTeamId !== "player");

    // Oferta formal a través del representante: la respuesta llega tras el
    // próximo GP, comparada con las demás ofertas que tenga. Solo se
    // resuelve en el acto al completar la plantilla (no hay GP por
    // delante) o al ofrecer el puesto de probador.
    // Probador: firma en el acto solo un agente libre; a quien tiene contrato con otro equipo se le ficha para
    // la temporada que viene, como a cualquiera — si no, su equipo se
    // quedaría con un solo piloto a mitad de año
    const renewingTestRider = isRenewal && playerTeam.testRider?.id === rider.id;
    if (riderTerms.role === "probador" && !renewingTestRider && testRiderSlotTaken()) {
      pushNotifications([{ type: "market", category: categoryKey, text: tx("No podéis ofertar por {0} como piloto probador: ya tenéis uno.", rider.name) }]);
      return "frio";
    }
    const instant = phase === "complete-roster" || phase === "switch-market" || (riderTerms.role === "probador" && !fromTeam && !playerTeam.testRider);
    if (!instant) {
      let extra = null;
      if (precontract) {
        const fee = precontractBreakFee(rider, precontract, category);
        if (fee > budget) {
          pushNotifications([{ type: "market", category: categoryKey, text: tx("No tenéis presupuesto para romper el precontrato de {0} (€{1}).", rider.name, fee.toLocaleString()) }]);
          return null;
        }
        extra = { breakPrecontractId: precontract.id, breakFee: fee };
      }
      return createPlayerOffer(rider, categoryKey, teamOfferAmount, riderTerms, extra) ? "sent" : null;
    }

    if (precontract) {
      const fee = precontractBreakFee(rider, precontract, category);
      const rivalTeam = findTeamById(precontract.toTeamId, precontract.categoryKey);
      const rivalScore = rivalTeam ? computeJoinScore(rider, rivalTeam, precontract.categoryKey, precontract.riderTerms?.salary ?? rider.salary, {
        ...ctx, bikeAvgOffered: bikeAvg(rivalTeam.bike), isRenewal: false, years: precontract.riderTerms?.years,
      }) : 0;
      if (zone !== "favorable" || score < rivalScore + 0.12 || fee > budget) {
        pushNotifications([{ type: "market", category: categoryKey, text: fee > budget
          ? tx("No tenéis presupuesto para romper el precontrato de {0} (€{1}).", rider.name, fee.toLocaleString())
          : tx("{0} ya ha dado su palabra a {1}: solo la rompería por una oferta claramente mejor.", rider.name, precontract.toTeamName) }]);
        return score >= rivalScore && fee <= budget ? "dudoso" : "frio";
      }
      logMoneyMovement(tx("Ruptura del precontrato de {0} con {1}", rider.name, precontract.toTeamName), -fee);
      const pay = (t) => (t.id === precontract.toTeamId ? { ...t, budget: (t.budget || 0) + fee } : t);
      setGame((g) => (g ? {
        ...g,
        marketNegotiations: (g.marketNegotiations || []).map((n) => (n.id === precontract.id
          ? { ...n, status: "failed", log: [...(n.log || []), { round, text: tx("{0} rompe su precontrato; {1} recibe €{2}.", rider.name, precontract.toTeamName, fee.toLocaleString()) }] }
          : n)),
        rivalTeams: (g.rivalTeams || []).map(pay),
        otherCategories: Object.fromEntries(Object.entries(g.otherCategories || {}).map(([k, v]) => [k, { ...v, teams: (v.teams || []).map(pay) }])),
      } : g));
      pushNotifications([{ type: "market", category, text: tx("¡Golpe de mercado! {0} rompe su precontrato con {1} y ficha por vosotros. {1} recibe €{2}.", rider.name, precontract.toTeamName, fee.toLocaleString()) }]);
    }

    if (zone === "favorable") {
      if (isRenewal) {
        // A renewal doesn't move anyone between rosters — there's no
        // "transfer window" to wait for, so it lands immediately,
        // exactly like acceptCounterOfferAction already does.
        setPlayerTeam((t) => applyRenewalsToTeam(t, [{ teamId: t.id, riderId: rider.id, riderName: rider.name, years: riderTerms.years, salary: riderTerms.salary }]));
        // Se cierra al momento sin dejar negociación guardada: la experiencia se anota aquí
        setGame((g) => bumpManagerActivity(g, "renewals"));
      } else if (phase === "complete-roster") {
        // Bug fixed: a favorable signing from the "Completar plantilla"
        // screen fell into the exact same branch as every other
        // signing below — deferred as a "confirmed" negotiation,
        // waiting for a season transition to actually apply it. But
        // roster completion happens BEFORE the season it's for has
        // even started; there is no upcoming transition to catch it,
        // so the negotiation just sat there forever. The player saw
        // "ha firmado por tu equipo" and the rider never actually
        // showed up on the roster — stuck at 1 rider, with no way to
        // ever unlock "Empezar la temporada". This mirrors the
        // "dudoso" branch's own complete-roster special case just
        // below: apply it right here, right now, exactly like
        // createRosterCompletionOffer used to for this same screen.
        if (fromTeam && fromTeam.id !== "player") {
          // Piloto con contrato: se paga su cláusula y su equipo cubre la baja
          const clause = preseasonClauseFor(rider, categoryKey);
          if (clause > (budget || 0)) {
            pushNotifications([{ type: "market", category, text: tx("No tenéis presupuesto para pagar la cláusula de {0} (€{1}).", rider.name, clause.toLocaleString()) }]);
            return "frio";
          }
          setGame((g) => (g ? bumpManagerActivity(applyPlayerClauseSigning(g, { riderId: rider.id, fromCk: categoryKey, riderTerms }) || g, "hires") : g));
          return "favorable";
        }
        setGame((g) => {
          if (!g || !g.playerTeam || g.playerTeam.riders.length >= rosterSize(g.playerTeam)) return g;
          const nextFreeAgents = (g.freeAgents || []).filter((r) => r.id !== rider.id);
          const signedRider = { ...rider, contractYears: riderTerms.years, salary: riderTerms.salary, isNewTeamThisSeason: true };
          return bumpManagerActivity({ ...g, playerTeam: { ...g.playerTeam, riders: [...g.playerTeam.riders, signedRider] }, freeAgents: nextFreeAgents }, "hires");
        });
      } else if (riderTerms.role === "probador") {
        // Bug fixed (feature): a "piloto probador" signing shouldn't
        // wait for the season transition at all — unlike a titular
        // (a real seat swap the season-end engine needs to resolve
        // cleanly against everyone else's own roster decisions), the
        // test-rider slot is a completely separate, single-team
        // concern with nothing else competing for it. The player can
        // fill it the moment they find someone willing, exactly like a
        // renewal lands immediately above. Removes them from wherever
        // they currently are (a rival team, if any compensation step
        // was already cleared — see needsTeamStep above — or straight
        // from the free-agent pool) and places them directly into
        // playerTeam.testRider, right here, mid-season.
        setGame((g) => {
          if (!g || !g.playerTeam || g.playerTeam.testRider) return g;
          const signedRider = { ...rider, role: "probador", contractYears: riderTerms.years, salary: riderTerms.salary, isNewTeamThisSeason: true };
          const nextFreeAgents = (g.freeAgents || []).filter((r) => r.id !== rider.id);
          if (!fromTeam) {
            return bumpManagerActivity({ ...g, playerTeam: { ...g.playerTeam, testRider: signedRider }, freeAgents: nextFreeAgents }, "hires");
          }
          if (fromTeam.id === "player") return g; // shouldn't happen (isRenewal already handled above), but never double-apply
          const stripFromTeam = (t) => (t.id === fromTeam.id
            ? { ...t, riders: t.riders.filter((r) => r.id !== rider.id), testRider: t.testRider?.id === rider.id ? null : t.testRider }
            : t);
          return bumpManagerActivity({
            ...g,
            playerTeam: { ...g.playerTeam, testRider: signedRider },
            rivalTeams: (g.rivalTeams || []).map(stripFromTeam),
            otherCategories: Object.fromEntries(Object.entries(g.otherCategories || {}).map(([k, v]) => [k, { ...v, teams: (v.teams || []).map(stripFromTeam) }])),
            freeAgents: nextFreeAgents,
          }, "hires");
        });
      } else if (!precontract && (marketNegotiations || []).some((n) => n.riderId === rider.id && n.toTeamId !== "player"
        && !["confirmed", "applied", "failed", "withdrawn"].includes(n.status))) {
        // Hay otros equipos negociando con él (o el suyo intenta
        // renovarle): no firma en el acto, compara las ofertas y decide
        // tras el próximo GP, como cualquier otro piloto del mercado
        createPlayerOffer(rider, categoryKey, teamOfferAmount, riderTerms);
        pushNotifications([{ type: "market", category: categoryKey, text: tx("{0} tiene otras ofertas: decidirá tras el próximo GP.", rider.name) }]);
        return "dudoso";
      } else {
        // Bug fixed: this used to apply the signing immediately via
        // applyConfirmedNegotiations, moving the rider onto the
        // player's roster and off their current one right there, mid-
        // conversation — but a signing is only ever supposed to take
        // effect once the transfer window actually opens at the season
        // transition, exactly like every other signing in the game
        // (createPlayerOffer → acceptCounterOfferAction never moves a
        // signed rider immediately either, only a renewal does). The
        // rider would vanish from their current team mid-SEASON,
        // stop racing for them, and never actually land on the
        // player's team either, since applyConfirmedNegotiations was
        // never meant to run outside that one season-transition moment.
        // "Favorable" here only means the negotiation itself is
        // settled — no more back-and-forth needed — not that the
        // transfer has already happened. The rider keeps racing for
        // their current team as normal until the season actually ends.
        // Bug fixed (feature): release compensation, if owed at all, was
        // already paid or agreed separately BEFORE this screen is ever
        // reached directly (the clause, or TeamNegotiationScreen's own
        // offer) — charging it again here would double-pay the same fee.
        const negotiation = {
          ...createNegotiation({
            kind: "signing", rider, categoryKey, fromTeam, toTeamId: "player", toTeamName: teamDisplayName(playerTeam),
            teamOfferAmount: null, riderTerms, round, seasonNumber,
          }),
          status: "confirmed",
        };
        setGame((g) => (g ? { ...g, marketNegotiations: [...(g.marketNegotiations || []), negotiation] } : g));
      }
      return "favorable";
    }

    if (zone === "dudoso") {
      if (phase === "complete-roster") {
        // Bug fixed: this used to go through createRosterCompletionOffer,
        // which forces a "dudoso" answer to resolve right away via
        // resolveRosterNegotiationsNow — there's no next Grand Prix to
        // wait for while stuck on this screen. Now that "Iniciar
        // negociaciones" is the one path for every signing, including
        // this one, it needs the exact same immediate-resolution rule,
        // or a "dudoso" answer here would leave the player stranded
        // waiting for a round that's never going to arrive.
        setGame((g) => {
          if (!g) return g;
          // Con contrato: la cláusula se paga cuando diga que sí (resolveRosterNegotiationsNow)
          const withContract = fromTeam && fromTeam.id !== "player";
          const negotiation = {
            ...createNegotiation({
              kind: "signing", rider, categoryKey, fromTeam: withContract ? fromTeam : null,
              toTeamId: "player", toTeamName: teamDisplayName(playerTeam),
              teamOfferAmount: null, riderTerms, round, seasonNumber,
            }),
            ...(withContract ? { preseasonClause: true } : {}),
          };
          return resolveRosterNegotiationsNow(g, [...(g.marketNegotiations || []), negotiation]);
        });
      } else if (phase === "switch-market") {
        // Ventana de mercado al cambiar de equipo: se lo piensa y contesta ya
        if (createPlayerOffer(rider, categoryKey, teamOfferAmount, riderTerms)) setGame((g) => (g ? resolveSwitchNegotiationsNow(g) : g));
      } else {
        createPlayerOffer(rider, categoryKey, teamOfferAmount, riderTerms);
      }
      return "dudoso";
    }

    return "frio";
  }

  /* Called once the conversation actually closes (patience ran out with
     no pending offer left standing, or the rider rejected outright) —
     the 3-GP cooldown lives on the player's own team, keyed by rider,
     exactly like "se cansó de hablar contigo" would only ever apply to
     THIS team's own approaches, not the rider in general. */
  function startNegotiationCooldown(riderId) {
    setPlayerTeam((t) => ({ ...t, negotiationCooldowns: { ...(t.negotiationCooldowns || {}), [riderId]: round + NEGOTIATION_COOLDOWN_ROUNDS } }));
  }

  function openNegotiationScreen(rider, categoryKey) {
    // Bug fixed (feature): a rookie from this season's fresh class
    // (see generateRookieClass) is meant to be look-but-don't-touch
    // only for the FIRST HALF of the season they debut in — every team
    // gets a real chance to scout and evaluate them before signing
    // season opens at the midpoint, for the season after. Checking
    // against the CURRENT season number specifically (not some fixed
    // "just generated" flag) means this naturally stops applying the
    // moment the season actually turns over, same as the round check
    // stops applying once the midpoint passes.
    if (rider._rookieClassSeason === seasonNumber && round < Math.floor(CIRCUITS.length / 2)) {
      pushNotifications([{ type: "market", category: categoryKey, text: tx("{0} todavía está en su temporada de presentación — podrás negociar con ella/él a partir de la mitad de esta temporada.", rider.name) }]);
      return;
    }
    if (isNegotiationOnCooldown(playerTeam?.negotiationCooldowns, rider.id, round)) {
      pushNotifications([{ type: "market", category: categoryKey, text: tx("{0} todavía no quiere volver a hablar contigo — inténtalo más adelante.", rider.name) }]);
      return;
    }
    // Bug fixed: unlike createPlayerOffer (which already refuses to open
    // a new negotiation once nextSeasonPlayerRiderCount reaches 2, since
    // the season-end engine only ever expects the player's own roster
    // decisions to already be settled by the time it runs), this screen
    // had no equivalent guard — a "favorable" outcome applies the
    // signing immediately, mid-season, which the underlying engine was
    // never built to handle with a full roster. The rider got silently
    // stranded: pulled off their old team, never actually added to the
    // player's, and lost from the free-agent pool too. A renewal is
    // exempt since it doesn't add a new body to the roster at all.
    const sellingTeam = findTeamOwningRider(rider.id, categoryKey);
    const isRenewal = sellingTeam?.id === "player";
    // Quien ha decidido retirarse a final de año no negocia su futuro (en
    // "Completar plantilla" sí: se ficha para la temporada que empieza)
    if (phase !== "complete-roster" && (isRenewal ? ownRiderPlansToRetire(rider, seasonNumber) : plansToRetire(rider, seasonNumber))) {
      pushNotifications([{ type: "market", category, text: rider.retiring
        ? tx("{0} se retira al acabar la temporada: no hay nada que negociar.", rider.name)
        : tx("{0} está pensando en retirarse al acabar la temporada y no quiere comprometerse con nadie.", rider.name) }]);
      return;
    }
    if (!isRenewal && phase !== "complete-roster" && agesOutNextSeason(rider, category)) {
      pushNotifications([{ type: "market", category, text: tx("{0} no podrá correr en {1} la temporada que viene: supera la edad máxima.", rider.name, CATEGORY_DATA[category]?.label ?? category) }]);
      return;
    }
    if (isRenewal && playerTeam?.testRider?.id !== rider.id && (rider.contractYears ?? 0) <= 1 && agesOutNextSeason(rider, category)) {
      pushNotifications([{ type: "market", category, text: tx("No podéis renovarle: la temporada que viene supera la edad máxima de {0}.", CATEGORY_DATA[category]?.label ?? category) }]);
      return;
    }
    // Bug fixed (feature): same gap as createPlayerOffer/canStartNewOffer
    // (see their own comments) — this never knew a genuine test-rider
    // vacancy (playerTeam is a MotoGP factory team, playerTeam.testRider
    // is empty) is a completely separate slot from the 2 titular seats
    // this check was built to protect. Without this, the screen this
    // function opens never even got a chance to show
    // canOfferTestRiderRole's own toggle — the player got refused here,
    // one step before ever reaching it.
    //
    // Bug fixed: this originally checked the categoryKey PARAMETER
    // (this rider's own ORIGIN category — see AdvancedFreeAgentSearch's
    // own freeAgentEntries, which tags a free agent with
    // r._fromCategoryKey, null for a legend who's never actually raced
    // in this save) instead of `category`, the app's own state for
    // which category the PLAYER is actually playing. A legend free
    // agent like Pedrosa, with no _fromCategoryKey at all, silently
    // failed the "categoryKey === motogp" check even while negotiating
    // to join a MotoGP team, blocking the negotiation with no visible
    // explanation other than a notification easy to miss. Whether the
    // DESTINATION team has an open test-rider slot only ever depends on
    // the destination (the player's own team), never on wherever this
    // particular rider happens to have come from.
    const hasOpenTestRiderSlot = category === "motogp" && playerTeam && !testRiderSlotTaken() && !isRestrictedMotoGpSatellite(playerTeam, category, motogpSeatTiers);
    // En "Completar plantilla" se ficha para ya: cuenta la plaza vacía de
    // AHORA, no las del año que viene. Bug corregido: con un fichaje ya
    // apalabrado para la temporada siguiente (o una oferta sin contestar),
    // esas plazas salían cubiertas y no se podía negociar con nadie: la
    // pantalla pedía un piloto y no dejaba ficharlo, sin salida posible.
    const seatsFull = phase === "complete-roster"
      ? playerTeam.riders.length >= rosterSize(playerTeam)
      : nextSeasonPlayerRiderCount() >= rosterSize(playerTeam);
    if (!isRenewal && !hasOpenTestRiderSlot && seatsFull) {
      pushNotifications([{ type: "market", category: categoryKey, text: tx("No podéis negociar con {0}: ya tenéis las dos plazas de la próxima temporada cubiertas.", rider.name) }]);
      return;
    }
    // A rider with more than a year still on their contract needs their
    // CURRENT team's consent (a release fee) before the player ever
    // gets to speak with them directly — same real-world logic
    // needsTeamCompensation already uses elsewhere, but here it decides
    // which SCREEN opens rather than which fields to show on one screen.
    // Once the selling team has already agreed (immediately, or after
    // thinking it over for a GP — see resolvePendingReleaseClearances),
    // that clearance is remembered so reopening this same rider's
    // profile skips straight to the rider conversation, exactly like
    // point 3 of the design: no need to re-clear a deal already struck.
    // Completar plantilla: con el mercado cerrado no hay negociación con
    // el equipo — se paga su cláusula (el doble de su valor), y solo si
    // el piloto acaba firmando
    if (phase === "complete-roster" && sellingTeam && !isRenewal) {
      const clause = preseasonClauseFor(rider, categoryKey);
      if (clause > (budget || 0)) {
        pushNotifications([{ type: "market", category, text: tx("No tenéis presupuesto para pagar la cláusula de {0} (€{1}).", rider.name, clause.toLocaleString()) }]);
        return;
      }
      setNegotiationTarget({ rider, categoryKey, preseasonClause: clause, preseasonClauseTeam: teamDisplayName(sellingTeam) });
      return;
    }
    const alreadyCleared = playerTeam?.releaseClearances?.[rider.id];
    const needsTeamStep = !isRenewal && sellingTeam && !alreadyCleared && (rider.contractYears ?? 0) > 1;
    if (needsTeamStep) {
      setTeamNegotiationTarget({ rider, categoryKey, sellingTeam });
      return;
    }
    setNegotiationTarget({ rider, categoryKey });
  }

  function closeNegotiationScreen(riderId, endedInRejection) {
    if (endedInRejection) startNegotiationCooldown(riderId);
    setNegotiationTarget(null);
  }

  /* The team-negotiation screen's own "send this offer" action — same
     three-way shape as sendNegotiationOffer, but scoring whether the
     SELLING team accepts the release fee (computeTeamAcceptScore),
     not whether the rider wants to join. */
  function sendTeamNegotiationOffer(rider, categoryKey, sellingTeam, offerAmount) {
    const { zone } = teamNegotiationThermometer(rider, sellingTeam, offerAmount, scale);
    if (zone === "favorable") {
      logMoneyMovement(tx("Compensación acordada: {0}", rider.name), -offerAmount);
      setPlayerTeam((t) => ({ ...t, releaseClearances: { ...(t.releaseClearances || {}), [rider.id]: true } }));
    } else if (zone === "dudoso") {
      setGame((g) => (g ? {
        ...g,
        pendingReleaseClearances: [
          ...(g.pendingReleaseClearances || []),
          { id: `rc_${rider.id}_${round}`, riderId: rider.id, riderName: rider.name, categoryKey, sellingTeamId: sellingTeam.id, offerAmount, resolveAtRound: phase === "switch-market" ? round : round + 1 },
        ],
      } : g));
      // En la ventana de mercado no hay GP que esperar: su equipo contesta ya
      if (phase === "switch-market") resolvePendingReleaseClearancesNow();
    } else {
      startNegotiationCooldown(rider.id);
    }
    return zone;
  }

  /* Paying the release clause skips the team's own decision entirely —
     an immediate clearance, same as a "favorable" team response,
     just bought outright instead of persuaded. */
  function payReleaseClause(rider, categoryKey, sellingTeam) {
    const clauseAmount = Math.round(computeMarketValue(rider, scale) * 1.5);
    if (clauseAmount > (budget || 0)) {
      pushNotifications([{ type: "market", category: categoryKey, text: tx("No tenéis presupuesto para pagar la cláusula de {0} (€{1}).", rider.name, clauseAmount.toLocaleString()) }]);
      return;
    }
    logMoneyMovement(tx("Cláusula de rescisión: {0}", rider.name), -clauseAmount);
    setPlayerTeam((t) => ({ ...t, releaseClearances: { ...(t.releaseClearances || {}), [rider.id]: true } }));
    setTeamNegotiationTarget(null);
    setNegotiationTarget({ rider, categoryKey });
  }

  function closeTeamNegotiationScreen(outcome) {
    const target = teamNegotiationTarget;
    setTeamNegotiationTarget(null);
    // Point 3 of the design: an immediate "favorable" answer advances
    // straight into negotiating with the rider, in the same motion —
    // a "dudoso" one closes here and waits for the next Grand Prix;
    // the player comes back to the rider's own profile once resolved.
    if (outcome === "favorable" && target) setNegotiationTarget({ rider: target.rider, categoryKey: target.categoryKey });
  }

  /* The player's response to an unsolicited offer a rival has made for
     one of their own riders (section 14). Accepting only moves on to
     asking the rider themselves whether they actually want to leave —
     it doesn't sell them outright. */
  function respondToIncomingOffer(negotiationId, action, counterAmount) {
    setGame((g) => {
      if (!g) return g;
      const marketNegotiations2 = (g.marketNegotiations || []).map((n) => {
        if (n.id !== negotiationId) return n;
        if (action === "accept") return { ...n, status: "pending_rider", history: [...(n.history || []), { round, actor: "player", type: "accept" }], log: [...n.log, { round, text: tx("Aceptáis la compensación ofrecida.") }] };
        if (action === "counter") {
          return {
            ...n,
            status: "team_countered",
            teamOfferAmount: counterAmount,
            resolveAtRound: round + 1,
            history: [...(n.history || []), { round, actor: "player", type: "counter", teamOfferAmount: counterAmount }],
            log: [...n.log, { round, text: tx("Pedís €{0} de compensación.", Math.round(counterAmount).toLocaleString()) }],
          };
        }
        return { ...n, status: "failed", history: [...(n.history || []), { round, actor: "player", type: "reject" }], log: [...n.log, { round, text: tx("Rechazáis la oferta recibida.") }] };
      });
      return { ...g, marketNegotiations: marketNegotiations2 };
    });
  }

  /* Gestión completa de las contraofertas — the player accepts the AI's
     own counter figure outright, moving the negotiation one step
     forward exactly as described in the design. */
  function acceptCounterOfferAction(negotiationId) {
    // Bug fixed: accepting a rider's counter-offer only ever updated
    // the negotiation's own status to "confirmed" — the message
    // correctly said "aceptado", but nothing ever actually applied the
    // new terms to the roster. Renewals are meant to land immediately
    // (see applyRenewalsToTeam / tickMarket's "applied" status), but
    // that immediate application only ever ran from INSIDE tickMarket's
    // own resolution pass — a renewal accepted directly here, straight
    // from the player's own click, never passed through that pass at
    // all, so contractYears just sat there unchanged forever, one year
    // short, no matter how many times the player "accepted" it.
    const neg = (marketNegotiations || []).find((n) => n.id === negotiationId);
    if (neg && neg.kind === "renewal" && neg.status === "rider_countered" && neg.toTeamId === "player") {
      setPlayerTeam((t) => applyRenewalsToTeam(t, [{ teamId: t.id, riderId: neg.riderId, riderName: neg.riderName, years: neg.riderTerms.years, salary: neg.riderTerms.salary }]));
    }
    setMarketNegotiations((prev) => acceptCounterOffer(prev, negotiationId, round));
  }

  /* The player revises their numbers instead of accepting the counter —
     re-enters the pending state on whichever side is live and waits for
     the next Grand Prix, same as a brand new offer. No round limit; see
     negotiationLeverage in marketNegotiations.js for how the AI's own
     position naturally hardens instead. */
  function modifyPlayerOffer(negotiationId, newTeamOfferAmount, newRiderTerms) {
    setMarketNegotiations((prev) => modifyOffer(prev, negotiationId, { teamOfferAmount: newTeamOfferAmount, riderTerms: newRiderTerms }, round));
  }

  /* Cancels a negotiation for good — moves it to the "Retiradas" history
     bucket and the AI stops considering it entirely. */
  function withdrawPlayerOffer(negotiationId) {
    setMarketNegotiations((prev) => withdrawOffer(prev, negotiationId, round));
  }

  /* "Completar plantilla" (mandatory roster-completion gate): while this
     screen is open there is no season clock running — no Grand Prix is
     ever going to arrive to naturally resolve a pending negotiation.
     Rather than build a second negotiation system for this one screen,
     every negotiation the player touches here (create, accept a
     counter, revise an offer) is resolved immediately using the exact
     same scoring and state machine used everywhere else
     (resolvePendingNegotiations), just without the wait.

     Everything below reads and writes exclusively through the `g`
     parameter of a single setGame functional update per action —
     deliberately never through the outer closures (playerTeam,
     freeAgents, round, findTeamById, findRiderById...), which only
     reflect the last completed render. Two separate setGame calls
     issued back to back from the same handler both look correct in
     isolation, but the second one's helper functions were still
     reading last-render data, so the negotiation's resolveAtRound
     never actually got pulled back to the current round on the data
     resolvePendingNegotiations was scoring against — it kept waiting
     for a Grand Prix that was never coming. Doing the whole thing as
     one atomic update removes that entire class of staleness. */
  function findTeamInGame(g, teamId, catKey) {
    if (!teamId) return null;
    if (catKey === g.category) {
      if (g.playerTeam && g.playerTeam.id === teamId) return g.playerTeam;
      return (g.rivalTeams || []).find((t) => t.id === teamId) || null;
    }
    return (g.otherCategories?.[catKey]?.teams || []).find((t) => t.id === teamId) || null;
  }

  function findRiderInGame(g, riderId, catKey) {
    const teams = catKey === g.category ? [g.playerTeam, ...(g.rivalTeams || [])].filter(Boolean) : (g.otherCategories?.[catKey]?.teams || []);
    for (const t of teams) {
      const found = t.riders.find((r) => r.id === riderId);
      if (found) return found;
    }
    return (g.freeAgents || []).find((r) => r.id === riderId) || null;
  }

  /* Bug fixed: a duplicate rider (the exact same person appearing
     twice in a row on "Mis pilotos") was showing up mid-season, well
     before the next season transition — validateGlobalRiderIntegrity
     (utils/careerValidation.js) already catches and removes exactly
     this kind of duplicate, but it only ever ran once, at the very end
     of a season. Whatever the live weekly market's exact sequence that
     occasionally produces one (never fully pinned down — a strong
     suspect is a renewal and a separately-confirmed signing both
     resolving for the same rider in the same week, though it's rare
     enough it wasn't reproduced in isolation), a real, confirmed
     mid-season occurrence is more than enough reason to run the same
     cleanup every week too, not just at the one point it used to fire.
     Keeps the FIRST copy encountered (own team first, then rivals),
     silently drops any later one — a rider is either really on a
     roster or really a free agent, never both. */
  function dedupeRidersNow() {
    setGame((g) => {
      if (!g || !g.playerTeam) return g;
      const dedup = validateGlobalRiderIntegrity({
        playerTeam: g.playerTeam, rivalTeams: g.rivalTeams || [], otherCategories: g.otherCategories || {}, freeAgents: g.freeAgents || [],
      });
      if (!dedup.issues.length) return g;
      console.log("[market][integrity][weekly]", ...dedup.issues);
      return { ...g, playerTeam: dedup.playerTeam, rivalTeams: dedup.rivalTeams, otherCategories: dedup.otherCategories, freeAgents: dedup.freeAgents };
    });
  }

  /* Resolves any release-clause request a selling team was still
     "thinking over" once its own GP arrives — same weekly cadence as
     tickMarket, called right alongside it. A team that hasn't decided
     yet doesn't loop forever pondering: the same score that put it in
     "dudoso" territory gets one real coin-flip here, exactly like a
     rider's own pending offer is settled by resolvePendingNegotiations. */
  function resolvePendingReleaseClearancesNow() {
    setGame((g) => {
      if (!g || !(g.pendingReleaseClearances || []).length) return g;
      const stillPending = [];
      const toNotify = [];
      let nextPlayerTeam = g.playerTeam;
      let budgetDelta = 0;
      const newLogEntries = [];
      g.pendingReleaseClearances.forEach((req) => {
        if (req.resolveAtRound > g.round) { stillPending.push(req); return; }
        const sellingTeam = findTeamInGame(g, req.sellingTeamId, req.categoryKey);
        const rider = sellingTeam ? sellingTeam.riders.find((r) => r.id === req.riderId) : null;
        if (!sellingTeam || !rider) return; // rider moved on some other way — quietly drop the stale request
        const score = computeTeamAcceptScore(rider, sellingTeam, req.offerAmount, scale);
        if (Math.random() < score) {
          nextPlayerTeam = { ...nextPlayerTeam, releaseClearances: { ...(nextPlayerTeam.releaseClearances || {}), [req.riderId]: true } };
          budgetDelta -= req.offerAmount;
          newLogEntries.push({ round: g.round, seasonNumber: g.seasonNumber, label: tx("Compensación acordada: {0}", req.riderName), amount: -req.offerAmount });
          toNotify.push({ type: "market", category: req.categoryKey, text: tx("{0}: su equipo acepta vuestra compensación. Ya podéis entrar en su perfil y negociar el fichaje directamente con él.", req.riderName) });
        } else {
          toNotify.push({ type: "market", category: req.categoryKey, text: tx("{0}: su equipo rechaza vuestra compensación.", req.riderName) });
        }
      });
      if (toNotify.length) pushNotifications(toNotify);
      return {
        ...g,
        playerTeam: nextPlayerTeam,
        pendingReleaseClearances: stillPending,
        budget: (g.budget || 0) + budgetDelta,
        economyLog: newLogEntries.length ? [...(g.economyLog || []).slice(-99), ...newLogEntries].slice(-100) : g.economyLog,
      };
    });
  }

  function resolveRosterNegotiationsNow(g, negotiations, only = null) {
    const TERMINAL = ["confirmed", "failed", "withdrawn", "applied"];
    // Every negotiation touched from the "Completar plantilla" screen is
    // for the player's own team, in the player's own category — no
    // ambiguity to resolve, unlike the general-purpose market. A free
    // agent's own categoryKey is null (see FreeAgentsPanel's openProfile
    // call), so comparing it against g.category would never match and
    // silently skip forcing the negotiation forward — this is the exact
    // reason the previous fix still wasn't advancing anything.
    const forced = negotiations.map((n) => (
      TERMINAL.includes(n.status) || n.toTeamId !== "player" || (only && !only(n))
        ? n
        // Una cláusula de pretemporada conserva la categoría de origen del piloto
        : { ...n, categoryKey: n.preseasonClause ? n.categoryKey : g.category, resolveAtRound: g.round }
    ));
    const pass = resolvePendingNegotiations(forced, g.round, {
      findTeam: (teamId, catKey) => findTeamInGame(g, teamId, catKey),
      findRider: (riderId, catKey) => findRiderInGame(g, riderId, catKey),
      riderStandings: g.riderStandings, scale,
    });
    let nextPlayerTeam = g.playerTeam;
    let nextFreeAgents = g.freeAgents;
    // Cláusulas de pretemporada aceptadas por el piloto: se pagan ahora
    let clauseGame = null;
    const clauseDone = {};
    pass.negotiations.forEach((n) => {
      if (!n.preseasonClause || n.status !== "confirmed" || n.toTeamId !== "player") return;
      const clauseCap = immediateSigningYearsCap({ ...(clauseGame || g), marketNegotiations: pass.negotiations }, n.riderId);
      const applied = applyPlayerClauseSigning(clauseGame || g, { riderId: n.riderId, fromCk: n.categoryKey, riderTerms: clauseCap ? { ...n.riderTerms, years: Math.min(n.riderTerms.years, clauseCap) } : n.riderTerms });
      clauseDone[n.id] = applied ? "applied" : "failed";
      if (applied) clauseGame = applied;
    });
    if (clauseGame) {
      nextPlayerTeam = clauseGame.playerTeam;
      nextFreeAgents = clauseGame.freeAgents;
    }
    const finalNegotiations = pass.negotiations.map((n) => {
      if (clauseDone[n.id]) return { ...n, status: clauseDone[n.id] };
      if (n.status === "confirmed" && n.toTeamId === "player" && !n.fromTeamId && nextPlayerTeam.riders.length < rosterSize(nextPlayerTeam)) {
        const rider = nextFreeAgents.find((r) => r.id === n.riderId);
        if (rider) {
          const cap = immediateSigningYearsCap({ ...g, playerTeam: nextPlayerTeam, marketNegotiations: pass.negotiations }, rider.id);
          nextPlayerTeam = { ...nextPlayerTeam, riders: [...nextPlayerTeam.riders, { ...rider, contractYears: cap ? Math.min(n.riderTerms.years, cap) : n.riderTerms.years, salary: n.riderTerms.salary, isNewTeamThisSeason: true }] };
          nextFreeAgents = nextFreeAgents.filter((r) => r.id !== rider.id);
          return { ...n, status: "applied" };
        }
      }
      return n;
    });
    return { ...(clauseGame || g), playerTeam: nextPlayerTeam, freeAgents: nextFreeAgents, marketNegotiations: finalNegotiations };
  }

  function acceptRosterCompletionCounter(negotiationId) {
    setGame((g) => {
      if (!g) return g;
      const advanced = acceptCounterOffer(g.marketNegotiations || [], negotiationId, g.round);
      return resolveRosterNegotiationsNow(g, advanced);
    });
  }

  function modifyRosterCompletionOffer(negotiationId, _teamOfferAmount, newRiderTerms) {
    setGame((g) => {
      if (!g) return g;
      const advanced = modifyOffer(g.marketNegotiations || [], negotiationId, { teamOfferAmount: null, riderTerms: newRiderTerms }, g.round);
      return resolveRosterNegotiationsNow(g, advanced);
    });
  }

  /* "Despedir al finalizar la temporada" (section 12): the rider keeps
     racing normally all season, but their seat opens up for next season
     — letting the player line up a replacement (via createPlayerOffer)
     before the season is even over, without paying the immediate-
     rescission cost of the existing fireRider(). */
  function markReleaseAtSeasonEnd(riderId, released) {
    const isTestRider = playerTeam?.testRider?.id === riderId;
    const rider = isTestRider ? playerTeam.testRider : playerTeam?.riders.find((r) => r.id === riderId);
    if (!rider) return;
    // Once both of next season's seats are already committed through
    // firm contracts, this decision is closed — undoing a release here
    // would free up a seat that's already spoken for by someone else's
    // confirmed signing, over-committing the roster to 3 riders for 2
    // spots. The check reads the real contract/negotiation state
    // (nextSeasonPlayerRiderCount), never a UI flag, so it can't be
    // bypassed by reopening the screen or reloading a save.
    // Doesn't apply to the test rider seat at all — that's a completely
    // separate slot from the 2-titular roster this check protects.
    if (!isTestRider && !released && nextSeasonPlayerRiderCount() >= rosterSize(playerTeam)) return;
    // Su propia plaza, en cambio, sí puede estar ya prometida a otro probador
    if (isTestRider && !released && (marketNegotiations || []).some((n) => n.toTeamId === "player" && n.kind !== "renewal" && n.riderTerms?.role === "probador"
      && !["failed", "withdrawn", "applied"].includes(n.status))) return;
    const cost = computeReleaseAtSeasonEndCost(rider, scale);
    if (released && cost > budget) return;
    logMoneyMovement(released ? tx("Rescisión de contrato: {0}", rider.name) : tx("Anulación de rescisión: {0}", rider.name), released ? -cost : cost);
    setPlayerTeam((t) => {
      if (isTestRider) return { ...t, testRider: { ...t.testRider, releasedAtSeasonEnd: released } };
      const nextRiders = t.riders.map((r) => (r.id === riderId ? { ...r, releasedAtSeasonEnd: released } : r));
      return { ...t, riders: nextRiders };
    });
    // Designating a rider to leave cancels any renewal attempt still in
    // progress for them — without this, a renewal negotiation that
    // resolves on a later Grand Prix would quietly flip
    // releasedAtSeasonEnd back to false (applyRenewalsToTeam) and
    // silently undo this decision, on top of over-committing the
    // roster to more riders than the two available seats.
    if (released) {
      setGame((g) => {
        if (!g) return g;
        const cancelled = (g.marketNegotiations || []).map((n) => (
          n.riderId === riderId && n.toTeamId === "player" && !["failed", "withdrawn", "confirmed", "applied"].includes(n.status)
            ? { ...n, status: "withdrawn" }
            : n
        ));
        return { ...g, marketNegotiations: cancelled };
      });
    }
  }

  function simulateSprintForTeams(teams, circuitProfile, isWet, gridPositionById, categoryKey, notifQueue, pointsTable = SPRINT_POINTS, dnfScale = 0.6, isSprintStyle = true, roundsLeftOverride = null, tyreCtx = null, sessionName = null) {
    const roundsLeft = roundsLeftOverride ?? (CIRCUITS.length - round);
    const { results } = simulateFullGridRound(teams, circuitProfile, isWet, roundsLeft, gridPositionById, pointsTable, dnfScale, isSprintStyle, tyreCtx, confCtx(categoryKey));
    const resultsByTeam = {};
    results.forEach((r) => { (resultsByTeam[r.teamId] ||= []).push(r); });

    const newTeams = teams.map((t) => {
      const teamResults = resultsByTeam[t.id] || [];
      let warehouse = t.warehouse || initWarehouse();
      teamResults.forEach((r) => {
        if (!r.crashed || !r.dnfCause) return;
        warehouse = consumeWarehouseForResult(warehouse, r.dnfCause, r.injuryResult?.severity).warehouse;
      });

      const injuriesById = {};
      teamResults.forEach((r) => {
        if (r.injuryResult) injuriesById[r.id] = { ...r.injuryResult, sidelined: true, deferSubstituteDecision: true };
      });
      let riders = t.riders.map((r) => (injuriesById[r.id] ? { ...r, injury: injuriesById[r.id] } : r));
      // Bug fixed: this only ever applied injury updates to a
      // substitute's own entry, never bumpCareerStats — meaning any
      // Sprint (MotoGP) or Race 1 (Superbikes/Supersport/Sportbike/
      // WorldWCR) a substitute actually raced never counted toward her
      // OWN careerRaces/careerPodiums/careerWins at all, even for a
      // rider who spent half a season (or more) covering an injury.
      // That's exactly the kind of gap that made a rider's own
      // Trayectoria/Historial de temporadas look like she hadn't
      // raced, despite genuinely having done so.
      const substitutes = { ...(t.substitutes || {}) };
      Object.entries(substitutes).forEach(([ownerId, sub]) => {
        if (injuriesById[sub.id]) substitutes[ownerId] = { ...sub, injury: injuriesById[sub.id] };
        const subResult = teamResults.find((x) => x.id === sub.id);
        if (subResult) substitutes[ownerId] = bumpCareerStats(substitutes[ownerId], categoryKey, subResult.position, subResult.crashed, subResult.points, isSprintStyle, subResult);
      });

      riders = riders.map((r) => {
        const res = teamResults.find((x) => x.id === r.id);
        return res ? bumpCareerStats(r, categoryKey, res.position, res.crashed, res.points, isSprintStyle, res) : r;
      });

      // Wildcard del probador en la sprint: cuenta para su historial y, si
      // se lesiona, ya no corre el domingo (antes la lesión se perdía)
      const wildcardRes = t.testRider ? teamResults.find((x) => x.wildcard && x.id === t.testRider.id) : null;
      if (wildcardRes) {
        let testRider = bumpCareerStats(t.testRider, categoryKey, wildcardRes.position, wildcardRes.crashed, wildcardRes.points, isSprintStyle, wildcardRes);
        if (injuriesById[testRider.id]) testRider = { ...testRider, injury: injuriesById[testRider.id] };
        return { ...t, riders, substitutes, warehouse, testRider, wildcardSprintDone: true };
      }

      return { ...t, riders, substitutes, warehouse };
    });

    results.forEach((r) => {
      if (r.injuryResult) {
        notifQueue.push({
          type: "injury", category: categoryKey, riderId: photoIdFor(r),
          text: tx("{0} sufre una caída en {1} y se diagnostica {2} (lesión {3}). No podrá seguir corriendo este fin de semana.", r.name, sessionName ?? tx("el Sprint"), r.injuryResult.name.toLowerCase(), r.injuryResult.severityLabel),
        });
      }
    });

    return { teams: newTeams, results };
  }

  /**
   * Only relevant when the player's own category is Superbikes: on any
   * of the 10 weeks (out of 22) where Superbikes has no scheduled round
   * (see data/superbikesCalendar.js), there's nothing for the player to
   * race — but MotoGP/Moto2/Moto3 still race that week regardless, same
   * as any other week. This mirrors runQualifying/runRace's background-
   * category loops exactly, just with no played-category side at all,
   * and lands back in "season" with the round advanced instead of
   * showing a qualifying/race screen for a category that isn't racing.
   */
  function advanceRestWeek() {
    const circuitProfile = CIRCUIT_PROFILES[round];
    const isWet = Math.random() * 100 < circuitProfile.wetPct;
    const roundsLeft = CIRCUITS.length - round;
    const notifQueue = [];
    const poolRef = { pool: [...freeAgents], loanEvents: [], loanRequests: [] };
    // Cesiones de este GP (utils/riderLoans.js)
    const loanCtx = makeLoanContext(game, marketNegotiations);

    const applyWeekInjuries = (results) => {
      const injuriesById = {};
      results.forEach((r) => {
        if (!r.injuryResult) return;
        injuriesById[r.id] = { ...r.injuryResult, deferSubstituteDecision: true };
      });
      return injuriesById;
    };
    const applyInjuriesToTeam = (team, injuriesById) => {
      const ridersTouched = team.riders.some((r) => injuriesById[r.id]);
      const subsTouched = Object.values(team.substitutes || {}).some((s) => injuriesById[s.id]);
      if (!ridersTouched && !subsTouched) return team;
      const riders = team.riders.map((r) => (injuriesById[r.id] ? { ...r, injury: injuriesById[r.id] } : r));
      const substitutes = { ...(team.substitutes || {}) };
      Object.entries(substitutes).forEach(([ownerId, sub]) => {
        if (injuriesById[sub.id]) substitutes[ownerId] = { ...sub, injury: injuriesById[sub.id] };
      });
      return { ...team, riders, substitutes };
    };

    const nextOther = {};
    Object.entries(otherCategories).forEach(([key, catState]) => {
      // The player's own category (superbikes or supersport) is on a bye
      // week — and since both share the exact same 12-round calendar,
      // whichever of the two the player ISN'T playing (and so shows up
      // here, in otherCategories) is on its bye week too. There's no
      // race to simulate, but real time hasn't actually stopped: every
      // team's warehouse, R&D, and facilities still need a week's worth
      // of progress. Bug fixed: this used to leave the whole category
      // completely untouched on its own bye week — meaning WorldWCR (6
      // of 22 weeks) or WorldSPB/WorldSSP (12 of 22) lost that
      // administrative progress on every single week they didn't race,
      // while MotoGP/Moto2/Moto3 (racing every week) never lost any.
      if (!isCategoryRaceWeek(key, round)) {
        const catScale = CATEGORY_DATA[key].scale;
        const weeklyTeams = catState.teams.map((t) => withScoutingAdvanced(processTeamWeeklyProgress(t, key, { isPlayer: false, scale: catScale }, notifQueue).team).team);
        nextOther[key] = { ...catState, teams: weeklyTeams };
        return;
      }
      // Cada categoría en su propio circuito de esta semana (con tu
      // categoría parada pueden correr otras de calendario distinto)
      const catCircuitProfile = circuitProfileFor(key, round);
      const catRoundsLeft = roundsLeftForCategory(key, round);
      const qEntries = buildEntries(catState.teams, confCtx(key));
      const q = simulateQualifying(qEntries, catCircuitProfile, isWet, catRoundsLeft, key);
      const qInjuries = applyWeekInjuries(q.results);
      let teams = catState.teams.map((t) => applyInjuriesToTeam(t, qInjuries));

      let rS = { ...catState.riderStandings };
      let tS = { ...catState.teamStandings };
      let sW = { ...(catState.sprintWins || {}) };
      let sP = { ...(catState.sprintPodiums || {}) };
      let raceTeams = teams;

      // Carrera 1 (y la Superpole Race de WorldSBK), igual que en una
      // semana normal
      if (hasRace1Session(key, round)) {
        const race1Outcome = simulateSprintForTeams(teams, catCircuitProfile, isWet, q.gridPositionById, key, notifQueue, POINTS, 1, false, catRoundsLeft, null, tx("la Race 1"));
        raceTeams = race1Outcome.teams;
        race1Outcome.results.forEach((r) => { rS[r.id] = standingRow(rS[r.id], r, "A", round); });
        race1Outcome.results.forEach((r) => { if (!r.wildcard) tS[r.teamId] = (tS[r.teamId] || 0) + r.points; });
      }
      if (key === "superbikes") {
        const superpoleOutcome = simulateSprintForTeams(raceTeams, catCircuitProfile, isWet, q.gridPositionById, key, notifQueue, SPRINT_POINTS, 0.6, true, catRoundsLeft, null, tx("la Superpole Race"));
        raceTeams = superpoleOutcome.teams;
        superpoleOutcome.results.forEach((r) => { rS[r.id] = standingRow(rS[r.id], r, "S", round); });
        superpoleOutcome.results.forEach((r) => { if (!r.wildcard) tS[r.teamId] = (tS[r.teamId] || 0) + r.points; });
        superpoleOutcome.results.forEach((r) => { if (r.position === 1 && !r.crashed) sW[r.id] = (sW[r.id] || 0) + 1; });
        superpoleOutcome.results.forEach((r) => { if (r.position <= 3 && !r.crashed) sP[r.id] = (sP[r.id] || 0) + 1; });
      }

      if (key === "motogp") {
        const sprintOutcome = simulateSprintForTeams(teams, circuitProfile, isWet, q.gridPositionById, key, notifQueue);
        raceTeams = sprintOutcome.teams;
        sprintOutcome.results.forEach((r) => { rS[r.id] = standingRow(rS[r.id], r, "S", round); });
        sprintOutcome.results.forEach((r) => { if (!r.wildcard) tS[r.teamId] = (tS[r.teamId] || 0) + r.points; });
        sprintOutcome.results.forEach((r) => { if (r.position === 1 && !r.crashed) sW[r.id] = (sW[r.id] || 0) + 1; });
        sprintOutcome.results.forEach((r) => { if (r.position <= 3 && !r.crashed) sP[r.id] = (sP[r.id] || 0) + 1; });
      }

      const preRaceSnapshot = { ...tS };
      const { results: catResults } = simulateFullGridRound(raceTeams, catCircuitProfile, isWet, catRoundsLeft, q.gridPositionById, undefined, undefined, false, null, confCtx(key));
      catResults.forEach((r) => { rS[r.id] = standingRow(rS[r.id], r, "R", round); });
      catResults.forEach((r) => { if (!r.wildcard) tS[r.teamId] = (tS[r.teamId] || 0) + r.points; });
      const rW = { ...catState.riderWins };
      catResults.forEach((r) => { if (r.position === 1 && !r.crashed) rW[r.id] = (rW[r.id] || 0) + 1; });
      const rP = { ...catState.riderPodiums };
      catResults.forEach((r) => { if (r.position <= 3 && !r.crashed) rP[r.id] = (rP[r.id] || 0) + 1; });

      const catRows = raceTeams.map((t) => ({ id: t.id, points: preRaceSnapshot[t.id] || 0 })).sort((a, b) => b.points - a.points);
      const catPosMap = {};
      catRows.forEach((r, i) => { catPosMap[r.id] = i + 1; });
      const catScale = CATEGORY_DATA[key].scale;

      const teamsNext = [];
      raceTeams.forEach((t, i) => {
        const excludeSponsorNames = collectActiveSponsorNames([...teamsNext, ...raceTeams.slice(i + 1)]);
        teamsNext.push(withScoutingAdvanced(processTeamAfterRace(t, catResults, key, {
          isPlayer: false, position: catPosMap[t.id] || raceTeams.length, totalTeams: raceTeams.length, roundIndex: round, seasonNumber, totalRounds: CIRCUITS.length, scale: catScale, loans: loanCtx,
          excludeSponsorNames, marketNegotiations,
        }, poolRef, notifQueue)).team);
      });
      const teamsWithMorale = applyMoraleToCategoryTeams(teamsNext, rS, tS, rW, rP, catScale);

      nextOther[key] = { ...catState, teams: teamsWithMorale, riderStandings: rS, teamStandings: tS, riderWins: rW, riderPodiums: rP, sprintWins: sW, sprintPodiums: sP };
    });

    // The played category itself is on its own bye week (that's the
    // whole reason this function runs instead of runRace) — but real
    // time still moved forward one week, so the player's own team and
    // its rivals get exactly the same administrative upkeep the
    // background categories above just got. Bug fixed: before this,
    // NEITHER the player's team NOR its rivals were touched at all
    // during a rest week — every WorldWCR/WorldSPB/WorldSSP bye week
    // meant zero warehouse production and zero R&D/facility progress
    // for the player specifically, on top of the same gap for every
    // other team in the category above.
    const { team: playerAfterWeekly, projectArrivals: playerArrivals, facilityArrivals: playerFacilityArrivals } =
      processTeamWeeklyProgress(playerTeam, category, { isPlayer: true, scale }, notifQueue);
    playerFacilityArrivals.forEach((a) => {
      const label = a.kind === "factory" ? tx("Fábrica") : tx("Staff técnico");
      notifQueue.push({ type: "dev", category, text: tx("Mejora de {0} completada: nivel {1}.", label, a.newLevel) });
    });
    const { team: playerAfterScouting, sportingDirectorArrival } = withScoutingAdvanced(playerAfterWeekly);
    if (sportingDirectorArrival) notifQueue.push({ type: "dev", category, text: tx("Mejora del Director Deportivo completada: nivel {0}.", sportingDirectorArrival.newLevel) });
    const rivalsAfterWeekly = rivalTeams.map((t) => withScoutingAdvanced(processTeamWeeklyProgress(t, category, { isPlayer: false, scale }, notifQueue).team).team);

    // Bug fixed: market negotiations — new rumors, AI-vs-AI dealing,
    // incoming offers for the player, pending negotiations reaching
    // their resolution round — only ever ticked forward inside runRace,
    // exactly the same gap warehouse/R&D had. A rest week is still a
    // real week passing; the transfer market doesn't pause just because
    // this category's own category has no race this particular week.
    const marketTick = tickMarket(
      { marketRumors, marketNegotiations },
      {
        playerTeam: playerAfterScouting, rivalTeams: rivalsAfterWeekly, otherCategories: nextOther,
        freeAgents: poolRef.pool, category, round, totalRounds: CIRCUITS.length, seasonNumber, scale,
        riderStandings,
        findTeam: findTeamById, findRider: findRiderById,
      }
    );
    marketTick.notifications.forEach((n) => notifQueue.push({ type: "market", category: n.categoryKey || category, text: n.text }));
    // Rupturas de precontrato: pagáis vosotros; cobra el equipo que se queda sin el piloto
    (marketTick.payments || []).filter((pm) => pm.fromTeamId === "player").forEach((pm) => logMoneyMovement(tx("Ruptura del precontrato de {0} con {1}", pm.riderName, pm.toTeamName), -pm.amount));
    resolvePendingReleaseClearancesNow();
    dedupeRidersNow();

    const renewalsByCategory = {};
    marketTick.justConfirmedRenewals.forEach((r) => {
      (renewalsByCategory[r.categoryKey] ||= []).push(r);
    });
    const playerAfterRenewals = applyRenewalsToTeam(playerAfterScouting, renewalsByCategory[category] || []);
    const rivalsAfterRenewals = rivalsAfterWeekly.map((t) => payTeam(applyRenewalsToTeam(t, renewalsByCategory[category] || []), marketTick.payments));
    const nextOtherAfterRenewals = { ...nextOther };
    Object.keys(nextOtherAfterRenewals).forEach((key) => {
      const catRenewals = renewalsByCategory[key] || [];
      if (!catRenewals.length && !(marketTick.payments || []).length) return;
      nextOtherAfterRenewals[key] = {
        ...nextOtherAfterRenewals[key],
        teams: nextOtherAfterRenewals[key].teams.map((t) => payTeam(applyRenewalsToTeam(t, catRenewals), marketTick.payments)),
      };
    });

    poolRef.pool = poolRef.pool.map(decrementFreeAgentInjury);
    // MotoGP-only: this week's customerTop package delivery/enqueue
    // pass — see advanceMotoGpCustomerQueue's own comment. Runs
    // regardless of which category is actually played; it finds
    // MotoGP's teams itself wherever they currently live.
    const queueResult = advanceMotoGpCustomerQueue(playerAfterRenewals, rivalsAfterRenewals, nextOtherAfterRenewals, category, round, manufacturerCustomerQueue, motogpSeatTiers, notifQueue, packageOffsets(game, round));
    setGame((g) => (g ? {
      ...g,
      playerTeam: queueResult.playerTeam,
      rivalTeams: queueResult.rivalTeams,
      otherCategories: queueResult.otherCategories,
      manufacturerCustomerQueue: queueResult.manufacturerCustomerQueue,
      freeAgents: poolRef.pool,
      marketRumors: marketTick.marketRumors,
      marketNegotiations: marketTick.marketNegotiations,
      marketCallUps: marketTick.callUpWaiting || [],
      notifications: mergeNotificationItems(g.notifications, notifQueue, category),
      lastResult: { ...(g.lastResult || {}), arrivals: playerArrivals },
    } : g));
    setGame((g) => (g ? loansAfterGp(g, poolRef.loanEvents, poolRef.loanRequests) : g));
    const nextRound = round + 1;
    setRound(nextRound);
    if (nextRound >= CIRCUITS.length) setPhase("seasonend");
  }

  // managed = true → "Gestionar GP": antes de cada carrera del fin de
  // semana se elige la estrategia de neumáticos. false → simular como siempre.
  function startWeekend(managed = false) {
    if (!isCategoryRaceWeek(category, round)) {
      advanceRestWeek();
    } else if (playerTeam && playerTeam.riders.length === 0 && !Object.keys(playerTeam.substitutes || {}).length) {
      // Sin ningún piloto no hay GP que correr: primero hay que fichar
      setPhase("complete-roster");
    } else if (managed === true) {
      // GP gestionado: primero la rueda de prensa (simulando, no hay)
      const profile = circuitProfileFor(category, round);
      const questions = generatePressConference({
        categoryKey: category,
        playerTeam, standings: riderStandings, season: seasonNumber, round,
        categoryTeams: [playerTeam, ...(rivalTeams || [])], marketNegotiations, lastTopics: game?.lastPressTopics || [],
        circuitFlag: profile?.flag ?? null, rivalTeams: (rivalTeams || []).map((t) => ({ id: t.id, name: teamDisplayName(t) })),
      });
      if (questions.length) {
        setPressSession({ questions });
        setPhase("press");
      } else runQualifying(true);
    } else {
      runQualifying(false);
    }
  }

  // Fin de la rueda de prensa: la moral de los aludidos y los titulares
  function confirmPressConference(answers) {
    const session = pressSession;
    if (!session || !playerTeam) return;
    const { team } = applyPressAnswers(playerTeam, session.questions, answers);
    const teamName = teamDisplayName(playerTeam);
    const headlines = session.questions.map((q) => {
      const ans = q.answers.find((a) => a.key === answers[q.id]);
      const subject = team.riders.find((r) => r.id === q.riderIds[0]) || team.riders[0];
      if (!ans || !subject) return null;
      return {
        id: `press-${seasonNumber}-${round}-${q.id}`, kind: "press", text: `${teamName}: «${ans.label}»`, question: q.text,
        categoryKey: category, round, season: seasonNumber,
        riderId: subject.id, riderName: subject.name, riderPhotoId: photoIdFor(subject), riderNat: subject.nat,
        fromTeamId: "player", fromTeamName: teamName, fromTeamLogoId: playerTeam.logoId ?? null,
        toTeamId: null, toTeamName: null, toTeamLogoId: null, probability: null,
      };
    }).filter(Boolean);
    setGame((g) => (g ? {
      ...g,
      playerTeam: { ...g.playerTeam, riders: team.riders, testRider: team.testRider },
      marketRumors: appendRumors(g.marketRumors, headlines),
      lastPressTopics: session.questions.map((q) => q.topic),
      // Lo que has apostado en público: se juzga con la carrera de este GP
      pressBets: session.questions.flatMap((q) => {
        const ans = q.answers.find((a) => a.key === answers[q.id]);
        return ans?.bet ? [{ ...ans.bet, label: ans.label, season: seasonNumber, round }] : [];
      }),
      manager: g.manager ? { ...g.manager, activity: { ...(g.manager.activity || {}), press: (g.manager.activity?.press || 0) + 1 } } : g.manager,
    } : g));
    setPressSession(null);
    setPressDoneStart(true);
  }

  // La clasificación, ya con la moral que ha dejado la rueda de prensa
  useEffect(() => {
    if (!pressDoneStart) return;
    setPressDoneStart(false);
    runQualifying(true);
  }, [pressDoneStart]);

  function runQualifying(managed = false) {
    const mainCircuitProfile = CIRCUIT_PROFILES[round];
    const circuitName = circuitNameFor(category, round);
    const circuitProfile = circuitProfileFor(category, round);
    const isWet = Math.random() * 100 < circuitProfile.wetPct;
    const roundsLeft = roundsLeftForCategory(category, round);
    const notifQueue = [];

    const applyQualifyingInjuries = (results) => {
      const injuriesById = {};
      results.forEach((r) => {
        if (!r.injuryResult) return;
        injuriesById[r.id] = { ...r.injuryResult, deferSubstituteDecision: true };
        notifQueue.push({
          type: "injury", category: r.categoryKeyForNotif || category, riderId: photoIdFor(r),
          text: tx("{0} sufre una caída en clasificación y se diagnostica {1} (lesión {2}). No podrá disputar la carrera.", r.name, r.injuryResult.name.toLowerCase(), r.injuryResult.severityLabel),
        });
      });
      return injuriesById;
    };
    const applyInjuriesToTeam = (team, injuriesById) => {
      const ridersTouched = team.riders.some((r) => injuriesById[r.id]);
      const subsTouched = Object.values(team.substitutes || {}).some((s) => injuriesById[s.id]);
      if (!ridersTouched && !subsTouched) return team;
      const riders = team.riders.map((r) => (injuriesById[r.id] ? { ...r, injury: injuriesById[r.id] } : r));
      const substitutes = { ...(team.substitutes || {}) };
      Object.entries(substitutes).forEach(([ownerId, sub]) => {
        if (injuriesById[sub.id]) substitutes[ownerId] = { ...sub, injury: injuriesById[sub.id] };
      });
      return { ...team, riders, substitutes };
    };

    // --- Played category: player + rivals ---
    const playedEntries = buildEntries([playerTeam, ...rivalTeams], confCtx(category)).map((r) => ({ ...r, categoryKeyForNotif: category }));
    const playedQuali = simulateQualifying(playedEntries, circuitProfile, isWet, roundsLeft, category);
    const playedInjuriesById = applyQualifyingInjuries(playedQuali.results);
    const newPlayerTeam = applyInjuriesToTeam(playerTeam, playedInjuriesById);
    const newRivalTeams = rivalTeams.map((t) => applyInjuriesToTeam(t, playedInjuriesById));

    // --- Background categories ---
    const gridByCategory = { [category]: playedQuali.gridPositionById };
    const resultByCategory = { [category]: playedQuali.results };
    const nextOtherCategories = { ...otherCategories };
    Object.entries(otherCategories).forEach(([key, catState]) => {
      if (!isCategoryRaceWeek(key, round)) return; // no session this week — team stays untouched
      const catCircuit = circuitProfileFor(key, round);
      const catRoundsLeft = roundsLeftForCategory(key, round);
      const entries = buildEntries(catState.teams, confCtx(key)).map((r) => ({ ...r, categoryKeyForNotif: key }));
      const q = simulateQualifying(entries, catCircuit, isWet, catRoundsLeft, key);
      const injuriesById = applyQualifyingInjuries(q.results);
      nextOtherCategories[key] = { ...catState, teams: catState.teams.map((t) => applyInjuriesToTeam(t, injuriesById)) };
      gridByCategory[key] = q.gridPositionById;
      resultByCategory[key] = q.results;
    });

    setGame((g) => (g ? {
      ...g,
      playerTeam: newPlayerTeam,
      rivalTeams: newRivalTeams,
      otherCategories: nextOtherCategories,
      notifications: mergeNotificationItems(g.notifications, notifQueue, category),
      pendingQualifying: { isWet, gridByCategory, resultByCategory, circuitName, circuitProfile, managed },
      // Bug fixed (feature): only the played category's own grid used
      // to be kept — but resultByCategory (built just above, in the
      // very same loop) already has every category's grid, played or
      // not, since qualifying always runs for the whole weekend at
      // once. Keeping all of it means every category's own
      // "Clasificación" tab has real data, not just whichever one the
      // player happens to be racing.
      pendingQualifyingForHistory: resultByCategory,
    } : g));
    setPhase("qualifying");
  }

  /* ---- Estrategia de neumáticos (GP gestionado) ---- */
  const SESSION_RUNNERS = {
    sprint: (st) => runSprint(st),
    "worldsbk-race1": (st) => runSuperbikesRace1(st),
    "worldsbk-superpole": (st) => runSuperpoleRace(st),
    race: (st) => runRace(st),
  };

  // Siguiente carrera del fin de semana: en un GP gestionado se pasa
  // antes por la elección de neumáticos; si no, se simula directamente.
  function goToSession(sessionKey) {
    if (!pendingQualifying?.managed) { SESSION_RUNNERS[sessionKey](null); return; }
    const circuitProfile = pendingQualifying.circuitProfile;
    const fullLaps = estimateLaps(circuitProfile, category);
    const halfLaps = Math.max(3, Math.round(fullLaps / 2));
    const laps = sessionKey === "sprint" || sessionKey === "worldsbk-superpole" ? halfLaps : fullLaps;
    const forecast = buildSessionForecast({
      circuitName: pendingQualifying.circuitName, circuit: circuitProfile, qualiWet: pendingQualifying.isWet,
      categoryKey: category, sessionKey, laps,
    });
    const weekend = weekendTyresFor(buildEntries([playerTeam, ...rivalTeams]), forecast.hardEvent);
    setGame((g) => (g ? { ...g, weekendTyres: weekend, pendingTyreSession: { sessionKey, forecast } } : g));
    setPhase("tyres");
  }

  // Juegos de neumáticos de cada piloto para el fin de semana (se crean
  // al llegar a la primera carrera gestionada y se van gastando).
  function weekendTyresFor(entries, hardEvent) {
    const key = `${game?.seasonNumber ?? 1}-${round}-${category}`;
    const prev = game?.weekendTyres?.key === key ? game.weekendTyres : { key, byRider: {} };
    const byRider = { ...prev.byRider };
    entries.forEach((e) => { if (!byRider[e.id]) byRider[e.id] = initialStock(category, { hardEvent }); });
    return { key, byRider };
  }

  // Puntos, factor de abandonos y formato de cada carrera del fin de
  // semana (los mismos que usa cada runner).
  const MANAGED_SESSION = {
    sprint: { points: SPRINT_POINTS, dnfScale: 0.6, isSprint: true },
    "worldsbk-race1": { points: POINTS, dnfScale: 1, isSprint: false },
    "worldsbk-superpole": { points: SPRINT_POINTS, dnfScale: 0.6, isSprint: true },
    race: { points: POINTS, dnfScale: 1, isSprint: false },
  };

  // GP gestionado: la simulación de siempre da el ritmo base de cada
  // piloto (sin neumáticos ni abandonos); encima, vuelta a vuelta, van
  // el agua en pista, los neumáticos, las entradas a boxes, los modos y
  // los abandonos. La IA se calcula en el directo, reaccionando a lo que
  // hacen tus pilotos, con una semilla para que el pasado no cambie.
  function confirmTyreStrategy(playerChoices) {
    if (!pendingTyreSession || !pendingQualifying) return;
    const { sessionKey, forecast } = pendingTyreSession;
    const weather = resolveSessionWeather(forecast);
    const teams = [playerTeam, ...rivalTeams];
    const entries = buildEntries(teams);
    const playerIds = entries.filter((e) => e.teamId === "player").map((e) => e.id);
    const cfg = MANAGED_SESSION[sessionKey];
    const { circuitProfile, circuitName } = pendingQualifying;
    const roundsLeft = sessionKey === "sprint" ? CIRCUITS.length - round : roundsLeftForCategory(category, round);
    const laps = forecast.laps;
    const ctx = { laps, weather, abrasion: forecast.abrasion, allocation: forecast.allocation, pitSeconds: forecast.pitSeconds ?? 30 };
    const fWet = meanWetness(weather, laps);
    const isWet = fWet >= 0.5;
    const weekend = weekendTyresFor(entries, forecast.hardEvent);

    // Ritmo base: en seco y/o en mojado, mezclado según el agua de la carrera
    const simFor = (wet) => simulateFullGridRound(
      teams, circuitProfile, wet, roundsLeft, pendingQualifying.gridByCategory?.[category],
      cfg.points, cfg.dnfScale, cfg.isSprint, { liveIds: entries.map((e) => e.id) }, confCtx(category)
    );
    const drySim = fWet < 1 ? simFor(false) : null;
    const wetSim = fWet > 0 ? simFor(true) : null;
    const mainSim = fWet >= 0.5 ? (wetSim ?? drySim) : (drySim ?? wetSim);
    const dryById = Object.fromEntries((drySim?.results || []).map((r) => [r.id, r]));
    const wetById = Object.fromEntries((wetSim?.results || []).map((r) => [r.id, r]));
    const merged = mainSim.results.map((r) => {
      const d = dryById[r.id] ?? r;
      const w = wetById[r.id] ?? r;
      return { ...r, perf: d.perf * (1 - fWet) + w.perf * fWet, liveRisk: { dry: d.liveRisk, wet: w.liveRisk } };
    }).sort((x, y) => y.perf - x.perf).map((r, i) => ({ ...r, position: i + 1 }));
    const base = { ...mainSim, results: merged };

    // Neumáticos de salida: los tuyos y los de cada piloto de la IA
    const riders = {};
    base.results.forEach((r) => {
      const stock = weekend.byRider[r.id];
      const mine = playerChoices?.[r.id];
      const tyre = mine
        ? { front: mine.front, rear: mine.rear, srcF: mine.srcF ?? { used: null }, srcR: mine.srcR ?? { used: null }, wF0: mine.srcF?.used ?? 0, wR0: mine.srcR?.used ?? 0 }
        : aiStartChoice(forecast, ctx, stock);
      riders[r.id] = { ...tyre, liveRisk: r.liveRisk, stock };
    });

    const classification = buildClassificationDisplay(base.results, circuitProfile, null, category, cfg.isSprint);
    const liveLaps = classification[0]?.laps ?? laps;
    const liveSim = buildLiveRaceSimulation(classification, liveLaps, playerIds, null, pendingQualifying.gridByCategory?.[category]);
    const pick = (ids) => Object.fromEntries(ids.filter((id) => riders[id]).map((id) => [id, riders[id]]));

    const managed = {
      sessionKey, isWet, weather, roundsLeft, isSprint: cfg.isSprint, ctx: { ...ctx, laps: liveLaps },
      seed: Math.floor(Math.random() * 1e9),
      riders: pick(playerIds),
      aiRiders: pick(Object.keys(riders).filter((id) => !playerIds.includes(id))),
      base,
    };
    setGame((g) => (g ? {
      ...g,
      weekendTyres: weekend,
      pendingTyreSession: null,
      pendingLiveRace: { kind: sessionKey, ...liveSim, circuitName, isWet: weather.startWet, lapSeconds: referenceLapSeconds(circuitProfile, category), managed },
    } : g));
    setPhase("live-race");
  }

  // Al terminar el directo de un GP gestionado: la carrera de tus pilotos
  // (modos, paradas y abandonos) y, con ella, la de la IA rehacen la
  // clasificación; se gastan los juegos de neumáticos y el runner de la
  // sesión la aplica como siempre.
  function applyManagedOutcome(managed, outcome, baseFrames, orders = []) {
    const { sessionKey, base, isWet, weather, roundsLeft, riders, aiRiders, ctx, seed, isSprint } = managed;
    const circuitProfile = pendingQualifying?.circuitProfile;
    const pointsTable = MANAGED_SESSION[sessionKey].points;

    // Tus pilotos: lo decidido en el directo (o, si no llegó, neutral hasta el final)
    const players = {};
    const projs = {};
    Object.entries(riders).forEach(([id, rd]) => {
      let plan = outcome?.[id]?.plan ?? { changes: [], pits: [] };
      const fail = outcome?.[id] ? outcome[id] : finishRide(rd, ctx, plan);
      if (!outcome?.[id]) plan = { ...plan, limits: fail.limits };
      const proj = projectRide(rd, ctx, plan);
      projs[id] = proj;
      players[id] = {
        D: proj.D, crashLap: fail.crashLap ?? null, cause: fail.cause ?? null, pitLaps: proj.pitLaps, longLapLaps: proj.longLapLaps,
        tyres: proj.tyreAt[fail.crashLap ?? ctx.laps], sets: setsUsed(proj, fail.crashLap ?? null),
      };
    });
    // Órdenes de equipo: el tiempo que pierde quien cede o se queda detrás
    const ids = Object.keys(riders);
    const gaps = {};
    baseFrames.forEach((f, lap) => f.order.forEach((r) => { (gaps[r.id] ||= [])[lap] = r.gap; }));
    const team = applyTeamOrders({
      ids, gaps, D: Object.fromEntries(ids.map((id) => [id, players[id].D])),
      crash: Object.fromEntries(ids.map((id) => [id, players[id].crashLap])), orders, laps: ctx.laps,
    });
    ids.forEach((id) => { players[id].D = players[id].D.map((d, l) => d + (team.extra[id]?.[l] ?? 0)); });
    // La IA, con la misma semilla y lo que hicieron tus pilotos: lo mismo que se vio en el directo
    const ai = planAiRace({ results: base.results, frames: baseFrames, riders: aiRiders, ctx, isSprint, seed, players });
    const all = { ...ai.adjust, ...players };

    const adjusted = base.results.map(({ liveRisk, ...r }) => {
      const a = all[r.id];
      if (!a) return r;
      if (a.crashLap) {
        return {
          ...r, tyres: a.tyres, crashed: true, dnfCause: a.cause, crashLap: a.crashLap, perf: r.perf - 999, bestLapRoll: -Infinity,
          injuryResult: a.cause === "crash" ? rollInjury(r, circuitProfile, conditionAt(weather, a.crashLap) === "wet", roundsLeft ?? 22) : null,
        };
      }
      return { ...r, tyres: a.tyres, perf: r.perf - a.D[ctx.laps] / 0.18 };
    });
    adjusted.sort((a, b) => b.perf - a.perf);
    let pointsIdx = 0;
    const ranked = annotateTeammates(adjusted.map((r, i) => {
      let points = 0;
      if (!r.crashed && pointsIdx < pointsTable.length) { points = pointsTable[pointsIdx]; pointsIdx++; }
      return { ...r, position: i + 1, points };
    }));
    // Lo que tus pilotos achacan al muro (pesa en su confianza en el equipo)
    const blame = managedBlame({ ids, riders, ctx, outcome, projs, players, team, results: ranked });
    const results = ranked.map((r) => (blame[r.id]?.length ? { ...r, blame: blame[r.id] } : r));
    const fastestLapRiderId = fastestLapOf({ results: results.map((r) => ({ ...r, bestLapRoll: base.results.find((b) => b.id === r.id)?.bestLapRoll })), ctx, byRider: all });

    // Juegos gastados en esta carrera
    setGame((g) => {
      if (!g?.weekendTyres) return g;
      const byRider = { ...g.weekendTyres.byRider };
      Object.entries(all).forEach(([id, a]) => {
        const start = riders[id] ?? aiRiders[id];
        if (!byRider[id] || !start) return;
        byRider[id] = consumeSets(byRider[id], a.sets ?? []);
      });
      return { ...g, weekendTyres: { ...g.weekendTyres, byRider } };
    });
    SESSION_RUNNERS[sessionKey]({ isWet, tyreCtx: { preset: { results, poleRiderId: base.poleRiderId, fastestLapRiderId } }, skipLive: true });
  }

  /* Decisiones del muro que un piloto te reprocha tras un GP gestionado:
     caerse yendo al ataque que le pediste, perder un puesto (o la
     victoria) por hacerle ir conservador, quedarse fuera con el neumático
     equivocado, y las órdenes de equipo. */
  function managedBlame({ ids, riders, ctx, outcome, projs, players, team, results }) {
    const out = {};
    const add = (id, b) => { (out[id] ||= []).push(b); };
    ids.forEach((id) => {
      const proj = projs[id];
      const { crashLap, cause } = players[id];
      if (crashLap && cause === "crash" && ["attack1", "attack2"].includes(proj.modes[crashLap])) add(id, "attack_crash");
      if (!crashLap && proj.modes.some((m) => m === "save1" || m === "save2")) {
        // Lo que costó el plan de modos frente a ir neutral todo el rato
        const plan = outcome?.[id]?.plan ?? { changes: [], pits: [] };
        const neutral = projectRide(riders[id], ctx, { ...plan, changes: [] });
        const cost = proj.D[ctx.laps] - neutral.D[ctx.laps];
        const idx = results.findIndex((r) => r.id === id);
        const ahead = results.slice(0, idx).reverse().find((r) => !r.crashed);
        if (ahead && !ids.includes(ahead.id)) {
          const gap = (ahead.perf - results[idx].perf) * 0.18;
          if (cost > gap + 0.2) add(id, results[idx].position === 2 ? "conservative_win" : "conservative_cost");
        }
      }
      // Vueltas con el neumático equivocado más allá de la primera de cada
      // cambio de pista (la que no da tiempo a reaccionar)
      let wrong = 0;
      let streak = 0;
      const last = crashLap ?? ctx.laps;
      for (let l = 1; l <= last; l++) {
        const loss = proj.chances[l]?.typeLoss ?? 0;
        if (loss >= 2) { if (streak > 0 || l === 1) wrong += loss; streak += 1; } else streak = 0;
      }
      if (wrong > 12) add(id, "bad_pit");
    });
    if (team.yielded) {
      add(team.yielded, "order_yield");
      // Le prometiste ser el primer piloto: hacerle ceder la rompe
      const yielder = (playerTeam?.riders || []).find((r) => r.id === team.yielded);
      if ((yielder?.promises || []).some((p) => p.kind === "first_rider" && p.status === "open")) add(team.yielded, "promise_first");
    }
    (team.heldFasterIds?.length ? team.heldFasterIds : team.heldFaster ? [team.heldFaster] : []).forEach((id) => add(id, "order_held"));
    return out;
  }

  function tyreCurvesFrom(tyreCtx) {
    if (!tyreCtx?.byRider) return null;
    const curves = {};
    Object.entries(tyreCtx.byRider).forEach(([id, t]) => { if (t.curve) curves[id] = t.curve; });
    return curves;
  }

  function runSprint(strategy = null) {
    const strat = strategy?.tyreCtx ? strategy : null;
    const circuitProfile = pendingQualifying?.circuitProfile ?? CIRCUIT_PROFILES[round];
    const isWet = strat ? strat.isWet : (pendingQualifying?.isWet ?? (Math.random() * 100 < circuitProfile.wetPct));
    const gridByCategory = pendingQualifying?.gridByCategory ?? {};
    const notifQueue = [];

    const { teams: sprintTeams, results: sprintResults } = simulateSprintForTeams(
      [playerTeam, ...rivalTeams], circuitProfile, isWet, gridByCategory[category], category, notifQueue,
      undefined, undefined, undefined, undefined, strat?.tyreCtx
    );
    const [newPlayerTeam, ...newRivalTeams] = sprintTeams;

    const riderStandingsNext = { ...riderStandings };
    sprintResults.forEach((r) => { riderStandingsNext[r.id] = standingRow(riderStandingsNext[r.id], r, "S", round); });
    const teamStandingsNext = { ...teamStandings };
    sprintResults.forEach((r) => { if (!r.wildcard) teamStandingsNext[r.teamId] = (teamStandingsNext[r.teamId] || 0) + r.points; });
    const sprintWinsNext = { ...sprintWins };
    sprintResults.forEach((r) => { if (r.position === 1 && !r.crashed) sprintWinsNext[r.id] = (sprintWinsNext[r.id] || 0) + 1; });
    const sprintPodiumsNext = { ...sprintPodiums };
    sprintResults.forEach((r) => { if (r.position <= 3 && !r.crashed) sprintPodiumsNext[r.id] = (sprintPodiumsNext[r.id] || 0) + 1; });

    const gpShortName = tx(CIRCUITS[round].split("—")[0].trim());
    const playerSprintResults = sprintResults.filter((r) => r.teamId === "player");
    playerSprintResults.forEach((r) => {
      if (r.crashed || r.position > 3) return;
      const label = r.position === 1 ? tx("¡Victoria de {0} en el Sprint del {1}!", r.name, gpShortName) : tx("{0} sube al podio del Sprint (P{1}) en el {2}.", r.name, r.position, gpShortName);
      notifQueue.unshift({ type: "race", category, riderId: photoIdFor(r), text: label });
    });

    const classification = buildClassificationDisplay(sprintResults, circuitProfile, null, category, true);
    const liveLaps = classification[0]?.laps ?? Math.round((circuitProfile.records?.[category]?.laps ?? 20) / 2);
    const liveSim = buildLiveRaceSimulation(classification, liveLaps, newPlayerTeam.riders.map((r) => r.id), tyreCurvesFrom(strat?.tyreCtx), gridByCategory[category]);

    setGame((g) => (g ? {
      ...g,
      playerTeam: newPlayerTeam,
      rivalTeams: newRivalTeams,
      riderStandings: riderStandingsNext,
      teamStandings: teamStandingsNext,
      sprintWins: sprintWinsNext,
      sprintPodiums: sprintPodiumsNext,
      notifications: mergeNotificationItems(g.notifications, notifQueue, category),
      pendingSprintResult: {
        circuitName: CIRCUITS[round], circuitProfile, isWet, category,
        results: { [category]: sprintResults }, classificationByCategory: { [category]: classification }, arrivals: [],
      },
      pendingSprintForHistory: sprintResults,
      pendingLiveRace: strat?.skipLive ? null : { kind: "sprint", ...liveSim, circuitName: CIRCUITS[round], isWet, lapSeconds: referenceLapSeconds(circuitProfile, category) },
    } : g));
    setPhase(strat?.skipLive ? "sprint" : "live-race");
  }

  // Progreso del directo de un GP gestionado (modos, paradas, sorteos y
  // momento de la carrera): se guarda en la partida para que recargar no
  // vuelva a sortear nada.
  const liveSaveRef = useRef({ at: 0, pending: false });
  function saveManagedLive(live, important) {
    setGame((g) => (g?.pendingLiveRace?.managed ? { ...g, pendingLiveRace: { ...g.pendingLiveRace, managedLive: live } } : g));
    liveSaveRef.current.pending = important || liveSaveRef.current.pending === "now" ? "now" : "soon";
  }

  function finishLiveRace(outcome) {
    // Directo guardado con una versión anterior del GP gestionado: se
    // simula la sesión como siempre.
    if (pendingLiveRace?.managed && !pendingLiveRace.managed.base) {
      const k = pendingLiveRace.kind;
      setGame((g) => (g ? { ...g, pendingLiveRace: null } : g));
      SESSION_RUNNERS[k]?.(null);
      return;
    }
    if (pendingLiveRace?.managed) {
      applyManagedOutcome(pendingLiveRace.managed, outcome?.byRider ?? null, pendingLiveRace.frames, outcome?.orders ?? []);
      return;
    }
    const kind = pendingLiveRace?.kind;
    setGame((g) => (g ? { ...g, pendingLiveRace: null } : g));
    if (kind === "sprint") setPhase("sprint");
    else if (kind === "worldsbk-race1") setPhase("worldsbk-race1");
    else if (kind === "worldsbk-superpole") setPhase("worldsbk-superpole");
    else setPhase("result");
  }

  /**
   * Race 1 of the shared Superpole/Race1/Race2 weekend format — used by
   * both WorldSBK and WorldSSP, since both qualify with a Superpole and
   * both run a full-points Race 1 first. Same grid as Superpole
   * (pendingQualifying, left untouched here so whatever comes next —
   * WorldSBK's Superpole Race, or WorldSSP's Race 2 directly — can
   * still read it). Doesn't touch round/market/history — that only
   * happens once, at the very end of Race 2 (the existing runRace,
   * reused unchanged for both categories).
   */
  function runSuperbikesRace1(strategy = null) {
    const strat = strategy?.tyreCtx ? strategy : null;
    const circuitProfile = pendingQualifying?.circuitProfile ?? circuitProfileFor(category, round);
    const isWet = strat ? strat.isWet : (pendingQualifying?.isWet ?? (Math.random() * 100 < circuitProfile.wetPct));
    const gridByCategory = pendingQualifying?.gridByCategory ?? {};
    const circuitName = pendingQualifying?.circuitName ?? circuitNameFor(category, round);
    const superbikesRoundsLeft = roundsLeftForCategory(category, round);
    const notifQueue = [];

    const { teams: raceTeams, results: raceResults } = simulateSprintForTeams(
      [playerTeam, ...rivalTeams], circuitProfile, isWet, gridByCategory[category], category, notifQueue,
      POINTS, 1, false, superbikesRoundsLeft, strat?.tyreCtx, tx("la Race 1")
    );
    const [newPlayerTeam, ...newRivalTeams] = raceTeams;

    const riderStandingsNext = { ...riderStandings };
    raceResults.forEach((r) => { riderStandingsNext[r.id] = standingRow(riderStandingsNext[r.id], r, "A", round); });
    const teamStandingsNext = { ...teamStandings };
    raceResults.forEach((r) => { if (!r.wildcard) teamStandingsNext[r.teamId] = (teamStandingsNext[r.teamId] || 0) + r.points; });
    const riderWinsNext = { ...riderWins };
    raceResults.forEach((r) => { if (r.position === 1 && !r.crashed) riderWinsNext[r.id] = (riderWinsNext[r.id] || 0) + 1; });
    const riderPodiumsNext = { ...riderPodiums };
    raceResults.forEach((r) => { if (r.position <= 3 && !r.crashed) riderPodiumsNext[r.id] = (riderPodiumsNext[r.id] || 0) + 1; });

    const gpShortName = tx(circuitName.split("—")[0].trim());
    const playerResults = raceResults.filter((r) => r.teamId === "player");
    playerResults.forEach((r) => {
      if (r.crashed || r.position > 3) return;
      const label = r.position === 1 ? tx("¡Victoria de {0} en la Race 1 del {1}!", r.name, gpShortName) : tx("{0} sube al podio de la Race 1 (P{1}) en el {2}.", r.name, r.position, gpShortName);
      notifQueue.unshift({ type: "race", category, riderId: photoIdFor(r), text: label });
    });

    const classification = buildClassificationDisplay(raceResults, circuitProfile, null, category, false);
    const liveLaps = classification[0]?.laps ?? (circuitProfile.records?.[category]?.laps ?? 20);
    const liveSim = buildLiveRaceSimulation(classification, liveLaps, newPlayerTeam.riders.map((r) => r.id), tyreCurvesFrom(strat?.tyreCtx), gridByCategory[category]);

    setGame((g) => (g ? {
      ...g,
      playerTeam: newPlayerTeam,
      rivalTeams: newRivalTeams,
      riderStandings: riderStandingsNext,
      teamStandings: teamStandingsNext,
      riderWins: riderWinsNext,
      riderPodiums: riderPodiumsNext,
      notifications: mergeNotificationItems(g.notifications, notifQueue, category),
      pendingWorldSbkRace1: {
        circuitName, circuitProfile, isWet, category,
        results: { [category]: raceResults }, classificationByCategory: { [category]: classification }, arrivals: [],
      },
      pendingWorldSbkRace1ForHistory: raceResults,
      pendingLiveRace: strat?.skipLive ? null : { kind: "worldsbk-race1", ...liveSim, circuitName, isWet, lapSeconds: referenceLapSeconds(circuitProfile, category) },
    } : g));
    setPhase(strat?.skipLive ? "worldsbk-race1" : "live-race");
  }

  /**
   * Second of WorldSBK's three sessions — exactly like MotoGP's Sprint
   * (half points, same reduced-lap mechanics), same Superpole grid.
   * Chains to Race 2 (the existing runRace).
   */
  function runSuperpoleRace(strategy = null) {
    const strat = strategy?.tyreCtx ? strategy : null;
    const circuitProfile = pendingQualifying?.circuitProfile ?? circuitProfileFor(category, round);
    const isWet = strat ? strat.isWet : (pendingQualifying?.isWet ?? (Math.random() * 100 < circuitProfile.wetPct));
    const gridByCategory = pendingQualifying?.gridByCategory ?? {};
    const circuitName = pendingQualifying?.circuitName ?? circuitNameFor(category, round);
    const superbikesRoundsLeft = roundsLeftForCategory(category, round);
    const notifQueue = [];

    const { teams: sprintTeams, results: sprintResults } = simulateSprintForTeams(
      [playerTeam, ...rivalTeams], circuitProfile, isWet, gridByCategory[category], category, notifQueue,
      SPRINT_POINTS, 0.6, true, superbikesRoundsLeft, strat?.tyreCtx, tx("la Superpole Race")
    );
    const [newPlayerTeam, ...newRivalTeams] = sprintTeams;

    const riderStandingsNext = { ...riderStandings };
    sprintResults.forEach((r) => { riderStandingsNext[r.id] = standingRow(riderStandingsNext[r.id], r, "S", round); });
    const teamStandingsNext = { ...teamStandings };
    sprintResults.forEach((r) => { if (!r.wildcard) teamStandingsNext[r.teamId] = (teamStandingsNext[r.teamId] || 0) + r.points; });
    const sprintWinsNext = { ...sprintWins };
    sprintResults.forEach((r) => { if (r.position === 1 && !r.crashed) sprintWinsNext[r.id] = (sprintWinsNext[r.id] || 0) + 1; });
    const sprintPodiumsNext = { ...sprintPodiums };
    sprintResults.forEach((r) => { if (r.position <= 3 && !r.crashed) sprintPodiumsNext[r.id] = (sprintPodiumsNext[r.id] || 0) + 1; });

    const gpShortName = tx(circuitName.split("—")[0].trim());
    const playerResults = sprintResults.filter((r) => r.teamId === "player");
    playerResults.forEach((r) => {
      if (r.crashed || r.position > 3) return;
      const label = r.position === 1 ? tx("¡Victoria de {0} en la Superpole Race del {1}!", r.name, gpShortName) : tx("{0} sube al podio de la Superpole Race (P{1}) en el {2}.", r.name, r.position, gpShortName);
      notifQueue.unshift({ type: "race", category, riderId: photoIdFor(r), text: label });
    });

    const classification = buildClassificationDisplay(sprintResults, circuitProfile, null, category, true);
    const liveLaps = classification[0]?.laps ?? Math.round((circuitProfile.records?.[category]?.laps ?? 20) / 2);
    const liveSim = buildLiveRaceSimulation(classification, liveLaps, newPlayerTeam.riders.map((r) => r.id), tyreCurvesFrom(strat?.tyreCtx), gridByCategory[category]);

    setGame((g) => (g ? {
      ...g,
      playerTeam: newPlayerTeam,
      rivalTeams: newRivalTeams,
      riderStandings: riderStandingsNext,
      teamStandings: teamStandingsNext,
      sprintWins: sprintWinsNext,
      sprintPodiums: sprintPodiumsNext,
      notifications: mergeNotificationItems(g.notifications, notifQueue, category),
      pendingSuperpoleRace: {
        circuitName, circuitProfile, isWet, category,
        results: { [category]: sprintResults }, classificationByCategory: { [category]: classification }, arrivals: [],
      },
      pendingSuperpoleRaceForHistory: sprintResults,
      pendingLiveRace: strat?.skipLive ? null : { kind: "worldsbk-superpole", ...liveSim, circuitName, isWet, lapSeconds: referenceLapSeconds(circuitProfile, category) },
    } : g));
    setPhase(strat?.skipLive ? "worldsbk-superpole" : "live-race");
  }

  function runRace(strategy = null) {
    const strat = strategy?.tyreCtx ? strategy : null;
    const mainCircuitProfile = CIRCUIT_PROFILES[round];
    const circuitProfile = pendingQualifying?.circuitProfile ?? mainCircuitProfile;
    const circuitName = pendingQualifying?.circuitName ?? circuitNameFor(category, round);
    const isWet = strat ? strat.isWet : (pendingQualifying?.isWet ?? (Math.random() * 100 < circuitProfile.wetPct));
    const gridByCategory = pendingQualifying?.gridByCategory ?? {};
    const roundsLeft = roundsLeftForCategory(category, round);
    const notifQueue = [];
    const poolRef = { pool: [...freeAgents], loanEvents: [], loanRequests: [] };
    // Cesiones de este GP (utils/riderLoans.js)
    const loanCtx = makeLoanContext(game, marketNegotiations);

    // --- Played category: player + rivals ---
    const { results, poleRiderId, fastestLapRiderId } = simulateRound(playerTeam, rivalTeams, circuitProfile, isWet, roundsLeft, gridByCategory[category], undefined, undefined, false, strat?.tyreCtx, confCtx(category));

    let newPendingSub = pendingSubstitution;
    const playerCtx = { isPlayer: true, scale, marketNegotiations, roundIndex: round, seasonNumber, setPendingSub: (info) => { newPendingSub = info; } };
    // Bug fixed: this used to call advanceTeamProjects/processApprovedPackages/
    // advanceFacilityUpgrades directly here, THEN hand the already-advanced
    // team into processTeamAfterRace — which (now that it also has to run
    // this same administrative upkeep for a rest week, not just a race
    // week) would advance them a SECOND time every single race weekend.
    // processTeamAfterRace now runs this internally exactly once and hands
    // back the arrivals alongside the team, so nothing needs pre-advancing
    // here at all.
    const { team: playerProcessed, projectArrivals: arrivals, facilityArrivals } = processTeamAfterRace(playerTeam, results, category, playerCtx, poolRef, notifQueue);
    facilityArrivals.forEach((a) => {
      const label = a.kind === "factory" ? tx("Fábrica") : tx("Staff técnico");
      notifQueue.push({ type: "dev", category, text: tx("Mejora de {0} completada: nivel {1}.", label, a.newLevel) });
    });
    const { team: playerAfterScouting, sportingDirectorArrival } = withScoutingAdvanced(playerProcessed);
    if (sportingDirectorArrival) notifQueue.push({ type: "dev", category, text: tx("Mejora del Director Deportivo completada: nivel {0}.", sportingDirectorArrival.newLevel) });

    const rows = [
      { id: "player", points: teamStandings.player || 0 },
      ...rivalTeams.map((t) => ({ id: t.id, points: teamStandings[t.id] || 0 })),
    ].sort((a, b) => b.points - a.points);
    const posMap = {};
    rows.forEach((r, i) => { posMap[r.id] = i + 1; });

    const rivalsProcessed = [];
    rivalTeams.forEach((t, i) => {
      const excludeSponsorNames = collectActiveSponsorNames([playerTeam, ...rivalsProcessed, ...rivalTeams.slice(i + 1)]);
      rivalsProcessed.push(withScoutingAdvanced(processTeamAfterRace(t, results, category, {
        isPlayer: false, position: posMap[t.id] || rivalTeams.length + 1, totalTeams: rivalTeams.length + 1, roundIndex: round, seasonNumber, totalRounds: CIRCUITS.length, scale, loans: loanCtx,
        excludeSponsorNames, marketNegotiations,
      }, poolRef, notifQueue)).team);
    });

    const riderStandingsNext = { ...riderStandings };
    results.forEach((r) => { riderStandingsNext[r.id] = standingRow(riderStandingsNext[r.id], r, "R", round); });
    const riderWinsNext = { ...riderWins };
    results.forEach((r) => { if (r.position === 1 && !r.crashed) riderWinsNext[r.id] = (riderWinsNext[r.id] || 0) + 1; });
    const riderPodiumsNext = { ...riderPodiums };
    results.forEach((r) => { if (r.position <= 3 && !r.crashed) riderPodiumsNext[r.id] = (riderPodiumsNext[r.id] || 0) + 1; });
    const teamStandingsNext = { ...teamStandings };
    results.forEach((r) => { if (!r.wildcard) teamStandingsNext[r.teamId] = (teamStandingsNext[r.teamId] || 0) + r.points; });

    const [playerWithMoraleRaw, ...rivalsWithMorale] = applyMoraleToCategoryTeams(
      [playerAfterScouting, ...rivalsProcessed], riderStandingsNext, teamStandingsNext, riderWinsNext, riderPodiumsNext, scale
    );
    // Promesas de fichaje: la de una moto mejor se juzga a mitad de temporada
    const promiseCheck = checkBikePromises(playerWithMoraleRaw, [playerWithMoraleRaw, ...rivalsWithMorale], { season: seasonNumber, round, totalRounds: CIRCUITS.length });
    // Promesas de lo que hablaste para ficharle o renovarle: se apuntan al llegar
    const promiseAttach = attachPendingPromises(settlePastPromises(promiseCheck.team, seasonNumber), game?.persuasion, marketNegotiations, { season: seasonNumber, round, totalRounds: CIRCUITS.length });
    // Lo que dijiste en rueda de prensa, frente al resultado de la carrera
    const betJudge = judgePressBets(promiseAttach.team, game?.pressBets, results, { season: seasonNumber, round });
    betJudge.notes.forEach((text) => notifQueue.push({ type: "race", category, text }));
    // Pilotos mal pagados con contrato largo: piden renegociar
    const raiseTick = tickRaiseRequests(betJudge.team, scale, { season: seasonNumber, round });
    raiseTick.notes.forEach((n) => notifQueue.push({ type: "market", category, riderId: n.riderId, text: n.text }));
    const playerWithMorale = raiseTick.team;
    promiseCheck.notes.forEach((text) => notifQueue.push({ type: "market", category, text }));

    const playerResults = results.filter((r) => r.teamId === "player");
    // El wildcard de tu probador no suma premios ni puntos de patrocinio
    // para el equipo, y llevarlo cuesta dinero
    const playerOwnResults = playerResults.filter((r) => !r.wildcard);
    const playerRanWildcard = playerResults.some((r) => r.wildcard) || !!playerTeam.wildcardSprintDone;
    const gridSize = results.length;
    const prize = playerOwnResults.reduce((s, r) => s + prizeForPosition(r.position, r.crashed, scale, gridSize), 0);
    const runningCost = Math.round(teamRunningCost(scale, playerTeam.tier, category) * managerRunningCostFactor(game?.manager?.attrs)) + (playerRanWildcard ? wildcardEntryCost(scale, playerTeam.tier, category) : 0);
    const support = organizerSupport(scale, playerTeam.tier, category);

    // Player-facing race recap + notable results
    const gpShortName = tx(CIRCUITS[round].split("—")[0].trim());
    playerResults.forEach((r) => {
      if (r.crashed) return;
      if (r.position === 1) notifQueue.unshift({ type: "race", category, riderId: photoIdFor(r), text: tx("¡Victoria de {0} en el {1}!", r.name, gpShortName) });
      else if (r.position <= 3) notifQueue.unshift({ type: "race", category, riderId: photoIdFor(r), text: tx("{0} sube al podio (P{1}) en el {2}.", r.name, r.position, gpShortName) });
    });
    if (poleRiderId && playerTeam.riders.some((r) => r.id === poleRiderId)) {
      const poleRider = playerTeam.riders.find((r) => r.id === poleRiderId);
      if (poleRider) notifQueue.unshift({ type: "race", category, riderId: photoIdFor(poleRider), text: tx("{0} firma el mejor ritmo de la jornada en el {1}.", poleRider.name, gpShortName) });
    }
    notifQueue.unshift({ type: "race", category, text: tx("Resultado del {0}: {1}.", gpShortName, playerResults.map((r) => `${r.name} ${r.crashed ? tx("DNF") : `P${r.position}`}`).join(" · ")) });

    // --- Background categories (Moto2/Moto3 or MotoGP, whichever aren't played) ---
    const nextOtherCategories = {};
    const otherResultsByCat = {};
    const otherFastestLapByCat = {};
    const otherRace1ByCat = {};
    const otherSuperpoleByCat = {};
    let motogpSprintResultsForHistory = null;
    Object.entries(otherCategories).forEach(([key, catState]) => {
      if (!isCategoryRaceWeek(key, round)) {
        nextOtherCategories[key] = catState;
        return;
      }
      const catCircuit = circuitProfileFor(key, round);
      const catRoundsLeft = roundsLeftForCategory(key, round);
      let raceTeams = catState.teams;
      let rS = { ...catState.riderStandings };
      let tS = { ...catState.teamStandings };
      let sW = { ...(catState.sprintWins || {}) };
      let sP = { ...(catState.sprintPodiums || {}) };

      // MotoGP's sprint always runs on Saturday, whether or not it's the
      // category being played — simulated here, silently, right before
      // its own race, using the same qualifying grid.
      if (key === "motogp") {
        const sprintOutcome = simulateSprintForTeams(catState.teams, mainCircuitProfile, isWet, gridByCategory[key], key, notifQueue);
        raceTeams = sprintOutcome.teams;
        motogpSprintResultsForHistory = sprintOutcome.results;
        sprintOutcome.results.forEach((r) => { rS[r.id] = standingRow(rS[r.id], r, "S", round); });
        sprintOutcome.results.forEach((r) => { if (!r.wildcard) tS[r.teamId] = (tS[r.teamId] || 0) + r.points; });
        sprintOutcome.results.forEach((r) => { if (r.position === 1 && !r.crashed) sW[r.id] = (sW[r.id] || 0) + 1; });
        sprintOutcome.results.forEach((r) => { if (r.position <= 3 && !r.crashed) sP[r.id] = (sP[r.id] || 0) + 1; });
      }

      // WorldSBK runs Race 1 (full points) then the Superpole Race (half
      // points, like a Sprint) silently before its own Race 2 below —
      // same rules the player experiences directly when it's their own
      // category, just condensed into one background tick. Supersport,
      // Sportbike and WorldWCR share the same Superpole-quali/Race1/Race2
      // weekend but have no middle Superpole Race, so they only get the
      // Race 1 leg here — Race 2 is the ordinary simulateFullGridRound
      // call right after this block, same as it is for every other
      // category.
      if (hasRace1Session(key, round)) {
        const race1Outcome = simulateSprintForTeams(catState.teams, catCircuit, isWet, gridByCategory[key], key, notifQueue, POINTS, 1, false, catRoundsLeft, null, tx("la Race 1"));
        raceTeams = race1Outcome.teams;
        otherRace1ByCat[key] = race1Outcome.results;
        race1Outcome.results.forEach((r) => { rS[r.id] = standingRow(rS[r.id], r, "A", round); });
        race1Outcome.results.forEach((r) => { if (!r.wildcard) tS[r.teamId] = (tS[r.teamId] || 0) + r.points; });
      }

      if (key === "superbikes") {
        const superpoleOutcome = simulateSprintForTeams(raceTeams, catCircuit, isWet, gridByCategory[key], key, notifQueue, SPRINT_POINTS, 0.6, true, catRoundsLeft, null, tx("la Superpole Race"));
        raceTeams = superpoleOutcome.teams;
        otherSuperpoleByCat[key] = superpoleOutcome.results;
        superpoleOutcome.results.forEach((r) => { rS[r.id] = standingRow(rS[r.id], r, "S", round); });
        superpoleOutcome.results.forEach((r) => { if (!r.wildcard) tS[r.teamId] = (tS[r.teamId] || 0) + r.points; });
        superpoleOutcome.results.forEach((r) => { if (r.position === 1 && !r.crashed) sW[r.id] = (sW[r.id] || 0) + 1; });
        superpoleOutcome.results.forEach((r) => { if (r.position <= 3 && !r.crashed) sP[r.id] = (sP[r.id] || 0) + 1; });
      }

      const preRaceStandingsSnapshot = { ...tS };

      const { results: catResults, fastestLapRiderId: catFastestLapRiderId } = simulateFullGridRound(raceTeams, catCircuit, isWet, catRoundsLeft, gridByCategory[key], undefined, undefined, false, null, confCtx(key));
      otherResultsByCat[key] = catResults;
      otherFastestLapByCat[key] = catFastestLapRiderId;
      catResults.forEach((r) => { rS[r.id] = standingRow(rS[r.id], r, "R", round); });
      catResults.forEach((r) => { if (!r.wildcard) tS[r.teamId] = (tS[r.teamId] || 0) + r.points; });
      const rW = { ...catState.riderWins };
      catResults.forEach((r) => { if (r.position === 1 && !r.crashed) rW[r.id] = (rW[r.id] || 0) + 1; });
      const rP = { ...catState.riderPodiums };
      catResults.forEach((r) => { if (r.position <= 3 && !r.crashed) rP[r.id] = (rP[r.id] || 0) + 1; });

      const catRows = raceTeams.map((t) => ({ id: t.id, points: preRaceStandingsSnapshot[t.id] || 0 })).sort((a, b) => b.points - a.points);
      const catPosMap = {};
      catRows.forEach((r, i) => { catPosMap[r.id] = i + 1; });
      const catScale = CATEGORY_DATA[key].scale;

      const teamsNext = [];
      raceTeams.forEach((t, i) => {
        const excludeSponsorNames = collectActiveSponsorNames([...teamsNext, ...raceTeams.slice(i + 1)]);
        teamsNext.push(withScoutingAdvanced(processTeamAfterRace(t, catResults, key, {
          isPlayer: false, position: catPosMap[t.id] || raceTeams.length, totalTeams: raceTeams.length, roundIndex: round, seasonNumber, totalRounds: CIRCUITS.length, scale: catScale, loans: loanCtx,
          excludeSponsorNames, marketNegotiations,
        }, poolRef, notifQueue)).team);
      });
      const teamsWithMorale = applyMoraleToCategoryTeams(teamsNext, rS, tS, rW, rP, catScale);

      nextOtherCategories[key] = { ...catState, teams: teamsWithMorale, riderStandings: rS, teamStandings: tS, riderWins: rW, riderPodiums: rP, sprintWins: sW, sprintPodiums: sP };
    });

    const gpResultsByCategory = { ...otherResultsByCat, [category]: results };
    // Bug fixed (feature): sprintResults/race1Results/superpoleResults
    // used to be flat arrays for whichever ONE category the player
    // happened to be playing — but the background-category loop just
    // above already computes every one of these for every OTHER
    // category too (motogpSprintResultsForHistory, otherRace1ByCat,
    // otherSuperpoleByCat), it just used to throw that detail away
    // after adding the points to standings. Merged here into one
    // object per session type, keyed by category, so every category's
    // own qualifying/sprint/race1/superpole is available regardless of
    // which one is actually being played this save.
    const gpSprintByCategory = { ...(motogpSprintResultsForHistory ? { motogp: motogpSprintResultsForHistory } : {}), ...(pendingSprintForHistory ? { motogp: pendingSprintForHistory } : {}) };
    const gpRace1ByCategory = { ...otherRace1ByCat, ...(pendingWorldSbkRace1ForHistory ? { [category]: pendingWorldSbkRace1ForHistory } : {}) };
    const gpSuperpoleByCategory = { ...otherSuperpoleByCat, ...(pendingSuperpoleRaceForHistory ? { [category]: pendingSuperpoleRaceForHistory } : {}) };
    const gpHistoryEntry = buildGpHistoryEntry({
      round, seasonNumber, circuitName, isWet, resultsByCategory: gpResultsByCategory,
      qualifyingResultsByCategory: pendingQualifyingForHistory,
      sprintResultsByCategory: gpSprintByCategory,
      race1ResultsByCategory: gpRace1ByCategory,
      superpoleResultsByCategory: gpSuperpoleByCategory,
    });

    const fastestLapByCategory = { ...otherFastestLapByCat, [category]: fastestLapRiderId };
    const classificationByCategory = {};
    Object.entries(gpResultsByCategory).forEach(([key, catResults]) => {
      classificationByCategory[key] = buildClassificationDisplay(catResults, circuitProfile, fastestLapByCategory[key], key);
    });

    poolRef.pool = poolRef.pool.map(decrementFreeAgentInjury);
    const marketTick = tickMarket(
      { marketRumors, marketNegotiations },
      {
        playerTeam: playerWithMorale, rivalTeams: rivalsWithMorale, otherCategories: nextOtherCategories,
        freeAgents: poolRef.pool, category, round, totalRounds: CIRCUITS.length, seasonNumber, scale,
        riderStandings: riderStandingsNext,
        findTeam: findTeamById, findRider: findRiderById,
      }
    );
    marketTick.notifications.forEach((n) => notifQueue.push({ type: "market", category: n.categoryKey || category, text: n.text }));
    // Rupturas de precontrato: pagáis vosotros; cobra el equipo que se queda sin el piloto
    (marketTick.payments || []).filter((pm) => pm.fromTeamId === "player").forEach((pm) => logMoneyMovement(tx("Ruptura del precontrato de {0} con {1}", pm.riderName, pm.toTeamName), -pm.amount));
    resolvePendingReleaseClearancesNow();
    dedupeRidersNow();

    // Renewals are effective the moment both sides agree — never
    // deferred like a signing. Group whatever just got confirmed this
    // tick by category and apply it directly to the roster about to be
    // committed below.
    const renewalsByCategory = {};
    marketTick.justConfirmedRenewals.forEach((r) => {
      (renewalsByCategory[r.categoryKey] ||= []).push(r);
    });
    const playerTeamAfterRenewals = applyRenewalsToTeam(playerWithMorale, renewalsByCategory[category] || []);
    const rivalsAfterRenewals = rivalsWithMorale.map((t) => payTeam(applyRenewalsToTeam(t, renewalsByCategory[category] || []), marketTick.payments));
    const nextOtherCategoriesAfterRenewals = { ...nextOtherCategories };
    Object.keys(nextOtherCategoriesAfterRenewals).forEach((key) => {
      const catRenewals = renewalsByCategory[key] || [];
      if (!catRenewals.length && !(marketTick.payments || []).length) return;
      nextOtherCategoriesAfterRenewals[key] = {
        ...nextOtherCategoriesAfterRenewals[key],
        teams: nextOtherCategoriesAfterRenewals[key].teams.map((t) => payTeam(applyRenewalsToTeam(t, catRenewals), marketTick.payments)),
      };
    });

    // Sponsors: income for this GP comes from whatever's currently
    // signed, and a scoreless race nudges every active contract's break
    // clause (see utils/sponsors.js) — checked here, right after the
    // race, using this exact race's own result, not anything averaged
    // over the season.
    const playerPointsThisRace = playerOwnResults.reduce((s, r) => s + (r.points || 0), 0);
    const sponsorIncome = sponsorGpIncome(playerTeamAfterRenewals, playerPointsThisRace);
    const finishedPositions = playerOwnResults.filter((r) => !r.crashed).map((r) => r.position);
    const playerBestPosition = finishedPositions.length ? Math.min(...finishedPositions) : null;
    const { team: playerTeamAfterSponsors, brokenSlots: brokenSponsorSlots, newOfferSlots: newSponsorOfferSlots, searchOfferSlots } = applySponsorRaceResult(playerTeamAfterRenewals, playerBestPosition, category, scale, collectActiveSponsorNames(rivalsAfterRenewals));
    brokenSponsorSlots.forEach(({ name, compensation }) => {
      notifQueue.push({ type: "patrocinio", text: tx("{0} rescinde su contrato de patrocinio tras varias carreras muy por debajo de lo esperado, con una compensación de €{1}.", name, (compensation || 0).toLocaleString()), category: CATEGORY_DATA[category].label });
    });
    newSponsorOfferSlots.forEach((kind) => {
      notifQueue.push({ type: "patrocinio", text: tx("Tu buena racha de resultados ha atraído el interés de nuevos patrocinadores para tu hueco {0} — elige uno en Escudería → Patrocinadores.", kind === "main" ? tx("principal") : tx("secundario")), category: CATEGORY_DATA[category].label });
    });
    searchOfferSlots.forEach((kind) => {
      notifQueue.push({ type: "patrocinio", text: tx("Tu búsqueda activa ha dado fruto: tienes una oferta esperando para tu hueco {0} en Escudería → Patrocinadores.", kind === "main" ? tx("principal") : tx("secundario")), category: CATEGORY_DATA[category].label });
    });

    const playedClassification = classificationByCategory[category] || [];
    const liveLaps = playedClassification[0]?.laps ?? (CIRCUIT_PROFILES[round].records?.[category]?.laps ?? 22);
    const liveSim = buildLiveRaceSimulation(playedClassification, liveLaps, playerTeamAfterSponsors.riders.map((r) => r.id), tyreCurvesFrom(strat?.tyreCtx), pendingQualifying?.gridByCategory?.[category]);

    const salaryCost = teamSalaryCost(playerTeamAfterSponsors, category);
    // Personal técnico y mantenimiento de la Fábrica
    const staffSalaryCost = staffGpSalaryCost(playerTeamAfterSponsors, seasonRoundCount(category));
    const upkeepCost = factoryUpkeep(playerTeamAfterSponsors, scale);
    const sponsorBreakCompensation = brokenSponsorSlots.reduce((s, b) => s + (b.compensation || 0), 0);
    // La marca completa lo que no cubre el fijo de los patrocinadores
    const brandSupport = manufacturerSupport(scale, playerTeam.tier, category, sponsorGpIncome(playerTeamAfterRenewals, 0), (playerTeam.concessions?.seasonsLeft ?? 0) > 0, teamSalaryCost(playerTeamAfterRenewals, category));
    const netThisGp = prize + support + brandSupport + sponsorIncome + sponsorBreakCompensation - runningCost - salaryCost - staffSalaryCost - upkeepCost;
    const sponsorFlat = sponsorGpIncome(playerTeamAfterRenewals, 0);
    const lastEconomySummary = {
      circuitName, round,
      income: { prize, support, brand: brandSupport, sponsorFlat, sponsorBonus: sponsorIncome - sponsorFlat, sponsorTotal: sponsorIncome },
      expenses: { runningCost, salaries: salaryCost, staffSalaries: staffSalaryCost, upkeep: upkeepCost },
      net: netThisGp,
    };
    const prevTotals = game?.seasonEconomyTotals || { prize: 0, sponsors: 0, runningCost: 0, salaries: 0, net: 0 };
    const seasonEconomyTotals = {
      prize: prevTotals.prize + prize,
      support: (prevTotals.support || 0) + support,
      brand: (prevTotals.brand || 0) + brandSupport,
      sponsors: prevTotals.sponsors + sponsorIncome,
      runningCost: prevTotals.runningCost + runningCost,
      salaries: prevTotals.salaries + salaryCost,
      staffSalaries: (prevTotals.staffSalaries || 0) + staffSalaryCost,
      upkeep: (prevTotals.upkeep || 0) + upkeepCost,
      // Alquiler de motos a los satélites: lo suma satellitesAfterGp, aquí solo se conserva
      leases: prevTotals.leases || 0,
      net: prevTotals.net + netThisGp,
    };

    // MotoGP-only: same weekly customerTop delivery/enqueue pass as
    // the rest-week path above — a race week is still a week, this
    // still needs to happen regardless of whether MotoGP itself is
    // the one racing right now.
    const queueResult = advanceMotoGpCustomerQueue(playerTeamAfterSponsors, rivalsAfterRenewals, nextOtherCategoriesAfterRenewals, category, round, manufacturerCustomerQueue, motogpSeatTiers, notifQueue, packageOffsets(game, round));

    setGame((g) => (g ? {
      ...g,
      lastResult: { circuitName, circuitProfile, isWet, category, results: gpResultsByCategory, classificationByCategory, arrivals, fastestLapByCategory },
      riderStandings: riderStandingsNext,
      riderWins: riderWinsNext,
      riderPodiums: riderPodiumsNext,
      teamStandings: teamStandingsNext,
      budget: g.budget + netThisGp,
      lastEconomySummary,
      seasonEconomyTotals,
      economyLog: [...(g.economyLog || []).slice(-99), { round, seasonNumber: g.seasonNumber, label: tx("GP: {0}", tGp(circuitName)), amount: netThisGp }],
      playerTeam: queueResult.playerTeam,
      rivalTeams: queueResult.rivalTeams,
      otherCategories: queueResult.otherCategories,
      manufacturerCustomerQueue: queueResult.manufacturerCustomerQueue,
      freeAgents: poolRef.pool,
      notifications: mergeNotificationItems(g.notifications, notifQueue, category),
      pendingSubstitution: newPendingSub,
      pendingQualifying: null,
      pendingQualifyingForHistory: null,
      pendingSprintResult: null,
      pendingSprintForHistory: null,
      pendingWorldSbkRace1ForHistory: null,
      pendingSuperpoleRaceForHistory: null,
      pendingLiveRace: strat?.skipLive ? null : { kind: "race", ...liveSim, circuitName, isWet, lapSeconds: referenceLapSeconds(circuitProfile, category) },
      // Solo se consulta el de la temporada en curso: se guardan esta y la
      // anterior para que la partida no crezca sin límite
      gpHistory: [...(g.gpHistory || []).filter((e) => (e.seasonNumber ?? seasonNumber) >= seasonNumber - 1), gpHistoryEntry],
      marketRumors: marketTick.marketRumors,
      persuasion: promiseAttach.store,
      pressBets: betJudge.remaining,
      marketNegotiations: marketTick.marketNegotiations,
      marketCallUps: marketTick.callUpWaiting || [],
    } : g));
    // Personal técnico: ofertas de rivales a los tuyos (las que dejaste
    // sin contestar un GP las decide la persona) y, a veces, una nueva
    setGame((g) => (g ? concessionsAfterGpFor(bopAfterGp(retirementsAfterGp(factoryRelationAfterGpFor(satelliteRelationsAfterGp(brandRumorAfterGp(staffOffersAfterGp(loansAfterGp(g, poolRef.loanEvents, poolRef.loanRequests)))))))) : g));

    setPhase(strat?.skipLive ? "result" : "live-race");
  }

  /* Opening the center marks every notification (all three categories) as
     read — this only flips a flag on each item, nothing is ever removed
     from the history. */
  function openNotificationCenter() {
    const visibleCategories = sameGroupCategories(category);
    // Lo que no se había leído se destaca como "Nueva" mientras está abierto
    setNotifUnreadAtOpen(Object.fromEntries(visibleCategories.map((ck) => [ck, countUnread(notifications?.[ck])])));
    setNotifications((prev) => markAllNotificationsRead(prev, visibleCategories));
    setShowNotifications(true);
  }

  /* Detects a rider who is still injured/sidelined for the next GP and has
     no substitute covering their seat yet — regardless of when or how
     that injury happened (mid-season, end of last season, signed while
     already hurt during the market...). The origin never matters; only
     whether they're still out and uncovered right now. */
  function findRiderNeedingSubstitute(team, skipIds = []) {
    if (!team) return null;
    return team.riders.find((r) => r.injury && r.injury.sidelined && r.injury.gpRemaining > 0 && !(team.substitutes || {})[r.id] && !skipIds.includes(r.id)) || null;
  }

  /** A MotoGP factory team's own test rider steps in automatically the
   * moment a titular gets hurt — that's the whole point of having one
   * on the books — with no player choice involved, unlike hiring a
   * free-agent substitute. Only actually available when they exist,
   * aren't themselves sidelined, and aren't ALREADY covering the
   * OTHER titular this same stretch — if both riders go down at once,
   * the test rider only ever covers the first, and the second seat
   * still needs the normal free-agent substitute flow, exactly as
   * described. */
  function testRiderAvailable(team) {
    const tr = team?.testRider;
    if (!tr) return false;
    if (tr.injury && tr.injury.sidelined && tr.injury.gpRemaining > 0) return false;
    if (Object.values(team.substitutes || {}).some((s) => s.id === tr.id)) return false;
    return true;
  }

  // skipIds: lesionados para los que ya decidiste correr sin sustituto en
  // esta misma tanda (si caen los dos titulares, se pregunta por cada uno)
  function goToSeasonOrOfferSubstitute(team, fromTransition = false, skipIds = []) {
    if (team.riders.length < rosterSize(team)) {
      setPhase("complete-roster");
      return;
    }
    const rider = findRiderNeedingSubstitute(team, skipIds);
    if (rider) {
      // The team's own test rider steps in automatically — no player
      // choice involved, exactly the point of having one on the books
      // (see testRiderAvailable's own comment). Updates playerTeam
      // directly and recurses on the FRESH team object so a second,
      // simultaneous injury (test rider already used covering the
      // first) correctly falls through to the normal free-agent hire
      // screen below instead of looping back to the same test rider.
      if (testRiderAvailable(team)) {
        const tr = team.testRider;
        const updatedTeam = { ...team, substitutes: { ...(team.substitutes || {}), [rider.id]: { ...tr, isNewTeamThisSeason: true } } };
        setPlayerTeam(() => updatedTeam);
        pushNotifications([{ type: "market", category, riderId: photoIdFor(tr), text: tx("{0}, piloto probador de {1}, sustituye a {2} mientras dure su lesión.", tr.name, teamDisplayName(team), rider.name) }]);
        goToSeasonOrOfferSubstitute(updatedTeam, fromTransition, skipIds);
        return;
      }
      setPendingSubstitution({ teamId: team.id, riderId: rider.id, riderName: rider.name, fromTransition, skipIds });
      setPhase("substitute-select");
      return;
    }
    setPhase("season");
  }

  // Only for the true season-transition points (after the market summary,
  // or after completing an incomplete roster) — continueAfterResult also
  // calls goToSeasonOrOfferSubstitute directly, after every ordinary race
  // all season long, where preseason testing must never trigger even if
  // research completed earlier that same season and is still sitting in
  // pendingPrototypes waiting for the actual transition.
  // skipSubstitutes: el jugador acaba de decidir correr sin sustituto. Sin
  // esto, "Correr solo con el piloto disponible" al empezar la temporada
  // volvía a abrir la misma pantalla una y otra vez y no se podía seguir
  function goToSeasonPreseasonOrSubstitute(team, skipSubstitutes = false) {
    if (team.riders.length < rosterSize(team) || (!skipSubstitutes && findRiderNeedingSubstitute(team))) {
      goToSeasonOrOfferSubstitute(team, true);
      return;
    }
    // Bug fixed (feature): the season-opening "here's your new bike"
    // welcome scene used to trigger right at the end of
    // runSeasonTransition — BEFORE the roster-completion gate above
    // even runs, if the team needed one. Deciding which of your two
    // riders takes which bike needs to know who your two riders
    // actually ARE first — signing a free agent to fill an empty seat
    // happens through that gate, so the reveal has to wait until
    // AFTER it, not before. This is the one place every real
    // season-transition path (market summary, roster completion,
    // substitute hired or skipped) already converges through before
    // preseason/season actually starts, so it's the right point to
    // trigger it from instead.
    // (la presentación de la moto y los test son solo del arranque del año:
    // a mitad de temporada se vuelve directamente al centro de mando)
    if (round === 0) {
      if (category === "motogp") {
        setPendingSeasonBikeReveal(true);
        // MotoGP: la pretemporada son los test reales (shakedown, Sepang y
        // Buriram); ahí se prueban los prototipos y se homologa el motor
        startMotoGpPreseason(team);
        return;
      }
      if ((team.pendingPrototypes || []).length > 0) {
        startPreseason(team);
        return;
      }
    }
    setPhase("season");
  }

  // Gender-neutral phrasing on purpose ("la mejora/el trabajo en X"),
  // since BIKE_LABELS mixes masculine (motor, chasis, freno) and
  // feminine (aerodinámica, electrónica) nouns — this sidesteps needing
  // el/la agreement per area.
  const PRESEASON_FAVORABLE_TEMPLATES = [
    (name, area) => tx("{0} se muestra satisfecho con la evolución de {1} de cara a la próxima temporada.", name, area),
    (name, area) => tx("{0} termina la jornada con una sonrisa: la mejora en {1} le ha convencido.", name, area),
    (name, area) => tx("Buenas sensaciones de {0} con el trabajo realizado en {1}.", name, area),
  ];
  const PRESEASON_UNFAVORABLE_TEMPLATES = [
    (name, area) => tx("Enfado de {0} tras comprobar que la mejora en {1} no da los resultados esperados.", name, area),
    (name, area) => tx("{0} sale disconforme del box: no nota mejoría en {1}.", name, area),
    (name, area) => tx("Cara larga de {0} — el trabajo en {1} le genera dudas.", name, area),
  ];
  const PRESEASON_NEUTRAL_TEMPLATES = [
    (name, area) => tx("{0} se muestra prudente respecto a {1}: habrá que verlo ya en carrera.", name, area),
  ];

  // Sepang, Jerez, Tailandia — real preseason test venues, reused as
  // circuit profiles for a short, no-stakes test rather than a race.
  // Every pending prototype gets its own session; with more than three,
  // the three venues simply repeat in a cycle (Sepang, Jerez, Tailandia,
  // Sepang, Jerez, ...) rather than capping how many can be tested.
  const PRESEASON_TEST_ROUNDS = [18, 3, 0];

  function startPreseason(team) {
    setPreseasonState({ prototypes: team.pendingPrototypes || [], sessionIndex: 0, perceivedGain: null, riderOpinions: [], classification: null, tested: false });
    setPhase("preseason");
  }

  function runPreseasonTest() {
    const proto = preseasonState.prototypes[preseasonState.sessionIndex];
    if (!proto) return;
    const perceived = testPrototype(proto, playerTeam);
    const areaLabel = BIKE_LABELS[proto.area];
    const preseasonTester = availableTestRider(playerTeam);
    const riderOpinions = [...playerTeam.riders, ...(preseasonTester ? [preseasonTester] : [])].map((r) => {
      const tone = riderPrototypeOpinion(r, proto);
      const templates = tone === "favorable" ? PRESEASON_FAVORABLE_TEMPLATES : tone === "desfavorable" ? PRESEASON_UNFAVORABLE_TEMPLATES : PRESEASON_NEUTRAL_TEMPLATES;
      return { rider: r, tone, text: pick(templates)(r.name, areaLabel) };
    });

    // A full test-session classification for the whole grid — same
    // mechanics as a normal qualifying (including injury risk), but
    // with zero championship consequence. Uses the CURRENT bike, which
    // may already include whatever was accepted in an earlier test this
    // same preseason — this is exactly how the times move as the bike
    // evolves test to test.
    const testRound = PRESEASON_TEST_ROUNDS[preseasonState.sessionIndex % PRESEASON_TEST_ROUNDS.length];
    const testCircuit = CIRCUIT_PROFILES[testRound];
    const entries = buildEntries([playerTeam, ...rivalTeams], confCtx(category));
    const testResult = simulateQualifying(entries, testCircuit, false, CIRCUITS.length, category);

    const injuriesById = {};
    const notifQueue = [];
    testResult.results.forEach((r) => {
      if (!r.injuryResult) return;
      injuriesById[r.id] = { ...r.injuryResult, deferSubstituteDecision: true };
      notifQueue.push({
        type: "injury", category, riderId: photoIdFor(r),
        text: tx("{0} sufre una caída durante los test de pretemporada y se diagnostica {1} (lesión {2}).", r.name, r.injuryResult.name.toLowerCase(), r.injuryResult.severityLabel),
      });
    });
    function applyTestInjuries(team) {
      const ridersTouched = team.riders.some((r) => injuriesById[r.id]);
      const subsTouched = Object.values(team.substitutes || {}).some((s) => injuriesById[s.id]);
      if (!ridersTouched && !subsTouched) return team;
      const riders = team.riders.map((r) => (injuriesById[r.id] ? { ...r, injury: injuriesById[r.id] } : r));
      const substitutes = { ...(team.substitutes || {}) };
      Object.entries(substitutes).forEach(([ownerId, sub]) => {
        if (injuriesById[sub.id]) substitutes[ownerId] = { ...sub, injury: injuriesById[sub.id] };
      });
      return { ...team, riders, substitutes };
    }
    setPlayerTeam((t) => applyTestInjuries(t));
    setRivalTeams((prev) => prev.map((t) => applyTestInjuries(t)));
    if (notifQueue.length) pushNotifications(notifQueue);

    setPreseasonState((s) => ({ ...s, perceivedGain: perceived, riderOpinions, classification: testResult.results, tested: true }));
  }

  function decidePreseasonSession(accept) {
    const proto = preseasonState.prototypes[preseasonState.sessionIndex];
    if (proto) {
      setPlayerTeam((t) => accept ? applyPrototype(t, proto.id) : discardPrototype(t, proto.id));
    }
    finishPreseasonSession();
  }

  function finishPreseasonSession() {
    const nextIndex = preseasonState.sessionIndex + 1;
    if (nextIndex >= preseasonState.prototypes.length) {
      setPreseasonState(null);
      goToSeasonOrOfferSubstitute(playerTeam);
    } else {
      setPreseasonState({ prototypes: preseasonState.prototypes, sessionIndex: nextIndex, perceivedGain: null, riderOpinions: [], classification: null, tested: false });
    }
  }

  /* ---------- Test de MotoGP (utils/motogpTesting.js) ---------- */
  const testSession = game?.testSession ?? null;
  function setTestSession(next) { setGame((g) => (g ? { ...g, testSession: next } : g)); }

  /** Valencia: ruedan los que siguen el año que viene y los fichajes ya
   * cerrados (se estrenan con vuestra moto, como en la realidad). */
  function valenciaParticipantOpts(team) {
    const negs = marketNegotiations || [];
    const outgoing = new Set(negs.filter((n) => n.fromTeamId === "player" && n.status === "confirmed").map((n) => String(n.riderId)));
    const stayingIds = new Set([...(team.riders || []), ...(team.testRider ? [team.testRider] : [])]
      .filter((r) => !r.releasedAtSeasonEnd && !r.retiring && !outgoing.has(String(r.id))).map((r) => String(r.id)));
    const incomingIds = negs.filter((n) => n.toTeamId === "player" && n.kind !== "renewal" && n.status === "confirmed" && n.riderTerms?.role !== "probador").map((n) => String(n.riderId));
    const everyone = [...rivalTeams.flatMap((t) => t.riders || []), ...Object.values(otherCategories || {}).flatMap((c) => (c?.teams || []).flatMap((t) => t.riders || [])), ...(freeAgents || [])];
    const incoming = incomingIds.map((id) => everyone.find((r) => String(r.id) === id)).filter(Boolean);
    return { stayingIds, incoming };
  }

  function startMotoGpPreseason(team) {
    let t = team;
    if (!isRestrictedMotoGpSatellite(t, "motogp", motogpSeatTiers) && t.engineSpec?.season !== seasonNumber) {
      t = { ...t, engineSpec: makeSpec(t, seasonNumber, "motor"), aeroSpec: makeSpec(t, seasonNumber, "aero") };
      setPlayerTeam(() => t);
    }
    startMotoGpTest("shakedown", t, game?.testTally?.season === seasonNumber ? game.testTally : null, 0);
  }

  // Partida nueva en MotoGP: también empieza por los test de pretemporada
  useEffect(() => {
    if (!game?.preseasonTestsPending || phase !== "season" || !playerTeam) return;
    if (category !== "motogp" || round !== 0) { setGame((g) => (g ? { ...g, preseasonTestsPending: false } : g)); return; }
    // (los rivales homologan su motor y su aero igual que al cambiar de temporada)
    const grid = aiEnginesForGrid([playerTeam, ...rivalTeams], seasonNumber, motogpSeatTiers);
    setGame((g) => (g ? { ...g, preseasonTestsPending: false, playerTeam: grid[0], rivalTeams: grid.slice(1) } : g));
    startMotoGpPreseason(grid[0]);
  }, [game?.preseasonTestsPending, phase, category, round, playerTeam?.id]);

  function startMotoGpTest(eventId, team, tally, roundNow, forceAuto = false) {
    const satellite = isRestrictedMotoGpSatellite(team, "motogp", motogpSeatTiers);
    // Las piezas de partidas de antes de los test aún no tienen horquilla
    const withEst = (list, key) => (list || []).map((p) => (p.est ? p : { ...p, est: makeEstimate(p[key], benchWidth(team)) }));
    const t = withHiddenBalance({ ...team, pendingPackages: withEst(team.pendingPackages, "gain"), pendingPrototypes: withEst(team.pendingPrototypes, "trueGain") });
    const participants = testParticipants(t, eventId, eventId === "valencia" ? valenciaParticipantOpts(t) : {});
    const base = { eventId, season: seasonNumber, round: roundNow, days: 0, runs: 0, runIndex: 0, weather: [], participants: [], results: {}, best: {}, crashes: [], tally };
    // Test en manos del equipo (opción del jugador o interino)
    if (forceAuto || game?.autoTests || (isCareerGame && game?.career?.autoSim)) {
      afterMotoGpTest(base, t, { simulated: true, always: true });
      return;
    }
    // Nadie puede rodar, o un test sin titulares y sin nada que probar: se salta
    const idle = !participants.length || (MOTOGP_TESTS[eventId].who !== "all" && !testableItems(t, { eventId, season: seasonNumber }).length && !participants.some((p) => p.role === "titular"));
    if (idle) {
      if (!participants.length && MOTOGP_TESTS[eventId].who === "all") pushNotifications([{ type: "dev", category, text: tx("{0}: no tenéis a nadie que pueda rodar.", testName(eventId)) }]);
      afterMotoGpTest(base, t, null);
      return;
    }
    let nextBike = null;
    if (eventId === "valencia" && !satellite) {
      const devScale = motoGpDevScaleFor(t, "motogp", motogpSeatTiers);
      const preConcept = winterConceptRoll(t, devScale ?? rolloverScale("motogp"), gridRankMap([t, ...rivalTeams]).get(t.id));
      nextBike = makeNextBikePreview(t, projectNextBike(t, "motogp", devScale, preConcept), preConcept);
    }
    // La vuelta de referencia de cada uno de los vuestros con la moto de
    // ahora en este circuito (media de tres simulaciones de clasificación)
    const ev = MOTOGP_TESTS[eventId];
    const ids = new Set(participants.map((p) => String(p.rider.id)));
    const sums = {};
    const entryTeams = testEntryTeams([t, ...rivalTeams], eventId);
    const extraTeams = participants.some((p) => p.role === "fichaje") ? [{ ...t, id: "player", riders: participants.filter((p) => p.role === "fichaje").map((p) => p.rider), substitutes: {} }] : [];
    for (let k = 0; k < 3; k++) {
      const sim = simulateQualifying(buildEntries([...entryTeams, ...extraTeams], confCtx("motogp")), CIRCUIT_PROFILES[ev.circuit], false, CIRCUITS.length, "motogp");
      sim.results.forEach((r) => { if (ids.has(String(r.id)) && Number.isFinite(r.qualyTimeSeconds)) (sums[r.id] = sums[r.id] || []).push(r.qualyTimeSeconds); });
    }
    const refTimes = {};
    Object.entries(sums).forEach(([id, arr]) => { refTimes[id] = arr.reduce((x, y) => x + y, 0) / arr.length + 0.25; });
    const session = startTestSession(t, eventId, { season: seasonNumber, round: roundNow, satellite, participants, nextBike, tally, refTimes });
    // Shakedown sin nada que decidir: lo hace el probador solo y se sigue
    if (eventId === "shakedown" && testableItems(t, session).filter((i) => i.kind !== "proto").length <= SHORTLIST_MAX) {
      const res = runWholeTest(session, t, { roundsLeft: CIRCUITS.length });
      const tester = participants.find((p) => p.role === "probador")?.rider;
      pushNotifications([{ type: "dev", category, text: tx("Shakedown de Sepang: {0} da {1} vueltas con las piezas nuevas; los datos ya están en el box.", tester?.name || tx("el equipo"), Object.values(res.session.laps || {}).reduce((a, b) => a + b, 0)) }]);
      if (res.notes.length) pushNotifications(res.notes.map((n) => ({ ...n, category })));
      afterMotoGpTest(res.session, res.team, {});
      return;
    }
    setPlayerTeam(() => t);
    setTestSession(session);
    setPhase("test");
  }

  function runMotoGpTestRun(sessionOverride = null) {
    const s = sessionOverride || testSession;
    if (!s || sessionDone(s)) return null;
    const ev = MOTOGP_TESTS[s.eventId];
    const res = runBoxRun(s, playerTeam, { roundsLeft: Math.max(1, CIRCUITS.length - s.round) });
    let next = res.session;
    // Tiempos combinados: solo en los test oficiales (los lunes no
    // oficiales no se publican), con todos los que ruedan, probadores
    // incluidos; los vuestros, con la vuelta de verdad del box
    if (!ev.unofficial) {
      const wet = !!s.weather[s.runIndex];
      const entries = buildEntries(testEntryTeams([res.team, ...rivalTeams], s.eventId), confCtx("motogp"));
      const sim = simulateQualifying(entries, CIRCUIT_PROFILES[ev.circuit], wet, CIRCUITS.length, "motogp");
      const crashedIds = new Set(Object.entries(next.lastRun.byRider).filter(([, r]) => r.crashed).map(([id]) => String(id)));
      const own = {};
      Object.entries(next.lastRun.byRider).forEach(([id, r]) => { if (Number.isFinite(r.best)) own[id] = r.best; });
      next = { ...next, best: mergeBestTimes(s.best, sim.results, crashedIds, own, -0.05 * s.runIndex + (wet ? 5.5 : 0)) };
    }
    setPlayerTeam(() => res.team);
    setTestSession(next);
    if (res.notes.length) {
      const pool = [...(res.team.riders || []), ...(res.team.testRider ? [res.team.testRider] : [])];
      pushNotifications(res.notes.map((n) => ({ ...n, category, riderId: photoIdFor(pool.find((r) => String(r.id) === String(n.riderId)) || { id: n.riderId }) })));
    }
    return { session: next, team: res.team };
  }

  function setTestConfig(riderId, cfg) {
    if (!testSession) return;
    setTestSession({ ...testSession, configs: { ...testSession.configs, [riderId]: cfg } });
  }

  function setTestConfigs(map) {
    if (!testSession) return;
    setTestSession({ ...testSession, configs: { ...testSession.configs, ...map } });
  }

  function testPackageDecision(id, install) {
    if (!install) { discardPackage(id); return; }
    setPlayerTeam((t) => acceptPendingPackage(recordMounted(t, itemByKey(t, `pkg:${id}`, { season: seasonNumber }), seasonNumber), id, queueWarehouseProduction));
  }

  function homologatePlayerSpec(area, choice) {
    const decided = homologateSpec(playerTeam, area, choice);
    setPlayerTeam(() => decided);
    const spec = decided[area === "motor" ? "engineSpec" : "aeroSpec"];
    if (spec?.homologated === "B") {
      setRivalTeams((prev) => prev.map((t) => (t.manufacturer === playerTeam.manufacturer && (motogpSeatTiers?.[t.name] || []).includes("customerTop") ? applyEngineDelta(t, spec.b) : t)));
    }
    return decided;
  }

  function decideTestPrototype(id, keep) {
    setPlayerTeam((t) => (keep ? applyPrototype(recordMounted(t, itemByKey(t, `proto:${id}`, { season: seasonNumber }), seasonNumber), id) : discardPrototype(t, id)));
  }

  const autoNet = (obj) => (obj?.est ? obj.est.c - (obj.est.downsideSeen ? obj.downsideAmount || 0 : 0) : 0);

  /** Cierra un test y sigue: el siguiente de la pretemporada, la
   * temporada o el final de año (Valencia). payload = { shortlist, bases, vplan }. */
  function afterMotoGpTest(session, teamNow, payload) {
    const ev = MOTOGP_TESTS[session.eventId];
    let t = teamNow;
    // El test en manos del equipo: como un equipo de la IA
    if (payload?.simulated) {
      const lines = [];
      const partsOpen = specOpen(t, seasonNumber, "motor") || specOpen(t, seasonNumber, "aero") || (t.pendingPrototypes || []).length > 0;
      if (ev.phase === "pre" && (session.eventId === "sepang" || (session.eventId === "buriram" && partsOpen))) {
        const r = teamDecidesParts(t, seasonNumber);
        t = r.team; lines.push(...r.lines);
      }
      if (session.eventId !== "private" && !(ev.who === "tester" && !lines.length)) {
        pushNotifications([{ type: "dev", category, text: tx("{0}: lo ha hecho el equipo, con el programa de siempre.", testName(session.eventId)) + (lines.length ? ` ${tx("Decisiones: {0}.", lines.join(", "))}` : "") }]);
      }
      if (ev.phase === "pre") {
        const tally = addReferenceToTally(session.tally, t, session.eventId);
        tally.shortlist = null;
        if (ev.next) { setPlayerTeam(() => t); startMotoGpTest(ev.next, t, tally, 0, !!payload.always); return; }
        t = applyPreseasonTally(t, tally, seasonNumber, "auto");
        setPlayerTeam(() => t);
        setGame((g) => (g ? { ...g, testSession: null, testTally: null } : g));
        goToSeasonOrOfferSubstitute(t);
        return;
      }
      if (ev.phase === "in") {
        if (!ev.unofficial) t = teamInSeasonTest(t, seasonNumber, session.round);
        setPlayerTeam(() => t);
        setTestSession(null);
        if (pendingSubstitution) setPhase("substitute-select");
        else goToSeasonOrOfferSubstitute(t);
        return;
      }
      setPlayerTeam(() => t);
      setGame((g) => (g ? { ...g, testSession: null, testTally: null } : g));
      setPhase("seasonend");
      return;
    }
    if (ev.phase === "pre") {
      const tally = addToTally(session.tally, session);
      if (session.eventId === "shakedown") {
        // Lo que viaja a Sepang: lo elegido o, si no se eligió, lo que mejor pinta
        const items = testableItems(t, session);
        tally.shortlist = payload?.shortlist || (items.length > SHORTLIST_MAX ? items.slice().sort((a, b) => autoNet(b.obj) - autoNet(a.obj)).slice(0, SHORTLIST_MAX).map((i) => i.key) : null);
      }
      if (session.eventId === "sepang") {
        // (en automático) lo que quede sin decidir
        ["motor", "aero"].forEach((area) => {
          const spec = t[area === "motor" ? "engineSpec" : "aeroSpec"];
          if (spec?.season === seasonNumber && !spec.homologated && !(area === "motor" && concessionRulesFor(t, "motogp")?.freeEngine)) t = homologateSpec(t, area, autoNet(spec.b) >= 1 ? "B" : "A");
        });
        t = (t.pendingPrototypes || []).reduce((acc, p) => (autoNet(p) > 0.5 ? applyPrototype(recordMounted(acc, itemByKey(acc, `proto:${p.id}`, { season: seasonNumber }), seasonNumber), p.id) : discardPrototype(acc, p.id)), t);
      }
      if (ev.next) { setPlayerTeam(() => t); startMotoGpTest(ev.next, t, tally, 0); return; }
      t = applyPreseasonTally(t, tally, seasonNumber, payload?.choices || (session.results ? defaultChoices(session) : {}));
      setPlayerTeam(() => t);
      setGame((g) => (g ? { ...g, testSession: null, testTally: null } : g));
      goToSeasonOrOfferSubstitute(t);
      return;
    }
    if (ev.phase === "in") {
      t = applyInSeasonTest(t, session, {});
      setPlayerTeam(() => t);
      setTestSession(null);
      if (pendingSubstitution) setPhase("substitute-select");
      else goToSeasonOrOfferSubstitute(t);
      return;
    }
    // Valencia: el plan del invierno y la puesta a punto de los que siguen
    // (y de los fichajes), que cuenta para la pretemporada que viene
    const vplan = payload?.vplan;
    if (session.nextBike) {
      t = setNextYearPlan(t, session, vplan || {});
      if (vplan?.fixConcept) logMoneyMovement(tx("Rehacer el concepto de la moto"), -Math.round(CONCEPT_FIX_COST * scale));
    }
    setPlayerTeam(() => t);
    setGame((g) => (g ? { ...g, testSession: null, testTally: { ...addToTally(null, session), season: seasonNumber + 1, racesim: {} } } : g));
    setPhase("seasonend");
  }

  function finishMotoGpTest(payload) {
    if (!testSession) return;
    afterMotoGpTest(testSession, playerTeam, payload);
  }

  /** Carrera automática (interino): sigue el programa por defecto y
   * decide como lo haría la IA. */
  function autoAdvanceTest() {
    if (!testSession) return;
    afterMotoGpTest(testSession, playerTeam, { simulated: true, always: true });
  }

  function skipMotoGpTest(always) {
    if (!testSession) return;
    if (always) setGame((g) => (g ? { ...g, autoTests: true } : g));
    afterMotoGpTest(testSession, playerTeam, { simulated: true, always });
  }

  /** Test privado del probador, desde Escudería → Moto. */
  function runPlayerPrivateTest(itemKey, days) {
    if (!playerTeam || category !== "motogp") return null;
    const satellite = isRestrictedMotoGpSatellite(playerTeam, "motogp", motogpSeatTiers);
    if (privateTestBlock(playerTeam, { round, season: seasonNumber, satellite })) return null;
    if (privateTestCost(scale, days) > budget) return null;
    const res = runPrivateTest(playerTeam, itemKey, days, { round, season: seasonNumber, scale, roundsLeft: Math.max(1, CIRCUITS.length - round) });
    setPlayerTeam(() => res.team);
    logMoneyMovement(tx("Test privado en {0}", res.report.track), -res.cost);
    if (res.notes.length) pushNotifications(res.notes.map((n) => ({ ...n, category })));
    return res.report;
  }

  async function continueAfterResult() {
    const nextRound = round + 1;
    setRound(nextRound);
    // MotoGP: test oficiales tras Jerez y Barcelona, lunes no oficiales
    // tras Brno y Austria y, al acabar, Valencia con la moto nueva
    const testId = category === "motogp" ? testAfterRace(round) : null;
    if (testId && playerTeam) {
      if (MOTOGP_TESTS[testId].phase === "in" && !MOTOGP_TESTS[testId].unofficial) setRivalTeams((prev) => aiOfficialTestEffects(prev, seasonNumber, nextRound));
      startMotoGpTest(testId, playerTeam, null, nextRound);
      return;
    }
    if (nextRound >= CIRCUITS.length) {
      setPhase("seasonend");
    } else if (pendingSubstitution) {
      setPhase("substitute-select");
    } else {
      goToSeasonOrOfferSubstitute(playerTeam);
    }
  }

  function confirmSubstitute(chosenRider) {
    if (!pendingSubstitution) return;
    if (!isFreeAgentEligibleForCategory(chosenRider, category)) return;
    // Same rule as the eligibility filter on the selection screen — a
    // rider who's currently sidelined can't be signed as anyone's
    // substitute; the last line of defense here in case that screen's
    // own filter is ever bypassed.
    if (chosenRider.injury && chosenRider.injury.sidelined && chosenRider.injury.gpRemaining > 0) return;
    const cost = substituteHireCost(chosenRider, scale);
    if (cost > budget) return;
    const { riderId, fromTransition } = pendingSubstitution;
    const updatedTeam = {
      ...playerTeam,
      substitutes: { ...(playerTeam.substitutes || {}), [riderId]: { ...chosenRider, isNewTeamThisSeason: true } },
    };
    setPlayerTeam(updatedTeam);
    setFreeAgents((prev) => prev.filter((r) => r.id !== chosenRider.id));
    logMoneyMovement(tx("Sustituto: {0}", chosenRider.name), -cost);
    setPendingSubstitution(null);
    if (fromTransition) {
      goToSeasonPreseasonOrSubstitute(updatedTeam);
    } else {
      goToSeasonOrOfferSubstitute(updatedTeam, false, pendingSubstitution.skipIds ?? []);
    }
  }

  function skipSubstitute() {
    const fromTransition = pendingSubstitution?.fromTransition;
    const skipIds = [...(pendingSubstitution?.skipIds ?? []), pendingSubstitution?.riderId].filter(Boolean);
    setPendingSubstitution(null);
    if (fromTransition) {
      goToSeasonPreseasonOrSubstitute(playerTeam, true);
    } else {
      goToSeasonOrOfferSubstitute(playerTeam, false, skipIds);
    }
  }

  // Cierre de temporada del mánager: experiencia, atributos, edad y
  // palmarés (en la partida y en el perfil guardado). Una vez por temporada.
  function closeManagerSeason() {
    const mgr = game?.manager;
    if (!mgr || mgr.closedSeason === seasonNumber || !playerTeam || game?.career?.status === "unemployed") return;
    const riderIds = new Set([...(playerTeam.riders || []), playerTeam.testRider].filter(Boolean).map((r) => String(r.id)));
    const topRider = Object.entries(riderStandings || {}).sort((a, b) => (b[1]?.points || 0) - (a[1]?.points || 0))[0];
    const teamOrder = Object.entries(teamStandings || {}).sort((a, b) => b[1] - a[1]).map(([id]) => id);
    const teamPosition = teamOrder.indexOf("player") + 1 || null;
    const sumFor = (map) => Object.entries(map || {}).reduce((s, [id, v]) => s + (riderIds.has(String(id)) ? v || 0 : 0), 0);
    const season = {
      category,
      teamName: teamDisplayName(playerTeam),
      teamPosition,
      riderTitle: !!(topRider && riderIds.has(String(topRider[0])) && topRider[1]?.points > 0),
      teamTitle: teamPosition === 1 && (teamStandings?.player || 0) > 0,
      wins: sumFor(riderWins),
      podiums: sumFor(riderPodiums),
      budgetUp: (seasonEconomyTotals?.net || 0) > 0,
    };
    // Las negociaciones con pilotos cerradas esta temporada también dan
    // experiencia de negociación (antes solo contaba el staff): cada
    // renovación cuenta como renovación y cada fichaje como fichaje
    const riderDeals = (marketNegotiations || []).filter((n) => n.toTeamId === "player" && n.createdSeason === seasonNumber && ["confirmed", "applied"].includes(n.status));
    const dealRenewals = riderDeals.filter((n) => n.kind === "renewal").length;
    const dealHires = riderDeals.length - dealRenewals;
    const activity = { ...(mgr.activity || {}) };
    if (dealRenewals) activity.renewals = (activity.renewals || 0) + dealRenewals;
    if (dealHires) activity.hires = (activity.hires || 0) + dealHires;
    const { manager: grown, gains } = growManagerAtSeasonEnd({ ...mgr, activity }, season);
    const next = { ...grown, closedSeason: seasonNumber };
    const notes = gains.length
      ? [{ type: "market", category, text: tx("Tu mánager gana experiencia: {0}.", [...new Set(gains)].map((k) => `${managerAttrLabelFor(k)} ${next.attrs[k]}`).join(", ")) }]
      : [];
    setGame((g) => (g ? { ...g, manager: next, notifications: notes.length ? mergeNotificationItems(g.notifications, notes, category) : g.notifications } : g));
    syncProfileAfterSeason(mgr, next);
  }

  function proceedFromSeasonEnd() {
    closeManagerSeason();
    if (gameMode === "career") {
      let offers;
      if (game?.career) {
        const { career, review } = closeCareerSeason(game, { titles: playerSeasonTitles() });
        setGame((g) => (g ? { ...g, career } : g));
        const pre = career.precontract;
        const preTeam = pre ? findTeamForOffer(pre) : null;
        if (pre && preTeam) {
          offers = [{ ...pre, team: preTeam, locked: true, breakCost: career.status === "fired" ? 0 : pre.breakCost }];
        } else {
          const mode = review?.decision === "unemployed" ? "afterParo" : career.status === "fired" ? "fired" : "end";
          offers = generateManagerOffers({ entries: offerEntriesFromGame(game), career, ownTeam: playerTeam, ownCategory: category, mode, form: seasonForm({ grade: review?.grade, titles: review?.titles }), seasonNumber });
        }
      } else offers = computeCareerOffers();
      setCareerOffers((offers || []).map((o) => ({ ...o, ...brandExitInfo(game, o) })));
      setPhase("career-offers");
    } else {
      runSeasonTransition();
    }
  }

  /* Runs the entire season-to-season transition automatically. This is
     now the ONLY place team rosters change between seasons — there is
     no manual pick screen anymore, and there is no other mechanism that
     assigns a rider to a team. Whether a rider races for a given team
     next season depends exclusively on contractYears > 0 (evolveRider
     already decrements it every season) or on a confirmed live-market
     negotiation moving them there — nothing else. Ends by opening the
     read-only chronological summary; nothing past this point can alter
     any roster, budget, or contract.

     `ctxOverride` lets this run right after a career-mode team switch
     (see acceptCareerOffer), where the closure's own state variables
     haven't re-rendered with the swap yet. */
  function runSeasonTransition(ctxOverride = {}) {
    const ctxPlayerTeam = ctxOverride.playerTeam ?? playerTeam;
    const ctxRivalTeams = ctxOverride.rivalTeams ?? rivalTeams;
    const ctxTeamStandings = ctxOverride.teamStandings ?? teamStandings;
    const ctxOtherCategories = ctxOverride.otherCategories ?? otherCategories;
    const ctxCategory = ctxOverride.category ?? category;
    // Clasificación de la temporada que se cierra en ESA categoría: tras
    // aceptar una oferta de carrera (otro equipo u otra categoría), el
    // estado aún no se ha actualizado y hay que pasarla explícitamente
    const ctxRiderStandings = ctxOverride.riderStandings ?? riderStandings;
    const ctxRiderWins = ctxOverride.riderWins ?? riderWins;
    const ctxRiderPodiums = ctxOverride.riderPodiums ?? riderPodiums;
    const ctxMarketNegotiations = ctxOverride.marketNegotiations ?? marketNegotiations;

    const archiveCategoriesData = {
      [ctxCategory]: { teams: [ctxPlayerTeam, ...ctxRivalTeams], riderStandings: ctxRiderStandings, teamStandings: ctxTeamStandings, riderWins: ctxRiderWins, riderPodiums: ctxRiderPodiums },
    };
    Object.entries(ctxOtherCategories).forEach(([k, v]) => {
      archiveCategoriesData[k] = { teams: v.teams, riderStandings: v.riderStandings, teamStandings: v.teamStandings, riderWins: v.riderWins, riderPodiums: v.riderPodiums };
    });
    // Bug corregido: tras aceptar en modo carrera una oferta de otro equipo,
    // el cambio de equipo se hace antes de este paso y la temporada que
    // acaba se archivaba con el equipo NUEVO: en Mi trayectoria parecía que
    // te habías unido a él un año antes. Se archiva con el equipo (y la
    // categoría) con los que la corriste.
    const archivePlayer = ctxOverride.archivePlayer || { category: ctxCategory, teamName: teamDisplayName(ctxPlayerTeam) };
    setSeasonArchive([...seasonArchive, buildSeasonArchiveEntry(seasonNumber, archiveCategoriesData, { category: archivePlayer.category, teamId: "player", teamName: archivePlayer.teamName })]);

    // Root-cause fix: a full snapshot of every rider that exists right
    // now, taken before anything moves. Compared at the very end of this
    // function against everyone who's still somewhere afterwards — the
    // only reliable way to guarantee nobody can ever silently vanish
    // during a season transition, no matter what caused it.
    const riderSnapshotBefore = [
      ...ctxPlayerTeam.riders,
      ...ctxRivalTeams.flatMap((t) => t.riders),
      ...Object.values(ctxOtherCategories).flatMap((cs) => cs.teams.flatMap((t) => t.riders)),
      ...freeAgents,
    ];
    // Populated by resolveSeasonMarketAcrossCategories and the free-agent
    // unemployment pass below — the only two places a rider can
    // legitimately retire during a season transition. Real IDs, not photoIds, since that's
    // what the snapshot comparison needs.
    const retiredIds = new Set();

    const sorted = Object.entries(ctxRiderStandings).sort((a, b) => b[1].points - a[1].points);
    const posById = {};
    sorted.forEach(([id], i) => { posById[id] = i + 1; });
    const hasUpper = ctxCategory !== "motogp";
    const departures = {};

    let resolvedPlayerRiders = ctxPlayerTeam.riders;
    if (hasUpper) {
      ctxPlayerTeam.riders.forEach((r) => {
        const wins = ctxRiderWins[r.id] || 0;
        const pos = posById[r.id] || 99;
        const wantsUp = r.pa >= 78 && (wins >= 2 || pos <= 5);
        if (wantsUp) {
          const chance = r.pa >= 85 ? 0.75 : r.pa >= 78 ? 0.55 : 0.4;
          departures[r.id] = { success: Math.random() < chance };
        }
      });
      resolvedPlayerRiders = resolvedPlayerRiders.map((r) =>
        departures[r.id] && !departures[r.id].success ? setRiderMorale(r, (r.morale ?? 50) - 15) : r
      );
    }
    // A rider whose promotion attempt actually succeeds leaves the roster
    // outright, becoming a free agent eligible for the category above —
    // they've earned a seat elsewhere, not just a note on a selection
    // screen the player would otherwise have to remember not to re-pick.
    const promotedAwayIds = Object.entries(departures).filter(([, d]) => d.success).map(([id]) => id);
    const promotedAway = resolvedPlayerRiders.filter((r) => promotedAwayIds.includes(r.id));
    resolvedPlayerRiders = resolvedPlayerRiders.filter((r) => !promotedAwayIds.includes(r.id));

    // --- Live transfer market resolution (utils/marketNegotiations.js):
    // riders who agreed to join a new team, and riders the player marked
    // to be let go at season's end, actually change hands right here. ---
    // Fichajes cerrados para vuestro equipo: los pilotos que acaban
    // contrato y no se han renovado dejan su plaza a los que llegan (antes
    // de colocarlos, para que ningún fichaje se quede sin sitio)
    // Partidas de antes del arreglo: un sustituto tuyo «renovado» nunca
    // llegaba a tu plantilla. Si el acuerdo sigue en pie, pasa a ser lo que
    // era de verdad, un fichaje desde su equipo (o desde la bolsa)
    const subsById = Object.fromEntries(Object.values(ctxPlayerTeam.substitutes || {}).filter(Boolean).map((s) => [s.id, s]));
    // Si el sustituto ya se fue (volvió el titular y quedó libre, o regresó
    // a su equipo), el fichaje sale de donde esté ahora.
    const ownerOf = (id) => {
      for (const t of ctxRivalTeams) if (findInTeamRoster(t, id)) return { team: t, cat: ctxCategory };
      for (const [ck, cs] of Object.entries(ctxOtherCategories || {})) {
        for (const t of cs?.teams || []) if (findInTeamRoster(t, id)) return { team: t, cat: ck };
      }
      return null;
    };
    const negotiationsForTransition = (ctxMarketNegotiations || []).map((n) => {
      if (n.toTeamId !== "player" || n.kind !== "renewal" || !["confirmed", "applied"].includes(n.status)) return n;
      if (ctxPlayerTeam.riders.some((r) => r.id === n.riderId) || ctxPlayerTeam.testRider?.id === n.riderId) return n;
      const sub = subsById[n.riderId];
      if (sub) {
        return sub.loan
          ? { ...n, kind: "signing", status: "confirmed", fromTeamId: sub.loan.fromTeamId, fromTeamName: sub.loan.fromTeamName, categoryKey: sub.loan.fromCat, fromCategoryKey: sub.loan.fromCat }
          : { ...n, kind: "signing", status: "confirmed", fromTeamId: null, fromTeamName: null, categoryKey: ctxCategory, fromCategoryKey: null };
      }
      if ((freeAgents || []).some((r) => r.id === n.riderId)) {
        return { ...n, kind: "signing", status: "confirmed", fromTeamId: null, fromTeamName: null, categoryKey: ctxCategory, fromCategoryKey: null };
      }
      const owner = ownerOf(n.riderId);
      return owner
        ? { ...n, kind: "signing", status: "confirmed", fromTeamId: owner.team.id, fromTeamName: owner.team.name, categoryKey: owner.cat, fromCategoryKey: owner.cat }
        : n;
    });
    const incomingSignings = (negotiationsForTransition || []).filter((n) => n.toTeamId === "player" && n.kind !== "renewal" && n.status === "confirmed" && n.riderTerms?.role !== "probador").length;
    const outgoingIds = new Set((ctxMarketNegotiations || []).filter((n) => n.fromTeamId === "player" && n.status === "confirmed").map((n) => n.riderId));
    const stayingNow = resolvedPlayerRiders.filter((r) => !r.releasedAtSeasonEnd && !r.retiring && !outgoingIds.has(r.id));
    // (las plazas del equipo, no siempre dos: en un equipo de un solo
    // piloto el fichaje cerrado se quedaba sin sitio)
    let overflow = stayingNow.length + incomingSignings - rosterSize(ctxPlayerTeam);
    if (overflow > 0) {
      // Primero salen los que acaban contrato; si aun así no cabe un fichaje
      // ya cerrado (se llenó la plaza después, en "Completar plantilla"), lo
      // firmado se cumple y sale quien menos contrato tenga por delante
      const yearsLeft = (r) => Math.max(1, r.contractYears ?? 0); // 0 y 1 acaban igual: este año
      const expiring = [...stayingNow].sort((a, b) => (yearsLeft(a) - yearsLeft(b)) || (overallRating(a) - overallRating(b)));
      const outIds = new Set(expiring.slice(0, overflow).map((r) => r.id));
      resolvedPlayerRiders = resolvedPlayerRiders.map((r) => (outIds.has(r.id) ? { ...r, releasedAtSeasonEnd: true } : r));
    }
    // Los que anunciaron su retirada (utils/riderRetirement.js) cuelgan el
    // casco aquí, tengan o no contrato: dejan su plaza antes de colocar los
    // fichajes, igual que los que quedan libres, pero no van al mercado
    const ownTeamNameNow = teamDisplayName(ctxPlayerTeam);
    const ownRetired = [...resolvedPlayerRiders.filter((r) => r.retiring), ...(ctxPlayerTeam.testRider?.retiring ? [ctxPlayerTeam.testRider] : [])]
      .map((r) => ({
        ...finalizePlayerDepartureHistory({ ...r, retiring: false, releasedAtSeasonEnd: false }, ownTeamNameNow, ctxRiderStandings, ctxCategory, seasonNumber),
        retired: true, retiredSeasonNumber: seasonNumber, lastCategoryKey: ctxCategory, lastTeamName: ownTeamNameNow,
      }));
    ownRetired.forEach((r) => retiredIds.add(r.id));
    const playerTeamBeforeMarket = {
      ...ctxPlayerTeam,
      riders: resolvedPlayerRiders.filter((r) => !r.retiring),
      testRider: ctxPlayerTeam.testRider?.retiring ? null : ctxPlayerTeam.testRider,
    };
    const { released: releasedAtEnd } = applyReleasedAtSeasonEnd(playerTeamBeforeMarket);
    const playerTeamAfterReleases = {
      ...playerTeamBeforeMarket,
      riders: playerTeamBeforeMarket.riders.filter((r) => !r.releasedAtSeasonEnd),
      testRider: playerTeamBeforeMarket.testRider?.releasedAtSeasonEnd ? null : playerTeamBeforeMarket.testRider,
    };
    const standingsByCategory = { [ctxCategory]: ctxRiderStandings };
    Object.entries(ctxOtherCategories).forEach(([k, v]) => { standingsByCategory[k] = v.riderStandings; });
    const afterNegotiations = applyConfirmedNegotiations({
      playerTeam: playerTeamAfterReleases, rivalTeams: ctxRivalTeams, otherCategories: ctxOtherCategories, category: ctxCategory, marketNegotiations: negotiationsForTransition, standingsByCategory, freeAgents,
    });
    // Sustitutos que has fichado para la próxima temporada: no vuelven a la bolsa
    const signedSubIds = new Set(negotiationsForTransition.filter((n) => afterNegotiations.appliedIds.includes(n.id)).map((n) => n.riderId));
    const playerTeamResolved = afterNegotiations.playerTeam;
    // A MotoGP signing that promised a specific seat tier (see
    // NegotiationScreen.jsx's own isSplitMotoGpTeam comment) needs
    // that promise honored once the rider actually lands on the
    // roster — riderTerms carries bikeTier straight through
    // createNegotiation untouched, so every confirmed "signing"
    // negotiation with one set just needs its rider's new index
    // found and written into the tier map. Merged into
    // motogpSeatTiersForReassignment's own starting point further
    // below, rather than applied here directly, since that's the one
    // place this whole function funnels every other MotoGP seat-tier
    // change through before the final setMotogpSeatTiers call.
    const motogpSeatTierPromises = {};
    if (ctxCategory === "motogp") {
      negotiationsForTransition.forEach((neg) => {
        if (neg.kind !== "signing" || neg.status !== "confirmed" || neg.toTeamId !== "player" || !neg.riderTerms?.bikeTier) return;
        const idx = playerTeamResolved.riders.findIndex((r) => r.id === neg.riderId);
        if (idx < 0) return;
        motogpSeatTierPromises[playerTeamResolved.name] = [...(motogpSeatTierPromises[playerTeamResolved.name] || motogpSeatTiers[playerTeamResolved.name] || [])];
        motogpSeatTierPromises[playerTeamResolved.name][idx] = neg.riderTerms.bikeTier;
      });
    }

    const evolvedRivalsSource = afterNegotiations.rivalTeams;
    const otherCategoriesResolved = afterNegotiations.otherCategories;
    const standingsByCategoryForPool = { [ctxCategory]: ctxRiderStandings };
    Object.entries(otherCategoriesResolved).forEach(([key, catState]) => { standingsByCategoryForPool[key] = catState.riderStandings; });
    let poolFreeAgents = [
      ...applyPoolHistory(afterNegotiations.freeAgents, standingsByCategoryForPool, seasonNumber),
      ...releasedAtEnd.map((r) => finalizePlayerDepartureHistory({ ...r, role: "titular", contractYears: 0, releasedAtSeasonEnd: false, isNewTeamThisSeason: false, _fromCategoryKey: ctxCategory, _fromBikeAvg: bikeAvg(playerTeamBeforeMarket.bike) }, teamDisplayName(playerTeamBeforeMarket), ctxRiderStandings, ctxCategory, seasonNumber)),
      ...promotedAway.map((r) => finalizePlayerDepartureHistory({ ...r, contractYears: 0, isNewTeamThisSeason: false, _fromCategoryKey: ctxCategory, _fromBikeAvg: bikeAvg(playerTeamBeforeMarket.bike) }, teamDisplayName(playerTeamBeforeMarket), ctxRiderStandings, ctxCategory, seasonNumber)),
      ...(afterNegotiations.strandedRiders || []).map((r) => ({ ...r, isNewTeamThisSeason: false })),
    ];

    // A confirmed negotiation's compensation to the selling team is the
    // only cost that used to come out of the old selection screen's
    // "spend" total — charge it here instead, once, at the moment it
    // actually takes effect.
    const playerSigningSpend = (ctxMarketNegotiations || [])
      .filter((n) => n.status === "confirmed" && n.toTeamId === "player" && n.teamOfferAmount != null)
      .reduce((s, n) => s + n.teamOfferAmount, 0);
    // The symmetric case — a rival poaching one of the player's own
    // contracted riders (maybeGenerateIncomingOffer) and paying
    // compensation for it — had no matching income anywhere before:
    // the player lost the rider but never actually received the fee a
    // real sale would bring in. Same aggregate-then-log approach as
    // the spend above, just the other direction.
    const playerSellingIncome = (ctxMarketNegotiations || [])
      .filter((n) => n.status === "confirmed" && n.fromTeamId === "player" && n.toTeamId !== "player" && n.teamOfferAmount != null)
      .reduce((s, n) => s + n.teamOfferAmount, 0);

    // --- Evolve + record history for the PLAYED category (player + rivals) ---
    const allStandingValues = Object.values(ctxRiderStandings).map((v) => v.points);
    const fieldAvg = allStandingValues.length ? allStandingValues.reduce((a, b) => a + b, 0) / allStandingValues.length : 0;
    const playerBikeAvgVal = bikeAvg(playerTeamResolved.bike);

    const ctxForOwn = {};
    playerTeamResolved.riders.forEach((r) => { ctxForOwn[r.id] = { seasonPoints: ctxRiderStandings[r.id]?.points ?? 0, wins: ctxRiderWins[r.id] ?? 0, fieldAvg, teamBikeAvgVal: playerBikeAvgVal, scale }; });
    const { riders: evolvedOwnRaw, notable: ownNotable } = evolveRoster(playerTeamResolved.riders, ctxForOwn);
    // Bug fixed (feature): a factory team's own test rider (see
    // utils/testRiders.js) never went through evolveRoster at all —
    // only .riders ever did — so their contractYears never counted
    // down and they never aged, meaning their contract could never
    // naturally run out and open the seat back up for a fresh
    // negotiation, unlike every titular. evolveRoster expects an array,
    // so this wraps the single testRider in one and unwraps the result;
    // same context shape as a titular gets, using whatever points they
    // actually earned this season (0 if they never had to sub in).
    const evolvedOwnTestRiderPreHistory = playerTeamResolved.testRider
      ? evolveRoster([playerTeamResolved.testRider], { [playerTeamResolved.testRider.id]: { seasonPoints: ctxRiderStandings[playerTeamResolved.testRider.id]?.points ?? 0, wins: ctxRiderWins[playerTeamResolved.testRider.id] ?? 0, fieldAvg, teamBikeAvgVal: playerBikeAvgVal, scale } }).riders[0]
      : null;

    const evolvedRivalsRaw = evolvedRivalsSource.map((t) => {
      const bAvg = bikeAvg(t.bike);
      const ctx = {};
      t.riders.forEach((r) => { ctx[r.id] = { seasonPoints: ctxRiderStandings[r.id]?.points ?? 0, wins: ctxRiderWins[r.id] ?? 0, fieldAvg, teamBikeAvgVal: bAvg, scale }; });
      const { riders } = evolveRoster(t.riders, ctx);
      // Same fix as evolvedOwnTestRider above, for an AI-controlled
      // factory team's own test rider.
      const evolvedTestRider = t.testRider
        ? evolveRoster([t.testRider], { [t.testRider.id]: { seasonPoints: ctxRiderStandings[t.testRider.id]?.points ?? 0, wins: ctxRiderWins[t.testRider.id] ?? 0, fieldAvg, teamBikeAvgVal: bAvg, scale } }).riders[0]
        : null;
      return { ...t, riders, testRider: evolvedTestRider };
    });

    const combinedPlayedCategory = applyTeamPrestigeEvolution(
      recordSeasonHistory(
        [{ ...playerTeamResolved, riders: evolvedOwnRaw, testRider: evolvedOwnTestRiderPreHistory }, ...evolvedRivalsRaw],
        ctxRiderStandings, ctxCategory, seasonNumber
      ),
      ctxTeamStandings, ctxCategory
    );
    const evolvedOwn = combinedPlayedCategory[0].riders;
    // Bug fixed: recordSeasonHistory (just above) correctly builds a
    // history entry for the player's own substitute too — she raced
    // real Grands Prix this season, same as anyone else — but only
    // .riders ever got read back out of its result. .substitutes was
    // silently discarded, so whatever the new season carried forward
    // was the OLD, pre-history substitute — her entire season covering
    // for an injured teammate never actually landed in her own
    // Trayectoria/Historial de temporadas, even though she'd genuinely
    // raced it.
    const evolvedOwnSubstitutes = combinedPlayedCategory[0].substitutes;
    // Bug fixed (feature): same exact bug as evolvedOwnSubstitutes right
    // above, for the same reason — recordSeasonHistory correctly builds
    // the test rider's own season-history entry (see its own comment:
    // "fue probador", plus races/points if they actually subbed in),
    // but only .riders/.substitutes ever got read back out below.
    // Without this, a factory team's test rider would silently lose
    // their freshly-recorded history entry (and their seasonRaceStarts
    // reset) every single season transition.
    const evolvedOwnTestRider = combinedPlayedCategory[0].testRider;
    // Sponsors renew here too, right alongside prestige — same moment,
    // same freshly-evolved prestige value. The player gets candidate
    // offers to choose from later (surfaced once the new season is
    // live); every AI team resolves its own immediately, no different
    // from how AI teams handle every other end-of-season decision.
    const [playerAfterSponsorSeasonEnd, ...evolvedRivalsSeq] = advanceSponsorsSequentially(
      combinedPlayedCategory, ctxCategory, scale, combinedPlayedCategory, ctxTeamStandings,
      (t, idx) => (idx === 0 ? t : resolveAiSponsorOffers(t))
    );
    let evolvedRivals = evolvedRivalsSeq;

    // --- Evolve + record history for BOTH background categories ---
    const nextOther = {};
    Object.entries(otherCategoriesResolved).forEach(([key, catState]) => {
      const catScale = CATEGORY_DATA[key].scale;
      const vals = Object.values(catState.riderStandings).map((v) => v.points);
      const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
      const evolvedTeams = catState.teams.map((t) => {
        const bAvg = bikeAvg(t.bike);
        const ctx = {};
        t.riders.forEach((r) => { ctx[r.id] = { seasonPoints: catState.riderStandings[r.id]?.points ?? 0, wins: catState.riderWins[r.id] ?? 0, fieldAvg: avg, teamBikeAvgVal: bAvg, scale: catScale }; });
        const { riders } = evolveRoster(t.riders, ctx);
        // El probador también cumple años y gasta contrato (antes solo en
        // la categoría que juegas)
        const testRider = t.testRider
          ? evolveRoster([t.testRider], { [t.testRider.id]: { seasonPoints: catState.riderStandings[t.testRider.id]?.points ?? 0, wins: catState.riderWins[t.testRider.id] ?? 0, fieldAvg: avg, teamBikeAvgVal: bAvg, scale: catScale } }).riders[0]
          : t.testRider;
        return { ...t, riders, testRider };
      });
      const evolvedForCat = applyTeamPrestigeEvolution(
        recordSeasonHistory(evolvedTeams, catState.riderStandings, key, catState.seasonNumber),
        catState.teamStandings, key
      );
      const historied = advanceSponsorsSequentially(evolvedForCat, key, catScale, evolvedForCat, catState.teamStandings, (t) => resolveAiSponsorOffers(t));
      nextOther[key] = { teams: historied, seasonNumber: catState.seasonNumber + 1 };
    });

    // --- Contract truth for the player's own team: contractYears > 0 is
    // the ONLY reason a rider stays. Anyone whose contract just ran out
    // (and wasn't already moved by a confirmed negotiation above)
    // becomes a free agent right here. ---
    let finalRoster = evolvedOwn.filter((r) => (r.contractYears ?? 0) > 0);
    const ownExpired = evolvedOwn.filter((r) => (r.contractYears ?? 0) <= 0);
    // (con la categoría en la que corrieron: el mercado la necesita para
    // saber si un fichaje suyo es un ascenso, una bajada o un fichaje)
    poolFreeAgents = [...poolFreeAgents, ...ownExpired.map((r) => ({ ...r, _fromCategoryKey: r._fromCategoryKey || ctxCategory }))];

    // Bug fixed (feature): same contract-truth rule as titulares right
    // above, applied to the team's own test rider — without this,
    // their contractYears would count down (now that evolveRoster runs
    // on them too — see evolvedOwnTestRiderPreHistory's own comment)
    // but never actually free the seat once it hit 0, leaving
    // playerTeam.testRider permanently occupied by a rider on an
    // expired contract and blocking canOfferTestRiderRole from ever
    // showing again (it only offers when the slot is genuinely empty).
    // Reset back to "titular" on the way out, exactly like a fired or
    // released one already does, so they go back into the pool as an
    // ordinary signable rider, not stuck labeled "probador" forever.
    const ownTestRiderExpired = evolvedOwnTestRider && (evolvedOwnTestRider.contractYears ?? 0) <= 0;
    if (ownTestRiderExpired) poolFreeAgents = [...poolFreeAgents, { ...evolvedOwnTestRider, role: "titular", _fromCategoryKey: evolvedOwnTestRider._fromCategoryKey || ctxCategory }];
    const finalTestRider = ownTestRiderExpired ? null : evolvedOwnTestRider;

    // Substitutes never carry a real contract into a new season either.
    // (tu probador, si acababa el año sustituyendo a un titular, sigue en su
    // puesto de probador: no va además al mercado)
    const playerSubstitutes = Object.values(ctxPlayerTeam.substitutes || {}).filter((sub) => sub && sub.id !== ctxPlayerTeam.testRider?.id && !signedSubIds.has(sub.id));
    if (playerSubstitutes.length) {
      poolFreeAgents = [...poolFreeAgents, ...playerSubstitutes.map((sub) => ({ ...sub, contractYears: 0, isNewTeamThisSeason: false, seasonsUnsigned: 0 }))];
    }

    // No automatic fill of any kind for the player's own roster — not a
    // free agent, not a rookie. contractYears is the only source of
    // truth; if that leaves the player short of two riders, the
    // mandatory "Completar plantilla" screen (gated in
    // goToSeasonOrOfferSubstitute below) is what actually resolves it,
    // through the exact same negotiation system as everything else.

    // --- Every other team in MotoGP, Moto2 and Moto3 runs its own full
    // market: retire, renew or release out-of-contract riders, sign free
    // agents, then cascade promotions strictly top-down. This part of
    // the AI's logic was never driven by the old selection screen and
    // needs no change — it already guarantees no AI team is left short. ---
    const catTeams = {};
    CATEGORY_ORDER.forEach((ck) => { catTeams[ck] = ck === ctxCategory ? evolvedRivals : nextOther[ck].teams; });
    // Quien ha corrido esta temporada ya ha cumplido años (y evolucionado)
    // con su equipo: si ahora acaba en la bolsa no vuelve a envejecer abajo
    const evolvedThisSeason = new Set([
      ...evolvedOwn.map((r) => r.id),
      ...(evolvedOwnTestRider ? [evolvedOwnTestRider.id] : []),
      ...CATEGORY_ORDER.flatMap((ck) => (catTeams[ck] || []).flatMap((t) => [...(t.riders || []).map((r) => r.id), ...(t.testRider ? [t.testRider.id] : [])])),
    ]);
    const catRiderStandings = {};
    CATEGORY_ORDER.forEach((ck) => { catRiderStandings[ck] = ck === ctxCategory ? ctxRiderStandings : ctxOtherCategories[ck].riderStandings; });
    const catTeamStandings = {};
    CATEGORY_ORDER.forEach((ck) => { catTeamStandings[ck] = ck === ctxCategory ? ctxTeamStandings : ctxOtherCategories[ck].teamStandings; });

    const marketLog = {};
    const excludeIds = {};
    CATEGORY_ORDER.forEach((ck) => { marketLog[ck] = []; excludeIds[ck] = ck === ctxCategory ? "player" : null; });

    // Cesiones que siguen abiertas: el cedido vuelve a su equipo (antes de
    // que los sustitutos vuelvan al mercado de libres)
    Object.assign(catTeams, endAllLoans(catTeams, catRiderStandings, seasonNumber));
    poolFreeAgents = poolFreeAgents.map((r) => (r.onLoan || r.loan ? { ...r, onLoan: null, loan: undefined } : r));
    CATEGORY_ORDER.forEach((ck) => {
      const released = releaseSubstitutesToPool(catTeams[ck], poolFreeAgents, marketLog[ck], CATEGORY_DATA[ck].label);
      catTeams[ck] = released.teams;
      poolFreeAgents = released.pool;
    });
    // Probadores de la IA sin contrato: al mercado, como cualquiera
    if (catTeams.motogp) {
      const freed = releaseExpiredAiTestRiders(catTeams.motogp, poolFreeAgents, marketLog.motogp, CATEGORY_DATA.motogp.label);
      catTeams.motogp = freed.teams;
      poolFreeAgents = freed.pool;
    }

    // The season's fresh rookie class — 20 genuine prospects (15 male
    // The whole season-end market — continuity/renewal, then every
    // vacancy across all three categories resolved together as one
    // cross-category pool with a domino effect, instead of a strict
    // top-down motogp→moto2→moto3 cascade.
    const categoriesForMarket = {};
    CATEGORY_ORDER.forEach((ck) => {
      categoriesForMarket[ck] = { teams: catTeams[ck], riderStandings: catRiderStandings[ck], teamStandings: catTeamStandings[ck], excludeTeamId: excludeIds[ck] };
    });
    // Fichajes y renovaciones cerrados durante la temporada: intocables
    // (los que van al equipo del jugador ya los ha colocado applyConfirmedNegotiations)
    const lockedDeals = (ctxMarketNegotiations || [])
      .filter((n) => ["confirmed", "applied"].includes(n.status) && n.toTeamId !== "player" && n.riderTerms?.role !== "probador")
      .map((n) => ({ riderId: n.riderId, toTeamId: n.toTeamId, categoryKey: n.categoryKey, kind: n.kind, years: n.riderTerms?.years, salary: n.riderTerms?.salary }));
    // Tus pilotos que se retiran, en el resumen del mercado; y los que lo
    // anunciaron y acabaron en la bolsa (despedidos después) tampoco siguen
    ownRetired.forEach((r) => marketLog[ctxCategory].push({ type: "retiro", riderId: photoIdFor(r), personId: r.id, riderName: r.name, text: tx("{0} se retira", r.name), category: CATEGORY_DATA[ctxCategory].label }));
    const poolRetired = poolFreeAgents.filter((r) => r.retiring).map((r) => {
      const last = (r.history || [])[(r.history || []).length - 1];
      return { ...r, retiring: false, retired: true, retiredSeasonNumber: seasonNumber, lastCategoryKey: last?.category || r._fromCategoryKey || ctxCategory, lastTeamName: last?.teamName || "Agente libre" };
    });
    if (poolRetired.length) {
      poolRetired.forEach((r) => retiredIds.add(r.id));
      poolFreeAgents = poolFreeAgents.filter((r) => !r.retiring);
    }
    const marketResult = resolveSeasonMarketAcrossCategories(categoriesForMarket, poolFreeAgents, retiredIds, marketLog, seasonNumber, lockedDeals);
    CATEGORY_ORDER.forEach((ck) => { catTeams[ck] = marketResult.teamsByCategory[ck]; });
    poolFreeAgents = marketResult.pool;
    const newlyRetired = [...ownRetired, ...poolRetired, ...(marketResult.retiredRiders || [])];
    // Las fábricas de MotoGP sin probador fichan a uno de los que quedan libres
    if (catTeams.motogp) {
      const filled = aiSignTestRiders(catTeams.motogp, poolFreeAgents, CATEGORY_DATA.motogp.scale, retiredIds, marketLog.motogp, CATEGORY_DATA.motogp.label);
      catTeams.motogp = filled.teams;
      poolFreeAgents = filled.pool;
    }

    // Anyone left unsigned in the shared pool ages a season of
    // unemployment (nudging them toward retirement) and keeps evolving —
    // much more slowly than an active racer, but never fully frozen.
    const freeAgentNotifs = [];
    const nextFreeAgents = [];
    // Bug corregido: los libres que se retiraban aquí (muchas veces un
    // sustituto que ya había acabado su suplencia) desaparecían sin dejar
    // rastro: en las clasificaciones, la trayectoria o los informes de
    // ojeo salía solo su nombre, sin foto ni ficha. Ahora quedan en el
    // archivo de retirados, como los demás.
    const archiveIdle = (r) => {
      const last = (r.history || [])[(r.history || []).length - 1];
      newlyRetired.push({ ...r, retiring: false, retired: true, retiredSeasonNumber: seasonNumber, lastCategoryKey: last?.category || r._fromCategoryKey || ctxCategory, lastTeamName: last?.teamName || "Agente libre" });
    };
    poolFreeAgents.forEach((r) => {
      const bumped = { ...r, seasonsUnsigned: (r.seasonsUnsigned || 0) + 1 };
      const retireCtx = {
        lostSeat: bumped.seasonsUnsigned === 1,
        seasonsUnsigned: bumped.seasonsUnsigned,
        isOfficial: false,
        recentSevereInjury: !!(r.injury && (r.injury.severity === "grave" || r.injury.severity === "muyGrave")),
      };
      // Un chaval que debutó en la bolsa y lleva dos temporadas sin
      // encontrar equipo lo deja (sin anuncio: nunca llegó a correr)
      if (isUnprovenRegen(bumped) && bumped.seasonsUnsigned >= 2) { archiveIdle(bumped); return; }
      // Y un piloto joven (regen o real) que ya ha corrido, tras tres
      // temporadas en blanco, cuelga el casco (si no, la bolsa se llena de
      // pilotos sin futuro que nunca se retiran: shouldRetire solo mira
      // a partir de los 33)
      const youngGivesUp = (bumped.age ?? 30) < 35 && bumped.seasonsUnsigned >= 3;
      if (youngGivesUp || shouldRetire(bumped, retireCtx)) {
        retiredIds.add(bumped.id);
        archiveIdle(bumped);
        const lastCat = (bumped.history || [])[(bumped.history || []).length - 1]?.category || ctxCategory;
        freeAgentNotifs.push({ type: "market", category: lastCat, riderId: photoIdFor(bumped), text: tx("{0} anuncia su retirada tras no encontrar equipo.", bumped.name) });
        return;
      }
      // Bug fixed: this hardcoded scale: 1 (MotoGP) for every single
      // free agent in the pool, regardless of which category they
      // actually belong to — a WorldWCR-tier rider sitting unsigned for
      // a season or more would have her marketValue/salary silently
      // recalculated at MotoGP's scale each time this ran, inflating
      // her value roughly 6-7x with no visible cause. Prefer the
      // rider's own explicit scale (hand-authored free agents carry
      // this), then whichever category she last actually raced in, and
      // only fall back to a modest default — never straight to
      // MotoGP's — if neither is known.
      if (evolvedThisSeason.has(bumped.id)) { nextFreeAgents.push(bumped); return; }
      const idleScale = bumped.scale ?? CATEGORY_DATA[bumped._fromCategoryKey]?.scale ?? 0.32;
      const { rider: evolved } = evolveRider(bumped, { idleMultiplier: 0.35, scale: idleScale });
      nextFreeAgents.push(evolved);
    });

    // The season's fresh rookie class — 20 genuine prospects (15 male
    // across Moto3/Supersport/Sportbike, 5 female for WorldWCR) —
    // added only now, after both the AI's own vacancy-filling above
    // AND the idle-pool aging pass right above this comment have
    // already run. Bug fixed: this used to run BEFORE
    // resolveSeasonMarketAcrossCategories, meaning every fresh rookie
    // sat in the exact same shared pool Fase 3 draws AI signings
    // from — with Moto3 alone fielding 13 teams and several genuine
    // vacancies most seasons, the AI could (and reliably did) sign
    // every single rookie in the very same transition that created
    // them, before the player ever got a real look through the
    // Sporting Director panel. The whole point was giving the player
    // first sight of this year's prospects — instead the class was
    // routinely gone before the new season had even started. It also
    // used to run before the aging pass, which bumped every rookie's
    // own seasonsUnsigned to 1 and ran them through evolveRider on the
    // very same transition they were born — a brand new 16-18 year
    // old prospect briefly flagged as having just "lost their seat"
    // and evolving as if they'd already spent a season unsigned. Now
    // the class survives fully intact and untouched into the new
    // season; AI teams can still go after them same as any other free
    // agent, but only through the ordinary mid-season market from here
    // on (maybeGenerateAIInitiatedNegotiations), not an instant sweep
    // or a phantom season of aging in the same breath they're born.
    nextFreeAgents.push(...generateRookieClass(seasonNumber + 1, { teamsByCategory: catTeams, freeAgents: nextFreeAgents }));
    if (newlyRetired.length) setRetiredRiders([...retiredRiders, ...newlyRetired]);

    // This used to be five separate hardcoded `if (ctxCategory === "x")
    // evolvedRivals = catTeams.x;` lines — one per category that
    // existed at the time. Sportbike never got added to that list when
    // it was introduced, so playing AS Sportbike meant evolvedRivals
    // never picked up the season-end market's result: the market
    // summary correctly announced every renewal/signing/promotion
    // (built straight from marketLog, which resolveSeasonMarketAcrossCategories
    // did populate correctly), but the actual rival rosters that got
    // committed to state stayed frozen at their pre-market snapshot —
    // "movements announced, nothing actually happens", exactly as
    // reported. A single generic assignment, keyed off ctxCategory
    // itself, can't drift out of sync with CATEGORY_ORDER like the old
    // per-category list did.
    evolvedRivals = catTeams[ctxCategory];
    CATEGORY_ORDER.forEach((ck) => {
      if (ck !== ctxCategory) nextOther[ck] = { ...nextOther[ck], teams: catTeams[ck] };
    });

    // --- New-season bikes: rebuilt from each team's hidden Base
    // Tecnológica plus Fábrica/Staff quality and a small random variation.
    // Built from playerAfterSponsorSeasonEnd (== combinedPlayedCategory[0]
    // plus advanced sponsors), NOT the older playerTeamResolved — that
    // earlier object still carries last season's prestige, from before
    // applyTeamPrestigeEvolution ran. Using the stale one here silently
    // discarded the player's own team-prestige evolution every single
    // season (rivals never had this problem, since evolvedRivals was
    // already sourced from combinedPlayedCategory). ---
    // Bug corregido: la investigación a medias se completaba DESPUÉS de
    // rolloverBike, que vacía los proyectos en marcha: se perdía sin
    // llegar a ser prototipo (ni el aviso salía). Ahora primero se termina
    // (prototipo para la pretemporada) y después se hace la moto nueva.
    const { team: playerResearchDone, arrivals: playerCaughtUpArrivals } = completeAllPendingResearchAndFacilities(playerAfterSponsorSeasonEnd);
    // Puesto de cada moto en su parrilla antes del invierno (el concepto
    // nuevo sale mal algo más a menudo a las de arriba)
    const playedGridRank = gridRankMap([playerResearchDone, ...evolvedRivals]);
    let rolledPlayerTeam = rolloverBike(playerResearchDone, ctxCategory, motoGpDevScaleFor(playerResearchDone, ctxCategory, motogpSeatTiers), playedGridRank.get(playerResearchDone.id));
    // Bug fixed (feature, really): Investigación (kind: "research")
    // and Factory/Staff upgrades that were still counting down purely
    // because the season ran out of Grands Prix used to just sit there
    // unfinished into the new season, in limbo, instead of completing
    // — there are clearly enough real-world weeks between one season
    // ending and the next starting for that work to actually finish.
    // Desarrollo (kind: "dev") is deliberately excluded — see
    // completeAllPendingResearchAndFacilities's own comment for why.
    if (playerCaughtUpArrivals.length) {
      const labels = { factory: tx("Fábrica"), staff: tx("Staff"), research: tx("Investigación") };
      pushNotifications(playerCaughtUpArrivals.map((a) => ({
        type: "dev", category: ctxCategory,
        text: a.kind === "research"
          ? tx("La investigación en {0} se completa durante la pretemporada — el prototipo ya está listo para probar.", a.area)
          : tx("La mejora de {0} se completa durante la pretemporada — nuevo nivel: {1}.", labels[a.kind], a.newLevel),
      })));
    }
    // IA: la investigación a medias se termina, se hace la moto nueva y
    // después prueba sus prototipos en pretemporada, igual que el jugador
    // (antes los probaba un año tarde, sobre la moto vieja, y perdía la
    // investigación que tenía a medias)
    const aiNewSeasonBike = (t, key, ranks) => {
      const done = completeAllPendingResearchAndFacilities(t).team;
      return aiResolvePrototypes(rolloverBike(done, key, motoGpDevScaleFor(done, key, motogpSeatTiers), ranks.get(t.id)));
    };
    evolvedRivals = evolvedRivals.map((t) => aiNewSeasonBike(t, ctxCategory, playedGridRank));
    Object.keys(nextOther).forEach((key) => {
      const ranks = gridRankMap(nextOther[key].teams);
      nextOther[key] = { ...nextOther[key], teams: nextOther[key].teams.map((t) => aiNewSeasonBike(t, key, ranks)) };
    });

    // --- El resto de la parrilla también avanza: cada categoría se
    // reajusta para que su media vuelva a su nivel de referencia (ver
    // bikeDevelopment.js#normalizeCategoryBikes). Lo que cuenta es
    // mejorar más que los rivales. ---
    {
      // (y el reglamento: piezas únicas iguales para todos y, en las copas
      // monomarca, la misma moto con su puesta a punto)
      const played = normalizeCategoryBikes(equalizeRegulatedBikes([rolledPlayerTeam, ...evolvedRivals], ctxCategory, CATEGORY_DATA[ctxCategory].teams), categoryBikeBaseline(CATEGORY_DATA[ctxCategory].teams), ctxCategory);
      rolledPlayerTeam = played[0];
      evolvedRivals = played.slice(1);
      Object.keys(nextOther).forEach((key) => {
        nextOther[key] = { ...nextOther[key], teams: normalizeCategoryBikes(equalizeRegulatedBikes(nextOther[key].teams, key, CATEGORY_DATA[key].teams), categoryBikeBaseline(CATEGORY_DATA[key].teams), key) };
      });
    }
    // Motor homologado (MotoGP): las fábricas de la IA eligen el suyo para
    // la temporada nueva y sus clientes top lo heredan (el vuestro, si
    // sois fábrica, se decide en los test de pretemporada)
    {
      const ns = seasonNumber + 1;
      if (ctxCategory === "motogp") {
        const motorBefore = rolledPlayerTeam.bike?.motor;
        const grid = aiEnginesForGrid([rolledPlayerTeam, ...evolvedRivals], ns, motogpSeatTiers);
        rolledPlayerTeam = grid[0];
        evolvedRivals = grid.slice(1);
        if (rolledPlayerTeam.bike?.motor !== motorBefore) pushNotifications([{ type: "dev", category: ctxCategory, text: tx("{0} homologa un motor nuevo para esta temporada y os llega también a vosotros.", rolledPlayerTeam.manufacturer) }]);
      } else if (nextOther.motogp) {
        nextOther.motogp = { ...nextOther.motogp, teams: aiEnginesForGrid(nextOther.motogp.teams, ns, motogpSeatTiers) };
      }
    }
    // Pretemporada: motos que nacen bien o mal (tu equipo y los rivales
    // de tu categoría)
    {
      const conceptNotes = [];
      if (rolledPlayerTeam.newBikeConcept > 0) conceptNotes.push(tx("Pretemporada: la moto nueva ha nacido bien. Los primeros test confirman un paso adelante (+{0}).", rolledPlayerTeam.newBikeConcept));
      else if (rolledPlayerTeam.newBikeConcept < 0) conceptNotes.push(tx("Pretemporada: el concepto de la moto nueva no funciona. Los primeros test muestran un paso atrás ({0}).", rolledPlayerTeam.newBikeConcept));
      const seen = new Set();
      evolvedRivals.forEach((t) => {
        if (!t.newBikeConcept || seen.has(t.manufacturer + (t.newBikeConcept > 0))) return;
        seen.add(t.manufacturer + (t.newBikeConcept > 0));
        conceptNotes.push(t.newBikeConcept > 0
          ? tx("Pretemporada: {0} estrena una moto que ha nacido bien; en los test va más rápida que el año pasado.", t.name)
          : tx("Pretemporada: la moto nueva de {0} no convence; en los test va más lenta de lo esperado.", t.name));
      });
      if (conceptNotes.length) pushNotifications(conceptNotes.map((text) => ({ type: "dev", category: ctxCategory, text })));
    }

    // --- Personal técnico: un año más para todos, contratos, retiradas
    // y vacantes. En tu equipo no se decide por ti: quien acaba contrato
    // sin renovar se va (te avisamos). ---
    {
      let staffPoolNext = [...(game?.staffPool || [])];
      const playerStaff = evolvePlayerStaff(rolledPlayerTeam, staffPoolNext);
      staffPoolNext = playerStaff.pool;
      rolledPlayerTeam = playerStaff.team;
      if (playerStaff.notes.length) {
        pushNotifications(playerStaff.notes.map(({ kind, member }) => ({
          type: "market", category: ctxCategory,
          text: kind === "retired"
            ? tx("{0} ({1}) se retira. El puesto queda vacío: ficha a alguien en Escudería → Staff.", member.name, roleLabel(member.role))
            : tx("{0} ({1}) termina contrato y deja el equipo. Ficha a alguien en Escudería → Staff.", member.name, roleLabel(member.role)),
        })));
      }
      evolvedRivals = evolvedRivals.map((t) => { const r = evolveAiTeamStaff(t, staffPoolNext, ctxCategory); staffPoolNext = r.pool; return r.team; });
      Object.keys(nextOther).forEach((key) => {
        nextOther[key] = { ...nextOther[key], teams: nextOther[key].teams.map((t) => { const r = evolveAiTeamStaff(t, staffPoolNext, key); staffPoolNext = r.pool; return r.team; }) };
      });
      setGame((g) => (g ? { ...g, staffPool: evolveStaffPool(staffPoolNext), staffOffers: [], staffCooldowns: {} } : g));
    }

    // --- Season-boundary validation: guarantees every team — the
    // player's included, now that its roster runs through the same
    // contract-truth pipeline as everyone else's — starts the new
    // season with a non-negative budget, exactly 2 valid riders and a
    // valid warehouse. ---
    ({ teams: evolvedRivals } = validateAndRepairTeams(evolvedRivals, scale, ctxCategory));
    Object.keys(nextOther).forEach((key) => {
      const { teams: repairedTeams } = validateAndRepairTeams(nextOther[key].teams, CATEGORY_DATA[key].scale, key);
      nextOther[key] = { ...nextOther[key], teams: repairedTeams };
    });
    const { team: repairedPlayerTeam } = validateAndRepairTeam(expireStaleScoutMorale({ ...rolledPlayerTeam, riders: finalRoster, substitutes: evolvedOwnSubstitutes, testRider: finalTestRider }), scale, { padRosterTo2: false });
    const finalRosterValidated = repairedPlayerTeam.riders;

    // --- Fresh season expectations for every team and rider ---
    // rolledPlayerTeam already carries the correct prestige + sponsors
    // (sourced from playerAfterSponsorSeasonEnd above), so this spread
    // no longer needs to re-attach them by hand.
    let finalPlayerTeamWithExpectation;
    [finalPlayerTeamWithExpectation, ...evolvedRivals] = assignSeasonExpectations([{ ...rolledPlayerTeam, riders: finalRosterValidated, substitutes: {}, testRider: repairedPlayerTeam.testRider ?? null }, ...evolvedRivals], true);
    Object.keys(nextOther).forEach((key) => {
      nextOther[key] = { ...nextOther[key], teams: assignSeasonExpectations(nextOther[key].teams, true) };
    });

    // --- Global integrity safety net — the actual fix for the root
    // cause, not a patch for one rider. Two independent checks, run in
    // order, right before anything is committed to state:
    //  1) Cross-collection dedup: if the same rider ID somehow ended up
    //     in two places at once (e.g. two negotiations both confirmed
    //     for the same rider), only the first occurrence survives.
    //  2) Snapshot recovery: everyone who existed before this
    //     transition started must still exist somewhere afterwards,
    //     unless they legitimately retired (retiredIds) or were
    //     promoted away (promotedAwayIds). Anyone else missing is a bug
    //     by definition — restored straight into the free-agent pool
    //     with every piece of their data intact, never lost.
    const dedup = validateGlobalRiderIntegrity({
      playerTeam: finalPlayerTeamWithExpectation,
      rivalTeams: evolvedRivals,
      otherCategories: nextOther,
      freeAgents: nextFreeAgents,
    });
    finalPlayerTeamWithExpectation = dedup.playerTeam;
    evolvedRivals = dedup.rivalTeams;
    Object.keys(nextOther).forEach((key) => { nextOther[key] = dedup.otherCategories[key]; });
    let finalFreeAgents = dedup.freeAgents;

    // Los probadores también están en algún sitio: sin esto se daban por
    // perdidos y se "recuperaban" como agentes libres, duplicados
    const testerIdsAfter = new Set([finalPlayerTeamWithExpectation.testRider?.id, ...evolvedRivals.map((t) => t.testRider?.id),
      ...Object.values(nextOther).flatMap((cs) => cs.teams.map((t) => t.testRider?.id))].filter(Boolean));
    finalFreeAgents = finalFreeAgents.filter((r) => !testerIdsAfter.has(r.id));
    const afterIds = new Set([
      ...testerIdsAfter,
      ...finalPlayerTeamWithExpectation.riders.map((r) => r.id),
      ...evolvedRivals.flatMap((t) => t.riders.map((r) => r.id)),
      ...Object.values(nextOther).flatMap((cs) => cs.teams.flatMap((t) => t.riders.map((r) => r.id))),
      ...finalFreeAgents.map((r) => r.id),
    ]);
    const lostRiders = riderSnapshotBefore.filter((r) => !afterIds.has(r.id) && !retiredIds.has(r.id) && !promotedAwayIds.includes(r.id));
    if (dedup.issues.length) console.log("[market][integrity]", ...dedup.issues);
    if (lostRiders.length) {
      console.log("[market][integrity] pilotos recuperados tras desaparecer del registro:", lostRiders.map((r) => r.name));
      finalFreeAgents = [...finalFreeAgents, ...lostRiders.map((r) => ({ ...r, contractYears: 0, isNewTeamThisSeason: false }))];
    }

    // --- Marcas que entran o salen de MotoGP (utils/manufacturerEntries.js) ---
    let motogpTiersAfterBrands = motogpSeatTiers;
    {
      const motogpList = ctxCategory === "motogp" ? [finalPlayerTeamWithExpectation, ...evolvedRivals] : nextOther.motogp?.teams;
      if (motogpList?.length) {
        const motogpTeamStandings = ctxCategory === "motogp" ? ctxTeamStandings : ctxOtherCategories.motogp?.teamStandings;
        const ev = applyBrandEventsAtSeasonEnd({ teams: motogpList, freeAgents: finalFreeAgents, tiers: motogpSeatTiers, teamStandings: motogpTeamStandings, state: game?.motogpBrands, seasonNumber });
        const withExp = ev.teams.length !== motogpList.length || ev.teams.some((t, i) => t !== motogpList[i]) ? assignSeasonExpectations(ev.teams, true) : ev.teams;
        if (ctxCategory === "motogp") {
          finalPlayerTeamWithExpectation = withExp.find((t) => t.id === finalPlayerTeamWithExpectation.id) || finalPlayerTeamWithExpectation;
          evolvedRivals = withExp.filter((t) => t.id !== finalPlayerTeamWithExpectation.id);
        } else {
          nextOther.motogp = { ...nextOther.motogp, teams: withExp };
        }
        finalFreeAgents = ev.freeAgents;
        motogpTiersAfterBrands = ev.tiers;
        if (ev.notes.length) pushNotifications(ev.notes.map((text) => ({ type: "market", category: "motogp", text })));
        setGame((g) => (g ? { ...g, motogpBrands: ev.state, staffPool: [...(g.staffPool || []), ...ev.removedStaff.map((m) => ({ ...m, contractYears: 0, salary: 0, slot: null }))] } : g));
      }
    }

    const rsFixed = {};
    finalRosterValidated.forEach((r) => { rsFixed[r.id] = { name: r.name, teamName: teamDisplayName(ctxPlayerTeam), points: 0 }; });
    evolvedRivals.forEach((t) => t.riders.forEach((r) => { rsFixed[r.id] = { name: r.name, teamName: teamDisplayName(t), points: 0 }; }));
    const ts = { player: 0 };
    evolvedRivals.forEach((t) => { ts[t.id] = 0; });

    const finalOther = {};
    Object.entries(nextOther).forEach(([key, catState]) => {
      const rs = {}; catState.teams.forEach((t) => t.riders.forEach((r) => { rs[r.id] = { name: r.name, teamName: teamDisplayName(t), points: 0 }; }));
      const tts = {}; catState.teams.forEach((t) => { tts[t.id] = 0; });
      finalOther[key] = { ...catState, riderStandings: rs, teamStandings: tts, riderWins: {}, riderPodiums: {}, sprintWins: {}, sprintPodiums: {} };
    });

    // --- Notification Center: champion/podium badges + every market move ---
    const seasonNotifs = [...freeAgentNotifs];
    function scanChampionBadges(teams, catKey, seasonNum) {
      teams.forEach((t) => t.riders.forEach((r) => {
        const last = (r.history || [])[(r.history || []).length - 1];
        if (last && last.season === seasonNum && last.badge) {
          // Solo es "del Mundo" en los Mundiales; en los europeos, "de Europa"; en una copa, sin más
          const world = isWorldChampionship(catKey);
          const euro = isEuropeanChampionship(catKey);
          const label = last.badge === "campeon" ? (world ? tx("se proclama Campeón del Mundo") : euro ? tx("se proclama Campeón de Europa") : tx("se proclama campeón"))
            : last.badge === "subcampeon" ? (world ? tx("termina subcampeón del Mundo") : euro ? tx("termina subcampeón de Europa") : tx("termina subcampeón"))
            : (world ? tx("termina tercero en el Mundial") : tx("termina tercero"));
          seasonNotifs.push({ type: "race", category: catKey, riderId: photoIdFor(r), text: tx("{0} ({1}) {2} de {3}, temporada {4}.", r.name, teamDisplayName(t), label, CATEGORY_DATA[catKey].label, seasonYear(seasonNum)) });
        }
      }));
    }
    scanChampionBadges(combinedPlayedCategory, ctxCategory, seasonNumber);
    Object.entries(ctxOtherCategories).forEach(([key, catState]) => {
      scanChampionBadges(finalOther[key].teams, key, catState.seasonNumber);
    });
    CATEGORY_ORDER.forEach((ck) => {
      (marketLog[ck] || []).forEach((e) => { seasonNotifs.push({ type: "market", category: ck, riderId: e.riderId, text: e.text }); });
    });
    pushNotifications(seasonNotifs);

    // MotoGP-only: freeze this closing season's factory bikes before
    // the new season's rolled-over ones replace them below — see
    // data/motogpBikeTiers.js's own comment on why "previous"-tier
    // seats need a real snapshot rather than a live approximation.
    // Whichever of these three buckets MotoGP actually lives in this
    // particular save (played category, a rival in it, or a
    // background one) is covered without needing to know which one
    // in advance.
    const motogpTeamsForSnapshot = ctxCategory === "motogp"
      ? [finalPlayerTeamWithExpectation, ...evolvedRivals]
      : finalOther.motogp?.teams || [];
    if (motogpTeamsForSnapshot.length) {
      setManufacturerPreviousBikes(snapshotFactoryBikes(motogpTeamsForSnapshot));
    }

    // AI-controlled MotoGP satellites get their own chance to weigh a
    // manufacturer switch here too — see
    // utils/manufacturerNegotiation.js's own aiConsiderManufacturerSwitch
    // comment for the conservative bar it has to clear (contract
    // nearly up, a genuinely poor season, and a real opportunity
    // elsewhere). Runs against the same full team list used for
    // scoring throughout this block, and only ever touches AI teams —
    // the player's own team already goes through its own deliberate
    // negotiation screen, never this automatic path.
    const motogpTeamsForAiSwitch = ctxCategory === "motogp"
      ? [finalPlayerTeamWithExpectation, ...evolvedRivals]
      : finalOther.motogp?.teams || [];
    // Mercado de satélites (utils/manufacturerNegotiation.js): los de la IA
    // a los que les acaba el contrato eligen la mejor oferta de las marcas
    // con hueco (un oficial y dos satélites por marca como mucho)
    const motogpStandingsForMarket = ctxCategory === "motogp" ? ctxRiderStandings : (ctxOtherCategories.motogp?.riderStandings || {});
    if (ctxCategory === "motogp") {
      // Tus satélites (si llevas el equipo oficial) deciden antes según lo
      // contentos que estén — ver utils/satelliteRelations.js
      const own = resolvePlayerSatelliteContracts(motogpTeamsForAiSwitch, finalPlayerTeamWithExpectation, game?.satelliteRelations, motogpStandingsForMarket, motogpTiersAfterBrands);
      if (own.notes.length) pushNotifications(own.notes.map((text) => ({ type: "market", category: "motogp", text })));
      // Si llevas un satélite y tu fábrica decidió no renovarte, te vas
      // con la marca que más te ofrezca (utils/factoryRelation.js)
      const exit = resolvePlayerFactoryExit(own.teams, finalPlayerTeamWithExpectation, game?.factoryRelation, motogpStandingsForMarket, motogpTiersAfterBrands);
      if (exit.note) pushNotifications([{ type: "market", category: "motogp", text: exit.note }]);
      finalPlayerTeamWithExpectation = exit.teams.find((t) => t.id === finalPlayerTeamWithExpectation.id) || finalPlayerTeamWithExpectation;
      const resolved = resolveAiSatelliteMarket(exit.teams, motogpStandingsForMarket, motogpTiersAfterBrands);
      evolvedRivals = resolved.filter((t) => t.id !== finalPlayerTeamWithExpectation.id);
    } else if (finalOther.motogp) {
      finalOther.motogp = { ...finalOther.motogp, teams: resolveAiSatelliteMarket(motogpTeamsForAiSwitch, motogpStandingsForMarket, motogpTiersAfterBrands) };
    }
    // Cambios de marca de satélites de la IA: a las noticias
    {
      const switching = (ctxCategory === "motogp" ? evolvedRivals : finalOther.motogp?.teams || []).filter((t) => t.pendingManufacturerSwitch && t.id !== "player");
      if (switching.length) pushNotifications(switching.map((t) => ({ type: "market", category: "motogp", text: tx("{0} deja {1} y correrá con motos {2} la próxima temporada.", teamDisplayName(t), t.manufacturer, t.pendingManufacturerSwitch) })));
    }

    // Any successful "sondear otras marcas" from this season is
    // consumed here, applied directly to the REAL final team objects
    // (not a scoring-only copy) so the manufacturer change actually
    // persists into the saved game — motogpSeatTiersForReassignment
    // tracks whatever tier map results from it, since a switch
    // rewrites that team's own row in the map too (see
    // utils/manufacturerNegotiation.js's own
    // applyPendingManufacturerSwitch comment).
    let motogpSeatTiersForReassignment = { ...motogpTiersAfterBrands, ...motogpSeatTierPromises };
    const applySwitch = (team) => {
      const { team: nextTeam, tiersMap } = applyPendingManufacturerSwitch(team, motogpSeatTiersForReassignment);
      motogpSeatTiersForReassignment = tiersMap;
      return nextTeam;
    };
    if (ctxCategory === "motogp") {
      finalPlayerTeamWithExpectation = applySwitch(finalPlayerTeamWithExpectation);
      evolvedRivals = evolvedRivals.map(applySwitch);
    } else if (finalOther.motogp) {
      finalOther.motogp = { ...finalOther.motogp, teams: finalOther.motogp.teams.map(applySwitch) };
    }

    // MotoGP-only: who actually holds each manufacturer's customerTop
    // seats for NEXT season — see reassignCustomerTopSeats's own
    // comment for the full scoring. Built from the same
    // just-updated final team objects above (post-switch, so a team
    // that just changed manufacturer is scored against its new
    // marca's own candidate pool, not its old one) — the MotoGP standings
    // here is still this function's own closing-season tally too,
    // not yet reset to the fresh zeros a few lines below, so
    // performance is still judged on who actually raced this season.
    const motogpTeamsForReassignment = ctxCategory === "motogp"
      // La confianza de tu fábrica (si llevas un satélite) cuenta al repartir la cliente-top
      ? [game?.factoryRelation && game.factoryRelation.brand === finalPlayerTeamWithExpectation.manufacturer ? { ...finalPlayerTeamWithExpectation, factoryTrust: game.factoryRelation.mood } : finalPlayerTeamWithExpectation, ...evolvedRivals]
      : finalOther.motogp?.teams || [];
    if (motogpTeamsForReassignment.length) {
      // Always applied first, as the default — this is what an
      // AI-controlled factory team gets, silently, exactly as before.
      // A player who controls the factory team making this exact call
      // gets asked about it too (see below) — SeatSelectionScreen's
      // own default selection matches this automatic pass, so
      // confirming it without changes produces the identical result.
      const { nextTiers, bikeUpdates } = reassignCustomerTopSeats(motogpSeatTiersForReassignment, motogpTeamsForReassignment, motogpStandingsForMarket);
      setMotogpSeatTiers(nextTiers);
      // Bug fixed: a seat newly promoted to customerTop used to keep
      // whatever bike it already had — see reassignCustomerTopSeats'
      // own comment. Applied directly to the real final team objects
      // (the same ones setPlayerTeam/setRivalTeams/setOtherCategories
      // save at the end of this function), same pattern as the
      // manufacturer-switch and seat-tier-promise handling just above.
      const syncBike = (team) => (bikeUpdates[team.name] ? { ...team, bike: bikeUpdates[team.name] } : team);
      if (ctxCategory === "motogp") {
        finalPlayerTeamWithExpectation = syncBike(finalPlayerTeamWithExpectation);
        evolvedRivals = evolvedRivals.map(syncBike);
      } else if (finalOther.motogp) {
        finalOther.motogp = { ...finalOther.motogp, teams: finalOther.motogp.teams.map(syncBike) };
      }

      const byManufacturer = candidateSeatsByManufacturer(motogpSeatTiersForReassignment, motogpTeamsForReassignment, motogpStandingsForMarket);
      const playerIsFactory = ctxCategory === "motogp" && motogpSeatTiersForReassignment[finalPlayerTeamWithExpectation.name]?.every((t) => t === "factory");
      const candidates = playerIsFactory ? byManufacturer[finalPlayerTeamWithExpectation.manufacturer] : null;
      // Solo hay algo que elegir si hay más asientos satélite que motos cliente-top
      if (candidates?.length > (candidates?.[0]?.customerTopSlots ?? 0)) {
        setPendingSeatSelection({ manufacturer: finalPlayerTeamWithExpectation.manufacturer, candidates });
      }
    }

    // Same "who's actually MotoGP right now" split as the two blocks
    // just above — a satellite's manufacturer contract ticks down by
    // one year every season transition, regardless of which of the
    // three buckets MotoGP currently lives in. tickManufacturerContract
    // itself is a no-op for anything that isn't a restricted MotoGP
    // satellite, so this is safe to map over every team unconditionally.
    if (ctxCategory === "motogp") {
      finalPlayerTeamWithExpectation = tickManufacturerContract(finalPlayerTeamWithExpectation, ctxCategory);
      evolvedRivals = evolvedRivals.map((t) => tickManufacturerContract(t, ctxCategory));
    } else if (finalOther.motogp) {
      finalOther.motogp = { ...finalOther.motogp, teams: finalOther.motogp.teams.map((t) => tickManufacturerContract(t, "motogp")) };
    }

    // Parón de invierno: las lesiones se curan (o se acortan las muy largas)
    finalPlayerTeamWithExpectation = healTeamOverWinter(finalPlayerTeamWithExpectation);
    evolvedRivals = evolvedRivals.map(healTeamOverWinter);
    Object.keys(finalOther).forEach((key) => { finalOther[key] = { ...finalOther[key], teams: finalOther[key].teams.map(healTeamOverWinter) }; });
    finalFreeAgents = finalFreeAgents.map(healOverWinter);

    setCategory(ctxCategory);
    setPlayerTeam(() => finalPlayerTeamWithExpectation);
    setRivalTeams(evolvedRivals);
    setOtherCategories(finalOther);
    setFreeAgents(finalFreeAgents);
    logMoneyMovement(tx("Fichajes de mercado (fin de temporada)"), -playerSigningSpend);
    logMoneyMovement(tx("Ventas de mercado (fin de temporada)"), playerSellingIncome);
    // La clasificación nueva lleva el nombre del equipo tal como empieza la
    // temporada: después de las salidas de marca, los cambios de moto y los
    // renombres. Antes se tomaba el de la temporada que acaba (tu equipo
    // seguía saliendo como "Honda HRC" aunque ya fuera otro)
    {
      const nameOf = (teams) => { const m = new Map(); teams.forEach((t) => (t.riders || []).forEach((r) => m.set(r.id, teamDisplayName(t)))); return m; };
      const fix = (rs, m) => { Object.keys(rs).forEach((id) => { if (m.has(id)) rs[id] = { ...rs[id], teamName: m.get(id) }; }); };
      fix(rsFixed, nameOf([finalPlayerTeamWithExpectation, ...evolvedRivals]));
      Object.keys(finalOther).forEach((key) => {
        const rs = { ...(finalOther[key].riderStandings || {}) };
        fix(rs, nameOf(finalOther[key].teams || []));
        finalOther[key] = { ...finalOther[key], riderStandings: rs };
      });
    }
    setOtherCategories(finalOther);
    setRiderStandings(rsFixed);
    setRiderWins({});
    setRiderPodiums({});
    setSprintWins({});
    setSprintPodiums({});
    setTeamStandings(ts);
    setSeasonEvents(ownNotable);
    setMarketSummary(buildMarketSummaryByCategory(marketLog, ctxMarketNegotiations, afterNegotiations.strandedNegotiationIds));
    setMarketNegotiations([]);
    setMarketRumors([]);
    setRound(0);
    setSeasonEconomyTotals({ prize: 0, sponsors: 0, runningCost: 0, salaries: 0, net: 0 });
    setSeasonNumber((s) => s + 1);
    // Cualquiera que corrió esta temporada (sustitutos incluidos, en una o
    // varias categorías) tiene su entrada en el historial: se rellena desde
    // el archivo de clasificaciones una vez colocado todo
    setGame((g) => backfillGameHistories(g));
    setPhase("market-summary");
  }

  return (
    <div className="min-h-screen w-full relative" style={{ background: COLORS.bg, color: COLORS.text, fontFamily: "Inter, sans-serif" }}>
      {inGame && phase !== "season" && phase !== "result" && phase !== "qualifying" && phase !== "sprint" && phase !== "preseason" && phase !== "test" && phase !== "live-race" && phase !== "press" && phase !== "tyres" && phase !== "worldsbk-race1" && phase !== "worldsbk-superpole" && phase !== "seasonend" && phase !== "market-summary" && (
        <div className="fixed top-4 right-4 z-40 flex items-center gap-2">
          {saveOk && <span className="text-xs" style={{ color: COLORS.gold }}>{tx("Guardado ✓")}</span>}
          <button onClick={() => openSaveModal(false)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold"
            style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}>
            <Save size={14} /> {tx("Guardar partida")}</button>
          <button onClick={() => setShowExitConfirm(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold"
            style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}>
            <LogOut size={14} /> {tx("Salir de la partida")}</button>
        </div>
      )}

      {managerName.toLowerCase() === "admin" && phase === "season" && (
        <div className="fixed top-4 left-4 z-50">
          <button
            onClick={() => setAdminAutoSimTarget(CIRCUITS.length - 1)}
            disabled={adminAutoSimTarget != null || round >= CIRCUITS.length - 1}
            className="px-3 py-1.5 rounded-md text-xs font-semibold disabled:opacity-40 shadow-lg"
            style={{ background: COLORS.gold, color: COLORS.bg }}>
            {adminAutoSimTarget != null ? tx("Simulando... ronda {0}/{1}", round + 1, CIRCUITS.length) : tx("Admin: saltar al último GP")}
          </button>
        </div>
      )}

      {phase === "home" && (
        <HomeScreen onQuick={goQuick} onCareer={goCareer} onLoad={goLoadMenu} storageOk={storageOk} onChangeLanguage={changeLanguage} />
      )}

      {phase === "slotpick-new" && (
        <SlotPickScreen mode="new" slotsMeta={slotsMeta} onPick={pickSlotForNewGame} onDeleteSlot={deleteSlot} goHome={goHome} storageOk={storageOk} />
      )}

      {phase === "loadslots" && (
        <SlotPickScreen mode="load" slotsMeta={slotsMeta} onLoad={loadFromSlot} onDeleteSlot={deleteSlot} onExportSlot={exportSlot} onImportSlot={importSlot} goHome={goHome} storageOk={storageOk} />
      )}

      {phase === "manager-select" && (
        <ManagerSelectScreen
          profiles={managerProfiles} loading={managerProfilesLoading}
          modeLabel={gameMode === "quick" ? tx("Partida rápida") : tx("Modo Carrera")}
          onSelect={selectManagerProfile} onCreate={() => setPhase("manager-create")} onEdit={openManagerEdit} onDelete={removeManagerProfile} goHome={goHome}
        />
      )}

      {phase === "manager-create" && (
        <ManagerCreateScreen
          modeLabel={gameMode === "quick" ? tx("Partida rápida") : tx("Modo Carrera")}
          onSave={createManagerProfileAndContinue} onBack={() => setPhase("manager-select")}
        />
      )}

      {phase === "manager-edit" && editingManager && (
        <ManagerCreateScreen key={editingManager.id} editing={editingManager}
          modeLabel={gameMode === "quick" ? tx("Partida rápida") : tx("Modo Carrera")}
          onSave={saveEditedManagerProfile} onBack={() => { setEditingManager(null); setPhase("manager-select"); }}
        />
      )}

      {phase === "setup" && teams && (
        <SetupScreen
          managerName={draftManagerName} setManagerName={setDraftManagerName}
          manager={draftManager} onChangeManager={openManagerSelect}
          category={draftCategory} pickCategory={pickCategory}
          teams={teams} chooseTeam={chooseTeam} goHome={goHome}
        />
      )}

      {phase === "career-name" && (
        <CareerNameScreen managerName={draftManagerName} setManagerName={setDraftManagerName} onSubmit={submitCareerName} goHome={goHome} />
      )}

      {phase === "career-picker" && careerStarterOptions && (
        <CareerPickerScreen choices={careerStarterOptions.choices} onChoose={chooseCareerTeam} />
      )}

      {phase === "season" && playerTeam && (
        <SeasonScreen
          initialTab={resumeTab}
          onChangeLanguage={changeLanguage}
          {...{ playerTeam, rivalTeams, otherCategories, category, round, seasonNumber, budget, riderStandings, teamStandings, riderWins, riderPodiums, startProject, onToggleWildcard: toggleWildcard, onPrivateTest: runPlayerPrivateTest, autoTests: !!game?.autoTests, onToggleAutoTests: () => setGame((g) => (g ? { ...g, autoTests: !g.autoTests } : g)), runRace, saving, scale, seasonEvents, setSeasonEvents, openProfile, findRiderInCategory: findRiderForStandings, freeAgents, gpHistory, marketRumors, marketNegotiations, seasonArchive, lastEconomySummary, seasonEconomyTotals, economyLog, manufacturerPreviousBikes, motogpSeatTiers, onRespondToIncomingOffer: respondToIncomingOffer, onOpenNegotiation: openProfileFromNegotiation, onOpenRiderProfileById: openRiderProfileById, onOpenTeamProfileById: openTeamProfileById, onOpenManufacturerProfile: openManufacturerProfile, onContactManufacturer: () => setManufacturerNegotiationOpen(true), onOpenPackageReview: setOpenPackageId, onStartQualifying: startWeekend, brandOffer: game?.motogpBrands?.pendingEntry?.playerOffer === "pending" ? game.motogpBrands.pendingEntry : null, onRespondBrandOffer: respondToBrandOffer, satelliteOffers: game?.satelliteOffers?.season === seasonNumber && !playerTeam?.pendingManufacturerSwitch ? (game.satelliteOffers.offers || []) : [], onAcceptSatelliteOffer: acceptSatelliteOffer, onDeclineSatelliteOffers: declineSatelliteOffers, manager: game?.manager ?? null, careerBoard: isCareerGame && game?.career ? { career: game.career, objectives: objectiveStatus(game), onAcceptMidOffer: acceptMidOffer, onDeclineMidOffers: declineMidOffers, onResolveEvent: resolveCareerEvent, managerAttrs: game.manager?.attrs } : null, marketCallUps: game?.marketCallUps || [], loanRequests: (game?.loanRequests || []).filter((q) => q.round === round - 1), onAnswerLoan: answerLoanRequest, satellites: game ? buildSatelliteView(game) : [], factoryView: game ? buildFactoryView(game) : null, onFactoryRenew: () => setGame((g) => (g ? acceptFactoryRenewal(g) : g)), onFactoryReject: () => setGame((g) => (g ? rejectFactoryRequest(g) : g)), onOpenSatellite: (name) => setSatelliteNegotiation(name), onRevokeSatellitePriority: (name) => setGame((g) => (g ? revokeSatellitePriority(g, name) : g)), dismissedAlerts: game?.dismissedAlerts || [], onDismissAlert: (id) => setGame((g) => ({ ...g, dismissedAlerts: [...(g.dismissedAlerts || []).filter((d) => d.season === g.seasonNumber && d.id !== id), { id, season: g.seasonNumber }].slice(-100) })), onRestoreAlert: (id) => setGame((g) => ({ ...g, dismissedAlerts: (g.dismissedAlerts || []).filter((d) => d.id !== id) })) }}
          notifCount={sameGroupCategories(category).reduce((sum, ck) => sum + countUnread(notifications[ck]), 0)}
          onOpenNotifications={openNotificationCenter}
          onOpenSaveModal={() => openSaveModal(false)}
          onExitGame={() => setShowExitConfirm(true)}
          onStartWarehouseProduction={startWarehouseProduction}
          onStartUrgentWarehouseProduction={startUrgentWarehouseProduction}
          onOpenTeamProfile={openTeamProfile}
          onStartFactoryUpgrade={startFactoryUpgrade}
          onStartStaffUpgrade={startStaffUpgrade}
          staffOffers={game?.staffOffers || []}
          staffMarket={(role) => (game ? staffMarketFor(game, role) : [])}
          onHireStaff={hireStaff}
          onFireStaff={fireStaff}
          onRenewStaff={renewStaff}
          onRenewAllStaff={renewAllExpiring}
          onRespondStaffOffer={respondStaffOffer}
          onStartSportingDirectorUpgrade={startSportingDirectorUpgrade}
          onCancelScout={cancelScout}
          onStartFactoryDowngrade={startFactoryDowngrade}
          onStartStaffDowngrade={startStaffDowngrade}
          onChooseSponsorOffer={chooseSponsorOffer}
          onSearchSponsor={searchForSponsor}
          onCancelSearchSponsor={cancelSearchForSponsor}
          onCancelSponsorContract={cancelSponsorContractNow}
        />
      )}
      {phase === "press" && pressSession && playerTeam && (
        <PressConferenceScreen session={pressSession} playerTeam={playerTeam} accent={playerTeam.color} onConfirm={confirmPressConference}
          circuitName={circuitNameFor(category, round)} />
      )}
      {phase === "qualifying" && pendingQualifying && playerTeam && (
        <QualifyingScreen pendingQualifying={pendingQualifying} accent={playerTeam.color} category={category} race1Next={hasRace1Session(category, round)} onContinue={() => goToSession(category === "motogp" ? "sprint" : hasRace1Session(category, round) ? "worldsbk-race1" : "race")} />
      )}
      {phase === "tyres" && pendingTyreSession && playerTeam && (
        <TyreStrategyScreen session={pendingTyreSession} playerTeam={playerTeam} category={category}
          circuitName={pendingQualifying?.circuitName} accent={playerTeam.color} onConfirm={confirmTyreStrategy} weekendTyres={game?.weekendTyres} hasRace1={hasRace1Session(category, round)} />
      )}
      {phase === "live-race" && pendingLiveRace && playerTeam && (
        <LiveRaceScreen pendingLiveRace={pendingLiveRace} accent={playerTeam.color} category={category} onFinish={finishLiveRace} onProgress={saveManagedLive} />
      )}
      {phase === "sprint" && pendingSprintResult && playerTeam && (
        <ResultScreen lastResult={pendingSprintResult} accent={playerTeam.color} continueAfterResult={() => goToSession("race")} isLastRound={false} category={category} sprintMode />
      )}
      {phase === "worldsbk-race1" && pendingWorldSbkRace1 && playerTeam && (
        <ResultScreen lastResult={pendingWorldSbkRace1} accent={playerTeam.color} continueAfterResult={() => goToSession(category === "superbikes" ? "worldsbk-superpole" : "race")} isLastRound={false} category={category} sessionLabel="race1" />
      )}
      {phase === "worldsbk-superpole" && pendingSuperpoleRace && playerTeam && (
        <ResultScreen lastResult={pendingSuperpoleRace} accent={playerTeam.color} continueAfterResult={() => goToSession("race")} isLastRound={false} category={category} sessionLabel="superpole" />
      )}
      {phase === "result" && lastResult && playerTeam && (
        <ResultScreen lastResult={lastResult} accent={playerTeam.color} continueAfterResult={continueAfterResult} isLastRound={round >= CIRCUITS.length - 1} category={category} />
      )}
      {isCareerGame && game?.career?.autoSim && inGame && phase !== "seasonend" && phase !== "career-offers" && (
        <CareerAutoSimOverlay career={game.career} round={round} totalRounds={CIRCUITS.length} seasonNumber={seasonNumber} />
      )}

      {phase === "seasonend" && playerTeam && (
        <SeasonEndScreen
          {...{ riderStandings, teamStandings, playerTeam, rivalTeams, otherCategories, category, seasonNumber, openProfile, findRiderInCategory: findRiderForStandings }}
          onOpenTeamProfile={openTeamProfile}
          onOpenManufacturerProfile={openManufacturerProfile}
          goToMarket={proceedFromSeasonEnd}
          isCareer={gameMode === "career"}
        />
      )}
      {phase === "career-offers" && playerTeam && (
        <CareerOffersScreen offers={careerOffers} category={category} onAccept={acceptCareerOffer} onDecline={declineCareerOffers} negotiations={marketNegotiations}
          career={game?.career ?? null} teamName={teamDisplayName(playerTeam)} />
      )}
      {phase === "market-summary" && marketSummary && (
        <MarketSummaryScreen summary={marketSummary} onContinue={() => goToSeasonPreseasonOrSubstitute(playerTeam)} onOpenRiderProfileById={openRiderProfileById}
          teams={[playerTeam, ...(rivalTeams || []), ...Object.values(otherCategories || {}).flatMap((c) => c?.teams || [])].filter(Boolean)}
          freeAgents={freeAgents || []} initialCategory={category} />
      )}
      {phase === "test" && testSession && playerTeam && (
        <TestSessionScreen
          session={testSession}
          team={playerTeam}
          accent={playerTeam.color}
          budget={budget}
          scale={scale}
          seasonNumber={seasonNumber}
          onConfig={setTestConfig}
          onConfigs={setTestConfigs}
          onRun={() => runMotoGpTestRun()}
          onPackage={testPackageDecision}
          onProto={decideTestPrototype}
          onSpec={homologatePlayerSpec}
          onContinue={finishMotoGpTest}
          onSkip={skipMotoGpTest}
        />
      )}
      {phase === "preseason" && preseasonState && playerTeam && (
        <PreseasonScreen
          preseasonState={preseasonState}
          accent={playerTeam.color}
          onTest={runPreseasonTest}
          onDecide={decidePreseasonSession}
        />
      )}
      {phase === "switch-market" && playerTeam && (
        <SwitchMarketScreen
          playerTeam={playerTeam} freeAgents={freeAgents} category={category} accent={playerTeam.color}
          contracted={contractedCandidates(game, category, null)} budget={budget} seasonNumber={seasonNumber}
          negotiations={marketNegotiations} openProfile={openProfile} onClose={closeSwitchWindow}
        />
      )}
      {phase === "complete-roster" && playerTeam && (
        <RosterCompletionScreen
          playerTeam={playerTeam} freeAgents={freeAgents} category={category} accent={playerTeam.color}
          contracted={contractedCandidates(game, category, null)} budget={budget}
          openProfile={openProfile} onContinue={() => goToSeasonPreseasonOrSubstitute(playerTeam)}
        />
      )}
      {phase === "substitute-select" && playerTeam && pendingSubstitution && (
        <SubstituteScreen
          playerTeam={playerTeam}
          pendingSubstitution={pendingSubstitution}
          freeAgents={freeAgents}
          category={category}
          budget={budget}
          scale={scale}
          onConfirm={confirmSubstitute}
          loanOptions={game ? makeLoanContext(game, marketNegotiations).candidates(category, playerTeam).slice(0, 6) : []}
          onConfirmLoan={confirmLoanSubstitute}
          onSkip={skipSubstitute}
          openProfile={openProfile}
        />
      )}
      <RiderProfileModal
        marketForNextSeason={phase !== "complete-roster"}
        liveSeason={inGame && !["market-summary", "market", "career-offers", "complete-roster", "switch-market", "preseason", "test"].includes(phase) ? {
          seasonNumber, finished: phase === "seasonend",
          standingsByCat: { [category]: riderStandings, ...Object.fromEntries(Object.entries(otherCategories || {}).map(([k, c]) => [k, c.riderStandings])) },
        } : null}
        gpHistory={inGame ? gpHistory : null}
        standings={profileTarget ? ((profileTarget.categoryKey ?? category) === category ? riderStandings : otherCategories?.[profileTarget.categoryKey]?.riderStandings) || {} : {}}
        target={resolveLiveProfileTarget()}
        onClose={() => setProfileTarget(null)}
        isOwnRider={!!(playerTeam && profileTarget && (playerTeam.riders.some((r) => r.id === profileTarget.rider.id) || playerTeam.testRider?.id === profileTarget.rider.id) && (phase === "season" || phase === "complete-roster" || phase === "switch-market"))}
        budget={budget}
        onFireRider={fireRider}
        onTalkToRider={talkToRider}
        seasonNumber={seasonNumber}
        round={round}
        playerTeam={(phase === "season" || phase === "complete-roster" || phase === "switch-market") ? playerTeam : null}
        category={category}
        onSignFreeAgent={phase === "season" ? signFreeAgentNow : null}
        marketNegotiations={marketNegotiations}
        canStartNewOffer={
          phase === "season" || phase === "switch-market"
            ? nextSeasonPlayerRiderCount() < rosterSize(playerTeam) || (category === "motogp" && playerTeam && !testRiderSlotTaken() && !isRestrictedMotoGpSatellite(playerTeam, category, motogpSeatTiers))
            : phase === "complete-roster" && playerTeam && playerTeam.riders.length < rosterSize(playerTeam)
        }
        onMarkReleaseAtSeasonEnd={markReleaseAtSeasonEnd}
        onAcceptCounterOffer={phase === "complete-roster" ? acceptRosterCompletionCounter : acceptCounterOfferAction}
        onModifyOffer={phase === "complete-roster" ? modifyRosterCompletionOffer : modifyPlayerOffer}
        onWithdrawOffer={withdrawPlayerOffer}
        onSendScout={sendScout}
        onOpenNegotiation={(r, ck) => { setProfileTarget(null); openNegotiationScreen(r, ck); }}
        scale={scale}
        onOpenTeamProfile={openTeamProfile}
        onTop={topProfileModal === "rider"}
      />
      <TeamProfileModal
        target={resolveLiveTeamProfileTarget()}
        onClose={() => setTeamProfileTarget(null)}
        onOpenRiderProfile={openProfile}
        onOpenManufacturerProfile={openManufacturerProfile}
        playerTeam={playerTeam}
        motogpSeatTiers={motogpSeatTiers}
        manufacturerPreviousBikes={manufacturerPreviousBikes}
        onTop={topProfileModal === "team"}
      />
      <ManufacturerProfileModal
        target={resolveLiveManufacturerProfileTarget()}
        onClose={() => setManufacturerProfileTarget(null)}
        onOpenTeamProfile={openTeamProfile}
        onOpenRiderProfile={openProfile}
        motogpSeatTiers={motogpSeatTiers}
        manufacturerPreviousBikes={manufacturerPreviousBikes}
        onTop={topProfileModal === "manufacturer"}
      />
      {manufacturerNegotiationOpen && playerTeam && (
        <ManufacturerNegotiationScreen
          team={playerTeam}
          categoryKey={category}
          riderStandings={riderStandings}
          motogpSeatTiers={motogpSeatTiers}
          allMotoGpTeams={category === "motogp" ? [playerTeam, ...rivalTeams] : (otherCategories.motogp?.teams || [])}
          accent={playerTeam.color}
          onResolve={resolveManufacturerRequest}
          factoryRelation={game?.factoryRelation || null}
          round={round}
          onClose={() => setManufacturerNegotiationOpen(false)}
        />
      )}
      {satelliteNegotiation && game && (() => {
        const sat = buildSatelliteView(game).find((v) => v.name === satelliteNegotiation);
        if (!sat) return null;
        return (
          <SatelliteNegotiationScreen
            sat={sat}
            others={buildSatelliteView(game).filter((v) => v.name !== satelliteNegotiation)}
            playerTeam={playerTeam}
            chanceFor={(offer) => satelliteOfferChance(game, sat.team, sat.rel, offer)}
            onPropose={(offer) => proposeToSatellite(sat.name, offer)}
            onReject={() => { setGame((g) => (g ? rejectSatelliteRequest(g, sat.name) : g)); setSatelliteNegotiation(null); }}
            onClose={() => setSatelliteNegotiation(null)}
          />
        );
      })()}
      {pendingSeatSelection && playerTeam && (
        <SeatSelectionScreen
          manufacturer={pendingSeatSelection.manufacturer}
          candidates={pendingSeatSelection.candidates}
          accent={playerTeam.color}
          onConfirm={confirmSeatSelection}
        />
      )}
      {pendingSeasonBikeReveal && !pendingSeatSelection && playerTeam && category === "motogp" && (
        <SeasonBikeRevealScreen
          team={playerTeam}
          categoryKey={category}
          seasonNumber={seasonNumber}
          motogpSeatTiers={motogpSeatTiers}
          manufacturerPreviousBikes={manufacturerPreviousBikes}
          accent={playerTeam.color}
          onConfirm={confirmSeasonBikeReveal}
        />
      )}
      {negotiationTarget && playerTeam && (() => {
        const { rider, categoryKey } = negotiationTarget;
        const fromTeam = findTeamOwningRider(rider.id, categoryKey);
        // Tras pagar la cláusula ya no está en su equipo: se sigue mostrando de dónde viene
        const clauseTeamName = negotiationTarget.preseasonClauseTeam || null;
        const isUnemployed = !fromTeam && !clauseTeamName;
        const isRenewal = fromTeam?.id === "player";
        const catScale = categoryKey === category ? scale : (CATEGORY_DATA[categoryKey]?.scale ?? scale);
        const playerBikeAvgVal = bikeAvg(playerTeam.bike);
        return (
          <NegotiationScreen
            rider={rider}
            categoryKey={categoryKey}
            playerCategoryKey={category}
            playerTeam={playerTeam}
            currentTeamName={isUnemployed ? null : (clauseTeamName || teamDisplayName(fromTeam))}
            isUnemployed={isUnemployed}
            isRenewal={isRenewal}
            contractYearsLeft={rider.contractYears ?? 0}
            playerBikeAvg={playerBikeAvgVal}
            currentTeamBikeAvg={fromTeam ? bikeAvg(fromTeam.bike) : playerBikeAvgVal}
            releaseFee={0}
            preseasonClause={negotiationTarget.preseasonClause ?? null}
            maxYears={phase === "complete-roster" ? immediateSigningYearsCap(game, rider.id) : null}
            scale={catScale}
            motogpSeatTiers={motogpSeatTiers}
            manufacturerPreviousBikes={manufacturerPreviousBikes}
            breakDeal={(() => {
              const pre = (marketNegotiations || []).find((n) => n.riderId === rider.id && n.kind !== "renewal" && n.status === "confirmed" && n.toTeamId !== "player");
              return pre ? { teamName: pre.toTeamName, fee: precontractBreakFee(rider, pre, category) } : null;
            })()}
            waitingCallUp={(game?.marketCallUps || []).includes(rider.id)}
            marketPressure={(isUnemployed || (rider.contractYears ?? 0) <= 1) ? Math.max(0, Math.min(0.3, (round / CIRCUITS.length - 0.45) * 0.6)) : 0}
            persuasion={persuasionState(game?.persuasion, rider.id, seasonNumber)}
            persuasionLocks={{ first_rider: persuasionFacts(rider, categoryKey).firstRiderTaken }}
            onPersuade={(key) => persuadeRider(rider, key, categoryKey)}
            onSendOffer={(teamOfferAmount, riderTerms) => {
              // Lo que le has dicho viaja con la oferta (interés y promesas)
              const pers = persuasionState(game?.persuasion, rider.id, seasonNumber);
              return sendNegotiationOffer(rider, categoryKey, teamOfferAmount, { ...riderTerms, persuasion: { bonus: pers.bonus, promises: pers.promises } });
            }}
            onClose={closeNegotiationScreen}
          />
        );
      })()}
      {teamNegotiationTarget && playerTeam && (
        <TeamNegotiationScreen
          rider={teamNegotiationTarget.rider}
          categoryKey={teamNegotiationTarget.categoryKey}
          sellingTeam={teamNegotiationTarget.sellingTeam}
          playerTeam={playerTeam}
          scale={teamNegotiationTarget.categoryKey === category ? scale : (CATEGORY_DATA[teamNegotiationTarget.categoryKey]?.scale ?? scale)}
          onSendOffer={(offerAmount) => sendTeamNegotiationOffer(teamNegotiationTarget.rider, teamNegotiationTarget.categoryKey, teamNegotiationTarget.sellingTeam, offerAmount)}
          onClauseRelease={() => payReleaseClause(teamNegotiationTarget.rider, teamNegotiationTarget.categoryKey, teamNegotiationTarget.sellingTeam)}
          onClose={closeTeamNegotiationScreen}
        />
      )}
      {openPackageId && playerTeam && (
        <BikePackageModal
          pkg={playerTeam.pendingPackages?.find((p) => p.id === openPackageId)}
          playerTeam={playerTeam}
          accent={playerTeam.color}
          onClose={() => setOpenPackageId(null)}
          onAccept={() => acceptPackage(openPackageId)}
          onDiscard={() => discardPackage(openPackageId)}
        />
      )}

      {showNotifications && (
        <NotificationCenterModal notifications={notifications} category={category} unreadAtOpen={notifUnreadAtOpen} onClose={() => setShowNotifications(false)} />
      )}

      {showExitConfirm && (
        <BroadcastModal onClose={() => setShowExitConfirm(false)} maxWidth="max-w-sm" color={COLORS.danger}
          header={(
            <div className="px-4 sm:px-5 pt-4 pb-3">
              <SlantTag color={COLORS.danger} textColor="#FFFFFF"><LogOut size={12} />{tx("Salir de la partida")}</SlantTag>
              <h3 className="mt-1.5 text-2xl font-bold uppercase italic leading-none tracking-tight" style={{ fontFamily: "Rajdhani, sans-serif" }}>{tx("¿Salir de la partida?")}</h3>
              <p className="text-xs mt-1.5" style={{ color: COLORS.muted }}>{tx("Puedes guardar tu progreso antes de salir al menú principal.")}</p>
            </div>
          )}>
          <div className="space-y-2">
            <SlantButton onClick={() => openSaveModal(true)}><Save size={16} /> {tx("Guardar y salir")}</SlantButton>
            <SlantButton variant="ghost" color={COLORS.danger} onClick={confirmExitNoSave}>{tx("Salir sin guardar")}</SlantButton>
            <button onClick={() => setShowExitConfirm(false)} className="w-full py-2 text-sm font-semibold uppercase italic tracking-wider" style={{ fontFamily: "Rajdhani, sans-serif", color: COLORS.muted }}>{tx("Cancelar")}</button>
          </div>
        </BroadcastModal>
      )}

      {saveModal.open && (
        <SaveSlotsModal
          slotsMeta={slotsMeta}
          pendingOverwrite={saveModal.pendingOverwrite}
          saving={saving}
          saveError={saveError}
          onPick={pickSlotToSave}
          onConfirmOverwrite={() => performSaveToSlot(saveModal.pendingOverwrite)}
          onCancelOverwrite={() => setSaveModal((m) => ({ ...m, pendingOverwrite: null }))}
          onDeleteSlot={deleteSlot}
          onClose={closeSaveModal}
        />
      )}
    </div>
  );
}
