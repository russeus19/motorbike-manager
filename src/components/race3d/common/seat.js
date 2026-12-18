import * as THREE from "three";

export function shell() {
  const positions=[],indices=[],colors=[];
  const profile=[[.22,.34,.45,.54],[.22,.405,.46,1],[.02,.37,.45,.71],
    [-.14,.42,.46,.54],[-.215,.71,.455,.96],[-.22,.765,.387,1.14]];
  for(const [z,y,w,ao] of profile){
    for(let i=-1;i<=1;i++){
      const n=positions.length/3;
      positions.push(i*w/2,y+Math.abs(i)*.012,z+Math.abs(i)*.029);
      colors.push(ao,ao,ao);
      if(n>=3 && i>-1)indices.push(n-4,n-3,n-1,n-1,n-3,n);
    }
  }
  // Pie de la carcasa anclado al peldaño y canto de sombra bajo el asiento.
  for(const [w,z,b,h,light] of [[.107,-.027,0,.37,.14],[.19,-.026,0,.057,.12],[.36,.18,.313,.349,.26]]){
    const i=positions.length/3;
    positions.push(-w/2,b,z,w/2,b,z,w/2,h,z,-w/2,h,z);
    for(let k=0;k<12;k++)colors.push(light);
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}
