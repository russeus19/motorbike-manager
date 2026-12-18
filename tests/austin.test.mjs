import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { readFileSync } from "node:fs";
import { loadAustin, fullResolution } from "../src/components/race3d/austin/textures.js";
import { testVenue } from "./venue.js";
import { buildRaceTimeline, placeRider, raceStateAt, timeAtProgress } from "../src/utils/trackModel.js";
import {
  createCourse, LENGTH, TURNS, sectionAt, halfWidth, idealLine, margin, pitOffset,
  visualProgress, simulationProgress, referenceSpeed,
} from "../src/components/race3d/austin/course.js";
import { pitEdges } from "../src/components/race3d/austin/ribbon.js";
import { GANTRIES } from "../src/components/race3d/austin/equipment.js";
import { STANDS } from "../src/components/race3d/austin/grandstands.js";
import { fans, shoulder } from "../src/components/race3d/austin/runoff.js";
import { createAustinDirector } from "../src/components/race3d/austin/director.js";
import { addAustin } from "../src/components/race3d/austin/venue.js";
import { field, track, model, LAP, previewAt, timeAtStation, exhibition } from "../src/components/race3d/austin/demo.js";
import { local } from "../src/components/race3d/austin/axis.js";
import { TOWER } from "../src/components/race3d/austin/tower.js";

const circuit=createCourse(model), ref=field[4];
const sample=d=>previewAt(timeAtStation(d,ref.id),ref.id,true);
const near=(x,y,tol)=>assert.ok(Math.abs(x-y)<tol,x+" frente a "+y);
const exhaustive=process.env.AUSTIN_VISIBILIDAD==="total";
const dense=exhaustive || process.env.AUSTIN_VISIBILIDAD==="1";

test("Austin · trazado, rasantes, apoyos y reloj de la vuelta a bordo",()=>{
  assert.equal(track.id,"americas");
  assert.equal(model.lengthM,5418);
  assert.equal(circuit.lengthM,5513);
  near(LAP,133.04,.001);
  assert.equal(TURNS.length,20);
  assert.deepEqual(circuit.world(0),circuit.world(LENGTH));
  const uphill=circuit.world(325)[1]-circuit.world(0)[1];
  assert.ok(uphill>25 && uphill<29);
  assert.ok(circuit.grade(255/LENGTH)>.12);
  assert.ok(circuit.grade(463/LENGTH)<-.08);
  const corners=[-1,1,-1,1,-1,1,-1,1,-1,-1,-1,-1,1,1,-1,1,1,1,-1,-1];
  let last=-Infinity;
  for(let i=-500;i<=3500;i++){
    const p=i/1000,f=visualProgress(p);
    assert.ok(f>last);last=f;
    near(simulationProgress(f),p,1e-9);
    near(visualProgress(simulationProgress(p)),p,1e-9);
  }
  for(const [i,[d]] of TURNS.entries()){
    const s=sample(d),p=circuit.project(s.ref);
    assert.equal(sectionAt(s.d).turn,i+1);
    near(s.d,d,.01);
    near(p.lateralM,idealLine(d/LENGTH),.02);
    assert.equal(Math.sign(circuit.lean(p)),corners[i]);
    assert.equal(Math.sign(p.lateralM),corners[i]);
  }
  for(const [m,t] of [[325,7.8],[1841,48.88],[2253,57.97],[3455,79.27],[3971,96.91],[5026,124.17]]){
    near(timeAtStation(m,ref.id),t,.53);
  }
  assert.ok(referenceSpeed(3050/LENGTH)*3.6>290);
  assert.ok(referenceSpeed(2253/LENGTH)*3.6<84);
});

test("Austin · las franjas respetan la pista y las defensas, incluso en las horquillas",()=>{
  for(let m=0;m<LENGTH;m++){
    const f=m/LENGTH;
    assert.ok(Math.abs(idealLine(f))<halfWidth(m)-.6);
    for(const s of [-1,1]){
      const {edge,depth,rim,end,limit}=shoulder(m,s);
      assert.ok(edge+depth<=rim && rim<=end && end<=limit+.001);
      assert.ok(halfWidth(m)<margin(m,s)-1);
    }
  }
  assert.deepEqual(fans.filter(a=>a[4]!==3).map(a=>a[4]),[0,2,1]);
  for(const m of [842,935,1024,1391,2253,3455,3971,4725,5026]){
    assert.ok(shoulder(m,Math.sign(idealLine(m/LENGTH))).depth>1.3);
  }
});

test("Austin · salida progresiva de las 22 casillas y enlace con la vuelta lanzada",()=>{
  for(const rain of [false,true]){
    const {frames,laps,lapSeconds}=exhibition(ref,rain);
    const run=buildRaceTimeline(model,frames,laps,lapSeconds);
    const venue=createCourse(model,lapSeconds),hz=60;
    const merged=new Set();
    let previous;
    for(let i=0;i<=hz*13;i++){
      const {rows}=raceStateAt(model,run,i/hz);
      const positions=venue.projectRows(rows);
      previous=positions.map((p,j)=>{
        const d=p.trackProgress*LENGTH;
        const v=previous?(d-previous[j].d)*hz:0;
        assert.equal(rows[j].progress,p.progress);
        assert.equal(rows[j].id,p.id);
        if(d>182){
          near(p.trackProgress,visualProgress(rows[j].trackProgress),1e-8);
          merged.add(p.id);
        }
        if(!previous)near(d,-p.gridDistM,.01);
        else if(previous[j].d<182){
          assert.ok(v>=0 && v<90,p.id+" · velocidad "+v);
          assert.ok(Math.abs(v-previous[j].v)<.36,p.id+" · salto en el segundo "+i/hz);
          if(i===1)assert.ok(v<.26);
        }
        return {d,v};
      });
    }
    assert.equal(merged.size,22);
  }
});

test("Austin · las 22 motos completan la exhibición, los adelantamientos y la carrera en lluvia",()=>{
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

test("Austin · la parada mantiene el carril izquierdo y completa la reincorporación",()=>{
  const at=pitRun();
  assert.equal(circuit.lane.side,-1);
  for(let d=-662;d<315;d+=2){
    const p=placeRider(circuit,at(d),circuit.lane);
    near((p.trackProgress-1)*LENGTH,d,.03);
    assert.ok(Number.isFinite(circuit.heading(p)));
    if(d<=-648 || d>=289)near(p.pitBlend,0,1e-9);
    if(d>=-525 && d<=176){
      const n=circuit.nearest(p.x*circuit.metersPerUnit,p.y*circuit.metersPerUnit);
      const [a,b]=pitEdges(d);
      assert.ok(-n.off>a+.7 && -n.off<b-.7,"Ramal a "+d+" m");
      if(d>-400 && d<62)near(-n.off,pitOffset,.08);
      near(p.pitBlend,1,.001);
    }
  }
});

test("Austin · dimensiones WebP reales y selección exclusiva de mapas según el dispositivo",()=>{
  for(const options of [{},{smallDevice:true},{lightweight:true},{maxTextureSize:2048}]){
    const high=fullResolution(options);
    assert.equal(high,!Object.keys(options).length);
    const files=[];
    const maps=loadAustin(url=>{
      files.push(url);
      return new THREE.Texture();
    },options);
    assert.equal(files.length,6);
    for(const url of files){
      const data=readFileSync(url);
      assert.equal(data.toString("ascii",8,16),"WEBPVP8X");
      const w=data.readUIntLE(24,3)+1,h=data.readUIntLE(27,3)+1;
      const sky=/azahar|levante/.test(url.pathname);
      const width=high?4096:/azahar|lone-star/.test(url.pathname)?2048:1024;
      assert.deepEqual([w,h],[width,sky?width/4:width],url.pathname);
      assert.equal(url.pathname.endsWith("-4k.webp"),high);
    }
    for(const key of ["surface","limestone","meadow"])assert.equal(maps[key].colorSpace,THREE.NoColorSpace);
    for(const texture of Object.values(maps))texture.dispose();
  }
});

function sceneAt(lightweight=false){
  let venue;
  const result=testVenue({
    circuit,track,sample,director:createAustinDirector,
    sky:"Cielo · Austin",net:"Redes de seguridad",
    build:(...args)=>{
      Object.assign(args[2],loadAustin(()=>new THREE.Texture(),{lightweight}));
      venue=addAustin(...args,{lightweight});
    },
  });
  return {...result,venue};
}

test("Austin · tribuna, torre, defensas y cronometraje en las cámaras de carrera",()=>{
  const {scene,check,blockers,venue}=sceneAt();
  const byName=name=>scene.getObjectByName(name);
  for(const name of ["Cubierta · Tribuna de Austin","Torre de Austin · Doble hélice",
    "Torre de Austin · Mirador","Torre de Austin · Cortina tubular","Pianos y pintura · Lone Star",
    "Interiores de boxes","Pantallas de clasificación","Banderas de las peñas",
    "Vehículos de asistencia","Público de Austin"])assert.ok(byName(name),name);
  const tower=byName("Torre de Austin · Cortina tubular");
  const [x,z]=local(TOWER.x,TOWER.z);
  const {f,off}=circuit.nearest(x,z);
  near(f*LENGTH,4288,18);
  near(off,40,5);
  near(tower.geometry.boundingBox.max.y-circuit.ground(x,z),TOWER.height,1);
  for(const [i,s] of STANDS.entries()){
    const seats=byName("Butacas · "+s.label+" "+(i+1));
    assert.ok(seats && seats.count>560,s.label);
  }
  const clock=byName("Reloj de salida").material.map;
  const pylon=byName("Torre de posiciones · Austin").material.map;
  const rows=sample(0).rows;
  function show(n){
    venue.updateStandView(null,null,{raceSeconds:1,startLights:n,rows});
    return [clock.version,pylon.version];
  }
  const [t,v]=show(1);
  assert.deepEqual(show(1),[t,v]);assert.deepEqual(show(5),[t+1,v]);
  assert.ok(byName("Asfalto · Austin").renderOrder<byName("Pradera de los arcenes · Austin").renderOrder);
  assert.ok(byName("Laderas · Austin").renderOrder<byName("Cielo · Austin").renderOrder);
  const wide={w:1600,h:900}, tall={w:390,h:844};
  for(const size of [wide,tall])for(const mode of ["tv","follow","tactical"]){
    for(const {m:bridge} of GANTRIES){
      for(const delta of [-7,-2,0,4,9,14])check(bridge+delta,mode,size);
    }
    for(const [m] of TURNS)check(m,mode,size);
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
    assert.doesNotMatch(hit.object.name,/grava|Laderas|Pradera/);
  }
  const pit=pitRun();
  // Barrido de las vistas durante el paso por boxes, incluidas las
  // posiciones de la cámara giratoria entre la moto y el muro.
  function orbitAt(d,focus){
    for(let angle=0;angle<360;angle+=15)check(d,"detail",tall,{focus,orbit:{angle}});
  }
  for(let d=-655;d<=306;d+=dense?1:6){
    const focus=pit(d);
    floor(placeRider(circuit,focus,circuit.lane),d);
    // El lateral de la cámara pasa cerca de los puestos del pit wall.
    if(exhaustive){
      for(const mode of ["tactical","follow","tv","onboard"])check(d,mode,tall,{focus});
      orbitAt(d,focus);
    }else if(d>=-422 && d<=43){
      check(d,"detail",tall,{focus,orbit:{angle:-90}});
    }
  }
  for(const d of [-596,-516,-491,-410,-399,-391,-388,-370,-70,0,41,188]){
    const focus=pit(d);
    orbitAt(d,focus);
    for(const mode of ["onboard","follow","tactical"])check(d,mode,tall,{focus});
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


test("Austin · el modo ligero conserva la arquitectura y el público",()=>{
  const {scene,venue}=sceneAt(true);
  assert.equal(scene.children.some(m=>m.name?.startsWith("Butacas · ")),false);
  assert.ok(scene.children.some(m=>m.userData.spectators));
  assert.ok(scene.getObjectByName("Torre de Austin · Mirador"));
  assert.ok(scene.getObjectByName("Cubierta · Tribuna de Austin"));
  venue.setWet(1,.5,120);
  assert.ok(scene.getObjectByName("Asfalto · Austin").material.shininess>100);
});
