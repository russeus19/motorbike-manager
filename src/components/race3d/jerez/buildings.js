import * as THREE from "three";
import { buildStand, frontage } from "../standModel.js";
import { LENGTH, margin } from "./course.js";
import { glazing, garages, teams } from "./facades.js";
import { terraces } from "./terraces.js";
import { POSTS } from "./grounds.js";
import { faces, randomFrom } from "./kit.js";

const blue=0x164697, navy=0x142434, white=0xeaf0f0, steel=0x778490, glass=0x254557;
const light=0xbfcdda, concrete=0xaaa9a1;

function letters(c,w,h,title,background,foreground,font="bold",size=.73) {
  c.fillStyle=background; c.fillRect(0,0,w,h);
  c.fillStyle=foreground; c.font=font+" "+Math.round(h*size)+"px Arial";
  c.textAlign="center"; c.textBaseline="middle";
  c.fillText(title,w/2,h*.54,w*.96);
}

function saucer(scene,course,kit,windows) {
  const pos=course.world(86),yaw=course.tangent(86/LENGTH);
  const {box,bar,at}=kit.frame(pos,yaw);
  const tower=new THREE.Group();
  tower.name="Ovni y pasarela de dirección de carrera";
  tower.position.set(...pos); tower.rotation.y=-yaw;
  scene.add(tower);
  function shell(g,color,shine=15) {
    const mesh=new THREE.Mesh(g,new THREE.MeshPhongMaterial({
      color,side:THREE.DoubleSide,shininess:shine,specular:shine>30?0x9ba9b5:0x343737,
    }));
    mesh.castShadow=mesh.receiveShadow=true;
    tower.add(mesh);
    return mesh;
  }
  function disk(h,bottom,top,thickness,color,shine){
    const part=shell(new THREE.CylinderGeometry(top,bottom,thickness,64),color,shine);
    part.position.y=h;
  }
  // Soportes trapezoidales con ojo circular pasante, uno a cada lado de la pista.
  for(const s of [-1,1]){
    const shape=new THREE.Shape();
    shape.moveTo(-1.41,-.25);shape.lineTo(1.41,-.25);
    shape.lineTo(2.26,8.5);shape.lineTo(-2.26,8.5);shape.closePath();
    const hole=new THREE.Path();
    hole.absellipse(0,4.35,1.23,1.74,0,Math.PI*2,false);
    shape.holes.push(hole);
    const support=shell(new THREE.ExtrudeGeometry(shape,{depth:2.9,bevelSegments:2,steps:1,
      bevelSize:.08,bevelThickness:.07,curveSegments:26}),0xb7bdc1);
    support.rotation.y=Math.PI/2;
    support.position.set(-1.45,0,s*10.08);
    box(0,.52,s*10.08,4.25,1.15,3.14,blue);
    const edge=shell(new THREE.TorusGeometry(1.28,.085,6,56),white);
    edge.scale.y=1.39; edge.rotation.y=Math.PI/2; edge.position.set(-1.52,4.35,s*10.08);
  }
  disk(7.87,10.75,13.6,.95,0xb7c2ce);
  disk(8.42,13.58,13.65,.24,white);
  disk(8.62,13.18,13.22,.32,0x405465);
  disk(10.24,13.02,14.24,3.05,0x203545,90);
  disk(11.92,15.92,16.56,.54,0xc0c9d1);
  disk(12.32,16.57,16.7,.3,white);
  disk(12.57,16.69,13.85,.25,0xf4f3ea);
  disk(12.79,4.5,4.44,.22,0xc0c9d2);
  disk(12.98,4.33,4.03,.22,0x405e78,80);
  disk(13.13,4.07,3.98,.11,0xf1f0eb);
  disk(12.17,16.58,16.63,.068,0x687d8d);
  disk(7.36,8.36,10.75,.12,0x7a858a);
  disk(7.27,8.36,8.36,.15,0xc4cdcf);
  for(let i=0;i<60;i++){
    const a=2*Math.PI*i/60, x=Math.cos(a),z=Math.sin(a);
    const q=(da,r,y)=>at(Math.cos(a+da)*r,y,Math.sin(a+da)*r);
    const start=.003,end=Math.PI/30-.003;
    windows.pane(q(start,13.13,8.76),q(end,13.13,8.76),q(end,14.31,11.67),q(start,14.31,11.67));
    if(i%2===0)bar([x*2.7,7.23,z*2.7],[x*10.48,7.25,z*10.48],.108,steel);
    bar([x*13.02,8.75,z*13.02],[x*14.36,11.86,z*14.36],i%5===0?.37:.097,i%5===0?0x93a1a7:navy);
    if(i%3===0)bar([x*10.8,7.63,z*10.8],[x*13.35,8.12,z*13.35],.15,steel);
    if(i%5===0)bar([x*14.26,11.59,z*14.26],[x*15.65,11.7,z*15.65],.30,light);
  }
  // Puesto elevado de bandera y cronometraje bajo el ovni, a la izquierda.
  const judge=0x1862bc;
  box(-2.7,1.38,-8.71,.32,3.14,.36,steel);
  box(-2.7,2.71,-8.09,2.06,1.05,1.96,judge);
  box(-2.7,2.1,-8.09,2.12,.18,2,navy);
  box(-2.7,4.59,-8.09,2.32,.19,2.15,judge);
  for(const x of [-3.61,-1.79])for(const z of [-8.96,-7.22])box(x,3.86,z,.085,1.45,.085,steel);
  box(-2.7,3.62,-8.93,1.88,.97,.18,glass);
  box(-2.7,3.33,-7.24,1.87,.15,.12,light);
  bar([-2.7,.82,-8.72],[-2.7,2.16,-7.36],.17,steel);
  // Pasarela acristalada hacia la torre del pit lane.
  box(0,8.32,-23,5.8,.58,22,white);
  box(0,10.1,-23,5.15,3.12,22,glass);
  box(0,11.77,-23,6,.42,22,white);
  for(let i=13;i<=33;i+=1.55)box(0,10.1,-i,5.25,3.14,.083,steel,false);
  // Semáforo suspendido hacia los puestos de salida.
  box(-12.2,7.35,0,.68,1.53,3.42,0x141b24);
  for(let i=-2;i<=2;i++) for(const y of [6.98,7.57]){
    const lens=shell(new THREE.CylinderGeometry(.217,.22,.11,16),0x571b24);
    lens.rotation.z=Math.PI/2; lens.position.set(-12.58,y,i*.63);
  }
  for(const v of [-10.2,10.2])box(-1,1,v,6.8,1.73,2.8,blue);
}

function pitComplex(scene,course,kit,sign,heightAt,windows) {
  const axis=course.world(0), yaw=Math.atan2(-.933,-.36);
  const {box,bar,at}=kit.frame(axis,yaw);
  const rand=randomFrom(731);
  garages(scene,{box,bar,at},windows,course);
  // Fachada escalonada, garajes, hospitalidad y cabinas de cronometraje.
  box(-55,4.8,-41,294,12.8,29,0xa7adb3);
  box(-55,4.95,-26.48,294,1.12,1,white);
  box(-55,6.94,-26.81,294,2.96,2,glass);
  box(-55,8.46,-26.96,296,.57,4.7,white);
  box(-55,9.82,-28.44,295,2.1,2.6,navy);
  box(-55,11.08,-30,296,.56,10.8,0xb5c4d2);
  box(-55,11.4,-41,296,.33,33,white);
  box(-55,11.71,-25,296,.29,.48,steel);
  const team=teams;
  for(let i=0;i<42;i++){
    const u=-198.5+7*i;
    const c=team[Math.floor(i/2)%team.length];
    box(u,2.45,-26.39,6.61,4.35,.48,navy);
    box(u,4.74,-26,6.85,.72,.44,c,false);
    box(u-3.38,4,-25.9,.26,9.6,.26,white,false);
    box(u,6.91,-25.72,.083,2.5,.1,light,false);
    box(u,9.78,-27.09,.12,2.12,.15,steel,false);
    if(i%2===0) {
      box(u,11.9,-41,4.3,1.6,4.7,light);
    }
  }
  box(77,8,-39,31,16,24,white);
  box(77,12,-26.75,30,4.5,2.4,glass);
  box(77,14.5,-26.75,31,.38,4,0xc1d2e0);
  box(77,16.38,-39,33,.52,26,0xd1d7da);
  for(let u=63;u<91;u+=2.45)box(u,12.1,-25.4,.11,4.35,.26,white,false);
  bar([67,15,-42],[67,23,-42],.105,steel);
  for(const u of [-115,53,111]){
    box(u,2.75,-9.6,.39,6,.40,blue);
    box(u,5.47,-7.2,.37,.31,5.2,blue);
    box(u,4.83,-5.24,.6,1.27,.93,navy);
  }
  // Semáforos y salida de boxes.
  for(const u of [128,138,148]) {
    const service=kit.frame(course.world(u,-29),yaw);
    service.box(0,1.27,0,5.28,2.53,2.54,0xf4e720);
    service.box(1.7,1.65,0,1.97,1.12,2.62,navy);
    service.box(0,1,0,5.34,.38,2.68,0x25a879);
    service.box(1,2.68,0,.42,.28,1.25,blue);
    for(const k of [-1,1]) service.box(1.6*k,.45,0,.89,.92,2.63,0x252731);
  }
  // Zona de asistencia y camiones tras los garajes.
  for(let j=0;j<2;j++)for(let i=0;i<20;i++) {
    const u=-100+11*i, v=-72-j*24;
    if(j===1 && u<0)continue;
    const [x,,z]=at(u,0,v),y=heightAt(x,z);
    box(u,y+1.6,v,4.1,3.47,13.7,rand()<.48?white:team[i%7]);
    box(u,y+2.18,v+7.82,3.62,3.02,2.2,white);
    box(u,y+2.52,v+8.99,3.19,.8,.1,navy,false);
  }
  const building=kit.frame(course.world(265,-48),yaw);
  building.box(0,3.6,0,58,11,18,white);
  for(const y of [2.4,5.45,8.25])building.box(0,y,0,58.4,1.56,18.55,glass);
  building.box(0,9.4,0,60,.55,20,white);
  for(let i=0;i<20;i++){
    const x=-29+2.9*i;
    building.box(x,5.43,0,.2,9.3,18.64,light,false);
    for(const y of [2.4,5.45,8.25]){
      const q=(u,h)=>building.at(x+u,y+h,9.31);
      windows.pane(q(.11,-.74),q(2.81,-.74),q(2.81,.74),q(.11,.74));
    }
  }
  for(const x of [-23,-14,-5,4,13,22])building.box(x,10.01,0,3.9,.85,3.95,steel,false);
  sign(at(19,5.55,-25.44),at(47,5.55,-25.44),2.42,"Rótulo de boxes",
    (c,w,h)=>letters(c,w,h,"CIRCUITO DE JEREZ   •   ÁNGEL NIETO","#123974","#ffffff","italic bold"));
}

function bridge(course,kit,sign,m) {
  const {at,box,bar}=kit.frame(course.world(m),course.tangent(m/LENGTH));
  const size=m>4000 ? 25 : 16;
  const front=-1.52;
  for(const s of [-1,1]){
    const v=s*size;
    for(const u of [-1.22,1.22])box(u,3.55,v,.24,8.2,.33,steel);
    for(let i=0;i<5;i++){
      bar([-1.22,i*1.52,v],[1.22,(i+1)*1.52,v],.13,steel);
      bar([1.22,i*1.52,v],[-1.22,(i+1)*1.52,v],.13,steel);
    }
  }
  box(0,6.86,0,2.82,2.68,2*size,navy);
  box(0,8.26,0,2.93,.17,2*size+.3,steel);
  box(0,5.38,0,2.75,.34,2*size,steel);
  for(let i=-size;i<=size;i+=3)box(0,8.67,i,.10,1.0,.10,steel,false);
  box(0,9.11,0,.08,.08,2*size,steel,false);
  box(0,4.95,0,.49,.79,1.53,navy);
  // Parte posterior de la estructura vista por la cámara frontal de la moto.
  for(let v=-size;v<size-.5;v+=5){
    const end=Math.min(size,v+5);
    for(const y of [5.66,8.03])box(1.46,y,(v+end)*.5,.1,.12,end-v,steel,false);
    for(const y of [5.68,8.05])bar([1.51,y,v],[1.51,13.73-y,end],.099,steel);
    box(1.47,6.85,v,.135,2.59,.18,steel,false);
  }
  sign(at(front,5.57,-size),at(front,5.57,size),2.61,"Pórtico de Andalucía",(c,w,h)=>{
    const gradient=c.createLinearGradient(0,0,w*.3,h);
    ["#141c37","#982e52","#d89647","#618548","#184763","#18203a"].forEach((col,i)=>gradient.addColorStop(i/5,col));
    for (let i=0;i<3;i++){
      c.save(); c.translate(i*w/3,0);
      letters(c,w/3,h,"Andalucía",gradient,"#ffffff","italic bold",.78);
      c.restore();
    }
  },2048,160);
}

// El pórtico ligero antes de Michelin tiene una cercha más baja y abierta.
// Usamos un rótulo propio en la lona de los patrocinadores del evento.
function michelinBridge(course,kit,sign) {
  const d=506;
  const {at,box,bar}=kit.frame(course.world(d),course.tangent(d/LENGTH));
  const left=-margin(d,-1)-1.4,right=margin(d,1)+1.4;
  const mid=(left+right)*.5, width=right-left;
  const frame=0x46525c;
  for(const v of [left,right]){
    for(const u of [-.61,.61])box(u,3.54,v,.18,7.92,.17,frame);
    for(let i=0;i<5;i++){
      const s=i%2?1:-1;
      bar([.61*s,i*1.48,v],[-.61*s,(i+1)*1.48,v],.14,frame);
    }
    box(0,.27,v,2.1,1.3,1.38,concrete);
  }
  for(const u of [-.6,.6])for(const y of [5.24,7.53])box(u,y,mid,.13,.14,width+.4,frame);
  for(let i=0;i<22;i++){
    const a=left+width*i/22,b=left+width*(i+1)/22;
    bar([.6,i%2?5.24:7.53,a],[.6,i%2?7.53:5.24,b],.16,frame);
    bar([-.6,5.24,a],[.6,5.24,b],.11,frame);
  }
  box(0,5.15,mid,1.39,.18,width,frame);
  box(-.49,6.44,mid,.12,2.14,width,white);
  sign(at(-.69,5.33,left),at(-.69,5.33,right),2.13,"Pórtico de Michelin",(c,w,h)=>{
    c.fillStyle="#f1f3f6";c.fillRect(0,0,w,h);
    const step=w/12;
    for(let i=0;i<12;i++){
      const x=(i+.5)*step;
      c.beginPath();c.ellipse(x,h/2,.405*step,h*.41,-.09,0,Math.PI*2);
      c.fillStyle="#cc2e39";c.fill();
      c.strokeStyle="#183550";c.lineWidth=h*.034;c.stroke();
      c.fillStyle="white";c.textAlign="center";c.textBaseline="middle";
      c.font="italic bold "+Math.round(h*.46)+"px Arial";
      c.fillText("JEREZ",x,h*.53,step*.65);
    }
  },3072,128);
}

function landmarks(scene,course,kit,sign,windows) {
  const pool=new Map();
  function stand(x,z,dx,dz,side,width,type,height,occupancy=69,color="#3d72b2",base) {
    const len=Math.hypot(dx,dz),nx=-dz/len*side,nz=dx/len*side;
    const site={x,z,nx,nz,width,type,height,color,occupancy,ads:false};
    site.profile=frontage(site);
    const group=buildStand(site,pool);
    const levels = Array.from({length:9},(_,i)=>{
      const [a,,b]=site.profile.at(width*i/8,0,1.2);
      return course.ground(a,b);
    });
    const low=Math.min(...levels);
    group.position.y=base ?? Math.min(low+2.25,course.ground(x,z)+.45);
    if(group.children[1])group.children[1].userData.spectators=true;
    // El graderío descansa en un muro de contención que cierra el talud.
    const bottom=low-4, h=group.position.y-bottom+.06;
    kit.make(x+nx*8,bottom+h/2,z+nz*8,width-.1,h,15.95,
      concrete,Math.atan2(dz,dx),false);
    for(const mesh of group.children){mesh.castShadow=mesh.material.alphaTest===0; mesh.receiveShadow=true;}
    scene.add(group);
  }
  terraces(scene,kit,windows);
  stand(930,417,2,7,1,82,"tubularCubierta",8);
  stand(1090,347,1,0,-1,90,"abierta",7);
  stand(1194,357,1,0,-1,95,"tubular",6);
  stand(1227,605,0,1,-1,108,"abierta",8);
  stand(1271,521,-1,1,-1,65,"hospitality",10);
  stand(1123,1371,-.8,.60,-1,102,"tubular",9);
  stand(697,1174,-.86,-.51,-1,102,"abierta",9);
  stand(1288,1032,-.36,-1,1,72,"abierta",9);
  // Torre del cerro de Lorenzo. Tres pisos acristalados y cabina
  // panorámica más ancha sobre el núcleo circular de hormigón.
  const towerHeight=course.ground(1297,929);
  const tower=kit.frame([1297,towerHeight,929],0);
  const mast=new THREE.Group();
  mast.name="Torre de Lorenzo";
  mast.position.set(1297,towerHeight,929);
  scene.add(mast);
  const rings=new Map();
  function drum(y,r,height,c,facets=24) {
    if(!rings.has(c))rings.set(c,new THREE.MeshPhongMaterial({color:c,shininess:54}));
    const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,height,facets),rings.get(c));
    m.position.y=y;m.castShadow=m.receiveShadow=true;mast.add(m);
  }
  drum(-1,10,3.8,concrete);
  drum(6,3.42,15,0xd1d3d0);
  for(let i=0;i<4;i++){
    const y=10.6+3.45*i,r=i===3?6.95:5.54;
    drum(y-.37,r,.86,white,12);
    drum(y+1.29,r-.18,2.52,0x23506b,12);
    drum(y+2.63,r,.49,i===3?0x9a2c39:light,12);
    for(let k=0;k<12;k++){
      const a=Math.PI*k/6;
      const corner=(da,h)=>tower.at(Math.sin(a+da)*(r-.136),y+h,Math.cos(a+da)*(r-.136));
      windows.pane(corner(.011,.09),corner(Math.PI/6-.011,.09),corner(Math.PI/6-.011,2.38),corner(.011,2.38),0x25506c);
      tower.box(Math.sin(a)*(r-.16),y+1.29,Math.cos(a)*(r-.16),.15,2.61,.15,navy,false);
    }
  }
  drum(24.03,7.15,.42,white);
  drum(26.77,1.58,5.3,0x252f37);
  drum(29.5,1.83,.77,0xbd1b29);
  drum(32,.45,4.7,steel);
  tower.box(0,34,0,3.93,.62,.65,0xea3534);
  tower.bar([0,31,0],[0,38.2,0],.17,steel);
  for(let i=0;i<22;i++){
    const angle=Math.PI*i/11;
    tower.box(6.7*Math.cos(angle),24.7,6.7*Math.sin(angle),.093,1.13,.092,steel,false);
  }
  // Carpas blancas a la salida de Michelin.
  const tent=new THREE.ConeGeometry(6.7,5.7,4);
  const vinyl=new THREE.MeshLambertMaterial({color:white});
  for(let i=0;i<5;i++){
    const x=1226+i*11,z=545-i*8,y=course.ground(x,z);
    const mesh=new THREE.Mesh(tent,vinyl);
    mesh.position.set(x,y+6,z);mesh.rotation.y=.17;mesh.castShadow=true;
    scene.add(mesh);kit.make(x,y+1.25,z,9.4,4,9.4,white,-.61);
  }
}

function trackside(course,kit,sign) {
  for(const [m,side,list] of [
    [320,1,[200,150,100,50]],[565,-1,[100,50]],[1330,-1,[150,100,50]],
    [2136,-1,[350,300,250,200,150,100,50]],[2700,1,[100,50]],
    [3045,-1,[150,100,50]],[3516,-1,[100,50]],[4040,1,[200,150,100,50]],
  ])for(const mark of list){
    const d=m-mark, offset=side*Math.min(13.5,margin(d,side)-1);
    const {at,box}=kit.frame(course.world(d,offset,course.surface(d/LENGTH,offset)-course.height(d/LENGTH)),course.tangent(d/LENGTH));
    box(0,.97,0,.094,2,.105,steel);
    box(0,1.88,0,.14,1.02,1.8,0xfaf8f5);
    sign(at(-.078,1.41,-.86),at(-.078,1.41,.86),.94,"Frenada "+mark,
      (c,w,h)=>letters(c,w,h,String(mark),"#fafafa","#101b26","bold",.9),256,144);
  }
  for(const d of POSTS){
    const side=d%2?1:-1;
    const offset=side*(margin(d,side)+3);
    const [x,,z]=course.world(d,offset);
    const {box,bar}=kit.frame([x,course.ground(x,z),z],course.tangent(d/LENGTH));
    box(0,1,0,4.2,2.3,2.4,0xb6b9b6);
    box(0,2.23,-side*1.22,4.8,.18,.11,white,false);
    for(const k of [-1,1])box(k*1.87,2.09,-side*1.22,.12,.43,.13,steel,false);
    box(-3,1,0,1.14,2.13,1.1,0xef5814);
    if(d%2){
      bar([4,0,0],[4,25,0],.22,light);
      for(let j=0;j<3;j++)box(3.2+j*.82,24,0,.78,.85,.39,steel,false);
    }
  }
}

export function buildings(scene,course,kit,{sign},heightAt) {
  const windows=glazing(scene);
  pitComplex(scene,course,kit,sign,heightAt,windows);
  saucer(scene,course,kit,windows);
  michelinBridge(course,kit,sign);
  bridge(course,kit,sign,1936);
  bridge(course,kit,sign,4194);
  landmarks(scene,course,kit,sign,windows);
  windows.finish();
  trackside(course,kit,sign);
}
