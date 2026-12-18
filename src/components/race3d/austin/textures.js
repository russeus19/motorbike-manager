import { loadSurfaces } from "../common/surfaces.js";
export { fullResolution } from "../common/surfaces.js";

export function loadAustin(tile,options){
  return loadSurfaces(tile,options,(load,high)=>load(high ? new URL("./lone-star-4k.webp",import.meta.url)
    : new URL("./lone-star-2k.webp",import.meta.url),"#a69f83"));
}
