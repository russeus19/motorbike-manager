import { useState } from "react";
import { createPortal } from "react-dom";
import { CountryFlag } from "./CountryFlag.jsx";
import { StaffPhoto } from "./StaffPhoto.jsx";
import { TeamLogo } from "./TeamLogo.jsx";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { ChampionshipLogo, hasChampionshipLogo } from "./ChampionshipLogo.jsx";
import { RAJ, SCANLINES, teamGradient, withAlpha } from "./Broadcast.jsx";
import { ProfileShell, useNarrow } from "./ProfileShell.jsx";
import { Ring, SectionTitle, attrColor } from "./RiderProfileStats.jsx";
import { ContractTile, SecondaryAction, compactMoney } from "./RiderProfileModal.jsx";
import { COLORS } from "../data/colors.js";
import { CATEGORY_DATA } from "../data/categories.js";
import { BIKE_LABELS } from "../data/bikeAreas.js";
import { INTERIM_RATING, attrLabel, attrsForRole, crewPaceMod, roleLabel, scoutRegionLabel, staffContractEndSeason, staffContractYears, staffFireCost, staffOverall, staffRenewAsk } from "../utils/staff.js";
import { directorContribution, scoutContribution } from "../utils/scouting.js";
import { tx, txj } from "../i18n/index.js";

import { seasonYear } from "../data/circuits.js";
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
  const narrow = useNarrow();
  const [tab, setTab] = useState("datos");
  const [msg, setMsg] = useState(null);
  const [confirmFire, setConfirmFire] = useState(false);
  const askNow = !member ? 0 : mode === "own" ? staffRenewAsk(member, scale) : ask;
  const [salary, setSalary] = useState(askNow);
  const [years, setYears] = useState(2);
  if (!member) return null;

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

  // Cabecera de retransmisión, la misma que la ficha del piloto:
  // media + nombre, equipo, y abajo bandera, puesto y edad
  const teamColor = team?.color || COLORS.gold;
  const heroH = narrow ? 150 : 180;
  const facePx = narrow ? 120 : 172;
  const nameSize = narrow ? 24 : 36;
  const nameLine = narrow ? 26 : 38;
  const roleLine = [roleLabel(member.role), member.role === "scout" && member.region ? scoutRegionLabel(member.region) : null].filter(Boolean).join(" · ");
  const hero = (
    <div className="relative overflow-hidden" style={{ background: teamGradient(teamColor, 1.25) }}>
      <div className="absolute inset-0" style={{ background: SCANLINES }} />
      <div className="absolute inset-y-0 right-0 w-2/3" style={{ background: `radial-gradient(ellipse at 85% 20%, ${withAlpha(COLORS.gold, 0.14)}, transparent 65%)` }} />
      {team && (
        <div className="absolute -right-8 top-1/2 -translate-y-1/2 pointer-events-none" style={{ opacity: 0.1 }}>
          <TeamLogo team={team} size={narrow ? 170 : 240} />
        </div>
      )}
      {categoryKey && hasChampionshipLogo(categoryKey) && (
        <div className="absolute top-3 right-12 h-[30px] flex items-center">
          <ChampionshipLogo categoryKey={categoryKey} area={narrow ? 650 : 1300} maxHeight={narrow ? 18 : 26} maxWidth={narrow ? 64 : 100} style={{ filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.7))" }} />
        </div>
      )}
      <div className="relative flex items-end" style={{ minHeight: heroH }}>
        <div className="self-end -mb-px flex-shrink-0 ml-1 sm:ml-3" style={{ filter: "drop-shadow(0 8px 18px rgba(0,0,0,0.6))" }}>
          <StaffPhoto member={member} size={facePx} />
        </div>
        <div style={{ rowGap: narrow ? 8 : 12 }} className="min-w-0 flex-1 self-stretch flex flex-col justify-center pl-2 sm:pl-4 pr-4 sm:pr-8 pt-11 pb-3 sm:pt-5 sm:pb-4">
          <div className="flex items-start min-w-0" style={{ gap: narrow ? 8 : 12 }}>
            <div className="flex-shrink-0 flex items-center justify-center font-bold italic rounded" title={tx("Media")}
              style={{ height: nameLine, minWidth: Math.round(nameLine * 1.3), padding: "0 4px 0 2px", fontSize: Math.round(nameLine * 0.74), lineHeight: 1, fontFamily: RAJ, background: "rgba(11,13,17,0.85)", color: ov >= 80 ? attrColor(ov) : COLORS.text, boxShadow: "0 2px 6px rgba(0,0,0,0.4)" }}>
              {ov}
            </div>
            <h3 className="min-w-0 font-bold uppercase italic tracking-tight line-clamp-2 break-words pr-2" style={{ fontFamily: RAJ, fontSize: nameSize, lineHeight: `${nameLine}px` }}>{member.name}</h3>
          </div>
          <div className="min-w-0 flex items-center gap-2">
            {team && <TeamLogo team={team} size={narrow ? 22 : 30} />}
            <span className="text-sm sm:text-lg font-semibold truncate pr-1" style={{ fontFamily: RAJ, color: team ? COLORS.text : COLORS.muted }}>{teamLabel}</span>
          </div>
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            {member.nat && <span className="flex-shrink-0 flex"><CountryFlag nat={member.nat} width={narrow ? 22 : 28} /></span>}
            <span className="text-sm sm:text-base font-semibold truncate" style={{ fontFamily: RAJ, color: "rgba(255,255,255,0.8)" }}>{[roleLine, txj("{0} años", member.age)].join(" · ")}</span>
            {rider && (
              <span className="flex items-center gap-1.5 flex-shrink-0 min-w-0" title={txj("con {0}", rider.name)}>
                <span className="rounded-md overflow-hidden flex" style={{ background: "rgba(11,13,17,0.6)" }}><RiderPhoto rider={rider} size={narrow ? 24 : 30} /></span>
                {!narrow && <span className="text-sm truncate" style={{ color: "rgba(255,255,255,0.7)" }}>{rider.name}</span>}
              </span>
            )}
          </div>
        </div>
      </div>
      {mode === "candidate" && targetRole && targetRole !== member.role && (
        <div className="relative px-4 sm:px-5 py-1.5 text-xs font-semibold text-center" style={{ background: "#E08E452E", color: "#E08E45", borderTop: "1px solid #E08E4566" }}>
          {txj("Cambiaría de puesto: de {0} a {1}.", roleLabel(member.role).toLowerCase(), roleLabel(targetRole).toLowerCase())}
        </div>
      )}
    </div>
  );

  // Siempre a pantalla completa, como las fichas de pilotos y equipos: se
  // abre desde el cajón de Staff y, pintada dentro de él, salía encogida,
  // desplazada y sin tapar la barra de abajo
  return createPortal(
    <ProfileShell onClose={onClose} zIndex={75} hero={hero} tabs={[["datos", tx("Datos")], ["contrato", mode === "own" ? tx("Contrato") : tx("Fichaje")]]} tab={tab} onTab={setTab}>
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
                    <div key={label} className="relative overflow-hidden flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2 rounded-lg pl-3.5 pr-3 py-2" style={{ background: `linear-gradient(115deg, rgba(255,255,255,0.05), ${COLORS.panel2} 60%)`, border: `1px solid ${COLORS.rule}` }}>
                      <span className="absolute left-0 inset-y-0 w-1" style={{ background: accent }} />
                      <span className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: COLORS.muted, ...DISPLAY }}>{label}</span>
                      <span className="text-base font-bold italic truncate pr-0.5 leading-tight" style={{ ...DISPLAY, color: COLORS.text }}>{value}</span>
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
                    <ContractTile label={tx("Contrato")} value={member.contractYears === 1 ? tx("Último año") : txj("{0} años", member.contractYears)} color={member.contractYears === 1 ? "#E08E45" : COLORS.text} sub={txj("Hasta la temporada {0}", seasonYear(staffContractEndSeason(member.contractYears, seasonNumber)))} />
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
                  <SectionTitle>{mode === "own" ? tx("Renovación") : tx("Tu oferta")}</SectionTitle>
                  <div className="grid grid-cols-2 gap-2 text-sm mb-3">
                    <label className="flex flex-col gap-1" style={{ color: COLORS.muted }}>{tx("Sueldo anual")}
                      <input type="number" inputMode="numeric" step={1000} value={salary} onChange={(e) => setSalary(Math.max(0, Number(e.target.value) || 0))}
                        className="px-2 py-1.5 rounded tabular-nums font-semibold" style={{ background: COLORS.panel, color: COLORS.text, border: `1px solid ${COLORS.rule}` }} />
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
                  <div className="text-xs mb-2" style={{ color: COLORS.muted }}>{txj("Contrato hasta el final de la temporada {0}", seasonYear(staffContractEndSeason(staffContractYears(years, round), seasonNumber)))}</div>
                  {mode === "candidate" && signingCost > 0 && <div className="text-xs mb-2" style={{ color: "#E08E45" }}>{txj("Pago al firmar: {0}", compactMoney(signingCost))}</div>}
                  <button onClick={submit} className="w-full py-3 rounded-xl text-base font-bold uppercase italic tracking-wide text-white transition hover:brightness-110 active:scale-[0.99]" style={{ background: `linear-gradient(115deg, ${GREEN}, #2F7A33)`, ...DISPLAY }}>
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
    </ProfileShell>,
    document.body,
  );
}
