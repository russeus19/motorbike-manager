import { mountRecorder } from "./exporter.jsx";
import Jerez3D from "../../src/components/race3d/jerez/Jerez3D.jsx";
import { field, LAP, model, previewAt, track } from "../../src/components/race3d/jerez/demo.js";
import { createCourse, sectionAt, wrap } from "../../src/components/race3d/jerez/course.js";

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

mountRecorder({venue:"Jerez",Scene:Jerez3D,track,model,width,height,fps,LAP,duration,detailDuration,viewAt,overlay});
