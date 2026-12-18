import * as THREE from "three";
import { shell } from "./seat.js";
import { faces, randomFrom } from "../jerez/kit.js";
import { crowdMaterial } from "./crowd.js";

const zinc=0xb3b6b5,steel=0x5d686b,concrete=0xbeb9b0;

// Butacas cercanas instanciadas, un plano por fila de espectadores y
// líneas de asientos que siguen siendo visibles en tomas lejanas.
export function seatBlocks(scene,moisture,reduced,flags,seed=654673){
  const shellGeo=reduced?null:shell(),stairs=faces(),rows=faces(),publico=faces();
  const crowd=crowdMaterial(moisture);
  const seatMaterial=reduced?null:new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,
    shininess:18,specular:0x17181a});
  const tmp=new THREE.Object3D(),color=new THREE.Color(),rand=randomFrom(seed);
  function block(frame,s,{rise,run,roof,step,depth,hot}){
    const {w,index,accent,yaw}=s,{box,bar,at}=frame;
    const walk=i=>!roof && i>=11?1.55:0;
    const spans=Math.max(2,Math.round(w/14.42));
    const pitch=w/spans,aisle=1.43,cols=Math.floor((pitch-aisle)/.505),space=(pitch-aisle)/cols;
    // En móvil quedan las filas, los pasillos y el público. Solo la calidad
    // alta reserva matrices para los respaldos individuales a pie de pista.
    const shells=reduced?null:new THREE.InstancedMesh(shellGeo,seatMaterial,s.rows*cols*spans);
    const primary=new THREE.Color(accent);
    const shade=new THREE.Color(0xbbbdb6);
    const n0=!roof?.56:.85;
    let count=0;
    const strip=(target,x,b,y,z,Y,Z,col)=>target.quad(at(x,y,z),at(b,y,z),at(b,Y,Z),at(x,Y,Z),col);
    for(let i=0;i<s.rows;i++){
      const y=i*rise,z=-i*run-walk(i);
      if(!roof && i===11){
        strip(stairs,-w/2,w/2,y,z+1.55,y,z,concrete);
        strip(stairs,-w/2,w/2,y-.43,z+1.55,y,z+1.55,0x67696a);
      }
      const col=roof?0x827971:i%5===3?0xb7b2a1:concrete;
      strip(stairs,-w/2,w/2,y,z,y,z-run,[col,col,0x83827d,0x83827d]);
      strip(stairs,-w/2,w/2,y-.405,z,y,z,0x888987);
      for(let j=0;j<spans;j++){
        const a=j*pitch-w/2+.5*aisle,b=a+space*cols;
        strip(stairs,a-aisle,a,y+rise*.47,z-.38,y+rise*.47,z-run,0xdedbd2);
        strip(stairs,a-aisle,a,y-.01,z-.38,y+rise*.47,z-.38,0x9a9587);
        // Línea de butacas de baja resolución, que permanece entre los
        // individuos cuando el modelo de cerca se retira de la cámara.
        const stripe=roof || i%11===0;
        const tint=shade.clone().lerp(primary,stripe?n0:rand()*.178);
        strip(rows,a,b,y+.06,z-.37,y+.52,z-.58,tint.clone().multiplyScalar(.69));
        strip(rows,a,b,y+.35,z-.13,y+.36,z-.57,tint);
        for(let l=0;l<cols;l++){
          const vivid=!roof && rand()<.129;
          const light=.765+rand()*.364;
          if(!shells)continue;
          const x=a+(l+.5)*space;
          tmp.position.set(...at(x,y,z-.41));tmp.rotation.y=-yaw;
          tmp.updateMatrix();shells.setMatrixAt(count,tmp.matrix);
          color.copy(tint);
          if(vivid)color.lerp(primary,.62);
          shells.setColorAt(count++,color.multiplyScalar(light));
        }
        // El patrón de camisetas no se repite entre filas contiguas.
        const row=hot && rand()<.9?4+Math.floor(rand()*2):rand()<.22?6+Math.floor(rand()*2):Math.floor(rand()*4);
        const u=Math.floor(rand()*32)/32,v=u+cols/32,t=(7-row)/8+.00057,T=(8-row)/8-.00057;
        const height=1.303+.12*rand();
        const c=new THREE.Color().setScalar(.77+rand()*.29);
        publico.quad(at(a,y+.069,z-.068),at(b,y+.069,z-.068),at(b,y+height,z-.393),
          at(a,y+height,z-.393),c,[u,t,v,t,v,T,u,T]);
        if(i%4===0)box(a-aisle*.5,y+.51,z-.21,.06,1.08,.06,steel,false);
        if(flags && i>2 && rand()<(hot?.164:.047)){
          const kind=rand()<.48?Math.floor(rand()*2):hot?2:2+Math.floor(rand()*6);
          flags.add(frame,a+rand()*(b-a-2),y+.24,z-.31,kind,.78+rand()*.44);
        }
      }
    }
    if(shells){
      shells.name="Butacas · "+s.label+" "+index;
      shells.receiveShadow=true;
      shells.computeBoundingBox();
      shells.userData.sector={box:shells.boundingBox,range:119,closeOnly:true};
      scene.add(shells);
    }
    for(let k=0;k<spans;k++){
      const x=-w*.5+k*pitch;
      if(roof)bar([x,1.02,0],[x,step+1,-depth],.058,zinc);
      else{
        bar([x,1.02,0],[x,11*rise+1,-11*run],.058,zinc);
        bar([x,11*rise+1,-11*run-1.54],[x,step+1,-depth],.058,zinc);
      }
    }
    box(0,-.339,.13,w,.714,1.42,0x979387);
    box(0,-.061,.879,w,.191,.138,accent,false);
    for(const z of [-depth,.52]){
      const base=z<0?step-.2:0;
      for(const y of [.51,1.12])box(0,base+y,z,w,.063,.071,zinc,false);
      for(let x=-w/2;x<w/2;x+=2.66)box(x,base+.525,z,.064,1.14,.058,zinc,false);
    }
    return {spans,pitch,walk};
  }
  function finish(name){
    const mat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
    stairs.finish(scene,mat,"Peldaños de las gradas",false,true,1528);
    rows.finish(scene,mat,"Filas del graderío",false,true,1460);
    publico.finish(scene,crowd,name,false,true,1475);
    for(const mesh of scene.children)if(mesh.name===name)mesh.userData.spectators=true;
    flags?.finish();
  }
  return {block,stairs,finish};
}
