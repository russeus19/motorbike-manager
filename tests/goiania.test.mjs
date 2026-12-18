import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { CIRCUIT_PROFILES, displayCircuitProfile } from "../src/data/circuits.js";
import { loadTrackTextures } from "../src/components/race3d/track.js";
import { loadSkies } from "../src/components/race3d/goiania/sky.js";
import { testVenue } from "./venue.js";
import { buildRaceTimeline, placeRider, raceStateAt, timeAtProgress } from "../src/utils/trackModel.js";
import { incidentAt, prepareIncident } from "../src/components/race3d/incidents.js";
import {
  createCourse, LENGTH, CONTROL, TURNS, sectionAt, halfWidth, idealLine, margin, pitOffset,
  visualProgress, simulationProgress, referenceSpeed,
} from "../src/components/race3d/goiania/course.js";
import { field, track, model, LAP, previewAt, timeAtStation, exhibition, gearAt } from "../src/components/race3d/goiania/demo.js";
import { GANTRIES } from "../src/components/race3d/goiania/equipment.js";
import { STANDS } from "../src/components/race3d/goiania/grandstands.js";
import { kerb, flags, shoulder } from "../src/components/race3d/goiania/runoff.js";
import { createGoianiaDirector } from "../src/components/race3d/goiania/director.js";
import { addGoiania } from "../src/components/race3d/goiania/venue.js";

const circuit=createCourse(model), ref=field[4];
const sample=d=>previewAt(timeAtStation(d,ref.id),ref.id,true);
const near=(x,y,tol)=>assert.ok(Math.abs(x-y)<tol,x+" frente a "+y);
const dense=process.env.GOIANIA_VISIBILIDAD==="1";

test("Goiânia · la ficha usa las medidas del GP sin cambiar el perfil de simulación",()=>{
  const base=CIRCUIT_PROFILES[1];
  const info=displayCircuitProfile(base);
  assert.equal(info.lengthKm*1000,LENGTH);
  assert.equal(info.cornersRight,9);
  assert.equal(info.cornersLeft,5);
  assert.equal(info.mainStraightM,994);
  assert.equal(info.cornersRight+info.cornersLeft,TURNS.length);
  assert.equal(info.direction,"horario");
  assert.deepEqual([base.lengthKm,base.cornersLeft,base.cornersRight,base.mainStraightM],[4.3,8,7,900]);
  assert.equal(displayCircuitProfile(info),info);
  assert.equal(displayCircuitProfile(CIRCUIT_PROFILES[0]),CIRCUIT_PROFILES[0]);
  assert.equal(displayCircuitProfile(null),null);
});

test("Goiânia · las marchas de la vuelta se mantienen al pasar por meta o rebobinar",()=>{
  assert.equal(gearAt(-.1),5);
  assert.equal(gearAt(0),gearAt(LAP));
  assert.equal(gearAt(.72),6);
  assert.equal(gearAt(5.52),3);
  assert.equal(gearAt(74.2),2);
  assert.equal(gearAt(88),4);
  for(let i=1;i<=LAP*25;i++)assert.ok(Math.abs(gearAt(i/25)-gearAt((i-1)/25))<=1);
});

test("Goiânia · la planta métrica cierra sin alterar la pista de la simulación",()=>{
  assert.equal(track.id,"brazil");
  assert.notEqual(circuit,model);
  assert.equal(circuit.lengthM,3835);
  assert.equal(CONTROL,0);
  assert.equal(sectionAt(CONTROL).turn,0);
  assert.equal(sectionAt(LENGTH).turn,0);
  const a=circuit.world(0);
  let length=0, low=Infinity, high=-Infinity;
  for(let i=0;i<circuit.n;i++){
    const [x,y,z]=circuit.world(i*LENGTH/circuit.n);
    const [u,,v]=circuit.world((i+1)*LENGTH/circuit.n);
    length+=Math.hypot(u-x,v-z);
    low=Math.min(low,y);
    high=Math.max(high,y);
    assert.ok(Math.abs(circuit.grade(i/circuit.n))<.05);
  }
  near(length,LENGTH,.2);
  assert.ok(high-low>17 && high-low<23);
  for(const d of [-LENGTH,LENGTH,3*LENGTH]){
    circuit.world(d).forEach((value,i)=>near(value,a[i],1e-8));
  }
});

test("Goiânia · la transformación conserva los tiempos al pasar por meta o saltar a una curva",()=>{
  let last=-Infinity;
  for(let i=-500;i<=3500;i++){
    const p=i/1000;
    const f=visualProgress(p);
    assert.ok(f>last);
    last=f;
    near(simulationProgress(f),p,1e-9);
    near(visualProgress(simulationProgress(p)),p,1e-9);
  }
  assert.equal(TURNS.length,14);
  for(const [i,[d]] of TURNS.entries()){
    const s=sample(d);
    assert.equal(sectionAt(s.d).turn,i+1);
    near(s.d,d,.01);
    near(circuit.project(s.ref).lateralM,idealLine(d/LENGTH),.012);
  }
  near(timeAtStation(681,ref.id),9.75,.12);
  near(timeAtStation(2123,ref.id),49,.18);
  near(timeAtStation(3293,ref.id),79.2,.15);
  near(LAP,90.68,.001);
  near(referenceSpeed(320/LENGTH)*3.6,320,3);
  near(referenceSpeed(2065/LENGTH)*3.6,69,3);
});

test("Goiânia · nueve derechas, cinco izquierdas y dos apoyos en la curva 4",()=>{
  const roll=d=>circuit.lean({status:"running",trackProgress:d/LENGTH})*180/Math.PI;
  assert.deepEqual(TURNS.map(([a])=>Math.sign(roll(a))),[1,1,1,1,-1,-1,-1,1,-1,-1,1,1,1,1]);
  assert.ok(idealLine(1458/LENGTH)>4.4 && idealLine(1615/LENGTH)>4.5);
  assert.ok(idealLine(1530/LENGTH)<-1.6);
  near(roll(LENGTH-.001),roll(0),.003);
  for(let d=0;d<LENGTH;d++){
    const k=roll(d);
    assert.ok(Math.abs(k)<59 && Math.abs(k-roll(d+1))<6);
    assert.ok(Math.abs(idealLine(d/LENGTH))<halfWidth(d)-.6);
    for(const side of [-1,1]){
      const w=margin(d,side);
      assert.ok(w>halfWidth(d)+1.4);
      const [x,,z]=circuit.world(d,side*w);
      const p=circuit.nearest(x,z);
      // La muestra más próxima del eje queda a menos de media estación.
      // Al proyectar 47 m desde el codo de C11, el error de cuerda crece.
      near(p.off,side*w,.18);
    }
  }
});

test("Goiânia · la parrilla coincide con las casillas y la proyección no modifica la clasificación",()=>{
  const {frames,laps,lapSeconds}=exhibition(ref,false);
  const timeline=buildRaceTimeline(model,frames,laps,lapSeconds);
  const {rows}=raceStateAt(model,timeline,0);
  const original=structuredClone(rows);
  const grid=circuit.projectRows(rows);
  assert.equal(grid.length,22);
  for(const r of grid){
    near(r.trackProgress*LENGTH,-r.gridDistM,.01);
    near(r.lateralM,r.gridLateralM,.01);
    assert.equal(circuit.lean(r),0);
  }
  assert.deepEqual(rows,original);
  for(const [d] of TURNS){
    const state=previewAt(timeAtStation(d,ref.id),ref.id,false);
    const before=state.rows.map(r=>[r.id,r.progress,r.x,r.y,r.lateralM]);
    const placed=circuit.projectRows(state.rows);
    assert.deepEqual(placed.map(r=>[r.id,r.progress]),before.map(([id,p])=>[id,p]));
    assert.deepEqual(state.rows.map(r=>[r.id,r.progress,r.x,r.y,r.lateralM]),before);
  }
});

test("Goiânia · las 22 motos completan la exhibición, los adelantamientos y la carrera en lluvia",()=>{
  const hz=dense?15:5;
  for(const mode of ["demo","dry","wet"]){
    const {frames,laps,lapSeconds}=exhibition(ref,mode==="wet");
    const run=buildRaceTimeline(model,frames,laps,lapSeconds);
    const demo=mode==="demo";
    let last=null, closest=Infinity;
    for(let i=0;i<(demo?LAP:laps*lapSeconds+20)*hz;i++){
      last=demo?previewAt(i/hz,ref.id,false):raceStateAt(model,run,i/hz);
      const positions=circuit.projectRows(last.rows);
      assert.equal(positions.length,22);
      positions.forEach((a,j)=>{
        assert.ok(Math.abs(a.lateralM)<halfWidth(a.trackProgress*LENGTH)-.45);
        for(let k=0;k<j;k++){
          const b=positions[k], dx=(a.x-b.x)*circuit.metersPerUnit;
          if(Math.abs(dx)>3)continue;
          closest=Math.min(closest,Math.hypot(dx,(a.y-b.y)*circuit.metersPerUnit));
        }
      });
      if(last.finished)break;
    }
    assert.ok(closest>2.05,mode+" · separación mínima "+closest);
    if(!demo){
      assert.ok(last.finished);
      const ids=r=>r.order.map(b=>b.id);
      assert.deepEqual(ids(last),ids(frames.at(-1)));
      assert.notDeepEqual(ids(last),ids(frames[0]));
    }
  }
});

function pitRun(){
  const {frames,laps,lapSeconds}=exhibition(ref,false);
  const afterStop=frames[1].order.find(r=>r.id===ref.id).gap+20;
  for(const frame of frames.slice(2)){
    frame.order.find(r=>r.id===ref.id).gap=afterStop;
    frame.order.sort((a,b)=>a.gap-b.gap);
  }
  const run=buildRaceTimeline(model,frames,laps,lapSeconds,{[ref.id]:{1:20}});
  const rider=run.riders.find(r=>r.id===ref.id);
  return d=>{
    const time=timeAtProgress(model,rider,lapSeconds,simulationProgress(1+d/LENGTH));
    const {rows}=raceStateAt(model,run,time);
    return circuit.projectRows(rows).find(r=>r.id===ref.id);
  };
}

test("Goiânia · la entrada a boxes, las paradas y la salida se hacen por la derecha",()=>{
  const at=pitRun();
  assert.equal(circuit.lane.side,1);
  for(let d=-854;d<=280;d+=2){
    const r=placeRider(circuit,at(d),circuit.lane);
    near((r.trackProgress-1)*LENGTH,d,.025);
    assert.ok(Number.isFinite(circuit.heading(r)));
    if(d<=-844 || d>=266)assert.ok(!r.pitBlend);
    if(d>=-700 && d<=125){
      near(r.pitBlend,1,.001);
      assert.equal(circuit.lean(r),0);
      const nearest=circuit.nearest(r.x*circuit.metersPerUnit,r.y*circuit.metersPerUnit);
      if(d>=-415)near(nearest.off,pitOffset,.06);
      if(d>=-605 && d<=-510)assert.ok(nearest.off>21);
    }
  }
});

test("Goiânia · las caídas usan la superficie local de la escapatoria",()=>{
  const frames=[{order:field,events:[]},{order:field,events:[{kind:"crash",riderId:ref.id}]}];
  const run=buildRaceTimeline(model,frames,1,LAP);
  const rider=run.riders.find(r=>r.id===ref.id);
  const state=raceStateAt(model,run,rider.crash.time+.13);
  const row=circuit.projectRows(state.rows).find(r=>r.id===ref.id);
  assert.equal(row.status,"crashed");
  assert.notEqual(row.crash,rider.crash);
  near(row.crash.frac,visualProgress(rider.crash.frac),1e-8);
  const site=prepareIncident(circuit,row,0);
  const tilt=circuit.lean({...row.crash.origin,status:"running"});
  for(const t of [0,.15,.65,1.2,4,8]){
    const event=incidentAt(circuit,site,t,tilt);
    for(const part of [event.bike,event.body]){
      near(part.elevation,circuit.ground(part.x,part.z),1e-6);
      near(part.floor,part.elevation,.051);
    }
  }
});


test("Goiânia · bordes de pista y escapatorias del GP",()=>{
  assert.deepEqual(flags.map(f=>f.corner),[1,4,13]);
  for(const [d,side] of [[681,1],[780,-1],[890,1],[1214,1],[1458,1],[1615,1],
    [1782,-1],[2006,-1],[2123,-1],[2228,1],[2504,-1],[2623,-1],[2698,1],
    [2811,1],[3293,1],[3411,1]])assert.ok(kerb(d,side));
  for(let m=0;m<LENGTH;m++)for(const side of [-1,1]){
    const {edge,inner,rim,end,w,branch}=shoulder(m,side);
    if(branch>end)assert.ok(side===-1 && m>1416 && m<1488);
    if(m===1464 && side===-1)assert.ok(branch-end>17);
    assert.ok(edge<=inner && inner<=rim && rim<=end && end<w && branch>=end && branch<=w,"Borde a "+m+" m");
  }
});

test("Goiânia · gradas, cámaras bajo los pórticos y firme transitable en pista y boxes",()=>{
  let venue;
  const {scene,check,blockers}=testVenue({
    circuit,track,sample,build:(...args)=>{venue=addGoiania(...args);},director:createGoianiaDirector,
    sky:"Cielo del Cerrado",net:"Redes de seguridad",
  });
  // El semáforo sigue la salida y el reloj admite pausas y rebobinado.
  // El atlas no se sube a la GPU si el segundo y la fase se mantienen.
  const clock=scene.getObjectByName("Reloj de salida").material.map;
  const rows=sample(0).rows;
  function show(raceSeconds,startLights=null){
    venue.updateStandView(null,null,{raceSeconds,startLights,rows});
    return clock.version;
  }
  const first=show(0,0);
  assert.equal(show(0,3),first+1);
  assert.equal(show(0,5),first+2);
  assert.equal(show(0),first+3);
  assert.equal(show(.99),first+3);
  assert.equal(show(62.1),first+4);
  assert.equal(show(62.1),first+4);
  assert.equal(show(59),first+5);
  const counts=new Map();
  scene.traverse(o=>{
    if(o.isMesh)counts.set(o.name,(counts.get(o.name)||0)+(o.count||1));
  });
  assert.ok(counts.has("Pórtico Estrella Galicia"));
  assert.ok(counts.has("Pasarela · Red Bull"));
  assert.ok(counts.has("Depósito de agua del paddock"));
  assert.ok(counts.get("Palmeras de Goiânia")>=60);
  assert.equal(STANDS.filter(s=>s.open).length,4);
  for(const s of STANDS){
    assert.ok(counts.get("Butacas · "+s.label)>1400,s.label);
    assert.equal(counts.has("Cubierta · "+s.label),!s.open && !s.permanent);
  }
  const surfaces=new Set();
  const names=["Carpas y hospitalidad","Pantallas de clasificación","Viales de servicio y kartódromo",
    "Barrios de Goiânia","Banderas de Brasil","Público · laderas","Taludes de público","Vehículos de asistencia"];
  for(const name of names)assert.ok(counts.has(name),name);
  scene.traverse(obj=>{
    if(!names.includes(obj.name))return;
    const pos=obj.geometry.attributes.position;
    if(surfaces.has(pos))return;
    surfaces.add(pos);
    for(let i=0;i<pos.count;i++){
      const p=circuit.nearest(pos.getX(i),pos.getZ(i));
      if(!p)continue;
      const d=p.f*LENGTH;
      const limit=obj.name.startsWith("Viales") ? halfWidth(d)+3 : margin(d,Math.sign(p.off))+
        (obj.name==="Público · laderas"?10.3:.5);
      assert.ok(Math.abs(p.off)>limit,obj.name+" junto al eje en "+Math.round(d)+" m");
    }
  });
  const wide={w:1600,h:900}, tall={w:390,h:844};
  for(const size of [wide,tall])for(const mode of ["tv","follow","tactical"]){
    for(const {m:bridge} of GANTRIES){
      for(let d=bridge-4;d<=bridge+16;d+=2)check(d,mode,size);
    }
  }
  const ray=new THREE.Raycaster(),start=new THREE.Vector3(),down=new THREE.Vector3(0,-1,0),hits=[];
  function floor(row,d){
    const h=circuit.height(row.trackProgress);
    start.set(row.x*circuit.metersPerUnit,h+2.4,row.y*circuit.metersPerUnit);
    ray.set(start,down);
    ray.far=3.22;
    hits.length=0;
    ray.intersectObjects(blockers,false,hits);
    const hit=hits[0];
    assert.ok(hit && Math.abs(hit.point.y-h)<.058,"Apoyo a "+d+" m, "+hit?.object.name);
    assert.doesNotMatch(hit.object.name,/grava|Explanada|Hierba/);
  }
  const pit=pitRun();
  for(let d=-860;d<281;d+=dense?1:6){
    const focus=pit(d);
    floor(placeRider(circuit,focus,circuit.lane),d);
    // El lateral de la cámara pasa cerca de los puestos del pit wall.
    if(d>=-305 && d<=-14){
      check(d,"detail",tall,{focus,orbit:{angle:90}});
    }
  }
  for(let d=0;d<LENGTH;d+=dense?1:29){
    check(d,"tv",wide);
    if(d%3===0)check(d,"follow",tall);
    floor(circuit.project(sample(d).ref),d);
  }
});

test("Goiânia · espera a las diez texturas y admite la pérdida de un recurso local",()=>{
  const doc=globalThis.document,pending=[];
  let ready=0,maps;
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
    maps=loadTrackTextures(()=>ready++,loadSkies);
    assert.equal(pending.length,10);
    assert.equal(maps.aggregate.colorSpace,THREE.NoColorSpace);
    assert.deepEqual(maps.aggregate.repeat.toArray(),[7.25,15]);
    assert.equal(maps.cumulus.wrapT,THREE.ClampToEdgeWrapping);
    assert.equal(maps.nimbus.wrapT,THREE.ClampToEdgeWrapping);
    assert.equal(maps.region.wrapS,THREE.ClampToEdgeWrapping);
    // El paisaje llega el último. Las seis imágenes comunes ya han cargado.
    const region=pending.find(image=>image.src.endsWith("cerrado.webp"));
    assert.ok(region);
    for(const image of pending)if(image!==region)image.dispatchEvent(new Event("load"));
    assert.equal(ready,0);
    region.dispatchEvent(new Event("error"));
    assert.equal(ready,1);
    assert.equal(maps.region.image.getContext("2d").fillStyle,"#596936");
    for(const map of Object.values(maps))assert.ok(map.image && map.version>0);
  } finally {
    for(const map of Object.values(maps??{}))map.dispose();
    if(doc===undefined)delete globalThis.document;
    else globalThis.document=doc;
  }
});
