import { black, carbon, graphite, silver } from "./bodywork.js";
import { curve } from "./gpFairing.js";

const shell=[0xf9fafb,.56], seal=[0x101115,.09], shield=[0x0d1116,.99];
const paint=[0xffffff,.53,2], rad=Math.PI/180;
// Altura y avance del centro, radio longitudinal y transversal, caída anterior
// y rebaje en los pómulos. El cierre inferior sube por detrás de la nuca.
const profile=[
  [-99,24,101,82,41,12],[-95,23,110,93,42,13],[-89,19,119,100,42,14],
  [-75,11,134,112,38,10],[-58,6,142,120,28,5],[-39,4,148,125,17,-6],
  [-34,3,150,127,16,-7],[-6,2,152,130,10,-2],[28,0,151,131,5,4],
  [55,-4,145,128,0,6],[62,-4,142,126,-1,6],[77,-6,133,117,-2,4],
  [101,-7,119,103,-2,3],[121,-9,98,87,0,2],[137,-10,72,65,0,1],
  [148,-10,41,37,0,0],[152,-10,1,1,0,0],
];

export function integralHelmet({g,skin,detail,scale,edition,studio}) {
  g.pose(edition?.235:.207);
  const a=edition?-.207:-.455, ca=Math.cos(a),sa=Math.sin(a);
  const place=(x,y,z,shade=1)=>[225+x*ca-y*sa,1142+y*ca+x*sa,z,shade];
  const rows=curve(profile,scale);
  const point=([y,x,l,w,d,b],az,offset=0)=>{
    const c=Math.cos(az*rad),s=Math.sin(az*rad);
    return place(x+(l+offset)*c,y-c*d-b*s*s,(w+offset)*s*(1+.035*c*c),.84+.16*Math.min(1,(y+100)/125));
  };
  const arc=(r,lo,hi,n,h=0)=>Array.from({length:n*scale+1},(_,i)=>
    point(r,lo+(hi-lo)*i/(n*scale),h));
  const section=(start,end,mat,lo=-180,hi=180,n=24)=>
    skin(rows.slice(start*scale,end*scale+1).map(row=>arc(row,lo,hi,n)),mat,-1);
  const bottom=arc(profile[0],-180,180,detail?24:12);
  skin([bottom,bottom.map(()=>place(0,-83,0))],seal);
  if(!detail) {
    for(const [levels,mat] of [[[0,3,6],shell],[[6,9],shield],[[9,12,14,16],paint]]) {
      skin(levels.map(i=>arc(profile[i],-180,180,12)),mat,-1);
    }
    return;
  }
  section(0,1,seal);
  section(1,5,shell);
  section(5,10,paint,105,255,10);
  section(10,16,shell);
  // Abertura envolvente. El contorno de goma y la pantalla comparten borde.
  const extent=[60,65,91,101,96,91];
  const lens=rows.slice(5*scale,10*scale+1).map((r,i)=>{
    const j=Math.min(4,Math.floor(i/scale)), t=i/scale-j;
    const ang=extent[j]+t*(extent[j+1]-extent[j]);
    return arc(r,-ang,ang,20,(i===0||i===5*scale)?0:3);
  });
  const overlap=rows.slice(5*scale,10*scale+1);
  for(const s of [-1,1]) {
    const join=overlap.map((r,j)=>{
      const k=Math.min(4,Math.floor(j/scale)), t=j/scale-k;
      const ang=extent[k]+t*(extent[k+1]-extent[k]);
      return [lens[j][s>0?lens[j].length-1:0],point(r,s*(ang+105)*.5),point(r,s*105)];
    });
    skin(join,shell,-s);
  }
  skin(lens.slice(0,scale+1),seal,-1);
  skin(lens.slice(scale,4*scale+1),shield,-1);
  skin(lens.slice(4*scale),seal,-1);

  function insert(s,start,path,mat,offset,n) {
    skin(curve(path.map(([lo,hi])=>[lo,hi,0]),scale).map(([lo,hi],i)=>
      arc(rows[start*scale+i],lo*s,hi*s,n,offset)) ,mat,-s);
  }
  for(const s of [-1,1]) {
    if(edition && studio){
      // Carenado de las entradas superiores, tiradores y soporte del tear-off.
      insert(s,10,[[11,22],[10,26],[14,26],[22,27]],carbon,4.4,3);
      insert(s,10,[[13,21],[14,23],[16,23]],black,5.7,3);
      insert(s,6,[[54,55],[64,66],[64,67]],silver,4.9,1);
      const rivet=arc(profile[7],s*62,s*68,4,5.6);
      skin([rivet,rivet.map(([x,y,z])=>[x+1,y+7,z])],black,-s);
    }
    // Bordes del visor, canales de la barbilla y extractores de la calota.
    insert(s,2,[[26,33],[50,68],[64,75],[66,71]],paint,3,2);
    insert(s,2,[[43,56],[68,103],[95,107],[96,101]],carbon,4.4,4);
    insert(s,3,[[109,118],[117,142],[137,143]],seal,4,2);
    insert(s,10,[[31,45],[36,49],[47,60],[64,73],[81,83]],graphite,4.2,3);
    insert(s,10,[[33,42],[39,46],[52,56],[68,70]],black,5.2,2);
    insert(s,10,[[76,83],[84,105],[101,126],[125,138],[151,155]],paint,4,2);
    insert(s,9,[[128,130],[114,129],[108,116],[105,106]],seal,5,3);
    insert(s,4,[[46,48],[43,54],[41,48]],graphite,3,1);
    for(const [r,h,mat] of [[11,1,seal],[6,2,silver],[3,3,black]]) {
      const disc=Array.from({length:6*scale},(_,i)=>{
        const t=i*Math.PI/(3*scale);
        return place(-10+r*Math.cos(t),17+r*Math.sin(t),s*(134+h));
      });
      skin([disc,disc.map(()=>place(-10,17,s*(135+h)))],mat,s,true);
    }
  }
  // Ala posterior elevada, con borde de fuga fino y canal inferior.
  const rim=(x,y,w,bend)=>Array.from({length:8*scale+1},(_,i)=>{
    const u=i/(4*scale)-1;
    return place(x+bend*u*u,y-39*u*u,w*u);
  });
  const foil=[rim(-79,120,86,20),rim(-123,102,105,42),rim(-178,73,97,51),
    rim(-174,64,96,50),rim(-141,39,92,47),rim(-113,51,96,31)];
  skin(foil.slice(0,3),shell,-1);
  skin(foil.slice(2,4),paint,-1);
  skin(foil.slice(3),carbon,-1);
  for(const i of [0,8*scale]) {
    const edge=foil.map(r=>r[i]);
    skin([edge,edge.map(()=>edge[0])],shell,i===0?-1:1);
  }
  // Toma central de la mentonera.
  const vent=[[138,-119,13],[148,-104,24],[151,-92,25],[150,-78,18]];
  skin(vent.map(([x,y,w])=>[place(x-3,y+1,-w),place(x,y,0),place(x-3,y+1,w)]),seal,-1);
  for(const h of [-100,-93,-86]) {
    skin([h,h+2].map(y=>[place(149,y,-17),place(152,y,0),place(149,y,17)]),graphite,-1);
  }
}
