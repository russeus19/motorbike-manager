import { loadSurfaces } from "../common/surfaces.js";
export { fullResolution } from "../common/surfaces.js";

export function loadValencia(tile,options){
  return loadSurfaces(tile,options,(load,high)=>load(high ? new URL("./cheste-4k.webp",import.meta.url)
    : new URL("./cheste-2k.webp",import.meta.url),"#8c8d6a"));
}
