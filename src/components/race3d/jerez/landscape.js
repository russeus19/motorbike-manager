import * as THREE from "three";
import { underTerrace } from "./terraces.js";
import { flora, shadeField } from "./flora.js";
import { margin, ease, land, mix, LENGTH } from "./course.js";
import { randomFrom, sectors } from "./kit.js";

// Dirección estimada a partir del disco solar durante la curva 5.
const sunlight = new THREE.Vector3(.192,.541,.82).normalize();

function atmosphere(scene,moisture) {
  // Campo continuo de nubes altas. La proyección se dirige al infinito,
  // por lo que un cambio de cámara no arrastra ni recorta el cielo.
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1,32,16),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthTest:false,depthWrite:false,
    uniforms:{sun:{value:sunlight},moisture},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
        gl_Position=p.xyww;
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform vec3 moisture,sun;
      float rnd(vec2 p) {
        vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p),u=fract(p);
        u=u*u*(3.-2.*u);
        return mix(mix(rnd(i),rnd(i+vec2(1.,0.)),u.x),
                   mix(rnd(i+vec2(0.,1.)),rnd(i+vec2(1.)),u.x),u.y);
      }
      void main(){
        vec3 n=normalize(ray);
        float h=clamp(n.y,0.,1.), s=max(dot(n,sun),0.);
        float cloud=max(moisture.x*.48,moisture.y);
        vec3 zenith=vec3(.023,.155,.49);
        vec3 horizon=vec3(.55,.735,.956);
        vec3 sky=mix(horizon,zenith,1.-exp(-h*5.25));
        vec2 uv=n.xz/max(h+.065,.05);
        uv=mat2(.76,.65,-.65,.76)*uv*vec2(.71,2.1);
        float wisps=noise(uv)*.49+noise(uv*2.2)*.24+noise(uv*4.7)*.14+noise(uv*11.)*.075+noise(uv*23.)*.045;
        float white=smoothstep(.48,.86,wisps)*smoothstep(.005,.15,h);
        sky=mix(sky,vec3(.99,.97,.94),white*.56);
        sky+=vec3(1.,.92,.8)*(.29*pow(s,9.)+.57*pow(s,132.)+2.55*pow(s,1430.));
        sky=mix(sky,vec3(1.25),smoothstep(.9991,.9996,s));
        sky=mix(sky,vec3(.44,.52,.62)*(.52+.55*wisps+.42*(1.-h)),cloud);
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  }));
  dome.name="Cielo de la campiña";
  dome.frustumCulled=false; dome.renderOrder=-100;
  scene.add(dome);
}

// Ortofoto IGN/SCNE en ETRS89 UTM 30N. Solo se proyecta en el terreno
// distante. Cerca de la moto prevalecen los materiales y la geometría 3D.
function landMaterial({mineral,turf,detail},shadows) {
  const mat=new THREE.MeshLambertMaterial({vertexColors:true,map:mineral});
  mat.color.setScalar(1.64);
  const loaded={value:0};
  const image=new THREE.TextureLoader().load(new URL("./pnoa-jerez.jpg",import.meta.url).href,
    ()=>{loaded.value=1;});
  image.colorSpace=THREE.SRGBColorSpace;
  image.anisotropy=4;
  mat.addEventListener("dispose",()=>{image.dispose();shadows.texture.dispose();});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.pnoa={value:image};
    shader.uniforms.loaded=loaded;
    shader.uniforms.contactMap={value:shadows.texture};
    shader.uniforms.grassMap={value:turf};
    shader.uniforms.soilDetail={value:detail};
    shader.vertexShader="attribute float footprint; varying vec3 country;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>",`
        #include <begin_vertex>
        country=vec3(footprint,position.y,normal.y);
      `);
    shader.fragmentShader="uniform sampler2D pnoa,contactMap,grassMap,soilDetail; uniform float loaded; varying vec3 country;\n"+
      shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec2 m = vMapUv*8.;
        vec2 uvPhoto = vec2(m.x/2200.,1.-m.y/1800.);
        float edge = min(min(m.x,2200.-m.x),min(m.y,1800.-m.y));
        float aerial = smoothstep(40.,440.,cameraPosition.y-country.y);
        float weight = smoothstep(.0,105.,edge)*country.x*loaded;
        vec3 fields = texture2D(pnoa,uvPhoto).rgb;
        fields = max(vec3(.015),(fields-.057)*vec3(1.21,1.30,1.08));
        vec3 ground = diffuseColor.rgb;
        float slope=1.-smoothstep(.77,.99,country.z);
        vec2 layers = vec2(.22*m.x+.33*m.y,.85*country.y+.045*m.y+.14*sin(m.x));
        float flecks = texture2D(map, layers*.21).r;
        ground *= 1.+(flecks-.55)*(.48+slope*.84);
        ground *= 1.+slope*.12*sin(layers.y*6.+4.*flecks);
        float grass = texture2D(grassMap,m*.019).g;
        float soil = texture2D(soilDetail,m*.156).r;
        float scrub = clamp((grass-.23)*1.32,-.15,.42);
        ground *= (1.+.46*(soil-.38)+scrub*.92);
        ground *= mix(vec3(1.),vec3(.69,.78,.56),smoothstep(.0,.28,scrub)*.44);
        float spread=mix(.32*smoothstep(85.,420.,vViewPosition.z),.86,aerial);
        vec2 shUv=(m-vec2(76.,0.))/vec2(2048.,1792.);
        float ao=texture2D(contactMap,vec2(shUv.x,1.-shUv.y)).a;
        diffuseColor.rgb = mix(ground,fields,weight*spread)*(1.-vec3(.71,.64,.53)*ao);
      `);
  };
  return mat;
}

// Reconstrucción del terreno a 8 m junto al circuito. La malla exterior
// se extiende con lomas de menor resolución para evitar un horizonte cortado.
function countryside(scene,course,textures,shadows) {
  const rand=randomFrom(907);
  const palette=[0xae8e5e,0x93904d,0x777639,0x465831,0x908e88,0xc6af8a,0x496d61].map(c=>new THREE.Color(c));
  const size=228;
  const terrainMesh = new THREE.PlaneGeometry(1,1,size,size);
  const {position,uv}=terrainMesh.attributes, colors=[], coverage=[];
  const warp = t => t*8+Math.sign(t)*Math.pow(Math.max(Math.abs(t)-80,0)/34,3.2)*2600;
  const c=new THREE.Color();
  const axis=Array.from({length:size+1},(_,i)=>warp(i-size/2));
  for(let j=0;j<=size;j++)for(let i=0;i<=size;i++){
    const slot=j*(size+1)+i;
    const x=1100+axis[i], z=870+axis[j];
    const p=course.nearest(x,z);
    const dist=Math.hypot(x-1100,z-870);
    const outer=ease((dist-750)/740);
    const hills=16+9*Math.sin(x*.006+z*.003)+6*Math.sin(z*.012)+4*Math.cos(x*.023-z*.016)+rand()*3;
    let y=mix(course.ground(x,z,p),hills*(1+dist/2600),outer);
    const kind = outer>.5 ? (Math.sin(x*.03+z*.012)>.24 ? 1:0) : land(x,z);
    c.copy(palette[kind]);
    let footprint=1;
    if(p){
      const m=p.f*LENGTH, width=margin(m,p.off<0?-1:1);
      const delta=p.d-width;
      footprint=ease((delta+4)/26);
      const exterior=p.off<0 && (m>1110 && m<1580 || m>2020 && m<2310);
      if(exterior || kind===4 && Math.abs(y-course.height(p.f))>6){
        const light=exterior && m>2020 ? .43:.2;
        c.copy(palette[0]).lerp(palette[5],light+.25*rand());
        footprint*=ease((delta-29)/34);
        const rock=ease((delta-4)/18)*(1-ease((delta-54)/29));
        y+=rock*(1.73*rand()-.6+.38*Math.sin(.53*x+.32*z));
      }
      const verge=ease((width+10-p.d)/12);
      c.lerp(palette[0],verge);
      y-=.20 + 1.14*verge;
    }
    coverage.push(footprint);
    c.lerp(palette[1],outer*.84);
    const value=(1+(rand()-.5)*.33*(1-outer))*(1-.32*outer);
    colors.push(c.r*value,c.g*value,c.b*value);
    position.setXYZ(slot,x,y,z);
    uv.setXY(slot,x/8,z/8);
  }
  terrainMesh.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  terrainMesh.setAttribute("footprint",new THREE.Float32BufferAttribute(coverage,1));
  terrainMesh.computeVertexNormals();
  const mat=landMaterial(textures,shadows);
  const ground=new THREE.Mesh(terrainMesh,mat);
  ground.receiveShadow=true;
  ground.name="Campiña · relieve MDT05";
  sectors(scene,ground,358);
  // Se interpola el triángulo que dibuja Three, incluida la transición al
  // horizonte y el rebaje tras la valla. Así arraigan las plantas en pendientes.
  function gridIndex(coord){
    let a=0, b=size;
    while(b-a>1){
      const k=(a+b)>>1;
      if(coord<axis[k]) b=k;
      else a=k;
    }
    return a;
  }
  return function heightAt(x,z) {
    const i=gridIndex(x-1100),j=gridIndex(z-870);
    const u=(x-1100-axis[i])/(axis[i+1]-axis[i]);
    const v=(z-870-axis[j])/(axis[j+1]-axis[j]);
    const k=j*(size+1)+i;
    const a=position.getY(k),b=position.getY(k+1);
    const c=position.getY(k+size+1),d=position.getY(k+size+2);
    return u+v<=1 ? a+(b-a)*u+(c-a)*v : d+(c-d)*(1-u)+(b-d)*(1-v);
  };
}

// En las zonas que comparten dos curvas, el pie de una ladera puede
// caer en la escapatoria del otro tramo. Comprobar la posición final.
function clearOfTrack(course,x,z,radius){
  if(underTerrace(x,z,radius+1.4))return false;
  const p=course.nearest(x,z);
  if(!p)return true;
  const m=p.f*LENGTH;
  const limit=margin(m,p.off<0?-1:1);
  return p.d>limit+Math.max(1.7,radius);
}

function vegetation(cover,course) {
  const rand=randomFrom(178), key=randomFrom(786);
  const canopy=[0x658442,0x718647,0x51673d,0x507138,0x73853e,0x566944,0x737940];
  function tree(x,z,h,species=key()<.41?0:1){
    const color=canopy[Math.floor(key()*canopy.length)];
    if(clearOfTrack(course,x,z,species===3?h*.39:h*.78))cover.add(x,z,h,species,color);
  }
  for(let z=18;z<1780;z+=8)for(let x=14;x<2190;x+=8) {
    const kind=land(x,z);
    if(rand() > ([.016,.12,.58,.94,0,.001,0][kind]))continue;
    const a=x+rand()*7-3,b=z+rand()*7-3;
    const p=course.nearest(a,b);
    if(p) {
      const m=p.f*LENGTH;
      if(p.d<margin(m,p.off<0?-1:1)+10)continue;
      if((m>4100||m<300) && p.d<(p.off<0?120:48))continue;
    }
    if ((a>785 && a<1050 && b>490 && b<760) || (a>1220&&a<1590&&b>780&&b<995))continue;
    const h=(kind===3?4:1.75)+rand()**1.7*(kind===3?7.5:4);
    tree(a,b,h);
  }
  // En la referencia de pista hay una hilera de acebuches entre el talud
  // y el camino de servicio de la curva 5. Ocupan el perfil de la loma.
  const belt=randomFrom(5394);
  for(let d=1150;d<1840;d+=2.8+3*belt()) {
    const thickness=d<1585?3:2;
    for(let i=0;i<thickness;i++){
      const offset=margin(d,-1)+(d<1585?13:7)+(i+belt())*(d<1585?12:9);
      const [x,,z]=course.world(d+belt()*3,-offset);
      if(land(x,z)===4 && offset-margin(d,-1)>44)continue;
      const h=1.86+4.62*belt()**1.25+(i===2?1.82:0);
      tree(x,z,h);
    }
  }
  // Árboles y matorral delante de la torre de observación de Lorenzo.
  for(let d=4134;d<4216;d+=2.4+2*belt()){
    const reach=margin(d,1);
    for(const depth of [14,27,42]){
      const [x,,z]=course.world(d,reach+depth+9*belt());
      if(Math.hypot(x-1297,z-929)<10)continue;
      tree(x,z,1.55+3.45*belt());
    }
  }
  // Grupos altos junto al vial trasero y las puntas de la grada de C11.
  // Se mantienen libres las escaleras y el pasillo que cruza el aparcamiento.
  for(const [x,z,n,h] of [[789,694,8,11],[830,669,6,9],[877,678,3,14],
    [902,676,6,16],[941,684,7,18],[968,702,4,13],[999,751,3,9]]){
    for(let i=0;i<n;i++)tree(x+9*(belt()-.5),z+8*(belt()-.5),h*(.6+.58*belt()),i%4?3:0);
  }
  // Setos y olivos entre las vías de servicio y detrás de la tribuna de meta.
  for(let d=0;d<59;d+=2.9+belt()*4.6){
    tree(1127+d*.36,705+d*.93,1.9+belt()*3.2);
  }
  for(const [x,z,n] of [[877,824,14],[940,840,16],[1055,772,7],[814,615,11]]) {
    for(let i=0;i<n;i++) {
      const px=x+i*2.7,pz=z+1.15*i+5*belt(), p=course.nearest(px,pz);
      if(!p || p.d>margin(p.f*LENGTH,p.off<0?-1:1)+6)tree(px,pz,2.3+4*belt());
    }
  }
}

// La vegetación baja tiene volumen a ras de pista. Las franjas siguen los
// taludes de la ortofoto y dejan libre la grava, la valla y los viales.
function brush(cover,course){
  const rand=randomFrom(76553), clusters=[];
  const colored=[0x636e37,0x597039,0x485e30,0x52603c,0x727748,0x907c54,0xada16b];
  const belts=[
    [14,193,1,1.8,2.1,2.3],[455,557,1,6.1,3.8,2.2],
    [686,954,-1,3.2,9,2.9],[1020,1270,-1,3.1,7,2.6],[1280,1480,-1,5,9,2.1],
    [1575,1956,-1,3.5,4.2,2.5],[1710,1850,1,6.5,5,1.5],[2030,2280,-1,4,8,2.6],
    [2320,2643,-1,3.9,5.3,1.9],[2690,2940,1,4.7,3.7,1.4],[2980,3240,1,6.7,7,2.2],
    [3210,3410,-1,3.6,6.5,2.5],[3410,3570,1,5.1,6.4,2.3],[3800,4040,-1,4,6.5,2.8],
    [4100,4173,1,3,7,1.8],
  ];
  for(const [a,b,s,spacing,depth,h] of belts) {
    for(let d=a;d<b;d+=spacing*(.6+.7*rand())){
      const side=s*(margin(d,s)+3+depth*rand()**1.25);
      const [x,,z]=course.world(d,side);
      const scale=(.57+rand()**1.24)*h;
      const col=colored[Math.floor(rand()*colored.length)];
      clusters.push([x,z,scale,col]);
      if(d>440 && rand()<.52)clusters.push([x+rand()*2,z-.8,scale*.76,0x6a7645]);
    }
  }
  // Los desmontes de Sito Pons y Pedrosa combinan afloramientos calizos,
  // tierra desnuda y matas agrupadas. La grava a pie de pista queda libre.
  const rock=[0xa28b70,0x887456,0xb29c82,0x827357,0x72654d,0xa5917c];
  for(const [a,b,spacing,stone] of [[535,641,6,.22],[1150,1520,1.9,.45],[2090,2280,1.7,.64],[2990,3110,5,.31]]){
    for(let d=a;d<b;d+=spacing*(.3+rand()*1.35)){
      const depth=10+rand()**1.25*48;
      const [x,,z]=course.world(d,-margin(d,-1)-depth);
      const isRock=rand()<stone && depth<41;
      const palette=isRock?rock:colored;
      const h=(.6+rand()**1.7*2.7)*(isRock?1.13:.77);
      for(let j=0;j<4;j++){
        const sx=x+(rand()-.5)*h*3,sz=z+(rand()-.5)*h*2.5;
        const p=course.nearest(sx,sz);
        if(p && p.d<=margin(p.f*LENGTH,p.off<0?-1:1)+5)continue;
        clusters.push([sx,sz,h*(.45+rand()*.84),palette[Math.floor(rand()*palette.length)],isRock]);
      }
    }
  }
  // Escollera al fondo de la horquilla y vegetación en la coronación
  // del desmonte, donde cambia la silueta frente al cielo.
  for(const [a,b] of [[1160,1510],[2090,2270]])for(let d=a;d<b;d+=.6+rand()*2.2){
    const high=rand()>.24, radius=margin(d,-1)+(high?44+rand()*22:13+rand()*8);
    const [x,,z]=course.world(d,-radius);
    const palette=high?colored.slice(0,5):rock;
    clusters.push([x,z,.8+rand()*(high?2.45:1.08),palette[Math.floor(rand()*palette.length)],!high]);
    if(d>2120 && d<2198){
      for(let j=0;j<7;j++){
        const [u,,v]=course.world(d+rand()*1.7,-margin(d,-1)-5-rand()*12);
        clusters.push([u,v,.5+rand()*.94,rock[Math.floor(rand()*rock.length)],true]);
      }
    }
  }
  for(const [x,z,h,c,stone] of clusters){
    if(clearOfTrack(course,x,z,h*1.38))cover.add(x,z,h*(stone?.91:.88),stone?4:2,c);
  }
}

export function landscape(scene,course,textures,moisture,renderer) {
  atmosphere(scene,moisture);
  const shadows=shadeField();
  const heightAt=countryside(scene,course,textures,shadows);
  const cover=flora(scene,heightAt,shadows,textures.mineral);
  vegetation(cover,course);
  brush(cover,course);
  cover.finish();
  scene.fog=new THREE.Fog(0xd0dfed,230,1640);
  const sky=new THREE.HemisphereLight(0xd8eaff,0xd7b690,1.34);
  const sun=new THREE.DirectionalLight(0xfff4e3,2.84);
  scene.add(sky,sun,sun.target);
  const shadow=sun.shadow;
  const resolution=renderer.capabilities.maxTextureSize>=4096 && innerWidth>820 ? 1536 : 768;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  sun.castShadow=true;
  shadow.mapSize.set(resolution,resolution);
  Object.assign(shadow.camera,{left:-44,right:44,bottom:-44,top:44,near:.5,far:240});
  shadow.camera.updateProjectionMatrix();
  shadow.normalBias=.028; shadow.bias=-.0002; shadow.radius=1.5;
  const dir=new THREE.Vector3(), haze=new THREE.Color(0x9caaba);
  const clear=new THREE.Color(0xd0dfed);
  function light(camera,pose){
    const cloud=Math.max(moisture.value.y,moisture.value.x*.48);
    sun.intensity=2.84-2.37*cloud;
    sky.intensity=1.34+.31*cloud;
    scene.fog.near=Math.max(205-166*cloud,pose.distance*1.6);
    scene.fog.far=scene.fog.near+1490-1160*cloud;
    scene.fog.color.copy(clear).lerp(haze,cloud);
    const eye=sun.target.position;
    camera.getWorldDirection(dir);
    eye.set(pose.x,pose.y,pose.z);
    const close=pose.zoom===4 && pose.distance>1.1 && pose.distance<8;
    const radius=close?9:pose.distance<=12?29:44;
    if(shadow.camera.right!==radius){
      Object.assign(shadow.camera,{left:-radius,right:radius,bottom:-radius,top:radius});
      shadow.camera.updateProjectionMatrix();
    }
    shadow.normalBias=close?.008:.022;
    shadow.bias=close?-.000024:-.00016;
    if(pose.distance<25 && !close)eye.addScaledVector(dir,12);
    // Fijación a la rejilla para que la sombra no tiemble a velocidad baja.
    const step=2*radius/resolution;
    eye.multiplyScalar(1/step).round().multiplyScalar(step);
    sun.position.copy(eye).addScaledVector(sunlight,115);
    shadow.intensity=pose.distance>450?0:1-.72*cloud;
    shadow.autoUpdate=pose.distance<=450;
  }
  return {light,heightAt};
}
