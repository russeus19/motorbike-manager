import * as T from "three";
import { roadMeshes, pitRibbon } from "../../src/components/race3d/track.js";
import { buildTrackModel } from "../../src/utils/trackModel.js";
import { STAND_TYPES, standSettings, frontage, buildStand, bannerPanels } from "../../src/components/race3d/standModel.js";
import { occupies } from "../../src/components/race3d/grandstands.js";
export { STAND_TYPES, standSettings };
export function overlaps(site, pit){
  const profile=frontage(site);
  const stand={...site,profile};
  return !!profile && pit.some(([x,z])=>occupies(stand,x,z,14));
}

function boards(profile) {
  const tile=document.createElement("canvas");
  tile.width=512;tile.height=128;
  const c=tile.getContext("2d");
  c.fillStyle="#101729";c.fillRect(0,0,512,128);
  c.fillStyle="#e82044";
  for(let i=0;i<3;i++){
    c.beginPath();c.moveTo(20+i*19,95);c.lineTo(46+i*19,31);c.lineTo(61+i*19,31);c.lineTo(35+i*19,95);c.fill();
  }
  c.fillStyle="#fff";c.font="italic 1000 55px Arial";c.fillText("MOTORBIKE",110,63,375);
  c.fillStyle="#c6d6ef";c.font="italic 900 37px Arial";c.fillText("MANAGER",111,102,350);
  const texture=new T.CanvasTexture(tile);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  const pos=[],uv=[],index=[];
  bannerPanels(profile,(a,b,h)=>{
    const i=pos.length/3;
    pos.push(...a,...b,b[0],b[1]+h,b[2],a[0],a[1]+h,a[2]);
    uv.push(0,0,1,0,1,1,0,1);index.push(i,i+1,i+2,i,i+2,i+3);
  });
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geo.setIndex(index);
  return new T.Mesh(geo,new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}));
}
// Usamos las mallas del juego para apreciar el espacio hasta la barrera,
// la grava, los pianos y los boxes. El plano ya viene en metros.
function circuit(scene,t){
  const model=buildTrackModel({points:t.p,lengthKm:t.length/1000});
  const asphalt=new T.MeshLambertMaterial({color:0x484c54,side:T.DoubleSide});
  const [road,markings]=roadMeshes(model,asphalt,null,[]);
  road.receiveShadow=true;
  scene.add(road,markings);
  pitRibbon(scene,1,asphalt)({points:t.pit});
}
function release(scene){
  if(!scene)return;
  const resources=new Set();
  scene.traverse(o=>{
    if(o.geometry)resources.add(o.geometry);
    if(o.material){resources.add(o.material);if(o.material.map)resources.add(o.material.map)}
    if(o.shadow)resources.add(o.shadow);
  });
  for(const item of resources)item.dispose();
  scene.clear();
}

export function preview(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,35000);
  const target=new T.Vector3(),eye=new T.Vector3();
  let scene,mesh,profile,all=false,defaultYaw=0,yaw=0,pitch=.36,zoom=1,span=1,w,h,panX=0,panY=0,lastFit=1;
  let frame=0;
  function paint(){
    if(!scene||!canvas.clientWidth)return;
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!h)return;
    if(canvas.width!==Math.floor(w*renderer.getPixelRatio()) || canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);
    eye.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    const distance=Math.max(150,span*4,all?2300:0);
    camera.far=distance*2.5;
    camera.position.copy(target).addScaledVector(eye,distance);camera.lookAt(target);camera.updateMatrixWorld();
    const m=camera.matrixWorldInverse.elements;
    let left=Infinity,top=-Infinity,right=-Infinity,bottom=Infinity;
    function project(x,y,z){
      const X=m[0]*x+m[4]*y+m[8]*z+m[12],Y=m[1]*x+m[5]*y+m[9]*z+m[13];
      left=Math.min(left,X);right=Math.max(right,X);bottom=Math.min(bottom,Y);top=Math.max(top,Y)
    }
    for(const obj of mesh.children){
      const v=obj.geometry.attributes.position.array;
      for(let j=0;j<v.length;j+=3)project(v[j],v[j+1],v[j+2]);
    }
    const scale=Math.max((right-left)/w,(top-bottom)/h,.001)*(all?1.6:1.16)/zoom;
    lastFit=scale;
    const cx=(right+left)/2+panX,cy=(top+bottom)/2+panY;
    camera.left=cx-w*scale/2;camera.right=cx+w*scale/2;
    camera.bottom=cy-h*scale/2;camera.top=cy+h*scale/2;camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  }
  function draw(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint()})}
  function reset(){
    yaw=defaultYaw+.55;pitch=all?.91:profile.curved?.67:.31;zoom=1;panX=panY=0;draw();
  }
  function set(site,context,resetView=false){
    release(scene);
    scene=new T.Scene();all=!!context;
    const pool=new Map();
    function add(s,detail){
      const profile=frontage(s);
      if(!profile)return;
      const block=buildStand({...s,profile},pool,detail);
      if(standSettings(s).ads)block.add(boards(profile));
      block.children.forEach(o=>{o.castShadow=true;o.receiveShadow=true});
      scene.add(block);return block
    }
    profile=frontage(site);
    if(!profile)throw Error("La grada es demasiado corta.");
    mesh=add(site,true);
    if(all){circuit(scene,context.track);for(const s of context.others)add(s,false)}
    const bounds=new T.Box3().setFromObject(mesh);bounds.getCenter(target);
    span=bounds.getSize(new T.Vector3()).length()*.73;
    defaultYaw=Math.atan2(-profile.mid.nx,-profile.mid.nz);
    const plane=new T.Mesh(new T.PlaneGeometry(16000,16000).rotateX(-Math.PI/2),all?
      new T.MeshLambertMaterial({color:0x80975c}):new T.ShadowMaterial({opacity:.24}));
    plane.receiveShadow=true;plane.renderOrder=-10;plane.material.depthWrite=false;plane.position.set(target.x,all?-.1:-.012,target.z);scene.add(plane);
    const light=new T.DirectionalLight(0xfff1de,2.24);
    light.position.copy(target).addScaledVector(new T.Vector3(Math.sin(defaultYaw-.9),1.45,Math.cos(defaultYaw-.9)),span*2.5);
    light.target.position.copy(target);light.castShadow=true;
    const size=w<600?1024:2048;
    light.shadow.mapSize.set(size,size);light.shadow.normalBias=.036;light.shadow.bias=-.00032;
    Object.assign(light.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.1,far:span*8});
    light.shadow.camera.updateProjectionMatrix();
    scene.add(light,light.target,new T.HemisphereLight(0xe4f1ff,0xd1c9c1,1.82));
    if(resetView)reset();
    draw()
  }
  const pointers=new Map();
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);
  };
  const dist=ps=>Math.hypot(ps[0][0]-ps[1][0],ps[0][1]-ps[1][1])||1;
  function magnify(ratio){zoom=T.MathUtils.clamp(zoom*ratio,.12,8);draw()}
  canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0012))};
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointermove=e=>{
    const a=pointers.get(e.pointerId);if(!a)return;
    const dx=e.clientX-a[0],dy=e.clientY-a[1],before=[...pointers.values()];
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
    if(pointers.size===2)magnify(dist([...pointers.values()])/dist(before));
    if(pointers.size>1||e.buttons===2||e.shiftKey){
      panX-=dx*lastFit/pointers.size;panY+=dy*lastFit/pointers.size;
    }else{
      yaw-=dx*.009;pitch=clampPitch(pitch+dy*.008);
    }
    draw()
  };
  function clampPitch(p){return T.MathUtils.clamp(p,.055,1.55)}
  canvas.onpointercancel=canvas.onlostpointercapture=canvas.onpointerup=e=>pointers.delete(e.pointerId);
  new ResizeObserver(draw).observe(canvas);
  return {set,reset,magnify,paint,
    angle(a,b){yaw=defaultYaw+a;pitch=b;zoom=1;panX=panY=0;paint()},
    clear(){release(scene);scene=null;pointers.clear();renderer.renderLists.dispose()}};
}
