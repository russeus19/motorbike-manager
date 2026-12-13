'use strict';
const $=id=>document.getElementById(id), cv=$('map'), c=cv.getContext('2d'), ids=Object.keys(db), key="mm_stands_v3";
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2], clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
const round=v=>Math.round(v*1000)/1000, copy=v=>JSON.parse(JSON.stringify(v));
let id=ids[0],plan={},sel=-1,first,hover,adding=false,W,H,K=1,base=1,origin=[0,0],zoom=1,undo=[],redo=[],pointers=new Map(),gesture=null,timer;
const track=()=>db[id], rows=()=>plan[id]||[], active=()=>rows()[sel];
const screen=([x,z])=>[(x-origin[0])*K+W/2,(z-origin[1])*K+H/2];
const world=([x,y])=>[(x-W/2)/K+origin[0],(y-H/2)/K+origin[1]];
const menu=$('track');
ids.forEach(k=>menu.add(new Option(db[k].name,k)));
function message(s){clearTimeout(timer);$('toast').hidden=false;$('toast').textContent=s;timer=setTimeout(()=>$('toast').hidden=true,3300)}
function persist(){
 try{localStorage.setItem(key,JSON.stringify({id,plan}));$('saved').textContent='Guardado local · Exporta una copia al terminar.'}
 catch{$('saved').classList.add('bad');$('saved').textContent='Este navegador no guarda el plano. Exporta antes de cerrar.'}
}
function valid(p){
 return p && typeof p==='object'&&!Array.isArray(p)&&Object.entries(p).every(([k,r])=>ids.includes(k)&&Array.isArray(r)&&r.length<=500&&r.every(s=>s&&[s.a,s.b].every(v=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<50000))&&safeCurve(s,db[k])&&(s.curve||length(s.a,s.b)>1)&&typeof s.name==='string'&&s.name.length<=64&&['main','roof','flip'].every(f=>typeof s[f]==='boolean')))
}

function project(p,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
 return [a[0]+dx*t,a[1]+dz*t]
}
function nearest(p,pts){
 let dist=Infinity,index=0,q;
 for(let i=0;i<pts.length;i++){
  const h=project(p,pts[i],pts[(i+1)%pts.length]),d=length(p,h);
  if(d<dist){dist=d;index=i;q=h}
 }
 return {dist,q,index}
}
function measure(s,t=track()){
 const {a,b}=s,[x,z]=mid(a,b),width=length(a,b)||1;
 const {q,index:i,dist}=nearest([x,z],t.p),u=t.p[i],v=t.p[(i+1)%t.p.length];
 const side=Math.sign((v[0]-u[0])*(z-q[1])-(v[1]-u[1])*(x-q[0]))||1;
 let nx=(a[1]-b[1])/width,nz=(b[0]-a[0])/width;
 if(((x-q[0])*nx+(z-q[1])*nz<0)!==s.flip){nx=-nx;nz=-nz}
 return {x,z,width,nx,nz,side,dist}
}
function snap(){return {r:copy(rows()),sel}}
function remember(state=snap()){undo.push(state);if(undo.length>90)undo.shift();redo=[]}
function restore(from,to){
 adding=false;if(first){first=hover=null;show();return}
 if(!from.length)return;
 to.push(snap());const s=from.pop();plan[id]=s.r;sel=s.sel;show()
}
function reset(){
 const p=track().p,xs=p.map(p=>p[0]),ys=p.map(p=>p[1]);
 const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
 base=Math.min((W-40)/(w+145),(H-45)/(h+145));zoom=1;K=base;origin=[x+w/2,y+h/2];paint()
}
function change(k){
 id=k;menu.value=k;sel=-1;adding=false;first=hover=null;undo=[];redo=[];pointers.clear();gesture=null;reset();show()
}
function resize(){
 const d=Math.min(devicePixelRatio||1,2),w=cv.clientWidth,h=cv.clientHeight;
 if(!w||!h)return;
 const old=origin,prev=zoom; W=w;H=h;cv.width=Math.round(W*d);cv.height=Math.round(H*d);c.setTransform(d,0,0,d,0,0);reset();
 if(prev>1){origin=old;zoom=prev;K=base*zoom;paint()}
}
function scaleTo(newZoom,anchor,point){
 zoom=clamp(newZoom,.55,24);K=zoom*base;
 origin=[anchor[0]-(point[0]-W/2)/K,anchor[1]-(point[1]-H/2)/K];hover=null;paint()
}
function path(ps,col,w,close=false,dash=[]){
 c.beginPath();ps.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(close)c.closePath();
 c.lineCap=c.lineJoin='round';c.lineWidth=w;c.strokeStyle=col;c.setLineDash(dash);c.stroke();c.setLineDash([])
}
function dot([x,y],r,bg,fg){
 c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=bg;c.fill();
 if(fg){c.lineWidth=2;c.strokeStyle=fg;c.stroke()}
}
function label(p,txt,color,sz=12){
 c.font='bold '+sz+'px Arial';c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(txt,p[0],p[1]+.5)
}
function arrow(x,y,dx,dy,color,size){
 c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx));c.beginPath();c.moveTo(size,0);c.lineTo(-size*.83,size*.81);c.lineTo(-size*.37,0);c.lineTo(-size*.83,-size*.81);c.closePath();c.fillStyle=color;c.fill();c.restore()
}
// Posiciones longitudinales en metros desde meta. El tramo más corto
// entre los dos anclajes se recorre en el sentido de carrera.
const mod=(s,L)=>((s%L)+L)%L;
const signed=(a,b,L)=>mod(b-a+L/2,L)-L/2;
const offsetPoint=(p,n,d)=>[p[0]+n[0]*d,p[1]+n[1]*d];
const perp=(a,b)=>{const d=length(a,b)||1;return [(a[1]-b[1])/d,(b[0]-a[0])/d]};
const delta=(a,b,n)=>(a[0]-b[0])*n[0]+(a[1]-b[1])*n[1];
const tracks=new WeakMap(), cache=new WeakMap();
function rail(t){
 if(tracks.has(t))return tracks.get(t);
 const p=t.p,n=p.length,L=t.length,u=[0];
 for(let i=0;i<n;i++)u.push(u[i]+length(p[i],p[(i+1)%n]));
 const d=u.map(v=>v*L/u[n]);
 function at(m){
  m=mod(m,L);
  let i=0,h=n;
  while(h-i>1){const j=(i+h)>>1;if(d[j]<=m)i=j;else h=j}
  const a=p[(i+n-1)%n],b=p[i],f=p[(i+1)%n],g=p[(i+2)%n],v=(m-d[i])/(d[i+1]-d[i]||1);
  return [0,1].map(k=>b[k]+.5*v*(f[k]-a[k]+v*(2*a[k]-5*b[k]+4*f[k]-g[k]+v*(3*(b[k]-f[k])+g[k]-a[k]))))
 }
 function anchor(q){
  const hit=nearest(q,p),i=hit.index;
  const m=d[i]+(d[i+1]-d[i])*length(hit.q,p[i])/(length(p[i],p[(i+1)%n])||1);
  return {m:mod(m,L),p:at(m),side:delta(q,hit.q,perp(p[i],p[(i+1)%n]))}
 }
 const value={at,anchor,L};tracks.set(t,value);return value
}
function span(s,t){
 const {start,end}=s.curve,d=signed(start,end,t.length);
 return {m:d<0?end:start,len:Math.abs(d),reverse:d<0}
}
function attach(a,b,fromLine=false){
 const t=track(),{at,anchor,L}=rail(t),u=anchor(a),v=anchor(b),d=signed(u.m,v.m,L);
 const size=Math.abs(d),start=d<0?v.m:u.m,steps=Math.max(2,Math.ceil(size/8));
 // Elegir el exterior con el sentido de la curva, sea cual sea el orden de los toques.
 let turn=0,last;
 for(let j=0;j<=steps;j++){
  const m=start+size*j/steps,n=perp(at(m-10),at(m+10));
  if(last)turn+=Math.atan2(last[0]*n[1]-last[1]*n[0],last[0]*n[0]+last[1]*n[1]);
  last=n
 }
 const mean=(u.side+v.side)/2;
 const deliberate=Math.abs(mean)>12&&u.side*v.side>=0;
 const side=(fromLine||deliberate||Math.abs(turn)<.055)?Math.sign(mean)||1:-Math.sign(turn);
 const offset=deliberate||fromLine?clamp(Math.round(Math.abs(mean)),15,150):40;
 return {start:u.m,end:v.m,offset,side}
}
function geometry(s,t=track()){
 const token=JSON.stringify([s.a,s.b,s.curve,s.flip,t.id]),old=cache.get(s);
 if(old?.token===token)return old.shape;
 let pts=[],normals=[],railPts=[],side,depth=16,limit=166,dist,reverse=false;
 if(s.curve){
  const {at}=rail(t),run=span(s,t),count=Math.max(2,Math.ceil(run.len/3));
  side=s.curve.side;reverse=run.reverse;
  const ns=[];
  for(let i=0;i<=count;i++){
   const k=run.m+run.len*i/count;
   railPts.push(at(k));const n=perp(at(k-9),at(k+9));ns.push([side*n[0],side*n[1]])
  }
  // En el interior de una horquilla la paralela se puede plegar. Acotar
  // la separación antes de que dos normales consecutivas se crucen.
  for(let i=1;i<=count;i++){
   const a=railPts[i-1],b=railPts[i],dx=b[0]-a[0],dz=b[1]-a[1];
   const fold=(ns[i-1][0]-ns[i][0])*dx+(ns[i-1][1]-ns[i][1])*dz;
   if(fold>1e-8)limit=Math.min(limit,.87*(dx*dx+dz*dz)/fold)
  }
  depth=clamp(Math.floor(limit)-15,3,16);
  limit=Math.max(1,Math.floor(limit)-depth);
  dist=Math.min(limit,s.curve.offset);
  pts=railPts.map((p,i)=>offsetPoint(p,ns[i],dist));
  normals=ns.map(n=>s.flip?[-n[0],-n[1]]:n)
 }else{
  const k=measure(s,t);side=k.side;dist=k.dist;pts=[s.a,s.b];normals=[[k.nx,k.nz],[k.nx,k.nz]]
 }
 const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+length(pts[i-1],pts[i]));
 const width=cum.at(-1),j=Math.max(1,cum.findIndex(x=>x>=width/2)),r=(width/2-cum[j-1])/(cum[j]-cum[j-1]||1);
 const center=pts[j].map((v,i)=>pts[j-1][i]*(1-r)+v*r),normal=normals[j];
 const shape={pts,normals,center,normal,width,side,dist,depth,limit,railPts,reverse,cum};
 cache.set(s,{token,shape});return shape
}
function boundsCheck(s){
 const t=track(),g=geometry(s);
 if(s.curve && g.limit<s.curve.offset)return 'La curva interior limita la distancia a '+g.dist+' m. Prueba el otro lado si necesitas más espacio.';
 if(Grandstands.overlaps(serialize(s,sel,t),t.pit))return 'La grada puede invadir los boxes. Comprueba el lado y la distancia en la vista 3D.';
 const step=Math.max(1,Math.floor(g.pts.length/110));
 for(let k=0;k<g.pts.length;k+=step){
  const a=g.pts[k],b=g.pts[Math.min(g.pts.length-1,k+step)];
  for(const field of [t.p,t.pit]){
   for(const q of field){
    if(length(q,project(q,a,b))<(field===t.p?14:10))return 'Grada muy cerca de la pista o de boxes. Ajusta la separación o cambia de lado.'
   }
  }
 }
 return ''
}
function stand(s,i,preview=false){
 const g=geometry(s),line=g.pts.map(screen),m=screen(g.center),focus=i===sel&&!preview,fg=preview?'#ffd383':focus?'#ffcd61':'#44ebbc';
 const dx=Math.max(5,g.depth*K),back=line.map((p,j)=>offsetPoint(p,g.normals[j],dx));
 if((focus||preview)&&s.curve){
  const lane=g.railPts.map(screen);
  for(const j of [0,line.length-1]){
   path([lane[j],line[j]],'#ffe0a2b8',1.5,false,[3,3]);dot(lane[j],3,'#ffdb85','#0c1826')
  }
 }
 c.fillStyle=focus?'#ffcf595c':'#44ebbc55';c.beginPath();for(const p of line)c.lineTo(...p);for(let j=back.length-1;j>=0;j--)c.lineTo(...back[j]);c.closePath();c.fill();
 path(back,focus?'#e7af45':'#299d86',1.4);
 if(dx>10){
  const f=Math.max(1,Math.ceil(10/K/3));for(let j=0;j<line.length;j+=f)path([line[j],back[j]],'#13253688',1.1)
  path([line.at(-1),back.at(-1)],fg,1)
 }
 path(line,'#0b171c',7);path(line,fg,4.5,false,preview?[6,4]:[]);
 if(focus||preview){dot(line[0],7,'#17202b',fg);dot(line.at(-1),7,'#17202b',fg)}
 if(preview)return;
 const tag=offsetPoint(m,g.normal,Math.max(17,g.depth*K+11));dot(tag,10,'#101722',fg);label(tag,''+(i+1),fg,11);
 if(focus){
  const count=s.curve?Math.min(7,Math.max(1,Math.floor(g.width*K/90))):1;
  for(let k=0;k<count;k++){
   const j=g.cum.findIndex(v=>v>=g.width*((k+.5)/count));
   const u=count===1?m:line[j],n=count===1?g.normal:g.normals[j];
   path([u,offsetPoint(u,n,-13)],'#182330',4);path([u,offsetPoint(u,n,-13)],fg,2);
   arrow(...offsetPoint(u,n,-14),-n[0],-n[1],fg,5)
  }
 }
}
function hit(p){
 for(const i of [sel,...rows().map((_,i)=>i).reverse().filter(i=>i!==sel)]){
  const s=rows()[i];if(!s)continue;
  const g=geometry(s),line=g.pts.map(screen),a=line[0],b=line.at(-1);
  if(i===sel){
   const da=length(p,a),db=length(p,b);
   if(Math.min(da,db)<Math.min(16,length(a,b)*.4))return {i,kind:da<=db?'a':'b'}
  }
  if(length(p,offsetPoint(screen(g.center),g.normal,Math.max(17,g.depth*K+11)))<14)return {i,kind:'move'};
  for(let j=1;j<line.length;j++)if(length(p,project(p,line[j-1],line[j]))<10)return {i,kind:'move'}
 }
}
function draft(p){
 const s={a:first,b:p,name:'',flip:false,...defaultDesign};
 if(mode==='track')s.curve=attach(first,p);
 return s
}
function tap(p,h){
 if(h){sel=h.i;first=hover=null;show(false);return}
 const q=world(p);
 if(!first){sel=-1;first=q;hover=null;show(false);return}
 const s=draft(q);
 if(length(first,q)<2||length(screen(first),p)<4||geometry(s).width<3||(s.curve&&span(s,track()).len<4)){message('Separa los extremos o amplía la zona.');return}
 if(rows().length>=500){message('Se ha alcanzado el límite de gradas.');return}
 remember();(plan[id]??=[]).push(s);first=hover=null;sel=rows().length-1;adding=false;show()
}

function paint(){
 if(!W)return;
 c.clearRect(0,0,W,H);
 const t=track(),pts=t.p.map(screen),pit=t.pit.map(screen),road=Math.max(5,13*K);
 const scale=[1,2,5,10,20,50,100,200,500,1000,2000].find(x=>x*K>38)||5000;
 const gap=scale*K,zero=screen([0,0]);
 c.fillStyle='#37495b';
 for(let x=zero[0]%gap;x<W;x+=gap)for(let y=zero[1]%gap;y<H;y+=gap)c.fillRect(x,y,1.35,1.35);
 path(pts,'#1d3340',road+Math.max(7,22*K),true);
 path(pit,'#60aeff',Math.max(3,8*K));path(pts,'#edf5ff',road+2,true);path(pts,'#425365',Math.max(2,road-1),true);
 if(road>10)path(pts,'#a1afc4',1,true,[7,9]);
 for(let i=13;i<pts.length;i+=(W<520?64:38)){
  const [x,y]=pts[i],[u,v]=pts[i+1];arrow(x,y,u-x,v-y,'#fff',clamp(road*.47,4.4,8))
 }
 const [x,y]=pts[0];c.save();c.translate(x,y);c.rotate(Math.atan2(pts[1][1]-y,pts[1][0]-x));
 const sz=clamp((road+7)/4,3.8,11);
 for(let i=-1;i<1;i++)for(let j=-2;j<2;j++){c.fillStyle=(i+j)%2?'#fff':'#0a1422';c.fillRect(i*sz,j*sz,sz+.3,sz+.3)}c.restore();
 if($('guide').checked)for(const pair of t.ref){path(pair.map(screen),'#0c1826',6);path(pair.map(screen),'#a6b0bd',4,false,[5,3])}
 rows().forEach((s,i)=>{if(i!==sel)stand(s,i)});if(active())stand(active(),sel);
 if(first){
  const a=screen(mode==='track'?rail(t).anchor(first).p:first);
  if(hover){
   const s=draft(world(hover)),g=geometry(s);
   if(g.width>3){
    stand(s,-1,true);
    const m=screen(g.center);label([m[0],m[1]-16],Math.round(g.width)+' m','#ffdb95')
   }
  }
  dot(a,7,'#162337','#ffce63')
 }
 const l=scale*K;c.fillStyle='#101925e3';c.fillRect(5,H-36,l+18,33);
 path([[14,H-14],[14,H-10],[14+l,H-10],[14+l,H-14]],'#95a8bf',1.5);
 label([14+l/2,H-23],scale+' m','#b4c5d6',11);
 $('zoom').textContent=Math.round(zoom*100)+'%';$('less').disabled=zoom<=.55;$('more').disabled=zoom>=24;
}
function show(save=true){
 const s=active(), all=ids.filter(k=>plan[k]?.length),n=all.reduce((a,k)=>a+plan[k].length,0);
 $('summary').textContent=n+(n===1?' grada':' gradas');$('progress').textContent=all.length+' de 27 circuitos con gradas';
 $('count').textContent=rows().length;$('km').textContent=track().length.toFixed(0)+' m';
 for(const o of menu.options)o.textContent=(plan[o.value]?.length?'✓ ':'')+db[o.value].name;
 $('undo').disabled=!first&&!undo.length;$('redo').disabled=!!first||!redo.length;
 $('cancel').hidden=!first&&!adding;$('form').hidden=!s;$('empty').hidden=!!s;
 $('new').classList.toggle('active',!s);
 $('step').textContent=first?'2':s?'✓':'1';
 refresh();syncModel();
 $('list').hidden=!rows().length;$('list').replaceChildren();
 rows().forEach((r,i)=>{
  const b=document.createElement('button');b.innerHTML='<b></b><span></span><small></small>';
  b.children[0].textContent=String(i+1).padStart(2,'0');b.children[1].textContent=r.name||styles3[standSettings(r).type][0];b.children[2].textContent=Math.round(geometry(r).width)+' m';
  if(i===sel)b.className='active';
  b.onclick=()=>{adding=false;sel=i;first=hover=null;const m=geometry(r).center,[x,y]=screen(m);if(x<30||x>W-30||y<30||y>H-30)origin=m;show(false)};$('list').append(b)
 });
 if(save)persist();paint()
}

let mode='track',adjust=null;
function distanceUI(s,g){
 const ctl=$('offset');
 ctl.min=Math.min(15,g.limit);ctl.max=g.limit;ctl.disabled=g.limit<=15;ctl.value=g.dist;
 $('meters').textContent=g.dist+' m';
 $('hint').textContent=g.limit<=15?'Interior muy cerrado. Cambia de lado para ganar espacio.':
  g.limit<s.curve.offset?'Distancia ajustada al espacio disponible en el interior.':'Arrastra los extremos o ajusta la separación.';
}
function refresh(){
 if(active())mode=active().curve?'track':'line';
 const s=active(),on=s?!!s.curve:mode==='track';
 $('follow').setAttribute('aria-pressed',String(on));$('straight').setAttribute('aria-pressed',String(!on));
 $('emptyCurve').hidden=!on;$('emptyLine').hidden=on;$('curveTools').hidden=!s?.curve;
 $('hint').textContent=first?(on?'Toca el final del tramo en la pista.':'Marca el segundo extremo.'):s?(on?'Arrastra los extremos o ajusta la separación.':'Arrastra la línea o sus extremos para corregirla.'):(on?'Toca la pista donde empieza la grada.':'Toca un extremo de la primera fila.');
 if(!s)return;
 const g=geometry(s);
 $('length').textContent=Math.round(g.width)+' m de largo';$('selected').textContent='Grada '+(sel+1);
 $('name').value=s.name;
 if(s.curve){
  distanceUI(s,g);
  $('edge').textContent=s.curve.side===1?'Derecha':'Izquierda';
 }
 const warn=boundsCheck(s);$('warning').textContent=warn;$('warning').hidden=!warn;
 $('helpForm').textContent=on?'Las flechas indican hacia dónde mira el público. Para marcar otra grada, pulsa + Grada.':'La flecha apunta hacia donde mira el público. Pulsa Seguir pista para adaptar esta grada al trazado.'
}
function setMode(m){
 const s=active();
 if(s&&!!s.curve!==(m==='track')){
  const g=geometry(s);
  if(m==='track'){
   const curve=attach(s.a,s.b,true);
   if(span({curve},track()).len<4){message('Los dos extremos caen en el mismo punto de pista. Sepáralos.');return}
   remember();s.curve=curve
  }else{
   if(length(g.pts[0],g.pts.at(-1))<2){message('Separa los extremos para crear una recta.');return}
   remember();s.a=g.pts[0];s.b=g.pts.at(-1);delete s.curve
  }
 }
 mode=m;first=hover=null;show()
}
$('follow').onclick=()=>setMode('track');$('straight').onclick=()=>setMode('line');
$('swap').onclick=()=>{remember();active().curve.side*=-1;show()};
$('offset').oninput=e=>{
 const s=active();if(!s?.curve)return;
 if(adjust!==s){remember();adjust=s}
 s.curve.offset=+e.target.value;
 const g=geometry(s);distanceUI(s,g);$('length').textContent=Math.round(g.width)+' m de largo';
 $('list').children[sel].children[2].textContent=Math.round(g.width)+' m';
 $('warning').textContent=g.limit<s.curve.offset?'La curva interior limita la distancia a '+g.dist+' m.':'';
 $('warning').hidden=g.limit>=s.curve.offset;paint()
};
$('offset').onchange=()=>{adjust=null;show()};
$('locate').onclick=()=>{
 const g=geometry(active()),xs=g.pts.map(p=>p[0]),ys=g.pts.map(p=>p[1]),a=Math.min(...xs),b=Math.max(...xs),u=Math.min(...ys),v=Math.max(...ys);
 scaleTo(Math.min((W-60)/(b-a+116),(H-58)/(v-u+116))/base,[(a+b)/2,(u+v)/2],[W/2,H/2])
};
function curveDrag(s,old,g,q){
 const prev=geometry(old);
 if(g.kind==='move'){
  if(!g.axis){
   let best=Infinity;
   prev.pts.forEach((v,i)=>{const d=length(g.anchor,v);if(d<best){best=d;g.axis=prev.normals[i]}})
  }
  s.curve.offset=clamp(Math.round(prev.dist+delta(q,g.anchor,g.axis)*(old.flip?-1:1)),15,150)
 }else{
  const start=(g.kind==='a')!==prev.reverse;
  const endpoint=start?'start':'end',r=rail(track()),m=old.curve[endpoint];
  // Buscar sobre la paralela del tramo, evitando saltar a otra recta cercana.
  const scan=Math.min(r.L*.45,Math.max(96,length(q,g.anchor)*2.8+30));
  let best=Infinity,at=m;
  for(let n=m-scan;n<=m+scan;n+=Math.max(1,scan/230)){
   const u=offsetPoint(r.at(n),perp(r.at(n-9),r.at(n+9)),prev.dist*prev.side);
   const score=length(q,u)+Math.abs(n-m)*.086;
   if(score<best){best=score;at=n}
  }
  s.curve[endpoint]=mod(at,r.L);
  if(span(s,track()).len<4)s.curve[endpoint]=m
 }
 const next=geometry(s);$('length').textContent=Math.round(next.width)+' m de largo';
 distanceUI(s,next)
}
function serialize(s,i,t){
 const g=geometry(s,t),[x,z]=g.center,[nx,nz]=g.normal;
 const pt=p=>p.map(round);
 const common={id:i+1,name:s.name,a:pt(g.pts[0]),b:pt(g.pts.at(-1)),x:round(x),z:round(z),width:round(g.width),nx:+nx.toFixed(7),nz:+nz.toFixed(7),side:g.side,flip:s.flip,...standSettings(s)};
 if(!s.curve){
  // El JSON redondea los extremos a milímetros. Mantener el centro y la
  // orientación originales si se vuelve a guardar sin mover la grada.
  const src=s.lineSource;
  if(src&&s.flip===src.flip&&length(s.a,src.a)===0&&length(s.b,src.b)===0){
   const {x,z,width,nx,nz}=src;
   if(Math.hypot(common.x-x,common.z-z)<.002&&Math.abs(common.width-width)<.002
      &&Math.hypot(common.nx-nx,common.nz-nz)*width<.003){
    Object.assign(common,{x,z,width,nx,nz})
   }
  }
  return {...common,mode:'line'}
 }
 return {...common,mode:'track',curve:{...s.curve},offsetM:g.dist,depthM:g.depth,front:g.pts.map(pt),outward:g.normals.map(n=>n.map(v=>+v.toFixed(7)))}
}
function fromFile(s,k){
 const {a,b,name,flip,curve}=s;
 const obj={a,b,name,flip,...standSettings(s)};
 if(curve){
  const {start,end,side,offset}=curve;
  obj.curve={start,end,side,offset};
  if(!db[k]||!safeCurve(obj,db[k]))throw Error();
  obj.a=rail(db[k]).at(start);obj.b=rail(db[k]).at(end)
 }else{
  const {x,z,width,nx,nz}=s;
  if([x,z,width,nx,nz].every(Number.isFinite)){
   obj.lineSource={a:[...a],b:[...b],flip,x,z,width,nx,nz}
  }
 }
 return obj
}
function safeCurve(s,t){
 if(!s.curve)return true;
 const {start,end,side,offset}=s.curve;
 return [start,end,offset].every(Number.isFinite)&&start>=0&&start<t.length&&end>=0&&end<t.length&&span(s,t).len>=3.999&&[1,-1].includes(side)&&offset>=15&&offset<=150
}

function pos(e){const r=cv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
cv.onpointerdown=e=>{
 if(e.button!==0)return;
 const p=pos(e);cv.setPointerCapture(e.pointerId);pointers.set(e.pointerId,p);
 if(pointers.size>=2){
  if(gesture?.changed)plan[id]=gesture.before.r;
  const [a,b]=[...pointers.values()];gesture={kind:'pinch',z:zoom,anchor:world(mid(a,b)),span:length(a,b)||1};return
 }
 const h=first||adding?null:hit(p);
 gesture={start:p,h,anchor:world(p),before:snap(),kind:h?.kind||'pan'}
};
cv.onpointermove=e=>{
 const p=pos(e);
 if(!pointers.has(e.pointerId)){if(first&&e.pointerType==='mouse'){hover=p;paint()}return}
 pointers.set(e.pointerId,p);const g=gesture;if(!g)return;
 if(g.kind==='pinch'){
  if(pointers.size>=2){const [a,b]=[...pointers.values()];scaleTo(g.z*length(a,b)/g.span,g.anchor,mid(a,b))}
  return
 }
 if(!g.drag&&length(p,g.start)<5)return;
 g.drag=true;
 if(g.kind==='pan'){scaleTo(zoom,g.anchor,p);return}
 sel=g.h.i;
 const s=rows()[sel],old=g.before.r[sel],q=world(p);
 if(s.curve)curveDrag(s,old,g,q);
 else for(const end of ['a','b'])if(g.kind===end||g.kind==='move')s[end]=old[end].map((v,i)=>v+q[i]-g.anchor[i]);
 g.changed=true;paint()
};
function finish(e){
 if(!pointers.has(e.pointerId))return;
 const g=gesture;pointers.delete(e.pointerId);
 if(!g||pointers.size)return;
 gesture=null;
 if(g.kind==='pinch'){show(false);return}
 if(g.changed){
  if(geometry(active()).width<2||e.type==='pointercancel')plan[id]=g.before.r;
  else remember(g.before);
  show();return
 }
 if(!g.drag&&e.type==='pointerup')tap(pos(e),g.h)
}
cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=finish;
cv.onpointerleave=()=>{hover=null;paint()};
cv.onwheel=e=>{e.preventDefault();const p=pos(e);scaleTo(zoom*Math.exp(-e.deltaY*.0018),world(p),p)};
$('more').onclick=()=>scaleTo(zoom*1.6,origin,[W/2,H/2]);$('less').onclick=()=>scaleTo(zoom/1.6,origin,[W/2,H/2]);
$('guide').onchange=paint;$('fit').onclick=reset;
$('new').onclick=()=>{sel=-1;adding=true;first=hover=null;show(false)};
$('cancel').onclick=()=>{sel=-1;adding=false;first=hover=null;show(false)};
$('undo').onclick=()=>restore(undo,redo);$('redo').onclick=()=>restore(redo,undo);
document.addEventListener('keydown',e=>{if($('studio').open||$('out').open||e.target.matches('input,textarea'))return;if(e.key==='Escape')$('cancel').click();if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}});
$('prev').onclick=()=>change(ids[(ids.indexOf(id)+ids.length-1)%ids.length]);
$('next').onclick=()=>change(ids[(ids.indexOf(id)+1)%ids.length]);menu.onchange=()=>change(menu.value);
$('orient').onclick=()=>{remember();active().flip=!active().flip;show()};
$('remove').onclick=()=>{remember();rows().splice(sel,1);sel=-1;show()};
$('name').onfocus=()=>{if(active())$('name').previous=active().name};
$('name').oninput=e=>{
 if(!active())return;
 if($('name').previous!=null){remember();$('name').previous=null}
 active().name=e.target.value;$('list').children[sel].children[1].textContent=active().name||styles3[standSettings(active()).type][0];persist()
};
function pack(){
 const circuits={};
 for(const k of ids)if(plan[k]?.length){
  const t=db[k];
  circuits[k]={name:t.name,lengthM:t.length,metersPerUnit:t.mpu,stands:plan[k].map((s,i)=>serialize(s,i,t))}
 }
 return {format:'motorbike-manager/gradas/3',units:'m',axes:'x right, z down. front is the full first row in metres. outward points behind spectators. start and end are distances along the centreline from the finish line.',circuits}
}
let file;
function download(){
 const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),40000)
}
function prepare(direct){
 const packet=pack(),ks=Object.keys(packet.circuits);
 if(!ks.length){message('Marca los dos extremos de una grada antes de exportar.');return}
 const count=ks.reduce((n,k)=>n+plan[k].length,0);
 const body=JSON.stringify(packet,null,2);file=new File([body],'gradas.json',{type:'application/json'});
 $('stats').textContent=count+(count===1?' grada en ':' gradas en ')+ks.length+(ks.length===1?' circuito.':' circuitos.')+(first?' El tramo sin terminar queda fuera.':'');
 $('code').value=JSON.stringify(packet);
 $('share').hidden=true;
 try{$('share').hidden=!navigator.canShare?.({files:[file]})}catch{}
 $('out').showModal();if(direct)download()
}
$('export').onclick=()=>prepare(true);$('backup').onclick=()=>prepare(false);$('save').onclick=download;
$('share').onclick=async()=>{try{await navigator.share({files:[file],title:'Gradas de Motorbike Manager'})}catch{}};
$('close').onclick=()=>$('out').close();$('copy').onclick=async()=>{
 const b=$('copy'),t=$('code');t.focus();t.select();
 try{await navigator.clipboard.writeText(t.value);b.textContent='Copiado'}catch{b.textContent=document.execCommand('copy')?'Copiado':'Selecciona y copia el texto'}
 setTimeout(()=>b.textContent='Copiar',2000)
};
function readPlan(data){
 if(!['motorbike-manager/gradas/1','motorbike-manager/gradas/2','motorbike-manager/gradas/3'].includes(data.format))throw Error();
 const next=Object.fromEntries(Object.entries(data.circuits).map(([k,t])=>[k,t.stands.map(s=>fromFile(s,k))]));
 if(!Object.keys(next).length||!valid(next))throw Error();
 return next
}
$('importTop').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;e.target.value='';
 try{
  if(f.size>15000000)throw Error();
  const next=readPlan(JSON.parse(await f.text()));
  const keys=Object.keys(next);
  const collisions=keys.filter(k=>plan[k]?.length);
  if(collisions.length&&!confirm('Se sustituirán las gradas guardadas de '+collisions.map(k=>db[k].name).join(', ')+'. ¿Continuar?'))return;
  Object.assign(plan,next);change(keys[0]);message('Plano importado.')
 }catch{message('Elige un JSON guardado desde este plano.')}
};
/*CATALOG*/
// Conservar las ediciones locales, incluso si se han eliminado todas las gradas de un circuito.
try{
 const included=JSON.parse(/*LAYOUT*/);
 if(included){plan=readPlan(included);id=Object.keys(plan)[0]}
}catch{message('No se pudo abrir el plano incluido. Puedes importarlo con Abrir.')}
try{
 const old=JSON.parse(localStorage.getItem(key)||localStorage.getItem('mm_stands_v2')||localStorage.getItem('mm_stands_v1'));
 if(old&&valid(old.plan)&&ids.includes(old.id)){Object.assign(plan,old.plan);id=old.id}
}catch{}
resize();change(id);new ResizeObserver(resize).observe(cv);
