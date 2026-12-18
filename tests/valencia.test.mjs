import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { CIRCUIT_PROFILES, displayCircuitProfile } from "../src/data/circuits.js";
import { loadTrackTextures } from "../src/components/race3d/track.js";
import { readFileSync } from "node:fs";
import { loadValencia, fullResolution } from "../src/components/race3d/valencia/textures.js";
import { BOXES } from "../src/components/race3d/valencia/paddock.js";
import { testVenue } from "./venue.js";
import { buildRaceTimeline, placeRider, raceStateAt, timeAtProgress } from "../src/utils/trackModel.js";
import { incidentAt, prepareIncident } from "../src/components/race3d/incidents.js";
import {
  createCourse, LENGTH, CONTROL, TURNS, sectionAt, halfWidth, idealLine, margin, pitOffset,
  visualProgress, simulationProgress, referenceSpeed,
} from "../src/components/race3d/valencia/course.js";
import { field, track, model, LAP, previewAt, timeAtStation, exhibition } from "../src/components/race3d/valencia/demo.js";
import { ORIGIN } from "../src/components/race3d/valencia/axis.js";
import { separators } from "../src/components/race3d/valencia/layout.js";
import { basin, reservoir } from "../src/components/race3d/valencia/reservoir.js";
import { pitEdges } from "../src/components/race3d/valencia/ribbon.js";
import { GANTRIES } from "../src/components/race3d/valencia/equipment.js";
import { STANDS } from "../src/components/race3d/valencia/grandstands.js";
import { kerb, fans, shoulder } from "../src/components/race3d/valencia/runoff.js";
import { createValenciaDirector } from "../src/components/race3d/valencia/director.js";
import { bikeGeometry } from "../src/components/race3d/bikeModel.js";
import { footAngles, ridingProfile } from "../src/components/race3d/ridingPose.js";
import { viewAt, fps, startCuts, startDuration } from "../tools/valencia/session.js";
import { addValencia } from "../src/components/race3d/valencia/venue.js";

const circuit=createCourse(model), ref=field[4];
const sample=d=>previewAt(timeAtStation(d,ref.id),ref.id,true);
const near=(x,y,tol)=>assert.ok(Math.abs(x-y)<tol,x+" frente a "+y);
const exhaustive=process.env.VALENCIA_VISIBILIDAD==="total";
const dense=exhaustive || process.env.VALENCIA_VISIBILIDAD==="1";

test("Valencia · la ficha usa las medidas del GP sin cambiar el perfil de simulación",()=>{
  const base=CIRCUIT_PROFILES.find(c=>c.eventLayout?.cornersLeft===9);
  const info=displayCircuitProfile(base);
  assert.equal(info.lengthKm*1000,LENGTH);
  assert.equal(info.cornersRight,5);
  assert.equal(info.cornersLeft,9);
  assert.equal(info.mainStraightM,876);
  assert.equal(info.cornersRight+info.cornersLeft,TURNS.length);
  assert.equal(info.direction,"antihorario");
  assert.deepEqual([base.lengthKm,base.cornersLeft,base.cornersRight,base.mainStraightM],[4.005,8,6,876]);
  assert.equal(displayCircuitProfile(info),info);
  assert.equal(displayCircuitProfile(CIRCUIT_PROFILES[0]),CIRCUIT_PROFILES[0]);
  assert.equal(displayCircuitProfile(null),null);
});

test("Valencia · la planta métrica cierra sin alterar la pista de la simulación",()=>{
  assert.equal(track.id,"valencia");
  assert.notEqual(circuit,model);
  assert.equal(circuit.lengthM,4005);
  assert.equal(model.lengthM,3913);
  assert.equal(CONTROL,-17);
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

test("Valencia · la transformación conserva los tiempos al pasar por meta o saltar a una curva",()=>{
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
  // Vueltas alineadas al eje de salida. La Ducati pasa por los dos
  // pórticos de meta y los dos interiores en estos instantes aproximados.
  [0.30,3.3,45.10,68.08].forEach((t,i)=>near(timeAtStation(GANTRIES[i].m,ref.id),t,.08));
  near(LAP,92.36,.001);
  near(referenceSpeed(257/LENGTH)*3.6,298,3);
  near(referenceSpeed(911/LENGTH)*3.6,69,3);
});

test("Valencia · nueve izquierdas, cinco derechas y arcenes sin solaparse en las horquillas",()=>{
  const roll=d=>circuit.lean({status:"running",trackProgress:d/LENGTH})*180/Math.PI;
  const corners=[-1,-1,-1,1,1,-1,-1,-1,-1,1,1,1,-1,-1];
  assert.deepEqual(TURNS.map(([a])=>Math.sign(roll(a))),corners);
  assert.deepEqual(TURNS.map(([a])=>Math.sign(idealLine(a/LENGTH))),corners);
  near(roll(LENGTH-.001),roll(0),.003);
  for(let d=0;d<LENGTH;d++){
    const k=roll(d);
    assert.ok(Math.abs(k)<59 && Math.abs(k-roll(d+1))<2.5);
    assert.ok(Math.abs(idealLine(d/LENGTH))<halfWidth(d)-.6);
    for(const side of [-1,1]){
      const w=margin(d,side);
      assert.ok(w>halfWidth(d)+1.4);
      const [x,,z]=circuit.world(d,side*w);
      const p=circuit.nearest(x,z);
      // La muestra más próxima del eje queda a menos de media estación.
      near(p.off,side*w,.18);
    }
  }
});

test("Valencia · la parrilla coincide con las casillas y la proyección no modifica la clasificación",()=>{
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

test("Valencia · el semáforo del montaje se sincroniza con las 22 casillas",()=>{
  const pose=ridingProfile(circuit);
  const cuts=[];
  const last=new Map();
  for(let i=0;i<startDuration*fps;i++){
    const shot=viewAt(i,"start");
    assert.equal(shot.startLights,i<3*fps?Math.floor(i*2/fps):null);
    assert.equal(shot.state.rows.length,22);
    assert.ok(shot.state.position>=1 && shot.state.position<=22);
    assert.ok(shot.state.speed>=0 && shot.state.speed<330);
    if(shot.atCut)cuts.push(i);
    if(i>6*fps)continue;
    for(const row of shot.state.rows){
      const projected=circuit.project(row);
      const {x,y,z}=pose(projected,0,new THREE.Vector3());
      assert.ok(x>=0 && x<=.38 && z>=0 && z<=1);
      assert.equal(y,0);
      if(i<=3*fps){
        assert.equal(z,1);
        near(projected.trackProgress*LENGTH,-row.gridDistM,.001);
        assert.equal(shot.state.speed,0);
      }
      if(i>=4.4*fps)assert.equal(z,0);
      if(last.has(row.id))assert.ok(last.get(row.id)>=z);
      last.set(row.id,z);
    }
  }
  assert.deepEqual(cuts,startCuts.map(([s])=>Math.round(fps*s)));
});

test("Valencia · las dos botas apoyan sin atravesar el asfalto en los tres niveles de detalle",()=>{
  const hip=new THREE.Vector2(-.375,.881);
  const knee=new THREE.Vector2(-.031,.641);
  const ankle=new THREE.Vector2(-.351,.481);
  for(const [detail,top] of [[false,false],[true,false],[true,true]]){
    const geometry=bikeGeometry(detail,circuit.raceKit,top);
    const {parts}=geometry.userData;
    const {position,brakeDelta}=geometry.attributes;
    let boots=0;
    for(const [j,{name,start,side}] of parts.entries()){
      if(name!=="boot")continue;
      boots++;
      const end=parts[j+1].start;
      for(let f=0;f<=24;f++){
        const w=f/24;
        const bend=knee.clone().rotateAround(hip,footAngles.thigh*w);
        const heel=ankle.clone().rotateAround(knee,footAngles.shin*w).sub(knee).add(bend);
        let low=Infinity;
        for(let i=start;i<end;i++){
          assert.equal(Math.round(brakeDelta.getW(i)/4),3*side);
          const p=new THREE.Vector2(position.getX(i),position.getY(i));
          p.rotateAround(ankle,footAngles.boot*w).sub(ankle).add(heel);
          low=Math.min(low,p.y);
        }
        assert.ok(low>=0);
        if(f===24)assert.ok(low<.007);
      }
    }
    assert.equal(boots,2);
    geometry.dispose();
  }
});

test("Valencia · salida progresiva de las 22 casillas y enlace con la vuelta lanzada",()=>{
  for(const rain of [false,true]){
    const {frames,laps,lapSeconds}=exhibition(ref,rain);
    const run=buildRaceTimeline(model,frames,laps,lapSeconds);
    const venue=createCourse(model,lapSeconds),hz=60;
    const merged=new Set();
    let previous;
    for(let i=0;i<=hz*10;i++){
      const {rows}=raceStateAt(model,run,i/hz);
      const positions=venue.projectRows(rows);
      previous=positions.map((p,j)=>{
        const d=p.trackProgress*LENGTH;
        const v=previous?(d-previous[j].d)*hz:0;
        assert.equal(rows[j].progress,p.progress);
        assert.equal(rows[j].id,p.id);
        if(d>252){
          near(p.trackProgress,visualProgress(rows[j].trackProgress),1e-8);
          merged.add(p.id);
        }
        if(!previous)near(d,-p.gridDistM,.01);
        else if(previous[j].d<252){
          assert.ok(v>=0 && v<90,p.id+" · velocidad "+v);
          assert.ok(Math.abs(v-previous[j].v)<.36,p.id+" · salto en el segundo "+i/hz);
          if(i===1)assert.ok(v<.2);
        }
        return {d,v};
      });
    }
    assert.equal(merged.size,22);
  }
});

test("Valencia · las 22 motos completan la exhibición, los adelantamientos y la carrera en lluvia",()=>{
  const hz=dense?15:5;
  for(const mode of ["demo","dry","wet"]){
    const {frames,laps,lapSeconds}=exhibition(ref,mode==="wet");
    const run=buildRaceTimeline(model,frames,laps,lapSeconds);
    const demo=mode==="demo",venue=createCourse(model,lapSeconds);
    let last=null, closest=Infinity;
    for(let i=0;i<(demo?LAP:laps*lapSeconds+20)*hz;i++){
      last=demo?previewAt(i/hz,ref.id,false):raceStateAt(model,run,i/hz);
      const positions=venue.projectRows(last.rows);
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

test("Valencia · la entrada a boxes, las paradas y la salida se hacen por la derecha",()=>{
  const at=pitRun();
  assert.equal(circuit.lane.side,1);
  for(let d=-350;d<=553;d+=2){
    const r=placeRider(circuit,at(d),circuit.lane);
    near((r.trackProgress-1)*LENGTH,d,.025);
    assert.ok(Number.isFinite(circuit.heading(r)));
    if(d<=-318 || d>=490)near(r.pitBlend,0,1e-10);
    if(d>=300 && d<=442){
      const nearest=circuit.nearest(r.x*circuit.metersPerUnit,r.y*circuit.metersPerUnit);
      const [paint,rim]=pitEdges(d);
      assert.ok(nearest.off>paint+.68 && nearest.off<rim-.68,"isleta de salida a "+d+" m");
    }
    if(d===470 || d===528)assert.ok(circuit.lean(r)<-.39,"balanceo de salida en "+d);
    if(d>=-184 && d<=302){
      near(r.pitBlend,1,.001);
      assert.equal(circuit.lean(r),0);
      const nearest=circuit.nearest(r.x*circuit.metersPerUnit,r.y*circuit.metersPerUnit);
      if(d>=-81)near(nearest.off,pitOffset,.06);
      if(d>=-180 && d<=-160)assert.ok(nearest.off>17);
    }
  }
});

test("Valencia · las caídas usan la superficie local de la escapatoria",()=>{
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


test("Valencia · bordes de pista y escapatorias del GP",()=>{
  assert.deepEqual(fans.map(f=>f.corner),[1,2,6,11,14]);
  for(const [d,side] of [[528,-1],[911,-1],[1073,-1],[1254,1],[1410,1],[1716,-1],
    [2043,-1],[2301,-1],[2469,-1],[2577,1],[2726,1],[3055,1],[3595,-1]])assert.ok(kerb(d,side));
  for(let m=0;m<LENGTH;m++)for(const side of [-1,1]){
    const {edge,depth,rim,end,limit,gravel}=shoulder(m,side);
    assert.ok(edge+depth<=rim && rim<=end && end<=limit && limit<=margin(m,side),
      "Borde a "+m+" m");
    assert.ok(gravel>=0 && gravel<=1);
  }
});

test("Valencia · la balsa conserva la cota, el perímetro y el paso de asistencia",()=>{
  const scene=new THREE.Scene();
  const kit={frame:()=>({box(){},bar(){}})};
  reservoir(scene,kit,{value:new THREE.Vector3()},{});
  const water=scene.getObjectByName("Balsa del curvón");
  const {position}=water.geometry.attributes;
  const y=position.getY(0);
  const road=new THREE.Line3(),nearest=new THREE.Vector3(),p=new THREE.Vector3();
  const lines=separators.flatMap(([,line])=>line.slice(1).map((b,i)=>[...line[i],...b]));
  near(y,7.21,1e-4);
  assert.ok(basin(-282,-132,50)<y);
  assert.equal(basin(-121,-124,14),14);
  let min=Infinity;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i);
    near(position.getY(i),y,1e-6);
    assert.ok(circuit.nearest(x,z).d>33);
    p.set(x-ORIGIN[0],0,z-ORIGIN[1]);
    for(const [a,b,c,d] of lines){
      road.start.set(a,0,b);road.end.set(c,0,d);
      min=Math.min(min,p.distanceTo(road.closestPointToPoint(p,true,nearest)));
    }
  }
  assert.ok(min>14,"Las defensas de C13 deben dejar libre la vía que rodea la balsa");
  const depth=water.material.uniforms.shore.value;
  const {data,width,height}=depth.image;
  assert.equal(data.length,width*height);
  assert.ok(data.includes(255) && data.some(v=>v<5));
  let freed=false;
  depth.addEventListener("dispose",()=>{freed=true;});
  water.material.dispose();
  assert.ok(freed);
});

function checkStartBoard(scene,blockers){
  const lights=scene.getObjectByName("Reloj de salida");
  const positions=lights.geometry.attributes.position;
  assert.equal(positions.count,11*4);
  const a=new THREE.Vector3(),b=new THREE.Vector3();
  const targets=[];
  // Centro de las diez lentes y tres posiciones a lo ancho del reloj.
  for(let i=0;i<positions.count;i+=4){
    a.fromBufferAttribute(positions,i);
    b.fromBufferAttribute(positions,i+2);
    const center=a.clone().lerp(b,.5);
    targets.push(center);
    if(i===40){
      for(const f of [.07,.93]){
        const edge=a.clone().lerp(b,f);
        edge.y=center.y;
        targets.push(edge);
      }
    }
  }
  const {frames,laps,lapSeconds}=exhibition(ref,false);
  const timeline=buildRaceTimeline(model,frames,laps,lapSeconds);
  const grid=circuit.projectRows(raceStateAt(model,timeline,0).rows);
  const ray=new THREE.Raycaster(),hits=[];
  for(const row of grid){
    const from=new THREE.Vector3(...circuit.world(-row.gridDistM,row.gridLateralM,1.19));
    for(const [i,target] of targets.entries()){
      const look=target.clone().sub(from);
      ray.far=look.length()+.01;
      ray.set(from,look.normalize());
      hits.length=0;
      ray.intersectObjects(blockers,false,hits);
      assert.equal(hits[0]?.object.name,lights.name,
        "Elemento "+i+" oculto por "+hits[0]?.object.name+" a "+row.gridDistM+" m");
    }
  }
}

test("Valencia · gradas, cámaras bajo los pórticos y firme transitable en pista y boxes",()=>{
  let venue;
  const {scene,check,blockers}=testVenue({
    circuit,track,sample,build:(...args)=>{venue=addValencia(...args);},director:createValenciaDirector,
    sky:"Sierra de Cheste",net:"Redes de seguridad",
  });
  // La carga del terreno y el cielo solo se justifica en los píxeles
  // que quedan libres después de dibujar la pista y las motos.
  const sky=scene.getObjectByName("Sierra de Cheste");
  const land=scene.getObjectByName("Hoya de Buñol y colinas de Cheste");
  const verge=scene.getObjectByName("Pradera de los arcenes · Cheste");
  const trackMesh=scene.getObjectByName("Asfalto · Cheste");
  assert.ok(trackMesh.renderOrder<verge.renderOrder && verge.renderOrder<land.renderOrder);
  assert.ok(land.renderOrder<sky.renderOrder);
  assert.equal(land.material.depthFunc,THREE.LessDepth);
  assert.equal(sky.material.depthTest,true);
  assert.equal(sky.material.depthWrite,false);
  assert.equal(sky.material.transparent,false);
  checkStartBoard(scene,blockers);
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
  // Las bandas diagonales tienen que acabar enteras. Interpolar sus
  // extremos en cada triángulo dejaba una mancha blanca al final de C1.
  const ranges=new Set();
  for(const mesh of scene.children){
    if(mesh.name!=="Pianos y pintura · Escapatorias")continue;
    const {color}=mesh.geometry.attributes;
    const indices=mesh.geometry.index.array;
    for(let i=0;i<indices.length;i+=3){
      const k=indices[i],a=color.getY(k),b=color.getZ(k);
      assert.ok(Number.isInteger(a) && Number.isInteger(b) && a<b);
      for(const j of [indices[i+1],indices[i+2]]){
        assert.equal(color.getY(j),a);
        assert.equal(color.getZ(j),b);
      }
      ranges.add(color.getX(k).toFixed(4));
    }
  }
  assert.equal(ranges.size,fans.length);
  assert.equal(BOXES,48);
  assert.equal(STANDS.length,51);
  assert.deepEqual(STANDS.map(s=>s.index),Array.from({length:51},(_,i)=>i+1));
  assert.equal(new Set(STANDS.map(s=>s.label)).size,7);
  for(const s of STANDS)assert.ok(counts.get("Butacas · "+s.label+" "+s.index)>700,s.label);
  for(const name of ["Dorsales de los 48 boxes","Accesos 01–51","Sierra de Cheste",
    "Galería acristalada y torre · Cheste","Isleta del Circuit Ricardo Tormo","Palmeras del paddock · Cheste"]){
    assert.ok(counts.has(name),name);
  }
  const surfaces=new Set();
  const names=["Carpas y hospitalidad","Pantallas de clasificación","Banderas de las peñas",
    "Público de Cheste","Balsa del curvón","Vehículos de asistencia"];
  for(const name of names)assert.ok(counts.has(name),name);
  scene.traverse(obj=>{
    if(!names.includes(obj.name))return;
    const pos=obj.geometry.attributes.position;
    if(surfaces.has(pos))return;
    surfaces.add(pos);
    for(let i=0;i<pos.count;i++){
      const p=circuit.nearest(pos.getX(i),pos.getZ(i));
      if(!p)continue;
      assert.ok(p.d>22,obj.name+" junto al eje en "+Math.round(p.f*LENGTH)+" m");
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
    assert.doesNotMatch(hit.object.name,/grava|Hoya|Pradera/);
  }
  const pit=pitRun();
  // Barrido de las vistas durante el paso por boxes, incluidas las
  // posiciones de la cámara giratoria entre la moto y el muro.
  function orbitAt(d,focus){
    for(let angle=0;angle<360;angle+=15)check(d,"detail",tall,{focus,orbit:{angle}});
  }
  for(let d=-354;d<=538;d+=dense?1:6){
    const focus=pit(d);
    floor(placeRider(circuit,focus,circuit.lane),d);
    // El lateral de la cámara pasa cerca de los puestos del pit wall.
    if(exhaustive){
      for(const mode of ["tactical","follow","tv","onboard"])check(d,mode,tall,{focus});
      orbitAt(d,focus);
    }else if(d>=-95 && d<=298){
      check(d,"detail",tall,{focus,orbit:{angle:90}});
    }
  }
  for(let d=0;d<LENGTH;d+=dense?1:29){
    const focus=circuit.project(sample(d).ref);
    if(exhaustive){
      for(const mode of ["tv","follow","onboard"]){
        check(d,mode,wide,{focus});
        if(d%3===0)check(d,mode,tall,{focus});
      }
      if(d%23===0){
        check(d,"tactical",tall,{focus});
        orbitAt(d,focus);
      }
    }else{
      check(d,"tv",wide,{focus});
      if(d%3===0)check(d,"follow",tall,{focus});
    }
    floor(focus,d);
  }
});

test("Valencia · el modo ligero conserva el público y los colores sin reservar las butacas cercanas",()=>{
  const {scene,check}=testVenue({
    circuit,track,sample,director:createValenciaDirector,
    build:(...args)=>addValencia(...args,{lightweight:true,maxTextureSize:2048}),
    sky:"Sierra de Cheste",net:"Redes de seguridad",
  });
  assert.equal(scene.children.some(m=>m.name.startsWith("Butacas · ")),false);
  for(const name of ["Público de Cheste","Filas del graderío","Accesos 01–51","Banderas de las peñas"]){
    assert.ok(scene.getObjectByName(name),name);
  }
  const cover=scene.getObjectByName("Hoya de Buñol y colinas de Cheste").material.map.image;
  assert.deepEqual([cover.width,cover.height],[1536,1024]);
  for(const [d] of TURNS)check(d,"follow",{w:390,h:844});
});

test("Valencia · espera a las doce texturas y admite la pérdida de un recurso local",()=>{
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
    maps=loadTrackTextures(()=>ready++,loadValencia);
    assert.equal(pending.length,12);
    assert.equal(maps.surface.colorSpace,THREE.NoColorSpace);
    assert.deepEqual(maps.surface.repeat.toArray(),[7.25,15.5]);
    assert.equal(maps.clear.wrapT,THREE.ClampToEdgeWrapping);
    assert.equal(maps.cloud.wrapT,THREE.ClampToEdgeWrapping);
    assert.equal(maps.region.wrapS,THREE.ClampToEdgeWrapping);
    // El paisaje llega el último. Las seis imágenes comunes ya han cargado.
    const region=pending.find(image=>image.src.endsWith("cheste-4k.webp"));
    assert.ok(region);
    for(const image of pending)if(image!==region)image.dispatchEvent(new Event("load"));
    assert.equal(ready,0);
    region.dispatchEvent(new Event("error"));
    assert.equal(ready,1);
    assert.equal(maps.region.image.getContext("2d").fillStyle,"#8c8d6a");
    for(const map of Object.values(maps))assert.ok(map.image && map.version>0);
  } finally {
    for(const map of Object.values(maps??{}))map.dispose();
    if(doc===undefined)delete globalThis.document;
    else globalThis.document=doc;
  }
});

test("Valencia · dimensiones WebP reales y selección exclusiva de mapas según el dispositivo",()=>{
  for(const options of [{},{smallDevice:true},{lightweight:true},{maxTextureSize:2048}]){
    const high=fullResolution(options);
    assert.equal(high,!Object.keys(options).length);
    const files=[];
    const maps=loadValencia(url=>{
      files.push(url);
      return new THREE.Texture();
    },options);
    assert.equal(files.length,6);
    for(const url of files){
      const data=readFileSync(url);
      assert.equal(data.toString("ascii",8,16),"WEBPVP8X");
      const w=data.readUIntLE(24,3)+1,h=data.readUIntLE(27,3)+1;
      const sky=/azahar|levante/.test(url.pathname);
      const width=high?4096:/azahar|cheste/.test(url.pathname)?2048:1024;
      assert.deepEqual([w,h],[width,sky?width/4:width],url.pathname);
      assert.equal(url.pathname.endsWith("-4k.webp"),high);
    }
    for(const key of ["surface","limestone","meadow"])assert.equal(maps[key].colorSpace,THREE.NoColorSpace);
    for(const texture of Object.values(maps))texture.dispose();
  }
});
