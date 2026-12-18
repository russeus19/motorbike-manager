import * as THREE from "three";
import { gridPosition } from "../../../utils/trackModel.js";
import { faces } from "../jerez/kit.js";
import { paintMaterial } from "../jerez/trackMaterials.js";
import { asphaltMaterial } from "../common/road.js";
import { rubber, rubberLines } from "../common/rubber.js";
import { wrap, ease, mix } from "../common/course.js";
import { CONTROL, LENGTH, halfWidth, pitPath } from "./course.js";
import { shoulder, red, white, runoffUV, paintLayer } from "./runoff.js";
import { pave } from "../common/photometry.js";
import { daylight, groundUV } from "./landscape.js";

const braking=[[283,1,206],[807,1,90],[1318,1,68],[1612,1,58],[2199,1,221],
  [3410,1,308],[3645,-1,88],[3932,1,107],[4675,1,135],[4970,1,165]];
const drive=[[324,-1,127],[588,1,105],[1022,-1,54],[1246,1,86],[1390,-1,62],
  [1650,-1,75],[2254,-1,207],[3454,-1,122],[3682,1,79],[3970,-1,136],
  [4476,1,119],[4725,-1,92],[5026,-1,178]];

// Todas las medidas del carril son positivas desde el eje hacia los boxes.
// La última horquilla deja una isleta entre el piano y la línea de entrada.
export function pitEdges(d){
  const edge=halfWidth(d),{off}=pitPath(d);
  const entry=ease((d+648)/105),exit=1-ease((d-188)/102);
  const wall=ease((d+478)/51)*(1-ease((d-44)/79));
  const garage=ease((d+431)/82)*(1-ease((d-13)/63));
  const divider=Math.max(edge,off-3.52);
  const l=mix(divider,10.22,wall);
  const r=Math.max(l,mix(edge,Math.max(off+3.46,14.4),entry*exit),19.09*wall+8.47*garage);
  return [l,r];
}
function lane(W,road,paint,slab){
  const at=(d,u,h)=>W(d,-u,h);
  for(let d=-648;d<290;d++){
    const [l,r]=pitEdges(d),[L,R]=pitEdges(d+1);
    const edge=halfWidth(d),e=halfWidth(d+1);
    function rect(batch,a,b,A,B,y,col){
      const U=u=>.5-u/14.5;
      batch.quad(at(d,a,y),at(d,b,y),at(d+1,B,y),at(d+1,A,y),col,batch===road?
        [U(a),d/31,U(b),d/31,U(B),(d+1)/31,U(A),(d+1)/31]:null);
    }
    const line=(a,b,h,col)=>rect(paint,a,b,a,b,h,col);
    const end=Math.min(19.15,r),E=Math.min(19.15,R);
    rect(road,l,end,L,E,-.009,0xe5e4e0);
    if(end<r || E<R)rect(slab,end,r,E,R,-.015,0xccc6b8);
    if(l>edge || L>e){
      rect(paint,edge,l,e,L,-.004,red);
      rect(paint,l-.14,l,L-.14,L,.008,white);
    }
    if(d>=-410 && d<49){
      line(11.9,12.05,.011,white);line(18.14,18.3,.011,white);
      line(18.31,18.89,.008,red);
      if(d%7===0 && d<6)line(18.9,Math.min(26.55,r),.008,0xffcb41);
      if(d%4===0)line(11.26,11.67,.019,0xf4c143);
    }else if(d>=-626 && d<268){
      rect(paint,r-.21,r,R-.21,R,.004,white);
    }
    if(d> -528 && d< -453){
      rect(paint,edge,Math.min(l+.25,edge+1.31),e,Math.min(L+.25,e+1.31),.019,d%4<-1?white:red);
    }
  }
  for(let d=62;d<166;d+=7.1){
    const P=(m,k)=>at(m,mix(halfWidth(m),pitEdges(m)[0],k),.016);
    for(const i of [0,1])paint.quad(P(d,i),P(d+1.33,.5),P(d+2.54,.5),P(d+1.21,i),white);
  }
  for(const d of [-372,CONTROL,37])paint.quad(at(d,11,.015),at(d,18,.015),
    at(d+.29,18,.015),at(d+.29,11,.015),white);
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
  const w=halfWidth(CONTROL);
  rect(CONTROL-.43,CONTROL+.43,-w,w,white,.022);
  for(let j=0;j<42;j++){
    const a=CONTROL+(j%2?0:-.34);
    rect(a,a+.34,-w+j*w/21,-w+(j+1)*w/21,0x202327,.033);
  }
  rect(-.08,.12,-w,w);
  for(const d of [1805,3059,4066])rect(d,d+.106,-halfWidth(d),halfWidth(d),0xcac9c6,.009);
}
export function buildRibbon(scene,course,textures,moisture,ground){
  const road=faces(),paint=faces(),slab=faces(),wear=faces(),grass=faces(),gravel=faces();
  const kerbs=faces(),runoff=faces(),border=faces();
  const asphalt=asphaltMaterial(textures.asphalt,moisture);
  pave(asphalt,textures,moisture,daylight);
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
    const u=i*178/n,v=(i+1)*178/n;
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
      if(!(s<0 && d<-530 && d>-646 && i%4!==0))
        stripe(paint,a.edge-.158,a.edge+.038,b.edge-.158,b.edge+.038,.011,.014,white);
      if(s<0 && d>-648 && d<290)continue;
      const x=a.edge+a.depth,z=b.edge+b.depth;
      if(a.depth || b.depth){
        // Bisel, plano superior y arista posterior de cada pieza del piano.
        const col=i%2?red:white,lip=i%2?.054:.041;
        stripe(kerbs,a.edge,a.edge+a.depth*.095,b.edge,b.edge+b.depth*.095,.008,.023,col);
        stripe(kerbs,a.edge+a.depth*.095,x-a.depth*.096,b.edge+b.depth*.095,z-b.depth*.096,.023,lip,col);
        stripe(kerbs,x-a.depth*.096,x,z-b.depth*.096,z,lip,.006,col);
        if(i%2!==0){
          for(const [k,h] of [[m,a],[p,b]]){
            const l=s*(h.edge+.095*h.depth),r=s*(h.edge+.904*h.depth);
            kerbs.quad(W(k,l,.023),W(k,r,.041),W(k,r,.054),W(k,l,.023),0x961621);
          }
        }
        const contact=1-ease((Math.abs(s*start-a.edge)-.24)/3.3);
        if(contact>.01){
          const fade=new THREE.Color().setScalar(.22+.78*contact);
          stripe(wear,a.edge+a.depth*.1,x-a.depth*.14,b.edge+b.depth*.1,z-b.depth*.14,
            .026,lip+.003,fade,[0,u*9,1,u*9,1,v*9,0,v*9]);
        }
      }
      const apron=q.depth>.14?0x47826d:red;
      stripe(border,x,a.rim,z,b.rim,.002,.001,apron);
      if(a.end>a.rim || b.end>b.rim){
        const fan=a.fan||b.fan;
        const points=[W(m,s*a.rim,-.001),W(m,s*a.end,-.008),W(p,s*b.end,-.008),W(p,s*b.rim,-.001)];
        const uv=points.flatMap((pt,i)=>runoffUV(fan,i<2?m:p,i===1||i===2?1:0,pt));
        runoff.quad(...points,0xffffff,uv);
      }
      const w=mix(a.end,a.limit,a.gravel),W2=mix(b.end,b.limit,b.gravel);
      if(w>a.end || W2>b.end)stripe(gravel,a.end,w,b.end,W2,-.01,-.029,
        [0xc6b092,0xdec8a8,0xdec8a8,0xc6b092],[m,a.end,m,w,p,W2,p,b.end]);
      if(w<a.limit || W2<b.limit){
        const points=[W(m,s*w,-.031),W(m,s*a.limit,-.052),W(p,s*b.limit,-.052),W(p,s*W2,-.031)];
        const uv=points.flatMap(([x,,z])=>groundUV(x,z));
        grass.quad(...points,[0xff0000,0x000000,0x000000,0xff0000],uv);
      }
    }
  }
  grid(W,paint);
  rubberLines(scene,course,W,textures.mineral,halfWidth,braking,drive);
  road.finish(scene,asphalt,"Asfalto · Austin",false,true,1630);
  paint.finish(scene,paintMaterial(textures,.21),"Pianos y pintura · Líneas",false,true,1470);
  const enamel=paintMaterial(textures,.325);
  kerbs.finish(scene,enamel,"Pianos y pintura · Austin",false,true,1470);
  border.finish(scene,enamel,"Pianos y pintura · Arcenes",false,true,1470);
  runoff.finish(scene,paintLayer(textures,moisture),"Pianos y pintura · Lone Star",false,true,1660);
  const stone=new THREE.MeshLambertMaterial({map:textures.limestone||textures.mineral,vertexColors:true,side:THREE.DoubleSide});
  stone.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`
      vec3 flakes=texture2D(map,vMapUv*.51).rgb-.502;
      float grade=texture2D(map,vMapUv*.137).g-.51;
      diffuseColor.rgb*=max(.25,.87+2.42*flakes.g+.69*flakes.b+.75*grade);
    `);
  };
  gravel.finish(scene,stone,"Lecho de grava · Austin",false,true,1410);
  grass.finish(scene,ground,"Pradera de los arcenes · Austin",false,true,1390);
  slab.finish(scene,paintMaterial(textures),"Calle de garajes",false,true,980);
  rubber(scene,wear);
  return asphalt;
}
