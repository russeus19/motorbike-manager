import * as THREE from "three";
import { randomFrom } from "./kit.js";

// Una malla compartida de poca densidad por postura. Solo el tejido recibe
// el color del equipo. Las botas, orejeras, piel y bandas siguen independientes.
function uniform(radio,official,far=false) {
  const pos=[],rgb=[],idx=[],fabric=[];
  const rubber=0x18202d,white=0xe5e8e7,skin=0xc88d66,trim=0x9ca7b4;
  const up=new THREE.Vector3(0,1,0),tint=new THREE.Color();
  function shape(geo,move,scale,color,rotation){
    const base=pos.length/3, a=geo.attributes.position;
    geo.scale(...scale);
    if(rotation)geo.applyQuaternion(rotation);
    geo.translate(...move);
    tint.set(color??white);
    for(let i=0;i<a.count;i++){
      pos.push(a.getX(i),a.getY(i),a.getZ(i));
      rgb.push(tint.r,tint.g,tint.b);
      fabric.push(color===undefined?1:0);
    }
    for(const n of geo.index.array)idx.push(base+n);
    geo.dispose();
  }
  function limb(a,b,r,s,color,thin=1){
    const v=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const d=v.length(),q=new THREE.Quaternion().setFromUnitVectors(up,v.normalize());
    shape(new THREE.CylinderGeometry(s,r,d,far?4:7,1,far),a.map((x,i)=>(x+b[i])/2),[thin,1,1],color,q);
  }
  const rounded=(p,scale,col)=>shape(new THREE.SphereGeometry(1,far?5:8,far?3:5),p,scale,col);
  for(const s of [-1,1]){
    const x=s*.059,z=.132*s;
    rounded([x+.043,.074,z],[.164,.075,.091],rubber);
    limb([x,.088,z],[x*.5+.019,.469,s*.119],.068,.086,official?undefined:rubber);
    limb([x*.5+.019,.448,s*.119],[-.008,.929,s*.102],.087,.116,official?undefined:rubber);
    if(official)limb([x*.73,.256,z],[x*.7,.308,z],.081,.086,white);
  }
  rounded([0,.903,0],[.159,.162,.225],official?undefined:rubber);
  limb([0,.90,0],[.005,1.364,0],.198,.248,undefined,.62);
  limb([.005,1.361,0],[.008,1.483,0],.248,.174,undefined,.62);
  limb([0,1.054,0],[0,1.054+(official?.069:.032),0],.222,.228,official?white:rubber,.654);
  limb([0,1.455,0],[0,1.548,0],.098,.089,skin);
  rounded([.029,1.632,0],[.121,.158,.115],skin);
  rounded([.052,1.666,0],[.113,.036,.122],rubber);
  rounded([.015,1.73,0],[.137,.103,.133],official?white:rubber);
  rounded([.151,1.722,0],[.102,.016,.105],official?white:rubber);
  for(let s of [-1,1]){
    const active=radio&&s===1;
    const shoulder=[.017,1.385,s*.216],joint=[.059,1.084,s*.263];
    const hand=active?[.173,1.319,s*.149]:[.176,.862,s*.213];
    rounded(shoulder,[.09,.092,.089]);
    limb(shoulder,joint,.091,.069);
    rounded(joint,[.073,.076,.073]);
    limb(joint,hand,.072,.047,official?undefined:skin);
    rounded(hand,[.052,.063,.051],skin);
    limb([.034,1.264,s*.238],[.039,1.23,s*.243],.085,.085,white);
    if(!official){
      rounded([.013,1.632,s*.118],[.058,.083,.045],trim);
      rounded([.013,1.632,s*.143],[.046,.059,.043],rubber);
    }
  }
  if(radio){
    shape(new THREE.BoxGeometry(),[.174,1.39,.149],[.077,.148,.053],rubber);
    limb([.163,1.44,.149],[.138,1.56,.149],.01,.008,rubber);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(rgb,3));
  geo.setAttribute("cloth",new THREE.Float32BufferAttribute(fabric,1));
  geo.setIndex(idx);geo.computeVertexNormals();
  return geo;
}

export function personnel(scene,tileSize=0){
  const rand=randomFrom(85489);
  const groups=[[],[],[],[]];
  const mat=new THREE.MeshLambertMaterial({vertexColors:true});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader="attribute float cloth;\n"+shader.vertexShader.replace("#include <color_vertex>",
      "vColor=color*mix(vec3(1.),instanceColor,cloth);");
  };
  function add(x,y,z,a,c,official=false){
    const k=(official?2:0)+(rand()<.36?1:0);
    groups[k].push({x,y,z,a,c});
  }
  function finish(){
    const t=new THREE.Object3D(),color=new THREE.Color();
    groups.forEach((all,k)=>{
      if(!all.length)return;
      const high=uniform(k%2,k>=2),low=tileSize?uniform(k%2,k>=2,true):null;
      const tiles=new Map();
      for(const row of all){
        const id=tileSize?Math.floor(row.x/tileSize)+100*Math.floor(row.z/tileSize):0;
        if(!tiles.has(id))tiles.set(id,[]);
        tiles.get(id).push(row);
      }
      for(const g of tiles.values()){
        const crew=new THREE.InstancedMesh(high,mat,g.length);
        crew.name=k>=2?"Comisarios de pista":"Equipos de boxes";
        g.forEach(({x,y,z,a,c},i)=>{
          t.position.set(x,y,z);
          t.rotation.y=-a+.41*(rand()-.5);
          t.scale.setScalar(.925+rand()*.106);
          t.updateMatrix();
          crew.setMatrixAt(i,t.matrix);
          crew.setColorAt(i,color.set(c));
        });
        crew.castShadow=crew.receiveShadow=true;
        scene.add(crew);
        if(low){
          // Mismo uniforme, pose y color. A distancia se reducen las caras
          // que forman las botas, extremidades, cascos y auriculares.
          crew.computeBoundingBox();
          const far=new THREE.InstancedMesh(low,mat,g.length);
          far.name=crew.name+" · fondo";
          far.instanceMatrix=crew.instanceMatrix;
          far.instanceColor=crew.instanceColor;
          far.visible=false;far.receiveShadow=true;
          crew.userData.sector={box:crew.boundingBox,range:1190};
          crew.userData.alternate=far;
          scene.add(far);
        }
      }
    });
  }
  return {add,finish};
}
