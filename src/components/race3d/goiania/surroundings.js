import { marquees, parking } from "../common/event.js";
import { timing } from "../common/timing.js";
import * as THREE from "three";
import { faces, randomFrom, paintTexture } from "../jerez/kit.js";
import { houses } from "./districts.js";
import { audience } from "../standModel.js";
import { local, LENGTH } from "./axis.js";
import { margin } from "./course.js";
import { flag, boardCopy } from "./graphics.js";

const steel=0x5b6573, bright=0xb3c2ca, white=0xe5e6e2, blue=0x153b70, dark=0x18202d;

function waterTower(scene,course,kit){
  const [x,z]=local(-57,50),y=course.ground(x,z);
  const surface=faces();
  // Depósito elevado de agua verde, reconocible desde la salida de C8.
  const profile=[[0,2.38,0xc0c0b9],[11.8,2.2,0xa7ada4],[12.25,2.28,0x317149],
    [12.73,3.54,0x278646],[13.2,3.59,0x148440],[19.4,3.59,0x278f43],
    [19.9,3.46,0x267039],[20.41,.63,0x36764b],[20.48,.01,0x296547]];
  const pt=(i,[h,r])=>[x+Math.cos(i*Math.PI/14)*r,h+y,z+Math.sin(i*Math.PI/14)*r];
  for(let i=0;i<28;i++){
    for(let k=1;k<profile.length;k++){
      const a=profile[k-1],b=profile[k];
      const color=new THREE.Color(b[2]).multiplyScalar(i%2?.94:1);
      surface.quad(pt(i,a),pt(i,b),pt(i+1,b),pt(i+1,a),color);
    }
    const a=pt(i,[20.9,3.41]),b=pt(i+1,[20.9,3.41]);
    kit.beam(a,b,.055,steel);
    if(i%2===0)kit.beam(a,pt(i,[19.87,3.41]),.054,steel);
  }
  for(const s of [-1,1])kit.make(x+2.32,y+6.32,z+s*.348,.058,12.64,.058,steel);
  for(let i=0;i<37;i++)kit.make(x+2.32,y+.345*i,z,.062,.054,.73,bright,0,false);
  surface.finish(scene,new THREE.MeshPhongMaterial({side:THREE.DoubleSide,vertexColors:true,
    specular:0x30333a,shininess:27}),"Depósito de agua del paddock",true,true,1360);
}

function hospitality(scene,course,kit,sign,heightAt){
  const {tent,finish,rand}=marquees(scene,kit,heightAt,(u,v,w,d)=>{
    const [x,z]=local(u,v),p=course.nearest(x,z);
    return p && p.d<margin(p.f*LENGTH,Math.sign(p.off))+.39*Math.max(w,d)?null:[x,z];
  });
  for(const [x,z,w,d,h,q] of [[-334,68,31,16,5.6,0],[-241,70,95,11,3.81,0],
    [-121,70,123,12,4.2,0],[-147,97,145,13,4.1,0],[-22,103,23,36,6.1,0],
    [-241,118,74,14,4.3,.19],[-293,99,47,15,4.23,0],
    [146,-70,53,25,5.2,0],[376,-81,93,26,7.44,0],[-401,-85,49,18,4,0],
    [793,-42,49,20,5.1,.12],[614,394,70,14,5.4,-.54],[-255,191,35,18,4,.28]]){
    tent(x,z,w,d,h,q);
  }
  for(const [x,z,n,yaw] of [[-42,121,5,0],[105,76,5,0],[185,53,8,.03],[-298,-89,9,0],
    [579,-75,6,0],[824,239,7,-.99],[549,372,5,-.51],[348,451,8,.09],
    [-170,325,9,.37],[80,385,6,.26],[-539,189,4,.21],[-385,86,3,.14]]){
    for(let j=0;j<n;j++){
      const a=j*6.35;
      tent(x+a*Math.cos(yaw),z+a*Math.sin(yaw),6.2,6.2,2.88+rand()*.16,yaw,true);
    }
  }
  finish();
  const [x,z]=local(-154,-69);
  const frame=kit.frame([x,heightAt(x,z),z],Math.PI);
  frame.box(0,3.45,0,19.36,7.38,9.1,0x241e29);
  sign(frame.at(-9.45,3.31,4.578),frame.at(9.45,3.31,4.578),3.29,"Acceso Grid Club",
    boardCopy("#171722","#f5f6fa","GRID CLUB","italic 900","GP DO BRASIL"));
}

function publicZones(scene,course,kit,heightAt){
  const fans=faces(),slope=faces(),banners=faces(),rand=randomFrom(8461);
  const crowd=audience({type:"pelouse",occupancy:82});
  // Pelouse a partir del borde exterior de la vía de intervención.
  // Los espectadores se apoyan sobre el talud en las zonas autorizadas.
  for(const [a,b,s,rows] of [[985,1151,-1,4],[1242,1328,-1,4],[1378,1468,-1,4],
    [2009,2079,1,6],[3140,3221,-1,4]]){
    const off=12.9,rise=.39;
    const point=(m,i,h=0)=>{
      const [x,,z]=course.world(m,s*(margin(m,s)+off+i*1.1));
      return [x,heightAt(x,z)+rise*i+h,z];
    };
    const tail=m=>point(m,rows+3.4,-rise*(rows+3.4)-.35);
    for(let m=a;m<b-1;m+=3.8){
      const p=Math.min(b,m+3.8);
      const side=(m,i)=>point(m,i,-.083);
      const base=m=>point(m,-.6);
      slope.quad(base(m),base(p),side(p,rows),side(m,rows),0x6a783f);
      slope.quad(side(m,rows),side(p,rows),tail(p),tail(m),0x87744a);
      const L=point(m,-1,.19);
      const top=k=>point(k,-1,1.58);
      kit.beam(L,top(m),.078,steel);
      kit.beam(top(m),top(p),.069,bright);
      kit.beam(point(m,-1,.98),point(p,-1,.98),.047,bright);
      for(let i=0;i<rows;i++){
        const A=point(m,i),B=point(p,i);
        const span=Math.hypot(A[0]-B[0],A[2]-B[2])/18;
        const r=rand(),row=i/8;
        fans.quad(A,B,point(p,i,1.77),point(m,i,1.77),0xf3eddf,[r,row,r+span,row,r+span,row+.125,r,row+.125]);
      }
    }
    for(const k of [a,b]){
      const foot=point(k,rows,-rise*rows-.34);
      slope.quad(point(k,-.6),point(k,rows,-.083),tail(k),foot,0x80683b);
    }
  }
  slope.finish(scene,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),
    "Taludes de público",false,true,1070);
  const people=fans.finish(scene,crowd,"Público · laderas",false,false);
  people.userData.spectators=true;
  const sites=[[182,-30],[590,-29],[703,318],[555,379],[210,420],[-36,372],[-143,329],
    [-400,219],[-574,128],[-423,-51],[-292,135],[-147,157],[-107,151],[-14,223],[644,121]];
  for(const [u,v] of sites){
    const [x,z]=local(u,v),h=8.7+rand()*3.82,y=heightAt(x,z);
    const yaw=.36+rand()*.45;
    kit.make(x,y+h/2,z,.088,h+.65,.088,bright,0,false);
    const {at}=kit.frame([x,y+h,z],yaw);
    const pt=(t,s)=>at(3.2*t,-2.16*s-.44*t,.35*Math.sin(7*t+s*.26)+.04*Math.sin(21*t+.2*s));
    for(let j=0;j<20;j++){
      const t=j/20,p=t+.05;
      banners.quad(pt(t,1),pt(p,1),pt(p,0),pt(t,0),white,[t,0,p,0,p,1,t,1]);
    }
  }
  banners.finish(scene,new THREE.MeshLambertMaterial({side:THREE.DoubleSide,map:paintTexture(512,352,flag)}),
    "Banderas de Brasil",false,true,800);
}

function skyline(scene,kit,heightAt){
  const rand=randomFrom(100807);
  const fabric=faces();
  // Parcelas suburbanas de teja y grupos de edificios en el horizonte.
  const walls=[0xc4b7a3,0x939689,0xb49f8c,0xddd4c6,0x798692];
  for(const [u,v,angle,w,d,color] of houses){
    const [x,z]=local(u,v),h=2.91+rand()*2.57;
    const {at,box}=kit.frame([x,heightAt(x,z),z],angle/100);
    box(0,h*.5-2.1,0,w,h+4.3,d,walls[Math.floor(rand()*walls.length)],false);
    for(const s of [-1,1]){
      fabric.quad(at(-w*.54,h,s*d*.54),at(w*.54,h,s*d*.54),at(w*.54,h+1.86,0),
        at(-w*.54,h+1.86,0),color);
      if(u>710 && s===1)box(0,h*.65,s*d*.505,w*.73,.72,.066,steel,false);
    }
  }
  for(const [x,z,n] of [[-1191,-638,9],[-1184,734,10],[506,1169,12],[853,-913,24],[136,-1044,17]]){

    for(let j=0;j<n;j++){
      const [u,v]=local(x+rand()*190,z+rand()*129);
      const h=11+rand()**1.67*39,w=12+rand()*22,d=11+rand()*18;
      const {box}=kit.frame([u,heightAt(u,v),v],rand()*.51);
      box(0,h*.5-1.6,0,w,h+3.21,d,walls[j%5],false);
      box(0,h+1.23,0,w*.5,2.51,d*.56,0x939a96,false);
      for(let k=3;k<h;k+=3.33)box(0,k,0,w+.12,1.28,d+.12,0x758087,false);
      for(const s of [-1,1])box(s*w*.391,h*.5,0,w*.08,h,d+.37,0xaca99f,false);
    }
  }
  fabric.finish(scene,new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true}),"Barrios de Goiânia",false,true,1750);
}

export function surroundings(scene,course,kit,{sign},heightAt){
  waterTower(scene,course,kit);
  hospitality(scene,course,kit,sign,heightAt);
  publicZones(scene,course,kit,heightAt);
  parking(kit,heightAt,local,[[-398,-94,83,1,0],[-132,-92,71,1,.013],[75,-94,77,1,-.018],
    [411,-94,64,1,.012],[-575,-46,38,5,1.63],[-444,229,33,3,.43],[-301,355,44,3,.25],
    [390,474,57,3,.019],[915,59,61,3,1.61],[-332,83,18,3,.018]]);
  skyline(scene,kit,heightAt);
  const devices=[[186,1,29,11.86],[762,1,26.5,8.52],[887,1,25,11.8],
    [1276,1,25,9.3],[1555,1,26,10.8],[1898,-1,26,12.7],[2355,1,25,12.3],
    [2574,1,76,10.1],[3175,-1,44,10.9],[3393,-1,59,13.21]];
  return timing(scene,kit,course,{devices,flag,city:"GOIÂNIA",title:"GP DO BRASIL",subtitle:"AYRTON SENNA"});
}
