import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { testVenue } from "./venue.js";
import { buildRaceTimeline, placeRider, raceStateAt, timeAtProgress } from "../src/utils/trackModel.js";
import { incidentAt, prepareIncident } from "../src/components/race3d/incidents.js";
import {
  createCourse, LENGTH, CONTROL, TURNS, sectionAt, halfWidth, idealLine, margin, pitOffset,
  visualProgress, simulationProgress, referenceSpeed,
} from "../src/components/race3d/buriram/course.js";
import { field, track, model, LAP, previewAt, timeAtStation, exhibition } from "../src/components/race3d/buriram/demo.js";
import { GANTRIES } from "../src/components/race3d/buriram/equipment.js";
import { kerb, apron } from "../src/components/race3d/buriram/ribbon.js";
import { STANDS } from "../src/components/race3d/buriram/grandstands.js";
import { createBuriramDirector } from "../src/components/race3d/buriram/director.js";
import { addBuriram } from "../src/components/race3d/buriram/venue.js";

const circuit=createCourse(model), ref=field[4];
const sample=d=>previewAt(timeAtStation(d,ref.id),ref.id,true);
const near=(x,y,tol)=>assert.ok(Math.abs(x-y)<tol,x+" frente a "+y);
const dense=process.env.BURIRAM_VISIBILIDAD==="1";

test("Buriram · la planta métrica cierra sin alterar la pista de la simulación",()=>{
  assert.equal(track.id,"thailand");
  assert.notEqual(circuit,model);
  assert.equal(circuit.lengthM,4554);
  assert.equal(CONTROL,-156);
  assert.equal(sectionAt(CONTROL).turn,0);
  assert.equal(sectionAt(LENGTH).turn,0);
  const a=circuit.world(0),b=circuit.world(CONTROL);
  near(a[0]-b[0],156,.05);
  near(a[2],b[2],.01);
  let length=0, low=Infinity, high=-Infinity;
  for(let i=0;i<circuit.n;i++){
    const [x,y,z]=circuit.world(i*LENGTH/circuit.n);
    const [u,,v]=circuit.world((i+1)*LENGTH/circuit.n);
    length+=Math.hypot(u-x,v-z);
    low=Math.min(low,y);
    high=Math.max(high,y);
    assert.ok(Math.abs(circuit.grade(i/circuit.n))<.025);
  }
  near(length,LENGTH,.2);
  assert.ok(high-low>2 && high-low<6);
  for(const d of [-LENGTH,LENGTH,3*LENGTH]){
    circuit.world(d).forEach((value,i)=>near(value,a[i],1e-8));
  }
});

test("Buriram · la transformación conserva los tiempos al pasar por meta o saltar a una curva",()=>{
  let last=-Infinity;
  for(let i=-500;i<=3500;i++){
    const p=i/1000;
    const f=visualProgress(p);
    assert.ok(f>last);
    last=f;
    near(simulationProgress(f),p,1e-9);
    near(visualProgress(simulationProgress(p)),p,1e-9);
  }
  assert.equal(TURNS.length,12);
  for(const [i,[d]] of TURNS.entries()){
    const s=sample(d);
    assert.equal(sectionAt(s.d).turn,i+1);
    near(s.d,d,.01);
    near(circuit.project(s.ref).lateralM,idealLine(d/LENGTH),.012);
  }
  near(timeAtStation(1322,ref.id),22.5,.1);
  near(timeAtStation(4247,ref.id),82,.1);
  near(LAP,88.72,.001);
  near(referenceSpeed(891/LENGTH)*3.6,325,3);
  near(referenceSpeed(4247/LENGTH)*3.6,67,3);
});

test("Buriram · siete derechas, cinco izquierdas y dos apoyos en la horquilla 3",()=>{
  const roll=d=>circuit.lean({status:"running",trackProgress:d/LENGTH})*180/Math.PI;
  assert.deepEqual(TURNS.map(([a])=>Math.sign(roll(a))),[1,-1,1,-1,-1,-1,1,1,1,-1,1,1]);
  assert.ok(idealLine(1276/LENGTH)>4.6 && idealLine(1359/LENGTH)>5);
  assert.ok(idealLine(1309/LENGTH)<3.8);
  for(let d=0;d<LENGTH;d++){
    const k=roll(d);
    assert.ok(Math.abs(k)<59 && Math.abs(k-roll(d+1))<2);
    assert.ok(Math.abs(idealLine(d/LENGTH))<halfWidth(d)-.72);
    for(const side of [-1,1])assert.ok(margin(d,side)>halfWidth(d)+1.5);
  }
});

test("Buriram · el apoyo se mantiene al salir y enlaza sin salto en meta",()=>{
  const visible=t=>circuit.project(previewAt(t,ref.id,true).ref);
  for(const [seconds,angle] of [[6.8,32],[14.4,-20],[27,18],[78.5,11],[84.9,23],[87.6,-8]]){
    near(circuit.lean(visible(seconds))*180/Math.PI,angle,4);
  }
  const moving=visible(0);
  const tilt=p=>circuit.lean({...moving,trackProgress:p,progress:p});
  near(tilt(1-1e-7),tilt(1+1e-7),.0001);
  assert.equal(Math.abs(tilt(0)),0);
  const end={...moving,trackProgress:3,progress:3,finishTime:3*LAP,T:[0,LAP,2*LAP,3*LAP]};
  near(circuit.lean(end),0,1e-9);
  assert.ok(Math.abs(circuit.lean({...end,finishTime:null}))>.04);
});

test("Buriram · el piano izquierdo cubre C2 hasta la frenada y la pintura de C12 marca la entrada",()=>{
  for(const d of [868,891,945,1100,1218]){
    const piece=kerb(d,-1);
    assert.ok(piece && piece[2]>2 && piece[3]===0x1872c6);
  }
  assert.ok(halfWidth(891)+idealLine(891/LENGTH)<1);
  assert.equal(kerb(891,1),undefined);
  assert.equal(kerb(4148,-1)[3],0x24b874);
  assert.equal(STANDS.filter(s=>s.temporary).length,3);
  for(const s of STANDS.filter(s=>s.temporary)){
    assert.ok(Math.abs(s.off)>margin(s.m+16,-1)+3);
  }
});

test("Buriram · cinco brazos en voladizo y un puente de meta con dos apoyos",()=>{
  assert.deepEqual(GANTRIES.map(p=>[p.m,Math.sign(p.support)]),
    [[0,0],[1434,1],[2065,-1],[2589,-1],[3096,1],[3907,1]]);
  for(const {m,left,right,support} of GANTRIES){
    assert.ok(left<-halfWidth(m)-1.5 && right>halfWidth(m)+1.5);
    if(!m)continue;
    assert.ok(Math.abs(support)>margin(m,Math.sign(support))+1.8);
    assert.ok(Math.abs(support)<margin(m,Math.sign(support))+4);
  }
  near(timeAtStation(3096,ref.id),56.74,.15);
});

test("Buriram · pintura lisa, drenaje y franja verde de la curva 11",()=>{
  assert.ok(apron(445,-1));
  assert.equal(kerb(445,-1),undefined);
  assert.equal(kerb(2384,1).length,4);
  assert.equal(apron(2747,-1)[1],0x1872c6);
  assert.equal(apron(3618,1)[1],0x1872c6);
  assert.equal(apron(3756,1)[1],0x24b874);
  assert.equal(kerb(3784,1)[3],0x24b874);
  assert.equal(kerb(3839,1),undefined);
  for(let m=0;m<LENGTH;m++)for(const side of [-1,1]){
    const flat=apron(m,side);
    if(flat){
      assert.ok(halfWidth(m)+flat[0]<margin(m,side));
      assert.equal(kerb(m,side),undefined);
    }
  }
});

test("Buriram · la parrilla coincide con las casillas y la proyección no modifica la clasificación",()=>{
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

test("Buriram · las 22 motos completan la exhibición, los adelantamientos y la carrera en lluvia",()=>{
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
        assert.ok(Math.abs(a.lateralM)<halfWidth(a.trackProgress*LENGTH)-.6);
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
    const visual=circuit.projectRows(rows).find(r=>r.id===ref.id);
    return placeRider(circuit,visual,circuit.lane);
  };
}

test("Buriram · el desvío de boxes bordea la curva 12, pasa a la izquierda del muro y vuelve",()=>{
  const at=pitRun();
  assert.equal(circuit.lane.side,-1);
  for(let d=-510;d<=220;d+=2){
    const r=at(d);
    near((r.trackProgress-1)*LENGTH,d,.025);
    assert.ok(Number.isFinite(circuit.heading(r)));
    if(d<=-500 || d>=200)assert.ok(!r.pitBlend);
    if(d>=-370 && d<=110){
      near(r.pitBlend,1,.001);
      assert.equal(circuit.lean(r),0);
      const nearest=circuit.nearest(r.x*circuit.metersPerUnit,r.y*circuit.metersPerUnit);
      if(d>=-175)near(nearest.off,-pitOffset,.06);
      if(d>=-312 && d<=-282)assert.ok(nearest.off<-28);
    }
  }
});

test("Buriram · las caídas usan la superficie local de la escapatoria",()=>{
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

test("Buriram · gradas, cámaras bajo los pórticos y firme transitable en pista y boxes",()=>{
  const {scene,check,blockers}=testVenue({
    circuit,track,sample,build:addBuriram,director:createBuriramDirector,
    sky:"Cielo de Isan",net:"Redes de seguridad",
  });
  const counts=new Map();
  scene.traverse(o=>{
    if(o.isMesh)counts.set(o.name,(counts.get(o.name)||0)+(o.count||1));
  });
  assert.equal(counts.get("Laguna de drenaje"),6);
  for(const g of GANTRIES)assert.ok(counts.has("Pórtico · "+g.key));
  assert.ok(counts.has("Ranuras de los pianos"));
  assert.equal(STANDS.length,10);
  assert.equal(counts.get("Butacas · Tribuna principal"),10440);
  for(const s of STANDS){
    assert.equal(counts.get("Butacas · "+s.label),s.bays*s.rows*s.cols);
    assert.ok(counts.has("Cubierta · "+s.label));
  }
  // Los viales pueden atravesar la escapatoria de la variante corta.
  // Los elementos fijos, en cambio, han de estar detrás de las defensas.
  const surfaces=new Set();
  const names=["Lona de las carpas","Carpas del paddock","Vehículos de asistencia",
    "Pantallas de clasificación","Panel de acceso a la curva 12","Viales de servicio","Casas del entorno"];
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
      const limit=obj.name==="Viales de servicio" ? halfWidth(d)+3 : margin(d,Math.sign(p.off))+.5;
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
    assert.doesNotMatch(hit.object.name,/grava|Llanura|Hierba/);
  }
  const pit=pitRun();
  for(let d=-510;d<220;d+=dense?1:6)floor(pit(d),d);
  // Revisar también los pies de los cuatro paneles en la prueba rápida.
  for(const m of [4024,4074,4124,4174])floor(pit(m-LENGTH),m-LENGTH);
  for(let d=0;d<LENGTH;d+=dense?1:29){
    check(d,"tv",wide);
    if(d%3===0)check(d,"follow",tall);
    floor(circuit.project(sample(d).ref),d);
  }
});
