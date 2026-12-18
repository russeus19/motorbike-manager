import { useState } from "react";
import { getLanguage } from "../../../i18n/index.js";
import { axis } from "./axis.js";
import Circuit3D from "../common/Circuit3D.jsx";
export { ANGLES } from "../common/Circuit3D.jsx";
import { createCourse } from "./course.js";
import { loadValencia } from "./textures.js";
import { addValencia } from "./venue.js";
import { createValenciaDirector } from "./director.js";

const venue = { loadTextures: loadValencia, createCourse, addTrack: addValencia, createDirector: createValenciaDirector };
export function Credit({style}) {
  return <span style={{font:"500 10px/1.25 system-ui",color:"#fff",textShadow:"0 1px 3px #000",...style}}>
    <a href="/credits/valencia.txt" target="_blank" rel="noreferrer">Obra derivada de PNOA 2024 y MDT05/25</a>
    {" · "}
    <a href="https://www.ign.es/web/ign/portal/politica-datos" target="_blank" rel="noreferrer">CC BY 4.0 scne.es</a>
  </span>;
}

const outline="M"+axis.filter((_,i)=>i%5===0).map(([x,z])=>Math.round(x)+","+Math.round(z)).join("L")+"Z";

function Loading(){
  return <div role="status" style={{position:"absolute",inset:0,display:"grid",placeContent:"center",justifyItems:"center",
    color:"#faf9f7",background:"radial-gradient(ellipse at 50% 50%,#1d2939,#0c1017 74%)",pointerEvents:"none"}}>
    <svg aria-hidden="true" viewBox="390 405 1120 510" style={{width:"min(224px,48vw,43vh)"}} fill="none" strokeWidth="23" strokeLinejoin="round">
      <path d={outline} stroke="#717e90"/>
      <path d={outline} stroke="#ff7628" strokeLinecap="round" pathLength="100" strokeDasharray="26 74">
        <animate attributeName="stroke-dashoffset" from="0" to="-100" dur="2.4s" repeatCount="indefinite"/>
      </path>
    </svg>
    <strong style={{font:"italic 800 17px/1.5 system-ui",letterSpacing:1}}>VALENCIA</strong>
    <span style={{fontSize:12,color:"#c4d2e0"}}>{getLanguage()==="en"?"Preparing the circuit…":"Preparando el circuito…"}</span>
  </div>;
}

export default function Valencia3D(props) {
  const [shown,setShown]=useState(null);
  const reduced=Boolean(props.lightweight);
  const waiting=props.frameTimeMs==null && shown!==reduced;
  function onFirstFrame(){
    if(waiting)setShown(reduced);
    props.onFirstFrame?.();
  }
  return <>
    <Circuit3D {...props} venue={venue} Credit={Credit} onFirstFrame={onFirstFrame}/>
    {waiting && <Loading/>}
  </>;
}
