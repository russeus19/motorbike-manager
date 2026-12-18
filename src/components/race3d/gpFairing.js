import { sidePrint } from "./sponsorSheet.js";
import { black, carbon, graphite, paint, silver } from "./bodywork.js";

// Coordenadas de las estaciones del molde en mm. X longitudinal, Y altura,
// Z distancia al plano de simetría. Las dos mitades comparten los vértices del eje.
const pair = [-1, 1];
const glass = [0x9caebb, 0.95];
const cavity = [0x030407, 0.01];
const seal = [0x343b43, 0.36];
const mm = ([x, y, z, a = 1]) => [x * .001, y * .001, z * .001, a];
const flopped = ([x, y, z]) => [x, y, -z];
const both = row => [...row.slice(1).reverse().map(flopped), ...row];
const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);

// Interpolación de Hermite con nudos centrípetos. Los filetes cortos junto a
// una boca no deben heredar la tangente de toda la longitud del carenado.
const span = (a, b) => Math.max(.001, Math.sqrt(Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2])));
export function curve(points, n, loop = false) {
  if (n === 1) return points;
  const out = [], len = points.length;
  for (let i = 0; i < (loop ? len : len - 1); i++) {
    const b = points[i], c = points[(i+1)%len];
    const a = i ? points[i-1] : loop ? points[len-1] : mix(b,c,-1);
    const d = points[i+2] || (loop ? points[(i+2)%len] : mix(c,b,-1));
    const h = span(b,c), u = span(a,b) / h, v = span(c,d) / h;
    const m = b.map((x,k) => ((x-a[k])/u + (c[k]-x)*u)/(1+u));
    const p = c.map((x,k) => ((d[k]-x)/v + (x-b[k])*v)/(1+v));
    for (let j = 0; j < n; j++) {
      const t = j/n, s = 1-t;
      out.push(b.map((x,k) => x + (c[k]-x) * t*t*(3-2*t) + s*t*(s*m[k]-t*p[k])));
    }
  }
  if (!loop) out.push(points[len-1]);
  return out;
}
const transpose = rows => rows[0].map((_, i) => rows.map(row => row[i]));
const smooth = (rows, nx, ny = nx) =>
  transpose(transpose(rows.map(row => curve(row,nx))).map(col => curve(col,ny)));
function panel(g, grid, mat = paint, reverse = false, extra) {
  g.skin(grid.map(row => row.map(mm)), mat, { closed:false, reverse, ...extra });
}

// Perfil superior, ceja, hombro, pliegue de presión y labio inferior. La última
// columna dibuja el hueco del manillar y después la costura del panel lateral.
const brow = [
  [[665,945,0],[662,943,32],[656,941,55],[647,943,69],[624,956,81],[545,1000,101],[423,1051,121],[415,1041,133],[408,1030,142],[403,1019,149],[401,1010,151]],
  [[696,911,0],[692,910,33],[683,909,56],[670,910,75],[637,924,98],[569,953,126],[485,997,153],[444,1010,165],[419,1009,166],[408,1004,165],[404,996,160]],
  [[731,871,0],[727,871,36],[718,871,61],[703,873,84],[677,878,113],[636,895,143],[579,923,173],[528,948,188],[488,965,187],[460,973,183],[445,975,174]],
  [[760,832,0],[757,833,36],[747,835,62],[733,838,86],[710,843,120],[677,851,155],[636,867,183],[590,890,194],[552,908,195],[526,919,193],[514,925,186]],
  [[780,799,0],[777,801,34],[771,804,56],[762,806,73],[744,811,107],[715,815,150],[681,823,189],[641,835,211],[606,848,217],[580,858,212],[569,865,204]],
  [[789,775,0],[787,779,34],[784,781,55],[779,777,64],[767,775,91],[745,778,132],[712,790,176],[665,797,211],[625,804,225],[595,813,221],[583,821,213]],
  [[796,757,0],[795,757,31],[792,759,54],[788,764,66],[778,761,88],[765,763,126],[731,776,169],[684,786,210],[630,782,226],[589,785,226],[571,791,218]],
  [[807,730,0],[805,730,29],[802,730,50],[798,729,61],[788,731,87],[775,739,127],[737,755,171],[675,766,212],[626,755,229],[571,762,232],[540,772,221]],
  [[811,705,0],[809,706,29],[806,706,47],[803,710,56],[795,707,84],[759,710,122],[711,715,168],[674,721,207],[634,720,226],[591,722,234],[565,726,234]],
  [[808,697,0],[807,697,26],[805,698,42],[802,703,49],[791,697,83],[768,695,121],[729,695,163],[684,695,203],[641,691,222],[612,685,231],[589,681,235]],
  [[796,686,0],[793,686,26],[790,686,43],[790,685,55],[776,685,83],[749,681,118],[714,675,155],[678,669,189],[645,664,214],[620,659,227],[601,654,232]],
];
const edge = i => brow[i][10];

function screen(g, n, front) {
  // La cúpula nace en la misma arista en U del morro. Su parte trasera queda abierta.
  const windshield = smooth([
    both([[466,1116,0],[464,1114,26],[460,1109,49],[453,1100,71],[444,1087,93],[434,1070,108],[423,1051,121]]),
    both([[535,1061,0],[532,1059,28],[526,1053,52],[515,1044,73],[496,1036,94],[468,1036,110],[423,1051,121]]),
    both([[606,1002,0],[603,1000,31],[596,996,54],[582,989,73],[558,985,88],[510,1010,104],[423,1051,121]]),
    both(brow[0].slice(0,7)),
  ],n);
  // Copiar la arista muestreada, incluidas las tangentes de los extremos.
  windshield[windshield.length-1] = front[0].slice(4*n,16*n+1);
  panel(g,windshield,glass);
  if (!g.studio) panel(g,windshield,glass,true);
  const seat = windshield.at(-1);
  panel(g, [seat,seat.map(([x,y,z])=>[x-3,y-5,z])],seal);
  const lip = windshield[0];
  panel(g,[lip,lip.map(([x,y,z])=>[x-1.6,y-1.5,z])],silver,true);
}

const frontUV = (u,v,x,y,z) => [6.5-z/.319, (.942-y+.046*Math.abs(z))/.161];
const sideUV = (g,s) => sidePrint(s, ...(g.decals || [[.215,.506,.422,13], [.16,.255,.58,11]]));

function nose(g, n, numbers) {
  const full = smooth(brow.map(both),n);
  // Dejar libre la sección interior del ram-air. El conducto prolonga esa misma
  // arista y gira hacia la caja del filtro, sin ningún polígono delante de la boca.
  const omit = (i,j) => i>=7*n && i<13*n && j>=5*n && j<9*n;
  // El dorsal se imprime en la superficie original entre cúpula y admisión.
  // El eje horizontal visto de frente apunta a -Z. La ligera compensación
  // de altura sigue la pendiente de la ceja hacia los dos extremos.
  panel(g,full,paint,false,{omit,uvAt:numbers ? frontUV : null});
  screen(g,n,full);

  // Contorno horario visto desde el frontal.
  const rim = full[5*n].slice(7*n,13*n);
  for (let j=5*n;j<9*n;j++) rim.push(full[j][13*n]);
  for (let i=13*n;i>7*n;i--) rim.push(full[9*n][i]);
  for (let j=9*n;j>5*n;j--) rim.push(full[j][7*n]);
  const throat = (inset,dx,dy,shade) => rim.map(([x,y,z]) =>
    mm([x-dx,738+(y-738)*inset+dy,z*inset,shade]));
  const inside = [throat(1,0,0,1),throat(.967,-.6,0,.81),throat(.94,2,0,.54)];
  g.skin(inside,paint);
  g.skin([inside.at(-1),throat(.92,10,0,.68),throat(.86,40,4,.23),
    throat(.71,99,13,.08),throat(0,101,13,.05)],cavity);
  const base = full.at(-1);
  const split = base.map(([x,y,z])=>[x-9,y-7,z*.978]);
  {
    const bottom = full[9*n].slice(7*n,13*n+1);
    const scoop = bottom.map(([x,y,z])=>[x+2.9,y+1,z*1.05]);
    const sill = base.slice(7*n,13*n+1).map(([x,y,z])=>[x+9,y-1.6,z*1.13]);
    panel(g, [scoop, scoop.map((p,i)=>mix(p,sill[i],.53)),sill],carbon);
    for(const s of pair) {
      const rail = full.slice(6*n,9*n+1).map(row=>row[(10+3*s)*n]);
      panel(g,[rail.map(([x,y,z])=>[x+1.5,y,z-.7*s]),
        rail.map(([x,y,z])=>[x+1.4,y,z+s*2.9])],carbon,s>0);
    }
  }
  panel(g,[base,split,base.map(([x,y,z])=>[x-75,y+1,z*.81])], carbon);

  // Espesor y reverso de carbono visible desde el puesto del piloto.
  for (const s of pair) {
    const seam = full.slice(0,7*n+1).map(row=>row[s<0?0:20*n]);
    const back = seam.map(([x,y,z])=>[x-3,y-4,z-6*s]);
    panel(g, [seam,back],paint,s<0);
    panel(g, [back,back.map(([x,y,z])=>[x+20,y-12,z-26*s]),
      back.map(([x,y,z])=>[x+54,y-22,z-64*s])],carbon,s<0);
  }
  if (g.studio) {
    for (const k of [-5,-4,-3,0,3,4,5]) {
      const [x,y,z] = full[1][(10+k)*n];
      fastener(g,[x,y,z],[.62,.76,Math.sign(k)*.35],3.2);
    }
  }
}


// El lateral comparte su borde superior delantero con el frontal. Las dos
// rampas hundidas terminan en canales abiertos, con una pared interior propia.
const flank = [
  [[35,636,166],[49,646,176],[83,661,183],[166,701,187],[266,735,183],[322,742,182],[418,751,196],edge(7)],
  [[42,618,173],[61,637,190],[96,660,201],[202,700,208],[312,718,215],[359,719,217],[465,723,229],edge(8)],
  [[26,605,177],[54,626,196],[125,649,210],[245,663,224],[347,668,232],[374,668,233],[502,671,234],edge(9)],
  [[10,588,180],[53,610,199],[157,636,218],[280,640,231],[350,641,235],[368,640,235],[497,641,229],edge(10)],
  [[-12,566,178],[42,592,201],[165,626,220],[275,627,220],[322,630,211],[361,631,235],[486,622,224],[564,612,198]],
  [[-18,522,176],[47,536,199],[149,559,218],[247,564,214],[293,567,197],[334,569,222],[455,559,194],[490,548,165]],
  [[16,473,175],[67,480,196],[143,493,216],[233,489,212],[265,485,191],[299,485,213],[391,482,189],[432,471,167]],
  [[33,453,171],[78,459,193],[143,471,213],[231,469,216],[270,466,208],[291,466,219],[378,464,207],[423,455,181]],
  [[45,438,168],[82,442,192],[147,457,210],[228,456,217],[275,455,221],[296,455,222],[375,451,222],[418,444,184]],
  [[45,378,159],[81,380,184],[140,382,201],[209,382,209],[251,381,211],[275,380,211],[354,379,203],[391,376,166]],
  [[26,350,152],[61,353,179],[96,354,192],[185,354,202],[229,354,205],[261,354,206],[351,352,197],[385,351,159]],
  [[8,331,148],[44,335,174],[96,343,188],[177,343,189],[224,345,188],[267,345,204],[348,341,195],[382,340,156]],
  [[-40,285,143],[12,286,166],[104,283,181],[189,282,181],[224,280,173],[271,279,192],[341,273,183],[380,272,145]],
  [[-82,234,138],[-8,232,158],[100,224,175],[193,222,174],[233,220,165],[280,219,182],[344,221,174],[385,223,136]],
  [[-99,222,135],[-20,219,155],[83,208,171],[196,205,172],[246,204,165],[278,204,179],[351,206,171],[391,209,134]],
  [[-140,194,128],[-75,189,147],[46,180,163],[179,174,168],[244,172,171],[283,171,172],[363,171,165],[401,173,124]],
  [[-284,167,122],[-165,160,139],[2,151,154],[135,147,160],[239,145,164],[288,145,164],[367,145,157],[390,150,119]],
  [[-374,183,106],[-352,139,119],[-162,128,134],[74,124,145],[221,123,150],[313,123,151],[382,127,142],[382,136,104]],
  [[-383,181,81],[-358,126,91],[-166,120,105],[78,117,112],[226,116,117],[316,116,119],[383,120,111],[368,130,86]],
];

function fairSide(g, n, s, printAt) {
  const turn = r => s<0 ? r.map(flopped) : r;
  const u = g.studio ? n : 1;
  const full = smooth(flank.map(turn),u,n);
  const forward = curve(brow.map(row=>row.at(-1)),n);
  for (let i=0;i<=3*n;i++) full[i][7*u]=s<0?flopped(forward[7*n+i]):forward[7*n+i];
  const open = (i,j) => i>=4*u && i<5*u && ((j>=4*n && j<7*n)||(j>=11*n && j<14*n));
  panel(g,full,paint,s>0,{omit:open,printAt});
  const border = full.map(row=>row.at(-1));
  const returns = border.map(([x,y,z])=>[[x,y,z],[x-9,y,z-s*18],
    [Math.min(x-21,401+(y-418)*.27),y,z*.76]]);
  panel(g,returns,paint,s>0,{printAt});
  const liner = returns.map(row=>{
    const [x,y,z]=row.at(-1);
    return [[x,y,z],[x-20,y,z*.4],[x-26,y,0]];
  });
  panel(g,liner,graphite,s>0);
  // Cierre inferior entre la rejilla y la quilla.
  const floor = [...returns.at(-1), ...liner.at(-1).slice(1)];
  const bottom = floor.map(([x,y,z])=>[floor[0][0],y,z]);
  panel(g,[floor,bottom],paint,s>0);
  // El canto bajo el motor y el hueco del cárter.
  const skirt = full.at(-1);
  panel(g,[skirt,skirt.map(([x,y])=>[x,y,0])],paint,s>0);
  const rearLip = full.slice(10*n).map(row=>row[0]);
  const fill = rearLip.map(([x,y,z],i) => {
    const t=i/(rearLip.length-1);
    const back = [-57-t*326,290-109*t, s*(143-62*t)];
    return [[x,y,z],mix([x,y,z],back,.5),back];
  });
  panel(g,fill,paint,s<0,{printAt});
  const lip=fill.map(row=>row.at(-1));
  panel(g,[lip,lip.map(([x,y,z])=>[x+9,y-6,z*.6]),lip.map(([x,y])=>[x+14,y-6,0])],paint,s>0);
  const rear = full.slice(0,10*n+1).map(r=>r[0]);
  panel(g,[rear,rear.map(([x,y,z])=>[x+4,y,z-s*8]),rear.map(([x,y,z])=>[x+10,y,z-s*26])],paint,s<0);
  const tank = full[0];
  panel(g,[tank,tank.map(([x,y,z])=>[x-4,y+2,z-s*12]),tank.map(([x,y,z])=>[x-8,y,z-s*41])],paint,s<0);

  // El interior de las salidas recibe menos luz, incluida la tinta.
  const recess = [...black,-.40];
  for (const [low,high] of [[4,7],[11,14]]) {
    const contour = full[low*n].slice(4*u,5*u);
    for(let i=low*n;i<high*n;i++) contour.push(full[i][5*u]);
    for(let j=5*u;j>4*u;j--) contour.push(full[high*n][j]);
    for(let i=high*n;i>low*n;i--) contour.push(full[i][4*u]);
    const depth = (d,shade) => contour.map(([x,y,z])=>mm([x+d*.36,y,(z-d*s),shade]));
    g.skin([depth(0,1),depth(3,.5),depth(12,.17),depth(34,.09)],carbon,{reverse:s>0,printAt});
    const shadow = full.slice(low*n,high*n+1).map(row=>row.slice(4*u,5*u+1)
      .map(([x,y,z])=>[x+34*.36,y,z-s*34]));
    panel(g,shadow,recess,s>0,{printAt});
  }

  // Salida auxiliar triangular entre los dos canales.
  panel(g,[
    [[155,423,207],[163,426,208],[223,407,214]],
    [[151,389,205],[159,386,206],[222,404,214]],
  ].map(turn),recess,s>0,{printAt});
  if (g.studio) {
    // Junta inferior pintada y cierres rápidos.
    const line = full[15*n].slice(0,7*n+1);
    // Las lamas siguen la curva local en vez de flotar sobre la pintura.
    for(const i of [4,5,6,7]) {
      const band = [];
      for(let j=3;j<=7;j++) {
        const [x,y,z]=full[j][i+7-j];
        band.push([[x-3,y,z+s*2.3],[x+4,y,z+s*2.3]]);
      }
      panel(g,band,carbon,s>0);
    }
    const seam = full.slice(0,3*n+1).map(r=>r.at(-1));
    for (const path of [line,seam]) {
      const curve = path.map(([x,y,z])=>[x+.2,y,z+.45*s]);
      panel(g,[curve,curve.map(([x,y,z])=>[x-.64,y-1.08,z])],seal,s>0);
      for (const t of [.22,.74]) {
        const pos = curve[Math.round(t*(curve.length-1))];
        fastener(g,pos,[.18,.12,s],4);
      }
    }
  }
}

function fastener(g, p, axis, r) {
  const off = t => mm(p.map((v,i)=>v+t*axis[i]));
  g.rod(off(-1.5),off(1.15),r*.001,graphite,r*.001,12);
  g.rod(off(1.15),off(1.68),r*.00087,silver,r*.00073,12);
  g.rod(off(1.68),off(1.72),r*.00032,black,r*.00032,6);
}


// Bordes de ataque y de fuga enlazados por la punta. La cuerda, el ángulo
// de incidencia y el espesor disminuyen hacia el exterior.
const upper = [
  [808,694,49,84,7], [811,690,82,105,7], [794,676,140,109,6],
  [761,656,219,94,5], [742,648,253,86,5], [734,648,272,81,5],
  [732,658,280,80,5], [733,687,281,81,5], [737,700,277,81,5],
  [741,706,262,81,5], [747,717,220,86,6], [748,729,178,89,6],
  [742,743,147,90,8],
];
const lower = [
  [464,467,174,94,8], [458,461,212,105,7], [448,453,230,101,5],
  [448,461,240,101,5], [452,492,244,99,5], [507,569,259,101,5],
  [533,601,262,105,5], [547,614,259,108,5], [548,621,245,110,5],
  [555,632,201,114,8],
];
function wing(g, s, path, printAt) {
  const section = g.studio ?
    [[0,0],[.025,.58],[.09,.86],[.26,1],[.57,.79],[.94,.39],[1,.09],[.97,-.13],
      [.63,-.25],[.33,-.55],[.13,-.78],[.04,-.58]] :
    [[0,0],[.14,1],[.94,.33],[1,-.12],[.2,-.68]];
  const guide = g.studio ? curve(path,4) : path;
  const rows = guide.map(([x,y,z,chord,h],i)=>{
    const a=guide[Math.max(0,i-1)], b=guide[Math.min(guide.length-1,i+1)];
    const angle=Math.atan2(b[2]-a[2],b[1]-a[1]);
    return section.map(([u,t])=>mm([x-u*chord,y-h*t*Math.sin(angle)+u*9,
      (z+h*t*Math.cos(angle))*s]));
  });
  g.skin(rows,carbon,{reverse:s>0,printAt});
}

export function fairing(g, numbers) {
  if (!g.detail) {
    distant(g,numbers);
    return;
  }
  const n = g.studio ? 4 : 2;
  nose(g,n,numbers);
  for (const s of pair) {
    // Las aristas, paredes y fondos de las salidas comparten el dibujo
    // con el carenado. Los huecos conservan su geometría y profundidad.
    const printAt = sideUV(g,s);
    fairSide(g,n,s,printAt);
    wing(g,s,upper);
    wing(g,s,lower,printAt);
  }
}


// Proyección del mismo molde para las motos que ocupan pocos píxeles.
function distant(g,numbers) {
  const shape = [0,2,4,5,7,9,10].map(i=>both([0,3,6,8,10].map(k=>brow[i][k])));
  panel(g,shape,paint,false,{uvAt:numbers ? frontUV : null});
  const lens = both([[466,1116,0],[454,1101,71],[423,1051,121]]);
  const bottom = shape[0].slice(2,7);
  panel(g,[lens,bottom],glass);
  panel(g,[lens,bottom],glass,true);
  panel(g,[5,7,9].map(i=>both([0,3].map(k=>{
    const [x,y,z]=brow[i][k];
    return [x+4,y,z];
  }))),black);
  for (const s of pair) {
    const rows = [0,3,5,8,10,13,16,17,18].map(i=>[0,3,6,7].map(k=>
      s<0?flopped(flank[i][k]):flank[i][k]));
    panel(g,rows,paint,s>0,{printAt:sideUV(g,s)});
    panel(g,[rows.at(-1),rows.at(-1).map(([x,y])=>[x,y,0])],paint,s>0);
    panel(g,[rows.map(row=>row[3]),rows.map(row=>[row[3][0]-44,row[3][1],0])],graphite,s<0);
    for(const points of [[upper[0],upper[5],upper[8],upper.at(-1)],
      [lower[0],lower[3],lower[7],lower.at(-1)]]) {
      const strip = points.map(([x,y,z,w])=>[[x,y,z*s],[x-w,y+7,z*s]]);
      panel(g,strip,carbon);
      panel(g,strip,carbon,true);
    }
  }
}
