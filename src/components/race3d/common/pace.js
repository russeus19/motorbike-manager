import { buildTrackModel } from "../../../utils/trackModel.js";
import { wrap, mix } from "./course.js";

// Las distancias de la vuelta filmada y del eje pueden diferir. Integramos
// el velocímetro en el tiempo y ajustamos solo la escala al cerrar la vuelta.
// Las muestras de inclinación (grados) son equidistantes en el tiempo.
export function lapReference(track,keys,bank){
  const LAP = keys.at(-1)[0];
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
  const referenceSpeed=f=>speedAndTime(f).speed/3.6;
  const { F, n } = buildTrackModel(track);

  // El cronómetro de cada participante, las paradas y los adelantamientos son
  // los de la partida. Solo se proyecta la fase de una vuelta sobre la planta.
  function visualProgress(p){
    const u=wrap(p)*n,j=Math.floor(u)%n,t=mix(F[j],F[j+1],u-j)*LAP;
    const i=lower(keys,t,time);
    const [a,v0]=keys[i],[b,v1]=keys[i+1];
    const d=stations[i]+(t-a)*(v0+mix(v0,v1,(t-a)/(b-a)))/7.2;
    return Math.floor(p)+d/total;
  }

  function simulationProgress(f){
    const p=speedAndTime(f).t/LAP,j=lower(F,p,scalar);
    return Math.floor(f)+(j+(p-F[j])/(F[j+1]-F[j]))/n;
  }

  function referenceBank(f){
    const n=bank.length,u=speedAndTime(f).t*n/LAP;
    const i=Math.floor(u),t=u-i;
    const a=bank[(i+n-1)%n],b=bank[i%n],c=bank[(i+1)%n],d=bank[(i+2)%n];
    const deg=mix(b,c,t*t*(3-2*t))+.5*t*(1-t)*((1-t)*(c-a)-t*(d-b));
    return deg*Math.PI/180;
  }
  return { LAP, referenceSpeed, visualProgress, simulationProgress, referenceBank };
}
