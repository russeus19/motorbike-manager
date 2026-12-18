import { field, LAP, model, previewAt } from "../../src/components/race3d/buriram/demo.js";
import { createCourse, sectionAt } from "../../src/components/race3d/buriram/course.js";
import { wrap } from "../../src/components/race3d/common/course.js";
import { local } from "../../src/components/race3d/buriram/axis.js";

export const course=createCourse(model);
export const fps=60, duration=42, detailDuration=39;
// Segundo de montaje, segundo de la vuelta, cámara, rótulo, lluvia,
// posición de parrilla, ángulos de inicio/fin de la órbita y velocidad.
export const summary=[
  [0,83.62,"follow","Salida de la 12"],
  [3.25,86.87,"onboard","Recta de meta"],
  [6.25,3.98,"tv","Curva 1"],
  [9.25,12.76,"follow","Recta larga"],
  [12.5,20.78,"tv","Curva 3"],
  [15.33,23.53,"onboard","Salida de la 3"],
  [18.6,33.27,"follow","Entrada a la 4"],
  [22,42.57,"onboard","Curvas 5 y 6"],
  [25.6,51.25,"detail","Curva 7",false,2,-141,-68,.65],
  [28.85,58.3,"follow","Curva 8"],
  [31.9,64.68,"tv","Curva 9"],
  [34.9,72.58,"onboard","Salida de la 11"],
  [38.42,80.8,"follow","Última curva",true],
];
export const details=[
  [0,83.9,"main","Tribuna principal"],
  [5.1,86.2,"facade","Boxes y terraza"],
  [9.1,87.29,"detail","Recta de salida",false,4,-140,-65,.39],
  [12.7,6.6,"c1","Grada Chang"],
  [16.4,19.05,"turn3","Horquilla"],
  [20.4,23.4,"detail","Aceleración",false,0,124,69,.38],
  [24.2,40.5,"lagoon","Laguna interior"],
  [28.65,66.84,"detail","Cambio de dirección",false,1,71,122,.51],
  [32.15,81.97,"last","Curva 12"],
  [35.55,85.31,"fly","Recta de meta"],
];
export const labels={follow:"Seguimiento",onboard:"A bordo",tv:"TV",detail:"Detalle",main:"Recta",
  facade:"Paddock",c1:"Curva 1",turn3:"Curva 3",lagoon:"Curvas 5 y 6",last:"Aérea",fly:"Aérea"};

function camera([a,b,c],[x,y,z],fov){
  const [u,v]=local(x,z),[U,V]=local(a,c);
  const reach=Math.hypot(u-U,v-V);
  return {x:u,y,z:v,yaw:Math.atan2(v-V,u-U),pitch:Math.atan2(b-y,reach),fov,
    distance:Math.hypot(reach,b-y),zoom:4};
}
export function shotAt(mode,t){
  if(mode==="main")return camera([-12+41*t,18.9+9*t,64+6*t],[174+39*t,15.69,-31],26);
  if(mode==="facade")return camera([91+72*t,5.25+3.1*t,10.6],[152+72*t,9.3,-24.3],33);
  if(mode==="c1")return camera([563+16*t,19-10*t,257+34*t],[634+7*t,6.05,331+31*t],29);
  if(mode==="turn3")return camera([722-47*t,87-19*t,1081-36*t],[769,3,945+15*t],43);
  if(mode==="lagoon")return camera([384-60*t,132-27*t,30+11*t],[319-13*t,1,178],43);
  if(mode==="last")return camera([-49+13*t,68-15*t,103-38*t],[26+27*t,2,39-27*t],49);
  if(mode==="fly")return camera([4+83*t,68-34*t,28-13*t],[178+82*t,4,-6],43);
}

// En las películas se emplean dorsales de prueba. Se conservan las motos,
// equipos, posiciones y animaciones que la vista de carrera está mostrando.
const numbers=[82,68,31,44,84,66,92,55,94,61,18,57,38,53,71,6,47,39,83,14,81,91];
const entrants=new Map(field.map((r,i)=>[r.id,{...r,number:numbers[i],name:"MM "+numbers[i],photoId:"test-"+i}]));
export function viewAt(index,kind){
  const pos=index/fps,solo=kind==="onboard";
  const list=kind==="details"?details:summary;
  const [cut,start,mode,title,rain=false,slot=4,from,to,rate=1]=solo?[0,0,"onboard","",false,0]:list.findLast(s=>index>=Math.round(fps*s[0]));
  const span=(list.find(s=>s[0]>cut)?.[0] ?? (kind==="details"?detailDuration:duration))-cut;
  const t=Math.max(0,Math.min(1,(pos-cut)/span));
  const time=LAP*wrap(((pos-cut)*rate+start)/LAP);
  const rider=entrants.get(field[slot].id);
  const state=previewAt(time,rider.id,solo);
  state.rows=state.rows.map(row=>({...row,info:entrants.get(row.id)}));
  const orbit=mode==="detail"?{angle:from+(to-from)*t,lift:.098+.095*t,distance:3.58}:null;
  const shotPose=shotAt(mode,t);
  return {state,mode,rider,time,practice:false,title:title || sectionAt(state.d).label,rain,atCut:index===Math.round(cut*fps),orbit,shotPose,rate};
}
