import * as THREE from "three";
import { randomFrom, sectors } from "../jerez/kit.js";
import { shadeField } from "../jerez/flora.js";
import { illuminate } from "../common/sky.js";
import { ease, mix, wrap } from "../common/course.js";
import { ORIGIN, LENGTH } from "./axis.js";
import { daylight, skyDome } from "./sky.js";
import { fieldMaterial } from "./soil.js";
import { basin, reservoir } from "./reservoir.js";
import { plant } from "./vegetation.js";

export function landscape(scene,course,kit,textures,moisture,renderer,reduced){
  const shadows=shadeField();
  const rand=randomFrom(50364);
  function heightAt(x,z,p=course.nearest(x,z)){
    const u=x-ORIGIN[0],v=z-ORIGIN[1];
    let y=course.ground(x,z,p);
    if(u> -236 && u<458 && v>0 && v<156){
      const blend=ease((u+236)/57)*(1-ease((u-386)/72))*(1-ease((v-52)/104));
      y=mix(y,course.height(wrap(u/LENGTH)),blend);
    }
    return basin(u,v,y)-.189;
  }
  const nx=398,nz=244;
  const grid=new THREE.PlaneGeometry(1,1,nx,nz);
  const {position,uv}=grid.attributes,colors=[];
  const warp=(t,n)=>t*3.67+Math.sign(t)*Math.pow(Math.max(Math.abs(t)-n*.5+28,0)/28,3)*2720;
  const X=Array.from({length:nx+1},(_,i)=>ORIGIN[0]+74+warp(i-nx/2,nx));
  const Z=Array.from({length:nz+1},(_,i)=>ORIGIN[1]-166+warp(i-nz/2,nz));
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const slot=j*(nx+1)+i,x=X[i],z=Z[j],u=x-ORIGIN[0],v=z-ORIGIN[1];
    const y=heightAt(x,z);
    const outer=ease((Math.hypot(u-68,v+161)-672)/579);
    const value=(.941+.11*rand())*(1-.132*outer);
    position.setXYZ(slot,x,y,z);uv.setXY(slot,(u+558)/1280,1-(v+535)/800);
    colors.push(value,value,value);
  }
  grid.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));grid.computeVertexNormals();
  const mesh=new THREE.Mesh(grid,fieldMaterial(textures,shadows,reduced));
  mesh.name="Hoya de Buñol y colinas de Cheste";mesh.receiveShadow=true;
  sectors(scene,mesh,256);
  reservoir(scene,kit,moisture,textures);
  plant(scene,course,kit,heightAt,shadows,textures);
  const illuminateFrame=illuminate(scene,moisture,renderer,daylight,.18,skyDome(textures));
  // Con la cámara baja el terreno lejano llega a la falda de la sierra.
  // El color de la bruma debe seguir su silueta también detrás de los boxes.
  const foothills=new THREE.Color(0x919fa8);
  function light(camera,pose){
    illuminateFrame(camera,pose);
    const lift=ease((camera.position.y-10)/34);
    const haze=Math.max(moisture.value.y,moisture.value.x*.48);
    scene.fog.color.lerp(foothills,(1-lift)*(1-haze));
  }
  return {light,heightAt,shadows,sunlight:daylight,ground:mesh.material};
}
