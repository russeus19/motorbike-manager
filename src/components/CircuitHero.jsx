import { useEffect, useMemo, useState } from "react";
import { retryOriginal, webpOf } from "../utils/imageSrc.js";
import { ChevronDown, ChevronUp, MapPin } from "lucide-react";
import { CountryFlag } from "./CountryFlag.jsx";
import { CircuitDetailContent } from "./CircuitInfo.jsx";
import { COLORS } from "../data/colors.js";
import { trackForCircuit } from "../data/circuitPaths/index.js";
import { tx, txj } from "../i18n/index.js";

const CIRCUIT_ASSET_BASE = "/assets/circuits";

/** Background photo for a circuit — grandstand/track scenery, purely
 * decorative. Falls back to a plain dark gradient (no broken-image
 * icon, no missing asset ever visible to the player) if the file
 * hasn't been uploaded yet, exactly like TeamLogo/RiderPhoto already
 * do for their own images. Path: public/assets/circuits/<ladder>/<1-22 or 1-12>/bg.jpg
 * — <ladder> is "motogp" for the 22 main-calendar circuits, or
 * "superbikes" for the 12 shared by Superbikes/Supersport/Sportbike.
 * Folders are 1-indexed (round 1, round 2...) to match how a person
 * organizing files thinks about "round 12", not the 0-indexed `round`
 * used internally everywhere else in the game — the +1 happens right
 * here, nowhere else needs to know about it. */
export function CircuitBackgroundPhoto({ ladder, index }) {
  const original = `${CIRCUIT_ASSET_BASE}/${ladder}/${index + 1}/bg.jpg`;
  const [src, setSrc] = useState(webpOf(original));
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { setSrc(webpOf(original)); setFailed(false); setLoaded(false); }, [original]);
  if (failed) {
    return <div className="absolute inset-0" style={{ background: "linear-gradient(135deg, #1a1d24, #0e1014)" }} />;
  }
  // Bug fixed: this used loading="lazy", meant for images below the
  // fold that the browser can safely defer. This one is the opposite
  // — it's the very first thing on screen the instant Inicio opens,
  // so "lazy" only adds delay: the browser has to run its visibility
  // check before it even starts the request, right when it should be
  // starting immediately. fetchpriority="high" pushes it further,
  // telling the browser to prioritize this fetch over any lower-value
  // requests competing for the same connection.
  //
  // Fixed (feature): the image used to just pop in the instant it
  // finished loading — invisible one frame, fully there the next — so
  // on a slow connection Inicio visibly juddered once the photo
  // finally arrived, on top of the rest of the screen's own entrance
  // animation. Now the <img> itself starts at opacity 0 and only fades
  // in once `onLoad` actually fires, so a slow photo settles in
  // smoothly whenever it's ready instead of snapping into place.
  return (
    <img src={src} alt="" loading="eager" fetchpriority="high" decoding="async"
      className="absolute inset-0 w-full h-full object-cover"
      style={{ opacity: loaded ? 1 : 0, transition: "opacity 0.35s ease-out" }}
      onLoad={() => setLoaded(true)}
      onError={() => { if (!retryOriginal(src, original, setSrc)) setFailed(true); }} />
  );
}

/** Silueta del circuito sobre la foto: el mismo trazado GPS de la vista
 * 2D de carrera, en blanco, con la línea de meta en el color del equipo.
 * Así está para los 34 circuitos (antes dependía de ficheros SVG que
 * faltaban en muchos). Si un circuito no tuviera trazado, no se dibuja. */
function CircuitOutlineOverlay({ fullCircuitName, accent }) {
  const track = trackForCircuit(fullCircuitName);
  const d = useMemo(() => {
    if (!track) return null;
    const p = track.points;
    return `M${p[0][0]} ${p[0][1]} ` + p.slice(1).map((q) => `L${q[0]} ${q[1]}`).join(" ") + " Z";
  }, [track]);
  if (!track) return null;
  const [, , w, h] = track.viewBox;
  const pad = Math.max(w, h) * 0.04;
  const [sx, sy] = track.points[0];
  return (
    <svg viewBox={`${-pad} ${-pad} ${w + 2 * pad} ${h + 2 * pad}`} preserveAspectRatio="xMaxYMax meet"
      className="absolute right-3 bottom-3 pointer-events-none" style={{ width: "min(26%, 112px)", height: 64 }} aria-hidden="true">
      <path d={d} fill="none" stroke="#000" strokeOpacity="0.55" strokeWidth="5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <path d={d} fill="none" stroke="#FFFFFF" strokeOpacity="0.92" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <circle cx={sx} cy={sy} r={Math.max(w, h) * 0.018} fill={accent || "#FFFFFF"} stroke="#0B0D11" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** The big "próxima carrera" hero card for the Inicio tab — circuit
 * name, background photo, outline overlay, key stats, and the
 * days-until-next-race text built in utils around dateForRound.
 * `ladder`/`assetIndex` pick which image folder this circuit's photo
 * and outline live in (see the two components above); `laps` is
 * optional since not every caller may have looked up the category's
 * lap count. */
export function CircuitHero({ gpName, circuitName, fullCircuitName, circuitProfile, ladder, assetIndex, accent, laps, daysLabel }) {
  const c = circuitProfile;
  const [showDetails, setShowDetails] = useState(false);
  return (
    <div className="rounded-2xl overflow-hidden mb-4" style={{ border: `1px solid ${COLORS.rule}` }}>
      <div className="relative" style={{ height: 220 }}>
        <CircuitBackgroundPhoto ladder={ladder} index={assetIndex} />
        <div className="absolute inset-0" style={{ background: "linear-gradient(to top, rgba(10,11,14,0.92), rgba(10,11,14,0.15) 60%)" }} />
        <CircuitOutlineOverlay fullCircuitName={fullCircuitName} accent={accent} />
        <div className="absolute inset-0 p-4 flex flex-col justify-end" style={{ paddingRight: "calc(min(26%, 112px) + 1.25rem)" }}>
          <div className="flex items-center gap-1.5 mb-1">
            <CountryFlag nat={c.flag} width={16} />
            <span className="text-[10px] uppercase tracking-[0.2em] font-semibold" style={{ color: COLORS.muted }}>{tx("Próxima carrera")}</span>
          </div>
          <h3 className="text-xl font-bold leading-tight" style={{ fontFamily: "Rajdhani, sans-serif" }}>{gpName}</h3>
          <p className="text-xs" style={{ color: COLORS.muted }}>{circuitName || ""}</p>
        </div>
      </div>
      <div className="px-4 py-2.5 flex items-center justify-between text-xs" style={{ background: COLORS.panel, color: COLORS.muted }}>
        <span className="flex items-center gap-1"><MapPin size={12} /> {c.lengthKm} km</span>
        <span>{txj("{0} curvas", c.cornersLeft + c.cornersRight)}</span>
        {laps != null && <span>{txj("{0} vueltas", laps)}</span>}
        <span>☀️ {c.dryPct}% · 🌧️ {c.wetPct}%</span>
      </div>
      {/* This row always shows — "Ver información del circuito" isn't
          tied to whether a day-countdown happens to be computable
          (it isn't, on a fresh season's very first round, since
          there's no previous round yet to count forward from). Bug
          fixed: both used to live behind the same `daysLabel &&`
          check, so the whole row — link included — silently vanished
          whenever there was no countdown to show, not just the days
          text specifically. */}
      <button onClick={() => setShowDetails((v) => !v)}
        className="w-full px-4 py-2.5 flex items-center justify-between text-sm font-bold"
        style={{ background: COLORS.panel2, color: accent, fontFamily: "Rajdhani, sans-serif" }}>
        <span>{daysLabel || ""}</span>
        <span className="flex items-center gap-1 text-xs font-semibold" style={{ color: COLORS.muted }}>{tx("Ver información del circuito")}{showDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </span>
      </button>
      {showDetails && (
        <div className="px-4 py-3" style={{ background: COLORS.panel }}>
          <CircuitDetailContent circuitProfile={c} accent={accent} />
        </div>
      )}
    </div>
  );
}
