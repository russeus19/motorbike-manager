/**
 * FIM MotoJunior — Moto2 European Championship (temporada 2026).
 *
 * Campeonato propio dentro de MotoJunior, sin relación de escalón con
 * Moto3 Junior: pilotos algo mayores que buscan el salto a Moto2 o una
 * salida en WorldSBK/WorldSSP/WorldSPB.
 *
 * Plazas reales: los pilotos que hicieron la temporada con su equipo
 * (cuatro rondas o más); los de rondas sueltas quedan como libres.
 * Medias según la edad, el potencial, la trayectoria y la clasificación
 * final de 2026 (Pawelec campeón con 223 puntos, Orradre 178, Morosi
 * 148): entre WorldSPB y Moto3; el campeón, a la altura de la cola de
 * Moto2.
 *
 * Foggia, Pawelec, Roulstone y Uriarte ya existían como libres: pasan a
 * sus equipos con los mismos atributos y foto (edad y dorsal reales).
 * Marcos Ramírez sigue en WorldSSP.
 *
 * Edades reales contadas a 1 de enero de 2026.
 * Fotos: pendientes (caras genéricas). Logos: los equipos que ya estaban
 * en el juego (AGR, Momoven, Eagle-1, MMR, AC Racing, SF Racing, F. Koch,
 * Aspar) usan el suyo; el resto, pendientes.
 *
 * Tier según el rendimiento de 2026: Puntero los 5 primeros, Satélite
 * los 5 siguientes, Independiente el resto.
 */
export const MOTO2ECH_TEAMS_DATA = [
  { name: "AGR Team", logoId: "agr_mj", tier: "Puntero", slots: 3, seats: 3, manufacturer: "Kalex", color: "#0055a4",
    bike: { aero: 70, chasis: 71, motor: 70, freno: 69, electronica: 70 }, budget: 520000,
    riders: [
      { name: "Milan Pawelec", photoId: 89, nat: "🇵🇱", age: 18, potential: 68, tecnica: 62, ritmo: 66, adelantamientos: 64, mental: 58, adaptabilidad: 62, fisico: 68, prestige: 28, number: 44 },
      { name: "Jonathan Nahlous", photoId: "regen/europa_central/8", nat: "🇦🇺", age: 19, potential: 63, tecnica: 51, ritmo: 58, adelantamientos: 56, mental: 52, adaptabilidad: 52, fisico: 55, number: 26 },
      { name: "Owen van Trigt", photoId: "regen/europa_central/7", nat: "🇳🇱", age: 17, potential: 67, tecnica: 60, ritmo: 57, adelantamientos: 51, mental: 51, adaptabilidad: 47, fisico: 52, number: 20 },
    ] },
  { name: "Momoven Racing", logoId: "momoven_mj", tier: "Puntero", slots: 1, seats: 1, manufacturer: "Kalex", color: "#1e2a78",
    bike: { aero: 69, chasis: 70, motor: 69, freno: 68, electronica: 69 }, budget: 480000,
    riders: [
      { name: "Unai Orradre", photoId: "regen/europa_occidental/11", nat: "🇪🇸", age: 21, potential: 66, tecnica: 63, ritmo: 67, adelantamientos: 62, mental: 59, adaptabilidad: 60, fisico: 61, number: 10 },
    ] },
  { name: "Eagle-1", logoId: "eagle1_mj", tier: "Puntero", slots: 3, seats: 3, manufacturer: "Kalex", color: "#7a7a7a",
    bike: { aero: 68, chasis: 69, motor: 68, freno: 67, electronica: 68 }, budget: 470000,
    riders: [
      { name: "Alessandro Morosi", photoId: "regen/europa_occidental/20", nat: "🇮🇹", age: 21, potential: 66, tecnica: 65, ritmo: 61, adelantamientos: 61, mental: 60, adaptabilidad: 59, fisico: 60, number: 19 },
      { name: "Enej Krševan", photoId: "regen/europa_central/1", nat: "🇸🇮", age: 19, potential: 63, tecnica: 55, ritmo: 57, adelantamientos: 57, mental: 51, adaptabilidad: 50, fisico: 54, number: 64 },
      { name: "Declan van Rosmalen", photoId: "regen/europa_central/4", nat: "🇦🇺", age: 20, potential: 58, tecnica: 52, ritmo: 57, adelantamientos: 54, mental: 52, adaptabilidad: 48, fisico: 49, number: 2 },
    ] },
  { name: "MMR", logoId: "mmr_spb", tier: "Puntero", slots: 2, seats: 2, manufacturer: "Kalex", color: "#c8102e",
    bike: { aero: 68, chasis: 69, motor: 68, freno: 67, electronica: 68 }, budget: 450000,
    riders: [
      { name: "Francesco Mongiardo", photoId: "regen/europa_occidental/14", nat: "🇮🇹", age: 21, potential: 65, tecnica: 62, ritmo: 63, adelantamientos: 68, mental: 55, adaptabilidad: 58, fisico: 60, number: 49 },
      { name: "Juan Pablo Uriostegui", photoId: "regen/latinoamerica/1", nat: "🇲🇽", age: 25, potential: 51, tecnica: 53, ritmo: 52, adelantamientos: 49, mental: 51, adaptabilidad: 46, fisico: 49, number: 51 },
    ] },
  { name: "Team Ciatti - Boscoscuro", logoId: "ciatti_ech", tier: "Puntero", slots: 2, seats: 2, manufacturer: "Boscoscuro", color: "#b5121b",
    bike: { aero: 68, chasis: 69, motor: 68, freno: 67, electronica: 68 }, budget: 450000,
    riders: [
      { name: "Dennis Foggia", photoId: 87, nat: "🇮🇹", age: 24, potential: 70, tecnica: 70, ritmo: 72, adelantamientos: 74, mental: 64, adaptabilidad: 66, fisico: 68, prestige: 49, number: 7 },
      { name: "Jacob Roulstone", photoId: 90, nat: "🇦🇺", age: 20, potential: 78, tecnica: 67, ritmo: 71, adelantamientos: 69, mental: 63, adaptabilidad: 65, fisico: 67, prestige: 34, number: 12 },
    ] },
  { name: "Cardoso Racing", logoId: "cardoso_ech", tier: "Satélite", slots: 2, seats: 2, manufacturer: "Kalex", color: "#00843d",
    bike: { aero: 66, chasis: 67, motor: 66, freno: 65, electronica: 66 }, budget: 400000,
    riders: [
      { name: "Harrison Voight", photoId: "regen/europa_central/3", nat: "🇦🇺", age: 19, potential: 70, tecnica: 59, ritmo: 64, adelantamientos: 60, mental: 60, adaptabilidad: 56, fisico: 61, number: 29 },
      { name: "Maxwell Toth", photoId: "regen/norteamerica/1", nat: "🇺🇸", age: 20, potential: 62, tecnica: 57, ritmo: 55, adelantamientos: 60, mental: 50, adaptabilidad: 54, fisico: 54, number: 27 },
    ] },
  { name: "Fau55 Tey Racing", logoId: "fau55_ech", tier: "Satélite", slots: 2, seats: 2, manufacturer: "Boscoscuro", color: "#e30613",
    bike: { aero: 66, chasis: 67, motor: 66, freno: 65, electronica: 66 }, budget: 390000,
    riders: [
      { name: "Eric Fernández", photoId: "regen/europa_occidental/22", nat: "🇪🇸", age: 19, potential: 71, tecnica: 63, ritmo: 61, adelantamientos: 60, mental: 56, adaptabilidad: 57, fisico: 57, number: 4 },
      { name: "Marco Tapia", photoId: "regen/europa_occidental/15", nat: "🇪🇸", age: 18, potential: 66, tecnica: 56, ritmo: 58, adelantamientos: 56, mental: 53, adaptabilidad: 52, fisico: 55, number: 8 },
    ] },
  { name: "Team Estrella Galicia 0,0", logoId: "estrella_galicia_ech", tier: "Satélite", slots: 1, seats: 1, manufacturer: "Kalex", color: "#c8102e",
    bike: { aero: 66, chasis: 67, motor: 66, freno: 65, electronica: 66 }, budget: 400000,
    riders: [
      { name: "Facundo Llambías", photoId: "regen/europa_occidental/21", nat: "🇺🇾", age: 21, potential: 63, tecnica: 61, ritmo: 61, adelantamientos: 56, mental: 58, adaptabilidad: 54, fisico: 58, number: 94 },
    ] },
  { name: "Team Stylobike Yamaha Philippines", logoId: "stylobike_ech", tier: "Satélite", slots: 2, seats: 2, manufacturer: "Kalex", color: "#0033a0",
    bike: { aero: 64, chasis: 65, motor: 64, freno: 63, electronica: 64 }, budget: 360000,
    riders: [
      { name: "Javier Palomera", photoId: "regen/europa_occidental/2", nat: "🇪🇸", age: 17, potential: 74, tecnica: 62, ritmo: 61, adelantamientos: 61, mental: 54, adaptabilidad: 54, fisico: 56, number: 57 },
      { name: "David Real", photoId: "regen/europa_occidental/25", nat: "🇪🇸", age: 19, potential: 64, tecnica: 57, ritmo: 58, adelantamientos: 55, mental: 52, adaptabilidad: 55, fisico: 53, number: 23 },
    ] },
  { name: "Top Surface Aspar Team", logoId: "aspar_junior_mj", tier: "Satélite", slots: 2, seats: 2, manufacturer: "Kalex", color: "#0099c2",
    bike: { aero: 65, chasis: 66, motor: 65, freno: 64, electronica: 65 }, budget: 380000,
    riders: [
      { name: "Marcos Ludeña", photoId: "regen/europa_occidental/7", nat: "🇪🇸", age: 17, potential: 72, tecnica: 57, ritmo: 63, adelantamientos: 55, mental: 53, adaptabilidad: 53, fisico: 55, number: 32 },
      { name: "Iker García", photoId: "regen/europa_occidental/16", nat: "🇪🇸", age: 21, potential: 59, tecnica: 59, ritmo: 57, adelantamientos: 55, mental: 53, adaptabilidad: 52, fisico: 54, number: 11 },
    ] },
  { name: "Revesz Racing", logoId: "revesz_ech", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Forward", color: "#e4002b",
    bike: { aero: 62, chasis: 63, motor: 62, freno: 61, electronica: 62 }, budget: 300000,
    riders: [
      { name: "Rossi Moor", photoId: "regen/europa_central/6", nat: "🇭🇺", age: 18, potential: 70, tecnica: 59, ritmo: 58, adelantamientos: 62, mental: 55, adaptabilidad: 52, fisico: 56, number: 92 },
    ] },
  { name: "AC Racing Team", logoId: "ac_racing_mj", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Boscoscuro", color: "#ff6600",
    bike: { aero: 62, chasis: 63, motor: 62, freno: 61, electronica: 62 }, budget: 300000,
    riders: [
      { name: "Pier Francesco Venturini", photoId: "regen/europa_occidental/18", nat: "🇮🇹", age: 16, potential: 76, tecnica: 58, ritmo: 63, adelantamientos: 58, mental: 51, adaptabilidad: 51, fisico: 55, number: 33 },
    ] },
  { name: "SF Racing", logoId: "sf_racing_mj", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Kalex", color: "#111111",
    bike: { aero: 61, chasis: 62, motor: 61, freno: 60, electronica: 61 }, budget: 280000,
    riders: [
      { name: "Rubén Romero", photoId: "regen/europa_occidental/6", nat: "🇪🇸", age: 18, potential: 66, tecnica: 54, ritmo: 59, adelantamientos: 56, mental: 53, adaptabilidad: 53, fisico: 55, number: 71 },
    ] },
  { name: "Promoracing Factory Team", logoId: "promoracing_ech", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Kalex", color: "#ffcc00",
    bike: { aero: 60, chasis: 61, motor: 60, freno: 59, electronica: 60 }, budget: 260000,
    riders: [
      { name: "Amanuel Brinton", photoId: "regen/europa_central/2", nat: "🇬🇧", age: 17, potential: 68, tecnica: 54, ritmo: 55, adelantamientos: 61, mental: 47, adaptabilidad: 49, fisico: 52, number: 43 },
    ] },
  { name: "MDR Competición", logoId: "mdr_ech", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Kalex", color: "#5b2c83",
    bike: { aero: 60, chasis: 61, motor: 60, freno: 59, electronica: 60 }, budget: 260000,
    riders: [
      { name: "Demis Mihaila", photoId: "regen/europa_central/10", nat: "🇷🇴", age: 17, potential: 66, tecnica: 54, ritmo: 57, adelantamientos: 52, mental: 51, adaptabilidad: 50, fisico: 54, number: 89 },
    ] },
  { name: "GV EBC Racing", logoId: "gv_ebc_ech", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Boscoscuro", color: "#2b2b2b",
    bike: { aero: 59, chasis: 60, motor: 59, freno: 58, electronica: 59 }, budget: 250000,
    riders: [
      { name: "Marcos Uriarte", photoId: 93, nat: "🇪🇸", age: 21, potential: 61, tecnica: 58, ritmo: 60, adelantamientos: 58, mental: 52, adaptabilidad: 56, fisico: 62, prestige: 22, number: 88 },
    ] },
  { name: "F. Koch Rennsport", logoId: "koch_mj", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Kalex", color: "#ffd100",
    bike: { aero: 59, chasis: 60, motor: 59, freno: 58, electronica: 59 }, budget: 240000,
    riders: [
      { name: "Jona Eisenkolb", photoId: "regen/europa_central/5", nat: "🇩🇪", age: 18, potential: 62, tecnica: 51, ritmo: 55, adelantamientos: 53, mental: 49, adaptabilidad: 49, fisico: 49, number: 18 },
    ] },
  { name: "JDO Racing Team", logoId: "jdo_ech", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Kalex", color: "#7a0019",
    bike: { aero: 58, chasis: 59, motor: 58, freno: 57, electronica: 58 }, budget: 230000,
    riders: [
      { name: "Javier del Olmo", photoId: "regen/europa_occidental/17", nat: "🇪🇸", age: 21, potential: 56, tecnica: 55, ritmo: 55, adelantamientos: 51, mental: 49, adaptabilidad: 49, fisico: 53, number: 61 },
    ] },
];

/** Pilotos de Moto2 ECh 2026 que solo corrieron rondas sueltas:
 * entran en la bolsa de libres. */
export const MOTO2ECH_FREE_AGENTS = [
  { name: "Stefano Nepa", photoId: "regen/europa_occidental/12", nat: "🇮🇹", age: 24, potential: 61, tecnica: 62, ritmo: 61, adelantamientos: 60, mental: 58, adaptabilidad: 59, fisico: 60, number: 82 },
  { name: "Johan Gimbert", photoId: "regen/europa_occidental/24", nat: "🇫🇷", age: 20, potential: 60, tecnica: 51, ritmo: 56, adelantamientos: 55, mental: 54, adaptabilidad: 52, fisico: 56, number: 77 },
  { name: "Joan Santos", photoId: "regen/europa_occidental/5", nat: "🇪🇸", age: 20, potential: 58, tecnica: 53, ritmo: 53, adelantamientos: 56, mental: 50, adaptabilidad: 48, fisico: 52, number: 81 },
  { name: "Pedro Romero", photoId: "regen/europa_occidental/10", nat: "🇵🇹", age: 25, potential: 51, tecnica: 50, ritmo: 56, adelantamientos: 51, mental: 47, adaptabilidad: 48, fisico: 48, number: 58 },
  { name: "Maxximus Vikingasköld", photoId: "regen/europa_central/9", nat: "🇸🇪", age: 17, potential: 62, tecnica: 51, ritmo: 54, adelantamientos: 55, mental: 44, adaptabilidad: 44, fisico: 46, number: 99 },
  { name: "Alberto García", photoId: "regen/europa_occidental/8", nat: "🇪🇸", age: 17, potential: 64, tecnica: 51, ritmo: 55, adelantamientos: 51, mental: 48, adaptabilidad: 46, fisico: 49, number: 31 },
  { name: "Mattia Pasini", photoId: "regen/europa_occidental/3", nat: "🇮🇹", age: 40, potential: 57, tecnica: 61, ritmo: 58, adelantamientos: 55, mental: 60, adaptabilidad: 56, fisico: 52, number: 54 },
];
