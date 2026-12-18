import { BufferAttribute, MathUtils, Vector2 } from "three";

const { smoothstep, lerp } = MathUtils;
const v = (x,y) => new Vector2(x,y);
const hip = v(-.36,.91), shoulder = v(.054,1.045), wrist = v(.235,.866);
const elbow = v(.02,.796), head = v(.225,1.142);
const knee = v(-.031,.641), ankle = v(-.351,.481);

// Resolver el codo con dos segmentos de longitud fija y la mano en el manillar.
function raisedElbow(origin) {
  const d = wrist.clone().sub(origin);
  const a = shoulder.distanceTo(elbow), b = wrist.distanceTo(elbow);
  const l = d.length(), along = (a*a - b*b + l*l) / (2*l);
  const down = Math.sqrt(Math.max(0, a*a - along*along));
  d.normalize();
  return origin.clone().addScaledVector(d,along).addScaledVector(v(d.y,-d.x),down);
}

// El tobillo baja a 171 mm, con la punta de la bota a 1–7 mm de la pista
// en las tres mallas. La cinemática mantiene las longitudes de ambos huesos
// y abre el apoyo para salvar las estriberas al levantar los pies.
export const footAngles = { thigh:-.52743828, shin:.70675276, boot:-.30 };
export const gridLeg = `
      mat2 swing(float angle) {
        float c = cos(angle), s = sin(angle);
        return mat2(c,s,-s,c);
      }
      vec3 gridDelta(vec3 p, float part, float side, float t, out float angle) {
        vec2 hip = vec2(-.375,.881);
        vec2 knee = vec2(-.031,.641);
        vec2 ankle = vec2(-.351,.481);
        // Primero sube el pie del cambio. Las dos suelas están apoyadas
        // mientras espera el piloto y las dos vuelven al estribo al rodar.
        t = clamp(t + side * .53*t*(1.0-t), 0.0, 1.0);
        float thigh = ${footAngles.thigh}*t, shin = ${footAngles.shin}*t;
        float reach = .102*t + .054*sin(3.141593*t);
        float spread = .055*t;
        vec2 dst;
        if (part < 1.5) {
          angle = thigh;
          dst = hip + swing(thigh)*(p.xy-hip);
          spread *= 1.0-smoothstep(knee.y,hip.y,p.y);
        } else {
          vec2 bend = hip + swing(thigh)*(knee-hip);
          if (part < 2.5) {
            angle = shin;
            dst = bend + swing(shin)*(p.xy-knee);
            spread = mix(reach,spread,smoothstep(ankle.x,knee.x,p.x));
          } else {
            angle = ${footAngles.boot}*t;
            dst = bend + swing(shin)*(ankle-knee) + swing(angle)*(p.xy-ankle);
            spread = reach;
          }
        }
        return vec3(dst-p.xy,side*spread);
      }
`;

// La cuarta componente guarda el ángulo de la normal. El signo de la
// etiqueta indica el lado y el múltiplo de cuatro identifica el segmento.
export function addBrakePose(geometry,grid=false) {
  const { position } = geometry.attributes;
  const delta = new BufferAttribute(new Float32Array(position.count * 4),4);
  const lift = .424;
  const high = p => p.clone().rotateAround(hip,lift);
  const raised = high(shoulder), joint = raisedElbow(raised);
  const angle = (a,b) => Math.atan2(b.y-a.y,b.x-a.x);
  const pushed = knee.clone().add(v(.044,.045));
  const extended = ankle.clone().rotateAround(knee,.81).add(pushed).sub(knee);
  const bones = {
    torso: [hip,hip,lift],
    helmet: [head,high(head),.18],
    arm: [shoulder,raised,angle(raised,joint)-angle(shoulder,elbow)],
    forearm: [wrist,wrist,angle(joint,wrist)-angle(elbow,wrist)],
    thigh: [knee,pushed,.135,.102],
    shin: [knee,pushed,.81,.102],
    boot: [ankle,extended,-.18,.228],
  };
  const parts = geometry.userData.parts;
  const target = new Vector2();
  parts.forEach(({name,side,start},j) => {
    const end = parts[j+1]?.start ?? position.count;
    const [pivot,anchor,rotation,out] = bones[name];
    const part = !grid ? 1 : name === "boot" ? 3 : name === "shin" ? 2 : 1;
    for (let i=start;i<end;i++) {
      const x=position.getX(i), y=position.getY(i);
      target.set(x,y).rotateAround(pivot,rotation).add(anchor).sub(pivot);
      let weight = 1, spread = out || 0;
      if (name === "forearm") weight = 1-smoothstep(x,.167,.249);
      if (name === "torso") weight = smoothstep(x,-.38,-.16);
      if (name === "thigh") weight = 1-smoothstep(y,.668,.904);
      if (name === "shin") spread += .126*(1-smoothstep(x,ankle.x,knee.x));
      delta.setXYZW(i,(target.x-x)*weight,(target.y-y)*weight,side*spread*weight,
        rotation*weight + (out ? side*part*4 : 0));
    }
  });
  geometry.setAttribute("brakeDelta",delta);
}

// Perfil visual por distancia. Se interpola la misma pose al pausar, buscar
// o acelerar la reproducción, sin depender de la frecuencia de fotogramas.
export function ridingProfile({ n, lengthM, speeds, signedCurvature }) {
  const rise = new Float32Array(n), foot = new Float32Array(n);
  const ds = lengthM/n;
  const width = Math.max(1,Math.round(20/ds));
  if (speeds && signedCurvature) for (let i=0;i<n;i++) {
    const speed = speeds[i];
    const before = speeds[(i-width+n)%n], after = speeds[(i+width)%n];
    const decel = (before*before-after*after)/(4*width*ds);
    rise[i] = smoothstep(decel,1,12);
    // El piloto saca el pie solo en frenadas fuertes, hacia el siguiente viraje.
    let turn = 0;
    for (let j=1;j<=6;j++) turn += signedCurvature[(i+width*j)%n]*(7-j);
    foot[i] = Math.sign(turn) * smoothstep(Math.abs(turn),.004,.036)
      * smoothstep(decel,7,12) * smoothstep(speed,33,49);
  }
  // Repartir el gesto entre varios tramos, también a ambos lados de meta.
  const blend = values => values.map((value,i) => (
    values[(i+n-2)%n]+4*values[(i+n-1)%n]+6*value+4*values[(i+1)%n]+values[(i+2)%n]
  ) / 16);
  const torso = blend(rise), inside = blend(foot);
  return (row,tilt,out) => {
    if (row.tuck!=null) return out.set(.38*row.tuck,0,row.support);
    if (row.status !== "running" || row.pitBlend) {
      return out.set(row.status === "crashed" ? 0 : row.status === "grid" ? .2 : .52,0,0);
    }
    const f = (((row.trackProgress ?? row.progress) % 1 + 1) % 1)*n;
    const i = Math.floor(f)%n, next = (i+1)%n, t = f-Math.floor(f);
    const lean = Math.abs(tilt);
    return out.set(lerp(torso[i],torso[next],t)*(1-.86*smoothstep(lean,.18,.81)),
      lerp(inside[i],inside[next],t)*(1-smoothstep(lean,.025,.34)),0);
  };
}
