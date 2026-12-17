// Presupuesto de píxeles independiente de la resolución de escritorio.
// Ignorar pausas, compilación inicial y pestañas limitadas en segundo plano.
export function resolutionControl(renderer) {
  let w=0,h=0,ratio=0,cap=1.5, sum=0,count=0,previous=0;
  let compact=false;
  function size(width,height) {
    w=width; h=height;
    if(!w || !h)return;
    const pixels=compact ? 670000 : 2110000;
    ratio=Math.min(window.devicePixelRatio || 1, compact ? .85 : cap, Math.sqrt(pixels/(w*h)));
    renderer.setDrawingBufferSize(w,h,ratio);
  }
  function tick(now,{paused,lightweight,frameTimeMs}) {
    const dt=now-previous;
    previous=now;
    if(compact!==Boolean(lightweight)) {
      compact=Boolean(lightweight);
      renderer.shadowMap.enabled=!compact;
      size(w,h);
    }
    if(compact || paused || frameTimeMs!=null || !document.hasFocus() || document.hidden || dt<3 || dt>180){
      sum=count=0;
      return;
    }
    sum+=dt;
    if(++count<48)return;
    const ms=sum/count;
    const next=ms>30?Math.max(.7,ratio*.8):ms<15?Math.min(1.5,cap+.1):cap;
    if(Math.abs(next-cap)>.001 && (next<cap || ratio>=cap-.01)){
      cap=next;
      size(w,h);
    }
    count=sum=0;
  }
  return {size,tick};
}
