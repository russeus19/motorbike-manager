import { randomFrom } from "../jerez/kit.js";
import { local, LENGTH } from "./axis.js";
import { margin } from "./course.js";
import { shoulder } from "./runoff.js";

import { palmsAt, tufts } from "../common/plants.js";

export function grove(scene,cover,course,heightAt,shadows){
  const rand=randomFrom(30452),palms=[];
  function plant(u,v,h,species){
    const [x,z]=local(u,v),p=course.nearest(x,z);
    if(p && p.d<margin(p.f*LENGTH,Math.sign(p.off))+4+h*.38)return;
    const y=heightAt(x,z,p);
    if(species===5){
      palms.push([x,y,z,h]);
      shadows.paint(x,z,.17*h,.184*h,.75);
      shadows.paint(x+.618*h,z+.59*h,.39*h,.36*h,.43);
    }else{
      const k=species??(rand()<.17?3:rand()<.18?2:1);
      const tone=[0x254532,0x314e31,0x455b2b,0x47632c,0x1d4832,0x556630,0x53632a];
      cover.add(x,z,h*(k===2?.37:1),k,tone[Math.floor(rand()*tone.length)]);
    }
  }
  const belts=[
    // Arboleda junto al kartódromo, urbanización, avenida y lindes del club.
    [-627,-173,-659,236,48,141],[-641,208,-192,420,48,184],
    [-256,431,259,508,34,162],[224,527,695,561,52,191],
    [670,513,923,309,42,135],[947,312,987,-139,62,148],
    [847,-232,-642,-239,43,354],[-593,-75,-453,-71,24,51],
    [-608,215,-373,278,12,56],[50,392,406,483,12,47],
    [567,446,766,329,15,113],[891,147,868,-39,16,59],
    [598,-81,774,-62,19,43],[-454,-186,-32,-184,7,32],
  ];
  for(const [x,z,u,v,width,n] of belts)for(let k=0;k<n;k++){
    const t=rand();
    plant(x+(u-x)*t+(rand()-.5)*width*2,z+(v-z)*t+(rand()-.5)*width*2,4.2+rand()*12.6);
  }
  for(const [x,z,u,v,n] of [[115,-31,195,-30,6],[643,-31,723,-28,5],
    [708,293,504,387,17],[493,393,296,442,16],[268,419,137,414,9],
    [-62,351,-257,272,10],[-373,228,-521,166,10],[-555,150,-551,-10,11],
    [-449,-31,-401,-37,3],[-211,-82,-36,-80,6],[-204,146,-92,188,7],
    [-72,145,-31,167,4],[630,130,662,91,5],[230,47,418,37,8]]){
    for(let i=0;i<n;i++){
      const t=(i+rand()*.44)/n;
      plant(x+t*(u-x),z+t*(v-z),10.4+rand()*6.51,5);
    }
  }
  for(let i=0;i<734;i++){
    const a=rand()*6.28,d=805+rand()*679;
    plant(121+Math.sin(a)*d,164+Math.cos(a)*d*.83,7+rand()*13);
  }
  palmsAt(scene,palms,rand,"Palmeras de Goiânia");
  tufts(scene,course,LENGTH,(d,s)=>s===1 && (d>2896 || d<313)?{gravel:1}:shoulder(d,s));
}
