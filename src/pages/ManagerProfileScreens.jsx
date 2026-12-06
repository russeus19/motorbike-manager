import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Minus, Plus, Trash2, UserPlus, Briefcase } from "lucide-react";
import { CountryFlag } from "../components/CountryFlag.jsx";
import { ManagerAttrBar, ManagerAttrMini, ManagerPhoto, managerAttrColor, palmaresSummary } from "../components/ManagerProfileCard.jsx";
import { COLORS } from "../data/colors.js";
import { randomManagerNamePlaceholder } from "../data/managerNameExamples.js";
import {
  ATTR_MAX, CREATION_CAP, FREE_POINTS, MANAGER_ATTRS, MANAGER_BACKGROUNDS, MANAGER_BACKGROUND_KEYS, MANAGER_FACE_BANDS, MANAGER_MAX_AGE, MANAGER_MIN_AGE, MANAGER_NATIONS,
  backgroundBlurb, backgroundLabel, createManagerProfile, faceBandForAge, faceBandLabel, managerAttrHint, managerAttrLabel, managerFaces, nationLabel,
} from "../utils/managerProfile.js";
import { tx, txj } from "../i18n/index.js";

const DISPLAY = { fontFamily: "Rajdhani, sans-serif" };

function ModeHeader({ modeLabel }) {
  return (
    <div className="flex items-center gap-2 mb-2">
      <Briefcase size={20} style={{ color: COLORS.gold }} />
      <span className="text-xs tracking-[0.2em] uppercase" style={{ color: COLORS.muted }}>{modeLabel}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Elegir mánager                                                      */
/* ------------------------------------------------------------------ */

export function ManagerSelectScreen({ profiles, loading, modeLabel, onSelect, onCreate, onDelete, goHome }) {
  const [confirmId, setConfirmId] = useState(null);
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <button onClick={goHome} className="text-xs mb-4" style={{ color: COLORS.muted }}>{tx("← Volver al menú")}</button>
      <ModeHeader modeLabel={modeLabel} />
      <h2 className="text-3xl font-bold mb-2" style={DISPLAY}>{tx("¿Quién dirige el equipo?")}</h2>
      <p className="text-sm mb-6" style={{ color: COLORS.muted }}>{tx("Elige uno de tus mánagers o crea uno nuevo. Cada perfil guarda sus atributos y su palmarés de todas las partidas.")}</p>

      {loading ? (
        <p className="text-sm" style={{ color: COLORS.muted }}>{tx("Cargando perfiles…")}</p>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {profiles.map((p) => (
            <div key={p.id} className="rounded-2xl border p-3.5 flex flex-col gap-3" style={{ background: COLORS.panel, borderColor: COLORS.rule, boxShadow: "0 4px 14px rgba(0,0,0,0.18)" }}>
              <button onClick={() => onSelect(p)} className="flex items-center gap-3 text-left min-w-0">
                <ManagerPhoto photo={p.photo} size={60} radius={10} border={COLORS.gold} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    {p.nat && <CountryFlag nat={p.nat} width={20} />}
                    <span className="text-lg font-bold truncate leading-tight" style={DISPLAY}>{p.name}</span>
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: COLORS.muted }}>{txj("{0} · {1} años", backgroundLabel(p.background), p.age)}</p>
                  <p className="text-xs mt-0.5" style={{ color: (p.palmares?.riderTitles || p.palmares?.teamTitles) ? COLORS.gold : COLORS.muted }}>{palmaresSummary(p.palmares)}</p>
                </div>
                <ChevronRight size={18} style={{ color: COLORS.gold, flexShrink: 0 }} />
              </button>
              <ManagerAttrMini attrs={p.attrs} />
              <div className="flex items-center justify-end gap-2">
                {confirmId === p.id ? (
                  <>
                    <span className="text-xs mr-auto" style={{ color: COLORS.danger }}>{tx("¿Borrar este mánager y su palmarés?")}</span>
                    <button onClick={() => setConfirmId(null)} className="text-xs px-2.5 py-1 rounded-md" style={{ background: COLORS.panel2, color: COLORS.muted }}>{tx("Cancelar")}</button>
                    <button onClick={() => { setConfirmId(null); onDelete(p.id); }} className="text-xs px-2.5 py-1 rounded-md font-semibold" style={{ background: COLORS.danger, color: "#fff" }}>{tx("Borrar")}</button>
                  </>
                ) : (
                  <button onClick={() => setConfirmId(p.id)} className="text-xs flex items-center gap-1 px-2 py-1 rounded-md" style={{ color: COLORS.muted }} aria-label={tx("Borrar mánager")}>
                    <Trash2 size={13} /> {tx("Borrar")}
                  </button>
                )}
              </div>
            </div>
          ))}

          <button onClick={onCreate}
            className="rounded-2xl border-2 border-dashed p-5 flex flex-col items-center justify-center gap-2 min-h-[150px] transition-transform active:scale-[0.98]"
            style={{ borderColor: COLORS.gold, color: COLORS.gold, background: `${COLORS.gold}0D` }}>
            <UserPlus size={26} />
            <span className="text-lg font-bold" style={DISPLAY}>{tx("Crear nuevo mánager")}</span>
            {profiles.length === 0 && <span className="text-xs text-center" style={{ color: COLORS.muted }}>{tx("Aún no tienes ningún perfil. Créalo una vez y úsalo en todas tus partidas.")}</span>}
          </button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Crear mánager                                                       */
/* ------------------------------------------------------------------ */

function Section({ title, right, children }) {
  return (
    <section className="rounded-2xl border p-4" style={{ background: COLORS.panel, borderColor: COLORS.rule, boxShadow: "0 4px 14px rgba(0,0,0,0.18)" }}>
      <div className="flex items-baseline justify-between gap-2 mb-3">
        <h3 className="text-sm font-bold" style={{ ...DISPLAY, color: COLORS.text, letterSpacing: "0.02em" }}>{title}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}

/* Botón − / +. Antes de cambiar nada, suelta el foco del campo de texto
   (si el nombre seguía activo, el móvil volvía a llevar la página hasta
   él con cada pulsación) y avisa a la pantalla para que conserve el
   scroll tal cual. */
function StepButton({ onClick, disabled, children, label, onBeforeStep }) {
  const beforeStep = () => {
    const el = document.activeElement;
    if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA")) el.blur();
    onBeforeStep?.();
  };
  return (
    <button type="button" onPointerDown={beforeStep} onClick={onClick} disabled={disabled} aria-label={label}
      className="w-8 h-8 rounded-md flex items-center justify-center disabled:opacity-30 transition-transform active:scale-90 touch-manipulation"
      style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}>
      {children}
    </button>
  );
}

export function ManagerCreateScreen({ modeLabel, onSave, onBack }) {
  const [namePlaceholder] = useState(randomManagerNamePlaceholder);
  const [name, setName] = useState("");
  const [nat, setNat] = useState("🇪🇸");
  const [age, setAge] = useState(38);
  const [band, setBand] = useState(() => faceBandForAge(38));
  const [photo, setPhoto] = useState(() => managerFaces(faceBandForAge(38))[0]);
  const [background, setBackground] = useState("exPiloto");
  const [extra, setExtra] = useState(() => Object.fromEntries(MANAGER_ATTRS.map((k) => [k, 0])));
  const [saving, setSaving] = useState(false);
  // Al sumar/quitar puntos la página se queda donde está: se guarda la
  // posición al pulsar y, si algo la mueve al redibujar, se devuelve
  // (también si el salto llega un poco después: durante 1 s tras pulsar,
  // cualquier salto grande que no venga del dedo se deshace)
  const keepScroll = useRef(null);
  const guardUntil = useRef(0);
  const anchorY = useRef(0);
  const rememberScroll = () => {
    keepScroll.current = window.scrollY;
    anchorY.current = window.scrollY;
    guardUntil.current = performance.now() + 1000;
  };
  useLayoutEffect(() => {
    const y = keepScroll.current;
    if (y == null) return;
    const restore = () => { if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y); };
    restore();
    const raf = requestAnimationFrame(() => { restore(); keepScroll.current = null; });
    return () => cancelAnimationFrame(raf);
  });
  const [dbg, setDbg] = useState([]);
  useEffect(() => {
    const debug = /debug=scroll/.test(window.location.search);
    const t0 = { v: 0 };
    const log = (m) => debug && setDbg((d) => [...d.slice(-9), `${Math.round(performance.now() - t0.v)}ms ${m}`]);
    const tag = (el) => el ? `${el.tagName}${el.getAttribute?.("aria-label") ? `[${el.getAttribute("aria-label")}]` : ""}` : "-";
    let touching = false;
    let lastY = window.scrollY;
    // Si el nombre sigue con el cursor, cualquier toque fuera de él lo
    // suelta: en algunos móviles (Chrome en Xiaomi/Poco) los botones no se
    // quedan el foco, el nombre lo conserva y Chrome vuelve a centrarlo en
    // pantalla con cada cambio que se hace más abajo.
    const releaseName = (e) => {
      const el = document.activeElement;
      if (el && el.tagName === "INPUT" && el.type === "text" && e.target !== el) el.blur();
    };
    window.addEventListener("pointerdown", releaseName, true);
    const onTouchStart = () => { touching = true; };
    const onTouchEnd = () => { touching = false; };
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - lastY) > 100) log(`scroll ${lastY}→${y} foco=${tag(document.activeElement)} dedo=${touching}`);
      lastY = y;
      // Un dedo que arrastra cancela la protección: el jugador quiere moverse
      if (touching) { guardUntil.current = 0; return; }
      if (performance.now() < guardUntil.current && Math.abs(y - anchorY.current) > 120) {
        window.scrollTo(0, anchorY.current);
        log(`devuelto a ${anchorY.current}`);
      }
    };
    const onDown = (e) => { t0.v = performance.now(); log(`toque ${tag(e.target.closest?.("button,input") || e.target)} y=${window.scrollY}`); };
    const onFocus = (e) => log(`foco ${tag(e.target)}`);
    const onVV = () => log(`viewport ${Math.round(window.visualViewport.height)}px`);
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    if (debug) {
      window.addEventListener("pointerdown", onDown, true);
      window.addEventListener("focusin", onFocus, true);
      window.visualViewport?.addEventListener("resize", onVV);
    }
    return () => {
      window.removeEventListener("pointerdown", releaseName, true);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("focusin", onFocus, true);
      window.visualViewport?.removeEventListener("resize", onVV);
    };
  }, []);

  const base = MANAGER_BACKGROUNDS[background].attrs;
  const spent = Object.values(extra).reduce((s, v) => s + v, 0);
  const left = FREE_POINTS - spent;
  const attrs = useMemo(() => Object.fromEntries(MANAGER_ATTRS.map((k) => [k, base[k] + extra[k]])), [base, extra]);
  const canSave = name.trim().length > 0 && left === 0 && !!photo && !saving;

  const pickBackground = (key) => {
    setBackground(key);
    // Los puntos libres se conservan si caben bajo el tope con la nueva base
    const nb = MANAGER_BACKGROUNDS[key].attrs;
    setExtra((e) => Object.fromEntries(MANAGER_ATTRS.map((k) => [k, Math.max(0, Math.min(e[k], CREATION_CAP - nb[k]))])));
  };
  const changeAge = (v) => {
    const next = Math.max(MANAGER_MIN_AGE, Math.min(MANAGER_MAX_AGE, v));
    setAge(next);
    setBand(faceBandForAge(next));
  };
  const add = (k, d) => setExtra((e) => {
    const v = e[k] + d;
    if (v < 0 || base[k] + v > CREATION_CAP || (d > 0 && left <= 0)) return e;
    return { ...e, [k]: v };
  });
  // Arrastrando la barra: entre la base y lo que permitan los puntos libres y el tope
  const setValue = (k, target) => setExtra((e) => {
    const spentOthers = Object.entries(e).reduce((acc, [kk, v]) => acc + (kk === k ? 0 : v), 0);
    const maxExtra = Math.min(CREATION_CAP - base[k], FREE_POINTS - spentOthers);
    return { ...e, [k]: Math.max(0, Math.min(maxExtra, Math.round(target) - base[k])) };
  });
  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    await onSave(createManagerProfile({ name, nat, age, photo, background, attrs }));
    setSaving(false);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
      {dbg.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-50 p-2 text-[10px] leading-tight font-mono pointer-events-none" style={{ background: "rgba(0,0,0,0.85)", color: "#9f9" }}>
          {dbg.map((l, i) => <div key={i}>{l}</div>)}
        </div>
      )}
      <button onClick={onBack} className="text-xs mb-4" style={{ color: COLORS.muted }}>{tx("← Volver")}</button>
      <ModeHeader modeLabel={modeLabel} />
      <h2 className="text-3xl font-bold mb-2" style={DISPLAY}>{tx("Nuevo mánager")}</h2>
      <p className="text-sm mb-6" style={{ color: COLORS.muted }}>{tx("Tu trayectoria marca de dónde partes; los puntos libres, en qué destacas. El resto lo ganarás temporada a temporada.")}</p>

      <div className="space-y-4">
        {/* Identidad */}
        <Section title={tx("Identidad")}>
          <div className="flex gap-4 items-start">
            <ManagerPhoto photo={photo} size={96} radius={14} border={COLORS.gold} />
            <div className="flex-1 min-w-0 space-y-3">
              <div>
                <label className="text-xs uppercase tracking-wider block mb-1.5" style={{ color: COLORS.muted }}>{tx("Nombre")}</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={namePlaceholder} maxLength={32}
                  enterKeyHint="done" onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                  className="w-full rounded-md px-3 py-2 outline-none border" style={{ background: COLORS.panel2, borderColor: COLORS.rule, color: COLORS.text }} />
              </div>
              <div>
                <label className="text-xs uppercase tracking-wider block mb-1.5" style={{ color: COLORS.muted }}>{tx("Edad")}</label>
                <div className="flex items-center gap-2">
                  <StepButton onClick={() => changeAge(age - 1)} disabled={age <= MANAGER_MIN_AGE} label={tx("Menos")}><Minus size={14} /></StepButton>
                  <span className="w-12 text-center text-xl font-bold" style={DISPLAY}>{age}</span>
                  <StepButton onClick={() => changeAge(age + 1)} disabled={age >= MANAGER_MAX_AGE} label={tx("Más")}><Plus size={14} /></StepButton>
                  <span className="text-xs ml-1" style={{ color: COLORS.muted }}>{tx("años")}</span>
                </div>
              </div>
            </div>
          </div>
          <div className="mt-4">
            <label className="text-xs uppercase tracking-wider block mb-1.5" style={{ color: COLORS.muted }}>{txj("Nacionalidad · {0}", nationLabel(nat))}</label>
            <div className="flex flex-wrap gap-1.5">
              {MANAGER_NATIONS.map(([e]) => (
                <button key={e} onClick={() => setNat(e)} title={nationLabel(e)} aria-label={nationLabel(e)}
                  className="rounded p-1 transition-transform active:scale-90"
                  style={{ background: nat === e ? `${COLORS.gold}26` : "transparent", outline: nat === e ? `2px solid ${COLORS.gold}` : "none" }}>
                  <CountryFlag nat={e} width={26} />
                </button>
              ))}
            </div>
          </div>
        </Section>

        {/* Cara */}
        <Section title={tx("Cara")} right={
          <div className="flex gap-1">
            {MANAGER_FACE_BANDS.map((b) => (
              <button key={b} onClick={() => setBand(b)} className="text-[11px] px-2 py-1 rounded-md"
                style={{ background: band === b ? COLORS.gold : COLORS.panel2, color: band === b ? "#12151A" : COLORS.muted, fontWeight: band === b ? 600 : 400 }}>{faceBandLabel(b)}</button>
            ))}
          </div>
        }>
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
            {managerFaces(band).map((f) => (
              <button key={f} onClick={() => setPhoto(f)} className="rounded-lg overflow-hidden transition-transform active:scale-95"
                style={{ outline: photo === f ? `2px solid ${COLORS.gold}` : `1px solid ${COLORS.rule}`, outlineOffset: photo === f ? 1 : 0, opacity: photo === f ? 1 : 0.8 }}>
                <ManagerPhoto photo={f} size={56} radius={0} />
              </button>
            ))}
          </div>
        </Section>

        {/* Trayectoria */}
        <Section title={tx("Trayectoria")}>
          <div className="grid sm:grid-cols-2 gap-2">
            {MANAGER_BACKGROUND_KEYS.map((k) => {
              const on = background === k;
              const top = [...MANAGER_ATTRS].sort((a, b) => MANAGER_BACKGROUNDS[k].attrs[b] - MANAGER_BACKGROUNDS[k].attrs[a]).slice(0, 2);
              return (
                <button key={k} onClick={() => pickBackground(k)} className="text-left rounded-xl p-3 transition-colors"
                  style={{ background: on ? `${COLORS.gold}14` : COLORS.panel2, border: `1px solid ${on ? COLORS.gold : COLORS.rule}` }}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-bold" style={{ ...DISPLAY, color: on ? COLORS.gold : COLORS.text, fontSize: 16 }}>{backgroundLabel(k)}</span>
                    <span className="text-[10px] truncate" style={{ color: COLORS.muted }}>{top.map(managerAttrLabel).join(", ")}</span>
                  </div>
                  <p className="text-xs mt-1 leading-snug" style={{ color: COLORS.muted }}>{backgroundBlurb(k)}</p>
                </button>
              );
            })}
          </div>
        </Section>

        {/* Atributos */}
        <Section title={tx("Atributos")} right={
          <span className="text-xs font-semibold" style={{ color: left > 0 ? COLORS.gold : COLORS.success }}>{left > 0 ? txj("{0} puntos por repartir", left) : tx("Puntos repartidos")}</span>
        }>
          <div className="space-y-3">
            {MANAGER_ATTRS.map((k) => (
              <div key={k}>
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm" style={{ color: COLORS.text }}>{managerAttrLabel(k)}</span>
                      <span className="text-lg font-bold leading-none" style={{ ...DISPLAY, color: managerAttrColor(attrs[k]) }}>{attrs[k]}</span>
                    </div>
                    <div className="mt-1 relative py-1.5 -my-1.5">
                      <ManagerAttrBar value={attrs[k]} base={base[k]} height={8} />
                      <input type="range" min={0} max={ATTR_MAX} step={1} value={attrs[k]} onChange={(e) => setValue(k, Number(e.target.value))}
                        aria-label={managerAttrLabel(k)} className="absolute inset-0 w-full cursor-pointer" style={{ opacity: 0, margin: 0 }} />
                    </div>
                  </div>
                  <StepButton onBeforeStep={rememberScroll} onClick={() => add(k, -1)} disabled={extra[k] <= 0} label={tx("Quitar punto")}><Minus size={14} /></StepButton>
                  <StepButton onBeforeStep={rememberScroll} onClick={() => add(k, 1)} disabled={left <= 0 || attrs[k] >= CREATION_CAP} label={tx("Añadir punto")}><Plus size={14} /></StepButton>
                </div>
                <p className="text-[11px] mt-0.5" style={{ color: COLORS.muted }}>{managerAttrHint(k)}</p>
              </div>
            ))}
          </div>
          <p className="text-[11px] mt-3" style={{ color: COLORS.muted }}>{txj("Escala de 0 a 99, como pilotos y técnicos. Arrastra la barra o usa − y +. Al crear el perfil, ningún atributo pasa de {0}.", CREATION_CAP)}</p>
        </Section>

        {!name.trim() && <p className="text-sm" style={{ color: COLORS.danger }}>{tx("Escribe el nombre de tu mánager.")}</p>}
        {name.trim() && left > 0 && <p className="text-sm" style={{ color: COLORS.gold }}>{tx("Reparte todos los puntos libres para continuar.")}</p>}
        <button disabled={!canSave} onClick={save}
          className="w-full py-3 rounded-md font-semibold flex items-center justify-center gap-2 disabled:opacity-40 transition-transform active:scale-[0.98]"
          style={{ background: COLORS.gold, color: "#12151A", ...DISPLAY }}>{tx("Crear mánager y continuar")} <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}
