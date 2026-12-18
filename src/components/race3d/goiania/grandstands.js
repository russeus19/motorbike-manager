import * as THREE from "three";
import { audience } from "../standModel.js";
import { shell } from "../common/seat.js";
import { faces, randomFrom } from "../jerez/kit.js";
import { boardCopy } from "./graphics.js";
import { local } from "./axis.js";

const zinc=0x9ca6ad,steel=0x505c67,white=0xecefe9,shade=0x232e39,blue=0x2766ac;
const concrete=0x939597;

// Cuatro soluciones distintas de grada. El edificio verde es independiente
// de la zona azul descubierta y del club temporal que bordea la última curva.
export const STANDS=[
  {label:"A · Salida de la 14",xy:[-347,-48],angle:-4,h:5.7,w:84,bays:6,rows:18,club:true},
  {label:"A · Grid Club",xy:[-169,-40],angle:2.1,h:5.4,w:249,bays:17,rows:19,club:true},
  {label:"Tribuna histórica",xy:[66,-48],angle:0,h:4.7,w:99,bays:7,rows:10,permanent:true},
  ...[0,1,2,3].map(i=>({label:"Reta · "+(i+1),xy:[245+103*i,-31.6],angle:0,
    h:1.55,w:102.3,bays:7,rows:26,open:true})),
  {label:"B · Frenada",xy:[813,38],angle:81,h:3.3,w:102,bays:7,rows:21},
  {label:"B · Curva 1",xy:[801,160],angle:106,h:3.62,w:110,bays:8,rows:22},
  {label:"B · Curva 2",xy:[743,263],angle:133,h:3.77,w:74,bays:5,rows:17},
];

function seating(scene,frame,s,seat,material,crowd){
  const {at,box,bar}=frame;
  const {w,bays,rows,open,club,permanent}=s;
  const rise=open?.362:club?.402:.398,run=permanent?.84:.742;
  const span=w/bays,aisle=1.27,cols=Math.floor((span-aisle)/.504);
  const pitch=(span-aisle)/cols;
  const depth=rows*run,back=rows*rise,rand=randomFrom(bays*49+cols*19);
  const fans=faces(),color=new THREE.Color(),tmp=new THREE.Object3D();
  for(let r=0;r<rows;r++){
    const y=r*rise,z=-(r+.5)*run;
    const floor=open?0x5785ac:permanent?concrete:0x454954;
    box(0,y-.109,z,w,.223,run+.023,floor,false);
    box(0,y+rise*.5-.087,z-run*.5,w,rise+.039,.071,open?0x315f89:shade,false);
    if(r%5===0)box(0,y-.42,z,w,.18,.16,steel,false);
  }
  for(let k=0;k<bays;k++){
    const a=-w/2+k*span+aisle*.5,b=a+cols*pitch;
    const mesh=new THREE.InstancedMesh(seat,material,rows*cols);
    mesh.name="Butacas · "+s.label;mesh.receiveShadow=true;
    for(let r=0;r<rows;r++){
      const y=r*rise,z=-(r+.51)*run;
      for(let j=0;j<cols;j++){
        const x=a+(j+.5)*pitch,id=r*cols+j;
        tmp.position.set(...at(x,y,z));tmp.rotation.y=-s.angle*Math.PI/180;
        tmp.updateMatrix();mesh.setMatrixAt(id,tmp.matrix);
        const deck=open?(r%9===1?0x357fc3:0x2975b6):permanent?0x286852:club?0x253447:blue;
        mesh.setColorAt(id,color.set(deck).multiplyScalar(.78+rand()*.31));
      }
      const xx=a-aisle*.5;
      box(xx,y+rise*.24,z-.17,aisle*.957,rise*.52,.378,open?0x9cb6c5:zinc,false);
      if(r%3===0)box(xx,y+.46,z,.054,1.05,.052,steel,false);
      const ix=(r*3+5*k)%8/8, tex=rand();
      const f=(x,dy,dz)=>at(x,y+dy,z+.145+dz);
      fans.quad(f(a,.095,.124),f(b,.095,.124),f(b,1.38,0),f(a,1.38,0),
        open?0xf9f3ed:r<4?0xb7bdca:0x929dae,[tex,ix,tex+cols/32,ix,tex+cols/32,ix+.125,tex,ix+.125]);
    }
    mesh.computeBoundingBox();mesh.userData.sector={box:mesh.boundingBox,range:open?156:129,closeOnly:true};
    scene.add(mesh);
    bar([a-aisle/2,.84,0],[a-aisle/2,back+.84,-depth],.055,zinc);
  }
  const spectators=fans.finish(scene,crowd,"Público · "+s.label,false,false);
  spectators.userData.spectators=true;
  const fascia=club?1.39:open?.36:.7;
  box(0,-.43,0,w,.78,1.12,open?0x486778:shade);
  box(0,-.1,.64,w+.12,fascia,.174,club?0x192331:steel,false);
  for(const z of [-depth,.48])box(0,1.09+(z<0?back:0),z,w,.071,.074,zinc,false);
  for(let i=0;i<Math.floor(w/2);i++)box(-w/2+2*i,.56,.52,.06,1.15,.06,zinc,false);
  for(const e of [-1,1])bar([e*w*.5,1.14,0],[e*w*.5,back+1.14,-depth],.077,zinc);
  return {depth,back,span};
}

function support({bar,box},s,{depth,back,span}){
  const {w,h,bays,club,open}=s,sub=club?4:3;
  const base=-h-4.5;
  for(let i=0;i<=bays*sub;i++){
    const a=-w*.5+i*span/sub;
    for(const f of [0,.5,1]){
      const z=-depth*f;
      bar([a,base,z],[a,back*f-.14,z],.129,steel);
      if(i===bays*sub)continue;
      if(f===.5 && i%3!==0)continue;
      const b=a+span/sub;
      for(let y=-h-1.6;y<back*f-.7;y+=3){
        const top=Math.min(y+3,back*f-.19);
        if(top-y<.39)continue;
        bar([a,y,z],[b,top,z],.067,zinc);
        if(club || !open)bar([b,y,z],[a,top,z],.06,steel);
      }
    }
    bar([a,-.34,.1],[a,back-.28,-depth-.16],.236,zinc,i%sub===0);
    if(i%sub===0){
      bar([a,base+1.3,-depth],[a,back*.55,-depth*.55],.129,steel);
      if(i<bays*sub && open){
        const u=a+span*.5;
        box(u,back-.13,-depth-1.2,span,.22,2.4,steel);
        box(u,back+1,-depth-2.27,span,.072,.077,zinc,false);
        for(const e of [-1,1]){
          const x=u+e*1.1;
          bar([x,back,-depth-2.1],[x,-h-1,-depth-16.5],.26,zinc,true);
          bar([x,back+1,-depth-2.1],[x,-h,-depth-16.5],.075,steel);
        }
        for(let j=0;j<25;j++)box(u,back-.13-(back+h+1)*j/25,-depth-2.1-14.4*j/25,2.2,.138,.62,steel,false);
      }
    }
  }
  for(let i=0;i<h+back;i+=2.53)box(0,i-h,-depth,w,.085,.081,steel,false);
}

// Lona de dos aguas, costuras tensadas entre pórticos y faldones blancos.
// La estructura del club incorpora paños alternos abiertos hacia la recta.
function marquee(scene,{at,box,bar},s,{depth,back},material){
  const tail=-depth-3.1,front=s.club?4:3.2;
  const w=s.w+2.2,bays=s.bays*2;
  const base=back+3.99;
  const roof=faces(),corners=faces();
  const profile=s.club?[0,.14,.5,.86,1]:[0,.5,1];
  const h=t=>base+(1-Math.abs(2*t-1))*(s.club?3.23:3.82)+
    (s.club?.49*Math.sin(Math.PI*t):0);
  const z=t=>tail+(front-tail)*t;
  const col=new THREE.Color(),rand=randomFrom(s.bays);
  const point=(x,t,dy=0)=>at(x,h(t)+dy,z(t));
  const edge=(x,t,dy=0)=>[x,h(t)+dy,z(t)];
  for(let i=0;i<=bays;i++){
    const a=-w*.5+i*w/bays,b=a+w/bays;
    for(let k=1;k<profile.length;k++){
      const p=profile[k-1],q=profile[k];
      if(i<bays){
        roof.quad(point(a,p),point(b,p),point(b,q),point(a,q),col.set(white).multiplyScalar(.905+.089*rand()));
        roof.quad(point(a,q,-.18),point(b,q,-.18),point(b,p,-.18),point(a,p,-.18),0x6a7280);
      }
      bar(edge(a,p,.02),edge(a,q,.02),.063,zinc);
      bar(edge(a,p,-.37),edge(a,q,-.37),.19,zinc);
      if(i===0 || i===bays)corners.quad(at(a,base-.12,z(p)),point(a,p),point(a,q),at(a,base-.12,z(q)),white);
    }
    for(const t of [0,1]){
      const v=z(t);
      bar([a,t?-.3:back-.7,v],[a,base+.028,v],s.club?.121:.145,zinc);
      if(!t || i%2===0)bar([a,base-1.84,v],[a,base-.34,t?front-2:tail+2],.109,zinc);
      if(i>=bays)continue;
      const closed=!t || (s.club && (i%4!==1));
      const l=closed?(t?3.67:5.11):.39;
      corners.quad(at(a,base-l,v),at(b,base-l,v),point(b,t),point(a,t),closed?0xe1e4e6:0xced5db);
      if(closed)bar([a,base-l,v],[b,base-l,v],.063,zinc);
    }
    if(i===0 || i===bays){
      const edgeY=s.club?back-4:back-2.7;
      corners.quad(at(a,edgeY,tail),at(a,edgeY,front),at(a,base,front),at(a,base,tail),s.club?white:shade);
      corners.quad(at(a,-.52,front),at(a,edgeY,tail),at(a,edgeY,front),at(a,-.52,front),shade);
    }
  }
  for(let j=0;j<=8;j++)box(0,h(j/8)-.28,z(j/8),w,.117,.127,shade,false);
  box(0,base-.31,front,w+.21,.21,.23,white,false);
  box(0,base-.13,tail,w,.19,.16,zinc,false);
  roof.finish(scene,material,"Cubierta · "+s.label,true,true).userData.panels=true;
  corners.finish(scene,material,"Faldones · "+s.label,false,true);
}

function historic({at,box,bar},{w,h},{depth,back},sign){
  const jade=0x096945;
  box(0,-h/2-1,-6,w,h+1.6,15,0xc0c3bd);
  box(0,-h-1,-6,w+1,2.1,16,steel);
  box(0,0,-6,w+2.03,.42,17.6,white);
  box(0,back*.5,-depth-2.37,w,back+1.2,4.59,white);
  box(0,-1.23,1.63,w,.48,.41,jade);
  box(0,-3.18,1.68,w,2.6,.33,shade);
  for(let i=0;i<18;i++){
    const u=-w*.5+(i+.5)*w/18;
    box(u,-2.36,1.87,.33,4.72,.52,white);
    box(u,-3.62,1.913,3.8,.74,.38,0x446255);
    box(u,2.36,-depth-5.22,.39,10,.37,steel);
  }
  const cap=back+3.46;
  box(0,cap,-4,w+2.9,.27,20.2,0xd7d3c7);
  for(const z of [-14,6])box(0,cap-.42,z,w+3,.99,.24,jade);
  for(let j=0;j<=14;j++){
    const u=(w+1.8)*(j/14-.5);
    bar([u,back,-depth],[u,cap,-depth],.237,zinc,true);
    bar([u,cap-1,-depth],[u,cap-.14,6],.182,steel);
    box(u,cap+.22,-3.97,.167,.18,20.27,steel,false);
    if(j%2===0)bar([u,-.28,1],[u,cap,1],.165,white);
  }
  for(const x of [-w*.5,w*.5]){
    box(x,1.4,-5.7,.57,h+10,15.2,0xa06a45);
    box(x,cap-.24,-4,.59,.63,20.35,0xb85237);
  }
  for(const e of [-1,1]){
    const a=at(-e*32,cap-.845,e<0?-14.14:6.14),b=at(e*32,cap-.845,e<0?-14.14:6.14);
    sign(a,b,.918,"Tribuna · Ayrton Senna",boardCopy("#096746","#fff","AUTÓDROMO INTERNACIONAL DE GOIÂNIA AYRTON SENNA"),4096,74);
  }
}

export function terraces(scene,course,kit,{sign}){
  const seat=shell();
  const cover=new THREE.MeshPhongMaterial({side:THREE.DoubleSide,vertexColors:true,
    specular:0x343b45,shininess:27});
  const material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const crowd=audience({type:"talud",occupancy:91});
  const club=audience({type:"talud",occupancy:78});
  for(const s of STANDS){
    const [x,z]=local(...s.xy);
    const frame=kit.frame([x,course.ground(x,z)+s.h,z],s.angle*Math.PI/180);
    const shape=seating(scene,frame,s,seat,material,s.open?crowd:club);
    if(s.permanent)historic(frame,s,shape,sign);
    else{
      support(frame,s,shape);
      if(!s.open)marquee(scene,frame,s,shape,cover);
    }
  }
}
