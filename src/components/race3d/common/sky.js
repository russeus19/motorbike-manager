import * as THREE from "three";

export function atmosphere(scene,moisture,sunlight,humidity=0) {
  // Campo continuo de nubes altas. La proyección se dirige al infinito,
  // por lo que un cambio de cámara no arrastra ni recorta el cielo.
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1,32,16),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthTest:false,depthWrite:false,
    uniforms:{sun:{value:sunlight},moisture,humidity:{value:humidity}},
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
      uniform float humidity;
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
        if(humidity>.01){
          // Cúmulos bajos en el aire húmedo. Las capas comparten el
          // horizonte con la niebla y no giran al inclinar la cámara.
          vec2 pos=n.xz/(h+.105)*1.32;
          pos+=vec2(noise(pos*1.7),noise(pos*1.27+.32))*.385;
          float cloudBase=.51*noise(pos)+.27*noise(pos*2.35)+.14*noise(pos*5.9)+.08*noise(pos*12.1);
          cloudBase=.938*cloudBase+.046*noise(pos*24.)+.016*noise(pos*49.);
          float mass=smoothstep(.299,.601,cloudBase+.07*wisps);
          vec3 bank=mix(vec3(.94,.965,.98),vec3(.385,.45,.57),smoothstep(.48,.78,cloudBase));
          sky=mix(sky,mix(vec3(.68,.79,.87),vec3(.08,.26,.56),1.-exp(-h*4.85)),humidity*.66);
          sky=mix(sky,bank,humidity*mass*smoothstep(.018,.19,h));
          sky=mix(sky,vec3(.803,.874,.93),.28*humidity*exp(-h*2.1));
        }
        sky+=vec3(1.,.92,.8)*(.29*pow(s,9.)+.57*pow(s,132.)+2.55*pow(s,1430.));
        sky=mix(sky,vec3(1.25),smoothstep(.9991,.9996,s));
        sky=mix(sky,vec3(.44,.52,.62)*(.52+.55*wisps+.42*(1.-h)),cloud);
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  }));
  dome.name=humidity?"Cielo de Isan":"Cielo de la campiña";
  dome.frustumCulled=false; dome.renderOrder=-100;
  scene.add(dome);
}

export function illuminate(scene,moisture,renderer,sunlight,humidity=0,skyBuilder=atmosphere){
  skyBuilder(scene,moisture,sunlight,humidity);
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
  const clear=new THREE.Color(humidity?0xd4e3ec:0xd0dfed);
  function light(camera,pose){
    const cloud=Math.max(moisture.value.y,moisture.value.x*.48);
    sun.intensity=2.84-2.37*cloud-.37*humidity*(1-cloud);
    sky.intensity=1.34+.31*cloud+.19*humidity;
    scene.fog.near=Math.max(205-166*cloud,pose.distance*1.6);
    scene.fog.far=scene.fog.near+1490-1160*cloud-181*humidity*(1-cloud);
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
  return light;
}
