import { buildTrackModel, pointAt } from "../../../utils/trackModel.js";
import { fitBike, tyreContact, MAX_TILT } from "./bikeSupport.js";
import { raceKit } from "./prototype.js";
import survey from "./survey.json" with { type: "json" };

// Distancias de referencia sobre la vuelta oficial, no sobre la polilínea del mapa.
export const LENGTH = 4423;
export const TURNS = [
  [350, "Expo 92"], [606, "Michelin"], [727, "Curva 3"], [951, "Curva 4"],
  [1400, "Sito Pons"], [2170, "Dani Pedrosa"], [2432, "Curva 7"], [2758, "Aspar"],
  [3086, "Ángel Nieto"], [3226, "Peluqui"], [3552, "Álex Crivillé"],
  [3746, "Ferrari"], [4094, "Jorge Lorenzo"],
];
// Las curvas enlazadas comparten la distancia entre ápices. Así el rótulo
// de la siguiente curva no sustituye al anterior en mitad de la horquilla.
export const SECTIONS = [
  {at:0,station:LENGTH-126,turn:0,label:"Recta de meta"},
  ...TURNS.map(([apex,name],i)=>{
    const approach=Math.min(121,(apex-(TURNS[i-1]?.[0] || 0))/2);
    return {at:apex-approach,station:apex-48,turn:i+1,
      label:name.startsWith("Curva ")?name:"C"+(i+1)+" · "+name};
  }),
  {at:1580,station:1690,turn:null,label:"Recta de atrás"},
].sort((a,b)=>a.at-b.at);

export function sectionAt(d) {
  return d>4207 ? SECTIONS[0] : SECTIONS.findLast(s=>d>=s.at);
}

export const wrap = f => f - Math.floor(f);
export const clamp = t => Math.max(0, Math.min(1, t));
export const mix = (a, b, t) => a + (b - a) * t;
export function ease(t) {
  const x = clamp(t);
  return x*x*(3-2*x);
}

// El trazado esquemático tiene 360 muestras y suaviza las dos horquillas.
// Anclamos las frenadas de la simulación a los mismos virajes del levantamiento.
// La interpolación cúbica mantiene continuas posición y velocidad entre tramos.
const anchors = [[0,0], ...TURNS.map(([m], i) =>
  [[29,49,59,76,113,176,195,223,251,261,289,304,333][i] / 360, m/LENGTH]), [1,1]];
export function visualProgress(progress) {
  const lap = Math.floor(progress), f = progress - lap;
  const i = anchors.findIndex(([p]) => p > f) - 1;
  const [a,x] = anchors[i], [b,y] = anchors[i+1];
  const slope = j => {
    if (j === 0 || j === anchors.length-1) return 1;
    const [p,u] = anchors[j-1], [q,v] = anchors[j+1];
    return (v-u)/(q-p);
  };
  const t = (f-a)/(b-a);
  return lap + mix(x, y, ease(t)) + (b-a)*t*(1-t)*((1-t)*slope(i)-t*slope(i+1));
}

export function simulationProgress(f) {
  const lap = Math.floor(f);
  let a = 0, b = 1;
  for (let i=0; i<24; i++) {
    const m = (a+b)*.5;
    if (visualProgress(m) < f-lap) a = m;
    else b = m;
  }
  return lap + (a+b)*.5;
}

export function sample(values, f) {
  const t = wrap(f)*values.length, i = Math.floor(t) % values.length;
  return mix(values[i], values[(i+1)%values.length], t-Math.floor(t));
}

export function terrain(x,z) {
  const X = clamp(x/2190)*219, Z = clamp(z/1790)*179;
  const i = Math.min(218,Math.floor(X)), j = Math.min(178,Math.floor(Z));
  const row = r => mix(Math.floor(r[i]/10), Math.floor(r[i+1]/10), X-i);
  return mix(row(survey.grid[j]),row(survey.grid[j+1]),Z-j)*.1-38;
}
export function land(x,z) {
  return survey.grid[Math.round(clamp(z/1790)*179)][Math.round(clamp(x/2190)*219)] % 10;
}

// Desplazamiento respecto al eje, en metros. Las entradas usan el lado
// opuesto al ápice. Dos virajes consecutivos comparten la salida y la frenada.
const trajectory = [
  [0,-.7],[112,-1.7],[253,-4.45],[348,4.35],[466,-4.15],[517,-3.9],
  [607,4.25],[659,1.3],[726,-4.1],[823,3.8],[948,-4.35],[1068,3.55],
  [1200,-3.75],[1267,-4.25],[1404,4.35],[1555,-4.1],[1690,-.6],
  [1850,-1.65],[2046,-4.25],[2077,-4.15],[2171,4.4],[2275,-3.1],
  [2341,2.95],[2436,-4.15],[2550,3.15],[2618,4.15],[2764,-4.1],
  [2890,3.35],[2996,-4.05],[3088,4.35],[3160,-2.35],[3228,4.25],
  [3314,-4.15],[3430,-4.3],[3556,4.24],[3657,-1.8],[3747,4.1],
  [3844,-3.65],[3972,4.2],[4015,4.25],[4097,-4.3],[4213,4.9],[LENGTH,-.7],
];
export function idealLine(f) {
  const d=wrap(f)*LENGTH;
  const j=trajectory.findIndex(([s])=>s>d);
  const [a,x]=trajectory[j-1], [b,y]=trajectory[j];
  return mix(x,y,ease((d-a)/(b-a)));
}

// Distancia a las defensas, izquierda y derecha del piloto. Las escapatorias
// se abren antes del ápice y se cierran gradualmente después de la salida.
const margins = [
  [0,8.7,14],[96,8.7,16],[150,8.7,17],[220,22,17],[285,43,20],[348,70,20],
  [395,47,19],[468,38,19],[530,28,17],[594,58,16],[635,48,16],[680,22,37],
  [735,18,47],[788,18,46],[854,18,41],[917,17,39],[954,17,43],[1010,18,55],[1110,17,48],
  [1210,24,29],[1290,41,20],[1350,62,20],[1410,48,19],[1490,41,18],[1580,37,19],
  [1700,17,17],[1890,15,16],[2010,14,16],[2070,20,16],[2110,43,17],
  [2168,82,16],[2218,52,15],[2290,22,23],[2360,18,32],[2430,18,27],[2480,17,24],[2510,17,24],
  [2590,16,28],[2670,17,34],[2758,16,44],[2830,16,39],[2900,19,38],
  [2970,21,30],[3040,30,18],[3080,40,17],[3150,30,18],[3226,47,18],[3300,42,19],
  [3400,32,18],[3460,31,16],[3540,39,17],[3600,43,17],[3670,48,17],[3750,51,17],
  [3810,38,17],[3910,26,17],[3990,28,23],[4030,21,28],[4058,20,34],[4106,20,61],[4130,19,51],
  [4170,16,32],[4206,14,24],[4223,8.7,18],[4280,8.7,14],[LENGTH,8.7,14],
];
export function margin(m,side) {
  const d = wrap(m/LENGTH)*LENGTH, j = side < 0 ? 1 : 2;
  const i = margins.findIndex(a => a[0] > d);
  const a = margins[i-1], b = margins[i];
  return mix(a[j],b[j],ease((d-a[0])/(b[0]-a[0])));
}
export const halfWidth = m => 6.05 + 1.15*(1-ease((Math.min(m,LENGTH-m)-156)/135));
export const pitOffset = 16.7;

export function createCourse(source) {
  const heights = survey.axis.map(a => a[2]-38);
  const model = buildTrackModel({ points:survey.axis.map(([x,z])=>[x,z]), lengthKm:LENGTH/1000 });
  const { n, pts, normals, metersPerUnit: scale } = model;
  // Coordenadas locales en metros, sin reescalar la ortofoto ni las edificaciones.
  model.pts = pts.map(([x,z])=>[x/scale,z/scale]);
  const height = f => sample(heights,f);
  const grade = f => Math.atan((height(f+6/LENGTH)-height(f-6/LENGTH))/12);
  const world = (m,offset=0,up=0) => {
    const f = m/LENGTH;
    const [x,z] = pointAt(model,f,offset);
    return [x*scale,height(f)+up,z*scale];
  };
  const tangent = (f,look=0) => {
    const [x,z] = pointAt(model,f+(look-5)/LENGTH);
    const [u,v] = pointAt(model,f+(look+5)/LENGTH);
    return Math.atan2(v-z,u-x);
  };
  model.line=heights.map((_,i)=>idealLine(i/n));
  // La velocidad de referencia la proporciona el simulador. La inclinación
  // depende del radio de la trazada, que varía en las distintas fases del giro.
  const path=model.line.map((v,i)=>pointAt(model,i/n,v));
  const tilts = path.map(([x,z],i) => {
    const [xa,za]=path[(i-4+n)%n], [xb,zb]=path[(i+4)%n];
    const l=Math.hypot(x-xa,z-za),r=Math.hypot(xb-x,zb-z);
    const k=2*((x-xa)*(zb-z)-(z-za)*(xb-x))/(l*r*(l+r)*scale);
    const v=sample(source.speeds,simulationProgress(i/n))*.96;
    const roll=Math.atan(k*v*v/9.81)*ease((Math.abs(k)-.00045)/.0019);
    return Math.max(-MAX_TILT,Math.min(MAX_TILT,roll));
  });
  // El balanceo se filtra en una ventana temporal. En las zonas rápidas
  // cuenta más distancia para no convertir cada corrección en un latigazo.
  const smoothLean = tilts.map((_,i) => {
    const speed=sample(source.speeds,simulationProgress(i/n));
    const radius=(.92*speed+6)*n/LENGTH;
    let sum=0, weight=0;
    for(let k=-Math.floor(radius);k<=radius;k++){
      const w=1+Math.cos(Math.PI*k/radius);
      sum+=w*tilts[(i+k+n)%n];
      weight+=w;
    }
    const a=1.04*sum/weight;
    const knee=.92, end=MAX_TILT-knee;
    return Math.abs(a)<knee?a:Math.sign(a)*(knee+end*Math.tanh((Math.abs(a)-knee)/end));
  });
  // Las tangentes son angulares. Se interpola respecto a la muestra central
  // para que el paso de +π a −π no haga girar la cámara una vuelta entera.
  const directions=path.map((_,i)=>{
    const a=path[(i-2+n)%n],b=path[(i+2)%n];
    return Math.atan2(b[1]-a[1],b[0]-a[0]);
  });
  function orientation(values,f,periodic=false){
    const u=wrap(f)*n,i=Math.floor(u)%n,t=u-Math.floor(u),b=values[i];
    const relative=k=>{
      const delta=values[(i+k+n)%n]-b;
      return periodic?delta-2*Math.PI*Math.round(delta/(2*Math.PI)):delta;
    };
    const a=relative(-1),c=relative(1),d=relative(2);
    return b+ease(t)*c+.5*t*(1-t)*((1-t)*(c-a)-t*d);
  }
  function lean(row) {
    return row.status === "running" && !row.pitBlend ? orientation(smoothLean,row.trackProgress) : 0;
  }
  // Índice espacial de la pista para el terreno, las caídas y las cámaras exteriores.
  const cells = new Map(), cell = (x,z) => (Math.floor(x/50)*1000+Math.floor(z/50));
  pts.forEach(([x,z],i) => {
    const id = cell(x,z);
    if (!cells.has(id)) cells.set(id,[]);
    cells.get(id).push(i);
  });
  function nearest(x,z) {
    const id = cell(x,z);
    let best = 140*140, k = -1;
    for (let dx=-3;dx<=3;dx++) for (let dz=-3;dz<=3;dz++) {
      const bucket = cells.get(id+1000*dx+dz);
      if (!bucket) continue;
      for (const i of bucket) {
        const d = (pts[i][0]-x)**2+(pts[i][1]-z)**2;
        if (d<best) { best=d; k=i; }
      }
    }
    if (k<0) return null;
    const [nx,nz] = normals[k], a = x-pts[k][0], b = z-pts[k][1];
    const f = wrap(k/n+(a*nz-b*nx)/LENGTH);
    return {f, off:a*nx+b*nz, d:Math.sqrt(best)};
  }
  // El MDT representa también la ladera detrás de las defensas. En la
  // escapatoria se prolonga la rasante con una pendiente transversal
  // acotada. Recuperamos el relieve real detrás del muro, nunca en el piano.
  const crossfalls=[-1,1].map(s=>{
    const slopes=heights.map((y,i)=>{
      const m=i/n*LENGTH, width=margin(m,s);
      if(width<23)return 0;
      const [x,,z]=world(m,s*width);
      return Math.max(-.022,Math.min(.035,(terrain(x,z)-y)/width));
    });
    return slopes.map((_,i)=>{
      let sum=0;
      for(let j=-5;j<=5;j++)sum+=(6-Math.abs(j))*slopes[(i+j+n)%n];
      return sum/36;
    });
  });
  const surface=(f,off)=>height(f)+sample(crossfalls[off<0?0:1],f)*Math.max(0,Math.abs(off)-10.1);
  function ground(x,z,p=nearest(x,z)) {
    if (!p) return terrain(x,z);
    const m=wrap(p.f)*LENGTH;
    const pit=p.off<0 && (m>4163 || m<270);
    const edge=pit?Math.max(27,margin(m,-1)):margin(m,p.off<0?-1:1);
    // Las calles de servicio y la base de las gradas nacen tras el muro.
    const level=surface(p.f,p.off), raw=terrain(x,z);
    const run=28+ease((Math.abs(raw-level)-6)/14)*26;
    return mix(level,raw,ease((p.d-edge-4)/run));
  }
  function verge(i,side) {
    const width = margin(i/n*LENGTH,side);
    return {offset:side*width,runOff:width>23 ? width-10 : 0};
  }
  // Se respeta la rampa temporal del simulador. Los boxes se mantienen
  // físicamente a la izquierda, con independencia del zoom o del dispositivo.
  const lane = {side:-1,off:pitOffset/scale,points:[],garages:[]};
  const { entry, exit } = source.pit;
  for (let i=0;i<=128;i++) {
    const u = mix(entry,exit,i/128);
    const b = u<0 ? ease((u-entry)/(-entry*.4)) : ease((exit-u)/(exit*.4));
    lane.points.push(pointAt(model,visualProgress(u),-pitOffset*b));
  }
  function heading(row,look=0) {
    const f=row.trackProgress+look/LENGTH;
    if(row.status!=="running")return tangent(f);
    if(!row.pitBlend){
      const yaw=orientation(directions,f,true);
      if(row.progress*LENGTH>=230)return yaw;
      const base=tangent(f), delta=yaw-base;
      return base+Math.atan2(Math.sin(delta),Math.cos(delta))*ease(row.progress*LENGTH/230);
    }
    const offset=u=>{
      const d=wrap(u+.5)-.5;
      const b=d<0 ? ease((d-entry)/(-entry*.4)) : ease((exit-d)/(exit*.4));
      return sample(model.line,u)*(1-b)-b*pitOffset;
    };
    return tangent(f)+Math.atan((offset(f+11/LENGTH)-offset(f-11/LENGTH))/22);
  }
  const crashes = new WeakMap();
  function project(row) {
    const f = visualProgress(row.trackProgress ?? row.progress);
    // Conservamos los desplazamientos relativos de la simulación (tráfico,
    // adelantamientos y parrilla) sobre la línea propia del escenario.
    const blend=ease((row.progress ?? 2)*source.lengthM/230)*(1-(row.pitBlend || 0));
    const delta=sample(model.line,f)-sample(source.line,row.trackProgress ?? row.progress);
    const lateralM=Math.max(-5.65,Math.min(5.65,(row.lateralM || 0)+delta*blend));
    const [x,y] = pointAt(model,f,lateralM);
    let crash = row.crash;
    if (crash?.origin) {
      if (!crashes.has(crash)) crashes.set(crash,{...crash,frac:visualProgress(crash.frac),origin:project(crash.origin)});
      crash = crashes.get(crash);
    }
    return {...row,x,y,lateralM,trackProgress:f,crash};
  }
  return Object.assign(model,{ height,grade,world,tangent,heading,lean,raceKit,fitBike,tyreContact,nearest,surface,ground,verge,lane,project });
}
