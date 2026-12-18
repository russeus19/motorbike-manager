import * as THREE from "three";
import { randomFrom } from "../jerez/kit.js";
import { local } from "./axis.js";
import { LENGTH, margin } from "./course.js";

// Palmeras de abanico, con fuste anillado, nervios y folíolos recortados
// en la propia geometría. Se comparten tres siluetas entre todas las zonas.
function palm(seed){
  const rand=randomFrom(seed), pos=[],rgb=[],idx=[],tint=new THREE.Color();
  function face(a,b,c,col,amount=1){
    const i=pos.length/3;
    pos.push(...a,...b,...c);idx.push(i,i+1,i+2);
    tint.set(col).multiplyScalar(amount);
    for(let n=0;n<3;n++)rgb.push(tint.r,tint.g,tint.b);
  }
  const bend=h=>h*h*.049;
  const stem=(i,h)=>[bend(h)+Math.cos(i*Math.PI/4)*(.017-.007*h),h,Math.sin(i*Math.PI/4)*(.017-.007*h)];
  for(let i=0;i<8;i++)for(let j=0;j<12;j++){
    const a=stem(i,j/12),b=stem(i+1,j/12),c=stem(i+1,(j+1)/12),d=stem(i,(j+1)/12);
    const color=j%2?0x71624e:0x85705b;
    face(a,c,b,color);face(a,d,c,color);
  }
  for(let k=0;k<16;k++){
    const yaw=k*2.39+rand()*.41,angle=k/15;
    const dx=Math.cos(yaw),dz=Math.sin(yaw),reach=.24+rand()*.137;
    const tone=angle<.16?0x676136:angle<.42?0x52682b:angle<.7?0x638439:0x849e40;
    const at=(t,w=0,drop=0)=>[bend(1)+dx*t*reach-dz*w,
      .98+angle*.052+t*(angle*.22+.078)-t*t*(.265-.084*angle)-drop,dz*t*reach+dx*w];
    for(let j=0;j<8;j++){
      const t=j/8,q=t+.125,width=.005+.037*Math.sin(t*2.87);
      const color=1.02-.11*rand();
      for(const s of [-1,1]){
        const a=at(t),b=at(q),c=at(q+.041,width*s,.029),d=at(t+.029,width*s,.019);
        face(a,b,c,tone,color);face(c,d,a,tone,color*.85);
        for(let l=0;l<2;l++){
          const v=t+l/16;
          face(at(v),at(v+.052),at(v+.083,s*width*1.72,.035+rand()*.028),tone,.84+rand()*.29);
        }
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(rgb,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  return geo;
}
export function grove(scene,kit,cover,water,course,heightAt,shadows){
  const rand=randomFrom(847111),palmSites=[];
  function plant(u,v,h,species){
    const [x,z]=local(u,v),p=course.nearest(x,z);
    if(water(x,z) || (p && p.d<margin(p.f*LENGTH,Math.sign(p.off))+8+h*.45))return;
    if(v<-13 && v>-185 && u>-104 && u<528)return;
    if(p && p.f*LENGTH>1047 && p.f*LENGTH<1180 && p.off<0 && p.d<54)return;
    if(p && p.f*LENGTH>4064 && p.f*LENGTH<4231 && p.off<0 && p.d<70)return;
    if(u>8 && u<126 && v>21 && v<49)return;
    if(species===5){
      palmSites.push([x,heightAt(x,z),z,h]);
      shadows.paint(x,z,.41*h,.4*h,.67);
    }else{
      const k=species??(rand()<.21?3:rand()<.14?2:1);
      const t=new THREE.Color([0x21462d,0x325037,0x405e2b,0x53692d,0x365534,0x52763b][Math.floor(rand()*6)]);
      cover.add(x,z,h*(k===2?.37:1),k,t);
    }
  }
  const belts=[
    // Bosque de borde y pequeños huertos de la contrarrecta.
    [-331,1123,-243,-296,60,415],[-237,-275,77,-358,49,134],
    [75,-368,771,-347,62,256],[772,-332,857,260,32,220],
    [921,220,1008,936,46,240],[951,829,864,1230,25,156],
    [863,1192,477,1132,46,180],[490,1154,331,994,68,124],
    [321,964,-213,826,38,227],[-129,831,-104,221,42,198],
    [-106,194,-184,-86,28,149],[508,921,588,1154,19,108],
    [583,901,695,1103,15,70],[582,886,218,864,11,110],
    [183,824,125,688,13,91],[119,422,-21,184,9,65],
    [540,-147,700,239,14,81],[757,592,845,914,29,116],
    [701,230,759,470,11,63],[-151,320,26,446,24,139],
  ];
  for(const [x,z,u,v,width,n] of belts)for(let k=0;k<n;k++){
    const t=rand();
    plant(x+(u-x)*t+(rand()-.5)*width*2,z+(v-z)*t+(rand()-.5)*width*2,4.2+rand()*12.6);
  }
  for(const [x,z,u,v,n] of [[-98,124,-26,285,13],[25,318,104,448,9],[104,757,305,813,16],
    [668,520,709,670,8],[596,-85,674,208,13],[753,760,864,951,19],[510,908,673,1063,13],
    [918,1023,823,1143,16],[672,-167,836,115,23]]){
    for(let i=0;i<n;i++){
      const t=(i+rand()*.44)/n;
      plant(x+t*(u-x),z+t*(v-z),9.9+rand()*6.7,5);
    }
  }
  // Plantación en retícula en el lado de la entrada de la horquilla.
  for(let i=0;i<8;i++)for(let j=0;j<19;j++){
    plant(770+i*10+j*3.1,568+j*10-i*2.7,3.8+rand()*1.32,1);
  }
  for(let i=0;i<300;i++){
    const a=rand()*6.28,d=740+rand()*570;
    plant(357+Math.sin(a)*d,454+Math.cos(a)*d,7+rand()*9);
  }
  const mat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const obj=new THREE.Object3D();
  for(let i=0;i<3;i++){
    const geometry=palm(12356+23*i);
    for(let j=0;j<palmSites.length;j+=21){
      const sites=palmSites.slice(j,j+21).filter((_,k)=>k%3===i);
      if(!sites.length)continue;
      const mesh=new THREE.InstancedMesh(geometry,mat,sites.length);
      sites.forEach(([x,y,z,h],k)=>{
        obj.position.set(x,y-.19,z);obj.rotation.y=rand()*6.28;
        obj.scale.setScalar(h);obj.updateMatrix();mesh.setMatrixAt(k,obj.matrix);
      });
      mesh.computeBoundingBox();mesh.userData.sector={box:mesh.boundingBox,range:846};
      mesh.name="Palmeras de Isan";mesh.castShadow=true;scene.add(mesh);
    }
  }
}
