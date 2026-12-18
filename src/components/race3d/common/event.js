import * as THREE from "three";
import { faces, randomFrom } from "../jerez/kit.js";
const bright=0xb3c2ca, white=0xe5e6e2;

export function marquees(scene,kit,heightAt,position){
  const fabric=faces(),rand=randomFrom(2301);
  function tent(u,v,w,d,h,yaw=0,peak=false){
    const pt=position(u,v,w,d);
    if(!pt)return;
    const [x,z]=pt,frame=kit.frame([x,heightAt(x,z),z],yaw);
    const {at,box,bar}=frame;
    const r=w/2,t=d/2;
    const roof=h+(peak?Math.min(3.35,.33*w):Math.min(4.26,d*.23));
    const J=peak?0:r;
    box(0,.15,0,w,.46,d,0x8c8278);
    for(const s of [-1,1]){
      const col=peak?white:s<0?0xcad3dc:0xf0f0eb;
      fabric.quad(at(-r,h,t*s),at(r,h,t*s),at(J,roof,0),at(-J,roof,0),col);
      fabric.quad(at(r*s,h,-t),at(r*s,h,t),at(J*s,roof,0),at(J*s,roof,0),0xd6dce2);
      box(0,h-.19,t*s,w,.41,.13,white,false);
      box(r*s,h-.17,0,.12,.43,d,white,false);
      if(!peak)box(r*s,.5*h,0,.14,h,d,0xc4c8ca,false);
    }
    const n=Math.ceil(w/4.28);
    for(let j=0;j<=n;j++){
      const a=-r+w*j/n;
      for(const s of [-1,1]){
        bar([a,-1.34,t*s],[a,h,t*s],.076,bright);
        if(!peak)bar([a,h,t*s],[a,roof,0],.066,bright);
        if(j && !peak){
          const q=a-w/(n*2);
          box(q,h*.5,t*s-.09*s,w/n-.05,h,.089,white,false);
          if(rand()>.36)box(q,h*.54,t*s,w/n-.382,h*.49,.13,0x35485b,false);
        }
      }
    }
  }
  function finish(){
    fabric.finish(scene,new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true}),"Carpas y hospitalidad",true,true,1430);
  }
  return {tent,finish,rand};
}

export function parking(kit,heightAt,local,bays){
  const rand=randomFrom(34),paint=[0xa64537,0x93989b,0xe5e4d8,0x434d5b,0x334651,0xb5b5b5];
  for(const [x,z,len,lines,yaw] of bays){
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
