// Referencias en docs/buriram.md. Planta propia en el marco de la recta.
// Cada estación de construcción es [avance, derecha, rumbo, asa de entrada,
// asa de salida]. Las dos asas comparten tangente, también al cerrar la vuelta.
export const LENGTH = 4554;
export const CONTROL = -156;
export const ORIGIN = [540, 500];
const plan = [
  [286,0,0,92,80], [535,0,0,80,14],
  [562,23,77.9,14,170],                      // C1
  [680,574,77.9,167,42], [710,676,71.6,42,90], // C2
  [799,944,71.6,90,25],
  [777,999,153,23,27.7], [715,970,252.9,27.7,226], // C3, dos vértices
  [490,242,252.9,226,46], [422,161,200.5,41,69], // C4
  [216,84,200.5,69,27], [167,119,90,23,14], // C5
  [167,157,90,14,53], [251,250,0,49,26],     // C6
  [326,250,0,26,41], [414,318,71.9,42,82],   // C7
  [498,575,71.9,82,19], [482,621,144.5,17,31], // C8
  [382,692,144.5,31,53.8], [293,631,291,54,16],  // C9
  [310,586,291,16,44], [265,461,212,51,13],    // C10
  [225,436,212,13,22], [178,383,241.5,24,117], // C11
  [-17,26,241.5,117,12], [-1,0,360,12,92],     // C12
];

function drawPlan(){
  const raw=[], distance=[];
  let sum=0;
  function add(x,z){
    if(raw.length){
      const [x0,z0]=raw.at(-1);
      sum+=Math.hypot(x-x0,z-z0);
    }
    raw.push([x,z]);distance.push(sum);
  }
  add(plan[0][0],plan[0][1]);
  plan.forEach(([x,z,a,,out],i)=>{
    const [X,Z,b,into]=plan[(i+1)%plan.length];
    const rad=Math.PI/180;
    const A=x+out*Math.cos(rad*a), B=z+out*Math.sin(rad*a);
    const C=X-into*Math.cos(rad*b), D=Z-into*Math.sin(rad*b);
    const steps=Math.ceil(4*(out+Math.hypot(C-A,D-B)+into));
    for(let k=1;k<=steps;k++){
      const t=k/steps,s=1-t;
      const evalAxis=(p,q,r,u)=>s*s*s*p+3*t*s*s*q+3*t*t*s*r+t*t*t*u;
      add(evalAxis(x,A,C,X),evalAxis(z,B,D,Z));
    }
  });
  const scale=LENGTH/sum;
  // Muestreo equidistante. Las longitudes de los pianos y de las zonas de
  // frenada se expresan directamente en metros desde el pórtico de salida.
  let j=0;
  const samples=2048;
  const points=Array.from({length:samples},(_,i)=>{
    const d=sum*i/samples;
    while(distance[j+1]<d)j++;
    const t=(d-distance[j])/(distance[j+1]-distance[j]);
    return raw[j].map((p,k)=>ORIGIN[k]+scale*(p+(raw[j+1][k]-p)*t));
  });
  return {scale,points};
}
const {scale,points}=drawPlan();
export const local=(u,v)=>[ORIGIN[0]+u*scale,ORIGIN[1]+v*scale];

// Llanura baja de Isan. Perfil aproximado, sin trasladar el desnivel de Jerez.
export function terrain(x,z){
  const u=x-ORIGIN[0],v=z-ORIGIN[1];
  return .0035*v + .74*Math.sin(v*.009)*Math.cos(.006*u) + .49*(1-Math.cos(v*.012));
}
export const axis=points.map(([x,z])=>[x,z,terrain(x,z)]);
