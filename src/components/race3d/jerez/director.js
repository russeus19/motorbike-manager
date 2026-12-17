import { trackLayout, placeRider } from "../../../utils/trackModel.js";
import { overview, setView } from "../camera.js";
import { LENGTH, wrap, ease, margin } from "./course.js";

// Puestos fijos: comienzo del plano, estación de cámara, posición lateral, altura.
// El operador sigue al piloto con la óptica, sin arrastrar la torre con la moto.
const cameras = [
  [0,57,11.8,4.4],[96,190,-10.65,3.8],[220,333,12,4.5],[365,424,13,2.3],
  [475,586,12,3.8],[629,692,-12,4.3],[755,854,-12,2.5],[900,978,-13,4.7],
  [1035,1175,12,2.3],[1210,1331,13,3.5],[1362,1436,13,4.8],[1500,1586,13,1.8],
  [1640,1802,-12,2.8],[1850,1983,12,3.1],[2040,2141,12,5.5],[2189,2237,12,3.8],
  [2290,2418,-12,4.6],[2464,2550,13,2.5],[2630,2724,-12,3.6],[2780,2855,-12,2.2],
  [2910,3024,13,3.5],[3055,3107,12,2.1],[3160,3228,9.7,5.1],[3310,3416,-12,3.2],
  [3470,3545,9.7,4.6],[3610,3725,12,3.1],[3780,3914,12,2.6],[3960,4066,-13,4.8],
  [4100,4150,-11,3.6],[4186,4283,11.5,2.3],[4330,4418,11,3.65],
];
function trackside(course, row, x,y,z, aspect) {
  const d=wrap(row.trackProgress)*LENGTH;
  const [,station,offset,height] = cameras.findLast(([start]) => d>=start);
  const [a,b,c]=course.world(station,offset,height);
  const yaw=Math.atan2(z-c,x-a), depth=Math.hypot(z-c,x-a);
  const distance=Math.hypot(depth,b-y);
  const h=(3.05 + distance*.066)/Math.min(1,aspect);
  return {x,y,z,yaw,pitch:Math.atan2(b-y,depth),distance,
    fov:Math.min(78,Math.max(3,360/Math.PI*Math.atan(h/(2*distance)))),zoom:3};
}

export function ridingPose(course,row,mode,aspect,event) {
  const f=row.trackProgress, scale=course.metersPerUnit;
  const x=row.x*scale, z=row.y*scale, y=course.height(f);
  const incline=course.grade(f), tilt=course.lean(row);
  const crop=Math.max(.24,Math.min(aspect,1));
  if(event){
    const {bike,body,site,age}=event;
    const elevation=course.ground(bike.x,bike.z);
    const dist=Math.hypot(body.x-bike.x,body.z-bike.z);
    return {x:(bike.x+body.x)/2, z:(bike.z+body.z)/2,
      y:elevation+.57+(site.high ? .72*Math.sin(Math.PI*ease(age/1.49)):0),
      yaw:site.yaw+site.sign*.52*ease(age/1.12),pitch:.41,distance:Math.max(9,(dist+4.8)/(.8*crop)),fov:51,zoom:3};
  }
  if(mode==="tv" && !row.pitBlend) return trackside(course,row,x,y+.79,z,aspect);
  if(mode==="onboard"){
    // Cámara de carenado. Se sitúa por delante de la cúpula y conserva
    // el relieve y parte de la inclinación, con la mirada hacia la salida.
    const yaw=course.heading(row,3.1);
    const lateral=.79*Math.sin(tilt), pitch=.084-incline;
    const lift=1.09-.59*(1-Math.cos(tilt));
    const arm=2.19;
    return {x:x+arm*Math.cos(yaw)-lateral*Math.sin(yaw),
      z:z+arm*Math.sin(yaw)+lateral*Math.cos(yaw),
      y:y+lift+1.19*incline-Math.sin(pitch),
      yaw,pitch,roll:-tilt*.79,distance:1,fov:65+12*(1-crop),zoom:4};
  }
  const tactical=mode==="tactical";
  const yaw=course.heading(row,tactical ? 9 : 4.8);
  const lead=tactical?3.2:1.39;
  // En vertical ampliamos el ángulo sin elevar la cámara contra los pórticos.
  const tacticalFov=2*Math.atan(Math.tan(51*Math.PI/360)*Math.max(1,5.8/(11*crop)))*180/Math.PI;
  return {x:x+Math.cos(yaw)*lead,z:z+Math.sin(yaw)*lead,y:y+(tactical ? .55:.81)+lead*incline,
    yaw,pitch:(tactical ? .41:.14)-incline,roll:tactical?0:-tilt*.075,
    distance:tactical?11:5.53+1.05*(1/crop-1),
    fov:tactical?tacticalFov:54+10*(1-crop),zoom:3};
}

// Órbita alrededor del centro de la moto. El punto de mira baja y se desplaza
// hacia el interior al tumbar. La cámara no gira con el balanceo del chasis.
export function closeUp(course,row,aspect,{angle=142,lift=.18,distance=3.45,fov=31}={},usableH=1) {
  const scale=course.metersPerUnit, f=row.trackProgress;
  const heading=course.heading(row), tilt=course.lean(row);
  const shift=.639*Math.sin(tilt), pitch=lift;
  const center=.71-.43*(1-Math.cos(tilt));
  // En vertical, abrir la óptica sin retrasar la cámara hasta detrás del
  // muro de boxes. Compensar también el espacio que ocupan los mandos.
  const room=margin(f*LENGTH,-1)+(row.lateralM||0)+shift-.4;
  const radius=row.pitBlend ? distance : Math.min(distance,Math.max(2.24,room));
  // De frente la rueda más próxima al objetivo ocupa algo más de altura.
  const pad=usableH<1 ? 1+.115*Math.abs(Math.cos(angle*Math.PI/180)) : 1;
  const fit=Math.max(pad/usableH,1.39/aspect)*distance/radius;
  const lens=fit<=1 ? fov : 360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*fit);
  return {x:row.x*scale-shift*Math.sin(heading),z:row.y*scale+shift*Math.cos(heading),
    y:course.height(f)+center,yaw:heading+angle*Math.PI/180,
    pitch,distance:radius,fov:lens,zoom:4};
}

export function createJerezDirector(course,track,camera) {
  let key,layout,general;
  const pit=course.lane;
  return (props,size,now,event)=>{
    const {rows,focusId,insets,fill,mode}=props;
    const next=[size.w,size.h,fill,insets?.left,insets?.right,insets?.bottom,insets?.top].join("/");
    if(next!==key){
      layout=trackLayout(track,size,fill,insets);
      general=overview(course,layout,size.h,pit);
      general.y=4;
      general.distance*=1.04;
      key=next;
    }
    const focus=focusId!=null && rows.find(r=>r.id===focusId);
    const placed=focus && placeRider(course,focus,pit);
    const aspect=layout.freeW/size.h;
    const pose=props.shotPose || (!placed ? general : mode==="detail" && !event
      ? closeUp(course,placed,aspect,props.orbit,layout.freeH/size.h) : ridingPose(course,placed,mode,aspect,event));
    setView(camera,pose,size,layout);
    if(pose.roll){
      camera.rotateZ(pose.roll);
      camera.updateMatrixWorld();
    }
    return {pose,pit,layout};
  };
}
