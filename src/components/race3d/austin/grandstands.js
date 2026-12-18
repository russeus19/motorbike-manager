import * as THREE from "three";
import { faces } from "../jerez/kit.js";
import { seatBlocks } from "../common/seating.js";
import { glazing } from "../common/photometry.js";
import { local, ORIGIN } from "./axis.js";
import { banners } from "../common/crowd.js";
import { austin, texas, standFlag } from "./graphics.js";

const zinc=0xb3b6b5,steel=0x5d686b,white=0xe6e5df;
const navy=0x203958,slate=0x48576a;
// Frente de cada grada, número de módulos y número de filas. El lado
// de la pista queda a la izquierda según se recorren los dos extremos.
const plans=[
  ["Turn 1",[151,25],[243,32],5,22,navy],
  ["Turn 1",[246,34],[327,72],4,27,navy],
  ["Esses",[279,-508],[291,-597],4,18,slate],
  ["Turn 10",[665,-1158],[676,-1269],4,17,slate],
  ["Turn 11",[675,-1425],[690,-1532],4,19,navy],
  ["Back straight",[58,-936],[-32,-850],5,21,slate],
  ["Turn 12",[-34,-849],[-178,-759],6,30,slate],
  ["Turn 15",[-214,-479],[-155,-453],3,28,navy],
  ["Turn 15",[-154,-453],[-42,-415],5,29,navy],
  ["Turn 19",[-291,-323],[-367,-308],3,17,slate],
  ["Turn 20",[-512,-156],[-546,-62],4,16,navy],
  ["Main Straight",[-410,33],[-330,32],3,14,navy],
];
export const STANDS=plans.flatMap(([label,p,q,count,rows,accent])=>{
  const dx=(q[0]-p[0])/count,dz=(q[1]-p[1])/count;
  return Array.from({length:count},(_,i)=>({label,rows,accent,
    yaw:Math.atan2(-dz,-dx),w:Math.hypot(dx,dz)-.28,x:p[0]+(i+.5)*dx,z:p[1]+(i+.5)*dz}));
});
function bleachers(kit,s,level,seating,index){
  const [X,Z]=local(s.x,s.z);
  const h=1.84,rise=.392,run=.705,step=s.rows*rise,depth=s.rows*run+1.55;
  const frame=kit.frame([X,level+h,Z],s.yaw),{box,bar}=frame;
  seating.block(frame,{...s,index},{rise,run,step,depth,roof:false,hot:s.label==="Turn 15"});
  const n=Math.ceil(s.w/4.83),dx=s.w/n;
  // Bastidores abiertos de la grada metálica. Los pies bajan hasta
  // atravesar la ladera, también en el escalonado de la primera curva.
  for(let i=0;i<=n;i++){
    const u=i*dx-s.w/2;
    bar([u,-.24,.27],[u,step-.25,-depth],.32,steel,i%2===0);
    for(const t of [.09,.52,.97]){
      const top=t*step-.61;
      box(u,(top-6)/2,-t*depth,.162,top+6,.16,zinc,false);
    }
    if(i===n)continue;
    bar([u,-2.61,-depth+.5],[u+dx,step-.52,-depth+.5],.121,steel);
    bar([u,step-.52,-depth+.5],[u+dx,-2.61,-depth+.5],.106,zinc);
  }
  for(const z of [-depth*.5,-depth])box(0,step*(-z/depth)-.75,z,s.w,.24,.21,steel,false);
  box(0,-.96,0,s.w,1.3,.28,0x353e49);
}
function mainStand(scene,course,kit,seating,glass,sign){
  const skin=faces(),canvas=0xf5f2e7;
  const start=-311,len=178,bays=14,pitch=len/bays;
  const [X,Z]=local(start,0);
  const frame=kit.frame([X,course.world(start)[1],Z],0),{box,bar,at}=frame;
  for(let j=0;j<7;j++){
    const w=2*pitch,u=(j+.5)*w;
    for(const [z,y,rows,rise] of [[22.2,1.28,13,.347],[32.6,10.42,16,.435]]){
      const tier=kit.frame(at(u,y,z),Math.PI);
      const s={yaw:Math.PI,w:w-.09,index:j+1,rows,accent:navy,label:"Grand Plaza"};
      seating.block(tier,s,{roof:true,rise,run:.771,step:rows*rise,depth:rows*.771,hot:false});
      box(u,y-.8,z+.87,w,1.08,2.4,0xa2a3a2);
    }
    box(u,2.83,39.86,w,8.24,21,0x9c9b95);
    box(u,6.41,40.5,w,1.22,18.86,0xedece4);
    box(u,7.99,43.6,w,2.94,15.92,0x3c4651);
    box(u,9.97,41.72,w,.66,21.32,white);
    box(u,10.37,31.27,w,.49,.179,0x2d3b49,false);
    box(u,14.18,49.29,w,10.1,5.08,0xbec5ce);
    for(let i=0;i<10;i++){
      const l=u-w/2+i*w/10,r=l+w/10;
      glass.pane(at(r,6.95,35.42),at(l,6.95,35.42),at(l,9.67,35.42),at(r,9.67,35.42));
      box(l,8.28,35.39,.074,2.77,.16,zinc,false);
    }
    for(const h of [6.94,7.44,7.99,10.83])box(u,h,31,w,.055,.059,zinc,false);
    if(j===0 || j===6){
      const edge=j===0?.73:len-.73;
      box(edge,10.28,42.85,2.04,21.53,21.14,white);
      box(edge,11.38,53.79,4.87,23.72,5.76,white);
      box(edge,12.36,31.84,.93,13.3,.24,navy,false);
    }
    sign(at(u+w*.5-.51,8.96,30.96),at(u-w*.5+.51,8.96,30.96),1.01,
      "Gran tribuna · COTA",austin,1024,64);
  }
  // Membrana tensada de doble curvatura. Cada nervio se adelanta en
  // punta y descarga en el mástil inclinado de la parte posterior.
  for(let i=0;i<bays;i++){
    const u=i*pitch;
    const P=(f,t)=>{
      const sag=Math.sin(Math.PI*f);
      return at(u+f*pitch,23.08-3.1*t-1.79*sag+1.18*t*t-.77*Math.sin(t*Math.PI),
        17.76+35.62*t+4.18*sag*(1-t));
    };
    for(let j=0;j<8;j++){
      const a=j/8,b=(j+1)/8;
      for(let k=0;k<6;k++){
        const l=k/6,r=(k+1)/6;
        skin.quad(P(a,l),P(b,l),P(b,r),P(a,r),[canvas,0xfffcf4,0xdedfdc,0xd7d8d7]);
      }
      kit.beam(P(a,0),P(b,0),.11,white);
    }
    box(u,10.35,48.88,.5,22.72,.47,white);
    bar([u,12.1,48.9],[u,22.93,17.92],.31,white,true);
    bar([u,17.23,48.85],[u,22.49,23.91],.165,steel);
    bar([u,20.87,53.28],[u,23,17.81],.21,white);
    bar([u,13,48.87],[u,21.26,53.43],.35,zinc);
    box(u+pitch*.5,19.74,35,pitch,.157,.18,steel,false);
    for(let j=1;j<=4;j++)box(u+j*pitch/5,19.56,35,1.26,.092,.408,0xdeddd5,false);
    if(i%3===0)sign(at(u+2.35,6.95,30.9),at(u+.24,6.95,30.9),1.39,"Bandera de Texas",texas,256,172);
  }
  const cover=skin.finish(scene,new THREE.MeshPhongMaterial({side:THREE.DoubleSide,
    vertexColors:true,shininess:17}),"Cubierta · Tribuna de Austin",true,true);
  cover.userData.panels=true;
}
export function terraces(scene,course,kit,signs,heightAt,textures,moisture,reduced){
  const seating=seatBlocks(scene,moisture,reduced,banners(scene,moisture,standFlag),8914);
  const glass=glazing(scene,textures,moisture,ORIGIN,"Palcos de tribuna principal");
  mainStand(scene,course,kit,seating,glass,signs.sign);
  for(const [i,s] of STANDS.entries()){
    const slope=s.label==="Turn 1";
    const level=heightAt(...local(s.x,s.z))+(slope?1.32:0);
    bleachers(kit,s,level,seating,i+1);
  }
  glass.finish();seating.finish("Público de Austin");
}
