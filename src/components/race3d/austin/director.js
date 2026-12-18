import { createDirector, ridingPose as ride } from "../common/director.js";
export { closeUp } from "../common/director.js";

// Cambios de plano, estación del objetivo, desplazamiento y altura.
// Objetivos bajos en el interior de las eses, torres en los cambios de rasante.
export const cameras=[
  [0,113,11.67,3.8],[141,235,12.6,2.4],[247,322,-12.1,2.69],
  [359,413,12.71,2.33],[448,561,12.6,4.35],[632,740,-12.8,2.34],
  [759,848,-11.9,3.2],[892,942,13,2.25],[984,1031,-12,2.13],
  [1069,1142,12.5,2.17],[1178,1247,13,3.5],[1293,1392,-12.2,2.52],
  [1443,1558,12.7,3.7],[1598,1646,-12.1,2.37],[1706,1834,-12.4,3.75],
  [1884,2014,14,3.2],[2050,2185,-12.4,2.5],[2205,2253,-10.9,2.8],
  [2291,2418,13.2,3.3],[2460,2656,-14,2.3],[2710,2877,13.1,3.83],
  [2921,3096,-14,3.72],[3134,3314,14,3.17],[3354,3453,-10.84,2.4],
  [3492,3598,12.6,3.3],[3630,3684,11.7,2.65],[3728,3787,13.2,2.4],
  [3822,3911,14.2,3.68],[3926,3971,-11.2,2.2],[4015,4111,-12.4,3.01],
  [4141,4201,12.1,2.73],[4239,4310,12.5,2.2],[4354,4471,12.72,3.69],
  [4526,4642,13.7,3.02],[4666,4725,-12.31,2.45],[4774,4878,13.42,3.5],
  [4922,5026,-12.6,3.2],[5061,5167,12.6,2.7],[5194,5324,11.21,3.66],
  [5360,5470,11.15,2.45],[5491,72,10.96,2.78],
];
export function ridingPose(course,row,mode,aspect,event){
  return ride(course,row,mode,aspect,event,cameras);
}
export function createAustinDirector(course,track,camera){
  return createDirector(course,track,camera,cameras,layout=>layout.freeW>layout.freeH?-2.51:-.95);
}
