import { createDirector, ridingPose as ride } from "../common/director.js";
export { closeUp } from "../common/director.js";

// Cambio de plano, estación, desplazamiento lateral y altura. En la recta
// las ópticas despejan las dos celosías. Dos encuadres siguen el curvón.
export const cameras=[
  [0,119,-12.2,2.4],[141,215,-12.8,2.1],[244,406,-11.5,4.2],
  [419,527,-13.6,2.3],[566,682,13.2,2.4],[708,810,-12.3,4.3],
  [828,901,-12.3,1.9],[955,1077,-13.2,3.8],[1116,1217,12.7,1.9],
  [1241,1297,-13,2.5],[1339,1419,13,2],[1454,1570,-11.8,4.5],
  [1592,1719,-12.8,2.3],[1760,1830,13,2.7],[1876,1968,-12,1.9],
  [1997,2068,-11.8,3.5],[2101,2183,-12.5,3],[2210,2274,-12.2,1.9],
  [2321,2437,-11,2.9],[2461,2543,13,2.4],[2586,2660,-13,3.3],
  [2677,2726,12,2.2],[2777,2813,12.7,2.4],[2848,2998,-12.6,4.6],
  [3009,3059,12.1,2.1],[3095,3186,-12.8,2.4],[3210,3325,-12.7,4.8],
  [3369,3488,12.4,2.6],[3524,3596,-12.7,2.2],[3630,3745,-13,3.8],
  [3770,3887,-13.4,4.3],[3903,3975,-11.7,2.3],
];
export function ridingPose(course,row,mode,aspect,event){
  return ride(course,row,mode,aspect,event,cameras);
}
export function createValenciaDirector(course,track,camera){
  return createDirector(course,track,camera,cameras,layout=>layout.freeW>layout.freeH?-Math.PI/2+.059:0);
}
