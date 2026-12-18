import { boardCopy, copyRepeated, distanceCopy, sponsor } from "./graphics.js";
import { LENGTH, margin } from "./course.js";
import { randomFrom } from "../jerez/kit.js";
import { assistance } from "./assistance.js";
import { personnel } from "../jerez/crew.js";

const steel=0x5b6c7d, zinc=0xb6c1ca, black=0x142132, white=0xedece7;
// Sobre la recta hay dos pilares. Los demás paneles vuelan desde una
// celosía situada detrás de la defensa del lado opuesto a la trazada.
function arm(m,key,side,reach,copies){
  const support=side*(margin(m,side)+2.38),tip=-side*reach;
  return {m,key,left:Math.min(tip,support),right:Math.max(tip,support),support,copies};
}

export const GANTRIES=[
  {m:0,key:"circuit",left:-9.8,right:14.4,support:null,copies:1},
  arm(1434,"chang",1,10.45,3),
  arm(2065,"honda",-1,10.29,2),
  arm(2589,"michelin",-1,11.55,2),
  arm(3096,"leo",1,10.18,1),
  arm(3907,"petronas",1,11.17,2),
];

function cantilever({box,bar},support,w,h,top){
  // La carga del brazo se transmite a un cajón arriostrado. La pila
  // queda fuera del asfalto y el tablero termina libre, sin tirante.
  const s=Math.sign(support),root=support+s*.17;
  const foot=.96, depth=.87, parts=5;
  box(0,.15,root,2.38,1.14,2.56,0x999995);
  box(0,.79,root,2.11,.16,2.22,steel);
  const height=top-.88;
  for(const a of [-1,1]){
    for(const b of [-1,1]){
      box(a*depth,.87+height/2,root+b*foot,.201,height,.198,black);
      box(a*depth,.92,root+b*foot,.33,.32,.32,steel);
    }
    for(let i=0;i<parts;i++){
      const lo=.86+height*i/parts,hi=lo+height/parts;
      const d=(i%2?1:-1);
      bar([a*depth,lo,root-d*foot],[a*depth,hi,root+d*foot],.168,black);
      bar([-d*depth,lo,root+a*foot],[d*depth,hi,root+a*foot],.15,black);
      box(a*depth,hi,root,.17,.13,2.07,black);
      box(0,hi,root+a*foot,1.84,.13,.17,black);
    }
    // Cuerda inferior y cartela de unión con el brazo.
    bar([a*.75,h-1.6,support-s*.94],[a*.75,h+.05,support-s*2.99],.188,black);
    box(a*.76,h-.038,support-s*w*.5,.135,.158,w+.33,steel);
    box(a*.745,top-.025,support-s*w*.5,.137,.142,w+.32,steel);
  }
  for(let i=0;i<13;i++){
    const u=support-s*w*i/13,v=support-s*w*(i+1)/13;
    bar([.69,h-.043,u],[-.69,h-.043,v],.093,black);
    box(0,h-.039,u,1.55,.105,.12,black);
    box(0,top,u,1.63,.092,.11,steel,false);
  }
  const screen=support-s*(w-4.1);
  box(0,h-.31,screen,.275,.633,.227,steel);
  box(0,h-.777,screen,.5,1.13,1.43,black);
  box(-.27,h-.779,screen,.062,.98,1.28,0x152939,false);
}

function bridge(kit,sign,course,{m,key,left:a,right:b,support,copies}){
  const frame=kit.frame(course.world(m),course.tangent(m/LENGTH));
  const {at,box,bar}=frame, w=b-a, mid=(b+a)/2, h=m?5.96:6.25, height=m?2.54:3.34;
  const col=sponsor[key].color;
  if(support!=null)cantilever(frame,support,w,h,h+height);
  else for(const z of [a,b]){
    box(0,.27,z,1.66,1.7,1.21,steel);
    box(0,h/2,z,1.12,h+1,.89,black);
    for(const s of [-1,1])box(s*.53,h/2,z,.14,h,.67,0x243450);
  }
  box(0,h+height*.5,mid,1.36,height,w+1.23,col);
  box(0,h-.107,mid,1.12,.226,w+.34,black);
  box(0,h+height+.05,mid,1.51,.118,w+1.4,steel);
  const title=(m===0?1.95:height-.09);
  for(const side of [-1,1]){
    const L=side<0?a-.51:b+.51,R=side<0?b+.51:a-.51;
    const edge=side*.696,base=h+height-title-.04;
    sign(at(edge,base,L),at(edge,base,R),title,"Pórtico · "+key,
      copyRepeated(sponsor[key].draw,copies),2048,200);
    if(!m)sign(at(edge,h+.05,L),at(edge,h+.05,R),1.26,
      "Salida · PT",copyRepeated(sponsor.pt.draw,4),2048,96);
  }
  if(m)return;
  // Bloques del semáforo suspendidos, cableado y reloj de dirección de carrera.
  for(const z of [-5.62,-2.16,2.4,5.4])bar([0,h,z],[0,h-.76,z],.086,steel);
  box(-.01,h-1.02,-3.9,.55,.97,4.36,0x0d1523);
  sign(at(-.303,h-1.43,-5.89),at(-.303,h-1.43,-1.89),.81,"Reloj de salida",
    boardCopy("#0d1017","#f7a7aa","00:00","bold","","monospace"),384,80);
  box(0,h-.56,3.9,.65,.16,3.84,steel);
  for(let i=0;i<5;i++){
    const z=2.58+i*.675;
    box(0,h-1.03,z,.51,1.1,.588,0x101923);
    for(const delta of [-.24,.19]){
      box(-.313,h-1.04+delta,z,.21,.31,.304,0x250e18,false);
      box(-.46,h-.859+delta,z,.38,.043,.382,black,false);
    }
  }
}
function brakeBoards(kit,sign,course){
  for(const [end,side,marks] of [
    [236,-1,[200,150,100,50]],[1241,-1,[300,250,200,150,100,50]],
    [2136,1,[200,150,100,50]],[2480,1,[100,50]],
    [3165,-1,[150,100,50]],[3378,-1,[100,50]],[4224,-1,[200,150,100,50]],
  ])for(const mark of marks){
    const m=end-mark;
    const w=margin(m,side);
    // Antes de la 12 los paneles descansan en la franja de separación.
    // La entrada al ramal cruza entre los carteles de 150 y 100 metros.
    const pitMark=mark===100?9.46:10.37;
    const lateral=side*(end===4224?pitMark:m===136?24.36:Math.min(w-.49,w<16?10.3:16));
    const {at,box,bar}=kit.frame(course.world(m,lateral),course.tangent(m/LENGTH));
    const onWall=w<=16;
    const base=onWall?1.27:.11,tall=onWall?1.59:1.04;
    const width=onWall?.686:1.81;
    box(0,base+tall*.5,0,.136,tall,width,white,false);
    if(onWall)box(.13,base+.24,0,.087,1.72,.083,steel,false);
    else{
      // Trípodes plegables que se ven de espaldas desde la cámara de TV.
      for(const z of [-.67,.67]){
        box(.113,base+.43,z,.09,1.22,.094,zinc,false);
        box(.44,.031,z,.94,.085,.12,steel,false);
        bar([.13,.97,z],[.86,.074,z],.081,zinc);
      }
      box(.091,base+.49,0,.13,.087,1.74,steel,false);
    }
    const copy=onWall?distanceCopy(mark):boardCopy("#f6f7f4","#182333",String(mark),"900");
    sign(at(-.08,base,-width/2),at(-.08,base,width/2),tall,
      "Frenada · "+mark+(onWall?" m vertical":" m"),copy,onWall?128:256,onWall?320:152);
  }
}

function floodlight({box,bar},h,bank){
  const pitch=h*.68;
  box(0,.61,0,.684,2.02,.68,0x8c9393);
  box(0,pitch/2,0,.21,pitch,.21,0x90999f,false);
  box(0,(h+pitch)/2,0,.157,h-pitch,.155,0xaab3b7,false);
  const wide=bank?3.7:1.55;
  box(0,h,0,wide,.125,.23,steel,false);
  for(let i=0;i<(bank?5:2);i++){
    const x=(i-(bank?2:.5))*.76;
    box(x,h+.23,0,.62,.53,.44,0x4f5f69,false);
    box(x,h+.18,.244,.548,.374,.071,0xf5edda,false);
  }
  if(bank){
    bar([0,h-1.26,0],[-1.42,h,0],.09,steel);
    bar([0,h-1.26,0],[1.42,h,0],.09,steel);
  }
}
function booth({at,box,bar},crew,angle){
  for(const s of [-1,1]){
    for(const v of [-1.12,1.12])box(1.94*s,1.74,v,.101,3.8,.11,zinc);
    box(1.94*s,.46,0,.096,1.46,2.38,0x1e3d61);
    bar([s*1.94,1.2,-1.12],[s*1.94,2.97,1.12],.059,steel);
  }
  box(0,.46,1.14,3.88,1.45,.14,0x294060);
  box(0,3.58,0,4.77,.16,3.4,0x19314d);
  box(0,3.46,0,4.57,.14,3.14,zinc);
  box(0,1.98,-1.17,4.12,3.41,.135,white);
  box(0,.64,0,4.02,.17,2.5,steel);
  for(let j=0;j<2;j++)crew.add(...at(1.4*j-.8,.73,.41),angle,0xeb6820,true);
  box(-1.6,1.33,1.34,.228,1.12,.19,0xc41c15,false);
}
// Plataforma de televisión en el lado derecho del pórtico de salida.
function tvTower({at,box,bar},crew,angle){
  const n=5,w=1.86,h=2.28,deck=n*h;
  for(const s of [-1,1]){
    for(const a of [-w,w]){
      box(a,deck*.5+.97,s*w,.104,deck+3.31,.104,steel);
      bar([a*1.72,-.3,s*w*1.72],[a,deck-.46,s*w],.096,zinc);
      box(a,.13,s*w,.51,.41,.51,steel);
    }
    for(let i=0;i<n;i++){
      const y=i*h;
      box(0,y+.34,s*w,2*w,.09,.085,steel);
      box(s*w,y+.34,0,.085,.09,2*w,steel);
      for(const a of [-w,w]){
        bar([a,y+.34,s*w],[-a,y+h+.32,s*w],.059,zinc);
        bar([s*w,y+.34,a],[s*w,y+h+.32,-a],.059,zinc);
      }
    }
    box(1.47,deck*.5,-1.16+.34*s,.064,deck,.064,steel,false);
    for(const y of [deck+.61,deck+1.13]){
      box(0,y,s*w,2*w,.064,.064,steel);
      box(w*s,y,0,.064,.064,2*w,steel);
    }
  }
  for(let i=0;i<35;i++)box(1.47,i*.32,-1.16,.067,.059,.68,steel,false);
  box(0,deck,0,4.08,.24,4.07,0x29354a);
  box(0,deck+2.6,0,4.71,.19,4.65,zinc);
  for(const [x,z] of [[-.61,.78],[.37,.68],[-.26,1.44]])bar([x,deck,z],[-.17,deck+1.48,1.08],.056,steel);
  box(-.17,deck+1.64,1.13,.53,.44,1.08,0x18202d);
  box(-.17,deck+1.65,1.77,.43,.39,.26,0x334363);
  crew.add(...at(-.12,deck+.12,.32),angle,0x334056);
}
export function equipment(scene,course,kit,{sign}){
  const rand=randomFrom(891);
  const crew=personnel(scene);
  for(const g of GANTRIES)bridge(kit,sign,course,g);
  brakeBoards(kit,sign,course);
  const anchor=(m,s,dist)=>{
    const yaw=course.tangent(m/LENGTH)+(s>0?Math.PI:0);
    const [x,,z]=course.world(m,s*dist);
    return [kit.frame([x,course.ground(x,z),z],yaw),yaw];
  };
  for(const s of [-1,1]){
    for(let d=(s===1?22:187);d<(s===1?4528:4183);d+=54+rand()*20){
      if(GANTRIES.some(g=>s*g.support>0 && Math.abs(g.m-d)<4.2))continue;
      if((s===-1 && (d>422 && d<716 || d>987 && d<1213 || d>3095 && d<3741)) ||
        (s===1 && d>2460 && d<2786))continue;
      const [frame]=anchor(d,s,margin(d,s)+3.6);
      floodlight(frame,13.2+rand()*6.9,d<300 || d>3840 || rand()<.24);
    }
  }
  for(const [m,s] of [[77,1],[336,-1],[662,1],[941,-1],[1238,-1],[1422,1],[1782,-1],
    [2029,1],[2263,1],[2471,-1],[2758,1],[2953,-1],[3217,1],[3549,-1],[3768,1],[4083,1],[4351,1]]){
    const [frame,yaw]=anchor(m,s,margin(m,s)+2.35);
    booth(frame,crew,yaw);
  }
  tvTower(anchor(3,1,23.4)[0],crew,Math.PI);
  assistance(scene,kit,course,crew);
  crew.finish();
}
