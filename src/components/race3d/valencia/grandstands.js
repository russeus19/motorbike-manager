import * as THREE from "three";
import { seatBlocks } from "../common/seating.js";
import { faces, paintTexture } from "../jerez/kit.js";
import { local } from "./axis.js";
import { banners } from "./crowd.js";

const plans=[
  ["Morada Boxes",1,8, [69,23.91],[316,23.91],16,8.48,0x735389],
  ["Naranja",9,13,[383,35],[599,35],18,2.4,0xe47529],
  ["Amarilla",14,21,[607,38],[626,-177],27,1.58,0xeabf29],
  ["Amarilla",22,26,[626,-177],[633,-303],27,1.58,0xeabf29],
  ["Amarilla",27,30,[633,-303],[639,-415],27,1.58,0xeabf29],
  ["Azul",31,36,[632,-431],[370,-433],27,1.69,0x357cb1],
  ["Verde",37,39,[370,-433],[193,-423],27,1.69,0x438554],
  ["Verde",40,42,[193,-423],[-24,-414],27,1.69,0x438554],
  ["Roja",43,44,[-24,-414],[-153,-348],29,1.69,0xc5332f],
  ["Roja",45,46,[-153,-348],[-272,-299],29,1.69,0xc5332f],
  ["Roja",47,48,[-272,-299],[-375,-225],29,1.69,0xc5332f],
  ["Blanca",49,49,[-375,-225],[-438,-158],25,1.69,0xe3e2d9],
  ["Blanca",50,50,[-438,-158],[-475,-81],25,1.69,0xe3e2d9],
  ["Blanca",51,51,[-475,-81],[-485,-28],25,1.69,0xe3e2d9],
];
// Primero y último de los accesos del plano del GP. Al recorrer el anillo
// el talud gira y se eleva. Se toma una rasante propia por bloque de grada.
export const STANDS=plans.flatMap(([label,first,last,p,q,rows,h,accent])=>{
  const n=last-first+1;
  const dx=(q[0]-p[0])/n,dz=(q[1]-p[1])/n,yaw=Math.atan2(-dz,-dx);
  return Array.from({length:n},(_,i)=>({
    label,index:i+first,rows,h,accent,yaw,w:Math.hypot(dx,dz)-.19,
    x:p[0]+(i+.5)*dx,z:p[1]+(i+.5)*dz,
  }));
});
// El modelo digital incluye los taludes y parte de las estructuras.
// Filtrar esas elevaciones antes de apoyar la losa de la grada para que
// una escalera no produzca un salto de seis metros entre dos sectores.
function platform(s,heightAt){
  const level=t=>heightAt(...local(t.x,t.z));
  const neighbors=STANDS.slice(Math.max(s.index-3,8),s.index+2);
  let y=0,total=0;
  for(const item of neighbors){
    const w=3-Math.abs(item.index-s.index);
    y+=level(item)*w;
    total+=w;
  }
  const center=level(s);
  return Math.max(center-1.11,y/total);
}
function connect(stairs,a,b){
  // Unir los cambios de dirección con peldaños radiales y un peto
  // lateral. El paseo de distribución se mantiene a la altura de la fila 11.
  if(!a || a.index===13 || a.index===30)return;
  const n=Math.max(a.rows,b.rows);
  const a0=a.point(0),b0=b.point(0);
  const at=(s,t)=>s.point(s.rows*t/n);
  const p=at(a,n),q=at(b,n);
  if(Math.hypot(p[0]-q[0],p[2]-q[2])<.17)return;
  if((p[0]-q[0])*(a0[0]-b0[0])+(p[2]-q[2])*(a0[2]-b0[2])<0)return;
  const lower=(pt,offset)=>[pt[0],pt[1]-offset,pt[2]];
  const base=(pt,y)=>[pt[0],y,pt[2]];
  for(let k=0;k<n;k++){
    const u=at(a,k),v=at(b,k),r=at(a,k+1),s=at(b,k+1);
    const U=base(r,u[1]),V=base(s,v[1]);
    stairs.quad(u,v,V,U,[0xbebaae,0xbebaae,0x939187,0x939187]);
    stairs.quad(U,V,s,r,0x89857e);
  }
  stairs.quad(p,q,lower(q,19),lower(p,19),0x928e84);
}

function numbers(scene){
  const front=faces();
  const map=paintTexture(1024,1024,c=>{
    STANDS.forEach(({accent,index})=>{
      const x=(index-1)%8*128,y=Math.floor((index-1)/8)*128;
      c.fillStyle="#"+accent.toString(16).padStart(6,"0");c.fillRect(x,y,128,128);
      c.fillStyle=index>48 || (index>=9 && index<=30)?"#102138":"#ffffff";
      c.font="900 81px Arial";c.textAlign="center";c.textBaseline="middle";
      c.fillText(String(index).padStart(2,"0"),x+64,y+69,122);
    });
  });
  const add=({at},x,y,z,i)=>{
    const u=((i-1)%8)/8,v=(7-Math.floor((i-1)/8))/8;
    front.quad(at(x-.55,y,z),at(x+.55,y,z),at(x+.55,y+1,z),at(x-.55,y+1,z),0xffffff,
      [u,v,u+.125,v,u+.125,v+.125,u,v+.125]);
  };
  return {add,finish:()=>front.finish(scene,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,map}),"Accesos 01–51")};
}

export function terraces(scene,course,kit,heightAt,moisture,reduced=false){
  const signs=numbers(scene),seating=seatBlocks(scene,moisture,reduced,banners(scene,moisture));
  const {stairs}=seating;
  let last;
  for(const s of STANDS){
    const {w,index,accent,h,yaw}=s,roof=index<9;
    const rise=roof?.356:.389,run=roof?.747:.737;
    const step=s.rows*rise,depth=s.rows*run+(roof?0:1.55);
    const [X,Z]=local(s.x,s.z);
    const level=roof?course.world(s.x)[1]:platform(s,heightAt);
    const frame=kit.frame([X,level+h,Z],yaw),{at,box,bar}=frame;
    const hot=(index>=17 && index<=21) || (index>=45 && index<49);
    const {spans,pitch,walk}=seating.block(frame,s,{rise,run,roof,step,depth,hot});
    // Núcleo del acceso y escaleras. El lateral visto desde TV lleva
    // costillas en los extremos y huecos entre los soportes del fondo.
    if(!roof){
      box(0,-h*.5-3.74,-3.78,w+.03,h+7.13,8.29,0xada99d);
      box(0,step*.5-h*.5-3.66,-depth+.37,w,h+step+6.74,.78,0x979487);
      const side=end=>({index,rows:s.rows,point:i=>at(end*w*.5,i*rise-.064,-i*run-walk(i))});
      for(const end of [-1,1]){
        const x=end*w*.5;
        stairs.quad(at(x,-8,-depth),at(x,-8,0),at(x,-.25,0),at(x,step-.25,-depth),0x77756b);
      }
      connect(stairs,last,side(1));
      last=side(-1);
      for(let j=0;j<=spans*2;j++){
        const x=-w*.5+j*pitch*.5;
        bar([x,-.53,.21],[x,step-.57,-depth],.72,0xaaa79e,j%2===0);
        box(x,step*.22-h*.5-2,-depth*.64,.5,h+step*.67+3.79,1.18,0x948f82,false);
      }
    }
    const dy=step+.52;
    box(0,dy,-depth-.47,4.16,2.4,3.41,0x89887f);
    box(0,dy,-depth+1.28,2.61,1.98,.11,0x272b2f,false);
    box(0,dy+1.38,-depth-.47,4.87,.32,4.07,accent);
    box(-1.81,dy,-depth+1.29,1.19,1.14,.19,accent,false);
    signs.add(frame,-1.81,dy-.49,-depth+1.41,index);
  }
  seating.finish("Público de Cheste");
  signs.finish();
}
