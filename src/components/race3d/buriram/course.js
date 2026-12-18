import { pointAt, placeTraffic } from "../../../utils/trackModel.js";
import { detailedCourse, wrap, mix, ease } from "../common/course.js";
import { axis, terrain, LENGTH } from "./axis.js";
import { MAX_TILT } from "../jerez/bikeSupport.js";
import { visualProgress, simulationProgress, referenceSpeed, referenceBank } from "./pace.js";

export { visualProgress, simulationProgress, referenceSpeed } from "./pace.js";
export { LENGTH, CONTROL, terrain } from "./axis.js";

export const TURNS = [
  [268,"Curva 1"], [891,"Curva 2"], [1322,"Curva 3"], [2217,"Curva 4"],
  [2517,"Curva 5"], [2670,"Curva 6"], [2861,"Curva 7"], [3213,"Curva 8"],
  [3444,"Curva 9"], [3626,"Curva 10"], [3784,"Curva 11"], [4247,"Curva 12"],
];
export const SECTIONS = [
  {at:0,station:LENGTH-171,turn:0,label:"Recta de meta"},
  ...TURNS.map(([a,label],i)=>({
    at:a-Math.min(145,(a-(TURNS[i-1]?.[0]||0))*.52),station:a-(i===2?84:52),turn:i+1,label,
  })),
  {at:422,station:460,turn:null,label:"Recta larga"},
  {at:1478,station:1520,turn:null,label:"Recta de atrás"},
].sort((a,b)=>a.at-b.at);

export function sectionAt(m){
  const d=wrap(m/LENGTH)*LENGTH;
  return d>=4332 ? SECTIONS[0] : SECTIONS.findLast(s=>d>=s.at);
}

// Solución aproximada de mínima curvatura. Los nudos contienen estación,
// desplazamiento lateral y derivada respecto a la distancia. Se interpola
// en metros para conservar la tangente incluso al cambiar de vuelta.
const path=[
  [0,-3.453,-0.00096],[120.08,-4.821,-0.0155],[166.77,-5.356,-0.00403],[204.57,-4.863,0.04117],[222.36,-3.638,0.10497],
  [240.15,-0.649,0.25204],[246.82,1.313,0.33106],[253.49,3.444,0.27604],[266.84,5.301,0.01094],[282.4,3.429,-0.24598],
  [286.85,2.202,-0.29983],[293.52,0.234,-0.26825],[306.86,-2.529,-0.163],[335.77,-5.158,-0.0258],[355.4,-5.37,0],[373.57,-5.326,0.00431],
  [493.65,-3.793,0.02234],[622.62,-0.808,0.02124],[731.58,0.616,-0.00016],[820.52,-1.28,-0.04864],[844.98,-2.744,-0.06735],
  [862.77,-3.986,-0.06438],[891.36,-5.205,0],[940.6,-4.525,0.0124],[978.4,-4.31,-0.0016],[1134.05,-5.355,0.00157],
  [1180.75,-4.717,0.03186],[1218.55,-2.344,0.10795],[1236.34,0.295,0.19938],[1247.46,2.672,0.19419],[1263.02,4.673,0.06622],
  [1283.04,4.721,-0.04723],[1305.27,3.645,-0.01453],[1316.39,3.73,0.02282],[1338.63,4.572,0.04446],[1358.64,5.159,-0.00089],
  [1378.65,3.782,-0.15836],[1383.1,2.966,-0.20733],[1391.99,1.001,-0.20852],[1409.78,-1.853,-0.12121],[1443.14,-4.413,-0.04286],
  [1483.16,-5.173,-0.00165],[1560.99,-4.353,0.01718],[1667.72,-1.833,0.02965],[1796.7,2.19,0.02834],[1876.75,4.025,0.01695],
  [1970.14,5.067,0.00678],[2041.29,5.36,0.00023],[2092.44,4.909,-0.02366],[2136.91,2.543,-0.0955],[2156.92,0.14,-0.13441],
  [2214.74,-5.347,0.00289],[2245.87,-2.908,0.14385],[2254.76,-1.512,0.16855],[2263.66,0.004,0.16298],[2281.45,2.316,0.10031],
  [2325.92,4.785,0.02553],[2374.84,5.345,0.00245],[2421.54,5.186,-0.01399],[2441.55,4.659,-0.04339],[2459.34,3.396,-0.1078],
  [2474.9,0.832,-0.23851],[2486.02,-2.073,-0.23159],[2506.03,-4.677,-0.05219],[2526.05,-4.812,0.03893],[2543.84,-2.91,0.20134],
  [2548.28,-1.87,0.26483],[2554.95,0.002,0.27058],[2559.4,1.101,0.22297],[2583.86,3.675,-0.00699],[2599.43,2.834,-0.07975],
  [2619.44,0.812,-0.1192],[2648.35,-2.72,-0.10882],[2668.36,-4.434,-0.06069],[2703.94,-5.36,0.00049],[2723.95,-4.924,0.05212],
  [2732.84,-4.381,0.05724],[2741.74,-4.03,0.02356],[2763.98,-3.811,0.013],[2788.44,-2.608,0.10007],[2799.55,-1.141,0.16565],
  [2808.45,0.462,0.17897],[2819.57,2.2,0.13374],[2866.26,4.897,-0.00718],[2910.74,2.111,-0.12678],[2919.63,0.832,-0.16075],
  [2932.97,-1.287,-0.13847],[2959.66,-3.854,-0.06228],[2997.46,-5.144,-0.01416],[3037.48,-5.358,-0.00061],[3081.96,-5.313,0.00346],
  [3121.98,-4.917,0.02006],[3150.89,-3.893,0.05679],[3177.57,-1.294,0.15604],[3188.69,0.885,0.24143],[3199.81,3.645,0.20402],
  [3217.6,5.338,0.0035],[3230.94,4.657,-0.1048],[3242.06,2.934,-0.21063],[3250.95,0.822,-0.23413],[3259.85,-0.957,-0.16819],
  [3286.53,-3.924,-0.07158],[3317.66,-5.055,0.0034],[3357.69,-1.846,0.17822],[3366.58,0.002,0.23601],[3373.25,1.583,0.22264],
  [3388.82,3.999,0.09303],[3413.28,4.72,-0.01189],[3442.18,4.173,-0.01006],[3462.2,4.378,0.03062],[3486.66,5.079,0.00158],
  [3506.67,3.985,-0.12399],[3515.56,2.665,-0.15195],[3522.23,1.779,-0.11346],[3548.92,-0.604,-0.10438],[3555.59,-1.393,-0.13319],
  [3564.48,-2.642,-0.13056],[3571.15,-3.582,-0.10764],[3604.51,-5.233,-0.00624],[3648.98,-5.27,-0.00144],[3671.22,-5.11,0.02605],
  [3693.45,-3.611,0.08631],[3700.12,-2.916,0.12298],[3706.8,-2.01,0.14106],[3713.47,-1.106,0.12909],[3742.37,2.436,0.13389],
  [3757.94,4.481,0.098],[3777.95,5.354,-0.00007],[3813.53,3.432,-0.106],[3829.1,1.498,-0.12535],[3851.33,-0.789,-0.08284],
  [3895.8,-3.644,-0.0437],[3944.72,-4.91,-0.0105],[4011.43,-5.19,-0.00115],[4084.81,-5.23,-0.00236],[4140.4,-5.365,0],
  [4184.88,-4.802,0.04082],[4204.89,-3.388,0.11031],[4220.46,-0.739,0.25817],[4224.9,0.592,0.34308],[4227.13,1.399,0.3798],
  [4231.57,3.08,0.34541],[4233.8,3.77,0.27235],[4240.47,4.893,0.08714],[4247.14,5.182,0.01049],[4253.81,5.078,-0.04568],
  [4262.7,3.966,-0.24022],[4264.93,3.35,-0.31282],[4269.38,1.771,-0.36942],[4271.6,0.974,-0.34328],[4278.27,-0.94,-0.23568],
  [4296.06,-3.953,-0.10412],[4320.52,-5.369,-0.01926],[4358.32,-5.58,-0.00088],[4427.25,-4.915,0.01714],[4489.51,-3.879,0.01341],
  [4554,-3.453,-0.00096],
];

export function idealLine(f){
  const d=wrap(f)*LENGTH;
  let i=0,j=path.length-1;
  while(j-i>1){
    const k=(i+j)>>1;
    if(path[k][0]<=d)i=k;
    else j=k;
  }
  const [a,u,du]=path[i],[b,v,dv]=path[j];
  const t=(d-a)/(b-a);
  return mix(u,v,ease(t))+(b-a)*t*(1-t)*((1-t)*du-t*dv);
}

// Sección utilizable desde el eje a cada protección. En los extremos de
// las dos lagunas los muros se ciñen al margen interior.
const limits = [
  [0,9.2,15],[120,9.2,16],[144,19,17],[194,27,17],[222,39,16],
  [265,73,14],[295,66,15],[362,32,18],[445,21,18],[691,17,18],
  [884,19,18],[1040,20,19],[1145,23,20],[1215,42,19],
  [1288,89,18],[1324,94,17],[1367,66,18],[1433,39,17],
  [1522,19,16],[1790,18,16],[1904,18,19],[1970,18,24],[2080,17,42],
  [2195,17,83],[2242,17,94],[2282,17,95],[2310,17,87],[2370,18,68],[2436,18,49],
  [2493,19,41],[2518,19,54],[2563,18,52],[2610,17,39],[2673,16,45],[2760,17,31],
  [2820,26,22],[2865,48,18],[2962,32,17],[3047,27,20],[3123,39,20],
  [3206,68,16],[3241,59,17],[3323,27,18],[3381,48,17],[3442,68,17],
  [3512,45,19],[3561,38,30],[3626,20,54],[3707,22,32],[3791,41,20],
  [3880,31,18],[3972,23,18],[4043,22,19],[4120,25,19],[4187,34,17],[4217,42,15],
  [4245,78,12.5],[4281,68,13],[4301,55,13.5],[4312,45,14],[4330,34,14],[4352,29.3,14],[4369,9.2,15],[LENGTH,9.2,15],
];
// Pendientes armónicas. Suavizan los cambios de radio del muro sin
// sobrepasar los anchos medidos en los extremos de cada tramo.
const gradients=limits.map((b,i)=>[0,1,2].map(j=>{
  if(i===0 || i===limits.length-1)return 0;
  const a=limits[i-1],c=limits[i+1];
  const l=(b[j]-a[j])/(b[0]-a[0]),r=(c[j]-b[j])/(c[0]-b[0]);
  return l*r>0?2*l*r/(l+r):0;
}));
export function margin(m,side){
  const d=wrap(m/LENGTH)*LENGTH,j=side<0 ? 1:2;
  const i=limits.findIndex(a=>a[0]>d),a=limits[i-1],b=limits[i];
  const step=b[0]-a[0],t=(d-a[0])/step;
  return mix(a[j],b[j],ease(t))+step*t*(1-t)*((1-t)*gradients[i-1][j]-t*gradients[i][j]);
}
export const halfWidth=m=>6.13+1.37*(1-ease((Math.abs((wrap(m/LENGTH+.5)-.5)*LENGTH)-127)/117));
export const pitOffset=16.95;
export const pitArea=m=>m>4034 || m<198;
export function pitPath(d){
  // La vía de desaceleración rodea la última curva y vuelve al carril
  // de los garajes. El muro termina antes de la confluencia de salida.
  const blend=ease((d+497)/96)*ease((197-d)/85);
  const wide=11.6*ease((d+403)/91)*(1-ease((d+281)/99));
  return {blend,off:blend*(pitOffset+wide)};
}
export function createCourse(source){
  const course=detailedCourse(source,{
    axis,length:LENGTH,terrain,margin,pitArea,pitOffset,idealLine,
    visualProgress,simulationProgress,referenceSpeed,levelPit:true,
  });
  // Distancia al suelo con la moto vertical y brazo desde el eje de
  // balanceo de la cámara de carenado. Se acorta la altura al inclinar.
  course.onboard={pitch:.031,roll:.977,fov:57.5,height:1.0,arm:.839};
  const {project,heading,lean,lane}=course;
  const at=d=>{
    const {off,blend}=pitPath(d);
    return pointAt(course,d/LENGTH,idealLine(d/LENGTH)*(1-blend)-off);
  };
  lane.points=Array.from({length:177},(_,i)=>at(-500+4*i));
  course.project=row=>{
    // En parrilla los metros son los de las casillas pintadas. La adaptación
    // temporal comienza al cruzar el pórtico, con la carrera ya en marcha.
    if(row.status==="grid"){
      const f=row.trackProgress*source.lengthM/LENGTH;
      const [x,y]=pointAt(course,f,row.lateralM||0);
      return {...row,x,y,trackProgress:f};
    }
    const p=project(row);
    if(row.status!=="running" || !row.stops?.[Math.round(row.progress)])return p;
    const d=(wrap(p.trackProgress+.5)-.5)*LENGTH;
    const {blend,off}=pitPath(d);
    if(!blend && !p.pitBlend)return p;
    // placeRider aplica el desplazamiento del carril normal. Solo añadimos
    // aquí el sobreancho real del ramal, sin duplicar la deriva lateral.
    const extra=off-pitOffset*blend;
    const lateralM=p.lateralM*(1-blend);
    const [x,y]=pointAt(course,p.trackProgress,lateralM-extra);
    return {...p,x,y,lateralM,pitBlend:blend};
  };
  // En las horquillas el radio interior acorta el hueco longitudinal. Tras
  // trasladar la trazada hay que repartir el carril disponible otra vez sin
  // tocar las referencias de posición, tiempo u orden del simulador.
  course.projectRows=rows=>{
    const placed=rows.map(course.project);
    if(placed.length>1){
      placeTraffic(course,placed.filter(p=>!p.pitBlend),{
        lineAt:(_,r)=>r.lateralM, limit:5.48, clearance:3.26,
      });
    }
    return placed;
  };
  // El radio de la trazada da el equilibrio estacionario. El vídeo permite
  // ajustar la anticipación en los cambios de lado sin adelantar la moto.
  // Al salir de parrilla, al terminar o al tomar el ramal, enderezar sin salto.
  course.lean=row=>{
    if(row.status!=="running" || row.pitBlend)return 0;
    const f=row.trackProgress;
    const roll=mix(lean(row),referenceBank(f),.76);
    const knee=.94, range=MAX_TILT-knee;
    const limit=Math.abs(roll)<knee ? roll :
      Math.sign(roll)*(knee+range*Math.tanh((Math.abs(roll)-knee)/range));
    let weight=1;
    if(row.progress!=null){
      weight=ease(row.progress*LENGTH/105);
      if(row.finishTime!=null && row.T)weight*=ease((row.T.length-1-row.progress)*LENGTH/88);
      if(row.stops?.[Math.round(row.progress)]){
        const d=(wrap(f+.5)-.5)*LENGTH;
        weight*=ease(Math.max(-497-d,d-197)/56);
      }
    }
    return limit*weight;
  };
  course.heading=(row,look=0)=>{
    if(!row.pitBlend)return heading(row,look);
    const d=(wrap(row.trackProgress+.5)-.5)*LENGTH+look;
    const [x,z]=at(d-2),[u,v]=at(d+2);
    return Math.atan2(v-z,u-x);
  };
  return course;
}
