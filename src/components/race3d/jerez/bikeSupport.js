export const MAX_TILT=1.014;

// Envolvente inferior de los perfiles de neumático de grandPrix.js.
// Al tumbar, cada rueda se apoya en un hombro distinto del neumático.
export function tyreContact(tilt,detailed=true) {
  const s=Math.abs(Math.sin(tilt)), c=Math.cos(tilt);
  const reach=(width,shoulder)=>detailed
    ? Math.max(0,.37*width*s-.006*c,.69*width*s-.021*c,.92*width*s-.043*c,width*s-shoulder*c)
    : Math.max(0,.96*width*s-.041*c);
  const rear=reach(.105,.078),front=reach(.061,.058);
  return {rise:(rear+front)/2,pitch:Math.atan((front-rear)/1.44)};
}

// Se ajusta una vez la forma del vientre del carenado y el recorrido
// máximo de la deslizadera. El piloto conserva la articulación del juego.
export function fitBike(geometry,detailed) {
  const {position,rig}=geometry.attributes;
  const {rise,pitch}=tyreContact(MAX_TILT,detailed);
  const sine=Math.sin(MAX_TILT),cosine=Math.cos(MAX_TILT);
  const parts=geometry.userData.parts;
  const clearance=i=>(cosine*position.getY(i)+rise+position.getX(i)*pitch-.004)/sine;
  for(let i=0;i<parts[0].start;i++){
    if(rig.getZ(i)!==0 || position.getY(i)>.38)continue;
    const z=position.getZ(i), limit=clearance(i);
    if(Math.abs(z)>limit)position.setZ(i,Math.sign(z)*limit);
  }
  const legs=parts.flatMap(({name,start},index)=>["thigh","shin"].includes(name)
    ? [[start,parts[index+1].start]]:[]);
  let extension=1;
  for(const [a,b] of legs)for(let i=a;i<b;i++){
    const amount=Math.abs(rig.getY(i));
    if(!amount)continue;
    const room=(clearance(i)-Math.abs(position.getZ(i)))*.85/MAX_TILT-rig.getX(i);
    extension=Math.min(extension,Math.max(0,room/amount));
  }
  for(const [a,b] of legs)for(let i=a;i<b;i++)rig.setY(i,rig.getY(i)*extension);
}
