import * as THREE from "three";
import { fixtures, panels, clipSectors } from "./kit.js";
import { buildRibbon } from "./ribbon.js";
import { landscape } from "./landscape.js";
import { resolutionControl } from "./adaptive.js";
import { grounds } from "./grounds.js";
import { buildings } from "./buildings.js";

export function addJerez(scene, course, textures, layout, renderer) {
  const kit = fixtures(scene), signs = panels(scene), boards = [];
  const moisture = {value: new THREE.Vector3()};
  const {light,heightAt} = landscape(scene,course,textures,moisture,renderer);
  const road = buildRibbon(scene,course,textures,kit,boards,moisture);
  buildings(scene,course,kit,signs,heightAt);
  grounds(scene,course,kit,heightAt);
  const crowds=[];
  scene.traverse(o=>{if(o.userData.spectators)crowds.push(o);});
  kit.finish();
  signs.finish();
  const clip=clipSectors(scene);
  return {
    sites: [], boards, customGantry: true, resolution: resolutionControl(renderer),
    light(camera,pose){clip(camera,pose);light(camera,pose);},
    updateStandView(camera,pose,props) {
      for(const mesh of crowds)mesh.visible=!props.practice;
    },
    setWet(water,rain,time) {
      moisture.value.set(water,rain,time);
      road.shininess = 18 + 101*water;
      road.specular.setScalar(.038 + .46*water);
    },
  };
}
