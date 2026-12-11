import { useRef, useState } from "react";
import { Download, FolderOpen, Save, Upload } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { SAVE_SLOT_IDS, slotSummary } from "../utils/saveSlotFormat.js";
import { tx } from "../i18n/index.js";
import { BroadcastAlert, BroadcastHeader, RAJ, SectionBar, SlantButton } from "../components/Broadcast.jsx";
import { SLOT_CARD_KEYFRAMES, SlotCard } from "../components/SlotCard.jsx";

export function SlotPickScreen({ mode, slotsMeta, onPick, onLoad, onDeleteSlot, onExportSlot, onImportSlot, goHome, storageOk }) {
  const [confirmDelete, setConfirmDelete] = useState(null); // slot number pending confirmation, or null
  // Importar: hueco elegido, archivo pendiente de confirmar (si el hueco
  // está ocupado) y el aviso del resultado
  const fileInput = useRef(null);
  const [importTarget, setImportTarget] = useState(null);
  const [pendingImport, setPendingImport] = useState(null); // { n, file }
  const [notice, setNotice] = useState(null); // { ok, text }
  const busy = useRef(false);
  const run = async (fn) => {
    if (busy.current) return;
    busy.current = true;
    try { setNotice(await fn()); } finally { busy.current = false; }
  };
  const pickFile = (n) => { setNotice(null); setImportTarget(n); fileInput.current?.click(); };
  const onFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || importTarget == null) return;
    if (slotSummary(slotsMeta[importTarget])) setPendingImport({ n: importTarget, file });
    else run(() => onImportSlot(importTarget, file));
  };
  const canManage = mode === "load" && storageOk && onExportSlot && onImportSlot;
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
      {canManage && (
        <>
          <input ref={fileInput} type="file" accept=".mbsave,.txt,.json,application/json,text/plain" className="hidden" onChange={onFile} />
          <div className="mt-7"><SectionBar>{tx("Copias de seguridad")}</SectionBar></div>
          <p className="text-xs mb-3" style={{ color: COLORS.muted }}>{tx("Descarga una partida a un archivo para guardarla aparte o llevarla a otro navegador, y cárgala después en el slot que quieras.")}</p>
          {notice && (
            <div className="mb-3 rounded-lg px-3 py-2 text-xs" style={{ background: notice.ok ? "rgba(63,145,66,0.15)" : `${COLORS.danger}18`, border: `1px solid ${notice.ok ? "rgba(63,145,66,0.6)" : `${COLORS.danger}80`}`, color: COLORS.text }}>{notice.text}</div>
          )}
          {pendingImport && (
            <div className="mb-3 rounded-xl px-3.5 py-3" style={{ background: `${COLORS.danger}14`, border: `1px solid ${COLORS.danger}80` }}>
              <p className="text-xs mb-2.5" style={{ color: COLORS.text }}>{tx("El slot {0} ya tiene una partida guardada. ¿Seguro que quieres sobrescribirla?", pendingImport.n)}</p>
              <div className="flex gap-2">
                <div className="flex-1"><SlantButton size="sm" color={COLORS.danger} textColor="#FFFFFF" onClick={() => { const p = pendingImport; setPendingImport(null); run(() => onImportSlot(p.n, p.file)); }}>{tx("Sí, sobrescribir")}</SlantButton></div>
                <div className="flex-1"><SlantButton size="sm" variant="ghost" color={COLORS.muted} onClick={() => setPendingImport(null)}>{tx("Cancelar")}</SlantButton></div>
              </div>
            </div>
          )}
          <div className="space-y-1.5">
            {SAVE_SLOT_IDS.map((n) => {
              const has = !!slotSummary(slotsMeta[n]);
              return (
                <div key={n} className="flex items-center gap-2 rounded-lg px-3 py-2" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}` }}>
                  <span className="text-sm font-bold uppercase italic flex-1 min-w-0 truncate" style={{ fontFamily: RAJ }}>{tx("Slot {0}", n)}</span>
                  <button disabled={!has} onClick={() => run(() => onExportSlot(n))}
                    className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold disabled:opacity-35"
                    style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}>
                    <Download size={13} />{tx("Exportar")}
                  </button>
                  <button onClick={() => pickFile(n)}
                    className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold"
                    style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}>
                    <Upload size={13} />{tx("Importar")}
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
