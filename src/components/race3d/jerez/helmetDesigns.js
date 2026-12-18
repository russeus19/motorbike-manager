// Diseños de casco propios, inspirados en los colores y el estilo de cada
// piloto. Sin logos ni dibujos copiados: cada estilo se genera desde cero.
// Colores: [base, principal, secundario, acento].
const W = "#f4f5f7", K = "#141416";

const designs = {
  // MotoGP
  "Ai Ogura": ["sweep", "#1f5fb8", "#e3262e", W, "#0b1a3a"],
  "Brad Binder": ["patchwork", "#12203f", "#f07a14", W, "#34b04a"],
  "Diogo Moreira": ["sweep", "#f2d21c", "#0e1b48", "#2f8fd8", "#e8322a"],
  "Enea Bastianini": ["camo", W, K, "#ee5aa0", "#e8322a"],
  "Fabio Di Giannantonio": ["gradient", "#f0e81e", "#e8401c", K, W],
  "Fabio Quartararo": ["tribal", "#ee5a1e", K, W, "#b83a1c"],
  "Fermín Aldeguer": ["shards", "#e6f020", "#e8285a", "#1e2a8c", W],
  "Francesco Bagnaia": ["camo", W, "#e2352c", K, "#9a1c1c"],
  "Franco Morbidelli": ["blobs", "#1b1b1b", "#38b038", "#f0d020", "#e05aa0"],
  "Jack Miller": ["flames", "#2b2470", "#e0359a", W, "#3fb6e8"],
  "Joan Mir": ["shards", "#f2e020", K, W, "#f08a1c"],
  "Johann Zarco": ["patchwork", "#2a2458", W, "#e8322a", "#f2c21c"],
  "Jorge Martín": ["circuit", "#121214", "#7a3cc8", W, "#e8322a"],
  "Luca Marini": ["patchwork", "#e0621e", "#a3221e", "#1c2350", W],
  "Marc Márquez": ["fracture", "#ef2a12", "#8a0b06", K, W],
  "Marco Bezzecchi": ["arcs", W, "#d22a2a", K, "#2aa84a"],
  "Maverick Viñales": ["arcs", "#1a2450", "#e5302b", W, "#f2a51c"],
  "Pedro Acosta": ["sweep", K, W, "#2546b8", "#e8322a"],
  "Raúl Fernández": ["camo", "#2f8fd8", "#0e1d3a", W, "#f07a1c"],
  "Toprak Razgatlıoğlu": ["patchwork", W, "#1a4cad", "#d01a1e", K],
  "Álex Márquez": ["sweep", "#1468c8", W, "#e5302b", "#f2c21c"],
  "Álex Rins": ["shards", "#f0f2f4", "#2356b8", "#7ab0e0", K],
  // Moto2
  "Adrián Huertas": ["shards", "#2fa8d8", K, W, "#e8322a"],
  "Alberto Ferrández": ["shards", "#123a8c", "#c8ec1c", W, "#e8322a"],
  "Alonso López": ["sweep", "#e5303a", K, W, "#d8e81c"],
  "Arón Canet": ["tribal", "#e8641c", K, "#c8a868", W],
  "Ayumu Sasaki": ["sweep", K, "#f2b81c", "#e8322a", "#6ab0e0"],
  "Barry Baltus": ["patchwork", "#3ad03a", W, K, "#e8322a"],
  "Celestino Vietti": ["flames", "#1a5a72", "#4ad8c0", "#d8f020", "#0a2232"],
  "Collin Veijer": ["patchwork", "#1c3c8c", "#f07a1c", W, "#e8322a"],
  "Daniel Holgado": ["shards", "#12305c", "#e83a6a", "#42c0e8", W],
  "Daniel Muñoz": ["tribal", "#d8621c", K, "#8a3a1c", W],
  "David Alonso": ["sweep", "#14244c", "#e8286a", "#2a8ad8", W],
  "Deniz Öncü": ["patchwork", "#e8641c", "#1c2350", W, "#e8322a"],
  "Filip Salač": ["arcs", "#f0f0f0", "#1c2a8c", "#e8322a", "#f2d21c"],
  "Iván Ortolá": ["camo", "#f08a1c", "#2a3a62", K, W],
  "Izan Guevara": ["shards", "#1c6ad8", "#e81c78", "#42c8e8", W],
  "Joe Roberts": ["circuit", "#1a1a1a", "#e83a4a", W, "#6a6a6a"],
  "Jorge Navarro": ["shards", "#3cc8b8", K, W, "#2a7a74"],
  "José Antonio Rueda": ["bolts", "#1a1a2a", "#5a3ac8", W, "#e8322a"],
  "Luca Lunetta": ["gradient", "#e8e830", "#c8a060", K, W],
  "Manuel González": ["dots", K, "#e8501c", W, "#8a2a1c"],
  "Mario Suryo Aji": ["tribal", "#c8302a", K, "#c8a050", "#e8643a"],
  "Senna Agius": ["sweep", "#f0f0f0", "#2a2a70", "#e8286a", K],
  "Sergio García": ["camo", "#5a78b8", W, "#e8322a", K],
  "Taiyo Furusato": ["flames", "#14244c", "#f0c81c", "#e8322a", W],
  "Tony Arbolino": ["camo", "#f0f0f0", K, "#e81c8c", "#8a2a6a"],
  "Zonta van den Goorbergh": ["sweep", K, "#f07a1c", W, "#e83a6a"],
  "Álex Escrig": ["shards", "#5ac8c0", K, "#e8322a", W],
  "Ángel Piqueras": ["camo", "#e8401c", "#a82a1c", W, K],
  // Moto3
  "Adrián Cruces": ["sweep", "#e8641c", "#2a3aa8", K, W],
  "Adrián Fernández": ["arcs", "#42b0b8", W, "#e8322a", "#f2c21c"],
  "Brian Uriarte": ["patchwork", "#e87a5a", "#3a2a4c", "#f2b81c", W],
  "Casey O'Gorman": ["camo", "#f0f0f0", "#4ac83a", "#f08a3a", K],
  "Cormac Buchanan": ["stars", "#1a1a1a", "#e8e8e0", "#c81c1c", "#6a6a6a"],
  "David Almansa": ["sweep", "#f0f0f0", "#d22222", K, "#8a8a8a"],
  "David Muñoz": ["shards", "#e8f020", K, W, "#d22222"],
  "Eddie O'Shea": ["patchwork", "#1a7ad8", "#d82222", W, "#12244c"],
  "Guido Pini": ["arcs", "#42b0b8", W, "#4ad83a", "#f2a51c"],
  "Hakim Danish": ["shards", "#c81c1c", "#12286a", W, K],
  "Jesús Ríos": ["patchwork", "#12348a", "#8a948e", "#c81c1c", "#e8e030"],
  "Joel Esteban": ["shards", "#f0f0f0", "#e8401c", K, "#a82a1c"],
  "Joel Kelso": ["patchwork", "#e8501c", "#1a4c9a", W, "#d22a2a"],
  "Leo Rammerstorfer": ["camo", "#c81c1c", W, K, "#7a0a1a"],
  "Marco Morelli": ["arcs", "#f0f0f0", "#3a8ad8", "#8a8a8a", "#c81c1c"],
  "Matteo Bertelle": ["bolts", "#e8401c", "#f2e020", "#6a3ac8", K],
  "Máximo Quiles": ["sweep", "#2a50a8", "#e83040", W, "#f2c21c"],
  "Nicola Fabio Carraro": ["shards", "#3a3a3a", "#5ac8c0", K, "#9a9a9a"],
  "Rico Salmela": ["camo", "#3a5078", W, "#1a5aa8", "#f07a1c"],
  "Ruche Moodley": ["sweep", W, "#1a8a3a", "#e8401c", "#2a3ab8"],
  "Ryusei Yamanaka": ["tribal", "#d82418", "#8a1010", K, W],
  "Scott Ogden": ["camo", "#f0f0f0", "#e81c78", "#1c2a6a", "#b8608a"],
  "Valentín Perrone": ["patchwork", "#2a90c0", "#f08a2a", "#12244c", W],
  "Veda Pratama": ["patchwork", "#d82a3a", "#24324a", W, "#f2a51c"],
  "Zen Mitani": ["tribal", "#0a8a8a", K, "#e8e080", "#e81c78"],
  "Álvaro Carpe": ["sweep", "#1a2a4a", "#e8287a", W, "#f2c21c"],
};

const key = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/ı/g, "i").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const table = new Map(Object.entries(designs).map(([name, [style, ...colors]]) => [key(name), { name, style, colors }]));
// Nombres que el juego escribe distinto.
table.set("mario aji", table.get(key("Mario Suryo Aji")));
table.set("nicola carraro", table.get(key("Nicola Fabio Carraro")));

export const helmetDesign = (info) => table.get(key(info?.name)) || null;

// Azar repetible por piloto: el mismo diseño en cada carrera.
function random(name) {
  let seed = [...name].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0, 2166136261);
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

// Lienzo de diseño: 256 de la nuca (x=0) a la barbilla (x=256) y 232 de la
// coronilla (y=0) al cuello (y=232), visto de lado.
function ribbon(c, color, pts, w0, w1, steps = 24) {
  const [p0, p1, p2] = pts, left = [], right = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, u = 1 - t;
    const x = u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0];
    const y = u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1];
    const dx = 2 * u * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
    const dy = 2 * u * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
    const len = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * t) / 2;
    left.push([x - dy / len * w, y + dx / len * w]);
    right.push([x + dy / len * w, y - dx / len * w]);
  }
  c.fillStyle = color;
  c.beginPath();
  [...left, ...right.reverse()].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
}
function poly(c, color, pts) {
  c.fillStyle = color;
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
}
function star(c, color, x, y, r, turn = 0) {
  poly(c, color, Array.from({ length: 10 }, (_, i) => {
    const a = turn + i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? r * .45 : r;
    return [x + Math.cos(a) * d, y + Math.sin(a) * d];
  }));
}

const styles = {
  // Barridos en curva de la nuca a la frente.
  sweep(c, [, a, b, k], r) {
    const lift = r() * 30;
    ribbon(c, a, [[-20, 210 - lift], [90, 120], [280, 40 + lift]], 70, 16);
    ribbon(c, k, [[-20, 175 - lift], [100, 95], [280, 20 + lift]], 10, 4);
    ribbon(c, b, [[-20, 120], [110, 70 - lift / 2], [280, 5]], 26, 6);
    ribbon(c, k, [[30, 30], [140, 20], [280, -10]], 18, 4);
  },
  // Arcos concéntricos desde la coronilla trasera.
  arcs(c, [, a, b, k], r) {
    const cx = 10 + r() * 30, cy = -40;
    for (const [rad, w, col] of [[120, 22, a], [140, 6, b], [168, 16, a], [186, 5, k], [215, 12, b]]) {
      c.strokeStyle = col; c.lineWidth = w;
      c.beginPath(); c.arc(cx, cy, rad, 0, Math.PI); c.stroke();
    }
  },
  // Esquirlas afiladas que apuntan hacia delante.
  shards(c, [, a, b, k], r) {
    for (let i = 0; i < 26; i++) {
      const x = r() * 290 - 20, y = r() * 240, l = 30 + r() * 70, h = 8 + r() * 26, s = r() * .9 - .45;
      poly(c, [a, a, b, k][i % 4], [[x, y], [x + l, y - l * s - h * .2], [x + l * .35, y + h]]);
    }
  },
  // Camuflaje pixelado en bloques.
  camo(c, [, a, b, k], r) {
    const cell = 6, cols = Math.ceil(256 / cell), rows = Math.ceil(232 / cell);
    const seeds = Array.from({ length: 46 }, () => [r() * cols, r() * rows, 1.6 + r() * 4, [a, a, b, k][Math.floor(r() * 4)]]);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      for (const [sx, sy, rad, col] of seeds) {
        const d = Math.hypot((x - sx) * 1.2, y - sy) + Math.sin(x * 1.7 + y * 2.3) * 1.1;
        if (d < rad) { c.fillStyle = col; c.fillRect(x * cell, y * cell, cell, cell); break; }
      }
    }
  },
  // Bloques poligonales de color.
  patchwork(c, [, a, b, k], r) {
    for (let i = 0; i < 18; i++) {
      const x = r() * 256, y = r() * 232, s = 22 + r() * 40, t = r() * Math.PI;
      poly(c, [a, b, k, a][i % 4], Array.from({ length: 4 }, (_, j) => {
        const ang = t + j * Math.PI / 2 + (r() - .5) * .6, d = s * (.6 + r() * .5);
        return [x + Math.cos(ang) * d, y + Math.sin(ang) * d];
      }));
    }
  },
  // Degradado de la coronilla al cuello con rayas de velocidad.
  gradient(c, [base, a, b, k], r) {
    const g = c.createLinearGradient(0, 0, 60, 232);
    g.addColorStop(0, base); g.addColorStop(.45, base); g.addColorStop(1, a);
    c.fillStyle = g; c.fillRect(0, 0, 256, 232);
    for (let i = 0; i < 7; i++) {
      const y = 30 + i * 26 + r() * 10;
      ribbon(c, i % 3 === 2 ? k : b, [[-10, y + 20], [120, y], [270, y - 30]], 3 + r() * 5, 1);
    }
  },
  // Llamas que nacen en la barbilla y se estiran hacia la nuca.
  flames(c, [, a, b, k], r) {
    for (const [col, scale] of [[a, 1], [b, .62]]) {
      for (let i = 0; i < 6; i++) {
        const y = 60 + i * 28 + r() * 12, l = (120 + r() * 110) * scale;
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(270, y - 22 * scale);
        c.quadraticCurveTo(220 - l * .4, y - 30 * scale, 256 - l, y - 8);
        c.quadraticCurveTo(225 - l * .3, y + 4, 270, y + 22 * scale);
        c.fill();
      }
    }
    ribbon(c, k, [[256, 205], [150, 190], [40, 210]], 8, 2);
  },
  // Formas tribales curvas y puntiagudas.
  tribal(c, [, a, b, k], r) {
    for (let i = 0; i < 5; i++) {
      const y = 20 + i * 44 + r() * 14, x = r() * 60;
      ribbon(c, a, [[x, y + 30], [x + 110, y - 25], [x + 230, y + 10 + r() * 20]], 28, 0);
      ribbon(c, i % 2 ? b : k, [[x + 30, y + 34], [x + 120, y + 4], [x + 200, y + 22]], 6, 0);
    }
  },
  // Rayos en zigzag.
  bolts(c, [, a, b, k], r) {
    for (let i = 0; i < 5; i++) {
      let x = -10, y = 20 + r() * 200;
      const pts = [[x, y]];
      while (x < 270) { x += 18 + r() * 26; y += (r() - .5) * 60; pts.push([x, y]); }
      c.strokeStyle = [a, a, b, k][i % 4]; c.lineWidth = i % 4 === 3 ? 3 : 7 + r() * 5;
      c.lineJoin = "miter"; c.beginPath();
      pts.forEach(([px, py], j) => (j ? c.lineTo(px, py) : c.moveTo(px, py)));
      c.stroke();
    }
  },
  // Trama de puntos que crece hacia la nuca.
  dots(c, [, a, b, k]) {
    for (let y = 6; y < 232; y += 11) for (let x = 6; x < 256; x += 11) {
      const rad = 5.2 * Math.max(0, 1 - x / 230) * (.7 + .3 * Math.sin(y * .05));
      if (rad < .6) continue;
      c.fillStyle = (x + y) % 3 === 0 ? b : a;
      c.beginPath(); c.arc(x + (y % 22 ? 5 : 0), y, rad, 0, Math.PI * 2); c.fill();
    }
    ribbon(c, k, [[100, 232], [180, 120], [280, 60]], 20, 4);
  },
  // Estrellas sobre fondo oscuro con una franja.
  stars(c, [, a, b, k], r) {
    ribbon(c, b, [[-20, 150], [120, 120], [280, 60]], 30, 10);
    for (let i = 0; i < 18; i++) star(c, i % 5 ? a : k, r() * 256, r() * 232, 5 + r() * 15, r());
  },
  // Pistas finas en ángulo recto, como un circuito impreso.
  circuit(c, [, a, b, k], r) {
    c.lineWidth = 3; c.lineCap = "square";
    for (let i = 0; i < 16; i++) {
      let x = r() * 256, y = r() * 232;
      c.strokeStyle = [a, a, b, k][i % 4];
      c.beginPath(); c.moveTo(x, y);
      for (let j = 0; j < 4; j++) {
        if (j % 2) y += (r() - .5) * 90; else x += (r() - .3) * 120;
        c.lineTo(x, y);
      }
      c.stroke();
      c.fillStyle = c.strokeStyle; c.beginPath(); c.arc(x, y, 4, 0, Math.PI * 2); c.fill();
    }
  },
  // Manchas redondeadas, alegres.
  blobs(c, [, a, b, k], r) {
    for (let i = 0; i < 24; i++) {
      const x = r() * 256, y = r() * 232, rad = 8 + r() * 26;
      c.fillStyle = [a, b, k, a][i % 4];
      c.beginPath();
      for (let j = 0; j <= 12; j++) {
        const t = j / 12 * Math.PI * 2, d = rad * (.75 + .25 * Math.sin(t * 3 + i));
        j ? c.lineTo(x + Math.cos(t) * d, y + Math.sin(t) * d) : c.moveTo(x + d, y);
      }
      c.fill();
    }
  },
  // Placas angulosas con el borde marcado, como una superficie agrietada.
  fracture(c, [, a, b, k], r) {
    c.lineWidth = 2; c.lineJoin = "miter";
    for (let i = 0; i < 18; i++) {
      const x = r() * 256, y = r() * 232, s = 16 + r() * 26, t = r() * Math.PI;
      const pts = Array.from({ length: 5 }, (_, j) => {
        const ang = t + j * Math.PI * 2 / 5 + (r() - .5) * .5, d = s * (.6 + r() * .5);
        return [x + Math.cos(ang) * d * 1.4, y + Math.sin(ang) * d];
      });
      poly(c, i % 4 ? a : b, pts);
      c.strokeStyle = b; c.stroke();
    }
    ribbon(c, k, [[-10, 70], [120, 40], [280, 20]], 9, 2);
  },
};

const luminance = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};

// Pinta el diseño en el lienzo del casco (256×232). Devuelve el color con
// el que destacar el dorsal.
export function paintHelmetDesign(c, design) {
  const [base, a] = design.colors;
  c.fillStyle = base;
  c.fillRect(0, 0, 256, 232);
  styles[design.style]?.(c, design.colors, random(design.name));
  return luminance(base) > 0.55 ? (luminance(a) < 0.5 ? a : "#141416") : "#f4f5f7";
}

export const helmetBase = (info) => helmetDesign(info)?.colors[0] ?? null;
