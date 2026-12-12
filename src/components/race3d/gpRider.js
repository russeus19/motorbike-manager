import { curve } from "./gpFairing.js";
import { black, carbon, graphite, silver, white } from "./bodywork.js";
import { integralHelmet } from "./gpHelmet.js";

const team = [0xffffff, 0.21, 1];
const hide = [0x171b23, 0.14];
const stretch = [0x282e37, 0.07];
const guard = [0x111823, 0.39];
const ceramic = [0xe8eae8, 0.32];
const piping = [0xeef3f7, 0.23];
const signal = [0xffffff, 0.31, 2];
const RAD = Math.PI / 180;
const sides = [-1, 1];
const clip = x => Math.min(1, Math.max(x, 0));
const mix = (a, b, t) => a + (b - a) * t;
const spow = (a, e) => Math.sign(a) * Math.abs(a) ** e;
const mm = ([x, y, z, ao = 1]) => [x * .001, y * .001, z * .001, ao];
const series = (n, fn) => Array.from({length: n + 1}, (_, i) => fn(i / n, i));

// Los perfiles siguen el cuerpo en posición de ataque. Cada sección contiene
// x, y, semidistancia al eje, espesor, semiancho y orientación del corte.
// Las piezas del mono se trazan sobre ese mismo corte, incluidas las costuras.
function pattern(g, studio) {
  const scale = studio ? 3 : 1;
  const detail = g.detail;
  const sections = rows => curve(rows, scale);
  function skin(rows, mat, s = 1, closed = false, number = false) {
    g.skin(rows.map(row => row.map(mm)), mat, { closed, reverse: s < 0, number });
  }
  function at(row, a, s, offset = 0, shape = 1) {
    const [x,y,z,h,w,pitch] = row;
    const dy = (h + offset) * spow(Math.cos(a * RAD), shape);
    return [x - Math.sin(pitch * RAD) * dy,
      y + Math.cos(pitch * RAD) * dy, s * (z + (w + offset) * spow(Math.sin(a * RAD), shape))];
  }
  function form(profile, s, material, count = 10, shape = 1, seal = false) {
    const rows = detail ? sections(profile)
      : profile.filter((_,i) => i === 0 || i === profile.length-1 || i%3 !== 2);
    const n = studio ? Math.max(32, count * 3) : detail ? count-2 : 6;
    const rings = rows.map(row => Array.from({length:n}, (_, i) =>
      mm(at(row, s*i*360/n, s, 0, shape))));
    g.skin(rings, material, { caps: studio || seal });
    // Faja entre dos curvas de patronaje. Los ángulos se interpolan por sección.
    function panel(first, bounds, mat, height = 2, count = 3, border = false) {
      if (!detail) return;
      const path = [];
      const span = Math.max(...bounds.map(([a,b]) => Math.abs(b-a)));
      const steps = studio ? Math.max(6, count*3) : Math.max(1, Math.ceil(span/32));
      for (let j = 0; j <= (bounds.length-1)*scale; j++) {
        const k = Math.min(bounds.length-2, Math.floor(j/scale)), t = j/scale-k;
        const a = mix(bounds[k][0],bounds[k+1][0],t);
        const b = mix(bounds[k][1],bounds[k+1][1],t);
        const row = rows[first*scale+j];
        path.push(series(steps, u => at(row, mix(a,b,u), s, height, shape)));
      }
      skin(path,mat,s);
      if (studio && border) {
        for (const i of [0,steps]) cord(path.map(r=>r[i]),.88,hide);
      }
    }
    function cuff(i, j, mat, edge = 2) {
      const strip = rows.slice(i*scale,j*scale+1);
      if (!detail) return;
      skin(strip.map(row => Array.from({length:n}, (_,k) =>
        at(row,k*360/n,s,edge,shape))),mat,s,true);
    }
    return { panel, cuff, rows };
  }
  function cord(points, radius, mat) {
    const path = points.map(([x,y,z]) => [x*.001,y*.001,radius*.001,radius*.001,z*.001]);
    g.loft(path,mat,6,1,true,false);
  }
  // Almohadilla de doble curvatura. El centro de cada aro se desplaza a lo
  // largo de su normal, evitando que el protector parezca una esfera.
  function plate(s, center, rx, ry, angle, tilt, layers, shape = .78) {
    const [x,y,z] = center;
    const ca = Math.cos(angle*RAD), sa = Math.sin(angle*RAD);
    const ct = Math.cos(tilt*RAD), st = Math.sin(tilt*RAD);
    const ring = ([f,h]) => {
      const n = studio ? 36 : 8;
      return Array.from({length:n}, (_, i) => {
        const theta = 2*Math.PI*i/n;
        const a = rx*f*spow(Math.cos(theta),shape), b = ry*f*spow(Math.sin(theta),shape);
        const u = ca*a-sa*b;
        return [x+ct*u+st*h, y+sa*a+ca*b, s*(z-st*u+ct*h)];
      });
    };
    const rings = layers.map(ring);
    for (let i=1;i<layers.length;i++) skin([rings[i-1],rings[i]],layers[i][2],s,true);
  }
  return { g, detail, studio, skin, form, plate, cord, at, sections };
}

function back(p, numbers) {
  const {g,studio,detail,form,skin,cord,at} = p;
  // El piloto se descuelga más por los hombros que por la cadera.
  g.pose(x => .075 + .078 * clip((x+.355)/.435));
  const body = form([
    [-488,919,0,9,38,10],[-470,919,0,60,107,9],[-443,916,0,88,139,8],
    [-392,914,0,108,159,8],[-329,917,0,110,164,9],[-257,927,0,106,149,13],
    [-202,946,0,96,138,20],[-126,980,0,103,143,23],[-45,1022,0,118,166,19],
    [23,1053,0,119,189,12],[82,1064,0,113,196,7],[120,1061,0,98,177,1],
    [164,1058,0,70,133,2],[182,1061,0,33,73,3],
  ],1,team,16,.91);
  form([[86,1078,0,68,101,7],[130,1093,0,79,115,10],[183,1101,0,71,91,7],
    [244,1103,0,57,79,0]],1,hide,10);
  // La joroba se estrecha al acercarse a la nuca.
  const hump = form([
    [-309,1024,0,6,35,18],[-268,1045,0,24,71,16],[-219,1069,0,42,93,15],
    [-162,1096,0,57,103,11],[-87,1130,0,72,109,9],[-22,1156,0,76,108,7],
    [28,1170,0,70,99,3],[62,1171,0,56,85,0],[83,1167,0,29,60,0],
    [89,1163,0,4,36,0],
  ],1,hide,14,.82);
  if (!detail) return;
  body.cuff(0,5,hide);
  for (const s of sides) {
    const panel = (i,path,material,h,n) =>
      body.panel(i,path.map(([a,b])=>s>0?[a,b]:[-b,-a]),material,h,n,true);
    panel(2,[[54,102],[48,109],[47,117],[58,130],[65,135],[72,133],[79,121],[93,123]],stretch,3,4);
    panel(4,[[29,31],[26,47],[27,51],[30,51],[34,47],[40,42]],ceramic,3,2);
    panel(5,[[55,62],[54,61],[55,60],[53,57],[47,49]],hide,3,1);
    const side = [[48,53],[51,70],[54,77],[52,80],[49,85],[47,91],[39,78],[32,61]];
    hump.panel(1,side.map(([a,b])=>s>0?[a,b]:[-b,-a]),team,2.4,3,true);
    hump.panel(1,side.map(([a])=>s>0?[a-6,a-1]:[1-a,6-a]),piping,2.6,1);
  }
  // El atlas del juego se adapta a la superficie curva de la joroba.
  if (numbers) {
    const rows = hump.rows.slice((studio?3:1)*2,(studio?3:1)*6+1);
    skin(rows.map(row => series(studio?20:8,t=>at(row, (t-.5)*89,1,studio?1.7:3.3,.82))),
      white,1,false,true);
  }
  if (!studio) return;
  for (let i=0;i<8;i++) {
    const row = body.rows[10+i];
    cord(series(18,t=>at(row,(t-.5)*62,1,3.8,.91)),2.2,stretch);
  }
  for(const s of sides) {
    const path = body.rows.slice(5,19).map(r=>at(r,41*s,1,3,.91));
    cord(path,1.2,graphite);
  }
}


function sleeve(p,s) {
  const {g,studio,detail,form,plate,cord,at} = p;
  const yShift = y => clip((y-.82)/.237);
  g.pose((x,y)=>.038+.114*yShift(y), (x,y)=>s*.069*(1-yShift(y)));
  const upper = form([
    [124,1127,161,13,28,-108],[113,1112,168,55,67,-109],[97,1088,176,83,81,-115],
    [76,1057,185,90,86,-122],[52,1022,195,84,84,-124],[29,988,211,74,75,-121],
    [5,946,228,70,69,-116],[-19,896,247,62,63,-112],[-39,849,267,59,61,-111],
    [-50,816,278,56,56,-105],[-52,793,281,41,43,-95],[-50,777,283,15,20,-90],
  ],s,team,12,.94,true);
  if (detail) {
    upper.panel(1,[[8,28],[8,56],[17,65],[26,68],[35,66],[39,55],[46,48]],ceramic,3,3,true);
    upper.panel(3,[[123,136],[115,158],[117,189],[113,214],[103,212],[95,170],[104,137]],hide,3,4,true);
    upper.panel(2,[[84,99],[81,104],[80,97],[72,89],[65,75],[63,66]],white,3,2);
    upper.cuff(6,7,hide,2.1);
    // Protector del deltoides y pieza exterior de titanio.
    plate(s,[90,1074,248],66,46,34,3,[
      [1,-19],[.94,1,ceramic],[.76,10,ceramic],[.64,14,guard],[0,20,guard],
    ]);
    if(studio) {
      plate(s,[90,1077,265],40,20,34,3,[
        [1,-4],[.97,1,graphite],[.9,3,silver],[.68,5,silver],[0,6,carbon],
      ],.69);
      for(let i=0;i<5;i++){
        const row=upper.rows[18+i];
        cord(series(11,t=>at(row,115+t*78,s,3,.94)),1.6,stretch);
      }
    }
  }
  g.pose(x=>.038*clip((.211-x)/.239),x=>s*.069*clip((.211-x)/.239));
  const arm = form([
    [-103,819,280,11,24,1],[-86,819,281,40,47,3],[-55,822,281,58,60,5],
    [-11,831,276,66,66,10],[34,843,269,68,67,13],[89,858,264,61,61,13],
    [133,866,262,53,54,10],[178,877,263,45,46,8],[216,886,267,40,42,6],
    [253,893,271,35,39,4],
  ],s,team,10,.89);
  if(detail) {
    arm.panel(1,[[33,84],[58,127],[74,146],[93,160],[108,166],[125,157],[126,130]],hide,3,4,true);
    arm.panel(3,[[7,9],[13,38],[18,57],[26,82],[34,91],[39,99]],piping,3,3,true);
    plate(s,[-46,817,330],57,37,-12,-15,[[1,-23],[.92,0,guard],[.78,8,guard],[0,13,graphite]]);
    if(studio) {
      plate(s,[-54,812,340],34,19,-12,-15,[[1,-1],[.85,4,ceramic],[0,6,ceramic]]);
      for(let i=0;i<6;i++) {
        const a=arm.rows[12+i];
        cord(series(10,t=>at(a,-49+55*t,s,2,.89)),1.7,hide);
      }
    }
  }
  glove(p,s);
}

function glove({g,studio,detail,form,plate,cord},s) {
  // El puño va de (370,894,221) a (306,868,335). Los dedos se cierran
  // alrededor de ese eje. Mano y muñeca quedan fuera del desplazamiento lateral.
  g.pose();
  const hand = form([
    [161,875,264,49,53,9],[179,880,265,54,56,7],[221,886,268,48,54,4],
    [245,890,272,39,43,5],[272,896,275,37,42,7],[300,900,277,40,49,2],
    [326,900,278,36,51,-11],[345,895,277,28,47,-24],[356,880,276,20,40,-48],
  ],s,hide,10,.74);
  if(!detail) return;
  hand.cuff(0,1,ceramic);
  hand.panel(1,[[4,95],[11,90],[35,69]],team,2.5,4,true);
  hand.panel(4,[[-44,51],[-31,78],[-23,72],[-9,31]],signal,2.4,4);
  if(!studio) return;
  hand.cuff(3,4,guard,2);
  plate(s,[214,886,317],28,21,5,8,[[1,-6],[.98,1,guard],[.68,3,graphite],[0,4,graphite]]);
  // Dedos independientes, protector de nudillos y ribetes de cada falange.
  for(let i=0;i<4;i++){
    const t=.195+.198*i, x=370-64*t, y=894-26*t, z=221+114*t;
    const r=12-i*.48;
    const around = (angle, distance) => [
      x + Math.cos(angle*RAD)*distance*.87,
      y + Math.sin(angle*RAD)*distance,
      z + .485*Math.cos(angle*RAD)*distance,
    ];
    const finger = [123,95,66,31,0,-34,-74,-115,-128].map((a,j)=>
      [...around(a,30),j===8?4:r,j===8?4:r*.92,a-90]);
    form(finger,s,hide,9);
    const knuckle=around(110,44);
    const base=knuckle[0];
    form([[base-24,knuckle[1]-2,knuckle[2]-4,3,5,0],
      [base-13,knuckle[1],knuckle[2]-1,9,13,0],
      [base,knuckle[1]-1,knuckle[2],11,13,0],[base+11,knuckle[1]-5,knuckle[2]+3,3,6,0]],
      s,guard,8,.74);
    for(const a of [55,24]){
      const path=series(6,u=>{
        const pt=around(a+(u-.5)*8,41.5-i*.45);
        return [pt[0]-(u-.5)*7,pt[1],s*(pt[2]+(u-.5)*14)];
      });
      cord(path,2.5,ceramic);
    }
  }
  form([[279,882,250,15,20,-17],[310,864,240,20,19,-28],
    [339,854,244,16,15,-9],[358,859,259,10,10,5]],s,hide,10);
}

function leg(p,s) {
  const {g,studio,detail,form,plate,cord,at} = p;
  // El muslo exterior abraza el depósito. El interior sale hacia el ápice.
  g.pose((x,y)=>.075*clip((y-.645)/.24), (x,y)=>s*.155*clip((.89-y)/.28));
  const thigh = form([
    [-450,925,97,36,41,-13],[-423,910,115,81,69,-18],[-385,888,132,110,92,-29],
    [-329,853,150,117,105,-34],[-270,813,167,113,104,-36],[-205,765,187,101,95,-38],
    [-136,710,204,88,84,-39],[-74,663,221,78,78,-40],[-24,617,236,76,77,-43],
    [8,587,247,72,73,-46],[27,562,252,58,66,-44],[42,548,253,29,39,-42],
  ],s,team,12,.91);
  if(detail) {
    thigh.panel(1,[[15,53],[10,59],[6,64],[16,70],[26,70],[48,62],[59,61]],hide,3,4,true);
    thigh.panel(2,[[57,60],[64,72],[70,86],[72,88],[65,80],[61,72],[46,51]],piping,4,2,true);
    thigh.panel(2,[[128,173],[123,186],[118,213],[103,203],[95,182],[111,168],[131,156]],stretch,3,4);
    if(studio) {
      thigh.panel(4,[[98,100],[91,99],[91,101],[94,97]],white,2.4,2,true);
      for(let j=0;j<7;j++){
        const row=thigh.rows[19+j];
        cord(series(14,t=>at(row,-18+76*t,s,3,.91)),2.35,hide);
      }
    }
  }
  g.pose(0,x=>s*.155*clip((x+.305)/.282));
  const calf = form([
    [-382,487,219,24,41,6],[-345,490,222,54,54,8],[-287,500,219,64,61,10],
    [-220,514,217,76,69,11],[-150,528,219,79,72,11],[-80,541,229,68,69,9],
    [-30,554,241,65,75,10],[18,566,249,74,76,15],[61,577,249,55,63,18],
    [86,584,244,16,32,14],
  ],s,hide,10);
  if(detail) {
    calf.cuff(5,6,team);
    calf.panel(4,[[62,63],[49,85],[41,98],[32,97],[9,81],[6,56]],team,3,4);
    // Rodillera y deslizadera con dos biseles y pista de desgaste.
    plate(s,[15,578,308],66,61,-21,18,[[1,-25],[.94,1,guard],[.79,11,team],[0,16,team]]);
    plate(s,[12,558,321],54,37,-18,12,[[1,-6],[.93,6,hide],[.81,10,ceramic],[0,14,ceramic]]);
    if(studio) {
      plate(s,[12,558,334],39,23,-18,12,[[1,0],[.9,2,white],[0,3,ceramic]]);
      for(let j=0;j<4;j++) {
        const row=calf.rows[13+j];
        cord(series(12,t=>at(row,120+t*72,s,3)),2,stretch);
      }
    }
  }
  boot(p,s);
}

function boot({g,form,studio,detail,plate,cord},s) {
  // La suela apoya en la estribera a 394 mm del suelo y cae hacia la punta.
  g.pose();
  const foot = form([
    [-452,516,227,12,34,-8],[-441,510,226,39,47,-10],[-410,503,225,57,51,-12],
    [-365,486,224,64,56,-17],[-323,461,224,55,54,-22],[-275,437,227,42,56,-24],
    [-222,412,230,42,61,-24],[-178,397,231,35,54,-18],[-156,392,229,22,44,-12],
    [-148,391,225,9,29,-5],
  ],s,hide,10,.66);
  if(!detail) return;
  foot.panel(1,[[114,244],[119,242],[117,243],[118,248],[117,246],[115,245],[112,246],[107,254],[92,265]],guard,3,5);
  foot.panel(1,[[11,92],[25,105],[39,108],[68,112],[86,111],[101,103]],team,3,3,true);
  foot.panel(5,[[20,29],[17,56],[24,80],[49,84],[71,79]],white,3,2,true);
  plate(s,[-372,487,277],43,38,-22,0,[[1,-12],[.91,2,ceramic],[.54,7,guard],[0,10,graphite]]);
  plate(s,[-199,393,284],37,14,-20,12,[[1,-13],[.93,0,guard],[.73,3,silver],[0,4,silver]]);
  if (studio) {
    plate(s,[-372,487,287],14,14,0,0,[[1,-1],[.85,2,silver],[.56,2,black],[0,3,carbon]],1);
    const shell = form([[-412,511,226,17,48,13],[-367,509,223,56,61,13],[-328,507,218,58,66,14],
      [-259,509,217,69,70,10],[-213,516,217,77,73,11],[-179,521,217,82,75,11],
      [-170,523,217,81,76,11]],s,hide,12,.84);
    shell.cuff(5,6,ceramic);
    shell.panel(1,[[42,71],[44,85],[54,107],[41,123],[32,127]],team,2.6,5,true);
    shell.panel(2,[[74,85],[88,104],[109,115]],white,3.8,2);
    cord([[-408,514,s*278],[-380,492,s*285],[-350,481,s*284],[-293,506,s*287],
      [-236,527,s*292],[-189,538,s*293]],5,guard);
    for(let i=0;i<5;i++) {
      const row=foot.rows[12+i];
      cord(series(10,t=>atBoot(row,t,s)),2.4,graphite);
    }
  }
}

function atBoot([x,y,z,h,w],t,s) {
  const a=(t-.5)*1.58;
  return [x+17,y+h*Math.cos(a),s*(z+w*Math.sin(a))];
}

export function grandPrixRider(g,{studio=false,numbers=true}={}) {
  const p = pattern(g,studio);
  back(p,numbers);
  for(const s of sides) {
    leg(p,s);
    sleeve(p,s);
  }
  const helmetStart = g.vertexCount;
  integralHelmet(p);
  g.pose();
  return helmetStart;
}
