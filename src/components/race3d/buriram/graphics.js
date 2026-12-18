// Rotulación vectorial preparada en el cliente. No se descargan imágenes,
// tipografías ni logotipos externos durante la carrera.
const white="#f7faf8", navy="#132438", red="#d1212d";
const fill=c=>"#"+c.toString(16).padStart(6,"0");
function text(c,s,x,y,size,weight,color,w,font="Arial"){
  c.fillStyle=color;c.textAlign="center";c.textBaseline="middle";
  c.font=weight+" "+size+"px "+font;
  c.fillText(s,x,y,w);
}
function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
export function boardCopy(bg,fg,title,style="900",sub="",font="Arial"){
  return (c,w,h)=>{
    rect(c,0,0,w,h,bg);
    text(c,title,w/2,h*(sub?.39:.54),h*(sub?.62:.83),style,fg,w*.93,font);
    if(sub)text(c,sub,w/2,h*.82,h*.213,"700",fg,w*.95);
  };
}
function crest(c,x,y,h){
  c.save();
  c.translate(x,y);
  c.fillStyle=white;
  for(const s of [-1,1]){
    c.save();c.scale(s*h,h);
    c.beginPath();c.moveTo(.12,.27);c.lineTo(.11,.06);
    c.bezierCurveTo(.04,.31,-.02,.04,.055,-.05);
    c.lineTo(.08,.095);c.lineTo(.125,-.15);
    c.bezierCurveTo(.19,-.257,.36,-.16,.41,-.169);
    c.bezierCurveTo(.61,-.17,.77,-.098,.74,.075);
    c.lineTo(.73,.27);c.lineTo(.62,.27);c.lineTo(.57,.094);
    c.lineTo(.45,.088);c.lineTo(.412,.27);c.lineTo(.29,.27);c.lineTo(.272,.085);c.lineTo(.235,.27);
    c.fill();c.restore();
  }
  c.beginPath();c.arc(0,-.309*h,.096*h,0,Math.PI*2);c.fill();
  c.restore();
}
export function chang(c,w,h){
  rect(c,0,0,w,h,"#12603f");
  crest(c,w*.21,h*.56,h*.69);
  text(c,"Chang",w*.62,h*.48,h*.88,"italic bold",white,w*.61,"Georgia");
}
export function pt(c,w,h){
  rect(c,0,0,w,h,"#278437");
  c.fillStyle=white;c.beginPath();c.arc(w*.157,h/2,.378*h,0,2*Math.PI);c.fill();
  text(c,"PT",w*.16,.54*h,h*.4,"italic 900",red,h*.61);
  text(c,"Maxnitron",w*.588,.534*h,h*.631,"italic 900",white,w*.666);
  rect(c,w*.473,h*.768,w*.104,h*.035,red);
}
function timing(c,w,h){
  rect(c,0,0,w,h,"#101a23");
  text(c,"Chang",w*.164,h*.454,h*.724,"italic bold",white,w*.242,"Georgia");
  text(c,"INTERNATIONAL CIRCUIT",w*.608,h*.51,h*.47,"bold",white,w*.614);
  rect(c,w*.939,h*.16,w*.004,h*.68,"#afbece");
  text(c,"BRIC",w*.97,h*.52,h*.23,"900",white,w*.044);
  rect(c,0,h*.975,w,h*.025,"#8da0af");
}
export function copyRepeated(draw,n){
  return (c,w,h)=>{
    for(let i=0;i<n;i++){
      c.save();c.translate(i*w/n,0);draw(c,w/n,h);c.restore();
    }
  };
}
const brand=(color,span,label,fg=white,font="Arial",weight="900")=>({
  color,span,draw:boardCopy(fill(color),fg,label,weight,"",font),
});
function sportPanel(c,w,h){
  rect(c,0,0,w,h,white);
  c.save();
  c.translate(.126*w,.58*h);c.scale(h,h);
  for(const [color,y] of [["#b8305a",-.29],["#344290",-.115],["#bc2d55",.064]]){
    c.fillStyle=color;c.beginPath();c.moveTo(-.28,y+.21);
    c.bezierCurveTo(-.13,y-.13,.04,y-.13,.25,y-.18);
    c.lineTo(.18,y-.03);c.quadraticCurveTo(-.06,y-.01,-.28,y+.21);c.fill();
  }
  c.restore();
  text(c,"NSDF",w*.309,h*.466,h*.46,"bold","#394875",w*.232);
  rect(c,w*.205,h*.72,w*.205,h*.017,"#b73055");
  for(let i=0;i<3;i++){
    c.strokeStyle=["#485a82","#ac4e71","#ba8838"][i];c.lineWidth=.039*h;
    c.beginPath();c.arc(w*(.685+.043*i),h*(i%2?.331:.437),h*.14,0,Math.PI*2);c.stroke();
  }
  text(c,"SAT",w*.73,h*.74,h*.256,"bold","#293457",w*.275);
}
// Panel bicolor de la recta que lleva a la curva 8, con dos paños
// centrales rojos y los extremos blancos. Se pinta a la escala del soporte.
function leo(c,w,h){
  const wide=w>h*8, full=w;
  c.save();
  if(wide){c.translate(w*.18,0);w*=.64}
  rect(c,0,0,w,h,"#bc2630");
  for(let i=0;i<2;i++){
    const x=(i+.5)*w/2;
    rect(c,x-w*.158,h*.113,w*.312,h*.774,white);
    text(c,"LEO",x,.554*h,h*.83,"900","#bd2633",w*.262,"Georgia");
    for(const side of [-1,1]){
      const u=x+side*w*.202;
      c.fillStyle="#ebb85c";
      c.beginPath();c.moveTo(u-.036*w,h*.214);c.lineTo(u+.036*w,h*.214);
      c.lineTo(u+.032*w,h*.633);c.lineTo(u,h*.792);c.lineTo(u-.032*w,h*.633);
      c.closePath();c.fill();
      text(c,"L",u,h*.476,h*.476,"bold","#6c2523",w*.042,"Georgia");
    }
  }
  c.restore();w=full;
  if(wide){
    for(const v of [0,.82]){
      rect(c,w*v,0,.18*w,h,white);
      const x=w*(v+.09);
      text(c,"BRIC",x,h*.518,h*.51,"italic 900","#253964",.136*w);
    }
  }
}
function roundPT(c,w,h){
  rect(c,0,0,w,h,"#237f37");
  c.fillStyle=white;c.beginPath();c.arc(w*.5,h*.5,h*.39,0,Math.PI*2);c.fill();
  text(c,"PT",w*.5,h*.539,h*.45,"italic 900",red,h*.61);
}
export const sponsor={
  leo:{color:0xbc2630,span:6.18,draw:leo},
  roundPT:{color:0x237f37,span:2.55,draw:roundPT},
  chang:{color:0x12603f,span:6.25,draw:chang},
  pt:{color:0x278437,span:5.48,draw:pt},
  circuit:{color:0x101a23,span:11.2,draw:timing},
  michelin:brand(0x134398,5.32,"MICHELIN",white,"Arial","italic 900"),
  dhl:brand(0xffca1c,4.78,"DHL",red,"Arial","italic 900"),
  honda:brand(0xfafafa,5.55,"HONDA",red,"Georgia"),
  petronas:brand(0x079a90,6.12,"PETRONAS",white,"Arial","italic 900"),
  motul:brand(0xdd1825,4.78,"MOTUL"),
  thai:brand(0x254284,5.6,"THAILAND",white,"Georgia","italic bold"),
  buriram:brand(0x112345,6.32,"BURIRAM",white,"Arial","italic 900"),
  racing:brand(0x242931,6.32,"RACING",white,"Arial","italic 900"),
  control:brand(0x101520,6.32,"RACE CONTROL"),
  sports:{color:0xf0f0ef,span:6.96,draw:sportPanel},
};
export function ribbonAt(d,side){
  if(d<192 || d>4380 || (side<0 && d>4203 && d<4336)){
    return side>0 || d<192?"roundPT":"pt";
  }
  if(side<0){
    if(d>=396 && d<707)return "chang";
    if(d>=965 && d<1217)return "sports";
    if(d>=1251 && d<1527)return "chang";
    if(d>=2446 && d<2692)return "michelin";
    if(d>=3045 && d<3326)return "motul";
    if(d>=3361 && d<3508)return "dhl";
    if(d>=3563 && d<3891)return "petronas";
  }else{
    if(d>=1462 && d<1721)return "chang";
    if(d>=2201 && d<2368)return "buriram";
    if(d>=2370 && d<2780)return d<2490?"dhl":"michelin";
    if(d>=2960 && d<3162)return "leo";
    if(d>=3162 && d<3301)return "motul";
    if(d>=3538 && d<3741)return "petronas";
  }
  return null;
}
export function distanceCopy(meters){
  return (c,w,h)=>{
    rect(c,0,0,w,h,"#192635");
    rect(c,w*.035,h*.018,w*.93,h*.964,white);
    const chars=String(meters).split("");
    chars.forEach((v,i)=>text(c,v,w/2,h*((i+.5)/chars.length+.019),
      Math.min(h*.98/chars.length,w*.96),"900",navy,w*.8));
  };
}
