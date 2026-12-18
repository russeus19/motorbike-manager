import * as THREE from "three";
import { fixtures, panels } from "../jerez/kit.js";
import { finishVenue } from "../common/finishVenue.js";
import { fullResolution } from "./textures.js";
import { buildRibbon } from "./ribbon.js";
import { landscape } from "./landscape.js";
import { paddock } from "./paddock.js";
import { terraces } from "./grandstands.js";
import { barriers } from "./barriers.js";
import { observationTower } from "./tower.js";
import { equipment } from "./equipment.js";

export function addAustin(scene,course,textures,layout,renderer,quality){
  const reduced=!fullResolution(quality);
  const kit=fixtures(scene),signs=panels(scene);
  const moisture={value:new THREE.Vector3()};
  const {light,heightAt,shadows,sunlight,ground}=landscape(scene,course,textures,moisture,renderer,reduced);
  const road=buildRibbon(scene,course,textures,moisture,ground);
  barriers(scene,course,kit,textures,heightAt);
  const {display,timing}=equipment(scene,course,kit,signs,heightAt);
  paddock(scene,course,kit,signs,textures,moisture);
  terraces(scene,course,kit,signs,heightAt,textures,moisture,reduced);
  observationTower(scene,kit,heightAt,reduced);
  return finishVenue({scene,kit,signs,textures,renderer,moisture,road,
    display,timing,light,heightAt,shadows,sunlight,ground});
}
