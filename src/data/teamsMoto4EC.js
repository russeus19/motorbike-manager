/**
 * FIM MotoJunior — Moto4 European Cup (temporada 2026).
 *
 * El escalón anterior a Moto3 Junior: chavales de 13 a 17 años con la
 * Honda NSF250R. Los mejores dan el salto a Moto3 Junior (o directamente
 * a Moto3) y el resto sigue en la Cup o busca sitio en WorldSPB.
 *
 * Parrilla: las 80 fichas oficiales de 2026, cada una en su equipo
 * (Mathias Tamburini sigue en Moto3 Junior). Medias según la edad, el
 * potencial y la clasificación final de 2026 (Álvaro Lucas campeón con
 * 196 puntos, Pritelli 190, Cubeles 131); por debajo de Moto3 Junior.
 * Los que no puntuaron, según su edad.
 *
 * Edades contadas a 1 de enero de 2026.
 * Fotos: las de 2026 (David Gomez y Miguel Roig Quero, pendientes). Logos: los equipos que ya
 * estaban en el juego usan el suyo; el resto (`*_m4`), pendientes.
 * Tier según los puntos de sus pilotos en 2026.
 */
export const MOTO4EC_TEAMS_DATA = [
  { name: "Team Echovit Pasini Racing", logoId: "pasini_mj", tier: "Puntero", slots: 3, seats: 3, manufacturer: "Honda", color: "#00a650",
    bike: { aero: 61, chasis: 62, motor: 61, freno: 60, electronica: 61 }, budget: 200000,
    riders: [
      { name: "Lorenzo Pritelli", photoId: 333, nat: "🇮🇹", age: 15, potential: 86, tecnica: 48, ritmo: 48, adelantamientos: 53, mental: 42, adaptabilidad: 47, fisico: 44, number: 67 },
      { name: "Leonardo Casadei", photoId: 334, nat: "🇮🇹", age: 14, potential: 75, tecnica: 43, ritmo: 43, adelantamientos: 41, mental: 36, adaptabilidad: 36, fisico: 35, number: 40 },
      { name: "Cristian Borrelli", photoId: 335, nat: "🇮🇹", age: 16, potential: 66, tecnica: 41, ritmo: 40, adelantamientos: 48, mental: 38, adaptabilidad: 39, fisico: 40, number: 7 },
    ] },
  { name: "CFMoto Aspar Junior Team", logoId: "aspar_junior_mj", tier: "Puntero", slots: 2, seats: 2, manufacturer: "Honda", color: "#0099c2",
    bike: { aero: 61, chasis: 62, motor: 61, freno: 60, electronica: 61 }, budget: 200000,
    riders: [
      { name: "Álvaro Lucas", photoId: 336, nat: "🇪🇸", age: 15, potential: 89, tecnica: 52, ritmo: 50, adelantamientos: 49, mental: 44, adaptabilidad: 48, fisico: 45, number: 46 },
      { name: "Enzo Zaragoza", photoId: 337, nat: "🇪🇸", age: 13, potential: 79, tecnica: 39, ritmo: 42, adelantamientos: 45, mental: 32, adaptabilidad: 35, fisico: 35, number: 85 },
    ] },
  { name: "AC Racing Team", logoId: "ac_racing_mj", tier: "Puntero", slots: 4, seats: 4, manufacturer: "Honda", color: "#ff6600",
    bike: { aero: 61, chasis: 62, motor: 61, freno: 60, electronica: 61 }, budget: 200000,
    riders: [
      { name: "Mateo Marulanda", photoId: 338, nat: "🇨🇴", age: 15, potential: 83, tecnica: 50, ritmo: 46, adelantamientos: 46, mental: 40, adaptabilidad: 40, fisico: 42, number: 27 },
      { name: "Mikey Lou Sanchez", photoId: 339, nat: "🇺🇸", age: 15, potential: 68, tecnica: 38, ritmo: 41, adelantamientos: 42, mental: 30, adaptabilidad: 32, fisico: 33, number: 55 },
      { name: "Leonardo Pierluigi Martinazzi", photoId: 340, nat: "🇮🇹", age: 15, potential: 62, tecnica: 37, ritmo: 39, adelantamientos: 40, mental: 31, adaptabilidad: 30, fisico: 33, number: 2 },
      { name: "Vincenzo Di Veroli", photoId: 341, nat: "🇮🇹", age: 14, potential: 64, tecnica: 37, ritmo: 40, adelantamientos: 34, mental: 30, adaptabilidad: 27, fisico: 30, number: 84 },
    ] },
  { name: "Frando Racing VHC Team", logoId: "frando_mj", tier: "Puntero", slots: 4, seats: 4, manufacturer: "Honda", color: "#1d3f8f",
    bike: { aero: 61, chasis: 62, motor: 61, freno: 60, electronica: 61 }, budget: 200000,
    riders: [
      { name: "Ignacio Galán", photoId: 342, nat: "🇪🇸", age: 16, potential: 71, tecnica: 45, ritmo: 46, adelantamientos: 44, mental: 36, adaptabilidad: 40, fisico: 41, number: 23 },
      { name: "Eneko Osorio", photoId: 343, nat: "🇪🇸", age: 15, potential: 71, tecnica: 38, ritmo: 42, adelantamientos: 46, mental: 35, adaptabilidad: 35, fisico: 38, number: 94 },
      { name: "David Sánchez", photoId: 344, nat: "🇪🇸", age: 15, potential: 65, tecnica: 38, ritmo: 40, adelantamientos: 42, mental: 30, adaptabilidad: 35, fisico: 37, number: 21 },
      { name: "Afonso Almeida", photoId: 345, nat: "🇵🇹", age: 16, potential: 61, tecnica: 38, ritmo: 37, adelantamientos: 37, mental: 32, adaptabilidad: 32, fisico: 34, number: 10 },
    ] },
  { name: "Snipers Igax Team", logoId: "snipers_mj", tier: "Puntero", slots: 3, seats: 3, manufacturer: "Honda", color: "#e30613",
    bike: { aero: 60, chasis: 61, motor: 60, freno: 59, electronica: 60 }, budget: 200000,
    riders: [
      { name: "Fynn Kratochwil", photoId: 346, nat: "🇩🇪", age: 15, potential: 78, tecnica: 46, ritmo: 44, adelantamientos: 44, mental: 43, adaptabilidad: 40, fisico: 41, number: 20 },
      { name: "Jonathan Ramila", photoId: 347, nat: "🇪🇸", age: 13, potential: 79, tecnica: 38, ritmo: 44, adelantamientos: 40, mental: 34, adaptabilidad: 32, fisico: 34, number: 22 },
      { name: "Álex Debón", photoId: 348, nat: "🇪🇸", age: 14, potential: 68, tecnica: 39, ritmo: 44, adelantamientos: 37, mental: 31, adaptabilidad: 30, fisico: 35, number: 96 },
    ] },
  { name: "Team Impala Honda", logoId: "impala_m4", tier: "Puntero", slots: 2, seats: 2, manufacturer: "Honda", color: "#d7141a",
    bike: { aero: 60, chasis: 61, motor: 60, freno: 59, electronica: 60 }, budget: 200000,
    riders: [
      { name: "Víctor Cubeles", photoId: 349, nat: "🇪🇸", age: 15, potential: 80, tecnica: 47, ritmo: 47, adelantamientos: 45, mental: 42, adaptabilidad: 40, fisico: 43, number: 53 },
      { name: "Eric Ruz", photoId: 350, nat: "🇪🇸", age: 15, potential: 60, tecnica: 38, ritmo: 37, adelantamientos: 34, mental: 30, adaptabilidad: 31, fisico: 34, number: 89 },
    ] },
  { name: "Leopard Junior", logoId: "leopard", tier: "Puntero", slots: 4, seats: 4, manufacturer: "Honda", color: "#00a0de",
    bike: { aero: 60, chasis: 61, motor: 60, freno: 59, electronica: 60 }, budget: 200000,
    riders: [
      { name: "Edoardo Savino", photoId: 351, nat: "🇮🇹", age: 14, potential: 88, tecnica: 50, ritmo: 51, adelantamientos: 47, mental: 39, adaptabilidad: 42, fisico: 41, number: 31 },
      { name: "Oliver Cantos", photoId: 352, nat: "🇪🇸", age: 15, potential: 66, tecnica: 37, ritmo: 39, adelantamientos: 43, mental: 29, adaptabilidad: 34, fisico: 34, number: 11 },
      { name: "Kevin Cancellieri", photoId: 353, nat: "🇮🇹", age: 14, potential: 60, tecnica: 32, ritmo: 32, adelantamientos: 28, mental: 26, adaptabilidad: 25, fisico: 25, number: 5 },
      { name: "Ziven Rozul Abiy Salim", photoId: 354, nat: "🇮🇩", age: 14, potential: 60, tecnica: 29, ritmo: 30, adelantamientos: 38, mental: 26, adaptabilidad: 25, fisico: 26, number: 37 },
    ] },
  { name: "SIC - GRYD Racing", logoId: "sic_gryd_m4", tier: "Satélite", slots: 1, seats: 1, manufacturer: "Honda", color: "#f2c500",
    bike: { aero: 56, chasis: 57, motor: 56, freno: 55, electronica: 56 }, budget: 150000,
    riders: [
      { name: "Qabil Irfan", photoId: 355, nat: "🇲🇾", age: 13, potential: 79, tecnica: 45, ritmo: 47, adelantamientos: 42, mental: 35, adaptabilidad: 35, fisico: 36, number: 4 },
    ] },
  { name: "Honda Asia-Dream Racing Junior Team", logoId: "asia_dream_mj", tier: "Satélite", slots: 4, seats: 4, manufacturer: "Honda", color: "#cc0000",
    bike: { aero: 56, chasis: 57, motor: 56, freno: 55, electronica: 56 }, budget: 150000,
    riders: [
      { name: "Alfonsi Daquigan", photoId: 356, nat: "🇵🇭", age: 16, potential: 69, tecnica: 41, ritmo: 45, adelantamientos: 42, mental: 35, adaptabilidad: 38, fisico: 39, number: 51 },
      { name: "Kotaro Togashi", photoId: 357, nat: "🇯🇵", age: 14, potential: 63, tecnica: 37, ritmo: 37, adelantamientos: 35, mental: 32, adaptabilidad: 29, fisico: 28, number: 56 },
      { name: "Aeimnoi Pongkhun", photoId: 358, nat: "🇹🇭", age: 15, potential: 56, tecnica: 27, ritmo: 35, adelantamientos: 32, mental: 26, adaptabilidad: 27, fisico: 27, number: 81 },
      { name: "Noprutpong Bunprawes", photoId: 359, nat: "🇹🇭", age: 17, potential: 51, tecnica: 32, ritmo: 38, adelantamientos: 34, mental: 31, adaptabilidad: 30, fisico: 33, number: 98 },
    ] },
  { name: "JEG Take Off GP", logoId: "jeg_takeoff_m4", tier: "Satélite", slots: 3, seats: 3, manufacturer: "Honda", color: "#0057b8",
    bike: { aero: 56, chasis: 57, motor: 56, freno: 55, electronica: 56 }, budget: 150000,
    riders: [
      { name: "Evan Boxberger", photoId: 360, nat: "🇫🇷", age: 16, potential: 61, tecnica: 38, ritmo: 39, adelantamientos: 45, mental: 35, adaptabilidad: 33, fisico: 38, number: 36 },
      { name: "Antoine Nativi", photoId: 361, nat: "🇫🇷", age: 16, potential: 59, tecnica: 34, ritmo: 37, adelantamientos: 43, mental: 31, adaptabilidad: 35, fisico: 36, number: 9 },
      { name: "Florian François", photoId: 362, nat: "🇫🇷", age: 13, potential: 61, tecnica: 33, ritmo: 31, adelantamientos: 25, mental: 22, adaptabilidad: 22, fisico: 23, number: 90 },
    ] },
  { name: "British Talent Team - GRYD Racing", logoId: "british_talent_mj", tier: "Satélite", slots: 1, seats: 1, manufacturer: "Honda", color: "#012169",
    bike: { aero: 56, chasis: 57, motor: 56, freno: 55, electronica: 56 }, budget: 150000,
    riders: [
      { name: "Ethan Sparks", photoId: 363, nat: "🇬🇧", age: 15, potential: 69, tecnica: 45, ritmo: 40, adelantamientos: 39, mental: 34, adaptabilidad: 35, fisico: 35, number: 62 },
    ] },
  { name: "Fullmoto AC Racing Junior Team", logoId: "fullmoto_m4", tier: "Satélite", slots: 4, seats: 4, manufacturer: "Honda", color: "#ff8c1a",
    bike: { aero: 56, chasis: 57, motor: 56, freno: 55, electronica: 56 }, budget: 150000,
    riders: [
      { name: "Alessio Arnold", photoId: 364, nat: "🇨🇭", age: 15, potential: 69, tecnica: 39, ritmo: 40, adelantamientos: 40, mental: 34, adaptabilidad: 34, fisico: 35, number: 38 },
      { name: "Tom Rolin", photoId: 365, nat: "🇧🇪", age: 16, potential: 51, tecnica: 34, ritmo: 32, adelantamientos: 31, mental: 26, adaptabilidad: 29, fisico: 28, number: 19 },
      { name: "Daniel Climent", photoId: 366, nat: "🇪🇸", age: 13, potential: 61, tecnica: 30, ritmo: 31, adelantamientos: 33, mental: 23, adaptabilidad: 25, fisico: 26, number: 29 },
      { name: "Joel Mora", photoId: 367, nat: "🇷🇴", age: 15, potential: 56, tecnica: 29, ritmo: 34, adelantamientos: 31, mental: 26, adaptabilidad: 27, fisico: 27, number: 77 },
    ] },
  { name: "Futurotel Face Racing", logoId: "futurotel_m4", tier: "Satélite", slots: 2, seats: 2, manufacturer: "Honda", color: "#5b2c83",
    bike: { aero: 56, chasis: 57, motor: 56, freno: 55, electronica: 56 }, budget: 150000,
    riders: [
      { name: "Rafael Budginaite", photoId: 368, nat: "🇱🇹", age: 13, potential: 74, tecnica: 42, ritmo: 39, adelantamientos: 35, mental: 30, adaptabilidad: 32, fisico: 32, number: 34 },
      { name: "Samuel Castiblanques", photoId: 369, nat: "🇪🇸", age: 16, potential: 57, tecnica: 33, ritmo: 38, adelantamientos: 38, mental: 31, adaptabilidad: 33, fisico: 31, number: 59 },
    ] },
  { name: "Team Honda Laglisse FPS", logoId: "laglisse_mj", tier: "Satélite", slots: 3, seats: 3, manufacturer: "Honda", color: "#e4002b",
    bike: { aero: 56, chasis: 57, motor: 56, freno: 55, electronica: 56 }, budget: 150000,
    riders: [
      { name: "Izan Rodriguez", photoId: 370, nat: "🇪🇸", age: 15, potential: 64, tecnica: 39, ritmo: 38, adelantamientos: 37, mental: 35, adaptabilidad: 35, fisico: 32, number: 49 },
      { name: "Jose Reyes", photoId: 371, nat: "🇪🇸", age: 13, potential: 65, tecnica: 32, ritmo: 39, adelantamientos: 35, mental: 29, adaptabilidad: 28, fisico: 29, number: 26 },
      { name: "Nicolás Jiménez", photoId: 372, nat: "🇪🇸", age: 14, potential: 60, tecnica: 31, ritmo: 35, adelantamientos: 30, mental: 26, adaptabilidad: 27, fisico: 25, number: 83 },
    ] },
  { name: "ETG Racing", logoId: "etg_m4", tier: "Satélite", slots: 4, seats: 4, manufacturer: "Honda", color: "#222222",
    bike: { aero: 56, chasis: 57, motor: 56, freno: 55, electronica: 56 }, budget: 150000,
    riders: [
      { name: "Andrzej Kupczyński", photoId: 373, nat: "🇵🇱", age: 13, potential: 73, tecnica: 37, ritmo: 41, adelantamientos: 37, mental: 28, adaptabilidad: 30, fisico: 31, number: 68 },
      { name: "Tian Krsevan", photoId: 374, nat: "🇸🇮", age: 14, potential: 60, tecnica: 31, ritmo: 34, adelantamientos: 31, mental: 28, adaptabilidad: 24, fisico: 26, number: 3 },
      { name: "Pedro Matos", photoId: 375, nat: "🇵🇹", age: 15, potential: 55, tecnica: 31, ritmo: 33, adelantamientos: 28, mental: 27, adaptabilidad: 28, fisico: 27, number: 39 },
      { name: "Iker Rodriguez", photoId: 376, nat: "🇪🇸", age: 14, potential: 56, tecnica: 33, ritmo: 33, adelantamientos: 30, mental: 22, adaptabilidad: 23, fisico: 27, number: 60 },
    ] },
  { name: "Team Altogo", logoId: "altogo_m4", tier: "Satélite", slots: 1, seats: 1, manufacturer: "Honda", color: "#00838f",
    bike: { aero: 56, chasis: 57, motor: 56, freno: 55, electronica: 56 }, budget: 150000,
    riders: [
      { name: "David Peris", photoId: 377, nat: "🇪🇸", age: 13, potential: 68, tecnica: 40, ritmo: 37, adelantamientos: 33, mental: 30, adaptabilidad: 28, fisico: 30, number: 41 },
    ] },
  { name: "Buccimoto", logoId: "buccimoto_m4", tier: "Independiente", slots: 3, seats: 3, manufacturer: "Honda", color: "#c8102e",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 110000,
    riders: [
      { name: "Gabriel Tesini", photoId: 378, nat: "🇸🇲", age: 16, potential: 55, tecnica: 33, ritmo: 42, adelantamientos: 34, mental: 32, adaptabilidad: 30, fisico: 33, number: 47 },
      { name: "Davide Dotta", photoId: 379, nat: "🇨🇭", age: 13, potential: 57, tecnica: 31, ritmo: 30, adelantamientos: 27, mental: 22, adaptabilidad: 24, fisico: 22, number: 52 },
      { name: "Lorenzo Fino", photoId: 380, nat: "🇮🇹", age: 14, potential: 56, tecnica: 30, ritmo: 37, adelantamientos: 31, mental: 25, adaptabilidad: 26, fisico: 25, number: 73 },
    ] },
  { name: "Mass Sports Racing by JRP Motorsport", logoId: "mass_jrp_m4", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Honda", color: "#3a3a3a",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 110000,
    riders: [
      { name: "Anina Urlass", photoId: 381, nat: "🇩🇪", gender: "F", age: 15, potential: 56, tecnica: 31, ritmo: 32, adelantamientos: 38, mental: 25, adaptabilidad: 25, fisico: 29, number: 6 },
    ] },
  { name: "Ilusion Racing", logoId: "ilusion_m4", tier: "Independiente", slots: 6, seats: 6, manufacturer: "Honda", color: "#7b1fa2",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 110000,
    riders: [
      { name: "Nikola Miroslavov", photoId: 382, nat: "🇧🇬", age: 16, potential: 49, tecnica: 29, ritmo: 33, adelantamientos: 35, mental: 29, adaptabilidad: 29, fisico: 31, number: 8 },
      { name: "Cesc Obiol", photoId: 383, nat: "🇪🇸", age: 13, potential: 63, tecnica: 30, ritmo: 34, adelantamientos: 34, mental: 22, adaptabilidad: 24, fisico: 24, number: 15 },
      { name: "Marco Holt", photoId: 384, nat: "🇬🇧", age: 13, potential: 59, tecnica: 31, ritmo: 29, adelantamientos: 34, mental: 18, adaptabilidad: 22, fisico: 22, number: 16 },
      { name: "Roman Durdis", photoId: 385, nat: "🇨🇿", age: 14, potential: 60, tecnica: 34, ritmo: 32, adelantamientos: 28, mental: 27, adaptabilidad: 26, fisico: 27, number: 71 },
      { name: "David Gomez", nat: "🇪🇸", age: 14, potential: 60, tecnica: 32, ritmo: 30, adelantamientos: 31, mental: 27, adaptabilidad: 24, fisico: 24, number: 92 },
      { name: "Alexandre Cabá", photoId: 386, nat: "🇵🇹", age: 13, potential: 63, tecnica: 31, ritmo: 34, adelantamientos: 32, mental: 20, adaptabilidad: 20, fisico: 25, number: 97 },
    ] },
  { name: "MTA Junior Team", logoId: "mta_junior_mj", tier: "Independiente", slots: 2, seats: 2, manufacturer: "Honda", color: "#0b3d91",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 110000,
    riders: [
      { name: "Sebastian Ferrucci", photoId: 387, nat: "🇵🇱", age: 14, potential: 56, tecnica: 27, ritmo: 34, adelantamientos: 29, mental: 23, adaptabilidad: 23, fisico: 26, number: 12 },
      { name: "Archie Schmidt", photoId: 388, nat: "🇦🇺", age: 16, potential: 51, tecnica: 30, ritmo: 34, adelantamientos: 27, mental: 26, adaptabilidad: 28, fisico: 29, number: 69 },
    ] },
  { name: "Dubbink TT Junior Sports", logoId: "dubbink_m4", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Honda", color: "#ff6a00",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 110000,
    riders: [
      { name: "Luuk Borggreve", photoId: 389, nat: "🇳🇱", age: 14, potential: 57, tecnica: 34, ritmo: 33, adelantamientos: 28, mental: 25, adaptabilidad: 23, fisico: 25, number: 13 },
    ] },
  { name: "F. Koch Rennsport", logoId: "koch_mj", tier: "Independiente", slots: 2, seats: 2, manufacturer: "Honda", color: "#ffd100",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 110000,
    riders: [
      { name: "Smilla Göttlich", photoId: 390, nat: "🇩🇪", gender: "F", age: 14, potential: 55, tecnica: 29, ritmo: 35, adelantamientos: 28, mental: 21, adaptabilidad: 23, fisico: 26, number: 14 },
      { name: "Jaden Immanuel", photoId: 391, nat: "🇮🇳", age: 13, potential: 63, tecnica: 28, ritmo: 32, adelantamientos: 31, mental: 24, adaptabilidad: 23, fisico: 24, number: 93 },
    ] },
  { name: "Larresport", logoId: "larresport_mj", tier: "Independiente", slots: 2, seats: 2, manufacturer: "Honda", color: "#0066b3",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 110000,
    riders: [
      { name: "Thias Wenzel", photoId: 392, nat: "🇩🇪", age: 17, potential: 49, tecnica: 34, ritmo: 34, adelantamientos: 35, mental: 27, adaptabilidad: 32, fisico: 30, number: 17 },
      { name: "Valdemar Mellgren", photoId: 393, nat: "🇸🇪", age: 17, potential: 46, tecnica: 31, ritmo: 33, adelantamientos: 35, mental: 31, adaptabilidad: 31, fisico: 31, number: 50 },
    ] },
  { name: "AGR Team", logoId: "agr_mj", tier: "Independiente", slots: 2, seats: 2, manufacturer: "Honda", color: "#0055a4",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 110000,
    riders: [
      { name: "Luuk de Vries", photoId: 394, nat: "🇳🇱", age: 14, potential: 55, tecnica: 29, ritmo: 34, adelantamientos: 29, mental: 24, adaptabilidad: 23, fisico: 23, number: 24 },
      { name: "Hayato Chishiki", photoId: 395, nat: "🇯🇵", age: 14, potential: 60, tecnica: 28, ritmo: 29, adelantamientos: 37, mental: 25, adaptabilidad: 22, fisico: 27, number: 88 },
    ] },
  { name: "Team Monlau Motul", logoId: "monlau_mj", tier: "Independiente", slots: 2, seats: 2, manufacturer: "Honda", color: "#d71920",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 110000,
    riders: [
      { name: "Nolann Macary", photoId: 396, nat: "🇫🇷", age: 14, potential: 60, tecnica: 30, ritmo: 33, adelantamientos: 38, mental: 23, adaptabilidad: 26, fisico: 24, number: 25 },
      { name: "Leonardo Fabio Cabrera", photoId: 397, nat: "🇪🇸", age: 14, potential: 57, tecnica: 26, ritmo: 31, adelantamientos: 28, mental: 25, adaptabilidad: 26, fisico: 26, number: 91 },
    ] },
  { name: "JEG Racing", logoId: "jeg_racing_mj", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Honda", color: "#003da5",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 110000,
    riders: [
      { name: "Marc Antoine Audard", photoId: 398, nat: "🇫🇷", age: 16, potential: 54, tecnica: 31, ritmo: 32, adelantamientos: 37, mental: 25, adaptabilidad: 29, fisico: 32, number: 28 },
    ] },
  { name: "Mir Racing Aspar Cup Team", logoId: "mir_aspar_m4", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Honda", color: "#00a3e0",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 110000,
    riders: [
      { name: "Miguel Roig Quero", nat: "🇪🇸", age: 14, potential: 58, tecnica: 28, ritmo: 35, adelantamientos: 27, mental: 26, adaptabilidad: 25, fisico: 27, number: 30 },
    ] },
  { name: "Over Track Racing", logoId: "overtrack_m4", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Honda", color: "#444f5a",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 110000,
    riders: [
      { name: "Matteo Berger", photoId: 399, nat: "🇫🇷", age: 16, potential: 53, tecnica: 35, ritmo: 32, adelantamientos: 31, mental: 29, adaptabilidad: 29, fisico: 30, number: 32 },
    ] },
  { name: "RC113 Reparto Corse", logoId: "rc113_m4", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Honda", color: "#b71c1c",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 110000,
    riders: [
      { name: "Mattia Rutigliano", photoId: 400, nat: "🇮🇹", age: 15, potential: 55, tecnica: 31, ritmo: 36, adelantamientos: 30, mental: 25, adaptabilidad: 26, fisico: 26, number: 42 },
    ] },
  { name: "We Race - POS Corse", logoId: "werace_m4", tier: "Independiente", slots: 2, seats: 2, manufacturer: "Honda", color: "#1565c0",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 110000,
    riders: [
      { name: "Luca Rizzi", photoId: 401, nat: "🇮🇹", age: 13, potential: 64, tecnica: 32, ritmo: 32, adelantamientos: 33, mental: 21, adaptabilidad: 25, fisico: 25, number: 43 },
      { name: "Alessio Paglioni", photoId: 402, nat: "🇮🇹", age: 16, potential: 49, tecnica: 32, ritmo: 36, adelantamientos: 31, mental: 26, adaptabilidad: 30, fisico: 31, number: 64 },
    ] },
  { name: "SM Corse - GEA Motorsport", logoId: "smcorse_m4", tier: "Independiente", slots: 3, seats: 3, manufacturer: "Honda", color: "#c62828",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 110000,
    riders: [
      { name: "Matteo Agostino", photoId: 403, nat: "🇮🇹", age: 13, potential: 60, tecnica: 34, ritmo: 29, adelantamientos: 27, mental: 23, adaptabilidad: 25, fisico: 24, number: 45 },
      { name: "Julia Jantarska", photoId: 404, nat: "🇵🇱", gender: "F", age: 13, potential: 61, tecnica: 31, ritmo: 30, adelantamientos: 34, mental: 24, adaptabilidad: 26, fisico: 23, number: 72 },
      { name: "Matteo Masili", photoId: 405, nat: "🇮🇹", age: 17, potential: 46, tecnica: 34, ritmo: 32, adelantamientos: 31, mental: 29, adaptabilidad: 33, fisico: 33, number: 99 },
    ] },
  { name: "Aipar", logoId: "aipar_m4", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Honda", color: "#2e7d32",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 110000,
    riders: [
      { name: "Andres Garcia", photoId: 406, nat: "🇪🇸", age: 15, potential: 56, tecnica: 34, ritmo: 37, adelantamientos: 31, mental: 26, adaptabilidad: 25, fisico: 27, number: 48 },
    ] },
  { name: "GRYD Racing", logoId: "gryd_m4", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Honda", color: "#f2c500",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 110000,
    riders: [
      { name: "Judd Plaisted", photoId: 407, nat: "🇦🇺", age: 13, potential: 59, tecnica: 27, ritmo: 31, adelantamientos: 34, mental: 22, adaptabilidad: 23, fisico: 25, number: 61 },
    ] },
  { name: "Lucky Racing", logoId: "lucky_m4", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Honda", color: "#0a8f3c",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 110000,
    riders: [
      { name: "Teerin Jacob Fleming", photoId: 408, nat: "🇹🇭", age: 15, potential: 52, tecnica: 31, ritmo: 34, adelantamientos: 29, mental: 25, adaptabilidad: 26, fisico: 29, number: 66 },
    ] },
  { name: "BRS - Brechon Racing School", logoId: "brs_m4", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Honda", color: "#283593",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 110000,
    riders: [
      { name: "Gabriel Pio", photoId: 409, nat: "🇫🇷", age: 15, potential: 55, tecnica: 33, ritmo: 33, adelantamientos: 31, mental: 28, adaptabilidad: 28, fisico: 27, number: 70 },
    ] },
  { name: "Kiefer Racing", logoId: "kiefer_m4", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Honda", color: "#0d47a1",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 110000,
    riders: [
      { name: "Siegert Robin", photoId: 410, nat: "🇩🇪", age: 15, potential: 51, tecnica: 35, ritmo: 31, adelantamientos: 29, mental: 27, adaptabilidad: 25, fisico: 27, number: 75 },
    ] },
];
