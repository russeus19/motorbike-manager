/**
 * FIM Yamaha R3 bLU cRU World Cup (temporada 2026) — la cantera de
 * WorldSBK: monomarca Yamaha R3 en 6 fines de semana de WorldSBK
 * (Balaton Park, Aragón, Donington, Magny-Cours, Cremona y Estoril),
 * dos carreras en cada uno. De aquí se sube sobre todo a WorldSPB.
 *
 * Parrilla: quienes corrieron hasta la última ronda (Estoril), en sus
 * equipos; los que dejaron la temporada antes, libres
 * (R3CUP_FREE_AGENTS). Medias según la edad, el potencial y la
 * clasificación final de 2026 (Takahira campeón con 173 puntos,
 * Mendez 160, Bocanegra 157): por debajo de Moto3 Junior y de WorldSPB.
 *
 * Edades contadas a 1 de enero de 2026.
 * Fotos: las de 2026. Logos: los equipos que ya estaban en el
 * juego (BGR Smrz, ARCO, AD78 FIMLA, Ten Kate, Trasimeno, Pata) usan
 * el suyo; el resto (`*_r3`), pendientes.
 * Tier según el mejor resultado de sus pilotos en 2026.
 */
export const R3CUP_TEAMS_DATA = [
  { name: "Tianyu Asia Racing Team", logoId: "tianyu_r3", tier: "Puntero", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#c8102e",
    bike: { aero: 44, chasis: 45, motor: 44, freno: 43, electronica: 44 }, budget: 140000,
    riders: [
      { name: "Riichi Takahira", photoId: 413, nat: "🇯🇵", age: 17, potential: 80, tecnica: 46, ritmo: 46, adelantamientos: 46, mental: 39, adaptabilidad: 41, fisico: 40, number: 18 },
    ] },
  { name: "DPR Team", logoId: "dpr_r3", tier: "Puntero", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#002d62",
    bike: { aero: 44, chasis: 45, motor: 44, freno: 43, electronica: 44 }, budget: 140000,
    riders: [
      { name: "Xarly Mendez", photoId: 414, nat: "🇩🇴", age: 16, potential: 85, tecnica: 44, ritmo: 51, adelantamientos: 43, mental: 41, adaptabilidad: 39, fisico: 40, number: 6 },
    ] },
  { name: "Yamaha AD78 FIM Latinoamérica", logoId: "yamaha_ad78_fimla_spb", tier: "Puntero", slots: 3, seats: 3, manufacturer: "Yamaha", color: "#003DA5",
    bike: { aero: 44, chasis: 45, motor: 44, freno: 43, electronica: 44 }, budget: 140000,
    riders: [
      { name: "Aymon Bocanegra", photoId: 415, nat: "🇧🇷", age: 16, potential: 87, tecnica: 44, ritmo: 47, adelantamientos: 49, mental: 38, adaptabilidad: 40, fisico: 40, number: 23 },
      { name: "Heitor Santana", photoId: 416, nat: "🇧🇷", age: 14, potential: 76, tecnica: 37, ritmo: 35, adelantamientos: 35, mental: 29, adaptabilidad: 28, fisico: 28, number: 78 },
      { name: "Mario Salles", photoId: 417, nat: "🇧🇷", age: 18, potential: 59, tecnica: 35, ritmo: 36, adelantamientos: 33, mental: 32, adaptabilidad: 31, fisico: 31, number: 42 },
    ] },
  { name: "ARCO MotoR University Team", logoId: "arco_yamaha_spb", tier: "Puntero", slots: 2, seats: 2, manufacturer: "Yamaha", color: "#003DA5",
    bike: { aero: 44, chasis: 45, motor: 44, freno: 43, electronica: 44 }, budget: 140000,
    riders: [
      { name: "Emanuele Pastore", photoId: 418, nat: "🇮🇹", age: 19, potential: 71, tecnica: 42, ritmo: 48, adelantamientos: 42, mental: 41, adaptabilidad: 42, fisico: 43, number: 55 },
      { name: "Mauro Gomez", photoId: 419, nat: "🇪🇸", age: 17, potential: 63, tecnica: 35, ritmo: 36, adelantamientos: 32, mental: 32, adaptabilidad: 30, fisico: 33, number: 7 },
    ] },
  { name: "Panattoni BGR Smrz Racing", logoId: "panattoni_bgr_smrz_spb", tier: "Satélite", slots: 2, seats: 2, manufacturer: "Yamaha", color: "#244bd7",
    bike: { aero: 42, chasis: 43, motor: 42, freno: 41, electronica: 42 }, budget: 110000,
    riders: [
      { name: "Christopher Clark", photoId: 420, nat: "🇺🇸", age: 20, potential: 70, tecnica: 42, ritmo: 46, adelantamientos: 47, mental: 39, adaptabilidad: 42, fisico: 42, number: 5 },
      { name: "Angelo Mottola", photoId: 421, nat: "🇮🇹", age: 17, potential: 76, tecnica: 44, ritmo: 45, adelantamientos: 44, mental: 36, adaptabilidad: 38, fisico: 39, number: 77 },
    ] },
  { name: "BGR Smrz Racing", logoId: "bgr_smrz_r3", tier: "Satélite", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#1a1a1a",
    bike: { aero: 42, chasis: 43, motor: 42, freno: 41, electronica: 42 }, budget: 110000,
    riders: [
      { name: "Alessandro Binder", photoId: 422, nat: "🇨🇭", age: 18, potential: 73, tecnica: 41, ritmo: 40, adelantamientos: 47, mental: 37, adaptabilidad: 38, fisico: 37, number: 85 },
    ] },
  { name: "Yamaha Racing bLU cRU Japan", logoId: "bluecru_japan_r3", tier: "Satélite", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#0033a0",
    bike: { aero: 42, chasis: 43, motor: 42, freno: 41, electronica: 42 }, budget: 110000,
    riders: [
      { name: "Rintaro Takemoto", photoId: 423, nat: "🇯🇵", age: 18, potential: 73, tecnica: 41, ritmo: 43, adelantamientos: 46, mental: 37, adaptabilidad: 38, fisico: 41, number: 8 },
    ] },
  { name: "Yamaha Racing bLU cRU Asia Pacific", logoId: "bluecru_apac_r3", tier: "Satélite", slots: 4, seats: 4, manufacturer: "Yamaha", color: "#0057b8",
    bike: { aero: 42, chasis: 43, motor: 42, freno: 41, electronica: 42 }, budget: 110000,
    riders: [
      { name: "Hinata Okada", photoId: 424, nat: "🇯🇵", age: 17, potential: 72, tecnica: 43, ritmo: 41, adelantamientos: 43, mental: 35, adaptabilidad: 36, fisico: 36, number: 21 },
      { name: "Teeranal Tabtim", photoId: 425, nat: "🇹🇭", age: 20, potential: 53, tecnica: 35, ritmo: 34, adelantamientos: 35, mental: 32, adaptabilidad: 30, fisico: 32, number: 36 },
      { name: "Valentino Knezovic", photoId: 426, nat: "🇦🇺", age: 17, potential: 59, tecnica: 34, ritmo: 31, adelantamientos: 36, mental: 27, adaptabilidad: 28, fisico: 30, number: 48 },
      { name: "Hunter Corney", photoId: 427, nat: "🇦🇺", age: 15, potential: 63, tecnica: 34, ritmo: 31, adelantamientos: 28, mental: 27, adaptabilidad: 25, fisico: 23, number: 40 },
    ] },
  { name: "Bettencourt Racing", logoId: "bettencourt_r3", tier: "Satélite", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#e4002b",
    bike: { aero: 42, chasis: 43, motor: 42, freno: 41, electronica: 42 }, budget: 110000,
    riders: [
      { name: "Nathan Bettencourt", photoId: 428, nat: "🇺🇸", age: 16, potential: 71, tecnica: 40, ritmo: 37, adelantamientos: 36, mental: 31, adaptabilidad: 33, fisico: 33, number: 99 },
    ] },
  { name: "Team Trasimeno", logoId: "team_trasimeno_wcr", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#D8D9D9",
    bike: { aero: 40, chasis: 41, motor: 40, freno: 39, electronica: 40 }, budget: 80000,
    riders: [
      { name: "Salvatore Germano", photoId: 429, nat: "🇮🇹", age: 19, potential: 58, tecnica: 35, ritmo: 38, adelantamientos: 36, mental: 33, adaptabilidad: 32, fisico: 36, number: 44 },
    ] },
  { name: "Yamaha Ten Kate Racing", logoId: "pata_tenkate_wssp", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#2d3faa",
    bike: { aero: 40, chasis: 41, motor: 40, freno: 39, electronica: 40 }, budget: 80000,
    riders: [
      { name: "Indi Schunselaar", photoId: 430, nat: "🇳🇱", age: 16, potential: 71, tecnica: 35, ritmo: 39, adelantamientos: 37, mental: 30, adaptabilidad: 30, fisico: 33, number: 27 },
    ] },
  { name: "Yamaha Racing bLU cRU Austria", logoId: "bluecru_austria_r3", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#ef3340",
    bike: { aero: 40, chasis: 41, motor: 40, freno: 39, electronica: 40 }, budget: 80000,
    riders: [
      { name: "Daniel Krabacher", photoId: 431, nat: "🇦🇹", age: 18, potential: 59, tecnica: 33, ritmo: 36, adelantamientos: 35, mental: 30, adaptabilidad: 32, fisico: 32, number: 81 },
    ] },
  { name: "Bierreti Racing", logoId: "bierreti_r3", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#6d2077",
    bike: { aero: 40, chasis: 41, motor: 40, freno: 39, electronica: 40 }, budget: 80000,
    riders: [
      { name: "Ruggero Berti", photoId: 432, nat: "🇮🇹", age: 19, potential: 53, tecnica: 33, ritmo: 34, adelantamientos: 30, mental: 30, adaptabilidad: 31, fisico: 34, number: 72 },
    ] },
  { name: "APX Concept by Higidus2 Ecobrent", logoId: "apx_r3", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#2e7d32",
    bike: { aero: 40, chasis: 41, motor: 40, freno: 39, electronica: 40 }, budget: 80000,
    riders: [
      { name: "Frederico Guimaraes", photoId: 433, nat: "🇵🇹", age: 16, potential: 64, tecnica: 38, ritmo: 33, adelantamientos: 32, mental: 28, adaptabilidad: 28, fisico: 27, number: 46 },
    ] },
  { name: "FRW Racing Team", logoId: "frw_r3", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#ff6f00",
    bike: { aero: 40, chasis: 41, motor: 40, freno: 39, electronica: 40 }, budget: 80000,
    riders: [
      { name: "Francisco Pires", photoId: 434, nat: "🇵🇹", age: 20, potential: 48, tecnica: 33, ritmo: 37, adelantamientos: 31, mental: 30, adaptabilidad: 29, fisico: 32, number: 10 },
    ] },
  { name: "PATA AG Motorsport Italia", logoId: "pata_ag_motorsport_spb", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#e53623",
    bike: { aero: 40, chasis: 41, motor: 40, freno: 39, electronica: 40 }, budget: 80000,
    riders: [
      { name: "Greg Marshall", photoId: 435, nat: "🇬🇧", age: 19, potential: 53, tecnica: 35, ritmo: 35, adelantamientos: 33, mental: 28, adaptabilidad: 30, fisico: 31, number: 95 },
    ] },
  { name: "Holmes Plant Mototechniks Racing", logoId: "mototechniks_r3", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#00843d",
    bike: { aero: 40, chasis: 41, motor: 40, freno: 39, electronica: 40 }, budget: 80000,
    riders: [
      { name: "Charlie Huntingford", photoId: 436, nat: "🇬🇧", age: 17, potential: 57, tecnica: 32, ritmo: 33, adelantamientos: 30, mental: 24, adaptabilidad: 27, fisico: 28, number: 76 },
    ] },
];

/** Pilotos de la R3 World Cup 2026 que no acabaron la temporada: libres. */
export const R3CUP_FREE_AGENTS = [
  { name: "Leonardo Marques", photoId: 437, nat: "🇧🇷", age: 16, potential: 78, tecnica: 38, ritmo: 44, adelantamientos: 41, mental: 34, adaptabilidad: 35, fisico: 36, number: 9 },
  { name: "Jean Kento Turner", photoId: 438, nat: "🇯🇵", age: 18, potential: 61, tecnica: 35, ritmo: 38, adelantamientos: 36, mental: 28, adaptabilidad: 33, fisico: 34, number: 3 },
  { name: "Louis Papelard", photoId: 439, nat: "🇫🇷", age: 18, potential: 60, tecnica: 31, ritmo: 36, adelantamientos: 33, mental: 31, adaptabilidad: 33, fisico: 34, number: 16 },
  { name: "Kakeru Okunuki", photoId: 440, nat: "🇯🇵", age: 19, potential: 54, tecnica: 33, ritmo: 33, adelantamientos: 30, mental: 27, adaptabilidad: 32, fisico: 31, number: 31 },
  { name: "Romeo Moneyron", photoId: 441, nat: "🇫🇷", age: 18, potential: 50, tecnica: 27, ritmo: 35, adelantamientos: 29, mental: 26, adaptabilidad: 25, fisico: 26, number: 29 },
];
