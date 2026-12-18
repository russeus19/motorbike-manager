import * as THREE from "three";
import { gridPosition } from "../../../utils/trackModel.js";
import { faces } from "../jerez/kit.js";
import { paintMaterial, runOffMaterial } from "../jerez/trackMaterials.js";
import { asphaltMaterial } from "../common/road.js";
import { wrap, ease, mix } from "../common/course.js";
import { LENGTH, CONTROL, halfWidth, pitPath } from "./course.js";
import { blue, green, yellow, white, shoulder, paintRunoff, stripes } from "./runoff.js";
import { vergeMaterial } from "./verge.js";
import { rubber } from "../common/rubber.js";
import { tyreMarks } from "./rubber.js";
import { barriers } from "./barriers.js";

const signed=m=>(wrap(m/LENGTH+.5)-.5)*LENGTH;

// El ramal se abre junto al puente del paddock. La isleta entre el acceso
// y el vértice de la 13 se estrecha hasta el comienzo del muro de boxes.
export function pitEdges(d){
  const edge=halfWidth(d);
  const {off}=pitPath(d);
  const entry=ease((d+887)/98),exit=1-ease((d-146)/133);
  const pad=7.6*ease((d+437)/92)*(1-ease((d-36)/86));
  const inside=Math.max(edge,Math.min(off-3.68,off*.95));
  const near=mix(inside,8.75,ease((d+441)/39)*(1-ease((d-113)/22)));
  const far=Math.max(near+.015,edge+5.25*entry*exit,off+3.68*entry*exit,18.3*entry*exit+pad);
  return [near,far];
}
function pitLane(paint,road,grass,slab,W){
  for(let d=-887;d<280;d++){
    const [a,b]=pitEdges(d),[A,B]=pitEdges(d+1);
    const strip=(target,l,r,L,R,h,col)=>{
      const u=x=>.5+x/14.5;
      target.quad(W(d,l,h),W(d,r,h),W(d+1,R,h),W(d+1,L,h),
        col,target===road?[u(l),d/29,u(r),d/29,u(R),(d+1)/29,u(L),(d+1)/29]:
          target===grass?[d,0,d,r-l,d+1,R-L,d+1,0]:null);
    };
    const h=halfWidth(d),H=halfWidth(d+1);
    const e=(d>=-402 && d<115);
    const island=d>=-717 && d<-403;
    if(a>h || A>H){
      strip(island?grass:paint,h,a,H,A,-.023,island?0x80a352:e?0x419b73:0x626871);
    }
    const pad=Math.min(17.92,b),PAD=Math.min(17.92,B);
    if(d>-428 && d<115) {
      strip(road,a,pad,A,PAD,-.014,0xdddddc);
      if(b>pad || B>PAD)strip(slab,pad,b,PAD,B,-.019,0xc0ad95);
      strip(paint,Math.max(a,pad-.89),pad,Math.max(A,PAD-.89),PAD,.005,blue);
      strip(paint,pad-.14,pad,PAD-.14,PAD,.017,white);
      strip(paint,10,10.9,10,10.9,.004,green);
      strip(paint,10.81,10.94,10.81,10.94,.014,white);
    }else strip(road,a,b,A,B,-.014,0xd7d8d9);
    if(d<-420 || d>=114){
      if(a>h+.12 || d>121)strip(paint,a-.06,a+.1,A-.06,A+.1,.015,white);
      if(b>h+.35)strip(paint,b-.16,b,B-.16,B,.012,white);
    }
    if(d>=-401 && d<=107 && d%6===0)strip(paint,11.31,11.49,11.31,11.49,.018,yellow);
    if(d>=-399 && d<=-54 && d%9===0)strip(paint,18.35,22.94,18.35,22.94,.012,0xf6d45e);
    if(d<-427){
      const ext=Math.max(b+1.6,26),EXT=Math.max(B+1.6,26);
      strip(grass,b,ext,B,EXT,-.041,0x8c9f55);
    }
    if(d>112){
      strip(grass,b,Math.max(18.9,b+.3),B,Math.max(18.9,B+.3),-.04,0x94a757);
    }
  }
}

function grid(paint,W){
  const rect=(m,p,a,b,col,h=.018)=>paint.quad(W(m,a,h),W(m,b,h),W(p,b,h),W(p,a,h),col);
  for(let i=0;i<36;i++){
    const {gridDistM:d,gridLateralM:o}=gridPosition(i);
    rect(1.13-d,1.28-d,o-.88,o+.88,white);
    for(const s of [-1,1])rect(-.22-d,1.13-d,o+.88*s,o+.74*s,white);
    rect(.77-d,.91-d,o-.18,o+.18,0xf4c342);
    // Antiguas posiciones pintadas sobre el betún de la parrilla.
    if(i%3===0)rect(-d-3.2,-d-3.11,-4.5,-2.14,0x666569,.007);
  }
  rect(CONTROL-.43,CONTROL+.43,-7.16,7.16,white);
  for(let j=0;j<36;j++){
    const a=CONTROL+(j%2?0:-.32);
    rect(a,a+.32,-7.16+j*14.32/36,-7.16+(j+1)*14.32/36,0x192028,.026);
  }
  for(const d of [1358,2168,3042])rect(d,d+.137,-6.14,6.14,0xe6e4da,.011);
  for(const d of [-395,111])rect(d,d+.29,10.2,17.92,white);
  for(let i=0;i<7;i++){
    const d=-385+5*i;
    rect(d,d+.12,10.83,11.2,white);
  }
}

export function buildRibbon(scene,course,textures,kit,moisture){
  const road=faces(),paint=faces(),slab=faces(),wear=faces(),grass=faces(),gravel=faces();
  const asphalt=asphaltMaterial(textures.asphalt,moisture);
  asphalt.color.setRGB(.983,1.012,1.065);
  const W=(d,off=0,h=0)=>{
    const p=course.world(d,off);
    p[1]=course.surface(d/LENGTH,off)+h;
    return p;
  };
  pitLane(paint,road,grass,slab,W);
  const n=course.n, step=LENGTH/n;
  const lane=[-1,-.65,-.31,-.124,-.026,0,.026,.124,.31,.65,1];
  const tone=[0xfafaf9,0xf1f0ee,0xe1e1e1,0xc9c9c9,0xb7b8b8,0xbec1c0,
    0xb7b8b8,0xc9c9c9,0xe1e1e1,0xf1f0ee,0xfafaf9];
  for(let i=0;i<n;i++){
    const m=i*step,p=m+step,u=i*131/n,v=(i+1)*131/n;
    const mid=m+step*.5,d=signed(mid);
    const start=course.line[i],end=course.line[(i+1)%n];
    const band=(target,l,r,L,R,y,Y,col,uv=null)=>
      target.quad(W(m,l,y),W(m,r,Y),W(p,R,Y),W(p,L,y),col,uv);
    const f=(t,d,line)=>t*halfWidth(d)+line*(1-Math.abs(t))*.884;
    const U=x=>.5+x/14.5;
    for(let k=0;k<lane.length-1;k++){
      const a=lane[k],b=lane[k+1],A=tone[k],B=tone[k+1];
      const l=f(a,m,start),r=f(b,m,start),L=f(a,p,end),R=f(b,p,end);
      band(road,l,r,L,R,0,0,[A,B,B,A],[U(l),u,U(r),u,U(R),v,U(L),v]);
    }
    for(const s of [-1,1]){
      const a=shoulder(m,s),b=shoulder(p,s),q=shoulder(mid,s);
      const pit=s>0 && d>=-887 && d<=280;
      const stripe=(l,r,y,h,col)=>band(paint,s*(a.edge+l),s*(a.edge+r),s*(b.edge+l),s*(b.edge+r),y,h,col);
      stripe(-.177,.029,.012,.014,white);
      if(q.span){
        // El piano es bajo, con labio interior, bisel exterior y juntas
        // transversales. Las marcas de goma siguen la trazada en cada ápice.
        const color=i%2 ? 0x10ac58:yellow;
        const lip=i%2?.037:.045;
        stripe(.024,.135,.01,.025,color);
        stripe(.135,q.span-.12,.025,lip,color);
        stripe(q.span-.12,q.span,lip,.008,i%2?0x0b874b:0xeabf19);
        if(i%2===0)for(const d of [m,p]){
          const A=s*(halfWidth(d)+.135),B=s*(halfWidth(d)+q.span-.12);
          paint.quad(W(d,A,.01),W(d,B,.027),W(d,B,.045),W(d,A,.026),0x6a6b60);
        }
        const contact=1-ease((Math.abs(s*start-a.edge)-.18)/2.75);
        if(contact>.01){
          const fade=new THREE.Color().setScalar(.17+.83*contact);
          band(wear,s*(a.edge+.15),s*(a.edge+1.52),s*(b.edge+.15),s*(b.edge+1.52),
            .029,.051,fade,[0,u*9,1,u*9,1,v*9,0,v*9]);
        }
      }
      if(!pit || (d>-578 && d<-375)){
        // Filamento celeste entre el piano y la franja verde de la salida.
        const l=s*(a.edge+q.span),r=s*a.rim,L=s*(b.edge+q.span),R=s*b.rim;
        band(paint,l,r,L,R,.005,.002,q.paint);
        if(q.paint===green && q.span)stripe(q.span,q.span+.22,.01,.008,blue);
        if(q.paint===blue && q.rim-q.edge<.45)stripe(.027,.39,.005,.002,0x939593);
      }
      if(pit)continue;
      stripes(band,a,b,q,s,paint);
      if(a.branch>a.end || b.branch>b.end){
        band(road,s*a.end,s*a.branch,s*b.end,s*b.branch,-.005,-.012,0xdedbd6,
          [a.end/14.5,u,a.branch/14.5,u,b.branch/14.5,v,b.end/14.5,v]);
      }
      // Se retira la grava progresivamente para que la hierba alcance el arcén.
      const x=mix(a.branch,a.w,a.gravel),z=mix(b.branch,b.w,b.gravel);
      if(x>a.branch || z>b.branch){
        band(gravel,s*a.branch,s*x,s*b.branch,s*z,-.012,-.037,
          [0xe3c598,0xf1d6ae,0xf1d6ae,0xe3c598],[m,0,m,x-a.branch,p,z-b.branch,p,0]);
      }
      if(x<a.w || z<b.w)band(grass,s*x,s*a.w,s*z,s*b.w,-.038,-.049,0x99ac61,
        [m,0,m,a.w-x,p,b.w-z,p,0]);
    }
  }
  paintRunoff(scene,course,W,paint);
  grid(paint,W);
  tyreMarks(scene,course,W,textures.mineral);
  road.finish(scene,asphalt,"Asfalto · Goiânia",false,true,1540);
  paint.finish(scene,paintMaterial(textures,.34),"Pianos y pintura · Goiânia",false,true,1350);
  gravel.finish(scene,runOffMaterial(textures),"Lecho de grava clara",false,true,1350);
  grass.finish(scene,vergeMaterial(textures),"Hierba de los arcenes",false,true,1340);
  slab.finish(scene,paintMaterial(textures),"Calle de garajes",false,true,1000);
  rubber(scene,wear);
  barriers(scene,kit,W,textures,course);
  return asphalt;
}
