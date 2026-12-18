import { ridingProfile } from "./ridingPose.js";
import * as THREE from "three";
import { incidentAt, prepareIncident } from "./incidents.js";
import { fallingPair } from "./fallenRider.js";
import { incidentEffects } from "./incidentEffects.js";
import { createBikes } from "./bikeModel.js";
import { localHelmets } from "./localHelmets.js";
import { COLORS } from "../../data/colors.js";
import { placeRider, riderAngle } from "../../utils/trackModel.js";

const numberFiles = new Set(__RIDER_NUMBER_FILES__);

function badge(rider, onNumber) {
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
  image.onload = () => { draw(image); onNumber(image); };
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

function cornerAngle(model, i) {
  const [x, z] = model.normals[(i + model.n - 1) % model.n];
  const [u, v] = model.normals[(i + 1) % model.n];
  return THREE.MathUtils.clamp((x * v - z * u) * 2.3, -0.85, 0.85);
}

function lean(model, row) {
  if (model.lean) return model.lean(row);
  if (row.status !== "running" || row.pitBlend) return 0;
  const progress = row.trackProgress ?? row.progress;
  const f = ((progress % 1 + 1) % 1) * model.n;
  const i = Math.floor(f);
  return THREE.MathUtils.lerp(cornerAngle(model, i), cornerAngle(model, i + 1), f - i);
}

const helmetPaint = [0xffc124, 0x15dfed, 0xf6f7fa, 0xff5427, 0xc3f334, 0xff4090, 0x48a4ff];

export function addRiders(scene, model, roster, shadeMap = null, category) {
  const kit=model.raceKit;
  const [distant, close, setNumber,hero] = createBikes(roster, category, kit);
  const levels=hero?[distant,close,hero]:[distant,close];
  const lenses=[];
  if (model.height) {
    for (const mesh of levels) {
      mesh.castShadow = mesh.receiveShadow = true;
      model.fitBike?.(mesh.geometry, mesh !== distant);
      if(kit && mesh!==distant)lenses.push(kit.screen(mesh));
    }
  }
  const posture = ridingProfile(model), riding = new THREE.Vector3();
  const helmets = localHelmets(scene, roster, category, !!kit);
  // Con radios de 33 y 31 cm ambas ruedas repiten su fase cada 31 vueltas traseras.
  const spinPeriod = 2 * Math.PI * 31;
  const shadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.2, 3.4).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: shadeMap, color: 0x080e17, transparent: true, opacity: 0.84, depthWrite: false }), roster.length);
  const contacts = kit ? new THREE.InstancedMesh(shadow.geometry,shadow.material,(kit.gridPose?4:2)*roster.length) : null;
  if(contacts)contacts.name="Contactos de los neumáticos";
  const batches = [...levels, shadow];
  if(contacts)batches.push(contacts);
  for (const batch of batches) {
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batch.frustumCulled = false;
    scene.add(batch);
  }
  const entries = new Map(roster.map((row, i) => {
    const sign = badge(row, image => setNumber(i, image));
    scene.add(sign.sprite);
    const color = new THREE.Color(kit?.bikeColor(row.info) || row.info.teamColor || "#888888");
    const helmet = new THREE.Color(kit?.capColor(row.info) || helmetPaint[Math.abs(parseInt(row.info.number, 10) || i) % helmetPaint.length]);
    return [row.id, { ...sign, i, color, helmet, sponsor: close.material.userData.sponsorSlots[i] }];
  }));
  const ordered = new Array(roster.length);
  const leader = ring(scene, COLORS.gold);
  const halos = [];
  const transform = new THREE.Object3D();
  const eye = new THREE.Vector3();
  const bounds = new THREE.Sphere(new THREE.Vector3(), 1.6);
  const frustum = new THREE.Frustum();
  const view = new THREE.Matrix4();
  const crashed = new THREE.Color(0x535967);
  const events = new Map(), pairs = [];
  let effects;
  function incidents(props) {
    events.clear();
    if (props.focusId == null) return events;
    for (const row of props.rows) {
      if (row.status !== "crashed" || !row.crash?.origin) continue;
      const entry = entries.get(row.id);
      if (entry.crash !== row.crash) {
        const water = props.waterAtLap?.(row.crash.lap) ?? props.water ?? (props.isWet ? 1 : 0);
        entry.site = prepareIncident(model, row, water);
        entry.crash = row.crash;
        const origin = { ...row.crash.origin, status: "running" };
        entry.tilt = lean(model, origin);
        entry.site.posture = posture(origin, entry.tilt, new THREE.Vector3());
      }
      // El tiempo del directo conserva la pausa, los saltos y la velocidad
      // elegida. A x1 una caída dura varios segundos en pantalla.
      const age = row.secondsOut / (props.raceRate || 1);
      events.set(row.id, incidentAt(model, entry.site, age, entry.tilt));
    }
    return events;
  }

  function render(props, camera, size, pit, now, incidentsNow = incidents(props)) {
    const { rows, leaderId, playerRiderIds = [], accent, focusId } = props;
    const px = 2 * Math.tan(camera.fov * Math.PI / 360) / size.h;
    const pulse = (now % 1600) / 1600;
    leader.visible = false;
    let active = 0, pairCount = 0;
    for (const pair of pairs) pair.group.visible = false;
    if (incidentsNow.size && !effects) effects = incidentEffects(scene, model);
    effects?.(incidentsNow, camera, size);
    for(const level of levels)level.count=0;
    if(contacts)contacts.count=0;
    if (focusId != null) frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const row of rows) ordered[entries.get(row.id).i] = row;
    for (const raw of ordered) {
      const row = placeRider(model, raw, pit);
      const entry = entries.get(row.id);
      const { i, sprite, color, helmet } = entry;
      const event = incidentsNow.get(row.id);
      const fallen = event && !event.site.failure;
      const x = event ? event.bike.x : row.x * model.metersPerUnit;
      const z = event ? event.bike.z : row.y * model.metersPerUnit;
      const out = row.status === "crashed", player = playerRiderIds.includes(row.id);
      const yaw = event ? -event.bike.yaw : -(model.heading?.(row) ?? riderAngle(model, row) * Math.PI / 180);
      const y = event ? model.ground?.(x, z) ?? 0 : model.height?.(row.trackProgress) ?? 0;
      const grade = event ? 0 : model.grade?.(row.trackProgress) ?? 0;
      const distance = -eye.set(x, y, z).applyMatrix4(camera.matrixWorldInverse).z;
      const mpp = px * Math.max(0.1, distance);
      // Las coordenadas y el rumbo se leen siempre del mismo fotograma que en 2D.
      // Solo la geometría cercana recibe el detalle de frenos, aletas y equipación.
      // En la vuelta de enfriamiento progress permanece fijo, pero la moto sigue rodando.
      if (row.status === "finished" && entry.cooling) {
        entry.spin -= Math.hypot(x - entry.x, z - entry.z) / 0.33;
      } else {
        // En una salida desde parado la distancia recorrida en pista
        // y la fracción del cronómetro divergen durante unos segundos.
        const travelled = kit?.gridPose ? row.trackProgress ?? row.progress : row.progress;
        entry.spin = -travelled * model.lengthM / 0.33;
      }
      entry.cooling = row.status === "finished";
      entry.x = x;
      entry.z = z;
      bounds.center.set(x, y + .68, z);
      bounds.radius = fallen ? 7 : 1.6;
      const cleared = event && event.age > 6 && row.id !== focusId;
      const visible = !cleared && (focusId == null || (distance < 550 && frustum.intersectsSphere(bounds)));
      if (fallen && visible && distance < 140) {
        const pair = pairs[pairCount] ?? (pairs[pairCount] = fallingPair(scene, close, shadeMap));
        pair.draw(event, entry);
        pairCount++;
      } else if (visible && !fallen) {
        // Anticipar el detalle incluso con poca altura de pantalla. Al alejarse
        // exigimos un 20 % más de distancia para evitar alternancias en el límite.
        const light = props.lightweight && row.id !== focusId;
        const limit = !model.height ? .05 : light ? .017 : .027;
        const range = Math.max(light ? 20 : 32, limit / px);
        entry.detailed = focusId != null && distance > 0 && distance < range * (entry.detailed ? 1.2 : 1);
        const featured=hero && !props.lightweight && row.id===focusId && distance>0 && mpp<.0074;
        const batch = featured ? hero : entry.detailed ? close : distant;
        const slot = batch.count++;
        const tilt = event ? event.bike.roll : lean(model, row);
        const contact = !out && model.tyreContact?.(tilt, batch !== distant);
        const rise = contact ? contact.rise : out && !event ? 0.29 : 0.03 + 0.1 * (1 - Math.cos(tilt));
        transform.position.set(x, y + rise, z);
        transform.rotation.set(out && !event ? 1.47 : tilt, yaw, grade + (contact ? contact.pitch : 0), "YZX");
        transform.scale.setScalar(1);
        transform.updateMatrix();
        batch.setMatrixAt(slot, transform.matrix);
        batch.setColorAt(slot, out && !event ? crashed : color);
        const spin = (event ? event.bike.spin : entry.spin) % spinPeriod;
        const attributes = batch.geometry.attributes;
        posture(row, tilt, riding);
        if (kit?.gridPose) attributes.riding.setXYZW(slot, riding.x, riding.y, entry.sponsor, event ? 0 : riding.z);
        else attributes.riding.setXYZ(slot, riding.x, riding.y, entry.sponsor);
        attributes.motion.setXYZ(slot, spin, tilt / 0.85, i);
        // De cerca, el casco de MotoGP 26 si está instalado en local.
        const own = batch !== distant && !out && helmets.place(i, transform.matrix, tilt / 0.85, riding.x);
        attributes.helmetColor.setXYZ(slot, own ? -1 : helmet.r, helmet.g, helmet.b);
        if(contacts && contact && distance<80){
          // Huella de contacto en el hombro interior. Se mantiene pequeña
          // al tumbar y acompaña a las dos ruedas en cambios de rasante.
          transform.rotation.set(0,yaw,grade,"YZX");
          for(let k=0;k<2;k++){
            const along=(k===0?-.72:.72)*Math.cos(grade);
            const side=(k===0?.105:.061)*Math.sin(tilt*1.52)*Math.cos(tilt)*.92;
            transform.position.set(x+Math.cos(yaw)*along+Math.sin(yaw)*side,
              y+.013+along*Math.tan(grade),z-Math.sin(yaw)*along+Math.cos(yaw)*side);
            transform.scale.set(.195,1,k===0?.092:.074);
            transform.updateMatrix();
            contacts.setMatrixAt(contacts.count++,transform.matrix);
          }
          // En parrilla la punta de cada bota tiene su propia sombra corta.
          // Se pierde al elevar el pie sin añadir materiales ni otras pasadas.
          if (kit.gridPose && riding.z>.65 && !event) {
            const size = THREE.MathUtils.smoothstep(riding.z,.65,1);
            const along = -.214*Math.cos(grade);
            for (const side of [-.339,.339]) {
              transform.position.set(x+Math.cos(yaw)*along+Math.sin(yaw)*side,
                y+.012+along*Math.tan(grade),z-Math.sin(yaw)*along+Math.cos(yaw)*side);
              transform.scale.set(.088*size,1,.063*size);
              transform.updateMatrix();
              contacts.setMatrixAt(contacts.count++,transform.matrix);
            }
          }
        }
      }
      transform.position.set(x, y + 0.052, z);
      transform.rotation.set(0, yaw, grade, "YZX");
      if (fallen || cleared) transform.scale.setScalar(0);
      else if(kit)transform.scale.set(.92,1,.34);
      else transform.scale.set(1.15, 1, .42);
      transform.updateMatrix();
      shadow.setMatrixAt(i, transform.matrix);

      // Mantener los dorsales legibles aunque la moto mida menos de un píxel.
      const near = mpp < 0.085;
      const width = (near ? 38 : size.w < 640 ? 17 : 26) * (player ? 1.12 : 1);
      const numbers = focusId == null || !props.mode || props.mode === "tactical";
      sprite.visible = numbers && !cleared && !fallen && distance > 0 && (focusId == null || distance < 240 || player || row.id === leaderId);
      sprite.position.set(x, y + (near ? 1.7 + width * mpp * 0.48 : 0.55), z);
      sprite.scale.setScalar(width * mpp);
      sprite.material.opacity = out ? 0.52 : row.status === "finished" ? 0.53 : 1;
      sprite.renderOrder = player ? 5 : row.id === leaderId ? 4 : out ? 2 : 3;

      const mark = (o, radius) => {
        o.visible = sprite.visible;
        o.material.depthTest = near;
        o.position.set(x, y + (near ? 0.09 : 0.55), z);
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
    helmets.finish();
    for (const batch of batches) batch.instanceMatrix.needsUpdate = true;
    for(const lens of lenses)lens.count=lens.parent.count;
    for (const batch of levels) {
      batch.visible = batch.count > 0;
      if (!batch.visible) continue;
      batch.instanceColor.needsUpdate = true;
      batch.geometry.attributes.riding.needsUpdate = true;
      batch.geometry.attributes.motion.needsUpdate = true;
      batch.geometry.attributes.helmetColor.needsUpdate = true;
    }
  }
  return { render, incidents, cancel() {
    for (const entry of entries.values()) entry.cancel();
    helmets.dispose();
  } };
}
