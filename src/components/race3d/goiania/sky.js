import * as THREE from "three";
import { oppositeStands } from "./reflection.js";
import { faces, randomFrom } from "../jerez/kit.js";

// Los dos hemisferios están empaquetados en WebP. Cielo, ventanales y
// asfalto mojado consultan el mismo campo de luz en coordenadas mundiales.
export function loadSkies(tile){
  const cumulus=tile(new URL("./cumulus.webp",import.meta.url),"#a2bdd6");
  const nimbus=tile(new URL("./nimbus.webp",import.meta.url),"#8c98a5");
  cumulus.wrapT=nimbus.wrapT=THREE.ClampToEdgeWrapping;
  const region=tile(new URL("./cerrado.webp",import.meta.url),"#596936");
  region.wrapS=region.wrapT=THREE.ClampToEdgeWrapping;
  // Muestra de asfalto de dos metros en espacio lineal. Se empaquetan
  // altura, albedo con oclusión y rugosidad en los canales R, G y B.
  const aggregate=tile(new URL("./aggregate.webp",import.meta.url),"#7e7880");
  aggregate.colorSpace=THREE.NoColorSpace;
  aggregate.repeat.set(7.25,15);
  return {cumulus,nimbus,region,aggregate};
}

export const daylight=new THREE.Vector3(-.472,.742,-.478).normalize();
const environment=`
  uniform sampler2D cumulus;
  uniform sampler2D nimbus;
  uniform vec3 weather;
  vec3 clouds(vec3 ray) {
    float h=max(.0,ray.y);
    float u=.225-atan(ray.z,ray.x)*.15915494;
    float v=.63661977*asin(clamp(h,.0,.99997));
    float humid=clamp(.17+max(weather.x*.46,weather.y)*.87,0.,1.);
    vec3 clear=texture2D(cumulus,vec2(u,v)).rgb;
    vec3 low=texture2D(nimbus,vec2(u+.156,v)).rgb;
    vec3 sky=mix(clear*vec3(.95,1.08,1.05),low,humid);
    sky+=.067*vec3(.8,.96,1.)*exp(-h*2.35);
    sky=mix(sky,vec3(dot(low,vec3(.24,.58,.18)))*vec3(.92,1.,1.14),humid*.52);
    vec3 mist=mix(vec3(.64,.766,.86),vec3(.315,.39,.468),humid);
    return mix(mist,sky,smoothstep(.0,.175,h));
  }
`;
function skyUniforms({cumulus,nimbus},weather){
  return {cumulus:{value:cumulus},nimbus:{value:nimbus},weather};
}
export function skyDome(textures){
  return (scene,moisture,sunlight)=>{
    const mat=new THREE.ShaderMaterial({
      side:THREE.BackSide,depthTest:false,depthWrite:false,
      uniforms:{...skyUniforms(textures,moisture),sun:{value:sunlight}},
      vertexShader:`
        varying vec3 ray;
        void main(){
          ray=position;
          vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
          gl_Position=p.xyww;
        }`,
      fragmentShader:environment+`
        varying vec3 ray;
        uniform vec3 sun;
        void main(){
          vec3 n=normalize(ray);
          vec3 sky=clouds(n);
          float s=max(0.,dot(n,sun));
          sky+=vec3(1.,.945,.84)*(.081*pow(s,16.)+.42*pow(s,980.))*(1.-weather.y);
          gl_FragColor=vec4(sky,1.);
          #include <colorspace_fragment>
        }`,
    });
    const dome=new THREE.Mesh(new THREE.SphereGeometry(1,32,16),mat);
    dome.name="Cielo del Cerrado";dome.frustumCulled=false;dome.renderOrder=-100;
    scene.add(dome);
    mat.addEventListener("dispose",()=>{
      textures.cumulus?.dispose();
      textures.nimbus?.dispose();
      textures.region?.dispose();
    });
  };
}

export function glassFacade(scene,textures,moisture,course){
  const glass=faces(),rand=randomFrom(709);
  const pane=(a,b,c,d,base=0x304355)=>{
    const shade=new THREE.Color(base).multiplyScalar(.77+rand()*.41);
    glass.quad(a,b,c,d,shade,[0,0,1,0,1,1,0,1]);
  };
  function finish(){
    const mat=new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,
      shininess:117,specular:0x8794a2});
    const facade=oppositeStands(course);
    mat.addEventListener("dispose",()=>facade.opposite.value.dispose());
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,skyUniforms(textures,moisture),facade);
      shader.vertexShader="varying vec3 panel; varying vec2 pane;\n"+shader.vertexShader.replace(
        "#include <begin_vertex>","#include <begin_vertex>\n panel=position; pane=uv;");
      shader.fragmentShader=environment+"varying vec3 panel; varying vec2 pane; uniform vec2 start; uniform sampler2D opposite;\n"+
        shader.fragmentShader.replace("#include <opaque_fragment>",`
          vec3 eye=normalize(vViewPosition);
          vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
          ray.y+=.0041*sin(pane.x*5.)+.0038*sin(5.*pane.y);
          ray.x+=.0032*sin(5.3*pane.x+.93*pane.y);
          float depth=(panel.z-start.y)/max(-ray.z,.034);
          vec3 at=panel+ray*depth;
          vec2 uv=vec2((at.x-start.x)/1280.,(at.y+1.7)/50.);
          vec4 stands=texture2D(opposite,uv);
          float coverage=stands.a*(1.-smoothstep(421.,731.,depth))*smoothstep(.0,.11,-ray.z);
          vec3 sky=clouds(normalize(ray));
          float grade=smoothstep(-.23,.155,ray.y);
          vec3 land=mix(vec3(.085,.102,.127),stands.rgb,.27+.73*grade);
          vec3 reflected=mix(sky,land*(.96-.38*weather.y),coverage);
          reflected*=.91+.14*sin(1.71*floor((panel.x+pane.x*1.72)*.554));
          float edge=pow(1.-abs(dot(eye,normal)),3.);
          float rim=smoothstep(.002,.021,min(pane.x,1.-pane.x));
          float sill=smoothstep(.001,.043,min(pane.y,1.-pane.y));
          outgoingLight=outgoingLight*.34+reflected*(.45+.36*edge)*vec3(.73,.911,1.);
          outgoingLight*=.73+.27*rim*sill;
          #include <opaque_fragment>
        `);
    };
    glass.finish(scene,mat,"Muro cortina · Control y boxes",false,true,927);
  }
  return {pane,finish};
}

export function refineAsphalt(mat,textures,moisture){
  if(textures.aggregate){
    mat.bumpMap=textures.aggregate;
    mat.bumpScale=.0037;
  }
  const original=mat.onBeforeCompile.bind(mat);
  mat.customProgramCacheKey=()=>"asfalto-goiania";
  mat.onBeforeCompile=shader=>{
    original(shader);
    Object.assign(shader.uniforms,skyUniforms(textures,moisture));
    shader.fragmentShader=environment+shader.fragmentShader
      .replace("#include <specularmap_fragment>",`
        #include <specularmap_fragment>
        vec3 aggregate=texture2D(bumpMap,vBumpMapUv).rgb;
        float contact=1.-smoothstep(3.,16.,vViewPosition.z);
        vec2 q=vec2(m.x,m.y*.914);
        float blend=texture2D(map,q*vec2(.123,.041)).g;
        float polish=texture2D(bumpMap,q*vec2(.123,.062)).b;
        float tar=texture2D(bumpMap,q*.184+.138).g;
        float surface=.89+2.55*(aggregate.g-.47)*contact+.75*(tar-.47)+
          .53*(polish-.502)+.86*(blend-.093);
        diffuseColor.rgb*=max(.4,surface);
        specularStrength*=clamp(1.05-3.1*(aggregate.b-.502)-1.9*(polish-.502),.28,1.66);
      `)
      .replace("#include <opaque_fragment>",`
      if(weather.x>.01){
        vec3 eye=normalize(vViewPosition);
        vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
        vec3 glow=clouds(ray);
        float glancing=pow(1.-abs(dot(eye,normal)),3.);
        outgoingLight=mix(outgoingLight,glow*(.71-.28*weather.y),glancing*weather.x*.56);
      }
      #include <opaque_fragment>
    `);
  };
}
