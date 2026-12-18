import * as THREE from "three";
import { faces, paintTexture } from "../jerez/kit.js";
import { local, ORIGIN } from "./axis.js";
import { margin } from "./course.js";
import { boardCopy } from "./graphics.js";

// Calles interiores, plataformas técnicas y el atajo que enlaza los dos
// sectores. El eje de competición sigue cerrado sobre las doce curvas.
export function serviceRoads(scene,course,textures){
  const tarmac=faces(),chalk=faces(),slope=faces();
  function path(points,width,color,lines=false){
    const road=new THREE.CatmullRomCurve3(points.map(([u,v])=>{
      const [x,z]=local(u,v);
      return new THREE.Vector3(x,course.ground(x,z),z);
    }));
    const n=Math.ceil(road.getLength()/2.9);
    const frames=Array.from({length:n+1},(_,i)=>{
      const p=road.getPointAt(i/n),t=road.getTangentAt(i/n);
      return (off,h)=>[p.x-t.z*off,p.y+h,p.z+t.x*off];
    });
    for(let i=0;i<n;i++){
      const a=frames[i],b=frames[i+1],w=width*.5;
      tarmac.quad(a(-w,0),a(w,0),b(w,0),b(-w,0),color);
      if(lines)for(const s of [-1,1]){
        chalk.quad(a(s*(w-.2),.019),a(s*(w-.38),.019),b(s*(w-.38),.019),b(s*(w-.2),.019),0xe2dfd4);
      }
    }
  }
  // Ramales de la variante corta. Atraviesan la escapatoria hasta el
  // borde de la defensa desmontable y conservan la rasante del asfalto.
  function spur(from,to){
    const point=(t,k,h)=>{
      const f=t*t*(3-2*t);
      const m=from+(to-from)*t+k;
      const w=margin(m,1);
      const off=9.7+(w-9.7)*(.34*t+.66*f);
      const p=course.world(m,off);
      p[1]=course.surface(m/course.lengthM,off)+h;
      return p;
    };
    for(let j=0;j<52;j++){
      const a=j/52,b=(j+1)/52;
      // Se ensancha el comienzo para distinguir el punto de unión.
      const k=5+3*(1-a)**6,l=5+3*(1-b)**6;
      tarmac.quad(point(a,-k,.021),point(a,k,.021),point(b,l,.021),point(b,-l,.021),0x6a7074);
      for(const s of [-1,1])chalk.quad(point(a,s*(k-.24),.036),point(a,s*(k-.39),.036),
        point(b,s*(l-.39),.036),point(b,s*(l-.24),.036),0xd2d4d0);
    }
  }
  spur(2245,2293);
  spur(2369,2350);
  // Ronda interior alrededor de la horquilla. La plataforma de apoyo es
  // rectangular, con entradas a ambos lados y plazas pintadas.
  path([[600,450],[650,616],[691,757],[727,851],[747,914],[762,961],[753,973],
    [744,969],[728,924],[704,845],[671,742],[635,622],[593,485]],4.86,0x737875);
  path([[734,877],[735,889],[746,923],[754,936]],14.4,0x818584);
  for(let k=0;k<8;k++){
    const [x,z]=local(735+k*1.12,891+k*3.1),y=course.ground(x,z)+.113;
    const at=(u,v)=>[x-u*.945+v*.328,y,z+u*.328+v*.945];
    chalk.quad(at(-.8,0),at(5.28,0),at(5.28,.136),at(-.8,.136),0xe5e5d7);
  }
  path([[398,32],[432,40],[481,47],[520,44],[539,35],[546,48],[551,97],
    [560,156],[569,194],[574,234],[576,302],[585,411],[600,450]],4.95,0x787e77);
  path([[401,46],[423,41],[448,45],[471,52],[495,59],[522,75],[556,124]],4.7,0x757b73);
  path([[36,46],[58,55],[82,94],[111,159],[137,227],[167,269],[206,296],[255,298],[320,294],[362,309]],4.86,0x7d817a);
  path([[81,92],[89,74],[95,54],[114,39],[141,28],[303,33],[398,32]],5.06,0x6b706c);
  path([[28,48],[43,46],[77,47],[98,49],[117,42]],5.9,0x757c79);
  path([[28,48],[18,43],[10,34],[10,26],[18,24],[41,22],[102,23],[141,28]],4.49,0x7d8681);
  // El acceso norte se mantiene fuera de la grava hasta el extremo
  // de la tribuna Chang.
  const north=[];
  for(let d=285;d<=490;d+=5){
    const [x,,z]=course.world(d,-margin(d,-1)-7);
    north.push([x-ORIGIN[0],z-ORIGIN[1]]);
  }
  path(north,4.27,0x88857d);
  const surface=new THREE.MeshLambertMaterial({map:textures.mineral,vertexColors:true,
    side:THREE.DoubleSide,color:new THREE.Color().setScalar(1.84)});
  tarmac.finish(scene,surface,"Viales de servicio",false,true,1350);
  chalk.finish(scene,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),
    "Señalización de los enlaces",false,true,840);
  // Rótulo de la orilla, en talud y visible de frente desde el edificio de boxes.
  const at=(x,z,h)=>{
    const [u,v]=local(x,z);
    const k=course.nearest(u,v);
    return [u,(k?course.height(k.f):0)+h,v];
  };
  const lower=x=>at(x,209.6,-.28),upper=x=>at(x,219,2.52);
  const upperBack=x=>at(x,222.3,-.67);
  const end=397,begin=263;
  const logo=paintTexture(2048,160,boardCopy("#26323e","#f4f4f2","Chang  INTERNATIONAL CIRCUIT","italic 900"));
  slope.quad(lower(end),lower(begin),upper(begin),upper(end),0xffffff,[0,0,1,0,1,1,0,1]);
  slope.finish(scene,new THREE.MeshLambertMaterial({side:THREE.DoubleSide,map:logo}),"Letras del talud de Chang",false,true);
  const back=faces();
  back.quad(upper(end),upper(begin),upperBack(begin),upperBack(end),0x44503c);
  for(const x of [begin,end])back.quad(lower(x),upper(x),upperBack(x),at(x,219,-.42),0x5b6254);
  back.finish(scene,new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true}),"Trasera del talud",true,true);
}
