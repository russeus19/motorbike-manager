import * as THREE from "three";
import { bodywork } from "./bodywork.js";
import { grandPrix, FRONT_RADIUS } from "./grandPrix.js";
import { grandPrixRider } from "./gpRider.js";
import { motorcycle } from "./motorcycle.js";
import { racingSuit } from "./racingSuit.js";

// Un solo atlas de dorsales para el mono, el morro y el colín. El marcador del HUD
// sigue utilizando su imagen original. El primer píxel queda blanco para las piezas lisas.
function plates(roster, columns) {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size * columns;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect?.(0, 0, canvas.width, canvas.height);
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
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Mantener luces, niebla y gestión de color de Three. Solo cambian la pose,
// la librea y la respuesta al brillo de cada superficie dentro de la misma malla.
function bikeMaterial(roster, category) {
  const columns = Math.max(1, Math.ceil(Math.sqrt(roster.length)));
  const material = new THREE.MeshPhongMaterial({
    vertexColors: true, map: plates(roster, columns), specular: 0x5c636e, shininess: 54,
  });
  if (category === "motogp") material.defines = { ...material.defines, GP_RIDER: 1 };
  material.onBeforeCompile = shader => {
    shader.uniforms.frontRadius = { value: category === "motogp" ? FRONT_RADIUS : 0.33 };
    shader.uniforms.columns = { value: columns };
    shader.vertexShader = `
      uniform float columns;
      uniform float frontRadius;
      attribute vec2 finish;
      attribute vec3 rig;
      attribute vec3 motion;
      attribute vec3 helmetColor;
      varying float gloss;
      #ifdef GP_RIDER
        attribute float headWeight;
        // La cabeza compensa parte de la inclinación y mira hacia el interior.
        vec3 aimHelmet(vec3 v, float lean) {
          vec2 a = vec2(-0.35, -0.15) * lean;
          vec2 c = cos(a), s = sin(a);
          v.yz = mat2(c.x, s.x, -s.x, c.x) * v.yz;
          v.xz = mat2(c.y, -s.y, s.y, c.y) * v.xz;
          return v;
        }
      #endif
    ` + shader.vertexShader
      .replace("#include <uv_vertex>", `
        vec2 cell = vec2(mod(motion.z, columns), floor(motion.z / columns));
        vMapUv = (cell + 0.06 + 0.88 * uv) / columns;
        vMapUv.y = 1.0 - vMapUv.y;
        if (uv.x < 0.0) vMapUv = vec2(0.0, 1.0);
      `)
      .replace("#include <color_vertex>", `
        gloss = finish.x;
        vColor = color;
        if (finish.y > 0.5) vColor *= finish.y > 1.5 ? helmetColor : instanceColor;
      `)
      .replace("#include <beginnormal_vertex>", `
        #include <beginnormal_vertex>
        float radius = rig.z > 0.0 ? frontRadius : 0.33;
        float phase = motion.x * (0.33 / radius);
        float c = cos(phase), s = sin(phase);
        mat2 spin = mat2(c, s, -s, c);
        if (rig.z != 0.0) objectNormal.xy = spin * objectNormal.xy;
        #ifdef GP_RIDER
          if (headWeight > 0.5) objectNormal = aimHelmet(objectNormal, motion.y);
        #endif
      `)
      .replace("#include <begin_vertex>", `
        #include <begin_vertex>
        if (rig.z != 0.0) {
          vec2 hub = vec2(rig.z, radius);
          transformed.xy = hub + spin * (position.xy - hub);
        }
        #ifdef GP_RIDER
          if (headWeight > 0.5) {
            vec3 pivot = vec3(0.285, 1.155, 0.0);
            transformed = pivot + aimHelmet(transformed - pivot, motion.y);
          }
        #endif
        // El pie y la mano están anclados. Solo abre la rodilla interior.
        transformed.z += rig.x * motion.y + max(0.0, rig.y * motion.y) * sign(rig.y);
      `);
    shader.fragmentShader = "varying float gloss;\n" + shader.fragmentShader
      .replace("#include <lights_phong_fragment>", `
        #include <lights_phong_fragment>
        material.specularStrength *= gloss;
        material.specularShininess = 12.0 + 80.0 * gloss;
      `)
      .replace("#include <opaque_fragment>", `
        vec3 viewDir = normalize(vViewPosition);
        vec3 reflected = inverseTransformDirection(reflect(-viewDir, normal), viewMatrix);
        float sky = smoothstep(-0.02, 0.34, reflected.y);
        float edge = pow(1.0 - clamp(dot(viewDir, normal), 0.0, 1.0), 3.0);
        outgoingLight += vec3(0.64, 0.81, 1.0) * gloss * (0.12 * sky * gloss + 0.32 * edge);
        #include <opaque_fragment>
      `);
  };
  return material;
}

export function bikeGeometry(detail, category) {
  const g = bodywork(detail);
  if (category === "motogp") {
    grandPrix(g);
    const helmetStart = grandPrixRider(g);
    const geometry = g.build();
    const mask = new Uint8Array(geometry.attributes.position.count);
    mask.fill(1, helmetStart);
    geometry.setAttribute("headWeight", new THREE.BufferAttribute(mask, 1));
    return geometry;
  }
  motorcycle(g);
  racingSuit(g);
  return g.build();
}

export function createBikes(roster, category) {
  const material = bikeMaterial(roster, category);
  const batch = detail => {
    const geometry = bikeGeometry(detail, category);
    for (const name of ["motion", "helmetColor"]) {
      geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(roster.length * 3), 3)
        .setUsage(THREE.DynamicDrawUsage));
    }
    const mesh = new THREE.InstancedMesh(geometry, material, roster.length);
    mesh.name = detail ? "Detalle" : "Distancia";
    mesh.count = 0;
    return mesh;
  };
  return [batch(false), batch(true)];
}
