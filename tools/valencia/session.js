import { field, exhibition, LAP, model, previewAt } from "../../src/components/race3d/valencia/demo.js";
import { createCourse, sectionAt } from "../../src/components/race3d/valencia/course.js";
import { wrap } from "../../src/components/race3d/common/course.js";
import { local } from "../../src/components/race3d/valencia/axis.js";
import { buildRaceTimeline, raceStateAt } from "../../src/utils/trackModel.js";

export const course=createCourse(model);
export const fps=60, duration=45, detailDuration=42;
// Segundo del montaje, tiempo de vuelta, cámara, rótulo, lluvia,
// posición de parrilla, ángulos de inicio/fin de la órbita y velocidad.
export const summary=[
  [0,89.65,"follow","Recta de meta"],
  [3.6,.89,"onboard","Boxes"],
  [6.8,5.98,"tv","Aspar"],
  [9.78,14.74,"follow","Doohan"],
  [13.27,20.86,"onboard","Curva 3"],
  [16.12,25.15,"detail","Nico Terol",false,2,-150,-46,.48],
  [19.25,36.98,"follow","Ángel Nieto"],
  [22.56,42.15,"onboard","Afición"],
  [25.72,50.4,"tv","Bernat Martínez"],
  [28.93,55.74,"follow","Enlazada 9 y 10"],
  [32.66,63.83,"detail","Jaume Masià",false,3,121,54,.43],
  [35.74,67.1,"onboard","Subida a la 12"],
  [38.95,75.2,"follow","Curvón"],
  [42.07,83.8,"follow","Adrián Campos",true],
];
export const details=[
  [0,87.57,"main","El estadio de Cheste"],
  [4.25,91.79,"facade","Torre de control y boxes"],
  [8.52,1.81,"detail","Recta de salida",false,4,-140,-65,.39],
  [12.4,6.21,"c1","Jorge Martínez Aspar"],
  [16.29,14.67,"turn2","Grada amarilla"],
  [20.44,25.12,"detail","Primer giro a derechas",false,1,87,9,.44],
  [24.11,40.44,"green","Recta de la afición"],
  [28.25,57.88,"center","Sector interior"],
  [32.69,77.32,"last","Balsa y curvón"],
  [37.34,87.75,"fly","Meta"],
];
export const labels={grid:"Semáforo",follow:"Seguimiento",onboard:"A bordo",tv:"TV",detail:"Detalle",main:"Vista aérea",
  facade:"Paddock",c1:"Curva 1",turn2:"Curva 2",green:"Curvas 6 y 7",center:"Curvas 9 y 10",last:"Aérea",fly:"Aérea"};

export function camera([a,b,c],[x,y,z],fov){
  const [u,v]=local(x,z),[U,V]=local(a,c);
  const reach=Math.hypot(u-U,v-V);
  return {x:u,y,z:v,yaw:Math.atan2(v-V,u-U),pitch:Math.atan2(b-y,reach),fov,
    distance:Math.hypot(reach,b-y),zoom:4};
}
export function shotAt(mode,t){
  if(mode==="main")return camera([792-91*t,293-104*t,-86-77*t],[89-52*t,4,-168-95*t],41);
  if(mode==="facade")return camera([-115+185*t,18+3*t,-23],[14+167*t,9,24],41);
  if(mode==="c1")return camera([371+79*t,64-17*t,10-65*t],[508+50*t,-6,-45-68*t],35);
  if(mode==="turn2")return camera([547-48*t,89-37*t,-223-61*t],[587-37*t,-1,-353],39);
  if(mode==="green")return camera([327-148*t,24+20*t,-331],[247-151*t,9,-389],24);
  if(mode==="center")return camera([27+119*t,80-19*t,-334],[163+102*t,2,-261],41);
  if(mode==="last")return camera([-161-56*t,80+17*t,-105+81*t],[-318-74*t,8,-126+74*t],42);
  if(mode==="fly")return camera([-234+157*t,114-61*t,-129+49*t],[53+148*t,7,9],33);
}

// En las películas se emplean dorsales de prueba. Se conservan las motos,
// equipos, posiciones y animaciones que la vista de carrera está mostrando.
const numbers=[82,68,31,44,84,66,92,55,94,61,18,57,38,53,71,6,47,39,83,14,81,91];
const entrants=new Map(field.map((r,i)=>[r.id,{...r,number:numbers[i],name:"MM "+numbers[i],photoId:"test-"+i}]));
export function sample(time,mode,slot=4,solo=false,orbit=null,shotPose=null,rain=false){
  const rider=entrants.get(field[slot].id);
  const state=previewAt(time,rider.id,solo);
  state.rows=state.rows.map(row=>({...row,info:entrants.get(row.id)}));
  return {state,mode,rider,time,practice:false,title:sectionAt(state.d).label,rain,orbit,shotPose};
}

export const startDuration=21;
export const startCuts=[
  [0,"grid","Parrilla de salida"],
  [3.95,"follow","Salida"],
  [7.6,"onboard","Recta de meta"],
  [11.98,"tv","Frenada de Aspar"],
  [14.93,"follow","Hacia Doohan"],
  [18.38,"onboard","Curva Doohan"],
];

// Usar el reloj y las filas de la carrera. La vista de una vuelta rápida
// ya pasa por la línea a velocidad de carrera y no sirve para la salida.
const grid=exhibition(field[4],false);
const timeline=buildRaceTimeline(model,grid.frames,grid.laps,grid.lapSeconds);
const gridId=field[4].id;
const distance=row=>course.project(row).trackProgress*course.lengthM;
const atTime=t=>distance(raceStateAt(model,timeline,t).rows.find(r=>r.id===gridId));
export function startAt(index){
  const pos=index/fps,time=Math.max(0,pos-3);
  const [cut,mode,title]=startCuts.findLast(s=>index>=Math.round(fps*s[0]));
  const {rows,order}=raceStateAt(model,timeline,time);
  const ref=rows.find(r=>r.id===gridId);
  const d=distance(ref),dt=1/fps;
  const speed=time>0?Math.round(3.6*(atTime(time+dt)-atTime(time-dt))/(2*dt)):0;
  const state={rows:rows.map(row=>({...row,info:entrants.get(row.id)})),ref,d,speed,
    leaderId:order[0].id,position:order.findIndex(r=>r.id===gridId)+1};
  const shotPose=mode==="grid"?camera([-54+1.6*pos,3.54-.09*pos,1.31-.33*pos],[19,3.19,0],15):null;
  return {state,mode,rider:entrants.get(gridId),time,title,shotPose,practice:false,rain:false,
    startLights:pos<3?Math.floor(pos*2):null,atCut:index===Math.round(cut*fps),rate:1};
}

export function viewAt(index,kind){
  if(kind==="start")return startAt(index);
  const pos=index/fps,solo=kind==="onboard";
  const list=kind==="details"?details:summary;
  const [cut,start,mode,title,rain=false,slot=4,from,to,rate=1]=solo?[0,0,"onboard","",false,0]:list.findLast(s=>index>=Math.round(fps*s[0]));
  const span=(list.find(s=>s[0]>cut)?.[0] ?? (kind==="details"?detailDuration:duration))-cut;
  const t=Math.max(0,Math.min(1,(pos-cut)/span));
  const time=LAP*wrap(((pos-cut)*rate+start)/LAP);
  const orbit=mode==="detail"?{angle:from+(to-from)*t,lift:.098+.095*t,distance:3.58}:null;
  const shot=sample(time,mode,slot,solo,orbit,shotAt(mode,t),rain);
  return {...shot,title:title||shot.title,atCut:index===Math.round(cut*fps),rate};
}
