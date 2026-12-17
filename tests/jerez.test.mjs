import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildRaceTimeline, placeRider, raceStateAt, timeAtProgress } from "../src/utils/trackModel.js";
import { loadTrackTextures } from "../src/components/race3d/track.js";
import { bikeGeometry } from "../src/components/race3d/bikeModel.js";
import { incidentAt, prepareIncident } from "../src/components/race3d/incidents.js";
import {
  createCourse, LENGTH, SECTIONS, TURNS, idealLine, sectionAt, wrap, visualProgress, simulationProgress, halfWidth, margin,
} from "../src/components/race3d/jerez/course.js";
import { seatPlan, underTerrace } from "../src/components/race3d/jerez/terraces.js";
import { resolutionControl } from "../src/components/race3d/jerez/adaptive.js";
import { addJerez } from "../src/components/race3d/jerez/venue.js";
import { createJerezDirector } from "../src/components/race3d/jerez/director.js";
import {
  field, track, model, LAP, previewAt, timeAtStation, exhibition,
} from "../src/components/race3d/jerez/demo.js";

const circuit = createCourse(model);
const ref = field[4];
const sample = (d,solo=false) => previewAt(timeAtStation(d,ref.id),ref.id,solo);
const near = (a,b,tolerance) => assert.ok(Math.abs(a-b)<tolerance, a+" frente a "+b);

test("Jerez · la galería de meta alterna bloques azules y blancos y Crivillé se lee asiento a asiento",()=>{
  const front=seatPlan(true), stand=seatPlan(false);
  const total=p=>p.levels*p.bays.reduce((n,b)=>n+b.n,0);
  assert.equal(total(front),3146);
  assert.equal(total(stand),6864);
  for(const [k,b] of front.bays.entries()){
    if(k>0)assert.notEqual(b.ink(0,0),front.bays[k-1].ink(0,0));
    for(let i=0;i<b.n;i++)assert.equal(b.ink(i,front.levels-1),b.ink(0,0));
  }
  // Siete letras, las dos de DE y cinco de Jerez. Las letras comparten
  // pasillos en RC y ER. Los huecos en C, O y DE deben quedar limpios.
  const row=r=>stand.bays.map(b=>Array.from({length:b.n},(_,i)=>b.ink(i,r)));
  const white=0xefe9d7,blue=0x1862a9,red=0xcd3541;
  assert.ok(row(0).flat().every(c=>c===white));
  assert.ok(row(7).every(b=>b.some(c=>c===blue) && b.some(c=>c===white)));
  assert.equal(row(7)[0][15],white);
  assert.equal(row(7)[6][9],white);
  assert.equal(row(7)[6][15],blue);
  assert.ok(row(12)[7].every(c=>c===white));
  assert.ok(row(25)[6].every(c=>c===red));
  assert.equal(row(25).flat().filter(c=>c===red).length,34);
  assert.ok(stand.gap(17)>stand.gap(16));
});

test("Jerez · las estaciones conservan el orden y cierran la vuelta en meta",()=>{
  assert.equal(track.id,"jerez");
  assert.equal(circuit.lengthM,LENGTH);
  assert.equal(circuit.n,1080);
  assert.equal(TURNS.length,13);
  assert.deepEqual(circuit.world(0),circuit.world(LENGTH));
  const ys=[];
  let previous=-Infinity;
  for(let i=-150;i<2200;i++){
    const u=i/1024, projected=visualProgress(u);
    assert.ok(projected>previous);
    near(simulationProgress(projected),u,1e-6);
    previous=projected;
    const h=circuit.height(u);
    near(circuit.height(u+1),h,1e-6);
    ys.push(h);
    assert.ok(Math.abs(circuit.grade(u))<.096);
    assert.ok(Math.abs(circuit.lean({status:"running",trackProgress:u}))<1.04);
  }
  assert.ok(Math.max(...ys)-Math.min(...ys)>16);
  assert.ok(circuit.height(350/LENGTH)>circuit.height(0)+6);
  assert.ok(circuit.height(1400/LENGTH)>circuit.height(1640/LENGTH));
  assert.equal(model.n,360);
  assert.equal(model.height,undefined);
});

test("Jerez · los saltos a curva y el cronómetro leen la misma línea de tiempo",()=>{
  for(const [d] of TURNS){
    const state=sample(d);
    near(state.d,d,.01);
    assert.equal(state.rows.length,22);
    assert.equal(state.position,5);
    assert.equal(sample(d,true).rows.length,1);
    const v=circuit.project(state.ref);
    const r=state.ref;
    assert.notEqual(v,r);
    assert.equal(v.progress,r.progress);
    assert.equal(v.status,r.status);
    assert.equal(v.info,r.info);
    assert.ok(Math.abs(v.lateralM)<halfWidth(d));
    assert.ok(Math.abs(v.lateralM)>3.2);
  }
  const end=circuit.project(previewAt(LAP-.0001,ref.id,false).ref);
  const start=circuit.project(previewAt(.0001,ref.id,false).ref);
  assert.ok(Math.hypot(end.x-start.x,end.y-start.y)<.04);
});

test("Jerez · las 22 motos permanecen en la pista durante la vuelta de exhibición",()=>{
  for(let i=0;i<1000;i++){
    const frame=previewAt(i/10,ref.id,false);
    assert.ok(frame.speed>40 && frame.speed<340);
    const positions=frame.rows.map(circuit.project);
    for(const row of positions){
      const f=wrap(row.trackProgress);
      assert.ok(Math.abs(row.lateralM)<halfWidth(f*LENGTH));
      assert.ok(Number.isFinite(circuit.heading(row)));
      const [x,y,z]=circuit.world(f*LENGTH,row.lateralM);
      near(x,row.x*circuit.metersPerUnit,1e-6);
      near(z,row.y*circuit.metersPerUnit,1e-6);
      near(y,circuit.height(f),1e-6);
    }
    for(let j=0;j<positions.length;j++)for(let k=j+1;k<positions.length;k++){
      const a=positions[j],b=positions[k];
      assert.ok(Math.hypot(a.x-b.x,a.y-b.y)*circuit.metersPerUnit>2.05);
    }
  }
});

test("Jerez · las cámaras ven al piloto bajo los cuatro pórticos, también en vertical",()=>{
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
    addJerez(scene,circuit,maps,null,{capabilities:{maxTextureSize:8192},shadowMap:{}});
  } finally {
    if(doc===undefined)delete globalThis.document;
    else globalThis.document=doc;
    if(width===undefined)delete globalThis.innerWidth;
    else globalThis.innerWidth=width;
  }
  scene.updateMatrixWorld();
  const blockers=[];
  scene.traverse(o=>{
    if(!o.isMesh || o.name==="Cielo de la campiña")return;
    if(!o.material.transparent || o.name==="Malla de protección")blockers.push(o);
  });
  assert.equal(scene.getObjectByName("Pórtico de Michelin").isMesh,true);
  for(const [name,count] of [["Tribuna de meta",3146],["Álex Crivillé",6864]]){
    const seats=scene.getObjectByName("Butacas · "+name);
    assert.ok(seats.isInstancedMesh);
    assert.equal(seats.count,count);
    assert.equal(seats.instanceColor.count,count);
    assert.equal(seats.material.map,null);
  }
  assert.ok(!scene.getObjectByName("Circuito de Jerez"));
  const coord=new THREE.Vector3(), transform=new THREE.Matrix4();
  let trees=0;
  scene.traverse(o=>{
    if(!["Pinos, acebuches y matorral","Afloramientos de caliza"].includes(o.name))return;
    for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,transform);
      coord.setFromMatrixPosition(transform);
      const width=new THREE.Vector3().setFromMatrixScale(transform);
      const r=Math.max(width.x,width.z)*(o.name==="Afloramientos de caliza"?1:.50);
      assert.ok(!underTerrace(coord.x,coord.z,r),o.name+" dentro de la tribuna");
      const p=circuit.nearest(coord.x,coord.z);
      if(p)assert.ok(p.d>margin(p.f*LENGTH,p.off<0?-1:1)+1.5,o.name+" en la escapatoria");
      trees++;
    }
  });
  assert.ok(trees>1000);
  const camera=new THREE.PerspectiveCamera(), direct=createJerezDirector(circuit,track,camera);
  const ray=new THREE.Raycaster(), look=new THREE.Vector3(), hits=[];
  function check(d,mode,size) {
    const row=circuit.project(sample(d).ref);
    direct({rows:[row],focusId:row.id,mode,fill:true},size,0);
    look.set(row.x*circuit.metersPerUnit,circuit.height(row.trackProgress)+.76,row.y*circuit.metersPerUnit);
    look.sub(camera.position);
    ray.far=look.length()-.25;
    ray.set(camera.position,look.normalize());
    hits.length=0;
    ray.intersectObjects(blockers,false,hits);
    const obj=hits[0]?.object;
    assert.ok(!obj,mode+" "+size.w+" px en "+d+" m, obstrucción de "+(obj?.name || obj?.parent.name));
  }
  for(const size of [{w:1600,h:900},{w:390,h:844},{w:360,h:900}]){
    for(const mode of ["follow","tactical","tv"])for(const bridge of [86,506,1936,4194]){
      for(let d=bridge-2;d<=bridge+16;d+=2)check(d,mode,size);
    }
  }
  if(process.env.JEREZ_VISIBILIDAD==="1"){
    for(let d=0;d<LENGTH;d++)check(d,"tv",{w:1600,h:900});
  }
});

test("Jerez · en solitario se sigue la línea libre y las referencias coinciden con cada ápice",()=>{
  for(const [i,[at]] of TURNS.entries()){
    const s=sectionAt(at);
    assert.equal(s.turn,i+1);
    assert.equal(sectionAt(at-48),s);
    for(const rider of field){
      const t=timeAtStation(at,rider.id);
      const row=circuit.project(previewAt(t,rider.id,true).ref);
      near(row.lateralM,idealLine(at/LENGTH),.04);
    }
  }
  for(const s of SECTIONS)assert.equal(sectionAt(s.station),s);
  assert.equal(sectionAt(1936).label,"Recta de atrás");
  assert.equal(sectionAt(LENGTH-.1),sectionAt(86));
});

test("Jerez · las carreras de tres vueltas en seco y lluvia terminan con adelantamientos y sin solapes",()=>{
  for(const rain of [false,true]){
    const {frames,laps,lapSeconds,playerRiderIds}=exhibition(ref,rain);
    assert.equal(laps,3);
    assert.ok(playerRiderIds.includes(ref.id));
    const timeline=buildRaceTimeline(model,frames,laps,lapSeconds);
    let finish=null, previous=null, changes=0, minSeparation=Infinity;
    for(let i=0;i<=(laps*lapSeconds+14)*6;i++){
      const state=raceStateAt(model,timeline,i/6);
      const positions=state.rows.map(circuit.project);
      const order=state.order.map(r=>r.id).join(",");
      if(previous && order!==previous)changes++;
      previous=order;
      for(let j=0;j<positions.length;j++){
        const a=positions[j];
        assert.ok(Math.abs(a.lateralM)<halfWidth(wrap(a.trackProgress)*LENGTH));
        for(let k=0;k<j;k++){
          const b=positions[k];
          const dx=(a.x-b.x)*circuit.metersPerUnit, dz=(a.y-b.y)*circuit.metersPerUnit;
          if(Math.abs(dx)>3 || Math.abs(dz)>3)continue;
          // La envolvente longitudinal de dos motos en paralelo es mayor que la transversal.
          const yaw=circuit.heading(a), cos=Math.cos(yaw), sin=Math.sin(yaw);
          const along=dx*cos+dz*sin, across=dz*cos-dx*sin;
          minSeparation=Math.min(minSeparation,Math.hypot(across/.75,along/2.1));
        }
      }
      if(state.finished){finish=state;break;}
    }
    assert.ok(finish && changes>=8);
    assert.ok(minSeparation>1 && Number.isFinite(minSeparation));
    assert.deepEqual(finish.order.map(r=>r.id),frames.at(-1).order.map(r=>r.id));
  }
});

test("Jerez · las dos ruedas apoyan sin hundir carenado ni rodilla en los tres niveles de detalle",()=>{
  for(const [detail,close] of [[false,false],[true,false],[true,true]]){
    const geometry=bikeGeometry(detail,circuit.raceKit,close);
    circuit.fitBike(geometry,detail);
    const {position,rig}=geometry.attributes;
    for(const tilt of [-1.014,-.94,-.77,-.42,0,.42,.77,.94,1.014]){
      const {rise,pitch}=circuit.tyreContact(tilt,detail);
      const c=Math.cos(tilt),s=Math.sin(tilt), lean=tilt/.85;
      let front=Infinity,rear=Infinity,low=Infinity;
      for(let i=0;i<position.count;i++){
        const knee=rig.getY(i);
        const z=position.getZ(i)+rig.getX(i)*lean+Math.max(0,knee*lean)*Math.sign(knee);
        const y=rise+position.getX(i)*Math.sin(pitch)+(position.getY(i)*c-z*s)*Math.cos(pitch);
        low=Math.min(low,y);
        if(rig.getZ(i)>0)front=Math.min(front,y);
        if(rig.getZ(i)<0)rear=Math.min(rear,y);
      }
      near(front,0,.001);
      near(rear,0,.001);
      assert.ok(low>-.001);
    }
    geometry.dispose();
  }
});

test("Jerez · la resolución se mantiene fija al exportar aunque el dibujo tarde más que la reproducción",()=>{
  const doc=globalThis.document, win=globalThis.window;
  try {
    globalThis.document={hidden:false,hasFocus:()=>true};
    globalThis.window={devicePixelRatio:1.5};
    const sizes=[];
    const control=resolutionControl({setDrawingBufferSize:(w,h,r)=>sizes.push([w,h,r])});
    control.size(1280,720);
    const live={paused:false,lightweight:false};
    for(let i=0;i<100;i++)control.tick(i*120,{...live,frameTimeMs:i*1000/60});
    assert.deepEqual(sizes,[[1280,720,1.5]]);
    for(let i=100;i<160;i++)control.tick(i*120,live);
    assert.ok(sizes.at(-1)[2]<1.5,"La vista en directo debe poder bajar la resolución");
  } finally {
    if(doc===undefined)delete globalThis.document;
    else globalThis.document=doc;
    if(win===undefined)delete globalThis.window;
    else globalThis.window=win;
  }
});

test("Jerez · el primer fotograma espera a las texturas y admite una imagen fallida",()=>{
  const doc=globalThis.document, pending=[];
  try {
    globalThis.document={
      createElementNS(){
        const image=new EventTarget();
        pending.push(image);
        return image;
      },
      createElement(){
        const ctx={fillRect(){}};
        return {getContext:()=>ctx};
      },
    };
    let ready=0;
    const maps=loadTrackTextures(()=>ready++);
    assert.equal(pending.length,6);
    for(const image of pending){
      assert.equal(ready,0);
      image.dispatchEvent(new Event(image.src.endsWith("mineral.webp")?"error":"load"));
    }
    assert.equal(ready,1);
    assert.equal(maps.mineral.image.width,1);
    assert.equal(maps.mineral.image.getContext("2d").fillStyle,"#cbcbcb");
    for(const map of Object.values(maps)){
      assert.ok(map.image && map.version>0);
      map.dispose();
    }
  } finally {
    if(doc===undefined)delete globalThis.document;
    else globalThis.document=doc;
  }
});

test("Jerez · los dos patrocinadores del carenado quedan fuera de las entradas de aire",()=>{
  const geo=bikeGeometry(true,circuit.raceKit,true),{finish:f,uv:u,position:p}=geo.attributes;
  const painted=[[0,0],[0,0]];
  try {
    for(let i=0;i<f.count;i++){
      if(u.getX(i)<9 || Math.abs(p.getZ(i))<.08)continue;
      for(const k of [0,1]){
        const x=k?u.getX(i)-12:f.getZ(i),v=k?u.getY(i):f.getW(i);
        // Rectángulos de los patrocinadores en el atlas de 256 × 176.
        if(Math.abs(x-.5)>(k?74.5:117)/256 || Math.abs(v-(k?143:59)/176)>(k?24:51)/176)continue;
        if(p.getX(i)>.21)assert.ok(f.getY(i)>-.15,"Logotipo sobre el fondo del canal");
        if(f.getY(i)===1)painted[k][p.getZ(i)>0?1:0]++;
      }
    }
    assert.ok(painted.flat().every(n=>n>40),"Falta rotulación en un lateral");
  } finally {
    geo.dispose();
  }
});

test("Jerez · girar la cámara en móvil deja ambas ruedas en plano y el muro detrás de la cámara",()=>{
  const {frames,laps,lapSeconds}=exhibition(ref,false);
  const timeline=buildRaceTimeline(model,frames,laps,lapSeconds);
  const rows=raceStateAt(model,timeline,0).rows.map(circuit.project);
  const camera=new THREE.PerspectiveCamera(),direct=createJerezDirector(circuit,track,camera);
  const point=new THREE.Vector3();
  for(const [w,h,left,bottom] of [[320,680,140,225],[390,844,140,190],[844,390,184,118],[1044,682,184,118]]){
    const insets={left,right:16,top:56,bottom};
    for(const row of rows)for(let angle=-180;angle<180;angle+=12){
      const {pose,layout}=direct({rows,focusId:row.id,mode:"detail",fill:true,insets,orbit:{angle}},{w,h},0);
      const nearWall=circuit.nearest(camera.position.x,camera.position.z);
      assert.ok(nearWall && nearWall.off>-margin(nearWall.f*LENGTH,-1)+.19,"Valla de boxes a "+angle+"°");
      const yaw=circuit.heading(row);
      // Contacto de los neumáticos, extremos longitudinales y casco.
      for(const [x,y] of [[-.73,0],[.73,0],[-1.045,.32],[1.045,.32],[.19,1.34]]){
        point.set(pose.x+x*Math.cos(yaw),circuit.height(row.trackProgress)+y,pose.z+x*Math.sin(yaw));
        point.project(camera);
        const u=(point.x+1)*w/2-left,v=(1-point.y)*h/2-insets.top;
        assert.ok(u>0&&u<layout.freeW&&v>0&&v<layout.freeH,`${w} px a ${angle}° (${u}, ${v})`);
      }
    }
  }
});

test("Jerez · el horizonte es continuo en los cambios de dirección y el cruce de meta",()=>{
  let prev=null, yawRate=null, rollRate=null;
  const fps=60;
  for(let i=0;i<=fps*LAP+2;i++){
    const row=circuit.project(previewAt((i%(fps*LAP))/fps,ref.id,true).ref);
    const yaw=circuit.heading(row,3.1), roll=circuit.lean(row);
    if(prev){
      const diff=yaw-prev.yaw;
      const turn=Math.atan2(Math.sin(diff),Math.cos(diff))*fps;
      const bank=(roll-prev.roll)*fps;
      assert.ok(Math.abs(turn)<1.4 && Math.abs(bank)<1.7);
      if(yawRate!==null){
        assert.ok(Math.abs(turn-yawRate)*fps<6);
        assert.ok(Math.abs(bank-rollRate)*fps<8);
      }
      yawRate=turn;
      rollRate=bank;
    }
    prev={yaw,roll};
  }
});

test("Jerez · las cámaras de seguimiento, TV, a bordo, táctica y detalle conservan encuadre y cota",()=>{
  const camera=new THREE.PerspectiveCamera(), direct=createJerezDirector(circuit,track,camera);
  const point=new THREE.Vector3();
  for(const size of [{w:1440,h:850},{w:390,h:820}]){
    const props={fill:true,focusId:ref.id,rows:[]};
    for(let d=0;d<LENGTH;d+=7){
      const row=circuit.project(sample(d,true).ref);
      props.rows=[row];
      for(const mode of ["follow","onboard","tv","tactical","detail"]){
        props.mode=mode;
        direct(props,size,0);
        const {x,y,z}=camera.position;
        assert.ok(y>circuit.ground(x,z)+.2,mode+" bajo el suelo en "+d);
        assert.ok(camera.projectionMatrix.elements.every(Number.isFinite));
        if(mode==="onboard")continue;
        point.set(row.x*circuit.metersPerUnit,circuit.height(row.trackProgress)+.79,row.y*circuit.metersPerUnit);
        point.project(camera);
        assert.ok(Math.abs(point.x)<.98 && Math.abs(point.y)<.95 && point.z<1,mode+" fuera de plano en "+d);
      }
    }
    direct({...props,focusId:null},size,0);
    for(let d=0;d<LENGTH;d+=10){
      point.fromArray(circuit.world(d)).project(camera);
      assert.ok(Math.abs(point.x)<1 && Math.abs(point.y)<1);
    }
  }
});

test("Jerez · la órbita mantiene el punto de mira y la distancia al girar en móvil",()=>{
  const camera=new THREE.PerspectiveCamera(),direct=createJerezDirector(circuit,track,camera);
  const target=new THREE.Vector3();
  for(const size of [{w:320,h:675},{w:390,h:844},{w:844,h:390},{w:1280,h:720}]){
    for(const d of [44,330,561,1325,2082,3334,3585,3960,4120,4290]){
      const row=circuit.project(sample(d,true).ref);
      let range;
      for(let angle=-180;angle<=180;angle+=15){
        const {pose}=direct({fill:true,focusId:row.id,rows:[row],mode:"detail",orbit:{angle}},size,0);
        target.set(pose.x,pose.y,pose.z);
        const dist=target.distanceTo(camera.position);
        if(range===undefined)range=dist;
        near(dist,range,.00001);
        target.project(camera);
        near(target.x,0,.0001);near(target.y,0,.0001);
        assert.ok(target.z<1 && target.z>0);
        assert.ok(camera.position.y>circuit.height(row.trackProgress)+.34);
      }
    }
  }
});

test("Jerez · la calle de boxes queda al lado correcto del muro",()=>{
  const {frames,laps,lapSeconds}=exhibition(ref,false);
  // El paso por meta posterior a la parada ya incluye los veinte segundos perdidos.
  const gap = frames[1].order.find(r=>r.id===ref.id).gap;
  for(const frame of frames.slice(2)){
    frame.order.find(r=>r.id===ref.id).gap=gap+20;
    frame.order.sort((a,b)=>a.gap-b.gap);
  }
  const timeline=buildRaceTimeline(model,frames,laps,lapSeconds,{[ref.id]:{1:20}});
  const rider=timeline.riders.find(r=>r.id===ref.id);
  for(let station=-280;station<275;station+=2){
    const progress=simulationProgress(1+station/LENGTH);
    const time=timeAtProgress(model,rider,lapSeconds,progress);
    const row=raceStateAt(model,timeline,time).rows.find(r=>r.id===ref.id);
    const v=circuit.project(row);
    near((v.trackProgress-1)*LENGTH,station,.02);
    const placed=placeRider(circuit,v,circuit.lane);
    const delta=Math.hypot(placed.x-v.x,placed.y-v.y)*circuit.metersPerUnit;
    if(station>=-150 && station<=143){
      assert.ok(delta>=margin(station,-1)+1.2,"muro en "+station);
      assert.ok(v.pitBlend>.96);
    }
    if(station<-265 || station>255)near(delta,0,.001);
  }
  for(const [d] of TURNS)for(const side of [-1,1]){
    const i=Math.round(d/LENGTH*circuit.n), edge=circuit.verge(i,side);
    near(Math.abs(edge.offset),margin(i*LENGTH/circuit.n,side),1e-6);
    const rise=Math.abs(circuit.surface(i/circuit.n,edge.offset)-circuit.height(i/circuit.n));
    assert.ok(rise<Math.abs(edge.offset)*.036);
  }
});

test("Jerez · las caídas conservan el apoyo y la cota del piloto y la moto",()=>{
  const frames=[{order:field,events:[]},{order:field,events:[{kind:"crash",riderId:ref.id}]}];
  const timeline=buildRaceTimeline(model,frames,1,LAP);
  const raw=timeline.riders.find(r=>r.id===ref.id);
  const row=raceStateAt(model,timeline,raw.crash.time+.1).rows.find(r=>r.id===ref.id);
  const projected=circuit.project(row);
  assert.equal(projected.status,"crashed");
  assert.equal(projected.crash,circuit.project(row).crash);
  assert.notEqual(projected.crash,row.crash);
  const site=prepareIncident(circuit,projected,0);
  const tilt=circuit.lean({...projected.crash.origin,status:"running"});
  for(const t of [0,.15,.65,1.2,4,8]){
    const event=incidentAt(circuit,site,t,tilt);
    for(const item of [event.bike,event.body]){
      near(item.elevation,circuit.ground(item.x,item.z),1e-6);
      near(item.floor,item.elevation,.051);
    }
  }
});
