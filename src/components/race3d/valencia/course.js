import { ease, wrap } from "../common/course.js";
import { gridProjection } from "./launch.js";
import { filmedCourse, racingLine } from "../common/filmedCourse.js";
import { axis, terrain, LENGTH } from "./axis.js";
import { margin, pitArea, pitOffset } from "./layout.js";
import { visualProgress, simulationProgress, referenceSpeed, referenceBank } from "./pace.js";
import { path } from "./line.js";

export { LENGTH, CONTROL, terrain } from "./axis.js";
export { margin, pitArea, pitOffset } from "./layout.js";
export { visualProgress, simulationProgress, referenceSpeed } from "./pace.js";

export const TURNS=[
  [528,"Jorge Martínez Aspar"],[911,"Michael Doohan"],[1073,"Curva 3"],[1254,"Nico Terol"],
  [1410,"Curva 5"],[1716,"Ángel Nieto"],[2043,"Afición"],[2301,"Bernat Martínez"],
  [2469,"Curva 9"],[2577,"Curva 10"],[2726,"Jaume Masià"],[3055,"Champi Herreros"],
  [3268,"Curvón"],[3595,"Adrián Campos"],
];
export const SECTIONS=[
  {at:0,station:LENGTH-132,turn:0,label:"Recta de meta"},
  ...TURNS.map(([a,name],i)=>({
    at:a-Math.min(i===13?130:111,(a-(TURNS[i-1]?.[0]||0))*.54),
    station:a-(i===0?94:i===12?83:Math.min(49,(a-(TURNS[i-1]?.[0]||0))*.44)),
    turn:i+1,label:name.startsWith("Curva ")?name:"C"+(i+1)+" · "+name,
  })),
];
export function sectionAt(m){
  const d=wrap(m/LENGTH)*LENGTH;
  return d>=3696?SECTIONS[0]:SECTIONS.findLast(s=>d>=s.at);
}
export const idealLine=racingLine(path,LENGTH);
export function halfWidth(m){
  const d=(wrap(m/LENGTH+.5)-.5)*LENGTH;
  return 6.04+.56*ease((d+426)/85)*(1-ease((d-379)/120));
}
export function pitPath(d){
  // Tras el muro sigue un carril independiente, separado por flechas
  // hasta cerca de la primera frenada. La moto converge con la trazada
  // cuando desaparece la isleta, no al pasar el último box.
  const blend=ease((d+318)/134)*(1-ease((d-414)/76));
  const island=5.75*ease((d+289)/98)*(1-ease((d+190)/109));
  const exit=4.18*ease((d-352)/96);
  return {blend,off:blend*(pitOffset+island-exit)};
}
export function createCourse(source,lapSeconds){
  const course=filmedCourse(source,{
    axis,length:LENGTH,terrain,margin,pitArea,pitOffset,idealLine,pitPath,
    visualProgress,simulationProgress,referenceSpeed,referenceBank,
    pitSide:1,pitEntry:-318,pitExit:490,bankWeight:.84,
    onboard:{pitch:-.019,roll:1.026,fov:61.5,height:1.055,arm:.946},
  });
  course.lane.cameraRoom=1.94;
  course.project=gridProjection(source,course,lapSeconds);
  course.raceKit={...course.raceKit,gridPose:true};
  // La salida desemboca en el apoyo de Aspar. El balanceo se recupera
  // mientras se acaba la isleta para que la moto no atraviese recta el giro.
  const lean=course.lean;
  course.lean=row=>{
    if(row.status==="running" && row.stops?.[Math.round(row.progress)]){
      const d=(wrap(row.trackProgress+.5)-.5)*LENGTH;
      if(d>352 && d<546){
        return lean({...row,pitBlend:0,stops:null})*ease((d-352)/170);
      }
    }
    return lean(row);
  };
  return course;
}
