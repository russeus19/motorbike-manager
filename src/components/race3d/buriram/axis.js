import { drawPlan } from "../common/axis.js";

// Referencias en docs/buriram.md. Planta propia en el marco de la recta.
// Cada estación de construcción es [avance, derecha, rumbo, asa de entrada,
// asa de salida]. Las dos asas comparten tangente, también al cerrar la vuelta.
export const LENGTH = 4554;
export const CONTROL = -156;
export const ORIGIN = [540, 500];
const plan = [
  [286,0,0,92,80], [535,0,0,80,14],
  [562,23,77.9,14,170],                      // C1
  [680,574,77.9,167,42], [710,676,71.6,42,90], // C2
  [799,944,71.6,90,25],
  [777,999,153,23,27.7], [715,970,252.9,27.7,226], // C3, dos vértices
  [490,242,252.9,226,46], [422,161,200.5,41,69], // C4
  [216,84,200.5,69,27], [167,119,90,23,14], // C5
  [167,157,90,14,53], [251,250,0,49,26],     // C6
  [326,250,0,26,41], [414,318,71.9,42,82],   // C7
  [498,575,71.9,82,19], [482,621,144.5,17,31], // C8
  [382,692,144.5,31,53.8], [293,631,291,54,16],  // C9
  [310,586,291,16,44], [265,461,212,51,13],    // C10
  [225,436,212,13,22], [178,383,241.5,24,117], // C11
  [-17,26,241.5,117,12], [-1,0,360,12,92],     // C12
];

const {scale,points}=drawPlan(plan,LENGTH,ORIGIN);
export const local=(u,v)=>[ORIGIN[0]+u*scale,ORIGIN[1]+v*scale];

// Llanura baja de Isan. Perfil aproximado, sin trasladar el desnivel de Jerez.
export function terrain(x,z){
  const u=x-ORIGIN[0],v=z-ORIGIN[1];
  return .0035*v + .74*Math.sin(v*.009)*Math.cos(.006*u) + .49*(1-Math.cos(v*.012));
}
export const axis=points.map(([x,z])=>[x,z,terrain(x,z)]);
