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
 * existía como libre de Moto2 ECh, pasa a Top Surface Aspar con su
 * foto y la media que le corresponde por su temporada en la Stock. Los que no puntuaron, libres (STOCKECH_FREE_AGENTS;
 * Martim Jesus ya era libre en el juego).
 * Medias según la edad, el potencial y la clasificación final de 2026
 * (Fellon campeón con 117 puntos, Yeray Ruiz 108, Hinojosa 102): entre
 * WorldSPB y Moto2 ECh, siempre por debajo de Moto2 ECh.
 *
 * Edades contadas a 1 de enero de 2026.
 * Fotos: las de 2026. Logos: los equipos que ya estaban en el
 * juego usan el suyo; el resto (`*_stk`), pendientes.
 */
export const STOCKECH_TEAMS_DATA = [
  { name: "SF Racing", logoId: "sf_racing_mj", tier: "Puntero", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#111111",
    bike: { aero: 56, chasis: 57, motor: 56, freno: 55, electronica: 56 }, budget: 260000,
    riders: [
      { name: "Lorenzo Fellon", photoId: 442, nat: "🇫🇷", age: 21, potential: 74, tecnica: 47, ritmo: 52, adelantamientos: 53, mental: 47, adaptabilidad: 47, fisico: 48, number: 5 },
    ] },
  { name: "Team Honda Laglisse FPS", logoId: "laglisse_mj", tier: "Puntero", slots: 3, seats: 3, manufacturer: "Honda", color: "#e4002b",
    bike: { aero: 56, chasis: 57, motor: 56, freno: 55, electronica: 56 }, budget: 260000,
    riders: [
      { name: "Yeray Ruiz", photoId: 443, nat: "🇪🇸", age: 22, potential: 66, tecnica: 47, ritmo: 52, adelantamientos: 49, mental: 43, adaptabilidad: 43, fisico: 48, number: 72 },
      { name: "Juanes Rivera", photoId: 444, nat: "🇨🇴", age: 19, potential: 64, tecnica: 43, ritmo: 49, adelantamientos: 41, mental: 39, adaptabilidad: 40, fisico: 40, number: 84 },
      { name: "Gabriele Giannini", photoId: 445, nat: "🇮🇹", age: 23, potential: 52, tecnica: 39, ritmo: 39, adelantamientos: 45, mental: 37, adaptabilidad: 38, fisico: 42, number: 19 },
    ] },
  { name: "Futurotel Face Racing", logoId: "futurotel_m4", tier: "Puntero", slots: 3, seats: 3, manufacturer: "Yamaha", color: "#5b2c83",
    bike: { aero: 56, chasis: 57, motor: 56, freno: 55, electronica: 56 }, budget: 260000,
    riders: [
      { name: "Jacobo Hinojosa", photoId: 446, nat: "🇪🇸", age: 15, potential: 85, tecnica: 52, ritmo: 52, adelantamientos: 51, mental: 41, adaptabilidad: 39, fisico: 47, number: 34 },
      { name: "Filippo Fuligni", photoId: 447, nat: "🇮🇹", age: 26, potential: 60, tecnica: 49, ritmo: 47, adelantamientos: 47, mental: 42, adaptabilidad: 42, fisico: 43, number: 11 },
      { name: "Emanuele Andrenacci", photoId: 448, nat: "🇮🇹", age: 17, potential: 66, tecnica: 37, ritmo: 39, adelantamientos: 46, mental: 33, adaptabilidad: 33, fisico: 34, number: 51 },
    ] },
  { name: "GV Tamoil Racing", logoId: "gv_tamoil_stk", tier: "Puntero", slots: 5, seats: 5, manufacturer: "Yamaha", color: "#e2001a",
    bike: { aero: 56, chasis: 57, motor: 56, freno: 55, electronica: 56 }, budget: 260000,
    riders: [
      { name: "Blai Trias", photoId: 449, nat: "🇪🇸", age: 19, potential: 77, tecnica: 51, ritmo: 46, adelantamientos: 49, mental: 45, adaptabilidad: 44, fisico: 47, number: 62 },
      { name: "Jordi Losada", photoId: 450, nat: "🇪🇸", age: 19, potential: 56, tecnica: 37, ritmo: 38, adelantamientos: 44, mental: 36, adaptabilidad: 37, fisico: 36, number: 8 },
      { name: "Alfonso Linares", photoId: 451, nat: "🇨🇴", age: 20, potential: 58, tecnica: 39, ritmo: 43, adelantamientos: 42, mental: 34, adaptabilidad: 34, fisico: 36, number: 32 },
      { name: "Filippo Orlandi", photoId: 452, nat: "🇮🇹", age: 15, potential: 70, tecnica: 41, ritmo: 41, adelantamientos: 36, mental: 30, adaptabilidad: 31, fisico: 37, number: 90 },
      { name: "Roberto Blázquez", photoId: 453, nat: "🇪🇸", age: 16, potential: 62, tecnica: 37, ritmo: 40, adelantamientos: 42, mental: 30, adaptabilidad: 31, fisico: 36, number: 21 },
    ] },
  { name: "Top Surface Aspar Team", logoId: "aspar_junior_mj", tier: "Satélite", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#0099c2",
    bike: { aero: 53, chasis: 54, motor: 53, freno: 52, electronica: 53 }, budget: 200000,
    riders: [
      { name: "Alberto García", photoId: 331, nat: "🇪🇸", age: 17, potential: 64, tecnica: 44, ritmo: 50, adelantamientos: 42, mental: 39, adaptabilidad: 41, fisico: 42, number: 31 },
    ] },
  { name: "MDR Competición", logoId: "mdr_ech", tier: "Satélite", slots: 3, seats: 3, manufacturer: "Yamaha", color: "#5b2c83",
    bike: { aero: 53, chasis: 54, motor: 53, freno: 52, electronica: 53 }, budget: 200000,
    riders: [
      { name: "Miguel Bernal", photoId: 454, nat: "🇪🇸", age: 15, potential: 81, tecnica: 46, ritmo: 46, adelantamientos: 47, mental: 34, adaptabilidad: 36, fisico: 43, number: 35 },
      { name: "David Jiménez", photoId: 455, nat: "🇪🇸", age: 17, potential: 75, tecnica: 46, ritmo: 48, adelantamientos: 48, mental: 37, adaptabilidad: 39, fisico: 40, number: 37 },
      { name: "Cristian Lolli", photoId: 456, nat: "🇮🇹", age: 19, potential: 65, tecnica: 48, ritmo: 45, adelantamientos: 43, mental: 39, adaptabilidad: 39, fisico: 44, number: 29 },
    ] },
  { name: "Ravenol Motorsport by Planam", logoId: "ravenol_planam_stk", tier: "Satélite", slots: 2, seats: 2, manufacturer: "Yamaha", color: "#00529b",
    bike: { aero: 53, chasis: 54, motor: 53, freno: 52, electronica: 53 }, budget: 200000,
    riders: [
      { name: "Mitja Borgelt", photoId: 457, nat: "🇩🇪", age: 16, potential: 79, tecnica: 46, ritmo: 47, adelantamientos: 43, mental: 36, adaptabilidad: 38, fisico: 42, number: 57 },
      { name: "Felix Kauertz", photoId: 458, nat: "🇩🇪", age: 24, potential: 49, tecnica: 37, ritmo: 40, adelantamientos: 39, mental: 36, adaptabilidad: 37, fisico: 39, number: 36 },
    ] },
  { name: "IUM Motorsports", logoId: "ium_stk", tier: "Satélite", slots: 3, seats: 3, manufacturer: "Yamaha", color: "#263238",
    bike: { aero: 53, chasis: 54, motor: 53, freno: 52, electronica: 53 }, budget: 200000,
    riders: [
      { name: "Bence Kecskés", photoId: 459, nat: "🇭🇺", age: 19, potential: 67, tecnica: 42, ritmo: 40, adelantamientos: 46, mental: 36, adaptabilidad: 40, fisico: 42, number: 25 },
      { name: "Diego De Ponte", photoId: 460, nat: "🇿🇦", age: 16, potential: 66, tecnica: 38, ritmo: 39, adelantamientos: 45, mental: 30, adaptabilidad: 35, fisico: 35, number: 97 },
      { name: "Tymur Kostin", photoId: 461, nat: "🇺🇦", age: 18, potential: 53, tecnica: 37, ritmo: 36, adelantamientos: 36, mental: 30, adaptabilidad: 30, fisico: 35, number: 17 },
    ] },
  { name: "Promoracing Factory Team", logoId: "promoracing_ech", tier: "Satélite", slots: 2, seats: 2, manufacturer: "Yamaha", color: "#ffcc00",
    bike: { aero: 53, chasis: 54, motor: 53, freno: 52, electronica: 53 }, budget: 200000,
    riders: [
      { name: "Gonçalo Capote", photoId: 462, nat: "🇵🇹", age: 19, potential: 66, tecnica: 46, ritmo: 44, adelantamientos: 41, mental: 39, adaptabilidad: 37, fisico: 39, number: 76 },
      { name: "Kotaro Uchiumi", photoId: 463, nat: "🇯🇵", age: 20, potential: 58, tecnica: 36, ritmo: 43, adelantamientos: 37, mental: 38, adaptabilidad: 37, fisico: 37, number: 91 },
    ] },
  { name: "Zivimotor", logoId: "zivimotor_stk", tier: "Independiente", slots: 2, seats: 2, manufacturer: "Yamaha", color: "#1b5e20",
    bike: { aero: 50, chasis: 51, motor: 50, freno: 49, electronica: 50 }, budget: 150000,
    riders: [
      { name: "Álvaro Díaz", photoId: 464, nat: "🇪🇸", age: 22, potential: 53, tecnica: 40, ritmo: 44, adelantamientos: 41, mental: 40, adaptabilidad: 40, fisico: 41, number: 27 },
      { name: "Isaac Rosa", photoId: 465, nat: "🇵🇹", age: 24, potential: 48, tecnica: 34, ritmo: 39, adelantamientos: 41, mental: 32, adaptabilidad: 33, fisico: 37, number: 60 },
    ] },
  { name: "Lodisna Team Torrentó", logoId: "lodisna_stk", tier: "Independiente", slots: 2, seats: 2, manufacturer: "Yamaha", color: "#00897b",
    bike: { aero: 50, chasis: 51, motor: 50, freno: 49, electronica: 50 }, budget: 150000,
    riders: [
      { name: "Lorenzo Pontillo", photoId: 466, nat: "🇧🇪", age: 17, potential: 68, tecnica: 38, ritmo: 46, adelantamientos: 42, mental: 37, adaptabilidad: 38, fisico: 39, number: 23 },
      { name: "Daniel Lanuza", photoId: 467, nat: "🇺🇸", age: 22, potential: 49, tecnica: 40, ritmo: 38, adelantamientos: 34, mental: 33, adaptabilidad: 35, fisico: 36, number: 22 },
    ] },
  { name: "Junior Team Da Corsa", logoId: "dacorsa_stk", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#c62828",
    bike: { aero: 50, chasis: 51, motor: 50, freno: 49, electronica: 50 }, budget: 150000,
    riders: [
      { name: "Sarthak Chavan", photoId: 468, nat: "🇮🇳", age: 19, potential: 63, tecnica: 36, ritmo: 37, adelantamientos: 42, mental: 36, adaptabilidad: 37, fisico: 40, number: 75 },
    ] },
  { name: "BRS - Brechon Racing School", logoId: "brs_m4", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#283593",
    bike: { aero: 50, chasis: 51, motor: 50, freno: 49, electronica: 50 }, budget: 150000,
    riders: [
      { name: "Matthias Rostagni", photoId: 469, nat: "🇫🇷", age: 18, potential: 61, tecnica: 40, ritmo: 41, adelantamientos: 38, mental: 35, adaptabilidad: 34, fisico: 40, number: 13 },
    ] },
  { name: "Wójcik Racing Team", logoId: "wojcik_stk", tier: "Independiente", slots: 2, seats: 2, manufacturer: "Honda", color: "#d32f2f",
    bike: { aero: 50, chasis: 51, motor: 50, freno: 49, electronica: 50 }, budget: 150000,
    riders: [
      { name: "Mateusz Molik", photoId: 470, nat: "🇵🇱", age: 19, potential: 62, tecnica: 42, ritmo: 39, adelantamientos: 35, mental: 37, adaptabilidad: 37, fisico: 38, number: 7 },
      { name: "Bartosz Bambecki", photoId: 471, nat: "🇵🇱", age: 16, potential: 60, tecnica: 35, ritmo: 39, adelantamientos: 41, mental: 28, adaptabilidad: 28, fisico: 33, number: 59 },
    ] },
  { name: "JDO Racing Team", logoId: "jdo_ech", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#7a0019",
    bike: { aero: 50, chasis: 51, motor: 50, freno: 49, electronica: 50 }, budget: 150000,
    riders: [
      { name: "Adrián Torrelo", photoId: 472, nat: "🇪🇸", age: 16, potential: 63, tecnica: 38, ritmo: 42, adelantamientos: 37, mental: 32, adaptabilidad: 31, fisico: 36, number: 54 },
    ] },
  { name: "VP3 Racing Team by Ilusion Racing", logoId: "ilusion_m4", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Honda", color: "#7b1fa2",
    bike: { aero: 50, chasis: 51, motor: 50, freno: 49, electronica: 50 }, budget: 150000,
    riders: [
      { name: "Vasilis Panteleakis", photoId: 473, nat: "🇬🇷", age: 18, potential: 59, tecnica: 39, ritmo: 40, adelantamientos: 36, mental: 34, adaptabilidad: 31, fisico: 36, number: 3 },
    ] },
  { name: "CIP Green Power Junior Team", logoId: "cip_junior_mj", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Yamaha", color: "#43a047",
    bike: { aero: 50, chasis: 51, motor: 50, freno: 49, electronica: 50 }, budget: 150000,
    riders: [
      { name: "Cristian D'Arliano", photoId: 474, nat: "🇮🇹", age: 19, potential: 57, tecnica: 36, ritmo: 39, adelantamientos: 34, mental: 35, adaptabilidad: 31, fisico: 35, number: 26 },
    ] },
];

/** Inscritos de la Stock ECh 2026 que no puntuaron: libres, como reserva. */
export const STOCKECH_FREE_AGENTS = [
  { name: "Ola Granshagen", photoId: 475, nat: "🇳🇴", age: 18, potential: 54, tecnica: 36, ritmo: 37, adelantamientos: 34, mental: 31, adaptabilidad: 31, fisico: 35, number: 38 },
  { name: "Fran Ruiz", photoId: 476, nat: "🇪🇸", age: 20, potential: 51, tecnica: 35, ritmo: 35, adelantamientos: 38, mental: 32, adaptabilidad: 31, fisico: 33, number: 96 },
  { name: "Juan Pablo Telo", photoId: 477, nat: "🇻🇪", age: 15, potential: 62, tecnica: 40, ritmo: 37, adelantamientos: 33, mental: 27, adaptabilidad: 29, fisico: 32, number: 12 },
  { name: "Ricardo Rodriguez", photoId: 478, nat: "🇲🇽", age: 17, potential: 56, tecnica: 32, ritmo: 36, adelantamientos: 41, mental: 26, adaptabilidad: 31, fisico: 32, number: 95 },
  { name: "Luis Miguel López", photoId: 479, nat: "🇪🇸", age: 15, potential: 64, tecnica: 35, ritmo: 35, adelantamientos: 37, mental: 25, adaptabilidad: 28, fisico: 32, number: 43 },
  { name: "Giacomo Baratti", photoId: 480, nat: "🇮🇹", age: 17, potential: 55, tecnica: 36, ritmo: 36, adelantamientos: 33, mental: 28, adaptabilidad: 28, fisico: 31, number: 49 },
];
