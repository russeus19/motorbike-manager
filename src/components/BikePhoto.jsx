import { useState, useEffect } from "react";
import { retryOriginal, webpOf } from "../utils/imageSrc.js";
import { Bike } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { bikePhotoIdFor } from "../data/bikePhotoIds.js";
import { tx } from "../i18n/index.js";

const BIKE_BASE = "/assets/bikes";

/**
 * Renders a team's own bike photo, resolved automatically from its
 * stable `logoId` — the exact same identifier already used for the
 * team's logo (see TeamLogo.jsx), reused here rather than inventing a
 * second id system for the same team. Image lives at
 * `/assets/bikes/<logoId>.png` and needs no code change to add: drop
 * the file in with the right name and it appears.
 *
 * Bug fixed (feature): four teams field an entry in both Moto2 and
 * Moto3 sharing one logoId (the same sponsor badge really is the same
 * logo either way), but the actual bike is physically different
 * between the two — a single shared photo couldn't serve both. Passing
 * `categoryKey` routes those four specific teams to a category-
 * specific filename instead (see data/bikePhotoIds.js for exactly
 * which ones and why); every other team's own photo is completely
 * unaffected, still just its own logoId.
 *
 * If `logoId` is missing, or the image fails to load (no file dropped
 * in yet, 404, corrupt file), falls back to a simple motorcycle icon
 * on a soft accent-tinted circle rather than a broken image icon —
 * useful right away, before any real photos exist.
 *
 * `sizeClassName` (Tailwind responsive width/height classes, e.g.
 * "w-40 sm:w-full") takes over from the fixed `size` prop entirely
 * when given — same pattern as TeamLogo, for a size that needs to
 * scale up at a breakpoint instead of staying fixed.
 *
 * `objectFit`/`objectPosition` default to "contain"/"center" (shrink
 * to fit, nothing cropped) — pass objectFit="cover" with an
 * objectPosition biased toward the top (e.g. "center 15%") to instead
 * fill the whole box edge to edge, tightly cropped on the bike's own
 * front/cockpit — the visually busiest, most recognizable part of a
 * front-on team livery photo — rather than shrinking the entire bike
 * down into a mostly-empty box.
 *
 * `loading` defaults to "lazy" (fine for most usages — a bike photo
 * inside a list or modal that isn't visible yet shouldn't compete for
 * bandwidth). Bug fixed: a hero-sized bike photo shown above the fold
 * the instant its panel renders (BikeHero.jsx's own "Mi moto") has
 * nothing to gain from deferring its load, and on some mobile browsers
 * a lazy-loaded image whose wrapping container has no explicit size at
 * the current breakpoint can be judged "not yet in view" and never
 * actually requested at all — the exact symptom of a bike photo that
 * loads fine on desktop but silently falls back to the placeholder icon
 * on mobile, despite the file existing and the desktop layout working.
 * Callers showing this as immediately-visible hero content should pass
 * loading="eager" explicitly.
 *
 * Usage: <BikePhoto team={playerTeam} accent={accent} size={220} />
 * or:    <BikePhoto team={playerTeam} accent={accent} categoryKey="moto2" sizeClassName="w-40 sm:w-full" />
 */
export function BikePhoto({ team, logoId, categoryKey, accent = COLORS.gold, size = 200, sizeClassName, objectFit = "contain", objectPosition = "center", className = "", alt, loading = "lazy" }) {
  const baseId = logoId || team?.logoId || null;
  const resolvedId = bikePhotoIdFor(baseId, categoryKey);
  const original = resolvedId ? `${BIKE_BASE}/${resolvedId}.png` : null;
  const initialSrc = webpOf(original);
  const [src, setSrc] = useState(initialSrc);
  const [failed, setFailed] = useState(!initialSrc);

  useEffect(() => {
    const next = resolvedId ? webpOf(`${BIKE_BASE}/${resolvedId}.png`) : null;
    setSrc(next);
    setFailed(!next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedId]);

  if (failed || !src) {
    return (
      <div
        className={`flex items-center justify-center rounded-full flex-shrink-0 ${sizeClassName || ""} ${className}`}
        style={sizeClassName ? { background: `${accent}1A`, border: `1px solid ${accent}40` } : { width: size, height: size, background: `${accent}1A`, border: `1px solid ${accent}40` }}
      >
        <Bike size={sizeClassName ? "60%" : Math.round(size * 0.42)} style={{ color: accent }} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt || (team?.name ? tx("Moto de {0}", team.name) : tx("Moto del equipo"))}
      loading={loading}
      decoding="async"
      className={`${sizeClassName || ""} ${className}`}
      style={sizeClassName ? { objectFit, objectPosition, flexShrink: 0 } : { width: size, height: "auto", maxHeight: size * 1.5, objectFit, objectPosition, flexShrink: 0 }}
      onError={() => { if (!retryOriginal(src, original, setSrc)) setFailed(true); }}
    />
  );
}
