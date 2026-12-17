import { CAMERA_TRANSITION_MS, cameraEase, pitLaneAtScale, placeRider, riderAngle, trackLayout, trackZoom } from "../../utils/trackModel.js";
import { ease } from "./incidents.js";

const RAD = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// Proyectar los extremos en los ejes de la cámara permite encajar el circuito
// en el rectángulo libre, también cuando el muro de boxes ocupa el lado derecho.
export function overview(model, layout, height, pit) {
  const { freeW, freeH } = layout;
  const scale = model.metersPerUnit;
  const pitch = (freeH > freeW ? 61 : 49) * RAD;
  const fov = 32;
  const focal = height / (2 * Math.tan(fov * RAD / 2));
  const points = model.pts.concat(pit?.points || []);
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const [x, z] of points) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  }
  const x = (minX + maxX) * scale / 2, z = (minZ + maxZ) * scale / 2;
  // El norte del mapa (−Z) queda arriba incluso al abrir el muro de boxes.
  const yaw = -90 * RAD;
  const edgeM = layout.bigScreen ? 10 : 7;
  const marginPx = layout.bigScreen ? 17 : 8;
  const dx = Math.cos(yaw), dz = Math.sin(yaw);
  let distance = 1;
  for (const [u, v] of points) {
    const a = u * scale - x, b = v * scale - z;
    const ahead = dx * a + dz * b;
    const across = Math.abs(dx * b - dz * a);
    const fit = Math.max(
      (across + edgeM) / (freeW / 2 - marginPx),
      (Math.abs(ahead * Math.sin(pitch)) + edgeM) / (freeH / 2 - marginPx),
    );
    distance = Math.max(distance, fit * focal - ahead * Math.cos(pitch));
  }
  return { x, z, y: 0, yaw, pitch, distance, fov, zoom: 1 };
}

export function setView(camera, pose, size, layout) {
  const { x, z, y, yaw, pitch, distance, fov } = pose;
  const { ins, freeW, freeH } = layout;
  const arm = distance * Math.cos(pitch);
  camera.position.set(x - Math.cos(yaw) * arm, y + Math.sin(pitch) * distance, z - Math.sin(yaw) * arm);
  camera.lookAt(x, y, z);
  camera.fov = fov;
  camera.near = Math.max(0.1, distance / 25);
  camera.far = distance + 5000;
  camera.setViewOffset(size.w, size.h, (size.w - freeW) / 2 - ins.left, (size.h - freeH) / 2 - ins.top, size.w, size.h);
  camera.updateMatrixWorld();
}

// La cámara cambia de plano, pero las posiciones que se dibujan jamás se interpolan.
export function createDirector(model, track, camera, updatePit) {
  let layout, general, pit, lastScale, pose, transition, previousId = null, key;
  return (props, size, now, event) => {
    const { rows, focusId, insets, fill } = props;
    const nextKey = [size.w, size.h, fill, insets?.left, insets?.top, insets?.right, insets?.bottom].join("/");
    if (key !== nextKey) {
      key = nextKey;
      layout = trackLayout(track, size, fill, insets);
      const fullPit = pitLaneAtScale(model, layout.u0);
      general = overview(model, layout, size.h, fullPit);
      pit = fullPit;
      lastScale = layout.u0;
      updatePit(pit);
    }
    const focus = focusId != null ? rows.find(r => r.id === focusId) : null;
    const id = focus?.id ?? null;
    if (id !== previousId && pose) transition = { start: now, from: pose };
    previousId = id;
    const k = transition ? Math.min(1, (now - transition.start) / CAMERA_TRANSITION_MS) : 1;
    const t = cameraEase(k);
    const zoom = lerp(transition?.from.zoom ?? 1, trackZoom(focus, layout.bigScreen), t);
    const ut = layout.u0 / Math.sqrt(zoom);
    if (ut !== lastScale) {
      pit = pitLaneAtScale(model, ut);
      updatePit(pit);
      lastScale = ut;
    }
    let target = general;
    if (focus) {
      const row = placeRider(model, focus, pit);
      const yaw = event ? event.site.viewYaw : riderAngle(model, row, true) * RAD;
      const scale = model.metersPerUnit;
      const aspect = Math.min(layout.freeW, layout.freeH) / size.h;
      target = {
        x: row.x * scale + 2.8 * Math.cos(yaw), z: row.y * scale + 2.8 * Math.sin(yaw), y: 0.55,
        yaw, pitch: 23 * RAD, distance: Math.max(10, 5.2 / aspect), fov: 51, zoom,
      };
      if (event) {
        // El encuadre abre espacio entre piloto y moto sin seguir el giro
        // del chasis. El resto de cámaras conserva su trayectoria normal.
        const { site, age, bike, body } = event;
        const u = ease(age / .65);
        target.x = lerp(bike.x + 2.8 * Math.cos(yaw), (bike.x + body.x) / 2, u);
        target.z = lerp(bike.z + 2.8 * Math.sin(yaw), (bike.z + body.z) / 2, u);
        target.yaw = yaw + turn(yaw, site.failure ? bike.yaw : site.yaw) * u;
        if (!site.failure) {
          const arc = ease(age / 2.1);
          target.yaw += site.sign * (.86 * u - .44 * arc);
          target.y = lerp(.55, .38, u) + (site.high ? .69 * Math.sin(Math.PI * ease(age / 1.46)) : 0);
          target.pitch = (23 + 4 * arc - 6 * (u - arc)) * RAD;
          const crop = layout.freeW / size.h;
          const across = Math.abs((body.x - bike.x) * Math.sin(target.yaw) - (body.z - bike.z) * Math.cos(target.yaw));
          const fit = (3.45 + across) / (.80 * crop);
          target.distance = lerp(target.distance, Math.max(6.35 + .35 * arc, fit), u);
          target.fov = 51 - 6 * u;
        }
      }
    }
    if (transition && k < 1) {
      const { from } = transition;
      // Desenrollar el rumbo incluso si la moto atraviesa ±180° durante la transición.
      const last = transition.yaw ?? from.yaw;
      transition.yaw = last + turn(last, target.yaw);
      pose = {
        x: lerp(from.x, target.x, t), y: lerp(from.y, target.y, t), z: lerp(from.z, target.z, t),
        yaw: lerp(from.yaw, transition.yaw, t), pitch: lerp(from.pitch, target.pitch, t),
        distance: lerp(from.distance, target.distance, t), fov: lerp(from.fov, target.fov, t), zoom,
      };
    } else {
      transition = null;
      pose = target;
    }
    setView(camera, pose, size, layout);
    return { pit, layout, pose };
  };
}
