import { buildTrackModel, pointAt } from "../../../utils/trackModel.js";
import { fitBike, tyreContact, MAX_TILT } from "../jerez/bikeSupport.js";
import { raceKit } from "../jerez/prototype.js";

export const wrap = f => f - Math.floor(f);
export const clamp = t => Math.max(0, Math.min(1, t));
export const mix = (a, b, t) => a + (b - a) * t;
export function ease(t) {
  const x = clamp(t);
  return x*x*(3-2*x);
}

export function sample(values, f) {
  const t = wrap(f)*values.length, i = Math.floor(t) % values.length;
  return mix(values[i], values[(i+1)%values.length], t-Math.floor(t));
}

// Las coordenadas, rasantes, anchuras y la correspondencia entre vueltas son
// propias de cada recinto. Neumáticos, suspensiones y proyección son comunes.
export function detailedCourse(source, {
  axis, datum=0, length:LENGTH, idealLine, terrain, margin, pitOffset, pitArea,
  visualProgress, simulationProgress, referenceSpeed, levelPit=false, pitSide=-1,
}) {
  const heights = axis.map(a => a[2]-datum);
  const model = buildTrackModel({ points:axis.map(([x,z])=>[x,z]), lengthKm:LENGTH/1000 });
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
  const speedAt = referenceSpeed || (f => sample(source.speeds,simulationProgress(f)));
  const tilts = path.map(([x,z],i) => {
    const [xa,za]=path[(i-4+n)%n], [xb,zb]=path[(i+4)%n];
    const l=Math.hypot(x-xa,z-za),r=Math.hypot(xb-x,zb-z);
    const k=2*((x-xa)*(zb-z)-(z-za)*(xb-x))/(l*r*(l+r)*scale);
    const v=speedAt(i/n)*.96;
    const bank=Math.atan(k*v*v/9.81);
    const roll=bank*(referenceSpeed ? ease((Math.abs(bank)-.085)/.21) : ease((Math.abs(k)-.00045)/.0019));
    return Math.max(-MAX_TILT,Math.min(MAX_TILT,roll));
  });
  // El balanceo se filtra en una ventana temporal. En las zonas rápidas
  // cuenta más distancia para no convertir cada corrección en un latigazo.
  const smoothLean = tilts.map((_,i) => {
    const speed=speedAt(i/n);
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
      if(width<23 || (levelPit && s===pitSide && pitArea(m)))return 0;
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
    const pit=p.off*pitSide>0 && pitArea(m);
    const edge=pit?Math.max(27,margin(m,pitSide)):margin(m,p.off<0?-1:1);
    // Las calles de servicio y la base de las gradas nacen tras el muro.
    const level=surface(p.f,p.off), raw=terrain(x,z);
    const run=28+ease((Math.abs(raw-level)-6)/14)*26;
    return mix(level,raw,ease((p.d-edge-4)/run));
  }
  function verge(i,side) {
    const width = margin(i/n*LENGTH,side);
    return {offset:side*width,runOff:width>23 ? width-10 : 0};
  }
  // El cronómetro de boxes es común. El lado de la entrada, los garajes
  // y la salida se define en el marco local de cada recinto.
  const lane = {side:pitSide,off:pitOffset/scale,points:[],garages:[]};
  const { entry, exit } = source.pit;
  for (let i=0;i<=128;i++) {
    const u = mix(entry,exit,i/128);
    const b = u<0 ? ease((u-entry)/(-entry*.4)) : ease((exit-u)/(exit*.4));
    const f=visualProgress(u);
    lane.points.push(pointAt(model,f,pitSide*pitOffset*b));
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
      return sample(model.line,u)*(1-b)+b*pitSide*pitOffset;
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
  return Object.assign(model,{ margin,height,grade,world,tangent,heading,lean,raceKit,fitBike,tyreContact,nearest,surface,ground,verge,lane,project });
}
