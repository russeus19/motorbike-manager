import * as THREE from "three";

// La tierra roja asoma en parches, en las juntas de césped y en la base
// de la protección. La segunda coordenada UV mide el ancho desde el piano.
export function vergeMaterial({turf,mineral,detail}){
  const mat=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,map:mineral,vertexColors:true});
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{turf:{value:turf},grain:{value:detail}});
    shader.fragmentShader="uniform sampler2D turf,grain;\n"+shader.fragmentShader
      .replace("#include <map_fragment>",`
        vec2 p=vMapUv;
        float soil=texture2D(map,p*.044).g;
        float fine=texture2D(grain,p*.624).r;
        float tufts=texture2D(turf,p*.158).g;
        float cut=texture2D(turf,p*vec2(.042,.41)).g;
        float speckle=texture2D(map,p*.139).r;
        float strip=sin(p.y*2.7+.072*sin(.59*p.x)+.32*soil);
        float rim=(1.-smoothstep(.0,.93,p.y))*.18;
        float worn=.72*(soil-.57)+.37*(speckle-.57)+.16*(fine-.49);
        float dry=smoothstep(.087,.276,worn+rim-.35*(cut-.19));
        float textureMix=.75*(fine-.46)+1.85*(tufts-.187)+.67*(speckle-.57);
        vec3 meadow=diffuseColor.rgb*vec3(.77,.915,.64);
        vec3 laterite=vec3(.304,.129,.054);
        diffuseColor.rgb=mix(meadow,laterite,dry*.8)*
          max(.38,1.+textureMix+1.23*(cut-.18)+.038*strip+worn);
      `);
  };
  return mat;
}
