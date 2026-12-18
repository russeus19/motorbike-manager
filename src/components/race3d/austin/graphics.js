import { boardCopy, rect, text } from "../common/lettering.js";

const white="#f6f5f0";
export function texas(ctx,w,h){
  rect(ctx,0,0,w,h,white);rect(ctx,0,h*.5,w,h*.5,"#cd162f");
  rect(ctx,0,0,w/3,h,"#103565");
  ctx.beginPath();
  for(let i=0;i<10;i++){
    const r=(i%2?.077:.194)*h;
    ctx.lineTo(w/6+r*Math.sin(i*Math.PI/5),h*.5-r*Math.cos(i*Math.PI/5));
  }
  ctx.closePath();ctx.fillStyle=white;ctx.fill();
}
export function standFlag(c,kind,w,h){
  if(kind===0)return texas(c,w,h);
  rect(c,0,0,w,h,white);
  for(let i=0;i<13;i+=2)rect(c,0,i*h/13,w,h/13+.33,"#c42035");
  rect(c,0,0,.4*w,7*h/13,"#20385b");
  for(let i=0;i<9;i++){
    for(let j=0;j<6-i%2;j++){
      c.beginPath();c.arc(w*(.033+.066*j+(i%2)*.033),h*(i+1)*.053,4.35,0,Math.PI*2);
      c.fillStyle=white;c.fill();
    }
  }
}
export function austin(c,w,h){
  rect(c,0,0,w,h,"#0f2039");
  for(let i=0;i<3;i++){
    c.strokeStyle=["#e53336","#ff6840","#ffc343"][i];c.lineWidth=h*.074;
    c.beginPath();c.moveTo(w*.033,h*(.78-i*.158));
    c.bezierCurveTo(.137*w,h*(.81-i*.17),w*.071,h*(.3-i*.086),w*.159,h*(.24-i*.062));c.stroke();
  }
  text(c,"CIRCUIT OF THE AMERICAS",w*.56,h*.505,h*.558,"italic 900",white,w*.798);
}
export function gp(c,w,h){
  rect(c,0,0,w,h,"#152041");
  rect(c,0,h*.929,w,h*.075,"#c41737");
  text(c,"Red Bull",w*.5,h*.497,h*.81,"900",white,w*.91);
  text(c,"Red Bull",w*.5,h*.5,h*.764,"900","#ed153a",w*.88);
}
const brand=(color,span,draw)=>({color,span,draw});
export const sponsor={
  cota:brand(0x162337,8.64,austin),gp:brand(0x17224a,6.54,gp),
  motul:brand(0xd8112a,5.13,boardCopy("#d8112a",white,"MOTUL","italic 900")),
  dhl:brand(0xffdb0b,6.7,boardCopy("#ffdb0b","#c90925","DHL","italic 900")),
  time:brand(0xfafaf8,6.76,boardCopy("#fafaf8","#152133","TISSOT","900")),
  race:brand(0x191b21,6.42,boardCopy("#191b21",white,"MotoGP","italic 900")),
};
export function brandAt(m,s){
  if(s<0){
    if(m<34 || m>5100)return "race";
    if(m>1120 && m<1320 || m>4333 && m<4514)return "gp";
    if(m>1526 && m<1583)return "motul";
    if(m>3637 && m<3810)return "dhl";
    if(m>4606 && m<4719)return "cota";
    return null;
  }
  if(m>5220 || m<42)return "gp";
  if(m>267 && m<397)return "motul";
  if(m>927 && m<1076 || m>3400 && m<3495)return "gp";
  if(m>1589 && m<1720 || m>3924 && m<4042)return "dhl";
  if(m>2176 && m<2356 || m>4688 && m<4799)return "time";
  if(m>4989 && m<5073)return "cota";
  return null;
}
