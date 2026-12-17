import { paintLiveries } from "./livery.js";

// La dirección del pincel sigue al panel incluso durante la frenada.
// Reutilizamos los atributos que la malla ya envía a WebGL.
const varyings=`
  varying vec4 design;
  varying vec4 localInk;
  varying vec3 teamPaint;
`;
const pigment=`
  uniform sampler2D designs;
  uniform float tileCount;
  vec3 panel(vec2 p){
    return texture2D(designs,vec2(0.,1.)+(design.xy+p/512.)*vec2(1.,-1.)/tileCount).rgb;
  }
  float bandAt(float x,float width) {
    return 1.-smoothstep(width,width+max(.0001,fwidth(x)),abs(x));
  }
  vec3 lacquer(vec3 base) {
    vec3 p=localInk.xyz;
    vec3 livery;
    float z=abs(p.z);
    if(localInk.w>1.5){
      // La proyección frontal evita el estiramiento en el borde del ram-air.
      vec2 t=vec2(.5-p.z/.52,(1.04-p.y)/.445);
      livery=panel(vec2(3.,283.)+clamp(t,0.,1.)*vec2(250.,226.));
    } else if(p.x<-.397 || p.y>.75 && p.x<.4){
      float y=p.y+.224*p.x;
      livery=teamPaint;
      livery=mix(livery,vec3(.008,.012,.021),1.-smoothstep(.694,.702,y));
      livery=mix(livery,vec3(.9),bandAt(y-.716,.004));
      if(p.x<-.4){
        float sweep=z+.37*(p.x+.64);
        livery=mix(livery,vec3(.021,.028,.042),smoothstep(.122,.129,sweep));
        livery=mix(livery,vec3(.93),bandAt(sweep-.115,.004));
        livery=mix(livery,vec3(.025,.034,.05),smoothstep(.995,1.005,p.y));
      }
    } else {
      vec2 t=vec2((p.x+.4)/1.028,(.80-p.y)/.706);
      livery=panel(vec2(3.,3.)+clamp(t,0.,1.)*vec2(506.,272.));
    }
    return base*livery;
  }
  vec3 helmetSurface(){
    vec3 p=localInk.xyz-vec3(.225,1.142,0.);
    p.xy=mat2(.97865,.20552,-.20552,.97865)*p.xy;
    vec2 h=vec2(.50+p.x/.367,(.165-p.y)/.297);
    float side=p.z<0.?128.:0.;
    vec3 col=panel(vec2(257.5+side,283.)+clamp(h,0.,1.)*vec2(125.,226.));
    float seam=abs(p.z)+.037*sin(p.x*11.+.35);
    if(p.y>.053) {
      col=mix(col,vec3(.006,.011,.021),.88*bandAt(seam-.06,.011));
      col=mix(col,vec3(.89,.93,.97),bandAt(seam-.045,.0019));
    }
    return col;
  }
  float fabric(vec2 p) {
    float fade=1.-smoothstep(.14,.55,max(length(dFdx(p)),length(dFdy(p))));
    vec2 thread=vec2(p.x+p.y,p.x-p.y);
    return 1.+fade*(.088*cos(thread.x*6.283)*cos(thread.y*3.1416)+.053*sin(thread.y*6.283));
  }
`;
const finish=`
  vec3 m=localInk.xyz;
  if(localInk.w<-.5 && (abs(gloss-.53)<.002 || abs(gloss-.56)<.002)) {
    diffuseColor.rgb=helmetSurface();
  }
  if(kit.w>.5) {
    // Refuerzos y costuras del traje. La banda del antebrazo y el
    // costado mantienen su posición al flexionar las articulaciones.
    float part=floor(design.w*4.)*2.+floor(design.z*2.);
    vec2 p=fract(design.zw*vec2(2.,4.));
    float f=p.y+.18*abs(p.x-.71);
    if(part==2. || part==3. || part==5.){
      float v=part==2.?.54:part==3.?.52:.29;
      float curve=f-v-.07*sin(8.*p.x);
      float side=smoothstep(.22,.38,p.x)*(1.-smoothstep(.88,.97,p.x));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006,.009,.017),side*bandAt(curve,.078));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.87,.9),side*bandAt(curve+.045,.009));
      diffuseColor.rgb=mix(diffuseColor.rgb,kit.rgb,side*bandAt(curve-.085,.014));
    }
    if(part==4. || part==7.)diffuseColor.rgb=mix(diffuseColor.rgb,teamPaint,bandAt(f-.33,.044));
    if(part<=1.){
      float stripe=abs(design.z-.5)-.225+.045*sin(design.w*19.);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006,.009,.014),bandAt(stripe,.028));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92),bandAt(stripe+.032,.006));
    }
    diffuseColor.rgb*=fabric(design.zw*vec2(243.,196.));
  }
  if(abs(gloss-.36)<.002){
    vec2 weave=vec2(m.x+m.z,m.y+.33*m.z)*145.;
    float sheen=(fabric(weave)-1.)*2.35;
    diffuseColor.rgb*=(1.+sheen)*1.48;
    if(m.x>.57 && m.y>.555 && m.y<.646 && abs(m.z)<.127){
      float pin=abs(m.z)-(.037+.11*(m.x-.72));
      diffuseColor.rgb=mix(diffuseColor.rgb,teamPaint,.95*smoothstep(-.012,-.006,pin));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.91,.93,.96),bandAt(pin,.0026));
    }
  }
  // Los flancos y el disco giran con el buje. Las bandas continuas
  // evitan el parpadeo al rodar deprisa en las tomas de seguimiento.
  if(abs(m.x)>.38 && m.y<.67){
    vec2 axle=m.xy-(m.x>0.?vec2(.72,.31):vec2(-.72,.33));
    float r=length(axle);
    float footprint=max(fwidth(r),.0001);
    float sharp=1.-smoothstep(.002,.011,footprint);
    if(abs(gloss-.09)<.002){
      float section=abs(m.z)/(m.x>0.?.061:.105);
      float sidewall=1.-smoothstep(.255,.275,r);
      float scrub=sin(43.*m.x+33.*m.y)*sin(77.*m.x-39.*m.y);
      float wear=cos(section*105.)*.065+sin(54.*section)*.054;
      diffuseColor.rgb*=1.08+sharp*(wear+.15*scrub)-.23*sidewall;
      diffuseColor.rgb+=vec3(.014,.015,.017)*(1.-smoothstep(.2,.48,section));
      float rib=bandAt(r-.242,.0011)+bandAt(r-.259,.0008);
      float ink=.21*bandAt(r-.249,.0058)+.22*rib;
      diffuseColor.rgb+=vec3(.34,.32,.29)*ink*sharp;
    }
    if(abs(gloss-.45)<.002 && m.x>.5 && abs(m.z)>.058 && abs(m.z)<.071 && r>.119 && r<.163){
      diffuseColor.rgb*=1.55+sharp*(.21*cos(r*1550.)+.12*cos(r*789.));
    }
  }
  // Oclusión en el paso de rueda, bajo el piloto y junto a la horquilla.
  float under=1.-smoothstep(.20,.74,m.y);
  float covered=1.-smoothstep(.095,.21,abs(m.z));
  float hub=1.-smoothstep(.27,.42,length(vec2(abs(m.x)-.72,m.y-.33)));
  float occlusion=1.-covered*under*(.39-.22*hub);
  if(m.y>.73 && m.y<.957 && abs(m.x)<.35 && kit.w<.5)occlusion*=.76;
  diffuseColor.rgb*=occlusion;
`;

const clearcoat=`
  // Franja de horizonte y reflejos del cielo, asfalto y lomas.
  vec3 v=normalize(vViewPosition);
  vec3 ray=inverseTransformDirection(reflect(-v,normal),viewMatrix);
  float h=ray.y+.016*sin(ray.x*19.)+.006*sin(ray.z*41.);
  float fres=pow(1.-clamp(dot(v,normal),0.,1.),4.);
  vec3 sky=mix(vec3(.58,.72,.92),vec3(.065,.21,.53),smoothstep(.05,.94,h));
  vec3 ground=mix(vec3(.106,.098,.092),vec3(.034,.05,.043),smoothstep(-.16,-.02,h));
  vec3 env=mix(ground,sky,smoothstep(-.035,.09,h));
  float hot=max(dot(ray,normalize(vec3(.192,.541,.82))),0.);
  float top=exp(-19.*abs(h-.15));
  float rail=exp(-62.*abs(h+.073));
  float shine=gloss*gloss;
  env+=vec3(.93,.91,.85)*(.37*top+.54*rail+1.9*pow(hot,130.));
  vec3 shineLight=env*(.072+.70*fres)*shine;
  outgoingLight+=shineLight+vec3(.018,.021,.029)*fres;
  if(abs(gloss-.99)<.002){
    vec3 coat=mix(vec3(.002,.003,.007),vec3(.013,.052,.109),smoothstep(.0,.51,h));
    float copper=smoothstep(.57,.98,abs(ray.z))*.36;
    env*=mix(vec3(.57,.74,.91),vec3(1.,.51,.21),copper);
    float skyline=smoothstep(.04,.065,h)*(1.-smoothstep(.10,.19,h));
    float cloud=pow(max(0.,dot(ray,normalize(vec3(.51,.43,.71)))),16.);
    outgoingLight=coat+(.135+.25*fres)*env+pow(hot,135.)*vec3(1.,.96,.81)
                  +.08*fres+(.12*skyline+.22*cloud)*vec3(.55,.78,.95);
  } else if(gloss>.73) {
    vec3 chrome=mix(vec3(.64,.62,.65),vec3(.98,.84,.59),step(.8,gloss)*step(gloss,.85));
    outgoingLight=outgoingLight*(.72+.29*sky)+env*chrome*(.32+.52*fres)*shine;
  } else if(abs(gloss-.09)<.002 && abs(localInk.x)>.38) {
    outgoingLight+=vec3(.030,.033,.036)*(top+.69*pow(hot,8.)+.7*fres);
  } else if(kit.w>.5) {
    outgoingLight+=vec3(.024,.025,.028)*(.55*top+fres);
  } else if(localInk.w>.5 || abs(gloss-.56)<.002) {
    // Reflejo de la línea de cielo en la laca, más ancho en la zona curva.
    float coat=exp(-22.*abs(h-.075))+.38*exp(-62.*abs(h+.28));
    outgoingLight+=env*(.031+.072*coat+.075*fres)+vec3(.065,.064,.061)*pow(hot,54.);
  }
`;

export function finishPrototype(material,roster,columns){
  const map=paintLiveries(roster,columns);
  material.addEventListener("dispose",()=>map.dispose());
  material.customProgramCacheKey=()=>"jerez-prototype-3";
  return {
    uniforms:{designs:{value:map},tileCount:{value:columns}},
    vertex:varyings, fragment:varyings+pigment, finish, clearcoat,
    assign:`
      localInk=vec4(position,headWeight>.5?-1.:(finish.y==1.?(front?2.:1.):0.));
      design=vec4(cell,-2.-uv.x,uv.y);
      teamPaint=instanceColor;
      if(finish.y>1.5) vColor*=helmetColor;
    `,
    body:"localInk.w>.5 ? lacquer(vColor) : vColor",
  };
}
