import * as THREE from "three";
import { randomFrom, faces } from "../jerez/kit.js";

// Fuste cónico con marcas anulares, capitel verde y palmas pinnadas.
// Los folíolos se inclinan y se acortan desde el raquis hasta cada punta.
function queenPalm(seed){
  const rand=randomFrom(seed), pos=[],rgb=[],idx=[],tint=new THREE.Color();
  function face(a,b,c,col,amount=1){
    const i=pos.length/3;
    pos.push(...a,...b,...c);idx.push(i,i+1,i+2);
    tint.set(col).multiplyScalar(amount);
    for(let n=0;n<3;n++)rgb.push(tint.r,tint.g,tint.b);
  }
  const bend=h=>.018*h+.019*Math.sin(h*2.7);
  const stem=(i,h)=>{
    const r=.014-.005*h+.007*Math.exp(-h*15)+.006*Math.exp(-230*(h-.89)**2);
    return [bend(h)+Math.cos(i*Math.PI/4)*r,h,Math.sin(i*Math.PI/4)*r];
  };
  for(let i=0;i<8;i++)for(let j=0;j<20;j++){
    const a=stem(i,j/20),b=stem(i+1,j/20),c=stem(i+1,(j+1)/20),d=stem(i,(j+1)/20);
    const tone=j<17?j%2?0x8e8477:0x9d8b7b:j===17?0x707245:0x70863d;
    face(a,c,b,tone,.94);face(a,d,c,tone);
  }
  for(let k=0;k<15;k++){
    const yaw=k*2.399+rand()*.36,angle=k/14;
    const dx=Math.cos(yaw),dz=Math.sin(yaw);
    const reach=(.22+rand()*.137)*(1-.36*angle**2);
    const tone=angle<.1?0x756040:angle<.42?0x436132:angle<.75?0x557c31:0x739239;
    const at=(t,w=0,drop=0)=>[bend(1)+dx*t*reach-dz*w,
      .966+angle*.062+t*(angle*.262+.089)-t*t*(.296-.111*angle)-drop,dz*t*reach+dx*w];
    for(let j=0;j<8;j++){
      const t=j/8,q=t+.125,width=.005+.037*Math.sin(t*2.86);
      const brightness=.82+.17*angle+.16*rand();
      for(const s of [-1,1]){
        const a=at(t),b=at(q),c=at(q+.041,width*s,.029),d=at(t+.029,width*s,.019);
        face(a,b,c,tone,brightness);face(c,d,a,tone,brightness*.85);
        for(let l=0;l<3;l++){
          const v=t+l/24;
          face(at(v),at(v+.045),at(v+.078,s*width*(1.55+rand()*.44),.034+rand()*.036),
            tone,.85+rand()*.29);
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

export function palmsAt(scene,palms,rand,name){
  const mat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const obj=new THREE.Object3D();
  for(let i=0;i<3;i++){
    const geometry=queenPalm(73736+23*i);
    for(let j=0;j<palms.length;j+=24){
      const sites=palms.slice(j,j+24).filter((_,k)=>k%3===i);
      if(!sites.length)continue;
      const mesh=new THREE.InstancedMesh(geometry,mat,sites.length);
      sites.forEach(([x,y,z,h],k)=>{
        obj.position.set(x,y-.19,z);obj.rotation.y=rand()*6.28;
        obj.scale.setScalar(h);obj.updateMatrix();mesh.setMatrixAt(k,obj.matrix);
      });
      mesh.computeBoundingBox();mesh.userData.sector={box:mesh.boundingBox,range:992};
      mesh.name=name;mesh.castShadow=true;scene.add(mesh);
    }
  }
}

export function tufts(scene,course,LENGTH,within){
  const rand=randomFrom(830),grass=faces();
  for(let i=0;i<8100;i++){
    const d=LENGTH*rand(),s=rand()<.5?-1:1;
    const {w,end,gravel}=within(d,s);
    if(gravel>.09 || w-end<2.1)continue;
    const off=(end+.34+(w-end-.5)*rand()**2)*s;
    const [x,,z]=course.world(d,off);
    const y=course.surface(d/LENGTH,off)-.073;
    for(let j=0;j<4;j++){
      const a=rand()*6.28,dx=.017*Math.cos(a),dz=.017*Math.sin(a);
      const u=x+.34*rand(),v=z+.36*rand(),h=.06+.126*rand();
      const p=[u+.048,y+h,v+dx*3];
      grass.quad([u-dx,y,v-dz],[u+dx,y,v+dz],p,p,
        [0x434825,0x354223,rand()<.5?0xc0ad57:0xa0ae4f,0x8a9e3f]);
    }
  }
  const mat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  grass.finish(scene,mat,"Hierba junto al piano",false,true,102);
}
