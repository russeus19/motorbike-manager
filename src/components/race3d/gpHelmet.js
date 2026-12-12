import { black, carbon, graphite, silver, trim, white } from "./bodywork.js";
import { curve } from "./gpFairing.js";

const RAD = Math.PI/180;
const lacquer = [0xffffff,.68,1];
const shell = [0xf8fafc,.69];
const rubber = [0x0d1118,.13];
const visor = [0x122947,.99];
const guardMat = [0x1d212a,.49];
const sides = [-1,1];

// Calota por cortes horizontales. La altura del borde varía con el azimut
// para que la mentonera baje hasta el depósito y la nuca quede libre.
// x, y, longitud media, semiancho, caída hacia delante y rebaje en los pómulos.
const form = [
  [308,1059,117,91,49,11],
  [304,1065,129,103,50,12],
  [302,1073,136,111,50,13],
  [298,1092,146,120,45,14],
  [293,1114,152,126,37,8],
  [292,1127,154,129,27,2],
  [291,1135,155,130,26,2],
  [288,1167,157,132,22,4],
  [284,1209,152,130,15,12],
  [282,1216,151,129,14,13],
  [279,1234,144,124,11,11],
  [278,1255,133,114,8,7],
  [279,1276,112,97,5,4],
  [280,1291,86,75,3,2],
  [281,1302,52,47,1,1],
  [281,1306,26,23,0,0],
  [281,1307,0,0,0,0],
];

export function integralHelmet({g,detail,studio,skin,plate,cord}) {
  g.pose(.207);
  const n=studio ? 3 : 1;
  const rows=curve(form,n);
  const point=([x,y,l,w,d,b],angle,h=0)=>{
    const a=angle*RAD, c=Math.cos(a), v=Math.sin(a);
    const breadth = Math.max(0,Math.min(1,(1210-y)/120));
    return [x+c*(l+h),y-c*d-v*v*b, v*(w+h)*(1+.065*breadth*c*c)];
  };
  const arc=(row,a,b,steps,h=0)=>Array.from({length:steps+1},(_,i)=>
    point(row,a+(b-a)*i/steps,h));
  function section(lo,hi,mat,a=-180,b=180,steps=22,h=0) {
    const grid=rows.slice(n*lo,n*hi+1).map(r=>arc(r,a,b,steps*n,h));
    skin(grid,mat,-1);
  }
  const bottom=arc(form[0],-180,180,detail ? 22*n : 10);
  skin([bottom,bottom.map(()=>[280,1064,0])],rubber);
  if(!detail) {
    for(const [levels,mat] of [[[0,3,5],trim],[[5,9],visor],[[9,12,16],shell]]) {
      const grid=levels.map(i=>arc(form[i],-180,180,10));
      skin(grid,mat,-1);
    }
    return;
  }
  section(0,1,rubber);
  section(1,2,trim);
  section(2,5,shell);
  section(5,9,lacquer,100,260,studio ? 10 : 8);
  if (studio) section(9,16,shell);
  else skin([9,10,11,12,13,14,16].map(i=>arc(form[i],-180,180,22)),shell,-1);
  // Los bordes de la abertura suben en el centro y terminan en los pivotes.
  const width = [100,102,105,101,100];
  const lens = rows.slice(5*n,9*n+1).map((row,i)=>{
    const j=Math.min(3,Math.floor(i/n)),u=i/n-j;
    const a=width[j]+u*(width[j+1]-width[j]);
    return arc(row,-a,a,16*n, i===0||i===4*n?0:3);
  });
  skin(lens.slice(0,n+1),rubber,-1);
  skin(lens.slice(n,3*n+1),visor,-1);
  skin(lens.slice(3*n),rubber,-1);

  // Laterales pintados sobre el molde y bandas que convergen sobre la frente.
  const stripe=(side,lo,path,mat,height,steps)=>{
    const grid=[];
    for (let i=0;i<=(path.length-1)*n;i++) {
      const k=Math.min(path.length-2,Math.floor(i/n)),t=i/n-k;
      const a=path[k][0]*(1-t)+path[k+1][0]*t;
      const b=path[k][1]*(1-t)+path[k+1][1]*t;
      grid.push(arc(rows[lo*n+i],side*a,side*b,steps*n,height));
    }
    skin(grid,mat,-side);
  };
  for (const s of sides) {
    stripe(s,2,[[6,24],[19,82],[57,106],[81,108]],lacquer,studio?1.1:3.3,5);
    stripe(s,2,[[112,179],[96,167],[110,142],[132,141]],carbon,studio?1.1:3.5,4);
    stripe(s,9,[[25,68],[17,78],[13,103],[17,124],[29,147],[53,143],[84,106]],trim,studio?1.3:3.5,7);
    stripe(s,10,[[81,92],[106,138],[125,166],[148,170],[153,164]],lacquer,studio?1.4:3.5,4);
    // Mecanismo lateral enrasado.
    plate(s,[266,1161,130],21,21,0,-8,
      [[1,-4],[.96,2,rubber],[.64,4,graphite],[0,5,black]],1);
    if (!studio) continue;
    plate(s,[266,1161,135],10,10,0,-8,
      [[1,-1],[.85,1,silver],[.69,2,carbon],[0,2,graphite]],1);
    plate(s,[266,1161,137],3,3,0,-8,[[1,0],[0,1,silver]],1);
    stripe(s,2,[[36,80],[80,118],[117,119]],rubber,2,7);
    stripe(s,2,[[92,99],[132,158],[152,159]],trim,2,6);
    stripe(s,9,[[0,17],[0,12],[0,9],[0,11],[0,19],[0,40],[0,64],[0,87]],carbon,1.1,10);
    stripe(s,9,[[16,19],[11,14],[9,11],[11,14],[19,24],[40,48],[64,75]],lacquer,1.5,3);
    stripe(s,10,[[60,65],[76,85],[90,99],[102,111],[101,103]],shell,2.1,3);
    stripe(s,10,[[68,71],[89,97],[104,114],[115,124],[108,111]],carbon,2.35,3);
    stripe(s,5,[[116,146],[123,155],[132,167],[154,171],[168,176]],shell,1.6,6);
    stripe(s,6,[[115,120],[128,132],[140,157],[148,156]],trim,2,4);
    stripe(s,3,[[17,20],[27,44],[44,64]],black,2.4,6);
    stripe(s,3,[[20,21],[33,36],[51,55]],graphite,3,2);
    // Entradas de aire en las sienes y difusor de la parte superior.
    stripe(s,9,[[37,49],[35,52],[41,55],[54,59],[68,70]],guardMat,3.8,6);
    stripe(s,9,[[39,47],[39,48],[46,50],[55,56]],black,4.4,5);
    stripe(s,4,[[71,78],[75,96],[89,99]],carbon,3.2,5);
    cord(rows.slice(11*n,14*n).map((r,i)=>point(r,s*(74+i*5),2)),1.6,shell);
  }
  // Ala posterior: la cuerda central es más larga que los extremos.
  const ridge=(x,y,w,amount) => Array.from({length:studio?33:9},(_,i)=>{
    const a=2*i/(studio?32:8)-1;
    return [x+amount*a*a,y-37*a*a,w*a];
  });
  const fin=[ridge(194,1267,102,34),ridge(144,1252,106,52),ridge(95,1237,97,61),
    ridge(94,1230,97,61),ridge(147,1202,98,46),ridge(187,1211,105,35)];
  skin(fin.slice(0,3),shell,-1);
  skin(fin.slice(2,4),trim,-1);
  skin(fin.slice(3),carbon,-1);
  for (const s of [0,fin[0].length-1]) {
    const edge=fin.map(r=>r[s]);
    skin([edge,edge.map(()=>edge[0])],carbon,s===0?-1:1);
  }
  if(!studio) return;
  // Sello de goma, cierre central, barbilla con respiradero y aletas.
  cord(arc(form[0],-180,180,68,0),3.3,rubber);
  cord(lens[3*n],1.7,graphite);
  cord(lens[n],1.3,black);
  const vent = [[437,1019,21],[444,1035,31],[450,1053,34],[449,1069,29],[447,1081,19]];
  const vents=vent.map(([x,y,w])=>Array.from({length:13},(_,i)=>{
    const u=(i-6)/6;
    return [x+.8-u*u*4,y+u*u*5,w*u];
  }));
  skin(vents,carbon,-1);
  for (const y of [1038,1045,1052,1059,1066]) {
    const x=451-Math.abs(1056-y)*.25;
    cord([[x-3,y+2,-21],[x,y,0],[x-3,y+2,21]],1.8,black);
  }
  g.loft([[.441,1.097,.005,.017],[.449,1.097,.008,.019],[.452,1.097,.004,.014]],graphite,12,.55);
}
