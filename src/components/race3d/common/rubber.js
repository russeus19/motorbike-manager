import * as THREE from "three";
import { faces, randomFrom, paintTexture } from "../jerez/kit.js";
import { sample, mix } from "./course.js";

// Últimos metros antes de soltar el freno y de recoger la moto a la
// salida. La anchura, la deriva y la presión varían de una pasada a otra.
export function rubberLines(scene,course,W,map,halfWidth,braking,drive){
  const marks=faces(),rand=randomFrom(8024);
  const step=course.lengthM/course.n;
  function trace(at,side,duration,brake){
    const span=duration*(.24+.74*rand()**1.43);
    const anchor=at+(brake?-span:0)+(rand()-.5)*duration*.53;
    const start=Math.round(anchor/step)*step,n=Math.max(5,Math.round(span/step));
    const offset=(rand()+rand()-1)*(brake?1.77:1.04);
    const arc=brake?(rand()-.5)*.49:-side*(.29+rand()*1.41);
    const drift=(rand()-.5)*(brake?1.26:1.4);
    const width=(brake?.043:.069)*(.75+.68*rand());
    const load=(brake?.07:.105)+rand()**1.68*(brake?.146:.185);
    const phase=rand()*6.28, waviness=rand()*.07;
    function slice(i){
      const f=i/n,m=start+step*i;
      const pressure=Math.sin(f*Math.PI);
      const line=sample(course.line,m/course.lengthM);
      const r=halfWidth(m)-.24;
      const x=line+offset+arc*pressure+drift*f+waviness*Math.sin(phase+f*7.1);
      const centre=Math.max(-r,Math.min(r,x));
      const w=width*(.72+.35*pressure+.15*Math.sin(phase+f*19));
      const ink=load*pressure**.57*mix(.72,1.08,rand());
      return [W(m,centre-w,.007),W(m,centre+w,.007),new THREE.Color().setScalar(ink),m];
    }
    let a=slice(0);
    for(let i=1;i<=n;i++){
      const b=slice(i);
      marks.quad(a[0],a[1],b[1],b[0],[a[2],a[2],b[2],b[2]],[0,a[3],1,a[3],1,b[3],0,b[3]]);
      a=b;
    }
  }
  for(const entry of braking)for(let k=0;k<14;k++)trace(...entry,true);
  for(const entry of drive)for(let k=0;k<10;k++)trace(...entry,false);

  const mat=new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,transparent:true,
    vertexColors:true,depthWrite:false,color:0x101419,forceSinglePass:true});
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader
      .replace("#include <map_fragment>",`
        float a=texture2D(map,vMapUv*vec2(.055,.218)).r;
        float b=texture2D(map,vMapUv*vec2(.94,.024)).r;
        float edge=abs(vMapUv.x-.5)+.22*(a-.56);
        float coverage=1.-smoothstep(.15,.51,edge);
        diffuseColor.a*=vColor.r*coverage*clamp(2.-a-b,.24,1.4);
      `).replace("#include <color_fragment>","");
  };
  marks.finish(scene,mat,"Trazas de neumáticos",false,false,265);
}

export function rubber(scene,wear){
  const rand=randomFrom(202603);
  const map=paintTexture(256,512,c=>{
    for(let i=0;i<1950;i++){
      const x=rand()**2*254,y=rand()*525,len=rand()*88;
      c.strokeStyle="rgba(19,22,25,"+(.02+rand()*.19)+")";
      c.lineWidth=.2+rand()*1.75;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+len*.018,y+len);c.stroke();
    }
  });
  const mat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,map,transparent:true,
    depthWrite:false,opacity:.66,vertexColors:true});
  wear.finish(scene,mat,"Goma sobre la pintura",false,false,240);
}
