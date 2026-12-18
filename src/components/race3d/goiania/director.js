import { createDirector, ridingPose as ride } from "../common/director.js";
export { closeUp } from "../common/director.js";

// Estación de cambio de plano, posición de cámara, distancia lateral
// y altura. La recta se filma desde el lado de las tribunas y la vía
// de servicio, con un encuadre más corto en los dos cambios de dirección.
export const cameras=[
  [0,104,-13,4.7],[137,312,13.2,2.1],[355,522,-13,3.8],
  [562,672,12,2.6],[712,764,12.7,4.2],[812,884,11.8,2.1],
  [923,1047,-13,4],[1090,1218,13,2.2],[1267,1376,13,3.6],
  [1402,1468,12.3,1.9],[1490,1536,12.9,4.3],[1565,1625,11.9,2.2],
  [1673,1778,-12.1,3.8],[1826,1927,12.6,2.2],[1961,2013,-12,4.3],
  [2030,2076,-11.7,2.5],[2101,2136,-11.7,3.8],[2172,2241,12.8,1.9],
  [2281,2385,-13,2.2],[2414,2504,-11.9,3.7],[2550,2617,-10,2.1],
  [2647,2694,10.4,4],[2713,2757,10.2,2.4],[2774,2825,11.2,3.8],
  [2874,2970,13,1.9],[3014,3110,-13,3.7],[3144,3244,-13,1.9],
  [3265,3292,12.2,3.9],[3318,3380,11.8,2.2],[3410,3503,-13,4.6],
  [3530,3644,-13,2.4],[3685,3793,-13,4.7],
];
export function ridingPose(course,row,mode,aspect,event) {
  return ride(course,row,mode,aspect,event,cameras);
}
export function createGoianiaDirector(course,track,camera){
  const yaw=layout=>layout.freeW>layout.freeH ? -Math.PI/2+.087 : 0;
  return createDirector(course,track,camera,cameras,yaw);
}
