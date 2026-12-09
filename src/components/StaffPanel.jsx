import { useContext, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronUp, UserPlus, Users, X } from "lucide-react";
import { Panel, OverallBadge, PanelBareContext } from "./UIPrimitives.jsx";
import { RAJ, SCANLINES, withAlpha } from "./Broadcast.jsx";
import { attrColor } from "./RiderProfileStats.jsx";
import { InfoNote, KpiStrip } from "./EscuderiaDrawers.jsx";
import { CountryFlag } from "./CountryFlag.jsx";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { StaffPhoto } from "./StaffPhoto.jsx";
import { TeamLogo } from "./TeamLogo.jsx";
import { StaffProfileModal } from "./StaffProfileModal.jsx";
import { compactMoney } from "./RiderProfileModal.jsx";
import { COLORS } from "../data/colors.js";
import { CATEGORY_DATA } from "../data/categories.js";
import { ensureRD } from "../utils/bikeDevelopment.js";
import { AREA_CHIEF_ROLES, INTERIM_RATING, crewSlotsOf, TECH_STAFF_ROLES, expiringStaff, staffImprovedSalary, memberInRole, roleLabel, scoutRegionLabel, staffContractEndSeason, staffContractYears, staffOverall, staffRenewAsk } from "../utils/staff.js";
import { tx, txj } from "../i18n/index.js";

import { seasonYear } from "../data/circuits.js";
const DISPLAY = { fontFamily: "Rajdhani, sans-serif" };

/** Dato pequeño con su etiqueta debajo, como en las filas de pilotos. */
export function MiniField({ value, label, color }) {
  return (
    <div className="min-w-0">
      <div className="text-sm font-bold italic leading-none truncate pr-0.5" style={{ fontFamily: RAJ, color: color || COLORS.text }}>{value}</div>
      <div className="text-[9px] uppercase tracking-wider mt-1 font-semibold" style={{ color: COLORS.muted, fontFamily: RAJ }}>{label}</div>
    </div>
  );
}

/** Fila de un miembro del personal, con el formato de las filas de pilotos.
 * `rider`: piloto con el que trabaja (jefe de mecánicos) o al que está
 * ojeando (ojeador), en una pastilla del color del equipo. */
export function StaffRow({ member, label, rider, accent, offer, onClick }) {
  const expiring = (member.contractYears || 0) <= 1;
  const ov = staffOverall(member);
  const edge = offer ? COLORS.gold : accent;
  return (
    <button onClick={onClick} className="relative w-full min-w-0 text-left rounded-xl overflow-hidden block transition hover:brightness-110"
      style={{ background: `linear-gradient(115deg, ${withAlpha(edge, 0.2)} 0%, ${COLORS.panel2} 45%, ${COLORS.panel} 100%)`, border: `1px solid ${offer ? withAlpha(COLORS.gold, 0.7) : COLORS.rule}` }}>
      <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
      <span className="absolute left-0 inset-y-0 w-1" style={{ background: edge }} />
      <div className="relative flex items-stretch gap-2.5 pl-2">
        <div className="relative self-end flex-shrink-0 -mb-px" style={{ filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.5))" }}>
          <StaffPhoto member={member} size={68} />
          {rider && (
            <span className="absolute bottom-1 -right-1 rounded-md overflow-hidden flex" style={{ background: accent, filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.5))" }}>
              <RiderPhoto rider={rider} size={24} />
            </span>
          )}
        </div>
        <div className="flex-1 min-w-0 py-2.5 pr-3">
          <div className="flex items-start gap-2 min-w-0">
            <span className="flex-shrink-0 flex items-center justify-center font-bold italic rounded"
              style={{ height: 20, minWidth: 26, padding: "0 3px 0 2px", fontSize: 15, lineHeight: 1, fontFamily: RAJ, background: "rgba(11,13,17,0.85)", color: ov >= 80 ? attrColor(ov) : COLORS.text }}>{ov}</span>
            <span className="min-w-0 text-[15px] sm:text-base font-bold uppercase italic leading-[20px] truncate pr-1" style={{ fontFamily: RAJ, color: COLORS.text }}>{member.name}</span>
          </div>
          <div className="flex items-center gap-1.5 mt-1 min-w-0 text-xs" style={{ color: offer ? COLORS.gold : COLORS.muted }}>
            {member.nat && <span className="flex-shrink-0 flex"><CountryFlag nat={member.nat} width={15} /></span>}
            <span className="truncate">{offer ? txj("Le quiere {0}", offer.teamName) : label}</span>
          </div>
          <div className="grid grid-cols-3 gap-x-3 mt-2 max-w-xs">
            <MiniField value={txj("{0} años", member.age)} label={tx("Edad")} />
            <MiniField value={member.contractYears === 1 ? tx("Último año") : txj("{0} años", member.contractYears)} label={tx("Contrato")} color={expiring ? "#E08E45" : undefined} />
            <MiniField value={compactMoney(member.salary)} label={tx("Salario")} />
          </div>
        </div>
      </div>
    </button>
  );
}

/** Puesto sin nadie. `optional`: una plaza que no hace falta cubrir (un
 * ojeador más), en gris en vez de en rojo y sin interino. */
export function VacantRow({ label, rider, onClick, optional = false, title = null }) {
  const tone = optional ? COLORS.muted : COLORS.danger;
  return (
    <button onClick={onClick} className="relative w-full min-w-0 text-left rounded-xl overflow-hidden block transition hover:brightness-110"
      style={{ background: `linear-gradient(115deg, ${withAlpha(tone, 0.12)} 0%, rgba(11,13,17,0.55) 55%)`, border: `1px dashed ${withAlpha(tone, 0.6)}` }}>
      <span className="absolute left-0 inset-y-0 w-1" style={{ background: tone }} />
      <div className="flex items-center gap-3 p-3 pl-4">
        {rider ? <RiderPhoto rider={rider} size={48} className="rounded-lg" /> : (
          <div className="rounded-lg flex items-center justify-center flex-shrink-0" style={{ width: 48, height: 48, background: "rgba(11,13,17,0.6)", color: COLORS.muted }}><UserPlus size={20} /></div>
        )}
        <div className="flex-1 min-w-0">
          <div className="text-base font-bold uppercase italic leading-tight truncate pr-1" style={{ fontFamily: RAJ, color: optional ? COLORS.text : COLORS.danger }}>{title || tx("Puesto vacío")}</div>
          <div className="text-xs truncate" style={{ color: COLORS.muted }}>{optional ? label : <>{label} · {txj("lo cubre un interino ({0})", INTERIM_RATING)}</>}</div>
        </div>
        <span className="text-sm font-bold uppercase italic px-3 py-2 rounded-lg flex-shrink-0 text-white pr-3.5" style={{ fontFamily: RAJ, background: "linear-gradient(115deg, #3F9142, #2F7A33)" }}>{tx("Fichar")}</span>
      </div>
    </button>
  );
}

export function SectionLabel({ children }) {
  return (
    <div className="flex items-center gap-2 mb-2.5">
      <span className="h-4 w-1.5 flex-shrink-0" style={{ background: COLORS.gold, transform: "skewX(-18deg)" }} />
      <h4 className="text-sm font-bold uppercase italic tracking-wider pr-0.5 flex-shrink-0" style={{ fontFamily: RAJ, color: COLORS.text }}>{children}</h4>
      <div className="flex-1 h-px" style={{ background: `linear-gradient(90deg, ${COLORS.rule}, transparent)` }} />
    </div>
  );
}


/** Ofertas de rivales por alguien de tu personal: igualar, mejorar o
 * dejarle ir. */
export function StaffOffersBlock({ offers, members, onRespond, onResult }) {
  return offers.map((o) => {
    const m = members.find((x) => x.id === o.memberId);
    const respond = (choice) => { const r = onRespond(o.id, choice); if (r) onResult(r); };
    return (
      <div key={o.id} className="relative overflow-hidden rounded-xl p-3.5 pl-4" style={{ background: `linear-gradient(115deg, ${COLORS.gold}2E, rgba(11,13,17,0.55) 65%)`, border: `1px solid ${COLORS.gold}99` }}>
        <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: COLORS.gold }} />
        <div className="flex items-center gap-3 mb-2.5">
          <StaffPhoto member={m} size={44} className="rounded-lg" />
          <div className="flex-1 min-w-0">
            <div className="text-base font-bold uppercase italic leading-tight pr-1" style={{ ...DISPLAY, color: COLORS.text }}>{txj("{0} quiere a {1}", o.teamName, m?.name)}</div>
            <div className="text-xs" style={{ color: COLORS.muted }}>{txj("{0} · le ofrece {1}/año por {2} años ({3}).", roleLabel(m?.role), compactMoney(o.salary), o.years, CATEGORY_DATA[o.categoryKey]?.label)}</div>
          </div>
        </div>
        <div className="text-xs mb-2.5" style={{ color: COLORS.muted }}>{tx("Decide él: pesan su lealtad, qué proyecto es mejor y lo que le ofrezcas. Si no contestas antes del próximo GP, lo más probable es que se vaya.")}</div>
        <div className="grid grid-cols-3 gap-2">
          <button onClick={() => respond("match")} className="rounded-xl py-2 px-1 text-sm font-bold text-white leading-tight" style={{ ...DISPLAY, background: "#3F9142" }}>
            {tx("Igualar")}<span className="block text-xs font-semibold opacity-90">{txj("{0}/año", compactMoney(o.matchSalary))}</span>
          </button>
          <button onClick={() => respond("improve")} className="rounded-xl py-2 px-1 text-sm font-bold text-white leading-tight" style={{ ...DISPLAY, background: "#2F6E32" }}>
            {tx("Mejorar")}<span className="block text-xs font-semibold opacity-90">{txj("{0}/año", compactMoney(staffImprovedSalary(o)))}</span>
          </button>
          <button onClick={() => respond("release")} className="rounded-xl py-2 px-1 text-sm font-bold leading-tight" style={{ ...DISPLAY, background: `${COLORS.danger}14`, border: `1px solid ${COLORS.danger}80`, color: COLORS.danger }}>
            {tx("Dejarle ir")}<span className="block text-xs font-semibold opacity-90">{o.compensation ? `+${compactMoney(o.compensation)}` : "—"}</span>
          </button>
        </div>
      </div>
    );
  });
}

/** Renovar de una vez a todos los que terminan contrato (de los puestos
 * `roles`). */
export function RenewExpiringCard({ team, roles, scale, seasonNumber, round, onRenewAll }) {
  const expiring = expiringStaff(team, roles);
  if (!expiring.length || !onRenewAll) return null;
  const total = expiring.reduce((s, m) => s + staffRenewAsk(m, scale), 0);
  return (
    <div className="relative overflow-hidden rounded-xl p-3.5 pl-4" style={{ background: "linear-gradient(115deg, #E08E452E, rgba(11,13,17,0.55) 65%)", border: "1px solid #E08E4599" }}>
      <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: "#E08E45" }} />
      <div className="text-base font-bold uppercase italic leading-tight mb-0.5 pr-1" style={{ ...DISPLAY, color: COLORS.text }}>
        {expiring.length === 1 ? txj("{0} termina contrato esta temporada", expiring[0].name) : txj("{0} personas terminan contrato esta temporada", expiring.length)}
      </div>
      <div className="text-xs mb-2.5" style={{ color: COLORS.muted }}>
        {txj("Renovarlos con lo que pide cada uno: {0}/año en total, hasta el final de la temporada {1}.", compactMoney(total), seasonYear(staffContractEndSeason(staffContractYears(2, round), seasonNumber)))}
      </div>
      <button onClick={() => onRenewAll(roles)} className="w-full rounded-xl py-2.5 text-base font-bold uppercase italic tracking-wide text-white transition hover:brightness-110 active:scale-[0.99]" style={{ ...DISPLAY, background: "linear-gradient(115deg, #3F9142, #2F7A33)" }}>
        {expiring.length === 1 ? tx("Renovarle") : txj("Renovar a los {0}", expiring.length)}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function StaffPanel({ playerTeam, budget, accent, scale, staffOffers = [], staffMarket, onHireStaff, onFireStaff, onRenewStaff, onRenewAllStaff, onRespondStaffOffer, expanded: expandedProp, onToggleExpanded, seasonNumber = 1, round = 0 }) {
  const [expandedLocal, setExpandedLocal] = useState(false);
  const expanded = expandedProp ?? expandedLocal;
  const setExpanded = onToggleExpanded ? (fn) => onToggleExpanded(typeof fn === "function" ? fn(expanded) : fn) : setExpandedLocal;
  const [profile, setProfile] = useState(null); // { role, slot }
  const [market, setMarket] = useState(null); // { role, slot }
  const [offerResult, setOfferResult] = useState(null);
  const { staff } = ensureRD(playerTeam);
  const members = playerTeam.staffMembers || [];
  // Las ofertas por la dirección deportiva se ven en su panel
  const offersHere = staffOffers.filter((o) => members.some((m) => m.id === o.memberId && TECH_STAFF_ROLES.includes(m.role)));
  const riders = playerTeam.riders || [];
  const bare = useContext(PanelBareContext);
  const techMembers = members.filter((m) => TECH_STAFF_ROLES.includes(m.role));
  const vacancies = ["td", ...AREA_CHIEF_ROLES].filter((r) => !memberInRole(playerTeam, r)).length + crewSlotsOf(playerTeam).filter((slot) => !memberInRole(playerTeam, "crew", slot)).length;

  const slotRow = (role, slot = null) => {
    const m = memberInRole(playerTeam, role, slot);
    const rider = role === "crew" ? riders[slot] : null;
    const label = role === "crew" ? (rider ? txj("Jefe de mecánicos de {0}", rider.name) : tx("Jefe de mecánicos")) : roleLabel(role);
    const key = `${role}-${slot ?? ""}`;
    if (!m) return <VacantRow key={key} label={label} rider={rider} onClick={() => setMarket({ role, slot })} />;
    return <StaffRow key={key} member={m} label={label} rider={rider} accent={accent} offer={offersHere.find((o) => o.memberId === m.id)} onClick={() => setProfile({ role, slot })} />;
  };

  const profileMember = profile && memberInRole(playerTeam, profile.role, profile.slot);

  return (
    <Panel
      title={tx("Staff")}
      icon={Users}
      accent={accent}
      onHeaderClick={() => setExpanded((v) => !v)}
      headerRight={
        <span className="flex items-center gap-2">
          {offersHere.length > 0 && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${COLORS.gold}22`, color: COLORS.gold }}>{txj("{0} oferta(s)", offersHere.length)}</span>}
          <span className="tabular-nums font-semibold text-xs" style={{ color: COLORS.text }}>{txj("Nivel {0}", staff.level)}</span>
          {expanded ? <ChevronUp size={16} style={{ color: COLORS.muted }} /> : <ChevronDown size={16} style={{ color: COLORS.muted }} />}
        </span>
      }
    >
      {expanded && (
        <div className="space-y-4">
          {bare ? (
            <div>
              <KpiStrip items={[
                { label: tx("Sueldos/año"), value: compactMoney(techMembers.reduce((s, m) => s + (m.salary || 0), 0)) },
                { label: tx("Acaban contrato"), value: expiringStaff(playerTeam, TECH_STAFF_ROLES).length, color: expiringStaff(playerTeam, TECH_STAFF_ROLES).length ? "#E08E45" : COLORS.text },
                { label: tx("Ofertas recibidas"), value: offersHere.length, color: offersHere.length ? COLORS.gold : COLORS.text },
                { label: tx("Puestos vacíos"), value: vacancies, color: vacancies ? COLORS.danger : COLORS.text },
              ]} />
              <InfoNote>{tx("El nivel de Staff sale de tu personal técnico: el director técnico y los jefes de área deciden cuánto, qué tan rápido y qué tan fiable sale cada proyecto de I+D; los jefes de mecánicos, el ritmo y la moral de su piloto.")}</InfoNote>
            </div>
          ) : (
            <p className="text-xs" style={{ color: COLORS.muted }}>{tx("Tu personal técnico. El nivel de Staff sale de ellos: el director técnico y los jefes de área deciden cuánto, qué tan rápido y qué tan fiable sale cada proyecto de I+D; los jefes de mecánicos, el ritmo y la moral de su piloto.")}</p>
          )}

          {offerResult && (
            <div className="rounded-xl px-3.5 py-2.5 text-sm font-semibold" style={{ background: offerResult.stays ? "#3F91421F" : `${COLORS.danger}1F`, color: offerResult.stays ? "#6FCF7C" : COLORS.danger }}>
              {offerResult.text}
            </div>
          )}

          <StaffOffersBlock offers={offersHere} members={members} onRespond={onRespondStaffOffer} onResult={setOfferResult} />
          <RenewExpiringCard team={playerTeam} roles={TECH_STAFF_ROLES} scale={scale} seasonNumber={seasonNumber} round={round} onRenewAll={onRenewAllStaff} />

          <section>
            <SectionLabel>{tx("Dirección técnica")}</SectionLabel>
            {slotRow("td")}
          </section>
          <section>
            <SectionLabel>{tx("Jefes de área")}</SectionLabel>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">{AREA_CHIEF_ROLES.map((r) => slotRow(r))}</div>
          </section>
          <section>
            <SectionLabel>{tx("Jefes de mecánicos")}</SectionLabel>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">{crewSlotsOf(playerTeam).map((slot) => slotRow("crew", slot))}</div>
          </section>
        </div>
      )}

      {profileMember && (
        <StaffProfileModal
          key={profileMember.id}
          member={profileMember} team={playerTeam} rider={profile.role === "crew" ? riders[profile.slot] : null}
          mode="own" accent={accent} scale={scale} budget={budget} seasonNumber={seasonNumber} round={round}
          onClose={() => setProfile(null)}
          onRenew={onRenewStaff}
          onFire={(id) => { onFireStaff(id); setProfile(null); }}
          onReplace={() => { setMarket(profile); setProfile(null); }}
        />
      )}
      {market && (
        <StaffMarketModal
          role={market.role} slot={market.slot}
          rider={market.role === "crew" ? riders[market.slot] : null}
          current={memberInRole(playerTeam, market.role, market.slot)}
          candidates={staffMarket ? staffMarket(market.role) : []}
          accent={accent} scale={scale} budget={budget} seasonNumber={seasonNumber} round={round}
          onClose={() => setMarket(null)}
          onHire={onHireStaff}
        />
      )}
    </Panel>
  );
}

/* ------------------------------------------------------------------ */

/** Mercado de personal para un puesto, con el mismo marco que las fichas. */
export function StaffMarketModal({ role, slot, rider, current, candidates, accent, scale, budget, seasonNumber, round, onClose, onHire, workTeam = null }) {
  const [filter, setFilter] = useState("all"); // all | role | free
  const [selected, setSelected] = useState(null);
  const list = useMemo(() => candidates
    .filter((c) => filter === "all" || (filter === "free" ? !c.team : c.member.role === role))
    .slice(0, 60), [candidates, filter, role]);
  const sel = selected && candidates.find((c) => c.member.id === selected);

  // Bug corregido: la ficha del candidato se pintaba DENTRO de la ventana
  // del mercado (una capa fija dentro de otra con su propio scroll) y en
  // Safari de iPhone la lista se colaba por encima de la ficha y partes de
  // ella no se pintaban. Ahora las dos van directamente al <body>, una
  // junto a la otra.
  return createPortal(<>
    <div className="fixed inset-0 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.65)", zIndex: 70 }} onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl border" style={{ background: COLORS.panel, borderColor: COLORS.rule, maxHeight: "85vh", display: "flex", flexDirection: "column", boxShadow: "0 20px 50px rgba(0,0,0,0.45)" }} onClick={(e) => e.stopPropagation()}>
        <div className="flex-shrink-0 rounded-t-2xl" style={{ borderBottom: `1px solid ${COLORS.rule}`, background: `linear-gradient(120deg, ${COLORS.panel2} 0%, ${COLORS.panel} 75%)` }}>
          <div className="flex items-center gap-3 px-4 sm:px-5 py-4">
            {rider ? <RiderPhoto rider={rider} size={52} className="rounded-xl" /> : current ? <StaffPhoto member={current} size={52} className="rounded-xl" /> : null}
            <div className="flex-1 min-w-0">
              <h3 className="text-xl sm:text-2xl font-bold leading-[1.05] line-clamp-2" style={DISPLAY}>{txj("Fichar: {0}", roleLabel(role))}</h3>
              <div className="text-xs sm:text-sm truncate" style={{ color: COLORS.muted }}>
                {rider ? txj("Para el box de {0}", rider.name) : current ? txj("Sustituiría a {0} ({1})", current.name, staffOverall(current)) : role === "scout" ? tx("Plaza libre de ojeador") : tx("Puesto vacío")}
              </div>
            </div>
            <button onClick={onClose} aria-label={tx("Cerrar")} className="flex-shrink-0 p-1.5 rounded-full transition-transform active:scale-90" style={{ background: COLORS.panel, color: COLORS.muted }}><X size={16} /></button>
          </div>
        </div>
        <div className="flex flex-shrink-0" style={{ borderBottom: `1px solid ${COLORS.rule}` }}>
          {[["all", tx("Todos")], ["role", tx("Del puesto")], ["free", tx("Libres")]].map(([k, label]) => (
            <button key={k} onClick={() => setFilter(k)} className="flex-1 py-3 text-base sm:text-lg font-bold transition-colors"
              style={{ background: filter === k ? `${accent}12` : "transparent", color: filter === k ? accent : COLORS.muted, borderBottom: filter === k ? `3px solid ${accent}` : "3px solid transparent", marginBottom: -1, ...DISPLAY }}>
              {label}
            </button>
          ))}
        </div>
        <div className="p-4 flex-1 min-h-0 space-y-2" style={{ overflowY: "auto" }}>
          {list.map((c) => (
            <button key={c.member.id} onClick={() => setSelected(c.member.id)} className="w-full min-w-0 text-left rounded-lg overflow-hidden block transition hover:brightness-110"
              style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, borderLeft: `3px solid ${c.team?.color || "#3F9142"}` }}>
              <div className="flex items-center gap-3 p-2.5">
                <StaffPhoto member={c.member} size={48} className="rounded-lg" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <CountryFlag nat={c.member.nat} width={16} />
                    <span className="text-base font-bold leading-tight truncate min-w-0" style={{ ...DISPLAY, color: COLORS.text }}>{c.member.name}</span>
                    <OverallBadge value={staffOverall(c.member)} accent={accent} />
                  </div>
                  <div className="text-xs truncate flex items-center gap-1.5 mt-0.5" style={{ color: COLORS.muted }}>
                    {c.team ? <><TeamLogo team={c.team} size={14} /><span className="truncate">{c.team.name}</span></> : <span className="font-semibold" style={{ color: "#6FCF7C" }}>{tx("Libre")}</span>}
                  </div>
                  <div className="text-xs truncate" style={{ color: COLORS.muted }}>
                    {roleLabel(c.member.role)}{c.member.role === "scout" && c.member.region ? ` · ${scoutRegionLabel(c.member.region)}` : ""} · {txj("{0} años", c.member.age)} · {txj("pide {0}", compactMoney(c.ask))}{c.fee ? ` + ${compactMoney(c.fee)}` : ""}
                  </div>
                </div>
              </div>
            </button>
          ))}
          {!list.length && <p className="text-sm" style={{ color: COLORS.muted }}>{tx("No hay nadie disponible con este filtro.")}</p>}
        </div>
      </div>
    </div>

      {sel && (
        <div onClick={(e) => e.stopPropagation()}>
          <StaffProfileModal
            key={sel.member.id}
            member={sel.member} team={sel.team} categoryKey={sel.categoryKey}
            mode="candidate" accent={accent} scale={scale} budget={budget} seasonNumber={seasonNumber} round={round}
            ask={sel.ask} fee={sel.fee} replacing={current} targetRole={role} workTeam={workTeam}
            onClose={() => setSelected(null)}
            onOffer={(salary, years) => {
              const r = onHire({ memberId: sel.member.id, role, slot, salary, years });
              if (r?.ok) setTimeout(onClose, 900);
              return r;
            }}
          />
        </div>
      )}
  </>, document.body);
}
