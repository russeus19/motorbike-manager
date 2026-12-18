import { ease, wrap } from "../common/course.js";
import { gridProjection } from "../common/launch.js";
import { filmedCourse, racingLine } from "../common/filmedCourse.js";
import { axis, terrain, LENGTH } from "./axis.js";
import { margin, pitArea, pitOffset } from "./layout.js";
import { LAP, visualProgress, simulationProgress, referenceSpeed, referenceBank } from "./pace.js";
import { path } from "./line.js";

export { LENGTH, CONTROL, terrain } from "./axis.js";
export { margin, pitArea, pitOffset } from "./layout.js";
export { visualProgress, simulationProgress, referenceSpeed } from "./pace.js";

export const TURNS=[
  [325,"Big Red"],[590],[842],[935],[1024],[1180],[1391],[1557],[1649],[1841],
  [2253],[3455],[3684],[3785],[3971],[4192],[4296],[4476],[4725],[5026,"The Andretti"],
].map(([m,name],i)=>[m,name||"Curva "+(i+1)]);
export const SECTIONS=[
  {at:0,station:LENGTH-180,turn:0,label:"Recta de meta"},
  ...TURNS.map(([a,name],i)=>{
    const step=a-(TURNS[i-1]?.[0]||0);
    return {at:a-Math.min(i===0?215:136,.58*step),
      station:a-Math.min(i===0?136:71,.42*step),turn:i+1,
      label:name.startsWith("Curva ")?name:"C"+(i+1)+" · "+name};
  }),
];
export function sectionAt(m){
  const d=wrap(m/LENGTH)*LENGTH;
  return d>=5120?SECTIONS[0]:SECTIONS.findLast(s=>d>=s.at);
}
export const idealLine=racingLine(path,LENGTH);
export function halfWidth(m){
  const d=wrap(m/LENGTH)*LENGTH;
  const zone=(a,b,c,h)=>ease((d-a)/(b-a))*(1-ease((d-c)/(h-c)));
  const straight=1-ease((d-68)/95)+ease((d-5038)/106);
  return 6.24+1.35*straight+4.25*zone(160,301,325,398)
    +2.82*zone(2102,2236,2258,2323)+1.88*zone(3184,3405,3465,3610)
    +.86*zone(3610,3670,3700,3760)+1.22*zone(4948,5016,5043,5083);
}
// El ramal se abre antes de la 20, ciñe su vértice por dentro y sube
// paralelo a la recta. La banda de incorporación acaba antes de Big Red.
export function pitPath(d){
  const blend=ease((d+648)/122)*(1-ease((d-177)/112));
  const inside=4.48*(1-ease((d+475)/64));
  const merge=3.98*ease((d-70)/128);
  return {blend,off:blend*(pitOffset-inside-merge)};
}
export function createCourse(source,lapSeconds=LAP){
  const course=filmedCourse(source,{
    axis,length:LENGTH,terrain,margin,pitArea,pitOffset,idealLine,pitPath,
    visualProgress,simulationProgress,referenceSpeed,referenceBank,
    pitSide:-1,pitEntry:-648,pitExit:289,bankWeight:.81,
    onboard:{pitch:-.012,roll:1.016,fov:62.6,height:1.038,arm:.87},
  });
  // En la 20 el ramal rodea el piano interior. Tiene que seguir la misma
  // normal interpolada que la malla, también entre dos muestras del eje.
  course.lane.followRibbon=true;
  course.lane.cameraRoom=2.04;
  course.project=gridProjection(source,course,lapSeconds,LENGTH,simulationProgress,182);
  course.raceKit={...course.raceKit,gridPose:true};
  return course;
}
