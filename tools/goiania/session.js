import { field, LAP, model, previewAt } from "../../src/components/race3d/goiania/demo.js";
import { createCourse, sectionAt } from "../../src/components/race3d/goiania/course.js";
import { wrap } from "../../src/components/race3d/common/course.js";
import { local } from "../../src/components/race3d/goiania/axis.js";

export const course=createCourse(model);
export const fps=60, duration=42, detailDuration=39;
// Segundo de montaje, segundo de la vuelta, cámara, rótulo, lluvia,
// posición de parrilla, ángulos de inicio/fin de la órbita y velocidad.
export const summary=[
  [0,83.23,"follow","Salida de la 14"],
  [3.7,86.93,"onboard","Recta de meta"],
  [7.4,4.41,"tv","Frenada de la 1"],
  [10.43,8.48,"follow","Curva 1"],
  [13.36,15.11,"onboard","Salida de la 2"],
  [16.4,21.03,"tv","Curva 3"],
  [19.25,28.76,"detail","Curva 4",false,2,-136,-44,.53],
  [22.47,37.28,"follow","Cambio de dirección"],
  [25.67,43.32,"onboard","Curvas 6 y 7"],
  [29.67,51.61,"tv","Curva 8"],
  [32.66,62.32,"follow","Curvas 10 y 11"],
  [35.88,72.27,"onboard","Pasarela"],
  [38.98,78.19,"follow","Última enlazada",true],
];
export const details=[
  [0,83.19,"main","Tribunas de meta"],
  [4.23,87.42,"facade","Boxes y control"],
  [8.52,88.8,"detail","Recta de salida",false,4,-140,-65,.39],
  [11.77,7.83,"c1","Curvas 1 y 2"],
  [15.82,26.86,"turn4","Curva 4"],
  [20.06,43.29,"detail","Horquilla",false,0,124,69,.38],
  [24.13,52.26,"turn9","Interior del circuito"],
  [27.95,61.63,"detail","Cambio de dirección",false,1,71,122,.51],
  [31.77,78.49,"last","Curva 13"],
  [35.41,85.37,"fly","Recta de meta"],
];
export const labels={follow:"Seguimiento",onboard:"A bordo",tv:"TV",detail:"Detalle",main:"Recta",
  facade:"Paddock",c1:"Curva 1",turn4:"Curva 4",turn9:"Curvas 8 y 9",last:"Aérea",fly:"Aérea"};

function camera([a,b,c],[x,y,z],fov){
  const [u,v]=local(x,z),[U,V]=local(a,c);
  const reach=Math.hypot(u-U,v-V);
  return {x:u,y,z:v,yaw:Math.atan2(v-V,u-U),pitch:Math.atan2(b-y,reach),fov,
    distance:Math.hypot(reach,b-y),zoom:4};
}
export function shotAt(mode,t){
  if(mode==="main")return camera([-390+151*t,37+8*t,11+14*t],[-163+131*t,14,-13],34);
  if(mode==="facade")return camera([-186+165*t,13.89+.74*t,-3.1],[-109+183*t,14.956,24],34);
  if(mode==="c1")return camera([529+92*t,74-29*t,113+45*t],[741-7*t,5,65+44*t],35.5);
  if(mode==="turn4")return camera([85+74*t,111-21*t,148-26*t],[170+9*t,-1,283-30*t],44);
  if(mode==="turn9")return camera([368-79*t,41+21*t,110+77*t],[156-78*t,7,92],31);
  if(mode==="last")return camera([-367+26*t,83-11*t,218-24*t],[-469+24*t,1,111-48*t],43);
  if(mode==="fly")return camera([-298+187*t,98-49*t,-54+17*t],[19+120*t,10,8],41);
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
