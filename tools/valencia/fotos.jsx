import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "../../src/styles/index.css";
import Scene from "../../src/components/race3d/valencia/Valencia3D.jsx";
import { track, model } from "../../src/components/race3d/valencia/demo.js";
import { sample, camera, course, viewAt, details, summary, fps } from "./session.js";

const shots=[
  ["estadio",89.8,"vista",[-640,317,148],[78,3,-185],33],
  ["boxes",1.3,"vista",[-114,17,-37],[45,7,23],35],
  ["salida",5.5,"vista",[389,55,-86],[533,0,-60],46],
  ["doohan",16.5,"vista",[497,46,-288],[566,-2,-366],40],
  ["nieto",38.7,"vista",[331,54,-355],[436,2,-343],40],
  ["curvon",80.8,"vista",[-162,92,-69],[-317,8,-114],45],
  ["jardines",72.52,"vista",[-17,88,48],[80,2,-141],38],
  ["cheste",45.2,"vista",[80,846,-159],[80,0,-193],44],
  ["meta",91.7,"follow"],["moto",76.64,"detail"],["aficion",45.4,"follow"],
  ["lluvia",7.5,"follow"],["terol",26.3,"tv"],["piano",7.44,"onboard"],
  ["garajes",1.02,"vista",[46,3.8,12.4],[83,2.4,22.64],46],
  ["agua",80.4,"vista",[-391,32,-14],[-285,8,-110],38],
];
const setups={
  parrilla:[
    {key:"semaforo",...viewAt(164,"start")},
    ...[174,203,222,242].map(frame=>{
      const shot=viewAt(frame,"start");
      const pole=shot.state.rows.find(row=>row.id===shot.state.leaderId);
      const x=course.project(pole).trackProgress*course.lengthM;
      const y=course.height(x/course.lengthM);
      return {...shot,key:"apoyo-"+frame,
        shotPose:camera([x+.94,y+.73,-8.19],[x,y+.715,-4.5],26)};
    }),
    ...[190,216,259,352,575,795,825,994,1149,1254].map(frame=>({
      key:"salida-"+frame,...viewAt(frame,"start"),
    })),
  ],
  postal:shots.map(([key,time,mode,a,b,fov])=>({
    key,...sample(time,mode,4,mode==="onboard",{angle:-137,distance:3.88,lift:.134},
      a?camera(a,b,fov):null,key==="lluvia"),
  })),
  escenario:details.flatMap((cut,i)=>[.16,.83].map(t=>({
    key:i+"-"+cut[2]+"-"+Math.round(t*100),...viewAt(Math.round(fps*(cut[0]+t*((details[i+1]?.[0]??42)-cut[0]))),"details"),
  }))),
  resumen:summary.flatMap((cut,i)=>[.08,.49,.92].map(t=>({
    key:String(i+1)+"-"+Math.round(t*100),...viewAt(Math.round(fps*(cut[0]+t*((summary[i+1]?.[0]??45)-cut[0]))),"summary"),
  }))),
  abordo:Array.from({length:47},(_,i)=>({key:"t"+2*i,...viewAt(i*2*fps,"onboard")})),
};
const groups={postal:"Fotos del circuito",parrilla:"Salida de carrera",escenario:"Tomas aéreas",resumen:"Planos de carrera",abordo:"A bordo"};
const next=(key,i)=>setups[key][i];
function Studio(){
  const [type,setType]=useState("postal");
  const [idx,select]=useState(0);
  const [width,size]=useState(1280);
  const [file,setFile]=useState(null);
  const [stateText,log]=useState("Cargando las texturas…");
  const [busy,run]=useState(false);
  const job=useRef(null),result=useRef(null),screen=useRef(null);
  const shot=next(type,idx);
  const {state,mode,rider,rain}=shot;
  const height=Math.round(width*9/16);
  useEffect(()=>()=>{if(file)URL.revokeObjectURL(file.url);},[file]);
  function save(canvas,name,q){
    canvas.toBlob(blob=>{
      if(!blob){log("No se pudo guardar la imagen.");run(false);return;}
      setFile({url:URL.createObjectURL(blob),name:name+".jpg"});
      log(name+" · "+canvas.width+" × "+canvas.height+" · "+(blob.size/1e6).toFixed(2)+" MB");
      run(false);
    },"image/jpeg",q);
  }
  function begin(action){
    const sheet=action==="sheet";
    const canvas=sheet?document.createElement("canvas"):null;
    const cols=type==="postal"?4:5;
    if(canvas){canvas.width=cols*640;canvas.height=360*Math.ceil(setups[type].length/cols);}
    const first=sheet?0:idx;
    result.current=null;
    job.current={canvas,cols,start:performance.now(),action,index:first,n:0};
    setFile(null);select(first);run(true);
  }
  function draw(now,info,canvas,cpu,maps){
    const current=job.current;
    if(current && current.index!==idx)return;
    const gl=canvas.getContext("webgl2");
    const dims=canvas.width+" × "+canvas.height;
    if(!result.current || result.current.gl!==gl){
      const ext=gl.getExtension("WEBGL_debug_renderer_info");
      const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
      result.current={gl,gpu};
    }
    const label=result.current.gpu+" · "+dims+" · "+maps+" mapas 4K";
    if(current?.action==="perf"){
      const delta=performance.now()-current.start;
      current.n++;
      if(current.n===4)current.start=performance.now();
      if(current.n>4){
        const rate=(current.n-4)*1000/delta;
        log(label+" · "+rate.toFixed(1)+" FPS · "+info.calls+" llamadas · "+Math.round(info.triangles/1000)+"k triángulos · CPU "+cpu.toFixed(1)+" ms · "+(current.n-4)+"/90");
      }
      if(current.n>=94){job.current=null;run(false);}
      return;
    }
    const out=screen.current;
    if(!out)return;
    const ctx=out.getContext("2d",{alpha:false});
    ctx.drawImage(canvas,0,0,out.width,out.height);
    if(!current){if(!busy && !file && stateText==="Cargando las texturas…")log(label);return;}
    if(now-current.start<1450)return;
    ctx.fillStyle="#fff";ctx.shadowColor="#121725";ctx.shadowBlur=6;
    ctx.font="500 "+Math.round(width*.0093)+"px Arial";ctx.textAlign="right";
    ctx.fillText("Obra derivada de PNOA 2024 y MDT05/25 · CC BY 4.0 scne.es",width*.985,height*.975);
    ctx.shadowBlur=0;
    if(current.canvas){
      const {cols,canvas:sheet}=current;
      const c=sheet.getContext("2d",{alpha:false});
      const x=idx%cols*640,y=Math.floor(idx/cols)*360;
      c.drawImage(out,x,y,640,360);
      c.fillStyle="#000b";c.fillRect(x,y,158,24);
      c.fillStyle="white";c.font="15px monospace";c.fillText(idx+" · "+shot.key,x+7,y+16);
      current.index++;
      log("Preparando "+(idx+1)+" / "+setups[type].length);
      if(current.index<setups[type].length){select(current.index);return;}
      job.current=null;save(sheet,"Valencia-planos-"+type,.936);
    }else{
      job.current=null;save(out,"Valencia-"+shot.key+"-"+width,.972);
    }
  }
  return <>
    <div className="studio-render" style={{width,height}}>
      <Scene fill track={track} model={model} mode={mode} category="motogp" rows={state.rows}
        focusId={rider.id} playerRiderIds={[rider.id]} leaderId={state.leaderId} insets={{}}
        startLights={shot.startLights} raceSeconds={shot.time} frameTimeMs={1000*idx/fps} capture4k paused={!busy}
        isWet={rain} instantWeather practice={false} orbit={shot.orbit} shotPose={shot.shotPose}
        raceRate={1} onFrame={draw} onUnavailable={()=>log("No se pudo iniciar WebGL 2.")}/>
    </div>
    <div className="photo">
      <h1>Valencia · Estudio de fotografía</h1>
      <canvas ref={screen} width={width} height={height}/>
      <nav>
        <select aria-label="Serie" disabled={busy} value={type} onChange={e=>{select(0);setType(e.target.value);setFile(null);}}>
          {Object.entries(groups).map(([v,n])=><option key={v} value={v}>{n}</option>)}
        </select>
        <select aria-label="Escena" value={idx} disabled={busy} onChange={e=>{select(+e.target.value);setFile(null);}}>
          {setups[type].map(({key},i)=><option key={key} value={i}>{key}</option>)}
        </select>
        <select aria-label="Resolución" disabled={busy} value={width} onChange={e=>{size(+e.target.value);setFile(null);}}>
          {[960,1280,1920,3840].map(v=><option key={v} value={v}>{v} px</option>)}
        </select>
        <button disabled={busy} onClick={()=>begin("save")}>Fotografiar</button>
        <button disabled={busy} onClick={()=>begin("sheet")}>Hoja de contactos</button>
        <button disabled={busy} onClick={()=>begin("perf")}>Medir 90 cuadros</button>
        {file && <a href={file.url} download={file.name}>Guardar JPG</a>}
      </nav>
      <output>{stateText}</output>
      <small>Los dorsales de prueba son ficticios. El modo de 3840 px requiere un navegador con WebGL 2.</small>
    </div>
  </>;
}

const root=createRoot(document.getElementById("root"));
root.render(<Studio/>);
if(import.meta.hot)import.meta.hot.dispose(()=>root.unmount());
