import { AlertTriangle, ArrowRight, Handshake, Package, Timer, TrendingDown, TrendingUp, UserPlus } from "lucide-react";
import { RAJ, SCANLINES, withAlpha } from "./Broadcast.jsx";
import { ManufacturerLogo } from "./ManufacturerLogo.jsx";
import { COLORS } from "../data/colors.js";
import { FACTORY_TRUST_HIGH, FACTORY_WARN_AT } from "../utils/factoryRelation.js";
import { gpsLeft } from "../utils/satelliteRelations.js";
import { tx, txj } from "../i18n/index.js";

export function trustColor(mood) {
  if (mood >= FACTORY_TRUST_HIGH) return COLORS.success;
  if (mood >= 40) return COLORS.gold;
  return COLORS.danger;
}
export function trustLabel(mood) {
  if (mood >= FACTORY_TRUST_HIGH) return tx("Plena confianza");
  if (mood >= 45) return tx("Estable");
  if (mood >= FACTORY_WARN_AT) return tx("Tensa");
  return tx("Al límite");
}

function TrustBar({ mood, target }) {
  const c = trustColor(mood);
  return (
    <div className="relative" style={{ height: 8 }}>
      <div className="absolute inset-0" style={{ background: "rgba(11,13,17,0.7)", clipPath: "polygon(4px 0, 100% 0, calc(100% - 4px) 100%, 0 100%)" }}>
        <div className="h-full transition-all duration-500" style={{ width: `${Math.max(2, mood)}%`, background: `linear-gradient(90deg, ${withAlpha(c, 0.55)}, ${c})` }} />
      </div>
      {[FACTORY_WARN_AT, FACTORY_TRUST_HIGH].map((m) => (
        <span key={m} className="absolute -top-0.5 -bottom-0.5 w-px" style={{ left: `${m}%`, background: "rgba(255,255,255,0.35)" }} />
      ))}
      {target != null && Math.abs(target - mood) >= 1 && (
        <span className="absolute -top-1 -bottom-1 w-[3px]" title={tx("Hacia dónde va")} style={{ left: `${target}%`, background: COLORS.text, opacity: 0.55, transform: "translateX(-50%) skewX(-14deg)" }} />
      )}
    </div>
  );
}

/** Lo que pide la marca ahora mismo, en una frase (también para el Despacho). */
export function factoryAsk(view) {
  const req = view?.rel?.request;
  if (!req) return null;
  if (req.type === "renewEarly") return txj("{0} quiere que renovéis antes de mitad de temporada.", view.brand);
  if (req.type === "junior") return txj("{0} os pide que subáis a {1} el año que viene.", view.brand, req.riderName);
  return txj("{0} os pide terminar por delante de {1} antes del plazo.", view.brand, view.rivalLabel);
}

function packagesText(view) {
  if (!view.hasPackages) return tx("Con la moto del año pasado no os llegan paquetes de mejoras.");
  const gps = 2 + view.packageOffset;
  return gps === 1 ? tx("Las mejoras de la marca os llegan 1 GP después que al oficial.") : txj("Las mejoras de la marca os llegan {0} GP después que al oficial.", gps);
}

/** Tarjeta de Escudería: relación de tu equipo satélite con su fábrica. */
export function FactoryRelationCard({ view, accent, onContact, onRenew, onReject, onOpenRider }) {
  const { rel, brand } = view;
  const c = trustColor(rel.mood);
  const req = rel.request;
  const warn = rel.warning;
  const d = view.target - rel.mood;
  const status = view.leaving
    ? { color: COLORS.danger, Icon: AlertTriangle, text: txj("Correréis con {0} la próxima temporada.", view.leaving) }
    : view.notRenewing
      ? { color: COLORS.danger, Icon: AlertTriangle, text: txj("{0} no os renovará: al acabar la temporada tendréis que correr con otra marca.", brand) }
      : warn
        ? { color: COLORS.danger, Icon: AlertTriangle, text: txj("Aviso: si la confianza no sube de 40 en {0} GP, {1} no os renovará.", gpsLeft(warn.deadlineRound, view.round), brand) }
        : req
          ? { color: COLORS.gold, Icon: req.type === "junior" ? UserPlus : Timer, text: `${factoryAsk(view)} ${txj("Plazo: {0} GP.", gpsLeft(req.deadlineRound, view.round))}${req.type === "results" && view.progress != null ? ` ${txj("Vais {0}{1} puntos.", view.progress >= 0 ? "+" : "−", Math.abs(view.progress))}` : ""}` }
          : null;
  return (
    <div id="factory-relation" className="relative overflow-hidden rounded-2xl" style={{ background: COLORS.panel2, border: `1px solid ${status ? withAlpha(status.color, 0.55) : COLORS.rule}` }}>
      <div className="relative flex items-center gap-3 px-3.5 pt-3 pb-2.5" style={{ background: `linear-gradient(100deg, ${withAlpha(accent, 0.35)}, transparent 75%)` }}>
        <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
        <ManufacturerLogo name={brand} accent={accent} size={40} className="relative flex-shrink-0" />
        <div className="relative min-w-0 flex-1">
          <div className="text-base sm:text-lg font-bold uppercase italic leading-tight truncate pr-1" style={{ fontFamily: RAJ }}>{txj("Relación con {0}", brand)}</div>
          <div className="text-[11px]" style={{ color: "rgba(255,255,255,0.8)" }}>{view.contractYears <= 1 ? tx("Último año de contrato") : txj("Contrato: {0} temporadas", view.contractYears)}</div>
        </div>
      </div>
      <div className="px-3.5 py-3 space-y-2.5">
        <div className="flex items-center gap-2">
          <span className="text-2xl font-bold italic leading-none tabular-nums pr-0.5" style={{ fontFamily: RAJ, color: c }}>{Math.round(rel.mood)}</span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider font-bold mb-1" style={{ fontFamily: RAJ, color: COLORS.muted }}>
              <span>{tx("Confianza de la marca")}</span>
              <span className="flex items-center gap-1" style={{ color: c }}>{trustLabel(rel.mood)}{Math.abs(d) >= 2 && (d > 0 ? <TrendingUp size={14} style={{ color: COLORS.success }} /> : <TrendingDown size={14} style={{ color: COLORS.danger }} />)}</span>
            </div>
            <TrustBar mood={rel.mood} target={view.target} />
          </div>
        </div>
        {view.parts.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {view.parts.map((p) => (
              <span key={p.key} className="text-[10px] px-1.5 py-0.5 rounded tabular-nums" style={{ background: withAlpha(p.value > 0 ? COLORS.success : COLORS.danger, 0.13), color: p.value > 0 ? COLORS.success : COLORS.danger }}>{p.label} {p.value > 0 ? "+" : "−"}{Math.abs(p.value)}</span>
            ))}
          </div>
        )}
        <div className="flex items-start gap-2 text-xs" style={{ color: COLORS.muted }}>
          <Package size={14} className="flex-shrink-0 mt-px" style={{ color: view.packageOffset < 0 ? COLORS.success : view.packageOffset > 0 ? COLORS.danger : COLORS.muted }} />
          <span>{packagesText(view)}{view.pressureLeft > 0 && view.hasPackages ? ` ${txj("Adelanto por vuestra presión: {0} GP más.", view.pressureLeft)}` : ""}</span>
        </div>
        {status && (
          <div className="flex items-start gap-2 rounded-lg px-2.5 py-2 text-xs" style={{ background: withAlpha(status.color, 0.12), border: `1px solid ${withAlpha(status.color, 0.45)}` }}>
            <status.Icon size={14} className="flex-shrink-0 mt-px" style={{ color: status.color }} />
            <span style={{ color: COLORS.text }}>{status.text}</span>
          </div>
        )}
        {req && !view.leaving && (req.type === "renewEarly" || req.type === "junior") && (
          <div className="flex gap-2">
            {req.type === "renewEarly"
              ? <button onClick={onRenew} className="flex-1 rounded-lg py-2 text-sm font-bold uppercase italic hover:brightness-110" style={{ fontFamily: RAJ, background: COLORS.success, color: "#12151A" }}>{txj("Renovar {0} temporadas", 3)}</button>
              : <button onClick={() => onOpenRider?.(req.riderId, req.riderCat)} className="flex-1 rounded-lg py-2 text-sm font-bold uppercase italic hover:brightness-110" style={{ fontFamily: RAJ, background: withAlpha(accent, 0.9), color: "#12151A" }}>{txj("Ver a {0}", req.riderName)}</button>}
            <button onClick={onReject} className="rounded-lg px-3 py-2 text-xs font-bold hover:brightness-125" title={tx("Le sentará mal")}
              style={{ fontFamily: RAJ, background: "rgba(11,13,17,0.6)", border: `1px solid ${COLORS.rule}`, color: COLORS.muted }}>{tx("Decir que no")}</button>
          </div>
        )}
        {!view.leaving && (
          <button onClick={onContact} className="w-full flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-bold uppercase italic hover:brightness-110"
            style={{ fontFamily: RAJ, background: "rgba(11,13,17,0.6)", border: `1px solid ${withAlpha(accent, 0.6)}`, color: COLORS.text }}>
            <Handshake size={15} />{txj("Hablar con {0}", brand)}<ArrowRight size={14} />
          </button>
        )}
        {!view.leaving && view.cooldown > 0 && (
          <p className="text-[11px] -mt-1 text-center" style={{ color: COLORS.muted }}>{txj("Podréis volver a pedirle algo en {0} GP.", view.cooldown)}</p>
        )}
        <p className="text-[11px] leading-snug" style={{ color: COLORS.muted }}>{txj("Con la confianza alta (más de {0}) las mejoras os llegan antes y tenéis más opciones de llevar la cliente-top. Apretar a la marca, decirle que no o hablar con otras marcas la baja; por debajo de {1} os avisa, y si no mejora no os renueva.", FACTORY_TRUST_HIGH, FACTORY_WARN_AT)}</p>
      </div>
    </div>
  );
}
