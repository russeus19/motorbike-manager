import * as THREE from "three";
import { paintTexture, randomFrom } from "../jerez/kit.js";
import { ORIGIN, local } from "./axis.js";
import { STANDS } from "./grandstands.js";

// Proyección de la fachada opuesta en el plano de las gradas. En pantalla
// sólo se lee una textura adicional por píxel de cristal. Las nubes, el
// ángulo del observador y la intensidad de la reflexión cambian en directo.
export function oppositeStands(course){
  const rand=randomFrom(8460);
  const texture=paintTexture(4096,160,(c,w,h)=>{
    c.translate(0,h);c.scale(w/1280,-h/50);
    c.translate(512-ORIGIN[0],1.7);
    function rect(x,y,width,height,color){
      c.fillStyle=color;c.fillRect(x,y,width,height);
    }
    function line(x,y,a,b,color,width){
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke();
    }
    const soil=u=>course.ground(...local(u,-42));
    // Suelo y masa vegetal tras los huecos de la tribuna.
    for(let i=-500;i<755;i+=2.5){
      const x=local(i,0)[0],y=soil(i);
      rect(x,-1.7,2.9,y+1.79,"#515939");
      if(i<-404 || i>613 || (i>-55 && i<18)){
        c.fillStyle=rand()<.4?"#222e25":"#374839";
        c.beginPath();c.arc(x,y+rand()*2.9,rand()*3+1.4,0,6.284);c.fill();
      }
    }
    for(const s of STANDS){
      if(s.xy[1]>0)continue;
      const [x,z]=local(...s.xy),y=course.ground(x,z)+s.h;
      const left=x-s.w/2,back=s.rows*(s.open?.362:s.permanent?.398:.402);
      const cap=y+back+(s.permanent?3.46:3.99);
      const sky=s.open?y+back:cap;
      const cover=s.open?"#1b385d":s.permanent?"#314543":"#28333d";
      rect(left,y-s.h,s.w,s.h,"#2c3034");rect(left,y,s.w,back,cover);
      rect(left,y-.36,s.w,.34,"#c0c1be");
      for(let j=0;j<s.w*back*1.72;j++){
        const color=["#a53123","#d8d1c0","#c1a68d","#18202c","#464b75"][j%5];
        rect(left+rand()*s.w,y+rand()*back,.47,.45,color);
      }
      if(!s.open){
        rect(left,y+back,s.w,cap-y-back,"#171f27");
        rect(left-.9,cap-.66,s.w+1.8,.84,s.permanent?"#03744c":"#dde2de");
        if(s.club)rect(left,cap,s.w,2.71,"#b5bac0");
      }
      for(let k=0;k<=s.bays*2;k++){
        const x=left+k*s.w/(s.bays*2);
        if(k%2===0)rect(x,y,k<s.bays*2?.91:.16,back,"#969fa7");
        rect(x,y-s.h,.18,sky-y+s.h,"#858c94");
        if(s.club && k%4!==1)rect(x,cap-3.68,s.w/(s.bays*2)-.14,3.54,"#e3e1d8");
      }
      if(s.permanent){
        rect(left,y-1.6,s.w,.61,"#0b6d44");
        for(let k=0;k<18;k++)rect(left+s.w*k/18,y-s.h,.42,s.h,"#dbe1db");
      }
    }
    for(const [a,b,n] of [[115,195,6],[643,723,5],[-445,-401,3]]){
      for(let i=0;i<n;i++){
        const u=a+(b-a)*(i+.2)/n,x=local(u,0)[0],y=soil(u);
        const top=y+10.4+rand()*6.51;
        line(x-.48,y,x,top,"#3a3530",.481);
        for(let k=0;k<21;k++){
          const dx=Math.cos(k*2.39)*(2.8+1.8*rand()),dy=-3.1+4*rand();
          c.beginPath();c.moveTo(x,top);
          c.quadraticCurveTo(x+.76*dx,top+2.7+dy*.39,x+dx,top+dy);
          c.quadraticCurveTo(x+.71*dx,top+1.78+dy*.42,x,top);
          c.fillStyle=k%2?"#223129":"#394626";c.fill();
        }
      }
    }
  });
  texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;
  texture.anisotropy=4;
  return {opposite:{value:texture},start:{value:new THREE.Vector2(ORIGIN[0]-512,ORIGIN[1]-42)}};
}
