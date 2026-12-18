import * as THREE from "three";
import { faces, randomFrom, paintTexture } from "../jerez/kit.js";
import { interiors, teams } from "../jerez/facades.js";
import { personnel } from "../jerez/crew.js";
import { pitWall } from "../common/pitWall.js";
import { local, CONTROL } from "./axis.js";
import { glazing } from "./sky.js";
import { valencian } from "./graphics.js";

const zinc=0xb7bdbe,white=0xe0e2dd,steel=0x5c6773,shadow=0x262f36;
const clay=0xb57b37,clayShade=0x946335;
export const BOXES=48;
const station=(kit,u,y,v,yaw=0)=>{
  const [x,z]=local(u,v);
  return kit.frame([x,y,z],yaw);
};
function windows({at,box},glass,x,y,z,w,h,n,tone=0x254557){
  for(let i=0;i<n;i++){
    const a=x-w/2+w*i/n,b=a+w/n;
    glass.pane(at(b,y,z),at(a,y,z),at(a,y+h,z),at(b,y+h,z),tone);
    box(a,y+h*.5,z-.054,.074,h,.153,steel,false);
  }
  for(const q of [y,y+h])box(x,q,z-.033,w,.135,.17,zinc,false);
}

function control(kit,course,glass,{sign}){
  const y=course.world(CONTROL)[1];
  const tower=station(kit,CONTROL,y,30.4);
  const {at,box,bar}=tower;
  // El fuste visible antes de meta tiene un chaflán acristalado. Los
  // niveles bajos se prolongan hacia el podio en lugar de acabar en seco.
  box(1.48,12.41,.63,11.06,26.61,12.83,clay);
  box(-4.37,12.46,1.67,4.14,26.72,8.98,clayShade);
  box(0,2.4,1.12,15.88,5.55,14.7,clay);
  box(0,.27,1.12,16.25,.78,15.11,clayShade);
  box(0,5.19,1.12,16.47,.31,15.36,clayShade);
  const lobby=station(kit,CONTROL-8.04,y,31.42,-Math.PI/2);
  windows(lobby,glass,0,1.09,0,12.41,3.55,8);
  windows(tower,glass,.17,.77,-6.45,13.43,1.28,9);
  for(const x of [-7.75,-4.73,5.33,7.77])box(x,2.53,-6.39,.33,5.32,.37,clay);
  for(const z of [-6.53,6.51])lobby.box(z,2.48,0,.68,5.22,.81,clay);
  lobby.box(0,3.11,-.98,5.73,.19,2.32,steel);
  for(const x of [-2.57,2.57])lobby.box(x,1.4,-1.89,.12,3.46,.12,zinc,false);
  for(const s of [-1,1]){
    lobby.box(s*.683,1.35,-.18,1.347,2.7,.141,0x234052,false);
    lobby.box(s*.167,1.39,-.29,.061,.67,.092,zinc,false);
  }
  box(0,26.11,.12,14.18,.68,13.86,clay);
  for(const z of [-5.59,5.59])box(6.43,12.77,z,1.41,26.81,1.96,clay);
  const bevel=station(kit,CONTROL-5.31,y,25.89,-Math.PI/4);
  const side=station(kit,CONTROL-6.97,y,30.4,-Math.PI/2);
  for(let f=0;f<7;f++){
    const k=2.2+f*3.35;
    windows(tower,glass,.78,k,-6.346,8.61,2.68,6);
    windows(bevel,glass,0,k,0,4.7,2.68,3);
    windows(side,glass,1.36,k,0,8.1,2.68,5);
    box(.81,k+2.94,-6.03,9.23,.57,.772,clay,false);
    bevel.box(0,k+2.94,.04,4.88,.57,.62,clayShade,false);
    side.box(1.37,k+2.94,.27,8.65,.57,.68,clay,false);
  }
  for(const u of [-3.6,5.37])box(u,13.7,-6.29,.49,24.5,.51,clay);
  box(-6.9,13.7,-2.8,.51,24.5,.51,clay);
  box(-6.92,13.7,3.13,.53,24.52,.62,clay);
  box(-3.18,26.69,1.86,4.73,1.26,4.53,steel);
  for(let k=0;k<4;k++){
    const u=-4+3.46*k,h=2.94+k%3;
    box(u,26+h*.5,2,.079,h,.081,steel,false);
    for(let i=0;i<3;i++)box(u,25.66+h-i*.33,2,.6,.051,.056,steel,false);
  }
  for(const s of [-1,1])bar([4.91,26,4*s],[1.97,31.94,1.42],.053,zinc);
  box(1.96,29.24,1.44,.12,6.12,.132,zinc,false);
  box(10.49,2.26,0,11.36,5.48,12.56,clay);
  windows(tower,glass,11.88,1.42,-6.36,6.77,2.99,5);
  for(const x of [8.44,11.12,13.78,15.22])box(x,2.21,-6.38,.21,5.44,.37,clayShade,false);
  box(9.74,5.61,-2.49,12.55,.47,13.42,white);
  box(10.73,7.63,-1.27,10.43,3.71,10.62,shadow);
  windows(tower,glass,10.92,6.12,-6.94,10.43,2.92,7);
  box(11.25,9.55,-1.71,11.51,.39,11.53,zinc);
  const podium=station(kit,3.21,course.world(3.21)[1],22.32);
  podium.box(0,4.5,2,12.65,.45,6.84,steel);
  podium.box(0,6.5,3.66,12.69,4.4,.28,shadow);
  podium.box(0,9.41,2,13,.344,6.84,white);
  for(const s of [-1,1]){
    podium.bar([s*6,4.54,-1],[s*6,9.26,-1],.16,zinc,true);
    podium.bar([s*6,7.6,-1],[s*6,9.24,1.19],.13,zinc);
  }
  for(const i of [-1,0,1]){
    const h=i===0?.73:i<0?.29:.48;
    podium.box(i*2.15,4.72+h*.5,1.02,2.137,h,1.91,white);
  }
  sign(podium.at(6.41,4.139,-1.47),podium.at(-6.41,4.139,-1.47),1.16,"Pódium · Circuit",valencian);
}

function entryBlock(kit,course,glass){
  const h=course.world(-148)[1];
  const frame=station(kit,-146,h,36);
  const {box}=frame;
  box(0,5.66,0,67,13.73,12.07,clay);
  box(0,12.62,0,67.43,.37,12.51,clayShade);
  windows(frame,glass,0,9.16,-6.11,65.6,2.16,22);
  windows(frame,glass,0,4.87,-6.13,64.9,3.85,22);
  const west=station(kit,-179.67,h,36,-Math.PI/2);
  const east=station(kit,-112.33,h,36,Math.PI/2);
  const back=station(kit,-146,h,42.14,Math.PI);
  windows(back,glass,0,9.16,0,64.64,2.16,22);
  windows(back,glass,0,4.87,0,64.64,3.85,22);
  for(const side of [west,east]){
    for(const z of [-5.62,5.62])side.box(z,6.3,0,.6,12.63,.37,clayShade);
    windows(side,glass,0,.77,0,10.18,2.64,5);
  }
  for(const u of [-21.2,-4.2,12.8,29.8]){
    box(u,13.04,.49,3.51,.79,2.55,steel,false);
    box(u,13.45,.49,3.61,.12,2.63,zinc,false);
    box(u,2.2,6.12,4.7,4.43,.34,steel);
    box(u,4.61,7.22,5.23,.29,2.71,white);
  }
  windows(east,glass,0,9.16,0,10.41,2.16,4);
  windows(east,glass,0,4.87,0,10.34,3.85,4);
  windows(west,glass,0,9.16,0,10.41,2.16,4);
  windows(west,glass,0,4.87,0,10.34,3.85,4);
  for(let i=0;i<12;i++){
    const u=-30.25+i*5.5;
    box(u,2.51,-6.35,5.29,4.37,.68,i%3?0xc0c1ba:0xa7abad,false);
    for(let k=0;k<13;k++)box(u,.54+.31*k,-6.73,5.13,.048,.062,0x939892,false);
    box(u-2.67,4.68,-6.73,.27,9.21,.97,clay);
    if(i%2===0)box(u-2.67,10.56,-6.31,.43,3.86,.97,clay);
  }
}

function pitBoxes(scene,kit,course,glass,crew){
  const rand=randomFrom(654),doors=faces(),labels=faces();
  // El bloque tiene pendiente longitudinal. Seguir la rasante en cada
  // garaje evita que se entierren las últimas puertas de la salida.
  const numbers=paintTexture(2048,1024,c=>{
    c.fillStyle="#15191e";c.fillRect(0,0,2048,1024);
    for(let i=0;i<BOXES;i++){
      const x=i%8*256,y=128*Math.floor(i/8);
      c.fillStyle="#"+teams[Math.floor(i/3)%teams.length].toString(16).padStart(6,"0");
      c.fillRect(x+49,y+95,199,23);
      c.textBaseline="middle";c.textAlign="center";c.fillStyle="#fff";
      c.font="italic 900 79px Arial";
      c.fillText(String(i+1).padStart(2,"0"),x+135,y+56);
    }
  });
  const start=15.45,pitch=6.16;
  for(let i=0;i<BOXES;i++){
    const u=start+(i+.5)*pitch,y=course.world(u)[1],team=Math.floor(i/3)%teams.length;
    const frame=station(kit,u,y,24.86);
    const {at,box,bar}=frame,c=teams[team];
    box(0,3.56,9.33,pitch+.01,9.02,17.74,0xada598);
    box(0,1.76,3.59,5.69,4.54,6.74,shadow);
    box(0,4.51,8.41,pitch,.48,18.55,steel);
    box(0,4.106,-.33,5.83,.522,.52,c,false);
    box(0,3.91,-.691,5.59,.094,.069,white,false);
    box(-3.021,2.12,-.006,.39,4.67,.674,zinc);
    box(-3.021,.76,-.03,.423,1.53,.715,steel,false);
    box(0,5.09,7.74,pitch,.68,18.26,0xd3cbbf);
    box(0,7.97,8.69,pitch,.48,20.18,white);
    box(0,7.68,-1,pitch,.24,.31,0x48515a,false);
    windows(frame,glass,0,5.39,-1.126,pitch,2.18,4,0x253c53);
    for(const z of [-1.074,-1.43]){
      box(0,5.01,z,6.15,.053,.056,0xeeeee8,false);
      box(0,5.23,z,6.15,.053,.056,0xeeeee8,false);
    }
    const tx=(i%8)*.125,ty=.875-Math.floor(i/8)*.125;
    labels.quad(at(3,3.89,-.77),at(1.63,3.89,-.77),at(1.63,4.622,-.77),at(3,4.622,-.77),
      0xffffff,[tx,ty,tx+.125,ty,tx+.125,ty+.125,tx,ty+.125]);
    const j=i%14===7 || i<2 || i>=44?3:i%3;
    const l=j*.25+.002,r=l+.246,lo=1-(team+1)/7+.002,hi=lo+1/7-.004;
    doors.quad(at(2.84,-.06,.124),at(-2.84,-.06,.124),at(-2.84,3.92,.124),at(2.84,3.92,.124),
      0xffffff,[l,lo,r,lo,r,hi,l,hi]);
    box(0,2.09,18.29,5.21,4.36,.27,0x787d80,false);
    box(0,4.79,18.83,pitch,.16,2.44,white);
    if(j!==3){
      bar([-2.47,3.91,.083],[-2.47,3.91,-.845],.061,zinc);
      box(0,3.79,-.08,4.95,.113,.126,0xfffaeb,false);
      for(let k=0;k<2;k++){
        const side=k===0?-1:1;
        crew.add(...at(side*(.76+rand()),.019,-.69-rand()*3.1),Math.PI+.2*rand(),c);
      }
      if(i%3===0){
        box(-2.1,.42,-.75,1.22,.81,1.21,c,false);
        for(let l=0;l<5;l++)box(-2.1,.133+l*.143,-1.36,1.15,.035,.034,zinc,false);
        box(-2.1,.879,-.752,1.31,.084,1.28,steel,false);
      }
    }
    if(i<9){
      box(0,9.29,10.64,pitch,2.61,10.53,steel);
      windows(frame,glass,0,8.45,5.11,pitch,2.11,3);
      box(0,10.83,7.1,pitch,.42,18.84,0x545e69);
      box(2.91,9.43,-1.51,.112,2.9,.13,zinc,false);
    }
  }
  const material=map=>new THREE.MeshLambertMaterial({side:THREE.DoubleSide,map});
  doors.finish(scene,material(interiors()),"Interiores de boxes",false,true,635);
  labels.finish(scene,material(numbers),"Dorsales de los 48 boxes",false,true,554);
}

function walkways(kit,course,glass,{sign}){
  const annex=station(kit,342,course.world(342)[1],33.7);
  annex.box(0,3.54,.12,61.78,8.76,17.1,0x939594);
  annex.box(0,7.99,0,62.24,.23,18.3,white);
  annex.box(0,4.78,-8.77,61.9,.45,2.4,zinc);
  windows(annex,glass,0,5.27,-8.57,60.9,2.18,26);
  for(let k=0;k<8;k++){
    const u=-26.9+k*7.7;
    annex.box(u,2.08,-8.51,6.93,4.31,.41,0x393e3f,false);
    annex.box(u-3.63,2.35,-8.61,.62,5.17,.92,0xb5b6b1);
  }
  for(const u of [5,114,224,334]){
    const {at,box,bar}=station(kit,u,course.world(u)[1],95);
    // Las cuatro pasarelas salen por la fachada posterior de los
    // palcos y cruzan el paddock por encima de camiones y carpas.
    const bottom=6.77;
    box(0,bottom,0,4.42,.51,109.5,clayShade);
    box(0,bottom+1.23,0,4.05,2.04,109.7,0xb8885b,false);
    box(0,bottom+2.52,0,4.93,.36,110.47,white);
    for(const s of [-1,1]){
      box(s*2.087,bottom+1.72,0,.15,1.21,109.22,0x374858,false);
      for(let j=0;j<=32;j++)box(s*2.14,bottom+1.29,-54.4+j*3.4,.15,2.29,.17,clay,false);
      for(let j=0;j<5;j++){
        const z=-46.2+23.4*j;
        box(s*1.29,1.95,z,.67,9.33,.75,0x857669);
        bar([s*1.29,4.71,z],[s*1.87,6.74,z-2.28],.47,clayShade);
        bar([s*1.29,4.71,z],[s*1.87,6.74,z+2.28],.47,clayShade);
      }
    }
    box(0,3.37,55.78,8.34,12.31,7.54,clay);
    box(0,9.71,55.78,9,.51,8.17,zinc);
    sign(at(-3.73,6,59.63),at(3.73,6,59.63),1.48,"Pasarela · Cheste",valencian);
  }
}
export function paddock(scene,course,kit,signs,textures,moisture){
  const glass=glazing(scene,textures,moisture),crew=personnel(scene,72);
  entryBlock(kit,course,glass);
  control(kit,course,glass,signs);
  pitBoxes(scene,kit,course,glass,crew);
  pitWall(course,station(kit,0,0,0),crew,signs.sign,{start:28,step:16.55,count:16,entry:-94,exit:296,boardZ:8.91});
  walkways(kit,course,glass,signs);
  glass.finish();crew.finish();
}
