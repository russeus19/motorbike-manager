import { pitWall } from "../common/pitWall.js";
import * as THREE from "three";
import { interiors, teams } from "../jerez/facades.js";
import { personnel } from "../jerez/crew.js";
import { faces, randomFrom, paintTexture } from "../jerez/kit.js";
import { glassFacade } from "./sky.js";
import { boardCopy } from "./graphics.js";
import { local, LENGTH } from "./axis.js";

const zinc=0xbfc6c9,steel=0x5d6a77,light=0xe6e5df,dark=0x1c2834,blue=0x2266a4;
const graphite=0x33363a,red=0xb62b22,shutter=0x949b9c;

function control(course,{box,at,bar},glass,sign){
  const z=20.6,h=course.height(53/LENGTH);
  const a=24,b=99,u=(a+b)*.5,w=b-a;
  // Volumen exento de dirección de carrera. Planta baja revestida, doble
  // altura acristalada y una visera que sobrevuela la fachada delantera.
  box(u,h+1.6,z+7.86,w,5.75,15.72,0xa7a49a);
  box(u,h+7.63,z+8.19,w,6.52,15.47,dark);
  box(u,h+4.38,z+7.68,w+.3,.31,16.3,graphite);
  box(u,h+11.02,z+6.78,w+1,.32,19.5,graphite);
  box(u,h+11.27,z+6.8,w+1.58,.22,19.7,0xd1d2cd);
  for(const x of [a,b]){
    box(x,h+5.23,z+8.07,.75,12.67,16.64,graphite);
    box(x,h+6.12,z-.42,.276,10.26,.48,steel);
    box(x,h+11.55,z+6.73,.46,.39,19.95,graphite);
  }
  for(let i=0;i<33;i++){
    const l=a+.36+(w-.72)*i/33,r=l+(w-.72)/33;
    for(const [low,high] of [[4.5,7.63],[7.68,10.9]]){
      const f=(x,y)=>at(x,h+y,z-.34-.014*(y-4.5));
      glass.pane(f(r,low),f(l,low),f(l,high),f(r,high),0x293d53);
      if(i%2===0)bar([l,h+low,z-.438],[l,h+high,z-.494],.066,graphite);
    }
    box(l,h+10.78,z-1.6,.083,.234,3.21,steel,false);
    if(i%3===0){
      const center=l+3.33;
      box(center,h+2.01,z-.14,5.96,3.93,.363,0xb7b5af);
      box(center,h+3.27,z-.349,4.71,.56,.056,0x1d282c,false);
      box(center,h+.18,z-.34,5.95,.35,.052,0x7d807f,false);
      for(let j=0;j<8;j++){
        box(center,h+.39+.305*j,z-.338,5.95,.017,.041,0x636866,false);
      }
      for(const s of [-1,1]){
        box(center+s*.87,h+3.27,z-.397,.056,.57,.046,steel,false);
        box(center+s*2.5,h+.83,z-.399,.071,1.66,.08,shutter,false);
      }
      box(center,h+4.124,z-.48,6.17,.085,.38,steel,false);
      box(l,h+2.08,z-.34,.49,4.41,.63,graphite);
    }
  }
  box(u,h+7.65,z-.48,w,.064,.082,graphite,false);
  box(b-4,h+12.56,z+9,9.69,2.52,12.62,0x66696b);
  for(let i=0;i<6;i++)box(b-4,h+12.1+.19*i,z+2.61,8.48,.079,.12,zinc,false);
  box(a+.2,h+6.4,z+7.3,4.36,13.07,16.6,0x474e51);
  // Núcleo de escaleras. Parasoles y descansillos visibles al cruzar la meta.
  for(const s of [a-2.03,b+.43]){
    for(let i=0;i<6;i++){
      const v=z+.54+2.58*i;
      box(s,h+6.21,v,.135,8.52,2.13,dark,false);
      for(let j=0;j<5;j++)box(s,h+3.41+j*1.747,v,.17,.078,2.41,steel,false);
    }
  }
  for(const s of [a+2.47,b-.57]){
    box(s,h+5.73,z-1.03,.095,11.67,.113,steel,false);
    box(s,h+.51,z-1.03,.33,1.41,.4,graphite,false);
  }
  for(let i=0;i<13;i++)box(a+.19,h+9.54+.225*i,z-1.131,4.46,.105,.238,0x747c7d,false);
  sign(at(19.1,h+1.05,19.9),at(10.5,h+1.05,19.9),1.43,"Salida de boxes",
    boardCopy("#123555","#fff","DIREÇÃO DE PROVA","900"),1024,180);
  box(14.86,h+.84,20.23,9.1,3.48,.39,0x345677);
  for(const x of [b-1,b-4,b-6.3]){
    box(x,h+15,z+12,.076,4.85,.076,steel,false);
    box(x,h+17.44,z+12,.18,.28,.18,0xed4323,false);
  }
}

function pitBoxes(scene,course,{at,box,bar},glass,crew,sign){
  const doors=faces(),floor=faces(),solar=faces(),rand=randomFrom(8783);
  const by=7.15,first=-313.85,count=42;
  const level=x=>course.height(x/LENGTH);
  // Tres cuerpos escalonados siguiendo la rasante. El ala de hospitalidad
  // sobresale sobre los garajes del centro, con equipos de aire en cubierta.
  for(let g=0;g<6;g++){
    const u=first+(g*7+3)*by,y=level(u),w=by*7;
    const over=g===2 || g===3,depth=over?22.18:19.61;
    box(u,y+1.5,35.42,w,5.96,18.48,0xb0aaa2);
    box(u,y+7.2,35.72,w,5.63,18.11,0x41464a);
    box(u,y+4.74,35.02,w+.036,.343,19.9,light);
    box(u,y+9.92,44.38-depth*.5,w+.08,.39,depth,0xd6d8d6);
    box(u,y+10.16,44.38-depth*.5,w+.16,.143,depth+.19,light);
    box(u,y+6.91,44.976,w,6.22,.943,red);
    for(const z of [29.9,36.3]){
      box(u,y+10.53,z,w-1.11,.63,.94,steel,false);
      box(u,y+10.86,z,w-1.13,.052,.947,zinc,false);
    }
    for(let i=0;i<7;i++){
      const x=u+(i-3)*by;
      const roof=y+10.32;
      for(let j=0;j<2;j++){
        const a=x-3.38+3.41*j,b=a+3.25;
        solar.quad(at(a,roof,25.64),at(b,roof,25.64),at(b,roof+.375,29.24),at(a,roof+.375,29.24),
          0xffffff,[0,0,1,0,1,1,0,1]);
      }
      box(x,roof+.28,32.04,3.24,.79,2.7,zinc);
      box(x,roof+.73,32.04,2.92,.17,2.26,0x55616c,false);
      for(let j=-3;j<=3;j++)box(x+j*.423,roof+.85,32.04,.071,.068,2.37,steel,false);
      box(x,roof+.34,37.31,.91,.77,5.12,zinc,false);
      if(!over)box(x,y+9.83,24.47,.091,.26,2.66,steel,false);
      const n=g*7+i, c=teams[Math.floor(n/2)%teams.length], row=n%14>>1;
      const slot=n%11===6 || n>38?3:n%3;
      const V=1-(row+1)/7+.002,U=slot*.25+.002,h=level(x);
      const f=(dx,dy,z)=>at(x+dx,level(x+dx)+dy,z);
      doors.quad(f(3.24,-.02,26.06),f(-3.24,-.02,26.06),
        at(x-3.24,y+4.4,26.06),at(x+3.24,y+4.4,26.06),0xffffff,
        [U,V,U+.246,V,U+.246,V+.137,U,V+.137]);
      box(x,y+4.32,25.86,6.84,.177,.307,c,false);
      box(x+3.43,y+1.76,25.916,.36,5.86,.52,light);
      box(x+3.43,h+.85,25.81,.39,1.79,.58,blue,false);
      box(x-3.38,y+4.11,25.59,.66,.72,.24,graphite,false);
      for(let k=0;k<4;k++){
        const a=x-by*.5+k*by/4,b=a+by/4-.041;
        for(const [lo,hi,z] of [[5,7.63,25.67],[7.71,9.63,25.303]]){
          const pt=(u,k)=>at(u,y+k,z-.072*(k-lo));
          glass.pane(pt(b,lo),pt(a,lo),pt(a,hi),pt(b,hi),over?0x384858:0x303c49);
          bar([a,y+lo,z-.06],[a,y+hi,z-.24],.071,zinc);
        }
      }
      box(x,y+7.64,25.36,by,.127,.71,zinc,false);
      for(let j=0;j<3;j++)box(x,y+5.15+j*.38,25.04,by,.045,.086,zinc,false);
      for(const dx of [-3.1,-.28,2.8])box(x+dx,y+5.61,25.04,.059,1.34,.067,zinc,false);
      if(over){
        box(x,y+9.78,22.228,by,.747,.441,graphite);
        box(x,y+9.42,22.22,by,.062,.5,zinc,false);
        for(const e of [-1,1]){
          const a=x+e*by*.5;
          bar([a,y+5,23.14],[a,y+9.88,23.14],.101,light);
        }
        box(x,y+4.89,24.31,by,.29,2.83,light);
        box(x,y+6.43,23.13,by,.093,.13,zinc,false);
      }
      box(x,y+1.8,44.9,6.83,4.41,.18,shutter,false);
      box(x,y+4.16,45.18,7.07,.97,.94,c,false);
      box(x+3.36,y+2,45.14,.381,6.28,.6,red,false);
      box(x,y+7.87,45.47,6.71,2.37,.19,dark,false);
      // Marcas de cada box y pasillo de servicio.
      floor.quad(f(-3.58,.012,25.99),f(3.58,.012,25.99),f(3.58,.012,18.08),f(-3.58,.012,18.08),0xbbad97);
      floor.quad(f(-3.24,.028,25.77),f(-3.15,.028,25.77),f(-3.15,.028,18.27),f(-3.24,.028,18.27),light);
      floor.quad(f(-3.15,.027,19.17),f(3.13,.027,19.17),f(3.13,.027,18.46),f(-3.15,.027,18.46),c);
      for(let j=0;j<3;j++)crew.add(...f(rand()*5-2.5,.034,20.4+rand()*4.6),Math.PI,c);
      if(n%2 && n<39){
        const number=String(n+1).padStart(2,"0");
        sign(at(x+3.34,y+3.45,25.439),at(x+2.77,y+3.45,25.439),.62,
          "Box "+number,boardCopy("#12181d","#faf9ed",number),96,96);
      }
    }
  }

  const cells=paintTexture(256,256,(c,w,h)=>{
    c.fillStyle="#151f31";c.fillRect(0,0,w,h);
    for(let i=0;i<24;i++)for(let j=0;j<20;j++){
      c.fillStyle=rand()<.6?"#233148":"#202d43";c.fillRect(i*w/24,j*h/20,10.15,12.42);
    }
    c.fillStyle="#86919f";c.fillRect(0,0,w,2);c.fillRect(0,0,2,h);c.fillRect(128,0,2,h);c.fillRect(0,128,w,2);
  });
  const panels=new THREE.MeshPhongMaterial({map:cells,side:THREE.DoubleSide,specular:0x54607a,shininess:54});
  solar.finish(scene,panels,"Paneles fotovoltaicos",false,true,1350);
  doors.finish(scene,new THREE.MeshLambertMaterial({side:THREE.DoubleSide,map:interiors()}),"Interiores de boxes");
  floor.finish(scene,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),"Calle de garajes");
}

export function paddock(scene,course,kit,{sign},textures,moisture){
  const [x,z]=local(0,0);
  const frame=kit.frame([x,0,z],0);
  const glass=glassFacade(scene,textures,moisture,course),crew=personnel(scene,112);
  pitBoxes(scene,course,frame,glass,crew,sign);
  pitWall(course,frame,crew,sign,{start:-294,step:17.81,count:16,entry:-391,exit:116});
  control(course,frame,glass,sign);
  glass.finish();
  crew.finish();
}
