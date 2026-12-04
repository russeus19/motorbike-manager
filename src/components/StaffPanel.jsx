import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Search, UserMinus, UserPlus, Users, X } from "lucide-react";
import { Panel } from "./UIPrimitives.jsx";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { TeamLogo } from "./TeamLogo.jsx";
import { COLORS } from "../data/colors.js";
import { CATEGORY_DATA } from "../data/categories.js";
import { ensureRD } from "../utils/bikeDevelopment.js";
import {
  AREA_CHIEF_ROLES, INTERIM_RATING, attrLabel, attrsForRole, memberInRole, roleLabel,
  staffFireCost, staffOverall, staffRenewAsk,
} from "../utils/staff.js";
import { tx, txj } from "../i18n/index.js";

const DISPLAY = { fontFamily: "Rajdhani, sans-serif" };

function compactMoney(v) {
  const n = Math.round(v || 0);
  if (n >= 1e6) return `€${(n / 1e6).toLocaleString(undefined, { maximumFractionDigits: 2 })}M`;
  if (n >= 1e3) return `€${Math.round(n / 1e3)}K`;
  return `€${n}`;
}

function ratingColor(v, accent) {
  if (v >= 80) return COLORS.gold;
  if (v >= 65) return COLORS.success;
  if (v >= 50) return COLORS.text;
  return COLORS.muted;
}

/** Qué hace cada atributo, en una línea */
function attrHint(key) {
  return {
    conocimiento: tx("Fiabilidad de lo que se desarrolla y calidad base."),
    innovacion: tx("Cuánto mejora la moto cada proyecto."),
    gestion: tx("Rapidez: proyectos más cortos."),
    reglajes: tx("Ritmo del piloto en clasificación y carrera."),
    estrategia: tx("Decisiones de carrera; pesa más en mojado."),
    comunicacion: tx("Moral del piloto."),
  }[key] || "";
}

function Initials({ member, size = 40, accent }) {
  const initials = (member?.name || "?").split(" ").map((p) => p[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
  return (
    <div className="relative flex-shrink-0 rounded-lg flex items-center justify-center font-bold"
      style={{ width: size, height: size, background: `${accent}22`, border: `1px solid ${accent}55`, color: COLORS.text, ...DISPLAY, fontSize: size * 0.38 }}>
      {initials}
      {member?.nat && <span className="absolute -bottom-1 -right-1 leading-none" style={{ fontSize: size * 0.36 }}>{member.nat}</span>}
    </div>
  );
}

function RatingBox({ value, accent, size = "md" }) {
  const big = size === "lg";
  return (
    <div className="flex-shrink-0 text-center rounded-lg" style={{ minWidth: big ? 58 : 44, padding: big ? "6px 8px" : "3px 6px", background: COLORS.panel, border: `1px solid ${COLORS.rule}` }}>
      <div className="font-bold leading-none" style={{ ...DISPLAY, fontSize: big ? 28 : 20, color: ratingColor(value, accent) }}>{value}</div>
    </div>
  );
}

function AttrBar({ label, value, accent, hint }) {
  return (
    <div>
      <div className="flex justify-between text-sm mb-1">
        <span style={{ color: COLORS.text }}>{label}</span>
        <span className="font-bold" style={{ ...DISPLAY, color: ratingColor(value, accent) }}>{value}</span>
      </div>
      <div className="h-1.5 rounded-full w-full" style={{ background: COLORS.rule }}>
        <div className="h-1.5 rounded-full" style={{ width: `${value}%`, background: ratingColor(value, accent) }} />
      </div>
      {hint && <div className="text-[11px] mt-1" style={{ color: COLORS.muted }}>{hint}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function StaffPanel({ playerTeam, budget, accent, scale, staffOffers = [], staffMarket, onHireStaff, onFireStaff, onRenewStaff, onRespondStaffOffer, expanded: expandedProp, onToggleExpanded }) {
  const [expandedLocal, setExpandedLocal] = useState(false);
  const expanded = expandedProp ?? expandedLocal;
  const setExpanded = onToggleExpanded ? (fn) => onToggleExpanded(typeof fn === "function" ? fn(expanded) : fn) : setExpandedLocal;
  const [sheet, setSheet] = useState(null); // { role, slot }
  const [market, setMarket] = useState(null); // { role, slot }
  const { staff } = ensureRD(playerTeam);
  const members = playerTeam.staffMembers || [];
  const offersHere = staffOffers.filter((o) => members.some((m) => m.id === o.memberId));
  const riders = playerTeam.riders || [];

  const Row = ({ role, slot = null }) => {
    const m = memberInRole(playerTeam, role, slot);
    const rider = role === "crew" ? riders[slot] : null;
    const label = role === "crew" ? (rider ? txj("Con {0}", rider.name) : tx("Sin piloto")) : roleLabel(role);
    const offer = m && offersHere.find((o) => o.memberId === m.id);
    if (!m) {
      return (
        <button onClick={() => setMarket({ role, slot })} className="w-full min-w-0 flex items-center gap-3 rounded-xl px-3 py-2.5 text-left"
          style={{ background: COLORS.panel2, border: `1px dashed ${COLORS.danger}88` }}>
          {role === "crew" && rider ? <RiderPhoto rider={rider} size={40} className="rounded-lg" /> : <div className="rounded-lg flex items-center justify-center flex-shrink-0" style={{ width: 40, height: 40, background: COLORS.panel, color: COLORS.muted }}><UserPlus size={18} /></div>}
          <div className="flex-1 min-w-0">
            <div className="text-sm font-semibold" style={{ color: COLORS.danger }}>{tx("Puesto vacío")}</div>
            <div className="text-xs truncate" style={{ color: COLORS.muted }}>{label} · {txj("lo cubre un interino ({0})", INTERIM_RATING)}</div>
          </div>
          <span className="text-xs font-bold px-2.5 py-1.5 rounded-lg flex-shrink-0" style={{ background: accent, color: "#12151A" }}>{tx("Fichar")}</span>
        </button>
      );
    }
    const ov = staffOverall(m);
    const expiring = (m.contractYears || 0) <= 1;
    return (
      <button onClick={() => setSheet({ role, slot })} className="w-full min-w-0 flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:brightness-110"
        style={{ background: COLORS.panel2, border: `1px solid ${offer ? COLORS.gold : COLORS.rule}` }}>
        {role === "crew" && rider
          ? <div className="relative flex-shrink-0"><Initials member={m} accent={accent} /><span className="absolute -top-1 -left-1"><RiderPhoto rider={rider} size={20} className="rounded-full" /></span></div>
          : <Initials member={m} accent={accent} />}
        <div className="flex-1 min-w-0">
          <div className="text-[15px] font-semibold truncate leading-tight" style={{ color: COLORS.text }}>{m.name}{m.real && <span className="ml-1.5 text-[10px] align-middle" style={{ color: COLORS.gold }}>●</span>}</div>
          <div className="text-xs truncate" style={{ color: COLORS.muted }}>{label} · {txj("{0} años", m.age)}</div>
          <div className="text-xs truncate" style={{ color: offer ? COLORS.gold : expiring ? COLORS.gold : COLORS.muted }}>
            {offer ? txj("Le quiere {0}", offer.teamName) : `${compactMoney(m.salary)}/${tx("año")} · ${m.contractYears === 1 ? tx("último año") : txj("{0} años más", m.contractYears)}`}
          </div>
        </div>
        <RatingBox value={ov} accent={accent} />
      </button>
    );
  };

  return (
    <Panel
      title={tx("Staff")}
      icon={Users}
      accent={accent}
      onHeaderClick={() => setExpanded((v) => !v)}
      headerRight={
        <span className="flex items-center gap-2">
          {offersHere.length > 0 && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${COLORS.gold}22`, color: COLORS.gold }}>{txj("{0} oferta(s)", offersHere.length)}</span>}
          <span className="font-mono text-xs" style={{ color: COLORS.text }}>{txj("Nivel {0}", staff.level)}</span>
          {expanded ? <ChevronUp size={16} style={{ color: COLORS.muted }} /> : <ChevronDown size={16} style={{ color: COLORS.muted }} />}
        </span>
      }
    >
      {expanded && (
        <div className="space-y-4">
          <p className="text-xs" style={{ color: COLORS.muted }}>{tx("Tu personal técnico. El nivel de Staff sale de ellos: el director técnico y los jefes de área deciden cuánto, qué tan rápido y qué tan fiable sale cada proyecto de I+D; los jefes de mecánicos, el ritmo y la moral de su piloto.")}</p>

          {offersHere.map((o) => {
            const m = members.find((x) => x.id === o.memberId);
            return (
              <div key={o.id} className="rounded-xl p-3" style={{ background: `${COLORS.gold}12`, border: `1px solid ${COLORS.gold}66` }}>
                <div className="text-sm font-semibold mb-0.5" style={{ color: COLORS.text }}>{txj("{0} quiere a {1}", o.teamName, m?.name)}</div>
                <div className="text-xs mb-2.5" style={{ color: COLORS.muted }}>{txj("{0} · le ofrece {1}/año por {2} años ({3}). Si no contestas antes del próximo GP, decide él.", roleLabel(m?.role), compactMoney(o.salary), o.years, CATEGORY_DATA[o.categoryKey]?.label)}</div>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => onRespondStaffOffer(o.id, "match")} className="rounded-lg py-2 text-sm font-bold" style={{ background: accent, color: "#12151A" }}>
                    {txj("Igualar · {0}/año", compactMoney(o.matchSalary))}
                  </button>
                  <button onClick={() => onRespondStaffOffer(o.id, "release")} className="rounded-lg py-2 text-sm font-semibold" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}>
                    {o.compensation ? txj("Dejarle ir · +{0}", compactMoney(o.compensation)) : tx("Dejarle ir")}
                  </button>
                </div>
              </div>
            );
          })}

          <section>
            <div className="text-xs mb-2 font-semibold" style={{ color: COLORS.muted }}>{tx("Dirección técnica")}</div>
            <Row role="td" />
          </section>
          <section>
            <div className="text-xs mb-2 font-semibold" style={{ color: COLORS.muted }}>{tx("Jefes de área")}</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {AREA_CHIEF_ROLES.map((r) => <Row key={r} role={r} />)}
            </div>
          </section>
          <section>
            <div className="text-xs mb-2 font-semibold" style={{ color: COLORS.muted }}>{tx("Jefes de mecánicos")}</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[0, 1].map((slot) => <Row key={slot} role="crew" slot={slot} />)}
            </div>
          </section>
        </div>
      )}

      {sheet && (
        <StaffMemberSheet
          member={memberInRole(playerTeam, sheet.role, sheet.slot)}
          rider={sheet.role === "crew" ? riders[sheet.slot] : null}
          accent={accent} scale={scale} budget={budget}
          onClose={() => setSheet(null)}
          onRenew={onRenewStaff}
          onFire={(id) => { onFireStaff(id); setSheet(null); }}
          onReplace={() => { setMarket(sheet); setSheet(null); }}
        />
      )}
      {market && (
        <StaffMarketModal
          role={market.role} slot={market.slot}
          rider={market.role === "crew" ? riders[market.slot] : null}
          current={memberInRole(playerTeam, market.role, market.slot)}
          candidates={staffMarket ? staffMarket(market.role) : []}
          accent={accent} budget={budget}
          onClose={() => setMarket(null)}
          onHire={onHireStaff}
        />
      )}
    </Panel>
  );
}

/* ------------------------------------------------------------------ */

function Sheet({ title, subtitle, onClose, children, accent, leading }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4" style={{ background: "rgba(0,0,0,0.65)" }} onClick={onClose}>
      <div className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl border flex flex-col" style={{ background: COLORS.panel, borderColor: COLORS.rule, maxHeight: "90vh" }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 p-4 flex-shrink-0" style={{ borderBottom: `1px solid ${COLORS.rule}` }}>
          {leading}
          <div className="flex-1 min-w-0">
            <h3 className="text-xl font-bold leading-tight truncate" style={DISPLAY}>{title}</h3>
            {subtitle && <div className="text-xs truncate" style={{ color: COLORS.muted }}>{subtitle}</div>}
          </div>
          <button onClick={onClose} aria-label={tx("Cerrar")} className="p-1.5 rounded-full flex-shrink-0" style={{ background: COLORS.panel2, color: COLORS.muted }}><X size={18} /></button>
        </div>
        <div className="p-4 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

function OfferForm({ ask, defaultYears = 2, accent, cta, onSubmit, extraCost = 0, note }) {
  const [salary, setSalary] = useState(ask);
  const [years, setYears] = useState(defaultYears);
  return (
    <div className="rounded-xl p-3 space-y-3" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
      <div className="text-xs" style={{ color: COLORS.muted }}>{txj("Pide: {0}/año", compactMoney(ask))}</div>
      <label className="block">
        <span className="text-xs" style={{ color: COLORS.muted }}>{tx("Sueldo anual")}</span>
        <input type="number" inputMode="numeric" step={1000} value={salary} onChange={(e) => setSalary(Math.max(0, Number(e.target.value) || 0))}
          className="w-full mt-1 rounded-lg px-3 py-2 font-mono text-base" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}`, color: COLORS.text }} />
      </label>
      <div>
        <span className="text-xs" style={{ color: COLORS.muted }}>{tx("Años")}</span>
        <div className="grid grid-cols-3 gap-2 mt-1">
          {[1, 2, 3].map((y) => (
            <button key={y} onClick={() => setYears(y)} className="rounded-lg py-1.5 text-sm font-bold"
              style={{ background: years === y ? `${accent}26` : COLORS.panel, border: `1px solid ${years === y ? accent : COLORS.rule}`, color: COLORS.text }}>{y}</button>
          ))}
        </div>
      </div>
      {extraCost > 0 && <div className="text-xs" style={{ color: COLORS.gold }}>{txj("Pago al firmar: {0}", compactMoney(extraCost))}</div>}
      {note && <div className="text-xs" style={{ color: COLORS.muted }}>{note}</div>}
      <button onClick={() => onSubmit(salary, years)} className="w-full rounded-lg py-2.5 text-base font-bold" style={{ ...DISPLAY, background: accent, color: "#12151A" }}>{cta}</button>
    </div>
  );
}

function StaffMemberSheet({ member, rider, accent, scale, onClose, onRenew, onFire, onReplace }) {
  const [renewing, setRenewing] = useState(false);
  const [msg, setMsg] = useState(null);
  const [confirmFire, setConfirmFire] = useState(false);
  if (!member) return null;
  const ov = staffOverall(member);
  const ask = staffRenewAsk(member, scale);
  const fireCost = staffFireCost(member);
  return (
    <Sheet onClose={onClose} accent={accent}
      leading={<Initials member={member} size={48} accent={accent} />}
      title={member.name}
      subtitle={`${roleLabel(member.role)}${rider ? ` · ${rider.name}` : ""} · ${txj("{0} años", member.age)}`}>
      <div className="flex items-center gap-3 mb-4">
        <RatingBox value={ov} accent={accent} size="lg" />
        <div className="grid grid-cols-2 gap-2 flex-1">
          <div className="rounded-lg px-3 py-2" style={{ background: COLORS.panel2 }}>
            <div className="text-[11px]" style={{ color: COLORS.muted }}>{tx("Sueldo")}</div>
            <div className="font-bold" style={{ ...DISPLAY, fontSize: 18 }}>{compactMoney(member.salary)}</div>
          </div>
          <div className="rounded-lg px-3 py-2" style={{ background: COLORS.panel2 }}>
            <div className="text-[11px]" style={{ color: COLORS.muted }}>{tx("Contrato")}</div>
            <div className="font-bold" style={{ ...DISPLAY, fontSize: 18 }}>{member.contractYears === 1 ? tx("Último año") : txj("{0} años", member.contractYears)}</div>
          </div>
        </div>
      </div>
      <div className="space-y-3 mb-4">
        {attrsForRole(member.role).map((k) => <AttrBar key={k} label={attrLabel(k)} value={member.attrs?.[k] ?? 0} accent={accent} hint={attrHint(k)} />)}
      </div>
      {msg && <div className="text-sm mb-3 rounded-lg px-3 py-2" style={{ background: msg.ok ? `${COLORS.success}1F` : `${COLORS.danger}1F`, color: msg.ok ? COLORS.success : COLORS.danger }}>{msg.text}</div>}
      {renewing ? (
        <OfferForm ask={ask} accent={accent} cta={tx("Proponer renovación")}
          onSubmit={(salary, years) => {
            const r = onRenew(member.id, salary, years);
            if (r?.ok) { setMsg({ ok: true, text: tx("Renovado.") }); setRenewing(false); }
            else setMsg({ ok: false, text: txj("No acepta. Quiere al menos {0}/año.", compactMoney(r?.ask || ask)) });
          }} />
      ) : (
        <div className="space-y-2">
          <button onClick={() => setRenewing(true)} className="w-full rounded-lg py-2.5 text-base font-bold" style={{ ...DISPLAY, background: accent, color: "#12151A" }}>{tx("Renovar")}</button>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={onReplace} className="rounded-lg py-2 text-sm font-semibold flex items-center justify-center gap-1.5" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}><Search size={15} /> {tx("Buscar sustituto")}</button>
            <button onClick={() => (confirmFire ? onFire(member.id) : setConfirmFire(true))} className="rounded-lg py-2 text-sm font-semibold flex items-center justify-center gap-1.5"
              style={{ background: confirmFire ? COLORS.danger : COLORS.panel2, border: `1px solid ${confirmFire ? COLORS.danger : COLORS.rule}`, color: confirmFire ? "#fff" : COLORS.text }}>
              <UserMinus size={15} /> {confirmFire ? txj("Confirmar · {0}", compactMoney(fireCost)) : tx("Despedir")}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

function StaffMarketModal({ role, slot, rider, current, candidates, accent, budget, onClose, onHire }) {
  const [filter, setFilter] = useState("all"); // all | free | role
  const [selected, setSelected] = useState(null);
  const [msg, setMsg] = useState(null);
  const list = useMemo(() => candidates
    .filter((c) => filter === "all" || (filter === "free" ? !c.team : c.member.role === role))
    .slice(0, 60), [candidates, filter, role]);
  const sel = selected && candidates.find((c) => c.member.id === selected);
  const fireCost = current ? staffFireCost(current) : 0;

  return (
    <Sheet onClose={onClose} accent={accent}
      title={txj("Fichar: {0}", roleLabel(role))}
      subtitle={rider ? txj("Para el box de {0}", rider.name) : (current ? txj("Sustituiría a {0} ({1})", current.name, staffOverall(current)) : tx("Puesto vacío"))}>
      {sel ? (
        <div>
          <button onClick={() => { setSelected(null); setMsg(null); }} className="text-xs mb-3" style={{ color: COLORS.muted }}>← {tx("Volver a la lista")}</button>
          <div className="flex items-center gap-3 mb-3">
            <Initials member={sel.member} size={48} accent={accent} />
            <div className="flex-1 min-w-0">
              <div className="text-lg font-bold leading-tight truncate" style={DISPLAY}>{sel.member.name}</div>
              <div className="text-xs truncate" style={{ color: COLORS.muted }}>{roleLabel(sel.member.role)} · {txj("{0} años", sel.member.age)} · {sel.team ? `${sel.team.name} (${CATEGORY_DATA[sel.categoryKey]?.label})` : tx("Libre")}</div>
            </div>
            <RatingBox value={staffOverall(sel.member)} accent={accent} size="lg" />
          </div>
          <div className="space-y-3 mb-4">
            {attrsForRole(sel.member.role).map((k) => <AttrBar key={k} label={attrLabel(k)} value={sel.member.attrs?.[k] ?? 0} accent={accent} />)}
          </div>
          {sel.member.role !== role && <div className="text-xs mb-3" style={{ color: COLORS.gold }}>{txj("Cambiaría de puesto: de {0} a {1}.", roleLabel(sel.member.role).toLowerCase(), roleLabel(role).toLowerCase())}</div>}
          {msg && <div className="text-sm mb-3 rounded-lg px-3 py-2" style={{ background: msg.ok ? `${COLORS.success}1F` : `${COLORS.danger}1F`, color: msg.ok ? COLORS.success : COLORS.danger }}>{msg.text}</div>}
          {!msg?.ok && (
            <OfferForm ask={sel.ask} accent={accent} cta={tx("Hacer oferta")} extraCost={(sel.fee || 0) + fireCost}
              note={[sel.fee ? txj("Cláusula a {0}: {1}", sel.team.name, compactMoney(sel.fee)) : null, fireCost ? txj("Despido de {0}: {1}", current.name, compactMoney(fireCost)) : null].filter(Boolean).join(" · ") || null}
              onSubmit={(salary, years) => {
                if ((sel.fee || 0) + fireCost > budget) { setMsg({ ok: false, text: tx("No tienes presupuesto para pagar la cláusula y el despido.") }); return; }
                const r = onHire({ memberId: sel.member.id, role, slot, salary, years });
                if (r?.ok) { setMsg({ ok: true, text: txj("{0} se une a tu equipo.", sel.member.name) }); setTimeout(onClose, 900); }
                else if (r?.reason === "cooldown") setMsg({ ok: false, text: tx("Ya te dijo que no: no quiere volver a hablar hasta dentro de unos GP.") });
                else setMsg({ ok: false, text: txj("Rechaza la oferta. Pedía al menos {0}/año y no volverá a escucharte en unos GP.", compactMoney(r?.ask || sel.ask)) });
              }} />
          )}
        </div>
      ) : (
        <div>
          <div className="grid grid-cols-3 gap-1.5 mb-3">
            {[["all", tx("Todos")], ["role", tx("Del puesto")], ["free", tx("Libres")]].map(([k, l]) => (
              <button key={k} onClick={() => setFilter(k)} className="rounded-lg py-1.5 text-sm font-semibold"
                style={{ background: filter === k ? `${accent}26` : COLORS.panel2, border: `1px solid ${filter === k ? accent : COLORS.rule}`, color: COLORS.text }}>{l}</button>
            ))}
          </div>
          <div className="space-y-1.5">
            {list.map((c) => (
              <button key={c.member.id} onClick={() => setSelected(c.member.id)} className="w-full flex items-center gap-3 rounded-xl px-3 py-2 text-left"
                style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
                <Initials member={c.member} size={36} accent={accent} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold truncate" style={{ color: COLORS.text }}>{c.member.name}</div>
                  <div className="text-xs truncate flex items-center gap-1" style={{ color: COLORS.muted }}>
                    {c.team ? <><TeamLogo team={c.team} size={14} /> <span className="truncate">{c.team.name}</span></> : <span style={{ color: COLORS.success }}>{tx("Libre")}</span>}
                  </div>
                  <div className="text-xs truncate" style={{ color: COLORS.muted }}>{roleLabel(c.member.role)} · {txj("{0} años", c.member.age)} · {txj("pide {0}", compactMoney(c.ask))}{c.fee ? ` + ${compactMoney(c.fee)}` : ""}</div>
                </div>
                <RatingBox value={staffOverall(c.member)} accent={accent} />
              </button>
            ))}
            {!list.length && <p className="text-sm" style={{ color: COLORS.muted }}>{tx("No hay nadie disponible con este filtro.")}</p>}
          </div>
        </div>
      )}
    </Sheet>
  );
}
