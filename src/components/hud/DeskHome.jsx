import { useMemo } from "react";
import { AlertTriangle, ChevronRight, Inbox, Mail, Package, Wrench } from "lucide-react";
import { COLORS } from "../../data/colors.js";
import { BIKE_AREA_KEYS, BIKE_LABELS } from "../../data/bikeAreas.js";
import { CATEGORY_DATA } from "../../data/categories.js";
import { trackForCircuit } from "../../data/circuitPaths/index.js";
import { CountryFlag } from "../CountryFlag.jsx";
import { RiderPhoto } from "../RiderPhoto.jsx";
import { TeamNumberBadge } from "../TeamNumberBadge.jsx";
import { CircuitBackgroundPhoto } from "../CircuitHero.jsx";
import { attrColor } from "../RiderProfileStats.jsx";
import { bikeAvg } from "../../utils/bikeDevelopment.js";
import { overallRating } from "../../utils/riders.js";
import { moraleTierInfo } from "../../utils/riderMorale.js";
import { DISPLAY, GpButtons, HudWidget, Slant, WidgetLink, money } from "./HudShell.jsx";
import { tx, txj, ordinal } from "../../i18n/index.js";

const fadeIn = (i) => ({ animation: "deskIn 0.45s ease-out both", animationDelay: `${i * 60}ms` });

/** Trazado del circuito en grande, para el rótulo del próximo GP. */
function TrackOutline({ fullCircuitName, fill, className = "", style }) {
  const track = trackForCircuit(fullCircuitName);
  const d = useMemo(() => {
    if (!track) return null;
    const p = track.points;
    return `M${p[0][0]} ${p[0][1]} ` + p.slice(1).map((q) => `L${q[0]} ${q[1]}`).join(" ") + " Z";
  }, [track]);
  if (!track) return null;
  const [, , w, h] = track.viewBox;
  const pad = Math.max(w, h) * 0.05;
  const [sx, sy] = track.points[0];
  return (
    <svg viewBox={`${-pad} ${-pad} ${w + 2 * pad} ${h + 2 * pad}`} preserveAspectRatio="xMidYMid meet" className={className} style={style} aria-hidden="true">
      <path d={d} fill="none" stroke="#000" strokeOpacity="0.5" strokeWidth="7" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <path d={d} fill="none" stroke="#FFFFFF" strokeOpacity="0.95" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <circle cx={sx} cy={sy} r={Math.max(w, h) * 0.022} fill={fill} stroke="#0B0D11" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Rótulo del próximo Gran Premio, como el grafismo de una retransmisión. */
function NextGpHero({ circuit, circuitProfile, ladder, assetIndex, palette, roundLabel, dateLabel, daysLabel, laps, isRestWeek, onOpenCircuit }) {
  const gpName = tx(circuit.split("—")[0].trim());
  const circuitName = (circuit.split("—")[1] || "").trim();
  const c = circuitProfile;
  return (
    <div className="relative rounded-xl overflow-hidden h-[230px] sm:h-[270px] lg:h-[300px]" style={{ border: `1px solid ${COLORS.rule}` }}>
      <CircuitBackgroundPhoto ladder={ladder} index={assetIndex} />
      <div className="absolute inset-0" style={{ background: "linear-gradient(90deg, rgba(10,11,14,0.94) 0%, rgba(10,11,14,0.7) 45%, rgba(10,11,14,0.15) 100%)" }} />
      <div className="absolute inset-0" style={{ background: "linear-gradient(to top, rgba(10,11,14,0.85), transparent 55%)" }} />
      {/* Franja del equipo, en diagonal */}
      <div className="absolute top-0 bottom-0 -left-6 w-12" style={{ background: palette.fill, transform: "skewX(-14deg)" }} />
      <TrackOutline fullCircuitName={circuit} fill={palette.fill} className="absolute right-4 top-4 hidden sm:block" style={{ width: "26%", maxWidth: 260, height: "62%" }} />
      <div className="absolute inset-0 flex flex-col justify-end pl-10 sm:pl-12 pr-4 pb-4 sm:pb-5">
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <Slant bg={palette.fill} color={palette.on} className="h-7 px-3 text-sm font-bold uppercase tracking-wide" style={DISPLAY}>{isRestWeek ? tx("Semana sin GP") : roundLabel}</Slant>
          {dateLabel && <Slant bg="rgba(0,0,0,0.55)" color={COLORS.text} className="h-7 px-3 text-sm font-bold uppercase tracking-wide" style={{ ...DISPLAY, border: "1px solid rgba(255,255,255,0.12)" }}>{dateLabel}</Slant>}
          {daysLabel && <span className="text-xs font-semibold" style={{ color: COLORS.muted }}>{daysLabel}</span>}
        </div>
        <h2 className="font-bold uppercase leading-[0.95] text-[28px] sm:text-[38px] lg:text-[46px]" style={{ ...DISPLAY, color: "#FFFFFF", fontStyle: "italic", letterSpacing: "0.01em", textShadow: "0 2px 18px rgba(0,0,0,0.6)" }}>{gpName}</h2>
        <div className="text-sm mt-1 mb-3 truncate" style={{ color: "rgba(232,230,225,0.75)" }}>{circuitName}</div>
        <div className="flex items-center gap-x-4 gap-y-1 flex-wrap text-xs sm:text-sm" style={{ color: COLORS.text }}>
          {c?.flag && <span className="flex items-center gap-1.5"><CountryFlag nat={c.flag} width={18} />{c.country}</span>}
          {c?.lengthKm && <span><b style={DISPLAY}>{c.lengthKm}</b> km</span>}
          {c && <span><b style={DISPLAY}>{c.cornersLeft + c.cornersRight}</b> {tx("curvas")}</span>}
          {laps != null && <span><b style={DISPLAY}>{laps}</b> {tx("vueltas")}</span>}
          {c && <span>☀️ {c.dryPct}% · 🌧️ {c.wetPct}%</span>}
          <button onClick={onOpenCircuit} className="font-semibold transition hover:brightness-125" style={{ color: palette.text }}>{tx("Ficha del circuito")} ›</button>
        </div>
      </div>
    </div>
  );
}

function cleanAlertText(text) {
  return String(text || "").replace(/^[^\p{L}\p{N}«"¿¡]+/u, "");
}

function PendingWidget({ alerts, palette, onAlert, onOpenNotifications, notifCount }) {
  const iconFor = (k) => (k === "package" ? Package : k === "mail" ? Mail : AlertTriangle);
  return (
    <HudWidget title={tx("Pendiente")} palette={palette} bodyClass="p-2"
      right={<WidgetLink onClick={onOpenNotifications}>{notifCount > 0 ? txj("Bandeja ({0})", notifCount) : tx("Bandeja")}</WidgetLink>}>
      {alerts.length === 0 ? (
        <div className="h-full min-h-[120px] flex flex-col items-center justify-center text-center gap-2 px-4 py-6">
          <Inbox size={26} style={{ color: COLORS.muted }} />
          <div className="text-sm" style={{ color: COLORS.muted }}>{tx("Todo al día: no hay nada que decidir antes del próximo GP.")}</div>
        </div>
      ) : (
        <ul className="space-y-1">
          {alerts.slice(0, 6).map((a) => {
            const Icon = iconFor(a.iconKey);
            const urgent = a.priority <= 1;
            return (
              <li key={a.id}>
                <button onClick={() => onAlert(a)} className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-white/[0.04]">
                  <span className="flex-shrink-0 flex items-center justify-center rounded-md" style={{ width: 30, height: 30, background: urgent ? `${COLORS.gold}1F` : COLORS.panel2, color: urgent ? COLORS.gold : COLORS.muted }}><Icon size={16} /></span>
                  <span className="flex-1 text-sm leading-snug" style={{ color: COLORS.text }}>{cleanAlertText(a.text)}</span>
                  <ChevronRight size={16} style={{ color: COLORS.muted }} className="flex-shrink-0" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </HudWidget>
  );
}

function RidersWidget({ playerTeam, teamName, category, riderStandings, palette, openProfile, onGoTab }) {
  const ranking = useMemo(() => Object.entries(riderStandings || {}).sort((a, b) => b[1].points - a[1].points).map(([id]) => id), [riderStandings]);
  const rows = [...(playerTeam.riders || []).map((r) => ({ r, test: false })), ...(playerTeam.testRider ? [{ r: playerTeam.testRider, test: true }] : [])];
  return (
    <HudWidget title={tx("Mis pilotos")} palette={palette} bodyClass="p-2" right={<WidgetLink onClick={() => onGoTab("pilotos")}>{tx("Plantilla")}</WidgetLink>}>
      <ul className="space-y-1">
        {rows.map(({ r, test }) => {
          const ov = overallRating(r);
          const pos = ranking.indexOf(r.id);
          const pts = riderStandings?.[r.id]?.points ?? 0;
          const morale = r.moraleState ? moraleTierInfo(r.moraleState.tier) : null;
          return (
            <li key={r.id}>
              <button onClick={() => openProfile(r, teamName, category)} className="w-full flex items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-white/[0.04]" style={{ opacity: test ? 0.85 : 1 }}>
                <div className="relative flex-shrink-0">
                  <RiderPhoto rider={r} size={46} className="rounded-lg" />
                  {r.number != null && (
                    <span className="absolute -bottom-1.5 -left-1.5"><TeamNumberBadge color={palette.fill} number={r.number} riderId={r.photoId ?? r.id} size={24} numberScale={1.3} /></span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-base font-bold truncate" style={{ ...DISPLAY, color: COLORS.text }}>{r.name}</span>
                    <span className="text-sm font-bold flex-shrink-0" style={{ ...DISPLAY, color: attrColor(ov) }}>{ov}</span>
                  </div>
                  <div className="text-xs flex items-center gap-2" style={{ color: COLORS.muted }}>
                    {test ? <span>{tx("Piloto probador")}</span> : (
                      <>
                        {morale && <span className="flex items-center gap-1"><span className="rounded-full" style={{ width: 7, height: 7, background: morale.color }} />{txj("Moral {0}", morale.label.toLowerCase())}</span>}
                        {r.injury?.gpRemaining > 0 && <span style={{ color: COLORS.danger }}>{tx("Lesionado")}</span>}
                      </>
                    )}
                  </div>
                </div>
                {!test && (
                  <div className="text-right flex-shrink-0 w-16">
                    <div className="text-xl font-bold leading-none" style={{ ...DISPLAY, color: pos >= 0 && pos < 3 ? COLORS.gold : COLORS.text }}>{pos >= 0 ? ordinal(pos + 1) : "—"}</div>
                    <div className="text-[11px]" style={{ color: COLORS.muted }}>{txj("{0} pts", pts)}</div>
                  </div>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </HudWidget>
  );
}

function StandingsWidget({ riderStandings, playerTeam, palette, onGoTab, onRider }) {
  const rows = useMemo(() => Object.entries(riderStandings || {}).map(([id, v]) => ({ id, ...v })).sort((a, b) => b.points - a.points), [riderStandings]);
  const mine = new Set((playerTeam.riders || []).map((r) => r.id));
  const top = rows.slice(0, 8);
  const extra = rows.map((r, i) => ({ ...r, pos: i + 1 })).filter((r) => mine.has(r.id) && r.pos > 8);
  const line = (r, pos) => {
    const isMine = mine.has(r.id);
    return (
      <li key={r.id}>
        <button onClick={() => onRider(r.id)} className="w-full grid items-center gap-2 px-3 h-9 text-left transition hover:bg-white/[0.04]"
          style={{ gridTemplateColumns: "1.75rem minmax(0,1fr) auto", background: isMine ? `${palette.fill}1C` : "transparent", boxShadow: isMine ? `inset 3px 0 0 ${palette.fill}` : "none" }}>
          <span className="text-sm font-bold text-center" style={{ ...DISPLAY, color: pos <= 3 ? COLORS.gold : COLORS.muted }}>{pos}</span>
          <span className="min-w-0 truncate text-sm" style={{ color: isMine ? palette.text : COLORS.text, fontWeight: isMine ? 700 : 500 }}>{r.name}<span className="ml-2 text-xs font-normal" style={{ color: COLORS.muted }}>{tx(r.teamName || "")}</span></span>
          <span className="text-base font-bold" style={{ ...DISPLAY, color: COLORS.text }}>{r.points}</span>
        </button>
      </li>
    );
  };
  return (
    <HudWidget title={tx("Mundial de pilotos")} palette={palette} bodyClass="py-1.5" right={<WidgetLink onClick={() => onGoTab("info")}>{tx("Completa")}</WidgetLink>}>
      <ol>
        {top.map((r, i) => line(r, i + 1))}
        {extra.length > 0 && <li className="mx-3 my-1" style={{ height: 1, background: COLORS.rule }} />}
        {extra.map((r) => line(r, r.pos))}
      </ol>
    </HudWidget>
  );
}

function BikeWidget({ playerTeam, palette, onGoTab }) {
  const avg = Math.round(bikeAvg(playerTeam.bike));
  const pending = (playerTeam.pendingPackages || []).length;
  const running = (playerTeam.activeProjects || []).length;
  return (
    <HudWidget title={tx("Mi moto")} palette={palette} right={<WidgetLink onClick={() => onGoTab("escuderia")}>{tx("I+D")}</WidgetLink>}>
      <div className="flex items-end justify-between mb-3">
        <div>
          <div className="text-[11px] uppercase tracking-[0.14em]" style={{ color: COLORS.muted }}>{tx("Rendimiento")}</div>
          <div className="text-4xl font-bold leading-none" style={{ ...DISPLAY, color: attrColor(avg) }}>{avg}</div>
        </div>
        <div className="text-right text-xs space-y-0.5" style={{ color: COLORS.muted }}>
          <div>{playerTeam.manufacturer}</div>
          <div>{txj("{0} proyectos en marcha", running)}</div>
          {pending > 0 && <div className="font-semibold" style={{ color: COLORS.gold }}>{txj("{0} paquete(s) por revisar", pending)}</div>}
        </div>
      </div>
      <div className="space-y-2">
        {BIKE_AREA_KEYS.map((k) => {
          const v = Math.round(playerTeam.bike?.[k] ?? 0);
          return (
            <div key={k} className="grid items-center gap-2" style={{ gridTemplateColumns: "5.5rem minmax(0,1fr) 2rem" }}>
              <span className="text-xs truncate" style={{ color: COLORS.muted }}>{BIKE_LABELS[k]}</span>
              <span className="h-1.5 rounded-full overflow-hidden" style={{ background: COLORS.rule }}><span className="block h-full rounded-full" style={{ width: `${v}%`, background: palette.fill }} /></span>
              <span className="text-sm font-bold text-right" style={{ ...DISPLAY, color: COLORS.text }}>{v}</span>
            </div>
          );
        })}
      </div>
      <button onClick={() => onGoTab("escuderia")} className="mt-4 w-full h-10 flex items-center justify-center gap-2 text-sm font-bold uppercase tracking-wide transition hover:brightness-125"
        style={{ ...DISPLAY, background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}>
        <Wrench size={15} style={{ color: palette.text }} /> {tx("Desarrollo e investigación")}
      </button>
    </HudWidget>
  );
}

function FinanceWidget({ budget, lastEconomySummary, seasonEconomyTotals, playerTeam, palette, onGoTab }) {
  const sponsorGp = (playerTeam.sponsors?.main?.payoutPerGp || 0) + (playerTeam.sponsors?.secondary?.payoutPerGp || 0);
  const lastNet = lastEconomySummary?.net;
  const seasonNet = seasonEconomyTotals?.net;
  const signed = (v) => (v == null ? "—" : `${v >= 0 ? "+" : ""}${money(v, true)}`);
  const col = (v) => (v == null ? COLORS.muted : v >= 0 ? "#6FCF7C" : COLORS.danger);
  return (
    <HudWidget title={tx("Finanzas")} palette={palette} right={<WidgetLink onClick={() => onGoTab("escuderia")}>{tx("Detalle")}</WidgetLink>}>
      <div className="text-[11px] uppercase tracking-[0.14em]" style={{ color: COLORS.muted }}>{tx("Presupuesto")}</div>
      <div className="text-3xl font-bold leading-none mb-3" style={{ ...DISPLAY, color: budget < 0 ? COLORS.danger : COLORS.text }}>{money(budget, true)}</div>
      <dl className="space-y-1.5">
        {[[tx("Último GP"), signed(lastNet), col(lastNet)], [tx("Temporada"), signed(seasonNet), col(seasonNet)], [tx("Patrocinio por GP"), money(sponsorGp, true), COLORS.text]].map(([l, v, c]) => (
          <div key={l} className="flex items-baseline justify-between gap-3 rounded-lg px-3 py-1.5" style={{ background: COLORS.panel2 }}>
            <dt className="text-xs truncate" style={{ color: COLORS.muted }}>{l}</dt>
            <dd className="text-base font-bold leading-tight" style={{ ...DISPLAY, color: c }}>{v}</dd>
          </div>
        ))}
      </dl>
    </HudWidget>
  );
}

function CalendarWidget({ upcoming, palette, onGoTab }) {
  return (
    <HudWidget title={tx("Calendario")} palette={palette} bodyClass="py-1.5" right={<WidgetLink onClick={() => onGoTab("info")}>{tx("Completo")}</WidgetLink>}>
      <ul>
        {upcoming.map((u, i) => (
          <li key={u.key} className="flex items-center gap-3 px-4 h-10" style={{ borderTop: i ? `1px solid ${COLORS.rule}` : "none" }}>
            <span className="w-14 flex-shrink-0 whitespace-nowrap text-sm font-bold uppercase" style={{ ...DISPLAY, color: i === 0 ? palette.text : COLORS.muted }}>{u.date}</span>
            {u.flag && <CountryFlag nat={u.flag} width={18} />}
            <span className="text-sm truncate" style={{ color: COLORS.text }}>{u.name}</span>
          </li>
        ))}
      </ul>
    </HudWidget>
  );
}

/** Pantalla de Inicio: el escritorio del mánager. */
export function DeskHome(props) {
  const { hero, palette, gpProps, canRace, missingPartsText, alerts, onAlert, onOpenNotifications, notifCount, playerTeam, teamName, category, riderStandings, openProfile, onGoTab, onRider, budget, lastEconomySummary, seasonEconomyTotals, upcoming, saving } = props;
  return (
    <div className="space-y-4">
      <style>{"@keyframes deskIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }"}</style>
      {hero && <div style={fadeIn(0)}><NextGpHero {...hero} palette={palette} /></div>}
      <div className="lg:hidden" style={fadeIn(1)}><GpButtons {...gpProps} palette={palette} size="lg" /></div>
      {!canRace && <p className="text-sm rounded-lg px-3 py-2" style={{ background: `${COLORS.danger}1A`, color: COLORS.danger }}>{missingPartsText}</p>}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7" style={fadeIn(2)}><RidersWidget playerTeam={playerTeam} teamName={teamName} category={category} riderStandings={riderStandings} palette={palette} openProfile={openProfile} onGoTab={onGoTab} /></div>
        <div className="lg:col-span-5" style={fadeIn(3)}><PendingWidget alerts={alerts} palette={palette} onAlert={onAlert} onOpenNotifications={onOpenNotifications} notifCount={notifCount} /></div>
        <div className="lg:col-span-5" style={fadeIn(4)}><StandingsWidget riderStandings={riderStandings} playerTeam={playerTeam} palette={palette} onGoTab={onGoTab} onRider={onRider} /></div>
        <div className="lg:col-span-4" style={fadeIn(5)}><BikeWidget playerTeam={playerTeam} palette={palette} onGoTab={onGoTab} /></div>
        <div className="lg:col-span-3 space-y-4" style={fadeIn(6)}>
          <FinanceWidget budget={budget} lastEconomySummary={lastEconomySummary} seasonEconomyTotals={seasonEconomyTotals} playerTeam={playerTeam} palette={palette} onGoTab={onGoTab} />
          {upcoming.length > 0 && <CalendarWidget upcoming={upcoming} palette={palette} onGoTab={onGoTab} />}
        </div>
      </div>
      <div className="text-center text-xs" style={{ color: COLORS.muted }}>{saving ? tx("Guardando partida…") : " "}</div>
    </div>
  );
}
