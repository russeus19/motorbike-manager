import { useState } from "react";
import { AlertTriangle, Check, CloudRain, FlaskConical, Gauge, PackageCheck, Sun, Timer, Wrench, X } from "lucide-react";
import { BIKE_AREA_KEYS, BIKE_LABELS } from "../data/bikeAreas.js";
import { CIRCUITS, CIRCUIT_PROFILES, seasonYear } from "../data/circuits.js";
import { COLORS } from "../data/colors.js";
import { RiderPhoto } from "../components/RiderPhoto.jsx";
import { TeamNumberBadge } from "../components/TeamNumberBadge.jsx";
import { BroadcastAlert, BroadcastHeader, RAJ, SCANLINES, SectionBar, SlantButton, SlantTag, teamGradient, withAlpha } from "../components/Broadcast.jsx";
import { PosBlock } from "../components/Standings.jsx";
import { estimateRange } from "../utils/bikeDevelopment.js";
import { formatRaceTime } from "../utils/raceSimulation.js";
import { bikeConfidenceNow } from "../utils/bikeConfidence.js";
import { BLOCKS_PER_DAY, CONCEPT_FIX_COST, MOTOGP_TESTS, engineOpen, itemByKey, sessionDone, sessionRiders, testItemsFor, testName } from "../utils/motogpTesting.js";
import { concessionRulesFor } from "../utils/motogpConcessions.js";
import { tx, txj, tGp } from "../i18n/index.js";

const GOOD = "#4CAF7D";
const TONE = { favorable: GOOD, desfavorable: COLORS.danger, neutral: COLORS.muted };
const ROLE_LABEL = { titular: () => tx("Titular"), probador: () => tx("Probador"), fichaje: () => tx("Fichaje") };
const f = (v) => (v > 0 ? `+${v}` : `${v}`);

function blockLabel(i) {
  const day = Math.floor(i / BLOCKS_PER_DAY) + 1;
  return { day, half: i % BLOCKS_PER_DAY === 0 ? tx("mañana") : tx("tarde") };
}

/** Las tandas del test, con el tiempo de cada una. */
function BlockStrip({ session, color }) {
  return (
    <div className="flex gap-1 mb-5 overflow-x-auto pb-1">
      {session.weather.map((wet, i) => {
        const { day, half } = blockLabel(i);
        const current = i === session.blockIndex;
        const done = i < session.blockIndex;
        const Icon = wet ? CloudRain : Sun;
        return (
          <div key={i} className="flex-1 min-w-[48px] rounded-lg px-1 py-1.5 text-center"
            style={{ background: current ? withAlpha(color, 0.28) : done ? "rgba(11,13,17,0.35)" : COLORS.panel2, border: `1px solid ${current ? withAlpha(color, 0.8) : COLORS.rule}`, opacity: done ? 0.55 : 1 }}>
            <div className="text-[10px] font-bold uppercase italic leading-none pr-0.5" style={{ fontFamily: RAJ, color: COLORS.muted }}>{txj("Día {0}", day)}</div>
            <div className="flex items-center justify-center gap-1 mt-1">
              {(done || current) && <Icon size={12} style={{ color: wet ? "#6FA8DC" : COLORS.gold }} />}
              <span className="text-[11px] font-bold uppercase italic pr-0.5" style={{ fontFamily: RAJ }}>{half}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Horquilla de lo que da una pieza, sobre una escala de -4 a +8. */
function RangeBar({ est, color }) {
  const r = estimateRange(est);
  if (!r) return null;
  const pos = (v) => `${((Math.max(-4, Math.min(8, v)) + 4) / 12) * 100}%`;
  const c = r.hi <= 0 ? COLORS.danger : r.lo <= 0 ? COLORS.gold : color;
  return (
    <div className="relative h-2 rounded-full w-full mt-1.5" style={{ background: COLORS.rule }}>
      <span className="absolute inset-y-[-2px] w-px" style={{ left: pos(0), background: "rgba(255,255,255,0.45)" }} />
      <span className="absolute inset-y-0 rounded-full" style={{ left: pos(r.lo - 0.4), right: `calc(100% - ${pos(r.hi + 0.4)})`, background: c }} />
    </div>
  );
}

function ItemCard({ title, est, downside, accent, sub }) {
  const r = estimateRange(est);
  return (
    <div className="rounded-xl px-3 py-2.5" style={{ background: `linear-gradient(160deg, ${COLORS.panel2}, ${COLORS.panel} 70%)`, border: `1px solid ${COLORS.rule}` }}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-bold uppercase italic truncate pr-1" style={{ fontFamily: RAJ }}>{title}</span>
        <span className="text-lg font-bold italic leading-none flex-shrink-0 pr-0.5" style={{ fontFamily: RAJ }}>{r.lo === r.hi ? f(r.lo) : `${f(r.lo)} / ${f(r.hi)}`}</span>
      </div>
      <RangeBar est={est} color={accent} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1.5 text-[11px]" style={{ color: COLORS.muted }}>
        <span>{est.n === 1 ? tx("1 tanda en pista") : est.n ? txj("{0} tandas en pista", est.n) : tx("Solo banco de pruebas")}</span>
        {downside && <span style={{ color: COLORS.danger }}>{downside}</span>}
        {sub}
        {(est.opinions || []).map((o) => <span key={o.riderId} style={{ color: TONE[o.tone] }}>● {o.name.split(" ").slice(-1)[0]}</span>)}
      </div>
    </div>
  );
}

function ChoiceButton({ active, onClick, children, color }) {
  return (
    <button onClick={onClick} className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-left transition-colors"
      style={{ background: active ? withAlpha(color, 0.3) : "rgba(11,13,17,0.45)", border: `1px solid ${active ? color : COLORS.rule}`, color: active ? COLORS.text : "rgba(255,255,255,0.75)" }}>
      {children}
    </button>
  );
}

export function TestSessionScreen({ session, team, accent, budget = 0, scale = 1, seasonNumber, onPlan, onRun, onPackage, onProto, onEngine, onContinue }) {
  const color = accent || COLORS.gold;
  const ev = MOTOGP_TESTS[session.eventId];
  const circuit = CIRCUIT_PROFILES[ev.circuit];
  const done = sessionDone(session);
  const riders = sessionRiders(session, team);
  const [vplan, setVplan] = useState({ concept: "equilibrio", focus: null, fixConcept: false });
  const rules = concessionRulesFor(team, "motogp");

  const kicker = ev.phase === "pre" ? tx("Pretemporada") : ev.phase === "post" ? txj("Postemporada · Moto {0}", seasonYear(seasonNumber + 1)) : ev.unofficial ? tx("Test no oficial · Solo probadores") : tx("Test oficial");
  const cur = blockLabel(Math.min(session.blockIndex, session.blocks - 1));
  const status = done ? tx("Test terminado") : txj("Día {0} de {1} · {2}", cur.day, ev.days, cur.half);

  // Lo que se está probando
  const tested = [
    ...(team.pendingPackages || []).filter((p) => p.est).map((p) => ({ key: `pkg:${p.id}`, kind: "pkg", obj: p, title: tx("Paquete de {0}", BIKE_LABELS[p.area]) })),
    ...(engineOpen(team, session.season) ? [{ key: "engine", kind: "engine", obj: { ...team.engineSpec.b, area: "motor" }, title: tx("Motor nuevo") }] : []),
    ...(team.pendingPrototypes || []).filter((p) => p.est).map((p) => ({ key: `proto:${p.id}`, kind: "proto", obj: p, title: tx("Prototipo de {0}", BIKE_LABELS[p.area]) })),
  ];
  const downsideText = (o) => (o.est?.downsideSeen && o.downsideArea ? txj("Contrapartida: {0} en {1}", `-${o.downsideAmount}`, BIKE_LABELS[o.downsideArea]) : null);

  const best = Object.values(session.best || {}).sort((a, b) => a.time - b.time);
  const finalPre = done && session.eventId === "buriram";
  const mustEngine = finalPre && engineOpen(team, session.season) && !rules?.freeEngine;
  const mustProtos = finalPre && (team.pendingPrototypes || []).length > 0;
  const blocked = mustEngine || mustProtos;
  const fixCost = Math.round(CONCEPT_FIX_COST * scale);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <BroadcastHeader Icon={FlaskConical} kicker={kicker} title={testName(session.eventId)} sub={`${tGp(CIRCUITS[ev.circuit])} · ${circuit?.flag || ""}`} />

      <div className="flex items-center justify-between gap-3 mb-2">
        <SlantTag color={withAlpha(color, 0.9)} textColor="#fff"><Timer size={11} />{status}</SlantTag>
        {rules && <span className="text-[11px]" style={{ color: COLORS.muted }}>{txj("Concesiones: rango {0}", rules.rank)}</span>}
      </div>
      <BlockStrip session={session} color={color} />

      {session.lastBlock && (
        <>
          <SectionBar color={color} Icon={Wrench}>{(() => { const b = blockLabel(session.lastBlock.index); return txj("Lo que ha dado la tanda · Día {0}, {1}", b.day, b.half.toLowerCase()); })()}</SectionBar>
          {session.lastBlock.wet && <div className="mb-2"><BroadcastAlert color="#6FA8DC" Icon={CloudRain}><span style={{ color: COLORS.text }}>{tx("Ha llovido: la pista mojada da la mitad de información.")}</span></BroadcastAlert></div>}
          <div className="space-y-1.5 mb-5">
            {session.lastBlock.lines.map((l) => (
              <div key={l.riderId} className="relative overflow-hidden rounded-lg pl-3 pr-3 py-2" style={{ background: `linear-gradient(115deg, ${withAlpha(TONE[l.tone] || COLORS.muted, 0.16)}, ${COLORS.panel2} 65%)`, border: `1px solid ${COLORS.rule}` }}>
                <span className="absolute left-0 inset-y-0 w-1" style={{ background: TONE[l.tone] || COLORS.muted }} />
                <p className="text-sm leading-snug flex items-start gap-1.5">{l.crashed && <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" style={{ color: COLORS.danger }} />}<span>{l.text}</span></p>
                {l.extra && <p className="text-xs mt-0.5" style={{ color: COLORS.danger }}>{l.extra}</p>}
              </div>
            ))}
          </div>
        </>
      )}

      {!done && (
        <>
          <SectionBar color={color}>{txj("Programa: día {0}, {1}", cur.day, cur.half.toLowerCase())}</SectionBar>
          <div className="space-y-2 mb-4">
            {riders.map((p) => {
              const items = testItemsFor(team, session, p);
              const conf = p.role === "titular" ? bikeConfidenceNow(p.rider, team, { categoryKey: "motogp", seasonNumber: session.season, round: session.round }) : null;
              return (
                <div key={p.id} className="relative overflow-hidden rounded-xl" style={{ background: teamGradient(color, 0.5), border: `1px solid ${COLORS.rule}` }}>
                  <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
                  <div className="relative flex gap-3 p-3">
                    <div className="flex-shrink-0 self-start"><RiderPhoto rider={p.rider} size={56} /></div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-base font-bold uppercase italic truncate pr-1" style={{ fontFamily: RAJ }}>{p.rider.name}</span>
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded flex-shrink-0" style={{ background: "rgba(11,13,17,0.55)", color: COLORS.muted }}>{ROLE_LABEL[p.role]()}</span>
                      </div>
                      <div className="text-[11px] mt-0.5 flex flex-wrap gap-x-3" style={{ color: COLORS.muted }}>
                        {conf != null && <span>{txj("Confianza {0}", Math.round(conf))}</span>}
                        <span>{txj("{0} vueltas", session.laps[p.id] || 0)}</span>
                        {p.role !== "probador" && <span>{txj("Puesta a punto {0} · Simulación {1}", Math.round(((session.tally?.setup?.[p.id] || 0) + (session.setupBlocks[p.id] || 0)) * 10) / 10, (session.tally?.racesim?.[p.id] || 0) + (session.raceSimBlocks[p.id] || 0))}</span>}
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {items.length ? items.map((it) => {
                          const obj = itemByKey(team, it.key);
                          const r = obj?.est ? estimateRange(obj.est) : null;
                          return (
                            <ChoiceButton key={it.key} color={color} active={session.plan[p.id] === it.key} onClick={() => onPlan(p.id, it.key)}>
                              {it.label}{r && <span className="ml-1 opacity-70">{r.lo === r.hi ? f(r.lo) : `${f(r.lo)}/${f(r.hi)}`}</span>}
                            </ChoiceButton>
                          );
                        }) : <span className="text-xs" style={{ color: COLORS.muted }}>{tx("Nada que probar")}</span>}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mb-6"><SlantButton color={color} onClick={onRun}><Timer size={18} />{txj("Rodar la tanda de la {0}", cur.half.toLowerCase())}</SlantButton></div>
        </>
      )}

      {session.nextBike && (
        <>
          <SectionBar color={color} Icon={Gauge}>{txj("La moto de {0}", seasonYear(seasonNumber + 1))}</SectionBar>
          <div className="mb-5">
            <ItemCard title={tx("Media frente a la actual")} est={session.nextBike.est} accent={color} />
            {(session.nextBike.hints || []).length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {session.nextBike.hints.map((h, i) => (
                  <span key={i} className="text-[11px] px-2 py-1 rounded" style={{ background: withAlpha(h.up ? GOOD : COLORS.danger, 0.15), color: h.up ? GOOD : COLORS.danger }}>
                    {h.name.split(" ").slice(-1)[0]}: {h.up ? txj("mejor de {0}", BIKE_LABELS[h.area].toLowerCase()) : txj("le falta {0}", BIKE_LABELS[h.area].toLowerCase())}
                  </span>
                ))}
              </div>
            )}
            <p className="text-xs mt-2" style={{ color: COLORS.muted }}>{tx("Los rivales también estrenan moto: lo que cuenta es mejorar más que ellos.")}</p>
          </div>
        </>
      )}

      {tested.length > 0 && (
        <>
          <SectionBar color={color} Icon={FlaskConical} count={tested.length}>{tx("Lo que estamos probando")}</SectionBar>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-5">
            {tested.map((it) => (
              <ItemCard key={it.key} title={it.title} est={it.obj.est} downside={downsideText(it.obj)} accent={color}
                sub={it.kind === "proto" ? <span>{tx("Moto del año que viene")}</span> : it.kind === "engine" ? <span>{rules?.freeEngine ? tx("Rango D: se puede cambiar en temporada") : tx("Se homologa en Buriram")}</span> : null} />
            ))}
          </div>
        </>
      )}

      {done && (
        <>
          <SectionBar color={GOOD} Icon={Check}>{tx("Decisiones")}</SectionBar>
          <div className="space-y-3 mb-5">
            {session.eventId !== "valencia" && engineOpen(team, session.season) && (session.eventId === "buriram" || rules?.freeEngine) && (
              <div className="rounded-xl p-3" style={{ background: COLORS.panel2, border: `1px solid ${mustEngine ? withAlpha(COLORS.gold, 0.6) : COLORS.rule}` }}>
                <div className="text-sm font-bold uppercase italic pr-1 mb-1" style={{ fontFamily: RAJ }}>{tx("Homologar el motor")}</div>
                <p className="text-xs mb-2" style={{ color: COLORS.muted }}>{rules?.freeEngine ? tx("Con el rango D el motor no se congela: podéis decidirlo más adelante.") : tx("El que elijáis queda congelado toda la temporada.")}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <SlantButton size="md" variant="ghost" color={COLORS.muted} onClick={() => onEngine("A")}>{tx("El del año pasado")}</SlantButton>
                  <SlantButton size="md" color={color} onClick={() => onEngine("B")}>{txj("El nuevo ({0})", (() => { const r = estimateRange(team.engineSpec.b.est); return r.lo === r.hi ? f(r.lo) : `${f(r.lo)} / ${f(r.hi)}`; })())}</SlantButton>
                </div>
              </div>
            )}

            {finalPre && (team.pendingPrototypes || []).map((p) => (
              <div key={p.id} className="rounded-xl p-3" style={{ background: COLORS.panel2, border: `1px solid ${withAlpha(COLORS.gold, 0.6)}` }}>
                <ItemCard title={tx("Prototipo de {0}", BIKE_LABELS[p.area])} est={p.est || { c: p.trueGain, w: 3, n: 0 }} downside={downsideText(p)} accent={color} />
                <div className="grid grid-cols-2 gap-2 mt-2">
                  <SlantButton size="md" variant="ghost" color={COLORS.danger} onClick={() => onProto(p.id, false)}><X size={16} />{tx("Descartarla")}</SlantButton>
                  <SlantButton size="md" color={GOOD} textColor="#fff" onClick={() => onProto(p.id, true)}><Check size={16} />{tx("Quedarnos con la pieza")}</SlantButton>
                </div>
              </div>
            ))}

            {session.eventId !== "valencia" && (team.pendingPackages || []).filter((p) => p.est && !p.approved).map((p) => (
              <div key={p.id} className="rounded-xl p-3" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
                <ItemCard title={tx("Paquete de {0}", BIKE_LABELS[p.area])} est={p.est} downside={downsideText(p)} accent={color} />
                <div className="grid grid-cols-2 gap-2 mt-2">
                  <SlantButton size="md" variant="ghost" color={COLORS.danger} onClick={() => onPackage(p.id, false)}><X size={16} />{tx("Descartar")}</SlantButton>
                  <SlantButton size="md" color={color} onClick={() => onPackage(p.id, true)}><PackageCheck size={16} />{tx("Montarlo")}</SlantButton>
                </div>
              </div>
            ))}

            {session.eventId === "valencia" && session.nextBike && (
              <div className="rounded-xl p-3" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
                <div className="text-sm font-bold uppercase italic pr-1 mb-1" style={{ fontFamily: RAJ }}>{txj("Hacia dónde llevar la moto de {0}", seasonYear(seasonNumber + 1))}</div>
                <p className="text-xs mb-2" style={{ color: COLORS.muted }}>{tx("No da más moto: cambia su carácter, y con él a qué pilotos les va y en qué circuitos rinde.")}</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 mb-3">
                  {[["potencia", tx("Potencia y frenada")], ["equilibrio", tx("Equilibrada")], ["paso", tx("Paso por curva")]].map(([k, label]) => (
                    <ChoiceButton key={k} color={color} active={vplan.concept === k} onClick={() => setVplan((v) => ({ ...v, concept: k }))}>{label}</ChoiceButton>
                  ))}
                </div>
                <div className="text-xs font-semibold mb-1.5">{tx("Prioridad del invierno")}</div>
                <div className="flex flex-wrap gap-1.5 mb-3">
                  <ChoiceButton color={color} active={!vplan.focus} onClick={() => setVplan((v) => ({ ...v, focus: null }))}>{tx("Ninguna")}</ChoiceButton>
                  {BIKE_AREA_KEYS.map((k) => (
                    <ChoiceButton key={k} color={color} active={vplan.focus === k} onClick={() => setVplan((v) => ({ ...v, focus: k }))}>{BIKE_LABELS[k]}</ChoiceButton>
                  ))}
                </div>
                <p className="text-[11px] mb-3" style={{ color: COLORS.muted }}>{tx("El área prioritaria gana 2 puntos y las demás pierden medio cada una.")}</p>
                <ChoiceButton color={COLORS.gold} active={vplan.fixConcept} onClick={() => setVplan((v) => ({ ...v, fixConcept: !v.fixConcept }))}>
                  {txj("Rehacer el concepto en invierno ({0})", `${Math.round(fixCost / 1000)}K €`)}
                </ChoiceButton>
                <p className="text-[11px] mt-1.5" style={{ color: COLORS.muted }}>{tx("Solo sirve si la moto nueva ha nacido torcida: le quita la mitad del fallo. Si ha nacido bien, el dinero se pierde.")}</p>
                {vplan.fixConcept && fixCost > budget && <p className="text-[11px] mt-1" style={{ color: COLORS.danger }}>{tx("No tenéis presupuesto para esto.")}</p>}
              </div>
            )}
          </div>
          {blocked && <p className="text-xs mb-2" style={{ color: COLORS.gold }}>{tx("Antes de empezar la temporada hay que homologar el motor y decidir qué prototipos os quedáis.")}</p>}
          <div className="mb-6"><SlantButton color={color} disabled={blocked || (vplan.fixConcept && fixCost > budget)} onClick={() => onContinue(session.eventId === "valencia" ? vplan : null)}>{ev.next ? txj("Seguir: {0}", testName(ev.next)) : tx("Continuar")}</SlantButton></div>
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
                      {r.crashed && <AlertTriangle size={13} style={{ color: COLORS.danger }} className="flex-shrink-0" />}
                    </span>
                    <span className="block text-[11px] truncate" style={{ color: COLORS.muted }}>{r.teamName}</span>
                  </span>
                  <span className="flex-shrink-0 text-sm sm:text-base font-bold italic pr-0.5" style={{ fontFamily: RAJ, color: i === 0 ? COLORS.gold : COLORS.text }}>{i === 0 ? formatRaceTime(r.time) : `+${(r.time - best[0].time).toFixed(3)}`}</span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
