import { useState } from "react";
import { AlertTriangle, Check, CloudRain, CloudSun, Flag, FlaskConical, Gauge, PackageCheck, Sun, Timer, Wrench, X } from "lucide-react";
import { BIKE_AREA_KEYS, BIKE_LABELS } from "../data/bikeAreas.js";
import { CIRCUITS, CIRCUIT_PROFILES, seasonYear } from "../data/circuits.js";
import { COLORS } from "../data/colors.js";
import { RiderPhoto } from "../components/RiderPhoto.jsx";
import { TeamNumberBadge } from "../components/TeamNumberBadge.jsx";
import { BroadcastAlert, BroadcastHeader, RAJ, SectionBar, SlantButton, SlantTag, withAlpha } from "../components/Broadcast.jsx";
import { PosBlock } from "../components/Standings.jsx";
import { formatRaceTime } from "../utils/raceSimulation.js";
import { CONCEPT_FIX_COST, MOTOGP_TESTS, SHORTLIST_MAX, baseTimeLabel, dayOptions, downsideLabel, sessionDone, sessionRiders, specOpen, testName, testObjective, testableItems, timeRangeLabel } from "../utils/motogpTesting.js";
import { concessionRulesFor } from "../utils/motogpConcessions.js";
import { tx, txj, tGp } from "../i18n/index.js";

const GOOD = "#4CAF7D";
const RAIN = "#6FA8DC";
const TONE = { favorable: GOOD, desfavorable: COLORS.danger, neutral: COLORS.muted };
const ROLE_LABEL = { titular: () => tx("Titular"), probador: () => tx("Probador"), fichaje: () => tx("Fichaje") };
const WEATHER = {
  0: { Icon: Sun, color: COLORS.gold, label: () => tx("Seco") },
  0.5: { Icon: CloudSun, color: RAIN, label: () => tx("Lluvia por la tarde") },
  1: { Icon: CloudRain, color: RAIN, label: () => tx("Mojado") },
};
const netOf = (it) => it.obj.est.c - (it.obj.est.downsideSeen ? it.obj.downsideAmount || 0 : 0);

function Card({ children, color, className = "" }) {
  return <div className={`rounded-xl p-3 ${className}`} style={{ background: `linear-gradient(160deg, ${COLORS.panel2}, ${COLORS.panel} 70%)`, border: `1px solid ${color || COLORS.rule}` }}>{children}</div>;
}

function Choice({ active, onClick, color, label, sub }) {
  return (
    <button onClick={onClick} className="w-full text-left rounded-xl px-3 py-2.5 transition-colors"
      style={{ background: active ? withAlpha(color, 0.25) : "rgba(11,13,17,0.45)", border: `1px solid ${active ? color : COLORS.rule}` }}>
      <span className="flex items-center gap-2">
        <span className="w-3.5 h-3.5 rounded-full flex-shrink-0" style={{ border: `2px solid ${active ? color : COLORS.muted}`, background: active ? color : "transparent" }} />
        <span className="text-sm font-bold uppercase italic pr-1" style={{ fontFamily: RAJ }}>{label}</span>
      </span>
      {sub && <span className="block text-xs mt-0.5 pl-5" style={{ color: COLORS.muted }}>{sub}</span>}
    </button>
  );
}

function Pill({ active, onClick, color, children }) {
  return (
    <button onClick={onClick} className="px-2.5 py-1.5 rounded-lg text-xs font-semibold"
      style={{ background: active ? withAlpha(color, 0.3) : "rgba(11,13,17,0.45)", border: `1px solid ${active ? color : COLORS.rule}`, color: active ? COLORS.text : "rgba(255,255,255,0.78)" }}>
      {children}
    </button>
  );
}

function ItemLine({ it }) {
  const est = it.obj.est;
  const runs = est.n === 1 ? tx("1 tanda en pista") : est.n ? txj("{0} tandas en pista", est.n) : tx("Solo banco de pruebas");
  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-bold uppercase italic truncate pr-1" style={{ fontFamily: RAJ }}>{it.label}</span>
        <span className="text-[11px] flex-shrink-0" style={{ color: COLORS.muted }}>{runs}</span>
      </div>
      <div className="text-sm mt-0.5" style={{ color: COLORS.text }}>{timeRangeLabel(est)}</div>
      {est.downsideSeen && it.obj.downsideArea && <div className="text-xs" style={{ color: COLORS.danger }}>{downsideLabel(it.obj)}</div>}
      {(est.opinions || []).length > 0 && (
        <div className="flex flex-wrap gap-x-3 mt-1 text-[11px]">
          {est.opinions.map((o) => <span key={o.riderId} style={{ color: TONE[o.tone] }}>● {o.name.split(" ").slice(-1)[0]}</span>)}
        </div>
      )}
    </div>
  );
}

export function TestSessionScreen({ session, team, accent, budget = 0, scale = 1, seasonNumber, onChoice, onRun, onPackage, onProto, onSpec, onContinue }) {
  const color = accent || COLORS.gold;
  const ev = MOTOGP_TESTS[session.eventId];
  const circuit = CIRCUIT_PROFILES[ev.circuit];
  const done = sessionDone(session);
  const riders = sessionRiders(session, team);
  const rules = concessionRulesFor(team, "motogp");
  const items = testableItems(team, session);
  const options = done ? [] : dayOptions(team, session);
  const tester = riders.find((p) => p.role === "probador")?.rider || null;
  const nextYear = seasonYear(seasonNumber + 1);

  const ranked = items.slice().sort((a, b) => netOf(b) - netOf(a));
  // Lo que elige el jugador; hasta entonces, lo que recomiendan los datos de ahora
  const [pickedShortlist, setShortlist] = useState(null);
  const shortlist = pickedShortlist ?? ranked.slice(0, SHORTLIST_MAX).map((i) => i.key);
  const [pickedBases, setBases] = useState({});
  const bases = {};
  Object.entries(session.bases || {}).forEach(([id, b]) => {
    const best = [["frenada", b.frenada.est.c], ["curva", b.curva.est.c]].sort((x, y) => y[1] - x[1])[0];
    bases[id] = pickedBases[id] || (best[1] > 0.05 ? best[0] : "equilibrada");
  });
  const [vplan, setVplan] = useState({ concept: "equilibrio", focus: null, fixConcept: false });

  const kicker = ev.phase === "pre" ? tx("Pretemporada") : ev.phase === "post" ? txj("Postemporada · Moto {0}", nextYear) : ev.unofficial ? tx("Test no oficial · Solo probadores") : tx("Test oficial");
  const dayNo = Math.min(session.dayIndex + 1, session.days);
  const status = done ? tx("Test terminado") : txj("Día {0} de {1}", dayNo, session.days);
  const best = Object.values(session.best || {}).sort((a, b) => a.time - b.time);

  // Lo que hay que decidir al acabar
  const isSepang = session.eventId === "sepang";
  const specsToDecide = ["aero", "motor"].filter((a) => specOpen(team, session.season, a) && (isSepang || (a === "motor" && rules?.freeEngine && session.eventId !== "valencia")));
  const mustSpecs = isSepang ? specsToDecide.filter((a) => !(a === "motor" && rules?.freeEngine)) : [];
  const mustProtos = isSepang && (team.pendingPrototypes || []).length > 0;
  const blocked = done && (mustSpecs.length > 0 || mustProtos);
  const fixCost = Math.round(CONCEPT_FIX_COST * scale);
  const fixBlocked = vplan.fixConcept && fixCost > budget;
  const choiceIsItem = !["setup", "racesim", "bases", "nextbike", "km", null, undefined].includes(session.choice);

  const continueLabel = ev.next ? txj("Seguir: {0}", testName(ev.next)) : tx("Continuar");
  const payload = { shortlist: session.eventId === "shakedown" && items.length > SHORTLIST_MAX ? shortlist : undefined, bases, vplan };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <BroadcastHeader Icon={FlaskConical} kicker={kicker} title={testName(session.eventId)} sub={`${tGp(CIRCUITS[ev.circuit]).split(" — ")[0]} ${circuit?.flag || ""}`} />

      <div className="mb-4"><BroadcastAlert color={color} Icon={Flag}><span style={{ color: COLORS.text }}>{testObjective(session.eventId, nextYear)}</span></BroadcastAlert></div>

      {/* Los días del test, con el tiempo previsto y lo que se hizo */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <SlantTag color={withAlpha(color, 0.9)} textColor="#fff"><Timer size={11} />{status}</SlantTag>
        {rules && <span className="text-[11px]" style={{ color: COLORS.muted }}>{txj("Concesiones: rango {0}", rules.rank)}</span>}
      </div>
      <div className="grid gap-1.5 mb-5" style={{ gridTemplateColumns: `repeat(${session.days}, minmax(0, 1fr))` }}>
        {session.weather.map((w, i) => {
          const W = WEATHER[w] || WEATHER[0];
          const current = i === session.dayIndex && !done;
          const past = i < session.dayIndex;
          const what = (session.history || []).find((h) => h.index === i);
          return (
            <div key={i} className="rounded-lg px-2 py-1.5 min-w-0" style={{ background: current ? withAlpha(color, 0.25) : COLORS.panel2, border: `1px solid ${current ? color : COLORS.rule}`, opacity: past ? 0.6 : 1 }}>
              <div className="flex items-center gap-1.5">
                <W.Icon size={13} style={{ color: W.color }} />
                <span className="text-xs font-bold uppercase italic pr-0.5" style={{ fontFamily: RAJ }}>{txj("Día {0}", i + 1)}</span>
              </div>
              <div className="text-[10px] leading-tight mt-0.5 truncate" style={{ color: COLORS.muted }}>{past && what?.label ? what.label : W.label()}</div>
            </div>
          );
        })}
      </div>

      {/* Parte del día */}
      {session.lastDay && (
        <>
          <SectionBar color={color} Icon={Wrench}>{txj("Parte del día {0}", session.lastDay.index + 1)}</SectionBar>
          <div className="space-y-1.5 mb-2">
            {session.lastDay.lines.map((l) => (
              <div key={l.riderId} className="relative overflow-hidden rounded-lg pl-3 pr-3 py-2" style={{ background: `linear-gradient(115deg, ${withAlpha(TONE[l.tone] || COLORS.muted, 0.15)}, ${COLORS.panel2} 65%)`, border: `1px solid ${COLORS.rule}` }}>
                <span className="absolute left-0 inset-y-0 w-1" style={{ background: TONE[l.tone] || COLORS.muted }} />
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-bold uppercase italic truncate pr-1" style={{ fontFamily: RAJ }}>{l.name}</span>
                  <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded flex-shrink-0" style={{ background: "rgba(11,13,17,0.55)", color: COLORS.muted }}>{ROLE_LABEL[l.role]()}</span>
                  {l.crashed && <AlertTriangle size={13} className="flex-shrink-0" style={{ color: COLORS.danger }} />}
                </div>
                <p className="text-sm leading-snug mt-0.5">{l.text}</p>
              </div>
            ))}
          </div>
          <div className="space-y-1 mb-5">
            {session.lastDay.itemNotes.map((n) => (
              <p key={n.key} className="text-sm"><strong>{n.label}:</strong> {n.range}{n.downside && <span style={{ color: COLORS.danger }}> · {n.downside}</span>}</p>
            ))}
          </div>
        </>
      )}

      {/* El programa de hoy */}
      {!done && (
        <>
          <SectionBar color={color}>{txj("Día {0}: ¿qué hacéis?", dayNo)}</SectionBar>
          {options.length ? (
            <div className="space-y-1.5 mb-2">
              {options.map((o) => <Choice key={o.key} color={color} active={session.choice === o.key} onClick={() => onChoice(o.key)} label={o.label} sub={o.sub} />)}
            </div>
          ) : <p className="text-sm mb-2" style={{ color: COLORS.muted }}>{tx("No hay nada nuevo que probar: los novatos se hacen a la moto.")}</p>}
          {tester && MOTOGP_TESTS[session.eventId].who === "all" && (
            <p className="text-xs mb-3" style={{ color: COLORS.muted }}>
              {choiceIsItem ? txj("{0} rueda con los titulares en lo mismo.", tester.name) : txj("Mientras, {0} sigue probando lo que menos se conoce.", tester.name)}
            </p>
          )}
          <div className="mb-6"><SlantButton color={color} onClick={onRun}><Timer size={18} />{txj("Rodar el día {0}", dayNo)}</SlantButton></div>
        </>
      )}

      {/* Lo que se sabe */}
      {items.length > 0 && !(done && session.eventId === "shakedown") && (
        <>
          <SectionBar color={color} Icon={FlaskConical} count={items.length}>{tx("Lo que sabemos de las piezas")}</SectionBar>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
            {items.map((it) => <Card key={it.key}><ItemLine it={it} /></Card>)}
          </div>
          <p className="text-xs mb-5" style={{ color: COLORS.muted }}>{tx("Tiempo por vuelta frente a lo que lleváis ahora: en negativo, más rápido.")}</p>
        </>
      )}

      {session.bases && (
        <>
          <SectionBar color={color} Icon={Gauge}>{tx("Bases de puesta a punto")}</SectionBar>
          <div className="space-y-2 mb-2">
            {riders.filter((p) => session.bases[p.id]).map((p) => (
              <Card key={p.id}>
                <div className="flex items-center gap-2.5">
                  <RiderPhoto rider={p.rider} size={44} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold uppercase italic truncate pr-1" style={{ fontFamily: RAJ }}>{p.rider.name}</div>
                    <div className="text-xs" style={{ color: COLORS.muted }}>{txj("Preparada para frenar: {0}", baseTimeLabel(session.bases[p.id].frenada.est))}</div>
                    <div className="text-xs" style={{ color: COLORS.muted }}>{txj("De paso por curva: {0}", baseTimeLabel(session.bases[p.id].curva.est))}</div>
                  </div>
                </div>
                {done && (
                  <div className="grid grid-cols-3 gap-1.5 mt-2">
                    {[["frenada", tx("Frenada")], ["equilibrada", tx("Equilibrada")], ["curva", tx("Curva")]].map(([k, label]) => (
                      <Pill key={k} color={color} active={bases[p.id] === k} onClick={() => setBases((b) => ({ ...b, [p.id]: k }))}>{label}</Pill>
                    ))}
                  </div>
                )}
              </Card>
            ))}
          </div>
          <p className="text-xs mb-5" style={{ color: COLORS.muted }}>{tx("Cuenta en clasificación y carrera de los cuatro primeros GP, frente a una moto equilibrada. Sin probarlas, los ingenieros solo pueden estimarlo.")}</p>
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

      {/* Decisiones al acabar */}
      {done && (
        <>
          <SectionBar color={GOOD} Icon={Check}>{tx("Decisiones")}</SectionBar>
          <div className="space-y-3 mb-5">
            {session.eventId === "shakedown" && items.length > SHORTLIST_MAX && (
              <Card color={withAlpha(COLORS.gold, 0.6)}>
                <div className="text-sm font-bold uppercase italic pr-1" style={{ fontFamily: RAJ }}>{tx("Qué viaja a Sepang")}</div>
                <p className="text-xs mb-2" style={{ color: COLORS.muted }}>{txj("Como mucho {0}: lo que se quede fuera no lo probarán los titulares.", SHORTLIST_MAX)}</p>
                <div className="space-y-1.5">
                  {ranked.map((it) => {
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
          <div className="mb-6"><SlantButton color={color} disabled={blocked || fixBlocked} onClick={() => onContinue(payload)}>{continueLabel}</SlantButton></div>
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
