import * as THREE from "three";
import { ease, mix, wrap } from "../common/course.js";
import { paintMaterial } from "../jerez/trackMaterials.js";
import { halfWidth, margin, LENGTH } from "./course.js";

export const orange=0xff6419, white=0xf5f2e7, mint=0x22a78c;
const kerbs=[
  [-1,490,560,2.1], [1,555,696,1.96],[1,772,855,1.83],[-1,879,941,2.16],
  [1,955,1012,1.72],[-1,1043,1101,1.96],[1,1108,1172,1.87],
  [1,1226,1276,1.94],[-1,1297,1356,2.05],[1,1381,1448,1.91],
  [-1,1466,1517,1.72],[1,1547,1634,1.85],[-1,1682,1748,2.16],
  [1,1757,1982,1.84],[-1,1996,2089,2.12],[1,2096,2191,1.83],
  [-1,2241,2326,2.01],[1,2350,2418,1.76],[-1,2445,2499,1.97],
  [1,2547,2608,1.99],[-1,2610,2668,1.89],[1,2695,2752,2.22],
  [-1,2788,2892,2.1],[-1,2930,3005,1.83],[1,3035,3080,2.07],
  [-1,3103,3222,1.9],[1,3397,3537,1.98],[-1,3562,3623,2.18],[1,3628,3704,1.89],
];
// Inicio, final, distancia máxima al borde, intervalo de las bandas y sesgo.
// El abanico se ensancha en la frenada y acaba en cuña antes del enlace.
export const fans=[
  {corner:1,s:1,a:489,b:759,w:23.2,period:33,shift:-9.8,start:555,end:698},
  {corner:2,s:1,a:832,b:1000,w:18.4,period:24,shift:-8,start:883,end:968},
  {corner:6,s:1,a:1651,b:1879,w:16.5,period:27,shift:-8.4,start:1732,end:1839},
  {corner:11,s:-1,a:2549,b:2746,w:16,period:24.8,shift:-8.7,start:2594,end:2669},
  {corner:14,s:1,a:3524,b:3729,w:17.2,period:23.7,shift:-8.4,start:3577,end:3684},
];
export function kerb(m,s){
  for(const [side,a,b,depth] of kerbs)if(side===s && m>a && m<b){
    return depth*ease((m-a)/3.2)*ease((b-m)/3.2);
  }
  return 0;
}
const dirt=[
  [-1,1228,1456],[-1,1611,1689],[-1,2204,2262],[-1,2520,2781],[-1,2959,3080],
  [1,459,1026],[1,1190,1232],[1,1565,1897],[1,2000,2521],[1,2820,3679],
];
export function shoulder(m,s){
  const d=wrap(m/LENGTH)*LENGTH,edge=halfWidth(d),depth=kerb(d,s);
  const limit=Math.max(edge+depth+.32,Math.min(margin(d,s)-.36,30));
  const fan=fans.find(f=>f.s===s && d>=f.a && d<=f.b);
  const active=fan?Math.min(ease((d-fan.a)/25),ease((fan.b-d)/30)):0;
  let verge=.58+1.24*ease(depth/1.76);
  if(s<0 && d>3205 && d<3399)verge=1.52-1.2*ease((d-3282)/9);
  if(s>0 && d>3330 && d<3524)verge=1.42;
  const rim=Math.min(edge+depth+verge,limit);
  const end=fan?Math.min(limit,mix(rim,edge+fan.w,active)):rim;
  let gravel=0;
  for(const [side,a,b] of dirt)if(s===side && d>a && d<b){
    gravel=ease((d-a)/26)*ease((b-d)/28);
  }
  return {edge,depth,rim,fan,end,limit,gravel};
}

// Coordenadas de la pintura ancha. La función de cobertura se filtra en
// pantalla para conservar el patrón oblicuo en los tiros largos de televisión.
export function fanMaterial(textures){
  const mat=paintMaterial(textures,.17);
  const old=mat.onBeforeCompile.bind(mat);
  mat.customProgramCacheKey=()=>"valencia-escapatorias";
  mat.onBeforeCompile=shader=>{
    old(shader);
    shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>",`
      float u=vMapUv.x+vMapUv.y*(vColor.r-1.);
      float w=min(.35,max(.001,fwidth(u)*.72));
      float side=abs(fract(u)-.5);
      // El recorte sigue la misma diagonal que la pintura. Los dos
      // límites caen en mitad de la zona naranja, entre bandas completas.
      float wash=step(vColor.g,u)*(1.-step(vColor.b,u));
      float cover=1.-smoothstep(.243-w,.243+w,side);
      vec3 stripe=mix(vec3(.958,.112,.009),vec3(.896,.916,.887),cover*wash);
      diffuseColor.rgb*=stripe;
    `);
  };
  return mat;
}

export function kerbMaterial(textures,heritage){
  const mat=paintMaterial(textures,.31);
  const old=mat.onBeforeCompile.bind(mat);
  mat.customProgramCacheKey=()=>"valencia-piano";
  mat.onBeforeCompile=shader=>{
    old(shader);
    shader.uniforms.vintage=heritage;
    shader.fragmentShader="uniform float vintage;\n"+shader.fragmentShader
      .replace("#include <color_fragment>",`
        vec3 current=vColor.rgb;
        vec3 historic=current.b>.5?vec3(1.,.748,.005):vec3(.994,.153,.008);
        if(current.g>current.r+.13)historic=vec3(.039,.288,.759);
        diffuseColor.rgb*=mix(current,historic,vintage);
      `);
  };
  return mat;
}

export function stoneMaterial({limestone,mineral}){
  const mat=new THREE.MeshLambertMaterial({map:limestone||mineral,vertexColors:true,side:THREE.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`
      vec2 p=vMapUv;
      vec3 flakes=texture2D(map,p*.475).rgb-.50196;
      float dust=texture2D(map,p*.047).g-.502;
      float grit=texture2D(map,p*.178).g-.502;
      float aa=1.-smoothstep(.052,.274,fwidth(p.y));
      float pattern=cos(p.y*26.8+.51*sin(.22*p.x)+.63*grit);
      float rake=fract(.41*p.y+.002*p.x+.02*sin(p.x*.081));
      float rut=exp(-430.*pow(abs(rake-.24),2.))+exp(-650.*pow(abs(rake-.86),2.));
      float reliefLight=1.+1.78*flakes.g+.31*flakes.r+.66*dust+.8*grit+.066*pattern*aa-.133*rut;
      diffuseColor.rgb*=max(.25,reliefLight)*vec3(1.026,1.,.98);
    `);
  };
  return mat;
}
