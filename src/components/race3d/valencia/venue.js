import * as THREE from "three";
import { fixtures, panels } from "../jerez/kit.js";
import { finishVenue } from "../common/finishVenue.js";
import { fullResolution } from "./textures.js";
import { buildRibbon } from "./ribbon.js";
import { landscape } from "./landscape.js";
import { paddock } from "./paddock.js";
import { terraces } from "./grandstands.js";
import { barriers } from "./barriers.js";
import { surroundings } from "./surroundings.js";
import { equipment } from "./equipment.js";

export function addValencia(scene,course,textures,layout,renderer,quality){
  const reduced=!fullResolution(quality);
  const kit=fixtures(scene),signs=panels(scene);
  const heritage={value:0};
  const moisture={value:new THREE.Vector3()};
  const {light,heightAt,shadows,sunlight,ground}=landscape(scene,course,kit,textures,moisture,renderer,reduced);
  const road=buildRibbon(scene,course,textures,moisture,heritage,ground);
  barriers(scene,kit,textures,heightAt);
  const display=equipment(scene,course,kit,signs,heightAt);
  paddock(scene,course,kit,signs,textures,moisture);
  terraces(scene,course,kit,heightAt,moisture,reduced);
  const timing=surroundings(scene,course,kit,heightAt);
  return finishVenue({scene,kit,signs,textures,renderer,moisture,heritage,road,
    display,timing,light,heightAt,shadows,sunlight,ground});
}
