import { racingLine, vergeLimits, filmedCourse } from "../common/filmedCourse.js";
import { wrap, ease } from "../common/course.js";
import { axis, terrain, LENGTH } from "./axis.js";
import { visualProgress, simulationProgress, referenceSpeed, referenceBank } from "./pace.js";

import { path } from "./line.js";

export { visualProgress, simulationProgress, referenceSpeed } from "./pace.js";
export { LENGTH, CONTROL, terrain } from "./axis.js";

export const TURNS = [
  [681,"Curva 1"], [890,"Curva 2"], [1214,"Curva 3"], [1530,"Curva 4"],
  [1782,"Curva 5"], [2006,"Curva 6"], [2123,"Curva 7"], [2228,"Curva 8"],
  [2504,"Curva 9"], [2623,"Curva 10"], [2698,"Curva 11"], [2811,"Curva 12"],
  [3293,"Curva 13"], [3411,"Curva 14"],
];
export const SECTIONS = [
  {at:0,station:LENGTH-124,turn:0,label:"Recta de meta"},
  ...TURNS.map(([a,label],i)=>({
    at:a-Math.min(i===3?143:120,(a-(TURNS[i-1]?.[0]||0))*.52),
    station:a-(i===3?96:i===0?92:Math.min(49,(a-(TURNS[i-1]?.[0]||0))*.47)),
    turn:i+1,label,
  })),
  {at:2922,station:2980,turn:null,label:"Puente del paddock"},
].sort((a,b)=>a.at-b.at);

export function sectionAt(m){
  const d=wrap(m/LENGTH)*LENGTH;
  return d>=3527 ? SECTIONS[0] : SECTIONS.findLast(s=>d>=s.at);
}

export const idealLine=racingLine(path,LENGTH);

// Distancias desde el eje a las protecciones izquierda y derecha.
// Las calles de servicio quedan al otro lado de esos límites.
const limits = [
  [0,18,8.75],[68,18,8.75],[122,18,9.5],[136,18,20],
  [192,18,18],[440,18,18],[560,19,18],[625,24,17],
  [660,47,17],[695,85,18],[722,93,18],[756,81,18],
  [816,66,19],[882,61,17],[922,59,18],[1000,45,19],
  [1090,30,20],[1140,27,19],[1190,41,20],[1227,67,18],
  [1260,62,18],[1370,45,17],[1410,49,17],[1460,74,18],
  [1481,71,18],[1510,55,18],[1527,48,18],[1540,49,18],[1580,46,19],[1620,48,18],
  [1660,52,17],[1725,34,18],[1765,19,32],[1790,17,43],
  [1820,17,44],[1900,18,39],[1960,17,36],[1997,17,45],
  [2023,17,60],[2065,17,48],[2110,18,38],[2150,17,35],
  [2195,31,20],[2225,48,18],[2260,44,19],[2340,35,18],
  [2440,34,25],[2495,17,42],[2535,16,51],[2570,15,62],
  [2610,12,56],[2634,12,46],[2654,18,29],[2674,39,13],
  [2692,47,12],[2720,48,13],[2776,43,15],[2818,56,17],
  [2852,42,18],[2920,26,18],[3010,19,18],[3095,20,19],
  [3180,30,24],[3228,49,23],[3268,70,23],[3296,75,22],
  [3320,60,21],[3366,47,19],[3400,45,14],[3440,40,9],
  [3485,34,8.75],[3560,28,8.75],[3690,24,8.75],[3790,18,8.75],[LENGTH,18,8.75],
];
export const margin=vergeLimits(limits,LENGTH);
export const halfWidth=m=>6.04+1.12*ease((wrap(m/LENGTH+.5)*LENGTH-LENGTH/2+432)/106)
  *(1-ease((wrap(m/LENGTH+.5)*LENGTH-LENGTH/2-67)/160));
export const pitOffset=14.1;
export const pitArea=m=>m>2980 || m<273;
export function pitPath(d){
  // Acceso por el interior de las dos últimas derechas. El carril se
  // estrecha junto a la isla de entrada y se incorpora después de control.
  const blend=ease((d+844)/141)*ease((266-d)/139);
  const wide=7.8*ease((d+719)/85)*(1-ease((d+503)/88));
  return {blend,off:blend*(pitOffset+wide)};
}
export function createCourse(source){
  const course=filmedCourse(source,{
    axis,length:LENGTH,terrain,margin,pitArea,pitOffset,idealLine,pitPath,
    visualProgress,simulationProgress,referenceSpeed,referenceBank,
    pitSide:1,pitEntry:-844,pitExit:266,bankWeight:.81,
    onboard:{pitch:.049,roll:.987,fov:59,height:1.035,arm:.846},
  });
  // El borde de los puestos de cronometraje llega hasta 11,46 m del eje.
  // Dejar también margen para el personal y el plano cercano de la cámara.
  course.lane.cameraRoom=pitOffset-11.46-.18;
  return course;
}
