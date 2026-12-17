import * as THREE from "three";
import { gridPosition } from "../../../utils/trackModel.js";
import { LENGTH, margin, halfWidth, wrap, ease, mix, sample } from "./course.js";
import { paintMaterial, shoulderMaterial, runOffMaterial, safetyMaterial } from "./trackMaterials.js";
import { faces, paintTexture } from "./kit.js";

const blue=0x218bdb, white=0xf5f4eb, sand=0xb9986c;
const kerbs=[
  [207,328,392,559,678,766,856,1012,1190,1348,1510,1665,1864,2113,2120,2240,2305,2345,2370,2470,2600,2640,2675,2840,2880,3052,3109,3189,3305,3488,3812,3915,4040,4155],
  [291,391,424,477,553,653,675,753,779,885,1001,1118,1330,1504,1570,1610,1990,2020,2104,2228,2260,2355,2470,2668,2810,2910,2950,3028,3042,3110,3180,3265,3506,3605,3710,3805,3884,4040,4156,4263],
];
// Hay piano en el interior y también en la salida de varias curvas.
function striped(m,side) {
  const ranges = kerbs[side<0 ? 0 : 1];
  for(let i=0;i<ranges.length;i+=2) if(m>=ranges[i] && m<=ranges[i+1])return true;
  return false;
}

function asphaltMaterial(map,moisture) {
  map.anisotropy=8;
  const mat = new THREE.MeshPhongMaterial({
    map,bumpMap:map,bumpScale:.007,side:THREE.DoubleSide,vertexColors:true,
    specular:0x343b46,shininess:18,
  });
  mat.onBeforeCompile = shader => {
    shader.uniforms.wetTrack = moisture;
    shader.fragmentShader = "uniform vec3 wetTrack;\n" + shader.fragmentShader.replace("#include <map_fragment>", `
      #include <map_fragment>
      vec2 m = vMapUv * vec2(14.5,32.);
      float edge = smoothstep(.33,.51,abs(vMapUv.x-.5));
      float ripple = sin(m.y*.71+m.x*.9) * sin(m.x*3.1+m.y*.13);
      float fleck = .47+.25*sin(m.y*.45+sin(m.x))+.28*ripple;
      // Microtextura del árido y betún que asoma en la trayectoria.
      vec3 grain = texture2D(map, vMapUv * vec2(3.21,4.43)+.217).rgb;
      diffuseColor.rgb = diffuseColor.rgb*.76 + grain*vec3(.39,.425,.465) + vec3(.009,.013,.015);
      // Betún patinado, árido fino y pasadas de la extendedora. Todas las
      // muestras están ligadas a la pista. Los mipmaps filtran las más finas.
      vec2 scuff=vec2(m.x+.027*sin(m.y*.5)+.013*sin(m.y*2.),m.y);
      float strip=texture2D(map,scuff*vec2(.73,.021)).g;
      float mottle=texture2D(map,scuff*vec2(.147,.033)+.132).r;
      float seam=abs(fract(scuff.x*.224+.015*mottle)-.5);
      float contrast=.98+1.83*(strip-.101)+1.4*(mottle-.086);
      float joint=1.-smoothstep(.0,.004+.65*fwidth(seam),seam);
      float coarse=texture2D(map,m*vec2(1.05,.84)+.281).r;
      diffuseColor.rgb*=vec3(1.097,1.048,.972)*(contrast+2.6*(coarse-.089)-.17*joint);
      float wet = wetTrack.x;
      float puddle = smoothstep(.44,.94,fleck+.29*edge) * wet;
      float marbles = smoothstep(.96,1.,fract(sin(dot(floor(m*25.),vec2(17.,29.)))*751.3));
      float fine = 1.-smoothstep(2.,11.,vViewPosition.z);
      diffuseColor.rgb *= 1. + .049*ripple + .09*edge - .24*marbles*edge*fine;
      diffuseColor.rgb *= 1.-.41*wet-.19*puddle;
      float skyLight = pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),4.);
      diffuseColor.rgb += vec3(.32,.43,.54)*skyLight*(wet*.33+puddle*.38);
      if(wetTrack.y>.01 && fine>0.) {
        vec2 g=m*3.4;
        float age=fract(wetTrack.z*3. + fract(sin(dot(floor(g),vec2(19.,127.)))*914.));
        diffuseColor.rgb += .047*wetTrack.y*fine*(1.-age)*(1.-smoothstep(.0,.075,abs(length(fract(g)-.5)-age*.46)));
      }
    `);
  };
  return mat;
}

export function buildRibbon(scene,course,textures,kit,boards,moisture) {
  const road = faces(), paint=faces(), walls=faces(), mesh=faces(), metal=faces();
  const gravel=faces(), shoulder=faces(), tyres=faces(), concrete=faces();
  const asphalt=asphaltMaterial(textures.asphalt,moisture);
  const W=course.world;
  const blueWall=0x237eca;
  const lines=course.line;
  const count=1800;
  const at=(m,side) => {
    const d=wrap(m/LENGTH)*LENGTH, h=halfWidth(d);
    const start=d>4163 || d<305;
    const pit=side<0 && start;
    const wide=margin(d,side);
    const gravel = !pit && wide>22;
    const wall = wide*side;
    const line=lines[Math.round(wrap(m/LENGTH)*course.n)%course.n] || 0;
    return {d,h,wall,gravel,pit,line,wide};
  };
  const raised=(m,off,up=0)=>{
    const p=W(m,off,up);
    p[1]=course.surface(m/LENGTH,off)+up;
    return p;
  };
  for(let i=0;i<count;i++) {
    const m=i*LENGTH/count,n=(i+1)*LENGTH/count;
    const q=at(m,-1),r=at(n,-1);
    const u=i*138/count, v=(i+1)*138/count;
    const whiteBar=i%2===0;
    const band=(batch,l0,l1,r0,r1,h0,h1,col,uv=null,project=W) =>
      batch.quad(project(m,l0,h0),project(m,r0,h1),project(n,r1,h1),project(n,l1,h0),col,uv);
    // El caucho sigue la línea de carrera y cambia de anchura en frenada.
    const lane=[-1,-.58,-.26,0,.26,.58,1];
    const section=(k,t)=>t.h*k+t.line*(1-Math.abs(k))*.84;
    const tones=[0xf7f5ef,0xf5f3ed,0xe3e4e6,0xcacdd2,0xe3e4e6,0xf5f3ed,0xf7f5ef];
    for(let j=0;j<lane.length-1;j++){
      const a=lane[j], b=lane[j+1];
      const l0=section(a,q),l1=section(a,r),r0=section(b,q),r1=section(b,r);
      const U=x=>.5+x/14.5;
      band(road,l0,l1,r0,r1,0,0,[tones[j],tones[j+1],tones[j+1],tones[j]],
        [U(l0),u,U(r0),u,U(r1),v,U(l1),v]);
    }
    for (const side of [-1,1]) {
      const a=side<0?q:at(m,1), b=side<0?r:at(n,1);
      const strip = (l,h,y0,y1,color,end=h) =>
        band(paint,side*(a.h+l),side*(b.h+l),side*(a.h+h),side*(b.h+end),y0,y1,color);
      const curb=striped(m,side);
      const outside=side<0 ? (m<343 || m>390 && m<563 || m>1190 && m<1350 || m>1864 && m<2114 ||
        m>2900 && m<3055 || m>3290 && m<3490) : (m>780 && m<884 || m>2280 && m<2355 || m>3880 && m<4035);
      const isPitWall=side<0 && (m<97 || m>4269);
      const isExit=side<0 && m>=97 && m<274;
      const isEntry=side<0 && m>4163 && m<=4269;
      const runoff=a.gravel || b.gravel;
      const blueExit = d=>mix(8.6,3.85,ease((d-185)/89));
      const pad = isExit ? blueExit(m) : curb ? (outside ? 3.85 : 2.22) : isPitWall ? .15 : .45;
      const nextPad = isExit ? blueExit(n) : pad;
      strip(-.17,.01,.016,.016,white);
      strip(0,pad,-.007,-.009, isEntry ? 0x429883 : isPitWall ? 0x92816d : m>4220 || m<102 ? 0xb69a75 : blue,nextPad);
      if (curb) {
        const c=whiteBar ? white : 0x288ee0;
        if(outside)strip(2.07,pad,.006,.003,0x1896eb,nextPad);
        strip(.01,.20,.012,.046,whiteBar ? 0xd9d8d1 : 0x1d6ca7);
        strip(.20,1.96,.046,.054,c);
        strip(1.96,2.1,.054,.005,whiteBar ? 0xc6c7bd : 0x2167a6);
        if(side>0 && m>4156 && m<4263){
          strip(2.1,3.54,.007,.007,0x087d58);
          if(whiteBar)strip(2.1,3.1,.009,.009,white);
        }
      }
      const leaveOpen=isEntry || (isExit && m>149 && m<249);
      const edge=side*Math.min(a.wide,Math.max(a.h+pad,10.1));
      const end=side*Math.min(b.wide,Math.max(b.h+nextPad,10.1));
      if (isPitWall || leaveOpen || isExit) {
        const paved = d=>mix(-26,-halfWidth(d)-blueExit(d),ease((d-193)/81));
        const l=isExit?paved(m):-26, r=isExit?paved(n):-26;
        band(road,side*a.h,side*b.h,l,r,-.04,-.04,0xb4b8bc,[0,u,1,u,1,v,0,v]);
        if(isExit && m>193) {
          band(paint,l,r,Math.min(l,a.wall),Math.min(r,b.wall),-.04,-.035,sand,null,raised);
        }
        if(isExit && m>112){
          const x=-a.h-pad, z=-b.h-nextPad;
          band(paint,x,z,x+.16,z+.16,.012,.012,white);
        }
      } else {
        const verge=(side>0 && m>3500 && m<3790)?0x8c9a50:runoff ? 0xc3ac87 : 0xbfa86f;
        band(shoulder,side*(a.h+pad),side*(b.h+nextPad),edge,end,-.02,-.025,verge);
        if(runoff)band(gravel,edge,end,a.wall,b.wall,-.025,-.03,0xdccbaf,
          [m,0,m,a.wide-Math.abs(edge),n,b.wide-Math.abs(end),n,0],raised);
        else band(shoulder,edge,end,a.wall,b.wall,-.025,-.03,verge,null,raised);
      }
      if(leaveOpen)continue;
      const guard = (m>1560 && m<(side<0 ? 1885 : 2050) || m>1080 && m<1240 || m>3820 && m<4000) && a.wide<24;
      const wall=(bottom,top,color,target=walls,off=0,uv=null)=>{
        const x=a.wall+off*side,z=b.wall+off*side;
        target.quad(raised(m,x,bottom),raised(n,z,bottom),raised(n,z,top),raised(m,x,top),color,uv);
      };
      const wallHeight=guard? .97:1.13;
      const color= isPitWall || a.wide<21 ? blueWall : i%6<3 ? 0x277eca : 0xf3f4ef;
      const marker=(i%87===1 && !isPitWall) || (side>0 && m>2110 && m<2122);
      wall(-.54,.11,0x434850);
      if(guard) {
        const buffer=side>0 && (m>1575 && m<1588 || m>1948 && m<1960);
        wall(.08,.98,buffer?0xd85a16:0x78838c,metal);
        for(let j=0;j<3;j++)wall(.12+j*.29,.26+j*.29,buffer?0xff7c1f:0xd1d4d1,metal,-.06);
      } else {
        wall(.11,1.13,marker ? 0xff701b:color,isPitWall||a.wide<21?concrete:tyres,
          0,[m,0,n,0,n,1,m,1]);
        band(walls,a.wall,b.wall,a.wall+side*.65,b.wall+side*.65,1.13,1.13,0xa9b8cb,null,raised);
        wall(-.45,1.13,0x616d77,walls,.65);
      }
      if(a.wide<31 || m<650 || m>3260 || m>1880 && m<2270){
        const top=wallHeight+(isPitWall?1.82:2.55);
        wall(wallHeight,top,0xffffff,mesh,.33,[0,0,1.8,0,1.8,1,0,1]);
        if(i%2===0){
          const p=raised(m,a.wall+.33*side,wallHeight-.3);
          const color=isPitWall || m<102 || m>4269 ? 0xb5c5ce:0x78838a;
          const head=[p[0],p[1]+top-wallHeight+.36,p[2]];
          kit.beam(p,head,.089,color);
          kit.beam(head,raised(m,a.wall-.11*side,top+.72),.076,color);
        }
        wall(top-.035,top+.015,0x6e7679,metal,.33);
        wall(top+.69,top+.717,0x7d8b93,metal,-.11);
        if(isPitWall){
          wall(wallHeight+.15,wallHeight+.189,0xaab8c5,metal,.33);
          wall(wallHeight+.78,wallHeight+.842,0xaab8c5,metal,.33);
        }
      }
      if(!guard && ((isPitWall && (m>4269 || m<76)) || (side>0 && (m>4295 || m<95)) || (a.wide>29 && i%58<32))) {
        const left=raised(m,a.wall-.08*side,.12),right=raised(n,b.wall-.08*side,.12);
        boards.push({a:side<0?left:right,b:side<0?right:left,height:1.00,start:i%10===0});
      }
    }
  }
  // Salida de boxes y marcas de la parrilla.
  function rect(m,n,a,b,color,h=.023) {
    paint.quad(W(m,a,h),W(m,b,h),W(n,b,h),W(n,a,h),color);
  }
  for(let i=0;i<36;i++){
    const {gridDistM:d,gridLateralM:o}=gridPosition(i);
    rect(1.1-d,1.24-d,o-.82,o+.82,white);
    for(const s of [-1,1]) rect(.18-d,1.1-d,o+.82*s,o+.69*s,white);
    rect(.78-d,.86-d,o-.19,o+.19,0xfacf40);
  }
  rect(0,.27,-7.2,7.2,white);
  rect(-.09,0,-7.2,7.2,0x252931);
  // Jerez tiene una marca de salida y otra a cuadros para la llegada,
  // bajo el ovni. Esta segunda referencia visual no cambia el cronometraje.
  const finish=85.2;
  rect(finish-.11,finish,-7.2,7.2,white);
  rect(finish+.72,finish+.83,-7.2,7.2,white);
  for(let col=0;col<40;col++)for(let row=0;row<2;row++){
    const x=-7.2+col*.36, start=finish+row*.36;
    rect(start,start+.36,x,x+.36,(row+col)%2?white:0x1b2532);
  }
  for(let i=68;i<97;i++) {
    rect(i,i+1,-8.69,-7.2,0x2496dc,.006);
  }
  for(let i=-218;i<165;i+=5)rect(i,i+5,-20.4,-20.22,white,.005);
  // Marcas de frenada con pequeños desplazamientos entre pasadas.
  for(const [end,side,span] of [[307,-1,125],[564,-1,74],[2097,-1,142],[3017,-1,60],[4002,1,124]]) {
    for(let j=0;j<9;j++){
      const o=side*(2.5+.32*j), len=span*(.42+.47*Math.sin(j*8.2)**2);
      for(let k=0;k<8;k++){
        const d=end-len*(1-k/8)+j*1.35;
        const pos=k=>o-side*.66*(k/8)**2+.08*Math.sin(j+k*.6);
        const c=k<2 || k>=7 ? 0x66696c : 0x44484d;
        paint.quad(W(d,pos(k),.009),W(d,pos(k)+.055,.009),W(d+len/8,pos(k+1)+.055,.009),W(d+len/8,pos(k+1),.009),c);
      }
    }
  }
  // El caucho a la salida de las horquillas sigue el arco de aceleración.
  // Se emplean las mismas estaciones que la calzada para que las marcas
  // también apoyen sobre una rasante que cambia.
  const rubber=faces();
  for(const [start,span,sign] of [[311,102,1],[564,94,1],[2139,127,1],[4059,138,-1]]){
    const step=LENGTH/count;
    for(let j=0;j<7;j++){
      const origin=Math.ceil((start+j*2)/step)*step;
      const end=origin+span*(.61+.28*Math.sin(j*3.93)**2);
      const mark=(d,side)=>{
        const line=sample(lines,d/LENGTH);
        const f=(d-origin)/(end-origin);
        const arc=(.34+.31*j)*(.16+.96*Math.sin(Math.PI*f))+.18*Math.sin(f*6+j);
        const width=(.045+.055*Math.cos(1.33*j)**2)*Math.sin(Math.PI*f);
        return W(d,line-sign*arc+side*width,.014);
      };
      for(let d=origin;d+step<end;d+=step){
        rubber.quad(mark(d,-1),mark(d,1),mark(d+step,1),mark(d+step,-1),0x111823);
      }
    }
  }
  rubber.finish(scene,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,vertexColors:true,
    transparent:true,depthWrite:false,opacity:.23}),"Huellas de aceleración",false,false,320);
  const fence=paintTexture(128,128,(c,w,h)=>{
    c.strokeStyle="rgba(64,78,88,.78)";c.lineWidth=1.5;
    for(let a=-128;a<=256;a+=12){
      c.beginPath();c.moveTo(a,0);c.lineTo(a+128,128);c.moveTo(a,0);c.lineTo(a-128,128);c.stroke();
    }
  });
  road.finish(scene,asphalt,"Asfalto · Jerez",false,true,1350);
  paint.finish(scene,paintMaterial(textures),"Pianos y pintura",false,true,1350);
  gravel.finish(scene,runOffMaterial(textures),"Grava de las escapatorias",false,true,1350);
  shoulder.finish(scene,shoulderMaterial(textures),"Hierba y tierra",false,true,1350);
  concrete.finish(scene,safetyMaterial(textures,true),"Muros",true,true,1150);
  tyres.finish(scene,safetyMaterial(textures,false),"Protecciones de neumáticos",true,true,1150);
  walls.finish(scene,new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true}),"Defensas",true,true,1350);
  metal.finish(scene,new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide}),"Guardarraíles");
  mesh.finish(scene,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,map:fence,transparent:true,opacity:.66,depthWrite:false}),"Malla de protección",false,false,440);
  return asphalt;
}
