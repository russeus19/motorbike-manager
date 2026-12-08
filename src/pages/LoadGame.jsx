import { useState } from "react";
import { FolderOpen, Save } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { SAVE_SLOT_IDS, slotSummary } from "../utils/saveSlotFormat.js";
import { tx } from "../i18n/index.js";
import { BroadcastAlert, BroadcastHeader, SectionBar } from "../components/Broadcast.jsx";
import { SLOT_CARD_KEYFRAMES, SlotCard } from "../components/SlotCard.jsx";

export function SlotPickScreen({ mode, slotsMeta, onPick, onLoad, onDeleteSlot, goHome, storageOk }) {
  const [confirmDelete, setConfirmDelete] = useState(null); // slot number pending confirmation, or null
  const used = SAVE_SLOT_IDS.filter((n) => slotSummary(slotsMeta[n])).length;

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <style>{SLOT_CARD_KEYFRAMES}</style>
      <button onClick={goHome} className="text-xs mb-4" style={{ color: COLORS.muted }}>{tx("← Volver al menú")}</button>
      <BroadcastHeader Icon={mode === "load" ? FolderOpen : Save}
        kicker={tx("Partidas guardadas")}
        title={mode === "load" ? tx("Cargar partida") : tx("Elige un slot para guardar")}
        sub={mode === "load" ? tx("Selecciona uno de tus {0} slots guardados.", SAVE_SLOT_IDS.length) : tx("Tienes {0} slots disponibles. Elegir uno ocupado lo sobrescribirá.", SAVE_SLOT_IDS.length)} />
      {!storageOk && (
        <div className="mb-4">
          <BroadcastAlert><span className="text-xs" style={{ color: COLORS.text }}>{tx("El guardado persistente no está disponible ahora mismo, así que los slots pueden aparecer vacíos aunque hayas guardado antes.")}</span></BroadcastAlert>
        </div>
      )}
      <SectionBar count={`${used}/${SAVE_SLOT_IDS.length}`}>{tx("Slots")}</SectionBar>
      <div className="space-y-2.5">
        {SAVE_SLOT_IDS.map((n, i) => {
          const data = slotsMeta[n];
          const summary = slotSummary(data);
          return (
            <SlotCard key={n} n={n} summary={summary} delay={i * 60}
              disabled={mode === "load" && !summary}
              onClick={() => (mode === "load" ? onLoad(n, data) : onPick(n))}
              onDelete={summary && onDeleteSlot ? () => setConfirmDelete(n) : null}
              confirming={confirmDelete === n}
              onConfirmDelete={() => { onDeleteSlot(n); setConfirmDelete(null); }}
              onCancelDelete={() => setConfirmDelete(null)} />
          );
        })}
      </div>
    </div>
  );
}
