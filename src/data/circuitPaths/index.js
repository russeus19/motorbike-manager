import { TRACKS } from "./tracks.js";

/**
 * Qué trazado 2D corresponde a cada circuito del calendario, por el
 * nombre tal como aparece en data/circuits.js y data/circuitsSuperbikes.js.
 * Si se añade un circuito nuevo al calendario, basta con añadir aquí su
 * línea (y su trazado en tracks.js); los que no estén siguen mostrando
 * la carrera en directo de siempre (solo la clasificación).
 */
const TRACK_BY_CIRCUIT = {
  // MotoGP, Moto2 y Moto3
  "Gran Premio de Tailandia — Chang International Circuit": "thailand",
  "Gran Premio de Brasil — Autódromo Internacional Ayrton Senna": "brazil",
  "Gran Premio de las Américas — Circuit of the Americas": "americas",
  "Gran Premio de España — Circuito de Jerez": "jerez",
  "Gran Premio de Francia — Le Mans": "lemans",
  "Gran Premio de Cataluña — Circuit de Barcelona-Catalunya": "catalunya",
  "Gran Premio de Italia — Mugello": "mugello",
  "Gran Premio de Hungría — Balaton Park Circuit": "balaton",
  "Gran Premio de Chequia — Brno": "brno",
  "Gran Premio de los Países Bajos — Assen": "assen",
  "Gran Premio de Alemania — Sachsenring": "sachsenring",
  "Gran Premio de Gran Bretaña — Silverstone": "silverstone",
  "Gran Premio de Aragón — MotorLand Aragón": "aragon",
  "Gran Premio de San Marino — Misano": "misano",
  "Gran Premio de Austria — Red Bull Ring": "redbullring",
  "Gran Premio de Japón — Motegi": "motegi",
  "Gran Premio de Indonesia — Mandalika": "mandalika",
  "Gran Premio de Australia — Phillip Island": "phillipisland",
  "Gran Premio de Malasia — Sepang": "sepang",
  "Gran Premio de Qatar — Lusail International Circuit": "lusail",
  "Gran Premio de Portugal — Algarve": "algarve",
  "Gran Premio de la Comunitat Valenciana — Valencia": "valencia",
  // WorldSBK, WorldSSP, WorldSPB y WorldWCR
  "Ronda de Australia — Phillip Island Grand Prix Circuit": "phillipisland",
  "Ronda de Portugal — Autódromo Internacional do Algarve": "algarve",
  "Ronda de Países Bajos — TT Circuit Assen": "assen",
  "Ronda de Hungría — Balaton Park Circuit": "balaton",
  "Ronda de Chequia — Autodrom Most": "most",
  "Ronda de Aragón — MotorLand Aragón": "aragon",
  "Ronda de Emilia-Romaña — Misano Circuit Sic58": "misano",
  "Ronda del Reino Unido — Donington Park Circuit": "donington",
  "Ronda de Francia — Circuit de Nevers Magny-Cours": "magnycours",
  "Ronda de Italia — Cremona Circuit": "cremona",
  "Ronda de Portugal — Circuito Estoril": "estoril",
  "Ronda de España — Circuito de Jerez — Ángel Nieto": "jerez",
};

export function trackForCircuit(circuitName) {
  if (!circuitName) return null;
  const id = TRACK_BY_CIRCUIT[String(circuitName).trim()];
  return id ? TRACKS[id] : null;
}
