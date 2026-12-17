import * as THREE from "three";
import { audience } from "../standModel.js";
import { faces, randomFrom } from "./kit.js";

// El perfil de la letra se muestrea en los centros de las butacas. El
// contorno redondeado y los trazos diagonales respetan los pasillos.
function glyph(ch,x,y) {
  const horizontal=y<.14 || y>.86, upright=x<.18 || x>.82;
  const round=((Math.abs(x-.5)/.5)**2.6+(Math.abs(y-.5)/.5)**2.6);
  const bowl=round<=1.05 && round>.37;
  const bar=Math.abs(y-.5)<.065;
  switch(ch){
    case "C":return bowl && (x<.58 || y<.27 || y>.73);
    case "O":return bowl;
    case "D":return x<.18 || (x<.54 ? horizontal:bowl);
    case "U":return y<.6 ? upright:bowl;
    case "I":return Math.abs(x-.5)<.114 || horizontal && Math.abs(x-.5)<.30;
    case "T":return y<.14 || Math.abs(x-.5)<.108;
    case "E":return horizontal || x<.18 || bar && x<.85;
    case "J":return y>.61 ? bowl : x>.82 || y<.14 && x>.33;
    case "Z":return horizontal || Math.abs(x+y-1)<.124;
    case "R":return x<.18 || y>.45 && Math.abs(x-y)<.135 ||
      y<.56 && (x<.66 ? y<.14 || y>.41 : Math.abs(Math.hypot((x-.65)*.78,y-.269)-.20)<.083);
    default:return false;
  }
}
const white=0xefe9d7, blue=0x1862a9, red=0xcd3541, steel=0x82919d;
const concrete=0xa7a7a4, rail=0x566578, trim=0x224779;
const criville=["C","I","RC","U","I","T","O","DE","J","ER","E","Z"];

function seatInk(block,col,row,n) {
  const name=criville[block];
  if(row>=17)return block===6 || block===5 && col>=n-10 || block===7 && col<6 ? red:white;
  const small=name==="DE", height=small?9:14;
  if(row<1 || row>height)return white;
  const y=(height-row+.5)/height;
  const x=col+.5-(n-16*name.length)/2;
  const ch=name[Math.floor(x/16)],u=(x%16-1)/14;
  return u>=0 && u<=1 && glyph(ch,u,y) ? blue : white;
}

const meta={origin:[1178.15,5.08,845.18],yaw:Math.atan2(.933,.36),width:162,back:15};
const curva11={origin:[897.4,1.32,729.7],yaw:Math.atan2(18,150),width:151.6,back:26};

// La reserva de suelo se mide en los mismos ejes que los peldaños. Incluye
// el palco y la circulación posterior, además de la fachada a pie de pista.
export function underTerrace(x,z,radius){
  for(const {origin,yaw,width,back} of [meta,curva11]){
    const a=x-origin[0], b=z-origin[2], c=Math.cos(yaw), s=Math.sin(yaw);
    const u=a*c+b*s,v=-a*s+b*c;
    if(Math.abs(u)<=width*.5+radius+2 && v<radius+2.2 && v>-back-radius-2)return true;
  }
  return false;
}

// Ejes locales de cara a la grada. X hacia la derecha del espectador,
// Z hacia la pista. Medidas estimadas en la ortofoto y la vuelta a bordo.
export function seatPlan(main) {
  const count=main ? Array(11).fill(26) : criville.map(s=>s.length===1 ? 18:34);
  const width=(main?meta:curva11).width, aisle=main?1.35:1.26;
  const pitch=(width-aisle*count.length)/count.reduce((sum,n)=>sum+n,0);
  const levels=main?11:26, depth=main?.81:.815, rise=main?.437:.407;
  const gap=r=>!main && r>=17?1.34:0;
  let x=-width/2;
  const bays=count.map((n,k)=>{
    const start=x+aisle*.5;
    x+=n*pitch+aisle;
    return {start,n,end:start+n*pitch,ink:(col,r)=>main
      ? (k%2?0xeff1ed:0x5074ab) : seatInk(k,col,r,n)};
  });
  return {bays,width,aisle,pitch,levels,depth,rise,gap};
}

// Asiento moldeado con respaldo cóncavo, labio frontal y sombra en la unión.
// Todos los sectores comparten geometría, sin un objeto separado por persona.
function shell() {
  const positions=[],indices=[],colors=[];
  const profile=[[.22,.34,.45,.54],[.22,.405,.46,1],[.02,.37,.45,.71],
    [-.14,.42,.46,.54],[-.215,.71,.455,.96],[-.22,.765,.387,1.14]];
  for(const [z,y,w,ao] of profile){
    for(let i=-1;i<=1;i++){
      const n=positions.length/3;
      positions.push(i*w/2,y+Math.abs(i)*.012,z+Math.abs(i)*.029);
      colors.push(ao,ao,ao);
      if(n>=3 && i>-1)indices.push(n-4,n-3,n-1,n-1,n-3,n);
    }
  }
  // Pie de la carcasa anclado al peldaño y canto de sombra bajo el asiento.
  for(const [w,z,b,h,light] of [[.107,-.027,0,.37,.14],[.19,-.026,0,.057,.12],[.36,.18,.313,.349,.26]]){
    const i=positions.length/3;
    positions.push(-w/2,b,z,w/2,b,z,w/2,h,z,-w/2,h,z);
    for(let k=0;k<12;k++)colors.push(light);
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

function grandstand(scene,kit,main,geometry,mat,windows) {
  const {bays,width:w,aisle,pitch,levels,depth,rise,gap}=seatPlan(main);
  const site=main?meta:curva11;
  const frame=kit.frame(site.origin,site.yaw);
  const {box,bar,at}=frame;
  const random=randomFrom(main?2457:3456);
  const center=at(0,0,0), right=at(1,0,0);
  const yaw=Math.atan2(right[2]-center[2],right[0]-center[0]);
  const fans=faces(), tint=new THREE.Color(), obj=new THREE.Object3D();
  const back=levels*depth+gap(levels), h=levels*rise;
  const sub=main?5.8:5.25;
  const label=main?"Tribuna de meta":"Álex Crivillé";
  const mesh=new THREE.InstancedMesh(geometry,mat,levels*bays.reduce((s,b)=>s+b.n,0));
  mesh.name="Butacas · "+label;
  mesh.receiveShadow=true;
  let index=0;
  for(let r=0;r<levels;r++){
    const v=-depth*r-gap(r), y=r*rise;
    // Forjados horizontales y contrahuellas, con pasillo central en Crivillé.
    box(0,y-.146,v-depth*.5,w,.29,depth+.025,main?0x93969b:0xc2bbb0,false);
    box(0,y+rise*.5-.09,v-depth,w,rise+.2,.109,0x646976,false);
    box(0,y+.004,v-depth*.69,w,.01,depth*.62,0x67696b,false);
    if(!main && r===17)box(0,y-.13,v+.67,w,.26,1.36,concrete,false);
    for(const [k,b] of bays.entries()){
      const z=v-depth*.58;
      for(let j=0;j<b.n;j++){
        const x=b.start+(j+.5)*pitch;
        obj.position.set(...at(x,y,z));obj.rotation.y=-yaw;
        obj.updateMatrix();
        mesh.setMatrixAt(index,obj.matrix);
        mesh.setColorAt(index++,tint.set(b.ink(j,r)).multiplyScalar(.89+.19*random()));
      }
      const u=b.start-aisle*.5;
      box(u,y+rise/4,v-depth*.74,aisle*.96,rise*.5,depth*.5,concrete,false);
      if(r%4===0){
        box(u,y+.45,v-.27,.044,.98,.054,rail,false);
      }
      const a=b.start,bx=b.end,t=(r*3+k*7)%8/8,s=random();
      const f=(xx,dy,dz)=>at(xx,y+dy,z+.145+dz);
      fans.quad(f(a,.07,.095),f(bx,.07,.095),f(bx,1.37,0),f(a,1.37,0),0xffffff,
        [s,t,s+b.n/32,t,s+b.n/32,t+.125,s,t+.125]);
    }
  }
  mesh.computeBoundingBox();
  mesh.userData.sector={box:mesh.boundingBox,range:780};
  scene.add(mesh);
  // Los espectadores se pueden retirar sin quitar un solo asiento del mosaico.
  if(typeof document!=="undefined"){
    const spectators=fans.finish(scene,audience({type:"talud",occupancy:main?78:35}),"Público · "+label,false,false);
    spectators.userData.spectators=true;
  }

  box(0,-.23,-.27,w,.49,1.8,main?trim:0x697885);
  box(0,-.46,-back*.54,w,.34,back-.28,0x6a7074);
  box(0,-sub/2,-back+.2,w,sub,.35,0x626870);
  box(0,h-.19,-back-.63,w,.41,1.42,concrete);
  for(const y of [.48,1])box(0,y,.27,w,.052,.045,rail,false);
  for(let x=-w/2;x<=w/2;x+=1.77)box(x,.5,.27,.055,1.05,.053,steel,false);
  for(const u of [...bays.map(b=>b.start-aisle*.5),w/2]){
    // Los extremos dejan visto el perfil de la escalera y el espacio bajo la losa.
    bar([u,-.46,-.25],[u,h-.47,-back],.52,concrete);
    for(const pos of [-.9,-back*.48,-back]){
      const high=-pos*h/back-.23;
      box(u,(high-sub)/2,pos,.49,sub+high,.59,0xaeaead);
    }
    const ramp=(a,b)=>bar([u,a*rise+.94,-a*depth-gap(a)],[u,b*rise+.94,-b*depth-gap(b)],.057,rail);
    if(main)ramp(0,levels);
    else {ramp(0,16);ramp(17,levels);}
  }

  if(main){
    // Frente con persianas bajo la grada. Arriba solo queda cubierto el palco.
    box(0,-sub/2,-1.02,w,sub,.43,0xc0c1bb);
    box(0,-4.16,-.71,w,1.04,.2,trim);
    for(let x=-w*.5;x<w*.5;x+=4.5){
      box(x,-2.36,-.66,.25,4.2,.36,0x90959b,false);
      for(let j=0;j<6;j++)box(x+2.25,-.9-j*.42,-.785,4.2,.026,.057,0x8c9295,false);
    }
    box(0,h/2,-back-2.03,w,h+.65,4.1,0xbebfb9);
    box(0,h+1.89,-back-2.5,w,3.8,4.9,0xeff0e9);
    box(0,h+2.28,-back+.04,w-.28,2.52,.25,0x193046);
    box(0,h+3.99,-back-1.81,w+.5,.39,6.6,0xe5e6de);
    box(0,h+3.7,-back+1.37,w+.4,.25,.25,trim);
    box(0,h+3.56,-back+.77,w,.12,1.3,0x4c5861);
    for(let i=0;i<99;i++){
      const x=-w/2+(i+.5)*w/99;
      const half=w/198-.058;
      const panel=(u,y)=>at(x+u,h+y,-back+.229);
      windows.pane(panel(-half,1.35),panel(half,1.35),panel(half,3.16),panel(-half,3.16));
      box(x,h+2.42,-back+.18,w/99-.075,2.19,.06,[0x2a455f,0x33536c,0x345368,0x20394f][Math.floor(random()*4)],false);
      box(x,h+3.31,-back+.24,w/99-.075,.32,.058,0x16283b,false);
      if(i%9===0)box(x,h+1.4,-back+.29,.93,2.8,.12,0x1b2c3b,false);
    }
    for(const b of bays){
      box(b.start-.6,h+1.91,-back+.38,.38,3.93,.72,0x274670);
      for(let j=0;j<3;j++)box(b.start+2+j*4.4,h+1.92,-back+.26,.068,3.84,.1,trim,false);
    }
    for(const side of [-1,1]){
      box(side*w*.5,h+1.93,-back-2.07,.27,4.02,5.84,0xe6e5df);
      bar([side*w*.5,-.35,0],[side*w*.5,h-.43,-back],.64,0xd7d5ca);
    }
  } else {
    // Grada descubierta, con huecos bajo las filas y vallas al fondo.
    box(0,h+.98,-back-1.13,w,.06,.085,rail,false);
    for(let x=-w/2;x<=w/2;x+=2.32)box(x,h+.5,-back-1.13,.052,1,.05,rail,false);
    for(const x of [-66,-23,24,67]){
      box(x,7,-back-2.8,.23,23,.23,steel,false);
      box(x,18.55,-back-2.8,2.46,.18,.58,steel,false);
      for(const s of [-1,1])box(x+s*.88,18.76,-back-2.5,.9,.42,.34,white,false);
    }
    for(const x of [-66,-30,20,60]){
      bar([x,-4.6,-.91],[x+7,-.5,-.91],.32,concrete);
      bar([x,-3.6,-.91],[x+7,.5,-.91],.073,rail);
    }
  }
}

export function terraces(scene,kit,windows) {
  const seats=shell();
  const mat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  grandstand(scene,kit,true,seats,mat,windows);
  grandstand(scene,kit,false,seats,mat,windows);
}
