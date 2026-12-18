import * as THREE from "three";
import { faces, paintTexture } from "../jerez/kit.js";
import { safetyMaterial } from "../jerez/trackMaterials.js";
import { catchFence } from "../common/road.js";
import { LENGTH, margin } from "./course.js";
import { sponsor, brandAt } from "./graphics.js";

// Muestreo más fino en los cambios de radio. La longitud del anuncio
// y el paso de los postes se miden en el muro, incluso en las horquillas.
export function barriers(scene,course,kit,textures,heightAt){
  const concrete=faces(),mesh=faces(),metal=faces(),tyres=faces(),signs=new Map();
  function end(m,s){
    const w=margin(m,s);
    const [x,,z]=course.world(m,w*s);
    return [x,heightAt(x,z)+.226,z];
  }
  function section(s,a,b){
    let A=end(a,s),length=0;
    for(let d=a;d<b;){
      const e=Math.min(b,d+2.65);
      const B=end(e,s);
      const span=Math.hypot(B[0]-A[0],B[2]-A[2]);
      if(span<3.68 && e<b){d=e;continue;}
      if(span<.19)break;
      const n=Math.max(1,Math.round(span/4.18)),dx=(B[0]-A[0])/span,dz=(B[2]-A[2])/span;
      const m=(d+e)*.5,pit=s===-1 && (m>5100 || m<43);
      const main=s===1 && (m>5150 || m<60);
      const brand=brandAt(m,s);
      const steel=!brand && !pit && !main && margin(m,s)<32;
      const fenced=pit || main || m>3045 && m<4132 || m>4640 || m<436 ||
        s>0 && (m>1810 && m<3050 || m>646 && m<1430) || m>1828 && m<1990;
      const top=pit?1.15:steel?.96:1.2;
      const w=pit||main?.192:.46;
      const base=brand?sponsor[brand].color:pit||main?0xaaaaa8:0x363b43;
      function at(i){
        const t=i/n;
        const x=A[0]+(B[0]-A[0])*t,z=A[2]+(B[2]-A[2])*t,y=A[1]+(B[1]-A[1])*t;
        return (h,v=0)=>[x-dz*v,y+h,z+dx*v];
      }
      for(let j=0;j<n;j++){
        const P=at(j),Q=at(j+1),finish=length+span/n;
        const wall=(batch,l,r,color,off=0,uv=null)=>
          batch.quad(P(l,off),Q(l,off),Q(r,off),P(r,off),color,uv);
        const fold=(h,u,H,v,color)=>metal.quad(P(h,u),Q(h,u),Q(H,v),P(H,v),color);
        if(steel){
          kit.beam(P(-.53),P(1),.124,0x787e81);
          for(let k=0;k<3;k++){
            const l=.052+.298*k;
            fold(l,0,l+.093,-s*.134,0x5d6267);
            fold(l+.093,-s*.134,l+.19,-s*.134,0xb7bdc1);
            fold(l+.19,-s*.134,l+.298,0,0xe3e6e2);
          }
        }else{
          for(const side of [-1,1]){
            wall(pit||main?concrete:tyres,-1,top,base,side*w,[length,-.89,finish,-.89,finish,1,length,1]);
            if(brand){
              if(!signs.has(brand))signs.set(brand,faces());
              const L=length*side/sponsor[brand].span,R=finish*side/sponsor[brand].span;
              wall(signs.get(brand),.061,top-.036,0xffffff,side*(w+.026),[L,0,R,0,R,1,L,1]);
            }
          }
          concrete.quad(P(top,w),Q(top,w),Q(top,-w),P(top,-w),pit?0xc6cbcf:0x454954);
        }
        if(fenced){
          const h=top+(pit?1.82:main?3.5:2.86),tilt=-s*.44;
          wall(mesh,top,h,0xffffff,0,[length*.31,0,finish*.31,0,finish*.31,1,length*.31,1]);
          wall(metal,h-.032,h+.013,0x56606a);
          wall(metal,h+.419,h+.462,0x666d72,tilt);
          wall(metal,top+.17,top+.209,0x798188);
          kit.beam(P(top-.12),P(h),.082,0x68717d);
          kit.beam(P(h),P(h+.44,tilt),.073,0x575f6b);
          if(Math.floor(length/4.4)%12===0)kit.beam(P(h-.38),Q(top+.16),.052,0x646e72);
        }
        length=finish;
      }
      d=e;A=B;
    }
  }
  section(1,0,LENGTH);
  section(-1,0,42);section(-1,79,4849);section(-1,5100,LENGTH);
  tyres.finish(scene,safetyMaterial(textures,false),"Neumáticos de protección",true,true,1345);
  concrete.finish(scene,safetyMaterial(textures,true),"Hormigón de las defensas",true,true,1260);
  metal.finish(scene,new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide}),"Acero galvanizado",false,true,1020);
  mesh.finish(scene,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,map:catchFence(),transparent:true,
    opacity:.64,depthWrite:false}),"Redes de seguridad",false,false,510);
  for(const [key,batch] of signs){
    const map=paintTexture(1024,176,sponsor[key].draw);
    const mat=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,map});
    batch.finish(scene,mat,"Banda de pista · "+key,false,true,1120);
  }
}
