import { advanceFacilityUpgrades, advanceTeamProjects, aiConsiderFacilityDowngrade, aiConsiderFacilityUpgrade, aiConsiderProject, aiConsiderWildcard, aiDecidePendingPackages, processApprovedPackages } from "./bikeDevelopment.js";
import { updateBikeConfidenceAfterRace } from "./bikeConfidence.js";
import { isRestrictedMotoGpSatellite } from "../data/motogpBikeTiers.js";
import { factoryUpkeep, manufacturerSupport, prizeForPosition, seasonRoundCount, teamRunningCost, teamSalaryCost, organizerSupport, wildcardEntryCost } from "./economy.js";
import { staffGpSalaryCost } from "./staff.js";
import { bumpCareerStats } from "./raceSimulation.js";
import { overallRating, photoIdFor, substituteHireCost } from "./riders.js";
import { catLabel, loanCopy, loanCost, loanFee } from "./riderLoans.js";
import { applySponsorRaceResult, resolveAiSponsorOffers, sponsorGpIncome } from "./sponsors.js";
import { aiMaybeFireRider, pickBestFreeAgentSub } from "./transferMarket.js";
import { aiManageWarehouse, consumeWarehouseForResult, initWarehouse, resolveWarehouseProduction } from "./warehouseEngine.js";
import { teamDisplayName } from "./teamNaming.js";
import { tx } from "../i18n/index.js";

/** The AI-controlled counterpart to testRiderAvailable in App.jsx (the
 * player's own version of this exact same check) — a MotoGP factory
 * team's own test rider steps in automatically for an AI-controlled
 * team too, with no cost and no free-agent search, before the normal
 * pickBestFreeAgentSub flow is ever considered. Only actually
 * available when they exist, aren't themselves sidelined, and aren't
 * ALREADY covering a DIFFERENT titular's injury this same stretch —
 * if both of a factory team's riders go down at once, the test rider
 * only ever covers the first, and the second seat falls straight
 * through to the same free-agent hire every non-factory team already
 * uses. */
function aiTestRiderAvailable(team, substitutes) {
  const tr = team?.testRider;
  if (!tr) return false;
  if (tr.injury && tr.injury.sidelined && tr.injury.gpRemaining > 0) return false;
  if (Object.values(substitutes || {}).some((s) => s.id === tr.id)) return false;
  return true;
}

/**
 * The week-passes-regardless-of-racing half of a team's upkeep:
 * warehouse production, R&D project/package advancement, facility
 * upgrades, and (for AI teams) their own warehouse/R&D/facility
 * decisions. None of this depends on an actual race happening — it's
 * the administrative side of running a team, which real time keeps
 * moving forward on whether or not there's a Grand Prix this
 * particular week.
 *
 * Used in two places: at the end of processTeamAfterRace (a race
 * happened, so this runs right after the race-specific processing
 * above), and directly from a rest week (no race this week, but the
 * calendar still moved forward one week, so this still needs to run
 * on its own). Bug fixed: before this was split out, a rest week
 * (Superbikes/Supersport/Sportbike/WorldWCR only race 6-12 of the
 * calendar's 22 weeks) simply never touched the player's own team, or
 * rivals, or other background categories on their own bye week at
 * all — every one of those "off" weeks meant zero warehouse
 * production and zero R&D/facility progress for everyone in that
 * category, while a MotoGP/Moto2/Moto3 team (racing every single
 * week) kept progressing continuously. Time itself is now what
 * drives this, in weeks, not "did a race happen" — exactly the
 * category-specific quirk this closes off.
 */
export function processTeamWeeklyProgress(team, categoryKey, ctx, notifQueue) {
  const warehouse = resolveWarehouseProduction(team.warehouse || initWarehouse());
  let midTeam = { ...team, warehouse };

  if (!ctx.isPlayer) {
    const managed = aiManageWarehouse(midTeam, ctx.scale, notifQueue, categoryKey);
    midTeam = { ...midTeam, warehouse: managed.warehouse, budget: Math.max(0, managed.budget) };
  }

  const { team: afterProjects, arrivals: projectArrivals } = advanceTeamProjects(midTeam, { wildcard: !!ctx.wildcardRan });
  const afterPackages = ctx.isPlayer ? processApprovedPackages(afterProjects) : aiDecidePendingPackages(afterProjects, notifQueue, categoryKey, ctx.scale);
  const { team: afterFacilities, arrivals: facilityArrivals } = advanceFacilityUpgrades(afterPackages);

  if (ctx.isPlayer) return { team: afterFacilities, projectArrivals, facilityArrivals };

  const afterRD = aiConsiderWildcard(aiConsiderProject(afterFacilities, { ...ctx, categoryKey, isMotoGpSatellite: isRestrictedMotoGpSatellite(afterFacilities, categoryKey) }), { ...ctx, categoryKey });
  const afterDistressCheck = aiConsiderFacilityDowngrade(afterRD, ctx.scale, notifQueue, categoryKey);
  const afterFacilityInvestment = aiConsiderFacilityUpgrade(afterDistressCheck, ctx.scale, categoryKey);
  return { team: { ...afterFacilityInvestment, budget: Math.max(0, afterFacilityInvestment.budget) }, projectArrivals, facilityArrivals };
}

function confidenceNoteText(kind, name) {
  if (kind === "comodo") return tx("{0} ya se siente a gusto con la moto.", name);
  if (kind === "caida") return tx("{0} ha perdido la confianza con la moto tras la caída.", name);
  if (kind === "perdida") return tx("{0} no termina de sentirse cómodo con la moto.", name);
  if (kind === "piezasMal") return tx("Las últimas piezas alejan la moto del estilo de {0}: le costará ir igual de cómodo.", name);
  return tx("Las últimas piezas acercan la moto al estilo de {0}.", name);
}

export function processTeamAfterRace(team, raceResults, categoryKey, ctx, poolRef, notifQueue) {
  const teamResults = raceResults.filter((r) => r.teamId === team.id);

  // Confianza con la moto (utils/bikeConfidence.js): vueltas dadas, caídas
  // y averías de este GP. Avisos solo para tus pilotos.
  const totalLaps = Math.max(0, ...raceResults.filter((r) => !r.crashed).map((r) => r.laps || 0));
  const confCtx = { categoryKey, seasonNumber: ctx.seasonNumber, round: ctx.roundIndex, totalLaps };
  const withConfidence = (rider, result) => {
    if (!result) return rider;
    const { rider: next, notes } = updateBikeConfidenceAfterRace(rider, team, result, confCtx);
    if (ctx.isPlayer) notes.forEach((k) => notifQueue.push({ type: "dev", category: categoryKey, riderId: photoIdFor(next), text: confidenceNoteText(k, next.name) }));
    return next;
  };

  let warehouse = team.warehouse || initWarehouse();
  teamResults.forEach((r) => {
    if (!r.crashed || !r.dnfCause) return;
    const { warehouse: wh2 } = consumeWarehouseForResult(warehouse, r.dnfCause, r.injuryResult?.severity);
    warehouse = wh2;
  });

  // Race income/running costs never push a team into debt on their own:
  // if costs outrun what was earned this weekend, the team just ends the
  // race at 0 rather than owing money nobody ever pays back. This is the
  // single biggest source of AI teams drifting into invalid, negative
  // budgets over a season — the fix is here, not a later patch.
  let runningBudget = team.budget || 0;
  let teamForSponsors = team;
  if (!ctx.isPlayer) {
    // El wildcard del probador no suma premios ni puntos de patrocinio
    // para el equipo, y llevarlo cuesta dinero
    const ranWildcard = teamResults.some((r) => r.wildcard) || !!team.wildcardSprintDone;
    const ownResults = teamResults.filter((r) => !r.wildcard);
    const prize = ownResults.reduce((s, r) => s + prizeForPosition(r.position, r.crashed, ctx.scale, raceResults.length), 0);
    const runningCost = teamRunningCost(ctx.scale, team.tier, categoryKey) + (ranWildcard ? wildcardEntryCost(ctx.scale, team.tier, categoryKey) : 0);
    const support = organizerSupport(ctx.scale, team.tier, categoryKey) + manufacturerSupport(ctx.scale, team.tier, categoryKey, sponsorGpIncome(team, 0), (team.concessions?.seasonsLeft ?? 0) > 0, teamSalaryCost(team, categoryKey));
    const salaryCost = teamSalaryCost(team, categoryKey);
    const sponsorIncome = sponsorGpIncome(team, ownResults.reduce((s, r) => s + (r.points || 0), 0));
    const teamFinishedPositions = ownResults.filter((r) => !r.crashed).map((r) => r.position);
    const teamBestPosition = teamFinishedPositions.length ? Math.min(...teamFinishedPositions) : null;
    const sponsorResult = applySponsorRaceResult(team, teamBestPosition, categoryKey, ctx.scale, ctx.excludeSponsorNames || []);
    teamForSponsors = resolveAiSponsorOffers(sponsorResult.team);
    const sponsorBreakCompensation = sponsorResult.brokenSlots.reduce((s, b) => s + (b.compensation || 0), 0);
    sponsorResult.brokenSlots.forEach(({ name, compensation }) => {
      notifQueue.push({ type: "patrocinio", category: categoryKey, text: tx("{0} rescinde su contrato de patrocinio con {1} tras varias carreras muy por debajo de lo esperado, con una compensación de €{2}.", name, teamDisplayName(team), (compensation || 0).toLocaleString()) });
    });
    sponsorResult.newOfferSlots.forEach((kind) => {
      const signed = teamForSponsors.sponsors[kind];
      if (signed) {
        notifQueue.push({ type: "patrocinio", category: categoryKey, text: tx("{0} ficha como nuevo patrocinador {1} de {2} tras su buena racha de resultados.", signed.name, kind === "main" ? tx("principal") : tx("secundario"), teamDisplayName(team)) });
      }
    });
    // Personal técnico y mantenimiento de la Fábrica (antes iban dentro del coste de estructura)
    const staffCost = staffGpSalaryCost(team, seasonRoundCount(categoryKey));
    const upkeep = factoryUpkeep(team, ctx.scale);
    // Un equipo de la IA se gasta lo que le sobra y se aprieta el cinturón
    // cuando va justo (antes los que iban bien acumulaban dinero año tras
    // año, hasta el doble o el triple de su presupuesto, y algún pequeño
    // se quedaba a cero):
    //  - por encima del 120 % de su presupuesto de referencia, cada GP
    //    gasta un 8 % de lo que le sobra (más personal, viajes, hospitality);
    //  - por debajo del 50 %, recorta gastos de estructura un 30 %;
    //  - y si aun así baja del 25 %, el propietario pone lo que falte
    //    hasta ese mínimo (así sigue un equipo pequeño en la vida real).
    const target = team.budgetTarget ?? team.budget ?? 0;
    const austerity = target > 0 && runningBudget < target * 0.5 ? 0.7 : 1;
    runningBudget = Math.max(0, runningBudget + prize + support + sponsorIncome + sponsorBreakCompensation - runningCost * austerity - salaryCost - staffCost - upkeep);
    if (target > 0) {
      if (runningBudget > target * 1.2) runningBudget -= Math.round((runningBudget - target * 1.2) * 0.08);
      if (runningBudget < target * 0.25) runningBudget = Math.round(target * 0.25);
    }
  }

  // Presupuesto de referencia de cada equipo de la IA (con el que empezó):
  // intenta mantenerlo e invierte en la moto solo lo que gane por encima
  let afterAI = { ...teamForSponsors, budget: runningBudget, ...(ctx.isPlayer ? {} : { budgetTarget: team.budgetTarget ?? team.budget ?? runningBudget }) };

  // Priority order (highest first): 1) make sure the team can actually
  // race — substitute a sidelined rider, keep the warehouse stocked —
  // 2) opportunistic firing/signing, 3) only then discretionary R&D
  // spending with whatever's left over. Development/research used to run
  // first and could starve the essentials of funds; it now always runs
  // last.
  let substitutes = { ...(afterAI.substitutes || {}) };
  let budgetAfterSubs = afterAI.budget;
  // El probador del equipo, al dejar de sustituir, vuelve a su puesto de
  // probador: nunca al mercado de libres (si no, otro equipo podía
  // ficharlo y acababa corriendo dos veces en el mismo GP)
  let testRiderBack = null;
  const releaseSub = (s) => {
    // Un cedido vuelve a su equipo (lo aplica App al acabar el GP)
    if (s?.loan) {
      (poolRef.loanEvents ||= []).push({ type: "end", rider: s, toCat: categoryKey, toTeamId: team.id, toTeamName: teamDisplayName(team) });
      return;
    }
    if (s && afterAI.testRider && s.id === afterAI.testRider.id) {
      const { isNewTeamThisSeason, seatOwnerId, seatOwnerName, ...back } = s;
      testRiderBack = { ...afterAI.testRider, ...back, role: afterAI.testRider.role };
      return;
    }
    poolRef.pool = [...poolRef.pool, s];
  };
  // Sustituto para un equipo de la IA: el mejor libre o, si sale mejor (o
  // igual: es una oportunidad para demostrar), uno cedido de otro
  // campeonato (utils/riderLoans.js). Si el mejor cedido es tuyo, te lo
  // piden y mientras tanto corre el libre. Devuelve { sub, loan } o null.
  const hireAiSub = (ownerRider) => {
    const free = pickBestFreeAgentSub(poolRef.pool, categoryKey, budgetAfterSubs, ctx.scale, team, ctx.marketNegotiations);
    // Una cesión solo compensa para una baja de varios GP (para uno solo se
    // tira de un libre o se corre con un piloto), y en MotoGP los equipos
    // del Superbike rara vez sueltan a su piloto: tienen su propio calendario
    const gpsOut = ownerRider.injury?.gpRemaining ?? 0;
    const lenderAgrees = categoryKey !== "motogp" || Math.random() < 0.35;
    const loan = gpsOut >= 2 && lenderAgrees ? ctx.loans?.best(categoryKey, team, budgetAfterSubs, ctx.scale) : null;
    const freeScore = free ? overallRating(free) + ((free.age ?? 0) >= 27 ? 3 : 0) : -Infinity;
    // Se trae al cedido si es claramente mejor que el libre (o no hay libre);
    // si andan parejos, unas veces sí y otras no: los libres siguen fichándose
    const gap = loan ? loan.score - freeScore : -Infinity;
    if (loan && (gap >= 2 || (gap >= -2 && Math.random() < 0.4))) {
      ctx.loans.taken.add(loan.rider.id);
      if (loan.playerOwned) {
        (poolRef.loanRequests ||= []).push({
          id: `loan-${team.id}-${ownerRider.id}-${ctx.roundIndex ?? 0}`, borrowerCat: categoryKey, borrowerTeamId: team.id, borrowerTeamName: teamDisplayName(team),
          ownerId: ownerRider.id, ownerName: ownerRider.name, riderId: loan.rider.id, riderName: loan.rider.name, fee: loanFee(loan.rider),
          gps: ownerRider.injury?.gpRemaining ?? null, round: ctx.roundIndex ?? 0,
        });
      } else {
        const copy = loanCopy(loan, ownerRider);
        budgetAfterSubs = Math.max(0, budgetAfterSubs - loanCost(loan.rider, ctx.scale));
        (poolRef.loanEvents ||= []).push({ type: "start", rider: copy, toCat: categoryKey, toTeamId: team.id, toTeamName: teamDisplayName(team), ownerName: ownerRider.name });
        return { sub: copy, loan: true };
      }
    }
    if (!free) return null;
    poolRef.pool = poolRef.pool.filter((x) => x.id !== free.id);
    budgetAfterSubs = Math.max(0, budgetAfterSubs - substituteHireCost(free, ctx.scale));
    return { sub: { ...free, isNewTeamThisSeason: true }, loan: false };
  };
  const loanNote = (sub, ownerName) => tx("{0} llega cedido por {1} ({2}) para sustituir a {3} en {4}.", sub.name, sub.loan.fromTeamName, catLabel(sub.loan.fromCat), ownerName, teamDisplayName(team));
  // Wildcard del probador: su resultado, su confianza y, si se cae, su
  // lesión (antes de decidir sustitutos: lesionado no puede sustituir)
  const wildcardResult = afterAI.testRider ? teamResults.find((x) => x.wildcard && x.id === afterAI.testRider.id) : null;
  if (wildcardResult) {
    let tr = bumpCareerStats(afterAI.testRider, categoryKey, wildcardResult.position, wildcardResult.crashed, wildcardResult.points, false, wildcardResult);
    tr = withConfidence(tr, wildcardResult);
    if (wildcardResult.injuryResult) {
      tr = { ...tr, injury: wildcardResult.injuryResult };
      notifQueue.push({ type: "injury", category: categoryKey, riderId: photoIdFor(tr), text: tx("{0} (probador, wildcard) sufre una caída y se diagnostica {1} (lesión {2}).", tr.name, wildcardResult.injuryResult.name.toLowerCase(), wildcardResult.injuryResult.severityLabel) });
    }
    testRiderBack = tr;
  }
  // ¿Sigue de baja el titular después de este GP? (su baja se descuenta
  // más abajo, con los pilotos)
  const ownerOutAfterThisGp = (owner) => !!(owner?.injury?.sidelined && owner.injury.gpRemaining - 1 > 0);
  Object.entries({ ...substitutes }).forEach(([ownerId, subOriginal]) => {
    const subResult = teamResults.find((x) => x.seatOwnerId === ownerId);
    const ownerNow = afterAI.riders.find((r) => r.id === ownerId);
    // Sustituto de un titular sano que no ha corrido: sobra (partidas en las
    // que se fichó uno cuando el titular ya volvía). Vuelve a su sitio
    if (!subResult && !(ownerNow?.injury?.sidelined && ownerNow.injury.gpRemaining > 0)) {
      releaseSub(subOriginal);
      delete substitutes[ownerId];
      return;
    }
    let sub = subOriginal;
    if (subResult) {
      sub = bumpCareerStats(sub, categoryKey, subResult.position, subResult.crashed, subResult.points, false, subResult);
      sub = withConfidence(sub, subResult);
      // A substitute can get hurt too — this used to go completely
      // unrecorded (only their career stats were updated), so a
      // substitute who crashed hard mid-stint kept "racing" every
      // week with an injury nobody ever saw or treated.
      if (subResult.injuryResult) {
        const inj = subResult.injuryResult;
        sub = { ...sub, injury: inj };
        notifQueue.push({ type: "injury", category: categoryKey, riderId: photoIdFor(sub), text: tx("{0} (sustituto) sufre una caída y se diagnostica {1} (lesión {2}).", sub.name, inj.name.toLowerCase(), inj.severityLabel) });
      }
    }
    // Bug fixed: a substitute's own injury — whether they somehow came
    // in hurt or got hurt WHILE substituting — used to never count
    // down at all. The normal per-rider injury countdown a few lines
    // below only ever looks at `team.riders`, and a substitute lives in
    // this completely separate `substitutes` map instead, so their
    // injury just sat there at the same gpRemaining forever, no matter
    // how many races went by — exactly the "still hurt weeks later"
    // symptom this closes off.
    if (sub.injury && sub.injury.gpRemaining > 0) {
      const gpRemaining = sub.injury.gpRemaining - 1;
      if (gpRemaining <= 0) {
        sub = { ...sub, injury: null };
      } else {
        sub = { ...sub, injury: { ...sub.injury, gpRemaining } };
        if (sub.injury.sidelined && !ownerOutAfterThisGp(afterAI.riders.find((r) => r.id === ownerId))) {
          // El titular vuelve en el próximo GP: no hace falta otro sustituto
          releaseSub(sub);
          delete substitutes[ownerId];
          return;
        }
        if (sub.injury.sidelined) {
          // The substitute themselves is now genuinely out — they go
          // back to the free-agent pool (still injured, so nobody else
          // can sign them either until they heal — same rule as a
          // normal rider) and the seat needs a SECOND substitute,
          // exactly like the original rider's own injury did.
          const originalRider = afterAI.riders.find((r) => r.id === ownerId);
          const originalName = originalRider?.name || tx("tu piloto");
          releaseSub(sub);
          delete substitutes[ownerId];
          notifQueue.push({ type: "injury", category: categoryKey, riderId: photoIdFor(sub), text: tx("{0} se lesiona sustituyendo a {1} en {2} y también causa baja — hace falta un nuevo sustituto.", sub.name, originalName, teamDisplayName(team)) });
          if (aiTestRiderAvailable(testRiderBack ? { ...team, testRider: testRiderBack } : team, substitutes)) {
            const tr = testRiderBack || team.testRider;
            substitutes[ownerId] = { ...tr, isNewTeamThisSeason: true };
            notifQueue.push({ type: "market", category: categoryKey, riderId: photoIdFor(tr), text: tx("{0}, piloto probador de {1}, releva a {2} como sustituto de {3}.", tr.name, teamDisplayName(team), sub.name, originalName) });
          } else if (ctx.isPlayer) {
            ctx.setPendingSub({ teamId: team.id, riderId: ownerId, riderName: originalName });
          } else {
            const hired = hireAiSub(originalRider || { id: ownerId, name: originalName });
            const newSub = hired?.sub;
            if (newSub) {
              substitutes[ownerId] = newSub;
              notifQueue.push({ type: "market", category: categoryKey, riderId: photoIdFor(newSub), text: hired.loan ? loanNote(newSub, originalName) : tx("{0} releva a {1} como sustituto de {2} en {3}.", newSub.name, sub.name, originalName, teamDisplayName(team)) });
            } else {
              notifQueue.push({ type: "market", category: categoryKey, riderId: photoIdFor(originalRider || sub), text: tx("{0} no encuentra un nuevo sustituto elegible y correrá con un solo piloto.", teamDisplayName(team)) });
            }
          }
          return;
        }
      }
    }
    substitutes[ownerId] = sub;
  });

  const riders = afterAI.riders.map((r) => {
    const ownResult = teamResults.find((x) => x.id === r.id);
    let next = r;

    if (ownResult) {
      next = bumpCareerStats(next, categoryKey, ownResult.position, ownResult.crashed, ownResult.points, false, ownResult);
      next = withConfidence(next, ownResult);
      if (ownResult.crashed && ownResult.dnfCause === "mechanical") {
        notifQueue.push({ type: "dev", category: categoryKey, riderId: photoIdFor(next), text: tx("{0} ({1}) se retira por avería mecánica.", next.name, teamDisplayName(team)) });
      }
      if (ownResult.crashed && ownResult.dnfCause === "electrical") {
        notifQueue.push({ type: "dev", category: categoryKey, riderId: photoIdFor(next), text: tx("{0} ({1}) se retira por avería electrónica.", next.name, teamDisplayName(team)) });
      }
      if (ownResult.injuryResult) {
        const inj = ownResult.injuryResult;
        next = { ...next, injury: inj };
        notifQueue.push({ type: "injury", category: categoryKey, riderId: photoIdFor(next), text: tx("{0} sufre una caída y se diagnostica {1} (lesión {2}).", next.name, inj.name.toLowerCase(), inj.severityLabel) });
        if (inj.sidelined) {
          notifQueue.push({ type: "injury", category: categoryKey, riderId: photoIdFor(next), text: tx("{0} se perderá {1} Gran{2} Premio{3} con {4}.", next.name, inj.gpTotal, inj.gpTotal === 1 ? "" : "es", inj.gpTotal === 1 ? "" : "s", teamDisplayName(team)) });
          if (aiTestRiderAvailable(testRiderBack ? { ...team, testRider: testRiderBack } : team, substitutes)) {
            const tr = testRiderBack || team.testRider;
            substitutes[next.id] = { ...tr, isNewTeamThisSeason: true };
            notifQueue.push({ type: "market", category: categoryKey, riderId: photoIdFor(tr), text: tx("{0}, piloto probador de {1}, sustituye a {2} hasta su recuperación.", tr.name, teamDisplayName(team), next.name) });
          } else if (ctx.isPlayer) {
            ctx.setPendingSub({ teamId: team.id, riderId: next.id, riderName: next.name });
          } else {
            const hired = hireAiSub(next);
            const sub = hired?.sub;
            if (sub) {
              substitutes[next.id] = sub;
              notifQueue.push({ type: "market", category: categoryKey, riderId: photoIdFor(sub), text: hired.loan ? loanNote(sub, next.name) : tx("{0} sustituirá a {1} en {2} hasta su recuperación.", sub.name, next.name, teamDisplayName(team)) });
            } else {
              notifQueue.push({ type: "market", category: categoryKey, riderId: photoIdFor(next), text: tx("{0} no encuentra sustituto elegible para {1} y correrá con un solo piloto.", teamDisplayName(team), next.name) });
            }
          }
        } else {
          notifQueue.push({ type: "injury", category: categoryKey, riderId: photoIdFor(next), text: tx("{0} seguirá compitiendo pese a la lesión, con el rendimiento algo mermado.", next.name) });
        }
      }
    }

    // Bug fixed: a brand-new injury from THIS SAME race (just assigned
    // a few lines above) used to fall straight into this countdown
    // block too — decrementing gpRemaining by one race in the exact
    // same pass it was diagnosed in, before the rider (or their
    // substitute) had raced a single weekend with it. A short injury
    // (gpTotal 1) could clear itself instantly this same race weekend,
    // leaving the substitute the player had just been asked to hire
    // completely orphaned: the original rider shows as healthy again
    // immediately, the substitute never actually races. The countdown
    // below only makes sense for an injury that was ALREADY there
    // before this race started — a fresh one starts counting down from
    // the NEXT race weekend instead, exactly once.
    if (!ownResult?.injuryResult && next.injury && next.injury.gpRemaining > 0) {
      const wasDeferred = !!next.injury.deferSubstituteDecision;
      const gpRemaining = next.injury.gpRemaining - 1;
      if (gpRemaining <= 0) {
        notifQueue.push({ type: "injury", category: categoryKey, riderId: photoIdFor(next), text: tx("{0} recibe el alta médica y vuelve a competir con {1}.", next.name, teamDisplayName(team)) });
        if (substitutes[next.id]) {
          releaseSub(substitutes[next.id]);
          delete substitutes[next.id];
        }
        next = { ...next, injury: null };
      } else {
        next = { ...next, injury: { ...next.injury, gpRemaining, deferSubstituteDecision: false } };
        // A same-weekend injury (qualifying or sprint) that still keeps
        // the rider out beyond the race that just happened genuinely
        // needs a stand-in for the races ahead — decided here, right
        // after the race, never before it, since there was never time
        // to arrange anything before Sunday.
        if (wasDeferred && !substitutes[next.id]) {
          notifQueue.push({ type: "injury", category: categoryKey, riderId: photoIdFor(next), text: tx("{0} seguirá de baja {1} Gran{2} Premio{3} tras la caída de este fin de semana.", next.name, next.injury.gpTotal, next.injury.gpTotal === 1 ? "" : "es", next.injury.gpTotal === 1 ? "" : "s") });
          if (aiTestRiderAvailable(testRiderBack ? { ...team, testRider: testRiderBack } : team, substitutes)) {
            const tr = testRiderBack || team.testRider;
            substitutes[next.id] = { ...tr, isNewTeamThisSeason: true };
            notifQueue.push({ type: "market", category: categoryKey, riderId: photoIdFor(tr), text: tx("{0}, piloto probador de {1}, sustituye a {2} hasta su recuperación.", tr.name, teamDisplayName(team), next.name) });
          } else if (ctx.isPlayer) {
            ctx.setPendingSub({ teamId: team.id, riderId: next.id, riderName: next.name });
          } else {
            const hired = hireAiSub(next);
            const sub = hired?.sub;
            if (sub) {
              substitutes[next.id] = sub;
              notifQueue.push({ type: "market", category: categoryKey, riderId: photoIdFor(sub), text: hired.loan ? loanNote(sub, next.name) : tx("{0} sustituirá a {1} en {2} hasta su recuperación.", sub.name, next.name, teamDisplayName(team)) });
            } else {
              notifQueue.push({ type: "market", category: categoryKey, riderId: photoIdFor(next), text: tx("{0} no encuentra sustituto elegible para {1} y correrá con un solo piloto.", teamDisplayName(team), next.name) });
            }
          }
        }
      }
    }

    return next;
  });

  // La lesión del probador también se cura cuando no está sustituyendo
  // (antes solo contaba mientras sustituía)
  // (si esta ronda aún sustituía a alguien, su lesión ya se ha contado con
  // los sustitutos: antes se descontaba dos veces el día que lo dejaba)
  const testerWasSubbing = !!afterAI.testRider && Object.values(afterAI.substitutes || {}).some((s) => s?.id === afterAI.testRider.id);
  if (!wildcardResult?.injuryResult && !testerWasSubbing) {
    const tr = testRiderBack || afterAI.testRider;
    if (tr?.injury?.gpRemaining > 0 && !Object.values(substitutes).some((s) => s?.id === tr.id)) {
      const gpRemaining = tr.injury.gpRemaining - 1;
      testRiderBack = { ...tr, injury: gpRemaining > 0 ? { ...tr.injury, gpRemaining } : null };
    }
  }

  let finalBudget = ctx.isPlayer ? afterAI.budget : budgetAfterSubs;
  let midTeam = { ...afterAI, riders, substitutes, warehouse, budget: finalBudget, ...(testRiderBack ? { testRider: testRiderBack } : {}),
    // la wildcard ya se ha corrido (y solo cuenta si de verdad corrió)
    // (cuenta también si corrió la sprint y se lesionó antes del domingo)
    wildcardNext: false, wildcardSprintDone: false, wildcardsUsed: (afterAI.wildcardsUsed || 0) + (wildcardResult || afterAI.wildcardSprintDone ? 1 : 0) };
  if (!ctx.isPlayer) midTeam = aiMaybeFireRider(midTeam, categoryKey, ctx, poolRef, notifQueue);

  // Everything from here on — warehouse production, R&D, facilities,
  // and (for AI) their own warehouse/R&D/facility decisions — doesn't
  // actually depend on a race having happened at all; it's the same
  // week-by-week upkeep processTeamWeeklyProgress runs for a rest week
  // too. Delegating here instead of duplicating it keeps the two
  // paths from ever drifting out of sync with each other again.
  const weekly = processTeamWeeklyProgress(midTeam, categoryKey, { ...ctx, wildcardRan: !!wildcardResult || !!afterAI.wildcardSprintDone }, notifQueue);
  // AI callers throughout the codebase all expect a bare team object
  // back from this function, exactly like before this refactor — only
  // the player path (surfaced through runRace, which needs to show the
  // player what just arrived) gets the richer { team, arrivals } shape.
  return ctx.isPlayer ? weekly : weekly.team;
}

