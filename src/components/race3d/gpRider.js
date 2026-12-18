import { curve } from "./gpFairing.js";
import { black, carbon, graphite, silver, white } from "./bodywork.js";
import { panels, kitUV, backUV } from "./riderKit.js";
import { integralHelmet } from "./gpHelmet.js";

const hide = [0x1b1c20,.13], leather = [0xf8f8f6,.15,1], pad = [0x2d3034,.31];
const side = [-1,1];
const rad = Math.PI/180;
const clip = x => Math.min(1,Math.max(0,x));
const pow = (x,k) => Math.sign(x)*Math.abs(x)**k;
const mm = ([x,y,z,shade=1]) => [x*.001,y*.001,z*.001,shade];
const arc = (n,fn) => Array.from({length:n+1},(_,i)=>fn(i/n));

// Coordenadas en mm. Cada corte sigue su propio eje anatómico.
// x, altura, distancia al centro, grosor, semiancho, giro del corte y sombra.
function surface([x,y,z,h,w,a,occlusion=1],u,s,k=1,raise=0) {
  const d = pow(Math.cos(u),k)*(h+raise);
  const outward = pow(Math.sin(u),k);
  return [x-d*Math.sin(rad*a),y+d*Math.cos(rad*a),s*(z+outward*(w+raise)),
    occlusion*(z ? 1-.34*Math.max(0,-outward)**2 : 1)];
}

function pattern(g,studio,edition) {
  const {detail}=g;
  const scale=studio?3:1;
  function skin(grid,material,s=1,closed=false) {
    // Cuando un aro acaba en un punto solo hace falta un triángulo por sector.
    const tip=grid.at(-1), fan=tip.every(p=>p[0]===tip[0][0]&&p[1]===tip[0][1]&&p[2]===tip[0][2]);
    g.skin(grid.map(row=>row.map(mm)),material,{reverse:s<0,closed,fan});
  }
  function suit(name,profile,s,n,k=.94,mat=leather) {
    const rows = detail?curve(profile.map(r=>r.length===6?[...r,1]:r),scale):profile.filter((_,i)=>!(i%2)||i===profile.length-1);
    const count = detail?n*scale:6;
    const tile = panels.indexOf(name);
    const grid = rows.map(r=>arc(count,t=>mm(surface(r,(t-.5)*Math.PI*2,s,k))));
    const textured=tile>=0;
    g.skin(grid,textured?[0xffffff,mat[1]]:mat,{
      closed:false,reverse:s<0,uvAt:textured?(u,v)=>kitUV(tile,u,v):null,
      // Paño exterior del muslo, alineado con el eje de la pierna.
      printAt:name==="thigh" ? (u,v)=>[.5+s*(v-.418)*3.18,.5+(u-.763)*3.96] : null,
    });
    return rows;
  }
  // Almohadillas sobre una base biselada con distintos planos de desgaste.
  function plate(s,[x,y,z],rx,ry,angle,tilt,layers,k=.82,n=8) {
    const ca=Math.cos(angle*rad),sa=Math.sin(angle*rad);
    const ct=Math.cos(tilt*rad),st=Math.sin(tilt*rad);
    const rings=layers.map(([f,h])=>Array.from({length:n*scale},(_,i)=>{
      const u=i*2*Math.PI/(n*scale),a=rx*f*pow(Math.cos(u),k),b=ry*f*pow(Math.sin(u),k);
      const q=ca*a-sa*b;
      return [x+ct*q+st*h,y+sa*a+ca*b,s*(z-st*q+ct*h)];
    }));
    for(let i=1;i<layers.length;i++) skin([rings[i-1],rings[i]],layers[i][2],s,true);
  }
  return {g,studio,detail,scale,skin,suit,plate,edition};
}

// De la cadera al cuello. Las dos últimas cotas son la altura añadida en la
// columna y el semiancho de la joroba. En la cintura y en la nuca se anulan.
const spine = [
  [-474,912,0,3,6,0,.76,0,0],[-458,917,0,60,99,2,.87,0,0],
  [-429,915,0,93,136,6,.96,0,0],[-390,916,0,107,160,8,1,0,0],
  [-337,922,0,112,166,12,1,0,0],[-298,936,0,111,161,20,1,0,0],
  [-253,950,0,106,147,21,1,0,0],[-219,964,0,108,140,21,1,2,47],
  [-178,983,0,107,143,23,1,9,76],[-137,996,0,113,153,23,1,19,98],
  [-90,1012,0,120,168,18,1,32,115],[-52,1021,0,120,177,15,1,48,128],
  [-16,1033,0,118,187,10,1,66,138],[12,1040,0,117,197,6,1,72,142],
  [32,1044,0,117,199,4,1,68,141],[48,1048,0,115,199,3,1,55,136],
  [64,1052,0,112,197,2,1,26,118],
  [84,1057,0,104,187,1,.97,0,0],[121,1059,0,80,140,0,.87,0,0],
  [153,1067,0,39,68,0,.74,0,0],[164,1067,0,1,1,0,.62,0,0],
];

function backPoint(row,u) {
  // Más secciones entre los omóplatos para dibujar la corona y sus flancos.
  const t = (u-.5)*18, k = Math.abs(t);
  const a = k<=5 ? k*10 : 50+(k-5)*32.5;
  const point=surface(row,Math.sign(t)*a*rad,1,.91);
  const height=row[7], width=row[8];
  if(a<90 && height>0 && width>0) {
    // Transición tangente al cuero de la espalda en ambos lados.
    const r = Math.min(1,Math.abs(point[2])/width);
    point[1] += height*(1-r**2.5)**2;
  }
  return point;
}

function torso({g,suit,detail,scale,edition},numbers) {
  g.pose(x=>.073+(edition?.104:.081)*clip((x+.355)/.41));
  // Una sola superficie de cuero desde la pelvis hasta la nuca. La joroba
  // sigue las mismas deformaciones de frenada e inclinación que los hombros.
  // Las mismas estaciones longitudinales mantienen el dorsal y la rotulación
  // en su sitio al reducir el número de vértices de cada sección.
  const rows=curve(spine,scale);
  const grid=rows.map(row=>arc(detail?18*scale:10,t=>mm(backPoint(row,t))));
  // Entre la banda lumbar (corte 6) y el dorsal (corte 10).
  const printAt=(u,v)=>[.5+(u-.5)*2.06, (9.88-v*(spine.length-1))/3.70];
  g.skin(grid,[0xffffff,.16],{closed:false,uvAt:backUV,printAt});
  suit(null,[[54,1064,0,55,108,0],[89,1064,0,80,111,6],[129,1070,0,76,96,7],
    [168,1078,0,62,81,8],[210,1094,0,48,72,8]],1,8,.91,hide);
  if(numbers) {
    // Reutilizar los vértices del lomo para que la tinta se adapte al relieve.
    const left=detail?7*scale:4, right=detail?11*scale:6;
    const decal=grid.slice(10*scale,14*scale+1).map(row=>
      row.slice(left,right+1).map(([x,y,z])=>[x-.0006,y+.0015,z]));
    g.skin(decal,white,{closed:false,uvAt:(u,v)=>[u+2,1-v]});
  }
}

function arm(p,s) {
  const {g,suit,detail,plate}=p;
  const shoulder=y=>clip((y-.79)/.252);
  g.joint?.("arm",s);
  const offset=p.edition?.058:.048, slide=p.edition?.086:.069;
  g.pose((x,y)=>offset+((p.edition?.177:.154)-offset)*shoulder(y),(x,y)=>s*slide*(1-shoulder(y)));
  suit("arm",[
    [61,1149,155,4,9,-96],[63,1139,171,48,57,-95],[63,1112,179,73,71,-94],
    [59,1072,188,86,83,-98],[54,1034,194,81,81,-99],[48,995,201,73,72,-99],
    [42,947,216,70,68,-97],[36,913,233,66,69,-96],[32,875,249,61,60,-99],
    [23,835,265,54,55,-98],[20,804,276,54,58,-96],[20,768,280,42,45,-92],
    [19,752,279,3,7,-90],
  ],s,10);
  if(detail) {
    plate(s,[63,1089,251],71,44,-12,6,[
      [1,-25],[.92,0,pad],[.8,11,white],[.59,16,white],[0,20,silver],
    ],.8,10);
    plate(s,[68,1098,270],41,16,-14,5,[[1,-6],[.91,2,carbon],[0,5,silver]],.69);
  }
  if(p.edition && p.studio){
    // Tornillos avellanados, ventilación del hombro y ribete bajo la copa.
    for(const x of [38,96])plate(s,[x,1098-.25*(x-68),274],4,4,0,4,
      [[1,-2],[.86,1,silver],[.49,1.3,graphite],[0,.6,black]],1,6);
    for(let i=0;i<4;i++)plate(s,[39+13*i,1075-i*2.7,270],3,7,-24,4,
      [[1,-3],[.85,1.8,pad],[0,2.2,black]],.82,5);
    plate(s,[59,1048,269],38,5,-12,7,[[1,-9],[.95,1,black],[0,2,silver]],.68);
  }
  g.joint?.("forearm",s);
  const wrist=x=>clip((.211-x)/.191);
  g.pose(x=>offset*wrist(x),x=>s*slide*wrist(x));
  suit("sleeve",[
    [-43,791,279,3,11,5,.82],[-25,792,279,42,48,6],[-1,792,279,56,59,7],
    [30,795,277,59,62,10],[70,801,277,62,63,12],[105,808,276,61,60,15],
    [139,818,273,56,56,17],[175,833,267,50,48,20],[207,850,265,43,42,21],
    [249,871,267,36,39,19],[269,878,273,21,30,17],
  ],s,8);
  if(detail) {
    plate(s,[17,795,334],51,33,8,-13,[[1,-17],[.91,0,hide],[.72,7,silver],[0,11,graphite]],.9,12);
  }
  if(p.edition && p.studio){
    plate(s,[18,795,344],24,13,9,-11,[[1,-3],[.97,1,black],[0,1.7,carbon]],.67);
    for(const dx of [-13,-6,1,8,15])plate(s,[18+dx,795,346+dx*.13],1.7,8,-22,-12,
      [[1,-1],[0,.94,silver]],.84,4);
  }
  glove(p,s);
}

function glove({g,suit,plate,detail,studio,edition},s) {
  g.pose();
  suit("glove",[
    [173,833,268,49,54,19],[182,838,268,56,57,20],[207,853,269,51,54,22],
    [234,867,269,46,49,24],[258,878,270,38,44,21],[280,886,273,37,43,15],
    [300,897,275,38,48,8],[326,899,279,37,51,-11],[345,894,279,30,46,-25],
    [356,880,276,18,37,-49],[353,872,274,6,15,-52],
  ],s,8,.79,hide);
  if (!detail) return;
  plate(s,[210,850,320],31,21,25,-4,[[1,-8],[.91,0,carbon],[0,4,white]],.68,6);
  if(edition && studio){
    // Puño con ajuste de velcro y nudillos rígidos sobre el dorso del guante.
    plate(s,[242,868,316],12,23,21,6,[[1,-9],[.94,1,black],[.76,3,white],[0,5,pad]]);
    for(let i=0;i<4;i++){
      const x=332-i*9, y=922-i*.4, z=244+22*i;
      suit(null,[[x-13,y-5,z,4,6,4],[x,y,z,13,10,0],[x+10,y-2,z,7,7,-24],
        [x+14,y-6,z,3,4,-35]],s,5,.9,carbon);
    }
    for(const x of [286,296,306])plate(s,[x,890,319+(x-286)*.31],2.7,12,22,-11,
      [[1,-5],[.82,2,graphite],[0,3,white]],.68,6);
  }
  // Cada dedo se cierra sobre el eje real del semimanillar.
  for(let i=0;i<4;i++) {
    const t=.195+.198*i, x=370-64*t,y=894-26*t,z=221+114*t;
    const r=12.3-i*.52;
    const rows=[126,88,45,2,-44,-91,-130].map((a,j)=>{
      const h=30*Math.cos(rad*a);
      return [x+.87*h,y+30*Math.sin(rad*a),z+.485*h,j===6?4:r,j===6?4:r*.92,a-90];
    });
    suit(null,studio?rows:rows.filter((_,j)=>j!==1&&j!==5),s,studio?8:4,.9,i===0||i===3?hide:pad);
  }
  suit(null,[[280,882,250,12,17,-17],[310,864,240,20,19,-28],
    [339,854,244,16,15,-9],[358,859,259,7,9,5]],s,6,.92,hide);
}

function leg(p,s) {
  const {g,suit,plate,detail}=p;
  g.joint?.("thigh",s);
  g.pose((x,y)=>.073*clip((y-.66)/.23),(x,y)=>s*.161*clip((.90-y)/.259));
  suit("thigh",[
    [-461,921,99,9,18,-15,.82],[-444,912,111,64,68,-19,.87],[-415,899,125,94,89,-25],
    [-375,881,141,111,99,-29],[-315,853,160,119,107,-30],[-262,818,179,111,102,-31],
    [-210,787,198,103,94,-31],[-150,752,211,91,85,-31],[-104,718,223,83,79,-34],
    [-69,684,238,77,74,-36],[-36,654,247,74,73,-36],[-12,632,253,58,66,-38],
    [4,620,253,31,45,-36],[13,615,253,4,5,-36],
  ],s,10,.93);
  g.joint?.("shin",s);
  g.pose(0,x=>s*.161*clip((x+.304)/.262));
  suit("shin",[
    [-385,469,220,12,19,16],[-351,481,222,51,56,22],[-316,494,222,59,62,24],
    [-268,514,223,69,68,26],[-221,536,224,79,73,27],[-180,555,224,76,72,28],
    [-134,576,226,66,67,28],[-95,597,234,62,70,30],[-56,620,245,65,71,31],
    [-23,641,252,75,77,31],[11,665,249,56,61,27],[32,681,244,7,18,19],
  ],s,8,.92,hide);
  if(detail) {
    plate(s,[-266,514,286],84,29,25,2,[[1,-18],[.91,0,pad],[.7,6,white],[0,9,graphite]]);
    plate(s,[-29,646,310],81,66,-31,17,[[1,-27],[.96,-2,hide],[.78,10,graphite],[.69,11,hide],[0,14,pad]],.88,12);
    plate(s,[-41,627,323],64,42,-37,14,[[1,-7],[.96,6,carbon],[.85,10,black],[.64,15,pad],[0,18,graphite]],.97,16);
  }
  if(p.edition && p.studio){
    for(let i=0;i<5;i++){
      const t=i-2;
      plate(s,[-40+t*11,627-t*8,340-t*2.6],2.3,13,-37,14,[[1,-2],[0,1.4,black]],.71,5);
    }
    for(const x of [-318,-225])plate(s,[x,514+.46*(x+266),292],4,4,0,2,
      [[1,-4],[.93,2,silver],[0,2.5,black]],1,5);
  }
  g.joint?.("boot",s);
  boot(p,s);
}

function boot({g,suit,plate,skin,detail,scale,edition,studio},s) {
  g.pose();
  // La parte delantera de la suela descansa a 394 mm sobre la estribera.
  const rows=suit("boot",[
    [-437,505,227,4,9,-10],[-431,500,227,32,41,-10],[-411,498,225,53,50,-14],
    [-381,493,225,65,54,-15],[-350,479,224,67,58,-17],[-318,463,224,61,57,-23],
    [-281,444,226,48,56,-27],[-250,426,228,42,60,-26],[-217,406,230,41,60,-25],
    [-186,392,231,34,55,-21],[-163,387,229,22,44,-12],[-154,389,225,4,8,-3],
  ],s,8,.73,hide);
  if(!detail) return;
  plate(s,[-358,485,280],43,40,4,0,[[1,-15],[.93,2,hide],[.81,5,white],[.47,7,pad],[0,10,black]],.92,12);
  plate(s,[-201,390,283],36,13,-21,9,[[1,-14],[.92,0,black],[0,4,silver]]);
  if(edition && studio){
    plate(s,[-359,485,291],10.5,10.5,4,0,[[1,-2],[.94,1,silver],[.6,2,pad],[0,2,black]],1,8);
    for(let i=0;i<5;i++)plate(s,[-304+9*i,459-3*i,280],3,14,-24,-4,
      [[1,-6],[.91,2,graphite],[0,4,white]],.79,4);
    for(const dx of [-18,18])plate(s,[-201+dx,390-dx*.4,287],3,3,0,9,
      [[1,-4],[.95,1.6,silver],[0,1.8,black]],1,5);
  }
  skin(rows.slice(scale,-scale).map(row=>arc(3*scale,t=>
    surface(row,(124+112*t)*rad,s,.73,5))),hide,s);
}

export function grandPrixRider(g,{studio=false,numbers=true,edition=false}={}) {
  const p=pattern(g,studio,edition);
  g.joint?.("torso");
  torso(p,numbers);
  for(const s of side) {
    leg(p,s);
    arm(p,s);
  }
  const helmetStart=g.vertexCount;
  g.joint?.("helmet");
  integralHelmet(p);
  g.pose();
  return helmetStart;
}
