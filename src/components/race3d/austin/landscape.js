import * as THREE from "three";
import { randomFrom, sectors } from "../jerez/kit.js";
import { shadeField } from "../jerez/flora.js";
import { illuminate } from "../common/sky.js";
import { environment, horizon } from "../common/photometry.js";
import { ease, mix } from "../common/course.js";
import { ORIGIN, LENGTH } from "./axis.js";

export const daylight=new THREE.Vector3(.18,.57,.84).normalize();
export const groundUV=(x,z)=>[(x-76)/2048,1-z/1792];

function skyDome(textures){
  return (scene,moisture,sunlight)=>{
    const mat=new THREE.ShaderMaterial({
      depthWrite:false,side:THREE.BackSide,
      uniforms:{...environment(textures,moisture),sun:{value:sunlight}},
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
        void main(){
          vec3 n=normalize(ray);
          vec3 color=radiance(n);
          float s=clamp(dot(n,sun),0.,1.);
          color+=vec3(1.,.851,.684)*(.095*pow(s,14.)+.26*pow(s,135.)+
            .53*pow(s,595.)+1.86*pow(s,12920.))*(1.-weather.y);
          gl_FragColor=vec4(color,1.);
          #include <colorspace_fragment>
        }`,
    });
    const dome=new THREE.Mesh(new THREE.SphereGeometry(1,32,20),mat);
    dome.renderOrder=3;dome.frustumCulled=false;dome.name="Cielo · Austin";
    scene.add(dome);
    mat.addEventListener("dispose",()=>{
      for(const key of ["clear","cloud","region","limestone","meadow"])textures[key]?.dispose();
    });
  };
}

// Las bandas que siguen la carretera y la malla de terreno muestrean
// el mismo suelo en metros. Las franjas de siega atraviesan la unión.
function fieldMaterial({meadow,limestone},shadows,moisture){
  const mat=new THREE.MeshLambertMaterial({
    map:meadow||limestone||null,vertexColors:true,side:THREE.DoubleSide,depthFunc:THREE.LessDepth,
  });
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{stones:{value:limestone},occlusion:{value:shadows.texture},moisture});
    shader.fragmentShader="uniform sampler2D stones,occlusion; uniform vec3 moisture;\n"+
      shader.fragmentShader.replace("#include <map_fragment>",`
        vec2 m=vec2(vMapUv.x,1.-vMapUv.y)*vec2(2048.,1792.);
        vec3 grass=texture2D(map,m*.3984).rgb-.50196;
        vec3 dry=texture2D(map,mat2(.041,.078,-.078,.041)*m).rgb-.50196;
        vec3 gravel=texture2D(stones,m*.487).rgb-.50196;
        vec3 loam=texture2D(stones,m*.0227).rgb-.50196;
        vec3 field=texture2D(map,m*.0057).rgb-.50196;
        float contact=texture2D(occlusion,vMapUv).a;
        float nearRoad=1.-step(.4,vColor.g);
        float lawn=nearRoad*smoothstep(.02,.81,vColor.r+.16*loam.r);
        float cut=.924+.088*smoothstep(-.144,.092,sin(.61*m.y+.181*m.x+.075*grass.r));
        float sunburn=smoothstep(-.154,.234,.71*field.r+1.04*dry.r-.27*loam.g+.22*grass.g-.13*lawn);
        float bare=smoothstep(.03,.25,field.r+.56*loam.r+.15*gravel.g+.074-lawn*.34);
        vec3 clay=mix(vec3(.24,.17,.1),vec3(.417,.315,.186),sunburn);
        vec3 turf=mix(vec3(.082,.185,.032),vec3(.353,.294,.071),sunburn)*cut;
        turf*=max(.34,1.+1.92*grass.g+.54*grass.b+.84*dry.g+.33*loam.r);
        clay*=max(.42,1.+1.15*gravel.g+.64*dry.g+.72*loam.g);
        vec3 soil=mix(turf,clay,bare*(.78-.57*lawn));
        diffuseColor.rgb*=soil*(1.-.61*contact)*(1.-.23*moisture.x);
      `).replace("#include <color_fragment>",`
        diffuseColor.rgb*=vColor.g<.4?vec3(1.):vColor.rgb;
      `);
  };
  mat.addEventListener("dispose",()=>shadows.texture.dispose());
  return mat;
}
export function landscape(scene,course,textures,moisture,renderer,reduced){
  const shadows=shadeField();
  const rand=randomFrom(731);
  function heightAt(x,z,p=course.nearest(x,z)){
    const u=x-ORIGIN[0],v=z-ORIGIN[1];
    let y=course.ground(x,z,p);
    if(u> -474 && u<128 && v<0 && v> -127){
      const blend=ease((u+444)/61)*(1-ease((u-20)/108))*(1-ease((-v-52)/75)) *
        (p?ease((p.f*LENGTH-5015)/65)+1-ease((p.f*LENGTH-129)/48):1);
      y=mix(y,course.height(u/LENGTH),blend);
    }
    return y-.223;
  }
  // Fuera de las vallas se separan progresivamente los vértices.
  const step=reduced?6.7:4.43;
  const nx=Math.ceil(1310/step)+32,nz=Math.ceil(1724/step)+32;
  const grid=new THREE.PlaneGeometry(1,1,nx,nz);
  const {position,uv}=grid.attributes,colors=[];
  const warp=(t,n)=>t*step+Math.sign(t)*Math.pow(Math.max(Math.abs(t)-n*.5+16,0)/16,3)*2520;
  const X=Array.from({length:nx+1},(_,i)=>ORIGIN[0]+74+warp(i-nx/2,nx));
  const Z=Array.from({length:nz+1},(_,j)=>ORIGIN[1]-780+warp(j-nz/2,nz));
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const slot=j*(nx+1)+i,x=X[i],z=Z[j],y=heightAt(x,z);
    position.setXYZ(slot,x,y,z);uv.setXY(slot,...groundUV(x,z));
    const v=.923+.112*rand();
    colors.push(v,v,v);
  }
  grid.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));grid.computeVertexNormals();
  const ground=fieldMaterial(textures,shadows,moisture),mesh=new THREE.Mesh(grid,ground);
  mesh.name="Laderas · Austin";mesh.receiveShadow=true;
  sectors(scene,mesh,256);
  const light=illuminate(scene,moisture,renderer,daylight,.126,skyDome(textures));
  return {light,heightAt,shadows,sunlight:daylight,ground};
}
