import * as THREE from "three";

// Las dos calidades se empaquetan por separado. Solo se solicita un juego
// de texturas. En modo ligero se evitan las seis asignaciones de 4096 px.
export function fullResolution({lightweight=false,maxTextureSize=4096,smallDevice=false}={}){
  return !lightweight && !smallDevice && maxTextureSize>=4096;
}

export function loadValencia(tile,options){
  const high=fullResolution(options);
  const surface=tile(high ? new URL("./asfalto-4k.webp",import.meta.url)
    : new URL("./asfalto-1k.webp",import.meta.url),"#808080");
  const limestone=tile(high ? new URL("./caliza-4k.webp",import.meta.url)
    : new URL("./caliza-1k.webp",import.meta.url),"#808080");
  const meadow=tile(high ? new URL("./pradera-4k.webp",import.meta.url)
    : new URL("./pradera-1k.webp",import.meta.url),"#808080");
  const region=tile(high ? new URL("./cheste-4k.webp",import.meta.url)
    : new URL("./cheste-2k.webp",import.meta.url),"#8c8d6a");
  const clear=tile(high ? new URL("./azahar-4k.webp",import.meta.url)
    : new URL("./azahar-2k.webp",import.meta.url),"#8cbee9");
  const cloud=tile(high ? new URL("./levante-4k.webp",import.meta.url)
    : new URL("./levante-1k.webp",import.meta.url),"#9ba6af");
  // R = altura, G = reflectancia difusa y oclusión, B = rugosidad.
  // Muestras de 2 m (césped, 2,51 m). No aplicar una curva sRGB
  // a los canales de datos que interpreta el material del firme.
  for(const sample of [surface,limestone,meadow]){
    sample.colorSpace=THREE.NoColorSpace;
    sample.anisotropy=high?8:4;
  }
  surface.repeat.set(7.25,15.5);
  clear.wrapT=cloud.wrapT=region.wrapS=region.wrapT=THREE.ClampToEdgeWrapping;
  return {surface,limestone,meadow,region,clear,cloud};
}
