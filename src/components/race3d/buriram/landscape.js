import * as THREE from "three";
import { paintTexture, randomFrom, sectors } from "../jerez/kit.js";
import { shadeField, flora } from "../jerez/flora.js";
import { illuminate } from "../common/sky.js";
import { ease, mix } from "../common/course.js";
import { ORIGIN } from "./axis.js";
import { reservoirs } from "./water.js";
import { grove } from "./vegetation.js";

// Parcelas, accesos, estacionamientos y rondas de servicio. Se dibujan en
// coordenadas del recinto, sin red ni fotografía de satélite incorporada.
function fields(){
  const rand=randomFrom(19878);
  const texture=paintTexture(2048,2048,(c,w,h)=>{
    c.fillStyle="#596936";c.fillRect(0,0,w,h);
    const palette=["#4d5e36","#767e46","#988653","#8f7b50","#586c3a","#78823e","#626733","#687d3b"];
    const pick=()=>palette[Math.floor(rand()*palette.length)];
    c.translate(...ORIGIN);
    c.save();c.rotate(-.246);
    for(let i=-9;i<18;i++)for(let j=-14;j<18;j++){
      const x=i*112,z=j*79;
      c.fillStyle=pick();c.fillRect(x+1,z+1,110,77);
      const n=1+Math.floor(rand()*4);
      for(let k=0;k<n;k++){
        c.fillStyle=pick();c.fillRect(x+2+k*111/n,z+2,111/n-1,75);
      }
      c.fillStyle=rand()<.72?"#3a53242b":"#d6b26f27";
      for(let k=0;k<14;k++)c.fillRect(x+1,z+2+k*5.4,110,1.77);
    }
    c.restore();
    function poly(points,col){
      c.fillStyle=col;c.beginPath();points.forEach(([x,z])=>c.lineTo(x,z));
      c.closePath();c.fill();
    }
    function route(points,width,col){
      c.beginPath();points.forEach(([x,z])=>c.lineTo(x,z));
      c.strokeStyle=col;c.lineWidth=width;c.lineCap="round";c.lineJoin="round";c.stroke();
    }
    const edge=[[-136,-132],[-113,-202],[535,-251],[646,-83],[916,977],[854,1096],[613,1148],
      [527,842],[170,825],[155,552],[-112,84]];
    poly(edge,"#758240");
    poly([[61,-70],[31,-219],[388,-234],[395,-76]],"#969188");
    poly([[637,-24],[751,361],[670,399],[581,21]],"#a9926b");
    poly([[397,775],[609,621],[648,851],[535,864]],"#a39a78");
    poly([[-112,-57],[483,-141],[536,-46],[32,-23]],"#989b92");
    poly([[20,-21],[330,-28],[394,-68],[411,-221],[32,-220]],"#797d7d");
    poly([[120,304],[127,275],[275,284],[394,306],[423,361],[435,455],[399,372],[319,322]],"#758c40");
    poly([[642,180],[762,391],[790,496],[715,517]],"#9c8653");
    for(const [x,z,r,u,col] of [[-60,-163,332,58,"#978779"],[659,-28,392,53,"#86785c"],
      [751,373,197,38,"#b49565"],[407,799,230,54,"#a49576"],[821,839,144,31,"#879344"]]){
      c.fillStyle=col;
      c.fillRect(x,z,r,u);
      c.fillStyle="#d0cabc88";
      for(let i=0;i<r;i+=3.1)c.fillRect(x+i,z,.25,6);
    }
    // Vegetación irregular sobre las lindes y márgenes de los arrozales.
    for(let i=0;i<2700;i++){
      const x=rand()*2030-550,z=rand()*2030-490;
      c.fillStyle=rand()<.48?"#1d4b211c":"#85633018";
      c.beginPath();c.ellipse(x,z,17+rand()*79,4+rand()*28,-.35+rand()*.7,0,Math.PI*2);c.fill();
    }
    c.fillStyle="#a0b05622";
    for(let z=20;z<926;z+=11)c.fillRect(-10,z,670,5.51);
    // Asfalto de enlace de la variante corta y vía de emergencia.
    const roads=[
      [edge.concat([edge[0]]),7.5],
      [[[596,121],[605,158],[637,254],[665,386],[692,511],[724,579],[784,785],[840,924],[854,982]],5.8],
      [[[593,485],[587,455],[590,443],[600,450]],5.05],
      [[[362,309],[389,327],[457,527],[504,583],[550,604],[634,842]],5.2],
      [[[228,382],[242,419],[328,465],[355,537],[349,596],[341,648],[394,626],[453,580],[419,445],[384,336],[341,307],[245,305],[218,348],[228,382]],4.31],
      [[[192,149],[210,109],[246,122],[426,187],[445,214],[381,223],[217,219],[192,178],[192,149]],4.33],
      [[[-207,-67],[-140,-54],[54,-51],[94,-59],[134,-78],[462,-78],[535,-31],[622,258]],10],
      [[[17,-401],[54,-317],[58,-195],[73,-162],[420,-208],[557,-321]],11.6],
      [[[184,-338],[211,-251],[334,-243],[527,-266],[606,-213],[735,-22],[831,350],[869,591],[883,863]],13],
      [[[-460,911],[-201,804],[183,837],[389,852],[501,846],[648,1138],[848,1131],[953,1284]],12],
      [[[288,748],[387,751],[490,715],[590,639],[704,595]],6],
    ];
    for(const [road,width] of roads){
      route(road,width+2.9,"#bcaf8c");
      route(road,width,"#616866");
      if(width>8)route(road,.37,"#dfd5ba");
    }
    for(let z=-220;z<-68;z+=30)route([[18,z],[458,z]],8.1,"#575e61");
    for(let j=0;j<12400;j++){
      const x=rand()*2070-550,z=rand()*2029-490;
      c.fillStyle=rand()<.5?"#e1ba860d":"#2030280b";c.fillRect(x,z,rand()*13,rand()*7);
    }
  });
  return texture;
}

function fieldMaterial({turf,detail,mineral},shadows){
  const map=fields();
  map.anisotropy=4;
  const mat=new THREE.MeshLambertMaterial({map,vertexColors:true});
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{soil:{value:mineral},contactMap:{value:shadows.texture},grassMap:{value:turf},grain:{value:detail}});
    shader.fragmentShader="uniform sampler2D soil,contactMap,grassMap,grain;\n"+shader.fragmentShader.replace("#include <map_fragment>",`
      #include <map_fragment>
      vec2 m=vec2(vMapUv.x,1.-vMapUv.y)*2048.;
      vec2 occ=vec2((m.x-76.)/2048.,1.-m.y/1792.);
      float shadow=texture2D(contactMap,occ).a;
      float grass=texture2D(grassMap,m*.019).g;
      float grains=texture2D(grain,m*.224).r;
      float grain2=texture2D(soil,m*.041).g;
      float warm=texture2D(soil,m*.00771).r;
      float meadow=clamp((diffuseColor.g-diffuseColor.b)*4.7,0.,1.);
      float shift=.55*(grains-.45)+.78*(grain2-.565)+.63*(warm-.56);
      vec3 dust=vec3(.22,.136,.07)*max(.0,warm-.59);
      diffuseColor.rgb*=max(.34,1.+shift+meadow*1.63*(grass-.187));
      diffuseColor.rgb+=dust*meadow;
      diffuseColor.rgb*=1.-.49*shadow;
    `);
  };
  mat.addEventListener("dispose",()=>shadows.texture.dispose());
  return mat;
}

export function landscape(scene,course,textures,moisture,renderer,kit){
  const shadows=shadeField();
  const water=reservoirs(scene,course,textures,moisture);
  const rand=randomFrom(316);
  function heightAt(x,z,p=course.nearest(x,z)){
    const outer=ease((Math.hypot(x-930,z-920)-895)/920);
    const farm=2+.86*Math.sin(.014*x+.008*z)+1.03*Math.sin(.012*z);
    const y=course.ground(x,z,p);
    const flat=ease((507-z)/54)*(1-ease((Math.abs(x-725)-450)/146));
    return mix(mix(y,0,flat),farm,outer)-.19;
  }
  const size=280;
  const grid=new THREE.PlaneGeometry(1,1,size,size);
  const {position,uv}=grid.attributes,colors=[];
  const warp=t=>t*5.58+Math.sign(t)*Math.pow(Math.max(Math.abs(t)-112,0)/28,3)*4250;
  const axis=Array.from({length:size+1},(_,i)=>warp(i-size/2));
  for(let j=0;j<=size;j++)for(let i=0;i<=size;i++){
    const slot=j*(size+1)+i,x=945+axis[i],z=965+axis[j];
    const lake=water(x,z),p=course.nearest(x,z);
    const y=lake?lake.level-.63:heightAt(x,z,p);
    const outer=ease((Math.hypot(x-900,z-900)-780)/611);
    const v=(.94+.115*rand())*(1-.2*outer);
    position.setXYZ(slot,x,y,z);uv.setXY(slot,x/2048,1-z/2048);
    colors.push(v,v,v);
  }
  grid.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));grid.computeVertexNormals();
  const mesh=new THREE.Mesh(grid,fieldMaterial(textures,shadows));
  mesh.name="Llanura de Buriram";mesh.receiveShadow=true;
  sectors(scene,mesh,255);
  const cover=flora(scene,heightAt,shadows,textures.mineral);
  grove(scene,kit,cover,water,course,heightAt,shadows);
  cover.finish();
  const sunlight=new THREE.Vector3(-.442,.773,.584).normalize();
  const light=illuminate(scene,moisture,renderer,sunlight,.83);
  return {light,heightAt,shadows,sunlight};
}
