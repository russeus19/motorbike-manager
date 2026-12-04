/**
 * Colores de equipo legibles. El color oficial de cada escudería se usa
 * tal cual para rellenos, franjas y bordes; para TEXTO sobre el fondo
 * oscuro del juego se aclara lo justo hasta tener contraste suficiente
 * (rojo Ducati, morado Aprilia o azul Yamaha se leían mal), y el texto
 * que va ENCIMA del color sale blanco o casi negro según convenga.
 */
const BG = "#12151A";

function hexToRgb(hex) {
  const h = (hex || "#888888").replace("#", "");
  const n = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
}

function rgbToHex([r, g, b]) {
  return `#${[r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;
}

function luminance(rgb) {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a, b) {
  const la = luminance(hexToRgb(a));
  const lb = luminance(hexToRgb(b));
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}

function hslToRgb([h, s, l]) {
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}

/** El color del equipo, aclarado lo mínimo para leerse sobre el fondo
 * (sube la luminosidad conservando el tono y la saturación). */
export function readableAccent(hex, bg = BG, min = 4.6) {
  const [h, s, l0] = rgbToHsl(hexToRgb(hex));
  let l = l0;
  let out = rgbToHex(hslToRgb([h, s, l]));
  for (let i = 0; i < 20 && contrastRatio(out, bg) < min; i++) {
    l = Math.min(0.92, l + 0.03);
    out = rgbToHex(hslToRgb([h, s, l]));
  }
  return out;
}

/** Texto que va encima de un relleno del color del equipo. */
export function onAccent(hex) {
  return contrastRatio(hex, "#FFFFFF") >= contrastRatio(hex, BG) ? "#FFFFFF" : BG;
}

/** Los tres tonos que usa la interfaz para un equipo. */
export function teamPalette(hex) {
  const fill = hex || "#E3A427";
  return { fill, text: readableAccent(fill), on: onAccent(fill) };
}
