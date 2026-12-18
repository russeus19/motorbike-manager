import * as THREE from "three";
import { faces } from "../jerez/kit.js";
import { ease, mix } from "../common/course.js";
import { local } from "./axis.js";
import { waterMaterial } from "./sky.js";

// La balsa de la curva 13 mantiene la cota aunque suba el terreno del curvón.
// Borde interior medido sobre PNOA 2024. El muelle sobresale del talud.
const level=7.21;
const contour=[
  [-330.9,-103.53],[-319.26,-116.08],[-307.39,-125.99],[-294.74,-137.8],
  [-280.7,-146.43],[-267.63,-153.3],[-258.61,-155.07],[-250.26,-155.47],
  [-242.71,-151.82],[-239.15,-147.37],[-239.42,-141.06],[-242.26,-136.33],
  [-249.37,-129.13],[-260.49,-122.39],[-268.18,-117.79],[-276.48,-110.23],
  [-285.25,-96.52],[-290.3,-88.75],[-300.27,-78.07],[-302.74,-75.54],
  [-312.48,-71.52],[-321.27,-70.5],[-331.19,-72.18],[-337.29,-75.7],
  [-340.66,-81.25],[-340.54,-87.36],[-337.24,-94.85],
];
const curve=new THREE.CatmullRomCurve3(contour.map(([x,z])=>new THREE.Vector3(x,0,z)),true);
const rim=curve.getSpacedPoints(168).slice(0,-1).map(p=>new THREE.Vector2(p.x,p.z));
export function basin(u,v,y){
  if(u< -358 || u> -218 || v< -174 || v> -51)return y;
  let inside=false,best=Infinity;
  for(let i=0;i<rim.length;i+=3){
    const {x:a,y:b}=rim[i],{x:c,y:d}=rim[(i+3)%rim.length];
    if((b>v)!==(d>v) && u<a+(c-a)*(v-b)/(d-b))inside=!inside;
    best=Math.min(best,(a-u)**2+(b-v)**2);
  }
  if(inside)return level-.92;
  const r=Math.sqrt(best);
  const shore=level-.63+1.51*ease((r-1.45)/4.21);
  return mix(shore,y,ease((r-6.5)/10.3));
}

// Distancia a la orilla en metros para oscurecer el encuentro con el
// talud. Acotamos el cálculo al entorno de cada uno de los 168 segmentos.
function shoreTexture(){
  const w=256,h=192,data=new Uint8Array(w*h).fill(255),radius=15;
  for(let i=0;i<rim.length;i++){
    const a=rim[i],b=rim[(i+1)%rim.length];
    const x0=2*(a.x+354)-.5,z0=2*(a.y+160)-.5;
    const dx=2*(b.x-a.x),dz=2*(b.y-a.y),den=dx*dx+dz*dz;
    const l=Math.max(0,Math.floor(Math.min(x0,x0+dx))-radius*2);
    const r=Math.min(w,Math.ceil(Math.max(x0,x0+dx))+radius*2);
    const top=Math.max(0,Math.floor(Math.min(z0,z0+dz))-radius*2);
    const bottom=Math.min(h,Math.ceil(Math.max(z0,z0+dz))+radius*2);
    for(let z=top;z<bottom;z++)for(let x=l;x<r;x++){
      const u=x-x0,v=z-z0,t=Math.min(1,Math.max(0,(u*dx+v*dz)/den));
      const d=Math.sqrt((u-dx*t)**2+(v-dz*t)**2);
      data[z*w+x]=Math.min(data[z*w+x],Math.round(d*255/(2*radius)));
    }
  }
  const map=new THREE.DataTexture(data,w,h,THREE.RedFormat);
  map.needsUpdate=true;
  map.minFilter=map.magFilter=THREE.LinearFilter;
  return map;
}

export function reservoir(scene,kit,moisture,textures){
  const pos=[],indices=THREE.ShapeUtils.triangulateShape(rim,[]).flat();
  const banks=faces();
  const rings=rim.map(({x:u,y:v},i)=>{
    const [x,z]=local(u,v);
    pos.push(x,level,z);
    const tangent=rim[(i+1)%rim.length].clone().sub(rim[(i+rim.length-1)%rim.length]).normalize();
    const at=(d,h)=>[x+d*tangent.y,level+h,z-d*tangent.x];
    const outer=1.86*ease((-u-v-418)/22);
    return [at(-.63,-.6),at(-.43,.031),at(-.32,.066),at(-.18,.134),at(2.15+outer,.91),
      at(2.25+outer,1.032),at(4.65+outer,1.046),at(4.94+outer,1.03),at(6.42+outer,.52)];
  });
  const colors=[0x21342e,0xabb9a3,0x849790,0x293533,0x48524d,0xf56326,0xff7834,0xc2ab82];
  for(let i=0;i<rings.length;i++){
    const a=rings[i],b=rings[(i+1)%rings.length];
    const d=i*1.73,e=d+1.73;
    colors.forEach((c,j)=>banks.quad(a[j],a[j+1],b[j+1],b[j],c,[d,j,d,j+1,e,j+1,e,j]));
  }
  const slope=new THREE.MeshLambertMaterial({map:textures.mineral,vertexColors:true,side:THREE.DoubleSide});
  slope.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`
      float textureVariation=texture2D(map,vMapUv*vec2(.033,.15)).g-.49;
      float joint=1.-smoothstep(.0,.034,abs(fract(vMapUv.x*.22)-.5));
      diffuseColor.rgb*=1.+textureVariation*.57-joint*.24;
    `);
  };
  banks.finish(scene,slope,"Orillas de la balsa · C13",false,true);
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  const shore=shoreTexture();
  const pond=new THREE.Mesh(geo,waterMaterial(textures,moisture,shore));
  pond.material.addEventListener("dispose",()=>shore.dispose());
  pond.name="Balsa del curvón";scene.add(pond);
  const [x,z]=local(-295.4,-83.71);
  const {box,bar}=kit.frame([x,level,z],-.94);
  box(0,.35,.19,9.86,1.43,9.54,0x717069);
  box(0,.35,5.76,9.88,1.4,5.49,0x948e80);
  box(0,1.11,1.82,9.93,.16,13.43,0xb6b0a1);
  box(0,1.19,-3.65,9.91,.083,2.38,0xe9702b);
  for(const u of [-4.78,4.78]){
    for(let i=0;i<6;i++)box(u,1.71,-4.76+i*1.98,.089,1.1,.089,0x979b9d,false);
    for(const h of [1.71,2.25])bar([u,h,-4.79],[u,h,5.17],.068,0xc9cbc5);
  }
  for(const u of [-3.6,-2.97]){
    bar([u,-.28,-5.17],[u,1.83,-5.17],.071,0xdedbc8);
    bar([u,1.83,-5.17],[u,1.83,-4.39],.071,0xdedbc8);
    bar([u,1.83,-4.39],[u,1.23,-4.39],.071,0xdedbc8);
  }
  for(let i=0;i<5;i++)bar([-3.6,.17+i*.27,-5.17],[-2.97,.17+i*.27,-5.17],.046,0xacb5b7);
  box(2.93,1.26,-3.54,1.21,.047,1.41,0x535f64);
  for(let i=0;i<6;i++)box(2.43+i*.2,1.3,-3.54,.063,.029,1.38,0x858f92,false);
}
