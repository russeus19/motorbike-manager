/**
 * Personal técnico real en los puestos clave (temporada 2026):
 * directores técnicos de las fábricas de MotoGP y jefes de mecánicos de
 * MotoGP y WorldSBK, emparejados con su piloto por nombre. El resto del
 * personal se genera. Los atributos son valoraciones del juego.
 *
 * Fuentes: motogp.com («MotoGP crew chiefs: who's with who in 2026?»),
 * worldsbk.com (cambios de jefes técnicos 2026), anuncios de HRC,
 * Aprilia y Yamaha sobre sus directores técnicos.
 */

// Director técnico por equipo (nombre del equipo en data/teamsMotoGP.js)
export const REAL_TECH_DIRECTORS = {
  "Ducati Lenovo Team": { name: "Gigi Dall'Igna", nat: "🇮🇹", age: 60, attrs: { conocimiento: 96, innovacion: 97, gestion: 91 } },
  "Aprilia Racing": { name: "Fabiano Sterlacchini", nat: "🇮🇹", age: 52, attrs: { conocimiento: 88, innovacion: 87, gestion: 85 } },
  "Monster Energy Yamaha MotoGP": { name: "Massimo Bartolini", nat: "🇮🇹", age: 50, attrs: { conocimiento: 85, innovacion: 83, gestion: 82 } },
  "Honda HRC Castrol": { name: "Romano Albesiano", nat: "🇮🇹", age: 61, attrs: { conocimiento: 87, innovacion: 84, gestion: 84 } },
};

// Director deportivo (dirección del equipo: fichajes y ojeo) por equipo de
// MotoGP. Fuente: motogp.com, «What Is the Role of a MotoGP Team
// Principal?» (febrero de 2026); Gresini y Pramac, confirmados por Dani.
// Edad = 2026 − año de nacimiento (como los pilotos). Comprobadas en
// Wikipedia: Dall'Igna (1966), Tardozzi (1959), Puig (1967), Nieto (1980),
// Brivio (1964), Cecchinello (1969), Borsoi (1974). Sin fecha pública
// encontrada (aproximadas): Ajo, Meregalli, Bonora, Goyon, Masini y los
// directores técnicos Sterlacchini, Bartolini y Albesiano. Atributos del juego.
export const REAL_SPORTING_DIRECTORS = {
  "Ducati Lenovo Team": { name: "Davide Tardozzi", nat: "🇮🇹", age: 67, attrs: { ojeo: 86, contactos: 90, negociacion: 88 } },
  "Monster Energy Yamaha MotoGP": { name: "Massimo Meregalli", nat: "🇮🇹", age: 60, attrs: { ojeo: 78, contactos: 82, negociacion: 80 } },
  "Honda HRC Castrol": { name: "Alberto Puig", nat: "🇪🇸", age: 59, attrs: { ojeo: 88, contactos: 90, negociacion: 84 } },
  "Red Bull KTM Factory Racing": { name: "Aki Ajo", nat: "🇫🇮", age: 58, attrs: { ojeo: 93, contactos: 88, negociacion: 84 } },
  "Aprilia Racing": { name: "Paolo Bonora", nat: "🇮🇹", age: 55, attrs: { ojeo: 77, contactos: 79, negociacion: 78 } },
  "Pertamina Enduro VR46 Racing Team": { name: "Pablo Nieto", nat: "🇪🇸", age: 46, attrs: { ojeo: 85, contactos: 86, negociacion: 79 } },
  "Trackhouse MotoGP Team": { name: "Davide Brivio", nat: "🇮🇹", age: 62, attrs: { ojeo: 85, contactos: 91, negociacion: 90 } },
  "Honda LCR": { name: "Lucio Cecchinello", nat: "🇮🇹", age: 57, attrs: { ojeo: 80, contactos: 85, negociacion: 87 } },
  "Red Bull KTM Tech3": { name: "Nicolas Goyon", nat: "🇫🇷", age: 42, attrs: { ojeo: 73, contactos: 76, negociacion: 74 } },
  "BK8 Gresini Racing MotoGP": { name: "Michele Masini", nat: "🇮🇹", age: 53, attrs: { ojeo: 79, contactos: 81, negociacion: 78 } },
  "Prima Pramac Yamaha MotoGP": { name: "Gino Borsoi", nat: "🇮🇹", age: 52, attrs: { ojeo: 81, contactos: 83, negociacion: 80 } },
};

// Jefe de mecánicos por piloto (nombre del piloto tal como está en los datos)
export const REAL_CREW_CHIEFS = {
  // MotoGP
  "Marc Márquez": { name: "Marco Rigamonti", nat: "🇮🇹", boost: 8 },
  "Francesco Bagnaia": { name: "Cristian Gabarrini", nat: "🇮🇹", boost: 9 },
  "Álex Márquez": { name: "Donatello Giovanotti", nat: "🇮🇹", boost: 4 },
  "Fermín Aldeguer": { name: "Frankie Carchedi", nat: "🇬🇧", boost: 5 },
  "Fabio Di Giannantonio": { name: "Massimo Branchini", nat: "🇮🇹", boost: 4 },
  "Franco Morbidelli": { name: "Matteo Flamigni", nat: "🇮🇹", boost: 5 },
  "Jorge Martín": { name: "Daniele Romagnoli", nat: "🇮🇹", boost: 7 },
  "Marco Bezzecchi": { name: "Francesco Venturato", nat: "🇮🇹", boost: 4 },
  "Raúl Fernández": { name: "Noé Herrera", nat: "🇪🇸", boost: 3 },
  "Ai Ogura": { name: "Giovanni Mattarollo", nat: "🇮🇹", boost: 3 },
  "Fabio Quartararo": { name: "Diego Gubellini", nat: "🇮🇹", boost: 6 },
  "Álex Rins": { name: "David Muñoz", nat: "🇪🇸", boost: 4 },
  "Toprak Razgatlıoğlu": { name: "Alberto Giribuola", nat: "🇮🇹", boost: 6 },
  "Jack Miller": { name: "Giacomo Guidotti", nat: "🇮🇹", boost: 3 },
  "Pedro Acosta": { name: "Paul Trevathan", nat: "🇦🇺", boost: 7 },
  "Brad Binder": { name: "Phil Marron", nat: "🇬🇧", boost: 5 },
  "Maverick Viñales": { name: "Manuel Cazeaux", nat: "🇫🇷", boost: 4 },
  "Enea Bastianini": { name: "Andrés Madrid", nat: "🇪🇸", boost: 3 },
  "Joan Mir": { name: "Santi Hernández", nat: "🇪🇸", boost: 7 },
  "Luca Marini": { name: "Christian Pupulin", nat: "🇮🇹", boost: 3 },
  "Johann Zarco": { name: "David García", nat: "🇪🇸", boost: 3 },
  "Diogo Moreira": { name: "Klaus Nöhles", nat: "🇩🇪", boost: 2 },
  // WorldSBK
  "Iker Lecuona": { name: "Andrea Oleari", nat: "🇮🇹", boost: 3 },
  "Nicolò Bulega": { name: "Tommaso Raponi", nat: "🇮🇹", boost: 5 },
  "Álvaro Bautista": { name: "Luca Minelli", nat: "🇮🇹", boost: 3 },
  "Yari Montella": { name: "Simone Corsini", nat: "🇮🇹", boost: 2 },
  "Axel Bassani": { name: "Uri Pallarés", nat: "🇪🇸", boost: 4 },
  "Alex Lowes": { name: "Pere Riba", nat: "🇪🇸", boost: 4 },
  "Miguel Oliveira": { name: "Andrew Pitt", nat: "🇦🇺", boost: 4 },
  "Danilo Petrucci": { name: "Marcus Eschenbacher", nat: "🇩🇪", boost: 3 },
  "Garrett Gerloff": { name: "Les Pearson", nat: "🇬🇧", boost: 3 },
  "Andrea Locatelli": { name: "Giulio Nava", nat: "🇮🇹", boost: 3 },
  "Xavi Vierge": { name: "Tom O'Kane", nat: "🇬🇧", boost: 2 },
  "Tarran Mackenzie": { name: "Paolo Zavalloni", nat: "🇮🇹", boost: 2 },
  "Sam Lowes": { name: "Gorka Segura", nat: "🇪🇸", boost: 2 },
  "Stefano Manzi": { name: "Tommaso Noccioli", nat: "🇮🇹", boost: 2 },
  "Bahattin Sofuoğlu": { name: "Federico D'Alessandro", nat: "🇮🇹", boost: 1 },
  "Mattia Rato": { name: "Pietro Cassara", nat: "🇮🇹", boost: 1 },
};
