// [avance, derecha, rumbo en grados, asa de entrada, asa de salida]. Las dos
// asas comparten tangente, también al cerrar la vuelta.
export function drawPlan(plan,LENGTH,ORIGIN){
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
