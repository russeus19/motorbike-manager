import * as THREE from "three";
import { faces, randomFrom } from "../jerez/kit.js";
import { ORIGIN } from "./axis.js";
import { profiles } from "./elevation.js";

// Luz otoñal de primera hora de la tarde. El disco de la panorámica y el reflejo
// del pavimento comparten el eje de la luz direccional de la pista.
export const daylight=new THREE.Vector3(.18,.514,.84).normalize();
const horizon=`
  uniform sampler2D cleanSky,stormSky;
  uniform vec3 weather;
  vec3 radiance(vec3 ray){
    float a=atan(ray.z,ray.x)*.159154943;
    float h=asin(clamp(ray.y,0.,.99999))*.636619772;
    float v=h+0.5963203*h*(1.-h);
    // El acimut vuelve de media vuelta a menos media vuelta. Descontar
    // ese salto de los gradientes evita una línea clara en la recta de C7.
    vec2 da=vec2(dFdx(a),dFdy(a));
    da=round(da)-da;
    vec3 clear=textureGrad(cleanSky,vec2(.8167435-a,v),vec2(da.x,dFdx(v)),vec2(da.y,dFdy(v))).rgb;
    vec3 cloud=textureGrad(stormSky,vec2(.33-a,h),vec2(da.x,dFdx(h)),vec2(da.y,dFdy(h))).rgb;
    float amount=clamp(.035+max(weather.y*.961,weather.x*.54),0.,1.);
    float zenith=smoothstep(.011,.279,h)*(1.-smoothstep(.415,.887,clear.r));
    vec3 azul=clear*mix(vec3(.883,1.012,1.028),vec3(.436,.828,1.378),zenith);
    vec3 sky=mix(azul,cloud*vec3(.69,.792,.868),amount);
    vec3 haze=mix(vec3(.643,.777,.887),vec3(.328,.385,.442),amount);
    return mix(haze,sky,smoothstep(-.02,.148,h));
  }
`;
function environment({clear,cloud},weather){
  return {cleanSky:{value:clear},stormSky:{value:cloud},weather};
}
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

export function pave(mat,textures,moisture){
  if(textures.surface){
    mat.bumpMap=textures.surface;
    mat.bumpScale=.0032;
  }
  mat.color.setRGB(.925,.947,.938);
  const old=mat.onBeforeCompile.bind(mat);
  mat.customProgramCacheKey=()=>"valencia-firme";
  mat.onBeforeCompile=shader=>{
    old(shader);
    Object.assign(shader.uniforms,environment(textures,moisture),{keySun:{value:daylight}});
    shader.fragmentShader=horizon+"uniform vec3 keySun;\n"+shader.fragmentShader
      .replace("#include <specularmap_fragment>",`
        #include <specularmap_fragment>
        vec3 aggregate=texture2D(bumpMap,vBumpMapUv).rgb-.50196;
        vec2 shift=vec2(m.x+.04*sin(.17*m.y),m.y);
        vec3 patches=texture2D(bumpMap,shift*vec2(.068,.042)).gbr-.50196;
        vec3 fineRoad=texture2D(bumpMap,mat2(.29,.18,-.18,.29)*shift).gbr-.50196;
        float contact=1.-smoothstep(3.,21.,vViewPosition.z);
        float flecks=1.+1.68*aggregate.g*(.38+.62*contact)+.73*fineRoad.r+.54*patches.r;
        float sheen=1.-min(1.,abs(m.x)*.14);
        diffuseColor.rgb*=clamp(flecks,.43,1.7);
        specularStrength*=clamp(1.13-2.8*aggregate.b-1.42*patches.g+.22*sheen,.26,1.64);
      `)
      .replace("#include <opaque_fragment>",`
        vec3 eye=normalize(vViewPosition);
        vec3 reflected=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
        float glancing=pow(max(0.,1.-abs(dot(eye,normal))),3.);
        float hot=pow(max(0.,dot(reflected,keySun)),19.);
        // A ras de suelo la contribución del cielo y el sol no debe tapar
        // las pasadas de la extendedora ni las huellas en la entrada a C1.
        float sunGlare=pow(max(0.,dot(reflected,normalize(vec3(keySun.x,.13,keySun.z)))),39.);
        vec3 atmosphere=vec3(.037,.046,.065)+vec3(.162,.143,.123)*sunGlare;
        float falloff=smoothstep(2.,24.,vViewPosition.z)*(1.-weather.y);
        float response=clamp(.17+1.02*specularStrength+1.42*(diffuseColor.r-.13),.24,1.58);
        outgoingLight+=atmosphere*glancing*response*falloff;
        outgoingLight+=vec3(.168,.146,.124)*glancing*hot*response*(1.-weather.y);
        if(weather.x>.01){
          vec3 glow=radiance(reflected);
          outgoingLight=mix(outgoingLight,glow*(.71-.28*weather.y),glancing*weather.x*.57);
        }
        #include <opaque_fragment>
      `);
  };
}

// Las bandas acristaladas tienen montantes reales y una reflexión direccional
// de las lomas y el cielo. El sombreado se oscurece al entrar bajo el voladizo.
export function glazing(scene,textures,moisture){
  const glass=faces(),rand=randomFrom(946);
  function pane(a,b,c,d,base=0x203949){
    glass.quad(a,b,c,d,new THREE.Color(base).multiplyScalar(.77+rand()*.45),[0,0,1,0,1,1,0,1]);
  }
  function finish(){
    const mat=new THREE.MeshPhongMaterial({side:THREE.DoubleSide,vertexColors:true,
      specular:0x96a6af,shininess:113});
    mat.customProgramCacheKey=()=>"valencia-cristal";
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,environment(textures,moisture),{start:{value:new THREE.Vector2(...ORIGIN)}});
      shader.vertexShader="varying vec3 panel; varying vec2 pane;\n"+shader.vertexShader.replace(
        "#include <begin_vertex>","#include <begin_vertex>\n panel=position; pane=uv;");
      shader.fragmentShader=horizon+"varying vec3 panel; varying vec2 pane; uniform vec2 start;\n"+
        shader.fragmentShader.replace("#include <opaque_fragment>",`
          vec3 eye=normalize(vViewPosition);
          vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
          ray.y+=.0037*sin(pane.x*5.)+.002*sin(pane.y*9.);
          float k=panel.x-start.x+(panel.z-start.y+310.)*ray.x/max(.07,-ray.z);
          float tree=.036+.009*sin(k*.026)+.003*cos(k*.73);
          vec3 ridge=mix(vec3(.048,.068,.071),vec3(.21,.207,.19),smoothstep(-.032,tree,ray.y));
          vec3 sky=mix(ridge,radiance(ray),smoothstep(tree-.003,tree+.004,ray.y));
          float edge=pow(1.-abs(dot(eye,normal)),3.);
          float rim=smoothstep(.004,.029,min(pane.x,1.-pane.x))*smoothstep(.003,.051,min(pane.y,1.-pane.y));
          outgoingLight=outgoingLight*.38+sky*vec3(.645,.875,1.)*(.46+.33*edge)*(.87-.31*pane.y);
          outgoingLight*=.65+.35*rim;
          #include <opaque_fragment>
        `);
    };
    glass.finish(scene,mat,"Galería acristalada y torre · Cheste",false,true,1130);
  }
  return {pane,finish};
}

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
