import assert from "node:assert/strict";
import * as THREE from "three";
import { placeRider } from "../src/utils/trackModel.js";

export function testVenue({circuit,track,sample,build,director,sky,net}){
  // Construimos las mallas reales. Las texturas de los rótulos no hacen falta
  // para cruzar un rayo entre el objetivo y el piloto en Node.
  const scene=new THREE.Scene();
  const maps=Object.fromEntries(["asphalt","mineral","canopy","shadeMap","turf","detail"].map(k=>[k,new THREE.Texture()]));
  const gradient=()=>({addColorStop(){}});
  const ink=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{
    get:(object,key)=>object[key] ?? (()=>{}),
  });
  const doc=globalThis.document, width=globalThis.innerWidth;
  try {
    globalThis.document={
      createElementNS:()=>({addEventListener(){}}),
      createElement:()=>({getContext:()=>ink}),
    };
    globalThis.innerWidth=1024;
    build(scene,circuit,maps,null,{capabilities:{maxTextureSize:8192},shadowMap:{}});
  } finally {
    if(doc===undefined)delete globalThis.document;
    else globalThis.document=doc;
    if(width===undefined)delete globalThis.innerWidth;
    else globalThis.innerWidth=width;
  }
  scene.updateMatrixWorld();
  const blockers=[];
  scene.traverse(o=>{
    if(!o.isMesh || o.name===sky)return;
    if(!o.material.transparent || o.name===net)blockers.push(o);
  });
  const camera=new THREE.PerspectiveCamera(), direct=director(circuit,track,camera);
  const ray=new THREE.Raycaster(), look=new THREE.Vector3(), hits=[];
  function check(d,mode,size,{focus=circuit.project(sample(d).ref),orbit}={}) {
    const {pit}=direct({rows:[focus],focusId:focus.id,mode,orbit,fill:true},size,0);
    const row=placeRider(circuit,focus,pit);
    look.set(row.x*circuit.metersPerUnit,circuit.height(row.trackProgress)+.76,row.y*circuit.metersPerUnit);
    look.sub(camera.position);
    ray.far=look.length()-.25;
    ray.set(camera.position,look.normalize());
    hits.length=0;
    ray.intersectObjects(blockers,false,hits);
    const obj=hits[0]?.object;
    assert.ok(!obj,mode+" "+size.w+" px en "+d+" m, obstrucción de "+(obj?.name || obj?.parent.name));
  }

  return {scene,check,blockers};
}
