import * as THREE from "three";
import { randomFrom, faces } from "../jerez/kit.js";
import { flora } from "../jerez/flora.js";
import { palmsAt, tufts } from "../common/plants.js";
import { LENGTH, local } from "./axis.js";
import { shoulder } from "./runoff.js";
import { STANDS } from "./grandstands.js";
import { orchards } from "./soil.js";

function inside(x,z,boundary){
  let ok=false;
  boundary.forEach(([a,b],i)=>{
    const [u,v]=boundary[(i+1)%boundary.length];
    if((b>z)!==(v>z) && (x-a)<(u-a)*(z-b)/(v-b))ok=!ok;
  });
  return ok;
}

// Letras de seto recortado sobre una cama de árido blanco. Siguen el
// desnivel de la isleta entre la recta y la bajada de C11.
const letters={
  C:["401001051646"],i:["1216","1010"],r:["0206","031242"],c:["421203051646"],
  u:["020516364542","4246"],t:["10152636","0232"],
  I:["0040","2026","0646"],R:["06003041423303","2346"],A:["060210304246","0343"],
  D:["06003041453606"],O:["103041453616050110"],T:["0040","2026"],M:["0600234046"],
};
function topiary(scene,kit,heightAt,shadows,cover){
  const bed=faces(),rand=randomFrom(654);
  function point(x,z,h=0){
    const [u,v]=local(x,z);
    return [u,heightAt(u,v)+h,v];
  }
  for(let i=0;i<136;i+=2){
    for(let j=-98;j< -84;j+=2){
      bed.quad(point(i,j,.132),point(i,j+2,.132),point(i+2,j+2,.132),point(i+2,j,.132),0xe5e2cd);
    }
  }
  const tagline="Circuit RICARDO TORMO";
  let u=3;
  for(const name of tagline){
    const width=name===" "?4.6:name==="i"?2.95:name==="t"?5.4:6.64;
    for(const stroke of letters[name]||[]){
      const points=stroke.match(/../g).map(([x,z])=>[u+1.116*x,-94.5+z*1.14]);
      for(let j=1;j<points.length;j++){
        const [x,z]=points[j-1],[a,b]=points[j];
        const n=Math.max(1,Math.ceil(Math.hypot(a-x,b-z)/.64));
        for(let i=0;i<=n;i++){
          const [X,Y,Z]=point(x+(a-x)*i/n,z+(b-z)*i/n,.39);
          if(i%3===0)kit.make(X,Y,Z,1.08,.96,1.08,0x35411d,rand()*.29,false);
          cover.add(X,Z,.61+rand()*.19,2,rand()<.52?0x304124:0x394525);
          shadows.paint(X,Z,.91,1,.59);
        }
      }
    }
    u+=width;
  }
  bed.finish(scene,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),
    "Isleta del Circuit Ricardo Tormo",false,true,1098);
}
export function plant(scene,course,kit,heightAt,shadows,textures){
  const cover=flora(scene,heightAt,shadows,textures.mineral);
  const rand=randomFrom(63412),palms=[];
  const grove=[0x4e5828,0x445431,0x354723,0x556739,0x626337,0x304629,0x475332];
  function tree(u,v,h,species,tone){
    const [x,z]=local(u,v),p=course.nearest(x,z);
    if(u< -240 || v< -380 || u>370){
      // No colocar los pinos del talud en los peldaños de una tribuna.
      if(STANDS.some(s=>{
        if(Math.abs(s.x-u)>91 || Math.abs(s.z-v)>91)return false;
        const c=Math.cos(s.yaw),r=Math.sin(s.yaw),a=u-s.x,b=v-s.z;
        const x=a*c+b*r,d=a*r-b*c;
        return Math.abs(x)<s.w*.5+4.4 && d> -4.4 && d<s.rows*.74+20;
      }))return;
    }
    if(p && p.d<Math.min(33,14+h*.71))return;
    if(species===5){
      palms.push([x,heightAt(x,z),z,h]);
      shadows.paint(x,z,h*.29,h*.31,.64);
      shadows.paint(x+h*.89,z-h*1.18,h*.37,h*.32,.64);
      return;
    }
    cover.add(x,z,h,species,tone??grove[Math.floor(rand()*grove.length)]);
  }
  // Las hileras giran entre parcelas como en la ortofoto. Respetar
  // los pasillos transversales que utilizan los vehículos de asistencia.
  orchards.forEach((p,k)=>{
    const xs=p.map(a=>a[0]),zs=p.map(a=>a[1]);
    const a=[-.31,-.158,-.16,.175,.038,.007][k],l=Math.min(...xs)+.85;
    for(let x=l;x<Math.max(...xs);x+=4.97){
      for(let z=Math.min(...zs)-60+a*(x-l);z<Math.max(...zs);z+=5.84){
        if(!inside(x,z,p) || rand()<.067)continue;
        tree(x+rand()*.4,z+rand()*.4,1.5+1.23*rand(),1);
      }
    }
  });
  for(const [x,z,h] of [[-224,-92,7],[-214,-76,9],[-218,-87,6],[-289,-50,5],
    [-222,-168,9],[-227,-169,8],[-82,-31,5],[-69,-26,6],[-182,-53,8],[-98,-58,7],
    [-80,-52,6],[-40,-51,6],[389,33,7],[406,47,5],[453,35,6],[421,34,8]]){
    tree(x,z,h,0);
  }
  for(const [a,b,c,d,n] of [[-103,30,-98,61,6],[-69,30,-66,64,5],
    [-96,-47,-30,-44,8],[6,-34,57,-29,5],[215,-40,215,-67,4],[423,41,476,38,7],
    [-184,67,-83,67,7],[-145,173,375,173,19],[293,-202,337,-244,5]]){
    for(let i=0;i<n;i++)tree(a+(c-a)*i/n,b+(d-b)*i/n,5.6+rand()*3.37,5);
  }
  for(const [a,b,c,d,n,w] of [[-529,51,-401,-256,260,32],[-388,-278,-114,-495,318,64],
    [-124,-540,475,-531,221,41],[519,-531,652,-521,47,18],
    [-496,55,-207,196,160,40],[-176,248,434,242,141,16],
    [638,96,382,194,81,18],[-751,91,-535,-467,397,103],
    [-578,-482,232,-807,532,152],[-690,205,-41,588,414,168],
    [-921,-88,-778,-736,311,216],[33,-822,638,-711,473,228],
    [491,286,781,397,201,110],[1018,-451,976,487,140,111]]){
    for(let i=0;i<n;i++){
      const t=rand();
      const u=a+t*(c-a)+(rand()-.5)*w,v=b+t*(d-b)+(rand()-.5)*w;
      const shrub=rand()<.37;
      tree(u,v,shrub?.8+rand()*1.97:3.71+7.82*rand(),shrub?2:rand()<.72?0:1);
    }
  }
  topiary(scene,kit,heightAt,shadows,cover);
  cover.finish();
  palmsAt(scene,palms,rand,"Palmeras del paddock · Cheste");
  tufts(scene,course,LENGTH,(d,s)=>{
    if(s>0 && (d>3671 || d<454))return {gravel:1};
    const {limit,end,gravel}=shoulder(d,s);
    return {w:limit,end,gravel};
  });
}
