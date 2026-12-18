import * as THREE from "three";
import { paintTexture, randomFrom, sectors } from "../jerez/kit.js";
import { shadeField, flora } from "../jerez/flora.js";
import { illuminate } from "../common/sky.js";
import { ease, mix, wrap } from "../common/course.js";
import { ORIGIN, LENGTH } from "./axis.js";
import { margin } from "./course.js";
import { daylight, skyDome } from "./sky.js";
import { grove } from "./vegetation.js";

export const serviceRoutes=[
  [[-695,-116],[-389,-109],[224,-107],[660,-103],[813,-115],[978,-151]],
  [[-694,-147],[-377,-139],[160,-137],[629,-138],[847,-147],[975,-189]],
  [[-685,-162],[-371,-155],[188,-154],[647,-157],[869,-171],[943,-186]],
  [[-590,-106],[-592,116],[-543,236],[-211,381],[114,468],[514,535],[730,443],[952,207],[971,-104]],
  [[-339,68],[-287,57],[-42,57],[-26,29],[-17,18]],
  [[-339,108],[-214,112],[-110,118],[-59,145],[-44,163],[-18,169]],
  [[-400,94],[-247,148],[-151,172],[-26,238]],
  [[78,52],[249,62],[354,64],[491,45],[561,48]],
  [[213,147],[271,158],[395,178],[430,168]],
];

function fields(course){
  const rand=randomFrom(19878);
  const texture=paintTexture(2048,2048,c=>{
    c.save();c.translate(...ORIGIN);
    function route(points,width,color){
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.lineJoin="round";c.lineCap="round";
      for(const [x,z] of points)c.lineTo(x,z);
      c.stroke();
    }
    const bounds=[[-616,-113],[649,-116],[824,-63],[863,40],[879,192],[766,325],[553,443],
      [364,486],[182,493],[66,466],[-172,398],[-422,378],[-606,293],[-616,-113]];
    c.fillStyle="#727f42";c.beginPath();
    for(const [x,z] of bounds)c.lineTo(x,z);
    c.fill();
    c.save();c.clip();
    // Grandes manchas de suelo ferroso. Las franjas de siega atraviesan la
    // herbácea pero se detienen en boxes y en los caminos pavimentados.
    for(let i=0;i<162;i++){
      const x=-591+rand()*1418,z=-104+rand()*545;
      const r=6+rand()*44;
      const color=rand()<.48?"#a44f2d":"#385636";
      const falloff=c.createRadialGradient(x,z,0,x,z,r);
      falloff.addColorStop(0,color+"91");falloff.addColorStop(1,color+"00");
      c.fillStyle=falloff;c.fillRect(x-r,z-r,r*2,r*2);
    }
    for(let i=-131;i<=460;i+=11){
      route([[-620,i],[-123,i+25],[532,i-46],[859,i+4]],5.64,"#fceeaa0a");
    }
    for(let j=0;j<8516;j++){
      const x=rand()*1500-595,z=rand()*598-93;
      const ell=(x,y,w,h,tint)=>{
        c.fillStyle=tint;c.beginPath();c.ellipse(x,y,w,h,.001,0,6.29);c.fill();
      };
      if(j%3===0)ell(x,z,rand()*18,rand()*10,"#a854342c");
      ell(x,z,rand()*6.2,rand()*4,"#461f1d24");
    }
    for(const [x,z,w,h] of [[-378,45,321,106],[-43,27,64,116],
      [-433,-102,1087,69],[211,125,133,18],[18,44,432,21]]){
      c.fillStyle="#a65c38";c.fillRect(x,z,w,h);
    }
    c.fillStyle="#afa18b";c.fillRect(-339,12,339,110);
    c.fillStyle="#7f7e71";c.fillRect(-369,76,108,67);
    route([[-403,-77],[-265,-79],[-66,-76],[59,-65],[351,-67],[640,-72]],8,"#9e8d73");
    route([[-572,97],[-561,18],[-535,-51],[-401,-77]],7,"#937a5f");
    route([[-537,210],[-411,276],[-299,321],[-199,344]],6,"#8d765b");
    for(let x=-370;x<622;x+=6.12)route([[x,-91],[x,-85]],.35,"#d1af82");
    for(const [x,z,r] of [[592,39,13],[552,364,16],[57,347,15],[206,277,12],
      [496,143,12],[-78,150,13],[-117,130,17],[-404,246,11]]){
      route([[x-r,z-3],[x+r,z+3]],11,"#927456");
    }
    route([[-362,76],[-235,86],[-121,87],[-23,97]],16,"#8a847a");
    for(let k=0;k<8;k++)route([[-343,78+4*k],[-331,78+4*k]],.38,"#dbceab");
    // Pasillos de tierra de la organización a ambos lados de los muros.
    for(const side of [-1,1]){
      const points=[];
      for(let d=0;d<LENGTH;d+=3.4){
        const off=margin(d,side)+6.9;
        const [x,,z]=course.world(d,off*side);
        points.push([x-ORIGIN[0],z-ORIGIN[1]]);
      }
      const parts=side<0?[points.concat([points[0]])]:[points.slice(59,849)];
      for(const p of parts){
        route(p,19.5,"#a158324c");route(p,14.4,"#9f4d2ec5");route(p,9.5,"#995f45");
        for(let i=0;i<p.length-8;i+=3){
          const q=p.slice(i,i+7);
          route(q,11.38+rand()*9,rand()<.6?"#ae4e2f42":"#7739214a");
        }
        route(p,6.32,"#625852");route(p,5.54,"#706861");
      }
    }
    serviceRoutes.forEach((v,i)=>{
      if(i>=1 && i<=3)return;
      const w=i<4?i===0?8.7:11.35:5.59;
      route(v,w+4.8,i<4?"#9b7955":"#a56443");route(v,w,"#464d52");route(v,w-.8,"#666766");
      if(i<4)route(v,.37,"#dfd5ba");
    });
    for(let i=0;i<1842;i++){
      const x=-632+rand()*1455,z=-115+rand()*541;
      route([[x,z],[x+rand()*6.41,z+rand()*2.2]],1.54+rand()*1.41,rand()<.5?"#a5593427":"#3f402428");
    }
    for(let j=0;j<17600;j++){
      const x=rand()*2070-764,z=rand()*2029-386;
      c.fillStyle=rand()<.5?"#fbce920e":"#19231612";c.fillRect(x,z,rand()*10,rand()*5);
    }
    c.restore();
    c.restore();
  });
  texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;
  return texture;
}
function fieldMaterial({turf,detail,mineral,region},shadows,course){
  const map=fields(course);
  map.anisotropy=4;
  const mat=new THREE.MeshLambertMaterial({map,vertexColors:true});
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{region:{value:region},soil:{value:mineral},contactMap:{value:shadows.texture},grassMap:{value:turf},grain:{value:detail}});
    shader.fragmentShader="uniform sampler2D region,soil,contactMap,grassMap,grain;\n"+shader.fragmentShader.replace("#include <map_fragment>",`
      vec2 m=vec2(vMapUv.x,1.-vMapUv.y)*2048.;
      vec2 jitter=texture2D(soil,m*.052).rg+texture2D(grain,m*.19).rg-vec2(1.01);
      vec4 venue=texture2D(map,vMapUv+.00137*jitter);
      vec2 uvArea=(m+vec2(672.,1000.))/3072.;
      vec3 blocks=texture2D(region,vec2(uvArea.x,1.-uvArea.y)).rgb;
      float farField=smoothstep(.416,.493,max(abs(uvArea.x-.5),abs(uvArea.y-.5)));
      vec3 city=mix(blocks,vec3(.105,.142,.072),farField);
      diffuseColor.rgb*=mix(city,venue.rgb,venue.a);
      vec2 occ=vec2((m.x-76.)/2048.,1.-m.y/1792.);
      float shadow=texture2D(contactMap,occ).a;
      float grass=texture2D(grassMap,m*.019).g;
      float grains=texture2D(grain,m*.224).r;
      float grain2=texture2D(soil,m*.041).g;
      float warm=texture2D(soil,m*.00771).r;
      float meadow=clamp((diffuseColor.g-diffuseColor.b)*4.7,0.,1.);
      float red=1.-smoothstep(.0,.11,diffuseColor.g-diffuseColor.r*.59);
      float shift=.55*(grains-.45)+.78*(grain2-.565)+.63*(warm-.56);
      vec3 dust=vec3(.22,.136,.07)*max(.0,warm-.59);
      diffuseColor.rgb*=max(.34,1.+shift+meadow*1.63*(grass-.187));
      diffuseColor.rgb+=dust*meadow;
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.09,.98,.89),red);
      diffuseColor.rgb*=1.-.49*shadow;
    `);
  };
  mat.addEventListener("dispose",()=>shadows.texture.dispose());
  return mat;
}


export function landscape(scene,course,textures,moisture,renderer){
  const shadows=shadeField();
  const rand=randomFrom(806);
  function heightAt(x,z,p=course.nearest(x,z)){
    const u=x-ORIGIN[0],v=z-ORIGIN[1];
    const radius=Math.hypot(u-96,v-150);
    const farm=2.1+2.67*Math.sin(.014*x+.008*z)+1.03*Math.sin(.012*z);
    const hill=22+13*Math.cos(x*.009+z*.007)+28*Math.sin(z*.004+x*.003);
    const far=mix(farm,hill,ease((radius-854)/715));
    let y=course.ground(x,z,p);
    if(u>-384 && u<156 && v>0 && v<84){
      const blend=ease((u+384)/44)*(1-ease((u-124)/32))*(1-ease((v-47)/37));
      y=mix(y,course.height(wrap(u/LENGTH)),blend);
    }
    // Aterrazamiento bajo las tres gradas de la frenada y ribera de C3.
    const bank=ease((u-719)/81)*ease((v+73)/44)*(1-ease((v-297)/125));
    if(p && p.off<0)y+=bank*ease((p.d-margin(p.f*LENGTH,-1)-3)/28)*1.5;
    return mix(y,far,ease((radius-754)/430))-.237;
  }
  const nx=352,nz=196;
  const grid=new THREE.PlaneGeometry(1,1,nx,nz);
  const {position,uv}=grid.attributes,colors=[];
  const warp=(t,n)=>t*4.64+Math.sign(t)*Math.pow(Math.max(Math.abs(t)-n*.5+22,0)/22,3)*3480;
  const X=Array.from({length:nx+1},(_,i)=>ORIGIN[0]+111+warp(i-nx/2,nx));
  const Z=Array.from({length:nz+1},(_,i)=>ORIGIN[1]+166+warp(i-nz/2,nz));
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const slot=j*(nx+1)+i,x=X[i],z=Z[j],p=course.nearest(x,z);
    const y=heightAt(x,z,p);
    const outer=ease((Math.hypot(x-865,z-558)-792)/672);
    const v=(.936+.11*rand())*(1-.225*outer);
    position.setXYZ(slot,x,y,z);uv.setXY(slot,x/2048,1-z/2048);
    colors.push(v,v,v);
  }
  grid.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));grid.computeVertexNormals();
  const mesh=new THREE.Mesh(grid,fieldMaterial(textures,shadows,course));
  mesh.name="Explanada y colinas de Goiânia";mesh.receiveShadow=true;
  sectors(scene,mesh,255);
  const cover=flora(scene,heightAt,shadows,textures.mineral);
  grove(scene,cover,course,heightAt,shadows);
  cover.finish();
  const light=illuminate(scene,moisture,renderer,daylight,.72,skyDome(textures));
  return {light,heightAt,shadows,sunlight:daylight};
}
