import * as THREE from "three";
import { audience } from "../standModel.js";
import { faces, randomFrom } from "../jerez/kit.js";
import { shell } from "../common/seat.js";
import { LENGTH } from "./course.js";
import { sponsor, copyRepeated, boardCopy } from "./graphics.js";
import { local } from "./axis.js";

const blue=0x14345c,trim=0x2d537b,white=0xe0e5e6,zinc=0xb3bfc9,shadow=0x313e4e;
const light=0xcad3dc, dark=0x202c40;
const concrete=0x989d9e;

// La primera grada está encima del pit building. Las demás tienen una
// estructura independiente, sea permanente o desmontable.
export const STANDS=[
  {label:"Tribuna principal",xy:[211,-25.1],yaw:0,h:11.82,bays:12,cols:29,rows:30,main:true,brand:"pt"},
  {label:"Chang · C1",m:617,off:-25.9,h:2.85,bays:8,cols:25,rows:17,brand:"chang",blueRoof:true},
  // Los tres graderíos cubiertos de la frenada se alejan de la pista
  // a medida que se abre la escapatoria. Conservan pasos libres entre sí.
  ...[[-28.8,1075],[-30.4,1114],[-34.8,1153]].map(([off,m],i)=>({
    label:"Recta larga · C3 · "+(i+1),m,off,h:2.15,bays:2,cols:27,rows:11,brand:"sports",temporary:true,
  })),
  {label:"Horquilla · C3",m:1548,off:-31,h:3.1,bays:5,cols:24,rows:14,brand:"chang"},
  {label:"Curva 8",xy:[507,694],yaw:2.49,h:2.3,bays:8,cols:22,rows:12,brand:"motul"},
  {label:"Curva 9",xy:[310,779],yaw:Math.PI,h:2.15,bays:10,cols:28,rows:16,brand:"dhl"},
  {label:"Curva 10",xy:[220,603],yaw:-Math.PI*.5,h:1.75,bays:9,cols:24,rows:11,brand:"racing"},
  {label:"Curva 11",m:3833,off:-46,h:2.86,bays:9,cols:27,rows:17,brand:"petronas",blueRoof:true},
];
function locate(course,s){
  if(s.xy){
    const [x,z]=local(...s.xy);
    return [[x,(s.main?0:course.ground(x,z))+s.h,z],s.yaw];
  }
  const [x,,z]=course.world(s.m,s.off);
  return [[x,course.ground(x,z)+s.h,z],course.tangent(s.m/LENGTH)];
}

function seats(scene,kit,sign,crowd,course,seat,material,s){
  const [origin,yaw]=locate(course,s);
  const {at,box,bar}=kit.frame(origin,yaw);
  const {main,bays,cols,rows,brand,blueRoof}=s;
  const pitch=main?.548:.523,aisle=main?1.54:1.31;
  const span=pitch*cols+aisle, w=bays*span;
  const rise=main?.393:.414, run=main?.806:.766;
  const gap=r=>main && r>=15?1.66:0;
  const depth=rows*run+gap(rows),back=rows*rise;
  const slab=main||blueRoof;
  const color=new THREE.Color(),tmp=new THREE.Object3D(),rand=randomFrom(bays*49+cols*19);
  const fans=faces();
  for(let r=0;r<rows;r++){
    const y=r*rise,z=-r*run-gap(r);
    box(0,y-.126,z-.5*run,w,.27,run+.018,main?0x687686:concrete,false);
    box(0,y+.5*rise-.088,z-run,w,rise+.068,.084,slab?0x414f63:0x626e80,false);
    if(main && r===15)box(0,y-.13,z+.82,w,.26,1.73,shadow,false);
    if(r%5===0)box(0,y-.56,z-.32,w,.25,.26,steelColor(s),false);
  }
  for(let k=0;k<bays;k++){
    const a=-w/2+k*span+aisle/2,b=a+cols*pitch;
    const mesh=new THREE.InstancedMesh(seat,material,rows*cols);
    mesh.name="Butacas · "+s.label;
    mesh.receiveShadow=true;
    for(let r=0;r<rows;r++){
      const y=r*rise,z=-(r+.51)*run-gap(r);
      for(let j=0;j<cols;j++){
        const x=a+(j+.5)*pitch;
        const id=r*cols+j;
        tmp.position.set(...at(x,y,z));tmp.rotation.y=-yaw;
        tmp.updateMatrix();mesh.setMatrixAt(id,tmp.matrix);
        const deck=main?((r===14 || r===15 || (k+j)%36===1)?light:(k+r)%6?0x254577:0x345884)
          :brand==="motul"?0xa42c35:slab?trim:((j+2*k)%13<2?light:0x325785);
        mesh.setColorAt(id,color.set(deck).multiplyScalar(.77+rand()*.28));
      }
      const xx=a-aisle*.5;
      box(xx,y+rise*.23,z-.17,aisle*.937,rise*.52,.39,zinc,false);
      if(r%3===0)box(xx,y+.46,z,.054,1.05,.052,light,false);
      const ix=(r*3+5*k)%8/8, tex=rand();
      const f=(x,dy,dz)=>at(x,y+dy,z+.145+dz);
      fans.quad(f(a,.095,.124),f(b,.095,.124),f(b,1.38,0),f(a,1.38,0),main?(r<4?0xcbcdd3:r<12?0x9ca5b7:0x858fa6):0xc0c6d3,
        [tex,ix,tex+cols/32,ix,tex+cols/32,ix+.125,tex,ix+.125]);
    }
    mesh.computeBoundingBox();mesh.userData.sector={box:mesh.boundingBox,range:main?183:119,closeOnly:true};
    scene.add(mesh);
    bar([a-aisle/2,.84,0],[a-aisle/2,back+.84,-depth],.058,light);
    if(main){
      box(a-aisle*.54,6.51,-13.21,1.73,2.1,1.5,shadow,false);
      box(a-aisle*.54,7.58,-13.27,1.89,.14,1.64,zinc,false);
    }
  }
  const spectators=fans.finish(scene,crowd,"Público · "+s.label,false,false);
  spectators.userData.spectators=true;
  const fascia=main?1.22:s.temporary?.64:1.55;
  box(0,-.36,0,w+.63,.74,1.36,slab?trim:shadow);
  box(0,.35,.64,w+.36,fascia,.21,slab?blue:light,false);
  for(const z of [-depth,.48])box(0,1.13+(z<0?back:0),z,w,.074,.073,zinc,false);
  for(let i=0;i<Math.floor(w/2);i++)box(-w/2+2*i,.56,.52,.06,1.15,.06,zinc,false);
  const count=main?6:s.temporary?1:3;
  const title=main?boardCopy("#b9253a","#fff","PT GRAND PRIX OF THAILAND","italic 900"):sponsor[brand].draw;
  const repeat=main?2:Math.ceil(w/(count*fascia*6));
  for(let i=0;i<count;i++){
    const a=-w*.5+w*i/count,b=a+w/count;
    sign(at(a,.36-fascia*.5,.763),at(b,.36-fascia*.5,.763),fascia,
      "Frente · "+s.label,copyRepeated(title,repeat),2048,96);
  }

  // Los asientos descansan sobre cerchas. La cubierta grande asciende
  // hacia la pista y se suspende de mástiles inclinados por detrás.
  const metal=steelColor(s);
  for(let i=0;i<=bays;i++){
    const u=-w*.5+i*span;
    if(!main){
      for(const q of [0,.5,1]){
        const v=-q*depth;
        bar([u,-s.h-1.6,v],[u,back*q-.12,v],slab?.39:.18,metal,true);
      }
      bar([u,-.36,.1],[u,back-.28,-depth-.16],slab?.45:.31,metal,true);
      bar([u,-s.h-.62,-depth],[u,back*.55,-depth*.55],.13,zinc);
      if(i<bays){
        bar([u,-s.h,-depth],[u+span,back,-depth],.116,zinc);
        bar([u+span,-s.h,-depth],[u,back,-depth],.116,zinc);
      }
    }
    if(i===0 || i===bays){
      bar([u,1,0],[u,back+1,-depth],.084,zinc);
      bar([u,.5,.1],[u,back+.5,-depth],.07,zinc);
    }
  }
  if(main){
    // Forjado y pasillo técnico bajo la rampa de las butacas.
    const bottom=faces();
    bottom.quad(at(-w*.5,-.63,0),at(w*.5,-.63,0),at(w*.5,back-.54,-depth),at(-w*.5,back-.54,-depth),0x6a7281);
    bottom.finish(scene,new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true}),"Intradós de la tribuna",true,true);
    for(let i=0;i<=bays;i++){
      const u=-w*.5+i*span;
      bar([u,-.74,0],[u,back-.82,-depth],.52,light,true);
      box(u,back*.5-1.4,-depth-1,.61,back+2,.65,zinc);
      bar([u,-1,-depth],[u,back*.69,-depth*.77],.38,steelColor(s),true);
    }
  }
  const reach=main?11.8:blueRoof?3.6:2.12;
  const tail=depth+(main?6.3:2.3);
  const slope=main?.083:blueRoof?.128:s.temporary?.021:.049;
  const y=v=>back+(main?5.39:s.temporary?3.07:3.78)+slope*(v+depth);
  const roof=faces(),ridge=main?0x1e4270:blueRoof?0x233d57:0xd9e1e6;
  function sheet(a,b,h,col){
    roof.quad(at(a,y(reach)+h,reach),at(b,y(reach)+h,reach),
      at(b,y(-tail)+h,-tail),at(a,y(-tail)+h,-tail),col);
  }
  sheet(-w*.5-2,w*.5+2,-.214,main?0x212e41:s.temporary?0xb5b3a5:0x626e7d);
  const strips=bays*(main?12:5),spacing=(w+4)/strips;
  for(let i=0;i<strips;i++){
    const a=-(w+4)/2+i*spacing;
    sheet(a,a+spacing,.024,color.set(ridge).multiplyScalar(.917+.11*rand()));
    if(i%2===0)bar([a,y(reach)+.04,reach],[a,y(-tail)+.04,-tail],.057,slab?trim:zinc);
  }
  roof.finish(scene,new THREE.MeshPhongMaterial({side:THREE.DoubleSide,vertexColors:true,
    specular:0x343b45,shininess:27}),"Cubierta · "+s.label,true,true);
  box(0,y(reach)-.12,reach,w+4.1,.38,.16,slab?dark:zinc);
  box(0,y(-tail)-.16,-tail,w+4.1,.38,.16,slab?blue:zinc);
  for(let z=reach-.84;z>=-tail;z-=main?2.54:2.13)box(0,y(z)-.31,z,w+4,.146,.11,shadow,false);
  for(let i=0;i<=bays;i++){
    const u=-w/2+i*span;
    const mast=-depth-1.62;
    if(main){
      const high=y(mast)+6.71;
      bar([u,-8,-depth-6.1],[u,high,mast],.512,white,true);
      bar([u,back*.43,-tail-.3],[u,y(-tail),-tail],.48,light,true);
      for(const v of [-tail,-10,reach-4.4]){
        bar([u,high-.32,mast],[u,y(v)+.15,v],v===-tail?.26:.17,white,true);
      }
      bar([u,back+1.24,-depth-2.6],[u,y(-tail),-tail],.27,zinc,true);
      if(i===0 || i===bays){
        // El arriostramiento de los dos testeros deja libre la línea de visión.
        const side=i===0?-1:1;
        const edge=u+side*1.6;
        bar([edge,back-1.42,-depth-2.69],[edge,y(-tail)+5.16,-21.2],.54,white,true);
        bar([edge,y(-tail)+5.16,-21.2],[edge,y(reach)-.12,reach-4.1],.32,white,true);
        bar([edge,y(-tail)+5.16,-21.2],[edge,y(-tail)-.048,-tail],.38,white,true);
        bar([edge,y(-tail)+4.96,-21.2],[edge,back-1.74,-depth+6.6],.244,white);
        box(edge,back-1.75,-depth-1.08,.44,3.54,4.87,blue);
      }
      if(i<bays)bar([u,back+1,-depth-2.36],[u+span,back+4.47,-depth-2.36],.125,zinc);
    }else{
      bar([u,back,-depth],[u,y(-depth),-depth],.225,metal,true);
      bar([u,back+1.96,-depth],[u,y(-depth*.53)-.2,-depth*.53],.18,metal,true);
      if(!blueRoof)bar([u,-.7,.34],[u,y(.34),.34],.113,s.temporary?white:zinc);
      if(s.temporary && i<bays){
        for(const v of [.34,-depth])bar([u+span*.5,-.7,v],[u+span*.5,y(v),v],.124,white);
      }
    }
    const truss=main?1.32:.81,knots=main?18:8;
    bar([u,y(-tail)-truss,-tail],[u,y(reach)-.4,reach],main?.27:.16,metal,true);
    for(let k=0;k<knots;k++){
      const end=(reach+tail)/knots;
      const v=-tail+k*end;
      const hi=v=>y(v)-truss+(truss-.4)*(v+tail)/(reach+tail);
      bar([u,k%2?hi(v):y(v)-.24,v],[u,k%2?y(v+end)-.24:hi(v+end),v+end],.092,zinc);
    }
  }
}
function steelColor(s){return s.main?0x7d8c9d:s.blueRoof?0x536677:0x9ca8ad;}

export function terraces(scene,course,kit,{sign}){
  const seat=shell();
  const material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const crowd=audience({type:"talud",occupancy:84});
  const stands=audience({type:"talud",occupancy:63});
  for(const s of STANDS)seats(scene,kit,sign,s.main?crowd:stands,course,seat,material,s);
}
