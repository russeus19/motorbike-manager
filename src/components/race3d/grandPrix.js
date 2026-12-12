import { fairing, curve } from "./gpFairing.js";
import { black, carbon, graphite, paint, silver, white } from "./bodywork.js";

// Prototipo común de MotoGP. Los dos perfiles fijan la distancia entre ejes
// y las cotas verticales. La anchura se estima con las vistas frontal y trasera.
export const FRONT_RADIUS = 0.31;
const sides = [-1, 1];
const gold = [0xe8a741, 0.83];
const aluminium = [0xa7acb3, 0.77];
const titanium = [0x9d8e80, 0.76];
const iron = [0x575250, 0.49];
const rubber = [0x1b1c20, 0.09];
const saddle = [0x222128, 0.12];
const tau = Math.PI * 2;

function wheels({ detail, lathe, rod, pose, studio }, front) {
  const x = front ? 0.72 : -0.72;
  const r = front ? FRONT_RADIUS : 0.33;
  const w = front ? 0.061 : 0.105;
  pose(0, 0, x);
  const shoulder = detail
    ? [[0.217, 0.83, 0.55], [0.233, 0.96, 0.78], [0.252, 1, 1],
      [r - 0.043, 0.92, 1.15], [r - 0.021, 0.69, 1.26], [r - 0.006, 0.37, 1.12]]
    : [[0.217, 0.82, 0.68], [r - 0.041, 0.96, 1]];
  const tread = shoulder.map(([radius, t, ao]) => [radius, w * t, ao]);
  lathe(x, r, [...tread.map(([a, b, c]) => [a, -b, c]), [r, 0, 1.23], ...tread.reverse()], rubber, 40);
  if (!detail) {
    lathe(x, r, [[0, -w * 0.8], [0.22, -w * 0.8], [0.22, w * 0.8], [0, w * 0.8]], carbon);
    pose();
    return;
  }
  const lip = w * 0.87;
  lathe(x, r, [[0.224, lip], [0.203, lip], [0.194, 0], [0.203, -lip], [0.224, -lip]], carbon, 40);
  lathe(x, r, [[0.012, -0.079], [0.046, -0.079], [0.048, 0.079], [0.012, 0.079]], graphite, 16);
  const at = (a, d, z) => [x + Math.cos(a) * d, r + Math.sin(a) * d, z];
  for (let i = 0; i < 7; i++) {
    const a = i * tau / 7;
    rod(at(a, 0.024, 0), at(a + 0.15, 0.206, 0), 0.019, carbon, 0.012, 6);
  }
  for (const s of sides) {
    const sprocket = !front && s < 0;
    const z = s * (front ? 0.063 : sprocket ? 0.115 : 0.09);
    const edge = front ? 0.162 : sprocket ? 0.114 : 0.103;
    const inner = front ? 0.119 : sprocket ? 0.078 : 0.06;
    lathe(x, r, [[inner, z - 0.004], [edge, z - 0.004], [edge, z + 0.004],
      [inner, z + 0.004], [inner, z - 0.004]], sprocket ? iron : front ? graphite : aluminium, 28);
    for (let i = 0; i < 7; i++) {
      const a = i * tau / 7;
      rod(at(a, 0.025, z * 0.84), at(a + 0.21, inner + 0.01, z),
        0.012, sprocket ? iron : graphite, 0.014, 5);
      if (!studio) continue;
      const [u, v] = at(a + 0.21, inner + 0.012, z);
      lathe(u,v,[[.004,z-.005],[.009,z-.005],[.009,z+.005],[.004,z+.005]],aluminium,12);
      lathe(u, v, [[0, z - 0.006], [0.007, z - 0.006], [0.007, z + 0.006], [0, z + 0.006]], black, 6);
    }
    if (studio) {
      // Ranura perimetral y fijaciones de los portadiscos.
      const offset = z+s*.0045;
      for (const radius of [edge-.003,inner+.002]) {
        lathe(x,r,[[radius-.0007,offset-.0003],[radius+.0007,offset-.0003],
          [radius+.0007,offset+.0003],[radius-.0007,offset+.0003]],iron,64);
      }
      for (let i=0;i<28;i++) {
        const [u,v] = at(i*tau/28,edge-(sprocket?.014:.009),z);
        const hole = sprocket?.005:.002;
        lathe(u,v,[[0,offset-.0003],[hole,offset-.0003],[hole,offset+.0003],[0,offset+.0003]],black,7);
      }
      lathe(x,r,[[.203,s*lip],[.207, s*lip],[.215,s*(lip+.002)],[.219,s*lip]],graphite,52);
    }
  }
  pose();
}

// Los dos colectores tienen salidas distintas: bajo el colín y a la derecha.
function exhaust({ loft, detail, studio }) {
  function silencer(x, y, z, slope, length, radius) {
    const at = (t, r) => [x + t, y - t * slope, radius * r, radius * r, z];
    const section = (start, end, r1, r2, material) =>
      loft([at(start, r1), at(end, r2)], material, 12, 1, true, false);
    section(0, length, 1, 0.98, titanium);
    if (studio) {
      section(-.006,-.003,.73,.77,iron);
      for (const u of [.012,.019,length-.017,length-.008]) section(u,u+.001,.99+0.03,1.02,iron);
    }
    loft([at(-0.002, 0.74), at(0.022, 0.74)], black, 12, 1, true);
    if (!detail) return;
    section(-0.004, 0, 0.74, 1, silver);
    section(0.013, 0.019, 1.017, 1.017, aluminium);
    section(length - 0.017, length - 0.008, 1.01, 1.01, aluminium);
    section(length, length + 0.04, 0.98, 0.64, titanium);
  }
  silencer(-0.902, 0.88, 0, 0.11, 0.16, 0.041);
  silencer(-0.626, 0.514, 0.21, 0.56, 0.15, 0.045);
  if (!detail) return;
  const bends = [
    [-0.74, 0.86, 0], [-0.631, 0.828, 0.03], [-0.56, 0.789, 0.063],
    [-0.501, 0.718, 0.082], [-0.468, 0.627, 0.082], [-0.411, 0.545, 0.081], [-0.25, 0.5, 0.072],
  ];
  const weld = [[0x626475, 0.75], [0x6a7287, 0.75], [0x926b49, 0.68], [0x4b536b, 0.87], titanium];
  const pipe = (path, r) => {
    if (studio) {
      const rail=curve(path,5);
      for (let i=1;i<path.length;i++){
        const segment=rail.slice((i-1)*5,i*5+1).map(([x,y,z])=>[x,y,r,r,z]);
        loft(segment,weld[i%weld.length],12,1,true,false);
        const [x,y,z]=segment[0], b=segment[1];
        loft([[x,y,r*1.04,r*1.04,z],[x+(b[0]-x)*.21,y+(b[1]-y)*.21,r*1.04,r*1.04,z]],titanium,10,1,true,false);
      }
      return;
    }
    for (let i = 1; i < path.length; i++) {
      const section = ([x, y, z]) => [x, y, r, r, z];
      loft([section(path[i - 1]), section(path[i])], weld[i % weld.length], 8, 1, true);
    }
  };
  pipe(bends, 0.025);
  pipe(bends.map(([x, y, z]) => [x, y, z * 0.44]), 0.019);
  if (studio) {
    // Aro del paso del escape a través de la quilla.
    loft([[-.281,.284,.034,.034,.177],[-.274,.278,.033,.033,.174],
      [-.256,.267,.034,.034,.165]],graphite,14,1,true,false);
    loft([[-.457,.413,.029,.029,.21],[-.45,.409,.03,.03,.21]],silver,14,1,true,false);
  }
  pipe([[-0.465, 0.422, 0.21], [-0.413, 0.387, 0.205], [-0.351, 0.337, 0.198],
    [-0.314, 0.311, 0.188], [-0.273, 0.278, 0.173], [-0.16, 0.21, 0.116]], 0.029);
}

function chassis(g) {
  const { loft, detail, rod, lathe, skin } = g;
  wheels(g, false);
  wheels(g, true);
  loft([[-0.263, 0.389, 0.099, 0.097], [-0.168, 0.432, 0.192, 0.14],
    [0.114, 0.475, 0.245, 0.147], [0.348, 0.458, 0.164, 0.126]], carbon, 12, 0.55);
  loft([[0.24, 0.502, 0.17, 0.149], [0.356, 0.51, 0.188, 0.142],
    [0.445, 0.604, 0.098, 0.153], [0.48, 0.67, 0.023, 0.13]], graphite, 10, 0.36);

  for (const s of sides) {
    const z = s * 0.14;
    // Basculante ancho de aluminio y largueros visibles a los lados del depósito.
    loft([[-0.773, 0.329, 0.019, 0.018, z], [-0.712, 0.329, 0.04, 0.021, z],
      [-0.569, 0.321, 0.079, 0.024, z], [-0.401, 0.309, 0.109, 0.028, z],
      [-0.284, 0.351, 0.115, 0.032, z], [-0.174, 0.421, 0.054, 0.027, z]], aluminium, 8, 0.42);
    loft([[-0.195, 0.298, 0.033, 0.026, z], [-0.153, 0.419, 0.068, 0.032, z],
      [-0.131, 0.539, 0.065, 0.035, z], [-0.097, 0.59, 0.053, 0.033, z],
      [0.094, 0.705, 0.041, 0.032, z], [0.329, 0.808, 0.038, 0.032, z],
      [0.433, 0.832, 0.031, 0.026, s * 0.09]], silver, 8, 0.54, true);
    const fork = t => [0.72 - t * 0.241, FRONT_RADIUS + t * 0.556, 0.102 * s];
    rod(fork(-0.02), fork(0.34), 0.02, silver);
    rod(fork(0.33), fork(1), 0.032, gold, 0.028, 10);
    if (!detail) continue;
    rod(fork(0), fork(0.17), 0.035, graphite);
    rod(fork(0.33), fork(0.37), 0.033, carbon);
    rod(fork(0.57), fork(0.63), 0.033, graphite);
    rod([0.614, 0.338, s * 0.087], fork(0.1), 0.022, silver);
    rod([0.702, 0.36, s * 0.108], [0.671, 0.619, s * 0.064], 0.021, carbon, 0.014);
    loft([[0.536, 0.329, 0.021, 0.016, s * 0.091], [0.567, 0.331, 0.062, 0.026, s * 0.091],
      [0.607, 0.339, 0.047, 0.022, s * 0.091]], titanium, 8, 0.42);

    rod([-0.215, 0.437, z], [-0.305, 0.386, s * 0.182], 0.017, aluminium);
    rod([-0.305, 0.386, s * 0.182], [-0.176, 0.346, z], 0.012, silver);
    rod([-0.269, 0.38, z], [-0.269, 0.38, s * 0.268], 0.014, silver);
    rod([-0.263, 0.36, s * 0.209], [-0.167, 0.31, s * 0.213], 0.008, aluminium);
    rod([0.47, 0.853, s * 0.1], [0.37, 0.894, s * 0.221], 0.016, aluminium);
    rod([0.37, 0.894, s * 0.221], [0.306, 0.868, s * 0.335], 0.018, saddle);
    if (!g.studio) rod([0.406, 0.88, s * 0.219], [0.349, 0.842, s * 0.333], 0.007, graphite);
    rod([0.47, 0.852, s * 0.103], [0.466, 0.888, s * 0.103], 0.031, gold);
    // Guardabarros de carbono sobre el arco de cada neumático.
    function arch(x, y, r, w, start, end) {
      const rows = Array.from({ length: 11 }, (_, i) => {
        const a = start + i * (end - start) / 10;
        return [0, 0.54, 0.86, 1].map(t => {
          const radius = r - t * t * 0.05;
          return [x + Math.cos(a) * radius, y + Math.sin(a) * radius, t * w * s];
        });
      });
      skin(rows, carbon, { closed: false, reverse: s > 0 });
      skin(rows, black, { closed: false, reverse: s < 0 });
    }

    arch(-0.72, 0.33, 0.368, 0.12, 0.13, 1.26);
  }
  if (detail) {
    frontAssembly(g);
    // Suspensión y uniones al guardabarros del basculante.
    rod([-0.265, 0.366, 0], [-0.303, 0.613, 0], 0.034, graphite);
    for (let i = 0; i < 6; i++) {
      const t = i * 0.022;
      rod([-0.277 - t * 0.15, 0.45 + t, 0], [-0.279 - t * 0.15, 0.462 + t, 0], 0.047, gold);
    }
    for (const s of sides) {
      rod([-0.426, 0.368, 0.138 * s], [-0.451, 0.526, 0.1 * s], 0.018, carbon, 0.031);
      rod([-0.464, 0.725, 0.118 * s], [-0.275, 0.592, 0.12 * s], 0.023, carbon, 0.04);
    }
    loft([[-0.145, 0.679, 0.067, 0.113], [0.105, 0.712, 0.095, 0.147],
      [0.325, 0.757, 0.091, 0.144], [0.483, 0.764, 0.086, 0.125]], carbon, 10, 0.48);
    for (const [x, y, h, r] of [[-0.72, 0.33, 0.17, 0.021], [0.72, FRONT_RADIUS, 0.14, 0.023],
      [-0.13, 0.407, 0.18, 0.024], [-0.006, 0.408, 0.165, 0.078]]) {
      lathe(x, y, [[0, -h], [r * 0.78, -h], [r, -h + 0.009], [r, h - 0.009],
        [r * 0.78, h], [0, h]], r > 0.05 ? iron : graphite, 16);
      lathe(x, y, [[0, -h - 0.004], [r * 0.48, -h - 0.004],
        [r * 0.48, h + 0.004], [0, h + 0.004]], r > 0.05 ? graphite : silver, 10);
    }
    for (const t of sides) rod([-0.72, 0.33 + t * 0.113, -0.115], [-0.184, 0.449 + t * 0.041, -0.119], 0.009, iron, 0.009, 6);
    for (let i = 0; !g.studio && i < 10; i++) {
      const y = 0.406 + i * 0.027, x = 0.396 + i * 0.008;
      rod([x, y, -0.134], [x, y, 0.134], 0.004, carbon, 0.004, 4);
    }
    rod([0.466, 0.857, -0.104], [0.466, 0.857, 0.104], 0.023, graphite);
    loft([[0.48, 0.917, 0.047, 0.091], [0.508, 0.911, 0.051, 0.093]], black, 8, 0.37);
  }
  exhaust(g);
}

function seatAndTank({ loft, detail, skin, rod, studio }, numbers) {
  // Base de carbono, colín ascendente, tope lumbar y asiento.
  loft([[-0.878, 0.892, 0.04, 0.064], [-0.758, 0.878, 0.056, 0.109],
    [-0.621, 0.833, 0.064, 0.13], [-0.463, 0.724, 0.085, 0.121],
    [-0.292, 0.636, 0.089, 0.114], [-0.1, 0.614, 0.095, 0.123]], carbon, 12, 0.67);
  loft([[-0.888, 0.947, 0.006, 0.073], [-0.825, 0.936, 0.019, 0.121],
    [-0.707, 0.915, 0.043, 0.154], [-0.607, 0.88, 0.075, 0.162],
    [-0.537, 0.836, 0.079, 0.16], [-0.46, 0.775, 0.054, 0.144],
    [-0.32, 0.702, 0.081, 0.129], [-0.197, 0.68, 0.073, 0.121],
    [-0.087, 0.675, 0.064, 0.134]], paint, 16, 0.62);
  loft([[-0.563, 0.894, 0.049, 0.12], [-0.522, 0.89, 0.054, 0.134],
    [-0.467, 0.854, 0.027, 0.123]], saddle, 12, 0.5);
  loft([[-0.501, 0.822, 0.018, 0.104], [-0.455, 0.817, 0.024, 0.139],
    [-0.336, 0.786, 0.032, 0.141], [-0.23, 0.765, 0.032, 0.118],
    [-0.191, 0.752, 0.017, 0.103]], saddle, 12, 0.59);
  for (const s of sides) {
    // Dos derivas delgadas a cada lado, inclinadas hacia atrás y hacia fuera.
    for (const d of detail ? [0, 1] : [0]) {
      const z = s * (0.054 + 0.041 * d);
      const h = 1.029 - d * 0.014;
      const x = -0.812 + d * 0.043;
      const blade = [
        [[x + 0.018, 0.951, z], [x, h, z + s * 0.028]],
        [[x + 0.105, 0.948, z], [x + 0.119, h - 0.024, z + s * 0.019]],
        [[x + 0.158, 0.942, z], [x + 0.164, 0.96, z + s * 0.006]],
      ];
      skin(blade, paint, { closed: false });
      skin(blade, paint, { closed: false, reverse: true });
    }
    if (!detail) continue;
    loft([[-0.743, 0.921, 0.001, 0.002, s * 0.149], [-0.681, 0.901, 0.009, 0.005, s * 0.159],
      [-0.623, 0.879, 0.015, 0.005, s * 0.163]], carbon, 6, 0.64);
    rod([-0.503, 0.772, s * 0.123], [-0.184, 0.552, s * 0.122], 0.028, paint, 0.04);
  }
  // Depósito ensanchado hacia delante, estrecho entre las rodillas.
  loft([[-0.208, 0.725, 0.023, 0.095], [-0.154, 0.77, 0.055, 0.128],
    [-0.125, 0.804, 0.078, 0.139], [-0.073, 0.826, 0.092, 0.157],
    [0.045, 0.832, 0.103, 0.192], [0.176, 0.849, 0.082, 0.19],
    [0.281, 0.854, 0.063, 0.16], [0.346, 0.86, 0.03, 0.111]], paint, 16, 0.74);
  if (!detail) return;
  if (studio) {
    // La junta se apoya en la misma sección de 32 vértices del depósito.
    const edge = x => Array.from({length: 17}, (_, i) => {
      const t = (i-8)*tau/32;
      const shape = v => Math.sign(v)*Math.abs(v)**.74;
      return [x, .832+.1038*shape(Math.cos(t)), .1928*shape(Math.sin(t))];
    });
    skin([edge(.0442),edge(.0458)],iron,{closed:false});
  }
  rod([0.104, 0.92, 0], [0.104, 0.936, 0], 0.049, aluminium, 0.049, 16);
  rod([0.104, 0.936, 0], [0.104, 0.938, 0], 0.036, graphite, 0.036, 16);
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const x = 0.166 + i * 0.022, z = (0.193 - i * 0.004) * s;
      rod([x, 0.883, z * 0.956], [x + 0.019, 0.85, z], 0.0041, carbon, 0.0034, 6);
    }
    if (studio) {
      // Fijaciones del colín y de los costados del depósito.
      for (const [x,y,z] of [[-.502,.8,.149],[-.21,.717,.125],[-.115,.692,.137],[.015,.737,.164]]) {
        const a=[x,y,(z-.006)*s],b=[x,y,(z+.004)*s];
        rod(a,b,.009,graphite,undefined,12);
        rod(b,[x,y,(z+.006)*s],.006,silver,undefined,10);
      }
    }
  }
  if (numbers) {
    const row = (x, y) => [[x, y - 0.003, -0.053], [x, y, 0], [x, y - 0.003, 0.053]];
    skin([row(-0.807, 0.959), row(-0.736, 0.963), row(-0.654, 0.962)], white, { closed: false, number: true });
  }
}


export function grandPrix(g, numbers = true, studio = false) {
  const source = g;
  // Los perfiles y puntos de anclaje son comunes. En el visor de taller se
  // interpolan las secciones y se distinguen también los detalles mecánicos.
  g = { ...source, studio };
  if (studio) {
    g.loft = (p, mat, sides=12, ...options) => source.loft(
      p.length>2 ? curve(p,3) : p, mat, Math.max(16,sides*2), ...options);
    g.lathe = (x,y,p,mat,n=32) => source.lathe(x,y,p,mat,n>=16?2*n:n);
  } else if (g.detail) {
    g.lathe = (x,y,p,mat,n=32) => source.lathe(x,y,p,mat,n>=32?28:n>=20?20:n>=16?14:n);
    g.rod = (a,b,r,mat,end=r,sides=8) => source.loft(
      [[a[0],a[1],r,r,a[2]],[b[0],b[1],end,end,b[2]]], mat, Math.max(5,sides-1),1,true,r>=.02);
  }
  chassis(g);
  seatAndTank(g, numbers);
  fairing(g,numbers);
}

// Guardabarros con paso libre del neumático, faldones y fijaciones a las botellas.
function frontAssembly({studio,skin,loft,rod,lathe}) {
  const shape = [
    [.51,.574,.544,.061],[.539,.595,.555,.077],[.602,.625,.559,.086],
    [.685,.643,.56,.091],[.746,.643,.561,.09],[.831,.625,.562,.082],
    [.875,.607,.567,.076],[.915,.58,.577,.069],
  ];
  const rows=(studio?curve(shape,4):shape).map(([x,h,l,w])=>{
    const row=[0,.45,.74,.92,1].map(t=>[x,h-(h-l)*t**2.5,w*t]);
    return [...row.slice(1).reverse().map(([x,y,z])=>[x,y,-z]),...row];
  });
  const inner=rows.map(row=>row.map(([x,y,z])=>[x,y-.003,z*.99]));
  skin(rows,carbon,{closed:false});
  skin(studio?inner:rows,black,{closed:false,reverse:true});
  for (const s of sides) {
    const z=s*.092;
    const flap = [
      [.554,.564,.559,.079],[.603,.601,.546,.082],[.633,.603,.475,.088],
      [.662,.597,.379,.098],[.699,.594,.365,.105],[.721,.586,.404,.102],
      [.74,.574,.55,.084],[.774,.562,.561,.083],
    ];
    const wall = (studio?curve(flap,3):flap).map(([x,y,b,w])=>[
      [x,y,.066*s],[x,y*.68+b*.32,w*s],[x,b,(w+.01)*s],
    ]);
    skin(wall,carbon,{closed:false,reverse:s<0});
    skin(wall,carbon,{closed:false,reverse:s>0});
    if(!studio)continue;
    const edge=s>0?8:0;
    skin(rows.map((row,i)=>[row[edge],inner[i][edge]]),carbon,{closed:false,reverse:s>0});
    // Estribos radiales, pinzas, purgador, latiguillos y aro mecanizado del eje.
    const pin=(x,y,v,r,material=aluminium)=>{
      const a=s*v;
      lathe(x,y,[[0,a-.003],[r*.75,a-.003],[r,a-.001],[r,a+.001],[r*.75,a+.003],[0,a+.003]],material,12);
      lathe(x,y,[[0,a-.0031],[r*.38,a-.0031],[r*.38,a+.0031],[0,a+.0031]],black,6);
    };
    for(const [x,y,w] of [[.644,.535,.104],[.691,.397,.117]]) pin(x,y,w,.007);
    for(const [x,y] of [[.664,.314],[.691,.329]]){
      rod([.587,y-.013,s*.121],[x+.032,y,s*.117],.013,silver,.017);
      pin(x,y,.137,.01);
    }
    for (const dy of [-.04,.04]) {
      rod([.558,.332+dy,z],[.606,.332+dy,z],.017,aluminium,.016,12);
      pin(.58,.332+dy,.116,.012,silver);
    }
    for(const dx of [-.013,.013]) rod([.58+dx,.287,s*.112],[.58+dx,.376,s*.112],.006,silver);
    rod([.582,.311,s*.118],[.583,.35,s*.118],.008,[0x9b2b1f,.49]);
    pin(.72,FRONT_RADIUS,.143,.025);
    pin(.72,FRONT_RADIUS,.148,.016,iron);
    const hose=(points,r)=>loft(points.map(([x,y,v])=>[x,y,r,r,v*s]),black,6,1,true);
    hose([[.592,.376,.098],[.576,.415,.104],[.568,.535,.129],[.58,.605,.135],[.56,.74,.125],[.501,.848,.092]],.0048);
    hose([[.703,.339,.122],[.721,.382,.128],[.691,.473,.123],[.618,.556,.12]],.003);
    for(const f of [.305,.322,.426,.453,.798,.818,.915,.938]) {
      const fork=t=>[.72-.241*t,FRONT_RADIUS+t*.556,.102*s];
      rod(fork(f),fork(f+.01),f>.32?.032:.022,f>.5?graphite:gold,undefined,16);
    }
    // Mandos independientes en los semimanillares y depósitos de hidráulico.
    const p=(x,y,w)=>[x,y,s*w];
    for(const t of [0,.025,.085,.12,.87,.94,1]){
      const grip=q=>p(.37-.064*q,.894-.026*q,.221+.114*q);
      rod(grip(t),grip(t+.035),t===0?.025:.02,graphite,undefined,14);
    }
    rod(p(.398,.884,.164),p(.36,.891,.224),.031,carbon,.027,16);
    rod(p(.39,.89,.181),p(.37,.893,.189),.033,graphite,undefined,16);
    rod(p(.395,.891,.19),p(.442,.872,.204),.015,aluminium);
    rod(p(.389,.911,.204),p(.389,.923,.204),.009,[s<0?0xc53621:0xe6a13d,.49]);
    rod(p(.38,.866,.195),p(.38,.874,.195),.008,[0x088274,.49]);
    rod(p(.46,.886,.102),p(.46,.898,.102),.022,graphite,undefined,18);
    rod(p(.46,.899,.102),p(.46,.905,.102),.013,gold,undefined,12);
    hose([[.435,.878,.195],[.491,.84,.194],[.474,.808,.138],[.403,.816,.09]],.005);
    hose([[.383,.873,.226],[.35,.839,.268],[.384,.789,.241],[.514,.79,.165],[.567,.81,.065]],.004);
    loft([[.438,.872,.007,.007,.199*s],[.443,.855,.008,.008,.226*s],
      [.426,.846,.007,.007,.274*s],[.388,.834,.006,.006,.321*s],
      [.378,.83,.009,.009,.339*s]],graphite,8,1,true);
    const x=s>0?.478:.459;
    rod(p(x,.876,.155),p(x,.918,.165),.006,aluminium);
    rod(p(x,.914,.165),p(x,.938,.165),.021,titanium,undefined,20);
    rod(p(x,.922,.165),p(x,.935,.165),.0215,gold,undefined,20);
    rod(p(x,.937,.165),p(x,.946,.165),.023,graphite,undefined,20);
    rod(p(x,.946,.165),p(x,.948,.165),.019,black,undefined,20);
  }
  if(studio){
    // Dos cuerpos del radiador. Las láminas quedan detrás del paso de rueda.
    for(const [low,high,x0,x1] of [[.183,.407,.336,.378],[.424,.667,.389,.464]]){
      const section=(t,z,d=0)=>[x0+(x1-x0)*t-.009*(z/.141)**2+d,low+t*(high-low),z];
      const strip=(t,d)=>[-.155,-.078,0,.078,.155].map(z=>section(t,z,d));
      skin([strip(1,0),strip(0,0)],black,{closed:false});
      for(let k=0;k<52;k++){
        skin([strip((k+.48)/52,.003),strip(k/52,.003)],graphite,{closed:false});
      }
      for(const s of sides) rod(section(0,s*.135,.003),section(1,s*.135,.003),.008,carbon);
      for(const t of [0,1]) rod(section(t,-.14,.004),section(t,.14,.004),.008,graphite);
    }
  }
}
