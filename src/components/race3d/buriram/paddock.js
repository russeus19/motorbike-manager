import * as THREE from "three";
import { garages, glazing, teams } from "../jerez/facades.js";
import { personnel } from "../jerez/crew.js";
import { faces, randomFrom, paintTexture } from "../jerez/kit.js";
import { boardCopy, sponsor } from "./graphics.js";
import { local, LENGTH } from "./axis.js";

const blue=0x203e68,navy=0x172b47,deep=0x101c30,white=0xe6e8e7;
const zinc=0xb6bfc7,steel=0x687685,shade=0x2d3d4d;

function offices({box,bar,at},glass,sign){
  // Dirección de carrera y núcleo de escaleras al final de las terrazas.
  box(34,5.75,-42,10,12.58,30,blue);
  box(34,12.4,-42,10.4,.36,30.75,zinc);
  for(const z of [-29,-41,-53]){
    box(34,13.2,z,7.36,1.21,6.21,shade);
    for(let i=0;i<5;i++)box(34,13.82,z+.91*(i-2),7.2,.12,.17,zinc,false);
  }
  for(const [x,w,depth,h,elevation] of [[74,67.4,18,8.52,13.36],[-193,24.7,21.6,6.03,13.22]]){
    const l=x-w*.5,r=x+w*.5;
    const z=x>0?-36:-34;
    box(x,h*.5-.19,z-depth/2,w,h+.7,depth,blue);
    box(x,.34,z+.09,w,1.64,.2,deep);
    box(x,(h+elevation)*.5,z-depth/2,w,elevation-h,depth,shade);
    box(x,h,z-depth/2,w+.42,.56,depth+1.6,zinc);
    box(x,elevation+.11,z-depth/2,w+1.02,.45,depth+3.1,blue);
    box(x,elevation+.39,z-depth/2,w+1.16,.16,depth+3.16,navy);
    const count=Math.floor(w/2.5);
    for(let k=0;k<count;k++){
      const a=l+k*w/count,b=l+(k+1)*w/count;
      glass.pane(at(a,h+.29,z+.18),at(b,h+.29,z+.18),at(b,elevation-.1,z+1.12),at(a,elevation-.1,z+1.12));
      bar([a,h,z+.19],[a,elevation,z+1.12],.123,zinc);
    }
    for(const a of [l,r]){
      box(a,h*.5,z-depth/2,.27,h,depth+.2,navy);
      box(a,elevation*.5,z+.13,.59,elevation,.6,zinc);
    }
    if(x>0)sign(at(l+.4,3.54,z+.33),at(r-.4,3.54,z+.33),3.4,"Control y dirección",
      boardCopy("#183253","#ffffff","BURIRAM  •  INTERNATIONAL CIRCUIT","italic 900"),2048,128);
    else sign(at(l+.5,1.74,z+.37),at(r-.5,1.74,z+.37),2.02,"Dirección de carrera",sponsor.control.draw);
  }
  // Torre del extremo de C12 y pasarela de acceso desde el paddock.
  box(-220,6.69,-48,13.2,15.91,17.4,navy);
  box(-220,14.22,-48,14.1,1.78,18.3,blue);
  box(-220,16.58,-50.35,7.12,3.54,8.85,blue);
  // Núcleo de hormigón revestido de chapa, huecos de escalera y respiraderos.
  for(let i=0;i<5;i++){
    const y=.37+i*2.83;
    box(-220,y,-39.21,13.43,.107,.264,steel,false);
    box(-226.72,y,-48,.145,.107,17.7,steel,false);
    for(let k=0;k<4;k++){
      const x=-224.88+1.79*k;
      glass.pane(at(x,y+.51,-39.16),at(x+1.52,y+.51,-39.16),
        at(x+1.52,y+2.18,-39.16),at(x,y+2.18,-39.16));
      box(-226.73,y+.73+k*.29,-49,.24,.122,10.43,shade,false);
    }
  }
  for(const z of [-55.98,-40.11]){
    box(-226.81,7.44,z,.22,14.95,.31,zinc,false);
    box(-226.95,14.99,z,.57,.99,.83,zinc,false);
  }
  for(let i=0;i<3;i++){
    const x=-221+i*1.14;
    box(x,19.1,-48,.083,3.61,.083,zinc,false);
    box(x,20.7,-48,.19,.32,.19,0xe84b29,false);
  }
  box(-218,5.17,-74.7,8.13,1.2,49.36,steel);
  for(const s of [-1,1]){
    box(-218+s*3.86,7.1,-74.7,.26,3.65,49,blue);
    box(-218+s*3.86,9.43,-74.7,.39,1.13,49,navy);
    for(let i=0;i<7;i++){
      const v=-52.2-6.7*i;
      bar([-218+s*3.86,5.4,v],[-218+s*3.86,9,v-6.62],.215,zinc);
    }
  }
  box(-218,10.04,-74.7,8.58,.44,49.91,blue);
  for(let i=0;i<4;i++)box(-218,2.54,-73-8.58*i,4.76,6.52,1.43,steel);
  box(-218,4.42,-104,13.22,10.61,16,navy);
  box(-193.4,5.16,-46,47,1.69,10.5,navy);
  box(-193.4,7.66,-46,47,.35,11.38,blue);
  for(let j=0;j<7;j++){
    const a=-213.5+5*j;
    box(a,6.17,-40.34,.14,3.32,.19,zinc,false);
    bar([a,5,-40.39],[a+5,7.64,-40.39],.16,steel);
  }
}

function pitBuilding(scene,course,kit,sign,glass){
  const frame=kit.frame(course.world(0),0),{box,at}=frame;
  const crew=personnel(scene),rand=randomFrom(1778);
  const mid=-75;
  box(mid,2.08,-42.9,210,5.54,33.18,navy);
  box(mid,7.88,-43.47,210,6.28,32.47,deep);
  for(const [h,d,x,color] of [[4.83,33.9,-42.49,white],[8.49,34.49,-42.13,zinc],[11.28,34.82,-42.04,white]]){
    box(mid,h,x,211,.48,d,color);
    box(mid,h+.24,x+d*.5,210,.05,.106,steel,false);
  }
  box(mid,11.17,-57.4,212,.73,9.2,shade);
  garages(scene,frame,glass,course,{count:30,first:-176.5,terrace:true});
  for(let i=0;i<30;i++){
    const u=-176.5+i*7,t=Math.floor(i/2)%teams.length;
    box(u,2.03,-59.61,6.48,4.28,.21,steel,false);
    box(u,4.67,-59.68,6.75,.941,.28,teams[t],false);
    box(u,7.71,-59.67,6.69,3.31,.27,shade,false);
    box(u-3.46,5.28,-59.75,.34,11.22,.39,white);
    for(let j=0;j<3;j++){
      const x=u+rand()*5.82-2.91;
      crew.add(...at(x,.052,-21.65-rand()*3.88),0,teams[t]);
    }
    if(i<4 || i%2)continue;
    for(let j=0;j<3;j++)crew.add(...at(u+(j-1)*1.23,1.4,-11.86),0,teams[t]);
    const number=String(i).padStart(2,"0");
    box(u,1.79,-9.6,1.36,1.42,.114,deep,false);
    sign(at(u-.63,1.16,-9.519),at(u+.63,1.16,-9.519),1.27,
      "Pizarra "+number,boardCopy("#12181d",i%3?"#faff50":"#ff393b",number,"900","PIT","monospace"),128,128);
  }
  offices(frame,glass,sign);
  crew.finish();
}

function tents(scene,kit,course){
  const fabric=faces(),walls=faces(),rand=randomFrom(470);
  // Lona tensada con costuras, sombra del faldón y pliegues de los cierres.
  const canvas=paintTexture(512,256,(c,w,h)=>{
    const shade=c.createLinearGradient(0,0,0,h);
    shade.addColorStop(0,"#657080");shade.addColorStop(.13,"#b7bfc6");
    shade.addColorStop(.34,"#edeef0");shade.addColorStop(.88,"#e1e2dd");
    shade.addColorStop(.99,"#8a8e90");
    c.fillStyle=shade;c.fillRect(0,0,w,h);
    for(let i=0;i<32;i++){
      const d=c.createLinearGradient(16*i,0,16*(i+1),0);
      d.addColorStop(0,"#36414e20");d.addColorStop(.34,"#ffffff40");
      d.addColorStop(1,"#48546414");c.fillStyle=d;c.fillRect(16*i,0,16,h);
    }
    for(let x=0;x<w;x+=128){
      c.fillStyle="#46537272";c.fillRect(x,0,2,h);
      c.fillStyle="#fff";c.fillRect(x+2,0,1,h);
      for(let y=21;y<h;y+=36){
        c.fillStyle="#3b495d";c.fillRect(x+5,y,4,3);
      }
    }
  });
  function canopy(frame,u,v,width,depth,top,col){
    const {at,box,bar}=frame,l=u-width*.5,r=u+width*.5,a=v-depth*.5,b=v+depth*.5;
    const peak=top+width*.242,ridge=Math.max(0,depth-width)*.5;
    const points=[at(l,top,a),at(l,top,b),at(r,top,b),at(r,top,a)];
    const front=at(u+.015,peak,v+ridge+.02),back=at(u-.015,peak,v-ridge-.02);
    const topEdge=[back,front,front,back];
    const door=rand()<.37?0x4b5560:0x293848;
    const inner=(p,q,t,h)=>[p[0]+(q[0]-p[0])*t,p[1]+h,p[2]+(q[2]-p[2])*t];
    for(let i=0;i<4;i++){
      const j=(i+1)%4,p=points[i],q=points[j];
      const e=topEdge[i],f=topEdge[j];
      const low=inner(p,e,.48,(e[1]-p[1])*.407);
      const high=inner(q,f,.48,(f[1]-q[1])*.407);
      fabric.quad(p,q,high,low,col);fabric.quad(low,high,f,e,col);
      const wall=(a,b,tone)=>walls.quad(inner(p,q,a,-top-.43),inner(p,q,b,-top-.43),
        inner(p,q,b,-.35),inner(p,q,a,-.35),tone,[0,0,b-a,0,b-a,1,0,1]);
      if(i===1){
        wall(.012,.242,white);wall(.758,.988,white);
        box(u,.96,b-.57,width*.557,3.54,.12,door,false);
        box(u,top-1.09,b-.51,width*.5,.123,.14,steel,false);
        for(const x of [-.22,-.064,.164])box(u+x*width,.94,b-.43,.085,2.85,.13,zinc,false);
      }else wall(.012,.988,col);
    }
    for(const x of [l+.08,r-.08])for(const z of [a+.08,b-.08]){
      box(x,top/2-.46,z,.132,top+1.13,.14,zinc,false);
      bar([x,top-1.14,z],[x+.67*Math.sign(u-x),top-.38,z],.081,steel);
    }
    box(u,top-.24,v,width,.51,depth,white);
    box(u,top-.519,v,width-.21,.097,depth-.2,steel,false);
    box(u,.51,v,width*.77,2.24,depth*.77,0x354455);
  }
  const [cx,cz]=local(0,0);
  const main=kit.frame([cx,-.19,cz],0);
  for(let j=0;j<4;j++)for(let i=0;i<22;i++){
    const x=105+i*12.23,z=-87-j*30;
    canopy(main,x,z,11.92,20.18,4.3,i%8===7?0xc7d5df:0xf0f0eb);
  }
  for(let k=0;k<11;k++)canopy(main,-88+k*11,-85,10.55,11.27,3.81,white);
  for(let k=0;k<7;k++)canopy(main,457+13*k,-108,12.2,19.5,4.71,white);
  for(let k=0;k<4;k++)canopy(main,27+8*k,-71.8,7.83,7.93,3.25,white);
  for(const [x,z,n,yaw] of [[88,751,12,Math.PI],[163,784,5,Math.PI],[739,504,19,1.37],[813,775,7,1.25],[489,797,13,Math.PI]]){
    const [X,Z]=local(x,z);
    const outer=kit.frame([X,.0035*z-.23,Z],yaw);
    for(let k=0;k<n;k++)canopy(outer,9.9*k,0,9.16,8.14,3.68,white);
  }
  // Dos hileras de asistencia en la frenada de la 12. La primera sigue
  // el talud tras las columnas del panel. La segunda mira hacia la recta.
  for(let i=0;i<15;i++){
    const m=4078+i*9.24,[x,,z]=course.world(m,-55.2);
    const frame=kit.frame([x,course.ground(x,z)-.13,z],course.tangent(m/LENGTH));
    canopy(frame,0,0,9.06,12.42,3.37,0xf5f5ef);
  }
  for(let i=0;i<9;i++){
    const [x,z]=local(19+9.58*i+(i>=4?11.2:0),34.3+.061*i);
    const frame=kit.frame([x,course.ground(x,z)-.12,z],Math.PI);
    canopy(frame,0,0,9.22,10.36,i>=4?3.7:3.37,i===4?0xd4e1f4:white);
  }
  walls.finish(scene,new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true,
    map:canvas}),"Lona de las carpas",true,true,720);
  fabric.finish(scene,new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true}),"Carpas del paddock",true,true,1460);
}
export function paddock(scene,course,kit,{sign}){
  const glass=glazing(scene);
  pitBuilding(scene,course,kit,sign,glass);
  tents(scene,kit,course);
  glass.finish();
}
