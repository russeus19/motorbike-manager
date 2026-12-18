import * as THREE from "three";
import { faces, paintTexture } from "../jerez/kit.js";
const steel=0x5b6573, bright=0xb3c2ca, dark=0x18202d;

export function timing(scene,kit,course,{devices,title,subtitle,city,flag}){
  const screens=faces();
  // Los paneles leen la misma clasificación que el juego. Solo se vuelve
  // a cargar su atlas cuando cambia uno de los cinco primeros dorsales.
  const texture=paintTexture(512,288,()=>{}),c=texture.image.getContext("2d");
  let previous="";
  for(const [m,s,dist,w] of devices){
    const [x,,z]=course.world(m,s*dist);
    const yaw=course.tangent(m/course.lengthM)+(s>0?Math.PI-.77:.77);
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
  return (rows=[])=>{
    const lead=rows.filter(r=>r.status!=="crashed").sort((a,b)=>b.progress-a.progress).slice(0,5);
    const id=lead.map(r=>r.id).join("-");
    if(id===previous)return;
    previous=id;
    c.fillStyle="#101520";c.fillRect(0,0,512,288);
    c.fillStyle="#23354f";c.fillRect(0,0,512,54);
    c.textAlign="left";c.textBaseline="middle";c.font="italic bold 30px Arial";
    c.fillStyle="#fff";c.fillText(city,19,28);
    c.save();c.translate(429,9);flag(c,62,37);c.restore();
    if(lead.length<2){
      c.fillStyle="#fff";c.font="italic bold 45px Arial";c.fillText(title,26,143,462);
      c.fillText(subtitle,26,202,460);c.fillStyle="#ef3652";c.fillRect(26,242,73,9);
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
