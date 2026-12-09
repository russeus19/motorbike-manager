import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { ATTRS } from "../data/attributes.js";
import { COLORS } from "../data/colors.js";
import { PRESTIGE_SCALE_MAX } from "../data/categoryPrestigeConfig.js";
import { MORALE_TIERS, MORALE_PART_LABELS, BLAME_LABELS, moraleTierInfo, expectationBand } from "../utils/riderMorale.js";
import { tx, txj } from "../i18n/index.js";
import { TALK_KINDS, talkLabel, talkHint, reactionText, talkedThisGp, promiseStatusText } from "../utils/riderTalks.js";
import { gx } from "../utils/riderGender.js";
import { bikeConfidenceNow, confidenceCeiling, confidenceLabel, styleLabel, bikeCharacterLabel, fitLabel } from "../utils/bikeConfidence.js";

/*
 * Piezas visuales de la ficha del piloto (pestaña "Datos personales"):
 * anillos de media/potencial, prestigio, moral con su desglose, forma
 * reciente, objetivo de la temporada y atributos (hexágono + barras).
 * Mismo lenguaje que el resto del juego: fondo oscuro, Rajdhani para
 * las cifras y el dorado como acento.
 */

const DISPLAY = { fontFamily: "Rajdhani, sans-serif" };
const GOOD = "#4CAF7D";
const BAD = "#D64545";

/* Color de un atributo según su nivel. */
export function attrColor(v) {
  if (v >= 90) return "#E3A427"; // élite
  if (v >= 80) return "#C9B458"; // muy bueno
  if (v >= 70) return "#7FA39A"; // bueno
  return "#6B7280"; // flojo
}

export function Ring({ value, max = 100, color, size = 76, children }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, value / max));
  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0" style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={COLORS.rule} strokeWidth="5" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round"
          strokeDasharray={`${c * f} ${c}`} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

/* Prestigio en palabras */
function prestigeLevel(p, rider) {
  if (p >= 175) return tx("Leyenda");
  if (p >= 140) return tx("Estrella");
  if (p >= 100) return tx("Referente");
  if (p >= 60) return gx(rider, "Consolidado", "Consolidada");
  return tx("Promesa");
}

/** Media, potencial y prestigio. */
export function HeadlineStats({ rider, overall, knowsPotential, isOwnRider, scoutReport, accent }) {
  const pa = rider.pa;
  const atCeiling = knowsPotential && isOwnRider && Number.isFinite(pa) && pa <= overall;
  const prestige = Number.isFinite(rider.prestige) ? rider.prestige : null;
  return (
    <div className="grid grid-cols-3 gap-3 mb-5">
      <div className="flex flex-col items-center text-center">
        <Ring value={overall} color={accent}>
          <span className="text-3xl font-bold leading-none" style={{ ...DISPLAY, color: accent }}>{overall}</span>
        </Ring>
        <span className="text-xs mt-1.5" style={{ color: COLORS.muted }}>{tx("Media")}</span>
      </div>
      <div className="flex flex-col items-center text-center">
        {!knowsPotential ? (
          <Ring value={0} color={COLORS.muted}>
            <span className="text-3xl font-bold leading-none" style={{ ...DISPLAY, color: COLORS.muted }}>?</span>
          </Ring>
        ) : atCeiling ? (
          <Ring value={overall} color="#8B92A0">
            <span className="text-[11px] font-semibold leading-tight px-2" style={{ color: COLORS.text }}>{tx("En su techo")}</span>
            <span className="text-[9px] leading-tight mt-0.5" style={{ color: COLORS.muted }}>{tx("en declive")}</span>
          </Ring>
        ) : (
          <Ring value={isOwnRider ? pa : scoutReport.potentialRange[1]} color={COLORS.ice}>
            <span className="font-bold leading-none" style={{ ...DISPLAY, color: COLORS.text, fontSize: isOwnRider ? 30 : 20 }}>
              {isOwnRider ? pa : `${scoutReport.potentialRange[0]}–${scoutReport.potentialRange[1]}`}
            </span>
          </Ring>
        )}
        <span className="text-xs mt-1.5" style={{ color: COLORS.muted }}>{tx("Potencial")}</span>
      </div>
      <div className="flex flex-col items-center text-center">
        <Ring value={prestige ?? 0} max={PRESTIGE_SCALE_MAX} color="#B98AE0">
          <span className="text-2xl font-bold leading-none" style={{ ...DISPLAY, color: COLORS.text }}>{prestige ?? "—"}</span>
          {prestige != null && <span className="text-[10px] leading-none mt-1" style={{ color: "#B98AE0" }}>{prestigeLevel(prestige, rider)}</span>}
        </Ring>
        <span className="text-xs mt-1.5" style={{ color: COLORS.muted }}>{tx("Prestigio")}</span>
      </div>
    </div>
  );
}

export function SectionTitle({ children, right, color = COLORS.gold }) {
  // Mismo rótulo de sección que el resto de pantallas de retransmisión
  return (
    <div className="flex items-center gap-2 mb-2.5">
      <span className="h-4 w-1.5 flex-shrink-0" style={{ background: color, transform: "skewX(-18deg)" }} />
      <h4 className="text-sm font-bold uppercase italic tracking-wider flex-shrink-0" style={{ ...DISPLAY, color: COLORS.text }}>{children}</h4>
      <div className="flex-1 h-px" style={{ background: `linear-gradient(90deg, ${COLORS.rule}, transparent)` }} />
      {right}
    </div>
  );
}

/* Bloque plegable de la ficha: de primeras, el rótulo y la barra; al
   pulsarlo, el detalle. */
function CollapsibleMeter({ title, value, valueColor, bar, open, onToggle, children }) {
  return (
    <div className="mb-5">
      <button type="button" onClick={onToggle} aria-expanded={open} className="block w-full text-left">
        <SectionTitle right={(
          <span className="flex items-center gap-1 flex-shrink-0">
            <span className="text-sm font-bold" style={{ ...DISPLAY, color: valueColor }}>{value}</span>
            {open ? <ChevronUp size={16} style={{ color: COLORS.muted }} /> : <ChevronDown size={16} style={{ color: COLORS.muted }} />}
          </span>
        )}>
          {title}
        </SectionTitle>
        {bar}
      </button>
      {open && <div className="mt-2.5">{children}</div>}
    </div>
  );
}

/** Moral: medidor de 5 niveles; desplegado, qué la está moviendo. */
export function MoralePanel({ rider, knowsMorale, isOwnRider }) {
  const tiersLowToHigh = [...MORALE_TIERS].reverse();
  const current = moraleTierInfo(rider.moraleState?.tier);
  const idx = tiersLowToHigh.findIndex((t) => t.key === current.key);
  const parts = isOwnRider ? rider.moraleState?.parts : null;
  const last = (rider.recentResults || []).slice(-1)[0];
  const blame = isOwnRider ? [...new Set([...(last?.crashed && last.cause && last.cause !== "crash" ? ["mechanical"] : []), ...(last?.blame || [])])] : [];
  const [open, setOpen] = useState(false);
  const bar = (
    <div className="grid grid-cols-5 gap-1">
      {tiersLowToHigh.map((t, i) => (
        <div key={t.key} className="h-2 rounded-sm" style={{ background: knowsMorale && i <= idx ? current.color : COLORS.rule, opacity: knowsMorale && i < idx ? 0.55 : 1 }} />
      ))}
    </div>
  );
  return (
    <CollapsibleMeter title={tx("Moral")} value={knowsMorale ? current.label : tx("Sin ojear")} valueColor={knowsMorale ? current.color : COLORS.muted}
      bar={bar} open={open} onToggle={() => setOpen((v) => !v)}>
      {parts ? (
        <div className="grid grid-cols-3 gap-1.5">
          {Object.entries(MORALE_PART_LABELS).map(([k, label]) => {
            const v = parts[k] ?? 0;
            const col = v > 0.02 ? GOOD : v < -0.02 ? BAD : COLORS.muted;
            const w = Math.min(100, Math.abs(v) / 0.25 * 100);
            return (
              <div key={k} className="rounded-md px-2 py-1.5" style={{ background: COLORS.panel2 }}>
                <div className="flex items-center justify-between text-[11px]">
                  <span style={{ color: COLORS.muted }}>{label}</span>
                  <span className="font-bold" style={{ color: col }}>{v > 0.02 ? "▲" : v < -0.02 ? "▼" : "="}</span>
                </div>
                <div className="h-1 rounded-full mt-1" style={{ background: COLORS.rule }}>
                  <div className="h-1 rounded-full" style={{ width: `${w}%`, background: col }} />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-[11px] leading-snug" style={{ color: COLORS.muted }}>{isOwnRider
          ? tx("Todavía no ha corrido con vosotros: tras su primer GP veréis qué mueve su moral.")
          : knowsMorale
            ? tx("Solo sabéis qué mueve la moral de vuestros propios pilotos.")
            : tx("Ojead al piloto para conocer su moral.")}</p>
      )}
      {blame.length > 0 && (
        <div className="text-xs mt-2" style={{ color: BAD }}>{tx("Reprocha al muro:")} {blame.map((b) => BLAME_LABELS[b] ?? b).join(", ")}</div>
      )}
    </CollapsibleMeter>
  );
}

/** Últimas carreras: puesto, y color según lo que se esperaba de él. */
export function FormStrip({ rider }) {
  const recent = (rider.recentResults || []).slice(-6);
  if (!recent.length) return null;
  const legend = [[GOOD, tx("Mejor de lo esperado")], ["#3A404C", tx("Lo esperado")], ["#B0563F", tx("Peor")]];
  return (
    <div className="mb-5">
      <SectionTitle>{tx("Forma reciente")}</SectionTitle>
      <div className="flex gap-1.5">
        {recent.map((r, i) => {
          const crash = r.crashed && (r.cause ?? "crash") === "crash";
          const mech = r.crashed && !crash;
          const diff = Number.isFinite(r.expected) && !r.crashed ? r.expected - r.position : 0;
          const bg = crash ? BAD : mech ? "#4B5160" : diff >= 2 ? GOOD : diff <= -2 ? "#B0563F" : "#3A404C";
          return (
            <div key={i} className="relative flex items-center justify-center rounded-md font-bold"
              title={`${r.sprint ? tx("Sprint") : tx("Carrera")}${Number.isFinite(r.expected) ? txj(" · se esperaba {0}º", r.expected) : ""}`}
              style={{ ...DISPLAY, width: 40, height: 40, background: bg, color: "#fff", fontSize: 18, opacity: r.sprint ? 0.85 : 1 }}>
              {crash ? "✕" : mech ? "AV" : r.position}
              {r.sprint && <span className="absolute text-[9px] font-bold" style={{ top: 2, right: 4, color: "rgba(255,255,255,0.75)" }}>S</span>}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-[11px]" style={{ color: COLORS.muted }}>
        {legend.map(([c, t]) => (
          <span key={t} className="flex items-center gap-1"><span className="inline-block rounded-sm" style={{ width: 9, height: 9, background: c }} />{t}</span>
        ))}
        <span>{tx("✕ caída · AV avería · S sprint")}</span>
      </div>
    </div>
  );
}

/** Objetivo de la temporada frente a su puesto en el campeonato. */
export function ObjectiveRow({ rider, standings }) {
  if (!rider.expectation) return null;
  const band = expectationBand(rider.expectation);
  const rows = Object.entries(standings || {}).sort((a, b) => (b[1].points || 0) - (a[1].points || 0));
  const pos = rows.findIndex(([id]) => id === rider.id) + 1;
  const hasPos = pos > 0 && rows.some(([, v]) => (v.points || 0) > 0);
  let verdict = null;
  if (hasPos && band) verdict = pos <= band.max ? (pos < band.min ? "above" : "on") : "below";
  const vColor = verdict === "above" || verdict === "on" ? GOOD : verdict === "below" ? BAD : COLORS.muted;
  const vText = verdict === "above" ? tx("Por encima de lo esperado") : verdict === "on" ? tx("Cumpliendo") : verdict === "below" ? tx("Por debajo") : tx("Aún sin datos");
  return (
    <div className="mb-5 rounded-lg p-3 flex items-center gap-3" style={{ background: COLORS.panel2, borderLeft: `3px solid ${vColor}` }}>
      <div className="flex-1 min-w-0">
        <div className="text-[11px]" style={{ color: COLORS.muted }}>{tx("Objetivo de la temporada")}</div>
        <div className="text-sm font-bold truncate" style={{ ...DISPLAY, color: COLORS.text }}>{tx(rider.expectation)}</div>
        <div className="text-xs mt-0.5" style={{ color: COLORS.muted }}>
          {hasPos ? txj("Ahora {0}º", pos) : tx("Sin puntos todavía")}
          {band ? (band.max >= 999 ? txj(" · objetivo: {0}º o mejor", band.min) : txj(" · objetivo: {0}º–{1}º", band.min, band.max)) : ""}
        </div>
      </div>
      <span className="text-xs font-semibold text-right flex-shrink-0" style={{ color: vColor }}>{vText}</span>
    </div>
  );
}

/* Hexágono de atributos: vértice arriba, nombre y valor junto a cada punta. */
function Radar({ rider, accent }) {
  const W = 410, H = 300, cx = W / 2, cy = H / 2 + 6, R = 92;
  const ang = (i) => -Math.PI / 2 + (i * Math.PI) / 3;
  const pt = (i, f) => [cx + R * f * Math.cos(ang(i)), cy + R * f * Math.sin(ang(i))];
  const ring = (f) => ATTRS.map((_, i) => pt(i, f).join(",")).join(" ");
  const data = ATTRS.map((a) => Math.max(0, Math.min(1, (rider[a.key] ?? 0) / 100)));
  const dataPts = data.map((f, i) => pt(i, f));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" style={{ maxWidth: 410 }}>
      {[1, 0.8, 0.6, 0.4].map((f) => (
        <polygon key={f} points={ring(f)} fill={f === 1 ? "rgba(255,255,255,0.025)" : "none"} stroke={COLORS.rule} strokeWidth="1" />
      ))}
      {ATTRS.map((_, i) => {
        const [x, y] = pt(i, 1);
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke={COLORS.rule} strokeWidth="1" />;
      })}
      <polygon points={dataPts.map((p) => p.join(",")).join(" ")} fill={`${accent}38`} stroke={accent} strokeWidth="2.5" strokeLinejoin="round" />
      {dataPts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.5" fill={accent} />)}
      {ATTRS.map((a, i) => {
        const [x, y] = pt(i, 1.14);
        const cos = Math.cos(ang(i));
        const sin = Math.sin(ang(i));
        const anchor = Math.abs(cos) < 0.2 ? "middle" : cos > 0 ? "start" : "end";
        // Siempre nombre encima del valor: el bloque va por encima del
        // vértice de arriba, por debajo del de abajo y centrado en los laterales
        const blockTop = sin < -0.5 ? y - 34 : sin > 0.5 ? y + 2 : y - 15;
        const v = Math.round(rider[a.key] ?? 0);
        return (
          <g key={a.key}>
            <text x={x} y={blockTop + 11} textAnchor={anchor} fontSize="13" fill={COLORS.muted}>{a.label}</text>
            <text x={x} y={blockTop + 30} textAnchor={anchor} fontSize="20" fontWeight="700" fill={attrColor(v)} fontFamily="Rajdhani, sans-serif">{v}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** Atributos: hexágono y barras, lado a lado en pantallas anchas. */
export function AttributesBlock({ rider, accent }) {
  return (
    <div className="mb-5">
      <SectionTitle>{tx("Atributos")}</SectionTitle>
      <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 mb-4">
        <>
          {ATTRS.map((a) => {
            const v = Math.round(rider[a.key] ?? 0);
            return (
              <div key={a.key}>
                <div className="flex items-baseline justify-between">
                  <span className="text-xs" style={{ color: COLORS.muted }}>{a.label}</span>
                  <span className="text-base font-bold leading-none" style={{ ...DISPLAY, color: attrColor(v) }}>{v}</span>
                </div>
                <div className="h-1.5 rounded-full mt-1" style={{ background: COLORS.rule }}>
                  <div className="h-1.5 rounded-full" style={{ width: `${v}%`, background: attrColor(v) }} />
                </div>
              </div>
            );
          })}
        </>
      </div>
      <div className="flex justify-center"><Radar rider={rider} accent={accent} /></div>
    </div>
  );
}


/**
 * Hablar con él (solo tus pilotos): una charla por GP. Lo que provoca
 * depende de su carácter y de cómo le va frente a su objetivo.
 */
export function TalkPanel({ rider, season, round, onTalk, accent }) {
  const done = talkedThisGp(rider, season, round);
  const promises = (rider.promises || []).filter((p) => p.status === "open" || p.season >= season - 1);
  const pColor = (st) => (st === "open" ? COLORS.ice : st === "kept" ? GOOD : BAD);
  return (
    <div className="mb-5">
      <SectionTitle>{gx(rider, "Hablar con él", "Hablar con ella")}</SectionTitle>
      {done ? (
        <div className="rounded-lg p-3" style={{ background: COLORS.panel2, borderLeft: `3px solid ${(rider.lastTalk.delta ?? 0) > 0 ? GOOD : (rider.lastTalk.delta ?? 0) < 0 ? BAD : COLORS.muted}` }}>
          <div className="text-sm font-semibold" style={{ color: COLORS.text }}>{talkLabel(rider.lastTalk.kind, rider)}</div>
          <div className="text-sm leading-snug mt-0.5" style={{ color: COLORS.muted }}>{reactionText(rider.lastTalk.reaction, rider)}</div>
          <div className="text-xs mt-1.5" style={{ color: COLORS.muted }}>{tx("Podréis volver a hablar en el próximo GP.")}</div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {TALK_KINDS.map((k) => (
            <button key={k} onClick={() => onTalk(k)}
              className="text-left rounded-lg px-3 py-2.5 transition hover:brightness-125"
              style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
              <div className="text-sm font-bold" style={{ ...DISPLAY, color: accent }}>{talkLabel(k, rider)}</div>
              <div className="text-xs leading-snug" style={{ color: COLORS.muted }}>{talkHint(k, rider)}</div>
            </button>
          ))}
        </div>
      )}
      {promises.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2.5">
          {promises.map((p, i) => (
            <span key={i} className="text-xs font-semibold px-2.5 py-1 rounded-full" style={{ background: `${pColor(p.status)}1F`, color: pColor(p.status), border: `1px solid ${pColor(p.status)}66` }}>
              {tx("Promesa")}: {promiseStatusText(p)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* Confianza con la moto (utils/bikeConfidence.js): la barra, el techo al
   que puede llegar con esa moto y de qué depende ese techo (su estilo
   frente al carácter de la moto). */
export function confidenceColor(v) {
  if (v >= 85) return GOOD;
  if (v >= 70) return "#9CC95A";
  if (v >= 50) return COLORS.gold;
  return BAD;
}

export function BikeConfidencePanel({ rider, team, categoryKey, seasonNumber, round }) {
  const [open, setOpen] = useState(false);
  const v = bikeConfidenceNow(rider, team, { categoryKey, seasonNumber, round });
  if (v == null) return null;
  const ceiling = confidenceCeiling(rider, team, categoryKey);
  const col = confidenceColor(v);
  const fit = fitLabel(rider, team, categoryKey);
  const fitCol = fit === "Buen encaje" ? GOOD : fit === "Mal encaje" ? BAD : COLORS.muted;
  const bar = (
    <div className="relative h-2 rounded-sm" style={{ background: COLORS.rule }}>
      <div className="h-2 rounded-sm" style={{ width: `${Math.max(2, Math.min(100, v))}%`, background: col }} />
      <div className="absolute -top-1 h-4 w-0.5 rounded" title={tx("Techo con esta moto")} style={{ left: `calc(${ceiling}% - 1px)`, background: COLORS.text, opacity: 0.7 }} />
    </div>
  );
  return (
    <CollapsibleMeter title={tx("Confianza con la moto")} value={tx(confidenceLabel(v))} valueColor={col}
      bar={bar} open={open} onToggle={() => setOpen((x) => !x)}>
      <div className="flex items-center justify-between gap-2 text-[11px] mb-2">
        <span className="font-semibold" style={{ color: col }}>{txj("Confianza: {0}", Math.round(v))}</span>
        <span style={{ color: COLORS.muted }}>{txj("Techo con esta moto: {0}", ceiling)}</span>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {[[tx("Su estilo"), tx(styleLabel(rider)), COLORS.text], [team.manufacturer ? txj("Moto ({0})", team.manufacturer) : tx("Moto"), tx(bikeCharacterLabel(team, categoryKey)), COLORS.text], [tx("Encaje"), tx(fit), fitCol]].map(([label, value, color]) => (
          <div key={label} className="rounded-md px-2 py-1.5 min-w-0" style={{ background: COLORS.panel2 }}>
            <div className="text-[11px] truncate" style={{ color: COLORS.muted }}>{label}</div>
            <div className="text-xs font-semibold leading-snug" style={{ color }}>{value}</div>
          </div>
        ))}
      </div>
      <p className="text-[11px] mt-2 leading-snug" style={{ color: COLORS.muted }}>{tx("Sube con las vueltas que da con ella, hasta el techo que marca el encaje. Baja con las caídas, las averías y al cambiar de equipo o de marca.")}</p>
    </CollapsibleMeter>
  );
}
