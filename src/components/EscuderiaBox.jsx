import { useLayoutEffect, useRef, useState } from "react";
import { AlertTriangle, Award, Bike, Box, ChevronRight, Eye, Factory, Handshake, Users, Wallet, X } from "lucide-react";
import { PanelBareContext } from "./UIPrimitives.jsx";
import { RAJ, SCANLINES, teamGradient, withAlpha } from "./Broadcast.jsx";
import { BikePhoto } from "./BikePhoto.jsx";
import { SponsorLogo } from "./SponsorLogo.jsx";
import { StaffPhoto } from "./StaffPhoto.jsx";
import { Ring } from "./RiderProfileStats.jsx";
import { compactMoneyHub } from "./EscTile.jsx";
import { SatellitesBlockBody } from "./SatelliteRelations.jsx";
import { COLORS } from "../data/colors.js";
import { BIKE_AREA_KEYS, BIKE_LABELS } from "../data/bikeAreas.js";
import { WAREHOUSE_LABELS, WAREHOUSE_PARTS } from "../data/warehouseParts.js";
import { TECH_STAFF_ROLES } from "../utils/staff.js";
import { tx, txj } from "../i18n/index.js";

const GOOD = "#4CAF7D";

/**
 * "Box del equipo": cada área de Escudería es un bloque visual que ya
 * cuenta su estado sin abrir nada (la moto con su foto, las caras del
 * staff, los logos de los patrocinadores, el stock de cada pieza...).
 * Pulsar un bloque despliega esa área justo debajo de su fila, en un
 * cajón de retransmisión unido al bloque por una pestaña.
 */
function BoxBlock({ Icon, title, accent, alert, onClick, className = "", children, bg, open = false, blockRef }) {
  const alertColor = alert === "red" ? COLORS.danger : alert === "gold" ? COLORS.gold : null;
  return (
    <button ref={blockRef} onClick={onClick} aria-expanded={open}
      className={`group relative overflow-hidden rounded-2xl text-left transition hover:brightness-110 active:scale-[0.99] flex flex-col ${className}`}
      style={{ background: bg || `linear-gradient(160deg, ${COLORS.panel2} 0%, ${COLORS.panel} 65%)`, border: `1px solid ${open ? accent : alertColor ? withAlpha(alertColor, 0.55) : COLORS.rule}`, boxShadow: open ? `inset 0 -4px 0 ${accent}, 0 0 0 1px ${withAlpha(accent, 0.35)}, 0 10px 28px ${withAlpha(accent, 0.28)}` : "0 8px 20px rgba(0,0,0,0.3)" }}>
      <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
      {alertColor && <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: alertColor }} />}
      <div className="relative flex items-center gap-2 px-3.5 sm:px-4 pt-3">
        <span className="flex items-center justify-center flex-shrink-0" style={{ width: 26, height: 22, background: accent, clipPath: "polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%)" }}>
          <Icon size={13} style={{ color: "#fff" }} />
        </span>
        <span className="text-xs sm:text-sm font-bold uppercase italic tracking-wider truncate pr-0.5" style={{ fontFamily: RAJ, color: COLORS.text }}>{title}</span>
        {alertColor && <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: alertColor, boxShadow: `0 0 8px ${alertColor}` }} />}
        <ChevronRight size={16} className="ml-auto flex-shrink-0 transition-transform" style={{ color: open ? accent : COLORS.muted, transform: open ? "rotate(90deg)" : "none" }} />
      </div>
      <div className="relative flex-1 px-3.5 sm:px-4 pb-3.5 pt-2">{children}</div>
    </button>
  );
}

/** Cajón desplegado: cuelga del bloque abierto con una pestaña que lo
    señala, franja de color arriba, rótulo inclinado y el contenido. */
function Drawer({ Icon, title, accent, notchX, onClose, children }) {
  return (
    <div className="relative mt-1" style={{ filter: "drop-shadow(0 14px 30px rgba(0,0,0,0.45))" }}>
      {notchX != null && (
        <span aria-hidden className="absolute -top-[11px] w-[22px] h-[12px]" style={{ left: notchX - 11, background: accent, clipPath: "polygon(50% 0, 100% 100%, 0 100%)" }} />
      )}
      <div className="relative overflow-hidden rounded-2xl" style={{ background: `linear-gradient(180deg, ${withAlpha(accent, 0.13)} 0px, ${COLORS.panel} 140px)`, border: `1px solid ${withAlpha(accent, 0.6)}`, animation: "escDrawerIn 0.38s cubic-bezier(0.2, 0.8, 0.2, 1) both" }}>
        <div className="absolute inset-x-0 top-0 h-[3px]" style={{ background: `linear-gradient(90deg, ${accent}, ${COLORS.gold})` }} />
        <div className="relative flex items-center gap-3 px-4 sm:px-5 pt-4 pb-3" style={{ borderBottom: `1px solid ${COLORS.rule}` }}>
          <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
          <span className="relative flex items-center justify-center flex-shrink-0" style={{ width: 34, height: 28, background: accent, clipPath: "polygon(7px 0, 100% 0, calc(100% - 7px) 100%, 0 100%)" }}>
            <Icon size={16} style={{ color: "#fff" }} />
          </span>
          <h3 className="relative min-w-0 flex-1 text-xl sm:text-2xl font-bold uppercase italic tracking-tight truncate pr-1" style={{ fontFamily: RAJ }}>{title}</h3>
          <button onClick={onClose} aria-label={tx("Cerrar")} className="relative flex-shrink-0 p-1.5 rounded-full hover:brightness-150 transition"
            style={{ background: "rgba(11,13,17,0.7)", color: COLORS.text, border: `1px solid ${COLORS.rule}` }}><X size={15} /></button>
        </div>
        <div className="relative px-3.5 sm:px-5 py-4">
          <PanelBareContext.Provider value={true}>{children}</PanelBareContext.Provider>
        </div>
      </div>
    </div>
  );
}

const Big = ({ children, color, className = "" }) => (
  <div className={`text-[26px] sm:text-[32px] font-bold italic leading-none pr-1 ${className}`} style={{ fontFamily: RAJ, color: color || COLORS.text }}>{children}</div>
);
const Small = ({ children, color }) => <div className="text-[11px] sm:text-xs mt-1 truncate" style={{ color: color || COLORS.muted }}>{children}</div>;
const Unit = ({ children }) => <span className="text-xs font-semibold not-italic ml-0.5" style={{ color: COLORS.muted }}>{children}</span>;

function Face({ member, size = 40, ring }) {
  return (
    <span className="relative flex-shrink-0 rounded-full overflow-hidden flex items-end justify-center" title={member?.name}
      style={{ width: size, height: size, background: "rgba(11,13,17,0.7)", border: `1.5px solid ${ring || COLORS.rule}` }}>
      {member ? <StaffPhoto member={member} size={size} /> : <span className="text-xs self-center" style={{ color: COLORS.muted }}>—</span>}
    </span>
  );
}

export function EscuderiaBox({ team, category, accent, budget, seatBike, model, pendingPackages, seasonTotals, sponsors, sponsorPending, rd, sportingLevel, scouts, missions, ridersNeeded, missingParts, openKey = null, onToggle, renderSection, motoOnly = false, satellites = [], round = 0 }) {
  // Al pulsar un bloque se despliega su área justo debajo de su fila (la
  // rejilla "densa" sube los bloques que quedaban detrás al hueco).
  const onOpen = (key) => onToggle(key);
  // Posición de la pestaña del cajón: el centro del bloque abierto
  const gridRef = useRef(null);
  const blocks = useRef({});
  const [notchX, setNotchX] = useState(null);
  useLayoutEffect(() => {
    const measure = () => {
      const b = openKey && blocks.current[openKey];
      const g = gridRef.current;
      if (!b || !g) { setNotchX(null); return; }
      const br = b.getBoundingClientRect();
      const gr = g.getBoundingClientRect();
      setNotchX(br.left - gr.left + br.width / 2);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [openKey]);
  const ref = (key) => (el) => { blocks.current[key] = el; };
  const META = { moto: [Bike, tx("Moto")], economia: [Wallet, tx("Economía")], patrocinadores: [Award, tx("Patrocinadores")], personal: [Users, tx("Staff")], almacen: [Box, tx("Almacén")], fabrica: [Factory, tx("Fábrica")], direccion: [Eye, tx("Dirección deportiva")], satelites: [Handshake, tx("Satélites")] };
  const section = (key) => openKey === key && (
    <div id="esc-open" className="col-span-2 sm:col-span-6" style={{ scrollMarginTop: 12 }}>
      <Drawer Icon={META[key][0]} title={META[key][1]} accent={accent} notchX={notchX} onClose={() => onToggle(key)}>
        {renderSection(key)}
      </Drawer>
    </div>
  );
  const members = team.staffMembers || [];
  const tech = members.filter((m) => TECH_STAFF_ROLES.includes(m.role));
  const dd = members.find((m) => m.role === "dd");
  const wh = team.warehouse || {};
  const avg = Math.round(BIKE_AREA_KEYS.reduce((a, k) => a + (seatBike?.[k] || 0), 0) / BIKE_AREA_KEYS.length);
  // Todo lo que entra y sale por GP (lo mismo que suma el balance): antes faltaban
  // la aportación de la marca, los sueldos del personal y el mantenimiento
  const income = (seasonTotals?.prize || 0) + (seasonTotals?.sponsors || 0) + (seasonTotals?.support || 0) + (seasonTotals?.brand || 0) + (seasonTotals?.leases || 0);
  const costs = (seasonTotals?.runningCost || 0) + (seasonTotals?.salaries || 0) + (seasonTotals?.staffSalaries || 0) + (seasonTotals?.upkeep || 0);
  const maxIO = Math.max(income, costs, 1);
  const net = seasonTotals?.net ?? 0;
  const perGp = (sponsors.main?.payoutPerGp || 0) + (sponsors.secondary?.payoutPerGp || 0);
  const lowParts = WAREHOUSE_PARTS.filter((p) => (wh[p]?.stock ?? 0) <= 2).length;
  const factory = rd.factory;

  return (
    <div ref={gridRef} className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 sm:gap-3" style={{ gridAutoFlow: "row dense" }}>
      <style>{`
        @keyframes escDrawerIn {
          from { opacity: 0; clip-path: inset(0 0 100% 0 round 16px); transform: translateY(-8px); }
          to { opacity: 1; clip-path: inset(0 0 0 0 round 16px); transform: none; }
        }
        @media (prefers-reduced-motion: reduce) { [style*="escDrawerIn"] { animation: none !important; } }
      `}</style>
      {/* MOTO: la foto manda */}
      <BoxBlock Icon={Bike} title={tx("Moto")} accent={accent} alert={pendingPackages ? "gold" : null} open={openKey === "moto"} blockRef={ref("moto")} onClick={() => onOpen("moto")}
        className={`col-span-2 ${motoOnly ? "sm:col-span-6" : "sm:col-span-4"} min-h-[190px] sm:min-h-[230px]`} bg={teamGradient(accent, 0.9)}>
        <div className="absolute -right-6 sm:right-0 -bottom-10 sm:-bottom-16 pointer-events-none w-[62%] sm:w-[58%] h-[150%]" style={{ opacity: 0.95 }}>
          <BikePhoto team={team} categoryKey={category} accent={accent} size={300} sizeClassName="w-full h-full" objectFit="contain" objectPosition="center bottom" loading="eager" />
        </div>
        <div className="relative w-[52%] sm:w-[45%]">
          <div className="text-sm sm:text-lg font-bold uppercase italic leading-tight truncate pr-1" style={{ fontFamily: RAJ, color: COLORS.text }}>{model || team.manufacturer}</div>
          <Big className="mt-1">{avg}<Unit>/100</Unit></Big>
          <div className="mt-2.5 space-y-1.5">
            {BIKE_AREA_KEYS.map((k) => (
              <div key={k} className="flex items-center gap-2">
                <span className="w-[68px] sm:w-20 text-[10px] uppercase tracking-wider truncate font-semibold" style={{ color: COLORS.muted, fontFamily: RAJ }}>{BIKE_LABELS[k]}</span>
                <div className="flex-1 h-1.5 rounded-full" style={{ background: "rgba(11,13,17,0.6)" }}>
                  <div className="h-1.5 rounded-full" style={{ width: `${Math.round(seatBike?.[k] || 0)}%`, background: accent }} />
                </div>
                <span className="w-6 text-right text-xs font-bold italic" style={{ fontFamily: RAJ }}>{Math.round(seatBike?.[k] || 0)}</span>
              </div>
            ))}
          </div>
          {pendingPackages > 0 && <Small color={COLORS.gold}>{txj("{0} paquete(s) por revisar", pendingPackages)}</Small>}
        </div>
      </BoxBlock>
      {section("moto")}
      {!motoOnly && (<>

      {/* ECONOMÍA */}
      <BoxBlock Icon={Wallet} title={tx("Economía")} accent={accent} alert={budget < 0 ? "red" : null} open={openKey === "economia"} blockRef={ref("economia")} onClick={() => onOpen("economia")} className="col-span-2 sm:col-span-2">
        <Big color={budget < 0 ? COLORS.danger : null}>{compactMoneyHub(budget)}</Big>
        <Small>{tx("Presupuesto")}</Small>
        <div className="mt-3 space-y-2">
          {[[tx("Ingresos"), income, GOOD], [tx("Gastos"), costs, COLORS.danger]].map(([label, v, c]) => (
            <div key={label}>
              <div className="flex justify-between text-[10px] uppercase tracking-wider font-semibold" style={{ color: COLORS.muted, fontFamily: RAJ }}>
                <span>{label}</span><span style={{ color: c }}>{compactMoneyHub(v)}</span>
              </div>
              <div className="h-2 rounded-full mt-1" style={{ background: "rgba(11,13,17,0.6)" }}>
                <div className="h-2 rounded-full" style={{ width: `${(v / maxIO) * 100}%`, background: c }} />
              </div>
            </div>
          ))}
        </div>
        <Small color={net > 0 ? GOOD : net < 0 ? COLORS.danger : null}>{txj("Balance temporada: {0}{1}", net >= 0 ? "+" : "−", compactMoneyHub(Math.abs(net)))}</Small>
      </BoxBlock>
      {section("economia")}

      {/* PATROCINADORES: sus logos */}
      <BoxBlock Icon={Award} title={tx("Patrocinadores")} accent={accent} alert={sponsorPending ? "gold" : null} open={openKey === "patrocinadores"} blockRef={ref("patrocinadores")} onClick={() => onOpen("patrocinadores")} className="col-span-2 sm:col-span-3">
        <div className="grid grid-cols-2 gap-2">
          {[["main", tx("Principal")], ["secondary", tx("Oficial")]].map(([kind, label]) => (
            <div key={kind} className="rounded-lg flex flex-col items-center justify-center p-2 min-w-0" style={{ background: "rgba(11,13,17,0.55)", border: `1px solid ${COLORS.rule}`, height: 74 }}>
              {sponsors[kind] ? <SponsorLogo name={sponsors[kind].name} height={38} className="max-h-[38px] max-w-full" /> : <span className="text-xs italic" style={{ color: COLORS.muted }}>{tx("Hueco libre")}</span>}
              <span className="text-[9px] uppercase tracking-wider mt-1.5 font-semibold" style={{ color: COLORS.muted, fontFamily: RAJ }}>{label}</span>
            </div>
          ))}
        </div>
        <Small color={sponsorPending ? COLORS.gold : null}>{sponsorPending ? txj("{0} por elegir", sponsorPending) : txj("+{0}/GP", compactMoneyHub(perGp))}</Small>
      </BoxBlock>
      {section("patrocinadores")}

      {/* STAFF: sus caras */}
      <BoxBlock Icon={Users} title={tx("Staff")} accent={accent} open={openKey === "personal"} blockRef={ref("personal")} onClick={() => onOpen("personal")} className="col-span-2 sm:col-span-3">
        <div className="flex items-end justify-between gap-2">
          <div className="flex -space-x-2.5">
            {tech.slice(0, 7).map((m) => <Face key={m.id} member={m} size={40} ring={m.role === "td" ? accent : undefined} />)}
          </div>
          <Big>{txj("Nv. {0}", rd.staff.level)}</Big>
        </div>
        <Small>{txj("{0} personas", tech.length)}</Small>
      </BoxBlock>
      {section("personal")}

      {/* ALMACÉN: stock de cada pieza */}
      <BoxBlock Icon={Box} title={tx("Almacén")} accent={accent} alert={missingParts.length ? "red" : lowParts ? "gold" : null} open={openKey === "almacen"} blockRef={ref("almacen")} onClick={() => onOpen("almacen")} className="col-span-2 sm:col-span-2">
        <div className="space-y-1.5">
          {WAREHOUSE_PARTS.map((p) => {
            const stock = wh[p]?.stock ?? 0;
            const c = stock < ridersNeeded ? COLORS.danger : stock <= 2 ? COLORS.gold : GOOD;
            return (
              <div key={p} className="flex items-center gap-2">
                <span className="w-24 text-[11px] truncate" style={{ color: COLORS.text }}>{WAREHOUSE_LABELS[p]}</span>
                <div className="flex gap-1 flex-1">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <span key={i} className="h-2.5 flex-1 max-w-[18px]" style={{ background: i < stock ? c : "rgba(11,13,17,0.6)", transform: "skewX(-14deg)" }} />
                  ))}
                </div>
                <span className="w-5 text-right text-xs font-bold italic" style={{ fontFamily: RAJ, color: c }}>{stock}</span>
              </div>
            );
          })}
        </div>
        {missingParts.length > 0 && <Small color={COLORS.danger}><AlertTriangle size={11} className="inline mr-1 -mt-0.5" />{tx("No puedes correr el GP")}</Small>}
      </BoxBlock>
      {section("almacen")}

      {/* FÁBRICA */}
      <BoxBlock Icon={Factory} title={tx("Fábrica")} accent={accent} open={openKey === "fabrica"} blockRef={ref("fabrica")} onClick={() => onOpen("fabrica")} className="col-span-1 sm:col-span-2">
        <div className="flex flex-col items-center text-center">
          <Ring value={factory.level} max={99} color={accent} size={70}>
            <span className="text-2xl font-bold italic leading-none" style={{ fontFamily: RAJ }}>{factory.level}</span>
          </Ring>
          <Small>{factory.upgrading ? txj("Ampliando · {0} GP", factory.upgrading.remaining) : tx("Nivel")}</Small>
        </div>
      </BoxBlock>
      {section("fabrica")}

      {/* DIRECCIÓN DEPORTIVA: director y ojeadores */}
      <BoxBlock Icon={Eye} title={tx("Ojeo")} accent={accent} open={openKey === "direccion"} blockRef={ref("direccion")} onClick={() => onOpen("direccion")} className="col-span-1 sm:col-span-2">
        <div className="flex items-center -space-x-2">
          {dd && <Face member={dd} size={40} ring={accent} />}
          {scouts.slice(0, 4).map((m) => <Face key={m.id} member={m} size={34} />)}
        </div>
        <div className="mt-2 text-2xl font-bold italic leading-none pr-1" style={{ fontFamily: RAJ }}>{txj("Nv. {0}", sportingLevel)}</div>
        <Small>{txj("{0} ojeador(es) · {1} en misión", scouts.length, missions)}</Small>
      </BoxBlock>
      {section("direccion")}

      {/* SATÉLITES: solo con el equipo oficial de una marca de MotoGP */}
      {satellites.length > 0 && (
        <BoxBlock Icon={Handshake} title={tx("Satélites")} accent={accent}
          alert={satellites.some((v) => v.rel.ultimatum || v.leaving) ? "red" : satellites.some((v) => v.rel.request) ? "gold" : null}
          open={openKey === "satelites"} blockRef={ref("satelites")} onClick={() => onOpen("satelites")} className="col-span-2 sm:col-span-6">
          <SatellitesBlockBody satellites={satellites} round={round} />
        </BoxBlock>
      )}
      {section("satelites")}
      </>)}
    </div>
  );
}
