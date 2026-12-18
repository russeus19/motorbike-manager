import * as THREE from "three";
import { clamp, ease, mix, wrap } from "../common/course.js";
import { halfWidth, margin, LENGTH } from "./course.js";
import { ORIGIN } from "./axis.js";

export const red=0xd51b31, white=0xf5f2ea;
const kerbs=[
  [1,68,263,1.64],[-1,295,404,1.62],[1,385,655,1.52],[-1,606,726,1.58],
  [1,729,813,1.6],[-1,810,884,1.47],[1,894,972,1.58],[-1,977,1079,1.63],
  [1,1092,1299,1.74],[-1,1216,1320,1.56],[-1,1355,1421,1.59],
  [1,1413,1479,1.54],[-1,1471,1510,1.48],[1,1516,1589,1.73],
  [-1,1616,1684,1.62],[1,1663,1770,1.74],[-1,1789,1894,1.56],
  [1,1884,2204,1.58],[-1,2227,2280,1.79],[1,2281,2457,1.61],
  [1,2985,3438,1.54],[-1,3413,3492,1.87],[1,3483,3575,1.6],
  [-1,3572,3651,1.62],[1,3655,3719,1.79],[-1,3718,3763,1.54],
  [1,3757,3820,1.74],[1,3872,3938,1.64],[-1,3945,4011,1.85],
  [1,4001,4070,1.62],[-1,4062,4145,1.51],[1,4151,4218,1.68],
  [1,4260,4331,1.68],[1,4423,4512,1.63],[-1,4516,4595,1.46],
  [1,4578,4690,1.59],[-1,4701,4760,1.76],[1,4758,4972,1.59],
  [-1,4998,5057,1.41],[1,5040,5197,1.66],
];
// La capa gráfica va por debajo del piano. Dos franjas largas, una
// estrella sobre la bandera texana en la doce y paños rojos de frenada.
// [lado, estación inicial, final, ancho, franja del atlas, transición]
export const fans=[
  [1,253,408,23,3,44],[1,793,1345,17.8,0,66],
  [-1,904,1023,5.6,3,37],[-1,1127,1300,7.3,3,40],
  [1,1358,1469,8.7,3,46],[-1,1498,1603,7.9,3,42],
  [1,1609,1713,9,3,41],[1,2189,2328,21,3,53],
  [1,3362,3582,32,2,68],[-1,3636,3750,12,3,47],
  [-1,3757,3894,6.6,3,54],[-1,4113,4717,17.8,1,69],
  [1,4695,4824,8.8,3,45],[1,4973,5125,12,3,49],
];
export function shoulder(m,s){
  const d=wrap(m/LENGTH)*LENGTH,edge=halfWidth(d);
  const piece=kerbs.find(([side,a,b])=>side===s && d>a && d<b);
  const depth=piece?piece[3]*ease((d-piece[1])/3.7)*ease((piece[2]-d)/3.7):0;
  const fan=fans.find(([side,a,b])=>side===s && d>=a && d<=b);
  const active=fan?Math.min(ease((d-fan[1])/fan[5]),ease((fan[2]-d)/fan[5])):0;
  const limit=Math.max(edge+depth+.24,margin(d,s)-.35);
  const main=d<72 || d>5180;
  const band=main?2.45:mix(2.84,.5,ease(depth/1.53));
  const rim=Math.min(edge+depth+band,limit);
  const end=fan?Math.min(limit,rim+fan[3]*active):rim;
  const rock=fan?active:0;
  const gravel=rock*ease((limit-end)/4);
  return {edge,depth,rim,fan,end,limit,gravel};
}

// Coordenadas por longitud en los arcos. En la 12 se proyecta en planta
// para mantener los cinco brazos de la estrella al rodear la horquilla.
export function runoffUV(fan,m,t,point){
  const [,a,b,,k]=fan;
  let u=(m-a)/(b-a),v=t;
  if(k===2){
    const x=point[0]-ORIGIN[0]+185,z=point[2]-ORIGIN[1]+669;
    u=.471+(-z*.95+.312*x)/136;
    v=.492+(x*.95+.312*z)/36;
  }
  return [.002+.996*clamp(u),1-(k+.01+.98*clamp(v))*.25];
}

export function paintLayer({region,limestone},moisture){
  const mat=new THREE.MeshPhongMaterial({map:region||null,side:THREE.DoubleSide,
    shininess:14,specular:0x151515,vertexColors:true});
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{aggregateTex:{value:limestone},moisture});
    shader.vertexShader="varying vec3 surfacePoint;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\n surfacePoint=position;");
    shader.fragmentShader="varying vec3 surfacePoint; uniform sampler2D aggregateTex; uniform vec3 moisture;\n"+
      shader.fragmentShader.replace("#include <map_fragment>",`
        #include <map_fragment>
        vec2 st=surfacePoint.xz;
        vec3 chips=texture2D(aggregateTex,st*.51).rgb-.5;
        float age=texture2D(aggregateTex,st*.091).g-.51;
        float wear=smoothstep(.22,.44,chips.r-.67*age);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.132,.126,.112),wear*.45);
        diffuseColor.rgb*=max(.41,1.+1.06*chips.g+.61*age-.29*moisture.x);
      `);
  };
  return mat;
}
