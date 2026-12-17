import { useLayoutEffect, useMemo, useRef, useState } from "react";
import RaceTrack3D from "../../RaceTrack3D.jsx";
import { getLanguage } from "../../../i18n/index.js";
import { createCourse } from "./course.js";
import { addJerez } from "./venue.js";
import { createJerezDirector } from "./director.js";

const venue = { addTrack: addJerez, createDirector: createJerezDirector };
const en = getLanguage() === "en";
export const ANGLES = [
  ["follow", en ? "Chase" : "Seguimiento"],
  ["onboard", en ? "On board" : "A bordo"],
  ["tv", "TV"],
  ["tactical", en ? "Tactical" : "Táctica"],
];

const raceAngles=[...ANGLES,["detail",en?"Detail":"Detalle"]];

export function Credit({style}) {
  return <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer"
    style={{font:"500 10px/1.25 system-ui",color:"#fff",textShadow:"0 1px 3px #000",...style}}>
    {en ? "Derived from" : "Obra derivada de"} MDT05 + PNOA-MA © IGN · CC BY 4.0 scne.es
  </a>;
}

export default function Jerez3D({ mode, onRealtime, ...props }) {
  const {model,rows,insets,focusId}=props;
  const [camera,setCamera]=useState("follow");
  const [angle,setAngle]=useState(-125);
  const course=useMemo(()=>createCourse(model),[model]);
  const projected=useMemo(()=>rows.map(course.project),[course,rows]);
  const tools=useRef(null);
  const [toolsH,setToolsH]=useState(0);
  const detail=!mode && camera==="detail" && focusId!=null;
  useLayoutEffect(()=>{
    const panel=tools.current;
    if(!detail || !panel)return;
    const measure=()=>setToolsH(panel.offsetHeight+12);
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(panel);
    return ()=>observer.disconnect();
  },[detail]);
  const frame=detail ? {...insets,bottom:insets.bottom+toolsH} : insets;
  return <>
    <RaceTrack3D {...props} insets={frame} orbit={mode?props.orbit:{angle}} venue={venue} mode={mode || camera} model={course} rows={projected}/>
    {!mode && <div ref={tools} className="absolute flex flex-col items-center gap-1 pointer-events-none"
      style={{left:insets.left,right:insets.right,bottom:insets.bottom+12}}>
      {focusId!=null && <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1"
        style={{background:"#0b1019db",maxWidth:"100%",padding:4,borderRadius:10,boxShadow:"0 4px 20px #0003"}}>
        {camera==="detail" && <label style={{flexBasis:"100%",minWidth:0,display:"flex",alignItems:"center",
          gap:8,justifyContent:"center",fontWeight:600,fontSize:12,padding:"3px 0",color:"white"}}>
          <span>{en?"Rotate":"Girar cámara"}</span>
          <input type="range" min="-180" max="180" value={angle} onChange={e=>setAngle(Number(e.target.value))}
            style={{flex:"1 1 98px",minWidth:50,maxWidth:150,accentColor:"#ff334e"}}/>
          <output style={{flexShrink:0,width:36}}>{angle}°</output>
        </label>}
        {raceAngles.map(([id,label])=><button key={id} type="button" onClick={()=>setCamera(id)}
          aria-pressed={id===camera} style={{padding:"7px 10px",borderRadius:7,fontSize:13,
            fontWeight:750,background:id===camera?"white":"transparent",color:id===camera?"#10141a":"white"}}>
          {label}
        </button>)}
        {onRealtime && <button type="button" onClick={onRealtime} style={{fontSize:13,fontWeight:700,
          color:"#ffe4a3",padding:"7px 10px"}}>{en?"Real time":"Tiempo real"}</button>}
      </div>}
      <Credit style={{pointerEvents:"auto",background:"#10141a8a",padding:"2px 6px",borderRadius:5}}/>
    </div>}
  </>;
}
