import { pointAt, placeTraffic } from "../../../utils/trackModel.js";
import { detailedCourse, wrap, mix, ease } from "./course.js";
import { MAX_TILT } from "../jerez/bikeSupport.js";

// Interpolación cúbica de desplazamientos sobre la tangente local.
export function racingLine(path,LENGTH){
  return function idealLine(f){
    const d=wrap(f)*LENGTH;
    let i=0,j=path.length-1;
    while(j-i>1){
      const k=(i+j)>>1;
      if(path[k][0]<=d)i=k;
      else j=k;
    }
    const [a,u,du]=path[i],[b,v,dv]=path[j];
    const t=(d-a)/(b-a);
    return mix(u,v,ease(t))+(b-a)*t*(1-t)*((1-t)*du-t*dv);
  };
}

export function vergeLimits(limits,LENGTH){
  // Pendientes armónicas. Suavizan los cambios de radio del muro sin
  // sobrepasar los anchos medidos en los extremos de cada tramo.
  const gradients=limits.map((b,i)=>[0,1,2].map(j=>{
    if(i===0 || i===limits.length-1)return 0;
    const a=limits[i-1],c=limits[i+1];
    const l=(b[j]-a[j])/(b[0]-a[0]),r=(c[j]-b[j])/(c[0]-b[0]);
    return l*r>0?2*l*r/(l+r):0;
  }));
  return function margin(m,side){
    const d=wrap(m/LENGTH)*LENGTH,j=side<0 ? 1:2;
    const i=limits.findIndex(a=>a[0]>d),a=limits[i-1],b=limits[i];
    const step=b[0]-a[0],t=(d-a[0])/step;
    return mix(a[j],b[j],ease(t))+step*t*(1-t)*((1-t)*gradients[i-1][j]-t*gradients[i][j]);
  };
}

// Proyección de una parrilla sobre un circuito detallado con referencia
// filmada, vía de boxes propia y apartaderos de entrada y salida.
export function filmedCourse(source,{
  axis,length:LENGTH,terrain,margin,pitArea,pitOffset,idealLine,
  visualProgress,simulationProgress,referenceSpeed,referenceBank,
  pitPath,pitSide,pitEntry,pitExit,onboard,bankWeight,
}){
  const course=detailedCourse(source,{
    axis,length:LENGTH,terrain,margin,pitArea,pitOffset,idealLine,
    visualProgress,simulationProgress,referenceSpeed,levelPit:true,pitSide,
  });
  // Distancia al suelo con la moto vertical y brazo desde el eje de
  // balanceo de la cámara de carenado. Se acorta la altura al inclinar.
  course.onboard=onboard;
  const {project,heading,lean,lane}=course;
  const at=d=>{
    const {off,blend}=pitPath(d);
    return pointAt(course,d/LENGTH,idealLine(d/LENGTH)*(1-blend)+pitSide*off);
  };
  const count=Math.ceil((pitExit-pitEntry)/4);
  lane.points=Array.from({length:count+1},(_,i)=>at(mix(pitEntry,pitExit,i/count)));
  course.project=row=>{
    // En parrilla los metros son los de las casillas pintadas. La adaptación
    // temporal comienza al cruzar el pórtico, con la carrera ya en marcha.
    if(row.status==="grid"){
      const f=row.trackProgress*source.lengthM/LENGTH;
      const [x,y]=pointAt(course,f,row.lateralM||0);
      return {...row,x,y,trackProgress:f};
    }
    const p=project(row);
    if(row.status!=="running" || !row.stops?.[Math.round(row.progress)])return p;
    const d=(wrap(p.trackProgress+.5)-.5)*LENGTH;
    const {blend,off}=pitPath(d);
    if(!blend && !p.pitBlend)return p;
    // placeRider aplica el desplazamiento del carril normal. Solo añadimos
    // aquí el sobreancho real del ramal, sin duplicar la deriva lateral.
    const extra=off-pitOffset*blend;
    const lateralM=p.lateralM*(1-blend);
    const [x,y]=pointAt(course,p.trackProgress,lateralM+pitSide*extra);
    return {...p,x,y,lateralM,pitBlend:blend};
  };
  // En las horquillas el radio interior acorta el hueco longitudinal. Tras
  // trasladar la trazada hay que repartir el carril disponible otra vez sin
  // tocar las referencias de posición, tiempo u orden del simulador.
  course.projectRows=rows=>{
    const placed=rows.map(course.project);
    if(placed.length>1){
      placeTraffic(course,placed.filter(p=>!p.pitBlend),{
        lineAt:(_,r)=>r.lateralM, limit:5.48, clearance:3.26,
      });
    }
    return placed;
  };
  // El radio de la trazada da el equilibrio estacionario. El vídeo permite
  // ajustar la anticipación en los cambios de lado sin adelantar la moto.
  // Al salir de parrilla, al terminar o al tomar el ramal, enderezar sin salto.
  course.lean=row=>{
    if(row.status!=="running" || row.pitBlend)return 0;
    const f=row.trackProgress;
    const roll=mix(lean(row),referenceBank(f),bankWeight);
    const knee=.94, range=MAX_TILT-knee;
    const limit=Math.abs(roll)<knee ? roll :
      Math.sign(roll)*(knee+range*Math.tanh((Math.abs(roll)-knee)/range));
    let weight=1;
    if(row.progress!=null){
      weight=ease(row.progress*LENGTH/105);
      if(row.finishTime!=null && row.T)weight*=ease((row.T.length-1-row.progress)*LENGTH/88);
      if(row.stops?.[Math.round(row.progress)]){
        const d=(wrap(f+.5)-.5)*LENGTH;
        weight*=ease(Math.max(pitEntry-d,d-pitExit)/56);
      }
    }
    return limit*weight;
  };
  course.heading=(row,look=0)=>{
    if(!row.pitBlend)return heading(row,look);
    const d=(wrap(row.trackProgress+.5)-.5)*LENGTH+look;
    const [x,z]=at(d-2),[u,v]=at(d+2);
    return Math.atan2(v-z,u-x);
  };
  return course;
}
