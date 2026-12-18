import { timing } from "../common/timing.js";
import { marquees, parking } from "../common/event.js";
import { teams } from "../jerez/facades.js";
import { randomFrom } from "../jerez/kit.js";
import { local } from "./axis.js";
import { STANDS } from "./grandstands.js";

const light=0xf5f4ed,bright=0xb9c0c4,dark=0x232c34;
const footbridges=[5,114,224,334];

function convoy(kit,heightAt){
  const rand=randomFrom(878);
  for(const [x,z,n,yaw] of [[-225,61,19,0],[20,62,54,0],[19,140,51,Math.PI],
    [-44,-36,12,Math.PI/2],[85,-34,19,0],[740,-353,24,-.08]]){
    for(let i=0;i<n;i++){
      const u=x+i*6.37,v=z+rand()*1.23;
      if(footbridges.some(a=>Math.abs(a-u)<5.4) || i%11===5)continue;
      const [a,b]=local(u,v);
      const f=kit.frame([a,heightAt(a,b),b],yaw);
      const c=teams[Math.floor(i/3)%teams.length],paint=rand()<.33?light:c;
      f.box(0,2.27,0,2.6,3.54,12.33,paint);
      f.box(0,4.14,0,2.63,.19,12.34,light,false);
      f.box(0,4.3,1.14,1.48,.29,2.48,bright,false);
      f.box(0,1.8,7.53,2.58,3.29,2.77,paint,false);
      f.box(0,2.42,7.87,2.61,.91,2.28,0x293d49,false);
      f.box(0,.66,9,.97,.42,.09,dark,false);
      for(const s of [-1,1]){
        f.box(1.31*s,.91,0,.06,.24,12.11,bright,false);
        f.box(1.31*s,2.91,0,.07,1.07,8.75,paint===light?c:light,false);
        f.box(1.31*s,2.12,-2.36,.06,.23,7.43,dark,false);
        for(const z of [-4.54,-3.39,7.61])f.box(s*1.11,.38,z,.48,.9,.95,0x14181a,false);
      }
    }
  }
}

function amenities(scene,kit,heightAt){
  const {tent,finish,rand}=marquees(scene,kit,heightAt,local);
  for(const [x,z,w,d,h] of [[-155,89,61,20,5.1],[-69,92,86,19,5.2],
    [60,89,83,17,5.63],[167,88,84,21,5.51],[279,91,77,18,4.41],[387,88,71,22,6.51],
    [-141,121,68,16,5.2],[-39,119,63,15,4.91],[48,114,56,17,4.75],
    [174,116,76,15,5.4],[278,115,86,16,4.71],[394,119,69,21,5.6],
    [12,-37,37,8,2.91],[151,-34,34,11,3.07],[424,67,61,10,5.34],
    [694,53,68,27,6.6],[-46,-489,63,14,4.5]]){
    tent(x,z,w,d,h);
  }
  for(const s of STANDS){
    if(s.index<=13)continue;
    const v=s.rows*.74+14.76;
    for(let i=-1;i<=1;i++){
      const u=i*6.92;
      tent(s.x+Math.cos(s.yaw)*u+Math.sin(s.yaw)*v,
        s.z+Math.sin(s.yaw)*u-Math.cos(s.yaw)*v,6.49,6.49,2.85+rand()*.31,s.yaw,true);
    }
  }
  for(const [x,z,n] of [[-85,-31,5],[90,-43,6],[438,66,8],[182,166,14],
    [9,172,8],[-165,164,9],[285,-475,11],[477,-486,12]]){
    for(let i=0;i<n;i++)tent(x+i*6.34,z,6.15,6.15,3.14+rand()*.16,0,true);
  }
  finish();
}
function industrial(kit,heightAt){
  for(const [x,z,w,d,h,yaw] of [[-99,252,131,54,15.2,.015],[64,266,141,48,13,.02],
    [201,252,95,36,11.4,0],[364,274,81,73,9.3,-.05],[-395,254,123,51,11.9,.45],
    [631,288,169,74,14,-.27],[884,163,89,49,10.48,-.31]]){
    const [a,b]=local(x,z);
    const {box}=kit.frame([a,heightAt(a,b),b],yaw);
    box(0,h/2-2,0,w,h+4,d,0xc0b9a8);
    box(0,h,0,w+1,.55,d+1,0xabb1b2,false);
    for(let j=0;j<w/17;j++){
      const u=(j+.5)*17-w*.5;
      box(u,h+.6,0,2,.63,d-1,0xdbe0de,false);
      for(const s of [-1,1])box(u,h*.6,s*d*.5,14,2.11,.37,0x495767,false);
    }
  }
}
function flag(c,w,h){
  c.fillStyle="#e51e29";c.fillRect(0,0,w,h);
  c.fillStyle="#fabe1b";c.fillRect(0,h*.25,w,h*.5);
}
export function surroundings(scene,course,kit,heightAt){
  convoy(kit,heightAt);
  amenities(scene,kit,heightAt);
  industrial(kit,heightAt);
  parking(kit,heightAt,local,[
    [-229,198,193,3,0],[-295,85,21,4,.1],[357,186,84,4,-.17],[455,91,34,6,-.08],
    [681,-348,12,27,-.11],[712,-324,32,13,-.11],[713,-422,52,5,-.05],
    [37,-538,116,3,-.04],[-355,-298,38,2,-.53],
  ]);
  const devices=[[50,-1,35.65,14.4],[314,-1,31,13.2],[579,-1,46,12.31],
    [738,-1,54,12.31],[1002,-1,37.5,10.76],[1548,-1,38,12.94],
    [1803,-1,42,15.39],[2114,-1,41,12.5],[2415,-1,52,13.1],
    [3095,-1,67,13.1],[3318,-1,32,12.8],[3896,-1,30,12.45]];
  return timing(scene,kit,course,{devices,flag,city:"VALENCIA",title:"CIRCUIT",subtitle:"RICARDO TORMO"});
}
