import { mountRecorder } from "../jerez/exporter.jsx";
import Scene from "../../src/components/race3d/valencia/Valencia3D.jsx";
import { track, model, LAP } from "../../src/components/race3d/valencia/demo.js";
import { viewAt, course, labels, fps, duration, detailDuration, startDuration } from "./session.js";

const params=new URLSearchParams(location.search);
const uhd=params.has("uhd"),heritage=params.get("pianos")==="2015";
const width=uhd?3840:1920,height=width*9/16;
const position=(x,z)=>[(x-446)*.149,7+(z-461)*.149];
const map=new Path2D();
course.pts.forEach(([x,z],i)=>{
  const [px,py]=position(x*course.metersPerUnit,z*course.metersPerUnit);
  if(i)map.lineTo(px,py);
  else map.moveTo(px,py);
});
map.closePath();

function overlay(ctx,canvas,shot,solo){
  ctx.drawImage(canvas,0,0,width,height);
  ctx.save();ctx.scale(width/1280,height/720);
  const {state,title,time,mode,rain}=shot;
  const sky=ctx.createLinearGradient(0,0,0,720);
  sky.addColorStop(0,"#03172b98");
  sky.addColorStop(.196,"#03172b00");
  sky.addColorStop(.73,"#05112800");
  sky.addColorStop(1,"#040e20bb");
  ctx.fillStyle=sky;ctx.fillRect(0,0,1280,720);
  ctx.shadowColor="#020a1a66";ctx.shadowBlur=5;
  function text(s,x,y,size,display=false,color="#fff",weight="italic bold"){
    ctx.font=weight+" "+size+"px '"+(display?"MGP Display":"MGP Text")+"',Arial,sans-serif";
    ctx.fillStyle=color;ctx.fillText(s,x,y);
  }
  ctx.textAlign="left";
  ctx.save();ctx.translate(38,28);ctx.transform(1,0,-.34,1,0,0);
  ctx.fillStyle="#ff661d";ctx.fillRect(0,0,15,12);ctx.fillStyle="#fff";ctx.fillRect(17,0,5,12);ctx.restore();
  text("MOTORBIKE MANAGER",68,40,15);
  text("Valencia",32,87,42,true);
  text("ESP",47+ctx.measureText("Valencia").width,86,17);
  ctx.save();ctx.translate(1093,25);
  ctx.lineWidth=7.1;ctx.strokeStyle="#07172c";ctx.lineJoin="round";ctx.stroke(map);
  ctx.lineWidth=3.12;ctx.strokeStyle="#fff";ctx.stroke(map);
  const [x,,z]=course.world(state.d);
  ctx.beginPath();ctx.arc(...position(x,z),5.75,0,Math.PI*2);
  ctx.fillStyle="#ff6513";ctx.fill();ctx.strokeStyle="white";ctx.lineWidth=1.94;ctx.stroke();
  ctx.restore();
  const badge=labels[mode].toUpperCase()+(rain?"    /    LLUVIA":"");
  ctx.font="italic bold 15px 'MGP Text',Arial,sans-serif";
  const bw=ctx.measureText(badge).width+32;
  ctx.save();ctx.translate(41,591);ctx.transform(1,0,-.2,1,0,0);
  ctx.fillStyle="#ff9941";ctx.fillRect(0,0,bw,28);ctx.restore();
  text(badge,51,611,15,false,"#062538");
  text(title,30,665,38,true);
  ctx.textAlign="right";
  if(!shot.shotPose){
    text(String(state.speed),1177,663,56,true);
    text("km/h",1240,661,20);
    const lean=course.lean({status:"running",trackProgress:state.d/course.lengthM});
    if(solo){
      const stamp=Math.floor(time/60)+":"+String(Math.floor(time%60)).padStart(2,"0")+"."+String(Math.floor(time*100+.0002)%100).padStart(2,"0");
      text(stamp,1239,602,21);
      const deg=Math.round(Math.abs(lean)*180/Math.PI);
      text(deg+"°"+(deg>1?lean>0?" D":" I":""),1117,602,21);
    }
  }
  ctx.textAlign="center";
  text("Simulación 3D   ·   Datos estimados   ·   Obra derivada de PNOA 2024 y MDT05/25   ·   CC BY 4.0 scne.es",640,708,11.5,false,"#ffffffec","500");
  ctx.restore();
}
mountRecorder({venue:"Valencia",Scene,track,model,width,height,fps,LAP,duration,detailDuration,startDuration,viewAt,overlay,
  nativeSize:true,heritage,bitrate:uhd?72000000:29500000});
