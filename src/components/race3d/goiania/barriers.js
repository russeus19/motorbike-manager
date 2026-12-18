import * as THREE from "three";
import { faces, paintTexture } from "../jerez/kit.js";
import { safetyMaterial } from "../jerez/trackMaterials.js";
import { catchFence } from "../common/road.js";
import { LENGTH, margin } from "./course.js";
import { sponsor, ribbonAt } from "./graphics.js";

// Acumulamos por material, también los tramos curvos de las vallas.
// Las lonas repiten por la distancia recorrida sobre el propio muro.
export function barriers(scene,kit,W,textures,course){
  const concrete=faces(),mesh=faces(),metal=faces(),tyres=faces(),signs=new Map();
  const step=LENGTH/course.n;
  for(const s of [-1,1]){
    let length=0,post=0;
    for(let i=0;i<course.n;i++){
      const m=i*step,p=m+step,mid=m+step*.5,d=mid>LENGTH/2?mid-LENGTH:mid;
      const pit=s>0 && d>=-402 && d<121;
      if(s>0 && (d>=-864 && d<-402 || d>=121 && d<197)) continue;
      const x=pit?8.75:s*margin(m,s),z=pit?8.75:s*margin(p,s);
      const a=W(m,x),b=W(p,z);
      const len=Math.hypot(a[0]-b[0],a[2]-b[2]),end=length+len;
      const wall=(target,lo,hi,col,adj=0,uv=null)=>{
        const X=x+s*adj,Z=z+s*adj;
        target.quad(W(m,X,lo),W(p,Z,lo),W(p,Z,hi),W(m,X,hi),col,uv);
      };
      const topCap=(target,depth,h,col)=>target.quad(W(m,x,h),W(p,z,h),W(p,z+s*depth,h),W(m,x+s*depth,h),col);
      const plain=pit || (d>=-342 && d<452);
      const brand=ribbonAt(mid,s);
      const steel=!plain && Math.abs(x)<25 && !brand;
      const top=steel?.96:pit?1.13:1.28;
      if(steel){
        wall(metal,-.32,.94,0x596168);
        for(let r=0;r<3;r++) {
          const y=.067+r*.295;
          wall(metal,y,y+.197,0xb7c4c9,-.08);
          wall(metal,y+.197,y+.22,0xe6ecf1,-.092);
        }
      }else{
        const base=brand?sponsor[brand].color:plain?0xa9adaf:0x26303b;
        wall(plain?concrete:tyres,-.66,top,base,0,[length,0,end,0,end,1,length,1]);
        topCap(concrete,.52,top,plain?0xc6cbcf:0x49525b);
        wall(concrete,-.65,top,0x4d565c,.52);
        if(brand){
          if(!signs.has(brand))signs.set(brand,faces());
          const {span}=sponsor[brand];
          const u=-s*length/span,v=-s*end/span;
          wall(signs.get(brand),.076,top-.026,0xffffff,-.028,[u,0,v,0,v,1,u,1]);
        }else if(i%71===0)wall(concrete,.09,top,0xf14f18,-.025);
      }
      const net=(!pit || d<-311 || d>22) && (plain || Math.abs(x)>19 || d<-105);
      if(net){
        const h=top+(pit?2.16:s<0 && (d>-341 && d<625)?3.58:2.66);
        wall(mesh,top,h,0xffffff,.29,[length*.314,0,end*.314,0,end*.314,1,length*.314,1]);
        wall(metal,h-.036,h+.014,0x666f75,.29);
        wall(metal,h+.583,h+.616,0x5d6469,-.17);
        if(length>=post){
          const foot=W(m,x+s*.29,top-.19),tip=W(m,x+s*.29,h);
          kit.beam(foot,tip,.079,0x687781);
          kit.beam(tip,W(m,x-s*.17,h+.6),.08,0x63717b);
          if(length-post>12)post=length;
          post+=4.13;
        }
      }
      length=end;
    }
  }
  tyres.finish(scene,safetyMaterial(textures,false),"Neumáticos de protección",true,true,1300);
  concrete.finish(scene,safetyMaterial(textures,true),"Hormigón de las defensas",true,true,1300);
  metal.finish(scene,new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide}),"Acero galvanizado",false,true,900);
  mesh.finish(scene,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,map:catchFence(),transparent:true,
    opacity:.55,depthWrite:false}),"Redes de seguridad",false,false,440);
  for(const [key,batch] of signs){
    const map=paintTexture(1024,176,sponsor[key].draw);
    const mat=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,map});
    batch.finish(scene,mat,"Banda de pista · "+key,false,true,875);
  }
}
