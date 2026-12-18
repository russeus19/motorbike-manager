// El material único de las piezas instanciadas conserva las llamadas de
// dibujo agrupadas por sector. Las coordenadas de la cara están en metros
// para mantener el grano y las juntas al cambiar el ancho de cada panel.
export function finishConcrete(material,{mineral,detail},moisture){
  material.customProgramCacheKey=()=>"valencia-muros";
  material.onBeforeCompile=shader=>{
    const params="varying vec3 panelUv;\n";
    shader.vertexShader=params+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      vec3 block=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec3 coords=(position+.5)*block;
      vec3 axis=abs(normal);
      vec2 uv1=axis.x>.5?coords.zy:axis.y>.5?coords.xz:coords.xy;
      vec2 span=axis.x>.5?block.zy:axis.y>.5?block.xz:block.xy;
      panelUv=vec3(uv1,smoothstep(.35,1.92,min(span.x,span.y)));
    `);
    Object.assign(shader.uniforms,{aggregateTex:{value:mineral},pigment:{value:detail},damp:moisture});
    shader.fragmentShader=params+`
      uniform sampler2D aggregateTex,pigment;
      uniform vec3 damp;
    `+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 xy=panelUv.xy;
      vec2 tile=xy/vec2(4.08,1.23);
      vec2 grad=max(fwidth(tile),vec2(.0002));
      vec2 joint=abs(fract(tile+.5)-.5)/grad;
      float mark=(1.-smoothstep(.0,.93,min(joint.x,joint.y)))*(1.-smoothstep(.003,.084,grad.y));
      float fine=texture2D(pigment,xy*.233).r-.5;
      float sand=texture2D(aggregateTex,xy*.118).g-.54;
      float streak=texture2D(aggregateTex,xy*vec2(.17,.032)).r-.51;
      float wash=1.-smoothstep(.55,2.28,xy.y+streak*1.6);
      float stain=.42*fine+.311*sand+.22*streak-.25*mark-.098*wash-.155*damp.x;
      diffuseColor.rgb*=1.+stain*panelUv.z;
    `);
  };
}
