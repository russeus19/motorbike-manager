import * as THREE from "three";

export function randomFrom(seed) {
  return () => (seed = Math.imul(1664525, seed)+1013904223 >>> 0) / 4294967296;
}

export function paintTexture(w,h,draw) {
  const canvas = document.createElement("canvas");
  canvas.width=w; canvas.height=h;
  const c = canvas.getContext("2d");
  draw(c,w,h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  return texture;
}

// Se comparte cada atributo de vértice entre sectores. Cada malla solo
// tiene sus propios índices y sus límites para el recorte de cámara y sol.
export function sectors(scene,mesh,size,range=Infinity){
  const source=mesh.geometry, pos=source.attributes.position;
  const index=source.index.array, bins=new Map(), point=new THREE.Vector3();
  const grid=v=>Math.max(-1,Math.min(Math.ceil(2200/size),Math.floor(v/size)));
  for(let i=0;i<index.length;i+=3){
    point.fromBufferAttribute(pos,index[i]);
    const cell=grid(point.x)*1000+grid(point.z);
    let bin=bins.get(cell);
    if(!bin){
      bin={indices:[],box:new THREE.Box3()};
      bins.set(cell,bin);
    }
    for(let k=i;k<i+3;k++){
      bin.indices.push(index[k]);
      bin.box.expandByPoint(point.fromBufferAttribute(pos,index[k]));
    }
  }
  for(const {indices,box} of bins.values()){
    const geometry=new THREE.BufferGeometry();
    for(const [key,attr] of Object.entries(source.attributes))geometry.setAttribute(key,attr);
    geometry.setIndex(indices);
    geometry.boundingBox=box;
    geometry.boundingSphere=box.getBoundingSphere(new THREE.Sphere());
    const part=new THREE.Mesh(geometry,mesh.material);
    part.name=mesh.name;
    part.castShadow=mesh.castShadow; part.receiveShadow=mesh.receiveShadow;
    part.userData.sector={box,range};
    scene.add(part);
  }
}

export function clipSectors(scene){
  const frustum=new THREE.Frustum(),matrix=new THREE.Matrix4();
  const tiles=scene.children.filter(m=>m.userData.sector);
  return function clip(camera,pose){
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const mesh of tiles){
      const {box,range}=mesh.userData.sector;
      const d=box.distanceToPoint(camera.position);
      mesh.visible=(mesh.castShadow && d<105) || ((pose.distance>450 && !mesh.userData.sector.closeOnly || d<range) && frustum.intersectsBox(box));
    }
  };
}

// Mallas por material y por zona. Así la GPU descarta los sectores que quedan
// fuera del encuadre, incluso cuando hay miles de postes y travesaños.
export function faces() {
  const p=[], rgb=[], uv=[], indices=[];
  const tint = new THREE.Color();
  function quad(a,b,c,d,color=0xffffff,coords=null) {
    const n=p.length/3;
    indices.push(n,n+1,n+2,n,n+2,n+3);
    const colors = Array.isArray(color);
    let j=0;
    for (const q of [a,b,c,d]) {
      p.push(...q);
      tint.set(colors ? color[j] : color);
      rgb.push(tint.r,tint.g,tint.b);
      if (coords) uv.push(coords[2*j],coords[2*j+1]);
      else uv.push((q[0]+q[1])/4,(q[2]+q[1])/4);
      j++;
    }
  }
  function finish(scene,material,name,cast=false,receive=true,range=0) {
    if (!p.length) return null;
    const g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
    g.setAttribute("color",new THREE.Float32BufferAttribute(rgb,3));
    g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(indices);
    g.computeVertexNormals();
    const mesh=new THREE.Mesh(g,material);
    mesh.name=name; mesh.castShadow=cast; mesh.receiveShadow=receive;
    if(range)sectors(scene,mesh,248,range);
    else scene.add(mesh);
    return mesh;
  }
  return {quad,finish};
}

export function fixtures(scene) {
  const tmp = new THREE.Object3D(), tint=new THREE.Color(), up=new THREE.Vector3(0,1,0);
  const groups = new Map(), unit = new THREE.BoxGeometry();
  function make(x,y,z,w,h,d,color,yaw=0,cast=true,quat=null) {
    const id = Math.floor(x/175)+Math.floor(z/175)*100+(cast ? 0 : 10000);
    if(!groups.has(id))groups.set(id,{matrices:[],colors:[],cast});
    const group = groups.get(id);
    tmp.position.set(x,y,z);
    tmp.scale.set(w,h,d);
    if (quat) tmp.quaternion.copy(quat);
    else tmp.rotation.set(0,-yaw,0);
    tmp.updateMatrix();
    group.matrices.push(tmp.matrix.clone());
    group.colors.push(tint.set(color).clone());
  }
  function beam(a,b,width,color,cast=false) {
    const v = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a));
    const length=v.length();
    const q=new THREE.Quaternion().setFromUnitVectors(up,v.normalize());
    make((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,width,length,width,color,0,cast,q);
  }
  // Coordenadas locales: avanzar, subir, desplazarse hacia la derecha.
  function frame([x,y,z],yaw) {
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const at = (u,h,v)=>[x+u*c-v*s,y+h,z+u*s+v*c];
    const box = (u,h,v,w,t,d,color,cast=true) => make(...at(u,h,v),w,t,d,color,yaw,cast);
    const bar = (a,b,w,col,cast=false)=>beam(at(...a),at(...b),w,col,cast);
    return {at,box,bar};
  }
  function finish() {
    const mat=new THREE.MeshPhongMaterial({shininess:16,specular:0x22252a});
    for(const {matrices,colors,cast} of groups.values()) {
      const mesh=new THREE.InstancedMesh(unit,mat,matrices.length);
      mesh.name=cast?"Estructuras de pista":"Detalles de pista";
      matrices.forEach((v,i)=>{mesh.setMatrixAt(i,v);mesh.setColorAt(i,colors[i]);});
      mesh.castShadow=cast; mesh.receiveShadow=true;
      scene.add(mesh);
    }
    groups.clear();
  }
  return {make,beam,frame,finish};
}

export function panels(scene) {
  const signs = new Map();
  // a y b son las esquinas inferiores izquierda y derecha vistas de frente.
  function sign(a,b,height,key,draw,w=1024,h=128) {
    if (!signs.has(key)) signs.set(key,{ batch:faces(),map:paintTexture(w,h,draw) });
    const up = p=>[p[0],p[1]+height,p[2]];
    signs.get(key).batch.quad(a,b,up(b),up(a),0xffffff,[0,0,1,0,1,1,0,1]);
  }
  function finish() {
    for(const [name,{batch,map}] of signs) batch.finish(scene,new THREE.MeshBasicMaterial({
      map,side:THREE.DoubleSide,transparent:false,alphaTest:.32,
    }),name,false,false);
  }
  return {sign,finish};
}
