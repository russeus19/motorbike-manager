import * as THREE from "three";

// Las secciones están en metros. X apunta a la marcha, Y hacia arriba y Z a la derecha.
// Se construyen dos mallas indexadas por parrilla, sin objetos intermedios por pieza.
const TAU = 2 * Math.PI;
const power = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), e);

export function bodywork(detail) {
  const pos = [], colors = [], uv = [], surface = [], rig = [], indices = [];
  const color = new THREE.Color();
  // Acabado = [color base, brillo, tinte de equipo (1) o del casco (2)].
  // Los valores negativos atenúan la tinta en el interior de las salidas.
  // El aparejo desplaza el peso sobre la moto, respetando los puntos de apoyo.
  let wheel = 0, shift = 0, knee = 0;
  function pose(lateral = 0, inside = 0, axle = 0) {
    shift = lateral;
    knee = inside;
    wheel = axle;
  }
  function skin(rows, finish, { closed = true, reverse = false, uvAt = null, printAt = null, fan = false, caps = false, omit = null } = {}) {
    const start = pos.length / 3;
    const cols = rows[0].length;
    const [hex, gloss = 0.25, tint = 0] = finish;
    color.setHex(hex);
    for (let j = 0; j < rows.length; j++) {
      const row = rows[j];
      for (let i = 0; i < cols; i++) {
        const [x, y, z, shade = 1] = row[i];
        pos.push(x, y, z);
        colors.push(color.r * shade, color.g * shade, color.b * shade);
        // Reservar los dos componentes libres del acabado para la impresión.
        // Las coordenadas se calculan en reposo y viajan con cada vértice.
        const ink = detail && printAt ? printAt(i/(cols-1), j/(rows.length-1), x, y, z) : null;
        surface.push(gloss, tint, ink?.[0] ?? -1, ink?.[1] ?? -1);
        rig.push(typeof shift === "function" ? shift(x, y, z) : shift,
          typeof knee === "function" ? knee(x, y, z) : knee, wheel);
        // El lateral combina dos proyecciones independientes. Reservar la
        // segunda pareja UV para la quilla sin añadir atributos de WebGL.
        if (ink?.length === 4) uv.push(12 + ink[2], ink[3]);
        else if (uvAt) uv.push(...uvAt(i / (cols - 1), j / (rows.length - 1), x, y, z));
        else uv.push(-1, -1);
        if (!j || (!closed && i === cols - 1) || omit?.(i, j - 1)) continue;
        const a = start + (j - 1) * cols + i;
        const b = i === cols - 1 ? a - i : a + 1;
        if (reverse) indices.push(a, a + cols, b);
        else indices.push(a, b, a + cols);
        if (fan && j === rows.length - 1) continue;
        if (reverse) indices.push(b, a + cols, b + cols);
        else indices.push(b, b + cols, a + cols);
      }
    }
    // Cerrar los cortes transversales sin redondear las normales de la pieza.
    if (caps) {
      for (const end of [0, rows.length - 1]) {
        const base = start + end * cols;
        if (rows[end][0].slice(0, 3).every((v, k) => v === rows[end][1][k])) continue;
        const cap = pos.length / 3;
        for (let i = base; i < base + cols; i++) {
          pos.push(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]);
          colors.push(colors[3 * i], colors[3 * i + 1], colors[3 * i + 2]);
          rig.push(rig[3 * i], rig[3 * i + 1], rig[3 * i + 2]);
          surface.push(gloss, tint, -1, -1);
          uv.push(-1, -1);
        }
        for (let i = 1; i < cols - 1; i++) {
          if (end === 0) indices.push(cap, cap + i + 1, cap + i);
          else indices.push(cap, cap + i, cap + i + 1);
        }
      }
    }
  }

  // Perfil longitudinal [x, y, radio vertical, semiancho, z, luz].
  // Con "bend" la sección gira con la tangente local (mangas, botas y tubos).
  function loft(profile, finish, sides = 12, exponent = 1, bend = false, caps = true, uvAt = null, printAt = null) {
    const n = detail ? sides : 6;
    const rows = profile.map(([x, y, h, w, z = 0, shade], j) => {
      const prev = profile[Math.max(0, j - 1)], next = profile[Math.min(profile.length - 1, j + 1)];
      const a = bend ? Math.atan2(next[1] - prev[1], next[0] - prev[0]) : 0;
      const b = bend ? Math.atan2((next[4] || 0) - (prev[4] || 0), Math.hypot(next[0] - prev[0], next[1] - prev[1])) : 0;
      const ax = Math.sin(a), ay = Math.cos(a), az = Math.sin(b), bz = Math.cos(b);
      return Array.from({ length: n }, (_, i) => {
        const u = power(Math.cos(i * TAU / n), exponent) * h;
        const v = power(Math.sin(i * TAU / n), exponent) * w;
        return [x - ax * u - ay * az * v, y + ay * u - ax * az * v, z + bz * v, shade];
      });
    });
    skin(rows, finish, { caps: caps && detail, uvAt: detail ? uvAt : null, printAt });
  }
  function rod(a, b, r, finish, end = r, sides = 8) {
    const section = ([x, y, z], radius) => [x, y, radius, radius, z];
    loft([section(a, r), section(b, end)], finish, sides, 1, true);
  }
  // Revolución sobre el eje de una rueda. Los perfiles cerrados incluyen el retorno.
  function lathe(x, y, profile, finish, n = 32) {
    const steps = detail ? n : 12;
    skin(profile.map(([r, z, shade]) => Array.from({ length: steps }, (_, i) =>
      [x + r * Math.cos(i * TAU / steps), y + r * Math.sin(i * TAU / steps), z, shade])), finish);
  }
  function build() {
    const g = new THREE.BufferGeometry();
    for (const [name, data, size] of [
      ["position", pos, 3], ["color", colors, 3], ["uv", uv, 2],
      ["finish", surface, 4], ["rig", rig, 3],
    ]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    g.setIndex(indices);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
  return { detail, pose, skin, loft, rod, lathe, build, get vertexCount() { return pos.length / 3; } };
}

export const paint = [0xffffff, 0.62, 1];
export const carbon = [0x1a202b, 0.36];
export const graphite = [0x343b47, 0.45];
export const silver = [0xbfcbd0, 0.92];
export const white = [0xf8f8f4, 0.38];
export const black = [0x090d14, 0.08];
export const trim = [0xffffff, 0.55, 2];
