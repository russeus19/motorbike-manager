import { boardCopy, rect, text } from "../common/lettering.js";

const white="#f7f8f6";
export function motor(c,w,h){
  rect(c,0,0,w,h,"#e20b1d");
  // Letra ancha para que la rotulación siga legible con mipmaps.
  c.save();
  c.translate(w*.5,h*.53);
  c.transform(w/(h*4.44),0,-.076,1,0,0);
  c.fillStyle=c.strokeStyle=white;c.textAlign="center";c.textBaseline="middle";
  c.font="900 "+(.91*h)+"px Arial";c.lineWidth=.043*h;
  c.lineJoin="round";
  c.strokeText("MOTUL",0,0,4*h);c.fillText("MOTUL",0,0,4*h);c.restore();
}
export function timekeeper(c,w,h){
  const n="#14151a";
  rect(c,0,0,w,h,white);
  c.save();c.translate(.49*w,h*.5);c.scale(w/6.75,h);
  rect(c,-3,-.331,.665,.662,n);
  rect(c,-2.262,-.331,.665,.662,"#df1821");
  rect(c,-2.951,-.257,.57,.131,white);rect(c,-2.723,-.16,.119,.417,white);
  rect(c,-2.174,-.06,.484,.125,white);rect(c,-1.993,-.25,.126,.5,white);
  c.restore();
  text(c,"TISSOT",.609*w,h*.553,h*.84,"900",n,w*.621);
}
export function valencian(c,w,h){
  rect(c,0,0,w,h,"#f46b14");
  c.save();c.translate(0,h*.125);c.transform(1,0,-.19,1,0,0);
  for(let k=0;k<3;k++){
    const start=[.03,.095,.15][k];
    for(let i=0;i<5-k;i++){
      rect(c,(start+i*.027)*w,h*k*.26,w*(.0075+i*.003),h*.213,white);
    }
  }
  c.restore();
  text(c,"CIRCUIT",w*.394,h*.32,h*.424,"italic 700",white,w*.338);
  text(c,"RICARDO TORMO",w*.558,h*.709,h*.507,"italic 900",white,w*.745);
}
const brand=(color,span,draw)=>({color,span,draw});
export const sponsor={
  motul:brand(0xe20b1d,5.08,motor),
  time:brand(0xffffff,7.37,timekeeper),
  circuit:brand(0xe76f17,7.74,valencian),
  verde:brand(0x82c41f,7.58,boardCopy("#86c61d",white,"MOVISTAR","italic 900")),
  azul:brand(0x15376a,6.8,boardCopy("#163a93",white,"MICHELIN","italic 900")),
  gp:brand(0x1b1b20,6.35,boardCopy("#16161a",white,"MotoGP","italic 900")),
  dhl:brand(0xfeda12,6.43,boardCopy("#ffda17","#cf1421","DHL","italic 900")),
};

export function brandAt(key,u,v){
  switch(key){
    case "meta":case "boxes":return "motul";
    case "roja":
      if(u< -280)return v< -103?"gp":"motul";
      if(u< -42)return "time";
      if(u<202)return "time";
      return u>340?"azul":null;
    case "amarilla":return v< -226?"verde":v< -98?"azul":"motul";
    case "azul":return v< -310?"verde":null;
    case "recta interior":return u< -123?"gp":"motul";
    case "enlace":return "circuit";
    case "salida":return u>448?"motul":null;
    case "interior":return v< -91?"azul":"circuit";
    case "hospital":return "motul";
    case "verde":return "dhl";
    case "estanque":case "entrada":return "motul";
    default:return null;
  }
}
