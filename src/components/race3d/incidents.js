import { pointAt, riderAngle } from "../../utils/trackModel.js";

const clamp = x => Math.max(0, Math.min(1, x));
export const ease = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
const mix = (a, b, t) => a + (b - a) * t;
const RAD = Math.PI / 180;

// El límite de la grava y el muro se calcula igual para la malla y para las salidas.
export function vergeAt(model, i, sign) {
  if (model.verge) return model.verge(i, sign);
  const { n, signedCurvature: k } = model;
  const outside = sign * (k[i] + k[(i + 1) % n]) < 0 && sign * (k[i] + k[(i + n - 1) % n]) < 0;
  const runOff = outside ? Math.min(17, Math.max(0, Math.abs(k[i]) - .002) * 1500) : 0;
  return { runOff, offset: sign * (17 + runOff) };
}

function segment(x, z, a, b) {
  const u = b.x - a.x, v = b.z - a.z;
  const k = clamp(((x - a.x) * u + (z - a.z) * v) / (u * u + v * v || 1));
  return { d: Math.hypot(x - a.x - k * u, z - a.z - k * v), k };
}

// Solo se muestrea al iniciar el incidente. La distancia al segmento, en lugar
// de la distancia a sus vértices, también cubre los tramos largos de barrera.
function surroundings(model, start, sign) {
  const { n, pts, normals, metersPerUnit: scale } = model;
  const points = [];
  const span = Math.ceil(155 * n / model.lengthM);
  for (let j = -span; j <= span; j++) {
    const i = (start + j + n) % n;
    const x = pts[i][0] * scale, z = pts[i][1] * scale;
    const { runOff, offset } = vergeAt(model, i, -sign);
    points.push({ x, z, runOff, wall: { x: x + normals[i][0] * offset, z: z + normals[i][1] * offset } });
  }
  return (x, z) => {
    let edge = Infinity, gravel = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      if (segment(x, z, a.wall, b.wall).d < 1.65) return "wall";
      const { d, k } = segment(x, z, a, b);
      if (d < edge) {
        edge = d;
        gravel = mix(a.runOff, b.runOff, k);
      }
    }
    return edge <= 9.9 ? "paved" : edge < 10 + gravel ? "gravel" : "grass";
  };
}

function slidePath(site, surface, rider) {
  const { x, z, yaw, sign, water, speed, high } = site;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const samples = [];
  const step = .45;
  // La inercia conserva la tangente de entrada. Al perder el tren delantero
  // el piloto cae por dentro. Al recuperar agarre sale por el lado contrario.
  const separation = (rider ? 1.47 : -.66) * (high ? -1 : 1);
  let speed2 = speed ** 2;
  for (let d = 0; d < 115; d += step) {
    const released = ease((d - (high ? 5.85 : 2.91)) / (high ? 13 : 14));
    const side = sign * (separation * released - site.drift * d * ease(d / 19));
    const u = x + d * cos - side * sin, v = z + d * sin + side * cos;
    const ground = surface(u, v);
    // En una chicane la escapatoria puede cerrarse antes del muro.
    if (ground === "wall" || (ground === "paved" && samples.length && samples.at(-1).ground !== "paved")) break;
    samples.push({ x: u, z: v, ground });
    const decel = ground === "gravel" ? 16.8 : ground === "grass" ? 10.4 : 8.6 - 3.4 * water;
    speed2 -= 2 * step * decel * (rider ? 1.08 : .96);
    if (speed2 <= 0) break;
  }
  return { samples, step, length: Math.max(0, (samples.length - 1) * step) };
}

export function prepareIncident(model, row, water) {
  const { crash } = row;
  const origin = crash.origin;
  const first = { ...origin, status: "running" };
  const i = Math.round(crash.frac * model.n) % model.n;
  const yaw = riderAngle(model, first) * RAD;
  const sign = Math.sign(model.signedCurvature[i] || model.signedCurvature[(i + 2) % model.n]) || 1;
  const failure = crash.cause === "mechanical" || crash.cause === "electrical";
  const high = !failure && crash.seed < .27 - .13 * water;
  const speed = model.speeds[i] * .92;
  const linked = model.signedCurvature[(i + 3) % model.n] * sign < 0;
  const site = {
    drift: linked ? .21 : .12,
    x: origin.x * model.metersPerUnit, z: origin.y * model.metersPerUnit,
    yaw, viewYaw: riderAngle(model, first, true) * RAD, speed, water, sign, high, failure,
    fraction: origin.trackProgress, lateral: origin.lateralM, seed: crash.seed,
    spin: -row.progress * model.lengthM / .33,
  };
  if (failure) return site;
  const surface = surroundings(model, i, sign);
  const bike = slidePath(site, surface, false);
  const body = slidePath(site, surface, true);
  // Limitar las dos trayectorias antes del muro, con un margen para el
  // basculante y las extremidades. En la grava el alcance disminuye.
  const limit = Math.min(bike.length, body.length) * (.965 + .035 * water);
  const split = Math.min(3.55, .094 * limit);
  bike.length = Math.min(bike.length, limit + 1) - (high ? split : 0);
  body.length = Math.min(body.length, limit + 1) - (high ? 0 : split);
  site.bikePath = bike;
  site.bodyPath = body;
  site.duration = Math.max(1.95, 2 * limit / speed);
  return site;
}

export function slideAt(site, path, age) {
  const p = clamp(age / site.duration);
  const travel = p * (2 - p);
  const distance = path.length * travel;
  const at = distance / path.step;
  const i = Math.floor(at);
  const a = path.samples[i] || path.samples.at(-1), b = path.samples[i + 1] || a;
  // El lecho de grava está cinco centímetros por debajo de la cinta.
  const floor = mix(a.ground === "paved" ? 0 : -.05, b.ground === "paved" ? 0 : -.05, at - i);
  return { x: mix(a.x, b.x, at - i), z: mix(a.z, b.z, at - i), floor, ground: a.ground, distance, travel };
}

export function incidentAt(model, site, age, tilt) {
  const { sign, high, yaw, seed } = site;
  if (site.failure) {
    const p = clamp(age / 2.8);
    const distance = 1.4 * site.speed * p * (2 - p);
    const trackProgress = site.fraction + distance / model.lengthM;
    const [x, z] = pointAt(model, trackProgress, mix(site.lateral, -sign * 8.55, ease(p * 1.6)));
    const heading = riderAngle(model, { trackProgress }) * RAD - sign * Math.sin(Math.PI * ease(p * 1.6)) * .2;
    const bike = { x: x * model.metersPerUnit, z: z * model.metersPerUnit, yaw: heading,
      roll: tilt * (1 - ease(age / .55)), spin: site.spin - distance / .33 };
    return { site, age, bike, body: bike };
  }
  const bike = slideAt(site, site.bikePath, age);
  const body = slideAt(site, site.bodyPath, age);
  const release = high ? .22 : .105;
  const t = Math.max(0, age - release);
  const split = ease(t / .72);
  // El piloto conserva los apoyos hasta perder el equilibrio. La separación
  // longitudinal crece después de soltar la moto, nunca antes del latigazo.
  body.x = mix(bike.x, body.x, split);
  body.z = mix(bike.z, body.z, split);
  const fall = high ? ease((age - .25) / .42) : ease(age / .46);
  const skid = Math.min(1, age / .55);
  const snap = high ? sign * (.25 * ease(age / .15) - (Math.abs(tilt) + .61) * ease((age - .12) / .21)) : 0;
  bike.roll = mix(tilt + snap, (high ? -1 : 1) * sign * 1.48, fall);
  bike.yaw = yaw + sign * (high ? -.42 : .29) * ease(age / .32)
    + sign * (high ? -1 : 1) * (1.1 + 1.25 * seed) * ease((age - .28) / site.duration);
  bike.spin = site.spin - (.55 * site.speed / .33) * skid * (1 - .5 * skid);
  body.open = ease(t / (high ? .57 : .69));
  body.roll = mix(bike.roll, sign * (high ? -1 : 1) * (1.4 + 1.68 * ease((t - .36) / .71)), ease(t / .49));
  body.pitch = -.32 * ease(t / .74) + (high ? .38 : -.16) * Math.sin(Math.PI * ease(t / .81));
  body.yaw = mix(bike.yaw, yaw + sign * (high ? .77 : -.94) * ease(t / 1.42), ease(t / .46));
  body.flight = high ? 4.65 * t - 4.905 * t * t : -4.905 * t * t;
  const tuck = ease((t - (high ? 1.01 : .81)) / .89);
  const roll = high ? -sign : sign;
  body.roll += roll * ((high ? 1.36 : -1.42) * tuck + .19 * Math.sin(9 * t) * (1 - tuck) * body.open);
  body.tuck = tuck;
  body.pitch += .23 * tuck;
  body.yaw -= roll * (.33 + seed * .49) * tuck;
  const drag = ease((age - .68 * site.duration) / (.32 * site.duration));
  body.roll += roll * .09 * drag;
  body.yaw += roll * .42 * drag;
  bike.yaw -= sign * (high ? -1 : 1) * .32 * drag;
  if (model.ground) {
    for (const part of [bike, body]) {
      part.elevation = model.ground(part.x, part.z);
      part.floor += part.elevation;
    }
  }
  body.time = t;
  return { site, age, tilt, bike, body };
}
