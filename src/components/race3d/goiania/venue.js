import * as THREE from "three";
import { fixtures, panels, clipSectors } from "../jerez/kit.js";
import { resolutionControl } from "../jerez/adaptive.js";
import { refineAsphalt } from "./sky.js";
import { buildRibbon } from "./ribbon.js";
import { landscape } from "./landscape.js";
import { paddock } from "./paddock.js";
import { terraces } from "./grandstands.js";
import { bakeShadows } from "../common/shadows.js";
import { terrain } from "./axis.js";
import { serviceRoads } from "./links.js";
import { surroundings } from "./surroundings.js";
import { equipment } from "./equipment.js";

export function addGoiania(scene,course,textures,layout,renderer){
  const kit=fixtures(scene),signs=panels(scene);
  const moisture={value:new THREE.Vector3()};
  const {light,heightAt,shadows,sunlight}=landscape(scene,course,textures,moisture,renderer);
  const road=buildRibbon(scene,course,textures,kit,moisture);
  refineAsphalt(road,textures,moisture);
  serviceRoads(scene,course,textures);
  const display=equipment(scene,course,kit,signs,heightAt);
  paddock(scene,course,kit,signs,textures,moisture);
  terraces(scene,course,kit,signs);
  const timing=surroundings(scene,course,kit,signs,heightAt);
  kit.finish();
  signs.finish();
  bakeShadows(scene,shadows.texture,sunlight,moisture,terrain);
  const crews=scene.children.filter(m=>m.userData.alternate);
  const position=new THREE.Vector3(),matrix=new THREE.Matrix4();
  for(const group of crews){
    for(let i=0;i<group.count;i++){
      group.getMatrixAt(i,matrix);position.setFromMatrixPosition(matrix);
      const {x,z}=position;
      shadows.paint(x,z,.85,.67,.95);
      shadows.paint(x+.59,z+.57,.815,.651,.58);
    }
  }
  for(const m of scene.children){
    if(m.name!=="Detalles de pista" && m.name!=="Estructuras de pista")continue;
    m.computeBoundingBox();
    m.userData.sector={box:m.boundingBox,range:Infinity};
  }
  const clip=clipSectors(scene);
  const crowds=scene.children.filter(m=>m.userData.spectators);
  return {
    sites:[], boards:[], customGantry:true, resolution:resolutionControl(renderer),
    light(camera,pose){
      clip(camera,pose);
      const close=Math.min(410,Math.max(92,54/Math.tan(camera.fov*Math.PI/360)));
      for(const group of crews){
        const far=group.visible && group.boundingBox.distanceToPoint(camera.position)>close;
        group.userData.alternate.visible=far;
        if(far)group.visible=false;
      }
      light(camera,pose);
    },
    updateStandView(camera,pose,props){
      display(props);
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
