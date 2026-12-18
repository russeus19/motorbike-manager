import * as THREE from "three";
import { gridPosition } from "../../../utils/trackModel.js";
import { faces, paintTexture } from "../jerez/kit.js";
import { paintMaterial, shoulderMaterial, runOffMaterial, safetyMaterial } from "../jerez/trackMaterials.js";
import { asphaltMaterial, tyreMarks, catchFence } from "../common/road.js";
import { wrap, ease, mix } from "../common/course.js";
import { LENGTH, CONTROL, TURNS, halfWidth, margin, pitPath } from "./course.js";
import { sponsor, ribbonAt } from "./graphics.js";

const blue=0x1872c6, white=0xf5f6ef, green=0x24b874;
const sections=[
  // Estaciones, anchura y color de la banda que sigue al piano. Solo
  // junto al paso de la curva 5 hay otra hilera antes de la franja verde.
  [[23,221,2.1,blue],[313,431,4.6,blue],[851,1249,2.32,blue],
   [1381,1506,2.32,green],[2161,2265,1.15,blue],[2472,2565,1.46,blue],
   [2626,2723,.21,blue],[2922,3168,2.56,green],[3282,3365,3.8,blue],
   [3540,3697,.28,blue],[3847,4217,2.66,green],[4286,4391,1.9,green]],
  [[237,306,1.12,blue],[1253,1392,.82,blue],[1939,2157,1.95,blue],
   [2282,2480,2.77,blue],[2545,2623,2.84,blue,4.89],[2804,2903,.15,blue],
   [3170,3267,.39,blue],[3387,3514,.56,blue],[3762,3824,3.46,green],[4222,4283,.95,blue]],
];
export function kerb(d,side) {
  return sections[side<0 ? 0:1].find(([a,b])=>d>=a && d<b);
}

// Hay tramos de pintura lisa entre dos pianos. En la última enlazada
// la banda azul cambia a verde justo antes de pisar el vértice derecho.
export function apron(m,s){
  if(s<0){
    if(m>=431 && m<482)return [2.83,green];
    if(m>=2730 && m<2810)return [2.47,blue];
  }else{
    if(m>=2623 && m<2738)return [3.8,green];
    if(m>=3514 && m<3748)return [2.03,blue];
    if(m>=3748 && m<3762)return [5.48,green];
  }
  return null;
}
const signed=m=>(wrap(m/LENGTH+.5)-.5)*LENGTH;

// El carril de boxes rodea C12 por fuera del arcén pintado. La isleta
// verde queda entre la calzada, la vía de desaceleración y el muro.
// El ramal se distingue antes de que las motos empiecen a desviarse.
// Desde el puente hasta la bifurcación, el piano y la banda verde siguen
// entre el asfalto de carrera y esta vía de servicio.
const taper=d=>5.94*ease((d+651)/46);
const separator=d=>halfWidth(d)+2.02+2.66;
function pitEdges(d){
  const {off}=pitPath(d);
  const edge=halfWidth(d);
  const entry=ease((d+497)/78);
  const merge=1-ease((d-119)/99);
  const within=d>-214 && d<135;
  const apron=9.16*ease((d+281)/92);
  const exit=d<-348 ? separator(d)+taper(d):0;
  const far=Math.max(edge+.01,exit,off+4.48*entry,(17.65+apron)*entry*merge);
  const island=within?9.19:Math.max(exit?separator(d):edge+.01,off-4.48*entry);
  return [edge,Math.min(far,island),far];
}
function pitRoad(paint,road,grass,W){
  for(let d=-651;d<219;d++){
    const [a,b,c]=pitEdges(d),[A,B,C]=pitEdges(d+1);
    const strip=(target,l,r,L,R,h,col)=>{
      const u=x=>.5-x/14.5;
      target.quad(W(d,-l,h),W(d,-r,h),W(d+1,-R,h),W(d+1,-L,h),
        col,target===road?[u(l),d/32,u(r),d/32,u(R),(d+1)/32,u(L),(d+1)/32]:null);
    };
    strip(road,b,c,B,C,-.012,0xe4e7e8);
    if(b>a+.01 && d>=-451){
      const island=d<-231 && d>-451;
      strip(island?grass:paint,a,b,A,B,-.018,island?0x89995b:d>125?0x3c9f8c:0x76868a);
    }
    if(d>-605 && d<190){
      strip(paint,b,b+.16,B,B+.16,.012,white);
      strip(paint,c-.16,c,C-.16,C,.012,white);
    }
    if(d>=-598 && d<-584){
      const cross=t=>separator(t)+(t+584)*-.36;
      strip(paint,cross(d),cross(d)+1.08,cross(d+1),cross(d+1)+1.08,.017,white);
    }
    if(d>=-198 && d<150){
      strip(paint,20.23,20.37,20.23,20.37,.009,white);
      if(d%4===0)strip(paint,13.43,13.59,13.43,13.59,.01,0xffdb52);
    }
  }
}

export function buildRibbon(scene,course,textures,kit,moisture){
  const drains=faces(),wear=faces();
  const road=faces(),paint=faces(),concrete=faces(),mesh=faces(),metal=faces();
  const grass=faces(),gravel=faces(),tyres=faces(),signs=new Map();
  const asphalt=asphaltMaterial(textures.asphalt,moisture);
  asphalt.color.setScalar(1.165);
  const W=(d,off=0,h=0)=>{
    const p=course.world(d,off);
    p[1]=course.surface(d/LENGTH,off)+h;
    return p;
  };
  const n=course.n,step=LENGTH/n;
  const lane=[-1,-.64,-.32,-.1,0,.1,.32,.64,1];
  const tone=[0xf1f0eb,0xeaeae6,0xe4e5e4,0xd1d2d1,0xc3c6c8,0xd1d2d1,0xe4e5e4,0xeaeae6,0xf1f0eb];
  function section(m,s){
    const h=halfWidth(m),d=signed(m),left=s<0;
    const pit=left && (d>=-651 && d<=219);
    const wall=left && d>=-185 && d<=121;
    const width=wall?9.2:margin(m,s);
    const outer=left && d>-493 && d<-185 ? Math.max(width,pitPath(d).off+8.6):width;
    // La escapatoria gana anchura progresivamente. Cuando se estrecha
    // el recinto reaparece el césped sin cortar el lecho en perpendicular.
    const paved=left
      ? ease((m-849)/32)*(1-ease((m-1157)/54))
      : ease((m-3726)/32)*(1-ease((m-3811)/27));
    let coverage=ease((outer-18.5)/13.5);
    if(left && m<780)coverage*=ease((m-167)/68)*(1-ease((m-342)/76));
    if(left && m>3863)coverage=mix(coverage,1,ease((m-3863)/40));
    if(!left && m>3820)coverage*=1-ease((m-3834)/85);
    coverage=Math.max(coverage,paved);
    const blend=left && m>1120 && m<1415 ? .52+.12*Math.sin(m*.032)
      :!left && m>2020 && m<2700 ? .69+.119*Math.sin(m*.036) : .48+.126*Math.cos(m*.029);
    let limit=mix(h+3,outer-3.1,blend);
    if(left && m>3858)limit=mix(limit,h,ease((m-3858)/45));
    if(left && m<220)limit=Math.max(limit,pitEdges(d)[2]);
    limit=mix(limit,outer-1.6,paved);
    return {h,pit,wall,outer,coverage,limit,d};
  }
  pitRoad(paint,road,grass,W);
  for(let i=0;i<n;i++){
    const m=i*step,p=m+step,u=i*142/n,v=(i+1)*142/n;
    const mid=m+step*.5;
    const start=course.line[i],end=course.line[(i+1)%n];
    const band=(target,l,r,L,R,y,Y,col,uv=null)=>
      target.quad(W(m,l,y),W(m,r,Y),W(p,R,Y),W(p,L,y),col,uv);
    const asphaltStrip=(l,r,L,R,c,y=0)=>{
      const U=x=>.5+x/14.5;
      band(road,l,r,L,R,y,y,c,[U(l),u,U(r),u,U(R),v,U(L),v]);
    };
    const f=(t,d,line)=>t*halfWidth(d)+line*(1-Math.abs(t))*.85;
    for(let k=0;k<lane.length-1;k++){
      const a=lane[k],b=lane[k+1],A=tone[k],B=tone[k+1];
      asphaltStrip(f(a,m,start),f(b,m,start),f(a,p,end),f(b,p,end),[A,B,B,A]);
    }
    for(const s of [-1,1]){
      const a=section(m,s),b=section(p,s),q=section(mid,s);
      const curb=kerb(mid,s), pit=q.pit, left=s<0;
      const stripe=(l,r,y,h,col)=>band(paint,s*(a.h+l),s*(a.h+r),s*(b.h+l),s*(b.h+r),y,h,col);
      stripe(-.17,.02,.012,.014,white);
      // Las bandas de color cambian entre las zonas de frenada y de salida.
      let pad=.38;
      if(curb){
        const high=i%2===0, color=high?white:blue;
        const edge=!pit || q.d<-186 || q.d>18;
        if(edge){
          // Dos hileras de ranuras integradas en la pieza azul o blanca.
          // No hay canal metálico corrido en los pianos exteriores.
          const inner=TURNS.some(([turn],index)=>index!==1 && turn>=curb[0] && turn<curb[1]);
          const lip=inner?.029:.018;
          const cap=high?.045:.037;
          // Junto a boxes la pintura termina al pie del muro. No puede
          // atravesarlo ni reaparecer por debajo de las torretas del pit lane.
          const span=q.wall?Math.min(2.02,9.17-q.h):2.02, peak=span-.1;
          stripe(.02,.203,.01,lip,color);
          stripe(.203,peak,lip,cap,color);
          stripe(peak,span,cap,.007,high?0xbfc6cf:0x155c9d);
          pad=span+(q.wall?0:curb[2]);
          if(pad>span)stripe(span,pad,.008,.006,curb[3]);
          if(curb[4]){
            stripe(pad,pad+curb[4],.004,.003,green);
            stripe(pad+.1,pad+1.77,.01,.011,high?white:blue);
            pad+=curb[4];
          }
          if(inner){
            band(drains,s*(a.h+.046),s*(a.h+.137),s*(b.h+.046),s*(b.h+.137),
              .014,.024,color,[0,0,1,0,1,1,0,1]);
          }
          // Perfiles cerrados entre bloques. Un labio muy fino proyecta
          // la junta sin dejar ver el terreno al circular a ras del piano.
          if(high)for(const d of [m,p]){
            const side=x=>s*(halfWidth(d)+x);
            paint.quad(W(d,side(.203),lip),W(d,side(peak),cap-.008),
              W(d,side(peak),cap),W(d,side(.203),lip+.001),0xa7acb3);
          }
          const contact=1-ease((Math.abs(s*start-a.h)-.31)/1.97);
          if(contact>.01){
            const fade=new THREE.Color().setScalar(.46+contact*.54);
            band(wear,s*(a.h+.325),s*(a.h+peak-.08),s*(b.h+.325),s*(b.h+peak-.08),
              .046,.056,fade,[0,u*9,1,u*9,1,v*9,0,v*9]);
          }
        }
      }else if(!pit){
        const flat=apron(mid,s);
        if(flat){
          pad=flat[0];
          stripe(.01,pad,.005,.002,flat[1]);
          if(s===-1 && mid<500)stripe(pad-.14,pad,.007,.006,white);
        }else stripe(.01,pad,.004,.001,0x85898b);
      }
      if(pit && q.d<-213){
        // El lecho exterior de C12 se estrecha antes de la torre de boxes.
        const outer=t=>Math.min(t.outer,pitEdges(t.d)[2]);
        const l=outer(a),r=outer(b);
        const x=mix(l,a.outer,1-ease((a.d+262)/49)),z=mix(r,b.outer,1-ease((b.d+262)/49));
        band(gravel,-l,-x,-r,-z,-.023,-.059,0xc79962,[m,0,m,x-l,p,z-r,p,0]);
        if(x<a.outer || z<b.outer)asphaltStrip(-x,-a.outer,-z,-b.outer,0xb4b6b9,-.04);
      }
      if(!pit || q.d>125){
        const edge=t=>Math.min(t.outer-.08,
          Math.max(t.h+pad,t.pit && t.d>123?pitEdges(t.d)[2]:0));
        const l=edge(a),r=edge(b);
        const x=mix(l,Math.max(l,Math.min(a.outer,a.limit)),a.coverage);
        const z=mix(r,Math.max(r,Math.min(b.outer,b.limit)),b.coverage);
        const end=mix(l,a.outer,a.coverage),next=mix(r,b.outer,b.coverage);
        if(x>l || z>r)asphaltStrip(s*l,s*x,s*r,s*z,0xf5f5f2,-.019);
        if(end>x || next>z){
          band(gravel,s*x,s*end,s*z,s*next,-.021,-.051,0xc29868,[m,0,m,end-x,p,next-z,p,0]);
        }
        if(end<a.outer || next<b.outer){
          band(grass,s*end,s*a.outer,s*next,s*b.outer,-.051,-.063,0x869d62);
        }
      }
      const pitWall=q.wall;
      if(pit && !pitWall && q.d>=121 && q.d<192)continue;
      if(pit && !pitWall && q.d>-242 && q.d<-185)continue;
      const outside=(t)=>pitWall?9.2:t.wall?q.outer:t.outer;
      const x=s*outside(a),z=s*outside(b);
      const barrier=(target,lo,hi,col,adj=0,uv=null)=>{
        const X=x+s*adj,Z=z+s*adj;
        target.quad(W(m,X,lo),W(p,Z,lo),W(p,Z,hi),W(m,X,hi),col,uv);
      };
      const plain=pitWall || (q.d>=-178 && q.d<202);
      const steel=!plain && q.outer<24 && !ribbonAt(mid,s);
      const top=steel?1.01:1.19;
      if(steel){
        barrier(metal,-.1,.94,0x546166);
        for(let r=0;r<3;r++) {
          const y=.08+r*.304;
          barrier(metal,y,y+.17,0xb7c4c9,-.08);
          barrier(metal,y+.17,y+.201,0xedf2f3,-.086);
        }
      }else{
        const brand=ribbonAt(mid,s);
        const base=brand?sponsor[brand].color:plain?0x9ca7a9:0x26303b;
        barrier(plain?concrete:tyres,-.34,top,base,0,[m,0,p,0,p,1,m,1]);
        band(concrete,x,x+s*.58,z,z+s*.58,top,top,plain?0xc6cbcf:0x45515c);
        barrier(concrete,-.65,top,0x4d565c,.58);
        if(brand){
          if(!signs.has(brand))signs.set(brand,faces());
          const {span}=sponsor[brand],w=left?1:-1;
          const u=m*w/span,v=p*w/span;
          barrier(signs.get(brand),.115,top-.036,0xffffff,-.025,[u,0,v,0,v,1,u,1]);
        }
        if(!brand && i%85===0)barrier(concrete,.09,top,0xf14f18,-.025);
      }
      const net=(!pitWall || q.d>5 || q.d<-156) && (q.outer<44 || i%120<99);
      if(net){
        const h=top+(pitWall?1.81:2.55);
        barrier(mesh,top,h,0xffffff,.29,[0,0,1.58,0,1.58,1,0,1]);
        barrier(metal,h-.036,h+.014,0x687579,.29);
        barrier(metal,h+.636,h+.671,0x6a7074,-.17);
        if(i%2===0){
          const foot=W(m,x+s*.29,top-.19),tip=W(m,x+s*.29,h);
          kit.beam(foot,tip,.084,0x697984);
          kit.beam(tip,W(m,x-s*.17,h+.66),.084,0x64747e);
        }
      }
    }
  }
  // Se dibujan las ranuras sobre una sola cinta para que el filtrado
  // de mipmaps las funda con el piano a distancia.
  const slits=paintTexture(64,512,c=>{
    c.fillStyle="#f8f8f8";c.fillRect(0,0,64,512);
    for(let i=0;i<8;i++){
      const y=i*64;
      for(const x of [18,43]){
        c.fillStyle="#c3c6c8";c.fillRect(x-5,y+9,11,46);
        c.fillStyle="#63676c";c.fillRect(x-3,y+10,7,43);
        c.fillStyle="#404348";c.fillRect(x-3,y+11,4,36);
      }
    }
  });
  drains.finish(scene,new THREE.MeshLambertMaterial({side:THREE.DoubleSide,map:slits,vertexColors:true}),
    "Ranuras de los pianos",false,true,180);
  let seed=751;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  const streaks=paintTexture(256,512,c=>{
    for(let i=0;i<1300;i++){
      const x=rand()**2*254,y=rand()*525,len=rand()*91;
      c.strokeStyle="rgba(22,25,27,"+(.02+rand()*.22)+")";c.lineWidth=.2+rand()*2.2;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+len*.018,y+len);c.stroke();
    }
  });
  wear.finish(scene,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,map:streaks,transparent:true,
    depthWrite:false,opacity:.74,vertexColors:true}),"Caucho sobre los pianos",false,false,240);
  const rect=(m,p,a,b,col,h=.02)=>paint.quad(W(m,a,h),W(m,b,h),W(p,b,h),W(p,a,h),col);
  for(let i=0;i<36;i++){
    const {gridDistM:d,gridLateralM:o}=gridPosition(i);
    rect(1.13-d,1.28-d,o-.88,o+.88,white);
    for(const s of [-1,1])rect(-.22-d,1.13-d,o+.88*s,o+.74*s,white);
    rect(.77-d,.91-d,o-.18,o+.18,0xf4c342);
  }
  // Marca transversal que corta la pintura verde antes del brazo de la 8.
  rect(3038.7,3039.19,-18.95,-6.03,white,.056);
  rect(0,.35,-7.5,7.5,white);
  rect(CONTROL,CONTROL+.43,-7.5,7.5,white);
  rect(CONTROL-.07,CONTROL,-7.5,7.5,0x272c2f);
  // Marcas de límite de 60 km/h, línea blanca de fusión y tachones amarillos.
  for(const d of [CONTROL-9,127])rect(d,d+.29,-21,-10.2,white);
  for(let i=-157;i<101;i+=6)rect(i,i+.35,-8.7,-8.34,0xf6de5b);
  tyreMarks(scene,course,paint,n,
    [[220,-1,134],[1212,-1,181],[2141,1,153],[2466,1,91],[3161,-1,86],[3381,-1,59],[4196,-1,151]],
    [[242,114,1],[1264,162,1],[2175,141,-1],[2491,97,-1],[3188,92,1],[3402,130,1],[4229,104,1]]);
  road.finish(scene,asphalt,"Asfalto · Buriram",false,true,1540);
  paint.finish(scene,paintMaterial(textures),"Pianos y pintura · Buriram",false,true,1350);
  gravel.finish(scene,runOffMaterial(textures),"Lecho de grava ocre",false,true,1350);
  grass.finish(scene,shoulderMaterial(textures),"Hierba de los arcenes",false,true,1340);
  tyres.finish(scene,safetyMaterial(textures,false),"Neumáticos de protección",true,true,1300);
  concrete.finish(scene,safetyMaterial(textures,true),"Hormigón de las defensas",true,true,1300);
  metal.finish(scene,new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide}),"Acero galvanizado",false,true,900);
  mesh.finish(scene,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,map:catchFence(),transparent:true,
    opacity:.64,depthWrite:false}),"Redes de seguridad",false,false,445);
  for(const [key,batch] of signs){
    const map=paintTexture(1024,192,sponsor[key].draw);
    batch.finish(scene,new THREE.MeshLambertMaterial({side:THREE.DoubleSide,map}),"Banda de pista · "+key,false,true,845);
  }
  return asphalt;
}
