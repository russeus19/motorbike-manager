/**
 * Personal técnico real en los puestos clave (temporada 2026): directores
 * técnicos y deportivos por categoría y equipo, y jefes de mecánicos
 * emparejados con su piloto por nombre. El resto del personal se genera.
 * Los atributos son valoraciones del juego: `attrs` fijos o `boost` sobre
 * la calidad del equipo. Sin `age`, la edad se genera.
 *
 * Fuentes: motogp.com («MotoGP crew chiefs: who's with who in 2026?»),
 * worldsbk.com (cambios de jefes técnicos 2026), anuncios de HRC,
 * Aprilia y Yamaha sobre sus directores técnicos y la hoja
 * «personal_equipos_2026» de Dani (webs de los equipos) para Moto2,
 * Moto3, WorldSBK, WorldSSP, WorldSPB y WorldWCR. Una persona que trabaja
 * en dos equipos está solo en el de la categoría superior.
 */

// Director técnico por categoría y equipo (nombre del equipo en data/teams*.js)
export const REAL_TECH_DIRECTORS = {
  motogp: {
  "Ducati Lenovo Team": { name: "Gigi Dall'Igna", nat: "🇮🇹", age: 60, attrs: { conocimiento: 96, innovacion: 97, gestion: 91 } },
  "Aprilia Racing": { name: "Fabiano Sterlacchini", nat: "🇮🇹", age: 52, attrs: { conocimiento: 88, innovacion: 87, gestion: 85 } },
  "Monster Energy Yamaha MotoGP": { name: "Massimo Bartolini", nat: "🇮🇹", age: 50, attrs: { conocimiento: 85, innovacion: 83, gestion: 82 } },
  "Honda HRC Castrol": { name: "Romano Albesiano", nat: "🇮🇹", age: 61, attrs: { conocimiento: 87, innovacion: 84, gestion: 84 } },
  },
  moto2: {
    "Elf Marc VDS Racing Team": { name: "Patrick Kramer", nat: "🇩🇪", boost: 3 },
  },
  moto3: {
    "Leopard Racing": { name: "Christian Lundberg", nat: "🇸🇪", boost: 3 },
    "LevelUp – MTA": { name: "Federico Fergnani", nat: "🇮🇹", boost: 2 },
  },
  superbikes: {
    "Aruba.it Racing – Ducati": { name: "Giacomo Guffanti", nat: "🇮🇹", boost: 5 },
    "bimota by Kawasaki Racing Team": { name: "Àlvar Garriga", nat: "🇪🇸", boost: 4 },
    "MGM Optical Express Racing": { name: "Paolo Piazza", nat: "🇮🇹", boost: 2 },
    "ROKiT BMW Motorrad WorldSBK Team": { name: "Christian Gonschor", nat: "🇩🇪", boost: 4 },
  },
  supersport: {
    "Motozoo by Madforce Dubai": { name: "Andrea Caprani", nat: "🇮🇹", boost: 2 },
  },
};

// Director deportivo (dirección del equipo: fichajes y ojeo) por equipo de
// MotoGP. Fuente: motogp.com, «What Is the Role of a MotoGP Team
// Principal?» (febrero de 2026); Gresini y Pramac, confirmados por Dani.
// Edad = 2026 − año de nacimiento (como los pilotos). Comprobadas en
// Wikipedia: Dall'Igna (1966), Tardozzi (1959), Puig (1967), Nieto (1980),
// Brivio (1964), Cecchinello (1969), Borsoi (1974). Ajo, Meregalli,
// Bonora, Goyon y Masini, edades que dio Dani. Aproximadas: los directores
// técnicos Sterlacchini, Bartolini y Albesiano. Atributos del juego.
export const REAL_SPORTING_DIRECTORS = {
  motogp: {
  "Ducati Lenovo Team": { name: "Davide Tardozzi", nat: "🇮🇹", age: 67, attrs: { ojeo: 86, contactos: 90, negociacion: 88 } },
  "Monster Energy Yamaha MotoGP": { name: "Massimo Meregalli", nat: "🇮🇹", age: 55, attrs: { ojeo: 78, contactos: 82, negociacion: 80 } },
  "Honda HRC Castrol": { name: "Alberto Puig", nat: "🇪🇸", age: 59, attrs: { ojeo: 88, contactos: 90, negociacion: 84 } },
  "Red Bull KTM Factory Racing": { name: "Aki Ajo", nat: "🇫🇮", age: 58, attrs: { ojeo: 93, contactos: 88, negociacion: 84 } },
  "Aprilia Racing": { name: "Paolo Bonora", nat: "🇮🇹", age: 48, attrs: { ojeo: 77, contactos: 79, negociacion: 78 } },
  "Pertamina Enduro VR46 Racing Team": { name: "Pablo Nieto", nat: "🇪🇸", age: 46, attrs: { ojeo: 85, contactos: 86, negociacion: 79 } },
  "Trackhouse MotoGP Team": { name: "Davide Brivio", nat: "🇮🇹", age: 62, attrs: { ojeo: 85, contactos: 91, negociacion: 90 } },
  "Honda LCR": { name: "Lucio Cecchinello", nat: "🇮🇹", age: 57, attrs: { ojeo: 80, contactos: 85, negociacion: 87 } },
  "Red Bull KTM Tech3": { name: "Nicolas Goyon", nat: "🇫🇷", age: 47, attrs: { ojeo: 73, contactos: 76, negociacion: 74 } },
  "BK8 Gresini Racing MotoGP": { name: "Michele Masini", nat: "🇮🇹", age: 38, attrs: { ojeo: 79, contactos: 81, negociacion: 78 } },
  "Prima Pramac Yamaha MotoGP": { name: "Gino Borsoi", nat: "🇮🇹", age: 52, attrs: { ojeo: 81, contactos: 83, negociacion: 80 } },
  },
  // Resto de categorías: team managers de la hoja de Dani. Edades de
  // Wikipedia donde están (De Angelis 1984, Terol 1988, Aoyama 1981,
  // Locatelli 1974, Niklas Ajo 1994, Giugliano 1989); el resto, generadas.
  moto2: {
    "Blu Cru Pramac Yamaha Moto2": { name: "Alex De Angelis", nat: "🇸🇲", age: 42, boost: 3 },
    "Elf Marc VDS Racing Team": { name: "Marina Rossi", nat: "🇮🇹", boost: 3 },
    "CFMoto Inde Aspar Team": { name: "Nico Terol", nat: "🇪🇸", age: 38, boost: 3 },
    "Idemitsu Honda Team Asia": { name: "Hiroshi Aoyama", nat: "🇯🇵", age: 45, boost: 3 },
    "Italjet Gresini Moto2": { name: "Luca Gresini", nat: "🇮🇹", boost: 2 },
    "Klint Racing Team": { name: "Martina Cuzari", nat: "🇮🇹", boost: 1 },
    "Momoven Idrofoglia RW Racing Team": { name: "Javi Martínez", nat: "🇪🇸", boost: 1 },
    "QJMotor – Pont Grup – MSi": { name: "Óscar Manzano", nat: "🇪🇸", boost: 2 },
    "Red Bull KTM Ajo": { name: "Niklas Ajo", nat: "🇫🇮", age: 32, boost: 4 },
    "Reds Racing": { name: "Roberto Locatelli", nat: "🇮🇹", age: 52, boost: 2 },
  },
  moto3: {
    "LevelUp – MTA": { name: "Alessandro Tonucci", nat: "🇮🇹", boost: 2 },
    "Liqui Moly Dynavolt Intact GP": { name: "Peter Öttl", nat: "🇩🇪", boost: 4 },
    "Aeon Credit – MT Helmets – MSi": { name: "Jordi Gatell", nat: "🇪🇸", boost: 2 },
    "Rivacold Snipers Team": { name: "Mirko Cecchini", nat: "🇮🇹", boost: 1 },
  },
  superbikes: {
    "Aruba.it Racing – Ducati": { name: "Serafino Foti", nat: "🇮🇹", boost: 5 },
    "bimota by Kawasaki Racing Team": { name: "Guim Roda", nat: "🇪🇸", boost: 4 },
    "GYTR GRT Yamaha WorldSBK Team": { name: "Simone Bustreo", nat: "🇮🇹", boost: 3 },
    "Honda HRC": { name: "Yuji Mori", nat: "🇯🇵", boost: 3 },
    "Motocorsa Racing": { name: "Lorenzo Mauri", nat: "🇮🇹", boost: 1 },
    "Motoxracing WorldSBK Team": { name: "Sandro Carusi", nat: "🇮🇹", boost: 1 },
    "Team Goeleven": { name: "Denis Sacchetti", nat: "🇮🇹", boost: 2 },
  },
  supersport: {
    "D34G WorldSSP Racing Team": { name: "Davide Giugliano", nat: "🇮🇹", age: 37, boost: 2 },
    "EAB Racing Team": { name: "Pjotr Groenenberg", nat: "🇳🇱", boost: 1 },
    "Zxmoto Factory Evan Bros Racing": { name: "Fabio Evangelista", nat: "🇮🇹", boost: 3 },
    "Ecosantagata Althea Racing Team": { name: "Moreno Coppola", nat: "🇮🇹", boost: 2 },
    "Feel Racing WorldSSP Team": { name: "Alberto Casolari", nat: "🇮🇹", boost: 1 },
    "GMT94 Yamaha": { name: "Christophe Guyot", nat: "🇫🇷", boost: 3 },
    "Motozoo by Madforce Dubai": { name: "Fabio Uccelli", nat: "🇮🇹", boost: 1 },
    "Pata Yamaha Ten Kate Racing": { name: "Ronald ten Kate", nat: "🇳🇱", boost: 4 },
    "PTR Triumph Factory Racing": { name: "Simon Buckmaster", nat: "🇬🇧", boost: 3 },
    "Renzi Corse": { name: "Stefano Renzi", nat: "🇮🇹", boost: 1 },
    "VFT Racing Yamaha": { name: "Fabio Menghi", nat: "🇮🇹", boost: 2 },
  },
  sportbike: {
    "Deza–Box 77 Racing Team": { name: "Luis Castro", nat: "🇪🇸", boost: 1 },
    "MTM Kawasaki": { name: "Ludo Van der Veken", nat: "🇧🇪", boost: 2 },
  },
  worldwcr: {
    "Monster Energy Crescent Yamaha": { name: "Paul Denning", nat: "🇬🇧", boost: 3 },
  },
};

// Jefe de mecánicos por piloto (nombre del piloto tal como está en los datos)
export const REAL_CREW_CHIEFS = {
  // MotoGP
  "Marc Márquez": { name: "Marco Rigamonti", nat: "🇮🇹", boost: 8 },
  "Francesco Bagnaia": { name: "Cristian Gabarrini", nat: "🇮🇹", age: 54, boost: 9 },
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
  "Axel Bassani": { name: "Uri Pallarès", nat: "🇪🇸", boost: 4 },
  "Alex Lowes": { name: "Pere Riba", nat: "🇪🇸", boost: 4 },
  "Miguel Oliveira": { name: "Andrew Pitt", nat: "🇦🇺", boost: 4 },
  "Danilo Petrucci": { name: "Marcus Eschenbacher", nat: "🇩🇪", boost: 3 },
  "Garrett Gerloff": { name: "Les Pearson", nat: "🇬🇧", boost: 3 },
  "Andrea Locatelli": { name: "Emanuele Martinelli", nat: "🇮🇹", boost: 3 },
  "Xavi Vierge": { name: "Tom O'Kane", nat: "🇬🇧", boost: 2 },
  "Tarran Mackenzie": { name: "Paolo Zavalloni", nat: "🇮🇹", boost: 2 },
  "Sam Lowes": { name: "Gorka Segura", nat: "🇪🇸", boost: 2 },
  "Stefano Manzi": { name: "Tommaso Noccioli", nat: "🇮🇹", boost: 2 },
  "Bahattin Sofuoğlu": { name: "Federico D'Alessandro", nat: "🇮🇹", boost: 1 },
  "Mattia Rato": { name: "Pietro Cassara", nat: "🇮🇹", boost: 1 },
  // Moto2, Moto3, WorldSBK y WorldSSP (hoja de Dani: «Jefatura técnica de box»)
  "Alberto Ferrández": { name: "Luca Capocchiano", nat: "🇮🇹", boost: 2 },
  "Izan Guevara": { name: "Sergio Borrull Mulero", nat: "🇪🇸", boost: 2 },
  "Daniel Holgado": { name: "Davide Tagliatesta", nat: "🇮🇹", boost: 2 },
  "David Alonso": { name: "Mauri Soli", nat: "🇮🇹", boost: 3 },
  "Deniz Öncü": { name: "Massimo Capanna", nat: "🇮🇹", boost: 2 },
  "Arón Canet": { name: "Norman Rank", nat: "🇩🇪", boost: 3 },
  "Zonta van den Goorbergh": { name: "Javier Álvarez", nat: "🇪🇸", boost: 2 },
  "Ayumu Sasaki": { name: "Stefan Kurfiss", nat: "🇩🇪", boost: 2 },
  "José Antonio Rueda": { name: "Jordi Gallardo", nat: "🇪🇸", boost: 3 },
  "Collin Veijer": { name: "Naoya Kaneko", nat: "🇯🇵", boost: 3 },
  "Marco Morelli": { name: "Alessandro Tognelli", nat: "🇮🇹", boost: 2 },
  "Máximo Quiles": { name: "Daniel Barba", nat: "🇪🇸", boost: 2 },
  "Adrián Cruces": { name: "Enrique Quijal Valero", nat: "🇪🇸", boost: 1 },
  "Scott Ogden": { name: "Josep Millan Martinez Diaz", nat: "🇪🇸", boost: 1 },
  "Álvaro Carpe": { name: "Albo Iotti", nat: "🇮🇹", boost: 3 },
  "Brian Uriarte": { name: "Miguel Ángel Arias", nat: "🇪🇸", boost: 2 },
  "Remy Gardner": { name: "Damiano Evangelisti", nat: "🇮🇹", boost: 2 },
  "Somkiat Chantra": { name: "Tetsuya Sasaki", nat: "🇯🇵", boost: 2 },
  "Jake Dixon": { name: "Tom Jojic", nat: "🇦🇺", boost: 2 },
  "Lorenzo Baldassarri": { name: "Filippo Burgatti", nat: "🇮🇹", boost: 2 },
  "Dominique Aegerter": { name: "Manuel Cappelletti", nat: "🇮🇹", boost: 2 },
};
