import * as THREE from "three";
import { faces, paintTexture } from "../jerez/kit.js";
import { safetyMaterial } from "../jerez/trackMaterials.js";
import { catchFence } from "../common/road.js";
import { local } from "./axis.js";
import { separators } from "./layout.js";
import { sponsor, brandAt } from "./graphics.js";

// La dirección de una defensa es independiente de la de la pista. Los
// anuncios tienen una cara para cada tramo y conservan la escala al girar.
export function barriers(scene,kit,textures,heightAt){
  const concrete=faces(),mesh=faces(),metal=faces(),tyres=faces(),signs=new Map();
  for(const [key,line] of separators){
    const pit=key==="boxes";
    const high=key==="amarilla" || key==="roja" || key==="meta";
    let length=0;
    for(let j=1;j<line.length;j++){
      const [x,z]=line[j-1],[a,b]=line[j];
      const size=Math.hypot(a-x,b-z),n=Math.max(1,Math.round(size/3.92));
      const dx=(a-x)/size,dz=(b-z)/size;
      const pos=t=>{
        const [u,v]=local(x+dx*t,z+dz*t);
        const y=heightAt(u,v)+.188;
        return (h,s=0)=>[u-dz*s,y+h,v+dx*s];
      };
      for(let k=0;k<n;k++){
        const d=size*k/n,e=size*(k+1)/n,mid=(d+e)*.5;
        const u=x+mid*dx,v=z+mid*dz;
        const A=pos(d),B=pos(e),end=length+e-d;
        const side=(batch,lo,hi,col,s=0,uv=null)=>
          batch.quad(A(lo,s),B(lo,s),B(hi,s),A(hi,s),col,uv);
        const line=(batch,h,l,H,r,col)=>batch.quad(A(h,l),B(h,l),B(H,r),A(H,r),col);
        const brand=brandAt(key,u,v);
        const plain=pit || key==="meta";
        const steel=!brand && !high && key!=="curvon" && key!=="letras";
        const top=pit?1.19:plain?1.22:steel?.96:1.142,w=plain?.212:.51;
        const base=brand?sponsor[brand].color:plain?0xa9adaf:k%6<3?0x343a42:0x494e53;
        if(steel){
          kit.beam(A(-1.3,0),A(.97,0),.145,0x677278);
          for(const s of [-1,1])for(let i=0;i<3;i++){
            const l=.065+i*.299;
            line(metal,l,.058*s,l+.081,.15*s,0x707a7f);
            line(metal,l+.081,.15*s,l+.182,.152*s,0xc0c7ca);
            line(metal,l+.182,.152*s,l+.297,.058*s,0xe3e6e1);
          }
        }else{
          for(const s of [-1,1]){
            side(plain?concrete:tyres,-1.14,top,base,w*s,[length,-.94,end,-.94,end,1,length,1]);
            if(brand){
              if(!signs.has(brand))signs.set(brand,faces());
              const span=sponsor[brand].span,L=s*length/span,R=s*end/span;
              side(signs.get(brand),.078,top-.026,0xffffff,(w+.026)*s,[L,0,R,0,R,1,L,1]);
            }
          }
          line(concrete,top,w,top,-w,plain?0xc6cbcf:0x414854);
          if(k===0 || k===n-1){
            for(const p of [k===0?A:B])concrete.quad(p(-1,-w),p(-1,w),p(top,w),p(top,-w),0x6a6d6c);
          }
        }
        const net=high || key==="salida" || key==="azul" || key==="recta interior" ||
          (pit && (u< -84 || u>206 || k%6!==3));
        if(net){
          const h=top+(pit?1.97:high?3.28:2.41);
          const lean=pit?-.29:key==="meta" || key==="roja" || key==="amarilla"?.49:-.45;
          side(mesh,top,h,0xffffff,0,[length*.31,0,end*.31,0,end*.31,1,length*.31,1]);
          side(metal,h-.036,h+.013,0x687278);
          side(metal,h+.47,h+.51,0x666d72,lean);
          side(metal,top+.17,top+.21,0x768088);
          kit.beam(A(top-.16),A(h),.081,0x667584);
          kit.beam(A(h),A(h+.49,lean),.076,0x68717d);
          if(k%11===5)kit.beam(A(h-.27),B(top+.12),.054,0x818b93);
        }
        length=end;
      }
    }
  }
  tyres.finish(scene,safetyMaterial(textures,false),"Neumáticos de protección",true,true,1300);
  concrete.finish(scene,safetyMaterial(textures,true),"Hormigón de las defensas",true,true,1300);
  metal.finish(scene,new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide}),"Acero galvanizado",false,true,989);
  mesh.finish(scene,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,map:catchFence(),transparent:true,
    opacity:.66,depthWrite:false}),"Redes de seguridad",false,false,445);
  for(const [key,batch] of signs){
    const map=paintTexture(1024,176,sponsor[key].draw);
    const mat=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,map});
    batch.finish(scene,mat,"Banda de pista · "+key,false,true,1050);
  }
}
