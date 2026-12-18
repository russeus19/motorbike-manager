import { createDirector, ridingPose as ride } from "../common/director.js";
export { closeUp } from "../common/director.js";

// Puestos fijos: comienzo del plano, estación de cámara, posición lateral, altura.
// El operador sigue al piloto con la óptica, sin arrastrar la torre con la moto.
const cameras = [
  [0,57,11.8,4.4],[96,190,-10.65,3.8],[220,333,12,4.5],[365,424,13,2.3],
  [475,586,12,3.8],[629,692,-12,4.3],[755,854,-12,2.5],[900,978,-13,4.7],
  [1035,1175,12,2.3],[1210,1331,13,3.5],[1362,1436,13,4.8],[1500,1586,13,1.8],
  [1640,1802,-12,2.8],[1850,1983,12,3.1],[2040,2141,12,5.5],[2189,2237,12,3.8],
  [2290,2418,-12,4.6],[2464,2550,13,2.5],[2630,2724,-12,3.6],[2780,2855,-12,2.2],
  [2910,3024,13,3.5],[3055,3107,12,2.1],[3160,3228,9.7,5.1],[3310,3416,-12,3.2],
  [3470,3545,9.7,4.6],[3610,3725,12,3.1],[3780,3914,12,2.6],[3960,4066,-13,4.8],
  [4100,4150,-11,3.6],[4186,4283,11.5,2.3],[4330,4418,11,3.65],
];

export function ridingPose(course,row,mode,aspect,event) {
  return ride(course,row,mode,aspect,event,cameras);
}
export function createJerezDirector(course,track,camera) {
  return createDirector(course,track,camera,cameras);
}
