import { wrap, clamp, ease, mix, detailedCourse } from "../common/course.js";
export { wrap, clamp, ease, mix, sample } from "../common/course.js";
import survey from "./survey.json" with { type: "json" };

// Distancias de referencia sobre la vuelta oficial, no sobre la polilínea del mapa.
export const LENGTH = 4423;
export const TURNS = [
  [350, "Expo 92"], [606, "Michelin"], [727, "Curva 3"], [951, "Curva 4"],
  [1400, "Sito Pons"], [2170, "Dani Pedrosa"], [2432, "Curva 7"], [2758, "Aspar"],
  [3086, "Ángel Nieto"], [3226, "Peluqui"], [3552, "Álex Crivillé"],
  [3746, "Ferrari"], [4094, "Jorge Lorenzo"],
];
// Las curvas enlazadas comparten la distancia entre ápices. Así el rótulo
// de la siguiente curva no sustituye al anterior en mitad de la horquilla.
export const SECTIONS = [
  {at:0,station:LENGTH-126,turn:0,label:"Recta de meta"},
  ...TURNS.map(([apex,name],i)=>{
    const approach=Math.min(121,(apex-(TURNS[i-1]?.[0] || 0))/2);
    return {at:apex-approach,station:apex-48,turn:i+1,
      label:name.startsWith("Curva ")?name:"C"+(i+1)+" · "+name};
  }),
  {at:1580,station:1690,turn:null,label:"Recta de atrás"},
].sort((a,b)=>a.at-b.at);

export function sectionAt(d) {
  return d>4207 ? SECTIONS[0] : SECTIONS.findLast(s=>d>=s.at);
}

// El trazado esquemático tiene 360 muestras y suaviza las dos horquillas.
// Anclamos las frenadas de la simulación a los mismos virajes del levantamiento.
// La interpolación cúbica mantiene continuas posición y velocidad entre tramos.
const anchors = [[0,0], ...TURNS.map(([m], i) =>
  [[29,49,59,76,113,176,195,223,251,261,289,304,333][i] / 360, m/LENGTH]), [1,1]];
export function visualProgress(progress) {
  const lap = Math.floor(progress), f = progress - lap;
  const i = anchors.findIndex(([p]) => p > f) - 1;
  const [a,x] = anchors[i], [b,y] = anchors[i+1];
  const slope = j => {
    if (j === 0 || j === anchors.length-1) return 1;
    const [p,u] = anchors[j-1], [q,v] = anchors[j+1];
    return (v-u)/(q-p);
  };
  const t = (f-a)/(b-a);
  return lap + mix(x, y, ease(t)) + (b-a)*t*(1-t)*((1-t)*slope(i)-t*slope(i+1));
}

export function simulationProgress(f) {
  const lap = Math.floor(f);
  let a = 0, b = 1;
  for (let i=0; i<24; i++) {
    const m = (a+b)*.5;
    if (visualProgress(m) < f-lap) a = m;
    else b = m;
  }
  return lap + (a+b)*.5;
}

export function terrain(x,z) {
  const X = clamp(x/2190)*219, Z = clamp(z/1790)*179;
  const i = Math.min(218,Math.floor(X)), j = Math.min(178,Math.floor(Z));
  const row = r => mix(Math.floor(r[i]/10), Math.floor(r[i+1]/10), X-i);
  return mix(row(survey.grid[j]),row(survey.grid[j+1]),Z-j)*.1-38;
}
export function land(x,z) {
  return survey.grid[Math.round(clamp(z/1790)*179)][Math.round(clamp(x/2190)*219)] % 10;
}

// Desplazamiento respecto al eje, en metros. Las entradas usan el lado
// opuesto al ápice. Dos virajes consecutivos comparten la salida y la frenada.
const trajectory = [
  [0,-.7],[112,-1.7],[253,-4.45],[348,4.35],[466,-4.15],[517,-3.9],
  [607,4.25],[659,1.3],[726,-4.1],[823,3.8],[948,-4.35],[1068,3.55],
  [1200,-3.75],[1267,-4.25],[1404,4.35],[1555,-4.1],[1690,-.6],
  [1850,-1.65],[2046,-4.25],[2077,-4.15],[2171,4.4],[2275,-3.1],
  [2341,2.95],[2436,-4.15],[2550,3.15],[2618,4.15],[2764,-4.1],
  [2890,3.35],[2996,-4.05],[3088,4.35],[3160,-2.35],[3228,4.25],
  [3314,-4.15],[3430,-4.3],[3556,4.24],[3657,-1.8],[3747,4.1],
  [3844,-3.65],[3972,4.2],[4015,4.25],[4097,-4.3],[4213,4.9],[LENGTH,-.7],
];
export function idealLine(f) {
  const d=wrap(f)*LENGTH;
  const j=trajectory.findIndex(([s])=>s>d);
  const [a,x]=trajectory[j-1], [b,y]=trajectory[j];
  return mix(x,y,ease((d-a)/(b-a)));
}

// Distancia a las defensas, izquierda y derecha del piloto. Las escapatorias
// se abren antes del ápice y se cierran gradualmente después de la salida.
const margins = [
  [0,8.7,14],[96,8.7,16],[150,8.7,17],[220,22,17],[285,43,20],[348,70,20],
  [395,47,19],[468,38,19],[530,28,17],[594,58,16],[635,48,16],[680,22,37],
  [735,18,47],[788,18,46],[854,18,41],[917,17,39],[954,17,43],[1010,18,55],[1110,17,48],
  [1210,24,29],[1290,41,20],[1350,62,20],[1410,48,19],[1490,41,18],[1580,37,19],
  [1700,17,17],[1890,15,16],[2010,14,16],[2070,20,16],[2110,43,17],
  [2168,82,16],[2218,52,15],[2290,22,23],[2360,18,32],[2430,18,27],[2480,17,24],[2510,17,24],
  [2590,16,28],[2670,17,34],[2758,16,44],[2830,16,39],[2900,19,38],
  [2970,21,30],[3040,30,18],[3080,40,17],[3150,30,18],[3226,47,18],[3300,42,19],
  [3400,32,18],[3460,31,16],[3540,39,17],[3600,43,17],[3670,48,17],[3750,51,17],
  [3810,38,17],[3910,26,17],[3990,28,23],[4030,21,28],[4058,20,34],[4106,20,61],[4130,19,51],
  [4170,16,32],[4206,14,24],[4223,8.7,18],[4280,8.7,14],[LENGTH,8.7,14],
];
export function margin(m,side) {
  const d = wrap(m/LENGTH)*LENGTH, j = side < 0 ? 1 : 2;
  const i = margins.findIndex(a => a[0] > d);
  const a = margins[i-1], b = margins[i];
  return mix(a[j],b[j],ease((d-a[0])/(b[0]-a[0])));
}
export const halfWidth = m => 6.05 + 1.15*(1-ease((Math.min(m,LENGTH-m)-156)/135));
export const pitOffset = 16.7;

export function createCourse(source) {
  return detailedCourse(source, {
    axis:survey.axis, datum:38, length:LENGTH, idealLine, terrain, margin, pitOffset,
    pitArea:m=>m>4163 || m<270, visualProgress, simulationProgress,
  });
}
