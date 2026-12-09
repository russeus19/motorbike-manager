import { ArrowRight, Hammer, PackageCheck, TrendingDown, TrendingUp, X } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { BIKE_LABELS } from "../data/bikeAreas.js";
import { WAREHOUSE_LABELS } from "../data/warehouseParts.js";
import { AREA_TO_WAREHOUSE_PART, partFeelDelta } from "../utils/bikeDevelopment.js";
import { BroadcastAlert, BroadcastModal, RAJ, SlantButton, SlantTag, withAlpha } from "./Broadcast.jsx";
import { tx, txj } from "../i18n/index.js";

const GOOD = "#4CAF7D";

/** Antes → después de un área, con la diferencia grande; igual para la
 * mejora y para la contrapartida, solo cambian el color y la flecha. */
function BeforeAfterRow({ label, before, after, positive }) {
  const clampedAfter = Math.max(1, Math.min(99, after));
  const color = positive ? GOOD : COLORS.danger;
  const Icon = positive ? TrendingUp : TrendingDown;
  return (
    <div className="relative overflow-hidden rounded-xl pl-4 pr-3 py-3 mb-2"
      style={{ background: `linear-gradient(115deg, ${withAlpha(color, 0.2)}, rgba(11,13,17,0.6) 70%)`, border: `1px solid ${withAlpha(color, 0.5)}` }}>
      <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: color }} />
      <div className="flex items-center gap-3">
        <Icon size={20} style={{ color }} className="flex-shrink-0" />
        <span className="flex-1 min-w-0 text-base font-bold uppercase italic truncate pr-1" style={{ fontFamily: RAJ }}>{label}</span>
        <span className="flex items-center gap-1.5 flex-shrink-0 font-bold italic" style={{ fontFamily: RAJ }}>
          <span className="text-lg" style={{ color: COLORS.muted }}>{before}</span>
          <ArrowRight size={14} style={{ color: COLORS.muted }} />
          <span className="text-2xl leading-none" style={{ color: COLORS.text }}>{clampedAfter}</span>
          <span className="text-2xl leading-none pl-1 pr-0.5" style={{ color }}>{positive ? "+" : "−"}{Math.abs(clampedAfter - before)}</span>
        </span>
      </div>
      <div className="relative h-1.5 rounded-full w-full mt-2.5" style={{ background: COLORS.rule }}>
        <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(before, clampedAfter)}%`, background: "rgba(255,255,255,0.35)" }} />
        <div className="absolute inset-y-0 rounded-full transition-all duration-500" style={{ left: `${Math.min(before, clampedAfter)}%`, width: `${Math.abs(clampedAfter - before)}%`, background: color }} />
      </div>
    </div>
  );
}

export function BikePackageModal({ pkg, playerTeam, accent, onClose, onAccept, onDiscard }) {
  if (!pkg) return null;
  const color = accent || COLORS.gold;
  const gainAreaBefore = playerTeam.bike[pkg.area];
  const gainAreaAfter = gainAreaBefore + pkg.gain;
  const hasDownside = !!pkg.downsideArea;
  const downsideAreaBefore = hasDownside ? playerTeam.bike[pkg.downsideArea] : null;
  const downsideAreaAfter = hasDownside ? downsideAreaBefore - pkg.downsideAmount : null;

  const part = AREA_TO_WAREHOUSE_PART[pkg.area];
  const stock = playerTeam.warehouse?.[part]?.stock ?? 0;
  const readyToInstall = stock >= 2;

  const header = (
    <div className="flex items-start gap-3 px-4 sm:px-5 pt-5 pb-4">
      <div className="min-w-0 flex-1">
        <SlantTag color={withAlpha(color, 0.9)} textColor="#fff"><PackageCheck size={11} />{txj("Resultado del desarrollo: {0}", tx(pkg.tier))}</SlantTag>
        <h3 className="mt-2 text-2xl sm:text-3xl font-bold uppercase italic leading-none tracking-tight pr-1" style={{ fontFamily: RAJ }}>{txj("Nuevo paquete de {0}", BIKE_LABELS[pkg.area])}</h3>
      </div>
      <button onClick={onClose} aria-label={tx("Cerrar")} className="p-1.5 rounded-full flex-shrink-0 hover:brightness-150" style={{ background: "rgba(11,13,17,0.7)", color: COLORS.text, border: `1px solid ${COLORS.rule}` }}><X size={16} /></button>
    </div>
  );
  const footer = (
    <div className="grid grid-cols-2 gap-2">
      <SlantButton variant="ghost" size="md" color={COLORS.muted} onClick={onDiscard}>{tx("Descartar")}</SlantButton>
      <SlantButton size="md" color={color} onClick={onAccept}>{readyToInstall ? <><PackageCheck size={16} />{tx("Instalar")}</> : <><Hammer size={16} />{tx("Aceptar y fabricar")}</>}</SlantButton>
    </div>
  );

  return (
    <BroadcastModal onClose={onClose} header={header} footer={footer} color={color} maxWidth="max-w-md" zIndex={70} maxHeight="85vh">
      <BeforeAfterRow label={BIKE_LABELS[pkg.area]} before={gainAreaBefore} after={gainAreaAfter} positive={pkg.gain >= 0} />
      {pkg.gain < 0 ? (
        <div className="mb-2"><BroadcastAlert color={COLORS.danger} Icon={TrendingDown}><span style={{ color: COLORS.text }}>{tx("Paso atrás: en los test la pieza nueva va peor que la que llevas. Lo normal es descartarla.")}</span></BroadcastAlert></div>
      ) : pkg.gain === 0 ? (
        <div className="mb-2"><BroadcastAlert color={COLORS.gold} Icon={TrendingDown}><span style={{ color: COLORS.text }}>{tx("La pieza no funciona: en los test no mejora a la que llevas. No merece la pena fabricarla.")}</span></BroadcastAlert></div>
      ) : hasDownside ? (
        <BeforeAfterRow label={BIKE_LABELS[pkg.downsideArea]} before={downsideAreaBefore} after={downsideAreaAfter} positive={false} />
      ) : (
        <div className="mb-2"><BroadcastAlert color={GOOD} Icon={TrendingUp}><span style={{ color: COLORS.text }}>{tx("Paquete limpio: no ha traído ninguna contrapartida a otras áreas.")}</span></BroadcastAlert></div>
      )}
      {(playerTeam.riders || []).filter((r) => !r.onLoan).map((r) => {
        const d = partFeelDelta(r, pkg.area, pkg.gain);
        const tone = d >= 2 ? GOOD : d <= -2 ? COLORS.danger : COLORS.muted;
        const text = d >= 2 ? txj("A {0} le gustará: encaja con su estilo.", r.name) : d <= -2 ? txj("A {0} no le convence: aleja la moto de su estilo.", r.name) : txj("A {0} le da igual.", r.name);
        return <p key={r.id} className="text-xs mt-1.5 flex items-center gap-1.5" style={{ color: tone }}>{d >= 2 ? <TrendingUp size={12} /> : d <= -2 ? <TrendingDown size={12} /> : <ArrowRight size={12} />}{text}</p>;
      })}
      <p className="text-xs mt-3" style={{ color: COLORS.muted }}>
        {readyToInstall
          ? tx("Hay piezas de {0} suficientes en el almacén para instalarlo en las dos motos ahora mismo.", WAREHOUSE_LABELS[part])
          : tx("Necesitarás fabricar piezas de {0} para las dos motos — al aceptar, se pondrán en fabricación y se instalará automáticamente en cuanto estén listas.", WAREHOUSE_LABELS[part])}
      </p>
    </BroadcastModal>
  );
}
