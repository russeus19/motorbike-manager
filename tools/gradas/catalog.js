const styles3 = {
 principal:['Principal','Dos niveles de público, palcos acristalados y una gran marquesina para la recta de meta.'],
 cubierta:['Permanente cubierta','Grada de hormigón con cubierta en voladizo y pasillos entre bloques de asientos.'],
 abierta:['Permanente descubierta','Graderío de hormigón al aire libre, con barandillas laterales y banderas.'],
 tubularCubierta:['Metálica cubierta','Tribuna sobre una estructura tubular con arriostramientos y cubierta ligera.'],
 tubular:['Metálica descubierta','Tribuna modular sobre tubos de acero, abierta por los laterales y sin techo.'],
 talud:['Talud escalonado','Terrazas a distintas alturas sobre una ladera de césped.'],
 pelouse:['Pelouse','Ladera de hierba con grupos de aficionados, sombrillas y banderas.'],
 hospitality:['Hospitality','Dos plantas acristaladas con terrazas y una zona de espectadores en la azotea.']
};
const {standSettings}=Grandstands;
let defaultDesign=standSettings({type:'principal'}),candidate,viewer,inRace=false,frameTimer;
const studio=$('studio');
function syncModel(){
 const style=standSettings(active()||defaultDesign);
 $('currentType').textContent=styles3[style.type][0];
 $('editLabel').textContent=active()?'Editar en 3D':'Modelo para la próxima grada';
 if(thumbs[style.type])$('iconModel').src=thumbs[style.type];
}
function draw3(home=false){
 clearTimeout(frameTimer);
 if(!studio.open)return;
 const s=active(),site={...(s?serialize(s,sel,track()):{x:0,z:0,nx:0,nz:1,width:56}),...candidate};
 $('spanLabel').textContent=(s?(s.curve?'Curva':'Recta'):'Ejemplo')+' · '+Math.round(site.width)+' m';
 $('solo').setAttribute('aria-pressed',String(!inRace));
 $('trackView').setAttribute('aria-pressed',String(inRace));
 if(!viewer){
   if(thumbs[candidate.type])$('fallbackImg').src=thumbs[candidate.type];
   return;
 }
 const context=inRace?{track:track(),others:rows().flatMap((v,i)=>i===sel?[]:[serialize(v,i,track())])}:null;
 viewer.set(site,context,home);
}
function showNumbers(){
 $('nr').textContent=candidate.rows;
 $('ht').textContent=String(candidate.height).replace('.',',')+' m';
 $('occ').textContent=candidate.occupancy+' %';
}
function controls3(home=false){
 const t=candidate.type,model=styles3[t],index=Object.keys(styles3).indexOf(t);
 $('studioLabel').textContent=active()?'GRADA '+(sel+1)+' · '+track().name.toUpperCase():'CATÁLOGO · 0'+(index+1)+' / 08';
 $('modelTitle').textContent=model[0];
 $('modelType').value=t;
 $('desc').textContent=model[1];
 $('nrows').max=t==='hospitality'?8:28;
 $('altitude').min=Grandstands.STAND_TYPES[t].minHeight||2;
 $('nrows').value=candidate.rows;
 $('altitude').value=candidate.height;
 $('occupation').value=candidate.occupancy;
 $('paint3').value=candidate.color;
 $('colorLabel').textContent=t==='pelouse'?'Color del césped':t==='talud'?'Color de los escalones':t==='hospitality'?'Color de la fachada':'Color de los asientos';
 $('signs3').checked=candidate.ads;
 showNumbers();
 for(const tile of $('tiles').children){
  const on=tile.dataset.type===t;
  tile.setAttribute('aria-pressed',String(on));
  if(on)$('tiles').scrollLeft=tile.offsetLeft-$('tiles').offsetLeft-($('tiles').clientWidth-tile.clientWidth)/2;
 }
 draw3(home);
}
function selectType(type){
 if(type===candidate.type)return;
 candidate=standSettings({type,occupancy:candidate.occupancy});
 controls3();
}
for(const [type,[name]] of Object.entries(styles3)){
 const b=document.createElement('button'),img=document.createElement('img'),label=document.createElement('span');
 b.dataset.type=type;
 if(thumbs[type])img.src=thumbs[type];
 img.alt='';label.textContent=name;b.append(img,label);
 b.onclick=()=>selectType(type);
 $('tiles').append(b);
 $('modelType').add(new Option(name,type));
}
$('modelType').onchange=e=>selectType(e.target.value);
for(const [key,field] of Object.entries({nrows:'rows',altitude:'height',occupation:'occupancy',paint3:'color',signs3:'ads'})){
 $(key).oninput=e=>{
  candidate[field]=key==='paint3'?e.target.value:key==='signs3'?e.target.checked:e.target.valueAsNumber;
  showNumbers();clearTimeout(frameTimer);frameTimer=setTimeout(()=>draw3(),65);
 };
}
$('fast3').onclick=$('chooseModel').onclick=()=>{
 candidate=standSettings(active()||defaultDesign);
 inRace=false;
 studio.showModal();
 studio.scrollTop=0;
 if(viewer===undefined){
  const canvas=$('canvas3');
  viewer=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true})?Grandstands.preview(canvas):null;
  if(!viewer){
   canvas.hidden=true;$('fallback3').hidden=false;
   for(const id of ['zoomIn3','zoomOut3','home3','solo'])$(id).disabled=true;
   document.querySelector('.viewHints span:last-child').hidden=true;
  }
 }
 $('trackView').disabled=!active()||!viewer;
 $('trackView').title=active()?'Ver la grada en su sitio':'Coloca una grada en el plano para verla en pista';
 controls3(true);
};
$('trackView').onclick=()=>{inRace=true;draw3(true)};
$('solo').onclick=()=>{inRace=false;draw3(true)};
$('zoomOut3').onclick=()=>viewer.magnify(1/1.3);
$('zoomIn3').onclick=()=>viewer.magnify(1.3);
$('home3').onclick=()=>viewer.reset();
$('leave').onclick=()=>studio.close();
studio.onclose=()=>{clearTimeout(frameTimer);viewer?.clear()};
$('apply').onclick=()=>{
 if(active()){remember();Object.assign(active(),candidate)}
 else{defaultDesign={...candidate};message(first?'Marca el final de la grada.':'Marca los dos extremos en el plano.')}
 studio.close();show();
};
