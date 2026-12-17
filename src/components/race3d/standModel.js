import * as THREE from "three";

// Las cotas son metros. La altura se mide hasta la última fila.
export const STAND_TYPES = {
  principal: { minHeight: 7, rows: 22, height: 14, color: "#e33147", roof: true },
  cubierta: { rows: 16, height: 9, color: "#1977c8", roof: true },
  abierta: { rows: 15, height: 8, color: "#ee7629" },
  tubularCubierta: { rows: 13, height: 8, color: "#078a78", roof: true },
  tubular: { rows: 11, height: 7, color: "#2c60ca" },
  talud: { rows: 12, height: 5, color: "#9bac71" },
  pelouse: { rows: 9, height: 4, color: "#73a349" },
  hospitality: { minHeight: 6, rows: 4, height: 9, color: "#117b98", roof: true },
};
const clip = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (x, fallback, a, b) => Number.isFinite(x) ? clip(x,a,b) : fallback;
export function standSettings(site = {}) {
  const type = Object.hasOwn(STAND_TYPES, site.type) ? site.type :
    site.main ? "principal" : site.roof ? "cubierta" : "abierta";
  const style = STAND_TYPES[type];
  return { type, main: type === "principal", roof: !!style.roof,
    rows: Math.round(num(site.rows,style.rows,3,type==="hospitality"?8:28)),
    height: num(site.height,style.height,style.minHeight||2,19),
    color: /^#[a-f0-9]{6}$/i.test(site.color) ? site.color : style.color,
    occupancy: Math.round(num(site.occupancy,78,0,100)),
    ads: site.ads == null ? type !== "pelouse" : site.ads === true };
}
const unit = (x,z) => {const l = Math.hypot(x,z)||1;return [x/l,z/l]};
const mix = (a,b,f) => a+(b-a)*f;
const pair = v => Array.isArray(v) && v.length===2 && v.every(n=>Number.isFinite(n)&&Math.abs(n)<50000);

// Frente continuo que puede cruzar la meta. La fila trasera sigue la
// normal local de cada punto, no la cuerda entre los dos extremos.
export function frontage(site) {
  const {x,z,nx,nz,width:w} = site;
  const front=site.front || (site.a && site.b ? [site.a,site.b] :
    [[x-nz*w/2,z+nx*w/2],[x+nz*w/2,z-nx*w/2]]);
  if (!Array.isArray(front) || front.length<2 || front.length>4000 || !front.every(pair)) return null;
  const normals=site.outward || front.map(()=>[nx,nz]);
  if (!Array.isArray(normals) || normals.length!==front.length ||
      !normals.every(v=>pair(v)&&Math.abs(Math.hypot(...v)-1)<.02)) return null;
  const dist=[0];
  const xs=front.map(p=>p[0]),zs=front.map(p=>p[1]);
  const bounds={minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};
  for(let i=1;i<front.length;i++){
    const [a,b]=front[i], [c,d]=front[i-1];
    dist.push(dist[i-1]+Math.hypot(a-c,b-d));
  }
  const width=dist.at(-1);
  if(width<1 || width>8000) return null;
  const depth=num(site.depthM,16,3,16);
  function frame(u){
    let i=0,h=front.length-1;
    while(h-i>1){const j=(i+h)>>1;if(dist[j]<=u)i=j;else h=j}
    const t=(u-dist[i])/(dist[h]-dist[i]||1);
    const [a,b]=front[i], [c,d]=front[h], [e,f]=normals[i], [g,k]=normals[h];
    const [nx,nz]=unit(mix(e,g,t),mix(f,k,t));
    return { x:mix(a,c,t),z:mix(b,d,t),nx,nz };
  }
  function at(u,y,d){
    const p=frame(u),off=d*depth/16;
    return [p.x+p.nx*off,y,p.z+p.nz*off];
  }
  const mid=frame(width/2);
  const handed=(front[1][0]-front[0][0])*normals[0][1]-(front[1][1]-front[0][1])*normals[0][0];
  return { width,depth,bounds,at,frame,front,normals,mid,reverse:handed<0,curved:front.length>2 };
}

export function readStands(record, model) {
  if(!record || !Array.isArray(record.stands) || !record.stands.length ||
    !Number.isFinite(record.lengthM) || Math.abs(record.lengthM-model.lengthM)>1) return [];
  const sites=[];
  for(const s of record.stands.slice(0,500)){
    if(!s || typeof s!=="object")continue;
    const profile=frontage(s);
    if(!profile)continue;
    sites.push({...standSettings(s), ...profile.mid, width:profile.width, profile, manual:true,
      side:s.side===-1?-1:1, name:typeof s.name==="string"?s.name:""});
  }
  return sites;
}

// El público y las butacas comparten una textura por combinación de color
// y ocupación. Los pasillos se separan físicamente al generar las filas.
export function audience(style) {
  const canvas=document.createElement("canvas");
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext("2d");
  let seed=127;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=a=>a[Math.floor(rand()*a.length)];
  const shirts=["#ec3d27","#fcbe16","#14469c","#f7fafb","#06a1a1","#dd2029","#7858b3","#31374c","#eeeeee","#111621","#ff793d","#131620"];
  const skins=["#eab791","#e4a780","#ac7150","#8e563d","#f0c4a4"];
  const grass=style.type==="pelouse",stone=style.type==="talud";
  function oval(x,y,w,h,color){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
  }
  for(let i=0;i<8;i++)for(let j=0;j<32;j++){
    const x=16+32*j,y=64*i+61;
    c.save();c.translate(x,y);
    if(!grass&&!stone){
      c.fillStyle="#283041";c.fillRect(-10,-8,20,9);
      c.fillStyle=style.color;
      if(c.roundRect){c.beginPath();c.roundRect(-14,-29,28,26,4);c.fill()}else c.fillRect(-14,-29,28,26);
      c.fillStyle="#0003";c.fillRect(-12,-19,24,12);
      c.fillStyle="#ffffff55";c.fillRect(-11,-28,22,2);
    }
    const here=rand()*100<style.occupancy,skin=pick(skins),shirt=pick(shirts),hair=pick(["#221a15","#402919","#c49959","#130e0d"]);
    c.translate((rand()-.5)*3,rand()*3);
    c.scale(.88+.12*rand(),.88+.12*rand());
    const cap=rand()<.52,arm=rand()<.14;
    if(here){
      c.fillStyle="#151e2f";c.fillRect(-10,-16,8,15);c.fillRect(2,-16,8,15);
      c.fillStyle=skin;c.fillRect(-4,-43,8,10);
      c.fillStyle=shirt;if(c.roundRect){c.beginPath();c.roundRect(-12,-38,24,25,6);c.fill()}else c.fillRect(-12,-38,24,25);
      c.fillStyle="#07122b44";c.fillRect(-11,-20,22,7);
      c.strokeStyle=skin;c.lineCap="round";c.lineWidth=4;
      for(const side of [-1,1]){
        c.beginPath();c.moveTo(side*11,-29);c.lineTo(side*13,arm?-42:-19);c.lineTo(side*(arm?11:6),arm?-51:-15);c.stroke();
      }
      oval(0,-46,6.1,7.8,skin);oval(0,-51,6.5,4.2,cap?shirt:hair);
      if(cap){c.fillStyle=shirt;c.fillRect(-7,-51,15,3)}
    }
    c.restore();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.wrapS=THREE.RepeatWrapping;map.anisotropy=4;
  return new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide,alphaTest:.43,vertexColors:true});
}

function buffers(){
  const pos=[],rgb=[],uv=[],index=[],colors=new Map();
  function quad(a,b,c,d,hex,shade=1,tile=null){
    if(!colors.has(hex))colors.set(hex,new THREE.Color(hex));
    const color=colors.get(hex),i=pos.length/3;
    pos.push(...a,...b,...c,...d);
    for(let k=0;k<4;k++)rgb.push(color.r*shade,color.g*shade,color.b*shade);
    index.push(i,i+1,i+2,i,i+2,i+3);
    if(tile)uv.push(...tile);
  }
  function build(){
    const geo=new THREE.BufferGeometry();
    geo.setIndex(index);
    geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute("color",new THREE.Float32BufferAttribute(rgb,3));
    if(uv.length)geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    geo.computeVertexNormals();geo.computeBoundingSphere();return geo;
  }
  return {quad,build};
}


export function buildStand(site, pool=new Map(), detail=false){
  const style=standSettings(site),{type,color,height:H,rows,roof,ads}=style;
  const shape=site.profile||frontage(site);
  const {at:P,width:W,curved}=shape;
  const vip=type==="hospitality",main=type==="principal",grass=type==="pelouse",hill=type==="talud";
  const metal=type==="tubular"||type==="tubularCubierta";
  const solid=buffers(),crowd=buffers(),q=solid.quad;
  const steel=0x4c6071,white=0xe6eced,iron=0x253343,concrete=0xacb4b8;
  const modules=Math.max(1,Math.round(W/(metal?6:11)));
  const bay=W/modules;
  const cuts=curved?Math.max(1,Math.ceil(W/(detail?2.4:5))):1;
  const step=W/cuts;
  function along(a,b,emit){
    const n=Math.max(1,Math.ceil((b-a)/step-.000001));
    for(let i=0;i<n;i++)emit(mix(a,b,i/n),mix(a,b,(i+1)/n));
  }
  function strip(y,z,Y,Z,col,light=1,a=0,b=W){
    along(a,b,(l,r)=>q(P(l,y,z),P(r,y,z),P(r,Y,Z),P(l,Y,Z),col,light));
  }
  function box(a,b,y,h,z,d,col,light=1){
    const Y=y+h,Z=z+d;
    strip(y,z,Y,z,col,light,a,b);
    strip(Y,z,Y,Z,col,light*1.07,a,b);
    strip(Y,Z,y,Z,col,light*.82,a,b);
    strip(y,Z,y,z,col,light*.58,a,b);
    for(const l of [a,b])q(P(l,y,z),P(l,Y,z),P(l,Y,Z),P(l,y,Z),col,light*.85);
  }
  function band(y,h,z,d,col,light){box(0,W,y,h,z,d,col,light)}
  function post(u,z,a,b,w,col){box(u-w/2,u+w/2,a,b-a,z-w/2,w,col)}
  function beam(a,b,w,col){
    const p=new THREE.Vector3(...P(...a)),end=new THREE.Vector3(...P(...b)),axis=end.clone().sub(p).normalize();
    const t=new THREE.Vector3().crossVectors(axis,Math.abs(axis.y)>.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0)).normalize().multiplyScalar(w/2);
    const v=new THREE.Vector3().crossVectors(t,axis);
    const verts=point=>[[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j])=>point.clone().addScaledVector(t,i).addScaledVector(v,j).toArray());
    const A=verts(p),B=verts(end);
    for(let i=0;i<4;i++){const j=(i+1)%4;q(A[i],B[i],B[j],A[j],col,i%2?1:.76)}
  }
  function railing(y,z,h=1.04){
    band(y+h,.075,z,.09,white);
    strip(y+.48*h,z,y+.48*h+.045,z,steel);
    const n=Math.max(1,Math.round(W/(detail?2.7:4.7)));
    for(let i=0;i<=n;i++)post(W*i/n,z,y,y+h,.065,steel);
  }
  function glass(lo,hi,z){
    const n=Math.max(1,Math.round(W/3));
    for(let i=0;i<n;i++){
      const a=i*W/n,b=(i+1)*W/n;
      const shade=.79+.2*Math.cos(i*.63);
      strip(lo,z,hi,z,0x345975,shade,a,b);
      const h=hi-lo;
      strip(lo+h*.57,z-.014,hi,z-.014,0x77a4bb,shade,a,b);
      q(P(a,hi,z-.024),P(a+.25*(b-a),hi,z-.024),P(b,lo,z-.024),P(a+.82*(b-a),lo,z-.024),0x92b6c8,shade);
      post(a,z-.05,lo,hi,.115,iron);
    }
    band(lo,.12,z-.16,.19,steel);band(hi-.13,.13,z-.13,.19,white);
  }
  function umbrella(u,y,z,i){
    const cols=[0xef352f,0x2b70ba,0xf5bd26,0x2d9d75,0xf16827];
    const R=Math.min(1.55,W*.18),t=y+2.55;
    post(u,z,y,t,.065,white);
    for(let j=0;j<10;j++){
      const rim=k=>P(u+R*Math.cos(k*Math.PI/5),t-.57,z+R*Math.sin(k*Math.PI/5));
      q(P(u,t,z),rim(j),rim(j+.5),rim(j+1),j%2?white:cols[i%cols.length]);
    }
  }
  function flags(u,y,z,i){
    const l=Math.min(2.2,bay*.42),t=y+3.45;
    post(u,z,y,t,.085,white);
    for(let j=0;j<4;j++){
      const v=(k,h)=>P(u+k*l/4,t+h-.035*k,z+.18*Math.sin(k*1.9+i));
      q(v(j,0),v(j+1,0),v(j+1,-1.15),v(j,-1.15),j===1?white:color);
    }
  }
  function fans(row,y,z,shade,stepZ){
    if((hill||grass)&&!style.occupancy)return;
    const blocks=Math.max(1,Math.round(W/(vip?8:14)));
    const block=W/blocks, gap=Math.min(block*.15,grass?1.8:1.04);
    const h=grass?1.17:1.33;
    for(let i=0;i<blocks;i++){
      const a=i*block+gap/2,b=(i+1)*block-gap/2;
      if(!grass&&!hill){
        strip(y+.03,z-stepZ*.27,y+.03,z+stepZ*.21,color,.85*shade,a,b);
        strip(y+.03,z+stepZ*.22,y+.56,z+stepZ*.22,color,.75*shade,a,b);
      }
      const start=(row*7+i*13)%32/32;
      const count=Math.max(1,Math.floor((b-a)/(grass ? .98:.56)));
      const tx=s=>start+(s-a)/(b-a)*count/32;
      const top=1-(row%8)/8,bottom=top-1/8+.001;
      along(a,b,(l,r)=>crowd.quad(P(l,y+.04,z),P(r,y+.04,z),P(r,y+h,z+.1),P(l,y+h,z+.1),0xffffff,shade,
        [tx(l),bottom,tx(r),bottom,tx(r),top,tx(l),top]));
    }
  }
  // Sombra de contacto, cimiento y barandilla a pie de pista.
  strip(.024,-.36,.024,16.3,0x233a31);
  const base=grass||hill ? .18:metal?1.35:1.65;
  const h=Math.max(H,base+.5);
  if(!grass&&!hill){
    if(!metal)band(.04,base-.04,0,16,steel,.8);
    else band(.075,1.25,0,.19,iron);
    band(base-.26,.22,-.1,.35,color);
    if(!vip)railing(base,.12,.87);
  }
  if(ads){
    band(.075,1.32,-.32,.19,iron);
    band(1.39,.075,-.33,.23,white);
  }

  if(vip){
    // Dos galerías acristaladas, terrazas voladas y azotea practicable.
    const top=h-.6;
    band(.12,top-.12,4.2,11.8,iron);
    for(let j=0;j<2;j++){
      const lo=.17+j*(top-.17)/2,hi=lo+(top-.17)/2;
      glass(lo+.1,hi-.22,4.1);
      band(lo,.24,.14,4.45,white);
      band(lo+.2,.09,.08,.28,color);
      railing(lo+.27,.32,.94);
      for(let i=0;i<modules;i++){
        const u=(i+.5)*bay;
        box(u-.55,u+.55,lo+.27,.83,2.1,.82,0xd3c4b1);
        post(i*bay+.13,.8,lo,hi,.28,white);
      }
      if(style.occupancy>0)fans(j,lo+.25,1.35,.8,.58);
    }
    band(top,.42,-.45,16.7,white);
    band(top+.18,.15,-.5,.4,color);
    for(let j=0;j<rows;j++){
      const y=top+.43+j*.17,z=1.1+j*Math.min(.92,7/rows);
      strip(y,z-.46,y,z+.48,concrete);
      fans(j,y,z,1,.76);
    }
    railing(top+.45,.05);
    for(let i=0;i<modules;i++)umbrella((i+.5)*bay,top+.45,10,i);
    band(top+.44,2.15,13,3,steel);
    band(top+2.6,.18,12.65,3.55,white);
  }else if(grass||hill){
    // Talud. Se cierran las dos laderas laterales y el terraplén trasero.
    const dy=(h-base)/rows,dz=13/rows;
    const green=grass?color:0x719144;
    for(let i=0;i<rows;i++){
      const z=1+dz*i,y=base+dy*i;
      if(hill){
        strip(y,z,y+dy,z,0x8c9288);
        strip(y+dy,z,y+dy,z+dz,i%3===0?green:color,i%2 ? .92:1);
      }else strip(y,z,y+dy,z+dz,green,i%2 ? .92:1);
      fans(i,y+dy*(grass ? .52:1),z+.53*dz,1,dz);
      for(const u of [0,W])q(P(u,.02,z),P(u,y+(hill?dy:0),z),P(u,y+dy,z+dz),P(u,.02,z+dz),green,.82);
    }
    strip(.03,0,base,1,green);strip(h,14,.035,16,green,.88);
    if(hill)railing(h,13.95);
    for(let i=0;i<modules;i++){
      if(grass&&style.occupancy){
        const pct=.34+((i*7)%11)*.057;
        umbrella((i+.36)*bay,base+pct*(h-base),1+pct*13,i);
      }
      if(i%2===0)flags((i+.18)*bay,h,13.9,i);
      if(hill){
        const u=(i+.5)*bay;
        strip(base+.5,1,h+.5,14,0xcac9be,1,u-.57,u+.57);
        beam([u,base+1.23,1],[u,h+1.23,14],.09,white);
      }
    }
  }else{
    const vipGap=main?1.65:0;
    const rise=(h-base-vipGap)/rows,run=13/rows;
    const mid=Math.floor(rows*.53);
    for(let j=0;j<rows;j++){
      const z=1+j*run,y=base+j*rise+(main&&j>=mid?vipGap:0);
      if(main&&j===mid){
        strip(y-vipGap,z,y,z,0x203446);
        band(y-.55,.51,z-.21,.35,color);
        railing(y,z-.1,.84);
      }
      const shade=roof ? .91-.32*j/rows:1;
      strip(y,z,y,z+run,metal?0xa9bbc8:concrete,shade);
      strip(y,z+run,y+rise,z+run,metal?steel:0x76828d,shade);
      fans(j,y,z+run*.48,shade,run);
      if(!metal)for(const u of [0,W])q(P(u,base,z),P(u,y,z),P(u,y,z+run),P(u,base,z+run),concrete,.88);
    }
    band(h,.18,14,2,concrete);railing(h+.18,15.82);
    if(!metal){
      band(base,h-base,14.01,1.9,0x7d8d96);
      for(let i=0;i<=modules;i++)post(i*bay,15.9,.05,h+.1,.39,white);
      if(main){
        band(h+.18,3.35,12.5,3.55,steel);
        glass(h+.28,h+3.48,12.4);
        band(h+3.53,.32,11.9,4.4,white);
        band(h+3.52,.17,11.83,.38,color);
      }
    }
    for(let i=0;i<=modules;i++){
      const u=i*bay;
      if(metal){
        for(const z of [1.25,5.5,10,14.7])post(u,z,.06,base+(h-base)*(z-1)/14,.125,steel);
        beam([u,base-.17,1],[u,h-.15,14],.24,white);
        beam([u,.15,1],[u,h-.3,14],.12,steel);
        beam([u,base+(h-base)*.57,9.5],[u,.12,14],.11,steel);
        if(i<modules){
          beam([u,.15,14.68],[u+bay,h-.28,14.68],.105,white);
          beam([u,h-.28,14.68],[u+bay,.15,14.68],.105,white);
          beam([u,.15,5.5],[u+bay,base+(h-base)*.28,5.5],.1,steel);
        }
      }
      if(i===0||i===modules){
        beam([u,base+1.04,1],[u,h+1.05,14],.12,white);
        for(let v=0;v<=6;v++){
          const y=base+(h-base)*v/6;post(u,1+v*13/6,y-.4,y+1.05,.075,white);
        }
      }
    }
    if(!roof)for(let i=0;i<modules;i+=3)flags((i+.12)*bay,h,15,i);
    if(roof){
      const high=h+(main?5.8:metal?3.2:4.55),front=high+(main?2.1:1.1);
      const lip=metal?1.85:-1.6;
      const peak=main ? .65:.27;
      strip(front,lip,high,16.36,0xcbd6de);
      strip(front-.26,lip,high-.26,16.36,steel,.77);
      band(front-peak,peak+.08,lip-.1,.29,white);
      band(front-peak-.33,.34,lip-.12,.33,color);
      band(high-.28,.39,15.99,.41,white);
      for(let i=0;i<=modules;i++){
        const u=i*bay;
        post(u,15.52,.1,high,main ? .46:.27,steel);
        beam([u,high-.37,16.25],[u,front-.3,lip],metal ? .18:.32,white);
        beam([u,high-2.36,15.55],[u,front-.35,lip+.1],.17,steel);
        for(let j=1;j<=4;j++){
          const f=j/5,z=mix(15.55,lip,f);
          beam([u,mix(high-2.36,front-.35,f),z],[u,mix(high-.37,front-.3,f+.08),z-1.17],.11,white);
        }
        if(main){
          post(u,15.48,high,high+3.5,.22,iron);
          beam([u,high+3.5,15.48],[u,front,lip+.8],.088,steel);
          beam([u,high+3.5,15.48],[u,high+.7,9],.09,steel);
        }
        if(metal)post(u,2.02,.08,front-.31,.14,white);
      }
    }
  }
  const group=new THREE.Group();
  group.name="Tribuna / "+type;
  if(!pool.has("body"))pool.set("body",new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  group.add(new THREE.Mesh(solid.build(),pool.get("body")));
  if(typeof document!=="undefined"&&(!(grass||hill)||style.occupancy)){
    const key=[color,style.occupancy,grass||hill].join("/");
    if(!pool.has(key))pool.set(key,audience(style));
    group.add(new THREE.Mesh(crowd.build(),pool.get(key)));
  }
  return group;
}


// Cada cartel usa las mismas cotas que la fascia frontal de la estructura.
export function bannerPanels(profile, panel) {
  const {width,at,reverse}=profile;
  const n=Math.max(1,Math.round(width/5.15));
  const edge=i=>at((reverse?i:n-i)*width/n,.115,-.45);
  for(let i=0;i<n;i++) panel(edge(i),edge(i+1),1.23,i);
}
