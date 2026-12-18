import * as THREE from "three";
import { faces } from "../jerez/kit.js";
import { local } from "./axis.js";

// La coronación mira hacia la pista. Los tubos rojos continúan sin
// interrupción por detrás del mirador hasta abrirse sobre el escenario.
export const TOWER={x:-10,z:-353,height:76.5};
export function observationTower(scene,kit,heightAt,reduced){
  const [x,z]=local(TOWER.x,TOWER.z);
  const {at,box,bar}=kit.frame([x,heightAt(x,z),z],-Math.PI/2+.065);
  const white=0xe7e5d9,steel=0xa7acac,dark=0x343d49,red=0xc50d29;
  const spiral=faces(),roof=faces();
  // Ascensor, arriostramiento y dos rampas helicoidales entrelazadas.
  box(0,34.8,0,3.8,70.6,3.91,0x899190);
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      box(s*3.94,35,t*3.72,.34,70.8,.34,white);
      box(s*2.15,35,t*2.2,.23,70.7,.23,white,false);
      bar([s*6.48,-1,t*5.25],[s*3.94,14.18,t*3.72],.37,white,true);
    }
    for(let i=0;i<11;i++){
      const lo=i*6.34,hi=lo+6.34;
      box(0,hi,3.72*s,8.05,.18,.21,white,false);
      box(3.94*s,hi,0,.2,.18,7.63,white,false);
      for(const end of [-1,1]){
        bar([-end*3.94,lo,s*3.72],[end*3.94,hi,s*3.72],.138,white);
        bar([s*3.94,lo,-end*3.72],[s*3.94,hi,end*3.72],.138,white);
      }
    }
    const n=reduced?176:419;
    for(let i=0;i<n;i++){
      const point=(k,r,dy=0)=>at(s*r*Math.cos(k*11*2*Math.PI/n),k*69.76/n+dy,s*r*Math.sin(k*11*2*Math.PI/n));
      const d=-69.76/n;
      spiral.quad(point(i,2.4),point(i,3.58),point(i+1,3.58,d),point(i+1,2.4,d),0xc9cdca);
      spiral.quad(point(i,3.58),point(i,3.58,.79),point(i+1,3.58,.79),point(i+1,3.58),white);
      spiral.quad(point(i,3.6,.97),point(i,3.6,1.055),point(i+1,3.6,1.055),point(i+1,3.6,.97),steel);
    }
  }
  // Mirador con voladizo de borde curvo, suelo de vidrio y antepecho.
  box(0,69.77,2.7,12.41,.84,13.43,white);
  box(0,70.51,0,5.25,2.27,5.49,dark);
  for(const side of [-1,1]){
    bar([side*3.94,61.93,3.72],[side*5.86,69.54,10.06],.34,white,true);
    bar([side*3.94,63.64,-3.72],[side*6.91,69.53,-3.99],.3,white,true);
    box(side*6.54,72.12,-3.42,.19,7.52,.19,white);
  }
  for(let i=0;i<24;i++){
    const P=(k,h)=>{const a=Math.PI*k/24;return at(7.06*Math.cos(a),h,9.26+3.29*Math.sin(a));};
    roof.quad(P(i,69.48),P(i+1,69.48),P(i+1,70.2),P(i,70.2),white);
    roof.quad(P(i,70.2),P(i+1,70.2),P(i+1,71.49),P(i,71.49),0x526a76);
    roof.quad(P(i,70.18),P(i+1,70.18),at(0,70.18,7),at(0,70.18,7),0x67818b);
    kit.beam(P(i,71.52),P(i+1,71.52),.088,white);
    if(i%2===0)kit.beam(P(i,69.8),P(i,71.52),.079,steel);
  }
  // Una única malla indexada para la cortina y el emparrillado superior.
  const positions=[],indices=[],normals=[];
  const sides=reduced?5:8;
  function tube(path,r){
    const first=positions.length/3;
    const points=path.map(p=>new THREE.Vector3(...at(...p)));
    for(let i=0;i<points.length;i++){
      const dir=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize();
      const a=new THREE.Vector3(0,0,1).cross(dir).normalize();
      const b=dir.clone().cross(a).normalize();
      for(let j=0;j<sides;j++){
        const angle=j*2*Math.PI/sides;
        const n=a.clone().multiplyScalar(Math.cos(angle)).addScaledVector(b,Math.sin(angle));
        positions.push(...points[i].clone().addScaledVector(n,r).toArray());normals.push(...n.toArray());
        if(i===0)continue;
        const u=first+(i-1)*sides+j,v=first+(i-1)*sides+(j+1)%sides;
        indices.push(u,v,u+sides,u+sides,v,v+sides);
      }
    }
  }
  for(let i=0;i<18;i++){
    const p=(i/17-.5)*13.81;
    const path=[[p*2.69,18.74,-52],[p*2.14,18.2,-37],[p*1.36,17.72,-21],[p,17.72,-13]];
    for(let j=1;j<=9;j++){
      const a=j*Math.PI/18;path.push([p,25.72-8*Math.cos(a),-13+8*Math.sin(a)]);
    }
    path.push([p,74,-5]);
    for(let j=1;j<=7;j++){
      const a=j*Math.PI/14;path.push([p,74+2.35*Math.sin(a),-2.65-2.35*Math.cos(a)]);
    }
    path.push([p,76.35,9.17],[p,76.35,12.46-.023*p*p]);
    tube(path,.147);
  }
  for(let i=0;i<8;i++){
    const y=26+6.86*i;
    box(0,y,-5,14,.118,.181,red,false);
    for(const s of [-1,1])bar([s*3.94,y,-3.72],[s*6.9,y,-5],.15,white);
  }
  for(let j=0;j<=4;j++)box(0,76.17,-2+j*3.41,13.94,.19,.139,red,false);
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute("normal",new THREE.Float32BufferAttribute(normals,3));g.setIndex(indices);g.computeBoundingBox();
  const mesh=new THREE.Mesh(g,new THREE.MeshPhongMaterial({color:0xe60d29,specular:0x471319,shininess:35}));
  mesh.name="Torre de Austin · Cortina tubular";
  mesh.userData.sector={box:g.boundingBox,range:1780};mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
  const mat=new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide});
  spiral.finish(scene,mat,"Torre de Austin · Doble hélice",false,true,880);
  roof.finish(scene,mat,"Torre de Austin · Mirador",true,true,1780);
  // Solo el frente del escenario que asoma por detrás de la valla.
  box(0,7.82,-37,37.4,17.5,16.9,0x343d47);
  box(0,17.76,-38.7,42.28,.6,19.5,0xdee0de);
  for(const s of [-1,1])for(const v of [-27.1,-48.9]){
    box(19.77*s,8.65,v,.51,18.31,.51,white);
    bar([19.77*s,7.51,v],[15*s,17.73,v],.33,white);
  }
}
