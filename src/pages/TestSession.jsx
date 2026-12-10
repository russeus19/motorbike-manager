import { useEffect, useState } from "react";
import { AlertTriangle, Check, ChevronDown, ChevronUp, CloudRain, Copy, Flag, FlaskConical, Gauge, PackageCheck, Sun, Timer, Wrench, X } from "lucide-react";
import { BIKE_AREA_KEYS, BIKE_LABELS } from "../data/bikeAreas.js";
import { CIRCUITS, CIRCUIT_PROFILES, seasonYear } from "../data/circuits.js";
import { COLORS } from "../data/colors.js";
import { RiderPhoto } from "../components/RiderPhoto.jsx";
import { BikeSchematic, ROW_ZONE } from "../components/BikeSchematic.jsx";
import { TeamNumberBadge } from "../components/TeamNumberBadge.jsx";
import { BroadcastAlert, BroadcastHeader, RAJ, SectionBar, SlantButton, SlantTag, withAlpha } from "../components/Broadcast.jsx";
import { PosBlock } from "../components/Standings.jsx";
import { CONCEPT_FIX_COST, LONG_LAPS, MAPS, MOTOGP_TESTS, SHORTLIST_MAX, SHORT_LAPS, SLOT_LABEL, SUSPS, TYRES, balanceHint, boxSlots, configTable, proposeConfig, defaultChoices, defaultConfig, downsideLabel, fmtLap, runLabel, sessionDone, sessionRiders, specOpen, testName, testObjective, testableItems, timeRangeLabel } from "../utils/motogpTesting.js";
import { concessionRulesFor } from "../utils/motogpConcessions.js";
import { tx, txj, tGp } from "../i18n/index.js";

const GOOD = "#4CAF7D";
const PURPLE = "#A970FF";
const RAIN = "#6FA8DC";
const TONE = { favorable: GOOD, desfavorable: COLORS.danger, neutral: COLORS.muted };
const ROLE_LABEL = { titular: () => tx("Titular"), probador: () => tx("Probador"), fichaje: () => tx("Fichaje") };
const MAP_LABEL = { suave: () => tx("Suave"), normal: () => tx("Normal"), agresivo: () => tx("Agresivo") };
const SUSP_LABEL = { frenada: () => tx("Frenada"), equilibrada: () => tx("Equilibrada"), curva: () => tx("Curva") };
const TYRE_LABEL = { blando: () => tx("Blando"), medio: () => tx("Medio"), duro: () => tx("Duro") };
const TYRE_COLOR = { blando: "#E5484D", medio: "#F5C518", duro: "#E8E8E8" };
const netOf = (it) => it.obj.est.c - (it.obj.est.downsideSeen ? it.obj.downsideAmount || 0 : 0);

function Card({ children, color, className = "" }) {
  return <div className={`rounded-xl p-3 ${className}`} style={{ background: `linear-gradient(160deg, ${COLORS.panel2}, ${COLORS.panel} 70%)`, border: `1px solid ${color || COLORS.rule}` }}>{children}</div>;
}

function Pill({ active, onClick, color, children, disabled }) {
  return (
    <button onClick={onClick} disabled={disabled} className="px-2 py-1.5 rounded-lg text-xs font-semibold min-w-0 disabled:opacity-40"
      style={{ background: active ? withAlpha(color, 0.32) : "rgba(11,13,17,0.45)", border: `1px solid ${active ? color : COLORS.rule}`, color: active ? COLORS.text : "rgba(255,255,255,0.75)" }}>
      {children}
    </button>
  );
}

/** Una fila del montaje: etiqueta y sus opciones. Con `onFocus`, tocarla
 * ilumina su zona en el esquema de la moto (`focused`). */
function Row({ label, children, rowId, focused, onFocus, color }) {
  return (
    <div id={rowId} onClickCapture={onFocus} className="flex items-center gap-2 py-1 rounded-md -mx-1 px-1"
      style={focused ? { background: withAlpha(color || COLORS.gold, 0.1) } : undefined}>
      <span className="w-[86px] flex-shrink-0 text-[11px] font-bold uppercase italic pr-1 truncate" style={{ fontFamily: RAJ, color: focused ? COLORS.text : COLORS.muted }}>{label}</span>
      <div className="flex flex-wrap gap-1 min-w-0 flex-1">{children}</div>
    </div>
  );
}

function ItemLine({ it }) {
  const est = it.obj.est;
  const runs = est.n === 1 ? tx("1 tanda en pista") : est.n ? txj("{0} tandas en pista", est.n) : tx("Solo banco de pruebas");
  const hint = balanceHint(it.obj);
  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-bold uppercase italic truncate pr-1" style={{ fontFamily: RAJ }}>{it.label}</span>
        <span className="text-[11px] flex-shrink-0" style={{ color: COLORS.muted }}>{runs}</span>
      </div>
      <div className="text-sm mt-0.5" style={{ color: COLORS.text }}>{timeRangeLabel(est)}</div>
      {est.downsideSeen && it.obj.downsideArea && <div className="text-xs" style={{ color: COLORS.danger }}>{downsideLabel(it.obj)}</div>}
      {hint && <div className="text-xs" style={{ color: COLORS.gold }}>{hint}</div>}
      {(est.opinions || []).length > 0 && (
        <div className="flex flex-wrap gap-x-3 mt-1 text-[11px]">
          {est.opinions.map((o) => <span key={o.riderId} style={{ color: TONE[o.tone] }}>● {o.name.split(" ").slice(-1)[0]}</span>)}
        </div>
      )}
    </div>
  );
}

/** Resumen corto de una configuración: lo que no es de serie, la suspensión y el mapa. */
function cfgChips(cfg, slots) {
  const out = [];
  slots.forEach((s) => {
    const v = s.versions.find((x) => x.key === cfg[s.slot]);
    if (v && v.key !== "base") out.push(`${SLOT_LABEL[s.slot]()} ${v.label.toLowerCase()}`);
  });
  out.push(txj("Susp. {0}", SUSP_LABEL[cfg.susp]().toLowerCase()));
  out.push(txj("Mapa {0}", MAP_LABEL[cfg.map]().toLowerCase()));
  return out;
}

export function TestSessionScreen({ session, team, accent, budget = 0, scale = 1, seasonNumber, onConfig, onRun, onPackage, onProto, onSpec, onContinue, onSkip, onConfigs }) {
  const color = accent || COLORS.gold;
  const ev = MOTOGP_TESTS[session.eventId];
  const circuit = CIRCUIT_PROFILES[ev.circuit];
  const done = sessionDone(session);
  const riders = sessionRiders(session, team);
  const rules = concessionRulesFor(team, "motogp");
  const items = testableItems(team, session);
  const slots = boxSlots(team, session);
  const nextYear = seasonYear(seasonNumber + 1);
  const titulares = riders.filter((p) => p.role !== "probador");

  const ranked = items.slice().sort((a, b) => netOf(b) - netOf(a));
  const [pickedShortlist, setShortlist] = useState(null);
  const shortlist = pickedShortlist ?? ranked.slice(0, SHORTLIST_MAX).map((i) => i.key);
  const [pickedChoices, setChoices] = useState({});
  const autoChoices = defaultChoices(session);
  const choices = {};
  Object.keys(autoChoices).forEach((id) => { choices[id] = { ...autoChoices[id], ...(pickedChoices[id] || {}) }; });
  const [vplan, setVplan] = useState({ concept: "equilibrio", focus: null, fixConcept: false });
  const [open, setOpen] = useState(() => (riders[0] ? { [riders[0].id]: true } : {}));
  // Fila del montaje que se está decidiendo en cada moto (se ilumina en el esquema)
  const [focus, setFocus] = useState({});
  const [tableFor, setTableFor] = useState(() => titulares[0]?.id ?? riders[0]?.id ?? null);

  // Cronometraje: las vueltas de la última tanda van saliendo una a una
  const last = session.lastRun;
  const maxLaps = last ? Math.max(0, ...Object.values(last.byRider).map((r) => r.laps.length)) : 0;
  const [shown, setShown] = useState(() => ({ id: last?.id ?? null, n: 99 }));
  useEffect(() => { if (last && shown.id !== last.id) setShown({ id: last.id, n: 0 }); }, [last?.id]);
  useEffect(() => {
    if (!last || shown.id !== last.id || shown.n > maxLaps) return undefined;
    const tm = setTimeout(() => setShown((s) => ({ ...s, n: s.n + 1 })), 380);
    return () => clearTimeout(tm);
  }, [shown, last?.id, maxLaps]);
  const revealing = !!last && shown.id === last.id && shown.n <= maxLaps;
  const lapsShown = revealing ? shown.n : 99;

  const kicker = ev.phase === "pre" ? tx("Pretemporada") : ev.phase === "post" ? txj("Postemporada · Moto {0}", nextYear) : ev.unofficial ? tx("Test no oficial · Solo probadores") : tx("Test oficial");
  const cur = runLabel(Math.min(session.runIndex, session.runs - 1));
  const status = done ? tx("Test terminado") : txj("Día {0} de {1} · {2}", cur.day, session.days, cur.half);
  const best = Object.values(session.best || {}).sort((a, b) => a.time - b.time);

  // Lo que hay que decidir al acabar
  const isSepang = session.eventId === "sepang";
  const specsToDecide = ["aero", "motor"].filter((a) => specOpen(team, session.season, a) && (isSepang || (a === "motor" && rules?.freeEngine && session.eventId !== "valencia")));
  const mustSpecs = isSepang ? specsToDecide.filter((a) => !(a === "motor" && rules?.freeEngine)) : [];
  const mustProtos = isSepang && (team.pendingPrototypes || []).length > 0;
  const blocked = done && (mustSpecs.length > 0 || mustProtos);
  const fixCost = Math.round(CONCEPT_FIX_COST * scale);
  const fixBlocked = vplan.fixConcept && fixCost > budget;
  const choosesSetup = session.eventId === "buriram" && titulares.some((p) => p.role === "titular");
  const continueLabel = ev.next ? txj("Seguir: {0}", testName(ev.next)) : tx("Continuar");
  const payload = { shortlist: session.eventId === "shakedown" && items.length > SHORTLIST_MAX ? shortlist : undefined, choices: choosesSetup ? choices : {}, vplan };

  let tableTop = 0;
  const setCfg = (id, patch) => onConfig(id, { ...defaultConfig(), ...(session.configs[id] || {}), ...patch });
  const proposals = {};
  if (!done) riders.forEach((p) => { proposals[p.id] = proposeConfig(session, team, p.id); });
  const applyAll = () => onConfigs(Object.fromEntries(riders.filter((p) => proposals[p.id]).map((p) => [p.id, proposals[p.id].cfg])));

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <BroadcastHeader Icon={FlaskConical} kicker={kicker} title={testName(session.eventId)} sub={`${tGp(CIRCUITS[ev.circuit]).split(" — ")[0]} ${circuit?.flag || ""}`} />
      <div className="mb-3"><BroadcastAlert color={color} Icon={Flag}><span style={{ color: COLORS.text }}>{testObjective(session.eventId, nextYear)}</span></BroadcastAlert></div>
      {!done && onSkip && (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <Pill color={COLORS.muted} onClick={() => onSkip(false)}>{tx("Dejar este test al equipo")}</Pill>
          <Pill color={COLORS.muted} onClick={() => onSkip(true)}>{tx("Dejarle todos los test")}</Pill>
          <span className="text-[11px] w-full" style={{ color: COLORS.muted }}>{tx("El equipo hace lo de un rival de la IA: el programa de siempre y sus ingenieros deciden las piezas. Se puede volver a dirigir desde Escudería → Moto.")}</span>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 mb-2">
        <SlantTag color={withAlpha(color, 0.9)} textColor="#fff"><Timer size={11} />{status}</SlantTag>
        {rules && <span className="text-[11px]" style={{ color: COLORS.muted }}>{txj("Concesiones: rango {0}", rules.rank)}</span>}
      </div>
      <div className="grid gap-1.5 mb-5" style={{ gridTemplateColumns: `repeat(${session.days}, minmax(0, 1fr))` }}>
        {Array.from({ length: session.days }, (_, d) => (
          <div key={d} className="rounded-lg px-1.5 py-1.5 min-w-0" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
            <div className="text-[10px] font-bold uppercase italic leading-none pr-0.5 mb-1" style={{ fontFamily: RAJ, color: COLORS.muted }}>{txj("Día {0}", d + 1)}</div>
            <div className="grid grid-cols-2 gap-1">
              {[0, 1].map((h) => {
                const i = d * 2 + h;
                const w = session.weather[i];
                const current = i === session.runIndex && !done;
                const past = i < session.runIndex;
                const Icon = w ? CloudRain : Sun;
                return (
                  <div key={h} title={h ? tx("tarde") : tx("mañana")} className="rounded px-1 py-1 flex items-center justify-center gap-1 min-w-0" style={{ background: current ? withAlpha(color, 0.35) : "rgba(11,13,17,0.4)", border: `1px solid ${current ? color : "transparent"}`, opacity: past ? 0.45 : 1 }}>
                    <Icon size={12} style={{ color: w ? RAIN : COLORS.gold }} className="flex-shrink-0" />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Cronometraje de la última tanda */}
      {last && (
        <>
          <SectionBar color={color} Icon={Timer}>{(() => { const l = runLabel(last.index); return txj("Tanda: día {0}, {1}", l.day, l.half); })()}</SectionBar>
          {last.wet && <div className="mb-2"><BroadcastAlert color={RAIN} Icon={CloudRain}><span style={{ color: COLORS.text }}>{tx("Pista mojada: tiempos que no sirven para comparar y la mitad de información.")}</span></BroadcastAlert></div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
            {riders.filter((p) => last.byRider[p.id]).map((p) => {
              const run = last.byRider[p.id];
              const prevBest = Math.min(...(session.results[p.id] || []).filter((x) => x.runIndex < last.index && !x.wet && Number.isFinite(x.best)).map((x) => x.best), Infinity);
              const visible = run.laps.slice(0, lapsShown);
              const runBest = visible.length ? Math.min(...visible.map((l) => l.t)) : null;
              const finished = lapsShown >= run.laps.length;
              return (
                <Card key={p.id}>
                  <div className="flex items-center gap-2 mb-1.5 min-w-0">
                    <span className="text-sm font-bold uppercase italic truncate pr-1" style={{ fontFamily: RAJ }}>{p.rider.name}</span>
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded flex-shrink-0" style={{ background: "rgba(11,13,17,0.55)", color: COLORS.muted }}>{ROLE_LABEL[p.role]()}</span>
                    <span className="ml-auto w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: TYRE_COLOR[run.cfg.tyre] }} title={TYRE_LABEL[run.cfg.tyre]()} />
                  </div>
                  <div className="text-[11px] mb-1.5" style={{ color: COLORS.muted }}>{cfgChips(run.cfg, slots).join(" · ")}</div>
                  <div className="space-y-0.5 font-mono">
                    {visible.map((l, i) => {
                      const isBest = l.t === runBest;
                      const pb = isBest && finished && l.t < prevBest && !run.wet;
                      const c = l.err ? COLORS.danger : pb ? PURPLE : isBest ? GOOD : COLORS.text;
                      return (
                        <div key={i} className="flex items-center justify-between text-xs">
                          <span style={{ color: COLORS.muted }}>{txj("V{0}", i + 1)}</span>
                          <span style={{ color: c }}>{fmtLap(l.t)}{l.err ? ` · ${tx("error")}` : ""}</span>
                        </div>
                      );
                    })}
                    {!finished && <div className="text-xs animate-pulse" style={{ color: COLORS.muted }}>{tx("En pista…")}</div>}
                  </div>
                  {finished && (
                    <>
                      {run.avg != null && <div className="text-xs mt-1.5" style={{ color: COLORS.muted }}>{txj("Ritmo medio: {0}", fmtLap(run.avg))}</div>}
                      {run.corr != null && !run.wet && <div className="text-xs" style={{ color: COLORS.muted }}>{txj("Corregido: {0}", fmtLap(run.corr))}</div>}
                      {Number.isFinite(runBest) && Number.isFinite(prevBest) && !run.wet && <div className="text-xs" style={{ color: runBest < prevBest ? GOOD : COLORS.muted }}>{runBest < prevBest ? txj("Mejora su mejor vuelta en {0} s", (prevBest - runBest).toFixed(3)) : txj("A {0} s de su mejor vuelta", (runBest - prevBest).toFixed(3))}</div>}
                      <p className="text-sm leading-snug mt-1.5" style={{ color: TONE[run.tone] === COLORS.muted ? COLORS.text : TONE[run.tone] }}>«{run.comment}»</p>
                      {run.parts.map((pp) => <p key={pp.key} className="text-xs mt-0.5" style={{ color: TONE[pp.tone] }}>{pp.text}</p>)}
                    </>
                  )}
                </Card>
              );
            })}
          </div>
          {revealing && <button onClick={() => setShown((s) => ({ ...s, n: 99 }))} className="text-xs underline mb-4" style={{ color: COLORS.muted }}>{tx("Ver todas las vueltas")}</button>}
          {!revealing && <div className="mb-4" />}
        </>
      )}

      {/* El montaje de cada moto */}
      {!done && (
        <>
          <SectionBar color={color} Icon={Wrench}>{txj("Montaje para la tanda de la {0} (día {1})", cur.half, cur.day)}</SectionBar>
          <div className="space-y-2 mb-3">
            {riders.map((p) => {
              const cfg = { ...defaultConfig(), ...(session.configs[p.id] || {}) };
              const isOpen = !!open[p.id];
              const other = titulares.find((x) => x.id !== p.id);
              const rowProps = (key) => ({ rowId: `box-${p.id}-${key}`, focused: focus[p.id] === key, onFocus: () => setFocus((f) => ({ ...f, [p.id]: key })), color });
              const rowKeys = [...slots.map((s) => s.slot), "map", "susp", "tyre", "run"];
              const goZone = (zone) => {
                const key = rowKeys.find((k) => ROW_ZONE[k] === zone);
                if (!key) return;
                setFocus((f) => ({ ...f, [p.id]: key }));
                document.getElementById(`box-${p.id}-${key}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
              };
              const focusKey = focus[p.id];
              return (
                <div key={p.id} className="rounded-xl overflow-hidden" style={{ background: `linear-gradient(160deg, ${COLORS.panel2}, ${COLORS.panel} 70%)`, border: `1px solid ${isOpen ? withAlpha(color, 0.6) : COLORS.rule}` }}>
                  <button onClick={() => setOpen((o) => ({ ...o, [p.id]: !o[p.id] }))} className="w-full flex items-center gap-2.5 p-2.5 text-left">
                    <RiderPhoto rider={p.rider} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-bold uppercase italic truncate pr-1" style={{ fontFamily: RAJ }}>{p.rider.name}</span>
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded flex-shrink-0" style={{ background: "rgba(11,13,17,0.55)", color: COLORS.muted }}>{ROLE_LABEL[p.role]()}</span>
                      </span>
                      <span className="block text-[11px] truncate" style={{ color: COLORS.muted }}>{[...cfgChips(cfg, slots), `${TYRE_LABEL[cfg.tyre]()} · ${cfg.run === "larga" ? txj("larga ({0} v.)", LONG_LAPS) : txj("corta ({0} v.)", SHORT_LAPS)}`].join(" · ")}</span>
                    </span>
                    {isOpen ? <ChevronUp size={16} style={{ color: COLORS.muted }} /> : <ChevronDown size={16} style={{ color: COLORS.muted }} />}
                  </button>
                  {isOpen && (
                    <div className="px-2.5 pb-2.5">
                      {proposals[p.id]?.reason && (
                        <div className="flex items-start gap-2 mb-1.5 rounded-lg px-2.5 py-1.5" style={{ background: withAlpha(COLORS.gold, 0.1), border: `1px solid ${withAlpha(COLORS.gold, 0.35)}` }}>
                          <span className="text-[11px] leading-snug flex-1" style={{ color: COLORS.text }}><strong>{tx("Ingenieros:")}</strong> {proposals[p.id].reason}</span>
                          <button onClick={() => onConfig(p.id, proposals[p.id].cfg)} className="text-[11px] font-bold uppercase flex-shrink-0" style={{ color: COLORS.gold }}>{tx("Aplicar")}</button>
                        </div>
                      )}
                      <div className="mb-1 -mx-1">
                        <BikeSchematic accent={color} active={focusKey && focusKey !== "moto" ? ROW_ZONE[focusKey] : null} whole={focusKey === "moto"}
                          marked={slots.filter((s) => s.slot !== "moto" && cfg[s.slot] && cfg[s.slot] !== "base").map((s) => ROW_ZONE[s.slot])}
                          tyreColor={TYRE_COLOR[cfg.tyre]} onZone={goZone} />
                      </div>
                      {slots.map((s) => (
                        <Row key={s.slot} label={SLOT_LABEL[s.slot]()} {...rowProps(s.slot)}>
                          {s.versions.map((v) => <Pill key={v.key} color={color} active={cfg[s.slot] === v.key} onClick={() => setCfg(p.id, { [s.slot]: v.key })}>{v.label}</Pill>)}
                        </Row>
                      ))}
                      {!slots.length && <p className="text-xs py-1" style={{ color: COLORS.muted }}>{tx("Sin piezas nuevas: la moto es la de ahora.")}</p>}
                      <Row label={tx("Mapa")} {...rowProps("map")}>{MAPS.map((m) => <Pill key={m} color={color} active={cfg.map === m} onClick={() => setCfg(p.id, { map: m })}>{MAP_LABEL[m]()}</Pill>)}</Row>
                      <Row label={tx("Suspensión")} {...rowProps("susp")}>{SUSPS.map((m) => <Pill key={m} color={color} active={cfg.susp === m} onClick={() => setCfg(p.id, { susp: m })}>{SUSP_LABEL[m]()}</Pill>)}</Row>
                      <Row label={tx("Neumático")} {...rowProps("tyre")}>{TYRES.map((m) => {
                        const left = session.tyres?.[p.id]?.[m];
                        const need = cfg.run === "larga" ? 2 : 1;
                        return <Pill key={m} color={color} active={cfg.tyre === m} disabled={left != null && left < need && !session.weather[session.runIndex]} onClick={() => setCfg(p.id, { tyre: m })}><span className="inline-block w-2 h-2 rounded-full mr-1 align-middle" style={{ background: TYRE_COLOR[m] }} />{TYRE_LABEL[m]()}{left != null && <span className="ml-1 opacity-60">{left}</span>}</Pill>;
                      })}</Row>
                      <Row label={tx("Tanda")} {...rowProps("run")}>
                        <Pill color={color} active={cfg.run === "corta"} onClick={() => setCfg(p.id, { run: "corta" })}>{txj("Corta · {0} v.", SHORT_LAPS)}</Pill>
                        <Pill color={color} active={cfg.run === "larga"} onClick={() => setCfg(p.id, { run: "larga" })}>{txj("Larga · {0} v.", LONG_LAPS)}</Pill>
                      </Row>
                      {other && (
                        <button onClick={() => onConfig(p.id, { ...defaultConfig(), ...(session.configs[other.id] || {}) })} className="mt-1 text-xs flex items-center gap-1" style={{ color: COLORS.muted }}>
                          <Copy size={12} />{txj("Copiar la moto de {0}", other.rider.name.split(" ").slice(-1)[0])}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {ev.phase === "pre" && titulares.some((p) => p.role === "titular") && (
            <p className="text-xs mb-3" style={{ color: COLORS.muted }}>
              {txj("Tandas largas en la pretemporada: {0}. Los rivales hacen al menos dos por piloto; sin ellas, el ritmo de carrera de los primeros GP se resiente.", titulares.filter((p) => p.role === "titular").map((p) => `${p.rider.name.split(" ").slice(-1)[0]} ${((session.tally?.racesim?.[p.id] || 0) * 2) + (session.results[p.id] || []).filter((r) => r.cfg.run === "larga" && !r.wet && r.laps.length >= 8).length}`).join(" · "))}
            </p>
          )}
          <div className="mb-2"><Pill color={COLORS.gold} onClick={applyAll}>{tx("Aplicar el plan de los ingenieros a todos")}</Pill></div>
          <div className="mb-6"><SlantButton color={color} disabled={revealing} onClick={onRun}><Timer size={18} />{tx("Salir a pista")}</SlantButton></div>
        </>
      )}

      {/* Lo probado, por configuración */}
      {riders.some((p) => (session.results[p.id] || []).length) && (
        <>
          <SectionBar color={color} Icon={Gauge}>{tx("Configuraciones probadas")}</SectionBar>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {riders.map((p) => <Pill key={p.id} color={color} active={tableFor === p.id} onClick={() => setTableFor(p.id)}>{p.rider.name.split(" ").slice(-1)[0]}</Pill>)}
          </div>
          <div className="space-y-1.5 mb-2">
            {(() => { const rows = configTable(session, tableFor); tableTop = rows.find((g) => g.corr != null)?.corr ?? 0; return rows; })().map((g, i) => (
              <div key={g.key} className="rounded-lg px-3 py-2 flex items-center gap-3" style={{ background: i === 0 && g.corr != null ? withAlpha(GOOD, 0.12) : COLORS.panel2, border: `1px solid ${i === 0 && g.corr != null ? withAlpha(GOOD, 0.5) : COLORS.rule}` }}>
                <span className="min-w-0 flex-1 text-xs leading-snug">{cfgChips(g.cfg, slots).join(" · ")}<span className="block text-[10px]" style={{ color: COLORS.muted }}>{g.runs === 1 ? tx("1 tanda") : txj("{0} tandas", g.runs)}{g.best != null ? ` · ${txj("mejor vuelta {0}", fmtLap(g.best))}` : ""}{g.avg != null ? ` · ${txj("ritmo {0}", fmtLap(g.avg))}` : ""}</span></span>
                <span className="text-right flex-shrink-0">
                  <span className="block text-sm font-bold italic pr-0.5" style={{ fontFamily: RAJ, color: i === 0 ? GOOD : COLORS.text }}>{g.corr != null ? (i === 0 ? fmtLap(g.corr) : `+${(g.corr - tableTop).toFixed(3)}`) : tx("en mojado")}</span>
                  <span className="block text-[10px]" style={{ color: COLORS.muted }}>{tx("corregido")}</span>
                </span>
              </div>
            ))}
          </div>
          <p className="text-xs mb-5" style={{ color: COLORS.muted }}>{tx("Corregido: la media de sus vueltas limpias, quitando lo que mejora la pista, el neumático y la gasolina. Es lo que miran los ingenieros para comparar.")}</p>
        </>
      )}

      {items.length > 0 && (
        <>
          <SectionBar color={color} Icon={FlaskConical} count={items.length}>{tx("Lo que sabemos de las piezas")}</SectionBar>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
            {items.map((it) => <Card key={it.key}><ItemLine it={it} /></Card>)}
          </div>
          <p className="text-xs mb-5" style={{ color: COLORS.muted }}>{tx("Lo que dan los datos, frente a la pieza de ahora y con la moto bien ajustada.")}</p>
        </>
      )}

      {session.nextBike && (
        <>
          <SectionBar color={color} Icon={Gauge}>{txj("La moto de {0}", nextYear)}</SectionBar>
          <Card className="mb-2">
            <div className="text-sm font-bold uppercase italic pr-1" style={{ fontFamily: RAJ }}>{tx("Media frente a la actual")}</div>
            <div className="text-sm mt-0.5">{timeRangeLabel(session.nextBike.est)}</div>
            {(session.nextBike.hints || []).length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {session.nextBike.hints.map((h, i) => (
                  <span key={i} className="text-[11px] px-2 py-1 rounded" style={{ background: withAlpha(h.up ? GOOD : COLORS.danger, 0.15), color: h.up ? GOOD : COLORS.danger }}>
                    {h.name.split(" ").slice(-1)[0]}: {h.up ? txj("mejor de {0}", BIKE_LABELS[h.area].toLowerCase()) : txj("le falta {0}", BIKE_LABELS[h.area].toLowerCase())}
                  </span>
                ))}
              </div>
            )}
          </Card>
          <p className="text-xs mb-5" style={{ color: COLORS.muted }}>{tx("Los rivales también estrenan moto: lo que cuenta es mejorar más que ellos.")}</p>
        </>
      )}

      {done && (
        <>
          <SectionBar color={GOOD} Icon={Check}>{tx("Decisiones")}</SectionBar>
          <div className="space-y-3 mb-5">
            {session.eventId === "shakedown" && items.length > SHORTLIST_MAX && (
              <Card color={withAlpha(COLORS.gold, 0.6)}>
                <div className="text-sm font-bold uppercase italic pr-1" style={{ fontFamily: RAJ }}>{tx("Qué viaja a Sepang")}</div>
                <p className="text-xs mb-2" style={{ color: COLORS.muted }}>{txj("Como mucho {0} piezas nuevas: lo que se quede fuera no lo montarán los titulares (los prototipos viajan siempre).", SHORTLIST_MAX)}</p>
                <div className="space-y-1.5">
                  {ranked.filter((it) => it.kind !== "proto").map((it) => {
                    const on = shortlist.includes(it.key);
                    return (
                      <button key={it.key} onClick={() => setShortlist(on ? shortlist.filter((k) => k !== it.key) : shortlist.length < SHORTLIST_MAX ? [...shortlist, it.key] : shortlist)}
                        className="w-full text-left rounded-lg px-3 py-2 flex items-start gap-2.5" style={{ background: on ? withAlpha(color, 0.2) : "rgba(11,13,17,0.45)", border: `1px solid ${on ? color : COLORS.rule}` }}>
                        <span className="mt-1 w-3.5 h-3.5 rounded flex-shrink-0 flex items-center justify-center" style={{ border: `2px solid ${on ? color : COLORS.muted}`, background: on ? color : "transparent" }}>{on && <Check size={10} color="#fff" />}</span>
                        <ItemLine it={it} />
                      </button>
                    );
                  })}
                </div>
              </Card>
            )}

            {specsToDecide.map((area) => {
              const it = items.find((i) => i.key === (area === "motor" ? "engine" : "aero"));
              return (
                <Card key={area} color={mustSpecs.includes(area) ? withAlpha(COLORS.gold, 0.6) : null}>
                  <div className="text-sm font-bold uppercase italic pr-1" style={{ fontFamily: RAJ }}>{area === "motor" ? tx("Homologar el motor") : tx("Homologar la aerodinámica")}</div>
                  <p className="text-xs mb-2" style={{ color: COLORS.muted }}>{area === "motor" && rules?.freeEngine ? tx("Con el rango D el motor no se congela: podéis decidirlo más adelante.") : tx("La que elijáis se queda toda la temporada.")}</p>
                  {it && <div className="mb-2"><ItemLine it={it} /></div>}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <SlantButton size="md" variant="ghost" color={COLORS.muted} onClick={() => onSpec(area, "A")}>{tx("La del año pasado")}</SlantButton>
                    <SlantButton size="md" color={color} onClick={() => onSpec(area, "B")}>{area === "motor" ? tx("El motor nuevo") : tx("El carenado nuevo")}</SlantButton>
                  </div>
                </Card>
              );
            })}

            {isSepang && (team.pendingPrototypes || []).map((p) => {
              const it = items.find((i) => i.key === `proto:${p.id}`);
              return (
                <Card key={p.id} color={withAlpha(COLORS.gold, 0.6)}>
                  {it ? <ItemLine it={it} /> : <div className="text-sm font-bold uppercase italic" style={{ fontFamily: RAJ }}>{txj("Prototipo de {0}", BIKE_LABELS[p.area])}</div>}
                  <div className="grid grid-cols-2 gap-2 mt-2">
                    <SlantButton size="md" variant="ghost" color={COLORS.danger} onClick={() => onProto(p.id, false)}><X size={16} />{tx("Descartarla")}</SlantButton>
                    <SlantButton size="md" color={GOOD} textColor="#fff" onClick={() => onProto(p.id, true)}><Check size={16} />{tx("Quedárnosla")}</SlantButton>
                  </div>
                </Card>
              );
            })}

            {!["valencia", "shakedown"].includes(session.eventId) && items.filter((i) => i.kind === "pkg" && !i.obj.approved).map((it) => (
              <Card key={it.key}>
                <ItemLine it={it} />
                <div className="grid grid-cols-2 gap-2 mt-2">
                  <SlantButton size="md" variant="ghost" color={COLORS.danger} onClick={() => onPackage(it.obj.id, false)}><X size={16} />{tx("Descartar")}</SlantButton>
                  <SlantButton size="md" color={color} onClick={() => onPackage(it.obj.id, true)}><PackageCheck size={16} />{tx("Montarlo")}</SlantButton>
                </div>
              </Card>
            ))}

            {choosesSetup && titulares.filter((p) => p.role === "titular").map((p) => (
              <Card key={p.id}>
                <div className="flex items-center gap-2.5 mb-2">
                  <RiderPhoto rider={p.rider} size={40} />
                  <div className="min-w-0">
                    <div className="text-sm font-bold uppercase italic truncate pr-1" style={{ fontFamily: RAJ }}>{p.rider.name}</div>
                    <div className="text-[11px]" style={{ color: COLORS.muted }}>{session.eventId === "buriram" ? tx("Con esto empieza la temporada (cuatro primeros GP)") : tx("Para los dos GP siguientes")}</div>
                  </div>
                </div>
                <Row label={tx("Suspensión")}>{SUSPS.map((m) => <Pill key={m} color={color} active={choices[p.id]?.susp === m} onClick={() => setChoices((c) => ({ ...c, [p.id]: { ...(c[p.id] || {}), susp: m } }))}>{SUSP_LABEL[m]()}</Pill>)}</Row>
                <Row label={tx("Mapa")}>{MAPS.map((m) => <Pill key={m} color={color} active={choices[p.id]?.map === m} onClick={() => setChoices((c) => ({ ...c, [p.id]: { ...(c[p.id] || {}), map: m } }))}>{MAP_LABEL[m]()}</Pill>)}</Row>
              </Card>
            ))}

            {session.eventId === "valencia" && session.nextBike && (
              <Card>
                <div className="text-sm font-bold uppercase italic pr-1 mb-1" style={{ fontFamily: RAJ }}>{txj("Hacia dónde llevar la moto de {0}", nextYear)}</div>
                <p className="text-xs mb-2" style={{ color: COLORS.muted }}>{tx("No da más moto: cambia su carácter, y con él a qué pilotos les va y en qué circuitos rinde.")}</p>
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {[["potencia", tx("Potencia y frenada")], ["equilibrio", tx("Equilibrada")], ["paso", tx("Paso por curva")]].map(([k, label]) => (
                    <Pill key={k} color={color} active={vplan.concept === k} onClick={() => setVplan((v) => ({ ...v, concept: k }))}>{label}</Pill>
                  ))}
                </div>
                <div className="text-xs font-semibold mb-1.5">{tx("Prioridad del invierno")}</div>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  <Pill color={color} active={!vplan.focus} onClick={() => setVplan((v) => ({ ...v, focus: null }))}>{tx("Ninguna")}</Pill>
                  {BIKE_AREA_KEYS.map((k) => <Pill key={k} color={color} active={vplan.focus === k} onClick={() => setVplan((v) => ({ ...v, focus: k }))}>{BIKE_LABELS[k]}</Pill>)}
                </div>
                <p className="text-[11px] mb-3" style={{ color: COLORS.muted }}>{tx("El área prioritaria gana 2 puntos y las demás pierden medio cada una.")}</p>
                <Pill color={COLORS.gold} active={vplan.fixConcept} onClick={() => setVplan((v) => ({ ...v, fixConcept: !v.fixConcept }))}>{txj("Rehacer el concepto en invierno ({0})", `${Math.round(fixCost / 1000)}K €`)}</Pill>
                <p className="text-[11px] mt-1.5" style={{ color: COLORS.muted }}>{tx("Solo sirve si la moto nueva ha nacido torcida: le quita la mitad del fallo. Si ha nacido bien, el dinero se pierde.")}</p>
                {fixBlocked && <p className="text-[11px] mt-1" style={{ color: COLORS.danger }}>{tx("No tenéis presupuesto para esto.")}</p>}
              </Card>
            )}
          </div>
          {blocked && <p className="text-xs mb-2" style={{ color: COLORS.gold }}>{tx("Antes de seguir hay que homologar y decidir qué prototipos os quedáis.")}</p>}
          <div className="mb-6"><SlantButton color={color} disabled={blocked || fixBlocked || revealing} onClick={() => onContinue(payload)}>{continueLabel}</SlantButton></div>
        </>
      )}

      {best.length > 0 && (
        <>
          <SectionBar color={color} Icon={Timer}>{tx("Tiempos combinados")}</SectionBar>
          <div className="space-y-1.5">
            {best.map((r, i) => {
              const mine = r.teamId === "player";
              const tc = r.teamColor || COLORS.muted;
              return (
                <div key={r.id} className="relative overflow-hidden flex items-center gap-2 sm:gap-2.5 pl-1.5 pr-3 rounded-lg"
                  style={{ minHeight: 42, background: mine ? `linear-gradient(90deg, ${withAlpha(color, 0.3)}, ${withAlpha(color, 0.06)} 70%)` : `linear-gradient(90deg, ${withAlpha(tc, 0.16)}, rgba(11,13,17,0.5) 45%)`, border: `1px solid ${mine ? withAlpha(color, 0.6) : COLORS.rule}` }}>
                  <PosBlock pos={i + 1} />
                  <span className="self-stretch w-1 flex-shrink-0" style={{ background: tc }} />
                  <TeamNumberBadge color={r.teamColor} number={r.number} riderId={r.photoId} />
                  <span className="min-w-0 flex-1 py-1">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span className="truncate text-sm sm:text-[15px] font-bold uppercase italic pr-1" style={{ fontFamily: RAJ }}>{r.name}</span>
                      {r.tester && <span className="text-[9px] font-bold uppercase px-1 py-0.5 rounded flex-shrink-0" style={{ background: withAlpha(COLORS.gold, 0.25), color: COLORS.gold }}>{tx("Probador")}</span>}
                      {r.crashed && <AlertTriangle size={13} style={{ color: COLORS.danger }} className="flex-shrink-0" />}
                    </span>
                    <span className="block text-[11px] truncate" style={{ color: COLORS.muted }}>{r.teamName}</span>
                  </span>
                  <span className="flex-shrink-0 text-sm sm:text-base font-bold italic pr-0.5" style={{ fontFamily: RAJ, color: i === 0 ? COLORS.gold : COLORS.text }}>{i === 0 ? fmtLap(r.time) : `+${(r.time - best[0].time).toFixed(3)}`}</span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
