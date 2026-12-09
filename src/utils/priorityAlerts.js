/**
 * Centralized priority-alert registry for the "Inicio" screen. Each
 * alert type is a single, self-contained rule bundling everything it
 * needs: the condition to appear, its priority, the text shown, an
 * icon key (kept as a string here since utils/*.js stays icon-agnostic
 * in this project — see components/UIPrimitives.jsx's PriorityAlertBanner
 * for the icon-key → component mapping) and a navigation target.
 *
 * Nothing here is "dismissed" by reading it and nothing is stored —
 * every alert is derived fresh from the current game state on every
 * call, so an alert can never get stuck once the underlying situation
 * is actually resolved (renewed, signed elsewhere, released, offer
 * decided, season over...), and adding a new alert later only ever
 * means adding one more self-contained block below, never touching
 * scattered logic across components.
 */

import { BIKE_LABELS } from "../data/bikeAreas.js";
import { tx, txj } from "../i18n/index.js";

// Any negotiation in one of these states is still genuinely "in play" —
// used both to suppress the contract-expiring alert (a renewal or an
// outgoing signing already being negotiated counts as "handled") and to
// decide whether an incoming offer alert is still current.
const ACTIVE_NEGOTIATION_STATUSES = ["pending_team", "team_countered", "pending_rider", "rider_countered"];

export function buildPriorityAlerts({ playerTeam, marketNegotiations, lowStockLabel, staffOffers, brandOffer = null, satelliteOfferCount = 0 }) {
  const alerts = [];
  const negotiations = marketNegotiations || [];

  // Personal técnico: un rival tienta a alguien tuyo (decide antes del
  // próximo GP), puestos vacíos y contratos que terminan este año.
  const staff = playerTeam?.staffMembers || [];
  // Una marca que vuelve a MotoGP quiere tu equipo como oficial
  if (satelliteOfferCount) alerts.push({ id: "satellite-offers", priority: 2, iconKey: "mail", text: satelliteOfferCount === 1 ? tx("📨 Una marca te ofrece sus motos para la próxima temporada.") : tx("📨 {0} marcas te ofrecen sus motos para la próxima temporada.", satelliteOfferCount), target: "brand" });
  if (brandOffer) alerts.push({ id: `brand-offer-${brandOffer.brand}`, priority: 1, iconKey: "mail", text: tx("📨 {0} quiere que seáis su equipo oficial en MotoGP. Decide antes de que acabe la temporada.", brandOffer.brand), target: "brand" });
  (staffOffers || []).forEach((o) => {
    const m = staff.find((x) => x.id === o.memberId);
    if (!m) return;
    alerts.push({ id: `staff-offer-${o.id}`, priority: 1, iconKey: "mail", text: tx("📨 {0} quiere llevarse a {1}. Decide antes del próximo GP.", o.teamName, m.name), target: m.role === "dd" || m.role === "scout" ? "sporting" : "staff" });
  });
  if (playerTeam?.staffMembers) {
    const vacant = ["td", "motor", "chasis", "aero", "electronica"].filter((role) => !staff.some((m) => m.role === role)).length
      + [0, 1].filter((slot) => !staff.some((m) => m.role === "crew" && m.slot === slot)).length;
    if (vacant) alerts.push({ id: "staff-vacant", priority: 2, iconKey: "warning", text: vacant === 1 ? tx("⚠️ Tienes un puesto vacío en el Staff: lo cubre un interino.") : tx("⚠️ Tienes {0} puestos vacíos en el Staff: los cubren interinos.", vacant), target: "staff" });
    // Dirección deportiva: sin director lo cubre un interino; sin ojeadores no se puede ojear
    if (!staff.some((m) => m.role === "dd")) alerts.push({ id: "sd-vacant", priority: 2, iconKey: "warning", text: tx("⚠️ No tienes director deportivo: lo cubre un interino."), target: "sporting" });
    if (staff.some((m) => m.role === "dd") && !staff.some((m) => m.role === "scout")) alerts.push({ id: "sd-no-scouts", priority: 3, iconKey: "warning", text: tx("⚠️ No tienes ojeadores: no puedes ojear a ningún piloto."), target: "sporting" });
    const sdExpiring = staff.filter((m) => (m.contractYears ?? 0) === 1 && (m.role === "dd" || m.role === "scout"));
    if (sdExpiring.length) alerts.push({ id: "sd-expiring", priority: 3, iconKey: "warning", text: sdExpiring.length === 1 ? tx("⚠️ El contrato de {0} (Dirección deportiva) termina esta temporada.", sdExpiring[0].name) : tx("⚠️ {0} personas de tu Dirección deportiva terminan contrato esta temporada.", sdExpiring.length), target: "sporting" });
    const expiring = staff.filter((m) => (m.contractYears ?? 0) === 1 && m.role !== "dd" && m.role !== "scout");
    if (expiring.length) alerts.push({ id: "staff-expiring", priority: 3, iconKey: "warning", text: expiring.length === 1 ? tx("⚠️ El contrato de {0} (Staff) termina esta temporada.", expiring[0].name) : tx("⚠️ {0} personas de tu Staff terminan contrato esta temporada.", expiring.length), target: "staff" });
  }

  // Aviso: paquete de desarrollo listo para revisar — se muestra aquí en
  // vez de en la propia pantalla de Resultado, y desaparece solo en
  // cuanto el paquete se acepta o se descarta.
  (playerTeam?.pendingPackages || []).forEach((pkg) => {
    alerts.push({
      id: `dev-package-${pkg.id}`,
      priority: 1,
      iconKey: "package",
      text: tx("📦 Nuevo paquete de {0} listo — toca para revisarlo.", BIKE_LABELS[pkg.area]),
      target: "package",
      packageId: pkg.id,
    });
  });

  // Aviso: stock bajo de piezas del almacén (ya existente, ahora parte
  // del mismo registro centralizado en vez de vivir aparte en SeasonHub).
  if (lowStockLabel) {
    alerts.push({
      id: "warehouse-low-stock",
      priority: 3,
      iconKey: "warning",
      text: tx("⚠ Stock bajo de {0}. Toca para ir al Almacén.", lowStockLabel),
      target: "warehouse",
    });
  }

  // Aviso: contrato próximo a expirar — desaparece en cuanto exista
  // CUALQUIER negociación no fallida/retirada sobre ese piloto (una
  // renovación en curso o ya firmada, o un fichaje por otro equipo ya
  // acordado), sin importar la dirección de esa negociación.
  (playerTeam?.riders || []).forEach((r) => {
    if ((r.contractYears ?? 0) !== 1 || r.releasedAtSeasonEnd || r.retiring) return;
    const isHandled = negotiations.some((n) => n.riderId === r.id && !["failed", "withdrawn"].includes(n.status));
    if (isHandled) return;
    alerts.push({
      id: `contract-expiring-${r.id}`,
      priority: 1,
      iconKey: "warning",
      text: tx("⚠️ El contrato de {0} finaliza al término de esta temporada. Decide si quieres renovarle o dejarle marchar.", r.name),
      target: "roster",
    });
  });

  // Aviso: oferta recibida por uno de tus pilotos — activo mientras la
  // negociación siga en cualquier estado no definitivo.
  //
  // Bug fixed (feature): this pushed one alert per negotiation — with
  // several offers on the table for the same rider, or offers on both
  // riders at once, the "Inicio" screen could end up buried in near-
  // identical banners. Grouped by rider instead: a single offer still
  // shows the specific "X ha presentado una oferta por Y" text exactly
  // as before, but 2+ offers on the same rider collapse into one
  // "Hay varias ofertas por X" banner, and offers spanning both of the
  // player's riders collapse into one "Hay varias ofertas por tus dos
  // pilotos" banner — never more than one line about incoming offers
  // at a time.
  const incomingByRider = new Map();
  negotiations.forEach((n) => {
    if (n.fromTeamId !== "player" || n.toTeamId === "player") return;
    if (!ACTIVE_NEGOTIATION_STATUSES.includes(n.status)) return;
    if (!incomingByRider.has(n.riderId)) incomingByRider.set(n.riderId, []);
    incomingByRider.get(n.riderId).push(n);
  });
  const ridersWithOffers = [...incomingByRider.entries()];
  const totalIncomingOffers = ridersWithOffers.reduce((sum, [, offers]) => sum + offers.length, 0);
  if (totalIncomingOffers === 1) {
    const [, [n]] = ridersWithOffers[0];
    alerts.push({
      id: `incoming-offer-${n.id}`,
      priority: 2,
      iconKey: "mail",
      text: tx("📨 {0} ha presentado una oferta por {1}.", n.toTeamName, n.riderName),
      target: "offers",
    });
  } else if (totalIncomingOffers >= 2) {
    if (ridersWithOffers.length === 1) {
      const [, offers] = ridersWithOffers[0];
      alerts.push({
        id: "incoming-offers-grouped-single",
        priority: 2,
        iconKey: "mail",
        text: tx("📨 Hay varias ofertas por {0}.", offers[0].riderName),
        target: "offers",
      });
    } else {
      alerts.push({
        id: "incoming-offers-grouped-both",
        priority: 2,
        iconKey: "mail",
        text: ridersWithOffers.length === 2 ? tx("📨 Hay varias ofertas por tus dos pilotos.") : txj("📨 Hay ofertas por {0} de tus pilotos.", ridersWithOffers.length),
        target: "offers",
      });
    }
  }

  return alerts.sort((a, b) => a.priority - b.priority);
}
