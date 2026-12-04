import { Bell, Flag, Gauge, Inbox, LogOut, Save, Trophy, UserCircle, Users, Wrench, LayoutDashboard } from "lucide-react";
import { COLORS } from "../../data/colors.js";
import { CountryFlag } from "../CountryFlag.jsx";
import { TeamLogo } from "../TeamLogo.jsx";
import { tx, txj } from "../../i18n/index.js";

/*
 * Armazón del juego (estilo manager de PC con grafismo de retransmisión):
 *  - Barra superior fija con el equipo, la cita del calendario (en
 *    bloques inclinados, como los rótulos de TV), el presupuesto y la
 *    acción principal: ir al GP.
 *  - Menú lateral en PC; en móvil se mantiene la barra inferior.
 * Un solo elemento de firma: los bloques en paralelogramo del color del
 * equipo. Todo lo demás, sobrio.
 */

export const DISPLAY = { fontFamily: "Rajdhani, sans-serif" };
export const SIDEBAR_W = 236;
export const TOPBAR_H = 64;

export function money(v, compact = false) {
  const n = Math.round(v || 0);
  if (compact) {
    const a = Math.abs(n);
    const s = a >= 1e6 ? `${(a / 1e6).toLocaleString("es-ES", { maximumFractionDigits: 2 })}M` : a >= 1e3 ? `${Math.round(a / 1e3)}K` : `${a}`;
    return `${n < 0 ? "−" : ""}€${s}`;
  }
  return `${n < 0 ? "−" : ""}€${Math.abs(n).toLocaleString("es-ES")}`;
}

/** Bloque inclinado (paralelogramo) con el texto recto dentro. */
export function Slant({ children, bg, color, className = "", style = {}, skew = -14 }) {
  return (
    <span className={`inline-flex items-center ${className}`} style={{ transform: `skewX(${skew}deg)`, background: bg, color, ...style }}>
      <span className="inline-flex items-center gap-1.5" style={{ transform: `skewX(${-skew}deg)` }}>{children}</span>
    </span>
  );
}

/** Cabecera y marco de un bloque de información. */
export function HudWidget({ title, palette, right, children, className = "", bodyClass = "p-4", onTitleClick }) {
  return (
    <section className={`rounded-xl overflow-hidden flex flex-col min-w-0 ${className}`} style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}`, boxShadow: "0 6px 18px rgba(0,0,0,0.22)" }}>
      <header className="flex items-center justify-between gap-3 px-4 h-11 flex-shrink-0" style={{ borderBottom: `1px solid ${COLORS.rule}`, background: "linear-gradient(90deg, rgba(255,255,255,0.025), transparent 60%)" }}>
        <button onClick={onTitleClick} disabled={!onTitleClick} className="flex items-center gap-2.5 min-w-0 text-left disabled:cursor-default">
          <span className="flex-shrink-0" style={{ width: 7, height: 16, background: palette.fill, transform: "skewX(-14deg)" }} />
          <h3 className="text-[15px] font-bold uppercase tracking-[0.06em] truncate" style={{ ...DISPLAY, color: COLORS.text }}>{title}</h3>
        </button>
        {right && <div className="flex-shrink-0 flex items-center">{right}</div>}
      </header>
      <div className={`flex-1 min-h-0 ${bodyClass}`}>{children}</div>
    </section>
  );
}

/** Enlace de cabecera de widget ("Ver todo ›"). */
export function WidgetLink({ children, onClick }) {
  return (
    <button onClick={onClick} className="text-xs font-semibold transition hover:brightness-125" style={{ color: COLORS.muted }}>
      {children} ›
    </button>
  );
}

function GpButtons({ palette, isRestWeek, canRace, onStartQualifying, size = "md" }) {
  const h = size === "lg" ? "h-12 text-[15px] sm:text-base" : "h-10 text-[15px]";
  return (
    <div className="flex items-stretch gap-2 w-full lg:w-auto">
      {!isRestWeek && (
        <button onClick={() => onStartQualifying(true)} disabled={!canRace}
          title={tx("Elige la estrategia de neumáticos antes de cada carrera")}
          className={`flex-1 lg:flex-none ${h} px-3 sm:px-4 font-bold uppercase tracking-wide flex items-center justify-center gap-2 transition hover:brightness-125 disabled:opacity-40`}
          style={{ ...DISPLAY, transform: "skewX(-12deg)", border: `1.5px solid ${palette.fill}`, color: COLORS.text, background: "rgba(255,255,255,0.03)" }}>
          <span className="flex items-center gap-2 whitespace-nowrap" style={{ transform: "skewX(12deg)" }}><Gauge size={17} style={{ color: palette.text }} /> {tx("Gestionar GP")}</span>
        </button>
      )}
      <button onClick={() => onStartQualifying(false)} disabled={!canRace}
        className={`flex-1 lg:flex-none ${h} px-5 font-bold uppercase tracking-wide flex items-center justify-center gap-2 transition hover:brightness-110 disabled:opacity-40`}
        style={{ ...DISPLAY, transform: "skewX(-12deg)", background: palette.fill, color: palette.on, boxShadow: `0 6px 18px ${palette.fill}40` }}>
        <span className="flex items-center gap-2 whitespace-nowrap" style={{ transform: "skewX(12deg)" }}><Flag size={17} /> {isRestWeek ? tx("Continuar") : tx("Simular GP")}</span>
      </button>
    </div>
  );
}
export { GpButtons };

/** Barra superior fija (PC y móvil). */
export function HudTopBar({ playerTeam, teamName, palette, categoryLabel, seasonNumber, roundLabel, gpLabel, gpFlag, gpDate, budget, notifCount, onOpenNotifications, gpProps }) {
  const bell = (
    <button onClick={onOpenNotifications} aria-label={tx("Notificaciones")} className="relative flex items-center justify-center rounded-lg flex-shrink-0 transition hover:brightness-125" style={{ width: 40, height: 40, background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
      <Bell size={18} style={{ color: COLORS.text }} />
      {notifCount > 0 && (
        <span className="absolute -top-1.5 -right-1.5 flex items-center justify-center rounded-full text-[10px] font-bold" style={{ minWidth: 18, height: 18, padding: "0 4px", background: COLORS.gold, color: "#12151A" }}>
          {notifCount > 99 ? "99+" : notifCount}
        </span>
      )}
    </button>
  );
  return (
    <header className="fixed top-0 left-0 right-0 z-40 flex items-stretch" style={{ height: TOPBAR_H, background: "rgba(15,17,22,0.94)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", borderBottom: `1px solid ${COLORS.rule}` }}>
      <span className="flex-shrink-0" style={{ width: 4, background: palette.fill }} />
      {/* Equipo */}
      <div className="flex items-center gap-3 px-3 lg:px-4 min-w-0 lg:flex-shrink-0" style={{ width: undefined }}>
        <TeamLogo team={playerTeam} size={38} className="rounded-md flex-shrink-0" />
        <div className="min-w-0 lg:w-[176px]">
          <div className="text-[15px] font-bold uppercase leading-[1.05] line-clamp-2 lg:line-clamp-1 lg:truncate" style={{ ...DISPLAY, color: COLORS.text }} title={teamName}>{teamName}</div>
          <div className="text-[11px] truncate" style={{ color: COLORS.muted }}>{txj("{0} · Temporada {1}", categoryLabel, seasonNumber)}</div>
        </div>
      </div>
      {/* Cita del calendario, en rótulos inclinados */}
      <div className="hidden md:flex items-center gap-1.5 px-2 min-w-0">
        <Slant bg={palette.fill} color={palette.on} className="h-8 px-3 text-sm font-bold uppercase tracking-wide" style={DISPLAY}>{roundLabel}</Slant>
        {gpLabel && (
          <Slant bg={COLORS.panel2} color={COLORS.text} className="h-8 px-3 text-sm font-bold uppercase tracking-wide min-w-0" style={{ ...DISPLAY, border: `1px solid ${COLORS.rule}` }}>
            {gpFlag && <CountryFlag nat={gpFlag} width={18} />}<span className="truncate max-w-[220px]">{gpLabel}</span>{gpDate && <span style={{ color: COLORS.muted }}>· {gpDate}</span>}
          </Slant>
        )}
      </div>
      <div className="flex-1" />
      {/* Presupuesto, avisos y acción principal */}
      <div className="flex items-center gap-3 px-3 lg:px-5 flex-shrink-0">
        <div className="text-right">
          <div className="text-[10px] uppercase tracking-[0.16em]" style={{ color: COLORS.muted }}>{tx("Presupuesto")}</div>
          <div className="text-base lg:text-xl font-bold leading-none" style={{ ...DISPLAY, color: budget < 0 ? COLORS.danger : COLORS.text }}>
            <span className="lg:hidden">{money(budget, true)}</span><span className="hidden lg:inline">{money(budget)}</span>
          </div>
        </div>
        {bell}
        <div className="hidden lg:block"><GpButtons {...gpProps} palette={palette} /></div>
      </div>
    </header>
  );
}

export const HUD_NAV = [
  { key: "inicio", label: tx("Inicio"), icon: LayoutDashboard },
  { key: "pilotos", label: tx("Pilotos"), icon: Users },
  { key: "escuderia", label: tx("Escudería"), icon: Wrench },
  { key: "info", label: tx("Competición"), icon: Trophy },
  { key: "ajustes", label: tx("Mi Perfil"), icon: UserCircle },
];

/** Menú lateral (solo PC). */
export function HudSidebar({ active, onChange, palette, badgeTabs = [], notifCount, onOpenNotifications, onOpenSaveModal, onExitGame }) {
  const item = (key, label, Icon, onClick, isActive, badge) => (
    <button key={key} onClick={onClick}
      className="relative w-full flex items-center gap-3 h-11 pl-5 pr-3 text-left transition hover:bg-white/[0.04]"
      style={{ background: isActive ? COLORS.panel2 : "transparent" }}>
      {isActive && <span className="absolute left-0 top-1.5 bottom-1.5" style={{ width: 4, background: palette.fill }} />}
      <Icon size={18} style={{ color: isActive ? palette.text : COLORS.muted }} />
      <span className="flex-1 text-[15px] font-bold uppercase tracking-[0.05em]" style={{ ...DISPLAY, color: isActive ? COLORS.text : COLORS.muted }}>{label}</span>
      {badge}
    </button>
  );
  return (
    <nav className="hidden lg:flex fixed left-0 bottom-0 z-30 flex-col" style={{ top: TOPBAR_H, width: SIDEBAR_W, background: "#14171C", borderRight: `1px solid ${COLORS.rule}` }}>
      <div className="py-3">
        {HUD_NAV.map((n) => item(n.key, n.label, n.icon, () => onChange(n.key), active === n.key,
          badgeTabs.includes(n.key) ? <span className="rounded-full" style={{ width: 8, height: 8, background: COLORS.gold }} /> : null))}
        <div className="mx-5 my-2" style={{ height: 1, background: COLORS.rule }} />
        {item("bandeja", tx("Bandeja"), Inbox, onOpenNotifications, false,
          notifCount > 0 ? <span className="text-[11px] font-bold px-1.5 rounded-full" style={{ background: COLORS.gold, color: "#12151A" }}>{notifCount > 99 ? "99+" : notifCount}</span> : null)}
      </div>
      <div className="flex-1" />
      <div className="py-3" style={{ borderTop: `1px solid ${COLORS.rule}` }}>
        {item("guardar", tx("Guardar partida"), Save, onOpenSaveModal, false, null)}
        {item("salir", tx("Salir"), LogOut, onExitGame, false, null)}
      </div>
    </nav>
  );
}
