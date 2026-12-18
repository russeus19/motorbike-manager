import { banners as makeFlags } from "../common/crowd.js";

export function banners(scene,moisture){
  return makeFlags(scene,moisture,(c,i)=>{
    c.fillStyle="#c1151b";
    for(let k=0;k<(i?4:2);k++)c.fillRect(0,i?29+k*57:k*192,512,i?29:64);
    if(i){
      c.fillStyle="#173f88";c.fillRect(0,0,94,256);
      c.fillStyle="#ffc946";c.fillRect(84,0,12,256);
      for(let k=0;k<8;k++)c.fillRect(58,8+k*32,12,11);
    }
  });
}
