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
 * Mendez 160, Bocanegra 157): por debajo de WorldSPB.
 *
 * Edades contadas a 1 de enero de 2026.
 * Fotos: pendientes (silueta). Logos: los equipos que ya estaban en el
 * juego (BGR Smrz, ARCO, AD78 FIMLA, Ten Kate, Trasimeno, Pata) usan
 * el suyo; el resto (`*_r3`), pendientes.
 * Tier según el mejor resultado de sus pilotos en 2026.
 */
export const R3CUP_TEAMS_DATA = [
  { name: "Tianyu Asia Racing Team", logoId: "tianyu_r3", tier: "Puntero", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#c8102e",
    bike: { aero: 44, chasis: 45, motor: 44, freno: 43, electronica: 44 }, budget: 140000,
    riders: [
      { name: "Riichi Takahira", nat: "🇯🇵", age: 16, potential: 85, tecnica: 51, ritmo: 51, adelantamientos: 51, mental: 44, adaptabilidad: 46, fisico: 45, number: 18 },
    ] },
  { name: "DPR Team", logoId: "dpr_r3", tier: "Puntero", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#002d62",
    bike: { aero: 44, chasis: 45, motor: 44, freno: 43, electronica: 44 }, budget: 140000,
    riders: [
      { name: "Xarly Mendez", nat: "🇩🇴", age: 15, potential: 88, tecnica: 49, ritmo: 56, adelantamientos: 48, mental: 46, adaptabilidad: 44, fisico: 45, number: 6 },
    ] },
  { name: "Yamaha AD78 FIM Latinoamérica", logoId: "yamaha_ad78_fimla_spb", tier: "Puntero", slots: 3, seats: 3, manufacturer: "Yamaha", color: "#003DA5",
    bike: { aero: 44, chasis: 45, motor: 44, freno: 43, electronica: 44 }, budget: 140000,
    riders: [
      { name: "Aymon Bocanegra", nat: "🇧🇷", age: 15, potential: 88, tecnica: 48, ritmo: 51, adelantamientos: 53, mental: 42, adaptabilidad: 44, fisico: 44, number: 23 },
      { name: "Heitor Santana", nat: "🇧🇷", age: 13, potential: 79, tecnica: 40, ritmo: 38, adelantamientos: 38, mental: 32, adaptabilidad: 31, fisico: 31, number: 78 },
      { name: "Mario Salles", nat: "🇧🇷", age: 17, potential: 62, tecnica: 38, ritmo: 39, adelantamientos: 36, mental: 35, adaptabilidad: 34, fisico: 34, number: 42 },
    ] },
  { name: "ARCO MotoR University Team", logoId: "arco_yamaha_spb", tier: "Puntero", slots: 2, seats: 2, manufacturer: "Yamaha", color: "#003DA5",
    bike: { aero: 44, chasis: 45, motor: 44, freno: 43, electronica: 44 }, budget: 140000,
    riders: [
      { name: "Emanuele Pastore", nat: "🇮🇹", age: 18, potential: 76, tecnica: 47, ritmo: 53, adelantamientos: 47, mental: 46, adaptabilidad: 47, fisico: 48, number: 55 },
      { name: "Mauro Gomez", nat: "🇪🇸", age: 16, potential: 66, tecnica: 38, ritmo: 39, adelantamientos: 35, mental: 35, adaptabilidad: 33, fisico: 36, number: 7 },
    ] },
  { name: "Panattoni BGR Smrz Racing", logoId: "panattoni_bgr_smrz_spb", tier: "Satélite", slots: 2, seats: 2, manufacturer: "Yamaha", color: "#244bd7",
    bike: { aero: 42, chasis: 43, motor: 42, freno: 41, electronica: 42 }, budget: 110000,
    riders: [
      { name: "Christopher Clark", nat: "🇺🇸", age: 19, potential: 75, tecnica: 47, ritmo: 51, adelantamientos: 52, mental: 44, adaptabilidad: 47, fisico: 47, number: 5 },
      { name: "Angelo Mottola", nat: "🇮🇹", age: 16, potential: 81, tecnica: 49, ritmo: 50, adelantamientos: 49, mental: 41, adaptabilidad: 43, fisico: 44, number: 77 },
    ] },
  { name: "BGR Smrz Racing", logoId: "bgr_smrz_r3", tier: "Satélite", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#1a1a1a",
    bike: { aero: 42, chasis: 43, motor: 42, freno: 41, electronica: 42 }, budget: 110000,
    riders: [
      { name: "Alessandro Binder", nat: "🇨🇭", age: 17, potential: 78, tecnica: 46, ritmo: 45, adelantamientos: 52, mental: 42, adaptabilidad: 43, fisico: 42, number: 85 },
    ] },
  { name: "Yamaha Racing bLU cRU Japan", logoId: "bluecru_japan_r3", tier: "Satélite", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#0033a0",
    bike: { aero: 42, chasis: 43, motor: 42, freno: 41, electronica: 42 }, budget: 110000,
    riders: [
      { name: "Rintaro Takemoto", nat: "🇯🇵", age: 17, potential: 78, tecnica: 46, ritmo: 48, adelantamientos: 51, mental: 42, adaptabilidad: 43, fisico: 46, number: 8 },
    ] },
  { name: "Yamaha Racing bLU cRU Asia Pacific", logoId: "bluecru_apac_r3", tier: "Satélite", slots: 4, seats: 4, manufacturer: "Yamaha", color: "#0057b8",
    bike: { aero: 42, chasis: 43, motor: 42, freno: 41, electronica: 42 }, budget: 110000,
    riders: [
      { name: "Hinata Okada", nat: "🇯🇵", age: 16, potential: 76, tecnica: 47, ritmo: 45, adelantamientos: 47, mental: 39, adaptabilidad: 40, fisico: 40, number: 21 },
      { name: "Teeranal Tabtim", nat: "🇹🇭", age: 19, potential: 55, tecnica: 37, ritmo: 36, adelantamientos: 37, mental: 34, adaptabilidad: 32, fisico: 34, number: 36 },
      { name: "Valentino Knezovic", nat: "🇦🇺", age: 16, potential: 62, tecnica: 37, ritmo: 34, adelantamientos: 39, mental: 30, adaptabilidad: 31, fisico: 33, number: 48 },
      { name: "Hunter Corney", nat: "🇦🇺", age: 14, potential: 66, tecnica: 37, ritmo: 34, adelantamientos: 31, mental: 30, adaptabilidad: 28, fisico: 26, number: 40 },
    ] },
  { name: "Bettencourt Racing", logoId: "bettencourt_r3", tier: "Satélite", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#e4002b",
    bike: { aero: 42, chasis: 43, motor: 42, freno: 41, electronica: 42 }, budget: 110000,
    riders: [
      { name: "Nathan Bettencourt", nat: "🇺🇸", age: 15, potential: 75, tecnica: 44, ritmo: 41, adelantamientos: 40, mental: 35, adaptabilidad: 37, fisico: 37, number: 99 },
    ] },
  { name: "Team Trasimeno", logoId: "team_trasimeno_wcr", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#D8D9D9",
    bike: { aero: 40, chasis: 41, motor: 40, freno: 39, electronica: 40 }, budget: 80000,
    riders: [
      { name: "Salvatore Germano", nat: "🇮🇹", age: 18, potential: 62, tecnica: 39, ritmo: 42, adelantamientos: 40, mental: 37, adaptabilidad: 36, fisico: 40, number: 44 },
    ] },
  { name: "Yamaha Ten Kate Racing", logoId: "pata_tenkate_wssp", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#2d3faa",
    bike: { aero: 40, chasis: 41, motor: 40, freno: 39, electronica: 40 }, budget: 80000,
    riders: [
      { name: "Indi Schunselaar", nat: "🇳🇱", age: 15, potential: 74, tecnica: 38, ritmo: 42, adelantamientos: 40, mental: 33, adaptabilidad: 33, fisico: 36, number: 27 },
    ] },
  { name: "Yamaha Racing bLU cRU Austria", logoId: "bluecru_austria_r3", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#ef3340",
    bike: { aero: 40, chasis: 41, motor: 40, freno: 39, electronica: 40 }, budget: 80000,
    riders: [
      { name: "Daniel Krabacher", nat: "🇦🇹", age: 17, potential: 62, tecnica: 36, ritmo: 39, adelantamientos: 38, mental: 33, adaptabilidad: 35, fisico: 35, number: 81 },
    ] },
  { name: "Bierreti Racing", logoId: "bierreti_r3", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#6d2077",
    bike: { aero: 40, chasis: 41, motor: 40, freno: 39, electronica: 40 }, budget: 80000,
    riders: [
      { name: "Ruggero Berti", nat: "🇮🇹", age: 18, potential: 56, tecnica: 36, ritmo: 37, adelantamientos: 33, mental: 33, adaptabilidad: 34, fisico: 37, number: 72 },
    ] },
  { name: "APX Concept by Higidus2 Ecobrent", logoId: "apx_r3", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#2e7d32",
    bike: { aero: 40, chasis: 41, motor: 40, freno: 39, electronica: 40 }, budget: 80000,
    riders: [
      { name: "Frederico Guimaraes", nat: "🇵🇹", age: 15, potential: 66, tecnica: 40, ritmo: 35, adelantamientos: 34, mental: 30, adaptabilidad: 30, fisico: 29, number: 46 },
    ] },
  { name: "FRW Racing Team", logoId: "frw_r3", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#ff6f00",
    bike: { aero: 40, chasis: 41, motor: 40, freno: 39, electronica: 40 }, budget: 80000,
    riders: [
      { name: "Francisco Pires", nat: "🇵🇹", age: 19, potential: 51, tecnica: 36, ritmo: 40, adelantamientos: 34, mental: 33, adaptabilidad: 32, fisico: 35, number: 10 },
    ] },
  { name: "PATA AG Motorsport Italia", logoId: "pata_ag_motorsport_spb", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#e53623",
    bike: { aero: 40, chasis: 41, motor: 40, freno: 39, electronica: 40 }, budget: 80000,
    riders: [
      { name: "Greg Marshall", nat: "🇬🇧", age: 18, potential: 55, tecnica: 37, ritmo: 37, adelantamientos: 35, mental: 30, adaptabilidad: 32, fisico: 33, number: 95 },
    ] },
  { name: "Holmes Plant Mototechniks Racing", logoId: "mototechniks_r3", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#00843d",
    bike: { aero: 40, chasis: 41, motor: 40, freno: 39, electronica: 40 }, budget: 80000,
    riders: [
      { name: "Charlie Huntingford", nat: "🇬🇧", age: 16, potential: 59, tecnica: 34, ritmo: 35, adelantamientos: 32, mental: 26, adaptabilidad: 29, fisico: 30, number: 76 },
    ] },
];

/** Pilotos de la R3 World Cup 2026 que no acabaron la temporada: libres. */
export const R3CUP_FREE_AGENTS = [
  { name: "Leonardo Marques", nat: "🇧🇷", age: 15, potential: 82, tecnica: 42, ritmo: 48, adelantamientos: 45, mental: 38, adaptabilidad: 39, fisico: 40, number: 9 },
  { name: "Jean Kento Turner", nat: "🇯🇵", age: 17, potential: 64, tecnica: 38, ritmo: 41, adelantamientos: 39, mental: 31, adaptabilidad: 36, fisico: 37, number: 3 },
  { name: "Louis Papelard", nat: "🇫🇷", age: 17, potential: 63, tecnica: 34, ritmo: 39, adelantamientos: 36, mental: 34, adaptabilidad: 36, fisico: 37, number: 16 },
  { name: "Kakeru Okunuki", nat: "🇯🇵", age: 18, potential: 57, tecnica: 36, ritmo: 36, adelantamientos: 33, mental: 30, adaptabilidad: 35, fisico: 34, number: 31 },
  { name: "Romeo Moneyron", nat: "🇫🇷", age: 17, potential: 52, tecnica: 29, ritmo: 37, adelantamientos: 31, mental: 28, adaptabilidad: 27, fisico: 28, number: 29 },
];
