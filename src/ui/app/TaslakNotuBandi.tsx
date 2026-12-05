import { useSyncExternalStore } from "react";
import { taslakEsitNotu, taslakEsitNotunuDinle, taslakEsitNotunuKapat } from "../ekranlar/belge/taslakDurum";

/** The one thing said about the drafts' copies in the office records (2.29). It stays until it is closed or no longer true. */
export function TaslakNotuBandi() {
  const not = useSyncExternalStore(taslakEsitNotunuDinle, taslakEsitNotu, taslakEsitNotu);
  if (!not) return null;
  return (
    <div className="ust-serit bakim taslak-notu" role="alert" aria-label="Taslak kopyaları">
      <span>{not}</span>
      <button type="button" className="btn ghost sm" aria-label="Kapat" onClick={taslakEsitNotunuKapat}>×</button>
    </div>
  );
}
