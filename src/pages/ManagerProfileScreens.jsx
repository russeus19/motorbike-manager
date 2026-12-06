import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Minus, Pencil, Plus, Trash2, UserPlus, Briefcase } from "lucide-react";
import { BroadcastHeader, RAJ, SCANLINES, SectionBar, SlantTag, teamGradient, withAlpha } from "../components/Broadcast.jsx";
import { CountryFlag } from "../components/CountryFlag.jsx";
import { ManagerAttrBar, ManagerAttrMini, ManagerPhoto, managerAttrColor } from "../components/ManagerProfileCard.jsx";
import { COLORS } from "../data/colors.js";
import { randomManagerNamePlaceholder } from "../data/managerNameExamples.js";
import {
  ATTR_MAX, CREATION_CAP, FREE_POINTS, MANAGER_ATTRS, MANAGER_BACKGROUNDS, MANAGER_BACKGROUND_KEYS, MANAGER_FACE_BANDS, MANAGER_MAX_AGE, MANAGER_MIN_AGE, MANAGER_NATIONS,
  backgroundBlurb, backgroundLabel, createManagerProfile, faceBandForAge, faceBandLabel, managerAttrHint, managerAttrLabel, managerFaces, nationLabel,
} from "../utils/managerProfile.js";
import { tx, txj } from "../i18n/index.js";

const DISPLAY = { fontFamily: RAJ };
const INK = "#12151A";

/** Color de cada trayectoria: tiñe la ficha del mánager como el color
 * del equipo tiñe la de un piloto */
export const BACKGROUND_COLORS = {
  exPiloto: COLORS.danger,
  ingeniero: COLORS.ice,
  empresario: COLORS.gold,
  periodista: "#A77BD6",
  ojeador: COLORS.success,
};
const bgColor = (key) => BACKGROUND_COLORS[key] || COLORS.gold;

/** Cara recortada (las caras ya vienen sin fondo) con sombra */
function FaceCutout({ photo, size, className = "" }) {
  return (
    <div className={`flex-shrink-0 ${className}`} style={{ filter: "drop-shadow(0 8px 18px rgba(0,0,0,0.6))" }}>
      <ManagerPhoto photo={photo} size={size} radius={0} transparent />
    </div>
  );
}

/** Iniciales grandes y apagadas de fondo (el "dorsal" del mánager) */
function GhostInitials({ name, className = "" }) {
  const initials = (name || "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  if (!initials) return null;
  return (
    <span aria-hidden className={`absolute select-none pointer-events-none font-bold italic leading-none ${className}`}
      style={{ fontFamily: RAJ, color: "rgba(255,255,255,0.06)" }}>{initials}</span>
  );
}

/** Marcador pequeño (temporadas, títulos…) */
function StatTile({ label, value, highlight = false }) {
  return (
    <div className="rounded-md px-1.5 sm:px-2 py-1.5 min-w-0" style={{ background: "rgba(11,13,17,0.55)", border: `1px solid ${COLORS.rule}` }}>
      <div className="text-lg font-bold italic leading-none" style={{ fontFamily: RAJ, color: highlight ? COLORS.gold : COLORS.text }}>{value}</div>
      <div className="text-[11px] mt-0.5 truncate font-semibold" style={{ color: COLORS.muted, fontFamily: RAJ }}>{label}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Elegir mánager                                                      */
/* ------------------------------------------------------------------ */

function ManagerCard({ p, confirming, onSelect, onEdit, onAskDelete, onCancelDelete, onDelete }) {
  const color = bgColor(p.background);
  const pal = p.palmares || {};
  const titles = (pal.riderTitles || 0) + (pal.teamTitles || 0);
  return (
    <div className="relative overflow-hidden rounded-2xl flex flex-col"
      style={{ background: teamGradient(color), border: `1px solid ${withAlpha(color, 0.45)}`, boxShadow: "0 10px 30px rgba(0,0,0,0.35)" }}>
      <div className="absolute inset-0" style={{ background: SCANLINES }} />
      <GhostInitials name={p.name} className="right-3 top-1 text-[96px]" />
      <div className="absolute inset-x-0 top-0 h-1" style={{ background: color }} />
      <button onClick={() => onSelect(p)} className="relative flex items-end gap-1 text-left min-w-0 group">
        <FaceCutout photo={p.photo} size={100} className="self-end -mb-px sm:hidden" />
        <FaceCutout photo={p.photo} size={124} className="self-end -mb-px hidden sm:block" />
        <div className="min-w-0 flex-1 py-3 pr-3">
          <SlantTag color={color}><Briefcase size={11} />{backgroundLabel(p.background)}</SlantTag>
          <div className="mt-1.5 flex items-center gap-2 min-w-0">
            {p.nat && <CountryFlag nat={p.nat} width={22} />}
            <span className="text-xl font-bold uppercase italic leading-none tracking-tight truncate pr-1" style={DISPLAY}>{p.name}</span>
          </div>
          <p className="text-xs mt-1" style={{ color: COLORS.muted }}>{txj("{0} años · {1}", p.age, nationLabel(p.nat))}</p>
          <div className="grid grid-cols-3 gap-1.5 mt-2.5">
            <StatTile label={tx("Temporadas")} value={pal.seasons || 0} />
            <StatTile label={tx("Títulos")} value={titles} highlight={titles > 0} />
            <StatTile label={tx("Victorias")} value={pal.wins || 0} />
          </div>
        </div>
        <ChevronRight size={20} className="absolute right-2 top-3 transition-transform group-hover:translate-x-0.5" style={{ color }} />
      </button>
      <div className="relative px-3 pt-2 pb-2.5" style={{ background: "rgba(11,13,17,0.45)", borderTop: `1px solid ${COLORS.rule}` }}>
        <ManagerAttrMini attrs={p.attrs} />
        <div className="flex items-center justify-end gap-2 mt-2 min-h-[26px]">
          {confirming ? (
            <>
              <span className="text-xs mr-auto" style={{ color: COLORS.danger }}>{tx("¿Borrar este mánager y su palmarés?")}</span>
              <button onClick={onCancelDelete} className="text-xs px-2.5 py-1 rounded-md" style={{ background: COLORS.panel2, color: COLORS.muted }}>{tx("Cancelar")}</button>
              <button onClick={onDelete} className="text-xs px-2.5 py-1 rounded-md font-semibold" style={{ background: COLORS.danger, color: "#fff" }}>{tx("Borrar")}</button>
            </>
          ) : (
            <>
              {onEdit && (
                <button onClick={() => onEdit(p)} className="text-xs flex items-center gap-1 px-2 py-1 rounded-md" style={{ color: COLORS.muted }} aria-label={tx("Editar mánager")}>
                  <Pencil size={13} /> {tx("Editar")}
                </button>
              )}
              <button onClick={onAskDelete} className="text-xs flex items-center gap-1 px-2 py-1 rounded-md" style={{ color: COLORS.muted }} aria-label={tx("Borrar mánager")}>
                <Trash2 size={13} /> {tx("Borrar")}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function ManagerSelectScreen({ profiles, loading, modeLabel, onSelect, onCreate, onEdit, onDelete, goHome }) {
  const [confirmId, setConfirmId] = useState(null);
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <button onClick={goHome} className="text-xs mb-4" style={{ color: COLORS.muted }}>{tx("← Volver al menú")}</button>
      <BroadcastHeader Icon={Briefcase} kicker={modeLabel} title={tx("¿Quién dirige el equipo?")}
        sub={tx("Elige uno de tus mánagers o crea uno nuevo. Cada perfil guarda sus atributos y su palmarés de todas las partidas.")} />

      {loading ? (
        <p className="text-sm" style={{ color: COLORS.muted }}>{tx("Cargando perfiles…")}</p>
      ) : (
        <>
          {profiles.length > 0 && <SectionBar count={profiles.length}>{tx("Tus mánagers")}</SectionBar>}
          <div className="grid md:grid-cols-2 gap-3">
            {profiles.map((p) => (
              <ManagerCard key={p.id} p={p} confirming={confirmId === p.id} onSelect={onSelect} onEdit={onEdit}
                onAskDelete={() => setConfirmId(p.id)} onCancelDelete={() => setConfirmId(null)}
                onDelete={() => { setConfirmId(null); onDelete(p.id); }} />
            ))}

            <button onClick={onCreate}
              className="relative overflow-hidden rounded-2xl p-5 flex flex-col items-center justify-center gap-2 min-h-[180px] transition-transform active:scale-[0.98]"
              style={{ background: `repeating-linear-gradient(115deg, ${withAlpha(COLORS.gold, 0.07)} 0 10px, transparent 10px 22px), ${COLORS.panel}`, border: `2px dashed ${withAlpha(COLORS.gold, 0.7)}` }}>
              <span className="w-12 h-12 flex items-center justify-center" style={{ background: COLORS.gold, color: INK, clipPath: "polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%)" }}>
                <UserPlus size={22} />
              </span>
              <span className="text-xl font-bold uppercase italic tracking-tight" style={{ ...DISPLAY, color: COLORS.gold }}>{tx("Crear nuevo mánager")}</span>
              {profiles.length === 0 && <span className="text-xs text-center max-w-xs" style={{ color: COLORS.muted }}>{tx("Aún no tienes ningún perfil. Créalo una vez y úsalo en todas tus partidas.")}</span>}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Crear mánager                                                       */
/* ------------------------------------------------------------------ */

/** Bloque con título de franja (como las secciones del resumen de mercado) */
function Section({ title, right, color = COLORS.gold, children }) {
  return (
    <section>
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0"><SectionBar color={color}>{title}</SectionBar></div>
        {right && <div className="flex-shrink-0 -mt-0.5">{right}</div>}
      </div>
      <div className="rounded-xl p-3.5" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}` }}>{children}</div>
    </section>
  );
}

/** Pestaña inclinada (franjas de edad de la cara) */
function SlantTab({ on, color, onClick, children }) {
  return (
    <button type="button" onClick={onClick} className="px-3 py-1 text-[11px] font-bold uppercase tracking-[0.1em] transition-colors"
      style={{ fontFamily: RAJ, background: on ? color : COLORS.panel2, color: on ? INK : COLORS.muted, clipPath: "polygon(7px 0, 100% 0, calc(100% - 7px) 100%, 0 100%)" }}>
      {children}
    </button>
  );
}

/** Ficha del mánager que se va creando, en vivo */
function ManagerPreviewHero({ name, nat, age, photo, background, attrs, left = null }) {
  const color = bgColor(background);
  const shown = name.trim() || tx("Tu mánager");
  return (
    <div className="relative overflow-hidden rounded-2xl mb-6"
      style={{ background: teamGradient(color, 1.2), border: `1px solid ${withAlpha(color, 0.5)}`, boxShadow: "0 18px 40px rgba(0,0,0,0.45)" }}>
      <div className="absolute inset-0" style={{ background: SCANLINES }} />
      <div className="absolute inset-y-0 right-0 w-1/2" style={{ background: `radial-gradient(ellipse at 80% 30%, ${withAlpha(COLORS.gold, 0.12)}, transparent 65%)` }} />
      <GhostInitials name={name} className="right-3 -bottom-5 text-[130px] sm:text-[180px]" />
      <div className="absolute inset-x-0 top-0 h-1.5" style={{ background: `linear-gradient(90deg, ${color}, ${COLORS.gold})` }} />
      <div className="relative flex items-end">
        <FaceCutout photo={photo} size={150} className="self-end -mb-px sm:hidden" />
        <FaceCutout photo={photo} size={210} className="self-end -mb-px hidden sm:block" />
        <div className="min-w-0 flex-1 py-4 pr-4 sm:pr-6">
          <SlantTag color={color}><Briefcase size={12} />{backgroundLabel(background)}</SlantTag>
          <div className="mt-2 text-2xl sm:text-4xl font-bold uppercase italic leading-[0.95] tracking-tight break-words"
            style={{ fontFamily: RAJ, color: name.trim() ? COLORS.text : withAlpha(COLORS.text, 0.35) }}>{shown}</div>
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            {nat && <CountryFlag nat={nat} width={24} />}
            <span className="text-sm font-semibold" style={{ fontFamily: RAJ }}>{nationLabel(nat)}</span>
            <span className="text-sm" style={{ color: COLORS.muted }}>{txj("{0} años", age)}</span>
          </div>
          <div className="hidden sm:block mt-3 max-w-md"><ManagerAttrMini attrs={attrs} /></div>
          {left != null && (
            <div className="mt-3 inline-flex items-baseline gap-1.5 px-3 py-1 rounded-md" style={{ background: "rgba(11,13,17,0.55)", border: `1px solid ${COLORS.rule}` }}>
              <span className="text-2xl font-bold italic leading-none" style={{ fontFamily: RAJ, color: left > 0 ? COLORS.gold : COLORS.success }}>{left}</span>
              <span className="text-xs uppercase tracking-wider" style={{ color: COLORS.muted }}>{tx("puntos libres")}</span>
            </div>
          )}
        </div>
      </div>
    </div>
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

/** Crear un mánager o, con `editing` (un perfil ya creado), corregir su
 * identidad: nombre, nacionalidad y cara. La trayectoria, los atributos
 * y la edad no se tocan: son lo que ha ido ganando partida a partida. */
export function ManagerCreateScreen({ modeLabel, onSave, onBack, editing = null }) {
  const [namePlaceholder] = useState(randomManagerNamePlaceholder);
  const [name, setName] = useState(editing?.name ?? "");
  const [nat, setNat] = useState(editing?.nat ?? "🇪🇸");
  const [age, setAge] = useState(editing?.age ?? 38);
  const [band, setBand] = useState(() => {
    const own = editing?.photo && MANAGER_FACE_BANDS.find((b) => managerFaces(b).includes(editing.photo));
    return own || faceBandForAge(editing?.age ?? 38);
  });
  const [photo, setPhoto] = useState(() => editing?.photo ?? managerFaces(faceBandForAge(38))[0]);
  const [background, setBackground] = useState(editing?.background ?? "exPiloto");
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
  useEffect(() => {
    let touching = false;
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
      // Un dedo que arrastra cancela la protección: el jugador quiere moverse
      if (touching) { guardUntil.current = 0; return; }
      if (performance.now() < guardUntil.current && Math.abs(y - anchorY.current) > 120) {
        window.scrollTo(0, anchorY.current);
      }
    };
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", releaseName, true);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const base = MANAGER_BACKGROUNDS[background].attrs;
  const spent = Object.values(extra).reduce((s, v) => s + v, 0);
  const left = FREE_POINTS - spent;
  const builtAttrs = useMemo(() => Object.fromEntries(MANAGER_ATTRS.map((k) => [k, base[k] + extra[k]])), [base, extra]);
  const attrs = editing ? editing.attrs : builtAttrs;
  const canSave = name.trim().length > 0 && (editing || left === 0) && !!photo && !saving;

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
    await onSave(editing ? { ...editing, name: name.trim(), nat, photo } : createManagerProfile({ name, nat, age, photo, background, attrs }));
    setSaving(false);
  };

  const accent = bgColor(background);
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <button onClick={onBack} className="text-xs mb-4" style={{ color: COLORS.muted }}>{tx("← Volver")}</button>
      <BroadcastHeader Icon={editing ? Pencil : UserPlus} kicker={modeLabel} title={editing ? tx("Editar mánager") : tx("Nuevo mánager")}
        sub={editing
          ? tx("Corrige su nombre, su nacionalidad o su cara. La trayectoria, los atributos y el palmarés se quedan como están.")
          : tx("Tu trayectoria marca de dónde partes; los puntos libres, en qué destacas. El resto lo ganarás temporada a temporada.")} />

      <ManagerPreviewHero name={name} nat={nat} age={age} photo={photo} background={background} attrs={attrs} left={editing ? null : left} />

      <div className="space-y-6">
        {/* Identidad */}
        <Section title={tx("Identidad")}>
          <div className="grid sm:grid-cols-[minmax(0,1fr)_auto] gap-4">
            <div>
              <label className="text-[11px] uppercase tracking-wider font-semibold block mb-1.5" style={{ color: COLORS.muted, fontFamily: RAJ }}>{tx("Nombre")}</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={namePlaceholder} maxLength={32}
                enterKeyHint="done" onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                className="w-full rounded-md px-3 py-2 outline-none border text-lg font-bold italic tracking-tight" style={{ background: COLORS.panel2, borderColor: COLORS.rule, color: COLORS.text, fontFamily: RAJ }} />
            </div>
            <div>
              <label className="text-[11px] uppercase tracking-wider font-semibold block mb-1.5" style={{ color: COLORS.muted, fontFamily: RAJ }}>{tx("Edad")}</label>
              <div className="flex items-center gap-2">
                {!editing && <StepButton onClick={() => changeAge(age - 1)} disabled={age <= MANAGER_MIN_AGE} label={tx("Menos")}><Minus size={14} /></StepButton>}
                <span className={`${editing ? "" : "w-12 text-center"} text-2xl font-bold italic leading-none`} style={DISPLAY}>{age}</span>
                {!editing && <StepButton onClick={() => changeAge(age + 1)} disabled={age >= MANAGER_MAX_AGE} label={tx("Más")}><Plus size={14} /></StepButton>}
                <span className="text-xs ml-1" style={{ color: COLORS.muted }}>{tx("años")}</span>
              </div>
            </div>
          </div>
          <div className="mt-4">
            <label className="text-[11px] uppercase tracking-wider font-semibold block mb-1.5" style={{ color: COLORS.muted, fontFamily: RAJ }}>{txj("Nacionalidad · {0}", nationLabel(nat))}</label>
            <div className="flex flex-wrap gap-1.5">
              {MANAGER_NATIONS.map(([e]) => (
                <button key={e} onClick={() => setNat(e)} title={nationLabel(e)} aria-label={nationLabel(e)}
                  className="rounded p-1 transition-transform active:scale-90"
                  style={{ background: nat === e ? withAlpha(COLORS.gold, 0.15) : "transparent", outline: nat === e ? `2px solid ${COLORS.gold}` : "none" }}>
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
              <SlantTab key={b} on={band === b} color={COLORS.gold} onClick={() => setBand(b)}>{faceBandLabel(b)}</SlantTab>
            ))}
          </div>
        }>
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
            {managerFaces(band).map((f) => {
              const on = photo === f;
              return (
                <button key={f} onClick={() => setPhoto(f)} className="relative rounded-lg overflow-hidden flex items-end justify-center transition-transform active:scale-95"
                  style={{ aspectRatio: "1 / 1", background: on ? `linear-gradient(160deg, ${withAlpha(accent, 0.55)}, ${COLORS.panel2} 75%)` : COLORS.panel2, outline: on ? `2px solid ${accent}` : `1px solid ${COLORS.rule}`, outlineOffset: on ? 1 : 0 }}>
                  <span className={on ? "" : "opacity-75"}><ManagerPhoto photo={f} size={56} radius={0} transparent /></span>
                </button>
              );
            })}
          </div>
        </Section>

        {!editing && <>
        {/* Trayectoria */}
        <Section title={tx("Trayectoria")} color={accent}>
          <div className="grid sm:grid-cols-2 gap-2">
            {MANAGER_BACKGROUND_KEYS.map((k) => {
              const on = background === k;
              const c = bgColor(k);
              const top = [...MANAGER_ATTRS].sort((a, b) => MANAGER_BACKGROUNDS[k].attrs[b] - MANAGER_BACKGROUNDS[k].attrs[a]).slice(0, 2);
              return (
                <button key={k} onClick={() => pickBackground(k)} className="relative overflow-hidden text-left rounded-xl py-3 pl-4 pr-3 transition-colors"
                  style={{ background: on ? `linear-gradient(90deg, ${withAlpha(c, 0.28)} 0%, ${COLORS.panel2} 60%)` : COLORS.panel2, border: `1px solid ${on ? withAlpha(c, 0.7) : COLORS.rule}` }}>
                  <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: on ? c : withAlpha(c, 0.35) }} />
                  <span className="block text-lg font-bold uppercase italic leading-none tracking-tight" style={{ ...DISPLAY, color: on ? COLORS.text : withAlpha(COLORS.text, 0.85) }}>{backgroundLabel(k)}</span>
                  <span className="flex flex-wrap gap-1 mt-1.5">
                    {top.map((a) => <SlantTag key={a} color={withAlpha(c, on ? 0.9 : 0.2)} textColor={on ? INK : c} className="!px-2 !text-[9px]">{managerAttrLabel(a)}</SlantTag>)}
                  </span>
                  <p className="text-xs mt-1.5 leading-snug" style={{ color: COLORS.muted }}>{backgroundBlurb(k)}</p>
                </button>
              );
            })}
          </div>
        </Section>

        {/* Atributos */}
        <Section title={tx("Atributos")} right={
          <SlantTag color={left > 0 ? COLORS.gold : COLORS.success}>{left > 0 ? txj("{0} puntos por repartir", left) : tx("Puntos repartidos")}</SlantTag>
        }>
          <div className="grid md:grid-cols-2 gap-x-6 gap-y-3">
            {MANAGER_ATTRS.map((k) => (
              <div key={k}>
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold uppercase tracking-wide" style={{ color: COLORS.text, fontFamily: RAJ }}>{managerAttrLabel(k)}</span>
                      <span className="text-xl font-bold italic leading-none" style={{ ...DISPLAY, color: managerAttrColor(attrs[k]) }}>{attrs[k]}</span>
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
        </>}

        <div>
          {!name.trim() && <p className="text-sm mb-2" style={{ color: COLORS.danger }}>{tx("Escribe el nombre de tu mánager.")}</p>}
          {!editing && name.trim() && left > 0 && <p className="text-sm mb-2" style={{ color: COLORS.gold }}>{tx("Reparte todos los puntos libres para continuar.")}</p>}
          <button disabled={!canSave} onClick={save}
            className="w-full py-3.5 rounded-md font-bold uppercase italic tracking-wider flex items-center justify-center gap-2 disabled:opacity-40 transition-transform active:scale-[0.98]"
            style={{ background: COLORS.gold, color: INK, fontFamily: RAJ, clipPath: "polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%)" }}>
            {editing ? tx("Guardar cambios") : tx("Crear mánager y continuar")} <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
