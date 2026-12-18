import { logoProbe } from "./sponsorArt.js";
import * as THREE from "three";
import { sponsorSheet, INK_SPLIT } from "./sponsorSheet.js";
import { bodywork } from "./bodywork.js";
import { grandPrix, FRONT_RADIUS } from "./grandPrix.js";
import { grandPrixRider } from "./gpRider.js";
import { KIT_SIZE, paintLeathers } from "./riderKit.js";
import { addBrakePose, gridLeg } from "./ridingPose.js";

// Una textura para el dorsal de la espalda, el cuero y la tinta del frontal.
// El último bloque conserva el alfa de la misma imagen utilizada por el HUD.
const NUM_W = 192, NUM_H = 120;
function plates(roster, columns) {
  const size = 128;
  const canvas = document.createElement("canvas");
  const noseY = size * columns + KIT_SIZE;
  canvas.width = Math.max(KIT_SIZE, NUM_W * columns);
  canvas.height = noseY + NUM_H * columns;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect?.(0, 0, canvas.width, noseY);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = 12;
  ctx.font = "italic 1000 94px Arial, sans-serif";
  for (const [i, row] of roster.entries()) {
    const x = (i % columns) * size, y = Math.floor(i / columns) * size;
    ctx.fillStyle = "#131823";
    ctx.fillRect?.(x + 5, y + 5, 118, 118);
    ctx.strokeStyle = row.info.teamColor || "#343c50";
    ctx.fillStyle = "#ffffff";
    ctx.strokeText(row.info.number ?? "", x + 61, y + 69, 98);
    ctx.fillText(row.info.number ?? "", x + 61, y + 69, 98);
  }
  paintLeathers(ctx, size * columns);
  // Dorsal provisional para pilotos sin imagen o mientras se descarga.
  ctx.font = "italic 1000 130px Arial, sans-serif";
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#10151b";
  ctx.lineWidth = 9;
  for (const [i, row] of roster.entries()) {
    const x = (i%columns+.5)*NUM_W, y = noseY + Math.floor(i/columns)*NUM_H + 65;
    ctx.strokeText(row.info.number ?? "", x, y, NUM_W-24);
    ctx.fillText(row.info.number ?? "", x, y, NUM_W-24);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const measure = logoProbe();
  function setNumber(i, image) {
    const crop = measure(image);
    if (!crop) return;
    const x = i%columns*NUM_W, y = noseY + Math.floor(i/columns)*NUM_H;
    const fit = Math.min((NUM_W-12)/crop.w,(NUM_H-12)/crop.h);
    const w = crop.w*fit, h = crop.h*fit;
    ctx.clearRect(x,y,NUM_W,NUM_H);
    ctx.drawImage(image,crop.x,crop.y,crop.w,crop.h,x+(NUM_W-w)/2,y+(NUM_H-h)/2,w,h);
    map.needsUpdate = true;
  }
  return { map, setNumber };
}

// El material de profundidad usa exactamente la misma cinemática que el
// visible. De lo contrario el pie y el codo proyectan la pose en reposo.
const rigAttributes=`
      attribute vec4 brakeDelta;
      #ifdef GRID_POSE
        attribute vec4 riding;
        ${gridLeg}
      #else
        attribute vec3 riding;
      #endif
      uniform float frontRadius;
      attribute vec3 rig;
      attribute vec3 motion;
      attribute float headWeight;
      // Un rojo negativo oculta el casco de serie: lo sustituye un casco cargado aparte.
      attribute vec3 helmetColor;
      // La cabeza compensa parte de la inclinación y mira hacia el interior.
      vec3 aimHelmet(vec3 v, float lean) {
        vec2 a = vec2(-0.35, -0.15) * lean;
        vec2 c = cos(a), s = sin(a);
        v.yz = mat2(c.x, s.x, -s.x, c.x) * v.yz;
        v.xz = mat2(c.y, -s.y, s.y, c.y) * v.xz;
        return v;
      }
    `;
const prepareRider=`
        float radius = rig.z > 0.0 ? frontRadius : 0.33;
        float phase = motion.x * (0.33 / radius);
        float c = cos(phase), s = sin(phase);
        mat2 spin = mat2(c, s, -s, c);
        bool helmet = headWeight > 0.5;
        float leg = abs(brakeDelta.w) > 2.0 ? sign(brakeDelta.w) : 0.0;
        float weight = leg == 0.0 ? riding.x : max(0.0, leg * riding.y);
        #ifdef GRID_POSE
          float part = floor(abs(brakeDelta.w)*.25 + .5);
          float a = (brakeDelta.w - 4.0 * leg * part) * weight;
          vec3 foot = vec3(0.0);
          if (leg != 0.0 && riding.w > 0.0) {
            foot = gridDelta(position,part,leg,riding.w,a);
          }
        #else
          float a = (brakeDelta.w - 4.0 * leg) * weight;
        #endif
      `;
const positionRider=`
        #include <begin_vertex>
        if (rig.z != 0.0) {
          vec2 hub = vec2(rig.z, radius);
          transformed.xy = hub + spin * (position.xy - hub);
        }
        if (helmet) {
          vec3 pivot = vec3(0.225, 1.142, 0.0);
          transformed = pivot + aimHelmet(transformed - pivot, motion.y);
          if (helmetColor.r < -0.5) transformed = vec3(0.0);
        }
        transformed += brakeDelta.xyz * weight;
        #ifdef GRID_POSE
          transformed += foot;
        #endif
        // En curva solo abre la rodilla interior.
        transformed.z += rig.x * motion.y + max(0.0, rig.y * motion.y) * sign(rig.y);
      `;

function bikeDepth(shape){
  const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
  depth.onBeforeCompile=shader=>{
    shader.uniforms.frontRadius={value:FRONT_RADIUS};
    Object.assign(shader.uniforms,shape.uniforms);
    shader.vertexShader=shape.header+rigAttributes+shader.vertexShader.replace(
      "#include <begin_vertex>",prepareRider+positionRider+shape.position);
  };
  return depth;
}

// Mantener luces, niebla y gestión de color de Three. Solo cambian la pose,
// la librea y la respuesta al brillo de cada superficie dentro de la misma malla.
function bikeMaterial(roster, category, edition, shape) {
  const columns = Math.max(1, Math.ceil(Math.sqrt(roster.length)));
  const { map, setNumber } = plates(roster, columns);
  const material = new THREE.MeshPhongMaterial({
    vertexColors: true, map, specular: 0x5c636e, shininess: 54,
  });
  const sponsors = sponsorSheet(roster, category);
  material.userData.sponsorSlots = sponsors.slots;
  if (sponsors.map) {
    material.defines = { ...material.defines, TEAM_LOGOS: 1 };
    material.addEventListener("dispose", () => sponsors.map.dispose());
  }
  const surface=edition?.finishPrototype(material,roster,columns);
  material.onBeforeCompile = shader => {
    if(surface)Object.assign(shader.uniforms,surface.uniforms,shape.uniforms);
    if (sponsors.map) {
      shader.uniforms.sponsorMap = { value: sponsors.map };
      shader.uniforms.sponsorGrid = { value: sponsors.grid };
    }
    shader.uniforms.frontRadius = { value: FRONT_RADIUS };
    shader.uniforms.columns = { value: columns };
    const sheet = material.map.image;
    shader.uniforms.sheet = { value: new THREE.Vector3(sheet.width, sheet.height, 128 * columns) };
    shader.vertexShader = (shape?.header || "") + rigAttributes + (surface?.vertex || "") + `
      uniform float columns;
      uniform vec3 sheet;
      varying vec4 kit;
      attribute vec4 finish;
      #ifdef TEAM_LOGOS
        varying vec3 sponsorUV;
      #endif
      varying float gloss;
    ` + shader.vertexShader
      .replace("#include <uv_vertex>", `
        vec2 cell = vec2(mod(motion.z, columns), floor(motion.z / columns));
        // El eje U identifica la zona sin consumir otro atributo de vértice.
        // Mono +2, morro +6 y panel inferior +12. Las UV de cada superficie
        // se extienden más allá de la imagen para recortarla en el fragmento.
        bool lower = uv.x > 9.0;
        bool front = !lower && uv.x > 4.0;
        bool jersey = !lower && !front && uv.x > 1.5;
        vec2 plateUv = jersey ? uv - vec2(2.0,0.0) : uv;
        vMapUv = (cell + 0.06 + 0.88 * plateUv) * 128.0 / sheet.xy;
        if (uv.x < 0.0) vMapUv = vec2(0.0);
        if (uv.x < -1.5) {
          vMapUv = (vec2(-2.0-uv.x, uv.y) * ${KIT_SIZE}.0 + vec2(0.0, sheet.z)) / sheet.xy;
        }
        // El dorsal ocupa el 75 % del encaje original en ambos ejes.
        // Escalar desde el centro conserva la resolución de la imagen.
        vec2 face = vec2(0.5) + (uv - vec2(6.5, 0.5)) / 0.75;
        if (front) {
          vec2 offset = vec2(0.0, sheet.z + ${KIT_SIZE}.0);
          vMapUv = (offset + (cell + face)*vec2(${NUM_W}.0, ${NUM_H}.0)) / sheet.xy;
        }
        vMapUv.y = 1.0 - vMapUv.y;
        kit = vec4(helmetColor, uv.x < -1.5 ? 1.0 : (uv.x < 0.0 ? -1.0 : 0.0));
        if (jersey) kit = vec4(instanceColor,-2.0);
        if (front) kit = vec4(face,0.0,-3.0);
        if (lower) kit = vec4(uv.x-12.0,uv.y,min(finish.y,0.0),-4.0);
      `)
      .replace("#include <color_vertex>", `
        gloss = finish.x;
        #ifdef TEAM_LOGOS
          sponsorUV = vec3(finish.zw, riding.z);
        #endif
        vColor = kit.w > 0.5 ? color * instanceColor : color;
        ${surface?.assign ?? "if (finish.y > 0.5) vColor *= finish.y > 1.5 ? helmetColor : instanceColor;"}
      `)
      .replace("#include <beginnormal_vertex>", `
        #include <beginnormal_vertex>
${prepareRider}
        if (rig.z != 0.0) objectNormal.xy = spin * objectNormal.xy;
        if (helmet) objectNormal = aimHelmet(objectNormal, motion.y);
        if (a != 0.0) objectNormal.xy = mat2(cos(a),sin(a),-sin(a),cos(a)) * objectNormal.xy;
      `)
      .replace("#include <begin_vertex>",positionRider+(shape?.position || ""));
    shader.fragmentShader = (surface?.fragment || "") + `
      varying float gloss;
      varying vec4 kit;
      #ifdef TEAM_LOGOS
        uniform sampler2D sponsorMap;
        uniform vec2 sponsorGrid;
        varying vec3 sponsorUV;
      #endif
    ` + shader.fragmentShader
      .replace("#include <map_fragment>", `
        vec4 texel = texture2D(map, vMapUv);
        vec3 bodyInk = ${surface?.body ?? "vColor"};
        if (kit.w < -3.5) {
          diffuseColor.rgb *= bodyInk;
        } else if (kit.w < -2.5) {
          // La pintura permanece opaca incluso en los huecos de los números.
          float alpha = max(abs(kit.x-.5),abs(kit.y-.5)) < .5 ? texel.a : 0.0;
          diffuseColor.rgb *= mix(bodyInk,texel.rgb,alpha);
        } else if (kit.w < -1.5) {
          // Dorsal del mono.
          if (texel.a < 0.5 || min(min(texel.r,texel.g),texel.b) < 0.32) discard;
          float luminance = dot(kit.rgb,vec3(0.2126,0.7152,0.0722));
          diffuseColor.rgb *= luminance > 0.42 ? vec3(0.02,0.025,0.036) : vec3(1.0);
        } else if (kit.w > 0.5) {
          diffuseColor.rgb *= texel.r * vColor + texel.g * vec3(0.96,0.975,1.0) + texel.b * kit.rgb;
        } else {
          diffuseColor.rgb *= bodyInk;
        }
        ${surface?.finish ?? ""}
        #ifdef TEAM_LOGOS
          // El cambio de zona entre panel y quilla no debe mezclar
          // píxeles de las dos marcas al elegir el nivel de mipmap.
          bool lowerPanel = kit.w < -3.5 && sponsorUV.y > ${INK_SPLIT};
          vec2 inkUV = lowerPanel ? kit.xy : sponsorUV.xy;
          vec4 coords = vec4(sponsorUV.xy,kit.xy);
          vec4 dx = dFdx(coords), dy = dFdy(coords);
          if (sponsorUV.z > 0.5 && (!lowerPanel || inkUV.y > ${INK_SPLIT})
            && max(abs(inkUV.x-.5), abs(inkUV.y-.5)) < .5) {
            float slot = floor(sponsorUV.z + 0.5) - 1.0;
            vec2 tile = vec2(mod(slot, sponsorGrid.x), floor(slot/sponsorGrid.x));
            vec2 scale = vec2(1.0,-1.0) / sponsorGrid;
            vec2 sampleUV = vec2(0.0,1.0) + (tile + inkUV) * scale;
            vec4 ink = textureGrad(sponsorMap, sampleUV,
              (lowerPanel ? dx.zw : dx.xy) * scale, (lowerPanel ? dy.zw : dy.xy) * scale);
            if (kit.w < -3.5) ink.rgb *= 1.0 + kit.z;
            diffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb, ink.a);
          }
        #endif
      `)
      .replace("#include <color_fragment>", "")
      .replace("#include <lights_phong_fragment>", `
        #include <lights_phong_fragment>
        material.specularStrength *= gloss;
        material.specularShininess = 12.0 + 80.0 * gloss;
      `)
      .replace("#include <opaque_fragment>", surface ? surface.clearcoat+"\n#include <opaque_fragment>" : `
        vec3 viewDir = normalize(vViewPosition);
        vec3 reflected = inverseTransformDirection(reflect(-viewDir, normal), viewMatrix);
        float sky = smoothstep(-0.02, 0.34, reflected.y);
        float edge = pow(1.0 - clamp(dot(viewDir, normal), 0.0, 1.0), 3.0);
        outgoingLight += vec3(0.64, 0.81, 1.0) * gloss * (0.12 * sky * gloss + 0.32 * edge);
        // Visera ahumada, con una línea de horizonte que sigue la cámara.
        if (abs(gloss - 0.99) < 0.002) {
          vec3 lens = mix(vec3(0.002,0.004,0.008), vec3(0.027,0.036,0.048), sky);
          lens += vec3(0.12,0.145,0.172) * exp(-abs(reflected.y-0.14)*7.0);
          outgoingLight = lens + 0.30 * outgoingLight + edge * vec3(0.22,0.25,0.31);
        }
        #include <opaque_fragment>
      `);
  };
  return { material, setNumber };
}

// Todos los campeonatos usan el mismo prototipo. La categoría solo interviene en la librea.
export function bikeGeometry(detail, edition=null, studio=!!edition && detail) {
  const g = bodywork(detail);
  g.decals=edition?.decals;
  // Rangos contiguos para articular al piloto a partir de la propia malla
  // de carrera. No se crean geometrías extra mientras nadie se cae.
  const parts = [];
  g.joint = (name, side = 0) => parts.push({ name, side, start: g.vertexCount });
  grandPrix(g,true,studio);
  if(studio)edition.mechanics(g);
  const helmetStart = grandPrixRider(g,{studio,edition:!!edition});
  const geometry = g.build();
  geometry.userData.parts = parts;
  addBrakePose(geometry,edition?.gridPose);
  const mask = new Uint8Array(geometry.attributes.position.count);
  mask.fill(1, helmetStart);
  geometry.setAttribute("headWeight", new THREE.BufferAttribute(mask, 1));
  return geometry;
}

export function createBikes(roster, category, edition=null) {
  const shape=edition?.fairing(roster);
  const { material, setNumber } = bikeMaterial(roster, category, edition, shape);
  const depth=shape?bikeDepth(shape):null;
  if(edition?.gridPose) {
    for(const paint of [material,depth])paint.defines={...paint.defines,GRID_POSE:1};
  }
  const batch = (detail,top=false) => {
    const geometry = bikeGeometry(detail,edition,top);
    for (const name of ["motion", "helmetColor", "riding"]) {
      const width=name==="riding" && edition?.gridPose ? 4 : 3;
      geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(roster.length * width), width)
        .setUsage(THREE.DynamicDrawUsage));
    }
    const mesh = new THREE.InstancedMesh(geometry, material, roster.length);
    if(depth)mesh.customDepthMaterial=depth;
    mesh.name = top ? "Primer plano" : detail ? "Detalle" : "Distancia";
    mesh.count = 0;
    return mesh;
  };
  return [batch(false), batch(true), setNumber, edition ? batch(true,true) : null];
}
