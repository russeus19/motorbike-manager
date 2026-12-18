import * as THREE from "three";
import { faces } from "../jerez/kit.js";
import { local } from "./axis.js";
import { karting } from "./districts.js";
import { margin } from "./course.js";
import { serviceRoutes } from "./landscape.js";

export function serviceRoads(scene,course,textures){
  const tarmac=faces(),chalk=faces(),verge=faces();
  function path(points,width,color,lines=false,closed=false){
    const road=new THREE.CatmullRomCurve3(points.map(([u,v])=>{
      const [x,z]=local(u,v);
      return new THREE.Vector3(x,0,z);
    }),closed);
    const n=Math.ceil(road.getLength()/2.9);
    const frames=Array.from({length:n+1},(_,i)=>{
      const p=road.getPointAt(i/n),t=road.getTangentAt(i/n);
      return (off,h)=>{
        const x=p.x-t.z*off,z=p.z+t.x*off;
        return [x,course.ground(x,z)+h,z];
      };
    });
    for(let i=0;i<n;i++){
      const a=frames[i],b=frames[i+1],w=width*.5;
      tarmac.quad(a(-w,0),a(w,0),b(w,0),b(-w,0),color);
      for(const s of [-1,1]){
        if(lines)chalk.quad(a(s*(w-.2),.019),a(s*(w-.36),.019),b(s*(w-.36),.019),b(s*(w-.2),.019),0xe2dfd4);
        verge.quad(a(s*w,-.016),a(s*(w+.52),-.09),b(s*(w+.52),-.09),b(s*w,-.016),closed?(i%2?0x9b3632:0xc2b7a2):0xa66c46);
      }
    }
  }
  // Ramal de la variante de automóviles. El acceso se cierra con defensas
  // móviles durante el GP. El tramo entre la grava y el muro está en ribbon.js.
  path([[89,334],[70,331],[50,324],[22,313],[1,304]],13.5,0x646269,true);
  // Kartódromo y explanada de prácticas al otro lado de la pasarela.
  karting.forEach((p,i)=>path(p,6.35,0x5b5757,true,i===0));
  for(const [i,points] of serviceRoutes.entries()){
    if(i===4 || i===6 || i>=1 && i<=3)continue;
    path(points,i===0?8.8:i<4?11.2:4.39,i<4?0x54565a:0x716864,i<4);
  }
  // La vía de asistencia sigue el trazado por dentro de C4 y C5.
  for(const [a,b,s] of [[455,961,1],[1089,1740,1],[1833,2163,-1],[2736,2939,1]]){
    const points=[];
    for(let m=a;m<=b;m+=9.1){
      const [x,,z]=course.world(m,(margin(m,s)+7.1)*s);
      const [u,v]=local(0,0),scale=local(1,0)[0]-u;
      points.push([(x-u)/scale,(z-v)/scale]);
    }
    path(points,4.2,0x716462);
  }
  const mat=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true,
    map:textures.mineral});
  tarmac.finish(scene,mat,"Viales de servicio y kartódromo",false,true,1660);
  verge.finish(scene,mat,"Orillas de tierra roja",false,true,1000);
  chalk.finish(scene,new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true}),"Bordes de servicio",false,true,720);
}
