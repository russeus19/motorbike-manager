import * as THREE from "three";
import { sponsorId } from "../../utils/sponsorAssets.js";
import { logoProbe, sponsorFile, teamLogoFile, teamSponsorNames } from "./sponsorArt.js";

const W = 256, H = 176;
// El margen transparente deja espacio para el filtrado entre dos equipos.
const places = [
  { top: 8, width: 234, height: 102 },
  { top: 119, width: 149, height: 48 },
];

// Proyectar los dos logotipos en metros sobre todo el costado, incluidos
// los canales. Un ángulo positivo eleva la marca hacia el colín (-X).
// La rotación conserva las proporciones. Solo cambia el sentido de lectura.
export function sidePrint(side, upper, lower) {
  function axes([cx,cy,width,degrees], place) {
    const angle = degrees*Math.PI/180;
    return { cx, cy, c:Math.cos(angle)/width, s:Math.sin(angle)/width,
      v:(place.top+place.height/2)/H };
  }
  const a = axes(upper,places[0]), b = axes(lower,places[1]);
  return (u,v,x,y) => [
    .5+side*((x-a.cx)*a.c-(y-a.cy)*a.s),
    a.v-((x-a.cx)*a.s+(y-a.cy)*a.c)*W/H,
    .5+side*((x-b.cx)*b.c-(y-b.cy)*b.s),
    b.v-((x-b.cx)*b.s+(y-b.cy)*b.c)*W/H,
  ];
}

export const INK_SPLIT = (places[0].top+places[0].height+places[1].top)/(2*H);

function imprint(ctx, x, y, place, name, dark, art) {
  const { top, width, height } = place;
  const cx = x + W/2, cy = y + top + height/2;
  const { logo, crop } = art ?? {};
  ctx.clearRect(x, y+top-4, W, height+8);
  if (!crop) {
    ctx.fillStyle = dark ? "#fff" : "#101622";
    ctx.font = "italic 900 " + Math.round(height*.81) + "px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(name, cx, cy, width);
    return width;
  }
  const scale = Math.min(width/crop.w, height/crop.h);
  const w = crop.w*scale, h = crop.h*scale;
  const dx = cx-w/2, dy = cy-h/2;
  // Filete fino alrededor de la silueta si la tinta se confunde con la
  // pintura. El centro conserva los colores y transparencias de la marca.
  ctx.save();
  const lightInk = crop.light >= 144;
  const edge = dark !== lightInk ? 2.4 : 1.1;
  ctx.shadowColor = lightInk ? "#080f1c" : "#fff";
  ctx.shadowBlur = 1.5;
  for (let i=0; i<4; i++) {
    ctx.shadowOffsetX = Math.cos(i*Math.PI/2)*edge;
    ctx.shadowOffsetY = Math.sin(i*Math.PI/2)*edge;
    ctx.drawImage(logo,crop.x,crop.y,crop.w,crop.h,dx,dy,w,h);
  }
  ctx.shadowColor = "transparent";
  ctx.drawImage(logo,crop.x,crop.y,crop.w,crop.h,dx,dy,w,h);
  ctx.restore();
  return w;
}

// Solo el carenado y el mono sustituyen dos contratos vacíos por el logo
// de la escudería. Un contrato secundario por sí solo conserva su posición.
function livery(info, category) {
  const names = teamSponsorNames(info, category);
  if (names.some(Boolean)) return names.map(name => {
    if (!name) return null;
    const file = sponsorFile(sponsorId(name));
    return { name, url: file && "/assets/sponsors/" + file };
  });
  const file = teamLogoFile(info, category);
  if (!file && !info.teamName) return null;
  return [{ name: info.teamName || "", url: file && "/assets/teams/" + file }, null];
}

// Un solo atlas compartido por los dos niveles de detalle y por las caídas.
// El índice 0 omite la impresión, los demás son estables al reordenar la carrera.
export function sponsorSheet(roster, category) {
  const teams = new Map();
  const slots = roster.map(({info}) => {
    const marks = livery(info, category);
    if (!marks) return 0;
    const paint = info.teamColor || "#888888";
    const key = JSON.stringify([paint, ...marks]);
    if (!teams.has(key)) teams.set(key, { marks, paint, slot: teams.size+1 });
    return teams.get(key).slot;
  });
  if (!teams.size) return { slots };
  const columns = Math.ceil(Math.sqrt(teams.size)), rows = Math.ceil(teams.size/columns);
  const canvas = document.createElement("canvas");
  canvas.width = columns*W;
  canvas.height = rows*H;
  const ctx = canvas.getContext("2d");
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const jobs = new Map();
  for (const { marks, paint, slot } of teams.values()) {
    const x = (slot-1)%columns*W, y = Math.floor((slot-1)/columns)*H;
    const { r, g, b } = new THREE.Color(paint).convertLinearToSRGB();
    const dark = .21*r + .72*g + .07*b < .59;
    const art = [];
    let mainWidth = places[0].width;
    // Un logo principal cuadrado puede ser más estrecho que el secundario
    // apaisado. Recalcular el límite inferior aunque carguen en otro orden.
    function draw(i) {
      if (!marks[i]) return;
      if (i===0) {
        mainWidth = imprint(ctx,x,y,places[0],marks[0].name,dark,art[0]);
        return;
      }
      const width = Math.min(places[1].width, mainWidth*.79);
      imprint(ctx,x,y,{ ...places[1], width },marks[1].name,dark,art[1]);
    }
    marks.forEach((mark, i) => {
      if (!mark) return;
      draw(i); // Usar el nombre hasta que esté disponible la imagen.
      const { url } = mark;
      if (!url) return;
      if (!jobs.has(url)) jobs.set(url, []);
      jobs.get(url).push((logo, crop) => {
        art[i] = { logo, crop };
        draw(i);
        if (i===0) draw(1);
      });
    });
  }
  const measure = jobs.size ? logoProbe() : null;
  const pending = new Set();
  for (const [url, draws] of jobs) {
    const logo = new Image();
    pending.add(logo);
    logo.onerror = () => pending.delete(logo);
    logo.onload = () => {
      pending.delete(logo);
      const crop = measure(logo);
      if (!crop) return;
      for (const draw of draws) draw(logo, crop);
      map.needsUpdate = true;
    };
    logo.src = url;
  }
  map.addEventListener("dispose", () => {
    for (const logo of pending) logo.onload = logo.onerror = null;
    pending.clear();
  });
  return { map, slots, grid: new THREE.Vector2(columns, rows) };
}
