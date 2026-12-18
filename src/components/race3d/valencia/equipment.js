import { startBoard } from "../common/startBoard.js";
import { addAssistance } from "../common/assistance.js";
import { booth, tvTower, floodlight, brakingBoards } from "../common/trackside.js";
import { personnel } from "../jerez/crew.js";
import { repeated } from "../common/lettering.js";
import { local, LENGTH } from "./axis.js";
import { margin } from "./layout.js";
import { motor, timekeeper } from "./graphics.js";

const steel=0x5d6972,zinc=0xb3bbc2,dark=0x1d242b;
export const GANTRIES=[
  {m:20,left:-22.54,right:9.12,clear:6.11,n:3,start:true},
  {m:257,left:-17.1,right:9.12,clear:5.97,n:3,pit:true},
  {m:1970,left:-26.05,right:13.2,clear:6.2,n:2,watch:true},
  {m:2860,left:-22.3,right:24.1,clear:6.22,n:4},
];

function arch(scene,frame,sign,{left,right,clear,n,start,pit,watch}){
  const {box,bar,at}=frame,h=start?2.36:watch?2.37:2.08;
  const center=(left+right)*.5,w=right-left;
  const count=Math.ceil(w/1.76);
  for(const z of [left,right]){
    const narrow=z>0 && (pit || start);
    if(narrow){
      box(0,clear*.5,z,.48,clear,.24,steel);
      box(0,1.14,z,.72,.24,.374,zinc,false);
    }else{
      box(0,0,z,1.53,2.77,1.27,0x44484a);
      box(0,1.29,z,1.47,.24,1.26,0xe86920,false);
      for(const u of [-.51,.51]){
        for(const v of [-.37,.37])box(u,clear*.5,z+v,.111,clear,.111,steel);
        for(let i=1;i<6;i++)bar([u,i,z-.37],[u,i+1,z+.37],.067,zinc);
        bar([u,clear-1.6,z],[u,clear+.44,z-Math.sign(z)*2.21],.12,steel,true);
      }
    }
  }
  for(const s of [-1,1]){
    for(const y of [clear,clear+h])box(s*.558,y,center,.125,.11,w+.86,zinc,false);
    for(let i=0;i<count;i++){
      const a=left+i*w/count,b=left+(i+1)*w/count;
      bar([s*.47,clear+.11,a],[s*.47,clear+h-.11,b],.087,steel);
      bar([s*.47,clear+.07,a],[-s*.47,clear+.07,b],.072,zinc);
    }
    const panel=(a,b,y,ht,k,draw)=>{
      const x=s*.651;
      if(s>0)[a,b]=[b,a];
      sign(at(x,y,a),at(x,y,b),ht,k,draw,Math.abs(b-a)>18?3072:1536,198);
    };
    if(start){
      panel(left,-2,clear,h,"Salida · Lona izquierda",repeated(motor,2));
      panel(2,right,clear,h,"Salida · Lona derecha",motor);
      panel(-13.27,-4.47,clear-.964,.94,"Salida · Faldón",repeated(motor,2));
      panel(2.27,8.85,clear-.96,.94,"Salida · Faldón derecho",repeated(motor,2));
    }else panel(left,right,clear,h,"Pórtico · "+n,repeated(watch?timekeeper:motor,n));
  }
  box(0,clear+h*.5,center,1.21,h-.1,w,watch?0xf9fafa:0xb51b27);
  if(!start)return;
  // Los faldones tienen un cajón opaco. Desde la pista no debe asomar
  // la cara posterior del rótulo al acercarse a la estructura.
  for(const [a,b] of [[-13.27,-4.47],[2.27,8.85]]){
    const mid=(a+b)*.5;
    box(0,clear-.49,mid,1.278,.95,b-a,0xa61e29,false);
    box(0,clear-.974,mid,1.306,.044,b-a+.02,steel,false);
    for(const z of [a+.24,b-.24])box(0,clear-.039,z,1.29,.138,.057,zinc,false);
  }
  // Las dos filas de luces y el reloj comparten el hueco central de
  // cuatro metros. Ambos quedan por delante del bastidor y de las lonas.
  box(-.63,clear+h/2,0,.137,h,4.1,dark,false);
  for(const z of [-2,2])box(-.86,clear+h*.5,z,.52,h,.071,steel,false);
  box(-.886,clear+h,0,.671,.075,4.15,steel,false);
  // Soporte para cámara superlenta y mástil del juez de salida.
  box(0,clear-.81,-.02,.08,1.55,.092,steel,false);
  box(-.19,clear-1.63,-.02,.55,.31,.359,dark,false);
  box(-.521,clear-1.63,-.02,.118,.217,.227,0x101419,false);
  box(-.585,clear-1.63,-.02,.016,.149,.143,0x38536b,false);
  box(-.51,clear-1.47,-.02,.328,.033,.316,steel,false);
  box(0,4.37,left,3.54,.21,3.59,zinc);
  box(0,5.17,left,3.48,1.42,3.51,0x254763);
  box(0,6.43,left,3.67,.17,3.6,0xe3e0db);
  return startBoard(scene,frame,clear+h-.175,{faceX:-.791,clockZ:0,clockDrop:1.19});
}
function crane({box,bar}){
  box(0,.92,0,6.1,1.73,2.21,0xcacdd0);
  box(1.86,2.1,0,1.99,1.68,2.12,0xe5e8e4);
  box(1.89,2.19,0,1.55,1.21,2.19,0x38414b,false);
  for(const s of [-1,1]){
    for(const x of [-2.32,1.96])box(x,.415,1.24*s,.945,1.04,.41,dark,false);
    bar([0,2.8,0],[.15,0,s*3.47],.23,zinc);
  }
  const a=[-1.49,1.87,0],b=[1.11,18,.24],c=[4.4,29.42,1.1];
  bar(a,b,.72,0xe8e8d9,true);bar(b,c,.51,0xdedbd0);
  bar([-1.26,2,0],[1.14,17,0],.18,steel);bar(c,[8,26.24,2.25],.14,zinc);
  box(8,26.11,2.15,.92,.72,.92,dark,false);
}

export function equipment(scene,course,kit,{sign},heightAt){
  const crew=personnel(scene,188);
  let display;
  for(const item of GANTRIES){
    const frame=kit.frame(course.world(item.m),course.tangent(item.m/LENGTH));
    const clock=arch(scene,frame,sign,item);
    if(clock)display=clock;
  }
  brakingBoards(kit,sign,course,LENGTH,[
    [507,-1,[200,150,100,50]],[892,1,[150,100,50]],[1240,-1,[100,50]],
    [1699,1,[150,100,50]],[2264,1,[150,100,50]],[2691,-1,[100,50]],
    [3033,-1,[100,50]],[3574,1,[150,100,50]],
  ]);
  const ground=(u,v)=>{
    const [x,z]=local(u,v);
    return [x,heightAt(x,z),z];
  };
  function place(build,m,s,distance){
    const yaw=course.tangent(m/LENGTH)+(s>0?Math.PI:0);
    const [x,,z]=course.world(m,s*(margin(m,s)+distance));
    build(kit.frame([x,heightAt(x,z),z],yaw),crew,yaw);
  }
  for(const [m,s] of [[-117,-1],[83,-1],[162,-1],[352,-1],[493,-1],[688,1],[949,1],
    [1106,-1],[1258,1],[1488,1],[1714,1],[1873,-1],[2109,1],[2243,1],[2410,-1],
    [2576,1],[2710,1],[2905,1],[3008,-1],[3213,-1],[3351,1],[3509,-1],[3630,1],[3800,-1]]){
    place(booth,m,s,2.87);
  }
  for(const [m,s] of [[148,-1],[391,-1],[813,1],[1158,-1],[1537,1],[1836,-1],
    [2053,1],[2283,-1],[2768,1],[3116,-1],[3277,-1],[3637,1]])place(tvTower,m,s,8.88);
  for(const [x,z,yaw] of [[-76,-43,0],[146,-36,0],[383,-41,0],[301,-430,Math.PI],
    [-352,-268,-.64],[-433,-122,-1.13],[639,-338,1.6],[623,-127,1.6],[-124,45,Math.PI]]){
    floodlight(kit.frame(ground(x,z),yaw),13.1,false);
  }
  for(const [x,z,yaw] of [[-68,-39,0],[109,-38,.17],[458,-41,.17],[229,-275,-.24],
    [-80,-337,-.26],[-194,-97,.21]])crane(kit.frame(ground(x,z),yaw));
  addAssistance(scene,kit,crew,[
    [-212,-68,.63,1],[-219,-65,.55,0],[-114,-29,.43,0],[-103,-36,.43,1],
    [71,-34,-.1,1],[84,-34,-.1,1],[94,-34,-.1,0],[481,-45,.27,0],
    [502,-123,-.53,1],[521,-254,-.28,0],[214,-274,.12,0],[221,-279,.12,1],
    [24,-310,-.36,0],[7,-187,-.33,1],[16,-186,.31,0],[195,-92,.53,1],
  ],ground);
  crew.finish();
  return display;
}
