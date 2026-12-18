import * as THREE from "three";
import { faces, paintTexture } from "../jerez/kit.js";
const black=0x141b20;

export function startBoard(scene,{at,box},clear,{faceX=0,clockZ=5.08,clockDrop=0}={}){
  // Cinco columnas de luces vistas desde la parrilla y tablero de tiempo.
  box(faceX,clear-.43,0,.61,1.17,3.98,black);
  const front=faces();
  for(let i=0;i<5;i++){
    const z=(i-2)*.781;
    box(faceX-.316,clear-.49,z,.14,1.23,.647,0x26323e,false);
    for(let j=0;j<2;j++){
      const l=z-.182,r=z+.182,b=clear-.885+.414*j,h=b+.353;
      front.quad(at(faceX-.461,b,l),at(faceX-.461,b,r),at(faceX-.461,h,r),at(faceX-.461,h,l),
        0xffffff,[i/5,0,(i+1)/5,0,(i+1)/5,.5,i/5,.5]);
      box(faceX-.471,clear-.533+.414*j,z,.234,.073,.416,black,false);
    }
  }
  const top=clear-clockDrop,edge=faceX-.271;
  const left=clockZ-1.86,right=clockZ+1.86;
  box(faceX,top-.46,clockZ,.51,1.012,3.94,black);
  front.quad(at(edge,top-.885,left),at(edge,top-.885,right),
    at(edge,top-.005,right),at(edge,top-.005,left),0xffffff,[0,.5,1,.5,1,1,0,1]);
  const lights=paintTexture(640,256,()=>{});
  const c=lights.image.getContext("2d");
  let previous=-1,lit=null;
  front.finish(scene,new THREE.MeshBasicMaterial({map:lights,side:THREE.DoubleSide}),"Reloj de salida");
  return ({raceSeconds=0,startLights=0})=>{
    const sec=Math.max(0,Math.floor(raceSeconds)),n=startLights||0;
    if(sec===previous && lit===n)return;
    previous=sec;lit=n;
    c.fillStyle="#101619";c.fillRect(0,0,640,256);
    c.textAlign="center";c.textBaseline="middle";
    c.font="bold 121px monospace";c.fillStyle="#ffcc70";
    const digits=n=>String(n).padStart(2,"0");
    c.fillText(digits(Math.floor(sec/60))+":"+digits(sec%60),320,72,616);
    for(let i=0;i<5;i++){
      const x=64+128*i;
      c.fillStyle=i<n?"#ff1709":"#4d1212";
      c.beginPath();c.arc(x,192,55,0,Math.PI*2);c.fill();
      if(i<n){
        c.fillStyle="#ffb28e";
        for(let u=-3;u<=3;u++)for(let v=-3;v<=3;v++){
          if(u*u+v*v<=11)c.fillRect(x+14*u-3,189+14*v,6,6);
        }
      }
    }
    lights.needsUpdate=true;
  };
}
