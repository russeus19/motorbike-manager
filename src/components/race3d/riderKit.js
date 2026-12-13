// El mono comparte una textura con los dorsales. Cada canal
// representa una tinta: equipo, neutro y color personal del piloto.
export const panels = ["back", "back", "arm", "sleeve", "glove", "thigh", "shin", "boot"];
export const KIT_SIZE = 1024;
const tileW = KIT_SIZE / 2, tileH = KIT_SIZE / 4;

export function kitUV(panel, u, v) {
  const x = panel % 2 * tileW + 6 + u * (tileW - 12);
  const y = Math.floor(panel / 2) * tileH + 6 + v * (tileH - 12);
  // El cuero usa U inferior a -2. El valor -1 indica pintura lisa.
  return [-2 - x / KIT_SIZE, y / KIT_SIZE];
}

// Toda la primera fila sigue la espalda. Evita una costura UV en la joroba.
export function backUV(u,v) {
  return [-2-(6+u*(KIT_SIZE-12))/KIT_SIZE, (6+v*(tileH-12))/KIT_SIZE];
}

export function paintLeathers(ctx, offset) {
  if (!ctx.save || typeof Path2D === "undefined") return;
  const team="#fc0000", ink="#001600", dark="#002900", grey="#005900";
  const blade="#00c400", snow="#00f700", mist="#00db00", slate="#007600";
  let width=tileW;
  const path=(d,fill,edge=0)=>{
    const shape=new Path2D(d);
    if(fill) {ctx.fillStyle=fill;ctx.fill(shape);}
    if(!edge) return;
    ctx.lineJoin="round";
    ctx.strokeStyle="#0009";ctx.lineWidth=3.1;ctx.stroke(shape);
    ctx.strokeStyle="#fff6";ctx.lineWidth=.85;ctx.stroke(shape);
    ctx.setLineDash([2,2]);ctx.strokeStyle="#fff9";ctx.lineWidth=.9;
    ctx.save();ctx.translate(0,1.8);ctx.stroke(shape);ctx.restore();ctx.setLineDash([]);
  };
  const rect=(y,h,col)=>{ctx.fillStyle=col;ctx.fillRect(0,y,width,h);};
  function pair(fn) {
    fn();ctx.save();ctx.translate(width,0);ctx.scale(-1,1);fn();ctx.restore();
  }
  function fold(x,y,w,bend,alpha=.4,thick=2) {
    const p=new Path2D(`M${x} ${y} q${w/2} ${bend} ${w} 0`);
    const grad=ctx.createLinearGradient(x,0,x+w,0);
    grad.addColorStop(0,"#0000");grad.addColorStop(.24,"#000b");
    grad.addColorStop(.62,"#000a");grad.addColorStop(1,"#0000");
    ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=grad;ctx.lineWidth=thick;ctx.stroke(p);
    ctx.globalAlpha=alpha*.52;ctx.translate(0,-thick);ctx.strokeStyle="#fff8";ctx.stroke(p);ctx.restore();
  }
  function ribs(x,y,w,h,step=5) {
    for(let i=0;i<h;i+=step) fold(x,y+i,w,4,.78,step*.45);
  }
  panels.forEach((name,i)=>{
    if (i===1) return;
    width=name==="back"?KIT_SIZE:tileW;
    ctx.save();
    ctx.translate(i%2*tileW,offset+Math.floor(i/2)*tileH);
    ctx.beginPath();ctx.rect(0,0,width,tileH);ctx.clip();
    rect(0,tileH,team);
    if(name==="back") {
      // Asiento y espalda en el color de la escudería. La tira elástica
      // lumbar queda por debajo de la punta inferior de la joroba.
      pair(()=>{
        path("M729 0 Q790 26 842 78 L855 74 Q813 23 762 0Z",mist);
        path("M765 71 Q839 126 816 214 L858 232 Q894 135 787 64Z",slate,1);
        path("M790 74 Q853 131 837 190 Q851 113 790 74Z",dark);
        path("M811 78 Q901 140 882 217 L915 192 Q905 129 811 78",blade,1);
        path("M803 179 Q833 201 848 215 L899 246 L761 223Z",team,1);
        // Contorno cosido, fino en la punta, ancho bajo la nuca.
        path("M512 98 C596 98 676 137 713 167 Q742 189 704 204 Q636 211 512 211",null,1);
        path("M588 122 C638 136 674 153 700 184 Q705 193 687 193 L633 185 C633 164 601 139 588 122Z",slate,1);
        path("M601 131 Q667 153 691 188 L639 182 Q634 154 601 131",grey);
        path("M683 173 Q711 187 738 198 L784 190 L755 182Z",mist);
        path("M723 196 Q781 194 818 211 L790 217 L737 208Z",dark,1);
        path("M717 90 Q802 124 787 157",null,1);
        fold(704,110,110,13,.22);fold(690,122,112,19,.17);fold(712,129,89,21,.19);
        fold(605,82,107,9,.21);fold(560,87,135,9,.18);
      });
      rect(58,21,slate);ribs(0,58,width,21,3.8);
      path("M0 58H1024 M0 79H1024",null,1);
      path("M0 60H1024 M0 77H1024",null,1);
      rect(219,8,blade);
      rect(226,8,dark);
    }else if(name==="arm") {
      path("M45 31 Q187 86 158 130 L111 204 L44 223 L82 134 Q110 84 45 31",slate,1);
      path("M64 54 Q158 103 146 128 L92 182 L104 136 Q134 95 64 54",dark);
      path("M266 39 Q323 4 397 33 L424 68 Q421 98 363 97 L305 80Z",blade,1);
      path("M291 41 Q340 13 389 35 L407 70 L352 84Z",snow,1);
      path("M239 100 Q329 119 422 103 M266 105 Q360 123 423 108",null,1);
      path("M418 125 Q477 148 463 184 L449 174 L452 161Z",mist,1);
      path("M276 173 Q372 163 430 185 L411 200 Q378 178 276 173Z",slate,1);
      path("M275 193 Q364 173 426 202 L436 216 Q374 189 275 193Z",mist);
      ribs(106,122,86,72);
      for(let j=0;j<5;j++)fold(274,124+j*14,139-j*4,j%2?-17:11,.25);
    }else if(name==="sleeve") {
      path("M0 0 H118 Q147 70 66 137 L30 186 H0Z M512 0 H481 Q455 73 501 160 L512 236Z",slate,1);
      path("M306 7 Q359 2 405 30 L410 61 Q394 89 335 85 L309 68Z",blade,1);
      path("M320 58 L379 27 L421 56 L390 70 L405 92 L364 82 L348 96 L339 68Z",snow);
      path("M402 86 Q392 133 340 177 L364 171 L412 105",mist,1);
      ribs(100,41,97,102);
      for(let j=0;j<4;j++)fold(263,113+j*9,99,16,.22);
    }else if(name==="glove") {
      rect(0,256,ink);rect(6,72,snow);rect(9,8,dark);rect(89,8,blade);
      path("M170 8 L401 27 L464 67 L378 51 L280 74 L164 41Z",ink,1);
      path("M160 71 L327 55 L460 98 L428 95 L240 77Z",grey);
      path("M106 181 L162 104 Q242 78 370 113 L429 174 L312 221 L183 206Z",snow,1);
      path("M127 156 Q264 113 421 143 L410 160 Q252 144 162 178Z",ink,1);
      for(let j=0;j<4;j++){
        const x=147+j*59;
        path(`M${x} 187 q18 -45 47 -23 l-2 38 -34 4Z`,dark,1);
        fold(x,180,51,-13,.8);
      }
      ribs(149,85,239,24,4);
    }else if(name==="thigh") {
      path("M0 0 H54 Q89 82 128 185 L99 212 H0Z M512 0 H482 Q484 162 429 212 L458 256 H512Z",slate,1);
      path("M0 0 Q63 67 91 194 L0 201Z M512 89 Q491 149 473 207 L512 199Z",dark);
      path("M344 0 Q381 78 365 129 L355 171 Q402 75 356 0Z",slate,1);
      path("M330 0 Q369 75 346 146 L340 94 L316 0Z",mist);
      path("M349 11 Q378 79 370 113",null,1);
      path("M239 173 Q307 160 410 171 L420 191 Q320 173 239 191Z",grey,1);
      path("M224 197 L242 181 Q316 168 386 187 L401 210 L349 247 L280 224Z",mist,1);
      path("M247 193 L259 182 L301 180 L354 192 L308 198 L282 215 L281 193Z",snow);
      ribs(156,149,189,25,4);
      for(let j=0;j<7;j++)fold(223+j*4,48+j*16,116,20-j*4,.19,2.4);
      fold(212,111,82,-23,.35);
    }else if(name==="shin") {
      rect(0,256,team);rect(8,121,snow);rect(9,16,grey);rect(127,8,dark);
      path("M382 28 L338 85 L326 115 L423 117 L397 95 L413 72Z",slate,1);
      path("M302 30 L310 63 L274 86 L257 75 L244 99 L239 43Z",blade);
      path("M81 134 H331 Q295 152 288 191 L252 213 L90 189Z",dark,1);
      ribs(164,136,135,52,6);
      fold(294,140,102,-9);fold(320,149,95,11);
    }else {
      rect(0,256,snow);
      path("M0 0 H188 V256 H0Z M512 0 H450 L419 159 L375 251 H512",ink,1);
      path("M286 0 H412 L394 68 L352 96 L342 77 L300 67Z",ink,1);
      path("M366 44 Q425 92 364 130 L334 112 L345 151 L305 161 L343 90Z",grey,1);
      path("M234 91 Q308 79 340 101 L335 180 L263 193 L215 161Z",ink,1);
      path("M311 143 L356 152 L402 204 L370 193 L324 155Z",dark);
      path("M91 245 L230 206 L288 192 L424 218 L419 256 H100Z",ink,1);
      ribs(193,104,155,64,7);
    }
    // Perforaciones y pliegues siguen el corte de cada pieza del mono.
    if(["arm","sleeve","thigh","back"].includes(name)){
      // En el torso la tela recorre toda la fila del atlas. Compensar la
      // proporción para evitar franjas al verla desde la cámara trasera.
      const back=name==="back";
      ctx.fillStyle=back?"#0003":"#0004";
      const dx=back?10:5,dy=back?3:4;
      for(let j=1;j<255;j+=dy) {
        const shift=Math.floor(j/dy)%2*dx/2;
        for(let k=shift;k<width;k+=dx) ctx.fillRect(k,j,back?2.3:1.4,back?.85:1.35);
      }
    }
    if (name==="arm"||name==="sleeve"||name==="thigh") {
      const start=name==="thigh"?100:name==="sleeve"?103:120;
      for(let j=0;j<5;j++) {
        const x=308+26*Math.sin(3.21*j+i);
        const y=start+j*8, l=50+29*Math.cos(i*j), d=Math.sin(i+j)*18;
        ctx.save();ctx.translate(x,y);ctx.rotate(.31*Math.sin(i+j*2));
        fold(-l*.4,0,l,d,.17,4.3);fold(-l*.4,1,l,d,.28,1.1);ctx.restore();
      }
    }
    const shade=ctx.createLinearGradient(0,0,0,tileH);
    shade.addColorStop(0,"#0006");shade.addColorStop(.15,"#0000");
    shade.addColorStop(.82,"#0000");shade.addColorStop(1,"#0005");
    rect(0,256,shade);
    ctx.restore();
  });
}
