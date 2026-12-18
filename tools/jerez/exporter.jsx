import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "../../src/styles/index.css";
import { mp4 } from "./mp4.js";

async function makeEncoder(fail,width,height,fps,bitrate) {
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
  const codecs=width>1920?["avc1.42E034","avc1.420034","avc1.4d0034"]:["avc1.42E02A","avc1.42002a","avc1.4d002a"];
  for(const hardwareAcceleration of ["prefer-software","no-preference"])for(const codec of codecs){
    const opts={codec,width,height,bitrate,framerate:fps,hardwareAcceleration,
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

export function mountRecorder({venue,Scene,track,model,width,height,fps,LAP,duration,detailDuration,startDuration=0,viewAt,overlay,
  nativeSize=false,heritage=false,bitrate=12500000}){
  const lapLabel=Math.floor(LAP/60)+":"+String(Math.floor(LAP%60)).padStart(2,"0");
  function Capture(){
    const [kind,setKind]=useState("details");
    const solo=kind==="onboard";
    const length=solo?LAP:kind==="start"?startDuration:kind==="details"?detailDuration:duration;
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
        const session=await makeEncoder(stop,width,height,fps,bitrate);
        setIndex(0);
        active.current={...session,total:Math.round(fps*length),next:0,readyAt:performance.now()+1500};
      } catch(e){stop(e);}
    }
    async function finish(job){
      try{
        const data=await job.end(job.total);
        if(job!==active.current)return;
        const name=venue+"-2026-"+kind+(heritage?"-pianos2015":"")+(width>1920?"-uhd":"")+".mp4";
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
      <div className="jz-render" style={nativeSize?{width,height}:undefined}>
        <Scene fill track={track} model={model} mode={mode} category="motogp" rows={state.rows}
          focusId={rider.id} playerRiderIds={[rider.id]} leaderId={state.leaderId} insets={{}}
          startLights={shot.startLights} raceSeconds={shot.time} frameTimeMs={1000*index/fps} paused={!busy || !rain} isWet={rain} instantWeather practice={shot.practice ?? (solo || (!!shot.shotPose && mode!=="fly"))}
          capture4k={nativeSize} heritage={heritage} orbit={shot.orbit} shotPose={shot.shotPose} raceRate={1}
          onFrame={draw} onUnavailable={()=>stop("No se pudo iniciar WebGL 2.")}/>
      </div>
      <main className="jz-export">
        <h1>{venue} · Exportar vídeo del juego{nativeSize?" · "+width+" × "+height:""}{heritage?" · Pianos 2015":""}</h1>
        <canvas ref={screen} width={width} height={height}/>
        <nav>
          <select aria-label="Montaje" disabled={busy} value={kind} onChange={e=>{setKind(e.target.value);setIndex(0);setFile(null);}}>
            <option value="details">Motos y tribunas · {detailDuration} s</option>
            {startDuration>0 && <option value="start">Salida · {startDuration} s</option>}
            <option value="summary">Resumen · {duration} s</option>
            <option value="onboard">Vuelta a bordo · {lapLabel}</option>
          </select>
          <input aria-label="Fotograma" disabled={busy} type="range" min="0" max={Math.round(fps*length)-1} step="1" value={index} onChange={e=>setIndex(Number(e.target.value))}/>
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
}
