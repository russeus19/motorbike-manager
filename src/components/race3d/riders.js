import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { COLORS } from "../../data/colors.js";
import { placeRider, riderAngle } from "../../utils/trackModel.js";

const numberFiles = new Set(__RIDER_NUMBER_FILES__);

// Dos mallas instanciadas para toda la parrilla: pintura del equipo y piezas comunes.
// Eje X hacia delante, eje Y hacia arriba, ruedas de 66 cm de diámetro.
function bikeParts() {
  const painted = [], fixed = [];
  function part(geometry, x, y, z, tint, tilt = 0) {
    geometry.rotateZ(tilt).translate(x, y, z);
    if (tint == null) painted.push(geometry);
    else {
      const colors = new Float32Array(geometry.attributes.position.count * 3);
      const c = new THREE.Color(tint);
      for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
      geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      fixed.push(geometry);
    }
  }
  const ellipsoid = (x, y, z) => new THREE.SphereGeometry(1, 8, 6).scale(x, y, z);
  for (const x of [-0.71, 0.71]) {
    part(new THREE.CylinderGeometry(0.33, 0.33, 0.18, 12).rotateX(Math.PI / 2), x, 0.33, 0, 0x14171b);
    part(new THREE.CylinderGeometry(0.21, 0.21, 0.19, 10).rotateX(Math.PI / 2), x, 0.33, 0, 0x73808b);
  }
  part(new THREE.BoxGeometry(1.39, 0.12, 0.15), -0.02, 0.39, 0, 0x353c42);
  part(ellipsoid(0.58, 0.32, 0.29), 0.12, 0.57, 0);
  part(ellipsoid(0.33, 0.20, 0.32), 0.6, 0.83, 0);
  part(ellipsoid(0.25, 0.14, 0.21), 0.55, 0.95, 0, 0x233d50);
  part(new THREE.BoxGeometry(0.63, 0.12, 0.28), -0.59, 0.83, 0, null, -0.21);
  part(ellipsoid(0.38, 0.19, 0.21), -0.12, 1.02, 0, null, 0.38);
  part(ellipsoid(0.29, 0.11, 0.15), -0.16, 1.115, 0, 0x202533, 0.38);
  part(new THREE.BoxGeometry(0.22, 0.06, 0.3), -0.82, 0.91, 0, 0x1e222b, -0.2);
  part(new THREE.BoxGeometry(0.03, 0.04, 0.23), -0.93, 0.93, 0, 0xff483a);
  part(new THREE.CylinderGeometry(0.065, 0.08, 0.5, 8), -0.48, 0.46, 0.23, 0x93969d, 1.3);
  for (const side of [-1, 1]) {
    part(ellipsoid(0.25, 0.1, 0.09), -0.16, 0.67, side * 0.25, 0x1c222d, -0.68);
    part(ellipsoid(0.2, 0.08, 0.07), 0.18, 0.97, side * 0.25, null, -0.53);
  }
  part(ellipsoid(0.17, 0.16, 0.16), 0.26, 1.2, 0, 0xf6f5ee);
  part(ellipsoid(0.176, 0.057, 0.164), 0.26, 1.20, 0);
  part(ellipsoid(0.115, 0.073, 0.15), 0.35, 1.21, 0, 0x12202b);
  return [mergeGeometries(painted), mergeGeometries(fixed)];
}

function badge(rider) {
  const { info, id } = rider;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d");
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false, fog: false }));
  const image = new Image();
  function draw(art) {
    ctx.clearRect(0, 0, 96, 96);
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(4, 14, 88, 68, 18);
    else ctx.rect(4, 14, 88, 68);
    ctx.fillStyle = info.teamColor || "#888888";
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#FFFFFF";
    ctx.stroke();
    if (art) ctx.drawImage(art, 8, 8, 80, 80);
    else {
      ctx.font = "italic 900 48px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = "#10151B";
      ctx.strokeText(info.number ?? "", 48, 50, 76);
      ctx.fillText(info.number ?? "", 48, 50, 76);
    }
    map.needsUpdate = true;
  }
  draw(null);
  const key = info.photoId ?? id;
  const own = numberFiles.has(`${key}.webp`) ? key : null;
  const common = Number.isInteger(info.number) && info.number >= 0 && info.number <= 99
    ? `/assets/numbers/std/${info.number}.webp` : null;
  image.onload = () => draw(image);
  image.onerror = () => {
    image.onerror = null;
    if (own != null && common) image.src = common;
  };
  if (own != null) image.src = `/assets/numbers/${own}.webp`;
  else if (common) image.src = common;
  return { sprite, cancel() { image.onload = image.onerror = null; } };
}

function ring(scene, color) {
  const geometry = new THREE.RingGeometry(0.88, 1, 36);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    color, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
  }));
  mesh.renderOrder = 1;
  scene.add(mesh);
  return mesh;
}

function lean(model, row) {
  if (row.status !== "running" || row.pitBlend) return 0;
  const i = Math.floor(row.progress * model.n) % model.n;
  const [x, z] = model.normals[(i + model.n - 1) % model.n];
  const [u, v] = model.normals[(i + 1) % model.n];
  return THREE.MathUtils.clamp((x * v - z * u) * 2.3, -0.85, 0.85);
}

export function addRiders(scene, model, roster, shadeMap = null) {
  const [fairing, parts] = bikeParts();
  const paint = new THREE.InstancedMesh(fairing, new THREE.MeshPhongMaterial({ specular: 0x64676c, shininess: 44 }), roster.length);
  const chassis = new THREE.InstancedMesh(parts, new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x252731, shininess: 24 }), roster.length);
  const shadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.2, 3.4).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: shadeMap, color: 0x080e17, transparent: true, opacity: 0.84, depthWrite: false }), roster.length);
  const batches = [paint, chassis, shadow];
  for (const batch of batches) {
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batch.frustumCulled = false;
    scene.add(batch);
  }
  const entries = new Map(roster.map((row, i) => {
    const sign = badge(row);
    scene.add(sign.sprite);
    return [row.id, { ...sign, i, color: new THREE.Color(row.info.teamColor || "#888888") }];
  }));
  const leader = ring(scene, COLORS.gold);
  const halos = [];
  const transform = new THREE.Object3D();
  const eye = new THREE.Vector3();
  const crashed = new THREE.Color(0x535967);
  function render(props, camera, size, pit, now) {
    const { rows, leaderId, playerRiderIds = [], accent, focusId } = props;
    const px = 2 * Math.tan(camera.fov * Math.PI / 360) / size.h;
    const pulse = (now % 1600) / 1600;
    leader.visible = false;
    let active = 0;
    for (const raw of rows) {
      const row = placeRider(model, raw, pit);
      const { i, sprite, color } = entries.get(row.id);
      const x = row.x * model.metersPerUnit, z = row.y * model.metersPerUnit;
      const out = row.status === "crashed", player = playerRiderIds.includes(row.id);
      const yaw = -riderAngle(model, row) * Math.PI / 180;
      // Ni el enfriamiento ni la parrilla se pueden reconstruir solo con progress.
      transform.position.set(x, out ? 0.29 : 0.055, z);
      transform.rotation.set(out ? 1.47 : lean(model, row), yaw, 0, "YXZ");
      transform.scale.setScalar(1);
      transform.updateMatrix();
      paint.setMatrixAt(i, transform.matrix);
      chassis.setMatrixAt(i, transform.matrix);
      paint.setColorAt(i, out ? crashed : color);
      transform.position.y = 0.052;
      transform.rotation.x = 0;
      transform.scale.set(1.15, 1, 0.42);
      transform.updateMatrix();
      shadow.setMatrixAt(i, transform.matrix);

      // Mantener los dorsales legibles aunque la moto mida menos de un píxel.
      const distance = -eye.set(x, 0, z).applyMatrix4(camera.matrixWorldInverse).z;
      const mpp = px * Math.max(0.1, distance);
      const near = mpp < 0.085;
      const width = (near ? 38 : size.w < 640 ? 17 : 26) * (player ? 1.12 : 1);
      sprite.visible = distance > 0 && (focusId == null || distance < 240 || player || row.id === leaderId);
      sprite.position.set(x, near ? 1.7 + width * mpp * 0.48 : 0.55, z);
      sprite.scale.setScalar(width * mpp);
      sprite.material.opacity = out ? 0.52 : row.status === "finished" ? 0.53 : 1;
      sprite.renderOrder = player ? 5 : row.id === leaderId ? 4 : out ? 2 : 3;

      const mark = (o, radius) => {
        o.visible = sprite.visible;
        o.material.depthTest = near;
        o.position.set(x, near ? 0.09 : 0.55, z);
        o.scale.setScalar(near ? radius * 2.45 : width * mpp * radius);
        if (near) o.rotation.set(-Math.PI / 2, 0, 0);
        else o.quaternion.copy(camera.quaternion);
      };
      if (row.id === leaderId) mark(leader, 0.55);
      if (player && !out) {
        const halo = halos[active] ?? (halos[active] = ring(scene, accent || COLORS.gold));
        halo.material.color.set(accent || COLORS.gold);
        halo.material.opacity = 0.95 - 0.8 * pulse;
        mark(halo, 0.63 + 0.31 * pulse);
        active++;
      }
    }
    for (let i = active; i < halos.length; i++) halos[i].visible = false;
    for (const batch of batches) batch.instanceMatrix.needsUpdate = true;
    if (paint.instanceColor) paint.instanceColor.needsUpdate = true;
  }
  return { render, cancel() { for (const entry of entries.values()) entry.cancel(); } };
}
