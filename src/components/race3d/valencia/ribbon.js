import * as THREE from "three";
import { gridPosition } from "../../../utils/trackModel.js";
import { faces } from "../jerez/kit.js";
import { paintMaterial } from "../jerez/trackMaterials.js";
import { asphaltMaterial } from "../common/road.js";
import { rubber, rubberLines } from "../common/rubber.js";
import { wrap, ease, mix } from "../common/course.js";
import { ORIGIN } from "./axis.js";
import { CONTROL, LENGTH, halfWidth, pitPath } from "./course.js";
import { shoulder, orange, mint, white, kerbMaterial, stoneMaterial, fanMaterial } from "./runoff.js";
import { pave } from "./sky.js";

const braking=[[437,1,218],[846,1,112],[1190,-1,62],[1637,1,154],[2216,1,131],
  [2662,-1,51],[2998,-1,85],[3533,1,132]];
const drive=[[524,-1,131],[909,-1,96],[1067,-1,64],[1251,1,68],[1407,1,125],
  [1712,-1,141],[2036,-1,110],[2298,-1,110],[2463,-1,57],[2572,1,52],
  [2723,1,160],[3052,1,108],[3269,-1,89],[3593,-1,156]];

export function pitEdges(d){
  const edge=halfWidth(d),{off}=pitPath(d);
  if(d>=298){
    const paint=(2.52+1.23*ease((d-298)/7))*(1-ease((d-348)/100));
    const road=18.3-5.67*ease((d-348)/118)+7.82*(1-ease((d-365)/29));
    return [edge+paint,mix(road,edge, ease((d-467)/21))];
  }
  const ramp=ease((d+325)/119);
  const a=mix(edge,Math.max(edge,off-4.1),ease((d+255)/41));
  const apron=ease((d+178)/81);
  return [mix(a,9.12,ease((d+132)/33)),
    Math.max(edge,off+4.18*ramp,mix(edge,22.94,ramp)+3.18*apron)];
}
function lane(W,road,paint,slab){
  for(let d=-331;d<488;d++){
    const [a,b]=pitEdges(d),[A,B]=pitEdges(d+1);
    const edge=halfWidth(d),e=halfWidth(d+1);
    const rect=(target,u,v,U,V,h,color)=>{
      const x=u=>.5+u/14.5;
      target.quad(W(d,u,h),W(d,v,h),W(d+1,V,h),W(d+1,U,h),color,
        target===road?[x(u),d/31,x(v),d/31,x(V),(d+1)/31,x(U),(d+1)/31]:null);
    };
    const line=(u,v,h,col)=>rect(paint,u,v,u,v,h,col);
    const open=d>=-96 && d<298;
    const c=d<-96?0xbf744a:open?orange:white;
    if(a>edge || A>e){
      rect(paint,edge,a,e,A,-.009,c);
      if(d<-96)rect(paint,a-.144,a,A-.144,A,.002,white);
      else if(open && d%13<6 && d%13>=0)line(edge+1.66,9.1,.003,0xe9e1d3);
    }
    const l=Math.min(17.6,b),L=Math.min(17.6,B);
    rect(road,a,l,A,L,-.009,0xe2e1de);
    if(b>l || B>L)rect(slab,l,b,L,B,-.015,0xc3bfb9);
    if(d>=-105 && d<362){
      line(16.85,17.55,.006,orange);
      line(17.55,17.7,.009,white);
      line(11.02,11.19,.007,white);
      if(d%7===0)line(17.7,23.54,.009,0xeaca6d);
      if(d%5===0)line(10.27,10.64,.008,0xeaca6d);
    }
    if(d>=298 && d<448){
      rect(paint,edge,edge+.221*ease((448-d)/24),e,e+.221*ease((447-d)/24),.012,0x2995c1);
    }
    if(d<-108 && d>-292)rect(paint,b-.68,b,B-.68,B,.003,orange);
  }
  // Galones completos, uno por pareja de paños. El vértice y los remates
  // siguen el estrechamiento real sin escalonar la diagonal cada metro.
  const arrow=(d,t)=>{
    const edge=halfWidth(d),[a]=pitEdges(d);
    return W(d,mix(edge,a,.061+.899*t),.013);
  };
  for(let d=303;d<427;d+=8.33){
    const u=d+1.43,v=d+4.51,w=d+3.08;
    paint.quad(arrow(d,0),arrow(u,.5),arrow(v,.5),arrow(w,0),orange);
    paint.quad(arrow(u,.5),arrow(d,1),arrow(w,1),arrow(v,.5),orange);
  }
}
function grid(W,paint){
  const rect=(a,b,l,r,color=white,h=.015)=>paint.quad(W(a,l,h),W(a,r,h),W(b,r,h),W(b,l,h),color);
  for(let i=0;i<36;i++){
    const {gridDistM:d,gridLateralM:o}=gridPosition(i);
    rect(1.13-d,1.27-d,o-.847,o+.847);
    for(const s of [-1,1])rect(-.22-d,1.13-d,o+.847*s,o+.727*s);
    rect(.78-d,.94-d,o-.18,o+.18,0xf4c342);
    if(i%3===0)rect(-d-3.2,-d-3.12,-4.55,-2.14,0x595c5f,.007);
  }
  rect(CONTROL-.43,CONTROL+.43,-6.61,6.61,white,.022);
  for(let j=0;j<36;j++){
    const a=CONTROL+(j%2?0:-.32);
    rect(a,a+.32,-6.6+j*13.2/36,-6.6+(j+1)*13.2/36,0x192028,.031);
  }
  rect(-.08,.12,-6.6,6.6);
  rect(295.36,295.65,-6.6,6.6);
  for(const d of [961,1874,2839])rect(d,d+.106,-6.04,6.04,0xd1cdc0,.009);
  for(const d of [-110,CONTROL,306])rect(d,d+.24,9.32,17.92);
}
export function buildRibbon(scene,course,textures,moisture,heritage,ground){
  const road=faces(),paint=faces(),slab=faces(),wear=faces(),grass=faces(),gravel=faces();
  const kerbs=faces(),runoff=faces(),border=faces();
  const asphalt=asphaltMaterial(textures.asphalt,moisture);
  pave(asphalt,textures,moisture);
  const W=(d,off=0,h=0)=>{
    const p=course.world(d,off);
    p[1]=course.surface(d/LENGTH,off)+h;
    return p;
  };
  lane(W,road,paint,slab);
  const n=course.n,step=LENGTH/n;
  const laneBands=[-1,-.67,-.345,-.15,-.035,0,.035,.15,.345,.67,1];
  const tone=[0xf9fafb,0xf1efef,0xe0dddd,0xc5c5c6,0xb7b8b8,0xbfc1bf,0xb7b8b8,0xc5c5c6,0xe0dddd,0xf1efef,0xf9fafb];
  for(let i=0;i<n;i++){
    const m=i*step,p=m+step,mid=m+step*.5,d=(wrap(mid/LENGTH+.5)-.5)*LENGTH;
    const u=i*129/n,v=(i+1)*129/n;
    const start=course.line[i],end=course.line[(i+1)%n];
    const band=(target,l,r,L,R,y,Y,col,uv=null)=>
      target.quad(W(m,l,y),W(m,r,Y),W(p,R,Y),W(p,L,y),col,uv);
    const f=(t,d,line)=>t*halfWidth(d)+line*(1-Math.abs(t))*.894;
    const U=x=>.5+x/14.5;
    for(let k=0;k<laneBands.length-1;k++){
      const a=laneBands[k],b=laneBands[k+1],A=tone[k],B=tone[k+1];
      const l=f(a,m,start),r=f(b,m,start),L=f(a,p,end),R=f(b,p,end);
      band(road,l,r,L,R,0,0,[A,B,B,A],[U(l),u,U(r),u,U(R),v,U(L),v]);
    }
    for(const s of [-1,1]){
      const a=shoulder(m,s),b=shoulder(p,s),q=shoulder(mid,s);
      const stripe=(target,l,r,L,R,y,Y,col,uv)=>band(target,s*l,s*r,s*L,s*R,y,Y,col,uv);
      if(!(s>0 && d<-184 && d>-322 && i%4!==0))
        stripe(paint,a.edge-.158,a.edge+.038,b.edge-.158,b.edge+.038,.011,.014,white);
      if(s>0 && d>-330 && d<488)continue;
      const x=a.edge+a.depth,z=b.edge+b.depth;
      if(a.depth || b.depth){
        // Bisel, plano superior y arista posterior de cada pieza del piano.
        const col=i%2?orange:white,lip=i%2?.054:.041;
        stripe(kerbs,a.edge,a.edge+a.depth*.095,b.edge,b.edge+b.depth*.095,.008,.023,col);
        stripe(kerbs,a.edge+a.depth*.095,x-a.depth*.096,b.edge+b.depth*.095,z-b.depth*.096,.023,lip,col);
        stripe(kerbs,x-a.depth*.096,x,z-b.depth*.096,z,lip,.006,col);
        if(i%2!==0){
          for(const [k,h] of [[m,a],[p,b]]){
            const l=s*(h.edge+.095*h.depth),r=s*(h.edge+.904*h.depth);
            kerbs.quad(W(k,l,.023),W(k,r,.041),W(k,r,.054),W(k,l,.023),0xb74716);
          }
        }
        const contact=1-ease((Math.abs(s*start-a.edge)-.24)/3.3);
        if(contact>.01){
          const fade=new THREE.Color().setScalar(.22+.78*contact);
          stripe(wear,a.edge+a.depth*.1,x-a.depth*.14,b.edge+b.depth*.1,z-b.depth*.14,
            .026,lip+.003,fade,[0,u*9,1,u*9,1,v*9,0,v*9]);
        }
      }
      const green=q.depth>0 || q.fan || (s<0 && mid>=3222 && mid<3292) || (s===1 && d>975 && d<1095);
      if(green)stripe(border,x,a.rim,z,b.rim,.002,.001,mint);
      else stripe(paint,x,a.rim,z,b.rim,.002,.001,0x9ea198);
      if(a.end>a.rim || b.end>b.rim){
        const fan=a.fan||b.fan;
        // Atributos constantes por abanico, expresados en periodos.
        const cut=new THREE.Color(1+fan.shift/fan.period,Math.round((fan.start-fan.a)/fan.period),
          Math.round((fan.end-fan.a)/fan.period));
        const u=(m-fan.a)/fan.period,v=(p-fan.a)/fan.period;
        stripe(runoff,a.rim,a.end,b.rim,b.end,-.001,-.008,cut,[u,0,u,1,v,1,v,0]);
      }
      const w=mix(a.end,a.limit,a.gravel),W2=mix(b.end,b.limit,b.gravel);
      if(w>a.end || W2>b.end)stripe(gravel,a.end,w,b.end,W2,-.01,-.029,
        [0xc6b092,0xdec8a8,0xdec8a8,0xc6b092],[m,a.end,m,w,p,W2,p,b.end]);
      if(w<a.limit || W2<b.limit){
        const points=[W(m,s*w,-.031),W(m,s*a.limit,-.052),W(p,s*b.limit,-.052),W(p,s*W2,-.031)];
        const uv=points.flatMap(([x,,z])=>[(x-ORIGIN[0]+558)/1280,1-(z-ORIGIN[1]+535)/800]);
        grass.quad(...points,[0xff0000,0x000000,0x000000,0xff0000],uv);
      }
    }
  }
  grid(W,paint);
  rubberLines(scene,course,W,textures.mineral,halfWidth,braking,drive);
  road.finish(scene,asphalt,"Asfalto · Cheste",false,true,1490);
  paint.finish(scene,paintMaterial(textures,.26),"Pianos y pintura · Líneas",false,true,1400);
  const enamel=kerbMaterial(textures,heritage);
  kerbs.finish(scene,enamel,"Pianos y pintura · Cheste",false,true,1400);
  border.finish(scene,enamel,"Pianos y pintura · Franjas",false,true,1400);
  runoff.finish(scene,fanMaterial(textures),"Pianos y pintura · Escapatorias",false,true,1400);
  gravel.finish(scene,stoneMaterial(textures),"Lecho de grava caliza",false,true,1330);
  grass.finish(scene,ground,"Pradera de los arcenes · Cheste",false,true,1330);
  slab.finish(scene,paintMaterial(textures),"Calle de garajes",false,true,970);
  rubber(scene,wear);
  return asphalt;
}
