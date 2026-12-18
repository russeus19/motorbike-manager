import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, CloudRain, Eye, EyeOff, Flag, Maximize, Minimize,
  Pause, Play, RotateCcw, Sun, Users, User, Video } from "lucide-react";
import { LiveRaceScreen } from "./LiveRace.jsx";
import { ANGLES } from "../components/race3d/common/Circuit3D.jsx";
import { wrap } from "../components/race3d/common/course.js";
import "./JerezPreview.css";

const modes=[...ANGLES,["general","General"],["detail","Detalle"]];
const search=new URLSearchParams(location.search);
function Control({label,children,...rest}) {
  return <button type="button" aria-label={label} title={label} {...rest}>{children}</button>;
}


// Una pantalla de prueba, sin dependencias de las mallas del otro circuito.
export function makePreview({name,subtitle,query,aliases=[],course,demo,Scene,Credit,mapView,mapRotation,historicKerbs=false,surfaceMaps=historicKerbs}){
  const { LENGTH, SECTIONS, TURNS, sectionAt, createCourse }=course;
  const { exhibition, field, LAP, model, previewAt, timeAtStation, track }=demo;
  const initial=field.find(r=>r.number===Number(search.get("piloto"))) || field[4];
  const key=[query,...aliases].find(k=>search.has(k)) || query;
  const turn=Math.min(TURNS.length,Math.max(0,Number.parseInt(search.get(key),10)||0));
  const initialMode=modes.find(([k])=>k===search.get("cam"))?.[0] || "follow";
  const entry=turn ? SECTIONS.find(s=>s.turn===turn).station : SECTIONS[0].station;
  const station=Number(search.get("m") || entry);
  const atTime=Number.parseFloat(search.get("t"));
  const seconds=Number.isFinite(atTime)
    ? Math.max(0,Math.min(LAP-.001,atTime))
    : timeAtStation(Number.isFinite(station)?station:entry,initial.id);
  const venue=createCourse(model);
  const mapPath="M"+venue.pts.filter((_,i)=>i%3===0).map(([x,z])=>
    [Math.round(x*venue.metersPerUnit),Math.round(z*venue.metersPerUnit)].join(",")).join("L")+"Z";
  const clock=t=>Math.floor(t/60)+":"+String(Math.floor(t%60)).padStart(2,"0")+"."+String(Math.floor(t*100)%100).padStart(2,"0");

  function Locator({d,section}) {
    const [x,,z]=venue.world(d);
    return <div className="jz-locator">
      <svg viewBox={mapView} aria-label="Posición en el circuito">
        <g transform={mapRotation}>
        <path d={mapPath} fill="none" stroke="#101720" strokeWidth="57"/>
        <path d={mapPath} fill="none" stroke="#f8f8f8" strokeWidth="25"/>
        <circle cx={x} cy={z} r="46" fill="#ff393e" stroke="white" strokeWidth="15"/>
        </g>
      </svg>
      <div>{section.label}</div>
    </div>;
  }

  return function CircuitPreview() {
    const [race,setRace]=useState(search.has("carrera"));
    const [playing,setPlaying]=useState(search.has("play") && !search.has("carrera"));
    const [time,setTime]=useState(seconds);
    const [rider,setRider]=useState(initial);
    const [mode,setMode]=useState(initialMode);
    const [angleView,setAngleView]=useState(Math.max(-180,Math.min(180,Number(search.get("angulo") ?? 142)||0)));
    const [heritage,setHeritage]=useState(historicKerbs && search.get("pianos")==="2015");
    const [rain,setRain]=useState(search.has("lluvia"));
    const [solo,setSolo]=useState(search.has("solo"));
    const [speed,setSpeed]=useState(1);
    const raceData=useMemo(()=>race?exhibition(rider,rain):null,[race,rider,rain]);
    const statsView=useRef(null);
    const marks=useMemo(()=>TURNS.map(([at])=>timeAtStation(at,rider.id)/LAP*100+"%"),[rider]);
    const counters=useRef({start:0,frames:0});
    const [stats,setStats]=useState(search.has("stats"));
    const [lightweight,setLightweight]=useState(search.has("ligero"));
    const [ready,setReady]=useState(false);
    function changeQuality(){
      setReady(false);
      setLightweight(v=>!v);
    }
    function measure(now, rendered, canvas, cpu, maps4k) {
      const clock=counters.current;
      if(!clock.start || !playing){clock.start=now;clock.frames=0;}
      const duration=now-clock.start;
      clock.frames++;
      if((!playing || duration>650) && statsView.current){
        const focus=document.hidden?"Pestaña oculta":document.hasFocus()?"Activa":"En segundo plano";
        const fps=playing?(clock.frames*1000/duration).toFixed(1)+" FPS":"Pausa";
        const quality=surfaceMaps?(maps4k?" · "+maps4k+" mapas 4K":" · Texturas reducidas"):"";
        statsView.current.textContent=fps+quality+" · "+canvas.width+"×"+canvas.height+" · "+rendered.calls+" llamadas · "+Math.round(rendered.triangles/1000)+"k triángulos · CPU "+cpu.toFixed(1)+" ms · "+focus;
        clock.start=now;
        clock.frames=0;
      }
    }
    const [clean,setClean]=useState(search.has("limpio"));
    const [error,setError]=useState(false);
    const [full,setFull]=useState(!!document.fullscreenElement);
    const state=useMemo(()=>previewAt(time,rider.id,solo),[time,rider,solo]);
    const {rows,d,position}=state;
    const angle=venue.lean({status:"running",trackProgress:d/LENGTH})*180/Math.PI;
    const section=sectionAt(d), index=SECTIONS.indexOf(section);
    const general=mode==="general";
    function seek(station){setTime(timeAtStation(station,rider.id));}
    function jump(i){seek(SECTIONS[(i+SECTIONS.length)%SECTIONS.length].station);}
    function move(delta){setTime(t=>LAP*wrap((t+delta)/LAP));}
    function camera(i){setMode(modes[i][0]);}
    useEffect(()=>{
      document.title=name+" · Motorbike Manager";
      const fullscreen=()=>setFull(!!document.fullscreenElement);
      const key=e=>{
        if(race || e.altKey || e.ctrlKey || e.metaKey || e.target.matches("input,select"))return;
        if(e.key===" " && !e.target.matches("button")){e.preventDefault();setPlaying(v=>!v);}
        if(e.key==="ArrowLeft")move(e.shiftKey?-5:-.5);
        if(e.key==="ArrowRight")move(e.shiftKey?5:.5);
        if(e.key.toLowerCase()==="l" && !e.repeat)changeQuality();
        if(historicKerbs && e.key.toLowerCase()==="b")setHeritage(v=>!v);
        if(e.key.toLowerCase()==="f")setStats(v=>!v);
        if(e.key.toLowerCase()==="h")setClean(v=>!v);
        if(e.key.toLowerCase()==="p")setPlaying(v=>!v);
        if(e.key==="Escape")setClean(false);
        if(/^[1-6]$/.test(e.key))camera(Number(e.key)-1);
      };
      document.addEventListener("fullscreenchange",fullscreen);
      window.addEventListener("keydown",key);
      return ()=>{
        document.removeEventListener("fullscreenchange",fullscreen);
        window.removeEventListener("keydown",key);
      };
    },[race]);
    useEffect(()=>{
      // El cronómetro de la demostración empieza al ver la pista. La carga de
      // los mapas, la compilación y el cambio de calidad no consumen vuelta.
      if(!playing || error || race || !ready)return;
      let frame,last=performance.now();
      const step=now=>{
        const delta=Math.min(.12,Math.max(0,now-last)/1000);
        last=now;
        move(delta*speed);
        frame=requestAnimationFrame(step);
      };
      frame=requestAnimationFrame(step);
      return ()=>cancelAnimationFrame(frame);
    },[playing,speed,error,race,ready]);

    if(race)return <LiveRaceScreen showcase lightweight={lightweight} category="motogp" accent={rider.teamColor}
      pendingLiveRace={raceData} onFinish={()=>{setReady(false);setRace(false);}}/>;

    if(error)return <main className="jz-view jz-error">
      <h1>{name} necesita WebGL 2</h1>
      <p>Comprueba la aceleración gráfica del navegador y vuelve a abrir la prueba.</p>
      <button onClick={()=>{setReady(false);setError(false);}}>Reintentar</button>
      <a href="./">Volver a Motorbike Manager</a>
    </main>;

    return <main data-track={query} className={"jz-view"+(clean?" jz-clean":"")}>
      <Scene fill track={track} model={model} mode={mode} orbit={{angle:angleView}} category="motogp" rows={rows}
        focusId={general?null:rider.id} playerRiderIds={[rider.id]} leaderId={state.leaderId}
        raceSeconds={time} paused={!playing} isWet={rain} instantWeather practice={solo} heritage={heritage} lightweight={lightweight} raceRate={1}
        onFirstFrame={()=>setReady(true)} onFrame={stats?measure:null} onUnavailable={()=>setError(true)}
        insets={general && !clean ? {top:94,bottom:112} : {}}/>
      <div className="jz-stage" onDoubleClick={()=>setClean(v=>!v)} />
      {!clean && <>
        <header className="jz-header">
          <div className="jz-name">
            <div className="jz-kicker"><span/> MOTORBIKE MANAGER</div>
            <h1>{name} <i>{subtitle}</i></h1>
          </div>
          <div className="jz-controls jz-tools">
            {historicKerbs && <Control className="jz-kerbs" label={heritage?"Usar pianos actuales (B)":"Usar pianos de 2015 (B)"}
              aria-pressed={heritage} onClick={()=>setHeritage(!heritage)}>
              <i aria-hidden="true"/><span>Pianos</span> {heritage?"2015":"GP"}
            </Control>}
            <Control label={solo?"Mostrar parrilla":"Rodar en solitario"} onClick={()=>setSolo(!solo)}>
              {solo?<User/>:<Users/>}<span>{solo?"Solo":field.length+" motos"}</span>
            </Control>
            <Control label={rain?"Cambiar a seco":"Activar lluvia"} onClick={()=>setRain(!rain)}>
              {rain?<CloudRain/>:<Sun/>}<span>{rain?"Lluvia":"Seco"}</span>
            </Control>
            {document.fullscreenEnabled && <Control label={full?"Salir de pantalla completa":"Pantalla completa"}
              onClick={()=>full?document.exitFullscreen():document.documentElement.requestFullscreen()}>
              {full?<Minimize/>:<Maximize/>}
            </Control>}
          </div>
        </header>
        <nav className="jz-controls jz-cams" aria-label="Cámara">
          {modes.map(([key,label],i)=><Control key={key} label={label+" ("+(i+1)+")"} aria-pressed={key===mode}
            onClick={()=>setMode(key)}>{i===1 && <Video/>}{label}</Control>)}
        </nav>
        {mode==="detail" && <label className="jz-angle">
          <span>Girar cámara</span>
          <input aria-label="Girar cámara" type="range" min="-180" max="180" step="1" value={angleView}
            onChange={e=>setAngleView(Number(e.target.value))}/>
          <output>{angleView}°</output>
        </label>}
        {!general && <Locator section={section} d={d}/>}
        <div className="jz-dash" hidden={general}>
          <label className="jz-driver">
            <b style={{background:rider.teamColor}}>{rider.number}</b>
            <select aria-label="Piloto" value={rider.id}
              onChange={e=>setRider(field.find(r=>String(r.id)===e.target.value))}>
              {field.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
            {!solo && <em>P{position}</em>}
          </label>
          <div className="jz-speed">{demo.gearAt && <b className="jz-gear" title="Marcha de referencia">{demo.gearAt(time)}</b>}
            <strong>{state.speed}</strong> km/h
            <span>{Math.round(Math.abs(angle))}° {Math.abs(angle)>1?(angle>0?"D":"I"):""}</span>
          </div>
        </div>
        <footer className="jz-bar">
          <div className="jz-seek">
            <input type="range" min="0" max={LAP} step=".01" value={time} aria-label="Punto de la vuelta"
              style={{"--fraction":time/LAP*100+"%"}} onChange={e=>setTime(Math.min(LAP-.001,Number(e.target.value)))}/>
            {TURNS.map(([,name],i)=><button type="button" aria-label={name==="Curva "+(i+1)?name:"Curva "+(i+1)+" · "+name}
              key={name} title={name} style={{left:marks[i]}}
              onClick={()=>seek(SECTIONS.find(s=>s.turn===i+1).station)} data-active={section.turn===i+1}>{i+1}</button>)}
          </div>
          <div className="jz-playback jz-controls">
            <Control className="jz-play" label={playing?"Pausar (P)":"Reproducir (P)"} onClick={()=>setPlaying(!playing)}>
              {playing?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}
            </Control>
            <Control label="Inicio de vuelta" onClick={()=>seek(0)}><RotateCcw/></Control>
            <span className="jz-time">{clock(time)} <i>/ {clock(LAP)}</i></span>
            <div className="jz-section">
              <Control label="Curva anterior" onClick={()=>jump(index-1)}><ChevronLeft/></Control>
              <select aria-label="Ir a curva" value={index} onChange={e=>jump(Number(e.target.value))}>
                {SECTIONS.map(({label},i)=><option key={label} value={i}>{label}</option>)}
              </select>
              <Control label="Siguiente curva" onClick={()=>jump(index+1)}><ChevronRight/></Control>
            </div>
            <div className="jz-spacer"/>
            <Control className="jz-detail" label={lightweight?"Recuperar detalle (L)":"Reducir carga gráfica (L)"} onClick={changeQuality}>
              {lightweight?"Ligero":"Auto"}
            </Control>
            <select aria-label="Velocidad de reproducción" value={speed} onChange={e=>setSpeed(Number(e.target.value))}>
              {[.25,.5,1,2,4].map(v=><option key={v} value={v}>{v===1?"1:1":String(v).replace(".",",")+"×"}</option>)}
            </select>
            <Control className="jz-race" label="Probar salida con la interfaz de carrera" onClick={()=>{setPlaying(false);setRace(true);}}>
              <Flag/><span>Carrera</span>
            </Control>
          </div>
        </footer>
      </>}
      <Control className="jz-hide" label={clean?"Mostrar controles (H)":"Ocultar controles (H)"} onClick={()=>setClean(!clean)}>
        {clean?<Eye/>:<EyeOff/>}
      </Control>
      {stats && <output ref={statsView} className="jz-stats">Midiendo…</output>}
      <Credit style={{position:"absolute",bottom:3,right:14,opacity:.88}}/>
    </main>;
  };
}
