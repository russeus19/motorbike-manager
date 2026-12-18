// Presupuesto de píxeles independiente de la resolución de escritorio.
// La pausa y la captura usan el detalle máximo sin olvidar el ajuste de carrera.
export function resolutionControl(renderer) {
  let w=0,h=0,ratio=0,cap=1.5,previous=0;
  let compact=false,still=false,photo=false;
  let sum=0,count=0,peak=0,fast=0;
  function reset() {
    sum=count=peak=fast=0;
  }
  function size(width,height) {
    const resized=width!==w || height!==h;
    w=width; h=height;
    if(!w || !h)return;
    const pixels=compact ? 670000 : photo ? 3840*2160 : 2110000;
    const limit=compact ? .85 : still ? 1.5 : cap;
    const next=Math.min(photo ? 1 : (window.devicePixelRatio || 1),limit,Math.sqrt(pixels/(w*h)));
    if(!resized && Math.abs(next-ratio)<.0001)return;
    ratio=next;
    renderer.setDrawingBufferSize(w,h,ratio);
    reset();
  }
  function tick(now,{paused,lightweight,frameTimeMs,capture4k}) {
    const dt=now-previous;
    previous=now;
    const fixed=Boolean(paused || frameTimeMs!=null);
    // La foto UHD se solicita explícitamente en el estudio (tiempo fijado).
    // No afecta al presupuesto de la cámara de carrera ni a la pausa normal.
    const uhd=Boolean(capture4k && frameTimeMs!=null && !lightweight);
    if(compact!==Boolean(lightweight) || still!==fixed || photo!==uhd) {
      photo=uhd;
      if(compact!==Boolean(lightweight)) {
        compact=Boolean(lightweight);
        renderer.shadowMap.enabled=!compact;
      }
      still=fixed;
      size(w,h);
      reset();
      return;
    }
    if(compact || still || !w || !h || !document.hasFocus() || document.hidden || dt<3 || dt>180){
      reset();
      return;
    }
    // Descartar el peor fotograma de cada ventana para que una carga puntual
    // no cambie la nitidez. Exigir dos ventanas fluidas antes de recuperarla.
    sum+=dt;
    peak=Math.max(peak,dt);
    if(++count<48)return;
    const ms=(sum-peak)/(count-1);
    sum=count=peak=0;
    fast=ms<22 ? fast+1 : 0;
    if(ms>30 && ratio>.701) {
      cap=Math.max(.7,ratio*.8);
      size(w,h);
    } else if(fast>=2 && cap<1.5 && ratio>=cap-.001) {
      cap=Math.min(1.5,cap+.1);
      size(w,h);
      fast=0;
    }
  }
  return {size,tick};
}
