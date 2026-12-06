/**
 * PERSONAL TÉCNICO — personas con nombre, edad, atributos, sueldo y
 * contrato. Cada equipo tiene:
 *   - 1 director técnico ("td"): dirige toda la I+D.
 *   - 4 jefes de área ("motor", "chasis", "aero", "electronica"; el de
 *     electrónica lleva también los frenos): mandan en el desarrollo de
 *     su área.
 *   - 1 jefe de mecánicos por piloto ("crew", con `slot` 0/1 = posición
 *     del piloto en team.riders): reglajes, estrategia y trato con el
 *     piloto.
 *   - 1 director deportivo ("dd") y hasta 4 ojeadores ("scout", con
 *     `slot` 0-3 y una región en la que se especializan): la dirección
 *     deportiva (ver utils/scouting.js).
 * El nivel de Staff del equipo (0-99) ya no se compra: sale de estas
 * personas (ver staffLevelOf). Un puesto vacío lo cubre un interino.
 *
 * Se fichan, se renuevan y se despiden; los rivales intentan llevarse a
 * los tuyos (te avisan y puedes igualar la oferta o dejarlos ir).
 */
import { managerStaffAskFactor, repStaffAskFactor } from "./managerProfile.js";
import { BIKE_AREA_KEYS } from "../data/bikeAreas.js";
import { CATEGORY_DATA } from "../data/categories.js";
import { pickRookieNat, ROOKIE_NAME_POOLS } from "../data/rookieNames.js";
import { REAL_CREW_CHIEFS, REAL_SPORTING_DIRECTORS, REAL_TECH_DIRECTORS } from "../data/staffRealNames.js";
import { REGEN_FACE_REGION_BY_NAT } from "../data/regenFaceRegions.js";
import { clamp, pick, randInt } from "./random.js";
import { tx } from "../i18n/index.js";
import { rosterSize } from "./riders.js";

/** Un jefe de mecánicos por plaza de piloto (2, o las plazas reales del
 * equipo: 1 a 3 en Moto3 Junior y algunos de WorldSBK/WSSP/WCR). */
export function crewSlotsOf(team) {
  return Array.from({ length: rosterSize(team) }, (_, i) => i);
}

export const STAFF_ROLES = ["td", "motor", "chasis", "aero", "electronica", "crew", "dd", "scout"];
export const AREA_CHIEF_ROLES = ["motor", "chasis", "aero", "electronica"];
/** Puestos de la dirección técnica (el nivel de Staff) y de la deportiva. */
export const TECH_STAFF_ROLES = ["td", "motor", "chasis", "aero", "electronica", "crew"];
export const SPORTING_STAFF_ROLES = ["dd", "scout"];
const TECH_ATTRS = ["conocimiento", "innovacion", "gestion"];
const CREW_ATTRS = ["reglajes", "estrategia", "comunicacion"];
const DD_ATTRS = ["ojeo", "contactos", "negociacion"];
const SCOUT_ATTRS = ["ojeo", "rapidez", "lectura"];
export const INTERIM_RATING = 35;
export const MAX_SCOUTS = 4;

export function attrsForRole(role) {
  if (role === "crew") return CREW_ATTRS;
  if (role === "dd") return DD_ATTRS;
  if (role === "scout") return SCOUT_ATTRS;
  return TECH_ATTRS;
}

/** Puestos con varias plazas (slot): jefes de mecánicos y ojeadores. */
function isSlotted(role) {
  return role === "crew" || role === "scout";
}

/** Grupo de mercado: solo se ficha para un puesto a gente de su grupo. */
export function roleGroup(role) {
  if (role === "crew" || role === "dd" || role === "scout") return role;
  return "tech";
}

/* Regiones de ojeo: cada ojeador conoce a fondo una, y sus informes de
   pilotos de allí salen antes y más afinados. */
export const SCOUT_REGIONS = ["iberia", "italia", "europa", "asia", "america"];
const SCOUT_REGION_BY_NAT = {
  "🇪🇸": "iberia", "🇵🇹": "iberia", "🇦🇩": "iberia",
  "🇮🇹": "italia", "🇸🇲": "italia",
  "🇯🇵": "asia", "🇮🇩": "asia", "🇲🇾": "asia", "🇹🇭": "asia", "🇦🇺": "asia", "🇳🇿": "asia", "🇵🇭": "asia", "🇮🇳": "asia", "🇨🇳": "asia", "🇻🇳": "asia",
  "🇺🇸": "america", "🇧🇷": "america", "🇦🇷": "america", "🇨🇴": "america", "🇲🇽": "america", "🇨🇦": "america", "🇨🇱": "america", "🇻🇪": "america",
};
const SCOUT_NATS = {
  iberia: ["🇪🇸", "🇪🇸", "🇪🇸", "🇵🇹"],
  italia: ["🇮🇹"],
  europa: ["🇫🇷", "🇬🇧", "🇩🇪", "🇳🇱", "🇦🇹", "🇨🇿", "🇫🇮"],
  asia: ["🇯🇵", "🇯🇵", "🇦🇺", "🇹🇭", "🇮🇩", "🇲🇾"],
  america: ["🇺🇸", "🇧🇷", "🇦🇷"],
};

export function scoutRegionOfNat(nat) {
  return SCOUT_REGION_BY_NAT[nat] || "europa";
}

export function scoutRegionLabel(region) {
  return {
    iberia: tx("España y Portugal"),
    italia: tx("Italia"),
    europa: tx("Resto de Europa"),
    asia: tx("Asia y Oceanía"),
    america: tx("América"),
  }[region] || region;
}

function pickScoutRegion() {
  const r = Math.random();
  return r < 0.3 ? "iberia" : r < 0.55 ? "italia" : r < 0.75 ? "europa" : r < 0.9 ? "asia" : "america";
}

export function roleLabel(role) {
  return {
    td: tx("Director técnico"),
    motor: tx("Jefe de motor"),
    chasis: tx("Jefe de chasis"),
    aero: tx("Jefe de aerodinámica"),
    electronica: tx("Jefe de electrónica y frenos"),
    crew: tx("Jefe de mecánicos"),
    dd: tx("Director deportivo"),
    scout: tx("Ojeador"),
  }[role] || role;
}

export function attrLabel(key) {
  return {
    conocimiento: tx("Conocimiento"),
    innovacion: tx("Innovación"),
    gestion: tx("Gestión"),
    reglajes: tx("Reglajes"),
    estrategia: tx("Estrategia"),
    comunicacion: tx("Comunicación"),
    ojeo: tx("Ojo para el talento"),
    contactos: tx("Red de contactos"),
    negociacion: tx("Negociación"),
    rapidez: tx("Rapidez"),
    lectura: tx("Lectura del piloto"),
  }[key] || key;
}

export function staffOverall(member) {
  if (!member) return INTERIM_RATING;
  const keys = attrsForRole(member.role);
  return Math.round(keys.reduce((s, k) => s + (member.attrs?.[k] ?? INTERIM_RATING), 0) / keys.length);
}

/* ---------------------------------------------------------------------
   Sueldos. `baseStaffSalary` es lo que vale la persona en MotoGP; en
   otras categorías se escala igual que los sueldos de los pilotos.
   --------------------------------------------------------------------- */
const ROLE_SALARY_K = { td: 700000, motor: 300000, chasis: 300000, aero: 300000, electronica: 300000, crew: 240000, dd: 300000, scout: 80000 };

export function baseStaffSalary(member) {
  const ov = staffOverall(member);
  const ageFactor = member.age >= 62 ? 0.85 : member.age <= 32 ? 0.9 : 1;
  return Math.round(Math.pow(ov / 100, 3) * (ROLE_SALARY_K[member.role] || 300000) * ageFactor);
}

export function staffSalaryFor(member, scale) {
  return Math.max(6000, Math.round(baseStaffSalary(member) * (scale || 1) / 1000) * 1000);
}

/* ---------------------------------------------------------------------
   Generación
   --------------------------------------------------------------------- */
const FAMOUS_SURNAMES = new Set(["Márquez", "Rossi", "Bagnaia", "Bastianini", "Morbidelli", "Bezzecchi", "Marini", "Quartararo", "Zarco", "Espargaró", "Rins", "Bautista", "Stoner", "Lowes", "Vickers", "Crutchlow", "Redding", "Dixon", "Mackenzie", "Nakagami", "Ogura", "Pirro", "Vietti", "Foggia", "Antonelli", "Migno", "Fenati", "Canepa", "Danilo", "Baz", "Nagashima", "Aoki", "Okubo", "Halliday", "Roulstone", "Torres", "Ferrari", "Fernandez"]);

let idSeq = 0;
function newStaffId() {
  idSeq += 1;
  return `stf-${Date.now().toString(36)}-${idSeq.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

function pickStaffName(nat) {
  const pool = ROOKIE_NAME_POOLS[nat] || ROOKIE_NAME_POOLS["🇮🇹"];
  const lasts = pool.lasts.filter((l) => !FAMOUS_SURNAMES.has(l));
  return `${pick(pool.firsts)} ${pick(lasts.length ? lasts : pool.lasts)}`;
}

// Las marcas japonesas y europeas tiran de ingenieros de casa
const MANUFACTURER_NATS = { Honda: "🇯🇵", Yamaha: "🇯🇵", Kawasaki: "🇯🇵", Suzuki: "🇯🇵", Ducati: "🇮🇹", Aprilia: "🇮🇹", KTM: "🇦🇹", BMW: "🇩🇪", Triumph: "🇬🇧", MV: "🇮🇹" };
function pickStaffNat(team) {
  const home = MANUFACTURER_NATS[team?.manufacturer];
  if (home && ROOKIE_NAME_POOLS[home] && Math.random() < 0.45) return home;
  const r = Math.random();
  if (r < 0.32) return "🇮🇹";
  if (r < 0.52) return "🇪🇸";
  return pickRookieNat();
}

const TIER_BASE = { "Fábrica": 72, "Puntero": 66, "Satélite": 61, "Independiente": 54 };
const CATEGORY_ADJ = { motogp: 4, superbikes: 1, moto2: 0, supersport: -3, moto3: -2, sportbike: -6, worldwcr: -8, moto3junior: -8, moto2ech: -7, moto4ec: -10, r3cup: -10, stockech: -8 };

function rollAttrs(role, base, spread = 9) {
  const out = {};
  attrsForRole(role).forEach((k) => { out[k] = clamp(base + randInt(-spread, spread), 25, 97); });
  return out;
}

function ageForRole(role) {
  if (role === "td" || role === "dd") return randInt(42, 62);
  return randInt(31, 58);
}

function makeMember({ role, slot = null, base, team, real = null, nat = null, region = null }) {
  const scoutRegion = role === "scout" ? (region || pickScoutRegion()) : null;
  const memberNat = real?.nat || nat || (scoutRegion ? pick(SCOUT_NATS[scoutRegion]) : pickStaffNat(team));
  const attrs = real?.attrs ? { ...real.attrs } : rollAttrs(role, base + (real?.boost || 0) + (role === "td" || role === "dd" ? 2 : 0));
  const member = {
    id: newStaffId(),
    role,
    slot,
    name: real?.name || pickStaffName(memberNat),
    nat: memberNat,
    age: real?.age || ageForRole(role),
    attrs,
    loyalty: randInt(25, 90),
    real: !!real,
    contractYears: randInt(1, 3),
  };
  if (scoutRegion) member.region = scoutRegion;
  return member;
}

/** Cuántos ojeadores tiene un equipo de la IA: más cuanto más grande es. */
export function scoutTarget(team, categoryKey) {
  const byTier = { "Fábrica": 3, "Puntero": 3, "Satélite": 2, "Independiente": 1 }[team?.tier] ?? 2;
  const small = categoryKey === "sportbike" || categoryKey === "worldwcr" || categoryKey === "moto3junior" || categoryKey === "moto2ech" || categoryKey === "moto4ec" || categoryKey === "r3cup" || categoryKey === "stockech";
  return clamp(byTier - (small ? 1 : 0), 1, MAX_SCOUTS);
}

/** Dirección deportiva de un equipo nuevo: director (real donde lo hay)
 * y sus ojeadores, cada uno de una región distinta mientras se pueda.
 * `baseOverride`: calidad de partida (migración desde el nivel antiguo). */
export function generateSportingStaff(team, categoryKey, { baseOverride = null, scouts = null } = {}) {
  const scale = CATEGORY_DATA[categoryKey]?.scale ?? 1;
  const base = baseOverride ?? ((TIER_BASE[team.tier] ?? 58) + (CATEGORY_ADJ[categoryKey] ?? 0));
  const realDd = REAL_SPORTING_DIRECTORS[categoryKey]?.[team.name] || null;
  const members = [makeMember({ role: "dd", base, team, real: realDd })];
  const count = scouts ?? scoutTarget(team, categoryKey);
  const regions = [...SCOUT_REGIONS].sort(() => Math.random() - 0.5);
  // La región de la casa primero (los españoles e italianos son mayoría)
  const home = ["iberia", "italia"][randInt(0, 1)];
  const ordered = [home, ...regions.filter((r) => r !== home)];
  for (let i = 0; i < count; i++) members.push(makeMember({ role: "scout", slot: i, base: base - 3, team, region: ordered[i % ordered.length] }));
  return members.map((m) => ({ ...m, salary: staffSalaryFor(m, scale) }));
}

/** El personal completo de un equipo recién creado (o de una partida
 * guardada antes de que existiera). Pone nombres reales donde los hay. */
export function generateTeamStaff(team, categoryKey) {
  const scale = CATEGORY_DATA[categoryKey]?.scale ?? 1;
  const base = (TIER_BASE[team.tier] ?? 58) + (CATEGORY_ADJ[categoryKey] ?? 0);
  const members = [];
  const realTd = REAL_TECH_DIRECTORS[categoryKey]?.[team.name] || null;
  members.push(makeMember({ role: "td", base, team, real: realTd }));
  AREA_CHIEF_ROLES.forEach((role) => members.push(makeMember({ role, base, team })));
  const seats = rosterSize(team);
  (team.riders || []).slice(0, seats).forEach((r, i) => {
    const real = REAL_CREW_CHIEFS[r.name] || null;
    members.push({ ...makeMember({ role: "crew", slot: i, base, team, real }), riderId: r.id });
  });
  if ((team.riders || []).length < seats) {
    for (let i = (team.riders || []).length; i < seats; i++) members.push(makeMember({ role: "crew", slot: i, base, team }));
  }
  return [...members.map((m) => ({ ...m, salary: staffSalaryFor(m, scale) })), ...generateSportingStaff(team, categoryKey)];
}

/** Bolsa de personal libre: gente de todos los niveles, más joven y
 * barata en la parte baja. */
export function generateStaffPoolMember(quality = null) {
  const role = pick(["td", "motor", "chasis", "aero", "electronica", "crew", "crew", "motor", "aero", "dd", "scout", "scout", "scout"]);
  const base = quality ?? randInt(40, 78);
  const m = makeMember({ role, slot: null, base, team: null });
  return { ...m, age: role === "td" || role === "dd" ? randInt(38, 64) : randInt(27, 60), contractYears: 0 };
}

/** La bolsa de una partida anterior a la dirección deportiva no tiene
 * directores deportivos ni ojeadores: se le añaden. */
export function ensurePoolHasSportingStaff(pool) {
  const list = pool || [];
  if (list.some((m) => m.role === "dd" || m.role === "scout")) return list;
  const extra = [];
  for (let i = 0; i < 8; i++) extra.push({ ...makeMember({ role: "dd", base: randInt(40, 78), team: null }), contractYears: 0 });
  for (let i = 0; i < 16; i++) extra.push({ ...makeMember({ role: "scout", base: randInt(40, 78), team: null }), contractYears: 0, slot: null });
  return [...list, ...extra];
}

export function topUpStaffPool(pool, target = 90) {
  const out = [...(pool || [])];
  while (out.length < target) out.push(generateStaffPoolMember());
  return out;
}

/* ---------------------------------------------------------------------
   Lectura: quién ocupa cada puesto y nivel de Staff
   --------------------------------------------------------------------- */
export function staffMembersOf(team) {
  return team?.staffMembers || [];
}

export function memberInRole(team, role, slot = null) {
  return staffMembersOf(team).find((m) => m.role === role && (!isSlotted(role) || m.slot === slot)) || null;
}

/** Ojeadores del equipo, por su plaza. */
export function scoutsOf(team) {
  return staffMembersOf(team).filter((m) => m.role === "scout").sort((a, b) => (a.slot ?? 9) - (b.slot ?? 9));
}

/** Primera plaza de ojeador libre (o null si están las 4 ocupadas). */
export function freeScoutSlot(team) {
  const used = new Set(scoutsOf(team).map((m) => m.slot));
  for (let i = 0; i < MAX_SCOUTS; i++) if (!used.has(i)) return i;
  return null;
}

/** El jefe de área que manda en un área de la moto (los frenos los
 * lleva el de electrónica). */
export function areaChiefRole(area) {
  return area === "freno" ? "electronica" : area;
}

/** El jefe de mecánicos de un piloto: el que trabaja con él (riderId);
 * si no hay ninguno asignado, el del puesto que ocupa en el equipo. */
export function crewChiefForRider(team, riderId) {
  const own = staffMembersOf(team).find((m) => m.role === "crew" && m.riderId === riderId);
  if (own) return own;
  const idx = (team?.riders || []).findIndex((r) => r.id === riderId);
  if (idx < 0) return null;
  return memberInRole(team, "crew", idx);
}

/** Cada jefe de mecánicos sigue a SU piloto aunque cambie el orden de la
 * plantilla; si su piloto ya no está, pasa al piloto que se quede sin
 * jefe de mecánicos. El slot (0/1) se alinea con la posición del piloto. */
export function syncCrewToRiders(team) {
  if (!Array.isArray(team?.staffMembers)) return team;
  const riders = (team.riders || []).slice(0, rosterSize(team));
  const crews = team.staffMembers.filter((m) => m.role === "crew");
  const others = team.staffMembers.filter((m) => m.role !== "crew");
  const used = new Set();
  const assigned = [];
  riders.forEach((r, i) => {
    const c = crews.find((x) => !used.has(x.id) && x.riderId === r.id);
    if (c) { used.add(c.id); assigned.push({ ...c, slot: i, riderId: r.id }); }
  });
  const freeSlots = crewSlotsOf(team).filter((i) => !assigned.some((c) => c.slot === i));
  crews.filter((c) => !used.has(c.id)).sort((a, b) => (a.slot ?? 9) - (b.slot ?? 9)).forEach((c) => {
    const i = freeSlots.shift();
    if (i == null) return;
    assigned.push({ ...c, slot: i, riderId: riders[i]?.id ?? null });
  });
  return { ...team, staffMembers: [...others, ...assigned] };
}

const LEVEL_WEIGHTS = { td: 0.3, motor: 0.125, chasis: 0.125, aero: 0.125, electronica: 0.125, crew: 0.1 };

/** Nivel de Staff 0-99: media ponderada de las personas que lo forman
 * (los puestos vacíos cuentan como un interino flojo). */
export function staffLevelOf(team) {
  let sum = 0;
  ["td", ...AREA_CHIEF_ROLES].forEach((role) => { sum += staffOverall(memberInRole(team, role)) * LEVEL_WEIGHTS[role]; });
  // (el peso total de los jefes de mecánicos es el mismo tenga el equipo
  // 1, 2 o 3 pilotos)
  const crewSlots = crewSlotsOf(team);
  crewSlots.forEach((slot) => { sum += staffOverall(memberInRole(team, "crew", slot)) * LEVEL_WEIGHTS.crew * (2 / crewSlots.length); });
  return clamp(Math.round(sum), 1, 99);
}

function attr(member, key) {
  return member?.attrs?.[key] ?? INTERIM_RATING;
}

/** Qué aporta el personal a un proyecto de I+D en un área: calidad de lo
 * que sale (innovación y conocimiento del jefe de área, más el
 * conocimiento del director técnico), rapidez (gestión de ambos) y
 * fiabilidad (conocimiento del jefe, gestión del director). Para un
 * equipo sin personal todavía, todo sale del nivel de Staff antiguo. */
export function rdStaffFactors(team, area) {
  if (!team?.staffMembers) {
    const lvl = team?.staff?.level ?? 40;
    return { quality: lvl, speed: lvl, safety: lvl };
  }
  const chief = memberInRole(team, areaChiefRole(area));
  const td = memberInRole(team, "td");
  return {
    quality: attr(chief, "innovacion") * 0.45 + attr(chief, "conocimiento") * 0.3 + attr(td, "conocimiento") * 0.25,
    speed: attr(chief, "gestion") * 0.5 + attr(td, "gestion") * 0.5,
    safety: attr(chief, "conocimiento") * 0.6 + attr(td, "gestion") * 0.4,
  };
}

/** Ritmo que aporta el jefe de mecánicos de un piloto (en puntos del
 * mismo orden que la moto×0,35): reglajes sobre todo, estrategia un
 * poco, y más estrategia en mojado. */
export function crewPaceMod(member, isWet = false) {
  if (!member) return (INTERIM_RATING - 60) * 0.045;
  const set = attr(member, "reglajes");
  const strat = attr(member, "estrategia");
  return (set - 60) * 0.035 + (strat - 60) * (isWet ? 0.03 : 0.012);
}

/** Cómo afecta el trato del jefe de mecánicos a la moral (−0,08..+0,08
 * de señal, sobre la escala −1..1 de riderMorale). */
export function crewMoraleSignal(member) {
  return clamp((attr(member, "comunicacion") - 60) / 40, -1, 1) * 0.08;
}

/* ---------------------------------------------------------------------
   Costes
   --------------------------------------------------------------------- */
export function staffAnnualSalaries(team) {
  return staffMembersOf(team).reduce((s, m) => s + (m.salary || 0), 0);
}

export function staffGpSalaryCost(team, rounds) {
  return Math.round(staffAnnualSalaries(team) / (rounds || 22));
}

/* ---------------------------------------------------------------------
   Mercado
   --------------------------------------------------------------------- */
/** Lo que pide alguien por venir a tu equipo, en tu categoría. Un
 * proyecto con menos prestigio que el suyo tiene que pagar más; uno
 * mejor puede pagar algo menos. Si ya trabaja en otro equipo, pide
 * además una subida sobre lo que cobra (ajustado a tu categoría). */
export function staffAsk(member, { scale, teamPrestige = 80, currentTeamPrestige = null, currentScale = null }) {
  const base = staffSalaryFor(member, scale);
  const theirPrestige = currentTeamPrestige ?? 60;
  const projectAdj = clamp((theirPrestige - teamPrestige) / 100 * 0.6, -0.2, 0.35);
  let ask = base * (1 + projectAdj);
  if (member.salary && currentScale) {
    const currentInYourScale = member.salary * (scale / currentScale);
    ask = Math.max(ask, currentInYourScale * 1.15);
  }
  return Math.round(ask / 1000) * 1000;
}

/** Indemnización a su equipo por llevarte a alguien con contrato. */
export function staffReleaseFee(member) {
  if (!member.contractYears || !member.salary) return 0;
  return Math.round((member.salary * Math.min(member.contractYears, 2) * 0.5) / 1000) * 1000;
}

export function staffFireCost(member) {
  if (!member.salary) return 0;
  return Math.round(Math.max(member.salary * 0.25, member.salary * (member.contractYears || 0) * 0.5) / 1000) * 1000;
}

/** ¿Acepta? Con lo que pide o más, sí; hasta un 10 % por debajo, a
 * veces (más si es leal a quien le ofrece renovar); menos, no. */
export function staffAccepts(offer, ask, { renewal = false, loyalty = 50 } = {}) {
  if (offer >= ask) return true;
  if (offer < ask * 0.9) return false;
  const chance = 0.35 + (renewal ? (loyalty - 50) / 100 : 0);
  return Math.random() < clamp(chance, 0.1, 0.8);
}

/* ---------------------------------------------------------------------
   Movimientos sobre un equipo
   --------------------------------------------------------------------- */
export function withMemberRemoved(team, memberId) {
  return { ...team, staffMembers: staffMembersOf(team).filter((m) => m.id !== memberId) };
}

export function withMemberInRole(team, member, role, slot = null) {
  const others = staffMembersOf(team).filter((m) => !(m.role === role && (!isSlotted(role) || m.slot === slot)) && m.id !== member.id);
  const placed = { ...member, role, slot: isSlotted(role) ? slot : null, riderId: role === "crew" ? (team.riders?.[slot]?.id ?? null) : null };
  // Un ojeador que llega de otro puesto sin región se queda con la de su país
  if (role === "scout" && !placed.region) placed.region = scoutRegionOfNat(placed.nat);
  return { ...team, staffMembers: [...others, placed] };
}

/** La persona de un equipo con la que se compara a un candidato a ese
 * puesto (para los ojeadores, el más flojo; si le faltan, nadie). */
function comparableInRole(team, role, categoryKey = null) {
  if (role === "scout") {
    const scouts = scoutsOf(team);
    if (scouts.length < scoutTarget(team, categoryKey)) return null;
    return scouts.sort((a, b) => staffOverall(a) - staffOverall(b))[0] || null;
  }
  return memberInRole(team, role, role === "crew" ? 0 : null);
}

/** Plaza en la que un equipo coloca a un ojeador que ficha: una libre o
 * la del más flojo. */
function scoutSlotForIncoming(team) {
  const free = freeScoutSlot(team);
  if (free != null) return free;
  return scoutsOf(team).sort((a, b) => staffOverall(a) - staffOverall(b))[0]?.slot ?? 0;
}

/** Todos los equipos de la partida como lista plana {team, categoryKey}. */
export function allTeamsFlat({ playerTeam, rivalTeams, otherCategories, category }) {
  const out = [];
  if (playerTeam) out.push({ team: playerTeam, categoryKey: category, isPlayer: true });
  (rivalTeams || []).forEach((t) => out.push({ team: t, categoryKey: category, isPlayer: false }));
  Object.entries(otherCategories || {}).forEach(([key, cat]) => (cat.teams || []).forEach((t) => out.push({ team: t, categoryKey: key, isPlayer: false })));
  return out;
}

/* ---------------------------------------------------------------------
   IA
   --------------------------------------------------------------------- */
/** Un equipo de la IA cubre sus puestos vacíos con lo mejor que pueda
 * pagar de la bolsa. Devuelve { team, pool }. */
export function aiFillStaffVacancies(team, pool, categoryKey) {
  const scale = CATEGORY_DATA[categoryKey]?.scale ?? 1;
  let current = team;
  let nextPool = [...(pool || [])];
  const needs = [["td", null], ...AREA_CHIEF_ROLES.map((r) => [r, null]), ...crewSlotsOf(team).map((i) => ["crew", i]), ["dd", null]];
  const scoutsWanted = scoutTarget(team, categoryKey);
  const usedScoutSlots = new Set(scoutsOf(team).map((m) => m.slot));
  let missingScouts = Math.max(0, scoutsWanted - usedScoutSlots.size);
  for (let i = 0; i < MAX_SCOUTS && missingScouts > 0; i++) {
    if (!usedScoutSlots.has(i)) { needs.push(["scout", i]); missingScouts -= 1; }
  }
  const target = (TIER_BASE[team.tier] ?? 58) + (CATEGORY_ADJ[categoryKey] ?? 0);
  needs.forEach(([role, slot]) => {
    if (memberInRole(current, role, slot)) return;
    // Busca alguien del puesto (o de un puesto técnico parecido) que encaje con su nivel
    const candidates = nextPool
      .filter((m) => roleGroup(m.role) === roleGroup(role))
      .map((m) => ({ m, fit: -Math.abs(staffOverall(m) - target) + (m.role === role ? 6 : 0) }))
      .sort((a, b) => b.fit - a.fit);
    const pickOne = candidates[0]?.m;
    const hired = pickOne
      ? { ...pickOne, salary: staffSalaryFor(pickOne, scale), contractYears: randInt(1, 3) }
      : { ...makeMember({ role, slot, base: target - 4, team: current }), salary: 0 };
    if (pickOne) nextPool = nextPool.filter((m) => m.id !== pickOne.id);
    const withSalary = hired.salary ? hired : { ...hired, salary: staffSalaryFor(hired, scale) };
    current = withMemberInRole(current, withSalary, role, slot);
  });
  return { team: current, pool: nextPool };
}

/** Atractivo de un equipo para el personal técnico: prestigio y la
 * categoría en la que corre. */
export function teamAppeal(team) {
  return team?.prestige ?? 60;
}

/** Cada GP, alguno de los equipos rivales puede tentar a alguien de tu
 * personal. Devuelve una oferta (o null) con lo que le ofrecen; la
 * decisión es tuya (igualar o dejarle ir). */
export function rollStaffPoachOffer(playerTeam, playerCategoryKey, flatTeams, existingOffers = []) {
  const busy = new Set((existingOffers || []).map((o) => o.memberId));
  const candidates = staffMembersOf(playerTeam).filter((m) => !busy.has(m.id) && staffOverall(m) >= 58);
  if (!candidates.length || (existingOffers || []).length >= 2) return null;
  for (const m of candidates) {
    const ov = staffOverall(m);
    const chance = 0.006 + Math.max(0, ov - 65) * 0.0009 + (60 - (m.loyalty ?? 50)) * 0.0001;
    if (Math.random() > chance) continue;
    // Equipos con mejor proyecto y alguien peor en ese puesto
    const suitors = flatTeams.filter(({ team, isPlayer, categoryKey }) => {
      if (isPlayer) return false;
      if (teamAppeal(team) < teamAppeal(playerTeam) - 10) return false;
      const theirs = comparableInRole(team, m.role, categoryKey);
      return staffOverall(theirs) < ov - 3;
    });
    if (!suitors.length) continue;
    const suitor = pick(suitors);
    const theirScale = CATEGORY_DATA[suitor.categoryKey]?.scale ?? 1;
    const yourScale = CATEGORY_DATA[playerCategoryKey]?.scale ?? 1;
    // Lo que le ofrecen, traducido a tu escala para que la comparación sea justa
    const offeredInTheirScale = Math.max(staffSalaryFor(m, theirScale), (m.salary || 0) * (theirScale / yourScale)) * (1.2 + Math.random() * 0.35);
    const matchSalary = Math.round((offeredInTheirScale * (yourScale / theirScale)) / 1000) * 1000;
    return {
      id: `poach-${m.id}-${Date.now().toString(36)}`,
      memberId: m.id,
      teamId: suitor.team.id,
      teamName: suitor.team.name,
      categoryKey: suitor.categoryKey,
      salary: Math.round(offeredInTheirScale / 1000) * 1000,
      matchSalary: Math.max(matchSalary, (m.salary || 0) + 5000),
      years: randInt(2, 3),
      compensation: staffReleaseFee(m),
      appeal: teamAppeal(suitor.team),
    };
  }
  return null;
}

/* ---------------------------------------------------------------------
   Fin de temporada: edad, evolución, contratos, retiradas
   --------------------------------------------------------------------- */
function evolveAttrs(member) {
  const a = member.age;
  const [lo, hi] = a < 40 ? [0, 3] : a < 55 ? [-1, 2] : a < 62 ? [-2, 1] : [-3, 0];
  const attrs = {};
  attrsForRole(member.role).forEach((k) => { attrs[k] = clamp((member.attrs?.[k] ?? 50) + randInt(lo, hi), 20, 99); });
  return attrs;
}

function retires(member) {
  if (member.age >= 70) return true;
  if (member.age >= 63) return Math.random() < 0.12 + (member.age - 63) * 0.06;
  return false;
}

/** Envejece y evoluciona al personal de un equipo de la IA, renueva o
 * suelta a quien acaba contrato y repone vacantes. Devuelve { team,
 * pool, notes }. Para el jugador se usa evolvePlayerStaff. */
export function evolveAiTeamStaff(team, pool, categoryKey) {
  const scale = CATEGORY_DATA[categoryKey]?.scale ?? 1;
  let nextPool = [...(pool || [])];
  const kept = [];
  staffMembersOf(team).forEach((m0) => {
    const m = { ...m0, age: (m0.age || 45) + 1, attrs: evolveAttrs(m0) };
    if (retires(m)) return;
    const years = (m.contractYears || 0) - 1;
    if (years > 0) { kept.push({ ...m, contractYears: years }); return; }
    // Fin de contrato: casi siempre renueva; a veces cambia de aires
    if (Math.random() < 0.78) kept.push({ ...m, contractYears: randInt(1, 3), salary: staffSalaryFor(m, scale) });
    else nextPool.push({ ...m, contractYears: 0, salary: 0, slot: null });
  });
  const filled = aiFillStaffVacancies({ ...team, staffMembers: kept }, nextPool, categoryKey);
  return { team: filled.team, pool: filled.pool };
}

/** Lo mismo para tu equipo, pero sin decidir por ti: quien acaba
 * contrato y no has renovado se va a la bolsa, y te lo contamos. */
export function evolvePlayerStaff(team, pool) {
  let nextPool = [...(pool || [])];
  const kept = [];
  const notes = [];
  staffMembersOf(team).forEach((m0) => {
    const m = { ...m0, age: (m0.age || 45) + 1, attrs: evolveAttrs(m0) };
    if (retires(m)) { notes.push({ kind: "retired", member: m }); return; }
    const years = (m.contractYears || 0) - 1;
    if (years > 0) { kept.push({ ...m, contractYears: years }); return; }
    notes.push({ kind: "left", member: m });
    nextPool.push({ ...m, contractYears: 0, salary: 0, slot: null });
  });
  return { team: { ...team, staffMembers: kept }, pool: nextPool, notes };
}

/** Bolsa de personal libre: envejece, se retira y se repone con gente
 * nueva. */
export function evolveStaffPool(pool) {
  const aged = (pool || [])
    .map((m) => ({ ...m, age: (m.age || 45) + 1, attrs: evolveAttrs(m) }))
    .filter((m) => !retires(m));
  return topUpStaffPool(aged);
}

/** Los jefes de mecánicos siguen a su puesto: si cambian los pilotos,
 * el slot 0/1 se queda; solo se reparan huecos o slots duplicados. */
export function ensureTeamStaff(team, categoryKey) {
  if (!team) return team;
  // Solo si nunca ha tenido personal (partida anterior a esto): un equipo
  // que se ha quedado sin nadie no recibe una plantilla gratis
  if (!Array.isArray(team.staffMembers)) {
    return { ...team, sdVersion: 2, staffMembers: generateTeamStaff(team, categoryKey) };
  }
  return team;
}

/** Partida anterior a la dirección deportiva con personas: el equipo
 * recibe una vez su director deportivo y sus ojeadores, de una calidad
 * acorde al nivel de Director Deportivo que tenía (`oldLevel`, 0-99) y
 * tantos ojeadores como plazas de ojeo le daba ese nivel. */
export function ensureSportingStaff(team, categoryKey, oldLevel = null) {
  if (!team || !Array.isArray(team.staffMembers) || team.sdVersion >= 2) return team;
  const has = team.staffMembers.some((m) => m.role === "dd" || m.role === "scout");
  if (has) return { ...team, sdVersion: 2 };
  const base = oldLevel != null ? clamp(Math.round(38 + oldLevel * 0.5), 38, 88) : null;
  const scouts = oldLevel != null ? clamp(1 + Math.floor(oldLevel / 20), 1, MAX_SCOUTS) : null;
  const added = generateSportingStaff(team, categoryKey, { baseOverride: base, scouts });
  return { ...team, sdVersion: 2, staffMembers: [...team.staffMembers, ...added] };
}

export function allStaffAreas() {
  return BIKE_AREA_KEYS;
}

/* ---------------------------------------------------------------------
   Operaciones sobre la partida completa (el objeto `game` de App.jsx).
   El equipo del jugador tiene id "player" y corre en g.category; los
   rivales de su categoría están en g.rivalTeams; el resto, en
   g.otherCategories[clave].teams.
   --------------------------------------------------------------------- */
function logMoney(g, label, amount) {
  if (!amount) return g;
  return {
    ...g,
    budget: (g.budget || 0) + amount,
    economyLog: [...(g.economyLog || []).slice(-99), { round: g.round, seasonNumber: g.seasonNumber, label, amount }],
  };
}

export function findStaffAnywhere(g, memberId) {
  const inPool = (g.staffPool || []).find((m) => m.id === memberId);
  if (inPool) return { member: inPool, where: "pool" };
  for (const { team, categoryKey, isPlayer } of allTeamsFlat(g)) {
    const m = staffMembersOf(team).find((x) => x.id === memberId);
    if (m) return { member: m, where: isPlayer ? "player" : "team", team, categoryKey };
  }
  return null;
}

function updateTeam(g, teamId, categoryKey, fn) {
  if (teamId === "player" || teamId === g.playerTeam?.id) return { ...g, playerTeam: fn(g.playerTeam) };
  if (categoryKey === g.category) return { ...g, rivalTeams: (g.rivalTeams || []).map((t) => (t.id === teamId ? fn(t) : t)) };
  const cat = g.otherCategories?.[categoryKey];
  if (!cat) return g;
  return { ...g, otherCategories: { ...g.otherCategories, [categoryKey]: { ...cat, teams: cat.teams.map((t) => (t.id === teamId ? fn(t) : t)) } } };
}

/** Todo el personal fichable para un puesto: bolsa libre y el de otros
 * equipos, con lo que pide cada uno y lo que habría que pagar a su
 * equipo. Ordenado de mejor a peor. */
export function staffMarketFor(g, role) {
  const scale = CATEGORY_DATA[g.category]?.scale ?? 1;
  const yourPrestige = teamAppeal(g.playerTeam);
  const group = roleGroup(role);
  // Negociación del mánager: lo que te piden a ti
  const askF = managerStaffAskFactor(g.manager?.attrs) * (g.gameMode === "career" ? repStaffAskFactor(g.career?.reputation) : 1);
  const out = [];
  (g.staffPool || []).forEach((m) => {
    if (roleGroup(m.role) !== group) return;
    out.push({ member: m, team: null, categoryKey: null, ask: Math.round(staffAsk(m, { scale, teamPrestige: yourPrestige, currentTeamPrestige: 55 }) * askF), fee: 0 });
  });
  allTeamsFlat(g).forEach(({ team, categoryKey, isPlayer }) => {
    if (isPlayer) return;
    staffMembersOf(team).forEach((m) => {
      if (roleGroup(m.role) !== group) return;
      const currentScale = CATEGORY_DATA[categoryKey]?.scale ?? 1;
      out.push({ member: m, team, categoryKey, ask: Math.round(staffAsk(m, { scale, teamPrestige: yourPrestige, currentTeamPrestige: teamAppeal(team), currentScale }) * askF), fee: staffReleaseFee(m) });
    });
  });
  return out.sort((a, b) => staffOverall(b.member) - staffOverall(a.member) || (a.member.role === role ? -1 : 1));
}

/** Ficha a alguien para un puesto de tu equipo. Si el puesto estaba
 * ocupado, al anterior se le despide (con su indemnización). Si venía
 * de otro equipo, se paga su cláusula y ese equipo cubre la baja. */
export function hireStaffIntoPlayer(g, { memberId, role, slot = null, salary, years }) {
  const found = findStaffAnywhere(g, memberId);
  if (!found || found.where === "player") return { game: g, ok: false };
  const { member } = found;
  let next = g;
  if (found.where === "pool") {
    next = { ...next, staffPool: (next.staffPool || []).filter((m) => m.id !== memberId) };
  } else {
    const fee = staffReleaseFee(member);
    next = logMoney(next, tx("Cláusula de {0} ({1})", member.name, found.team.name), -fee);
    // Su equipo pierde a la persona y la sustituye con alguien de la bolsa
    let pool = next.staffPool || [];
    next = updateTeam(next, found.team.id, found.categoryKey, (t) => {
      const filled = aiFillStaffVacancies(withMemberRemoved(t, memberId), pool, found.categoryKey);
      pool = filled.pool;
      return filled.team;
    });
    next = { ...next, staffPool: pool };
  }
  const occupant = memberInRole(next.playerTeam, role, slot);
  if (occupant) {
    next = logMoney(next, tx("Despido de {0}", occupant.name), -staffFireCost(occupant));
    next = { ...next, staffPool: [...(next.staffPool || []), { ...occupant, contractYears: 0, salary: 0, slot: null }] };
  }
  const hired = { ...member, salary, contractYears: staffContractYears(years, g.round) };
  next = { ...next, playerTeam: withMemberInRole(next.playerTeam, hired, role, slot) };
  return { game: next, ok: true };
}

export function fireStaffFromPlayer(g, memberId) {
  const member = staffMembersOf(g.playerTeam).find((m) => m.id === memberId);
  if (!member) return g;
  let next = logMoney(g, tx("Despido de {0}", member.name), -staffFireCost(member));
  next = { ...next, playerTeam: withMemberRemoved(next.playerTeam, memberId), staffPool: [...(next.staffPool || []), { ...member, contractYears: 0, salary: 0, slot: null }] };
  return next;
}

/** Años de contrato que se guardan al firmar `years` temporadas: en
 * pretemporada (GP 0) cuenta la actual; empezada la temporada, son
 * `years` temporadas más aparte de lo que queda de esta. */
export function staffContractYears(years, round) {
  return years + ((round ?? 0) > 0 ? 1 : 0);
}

/** Última temporada de un contrato que tiene `contractYears`. */
export function staffContractEndSeason(contractYears, seasonNumber) {
  return (seasonNumber ?? 1) + Math.max(1, contractYears || 1) - 1;
}

export function renewPlayerStaff(g, memberId, salary, years) {
  const contractYears = staffContractYears(years, g.round);
  return { ...g, playerTeam: { ...g.playerTeam, staffMembers: staffMembersOf(g.playerTeam).map((m) => (m.id === memberId ? { ...m, salary, contractYears } : m)) } };
}

/** Respuesta a un rival que tienta a alguien de tu personal: igualar su
 * oferta (sube el sueldo y alarga el contrato) o dejarle ir (cobras su
 * cláusula y el puesto queda vacío hasta que fiches). */
/** Contraoferta "mejorada": un 15 % por encima de igualar. */
export function staffImprovedSalary(offer) {
  return Math.round((offer.matchSalary * 1.15) / 1000) * 1000;
}

/** Probabilidad de que se quede ante la oferta de un rival. Decide
 * siempre él: pesan su lealtad, cuál de los dos proyectos es mejor
 * (prestigio) y, si le haces contraoferta, cuánto pones sobre la mesa.
 * Sin contraoferta, lo normal es que se vaya. */
export function staffStayChance(member, offer, playerTeam, counterSalary = null) {
  const loyalty = member?.loyalty ?? 50;
  const appealDiff = teamAppeal(playerTeam) - (offer.appeal ?? teamAppeal(playerTeam));
  const c = counterSalary
    ? 0.5 + (loyalty - 50) * 0.005 + appealDiff * 0.004 + (counterSalary / offer.matchSalary - 1) * 1.5
    : 0.25 + (loyalty - 50) * 0.005 + appealDiff * 0.003;
  return clamp(c, 0.05, 0.92);
}

export function resolveStaffOffer(g, offerId, choice, counterSalary = null) {
  const offer = (g.staffOffers || []).find((o) => o.id === offerId);
  const rest = (g.staffOffers || []).filter((o) => o.id !== offerId);
  if (!offer) return { game: g, text: null };
  const member = staffMembersOf(g.playerTeam).find((m) => m.id === offer.memberId);
  if (!member) return { game: { ...g, staffOffers: rest }, text: null };
  if (choice === "stay") return { game: { ...g, staffOffers: rest }, text: null };
  if (choice === "keep" || choice === "match") {
    // Se queda con tu contraoferta: su sueldo y sus años (nunca acorta lo que ya tenía)
    const matched = renewPlayerStaff({ ...g, staffOffers: rest }, member.id, counterSalary || offer.matchSalary, offer.years);
    const keepLonger = (m) => (m.id === member.id ? { ...m, contractYears: Math.max(m.contractYears, member.contractYears || 0) } : m);
    const next = { ...matched, playerTeam: { ...matched.playerTeam, staffMembers: staffMembersOf(matched.playerTeam).map(keepLonger) } };
    return { game: next, text: tx("{0} se queda: igualas la oferta de {1}.", member.name, offer.teamName) };
  }
  let next = { ...g, staffOffers: rest, playerTeam: withMemberRemoved(g.playerTeam, member.id) };
  next = logMoney(next, tx("Cláusula cobrada por {0}", member.name), offer.compensation || 0);
  let pool = next.staffPool || [];
  next = updateTeam(next, offer.teamId, offer.categoryKey, (t) => {
    const slot = member.role === "crew"
      ? (crewSlotsOf(t).sort((a, b) => staffOverall(memberInRole(t, "crew", a)) - staffOverall(memberInRole(t, "crew", b)))[0])
      : member.role === "scout" ? scoutSlotForIncoming(t) : null;
    const replaced = memberInRole(t, member.role, slot);
    if (replaced) pool = [...pool, { ...replaced, contractYears: 0, salary: 0, slot: null }];
    return withMemberInRole(t, { ...member, salary: offer.salary, contractYears: offer.years }, member.role, slot);
  });
  next = { ...next, staffPool: pool };
  return { game: next, text: tx("{0} deja el equipo y se marcha a {1}.", member.name, offer.teamName) };
}

/** Lo que pide para renovar: su valor de mercado en tu categoría, y
 * nunca menos de lo que ya cobra. */
export function staffRenewAsk(member, scale) {
  return Math.max(staffSalaryFor(member, scale), member.salary || 0);
}

/** Nombre del archivo de su foto: "Gigi Dall'Igna" → "gigi-dalligna"
 * (public/assets/staff/gigi-dalligna.png). */
export function staffPhotoSlug(member) {
  return (member?.name || "")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/* ---------------------------------------------------------------------
   Caras genéricas del personal inventado (public/assets/staff/regen/):
   una carpeta por región y tramo de edad, con fotos numeradas 1..N.
   Cada persona recibe siempre la misma (según su id); al cambiar de
   tramo de edad pasa a una cara más mayor. Región o tramo sin fotos
   todavía → silueta.
   --------------------------------------------------------------------- */
export const STAFF_REGEN_FACES = {
  europa_occidental: { joven: 20, medio: 20, veterano: 10 },
  latinoamerica: { joven: 0, medio: 0, veterano: 0 },
  europa_central: { joven: 10, medio: 10, veterano: 10 },
  asia_oriental: { joven: 0, medio: 0, veterano: 0 },
};

const STAFF_FACE_REGION = {
  europa_occidental: "europa_occidental",
  latinoamerica: "latinoamerica",
  europa_central: "europa_central",
  europa_nordica: "europa_central",
  europa_este_balcanes: "europa_central",
  turquia: "europa_central",
  oceania: "europa_central",
  norteamerica: "europa_central",
  sudafrica: "europa_central",
  asia_oriental: "asia_oriental",
  sudeste_asiatico: "asia_oriental",
};

function hashString(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Ruta de la cara genérica de alguien inventado, o null si aún no hay. */
export function staffRegenFacePath(member) {
  if (!member || member.real) return null;
  const region = STAFF_FACE_REGION[REGEN_FACE_REGION_BY_NAT[member.nat]] || "europa_occidental";
  const band = (member.age ?? 45) < 45 ? "joven" : (member.age ?? 45) < 55 ? "medio" : "veterano";
  const count = STAFF_REGEN_FACES[region]?.[band] || 0;
  if (!count) return null;
  return `/assets/staff/regen/${region}/${band}/${(hashString(member.id || member.name || "") % count) + 1}.png`;
}

/** Contratos de partida del personal del jugador: 2-3 temporadas (el
 * director técnico, 3), para que no haya que renovar a media plantilla
 * nada más empezar. */
export function withStarterStaffContracts(team) {
  if (!Array.isArray(team?.staffMembers)) return team;
  return { ...team, staffMembers: team.staffMembers.map((m) => ({ ...m, contractYears: Math.max(m.contractYears || 0, m.role === "td" || m.role === "dd" ? 3 : randInt(2, 3)) })) };
}

/** Quienes terminan contrato esta temporada. */
export function expiringStaff(team, roles = null) {
  return staffMembersOf(team).filter((m) => (m.contractYears ?? 0) === 1 && (!roles || roles.includes(m.role)));
}

/** Renueva de una vez a todos los que terminan, con lo que pide cada uno
 * (que siempre aceptan) y `years` temporadas más. */
export function renewAllExpiringStaff(g, years = 2, roles = null) {
  const scale = CATEGORY_DATA[g.category]?.scale ?? 1;
  let next = g;
  expiringStaff(g.playerTeam, roles).filter((m) => !m.refusesRenewal).forEach((m) => { next = renewPlayerStaff(next, m.id, staffRenewAsk(m, scale), years); });
  return next;
}
