import type { SeciliBelge } from "../belge/BelgeSecici";

/** The files the ticked documents belong to, for the documents that say so (a picker that knows the file sets `dosya`). */
export function kaynakDosyalari(belgeler: readonly SeciliBelge[]): string[] {
  return [...new Set(belgeler.flatMap((b) => { const d = (b as SeciliBelge & { dosya?: unknown }).dosya; return typeof d === "string" && d !== "" ? [d] : []; }))];
}

/** On the Asistan page: sources of another file than the conversation's. One question, one button; ignoring it changes nothing. */
export function KaynakDegisti({ onYeni }: { onYeni: () => void }) {
  return (
    <p className="bst-kaynak-degisti" role="status">
      Kaynak değişti · Yeni sohbet başlatılsın mı? <button type="button" className="btn ghost sm" onClick={onYeni}>Yeni sohbet başlat</button>
    </p>
  );
}
