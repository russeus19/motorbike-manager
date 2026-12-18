import * as THREE from "three";
import { environment, horizon, pave as finishRoad, glazing as glass } from "../common/photometry.js";
import { ORIGIN } from "./axis.js";
import { profiles } from "./elevation.js";

// Luz otoñal de primera hora de la tarde. El disco de la panorámica y el reflejo
// del pavimento comparten el eje de la luz direccional de la pista.
export const daylight=new THREE.Vector3(.18,.514,.84).normalize();
export function skyDome(textures){
  return (scene,moisture,sunlight)=>{
    const n=profiles[0].length;
    const ridges=new THREE.DataTexture(new Uint8Array(profiles[0].flatMap((t,i)=>
      [Math.round(t*.5),Math.round(profiles[1][i]*.5)])),n,1,THREE.RGFormat);
    ridges.minFilter=ridges.magFilter=THREE.LinearFilter;
    ridges.wrapS=THREE.RepeatWrapping;ridges.needsUpdate=true;
    const mat=new THREE.ShaderMaterial({
      depthWrite:false,side:THREE.BackSide,
      uniforms:{...environment(textures,moisture),sun:{value:sunlight},ridges:{value:ridges}},
      vertexShader:`
        varying vec3 ray;
        void main(){
          ray=position;
          vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
          gl_Position=p.xyww;
        }`,
      fragmentShader:horizon+`
        varying vec3 ray;
        uniform vec3 sun;
        uniform sampler2D ridges;
        void main(){
          vec3 n=normalize(ray);
          vec3 color=radiance(n);
          float angle=atan(n.z,n.x)*.159154943;
          vec2 rise=texture2D(ridges,vec2(angle+.00078125,.5)).rg*.051-vec2(.00039,.00007)*cameraPosition.y;
          float s=clamp(dot(n,sun),0.,1.);
          float edge=max(.0006,fwidth(n.y));
          float distant=1.-smoothstep(rise.y-edge,rise.y+edge,n.y);
          float ridge=1.-smoothstep(rise.x-edge,rise.x+edge,n.y);
          vec3 sierra=mix(vec3(.286,.374,.47),vec3(.525,.634,.719),smoothstep(.0,.077,n.y+.015));
          // Con la cámara elevada, disolver el pie de la sierra en la niebla
          // que vela el relieve local. Así no se perfila una segunda línea de horizonte.
          float lift=smoothstep(10.,44.,cameraPosition.y);
          color=mix(color,sierra,(distant*.32+ridge*.43)*(1.-weather.y*.92)*(1.-lift));
          color+=vec3(1.,.823,.614)*(.11*pow(s,14.)+.266*pow(s,133.)+.491*pow(s,537.)+1.8*pow(s,13214.))*(1.-weather.y);
          gl_FragColor=vec4(color,1.);
          #include <colorspace_fragment>
        }`,
    });
    const dome=new THREE.Mesh(new THREE.SphereGeometry(1,36,22),mat);
    // El vértice fija z = w. Con la prueba de profundidad activa, solo se
    // calcula el cielo donde no hay opacos. La lluvia y las redes van después.
    dome.renderOrder=3;dome.frustumCulled=false;dome.name="Sierra de Cheste";
    scene.add(dome);
    mat.addEventListener("dispose",()=>{
      ridges.dispose();
      for(const key of ["clear","cloud","region","limestone","meadow"])textures[key]?.dispose();
    });
  };
}

export const pave=(mat,textures,moisture)=>finishRoad(mat,textures,moisture,daylight);
export const glazing=(scene,textures,moisture)=>
  glass(scene,textures,moisture,ORIGIN,"Galería acristalada y torre · Cheste");

export function waterMaterial({clear,cloud,detail},moisture,shore){
  return new THREE.ShaderMaterial({
    side:THREE.DoubleSide,
    uniforms:{...environment({clear,cloud},moisture),grain:{value:detail},shore:{value:shore},sun:{value:daylight},
      shoreOrigin:{value:new THREE.Vector2(ORIGIN[0]-354,ORIGIN[1]-160)}},
    vertexShader:`
      varying vec3 point;
      void main(){
        point=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:horizon+`
      uniform sampler2D grain,shore;
      uniform vec2 shoreOrigin;
      uniform vec3 sun;
      varying vec3 point;
      void main(){
        vec3 eye=normalize(cameraPosition-point);
        float t=weather.z*.035;
        vec2 p=point.xz;
        vec2 a=texture2D(grain,p*vec2(.055,.13)+vec2(t,-t*.47)).rg;
        vec2 b=texture2D(grain,p.yx*vec2(.067,.041)+vec2(-t,.23*t)).gb;
        vec2 rippleWind=vec2(dot(p,vec2(.92,.33)),dot(p,vec2(-.33,.92)));
        float breeze=texture2D(grain,rippleWind*vec2(.0127,.025)+vec2(-t*.11,.08*t)).g;
        vec2 ripples=(a+b-.88)*(.134+.18*weather.y)*(.63+breeze);
        ripples+=vec2(.019,.011)*sin(.918*rippleWind.x+1.86*rippleWind.y-11.*t+breeze*12.);
        vec3 normal=normalize(vec3(ripples.x,1.,ripples.y));
        vec3 ray=reflect(-eye,normal);
        float light=pow(max(0.,dot(ray,sun)),957.);
        float edge=pow(1.-clamp(dot(eye,normal),0.,1.),4.);
        vec3 reflected=mix(vec3(.122,.142,.093),radiance(ray),smoothstep(.032,.132,ray.y));
        float d=15.*texture2D(shore,(p-shoreOrigin)/vec2(128.,96.)).r;
        vec3 deep=vec3(.008,.088,.113);
        vec3 bed=vec3(.088,.209,.164);
        vec3 base=mix(bed,deep,1.-exp(-d*.36));
        base*=.378+.67*breeze+.47*a.g+.32*b.r;
        float shade=smoothstep(.04,1.67,d+ripples.y*6.);
        reflected=mix(vec3(.048,.061,.055),reflected,smoothstep(.05,3.98,d+ripples.x*4.));
        vec3 color=mix(base,reflected,.062+.015*breeze+.72*edge)+light*(1.-weather.y);
        color*=.39+.61*shade;
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
}
