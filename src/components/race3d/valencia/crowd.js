import * as THREE from "three";
import { paintTexture, randomFrom, faces } from "../jerez/kit.js";

// Atlas de distintas peñas. Las primeras tiras son neutras, las dos
// siguientes de afición roja y la última pareja lleva el naranja local.
export function crowdMaterial(clock){
  const rand=randomFrom(48774);
  const pick=a=>a[Math.floor(rand()*a.length)];
  const shirts=["#ce2326","#fcba29","#194382","#d4d7da","#194666","#de3836",
    "#f6721e","#2e3440","#242933","#101625","#f7df47","#101826","#45494c","#d4d1cc"];
  const skins=["#efbb95","#c48666","#da9d74","#795647","#8f6047"];
  const map=paintTexture(2048,1024,c=>{
    function oval(x,y,w,h,tone){
      c.fillStyle=tone;c.beginPath();c.ellipse(x,y,w,h,0,0,6.284);c.fill();
    }
    function line(a,b,tone,w){
      c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=tone;c.lineWidth=w;c.stroke();
    }
    c.lineCap="round";
    for(let i=0;i<8;i++)for(let j=0;j<32;j++){
      if(rand()<.062)continue;
      c.save();c.translate(j*64+32,128*i+123);
      const shirt=i>=4 && rand()<.64?i>=6?"#ed5a15":"#ed2232":pick(shirts);
      const skin=pick(skins),cap=rand()<.52,arm=rand()<.16;
      const hair=pick(["#301e16","#a7784c","#131212","#3c2c21","#997257"]);
      const top=cap?(rand()<.72?shirt:pick(shirts)):hair;
      c.scale(.83+rand()*.16,.867+rand()*.13);
      c.rotate((rand()-.5)*.084);
      for(const s of [-1,1]){
        line([s*11,-25],[s*14,-6],"#151926",15);
        line([s*15,-4],[s*20,-4],"#312e35",7);
        line([s*10,-12],[s*12,-20],"#394355",12);
      }
      line([0,-84],[0,-68],skin,13);
      c.beginPath();c.moveTo(-14,-79);c.quadraticCurveTo(-31,-78,-24,-42);
      c.lineTo(-22,-29);c.lineTo(22,-29);c.quadraticCurveTo(32,-80,16,-79);
      c.lineTo(8,-79);c.quadraticCurveTo(0,-71,-8,-79);
      c.fillStyle=shirt;c.fill();
      line([-15,-38],[16,-39],"#161a305e",9);
      line([-14,-67],[12,-68],"#fff5",3.3);
      if(rand()<.55)line([-13,-56],[3,-55],"#eee9",4.1);
      for(const s of [-1,1]){
        const end=arm && rand()<.79?[-22*s,-113+rand()*19]:[s*15,-35];
        const mid=[28*s,end[1]< -64?-91:-48];
        line([17*s,-72],mid,shirt,14);line(mid,end,skin,8);
        oval(...end,4.2,6,skin);
      }
      oval(0,-95,12,15,skin);oval(0,-103,13.4,8.35,top);
      if(cap){
        line([-13,-100],[15,-98],top,4.3);
        line([-5,-106],[3,-106],"#eff4ee",2.5);
      }
      if(rand()<.63)line([-9,-93],[9,-93],"#26252a",4.72);
      c.restore();
    }
  });
  const mat=new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide,alphaTest:.33,vertexColors:true,
    alphaToCoverage:true});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.clock=clock;
    shader.vertexShader="uniform vec3 clock;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      float top=step(.51,fract(uv.y*8.));
      float phase=position.x*.23+position.z*.165+clock.z*2.7;
      transformed.y+=top*(.044+.045*sin(phase)+.014*cos(1.7*phase));
    `);
  };
  return mat;
}

export function banners(scene,moisture){
  const cloth=faces(),masts=faces(),rand=randomFrom(34936);
  const add=({at},x,y,z,kind,scale=1)=>{
    const h=(2.44+rand())*scale,w=scale*(1.34+.93*rand()),b=.58*w;
    masts.quad(at(x-.018,y,z),at(x+.018,y,z),at(x+.018,y+h,z),at(x-.018,y+h,z),0xbac1c4);
    for(let i=0;i<8;i++){
      const origin=t=>at(x+w*t,y+h-.164*t,z+.037*t);
      const corner=(t,s)=>{
        const [u,v,p]=origin(t);
        return [u,v-s*b,p];
      };
      const a=i/8,c=(i+1)/8;
      cloth.quad(corner(a,1),corner(c,1),corner(c,0),corner(a,0),0xffffff,
        [a,(7-kind)/8,c,(7-kind)/8,c,(8-kind)/8,a,(8-kind)/8]);
    }
  };
  function finish(){
    const map=paintTexture(512,2048,c=>{
      for(let i=0;i<8;i++){
        c.save();c.translate(0,256*i);
        c.fillStyle=["#f8bd29","#efb91a","#e62d24","#fd6a20","#2970bd","#f5ba1f","#111d39","#f3f5ef"][i];
        c.fillRect(0,0,512,256);
        if(i<2){
          c.fillStyle="#c1151b";
          for(let k=0;k<(i?4:2);k++)c.fillRect(0,i?29+k*57:k*192,512,i?29:64);
          if(i){
            c.fillStyle="#173f88";c.fillRect(0,0,94,256);
            c.fillStyle="#ffc946";c.fillRect(84,0,12,256);
            for(let k=0;k<8;k++)c.fillRect(58,8+k*32,12,11);
          }
        }else{
          c.fillStyle=i===7?"#e35e27":"#fff";
          c.beginPath();c.moveTo(51,165);c.lineTo(469,51);c.lineTo(343,135);
          c.lineTo(481,116);c.lineTo(127,226);c.fill();
        }
        c.restore();
      }
    });
    const flags=new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide});
    flags.onBeforeCompile=shader=>{
      shader.uniforms.clock=moisture;
      shader.vertexShader="uniform vec3 clock;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        float wave=sin(clock.z*5.7+position.z*.29+2.29*position.x-uv.x*7.7);
        transformed.y+=wave*.12*uv.x;
        transformed.z+=.38*wave*uv.x;
        transformed.x+=.22*uv.x*sin(clock.z*4.64+position.z-uv.x*3.1);
      `);
    };
    const flag=cloth.finish(scene,flags,"Banderas de las peñas",false,true);
    const pole=masts.finish(scene,new THREE.MeshLambertMaterial({side:THREE.DoubleSide,color:0x9d9c99}),"Mástiles de las peñas");
    flag.userData.spectators=pole.userData.spectators=true;
  }
  return {add,finish};
}
