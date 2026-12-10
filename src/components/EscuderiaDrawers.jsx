import { useState } from "react";
import { AlertTriangle, Award, FlaskConical, Flag, Hammer, Info, Lock, PackageCheck, Scale, Timer, TrendingDown, TrendingUp, Wrench, Zap } from "lucide-react";
import { projectBlockReason, regulationSummary, regulationsFor } from "../utils/bikeRegulations.js";
import { concessionRulesFor, concessionSummary } from "../utils/motogpConcessions.js";
import { RAJ, SCANLINES, withAlpha } from "./Broadcast.jsx";
import { SponsorLogo } from "./SponsorLogo.jsx";
import { compactMoneyHub } from "./EscTile.jsx";
import { categorize } from "./EconomyPanel.jsx";
import { COLORS } from "../data/colors.js";
import { BIKE_AREA_KEYS, BIKE_LABELS } from "../data/bikeAreas.js";
import { WAREHOUSE_ICONS, WAREHOUSE_LABELS, WAREHOUSE_PARTS } from "../data/warehouseParts.js";
import { isSideCalendarCategory, raceMainRoundsFor } from "../data/categoryCalendar.js";
import { isRestrictedMotoGpSatellite } from "../data/motogpBikeTiers.js";
import { availableTestRider, canEnterWildcard, playerDevFund, canStartFacilityUpgrade, canStartProject, computeTechCapacity, devFeedback, ensureRD, factoryDowngradeSpec, factoryUpgradeSpec, projectSpec, riderFeedbackQuality, testRiderQuality, usedCapacity, wildcardsAllowed } from "../utils/bikeDevelopment.js";
import { styleLabel } from "../utils/bikeConfidence.js";
import { ensureSponsors } from "../utils/sponsors.js";
import { initWarehouse, warehouseCost } from "../utils/warehouseEngine.js";
import { factoryUpkeep, wildcardEntryCost } from "../utils/economy.js";
import { MOTOGP_TESTS, TEST_TYRES_PER_DAY, privateTestBlock, privateTestCost, privateTestItems, testName, testTyres, upcomingTests } from "../utils/motogpTesting.js";
import { CIRCUITS } from "../data/circuits.js";
import { tx, txj, tGp } from "../i18n/index.js";

/*
 * Lo que se ve al desplegar cada área del box de Escudería. El bloque
 * del box ya resume el estado; aquí va la gestión: decisiones, detalle
 * y lo que no cabe en el resumen. Mismo lenguaje en todas: franja de
 * datos clave, rótulos inclinados y tarjetas de acción con franja lateral.
 */

const GOOD = "#4CAF7D";
const BAD = COLORS.danger;
const DARK = "rgba(11,13,17,0.55)";

/* ---------- piezas comunes ---------- */

/** Franja de datos clave (los que no salen en el bloque) */
export function KpiStrip({ items }) {
  // Separadores con el hueco de la rejilla (fondo del filete); en móvil,
  // de cuatro datos se pasa a dos filas para que no se corten
  const cols = items.length > 3 ? "grid-cols-2 sm:grid-cols-4" : items.length === 3 ? "grid-cols-3" : "grid-cols-2";
  return (
    <div className={`relative overflow-hidden grid gap-px rounded-xl mb-4 ${cols}`} style={{ background: COLORS.rule, border: `1px solid ${COLORS.rule}` }}>
      {items.map((it, i) => (
        <div key={i} className="relative min-w-0 px-2 sm:px-3 py-2.5 text-center" style={{ background: "#14171D" }}>
          <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
          <div className="relative text-lg sm:text-2xl font-bold italic leading-none truncate pr-0.5" style={{ fontFamily: RAJ, color: it.color || COLORS.text }}>{it.value}</div>
          <div className="relative text-[9px] sm:text-[10px] uppercase tracking-wider mt-1 font-semibold leading-tight line-clamp-2" style={{ color: COLORS.muted, fontFamily: RAJ }}>{it.label}</div>
        </div>
      ))}
    </div>
  );
}

/** Rótulo de bloque dentro del cajón */
export function DrawerTitle({ children, color = COLORS.gold, right }) {
  return (
    <div className="flex items-center gap-2 mb-2.5 mt-1">
      <span className="h-4 w-1.5 flex-shrink-0" style={{ background: color, transform: "skewX(-18deg)" }} />
      <h4 className="text-sm font-bold uppercase italic tracking-wider pr-0.5 flex-shrink-0" style={{ fontFamily: RAJ, color: COLORS.text }}>{children}</h4>
      <div className="flex-1 h-px" style={{ background: `linear-gradient(90deg, ${COLORS.rule}, transparent)` }} />
      {right}
    </div>
  );
}

/** Explicación plegada: el "cómo funciona" solo si el jugador lo pide */
export function InfoNote({ children, label = null, hideLabel = null, Icon = Info }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-3">
      <button onClick={() => setOpen((v) => !v)} className="flex items-center gap-1.5 text-xs font-semibold hover:brightness-125" style={{ color: COLORS.muted }}>
        <Icon size={13} /> {open ? (hideLabel || tx("Ocultar cómo funciona")) : (label || tx("Cómo funciona"))}
      </button>
      {open && <p className="text-xs leading-relaxed mt-1.5 pl-5" style={{ color: COLORS.muted }}>{children}</p>}
    </div>
  );
}

/** Tarjeta de acción: franja lateral, título en cursiva y detalle */
export function ActionCard({ color, title, sub, right, onClick, disabled, tone = "solid", className = "" }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className={`relative overflow-hidden text-left rounded-xl pl-4 pr-3 py-2.5 flex items-center gap-3 disabled:opacity-35 disabled:cursor-not-allowed hover:brightness-125 transition ${className}`}
      style={{ background: tone === "solid" ? `linear-gradient(115deg, ${withAlpha(color, 0.26)}, ${DARK} 70%)` : DARK, border: `1px solid ${withAlpha(color, tone === "solid" ? 0.6 : 0.35)}` }}>
      <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: color }} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm sm:text-base font-bold uppercase italic tracking-wide truncate pr-1" style={{ fontFamily: RAJ, color: COLORS.text }}>{title}</span>
        {sub && <span className="block text-xs mt-0.5 truncate" style={{ color: COLORS.muted }}>{sub}</span>}
      </span>
      {right}
    </button>
  );
}

function Bar({ value, max, color, h = 6 }) {
  return (
    <div className="rounded-full w-full" style={{ height: h, background: "rgba(11,13,17,0.7)" }}>
      <div className="rounded-full" style={{ height: h, width: `${max > 0 ? Math.min(100, (value / max) * 100) : 0}%`, background: color }} />
    </div>
  );
}

/* ---------- MOTO: taller de I+D ---------- */

function ProjectSlot({ area, kind, team, budget, scale, accent, onStart, categoryKey }) {
  const active = (team.activeProjects || []).find((p) => p.area === area && p.kind === kind);
  const blocked = active ? null : projectBlockReason(team, area, kind, categoryKey);
  const { techBase } = ensureRD(team);
  const level = kind === "dev" ? team.bike[area] : techBase[area];
  const spec = projectSpec(area, level, kind, scale, team);
  const can = !active && !!canStartProject(team, area, kind, budget, scale);
  const label = kind === "dev" ? tx("Desarrollo") : tx("Investigación");
  const when = kind === "dev" ? tx("esta temporada") : tx("próxima temporada");
  if (active) {
    const pct = ((active.totalGp - active.remaining) / active.totalGp) * 100;
    return (
      <div className="rounded-lg p-2.5" style={{ background: withAlpha(accent, 0.12), border: `1px solid ${withAlpha(accent, 0.5)}` }}>
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-bold uppercase italic tracking-wide pr-0.5" style={{ fontFamily: RAJ }}><Timer size={12} style={{ color: accent }} />{label}</span>
          <span className="text-sm font-bold italic" style={{ fontFamily: RAJ, color: COLORS.text }}>{active.remaining}/{active.totalGp} GP</span>
        </div>
        <div className="mt-1.5"><Bar value={pct} max={100} color={accent} /></div>
        <div className="text-[11px] mt-1" style={{ color: COLORS.muted }}>{txj("Hasta +{0} · riesgo {1}%", active.gain, Math.round(active.failChance * 100))}</div>
      </div>
    );
  }
  if (blocked) {
    // Lo impide el reglamento de la categoría: se dice por qué
    return (
      <div className="rounded-lg p-2.5" style={{ background: DARK, border: `1px dashed ${COLORS.rule}` }}>
        <span className="flex items-center gap-1.5 text-xs font-bold uppercase italic tracking-wide pr-0.5" style={{ fontFamily: RAJ, color: COLORS.muted }}><Lock size={12} />{label}</span>
        <div className="text-[11px] mt-1 leading-snug" style={{ color: COLORS.muted }}>{blocked}</div>
      </div>
    );
  }
  return (
    <button disabled={!can} onClick={() => onStart(area, kind)}
      className="w-full text-left rounded-lg p-2.5 transition hover:brightness-125 disabled:opacity-35 disabled:cursor-not-allowed"
      style={{ background: DARK, border: `1px solid ${COLORS.rule}` }}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold uppercase italic tracking-wide pr-0.5" style={{ fontFamily: RAJ }}><Zap size={12} style={{ color: accent }} />{label}</span>
        <span className="text-sm font-bold italic" style={{ fontFamily: RAJ, color: GOOD }}>+{spec.gain}</span>
      </div>
      <div className="flex items-center justify-between gap-2 text-[11px] mt-1" style={{ color: COLORS.muted }}>
        <span className="truncate">{when}</span>
        <span className="flex-shrink-0 font-semibold" style={{ color: COLORS.text }}>{compactMoneyHub(spec.money)} · {spec.gp} GP</span>
      </div>
      {kind === "dev" && (team.seasonPackages?.[area] || 0) > 0 && (
        <div className="text-[11px] mt-0.5" style={{ color: COLORS.gold }}>{txj("Paquete n.º {0} del año en esta área: cada uno rinde menos", (team.seasonPackages[area] || 0) + 1)}</div>
      )}
      {playerDevFund(team) > 0 && (
        <div className="text-[11px] mt-0.5 text-right" style={{ color: GOOD }}>{playerDevFund(team) >= spec.money ? tx("lo paga el fondo de I+D") : txj("{0} del fondo de I+D", compactMoneyHub(playerDevFund(team)))}</div>
      )}
      <div className="flex items-center justify-between gap-2 text-[11px] mt-0.5" style={{ color: COLORS.muted }}>
        <span>{txj("{0} pts de capacidad", spec.capacity)}</span>
        <span className="flex-shrink-0" style={{ color: spec.failChance >= 0.3 ? BAD : spec.failChance >= 0.2 ? COLORS.gold : COLORS.muted }}>{txj("riesgo {0}%", Math.round(spec.failChance * 100))}</span>
      </div>
    </button>
  );
}

/* Pilotos en el desarrollo: qué aporta el probador (y sus wildcards en
   MotoGP) y cada titular. Ver utils/bikeDevelopment.js#devFeedback. */
function RidersDevSection({ team, category, accent, scale, onToggleWildcard }) {
  const tester = team.testRider;
  const fb = devFeedback(team);
  const available = availableTestRider(team);
  const qt = tester ? testRiderQuality(tester) : 0;
  const faster = Math.round((1 - 1 / (1 + fb.speedChance)) * 100);
  const isMotoGp = category === "motogp";
  const used = team.wildcardsUsed || 0;
  const allowed = wildcardsAllowed(team, category);
  const left = Math.max(0, allowed - used);
  const riderRow = (r) => {
    const q = riderFeedbackQuality(r, team);
    const note = q >= 0.82 ? tx("Encamina muy bien las piezas") : q >= 0.68 ? tx("Aporta lo normal") : tx("Aún aporta poco: le falta experiencia con esta moto");
    return (
      <div key={r.id} className="flex items-center gap-2.5 py-1.5" style={{ borderTop: `1px solid ${COLORS.rule}` }}>
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-semibold truncate" style={{ color: COLORS.text }}>{r.name}</span>
          <span className="block text-xs truncate" style={{ color: COLORS.muted }}>{tx(styleLabel(r))} · {note}</span>
        </span>
        <span className="text-xs font-bold tabular-nums flex-shrink-0" style={{ color: q >= 0.82 ? GOOD : q >= 0.68 ? COLORS.muted : COLORS.gold }}>{Math.round(q * 100)}</span>
      </div>
    );
  };
  return (
    <>
      <DrawerTitle color={accent}>{tx("Pilotos en el desarrollo")}</DrawerTitle>
      <div className="rounded-xl p-3 mb-4" style={{ background: DARK, border: `1px solid ${COLORS.rule}` }}>
        {tester ? (
          <div className="flex items-start gap-2.5 pb-2">
            <Wrench size={16} className="flex-shrink-0 mt-0.5" style={{ color: available ? accent : COLORS.muted }} />
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-semibold" style={{ color: COLORS.text }}>{txj("Probador: {0}", tester.name)} <span className="font-bold tabular-nums ml-1" style={{ color: qt >= 0.7 ? GOOD : COLORS.muted }}>{Math.round(qt * 100)}</span></span>
              <span className="block text-xs mt-0.5 leading-snug" style={{ color: COLORS.muted }}>
                {available
                  ? txj("Sus kilómetros acortan los proyectos (un {0} % de media) y bajan su riesgo; con él, las pruebas de pretemporada leen mejor los prototipos.", faster)
                  : tx("Ahora no prueba (lesionado o sustituyendo a un titular): los proyectos van a su ritmo normal.")}
              </span>
            </span>
          </div>
        ) : (
          <p className="text-xs pb-2 leading-snug" style={{ color: COLORS.muted }}>{isMotoGp ? tx("Sin piloto probador: los proyectos van a su ritmo normal y las pruebas de pretemporada son menos fiables.") : tx("En esta categoría no hay pilotos probadores: el desarrollo depende del equipo técnico y de tus titulares.")}</p>
        )}
        {(team.riders || []).filter((r) => !r.onLoan).map(riderRow)}
        <p className="text-[11px] mt-2 leading-snug" style={{ color: COLORS.muted }}>{tx("Un piloto técnico y con años en la marca saca algo más de cada pieza y reduce su riesgo. Motor y frenos hacen la moto más agresiva; chasis y aerodinámica, más de paso por curva: cada pieza le gustará más a uno u otro según su estilo.")}</p>
      </div>
      {isMotoGp && tester && onToggleWildcard && allowed === 0 && (
        <p className="text-xs mb-4 leading-snug" style={{ color: COLORS.muted }}>{tx("Sin wildcards: las concesiones de rango A no permiten que tu probador corra ningún GP este año.")}</p>
      )}
      {isMotoGp && tester && onToggleWildcard && allowed > 0 && (
        <div className="mb-4">
          <ActionCard className="w-full" color={team.wildcardNext ? GOOD : accent} tone={team.wildcardNext ? "solid" : "ghost"}
            disabled={!team.wildcardNext && !canEnterWildcard(team, category)} onClick={onToggleWildcard}
            title={team.wildcardNext ? txj("{0} correrá el próximo GP como wildcard", tester.name) : txj("Inscribir a {0} como wildcard", tester.name)}
            sub={team.wildcardNext ? tx("Pulsa para anularlo") : txj("Adelanta los proyectos · {0} · quedan {1} de {2}", compactMoneyHub(wildcardEntryCost(scale, team.tier, category)), left, allowed)}
            right={<Flag size={18} style={{ color: team.wildcardNext ? GOOD : accent }} className="flex-shrink-0" />} />
        </div>
      )}
    </>
  );
}

/* Test de MotoGP: el próximo test oficial y los test privados del
   probador entre GP (utils/motogpTesting.js). */
function TestsSection({ team, budget, scale, accent, round, seasonNumber, satellite, onPrivateTest, autoTests, onToggleAutoTests }) {
  const [item, setItem] = useState(null);
  const [days, setDays] = useState(1);
  const next = upcomingTests(round)[0];
  const block = privateTestBlock(team, { round, season: seasonNumber, satellite });
  const tyres = testTyres(team, seasonNumber);
  const items = satellite ? [] : privateTestItems(team, seasonNumber);
  const chosen = items.find((i) => i.key === item) || items[0] || null;
  const cost = privateTestCost(scale, days);
  const maxDays = Math.min(2, Math.floor(tyres.left / TEST_TYRES_PER_DAY));
  const last = team.privateTest?.season === seasonNumber ? team.privateTest : null;
  return (
    <>
      <DrawerTitle color={accent}>{tx("Test")}</DrawerTitle>
      {onToggleAutoTests && (
        <div className="mb-3">
          <ActionCard className="w-full" color={accent} onClick={onToggleAutoTests}
            title={autoTests ? tx("Los test los hace el equipo") : tx("Los test los dirigís vosotros")}
            sub={autoTests ? tx("Como la IA. Pulsa para dirigirlos tú.") : tx("Pulsa para dejárselos al equipo.")}
            right={<FlaskConical size={18} style={{ color: autoTests ? GOOD : accent }} className="flex-shrink-0" />} />
        </div>
      )}
      {next && (
        <p className="text-xs mb-2 leading-snug" style={{ color: COLORS.muted }}>
          <FlaskConical size={13} style={{ color: accent, display: "inline", verticalAlign: "-2px", marginRight: 6 }} />
          {txj("Próximo: {0}, después del {1}", <strong key="n" style={{ color: COLORS.text }}>{testName(next)}</strong>, tGp(CIRCUITS[MOTOGP_TESTS[next].afterRound]).split(" — ")[0])}
          {MOTOGP_TESTS[next].unofficial ? ` · ${tx("solo probadores")}` : ""}
        </p>
      )}
      {!satellite && (
        <div className="rounded-xl p-3 mb-4" style={{ background: DARK, border: `1px solid ${COLORS.rule}` }}>
          <div className="flex items-baseline justify-between gap-2 mb-1">
            <span className="text-base font-bold uppercase italic pr-1" style={{ fontFamily: RAJ }}>{tx("Test privado del probador")}</span>
            <span className="text-xs flex-shrink-0" style={{ color: tyres.left < TEST_TYRES_PER_DAY ? BAD : COLORS.muted }}>{txj("Neumáticos: {0} de {1}", tyres.left, tyres.limit)}</span>
          </div>
          <p className="text-xs mb-2.5" style={{ color: COLORS.muted }}>{tx("Fuera de los test oficiales solo puede rodar el probador. Cada día gasta neumáticos de test, que reparte el reglamento según el rango de concesiones.")}</p>
          {block ? (
            <p className="text-sm" style={{ color: COLORS.gold }}>{block}</p>
          ) : !items.length ? (
            <p className="text-sm" style={{ color: COLORS.muted }}>{tx("Ahora mismo no tenéis nada que probar.")}</p>
          ) : (
            <>
              <div className="space-y-1.5 mb-2">
                {items.map((it) => {
                  const active = chosen?.key === it.key;
                  return (
                    <button key={it.key} onClick={() => setItem(it.key)} className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs"
                      style={{ background: active ? withAlpha(accent, 0.3) : "rgba(11,13,17,0.45)", border: `1px solid ${active ? accent : COLORS.rule}`, color: active ? COLORS.text : "rgba(255,255,255,0.75)" }}>
                      <span className="font-semibold">{it.label}</span>{it.sub && <span className="block opacity-75">{it.sub}</span>}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
                {[1, 2].map((d) => (
                  <button key={d} disabled={d > maxDays} onClick={() => setDays(d)} className="px-2.5 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-40"
                    style={{ background: days === d ? withAlpha(accent, 0.3) : "rgba(11,13,17,0.45)", border: `1px solid ${days === d ? accent : COLORS.rule}` }}>
                    {d === 1 ? tx("1 día") : tx("2 días")}
                  </button>
                ))}
                <span className="text-xs ml-1" style={{ color: COLORS.muted }}>{txj("{0} · {1} neumáticos", compactMoneyHub(cost), days * TEST_TYRES_PER_DAY)}</span>
              </div>
              <ActionCard color={accent} disabled={!chosen || cost > budget || days > maxDays} onClick={() => chosen && onPrivateTest(chosen.key, days)}
                title={tx("Salir a rodar")} sub={cost > budget ? tx("No hay presupuesto") : txj("{0} con {1}", chosen?.label || "", availableTestRider(team)?.name || "")}
                right={<FlaskConical size={18} style={{ color: accent }} className="flex-shrink-0" />} />
            </>
          )}
          {last && (
            <div className="mt-3 space-y-1">
              <div className="text-[11px] font-semibold" style={{ color: COLORS.muted }}>{txj("Último test privado: {0}", last.track)}</div>
              {(last.lines || []).slice(-4).map((l, i) => (
                <p key={i} className="text-xs leading-snug" style={{ color: l.tone === "favorable" ? GOOD : l.tone === "desfavorable" ? BAD : "rgba(255,255,255,0.75)" }}>{l.text}{l.extra ? ` ${l.extra}` : ""}</p>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}

export function MotoDrawer({ team, budget, scale, accent, category, motogpSeatTiers, startProject, onOpenPackageReview, onToggleWildcard, round = 0, seasonNumber = 1, onPrivateTest = null, autoTests = false, onToggleAutoTests = null }) {
  const cap = computeTechCapacity(team, budget);
  const used = usedCapacity(team);
  const active = (team.activeProjects || []).length;
  const pkgs = team.pendingPackages || [];
  const { techBase } = ensureRD(team);
  const isSatellite = isRestrictedMotoGpSatellite(team, category, motogpSeatTiers);
  // Copa monomarca: no hay taller de I+D que enseñar, solo el porqué
  if (regulationsFor(category).singleMake) {
    return (
      <div className="rounded-lg p-3 flex items-start gap-2.5" style={{ background: DARK, border: `1px solid ${COLORS.rule}` }}>
        <Scale size={16} className="flex-shrink-0 mt-0.5" style={{ color: accent }} />
        <p className="text-sm leading-snug" style={{ color: COLORS.text }}>{regulationSummary(category)}</p>
      </div>
    );
  }
  return (
    <>
      <KpiStrip items={[
        { label: tx("Capacidad técnica"), value: `${used}/${cap}`, color: used >= cap ? BAD : COLORS.text },
        { label: tx("Proyectos en marcha"), value: active },
        { label: tx("Paquetes por revisar"), value: pkgs.length, color: pkgs.length ? COLORS.gold : COLORS.text },
        { label: tx("Fondo de I+D del año"), value: compactMoneyHub(playerDevFund(team)), color: playerDevFund(team) > 0 ? GOOD : COLORS.muted },
      ]} />
      <div className="mb-4"><Bar value={used} max={cap} color={used >= cap ? BAD : accent} h={8} /></div>
      <InfoNote>{tx("Desarrollo mejora la moto de esta temporada; Investigación prepara la base de la del año que viene. Los dos comparten la misma capacidad técnica: cuanto más ocupes en uno, menos te queda para el otro.")} {tx("La marca y los patrocinadores ponen cada año un fondo solo para I+D: los proyectos se pagan primero de ahí y, cuando se acaba, de tu presupuesto. Lo que no gastes no se guarda para el año siguiente.")} {tx("El riesgo es la probabilidad de que la pieza no dé lo prometido: puede rendir menos, no mejorar nada o incluso ir peor que la que llevas. Lo baja sobre todo tu personal técnico, y también la fábrica, el probador y unos pilotos que sepan leer la moto.")}</InfoNote>
      {isSatellite && <p className="text-xs mb-3" style={{ color: COLORS.muted }}>{tx("Como equipo cliente de la fábrica, solo puedes adaptar la moto que te ceden a tus propios pilotos esta temporada — la investigación de cara al año que viene la decide la fábrica, no vosotros.")}</p>}

      {regulationSummary(category) && <InfoNote Icon={Scale} label={tx("Reglamento técnico de la categoría")} hideLabel={tx("Ocultar reglamento")}>{regulationSummary(category)}{concessionRulesFor(team, category) ? ` ${txj("Concesiones: tu marca está en el rango {0} ({1}). Se revisan a mitad y al final de la temporada según los puntos de los últimos 12 meses: A desde el 85 % de los posibles, B desde el 60 %, C desde el 35 % y D por debajo.", concessionRulesFor(team, category).rank, concessionSummary(concessionRulesFor(team, category).rank))}` : ""}</InfoNote>}

      {pkgs.length > 0 && onOpenPackageReview && (
        <>
          <DrawerTitle color={COLORS.gold}>{tx("Paquetes por revisar")}</DrawerTitle>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
            {pkgs.map((pkg) => (
              <ActionCard key={pkg.id} color={COLORS.gold} onClick={() => onOpenPackageReview(pkg.id)}
                title={txj("Paquete de {0}", BIKE_LABELS[pkg.area])} sub={pkg.approved ? tx("Fabricando piezas…") : tx("Pendiente de revisar")}
                right={<PackageCheck size={18} style={{ color: COLORS.gold }} className="flex-shrink-0" />} />
            ))}
          </div>
        </>
      )}

      <RidersDevSection team={team} category={category} accent={accent} scale={scale} onToggleWildcard={onToggleWildcard} />

      {category === "motogp" && onPrivateTest && <TestsSection team={team} budget={budget} scale={scale} accent={accent} round={round} seasonNumber={seasonNumber} satellite={isSatellite} onPrivateTest={onPrivateTest} autoTests={autoTests} onToggleAutoTests={onToggleAutoTests} />}

      {!regulationsFor(category).singleMake && <>
      <DrawerTitle color={accent}>{tx("Proyectos por área")}</DrawerTitle>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {BIKE_AREA_KEYS.map((k) => (
          <div key={k} className="rounded-xl p-3" style={{ background: `linear-gradient(160deg, ${COLORS.panel2}, ${COLORS.panel} 70%)`, border: `1px solid ${COLORS.rule}` }}>
            <div className="flex items-baseline justify-between mb-2">
              <span className="text-base font-bold uppercase italic tracking-wide pr-0.5" style={{ fontFamily: RAJ }}>{BIKE_LABELS[k]}</span>
              <span className="text-xs" style={{ color: COLORS.muted }}>
                <b className="text-lg italic" style={{ fontFamily: RAJ, color: COLORS.text }}>{Math.round(team.bike[k])}</b>
                {!isSatellite && <span className="ml-1.5">{txj("base {0}", Math.round(techBase[k]))}</span>}
              </span>
            </div>
            <div className="space-y-1.5">
              <ProjectSlot area={k} kind="dev" team={team} budget={budget} scale={scale} accent={accent} onStart={startProject} categoryKey={category} />
              {!isSatellite && <ProjectSlot area={k} kind="research" team={team} budget={budget} scale={scale} accent={accent} onStart={startProject} categoryKey={category} />}
            </div>
          </div>
        ))}
      </div>
      </>}
    </>
  );
}

/* ---------- ECONOMÍA ---------- */

function TrendChart({ values, color }) {
  if (!values || values.length < 2) {
    return <div className="h-24 flex items-center justify-center text-xs" style={{ color: COLORS.muted }}>{tx("La evolución aparecerá con los primeros movimientos.")}</div>;
  }
  const min = Math.min(...values), max = Math.max(...values);
  const span = Math.max(1, max - min);
  const w = 300, h = 90;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 6 - ((v - min) / span) * (h - 12)]);
  const line = pts.map((p) => p.join(",")).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-24" preserveAspectRatio="none">
      <defs>
        <linearGradient id="ecoFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.35" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,${h} ${line} ${w},${h}`} fill="url(#ecoFill)" />
      <polyline points={line} fill="none" stroke={color} strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

function BreakdownRow({ label, value, max, color }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="truncate" style={{ color: COLORS.text }}>{label}</span>
        <span className="font-bold italic flex-shrink-0 pr-0.5" style={{ fontFamily: RAJ, color, fontSize: 15 }}>{compactMoneyHub(value)}</span>
      </div>
      <div className="mt-1"><Bar value={Math.abs(value)} max={max} color={color} h={5} /></div>
    </div>
  );
}

export function EconomyDrawer({ team, budget, seasonTotals, economyLog, category, round, seasonNumber }) {
  const t = seasonTotals || {};
  const log = economyLog || [];
  const seasonLog = log.filter((e) => e.seasonNumber === seasonNumber);
  const oneOff = { fichajes: 0, desarrollo: 0, investigacion: 0, ojeo: 0 };
  seasonLog.forEach((e) => { const c = categorize(e.label); if (oneOff[c] !== undefined && e.amount < 0) oneOff[c] += -e.amount; });
  const income = [[tx("Premios de carrera"), t.prize || 0], [tx("Ayuda del organizador"), t.support || 0], [tx("Aportación de la marca"), t.brand || 0], [tx("Patrocinios"), t.sponsors || 0], [tx("Alquiler de motos"), t.leases || 0]].filter(([, v], i) => (i !== 2 && i !== 4) || v > 0);
  const costs = [[tx("Coste de estructura"), t.runningCost || 0], [tx("Salarios de pilotos"), t.salaries || 0], [tx("Sueldos del personal técnico"), t.staffSalaries || 0], [tx("Mantenimiento de la Fábrica"), t.upkeep || 0]];
  const areas = [[tx("Fichajes"), oneOff.fichajes], [tx("Desarrollo"), oneOff.desarrollo], [tx("Investigación"), oneOff.investigacion], [tx("Ojeo"), oneOff.ojeo]];
  const maxRow = Math.max(1, ...income.map(([, v]) => v), ...costs.map(([, v]) => v), ...areas.map(([, v]) => v));

  const raceWeeks = isSideCalendarCategory(category) ? raceMainRoundsFor(category) : null;
  const gpsPlayed = raceWeeks ? raceWeeks.filter((w) => w < round).length : round;
  const roundsLeft = Math.max(0, (raceWeeks ? raceWeeks.length : 22) - gpsPlayed);
  const netPerGp = gpsPlayed > 0 ? (t.net || 0) / gpsPlayed : 0;
  const projected = (budget || 0) + netPerGp * roundsLeft;
  const payroll = (team.riders || []).reduce((s, r) => s + (r.salary || 0), 0)
    + Object.values(team.substitutes || {}).reduce((s, r) => s + (r.salary || 0), 0)
    + (team.staffMembers || []).reduce((s, m) => s + (m.salary || 0), 0);

  // Evolución del saldo: el registro solo guarda movimientos, así que se
  // reconstruye hacia atrás desde el saldo actual
  const trend = [];
  let running = budget || 0;
  trend.unshift(running);
  for (let i = log.length - 1; i >= 0 && trend.length < 24; i--) { running -= log[i].amount; trend.unshift(running); }
  const recent = [...log].reverse().slice(0, 8);

  return (
    <>
      <KpiStrip items={[
        { label: tx("Cierre previsto"), value: gpsPlayed > 0 ? compactMoneyHub(projected) : "—", color: projected < 0 ? BAD : COLORS.text },
        { label: tx("Neto por GP"), value: gpsPlayed > 0 ? `${netPerGp >= 0 ? "+" : "−"}${compactMoneyHub(Math.abs(netPerGp))}` : "—", color: netPerGp > 0 ? GOOD : netPerGp < 0 ? BAD : COLORS.text },
        { label: tx("GP por disputar"), value: roundsLeft },
        { label: tx("Masa salarial/año"), value: compactMoneyHub(payroll) },
      ]} />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3 mb-4">
        <div className="lg:col-span-3 rounded-xl p-3" style={{ background: DARK, border: `1px solid ${COLORS.rule}` }}>
          <DrawerTitle right={trend.length > 1 && (trend[trend.length - 1] >= trend[0] ? <TrendingUp size={15} style={{ color: GOOD }} /> : <TrendingDown size={15} style={{ color: BAD }} />)}>{tx("Evolución del saldo")}</DrawerTitle>
          <TrendChart values={trend} color={trend[trend.length - 1] >= trend[0] ? GOOD : BAD} />
        </div>
        <div className="lg:col-span-2 rounded-xl p-3" style={{ background: DARK, border: `1px solid ${COLORS.rule}` }}>
          <DrawerTitle>{tx("Últimos movimientos")}</DrawerTitle>
          {recent.length === 0 ? <p className="text-xs" style={{ color: COLORS.muted }}>{tx("Todavía no hay movimientos.")}</p> : (
            <div className="space-y-1">
              {recent.map((e, i) => (
                <div key={i} className="flex items-baseline justify-between gap-2 text-xs py-0.5" style={{ borderBottom: `1px solid ${COLORS.rule}` }}>
                  <span className="truncate" style={{ color: COLORS.text }}>{e.label}</span>
                  <span className="font-bold italic flex-shrink-0 pr-0.5" style={{ fontFamily: RAJ, color: e.amount >= 0 ? GOOD : BAD, fontSize: 14 }}>{e.amount >= 0 ? "+" : "−"}{compactMoneyHub(Math.abs(e.amount))}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl p-3" style={{ background: DARK, border: `1px solid ${COLORS.rule}` }}>
          <DrawerTitle color={GOOD}>{tx("Ingresos")}</DrawerTitle>
          <div className="space-y-2.5">{income.map(([l, v]) => <BreakdownRow key={l} label={l} value={v} max={maxRow} color={GOOD} />)}</div>
        </div>
        <div className="rounded-xl p-3" style={{ background: DARK, border: `1px solid ${COLORS.rule}` }}>
          <DrawerTitle color={BAD}>{tx("Gastos fijos")}</DrawerTitle>
          <div className="space-y-2.5">{costs.map(([l, v]) => <BreakdownRow key={l} label={l} value={v} max={maxRow} color={BAD} />)}</div>
        </div>
        <div className="rounded-xl p-3" style={{ background: DARK, border: `1px solid ${COLORS.rule}` }}>
          <DrawerTitle color={COLORS.gold}>{tx("Inversión por área")}</DrawerTitle>
          <div className="space-y-2.5">{areas.map(([l, v]) => <BreakdownRow key={l} label={l} value={v} max={maxRow} color={COLORS.gold} />)}</div>
        </div>
      </div>
    </>
  );
}

/* ---------- PATROCINADORES ---------- */

function YearsPips({ years, max = 4, color }) {
  return (
    <div className="flex gap-1">
      {Array.from({ length: Math.max(max, years) }).map((_, i) => (
        <span key={i} className="h-2 w-4" style={{ background: i < years ? color : "rgba(11,13,17,0.7)", transform: "skewX(-14deg)" }} />
      ))}
    </div>
  );
}

function SponsorContract({ kind, label, sponsor, offers, prospecting, searching, accent, onChoose, onSearch, onCancelSearch, onCancelContract }) {
  const [confirm, setConfirm] = useState(false);
  if (sponsor) {
    const cancelCost = Math.round(sponsor.payoutPerGp * sponsor.yearsLeft * 1.5);
    const atRisk = !sponsor.permanent && sponsor.scorelessStreak >= 2;
    return (
      <div className="relative overflow-hidden rounded-xl" style={{ background: `linear-gradient(160deg, ${COLORS.panel2}, ${COLORS.panel} 70%)`, border: `1px solid ${atRisk ? withAlpha(BAD, 0.6) : COLORS.rule}` }}>
        <div className="flex items-center justify-between px-3.5 pt-3">
          <span className="text-[11px] font-bold uppercase italic tracking-wider pr-0.5" style={{ fontFamily: RAJ, color: kind === "main" ? COLORS.gold : accent }}>{label}</span>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded" style={{ background: withAlpha(accent, 0.18), color: COLORS.text }}>{tx(sponsor.tier)}</span>
        </div>
        <div className="mx-3.5 mt-2 rounded-lg flex items-center justify-center" style={{ background: DARK, border: `1px solid ${COLORS.rule}`, height: 84 }}>
          <SponsorLogo name={sponsor.name} height={52} className="max-h-[52px] max-w-[85%]" />
        </div>
        <div className="grid grid-cols-3 gap-2 px-3.5 py-3">
          <div><div className="text-lg font-bold italic leading-none pr-0.5" style={{ fontFamily: RAJ, color: GOOD }}>+{compactMoneyHub(sponsor.payoutPerGp)}</div><div className="text-[9px] uppercase tracking-wider mt-1 font-semibold" style={{ color: COLORS.muted, fontFamily: RAJ }}>{tx("Por GP")}</div></div>
          <div><div className="text-lg font-bold italic leading-none pr-0.5" style={{ fontFamily: RAJ }}>{sponsor.bonusPerPoint > 0 ? `+${compactMoneyHub(sponsor.bonusPerPoint)}` : "—"}</div><div className="text-[9px] uppercase tracking-wider mt-1 font-semibold" style={{ color: COLORS.muted, fontFamily: RAJ }}>{tx("Por punto")}</div></div>
          <div>
            {sponsor.permanent ? <div className="text-lg font-bold italic leading-none" style={{ fontFamily: RAJ, color: COLORS.gold }}>∞</div> : <div className="pt-1"><YearsPips years={sponsor.yearsLeft} color={sponsor.yearsLeft <= 1 ? "#E08E45" : accent} /></div>}
            <div className="text-[9px] uppercase tracking-wider mt-1.5 font-semibold" style={{ color: COLORS.muted, fontFamily: RAJ }}>{sponsor.permanent ? tx("Permanente") : txj("{0} temp.", sponsor.yearsLeft)}</div>
          </div>
        </div>
        {atRisk && (
          <div className="mx-3.5 mb-3 text-xs flex items-start gap-1.5" style={{ color: BAD }}>
            <AlertTriangle size={13} className="flex-shrink-0 mt-px" />{txj("{0} carreras seguidas por debajo de lo esperado — el contrato corre riesgo de rescisión anticipada.", sponsor.scorelessStreak)}
          </div>
        )}
        {sponsor.permanent ? (
          <div className="mx-3.5 mb-3 text-xs flex items-start gap-1.5" style={{ color: COLORS.muted }}><Award size={13} className="flex-shrink-0 mt-px" />{tx("Patrocinio permanente: nunca se rescinde.")}</div>
        ) : (
          <div className="px-3.5 pb-3">
            <button onClick={() => (confirm ? (onCancelContract(kind), setConfirm(false)) : setConfirm(true))}
              className="w-full text-xs font-semibold py-2 rounded-lg hover:brightness-125 transition"
              style={{ background: confirm ? withAlpha(BAD, 0.2) : "transparent", border: `1px solid ${withAlpha(BAD, confirm ? 0.8 : 0.4)}`, color: BAD }}>
              {confirm ? txj("Confirmar rescisión · {0}", compactMoneyHub(cancelCost)) : txj("Rescindir contrato ({0})", compactMoneyHub(cancelCost))}
            </button>
          </div>
        )}
      </div>
    );
  }
  if (offers && offers.length) {
    const best = Math.max(...offers.map((o) => o.payoutPerGp));
    return (
      <div className="rounded-xl p-3" style={{ background: withAlpha(COLORS.gold, 0.08), border: `1px solid ${withAlpha(COLORS.gold, 0.55)}` }}>
        <div className="text-[11px] font-bold uppercase italic tracking-wider mb-2 pr-0.5" style={{ fontFamily: RAJ, color: COLORS.gold }}>{txj("{0} · elige una oferta", label)}</div>
        <div className="space-y-2">
          {offers.map((o) => (
            <button key={o.id} onClick={() => onChoose(kind, o)}
              className="w-full text-left rounded-lg p-2.5 flex items-center gap-3 hover:brightness-125 transition"
              style={{ background: DARK, border: `1px solid ${o.payoutPerGp === best ? withAlpha(GOOD, 0.6) : COLORS.rule}` }}>
              <span className="rounded-md flex items-center justify-center flex-shrink-0" style={{ background: "rgba(255,255,255,0.04)", width: 72, height: 36 }}>
                <SponsorLogo name={o.name} height={26} className="max-h-[26px] max-w-[64px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold truncate" style={{ color: COLORS.text }}>{o.name}</span>
                <span className="block text-[11px]" style={{ color: COLORS.muted }}>{tx(o.tier)} · {txj(o.years === 1 ? "{0} temporada" : "{0} temporadas", o.years)}{o.bonusPerPoint ? ` · +${compactMoneyHub(o.bonusPerPoint)}/pt` : ""}</span>
              </span>
              <span className="text-base font-bold italic flex-shrink-0 pr-0.5" style={{ fontFamily: RAJ, color: GOOD }}>+{compactMoneyHub(o.payoutPerGp)}<span className="text-[10px] not-italic font-semibold" style={{ color: COLORS.muted }}>/GP</span></span>
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-xl p-3" style={{ background: DARK, border: `1px dashed ${COLORS.rule}` }}>
      <div className="text-[11px] font-bold uppercase italic tracking-wider pr-0.5" style={{ fontFamily: RAJ, color: COLORS.muted }}>{label}</div>
      <div className="flex items-center justify-center my-3 text-sm italic" style={{ color: COLORS.muted }}>{tx("Hueco libre")}</div>
      {prospecting >= 2 && <p className="text-xs mb-2" style={{ color: COLORS.gold }}>{txj("{0} carreras seguidas superando lo esperado — está empezando a atraer interés.", prospecting)}</p>}
      {searching ? (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold" style={{ color: COLORS.gold }}>{tx("Buscando patrocinador activamente...")}</span>
          <button onClick={() => onCancelSearch(kind)} className="text-xs px-2.5 py-1 rounded-md" style={{ background: DARK, border: `1px solid ${COLORS.rule}`, color: COLORS.muted }}>{tx("Cancelar")}</button>
        </div>
      ) : (
        <ActionCard color={accent} onClick={() => onSearch(kind)} title={tx("Buscar patrocinador")} sub={tx("La oferta será algo más floja que una que llegue sola")} />
      )}
    </div>
  );
}

export function SponsorsDrawer({ team, accent, onChoose, onSearch, onCancelSearch, onCancelContract }) {
  const { sponsors, pendingSponsorOffers, sponsorProspecting, sponsorSearching } = ensureSponsors(team);
  const perGp = (sponsors.main?.payoutPerGp || 0) + (sponsors.secondary?.payoutPerGp || 0);
  const perPoint = (sponsors.main?.bonusPerPoint || 0) + (sponsors.secondary?.bonusPerPoint || 0);
  const minYears = Math.min(...[sponsors.main, sponsors.secondary].filter((s) => s && !s.permanent).map((s) => s.yearsLeft), 99);
  return (
    <>
      <KpiStrip items={[
        { label: tx("Ingreso por GP"), value: `+${compactMoneyHub(perGp)}`, color: GOOD },
        { label: tx("Bono por punto"), value: perPoint ? `+${compactMoneyHub(perPoint)}` : "—" },
        { label: tx("Próximo vencimiento"), value: minYears < 99 ? txj("{0} temp.", minYears) : "—", color: minYears <= 1 ? "#E08E45" : COLORS.text },
      ]} />
      <InfoNote>{tx("El pago y el nivel de cada patrocinador dependen del prestigio del equipo y de tus pilotos. Un mal tramo (varias carreras seguidas por debajo de tu expectativa) puede romper un contrato antes de tiempo; superarla de forma consistente atrae nuevos patrocinadores. Si un hueco lleva tiempo vacío, puedes salir a buscarlo tú.")}</InfoNote>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[["main", tx("Patrocinador principal")], ["secondary", tx("Patrocinador secundario")]].map(([kind, label]) => (
          <SponsorContract key={kind} kind={kind} label={label} sponsor={sponsors[kind]} offers={pendingSponsorOffers?.[kind]}
            prospecting={sponsorProspecting?.[kind] || 0} searching={sponsorSearching?.[kind]} accent={accent}
            onChoose={onChoose} onSearch={onSearch} onCancelSearch={onCancelSearch} onCancelContract={onCancelContract} />
        ))}
      </div>
    </>
  );
}

/* ---------- ALMACÉN ---------- */

export function WarehouseDrawer({ team, budget, scale, accent, ridersNeeded, onProduce, onUrgentProduce }) {
  const wh = team.warehouse || initWarehouse();
  const level = team.factory?.level || 0;
  const inProd = WAREHOUSE_PARTS.reduce((s, p) => s + (wh[p].orders || []).length, 0);
  const refill = WAREHOUSE_PARTS.reduce((s, p) => s + Math.max(0, 4 - wh[p].stock) * warehouseCost(p, scale, false, level), 0);
  return (
    <>
      <KpiStrip items={[
        { label: tx("Piezas por GP"), value: txj("{0} de cada", ridersNeeded) },
        { label: tx("En fabricación"), value: inProd, color: inProd ? accent : COLORS.text },
        { label: tx("Reponer a 4"), value: refill ? compactMoneyHub(refill) : "—" },
      ]} />
      <InfoNote>{tx("Cada piloto necesita una pieza de cada tipo para salir a pista. Las caídas rompen el carenado (y a veces más) y las averías, motor o frenos. Lo que encargas llega tras el próximo GP; la fabricación urgente cuesta el triple pero la tienes ya.")}</InfoNote>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {WAREHOUSE_PARTS.map((part) => {
          const p = wh[part];
          const Icon = WAREHOUSE_ICONS[part];
          const c = p.stock < ridersNeeded ? BAD : p.stock <= 2 ? COLORS.gold : GOOD;
          const normal = warehouseCost(part, scale, false, level);
          const urgent = warehouseCost(part, scale, true, level);
          return (
            <div key={part} className="relative overflow-hidden rounded-xl p-3" style={{ background: `linear-gradient(160deg, ${COLORS.panel2}, ${COLORS.panel} 70%)`, border: `1px solid ${p.stock < ridersNeeded ? withAlpha(BAD, 0.6) : COLORS.rule}` }}>
              <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: c }} />
              <div className="flex items-center gap-2.5 pl-1">
                <span className="flex items-center justify-center flex-shrink-0 rounded-lg" style={{ width: 36, height: 36, background: withAlpha(c, 0.16) }}><Icon size={18} style={{ color: c }} /></span>
                <div className="min-w-0 flex-1">
                  <div className="text-base font-bold uppercase italic tracking-wide truncate pr-1" style={{ fontFamily: RAJ }}>{WAREHOUSE_LABELS[part]}</div>
                  <div className="text-[11px]" style={{ color: (p.orders || []).length ? accent : COLORS.muted }}>
                    {(p.orders || []).length ? txj("+{0} llegando tras el GP", p.orders.length) : p.stock < ridersNeeded ? tx("No alcanza para correr") : tx("En stock")}
                  </div>
                </div>
                <div className="text-3xl font-bold italic leading-none pr-1" style={{ fontFamily: RAJ, color: c }}>{p.stock}</div>
              </div>
              <div className="grid grid-cols-2 gap-1.5 mt-3 pl-1">
                <button onClick={() => onProduce(part)} disabled={normal > budget}
                  className="rounded-lg px-2 py-1.5 text-left disabled:opacity-35 hover:brightness-125 transition" style={{ background: DARK, border: `1px solid ${COLORS.rule}` }}>
                  <span className="flex items-center gap-1 text-[11px] font-bold uppercase italic pr-0.5" style={{ fontFamily: RAJ }}><Hammer size={11} />{tx("Fabricar")}</span>
                  <span className="block text-xs font-semibold" style={{ color: COLORS.muted }}>{compactMoneyHub(normal)} · 1 GP</span>
                </button>
                <button onClick={() => onUrgentProduce(part)} disabled={urgent > budget}
                  className="rounded-lg px-2 py-1.5 text-left disabled:opacity-35 hover:brightness-125 transition" style={{ background: withAlpha(BAD, 0.12), border: `1px solid ${withAlpha(BAD, 0.55)}` }}>
                  <span className="flex items-center gap-1 text-[11px] font-bold uppercase italic pr-0.5" style={{ fontFamily: RAJ, color: BAD }}><Zap size={11} />{tx("Urgente")}</span>
                  <span className="block text-xs font-semibold" style={{ color: COLORS.muted }}>{compactMoneyHub(urgent)} · {tx("ya")}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

/* ---------- FÁBRICA ---------- */

export function FactoryDrawer({ team, budget, scale, accent, onStartUpgrade, onStartDowngrade }) {
  const { factory } = ensureRD(team);
  const spec = factoryUpgradeSpec(team, scale);
  const downSpec = factoryDowngradeSpec(team, scale);
  const canStart = !factory.upgrading && !!canStartFacilityUpgrade(team, "factory", budget, scale);
  const canDown = !factory.upgrading && !!downSpec;
  const withLevel = (lv) => ({ ...team, factory: { ...factory, level: lv } });
  const capNow = computeTechCapacity(team, budget);
  const capNext = spec ? computeTechCapacity(withLevel(Math.min(99, factory.level + spec.gain)), budget) : capNow;
  const disc = (lv) => Math.round((1 - Math.max(0.75, 1 - lv * 0.0025)) * 100);
  const nextLv = spec ? Math.min(99, factory.level + spec.gain) : factory.level;
  return (
    <>
      <InfoNote>{tx("Infraestructura general del equipo. Cuanto más alto el nivel, más capacidad técnica para la I+D, piezas más baratas de fabricar y menos riesgo en los proyectos. Mantenerla también cuesta: el mantenimiento sube con el nivel.")}</InfoNote>
      <DrawerTitle color={accent}>{tx("Lo que te da la fábrica")}</DrawerTitle>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-4">
        {[[tx("Capacidad técnica (I+D)"), `${capNow} pts`, spec ? `${capNext} pts` : null, GOOD],
          [tx("Ahorro al fabricar piezas"), `−${disc(factory.level)}%`, spec ? `−${disc(nextLv)}%` : null, GOOD],
          [tx("Mantenimiento por GP"), compactMoneyHub(factoryUpkeep(team, scale)), spec ? compactMoneyHub(factoryUpkeep(withLevel(nextLv), scale)) : null, BAD]].map(([label, now, next, nextColor]) => (
          <div key={label} className="rounded-xl px-3.5 py-3 flex items-center gap-3" style={{ background: DARK, border: `1px solid ${COLORS.rule}` }}>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: COLORS.muted, fontFamily: RAJ }}>{label}</div>
              <div className="text-2xl font-bold italic leading-none mt-1 pr-0.5" style={{ fontFamily: RAJ }}>{now}</div>
            </div>
            {next && !factory.upgrading && canStart && (
              <div className="text-right flex-shrink-0">
                <div className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: nextColor, fontFamily: RAJ }}>{tx("Al ampliar")}</div>
                <div className="text-lg font-bold italic leading-none mt-1 pr-0.5" style={{ fontFamily: RAJ, color: nextColor }}>{next}</div>
              </div>
            )}
          </div>
        ))}
      </div>
      <DrawerTitle color={accent}>{tx("Obras")}</DrawerTitle>
      {factory.upgrading ? (
        <div className="rounded-xl p-3.5" style={{ background: withAlpha(accent, 0.12), border: `1px solid ${withAlpha(accent, 0.55)}` }}>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-base font-bold uppercase italic tracking-wide pr-0.5" style={{ fontFamily: RAJ }}><Timer size={15} style={{ color: accent }} />{tx("Ampliación en marcha")}</span>
            <span className="text-lg font-bold italic" style={{ fontFamily: RAJ }}>{factory.upgrading.remaining}/{factory.upgrading.totalGp} GP</span>
          </div>
          <div className="mt-2"><Bar value={factory.upgrading.totalGp - factory.upgrading.remaining} max={factory.upgrading.totalGp} color={accent} h={8} /></div>
          <div className="text-xs mt-1.5" style={{ color: COLORS.muted }}>{txj("Al terminar: +{0} niveles", factory.upgrading.gain)}</div>
        </div>
      ) : factory.level >= 99 ? (
        <p className="text-sm" style={{ color: COLORS.gold }}>{tx("Nivel máximo alcanzado.")}</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <ActionCard color={accent} disabled={!canStart} onClick={onStartUpgrade}
            title={txj("Ampliar (+{0} niveles)", spec.gain)} sub={`${compactMoneyHub(spec.money)} · ${spec.gp} GP`} />
          {downSpec && (
            <ActionCard color={COLORS.gold} tone="ghost" disabled={!canDown} onClick={onStartDowngrade}
              title={txj("Reducir (-{0} niveles)", downSpec.step)} sub={txj("Recuperas {0}", compactMoneyHub(downSpec.refund))} />
          )}
        </div>
      )}
    </>
  );
}
