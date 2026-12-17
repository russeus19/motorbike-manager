import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "../../src/styles/index.css";
import Jerez3D from "../../src/components/race3d/jerez/Jerez3D.jsx";
import { field, LAP, model, previewAt, track } from "../../src/components/race3d/jerez/demo.js";
import { createCourse, sectionAt, wrap } from "../../src/components/race3d/jerez/course.js";
import { mp4 } from "./mp4.js";

// Herramienta local de desarrollo. Exporta únicamente el lienzo 3D del juego.
// El tiempo de cada fotograma se calcula a partir de su índice, sin grabar
// la pantalla del usuario ni depender de la velocidad de la GPU.
const width=1280,height=720,fps=60;
const course=createCourse(model);
const shots=[
  // Segundo de montaje, segundo de la vuelta, cámara, rótulo, lluvia.
  [0,94.1,"follow","Salida de Lorenzo"],
  [4.1,98.2,"onboard","Recta de meta"],
  [7.6,4.76,"tv","C1   Expo 92"],
  [11.4,11.38,"detail","C2   Michelin",false,72,137,101,.66],
  [15.3,28.2,"onboard","C5   Sito Pons"],
  [20.4,39.46,"follow","Recta de atrás"],
  [24.9,45.1,"tv","C6   Dani Pedrosa"],
  [29,76.45,"follow","C11   Álex Crivillé"],
  [34,82.48,"detail","C12   Ferrari",false,37,-143,-100,.72],
  [38,90.34,"follow","C13   Jorge Lorenzo",true],
];
const details=[
  [0,96.96,"detail","Ducati   /   93",false,93,-152,-82,.42],
  [4.8,94.72,"main","Tribuna de meta"],
  [10,79.18,"seats","C11   Álex Crivillé"],
  [15.8,82.08,"seatsClose","Mosaico de butacas"],
  [19.9,7.4,"detail","Gresini   /   73",false,73,-128,-70,.42],
  [24,31.72,"detail","Aprilia   /   72",false,72,-110,-153,.5],
  [28.2,46.84,"detail","KTM   /   37",false,37,-52,-127,.48],
  [32.6,92.45,"detail","Ducati   /   63",false,63,122,55,.52],
  [37,97.86,"fly","Recta de meta"],
];
const duration=43, detailDuration=42;
const labels={follow:"Seguimiento",onboard:"A bordo",tv:"TV",detail:"Detalle",main:"Recta",seats:"Grada",seatsClose:"Grada",fly:"Aérea"};
function still(mode,u){
  // Los recorridos de grúa usan la geometría del juego y las mismas coordenadas
  // que las gradas. Los espectadores se retiran para ver los asientos.
  if(mode==="main")return {x:1181-u*15,y:7.8,z:851-u*39,
    yaw:-.37+.89-.42*u,pitch:.177,distance:63-21*u,fov:34,zoom:4};
  if(mode==="seats")return {x:894+u*5,y:3.72,z:720,
    yaw:-Math.PI/2+.12+.18*(.5-u),pitch:.083+.012*u,distance:132-8*u,fov:44,zoom:4};
  if(mode==="seatsClose")return {x:885+33*u,y:5.7,z:721+u*4,
    yaw:-Math.PI/2+.12+.44-.12*u,pitch:.23,distance:30+6*u,fov:30,zoom:4};
  if(mode==="fly")return {x:1156-36*u,y:4,z:834-90*u,
    yaw:-1.94-.122+.23*u,pitch:.324-.19*u,distance:95-25*u,fov:42,zoom:4};
}
const map=new Path2D();
course.pts.forEach(([x,z],i)=>{
  const px=(x*course.metersPerUnit-570)*.1;
  const py=(z*course.metersPerUnit-350)*.1;
  if(i)map.lineTo(px,py);
  else map.moveTo(px,py);
});
map.closePath();

function viewAt(index,kind) {
  const pos=index/fps, solo=kind==="onboard";
  const list=kind==="details"?details:shots;
  const [cut,start,mode,title,rain=false,number,from,to,rate=1]=solo?[0,0,"onboard"]:list.findLast(s=>pos>=s[0]);
  const span=(list.find(s=>s[0]>pos)?.[0] ?? (kind==="details"?detailDuration:duration))-cut;
  const u=Math.min(1,(pos-cut)/span);
  const time=LAP*wrap(((pos-cut)*rate+start)/LAP);
  const rider=field.find(r=>r.number===number) || (mode==="onboard"?field[0]:field[4]);
  const state=previewAt(time,rider.id,solo);
  const corner=sectionAt(state.d).label.replace(" · ","   ");
  const orbit=mode==="detail"?{angle:from+(to-from)*u,lift:.098+.095*u,distance:3.52}:null;
  const shotPose=still(mode,u);
  return {state,mode,rider,time,title:title || corner,rain,atCut:index===Math.round(cut*fps),orbit,shotPose,rate};
}

function overlay(ctx,canvas,shot,solo){
  const {state,title,time,mode,rain}=shot;
  ctx.drawImage(canvas,0,0,width,height);
  const grad=ctx.createLinearGradient(0,0,0,height);
  grad.addColorStop(0,"#0710228a");
  grad.addColorStop(.21,"#07102200");
  grad.addColorStop(.73,"#07102200");
  grad.addColorStop(1,"#040911ab");
  ctx.fillStyle=grad;
  ctx.fillRect(0,0,width,height);
  const text=(s,x,y,sz,font="MGP Text",color="white",style="italic 700")=>{
    ctx.font=style+" "+sz+"px '"+font+"',Arial,sans-serif";
    ctx.fillStyle=color;
    ctx.fillText(s,x,y);
  };
  ctx.save();
  ctx.translate(39,31);
  ctx.transform(1,0,-.34,1,0,0);
  ctx.fillStyle="#fc3145";ctx.fillRect(0,0,15,12);
  ctx.fillStyle="white";ctx.fillRect(17,0,5,12);
  ctx.restore();
  text("MOTORBIKE MANAGER",70,43,15);
  text("Jerez",33,88,43,"MGP Display");
  const subX=33+ctx.measureText("Jerez").width+18;
  text("ÁNGEL NIETO",subX,87,18);
  ctx.save();
  ctx.translate(width-154,24);
  ctx.lineWidth=6.9;ctx.strokeStyle="#091322e0";ctx.lineJoin="round";ctx.stroke(map);
  ctx.lineWidth=3.1;ctx.strokeStyle="white";ctx.stroke(map);
  const [x,,z]=course.world(state.d);
  ctx.beginPath();ctx.arc((x-570)*.1,(z-350)*.1,5.7,0,Math.PI*2);
  ctx.fillStyle="#ff3042";ctx.fill();ctx.strokeStyle="white";ctx.lineWidth=1.9;ctx.stroke();
  ctx.restore();
  const badge=labels[mode].toUpperCase()+(rain?"    /    LLUVIA":"");
  ctx.font="italic 700 14px 'MGP Text',Arial,sans-serif";
  const bw=ctx.measureText(badge).width+29;
  ctx.save();
  ctx.translate(39,592);
  ctx.transform(1,0,-.2,1,0,0);
  ctx.fillStyle="#f42d41";ctx.fillRect(0,0,bw,28);
  ctx.restore();
  text(badge,50,612,14);
  text(title,30,665,38,"MGP Display");
  ctx.textAlign="right";
  if(!shot.shotPose){
    text(String(state.speed),width-101,663,56,"MGP Display");
    text("km/h",width-38,661,20);
  }
  if(solo){
    const stamp=Math.floor(time/60)+":"+String(Math.floor(time%60)).padStart(2,"0")+"."+String(Math.floor(time*100)%100).padStart(2,"0");
    text(stamp,width-39,606,20);
  }
  ctx.textAlign="center";
  text("Exhibición 3D   ·   Obra derivada de MDT05 y PNOA-MA © IGN   ·   CC BY 4.0 scne.es",width/2,height-10,12,"MGP Text","#ffffffec","500");
  ctx.textAlign="left";
}

async function makeEncoder(fail) {
  if(typeof VideoEncoder==="undefined")throw Error("Abre el exportador en Chrome con WebCodecs.");
  const samples=[];
  let config=null;
  const encoder=new VideoEncoder({error:fail,output(chunk,metadata){
    const d=metadata?.decoderConfig?.description;
    if(d)config=new Uint8Array(d);
    const data=new Uint8Array(chunk.byteLength);
    chunk.copyTo(data);
    samples.push({data,sync:chunk.type==="key",t:chunk.timestamp});
  }});
  const codecs=["avc1.42E02A","avc1.42002a","avc1.4d002a"];
  for(const hardwareAcceleration of ["prefer-software","no-preference"])for(const codec of codecs){
    const opts={codec,width,height,bitrate:12500000,framerate:fps,hardwareAcceleration,
      latencyMode:"realtime",avc:{format:"avc"}};
    const result=await VideoEncoder.isConfigSupported(opts);
    if(result.supported){
      encoder.configure(opts);
      return {
        encoder,async end(total){
          await encoder.flush();
          if(samples.length!==total || samples.some((s,i)=>s.t!==Math.round(i*1e6/fps))) {
            throw Error("El dispositivo no ha producido todos los fotogramas en orden.");
          }
          return mp4(samples,config,width,height,fps);
        }
      };
    }
  }
  encoder.close();
  throw Error("No hay codificador H.264 disponible.");
}

function Capture(){
  const [kind,setKind]=useState("details");
  const solo=kind==="onboard";
  const length=solo?LAP:kind==="details"?detailDuration:duration;
  const [index,setIndex]=useState(0);
  const [busy,setBusy]=useState(false);
  const [file,setFile]=useState(null);
  const [status,setStatus]=useState("Elige un montaje y mantén la pestaña visible durante la exportación.");
  const screen=useRef(null), active=useRef(null);
  const shot=viewAt(index,kind);
  const {state,mode,rider,rain}=shot;
  useEffect(()=>()=>{if(file)URL.revokeObjectURL(file.url);},[file]);
  useEffect(()=>closeEncoder,[]);
  function closeEncoder(){
    const job=active.current;
    active.current=null;
    if(job && job.encoder.state!=="closed")job.encoder.close();
  }
  function release(){
    closeEncoder();
    setBusy(false);
  }
  function stop(reason){release();setStatus(String(reason));}
  async function begin() {
    setStatus("Preparando las cámaras…");setBusy(true);setFile(null);
    try {
      await document.fonts.ready;
      const session=await makeEncoder(stop);
      setIndex(0);
      active.current={...session,total:fps*length,next:0,readyAt:performance.now()+1500};
    } catch(e){stop(e);}
  }
  async function finish(job){
    try{
      const data=await job.end(job.total);
      if(job!==active.current)return;
      const name="Jerez-2026-"+kind+".mp4";
      setFile({url:URL.createObjectURL(data),name});
      setStatus("Vídeo listo · "+job.total+" fotogramas · "+(data.size/1e6).toFixed(1)+" MB");
      release();
    }catch(e){stop(e);}
  }
  function draw(now,info,canvas){
    const job=active.current;
    if(job && (job.next!==index || job.encoder.encodeQueueSize>3))return;
    const dest=screen.current;
    if(!dest)return;
    const ctx=dest.getContext("2d",{alpha:false,willReadFrequently:true});
    overlay(ctx,canvas,shot,solo);
    if(!job || now<job.readyAt)return;
    try{
      const t=Math.round(index*1e6/fps);
      // Al copiar el color ya compuesto se liberan de inmediato las superficies
      // de WebGL. Evita bloquear la cola del codificador entre dos GPU distintas.
      const pixels=ctx.getImageData(0,0,width,height).data;
      const frame=new VideoFrame(pixels,{
        format:"RGBA",codedWidth:width,codedHeight:height,
        timestamp:t,duration:Math.round((index+1)*1e6/fps)-t,
      });
      try{
        job.encoder.encode(frame,{keyFrame:shot.atCut || index%(fps*2)===0});
      }finally{frame.close();}
      job.next++;
      if(job.next===job.total)finish(job);
      else {
        setIndex(job.next);
        if(job.next===1 || job.next%30===0){
          const elapsed=Math.max(.01,(now-job.readyAt)/1000);
          const rate=(job.next/elapsed).toFixed(1);
          const visibility=document.hidden?"Pestaña oculta":document.hasFocus()?"Activa":"Segundo plano";
          setStatus("Exportando "+Math.floor(job.next/job.total*100)+" % · "+job.next+" / "+job.total+
            " fotogramas · "+rate+" fps de renderizado · "+visibility);
        }
      }
    }catch(e){stop(e);}
  }
  return <>
    <div className="jz-render">
      <Jerez3D fill track={track} model={model} mode={mode} category="motogp" rows={state.rows}
        focusId={rider.id} playerRiderIds={[rider.id]} leaderId={state.leaderId} insets={{}}
        frameTimeMs={1000*index/fps} paused={!busy || !rain} isWet={rain} instantWeather practice={solo || (!!shot.shotPose && mode!=="fly")}
        orbit={shot.orbit} shotPose={shot.shotPose} raceRate={1}
        onFrame={draw} onUnavailable={()=>stop("No se pudo iniciar WebGL 2.")}/>
    </div>
    <main className="jz-export">
      <h1>Jerez · Exportar vídeo del juego</h1>
      <canvas ref={screen} width={width} height={height}/>
      <nav>
        <select aria-label="Montaje" disabled={busy} value={kind} onChange={e=>{setKind(e.target.value);setIndex(0);setFile(null);}}>
          <option value="details">Motos y tribunas · {detailDuration} s</option>
          <option value="summary">Resumen · {duration} s</option>
          <option value="onboard">Vuelta a bordo · 1:40</option>
        </select>
        <input aria-label="Fotograma" disabled={busy} type="range" min="0" max={fps*length-1} step="1" value={index} onChange={e=>setIndex(Number(e.target.value))}/>
        <span>{(index/fps).toFixed(2)} s</span>
        <button disabled={busy} onClick={begin}>Exportar</button>
        {busy && <button onClick={()=>stop("Exportación cancelada")}>Detener</button>}
        {file && <a href={file.url} download={file.name}>Guardar MP4</a>}
      </nav>
      <output>{status}</output>
    </main>
  </>;
}

const root=createRoot(document.getElementById("root"));
root.render(<Capture/>);
if(import.meta.hot)import.meta.hot.dispose(()=>root.unmount());
