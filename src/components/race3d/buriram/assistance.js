import * as THREE from "three";
import { faces } from "../jerez/kit.js";
import { local } from "./axis.js";

// Vehículos estacionados fuera de las defensas. Cada zona comparte
// las instancias de la estructura y una sola malla para paneles y ruedas.
const glass=0x20323d,white=0xe6e9e9,tyre=0x18202a,rim=0x9ca7ad;
function vehicle({at,box,bar},hull,medical){
  const paint=medical?white:0xb93424;
  const stripe=medical?0x0d807d:0xf4ca38;
  const front=2.64,back=medical?-2.94:-2.57;
  const mid=(front+back)/2;
  box(mid,.57,0,front-back,.29,1.79,tyre);
  box(mid,.924,0,front-back-.05,.604,1.962,paint);
  box(mid,1.024,0,front-back,.184,1.98,stripe,false);
  box(1.19,1.276,0,2.88,.16,1.89,paint);
  box(.446,1.61,0,1.48,.61,1.868,glass);
  box(.733,1.964,0,2.14,.136,1.88,paint);
  // Capó y parabrisas inclinado.
  hull.quad(at(1.78,1.31,-.959),at(1.78,1.31,.959),
    at(1.195,1.939,.914),at(1.195,1.939,-.914),glass);
  box(front,.91,0,.086,.32,1.023,tyre,false);
  for(const z of [-1,1]){
    hull.quad(at(1.161,1.91,z*.93),at(1.742,1.344,z*.948),
      at(1.16,1.344,z*.944),at(.98,1.912,z*.93),glass);
    bar([1.779,1.33,z*.959],[1.195,1.93,z*.923],.083,paint);
    for(const x of [-.22,.291])box(x,1.62,z*.936,.075,.652,.086,paint,false);
    box(.94,1.45,z*1.022,.24,.14,.26,tyre,false);
    box(front,1,z*.727,.105,.203,.418,0xf6f5eb,false);
    box(back,.944,z*.762,.088,.352,.273,0xb1191d,false);
    box(.472,1.117,z*.986,.176,.057,.058,tyre,false);
    box(-1.51,1.28,z*.91,1.92,.17,.155,paint,false);
    for(const x of [-1.742,1.76]){
      const point=(i,r,l)=>{
        const t=i*Math.PI/6;
        return at(x+r*Math.cos(t),.414+r*Math.sin(t),z*l);
      };
      for(let i=0;i<12;i++){
        const side=(a,b,h,col)=>hull.quad(point(i,a,h),point(i+1,a,h),
          point(i+1,b,h),point(i,b,h),col);
        hull.quad(point(i,.407,.72),point(i,.407,1.024),point(i+1,.407,1.024),point(i+1,.407,.72),tyre);
        side(.407,.259,1.024,tyre);
        side(.259,.08,1.025,i%2?rim:0x788591);
        side(.08,0,1.026,tyre);
      }
    }
  }
  if(medical){
    box(-1.594,1.806,0,2.698,1.254,1.97,white);
    box(-1.916,2.453,0,1.19,.224,1.113,rim,false);
    for(const z of [-1,1]){
      box(-1.763,1.813,z*.994,1.84,.456,.027,glass,false);
      box(back,1.8,z*.471,.041,.694,.776,glass,false);
      box(-.541,1.82,z*.996,.115,.41,.026,stripe,false);
      box(-.541,1.82,z*.994,.41,.113,.025,stripe,false);
    }
    box(.43,2.117,0,.32,.187,1.12,0xff842a,false);
  }else{
    box(-1.534,1.243,0,1.83,.08,1.64,0x35404a,false);
    box(-.687,1.442,0,.46,.39,1.51,0xb5c4c6,false);
    box(.524,2.083,0,.27,.15,1.054,0xf1ad30,false);
  }
  for(const x of [front,back])box(x,.59,0,.14,.156,1.97,rim,false);
}

export function assistance(scene,kit,course,crew){
  const parts=faces();
  // Se conservan libres los caminos de salida y la calle central de servicio.
  const posts=[
    [734.43,896.37,-.344,1],[736.67,902.57,-.344,0],[741.15,914.97,-.344,1],
    [58.1,34.67,2.82,1],[69.8,53.42,-.01,0],[83.3,53.71,-.02,1],
    [538,70,1.4,1],[533.68,70,1.46,0],[321.12,286.54,-.17,0],[331,285.9,-.15,1],
  ];
  for(const [u,v,yaw,medical] of posts){
    const [x,z]=local(u,v);
    const y=course.ground(x,z)+(u>700?.029:-.172);
    const f=kit.frame([x,y,z],yaw);
    vehicle(f,parts,medical);
    if(!medical){
      crew.add(...f.at(1.1,0,1.79),yaw,0xf57828,true);
      crew.add(...f.at(-.24,0,1.9),yaw+Math.PI,0xf48a21,true);
    }
  }
  parts.finish(scene,new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,
    shininess:23,specular:0x262b30}),"Vehículos de asistencia",true,true,410);
}
