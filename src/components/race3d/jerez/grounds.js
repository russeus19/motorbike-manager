import * as THREE from "three";
import { margin, LENGTH, mix } from "./course.js";
import { faces, randomFrom } from "./kit.js";
import { personnel } from "./crew.js";
import { teams } from "./facades.js";

const aluminium=0xb3bfc9, dark=0x26303b, orange=0xf76219, white=0xeff4f4;
const bodyColors=[white,0x697882,0xd4d8d8,white,0x982e33,0x25354b,0x222933,0xb4b7bf];
export const POSTS = [194,414,660,891,1107,1500,1794,2000,2350,2560,2887,3307,3455,3850,4173];
const roads = [
  // Accesos de servicio y vías del paddock en las coordenadas del levantamiento.
  [7.6,[[910,242],[858,322],[867,418],[827,481],[809,558],[819,613],[813,685],[739,713],[687,751],[646,841],[558,916],[532,983]]],
  [6.8,[[905,451],[931,470],[1026,747],[1083,896],[1081,910]]],
  [6.3,[[785,712],[818,681],[954,699],[1026,747]]],
  [7.4,[[824,252],[1001,266],[1173,288],[1304,327],[1405,400],[1522,478],[1732,664],[1859,758]]],
  [6.8,[[1300,1064],[1412,990],[1464,958],[1511,923],[1550,888],[1530,852],[1470,847],[1432,863]]],
  [6.7,[[1698,882],[1696,951],[1672,1004],[1597,1084],[1436,1191],[1308,1272],[1170,1376],[1063,1446],[961,1497],[890,1440],[878,1337],[904,1259]]],
  [7.3,[[540,976],[478,1005],[480,1083],[563,1211],[649,1249],[722,1252],[821,1256],[899,1263],[1001,1178]]],
  [5.1,[[1211,245],[1382,276],[1461,260],[1549,278],[1708,278],[1836,315],[2052,343],[2199,346]]],
];
const karting=[
  [1390,949],[1445,899],[1432,884],[1426,866],[1442,856],[1461,872],[1475,862],
  [1480,847],[1513,856],[1540,882],[1532,902],[1510,898],[1495,879],
  [1484,890],[1504,914],[1480,935],[1465,914],[1416,961],[1390,949],
];
function accessRoads(scene,course,heightAt) {
  const bed=faces();
  function pave(width,points,paint=false){
    let prev=null;
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,v]=points[i];
      const len=Math.hypot(u-x,v-z), count=Math.ceil(len/3.5);
      const dx=(u-x)/len,dz=(v-z)/len;
      for(let j=0;j<=count;j++) {
        const a=mix(x,u,j/count), b=mix(z,v,j/count);
        const point=off=>{
          const px=a-dz*off, pz=b+dx*off;
          return [px,heightAt(px,pz)+.068,pz];
        };
        const near=course.nearest(a,b);
        const clear=!near || near.d>margin(near.f*LENGTH,near.off<0?-1:1)+width/2+2;
        if(!clear){prev=null; continue;}
        const r=width/2, q=[point(-r-.39),point(-r),point(r),point(r+.39)];
        // Un vial de servicio no puede atravesar el corte de una ladera.
        if(Math.abs(q[1][1]-q[2][1])>width*.26 ||
           prev && Math.abs(prev[1][1]-q[1][1])>1.3){prev=null;continue;}
        if(prev) {
          const color=paint?(j%2?0xeff1df:0x9d3e2d):0xbca487;
          bed.quad(prev[1],prev[2],q[2],q[1],paint?0x626563:0x85827b);
          bed.quad(prev[0],prev[1],q[1],q[0],color);
          bed.quad(prev[2],prev[3],q[3],q[2],color);
        }
        prev=q;
      }
    }
  }
  for(const [w,path] of roads)pave(w,path);
  pave(4.5,karting,true);
  bed.finish(scene,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),"Viales y karting");
}

function paddock(course,kit,heightAt) {
  const rand=randomFrom(17714);
  for(const [cx,cz,angle,rows,count] of [[908,585,-.36,5,21],[1141,306,.12,3,14],[1363,940,-.55,2,9],[916,635,-.36,2,15]]){
    const base=kit.frame([cx,0,cz],angle);
    for(let j=0;j<rows;j++)for(let i=0;i<count;i++){
      if(rand()<.18)continue;
      const [x,,z]=base.at((i-count/2)*3.25,0,j*7.9+rand()*.45);
      const {box}=kit.frame([x,heightAt(x,z),z],angle+Math.PI*.5);
      const body=bodyColors[Math.floor(rand()*bodyColors.length)];
      const size=3.92+rand()*.65;
      box(0,.63,0,size,.84,1.81,body,false);
      box(-.17,1.18,0,2.52,.59,1.61,dark,false);
      box(-.17,1.51,0,2.33,.12,1.64,body,false);
      box(0,.16,0,3.54,.48,1.68,0x2a2927,false);
    }
  }
  // Marquesinas fotovoltaicas junto al paddock y al final de la recta larga.
  for(const [x,z,a,count] of [[1059,1417,-.63,16],[855,986,-.89,10],[1234,373,.06,8]]) {
    const deck=kit.frame([x,0,z],a);
    for(let i=0;i<count;i++) {
      const [u,,v]=deck.at(i*5,0,0);
      const p=course.nearest(u,v);
      if(p && p.d<margin(p.f*LENGTH,p.off<0?-1:1)+6)continue;
      const {box}=kit.frame([u,heightAt(u,v),v],a);
      box(0,2,0,.2,4,.2,aluminium,false);
      box(0,4.1,0,4.99,.2,7.6,aluminium,false);
      box(0,4.24,0,4.84,.12,7.49,0x263947,false);
    }
  }
}

function people(scene,course,kit) {
  const people=personnel(scene);
  const marshal=people.add;
  for(const d of POSTS){
    const s=d%2?1:-1;
    const [x,,z]=course.world(d,s*(margin(d,s)+3));
    const yaw=course.tangent(d/LENGTH),pos=kit.frame([x,course.ground(x,z),z],yaw);
    for(let k=0;k<2;k++)marshal(...pos.at(-1+k*1.3,1.93,-s*.75),yaw-s*1.4,orange,true);
    pos.box(0,1.93,0,4.21,.2,2.38,aluminium);
    pos.box(0,3.97,0,4.94,.18,2.72,white);
    for(const k of [-1,1])pos.box(k*1.9,2.93,0,.11,1.95,.16,aluminium);
  }
  const axis=kit.frame(course.world(0),Math.atan2(-.933,-.36));
  const rand=randomFrom(9934);
  for(let j=0;j<21;j++){
    const u=-198.5+14*j,y=course.world(u)[1],col=teams[j%teams.length];
    const heading=course.tangent(u/LENGTH)+Math.PI/2;
    if(j>=2)for(const delta of [-1.57,.14,1.77])marshal(
      ...axis.at(u+delta,y+.46,-11.63),heading,col);
    if(j<1 || j===3 || j===9)continue;
    for(const step of [0,7])for(let i=0;i<3;i++) {
      const px=u+step+i*1.6-2+rand(),py=course.world(px)[1]+.06;
      marshal(...axis.at(px,py,-25+rand()*2.49),heading+rand()*2.34-.82,col);
      if(i===2 && rand()>.47){
        axis.box(px,py+.48,-23.48,1.07,.88,.57,0x26303b,false);
        for(let l=0;l<4;l++)axis.box(px,py+.37+l*.15,-23.18,1.01,.03,.044,aluminium,false);
        axis.box(px,py+.89,-23.48,1.16,.11,.63,col,false);
      }
    }
  }
  // Tarima de televisión junto al ovni, con escalera y trípode.
  const base=kit.frame(course.world(109,19),course.tangent(109/LENGTH));
  for(const j of [-1,1])for(const k of [-1,1])base.box(j*1.65,3,k*1.37,.13,6.65,.13,dark);
  for(let i=0;i<3;i++){
    base.box(0,2*i+1.94,0,3.9,.13,3.36,aluminium);
    base.bar([-1.66,2*i,1.37],[1.66,2*i+2,1.37],.084,aluminium);
    base.bar([1.66,2*i,1.37],[-1.66,2*i+2,1.37],.084,aluminium);
  }
  for(const k of [-1,1])base.bar([.4*k,6,k*.4],[0,7.24,0],.07,dark);
  base.box(0,7.39,0,.95,.48,.56,0x151b21);
  base.box(-.55,7.39,0,.34,.34,.34,0x0d1523);
  marshal(...base.at(.8,6,0),0,0x253247);
  people.finish();
}

export function grounds(scene,course,kit,heightAt){
  accessRoads(scene,course,heightAt);
  paddock(course,kit,heightAt);
  people(scene,course,kit);
}
