import { drawPlan } from "../common/axis.js";
import { elevation } from "./elevation.js";

// Autódromo Internacional de Goiânia, configuración de motos de 2026.
// Marco en metros alineado con la recta. Referencias en docs/goiania.md.
export const LENGTH = 3835;
export const CONTROL = 0;
export const ORIGIN = [754,392];
const plan = [
  [60,0,0,122,209], [686,0,0,209,49],
  [776,87,90,49,60], [722,217,150.5,39,89],    // C1 y C2
  [489,350,150.5,89,17], [436,361,185,18,53],   // C3
  [276,347,185,53,39], [208,277,270,39,51],
  [308,221,380.4,40,37],                         // C4 de doble vértice
  [413,260,380.4,37,20], [470,251,330.25,20,54], // C5
  [611,170,330.25,54,23], [625,117,239,21,32],   // C6
  [540,89,156,32,18],                            // C7
  [491,110,156,18,15], [443,116,184.5,17,80],    // C8
  [203,97,184.5,80,20], [149,109,153,19,18],     // C9
  [101,134,153,18,17], [86,178,60,17,13],        // C10
  [104,210,60,13,14], [89,244,154,14,25],        // C11
  [22,276,154,25,15], [-21,279,200.3,15,134],    // C12
  [-398,138.5,200.3,134,25], [-422,81,300,22,15],// C13
  [-397,41,300,15,28], [-307,0,360,37,122],      // C14
].map(([x,...rest])=>[x-60,...rest]);
const {scale,points}=drawPlan(plan,LENGTH,ORIGIN);
export const local=(u,v)=>[ORIGIN[0]+u*scale,ORIGIN[1]+v*scale];
export function terrain(x,z){
  return elevation((x-ORIGIN[0])/scale,(z-ORIGIN[1])/scale);
}

// El radar capta las copas de árboles y los edificios. La explanación
// de la pista se filtra de forma periódica alrededor de la línea de meta.
const levels=points.map(([x,z])=>terrain(x,z));
const weights=Array.from({length:85},(_,k)=>Math.exp(-.5*((k-42)/14)**2));
const sum=weights.reduce((a,b)=>a+b,0);
export const axis=points.map(([x,z],i)=>{
  let h=0;
  for(let k=0;k<weights.length;k++) h+=weights[k]*levels[(i+k-42+levels.length)%levels.length];
  return [x,z,h/sum];
});
