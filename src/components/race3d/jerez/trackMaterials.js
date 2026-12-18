import * as THREE from "three";
import { paintTexture, randomFrom } from "./kit.js";

function surface(key,mineral,body,uniforms={},header=""){
  const mat=new THREE.MeshLambertMaterial({map:mineral,side:THREE.DoubleSide,vertexColors:true});
  mat.customProgramCacheKey=()=>"jerez-"+key;
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.fragmentShader=header+"\n"+shader.fragmentShader.replace("#include <map_fragment>",body);
  };
  return mat;
}

// El árido se dibuja una vez. Los guijarros que cruzan el borde se repiten
// en el lado opuesto para que la textura no tenga juntas al verla de cerca.
function aggregate(){
  const rand=randomFrom(19841);
  return paintTexture(512,512,c=>{
    c.fillStyle="#917452";c.fillRect(0,0,512,512);
    for(let i=0;i<12600;i++){
      const x=rand()*512,y=rand()*512,w=1.6+rand()*4.6,h=w*(.46+.47*rand()),angle=rand()*Math.PI;
      const tint=Math.floor(119+rand()*113);
      const col="rgb("+tint+","+(tint-6)+","+(tint-15)+")";
      const rock=(u,v)=>{
        c.fillStyle="#382c258c";c.beginPath();c.ellipse(u-.95,v+1,w+.6,h+.3,angle,0,6.284);c.fill();
        c.fillStyle=col;c.beginPath();c.ellipse(u,v,w,h,angle,0,6.284);c.fill();
        c.fillStyle="#fffee13d";c.beginPath();c.ellipse(u+.29,v-.59,w*.78,h*.58,angle,0,6.284);c.fill();
      };
      rock(x,y);
      const offX=x<10?512:x>502?-512:0,offY=y<10?512:y>502?-512:0;
      if(offX)rock(x+offX,y);
      if(offY)rock(x,y+offY);
      if(offX && offY)rock(x+offX,y+offY);
    }
  });
}

export function runOffMaterial({mineral,detail}){
  const stones=aggregate();
  const mat=surface("grava",mineral,`
    vec2 p=vMapUv;
    float variance=texture2D(grain,p/vec2(23.,17.)).g;
    float spot=texture2D(map,p*.155).r;
    float fines=texture2D(map,p*vec2(.064,.375)+.27).g;
    vec3 chips=texture2D(pebbles,p*.43).rgb;
    // Surcos paralelos al eje, interrumpidos por el rodillo de mantenimiento.
    float spread=1.-smoothstep(.10,.29,fwidth(p.y));
    float tooth=sin(24.4*(p.y+.15*sin(.118*p.x))+1.2*fines)*.074*spread;
    float rake=fract(p.y*.306+.006*p.x+.13*variance);
    float rut=exp(-1740.*pow(abs(rake-.21),2.))+exp(-2190.*pow(abs(rake-.76),2.));
    float trackMix=1.+.69*(spot-.582)+.39*(variance-.48)+.28*(fines-.58)+tooth-.095*rut;
    vec3 base=vec3(.62)+.93*chips;
    float edge=1.-smoothstep(0.,.97,p.y);
    diffuseColor.rgb*=base*(trackMix-.13*edge);
  `,{pebbles:{value:stones},grain:{value:detail}},"uniform sampler2D pebbles,grain;");
  mat.addEventListener("dispose",()=>stones.dispose());
  return mat;
}

export function paintMaterial({mineral},wear=.61){
  return surface("pintura",mineral,`
    vec2 p=vMapUv;
    float scratch=texture2D(map,p*vec2(.46,2.4)).r;
    float chip=texture2D(map,p*4.65+.285).r;
    float mottle=texture2D(map,p*.324+.123).r;
    float old=smoothstep(.12,.43,.75-scratch)*smoothstep(.31,.59,.97-mottle);
    float scale=1.+.39*(chip-.58)+.59*(scratch-.58)+.48*(mottle-.58);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.078,.074,.069),old*wear)*scale;
  `,{wear:{value:wear}},"uniform float wear;");
}

export function shoulderMaterial({mineral,detail,turf}){
  return surface("arcen",mineral,`
    vec2 p=vMapUv;
    float a=texture2D(map,p*.39).r;
    float b=texture2D(map,p*.083).r;
    float blades=texture2D(cuttings,p*1.41).r;
    float tufts=texture2D(grass,p*.16).g;
    float yellow=smoothstep(.31,.67,a*.49+b*.25+.28*blades+.31*tufts);
    vec3 dry=mix(vec3(.49,.54,.32),vec3(1.,.89,.81),yellow);
    diffuseColor.rgb*=dry*(1.+.85*(a-.58)+1.15*(blades-.46)+1.33*(tufts-.18));
  `,{cuttings:{value:detail},grass:{value:turf}},"uniform sampler2D cuttings,grass;");
}

export function safetyMaterial({mineral},concrete){
  const mat=surface(concrete?"muro":"neumatico",mineral,`
    vec2 p=vMapUv;
    float g=texture2D(map,p*vec2(.19,.62)).r;
    float surface=texture2D(map,p*vec2(1.09,1.28)).r;
    float streak=texture2D(map,p*vec2(.43,.11)).r;
    float height=clamp(p.y,0.,1.);
    float vertical=1.-smoothstep(.0,.025+fwidth(p.x),abs(fract(p.x*.212)-.5)*4.72);
    float rim=1.-smoothstep(.0,.068+fwidth(p.y),1.-height);
    float illum=.71+.29*smoothstep(.0,.28,height)+.36*(g-.58)+.19*(surface-.57)
      +.24*(streak-.58)-.23*vertical+.19*rim;
    #ifdef TYRE_BARRIER
      float x=fract(p.x*1.49);
      float y=fract(p.y*4.02);
      float fade=1.-smoothstep(.04,.26,fwidth(p.x));
      float rib=pow(abs(x-.5)*2.,4.);
      float join=pow(abs(y-.5)*2.,6.);
      float fastener=length(vec2((x-.5)*.665,(y-.5)*.246));
      float pin=1.-smoothstep(.006,.016+fwidth(p.x),fastener);
      illum*=1.+(.16-.37*rib-.17*join-.39*pin+.039*sin(x*6.28))*fade;
    #endif
    diffuseColor.rgb*=illum;
  `);
  if(!concrete)mat.defines={TYRE_BARRIER:1};
  return mat;
}
