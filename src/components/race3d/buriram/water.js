import * as THREE from "three";
import { local } from "./axis.js";
import { faces, paintTexture, randomFrom } from "../jerez/kit.js";

// Vasos de drenaje de C5-C6, C7-C10 y el interior de la recta larga.
// Las otras balsas delimitan la parcela y los cultivos de la periferia.
const shoreline=[
  [[212,155],[223,140],[249,142],[349,180],[391,197],[401,205],[381,209],[296,209],[248,202],[221,183]],
  [[222,331],[239,313],[310,308],[357,323],[389,396],[444,541],[444,584],[393,625],[361,635],[360,592],[384,538],[370,479],[316,425],[252,391]],
  [[574,257],[577,251],[592,307],[612,438],[606,444],[582,344]],
  [[623,1049],[678,1092],[691,1117],[642,1115],[616,1096]],
  [[850,472],[895,474],[951,512],[934,574],[886,605],[864,537]],
  [[5,543],[40,493],[135,501],[157,624],[62,713],[-15,661]],
];

function basin(poly,course){
  const vertices=poly.map(p=>{
    const [x,z]=local(...p);
    return new THREE.Vector3(x,0,z);
  });
  const path=new THREE.CatmullRomCurve3(vertices,true);
  const pts=path.getSpacedPoints(104).slice(0,-1).map(p=>new THREE.Vector2(p.x,p.z));
  const box=new THREE.Box2().setFromPoints(pts);
  const level=Math.min(...pts.map(p=>course.ground(p.x,p.y)))-.94;
  // La lámina es horizontal. El desnivel se absorbe en el talud que la rodea.
  function contains(x,z){
    if(x<box.min.x || x>box.max.x || z<box.min.y || z>box.max.y)return false;
    let inside=false;
    for(let i=0,j=pts.length-1;i<pts.length;j=i++){
      const a=pts[i],b=pts[j];
      if((a.y>z)!==(b.y>z) && x<(b.x-a.x)*(z-a.y)/(b.y-a.y)+a.x)inside=!inside;
    }
    return inside;
  }
  return {pts,level,contains};
}
function waterMaterial(textures,moisture,lakes){
  // La pendiente bajo el agua se codifica una vez para las seis balsas.
  // El filtro lineal conserva el borde de la orilla en las cámaras altas.
  const shores=paintTexture(640,640,c=>{
    c.fillStyle="#000";c.fillRect(0,0,640,640);
    c.setTransform(.5,0,0,.5,-192,-192);
    c.lineJoin="round";
    for(const {pts} of lakes){
      c.beginPath();
      for(const p of pts)c.lineTo(p.x,p.y);
      c.closePath();
      for(const [w,col] of [[43,21],[26,47],[16,74],[9,125],[5,191],[2.5,246]]){
        c.lineWidth=w;c.strokeStyle="rgb("+col+","+col+","+col+")";c.stroke();
      }
    }
  });
  shores.anisotropy=1;shores.colorSpace=THREE.NoColorSpace;
  const mat=new THREE.MeshPhongMaterial({map:textures.mineral,side:THREE.DoubleSide,
    shininess:64,specular:0x263542});
  mat.addEventListener("dispose",()=>shores.dispose());
  mat.onBeforeCompile=shader=>{
    shader.uniforms.moisture=moisture;
    shader.uniforms.shoreMask={value:shores};
    shader.fragmentShader="uniform vec3 moisture; uniform sampler2D shoreMask;\n"+shader.fragmentShader.replace("#include <map_fragment>",`
      vec2 m = vMapUv;
      float air=.057*moisture.z;
      float a=texture2D(map,m*vec2(.042,.095)+vec2(air*.11,-air*.23)).r;
      float b=texture2D(map,m*vec2(.155,.29)-vec2(.19*air,.017*air)).g;
      vec2 wind=vec2(a,b)-.56;
      vec2 uv=vec2(0.,1.)+(m+2.7*wind-384.)*vec2(1.,-1.)/1280.;
      float shore=texture2D(shoreMask,uv).r;
      float mud=texture2D(map,m*.0117+.37).g;
      vec3 eye=normalize((vec4(vViewPosition,0.)*viewMatrix).xyz);
      vec3 n=normalize(vec3(.29*wind.x,1.,.51*wind.y));
      vec3 ray=reflect(-eye,n);
      float fresnel=pow(1.-clamp(dot(n,eye),0.,1.),3.61);
      vec2 sky=ray.xz/(max(.03,ray.y)+.185);
      float cloud=smoothstep(.454,.656,texture2D(map,sky*vec2(.142,.179)).r);
      float glint=smoothstep(.72,.846,a*.39+b*.61);
      vec3 bottom=mix(vec3(.028,.079,.077),vec3(.11,.155,.084),shore);
      bottom*=.72+.57*wind.x+.54*wind.y+.47*mud;
      vec3 light=mix(vec3(.257,.417,.541),vec3(.68,.76,.79),cloud);
      light=mix(light,vec3(.254,.305,.352),moisture.y);
      diffuseColor.rgb=mix(bottom,light,.049+fresnel*.697)+.073*glint;
      diffuseColor.rgb*=1.-.43*smoothstep(.59,.972,shore);
    `);
  };
  return mat;
}

function banksMaterial(map){
  const mat=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true,
    map,bumpMap:map,bumpScale:.117});
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`
      float a=texture2D(map,vMapUv*.387).g;
      float b=texture2D(map,vMapUv*.081+vec2(.321,.244)).r;
      float gravel=texture2D(map,vMapUv*3.13).g;
      diffuseColor.rgb*=.84+.92*(a-.52)+.87*(b-.52)+.78*(gravel-.54);
    `);
  };
  return mat;
}
export function reservoirs(scene,course,textures,moisture){
  const rand=randomFrom(731),earth=faces(),reeds=faces();
  const lakes=shoreline.map(path=>basin(path,course));
  const mat=waterMaterial(textures,moisture,lakes);
  for(const {pts,level} of lakes){
    const geometry=new THREE.BufferGeometry();
    const tex=[],xyz=[],size=pts.length;
    const ring=pts.map((p,i)=>{
      const x=p.x,z=p.y;
      xyz.push(x,level,z);tex.push(x,z);
      const n=pts[(i+1)%size].clone().sub(pts[(i+size-1)%size]).normalize();
      const out=THREE.ShapeUtils.isClockWise(pts)?-1:1;
      const at=(d,h)=>[x+out*n.y*d,h,z-out*n.x*d];
      const q=at(4.8,0),y=course.ground(q[0],q[2]);
      if(rand()<.74)for(let k=0;k<8;k++){
        const d=rand()*.77,h=level+.29+rand()*.71;
        const b=at(d,level-.08),top=at(d+.27,h);
        const z0=(rand()-.5)*3.76;
        b[2]+=z0;top[2]+=z0;
        reeds.quad(b,[b[0]+.13,b[1],b[2]],top,[top[0]-.038,h,top[2]],rand()<.52?0x75823f:0x819356);
      }
      return [at(-.63,level-.29),at(.91,level+.25),at(3.6,y-.12),at(8.7,y-.05),at(13,y-.87)];
    });
    ring.forEach((v,i)=>{
      const b=ring[(i+1)%size];
      for(let j=0;j<4;j++)earth.quad(v[j],b[j],b[j+1],v[j+1],[0x5c5b48,0x947b4e,0x828747,0x878d4d][j]);
    });
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(xyz,3));
    geometry.setAttribute("uv",new THREE.Float32BufferAttribute(tex,2));
    geometry.setIndex(THREE.ShapeUtils.triangulateShape(pts,[]).flat());geometry.computeVertexNormals();
    const lake=new THREE.Mesh(geometry,mat);
    lake.name="Laguna de drenaje";lake.receiveShadow=true;scene.add(lake);
  }
  earth.finish(scene,banksMaterial(textures.mineral),"Orillas",false,true,1350);
  reeds.finish(scene,new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true}),"Carrizos",false,true,360);
  // Se rebaja una celda más allá de la orilla para que los triángulos
  // de la retícula no asomen por encima del agua desde el helicóptero.
  return (x,z)=>lakes.find(l=>l.contains(x,z) || l.contains(x-5,z) || l.contains(x+5,z)
    || l.contains(x,z-5) || l.contains(x,z+5));
}
