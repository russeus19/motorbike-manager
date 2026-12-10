import { COLORS } from "../data/colors.js";
import { withAlpha } from "./Broadcast.jsx";
import { tx } from "../i18n/index.js";

/* Esquema lateral de la moto para el box de los test: la zona de lo que
 * estás decidiendo se ilumina. La imagen (public/assets/ui/bike_schematic.webp,
 * hecha con Higgsfield) y las zonas comparten el mismo marco de 1376×768;
 * la imagen está recortada a (70,30)–(1310,730), igual que el viewBox. */

const IMG = "/assets/ui/bike_schematic.webp";

const ZONES = {
  motor: { label: () => tx("Motor"), polys: ["640,400 700,360 760,322 860,310 885,330 880,470 850,560 760,595 650,575 625,490"] },
  chasis: { label: () => tx("Chasis"), polys: ["585,378 880,205 925,215 945,250 900,290 720,372 662,420 640,530 590,530 572,470"] },
  aero: { label: () => tx("Carenado"), polys: ["935,95 972,45 1060,120 1150,230 1170,300 1120,315 1060,310 1000,270 960,240 918,212", "500,590 560,558 840,555 900,480 932,420 940,622 920,634 500,620"] },
  electronica: { label: () => tx("Centralita"), rects: [[482, 280, 96, 85]] },
  deposito: { label: () => tx("Depósito"), polys: ["598,205 640,172 700,160 880,170 897,190 870,215 700,290 650,305 600,252"] },
  susp: { label: () => tx("Suspensiones"), polys: ["993,232 1028,226 1098,540 1062,556"], rects: [[902, 300, 46, 182], [485, 440, 90, 65]] },
  freno: { label: () => tx("Frenos"), circles: [[1115, 540, 72], [268, 528, 30]], rects: [[1018, 500, 60, 68]] },
  neumaticos: { label: () => tx("Neumáticos"), rings: [[250, 527, 163], [1115, 540, 172]] },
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
      {(z.rings || []).map(([cx, cy, r], i) => (
        // El neumático es el anillo exterior de la rueda
        <circle key={`g${i}`} cx={cx} cy={cy} r={r - 14} fill="none" stroke={stroke === "none" ? "transparent" : stroke} strokeWidth={30} strokeDasharray={dash} onClick={onClick} style={{ cursor: onClick ? "pointer" : "default", pointerEvents: "stroke" }} />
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
