import { teams } from "../jerez/facades.js";
import { randomFrom } from "../jerez/kit.js";
import { boardCopy } from "./lettering.js";

const zinc=0xbfc6c9,steel=0x5d6a77,light=0xe6e5df,dark=0x1c2834;

export function pitWall(course,{box,at,bar},crew,sign,{start,step,count,entry,exit,boardZ=8.6}){
  const LENGTH=course.lengthM;
  const rand=randomFrom(570);
  for(let i=0;i<count;i++){
    const u=start+i*step,y=course.height(u/LENGTH),c=teams[i%teams.length];
    box(u,y+.19,10.151,6.32,.42,2.1,steel);
    box(u,y+.951,10.083,5.55,1.19,2.05,c);
    box(u,y+1.47,10,5.88,.18,2.36,zinc);
    box(u,y+2.94,10.04,6.08,.24,2.84,light);
    box(u,y+2.78,10.04,5.98,.253,2.76,c,false);
    for(const s of [-1,1]){
      const x=u+2.68*s;
      for(const z of [8.98,11.02])box(x,y+2.09,z,.081,1.72,.085,zinc,false);
      bar([x,y+1.38,11.02],[x,y+2.69,8.98],.054,zinc);
      box(x,y+3.46,10.54,.034,.95+rand()*.5,.034,dark,false);
    }
    for(let j=0;j<5;j++){
      const x=u+(j-2)*.94;
      box(x,y+1.82,9.09,.859,.631,.169,dark,false);
      box(x,y+1.83,9.193,.749,.538,.046,0x405169,false);
      if(j%2===0)crew.add(...at(x,y+.37,10.68),Math.PI,c);
    }
    const number=String(i+1).padStart(2,"0");
    box(u+3.96,y+1.71,boardZ+.09,1.33,1.38,.113,dark,false);
    sign(at(u+4.57,y+1.11,boardZ),at(u+3.34,y+1.11,boardZ),1.25,
      "Pizarra "+number,boardCopy("#11161e",i%3?"#ffe947":"#ff5135",number,"900","PIT","monospace"),128,128);
  }
  for(const x of [entry,exit]){
    const y=course.height(x/LENGTH);
    box(x,y+1.22,10.24,.103,2.51,.1,zinc);
    box(x,y+2.06,10.24,.14,.768,.497,dark);
    box(x-.079,y+2.18,10.24,.096,.205,.211,0x32e36c,false);
  }
}
