import * as THREE from "three";
import { startBoard } from "../common/startBoard.js";
import { booth, tvTower, floodlight, brakingBoards } from "../common/trackside.js";
import { personnel } from "../jerez/crew.js";
import { paintTexture, faces } from "../jerez/kit.js";
import { repeated, rect, text } from "../common/lettering.js";
import { addAssistance } from "../common/assistance.js";
import { timing } from "../common/timing.js";
import { LENGTH } from "./axis.js";
import { margin } from "./layout.js";
import { sponsor, texas } from "./graphics.js";

const steel=0x5d6972,zinc=0xb3bbc2,dark=0x1d242b;
// Estaciones, apoyos laterales y gálibos. Las pasarelas cruzan las dos
// vallas y tienen escaleras independientes del pórtico de cronometraje.
export const GANTRIES=[
  {m:0,left:-10.22,right:13.21,clear:6.42,key:"gp",n:3,start:true},
  {m:421,left:-20,right:42,clear:6.93,key:"motul",n:7},
  {m:761,left:-26,right:28,clear:6.96,key:"gp",n:5,bridge:true},
  {m:1794,left:-32,right:32,clear:6.78,key:"cota",n:4,bridge:true},
  {m:2101,left:-23,right:34,clear:6.67,key:"gp",n:6},
  {m:2914,left:-31,right:24,clear:6.68,key:"motul",n:7},
  {m:4118,left:-28,right:38,clear:7.01,key:"gp",n:6,bridge:true},
  {m:4901,left:-28,right:39,clear:6.74,key:"race",n:7},
];
function arch(scene,frame,sign,{left,right,clear,n,start,key,bridge}){
  const {at,box,bar}=frame,span=right-left,z0=(left+right)*.5;
  const h=bridge?2.71:start?2.28:2.08,d=bridge?1.87:.59;
  for(const z of [left,right]){
    if(start){
      box(0,clear*.5,z,.54,clear,.29,zinc);
      box(0,clear-.7,z,.78,1.33,.44,steel);
    }else{
      box(0,-.17,z,2*d+.62,3.8,1.76,0x53545b);
      for(const u of [-d,d]){
        for(const v of [-.49,.49])box(u,clear*.5,z+v,.182,clear+2.17,.176,steel);
        for(let i=1;i<6;i++)bar([u,i,z-.49],[u,i+1,z+.49],.093,zinc);
        bar([u,clear-1.6,z],[u,clear+.44,z-Math.sign(z)*2.21],.12,steel,true);
      }
    }
    if(!bridge)continue;
    const side=Math.sign(z);
    for(const s of [-1,1]){
      const v=z+side*2.7;
      bar([-12,0,v+s*1.52],[0,clear,v+s*1.52],.44,zinc,true);
      bar([-12,1.3,v+s*1.52],[0,clear+1.3,v+s*1.52],.094,steel);
      box(0,clear*.5-1,v+s*1.52,.23,clear+3.99,.23,steel);
      for(let j=0;j<12;j++)box(-j,clear+.71-j*clear/12,v+s*1.52,.093,1.56,.092,zinc,false);
    }
    box(.08,clear,z+side*2.24,3.8,.34,4.63,steel);
    for(let i=0;i<34;i++)box(-i*12/34,clear-i*clear/34,z+side*2.67,.37,.21,3.04,zinc,false);
  }
  const count=Math.ceil(span/2.87);
  for(const s of [-1,1]){
    for(const y of [clear,clear+h])box(s*d,y,z0,.15,.13,span+.65,zinc,false);
    for(let i=0;i<count;i++){
      const a=left+i*span/count,b=left+(i+1)*span/count;
      bar([s*d,clear+.067,a],[s*d,clear+h-.087,b],.087,steel);
      bar([s*d,clear+.07,a],[-s*d,clear+.07,b],.073,zinc);
    }
    const a=s>0?right:left,b=s>0?left:right;
    sign(at(s*(d+.099),clear+.01,a),at(s*(d+.099),clear+.01,b),h,
      "Pórtico · "+key+" "+n,repeated(sponsor[key].draw,n),3072,start?264:144);
  }
  box(0,clear+.094,z0,d*2,.24,span,steel);
  if(bridge){
    box(0,clear+h+.063,z0,2*d+.38,.18,span+.4,0xbec5ce);
    box(0,clear-.19,z0,2*d+.13,.34,span,0x474950);
    for(let j=1;j<count;j++)box(0,clear-.44,left+span*j/count,2*d,.18,.19,zinc,false);
  }
  if(start)return startBoard(scene,frame,clear,{faceX:-.4,clockZ:5.41});
}

// Torre negra de posiciones, junto a la línea de incorporación a pista.
function pylon(scene,course,kit){
  const {at,box}=kit.frame(course.world(36.8,-10.22),0);
  const screens=faces(),map=paintTexture(256,1024,()=>{}),c=map.image.getContext("2d");
  box(0,9.52,0,1.15,19.1,1.09,dark);
  box(0,15.46,0,2.77,20.05,3.18,0x141d2a);
  box(0,25.56,0,2.91,.37,3.37,0x565c62);
  for(const s of [-1,1]){
    const p=(u,y)=>at(u*s,y,1.618*s);
    for(const [a,b] of [[at(1.411*s,5.63,1.49*s),at(1.411*s,5.63,-1.49*s)],[p(-1.36,5.63),p(1.36,5.63)]]){
      const high=([x,y,z])=>[x,y+19.56,z];
      screens.quad(a,b,high(b),high(a),0xffffff,[0,0,1,0,1,1,0,1]);
    }
  }
  screens.finish(scene,new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide}),"Torre de posiciones · Austin",false,false,1030);
  let prev;
  return (rows=[])=>{
    const lead=rows.filter(r=>r.status!=="crashed").sort((a,b)=>b.progress-a.progress).slice(0,10);
    const key=lead.map(r=>r.id).join("-");
    if(prev===key)return;
    prev=key;
    rect(c,0,0,256,1024,"#121922");
    text(c,"COTA",128,60,78,"italic 900","#eae6d9",226);
    text(c,"LAP",128,152,55,"900","#f3f5ef",189);
    for(let i=0;i<10;i++){
      const y=245+i*80;
      text(c,String(i+1),52,y,54,"bold","#f6f7ee",79,"monospace");
      text(c,String(lead[i]?.info?.number??"–"),175,y,74,"bold","#ff351c",117,"monospace");
    }
    map.needsUpdate=true;
  };
}

export function equipment(scene,course,kit,signs,heightAt){
  const {sign}=signs,crew=personnel(scene,188);
  let display;
  for(const item of GANTRIES){
    const frame=kit.frame(course.world(item.m),course.tangent(item.m/LENGTH));
    const clock=arch(scene,frame,sign,item);
    if(clock)display=clock;
  }
  brakingBoards(kit,sign,course,LENGTH,[
    [297,1,[200,150,100]],[829,1,[100,50]],[1368,1,[100,50]],
    [2220,1,[250,200,150,100,50]],[3422,1,[300,250,200,150,100,50]],
    [3658,-1,[150,100,50]],[3947,1,[100,50]],[4700,1,[150,100,50]],[4997,1,[150,100,50]],
  ]);
  function place(build,m,s,distance){
    const yaw=course.tangent(m/LENGTH)+(s>0?Math.PI:0);
    const [x,,z]=course.world(m,s*(margin(m,s)+distance));
    build(kit.frame([x,heightAt(x,z),z],yaw),crew,yaw);
  }
  for(const [m,s] of [[67,1],[237,1],[412,1],[621,-1],[848,1],[1067,1],[1246,-1],
    [1411,1],[1571,-1],[1710,1],[1904,1],[2194,1],[2322,1],[2471,-1],[2693,1],
    [3090,1],[3275,-1],[3452,1],[3565,-1],[3707,-1],[3851,1],[4031,1],
    [4209,-1],[4415,-1],[4534,-1],[4767,1],[4980,1],[5138,1],[-69,1]])place(booth,m,s,2.85);
  for(const [m,s] of [[143,1],[358,1],[734,-1],[970,-1],[1297,-1],[1651,1],[1928,1],
    [2248,1],[2862,1],[3480,1],[3711,-1],[4004,1],[4325,-1],[4687,1],[5059,1]])place(tvTower,m,s,6.35);
  for(const d of [5210,5290,5380,5460,97,3158,3351,3842,4884]){
    place(f=>floodlight(f,12.8,false),d,1,3.12);
  }
  // Los puestos de asistencia tienen una losa horizontal a pie de valla.
  const posts=[];
  for(const [m,s,medical] of [[88,-1,1],[728,1,0],[1092,1,1],[1539,-1,0],[2305,1,0],
    [2479,-1,1],[2711,1,0],[3263,-1,0],[3576,-1,1],[3842,1,0],[4612,-1,0],[4758,1,1]]){
    const [x,,z]=course.world(m,s*(margin(m,s)+7.26));
    const yaw=course.tangent(m/LENGTH)+(s>0?Math.PI:0);
    posts.push([x,z,yaw,medical]);
    const {box}=kit.frame([x,heightAt(x,z),z],yaw);
    box(0,-.496,0,9.74,1.036,5.32,0x93908a,false);
    for(const a of [-4.26,4.26]){
      box(a,.046,0,.113,.015,4.11,0xf2eee3,false);
      box(a,.45,2.38,.22,.88,.22,0xe74120,false);
      box(a,.77,2.38,.232,.137,.232,0xf4eee5,false);
    }
  }
  addAssistance(scene,kit,crew,posts,(x,z)=>[x,heightAt(x,z)+.023,z]);
  crew.finish();
  const pillar=pylon(scene,course,kit);
  const screens=timing(scene,kit,course,{devices:[[135,-1,35,12.6],[372,1,62,13],[882,-1,42,11],
    [2223,1,60,12],[3157,-1,43,12],[3448,1,85,13],[3685,-1,78,13],[4191,-1,55,11],[5010,1,59,12]],
    city:"AUSTIN",title:"GRAND PRIX",subtitle:"OF THE AMERICAS",flag:texas});
  return {display,timing(rows){pillar(rows);screens(rows);}};
}
