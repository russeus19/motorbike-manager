import * as THREE from "three";
import { black, carbon, graphite, silver, paint } from "../bodywork.js";
import { bikeColor, capColor } from "./livery.js";
import { finishPrototype } from "./surfaces.js";

const ceramic=[0x3e4047,.33], steel=[0x858f97,.83], copper=[0xb68b53,.74];
const blueSteel=[0x56669b,.81];
const tau=2*Math.PI;
function mechanics(g){
  const {rod,skin,loft,lathe,pose}=g;
  // Perfil de la llanta y flanco de los slicks, solidarios al eje de giro.
  for(const [x,y,w] of [[-.72,.33,.105],[.72,.31,.061]]){
    pose(0,0,x);
    for(const s of [-1,1]){
      const z=s*w;
      lathe(x,y,[[.207,.887*z],[.211,.907*z],[.216,.91*z],[.217,.885*z]],steel,64);
      lathe(x,y,[[.218,.916*z],[.22,.927*z],[.222,.921*z]],paint,64);
      lathe(x,y,[[.234,.963*z],[.236,.984*z],[.237,.97*z]],ceramic,60);
      for(let j=0;j<7;j++){
        const a=tau*j/7;
        const p=(a,d,b)=>[x+Math.cos(a)*d,y+Math.sin(a)*d,b*z];
        rod(p(a+.064,.082,0),p(a-.039,.206,.33*s),.0076,graphite,.009,5);
        rod(p(a+.125,.171,0),p(a+.148,.206,.55),.0062,graphite,.011,5);
        rod(p(a,.03,.69),p(a+.15,.205,.41),.008,carbon,.009,5);
      }
    }
  }
  pose();
  for(const s of [-1,1]){
    const p=(x,y,z)=>[x,y,s*z];
    // Tapa mecanizada de tensores, varilla de regulación y casquillo.
    loft([[-.783,.329,.017,.007,s*.159],[-.762,.329,.027,.008,s*.165],
      [-.68,.329,.028,.008,s*.166],[-.655,.329,.014,.006,s*.167]],graphite,8,.35);
    rod(p(-.778,.328,.169),p(-.741,.328,.169),.005,silver);
    const pin=(x,y,z,r,material=steel)=>{
      lathe(x,y,[[0,s*z],[r,s*z],[r,s*(z+.006)],[r*.79,s*(z+.009)],[0,s*(z+.009)]],material,12);
      lathe(x,y,[[0,s*(z+.009)],[r*.58,s*(z+.01)],[0,s*(z+.011)]],black,6);
    };
    pin(-.72,.33,.171,.025);
    pin(-.668,.33,.17,.008,copper);
    pin(-.178,.417,.173,.039);
    pin(-.246,.37,.183,.011);
    pin(-.217,.404,.18,.009);
    // Protector largo de fibra en el basculante y guía del latiguillo.
    const side=[
      [[-.682,.355,.164],[-.646,.312,.166],[-.611,.279,.166]],
      [[-.515,.394,.168],[-.489,.309,.173],[-.46,.246,.172]],
      [[-.388,.406,.171],[-.377,.327,.174],[-.367,.279,.171]],
      [[-.289,.43,.175],[-.301,.388,.177],[-.318,.334,.176]],
    ].map(row=>row.map(q=>p(...q)));
    skin(side,carbon,{closed:false,reverse:s<0});
    for(let i=1;i<side.length;i++)rod(side[i-1][0],side[i][0],.0042,steel,.0042,5);
    for(const [x,y,z] of [[-.585,.318,.17],[-.419,.305,.173],[-.358,.367,.176]])pin(x,y,z,.005,steel);
    rod(p(-.69,.359,.163),p(-.613,.392,.168),.005,black);
    rod(p(-.613,.392,.168),p(-.401,.426,.165),.005,black);
    for(let i=0;i<5;i++){
      const a=i/5, b=a+.08;
      rod(p(-.67+.19*a,.361+.032*a,.169),p(-.67+.19*b,.361+.032*b,.169),.0037,graphite);
    }
    // Cierre de la caja de aire entre la pipa y la columna de dirección.
    loft([[.286,.772,.023,.015,.109*s],[.414,.82,.057,.032,.126*s],
      [.498,.837,.092,.03,.137*s],[.557,.836,.066,.015,.164*s],
      [.616,.825,.026,.008,.181*s]],carbon,12,.71);
    for(let j=0;j<4;j++){
      rod(p(.436+j*.031,.817,.164),p(.419+j*.031,.897,.163),.004,graphite);
    }
    // Extensión inferior del guardabarros y canal del freno delantero.
    loft([[.565,.386,.017,.012,s*.124],[.618,.404,.048,.015,s*.127],
      [.683,.435,.047,.012,s*.128],[.758,.471,.009,.006,s*.106]],carbon,10,.64);
    rod(p(.681,.424,.139),p(.706,.481,.127),.008,paint,.011);
    rod(p(.594,.345,.119),p(.619,.407,.128),.006,black);
    // Conducto y segundo perfil del ala con una punta rematada en pintura.
    const flap=[
      [[.802,.768,.109],[.774,.77,.13],[.711,.811,.16]],
      [[.773,.751,.182],[.738,.759,.204],[.651,.803,.211]],
      [[.738,.724,.249],[.694,.744,.267],[.615,.781,.236]],
      [[.733,.691,.269],[.691,.704,.279],[.638,.731,.259]],
      [[.738,.678,.266],[.684,.687,.268],[.657,.704,.244]],
    ].map(row=>row.map(q=>p(...q)));
    skin(flap,paint,{closed:false,reverse:s>0});
    skin(flap,carbon,{closed:false,reverse:s<0});
    for(let j=0;j<flap.length-1;j++){
      rod(flap[j][0],flap[j+1][0],.0035,j===2?paint:graphite);
    }
    // Costillas y remaches del asiento y cámara trasera.
    for(const [x,y,z] of [[-.707,.925,.156],[-.569,.87,.161],[-.49,.807,.152]])pin(x,y,z,.005);
    rod(p(-.853,.931,.077),p(-.749,.91,.153),.005,black);
    rod(p(-.749,.91,.153),p(-.571,.865,.165),.005,black);
    for(let j=0;j<3;j++){
      const z=.164+j*.003, x=-.682+j*.021;
      rod(p(x,.918,z),p(x+.014,.94,z-.006),.0045,graphite);
    }
    // Estribos en el interior de la boca central.
    rod(p(.79,.709,.024),p(.776,.772,.029),.0025,graphite);
    // Defensas del freno en el manillar.
    rod(p(.301,.869,.335),p(.319,.848,.354),.008,graphite);
    rod(p(.319,.848,.354),p(.394,.847,.357),.007,carbon);
    rod(p(.394,.847,.357),p(.42,.85,.315),.006,paint);
  }
  // Eslabones de los dos tramos de cadena y guía de protección inferior.
  for(const k of [-1,1])for(let i=0;i<31;i++){
    const at=a=>[-.72+.536*a,.33+.113*k+(.119-.072*k)*a,-.127];
    rod(at(i/31),at((i+.84)/31),.005,copper,.005,5);
    const [x,y]=at(i/31);
    rod([x,y,-.132],[x,y,-.135],.0037,steel);
  }
  loft([[-.697,.195,.005,.006,-.119],[-.638,.216,.018,.017,-.12],
    [-.552,.265,.022,.017,-.12]],carbon,8,.62);
  for(const [x,y,z,r,slope] of [[-.903,.88,0,.041,.11],[-.626,.514,.21,.045,.56]]){
    const point=(d,k)=>[x+d,y-d*slope,k*r,k*r,z];
    for(let i=0;i<6;i++){
      const d=.02+i*.019;
      loft([point(d,1.01),point(d+.011,1.006)],i<2?blueSteel:i<4?copper:steel,24,1,true,false);
    }
    loft([point(-.009,.76),point(-.006,1),point(.003,1.01)],graphite,26,1,true,false);
    loft([point(-.01,.71),point(-.006,.75),point(.016,.73)],black,24,1,true);
  }
  loft([[-.91,.956,.022,.045],[-.883,.963,.027,.053],[-.804,.96,.019,.042]],carbon,14,.62);
  rod([-.914,.958,0],[-.925,.958,0],.018,graphite);
  rod([-.925,.958,0],[-.927,.958,0],.014,[0x151d27,.99]);
  for(let i=-3;i<=3;i++)rod([-.89,.928,i*.014],[-.896,.928,i*.014],.0054,[0xbd0b1c,.76]);
}

// El detalle se concentra en la moto encuadrada. La pantalla se dibuja
// después del carenado para ver los mandos y el casco a través de ella.
function screen(batch) {
  const geo=batch.geometry, {finish,position,normal}=geo.attributes;
  const index=geo.index.array, opaque=[],glass=[];
  for(let i=0;i<index.length;i+=3){
    const target=Math.abs(finish.getX(index[i])-.95)<.0001 ? glass:opaque;
    target.push(index[i],index[i+1],index[i+2]);
  }
  geo.setIndex(opaque);
  const lens=new THREE.BufferGeometry();
  lens.setAttribute("position",position);
  lens.setAttribute("normal",normal);
  lens.setIndex(glass);
  const mat=new THREE.MeshPhongMaterial({color:0x394551,shininess:170,specular:0xeff5ff,
    side:THREE.DoubleSide,transparent:true,opacity:.32,depthWrite:false});
  mat.forceSinglePass=true;
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
      vec3 v=normalize(vViewPosition);
      vec3 env=inverseTransformDirection(reflect(-v,normal),viewMatrix);
      float rim=pow(1.-abs(dot(v,normal)),3.);
      float reflection=smoothstep(.03,.16,env.y);
      outgoingLight+=vec3(.11,.18,.26)*reflection+vec3(.67,.75,.9)*rim;
      diffuseColor.a=clamp(.19+.15*reflection+.7*rim,0.,.9);
      #include <opaque_fragment>
    `);
  };
  const mesh=new THREE.InstancedMesh(lens,mat,batch.instanceMatrix.count);
  mesh.name="Cúpula de policarbonato";
  mesh.instanceMatrix=batch.instanceMatrix;
  mesh.frustumCulled=false;
  batch.add(mesh);
  return mesh;
}
// Siluetas orientativas por constructor. Las cotas del basculante, los dos
// ejes, los apoyos del piloto y la pantalla son comunes para evitar saltos
// al cambiar de nivel de detalle. El carenado cambia en el mismo lote.
const profiles={
  ducati_lenovo:[.014,.024,.021,-.005], gresini:[.014,.024,.021,-.005], vr46:[.014,.024,.021,-.005],
  aprilia_racing:[.045,.011,-.049,.021], trackhouse:[.045,.011,-.049,.021],
  redbull_ktm_factory:[-.021,.042,-.024,-.023], redbull_ktm_tech3:[-.021,.042,-.024,-.023],
  monster_yamaha:[.014,-.023,.013,.024], pramac_yamaha:[.014,-.023,.013,.024],
  honda_hrc:[-.028,-.015,-.026,.018], honda_lcr:[-.028,-.015,-.026,.018],
};
function fairing(roster){
  const values=new Float32Array(48*4);
  roster.slice(0,48).forEach(({info},i)=>{
    const shape=profiles[info.teamLogoId];
    if(shape)values.set(shape,i*4);
  });
  return {uniforms:{bikeShape:{value:values}},header:"uniform vec4 bikeShape[48];\n",position:`
    if(rig.z==0. && position.y>.57) {
      vec4 shape=bikeShape[int(min(47.,motion.z))];
      float wing=smoothstep(.15,.256,abs(position.z));
      float nose=smoothstep(.47,.80,position.x)*smoothstep(.59,.75,position.y);
      float shoulder=smoothstep(.38,.66,position.x)*smoothstep(.60,.71,position.y);
      float tail=smoothstep(.52,.9,-position.x)*smoothstep(.66,.79,position.y);
      transformed.x+=shape.x*nose-shape.z*tail;
      transformed.z+=sign(position.z)*wing*shoulder*shape.y;
      transformed.y+=shape.w*(tail-wing*shoulder)+shape.x*nose*.42;
    }
  `};
}
// Alinear la rotulación con la superficie plana que queda detrás de las
// dos branquias. La tinta gira con la pieza sin atravesar los canales.
const decals=[[.152,.531,.278,11],[.077,.247,.421,9]];
export const raceKit={mechanics,screen,bikeColor,capColor,finishPrototype,fairing,decals};
