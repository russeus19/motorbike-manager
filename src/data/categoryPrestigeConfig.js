/**
 * Configurable prestige range per competition — the single source of
 * truth for how the 0-200 prestige scale is distributed across
 * categories. Adding a future competition (MotoE, JuniorGP, a Red Bull
 * Rookies Cup, FIM Talent Cup, or anything else) is meant to be exactly
 * this: one more entry here, never touching the prestige/market
 * algorithms themselves (utils/prestige.js, utils/marketAI.js).
 */
export const PRESTIGE_SCALE_MAX = 200;

export const CATEGORY_PRESTIGE_CONFIG = {
  motogp: { min: 120, max: 200 },
  moto2: { min: 80, max: 145 },
  superbikes: { min: 75, max: 140 },
  supersport: { min: 50, max: 110 },
  moto3: { min: 40, max: 90 },
  sportbike: { min: 20, max: 70 },
  worldwcr: { min: 15, max: 60 },
  // Moto3 Junior: la cantera, por debajo de todo salvo WorldWCR en lo alto
  moto3junior: { min: 8, max: 55 },
  // Moto2 ECh: equipos modestos, algo por encima de Moto3 Junior
  moto2ech: { min: 12, max: 62 },
  // Moto4 EC: los más pequeños, por debajo de Moto3 Junior
  moto4ec: { min: 4, max: 40 },
  // R3 World Cup: la cantera de WorldSBK, al nivel de Moto4 EC
  r3cup: { min: 4, max: 42 },
  // Stock ECh: entre WorldSPB y Moto2 ECh
  stockech: { min: 10, max: 58 },
};

// Anything not explicitly configured above (a future feeder category
// below Moto3 that hasn't been given its own range yet) defaults into
// the reserved low band instead of crashing or silently reusing another
// category's range.
export const DEFAULT_PRESTIGE_RANGE = { min: 0, max: 40 };

export function categoryPrestigeRange(categoryKey) {
  return CATEGORY_PRESTIGE_CONFIG[categoryKey] || DEFAULT_PRESTIGE_RANGE;
}

/**
 * A different concept from the per-rider/team RANGE above: a single
 * fixed number of how prestigious the competition itself is, on the
 * same 0-200 scale. Used when a rider weighs an offer from one
 * category against an offer from another (a MotoGP rider without a
 * seat, or a Moto2 rider who can't find a way up, considering
 * Superbikes instead) — not touched by results or by anything else,
 * exactly like the fixed values a real fan would recognize.
 */
export const COMPETITION_PRESTIGE = {
  motogp: 200,
  moto2: 170,
  superbikes: 160,
  supersport: 130,
  moto3: 140,
  sportbike: 100,
  worldwcr: 80,
  moto3junior: 78,
  moto2ech: 80,
  moto4ec: 55,
  r3cup: 58,
  stockech: 72,
};

export function competitionPrestige(categoryKey) {
  return COMPETITION_PRESTIGE[categoryKey] ?? 0;
}
