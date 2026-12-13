import { buildStand, frontage, standSettings, readStands } from "./standModel.js";

// Origen en el pie de la grada. +Z se aleja del asfalto y +X sigue la fachada.
export function occupies(stand, x, z, margin) {
  if (stand.profile?.curved) {
    const {front,normals,depth,bounds} = stand.profile;
    const reach=depth+margin+2;
    if (x<bounds.minX-reach || x>bounds.maxX+reach || z<bounds.minZ-reach || z>bounds.maxZ+reach) return false;
    for (let i=1;i<front.length;i++) {
      const [u,v]=front[i-1], [ax,az]=normals[i-1], [bx,bz]=normals[i];
      const dx=front[i][0]-u, dz=front[i][1]-v;
      const t=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1)));
      const a=x-u-dx*t, b=z-v-dz*t;
      if (a*a+b*b>reach*reach) continue;
      const d=a*(ax+(bx-ax)*t)+b*(az+(bz-az)*t);
      if (d>=-2-margin&&a*a+b*b-d*d<(margin+2)**2) return true;
    }
    return false;
  }
  const dx = x - stand.x, dz = z - stand.z;
  return Math.abs(dx * stand.nz - dz * stand.nx) < stand.width / 2 + margin
    && Math.abs(dx * stand.nx + dz * stand.nz - 7) < 9 + margin;
}

export function venuePlan(model, layout) {
  const manual = readStands(layout,model);
  if (manual.length) return manual;
  const types = ["abierta","tubularCubierta","talud","cubierta","pelouse","tubular","hospitality"];
  let next=0;
  const { pts, normals, n, signedCurvature, metersPerUnit, pit } = model;
  const path = pts.map(([x, z]) => [x * metersPerUnit, z * metersPerUnit]);
  const stands = [];
  function place(i, side, width, distance, main) {
    const nx = normals[i][0] * side, nz = normals[i][1] * side;
    const x = path[i][0] + distance * nx, z = path[i][1] + distance * nz;
    const site = { x, z, nx, nz, width, main, side };
    if (stands.some(s => !(s.main && main && s.side !== side)
      && Math.hypot(s.x - x, s.z - z) < (s.width + width) / 2 + (main ? 3 : 55))) return;
    if (path.some(([u, v], j) => occupies(site, u, v, main ? 19 : 34)
      || (!main && (j / n <= pit.exit || j / n >= 1 + pit.entry) && occupies(site, u, v, 90)))) return;
    const type = main ? "principal" : types[next++ % types.length];
    Object.assign(site,standSettings({type,ads:main}));
    site.profile=frontage(site);
    stands.push(site);
  }
  // Las dos alternativas de meta se calculan una sola vez. Solo se muestra
  // la que queda frente a los garajes al decidir el lado del pit lane.
  for (const sign of [-1, 1]) {
    place(0, sign, 105, 27, true);
    if (!stands.some(s => s.side === sign)) {
      place((n - Math.round(92 * n / model.lengthM)) % n, sign, 62, 27, true);
    }
    for (const offset of [-1, 1]) {
      const i = (n + offset * Math.round(111 * n / model.lengthM)) % n;
      if (Math.abs(signedCurvature[i]) < 0.003) place(i, sign, 95, 29, true);
    }
  }
  const bends = path.map((_, i) => i).filter(i => Math.abs(signedCurvature[i]) > 0.004)
    .sort((a, b) => Math.abs(signedCurvature[b]) - Math.abs(signedCurvature[a]));
  for (const i of bends) {
    if (stands.length >= 5 + Math.round(model.lengthM / 315)) break;
    place(i, -Math.sign(signedCurvature[i]), 72 + 8 * (i % 3), 44, false);
  }
  return stands;
}

export function addStands(scene, sites, scale) {
  const pool = new Map();
  const objects = sites.map(s => buildStand(s,pool));
  for (const group of objects) scene.add(group);
  const manual = [];
  sites.forEach((s,i) => {
    if (s.manual) {
      s.visible = true;
      manual.push({ site: s, group: objects[i] });
    }
  });
  function updatePit(lane) {
    for (const [i,s] of sites.entries()) {
      // La tribuna automática de meta cambia de lado al mover los boxes.
      if (s.manual) continue;
      const blocked = s.main && s.side === (lane?.side || 1);
      const overlaps = lane?.points.some(([x,z]) => occupies(s,x*scale,z*scale,14));
      s.visible = objects[i].visible = !blocked && !overlaps;
    }
  }
  // El carril de boxes se desplaza con el zoom, las tribunas manuales son fijas.
  // Comprobar la línea de visión solo en planos cercanos, antes de dibujar los anuncios.
  function updateView(eye, target) {
    if (!manual.length) return;
    const dx = target.x - eye.x, dz = target.z - eye.z;
    const steps = Math.max(1, Math.min(20, Math.ceil(Math.hypot(dx, dz) / 2)));
    for (const {site, group} of manual) {
      let blocked = false;
      if (eye.y < site.height + 12) {
        for (let k = 0; k <= steps; k++) {
          if (occupies(site, eye.x + dx*k/steps, eye.z + dz*k/steps, 0.6)) {
            blocked = true;
            break;
          }
        }
      }
      site.visible = group.visible = !blocked;
    }
  }
  return { updatePit, updateView };
}
