import { useState } from "react";
import { Save } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { SAVE_SLOT_IDS, slotSummary } from "../utils/saveSlotFormat.js";
import { tx, txj } from "../i18n/index.js";
import { BroadcastAlert, BroadcastModal, RAJ, SlantButton, SlantTag } from "./Broadcast.jsx";
import { SLOT_CARD_KEYFRAMES, SlotCard } from "./SlotCard.jsx";

export function SaveSlotsModal({ slotsMeta, pendingOverwrite, saving, saveError, onPick, onConfirmOverwrite, onCancelOverwrite, onDeleteSlot, onClose }) {
  const [confirmDelete, setConfirmDelete] = useState(null); // slot number pending delete confirmation, or null

  return (
    <BroadcastModal onClose={onClose} maxWidth="max-w-md"
      header={(
        <div className="px-4 sm:px-5 pt-4 pb-3 pr-12">
          <SlantTag><Save size={12} />{tx("Partidas guardadas")}</SlantTag>
          <h3 className="mt-1.5 text-2xl font-bold uppercase italic leading-none tracking-tight" style={{ fontFamily: RAJ }}>{tx("Guardar partida")}</h3>
          <p className="text-xs mt-1.5" style={{ color: COLORS.muted }}>{pendingOverwrite ? txj("El slot {0} ya tiene una partida guardada. ¿Seguro que quieres sobrescribirla?", pendingOverwrite) : tx("Elige en qué slot quieres guardar.")}</p>
          <button onClick={onClose} aria-label={tx("Cerrar")} className="absolute top-3 right-3 p-1.5 rounded-full text-sm leading-none"
            style={{ background: "rgba(11,13,17,0.7)", color: COLORS.text, border: `1px solid ${COLORS.rule}` }}>✕</button>
        </div>
      )}
      footer={pendingOverwrite ? (
        <div className="space-y-2">
          <SlantButton onClick={onConfirmOverwrite} disabled={saving}>{saving ? tx("Guardando…") : tx("Sí, sobrescribir")}</SlantButton>
          <SlantButton variant="ghost" size="sm" color={COLORS.muted} onClick={onCancelOverwrite}>{tx("Cancelar")}</SlantButton>
        </div>
      ) : null}>
      <style>{SLOT_CARD_KEYFRAMES}</style>
      {saveError && <div className="mb-3"><BroadcastAlert><span className="text-xs" style={{ color: COLORS.text }}>{saveError}</span></BroadcastAlert></div>}
      {pendingOverwrite ? (
        <SlotCard n={pendingOverwrite} summary={slotSummary(slotsMeta[pendingOverwrite])} compact disabled />
      ) : (
        <div className="space-y-2">
          {SAVE_SLOT_IDS.map((n, i) => (
            <SlotCard key={n} n={n} summary={slotSummary(slotsMeta[n])} compact delay={i * 40} disabled={saving}
              onClick={() => onPick(n)}
              onDelete={slotSummary(slotsMeta[n]) && onDeleteSlot ? () => setConfirmDelete(n) : null}
              confirming={confirmDelete === n}
              onConfirmDelete={() => { onDeleteSlot(n); setConfirmDelete(null); }}
              onCancelDelete={() => setConfirmDelete(null)} />
          ))}
        </div>
      )}
    </BroadcastModal>
  );
}
