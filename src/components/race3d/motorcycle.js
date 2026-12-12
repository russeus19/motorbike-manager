import { black, carbon, graphite, paint, silver, white } from "./bodywork.js";

const gold = [0xf4ae3f, 0.9];
const alloy = [0x707d8d, 0.88];
const rubber = [0x23252c, 0.105];
const smoked = [0x183752, 0.98];
const sides = [-1, 1];

function wheel({ pose, detail, lathe, rod, skin }, x) {
  const front = x > 0;
  const w = front ? 0.066 : 0.105;
  const y = 0.33;
  pose(0, 0, x);
  // Hombros redondos del slick y canal interior de la llanta.
  const half = detail ? [
    [0.218, 0.78, 0.45], [0.23, 0.95, 0.61], [0.252, 1, 0.85],
    [0.277, 0.93, 1], [0.303, 0.77, 1.24], [0.323, 0.44, 1.08],
  ] : [[0.209, 0.8], [0.28, 1]];
  const profile = half.map(([r, z, light]) => [r, z * w, light]);
  lathe(x, y, [...profile.map(([r, z, l]) => [r, -z, l]), [0.33, 0, 1.24], ...profile.reverse()], rubber, 36);
  const lip = w * 0.83;
  lathe(x, y, [[0.224, lip], [0.204, lip], [0.196, 0], [0.204, -lip], [0.224, -lip]], graphite);
  if (!detail) {
    lathe(x, y, [[0, -w * 0.44], [0.209, -w * 0.44], [0.209, w * 0.44], [0, w * 0.44]], carbon);
    pose();
    return;
  }
  const disc = (min, max, z, width, finish, n) => lathe(x, y,
    [[min, z - width], [max, z - width], [max, z + width], [min, z + width], [min, z - width]], finish, n);
  disc(0.012, 0.046, 0, 0.073, graphite, 16);
  const at = (a, r, z) => [x + r * Math.cos(a), y + r * Math.sin(a), z];
  for (let i = 0; i < 5; i++) {
    const a = i * 2 * Math.PI / 5;
    for (const s of sides) {
      rod(at(a, 0.027, s * 0.02), at(a + s * 0.255, 0.205, s * 0.014), 0.018, graphite, 0.009, 6);
      if (front) rod(at(a, 0.04, s * 0.067), at(a + 0.37, 0.13, s * 0.067), 0.014, alloy, 0.018, 6);
    }
  }
  for (const s of sides) {
    disc(0.206, 0.213, s * (lip + 0.001), 0.001, paint);
    for (const offset of [0.58, Math.PI + 0.58]) {
      for (const [a, b, color] of [[0, 0.084, gold], [0.1, 0.298, silver], [0.315, 0.352, silver]]) {
        const arc = r => Array.from({ length: 5 }, (_, i) => at(offset + a + (b - a) * i / 4, r, s * (w + 0.001)));
        skin([arc(0.239), arc(0.254)], color, { closed: false, reverse: s > 0 });
      }
    }
    const radius = front ? 0.158 : 0.112;
    const z = s * (front ? 0.067 : 0.088);
    disc(front ? 0.114 : 0.036, radius, z, 0.0035, front ? alloy : graphite);
    disc(radius - 0.008, radius - 0.005, z + s * 0.0036, 0.0007, silver);
    for (let i = 0; i < 10; i++) {
      const [cx, cy] = at(i * Math.PI / 5, radius - 0.033, 0);
      lathe(cx, cy, [[0.001, z - 0.005], [0.007, z - 0.005], [0.007, z + 0.005], [0.001, z + 0.005]], black, 6);
    }
  }
  pose();
}

function mechanical(g) {
  const { loft, detail, lathe, rod, skin } = g;
  wheel(g, -0.71);
  wheel(g, 0.71);
  // Motor, bastidor y basculante de aluminio con refuerzo inferior.
  loft([[-0.31, 0.41, 0.1, 0.105], [-0.19, 0.435, 0.19, 0.177], [0.2, 0.48, 0.255, 0.178], [0.36, 0.5, 0.16, 0.14]], carbon, 12, 0.58);
  // Radiador retrasado respecto de la rueda delantera y refuerzo de la pipa de dirección.
  loft([[0.266, 0.462, 0.155, 0.14], [0.33, 0.471, 0.18, 0.152],
    [0.389, 0.547, 0.138, 0.153], [0.44, 0.667, 0.073, 0.159]], black, 10, 0.38);
  if (detail) {
    for (let i = 0; i < 10; i++) {
      const x = 0.357 + i * 0.009, y = 0.351 + i * 0.036;
      rod([x, y, -0.15], [x, y, 0.15], 0.006, graphite, 0.006, 5);
    }
  }
  for (const s of sides) {
    const z = s * 0.128;
    loft([[-0.76, 0.33, 0.023, 0.024, z], [-0.665, 0.333, 0.043, 0.03, z],
      [-0.39, 0.357, 0.078, 0.032, z], [-0.212, 0.441, 0.096, 0.036, z],
      [-0.117, 0.5, 0.038, 0.03, z]], graphite, 8, 0.44);
    const fork = (t) => [0.71 - t * 0.24, 0.33 + t * 0.545, s * 0.102];
    rod(fork(-0.035), fork(0.36), 0.02, silver);
    rod(fork(0.35), fork(1), 0.027, gold, 0.029, 10);
    if (!detail) continue;
    rod(fork(-0.06), fork(0.14), 0.04, graphite);
    rod(fork(0.35), fork(0.393), 0.029, carbon);
    const cal = s * 0.088;
    rod([0.665, 0.381, z], [0.563, 0.348, cal], 0.016, graphite);
    rod([0.628, 0.534, z], [0.673, 0.614, s * 0.066], 0.017, graphite);
    loft([[0.515, 0.35, 0.02, 0.012, cal], [0.557, 0.359, 0.072, 0.029, cal],
      [0.594, 0.361, 0.055, 0.02, cal]], [0xbe914c, 0.62], 8, 0.54);
    rod([-0.215, 0.51, z], [0.41, 0.843, z], 0.062, alloy, 0.046);
    rod([-0.21, 0.5, z], [-0.682, 0.814, s * 0.09], 0.03, graphite, 0.022);
    rod([-0.23, 0.356, z], [-0.23, 0.356, s * 0.278], 0.016, silver);
    rod([-0.237, 0.358, z], [-0.12, 0.51, s * 0.182], 0.02, alloy);
    rod([0.445, 0.873, z], [0.30, 0.879, s * 0.33], 0.014, carbon);
    rod([0.379, 0.869, s * 0.236], [0.346, 0.863, s * 0.337], 0.007, silver);
    // Guardabarros siguiendo el arco del neumático.
    const arch = Array.from({ length: 14 }, (_, i) => {
      const a = 0.68 + i * 2.19 / 13;
      return [0, 0.52, 0.85, 1].map(t => {
        const r = 0.358 - t * t * 0.047;
        return [0.71 + Math.cos(a) * r, 0.33 + Math.sin(a) * r, s * t * 0.091];
      });
    });
    skin(arch, paint, { closed: false, reverse: s > 0 });
  }
  if (!detail) return;
  for (const x of [-0.71, 0.71]) {
    const h = x > 0 ? 0.143 : 0.168;
    lathe(x, 0.33, [[0.001, -h], [0.019, -h], [0.025, -h + 0.007], [0.025, h - 0.007],
      [0.019, h], [0.001, h]], silver, 8);
  }
  for (const y of [-1, 1]) rod([-0.71, 0.33 + y * 0.113, -0.092], [-0.19, 0.457 + y * 0.054, -0.103], 0.009, alloy, 0.009, 6);
  // Escape lateral con boca hueca, abrazaderas, soldaduras y colector.
  const can = (t, r) => [-0.724 + t, 0.534 - t * 0.45, r, r, 0.211 - 0.05 * t];
  const pipe = (finish, ...sections) => loft(sections.map(([t, r]) => can(t, r)), finish, 16, 0.81, true, false);
  loft([can(-0.006, 0.045), can(0.038, 0.046)], black, 16, 0.81, true);
  pipe(silver, [-0.018, 0.044], [-0.018, 0.049], [0.002, 0.052]);
  pipe(carbon, [0, 0.052], [0.039, 0.071], [0.305, 0.064]);
  for (const t of [0.04, 0.23, 0.29]) pipe(alloy, [t, 0.073 - t * 0.023], [t + 0.012, 0.073 - t * 0.023]);
  pipe([0xa89782, 0.82], [0.302, 0.064], [0.39, 0.032], [0.535, 0.035]);
  rod([-0.15, 0.258, 0.15], [-0.245, 0.32, 0.19], 0.04, graphite);
}

function shell({ loft, detail, skin }) {
  // Colín alto en cuña, asiento cóncavo, depósito y quilla.
  loft([[-0.944, 0.91, 0.012, 0.071], [-0.84, 0.87, 0.066, 0.132],
    [-0.616, 0.795, 0.084, 0.139], [-0.45, 0.74, 0.041, 0.127], [-0.15, 0.69, 0.093, 0.133]], carbon, 12, 0.55);
  loft([[-0.952, 0.946, 0.022, 0.092], [-0.889, 0.942, 0.047, 0.13],
    [-0.73, 0.908, 0.066, 0.173], [-0.58, 0.85, 0.075, 0.159],
    [-0.46, 0.76, 0.059, 0.147], [-0.14, 0.697, 0.04, 0.15]], paint, 16, 0.52);
  loft([[-0.609, 0.848, 0.047, 0.119], [-0.509, 0.81, 0.083, 0.14],
    [-0.367, 0.77, 0.035, 0.15], [-0.067, 0.781, 0.042, 0.145]], black, 12, 0.64);
  loft([[-0.238, 0.782, 0.033, 0.117], [-0.11, 0.806, 0.119, 0.164],
    [0.062, 0.817, 0.164, 0.203], [0.2, 0.824, 0.168, 0.185], [0.308, 0.834, 0.089, 0.115]], paint);
  loft([[-0.24, 0.221, 0.025, 0.105], [-0.13, 0.218, 0.068, 0.128],
    [0.183, 0.222, 0.081, 0.144], [0.316, 0.257, 0.077, 0.119], [0.355, 0.313, 0.028, 0.105]], carbon, 10, 0.5);
  // Testero y luz de lluvia encastrada.
  loft([[-0.957, 0.941, 0.001, 0.001], [-0.956, 0.941, 0.023, 0.101], [-0.898, 0.928, 0.04, 0.113]], carbon, 12, 0.45);
  loft([[-0.959, 0.944, 0.001, 0.001], [-0.958, 0.944, 0.012, 0.067],
    [-0.949, 0.944, 0.011, 0.074]], [0xff3527, 0.38], 12, 0.35);
  // Frontal, toma de aire y cúpula ahumada.
  loft([[0.42, 0.824, 0.059, 0.154], [0.537, 0.842, 0.118, 0.187],
    [0.67, 0.845, 0.109, 0.184], [0.795, 0.843, 0.083, 0.154],
    [0.879, 0.844, 0.047, 0.093], [0.887, 0.847, 0.004, 0.058]], paint, 16, 0.73);
  loft([[0.51, 0.977, 0.074, 0.137], [0.527, 0.975, 0.08, 0.153],
    [0.584, 0.961, 0.082, 0.153], [0.721, 0.928, 0.031, 0.118], [0.766, 0.915, 0.007, 0.089]], smoked, 16);
  for (const s of sides) {
    // Tomar cada franja del mismo perfil evita láminas superpuestas al alejar la cámara.
    const panel = (lines, finish) => skin(lines.map(([y, back, nose, width]) =>
      [[back, y, s * (width - 0.047), 0.54], [back + 0.031, y, s * (width - 0.007)],
        [back * 0.42 + nose * 0.58, y, s * width], [nose - 0.037, y, s * (width - 0.017)],
        [nose, y, s * (width - 0.076), 0.58]]), finish, { closed: false, reverse: s < 0 });
    const f = [
      [0.19, -0.19, 0.272, 0.132], [0.26, -0.221, 0.343, 0.165],
      [0.318, -0.177, 0.367, 0.177], [0.34, -0.116, 0.378, 0.181],
      [0.493, 0.087, 0.428, 0.203], [0.614, 0.092, 0.502, 0.245],
      [0.677, 0.155, 0.568, 0.254], [0.697, 0.172, 0.594, 0.253],
      [0.756, 0.32, 0.703, 0.247], [0.841, 0.444, 0.818, 0.219], [0.901, 0.506, 0.765, 0.187], [0.928, 0.553, 0.689, 0.134],
    ];
    panel(f.slice(0, 3), paint);
    panel(f.slice(2, 4), white);
    panel(f.slice(3, 7), paint);
    panel(f.slice(6, 8), white);
    panel(f.slice(7, 9), carbon);
    panel(f.slice(8), paint);
    if (!detail) continue;
    // Gráfica lateral a lo largo de la superficie inclinada.
    const flank = (x, y, w, width) => [[x - width, y, s * (w - 0.002)], [x, y, s * w], [x + width, y, s * (w - 0.004)]];
    const side = { closed: false, reverse: s < 0 };
    skin([flank(0.047, 0.347, 0.187, 0.051), flank(0.229, 0.493, 0.21, 0.063),
      flank(0.408, 0.606, 0.249, 0.032)], carbon, side);
    skin([flank(0.123, 0.348, 0.189, 0.012), flank(0.308, 0.489, 0.208, 0.014),
      flank(0.397, 0.559, 0.225, 0.008)], white, side);
    // Branquias bajo los semimanillares, aletas dobles y estabilizadores del colín.
    for (const d of [0, 0.061]) {
      loft([[0.145 + d, 0.565, 0, 0, s * 0.239], [0.192 + d, 0.609, 0.034, 0.009, s * 0.243],
        [0.244 + d, 0.657, 0.015, 0.008, s * 0.256], [0.255 + d, 0.668, 0, 0, s * 0.256]], carbon, 8, 0.5);
    }
    for (const d of [0, 0.058]) {
      loft([[0.48, 0.735 + d, 0.006, 0.062, s * 0.268], [0.577, 0.716 + d, 0.014, 0.074, s * 0.264],
        [0.718, 0.727 + d, 0.008, 0.089, s * 0.235], [0.754, 0.743 + d, 0.003, 0.075, s * 0.214]], d ? paint : carbon, 8, 0.42);
    }
    loft([[0.5, 0.756, 0.018, 0.005, s * 0.329], [0.568, 0.747, 0.042, 0.008, s * 0.338],
      [0.707, 0.759, 0.036, 0.004, s * 0.321], [0.747, 0.766, 0.007, 0.003, s * 0.289]], carbon, 8, 0.42);
    loft([[-0.924, 0.958, 0.006, 0.047, s * 0.122], [-0.873, 0.959, 0.011, 0.051, s * 0.144],
      [-0.725, 0.924, 0.008, 0.033, s * 0.167], [-0.653, 0.878, 0.003, 0.01, s * 0.166]], carbon, 8, 0.36);
    loft([[-0.876, 0.963, 0.005, 0.003, s * 0.191], [-0.844, 0.981, 0.032, 0.005, s * 0.195],
      [-0.724, 0.942, 0.022, 0.003, s * 0.19], [-0.69, 0.919, 0.003, 0.002, s * 0.186]], paint, 8, 0.52);
  }
  if (detail) {
    loft([[0.86, 0.842, 0.027, 0.081], [0.89, 0.844, 0.024, 0.076], [0.892, 0.845, 0, 0]], black, 12, 0.48);
    const plate = (x, y, w) => [[x, y - 0.003, -w], [x, y, 0], [x, y - 0.003, w]];
    skin([plate(0.849, 0.913, 0.067), plate(0.789, 0.936, 0.076), plate(0.692, 0.969, 0.084)], white,
      { closed: false, reverse: true, number: true });
    skin([plate(-0.9, 0.994, 0.082), plate(-0.8, 0.988, 0.095), plate(-0.676, 0.966, 0.092)], white,
      { closed: false, number: true });
  }
}

export function motorcycle(g) {
  mechanical(g);
  shell(g);
}
