import * as THREE from "three";
import { paintTexture, randomFrom } from "../jerez/kit.js";
import { ORIGIN, georeference } from "./axis.js";
import { perimeter, yellow, screens } from "./layout.js";

// Coordenadas de los parterres del interior de la pista. Los mismos límites
// sitúan las hileras de árboles y delimitan la tierra labrada en el mapa.
export const orchards=[
  [[-24,-301],[50,-340],[148,-372],[154,-353],[58,-320],[-16,-287]],
  [[-12,-165],[1,-193],[111,-207],[146,-207],[59,-166],[20,-161]],
  [[161,-229],[198,-276],[233,-278],[230,-255]],
  [[373,-150],[382,-191],[409,-181],[423,-144],[390,-138]],
  [[215,-16],[226,-43],[263,-54],[377,-49],[402,-35],[401,-16]],
  [[167,-155],[258,-195],[271,-198],[262,-154],[258,-72],[248,-86],[240,-132],[186,-139]],
];
const stadium=[[-484,-12],[-465,-111],[-405,-201],[-329,-259],[-179,-359],
  [-41,-429],[135,-446],[361,-454],[654,-457],[667,-414],[624,57],
  [408,59],[345,171],[-187,170],[-411,63],[-480,31]];
const patches=[
  [[-414,-26],[-364,-129],[-292,-162],[-257,-189],[-150,-158],[-150,-44],[-230,-22],[-359,-12]],
  [[-106,-130],[142,-127],[214,-112],[207,-81],[146,-76],[-87,-77],[-111,-91]],
  [[157,-311],[213,-325],[279,-318],[293,-267],[246,-241],[138,-199],[155,-226],[199,-276]],
  [[480,-83],[481,-196],[476,-254],[537,-333],[559,-365],[583,-372],[598,-341],[567,-225],[545,-85],[533,-47],[497,-34]],
  [[296,-155],[356,-204],[425,-194],[444,-151],[456,-103],[331,-94]],
  [[-80,-288],[5,-340],[86,-380],[143,-378],[178,-355],[53,-266],[-18,-247],[-75,-267]],
  [[-215,-67],[273,-60],[416,-41],[471,-75],[517,-120],[489,-24],[454,-6],[-205,-15]],
];
const infield=[
  [[-157,-60],[-113,-43],[-102,-58]],
  [[-139,-48],[52,-46],[80,-36],[194,-37],[211,-48],[222,-70],[215,-94],[204,-102],[165,-115],[151,-136],[128,-145]],
  [[-240,-269],[-119,-245],[-77,-218],[47,-206],[131,-212],[191,-243],[215,-257],[248,-258]],
  [[-179,-254],[-141,-205],[-131,-179],[-110,-159],[-88,-142],[-59,-137]],
  [[-272,22],[-193,26],[-111,22]],
  [[634,-414],[601,-27],[593,27],[477,35],[369,28],[295,19]],
  [[240,-67],[275,-65],[354,-62],[423,-56],[465,-48],[489,-60],[499,-125],[507,-216],[528,-281],[542,-298],[542,-272]],
  [[280,-59],[279,-130],[290,-185],[322,-207],[349,-242]],
  [[-9,-293],[42,-320],[136,-356],[228,-365],[297,-356],[348,-341],[357,-312],[332,-250]],
];
function fields(reduced){
  const rand=randomFrom(57084);
  // Mantener la misma delimitación de caminos y huertos en ambos tamaños.
  // El grano a pie de pista procede de los mapas de caliza y vegetación.
  const scale=reduced?.5:1;
  const texture=paintTexture(3072*scale,2048*scale,c=>{
    const x=2.4*scale,y=2.56*scale;
    c.setTransform(x,0,0,y,x*558,y*535);
    function fill(points,tone){
      c.beginPath();for(const [x,z] of points)c.lineTo(x,z);
      c.closePath();c.fillStyle=tone;c.fill();
    }
    function route(points,w,tone){
      c.beginPath();c.lineJoin="round";c.lineCap="round";
      for(const [x,z] of points)c.lineTo(x,z);
      c.strokeStyle=tone;c.lineWidth=w;c.stroke();
    }
    function speckle(x,z,w,h,color){
      c.fillStyle=color;c.beginPath();c.ellipse(x,z,w,h,-.38,0,6.284);c.fill();
    }
    function rect(x,y,w,h,tone){
      c.fillStyle=tone;c.fillRect(x,y,w,h);
    }
    c.save();
    fill(stadium,"#d1bfa6");c.clip();
    for(let i=0;i<1100;i++){
      const x=-480+rand()*1170,y=-428+rand()*612;
      speckle(x,y,rand()*19,rand()*11,rand()<.49?"#b9844126":"#88827319");
    }
    for(const boundary of patches){
      fill(boundary,"#6b833e");c.save();c.clip();
      const xx=boundary.map(v=>v[0]),yy=boundary.map(v=>v[1]);
      const l=Math.min(...xx),r=Math.max(...xx),t=Math.min(...yy),b=Math.max(...yy);
      for(let i=0;i<362;i++){
        const x=l+rand()*(r-l),y=t+rand()*(b-t);
        speckle(x,y,rand()*17,rand()*9,rand()<.49?"#ce935f41":"#37452224");
      }
      for(let z=t-35;z<b+9;z+=8.7)route([[l,z],[r,z+26]],4.66,"#dae3af12");
      c.restore();
    }
    rect(-204,9,626,173,"#9f9e96");
    rect(-315,16,75,94,"#adaba4");
    // La playa de grava llega al muelle. En el otro lado de la balsa la
    // vía de asistencia queda entre el borde de hormigón y la protección.
    fill([[-340,-68],[-320,-131],[-282,-145],[-231,-172],[-210,-165],[-181,-157],
      [-171,-151],[-166,-62],[-178,-45],[-230,-45],[-274,-47],[-306,-55]],"#b5afa0");
    route([[-297,-84],[-285,-76],[-227,-61],[-156,-60]],5.82,"#a4a39a");
    const back=[[-172,-37],[-209,-41],[-253,-40],[-274,-39],[-307,-43],[-320,-46],
      [-334,-53],[-347,-67],[-352,-78],[-353,-86],[-351,-97],[-342,-111],[-329,-124],
      [-309,-142],[-289,-156],[-272,-163],[-251,-175],[-231,-182],[-222,-182],
      [-190,-175],[-163,-169],[-157,-164],[-156,-146],[-160,-78],[-156,-60],[-159,-42],[-172,-37]];
    route(back,5.3,"#b8b29c");
    route(back,4.52,"#807e74");
    route(back,4.16,"#a4a49a");
    rect(-6,-45,208,19,"#a4a49d");
    for(const p of orchards){
      fill(p,"#ae8b63");c.save();c.clip();
      for(let i=-401;i<216;i+=4)route([[-245,i],[628,i-23]],1.73,"#5a351c35");
      c.restore();
    }
    for(const line of [perimeter,yellow,screens,...infield]){
      route(line,10.76,"#baac8ba8");
      route(line,7.44,"#676864");
      route(line,7.13,"#dbd6bc");
      route(line,6.45,"#969792");
      route(line,5.63,"#9f9e9a");
      route(line,2.7,"#91948e88");
    }
    // Ramales asfaltados del trazado corto. Las defensas del GP cierran
    // el paso a los enlaces en carrera. No modifican el eje de la vuelta.
    function branch(q){
      route(q,18.3,"#bdb49b");
      route(q,16.3,"#96948b");
      route(q,14.4,"#d1d1c5");
      route(q,13.4,"#767677");
      route(q,9.3,"#737374");
      route(q,5.1,"#707174");
    }
    branch([[435,-220],[497,-198],[523,-200],[536,-214],[541,-235],[561,-276]]);
    branch([[44,-227],[78,-234],[103,-254],[176,-359],[186,-380]]);
    branch([[-75,-159],[-43,-196],[6,-233]]);
    branch([[-171,-210],[-148,-219],[-134,-239],[-132,-252],[-143,-270],[-164,-284]]);
    route([[-396,-46],[-391,-35],[-385,-29],[-372,-22],[-248,-21],
      [-216,-23],[-154,-24],[-109,-12]],13.63,"#a7a195");
    branch([[-101,-178],[-88,-167],[-80,-139],[-92,-114],[-105,-97],[-104,-82],
      [-96,-74],[-76,-68],[181,-68],[198,-70],[208,-79],[211,-94],[206,-106],
      [193,-113],[156,-121],[138,-132],[131,-145],[142,-164],[174,-177],[237,-203],[257,-207],
      [277,-203],[275,-172],[261,-129],[259,-65],[276,-52],[403,-49],[467,-49],
      [487,-74],[506,-159],[516,-213],[542,-270]]);
    route([[296,-163],[315,-128],[337,-121],[412,-121],[451,-127],[448,-186]],9.3,"#b5b4ab");
    for(let i=0;i<20;i++)rect(71+i*6.37,-46,5.9,19,"#ababaa");
    for(let j=0;j<4;j++)for(let i=0;i<5;i++)rect(-215+i*7.7,-112+j*7.52,.23,5.63,"#e4e0c8");
    for(let x=-156;x<382;x+=12.2){
      rect(x,53,.17,93,"#c9c6b6");
      for(let z=59;z<137;z+=24)rect(x,z,12.2,.23,"#cbc8bb");
    }
    for(const z of [50,79,104,121,152]){
      route([[-207,z],[421,z]],10,"#898a86");
      for(let x=-189;x<389;x+=4)rect(x,z,2,.19,"#e1ddc2");
    }
    for(let j=0;j<32000;j++){
      const x=-538+rand()*1206,z=-484+rand()*711;
      rect(x,z,.1+rand()*6.41,.2+rand()*2.9,rand()<.5?"#fff4d10d":"#2722160e");
    }
    c.restore();
  });
  texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;
  texture.anisotropy=4;
  return texture;
}

export function fieldMaterial({meadow,turf,detail,mineral,region},shadows,reduced){
  // En un empate de profundidad a distancia prevalecen las marcas y el firme.
  const mat=new THREE.MeshLambertMaterial({
    map:fields(reduced),vertexColors:true,side:THREE.DoubleSide,depthFunc:THREE.LessDepth,
  });
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      region:{value:region},soil:{value:mineral},contactMap:{value:shadows.texture},
      grassMap:{value:meadow || turf},grain:{value:detail},georef:{value:new THREE.Vector4(...georeference)},
      origin:{value:new THREE.Vector2(...ORIGIN)},
    });
    shader.fragmentShader=`
      uniform sampler2D region,soil,contactMap,grassMap,grain;
      uniform vec4 georef;
      uniform vec2 origin;
    `+shader.fragmentShader.replace("#include <map_fragment>",`
      vec2 m=vec2(vMapUv.x,1.-vMapUv.y)*vec2(1280.,800.)-vec2(558.,535.);
      vec2 jitter=texture2D(soil,m*.052).rg+texture2D(grain,m*.19).rg-vec2(1.01);
      vec4 venue=texture2D(map,vMapUv+.00079*jitter);
      vec2 north=mat2(georef.z,georef.w,-georef.w,georef.z)*m;
      vec2 uvArea=georef.xy+north/4096.;
      vec3 blocks=texture2D(region,vec2(uvArea.x,1.-uvArea.y)).rgb;
      float farField=smoothstep(.435,.499,max(abs(uvArea.x-.5),abs(uvArea.y-.5)));
      vec3 city=mix(blocks,vec3(.16,.154,.101),farField);
      vec2 wp=m+origin;
      vec2 occ=vec2((wp.x-76.)/2048.,1.-wp.y/1792.);
      float shadow=texture2D(contactMap,occ).a;
      float grains=texture2D(grain,m*.224).r;
      float grit=texture2D(soil,m*.041).g;
      float warm=texture2D(soil,m*.00771).r;
      float shift=.49*(grains-.45)+.59*(grit-.565)+.48*(warm-.56);
      // En los arcenes se atenúa el color a medida que se acerca a la
      // parcela adyacente. El ruido y la siega usan la misma posición a
      // ambos lados del límite de geometría, sin costura al girar.
      float slope=1.-step(.4,vColor.g);
      float nearEdge=slope*smoothstep(.03,.61,vColor.r+.093*jitter.x);
      float plant=smoothstep(-.046,.043,venue.g-venue.r)*smoothstep(.049,.112,venue.g-venue.b);
      vec3 surfaceSoil=mix(city,venue.rgb,venue.a)*max(.37,1.+shift);
      float meadow=max(nearEdge,plant*venue.a);
      if(meadow>.01){
        float cuts=smoothstep(-.144,.092,sin(.61*m.y+.181*m.x+.027*jitter.x));
        vec3 blades=texture2D(grassMap,m*.3984).rgb-.502;
        vec2 harvest=texture2D(grassMap,mat2(.042,-.067,.067,.042)*m).gb-.502;
        float turf=texture2D(grassMap,m*.0181).r-.502;
        float dry=smoothstep(-.09,.39,turf*.61+harvest.x+.24*blades.r+.55*(warm-.56)+.073);
        vec3 color=mix(vec3(.103,.202,.045),vec3(.386,.341,.11),dry);
        float loam=smoothstep(.24,.56,abs(venue.r-venue.g)+.43*dry-.26*nearEdge);
        color=mix(color,venue.rgb,loam*.63);
        float grassLight=.935+.109*cuts+.21*shift+1.71*blades.g+.34*blades.b+.79*harvest.x;
        surfaceSoil=mix(surfaceSoil,color*max(.31,grassLight),meadow);
      }
      diffuseColor.rgb*=surfaceSoil*(1.-.59*shadow);
    `).replace("#include <color_fragment>",`
      diffuseColor.rgb*=vColor.g<.4 ? vec3(1.) : vColor.rgb;
    `);
  };
  mat.addEventListener("dispose",()=>shadows.texture.dispose());
  return mat;
}
