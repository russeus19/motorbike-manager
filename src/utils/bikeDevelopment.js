import { aiSpendingReserve } from "./economy.js";
import { AREA_BASE, AREA_PRIMARY_PAIR, AREA_SECONDARY_PAIR, BIKE_AREA_KEYS } from "../data/bikeAreas.js";
import { WAREHOUSE_BASE_COST } from "../data/warehouseParts.js";
import { clamp, pick, randInt } from "./random.js";
import { urgentWarehouseProduction, warehouseCost } from "./warehouseEngine.js";

// One warehouse part per development area — reused everywhere a package
// needs to know which physical stock it draws from.
export const AREA_TO_WAREHOUSE_PART = { motor: "motor", chasis: "chasis", aero: "carenado", electronica: "electronica", freno: "freno" };

/** A save created before "suspensión" was renamed to "freno" still has
 * `bike.suspension` instead of `bike.freno` — this silently migrates it
 * wherever a bike object is read, so an old save never produces NaN
 * instead of a real average/capacity. */
function migrateBike(bike) {
  if (!bike) return bike;
  if (bike.freno != null) return bike;
  if (bike.suspension == null) return bike;
  const { suspension, ...rest } = bike;
  return { ...rest, freno: suspension };
}

export function bikeAvg(bike) {
  const b = migrateBike(bike);
  return BIKE_AREA_KEYS.reduce((s, k) => s + (b[k] ?? 60), 0) / BIKE_AREA_KEYS.length;
}

/* ======================================================================
   TEAM R&D STATE — techBase (hidden), factory level, staff level.
   ======================================================================
   Every team has a hidden Base Tecnológica per area — the accumulated
   engineering knowledge behind the visible bike. The bike itself is just
   this season's expression of that knowledge (see rolloverBike). Older
   save files won't have techBase/factory/staff yet, so `ensureRD` fills
   in sensible defaults from what IS on the team without ever mutating
   the team in place — callers persist the result themselves. */
export function ensureRD(team) {
  const rawTechBase = team.techBase || {};
  const techBase = {};
  BIKE_AREA_KEYS.forEach((k) => {
    techBase[k] = rawTechBase[k] != null
      ? clamp(rawTechBase[k], 0, 99)
      : clamp(Math.round((team.bike?.[k] ?? 60) * 0.85), 1, 99);
  });
  const isBig = team.tier === "Fábrica" || team.tier === "Puntero";
  const factory = team.factory || { level: isBig ? 55 : 35, upgrading: null };
  const staff = team.staff || { level: isBig ? 50 : 35, upgrading: null };
  return { techBase, factory, staff };
}

/* Technical capacity: how much R&D a team can run at once. Now driven
   entirely by Factory level, Staff level and sporting prestige (the old
   "budget ratio" bonus is gone — capacity is an infrastructure property,
   not a cashflow one). `liveBudget` is accepted for call-site
   compatibility but no longer used in the formula. */
export function computeTechCapacity(team, liveBudget) {
  const { factory, staff } = ensureRD(team);
  const tierBase = (team.tier === "Fábrica" || team.tier === "Puntero") ? 60 : 45;
  const factoryBonus = Math.round(factory.level * 0.55);
  const staffBonus = Math.round(staff.level * 0.35);
  const prestigeBonus = Math.round(((team.facilitiesRating ?? 60) - 60) * 0.3);
  return clamp(tierBase + factoryBonus + staffBonus + prestigeBonus, 40, 220);
}

export function usedCapacity(team) {
  return (team.activeProjects || []).reduce((s, p) => s + p.capacity, 0);
}

/* Non-linear R&D cost curve: cheap/fast/high-yield near the bottom,
   brutally expensive/slow/marginal near the cap (99). `currentLevel` is
   the bike's current value for development projects, or the team's
   hidden Base Tecnológica for research projects. Staff speeds projects
   up and improves their yield; Staff + Factory + sporting prestige all
   reduce risk — the best-run teams can attempt more ambitious projects
   more safely than a small team chasing the same gain. */
export function projectSpec(area, currentLevel, kind, scale, team) {
  const cfg = AREA_BASE[area];
  const t = clamp(currentLevel, 0, 99) / 99;
  const difficulty = Math.pow(t, 2.3);
  const { factory, staff } = team ? ensureRD(team) : { factory: { level: 40 }, staff: { level: 40 } };

  const moneyMult = 1 + difficulty * 11;
  const money = Math.round(cfg.money * moneyMult * scale);

  const gpBase = clamp(Math.round(2 + difficulty * 7), 2, 9);
  const gp = clamp(gpBase - Math.round(staff.level / 35), 1, 9);

  const capacity = kind === "dev" ? cfg.devCap : cfg.resCap;

  const gainBase = kind === "dev"
    ? clamp(Math.round(7 * (1 - difficulty)) + 1, 1, 8)
    : clamp(Math.round(3 * (1 - difficulty)) + 1, 1, 4);
  const gain = Math.round(gainBase * (1 + staff.level * 0.0025));

  const prestige = team?.facilitiesRating ?? 60;
  const failChance = clamp(
    0.05 + difficulty * 0.35 - staff.level * 0.0022 - factory.level * 0.0012 - clamp((prestige - 60) * 0.001, -0.05, 0.05),
    0.03, 0.5
  );

  return { money, gp, capacity, gain, failChance };
}

/* A project's risk never produces a negative result — only how much of
   the expected gain actually lands: completo (100%), parcial (~80%),
   limitado (~50%), or fallo técnico (~12%, but never 0). */
function resolveProjectOutcome(expectedGain, riskChance) {
  if (Math.random() >= riskChance) return { gain: expectedGain, tier: "completo" };
  const roll = Math.random();
  if (roll < 0.5) return { gain: Math.max(1, Math.round(expectedGain * 0.8)), tier: "parcial" };
  if (roll < 0.85) return { gain: Math.max(1, Math.round(expectedGain * 0.5)), tier: "limitado" };
  return { gain: Math.max(1, Math.round(expectedGain * 0.12)), tier: "fallo técnico" };
}

/* Can `team` afford and fit a new project of `kind` in `area` right now?
   Returns the project spec if so, or null if blocked by capacity, budget,
   or an already-running project of the same kind+area. */
export function canStartProject(team, area, kind, budgetAvailable, scale) {
  const alreadyActive = (team.activeProjects || []).some((p) => p.area === area && p.kind === kind);
  if (alreadyActive) return null;
  const { techBase } = ensureRD(team);
  const currentLevel = kind === "dev" ? team.bike[area] : techBase[area];
  const spec = projectSpec(area, currentLevel, kind, scale, team);
  const cap = computeTechCapacity(team, budgetAvailable);
  const free = cap - usedCapacity(team);
  if (spec.capacity > free) return null;
  if (spec.money > budgetAvailable) return null;
  return spec;
}

export function startProjectOnTeam(team, area, kind, spec) {
  const project = { area, kind, remaining: spec.gp, totalGp: spec.gp, capacity: spec.capacity, gain: spec.gain, failChance: spec.failChance, money: spec.money };
  const researchSpendThisSeason = kind === "research" ? (team.researchSpendThisSeason || 0) + spec.money : (team.researchSpendThisSeason || 0);
  return { ...team, activeProjects: [...(team.activeProjects || []), project], researchSpendThisSeason };
}

/**
 * Whether a completed DEVELOPMENT package also hurts a related area, and
 * by how much — never guaranteed (a clean package with no downside at
 * all is a real possible outcome), rolled independently every time.
 * Both the chance of a downside happening AND how big it is shrink the
 * more thoroughly the project was run — better factory, better staff,
 * more money, more time — but nothing ever makes it literally
 * impossible; a rushed, cut-price project into an already-mature area
 * is the riskiest combination of all.
 *
 * Which area gets hit: 90% of the time it's the area's real engineering
 * pairing (data/bikeAreas.js's AREA_PRIMARY_PAIR — more power upsets
 * chassis balance, a new aero package changes braking stability...),
 * 10% of the time it's genuinely any other area at random, because nothing
 * on a bike is ever completely isolated from the rest.
 */
export function rollPackageDownside(area, gain, project, team) {
  const { factory, staff } = ensureRD(team);
  const infra = (factory.level + staff.level) / 2;
  const moneyFactor = clamp((project.money || 0) / (AREA_BASE[area].money * 3), 0, 1);
  const timeFactor = clamp((project.totalGp || 1) / 9, 0, 1);
  const investFactor = (moneyFactor + timeFactor) / 2;

  const downsideChance = clamp(0.55 - infra * 0.0035 - investFactor * 0.28, 0.05, 0.55);
  if (Math.random() > downsideChance) return null;

  const primary = AREA_PRIMARY_PAIR[area];
  const secondary = AREA_SECONDARY_PAIR[area];
  let downsideArea;
  if (Math.random() < 0.9) {
    downsideArea = primary;
  } else if (secondary && Math.random() < 0.5) {
    downsideArea = secondary;
  } else {
    const others = BIKE_AREA_KEYS.filter((a) => a !== area && a !== primary && a !== secondary);
    downsideArea = pick(others.length ? others : BIKE_AREA_KEYS.filter((a) => a !== area));
  }

  const magnitudeFraction = clamp(0.35 - infra * 0.0026 - investFactor * 0.2, 0.04, 0.35);
  const amount = Math.max(1, Math.round(gain * magnitudeFraction));
  return { area: downsideArea, amount };
}

/* Ticks every active project on `team` down by one race. Finished
   projects resolve success/partial/limited/failed and apply their
   effect:
     - Development raises the current bike value in that area AND banks
       ~20-25% of the gain permanently into the hidden Base Tecnológica —
       developing is never wasted effort, it always leaves some lasting
       knowledge behind.
     - Research never touches the current bike; it goes straight into the
       Base Tecnológica, preparing next season's bike. */
export function advanceTeamProjects(team) {
  const { techBase: baseTechBase } = ensureRD(team);
  const arrivals = [];
  const remaining = [];
  const techBase = { ...baseTechBase };
  const pendingPackages = [...(team.pendingPackages || [])];
  const pendingPrototypes = [...(team.pendingPrototypes || [])];
  (team.activeProjects || []).forEach((p) => {
    const rem = p.remaining - 1;
    if (rem > 0) { remaining.push({ ...p, remaining: rem }); return; }
    const { gain: actualGain, tier } = resolveProjectOutcome(p.gain, p.failChance);
    if (p.kind === "dev") {
      // Permanent knowledge is always banked, whether this specific
      // package ends up installed or discarded later — developing is
      // never wasted effort.
      const permanentGain = Math.round(actualGain * (0.20 + Math.random() * 0.05));
      techBase[p.area] = clamp(techBase[p.area] + permanentGain, 0, 99);
      const downside = rollPackageDownside(p.area, actualGain, p, team);
      pendingPackages.push({
        id: `pkg-${p.area}-${Date.now()}-${Math.round(Math.random() * 100000)}`,
        area: p.area, gain: actualGain, tier,
        downsideArea: downside?.area ?? null, downsideAmount: downside?.amount ?? 0,
      });
      arrivals.push({ area: p.area, kind: "dev", success: tier === "completo", tier, gain: actualGain, pending: true });
    } else {
      // Research no longer banks straight into the Base Tecnológica —
      // it becomes a prototype waiting to be tested in preseason
      // (utils/bikeDevelopment.js's testPrototype/applyPrototype below)
      // before it's trusted with next year's bike. Can carry its own
      // downside too, exactly like a development package can.
      const downside = rollPackageDownside(p.area, actualGain, p, team);
      pendingPrototypes.push({
        id: `proto-${p.area}-${Date.now()}-${Math.round(Math.random() * 100000)}`,
        area: p.area, trueGain: actualGain, tier,
        downsideArea: downside?.area ?? null, downsideAmount: downside?.amount ?? 0,
      });
      arrivals.push({ area: p.area, kind: "research", success: tier === "completo", tier, gain: actualGain, pending: true });
    }
  });
  return { team: { ...team, techBase, activeProjects: remaining, pendingPackages, pendingPrototypes }, arrivals };
}

// Season-transition catch-up: enough real-world weeks pass between one
// season ending and the next starting that anything still "in
// progress" purely because the calendar ran out — Investigación
// (kind: "research", tested as a prototype next preseason rather than
// installed mid-season) and Factory/Staff upgrades — has clearly had
// time to finish for real by the time the new season begins. Rather
// than leaving it stuck at whatever `remaining` it happened to be on
// (or silently discarding it), this force-resolves it right now, using
// the exact same outcome logic advanceTeamProjects/advanceFacilityUpgrades
// already use when a project naturally reaches zero.
//
// Desarrollo (kind: "dev") is deliberately left untouched — it's meant
// to be tested and installed on THIS season's bike while there are
// still races left to prove it out, not fast-forwarded into existence
// with no on-track validation behind it. An unfinished dev project
// just keeps counting down into the new season exactly like it would
// have anyway.
export function completeAllPendingResearchAndFacilities(team) {
  const { factory, staff, techBase: baseTechBase } = ensureRD(team);
  const arrivals = [];
  const techBase = { ...baseTechBase };
  const pendingPrototypes = [...(team.pendingPrototypes || [])];
  const remaining = [];

  (team.activeProjects || []).forEach((p) => {
    if (p.kind !== "research" || p.remaining <= 0) { remaining.push(p); return; }
    const { gain: actualGain, tier } = resolveProjectOutcome(p.gain, p.failChance);
    const downside = rollPackageDownside(p.area, actualGain, p, team);
    pendingPrototypes.push({
      id: `proto-${p.area}-${Date.now()}-${Math.round(Math.random() * 100000)}`,
      area: p.area, trueGain: actualGain, tier,
      downsideArea: downside ? downside.area : null, downsideAmount: downside ? downside.amount : 0,
    });
    arrivals.push({ area: p.area, kind: "research", success: tier === "completo", tier, gain: actualGain, pending: true, caughtUpAtSeasonEnd: true });
  });

  function completeFacility(facility, kind) {
    if (!facility.upgrading) return facility;
    const newLevel = clamp(facility.level + facility.upgrading.gain, 0, 99);
    arrivals.push({ kind, gain: facility.upgrading.gain, newLevel, caughtUpAtSeasonEnd: true });
    return { level: newLevel, upgrading: null };
  }
  const nextFactory = completeFacility(factory, "factory");
  const nextStaff = completeFacility(staff, "staff");

  return { team: { ...team, techBase, activeProjects: remaining, pendingPrototypes, factory: nextFactory, staff: nextStaff }, arrivals };
}

/**
 * Installs an accepted pending package — applies its gain (and downside,
 * if any) to the current bike, retires whatever was in that slot before
 * with a partial refund, and consumes the two manufactured parts (one
 * per bike) it needed. Returns the team unchanged if there still aren't
 * enough parts in stock — the caller is expected to queue production
 * first (see App.jsx's installPackage / aiDecidePendingPackages below).
 */
export function installPendingPackage(team, packageId) {
  const pkg = (team.pendingPackages || []).find((p) => p.id === packageId);
  if (!pkg) return team;
  const part = AREA_TO_WAREHOUSE_PART[pkg.area];
  const wh = team.warehouse;
  if (!wh || (wh[part]?.stock ?? 0) < 2) return team;

  const refund = Math.round((WAREHOUSE_BASE_COST[part] || 0) * 0.32 * 2);
  const newWarehouse = { ...wh, [part]: { ...wh[part], stock: wh[part].stock - 2 } };
  const bike = { ...team.bike };
  bike[pkg.area] = clamp(bike[pkg.area] + pkg.gain, 1, 99);
  if (pkg.downsideArea) bike[pkg.downsideArea] = clamp(bike[pkg.downsideArea] - pkg.downsideAmount, 1, 99);
  const pendingPackages = (team.pendingPackages || []).filter((p) => p.id !== packageId);
  return { ...team, bike, warehouse: newWarehouse, budget: (team.budget || 0) + refund, pendingPackages };
}

/** Discards a pending package with no changes to the bike at all — the
 * money and time already spent on the R&D project itself are a sunk
 * cost either way (the permanent knowledge gain already happened in
 * advanceTeamProjects above), but nothing forces a team to actually
 * field a package that would hurt more than it helps. */
export function discardPendingPackage(team, packageId) {
  return { ...team, pendingPackages: (team.pendingPackages || []).filter((p) => p.id !== packageId) };
}

/**
 * The player approves a pending package. If both parts are already in
 * stock it installs immediately; otherwise it queues the production
 * needed (reusing the normal, non-urgent warehouse queue) and marks the
 * package as approved-and-waiting — see processApprovedPackages, which
 * finishes the job automatically the moment enough stock is ready.
 */
export function acceptPendingPackage(team, packageId, queueWarehouseProductionFn) {
  const pkg = (team.pendingPackages || []).find((p) => p.id === packageId);
  if (!pkg) return team;
  const part = AREA_TO_WAREHOUSE_PART[pkg.area];
  const stock = team.warehouse?.[part]?.stock ?? 0;
  if (stock >= 2) return installPendingPackage(team, packageId);

  const needed = 2 - stock;
  let warehouse = team.warehouse;
  for (let i = 0; i < needed; i++) warehouse = queueWarehouseProductionFn(warehouse, part);
  const pendingPackages = team.pendingPackages.map((p) => (p.id === packageId ? { ...p, approved: true } : p));
  return { ...team, warehouse, pendingPackages };
}

/** Checked once per race for the player: any package already approved
 * and waiting on production installs itself the instant both parts are
 * ready in the warehouse — no need to come back and click anything a
 * second time. */
export function processApprovedPackages(team) {
  let current = team;
  (current.pendingPackages || []).filter((p) => p.approved).forEach((pkg) => {
    const part = AREA_TO_WAREHOUSE_PART[pkg.area];
    if ((current.warehouse?.[part]?.stock ?? 0) >= 2) current = installPendingPackage(current, pkg.id);
  });
  return current;
}

/**
 * AI teams don't get a review screen — they decide immediately: accept
 * a package whose net effect (gain minus a slightly risk-averse view of
 * the downside) is positive, queuing urgent production if the parts
 * aren't in stock yet rather than leaving it to linger forever; discard
 * anything that would do more harm than good.
 */
export function aiDecidePendingPackages(team, notifQueue, categoryKey, scale) {
  let current = team;
  (current.pendingPackages || []).slice().forEach((pkg) => {
    const netValue = pkg.gain - (pkg.downsideAmount || 0) * 1.15;
    if (netValue <= 0) {
      current = discardPendingPackage(current, pkg.id);
      return;
    }
    const part = AREA_TO_WAREHOUSE_PART[pkg.area];
    const stock = current.warehouse?.[part]?.stock ?? 0;
    if (stock < 2) {
      const needed = 2 - stock;
      let wh = current.warehouse;
      let budget = current.budget || 0;
      for (let i = 0; i < needed; i++) {
        const cost = warehouseCost(part, scale, true, current.factory?.level ?? 0);
        if (budget >= cost) { wh = urgentWarehouseProduction(wh, part); budget -= cost; }
      }
      current = { ...current, warehouse: wh, budget };
      return;
    }
    current = installPendingPackage(current, pkg.id);
  });
  return current;
}

/* AI R&D strategy: title contenders push development early, then pivot hard
   to research once the title looks safe; teams with no realistic chance
   gradually give up on this season and invest in next year instead; small
   teams without a shot at contention keep chasing short-term development. */
export function aiConsiderProject(team, ctx) {
  const { techBase } = ensureRD(team);
  const cap = computeTechCapacity(team, team.budget);
  const free = cap - usedCapacity(team);
  if (free < 8) return { ...team, techBase };
  if (Math.random() > 0.35) return { ...team, techBase }; // don't act every single race

  // Bug fixed (feature): a MotoGP satellite (customerTop/previous —
  // no factory seat at all, see data/motogpBikeTiers.js) used to
  // research exactly like any other team, quietly building up its own
  // hidden Base Tecnológica toward a next-season bike of its own —
  // except that team never actually gets its own bike next season,
  // its seat's spec is decided entirely by the manufacturer (factory's
  // own research, delivered 2 GP late) and, separately, by
  // reassignCustomerTopSeats at each season's close. That
  // investigación was real money and technical capacity spent on
  // something the satellite could never keep. ctx.isMotoGpSatellite
  // (computed by the caller — see utils/raceWeekend.js — to avoid a
  // circular import between this file and data/motogpBikeTiers.js)
  // forces "dev" every time for exactly these teams instead: their own
  // Desarrollo e Investigación becomes entirely about adapting the
  // spec they're given to their own riders THIS season, nothing more.
  const kind = ctx.isMotoGpSatellite ? "dev" : (() => {
    const contending = ctx.position <= Math.max(2, Math.ceil(ctx.totalTeams / 3));
    const secondHalf = ctx.roundIndex >= ctx.totalRounds / 2;
    let researchChance;
    if (contending && !secondHalf) researchChance = 0.15;
    else if (contending && secondHalf) researchChance = 0.7;
    else if (!contending && secondHalf) researchChance = 0.55;
    else researchChance = 0.25;
    return Math.random() < researchChance ? "research" : "dev";
  })();

  const areas = BIKE_AREA_KEYS
    .filter((a) => !(team.activeProjects || []).some((p) => p.area === a && p.kind === kind))
    .sort((a, b) => (kind === "dev" ? team.bike[a] - team.bike[b] : techBase[a] - techBase[b]));

  for (const area of areas) {
    const currentLevel = kind === "dev" ? team.bike[area] : techBase[area];
    const spec = projectSpec(area, currentLevel, kind, ctx.scale, team);
    if (spec.capacity <= free && spec.money <= (team.budget || 0) - aiSpendingReserve(team, ctx.scale, ctx.categoryKey)) {
      const started = startProjectOnTeam({ ...team, techBase }, area, kind, spec);
      return { ...started, budget: (team.budget || 0) - spec.money };
    }
  }
  return { ...team, techBase };
}

/* ======================================================================
   FACTORY & STAFF — single overall level each (0-99), upgraded by
   spending money and waiting several races, with escalating cost so
   reaching the top is a genuine long-term investment. Both are gated
   only by budget + time (NOT by the shared technical capacity, which
   stays exclusively a Desarrollo/Investigación resource).
   ====================================================================== */
function facilityUpgradeSpec(level, kind, scale) {
  const t = clamp(level, 0, 99) / 99;
  const difficulty = Math.pow(t, 2.1);
  const baseMoney = kind === "factory" ? 220000 : 170000;
  const money = Math.round(baseMoney * (1 + difficulty * 9) * (scale || 1));
  const gp = clamp(Math.round(3 + difficulty * 9), 3, 14);
  const gain = clamp(Math.round(9 * (1 - difficulty)) + 3, 4, 12);
  return { money, gp, gain };
}

export function factoryUpgradeSpec(team, scale) {
  const { factory } = ensureRD(team);
  return facilityUpgradeSpec(factory.level, "factory", scale);
}

export function staffUpgradeSpec(team, scale) {
  const { staff } = ensureRD(team);
  return facilityUpgradeSpec(staff.level, "staff", scale);
}

/* The reverse of an upgrade: a struggling team (typically a small
   Supersport or Moto3 privateer stuck in a losing points spiral) can
   sell off part of its infrastructure for a partial cash refund instead
   of running the budget into the ground with no way out. Deliberately
   NOT a clean inverse of the upgrade cost — real teams don't get a full
   refund for mothballing a wind tunnel or letting engineers go, so this
   pays back a fraction (REFUND_RATE) of what it would cost to rebuild
   that same block of levels from scratch, using the exact same
   non-linear curve as the upgrade itself so the numbers stay coherent
   at every level and category scale. `FLOOR` stops a team from
   downsizing itself to nothing — a skeleton crew still exists.
   Immediate, unlike an upgrade: there's no GP timer, since tearing
   things down doesn't take the season to arrange. Returns null if
   there's nothing meaningful left to reduce (already at/under FLOOR,
   or mid-upgrade — downsizing while a build is already underway would
   double-count the same levels). */
const FACILITY_DOWNGRADE_FLOOR = 15;
const FACILITY_DOWNGRADE_STEP = 8;
const FACILITY_DOWNGRADE_REFUND_RATE = 0.4;

function facilityDowngradeSpec(level, kind, scale) {
  if (level <= FACILITY_DOWNGRADE_FLOOR) return null;
  const step = Math.min(FACILITY_DOWNGRADE_STEP, level - FACILITY_DOWNGRADE_FLOOR);
  const newLevel = level - step;
  // What it would cost to build back up from newLevel is a reasonable
  // stand-in for "what this block of levels is worth" — same curve,
  // same category scale, just paid back at a loss.
  const equivalentBuildCost = facilityUpgradeSpec(newLevel, kind, scale).money;
  const refund = Math.round(equivalentBuildCost * FACILITY_DOWNGRADE_REFUND_RATE);
  return { step, newLevel, refund };
}

export function factoryDowngradeSpec(team, scale) {
  const { factory } = ensureRD(team);
  return facilityDowngradeSpec(factory.level, "factory", scale);
}

export function staffDowngradeSpec(team, scale) {
  const { staff } = ensureRD(team);
  return facilityDowngradeSpec(staff.level, "staff", scale);
}

export function canStartFacilityDowngrade(team, kind, scale) {
  const { factory, staff } = ensureRD(team);
  const facility = kind === "factory" ? factory : staff;
  if (facility.upgrading) return null; // don't tear down mid-build
  return facilityDowngradeSpec(facility.level, kind, scale);
}

export function applyFacilityDowngrade(team, kind, spec) {
  const { factory, staff } = ensureRD(team);
  return {
    ...team,
    factory: kind === "factory" ? { ...factory, level: spec.newLevel } : factory,
    staff: kind === "staff" ? { ...staff, level: spec.newLevel } : staff,
  };
}

export function canStartFacilityUpgrade(team, kind, budgetAvailable, scale) {
  const { factory, staff } = ensureRD(team);
  const facility = kind === "factory" ? factory : staff;
  if (facility.upgrading) return null;
  if (facility.level >= 99) return null;
  const spec = facilityUpgradeSpec(facility.level, kind, scale);
  if (spec.money > budgetAvailable) return null;
  return spec;
}

export function startFacilityUpgrade(team, kind, spec) {
  const { factory, staff } = ensureRD(team);
  const upgrading = { remaining: spec.gp, totalGp: spec.gp, gain: spec.gain };
  return {
    ...team,
    factory: kind === "factory" ? { ...factory, upgrading } : factory,
    staff: kind === "staff" ? { ...staff, upgrading } : staff,
  };
}

/* Ticks factory/staff upgrades down by one race, same cadence as R&D
   projects. Returns the updated team plus a list of {kind, gain,
   newLevel} for anything that just completed. */
export function advanceFacilityUpgrades(team) {
  const { factory, staff } = ensureRD(team);
  const arrivals = [];
  function tick(facility, kind) {
    if (!facility.upgrading) return facility;
    const rem = facility.upgrading.remaining - 1;
    if (rem > 0) return { ...facility, upgrading: { ...facility.upgrading, remaining: rem } };
    const newLevel = clamp(facility.level + facility.upgrading.gain, 0, 99);
    arrivals.push({ kind, gain: facility.upgrading.gain, newLevel });
    return { level: newLevel, upgrading: null };
  }
  const nextFactory = tick(factory, "factory");
  const nextStaff = tick(staff, "staff");
  return { team: { ...team, factory: nextFactory, staff: nextStaff }, arrivals };
}

/* AI investment in its own infrastructure: rare (this is a long-term,
   deliberate decision, not a weekly one) and always tops up whichever of
   Factory/Staff is currently behind the other, keeping AI teams
   reasonably balanced instead of maxing one stat arbitrarily. */
export function aiConsiderFacilityUpgrade(team, scale, categoryKey = null) {
  const { factory, staff } = ensureRD(team);
  const normalized = { ...team, factory, staff };
  // Solo con lo que sobra por encima de su reserva, y más a menudo cuanto
  // más le sobra: los equipos gastan lo que tienen, pero no lo que no
  const spare = (team.budget || 0) - aiSpendingReserve(team, scale, categoryKey);
  if (spare <= 0) return normalized;
  if (Math.random() > (spare > aiSpendingReserve(team, scale, categoryKey) ? 0.25 : 0.06)) return normalized;
  const kind = factory.level <= staff.level ? "factory" : "staff";
  const spec = canStartFacilityUpgrade(normalized, kind, normalized.budget, scale);
  if (!spec || spec.money > spare) return normalized;
  const started = startFacilityUpgrade(normalized, kind, spec);
  return { ...started, budget: (normalized.budget || 0) - spec.money };
}

/** The AI-side mirror of the player's own "reduce Fábrica/Staff" panel
 * buttons — without it, a struggling rival just sits at 0 budget every
 * race forever, with no way out, while the player has a real escape
 * valve. Deliberately only fires when the team is in genuine distress
 * (budget already at the floor this race, same signal the per-GP
 * economy uses to mean "costs outran income") rather than on the same
 * small constant roll as an upgrade — this isn't a proactive investment
 * choice, it's damage control, and it should only happen when there's
 * real damage to control. Picks whichever of Factory/Staff is currently
 * HIGHER to reduce (the opposite of the upgrade's pick), since that's
 * both the one with the most room left before the floor and the
 * biggest chunk of sunk cost to convert back into cash. No notification
 * is raised for this — a rival quietly downsizing its own facilities
 * isn't something the player can act on or needs to track, unlike a
 * sponsor leaving or a promotion, which do surface. */
export function aiConsiderFacilityDowngrade(team, scale, notifQueue, categoryKey) {
  const { factory, staff } = ensureRD(team);
  const normalized = { ...team, factory, staff };
  if ((normalized.budget || 0) > 0) return normalized; // not actually struggling this race
  if (Math.random() > 0.12) return normalized;
  const kind = factory.level >= staff.level ? "factory" : "staff";
  const spec = canStartFacilityDowngrade(normalized, kind, scale);
  if (!spec) return normalized;
  const downgraded = applyFacilityDowngrade(normalized, kind, spec);
  return { ...downgraded, budget: (normalized.budget || 0) + spec.refund };
}

/* ======================================================================
   PRESEASON TESTING — a completed research prototype (see
   advanceTeamProjects above) isn't trusted on the strength of the lab
   number alone. At preseason testing (Sepang, Jerez, Tailandia — real
   test venues), the team gets a NOISY reading of the true gain, not the
   real number itself. A team with strong Staff+Fábrica reads it close
   to the truth; a small team can be genuinely fooled either way — a
   good prototype can test poorly, a mediocre one can test well. The
   decision to keep it or bin it is made on that noisy reading, exactly
   like a real preseason.
   ====================================================================== */

/** Perceived gain for one prototype test: the true gain plus noise whose
 * size shrinks with Staff+Factory quality. Never negative — a bad test
 * reads as "barely anything", not literally worse than nothing. */
export function testPrototype(prototype, team) {
  const { factory, staff } = ensureRD(team);
  const infra = (factory.level + staff.level) / 2;
  const noiseMagnitude = clamp(6 - infra * 0.045, 1, 6);
  const noise = (Math.random() * 2 - 1) * noiseMagnitude;
  return Math.max(0, Math.round(prototype.trueGain + noise));
}

/** Commits a prototype's REAL gain (not the perceived test reading) —
 * and its downside, if it has one — into the Base Tecnológica (so it's
 * never lost, and feeds next year's rollover too) AND directly onto the
 * current bike, since preseason testing happens after this year's bike
 * is already set: an accepted prototype is the team literally fitting
 * the tested part before GP1. Removes it from the pending list either
 * way. */
/** Commits a prototype's REAL gain (not the perceived test reading) —
 * and its downside, if it has one — into the Base Tecnológica in full
 * (so it's never lost, and feeds every future rollover exactly like any
 * other research). The CURRENT bike only gets a capped preview of that
 * gain, though — the same +4 ceiling rolloverBike normally uses for an
 * ordinary season-to-season improvement — so accepting a prototype
 * shows up meaningfully this season without shortcutting the smoothing
 * rolloverBike relies on every season after. Without this cap, a
 * prototype's full gain would hit the bike immediately AND get banked
 * permanently (pushing next season's rollover target up again too),
 * effectively applying the same gain twice and letting the bike
 * explode to its ceiling in a season or two on quite modest research.
 * Removes the prototype from the pending list either way. */
export function applyPrototype(team, prototypeId) {
  const proto = (team.pendingPrototypes || []).find((p) => p.id === prototypeId);
  if (!proto) return team;
  const { techBase } = ensureRD(team);
  const nextTechBase = { ...techBase, [proto.area]: clamp(techBase[proto.area] + proto.trueGain, 0, 99) };
  const immediateBikeGain = Math.min(proto.trueGain, 4);
  const nextBike = { ...team.bike, [proto.area]: clamp(team.bike[proto.area] + immediateBikeGain, 1, 99) };
  if (proto.downsideArea) {
    nextTechBase[proto.downsideArea] = clamp(nextTechBase[proto.downsideArea] - proto.downsideAmount, 0, 99);
    nextBike[proto.downsideArea] = clamp(nextBike[proto.downsideArea] - proto.downsideAmount, 1, 99);
  }
  return { ...team, techBase: nextTechBase, bike: nextBike, pendingPrototypes: team.pendingPrototypes.filter((p) => p.id !== prototypeId) };
}

/** Discards a prototype with no effect on the bike at all — the
 * research money/time already spent is a sunk cost either way. */
export function discardPrototype(team, prototypeId) {
  return { ...team, pendingPrototypes: (team.pendingPrototypes || []).filter((p) => p.id !== prototypeId) };
}

/**
 * AI resolves every one of its own pending prototypes in one pass,
 * testing each one (getting the same kind of noisy reading a human
 * would) and keeping it only if that reading looks worthwhile — so an
 * AI team can end up keeping a dud or binning a gem, exactly like a
 * player relying on an imperfect test.
 */
export function aiResolvePrototypes(team) {
  let current = team;
  (current.pendingPrototypes || []).slice().forEach((proto) => {
    const perceivedGain = testPrototype(proto, current);
    const netValue = perceivedGain - (proto.downsideAmount || 0) * 1.15;
    current = netValue > 0 ? applyPrototype(current, proto.id) : discardPrototype(current, proto.id);
  });
  return current;
}

/**
 * A rider's own gut feeling about a prototype after riding it — an
 * independent noisy read on the SAME true value (gain minus downside),
 * but based on the rider's own mental/adaptabilidad rather than the
 * team's Staff/Fábrica. A sharp, adaptable rider reads it more
 * accurately; either can spot something the official test missed, or
 * misjudge something the test got right. Returns a tone ("favorable" |
 * "neutral" | "desfavorable") the UI turns into a quote.
 */
export function riderPrototypeOpinion(rider, prototype) {
  const sharpness = clamp(((rider.mental ?? 60) + (rider.adaptabilidad ?? 60)) / 2, 0, 99);
  const noiseMagnitude = clamp(6 - sharpness * 0.045, 1, 6);
  const noise = (Math.random() * 2 - 1) * noiseMagnitude;
  const netFeel = prototype.trueGain - (prototype.downsideAmount || 0) + noise;
  if (netFeel >= 2) return "favorable";
  if (netFeel <= -2) return "desfavorable";
  return "neutral";
}

/* ======================================================================
   NEW SEASON — the bike is rebuilt from the hidden Base Tecnológica plus
   Factory/Staff quality and a small random variation (±1). The old
   "55% current bike + 45% research" formula is gone entirely. Evolution
   is smoothed so a team never swings wildly in one season: normally
   -3 to +4 per area, with bigger jumps only when the Base Tecnológica has
   pulled far enough ahead to justify it (i.e. an extraordinary season of
   research). */
export function rolloverBike(team, categoryKey, devScaleOverride) {
  const { techBase, factory, staff } = ensureRD(team);
  const researchInvested = team.researchSpendThisSeason || 0;
  // WorldWCR is a genuine single-make series (identical Yamaha R7 for
  // everyone) — every team starts at exactly the same bike average by
  // design (see data/teamsWorldWCR.js), and development needs to stay
  // that way in spirit: a small, real edge for good management is fine,
  // a MotoGP-sized 20-30 point gap opening up between the best- and
  // worst-run team over a few seasons is not, since the whole point of
  // the category is that the rider decides races, not the machinery.
  // Dampening how far the bike is allowed to MOVE toward its new,
  // freshly-computed value (not the value itself) to 20% of normal
  // keeps that same spirit intact indefinitely.
  // A MotoGP customerTop/previous-tier team runs at devScale 0 (see
  // data/motogpBikeTiers.js's own motoGpDevScaleFor) — its bike is
  // meant to move only through installing (or declining) the
  // manufacturer's own delayed packages, never through this seasonal
  // formula at all, so it stays completely frozen here regardless of
  // what the formula below would otherwise produce.
  const devScale = devScaleOverride ?? (categoryKey === "worldwcr" ? 0.2 : 1);

  // Bug fixed (feature): the old formula chased a "target" built from
  // techBase + a factory/staff bonus — and since factory/staff only
  // ever climb over a save's lifetime (there's no real reason for the
  // AI to downgrade either), that target crept upward every season
  // until it pinned itself at the hard ceiling of 99. Once bike and
  // target both sat at 99, the only thing that could ever pull an area
  // back DOWN (rawDelta going negative) could never fire again — which
  // is exactly how every AI-run team's bike quietly converged on 99
  // over enough seasons, with no real spread left across the grid.
  //
  // Replaced with three explicit, transparent ingredients instead,
  // each contributing a fixed share of next season's value:
  //   - 60% BASE — last season's own value. The bike doesn't reset or
  //     chase anything; most of what you had carries straight over,
  //     so there's real inertia and no wild swings from one season to
  //     the next.
  //   - 40% RESEARCH — this season's own research quality: a +55
  //     floor (every category's weakest bike is still a serious,
  //     competitive machine — see this file's own comment right above
  //     this loop), plus Factory level (15%, real infrastructure
  //     ceiling), Staff level (10%, the people actually running the
  //     campaign), and how much was genuinely invested in THIS area
  //     relative to what a full campaign costs (20%, the one part
  //     actually in the player's or AI's hands every season). A team
  //     with strong facilities that also spends well scores near the
  //     top of the range; a team with weak facilities or that skips
  //     investment still lands in the low-to-mid 60s rather than
  //     falling out of the competitive picture — bikes are only ever
  //     compared within their own category anyway, never across
  //     categories, so there's no realistic "barely functional"
  //     machine to model.
  //   - RISK — a flat ±8 random swing, added on top of the weighted
  //     base+research figure rather than folded into either share, so
  //     it can genuinely help or hurt ANY team regardless of how well
  //     run they are — the "something worked out on track, or it
  //     didn't" element the whole system was missing.
  // This is a genuine weighted average (60%+40%=100% before risk), which
  // is what actually stops the runaway convergence: research quality
  // itself lives in a realistic ~25-95 range rather than an
  // ever-climbing target, so a team's bike settles into an equilibrium
  // around what its OWN infrastructure and investment can really
  // sustain — elite, fully-funded factories genuinely cluster near 90+
  // most seasons, honest mid-table efforts settle in the 50s-70s, and a
  // team with weak facilities or inconsistent investment can keep
  // drifting down into the 20s-30s — verified directly by simulating
  // 15-season runs for elite/mid/weak profiles before this went in.
  // Bug fixed: bike averages are only ever meaningful WITHIN a
  // category — a MotoGP bike never races a Moto3 one, so "how good is
  // this bike" really means "how good is it relative to the rest of
  // its own grid", and every real grid's worst machine is still a
  // serious, competitive prototype, not a barely-functional one. The
  // weights below used to let researchScore (and therefore a team's
  // long-run equilibrium) drift down into the 20s-30s for a
  // consistently under-invested team — unrealistically low for ANY
  // category. A flat +55 floor now anchors researchScore to roughly
  // a 60-99 range across the whole formula: even a team with weak
  // Factory/Staff and little investment settles somewhere in the low-
  // to-mid 60s rather than falling out of the competitive picture
  // entirely, while a fully-invested elite factory can still reach
  // the high 90s the same way as before.
  const newBike = {};
  BIKE_AREA_KEYS.forEach((k) => {
    const investmentRatio = clamp(researchInvested / (AREA_BASE[k].money * 3), 0, 1);
    const researchScore = 55 + factory.level * 0.15 + staff.level * 0.10 + investmentRatio * 20;
    const risk = randInt(-8, 8);
    const rawNewValue = clamp(team.bike[k] * 0.6 + researchScore * 0.4 + risk, 1, 99);
    // devScale blends toward this season's freshly-computed value
    // rather than reaching it outright — devScale=1 (a normal factory
    // team) arrives at rawNewValue exactly; devScale=0 (a MotoGP
    // satellite) doesn't move at all; WorldWCR's 0.2 nudges gently
    // toward it without ever opening a big gap.
    const delta = (rawNewValue - team.bike[k]) * devScale;
    newBike[k] = Math.round(clamp(team.bike[k] + delta, 1, 99));
  });
  return {
    ...team,
    bike: newBike,
    techBase,
    factory,
    staff,
    activeProjects: [],
    researchSpendThisSeason: 0,
  };
}
