import * as THREE from "three";

// Una segunda escala de sombras conserva el contacto de las estructuras
// lejanas, fuera del pequeño mapa dinámico que sigue a los neumáticos.
export function bakeShadows(scene,texture,sunlight,moisture,terrain){
  const c=texture.image.getContext("2d");
  c.save();
  c.setTransform(1,0,0,1,-76,0);
  c.fillStyle="black";
  function footprint(points,opacity){
    c.globalAlpha=opacity;c.beginPath();
    for(const [x,z] of points)c.lineTo(x,z);
    c.closePath();c.fill();
  }
  const shade=(x,y,z,amount=1)=>{
    const d=Math.min(36,Math.max(0,y-terrain(x,z)))*amount/sunlight.y;
    return [x-d*sunlight.x,z-d*sunlight.z];
  };
  const transform=new THREE.Matrix4();
  const pos=new THREE.Vector3(),size=new THREE.Vector3();
  const corners=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]];
  for(const mesh of scene.children){
    if(mesh.isInstancedMesh && mesh.name==="Estructuras de pista"){
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,transform);
        size.setFromMatrixScale(transform);
        const area=size.x*size.z;
        if(size.y<1.6 && area<2)continue;
        if(Math.abs(transform.elements[5]/size.y)<.96)continue;
        const project=(x,y,z,t)=>{pos.set(x,y,z).applyMatrix4(transform);return shade(pos.x,pos.y,pos.z,t);};
        const top=corners.map(([x,z])=>project(x,.5,z,1));
        const bottom=corners.map(([x,z])=>project(x,-.5,z,1));
        if(area>1.3)footprint(top,.36);
        for(let j=0;j<4;j++){
          const k=(j+1)%4;
          if((top[k][0]-top[j][0])*(bottom[j][1]-top[j][1])-
            (top[k][1]-top[j][1])*(bottom[j][0]-top[j][0])<0)
            footprint([top[j],top[k],bottom[k],bottom[j]],.41);
        }
        if(area>2.1)footprint(corners.map(([x,z])=>project(x,-.5,z,.07)),.45);
      }
    }
    if(mesh.name?.startsWith("Cubierta · ")){
      const p=mesh.geometry.attributes.position;
      // Las cubiertas de dos aguas se reparten por paños. En un faldón
      // plano con una sola base basta la primera cara de sombra.
      const count=mesh.userData.panels ? p.count : 4;
      for(let j=0;j<count;j+=mesh.userData.panels?8:4){
        footprint(corners.map((_,i)=>shade(p.getX(i+j),p.getY(i+j),p.getZ(i+j))),.87);
      }
    }
  }
  c.restore();
  texture.needsUpdate=true;
  const materials=new Set();
  for(const mesh of scene.children){
    if(!/^(Asfalto ·|Pianos y pintura ·|Lecho de grava|Hierba de los|Calle de garajes|Orillas|Viales)/.test(mesh.name))continue;
    materials.add(mesh.material);
  }
  for(const mat of materials){
    const original=mat.onBeforeCompile.bind(mat);
    const key=mat.customProgramCacheKey()+"-sombras-gradas";
    mat.customProgramCacheKey=()=>key;
    mat.onBeforeCompile=shader=>{
      original(shader);
      Object.assign(shader.uniforms,{farShadow:{value:texture},damp:moisture});
      shader.vertexShader="varying vec3 circuitPoint;\n"+shader.vertexShader.replace(
        "#include <begin_vertex>","#include <begin_vertex>\n circuitPoint=position;");
      shader.fragmentShader="varying vec3 circuitPoint; uniform sampler2D farShadow; uniform vec3 damp;\n"+
        shader.fragmentShader.replace("#include <opaque_fragment>",`
          vec2 pos=vec2((circuitPoint.x-76.)/2048.,1.-circuitPoint.z/1792.);
          float shade=texture2D(farShadow,pos).a;
          float dist=smoothstep(18.,54.,distance(cameraPosition,circuitPoint));
          outgoingLight*=1.-shade*(.071+.39*dist)*(1.-.7*damp.y);
          #include <opaque_fragment>
        `);
    };
  }
}
