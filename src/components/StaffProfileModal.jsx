import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { CountryFlag } from "./CountryFlag.jsx";
import { StaffPhoto } from "./StaffPhoto.jsx";
import { TeamLogo } from "./TeamLogo.jsx";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { Ring, SectionTitle, attrColor } from "./RiderProfileStats.jsx";
import { ContractTile, SecondaryAction, compactMoney } from "./RiderProfileModal.jsx";
import { COLORS } from "../data/colors.js";
import { CATEGORY_DATA } from "../data/categories.js";
import { BIKE_LABELS } from "../data/bikeAreas.js";
import { INTERIM_RATING, attrLabel, attrsForRole, crewPaceMod, roleLabel, scoutRegionLabel, staffContractEndSeason, staffContractYears, staffFireCost, staffOverall, staffRenewAsk } from "../utils/staff.js";
import { directorContribution, scoutContribution } from "../utils/scouting.js";
import { tx, txj } from "../i18n/index.js";

const DISPLAY = { fontFamily: "Rajdhani, sans-serif" };
const GREEN = "#3F9142";

function attrHint(key) {
  return {
    conocimiento: tx("Fiabilidad de lo que se desarrolla y calidad base."),
    innovacion: tx("Cuánto mejora la moto cada proyecto."),
    gestion: tx("Rapidez: proyectos más cortos."),
    reglajes: tx("Ritmo del piloto en clasificación y carrera."),
    estrategia: tx("Decisiones de carrera; pesa más en mojado."),
    comunicacion: tx("Moral del piloto."),
    ojeo: tx("Afina el potencial que ves de cada piloto."),
    contactos: tx("Qué parte de cada hornada de novatos detectas."),
    negociacion: tx("Lo bien que calculas lo que pedirá un piloto."),
    rapidez: tx("Semanas que tarda cada informe."),
    lectura: tx("Acierto de las valoraciones del informe."),
  }[key] || "";
}

/** Lo que aporta en el juego, en cifras, frente a un interino. */
function contributionLines(member, team) {
  const a = (k) => member.attrs?.[k] ?? INTERIM_RATING;
  const sign = (v) => `${v > 0 ? "+" : ""}${v}`;
  if (member.role === "scout") {
    const c = scoutContribution(team, member);
    return [
      [tx("Región"), scoutRegionLabel(member.region)],
      [tx("Informe"), txj("{0} sem · {1} en su región", c.weeks, c.weeksLocal)],
      [tx("Potencial"), txj("±{0} · ±{1} en su región", c.width, c.widthLocal)],
    ];
  }
  if (member.role === "dd") {
    const c = directorContribution(member);
    return [
      [tx("Novatos detectados"), `${c.rookiePct} %`],
      [tx("Potencial de novatos"), `±${c.rookieWidth}`],
      [tx("Lo que pide un piloto"), `±${c.askPct} %`],
    ];
  }
  if (member.role === "crew") {
    const dry = Math.round(((crewPaceMod(member, false) - crewPaceMod(null, false)) / 0.35) * 10) / 10;
    const wet = Math.round(((crewPaceMod(member, true) - crewPaceMod(null, true)) / 0.35) * 10) / 10;
    return [
      [tx("Ritmo en seco"), txj("{0} pts de moto", sign(dry))],
      [tx("Ritmo en mojado"), txj("{0} pts de moto", sign(wet))],
      [tx("Moral del piloto"), a("comunicacion") >= 70 ? tx("La sube") : a("comunicacion") < 50 ? tx("La baja") : tx("Neutral")],
    ];
  }
  // Calidad de cada proyecto: el jefe de área pesa un 75 %, el director técnico un 25 %
  const isTd = member.role === "td";
  const qualityShare = isTd ? a("conocimiento") * 0.25 - INTERIM_RATING * 0.25 : (a("innovacion") * 0.45 + a("conocimiento") * 0.3) - INTERIM_RATING * 0.75;
  const quality = Math.round(qualityShare * 0.8);
  const scope = isTd ? tx("Toda la I+D") : member.role === "electronica" ? `${BIKE_LABELS.electronica} · ${BIKE_LABELS.freno}` : BIKE_LABELS[member.role];
  return [
    [tx("Manda en"), scope],
    [tx("Mejora por proyecto"), `${sign(quality)} %`],
    [tx("Rapidez"), a("gestion") >= 70 ? tx("Proyectos más cortos") : a("gestion") < 50 ? tx("Proyectos más largos") : tx("Normal")],
  ];
}

/**
 * Ficha de un miembro del personal técnico, con el mismo formato que la
 * del piloto: cabecera con foto, bandera, nombre y equipo; pestañas
 * Datos y Contrato.
 *
 * mode "own": alguien de tu equipo (renovar, buscar sustituto, despedir).
 * mode "candidate": alguien del mercado (hacer oferta).
 */
export function StaffProfileModal({ member, team, categoryKey, rider, mode = "own", accent, scale, budget, seasonNumber = 1, round = 0, ask, fee = 0, replacing = null, targetRole = null, workTeam = null, onClose, onRenew, onFire, onReplace, onOffer }) {
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia?.("(max-width: 639px)").matches);
  useEffect(() => {
    const mq = window.matchMedia?.("(max-width: 639px)");
    if (!mq) return undefined;
    const on = () => setNarrow(mq.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  const [tab, setTab] = useState("datos");
  const [msg, setMsg] = useState(null);
  const [confirmFire, setConfirmFire] = useState(false);
  const askNow = !member ? 0 : mode === "own" ? staffRenewAsk(member, scale) : ask;
  const [salary, setSalary] = useState(askNow);
  const [years, setYears] = useState(2);
  if (!member) return null;

  const photoSize = narrow ? 84 : 100;
  const ov = staffOverall(member);
  const fireCost = staffFireCost(member);
  const replaceCost = replacing ? staffFireCost(replacing) : 0;
  const signingCost = (fee || 0) + replaceCost;
  const teamLabel = team ? team.name : tx("Libre");

  const submit = () => {
    if (mode === "own") {
      const r = onRenew(member.id, salary, years);
      setMsg(r?.ok ? { ok: true, text: tx("Renovado.") } : { ok: false, text: txj("No acepta. Quiere al menos {0}/año.", compactMoney(r?.ask || askNow)) });
      return;
    }
    if (signingCost > budget) { setMsg({ ok: false, text: tx("No tienes presupuesto para pagar la cláusula y el despido.") }); return; }
    const r = onOffer(salary, years);
    if (r?.ok) setMsg({ ok: true, text: txj("{0} se une a tu equipo.", member.name) });
    else if (r?.reason === "cooldown") setMsg({ ok: false, text: tx("Ya te dijo que no: no quiere volver a hablar hasta dentro de unos GP.") });
    else setMsg({ ok: false, text: txj("Rechaza la oferta. Pedía al menos {0}/año y no volverá a escucharte en unos GP.", compactMoney(r?.ask || askNow)) });
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.65)", zIndex: 75 }} onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl border" style={{ background: COLORS.panel, borderColor: COLORS.rule, maxHeight: "85vh", display: "flex", flexDirection: "column", boxShadow: "0 20px 50px rgba(0,0,0,0.45)" }} onClick={(e) => e.stopPropagation()}>
        {/* Cabecera, como la del piloto */}
        <div className="flex-shrink-0 rounded-t-2xl" style={{ borderBottom: `1px solid ${COLORS.rule}`, background: `linear-gradient(120deg, ${COLORS.panel2} 0%, ${COLORS.panel} 75%)` }}>
          <div className="flex items-stretch gap-3 sm:gap-4 px-4 sm:px-5 py-4">
            <div className="relative flex-shrink-0" style={{ width: photoSize, height: photoSize }}>
              <div className="rounded-xl overflow-hidden" style={{ width: photoSize, height: photoSize, border: `2px solid ${accent}` }}>
                <StaffPhoto member={member} size={photoSize - 4} />
              </div>
              {rider && (
                <div className="absolute -bottom-1 -left-1 rounded-lg overflow-hidden flex" style={{ background: team?.color || accent, filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.5))" }}>
                  <RiderPhoto rider={rider} size={narrow ? 30 : 34} />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1 flex flex-col justify-between" style={{ height: photoSize }}>
              <div className="flex items-center gap-2 min-w-0">
                {member.nat && <span className="flex-shrink-0 flex"><CountryFlag nat={member.nat} width={narrow ? 22 : 26} /></span>}
                <h3 className="flex-1 text-xl sm:text-2xl font-bold min-w-0 line-clamp-2 leading-[1.05]" style={DISPLAY}>{member.name}</h3>
                <button onClick={onClose} aria-label={tx("Cerrar")} className="flex-shrink-0 p-1.5 rounded-full transition-transform active:scale-90 ml-auto" style={{ background: COLORS.panel, color: COLORS.muted }}><X size={16} /></button>
              </div>
              <div className="flex items-center gap-2 text-sm min-w-0" style={{ color: COLORS.text }}>
                {team && <TeamLogo team={team} size={20} />}
                <span className="font-semibold truncate">{teamLabel}</span>
              </div>
              {!narrow && <div style={{ height: 1, background: COLORS.rule }} />}
              <div className="text-xs sm:text-sm truncate" style={{ color: COLORS.muted }}>
                {[roleLabel(member.role), member.role === "scout" && member.region ? scoutRegionLabel(member.region) : null, rider ? txj("con {0}", rider.name) : null, categoryKey && CATEGORY_DATA[categoryKey]?.label, txj("{0} años", member.age)].filter(Boolean).join(" · ")}
              </div>
            </div>
          </div>
          {mode === "candidate" && targetRole && targetRole !== member.role && (
            <div className="px-4 sm:px-5 py-1.5 text-xs font-semibold text-center" style={{ background: "#E08E451A", color: "#E08E45", borderTop: "1px solid #E08E4540" }}>
              {txj("Cambiaría de puesto: de {0} a {1}.", roleLabel(member.role).toLowerCase(), roleLabel(targetRole).toLowerCase())}
            </div>
          )}
        </div>

        <div className="flex flex-shrink-0" style={{ borderBottom: `1px solid ${COLORS.rule}` }}>
          {[["datos", tx("Datos")], ["contrato", mode === "own" ? tx("Contrato") : tx("Fichaje")]].map(([key, label]) => (
            <button key={key} onClick={() => setTab(key)} className="flex-1 py-3 text-base sm:text-lg font-bold transition-colors"
              style={{ background: tab === key ? `${accent}12` : "transparent", color: tab === key ? accent : COLORS.muted, borderBottom: tab === key ? `3px solid ${accent}` : "3px solid transparent", marginBottom: -1, ...DISPLAY }}>
              {label}
            </button>
          ))}
        </div>

        <div className="p-5 pt-4 flex-1 min-h-0" style={{ overflowY: "auto" }}>
          {tab === "datos" && (
            <>
              <div className="flex items-center gap-4 mb-5">
                <div className="flex flex-col items-center text-center">
                  <Ring value={ov} color={accent}>
                    <span className="text-3xl font-bold leading-none" style={{ ...DISPLAY, color: accent }}>{ov}</span>
                  </Ring>
                  <span className="text-xs mt-1.5" style={{ color: COLORS.muted }}>{tx("Media")}</span>
                </div>
                <div className="flex-1 min-w-0 grid gap-1.5">
                  {contributionLines(member, workTeam || (mode === "own" ? team : null)).map(([label, value]) => (
                    <div key={label} className="flex items-baseline justify-between gap-2 rounded-lg px-3 py-1.5" style={{ background: COLORS.panel2 }}>
                      <span className="text-xs" style={{ color: COLORS.muted }}>{label}</span>
                      <span className="text-sm font-bold truncate" style={{ ...DISPLAY, color: COLORS.text }}>{value}</span>
                    </div>
                  ))}
                </div>
              </div>
              <SectionTitle>{tx("Atributos")}</SectionTitle>
              <div className="space-y-3">
                {attrsForRole(member.role).map((k) => {
                  const v = Math.round(member.attrs?.[k] ?? 0);
                  return (
                    <div key={k}>
                      <div className="flex items-baseline justify-between">
                        <span className="text-sm" style={{ color: COLORS.text }}>{attrLabel(k)}</span>
                        <span className="text-lg font-bold leading-none" style={{ ...DISPLAY, color: attrColor(v) }}>{v}</span>
                      </div>
                      <div className="h-1.5 rounded-full mt-1" style={{ background: COLORS.rule }}>
                        <div className="h-1.5 rounded-full" style={{ width: `${v}%`, background: attrColor(v) }} />
                      </div>
                      <div className="text-xs mt-1" style={{ color: COLORS.muted }}>{attrHint(k)}</div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === "contrato" && (
            <>
              <div className="grid grid-cols-3 gap-2 mb-4">
                {mode === "own" ? (
                  <>
                    <ContractTile label={tx("Contrato")} value={member.contractYears === 1 ? tx("Último año") : txj("{0} años", member.contractYears)} color={member.contractYears === 1 ? "#E08E45" : COLORS.text} sub={txj("Hasta la temporada {0}", staffContractEndSeason(member.contractYears, seasonNumber))} />
                    <ContractTile label={tx("Salario/año")} value={compactMoney(member.salary)} title={`€${(member.salary || 0).toLocaleString()}`} />
                    <ContractTile label={tx("Pide para renovar")} value={compactMoney(askNow)} />
                  </>
                ) : (
                  <>
                    <ContractTile label={tx("Pide/año")} value={compactMoney(askNow)} />
                    <ContractTile label={tx("Cláusula")} value={fee ? compactMoney(fee) : "—"} color={fee ? "#E08E45" : COLORS.muted} />
                    <ContractTile label={replacing ? txj("Despido de {0}", replacing.name.split(" ").slice(-1)[0]) : tx("Despido")} value={replaceCost ? compactMoney(replaceCost) : "—"} color={replaceCost ? COLORS.danger : COLORS.muted} />
                  </>
                )}
              </div>

              {msg && <div className="mb-3 rounded-lg px-3 py-2 text-sm font-semibold" style={{ background: msg.ok ? `${GREEN}1F` : `${COLORS.danger}1F`, color: msg.ok ? "#6FCF7C" : COLORS.danger }}>{msg.text}</div>}

              {!(msg?.ok) && (
                <div className="mb-4 rounded-xl p-3.5" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
                  <h4 className="text-base font-bold mb-2.5" style={{ ...DISPLAY, color: COLORS.text }}>{mode === "own" ? tx("Renovación") : tx("Tu oferta")}</h4>
                  <div className="grid grid-cols-2 gap-2 text-sm mb-3">
                    <label className="flex flex-col gap-1" style={{ color: COLORS.muted }}>{tx("Sueldo anual")}
                      <input type="number" inputMode="numeric" step={1000} value={salary} onChange={(e) => setSalary(Math.max(0, Number(e.target.value) || 0))}
                        className="px-2 py-1.5 rounded font-mono" style={{ background: COLORS.panel, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
                    </label>
                    <div className="flex flex-col gap-1" style={{ color: COLORS.muted }}>{tx("Años")}
                      <div className="grid grid-cols-3 gap-1">
                        {[1, 2, 3].map((y) => (
                          <button key={y} onClick={() => setYears(y)} className="py-1.5 rounded font-bold"
                            style={{ background: years === y ? `${accent}26` : COLORS.panel, border: `1px solid ${years === y ? accent : COLORS.rule}`, color: COLORS.text, ...DISPLAY }}>{y}</button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs mb-2" style={{ color: COLORS.muted }}>{txj("Contrato hasta el final de la temporada {0}", staffContractEndSeason(staffContractYears(years, round), seasonNumber))}</div>
                  {mode === "candidate" && signingCost > 0 && <div className="text-xs mb-2" style={{ color: "#E08E45" }}>{txj("Pago al firmar: {0}", compactMoney(signingCost))}</div>}
                  <button onClick={submit} className="w-full py-3 rounded-xl text-base font-bold text-white transition hover:brightness-110 active:scale-[0.99]" style={{ background: GREEN, ...DISPLAY }}>
                    {mode === "own" ? tx("Proponer renovación") : tx("Hacer oferta")}
                  </button>
                </div>
              )}

              {mode === "own" && (
                <div className="flex gap-2">
                  <SecondaryAction color={COLORS.ice} onClick={onReplace} label={tx("Buscar sustituto")} sub={tx("Mercado de personal")} />
                  <SecondaryAction color={COLORS.danger} onClick={() => (confirmFire ? onFire(member.id) : setConfirmFire(true))} disabled={fireCost > budget}
                    label={confirmFire ? tx("Confirmar despido") : tx("Despedir ahora")} sub={txj("Indemnización: {0}", compactMoney(fireCost))} />
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
