import * as THREE from "three";
import { helmetDesign, helmetBase, paintHelmetDesign } from "./helmetDesigns.js";

// Colores de la moto, franja de contraste, acento, piloto. El marcador
// mantiene el color de equipo original. No se altera la ficha del piloto.
const teams = {
  ducati_lenovo:["#db0817","#230f21","#fc4118","DUCATI"],
  gresini:["#9caee5","#081f48","#ec3832","GRESINI"],
  aprilia_racing:["#18192a","#e42626","#7a4da3","aprilia"],
  redbull_ktm_factory:["#ff5405","#101836","#e82035","KTM"],
  redbull_ktm_tech3:["#ff6c08","#101d48","#ffcd1a","TECH3"],
  monster_yamaha:["#12268a","#0c101c","#7ac634","YAMAHA"],
  pramac_yamaha:["#522c91","#161441","#fc3831","PRAMAC"],
  honda_hrc:["#e42127","#123b8f","#faf7f1","HRC"],
  trackhouse:["#087deb","#113055","#efe522","TRACKHOUSE"],
  vr46:["#deff07","#151b28","#f8fbff","VR46"],
  honda_lcr:["#faf9f1","#086440","#eb2528","LCR"],
};
const helmets = {
  93:["#ff260b","#0a1a39","#f6f7fb"],63:["#ff3826","#141823","#fcba29"],
  73:["#1a4cb6","#131634","#f3292d"],72:["#cfff0a","#1c192c","#796cfe"],
  37:["#ff7924","#17224a","#edf3f7"],89:["#ff6c24","#1647bc","#d4fb22"],
  49:["#f0fc20","#192329","#5eaff7"],20:["#ff1925","#0a0c1a","#78c7ff"],
  33:["#203fbe","#13182b","#ff671a"],36:["#2184f7","#192340","#ef432a"],
};
const colors=info=>teams[info.teamLogoId] || [info.teamColor || "#888888","#101b2f","#e8e8ed",""];
const helmet=info=>helmets[info.number] || [colors(info)[2],colors(info)[1],colors(info)[0]];
export const bikeColor=info=>colors(info)[0];
export const capColor=info=>helmetBase(info) || helmet(info)[0];

const dark="#10141e", white="#fcfcfa";
const tile=512;
// Coordenadas en mm en el plano del costado. La parte de arriba del
// atlas aloja las dos caras. Solo se invierte el texto, no la librea.
function drawTile(c,info) {
  const [base,contrast,accent,maker]=colors(info);
  const [lid,night,flash]=helmet(info);
  function shape(fill,d) {
    c.fillStyle=fill;
    c.fill(new Path2D(d));
  }
  function line(color,width,d){
    c.strokeStyle=color;c.lineWidth=width;c.stroke(new Path2D(d));
  }
  function stamp(name,x,y,width,h,col,angle=0,outline=false,flip=false) {
    c.save(); c.translate(x,y); c.rotate(angle);
    if(flip)c.scale(-1,1);
    c.font="italic 1000 "+h+"px Arial, sans-serif";
    c.textAlign="center"; c.textBaseline="middle";
    if(outline){
      c.strokeStyle=dark;c.lineWidth=h*.18;c.strokeText(name,0,0,width);
      c.strokeStyle=white;c.lineWidth=h*.11;c.strokeText(name,0,0,width);
    }
    c.fillStyle=col;c.fillText(name,0,0,width);c.restore();
  }
  function region(x,y,w,h,fill) {
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.translate(x,y);
    c.fillStyle=fill;c.fillRect(0,0,w,h);
  }
  region(0,0,512,278,base);
  // Panel de quilla, toma lateral, costura del chasis y nervaduras.
  shape(contrast,"M0 37 L270 38 Q318 39 414 3 L512 0 V33 L396 62 L257 75 L184 131 L136 133 L115 217 L0 276Z");
  shape(accent,"M193 75 L341 55 L482 12 L411 49 L270 73 L174 101Z");
  shape(white,"M230 77 L369 52 L414 45 L364 58 L218 86Z");
  shape(contrast,"M0 218 L188 154 L273 157 L453 186 L506 175 L512 278 H0Z");
  shape(base,"M141 192 L258 166 L435 191 L373 246 L158 235Z");
  shape(accent,"M0 253 L196 221 L403 248 L314 261 L131 242Z");
  shape(dark,"M0 273 L156 243 L443 264 L512 253 V279 H0Z");
  line(white,2.4,"M0 270 L146 238 L411 257 L470 248");
  if(maker==="KTM" || maker==="TECH3"){
    shape(contrast,"M143 13 L265 43 L399 72 L337 142 L164 182 L0 221Z");
    shape("#ea2538","M184 164 L250 48 L233 125 L341 57 L262 155 L292 107Z");
    shape("#ffd726","M326 72 L335 64 L348 69 L340 82 L323 88Z");
  } else if(maker==="aprilia"){
    shape("#dd2527","M119 46 L403 95 L338 91 L253 121 L286 96 L97 69Z");
    shape("#5c417e","M192 153 L404 93 L347 124 L123 207Z");
    for(let i=0;i<8;i++)line(dark,2,"M"+(165+i*11)+" 144l-34 60");
  } else if(maker==="GRESINI" || maker==="HRC"){
    shape(white,"M18 248 L196 156 L360 145 L264 168 L224 186 L448 230 L274 232Z");
    shape(contrast,"M32 263 L170 180 L375 212 L237 211 L142 206Z");
    line(accent,6,"M30 243 L189 163 L342 152");
  } else if(maker==="DUCATI"){
    shape("#9b0716","M78 241 L175 116 L251 72 L195 121 L177 178Z");
    line("#ff6640",3.1,"M151 209 L185 146 L255 74");
    shape("#fa4723","M162 196 L248 157 L371 183 L249 170Z");
    shape(white,"M343 60 L411 48 L408 56 L335 64Z");
    shape("#00a064","M342 60 L362 56 L360 62 L335 64Z");
  }
  line("#11182696",1.3,"M120 210 L291 152 L383 150 M162 222 L322 251 L418 240");
  for(let i=0;i<5;i++)line("#0b0c1859",1.4,"M"+(214+i*6)+" 62l-11 13");
  c.restore();

  // Vista frontal, incluido el contorno del ram-air y el fondo del dorsal.
  region(0,280,256,232,base);
  shape(contrast,"M0 0H256V60L214 88L170 52H86L42 88L0 60Z");
  shape(accent,"M0 11L67 47L95 45L21 88L0 66Z M256 11L189 47L161 45L235 88L256 66Z");
  shape(white,"M0 48L78 62L34 73L0 55Z M256 48L178 62L222 73L256 55Z");
  shape(base,"M55 108 L97 39 H159 L201 108 L146 155 H110Z");
  shape(contrast,"M0 113 L102 157 L154 157 L256 113 V231 H0Z");
  shape(accent,"M0 167 L85 175 L100 184 L26 192Z M256 167 L171 175 L156 184 L230 192Z");
  shape(dark,"M69 153 L96 142 H160 L187 153 L146 180 H110Z");
  stamp(maker,128,56,66,12,white,0,true);
  for(const s of [-1,1]){
    c.save();c.translate(128+72*s,125);c.rotate(-s*.36);
    c.fillStyle=dark;c.fillRect(-28,-9,56,18);
    stamp(maker,0,1,51,11,white);
    c.fillStyle=accent;c.fillRect(-27,10,54,4);
    c.restore();
  }
  c.restore();

  // Diseño envolvente del casco. Simetría en la nuca, visera y tomas
  // independientes. Se alternan el trazado y los colores entre pilotos.
  const design=helmetDesign(info);
  for(const flip of [false,true]){
    c.save();
    c.translate(flip?384:256,280);c.scale(.5,1);
    region(0,0,256,232,night);
    const code=Number(info.number)||0;
    if(design){
      // Diseño propio inspirado en el casco real del piloto.
      const ink=paintHelmetDesign(c,design);
      shape("#040713","M0 216L138 193L256 135V232H0Z");
      stamp(String(code),76,104,76,45,ink,-.27,true,flip);
      stamp(String(code),203,161,39,23,ink,-.48,true,flip);
      c.restore();
      c.restore();
      continue;
    }
    shape(lid,"M0 0 H256 V28 L145 83 L99 158 L15 206 L49 139 L0 113Z");
    shape(flash,"M0 59 L96 101 L232 22 L256 45 L151 100 L112 168 L15 176 L109 148 L146 87 L103 111Z");
    shape(lid,"M0 92 L69 129 L38 170 L0 137Z M0 189 L135 161 L238 97 L256 120 L166 198 L0 218Z");
    line(white,3,"M0 85 L74 119 L169 66 L246 36 M0 178 L107 161 L160 128 L224 93");
    if(code%3===0){
      for(let i=0;i<8;i++){
        c.save();c.translate(120,39);c.rotate(i*.27-.93);
        shape(i%2?white:night,"M-1 0L-10 -66L8 -66Z");c.restore();
      }
    } else {
      for(let i=0;i<5;i++)line(i%2?white:night,5,"M"+(40+i*18)+" 0l38 57");
    }
    for(let i=0;i<6;i++)line(white,1.3,"M"+(11+8*i)+" 188l19 -25");
    shape("#040713","M0 216L138 193L256 135V232H0Z");
    stamp(String(code),76,104,76,45,night,-.27,true,flip);
    stamp(maker,177,57,62,12,white,-.33,true,flip);
    stamp(String(code),203,161,39,23,flash,-.48,true,flip);
    c.restore();
    c.restore();
  }
}

export function paintLiveries(roster,columns){
  const sheet=document.createElement("canvas");
  sheet.width=sheet.height=columns*tile;
  const c=sheet.getContext("2d");
  roster.forEach(({info},i)=>{
    c.save();c.translate((i%columns)*tile,Math.floor(i/columns)*tile);
    drawTile(c,info);
    c.restore();
  });
  const map=new THREE.CanvasTexture(sheet);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
