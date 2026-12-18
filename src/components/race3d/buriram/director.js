import { createDirector, ridingPose as ride } from "../common/director.js";
export { closeUp } from "../common/director.js";

// Torres fijas y cámaras bajas a lo largo de los 4,554 km. Los cambios de
// óptica se hacen por distancia recorrida, no por el tiempo de la repetición.
// [comienzo del plano, estación de cámara, lado y distancia al eje, altura]
export const cameras=[
  [0,92,12.7,3.8],[112,232,11.3,1.9],[251,279,11.6,4.2],[312,442,-13,4.5],
  [491,646,14,2.1],[704,866,-13,2.9],[943,1073,13,4.2],[1102,1216,-14,2.1],
  [1250,1292,12.8,4.2],[1315,1356,13,2.6],[1388,1492,13,2.0],
  [1535,1710,12,4.5],[1770,1925,-13,1.9],[1990,2130,13,4],
  [2156,2228,-12,3.1],[2261,2350,-13,2.3],[2389,2496,-12,4.3],
  [2515,2551,-11,2],[2594,2674,-12,3.1],[2729,2784,13,3.8],
  [2814,2872,12,2],[2920,3052,-12,3.9],[3090,3193,13,3.4],
  [3218,3274,12,1.9],[3331,3407,11.1,4.1],[3450,3501,12,2.2],
  [3532,3621,-13,2.4],[3664,3768,13,3.8],[3840,3979,-13,2.1],
  [4022,4139,13,3.6],[4172,4236,10.3,3.2],[4250,4288,10.7,1.95],
  [4325,4444,12.1,3.2],[4472,4548,12.8,4.7],
];
export function ridingPose(course,row,mode,aspect,event) {
  return ride(course,row,mode,aspect,event,cameras);
}
export function createBuriramDirector(course,track,camera){
  return createDirector(course,track,camera,cameras,0);
}
