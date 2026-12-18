import test from "node:test";
import assert from "node:assert/strict";
import { resolutionControl } from "../src/components/race3d/jerez/adaptive.js";

function withRenderer(check) {
  const doc=globalThis.document,win=globalThis.window;
  try {
    let now=0;
    const sizes=[], shadowMap={enabled:true};
    globalThis.document={hidden:false,hasFocus:()=>true};
    globalThis.window={devicePixelRatio:1.5};
    const control=resolutionControl({shadowMap,setDrawingBufferSize:(...s)=>sizes.push(s)});
    const frames=(n,dt,props={})=>{
      for(let i=0;i<n;i++)control.tick(now+=dt,props);
    };
    control.size(1280,720);
    check({frames,sizes,shadowMap,control,ratio:()=>sizes.at(-1)[2]});
  } finally {
    if(doc===undefined)delete globalThis.document;
    else globalThis.document=doc;
    if(win===undefined)delete globalThis.window;
    else globalThis.window=win;
  }
}

test("3D · la pausa y la exportación recuperan el detalle y conservan el ajuste de carrera",()=>{
  withRenderer(({frames,sizes,ratio,shadowMap})=>{
    frames(96,42);
    const moving=ratio();
    assert.ok(moving<1 && moving>.7);
    frames(72,40,{paused:true});
    assert.equal(ratio(),1.5);
    const before=sizes.length;
    frames(96,110,{frameTimeMs:0});
    assert.equal(sizes.length,before);
    frames(1,16);
    assert.equal(ratio(),moving);
    frames(10,53,{paused:true,lightweight:true});
    assert.ok(ratio()<=.85 && 1280*720*ratio()**2<=670001);
    assert.equal(shadowMap.enabled,false);
    frames(1,16,{paused:true});
    assert.equal(shadowMap.enabled,true);
    assert.equal(ratio(),1.5);
  });
});

test("3D · un tirón aislado y las pestañas ocultas no degradan la imagen",()=>{
  withRenderer(({frames,sizes,control})=>{
    frames(47,29);
    frames(1,175);
    document.hidden=true;
    frames(96,48);
    document.hidden=false;
    document.hasFocus=()=>false;
    frames(96,48);
    control.size(1280,720);
    assert.deepEqual(sizes,[[1280,720,1.5]]);
  });
});

test("3D · recupera progresivamente el detalle a 60 Hz sin reasignar un lienzo estable",()=>{
  withRenderer(({frames,sizes,ratio,control})=>{
    frames(240,48);
    assert.equal(ratio(),.7);
    frames(48,1000/60);
    assert.equal(ratio(),.7);
    frames(48,1000/60);
    assert.ok(ratio()>.7);
    frames(960,1000/60);
    assert.equal(ratio(),1.5);
    const before=sizes.length;
    frames(960,1000/60);
    assert.equal(sizes.length,before);
    control.size(3840,2160);
    const wide=ratio();
    assert.ok(3840*2160*wide**2<=2110001);
    frames(160,55);
    frames(2,70,{paused:true});
    assert.equal(ratio(),wide);
    assert.equal(sizes.length,before+1);
    window.devicePixelRatio=1;
    control.size(1280,720);
    assert.equal(ratio(),1);
  });
});

test("3D · la captura 4K solo amplía el lienzo durante la exportación explícita",()=>{
  withRenderer(({frames,ratio,control})=>{
    control.size(3840,2160);
    frames(1,16,{capture4k:true,paused:true});
    const race=ratio();
    assert.ok(race<.51);
    frames(2,16,{capture4k:true,frameTimeMs:0});
    assert.equal(ratio(),1);
    frames(2,16,{capture4k:true,frameTimeMs:20,lightweight:true});
    assert.ok(ratio()<.29);
    frames(2,16,{frameTimeMs:40});
    assert.equal(ratio(),race);
    frames(1,16,{});
    assert.equal(ratio(),race);
  });
});
