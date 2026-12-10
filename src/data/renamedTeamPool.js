/**
 * Identidades para un antiguo equipo oficial que se queda sin su marca
 * (la marca deja MotoGP y el equipo sigue como satélite de otra). Ya no
 * puede llamarse como la marca que se fue, así que toma una de estas, con
 * el estilo de los satélites reales: patrocinador + equipo + marca
 * ("Oakley Vellano Racing Yamaha"; sin patrocinador, "Vellano Racing
 * Yamaha"). Nombres inventados, que no coinciden con ningún equipo real.
 *
 * Logos: public/assets/teams/<logoId>.png (256×256, fondo transparente).
 * Mientras no exista el archivo se ve el logo por defecto.
 */
export const RENAMED_TEAM_POOL = [
  { base: "Vellano Racing", logoId: "motogp_pool_vellano", color: "#0F7C80" },
  { base: "Scuderia Corsa Alta", logoId: "motogp_pool_corsa_alta", color: "#C8102E" },
  { base: "Nordvik Racing", logoId: "motogp_pool_nordvik", color: "#6CB4E4" },
  { base: "Team Solano", logoId: "motogp_pool_solano", color: "#F28C28" },
  { base: "Kestrel Motorsport", logoId: "motogp_pool_kestrel", color: "#1E6B3A" },
  { base: "Orizzonte Racing", logoId: "motogp_pool_orizzonte", color: "#6A3FA0" },
  { base: "Atlas Moto Team", logoId: "motogp_pool_atlas", color: "#1B2A4A" },
  { base: "Ignis Racing", logoId: "motogp_pool_ignis", color: "#E2481C" },
  { base: "Halcyon GP", logoId: "motogp_pool_halcyon", color: "#9FB4C2" },
  { base: "Ribera Racing Team", logoId: "motogp_pool_ribera", color: "#7A1F35" },
  { base: "Takumi Moto Racing", logoId: "motogp_pool_takumi", color: "#D7263D" },
  { base: "Montebello Corse", logoId: "motogp_pool_montebello", color: "#C9A227" },
];

/** Identidad libre del pool (las que ya llevan los equipos de la parrilla
 * no se repiten; si se acabaran, se reutiliza una). */
export function pickPoolIdentity(teams) {
  const used = new Set((teams || []).map((t) => t?.poolBase).filter(Boolean));
  const free = RENAMED_TEAM_POOL.filter((p) => !used.has(p.base));
  const list = free.length ? free : RENAMED_TEAM_POOL;
  return list[Math.floor(Math.random() * list.length)];
}

/** Identidad fija para un equipo de una partida antigua (siempre la misma
 * para el mismo equipo, para que no cambie de nombre en cada carga). */
export function poolIdentityFor(key) {
  let h = 0;
  for (const ch of String(key || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return RENAMED_TEAM_POOL[h % RENAMED_TEAM_POOL.length];
}

/** Lo que cambia en el equipo al tomar una identidad del pool. */
export function poolIdentityFields(ident) {
  return { poolBase: ident.base, nameTemplate: `{sponsor} ${ident.base} {manufacturer}`, logoId: ident.logoId, color: ident.color, renamed: true, sponsorFallback: null };
}
