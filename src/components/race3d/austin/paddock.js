import * as THREE from "three";
import { faces, randomFrom, paintTexture } from "../jerez/kit.js";
import { interiors, teams } from "../jerez/facades.js";
import { personnel } from "../jerez/crew.js";
import { pitWall } from "../common/pitWall.js";
import { glazing } from "../common/photometry.js";
import { ORIGIN, LENGTH } from "./axis.js";
import { austin } from "./graphics.js";

const zinc=0xb9c0c1,roof=0xe3e0d4,steel=0x5c6773,shadow=0x222a37;
const sandstone=0xc6b89f,white=0xf5f2e7;
const count=34,start=-323,pitch=9.63;

export function paddock(scene,course,kit,{sign},textures,moisture){
  const glass=glazing(scene,textures,moisture,ORIGIN,"Galerías de boxes · Austin"),crew=personnel(scene,72);
  const rand=randomFrom(5080),doors=faces(),labels=faces();
  const numbers=paintTexture(2048,1024,c=>{
    c.fillStyle="#15191e";c.fillRect(0,0,2048,1024);
    for(let i=0;i<count;i++){
      const x=i%8*256,y=128*Math.floor(i/8);
      c.fillStyle="#"+teams[Math.floor(i/3)%teams.length].toString(16).padStart(6,"0");
      c.fillRect(x+12,y+95,230,20);
      c.textBaseline="middle";c.textAlign="center";c.fillStyle="#fff";
      c.font="italic 900 79px Arial";c.fillText(String(i+1).padStart(2,"0"),x+128,y+56);
    }
  });
  for(let i=0;i<count;i++){
    const u=start+(i+.5)*pitch,y=course.height(u/LENGTH);
    const {at,box,bar}=kit.frame([ORIGIN[0]+u,y,ORIGIN[1]-26.7],0);
    const team=Math.floor(i/3)%teams.length,c=teams[team];
    // Plantas retranqueadas con contrafuertes de piedra y viseras
    // de hormigón. El eje longitudinal de la fachada sigue la rasante.
    box(0,4.41,-15.86,pitch+.01,12.12,28.92,sandstone);
    box(0,1.87,-1.62,pitch-.21,4.88,2.52,shadow);
    box(0,4.74,-11.8,pitch,.49,29.88,steel);
    box(0,4.31,.27,pitch-.37,.68,.65,c,false);
    box(0,3.98,.49,pitch-.45,.083,.32,white,false);
    box(-4.66,2.34,.1,.49,5.04,1.15,zinc);
    box(-4.66,.72,.21,.56,1.47,1.2,steel,false);
    box(0,5.11,-9.6,pitch,.54,26.67,roof);
    box(0,8.34,-10.16,pitch,.29,26.64,white);
    box(0,8.06,-.34,pitch,.3,6.32,0x535960,false);
    box(0,11.89,-12.47,pitch,.59,32.96,roof);
    box(0,11.41,-.49,pitch,.37,8.44,0x827d72,false);
    box(0,12.32,-10.35,pitch,.42,26.78,sandstone,false);
    box(0,6.59,3.57,pitch,.081,.087,zinc,false);
    box(0,5.95,3.57,pitch,.061,.082,zinc,false);
    for(const z of [.66,3.45]){
      for(const b of [-1,1])box(b*4.57,6.44,z,.098,2.34,.098,zinc,false);
    }
    for(let j=0;j<5;j++){
      const a=j*pitch/5-pitch/2,b=a+pitch/5;
      for(const [h,z] of [[5.38,-.16],[8.49,.71]]){
        glass.pane(at(a,h,z),at(b,h,z),at(b,h+2.68,z),at(a,h+2.68,z));
        box(a,h+1.33,z+.126,.091,2.71,.19,zinc,false);
      }
    }
    if(i%3===0 || i===count-1){
      box(-4.2,8.38,1.84,1.08,6.61,4.79,sandstone);
      box(-4.2,5.35,4.22,1.13,.49,.25,white,false);
      for(let j=0;j<7;j++)box(-4.2,6.04+j*.75,4.243,1.11,.051,.035,0x9e9584,false);
    }
    const tx=(i%8)*.125,ty=.875-Math.floor(i/8)*.125;
    labels.quad(at(-4.28,3.94,.72),at(-2.87,3.94,.72),at(-2.87,4.68,.72),at(-4.28,4.68,.72),
      0xffffff,[tx,ty,tx+.125,ty,tx+.125,ty+.125,tx,ty+.125]);
    const j=i%14===7 || i<1 || i>=count-2?3:i%3;
    const l=j*.25+.002,r=l+.246,lo=1-(team+1)/7+.002,hi=lo+1/7-.004;
    doors.quad(at(-4.39,-.06,-.32),at(4.39,-.06,-.32),at(4.39,3.97,-.32),at(-4.39,3.97,-.32),
      0xffffff,[l,lo,r,lo,r,hi,l,hi]);
    if(j!==3){
      box(0,3.79,.02,6.44,.095,.15,0xfffaeb,false);
      for(const side of [-1,1]){
        crew.add(...at(side*(.76+rand()),.025,1.1+rand()*2.9),.18*rand(),c);
        bar([side*3.77,3.91,.083],[side*3.77,3.91,1.61],.068,zinc);
      }
      if(i%2===0){
        box(3.13,.42,1.05,1.22,.81,1.21,c,false);
        for(let l=0;l<5;l++)box(3.13,.133+l*.143,1.66,1.15,.035,.034,zinc,false);
        box(3.13,.879,1.05,1.31,.084,1.28,steel,false);
      }
    }
    if(i%5===3)sign(at(-4,7.99,3.46),at(4,7.99,3.46),.84,"COTA · Boxes",austin,1024,113);
    if(i===count-1 || i===0){
      const x=i?pitch*.5:-pitch*.5;
      box(x,6.05,-11,.51,12.22,29,sandstone);
      for(const [h,l] of [[5.35,2.43],[8.47,2.76]])box(x+(i?.29:-.29),h+l/2,-8.1,.16,l,19.65,0x314453);
    }
  }
  const material=map=>new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide});
  doors.finish(scene,material(interiors()),"Interiores de boxes",false,true,635);
  labels.finish(scene,material(numbers),"Números de garaje",false,true,554);
  // El muro de cronometraje está a la izquierda. Reflejar las coordenadas
  // locales una sola vez, conservando el sentido de las pizarras.
  const frame=kit.frame([ORIGIN[0],0,ORIGIN[1]],0);
  const station={
    at:(x,y,z)=>frame.at(x,y,-1.37-z),
    box:(x,y,z,...args)=>frame.box(x,y,-1.37-z,...args),
    bar:(a,b,...rest)=>frame.bar([a[0],a[1],-a[2]-1.37],[b[0],b[1],-b[2]-1.37],...rest),
  };
  pitWall(course,station,crew,(a,b,...rest)=>sign(b,a,...rest),{
    start:-295,step:16.48,count:18,entry:-371,exit:32,boardZ:8.51,
  });
  glass.finish();crew.finish();
}
