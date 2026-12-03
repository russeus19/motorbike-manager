import { THAILAND_TRACK } from "./thailand.js";

/**
 * Circuitos que ya tienen trazado para la vista 2D, por el nombre del
 * Gran Premio tal como aparece en data/circuits.js (la parte antes de
 * "—"). Añadir un circuito = un archivo nuevo en esta carpeta y una
 * línea aquí; los que no estén siguen mostrando la carrera en directo
 * de siempre (solo la clasificación).
 */
const TRACKS_BY_GP = {
  "Gran Premio de Tailandia": THAILAND_TRACK,
};

export function trackForCircuit(circuitName) {
  if (!circuitName) return null;
  const gp = String(circuitName).split("—")[0].trim();
  return TRACKS_BY_GP[gp] || null;
}
