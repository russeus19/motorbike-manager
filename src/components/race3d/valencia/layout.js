import { axis, ORIGIN, LENGTH } from "./axis.js";
import { wrap, mix } from "../common/course.js";

// Coordenadas locales (avance, derecha), en metros desde la parrilla.
// Las protecciones compartidas por dos zonas de frenada son una única
// polilínea. Al seguir el contorno del recinto no se pliegan al fondo de
// las horquillas ni generan una segunda valla en mitad de la escapatoria.
export const perimeter=[
  [-278,35],[-312,47],[-335,49],[-368,49],[-412,40],[-439,30],[-453,25],
  [-465,15],[-470,2],[-471,-22],[-465,-56],[-450,-93],[-432,-128],[-409,-160],
  [-381,-189],[-300,-261],[-275,-278],[-239,-296],[-133,-344],[-48,-387],
  [-21,-398],[1,-402.5],[233,-402.5],[265,-413],[306,-422],[345,-424],
  [395,-420],[431,-404],[465,-384],
];
export const yellow=[
  [560,-416],[594,-419],[633,-418],[629,-342],[624,-226],[614,-111],
  [604,-24],[599,21],[591,24],[475,24],[445,25],[425,27.8],[408,33],[394,34],
];
export const screens=[
  [-242,-269],[-170,-253],[-145,-245],[-118,-218],[-86,-198],[-40,-197],[-14,-199],[68,-204],[94,-213],
];
export const separators=[
  ["meta",[[-142,-29],[-124,-18],[-79,-17],[-69,-23],[65,-22],[70,-24],[194,-24],[207,-27]]],
  ["boxes",[[-96,9.12],[298,9.12]]],
  ["salida",[[304,-15],[359,-15],[377,-18],[415,-18],[455,-23],[485,-37],[502,-62],[514,-93]]],
  ["interior",[[280,-77],[315,-73],[339,-71],[374,-66],[452,-60],[492,-63]]],
  ["interior",[[491,-69],[498,-117],[504,-167],[511,-215],[525,-269],[531,-304]]],
  ["azul",[[396,-247],[425,-281],[474,-345],[504,-387],[531,-411],[555,-417]]],
  ["verde",[[152,-364],[227,-360],[277,-355],[336,-342],[351,-332]]],
  ["enlace",[[169,-254],[200,-281],[218,-287],[233,-285],[239,-277],[227,-262],[201,-247],[167,-239]]],
  ["aficion",[[-16,-282],[4,-293],[42,-311],[87,-331],[139,-345],[172,-349]]],
  ["recta interior",screens],
  ["letras",[[-84,-118],[-63,-91],[13,-103],[55,-110],[114,-114],[145,-115],[163,-116]]],
  ["hospital",[[162,-45],[188,-45],[210,-52],[229,-69],[239,-94],[242,-127],[235,-154]]],
  ["curvon",[[-293,-158],[-273,-168],[-253,-179],[-231,-187],[-222,-187],[-188,-179],[-159,-173],
    [-152,-166],[-151,-143],[-151,-65]]],
  ["estanque",[[-313,-36],[-329,-44],[-347,-58],[-356,-73],[-358,-87],
    [-355,-99],[-345,-114],[-332,-128],[-313,-145],[-298,-156]]],
  ["entrada",[[-260,-30],[-177,-33],[-156,-31]]],
  ["roja",perimeter],["amarilla",yellow],
];
export const pitOffset=13.42;
export const pitArea=m=>m>=3683 || m<490;

function rayWidths(){
  const lines=separators.flatMap(([,points])=>points.slice(1).map(([x,z],i)=>{
    const [a,b]=points[i];
    return [a,b,x-a,z-b];
  }));
  return axis.map(([X,Z],i)=>{
    const n=axis.length,[l,h]=axis[(i+n-1)%n],[r,k]=axis[(i+1)%n],len=Math.hypot(r-l,k-h);
    const nx=(h-k)/len,nz=(r-l)/len,m=i/n*LENGTH;
    const x=X-ORIGIN[0],z=Z-ORIGIN[1];
    let left=72,right=92;
    for(const [a,b,dx,dz] of lines){
      const cross=nx*dz-nz*dx;
      if(Math.abs(cross)<1e-6)continue;
      const t=((a-x)*nz-(b-z)*nx)/cross;
      if(t<0 || t>1)continue;
      const d=((a-x)*dz-(b-z)*dx)/cross;
      if(d<0)left=Math.min(left,-d);
      else right=Math.min(right,d);
    }
    // Acotar por la mediatriz entre estaciones. El centro de una horquilla
    // puede estar a menos de 30 m. Saltarse las estaciones contiguas haría
    // que las bandas de hierba se cruzasen en el interior de C2, C4 y C14.
    for(let j=0;j<n;j++){
      if(j===i)continue;
      const u=axis[j][0]-X,v=axis[j][1]-Z;
      if(Math.abs(u)>186 || Math.abs(v)>186)continue;
      const proj=u*nx+v*nz;
      if(Math.abs(proj)<1e-5)continue;
      const r=(u*u+v*v)/(2*Math.abs(proj))-.37;
      if(proj>0)right=Math.min(right,r);
      else left=Math.min(left,r);
    }
    const bounded=w=>Math.max(10.3,Math.min(w,92));
    return [bounded(left),pitArea(m) && (m>=3909 || m<=298) ? 9.12:bounded(right)];
  });
}
const raw=rayWidths();
const widths=raw.map(([a,b],i)=>{
  let A=a,B=b;
  for(let j=-10;j<=10;j++){
    const [u,v]=raw[(i+raw.length+j)%raw.length];
    A=Math.min(A,u+Math.abs(j)*1.95);
    B=Math.min(B,v+Math.abs(j)*1.95);
  }
  return [A,B];
});
export function margin(m,side){
  const u=wrap(m/LENGTH)*widths.length,i=Math.floor(u)%widths.length,j=side<0?0:1;
  return mix(widths[i][j],widths[(i+1)%widths.length][j],u-Math.floor(u));
}
