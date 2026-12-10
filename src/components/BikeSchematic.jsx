import { COLORS } from "../data/colors.js";
import { withAlpha } from "./Broadcast.jsx";
import { tx } from "../i18n/index.js";

/* Esquema lateral de la moto para el box de los test: la zona de lo que
 * estás decidiendo se ilumina. La imagen (public/assets/ui/bike_schematic.webp,
 * hecha con Higgsfield) y las zonas comparten el mismo marco de 1376×768;
 * la imagen está recortada a (70,30)–(1310,730), igual que el viewBox. */

const IMG = "/assets/ui/bike_schematic.webp";

const ZONES = {
  motor: { label: () => tx("Motor"), polys: ["640,420 665,395 700,378 735,345 780,330 820,318 860,322 875,345 870,420 860,460 850,500 840,540 800,555 720,560 660,550 640,520"] },
  chasis: { label: () => tx("Chasis"), polys: ["585,385 640,355 700,318 800,262 880,215 910,205 950,230 955,258 900,285 800,305 745,335 710,380 668,415 655,470 655,545 600,548 585,500", "235,512 300,490 345,420 372,420 470,455 590,500 585,540 495,588 420,575 330,555 240,545"] },
  aero: { label: () => tx("Carenado"), polys: ["935,97 975,45 1060,135 1150,235 1172,300 1160,330 1115,343 1075,322 1040,298 1000,262 990,215 992,170 945,135", "495,595 560,562 700,560 840,552 875,500 905,440 925,420 935,625 920,633 500,620", "945,345 967,350 997,362 995,375 945,415 932,410 955,380"] },
  electronica: { label: () => tx("Centralita"), polys: ["500,282 572,295 580,335 562,372 485,350 482,320"] },
  deposito: { label: () => tx("Depósito"), polys: ["592,235 598,205 615,185 650,170 720,163 870,165 888,175 895,190 870,205 780,250 700,295 680,305 650,300 625,262 600,250"] },
  susp: { label: () => tx("Suspensiones"), polys: ["988,288 1004,330 1042,432 1068,500 1090,550 1120,550 1126,505 1090,428 1050,328 1036,280", "915,300 945,305 935,400 918,480 895,478 905,400", "485,445 520,435 575,440 580,500 540,510 490,480"] },
  freno: { label: () => tx("Frenos"), polys: ["1015,500 1080,500 1080,580 1015,580", "250,565 300,565 300,595 250,595"], circles: [[1115, 540, 92], [272, 525, 55]] },
  neumaticos: { label: () => tx("Neumáticos"), rings: [[271, 526, 155, 58], [1116, 537, 150, 44]] },
};

/** Zona de la moto que corresponde a cada fila del montaje. */
export const ROW_ZONE = { motor: "motor", aero: "aero", chasis: "chasis", freno: "freno", electronica: "electronica", map: "electronica", susp: "susp", tyre: "neumaticos", run: "deposito" };

function Shape({ zone, fill, stroke, strokeWidth, dash, onClick }) {
  const z = ZONES[zone];
  const common = { fill, stroke, strokeWidth, strokeDasharray: dash, strokeLinejoin: "round", onClick, style: { cursor: onClick ? "pointer" : "default" } };
  return (
    <g>
      {(z.polys || []).map((p, i) => <polygon key={`p${i}`} points={p} {...common} />)}
      {(z.rects || []).map(([x, y, w, h], i) => <rect key={`r${i}`} x={x} y={y} width={w} height={h} rx={10} {...common} />)}
      {(z.circles || []).map(([cx, cy, r], i) => <circle key={`c${i}`} cx={cx} cy={cy} r={r} {...common} />)}
      {(z.rings || []).map(([cx, cy, r, w], i) => (
        // El neumático es el anillo exterior de la rueda (radio medio y ancho)
        <circle key={`g${i}`} cx={cx} cy={cy} r={r} fill="none" stroke={stroke === "none" ? "transparent" : stroke} strokeWidth={w} strokeDasharray={dash} onClick={onClick} style={{ cursor: onClick ? "pointer" : "default", pointerEvents: "stroke" }} />
      ))}
    </g>
  );
}

/**
 * @param active   zona iluminada (la fila que estás decidiendo)
 * @param marked   zonas con pieza nueva montada (en dorado)
 * @param tyreColor color del compuesto elegido
 * @param whole    toda la moto (la moto del año que viene, en Valencia)
 * @param onZone   al tocar una zona
 */
export function BikeSchematic({ active, marked = [], tyreColor, whole = false, accent = "#E10600", onZone }) {
  const lit = (z) => whole || active === z;
  return (
    <div className="relative">
      <svg viewBox="70 30 1240 700" className="w-full h-auto block" role="img" aria-label={tx("Esquema de la moto")}>
        <defs>
          <filter id="bike-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="9" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <image href={IMG} x="70" y="30" width="1240" height="700" opacity={active || whole ? 0.72 : 0.9} />
        {/* Neumáticos: siempre con el color del compuesto, más vivo si se está decidiendo */}
        {tyreColor && <Shape zone="neumaticos" fill="none" stroke={withAlpha(tyreColor, lit("neumaticos") ? 0.75 : 0.28)} strokeWidth={4} />}
        {/* Piezas nuevas montadas */}
        {marked.filter((z) => ZONES[z] && !lit(z)).map((z) => <Shape key={`m${z}`} zone={z} fill={withAlpha(COLORS.gold, 0.12)} stroke={withAlpha(COLORS.gold, 0.85)} strokeWidth={4} dash="14 10" />)}
        {/* La zona que estás decidiendo */}
        <g filter="url(#bike-glow)">
          {Object.keys(ZONES).filter((z) => lit(z) && (z !== "neumaticos" || !tyreColor)).map((z) => <Shape key={`a${z}`} zone={z} fill={withAlpha(accent, 0.3)} stroke={accent} strokeWidth={6} />)}
        </g>
        {/* Zonas que se pueden tocar */}
        {onZone && Object.keys(ZONES).map((z) => <Shape key={`h${z}`} zone={z} fill="transparent" stroke="none" strokeWidth={0} onClick={() => onZone(z)} />)}
      </svg>
      {active && !whole && ZONES[active] && (
        <span className="absolute left-1 top-1 text-[10px] font-bold uppercase italic px-1.5 py-0.5 rounded" style={{ background: withAlpha(accent, 0.85), color: "#fff" }}>{ZONES[active].label()}</span>
      )}
    </div>
  );
}
