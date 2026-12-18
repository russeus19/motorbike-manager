import { LENGTH } from "./course.js";

// Rotulación vectorial preparada en el cliente. No se descargan imágenes,
// tipografías ni logotipos externos durante la carrera.
import { boardCopy, text, rect } from "../common/lettering.js";
export { boardCopy, repeated, distanceCopy } from "../common/lettering.js";
const white="#f7faf8";
export function star(c,x,y,r,color,tips=5){
  c.fillStyle=color;c.beginPath();
  for(let i=0;i<tips*2;i++){
    const a=Math.PI/tips*i,k=i%2?.412:1;
    c.lineTo(x+Math.sin(a)*k*r,y-Math.cos(a)*k*r);
  }
  c.closePath();c.fill();
}
function circle(c,x,y,r,color){
  c.beginPath();c.fillStyle=color;c.arc(x,y,r,0,Math.PI*2);c.fill();
}

export function galicia(c,w,h){
  const g=c.createLinearGradient(0,0,w,h);
  g.addColorStop(0,"#054c96");g.addColorStop(.52,"#0b56a6");g.addColorStop(1,"#054c96");
  rect(c,0,0,w,h,g);
  c.save();
  c.translate(w*.104,h*.5);c.scale(1.43,1);
  circle(c,0,0,h*.428,"#c7af78");circle(c,0,0,h*.416,"#111c32");
  star(c,0,-.249*h,h*.142,"#ff474a",6);
  text(c,"Estrella",0,-.018*h,h*.186,"bold",white,.72*h,"Georgia");
  text(c,"Galicia",0,.125*h,h*.171,"bold",white,.7*h,"Georgia");
  text(c,"0,0",0,.273*h,h*.125,"bold",white,.7*h,"Georgia");
  c.restore();
  text(c,"Estrella Galicia",w*.479,h*.551,h*.587,"bold",white,w*.545,"Georgia");
  circle(c,.795*w,.5*h,h*.165,white);
  star(c,.795*w,.5*h,.156*h,"#d74635",6);
  text(c,"0,0",w*.898,h*.54,h*.576,500,white,w*.14,"Georgia");
}

export function bulls(c,w,h){
  const g=c.createLinearGradient(0,0,0,h);
  g.addColorStop(0,"#035499");g.addColorStop(.51,"#0c3462");g.addColorStop(1,"#0d1942");
  rect(c,0,0,w,h,g);
  for(const s of [-1,1]){
    c.save();c.translate(s<0?0:w,0);c.scale(-s,1);
    c.fillStyle="#087ac3";c.beginPath();c.moveTo(0,h);c.lineTo(w*.184,0);c.lineTo(w*.29,0);c.fill();
    c.fillStyle="#ffcb16";c.beginPath();c.moveTo(0,h);c.lineTo(w*.056,0);c.lineTo(w*.123,0);c.fill();
    c.restore();
  }
  const cx=w*.353;
  circle(c,cx,.487*h,.413*h,"#ffd129");
  for(const s of [-1,1]){
    c.save();c.translate(cx,h*.53);c.scale(s*h,h);
    c.beginPath();c.moveTo(.07,.22);c.lineTo(.12,.06);c.lineTo(.08,-.06);
    c.lineTo(.26,-.013);c.bezierCurveTo(.41,-.49,.78,-.206,1.02,-.27);
    c.lineTo(1.19,-.45);c.lineTo(1.11,-.22);c.lineTo(.96,-.13);c.lineTo(.97,.015);
    c.lineTo(1.25,.25);c.lineTo(.95,.12);c.lineTo(.79,-.025);
    c.lineTo(.51,.084);c.lineTo(.59,.22);c.lineTo(.85,.31);c.lineTo(.54,.312);
    c.lineTo(.384,.19);c.lineTo(.31,.28);c.lineTo(.19,.274);c.closePath();
    c.strokeStyle=white;c.lineWidth=.025;c.stroke();c.fillStyle="#e5243f";c.fill();
    c.restore();
  }
  c.textAlign="center";c.textBaseline="middle";
  c.font="900 "+h*.81+"px Arial";c.lineWidth=h*.065;c.strokeStyle=white;
  c.strokeText("Red Bull",.642*w,.557*h,.36*w);
  c.fillStyle="#ed2140";c.fillText("Red Bull",.642*w,.557*h,.36*w);
}

function wurth(c,w,h){
  rect(c,0,0,w,h,white);rect(c,w*.069,h*.173,w*.185,h*.272,"#c31718");
  rect(c,w*.145,h*.154,w*.032,h*.134,white);
  c.beginPath();c.moveTo(.069*w,.512*h);c.lineTo(.254*w,.512*h);
  c.quadraticCurveTo(.245*w,.759*h,.162*w,.864*h);
  c.quadraticCurveTo(.077*w,.765*h,.069*w,.512*h);
  c.fillStyle="#c31718";c.fill();
  text(c,"WÜRTH",w*.603,h*.591,h*.753,900,"#181b23",w*.62);
}
function dhl(c,w,h){
  rect(c,0,0,w,h,"#ffd526");
  const ink="#df0b23";
  for(let j=0;j<3;j++){
    const y=h*(.575+j*.072);
    rect(c,.052*w,y,.238*w,h*.038,ink);
    rect(c,.711*w,y,.241*w,h*.038,ink);
  }
  c.save();c.transform(1.44,0,-.19,1,-.2*w,0);
  text(c,"DHL",w*.5,h*.546,h*.791,"italic 900",ink,w*.349);
  c.restore();rect(c,.214*w,h*.476,.574*w,h*.043,"#ffd526");
}
export function flag(c,w,h){
  rect(c,0,0,w,h,"#079248");
  c.fillStyle="#ffdc16";c.beginPath();c.moveTo(w*.08,h*.5);c.lineTo(w*.5,h*.084);
  c.lineTo(w*.92,h*.5);c.lineTo(w*.5,h*.916);c.fill();
  circle(c,w*.5,h*.5,h*.248,"#163f89");
  c.beginPath();c.moveTo(w*.5-.24*h,h*.427);
  c.quadraticCurveTo(w*.51,h*.396,w*.5+.227*h,h*.608);
  c.strokeStyle=white;c.lineWidth=.038*h;c.stroke();
  for(let i=0;i<16;i++){
    const a=i*2.39,r=(.049+.138*i/16)*h;
    star(c,w*.5+Math.cos(a)*r,h*.564+Math.sin(a)*r,.011*h,white);
  }
}
function brasil(c,w,h){
  rect(c,0,0,w,h,white);
  const a=["#18884f","#105e99","#ffad17","#00954b","#154498","#008e64"];
  for(let i=0;i<6;i++)text(c,"BRASIL"[i],w*(.18+i*.128),h*.537,h*.73,900,a[i],w*.124);
}
const brand=(color,span,draw)=>({color,span,draw});
export const sponsor={
  galicia:brand(0x075097,9.82,galicia),
  wurth:brand(0xf5f6ef,6.41,wurth),
  motul:brand(0xd61023,5.25,boardCopy("#df1025",white,"MOTUL")),
  brasil:brand(0xffffff,5.7,brasil),
  dhl:brand(0xf6d229,6.6,dhl),
  bulls:brand(0x102453,12.7,bulls),
  gp:brand(0x19191c,6.4,boardCopy("#17171b",white,"MotoGP","italic 900")),
  honda:brand(0xf4f3ec,7.44,boardCopy(white,"#bb1b24","HONDA","900","","Georgia")),
  goias:brand(0xf5f5f2,6.6,boardCopy(white,"#216850","GOIÁS","italic 900","GOVERNO DO ESTADO")),
  go:brand(0x0b6449,8.2,boardCopy("#086445",white,"GOIÂNIA","900","BRASIL")),
  time:brand(0x0c1723,5.9,boardCopy("#081827",white,"TISSOT","900")),
};
const runs=[
  [[0,451,"galicia"],[484,704,"gp"],[721,897,"galicia"],[934,1133,"goias"],[1161,1283,"brasil"],
   [1312,1514,"motul"],[1514,1704,"brasil"],[1792,1835,"gp"],[2013,2123,"time"],
   [2186,2441,"goias"],[2535,2594,"brasil"],[2664,2859,"bulls"],[2895,3025,"brasil"],
   [3040,3100,"bulls"],[3129,3322,"dhl"],[3322,LENGTH,"galicia"]],
  [[0,385,"galicia"],[608,961,"gp"],[1098,1242,"go"],[1316,1684,"gp"],
   [1758,2180,"wurth"],[2239,2410,"honda"],[2423,2591,"brasil"],
   [2626,2710,"goias"],[2744,2829,"gp"],[2918,3000,"bulls"],[3425,LENGTH,"galicia"]],
];
export const ribbonAt=(m,s)=>runs[s<0?0:1].find(([a,b])=>m>=a && m<b)?.[2];
