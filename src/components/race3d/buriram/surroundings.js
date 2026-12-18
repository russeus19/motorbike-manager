import * as THREE from "three";
import { faces, randomFrom, paintTexture } from "../jerez/kit.js";
import { local } from "./axis.js";
import { LENGTH } from "./course.js";
import { boardCopy } from "./graphics.js";

const steel=0x5b6573, bright=0xb3c2ca, white=0xe5e6e2, blue=0x1d3b6b, dark=0x18202d;

function flag(c,x,y,w,h){
  for(const [a,b,color] of [[0,6,"#b22339"],[1,4,"#fff"],[2,2,"#24336f"]]){
    c.fillStyle=color;c.fillRect(x,y+a*h/6,w,b*h/6);
  }
}
function royal(c,w,h){
  const sky=c.createLinearGradient(0,0,w,h);
  sky.addColorStop(0,"#343f7d");sky.addColorStop(.41,"#152456");sky.addColorStop(1,"#303a7c");
  c.fillStyle=sky;c.fillRect(0,0,w,h);
  const gold="#e0bf76";
  c.fillStyle=gold;c.fillRect(8,h-12,w-16,3);c.fillRect(8,10,w-16,2);
  c.textAlign="center";c.textBaseline="middle";
  c.font="bold "+h*.34+"px Georgia";c.fillText("LONG LIVE THE KING",w*.515,h*.43,w*.65);
  c.font="bold "+h*.152+"px Arial";c.fillText("CHANG   INTERNATIONAL   CIRCUIT    •    BURIRAM",w*.52,h*.76,w*.58);
  // Roseta geométrica dorada y los colores nacionales en los dos extremos.
  c.save();c.translate(w*.099,h*.461);
  for(let i=0;i<18;i++){
    c.rotate(Math.PI/9);c.fillStyle=i%2?"#ffe298":"#c89c46";
    c.beginPath();c.moveTo(0,0);c.lineTo(-.076*h,.189*h);
    c.lineTo(0,.37*h);c.lineTo(.076*h,.189*h);c.fill();
  }
  c.restore();
  c.save();c.translate(w*.893,h*.304);c.rotate(-.16);
  flag(c,0,0,w*.077,h*.45);c.restore();
}
function billboard(kit,course,sign){
  // El panel se ve por el costado izquierdo hasta el cartel de 50 m.
  // El tablero es horizontal y las zapatas siguen la pendiente del terreno.
  const station=4148;
  const [x,,z]=course.world(station,-42.5),h=course.ground(x,z);
  const {at,box,bar}=kit.frame([x,h,z],course.tangent(station/LENGTH));
  const w=95.3,base=10.72,top=25.52,mid=(top+base)*.5;
  box(0,mid,0,w,top-base,.88,steel);
  sign(at(-47.47,base+.14,.468),at(47.47,base+.14,.468),top-base-.28,
    "Panel de acceso a la curva 12",royal,2048,320);
  for(let i=-2;i<=2;i++){
    const u=i*21.05;
    const [X,,Z]=at(u,0,-1),bottom=course.ground(X,Z)-h-.8;
    box(u,(top+bottom)/2,-1,1.66,top-bottom,1.71,blue);
    box(u,bottom+.84,-1,3.54,1.47,3.17,bright);
    box(u,mid,-.74,2.77,top-base-.21,.57,bright);
    for(const s of [-1,1])bar([u,base-3.41,-1],[u+5.23*s,base,-.57],.31,blue);
  }
  for(let i=-14;i<15;i++){
    const u=i*3.23;
    box(u,mid,-.53,.129,top-base,.19,bright,false);
    if(i<14){
      bar([u,base,-.63],[u+3.23,top,-.63],.12,steel);
      bar([u,base,.43],[u+1.615,base-1.11,.43],.12,blue);
      bar([u+1.615,base-1.11,.43],[u+3.23,base,.43],.12,blue);
    }
  }
  for(let i=0;i<8;i++)box(0,base+(top-base)*i/7,-.69,w,.144,.16,bright,false);
  box(0,base-1.11,-.61,w,.26,2.31,blue);
  box(0,base-.19,-1.69,w,.09,.09,bright,false);
}

function timing(scene,kit,course){
  const screens=faces();
  // Los paneles leen la misma clasificación que el juego. Solo se vuelve
  // a cargar su atlas cuando cambia uno de los cinco primeros dorsales.
  const texture=paintTexture(512,288,()=>{}),c=texture.image.getContext("2d");
  let previous="";
  const devices=[[-39,1,29,9.68],[924,1,22.5,8.52],[1381,1,25,12.4],
    [2116,-1,26,12.4],[2748,-1,27,10.8],[3154,-1,60,13.7],
    [3478,-1,79,14.45],[3748,1,31,11.82]];
  for(const [m,s,dist,w] of devices){
    const [x,,z]=course.world(m,s*dist);
    const yaw=course.tangent(m/LENGTH)+(s>0?Math.PI-.77:.77);
    const {at,box,bar}=kit.frame([x,course.ground(x,z),z],yaw);
    const h=w*9/16;
    box(0,3.22+h/2,-.25,w+.84,h+.88,.98,dark);
    for(const run of [-1,1]){
      const u=run*w*.31;
      box(u,1.09,-.61,.62,5.61,.68,steel);
      box(u,3.29+h*.52,-.96,.21,h+.86,.548,steel);
      bar([u,1,-1],[u,3.7,-3.1],.17,steel);
    }
    for(let i=0;i<6;i++)box(0,3.19+i*h/5,-.88,w+.73,.14,.245,steel,false);
    box(0,3.12,-1.54,w+.41,.29,1.62,bright);
    screens.quad(at(-w*.5,3.22,.261),at(w*.5,3.22,.261),at(w*.5,3.22+h,.261),
      at(-w*.5,3.22+h,.261),0xffffff,[0,0,1,0,1,1,0,1]);
  }
  screens.finish(scene,new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}),
    "Pantallas de clasificación",false,false,890);
  return rows=>{
    const lead=rows.filter(r=>r.status!=="crashed").sort((a,b)=>b.progress-a.progress).slice(0,5);
    const id=lead.map(r=>r.id).join("-");
    if(id===previous)return;
    previous=id;
    c.fillStyle="#101520";c.fillRect(0,0,512,288);
    c.fillStyle="#23354f";c.fillRect(0,0,512,54);
    c.textAlign="left";c.textBaseline="middle";c.font="italic bold 30px Arial";
    c.fillStyle="#fff";c.fillText("BURIRAM",19,28);
    flag(c,429,11,62,33);
    if(lead.length<2){
      c.font="italic bold 48px Arial";c.fillText("INTERNATIONAL",26,143,462);
      c.fillText("CIRCUIT",26,202);c.fillStyle="#ef3652";c.fillRect(26,242,73,9);
    }else{
      lead.forEach((r,i)=>{
        const y=79+i*46;
        c.fillStyle=i%2?"#1b2435":"#273249";c.fillRect(0,y-23,512,44);
        c.fillStyle=r.info.teamColor;c.fillRect(73,y-19,123,36);
        c.font="bold 31px Arial";c.fillStyle="#fff";c.fillText(i+1,19,y);c.fillText(r.info.number,108,y);
        c.font="bold 26px Arial";c.fillText(String(r.info.teamName||"").toUpperCase(),214,y,274);
      });
    }
    c.fillStyle="#0d15252d";
    for(let i=0;i<288;i+=4)c.fillRect(0,i,512,1);
    texture.needsUpdate=true;
  };
}

function arena(kit,heightAt,sign){
  // Estadio al noreste del recinto, en el horizonte de las curvas 8 y 9.
  const [x,z]=local(-346,1199),y=heightAt(x,z);
  const stadium=kit.frame([x,y,z],.41);
  stadium.box(0,-.39,0,208,.72,156,0x59645f,false);
  stadium.box(0,.067,0,130,.26,83,0x478035,false);
  for(let i=0;i<4;i++){
    const angle=Math.PI*i/2;
    const w=i%2?109:167,d=i%2?71:51;
    const [xx,,zz]=stadium.at(d*Math.sin(angle),0,-d*Math.cos(angle));
    const {box,bar,at}=kit.frame([xx,y,zz],.41+angle);
    box(0,9,-7,w,20.7,21,blue);
    box(0,20,-7,w+3,1.15,32,0xc0c6ca);
    box(0,20,8.9,w+3,1.73,1.12,blue);
    for(let j=0;j<14;j++)box(0,2.1+j*.777,12-j*.68,w,.81,.82,j%6?0x2a5590:bright,false);
    for(let k=0;k<8;k++){
      const u=w*(k/7-.5);
      box(u,10,-18.4,.84,27,1.64,white,false);
      bar([u,23,-18.4],[u,20.2,6],.39,white);
      if(k===0 || k===7){
        box(u,14.43,-17.18,1.33,34.8,1.68,white);
        box(u,31.43,-17.07,8.31,3.83,.74,bright);
      }
    }
    if(i===2)sign(at(w*.42,9.4,-18.68),at(-w*.42,9.4,-18.68),8.65,"Estadio",
      boardCopy("#1d3b6b","#f9f9f9","BURIRAM   UNITED","italic 900"));
  }
}
function village(scene,kit,heightAt){
  const roofs3d=faces(),panes=faces();
  const corrugated=paintTexture(128,128,c=>{
    for(let i=0;i<8;i++){
      const g=c.createLinearGradient(16*i,0,16*(i+1),0);
      g.addColorStop(0,"#8d9297");g.addColorStop(.24,"#ffffff");g.addColorStop(.73,"#e8e2dd");
      g.addColorStop(1,"#b2b5ba");c.fillStyle=g;c.fillRect(16*i,0,16,128);
    }
    c.fillStyle="#68727b88";c.fillRect(0,0,128,2);
  });
  const cladding=paintTexture(768,384,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,"#687276");g.addColorStop(.215,"#e4e6e9");
    g.addColorStop(.7,"#fbf8f2");g.addColorStop(1,"#a3a29d");
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(const x of [68,318,560]){
      c.fillStyle="#55596a";c.fillRect(x-11,93,159,136);
      c.fillStyle="#cecbc3";c.fillRect(x-7,97,151,120);
      for(let j=0;j<3;j++){
        const win=x+j*47;
        c.fillStyle="#37444f";c.fillRect(win,103,42,111);
        c.fillStyle="#697987";c.fillRect(win+3,105,37,22);
        c.fillStyle="#202e3d";c.fillRect(win+3,181,37,29);
      }
      c.fillStyle="#eee";c.fillRect(x-18,212,177,7);
    }
    c.fillStyle="#8b817978";c.fillRect(0,300,w,84);
  });
  const rand=randomFrom(1089);
  const roofs=[0x9b543e,0x743c2e,0x35668c,0x344e71,0x76828b,0xb6b8b2,0x526159];
  const colors=[0xc0b29f,0xdbd6c6,0xcdb997,0xaaa090,0xa9a59d];
  for(const [u,v,n,dir] of [[570,806,13,1.29],[539,861,14,1.18],[522,921,11,1.26],
    [233,859,19,.082],[-45,754,9,.31],[851,206,19,1.3],[636,-187,15,1.17],
    [-62,-236,21,-.117],[-188,88,17,1.14],[728,1124,13,.1]]){
    const [a,b]=local(u,v);
    for(let j=0;j<n;j++){
      const t=j*17.5,lat=32*(rand()-.5);
      const x=a+Math.cos(dir)*t-Math.sin(dir)*lat,z=b+Math.sin(dir)*t+Math.cos(dir)*lat;
      const {box,bar,at}=kit.frame([x,heightAt(x,z),z],dir);
      const h=4.2+rand()*2.9,w=8+rand()*5.4,d=6+rand()*4.1;
      const roof=roofs[Math.floor(rand()*roofs.length)];
      const paint=colors[Math.floor(rand()*colors.length)];
      const left=-w*.5,right=w*.5,front=d*.5;
      const rise=1.42+.4*(j%3);
      box(0,.27,0,w+.18,1.44,d+.18,0x69716e,false);
      box(0,h*.47,0,w-.21,h,d-.2,paint);
      for(const s of [-1,1]){
        const v=front*s,end=s*w*.5;
        panes.quad(at(left,-.2,v),at(right,-.2,v),at(right,h,v),at(left,h,v),
          paint,[0,0,1,0,1,1,0,1]);
        panes.quad(at(end,-.2,-front),at(end,-.2,front),at(end,h,front),at(end,h,-front),
          paint,[0,0,1,0,1,1,0,1]);
        roofs3d.quad(at(left-.72,h-.02,v+s*.69),at(right+.72,h-.02,v+s*.69),
          at(right-.91,h+rise,0),at(left+.91,h+rise,0),roof,[0,0,7,0,6,2,1,2]);
        roofs3d.quad(at(end+s*.72,h-.02,-front-.69),at(end+s*.72,h-.02,front+.69),
          at(end-s*.91,h+rise,.019),at(end-s*.91,h+rise,-.019),roof,[0,0,5,0,2.51,2,2.49,2]);
        box(0,h-.097,v+s*.65,w+1.54,.21,.139,0x48535e,false);
        box(end+s*.7,h-.097,0,.131,.21,d+1.4,0x48535e,false);
        box(.37*w,1.22,v+s*.055,1.44,2.69,.13,shadeColor(j),false);
        if(h>5.21){
          box(-.31*w,h*.47,v+s*.117,1.17,.71,.42,0xd1d1cb,false);
          box(-.31*w,h*.47,v+s*.352,.83,.451,.05,0x687078,false);
        }
      }
      box(0,h+rise,0,w-1.6,.19,.167,roof,false);
      if(j%9===1)bar([w*.54,-.48,d*.67],[w*.54,h+4,d*.67],.18,steel);
    }
  }
  roofs3d.finish(scene,new THREE.MeshPhongMaterial({map:corrugated,vertexColors:true,
    shininess:14,side:THREE.DoubleSide}),"Cubiertas de Isan",true,true,1510);
  panes.finish(scene,new THREE.MeshLambertMaterial({map:cladding,vertexColors:true,
    side:THREE.DoubleSide}),"Casas del entorno",false,true,1160);
}
const shadeColor=i=>i%2?0x2b4757:0x344353;
function parking(kit,heightAt){
  const rand=randomFrom(34),paint=[0xa64537,0x93989b,0xe5e4d8,0x434d5b,0x334651,0xb5b5b5];
  for(const [x,z,len,lines,yaw] of [[-71,-177,38,5,0],[103,-277,77,5,-.05],[290,-268,55,4,-.14],
    [89,742,26,4,.09],[364,817,69,4,.135],[812,507,55,4,1.1],[654,142,54,4,1.28]]){
    const [a,b]=local(x,z);
    const {at}=kit.frame([a,0,b],yaw);
    for(let j=0;j<lines;j++)for(let i=0;i<len;i++){
      if(rand()<.24)continue;
      const [u,,v]=at(i*2.85,0,9.55*j+rand()*.45);
      const car=kit.frame([u,heightAt(u,v),v],yaw+rand()*.13);
      const col=paint[Math.floor(rand()*paint.length)];
      car.box(0,.48,0,1.81,1.23,4.32,col,false);
      car.box(0,1.23,0,1.58,.51,2.65,0x35444e,false);
      car.box(0,1.534,0,1.57,.14,2.33,col,false);
    }
  }
}
export function surroundings(scene,course,kit,{sign},heightAt){
  billboard(kit,course,sign);
  arena(kit,heightAt,sign);
  village(scene,kit,heightAt);
  parking(kit,heightAt);
  return timing(scene,kit,course);
}
