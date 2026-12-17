import * as THREE from "three";
import { paintTexture, randomFrom } from "./kit.js";

// Cada especie tiene una silueta lateral y una cenital, con ramas parcialmente
// transparentes. Se dibujan una vez al cargar Jerez y no requieren texturas externas.
function foliage() {
  const rand=randomFrom(228405);
  const texture=paintTexture(1536,768,c=>{
    const dot=(x,y,r,s,shade,a,rot=0)=>{
      c.fillStyle="rgba("+shade+","+Math.floor(shade*.979)+","+Math.floor(shade*.91)+","+a+")";
      c.beginPath();c.ellipse(x,y,r,s,rot,0,Math.PI*2);c.fill();
    };
    for(let k=0;k<4;k++)for(let top=0;top<=1;top++){
      c.save();c.translate(k*384,top*384);
      c.beginPath();c.rect(4,4,376,top?376:380);c.clip();
      const pine=k===0, bush=k===2, tall=k===3;
      const base=pine?243:bush?341:tall?302:283;
      const dy=pine?77:bush?135:tall?108:102;
      const crown=base-dy;
      const stem=192+(rand()-.5)*34;
      const limb=(a,b,d,e,w)=>{
        c.strokeStyle="#443c30";c.lineWidth=w;c.lineCap="round";
        c.beginPath();c.moveTo(a,b);c.quadraticCurveTo(a+(d-a)*.31,b+(e-b)*.68,d,e);
        c.stroke();c.strokeStyle="#867557";c.lineWidth=w*.28;c.stroke();
      };
      if(!top && !bush)limb(191,392,stem,base-29,tall?10:17);
      const clusters=[];
      const count=bush?84:pine?74:tall?61:94;
      for(let j=0;j<count;j++){
        const a=rand()*6.283, t=rand()**.59, u=Math.cos(a)*t, v=Math.sin(a)*t;
        const x=192+138*u+(tall && !top?23*Math.sin(v*4):0);
        const y=top?192+136*v:crown+v*dy+(pine?Math.abs(u)*34:0);
        if(!top && j%3===0)limb(stem,base+rand()*29,x,y,2+rand()*3);
        const r=(14+rand()**.65*34)*(tall?.69:1);
        const light=top?169+48*(1-t):109+119*(1-(v*.47+.49))+.18*(x-160);
        clusters.push({x,y,r,l:Math.min(236,light+40*rand())});
      }
      clusters.sort((a,b)=>a.l-b.l);
      for(const {x,y,r,l} of clusters){
        const flat=pine && !top?.52:.94;
        dot(x,y,r*.79,r*.7*flat,l*.62,.99);
        for(let i=0;i<78;i++){
          const a=6.283*rand(), rad=r*Math.sqrt(rand());
          const u=rad*Math.cos(a), v=rad*Math.sin(a)*flat;
          const s=.68+rand()**1.5*8.6;
          dot(x+u,y+v,s,s*(tall?.57:.85),Math.floor(l*(.64+.57*rand()-.27*v/r)),.95,a+.3);
        }
        for(let i=0;i<37;i++){
          const a=6.283*rand(),rad=r*(.25+.84*rand());
          dot(x+rad*Math.cos(a),y+rad*flat*Math.sin(a),1.2+rand()*2.2,1.3,Math.floor(l*1.23),.84,a-.8);
        }
      }
      c.restore();
    }
  });
  texture.anisotropy=2;
  return texture;
}

function treeMesh() {
  const pos=[],uv=[],indices=[],colors=[];
  function leafPlane(a,b,c,d,top,light){
    const first=pos.length/3;
    indices.push(first,first+1,first+2,first,first+2,first+3);
    const row=top?.005:.501;
    uv.push(.004,row,.246,row,.246,row+.493,.004,row+.493);
    pos.push(...a,...b,...c,...d);
    for(const f of [.52,.59,1.09,1])colors.push(light*f,light*f,light*f);
  }
  for(const a of [0,Math.PI/3,Math.PI*2/3]){
    const x=.5*Math.cos(a),z=.5*Math.sin(a);
    leafPlane([-x,0,-z],[x,0,z],[x,1,z],[-x,1,-z],false,a===0?1:.86);
  }
  // Copa casi horizontal, algo abombada para que en las lomas no se
  // distinga una línea recta al mirar desde la altura del piloto.
  const e=pos.length/3;
  for(let j=0;j<=2;j++)for(let i=0;i<=2;i++){
    const u=i*.5,v=j*.5,k=e+j*3+i;
    pos.push(u-.5,.82-.24*((i-1)**2+(j-1)**2),v-.5);
    uv.push(.004+.242*u,.005+.49*v);
    colors.push(.87,.87,.87);
    if(i>0 && j>0)indices.push(k-4,k-1,k,k-4,k,k-3);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);return geo;
}

function limestone(mineral){
  const geo=new THREE.IcosahedronGeometry(1,2);
  const {position,uv,normal}=geo.attributes;
  const color=[];
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const v=1+.09*Math.sin(x*13+y*9)+.06*Math.cos(y*17+z*13-x*6)+.08*z*x;
    position.setXYZ(i,x*v,(y+.14*x+.11*z)*v,z*v);
    uv.setXY(i,x+.31*z,y+.57*z);
    const ao=.39+.66*Math.max(0,y+.42);
    color.push(ao,ao,ao);
  }
  const n=new THREE.Vector3();
  geo.computeVertexNormals();
  for(let i=0;i<normal.count;i++){
    n.fromBufferAttribute(normal,i).multiplyScalar(.49);
    n.addScaledVector(new THREE.Vector3().fromBufferAttribute(position,i),.51).normalize();
    normal.setXYZ(i,n.x,n.y,n.z);
  }
  geo.setAttribute("color",new THREE.Float32BufferAttribute(color,3));
  const mat=new THREE.MeshLambertMaterial({map:mineral,vertexColors:true});
  mat.color.setScalar(1.7);
  return [geo,mat];
}

// La sombra ambiental se proyecta en el relieve, incluso en los desmontes.
// El lienzo se actualiza una sola vez, sin planos que atraviesen la ladera.
export function shadeField() {
  const texture=paintTexture(2048,1792,()=>{});
  texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;
  texture.anisotropy=1;
  const c=texture.image.getContext("2d");
  const shade=c.createRadialGradient(0,0,.03,0,0,1);
  shade.addColorStop(0,"#000d");shade.addColorStop(.52,"#0008");shade.addColorStop(1,"#0000");
  c.fillStyle=shade;
  function paint(x,z,w,h,alpha){
    c.setTransform(w,0,0,h,x-76,z);
    c.globalAlpha=alpha;c.fillRect(-1,-1,2,2);
  }
  return {texture,paint};
}

export function flora(scene,heightAt,shadows,mineral) {
  const rand=randomFrom(48548), temp=new THREE.Object3D(), tint=new THREE.Color();
  const leaves=treeMesh(), map=foliage();
  const green=new THREE.MeshBasicMaterial({map,vertexColors:true,side:THREE.DoubleSide,
    alphaTest:.39,alphaToCoverage:true});
  green.onBeforeCompile=shader=>{
    shader.vertexShader="attribute float species;\n"+shader.vertexShader.replace(
      "#include <uv_vertex>","#include <uv_vertex>\n vMapUv.x += species*.25;");
  };
  const [stone,rockMat]=limestone(mineral);
  const groups=new Map();
  function add(x,z,h,k,c){
    const rock=k===4;
    const id=Math.floor(x/246)*100+Math.floor(z/246)+(rock?10000:0);
    if(!groups.has(id))groups.set(id,{rock,list:[]});
    groups.get(id).list.push({x,z,h,k,c});
  }
  function finish(){
    for(const {rock,list} of groups.values()){
      const geo=rock?stone:leaves.clone();
      const parts=new THREE.InstancedMesh(geo,rock?rockMat:green,list.length);
      const kind=new Float32Array(list.length);
      parts.name=rock?"Afloramientos de caliza":"Pinos, acebuches y matorral";
      list.forEach(({x,z,h,k,c},i)=>{
        const shrub=k===2;
        const w=h*(shrub?2.16+rand()*.65:rock?1.05+rand()*.46:k===3?.48+rand()*.29:.96+rand()*.67);
        const y=heightAt(x,z);
        temp.position.set(x,y-h*(rock?.27:shrub?.26:.068),z);
        temp.scale.set(w,h*(rock?.51:shrub?1.33:1.065),w*(.76+rand()*.37));
        temp.rotation.set(rock?rand()*.51:0,rand()*6.283,rock?(rand()-.5)*.49:0);
        temp.updateMatrix();parts.setMatrixAt(i,temp.matrix);
        parts.setColorAt(i,tint.set(c).multiplyScalar((rock?1:1.75)*(.83+rand()*.37)));
        kind[i]=k;
        shadows.paint(x,z,w*(rock?1.31:.68),w*(rock?1.19:.64),.8);
        if(!rock)shadows.paint(x-.19*h,z-h*1.09,w*.54,.5*w+h*.42,.65);
      });
      if(!rock)geo.setAttribute("species",new THREE.InstancedBufferAttribute(kind,1));
      parts.receiveShadow=rock;
      parts.computeBoundingBox();
      parts.userData.sector={box:parts.boundingBox,range:rock?585:1240};
      scene.add(parts);
    }
    groups.clear();
  }
  return {add,finish};
}
