import * as THREE from "three";
import { fixtures, panels, clipSectors } from "../jerez/kit.js";
import { resolutionControl } from "../jerez/adaptive.js";
import { fullResolution } from "./textures.js";
import { finishConcrete } from "./concrete.js";
import { buildRibbon } from "./ribbon.js";
import { landscape } from "./landscape.js";
import { paddock } from "./paddock.js";
import { terraces } from "./grandstands.js";
import { bakeShadows } from "../common/shadows.js";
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
  kit.finish();
  const structures=scene.children.find(m=>m.name==="Estructuras de pista");
  finishConcrete(structures.material,textures,moisture);
  signs.finish();
  bakeShadows(scene,shadows.texture,sunlight,moisture,heightAt);
  const crews=scene.children.filter(m=>m.userData.alternate);
  const position=new THREE.Vector3(),matrix=new THREE.Matrix4();
  for(const group of crews){
    for(let i=0;i<group.count;i++){
      group.getMatrixAt(i,matrix);position.setFromMatrixPosition(matrix);
      const {x,z}=position;
      shadows.paint(x,z,.85,.67,.95);
      shadows.paint(x+.63,z-.98,.815,.651,.58);
    }
  }
  for(const m of scene.children){
    // Antes de muestrear el suelo, aprovechar la profundidad del asfalto,
    // las gradas y las motos. La pradera también tapa parte de la malla de fondo.
    if(m.material===ground)m.renderOrder=m.name.startsWith("Pradera")?1:2;
    if(m.name!=="Detalles de pista" && m.name!=="Estructuras de pista")continue;
    m.computeBoundingBox();
    m.userData.sector={box:m.boundingBox,range:Infinity};
  }
  const clip=clipSectors(scene);
  let practice=false;
  const crowds=scene.children.filter(m=>m.userData.spectators);
  return {
    sites:[], boards:[], customGantry:true, resolution:resolutionControl(renderer),
    light(camera,pose){
      clip(camera,pose);
      if(practice)for(const people of crowds)people.visible=false;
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
      heritage.value=props.heritage?1:0;
      practice=Boolean(props.practice);
      if(!practice)for(const people of crowds)if(!people.userData.sector)people.visible=true;
    },
    setWet(water,rain,time){
      moisture.value.set(water,rain,time);
      road.shininess=18+101*water;
      road.specular.setScalar(.038+.46*water);
    },
  };
}
