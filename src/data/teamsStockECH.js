/**
 * FIM MotoJunior — Stock European Championship (temporada 2026).
 *
 * Motos de serie de 600 (Yamaha R6 y Honda CBR600RR), 7 rondas con una
 * carrera cada una. Sobre todo es la puerta de Moto2 ECh; también se
 * sale hacia WorldSSP, WorldSPB y el resto de categorías.
 *
 * Parrilla: los 34 que puntuaron en 2026, en sus equipos, salvo
 * Jacopo Cretaro (sigue en WorldSSP) y Marcos Ludeña (sigue en Moto2
 * ECh): sus plazas las cubre un reserva. Alberto García, que ya
 * existía como libre de Moto2 ECh, pasa a Top Surface Aspar con sus
 * atributos y su foto. Los que no puntuaron, libres (STOCKECH_FREE_AGENTS;
 * Martim Jesus ya era libre en el juego).
 * Medias según la edad, el potencial y la clasificación final de 2026
 * (Fellon campeón con 117 puntos, Yeray Ruiz 108, Hinojosa 102): entre
 * WorldSPB y Moto2 ECh.
 *
 * Edades contadas a 1 de enero de 2026.
 * Fotos: pendientes (silueta). Logos: los equipos que ya estaban en el
 * juego usan el suyo; el resto (`*_stk`), pendientes.
 */
export const STOCKECH_TEAMS_DATA = [
  { name: "SF Racing", logoId: "sf_racing_mj", tier: "Puntero", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#111111",
    bike: { aero: 56, chasis: 57, motor: 56, freno: 55, electronica: 56 }, budget: 260000,
    riders: [
      { name: "Lorenzo Fellon", nat: "🇫🇷", age: 21, potential: 81, tecnica: 54, ritmo: 59, adelantamientos: 60, mental: 54, adaptabilidad: 54, fisico: 55, number: 5 },
    ] },
  { name: "Team Honda Laglisse FPS", logoId: "laglisse_mj", tier: "Puntero", slots: 3, seats: 3, manufacturer: "Honda", color: "#e4002b",
    bike: { aero: 56, chasis: 57, motor: 56, freno: 55, electronica: 56 }, budget: 260000,
    riders: [
      { name: "Yeray Ruiz", nat: "🇪🇸", age: 22, potential: 73, tecnica: 54, ritmo: 59, adelantamientos: 56, mental: 50, adaptabilidad: 50, fisico: 55, number: 72 },
      { name: "Juanes Rivera", nat: "🇨🇴", age: 19, potential: 69, tecnica: 48, ritmo: 54, adelantamientos: 46, mental: 44, adaptabilidad: 45, fisico: 45, number: 84 },
      { name: "Gabriele Giannini", nat: "🇮🇹", age: 23, potential: 58, tecnica: 45, ritmo: 45, adelantamientos: 51, mental: 43, adaptabilidad: 44, fisico: 48, number: 19 },
    ] },
  { name: "Futurotel Face Racing", logoId: "futurotel_m4", tier: "Puntero", slots: 3, seats: 3, manufacturer: "Yamaha", color: "#5b2c83",
    bike: { aero: 56, chasis: 57, motor: 56, freno: 55, electronica: 56 }, budget: 260000,
    riders: [
      { name: "Jacobo Hinojosa", nat: "🇪🇸", age: 15, potential: 85, tecnica: 59, ritmo: 59, adelantamientos: 58, mental: 48, adaptabilidad: 46, fisico: 54, number: 34 },
      { name: "Filippo Fuligni", nat: "🇮🇹", age: 26, potential: 66, tecnica: 55, ritmo: 53, adelantamientos: 53, mental: 48, adaptabilidad: 48, fisico: 49, number: 11 },
      { name: "Emanuele Andrenacci", nat: "🇮🇹", age: 17, potential: 71, tecnica: 42, ritmo: 44, adelantamientos: 51, mental: 38, adaptabilidad: 38, fisico: 39, number: 51 },
    ] },
  { name: "GV Tamoil Racing", logoId: "gv_tamoil_stk", tier: "Puntero", slots: 5, seats: 5, manufacturer: "Yamaha", color: "#e2001a",
    bike: { aero: 56, chasis: 57, motor: 56, freno: 55, electronica: 56 }, budget: 260000,
    riders: [
      { name: "Blai Trias", nat: "🇪🇸", age: 19, potential: 83, tecnica: 57, ritmo: 52, adelantamientos: 55, mental: 51, adaptabilidad: 50, fisico: 53, number: 62 },
      { name: "Jordi Losada", nat: "🇪🇸", age: 19, potential: 61, tecnica: 42, ritmo: 43, adelantamientos: 49, mental: 41, adaptabilidad: 42, fisico: 41, number: 8 },
      { name: "Alfonso Linares", nat: "🇨🇴", age: 20, potential: 64, tecnica: 45, ritmo: 49, adelantamientos: 48, mental: 40, adaptabilidad: 40, fisico: 42, number: 32 },
      { name: "Filippo Orlandi", nat: "🇮🇹", age: 15, potential: 76, tecnica: 47, ritmo: 47, adelantamientos: 42, mental: 36, adaptabilidad: 37, fisico: 43, number: 90 },
      { name: "Roberto Blázquez", nat: "🇪🇸", age: 16, potential: 67, tecnica: 42, ritmo: 45, adelantamientos: 47, mental: 35, adaptabilidad: 36, fisico: 41, number: 21 },
    ] },
  { name: "Top Surface Aspar Team", logoId: "aspar_junior_mj", tier: "Satélite", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#0099c2",
    bike: { aero: 53, chasis: 54, motor: 53, freno: 52, electronica: 53 }, budget: 200000,
    riders: [
      { name: "Alberto García", photoId: 331, nat: "🇪🇸", age: 17, potential: 64, tecnica: 51, ritmo: 55, adelantamientos: 51, mental: 48, adaptabilidad: 46, fisico: 49, number: 31 },
    ] },
  { name: "MDR Competición", logoId: "mdr_ech", tier: "Satélite", slots: 3, seats: 3, manufacturer: "Yamaha", color: "#5b2c83",
    bike: { aero: 53, chasis: 54, motor: 53, freno: 52, electronica: 53 }, budget: 200000,
    riders: [
      { name: "Miguel Bernal", nat: "🇪🇸", age: 15, potential: 85, tecnica: 53, ritmo: 53, adelantamientos: 54, mental: 41, adaptabilidad: 43, fisico: 50, number: 35 },
      { name: "David Jiménez", nat: "🇪🇸", age: 17, potential: 81, tecnica: 52, ritmo: 54, adelantamientos: 54, mental: 43, adaptabilidad: 45, fisico: 46, number: 37 },
      { name: "Cristian Lolli", nat: "🇮🇹", age: 19, potential: 71, tecnica: 54, ritmo: 51, adelantamientos: 49, mental: 45, adaptabilidad: 45, fisico: 50, number: 29 },
    ] },
  { name: "Ravenol Motorsport by Planam", logoId: "ravenol_planam_stk", tier: "Satélite", slots: 2, seats: 2, manufacturer: "Yamaha", color: "#00529b",
    bike: { aero: 53, chasis: 54, motor: 53, freno: 52, electronica: 53 }, budget: 200000,
    riders: [
      { name: "Mitja Borgelt", nat: "🇩🇪", age: 16, potential: 85, tecnica: 52, ritmo: 53, adelantamientos: 49, mental: 42, adaptabilidad: 44, fisico: 48, number: 57 },
      { name: "Felix Kauertz", nat: "🇩🇪", age: 24, potential: 55, tecnica: 43, ritmo: 46, adelantamientos: 45, mental: 42, adaptabilidad: 43, fisico: 45, number: 36 },
    ] },
  { name: "IUM Motorsports", logoId: "ium_stk", tier: "Satélite", slots: 3, seats: 3, manufacturer: "Yamaha", color: "#263238",
    bike: { aero: 53, chasis: 54, motor: 53, freno: 52, electronica: 53 }, budget: 200000,
    riders: [
      { name: "Bence Kecskés", nat: "🇭🇺", age: 19, potential: 73, tecnica: 48, ritmo: 46, adelantamientos: 52, mental: 42, adaptabilidad: 46, fisico: 48, number: 25 },
      { name: "Diego De Ponte", nat: "🇿🇦", age: 16, potential: 71, tecnica: 43, ritmo: 44, adelantamientos: 50, mental: 35, adaptabilidad: 40, fisico: 40, number: 97 },
      { name: "Tymur Kostin", nat: "🇺🇦", age: 18, potential: 58, tecnica: 42, ritmo: 41, adelantamientos: 41, mental: 35, adaptabilidad: 35, fisico: 40, number: 17 },
    ] },
  { name: "Promoracing Factory Team", logoId: "promoracing_ech", tier: "Satélite", slots: 2, seats: 2, manufacturer: "Yamaha", color: "#ffcc00",
    bike: { aero: 53, chasis: 54, motor: 53, freno: 52, electronica: 53 }, budget: 200000,
    riders: [
      { name: "Gonçalo Capote", nat: "🇵🇹", age: 19, potential: 71, tecnica: 51, ritmo: 49, adelantamientos: 46, mental: 44, adaptabilidad: 42, fisico: 44, number: 76 },
      { name: "Kotaro Uchiumi", nat: "🇯🇵", age: 20, potential: 63, tecnica: 41, ritmo: 48, adelantamientos: 42, mental: 43, adaptabilidad: 42, fisico: 42, number: 91 },
    ] },
  { name: "Zivimotor", logoId: "zivimotor_stk", tier: "Independiente", slots: 2, seats: 2, manufacturer: "Yamaha", color: "#1b5e20",
    bike: { aero: 50, chasis: 51, motor: 50, freno: 49, electronica: 50 }, budget: 150000,
    riders: [
      { name: "Álvaro Díaz", nat: "🇪🇸", age: 22, potential: 59, tecnica: 46, ritmo: 50, adelantamientos: 47, mental: 46, adaptabilidad: 46, fisico: 47, number: 27 },
      { name: "Isaac Rosa", nat: "🇵🇹", age: 24, potential: 53, tecnica: 39, ritmo: 44, adelantamientos: 46, mental: 37, adaptabilidad: 38, fisico: 42, number: 60 },
    ] },
  { name: "Lodisna Team Torrentó", logoId: "lodisna_stk", tier: "Independiente", slots: 2, seats: 2, manufacturer: "Yamaha", color: "#00897b",
    bike: { aero: 50, chasis: 51, motor: 50, freno: 49, electronica: 50 }, budget: 150000,
    riders: [
      { name: "Lorenzo Pontillo", nat: "🇧🇪", age: 17, potential: 74, tecnica: 44, ritmo: 52, adelantamientos: 48, mental: 43, adaptabilidad: 44, fisico: 45, number: 23 },
      { name: "Daniel Lanuza", nat: "🇺🇸", age: 22, potential: 54, tecnica: 45, ritmo: 43, adelantamientos: 39, mental: 38, adaptabilidad: 40, fisico: 41, number: 22 },
    ] },
  { name: "Junior Team Da Corsa", logoId: "dacorsa_stk", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#c62828",
    bike: { aero: 50, chasis: 51, motor: 50, freno: 49, electronica: 50 }, budget: 150000,
    riders: [
      { name: "Sarthak Chavan", nat: "🇮🇳", age: 19, potential: 69, tecnica: 42, ritmo: 43, adelantamientos: 48, mental: 42, adaptabilidad: 43, fisico: 46, number: 75 },
    ] },
  { name: "BRS - Brechon Racing School", logoId: "brs_m4", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#283593",
    bike: { aero: 50, chasis: 51, motor: 50, freno: 49, electronica: 50 }, budget: 150000,
    riders: [
      { name: "Matthias Rostagni", nat: "🇫🇷", age: 18, potential: 66, tecnica: 45, ritmo: 46, adelantamientos: 43, mental: 40, adaptabilidad: 39, fisico: 45, number: 13 },
    ] },
  { name: "Wójcik Racing Team", logoId: "wojcik_stk", tier: "Independiente", slots: 2, seats: 2, manufacturer: "Honda", color: "#d32f2f",
    bike: { aero: 50, chasis: 51, motor: 50, freno: 49, electronica: 50 }, budget: 150000,
    riders: [
      { name: "Mateusz Molik", nat: "🇵🇱", age: 19, potential: 68, tecnica: 48, ritmo: 45, adelantamientos: 41, mental: 43, adaptabilidad: 43, fisico: 44, number: 7 },
      { name: "Bartosz Bambecki", nat: "🇵🇱", age: 16, potential: 66, tecnica: 41, ritmo: 45, adelantamientos: 47, mental: 34, adaptabilidad: 34, fisico: 39, number: 59 },
    ] },
  { name: "JDO Racing Team", logoId: "jdo_ech", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#7a0019",
    bike: { aero: 50, chasis: 51, motor: 50, freno: 49, electronica: 50 }, budget: 150000,
    riders: [
      { name: "Adrián Torrelo", nat: "🇪🇸", age: 16, potential: 69, tecnica: 44, ritmo: 48, adelantamientos: 43, mental: 38, adaptabilidad: 37, fisico: 42, number: 54 },
    ] },
  { name: "VP3 Racing Team by Ilusion Racing", logoId: "ilusion_m4", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Honda", color: "#7b1fa2",
    bike: { aero: 50, chasis: 51, motor: 50, freno: 49, electronica: 50 }, budget: 150000,
    riders: [
      { name: "Vasilis Panteleakis", nat: "🇬🇷", age: 18, potential: 64, tecnica: 44, ritmo: 45, adelantamientos: 41, mental: 39, adaptabilidad: 36, fisico: 41, number: 3 },
    ] },
  { name: "CIP Green Power Junior Team", logoId: "cip_junior_mj", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#43a047",
    bike: { aero: 50, chasis: 51, motor: 50, freno: 49, electronica: 50 }, budget: 150000,
    riders: [
      { name: "Cristian D'Arliano", nat: "🇮🇹", age: 19, potential: 62, tecnica: 41, ritmo: 44, adelantamientos: 39, mental: 40, adaptabilidad: 36, fisico: 40, number: 26 },
    ] },
];

/** Inscritos de la Stock ECh 2026 que no puntuaron: libres, como reserva. */
export const STOCKECH_FREE_AGENTS = [
  { name: "Ola Granshagen", nat: "🇳🇴", age: 18, potential: 59, tecnica: 41, ritmo: 42, adelantamientos: 39, mental: 36, adaptabilidad: 36, fisico: 40, number: 38 },
  { name: "Fran Ruiz", nat: "🇪🇸", age: 20, potential: 56, tecnica: 40, ritmo: 40, adelantamientos: 43, mental: 37, adaptabilidad: 36, fisico: 38, number: 96 },
  { name: "Juan Pablo Telo", nat: "🇻🇪", age: 15, potential: 67, tecnica: 45, ritmo: 42, adelantamientos: 38, mental: 32, adaptabilidad: 34, fisico: 37, number: 12 },
  { name: "Ricardo Rodriguez", nat: "🇲🇽", age: 17, potential: 61, tecnica: 37, ritmo: 41, adelantamientos: 46, mental: 31, adaptabilidad: 36, fisico: 37, number: 95 },
  { name: "Luis Miguel López", nat: "🇪🇸", age: 15, potential: 69, tecnica: 40, ritmo: 40, adelantamientos: 42, mental: 30, adaptabilidad: 33, fisico: 37, number: 43 },
  { name: "Giacomo Baratti", nat: "🇮🇹", age: 17, potential: 60, tecnica: 41, ritmo: 41, adelantamientos: 38, mental: 33, adaptabilidad: 33, fisico: 36, number: 49 },
];
