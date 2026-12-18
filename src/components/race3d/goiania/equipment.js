import { startBoard } from "../common/startBoard.js";
import { addAssistance } from "../common/assistance.js";
import { local } from "./axis.js";
import { booth, tvTower, floodlight, brakingBoards } from "../common/trackside.js";
import { personnel } from "../jerez/crew.js";
import { LENGTH, margin } from "./course.js";
import { galicia, bulls, repeated } from "./graphics.js";

const steel=0x6a7175,zinc=0xb4bdc4,navy=0x10385e;

export const GANTRIES=[
  {m:3,left:-18.84,right:9.55,clear:6.96,key:"Salida"},
  {m:3077,left:-23.63,right:28.11,clear:6.53,key:"Pasarela"},
];

function startBridge(scene,{box,bar,at},sign,{left,right,clear}){
  const center=(left+right)*.5,w=right-left;
  const color=0x0b4985;
  for(const z of [left,right]){
    box(0,clear*.5,z,1.14,clear+1.12,.87,color);
    box(0,.14,z,1.5,1.68,1.12,steel);
    box(0,clear+.81,z,1.78,1.95,1.19,color);
    for(const s of [-1,1])bar([s*.43,clear-1.6,z],[s*.54,clear+.2,z-Math.sign(z)*2.09],.17,color,true);
  }
  box(0,clear+.76,center,1.47,1.57,w+.89,color);
  for(const s of [-1,1]){
    box(s*.73,clear+.025,center,.094,.1,w,zinc,false);
    const u=s<0?left:right,v=s<0?right:left;
    sign(at(s*.769,clear+.045,u),at(s*.769,clear+.045,v),1.52,"Pórtico Estrella Galicia",
      repeated(galicia,3),3072,174);
  }
  return startBoard(scene,{at,box},clear);
}

function footbridge({box,bar,at},sign,{left,right,clear}){
  const center=(left+right)/2,w=right-left,deck=clear+.65;
  box(0,clear+.32,center,5.84,.64,w+1.4,0x70747a);
  box(0,deck+.01,center,5.43,.144,w+1.4,0x8c8278);
  for(const s of [-1,1]){
    const z=s<0?left:right;
    for(const x of [-1.77,1.77]){
      box(x,clear/2-1.19,z,.98,clear+2.89,1.31,0xb6b8b5);
      box(x,.24,z,1.4,1.81,1.65,0x404c60);
      bar([x,clear-2.67,z],[x,clear,z-4.91*s],.63,steel,true);
    }
    const a=2.92*s;
    box(a,deck+1.07,center,.24,2.38,w+1.19,navy);
    box(a,deck+2.24,center,.32,.11,w+1.26,zinc,false);
    for(let j=0;j<26;j++){
      const m=left+j*w/25;
      box(a,deck+1.59,m,.071,3.1,.078,zinc,false);
      if(j<25)bar([a,deck+2.3,m],[a,deck+3.1,m+w/25],.044,steel);
    }
    const l=s<0?left:right,r=s<0?right:left;
    sign(at(s*3.083,clear+.14,l),at(s*3.083,clear+.14,r),2.73,"Pasarela · Red Bull",bulls,4096,250);
    // Escaleras de acceso al paddock. Dos tramos y un rellano elevado.
    for(let k=0;k<2;k++){
      const start=z+s*(k*9+.61),Y=deck-k*3.51;
      for(let j=0;j<=18;j++)box(0,Y-j*.191,start+s*j*.441,4.55,.29,.492,0xa39e92,false);
      box(0,Y-1.92,start+s*4,4.63,.24,8.91,steel);
      for(const x of [-2.27,2.27]){
        bar([x,Y-.23,start],[x,Y-3.74,start+s*7.95],.28,steel,true);
        bar([x,Y+1.08,start],[x,Y-2.46,start+s*7.95],.081,zinc);
        for(let j=0;j<6;j++)box(x,Y+.4-j*.666,start+s*j*1.54,.078,1.28,.074,zinc,false);
      }
    }
  }
  for(const x of [-2.23,-.81,.81,2.23])box(x,clear-.14,center,.26,.41,w-.1,steel);
}

export function equipment(scene,course,kit,{sign},heightAt){
  const crew=personnel(scene,246);
  let display;
  for(const item of GANTRIES){
    const frame=kit.frame(course.world(item.m),course.tangent(item.m/LENGTH));
    if(item.key==="Salida")display=startBridge(scene,frame,sign,item);
    else footbridge(frame,sign,item);
  }
  brakingBoards(kit,sign,course,LENGTH,[[636,-1,[250,200,150,100,50]],[1416,-1,[100,50]],
    [1982,1,[150,100,50]],[2599,1,[100,50]],[3241,-1,[150,100,50]]]);
  const anchor=(m,s,dist)=>{
    const yaw=course.tangent(m/LENGTH)+(s>0?Math.PI:0);
    const [x,,z]=course.world(m,s*dist);
    return [kit.frame([x,course.ground(x,z),z],yaw),yaw];
  };
  for(const [m,s] of [[-108,-1],[-29,-1],[94,-1],[167,1],[368,-1],[569,-1],
    [789,1],[1126,-1],[1345,-1],[1667,1],[2001,1],[2461,-1],[2858,-1],[3348,-1]]){
    const [frame]=anchor(m,s,margin(m,s)+3.36);
    floodlight(frame,12.88+(m%7)*.4,false);
  }
  for(const [m,s] of [[106,-1],[278,1],[584,-1],[754,1],[966,-1],[1221,-1],[1402,1],
    [1540,1],[1683,-1],[1857,1],[2042,1],[2143,-1],[2321,1],[2518,-1],
    [2688,-1],[2853,1],[2961,-1],[3135,-1],[3292,-1],[3558,-1],[3780,-1]]){
    const [frame,yaw]=anchor(m,s,margin(m,s)+2.35);
    booth(frame,crew,yaw);
  }
  for(const [m,s] of [[211,1],[502,1],[813,1],[1260,1],[1575,1],[1902,-1],
    [2154,1],[2440,-1],[2890,1],[3381,-1]]){
    const [frame,yaw]=anchor(m,s,margin(m,s)+9.1);
    tvTower(frame,crew,yaw);
  }
  // Aparcamientos de intervención rápida y del puesto sanitario. Se dejan
  // libres los pasos detrás del muro y el acceso a la variante corta.
  const posts=[
    [589,39,.2,1],[598,41,.16,0],[552,366,-.58,0],[560,361,-.58,1],
    [55,346,.31,1],[66,349,.31,0],[205,281,-1.37,0],[207,271,-1.39,1],
    [489,142,.23,0],[498,144,.29,1],[-80,150,.49,0],[-71,154,.49,1],
    [-131,130,.09,1],[-119,131,.11,1],[-111,132,.09,0],[-402,246,.13,1],
  ];
  addAssistance(scene,kit,crew,posts,(u,v)=>{
    const [x,z]=local(u,v);
    return [x,heightAt(x,z),z];
  });
  crew.finish();
  return display;
}
