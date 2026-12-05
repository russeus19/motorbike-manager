/**
 * FIM MotoJunior — Moto3 Junior World Championship (temporada 2026).
 *
 * Equipos con sus plazas reales (`seats`, de 1 a 3: los pilotos que llevaron de forma
 * regular en 2026; los que solo corrieron alguna ronda suelta quedan
 * libres). Las medias salen de la edad, el potencial y la clasificación
 * final de 2026 (campeón Carlos Cano, 199 puntos; Karpushin 168;
 * Pugliese 161), por debajo de Moto3 y a la altura de WorldSPB.
 *
 * Ya existían en el juego y se quedan donde estaban: Beñat Fernández
 * (WorldSPB) y Eduardo Gutiérrez (libre).
 *
 * Edades confirmadas (Wikipedia, motogp.com, prensa): Cano, Karpushin,
 * Ramadhipa, Ogiwara, D. González, Abruzzo y Pugliese. El resto son
 * estimaciones (fimmotojunior.com no se pudo leer); se corrigen aquí.
 * Los fichajes reales para Moto3 2027 (Pugliese, Zanni, D. González,
 * Bujosa, K. Daniel Jr., Da Costa, Planques, Cano y Bellon) pesan en su
 * potencial: los equipos del Mundial ya han apostado por ellos.
 *
 * Fotos: mientras no estén las reales, cara genérica de su región
 * (photoId "regen/..."). Logos: pendientes.
 *
 * Tier según la clasificación de equipos: Puntero los 4 primeros,
 * Satélite los 7 siguientes, Independiente el resto.
 */
export const MOTO3JUNIOR_TEAMS_DATA = [
  { name: "CFMoto Aspar Junior Team", logoId: "aspar_junior_mj", tier: "Puntero", slots: 3, seats: 3, manufacturer: "CFMoto", color: "#0099c2",
    bike: { aero: 70, chasis: 71, motor: 70, freno: 69, electronica: 70 }, budget: 460000,
    riders: [
      { name: "Yaroslav Karpushin", photoId: "regen/asia_oriental/15", nat: "🇰🇬", age: 16, potential: 84, tecnica: 60, ritmo: 67, adelantamientos: 63, mental: 55, adaptabilidad: 57, fisico: 58, number: 17 },
      { name: "Giulio Pugliese", photoId: "regen/europa_occidental/7", nat: "🇮🇹", age: 17, potential: 82, tecnica: 65, ritmo: 63, adelantamientos: 61, mental: 57, adaptabilidad: 55, fisico: 59, number: 31 },
      { name: "Carlos Cano", photoId: "regen/europa_occidental/17", nat: "🇪🇸", age: 16, potential: 92, tecnica: 63, ritmo: 67, adelantamientos: 64, mental: 58, adaptabilidad: 59, fisico: 61, number: 71 },
    ] },
  { name: "Honda Asia-Dream Racing Junior Team", logoId: "asia_dream_mj", tier: "Puntero", slots: 2, seats: 2, manufacturer: "Honda", color: "#e4002b",
    bike: { aero: 67, chasis: 68, motor: 67, freno: 66, electronica: 67 }, budget: 420000,
    riders: [
      { name: "Kiandra Ramadhipa", photoId: "regen/sudeste_asiatico/4", nat: "🇮🇩", age: 16, potential: 82, tecnica: 61, ritmo: 62, adelantamientos: 64, mental: 52, adaptabilidad: 53, fisico: 56, number: 32 },
      { name: "Kiattisak Singhapong", photoId: "regen/sudeste_asiatico/11", nat: "🇹🇭", age: 18, potential: 74, tecnica: 57, ritmo: 60, adelantamientos: 57, mental: 54, adaptabilidad: 50, fisico: 52, number: 85 },
    ] },
  { name: "Team Monlau Motul", logoId: "monlau_mj", tier: "Puntero", slots: 3, seats: 3, manufacturer: "Honda", color: "#d9001b",
    bike: { aero: 66, chasis: 67, motor: 66, freno: 65, electronica: 66 }, budget: 400000,
    riders: [
      { name: "Travis Borg", photoId: "regen/europa_occidental/20", nat: "🇲🇹", age: 16, potential: 84, tecnica: 58, ritmo: 62, adelantamientos: 56, mental: 53, adaptabilidad: 54, fisico: 53, number: 23 },
      { name: "Marianos Nikolis", photoId: "regen/oceania/5", nat: "🇦🇺", age: 16, potential: 67, tecnica: 47, ritmo: 43, adelantamientos: 52, mental: 37, adaptabilidad: 42, fisico: 43, number: 37 },
      { name: "Kerman Tinez", photoId: "regen/latinoamerica/18", nat: "🇻🇪", age: 15, potential: 75, tecnica: 50, ritmo: 54, adelantamientos: 48, mental: 46, adaptabilidad: 44, fisico: 46, number: 77 },
    ] },
  { name: "AC Racing Team", logoId: "ac_racing_mj", tier: "Puntero", slots: 3, seats: 3, manufacturer: "KTM", color: "#ff6600",
    bike: { aero: 65, chasis: 66, motor: 65, freno: 64, electronica: 65 }, budget: 380000,
    riders: [
      { name: "David González", photoId: "regen/europa_occidental/19", nat: "🇪🇸", age: 18, potential: 77, tecnica: 55, ritmo: 56, adelantamientos: 59, mental: 50, adaptabilidad: 51, fisico: 53, number: 11 },
      { name: "Fernando Bujosa", photoId: "regen/europa_occidental/3", nat: "🇪🇸", age: 16, potential: 88, tecnica: 61, ritmo: 60, adelantamientos: 63, mental: 52, adaptabilidad: 53, fisico: 59, number: 69 },
      { name: "Mathias Tamburini", photoId: "regen/europa_occidental/17", nat: "🇮🇹", age: 15, potential: 65, tecnica: 45, ritmo: 42, adelantamientos: 39, mental: 35, adaptabilidad: 36, fisico: 37, number: 95 },
    ] },
  { name: "Asia Talent Team", logoId: "asia_talent_mj", tier: "Satélite", slots: 1, seats: 1, manufacturer: "Honda", color: "#c8102e",
    bike: { aero: 63, chasis: 64, motor: 63, freno: 62, electronica: 63 }, budget: 330000,
    riders: [
      { name: "Ryota Ogiwara", photoId: "regen/asia_oriental/15", nat: "🇯🇵", age: 17, potential: 79, tecnica: 58, ritmo: 57, adelantamientos: 55, mental: 52, adaptabilidad: 53, fisico: 55, number: 97 },
    ] },
  { name: "Momoven Racing", logoId: "momoven_mj", tier: "Satélite", slots: 3, seats: 3, manufacturer: "KTM", color: "#1e2a78",
    bike: { aero: 62, chasis: 63, motor: 62, freno: 61, electronica: 62 }, budget: 320000,
    riders: [
      { name: "Guillem Planques", photoId: "regen/europa_occidental/7", nat: "🇫🇷", age: 16, potential: 80, tecnica: 55, ritmo: 58, adelantamientos: 53, mental: 48, adaptabilidad: 48, fisico: 50, number: 24 },
      { name: "Fabio Pilato", photoId: "regen/europa_occidental/17", nat: "🇫🇷", age: 15, potential: 61, tecnica: 45, ritmo: 38, adelantamientos: 39, mental: 33, adaptabilidad: 34, fisico: 33, number: 34 },
      { name: "Leonardo Zanni", photoId: "regen/europa_occidental/18", nat: "🇮🇹", age: 16, potential: 79, tecnica: 58, ritmo: 58, adelantamientos: 53, mental: 53, adaptabilidad: 48, fisico: 54, number: 57 },
    ] },
  { name: "MTA Junior Team", logoId: "mta_junior_mj", tier: "Satélite", slots: 2, seats: 2, manufacturer: "KTM", color: "#00a3e0",
    bike: { aero: 61, chasis: 62, motor: 61, freno: 60, electronica: 61 }, budget: 300000,
    riders: [
      { name: "Tibor Varga", photoId: "regen/europa_este_balcanes/10", nat: "🇭🇺", age: 17, potential: 64, tecnica: 42, ritmo: 41, adelantamientos: 45, mental: 36, adaptabilidad: 36, fisico: 40, number: 47 },
      { name: "Matteo Gabarrini", photoId: "regen/europa_occidental/4", nat: "🇮🇹", age: 15, potential: 75, tecnica: 54, ritmo: 50, adelantamientos: 51, mental: 48, adaptabilidad: 44, fisico: 47, number: 81 },
    ] },
  { name: "JEG Racing", logoId: "jeg_racing_mj", tier: "Satélite", slots: 2, seats: 2, manufacturer: "KTM", color: "#2b2b2b",
    bike: { aero: 60, chasis: 61, motor: 60, freno: 59, electronica: 60 }, budget: 290000,
    riders: [
      { name: "Henri Mignot", photoId: "regen/europa_occidental/14", nat: "🇫🇷", age: 15, potential: 63, tecnica: 41, ritmo: 45, adelantamientos: 41, mental: 35, adaptabilidad: 31, fisico: 35, number: 27 },
      { name: "David Da Costa", photoId: "regen/europa_occidental/16", nat: "🇫🇷", age: 16, potential: 77, tecnica: 50, ritmo: 53, adelantamientos: 55, mental: 47, adaptabilidad: 45, fisico: 50, number: 72 },
    ] },
  { name: "CIP Green Power Junior Team", logoId: "cip_junior_mj", tier: "Satélite", slots: 2, seats: 2, manufacturer: "KTM", color: "#3aaa35",
    bike: { aero: 60, chasis: 61, motor: 60, freno: 59, electronica: 60 }, budget: 280000,
    riders: [
      { name: "Sullivan Mounsey", photoId: "regen/europa_central/11", nat: "🇬🇧", age: 17, potential: 63, tecnica: 44, ritmo: 49, adelantamientos: 43, mental: 40, adaptabilidad: 41, fisico: 41, number: 4 },
      { name: "Enzo Bellon", photoId: "regen/europa_occidental/12", nat: "🇫🇷", age: 16, potential: 74, tecnica: 53, ritmo: 52, adelantamientos: 46, mental: 46, adaptabilidad: 45, fisico: 46, number: 33 },
    ] },
  { name: "AGR Team", logoId: "agr_mj", tier: "Satélite", slots: 2, seats: 2, manufacturer: "KTM", color: "#0055a4",
    bike: { aero: 59, chasis: 60, motor: 59, freno: 58, electronica: 59 }, budget: 270000,
    riders: [
      { name: "Kgopotso Mononyane", photoId: "regen/sudafrica/15", nat: "🇿🇦", age: 18, potential: 64, tecnica: 49, ritmo: 50, adelantamientos: 46, mental: 46, adaptabilidad: 42, fisico: 43, number: 45 },
      { name: "Seiryu Ikegami", photoId: "regen/asia_oriental/1", nat: "🇯🇵", age: 15, potential: 67, tecnica: 40, ritmo: 44, adelantamientos: 43, mental: 38, adaptabilidad: 37, fisico: 38, number: 74 },
    ] },
  { name: "American Talent Team – GRYD Racing", logoId: "american_talent_mj", tier: "Satélite", slots: 2, seats: 2, manufacturer: "Honda", color: "#b22234",
    bike: { aero: 59, chasis: 60, motor: 59, freno: 58, electronica: 59 }, budget: 270000,
    riders: [
      { name: "Evan Belford", photoId: "regen/europa_central/10", nat: "🇬🇧", age: 16, potential: 64, tecnica: 46, ritmo: 43, adelantamientos: 49, mental: 37, adaptabilidad: 37, fisico: 40, number: 52 },
      { name: "Kristian Daniel Jr.", photoId: "regen/norteamerica/14", nat: "🇺🇸", age: 16, potential: 78, tecnica: 52, ritmo: 52, adelantamientos: 56, mental: 44, adaptabilidad: 46, fisico: 50, number: 70 },
    ] },
  { name: "British Talent Team", logoId: "british_talent_mj", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Honda", color: "#012169",
    bike: { aero: 58, chasis: 59, motor: 58, freno: 57, electronica: 58 }, budget: 240000,
    riders: [
      { name: "Filip Surowiak", photoId: "regen/europa_central/1", nat: "🇬🇧", age: 15, potential: 66, tecnica: 44, ritmo: 44, adelantamientos: 40, mental: 38, adaptabilidad: 37, fisico: 37, number: 75 },
    ] },
  { name: "Snipers Igax Team", logoId: "snipers_mj", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Honda", color: "#f2c200",
    bike: { aero: 57, chasis: 58, motor: 57, freno: 56, electronica: 57 }, budget: 230000,
    riders: [
      { name: "Álex Longarela", photoId: "regen/europa_occidental/17", nat: "🇪🇸", age: 14, potential: 66, tecnica: 42, ritmo: 40, adelantamientos: 46, mental: 29, adaptabilidad: 31, fisico: 34, number: 49 },
    ] },
  { name: "Team Laglisse", logoId: "laglisse_mj", tier: "Independiente", slots: 1, seats: 1, manufacturer: "Husqvarna", color: "#1b2a4a",
    bike: { aero: 56, chasis: 57, motor: 56, freno: 55, electronica: 56 }, budget: 220000,
    riders: [
      { name: "Leonardo Abruzzo", photoId: "regen/europa_occidental/18", nat: "🇮🇹", age: 19, potential: 60, tecnica: 51, ritmo: 48, adelantamientos: 48, mental: 43, adaptabilidad: 41, fisico: 45, number: 25 },
    ] },
  { name: "Frando Racing VHC Team MSI", logoId: "frando_mj", tier: "Independiente", slots: 1, seats: 1, manufacturer: "KTM", color: "#6b1f7a",
    bike: { aero: 56, chasis: 57, motor: 56, freno: 55, electronica: 56 }, budget: 210000,
    riders: [
      { name: "Gonzalo Pérez", photoId: "regen/europa_occidental/16", nat: "🇪🇸", age: 15, potential: 68, tecnica: 41, ritmo: 47, adelantamientos: 41, mental: 40, adaptabilidad: 39, fisico: 38, number: 12 },
    ] },
  { name: "Team Echovit Pasini Racing", logoId: "pasini_mj", tier: "Independiente", slots: 1, seats: 1, manufacturer: "KTM", color: "#e2001a",
    bike: { aero: 55, chasis: 56, motor: 55, freno: 54, electronica: 55 }, budget: 200000,
    riders: [
      { name: "Erik Michielon", photoId: "regen/europa_occidental/8", nat: "🇮🇹", age: 17, potential: 62, tecnica: 45, ritmo: 48, adelantamientos: 42, mental: 41, adaptabilidad: 38, fisico: 44, number: 21 },
    ] },
  { name: "Larresport", logoId: "larresport_mj", tier: "Independiente", slots: 1, seats: 1, manufacturer: "KTM", color: "#0072ce",
    bike: { aero: 54, chasis: 55, motor: 54, freno: 53, electronica: 54 }, budget: 190000,
    riders: [
      { name: "Rémy Sanjuan", photoId: "regen/europa_occidental/3", nat: "🇫🇷", age: 15, potential: 68, tecnica: 48, ritmo: 44, adelantamientos: 43, mental: 39, adaptabilidad: 37, fisico: 41, number: 99 },
    ] },
  { name: "SF Racing", logoId: "sf_racing_mj", tier: "Independiente", slots: 1, seats: 1, manufacturer: "KTM", color: "#111111",
    bike: { aero: 54, chasis: 55, motor: 54, freno: 53, electronica: 54 }, budget: 190000,
    riders: [
      { name: "Levi Russo", photoId: "regen/oceania/3", nat: "🇦🇺", age: 15, potential: 64, tecnica: 43, ritmo: 41, adelantamientos: 45, mental: 34, adaptabilidad: 31, fisico: 34, number: 73 },
    ] },
  { name: "Eagle-1", logoId: "eagle1_mj", tier: "Independiente", slots: 1, seats: 1, manufacturer: "KTM", color: "#7a7a7a",
    bike: { aero: 53, chasis: 54, motor: 53, freno: 52, electronica: 53 }, budget: 180000,
    riders: [
      { name: "Edoardo Bertola", photoId: "regen/europa_occidental/12", nat: "🇮🇹", age: 16, potential: 58, tecnica: 39, ritmo: 42, adelantamientos: 40, mental: 36, adaptabilidad: 33, fisico: 38, number: 8 },
    ] },
  { name: "F. Koch Rennsport", logoId: "koch_mj", tier: "Independiente", slots: 1, seats: 1, manufacturer: "KTM", color: "#ffd100",
    bike: { aero: 53, chasis: 54, motor: 53, freno: 52, electronica: 53 }, budget: 180000,
    riders: [
      { name: "Loris Schönrock", photoId: "regen/europa_central/18", nat: "🇩🇪", age: 16, potential: 58, tecnica: 42, ritmo: 42, adelantamientos: 36, mental: 33, adaptabilidad: 36, fisico: 33, number: 2 },
    ] },
  { name: "Lula's Team", logoId: "lulas_mj", tier: "Independiente", slots: 1, seats: 1, manufacturer: "KTM", color: "#ffdd00",
    bike: { aero: 52, chasis: 53, motor: 52, freno: 51, electronica: 52 }, budget: 170000,
    riders: [
      { name: "Alberto Enríquez", photoId: "regen/latinoamerica/1", nat: "🇪🇨", age: 15, potential: 62, tecnica: 40, ritmo: 42, adelantamientos: 46, mental: 34, adaptabilidad: 31, fisico: 35, number: 26 },
    ] },
];

/** Pilotos de Moto3 Junior 2026 sin plaza fija al empezar (corrieron
 * alguna ronda suelta): entran en la bolsa de libres. */
export const MOTO3JUNIOR_FREE_AGENTS = [
  { name: "Johnny Garness", photoId: "regen/europa_central/7", nat: "🇬🇧", age: 15, potential: 62, tecnica: 40, ritmo: 42, adelantamientos: 40, mental: 35, adaptabilidad: 33, fisico: 32, number: 55 },
  { name: "Pablo Olivares", photoId: "regen/europa_occidental/12", nat: "🇪🇸", age: 15, potential: 63, tecnica: 40, ritmo: 43, adelantamientos: 41, mental: 35, adaptabilidad: 36, fisico: 33, number: 18 },
];
