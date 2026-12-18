import { TRACKS } from "../../../data/circuitPaths/tracks.js";
import { buildTrackModel } from "../../../utils/trackModel.js";
import { wrap, mix } from "../common/course.js";

// Vuelta de referencia estimada en el vídeo a bordo, entre dos pasos bajo
// el mismo pórtico. El velocímetro sigue la moto, la longitud oficial el eje.
// Integramos en el tiempo y normalizamos la distancia una sola vez al cerrar.
const keys = [
  [0,265],[0.72,280],[1,274],[2,210],[3,160],[4,129],[5,114],[5.5,114],
  [6.5,141],[8,190],[10,252],[12,294],[14,322],[15.4,333],[15.7,332],[16,311],
  [17,241],[18,188],[19,144],[20,110],[21,87],[22,76],[22.6,77],[23.4,86],
  [24,100],[25,132],[26,167],[27,200],[28,235],[29,261],[30,282],[32,312],
  [33.2,324],[33.52,314],[34,278],[35,224],[36,199],[37,187],[38,190],[39,212],
  [39.35,215],[40,195],[41,150],[42,110],[43,94],[44,95],[45,109],[46,130],
  [48,135],[49,141],[50.1,159],[51,162],[52,152],[53,150],[54,169],[55,200],
  [56,227],[56.5,232],[57,206],[58,159],[59,134],[60,124],[61,138],[62,170],
  [62.5,178],[63,161],[64,117],[65,98],[65.67,96],[66,97],[67,105],[68,132],
  [69,154],[70,156],[71,161],[72,175],[73,198],[75,242],[76,265],[76.62,279],
  [77,274],[78,212],[79,164],[80,120],[81,84],[81.9,66],[82.4,69],[83,79],
  [84,112],[85,151],[86,184],[87,218],[88,248],[88.72,265],
];
export const LAP = keys.at(-1)[0];
const stations=[0];
for(let i=1;i<keys.length;i++){
  const [a,u]=keys[i-1],[b,v]=keys[i];
  stations.push(stations[i-1]+(b-a)*(u+v)/7.2);
}
const total=stations.at(-1);
function lower(values,target,get){
  let a=0,b=values.length-1;
  while(b-a>1){
    const c=(a+b)>>1;
    if(get(values[c])<=target)a=c;
    else b=c;
  }
  return a;
}
const scalar=x=>x;
const time=([t])=>t;
function speedAndTime(f){
  const d=wrap(f)*total,i=lower(stations,d,scalar);
  const [a,u]=keys[i],[b,v]=keys[i+1];
  // v² = v0² + 2as. La velocidad permanece continua en los cambios de tramo.
  const k=(d-stations[i])/(stations[i+1]-stations[i]);
  const speed=Math.sqrt(mix(u*u,v*v,k));
  return {speed, t:a+(d-stations[i])*7.2/(u+speed)};
}
export const referenceSpeed=f=>speedAndTime(f).speed/3.6;
const { F, n } = buildTrackModel(TRACKS.thailand);

// El cronómetro de cada participante, las paradas y los adelantamientos son
// los de la partida. Solo se proyecta la fase de una vuelta sobre la planta.
export function visualProgress(p){
  const u=wrap(p)*n,j=Math.floor(u)%n,t=mix(F[j],F[j+1],u-j)*LAP;
  const i=lower(keys,t,time);
  const [a,v0]=keys[i],[b,v1]=keys[i+1];
  const d=stations[i]+(t-a)*(v0+mix(v0,v1,(t-a)/(b-a)))/7.2;
  return Math.floor(p)+d/total;
}

export function simulationProgress(f){
  const p=speedAndTime(f).t/LAP,j=lower(F,p,scalar);
  return Math.floor(f)+(j+(p-F[j])/(F[j+1]-F[j]))/n;
}

// Balanceo de referencia, en grados. La aguja roja de la vuelta a bordo
// permite estimar el apoyo antes del giro y cuánto se sostiene a la salida.
// Muestras equidistantes en el tiempo, filtradas y cerradas en el pórtico.
const bank=[
  -8,-6,-3,2,7,13,17,19,22,25,30,36,41,47,52,56,58,59,60,59,57,
  53,48,43,41,38,35,33,30,27,23,19,13,7,1,-4,-7,-8,-8,-9,-9,-9,
  -10,-11,-12,-13,-13,-12,-12,-13,-14,-16,-18,-19,-20,-20,-20,-18,-15,-10,-3,4,10,
  14,17,20,22,26,32,35,38,40,42,44,45,48,51,54,56,59,60,61,62,62,
  61,60,59,57,56,54,51,49,46,41,36,33,31,29,27,26,24,23,22,21,19,
  16,13,9,7,5,3,2,2,2,3,3,4,4,5,6,7,8,9,8,6,1,
  -4,-7,-10,-13,-18,-24,-30,-37,-43,-47,-49,-50,-51,-52,-52,-53,-52,-49,-45,-39,-34,
  -27,-19,-10,-4,-4,-10,-17,-25,-33,-38,-41,-43,-46,-49,-52,-54,-56,-56,-57,-57,-56,
  -54,-50,-46,-46,-48,-52,-54,-56,-56,-56,-57,-57,-57,-57,-57,-56,-55,-53,-50,-45,-36,
  -20,3,27,44,52,55,55,56,57,57,57,55,51,46,42,39,37,36,33,30,25,
  18,10,3,-2,-2,3,11,20,29,36,43,49,53,55,57,58,58,58,55,52,48,
  45,41,38,37,36,38,43,47,50,53,55,56,58,59,60,61,61,61,61,61,60,
  59,56,53,49,43,36,24,6,-16,-35,-46,-51,-53,-54,-54,-54,-54,-53,-51,-47,-41,
  -33,-20,0,21,36,42,44,45,43,41,39,36,31,24,17,9,1,-7,-11,-10,-6,
  -1,3,7,12,16,20,24,29,33,37,40,43,46,49,52,55,57,58,57,54,48,
  43,40,36,33,30,29,28,27,26,23,16,9,4,0,-4,-7,-9,-9,-10,-10,-9,
];
export function referenceBank(f){
  const n=bank.length,u=speedAndTime(f).t*n/LAP;
  const i=Math.floor(u),t=u-i;
  const a=bank[(i+n-1)%n],b=bank[i%n],c=bank[(i+1)%n],d=bank[(i+2)%n];
  const deg=mix(b,c,t*t*(3-2*t))+.5*t*(1-t)*((1-t)*(c-a)-t*(d-b));
  return deg*Math.PI/180;
}
