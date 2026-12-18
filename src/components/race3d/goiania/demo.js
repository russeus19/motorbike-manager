import { createDemo } from "../common/demo.js";
import * as course from "./course.js";
import { LAP } from "./pace.js";
export { LAP };

export const {track,model,field,timeAtStation,previewAt,exhibition}=createDemo(
  "Gran Premio de Brasil — Autódromo Internacional Ayrton Senna",LAP,course,
);

// Cambios leídos en el indicador de la vuelta de referencia, a 25 Hz.
// Esta información es exclusiva de la reproducción del trazado.
const shifts=[
  [0,5],[0.72,6],[4.36,5],[4.88,4],[5.48,3],[24.48,2],
  [36.28,3],[41.04,2],[51.16,3],[54.96,2],[71.56,3],[72.84,4],
  [73.92,3],[74.2,2],[86.28,3],[87.72,4],[89.76,5],
];
export function gearAt(seconds){
  const t=seconds-LAP*Math.floor(seconds/LAP);
  return shifts.findLast(([at])=>at<=t+1e-8)?.[1] ?? 5;
}
