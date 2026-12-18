import { useState, useEffect } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Flag, MapPin, X } from "lucide-react";
import { BroadcastModal, RAJ, SlantTag, textOnColor } from "./Broadcast.jsx";
import { CountChip, GroupLabel, SlantPills, StatTile, ValueBar } from "./TabKit.jsx";
import { SessionRow } from "./SessionResults.jsx";
import { CountryFlag } from "./CountryFlag.jsx";
import { Panel } from "./UIPrimitives.jsx";
import { CategoryTabSelector } from "./CategoryTabSelector.jsx";
import { ATTRS } from "../data/attributes.js";
import { BIKE_AREA_KEYS, BIKE_LABELS } from "../data/bikeAreas.js";
import { CIRCUITS, CIRCUIT_PROFILES, dateForRound, displayCircuitProfile } from "../data/circuits.js";
import { calendarKindOf, circuitListFor, circuitProfileListFor, dateForCategoryWeek, hasRace1Session, isSideCalendarCategory, raceMainRoundsFor } from "../data/categoryCalendar.js";
import { COLORS } from "../data/colors.js";
import { findGpHistoryEntry } from "../utils/raceHistory.js";
import { bikeCircuitPace, circuitFitLabel } from "../utils/circuitFit.js";
import { tx, txj } from "../i18n/index.js";

const SHORT_MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
function formatShortDate(date) {
  return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`;
}

/** The detailed circuit breakdown (blurb, real specs, tags, tech/rider
 * demand bars) — shared between CircuitInfoPanel's own expanded state
 * (Info tab) and CircuitHero's "Ver información del circuito" toggle
 * (Inicio tab), so both read from one single piece of markup instead
 * of two copies that could drift apart. */
export function CircuitDetailContent({ circuitProfile, accent }) {
  const c = displayCircuitProfile(circuitProfile);
  const label = (k) => tx(k).replace(/:\s*$/, "");
  return (
    <div>
      <p className="text-sm mb-1.5" style={{ color: COLORS.text }}>{c.blurb}</p>
      <p className="text-xs mb-3" style={{ color: COLORS.muted }}>{c.style}</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
        <StatTile label={label("Año:")} value={c.built} />
        <StatTile label={label("Longitud:")} value={`${c.lengthKm} km`} />
        <StatTile label={label("Curvas izq/der:")} value={`${c.cornersLeft} / ${c.cornersRight}`} />
        <StatTile label={label("Recta principal:")} value={`${c.mainStraightM} m`} />
        <StatTile label={label("Sentido:")} value={c.direction} />
        <StatTile label={label("Clima:")} value={`☀️ ${c.dryPct}% · 🌧️ ${c.wetPct}%`} wrap />
      </div>
      {c.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {c.tags.map((tag) => <SlantTag key={tag} color="rgba(11,13,17,0.75)" textColor={accent}>{tx(tag)}</SlantTag>)}
        </div>
      )}
      <GroupLabel color={accent}>{tx("Exigencia técnica")}</GroupLabel>
      <div className="grid sm:grid-cols-2 gap-x-5 gap-y-2.5 mb-4">
        {BIKE_AREA_KEYS.map((k) => <ValueBar key={k} label={BIKE_LABELS[k]} value={c.tech[k]} color={accent} />)}
      </div>
      <GroupLabel color={accent}>{tx("Exigencia al piloto")}</GroupLabel>
      <div className="grid sm:grid-cols-2 gap-x-5 gap-y-2.5">
        {ATTRS.map((a) => <ValueBar key={a.key} label={a.label} value={c.riderWeight[a.key]} color={accent} />)}
      </div>
    </div>
  );
}

/* Cómo le va tu moto al circuito del próximo GP: ya cuenta en la carrera
   (utils/circuitFit.js), así que se enseña antes de correr. */
const FIT_TEXT = {
  great: { label: "Le va muy bien", color: "#3FB950" },
  good: { label: "Le va bien", color: "#7FC97F" },
  neutral: { label: "Ni le favorece ni le perjudica", color: null },
  bad: { label: "Le cuesta", color: "#E3A33B" },
  awful: { label: "Le cuesta mucho", color: "#E5534B" },
};

export function CircuitFitStrip({ circuitProfile, bike, accent }) {
  if (!circuitProfile?.tech || !bike) return null;
  const pace = bikeCircuitPace(bike, circuitProfile.tech);
  const fit = FIT_TEXT[circuitFitLabel(pace)];
  const byDemand = [...BIKE_AREA_KEYS].sort((a, b) => circuitProfile.tech[b] - circuitProfile.tech[a]);
  const plain = BIKE_AREA_KEYS.reduce((s, k) => s + (bike[k] ?? 0), 0) / BIKE_AREA_KEYS.length;
  const strong = [...BIKE_AREA_KEYS].sort((a, b) => (bike[b] - plain) - (bike[a] - plain));
  const names = (ks) => ks.map((k) => BIKE_LABELS[k].toLowerCase()).join(tx(" y "));
  const sign = pace >= 0.05 ? "+" : "";
  return (
    <div className="rounded-xl px-3.5 py-2.5 mt-2" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}` }}>
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-3">
        <span className="text-[11px] uppercase tracking-wider font-bold" style={{ color: COLORS.muted, fontFamily: RAJ }}>{tx("Tu moto en este circuito")}</span>
        <span className="text-sm font-bold italic tabular-nums sm:flex-shrink-0" style={{ fontFamily: RAJ, color: fit.color || COLORS.text }}>{tx(fit.label)} · {txj("{0}{1} de ritmo", sign, pace.toFixed(1).replace(".", ","))}</span>
      </div>
      <p className="text-xs mt-1 leading-snug" style={{ color: COLORS.muted }}>{txj("Aquí pesan sobre todo {0}; tu moto destaca en {1}.", names(byDemand.slice(0, 2)), names(strong.slice(0, 2)))}</p>
    </div>
  );
}

export function CircuitInfoPanel({ circuitProfile, accent, round, seasonNumber, daysUntilNextRace }) {
  const [expanded, setExpanded] = useState(false);
  const c = displayCircuitProfile(circuitProfile);
  const dateLabel = round != null && seasonNumber != null ? formatShortDate(dateForRound(round, seasonNumber)) : null;
  const daysLabel = daysUntilNextRace != null
    ? (daysUntilNextRace <= 0 ? tx("Esta semana") : daysUntilNextRace === 1 ? tx("Mañana") : tx("Quedan {0} días", daysUntilNextRace))
    : null;
  return (
    <Panel
      title={tx("Circuito")}
      icon={MapPin}
      accent={accent}
      onHeaderClick={() => setExpanded((v) => !v)}
      headerRight={
        <span className="flex items-center gap-2">
          {dateLabel && <span className="text-sm font-bold italic uppercase" style={{ fontFamily: RAJ, color: accent }}>{dateLabel}</span>}
          <span className="text-sm font-bold italic uppercase flex items-center gap-1.5" style={{ fontFamily: RAJ }}><CountryFlag nat={c.flag} width={20} /> {c.country}</span>
          {expanded ? <ChevronUp size={16} style={{ color: COLORS.muted }} /> : <ChevronDown size={16} style={{ color: COLORS.muted }} />}
        </span>
      }
    >
      {(daysLabel || !expanded) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mb-1">
          {daysLabel && <CountChip color={accent}>{daysLabel}</CountChip>}
          {!expanded && <span className="text-xs font-semibold" style={{ color: COLORS.muted }}>{txj("{0} km · {1} curvas · {2}", c.lengthKm, c.cornersLeft + c.cornersRight, c.direction)}</span>}
          {!expanded && <span className="text-xs font-semibold ml-auto" style={{ color: COLORS.muted }}>☀️ {c.dryPct}% · 🌧️ {c.wetPct}%</span>}
        </div>
      )}
      {expanded && <div className="mt-2" />}
      {expanded && <CircuitDetailContent circuitProfile={c} accent={accent} />}
    </Panel>
  );
}



const WEEKDAY_LABELS = [tx("Lunes"), tx("Martes"), tx("Miércoles"), tx("Jueves"), tx("Viernes"), tx("Sábado"), tx("Domingo")];
const MONTH_NAMES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"].map((m) => tx(m));

/** Which of the 22 shared master-calendar weeks (0-21) a given category
 * actually races on. MotoGP/Moto2/Moto3 share the full 22-round
 * CIRCUITS calendar directly — no rest weeks at all, every single week
 * is a race week. The Superbikes-family categories share a real 22-week
 * master clock but only race 12 of those weeks (WorldWCR fewer still,
 * 6 of the 12) — see data/superbikesCalendar.js and data/wcrCalendar.js,
 * already used by the old list view this replaces. */
function raceMasterRoundsForCategory(category) {
  return new Set(raceMainRoundsFor(category));
}

/** The real session structure this game actually simulates for a race
 * weekend — see App.jsx's runSprint/runSuperbikesRace1/runSuperpoleRace:
 * only MotoGP has a sprint (not Moto2/Moto3), and only Superbikes itself
 * has a Superpole Race (not Supersport/Sportbike/WorldWCR, which race a
 * standard Race 1 + Race 2 weekend). Training isn't implemented yet —
 * shown as a placeholder on the weekdays of an active race week, ready
 * for whenever that mechanic exists, rather than pretending it's real
 * today. */
function sessionLabelsForCategory(category, masterRound) {
  if (category === "motogp") return { saturday: tx("Clasificación · Sprint"), sunday: tx("Carrera") };
  // Moto3 Junior: Carrera 1 el sábado y Carrera 2 el domingo; en las
  // rondas de una sola carrera, como Moto2/Moto3
  if (calendarKindOf(category) === "junior") {
    return hasRace1Session(category, masterRound)
      ? { saturday: tx("Clasificación · Carrera 1"), sunday: tx("Carrera 2") }
      : { saturday: tx("Clasificación"), sunday: tx("Carrera") };
  }
  if (category === "moto2" || category === "moto3") return { saturday: tx("Clasificación"), sunday: tx("Carrera") };
  if (category === "superbikes") return { saturday: tx("Superpole · Carrera 1"), sunday: tx("Superpole Race · Carrera 2") };
  return { saturday: tx("Superpole · Carrera 1"), sunday: tx("Carrera 2") }; // supersport/sportbike/worldwcr
}

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** The player's own finishing result for a race day, pulled from the
 * exact snapshot recorded the moment that GP was simulated (never
 * recalculated) — a short "P3 · 16 pts" style line for a raced-and-
 * recorded day, or null if it hasn't happened yet or wasn't saved. */
function playerResultLine(entry, category, playerTeam) {
  if (!entry) return null;
  const rows = entry.results?.[category] || [];
  const mine = rows.filter((r) => playerTeam?.riders?.some((pr) => pr.id === r.riderId));
  if (!mine.length) return null;
  const best = mine.reduce((a, b) => ((a.crashed ? 999 : a.position) <= (b.crashed ? 999 : b.position) ? a : b));
  return best.crashed ? tx("DNF") : tx("P{0} · {1} pts", best.position, best.points);
}

function DayCell({ date, inMonth, isToday, raceInfo, accent, onOpenRace }) {
  return (
    <div className="relative overflow-hidden rounded-lg p-1 sm:p-2 flex flex-col gap-1 sm:gap-1.5 min-h-[64px] sm:min-h-[92px]" style={{ background: isToday ? `linear-gradient(160deg, ${accent}2A, ${COLORS.panel2} 70%)` : "rgba(11,13,17,0.45)", border: `1px solid ${isToday ? accent : COLORS.rule}`, opacity: inMonth ? 1 : 0.35 }}>
      <span className="text-sm font-bold italic leading-none" style={{ fontFamily: RAJ, color: isToday ? accent : COLORS.text }}>{date.getDate()}</span>
      {raceInfo?.kind === "race" && (
        <button onClick={() => onOpenRace(raceInfo.masterRound, raceInfo.defaultSession)}
          className="relative overflow-hidden rounded pl-2 pr-1.5 py-1 text-left transition hover:brightness-125" style={{ background: raceInfo.played ? `${accent}30` : `${accent}18`, border: `1px solid ${accent}66` }}>
          <span className="absolute left-0 inset-y-0 w-1" style={{ background: accent }} />
          {/* En el móvil la casilla es estrecha: solo una bandera y el resultado */}
          <div className="sm:hidden flex flex-col items-start gap-0.5">
            <Flag size={12} style={{ color: accent }} />
            {raceInfo.result && <div className="text-[10px] font-bold italic leading-none" style={{ fontFamily: RAJ, color: COLORS.text }}>{raceInfo.result.split(" · ")[0]}</div>}
          </div>
          <div className="hidden sm:block">
            <div className="text-[10px] font-bold uppercase italic leading-tight" style={{ fontFamily: RAJ, color: accent }}>{raceInfo.label}</div>
            <div className="text-[10px] leading-tight truncate" style={{ color: COLORS.muted }}>{raceInfo.circuitShort.charAt(0).toUpperCase() + raceInfo.circuitShort.slice(1)}</div>
            {raceInfo.result && <div className="text-[11px] font-bold italic mt-0.5" style={{ fontFamily: RAJ, color: COLORS.text }}>{raceInfo.result}</div>}
            {raceInfo.played && !raceInfo.result && <div className="text-[10px] mt-0.5" style={{ color: COLORS.muted }}>{tx("Disputada")}</div>}
          </div>
        </button>
      )}
      {raceInfo?.kind === "training" && (
        <div className="rounded px-1.5 py-1" style={{ border: `1px dashed ${COLORS.rule}` }}>
          <div className="hidden sm:block text-[10px] leading-tight" style={{ color: COLORS.muted }}>{tx("Entrenamiento")}</div>
        </div>
      )}
    </div>
  );
}

function GeneralCalendarView({ viewDate, accent, gpHistory, seasonNumber, category, round, playerTeam, circuitsShort, onOpenRace }) {
  const raceMasterRounds = raceMasterRoundsForCategory(category);
  const today = dateForRound(round, seasonNumber);

  // Standard month grid: Monday-start weeks, always 6 rows so the
  // height never jumps between months.
  const year = viewDate.getFullYear(), month = viewDate.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7; // 0=Monday
  const gridStart = new Date(year, month, 1 - startOffset);

  // Map every Sunday date across the season to its master round, so any
  // day in the visible grid can be tested against it directly.
  const sundayToMasterRound = new Map();
  for (let mr = 0; mr < 22; mr++) if (raceMasterRounds.has(mr)) sundayToMasterRound.set(dateForCategoryWeek(category, mr, seasonNumber).getTime(), mr);

  const cells = Array.from({ length: 42 }, (_, i) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + i);
    const dow = date.getDay(); // 0=Sun, 6=Sat
    let raceInfo = null;
    if (dow === 0 || dow === 6) {
      const sunday = dow === 0 ? date : new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
      const masterRound = sundayToMasterRound.get(new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate()).getTime());
      if (masterRound != null && raceMasterRounds.has(masterRound)) {
        const played = masterRound < round;
        const entry = played ? findGpHistoryEntry(gpHistory, seasonNumber, masterRound) : null;
        const sessionLabels = sessionLabelsForCategory(category, masterRound);
        raceInfo = {
          kind: "race",
          label: dow === 6 ? sessionLabels.saturday : sessionLabels.sunday,
          circuitShort: circuitsShort[masterRound] || "",
          played,
          result: dow === 0 ? playerResultLine(entry, category, playerTeam) : null,
          masterRound,
          // Saturday opens on whichever session actually happens first
          // that day (qualifying, since every category's own weekend
          // starts there); Sunday opens straight on the decisive race
          // — the modal's own session tabs cover everything else either
          // day, this just picks a sensible starting point.
          defaultSession: dow === 6 ? "qualifying" : "main",
        };
      }
    } else {
      // Weekday of an active race week: a placeholder for training,
      // ready for whenever that mechanic actually exists.
      const sundayOfThisWeek = new Date(date);
      sundayOfThisWeek.setDate(date.getDate() + (7 - dow) % 7);
      const masterRound = sundayToMasterRound.get(new Date(sundayOfThisWeek.getFullYear(), sundayOfThisWeek.getMonth(), sundayOfThisWeek.getDate()).getTime());
      if (masterRound != null && raceMasterRounds.has(masterRound)) raceInfo = { kind: "training" };
    }
    return { date, inMonth: date.getMonth() === month, isToday: sameDay(date, today), raceInfo };
  });

  return (
    <>
      <div className="grid grid-cols-7 gap-1.5 mb-1.5">
        {WEEKDAY_LABELS.map((d) => (
          <div key={d} className="text-[10px] font-bold uppercase tracking-wider text-center truncate" style={{ fontFamily: RAJ, color: COLORS.muted }}><span className="sm:hidden">{d.slice(0, 3)}</span><span className="hidden sm:inline">{d}</span></div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((c, i) => <DayCell key={i} {...c} accent={accent} onOpenRace={onOpenRace} />)}
      </div>
    </>
  );
}

export function CalendarPanel({ round, accent, gpHistory, seasonNumber, category, playerTeam }) {
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState("general");
  const [selectedRound, setSelectedRound] = useState(null);
  const [selectedSession, setSelectedSession] = useState("main");

  const isSbkCalendar = isSideCalendarCategory(category);
  const circuitsList = circuitListFor(category);
  const profilesList = circuitProfileListFor(category);
  const masterRoundFor = (i) => raceMainRoundsFor(category)[i];

  // The General tab's grid is addressed by master round (0-21, the
  // shared 22-week clock); the Carreras list and GpResultModal are
  // addressed by index into this category's OWN circuit list — for
  // MotoGP/Moto2/Moto3 those are literally the same number, but for
  // every Superbikes-family category they're not, so opening a race
  // clicked on the General grid needs converting back the other way.
  const indexForMasterRound = (masterRound) => {
    if (!isSbkCalendar) return masterRound;
    for (let i = 0; i < circuitsList.length; i++) if (masterRoundFor(i) === masterRound) return i;
    return null;
  };
  const openRaceFromGrid = (masterRound, session) => {
    const idx = indexForMasterRound(masterRound);
    if (idx == null) return;
    setSelectedRound(idx);
    setSelectedSession(session);
  };

  // Short circuit name per master round, for the General grid's compact
  // cards — every one of the 22 weeks that IS a race week for the
  // current category maps back to one of circuitsList's entries.
  const circuitsShort = {};
  circuitsList.forEach((c, i) => { circuitsShort[masterRoundFor(i)] = tx(c.split("—")[0].replace("Gran Premio de ", "").replace("Ronda de ", "").trim()); });

  const today = dateForRound(round, seasonNumber);
  const [viewDate, setViewDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1));

  // Bug fixed: viewDate's useState initial value only ever runs once,
  // on this component's first mount — season 1's month/year. Once the
  // season moved on (dateForRound shifts every round a full year
  // forward per season, see data/circuits.js), the calendar kept
  // showing season 1's dates while every race date it was trying to
  // match against was now a season ahead — nothing in the visible
  // grid could ever line up with sundayToMasterRound's entries, so
  // the whole month rendered empty. Resetting on seasonNumber
  // changing (not on every round, which would fight the "browse a
  // different month" buttons below) keeps the view correctly on the
  // new season the moment it starts, without giving up mid-season
  // browsing.
  useEffect(() => {
    setViewDate(new Date(today.getFullYear(), today.getMonth(), 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seasonNumber]);

  return (
    <Panel title={tx("Calendario")} icon={MapPin} accent={accent} onHeaderClick={() => setExpanded((v) => !v)}
      headerRight={expanded ? <ChevronUp size={16} style={{ color: COLORS.muted }} /> : <ChevronDown size={16} style={{ color: COLORS.muted }} />}>
      {expanded && (
        <div>
          <div className="mb-3">
            <SlantPills items={[["general", tx("General")], ["entrenamiento", tx("Entrenamiento")], ["carreras", tx("Carreras")]]} value={tab} onChange={setTab} color={accent} />
          </div>

          {tab === "general" && (
            <>
              <div className="flex items-center justify-between mb-3">
                <span className="text-lg font-bold uppercase italic" style={{ fontFamily: RAJ, color: COLORS.text }}>
                  {txj("{0} de {1}", MONTH_NAMES[viewDate.getMonth()], viewDate.getFullYear())}
                </span>
                <div className="flex items-center gap-1.5">
                  <button onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))}
                    className="w-8 h-8 rounded-full flex items-center justify-center hover:brightness-150" style={{ background: "rgba(11,13,17,0.7)", border: `1px solid ${COLORS.rule}` }}>
                    <ChevronLeft size={14} style={{ color: COLORS.text }} />
                  </button>
                  <button onClick={() => setViewDate(new Date(today.getFullYear(), today.getMonth(), 1))}
                    className="px-3 py-1 text-xs font-bold uppercase italic tracking-wider" style={{ fontFamily: RAJ, background: accent, color: textOnColor(accent), clipPath: "polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%)" }}>{tx("Hoy")}</button>
                  <button onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))}
                    className="w-8 h-8 rounded-full flex items-center justify-center hover:brightness-150" style={{ background: "rgba(11,13,17,0.7)", border: `1px solid ${COLORS.rule}` }}>
                    <ChevronRight size={14} style={{ color: COLORS.text }} />
                  </button>
                </div>
              </div>
              <GeneralCalendarView viewDate={viewDate} accent={accent} gpHistory={gpHistory} seasonNumber={seasonNumber} category={category} round={round} playerTeam={playerTeam} circuitsShort={circuitsShort} onOpenRace={openRaceFromGrid} />
            </>
          )}

          {tab === "entrenamiento" && (
            <div className="text-center py-8">
              <p className="text-sm font-semibold mb-1" style={{ color: COLORS.text }}>{tx("Próximamente")}</p>
              <p className="text-xs" style={{ color: COLORS.muted }}>{tx("El entrenamiento todavía no está implementado en el juego.")}</p>
            </div>
          )}

          {tab === "carreras" && (
            <div className="space-y-1.5 pr-1" style={{ maxHeight: 420, overflowY: "auto" }}>
              {circuitsList.map((c, i) => {
                const prof = profilesList[i];
                const masterRound = masterRoundFor(i);
                const status = masterRound < round ? tx("Disputada") : masterRound === round ? tx("Próxima") : tx("Pendiente");
                const statusColor = masterRound === round ? accent : COLORS.muted;
                return (
                  <button key={i} onClick={() => { setSelectedRound(i); setSelectedSession("main"); }}
                    className="relative overflow-hidden w-full flex items-center justify-between text-sm pl-1.5 pr-2.5 py-1.5 rounded-lg text-left transition hover:brightness-125"
                    style={{ background: masterRound === round ? `linear-gradient(90deg, ${accent}33, rgba(11,13,17,0.5) 60%)` : "rgba(11,13,17,0.45)", border: `1px solid ${masterRound === round ? accent : COLORS.rule}`, opacity: masterRound < round ? 0.6 : 1 }}>
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="w-7 h-6 flex items-center justify-center text-xs font-bold italic flex-shrink-0" style={{ fontFamily: RAJ, background: "rgba(11,13,17,0.8)", color: COLORS.text, clipPath: "polygon(4px 0, 100% 0, calc(100% - 4px) 100%, 0 100%)" }}>{i + 1}</span>
                      <CountryFlag nat={prof.flag} width={18} className="flex-shrink-0" />
                      <span className="truncate font-bold uppercase italic" style={{ fontFamily: RAJ }}>{(() => { const n = tx(c.split("—")[0].replace("Gran Premio de ", "").replace("Ronda de ", "").trim()); return n.charAt(0).toUpperCase() + n.slice(1); })()}</span>
                    </span>
                    <span className="flex items-center gap-2 flex-shrink-0 ml-2">
                      <span className="text-xs font-semibold" style={{ color: COLORS.muted }}>{formatShortDate(dateForCategoryWeek(category, masterRound, seasonNumber))}</span>
                      <span className="text-xs font-bold uppercase italic tracking-wide" style={{ fontFamily: RAJ, color: statusColor }}>{status}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
      {selectedRound !== null && (
        <GpResultModal
          round={selectedRound}
          circuitName={circuitsList[selectedRound]}
          isPlayed={masterRoundFor(selectedRound) < round}
          entry={findGpHistoryEntry(gpHistory, seasonNumber, masterRoundFor(selectedRound))}
          category={category}
          accent={accent}
          initialSession={selectedSession}
          onClose={() => setSelectedRound(null)}
        />
      )}
    </Panel>
  );
}

/**
 * Shows the full classification of a single Grand Prix's three
 * categories, exactly as it was recorded the moment that GP was
 * simulated (see utils/raceHistory.js) — never recalculated, so a
 * rider's later team change, injury or substitution never alters what's
 * shown here. Reuses the same modal shell and tabbed-category pattern
 * used elsewhere in the game rather than introducing a new visual style.
 */
/** Which sessions this entry can actually show, in weekend order — a
 * save from before this session-level tracking existed will have
 * main-race data with nothing else, falling back gracefully to just
 * "Carrera"/"Race 2" with no selector to switch away from. Every
 * category's own qualifying/sprint/race1/superpole is genuinely
 * available regardless of which one is actually being played (see
 * buildGpHistoryEntry's own doc comment) — a category simply won't
 * have a given session at all if it never runs one (Moto2/Moto3 have
 * no sprint, Supersport/Sportbike/WorldWCR have no superpole race). */
function availableSessions(entry, tabCategory) {
  const twoRaces = calendarKindOf(tabCategory) === "sbk" || (calendarKindOf(tabCategory) === "junior" && entry?.race1?.[tabCategory]?.length);
  const mainLabel = twoRaces ? tx("Carrera 2") : tx("Carrera");
  const sessions = [];
  if (entry?.qualifying?.[tabCategory]?.length) sessions.push({ key: "qualifying", label: tx("Clasificación") });
  if (tabCategory === "motogp" && entry?.sprint?.[tabCategory]?.length) sessions.push({ key: "sprint", label: tx("Sprint") });
  if (calendarKindOf(tabCategory) !== "main" && entry?.race1?.[tabCategory]?.length) sessions.push({ key: "race1", label: tx("Carrera 1") });
  if (tabCategory === "superbikes" && entry?.superpole?.[tabCategory]?.length) sessions.push({ key: "superpole", label: tx("Superpole Race") });
  sessions.push({ key: "main", label: mainLabel });
  return sessions;
}

function GpResultModal({ round, circuitName, isPlayed, entry, category, accent, initialSession, onClose }) {
  const [tab, setTab] = useState(category);
  const [session, setSession] = useState(initialSession && initialSession !== "main" ? initialSession : "main");
  const gpTitle = tx(circuitName.split("—")[0].trim());
  const sessions = entry ? availableSessions(entry, tab) : [];
  const rows = session === "main" ? entry?.results?.[tab] : entry?.[session]?.[tab];

  return (
    <BroadcastModal onClose={onClose} color={accent} maxWidth="max-w-xl"
      header={(
        <div className="px-4 sm:px-5 pt-4 pb-3 pr-12">
          <SlantTag><Flag size={12} />{txj("Ronda {0}{1}", round + 1, entry?.isWet ? tx(" · Carrera en mojado") : "")}</SlantTag>
          <h3 className="mt-1.5 text-2xl sm:text-3xl font-bold uppercase italic leading-none tracking-tight line-clamp-2" style={{ fontFamily: RAJ }}>{gpTitle}</h3>
          <button onClick={onClose} aria-label={tx("Cerrar")} className="absolute top-3 right-3 p-1.5 rounded-full"
            style={{ background: "rgba(11,13,17,0.7)", color: COLORS.text, border: `1px solid ${COLORS.rule}` }}><X size={16} /></button>
        </div>
      )}>
      {!isPlayed && (
        <p className="text-sm" style={{ color: COLORS.muted }}>{tx("Este Gran Premio todavía no se ha disputado.")}</p>
      )}
      {isPlayed && !entry && (
        <p className="text-sm" style={{ color: COLORS.muted }}>{tx("No se guardaron datos de este Gran Premio.")}</p>
      )}
      {isPlayed && entry && (
        <>
          <CategoryTabSelector value={tab} onChange={(v) => { setTab(v); setSession("main"); }} accent={accent} size="compact" />
          {sessions.length > 1 && (
            <div className="flex items-center gap-1.5 mb-3 flex-wrap">
              {sessions.map((s) => {
                const on = session === s.key;
                return (
                  <button key={s.key} onClick={() => setSession(s.key)}
                    className="px-3 py-1 text-xs font-bold uppercase italic tracking-wider transition hover:brightness-125"
                    style={{ fontFamily: RAJ, background: on ? accent : "rgba(11,13,17,0.7)", color: on ? textOnColor(accent) : COLORS.muted, boxShadow: on ? "none" : `inset 0 0 0 1px ${COLORS.rule}`, clipPath: "polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%)" }}>
                    {s.label}
                  </button>
                );
              })}
            </div>
          )}
          <div className="space-y-1.5">
            {(rows || []).map((r) => (
              <SessionRow key={r.riderId} pos={r.position} row={{ ...r, id: r.riderId }} crashed={r.crashed} accent={accent}>
                <span className="flex-shrink-0 text-right leading-none tabular-nums" style={{ fontFamily: RAJ }}>
                  <span className="block text-sm sm:text-base font-bold italic pr-0.5" style={{ color: r.crashed ? COLORS.danger : r.points ? COLORS.text : COLORS.muted }}>
                    {r.crashed ? tx("DNF") : r.points != null ? `+${r.points}` : ""}
                  </span>
                </span>
              </SessionRow>
            ))}
            {(!rows || rows.length === 0) && (
              <p className="text-sm" style={{ color: COLORS.muted }}>{tx("Sin datos para esta sesión.")}</p>
            )}
          </div>
        </>
      )}
    </BroadcastModal>
  );
}

