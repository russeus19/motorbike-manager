import { pointAt, timeAtProgress } from "../../../utils/trackModel.js";
import { clamp, ease, mix } from "../common/course.js";
import { LENGTH } from "./axis.js";
import { LAP, simulationProgress } from "./pace.js";

// La referencia pasa a velocidad de carrera por la línea de meta. En la
// primera salida una moto aún acelera allí. Enlazar cada casilla con la
// vuelta a bordo poco antes del segundo pórtico, sin tocar el cronometraje.
export function gridProjection(source,course,lapSeconds=LAP){
  const project=course.project;
  const join=252,merge=simulationProgress(join/LENGTH);
  // Unos 1,5 m por cuadro a 60 Hz en esta recta. Usar la velocidad media
  // del primer tramo de pista libre suaviza los nudos de la tabla de tiempos.
  const step=1.5,exit=simulationProgress((join+step)/LENGTH);
  return row=>{
    const p=project(row);
    if((row.status!=="grid" && row.status!=="running") || !(row.gridDistM>0) ||
       !Number.isFinite(row.progress) || !Number.isFinite(row.trackProgress) ||
       !(row.T?.[0]>0 && row.T[1]>row.T[0]) || row.trackProgress>=merge ||
       row.stops?.[0] || p.pitBlend)return p;
    // Invertir el desfase longitudinal de la fila. El reloj se calcula
    // con progress y la posición física con trackProgress.
    const a=(row.stagger?.[0]||0)/source.lengthM,b=(row.stagger?.[1]||0)/source.lengthM;
    const at=f=>timeAtProgress(source,row,lapSeconds,(f+a)/(1+a-b));
    const duration=at(merge);
    const elapsed=row.status==="grid"
      ? row.T[0]*Math.sqrt(clamp(1+row.progress*source.lengthM/row.gridDistM))
      : timeAtProgress(source,row,lapSeconds,row.progress);
    const u=clamp(elapsed/duration);
    // Hermite desde reposo hasta la velocidad de salida del enlace.
    // El límite impide invertir el avance si una repetición trae huecos grandes.
    const slope=Math.min(2.7*(join+row.gridDistM),duration*step/(at(exit)-duration));
    const d=mix(-row.gridDistM,join,ease(u))-slope*u*u*(1-u);
    const trackProgress=d/LENGTH;
    // Mantener el carril de salida mientras se abre el pelotón. Después
    // se aplican los mismos márgenes laterales de adelantamiento que en pista.
    const lateralM=mix(row.gridLateralM,p.lateralM,ease(row.progress*source.lengthM/104));
    const [x,y]=pointAt(course,trackProgress,lateralM);
    // Al soltar el embrague se recogen las botas y el piloto se acopla
    // al depósito. El tiempo es local a la moto, también en las repeticiones.
    const delay=.105*Math.sin((row.gridDistM-18)*.811);
    const support=1-ease(elapsed/(1.26+delay));
    const tuck=1-ease(elapsed/(2.09+delay));
    return {...p,x,y,lateralM,trackProgress,support,tuck};
  };
}
