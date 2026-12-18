import * as THREE from "three";
import { faces, paintTexture } from "../jerez/kit.js";
import { sample } from "./course.js";

export function asphaltMaterial(map,moisture) {
  map.anisotropy=8;
  const mat = new THREE.MeshPhongMaterial({
    map,bumpMap:map,bumpScale:.007,side:THREE.DoubleSide,vertexColors:true,
    specular:0x343b46,shininess:18,
  });
  mat.onBeforeCompile = shader => {
    shader.uniforms.wetTrack = moisture;
    shader.fragmentShader = "uniform vec3 wetTrack;\n" + shader.fragmentShader.replace("#include <map_fragment>", `
      #include <map_fragment>
      vec2 m = vMapUv * vec2(14.5,32.);
      float edge = smoothstep(.33,.51,abs(vMapUv.x-.5));
      float ripple = sin(m.y*.71+m.x*.9) * sin(m.x*3.1+m.y*.13);
      float fleck = .47+.25*sin(m.y*.45+sin(m.x))+.28*ripple;
      // Microtextura del árido y betún que asoma en la trayectoria.
      vec3 grain = texture2D(map, vMapUv * vec2(3.21,4.43)+.217).rgb;
      diffuseColor.rgb = diffuseColor.rgb*.76 + grain*vec3(.39,.425,.465) + vec3(.009,.013,.015);
      // Betún patinado, árido fino y pasadas de la extendedora. Todas las
      // muestras están ligadas a la pista. Los mipmaps filtran las más finas.
      vec2 scuff=vec2(m.x+.027*sin(m.y*.5)+.013*sin(m.y*2.),m.y);
      float strip=texture2D(map,scuff*vec2(.73,.021)).g;
      float mottle=texture2D(map,scuff*vec2(.147,.033)+.132).r;
      float seam=abs(fract(scuff.x*.224+.015*mottle)-.5);
      float contrast=.98+1.83*(strip-.101)+1.4*(mottle-.086);
      float joint=1.-smoothstep(.0,.004+.65*fwidth(seam),seam);
      float coarse=texture2D(map,m*vec2(1.05,.84)+.281).r;
      diffuseColor.rgb*=vec3(1.097,1.048,.972)*(contrast+2.6*(coarse-.089)-.17*joint);
      float wet = wetTrack.x;
      float puddle = smoothstep(.44,.94,fleck+.29*edge) * wet;
      float marbles = smoothstep(.96,1.,fract(sin(dot(floor(m*25.),vec2(17.,29.)))*751.3));
      float fine = 1.-smoothstep(2.,11.,vViewPosition.z);
      diffuseColor.rgb *= 1. + .049*ripple + .09*edge - .24*marbles*edge*fine;
      diffuseColor.rgb *= 1.-.41*wet-.19*puddle;
      float skyLight = pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),4.);
      diffuseColor.rgb += vec3(.32,.43,.54)*skyLight*(wet*.33+puddle*.38);
      if(wetTrack.y>.01 && fine>0.) {
        vec2 g=m*3.4;
        float age=fract(wetTrack.z*3. + fract(sin(dot(floor(g),vec2(19.,127.)))*914.));
        diffuseColor.rgb += .047*wetTrack.y*fine*(1.-age)*(1.-smoothstep(.0,.075,abs(length(fract(g)-.5)-age*.46)));
      }
    `);
  };
  return mat;
}

export function tyreMarks(scene,course,paint,count,braking,exits){
  const W=course.world,LENGTH=course.lengthM,lines=course.line;
  // Marcas de frenada con pequeños desplazamientos entre pasadas.
  for(const [end,side,span] of braking) {
    for(let j=0;j<9;j++){
      const o=side*(2.5+.32*j), len=span*(.42+.47*Math.sin(j*8.2)**2);
      for(let k=0;k<8;k++){
        const d=end-len*(1-k/8)+j*1.35;
        const pos=k=>o-side*.66*(k/8)**2+.08*Math.sin(j+k*.6);
        const c=k<2 || k>=7 ? 0x66696c : 0x44484d;
        paint.quad(W(d,pos(k),.009),W(d,pos(k)+.055,.009),W(d+len/8,pos(k+1)+.055,.009),W(d+len/8,pos(k+1),.009),c);
      }
    }
  }
  // El caucho a la salida de las horquillas sigue el arco de aceleración.
  // Se emplean las mismas estaciones que la calzada para que las marcas
  // también apoyen sobre una rasante que cambia.
  const rubber=faces();
  for(const [start,span,sign] of exits){
    const step=LENGTH/count;
    for(let j=0;j<7;j++){
      const origin=Math.ceil((start+j*2)/step)*step;
      const end=origin+span*(.61+.28*Math.sin(j*3.93)**2);
      const mark=(d,side)=>{
        const line=sample(lines,d/LENGTH);
        const f=(d-origin)/(end-origin);
        const arc=(.34+.31*j)*(.16+.96*Math.sin(Math.PI*f))+.18*Math.sin(f*6+j);
        const width=(.045+.055*Math.cos(1.33*j)**2)*Math.sin(Math.PI*f);
        return W(d,line-sign*arc+side*width,.014);
      };
      for(let d=origin;d+step<end;d+=step){
        rubber.quad(mark(d,-1),mark(d,1),mark(d+step,1),mark(d+step,-1),0x111823);
      }
    }
  }
  rubber.finish(scene,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,vertexColors:true,
    transparent:true,depthWrite:false,opacity:.23}),"Huellas de aceleración",false,false,320);
}

export function catchFence(){
  return paintTexture(128,128,(c,w,h)=>{
    c.strokeStyle="rgba(64,78,88,.78)";c.lineWidth=1.5;
    for(let a=-128;a<=256;a+=12){
      c.beginPath();c.moveTo(a,0);c.lineTo(a+128,128);c.moveTo(a,0);c.lineTo(a-128,128);c.stroke();
    }
  });
}
