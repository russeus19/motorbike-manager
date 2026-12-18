import * as THREE from "three";
import { ease, mix, wrap } from "../common/course.js";
import { faces, paintTexture } from "../jerez/kit.js";
import { halfWidth, LENGTH, margin } from "./course.js";

export const blue=0x248ad3, green=0x0ba968, yellow=0xffdf14, white=0xf9faf5;
const stripeGreen=0x19bc60, stripeGold=0xffe323;
const kerbs=[
  [[370,647],[737,837],[996,1147],[1272,1415],[1737,1832],[1974,2045],
   [2081,2171],[2436,2537],[2591,2666],[2722,2779],[2917,3235],[3322,3383],[3506,3677]],
  [[627,748],[842,941],[1176,1263],[1427,1491],[1571,1693],[1863,1973],
   [2180,2326],[2531,2591],[2673,2730],[2781,2858],[3242,3323],[3374,3458]],
];
export const kerb=(d,s)=>kerbs[s<0?0:1].find(([a,b])=>d>=a && d<b);
const zone=(d,a,b,r)=>ease((d-a)/r)*(1-ease((d-b+r)/r));

// Cada paño parte del extremo de la banda azul. La anchura se expresa en
// metros, para que las franjas terminen en punta dentro del lecho de grava.
export const flags=[
  {corner:1,begin:623,end:991,at:697,width:37,depth:25,stars:[664,728],
    outline:[[623,0],[669,19],[699,35],[731,24],[827,15],[909,8],[991,0]],label:[762,816]},
  {corner:4,begin:1450,end:1713,at:1486,width:30,depth:21,stars:[1450,1510],
    outline:[[1450,0],[1456,5],[1464,14],[1472,27],[1477,31],[1485,32],[1514,24],[1561,16],[1614,12],[1713,0]]},
  {corner:13,begin:3194,end:3514,at:3275,width:28,depth:22,stars:[3252,3295],
    outline:[[3194,0],[3234,12],[3259,27],[3277,31],[3297,23],[3346,15],[3424,10],[3514,0]],label:[3314,3353]},
];
const motifs=flags.concat([
  {begin:1120,end:1398,outline:[[1120,0],[1201,7],[1243,12],[1303,8],[1398,0]]},
  {begin:2741,end:2908,outline:[[2741,0],[2821,7],[2908,0]]},
]).map(v=>({...v,side:-1})).concat([
  {side:1,begin:1753,end:1921,outline:[[1753,0],[1787,11],[1813,13],[1921,0]]},
  {side:1,begin:1951,end:2064,outline:[[1951,0],[2011,10],[2064,0]]},
  {side:1,begin:2430,end:2649,outline:[[2430,0],[2504,10],[2552,13],[2607,8],[2649,0]],label:[2517,2589]},
]);

// Hermite monótona. Los extremos de color comparten vértices con
// la grava y conservan la tangente al pasar entre anchos medidos.
function spread(d,{outline:p}){
  let j=1;
  while(j<p.length-1 && p[j][0]<d)j++;
  const [a,x]=p[j-1],[b,z]=p[j];
  const slope=k=>(p[k+1][1]-p[k][1])/(p[k+1][0]-p[k][0]);
  const tangent=k=>{
    if(k===0)return slope(k);
    if(k===p.length-1)return slope(k-1);
    const l=slope(k-1),r=slope(k);
    return l*r>0?2*l*r/(l+r):0;
  };
  const t=Math.max(0,Math.min(1,(d-a)/(b-a)));
  return mix(x,z,ease(t))+(b-a)*t*(1-t)*((1-t)*tangent(j-1)-t*tangent(j));
}

// Borde exterior del enlace de coches en C4. Forma parte del firme
// de la escapatoria hasta el cierre provisional del muro.
const shortcut={outline:[[1416,8.2],[1424,10.6],[1432,13.2],[1440,17.1],[1448,22.6],
  [1456,30.3],[1464,41.1],[1472,56.8],[1478,73],[1486,106]]};
// Pisada del piano, banda lisa, pintura de la escapatoria y grava.
export function shoulder(m,s){
  const d=wrap(m/LENGTH)*LENGTH, edge=halfWidth(m);
  const w=margin(m,s);
  const motif=motifs.find(o=>o.side===s && o.begin<=d && o.end>d);
  let paint=blue, band=2.18;
  if(s<0){
    band+=.68*(1-zone(d,348,3698,26));
    if(d>=950 && d<1151 || d>=1270 && d<1401 || d>=2905 && d<3035 || d>=3445 && d<3699)paint=green;
    band+=1.55*zone(d,1974,2181,33)-.8*zone(d,1674,1849,15)-.92*zone(d,2602,2731,14);
  }else{
    const slim=Math.max(1-zone(d,522,3466,31),zone(d,967,1160,24),
      zone(d,1259,1437,18),zone(d,2278,2437,22));
    band=mix(band,.38,slim)+1.35*(zone(d,602,979,18)+zone(d,1419,1702,18));
    if(d>=1836 && d<1983 || d>=2516 && d<2616)paint=green;
    band-=.62*zone(d,2652,2737,14)+1.18*zone(d,2941,3443,19)+.7*zone(d,2941,3250,17);
  }
  const span=kerb(d,s)?1.67:0;
  // El arcén se ensancha antes del primer bloque y se cierra tras el último.
  const skirt=kerbs[s<0?0:1].find(([a,b])=>d>=a-17 && d<b+17);
  const extraKerb=skirt?1.67*zone(d,skirt[0]-17,skirt[1]+17,17):0;
  const inner=edge+span, rim=Math.min(edge+band+extraKerb,w-.1);
  const extra=motif?spread(d,motif):0;
  const end=Math.min(w-.1,rim+extra);
  const branch=s<0 && d>1416 && d<1488 ?
    Math.min(w,Math.max(end,spread(d,shortcut))):end;
  const gravel=s===-1 ? Math.max(zone(d,578,1511,49),zone(d,1402,1736,38),
      zone(d,2161,2490,29),zone(d,2658,3038,43),zone(d,3149,3827,36))
    :Math.max(zone(d,1712,2215,45),zone(d,2360,2675,39));
  return {d,edge,span,inner,rim,end,branch,w,paint,motif,gravel};
}

export function paintRunoff(scene,course,W,paint){
  const letters=faces();
  const labels=paintTexture(2048,160,(c,w,h)=>{
    c.fillStyle="white";c.textAlign="center";c.textBaseline="middle";
    c.font="900 146px Arial, sans-serif";c.fillText("ESTADO DE GOIÁS",w/2,h*.54,w*.989);
  });
  const G=(m,s,f,h=.006)=>{
    const {rim,end}=shoulder(m,s);
    return W(m,s*mix(rim,end,f),h);
  };
  // Rótulos curvados con la calzada. Se leen desde la pista.
  for(const {side:s,label} of motifs){
    if(!label)continue;
    const [a,b]=label;
    for(let i=0;i<64;i++){
      const m=mix(a,b,i/64),p=mix(a,b,(i+1)/64);
      const u=s<0?i/64:1-i/64,v=s<0?(i+1)/64:1-(i+1)/64;
      letters.quad(G(m,s,.56,.035),G(p,s,.56,.035),G(p,s,.95,.036),G(m,s,.95,.036),
        white,[u,0,v,0,v,1,u,1]);
    }
  }
  const mat=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,map:labels,alphaTest:.42,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  letters.finish(scene,mat,"Estado de Goiás · pintura",false,true,1090);

  // Cruz del Sur. La estrella central es de menor diámetro. Construcción
  // en metros sobre la rasante para mantener las puntas en las tres curvas.
  for(const {at,width,depth} of flags){
    const base=halfWidth(at)+2.5;
    const angle=course.tangent(at/LENGTH);
    const [x,,z]=W(at,-base-depth*.57);
    const toGround=(a,b)=>{
      const u=x+a*Math.cos(angle)+b*Math.sin(angle);
      const v=z+a*Math.sin(angle)-b*Math.cos(angle);
      const q=course.nearest(u,v);
      return [u,course.surface(q.f,q.off)+.075,v];
    };
    for(const [a,b,k] of [[-.43,.22,1],[.43,.22,1],[-.34,-.24,1],[.34,-.24,1],[0,.03,.69]]){
      const u=width*a,v=depth*b;
      const pts=Array.from({length:10},(_,i)=>{
        const h=i*Math.PI/5,r=depth*.181*k*(i%2?.405:1);
        return toGround(u+Math.sin(h)*r,v+Math.cos(h)*r);
      });
      const center=toGround(u,v);
      for(let j=0;j<10;j+=2)paint.quad(center,pts[(j+9)%10],pts[j],pts[j+1],white);
    }
  }
}

export function stripes(band,a,b,q,side,paint){
  const motif=q.motif || a.motif || b.motif;
  if(!motif)return;
  const {stars,label}=motif;
  const flag=stars && q.d>=stars[0] && q.d<stars[1];
  const colors=flag ? [0x115198] : label ? [stripeGold,stripeGreen] :
    stars ? [stripeGold,stripeGreen,stripeGold,stripeGreen] : [stripeGreen,stripeGold];
  for(let i=0;i<colors.length;i++){
    const at=(s,t)=>side*mix(s.rim,s.end,t/colors.length);
    band(paint,at(a,i),at(a,i+1),at(b,i),at(b,i+1),-.001,-.002,colors[i]);
  }
}
