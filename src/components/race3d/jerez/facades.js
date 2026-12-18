import * as THREE from "three";
import { faces, paintTexture, randomFrom } from "./kit.js";

// Reflejo analítico del horizonte y las cubiertas opuestas. Los cristales
// inclinados del ovni y las fachadas planas comparten una sola pasada.
export function glazing(scene){
  const panels=faces();
  const random=randomFrom(8546);
  const tint=new THREE.Color();
  function pane(a,b,c,d,base=0x30495d){
    tint.set(base).multiplyScalar(.78+random()*.42);
    panels.quad(a,b,c,d,tint,[0,0,1,0,1,1,0,1]);
  }
  function finish(){
    const mat=new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,
      shininess:86,specular:0x9ca5ae});
    mat.onBeforeCompile=shader=>{
      shader.vertexShader="varying vec2 pane;\n"+shader.vertexShader.replace(
        "#include <begin_vertex>","#include <begin_vertex>\n pane=uv;");
      shader.fragmentShader="varying vec2 pane;\n"+shader.fragmentShader.replace("#include <opaque_fragment>",`
        vec3 eye=normalize(vViewPosition);
        vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
        float h=ray.y+.019*sin(ray.z*62.)+.011*sin(ray.x*35.);
        float angle=1.-abs(dot(eye,normal));
        float e=clamp(.65+.37*angle-.4*smoothstep(.71,.99,pane.y),.1,1.);
        vec3 sky=mix(vec3(.065,.102,.127),vec3(.317,.49,.61),smoothstep(.007,.15,h));
        sky+=.073*exp(-77.*abs(h-.087))+.055*exp(-85.*abs(h+.042));
        float mullion=smoothstep(.02,.07,abs(fract(ray.x*31.+ray.z*25.)-.5));
        sky*=.47+.53*mix(mullion,1.,smoothstep(.06,.12,abs(h)));
        sky*=mix(1.,.51,smoothstep(.22,.38,h));
        outgoingLight=outgoingLight*.56+sky*e*(.43+.51*angle);
        #include <opaque_fragment>
      `);
    };
    panels.finish(scene,mat,"Cristaleras de meta",false,true,800);
  }
  return {pane,finish};
}

const aluminium=0xb9c5cb, steel=0x687586, dark=0x131c2c, white=0xe6e9e9;
export const teams=[0xc52227,0x182343,0x4777bf,0xe68c1c,0x232934,0x265cca,0x078a8e];

// Cuatro interiores y siete colores de muro. Los monitores, los soportes
// y las marquesinas están en 3D. El interior del garaje va en un solo atlas.
export function interiors() {
  const rand=randomFrom(78364);
  return paintTexture(2048,1792,c=>{
    const rect=(col,x,y,w,h)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
    for(let i=0;i<teams.length;i++)for(let j=0;j<4;j++){
      c.save();c.translate(j*512,i*256);
      const color="#"+teams[i].toString(16).padStart(6,"0");
      const closed=j===3;
      rect("#101722",0,0,512,256);
      if(closed){
        rect("#748294",4,5,504,245);
        for(let y=5;y<243;y+=5){
          rect("#525e6b",4,y,504,1);
          rect("#a9b5b4",4,y+1,504,1);
        }
        rect("#193a68",4,198,504,53);
        for(let k=0;k<6;k++)rect("#233346",20+80*k,150,71,16);
      }else{
        const floor=c.createLinearGradient(0,193,0,256);
        floor.addColorStop(0,"#202732");floor.addColorStop(1,"#81858a");
        rect(floor,0,193,512,63);
        rect(color,32,55,448,91);
        rect("#1d2837",35,91,442,97);
        for(let k=0;k<3;k++){
          rect("#111926",49+146*k,110,120,72);
          for(let l=0;l<4;l++){
            rect("#475567",50+k*146,129+l*12,113,2);
            rect("#c9d2d7",51+k*146,129+l*12,24,2);
          }
          rect("#eff0da",60+146*k,46,99,3);
          rect("#cbd3dd",54+146*k,67,103,7);
        }
        for(const x of [3,463]){
          rect("#101625",x,69,46,144);rect(color,x,72,42,63);
          rect("#dce4ef",x,130,42,4);
        }
        for(let k=0;k<(j===1?2:5);k++){
          const x=45+rand()*356,y=160+rand()*37;
          rect("#0a0b0f",x,y,42,29);
          rect("#627184",x+3,y+1,36,3);
          if(k%2===0)rect(color,x+6,y-16,35,12);
          c.fillStyle="#101319";c.beginPath();c.arc(x+18,y+28,21,0,6.284);c.fill();
          c.fillStyle="#323946";c.beginPath();c.arc(x+18,y+28,12,0,6.284);c.fill();
        }
      }
      for(let y=0;y<35;y+=4)rect("#3a4651",0,y,512,2);
      rect("#111320",0,0,512,7);
      rect("#121822",0,247,512,9);
      c.restore();
    }
  });
}

export function garages(scene,frame,glass,course,{count=42,first=-198.5,terrace=false}={}){
  const {box,bar,at}=frame;
  const rand=randomFrom(8317);
  const doors=faces(), floor=faces();
  for(let i=0;i<count;i++){
    const u=first+7*i, team=Math.floor(i/2)%teams.length, c=teams[team];
    const y=course.world(u)[1]-.02, j=i<2||i===count-1||i%11===6?3:i%3;
    const a=at(u-3.24,y,-26.05),b=at(u+3.24,y,-26.05);
    const l=j*.25+.002,r=l+.246,lo=1-(team+1)/7+.002,hi=lo+1/7-.004;
    doors.quad(a,b,at(u+3.24,4.4,-26.05),at(u-3.24,4.4,-26.05),0xffffff,
      [l,lo,r,lo,r,hi,l,hi]);
    // Franjas y canalones en el eje del garaje, bandas blancas del pit lane.
    box(u,4.48,-25.72,6.86,.049,.18,white,false);
    box(u-3.29,2.52,-25.87,.13,4.11,.22,steel,false);
    box(u-3.29,1.14,-25.77,.17,1.85,.21,0x1d5296,false);
    box(u-3.17,4.72,-25.65,.58,.59,.22,0x161b23,false);
    box(u,5.08,-25.83,6.87,.12,.17,dark,false);
    box(u,8.05,-25.1,7,.13,.99,steel,false);
    for(let k=0;k<4;k++){
      const left=u-3.45+k*1.74,right=left+1.67;
      glass.pane(at(left,5.38,-25.72),at(right,5.38,-25.72),at(right,8.15,-25.03),at(left,8.15,-25.03));
      bar([left,5.36,-25.73],[left,8.15,-25.04],.093,aluminium);
      glass.pane(at(left,8.81,-27.03),at(right,8.81,-27.03),at(right,10.87,-27.03),at(left,10.87,-27.03),0x1d3043);
    }
    box(u,9.95,-25.31,7,.087,.09,aluminium,false);
    box(u,9.34,-25.31,7,.054,.072,aluminium,false);
    for(const shift of [-3.1,.2])box(u+shift,9.31,-25.31,.064,1.29,.061,steel,false);
    for(let s=0;s<3;s++)box(u,11.06+s*.181,-24.51,7,.04,.16,aluminium,false);
    const h=(v,z,offset=.032)=>at(v,course.world(v)[1]+offset,z);
    floor.quad(h(u-3.5,-25.98),h(u+3.5,-25.98),h(u+3.5,-20.47),h(u-3.5,-20.47),0x8c949d);
    floor.quad(h(u-3.25,-25.92,.048),h(u-3.17,-25.92,.048),h(u-3.17,-20.51,.048),h(u-3.25,-20.51,.048),0xe2dfd5);
    floor.quad(h(u-3.2,-21.15,.048),h(u+3.2,-21.15,.048),h(u+3.2,-20.68,.048),h(u-3.2,-20.68,.048),c);
    // Canales del techo y ventiladores del equipo de refrigeración.
    if(!terrace)for(const v of [-26,-56]){
      box(u,12.42,v,7,.05,.06,steel,false);
      box(u,11.94,v,.06,.98,.061,steel,false);
    }
    if(!terrace)box(u-3.48,11.59,-41,.06,.068,31.8,steel,false);
    if(i%2!==0)continue;
    if(!terrace)box(u,12.76,-41,4.62,.12,5.02,aluminium,false);
    if(!terrace)for(const v of [-42.13,-39.87]){
      box(u,12.84,v,3.8,.11,1.84,0x47535f,false);
      for(let k=-3;k<=3;k++)box(u+k*.47,12.93,v,.12,.085,1.93,steel,false);
    }
    if(i<4)continue;
    // Puestos de cronometraje sobre el muro, abiertos a ambos lados.
    box(u,y+.36,-11.65,5.18,.15,2.62,steel);
    box(u,y+.83,-11.65,4.93,1.01,2.48,c);
    box(u,y+1.36,-11.61,5.4,.108,2.93,aluminium);
    box(u,y+2.96,-11.65,5.57,.14,3.35,white);
    box(u,y+2.79,-11.65,5.48,.26,3.29,c);
    box(u,y+2.63,-11.65,5.47,.05,3.33,dark,false);
    for(const s of [-1,1]){
      const x=u+2.43*s;
      for(const v of [-12.87,-10.36])box(x,y+1.99,v,.081,1.72,.085,aluminium,false);
      bar([x,y+1.38,-12.87],[x,y+2.69,-10.36],.054,aluminium);
      box(x,y+3.36,-12.54,.034,.95+rand()*.5,.034,dark,false);
      box(u,y+.97,-11.65+s*1.26,4.87,.18,.061,white,false);
    }
    for(let k=0;k<5;k++){
      const x=u+(k-2)*.92;
      box(x,y+1.61,-10.97,.087,.62,.094,dark,false);
      box(x,y+1.89,-10.97,.875,.62,.14,dark,false);
      box(x,y+1.89,-10.89,.794,.54,.041,0x314352,false);
      box(x,y+1.95,-10.856,.34,.047,.03,aluminium,false);
      box(x,y+1.68,-10.855,.64,.061,.03,0x657785,false);
    }
  }
  doors.finish(scene,new THREE.MeshLambertMaterial({side:THREE.DoubleSide,map:interiors()}),"Interiores de boxes");
  floor.finish(scene,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),"Calle de garajes");
}
