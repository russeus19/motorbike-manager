import { useEffect, useState } from "react";
import { Briefcase, Trophy } from "lucide-react";
import { CountryFlag } from "./CountryFlag.jsx";
import { Panel } from "./UIPrimitives.jsx";
import { attrColor } from "./RiderProfileStats.jsx";
import { COLORS } from "../data/colors.js";
import { CATEGORY_DATA } from "../data/categories.js";
import { retryOriginal, webpOf } from "../utils/imageSrc.js";
import { ATTR_MAX, MANAGER_ATTRS, backgroundLabel, managerAttrHint, managerAttrLabel, nationLabel, xpToNext } from "../utils/managerProfile.js";
import { tx, txj, ordinal } from "../i18n/index.js";

const DISPLAY = { fontFamily: "Rajdhani, sans-serif" };
const DEFAULT_PHOTO = "/assets/riders/default.png";

/** Color de un atributo (0–99, la misma escala que pilotos y técnicos). */
export const managerAttrColor = (v) => attrColor(v);

/** `transparent`: la cara recortada sin recuadro ni fondo */
export function ManagerPhoto({ photo, size = 56, radius = 10, border = null, transparent = false }) {
  const [src, setSrc] = useState(photo ? webpOf(photo) : DEFAULT_PHOTO);
  useEffect(() => { setSrc(photo ? webpOf(photo) : DEFAULT_PHOTO); }, [photo]);
  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      style={{ width: size, height: size, objectFit: transparent ? "contain" : "cover", borderRadius: radius, flexShrink: 0, border: border ? `2px solid ${border}` : undefined, background: transparent ? "transparent" : COLORS.panel2 }}
      onError={() => {
        if (retryOriginal(src, photo, setSrc)) return;
        if (src !== DEFAULT_PHOTO) setSrc(DEFAULT_PHOTO);
      }}
    />
  );
}

/** Barra de un atributo 0–99. Con `base`, lo que pasa de ahí (los
 * puntos libres) se pinta en dorado. */
export function ManagerAttrBar({ value, base = null, height = 6 }) {
  const color = managerAttrColor(value);
  const split = base != null && base < value;
  const baseW = ((split ? base : value) / ATTR_MAX) * 100;
  return (
    <div className="relative w-full overflow-hidden" style={{ height: Math.max(height, 4), background: "rgba(255,255,255,0.06)", clipPath: height >= 5 ? "polygon(4px 0, 100% 0, calc(100% - 4px) 100%, 0 100%)" : undefined, borderRadius: height >= 5 ? 0 : 9999 }}>
      <div className="absolute inset-y-0 left-0" style={{ width: `${baseW}%`, background: `linear-gradient(90deg, ${color}88, ${color})` }} />
      {split && <div className="absolute inset-y-0" style={{ left: `${baseW}%`, width: `${((value - base) / ATTR_MAX) * 100}%`, background: COLORS.gold }} />}
    </div>
  );
}

/** Rejilla compacta de los seis atributos (tarjetas de selección). */
export function ManagerAttrMini({ attrs }) {
  return (
    <div className="grid grid-cols-3 gap-x-3 gap-y-1.5">
      {MANAGER_ATTRS.map((k) => (
        <div key={k} className="min-w-0">
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-[10px] truncate" style={{ color: COLORS.muted }}>{managerAttrLabel(k)}</span>
            <span className="text-xs font-bold leading-none" style={{ ...DISPLAY, color: managerAttrColor(attrs?.[k] ?? 0) }}>{attrs?.[k] ?? "—"}</span>
          </div>
          <ManagerAttrBar value={attrs?.[k] ?? 0} height={3} />
        </div>
      ))}
    </div>
  );
}

/** Una línea con lo más destacado del palmarés. */
export function palmaresSummary(p) {
  if (!p || !p.seasons) return tx("Sin temporadas todavía");
  const titles = (p.riderTitles || 0) + (p.teamTitles || 0);
  const parts = [txj("{0} temp.", p.seasons)];
  if (titles) parts.push(txj("{0} títulos", titles));
  if (p.wins) parts.push(txj("{0} victorias", p.wins));
  if (p.games) parts.push(txj("{0} partidas", p.games));
  return parts.join(" · ");
}

/** "Mi Perfil": ficha del mánager de esta partida. */
export function ManagerProfilePanel({ manager, accent, hideHeader = false }) {
  if (!manager) return null;
  const p = manager.palmares || {};
  const titles = (p.riderTitles || 0) + (p.teamTitles || 0);
  const stats = [
    [tx("Temporadas"), p.seasons || 0],
    [tx("Títulos"), titles],
    [tx("Victorias"), p.wins || 0],
    [tx("Podios"), p.podiums || 0],
  ];
  return (
    <Panel title={hideHeader ? tx("Atributos y palmarés") : tx("Mánager")} icon={Briefcase} accent={accent}>
      {!hideHeader && <div className="flex items-center gap-3 mb-4">
        <ManagerPhoto photo={manager.photo} size={72} radius={12} border={accent} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            {manager.nat && <CountryFlag nat={manager.nat} width={22} />}
            <h3 className="text-xl font-bold truncate leading-tight" style={DISPLAY}>{manager.name}</h3>
          </div>
          <p className="text-xs mt-1" style={{ color: COLORS.muted }}>{txj("{0} · {1} años · {2}", backgroundLabel(manager.background), manager.age, nationLabel(manager.nat))}</p>
          {p.bestPosition && (
            <p className="text-xs mt-0.5" style={{ color: COLORS.muted }}>{txj("Mejor resultado: {0} en {1}", ordinal(p.bestPosition.position), CATEGORY_DATA[p.bestPosition.category]?.label || "")}</p>
          )}
        </div>
      </div>}

      <div className="space-y-2.5 mb-4">
        {MANAGER_ATTRS.map((k) => {
          const v = manager.attrs?.[k] ?? 0;
          const xp = manager.xp?.[k] || 0;
          return (
            <div key={k}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[13px] font-semibold" style={{ color: COLORS.text }}>{managerAttrLabel(k)}</span>
                <span className="text-lg font-bold italic tabular-nums leading-none" style={{ ...DISPLAY, color: managerAttrColor(v) }}>{v}</span>
              </div>
              <ManagerAttrBar value={v} />
              <div className="flex items-center justify-between gap-2 mt-0.5">
                <span className="text-[11px]" style={{ color: COLORS.muted }}>{managerAttrHint(k)}</span>
                {v < ATTR_MAX && (
                  <span className="text-[11px] font-semibold tabular-nums flex-shrink-0" style={{ color: COLORS.muted }} title={tx("Experiencia para el siguiente punto")}>{txj("Exp. {0}/{1}", Math.floor(xp), xpToNext(v))}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {!hideHeader && <div className="grid grid-cols-4 gap-2 mb-3">
        {stats.map(([label, v]) => (
          <div key={label} className="rounded-lg px-2 py-2 text-center" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
            <div className="text-xl font-bold leading-none" style={{ ...DISPLAY, color: label === tx("Títulos") && v ? COLORS.gold : COLORS.text }}>{v}</div>
            <div className="text-[10px] mt-1" style={{ color: COLORS.muted }}>{label}</div>
          </div>
        ))}
      </div>}
      {(p.teams || []).length > 0 && (
        <div className="space-y-1">
          {[...p.teams].sort((a, b) => b.seasons - a.seasons).map((t) => (
            <div key={`${t.category}-${t.name}`} className="flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs" style={{ background: COLORS.panel2 }}>
              <span className="truncate" style={{ color: COLORS.text }}>{t.name}</span>
              <span className="flex-shrink-0 font-semibold" style={{ color: COLORS.muted }}>{txj("{0} · {1} temp.", CATEGORY_DATA[t.category]?.label || t.category, t.seasons)}</span>
            </div>
          ))}
        </div>
      )}
      <p className="text-[11px] mt-3 flex items-center gap-1.5" style={{ color: COLORS.muted }}>
        <Trophy size={12} /> {tx("Este es el palmarés de esta partida; el de todas tus partidas con este mánager está en su ficha. Los atributos crecen con la experiencia al final de cada temporada.")}
      </p>
    </Panel>
  );
}
