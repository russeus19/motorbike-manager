import * as THREE from "three";
import { fixtures, panels, clipSectors } from "../jerez/kit.js";
import { resolutionControl } from "../jerez/adaptive.js";
import { buildRibbon } from "./ribbon.js";
import { landscape } from "./landscape.js";
import { paddock } from "./paddock.js";
import { terraces } from "./grandstands.js";
import { bakeShadows } from "../common/shadows.js";
import { terrain } from "./axis.js";
import { serviceRoads } from "./links.js";
import { surroundings } from "./surroundings.js";
import { equipment } from "./equipment.js";

export function addBuriram(scene,course,textures,layout,renderer){
  const kit=fixtures(scene),signs=panels(scene);
  const moisture={value:new THREE.Vector3()};
  const {light,heightAt,shadows,sunlight}=landscape(scene,course,textures,moisture,renderer,kit);
  const road=buildRibbon(scene,course,textures,kit,moisture);
  serviceRoads(scene,course,textures);
  equipment(scene,course,kit,signs);
  paddock(scene,course,kit,signs);
  terraces(scene,course,kit,signs);
  const timing=surroundings(scene,course,kit,signs,heightAt);
  kit.finish();
  signs.finish();
  bakeShadows(scene,shadows.texture,sunlight,moisture,terrain);
  const clip=clipSectors(scene);
  const crowds=scene.children.filter(m=>m.userData.spectators);
  return {
    sites:[], boards:[], customGantry:true, resolution:resolutionControl(renderer),
    light(camera,pose){clip(camera,pose);light(camera,pose);},
    updateStandView(camera,pose,props){
      timing(props.rows);
      for(const people of crowds)people.visible=!props.practice;
    },
    setWet(water,rain,time){
      moisture.value.set(water,rain,time);
      road.shininess=18+101*water;
      road.specular.setScalar(.038+.46*water);
    },
  };
}
